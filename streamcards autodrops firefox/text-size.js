// "Text size" slider in the site's Settings (above Background): makes all the site's text
// bigger or smaller, from 80% to 150% in notched 10% steps, without zooming the rest of the page.
// The site sets its text sizes in its style sheets, so this makes a copy of each of those
// rules with the size multiplied, added after the originals so it wins. When the site adds
// more styles later, the copy is made again.
(() => {
  const STORE = (typeof browser !== 'undefined' ? browser : chrome).storage.local;
  const MIN = 80, MAX = 150, STEP = 10; // a notch every 10%
  const tidy = (n) => Math.max(MIN, Math.min(MAX, Math.round((+n || 100) / STEP) * STEP));

  let size = 100; // percent
  const sheet = document.createElement('style');
  sheet.id = 'scts-sizes';
  const vars = document.createElement('style');
  vars.id = 'scts-size';

  // Sizes that already follow their parent (em, %) grow with it, so they're left alone.
  const SKIP = /^(inherit|initial|unset|revert|revert-layer|smaller|larger)$|^[\d.]+(em|%)$/;

  // The size part of a "font:" value: the first length (or clamp()/calc()/min()/max()), which
  // comes just before "/line-height" or the font name.
  function sizeIn(font) {
    const m = font.match(/(?:^|\s)((?:clamp|calc|min|max)\((?:[^()]|\([^()]*\))*\)|\d*\.?\d+(?:px|rem|vw|vh|vmin|vmax|pt))(?=\s*\/|\s)/);
    return m ? m[1] : '';
  }

  function copyRules(list, out) {
    for (const r of list) {
      if (r.cssRules && !r.selectorText) {
        // @media / @supports / @container: copy what's inside, under the same condition
        const inner = [];
        copyRules(r.cssRules, inner);
        if (!inner.length) continue;
        let head = null;
        if (r.media) head = `@media ${r.media.mediaText}`;
        else if ('containerQuery' in r || 'containerName' in r) head = `@container ${r.conditionText}`;
        else if (r.conditionText != null) head = `@supports ${r.conditionText}`;
        if (head) out.push(`${head} {\n${inner.join('\n')}\n}`);
        else out.push(...inner);
        continue;
      }
      if (!r.style || !r.selectorText) continue;
      let v = r.style.getPropertyValue('font-size');
      let imp = r.style.getPropertyPriority('font-size');
      if (!v) {
        // "font: 700 13px/1 var(--ui)" doesn't report its size on its own, so read it out
        const f = r.style.getPropertyValue('font');
        if (f) { v = sizeIn(f); imp = r.style.getPropertyPriority('font'); }
      }
      if (!v || SKIP.test(v.trim())) continue;
      imp = imp ? ' !important' : '';
      out.push(`${r.selectorText} { font-size: calc(${v} * var(--scts, 1))${imp}; }`);
    }
  }

  let copied = null; // the copied rules; made again only when the site's styles change
  // Each style sheet's copy is kept, so when the site adds one sheet only that one is read
  // (the site has well over a megabyte of styles). A sheet that gained or lost rules is read again.
  const perSheet = new WeakMap(); // sheet -> { n: number of rules, text }
  function rebuild(fresh) {
    if (size === 100) { sheet.remove(); vars.remove(); return; }
    if (fresh || copied == null) {
      const parts = [];
      for (const s of document.styleSheets) {
        if (s.ownerNode === sheet || s.ownerNode === vars) continue;
        let rules;
        try { rules = s.cssRules; } catch (e) { continue; } // another site's sheet (fonts): can't be read
        let c = perSheet.get(s);
        if (!c || c.n !== rules.length) {
          const out = [];
          try { copyRules(rules, out); } catch (e) {}
          c = { n: rules.length, text: out.join('\n') };
          perSheet.set(s, c);
        }
        if (c.text) parts.push(c.text);
      }
      copied = parts.join('\n');
    }
    // Putting the same styles in again still makes the browser restyle the whole page, and the
    // size itself sits in its own small sheet, so moving the slider doesn't replace the copies.
    if (sheet.textContent !== copied) sheet.textContent = copied;
    const v = `:root { --scts: ${size / 100}; }`;
    if (vars.textContent !== v) vars.textContent = v;
    // Always last in the page (the site keeps styles in the body too), so the copies come
    // after every original.
    if (sheet !== document.documentElement.lastElementChild) document.documentElement.append(sheet);
    if (!vars.isConnected) sheet.before(vars);
  }

  // The site adds style sheets as you move around; copy those too.
  let soon = 0;
  function later() { clearTimeout(soon); soon = setTimeout(() => rebuild(true), 150); }
  function watch() {
    new MutationObserver((records) => {
      if (size === 100) return;
      for (const m of records) {
        for (const n of m.addedNodes) {
          if (n !== sheet && n !== vars && (n.nodeName === 'STYLE' || (n.nodeName === 'LINK' && /stylesheet/i.test(n.rel)))) {
            if (n.nodeName === 'LINK') n.addEventListener('load', later, { once: true });
            later();
            return;
          }
        }
      }
    }).observe(document.documentElement, { childList: true, subtree: true });
    addEventListener('load', () => { if (size !== 100) rebuild(true); });
  }

  // ---------- the slider in Settings ----------

  const UI_STYLE = `
    #scts { margin-top: 16px; }
    #scts .scts-lab { display: block; margin: 0 0 12px; font: 600 11px/1 Rajdhani, "Segoe UI", system-ui, sans-serif;
      letter-spacing: .16em; text-transform: uppercase; color: rgb(147,163,159); }
    #scts .scts-row { display: flex; align-items: center; gap: 10px; }
    #scts .scts-a { font: 700 13px/1 Rajdhani, "Segoe UI", system-ui, sans-serif; color: rgb(147,163,159); }
    #scts .scts-a.big { font-size: 20px; }

    /* the slider: drawn by hand so the notches line up the same in every browser */
    #scts .scts-track { position: relative; flex: 1; min-width: 0; padding: 4px 0 16px; }
    #scts input { -webkit-appearance: none; appearance: none; display: block; width: 100%; height: 20px; margin: 0;
      background: transparent; cursor: pointer; position: relative; z-index: 2; }
    #scts input:focus-visible { outline: 2px solid var(--ac, #2de2a8); outline-offset: 4px; border-radius: 4px; }
    #scts input::-webkit-slider-runnable-track { height: 4px; border-radius: 4px; background: transparent; }
    #scts input::-moz-range-track { height: 4px; border-radius: 4px; background: transparent; }
    #scts input::-webkit-slider-thumb { -webkit-appearance: none; box-sizing: border-box; width: 16px; height: 16px; margin-top: -6px; border-radius: 50%;
      background: var(--ac, #2de2a8); border: 2px solid #0b1214; box-shadow: 0 0 0 2px var(--ac, #2de2a8), 0 2px 8px rgba(0,0,0,.5); }
    #scts input::-moz-range-thumb { box-sizing: border-box; width: 16px; height: 16px; border-radius: 50%;
      background: var(--ac, #2de2a8); border: 2px solid #0b1214; box-shadow: 0 0 0 2px var(--ac, #2de2a8), 0 2px 8px rgba(0,0,0,.5); }
    /* the line, filled up to where you are */
    #scts .scts-line { position: absolute; left: 8px; right: 8px; top: 12px; height: 4px; border-radius: 4px;
      background: linear-gradient(to right, var(--ac, #2de2a8) var(--fill, 0%), rgba(255,255,255,.14) var(--fill, 0%)); }
    /* a notch for each stop, with its number under it; 100% is a bit taller */
    #scts .scts-notch { position: absolute; top: 7px; width: 2px; height: 14px; margin-left: -1px; border-radius: 1px;
      background: rgba(255,255,255,.28); z-index: 1; }
    #scts .scts-notch.mid { top: 5px; height: 18px; background: rgba(255,255,255,.5); }
    #scts .scts-notch.on { background: var(--ac, #2de2a8); }
    #scts .scts-num { position: absolute; top: 26px; transform: translateX(-50%); font: 600 10px/1 Rajdhani, "Segoe UI", system-ui, sans-serif;
      letter-spacing: .04em; color: rgb(127,147,141); white-space: nowrap; }
    #scts .scts-num.on { color: var(--ac, #2de2a8); }
    #scts b { width: 42px; text-align: right; font: 700 13px/1 Rajdhani, "Segoe UI", system-ui, sans-serif; color: #f2f6f5; }
    #scts button { height: 28px; padding: 0 10px; border-radius: 8px; border: 1px solid rgba(196,247,231,.14); cursor: pointer;
      background: rgba(255,255,255,.05); color: rgb(170,190,184); font: 700 12px/1 Rajdhani, "Segoe UI", system-ui, sans-serif;
      letter-spacing: .06em; text-transform: uppercase; }
    #scts button:hover { color: var(--ac, #2de2a8); border-color: var(--ac, #2de2a8); }
    #scts button[hidden] { display: block; visibility: hidden; } /* keeps its space, so the slider doesn't jump */
    html[data-mode=light] #scts b { color: #10201c; }
  `;
  let box = null;

  function el(tag, cls, props) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (props) Object.assign(e, props);
    return e;
  }

  function set(n, persist) {
    size = tidy(n);
    rebuild();
    sync();
    if (persist) STORE.set({ textSize: size });
  }

  function build() {
    box = el('div', '', { id: 'scts' });
    const range = el('input', '', { type: 'range', min: MIN, max: MAX, step: STEP });
    range.setAttribute('aria-label', 'Text size');
    range.addEventListener('input', () => set(+range.value, false));
    range.addEventListener('change', () => set(+range.value, true));
    const reset = el('button', '', { type: 'button', textContent: 'Reset', title: 'Back to normal size' });
    reset.addEventListener('click', () => set(100, true));
    // The line, then a notch and number at each stop. The thumb is 16px wide, so its middle
    // travels from 8px in on the left to 8px in on the right.
    const track = el('div', 'scts-track');
    track.append(el('div', 'scts-line'));
    for (let n = MIN; n <= MAX; n += STEP) {
      const at = `calc(8px + (100% - 16px) * ${(n - MIN) / (MAX - MIN)})`;
      const notch = el('span', n === 100 ? 'scts-notch mid' : 'scts-notch');
      const num = el('span', 'scts-num', { textContent: `${n}` });
      notch.dataset.n = num.dataset.n = n;
      notch.style.left = num.style.left = at;
      track.append(notch, num);
    }
    track.append(range);
    const row = el('div', 'scts-row');
    row.append(el('span', 'scts-a', { textContent: 'A' }), track, el('span', 'scts-a big', { textContent: 'A' }), el('b'), reset);
    box.append(el('span', 'scts-lab', { textContent: 'Text size' }), row);
  }

  function sync() {
    if (!box) return;
    const range = box.querySelector('input');
    if (+range.value !== size) range.value = size;
    box.querySelector('b').textContent = `${size}%`;
    box.querySelector('button').hidden = size === 100;
    box.querySelector('.scts-track').style.setProperty('--fill', `${((size - MIN) / (MAX - MIN)) * 100}%`);
    box.querySelectorAll('.scts-notch, .scts-num').forEach((e) => e.classList.toggle('on', +e.dataset.n <= size && (e.classList.contains('scts-notch') || +e.dataset.n === size)));
  }

  // Under "Theme color", above the Background picker (or the Terms links).
  function place() {
    const panel = document.getElementById('settheme');
    if (!panel) return;
    if (!box) build();
    const bg = panel.querySelector(':scope > #scbg');
    if (box.parentElement === panel && (!bg || box.nextElementSibling === bg)) return;
    const next = bg || panel.querySelector(':scope > .setlgl');
    if (next) next.before(box); else panel.append(box);
    sync();
  }

  function start() {
    const style = document.createElement('style');
    style.textContent = UI_STYLE;
    document.head.append(style);
    watch();
    place();
    let again = 0;
    new MutationObserver(() => {
      if (box && box.isConnected && (!document.getElementById('scbg') || box.nextElementSibling?.id === 'scbg')) return;
      clearTimeout(again);
      again = setTimeout(place, 100);
    }).observe(document.body, { childList: true, subtree: true });
    if (size !== 100) rebuild();
  }

  STORE.get('textSize').then((s) => {
    size = tidy(s.textSize);
    if (document.readyState !== 'loading' && size !== 100) rebuild();
    sync();
  });

  (typeof browser !== 'undefined' ? browser : chrome).storage.onChanged.addListener((ch) => {
    if (!ch.textSize) return;
    size = tidy(ch.textSize.newValue);
    rebuild();
    sync();
  });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
