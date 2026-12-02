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
    await browser.storage.local.get(['creators', 'lastSent', 'minutes']);
  return { creators, lastSent, minutes };
}

async function updateCreator(name, patch) {
  const { creators } = await getState();
  if (patch === null) delete creators[name];
  else creators[name] = { ...creators[name], ...patch };
  await browser.storage.local.set({ creators });
}

function waitForLoad(tabId, timeout = 30000) {
  return new Promise((resolve) => {
    const done = () => { browser.tabs.onUpdated.removeListener(listener); clearTimeout(timer); resolve(); };
    const listener = (id, info) => { if (id === tabId && info.status === 'complete') done(); };
    const timer = setTimeout(done, timeout);
    browser.tabs.onUpdated.addListener(listener);
  });
}

// Some tab features (pinning, badges, keeping a tab awake) don't exist on Firefox for
// Android; try them, and carry on without them if they fail.
const quiet = async (fn) => { try { await fn(); } catch {} };

async function openChatTab(name) {
  // On phones Twitch may redirect the chat to its mobile site, m.twitch.tv.
  const [existing] = await browser.tabs.query({
    url: [`https://www.twitch.tv/popout/${name}/chat*`, `https://m.twitch.tv/popout/${name}/chat*`],
  });
  if (existing) {
    // The browser may have put it to sleep; a sleeping tab can't send, so wake it.
    if (existing.discarded) {
      await browser.tabs.reload(existing.id);
      await waitForLoad(existing.id);
    }
    quiet(() => browser.tabs.update(existing.id, { autoDiscardable: false }));
    return existing;
  }
  let tab;
  try { tab = await browser.tabs.create({ url: chatUrl(name), active: false, pinned: true }); }
  catch { tab = await browser.tabs.create({ url: chatUrl(name), active: false }); }
  quiet(() => browser.tabs.update(tab.id, { autoDiscardable: false }));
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
      try { res = await browser.tabs.sendMessage(tab.id, { action: 'send', text, channel: name }); }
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
  await browser.alarms.clear('ready');
  if (lastSent && readyAt > Date.now()) {
    quiet(() => browser.action.setBadgeText({ text: '' }));
    await browser.alarms.create('ready', { when: readyAt });
  } else {
    quiet(() => browser.action.setBadgeBackgroundColor({ color: '#1fae5b' }));
    quiet(() => browser.action.setBadgeText({ text: 'GO' }));
  }
}

// "Enable only when live" (the switch on the creator's shop): skip them while they're offline.
// SCLive comes from live-status.js, loaded before this script.
// The switch is saved under the name the shop shows (the creator's Stream Cards name), while
// the list knows them by their Twitch name; those can differ (e.g. "squash" and "squashj_sh"),
// so both are matched through the creator's Twitch ID.
async function liveOnlyNames(name) {
  const { liveOnly = {} } = await browser.storage.local.get('liveOnly');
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
  await browser.storage.local.set({ sending: true });
  // Check who can be sent to first, and save that in one go (the sends below save too).
  const go = [];
  for (const name of names) {
    const ok = await liveOk(name);
    creators[name] = { ...creators[name], skipped: !ok, ...(ok ? {} : { error: null }) };
    if (ok) go.push(name);
  }
  await browser.storage.local.set({ creators });
  await Promise.all(go.map(sendLoot));
  // Start the cooldown from when the messages actually went out (if any did).
  if (go.length) await browser.storage.local.set({ sending: false, lastSent: Date.now() });
  else await browser.storage.local.set({ sending: false });
  await scheduleReady();
}

async function add(name) {
  await updateCreator(name, { error: null });
  openChatTab(name); // open the chat now so it's connected by the time you send
}

async function remove(name) {
  const { creators } = await getState();
  const tabId = creators[name]?.tabId;
  if (tabId) browser.tabs.remove(tabId).catch(() => {}); // only if this extension opened it
  await updateCreator(name, null);
}

browser.alarms.onAlarm.addListener((alarm) => { if (alarm.name === 'ready') scheduleReady(); });

browser.tabs.onRemoved.addListener(async (tabId) => {
  const { creators } = await getState();
  for (const [name, c] of Object.entries(creators)) {
    if (c.tabId === tabId) await updateCreator(name, { tabId: null });
  }
});

browser.runtime.onMessage.addListener((msg, _sender, reply) => {
  const name = msg.name?.toLowerCase();
  if (name && !/^[a-z0-9_]{3,25}$/.test(name)) return; // not a valid Twitch username
  if (msg.action === 'add' && name) add(name).then(() => reply(true));
  else if (msg.action === 'remove' && name) remove(name).then(() => reply(true));
  else if (msg.action === 'sendAll') sendAll().then(() => reply(true));
  else if (msg.action === 'setSettings') {
    (async () => {
      if (msg.minutes >= 1 && msg.minutes <= 1440) {
        await browser.storage.local.set({ minutes: msg.minutes });
        await scheduleReady();
      }
      // Per-creator commands, e.g. { kumakazee_: '!loot', elipticus_: '!drop' }.
      const { creators } = await getState();
      for (const [n, cmd] of Object.entries(msg.commands || {})) {
        if (!creators[n]) continue;
        const command = cleanCommand(cmd);
        creators[n].command = command && command !== DEFAULT_COMMAND ? command : undefined;
      }
      await browser.storage.local.set({ creators });
    })().then(() => reply(true));
  }
  else return;
  return true;
});

// Clear a stuck "sending" flag and re-check the badge whenever the background wakes up.
browser.storage.local.set({ sending: false }).then(scheduleReady);
