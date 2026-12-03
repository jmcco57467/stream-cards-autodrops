// Hybrid cards (buy with coins OR craft with a chat item) show both prices on their shop tile:
// the coin price the site already shows, plus "or" and the item cost (the same icon and number a
// craft-only card shows). The costs come from the site's own catalog (window.SCL.cat).
(() => {
  // When the extension updates, the copy of this script from the old version keeps running in pages
  // that were already open (the site never reloads itself). A newer copy takes over from an older one:
  // it removes the old styles, and the old copy leaves alone the prices the new one has made.
  const VER = 3;
  if ((+window.__scHyb || 0) >= VER) return;
  window.__scHyb = VER;
  const dropOld = () => {
    for (const s of document.querySelectorAll('style')) {
      if (s.dataset.schy !== String(VER) && s.textContent.includes('.pgpr .schy')) s.remove();
    }
  };

  let catRef = null, studioRef = null;
  const cost = new Map(); // card key ("c123") -> { n, item }
  function load(series) {
    for (const sr of series || []) {
      for (const x of sr.cards || []) {
        if (x && x.id != null && x.craft > 0) cost.set('c' + x.id, { n: x.craft, item: sr.item || null });
      }
    }
  }
  function refresh() {
    const L = window.SCL;
    if (!L) return false;
    if (L.cat === catRef && L.studio === studioRef) return false;
    catRef = L.cat; studioRef = L.studio;
    cost.clear();
    load(L.studio && L.studio.series);
    load(L.cat);
    return true;
  }

  const fmt = (n) => Number(n).toLocaleString('en-US');
  function icon(item) {
    if (item && item.img) {
      const im = document.createElement('img');
      im.className = 'lvit'; im.alt = ''; im.src = String(item.img);
      return im;
    }
    const s = document.createElement('span');
    s.className = 'lvit em';
    s.textContent = (item && item.emoji) || '💎';
    return s;
  }
  function tag(tile) {
    const pr = tile.querySelector('.pgpr:not(.lvcr)');
    if (!pr) return;
    if (pr.parentElement && !pr.parentElement.classList.contains('schy-c')) pr.parentElement.classList.add('schy-c');
    const c = cost.get(tile.getAttribute('data-k'));
    const old = pr.querySelector(':scope > .schy');
    const want = c ? String(c.n) + '|' + ((c.item && (c.item.img || c.item.emoji)) || '') : '';
    let line1 = pr.querySelector(':scope > .schy-a');
    if (old && old.dataset.v === want && (line1 || !c)) return;
    if (old) old.remove();
    if (!c) { // no crafting price (any more): put the coin price back as the site made it
      if (line1) { while (line1.firstChild) pr.insertBefore(line1.firstChild, line1); line1.remove(); }
      pr.classList.remove('schy-on');
      return;
    }
    // line 1: the coin price as the site made it; line 2: "or" and the crafting price
    if (!line1) { line1 = document.createElement('span'); line1.className = 'schy-a'; while (pr.firstChild) line1.append(pr.firstChild); pr.append(line1); }
    const t = document.createElement('span');
    t.className = 'schy';
    t.dataset.v = want;
    t.title = 'Or craft it with ' + fmt(c.n) + ' ' + ((c.item && c.item.name) || 'items');
    const or = document.createElement('i');
    or.textContent = 'or';
    t.append(or, icon(c.item), fmt(c.n));
    pr.append(t);
    pr.classList.add('schy-on');
  }
  function scan() {
    queued = 0;
    refresh();
    for (const p of document.querySelectorAll('.lvhp')) {
      const tile = p.closest('[data-k]');
      if (tile) tag(tile);
    }
  }
  let queued = 0;
  const later = () => { if (!queued) queued = requestAnimationFrame(scan); };

  const css = document.createElement('style');
  css.textContent =
    // The price box is the same size as the site's other price boxes (like the grind-only ones), with
    // the coin price on the first line and "or" plus the crafting price on the second. The text sizes
    // itself to the card's width (cqi = 1% of the card) so it always fits, three cards to a row on a phone.
    '.schy-c{container-type:inline-size}' +
    '.pg .pgpr.schy-on{flex-direction:column;justify-content:center;gap:0;padding:2px 8px;min-height:32px;box-sizing:border-box;white-space:nowrap;width:max-content;max-width:calc(100% - 4px);font-size:clamp(10px,10.5cqi,12px);line-height:1.05}' +
    '.pg.big .pgpr.schy-on{min-height:38px;font-size:clamp(11px,10.5cqi,14px)}' +
    '.pgpr.schy-on>.schy-a,.pgpr.schy-on>.schy{display:flex;align-items:center;justify-content:center;gap:.3em}' +
    '.pg .pgpr.schy-on .shc{width:1em;height:1em;flex:none}' +
    '.pgpr .schy{color:#ffd36b}' +
    '.pgpr .schy>i{font:700 .72em/1 var(--ui,system-ui);font-style:normal;color:rgba(255,255,255,.55);text-transform:uppercase;letter-spacing:.04em}' +
    '.pgpr .schy .lvit{width:1em;height:1em;object-fit:contain;flex:none}' +
    '.pgpr .schy .lvit.em{width:auto;height:auto;font-size:1.05em}';

  css.dataset.schy = String(VER);
  function start() {
    dropOld();
    (document.head || document.documentElement).append(css);
    new MutationObserver(later).observe(document.body, { childList: true, subtree: true });
    setInterval(() => { if (refresh()) later(); }, 2000);
    later();
  }
  if (document.body) start(); else addEventListener('DOMContentLoaded', start);
})();
