// TEMPORARY FIX (Opera GX copy only; not in the Chrome or Firefox versions). Remove once
// Stream Cards fixes it.
// The wheel's "Give away a card" picker only lists the cards the site's wallet screen has set up,
// which can leave out cards your account really owns (for example a card whose series the site
// no longer lists, or an edition it couldn't number). While the wheel is open, this adds every
// card the server says you own to that list, so all of them can be picked and given away. The
// prize itself still goes through the site's own "give a card" step, which checks you own it.
(() => {
  const RE = /^pgg_c\d+_\d+$/;
  const wheelOpen = () => {
    const w = document.getElementById('gmfs');
    return !!(w && !w.hidden && /wheel/i.test(w.getAttribute('aria-label') || ''));
  };
  const ownedList = () => (window.SCL && SCL.me && Array.isArray(SCL.me.owned) ? SCL.me.owned : []);
  let extra = new Map(); // key -> the server's record of that owned card

  function build(base) {
    extra = new Map();
    const have = new Set(base);
    const byKey = window.SCOWN || {};
    const known = new Set(base.map((k) => byKey[k] && byKey[k].id).filter(Boolean));
    for (const o of ownedList()) {
      if (!o || o.id == null || known.has(o.id)) continue;
      let k = `pgg_c${o.card}_${o.edition}`;
      if (!RE.test(k) || have.has(k)) k = `scx_${o.id}`;
      have.add(k);
      extra.set(k, o);
    }
    return [...extra.keys()];
  }
  const rar = (o) => Math.max(0, Math.min(4, +o.rarity || 0));

  function install() {
    const A = window.SCMK;
    if (!A || typeof A.owned !== 'function' || typeof A.info !== 'function') return false;
    if (A.__sclWheelFix) return true;
    const owned0 = A.owned, info0 = A.info;
    A.owned = function () {
      const base = owned0.apply(this, arguments) || [];
      if (!wheelOpen()) return base;
      try { return base.concat(build(base)); } catch (e) { return base; }
    };
    A.info = function (k) {
      let r = null;
      try { r = info0.apply(this, arguments); } catch (e) {}
      if (r || !wheelOpen()) return r;
      // a card the site's own list can't describe: use what the server says about it
      const o = extra.get(k) || (window.SCOWN || {})[k];
      if (!o) return null;
      return {
        k, id: +o.card || 0, ed: +o.edition || 0, name: o.name || 'Card', img: o.art || '',
        rar: rar(o), oid: o.id,
      };
    };
    A.__sclWheelFix = true;
    return true;
  }
  (function wait(n) { if (!install() && n < 120) setTimeout(() => wait(n + 1), 1000); })(0);
})();
