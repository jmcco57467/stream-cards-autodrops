// The OBS / Streamlabs side of the wheel (see wheel-obs.js for the sending side).
// The popup's "Save overlay file" puts this script, the page and the user's key (window.SCW_KEY)
// into one file. Add #debug=1 to the file's address to see the connection status.
// The same script runs the prize card overlay (obs-card.html): only the card, no wheel video.
(() => {
  const SERVER = 'wss://0.peerjs.com/peerjs?key=peerjs';
  const ICE = [{ urls: 'stun:stun.l.google.com:19302' }];
  const P = new URLSearchParams(location.hash.slice(1) + '&' + location.search.slice(1));
  const KEY = String(window.SCW_KEY || P.get('k') || '').replace(/[^a-z0-9]/gi, '');
  const DEBUG = P.get('debug') === '1';
  const $ = (id) => document.getElementById(id);
  const rnd = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => (b % 36).toString(36)).join('');

  const msgEl = $('msg');
  const status = (t, always) => { msgEl.textContent = t; msgEl.hidden = !(DEBUG || always); };
  if (!KEY) { status('This overlay has no key. Save it again from the Stream Cards Autodrops popup (Spin the Wheel overlay).', true); return; }

  // The card overlay file (obs-card.html) has only the prize card: no video, no banner.
  const CARD_ONLY = !$('gl');

  // ---------- sizes ----------
  function fit() {
    if (CARD_ONLY) return;
    const box = $('box').getBoundingClientRect();
    $('stage').style.setProperty('--sc', (box.width / 1.3 / 640).toFixed(4));
    const gl = $('gl'), dpr = Math.min(2, devicePixelRatio || 1);
    const w = Math.max(1, Math.round(box.width * dpr));
    if (gl.width !== w) { gl.width = w; gl.height = w; }
  }
  addEventListener('resize', fit);
  fit();

  // ---------- drawing: picture (left half) + see-through-ness (right half) ----------
  const cv = $('gl'), vid = $('vid');
  const gl = cv ? cv.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false }) : null;
  let tex = null;
  if (CARD_ONLY) {} else if (gl) {
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, 'attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}'));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER,
      'precision mediump float;varying vec2 v;uniform sampler2D t;' +
      'void main(){vec2 a=vec2(v.x*.4995,v.y),b=vec2(.5005+v.x*.4995,v.y);' +
      'float al=clamp((texture2D(t,b).r-.03)/.97,0.,1.);vec3 c=texture2D(t,a).rgb;' +
      'gl_FragColor=vec4(min(c,vec3(al)),al);}'));
    gl.linkProgram(prog);
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.clearColor(0, 0, 0, 0);
  } else status('This browser source cannot draw the wheel (no WebGL). Turn on browser source hardware acceleration in OBS settings.', true);

  function render() {
    if (gl && vid.readyState >= 2 && vid.videoWidth) {
      try {
        gl.viewport(0, 0, cv.width, cv.height);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, vid);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      } catch (e) {}
    }
    if (vid.requestVideoFrameCallback) vid.requestVideoFrameCallback(render); else requestAnimationFrame(render);
  }
  if (vid) { if (vid.requestVideoFrameCallback) vid.requestVideoFrameCallback(render); else requestAnimationFrame(render); }

  // The card stays up when the wheel closes, so a stream break doesn't blank it.
  function blank() {
    if (CARD_ONLY) return;
    cv.classList.remove('on');
    $('banner').hidden = true;
    if (gl) { gl.clear(gl.COLOR_BUFFER_BIT); }
  }

  // ---------- prize card (card overlay file) ----------
  let cardSrc = '';
  function card(s) {
    const img = $('card');
    if (!img) return;
    const src = /^https:\/\//.test(s.img || '') ? s.img : '';
    // No card: "Current Prize:" with the coins or item amount, if that's the prize.
    const pz = $('prize'), txt = src ? '' : String(s.prize || '');
    if (pz) {
      if (txt) {
        pz.querySelector('b').textContent = txt;
        const ic = pz.querySelector('img'), u = /^(https:\/\/|data:image\/)/.test(s.icon || '') ? s.icon : '';
        if (ic) { if (u) { if (ic.getAttribute('src') !== u) ic.src = u; ic.hidden = false; } else { ic.removeAttribute('src'); ic.hidden = true; } }
      }
      pz.classList.toggle('on', !!txt);
    }
    if (src === cardSrc) return;
    cardSrc = src;
    if (!src) { img.classList.remove('on'); return; } // no card picked (or the prize isn't a card)
    const pre = new Image();
    pre.onload = () => {
      if (cardSrc !== src) return;
      img.classList.remove('on');
      setTimeout(() => { if (cardSrc !== src) return; img.src = src; img.classList.add('on'); }, img.getAttribute('src') ? 250 : 0);
    };
    pre.src = src;
  }

  // ---------- winner banner ----------
  function banner(s) {
    if (CARD_ONLY) return;
    $('bName').textContent = s.name || '';
    $('bSub').textContent = s.sub || '';
    $('bPrizeTxt').textContent = s.prizeTxt || '';
    const img = $('bPrizeImg');
    if (/^https:\/\//.test(s.prizeImg || '')) img.src = s.prizeImg; else img.removeAttribute('src');
    $('bPrize').hidden = !s.prize;
    const b = $('banner');
    if (s.open && b.hidden) { b.hidden = false; b.style.animation = 'none'; void b.offsetWidth; b.style.animation = ''; }
    else if (!s.open) b.hidden = true;
  }

  // ---------- connection ----------
  const WHEEL = 'scwheel-' + KEY;
  const myId = 'scwobs-' + KEY + '-' + rnd(6);
  let ws = null, beat = 0, pc = null, waitT = 0, retryT = 0;

  function send(o) { try { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); } catch (e) {} }

  function hangUp() {
    clearTimeout(waitT);
    if (pc) { try { pc.close(); } catch (e) {} pc = null; }
    blank();
  }
  function retry(ms) { clearTimeout(retryT); retryT = setTimeout(call, ms); }

  const gathered = (c) => new Promise((res) => {
    if (c.iceGatheringState === 'complete') return res();
    const t = setTimeout(res, 3000);
    c.addEventListener('icegatheringstatechange', () => { if (c.iceGatheringState === 'complete') { clearTimeout(t); res(); } });
  });

  async function call() {
    hangUp();
    if (!ws || ws.readyState !== 1) return;
    status('Looking for the wheel… (open Spin the Wheel in Stream Cards)');
    const c = pc = new RTCPeerConnection({ iceServers: ICE });
    if (!CARD_ONLY) c.addTransceiver('video', { direction: 'recvonly' });
    const dc = c.createDataChannel('state');
    dc.onmessage = (e) => { let s; try { s = JSON.parse(e.data); } catch (x) { return; } if (s && s.t === 'banner') banner(s); else if (s && s.t === 'card') card(s); };
    c.ontrack = (e) => { if (!vid) return; vid.srcObject = e.streams[0] || new MediaStream([e.track]); vid.play().catch(() => {}); };
    c.onconnectionstatechange = () => {
      if (c !== pc) return;
      if (c.connectionState === 'connected') { clearTimeout(waitT); if (cv) cv.classList.add('on'); status('Connected to the wheel'); }
      else if (c.connectionState === 'failed' || c.connectionState === 'closed') retry(2000);
      else if (c.connectionState === 'disconnected') { clearTimeout(waitT); waitT = setTimeout(() => { if (c === pc && c.connectionState !== 'connected') retry(500); }, 4000); }
    };
    await c.setLocalDescription(await c.createOffer());
    await gathered(c);
    if (c !== pc) return;
    c._id = 'mc_' + rnd(8);
    send({ type: 'OFFER', dst: WHEEL, payload: { sdp: c.localDescription.toJSON(), type: 'media', connectionId: c._id, at: Date.now() } });
    waitT = setTimeout(() => { if (c === pc && c.connectionState !== 'connected') retry(500); }, 8000);
  }

  function connect() {
    status('Connecting…');
    ws = new WebSocket(SERVER + '&id=' + encodeURIComponent(myId) + '&token=' + rnd(10) + '&version=1.5.4');
    ws.onmessage = async (e) => {
      let d; try { d = JSON.parse(e.data); } catch (x) { return; }
      if (d.type === 'OPEN') call();
      else if (d.type === 'ANSWER' && d.src === WHEEL && pc && d.payload && d.payload.sdp && d.payload.connectionId === pc._id) {
        try { await pc.setRemoteDescription(d.payload.sdp); } catch (x) { retry(2000); }
      } else if (d.type === 'EXPIRE' || (d.type === 'LEAVE' && d.src === WHEEL)) { hangUp(); retry(3000); }
    };
    ws.onopen = () => { clearInterval(beat); beat = setInterval(() => send({ type: 'HEARTBEAT' }), 5000); };
    ws.onclose = () => { clearInterval(beat); ws = null; hangUp(); status('Connection lost, trying again…'); setTimeout(connect, 4000); };
    ws.onerror = () => {};
  }
  connect();
  // Keep trying while the wheel isn't open (each try is one short message).
  setInterval(() => { if (ws && ws.readyState === 1 && (!pc || !['connected', 'connecting', 'new'].includes(pc.connectionState))) call(); }, 10000);
})();
