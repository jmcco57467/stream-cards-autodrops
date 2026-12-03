// Your own website background, picked in the site's Settings under "Theme color":
// - Default: the site's normal dark (or light) background.
// - Gradient: pick a ready-made one, or your own two colors and a direction.
// - Picture: upload one from your device. It's shrunk to a sensible size and kept in the
//   extension's storage, so nothing is uploaded anywhere.
// "Darken" puts a dark layer over it so text stays easy to read.
// Runs as the page starts loading, so the background is there right away.
(() => {
  const STORE = (typeof browser !== 'undefined' ? browser : chrome).storage.local;

  const PRESETS = [
    ['#0f2027', '#2c5364'], // midnight
    ['#2a0845', '#6441a5'], // purple
    ['#000428', '#004e92'], // ocean
    ['#093028', '#237a57'], // forest
    ['#200122', '#6f0000'], // ember
    ['#141e30', '#243b55'], // steel
    ['#ff512f', '#dd2476'], // sunset
    ['#00c9ff', '#92fe9d'], // aurora
  ];
  const DIRS = [
    ['to bottom', 'Top to bottom', 'M12 5v14M6 13l6 6 6-6'],
    ['135deg', 'Corner to corner', 'M7 7l10 10M17 9v8H9'],
    ['to right', 'Left to right', 'M5 12h14M13 6l6 6-6 6'],
    ['radial', 'From the middle', 'M12 12m-3 0a3 3 0 1 0 6 0a3 3 0 1 0-6 0M12 12m-8 0a8 8 0 1 0 16 0a8 8 0 1 0-16 0'],
  ];
  const DEFAULTS = { mode: 'off', a: PRESETS[0][0], b: PRESETS[0][1], dir: '135deg', dim: 0 };

  let opts = { ...DEFAULTS };
  let picture = ''; // data: URL of your picture, or ''

  // Only use stored values that look right.
  const hex = (v, d) => (/^#[0-9a-f]{6}$/i.test(v || '') ? v : d);
  function tidy(o) {
    o = o || {};
    return {
      mode: ['off', 'gradient', 'image'].includes(o.mode) ? o.mode : 'off',
      a: hex(o.a, DEFAULTS.a),
      b: hex(o.b, DEFAULTS.b),
      dir: DIRS.some((d) => d[0] === o.dir) ? o.dir : DEFAULTS.dir,
      dim: Math.max(0, Math.min(80, Math.round(+o.dim || 0))),
    };
  }
  const okPicture = (v) => (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v || '') ? v : '');

  // ---------- the background itself ----------

  const bgStyle = document.createElement('style');
  bgStyle.id = 'scbg-style';

  function gradient(a, b, dir) {
    return dir === 'radial' ? `radial-gradient(circle at 50% 35%, ${b}, ${a})` : `linear-gradient(${dir}, ${a}, ${b})`;
  }

  function paint() {
    let layer = '';
    if (opts.mode === 'gradient') layer = gradient(opts.a, opts.b, opts.dir);
    else if (opts.mode === 'image' && picture) layer = `url("${picture}") center / cover no-repeat`;
    if (!layer) { bgStyle.textContent = ''; return; }
    const d = opts.dim / 100;
    const shade = d ? `linear-gradient(rgba(0,0,0,${d}), rgba(0,0,0,${d})), ` : '';
    bgStyle.textContent = `
      /* (:root:root so these beat the site's own "html, body { background: … !important }", which
         loads after this and would otherwise win, leaving the page black) */
      :root:root { min-height: 100%; background: ${shade}${layer} !important; background-color: #05080a !important; }
      :root:root body, :root:root body.dk { background: transparent !important; }
      #sky { display: none !important; }
      /* the site's newer (December) look paints its own sky on two full-screen layers behind the page */
      :root:root.neon body::before, :root:root.neon body::after { display: none !important; }
    `;
    if (!bgStyle.isConnected) document.documentElement.append(bgStyle);
  }

  // ---------- the controls in Settings ----------

  const UI_STYLE = `
    #scbg { margin-top: 16px; }
    #scbg [hidden] { display: none !important; }
    #scbg .scbg-lab { display: block; margin: 0 0 12px; font: 600 11px/1 Rajdhani, "Segoe UI", system-ui, sans-serif;
      letter-spacing: .16em; text-transform: uppercase; color: rgb(147,163,159); }
    #scbg .scbg-seg { display: flex; gap: 4px; padding: 3px; border-radius: 12px;
      background: rgba(255,255,255,.05); border: 1px solid rgba(196,247,231,.14); }
    #scbg .scbg-seg button { flex: 1; height: 34px; border: 0; border-radius: 9px; background: transparent; cursor: pointer;
      color: rgb(147,163,159); font: 700 13px/1 Rajdhani, "Segoe UI", system-ui, sans-serif; letter-spacing: .08em; text-transform: uppercase; }
    #scbg .scbg-seg button:hover { color: #fff; }
    #scbg .scbg-seg button.on { background: rgba(var(--acr, 45,226,168), .18); color: var(--ac, #2de2a8); }
    #scbg .scbg-pane { margin-top: 12px; display: flex; flex-direction: column; gap: 12px; }
    #scbg .scbg-pane[hidden] { display: none; }
    #scbg .scbg-presets { display: grid; grid-template-columns: repeat(8, 30px); justify-content: space-between; gap: 10px; }
    #scbg .scbg-pre { width: 30px; height: 30px; padding: 0; border-radius: 50%; cursor: pointer;
      border: 2px solid transparent; box-shadow: 0 0 0 3px rgba(255,255,255,.08); background: var(--g); }
    #scbg .scbg-pre.on { border-color: #fff; box-shadow: 0 0 0 3px rgba(255,255,255,.18); }
    #scbg .scbg-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    #scbg .scbg-small { font: 600 12px/1 Rajdhani, "Segoe UI", system-ui, sans-serif; letter-spacing: .06em; color: rgb(147,163,159); text-transform: uppercase; }
    #scbg .scbg-color { position: relative; width: 30px; height: 30px; border-radius: 50%; overflow: hidden; cursor: pointer;
      border: 2px solid #fff; box-shadow: 0 0 0 3px rgba(255,255,255,.14); background: var(--c); }
    #scbg .scbg-color input { position: absolute; inset: -8px; width: 46px; height: 46px; opacity: 0; cursor: pointer; }
    #scbg .scbg-dirs { display: flex; gap: 4px; margin-left: auto; }
    #scbg .scbg-dir { width: 34px; height: 30px; border-radius: 8px; border: 1px solid rgba(196,247,231,.14); cursor: pointer;
      background: rgba(255,255,255,.05); color: rgb(170,190,184); display: grid; place-items: center; }
    #scbg .scbg-dir svg { width: 16px; height: 16px; }
    #scbg .scbg-dir.on { background: rgba(var(--acr, 45,226,168), .18); color: var(--ac, #2de2a8); border-color: transparent; }
    #scbg .scbg-btn { height: 34px; padding: 0 14px; border-radius: 9px; cursor: pointer; border: 1px solid rgba(196,247,231,.14);
      background: rgba(255,255,255,.05); color: #f2f6f5; font: 700 13px/1 Rajdhani, "Segoe UI", system-ui, sans-serif;
      letter-spacing: .08em; text-transform: uppercase; display: inline-flex; align-items: center; gap: 8px; }
    #scbg .scbg-btn:hover { border-color: var(--ac, #2de2a8); color: var(--ac, #2de2a8); }
    #scbg .scbg-btn svg { width: 16px; height: 16px; }
    #scbg .scbg-thumb { width: 54px; height: 34px; border-radius: 8px; background: center / cover no-repeat;
      border: 1px solid rgba(196,247,231,.14); }
    #scbg .scbg-thumb[hidden] { display: none; }
    #scbg .scbg-note { font: 500 12px/1.3 Inter, system-ui, sans-serif; color: rgb(147,163,159); }
    #scbg .scbg-note.err { color: #ff7b7b; }
    #scbg .scbg-dim { display: flex; align-items: center; gap: 10px; }
    #scbg .scbg-dim input { flex: 1; accent-color: var(--ac, #2de2a8); }
    #scbg .scbg-dim b { width: 34px; text-align: right; font: 700 12px/1 Rajdhani, "Segoe UI", system-ui, sans-serif; color: #f2f6f5; }
    html[data-mode=light] #scbg .scbg-btn, html[data-mode=light] #scbg .scbg-dim b { color: #10201c; }
  `;

  function svg(d) {
    const NS = 'http://www.w3.org/2000/svg';
    const s = document.createElementNS(NS, 'svg');
    for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '2.4',
      'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })) s.setAttribute(k, v);
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', d);
    s.append(p);
    return s;
  }

  let box = null;

  function el(tag, cls, props) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (props) Object.assign(e, props);
    return e;
  }

  function save() {
    STORE.set({ siteBg: opts });
    paint();
    sync();
  }

  function build() {
    box = el('div', '', { id: 'scbg' });
    const lab = el('span', 'scbg-lab', { textContent: 'Background' });

    const seg = el('div', 'scbg-seg');
    for (const [mode, text] of [['off', 'Default'], ['gradient', 'Gradient'], ['image', 'Picture']]) {
      const b = el('button', '', { type: 'button', textContent: text });
      b.dataset.mode = mode;
      b.addEventListener('click', () => {
        opts.mode = mode;
        save();
        if (mode === 'image' && !picture) file.click(); // nothing picked yet: ask for one straight away
      });
      seg.append(b);
    }

    // Gradient
    const grad = el('div', 'scbg-pane');
    grad.dataset.for = 'gradient';
    const presets = el('div', 'scbg-presets');
    for (const [a, b] of PRESETS) {
      const p = el('button', 'scbg-pre', { type: 'button', title: 'Use this gradient' });
      p.dataset.a = a;
      p.dataset.b = b;
      p.style.setProperty('--g', `linear-gradient(135deg, ${a}, ${b})`);
      p.addEventListener('click', () => { opts.a = a; opts.b = b; save(); });
      presets.append(p);
    }
    const row = el('div', 'scbg-row');
    const colorA = colorPicker('a', 'First color');
    const colorB = colorPicker('b', 'Second color');
    const dirs = el('div', 'scbg-dirs');
    for (const [dir, title, path] of DIRS) {
      const d = el('button', 'scbg-dir', { type: 'button', title });
      d.dataset.dir = dir;
      d.setAttribute('aria-label', title);
      d.append(svg(path));
      d.addEventListener('click', () => { opts.dir = dir; save(); });
      dirs.append(d);
    }
    row.append(el('span', 'scbg-small', { textContent: 'Colors' }), colorA, colorB, dirs);
    grad.append(presets, row);

    // Picture
    const pic = el('div', 'scbg-pane');
    pic.dataset.for = 'image';
    const file = el('input', '', { type: 'file', accept: 'image/*', hidden: true });
    file.addEventListener('change', () => { if (file.files[0]) usePicture(file.files[0]); file.value = ''; });
    const up = el('button', 'scbg-btn scbg-up', { type: 'button' });
    up.append(svg('M12 16V4M7 9l5-5 5 5M5 20h14'));
    up.append(el('span', '', { textContent: 'Upload picture' }));
    up.addEventListener('click', () => file.click());
    const thumb = el('span', 'scbg-thumb');
    const remove = el('button', 'scbg-btn scbg-remove', { type: 'button', textContent: 'Remove' });
    remove.addEventListener('click', () => { picture = ''; STORE.remove('siteBgImage'); opts.mode = 'off'; save(); });
    const picRow = el('div', 'scbg-row');
    picRow.append(up, thumb, remove, file);
    pic.append(picRow, el('div', 'scbg-note'));

    // Darken, for both
    const dim = el('label', 'scbg-dim');
    dim.dataset.for = 'shade';
    const range = el('input', '', { type: 'range', min: 0, max: 80, step: 5 });
    range.addEventListener('input', () => { opts.dim = +range.value; paint(); sync(); });
    range.addEventListener('change', () => save());
    dim.append(el('span', 'scbg-small', { textContent: 'Darken' }), range, el('b'));
    const shade = el('div', 'scbg-pane');
    shade.dataset.for = 'shade';
    shade.append(dim);

    box.append(lab, seg, grad, pic, shade);
  }

  function colorPicker(which, title) {
    const wrap = el('label', 'scbg-color', { title });
    wrap.dataset.which = which;
    const input = el('input', '', { type: 'color' });
    input.setAttribute('aria-label', title);
    input.addEventListener('input', () => { opts[which] = input.value; paint(); sync(); });
    input.addEventListener('change', () => save());
    wrap.append(input);
    return wrap;
  }

  // Shrink the picture so it loads fast and fits in storage, then use it.
  async function usePicture(f) {
    const note = box.querySelector('.scbg-note');
    note.classList.remove('err');
    note.textContent = 'Loading…';
    try {
      const bmp = await createImageBitmap(f);
      let data = '';
      for (const [max, q] of [[2560, 0.86], [1920, 0.8], [1280, 0.75]]) {
        const s = Math.min(1, max / Math.max(bmp.width, bmp.height));
        const c = document.createElement('canvas');
        c.width = Math.round(bmp.width * s);
        c.height = Math.round(bmp.height * s);
        c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
        data = c.toDataURL('image/jpeg', q);
        if (data.length < 3.5e6) break;
      }
      bmp.close?.();
      picture = okPicture(data);
      if (!picture) throw new Error('bad');
      await STORE.set({ siteBgImage: picture });
      opts.mode = 'image';
      save();
      note.textContent = '';
    } catch (e) {
      note.classList.add('err');
      note.textContent = 'That picture couldn’t be used. Try a JPG or PNG.';
    }
  }

  // Show the current choices on the controls.
  function sync() {
    if (!box) return;
    box.querySelectorAll('.scbg-seg button').forEach((b) => b.classList.toggle('on', b.dataset.mode === opts.mode));
    box.querySelectorAll('.scbg-pane').forEach((p) => {
      p.hidden = p.dataset.for === 'shade' ? opts.mode === 'off' : p.dataset.for !== opts.mode;
    });
    box.querySelectorAll('.scbg-pre').forEach((p) => p.classList.toggle('on', p.dataset.a === opts.a && p.dataset.b === opts.b));
    box.querySelectorAll('.scbg-color').forEach((w) => {
      const v = opts[w.dataset.which];
      w.style.setProperty('--c', v);
      const input = w.querySelector('input');
      if (input.value !== v) input.value = v;
    });
    box.querySelectorAll('.scbg-dir').forEach((d) => d.classList.toggle('on', d.dataset.dir === opts.dir));
    const thumb = box.querySelector('.scbg-thumb');
    thumb.hidden = !picture;
    thumb.style.backgroundImage = picture ? `url("${picture}")` : '';
    box.querySelector('.scbg-remove').hidden = !picture;
    box.querySelector('.scbg-up span').textContent = picture ? 'Change picture' : 'Upload picture';
    const range = box.querySelector('.scbg-dim input');
    if (+range.value !== opts.dim) range.value = opts.dim;
    box.querySelector('.scbg-dim b').textContent = `${opts.dim}%`;
  }

  // Put the controls under "Theme color", above the Terms links. Settings can be redrawn,
  // so check again whenever the page changes.
  function place() {
    const panel = document.getElementById('settheme');
    if (!panel) return;
    if (!box) build();
    if (box.parentElement === panel) return;
    const legal = panel.querySelector(':scope > .setlgl');
    if (legal) legal.before(box); else panel.append(box);
    sync();
  }

  function start() {
    const style = document.createElement('style');
    style.textContent = UI_STYLE;
    document.head.append(style);
    place();
    let soon = 0;
    new MutationObserver(() => {
      if (box && box.isConnected) return;
      clearTimeout(soon);
      soon = setTimeout(place, 100);
    }).observe(document.body, { childList: true, subtree: true });
  }

  STORE.get(['siteBg', 'siteBgImage']).then((s) => {
    opts = tidy(s.siteBg);
    picture = okPicture(s.siteBgImage);
    paint();
    sync();
  });

  // Changed in another tab: follow along.
  (typeof browser !== 'undefined' ? browser : chrome).storage.onChanged.addListener((ch) => {
    if (!ch.siteBg && !ch.siteBgImage) return;
    if (ch.siteBg) opts = tidy(ch.siteBg.newValue);
    if (ch.siteBgImage) picture = okPicture(ch.siteBgImage.newValue);
    paint();
    sync();
  });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
