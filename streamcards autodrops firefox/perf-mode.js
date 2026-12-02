// Performance mode for Spin the Wheel. The wheel opens over the whole site, which stays loaded
// underneath it. The site already stops drawing that page while a game is open, but videos and
// Twitch clips behind it keep playing, and this extension's own checks keep running.
// A "Performance mode" switch beside the wheel's exit button (PC) turns that off while the wheel
// is open:
// - videos and sounds playing behind the wheel are paused (and any that try to start),
// - Twitch clip players behind it are emptied (their address is kept),
// - the extension's background checks (live dots, live switch, panels, sorting) wait,
//   via the "scl-perf" class on <html> that those scripts check.
// Closing the wheel puts it all back. The wheel itself, its prizes (which use the site's
// account and wallet) and Autodrops' !loot tabs are left alone. Remembered on this device.
(() => {
  const H = document.documentElement;
  const KEY = 'scl_perf';
  const CLIP = /^https:\/\/(clips|player)\.twitch\.tv\/|^https:\/\/www\.youtube(-nocookie)?\.com\/embed\//;
  let on = false;
  try { on = localStorage.getItem(KEY) === '1'; } catch (e) {}

  const STYLE = `
    #gmfs .scpf { position: absolute; z-index: 3; bottom: max(10px, env(safe-area-inset-bottom));
      left: calc(max(10px, env(safe-area-inset-left)) + var(--scpf-x, 110px) + 8px);
      display: flex; align-items: center; gap: 8px; height: 34px; padding: 0 6px 0 12px; border: 0; border-radius: 99px;
      background: rgba(6,9,14,.72); color: #fff; font: 800 12px/1 var(--ui, Inter, system-ui, sans-serif); cursor: pointer;
      box-shadow: inset 0 0 0 1px rgba(255,255,255,.14); }
    #gmfs .scpf[hidden] { display: none; }
    #gmfs .scpf svg { width: 15px; height: 15px; fill: currentColor; }
    #gmfs .scpf i { font-style: normal; min-width: 32px; padding: 5px 8px; border-radius: 99px; text-align: center;
      background: rgba(255,255,255,.1); color: rgb(160,172,168); }
    #gmfs .scpf.on { color: #2de2a8; }
    #gmfs .scpf.on i { background: rgba(45,226,168,.2); color: #2de2a8; }
    /* phones turn the game sideways and move the exit button; the switch is for PC */
    @media (orientation: portrait) and (max-width: 760px) { #gmfs .scpf { display: none; } }
  `;
  const BOLT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2 4 14h6l-1 8 9-12h-6z"/></svg>';

  let W = null, btn = null, active = false;
  const paused = new Set();        // media this paused
  const emptied = new Map();       // clip player -> its address
  const behind = (el) => !!W && !W.contains(el);
  const isWheel = () => !!W && !W.hidden && /wheel/i.test(W.getAttribute('aria-label') || '');

  function hush(m) {
    if (!m.paused && behind(m)) { try { m.pause(); paused.add(m); } catch (e) {} }
  }
  function enter() {
    active = true;
    H.classList.add('scl-perf');
    for (const m of document.querySelectorAll('video, audio')) hush(m);
    for (const f of document.querySelectorAll('iframe')) {
      const src = f.getAttribute('src') || '';
      if (behind(f) && CLIP.test(src)) { emptied.set(f, src); f.setAttribute('src', 'about:blank'); }
    }
  }
  function leave() {
    active = false;
    H.classList.remove('scl-perf');
    for (const m of paused) if (m.isConnected) { try { const p = m.play(); p && p.catch && p.catch(() => {}); } catch (e) {} }
    paused.clear();
    for (const [f, src] of emptied) if (f.isConnected && f.getAttribute('src') === 'about:blank') f.setAttribute('src', src);
    emptied.clear();
  }
  // Something behind the wheel starting to play while it's on.
  document.addEventListener('play', (e) => { if (active && e.target instanceof HTMLMediaElement) hush(e.target); }, true);

  function sync() {
    const wheel = isWheel();
    if (wheel && !btn) {
      btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'scpf';
      btn.title = 'Pauses the videos and clips behind the wheel and the extension\'s background checks while the wheel is open';
      btn.innerHTML = BOLT + '<span>Performance mode</span><i></i>';
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        on = !on;
        try { on ? localStorage.setItem(KEY, '1') : localStorage.removeItem(KEY); } catch (x) {}
        sync();
      });
    }
    if (btn) {
      if (wheel && btn.parentNode !== W) W.append(btn);
      btn.hidden = !wheel;
      btn.classList.toggle('on', on);
      btn.setAttribute('aria-pressed', String(on));
      const t = on ? 'On' : 'Off';
      if (btn.lastChild.textContent !== t) btn.lastChild.textContent = t;
      const x = W && W.querySelector('.gmx');
      if (x && x.offsetWidth) btn.style.setProperty('--scpf-x', x.offsetWidth + 'px');
    }
    const want = wheel && on;
    if (want && !active) enter();
    else if (!want && active) leave();
  }

  // The site adds its game window (#gmfs) once; watch it open, close and switch games.
  function hook() {
    W = document.getElementById('gmfs');
    if (!W) return false;
    new MutationObserver(sync).observe(W, { attributes: true, attributeFilter: ['hidden', 'aria-label'] });
    sync();
    return true;
  }
  const start = () => {
    const style = document.createElement('style');
    style.textContent = STYLE;
    document.head.append(style);
    if (hook()) return;
    const mo = new MutationObserver(() => { if (hook()) mo.disconnect(); });
    mo.observe(document.body, { childList: true });
  };
  if (document.body) start(); else addEventListener('DOMContentLoaded', start);
  addEventListener('storage', (e) => { if (e.key === KEY) { on = e.newValue === '1'; sync(); } });
})();
