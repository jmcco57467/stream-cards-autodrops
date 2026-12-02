// "Effects" in the site's Settings, under Background: Full or Fewer.
// Fewer turns on the site's own Smooth mode for good: the site switches it on by itself (for a
// week) only when it notices the device struggling. It stops the drifting dust and pauses the
// looping decorations (glows, shines, pulses, HOT flames); loading spinners keep turning. This
// also drops the frosted-glass blur behind panels, which costs a lot while scrolling.
// The site keeps Smooth mode in localStorage (sc_lite_until), so this is the same switch.
// Runs in the page (MAIN world) to restart the site's dust when it's turned back to Full.
(() => {
  const H = document.documentElement;
  const KEY = 'sc_lite_until';
  const FOREVER = 4102444800000; // 2100: "until you turn it off"
  const SKIP = /spin|load|busy|wait|ppwait|sk-|skel|shimmer|pulse-load/i; // the site's own list
  const isOn = () => H.classList.contains('lite');

  const STYLE = `
    html.lite *, html.lite *::before, html.lite *::after { backdrop-filter: none !important; -webkit-backdrop-filter: none !important; }
    #scfx { margin-top: 16px; }
    #scfx .scfx-lab { display: block; margin: 0 0 12px; font: 600 11px/1 Rajdhani, "Segoe UI", system-ui, sans-serif;
      letter-spacing: .16em; text-transform: uppercase; color: rgb(147,163,159); }
    #scfx .scfx-seg { display: flex; gap: 4px; padding: 3px; border-radius: 12px;
      background: rgba(255,255,255,.05); border: 1px solid rgba(196,247,231,.14); }
    #scfx .scfx-seg button { flex: 1; height: 34px; border: 0; border-radius: 9px; background: transparent; cursor: pointer;
      color: rgb(147,163,159); font: 700 13px/1 Rajdhani, "Segoe UI", system-ui, sans-serif; letter-spacing: .08em; text-transform: uppercase; }
    #scfx .scfx-seg button:hover { color: #fff; }
    #scfx .scfx-seg button.on { background: rgba(var(--acr, 45,226,168), .18); color: var(--ac, #2de2a8); }
    #scfx .scfx-note { margin: 8px 2px 0; font: 500 12px/1.35 Inter, system-ui, sans-serif; color: rgb(147,163,159); }
  `;

  // The looping decorations this paused (so Full can start exactly those again).
  const mine = new Set();
  function pause() {
    if (!isOn() || !document.getAnimations || document.documentElement.classList.contains('scl-perf')) return; // (Performance mode: nothing to pause behind the wheel)
    for (const a of document.getAnimations()) {
      try {
        const t = a.effect && a.effect.getTiming && a.effect.getTiming();
        if (!t || t.iterations !== Infinity || a.playState !== 'running') continue;
        const el = a.effect.target;
        const cls = el && typeof el.className === 'string' ? el.className : '';
        if (SKIP.test(`${a.animationName || ''} ${cls} ${(el && el.id) || ''}`)) continue;
        a.pause();
        mine.add(a);
      } catch (e) {}
    }
  }
  let timer = 0;

  function set(on) {
    try { on ? localStorage.setItem(KEY, String(FOREVER)) : localStorage.removeItem(KEY); } catch (e) {}
    H.classList.toggle('lite', on);
    if (on) {
      pause();
      if (!timer) timer = setInterval(pause, 3000); // new ones appear as you move around
    } else {
      clearInterval(timer); timer = 0;
      for (const a of mine) try { if (a.playState === 'paused') a.play(); } catch (e) {}
      mine.clear();
      try { window.__dustWake && window.__dustWake(); } catch (e) {} // the site's dust, waiting for this
    }
    sync();
  }
  // The site turned it on itself (or it was on from before): keep new decorations paused too.
  if (isOn()) { pause(); timer = setInterval(pause, 3000); }

  // ---------- the control in Settings ----------
  let box = null;
  function build() {
    box = document.createElement('div');
    box.id = 'scfx';
    box.innerHTML = '<span class="scfx-lab">Effects</span><div class="scfx-seg">' +
      '<button type="button" data-fx="full">Full</button><button type="button" data-fx="fewer">Fewer</button></div>' +
      '<p class="scfx-note"></p>';
    box.addEventListener('click', (e) => {
      const b = e.target.closest('[data-fx]');
      if (b) set(b.dataset.fx === 'fewer');
    });
  }
  let note = '';
  function sync() {
    if (!box) return;
    for (const b of box.querySelectorAll('[data-fx]')) b.classList.toggle('on', (b.dataset.fx === 'fewer') === isOn());
    const want = isOn()
      ? 'The site runs smoother: no drifting dust, glows or shines, and no blur behind panels.'
      : 'Fewer stops the site’s drifting dust, glows, shines and blur, so it runs smoother.';
    if (note !== want) { note = want; box.querySelector('.scfx-note').textContent = want; }
  }

  // Under Background (or Text size), above the Terms links. Settings can be redrawn.
  function place() {
    const panel = document.getElementById('settheme');
    if (!panel) return;
    if (!box) build();
    const after = panel.querySelector(':scope > #scbg') || panel.querySelector(':scope > #scts');
    if (box.parentElement === panel && (!after || box.previousElementSibling === after)) return;
    if (after) after.after(box);
    else { const legal = panel.querySelector(':scope > .setlgl'); legal ? legal.before(box) : panel.append(box); }
    sync();
  }

  const start = () => {
    const style = document.createElement('style');
    style.textContent = STYLE;
    document.head.append(style);
    place();
    // Looked at once per frame at most, and only while the control is missing or out of place.
    let queued = false;
    new MutationObserver(() => {
      if (queued) return;
      if (box && box.isConnected) {
        const after = box.parentElement.querySelector(':scope > #scbg') || box.parentElement.querySelector(':scope > #scts');
        if (!after || box.previousElementSibling === after) return;
      }
      queued = true;
      requestAnimationFrame(() => { queued = false; place(); });
    }).observe(document.body, { childList: true, subtree: true });
    // The site can switch Smooth mode on by itself; show that.
    new MutationObserver(sync).observe(H, { attributes: true, attributeFilter: ['class'] });
  };
  if (document.body) start(); else addEventListener('DOMContentLoaded', start);
})();
