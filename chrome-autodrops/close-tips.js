// An X to close boxes you don't need any more. Once closed they stay closed (remembered in
// the extension's storage):
// - the "Your items" tip at the top of the Items tab in the Wallet,
// - the Daily check-in / Daily reward card on Home.
(() => {
  const STORE = (typeof browser !== 'undefined' ? browser : chrome).storage.local;
  const KEY = 'closedTips';

  // hide: what to hide once closed. at: where the X goes (the first one found in each box).
  // inline: the X sits in a row at the end; otherwise it's pinned to the box's right side.
  const TIPS = [
    { id: 'iintro', hide: '#iintro', at: '#iintro', inline: false },
    { id: 'daily', hide: '#ckhost, #strhome > section.hdr, #hscr section.hdr', at: '#ckhost .ckhd, section.hdr > .hdt', inline: true },
  ];

  const style = document.createElement('style');
  style.textContent = `
    ${TIPS.map((t) => t.hide.split(',').map((s) => `html.sct-off-${t.id} ${s.trim()}`).join(', ')).join(',\n    ')} { display: none !important; }
    #iintro { position: relative; padding-right: 44px !important; }
    /* !important: the site styles the buttons in these boxes (like the purple "Go to Craft") */
    .sct-x.sct-x {
      width: 28px !important; height: 28px !important; min-width: 0 !important; flex: none !important;
      padding: 0 !important; margin: 0 !important; border-radius: 50% !important; box-shadow: none !important;
      display: grid !important; place-items: center; cursor: pointer;
      border: 1px solid rgba(130,170,255,.22) !important; background: rgba(0,0,0,.25) !important; color: rgb(170,190,184) !important;
    }
    .sct-x.sct-x:hover { color: #fff !important; border-color: var(--ac, #2de2a8) !important; background: rgba(255,255,255,.1) !important; }
    .sct-x.pin { position: absolute !important; top: 50%; right: 8px; transform: translateY(-50%); }
    .sct-x.row { position: relative !important; z-index: 3; }
    .sct-x svg { width: 14px; height: 14px; }
  `;
  document.documentElement.append(style);

  let closed = [];

  function hideClosed() {
    for (const t of TIPS) document.documentElement.classList.toggle(`sct-off-${t.id}`, closed.includes(t.id));
  }

  function makeX(t) {
    const x = document.createElement('button');
    x.type = 'button';
    x.className = `sct-x ${t.inline ? 'row' : 'pin'}`;
    x.title = 'Close';
    x.setAttribute('aria-label', 'Close this');
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '2.6', 'stroke-linecap': 'round' })) svg.setAttribute(k, v);
    const path = document.createElementNS(NS, 'path');
    path.setAttribute('d', 'M6 6l12 12M18 6L6 18');
    svg.append(path);
    x.append(svg);
    x.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      closed = [...new Set([...closed, t.id])];
      STORE.set({ [KEY]: closed });
      hideClosed();
    });
    return x;
  }

  function addX() {
    for (const t of TIPS) {
      if (closed.includes(t.id)) continue;
      for (const spot of document.querySelectorAll(t.at)) {
        if (!spot.querySelector(':scope > .sct-x')) spot.append(makeX(t));
      }
    }
  }

  STORE.get(KEY).then((s) => {
    closed = Array.isArray(s[KEY]) ? s[KEY] : [];
    hideClosed();
    addX();
    // The site redraws these boxes; put the X back when it does. (Once every box is closed
    // there's nothing left to watch.)
    let soon = 0;
    const mo = new MutationObserver(() => {
      if (TIPS.every((t) => closed.includes(t.id))) { mo.disconnect(); return; }
      if (!soon) soon = setTimeout(() => { soon = 0; addX(); }, 150);
    });
    mo.observe(document.body, { childList: true, subtree: true });
  });
})();
