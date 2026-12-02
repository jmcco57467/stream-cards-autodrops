const nameInput = document.getElementById('name');
const hint = document.getElementById('hint');
const toggle = document.getElementById('toggle');
const status = document.getElementById('status');
const others = document.getElementById('others');
const stopAll = document.getElementById('stopAll');

const current = () => nameInput.value.trim().replace(/^@/, '').toLowerCase();

function ago(ms) {
  const min = Math.round((Date.now() - ms) / 60000);
  return min < 1 ? 'just now' : `${min} min ago`;
}

let editing = false; // don't redraw the popup under someone typing new settings

// A countdown to that creator's next drop (tick() keeps it current) plus an edit button.
function timer(name) {
  const wrap = document.createElement('span');
  wrap.className = 'timer-wrap';
  const el = document.createElement('span');
  el.className = 'timer';
  el.dataset.name = name;
  el.textContent = '…';
  const edit = document.createElement('button');
  edit.className = 'edit';
  edit.title = 'Change the timer or command for this creator';
  edit.innerHTML = '<img src="icons/edit.png" alt="Edit">';
  edit.onclick = () => editSettings(wrap, name);
  wrap.append(el, edit);
  return wrap;
}

function field(labelText, input) {
  const label = document.createElement('label');
  label.className = 'field';
  label.append(labelText, input);
  return label;
}

// Swaps the timer for a small box to change this creator's interval and command.
async function editSettings(wrap, name) {
  const { drops = {}, commands = {} } = await chrome.storage.local.get(['drops', 'commands']);
  editing = true;

  const minutes = document.createElement('input');
  minutes.type = 'number';
  minutes.min = '1';
  minutes.max = '1440';
  minutes.className = 'minutes';
  minutes.value = drops[name]?.minutes || 10;

  const command = document.createElement('input');
  command.className = 'command';
  command.maxLength = 500;
  command.spellcheck = false;
  command.placeholder = '!loot';
  command.value = commands[name] || '!loot';

  const close = () => { editing = false; render(); };
  const save = () => {
    const m = Number(minutes.value);
    chrome.runtime.sendMessage({
      action: 'setSettings', name, command: command.value,
      minutes: m >= 1 && m <= 1440 ? m : undefined,
    });
    close();
  };
  const saveButton = Object.assign(document.createElement('button'), { textContent: 'Save', className: 'save' });
  const cancelButton = Object.assign(document.createElement('button'), { textContent: 'Cancel' });
  saveButton.onclick = save;
  cancelButton.onclick = close;
  for (const input of [minutes, command]) {
    input.onkeydown = (e) => {
      if (e.key === 'Enter') save();
      if (e.key === 'Escape') close();
    };
  }

  const buttons = document.createElement('div');
  buttons.className = 'panel-buttons';
  buttons.append(cancelButton, saveButton);
  const panel = document.createElement('div');
  panel.className = 'edit-panel';
  panel.append(field('Every (min)', minutes), field('Command', command), buttons);
  wrap.replaceWith(panel);
  minutes.focus();
  minutes.select();
}

async function tick() {
  const alarms = await chrome.alarms.getAll();
  const { drops = {} } = await chrome.storage.local.get('drops');
  for (const el of document.querySelectorAll('.timer')) {
    const alarm = alarms.find((a) => a.name === `loot:${el.dataset.name}`);
    // No timer yet is normal while the very first !loot is still being sent.
    const starting = !alarm && !drops[el.dataset.name]?.lastSent;
    el.classList.toggle('missing', !alarm && !starting);
    if (starting) { el.textContent = 'starting…'; continue; }
    if (!alarm) { el.textContent = 'timer stopped'; continue; }
    const secs = Math.max(0, Math.round((alarm.scheduledTime - Date.now()) / 1000));
    el.textContent = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
  }
}

setInterval(tick, 1000);

// ---------- red dot for creators who are live on Twitch right now ----------

let live = {}; // name -> viewers, for the ones who are live

