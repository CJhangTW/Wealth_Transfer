const VALID_STAGES = new Set(['collect', 'audit', 'sandbox']);

export function parseStageHash(hash) {
  const cleaned = String(hash || '').replace(/^#\/?/, '').trim().toLowerCase();
  if (VALID_STAGES.has(cleaned)) return cleaned;
  return 'collect';
}

export function bindHashRouter(store) {
  const syncFromHash = () => {
    const raw = window.location.hash;
    if (raw.startsWith('#/')) {
      store.setStage(parseStageHash(raw));
    }
  };
  window.addEventListener('hashchange', syncFromHash);
  syncFromHash();
}
