// Popup section: Spin the Wheel overlay for OBS / Streamlabs (see wheel-obs.js).
// "Save overlay file" makes one HTML file (obs-wheel.html with obs-wheel.js and this user's
// private key inside) in the Downloads folder, and switches the overlay on. OBS or Streamlabs
// opens that file as a Browser Source ("Local file").
(() => {
  const FILE = 'Stream Cards Wheel Overlay.html';
  const CARD_FILE = 'Stream Cards Prize Card.html';
  const newKey = () => Array.from(crypto.getRandomValues(new Uint8Array(20)), (b) => (b % 36).toString(36)).join('');

  const css = document.createElement('style');
  css.textContent = `
    .wov { margin-top: 12px; border-top: 1px solid #1f3436; padding-top: 8px; font-size: 12px; color: #b9cccd; }
    .wov summary { cursor: pointer; font-size: 11px; color: #8aa3a5; text-transform: uppercase; letter-spacing: .06em; }
    .wov p { margin: 6px 0; }
    .wov label { display: flex; align-items: center; gap: 6px; margin: 6px 0; cursor: pointer; }
    .wov .btns { display: flex; gap: 6px; margin: 6px 0; }
    .wov button { flex: 1; border: 0; border-radius: 6px; padding: 7px 8px; background: #2b4446; color: #fff; cursor: pointer; font: inherit; }
    .wov button:hover { background: #3a5759; }
    .wov button.main { background: #1fae5b; }
    .wov button.main:hover { background: #25c568; }
    .wov .small { font-size: 11px; color: #8aa3a5; }
    .wov .ok { color: #3ee8b5; }
  `;
  document.head.append(css);

  const box = document.createElement('details');
  box.className = 'wov';
  box.innerHTML = `
    <summary>Spin the Wheel overlay (OBS / Streamlabs)</summary>
    <p>Show your live Spin the Wheel on stream, with a see-through background.</p>
    <div class="btns"><button type="button" class="main" id="wovSave">Save overlay file</button></div>
    <div class="btns"><button type="button" id="wovCard" title="Only the card picked as the wheel's prize; it changes by itself when you pick the next one">Save prize card file</button></div>
    <p class="small" id="wovMsg">Then in OBS or Streamlabs add a <b>Browser Source</b>, tick <b>Local file</b>, pick
      the file from your Downloads folder and set the size to 1080 × 1080 (the prize card: 600 × 900).</p>
    <label><input type="checkbox" id="wovOn"> Send my wheel to the overlay</label>
    <p class="small">Open Spin the Wheel on Stream Cards and keep that tab in front while spinning.
      A sign at the bottom left of the wheel shows when OBS is connected.</p>
    <div class="btns"><button type="button" id="wovNew" title="Old overlay files stop working">New key</button></div>`;
  const anchor = document.querySelector('script[src="live-status.js"]');
  anchor ? anchor.before(box) : document.body.append(box);

  const $ = (id) => document.getElementById(id);
  async function load() {
    const { wheelObsOn, wheelObsKey } = await chrome.storage.local.get(['wheelObsOn', 'wheelObsKey']);
    $('wovOn').checked = !!wheelObsOn;
    $('wovOn').disabled = !wheelObsKey;
    if (wheelObsOn) box.open = true;
  }

  // card: the prize card overlay (obs-card.html), same key and script.
  async function save(fresh, card) {
    let { wheelObsKey } = await chrome.storage.local.get('wheelObsKey');
    if (!wheelObsKey || fresh) wheelObsKey = newKey();
    const name = card ? CARD_FILE : FILE;
    const [html, js] = await Promise.all([card ? 'obs-card.html' : 'obs-wheel.html', 'obs-wheel.js'].map((f) => fetch(chrome.runtime.getURL(f)).then((r) => r.text())));
    const page = html.replace('<script src="obs-wheel.js"></script>',
      '<script>window.SCW_KEY = ' + JSON.stringify(wheelObsKey) + ';</script>\n<script>\n' + js.replace(/<\/script/gi, '<\\/script') + '\n</script>');
    const url = URL.createObjectURL(new Blob([page], { type: 'text/html' }));
    const a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    await chrome.storage.local.set({ wheelObsKey, wheelObsOn: true });
    $('wovMsg').innerHTML = `<span class="ok">Saved “${name}” to your Downloads.</span> In OBS or Streamlabs add a <b>Browser Source</b>,
      tick <b>Local file</b>, pick that file and set the size to ${card ? '600 × 900' : '1080 × 1080'}.` +
      (fresh ? ' <b>New key:</b> save the other overlay file again too.' : '');
    load();
  }

  const failed = (e) => { $('wovMsg').textContent = 'Could not save the file: ' + (e && e.message || e); };
  $('wovSave').onclick = () => save(false).catch(failed);
  $('wovCard').onclick = () => save(false, true).catch(failed);
  // (no confirm(): popups can't show it everywhere) first click asks, second click does it
  let sure = 0;
  $('wovNew').onclick = () => {
    const b = $('wovNew');
    if (!sure) {
      b.textContent = 'Sure? Old files stop working';
      sure = setTimeout(() => { sure = 0; b.textContent = 'New key'; }, 4000);
      return;
    }
    clearTimeout(sure); sure = 0; b.textContent = 'New key';
    save(true).catch(failed);
  };
  $('wovOn').onchange = () => chrome.storage.local.set({ wheelObsOn: $('wovOn').checked });
  load();
})();
