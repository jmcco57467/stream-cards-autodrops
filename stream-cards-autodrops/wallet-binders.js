// "Binders" button when viewing someone's wallet: it sits beside "View profile" and opens a list
// of their binders (featured ones first). Tapping one opens the site's own binder showcase.
// The site keeps the wallet it looked up in window.SCL.peek; the button stays hidden until that
// has loaded, and says "No binders" when they have none with cards in them. The site's own
// list of binders under the wallet is hidden, since the button shows the same thing.
// On PC, layout buttons above the cards spread the wallet across the screen (below), and
// picking an item in the side menu closes the wallet. "View profile" opens their Twitch.
// Runs in the page (MAIN world) to read that.
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (t) => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  const FOUNDER = {
    fnd_founder: ['Founders Edition', 'a/fnd/founder-gold.webp'],
    fnd_beta_forge: ['Beta Forge Card', 'a/fnd/forge-front.webp'],
    fnd_beta_forge_2: ['Beta Forge Card Level 2', 'a/fnd/forge2-front.webp'],
  };

  const css = document.createElement('style');
  css.textContent = `
    /* the site's own list of their binders under the wallet: the button does this */
    .pkw .pkw-bn { display: none !important; }
    .scwb-btn { display: inline-flex; align-items: center; gap: 6px; margin: 8px 0 0 6px; padding: 6px 13px;
      border-radius: 999px; border: 1px solid rgba(163,92,255,.55); background: rgba(163,92,255,.18); color: #eadcff;
      font: 700 13px/1 var(--ui, system-ui), sans-serif; cursor: pointer; vertical-align: middle; }
    .scwb-btn:hover { background: rgba(163,92,255,.32); }
    .scwb-btn svg { width: 15px; height: 15px; }
    .scwb-btn[disabled] { opacity: .5; cursor: default; background: rgba(255,255,255,.04); border-color: rgba(255,255,255,.14); }
    .scwb-btn.scwb-alone { margin-left: 0; }
    .scwb { position: fixed; inset: 0; z-index: 9750; display: flex; align-items: flex-end; justify-content: center;
      background: rgba(3,4,10,.6); animation: scwb-f .2s ease; }
    .scwb-in { width: min(100%, 520px); max-height: 75vh; overflow-y: auto; box-sizing: border-box; padding: 16px 16px 20px;
      border-radius: 22px 22px 0 0; border: 1px solid rgba(160,150,255,.3); border-bottom: 0;
      background: linear-gradient(180deg, #171a3d, #0b0e26); box-shadow: 0 -12px 34px rgba(0,0,0,.6); color: #fff;
      animation: scwb-u .26s cubic-bezier(.3,.9,.3,1); }
    @media (min-width: 700px) { .scwb { align-items: center; } .scwb-in { border-radius: 22px; border-bottom: 1px solid rgba(160,150,255,.3); } }
    .scwb-hd { display: flex; align-items: center; gap: 10px; margin-bottom: 12px; }
    .scwb-hd b { flex: 1; font: 800 16px/1.2 var(--ui, system-ui), sans-serif; }
    .scwb-x { width: 34px; height: 34px; border-radius: 50%; border: 1px solid rgba(255,255,255,.16); background: rgba(255,255,255,.05);
      color: #fff; font: 700 18px/1 system-ui; cursor: pointer; }
    .scwb-it { display: grid; grid-template-columns: 46px 1fr auto; align-items: center; gap: 12px; width: 100%; margin-bottom: 9px;
      padding: 9px 12px 9px 9px; border-radius: 15px; border: 1px solid rgba(255,255,255,.1); background: rgba(255,255,255,.04);
      color: #fff; font: inherit; text-align: left; cursor: pointer; }
    .scwb-it:hover { border-color: rgba(163,92,255,.6); background: rgba(163,92,255,.12); }
    .scwb-it.ft { border-color: rgba(255,200,58,.45); }
    .scwb-cv { width: 46px; height: 58px; border-radius: 7px 10px 10px 7px; background: linear-gradient(135deg, var(--c1), var(--c2));
      box-shadow: inset 5px 0 0 rgba(0,0,0,.25); }
    .scwb-cv.tx { background: var(--cov) center/cover, linear-gradient(135deg, var(--c1), var(--c2)); }
    .scwb-tx b { display: block; font: 800 14px/1.2 var(--ui, system-ui), sans-serif; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .scwb-tx small { display: block; margin-top: 4px; color: #a9a4c8; font: 600 12px/1 var(--ui, system-ui), sans-serif; }
    .scwb-tx i { font-style: normal; color: #ffc83a; }
    .scwb-it em { font: 700 12px/1 var(--ui, system-ui), sans-serif; font-style: normal; color: var(--ac, #2de2a8); white-space: nowrap; }
    /* PC only (900px and wider): layout buttons above the cards. Phones keep the site's view. */
    .scww { display: none; }
    @media (min-width: 900px) {
      /* The buttons sit right after "Their layout / Rarest first", same height and shape. */
      .pkw .scww { display: flex; align-items: center; gap: 6px; flex: none; margin-left: 10px; padding-left: 12px;
        border-left: 1px solid rgba(255,255,255,.12); }
      .pkw .scww-row { display: flex; margin: 0 0 12px; }
      .pkw .scww-row .scww { margin-left: 0; padding-left: 0; border-left: 0; }
      .pkw .scww button { display: grid; place-items: center; box-sizing: border-box; width: 40px; height: 30px; margin: 0; padding: 0;
        border-radius: 999px; border: 1px solid rgba(255,255,255,.14); background: transparent; color: #cfdcd8; cursor: pointer; }
      .pkw .scww button:hover { border-color: rgba(255,255,255,.3); }
      .pkw .scww button.on { background: rgba(var(--acr,45,226,168),.16); border-color: rgba(var(--acr,45,226,168),.55); color: #fff; }
      .pkw .scww svg { display: block; width: 18px; height: 18px; }
      /* The page itself is the same in every layout, only the cards change: header and
         "Viewing a wallet" on the left, stats their usual size, cards one size (Compact smaller). */
      body > .pkw[data-scww]:not(.chome):not(.cfd) .pkw-in { width: min(100%, 1480px); padding-left: 40px; padding-right: 40px; }
      body > .pkw[data-scww]:not(.chome):not(.cfd) .pkw-top { grid-template-columns: 44px auto 1fr; }
      body > .pkw[data-scww]:not(.chome):not(.cfd) .pkw-tag { justify-self: start; margin-left: 10px; }
      body > .pkw[data-scww]:not(.chome):not(.cfd) .pkw-st { max-width: 580px; }
      body > .pkw[data-scww]:not(.chome):not(.cfd) .pkw-g { justify-content: center; gap: 18px 14px; }
      /* two pages of three, like an open binder */
      body > .pkw[data-scww=spread]:not(.chome):not(.cfd) .pkw-g { grid-template-columns: repeat(3, minmax(0, 180px)) 26px repeat(3, minmax(0, 180px)); }
      body > .pkw[data-scww=spread]:not(.chome):not(.cfd) .pkw-g > :nth-child(6n+4) { grid-column-start: 5; }
      /* as many as fit */
      body > .pkw[data-scww=wide]:not(.chome):not(.cfd) .pkw-g { grid-template-columns: repeat(auto-fill, minmax(150px, 180px)); }
      /* small cards, many per row */
      body > .pkw[data-scww=compact]:not(.chome):not(.cfd) .pkw-g { grid-template-columns: repeat(auto-fill, minmax(100px, 118px)); gap: 14px 10px; }
      body > .pkw[data-scww=compact]:not(.chome):not(.cfd) .pkw-c b { font-size: 11.5px; }
    }
    /* Profiles (Shop / Wallet / Social): the Binders button sits in the Wallet tab's top row */
    .upwtb .scwb-btn { margin: 0; }
    /* Profiles > Social on PC: the clips fill the width, as many per row as fit (phones unchanged) */
    /* (!important: the site's own rule comes later in the page and won) */
    body.dk .upsoc { max-width: none !important; }
    body.dk .upsoc .qzgrid { grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)) !important; gap: 6px !important; }
    /* the Clips / Reposts switch stays where it was, centred */
    body.dk .upsoc .qztabs { max-width: 760px; margin-left: auto; margin-right: auto; }
    @keyframes scwb-f { from { opacity: 0; } }
    @keyframes scwb-u { from { transform: translateY(30px); opacity: 0; } }
  `;
  (document.head || document.documentElement).appendChild(css);

  const ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11"/><path d="M9 8h6"/></svg>';

  const keyOf = (w) => {
    const m = /@([a-z0-9_]+)/i.exec($('.pkw-n small', w)?.textContent || '');
    return m ? m[1].toLowerCase() : '';
  };

  // Their binders that have cards in them, featured first, with the cards ready for the showcase.
  function load(key) {
    const r = window.SCL && window.SCL.peek && window.SCL.peek[key];
    if (!r) return null;
    const own = {};
    for (const o of r.owned || []) own['o' + o.id] = o;
    const look = (s) => {
      if (!s) return null;
      if (String(s).indexOf('fnd_') === 0) {
        const f = FOUNDER[s];
        return f && r.founder ? { k: s, img: f[1], name: f[0], rar: 4 } : null;
      }
      const o = own[s];
      return o ? { k: 'pv_' + o.id, img: o.art, name: o.name + ' ' + o.edition + (o.of ? '/' + o.of : ''), rar: o.rarity || 0 } : null;
    };
    const feat = r.featured || [];
    const list = (r.binders || []).map((b) => ({ b, cards: (b.slots || []).map(look).filter(Boolean), ft: feat.indexOf(b.id) >= 0 }))
      .filter((x) => x.cards.length);
    list.sort((a, b) => (b.ft - a.ft) || (a.ft && b.ft ? feat.indexOf(a.b.id) - feat.indexOf(b.b.id) : 0));
    return { owner: r.wallet_id || key, list };
  }

  function cover(b) {
    try {
      const c = window.scCov && window.scCov.of(b);
      if (c) return 'style="--c1:' + esc(c.c1) + ';--c2:' + esc(c.c2) + (c.t ? ';--cov:url(' + esc(window.scCov.url(c.t)) + ')' : '') + '"' + (c.t ? ' data-tx' : '');
    } catch (e) {}
    return 'style="--c1:#7a4dff;--c2:#3b2bb0"';
  }

  function openList(wallet, key) {
    const d = load(key);
    if (!d || !d.list.length) return;
    const ov = document.createElement('div');
    ov.className = 'scwb';
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-label', 'Binders');
    const nf = d.list.filter((x) => x.ft).length;
    ov.innerHTML = '<div class="scwb-in"><div class="scwb-hd"><b>@' + esc(d.owner) + '’s binders' + (nf ? ' · ' + nf + ' featured' : '') +
      '</b><button type="button" class="scwb-x" aria-label="Close">×</button></div>' +
      d.list.map((x, i) => {
        const cv = cover(x.b), tx = cv.endsWith(' data-tx');
        return '<button type="button" class="scwb-it' + (x.ft ? ' ft' : '') + '" data-i="' + i + '"><span class="scwb-cv' + (tx ? ' tx' : '') + '" ' + cv.replace(' data-tx', '') + '></span>' +
          '<span class="scwb-tx"><b>' + esc(x.b.name || 'Binder') + '</b><small>' + x.cards.length + ' card' + (x.cards.length === 1 ? '' : 's') +
          (x.ft ? ' · <i>★ Featured</i>' : '') + '</small></span><em>View ›</em></button>';
      }).join('') + '</div>';
    const close = () => { ov.remove(); removeEventListener('keydown', onKey, true); };
    const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); close(); } };
    addEventListener('keydown', onKey, true);
    ov.addEventListener('click', (e) => {
      e.stopPropagation(); // keep the wallet's own click handler out of it
      if (e.target === ov || e.target.closest('.scwb-x')) { close(); return; }
      const it = e.target.closest('.scwb-it');
      if (!it) return;
      const x = d.list[+it.getAttribute('data-i')];
      close();
      if (typeof window.scShowcase === 'function') window.scShowcase({ name: x.b.name, b: x.b, owner: d.owner, cards: x.cards });
    });
    (wallet.isConnected ? wallet : document.body).appendChild(ov);
  }

  // Layout buttons (PC only, 900px and wider), above the cards on the right. The choice is
  // remembered on this device. Phones never see them and keep the site's own view.
  const LAYOUT_KEY = 'scwb_layout';
  const bars = (cols, rows, w, gapMid) => {
    const out = [];
    const cw = (20 - (cols - 1) - (gapMid ? 2 : 0)) / cols, rh = (16 - (rows - 1)) / rows;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const x = 2 + c * (cw + 1) + (gapMid && c >= cols / 2 ? 2 : 0);
      out.push(`<rect x="${x.toFixed(2)}" y="${(4 + r * (rh + 1)).toFixed(2)}" width="${cw.toFixed(2)}" height="${rh.toFixed(2)}" rx="${w}"/>`);
    }
    return '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' + out.join('') + '</svg>';
  };
  const LAYOUTS = [
    { id: 'spread', name: 'Open binder (two pages of 3)', icon: bars(6, 2, 0.6, true) },
    { id: 'wide', name: 'Wide (big cards, fill the screen)', icon: bars(5, 2, 0.8) },
    { id: 'compact', name: 'Compact (small cards, many per row)', icon: bars(6, 3, 0.5) },
  ];
  function layoutNow() {
    let v = '';
    try { v = localStorage.getItem(LAYOUT_KEY) || ''; } catch (e) {}
    return LAYOUTS.some((l) => l.id === v) ? v : 'spread';
  }
  function layouts(wallet) {
    if (wallet.classList.contains('chome') || wallet.classList.contains('cfd')) return;
    wallet.dataset.scww = layoutNow();
    const grid = $('.pkw-g', wallet);
    if (!grid || $('.scww', wallet)) return;
    const box = document.createElement('div');
    box.className = 'scww';
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', 'Card layout');
    box.innerHTML = LAYOUTS.map((l) => '<button type="button" data-l="' + l.id + '" title="' + esc(l.name) + '" aria-label="' + esc(l.name) + '">' + l.icon + '</button>').join('');
    const mark = () => { for (const b of box.children) { const on = b.dataset.l === wallet.dataset.scww; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); } };
    mark();
    box.addEventListener('click', (e) => {
      e.stopPropagation();
      const b = e.target.closest('button[data-l]');
      if (!b) return;
      wallet.dataset.scww = b.dataset.l;
      try { localStorage.setItem(LAYOUT_KEY, b.dataset.l); } catch (err) {}
      mark();
    });
    const srt = $('.pkw-srt', wallet);
    if (srt) srt.appendChild(box);
    else { const row = document.createElement('div'); row.className = 'scww-row'; row.appendChild(box); grid.before(row); }
  }

  function setup(wallet) {
    if (wallet.dataset.scwb) return;
    layouts(wallet);
    const key = keyOf(wallet);
    if (!key) return;
    wallet.dataset.scwb = '1';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'scwb-btn';
    btn.hidden = true;
    btn.innerHTML = ICON + '<span>Binders</span>';
    // Beside "View profile" (which may be added a moment after the wallet opens).
    const place = () => {
      const prof = [...wallet.querySelectorAll('.pkw-h button, .pkw-h a')].find((b) => b !== btn && /view profile/i.test(b.textContent));
      if (prof) { if (prof.nextElementSibling !== btn) { btn.classList.remove('scwb-alone'); prof.after(btn); } }
      else if (!btn.isConnected) { btn.classList.add('scwb-alone'); ($('.pkw-n', wallet) || $('.pkw-h', wallet) || wallet).appendChild(btn); }
    };
    place();
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!btn.disabled) openList(wallet, key);
    });
    let tries = 0;
    (function wait() {
      if (!wallet.isConnected) return;
      place();
      const d = load(key);
      if (!d) { if (tries++ < 40) setTimeout(wait, 250); return; }
      const n = d.list.length, nf = d.list.filter((x) => x.ft).length;
      btn.hidden = false;
      setTimeout(place, 700); setTimeout(place, 2500);
      btn.disabled = !n;
      btn.querySelector('span').textContent = !n ? 'No binders' : 'Binders (' + n + ')' + (nf ? ' · ★ ' + nf + ' featured' : '');
      btn.title = n ? 'See @' + key + '’s binders' : '@' + key + ' has no binders with cards yet';
    })();
  }

  // On PC the wallet sits beside the side menu, and picking Home, Drops or any other item there
  // switched the page underneath while the wallet stayed on top. Close it so you see that page.
  // (The site already does this for its creator pages, which use the same panel.)
  addEventListener('click', (e) => {
    const t = e.target.closest && e.target.closest('#dksb button, #dksb a, #dksb [data-dk], #dkrail .dki, .tab[data-view]');
    if (!t || t.closest('.pkw')) return;
    for (const w of document.querySelectorAll('body > .pkw:not(.chome):not(.cfd)')) {
      if (w.dataset.scwbClosing) continue;
      w.dataset.scwbClosing = '1';
      w.classList.add('out');
      setTimeout(() => w.remove(), 260);
    }
  }, true);

  // "View profile" on a wallet opens their Twitch channel in a new tab (the site's profile
  // page sent you Home). Without a Twitch account on record it does what the site does.
  addEventListener('click', (e) => {
    const t = e.target.closest && e.target.closest('.pkw .lvpview');
    if (!t) return;
    const key = keyOf(t.closest('.pkw'));
    const r = key && window.SCL && window.SCL.peek && window.SCL.peek[key];
    const login = r && String(r.login || '').trim();
    if (!login) return;
    e.stopImmediatePropagation();
    e.preventDefault();
    window.open('https://www.twitch.tv/' + encodeURIComponent(login), '_blank', 'noopener');
  }, true);

  // ---- Profiles (the Shop / Wallet / Social page) ----
  // Their Wallet tab starts with a row holding the zoom button; the Binders button goes on its
  // left (on your own profile that spot has "Open my wallet", so nothing is added there).
  function profileBtn() {
    const wrap = document.querySelector('#fpb .upw[data-w]');
    const row = wrap && wrap.querySelector('[data-upp="wallet"] .upwtb');
    if (!row || row.querySelector('.scwb-btn, .upwmine')) return;
    const key = String(wrap.getAttribute('data-w') || '').toLowerCase();
    if (!key) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'scwb-btn';
    btn.hidden = true;
    btn.innerHTML = ICON + '<span>Binders</span>';
    btn.addEventListener('click', (e) => { e.stopPropagation(); if (!btn.disabled) openList(document.body, key); });
    const slot = row.firstElementChild;
    if (slot && slot.tagName === 'SPAN' && !slot.children.length) slot.append(btn); else row.prepend(btn);
    let tries = 0;
    (function wait() {
      if (!btn.isConnected) return;
      const d = load(key);
      if (!d) { if (tries++ < 40) setTimeout(wait, 250); return; }
      const n = d.list.length, nf = d.list.filter((x) => x.ft).length;
      btn.hidden = false;
      btn.disabled = !n;
      btn.querySelector('span').textContent = !n ? 'No binders' : 'Binders (' + n + ')' + (nf ? ' · ★ ' + nf + ' featured' : '');
      btn.title = n ? 'See @' + key + '’s binders' : '@' + key + ' has no binders with cards yet';
    })();
  }
  let profT = 0;
  const watchProfiles = () => {
    const fp = document.getElementById('fpro');
    if (!fp) return false;
    new MutationObserver(() => { clearTimeout(profT); profT = setTimeout(profileBtn, 120); }).observe(fp, { childList: true, subtree: true });
    profileBtn();
    return true;
  };

  // The wallet is added straight onto the page body.
  const scan = () => { for (const w of document.querySelectorAll('body > .pkw:not([data-scwb])')) setup(w); };
  const start = () => {
    new MutationObserver(() => { scan(); if (!profWatched) profWatched = watchProfiles(); }).observe(document.body, { childList: true });
    scan();
    profWatched = watchProfiles();
  };
  let profWatched = false;
  if (document.body) start(); else addEventListener('DOMContentLoaded', start);
})();
