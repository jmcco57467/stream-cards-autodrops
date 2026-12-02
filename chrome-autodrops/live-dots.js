// A red dot for creators who are live on Twitch right now:
// - beside the shop name at the top of their shop (PC), or their name there (phone),
// - after their name in the row of creators you follow (above a shop),
// - in front of the series line on each of their shops in the Drops feed.
// And the Drops filter menu: "Live now" puts the shops of creators streaming on Twitch at the
// top, plus "On sale now" and "Hot right now" (below).
// Who's live comes from live-status.js and is checked again every minute.
(() => {
  const STYLE = `
    /* The glow pulses by fading a layer in and out (opacity), which the graphics card does on
       its own; animating the shadow itself made the browser repaint every dot on every frame. */
    .scl-dot {
      position: relative; display: inline-block; flex: none; width: 9px; height: 9px; border-radius: 50%;
      background: #ff3b3b; box-shadow: 0 0 0 2px rgba(8,12,14,.9), 0 0 2px #ff3b3b;
    }
    .scl-dot::after {
      content: ""; position: absolute; inset: 0; border-radius: 50%; box-shadow: 0 0 8px #ff3b3b;
      animation: sclPulse 2s ease-in-out infinite; pointer-events: none;
    }
    @keyframes sclPulse { 50% { opacity: 0; } }
    @media (prefers-reduced-motion: reduce) { .scl-dot::after { animation: none; } }
    #drhead .dhi > b + .scl-dot { margin: 0 0 1px 8px; vertical-align: middle; }
    #pgser .cpgi > b > .scl-dot { width: 11px; height: 11px; margin: 0 0 3px 10px; vertical-align: middle; }
    #drfol .dfc > .scl-dot { margin-left: 7px; vertical-align: 1px; }
    #strhome .fdbs > .scl-dot { margin-right: 7px; vertical-align: 1px; }
    /* the site's "Hide this shop" × only showed while the mouse was over a shop (never on phones) */
    #strhome .fd .fdhide { opacity: .7; }
    #strhome .fd .fdhide:hover { opacity: 1; }
    /* our own × where the site has none */
    #strhome section.fd { position: relative; }
    .scl-hide { position: absolute; right: 8px; top: 8px; z-index: 6; display: grid; place-items: center; width: 28px; height: 28px;
      padding: 0; border: 0; border-radius: 50%; background: rgba(4,8,20,.72); color: #fff; cursor: pointer; opacity: .75;
      box-shadow: 0 0 0 1px rgba(255,255,255,.2); transition: opacity .15s, transform .15s; }
    .scl-hide:hover { opacity: 1; transform: scale(1.08); }
    .scl-hide svg { width: 14px; height: 14px; }
    #strhome > .scl-hidbar { grid-column: 1 / -1; flex-basis: 100%; display: flex; align-items: center; justify-content: center; gap: 12px;
      margin: 14px 4px; color: #9fb3ac; font: 600 13px/1.3 system-ui, sans-serif; }
    #strhome > .scl-hidbar button { padding: 7px 14px; border-radius: 999px; border: 1px solid rgba(255,255,255,.18);
      background: rgba(255,255,255,.05); color: #fff; font: 700 13px/1 system-ui, sans-serif; cursor: pointer; }
    #strhome > .scl-livenote { grid-column: 1 / -1; flex-basis: 100%; margin: 2px 4px 10px; color: #ff8a8a;
      font: 700 13px/1.3 system-ui, sans-serif; }
    #strhome > .scl-livenote::before { content: ""; display: inline-block; width: 8px; height: 8px; margin-right: 8px;
      border-radius: 50%; background: #ff3b3b; box-shadow: 0 0 8px #ff3b3b; vertical-align: 1px; }
  `;

  // Where a dot can go: the name, and where to put the dot (after an element, or at the start
  // or end of one).
  const SPOTS = [
    { sel: '#drhead .dhi > b[data-prof]', name: (el) => el.dataset.prof, place: (el) => ({ after: el }) },
    // the shop name at the top of a shop on PC, with "by <creator>" under it
    { sel: '#pgser .cpg', name: (el) => el.querySelector('.cpgby[data-prof]')?.dataset.prof, place: (el) => ({ end: el.querySelector('.cpgi > b') }) },
    { sel: '#drfol .dfc[data-sid]:not(.add)', name: (el) => el.dataset.sid, place: (el) => ({ end: el }) },
    { sel: '#strhome section.fd > .fdban[data-open]', name: (el) => el.dataset.open, place: (el) => ({ start: el.querySelector(':scope > .fdbs') }) },
  ];

  let live = {};

  // ---- Drops filter menu ----
  // The site's menu has All drops / Boosters / Single cards / Live now. Changed and added here:
  // - "Live now" means live on Twitch: the site's filter is set back to "All drops" (so nothing
  //   is left out) and the shops of creators streaming right now move to the top, most viewers
  //   first. (The site's own "Live now" meant drops on sale.)
  // - "On sale now": the site's old "Live now", only drops you can still buy.
  // - "Hot right now": only the shops the site marks 🔥 Hot.
  // The menu keeps showing your choice. Remembered on this device.
  const MODE_KEY = 'scl_dmode';
  const MODES = { tw: 'live', sale: 'sale', hot: 'hot' }; // our mode -> menu value shown
  const EXTRA = [['sale', 'On sale now'], ['hot', 'Hot right now']];
  let mode = '';
  try {
    mode = localStorage.getItem(MODE_KEY) || '';
    if (!mode && localStorage.getItem('scl_twlive') === '1') { mode = 'tw'; localStorage.setItem(MODE_KEY, 'tw'); } // from 1.2.1
    localStorage.removeItem('scl_twlive');
    if (!MODES[mode]) mode = '';
  } catch (e) {}
  let quiet = false; // our own switch of the site's menu, not the user's
  const setMode = (m) => { mode = m || ''; try { mode ? localStorage.setItem(MODE_KEY, mode) : localStorage.removeItem(MODE_KEY); } catch (e) {} };

  // Runs before the site's own handler (window, capture), and tells the site what to show.
  addEventListener('change', (e) => {
    const sel = e.target;
    if (!sel || sel.id !== 'dcfsel' || quiet) return;
    if (sel.value === 'live') { setMode('tw'); sel.value = 'all'; }
    else if (sel.value === 'sale') { setMode('sale'); sel.value = 'live'; }
    else if (sel.value === 'hot') { setMode('hot'); sel.value = 'all'; }
    else setMode('');
  }, true);
  // The site's "Reset" under Drops goes back to All drops.
  addEventListener('click', (e) => { if (e.target.closest?.('[data-dcreset]')) setMode(''); }, true);

  function siteTo(sel, v) {
    quiet = true;
    try { sel.value = v; sel.dispatchEvent(new Event('change', { bubbles: true })); } finally { quiet = false; }
  }

  function setNote(home, first, text) {
    let note = home.querySelector(':scope > .scl-livenote');
    if (!text || !first) { note?.remove(); return null; }
    if (!note) { note = document.createElement('div'); note.className = 'scl-livenote'; }
    if (note.textContent !== text) note.textContent = text;
    if (!note.isConnected || note.nextElementSibling !== first) first.before(note);
    return note;
  }

  // ---- Hide a shop ----
  // The site's Drops had a × on each shop to hide it; where a shop has none, this adds one.
  // Hidden shops are remembered on this device, and "Show them" at the end of Drops brings
  // them all back. (Where the site still has its own ×, that one is used instead.)
  const HIDE_KEY = 'scl_hidden';
  let hiddenList = [];
  try { hiddenList = JSON.parse(localStorage.getItem(HIDE_KEY) || '[]'); if (!Array.isArray(hiddenList)) hiddenList = []; } catch (e) {}
  const saveHidden = () => { try { hiddenList.length ? localStorage.setItem(HIDE_KEY, JSON.stringify(hiddenList.slice(-500))) : localStorage.removeItem(HIDE_KEY); } catch (e) {} };
  // Same key the site uses: creator/collection.
  const shopKey = (s) => { const b = s.querySelector('.fdban[data-open]'); return b ? (b.dataset.open + '/' + (b.dataset.col || '')).toLowerCase() : ''; };
  const X = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
  function vis(s) {
    const want = s.dataset.sclHot || s.dataset.sclHid ? 'none' : '';
    if (s.style.display !== want) s.style.display = want;
  }

  function hideShops() {
    const home = document.getElementById('strhome');
    if (!home) return;
    const secs = [...home.querySelectorAll(':scope > section.fd')];
    let n = 0;
    for (const s of secs) {
      const key = shopKey(s);
      if (!key) continue;
      if (!s.querySelector('.fdhide, .scl-hide')) {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'scl-hide'; b.title = 'Hide this shop'; b.setAttribute('aria-label', 'Hide this shop'); b.innerHTML = X;
        s.prepend(b);
      }
      const off = hiddenList.includes(key);
      if (off) n++;
      if (!!s.dataset.sclHid !== off) { off ? (s.dataset.sclHid = '1') : delete s.dataset.sclHid; vis(s); }
    }
    let bar = home.querySelector(':scope > .scl-hidbar');
    if (!n || !secs.length) { bar?.remove(); return; }
    if (!bar) { bar = document.createElement('div'); bar.className = 'scl-hidbar'; bar.innerHTML = '<span></span><button type="button">Show them</button>'; }
    const text = `${n} shop${n === 1 ? '' : 's'} hidden`;
    if (bar.firstChild.textContent !== text) bar.firstChild.textContent = text;
    const last = secs[secs.length - 1];
    if (last.nextElementSibling !== bar) last.after(bar);
  }

  document.addEventListener('click', (e) => {
    const x = e.target.closest?.('#strhome .scl-hide');
    if (x) {
      e.preventDefault(); e.stopPropagation();
      const sec = x.closest('section');
      const key = sec && shopKey(sec);
      if (!key) return;
      if (!hiddenList.includes(key)) hiddenList.push(key);
      saveHidden();
      sec.style.transition = 'opacity .2s, transform .2s'; sec.style.opacity = '0'; sec.style.transform = 'scale(.97)';
      setTimeout(() => { sec.style.opacity = ''; sec.style.transform = ''; sec.style.transition = ''; hideShops(); liveFirst(); }, 200);
      return;
    }
    if (e.target.closest?.('#strhome > .scl-hidbar button')) {
      hiddenList = []; saveHidden(); hideShops(); liveFirst();
    }
  }, true);

  function liveFirst() {
    const home = document.getElementById('strhome');
    const sel = document.getElementById('dcfsel');
    if (!home || !sel) return;
    // Our extra choices (the site redraws the menu now and then).
    for (const [v, label] of EXTRA) {
      if (!sel.querySelector(`option[value="${v}"]`)) {
        const o = document.createElement('option'); o.value = v; o.textContent = label; sel.append(o);
      }
    }
    // What the site itself is filtering by (it saves this as soon as it changes).
    let siteFlt = sel.value;
    try { siteFlt = JSON.parse(localStorage.getItem('sc2_dctl') || '{}').flt || 'all'; } catch (e) {}
    // The site remembered its own "Live now" from before: that is "On sale now" here.
    if (siteFlt === 'live' && !mode) setMode('sale');
    // Our mode needs a different setting on the site: fix it.
    const siteWants = mode === 'sale' ? 'live' : mode ? 'all' : null;
    if (siteWants && siteFlt !== siteWants) { siteTo(sel, siteWants); return; }
    // Show the choice in the menu again after each redraw.
    if (mode && sel.value !== MODES[mode]) { sel.value = MODES[mode]; sel.closest('label')?.classList.add('on'); }

    const secs = [...home.querySelectorAll(':scope > section')];
    // Shops hidden by "Hot right now" come back for any other choice.
    for (const s of secs) if (s.dataset.sclHot && mode !== 'hot') { delete s.dataset.sclHot; vis(s); }
    if (mode === 'hot') {
      let n = 0;
      for (const s of secs) {
        const hot = !!s.querySelector('.fdhot.hot');
        if (hot) { if (!s.dataset.sclHid) n++; if (s.dataset.sclHot) { delete s.dataset.sclHot; vis(s); } }
        else if (!s.dataset.sclHot) { s.dataset.sclHot = '1'; vis(s); }
      }
      setNote(home, secs[0], n ? `${n} hot shop${n === 1 ? '' : 's'} right now` : 'No shops are hot right now');
      return;
    }
    if (mode !== 'tw') { setNote(home, null, ''); return; }

    const nameOf = (s) => SCLive.clean(s.querySelector('.fdban[data-open]')?.dataset.open || '');
    const on = secs.filter((s) => !s.dataset.sclHid && live[nameOf(s)] != null)
      .sort((a, b) => (live[nameOf(b)] || 0) - (live[nameOf(a)] || 0));
    const want = [...on, ...secs.filter((s) => !on.includes(s))];

    const n = new Set(on.map(nameOf)).size;
    const note = setNote(home, secs[0], n ? `${n} creator${n === 1 ? '' : 's'} live on Twitch now, at the top` : 'No creators in your drops are live on Twitch right now');
    if (!note) return;

    // Move only what is out of place, so this doesn't keep redrawing the feed.
    let ref = note;
    for (const s of want) {
      if (ref.nextElementSibling !== s) ref.after(s);
      ref = s;
    }
  }

  function found() {
    const out = [];
    for (const s of SPOTS) {
      for (const el of document.querySelectorAll(s.sel)) {
        const name = SCLive.clean(s.name(el));
        const spot = s.place(el);
        if (name && (spot.after || spot.start || spot.end)) out.push({ name, ...spot });
      }
    }
    return out;
  }

  const isDot = (e) => (e?.classList.contains('scl-dot') ? e : null);
  function dotFor(spot) {
    if (spot.after) return isDot(spot.after.nextElementSibling);
    if (spot.start) return isDot(spot.start.firstElementChild);
    return isDot(spot.end.lastElementChild);
  }

  function addDot(spot, dot) {
    if (spot.after) spot.after.after(dot);
    else if (spot.start) spot.start.prepend(dot);
    else spot.end.append(dot);
  }

  // Add or remove dots; only touches the page where something changed.
  function paint() {
    for (const spot of found()) {
      const viewers = live[spot.name];
      let dot = dotFor(spot);
      if (viewers == null) { dot?.remove(); continue; }
      if (!dot) {
        dot = document.createElement('span');
        dot.className = 'scl-dot';
        addDot(spot, dot);
      }
      const title = `Live on Twitch now · ${viewers} watching`;
      if (dot.title !== title) dot.title = title;
    }
    hideShops();
    liveFirst();
  }

  let asking = false;
  async function refresh() {
    if (asking || document.hidden) return;
    const names = [...new Set(found().map((s) => s.name))];
    if (!names.length) return;
    asking = true;
    try { live = await SCLive.get(names); } catch (e) {}
    asking = false;
    paint();
  }

  // The site redraws these parts as you move around, so look again after changes there.
  const WATCH = '#drhead, #drfol, #pgser, .cpg, .cpgi, #strhome, section.fd, .fdban, .fdbs, .dfc';
  // Our own additions (dots, ×, notes) don't count as the site drawing something new.
  const OURS = /\bscl-(dot|hide|hidbar|livenote)\b/;
  const ours = (n) => n.nodeType === 1 && OURS.test(n.getAttribute('class') || '');
  let soon = 0;
  // The site changes the page all the time (countdowns tick), so this is kept quick: a cheap
  // look at what changed first, and the page is only searched once things settle.
  const observer = new MutationObserver((records) => {
    if (soon || document.documentElement.classList.contains('scl-perf')) return; // already looking again shortly (or Performance mode behind the wheel)
    for (const m of records) {
      const t = m.target;
      if (t.nodeType !== 1) continue;
      let drawn = false;
      for (const n of m.addedNodes) if (n.nodeType === 1 && !ours(n)) { drawn = true; break; }
      if (!drawn) for (const n of m.removedNodes) if (ours(n) && n.classList.contains('scl-dot')) { drawn = true; break; }
      if (!drawn || !(t.matches(WATCH) || t.closest('#drhead, #drfol, #pgser'))) continue;
      soon = setTimeout(() => { soon = 0; paint(); refresh(); }, 300);
      return;
    }
  });

  const style = document.createElement('style');
  style.textContent = STYLE;
  document.documentElement.append(style);
  observer.observe(document.body, { childList: true, subtree: true });
  setInterval(() => { if (!document.documentElement.classList.contains('scl-perf')) refresh(); }, 60000);
  document.addEventListener('visibilitychange', refresh);
  refresh();
})();
