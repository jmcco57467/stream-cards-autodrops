// Runs one repeating alarm per enabled creator. Each time it fires, it makes sure a
// pinned Twitch popout chat tab is open for that creator and asks it to post their
// command (!loot unless changed in the popup).

// The bot's cooldown is exactly 10 minutes by default (editable per creator in the popup);
// wait 3 seconds extra so we never land early.
const DEFAULT_MINUTES = 10;
const BUFFER_MINUTES = 3 / 60;
const periodFor = (drop) => (drop?.minutes || DEFAULT_MINUTES) + BUFFER_MINUTES;

// Each creator's chat command, kept even after their autodrops are turned off.
const DEFAULT_COMMAND = '!loot';
const cleanCommand = (s) => String(s || '').replace(/[\r\n]+/g, ' ').trim().slice(0, 500);

async function commandFor(name) {
  const { commands = {} } = await chrome.storage.local.get('commands');
  return commands[name] || DEFAULT_COMMAND;
}

async function setCommand(name, command) {
  const { commands = {} } = await chrome.storage.local.get('commands');
  if (command && command !== DEFAULT_COMMAND) commands[name] = command;
  else delete commands[name];
  await chrome.storage.local.set({ commands });
}

// "Enable only when live" (the switch on the creator's shop): only send while they're live.
importScripts('live-status.js');
const WATCH = 'liveWatch'; // checks every minute for creators waiting to go live

// The switch is saved under the name the shop shows (the creator's Stream Cards name), while
// Autodrops knows them by their Twitch name; those can differ (e.g. "squash" and "squashj_sh"),
// so both are matched through the creator's Twitch ID.
async function liveOnlyNames(name) {
  const { liveOnly = {} } = await chrome.storage.local.get('liveOnly');
  const keys = Object.keys(liveOnly).filter((k) => liveOnly[k]);
  if (liveOnly[name]) return [name];
  if (!keys.length) return [];
  let ids = {};
  try { ids = await SCLive.idOf([name, ...keys]); } catch (e) {}
  const id = ids[SCLive.clean(name)];
  return id ? keys.filter((k) => ids[SCLive.clean(k)] === id) : [];
}

// true: send now. false: wait (they're offline, or it couldn't be checked yet: the watch
// checks again every minute, so an unanswered check only delays the drop, it never sends one
// to an offline creator).
async function liveOk(name) {
  const names = await liveOnlyNames(name);
  if (!names.length) return true;
  for (const n of [name, ...names]) {
    let live = null;
    try { live = await SCLive.isLive(n); } catch (e) {}
    if (live !== null) return live;
  }
  return false;
}

// Sends now, or marks the creator as waiting for them to go live.
async function dropNow(name) {
  if (!(await liveOk(name))) {
    await updateDrop(name, { waiting: true, error: null });
    await chrome.alarms.create(WATCH, { periodInMinutes: 1 });
    return false;
  }
  await updateDrop(name, { waiting: false });
  await sendLoot(name);
  return true;
}

// Once a waiting creator goes live (or the switch is turned off), send straight away and
// time the next drop from then.
async function checkWaiting() {
  const drops = await getDrops();
  const waiting = Object.keys(drops).filter((n) => drops[n].enabled && drops[n].waiting);
  if (!waiting.length) { await chrome.alarms.clear(WATCH); return; }
  for (const name of waiting) {
    if (!(await liveOk(name))) continue;
    await updateDrop(name, { waiting: false });
    await sendLoot(name);
    const drop = (await getDrops())[name];
    if (drop?.enabled) await chrome.alarms.create(alarmName(name), { periodInMinutes: periodFor(drop) });
  }
}

const alarmName = (name) => `loot:${name}`;
const chatUrl = (name) => `https://www.twitch.tv/popout/${name}/chat?popout=`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getDrops() {
  const { drops = {} } = await chrome.storage.local.get('drops');
  return drops;
}

async function updateDrop(name, patch) {
  const drops = await getDrops();
  if (patch === null) delete drops[name];
  else drops[name] = { ...drops[name], ...patch };
  await chrome.storage.local.set({ drops });
  syncKeepAwake(drops);
}

// Stop the computer sleeping while any autodrop is on. 'system' still lets the
// monitor turn off, which doesn't affect the drops.
function syncKeepAwake(drops) {
  if (Object.values(drops).some((d) => d.enabled)) chrome.power.requestKeepAwake('system');
  else chrome.power.releaseKeepAwake();
}

// Chrome can clear alarms when the extension is reloaded/updated or the browser restarts,
// so whenever the background wakes up, re-create any that are missing.
async function restore() {
  const drops = await getDrops();
  syncKeepAwake(drops);
  for (const [name, d] of Object.entries(drops)) {
    if (d.enabled && !(await chrome.alarms.get(alarmName(name)))) {
      await chrome.alarms.create(alarmName(name), { periodInMinutes: periodFor(d) });
    }
  }
  if (Object.values(drops).some((d) => d.enabled && d.waiting) && !(await chrome.alarms.get(WATCH))) {
    await chrome.alarms.create(WATCH, { periodInMinutes: 1 });
  }
}

