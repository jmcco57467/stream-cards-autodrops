// Crafting in My Wallet > Craft:
// - "Cards to craft": pick how many of the chosen card to make in one go (with − / + and Max). It
//   never goes past what you can make: how many your items pay for, and how many of the card are
//   left. Holding the button crafts them one after another (the site crafts one card per request),
//   stopping early if one fails; your items are only used for the ones that were made.
// - On PC the Craft tab gets a wide layout: the card you're making on the left (a small FILL ALL in
//   its corner, and the hold button right under the item − / + row), the cards you can pick from in
//   a grid on the right, and your items in more, smaller tiles that flow around the panel.
// - A collection button by "Swipe to see them all" shows the cards of one collection only.
// - Cards from boosters can't be crafted, so they're left out of the cards to pick from.
// Runs in the page (MAIN world) to see the site's catalog (window.SCL) and send the crafts
// through the site's own connection (window.SCAPI).
(() => {
  if (window.__sclCraftMore) return;
  window.__sclCraftMore = 1;

  const COST = [3, 10, 30, 75, 200]; // the site's costs by rarity, for cards without their own
  let amount = 1;
  let busy = false;

  // ---------- what can be made ----------
  // The card being crafted: the craft panel is marked with its key ("c123").
  const curKey = () => document.querySelector('#blab.crafting #bforge[data-k]')?.getAttribute('data-k') || '';
  function card(k) {
    const L = window.SCL, id = +String(k).slice(1);
    if (!L || !Array.isArray(L.cat) || !id) return null;
    for (const sr of L.cat) for (const x of sr.cards || []) {
      if (x && x.id === id) return { x, sr };
    }
    return null;
  }
  // How many of your items you have for this card: the site shows it above the cards to pick from
  // ("39 HalloweenMeat"); otherwise from your account.
  function have(f) {
    const b = document.querySelector('#bcraft .bsh b');
    const n = b ? parseInt((b.textContent || '').replace(/[^\d]/g, ''), 10) : NaN;
    if (n >= 0) return n;
    const it = f && f.sr.item, me = window.SCL && window.SCL.me;
    const mine = it && me && (me.items || []).find((i) => i.id === it.id);
    return mine ? +mine.qty || 0 : 0;
  }
  function limits(k) {
    const f = card(k);
    if (!f) return null;
    const cost = +f.x.craft || COST[f.x.rarity] || 3;
    const left = f.x.editions == null ? Infinity
      : Math.max(0, f.x.editions - (f.x.kept || []).length - (+f.x.sold || 0));
    const h = have(f);
    const itn = (f.sr.item && f.sr.item.name) || 'items';
    return { cost, left, have: h, itn, name: f.x.name || 'card', max: Math.max(0, Math.min(Math.floor(h / cost), left)) };
  }

  // ---------- the picker, in the craft panel ----------
  const fmt = (n) => Number(n).toLocaleString('en-US');
  let lastKey = '';
  function paint() {
    const forge = document.querySelector('#blab.crafting #bforge');
    const side = forge && forge.querySelector('.fgside');
    const k = curKey();
    if (!side || !k) return;
    let box = side.querySelector(':scope > .scq');
    if (!box) {
      box = document.createElement('div');
      box.className = 'scq';
      box.innerHTML = '<span class="scq-l">Cards to craft</span>' +
        '<div class="scq-r"><button type="button" class="scq-b" data-scq="-1" aria-label="One fewer">&minus;</button>' +
        '<b class="scq-n" aria-live="polite">1</b>' +
        '<button type="button" class="scq-b" data-scq="1" aria-label="One more">+</button>' +
        '<button type="button" class="scq-max" data-scq="max">Max</button></div>' +
        '<small class="scq-t"></small>';
      // above the item − / + row, so on PC the craft button can sit right under that row
      const st = side.querySelector(':scope > .fgst');
      st ? st.before(box) : side.append(box);
    }
    column();
    sizes();
    if (k !== lastKey) { lastKey = k; amount = 1; }
    const lim = limits(k);
    const max = lim ? lim.max : 1;
    if (amount > max) amount = Math.max(1, max);
    const set = (el, v) => { if (el.textContent !== v) el.textContent = v; };
    set(box.querySelector('.scq-n'), String(amount));
    const off = (sel, v) => { const b = box.querySelector(sel); if (b.disabled !== v) b.disabled = v; };
    off('[data-scq="-1"]', busy || amount <= 1);
    off('[data-scq="1"]', busy || amount >= max);
    off('[data-scq="max"]', busy || amount >= max);
    let t = '';
    if (lim) {
      const stock = lim.left === Infinity ? '' : ` · ${fmt(lim.left)} left`;
      t = max < 1 ? `Not enough ${lim.itn} yet${stock}`
        : `Uses ${fmt(amount * lim.cost)} of your ${fmt(lim.have)} ${lim.itn} · up to ${fmt(max)}${stock}`;
    }
    set(box.querySelector('.scq-t'), t);
    box.classList.toggle('many', amount > 1);
    // The hold button says how many.
    const hl = document.getElementById('bhl');
    if (hl && !busy) {
      const want = amount > 1 ? `Hold to craft ${amount}` : 'Hold to craft';
      if (/^Hold to craft( \d+)?$/.test(hl.textContent) && hl.textContent !== want) hl.textContent = want;
    }
  }

  document.addEventListener('click', (e) => {
    const b = e.target && e.target.closest && e.target.closest('#bforge [data-scq]');
    if (!b) return;
    e.preventDefault(); e.stopPropagation();
    if (busy) return;
    const lim = limits(curKey());
    const max = lim ? lim.max : 1;
    const v = b.dataset.scq;
    amount = v === 'max' ? Math.max(1, max) : Math.max(1, Math.min(Math.max(1, max), amount + +v));
    paint();
  }, true);

  // The craft panel and the hold button go in one column, so on PC the button sits inside the
  // panel where FILL ALL was. (On phones the column doesn't change anything: display: contents.)
  function column() {
    const lab = document.querySelector('#blab.crafting');
    const forge = lab && lab.querySelector('#bforge'), dock = lab && lab.querySelector('#bdock');
    if (!forge || !dock) return;
    let col = document.getElementById('scq-col');
    if (col && col.parentElement === lab && forge.parentElement === col && dock.parentElement === col) return;
    if (!col) { col = document.createElement('div'); col.id = 'scq-col'; }
    if (forge.parentElement === lab) forge.before(col); else if (col.parentElement !== lab) lab.append(col);
    col.append(forge, dock);
  }

  // PC widths: as many item tiles per row as fit (at least 120px each), and the panel as wide as
  // the fewest tiles that give it 330px, so the tiles beside and under it line up.
  let sizedLab = null, lastW = -1;
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => sizes()) : null;
  function sizes() {
    const lab = document.querySelector('#blab.crafting');
    if (!lab) return;
    if (ro && lab !== sizedLab) { if (sizedLab) ro.unobserve(sizedLab); ro.observe(lab); sizedLab = lab; lastW = -1; }
    const cs = getComputedStyle(lab);
    const W = lab.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0);
    if (W < 200 || Math.abs(W - lastW) < 0.5) return;
    lastW = W;
    const g = 10;
    const N = Math.max(5, Math.floor((W + g) / (120 + g)));
    const t = (W - (N - 1) * g) / N;
    let k = 1;
    while (k < N - 2 && k * t + (k - 1) * g < 330) k++;
    const p = k * t + (k - 1) * g;
    lab.style.setProperty('--sct', (Math.floor(t * 100) / 100 - 0.01) + 'px');
    lab.style.setProperty('--scp', Math.floor(p) + 'px');
  }

  // ---------- the cards to pick from: show one collection only ----------
  // A button by "Swipe to see them all" lists the collections (series) among the cards and how
  // many of each; picking one hides the others. Only shown when there is more than one.
  let catPick = '';           // the chosen collection, '' = all
  let groups = new Map();     // key -> { name, n }
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  function grpOf(k) {
    const f = card(k);
    if (!f) return null;
    const co = f.sr.col || {};
    const name = String(co.name || f.sr.name || 'Other').trim() || 'Other';
    return { key: String(co.id != null ? 'i' + co.id : 'n' + name.toLowerCase()), name };
  }
  // Cards from boosters (series sold as packs) can't be crafted: hide them everywhere the site
  // offers cards to craft (the strip, the "Change" sheet, an item's "Potential fuses").
  const isPack = (k) => { const f = card(k); return !!(f && f.sr.pack); };
  let packMoved = '';
  function noPacks() {
    document.querySelectorAll('#bcraft .bopt[data-k], .pkt[data-k], .dmk[data-tk]').forEach((el) => {
      const hide = isPack(el.dataset.k || el.dataset.tk);
      if (el.classList.contains('scq-pk') !== hide) el.classList.toggle('scq-pk', hide);
    });
    // If the site picked a booster card to craft, switch to the first card that can be crafted.
    const k = curKey();
    if (k && isPack(k) && packMoved !== k) {
      const ok = document.querySelector('#blab.crafting #bcraft .bopts > .bopt:not(.scq-pk):not(.scq-hid)')
        || document.querySelector('#blab.crafting #bcraft .bopts > .bopt:not(.scq-pk)');
      if (ok) { packMoved = k; ok.click(); }
    }
  }
  function cats() {
    noPacks();
    const bc = document.querySelector('#blab.crafting #bcraft');
    const sh = bc && bc.querySelector('.bsh');
    const opts = bc ? [...bc.querySelectorAll('.bopts > .bopt')].filter((o) => !o.classList.contains('scq-pk')) : [];
    if (!sh || !opts.length) { closeMenu(); return; }
    const gs = new Map(), of = new Map();
    for (const o of opts) {
      const g = grpOf(o.dataset.k);
      of.set(o, g);
      if (!g) continue;
      const e = gs.get(g.key) || { name: g.name, n: 0 };
      e.n++;
      gs.set(g.key, e);
    }
    groups = gs;
    if (catPick && !gs.has(catPick)) catPick = '';
    let btn = sh.querySelector(':scope > .scq-cat');
    if (gs.size < 2) {
      if (btn) btn.remove();
      catPick = '';
    } else {
      if (!btn) {
        btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'scq-cat';
        btn.setAttribute('aria-haspopup', 'listbox');
        btn.title = 'Show one collection only';
        btn.innerHTML = '<span></span>';
        sh.append(btn);
      }
      const label = catPick ? gs.get(catPick).name : 'All collections';
      const sp = btn.firstElementChild;
      if (sp.textContent !== label) sp.textContent = label;
      btn.classList.toggle('on', !!catPick);
    }
    for (const o of opts) {
      const g = of.get(o);
      const hide = !!catPick && (!g || g.key !== catPick);
      if (o.classList.contains('scq-hid') !== hide) o.classList.toggle('scq-hid', hide);
    }
  }
  function closeMenu() {
    const m = document.getElementById('scq-catm');
    if (m) m.remove();
    const b = document.querySelector('#bcraft .scq-cat');
    if (b) b.setAttribute('aria-expanded', 'false');
  }
  function openMenu(btn) {
    closeMenu();
    let total = 0;
    groups.forEach((g) => { total += g.n; });
    const rows = [['', 'All collections', total]];
    [...groups].sort((a, b) => a[1].name.localeCompare(b[1].name)).forEach(([k, g]) => rows.push([k, g.name, g.n]));
    const m = document.createElement('div');
    m.id = 'scq-catm';
    m.setAttribute('role', 'listbox');
    m.innerHTML = rows.map(([k, name, n]) => `<button type="button" role="option" aria-selected="${k === catPick}"` +
      ` data-cat="${esc(k)}"${k === catPick ? ' class="on"' : ''}><span>${esc(name)}</span><em>${n}</em></button>`).join('');
    document.body.append(m);
    const r = btn.getBoundingClientRect();
    const below = innerHeight - r.bottom - 12, above = r.top - 12;
    if (below >= 180 || below >= above) { m.style.top = (r.bottom + 6) + 'px'; m.style.maxHeight = Math.max(120, below) + 'px'; }
    else { m.style.bottom = (innerHeight - r.top + 6) + 'px'; m.style.maxHeight = Math.max(120, above) + 'px'; }
    m.style.right = Math.max(8, innerWidth - r.right) + 'px';
    btn.setAttribute('aria-expanded', 'true');
    const on = m.querySelector('.on');
    if (on) on.focus({ preventScroll: true });
  }
  document.addEventListener('click', (e) => {
    const t = e.target;
    if (!t || !t.closest) return;
    const pick = t.closest('#scq-catm [data-cat]');
    if (pick) {
      e.preventDefault(); e.stopPropagation();
      catPick = pick.dataset.cat || '';
      closeMenu();
      cats();
      const strip = document.querySelector('#blab.crafting #bcraft .bopts');
      if (strip) { strip.scrollTop = 0; strip.scrollLeft = 0; }
      return;
    }
    const btn = t.closest('#bcraft .scq-cat');
    if (btn) {
      e.preventDefault(); e.stopPropagation();
      if (document.getElementById('scq-catm')) closeMenu(); else openMenu(btn);
      return;
    }
    if (!t.closest('#scq-catm')) closeMenu();
  }, true);
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.getElementById('scq-catm')) closeMenu(); }, true);
  addEventListener('resize', closeMenu);
  addEventListener('scroll', (e) => { if (!(e.target && e.target.closest && e.target.closest('#scq-catm'))) closeMenu(); }, true);

  // ---------- crafting several ----------
  function toast(msg) {
    let t = document.getElementById('scq-toast');
    if (!t) { t = document.createElement('div'); t.id = 'scq-toast'; t.setAttribute('role', 'status'); document.body.append(t); }
    t.textContent = msg;
    t.classList.add('on');
    clearTimeout(t._h);
    t._h = setTimeout(() => t.classList.remove('on'), 4200);
  }
  function hook() {
    const A = window.SCAPI;
    if (!A || typeof A.rpc !== 'function' || A.rpc.__scq) return !!(A && A.rpc && A.rpc.__scq);
    const rpc = A.rpc;
    const wrapped = function (name, args) {
      if (name !== 'sc2_craft' || busy || amount <= 1 || !args || args.card == null) return rpc.apply(this, arguments);
      const k = 'c' + args.card;
      const lim = limits(k);
      // Checked again right now: never more than your items pay for or the card has left.
      const n = Math.min(amount, lim ? lim.max : 1);
      if (n <= 1 || k !== curKey()) return rpc.apply(this, arguments);
      busy = true; paint();
      const self = this, eds = [];
      let last = null;
      const one = (i) => rpc.call(self, 'sc2_craft', args).then((r) => {
        last = r;
        for (const e of (r && r.editions) || []) eds.push(e);
        return i + 1 < n ? one(i + 1) : null;
      });
      return one(0).then(
        () => { busy = false; amount = 1; toast(`Crafted ${n} × ${lim.name}. They're in your wallet.`); return Object.assign({}, last, { editions: eds }); },
        (err) => {
          busy = false; amount = 1;
          if (!last) throw err; // the first one failed: the site says so, and nothing was used
          toast(`Crafted ${eds.length || 1} of ${n}: ${(err && err.message) || 'the rest couldn’t be made'}.`);
          return Object.assign({}, last, { editions: eds });
        });
    };
    wrapped.__scq = 1;
    try { A.rpc = wrapped; } catch (e) { return false; }
    return A.rpc === wrapped;
  }

  // ---------- PC layout ----------
  const css = document.createElement('style');
  css.textContent = `
    /* cards to craft */
    #bforge .scq { position: relative; display: grid; grid-template-columns: auto 1fr; align-items: center; gap: 6px 10px;
      padding: 8px 10px; border-radius: 14px; background: rgba(8,12,28,.55); border: 1px solid rgba(130,170,255,.18); }
    #bforge .scq-l { font: 800 11px/1 var(--display, system-ui); letter-spacing: .12em; text-transform: uppercase; color: #9fb0d8; }
    #bforge .scq-r { display: flex; align-items: center; justify-content: flex-end; gap: 6px; }
    #bforge .scq-b, #bforge .scq-max { flex: none; height: 32px; border: 1.5px solid var(--line, rgba(255,255,255,.18)); border-radius: 10px;
      background: rgba(255,255,255,.06); color: #fff; cursor: pointer; display: grid; place-items: center; }
    #bforge .scq-b { width: 32px; font: 800 18px/1 var(--display, system-ui); }
    #bforge .scq-max { padding: 0 10px; font: 800 11px/1 var(--display, system-ui); letter-spacing: .08em; text-transform: uppercase; }
    #bforge .scq-b:disabled, #bforge .scq-max:disabled { opacity: .35; cursor: default; }
    #bforge .scq-b:not(:disabled):hover, #bforge .scq-max:not(:disabled):hover { border-color: var(--rc, #ff7bd0); }
    #bforge .scq-n { min-width: 34px; text-align: center; font: 800 20px/1 var(--display, system-ui); color: #fff; font-variant-numeric: tabular-nums; }
    #bforge .scq.many .scq-n { color: #ffc83a; }
    #bforge .scq-t { grid-column: 1 / -1; font: 600 11.5px/1.3 var(--ui, system-ui); color: #9fb0d8; }
    /* the panel and the hold button: one column (only laid out as one on PC) */
    #scq-col { display: contents; }
    #scq-col > #bforge { flex: none; }
    #scq-toast { position: fixed; left: 50%; bottom: 96px; z-index: 9600; transform: translate(-50%, 12px); max-width: min(92vw, 460px);
      padding: 11px 16px; border-radius: 14px; background: rgba(8,12,28,.96); border: 1px solid rgba(255,200,58,.55); color: #fff;
      font: 700 13.5px/1.35 var(--ui, system-ui); text-align: center; box-shadow: 0 10px 30px rgba(0,0,0,.5);
      opacity: 0; pointer-events: none; transition: opacity .25s, transform .25s; }
    #scq-toast.on { opacity: 1; transform: translate(-50%, 0); }

    /* the collection button, by "Swipe to see them all", and its list */
    #bcraft .bsh .scq-cat { margin-left: auto; flex: none; align-self: center; display: inline-flex; align-items: center; gap: 7px;
      height: 30px; max-width: 46%; padding: 0 11px 0 12px; border-radius: 999px; border: 1px solid rgba(130,170,255,.3);
      background: rgba(255,255,255,.06); color: #fff; font: 700 12px/1 var(--ui, system-ui); cursor: pointer; white-space: nowrap; }
    #bcraft .bsh .scq-cat span { overflow: hidden; text-overflow: ellipsis; }
    #bcraft .bsh .scq-cat::after { content: ""; flex: none; width: 6px; height: 6px; margin-top: -3px; border-right: 2px solid currentColor;
      border-bottom: 2px solid currentColor; transform: rotate(45deg); opacity: .8; }
    #bcraft .bsh .scq-cat:hover { border-color: rgba(160,190,255,.6); background: rgba(255,255,255,.1); }
    #bcraft .bsh .scq-cat.on { border-color: #ff7bd0; background: rgba(255,79,216,.16); }
    #bcraft .bopt.scq-hid, .scq-pk { display: none !important; }
    #scq-catm { position: fixed; z-index: 9700; min-width: 210px; max-width: min(320px, 92vw); padding: 6px; box-sizing: border-box;
      border-radius: 14px; background: rgba(10,14,32,.98); border: 1px solid rgba(130,170,255,.3); box-shadow: 0 12px 34px rgba(0,0,0,.55);
      overflow-y: auto; overscroll-behavior: contain; display: grid; gap: 2px; scrollbar-width: thin; }
    #scq-catm button { display: flex; justify-content: space-between; align-items: center; gap: 14px; padding: 9px 10px; border: 0;
      border-radius: 10px; background: none; color: #dfe8ff; font: 600 13px/1.25 var(--ui, system-ui); text-align: left; cursor: pointer; }
    #scq-catm button:hover, #scq-catm button:focus-visible { background: rgba(255,255,255,.08); outline: none; }
    #scq-catm button.on { background: rgba(255,79,216,.18); color: #fff; }
    #scq-catm em { flex: none; font-style: normal; font-size: 12px; color: #9fb0d8; font-variant-numeric: tabular-nums; }

    /* PC: two columns (the card you're making with its hold button | the cards to pick from), items below */
    /* The craft panel floats on the left and your items flow around it: the tiles beside it stay up
       top, the ones that would sit under it start below it. Tile and panel widths come from sizes(),
       so the panel is exactly some tiles wide and the tiles line up at any window size. */
    @media (min-width: 900px) {
      body.dk #blab.crafting { display: block; --scg: 10px; }
      body.dk #blab.crafting > * { margin-bottom: 12px; }
      body.dk #blab.crafting > #scq-col { float: left; box-sizing: border-box; width: var(--scp, 400px); margin: 0 var(--scg) 12px 0;
        display: flex; flex-direction: column; min-width: 0;
        border-radius: 20px; border: 1px solid rgba(130,170,255,.2); background: rgba(8,12,28,.6); overflow: hidden; }
      body.dk #blab.crafting #scq-col > #bforge { flex-direction: column; align-items: stretch; gap: 14px; padding: 18px 18px 10px;
        border: 0; border-radius: 0; }
      /* the hold button: inside the panel, right under the item − / + row (where FILL ALL was) */
      body.dk #blab.crafting #scq-col > #bdock { position: static; order: 0; margin: 0; padding: 0 18px 18px; background: none; }
      body.dk #blab.crafting #scq-col #bhold { width: 100%; max-width: none; margin: 0; }
      body.dk #blab.crafting #scq-col #bdock .bhint { font-size: 12.5px; margin-bottom: 8px; }
      /* FILL ALL: small, in the panel's top-left corner */
      body.dk #blab.crafting #bforge .fgside { position: static; }
      body.dk #blab.crafting #bforge .fgfill { position: absolute; left: 12px; top: 12px; z-index: 3; width: auto; height: 26px;
        padding: 0 11px; border-radius: 9px; font-size: 10.5px; letter-spacing: .07em; box-shadow: 0 3px 10px rgba(0,0,0,.4); }
      body.dk #blab.crafting > #bcraft { float: right; box-sizing: border-box; width: calc(100% - var(--scp, 400px) - var(--scg));
        display: flex; flex-direction: column; gap: 10px; min-width: 0;
        padding: 14px; border-radius: 20px; border: 1px solid rgba(130,170,255,.2); background: rgba(8,12,28,.45); }
      body.dk #blab.crafting > #btrh { clear: right; }
      /* the card you're making: big, centred, everything for it underneath */
      body.dk #blab.crafting #bforge .fgc { align-self: center; width: 190px; }
      body.dk #blab.crafting #bforge .fgside { width: 100%; }
      body.dk #blab.crafting #bforge .fgn { text-align: center; font-size: 20px; }
      body.dk #blab.crafting #bforge .fgs { text-align: center; }
      /* the cards to pick from: a grid that scrolls, instead of one long sideways row */
      body.dk #blab.crafting #bcraft .bsel { flex: none; }
      body.dk #blab.crafting #bcraft .bsh { flex: none; }
      body.dk #blab.crafting #bcraft .bopts { display: grid; grid-template-columns: repeat(auto-fill, minmax(86px, 1fr)); gap: 10px;
        margin: 0; padding: 2px 6px 4px 2px; overflow-x: hidden; overflow-y: auto; max-height: 440px; flex: 1 1 auto; min-height: 0;
        scroll-snap-type: none; scrollbar-width: thin; scrollbar-color: rgba(160,185,255,.35) transparent; }
      body.dk #blab.crafting #bcraft .bopt { flex: none; width: auto; opacity: .82; transition: opacity .15s, transform .15s; }
      body.dk #blab.crafting #bcraft .bopt:hover { opacity: 1; transform: translateY(-2px); }
      body.dk #blab.crafting #bcraft .bopt.on { opacity: 1; }
      /* your items: more, smaller tiles */
      /* (align-content: normal: the site's "start" would make the tray box itself sit beside the panel) */
      body.dk #blab.crafting > #btray { display: block !important; overflow: visible !important; padding: 2px 0 16px !important;
        align-content: normal !important; contain: none !important;
        margin-right: calc(-1 * var(--scg)); }
      body.dk #blab.crafting > #btray::after { content: ""; display: block; clear: both; }
      body.dk #blab.crafting > #btray > .bt { display: inline-grid; vertical-align: top; box-sizing: border-box;
        width: var(--sct, 124px) !important; margin: 0 var(--scg) var(--scg) 0; }
    }
  `;

  // ---------- start ----------
  function start() {
    document.head.append(css);
    let q = 0;
    const later = () => { if (!q) q = requestAnimationFrame(() => { q = 0; paint(); cats(); }); };
    new MutationObserver(later).observe(document.body, { childList: true, subtree: true, characterData: true });
    let tries = 0;
    const t = setInterval(() => { if (hook() || ++tries > 120) clearInterval(t); }, 500);
    hook();
    later();
  }
  if (document.body) start(); else addEventListener('DOMContentLoaded', start);
})();
