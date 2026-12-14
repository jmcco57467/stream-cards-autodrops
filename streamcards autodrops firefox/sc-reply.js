// !sc in your own Twitch chat (extension part, in Twitch chat popouts): passes the setting from
// the popup to sc-reply-page.js, remembers which Twitch account you're signed in with (for the
// popup's "Open my chat" button), and keeps the 30-second wait shared by every open chat tab.
(() => {
  if (window.__scaScReplyExt) return;
  window.__scaScReplyExt = 1;

  const S = chrome.storage.local;
  const DEFAULT_LINE = 'kumaka5Wheelspin https://streamcards.net kumaka5Wheelspin';
  const WAIT_MS = 30000;
  const post = (msg) => window.postMessage(msg, location.origin);

  async function send() {
    const { scReplyOn, scReplyLine } = await S.get(['scReplyOn', 'scReplyLine']);
    post({ type: 'SCA_SCR_CFG', on: !!scReplyOn, line: scReplyLine || DEFAULT_LINE });
  }
  send();
  chrome.storage.onChanged.addListener((c, area) => {
    if (area === 'local' && (c.scReplyOn || c.scReplyLine)) send();
  });

  let claims = Promise.resolve();
  window.addEventListener('message', (e) => {
    if (e.source !== window || !e.data) return;
    const d = e.data;
    if (d.type === 'SCA_SCR_ASK') send();
    else if (d.type === 'SCA_SCR_ME') {
      const login = String(d.login || '').toLowerCase();
      if (/^[a-z0-9_]{1,25}$/.test(login)) S.get('scReplyMe').then((r) => { if (r.scReplyMe !== login) S.set({ scReplyMe: login }); });
    } else if (d.type === 'SCA_SCR_CLAIM') {
      // one at a time, so two "!sc" close together can't both get through
      claims = claims.then(async () => {
        const { scReplyOn, scReplyAt = 0 } = await S.get(['scReplyOn', 'scReplyAt']);
        const now = Date.now();
        const ok = !!scReplyOn && now - scReplyAt >= WAIT_MS;
        if (ok) await S.set({ scReplyAt: now });
        post({ type: 'SCA_SCR_OK', id: d.id, ok });
      }).catch(() => {});
    }
  });
})();