function liveDot(name) {
  const dot = document.createElement('span');
  dot.className = 'live-dot';
  dot.dataset.name = name;
  markDot(dot);
  return dot;
}

function markDot(dot) {
  const viewers = live[dot.dataset.name];
  dot.hidden = viewers == null;
  dot.title = viewers == null ? '' : `Live now · ${viewers} watching`;
}

async function checkLive() {
  const { drops = {} } = await chrome.storage.local.get('drops');
  try { live = await SCLive.get(Object.keys(drops).filter((n) => drops[n].enabled)); } catch (e) { return; }
  document.querySelectorAll('.live-dot').forEach(markDot);
}

async function render() {
  if (editing) return;
  const { drops = {}, commands = {} } = await chrome.storage.local.get(['drops', 'commands']);
  const name = current();
  const drop = drops[name];
  const cmd = commands[name] || '!loot';

  toggle.disabled = !name;
  toggle.classList.toggle('on', !!drop?.enabled);
  toggle.textContent = drop?.enabled ? 'Creator autodrops ON (click to stop)' : 'Enable creator autodrops';

  status.classList.toggle('error', !!drop?.error);
  status.textContent = '';
  if (drop?.enabled && drop.error) status.textContent = drop.error;
  else if (drop?.enabled && drop.waiting) status.textContent = `Waiting for ${name} to go live ("Enable only when live" is on). Checks every minute.`;
  else if (drop?.enabled) {
    status.append(
      (drop.lastSent ? `Last ${cmd} sent ${ago(drop.lastSent)}` : `Sending first ${cmd}…`) + ' · next in ',
      timer(name),
    );
  }

  // Other creators that are still running.
  others.innerHTML = '';
  const rest = Object.keys(drops).filter((n) => n !== name && drops[n].enabled);
  if (rest.length) {
    const label = document.createElement('div');
    label.className = 'label';
    label.textContent = 'Also running';
    others.append(label);
  }
  for (const n of rest) {
    const row = document.createElement('div');
    row.className = 'row';
    const span = document.createElement('span');
    span.append(liveDot(n), n, ' ', drops[n].waiting ? 'waiting to go live' : timer(n));
    const stop = document.createElement('button');
    stop.textContent = 'Stop';
    stop.onclick = () => chrome.runtime.sendMessage({ action: 'disable', name: n });
    row.append(span, stop);
    others.append(row);
  }

  const running = Object.values(drops).filter((d) => d.enabled).length;
  stopAll.hidden = running === 0;
  stopAll.textContent = `Stop all autodrops (${running})`;
  tick();
}

stopAll.onclick = () => chrome.runtime.sendMessage({ action: 'disableAll' });

toggle.onclick = async () => {
  const name = current();
  if (!name) return;
  const { drops = {} } = await chrome.storage.local.get('drops');
  // Flip the button straight away; the background keeps working after the popup closes.
  const enabling = !drops[name]?.enabled;
  toggle.classList.toggle('on', enabling);
  toggle.textContent = enabling ? 'Creator autodrops ON (click to stop)' : 'Enable creator autodrops';
  chrome.runtime.sendMessage({ action: enabling ? 'enable' : 'disable', name });
};

nameInput.addEventListener('input', render);
chrome.storage.onChanged.addListener((changes) => {
  if (Object.keys(changes).every((k) => k === 'liveIds')) return; // just the live lookup saving its list
  render();
  if (changes.drops) checkLive();
});
setInterval(checkLive, 60000);
checkLive();

(async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  let detected = null;
  try { detected = (await chrome.tabs.sendMessage(tab.id, { action: 'getCreator' }))?.name; } catch {}

  if (detected) {
    nameInput.value = detected;
    hint.textContent = 'Detected from this page. You can edit it if it\'s wrong.';
  } else {
    hint.textContent = 'Open a creator\'s card shop on Stream Cards, or type their Twitch name.';
  }
  render();
})();
