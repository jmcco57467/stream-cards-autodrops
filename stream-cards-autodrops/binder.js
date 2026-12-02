// Binder redesign helpers (the layout itself is in binder.css):
// - a handle on top of the phone's card sheet: drag it to make the sheet taller or shorter,
//   tap it to switch between half and most of the screen. The size is remembered.
// - clearer names on the picker's two view buttons (small cards / big cards).
(() => {
  const KEY = 'scb_sheet';
  const MIN = 0.25, MAX = 0.8, HALF = 0.48, TALL = 0.75;
  let size = HALF;
  try { const v = parseFloat(localStorage.getItem(KEY)); if (v >= MIN && v <= MAX) size = v; } catch (e) {}

  const view = () => document.getElementById('binderv');
  const apply = () => { const v = view(); if (v) v.style.setProperty('--scb-h', (size * 100).toFixed(1) + '%'); };
  const save = () => { try { localStorage.setItem(KEY, String(size)); } catch (e) {} };

  function setup() {
    const v = view(), dock = document.getElementById('bndock');
    if (!v || !dock) return false;
    apply();
    if (!dock.querySelector('.scb-grab')) {
      const g = document.createElement('div');
      g.className = 'scb-grab';
      g.setAttribute('role', 'separator');
      g.setAttribute('aria-label', 'Drag to resize the card picker');
      g.title = 'Drag to resize, tap to switch size';
      g.innerHTML = '<i></i>';
      dock.prepend(g);
      grab(g, v, dock);
    }
    const names = { grid: 'Small cards: see more at once', slide: 'Big cards' };
    for (const b of document.querySelectorAll('#bndv button[data-v]')) {
      const n = names[b.dataset.v];
      if (n && b.title !== n) { b.title = n; b.setAttribute('aria-label', n); }
    }
    return true;
  }

  function grab(g, v, dock) {
    let y0 = null, h0 = 0, moved = false;
    g.addEventListener('pointerdown', (e) => {
      y0 = e.clientY; h0 = dock.getBoundingClientRect().height; moved = false;
      g.classList.add('on');
      try { g.setPointerCapture(e.pointerId); } catch (_) {}
      e.preventDefault();
    });
    g.addEventListener('pointermove', (e) => {
      if (y0 === null) return;
      const dy = e.clientY - y0;
      if (Math.abs(dy) > 4) moved = true;
      if (!moved) return;
      const total = v.getBoundingClientRect().height || 1;
      size = Math.max(MIN, Math.min(MAX, (h0 - dy) / total));
      apply();
    });
    const end = () => {
      if (y0 === null) return;
      y0 = null; g.classList.remove('on');
      if (!moved) size = size < (HALF + TALL) / 2 ? TALL : HALF;
      apply(); save();
    };
    g.addEventListener('pointerup', end);
    g.addEventListener('pointercancel', end);
  }

  if (!setup()) {
    const mo = new MutationObserver(() => { if (setup()) mo.disconnect(); });
    mo.observe(document.documentElement, { childList: true, subtree: true });
  }
})();
