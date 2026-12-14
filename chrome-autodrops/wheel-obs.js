// Spin the Wheel overlay for OBS / Streamlabs: sends the live wheel from this browser to the
// overlay file the user saves from the popup (wheel-popup.js builds it from obs-wheel.html and
// obs-wheel.js), so the stream shows only the wheel, with a see-through background.
// Off until the user saves an overlay file (or turns it on in the popup).
// Runs inside the wheel's page (app.pggst.com/wheel/... or streamcards.net/wheel/..., the frame Stream Cards opens).
// How: the wheel is drawn on one canvas (#wheel). Each frame it is copied onto a canvas twice as
// wide: the picture on the left and its see-through-ness (as grey) on the right, because video
// has no see-through part; the OBS page puts the two back together. That video goes straight
// from this browser to OBS on this computer (WebRTC). Only the short setup messages to find each
// other go through the free PeerJS server (0.peerjs.com), under a private key kept in the
// extension. The winner banner is sent alongside as text, and so is the prize card's picture
// (for the separate card overlay file, which gets no video).
(() => {
  if (window.__scWheelObs) return;
  window.__scWheelObs = true;

  const SERVER = 'wss://0.peerjs.com/peerjs?key=peerjs';
  const ICE = [{ urls: 'stun:stun.l.google.com:19302' }];
  const SIZE = 720; // each half of the video
  const rnd = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => (b % 36).toString(36)).join('');

  // This user's private key (made by the popup with the overlay file) and the on/off switch.
  async function settings() {
    const { wheelObsKey, wheelObsOn } = await chrome.storage.local.get(['wheelObsKey', 'wheelObsOn']);
    return { key: /^[a-z0-9]{12,40}$/.test(wheelObsKey || '') ? wheelObsKey : '', on: !!wheelObsOn };
  }
  // Switched on or off, or a new key: start, stop or reconnect.
  chrome.storage.onChanged.addListener((ch, area) => {
    if (area !== 'local' || !(ch.wheelObsKey || ch.wheelObsOn)) return;
    for (const id of [...peers.keys()]) { if (ws) send({ type: 'LEAVE', dst: id }); drop(id); }
    if (ws) { try { ws.close(); } catch (e) {} } else connect();
  });

  // ---------- the video: picture | see-through-ness ----------
  let pack = null, g = null, mask = null, m = null, stream = null;
  function makeVideo() {
    pack = document.createElement('canvas');
    pack.width = SIZE * 2; pack.height = SIZE;
    g = pack.getContext('2d', { alpha: false });
    mask = document.createElement('canvas');
    mask.width = SIZE; mask.height = SIZE;
    m = mask.getContext('2d');
    draw();
    stream = pack.captureStream(60);
    requestAnimationFrame(loop);
  }
  function draw() {
    const src = document.getElementById('wheel');
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#000';
    g.fillRect(0, 0, SIZE * 2, SIZE);
    if (!src || !src.width) return;
    g.drawImage(src, 0, 0, SIZE, SIZE);
    m.globalCompositeOperation = 'source-over';
    m.clearRect(0, 0, SIZE, SIZE);
    m.drawImage(src, 0, 0, SIZE, SIZE);
    m.globalCompositeOperation = 'source-in';
    m.fillStyle = '#fff';
    m.fillRect(0, 0, SIZE, SIZE);
    g.drawImage(mask, SIZE, 0);
  }
  function loop() {
    if ([...peers.values()].some((p) => p.video)) draw();
    requestAnimationFrame(loop);
  }

  // ---------- the prize card (for the card overlay file) ----------
  // The wheel's Prize panel shows the card the winner gets (Prize > Card). Its picture is sent as
  // a link; the card overlay shows it by itself and swaps it when you pick the next card.
  // With coins or the streamer's own item as the prize, the amount and name go instead
  // ("1,000 Coins", "10 StankCoin"). The amount is the one picked in the Prize panel (saved by the
  // wheel as localStorage pzk_wheel), even while the wheel's own prize line says "Off" (e.g. more
  // coins picked than bought, or the item not loaded yet).
  function cardState() {
    const kit = document.getElementById('pzKit');
    const tab = kit && kit.querySelector('[data-pk][aria-selected="true"], [data-pk].on');
    const kind = tab ? tab.dataset.pk : '';
    const img = kind === 'card' && kit.querySelector('.pzk-pic.card img');
    const src = img && img.getAttribute('src') ? img.src : '';
    let prize = '';
    if (kind === 'coins' || kind === 'item') {
      const line = (document.getElementById('prizeState')?.textContent || '').trim().match(/^([\d.,]+)\s+(.+)$/);
      let n = 0;
      try { const st = JSON.parse(localStorage.getItem('pzk_wheel') || 'null'); n = Math.round(+(st && st[kind === 'coins' ? 'cq' : 'iq']) || 0); } catch (e) {}
      if (!(n > 0)) { const b = kit.querySelector('.pzk-amts button[aria-checked="true"]'); n = b ? +b.dataset.n || 0 : 0; }
      if (!(n > 0) && line) n = +line[1].replace(/[^\d]/g, '') || 0;
      let name = kind === 'coins' ? 'Coins' : '';
      if (kind === 'item') {
        const b = kit.querySelector('.pzk-tx b');
        name = line ? line[2] : (b && !kit.querySelector('.pzk-amts') ? '' : (b ? b.textContent.trim() : ''));
      }
      if (n > 0 && name) prize = n.toLocaleString('en-US') + ' ' + name;
    }
    // Its picture as the Prize panel shows it: the streamer's item, or the site's coin.
    const pic = prize && kit.querySelector('.pzk-pic img');
    const icon = pic && pic.getAttribute('src') ? smallPic(pic) : '';
    return { t: 'card', img: /^https:\/\//.test(src) ? src : '', prize, icon };
  }
  // A link goes as it is. A picture kept inside the page (data:) can be too big for one message,
  // so a big one is made smaller first (once per picture).
  const shrunk = new Map();
  function smallPic(pic) {
    const u = pic.src;
    if (/^https:\/\//.test(u)) return u;
    if (!/^data:image\//.test(u)) return '';
    if (u.length < 120000) return u;
    if (shrunk.has(u)) return shrunk.get(u);
    if (!pic.complete || !pic.naturalWidth) return '';
    let out = '';
    try {
      const k = Math.min(1, 400 / Math.max(pic.naturalWidth, pic.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(pic.naturalWidth * k)); c.height = Math.max(1, Math.round(pic.naturalHeight * k));
      c.getContext('2d').drawImage(pic, 0, 0, c.width, c.height);
      out = c.toDataURL('image/webp', 0.85);
      if (!/^data:image\/webp/.test(out)) out = c.toDataURL('image/png');
      if (out.length >= 200000) out = '';
    } catch (e) { out = ''; }
    shrunk.set(u, out);
    return out;
  }
  let lastCard = '';
  function sendCard(force) {
    const s = JSON.stringify(cardState());
    if (!force && s === lastCard) return;
    lastCard = s;
    for (const p of peers.values()) if (p.dc && p.dc.readyState === 'open') try { p.dc.send(s); } catch (e) {}
  }
  setInterval(() => { if (peers.size) sendCard(); }, 1000);

  // ---------- the winner banner, as text ----------
  function bannerState() {
    const b = document.getElementById('banner');
    const txt = (id) => (document.getElementById(id)?.textContent || '').trim();
    const pz = document.getElementById('bPrize');
    const img = document.getElementById('bPrizeImg');
    return {
      t: 'banner',
      open: !!(b && !b.hidden),
      name: txt('bName'), sub: txt('bSub'),
      prize: !!(pz && !pz.hidden), prizeTxt: txt('bPrizeTxt'),
      prizeImg: img && img.getAttribute('src') ? img.src : '',
    };
  }
  let lastBanner = '';
  function sendBanner(force) {
    const s = JSON.stringify(bannerState());
    if (!force && s === lastBanner) return;
    lastBanner = s;
    for (const p of peers.values()) if (p.dc && p.dc.readyState === 'open') try { p.dc.send(s); } catch (e) {}
  }
  function watchBanner() {
    const b = document.getElementById('banner');
    if (!b) { setTimeout(watchBanner, 500); return; }
    new MutationObserver(() => sendBanner()).observe(b, { attributes: true, childList: true, subtree: true, characterData: true });
  }

  // ---------- connections ----------
  const peers = new Map(); // OBS page id -> { pc, dc }
  let ws = null, myId = '', beat = 0;

  function drop(id) {
    const p = peers.get(id);
    if (!p) return;
    peers.delete(id);
    try { p.pc.close(); } catch (e) {}
  }

  const gathered = (pc) => new Promise((res) => {
    if (pc.iceGatheringState === 'complete') return res();
    const t = setTimeout(res, 3000);
    pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); res(); } });
  });

  async function answer(src, pl) {
    const offer = pl && pl.sdp;
    if (!/^scwobs-/.test(src) || !offer || offer.type !== 'offer') return;
    if (Math.abs(Date.now() - (+pl.at || 0)) > 15000) return; // an old request that waited on the server
    drop(src);
    // The card overlay asks for no video, only the card link.
    const video = /\bm=video\b/.test(offer.sdp || '');
    if (video && !stream) makeVideo();
    const pc = new RTCPeerConnection({ iceServers: ICE });
    const p = { pc, dc: null, video };
    peers.set(src, p);
    const sender = video ? pc.addTrack(stream.getVideoTracks()[0], stream) : null;
    pc.ondatachannel = (e) => {
      p.dc = e.channel;
      p.dc.onopen = () => { sendBanner(true); sendCard(true); };
    };
    pc.onconnectionstatechange = () => {
      if (['failed', 'closed'].includes(pc.connectionState)) drop(src);
      if (pc.connectionState === 'connected' && sender) {
        try {
          const prm = sender.getParameters();
          prm.encodings = prm.encodings && prm.encodings.length ? prm.encodings : [{}];
          prm.encodings[0].maxBitrate = 8000000;
          prm.encodings[0].maxFramerate = 60;
          prm.degradationPreference = 'maintain-resolution';
          sender.setParameters(prm).catch(() => {});
        } catch (e) {}
      }
    };
    await pc.setRemoteDescription(offer);
    await pc.setLocalDescription(await pc.createAnswer());
    await gathered(pc);
    if (peers.get(src) !== p) return;
    // No way to connect at all: the browser's WebRTC setting blocks it (Opera: "Disable non-proxied UDP").
    if (!/a=candidate/.test(pc.localDescription.sdp)) badge('blocked');
    send({ type: 'ANSWER', dst: src, payload: { sdp: pc.localDescription.toJSON(), type: 'media', connectionId: pl.connectionId } });
  }

  function send(o) { if (ws) ws.send(JSON.stringify(o)); }

  // The server connection runs in the extension's background (background.js), where the Stream
  // Cards page's security rules don't apply. Without the extension (test pages) it opens here.
  function openLink(url, onMsg, onClose) {
    let dead = false;
    const end = () => { if (!dead) { dead = true; onClose(); } };
    if (window.chrome && chrome.runtime && chrome.runtime.connect) {
      try {
        const port = chrome.runtime.connect({ name: 'obs-sig' });
        port.onMessage.addListener((m) => { if (m && m.t === 'msg') onMsg(m.data); else if (m && m.t === 'closed') { try { port.disconnect(); } catch (e) {} end(); } });
        port.onDisconnect.addListener(end);
        port.postMessage({ t: 'open', url });
        return {
          send: (s) => { if (!dead) try { port.postMessage({ t: 'send', data: s }); } catch (e) { end(); } },
          close: () => { try { port.postMessage({ t: 'close' }); port.disconnect(); } catch (e) {} end(); },
        };
      } catch (e) {}
    }
    const w = new WebSocket(url);
    let hb = 0;
    w.onmessage = (e) => onMsg(e.data);
    w.onopen = () => { hb = setInterval(() => { try { w.send('{"type":"HEARTBEAT"}'); } catch (e) {} }, 5000); };
    w.onclose = () => { clearInterval(hb); end(); };
    w.onerror = () => {};
    return { send: (s) => { try { if (w.readyState === 1) w.send(s); } catch (e) {} }, close: () => { try { w.close(); } catch (e) {} end(); } };
  }

  let starting = false;
  async function connect() {
    if (ws || starting) return;
    starting = true;
    let s;
    try { s = await settings(); } finally { starting = false; }
    if (!s.on || !s.key || ws) { badge('none'); return; }
    myId = 'scwheel-' + s.key;
    badge('connecting');
    const link = openLink(SERVER + '&id=' + encodeURIComponent(myId) + '&token=' + rnd(10) + '&version=1.5.4', (data) => {
      let d; try { d = JSON.parse(data); } catch (x) { return; }
      if (d.type === 'OPEN') badge('ready');
      else if (d.type === 'OFFER' && d.payload) answer(d.src, d.payload).catch(() => drop(d.src));
      else if (d.type === 'LEAVE') drop(d.src);
      else if (d.type === 'ID-TAKEN') { badge('taken'); link.close(); } // an older wheel is still open: try again shortly
      else if (d.type === 'ERROR') badge('error');
    }, () => {
      if (ws === link) ws = null;
      settings().then((s) => {
        if (!s.on || !s.key) { badge('none'); return; }
        badge('off');
        setTimeout(connect, 4000);
      });
    });
    ws = link;
  }

  // A small sign on the wheel page (in your browser only) so you can see the OBS link working.
  let chip = null;
  function badge(state) {
    lastState = state;
    if (state === 'none') { if (chip) { chip.remove(); chip = null; } return; } // overlay switched off: no sign
    if (!chip) {
      if (!document.body) return;
      chip = document.createElement('div');
      chip.setAttribute('style', 'position:fixed;left:8px;bottom:8px;z-index:2147483647;padding:4px 9px;border-radius:999px;' +
        'font:700 11px/1.2 system-ui,sans-serif;color:#fff;background:rgba(0,0,0,.55);border:1px solid rgba(255,255,255,.2);pointer-events:none');
      document.body.appendChild(chip);
    }
    const up = [...peers.values()].filter((p) => p.pc.connectionState === 'connected');
    const what = [up.some((p) => p.video) && 'the wheel', up.some((p) => !p.video) && 'the prize card'].filter(Boolean).join(' and ');
    const t = up.length ? ['#3ee07a', 'OBS: showing ' + what] : {
      connecting: ['#ffc83a', 'OBS: connecting…'], ready: ['#3ec8ff', 'OBS: ready, waiting for the browser source'],
      taken: ['#ffc83a', 'OBS: another wheel is still open, retrying…'], error: ['#ff6b6b', 'OBS: relay error, retrying…'],
      off: ['#ff6b6b', 'OBS: relay not reachable, retrying…'],
      blocked: ['#ff6b6b', 'OBS: blocked by the browser. Settings > Privacy and security > WebRTC: pick "Default public interface only"'],
    }[state] || ['#3ec8ff', 'OBS: ready, waiting for the browser source'];
    chip.innerHTML = '<span style="color:' + t[0] + '">●</span> ' + t[1];
  }
  let lastState = 'none';
  setInterval(() => badge(lastState), 2000);

  // Tell the OBS pages when the wheel closes, so they wait quietly for the next one.
  addEventListener('pagehide', () => { for (const id of peers.keys()) send({ type: 'LEAVE', dst: id }); });

  watchBanner();
  connect();
})();
