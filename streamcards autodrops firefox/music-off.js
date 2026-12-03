// Background music stays off unless you turn it on. The site remembers its music button only until the
// tab closes (and phones often close tabs in the background), so the song kept coming back on. Now the
// choice made with the music button (or Mute in the song list) is remembered on this device, and the
// song only plays after you turn it on (localStorage "scl_music"). Runs in the page (MAIN world) as it
// starts loading, before the site's own music code.
(() => {
  if (window.__sclMusic) return;
  window.__sclMusic = 1;
  const KEY = 'scl_music';
  let want = false;
  try { want = localStorage.getItem(KEY) === 'on'; } catch (e) {}
  // The site reads this as it starts: "off" means it won't start the song by itself.
  try { if (!want) sessionStorage.setItem('sc_music', 'off'); } catch (e) {}

  const song = () => document.getElementById('song');
  function remember(on) {
    want = on;
    try { on ? localStorage.setItem(KEY, 'on') : localStorage.removeItem(KEY); } catch (e) {}
  }
  // Your own taps on the music button or the song list's Mute: decided before the site acts on them.
  document.addEventListener('click', (e) => {
    const t = e.target;
    if (!t || !t.closest || !t.closest('#music, .sngm')) return;
    const s = song();
    remember(!s || s.paused);
  }, true);

  // Anything else that starts the song while it's meant to be off (the welcome screen, coming back
  // to the tab, picking a song) is stopped.
  const P = HTMLMediaElement.prototype, play = P.play;
  P.play = function () {
    if (!want && this.id === 'song') return Promise.resolve();
    return play.apply(this, arguments);
  };
})();
