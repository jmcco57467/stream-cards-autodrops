const nameInput = document.getElementById('name');
const addButton = document.getElementById('add');
const hint = document.getElementById('hint');
const list = document.getElementById('list');
const send = document.getElementById('send');
const cooldown = document.getElementById('cooldown');
const settings = document.getElementById('settings');

const BUFFER_MS = 3000; // matches background.js
let confirmUntil = 0;   // sending early needs a second click within a few seconds

const clean = (s) => s.trim().replace(/^@/, '').toLowerCase();

function editButton() {
  const edit = document.createElement('button');
  edit.className = 'edit';
  edit.title = 'Change the cooldown and each creator\'s command';
  edit.innerHTML = '<img src="icons/edit.png" alt="Edit">';
  edit.onclick = () => (settings.hidden ? openSettings() : closeSettings());
  return edit;
}

function field(labelText, input) {
  const label = document.createElement('label');
  label.className = 'field';
  const span = document.createElement('span');
  span.textContent = labelText;
  label.append(span, input);
  return label;
}

function closeSettings() {
  settings.hidden = true;
  settings.replaceChildren();
}

// Opens a box under the timer to change the cooldown and every creator's command.
async function openSettings() {
  const { minutes = 10, creators = {} } = await browser.storage.local.get(['minutes', 'creators']);

  const minutesInput = document.createElement('input');
  minutesInput.type = 'number';
  minutesInput.min = '1';
  minutesInput.max = '1440';
  minutesInput.className = 'minutes';
  minutesInput.value = minutes;

  const commandInputs = {};
  const commandFields = Object.keys(creators).map((n) => {
    const input = document.createElement('input');
    input.className = 'command';
    input.maxLength = 500;
    input.spellcheck = false;
    input.placeholder = '!loot';
    input.value = creators[n].command || '!loot';
    commandInputs[n] = input;
    return field(n, input);
  });

  const save = () => {
    const m = Number(minutesInput.value);
    const commands = Object.fromEntries(Object.entries(commandInputs).map(([n, input]) => [n, input.value]));
    browser.runtime.sendMessage({ action: 'setSettings', minutes: m >= 1 && m <= 1440 ? m : undefined, commands });
    closeSettings();
  };
  for (const input of [minutesInput, ...Object.values(commandInputs)]) {
    input.onkeydown = (e) => {
      if (e.key === 'Enter') save();
      if (e.key === 'Escape') closeSettings();
    };
  }

  const saveButton = Object.assign(document.createElement('button'), { textContent: 'Save', className: 'save' });
  const cancelButton = Object.assign(document.createElement('button'), { textContent: 'Cancel' });
  saveButton.onclick = save;
  cancelButton.onclick = closeSettings;
  const buttons = document.createElement('div');
  buttons.className = 'panel-buttons';
  buttons.append(cancelButton, saveButton);

  const commandsLabel = document.createElement('div');
  commandsLabel.className = 'label';
  commandsLabel.textContent = commandFields.length ? 'Command per creator' : 'Add creators to set their commands';

  settings.replaceChildren(field('Cooldown (min)', minutesInput), commandsLabel, ...commandFields, buttons);
  settings.hidden = false;
  minutesInput.focus();
  minutesInput.select();
}

// Redraws the single countdown at the top and the send button's colour.
async function tick() {
  const { lastSent = 0, minutes = 10, sending = false, creators = {} } =
    await browser.storage.local.get(['lastSent', 'minutes', 'sending', 'creators']);
  const left = lastSent ? lastSent + minutes * 60000 + BUFFER_MS - Date.now() : 0;
  const ready = left <= 0;

  // Build the pieces once, then only change their text, so the edit button stays clickable.
  if (!cooldown.querySelector('.time')) {
    const label = document.createElement('span');
    label.className = 'small label-text';
    const time = document.createElement('span');
    time.className = 'time';
    cooldown.replaceChildren(label, time, editButton());
  }
  const label = cooldown.querySelector('.label-text');
  const time = cooldown.querySelector('.time');
  if (sending) { label.textContent = 'Sending…'; time.textContent = ''; }
  else if (ready) { label.textContent = ''; time.textContent = 'Ready for drops'; }
  else {
    const secs = Math.ceil(left / 1000);
    label.textContent = 'next drop in';
    time.textContent = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
  }
  cooldown.classList.toggle('ready', ready && !sending);

  const count = Object.keys(creators).length;
  const custom = Object.values(creators).some((c) => c.command);
  send.classList.toggle('ready', ready && !sending && count > 0);
  send.disabled = sending || count === 0;
  if (!confirmUntil || Date.now() > confirmUntil) {
    confirmUntil = 0;
    send.textContent = sending ? 'Sending…'
      : count ? `Send ${custom ? 'commands' : '!loot'} to all (${count})` : 'Add a creator first';
  }
}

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
  const { creators = {} } = await browser.storage.local.get('creators');
  try { live = await SCLive.get(Object.keys(creators)); } catch (e) { return; }
  document.querySelectorAll('.live-dot').forEach(markDot);
}

