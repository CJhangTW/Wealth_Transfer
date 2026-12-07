const STORAGE_KEY = 'wealth-transfer-demo-state-v1';

export function getSafeStorage(win) {
  try {
    return win ? win.localStorage : null;
  } catch {
    return null;
  }
}

function defaultSandbox() {
  return {
    enableSpouseClaim: false,
    annualGiftYears: 0,
    restructurePolicy: false,
    enableClosedCompany: false,
    enableAdvisorAllocation: false
  };
}

export function createStore({
  storage = null,
  caseIds = ['case-a-taipei-retiree', 'case-b-sme-owner'],
  defaultCaseId = 'case-a-taipei-retiree',
  defaultStage = 'collect'
} = {}) {
  const missingByCase = {};
  const sandboxByCase = {};
  for (const id of caseIds) {
    missingByCase[id] = [];
    sandboxByCase[id] = defaultSandbox();
  }

  let state = {
    activeCaseId: caseIds.includes(defaultCaseId) ? defaultCaseId : caseIds[0],
    stage: defaultStage,
    agentStep: 0,
    missingByCase,
    sandboxByCase
  };

  if (storage) {
    try {
      const raw = storage.getItem(STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        if (saved.activeCaseId && caseIds.includes(saved.activeCaseId)) {
          state.activeCaseId = saved.activeCaseId;
        }
      }
    } catch {
      // Gracefully ignore SecurityError or corrupted storage
    }
  }

  const listeners = new Set();

  const persist = () => {
    if (!storage) return;
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify({ activeCaseId: state.activeCaseId }));
    } catch {
      // Degrade cleanly to in-memory state
    }
  };

  const notify = () => {
    persist();
    for (const fn of listeners) fn(state);
  };

  return {
    getState: () => state,
    getActiveMissingDocs: () => [...(state.missingByCase[state.activeCaseId] || [])],
    getActiveSandboxOptions: () => ({ ...(state.sandboxByCase[state.activeCaseId] || defaultSandbox()) }),
    setCase(caseId) {
      if (!caseIds.includes(caseId)) return;
      state.activeCaseId = caseId;
      state.agentStep = 0;
      notify();
    },
    setStage(stage) {
      if (!['collect', 'audit', 'sandbox'].includes(stage)) return;
      state.stage = stage;
      notify();
    },
    setAgentStep(stepIdx) {
      const idx = Math.max(0, Math.min(3, Number(stepIdx) || 0));
      state.agentStep = idx;
      notify();
    },
    toggleMissingDoc(docId) {
      const list = state.missingByCase[state.activeCaseId] || [];
      const i = list.indexOf(docId);
      if (i >= 0) list.splice(i, 1);
      else list.push(docId);
      state.missingByCase[state.activeCaseId] = list;
      notify();
    },
    setMissingDocs(docIds) {
      state.missingByCase[state.activeCaseId] = [...new Set((docIds || []).filter(Boolean))];
      notify();
    },
    clearMissingDocs() {
      state.missingByCase[state.activeCaseId] = [];
      notify();
    },
    setSandboxOption(key, value) {
      const current = state.sandboxByCase[state.activeCaseId] || defaultSandbox();
      state.sandboxByCase[state.activeCaseId] = { ...current, [key]: value };
      notify();
    },
    applyAdvisorPreset(caseData) {
      state.sandboxByCase[state.activeCaseId] = {
        enableSpouseClaim: true,
        annualGiftYears: 3,
        restructurePolicy: Boolean(caseData && caseData.hasPolicySwitch),
        enableClosedCompany: Boolean(caseData && caseData.hasCompanySwitch),
        enableAdvisorAllocation: true
      };
      notify();
    },
    resetSandbox() {
      state.sandboxByCase[state.activeCaseId] = defaultSandbox();
      notify();
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    }
  };
}
