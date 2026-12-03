// Favorite friends (PC). Star a friend (the ☆ on their row in Friends on Home, or "Favorite" on
// their profile) and they're pinned in a panel that shows in the empty space beside the page
// while the left menu is collapsed. Click a friend to open their profile, or "Shop" to go
// straight to their shop. Who's live comes from the site's own Friends list on Home.
// Under them, pinned cards: open a card in a shop and tap "Pin" under Card info. The panel shows
// one pinned card at a time with its cost (no names), with arrows under it for the others; click
// the card to go back to its shop (the site opens the shop with that card showing).
// Secret squash: "tap to enable secret squash" at the bottom of Squash's profile adds a squash
// under the pinned cards that plays a sound when tapped (localStorage "scl_sqsh").
// On phones the same favorites, pinned cards and squash sit on Home, between the banner and the
// Discover / Favorites tabs (each list scrolls sideways).
// Saved on this device (localStorage "scl_favfr" and "scl_pincards"). Runs in the page (MAIN
// world) to use the site's own profile opener (scOpenProfile).
(() => {
  const KEY = 'scl_favfr';
  const lc = (s) => String(s || '').replace(/^@/, '').trim().toLowerCase();
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // A picture link: the web, a picture kept in the page, or one of the site's own files.
  const okImg = (u) => (u && (/^(https:|data:image\/)/.test(u) || u.startsWith(location.origin + '/') || !/^[a-z][a-z0-9+.-]*:/i.test(u)) ? u : '');

  // [{ w: wallet id, name, av: picture, cre: has a shop, live, st: status line }]
  let favs = [];
  try { favs = JSON.parse(localStorage.getItem(KEY) || '[]'); if (!Array.isArray(favs)) favs = []; } catch (e) {}
  favs = favs.filter((f) => f && lc(f.w));
  const save = () => { try { favs.length ? localStorage.setItem(KEY, JSON.stringify(favs.slice(0, 40))) : localStorage.removeItem(KEY); } catch (e) {} };
  const find = (w) => favs.find((f) => f.w === lc(w));

  // [{ k: the site's card key, w: creator, img: picture, amt: cost, ic: cost icon, g: glow colour }]
  const PKEY = 'scl_pincards';
  let pins = [], pi = 0;
  try { pins = JSON.parse(localStorage.getItem(PKEY) || '[]'); if (!Array.isArray(pins)) pins = []; } catch (e) {}
  pins = pins.filter((p) => p && p.k);
  const psave = () => { try { pins.length ? localStorage.setItem(PKEY, JSON.stringify(pins.slice(0, 60))) : localStorage.removeItem(PKEY); } catch (e) {} };
  const pfind = (k) => pins.find((p) => p.k === k);

  // ---------- secret squash ----------
  const SQ_KEY = 'scl_sqsh';
  const SQ_PROFILE = 'squash'; // whose profile has the switch
  // the squash picture (kept in here, so nothing is loaded from another site)
  const SQ_IMG = 'data:image/webp;base64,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';
  const SQ_SOUND = 'https://content-storage.voicemod.net/b0806aeaff2bd3df4cf18cc15c0843278b264564cccd6d83a76350fc3f034e07'; // the sound it plays
  let sqOn = false;
  try { sqOn = localStorage.getItem(SQ_KEY) === '1'; } catch (e) {}
  const sqSet = (on) => { sqOn = on; try { on ? localStorage.setItem(SQ_KEY, '1') : localStorage.removeItem(SQ_KEY); } catch (e) {} };

  const PIN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3h6l-1 6 4 4v2h-5v6l-1 1-1-1v-6H6v-2l4-4z"/></svg>';
  const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.2l2.6 5.5 6 .8-4.4 4.1 1.1 6-5.3-2.9-5.3 2.9 1.1-6-4.4-4.1 6-.8z"/></svg>';
  const STYLE = `
    /* Slides out from behind the left menu when it's collapsed, and back behind it when it opens
       (the menu sits above the page, so the panel passes under it). */
    #scff { position: fixed; z-index: 60; display: flex; flex-direction: column; gap: 10px; padding: 14px 12px 12px;
      border-radius: 18px; border: 1px solid rgba(255,255,255,.08); background: rgba(10,16,20,.72);
      box-shadow: 0 10px 30px rgba(0,0,0,.35); color: #f2f6f5; font-family: var(--ui, Inter, system-ui, sans-serif);
      visibility: hidden; pointer-events: none; transform: translateX(var(--scff-out, -320px)); will-change: transform;
      transition: transform .5s cubic-bezier(.4,0,.2,1), visibility 0s linear .5s !important; }
    #scff.on { visibility: visible; pointer-events: auto; transform: none;
      transition: transform .5s cubic-bezier(.4,0,.2,1), visibility 0s !important; }
    /* (!important, and no reduced-motion exception: with Windows' "Animation effects" off, the site
       makes every transition instant, and this slide was asked for.) */
    #scff .scff-fv { display: flex; flex-direction: column; gap: 10px; min-height: 0; flex: 0 1 auto; }
    #scff .scff-h { display: flex; align-items: center; gap: 8px; padding: 0 4px; }
    #scff .scff-h b { font: 600 12px/1 Rajdhani, "Segoe UI", system-ui, sans-serif; letter-spacing: .18em; text-transform: uppercase; color: rgb(147,163,159); }
    #scff .scff-h svg { width: 14px; height: 14px; fill: #ffc83a; }
    #scff .scff-h span { margin-left: auto; font: 700 11px/1 system-ui, sans-serif; color: rgb(127,147,141); }
    #scff .scff-l { display: flex; flex-direction: column; gap: 4px; overflow-y: auto; min-height: 0; margin: 0 -4px; padding: 0 4px; scrollbar-width: thin; }
    #scff .scff-r { display: flex; align-items: center; gap: 10px; width: 100%; padding: 7px 8px; border: 0; border-radius: 12px;
      background: transparent; color: inherit; text-align: left; cursor: pointer; font: inherit; }
    #scff .scff-r:hover { background: rgba(255,255,255,.06); }
    #scff .scff-a { position: relative; flex: none; width: 36px; height: 36px; border-radius: 50%; overflow: hidden;
      background: #1c2630; display: grid; place-items: center; font: 800 15px/1 system-ui, sans-serif; color: #9fb3ac; }
    #scff .scff-a img { width: 100%; height: 100%; object-fit: cover; }
    #scff .scff-r.live .scff-a { box-shadow: 0 0 0 2px #0a1014, 0 0 0 4px #ff3b3b; }
    #scff .scff-t { min-width: 0; flex: 1; display: flex; flex-direction: column; gap: 3px; }
    #scff .scff-t b { font-weight: 700; font-size: 14px; line-height: 1.15; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    #scff .scff-t small { font-size: 11.5px; line-height: 1.2; color: rgb(147,163,159); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    #scff .scff-r.live .scff-t small { color: #ff8a8a; }
    #scff .scff-s { flex: none; height: 26px; padding: 0 10px; border-radius: 999px; border: 1px solid rgba(255,255,255,.14);
      background: rgba(255,255,255,.05); color: #dfe9e6; font: 700 11.5px/24px system-ui, sans-serif; cursor: pointer; }
    #scff .scff-s:hover { border-color: var(--ac, #2de2a8); color: var(--ac, #2de2a8); }
    #scff .scff-e { margin: 0; padding: 4px 6px 2px; font-size: 12.5px; line-height: 1.45; color: rgb(147,163,159); }
    #scff .scff-e svg { width: 13px; height: 13px; fill: #ffc83a; vertical-align: -2px; }
    /* pinned cards: one at a time, arrows under it */
    #scff .scpc { flex: none; display: flex; flex-direction: column; gap: 10px; padding-top: 12px; border-top: 1px solid rgba(255,255,255,.07); }
    #scff .scpc .scff-h svg { fill: #7fe3ff; }
    #scff .scpc-card { position: relative; align-self: center; height: min(230px, 30vh); aspect-ratio: 2/3; padding: 0; border-radius: 11px; cursor: pointer;
      background: #0a1020; border: 1px solid color-mix(in srgb, var(--g, #7fe3ff) 65%, transparent);
      box-shadow: 0 0 14px color-mix(in srgb, var(--g, #7fe3ff) 45%, transparent); overflow: hidden; transition: transform .12s; }
    #scff .scpc-card:hover { transform: translateY(-2px); }
    #scff .scpc-card img { display: block; width: 100%; height: 100%; object-fit: cover; }
    #scff .scpc-amt { position: absolute; left: 50%; bottom: 7px; transform: translateX(-50%); display: inline-flex; align-items: center; gap: 5px;
      padding: 4px 9px; border-radius: 999px; background: rgba(6,10,14,.82); color: #fff; font: 800 12.5px/1 system-ui, sans-serif; white-space: nowrap; }
    #scff .scpc-ic { flex: none; width: 15px; height: 15px; border-radius: 50%; background: radial-gradient(circle at 35% 35%, #ffe38a, #e0a21b) center/cover no-repeat; }
    #scff .scpc-ic.pic { border-radius: 3px; background: transparent center/contain no-repeat; }
    #scff .scpc-x { position: absolute; right: 5px; top: 5px; width: 24px; height: 24px; border: 0; border-radius: 50%; display: grid; place-items: center;
      background: rgba(6,10,14,.75); color: #fff; font: 700 15px/1 system-ui, sans-serif; cursor: pointer; opacity: 0; transition: opacity .15s; }
    #scff .scpc-card:hover .scpc-x, #scff .scpc-x:focus-visible { opacity: 1; }
    #scff .scpc-nav { display: flex; align-items: center; justify-content: center; gap: 14px; }
    #scff .scpc-nav button { width: 32px; height: 32px; padding: 0; border-radius: 50%; border: 1px solid rgba(255,255,255,.14); background: rgba(255,255,255,.05);
      color: #dfe9e6; display: grid; place-items: center; cursor: pointer; }
    #scff .scpc-nav button:hover { border-color: var(--ac, #2de2a8); color: var(--ac, #2de2a8); }
    #scff .scpc-nav svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 2.6; stroke-linecap: round; stroke-linejoin: round; }
    #scff .scpc-nav span { min-width: 44px; text-align: center; font: 700 12px/1 system-ui, sans-serif; color: rgb(147,163,159); }
    /* secret squash, under the pinned cards */
    #scff .scsq { flex: none; display: flex; justify-content: center; padding-top: 4px; }
    #scff .scsq[hidden] { display: none; }
    #scff .scsq-b { width: min(96px, 12vh); height: min(96px, 12vh); padding: 0; border: 0; background: none; cursor: pointer; }
    #scff .scsq-b img, #scff .scsq-b svg { width: 100%; height: 100%; object-fit: contain; filter: drop-shadow(0 4px 10px rgba(0,0,0,.45)); }
    /* squished flat from the top, held a moment, then springs back up */
    :is(#scff, #scfm) .scsq-b img { transform-origin: 50% 100%; }
    :is(#scff, #scfm) .scsq-b.pop img { animation: scsq-pop .75s ease-out !important; }
    @keyframes scsq-pop {
      0% { transform: scale(1, 1); }
      12% { transform: scale(1.45, .42); }
      45% { transform: scale(1.45, .42); }
      62% { transform: scale(.88, 1.16); }
      78% { transform: scale(1.06, .94); }
      100% { transform: scale(1, 1); } }
    /* phones: on Home, between the banner and the Discover / Favorites tabs. Hidden, it folds up and
       fades out over a second (the gap under it closes too). !important: the site makes every
       transition instant when the phone asks for less motion, and this one was asked for. */
    #scfmw { display: grid; grid-template-rows: 1fr; overflow: hidden; border-radius: 16px; transform-origin: 50% 0;
      transition: grid-template-rows 1s cubic-bezier(.4,0,.2,1), opacity .8s ease, transform 1s cubic-bezier(.4,0,.2,1), margin-bottom 1s cubic-bezier(.4,0,.2,1) !important; }
    #scfmw > #scfm { min-height: 0; overflow: hidden; transition: padding 1s cubic-bezier(.4,0,.2,1), border-width 1s, border-color 1s !important; }
    #scfmw.off > #scfm { padding-top: 0; padding-bottom: 0; border-top-width: 0; border-bottom-width: 0; border-color: transparent; }
    #scfmw.off { grid-template-rows: 0fr; opacity: 0; transform: scale(.96); margin-bottom: -10px; pointer-events: none; }
    body:not(.dk) #app > .title :is(h1, .bmark) { cursor: pointer; }
    #scfm { display: flex; flex-direction: column; gap: 10px; padding: 12px 12px 10px; border-radius: 16px;
      border: 1px solid rgba(255,255,255,.08); background: rgba(255,255,255,.035); box-shadow: inset 0 1px 0 rgba(255,255,255,.05);
      color: #f2f6f5; font-family: var(--ui, Inter, system-ui, sans-serif); }
    #scfm .scff-h { display: flex; align-items: center; gap: 8px; padding: 0 2px; }
    #scfm .scff-h b { font: 600 12px/1 Rajdhani, "Segoe UI", system-ui, sans-serif; letter-spacing: .18em; text-transform: uppercase; color: rgb(147,163,159); }
    #scfm .scff-h svg { width: 14px; height: 14px; fill: #ffc83a; }
    #scfm .scfm-pin .scff-h svg { fill: #7fe3ff; }
    #scfm .scff-h span { margin-left: auto; font: 700 11px/1 system-ui, sans-serif; color: rgb(127,147,141); }
    #scfm .scff-e { margin: 0; padding: 0 2px; font-size: 12.5px; line-height: 1.45; color: rgb(147,163,159); }
    #scfm .scfm-pin { padding-top: 10px; border-top: 1px solid rgba(255,255,255,.07); }
    #scfm .scfm-fv, #scfm .scfm-pin { display: flex; flex-direction: column; gap: 9px; min-width: 0; }
    #scfm .scfm-row { display: flex; gap: 12px; overflow-x: auto; overscroll-behavior-x: contain; scrollbar-width: none;
      margin: 0 -12px; padding: 4px 12px 4px; }
    #scfm .scfm-row::-webkit-scrollbar { display: none; }
    #scfm .scfm-f { flex: none; width: 64px; display: flex; flex-direction: column; align-items: center; gap: 5px; cursor: pointer; }
    #scfm .scfm-a { width: 52px; height: 52px; border-radius: 50%; overflow: hidden; background: #1c2630;
      display: grid; place-items: center; font: 800 19px/1 system-ui, sans-serif; color: #9fb3ac; }
    #scfm .scfm-a img { width: 100%; height: 100%; object-fit: cover; }
    #scfm .scfm-f.live .scfm-a { box-shadow: 0 0 0 2px #0a1014, 0 0 0 4px #ff3b3b; }
    #scfm .scfm-f b { max-width: 100%; font-weight: 700; font-size: 12px; line-height: 1.15; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    #scfm .scfm-s { padding: 3px 9px; border-radius: 999px; border: 1px solid rgba(255,255,255,.14); background: rgba(255,255,255,.05);
      color: #dfe9e6; font: 700 10.5px/1.2 system-ui, sans-serif; cursor: pointer; }
    #scfm .scfm-c { position: relative; flex: none; height: 124px; aspect-ratio: 2/3; border-radius: 10px; overflow: hidden; cursor: pointer;
      background: #0a1020; border: 1px solid color-mix(in srgb, var(--g, #7fe3ff) 65%, transparent);
      box-shadow: 0 0 10px color-mix(in srgb, var(--g, #7fe3ff) 40%, transparent); }
    #scfm .scfm-c img { display: block; width: 100%; height: 100%; object-fit: cover; }
    #scfm .scpc-amt { position: absolute; left: 50%; bottom: 6px; transform: translateX(-50%); display: inline-flex; align-items: center; gap: 4px;
      padding: 3px 7px; border-radius: 999px; background: rgba(6,10,14,.82); color: #fff; font: 800 11px/1 system-ui, sans-serif; white-space: nowrap; }
    #scfm .scpc-ic { flex: none; width: 13px; height: 13px; border-radius: 50%; background: radial-gradient(circle at 35% 35%, #ffe38a, #e0a21b) center/cover no-repeat; }
    #scfm .scpc-ic.pic { border-radius: 3px; background: transparent center/contain no-repeat; }
    #scfm .scpc-x { position: absolute; right: 4px; top: 4px; width: 22px; height: 22px; padding: 0; border: 0; border-radius: 50%; display: grid; place-items: center;
      background: rgba(6,10,14,.7); color: #fff; font: 700 14px/1 system-ui, sans-serif; cursor: pointer; opacity: .8; }
    #scfm .scsq { display: flex; justify-content: center; }
    #scfm .scsq-b { width: 60px; height: 60px; padding: 0; border: 0; background: none; cursor: pointer; }
    #scfm .scsq-b img { width: 100%; height: 100%; object-fit: contain; filter: drop-shadow(0 4px 10px rgba(0,0,0,.45)); }
    .ch-foot.scsq-foot { position: relative; }
    .ch-foot .scsq-tog { position: absolute; right: 18px; top: 50%; transform: translateY(-50%); padding: 4px 8px; border-radius: 8px;
      color: rgba(255,255,255,.4); font: inherit; cursor: pointer; }
    .ch-foot .scsq-tog:hover { color: #f2a31b; background: rgba(242,163,27,.08); }
    .ch-foot .scsq-tog.on { color: #f2a31b; }
    @media (max-width: 760px) { .ch-foot .scsq-tog { position: static; transform: none; display: block; width: max-content; margin: 10px 0 0 auto; } }
    /* "Pin" in a shop's card window */
    #shmod .scpc-pin { width: 100%; margin-top: 8px; }
    #shmod .scpc-pin svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linejoin: round; }
    #shmod .scpc-pin.on { border-color: rgba(127,227,255,.9); background: rgba(127,227,255,.18); color: #e6fbff; }
    #shmod .scpc-pin.on svg { fill: currentColor; }
    /* the star on each friend in Home's Friends list */
    .dkr-fr .scff-star { flex: none; display: inline-grid; place-items: center; width: 26px; height: 26px; margin-left: 2px; border-radius: 50%;
      color: rgba(255,255,255,.35); cursor: pointer; }
    .dkr-fr .scff-star svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linejoin: round; }
    .dkr-fr .scff-star:hover { color: #ffc83a; background: rgba(255,255,255,.06); }
    .dkr-fr .scff-star.on { color: #ffc83a; }
    .dkr-fr .scff-star.on svg { fill: currentColor; }
    /* "Favorite" beside Follow on a profile */
    .upbt .scff-pf { display: inline-flex; align-items: center; gap: 6px; }
    .upbt .scff-pf svg { width: 15px; height: 15px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linejoin: round; }
    .upbt .scff-pf.on { color: #ffc83a; border-color: rgba(255,200,58,.5); }
    .upbt .scff-pf.on svg { fill: currentColor; }
  `;

  // ---------- the panel ----------
  let sqBox = null;
  function paintSquash() {
    paintMob();
    if (!sqBox) return;
    if (sqBox.hidden !== !sqOn) sqBox.hidden = !sqOn;
    if (sqOn && !sqBox.firstChild) {
      sqBox.innerHTML = `<button type="button" class="scsq-b" data-scsq title="Squash!"><img alt="Squash" src="${SQ_IMG}"></button>`;
    }
  }
  // Squished on every tap; the sound plays at most once a minute (kept across reloads and tabs).
  const SQ_WAIT = 60000, SQ_LAST = 'scl_sqsh_t';
  let sound = null;
  function squash(b) {
    b.classList.remove('pop');
    void b.offsetWidth; // start the squish again on every tap
    b.classList.add('pop');
    if (!SQ_SOUND) return;
    let last = 0;
    try { last = +localStorage.getItem(SQ_LAST) || 0; } catch (e) {}
    const now = Date.now();
    if (now - last < SQ_WAIT && now >= last) return;
    try { localStorage.setItem(SQ_LAST, String(now)); } catch (e) {}
    try {
      if (!sound) { sound = new Audio(SQ_SOUND); sound.preload = 'auto'; }
      sound.currentTime = 0;
      sound.play().catch(() => {});
    } catch (e) {}
  }
  // The switch at the bottom of Squash's profile (not anyone else's).
  function sqMark() {
    const foot = document.querySelector(`#fpb .upw[data-w="${SQ_PROFILE}"] .ch-foot`);
    if (!foot) return;
    let t = foot.querySelector(':scope > .scsq-tog');
    if (!t) {
      foot.classList.add('scsq-foot');
      t = document.createElement('span');
      t.className = 'scsq-tog';
      t.setAttribute('role', 'button');
      t.tabIndex = 0;
      foot.append(t);
    }
    const lab = sqOn ? 'secret squash enabled · tap to turn off' : 'tap to enable secret squash';
    if (t.textContent !== lab) t.textContent = lab;
    t.classList.toggle('on', sqOn);
  }

  let panel = null, favBox = null, pinBox = null, painted = '', pinPainted = '';
  function paint() {
    if (!panel) return;
    paintMob();
    paintPins();
    const key = JSON.stringify(favs);
    if (key === painted) return;
    painted = key;
    const rows = favs.map((f) => {
      const av = okImg(f.av) ? `<img alt="" src="${esc(f.av)}">` : esc((f.name || f.w).charAt(0).toUpperCase());
      const st = f.live ? (f.st || 'Live now') : (f.st || `@${f.w}`);
      return `<div class="scff-r${f.live ? ' live' : ''}" role="button" tabindex="0" data-scff="${esc(f.w)}" title="Open ${esc(f.name || f.w)}'s profile">` +
        `<span class="scff-a">${av}</span><span class="scff-t"><b>${esc(f.name || f.w)}</b><small>${esc(st)}</small></span>` +
        (f.cre ? `<button type="button" class="scff-s" data-scff-shop="${esc(f.w)}" title="Open ${esc(f.name || f.w)}'s shop">Shop</button>` : '') + '</div>';
    }).join('');
    favBox.innerHTML = `<div class="scff-h">${STAR}<b>Favorites</b><span>${favs.length || ''}</span></div>` +
      (favs.length ? `<div class="scff-l">${rows}</div>`
        : `<p class="scff-e">Tap the ${STAR} on a friend in Friends on Home, or <b>Favorite</b> on their profile, to keep them here.</p>`);
  }

  const ARROW = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  function paintPins() {
    paintMob();
    if (!pinBox) return;
    if (pins.length) pi = ((pi % pins.length) + pins.length) % pins.length;
    const key = JSON.stringify(pins) + pi;
    if (key === pinPainted) return;
    pinPainted = key;
    const p = pins[pi];
    if (!p) {
      pinBox.innerHTML = `<div class="scff-h">${PIN}<b>Pinned cards</b><span></span></div>` +
        `<p class="scff-e">Open a card in a shop and tap <b>Pin</b> to keep it here.</p>`;
      return;
    }
    pinBox.innerHTML = `<div class="scff-h">${PIN}<b>Pinned cards</b><span>${pins.length}</span></div>` +
      `<div class="scpc-card" role="button" tabindex="0" data-scpc-open title="Open this card's shop">` +
        (okImg(p.img) ? `<img alt="" src="${esc(p.img)}">` : '') +
        (p.amt ? `<span class="scpc-amt"><i class="scpc-ic"></i>${esc(p.amt)}</span>` : '') +
        `<button type="button" class="scpc-x" data-scpc-un title="Unpin">&times;</button></div>` +
      (pins.length > 1 ? `<div class="scpc-nav"><button type="button" data-scpc-nav="-1" title="Previous card">${ARROW('m15 5-7 7 7 7')}</button>` +
        `<span>${pi + 1} / ${pins.length}</span><button type="button" data-scpc-nav="1" title="Next card">${ARROW('m9 5 7 7-7 7')}</button></div>` : '');
    const card = pinBox.querySelector('.scpc-card');
    if (/^#[0-9a-f]{3,8}$/i.test(p.g || '')) card.style.setProperty('--g', p.g);
    const ic = pinBox.querySelector('.scpc-ic');
    if (ic && okImg(p.ic)) { ic.classList.add('pic'); ic.style.backgroundImage = `url(${JSON.stringify(p.ic)})`; }
  }

  // ---------- phones: the same things on Home ----------
  let mob = null, mobPainted = '';
  function paintMob() {
    if (!mob) return;
    const key = JSON.stringify(favs) + JSON.stringify(pins) + sqOn;
    if (key === mobPainted) return;
    mobPainted = key;
    const fv = favs.map((f) => {
      const av = okImg(f.av) ? `<img alt="" src="${esc(f.av)}">` : esc((f.name || f.w).charAt(0).toUpperCase());
      return `<div class="scfm-f${f.live ? ' live' : ''}" role="button" tabindex="0" data-scff="${esc(f.w)}" title="Open ${esc(f.name || f.w)}'s profile">` +
        `<span class="scfm-a">${av}</span><b>${esc(f.name || f.w)}</b>` +
        (f.cre ? `<button type="button" class="scfm-s" data-scff-shop="${esc(f.w)}" title="Open ${esc(f.name || f.w)}'s shop">Shop</button>` : '') + '</div>';
    }).join('');
    const pc = pins.map((p) => `<div class="scfm-c" role="button" tabindex="0" data-scpc-open="${esc(p.k)}" title="Open this card's shop">` +
      (okImg(p.img) ? `<img alt="" src="${esc(p.img)}">` : '') +
      (p.amt ? `<span class="scpc-amt"><i class="scpc-ic"></i>${esc(p.amt)}</span>` : '') +
      `<button type="button" class="scpc-x" data-scpc-un="${esc(p.k)}" title="Unpin">&times;</button></div>`).join('');
    mob.innerHTML =
      `<div class="scfm-fv"><div class="scff-h">${STAR}<b>Favorites</b><span>${favs.length || ''}</span></div>` +
        (favs.length ? `<div class="scfm-row">${fv}</div>` : `<p class="scff-e">Tap <b>Favorite</b> on someone's profile to keep them here.</p>`) + '</div>' +
      `<div class="scfm-pin"><div class="scff-h">${PIN}<b>Pinned cards</b><span>${pins.length || ''}</span></div>` +
        (pins.length ? `<div class="scfm-row">${pc}</div>` : `<p class="scff-e">Open a card in a shop and tap <b>Pin</b> to keep it here.</p>`) + '</div>' +
      (sqOn ? `<div class="scsq"><button type="button" class="scsq-b" data-scsq title="Squash!"><img alt="Squash" src="${SQ_IMG}"></button></div>` : '');
    const cards = mob.querySelectorAll('.scfm-c');
    pins.forEach((p, i) => {
      const c = cards[i];
      if (!c) return;
      if (/^#[0-9a-f]{3,8}$/i.test(p.g || '')) c.style.setProperty('--g', p.g);
      const ic = c.querySelector('.scpc-ic');
      if (ic && okImg(p.ic)) { ic.classList.add('pic'); ic.style.backgroundImage = `url(${JSON.stringify(p.ic)})`; }
    });
  }
  // Right above Home's Discover / Favorites tabs, on phones only (PC has the side panel).
  function placeMob() {
    if (!mobW) return;
    const sh = document.getElementById('strhome');
    if (!sh || !sh.parentElement || document.body.classList.contains('dk')) { if (mobW.isConnected) mobW.remove(); return; }
    if (sh.previousElementSibling !== mobW) sh.before(mobW);
  }
  // Tapping the Stream Cards logo hides it (it folds away over a second) and shows it again, like
  // the logo shrinks the menu on PC. Remembered on this device (localStorage "scl_mobhide").
  const MH_KEY = 'scl_mobhide';
  let mobW = null, mobHide = false;
  try { mobHide = localStorage.getItem(MH_KEY) === '1'; } catch (e) {}
  function mobShow() {
    if (!mobW) return;
    mobW.classList.toggle('off', mobHide);
    if (mobHide) mobW.setAttribute('aria-hidden', 'true'); else mobW.removeAttribute('aria-hidden');
    mobW.inert = mobHide;
  }

  // ---------- pinning a card in a shop ----------
  // The card window doesn't say which card it is, so remember the card that was clicked to open it.
  let picked = '';
  function sheetInfo(k) {
    const m = document.getElementById('shmod');
    const img = document.getElementById('shimg');
    const tot = document.getElementById('shtot');
    const src = img && img.getAttribute('src');
    const info = { k, w: lc(document.querySelector('#drfol .dfc.on[data-sid]')?.dataset.sid), img: okImg(src) ? img.src : '', amt: '', ic: '', g: '' };
    if (tot) {
      // the cost of one (the window may be set to buy a few)
      const n = parseFloat((tot.textContent || '').replace(/[^\d.]/g, ''));
      const q = +(m.querySelector('#shqty button.on')?.dataset.q || 1) || 1;
      if (n > 0) info.amt = Math.round(n / q).toLocaleString('en-US');
      const pic = tot.querySelector('img');
      const tk = tot.querySelector('[style*="--im"]');
      const u = pic ? pic.getAttribute('src') : tk ? (tk.style.getPropertyValue('--im').match(/url\(\s*['"]?([^'")]+)/) || [])[1] : '';
      if (okImg(u)) try { info.ic = new URL(u, document.baseURI).href; } catch (e) {}
    }
    const g = (m.querySelector('.shsheet')?.style.getPropertyValue('--g') || '').trim();
    if (/^#[0-9a-f]{3,8}$/i.test(g)) info.g = g;
    return info;
  }
  function pinMark() {
    const m = document.getElementById('shmod');
    const sheet = m && m.querySelector('.shsheet');
    if (!sheet) return;
    let b = sheet.querySelector(':scope > .scpc-pin');
    const show = !m.hidden && !!picked;
    if (!show) { if (b && !b.hidden) b.hidden = true; return; }
    if (!b) {
      b = document.createElement('button');
      b.type = 'button';
      b.className = 'shinfo2 scpc-pin';
      b.innerHTML = PIN + '<span>Pin</span>';
      const after = sheet.querySelector(':scope > #shinfo');
      after ? after.after(b) : sheet.append(b);
    }
    if (b.hidden) b.hidden = false;
    const p = pfind(picked);
    b.classList.toggle('on', !!p);
    const lab = p ? 'Pinned' : 'Pin';
    const sp = b.querySelector('span');
    if (sp.textContent !== lab) sp.textContent = lab;
    // Keep its picture and cost up to date while it's open.
    if (p) {
      const i = sheetInfo(picked);
      let ch = false;
      for (const k of ['img', 'amt', 'ic', 'g', 'w']) if (i[k] && p[k] !== i[k]) { p[k] = i[k]; ch = true; }
      if (ch) { psave(); paintPins(); }
    }
  }
  function pinToggle() {
    if (!picked) return;
    const i = pins.findIndex((p) => p.k === picked);
    if (i >= 0) { pins.splice(i, 1); if (pi >= pins.length) pi = 0; }
    else { pins.push(sheetInfo(picked)); pi = pins.length - 1; }
    psave(); paintPins(); pinMark();
  }
  // The site opens a creator's shop with one of its cards showing for any [data-pvk] clicked.
  function openPin(p) {
    picked = p.k;
    const b = document.createElement('button');
    b.type = 'button';
    b.hidden = true;
    b.dataset.pvk = p.k;
    document.body.append(b);
    b.click();
    b.remove();
    // Not in the site's list any more (sold out and gone): the creator's shop, then.
    setTimeout(() => {
      pinMark();
      const m = document.getElementById('shmod');
      if ((!m || m.hidden) && document.getElementById('app')?.getAttribute('data-view') !== 'shop' && p.w) openProfile(p.w, true);
    }, 700);
  }

  // Shows only on PC with the menu collapsed, and only where there's room beside the page.
  function place() {
    if (!panel) return;
    const sb = document.getElementById('dksb'), app = document.getElementById('app');
    let show = document.body.classList.contains('dk') && document.body.classList.contains('scl-mini') && !!sb && !!app;
    if (show) {
      const left = sb.getBoundingClientRect().right, right = app.getBoundingClientRect().left;
      const room = right - left;
      show = room >= 210;
      if (show) {
        const w = Math.min(280, room - 32);
        const bar = document.querySelector('body.dk #app > .title');
        const tb = bar ? bar.getBoundingClientRect() : null;
        const top = Math.max(16, (tb && tb.height && tb.bottom > 0 ? tb.bottom : 72) + 16);
        const L = Math.round(left + (room - w) / 2) + 'px', W = Math.round(w) + 'px', T = Math.round(top) + 'px';
        const g = L + W + T;
        // Coming out: only once the page has stopped moving (the same spot two frames running), so
        // it starts tucked behind the menu at its final size instead of jumping partway.
        if (!panel.classList.contains('on') && g !== settled) { settled = g; size(L, W, T, room, w, top); requestAnimationFrame(place); return; }
        size(L, W, T, room, w, top);
      }
    }
    // Going away: nothing about its size changes, so it just slides back behind the menu.
    if (!show) settled = '';
    if (panel.classList.contains('on') !== show) panel.classList.toggle('on', show);
  }
  let settled = '';
  function size(L, W, T, room, w, top) {
    const s = panel.style;
    if (s.left !== L) s.left = L;
    if (s.width !== W) s.width = W;
    if (s.top !== T) s.top = T;
    const M = `calc(100vh - ${Math.round(top) + 16}px)`;
    if (s.maxHeight !== M) s.maxHeight = M;
    // How far left it slides: just far enough to be hidden behind the menu's edge.
    const O = `-${Math.round((room - w) / 2 + w + 12)}px`;
    if (s.getPropertyValue('--scff-out') !== O) s.setProperty('--scff-out', O);
  }

  // ---------- opening a profile or shop ----------
  function openProfile(w, shop) {
    const open = window.scOpenProfile || window.scProfile;
    if (typeof open !== 'function') {
      document.querySelector(`.dkr-fr [data-r="fr"][data-w="${CSS.escape(w)}"]`)?.click();
      return;
    }
    open(w);
    if (!shop) return;
    // The profile is drawn a moment later; then pick its Shop tab.
    let n = 0;
    const t = setInterval(() => {
      const wrap = document.querySelector(`#fpb .upw[data-w="${CSS.escape(w)}"]`);
      const tab = wrap && wrap.querySelector('[data-upt="shop"]');
      if (tab || ++n > 40) {
        clearInterval(t);
        if (tab && !tab.classList.contains('on')) tab.click();
      }
    }, 75);
  }

  function toggle(info) {
    const w = lc(info.w);
    if (!w) return;
    const i = favs.findIndex((f) => f.w === w);
    if (i >= 0) favs.splice(i, 1);
    else favs.push({ w, name: info.name || w, av: okImg(info.av), cre: !!info.cre, live: !!info.live, st: info.st || '' });
    save();
    paint();
    marks();
    sqMark();
  }

  // ---------- stars on the site's friends and profiles ----------
  function railInfo(row) {
    return {
      w: row.dataset.w,
      name: row.querySelector('.dkr-ft b')?.textContent?.trim(),
      av: row.querySelector('.dkr-fa img')?.getAttribute('src') || '',
      live: !!row.querySelector('.dkr-fa.live'),
      st: row.querySelector('.dkr-ft small')?.textContent?.trim() || '',
    };
  }
  function profInfo(wrap) {
    return {
      w: wrap.dataset.w,
      name: wrap.querySelector('.upnm b span')?.textContent?.trim(),
      av: wrap.querySelector('.upav img')?.getAttribute('src') || '',
      cre: wrap.classList.contains('upcre'),
    };
  }

  // Add stars where missing, show which are on, and refresh what's known about favorites
  // (name, picture, live) from what the site shows.
  function marks() {
    let changed = false;
    for (const row of document.querySelectorAll('.dkr-fr [data-r="fr"][data-w]')) {
      let star = row.querySelector(':scope > .scff-star');
      if (!star) {
        star = document.createElement('span');
        star.className = 'scff-star';
        star.setAttribute('role', 'button');
        star.tabIndex = 0;
        star.innerHTML = STAR;
        const watch = row.querySelector(':scope > .dkr-watch');
        watch ? watch.before(star) : row.append(star);
      }
      const f = find(row.dataset.w);
      star.classList.toggle('on', !!f);
      const tip = f ? 'Remove from favorites' : 'Add to favorites';
      if (star.title !== tip) star.title = tip;
      if (f) {
        const i = railInfo(row);
        for (const k of ['name', 'live', 'st']) if (i[k] != null && f[k] !== i[k]) { f[k] = i[k]; changed = true; }
        if (okImg(i.av) && f.av !== i.av) { f.av = i.av; changed = true; }
      }
    }
    const wrap = document.querySelector('#fpb .upw[data-w]');
    const bt = wrap && wrap.querySelector('.upbt');
    if (bt) {
      let b = bt.querySelector('.scff-pf');
      if (!b) {
        b = document.createElement('button');
        b.type = 'button';
        b.className = 'upfo scff-pf';
        b.innerHTML = STAR + '<span>Favorite</span>';
        bt.append(b);
      }
      const f = find(wrap.dataset.w);
      b.classList.toggle('on', !!f);
      const lab = f ? 'Favorited' : 'Favorite';
      const sp = b.querySelector('span');
      if (sp.textContent !== lab) sp.textContent = lab;
      if (f) {
        const i = profInfo(wrap);
        if (i.name && f.name !== i.name) { f.name = i.name; changed = true; }
        if (okImg(i.av) && f.av !== i.av) { f.av = i.av; changed = true; }
        if (f.cre !== i.cre) { f.cre = i.cre; changed = true; }
      }
    }
    if (changed) { save(); paint(); }
  }

  // Ours first (capture), so the site doesn't also open the row or profile underneath.
  document.addEventListener('click', (e) => {
    const t = e.target;
    if (!t || !t.closest) return;
    const star = t.closest('.dkr-fr .scff-star');
    if (star) {
      e.preventDefault(); e.stopPropagation();
      const row = star.closest('[data-r="fr"][data-w]');
      if (row) toggle(railInfo(row));
      return;
    }
    const pf = t.closest('.upbt .scff-pf');
    if (pf) {
      e.preventDefault(); e.stopPropagation();
      const wrap = pf.closest('.upw[data-w]');
      if (wrap) toggle(profInfo(wrap));
      return;
    }
    // which card opened the shop's card window
    const tile = t.closest('.pg[data-k]');
    if (tile) { picked = tile.dataset.k; setTimeout(pinMark, 0); setTimeout(pinMark, 450); }
    else if (t.closest('.shi')) { picked = ''; setTimeout(pinMark, 0); }
    // phones, on Home: the logo hides or shows favorites and pinned cards
    if (mobW && mobW.isConnected && !document.body.classList.contains('dk') && t.closest('#app > .title :is(h1, .bmark)')) {
      e.preventDefault(); e.stopPropagation();
      mobHide = !mobHide;
      try { mobHide ? localStorage.setItem(MH_KEY, '1') : localStorage.removeItem(MH_KEY); } catch (x) {}
      mobShow();
      return;
    }
    const tog = t.closest('.ch-foot .scsq-tog');
    if (tog) { e.preventDefault(); e.stopPropagation(); sqSet(!sqOn); sqMark(); paintSquash(); return; }
    const sq = t.closest('#scff [data-scsq], #scfm [data-scsq]');
    if (sq) { e.preventDefault(); e.stopPropagation(); squash(sq); return; }
    const pin = t.closest('#shmod .scpc-pin');
    if (pin) { e.preventDefault(); e.stopPropagation(); pinToggle(); return; }
    const nav = t.closest('#scff [data-scpc-nav]');
    if (nav) { e.preventDefault(); e.stopPropagation(); pi += +nav.dataset.scpcNav; paintPins(); return; }
    // (on phones every pinned card shows, and says which one it is)
    const un = t.closest('#scff [data-scpc-un], #scfm [data-scpc-un]');
    if (un) {
      e.preventDefault(); e.stopPropagation();
      const i = un.dataset.scpcUn ? pins.findIndex((p) => p.k === un.dataset.scpcUn) : pi;
      if (i >= 0) { pins.splice(i, 1); if (pi >= pins.length) pi = 0; psave(); paintPins(); pinMark(); }
      return;
    }
    const card = t.closest('#scff [data-scpc-open], #scfm [data-scpc-open]');
    if (card) { e.preventDefault(); e.stopPropagation(); const p = card.dataset.scpcOpen ? pfind(card.dataset.scpcOpen) : pins[pi]; if (p) openPin(p); return; }
    const shop = t.closest('#scff [data-scff-shop], #scfm [data-scff-shop]');
    if (shop) { e.preventDefault(); e.stopPropagation(); openProfile(shop.dataset.scffShop, true); return; }
    const row = t.closest('#scff [data-scff], #scfm [data-scff]');
    if (row) { e.preventDefault(); e.stopPropagation(); openProfile(row.dataset.scff, false); }
  }, true);
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const el = e.target && e.target.closest && e.target.closest('#scff [data-scff], #scff [data-scpc-open], #scfm [data-scff], #scfm [data-scpc-open], .dkr-fr .scff-star, .ch-foot .scsq-tog');
    if (el) { e.preventDefault(); e.stopPropagation(); el.click(); }
  }, true);

  // ---------- start ----------
  function start() {
    const style = document.createElement('style');
    style.textContent = STYLE;
    document.head.append(style);
    panel = document.createElement('aside');
    panel.id = 'scff';
    panel.setAttribute('aria-label', 'Favorite friends and pinned cards');
    favBox = document.createElement('div');
    favBox.className = 'scff-fv';
    pinBox = document.createElement('div');
    pinBox.className = 'scpc';
    sqBox = document.createElement('div');
    sqBox.className = 'scsq';
    panel.append(favBox, pinBox, sqBox);
    mob = document.createElement('section');
    mob.id = 'scfm';
    mob.setAttribute('aria-label', 'Favorites and pinned cards');
    mobW = document.createElement('div');
    mobW.id = 'scfmw';
    mobW.append(mob);
    mobShow();
    paintSquash();
    document.body.append(panel);
    paint();
    marks();
    sqMark();
    place();
    placeMob();
    // Once per frame at most: new friend rows or a profile drawn.
    let queued = false;
    new MutationObserver(() => {
      if (queued || document.documentElement.classList.contains('scl-perf')) return; // (Performance mode behind the wheel)
      queued = true;
      requestAnimationFrame(() => { queued = false; marks(); pinMark(); sqMark(); placeMob(); });
    }).observe(document.body, { childList: true, subtree: true });
    // The menu collapsing or opening, the window changing size, and pages with other widths.
    // (The menu slides, so place it again once the slide ends.)
    // Followed frame by frame while it moves, so the panel comes out as soon as there's room.
    let follow = 0;
    const track = () => {
      const until = performance.now() + 700;
      cancelAnimationFrame(follow);
      const step = () => { place(); if (performance.now() < until) follow = requestAnimationFrame(step); };
      settled = ''; // measured again from scratch: the menu is changing width right now
      step();
    };
    let wasMini = document.body.classList.contains('scl-mini');
    new MutationObserver(() => {
      const mini = document.body.classList.contains('scl-mini');
      if (mini !== wasMini) { wasMini = mini; track(); } else place();
      placeMob(); // (switched between the phone and PC layouts)
    }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    document.addEventListener('transitionend', (e) => { const id = e.target && e.target.id; if (id === 'dksb' || id === 'app') place(); }, true);
    addEventListener('resize', place);
    setInterval(() => { if (!document.documentElement.classList.contains('scl-perf')) place(); }, 1000);
    // Changed in another tab.
    addEventListener('storage', (e) => {
      if (e.key === SQ_KEY) { sqOn = e.newValue === '1'; sqMark(); paintSquash(); return; }
      if (e.key === MH_KEY) { mobHide = e.newValue === '1'; mobShow(); return; }
      if (e.key === PKEY) {
        try { pins = JSON.parse(e.newValue || '[]') || []; } catch (x) { pins = []; }
        paintPins(); pinMark();
        return;
      }
      if (e.key !== KEY) return;
      try { favs = JSON.parse(e.newValue || '[]') || []; } catch (x) { favs = []; }
      paint(); marks();
    });
  }
  if (document.body) start(); else addEventListener('DOMContentLoaded', start);
})();