async function renderList() {
  const { creators = {} } = await browser.storage.local.get('creators');
  list.replaceChildren();
  const names = Object.keys(creators);
  if (!names.length) {
    const empty = document.createElement('div');
    empty.className = 'empty';
    empty.textContent = 'No creators yet.';
    list.append(empty);
  }
  for (const n of names) {
    const row = document.createElement('div');
    row.className = 'row';
    row.dataset.name = n;
    const info = document.createElement('span');
    info.append(liveDot(n), n);
    if (creators[n].command) {
      const cmd = document.createElement('span');
      cmd.className = 'cmd';
      cmd.textContent = creators[n].command;
      info.append(cmd);
    }
    if (creators[n].skipped) {
      const skip = document.createElement('span');
      skip.className = 'cmd';
      skip.textContent = 'offline, skipped';
      skip.title = '"Enable only when live" is on for this creator, and they weren\'t live at the last send.';
      info.append(skip);
    }
    if (creators[n].error) {
      const err = document.createElement('span');
      err.className = 'err';
      err.textContent = creators[n].error;
      info.append(err);
    }
    const remove = document.createElement('button');
    remove.textContent = 'Remove';
    remove.onclick = () => browser.runtime.sendMessage({ action: 'remove', name: n });
    row.append(info, remove);
    list.append(row);
  }
}

function addCreator() {
  const name = clean(nameInput.value);
  if (!/^[a-z0-9_]{3,25}$/.test(name)) { hint.textContent = 'That doesn\'t look like a Twitch username.'; return; }
  browser.runtime.sendMessage({ action: 'add', name });
  nameInput.value = '';
  hint.textContent = `Added ${name}. Their chat opens in a pinned tab. Leave it open.`;
}

addButton.onclick = addCreator;
nameInput.onkeydown = (e) => { if (e.key === 'Enter') addCreator(); };

send.onclick = async () => {
  const { lastSent = 0, minutes = 10 } = await browser.storage.local.get(['lastSent', 'minutes']);
  const early = lastSent && Date.now() < lastSent + minutes * 60000 + BUFFER_MS;
  if (early && Date.now() > confirmUntil) {
    confirmUntil = Date.now() + 4000;
    send.textContent = 'Cooldown not over. Click again to send anyway';
    return;
  }
  confirmUntil = 0;
  browser.runtime.sendMessage({ action: 'sendAll' });
};

browser.storage.onChanged.addListener((changes) => {
  if (Object.keys(changes).every((k) => k === 'liveIds')) return; // just the live lookup saving its list
  renderList();
  tick();
  if (changes.creators) checkLive();
});
setInterval(tick, 1000);
setInterval(checkLive, 60000);

(async () => {
  // On Android this popup opens as its own tab, so look for the Stream Cards tab
  // used most recently instead of the active one.
  const [tab] = (await browser.tabs.query({ url: ['https://app.pggst.com/*', 'https://*.streamcards.net/*'] }))
    .sort((a, b) => (b.lastAccessed || 0) - (a.lastAccessed || 0));
  let detected = null;
  if (tab) try { detected = (await browser.tabs.sendMessage(tab.id, { action: 'getCreator' }))?.name; } catch {}
  const { creators = {} } = await browser.storage.local.get('creators');

  if (detected && !creators[detected]) {
    nameInput.value = detected;
    hint.textContent = 'Detected from this page. Press Add to include them.';
  } else if (detected) {
    hint.textContent = `${detected} (this page) is already in your list.`;
  } else {
    hint.textContent = 'Open a creator\'s card shop on Stream Cards, or type their Twitch name.';
  }
  renderList();
  tick();
  checkLive();
})();
