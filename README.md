# Stream Cards Autodrops

# ⬇️ Download

## [Click to download on Chromium browsers](https://chromewebstore.google.com/detail/stream-cards-autodrops/jpjacnogbjiemhncgkklodebfbpannab)

## [Click to download on Firefox](https://addons.mozilla.org/en-US/firefox/addon/stream-cards-autodrops/)

Chromium browsers: Chrome, Edge, Brave, Opera and Opera GX.

<details>
<summary>Install it by hand instead (files from Releases)</summary>

Every version's files are also in [Releases](../../releases):

- **Firefox:** the `.xpi` file. Firefox only installs signed add-ons; the Firefox folder's
  [README](streamcards%20autodrops%20firefox/README.md) explains how.
- **Chrome, Edge, Brave, Opera:** unzip the `.zip`, open your browser's extensions page, turn on
  **Developer mode**, click **Load unpacked** and pick the unzipped folder.

</details>

---

A browser extension for [Stream Cards](https://streamcards.net) (streamcards.net, also still at app.pggst.com). It helps you collect drops on Twitch and makes the
site easier and smoother to use. All of its source code is here, so anyone can check exactly what it does.

## What's in this repository

| Folder | What it is |
|---|---|
| `chrome-autodrops` | Chrome version. You press **Send to all** to post each creator's command in their Twitch chat. |
| `streamcards autodrops firefox` | Firefox version (computer and Android). Works the same as the Chrome version. |
| `stream-cards-autodrops` | Opera GX version. Posts the command on a timer (every 10 minutes by default) while you have it turned on. It also has a few Opera-only test features. |
| `tools` | The script that builds the Firefox and Chrome packages from these folders. |

## What it does

- **Drops:** finds the Twitch creator on a Stream Cards shop page, and posts their command (`!loot` unless you
  change it) in their Twitch chat as **your own Twitch account**, through a pinned Twitch chat tab. It never
  posts anything you didn't set up.
- **Site improvements:** extra sorting, binders and layout options for your wallet, a bigger card viewer with
  a magnifier, live dots for creators who are streaming, both prices on hybrid cards, and more.
- **Smoother scrolling:** several fixes for lag on the site, mostly on PC and in Firefox.
- **For streamers:** Spin the Wheel and prize card overlays for OBS or Streamlabs.
- **!sc in your own chat** (off until you turn it on): when someone types `!sc` in your own Twitch chat, it
  replies with the Stream Cards link, at most once every 30 seconds. It never answers in other creators' chats.

## Privacy: everything it connects to

The extension has **no server of its own**, has no tracking or ads, and never sees your passwords. Settings are kept in
your browser's own extension storage. These are the only places it connects to, and why:

| Where | Why |
|---|---|
| `streamcards.net`, `app.pggst.com` | The Stream Cards site itself (both of its addresses), the pages it changes. |
| `www.twitch.tv` | The pinned Twitch chat tab where your drop command is posted, as you. |
| `anhzpgjpeqzpsrowkbui.supabase.co` | Stream Cards' own public server: the public card list and who is live, the same data the site shows everyone. It uses the site's public key, read from the site. |
| `0.peerjs.com` | Only for the OBS overlays, if you turn them on: helps your overlay find your Stream Cards tab on the same PC. The wheel picture itself goes directly between them. |
| `fonts.googleapis.com` | The overlay's font. |
| `content-storage.voicemod.net` | One sound effect for an optional easter egg. |

### Permissions it asks for

- **storage:** remember your settings.
- **alarms:** the drop timer and cooldown.
- **tabs:** open and find the pinned Twitch chat tab.
- **scripting:** add the overlay helper to the Spin the Wheel page.
- **power** (Opera version only): keep the PC from going to sleep while autodrops are running.
- **Site access:** only `streamcards.net`, `app.pggst.com` and `www.twitch.tv`.

## Please note

Check that each creator is fine with their drop command being used this way. Automated chat messages can go
against a channel's rules or Twitch's terms.
