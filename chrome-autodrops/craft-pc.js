// Makes the "Choose a card to craft" picker work better on a PC. The site builds it as a
// phone sheet (520px wide, 3 columns, chips that scroll sideways). On wide screens this
// centres it, makes it much wider with as many columns as fit, wraps the creator chips,
// and adds a card-name search box. Esc closes it. Phones keep the site's own layout.
(() => {
  const STYLE = `
    .scp-search { display: none; }
    @media (min-width: 900px) {
      #bpick { align-items: center; }
      #bpick .pksh {
        width: min(1180px, 92vw); height: min(88vh, 940px);
        border-radius: 22px; border: 1px solid rgba(160,185,255,.35);
        padding: 20px 22px 0; gap: 12px;
      }
      #bpick .pkhd { gap: 14px; }
      #bpick .pkhd b { margin-right: auto; }
      #bpick .pkcr { flex-wrap: wrap; overflow-x: hidden; overflow-y: auto; max-height: 96px; }
      #bpick .pkgr {
        grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 14px;
        padding-right: 6px; scrollbar-width: thin; scrollbar-color: rgba(160,185,255,.35) transparent;
      }
      #bpick .pkgr::-webkit-scrollbar { display: block; width: 8px; }
      #bpick .pkgr::-webkit-scrollbar-thumb { background: rgba(160,185,255,.35); border-radius: 8px; }
      #bpick .pkt { transition: transform .12s ease, border-color .12s ease; }
      #bpick .pkt:hover { transform: translateY(-3px); border-color: rgba(160,185,255,.6); }
      #bpick .pkt b { font-size: 14px; }
      #bpick .pkt.scp-out { display: none; }

      .scp-search {
        display: flex; align-items: center; gap: 8px; width: 280px; padding: 8px 12px;
        border: 1.5px solid rgba(160,185,255,.3); border-radius: 99px; background: rgba(255,255,255,.05);
      }
      .scp-search:focus-within { border-color: rgb(255,123,208); }
      .scp-search input {
        flex: 1; min-width: 0; border: 0; outline: none; background: none; color: #fff; font: 600 14px/1 system-ui, sans-serif;
      }
      .scp-search input::placeholder { color: rgb(159,176,216); }
      .scp-none { grid-column: 1 / -1; padding: 30px; text-align: center; color: rgb(159,176,216); font: 600 14px system-ui, sans-serif; }
    }
  `;

  let search = null;

  // Hides cards whose name doesn't contain the search text. Runs again whenever the site
  // redraws the grid (switching creator or All/Ready).
  function filter() {
    const grid = document.getElementById('pkgr');
    if (!grid || !search) return;
    const q = search.value.trim().toLowerCase();
    let shown = 0;
    for (const t of grid.querySelectorAll('.pkt')) {
      const hit = !q || (t.querySelector('b')?.textContent || '').toLowerCase().includes(q);
      t.classList.toggle('scp-out', !hit);
      if (hit) shown++;
    }
    let none = grid.querySelector('.scp-none');
    if (q && !shown && grid.querySelector('.pkt')) {
      if (!none) { none = document.createElement('div'); none.className = 'scp-none'; grid.append(none); }
      none.textContent = `No cards named “${search.value.trim()}” here.`;
    } else none?.remove();
  }

  function setup(pick) {
    const head = pick.querySelector('.pkhd');
    if (!head || head.querySelector('.scp-search')) return;
    const label = document.createElement('label');
    label.className = 'scp-search';
    label.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="rgb(159,176,216)" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';
    search = document.createElement('input');
    search.type = 'search';
    search.placeholder = 'Search cards';
    search.setAttribute('aria-label', 'Search cards');
    search.addEventListener('input', filter);
    label.append(search);
    head.insertBefore(label, head.querySelector('.pkx'));

    const grid = pick.querySelector('#pkgr');
    if (grid) new MutationObserver(() => { if (search.value) filter(); }).observe(grid, { childList: true });

    // Start each visit with an empty search.
    new MutationObserver(() => { if (pick.hidden && search.value) { search.value = ''; filter(); } })
      .observe(pick, { attributes: true, attributeFilter: ['hidden'] });
  }

  document.addEventListener('keydown', (e) => {
    const pick = document.getElementById('bpick');
    if (!pick || pick.hidden) return;
    if (e.key === 'Escape') {
      if (search && search.value && document.activeElement === search) { search.value = ''; filter(); return; }
      pick.querySelector('.pkx')?.click();
    } else if (search && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey
               && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '')
               && window.matchMedia('(min-width: 900px)').matches) {
      // Start typing anywhere in the picker to search.
      search.focus();
    }
  });

  const style = document.createElement('style');
  style.textContent = STYLE;
  document.documentElement.append(style);

  const find = () => { const pick = document.getElementById('bpick'); if (pick) setup(pick); };
  // Looked for at most once per frame, however much the page changes in it.
  let queued = false;
  new MutationObserver(() => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; find(); });
  }).observe(document.documentElement, { childList: true, subtree: true });
  find();
})();
