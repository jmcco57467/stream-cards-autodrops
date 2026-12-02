// Home: a booster pack drop already shows its chase card on the pack tile, so the same card is
// left out of the row of cards beside it (it still shows in the creator's shop). The row's
// copy is found by its picture; pack-chase.css hides it.
(() => {
  const MARK = 'scl-chasedup';
  const src = (img) => (img && (img.currentSrc || img.src)) || '';
  function mark() {
    const home = document.getElementById('strhome');
    if (!home) return;
    for (const row of home.querySelectorAll('.hrow')) {
      const pack = row.querySelector(':scope > .htl.pktl');
      const chase = src(pack && pack.querySelector('.pkchase > img'));
      for (const t of row.querySelectorAll(':scope > .htl:not(.pktl):not(.more)')) {
        const dup = !!chase && src(t.querySelector('.ha > img')) === chase;
        if (t.classList.contains(MARK) !== dup) t.classList.toggle(MARK, dup);
      }
    }
  }
  let queued = false;
  function soon() {
    if (queued || document.documentElement.classList.contains('scl-perf')) return;
    queued = true;
    setTimeout(() => { queued = false; mark(); }, 120);
  }
  function start() {
    const home = document.getElementById('strhome');
    if (!home) return setTimeout(start, 1000);
    new MutationObserver(soon).observe(home, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });
    mark();
  }
  start();
})();
