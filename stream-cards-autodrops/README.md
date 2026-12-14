# Stream Cards Autodrops

On a creator's card shop on Stream Cards (streamcards.net or app.pggst.com), this extension detects the creator's Twitch
name. One click then posts `!loot` in their Twitch chat every 10 minutes until you click again.

## Install (Chrome / Edge / Brave)

1. Open `chrome://extensions`.
2. Turn on **Developer mode**.
3. Click **Load unpacked** and choose this `stream-cards-autodrops` folder.
4. Pin the extension to your toolbar.

You must be **logged into Twitch in the same browser**. The extension posts as your Twitch account.

## Use

1. Open a creator's collection on Stream Cards.
2. Click the extension. The creator's Twitch name is filled in for you. If it's wrong, fix it.
3. Click **Enable creator autodrops**. The button turns **green** and the first `!loot` is sent right away.
4. Click the green button again to stop. It goes back to **grey**.

The popup shows when the last `!loot` was sent, with a live countdown to the next one. Several
creators can run at once, and you can stop the others from the "Also running" list.

Click the ✏️ next to any countdown to change that creator's settings:
- **Every (min):** how often to send. It's 10 minutes by default, plus 3 seconds so you never send early.
- **Command:** what to send in their chat. It's `!loot` unless you change it. The command is remembered
  even after you turn that creator off.

## How it works

- A small pinned Twitch chat tab (`twitch.tv/popout/<name>/chat`) opens in the background
  for each enabled creator. Leave it open. If you close it, it reopens on the next drop.
- Chrome has to stay open. The timer keeps running when the popup is closed and after a browser restart,
  as long as the extension is on.

## Spin the Wheel overlay (streamers)

Shows your live Spin the Wheel in OBS or Streamlabs, with a see-through background and the winner banner.

1. Popup > **Spin the Wheel overlay** > **Save overlay file**. It saves "Stream Cards Wheel Overlay.html" to Downloads (with your private key inside) and switches the overlay on.
2. In OBS or Streamlabs add a **Browser Source**, tick **Local file**, pick that file, size 1080 × 1080.
3. Open Spin the Wheel on Stream Cards. A sign at the bottom left of the wheel shows the link: blue = waiting for OBS, green = showing the wheel, red = blocked (Opera: Settings > Privacy and security > WebRTC > "Default public interface only").
4. Keep the Stream Cards tab in front while spinning; a hidden tab stops drawing.

**Prize card:** popup > **Save prize card file** saves "Stream Cards Prize Card.html" (same key). Add it as another Local file Browser Source, 600 × 900. It shows only the card picked under Prize > Card on the wheel and swaps by itself when you pick the next one (no more copying the card link from Inspect Element). With coins or your own item as the prize it shows "Current Prize:" with that prize's picture and amount instead (for example "1,000 Coins" or "25 StankCoin"); it goes blank when there is no prize, and keeps the last card if the wheel tab closes.

How: `wheel-obs.js` (in the wheel's frame) copies the wheel canvas into a video (picture on the left half, see-through-ness on the right) and sends it straight to the overlay on the same computer (WebRTC). `obs-wheel.js` puts it back together. Only short "find each other" messages go through the free PeerJS server (0.peerjs.com), via `wheel-relay.js` in the background. **New key** in the popup makes old overlay files stop working.

## If it isn't sending

- Look at the pinned Twitch chat tab. The first time you chat in a channel, Twitch may ask you to accept
  the chat rules. Some channels are follower-only or subscriber-only.
- Any error is shown in red under the button.
- Check that the creator allows `!loot` to be used this way. Automated chat messages can go against
  a channel's rules or Twitch's terms.
