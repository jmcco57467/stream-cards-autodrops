// Smoother Social tab, plus a lag recorder.
// 1. "Live now": the site rebuilt every creator card (and reloaded every preview picture) whenever a
//    viewer count changed and at least once a minute. Now only what changed is updated in place.
// 2. The Social page itself is rebuilt from scratch by about 15 different things (every account
//    refresh, the feed reload each minute, ...). When the rebuilt page would be exactly the same as
//    what is already showing, that rebuild is skipped.
// 3. Lag recorder: press Ctrl+Shift+L on the site to record for 60 seconds, then a small report
//    lists which scripts took the most time (the site's or this extension's), with a Copy button.
(() => {
  const D = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML');
  if (!D || !D.set) return;

  // ---------- update in place ----------
  const KEEP_ATTR = /^data-n(a|p|l[a-z]*)$/; // marks the site's new look puts on things
  const nodeKey = (n) => {
    if (n.nodeType !== 1) return null;
    if (n.id) return '#' + n.id;
    const own = n.getAttribute('data-nw') || n.getAttribute('data-no') || n.getAttribute('data-np2');
    const tag = n.nodeName + '.' + (n.getAttribute('class') || '').split(' ')[0];
    if (own) return tag + ':' + own;
    const c = n.querySelector('[data-nw],[data-no]');
    return c ? tag + '>' + (c.getAttribute('data-nw') || c.getAttribute('data-no')) : null;
  };
  function syncAttrs(a, b) {
    for (const { name, value } of [...b.attributes]) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
    for (const { name } of [...a.attributes]) if (!b.hasAttribute(name) && !KEEP_ATTR.test(name)) a.removeAttribute(name);
  }
  function morph(a, b) {
    if (a.nodeType === 3 || a.nodeType === 8) { if (a.data !== b.data) a.data = b.data; return; }
    syncAttrs(a, b);
    kids(a, b);
  }
  function kids(a, b) {
    const olds = [...a.childNodes], byKey = new Map(), used = new Set();
    for (const o of olds) { const k = nodeKey(o); if (k && !byKey.has(k)) byKey.set(k, o); }
    let cur = a.firstChild;
    for (const n of [...b.childNodes]) {
      while (cur && used.has(cur)) cur = cur.nextSibling;
      const k = nodeKey(n);
      let m = null;
      if (k) { const o = byKey.get(k); if (o && !used.has(o) && o.nodeName === n.nodeName) m = o; }
      else if (cur && cur.nodeType === n.nodeType && cur.nodeName === n.nodeName && !nodeKey(cur)) m = cur;
      if (m) {
        used.add(m);
        if (m === cur) cur = cur.nextSibling; else a.insertBefore(m, cur);
        morph(m, n);
      } else a.insertBefore(n, cur);
    }
    for (const o of olds) if (!used.has(o) && o.parentNode === a) a.removeChild(o);
  }
  function inPlace(el) {
    if (el.__sclSm) return;
    el.__sclSm = 1;
    Object.defineProperty(el, 'innerHTML', {
      configurable: true,
      get() { return D.get.call(this); },
      set(v) {
        if (!this.firstChild) return D.set.call(this, v);
        const t = document.createElement('template');
        D.set.call(t, v);
        try { kids(this, t.content); } catch (e) { D.set.call(this, v); }
      },
    });
  }

  // ---------- tabs you are not looking at wait; rebuilds that change nothing are skipped ----------
  // The site rebuilds the Drops feed (about 13,000 pieces) and the Social feed (about 5,500) whenever
  // its data refreshes, even while you are on another tab. Now a hidden tab only keeps the newest
  // version and builds it once, right before you open that tab.
  const finger = (el) => {
    const a = el.querySelectorAll(':scope > article.hv3, :scope article.hv3');
    return a.length + '|' + (a[0] ? a[0].getAttribute('data-post') : '') + '|' + (a.length ? a[a.length - 1].getAttribute('data-post') : '');
  };
  const pend = new Map(); // element -> newest html waiting for its tab to open
  const shown = (el) => el.isConnected && (el.checkVisibility ? el.checkVisibility() : el.getClientRects().length > 0);
  let mo = null, poll = 0;
  function flush() {
    for (const [el, v] of [...pend]) {
      if (!el.isConnected) { pend.delete(el); continue; }
      if (shown(el)) { pend.delete(el); el.innerHTML = v; }
    }
    if (!pend.size) { if (mo) mo.disconnect(); mo = null; clearInterval(poll); poll = 0; }
  }
  function waitForTab() {
    if (!mo) {
      mo = new MutationObserver(flush); // runs before the next paint, so the tab opens already built
      mo.observe(document.getElementById('app') || document.body, { attributes: true, subtree: true, attributeFilter: ['data-view', 'hidden', 'class', 'style'] });
    }
    if (!poll) poll = setInterval(flush, 500);
  }
  function guard(el, same) {
    if (el.__sclSk) return;
    el.__sclSk = 1;
    let last = null, fp = '';
    Object.defineProperty(el, 'innerHTML', {
      configurable: true,
      get() { return pend.has(this) ? pend.get(this) : D.get.call(this); },
      set(v) {
        v = String(v);
        if (!document.documentElement.classList.contains('scl-perf') && !shown(this)) { pend.set(this, v); waitForTab(); return; }
        pend.delete(this);
        if (same && v === last && this.firstChild && finger(this) === fp) return; // the same page again
        D.set.call(this, v);
        last = v; fp = same ? finger(this) : '';
      },
    });
  }

  // Home (PC): when the Market panel in the right-hand column is empty (hidden), the site moved it and
  // the clips panel back and forth about 60 times a second, forever, each move making the page check
  // itself again. The clips panel now always goes after the (hidden) Market panel, so nothing moves.
  const HID = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'hidden');
  function calmRail() {
    const nm = document.getElementById('nmkt');
    if (!nm || nm.__sclNm || !HID) return;
    nm.__sclNm = 1;
    Object.defineProperty(nm, 'hidden', { configurable: true, get() { return false; }, set(v) { HID.set.call(this, v); } });
  }

  function hook() {
    calmRail();
    if (document.documentElement.classList.contains('scl-perf')) return;
    const live = document.getElementById('nsopg');
    if (live) inPlace(live);
    const hub = document.getElementById('hub');
    if (hub) guard(hub, true);
    const drops = document.getElementById('strhome');
    if (drops) guard(drops, false);
  }
  setInterval(hook, 1000);
  hook();

  // ---------- lag recorder (Ctrl+Shift+L) ----------
  const LOAF = typeof PerformanceObserver !== 'undefined' && (PerformanceObserver.supportedEntryTypes || []).includes('long-animation-frame');
  let rec = null;
  const where = (u) => {
    u = String(u || '');
    if (/^(chrome|moz)-extension:/.test(u)) return 'Autodrops extension: ' + u.split('/').pop();
    if (!u) return 'page (inline)';
    try { const x = new URL(u); return (x.origin === location.origin ? '' : x.host + ' ') + x.pathname.split('/').pop(); } catch (e) { return u.slice(-40); }
  };
  function pill(text) {
    let p = document.getElementById('scl-lag');
    if (!p) {
      p = document.createElement('div');
      p.id = 'scl-lag';
      p.style.cssText = 'position:fixed;z-index:99999;right:16px;bottom:16px;max-width:min(560px,calc(100vw - 32px));max-height:70vh;overflow:auto;padding:12px 14px;border-radius:14px;background:#0e1626;color:#e8eeff;border:1px solid rgba(160,185,255,.35);box-shadow:0 14px 40px rgba(0,0,0,.55);font:600 13px/1.45 system-ui,sans-serif;white-space:pre-wrap';
      document.body.append(p);
    }
    p.textContent = text;
    return p;
  }
  function stop() {
    if (!rec) return;
    rec.obs.disconnect();
    clearInterval(rec.tick);
    const r = rec; rec = null;
    const secs = Math.round((performance.now() - r.t0) / 1000);
    const rows = [...r.by.entries()].sort((a, b) => b[1].ms - a[1].ms).slice(0, 12);
    const lines = [
      `Stream Cards lag report (${location.pathname}, view: ${document.getElementById('app')?.getAttribute('data-view') || '?'}, ${secs}s)`,
      `Slow frames (over 50 ms): ${r.n}, total time stuck: ${Math.round(r.block)} ms, worst: ${Math.round(r.worst)} ms`,
      `Page size: ${document.getElementsByTagName('*').length} elements`,
      '',
      'Most time by script (ms, times, of which style/layout ms):',
      ...rows.map(([k, v]) => `${Math.round(v.ms)} ms  x${v.n}  (layout ${Math.round(v.lay)})  ${k}`),
    ];
    if (!rows.length) lines.push('Nothing slow was recorded.');
    const text = lines.join('\n');
    const p = pill(text + '\n');
    const bar = document.createElement('div');
    bar.style.cssText = 'display:flex;gap:8px;margin-top:10px';
    bar.innerHTML = '<button type="button" data-a="copy">Copy report</button><button type="button" data-a="close">Close</button>';
    bar.querySelectorAll('button').forEach((b) => { b.style.cssText = 'padding:7px 12px;border-radius:9px;border:0;cursor:pointer;font:700 13px system-ui;background:' + (b.dataset.a === 'copy' ? '#2de2a8;color:#04120e' : 'rgba(255,255,255,.1);color:#fff'); });
    bar.addEventListener('click', (e) => {
      const a = e.target.closest('button')?.dataset.a;
      if (a === 'copy') { navigator.clipboard.writeText(text).then(() => { e.target.textContent = 'Copied'; }, () => {}); }
      if (a === 'close') p.remove();
    });
    p.append(bar);
  }
  function start() {
    if (rec) return stop();
    if (!LOAF) { pill('The lag recorder needs a Chromium browser (Opera GX, Chrome, Edge).'); setTimeout(() => document.getElementById('scl-lag')?.remove(), 4000); return; }
    rec = { t0: performance.now(), n: 0, block: 0, worst: 0, by: new Map() };
    const r = rec;
    r.obs = new PerformanceObserver((list) => {
      for (const f of list.getEntries()) {
        r.n++; r.block += f.blockingDuration || 0; r.worst = Math.max(r.worst, f.duration);
        for (const s of f.scripts || []) {
          const k = `${where(s.sourceURL)}${s.sourceFunctionName ? ' > ' + s.sourceFunctionName : ''} [${s.invokerType || ''}${s.invoker ? ': ' + String(s.invoker).slice(0, 60) : ''}]`;
          const v = r.by.get(k) || { ms: 0, n: 0, lay: 0 };
          v.ms += s.duration; v.n++; v.lay += s.forcedStyleAndLayoutDuration || 0;
          r.by.set(k, v);
        }
      }
    });
    r.obs.observe({ type: 'long-animation-frame', buffered: false });
    const end = r.t0 + 60000;
    const paintPill = () => { if (rec !== r) return; const left = Math.max(0, Math.ceil((end - performance.now()) / 1000)); pill(`Recording lag: use the site normally. ${left}s left (Ctrl+Shift+L to stop now). Slow frames so far: ${r.n}`); if (!left) stop(); };
    r.tick = setInterval(paintPill, 1000);
    paintPill();
  }
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey && e.shiftKey && !e.altKey && (e.key === 'L' || e.key === 'l')) { e.preventDefault(); start(); }
  }, true);
})();
