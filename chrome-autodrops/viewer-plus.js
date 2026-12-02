// The site's own card viewer (a shop card's "Card info", or a card in My Wallet) gets the same
// tools as the booster pack viewer:
// - ‹ › buttons on both sides (and the arrow keys) go to the previous / next card: the cards of
//   that shop, or the cards showing in your wallet (with your search / filters).
// - a "Flip" button (and F) turns the card over, the same as the site's own swipe-flip.
// - a magnifying glass (and M) turns on a round magnifier that follows the mouse over the card;
//   the mouse wheel zooms it. It's for mice, so phones don't show it.
// It moves between cards the way you would: in a shop it opens the next card's sheet and its
// "Card info"; in the wallet it opens the next card.
// Uses no extension APIs, so the same file works in Chrome/Opera and Firefox.
(() => {
  const STYLE = `
    #scvp-bar { position: absolute; z-index: 30; left: 16px; top: calc(env(safe-area-inset-top, 0px) + 16px); display: flex; gap: 8px; }
    #scvp-bar button, .scvp-nav { border: 1px solid rgba(255,255,255,.22); background: rgba(20,28,44,.85); color: #fff; cursor: pointer;
      box-shadow: 0 6px 18px rgba(0,0,0,.45); }
    #scvp-bar button { height: 38px; border-radius: 99px; padding: 0 14px; display: flex; align-items: center; gap: 7px;
      font: 800 13px/1 var(--ui, system-ui, sans-serif); }
    #scvp-bar button svg { width: 17px; height: 17px; flex: none; }
    #scvp-bar .scvp-mag { width: 38px; padding: 0; justify-content: center; }
    #scvp-bar button:hover, .scvp-nav:hover { background: rgba(45,226,168,.9); color: #04140e; border-color: transparent; }
    #scvp-bar .scvp-mag[aria-pressed="true"] { background: #2de2a8; color: #04140e; border-color: transparent; }
    .scvp-nav { position: absolute; z-index: 30; top: calc((100% - var(--peek, 146px)) / 2); transform: translateY(-50%);
      width: 52px; height: 52px; border-radius: 50%; display: grid; place-items: center; padding: 0; }
    .scvp-nav svg { width: 26px; height: 26px; }
    .scvp-prev { left: 18px; } .scvp-next { right: 18px; }
    #viewer:not(.scvp-list) .scvp-nav, #viewer.open .scvp-nav, #viewer.open #scvp-bar { display: none; }
    #viewer.scvp-magon #vcard { cursor: none; }
    #scvp-lens { position: fixed; z-index: 40; width: 190px; height: 190px; margin: -95px 0 0 -95px; border-radius: 50%;
      overflow: hidden; pointer-events: none; display: none; background: #0a1020;
      box-shadow: 0 0 0 3px rgba(255,255,255,.85), 0 0 0 5px rgba(0,0,0,.35), 0 14px 34px rgba(0,0,0,.6); }
    #scvp-lens.on { display: block; }
    #scvp-lens div { position: absolute; left: 0; top: 0; transform-origin: 0 0; }
    #scvp-lens img { display: block; width: 100%; height: 100%; object-fit: cover; }
    @media (hover: none) { #scvp-bar .scvp-mag, #scvp-lens { display: none !important; } }
    @media (max-width: 600px) {
      .scvp-nav { width: 44px; height: 44px; } .scvp-prev { left: 8px; } .scvp-next { right: 8px; }
    }
  `;
  const ICON = (d, w = 2.4) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const PREV = ICON('<path d="M15 5l-7 7 7 7"/>', 2.6), NEXT = ICON('<path d="M9 5l7 7-7 7"/>', 2.6);
  const FLIP = ICON('<path d="M20 12a8 8 0 1 1-2.3-5.6"/><path d="M20 4v5h-5"/>', 2.2);
  const MAG = ICON('<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/>');

  let V = null;            // the site's #viewer
  let mode = null;         // 'shop' | 'wallet' | null (opened some other way: no ‹ ›)
  let cur = null;          // the shop tile / wallet card on show
  let shopTile = null;     // the last shop card clicked (its sheet is the one open)
  let magOn = false, zoom = 2.5, mouse = null;

  const shown = (el) => !!el && el.isConnected && el.getClientRects().length > 0;
  const open = () => !!V && !V.hidden;

  function list() {
    if (mode === 'shop') return [...document.querySelectorAll('#shopv .pg[data-k]')].filter((t) => !t.closest('.pkin') && shown(t));
    if (mode === 'wallet' && cur) {
      const g = cur.closest('.grid') || cur.parentElement;
      return g ? [...g.querySelectorAll('.gcard[data-k]')].filter(shown) : [];
    }
    return [];
  }

  function refresh() {
    if (!V) return;
    const l = list();
    V.classList.toggle('scvp-list', l.length > 1 && l.includes(cur));
  }

  function go(d) {
    const l = list();
    const i = l.indexOf(cur);
    if (i < 0 || l.length < 2) return;
    const next = l[(i + d + l.length) % l.length];
    if (mode === 'shop') {
      next.click(); // opens that card's sheet (the site's own click)
      shopTile = cur = next;
      document.getElementById('shinfo')?.click(); // and its "Card info"
      mode = 'shop'; cur = next;
    } else {
      next.click(); // the wallet opens the viewer for it
      mode = 'wallet'; cur = next;
    }
    refresh();
    setTimeout(lens, 60);
  }

  function flip() { document.getElementById('vflip')?.click(); setTimeout(lens, 600); }

  function setMag(on) {
    magOn = on;
    // The scroll-to-zoom listener exists only while the magnifier is on. A page-wide wheel listener
    // that can cancel scrolling makes the browser wait on the page before every mouse-wheel scroll,
    // which made all scrolling on PC lag (phones scroll by touch, so they were fine).
    if (on) addEventListener('wheel', onWheel, { capture: true, passive: false });
    else removeEventListener('wheel', onWheel, { capture: true });
    V?.classList.toggle('scvp-magon', on);
    const b = V?.querySelector('.scvp-mag');
    if (b) { b.setAttribute('aria-pressed', String(on)); b.title = on ? 'Magnifier on (scroll to zoom)' : 'Magnifier'; }
    lens();
  }

  // The side of the card that is showing: the picture, or the creator's own card back.
  function faceSrc() {
    const vc = document.getElementById('vcard');
    if (!vc) return '';
    if (vc.classList.contains('showback')) {
      const bf = document.getElementById('vbackf');
      if (!bf || !bf.classList.contains('own')) return '';
      const m = /url\(["']?(.*?)["']?\)/.exec(bf.style.backgroundImage || '');
      return m ? m[1] : '';
    }
    return vc.querySelector(':scope > img')?.getAttribute('src') || '';
  }

  function lens() {
    const L = document.getElementById('scvp-lens');
    if (!L) return;
    const vc = document.getElementById('vcard');
    const r = vc?.getBoundingClientRect();
    const inside = r && mouse && mouse.x >= r.left && mouse.x <= r.right && mouse.y >= r.top && mouse.y <= r.bottom;
    const src = faceSrc();
    const turning = vc && (vc.classList.contains('vfl1') || vc.classList.contains('vfl2'));
    if (!magOn || !open() || V.classList.contains('open') || !inside || !src || turning) { L.classList.remove('on'); return; }
    const z = L.firstElementChild, img = z.firstElementChild;
    if (img.getAttribute('src') !== src) img.src = src;
    const R = L.offsetWidth / 2 || 95;
    z.style.width = r.width + 'px';
    z.style.height = r.height + 'px';
    z.style.transform = `translate(${R - (mouse.x - r.left) * zoom}px, ${R - (mouse.y - r.top) * zoom}px) scale(${zoom})`;
    L.style.left = mouse.x + 'px';
    L.style.top = mouse.y + 'px';
    L.classList.add('on');
  }

  function build() {
    V = document.getElementById('viewer');
    if (!V || V.querySelector('#scvp-bar')) return !!V;
    const bar = document.createElement('div');
    bar.id = 'scvp-bar';
    bar.innerHTML = `<button type="button" class="scvp-flip" title="Flip (F)">${FLIP}<span>Flip</span></button>`
      + `<button type="button" class="scvp-mag" aria-label="Magnifier" aria-pressed="false" title="Magnifier">${MAG}</button>`;
    const prev = document.createElement('button');
    prev.type = 'button'; prev.className = 'scvp-nav scvp-prev'; prev.setAttribute('aria-label', 'Previous card'); prev.innerHTML = PREV;
    const next = document.createElement('button');
    next.type = 'button'; next.className = 'scvp-nav scvp-next'; next.setAttribute('aria-label', 'Next card'); next.innerHTML = NEXT;
    const L = document.createElement('div');
    L.id = 'scvp-lens';
    L.setAttribute('aria-hidden', 'true');
    L.innerHTML = '<div><img alt=""></div>';
    V.append(bar, prev, next, L);
    // Keep the label on the button in step with the site's flip ("Flip" / "Front").
    const vf = document.getElementById('vflip');
    if (vf) new MutationObserver(() => {
      const s = vf.querySelector('span')?.textContent;
      const mine = bar.querySelector('.scvp-flip span');
      if (s && mine && mine.textContent !== s) mine.textContent = s;
    }).observe(vf, { childList: true, subtree: true, characterData: true });
    new MutationObserver(() => { if (V.hidden) { mouse = null; lens(); } else refresh(); }).observe(V, { attributes: true, attributeFilter: ['hidden', 'class'] });
    setMag(magOn);
    return true;
  }

  const style = document.createElement('style');
  style.textContent = STYLE;
  document.documentElement.append(style);
  if (!build()) {
    const mo = new MutationObserver(() => { if (build()) mo.disconnect(); });
    mo.observe(document.documentElement, { childList: true, subtree: true });
  }

  // Our buttons: handled here, first, so the site's viewer (drag to tilt, swipe to flip...)
  // never sees those presses.
  const ours = (e) => e.target.closest?.('#scvp-bar button, .scvp-nav');
  for (const t of ['pointerdown', 'mousedown', 'touchstart']) {
    addEventListener(t, (e) => { if (ours(e)) e.stopPropagation(); }, { capture: true, passive: true });
  }
  addEventListener('click', (e) => {
    const b = ours(e);
    if (b) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (b.classList.contains('scvp-prev')) go(-1);
      else if (b.classList.contains('scvp-next')) go(1);
      else if (b.classList.contains('scvp-flip')) flip();
      else if (b.classList.contains('scvp-mag')) setMag(!magOn);
      return;
    }
    // Remember where the viewer was opened from (go()'s own clicks land on the same answer).
    const t = e.target;
    const tile = t.closest?.('#shopv .pg[data-k]');
    const card = t.closest?.('.grid .gcard[data-k]');
    if (tile && !tile.closest('.pkin')) { shopTile = tile; if (!open()) mode = null; }
    else if (t.closest?.('#shinfo')) { mode = shopTile ? 'shop' : null; cur = shopTile; }
    else if (card && !open()) { mode = 'wallet'; cur = card; }
    else if (!open() && !t.closest?.('#viewer')) mode = null;
    setTimeout(refresh, 0);
  }, true);

  addEventListener('keydown', (e) => {
    if (!open() || V.classList.contains('open') || e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '') || document.activeElement?.isContentEditable) return;
    if (e.key === 'ArrowLeft' && V.classList.contains('scvp-list')) go(-1);
    else if (e.key === 'ArrowRight' && V.classList.contains('scvp-list')) go(1);
    else if (e.key === 'f' || e.key === 'F') flip();
    else if (e.key === 'm' || e.key === 'M') setMag(!magOn);
    else return;
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);

  // The magnifier follows the mouse. While it's on, the card stops tilting after the mouse
  // over it, so what's under the lens stays put.
  const onMove = (e) => {
    if (!open()) return;
    mouse = { x: e.clientX, y: e.clientY };
    lens();
    if (magOn && document.getElementById('scvp-lens')?.classList.contains('on') && e.pointerType !== 'touch') e.stopImmediatePropagation();
  };
  addEventListener('pointermove', onMove, true);
  addEventListener('mousemove', onMove, true);
  function onWheel(e) {
    if (!magOn || !open() || !e.target.closest?.('#vcard')) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    zoom = Math.min(6, Math.max(1.5, zoom * (e.deltaY < 0 ? 1.15 : 1 / 1.15)));
    lens();
  }
})();
