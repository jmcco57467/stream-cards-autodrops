// Keeps a list of creators, each with a pinned Twitch popout chat tab. When you press
// "Send to all" in the popup, it posts each creator's command (!loot unless changed) in
// their chat. One shared cooldown tracks when the next drop is ready; the toolbar icon
// shows a badge then.

const DEFAULT_COMMAND = '!loot';
const cleanCommand = (s) => String(s || '').replace(/[\r\n]+/g, ' ').trim().slice(0, 500);
const DEFAULT_MINUTES = 10;
// The bot's cooldown is exactly 10 minutes; wait 3 seconds extra so we never land early.
const BUFFER_MS = 3000;

const chatUrl = (name) => `https://www.twitch.tv/popout/${name}/chat?popout=`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getState() {
  const { creators = {}, lastSent = 0, minutes = DEFAULT_MINUTES } =
    await chrome.storage.local.get(['creators', 'lastSent', 'minutes']);
  return { creators, lastSent, minutes };
}

async function updateCreator(name, patch) {
  const { creators } = await getState();
  if (patch === null) delete creators[name];
  else creators[name] = { ...creators[name], ...patch };
  await chrome.storage.local.set({ creators });
}

function waitForLoad(tabId, timeout = 30000) {
  return new Promise((resolve) => {
    const done = () => { chrome.tabs.onUpdated.removeListener(listener); clearTimeout(timer); resolve(); };
    const listener = (id, info) => { if (id === tabId && info.status === 'complete') done(); };
    const timer = setTimeout(done, timeout);
    chrome.tabs.onUpdated.addListener(listener);
  });
}

async function openChatTab(name) {
  const [existing] = await chrome.tabs.query({ url: `https://www.twitch.tv/popout/${name}/chat*` });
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
  await updateCreator(name, { tabId: tab.id });
  await waitForLoad(tab.id);
  return tab;
}

async function sendLoot(name) {
  try {
    const tab = await openChatTab(name);
    const text = (await getState()).creators[name]?.command || DEFAULT_COMMAND;
    let res;
    // The chat page's script may still be starting up right after the tab loads.
    for (let attempt = 0; attempt < 6 && !res; attempt++) {
      try { res = await chrome.tabs.sendMessage(tab.id, { action: 'send', text, channel: name }); }
      catch { await sleep(2000); }
    }
    if (!res) res = { ok: false, error: 'Twitch chat tab did not respond.' };
    await updateCreator(name, res.ok ? { lastSent: Date.now(), error: null } : { error: res.error });
  } catch (e) {
    await updateCreator(name, { error: String(e.message || e) });
  }
}

// The toolbar badge says "GO" once the cooldown is over.
async function scheduleReady() {
  const { lastSent, minutes } = await getState();
  const readyAt = lastSent + minutes * 60000 + BUFFER_MS;
  await chrome.alarms.clear('ready');
  if (lastSent && readyAt > Date.now()) {
    chrome.action.setBadgeText({ text: '' });
    await chrome.alarms.create('ready', { when: readyAt });
  } else {
    chrome.action.setBadgeBackgroundColor({ color: '#1fae5b' });
    chrome.action.setBadgeText({ text: 'GO' });
  }
}

// "Enable only when live" (the switch on the creator's shop): skip them while they're offline.
importScripts('live-status.js');
// The switch is saved under the name the shop shows (the creator's Stream Cards name), while
// the list knows them by their Twitch name; those can differ (e.g. "squash" and "squashj_sh"),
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

// true: send. false: skip (they're offline, or it couldn't be checked, so an offline creator
// never gets one).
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

async function sendAll() {
  const { creators } = await getState();
  const names = Object.keys(creators);
  if (!names.length) return;
  await chrome.storage.local.set({ sending: true });
  // Check who can be sent to first, and save that in one go (the sends below save too).
  const go = [];
  for (const name of names) {
    const ok = await liveOk(name);
    creators[name] = { ...creators[name], skipped: !ok, ...(ok ? {} : { error: null }) };
    if (ok) go.push(name);
  }
  await chrome.storage.local.set({ creators });
  await Promise.all(go.map(sendLoot));
  // Start the cooldown from when the messages actually went out (if any did).
  if (go.length) await chrome.storage.local.set({ sending: false, lastSent: Date.now() });
  else await chrome.storage.local.set({ sending: false });
  await scheduleReady();
}

async function add(name) {
  await updateCreator(name, { error: null });
  openChatTab(name); // open the chat now so it's connected by the time you send
}

async function remove(name) {
  const { creators } = await getState();
  const tabId = creators[name]?.tabId;
  if (tabId) chrome.tabs.remove(tabId).catch(() => {}); // only if this extension opened it
  await updateCreator(name, null);
}

chrome.alarms.onAlarm.addListener((alarm) => { if (alarm.name === 'ready') scheduleReady(); });

chrome.tabs.onRemoved.addListener(async (tabId) => {
  const { creators } = await getState();
  for (const [name, c] of Object.entries(creators)) {
    if (c.tabId === tabId) await updateCreator(name, { tabId: null });
  }
});

chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  const name = msg.name?.toLowerCase();
  if (name && !/^[a-z0-9_]{3,25}$/.test(name)) return; // not a valid Twitch username
  if (msg.action === 'add' && name) add(name).then(() => reply(true));
  else if (msg.action === 'remove' && name) remove(name).then(() => reply(true));
  else if (msg.action === 'sendAll') sendAll().then(() => reply(true));
  else if (msg.action === 'setSettings') {
    (async () => {
      if (msg.minutes >= 1 && msg.minutes <= 1440) {
        await chrome.storage.local.set({ minutes: msg.minutes });
        await scheduleReady();
      }
      // Per-creator commands, e.g. { kumakazee_: '!loot', elipticus_: '!drop' }.
      const { creators } = await getState();
      for (const [n, cmd] of Object.entries(msg.commands || {})) {
        if (!creators[n]) continue;
        const command = cleanCommand(cmd);
        creators[n].command = command && command !== DEFAULT_COMMAND ? command : undefined;
      }
      await chrome.storage.local.set({ creators });
    })().then(() => reply(true));
  }
  else return;
  return true;
});

// Moving over from the automatic build (1.0.0 on the store): stop its per-creator timers, and
// keep the creators it had (and their commands) as this version's list, so nothing posts by
// itself any more and nobody has to add their creators again.
(async () => {
  for (const a of await chrome.alarms.getAll()) if (a.name.startsWith('loot:')) await chrome.alarms.clear(a.name);
  const { drops, commands = {}, creators = {} } = await chrome.storage.local.get(['drops', 'commands', 'creators']);
  if (!drops) return;
  for (const name of Object.keys(drops)) {
    if (!/^[a-z0-9_]{3,25}$/.test(name) || creators[name]) continue;
    creators[name] = { tabId: drops[name].tabId || null, command: commands[name] && commands[name] !== DEFAULT_COMMAND ? commands[name] : undefined };
  }
  await chrome.storage.local.set({ creators });
  await chrome.storage.local.remove(['drops', 'commands']);
})();

// Clear a stuck "sending" flag and re-check the badge whenever the background wakes up.
chrome.storage.local.set({ sending: false }).then(scheduleReady);

// Spin the Wheel overlay: connection relay for the wheel's frame.
importScripts('wheel-relay.js');
