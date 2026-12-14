// Popup section: "!sc in your own Twitch chat" (see sc-reply-page.js). Off by default.
(() => {
  const DEFAULT_LINE = 'kumaka5Wheelspin https://streamcards.net kumaka5Wheelspin';
  const S = chrome.storage.local;

  const css = document.createElement('style');
  css.textContent = `
    .scr { margin-top: 12px; border-top: 1px solid #1f3436; padding-top: 8px; font-size: 12px; color: #b9cccd; }
    .scr summary { cursor: pointer; font-size: 11px; color: #8aa3a5; text-transform: uppercase; letter-spacing: .06em; }
    .scr p { margin: 6px 0; }
    .scr label { display: flex; align-items: center; gap: 6px; margin: 6px 0; cursor: pointer; }
    .scr label input { width: auto; margin: 0; }
    .scr .small { font-size: 11px; color: #8aa3a5; }
    .scr button { width: 100%; border: 0; border-radius: 6px; padding: 7px 8px; margin: 4px 0; background: #2b4446; color: #fff;
                  cursor: pointer; font: inherit; }
    .scr button:hover { background: #3a5759; }
  `;
  document.head.append(css);

  const box = document.createElement('details');
  box.className = 'scr';
  box.innerHTML = `
    <summary>!sc in your own Twitch chat</summary>
    <p>When someone types <b>!sc</b> in your own Twitch chat, reply with the Stream Cards link
      (at most once every 30 seconds). It never answers in other creators' chats.</p>
    <label><input type="checkbox" id="scrOn"> Answer !sc in my chat</label>
    <div class="small">Reply</div>
    <input id="scrLine" maxlength="400" spellcheck="false">
    <button type="button" id="scrOpen">Open my chat</button>
    <p class="small" id="scrHow"></p>`;
  const anchor = document.querySelector('script[src="live-status.js"]');
  anchor ? anchor.before(box) : document.body.append(box);

  const $ = (id) => box.querySelector('#' + id);
  let me = '';
  async function load() {
    const { scReplyOn, scReplyLine, scReplyMe } = await S.get(['scReplyOn', 'scReplyLine', 'scReplyMe']);
    me = scReplyMe || '';
    $('scrOn').checked = !!scReplyOn;
    $('scrLine').value = scReplyLine || DEFAULT_LINE;
    $('scrOpen').hidden = !me;
    $('scrHow').textContent = me
      ? `Keep your chat (${me}) open in a tab while you stream; it answers from there.`
      : 'Keep your own chat open in a tab while you stream (twitch.tv/popout/your name/chat, signed in); it answers from there.';
    if (scReplyOn) box.open = true;
  }
  load();

  $('scrOn').addEventListener('change', () => S.set({ scReplyOn: $('scrOn').checked }));
  $('scrLine').addEventListener('change', () => {
    const v = $('scrLine').value.replace(/[\r\n]+/g, ' ').trim();
    if (!v) $('scrLine').value = DEFAULT_LINE;
    S.set({ scReplyLine: v || DEFAULT_LINE });
  });
  $('scrOpen').addEventListener('click', () => {
    if (me) chrome.tabs.create({ url: `https://www.twitch.tv/popout/${encodeURIComponent(me)}/chat` });
  });
})();
