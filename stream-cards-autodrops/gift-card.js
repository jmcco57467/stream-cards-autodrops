// Gift a card straight from a shop: the present in the top right corner of a card's window buys
// one (with coins, or crafted with the creator's items, whichever you have enough of) and sends
// it to a friend. Pick the friend (with a search bar), confirm, and it goes to their wallet.
// Uses the site's own buy, craft and gift (the same ones its Buy button and Wallet gifts use).
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fmt = (n) => (+n || 0).toLocaleString('en-US');
  const GIFT = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="8" width="18" height="4.5" rx="1"/><path d="M5 12.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7.5M12 8v13"/><path d="M12 8c-1.5-3.8-6-4.2-6-1.7C6 8 9.5 8 12 8Zm0 0c1.5-3.8 6-4.2 6-1.7C18 8 14.5 8 12 8Z"/></svg>';

  const css = document.createElement('style');
  css.textContent = `
    #shmod .shsheet.scgf-has .shtop { padding-right: 48px; }
    #shmod .scgf-b { position: absolute; top: 16px; right: 16px; z-index: 2; width: 42px; height: 42px; display: grid; place-items: center; padding: 0; border-radius: 13px; cursor: pointer; color: #ffd166; border: 1px solid rgba(255,209,102,.6); background: rgba(255,209,102,.12); transition: background .15s, transform .15s; }
    #shmod .scgf-b[hidden] { display: none; }
    #shmod .scgf-b:hover { background: rgba(255,209,102,.24); }
    #shmod .scgf-b:active { transform: scale(.94); }
    #shmod .scgf-b svg, .scgf svg { width: 22px; height: 22px; fill: none; stroke: currentColor; stroke-width: 1.9; stroke-linecap: round; stroke-linejoin: round; }
    #shmod .scgf-b.off { color: #8a97b8; border-color: rgba(160,185,255,.25); background: rgba(255,255,255,.04); cursor: not-allowed; }
    #shmod .scgf-tip { position: absolute; top: 64px; right: 12px; z-index: 3; max-width: 230px; padding: 8px 11px; border-radius: 11px; font: 600 13px/1.3 var(--ui, system-ui); color: #e8eeff; background: #1d2b55; border: 1px solid rgba(160,185,255,.4); box-shadow: 0 8px 24px rgba(0,0,0,.4); }
    .scgf { position: fixed; inset: 0; z-index: 9000; display: grid; place-items: center; padding: 16px; background: rgba(4,8,20,.72); backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px); font-family: var(--ui, system-ui); color: #e8eeff; }
    .scgf-p { width: min(100%, 420px); max-height: min(640px, calc(100vh - 32px)); display: flex; flex-direction: column; gap: 12px; padding: 18px; border-radius: 22px; border: 1px solid rgba(160,185,255,.35); background: linear-gradient(170deg,#16244a,#0c1430); box-shadow: 0 20px 60px rgba(0,0,0,.5); animation: scgf-in .22s cubic-bezier(.16,.9,.22,1); }
    @keyframes scgf-in { from { transform: translateY(18px); opacity: 0; } }
    .scgf-h { display: flex; align-items: center; gap: 10px; }
    .scgf-h b { flex: 1; font: 800 19px/1.2 var(--ui, system-ui); }
    .scgf-h svg { color: #ffd166; flex: none; }
    .scgf-x { width: 34px; height: 34px; flex: none; border-radius: 50%; border: 1px solid rgba(160,185,255,.3); background: rgba(255,255,255,.06); color: inherit; font-size: 20px; line-height: 1; cursor: pointer; }
    .scgf-q { width: 100%; box-sizing: border-box; padding: 11px 14px; border-radius: 13px; border: 1px solid rgba(160,185,255,.35); background: rgba(0,0,0,.25); color: inherit; font: 600 15px var(--ui, system-ui); outline: none; }
    .scgf-q:focus { border-color: rgba(127,227,255,.9); }
    .scgf-l { flex: 1; min-height: 120px; overflow-y: auto; display: grid; align-content: start; gap: 6px; margin: 0 -4px; padding: 0 4px; }
    .scgf-f { display: flex; align-items: center; gap: 11px; width: 100%; padding: 8px 10px; border-radius: 13px; border: 1px solid transparent; background: rgba(255,255,255,.04); color: inherit; font: inherit; text-align: left; cursor: pointer; }
    .scgf-f:hover, .scgf-f:focus-visible { border-color: rgba(127,227,255,.6); background: rgba(127,227,255,.1); outline: none; }
    .scgf-av { width: 38px; height: 38px; flex: none; border-radius: 50%; display: grid; place-items: center; overflow: hidden; background: #2a3a6c; font-weight: 800; }
    .scgf-av img { width: 100%; height: 100%; object-fit: cover; }
    .scgf-f span:last-child { display: grid; min-width: 0; }
    .scgf-f b, .scgf-f small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .scgf-f small { color: #9fb0d8; font-size: 12.5px; }
    .scgf-none { padding: 18px 6px; text-align: center; color: #9fb0d8; font-size: 14px; }
    .scgf-c { display: grid; justify-items: center; gap: 12px; text-align: center; }
    .scgf-c img.scgf-card { position: static; display: block; height: auto; width: 110px; aspect-ratio: 2/3; object-fit: cover; border-radius: 10px; box-shadow: 0 0 22px color-mix(in srgb, var(--g, #7fe3ff) 60%, transparent); }
    .scgf-c p { margin: 0; font-size: 16px; line-height: 1.45; }
    .scgf-c small { color: #9fb0d8; font-size: 13px; }
    .scgf-pay { display: flex; gap: 6px; justify-content: center; flex-wrap: wrap; }
    .scgf-pay button { display: inline-flex; align-items: center; gap: 6px; padding: 7px 12px; border-radius: 99px; border: 1px solid rgba(160,185,255,.3); background: rgba(255,255,255,.05); color: inherit; font: 700 13px var(--ui, system-ui); cursor: pointer; }
    .scgf-pay button.on { border-color: rgba(255,209,102,.8); background: rgba(255,209,102,.16); color: #ffe6a6; }
    .scgf-ic { width: 18px; height: 18px; object-fit: contain; vertical-align: -4px; }
    .scgf-btns { display: flex; gap: 10px; }
    .scgf-btns button { flex: 1; height: auto; min-height: 0; display: block; position: static; text-align: center; line-height: 1.2; padding: 12px; border-radius: 14px; font: 800 15px var(--ui, system-ui); cursor: pointer; border: 1px solid rgba(160,185,255,.35); background: rgba(255,255,255,.06); color: inherit; }
    .scgf-btns .scgf-go { border: 0; color: #2a1a00; background: linear-gradient(180deg,#ffd77a,#ffb02e); }
    .scgf-btns button:disabled { opacity: .6; cursor: default; }
    .scgf-err { color: #ff9a9a; font-size: 13.5px; }
  `;
  (document.head || document.documentElement).append(css);

  // ---------- which card is open ----------
  // The card window doesn't say which card it is, so remember the card that was clicked to open it.
  let picked = '';
  document.addEventListener('click', (e) => {
    const t = e.target;
    if (!t || !t.closest) return;
    const el = t.closest('.pg[data-k],[data-pvk],[data-howk]');
    if (el) { picked = el.dataset.k || el.dataset.pvk || el.dataset.howk || ''; soon(); }
    else if (t.closest('.shi')) { picked = ''; soon(); }
  }, true);

  const api = () => window.SCAPI;
  const L = () => window.SCL;
  function lookup(test) {
    const out = [];
    for (const sr of (L() && L().cat) || []) for (const x of sr.cards || []) if (test(x)) out.push({ sr, x });
    return out;
  }
  // The open card, from the site's card list. Falls back to its name when it was opened some other way.
  function current() {
    const nm = ($('#shnm')?.textContent || '').trim();
    if (!nm) return null;
    const id = /^c\d+$/.test(picked) ? picked.slice(1) : '';
    const byId = id ? lookup((x) => String(x.id) === id) : [];
    if (byId[0] && byId[0].x.name === nm) return byId[0];
    const live = lookup((x) => x.name === nm);
    return live.length === 1 ? live[0] : null;
  }
  const balance = () => {
    const t = $('#coins')?.textContent;
    const n = t ? parseInt(t.replace(/,/g, ''), 10) : NaN;
    return Number.isFinite(n) ? n : (L()?.me?.coins || 0);
  };
  const haveItems = (it) => {
    let q = 0;
    for (const x of L()?.me?.items || []) if (it && x.id === it.id) q = x.qty || 0;
    return q;
  };
  // The site's coin picture, from the coin count at the top.
  function coinImg() {
    const el = $('#coinchip [style*="--im"]');
    const u = el && (el.style.getPropertyValue('--im').match(/url\(\s*['"]?([^'")]+)/) || [])[1];
    try { return u ? new URL(u, document.baseURI).href : ''; } catch (e) { return ''; }
  }
  // The ways this card can be paid for, each with whether you have enough.
  function ways(c) {
    const { sr, x } = c;
    const out = [];
    const grind = !!(sr.grind_only || x.craft_only);
    if (!grind && window.scSalesOpen && x.price > 0) {
      const b = balance();
      out.push({ kind: 'coins', cost: x.price, ok: b >= x.price, short: x.price - b, name: x.price === 1 ? 'coin' : 'coins', img: coinImg() });
    }
    if (x.craft > 0 && sr.item) {
      const h = haveItems(sr.item);
      out.push({ kind: 'craft', cost: x.craft, ok: h >= x.craft, short: x.craft - h, name: sr.item.name || 'items', img: sr.item.img || '' });
    }
    return out;
  }
  const payText = (w) => `${fmt(w.cost)} ${w.name}`;
  const payHtml = (w) => (w.img ? `<img class="scgf-ic" alt="" src="${esc(w.img)}"> ` : '') + esc(payText(w));

  // ---------- the present in the card window ----------
  let tipT = 0;
  function mark() {
    const m = $('#shmod');
    const sheet = m && m.querySelector('.shsheet');
    if (!sheet) return;
    let b = sheet.querySelector(':scope > .scgf-b');
    const buy = $('#shbuy');
    const c = !m.hidden && api() && L() && !(buy && buy.classList.contains('gone')) ? current() : null;
    const w = c ? ways(c) : [];
    if (!w.length) {
      if (b && !b.hidden) b.hidden = true;
      sheet.classList.remove('scgf-has');
      return;
    }
    if (!b) {
      b = document.createElement('button');
      b.type = 'button';
      b.className = 'scgf-b';
      b.innerHTML = GIFT;
      sheet.append(b);
    }
    if (b.hidden) b.hidden = false;
    sheet.classList.add('scgf-has');
    const ok = w.some((v) => v.ok);
    b.classList.toggle('off', !ok);
    const lab = ok ? 'Gift this card to a friend' : 'Not enough to gift this card';
    if (b.title !== lab) { b.title = lab; b.setAttribute('aria-label', lab); }
  }
  function tip(sheet, text) {
    let t = sheet.querySelector(':scope > .scgf-tip');
    if (!t) { t = document.createElement('div'); t.className = 'scgf-tip'; sheet.append(t); }
    t.textContent = text;
    clearTimeout(tipT);
    tipT = setTimeout(() => t.remove(), 2600);
  }
  let queued = false;
  function soon() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; mark(); });
  }

  // ---------- the gift window: pick a friend, then confirm ----------
  let box = null;
  // After a gift the card window is out of date (one fewer left), so it closes too.
  function close() {
    if (!box || box.dataset.busy) return;
    const sent = box.dataset.sent;
    box.remove(); box = null;
    if (sent) $('#shx')?.click();
  }
  function friends() {
    return (L()?.me?.friends || []).map((f) => ({
      wid: String(f.wallet_id || '').toLowerCase(),
      name: f.wallet_id || f.login || '',
      tw: f.login || '',
      av: f.avatar || '',
    })).filter((f) => f.wid).sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
  }
  const avatar = (f) => {
    let u = '';
    try { u = f.av ? new URL(f.av, document.baseURI).href : ''; } catch (e) {}
    return `<span class="scgf-av">${/^https?:/.test(u) ? `<img alt="" src="${esc(u)}">` : esc((f.name[0] || '?').toUpperCase())}</span>`;
  };

  function open() {
    const c = current();
    if (!c) return;
    const w = ways(c).filter((v) => v.ok);
    if (!w.length) return;
    const Lx = L();
    if (Lx.needWid && !Lx.needWid()) return; // no username yet: the site asks for one first
    close();
    box = document.createElement('div');
    box.className = 'scgf';
    box.innerHTML = '<div class="scgf-p" role="dialog" aria-modal="true" aria-label="Gift this card"></div>';
    document.body.append(box);
    const g = ($('#shmod .shsheet')?.style.getPropertyValue('--g') || '').trim();
    const st = { c, w, pay: w[0], to: null, img: $('#shimg')?.src || c.x.art || '', g: /^#[0-9a-f]{3,8}$/i.test(g) ? g : '' };
    box.addEventListener('click', (e) => {
      if (e.target === box) return close();
      const t = e.target.closest('button');
      if (!t) return;
      if (t.matches('.scgf-x, [data-a="done"]')) close();
      else if (t.dataset.f != null) { st.to = friends().find((f) => f.wid === t.dataset.f) || null; if (st.to) confirmStep(st); }
      else if (t.dataset.a === 'back') pickStep(st);
      else if (t.dataset.pay != null) { st.pay = st.w[+t.dataset.pay]; confirmStep(st); }
      else if (t.dataset.a === 'send') send(st);
    });
    box.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } });
    pickStep(st);
  }

  function head(text) {
    return `<div class="scgf-h">${GIFT}<b>${text}</b><button type="button" class="scgf-x" aria-label="Close">&times;</button></div>`;
  }
  function pickStep(st) {
    const p = box.querySelector('.scgf-p');
    p.innerHTML = head(`Gift ${esc(st.c.x.name)} to…`) +
      '<input class="scgf-q" type="search" placeholder="Search friends" autocomplete="off" spellcheck="false" aria-label="Search friends"><div class="scgf-l"></div>';
    const q = p.querySelector('.scgf-q');
    const list = p.querySelector('.scgf-l');
    const paint = () => {
      const all = friends();
      const s = q.value.trim().replace(/^@/, '').toLowerCase();
      const hits = s ? all.filter((f) => f.name.toLowerCase().includes(s) || f.wid.includes(s) || f.tw.toLowerCase().includes(s)) : all;
      list.innerHTML = hits.length
        ? hits.map((f) => `<button type="button" class="scgf-f" data-f="${esc(f.wid)}">${avatar(f)}<span><b>${esc(f.name)}</b><small>@${esc(f.wid)}</small></span></button>`).join('')
        : `<div class="scgf-none">${all.length ? 'No friends match that.' : 'No friends yet. Friends are people you follow who follow you back.'}</div>`;
    };
    q.addEventListener('input', paint);
    q.addEventListener('keydown', (e) => { if (e.key === 'Enter') list.querySelector('.scgf-f')?.click(); });
    paint();
    setTimeout(() => q.focus(), 40);
  }
  function confirmStep(st, err) {
    const p = box.querySelector('.scgf-p');
    const choose = st.w.length > 1
      ? `<div class="scgf-pay" role="group" aria-label="Pay with">${st.w.map((v, i) => `<button type="button" data-pay="${i}" class="${v === st.pay ? 'on' : ''}">${payHtml(v)}</button>`).join('')}</div>` : '';
    p.innerHTML = head('Send a gift') +
      `<div class="scgf-c"${st.g ? ` style="--g:${st.g}"` : ''}>${st.img ? `<img class="scgf-card" alt="" src="${esc(st.img)}">` : ''}` +
      `<p>Are you sure you would like to gift <b>${esc(st.c.x.name)}</b> to <b>@${esc(st.to.wid)}</b> for <b>${payHtml(st.pay)}</b>?</p>${choose}` +
      `<small>${st.pay.kind === 'coins' ? 'You buy one' : 'You craft one'} and it goes straight to their wallet. Gifts can’t be undone.</small>` +
      (err ? `<div class="scgf-err">${esc(err)}</div>` : '') + '</div>' +
      '<div class="scgf-btns"><button type="button" data-a="back">Back</button><button type="button" class="scgf-go" data-a="send">Send gift</button></div>';
    p.querySelector('[data-a="send"]').focus();
  }
  function doneStep(st, text, ok) {
    const p = box.querySelector('.scgf-p');
    p.innerHTML = head(ok ? 'Gift sent!' : 'Gift not sent') +
      `<div class="scgf-c"${st.g ? ` style="--g:${st.g}"` : ''}>${ok && st.img ? `<img class="scgf-card" alt="" src="${esc(st.img)}">` : ''}<p>${text}</p></div>` +
      '<div class="scgf-btns"><button type="button" class="scgf-go" data-a="done">Done</button></div>';
    p.querySelector('[data-a="done"]').focus();
  }

  async function send(st) {
    if (box.dataset.busy) return;
    const A = api(), Lx = L();
    const id = st.c.x.id, pay = st.pay, to = st.to;
    const btn = box.querySelector('[data-a="send"]');
    box.dataset.busy = '1';
    box.querySelectorAll('button').forEach((b) => { b.disabled = true; });
    if (btn) btn.textContent = pay.kind === 'coins' ? 'Buying…' : 'Crafting…';
    const before = new Set((Lx.me?.owned || []).filter((o) => String(o.card) === String(id)).map((o) => o.id));
    let r;
    try {
      r = await A.rpc(pay.kind === 'coins' ? 'sc2_buy' : 'sc2_craft', pay.kind === 'coins' ? { card: id, qty: 1 } : { card: id });
    } catch (e) {
      delete box.dataset.busy;
      confirmStep(st, (e && e.message) || 'Couldn’t buy it. Nothing was spent. Try again.');
      return;
    }
    try { if (r && r.me) Lx.applyMe(r.me); } catch (e) {}
    const eds = (r && r.editions) || [];
    const mine = ((r && r.me && r.me.owned) || []).filter((o) => String(o.card) === String(id) && !before.has(o.id));
    const got = mine.find((o) => eds.length && o.edition === eds[0]) || mine[0];
    let ok = false, why = '';
    if (got) {
      if (btn) btn.textContent = 'Sending…';
      try {
        const me = await A.rpc('sc2_gift', { owned: got.id, to_wallet: to.wid });
        try { if (me) Lx.applyMe(me); } catch (e) {}
        ok = true;
      } catch (e) { why = (e && e.message) || ''; }
    }
    A.rpc('sc2_catalog').then((cat) => { try { Lx.applyCatalog(cat); } catch (e) {} }).catch(() => {});
    delete box.dataset.busy;
    box.dataset.sent = '1'; // bought or crafted either way
    if (ok) doneStep(st, `<b>${esc(st.c.x.name)}</b> is now in <b>@${esc(to.wid)}</b>’s wallet. Paid ${payHtml(pay)}.`, true);
    else doneStep(st, `The card was ${pay.kind === 'coins' ? 'bought' : 'crafted'}, but the gift didn’t go through${why ? ` (${esc(why)})` : ''}. It’s in your wallet, so you can gift it to @${esc(to.wid)} from there.`, false);
  }

  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('#shmod .scgf-b');
    if (!b) return;
    e.preventDefault(); e.stopPropagation();
    if (b.classList.contains('off')) {
      const c = current();
      const w = c ? ways(c) : [];
      const need = w.map((v) => `${fmt(v.short)} more ${v.name}`).join(' or ');
      tip(b.parentNode, need ? `You need ${need} to gift this card.` : 'Not enough to gift this card.');
      return;
    }
    open();
  });

  // Keep the present up to date while a card window is open (cost, balance, sold out).
  function start() {
    const m = $('#shmod');
    if (!m) return setTimeout(start, 1000);
    new MutationObserver((ms) => {
      if (ms.every((x) => x.target.closest && x.target.closest('.scgf-b, .scgf-tip'))) return;
      soon();
    }).observe(m, { attributes: true, attributeFilter: ['hidden', 'class'], childList: true, subtree: true, characterData: true });
    const coins = $('#coins');
    if (coins) new MutationObserver(soon).observe(coins, { childList: true, characterData: true, subtree: true });
    soon();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
