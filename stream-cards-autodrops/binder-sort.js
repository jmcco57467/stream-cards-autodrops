// Binder sort and filter (My Wallet > Binders > Filter and sort).
// On the site that sheet only changes the list of cards to add. With this:
// - picking a sort (rarity, name, date...) rearranges the cards in the open binder into that
//   order, filling the pockets from the first one, and saves it. An Undo button puts the old
//   order back.
// - turning on a filter (collection, creator, rarity) fades the binder's cards that don't match.
// The site's binder is private, so the cards are moved with its own Move button (pocket >
// Move > pocket), with its sounds muted while that runs. The order comes from the site's own
// sorted card list in the picker, where the binder's cards are the ticked ones.
// Runs in the page (MAIN world) so the sounds can be muted.
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const inBinder = () => $('#coll')?.getAttribute('data-mode') === 'binder' && !!$('#bnpage');

  const css = document.createElement('style');
  css.textContent = `
    #bnpage > .pk.scbn-fade { opacity: .22; filter: grayscale(.7); transition: opacity .2s, filter .2s; }
    #scbn-undo { display: none; border: 1px solid rgba(160,150,255,.45); border-radius: 10px;
      background: rgba(122,77,255,.22); color: #e9e4ff; font: 800 12px/1 system-ui, sans-serif;
      padding: 7px 11px; cursor: pointer; white-space: nowrap; }
    #scbn-undo.on { display: inline-block; }
    #scbn-undo:hover { background: rgba(122,77,255,.4); }
    .scbn-note { display: none; margin: -2px 0 8px; color: #9fa9d6; font: 600 12px/1.35 system-ui, sans-serif; }
    #fsheet.scbn-ctx .scbn-note { display: block; }
  `;
  (document.head || document.documentElement).appendChild(css);

  // A card in a pocket or in the picker: its picture and name (pockets have no card key).
  const idOf = (el) => {
    const img = el && el.querySelector('img');
    return img ? (img.getAttribute('src') || '') + '|' + (el.getAttribute('aria-label') || '') : null;
  };
  const pocket = (i) => $('#bnpage .pk[data-i="' + i + '"]');
  const current = () => $$('#bnpage > .pk[data-i]').map((p) => idOf(p));

  // The site's sounds would play for every move, so nothing gets connected while we work.
  function muted(fn) {
    const P = window.AudioNode && AudioNode.prototype;
    const was = P && P.connect;
    if (P) P.connect = function (d) { return d; };
    try { return fn(); } finally { if (P) P.connect = was; }
  }

  // Move the card in pocket `from` to pocket `to` (swapping with whatever is there) using the
  // site's Move button. Returns false if it didn't work.
  function move(from, to) {
    const a = pocket(from);
    if (!a) return false;
    a.click();
    const mv = $('#bnact:not([hidden]) [data-a="move"]');
    if (!mv) { const act = $('#bnact'); if (act) act.hidden = true; return false; }
    mv.click();
    const b = pocket(to);
    if (!b) { pocket(from)?.click(); return false; } // tapping the same pocket cancels the move
    b.click();
    return true;
  }

  // Put the binder's cards in this order: a list of ids, filled from the first pocket, or with
  // `exact`, a whole binder (ids and nulls for empty pockets) as it was before.
  function arrangeTo(want, exact) {
    const cur = current();
    if (!cur.length) return false;
    let target = [];
    const left = cur.filter(Boolean);
    for (const id of want) {
      if (id === null) { if (exact) target.push(null); continue; }
      const at = left.indexOf(id);
      if (at >= 0) { target.push(id); left.splice(at, 1); } else if (exact) return false;
    }
    if (exact && (left.length || target.length !== cur.length)) return false; // binder changed since
    target.push(...left);
    while (target.length < cur.length) target.push(null);
    target = target.slice(0, cur.length);
    if (target.every((id, i) => id === cur[i])) return false;
    // (the redraws this causes are ours, so they don't count as a change by hand: see watch())
    try { return muted(() => {
      for (let i = 0; i < target.length; i++) {
        if (cur[i] === target[i]) continue;
        let j = -1;
        for (let n = i + 1; n < cur.length; n++) if (cur[n] === target[i]) { j = n; break; }
        if (j < 0) return false;
        // the source must hold a card (tapping an empty pocket opens the picker instead)
        if (!(cur[j] !== null ? move(j, i) : move(i, j))) return false;
        [cur[i], cur[j]] = [cur[j], cur[i]];
        if (idOf(pocket(i)) !== cur[i]) return false; // the site didn't do what we expected: stop
      }
      return true;
    }); } finally { seen = current().join('\n'); }
  }

  let undo = null, undoT = 0;
  function undoButton() {
    let b = $('#scbn-undo');
    if (!b) {
      const bar = $('#binderv .bnbar');
      if (!bar) return null;
      b = document.createElement('button');
      b.type = 'button';
      b.id = 'scbn-undo';
      b.textContent = '↶ Undo sort';
      b.title = 'Put the cards back where they were';
      const cnt = $('#bncnt', bar);
      cnt ? cnt.after(b) : bar.append(b);
    }
    return b;
  }
  function showUndo(prev) {
    undo = prev;
    const b = undoButton();
    if (!b) return;
    b.classList.add('on');
    clearTimeout(undoT);
    undoT = setTimeout(hideUndo, 20000);
  }
  function hideUndo() { undo = null; clearTimeout(undoT); $('#scbn-undo')?.classList.remove('on'); }

  function sortBinder() {
    // The picker list is already in the chosen order; the binder's cards are ticked (.dim) there.
    const want = $$('#bndg > .pk.dim').map(idOf).filter(Boolean);
    const before = current();
    if (arrangeTo(want)) showUndo(before);
  }

  // ---- filters fade the cards that don't match ----
  let match = null; // ids that pass the filter, or null when no filter is on
  function filterOn() {
    const fs = $('#fsheet');
    if (!fs) return false;
    if (fs.querySelector('#fscol .chip.on, #fsrar .chip.on, #fsbycr .chip.on, .chip.on[data-t], .chip.on[data-u]')) return true;
    const sel = $('#fscrsel', fs);
    return !!(sel && sel.value);
  }
  function readFilter() {
    match = filterOn() ? new Set($$('#bndg > .pk').map(idOf).filter(Boolean)) : null;
    paintFade();
  }
  function paintFade() {
    for (const p of $$('#bnpage > .pk[data-i]')) {
      const id = idOf(p);
      p.classList.toggle('scbn-fade', !!(match && id && !match.has(id)));
    }
  }

  // ---- hooks ----
  // After the site's own handler (it is on the sheet itself, this is on the document).
  document.addEventListener('click', (e) => {
    const t = e.target;
    if (!t || !t.closest) return;
    if (t.closest('#scbn-undo')) {
      const prev = undo;
      hideUndo();
      if (prev) arrangeTo(prev, true);
      return;
    }
    if (t.closest('#bnfil')) { $('#fsheet')?.classList.add('scbn-ctx'); note(); return; }
    if (t.closest('#qfil')) { $('#fsheet')?.classList.remove('scbn-ctx'); return; }
    if (!inBinder() || !$('#fsheet.scbn-ctx')) return;
    // The site redraws the sheet before this runs, so the chip is no longer in the page: check
    // where it was when it was clicked.
    if (!e.composedPath().some((n) => n.id === 'fsheet')) return;
    const chip = t.closest('.chip');
    if (chip && (chip.hasAttribute('data-by') || chip.hasAttribute('data-def'))) sortBinder();
    if (chip || t.closest('#fsreset')) readFilter();
  });
  document.addEventListener('change', (e) => {
    if (e.target?.closest?.('#fscrsel') && inBinder() && $('#fsheet.scbn-ctx')) readFilter();
  });

  function note() {
    const h = $('#fssort');
    if (!h || h.parentNode.querySelector('.scbn-note')) return;
    const p = document.createElement('p');
    p.className = 'scbn-note';
    p.textContent = 'Picking a sort rearranges the cards in this binder (Undo puts them back). Filters fade the cards that don’t match.';
    h.before(p);
  }

  // The site redraws the pockets after every change: keep the fading, and drop Undo once the
  // binder is changed by hand or another binder is opened.
  let seen = null, watched = null;
  function watch() {
    const pg = $('#bnpage');
    if (!pg || pg === watched) return;
    watched = pg;
    new MutationObserver(() => {
      paintFade();
      const now = current().join('\n');
      if (undo && seen !== null && now !== seen) hideUndo();
      seen = now;
    }).observe(pg, { childList: true });
  }
  // (waits while Performance mode is on behind Spin the Wheel)
  const tick = () => { if (document.documentElement.classList.contains('scl-perf')) return; watch(); if (!inBinder() && undo) hideUndo(); };
  tick();
  setInterval(tick, 1500);
})();
