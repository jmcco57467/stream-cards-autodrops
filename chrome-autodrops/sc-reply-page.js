// !sc in your own Twitch chat (page part; sc-reply.js has the setting, sc-reply-popup.js the switch).
// When someone (you too) types "!sc" in the chat of the Twitch account you're signed in with, this answers
// with the Stream Cards link (or your own reply text), at most once every 30 seconds for the whole
// chat. It only answers in your own channel, never in other creators' chats, and only while a
// popout of your own chat is open (twitch.tv/popout/<you>/chat). Off until you turn it on.
// Runs in the Twitch page before Twitch's code loads, to read and use Twitch's own chat connection.
(() => {
  if (window.__scaScReply) return;
  window.__scaScReply = 1;

  let on = false, line = '';
  const post = (msg) => window.postMessage(msg, location.origin);
  const waiting = new Map(); // claim id -> send

  function track(ws) {
    let nick = ''; // the signed-in account on this connection ('' for a read-only guest)
    const send = ws.send;
    // A "!sc" in your own channel: ask the extension first (only one answer per 30 seconds,
    // however many chat tabs are open), then answer.
    const heard = (channel, text) => {
      if (!on || !nick || channel !== nick || String(text).trim().toLowerCase() !== '!sc') return;
      const id = Math.random().toString(36).slice(2);
      waiting.set(id, () => {
        const reply = line.replace(/[\r\n]+/g, ' ').trim();
        if (reply && ws.readyState === 1) try { ws.send(`PRIVMSG #${nick} :${reply}`); } catch (er) { /* closed */ }
      });
      setTimeout(() => waiting.delete(id), 5000);
      post({ type: 'SCA_SCR_CLAIM', id });
    };
    ws.send = function (data) {
      const s = String(data);
      const m = /(?:^|\n)NICK (\S+)/.exec(s);
      if (m) {
        nick = /^justinfan/i.test(m[1]) ? '' : m[1].toLowerCase();
        if (nick) post({ type: 'SCA_SCR_ME', login: nick });
      }
      const r = send.apply(this, arguments);
      // your own "!sc" typed in this chat (Twitch doesn't send your own messages back to you)
      const own = /(?:^|\n)(?:@\S+ )?PRIVMSG #([a-z0-9_]+) :(.*?)\r?$/m.exec(s);
      if (own) heard(own[1], own[2]);
      return r;
    };
    ws.addEventListener('message', (e) => {
      if (typeof e.data !== 'string') return;
      for (const raw of e.data.split(/\r?\n/)) {
        const m = /^(?:@\S+ )?:\S+ PRIVMSG #([a-z0-9_]+) :(.*)$/.exec(raw);
        if (m) heard(m[1], m[2]);
      }
    });
  }

  const Native = window.WebSocket;
  window.WebSocket = new Proxy(Native, {
    construct(target, args) {
      const ws = Reflect.construct(target, args);
      if (String(args[0]).includes('irc-ws.chat.twitch.tv')) track(ws);
      return ws;
    },
  });

  window.addEventListener('message', (e) => {
    if (e.source !== window || !e.data) return;
    if (e.data.type === 'SCA_SCR_CFG') {
      on = !!e.data.on;
      line = String(e.data.line || '');
    } else if (e.data.type === 'SCA_SCR_OK') {
      const go = waiting.get(e.data.id);
      waiting.delete(e.data.id);
      if (go && e.data.ok) go();
    }
  });
  post({ type: 'SCA_SCR_ASK' });
})();
