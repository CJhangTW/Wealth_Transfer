const VALID_STAGES = new Set(['collect', 'audit', 'sandbox']);

export function parseStageHash(hash) {
  const cleaned = String(hash || '').replace(/^#\/?/, '').trim().toLowerCase();
  if (VALID_STAGES.has(cleaned)) return cleaned;
  return 'collect';
}

export function bindHashRouter(onNavigate, win = window) {
  const syncFromHash = () => {
    const raw = win.location.hash;
    if (raw.startsWith('#/')) {
      onNavigate(parseStageHash(raw));
    }
  };
  win.addEventListener('hashchange', syncFromHash);
  syncFromHash();
}
