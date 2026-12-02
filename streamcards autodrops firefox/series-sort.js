// Sort buttons for "Editing your series" (your own shop, with the edit switch on): put your
// cards in order with one click instead of dragging each one.
//   Least sold - least sold first, sold-out cards at the bottom (by % of editions sold)
//   Most sold  - the opposite
//   Rarity     - rarest first (click again for the other way)
//   Count      - fewest editions first (click again for the other way)
// The order is saved the same way as dragging (the site's sc2_layout), so fans see it too.
// Runs in the page (MAIN world) to use the site's SCAPI / SCL.
(() => {
  const SORTS = [
    { id: 'least', label: 'Least sold', tip: 'Least sold first, sold out at the bottom' },
    { id: 'most', label: 'Most sold', tip: 'Most sold first, sold out at the top' },
    { id: 'rar', label: 'Rarity', tip: 'Rarest first. Click again for the other way' },
    { id: 'count', label: 'Count', tip: 'Fewest editions first. Click again for the other way' },
  ];
  const STYLE = `
    .sss-row { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; margin: 10px 2px 4px; }
    .sss-row > span { font: 700 12px/1 var(--ui, system-ui, sans-serif); letter-spacing: .12em; text-transform: uppercase;
      color: #9fb3ac; margin-right: 2px; }
    .sss-row button { height: 32px; padding: 0 13px; border-radius: 999px; cursor: pointer;
      border: 1.5px solid rgba(255,255,255,.16); background: rgba(255,255,255,.05); color: #dfe9e6;
      font: 700 13px/1 var(--ui, system-ui, sans-serif); transition: none; }
    .sss-row button:hover { border-color: rgba(255,255,255,.35); color: #fff; }
    .sss-row button.on { border-color: var(--ac, #2de2a8); background: rgba(var(--acr, 45,226,168), .16); color: #fff; }
    .sss-row button:disabled { opacity: .5; cursor: default; }
    .sss-row em { font-style: normal; margin-left: 5px; opacity: .8; }
  `;
  let last = null; // { id, dir } of the last sort used, to flip on a second click
  let busy = false;

  // Catalog card for a tile (tiles are keyed "c<card id>").
  function index() {
    const by = {};
    for (const s of (window.SCL && SCL.cat) || []) for (const c of s.cards || []) by[c.id] = { c, s };
    return by;
  }
  const pct = (c) => (c.editions ? (c.sold || 0) / c.editions : 0);

  function compare(id, dir) {
    return (a, b) => {
      let d = 0;
      if (id === 'least' || id === 'most') {
        d = pct(a) - pct(b) || (a.sold || 0) - (b.sold || 0);
        if (id === 'most') d = -d;
      } else if (id === 'rar') {
        d = (b.rarity || 0) - (a.rarity || 0); // rarest first
        if (dir < 0) d = -d;
      } else if (id === 'count') {
        const ea = a.editions || Infinity, eb = b.editions || Infinity; // unlimited counts as the most
        d = ea === eb ? 0 : ea < eb ? -1 : 1; // fewest first
        if (dir < 0) d = -d;
      }
      return d || (a.idx || 0) - (b.idx || 0);
    };
  }

  async function apply(id) {
    if (busy) return;
    const dir = last && last.id === id && (id === 'rar' || id === 'count') ? -last.dir : 1;
    last = { id, dir };
    const by = index();
    const jobs = [];
    for (const grid of document.querySelectorAll('#pgser .pggrid')) {
      const tiles = [...grid.querySelectorAll(':scope > .pg[data-k]')];
      const rows = tiles.map((t) => ({ t, hit: by[String(t.getAttribute('data-k')).replace(/^c/, '')] }));
      if (!rows.length || rows.some((r) => !r.hit)) continue;
      const sid = rows[0].hit.s.id;
      if (rows.some((r) => r.hit.s.id !== sid)) continue;
      const cmp = compare(id, dir);
      rows.sort((x, y) => cmp(x.hit.c, y.hit.c));
      // Show it right away, then save. Cards hidden from the grid keep their place at the end.
      rows.forEach((r) => grid.append(r.t));
      const shown = rows.map((r) => r.hit.c.id);
      const rest = (rows[0].hit.s.cards || []).slice().sort((a, b) => (a.idx || 0) - (b.idx || 0))
        .map((c) => c.id).filter((x) => !shown.includes(x));
      jobs.push({ sid, cards: shown.concat(rest) });
    }
    paint();
    if (!jobs.length) return;
    busy = true;
    paint();
    try {
      for (const j of jobs) await window.SCAPI.rpc('sc2_layout', { series: j.sid, cards: j.cards });
      try { const cat = await window.SCAPI.rpc('sc2_catalog'); window.SCL.applyCatalog(cat); } catch (_) {}
      try { window.scSay && window.scSay('Order saved'); } catch (_) {}
    } catch (er) {
      try { window.scSay && window.scSay('Couldn’t save the order: ' + ((er && er.message) || 'try again')); } catch (_) {}
    } finally {
      busy = false;
      paint();
    }
  }

  function paint() {
    const pg = document.getElementById('pgser');
    const bar = pg && pg.classList.contains('lyon') && pg.querySelector('.lyb.on');
    let row = document.getElementById('sss-row');
    if (!bar) { if (row) row.remove(); return; }
    if (!row) {
      row = document.createElement('div');
      row.id = 'sss-row';
      row.className = 'sss-row';
      row.innerHTML = '<span>Sort cards</span>' + SORTS.map((s) =>
        `<button type="button" data-sss="${s.id}" title="${s.tip}">${s.label}<em></em></button>`).join('');
      // The site handles clicks inside the shop in the capture phase, so keep ours to ourselves.
      row.addEventListener('click', (e) => {
        const b = e.target.closest('[data-sss]');
        e.stopPropagation();
        if (b && !b.disabled) apply(b.dataset.sss);
      }, true);
    }
    if (bar.nextElementSibling !== row) bar.after(row);
    for (const b of row.querySelectorAll('[data-sss]')) {
      const on = !!last && last.id === b.dataset.sss;
      b.classList.toggle('on', on);
      b.disabled = busy;
      const arrow = on && (last.id === 'rar' || last.id === 'count') ? (last.dir > 0 ? '↓' : '↑') : '';
      const em = b.querySelector('em');
      if (em.textContent !== arrow) em.textContent = arrow;
    }
  }

  const style = document.createElement('style');
  style.textContent = STYLE;
  document.documentElement.append(style);
  setInterval(() => { if (!document.documentElement.classList.contains('scl-perf')) paint(); }, 500); // (not behind the wheel in Performance mode)
  paint();
})();
