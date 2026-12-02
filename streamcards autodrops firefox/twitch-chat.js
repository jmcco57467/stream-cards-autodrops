// Runs in the Twitch popout chat tab. Types a message into the chat box and sends it,
// using the Twitch account you're already logged in with.

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitFor(selector, timeout = 20000) {
  for (let t = 0; t < timeout; t += 250) {
    const el = document.querySelector(selector);
    if (el) return el;
    await sleep(250);
  }
  return null;
}

function typeInto(input, text) {
  input.focus();
  if (input.tagName === 'TEXTAREA' || input.tagName === 'INPUT') {
    // React ignores plain .value writes, so go through the native setter.
    const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), 'value').set;
    setter.call(input, text);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    return;
  }
  // Twitch's current chat box is a rich-text editor.
  document.execCommand('selectAll', false);
  document.execCommand('insertText', false, text);
  if (!input.textContent.includes(text)) {
    input.dispatchEvent(new InputEvent('beforeinput', {
      inputType: 'insertText', data: text, bubbles: true, cancelable: true,
    }));
  }
}

// Ask twitch-socket.js (running in the page) to send through Twitch's chat connection.
// Resolves { ok, why }: why is 'none' (not connected yet), 'guest' (only a read-only
// connection), 'notice:<Twitch's reason>', 'noanswer' or 'closed'.
function sendViaSocket(channel, text) {
  return new Promise((resolve) => {
    const id = Math.random().toString(36).slice(2);
    const finish = (r) => { window.removeEventListener('message', onMessage); clearTimeout(timer); resolve(r); };
    const onMessage = (e) => {
      if (e.source === window && e.data?.type === 'SCM_SENT' && e.data.id === id) finish({ ok: !!e.data.ok, why: e.data.why || '' });
    };
    const timer = setTimeout(() => finish({ ok: false, why: 'noanswer' }), 4000);
    window.addEventListener('message', onMessage);
    window.postMessage({ type: 'SCM_SEND', id, channel, text }, '*');
  });
}

async function send(text, channel) {
  // A random 1-40 ms pause first, so messages don't go out on exactly the same timing every time.
  await sleep(1 + Math.floor(Math.random() * 40));
  const input = await waitFor('[data-a-target="chat-input"]');
  if (!input) return { ok: false, error: 'Chat box not found. Are you logged into Twitch in this browser?' };

  // The chat connection can take a moment to come up after the box appears, so wait a
  // little for it. Any other answer means type it in straight away instead.
  for (let attempt = 0; attempt < 4; attempt++) {
    const r = await sendViaSocket(channel, text);
    if (r.ok) return { ok: true };
    if (r.why.startsWith('notice:')) return { ok: false, error: `Twitch said: ${r.why.slice(7)}` };
    if (r.why !== 'none') break;
    await sleep(600);
  }

  // Fallback: type it into the chat box.
  typeInto(input, text);
  await sleep(400);

  const button = document.querySelector('[data-a-target="chat-send-button"]');
  if (button && !button.disabled) button.click();
  else input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, bubbles: true }));

  await sleep(800);
  const leftover = (input.value ?? input.textContent).trim();
  if (leftover === text) return { ok: false, error: 'Message was typed but not sent. Check the Twitch chat tab (chat rules or follower-only mode).' };
  return { ok: true };
}

browser.runtime.onMessage.addListener((msg, _sender, reply) => {
  if (msg.action !== 'send') return;
  const channel = (msg.channel || location.pathname.split('/')[2] || '').toLowerCase();
  send(msg.text, channel).then(reply, (e) => reply({ ok: false, error: String(e.message || e) }));
  return true;
});
