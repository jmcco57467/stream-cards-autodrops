// PC side menu: click the Stream Cards logo at the top to shrink the menu to a narrow strip of
// icons (hover one to see its name), and click it again to open it back up. Remembered on this
// device. The page takes the menu's width from one setting (--sb), so everything beside the
// menu (top bar, pages, panels) moves over with it. Phones have no side menu: nothing changes.
// The items can also be dragged into any order, and the group names renamed (below).
(() => {
  const KEY = 'scl_menu_mini';
  const W = 76; // px, the narrow menu

  const css = document.createElement('style');
  css.textContent = `
    #dksb .dklogo { cursor: pointer; user-select: none; }
    body.dk.scl-mini { --sb: ${W}px; }
    body.dk.scl-mini #dksb { padding-left: 10px; padding-right: 10px; overflow-x: hidden; }
    body.dk.scl-mini #dksb .dklogo { justify-content: center; padding: 0 0 22px; }
    body.dk.scl-mini #dksb .dkname { display: none; }
    /* group names (Play, Create, More) become a thin line */
    body.dk.scl-mini #dksb .dkg { height: 1px; margin: 12px 10px; padding: 0; overflow: hidden; font-size: 0; background: rgba(255,255,255,.1); }
    body.dk.scl-mini #dksb .dkg:first-child { display: none; }
    body.dk.scl-mini #dksb .dki { justify-content: center; gap: 0; padding: 0; }
    body.dk.scl-mini #dksb .dki > :not(svg) { display: none !important; }
    body.dk.scl-mini #dksb .dki.on::before { left: -10px; }
    body.dk.scl-mini #dksb .dkme { justify-content: center; padding: 6px; }
    body.dk.scl-mini #dksb .dkme > :not(.dkav) { display: none !important; }
  `;
  (document.head || document.documentElement).appendChild(css);

  let mini = false;
  try { mini = localStorage.getItem(KEY) === '1'; } catch (e) {}

  // Names to show on hover while only the icons are visible.
  function tips() {
    for (const b of document.querySelectorAll('#dksb .dki, #dksb .dkme')) {
      const name = (b.querySelector('span')?.textContent || b.textContent || '').trim();
      if (mini) { if (name && !b.title) { b.title = name; b.dataset.sclTip = '1'; } }
      else if (b.dataset.sclTip) { b.removeAttribute('title'); delete b.dataset.sclTip; }
    }
    const logo = document.querySelector('#dksb .dklogo');
    const tip = mini ? 'Open the menu' : 'Shrink the menu';
    if (logo && logo.title !== tip) logo.title = tip;
  }

  function apply() {
    if (!document.body) return;
    const was = document.body.classList.contains('scl-mini');
    document.body.classList.toggle('scl-mini', mini);
    tips();
    // Some parts of the page measure the layout when the window changes size. (Only when the
    // menu really changed width: every part of the site that listens re-measures the page.)
    if (was !== mini) dispatchEvent(new Event('resize'));
  }

  document.addEventListener('click', (e) => {
    if (e.shiftKey || !e.target.closest || !e.target.closest('#dksb .dklogo')) return;
    mini = !mini;
    try { mini ? localStorage.setItem(KEY, '1') : localStorage.removeItem(KEY); } catch (err) {}
    apply();
  }, true);

  // ---- Drag menu items to reorder them (open or shrunk menu) ----
  // Press an item and drag it up or down; let go to drop it there. A plain click still opens it.
  // The order is remembered on this device. Shift+click the logo puts the site's order back.
  const ORDER_KEY = 'scl_menu_order';
  const keyOf = (el) => el.dataset.dk ? 'k:' + el.dataset.dk
    : el.classList.contains('dkg') ? 'g:' + (el.dataset.sclOrig || el.textContent || '').trim().toLowerCase()
    : 't:' + ((el.querySelector('span') || el).textContent || '').trim().toLowerCase();
  let siteOrder = null; // the menu as the site drew it, for Shift+click
  function readOrder() { try { const a = JSON.parse(localStorage.getItem(ORDER_KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function nav() { return document.querySelector('#dksb .dknav'); }
  function applyOrder() {
    const n = nav();
    if (!n) return;
    if (!siteOrder) siteOrder = [...n.children];
    const want = readOrder();
    if (!want.length) return;
    const kids = [...n.children];
    const pos = (el) => { const i = want.indexOf(keyOf(el)); return i < 0 ? want.length + kids.indexOf(el) : i; };
    const sorted = kids.slice().sort((a, b) => pos(a) - pos(b));
    if (sorted.every((el, i) => el === kids[i])) return;
    for (const el of sorted) n.append(el);
  }
  function saveOrder() {
    const n = nav();
    if (n) try { localStorage.setItem(ORDER_KEY, JSON.stringify([...n.children].map(keyOf))); } catch (e) {}
  }

  const dcss = document.createElement('style');
  dcss.textContent = `
    #dksb .dknav.scl-dragging, #dksb .dknav.scl-dragging * { cursor: grabbing !important; }
    #dksb .dki.scl-drag { opacity: .85; background: rgba(255,255,255,.08); box-shadow: 0 6px 18px rgba(0,0,0,.5), inset 0 0 0 1px rgba(255,255,255,.18);
      position: relative; z-index: 2; }
  `;
  (document.head || document.documentElement).appendChild(dcss);

  let drag = null; // { el, y0, on }
  document.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const el = e.target.closest && e.target.closest('#dksb .dknav > .dki');
    if (el) drag = { el, y0: e.clientY, on: false, id: e.pointerId };
  }, true);
  document.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const n = nav();
    if (!n || !n.contains(drag.el)) { drag = null; return; }
    if (!drag.on) {
      if (Math.abs(e.clientY - drag.y0) < 6) return;
      drag.on = true;
      drag.el.classList.add('scl-drag');
      n.classList.add('scl-dragging');
      try { drag.el.setPointerCapture(e.pointerId); } catch (x) {}
    }
    e.preventDefault();
    // Move the item past the neighbours the pointer has crossed.
    const sibs = [...n.children].filter((x) => x !== drag.el && x.offsetHeight);
    let before = null;
    for (const s of sibs) { const r = s.getBoundingClientRect(); if (e.clientY < r.top + r.height / 2) { before = s; break; } }
    if (before) { if (drag.el.nextElementSibling !== before) n.insertBefore(drag.el, before); }
    else if (n.lastElementChild !== drag.el) n.append(drag.el);
  }, true);
  const endDrag = (e) => {
    if (!drag || (e && e.pointerId !== drag.id)) return;
    const d = drag; drag = null;
    if (!d.on) return;
    d.el.classList.remove('scl-drag');
    nav()?.classList.remove('scl-dragging');
    saveOrder();
    // The drop is not a click on that item.
    const eat = (ev) => { ev.stopImmediatePropagation(); ev.preventDefault(); };
    addEventListener('click', eat, { capture: true, once: true });
    setTimeout(() => removeEventListener('click', eat, true), 400);
  };
  document.addEventListener('pointerup', endDrag, true);
  document.addEventListener('pointercancel', endDrag, true);

  // Shift+click the logo: the site's own order again (and the menu stays as it is).
  document.addEventListener('click', (e) => {
    if (!e.shiftKey || !e.target.closest || !e.target.closest('#dksb .dklogo')) return;
    e.stopImmediatePropagation();
    try { localStorage.removeItem(ORDER_KEY); } catch (x) {}
    const n = nav();
    if (n && siteOrder) for (const el of siteOrder) if (el.parentNode === n) n.append(el);
  }, true);

  // ---- Rename the groups (Play, Create, More) ----
  // Double-click a group name to type a new one; Enter or clicking away keeps it, Esc cancels,
  // and an empty name puts the site's name back. Remembered on this device.
  const NAMES_KEY = 'scl_menu_names';
  function readNames() { try { const o = JSON.parse(localStorage.getItem(NAMES_KEY) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } }
  function applyNames() {
    const names = readNames();
    for (const g of document.querySelectorAll('#dksb .dkg')) {
      if (g.isContentEditable) continue;
      if (!g.dataset.sclOrig) g.dataset.sclOrig = (g.textContent || '').trim();
      const want = names[g.dataset.sclOrig.toLowerCase()] || g.dataset.sclOrig;
      if (g.textContent !== want) g.textContent = want;
      if (g.title !== 'Double-click to rename') g.title = 'Double-click to rename';
    }
  }
  const ncss = document.createElement('style');
  ncss.textContent = `
    #dksb .dkg[contenteditable="true"] { outline: 1px solid var(--ac, #2de2a8); outline-offset: 3px; border-radius: 3px; color: #fff; cursor: text; }
  `;
  (document.head || document.documentElement).appendChild(ncss);

  document.addEventListener('dblclick', (e) => {
    const g = e.target.closest && e.target.closest('#dksb .dkg');
    if (!g || g.isContentEditable || document.body.classList.contains('scl-mini')) return;
    e.preventDefault();
    applyNames(); // makes sure the site's name is noted
    const orig = g.dataset.sclOrig;
    const before = g.textContent;
    g.contentEditable = 'true';
    g.spellcheck = false;
    g.focus();
    const sel = getSelection(); const r = document.createRange(); r.selectNodeContents(g); sel.removeAllRanges(); sel.addRange(r);
    let done = false;
    const finish = (keep) => {
      if (done) return; done = true;
      g.removeEventListener('keydown', onKey); g.removeEventListener('blur', onBlur);
      g.removeAttribute('contenteditable');
      const names = readNames();
      const v = (g.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 20);
      if (keep) {
        if (!v || v.toLowerCase() === orig.toLowerCase()) delete names[orig.toLowerCase()]; else names[orig.toLowerCase()] = v;
        try { Object.keys(names).length ? localStorage.setItem(NAMES_KEY, JSON.stringify(names)) : localStorage.removeItem(NAMES_KEY); } catch (x) {}
      } else g.textContent = before;
      applyNames();
    };
    const onKey = (ev) => {
      ev.stopPropagation(); // the site's keyboard shortcuts stay out of it
      if (ev.key === 'Enter') { ev.preventDefault(); finish(true); }
      else if (ev.key === 'Escape') { ev.preventDefault(); finish(false); }
      else if (ev.key.length === 1 && (g.textContent || '').length >= 20 && sel.isCollapsed) ev.preventDefault();
    };
    const onBlur = () => finish(true);
    g.addEventListener('keydown', onKey);
    g.addEventListener('blur', onBlur);
  }, true);

  const start = () => {
    apply();
    applyNames();
    applyOrder();
    // The menu is drawn by the page; name the icons once it is there (and if it is redrawn).
    new MutationObserver(() => { if (mini) tips(); applyNames(); applyOrder(); }).observe(document.body, { childList: true });
    setTimeout(() => { tips(); applyNames(); applyOrder(); }, 1500);
    setTimeout(() => { applyNames(); applyOrder(); }, 4000);
  };
  if (document.body) start(); else addEventListener('DOMContentLoaded', start);
})();
