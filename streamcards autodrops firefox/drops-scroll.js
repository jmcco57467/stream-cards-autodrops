// Drops page scrolling:
// - Open a shop, then press Back (or Drops): you land where you were in the feed instead of
//   the top. The site tries to do this itself, but its own "go to top" runs a moment later
//   and undoes it, so this puts you back again. It lines up the shop you were looking at,
//   so it still lands right if the feed redraws a little taller or shorter.
// - A "Back to top" button in Social (Discover, Following and People), which scroll in their
//   own panels; it shows at the top right once you scroll down. (Drops has the site's own.)
// Uses no extension APIs, so the same file works in Chrome/Opera and Firefox.
(() => {
  const STYLE = `
    .sct-top {
      position: fixed; z-index: 9070; display: flex; align-items: center; gap: 6px;
      padding: 8px 14px 8px 11px; border: 1px solid rgba(45,226,168,.55); border-radius: 999px;
      background: rgba(8,16,20,.88); color: #2de2a8; cursor: pointer;
      font: 700 13px/1 Rajdhani, "Segoe UI", system-ui, sans-serif; letter-spacing: .06em; text-transform: uppercase;
      box-shadow: 0 6px 20px rgba(0,0,0,.45);
      opacity: 0; transform: translateY(-8px); pointer-events: none;
      transition: opacity .18s ease, transform .18s ease, background .12s ease, color .12s ease;
    }
    .sct-top.on { opacity: 1; transform: none; pointer-events: auto; }
    .sct-top:hover { background: #2de2a8; color: #04140e; }
    .sct-top svg { width: 16px; height: 16px; flex: none; }
  `;
  const SHOW_AFTER = 400; // pixels scrolled before the button shows
  const HOLD_MS = 900;    // how long to keep you in place while the feed settles

  let hs = null;          // the page's scrolling panel (#hscr), shared by Home and Drops
  let btn = null;
  let feedY = 0;          // your last spot in the Drops feed, in pixels
  let anchor = null;      // { key, offset }: the shop you were on and where it sat on screen
  let wasOnFeed = false;
  let hold = null;        // { until } while putting you back
  let soc = null;         // the panel you last scrolled in Social (each Social tab scrolls its own)

  // Social is open (and not a clip played full screen).
  function socialOn() {
    const app = document.getElementById('app');
    return !!app && app.getAttribute('data-view') === 'friends' && !document.getElementById('h3full');
  }

  // What the button scrolls right now: the Social panel while you're in Social, else the feed.
  function scroller() {
    if (socialOn()) {
      const fr = document.getElementById('friends');
      if (soc && soc.isConnected && soc.clientHeight > 0 && fr && fr.contains(soc)) return soc;
      const hub = document.getElementById('hub'); // Discover / Following, before you've scrolled
      return hub && hub.clientHeight > 0 ? hub : null;
    }
    return hs && hs.clientHeight > 0 ? hs : null;
  }

  // Note the Social panel you scroll (not the sideways rows inside it).
  function onAnyScroll(e) {
    const t = e.target;
    if (!t || t.nodeType !== 1 || t === hs || !t.closest('#friends')) return;
    if (t.scrollHeight <= t.clientHeight + 40 || !/auto|scroll/.test(getComputedStyle(t).overflowY)) return;
    soc = t;
    place();
  }

  function onFeed() {
    const feed = document.getElementById('hfeed');
    return !!(hs && feed && hs.clientHeight > 0 && getComputedStyle(feed).display !== 'none');
  }

  // Same idea as the Hide/Favorite key: a creator can have several series of one collection,
  // so the banner picture tells them apart.
  function keyOf(section) {
    const b = section.querySelector('[data-open]');
    if (!b) return null;
    const img = section.querySelector('.fdban > img')?.getAttribute('src') || '';
    return `${b.dataset.open}|${b.dataset.col || ''}|${img.split('/').pop().split('?')[0]}`;
  }

  // Remember the shop you're about to open (or the top one on screen) before the feed hides.
  function saveAnchor(target) {
    if (!onFeed()) return;
    const top = hs.getBoundingClientRect().top;
    let sec = target?.closest?.('#strhome section.fd');
    if (!sec) sec = [...document.querySelectorAll('#strhome section.fd')].find((s) => s.getBoundingClientRect().bottom > top + 10);
    const key = sec && keyOf(sec);
    // Two series can share a banner, so also note which one of those it was.
    const nth = key ? sameKey(key).indexOf(sec) : 0;
    anchor = key ? { key, nth, offset: sec.getBoundingClientRect().top - top } : null;
    feedY = hs.scrollTop;
  }

  function sameKey(key) {
    return [...document.querySelectorAll('#strhome section.fd')].filter((s) => keyOf(s) === key);
  }

  function targetY() {
    if (anchor) {
      const all = sameKey(anchor.key);
      const sec = all[anchor.nth] || all[0];
      if (sec) return hs.scrollTop + sec.getBoundingClientRect().top - hs.getBoundingClientRect().top - anchor.offset;
    }
    return feedY;
  }

  function reapply() {
    if (!hold) return;
    if (Date.now() > hold.until || !onFeed()) { hold = null; return; }
    const y = Math.round(targetY());
    if (Math.abs(hs.scrollTop - y) > 2) hs.scrollTop = y;
  }

  function restore() {
    hold = { until: Date.now() + HOLD_MS };
    reapply();
    for (const ms of [50, 150, 350, 700]) setTimeout(reapply, ms);
  }

  // You scrolled yourself, so stop holding your place.
  function letGo() { hold = null; }

  // Back on the feed after being somewhere else (a shop, another tab): go to your old spot.
  function check() {
    if (!hs) return;
    const on = onFeed();
    if (on && !wasOnFeed && (feedY > 0 || anchor)) restore();
    wasOnFeed = on;
    place();
  }

  // Runs after anything that might switch pages. The animation-frame call lands after the
  // site's own "go to top", so the jump never shows.
  function afterAction() {
    check();
    requestAnimationFrame(() => { reapply(); check(); });
    setTimeout(check, 0);
    setTimeout(check, 150);
  }

  // At most once per frame: scrolling fires many times a frame, and checking whether the feed
  // shows makes the browser work out the page's styles right then.
  let scrollQueued = false;
  function onScroll() {
    if (hold) reapply();
    if (scrollQueued) return;
    scrollQueued = true;
    requestAnimationFrame(() => {
      scrollQueued = false;
      if (!hold && onFeed()) { feedY = hs.scrollTop; anchor = null; }
      place();
    });
  }

  // Top right: in the PC top bar, just left of your coins and picture; otherwise at the top
  // right of the feed.
  function place() {
    if (!btn || !hs) return;
    // Drops and Home have the site's own Back to top now, so this one is for Social only.
    const el = socialOn() ? scroller() : null;
    const show = !!el && el.scrollTop > SHOW_AFTER;
    btn.classList.toggle('on', show);
    if (!show) return;
    const bar = document.body.classList.contains('dk') && document.querySelector('#app > .title');
    const t = bar && bar.getBoundingClientRect();
    if (t && t.width && t.top >= 0 && t.bottom < el.getBoundingClientRect().top + 4) {
      btn.style.top = t.top + (t.height - btn.offsetHeight) / 2 + 'px';
      btn.style.left = '';
      btn.style.right = innerWidth - t.left + 12 + 'px';
      return;
    }
    const r = el.getBoundingClientRect();
    const room = innerWidth - r.right;
    btn.style.top = Math.max(r.top, 0) + 12 + 'px';
    if (room >= btn.offsetWidth + 32) { btn.style.left = r.right + 16 + 'px'; btn.style.right = ''; }
    else { btn.style.left = ''; btn.style.right = room + 16 + 'px'; }
  }

  function init() {
    hs = document.getElementById('hscr');
    if (!hs) return false;

    const style = document.createElement('style');
    style.textContent = STYLE;
    document.documentElement.append(style);

    btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sct-top';
    btn.setAttribute('aria-label', 'Back to top');
    btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7"/></svg><span>Back to top</span>';
    btn.addEventListener('click', () => {
      const el = scroller();
      if (el && el !== hs) { el.scrollTo({ top: 0, behavior: 'smooth' }); return; }
      letGo();
      feedY = 0;
      anchor = null;
      hs.scrollTo({ top: 0, behavior: 'smooth' });
    });
    document.body.append(btn);

    hs.addEventListener('scroll', onScroll, { passive: true });
    for (const t of ['wheel', 'touchstart']) hs.addEventListener(t, letGo, { passive: true });
    // Every way off the feed starts with a press, so note your spot right then.
    document.addEventListener('pointerdown', (e) => {
      if (hs.contains(e.target)) letGo();
      saveAnchor(e.target);
    }, true);
    document.addEventListener('keydown', (e) => {
      if (/^(Arrow|Page|Home$|End$| $)/.test(e.key)) letGo();
      if (e.key === 'Enter' || e.key === ' ') saveAnchor(e.target);
    }, true);
    document.addEventListener('click', afterAction);
    document.addEventListener('keyup', (e) => { if (e.key === 'Enter' || e.key === ' ') afterAction(); });
    addEventListener('resize', place);
    document.addEventListener('scroll', onAnyScroll, { capture: true, passive: true });
    // Social tabs swap panels without a scroll, so check now and then too.
    setInterval(() => { if (!document.documentElement.classList.contains('scl-perf')) place(); }, 1000); // (not behind the wheel in Performance mode)

    wasOnFeed = onFeed();
    if (wasOnFeed) feedY = hs.scrollTop;
    place();
    return true;
  }

  if (!init()) {
    const wait = new MutationObserver(() => { if (init()) wait.disconnect(); });
    wait.observe(document.documentElement, { childList: true, subtree: true });
  }
})();
