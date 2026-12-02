// Easier scrolling (mostly for Social). While you are scrolling, the site's background jobs that
// repeat every second or more (the new look's page scan every 4s, the Social panel check, account
// refreshes, ...) and its "when idle" jobs wait until the scrolling stops (never longer than 3s),
// so the page is free to move. Hover effects and looping animations on the Social feed also rest
// while it moves, so cards passing under the mouse don't restyle and repaint.
(() => {
  if (window.__sclCalm) return;
  window.__sclCalm = 1;
  const H = document.documentElement;
  const oSetTimeout = window.setTimeout, oSetInterval = window.setInterval;
  const oRic = window.requestIdleCallback, oCic = window.cancelIdleCallback;
  const now = () => performance.now();
  const MAX_WAIT = 3000;

  let until = 0, endT = 0;
  const waiting = new Set();
  const scrolling = () => now() < until && !H.classList.contains('scl-perf');
  function flush() {
    endT = 0;
    H.classList.remove('scl-scrolling');
    const jobs = [...waiting];
    waiting.clear();
    for (const f of jobs) { try { f(); } catch (e) { oSetTimeout(() => { throw e; }); } }
  }
  function check() {
    const left = until - now();
    if (left > 0) endT = oSetTimeout(check, left + 20); else flush();
  }
  function moved() {
    until = now() + 220;
    if (!H.classList.contains('scl-scrolling')) H.classList.add('scl-scrolling');
    if (!endT) endT = oSetTimeout(check, 240);
  }
  addEventListener('scroll', moved, { capture: true, passive: true });
  addEventListener('wheel', moved, { capture: true, passive: true });

  // repeating jobs: skip a turn while scrolling, run once when it stops
  const runs = new Map(); // interval id -> its "run once later" job
  window.setInterval = function (fn, ms, ...args) {
    if (typeof fn !== 'function' || !(+ms >= 400)) return oSetInterval.call(window, fn, ms, ...args);
    let last = now();
    const run = function () { last = now(); return fn.apply(this, args); };
    const id = oSetInterval.call(window, function () {
      if (scrolling() && now() - last < MAX_WAIT) { waiting.add(run); return; }
      waiting.delete(run);
      return run.call(this);
    }, ms);
    runs.set(id, run);
    return id;
  };
  const oClearInterval = window.clearInterval;
  window.clearInterval = function (id) {
    const run = runs.get(id);
    if (run) { runs.delete(id); waiting.delete(run); }
    return oClearInterval.call(window, id);
  };

  // "when idle" jobs: wait for the scroll to stop
  if (oRic && oCic) {
    const live = new Map(); // id we gave out -> { id: current real id, job }
    let seq = 0;
    window.requestIdleCallback = function (cb, opts) {
      if (typeof cb !== 'function') return oRic.call(window, cb, opts);
      const t0 = now(), me = ++seq + 1e6, rec = { id: 0, job: null };
      const wrapped = (dl) => {
        if (scrolling() && now() - t0 < MAX_WAIT) {
          rec.job = () => { rec.job = null; rec.id = oRic.call(window, wrapped, opts); };
          waiting.add(rec.job);
          return;
        }
        live.delete(me);
        cb(dl);
      };
      rec.id = oRic.call(window, wrapped, opts);
      live.set(me, rec);
      return me;
    };
    window.cancelIdleCallback = function (id) {
      const rec = live.get(id);
      if (!rec) return oCic.call(window, id);
      live.delete(id);
      if (rec.job) waiting.delete(rec.job);
      oCic.call(window, rec.id);
    };
  }

  // Ctrl+scroll zoom (Wallet, binder, Market, profile wallets). The site's desktop layout listens for
  // the mouse wheel on the whole page in a way that lets it cancel scrolling, only to catch Ctrl+scroll.
  // That makes the browser wait for the page before every single mouse-wheel scroll, so on PC all
  // scrolling lagged whenever the page was busy (phones scroll by touch, so they were fine). Those
  // listeners are now attached only while Ctrl is held (or a trackpad pinch is going on), so normal
  // scrolling never waits and Ctrl+scroll still zooms the cards.
  const oAdd = EventTarget.prototype.addEventListener, oRem = EventTarget.prototype.removeEventListener;
  const fnText = Function.prototype.toString;
  const ctrlOnly = new Set(); // { t, fn, cap }
  let armed = false, pinchT = 0, keyDown = false;
  const capOf = (o) => !!(o === true || (o && typeof o === 'object' && o.capture));
  const isCtrlZoom = (t, type, fn, o) => {
    if (type !== 'wheel' || typeof fn !== 'function' || !o || typeof o !== 'object' || o.passive !== false) return false;
    if (!(t instanceof Element || t instanceof Document || t === window)) return false;
    try { return /ctrlKey/.test(fnText.call(fn)); } catch (e) { return false; }
  };
  EventTarget.prototype.addEventListener = function (type, fn, o) {
    if (isCtrlZoom(this, type, fn, o)) {
      const cap = capOf(o);
      for (const r of ctrlOnly) if (r.t === this && r.fn === fn && r.cap === cap) return;
      ctrlOnly.add({ t: this, fn, cap });
      if (armed) oAdd.call(this, 'wheel', fn, { passive: false, capture: cap });
      return;
    }
    return oAdd.call(this, type, fn, o);
  };
  EventTarget.prototype.removeEventListener = function (type, fn, o) {
    if (type === 'wheel') { const cap = capOf(o); for (const r of ctrlOnly) if (r.t === this && r.fn === fn && r.cap === cap) ctrlOnly.delete(r); }
    return oRem.call(this, type, fn, o);
  };
  function arm(on) {
    if (armed === on) return;
    armed = on;
    for (const r of ctrlOnly) {
      if (on) oAdd.call(r.t, 'wheel', r.fn, { passive: false, capture: r.cap });
      else oRem.call(r.t, 'wheel', r.fn, { capture: r.cap });
    }
  }
  oAdd.call(window, 'keydown', (e) => { if (e.key === 'Control') { keyDown = true; arm(true); } }, true);
  oAdd.call(window, 'keyup', (e) => { if (e.key === 'Control') { keyDown = false; if (!pinchT) arm(false); } }, true);
  oAdd.call(window, 'blur', () => { keyDown = false; arm(false); });
  // a trackpad pinch arrives as Ctrl+wheel without a key press: keep zoom on while it lasts
  oAdd.call(window, 'wheel', (e) => {
    if (!e.ctrlKey) return;
    arm(true);
    clearTimeout(pinchT);
    pinchT = oSetTimeout(() => { pinchT = 0; if (!keyDown) arm(false); }, 1500);
  }, { capture: true, passive: true });

  // hover effects and looping animations rest while the feed moves
  const css = document.createElement('style');
  css.textContent =
    'html.scl-scrolling #hub > *, html.scl-scrolling #nsopg > *, html.scl-scrolling #sdash > * { pointer-events: none !important; }' +
    'html.scl-scrolling #friends *, html.scl-scrolling #friends *::before, html.scl-scrolling #friends *::after { animation-play-state: paused !important; }';
  (document.head || H).appendChild(css);
})();
