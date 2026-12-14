// Who is live on Twitch right now, using the same service the Stream Cards site uses for its
// own "live" badges. That service wants Twitch user IDs, so the names are first looked up in
// the site's public card list (which has each creator's login and Twitch ID). The ID list is
// kept for 6 hours; who's live is asked again at most once a minute.
// Only creators who have cards on Stream Cards can be found.
// Used by the popup and the page scripts: SCLive.get(['name', ...]) gives { name: viewers }
// for the ones that are live.
var SCLive = SCLive || (() => {
  const STORE = (typeof browser !== 'undefined' ? browser : chrome).storage.local;
  // The site is at streamcards.net and app.pggst.com. On the site, read from the one that's open.
  const SITES = ['https://streamcards.net', 'https://app.pggst.com'];
  const ON_SITE = /(^|\.)streamcards\.net$|^app\.pggst\.com$/.test(location.hostname);
  const SB = 'https://anhzpgjpeqzpsrowkbui.supabase.co';
  const IDS_MS = 6 * 3600e3;   // how long the name -> ID list is kept
  const RETRY_MS = 30 * 60e3;  // a name that wasn't found: look again after this long
  const LIVE_MS = 60e3;        // how long a "who's live" answer is kept

  const clean = (n) => String(n || '').trim().replace(/^@/, '').toLowerCase();

  // The site's public key, read from the site itself so it keeps working if it changes.
  async function siteKey() {
    for (const site of ON_SITE ? [location.origin] : SITES) {
      try {
        const text = await (await fetch(`${site}/live.js`, { cache: 'no-cache' })).text();
        const m = text.match(/KEY\s*=\s*'([^']+)'/);
        if (m) return m[1];
      } catch (e) { /* try the other address */ }
    }
    throw new Error('no key');
  }

  // The site's public list of every series (creator, dates, cards sold and left). Kept for
  // 2 minutes, so several asks close together share one download.
  const CAT_MS = 2 * 60e3;
  let cat = { at: 0, list: null, loading: null };
  async function catalog() {
    if (cat.list && Date.now() - cat.at < CAT_MS) return cat.list;
    cat.loading = cat.loading || (async () => {
      const key = await siteKey();
      const res = await fetch(`${SB}/rest/v1/rpc/sc2_catalog`, {
        method: 'POST',
        headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: '{}',
      });
      const list = await res.json();
      if (!Array.isArray(list)) throw new Error('bad list');
      cat = { at: Date.now(), list, loading: null };
      return list;
    })().finally(() => { cat.loading = null; });
    return cat.loading;
  }

  async function loadIds() {
    const list = await catalog();
    const ids = {};
    for (const series of list) {
      const c = series.creator || {};
      if (!c.twitch_id) continue;
      for (const n of [c.login, c.wallet_id]) if (n) ids[clean(n)] = String(c.twitch_id);
    }
    return ids;
  }

  let saved = null;   // { at, tried, ids }
  let loading = null;
  async function idsFor(names) {
    if (!saved) saved = (await STORE.get('liveIds')).liveIds || { at: 0, tried: 0, ids: {} };
    const now = Date.now();
    const missing = names.some((n) => !saved.ids[n]);
    if (now - saved.at > IDS_MS || (missing && now - saved.tried > RETRY_MS)) {
      loading = loading || (async () => {
        saved.tried = Date.now();
        try { saved.ids = await loadIds(); saved.at = Date.now(); } catch (e) {}
        await STORE.set({ liveIds: saved });
      })().finally(() => { loading = null; });
      await loading;
    }
    return saved.ids;
  }

  // Each creator's answer is kept for a minute on its own, so a page that shows a few different
  // creators as you scroll only asks about the new ones (it used to ask about all of them again
  // whenever the list changed), and asks that happen at once share one request.
  const asked = {};   // Twitch ID -> when it was last asked
  const viewers = {}; // Twitch ID -> viewers, for the ones live
  let busy = null, pauseTill = 0; // after a failed ask, wait a little before the next one
  async function ask(ids) {
    try {
      const j = await (await fetch(`${SB}/functions/v1/bot/live?ids=${encodeURIComponent(ids.join(','))}`)).json();
      // A bad answer isn't "nobody is live", so keep the last one.
      if (!j || !j.live || typeof j.live !== 'object') throw new Error('bad answer');
      const now = Date.now();
      for (const id of ids) {
        asked[id] = now;
        if (j.live[id] != null) viewers[id] = j.live[id]; else delete viewers[id];
      }
    } catch (e) { pauseTill = Date.now() + 15e3; }
  }
  async function get(names) {
    names = [...new Set((names || []).map(clean))].filter(Boolean);
    if (!names.length) return {};
    const ids = await idsFor(names);
    const want = [...new Set(names.map((n) => ids[n]).filter(Boolean))].sort();
    if (!want.length) return {};
    while (busy) await busy; // one request at a time; its answer may already cover these
    const stale = want.filter((id) => !(Date.now() - (asked[id] || 0) < LIVE_MS));
    if (stale.length && Date.now() >= pauseTill) { busy = ask(stale).finally(() => { busy = null; }); await busy; }
    const out = {};
    for (const n of names) if (ids[n] && viewers[ids[n]] != null) out[n] = viewers[ids[n]];
    return out;
  }

  // One creator: true (live), false (offline), or null when they can't be looked up
  // (no cards on Stream Cards, or the lookup failed).
  async function isLive(name) {
    name = clean(name);
    const out = await get([name]);
    if (out[name] != null) return true;
    return saved && saved.ids[name] && asked[saved.ids[name]] ? false : null;
  }

  // Each name's Twitch ID ('' when it isn't known). A creator's Stream Cards name and Twitch
  // name both lead to the same ID.
  async function idOf(names) {
    names = [...new Set((names || []).map(clean))].filter(Boolean);
    const ids = names.length ? await idsFor(names) : {};
    const out = {};
    for (const n of names) out[n] = ids[n] || '';
    return out;
  }

  return { get, isLive, idOf, clean, catalog };
})();
