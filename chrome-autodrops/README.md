# Stream Cards Autodrops (manual version)

This is the button version of Stream Cards Autodrops, for people who'd rather send `!loot` themselves.
You keep a list of Twitch creators, press one button to send `!loot` to all of them, and a countdown at
the top shows when the next drop is ready.

Install this version **or** the automatic one, not both.

## Install (Chrome / Edge / Brave)

1. Open `chrome://extensions`.
2. Turn on **Developer mode**.
3. Click **Load unpacked** and choose this `stream-cards-manual` folder.
4. Pin the extension to your toolbar.

You must be **logged into Twitch in the same browser**. Messages are sent as your Twitch account.

## Use

1. Open a creator's card shop on Stream Cards (streamcards.net or app.pggst.com) and click the extension. Their Twitch
   name is filled in for you, so press **Add**. You can also type any Twitch username.
2. Each creator you add gets a small pinned Twitch chat tab. Leave those tabs open.
3. Press **Send !loot to all**. `!loot` goes out in every creator's chat at once.
4. The timer at the top counts down to the next drop. When it says **Ready for drops**, the send button
   turns **green** and the toolbar icon shows a green **GO** badge.
5. Click the ✏️ next to the timer to open settings:
   - **Cooldown (min):** 10 minutes by default. 3 seconds are always added so you never send too early.
   - **Command per creator:** what gets sent in each creator's chat. It's `!loot` unless you change it.
     A custom command shows in grey next to that creator's name.

If you press send before the cooldown is over, the button asks you to click again to confirm.
Use **Remove** to take a creator off the list and close their chat tab.

## If it isn't sending

- Any error is shown in red under that creator's name.
- Look at the pinned Twitch chat tab. Twitch may ask you to accept the chat rules the first time. Some
  channels are follower-only or subscriber-only.
- Your own `!loot` may not show up in the pinned tab itself. Look in the creator's chat in a normal tab
  to see it.
