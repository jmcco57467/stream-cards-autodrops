// Runs in the Twitch page itself (not the extension's sandbox) before Twitch's code loads.
// It remembers Twitch's own chat connection so a message can be sent through it directly,
// which works even when the chat tab is in the background.
// - Only a signed-in connection is used. Twitch can also open a read-only guest connection
//   ("justinfan..."); a message sent down that one isn't posted, and the chat drops and
//   rejoins ("Welcome to ...'s chat room!").
// - A send only counts once Twitch confirms it (USERSTATE for that chat). If Twitch says no
//   (slow mode, follower-only...), that reason is passed back; if there's no answer, the
//   chat tab types the message into the chat box instead.
(() => {
  const sockets = []; // { ws, guest: true | false | null (not known yet), waiters: [] }
  const NativeWebSocket = window.WebSocket;
  const ANSWER_MS = 2500;

  function track(ws) {
    const info = { ws, guest: null, waiters: [] };
    sockets.push(info);
    // Watch Twitch sign in on this connection: a guest name means read-only.
    const send = ws.send;
    ws.send = function (data) {
      const m = /(?:^|\n)NICK (\S+)/.exec(String(data));
      if (m) info.guest = /^justinfan/i.test(m[1]);
      return send.apply(this, arguments);
    };
    ws.addEventListener('message', (e) => {
      if (typeof e.data === 'string') info.waiters.slice().forEach((w) => w(e.data));
    });
    ws.addEventListener('close', () => {
      info.waiters.slice().forEach((w) => w(null));
      const i = sockets.indexOf(info);
      if (i >= 0) sockets.splice(i, 1);
    });
  }

  window.WebSocket = new Proxy(NativeWebSocket, {
    construct(target, args) {
      const ws = Reflect.construct(target, args);
      if (String(args[0]).includes('irc-ws.chat.twitch.tv')) track(ws);
      return ws;
    },
  });

  window.addEventListener('message', (e) => {
    if (e.source !== window || e.data?.type !== 'SCM_SEND') return;
    const id = e.data.id;
    const reply = (ok, why) => window.postMessage({ type: 'SCM_SENT', id, ok, why: why || '' }, '*');
    const channel = String(e.data.channel || '').toLowerCase();
    if (!/^[a-z0-9_]{1,25}$/.test(channel)) return reply(false, 'channel');

    const open = sockets.filter((s) => s.ws.readyState === NativeWebSocket.OPEN);
    const info = open.filter((s) => s.guest !== true).pop();
    if (!info) return reply(false, open.length ? 'guest' : 'none');

    // Line breaks would start a new chat-server command, so never let one through.
    const text = String(e.data.text).replace(/[\r\n]+/g, ' ');
    let done = false;
    const finish = (ok, why) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      const i = info.waiters.indexOf(watch);
      if (i >= 0) info.waiters.splice(i, 1);
      reply(ok, why);
    };
    const watch = (data) => {
      if (data === null) return finish(false, 'closed');
      for (const line of data.split(/\r?\n/)) {
        if (line.endsWith(` USERSTATE #${channel}`)) return finish(true);
        const n = line.indexOf(` NOTICE #${channel} :`);
        if (n >= 0) return finish(false, 'notice:' + line.slice(n + ` NOTICE #${channel} :`.length));
      }
    };
    info.waiters.push(watch);
    const timer = setTimeout(() => finish(false, 'noanswer'), ANSWER_MS);
    try { info.ws.send(`PRIVMSG #${channel} :${text}`); } catch (er) { finish(false, 'closed'); }
  });
})();
