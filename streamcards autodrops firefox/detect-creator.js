// Finds the Twitch creator for the Stream Cards shop page that's open.
// The popup asks for it each time it opens, so client-side page changes are handled.

const TWITCH_NAME = '([A-Za-z0-9_]{3,25})';

function detectCreator() {
  // 1. A direct link to their Twitch channel.
  for (const a of document.querySelectorAll('a[href*="twitch.tv/"]')) {
    const m = a.href.match(new RegExp(`twitch\\.tv/${TWITCH_NAME}(?:[/?#]|$)`, 'i'));
    if (m && !['popout', 'directory', 'videos', 'settings'].includes(m[1].toLowerCase())) return m[1];
  }

  const text = document.body.innerText;

  // 2. "Earn KUMATROUT in @Kumakazee's chat"
  let m = text.match(new RegExp(`in @${TWITCH_NAME}['’]s chat`, 'i'));
  if (m) return m[1];

  // 3. The "by Kumakazee" creator chip under the collection title.
  for (const el of document.querySelectorAll('a, button')) {
    m = el.textContent.trim().match(new RegExp(`^by\\s+@?${TWITCH_NAME}$`, 'i'));
    if (m) return m[1];
  }

  // 4. Any other "@name's chat" mention.
  m = text.match(new RegExp(`@${TWITCH_NAME}['’]s`, 'i'));
  return m ? m[1] : null;
}

browser.runtime.onMessage.addListener((msg, _sender, reply) => {
  if (msg.action === 'getCreator') reply({ name: detectCreator()?.toLowerCase() || null });
});
