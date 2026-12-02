// Hybrid cards (buy with coins OR craft with a chat item) show both prices on their shop tile:
// the coin price the site already shows, plus "or" and the item cost (the same icon and number a
// craft-only card shows). The costs come from the site's own catalog (window.SCL.cat).
(() => {
  if (window.__scHyb) return;
  window.__scHyb = 1;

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
    const old = pr.querySelector('.schy');
    const want = c ? String(c.n) + '|' + ((c.item && (c.item.img || c.item.emoji)) || '') : '';
    if (old && old.dataset.v === want) return;
    if (old) old.remove();
    if (!c) return;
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
    // the text sizes itself to the card's width (cqi = 1% of the card), so both prices fit even
    // three cards to a row on a phone; the label is as wide as its text (Firefox made it a little
    // narrower, so the last digits stuck out past its border)
    '.schy-c{container-type:inline-size}' +
    '.pg .pgpr.schy-on{white-space:nowrap;gap:.3em;padding:.42em .7em;min-width:0;width:max-content;max-width:calc(100% - 4px);box-sizing:border-box;font-size:clamp(8px,8.6cqi,14px)}' +
    '.pg.big .pgpr.schy-on{font-size:clamp(9px,8.6cqi,17px)}' +
    '.pg .pgpr.schy-on .shc{width:1.2em;height:1.2em;flex:none}' +
    '.pgpr .schy{display:inline-flex;align-items:center;gap:.2em;color:#ffd36b}' +
    '.pgpr .schy>i{font:700 .7em/1 var(--ui,system-ui);font-style:normal;color:rgba(255,255,255,.55);margin:0 .12em;text-transform:uppercase;letter-spacing:.04em}' +
    '.pgpr .schy .lvit{width:1.2em;height:1.2em;object-fit:contain;flex:none}' +
    '.pgpr .schy .lvit.em{width:auto;height:auto;font-size:1.05em}';

  function start() {
    (document.head || document.documentElement).append(css);
    new MutationObserver(later).observe(document.body, { childList: true, subtree: true });
    setInterval(() => { if (refresh()) later(); }, 2000);
    later();
  }
  if (document.body) start(); else addEventListener('DOMContentLoaded', start);
})();