restore();

function waitForLoad(tabId, timeout = 30000) {
  return new Promise((resolve) => {
    const done = () => { chrome.tabs.onUpdated.removeListener(listener); clearTimeout(timer); resolve(); };
    const listener = (id, info) => { if (id === tabId && info.status === 'complete') done(); };
    const timer = setTimeout(done, timeout);
    chrome.tabs.onUpdated.addListener(listener);
  });
}

async function findChatTab(name) {
  const tabs = await chrome.tabs.query({ url: `https://www.twitch.tv/popout/${name}/chat*` });
  return tabs[0] || null;
}

async function openChatTab(name) {
  const existing = await findChatTab(name);
  if (existing) {
    // Memory Saver may have put it to sleep; a sleeping tab can't send, so wake it.
    if (existing.discarded) {
      await chrome.tabs.reload(existing.id);
      await waitForLoad(existing.id);
    }
    chrome.tabs.update(existing.id, { autoDiscardable: false });
    return existing;
  }
  const tab = await chrome.tabs.create({ url: chatUrl(name), active: false, pinned: true });
  chrome.tabs.update(tab.id, { autoDiscardable: false });
  await updateDrop(name, { tabId: tab.id });
  await waitForLoad(tab.id);
  return tab;
}

async function sendLoot(name) {
  try {
    const tab = await openChatTab(name);
    const text = await commandFor(name);
    let res;
    // The chat page's script may still be starting up right after the tab loads.
    for (let attempt = 0; attempt < 6 && !res; attempt++) {
      try { res = await chrome.tabs.sendMessage(tab.id, { action: 'send', text, channel: name }); }
      catch { await sleep(2000); }
    }
    if (!res) res = { ok: false, error: 'Twitch chat tab did not respond.' };
    await updateDrop(name, res.ok ? { lastSent: Date.now(), error: null } : { error: res.error });
  } catch (e) {
    await updateDrop(name, { error: String(e.message || e) });
  }
}

async function enable(name) {
  await updateDrop(name, { enabled: true, error: null });
  await dropNow(name);
  // Start the clock from when the first !loot actually went out, not from the click.
  const drop = (await getDrops())[name];
  if (drop?.enabled) {
    await chrome.alarms.create(alarmName(name), { periodInMinutes: periodFor(drop) });
  }
}

// Change how often a creator gets !loot. The next drop is re-timed from the last one sent.
async function setMinutes(name, minutes) {
  await updateDrop(name, { minutes });
  const drop = (await getDrops())[name];
  if (!drop?.enabled) return;
  const period = periodFor(drop);
  const when = Math.max(Date.now() + 1000, (drop.lastSent || Date.now()) + period * 60000);
  await chrome.alarms.create(alarmName(name), { when, periodInMinutes: period });
}

async function disable(name) {
  const drops = await getDrops();
  await chrome.alarms.clear(alarmName(name));
  // Close the chat tab only if this extension opened it.
  const tabId = drops[name]?.tabId;
  if (tabId) chrome.tabs.remove(tabId).catch(() => {});
  await updateDrop(name, null);
}

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === WATCH) { checkWaiting(); return; }
  if (!alarm.name.startsWith('loot:')) return;
  const name = alarm.name.slice(5);
  const drops = await getDrops();
  if (drops[name]?.enabled) dropNow(name);
  else chrome.alarms.clear(alarm.name);
});

// Turning the switch off while a creator is waiting sends their drop right away.
chrome.storage.onChanged.addListener((ch, area) => { if (area === 'local' && ch.liveOnly) checkWaiting(); });

chrome.tabs.onRemoved.addListener(async (tabId) => {
  // Forget a closed chat tab; the next alarm opens a fresh one.
  const drops = await getDrops();
  for (const [name, d] of Object.entries(drops)) {
    if (d.tabId === tabId) await updateDrop(name, { tabId: null });
  }
});

chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  const name = msg.name?.toLowerCase();
  if (name && !/^[a-z0-9_]{3,25}$/.test(name)) return; // not a valid Twitch username
  if (msg.action === 'enable' && name) enable(name).then(() => reply(true));
  else if (msg.action === 'disable' && name) disable(name).then(() => reply(true));
  else if (msg.action === 'disableAll') {
    getDrops().then(async (drops) => {
      for (const n of Object.keys(drops)) await disable(n);
    }).then(() => reply(true));
  }
  else if (msg.action === 'setSettings' && name) {
    (async () => {
      if (msg.minutes >= 1 && msg.minutes <= 1440) await setMinutes(name, msg.minutes);
      if (typeof msg.command === 'string') await setCommand(name, cleanCommand(msg.command));
    })().then(() => reply(true));
  }
  else return;
  return true;
});

// Spin the Wheel overlay: connection relay for the wheel's frame.
importScripts('wheel-relay.js');
