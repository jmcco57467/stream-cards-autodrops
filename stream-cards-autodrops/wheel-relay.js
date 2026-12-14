// Background part of the Spin the Wheel overlay: the wheel's frame (wheel-obs.js) talks to the
// PeerJS server through here, so the Stream Cards page's own security rules can't block that
// connection. One port per wheel: {t:'open', url} opens the server connection, {t:'send', data}
// sends, and everything the server says comes back as {t:'msg', data}; {t:'closed'} when it drops.
chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== 'obs-sig') return;
  let ws = null, beat = 0;
  const post = (m) => { try { port.postMessage(m); } catch (e) {} };
  const close = () => { clearInterval(beat); if (ws) { const w = ws; ws = null; try { w.close(); } catch (e) {} } };
  port.onMessage.addListener((m) => {
    if (!m) return;
    if (m.t === 'open' && /^wss:\/\/0\.peerjs\.com\/peerjs\?/.test(m.url || '')) {
      close();
      const w = ws = new WebSocket(m.url);
      w.onmessage = (e) => post({ t: 'msg', data: String(e.data) });
      w.onopen = () => { beat = setInterval(() => { try { w.send('{"type":"HEARTBEAT"}'); } catch (e) {} }, 5000); };
      w.onclose = () => { if (ws === w) { ws = null; clearInterval(beat); post({ t: 'closed' }); } };
      w.onerror = () => {};
    } else if (m.t === 'send' && ws && ws.readyState === 1 && typeof m.data === 'string') {
      try { ws.send(m.data); } catch (e) {}
    } else if (m.t === 'close') close();
  });
  port.onDisconnect.addListener(close);
});

// Reloading or updating the extension cuts off the copy of wheel-obs.js already running in an
// open wheel, and the browser doesn't start a new one until the page is refreshed. Start it again
// in any open wheel, so the OBS overlays keep working without refreshing Stream Cards.
chrome.runtime.onInstalled.addListener(async () => {
  if (!chrome.scripting) return;
  let tabs = [];
  try { tabs = await chrome.tabs.query({ url: ['https://app.pggst.com/*', 'https://*.streamcards.net/*'] }); } catch (e) { return; }
  for (const tab of tabs) {
    try {
      const found = await chrome.scripting.executeScript({ target: { tabId: tab.id, allFrames: true }, func: () => location.href });
      const frameIds = found.filter((r) => /^https:\/\/(app\.pggst\.com|([\w-]+\.)?streamcards\.net)\/wheel\//.test(r.result || '')).map((r) => r.frameId);
      if (frameIds.length) await chrome.scripting.executeScript({ target: { tabId: tab.id, frameIds }, files: ['wheel-obs.js'] });
    } catch (e) {}
  }
});
