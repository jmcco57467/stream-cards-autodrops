// Booster pack shops: click a card in the pack's card list (a creator's shop) to see it big,
// with ‹ › buttons on both sides to go through every card in that booster pack.
// Arrow keys or a swipe also move, Esc / the X / a click outside close it. Tap the card (or
// "Flip", or F / Space) to turn it over and see its back, like the site's own card viewer: the
// creator's card back for the series (read by booster-back.js), or the Stream Cards back.
// The magnifying glass beside "Rip a pack" (or M) turns on a round magnifier that follows the
// mouse over the card; the mouse wheel zooms it in and out. It's for mice, so phones don't show it.
// "Rip a pack" closes
// it and scrolls to the pack's own button (it doesn't buy anything by itself).
// The site normally answers a click there with only "Found in booster packs"; this runs first.
// Uses no extension APIs, so the same file works in Chrome/Opera and Firefox.
(() => {
  const TILE = '.pggrid.pkin .pg[data-k]';
  const STYLE = `
    #scbv { position: fixed; inset: 0; z-index: 2147483000; display: flex; align-items: center; justify-content: center;
      background: rgba(4,6,14,.82); backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px);
      font: 600 14px/1.3 var(--ui, system-ui, sans-serif); color: #fff; touch-action: pan-y; animation: scbvIn .15s ease-out; }
    @keyframes scbvIn { from { opacity: 0 } }
    #scbv .scbv-box { display: flex; flex-direction: column; align-items: center; gap: 12px; max-width: calc(100vw - 150px); }
    #scbv .scbv-card { position: relative; height: min(76vh, calc((100vw - 150px) * 1.5)); aspect-ratio: 2 / 3; border-radius: 14px;
      box-shadow: 0 0 0 2px color-mix(in srgb, var(--scbv-g, #8ae9ff) 70%, transparent), 0 0 40px -4px var(--scbv-g, #8ae9ff), 0 24px 50px rgba(0,0,0,.6);
      cursor: pointer; perspective: 1400px; }
    #scbv .scbv-in { position: absolute; inset: 0; transform-style: preserve-3d; transition: transform .55s cubic-bezier(.3,1.25,.5,1); }
    #scbv .scbv-card.back .scbv-in { transform: rotateY(180deg); }
    #scbv .scbv-card.now .scbv-in { transition: none; }
    #scbv .scbv-f, #scbv .scbv-b { position: absolute; inset: 0; border-radius: 14px; overflow: hidden; background: #0a1020;
      backface-visibility: hidden; -webkit-backface-visibility: hidden; }
    #scbv .scbv-b { transform: rotateY(180deg); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px;
      color: #eafff6; background: radial-gradient(70% 50% at 50% 42%, rgba(61,245,176,.35), transparent 70%),
        repeating-linear-gradient(45deg, rgba(255,255,255,.05) 0 8px, transparent 8px 16px), linear-gradient(160deg, #10243a, #071018);
      box-shadow: inset 0 0 0 3px rgba(255,255,255,.25), inset 0 0 0 9px rgba(61,245,176,.25); }
    #scbv .scbv-b svg { width: 36%; height: auto; filter: drop-shadow(0 0 12px rgba(61,245,176,.7)); }
    #scbv .scbv-b span { font: 900 15px/1 var(--display, var(--ui, system-ui)); letter-spacing: .3em; }
    #scbv .scbv-b.own { box-shadow: inset 0 0 0 2px rgba(255,255,255,.2); }
    #scbv .scbv-b.own svg, #scbv .scbv-b.own span, #scbv .scbv-b:not(.own) img { display: none; }
    #scbv .scbv-card img { display: block; width: 100%; height: 100%; object-fit: cover; user-select: none; -webkit-user-drag: none; }
    #scbv .scbv-flip { border: 1px solid rgba(255,255,255,.25); border-radius: 99px; padding: 7px 13px; cursor: pointer;
      background: rgba(255,255,255,.08); color: #fff; font: 800 12.5px/1 var(--ui, system-ui, sans-serif); }
    #scbv .scbv-flip:hover { background: rgba(255,255,255,.18); }
    #scbv .scbv-info { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; justify-content: center; text-align: center; }
    #scbv .scbv-name { font-size: 17px; font-weight: 800; }
    #scbv .scbv-ed { color: #9fb3c8; font-size: 13px; }
    #scbv .scbv-n { color: #9fb3c8; font-size: 12px; letter-spacing: .08em; }
    #scbv .scbv-rip { border: 0; border-radius: 99px; padding: 8px 14px; cursor: pointer; color: #140a00;
      font: 900 12.5px/1 var(--ui, system-ui, sans-serif); background: linear-gradient(135deg, #ffe28a, #ffb347); }
    #scbv .scbv-nav { position: absolute; top: 50%; transform: translateY(-50%); width: 52px; height: 52px; border-radius: 50%;
      border: 1px solid rgba(255,255,255,.22); background: rgba(20,28,44,.85); color: #fff; cursor: pointer;
      display: grid; place-items: center; box-shadow: 0 6px 18px rgba(0,0,0,.45); }
    #scbv .scbv-nav:hover { background: rgba(45,226,168,.9); color: #04140e; border-color: transparent; }
    #scbv .scbv-nav svg { width: 26px; height: 26px; }
    #scbv .scbv-prev { left: 18px; } #scbv .scbv-next { right: 18px; }
    #scbv .scbv-x { position: absolute; top: 14px; right: 14px; width: 40px; height: 40px; border-radius: 50%; border: 0;
      background: rgba(255,255,255,.12); color: #fff; font-size: 22px; line-height: 1; cursor: pointer; }
    #scbv .scbv-x:hover { background: rgba(255,255,255,.22); }
    #scbv.one .scbv-nav { display: none; }
    /* magnifier: a round lens that follows the mouse over the card */
    #scbv .scbv-mag { width: 32px; height: 32px; padding: 0; border-radius: 50%; border: 1px solid rgba(255,255,255,.25);
      background: rgba(255,255,255,.08); color: #fff; cursor: pointer; display: grid; place-items: center; }
    #scbv .scbv-mag svg { width: 17px; height: 17px; }
    #scbv .scbv-mag:hover { background: rgba(255,255,255,.18); }
    #scbv .scbv-mag[aria-pressed="true"] { background: #2de2a8; color: #04140e; border-color: transparent; }
    #scbv.mag .scbv-card { cursor: none; }
    #scbv .scbv-lens { position: fixed; z-index: 3; width: 190px; height: 190px; margin: -95px 0 0 -95px; border-radius: 50%;
      overflow: hidden; pointer-events: none; display: none; background: #0a1020;
      box-shadow: 0 0 0 3px rgba(255,255,255,.85), 0 0 0 5px rgba(0,0,0,.35), 0 14px 34px rgba(0,0,0,.6); }
    #scbv .scbv-lens.on { display: block; }
    #scbv .scbv-lz { position: absolute; left: 0; top: 0; transform-origin: 0 0; }
    #scbv .scbv-lz img { display: block; width: 100%; height: 100%; object-fit: cover; }
    #scbv .scbv-lz i { position: absolute; right: 8px; bottom: 8px; }
    @media (hover: none) { #scbv .scbv-mag, #scbv .scbv-lens { display: none !important; } }
    @media (max-width: 600px) {
      #scbv .scbv-box { max-width: calc(100vw - 24px); }
      #scbv .scbv-card { height: min(68vh, calc((100vw - 40px) * 1.5)); }
      #scbv .scbv-nav { top: auto; bottom: 18px; transform: none; width: 46px; height: 46px; }
      #scbv .scbv-prev { left: 16px; } #scbv .scbv-next { right: 16px; }
    }
  `;
  const ARROW = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;

  const LOGO = '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="12" width="26" height="38" rx="5" transform="rotate(-14 22 31)" opacity=".7"/><rect x="17" y="9" width="26" height="38" rx="5" transform="rotate(-6 30 28)" opacity=".85"/><rect x="26" y="12" width="28" height="40" rx="5"/><path d="M40 22c.8 5 2.5 6.7 7.5 7.5-5 .8-6.7 2.5-7.5 7.5-.8-5-2.5-6.7-7.5-7.5 5-.8 6.7-2.5 7.5-7.5Z" fill="currentColor" stroke="none"/></svg>';

  let view = null, cards = [], at = 0, ripBtn = null, lastFocus = null;
  let backs = {}; // card key -> its back picture, from booster-back.js

  // ---- magnifier ----
  const MAG_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/></svg>';
  let magOn = false;  // stays on for the next card and the next time the viewer opens
  let zoom = 2.5;     // the mouse wheel changes it, 1.5x to 6x
  let mouse = null, lensWait = 0;

  function setMag(on) {
    magOn = on;
    view.classList.toggle('mag', on);
    const b = view.querySelector('.scbv-mag');
    b.setAttribute('aria-pressed', String(on));
    b.title = on ? 'Magnifier on (scroll to zoom)' : 'Magnifier';
    lens();
  }

  // Draw the lens at the mouse: a copy of the side of the card that is showing, made bigger.
  function lens() {
    if (!view) return;
    const L = view.querySelector('.scbv-lens');
    const card = view.querySelector('.scbv-card');
    const r = card.getBoundingClientRect();
    const inside = mouse && mouse.x >= r.left && mouse.x <= r.right && mouse.y >= r.top && mouse.y <= r.bottom;
    const face = card.classList.contains('back') ? view.querySelector('.scbv-b.own img') : view.querySelector('.scbv-f img');
    const src = face?.getAttribute('src');
    if (!magOn || !inside || !src || Date.now() < lensWait) { L.classList.remove('on'); return; }
    const z = L.querySelector('.scbv-lz'), img = z.querySelector('img');
    if (img.getAttribute('src') !== src) img.src = src;
    const R = L.offsetWidth / 2 || 95;
    const x = mouse.x - r.left, y = mouse.y - r.top;
    z.style.width = r.width + 'px';
    z.style.height = r.height + 'px';
    z.style.transform = `translate(${R - x * zoom}px, ${R - y * zoom}px) scale(${zoom})`;
    L.style.left = mouse.x + 'px';
    L.style.top = mouse.y + 'px';
    L.classList.add('on');
  }

  function askBacks(keys) {
    const id = Math.random().toString(36).slice(2);
    const on = (e) => {
      if (e.source !== window || e.data?.type !== 'SCBV_BACKS_R' || e.data.id !== id) return;
      removeEventListener('message', on);
      backs = e.data.backs || {};
      if (view) paintBack();
    };
    addEventListener('message', on);
    setTimeout(() => removeEventListener('message', on), 3000);
    window.postMessage({ type: 'SCBV_BACKS', id, keys }, location.origin);
  }

  function paintBack() {
    const k = cards[at]?.getAttribute('data-k');
    const src = (k && typeof backs[k] === 'string' && /^(https:|data:image\/|blob:)/i.test(backs[k])) ? backs[k] : '';
    const b = view.querySelector('.scbv-b'), img = b.querySelector('img');
    b.classList.toggle('own', !!src);
    if (src) { if (img.getAttribute('src') !== src) img.src = src; } else img.removeAttribute('src');
  }

  function flip(to) {
    const card = view.querySelector('.scbv-card');
    const on = to === undefined ? !card.classList.contains('back') : to;
    if (card.classList.contains('back') !== on && !card.classList.contains('now')) lensWait = Date.now() + 560; // not while it turns
    card.classList.toggle('back', on);
    view.querySelector('.scbv-flip').textContent = on ? 'Front' : 'Flip';
    lens();
    if (lensWait) setTimeout(lens, 600);
  }

  // Name and "3 LEFT" from the tile's label ("Name, 3 LEFT").
  function info(tile) {
    const label = tile.getAttribute('aria-label') || '';
    const i = label.lastIndexOf(', ');
    return {
      src: tile.querySelector('img')?.getAttribute('src') || '',
      name: i > 0 ? label.slice(0, i) : label,
      ed: i > 0 ? label.slice(i + 2) : '',
      glow: tile.style.getPropertyValue('--g') || '',
    };
  }

  // The pack's own "Rip a pack" / "Earn a pack" button, just above its card list.
  function packButton(grid) {
    for (let el = grid.previousElementSibling, n = 0; el && n < 4; el = el.previousElementSibling, n++) {
      const b = el.matches('[data-pkg],[data-pkc]') ? el : el.querySelector('[data-pkg],[data-pkc]');
      if (b) return b;
    }
    return null;
  }

  function show(i) {
    if (!cards.length) return;
    at = (i + cards.length) % cards.length;
    const c = info(cards[at]);
    // A new card always starts face up, without the turning animation.
    const card = view.querySelector('.scbv-card');
    card.classList.add('now');
    flip(false);
    void card.offsetWidth;
    card.classList.remove('now');
    paintBack();
    const img = view.querySelector('.scbv-f img');
    img.src = c.src;
    img.alt = c.name;
    lens();
    view.querySelector('.scbv-card').style.setProperty('--scbv-g', c.glow || '#8ae9ff');
    view.querySelector('.scbv-name').textContent = c.name;
    const ed = view.querySelector('.scbv-ed');
    ed.textContent = c.ed ? c.ed.toLowerCase() : '';
    ed.hidden = !c.ed;
    view.querySelector('.scbv-n').textContent = `${at + 1} / ${cards.length}`;
    // Load the cards on either side now, so moving is instant.
    for (const d of [1, -1]) { const s = info(cards[(at + d + cards.length) % cards.length]).src; if (s) new Image().src = s; }
  }

  function close() {
    if (!view) return;
    view.remove();
    view = null;
    removeEventListener('keydown', onKey, true);
    lastFocus?.focus?.({ preventScroll: true });
  }

  function onKey(e) {
    if (!view) return;
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowLeft') show(at - 1);
    else if (e.key === 'ArrowRight') show(at + 1);
    else if (e.key === 'f' || e.key === 'F' || e.key === ' ') flip();
    else if (e.key === 'm' || e.key === 'M') setMag(!magOn);
    else return;
    e.preventDefault();
    e.stopPropagation();
  }

  function open(tile) {
    const grid = tile.closest('.pggrid');
    cards = [...grid.querySelectorAll(':scope > .pg[data-k]')];
    ripBtn = packButton(grid);
    lastFocus = tile;
    close();
    view = document.createElement('div');
    view.id = 'scbv';
    view.setAttribute('role', 'dialog');
    view.setAttribute('aria-label', 'Cards in this booster pack');
    view.innerHTML = `
      <button type="button" class="scbv-x" aria-label="Close">✕</button>
      <button type="button" class="scbv-nav scbv-prev" aria-label="Previous card">${ARROW('M15 5l-7 7 7 7')}</button>
      <div class="scbv-box">
        <div class="scbv-card" title="Flip"><div class="scbv-in">
          <div class="scbv-f"><img alt=""></div>
          <div class="scbv-b"><img alt="Card back">${LOGO}<span>STREAM CARDS</span></div>
        </div></div>
        <div class="scbv-info"><span class="scbv-name"></span><span class="scbv-ed"></span></div>
        <div class="scbv-info"><span class="scbv-n"></span><button type="button" class="scbv-flip">Flip</button>${ripBtn ? '<button type="button" class="scbv-rip">⚡ Rip a pack</button>' : ''}<button type="button" class="scbv-mag" aria-label="Magnifier" aria-pressed="false">${MAG_ICON}</button></div>
      </div>
      <div class="scbv-lens" aria-hidden="true"><div class="scbv-lz"><img alt=""></div></div>
      <button type="button" class="scbv-nav scbv-next" aria-label="Next card">${ARROW('M9 5l7 7-7 7')}</button>`;
    view.classList.toggle('one', cards.length < 2);
    view.addEventListener('click', (e) => {
      if (e.target.closest('.scbv-prev')) return show(at - 1);
      if (e.target.closest('.scbv-next')) return show(at + 1);
      if (e.target.closest('.scbv-mag')) return setMag(!magOn);
      if (e.target.closest('.scbv-card, .scbv-flip')) return flip();
      if (e.target.closest('.scbv-rip')) { const b = ripBtn; close(); b?.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
      if (e.target.closest('.scbv-x') || !e.target.closest('.scbv-card, .scbv-info')) close();
    });
    // Swipe left / right on phones.
    let sx = null, sy = 0;
    view.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
    view.addEventListener('touchend', (e) => {
      if (sx === null) return;
      const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
      sx = null;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3) show(at + (dx < 0 ? 1 : -1));
    }, { passive: true });
    view.addEventListener('mousemove', (e) => { mouse = { x: e.clientX, y: e.clientY }; lens(); });
    view.addEventListener('mouseleave', () => { mouse = null; lens(); });
    view.addEventListener('wheel', (e) => {
      if (!magOn || !e.target.closest('.scbv-card')) return;
      e.preventDefault();
      zoom = Math.min(6, Math.max(1.5, zoom * (e.deltaY < 0 ? 1.15 : 1 / 1.15)));
      lens();
    }, { passive: false });
    document.body.append(view);
    addEventListener('keydown', onKey, true);
    setMag(magOn);
    askBacks(cards.map((c) => c.getAttribute('data-k')));
    show(cards.indexOf(tile));
    view.querySelector('.scbv-next').focus({ preventScroll: true });
  }

  const style = document.createElement('style');
  style.textContent = STYLE;
  document.documentElement.append(style);

  // On the window, in the capture phase, so it runs before the site's own click handler.
  addEventListener('click', (e) => {
    if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const tile = e.target.closest?.(TILE);
    if (!tile || tile.closest('.lyon')) return; // not while arranging your own series
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    open(tile);
  }, true);
})();
