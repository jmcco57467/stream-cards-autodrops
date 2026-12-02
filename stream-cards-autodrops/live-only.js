// "Enable only when live": a switch beside the creator's name at the top of their shop
// (the "by <creator>" chip on PC, the name in the shop header on phones). While it's on,
// Autodrops only sends that creator's command when they're live on Twitch. Saved per creator
// in storage ("liveOnly"); background.js checks it before each send.
(() => {
  const API = typeof browser !== 'undefined' ? browser : chrome;
  const STYLE = `
    .scl-lo { display: inline-flex; align-items: center; gap: 7px; flex: none; padding: 5px 10px 5px 6px;
      border-radius: 999px; border: 1px solid rgba(255,255,255,.14); background: rgba(255,255,255,.05);
      color: rgba(255,255,255,.75); font: 700 12px/1 var(--ui, system-ui, sans-serif); cursor: pointer;
      white-space: nowrap; user-select: none; }
    .scl-lo:hover { border-color: rgba(255,255,255,.28); color: #fff; }
    .scl-lo i { position: relative; width: 28px; height: 16px; flex: none; border-radius: 999px;
      background: rgba(255,255,255,.18); transition: background .15s; }
    .scl-lo i::after { content: ''; position: absolute; top: 2px; left: 2px; width: 12px; height: 12px;
      border-radius: 50%; background: #fff; transition: transform .15s; }
    .scl-lo[aria-checked="true"] { color: #fff; border-color: rgba(255,59,59,.55); background: rgba(255,59,59,.12); }
    .scl-lo[aria-checked="true"] i { background: #ff3b3b; }
    .scl-lo[aria-checked="true"] i::after { transform: translateX(12px); }
    #drhead .dhi > .scl-lo { align-self: flex-start; margin: 1px 0; }
    #pgser .cpgrow > .scl-lo { margin-left: 2px; }
  `;

  // Where the switch goes: after the creator's name.
  const SPOTS = [
    { sel: '#drhead .dhi > b[data-prof]', name: (el) => el.dataset.prof },
    { sel: '#pgser .cpgrow > .cpgby[data-prof]', name: (el) => el.dataset.prof },
  ];
  const clean = (n) => String(n || '').trim().replace(/^@/, '').toLowerCase();

  let liveOnly = {};
  API.storage.local.get('liveOnly').then((r) => { liveOnly = r.liveOnly || {}; paint(); });
  API.storage.onChanged.addListener((ch, area) => {
    if (area === 'local' && ch.liveOnly) { liveOnly = ch.liveOnly.newValue || {}; paint(); }
  });

  // Changes the switch only when something is different: every change to the page makes the
  // site (and other scripts) look again, so don't make changes that change nothing.
  function mark(sw) {
    const on = !!liveOnly[sw.dataset.name];
    const title = on
      ? `Autodrops sends ${sw.dataset.name}'s command only while they're live on Twitch. Click to send any time.`
      : `Click so Autodrops only sends ${sw.dataset.name}'s command while they're live on Twitch.`;
    if (sw.getAttribute('aria-checked') !== String(on)) sw.setAttribute('aria-checked', String(on));
    if (sw.title !== title) sw.title = title;
  }

  function paint() {
    for (const s of SPOTS) {
      for (const el of document.querySelectorAll(s.sel)) {
        const name = clean(s.name(el));
        if (!/^[a-z0-9_]{3,25}$/.test(name)) continue;
        let sw = el.nextElementSibling;
        if (!sw || !sw.classList.contains('scl-lo')) {
          sw = document.createElement('button');
          sw.type = 'button';
          sw.className = 'scl-lo';
          sw.setAttribute('role', 'switch');
          sw.innerHTML = '<i aria-hidden="true"></i><span>Enable only when live</span>';
          el.after(sw);
        }
        if (sw.dataset.name !== name) sw.dataset.name = name;
        mark(sw);
      }
    }
  }

  // The switch sits inside parts of the page that open the creator's profile, so keep its
  // clicks to itself.
  document.addEventListener('click', (e) => {
    const sw = e.target.closest && e.target.closest('.scl-lo');
    if (!sw) return;
    e.preventDefault();
    e.stopPropagation();
    const name = sw.dataset.name;
    const next = { ...liveOnly };
    if (next[name]) delete next[name]; else next[name] = true;
    liveOnly = next;
    mark(sw);
    API.storage.local.set({ liveOnly: next });
  }, true);

  // The site redraws the shop header as you move around (and keeps changing the page while
  // countdowns tick), so put the switch back soon after any change, and check every second
  // as well, so it always shows whether the creator is live or not.
  let soon = 0;
  new MutationObserver((records) => {
    if (soon || document.documentElement.classList.contains('scl-perf')) return; // (Performance mode behind the wheel)
    for (const m of records) {
      for (const n of m.addedNodes) {
        if (n.nodeType === 1 && !n.classList.contains('scl-lo')) { soon = setTimeout(() => { soon = 0; paint(); }, 100); return; }
      }
    }
  }).observe(document.body, { childList: true, subtree: true });
  setInterval(() => { if (!document.documentElement.classList.contains('scl-perf')) paint(); }, 1000);

  const style = document.createElement('style');
  style.textContent = STYLE;
  document.documentElement.append(style);
  paint();
})();
