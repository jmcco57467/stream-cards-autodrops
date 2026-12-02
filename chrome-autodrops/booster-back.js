// Helper for booster-view.js: the back of each card (the creator's own card back for that
// series, from the site's SCBACK list). Runs in the page (MAIN world), since that list lives
// there. Answers only with picture addresses, nothing else.
(() => {
  addEventListener('message', (e) => {
    if (e.source !== window || e.data?.type !== 'SCBV_BACKS' || !Array.isArray(e.data.keys)) return;
    const all = window.SCBACK || {};
    const backs = {};
    for (const k of e.data.keys.slice(0, 500)) {
      const v = typeof k === 'string' ? all[k] : null;
      if (typeof v === 'string' && /^(https:|data:image\/|blob:)/i.test(v)) backs[k] = v;
    }
    window.postMessage({ type: 'SCBV_BACKS_R', id: e.data.id, backs }, location.origin);
  });
})();
