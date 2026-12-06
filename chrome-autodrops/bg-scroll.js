// Scrolling from the page's background:
// On PC the site scrolls each page inside its own panel (Drops, Social, My Wallet...), so the
// mouse wheel only worked with the pointer over that panel; over the empty space beside it,
// nothing moved. Now a wheel turn over the background scrolls the page's main panel (the
// biggest one on screen that can scroll and isn't covered by something else). Wheel turns over
// anything that scrolls by itself work as before.
// Uses no extension APIs, so the same file works in Chrome/Opera and Firefox.
(() => {
  if (window.__sclBgScroll) return;
  window.__sclBgScroll = 1;

  const SCROLLS = /^(auto|scroll|overlay)$/;
  const canMove = (el) => el.scrollHeight > el.clientHeight + 1;

  // Is the pointer over something that scrolls up/down by itself (or a page that scrolls)?
  function overScroller(t) {
    for (let el = t; el && el.nodeType === 1; el = el.parentElement) {
      if (el === document.documentElement || el === document.body) break;
      if (canMove(el) && SCROLLS.test(getComputedStyle(el).overflowY)) return true;
    }
    const se = document.scrollingElement || document.documentElement;
    const hid = (el) => el && getComputedStyle(el).overflowY === 'hidden';
    return se.scrollHeight > se.clientHeight + 1 && !hid(document.documentElement) && !hid(document.body);
  }

  // The page's main scrolling panel: the biggest visible one that's on top where it shows.
  function mainPanel() {
    let best = null, bestArea = 0;
    const vw = innerWidth, vh = innerHeight;
    for (const el of document.body.getElementsByTagName('*')) {
      if (el.clientHeight < 120 || !canMove(el)) continue;
      if (!SCROLLS.test(getComputedStyle(el).overflowY)) continue;
      const r = el.getBoundingClientRect();
      const w = Math.min(r.right, vw) - Math.max(r.left, 0), h = Math.min(r.bottom, vh) - Math.max(r.top, 0);
      if (w < 120 || h < 120 || w * h <= bestArea) continue;
      const x = Math.max(r.left, 0) + w / 2, y = Math.max(r.top, 0) + h / 2;
      const hit = document.elementFromPoint(x, y);
      if (!hit || !(hit === el || el.contains(hit))) continue; // covered by a sheet or popup
      best = el; bestArea = w * h;
    }
    return best;
  }

  // Smooth scrolling, like the browser's own.
  let panel = null, goal = 0, anim = 0, lastWheel = 0;
  function step() {
    anim = 0;
    if (!panel || !panel.isConnected) return;
    const d = goal - panel.scrollTop;
    if (Math.abs(d) < 2) { panel.scrollTop = goal; return; }
    const before = panel.scrollTop;
    panel.scrollTop = before + d * 0.28;
    if (Math.abs(panel.scrollTop - before) < 0.5) return; // reached an end
    anim = requestAnimationFrame(step);
  }

  addEventListener('wheel', (e) => {
    if (e.defaultPrevented || e.ctrlKey || e.shiftKey || !e.deltaY) return;
    if (overScroller(e.target)) return;
    const now = performance.now();
    // One search per wheel gesture; reuse the panel while the wheel keeps turning.
    if (!panel || !panel.isConnected || now - lastWheel > 400) {
      const p = mainPanel();
      if (p !== panel || !anim) goal = p ? p.scrollTop : 0;
      panel = p;
    }
    lastWheel = now;
    if (!panel) return;
    const dy = e.deltaMode === 1 ? e.deltaY * 40 : e.deltaMode === 2 ? e.deltaY * panel.clientHeight : e.deltaY;
    if (!anim) goal = panel.scrollTop;
    goal = Math.max(0, Math.min(panel.scrollHeight - panel.clientHeight, goal + dy));
    if (!anim) anim = requestAnimationFrame(step);
  }, { passive: true });
})();
