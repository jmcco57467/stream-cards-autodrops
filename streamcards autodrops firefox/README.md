# Stream Cards Autodrops for Firefox (Android)

This is the Firefox version of the manual (button) extension. It includes the Hide buttons for shops on the
Stream Cards Drops page. It's built for **Firefox for Android** and also works in Firefox on a computer.

The packaged add-on is `streamcards-autodrops-firefox.xpi`, in the `Browser Extension` folder.

## Installing it on your phone

Regular Firefox for Android only installs add-ons that **Mozilla has signed**. Signing is free:

### 1. Get the add-on signed (once per version)
1. On your computer, go to https://addons.mozilla.org/developers/ and sign in with a Firefox account.
2. Click **Submit a New Add-on** and choose **On your own**. That keeps it private: it isn't listed in
   the store, but Mozilla signs it.
3. Upload `streamcards-autodrops-firefox.xpi`. After the automatic checks (usually a few minutes),
   download the **signed** `.xpi` it gives you.

### 2. Install it in Firefox on your phone
1. Copy the signed `.xpi` to your phone (USB, Google Drive, email it to yourself, etc.).
2. In Firefox: **Settings → About Firefox**, then tap the Firefox logo **5 times**. A message says the
   debug menu is on.
3. Go back to **Settings**. Near the bottom there's now **Install add-on from file**. Tap it and pick the `.xpi`.
4. Approve the permissions it asks for, which are Stream Cards and Twitch. If the add-on does nothing later,
   check **Settings → Add-ons → Stream Cards Autodrops → Permissions** and turn on the site permissions there.

**No-signing alternative:** install **Firefox Nightly**, open `about:config`, set
`xpinstall.signatures.required` to `false`, then use **Install add-on from file** as above with the
unsigned `.xpi`.

### Trying it on a computer first (optional)
In desktop Firefox, open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on…** and pick
`manifest.json` in this folder. It stays loaded until Firefox closes.

## Using it on a phone

- Open the add-on from Firefox's menu (**⋮ → Extensions → Stream Cards Autodrops**). On phones it opens
  full screen.
- If you've had a creator's shop open on Stream Cards, their name is filled in. Otherwise type it.
- You need to be **logged into Twitch in Firefox**. Each creator you add gets a Twitch chat tab.
- Press **Send !loot to all** when the timer says **Ready for drops**.
- The ✏️ next to the timer changes the cooldown and each creator's command.
- On the Stream Cards **Drops** page, each shop gets a **Hide** button.

## Phone limits

- Android pauses or unloads tabs you aren't looking at. The add-on reloads a sleeping Twitch chat tab before
  sending, so a send can take a few extra seconds.
- Firefox for Android has no pinned tabs, so the chat tabs show up as normal tabs. Leave them open.
- The green **GO** badge may not show on Android. Check the timer in the add-on instead.
- On a phone, Twitch may send the chat to its mobile site. The add-on is set up for that, but it hasn't been
  tried on a phone yet. If sending fails, the error shows in red under that creator's name.
