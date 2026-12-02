// Test view for Creator Studio: a "Test view" button in the Studio's top bar shows the draft you
// are working on as it would look on the Drops page (banner, profile picture, series name, the
// card row, and the booster pack tile for pack series), next to the real drops, with the same
// 1-4 per row choice. Click it to see the whole drop: every card, with its copies and price.
// Everything comes from what's in the Studio right now (the same details it sends when you mint).
// Nothing is saved or sent anywhere.
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const url = (u) => (/^(data:image\/|blob:|https?:|\.?\/|[a-z0-9_-]+\/)/i.test(String(u || '')) ? String(u).replace(/"/g, '%22') : '');
  const fmt = (n) => (+n || 0).toLocaleString('en-US');
  const RN = ['Common', 'Rare', 'Epic', 'Legendary', 'Mythic'];
  const RC = ['#9fb0d8', '#3ec8ff', '#b24bff', '#ffc83a', '#ff4fd8'];
  const EYE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
  const CHEV = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>';
  const BACK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg>';

  const css = document.createElement('style');
  css.textContent = `
    #studio .stbar > .sctv-w { display: flex; justify-content: flex-end; min-width: 0; }
    #studio .sctv-b { display: inline-flex; align-items: center; gap: 7px; height: 36px; padding: 0 14px 0 11px; border-radius: 999px; cursor: pointer;
      border: 1px solid rgba(var(--acr, 45,226,168), .55); background: rgba(var(--acr, 45,226,168), .1); color: #eafff6; font: 800 14px/1 var(--ui, system-ui); white-space: nowrap; }
    #studio .sctv-b:hover { background: rgba(var(--acr, 45,226,168), .2); }
    #studio .sctv-b svg, .sctv svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; flex: none; }
    #studio .sctv-b[hidden] { display: none; }
    .sctv { position: absolute; inset: 0; z-index: 30; display: flex; flex-direction: column; background: var(--bg, #060a17); color: #e8eeff; font-family: var(--ui, system-ui); animation: sctv-in .22s ease-out; }
    @keyframes sctv-in { from { opacity: 0; transform: translateY(10px); } }
    .sctv-bar { flex: none; display: flex; align-items: center; gap: 12px; padding: 10px 16px; border-bottom: 1px solid rgba(160,185,255,.16); background: linear-gradient(180deg,#0a1114,#080d10); }
    .sctv-bar .sctv-bk { display: inline-flex; align-items: center; gap: 6px; height: 36px; padding: 0 12px 0 8px; border-radius: 11px; border: 0; background: rgba(255,255,255,.07); color: inherit; font: 800 14px var(--ui, system-ui); cursor: pointer; }
    .sctv-t { flex: 1; min-width: 0; }
    .sctv-t b { display: block; font: 800 17px/1.15 var(--ui, system-ui); }
    .sctv-t small { display: block; margin-top: 2px; color: #8fa2c8; font: 600 12.5px/1.2 var(--ui, system-ui); }
    .sctv-cols { display: flex; gap: 4px; }
    .sctv-cols button { width: 38px; height: 30px; display: flex; align-items: center; justify-content: center; gap: 2px; padding: 0 6px; border-radius: 8px; border: 1px solid rgba(160,185,255,.22); background: rgba(255,255,255,.04); cursor: pointer; }
    .sctv-cols button i { flex: 1; height: 12px; border-radius: 2px; background: #7d8bb0; }
    .sctv-cols button.on { border-color: rgba(var(--acr, 45,226,168), .8); }
    .sctv-cols button.on i { background: rgb(var(--acr, 45,226,168)); }
    .sctv-body { flex: 1; overflow-y: auto; padding: 18px 22px 40px; }
    .sctv-note { margin: 0 0 14px; color: #8fa2c8; font: 600 13.5px/1.4 var(--ui, system-ui); }
    .sctv-note b { color: #ffd166; }
    .scltd-home section.fd.scltd-ghost { opacity: .5; pointer-events: none; filter: saturate(.7); }
    .scltd-home section.fd.scltd-me { position: relative; outline: 2px dashed rgba(var(--acr, 45,226,168), .85); outline-offset: 4px; border-radius: 18px; cursor: pointer; }
    .scltd-tag { position: absolute; z-index: 6; top: 10px; left: 10px; box-shadow: 0 2px 10px rgba(0,0,0,.45); padding: 4px 10px; border-radius: 99px; background: rgb(var(--acr, 45,226,168)); color: #04120e; font: 900 11px/1 var(--ui, system-ui); letter-spacing: .08em; pointer-events: none; }
    .scltd-home { margin-top: 18px; }
    /* the bigger chase card in one-per-row, as on the real page */
    body.dk .scltd-home[data-cols="1"] .htl.pktl .pkchase { width: clamp(120px, 27%, 180px) !important; right: 24px !important; bottom: 22px !important; padding: 5px !important; border-radius: 12px !important; }
    body.dk .scltd-home[data-cols="1"] .htl.pktl .pkchase img { border-radius: 8px !important; }
    /* the whole drop */
    .sctv-hero { position: relative; max-width: 1100px; margin: 0 auto 22px; border-radius: 20px; overflow: hidden; background: #0d1530; border: 1px solid rgba(160,185,255,.18); }
    .sctv-hero > img { display: block; width: 100%; aspect-ratio: 3/1; object-fit: cover; }
    .sctv-hero .sctv-nob { aspect-ratio: 3/1; background: linear-gradient(135deg,#1b2a5a,#0b1230); }
    .sctv-hi { display: flex; align-items: flex-end; gap: 16px; padding: 0 22px 18px; margin-top: -46px; position: relative; }
    .sctv-pf { width: 96px; height: 96px; flex: none; border-radius: 50%; overflow: hidden; border: 4px solid #0d1530; background: #1b2a5a; display: grid; place-items: center; font: 900 34px var(--ui, system-ui); }
    .sctv-pf img { width: 100%; height: 100%; object-fit: cover; }
    .sctv-hn { flex: 1; min-width: 0; padding-bottom: 4px; }
    .sctv-hn b { display: block; font: 900 26px/1.1 var(--ui, system-ui); }
    .sctv-hn small { display: block; margin-top: 4px; color: #9fb0d8; font: 700 14px/1.3 var(--ui, system-ui); }
    .sctv-chip { flex: none; margin-bottom: 6px; padding: 6px 12px; border-radius: 99px; background: rgba(255,62,92,.16); border: 1px solid rgba(255,62,92,.6); color: #ffb3c0; font: 900 12px/1 var(--ui, system-ui); letter-spacing: .1em; }
    .sctv-sec { max-width: 1100px; margin: 0 auto; }
    .sctv-sec h3 { margin: 22px 0 12px; font: 800 19px/1.2 var(--ui, system-ui); }
    .sctv-sec h3 small { margin-left: 8px; color: #8fa2c8; font: 700 13px var(--ui, system-ui); }
    .sctv .pggrid { display: grid !important; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)) !important; gap: 14px !important; }
    .sctv .pggrid .pg { width: auto !important; }
    .sctv-pk { display: flex; align-items: center; gap: 24px; padding: 18px; border-radius: 18px; background: linear-gradient(135deg, color-mix(in srgb, var(--c1, #ff6a2b) 25%, #0d1530), color-mix(in srgb, var(--c2, #7b2bff) 25%, #0d1530)); border: 1px solid rgba(255,255,255,.12); }
    .sctv-pkart { position: relative; flex: none; width: 260px; height: 190px; }
    .sctv-pkart .pkbx { position: absolute !important; left: 0 !important; top: 10px !important; width: 140px !important; --pkfs: 7px !important; }
    .sctv-pkart .pkpack { position: absolute !important; left: 150px !important; top: 0 !important; width: 104px !important; font-size: 10.4px !important; transform: rotate(6deg); }
    .sctv-pki b { display: block; font: 900 22px/1.2 var(--ui, system-ui); }
    .sctv-pki small { display: block; margin-top: 6px; color: #c9d4f0; font: 700 14px/1.4 var(--ui, system-ui); }
    .sctv-lb { position: absolute; inset: 0; z-index: 5; display: grid; place-items: center; padding: 20px; background: rgba(3,5,14,.78); backdrop-filter: blur(6px); }
    .sctv-lbc { display: grid; justify-items: center; gap: 10px; text-align: center; }
    .sctv-lbc img { width: min(320px, 70vw); aspect-ratio: 2/3; object-fit: cover; border-radius: 16px; box-shadow: 0 0 0 3px var(--g), 0 0 40px color-mix(in srgb, var(--g) 55%, transparent); }
    .sctv-lbc b { font: 900 22px/1.2 var(--ui, system-ui); }
    .sctv-lbc small { color: #c9d4f0; font: 700 14px/1.4 var(--ui, system-ui); }
    .sctv-lbc em { font-style: normal; color: var(--g); font-weight: 900; }
  `;
  (document.head || document.documentElement).append(css);

  // ---------- the draft, as the Studio has it now ----------
  function frameWin() {
    const f = document.getElementById('studiof');
    try { return f && f.contentWindow && f.contentWindow.__S ? f.contentWindow : null; } catch (e) { return null; }
  }
  function draft() {
    const w = frameWin();
    if (!w) return null;
    const S = w.__S, st = w.__st || {}, d = w.document;
    const val = (id) => ((d.getElementById(id) || {}).value || '').trim();
    const pic = (id, box) => {
      try {
        const b = d.getElementById(box), c = d.getElementById(id);
        return b && b.classList.contains('has') && c && c.width ? c.toDataURL('image/jpeg', .88) : '';
      } catch (e) { return ''; }
    };
    let pack = null;
    try { pack = w.pkPayload ? w.pkPayload() : null; } catch (e) {}
    const R = st.R || [];
    const cards = (S.slots || []).map((q, i) => {
      const r0 = R[(q.r || 1) - 1] || {};
      let open = false, copies = null;
      try { open = !!st.isOpen(r0); } catch (e) {}
      try { copies = open ? null : st.cpOf(q); } catch (e) { copies = q.cp || r0.cp || 1; }
      return {
        i, name: q.name || `Card ${i + 1}`, src: url(q.art), rar: Math.max(0, Math.min(4, (q.r || 1) - 1)),
        open, copies, price: q.price != null ? q.price : r0.price, craft: (S.grind || S.hyb) ? r0.it : 0,
      };
    });
    let item = '';
    try { item = st.itn ? st.itn() : ''; } catch (e) {}
    return {
      col: val('cname') || 'My Collection', handle: val('chandle'), ser: val('sname') || 'Series 01',
      ban: url(S.sban) || url(S.banner) || pic('bcv', 'bv'), pfp: url(S.pfp) || pic('pfc', 'pfv'),
      grind: !!S.grind, hyb: !!S.hyb, days: +S.dl || 0, item, itemImg: url(S.itemImg),
      pack: pack && (pack.art || pack.box) ? pack : null,
      cards: cards.filter((c) => c.src), missing: cards.filter((c) => !c.src).length,
    };
  }
  const left = (c) => (c.open ? Infinity : c.copies || 0);
  function chaseOf(cards) {
    let ch = null;
    for (const c of cards) if (!ch || c.rar > ch.rar || (c.rar === ch.rar && left(c) < left(ch))) ch = c;
    return ch && ch.rar >= 1 ? ch : null;
  }
  function coin() {
    const el = $('#coinchip [style*="--im"]');
    const u = el && (el.style.getPropertyValue('--im').match(/url\(\s*['"]?([^'")]+)/) || [])[1];
    return u ? `<span class="tkim mini" style="--im:url(${url(u)})"><span class="tkfl"><i class="tkpic"></i></span></span>` : '';
  }

  // ---------- the Drops page copy ----------
  // The page's layout rules for its Drops list (1-4 per row) are copied for the test list.
  let copied = false;
  function copyLayout() {
    if (copied) return;
    copied = true;
    const out = [];
    const walk = (rules, wrap) => {
      for (const r of rules) {
        if (r.cssRules && (r.media || r.conditionText)) {
          const inner = [];
          walk(r.cssRules, inner);
          if (inner.length) out.push(`@media ${r.media ? r.media.mediaText : r.conditionText} { ${inner.join('\n')} }`);
        } else if (r.selectorText && r.selectorText.includes('#strhome')) {
          (wrap || out).push(r.cssText.replace(/#strhome/g, '.scltd-home'));
        }
      }
    };
    for (const sh of document.styleSheets) {
      let rules = null;
      try { rules = sh.cssRules; } catch (e) {}
      if (rules) try { walk(rules); } catch (e) {}
    }
    const st = document.createElement('style');
    st.id = 'sctv-layout';
    st.textContent = out.join('\n');
    document.head.append(st);
  }

  function rowTile(c, d) {
    const tag = d.pack ? '<span class="htb pkib">IN PACKS</span>' : `<span class="htb">${c.open ? 'UNLIMITED' : `${fmt(c.copies)} LEFT`}</span>`;
    return `<button class="htl live" type="button" data-sctv="drop" style="--g:${RC[c.rar]}" aria-label="${esc(c.name)}"><span class="ha"><img alt="" src="${c.src}">${tag}</span><span class="htn">${esc(c.name)}</span><span class="htp">${RN[c.rar]}</span></button>`;
  }
  function packTile(d) {
    if (!window.scPackTile || !window.SCPacks) return '';
    try {
      const b = {
        pack: d.pack, name: d.ser, col: d.col, ban: d.ban,
        cards: d.cards.map((c) => ({ src: c.src, rar: c.rar, of: c.open ? 99999 : c.copies, sold: 0, open: c.open, name: c.name })),
      };
      return window.scPackTile({ id: 'scltd' }, b, true, { n: d.col })
        .replace(/ data-open="[^"]*"/g, ' data-sctv="drop"').replace(/ data-col="[^"]*"/g, '');
    } catch (e) { return ''; }
  }
  function mockSection(d) {
    const ch = d.pack ? chaseOf(d.cards) : null;
    const pt = d.pack ? packTile(d) : '';
    const total = d.cards.reduce((a, c) => a + (c.open ? 0 : c.copies || 0), 0);
    const sub = d.pack ? `${esc(d.ser)} • Booster packs` : `${esc(d.ser)} • ${d.cards.some((c) => c.open) ? 'Unlimited' : `${fmt(total)} left`}`;
    const chip = `<span class="hst live">Live${d.days ? ` <em>${d.days}D 00:00:00</em>` : ''}</span>`;
    const pf = d.pfp ? `<span class="fdpf"><img alt="" src="${d.pfp}"></span>` : '';
    const ban = `<div class="fdban" role="button" tabindex="0" data-sctv="drop" aria-label="Open ${esc(d.col)}">${d.ban ? `<img alt="" src="${d.ban}">` : '<img alt="" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=">'}${pf}<span class="fdbs">${sub}</span>${chip}</div>`;
    const tiles = d.cards.filter((c) => c !== ch).map((c) => rowTile(c, d)).join('');
    const style = d.pack ? ` style="--c1:${esc(d.pack.c1 || '#ff6a2b')};--c2:${esc(d.pack.c2 || '#7b2bff')}"` : ' style="--sa:#2de2a8"';
    return `<section${style} class="${d.pack ? 'pkfd2 ' : ''}fd scltd-me"><span class="scltd-tag">YOUR DRAFT</span>${ban}<div class="hrow">${pt}${tiles}` +
      `<button class="htl more" type="button" data-sctv="drop" aria-label="Open ${esc(d.col)}"><span class="hmore">${CHEV}</span><span class="htn">See all</span></button></div></section>`;
  }
  function ghosts() {
    return [...document.querySelectorAll('#strhome > section.fd')].slice(0, 7).map((s) => {
      const c = s.cloneNode(true);
      c.classList.add('scltd-ghost');
      c.removeAttribute('id');
      c.querySelectorAll('[id]').forEach((x) => x.removeAttribute('id'));
      c.querySelectorAll('.scl-hide, .fdhide').forEach((x) => x.remove());
      c.querySelectorAll('[data-open]').forEach((x) => x.removeAttribute('data-open'));
      return c.outerHTML;
    }).join('');
  }

  // ---------- the whole drop ----------
  function shopTile(c, d) {
    const n = left(c), tone = c.open ? 'ok' : n <= 2 ? 'hot' : n <= 5 ? 'warn' : 'ok';
    const badge = d.pack ? 'IN PACKS' : c.open ? 'UNLIMITED' : `${fmt(n)} LEFT`;
    let price;
    if (d.pack) price = '';
    else if (d.grind) price = `<span class="pgpr lvcr">${d.itemImg ? `<img class="lvit" alt="" src="${d.itemImg}">` : ''}${fmt(c.craft)}</span>`;
    else price = `<span class="pgpr"><span class="shc">${coin()}</span>${fmt(c.price)}</span>`;
    return `<button class="pg nb ${tone}" type="button" data-sctv-card="${c.i}" style="--g:${RC[c.rar]};--sw:255,255,255" aria-label="${esc(c.name)}"><span class="pgart"><img class="pgi" alt="" src="${c.src}"><i class="pgsh"></i>${d.grind ? '<span class="lvgo">GRIND ONLY</span>' : ''}<span class="pgb">${badge}</span>${price}</span></button>`;
  }
  function dropView(d) {
    const pk = d.pack;
    let packHtml = '';
    if (pk && window.SCPacks) {
      try {
        const dz = { name: pk.name || d.ser, sub: d.col, art: pk.art, box: pk.box || d.ban || pk.art, c1: pk.c1, c2: pk.c2 };
        packHtml = `<div class="sctv-sec"><h3>Booster packs</h3><div class="sctv-pk" style="--c1:${esc(pk.c1 || '#ff6a2b')};--c2:${esc(pk.c2 || '#7b2bff')}"><div class="sctv-pkart">${SCPacks.box(dz)}${SCPacks.pack(dz)}</div>` +
          `<div class="sctv-pki"><b>${esc(dz.name)}</b><small>${pk.size || 5} cards in every pack</small><small>${pk.price != null ? `${fmt(Math.max(450, pk.price))} coins a pack` : 'Price set when you mint'}</small></div></div></div>`;
      } catch (e) {}
    }
    const sorted = d.cards.slice().sort((a, b) => b.rar - a.rar || a.i - b.i);
    const total = d.cards.reduce((a, c) => a + (c.open ? 0 : c.copies || 0), 0);
    const how = d.grind ? `Grind only: fans craft them with ${esc(d.item || 'your item')}` : d.hyb ? `For sale, or crafted with ${esc(d.item || 'your item')}` : 'For sale';
    return `<div class="sctv-hero">${d.ban ? `<img alt="" src="${d.ban}">` : '<div class="sctv-nob"></div>'}<div class="sctv-hi"><span class="sctv-pf">${d.pfp ? `<img alt="" src="${d.pfp}">` : esc((d.col[0] || '?').toUpperCase())}</span>` +
      `<span class="sctv-hn"><b>${esc(d.col)}</b><small>${esc(d.ser)} • ${d.cards.length} card design${d.cards.length === 1 ? '' : 's'}${total ? ` • ${fmt(total)} copies` : ''} • ${how}${d.days ? ` • ends in ${d.days} day${d.days === 1 ? '' : 's'}` : ''}</small></span><span class="sctv-chip">LIVE</span></div></div>` +
      packHtml +
      `<div class="sctv-sec"><h3>${esc(d.ser)}<small>${d.cards.length} cards</small></h3>` +
      (d.cards.length ? `<div class="pggrid">${sorted.map((c) => shopTile(c, d)).join('')}</div>` : '<p class="sctv-note">No cards with a picture yet.</p>') + '</div>';
  }
  function lightbox(c, d) {
    const lb = document.createElement('div');
    lb.className = 'sctv-lb';
    const cost = d.pack ? 'Found in booster packs' : d.grind ? `Craft for ${fmt(c.craft)} ${esc(d.item || 'items')}` : `${fmt(c.price)} coins${d.hyb ? ` or ${fmt(c.craft)} ${esc(d.item || 'items')}` : ''}`;
    lb.innerHTML = `<div class="sctv-lbc" style="--g:${RC[c.rar]}"><img alt="" src="${c.src}"><b>${esc(c.name)}</b><small><em>${RN[c.rar]}</em> • ${c.open ? 'Unlimited copies' : `${fmt(c.copies)} cop${c.copies === 1 ? 'y' : 'ies'}`} • ${cost}</small></div>`;
    lb.addEventListener('click', () => lb.remove());
    box.append(lb);
  }

  // ---------- the window ----------
  let box = null, mode = 'feed', cur = null;
  function cols() {
    try { const v = localStorage.getItem('sctv_cols'); if (/^[1-4]$/.test(v || '')) return v; } catch (e) {}
    return document.getElementById('strhome')?.getAttribute('data-cols') || '3';
  }
  // The real Drops list's width (it shares the page with side panels), so the test list matches it.
  function homeWidth() {
    const h = document.getElementById('strhome');
    const w = h ? Math.round(h.getBoundingClientRect().width) : 0;
    try {
      if (w > 240) localStorage.setItem('sctv_w', String(w));
      else return +localStorage.getItem('sctv_w') || 0;
    } catch (e) {}
    return w > 240 ? w : 0;
  }
  function paint() {
    const d = cur;
    const body = box.querySelector('.sctv-body');
    const t = box.querySelector('.sctv-t');
    box.querySelector('.sctv-cols').hidden = mode !== 'feed';
    box.querySelector('.sctv-bk span').textContent = mode === 'feed' ? 'Studio' : 'Drops';
    if (mode === 'feed') {
      t.innerHTML = '<b>Test view: Drops</b><small>How your draft will look to fans. Only you can see this. Click it to see the whole drop.</small>';
      const c = cols(), hw = homeWidth();
      box.querySelectorAll('.sctv-cols button').forEach((b) => b.classList.toggle('on', b.dataset.c === c));
      body.innerHTML = (d.missing ? `<p class="sctv-note"><b>${d.missing} card${d.missing === 1 ? ' has' : 's have'} no picture yet</b> and ${d.missing === 1 ? 'is' : 'are'} left out.</p>` : '') +
        `<div class="scltd-home" data-cols="${c}"${hw ? ` style="max-width:${hw}px;margin-left:auto;margin-right:auto"` : ''}>${mockSection(d)}${ghosts()}</div>`;
    } else {
      t.innerHTML = `<b>Test view: ${esc(d.col)}</b><small>The whole drop, as fans will see it. Click a card to look closer.</small>`;
      body.innerHTML = dropView(d);
    }
    body.scrollTop = 0;
  }
  function close() { if (box) { box.remove(); box = null; } }
  function open() {
    const d = draft();
    if (!d) return;
    copyLayout();
    cur = d;
    mode = 'feed';
    close();
    box = document.createElement('div');
    box.className = 'sctv';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', 'Test view');
    box.innerHTML = `<div class="sctv-bar"><button type="button" class="sctv-bk">${BACK}<span>Studio</span></button><div class="sctv-t"></div>` +
      `<div class="sctv-cols" role="group" aria-label="Shops per row">${[1, 2, 3, 4].map((n) => `<button type="button" data-c="${n}" aria-label="${n} per row">${'<i></i>'.repeat(n)}</button>`).join('')}</div></div><div class="sctv-body"></div>`;
    ($('#studio') || document.body).append(box);
    box.addEventListener('click', (e) => {
      e.stopPropagation(); // keep the site's own drop and card clicks out of it
      const t = e.target;
      if (t.closest('.sctv-bk')) { if (mode === 'drop') { mode = 'feed'; paint(); } else close(); return; }
      const cb = t.closest('.sctv-cols button');
      if (cb) { try { localStorage.setItem('sctv_cols', cb.dataset.c); } catch (x) {} paint(); return; }
      if (mode === 'feed' && t.closest('.scltd-me')) { e.preventDefault(); mode = 'drop'; paint(); return; }
      const card = t.closest('[data-sctv-card]');
      if (card) { const c = cur.cards.find((x) => String(x.i) === card.dataset.sctvCard); if (c) lightbox(c, cur); }
    });
    document.addEventListener('keydown', onKey, true);
    paint();
    box.querySelector('.sctv-bk').focus();
  }
  function onKey(e) {
    if (!box || !box.isConnected) { document.removeEventListener('keydown', onKey, true); return; }
    if (e.key === 'Escape') {
      e.stopPropagation(); e.preventDefault();
      const lb = box.querySelector('.sctv-lb');
      if (lb) lb.remove(); else if (mode === 'drop') { mode = 'feed'; paint(); } else close();
    } else if (e.key === 'Enter' && mode === 'feed' && e.target.closest && e.target.closest('.scltd-me')) { mode = 'drop'; paint(); }
  }

  // ---------- the button in the Studio's top bar ----------
  function mark() {
    const bar = $('#studio .stbar');
    if (!bar) return;
    let w = bar.querySelector('.sctv-w');
    if (!w) {
      w = bar.children[2] || bar.appendChild(document.createElement('span'));
      w.classList.add('sctv-w');
    }
    let b = w.querySelector('.sctv-b');
    if (!b) {
      b = document.createElement('button');
      b.type = 'button';
      b.className = 'sctv-b';
      b.title = 'See your draft as it will look on the Drops page';
      b.innerHTML = `${EYE}<span>Test view</span>`;
      b.addEventListener('click', (e) => { e.stopPropagation(); open(); });
      w.append(b);
    }
    const on = !$('#studio').hidden && !!frameWin();
    if (b.hidden === on) b.hidden = !on;
    if (!on && box && $('#studio').hidden) close();
  }
  function start() {
    const st = $('#studio');
    if (!st) return setTimeout(start, 1000);
    new MutationObserver(mark).observe(st, { attributes: true, attributeFilter: ['hidden'], childList: true });
    setInterval(() => { if (!st.hidden) mark(); }, 1500); // the Studio's page loads a moment after it opens
    mark();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
