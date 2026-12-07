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
    enableAdvisorAllocation: false,
    allocationMode: null,
    customShares: null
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
  const familyByCase = {};
  for (const id of caseIds) {
    missingByCase[id] = [];
    sandboxByCase[id] = defaultSandbox();
    familyByCase[id] = {};
  }

  let state = {
    activeCaseId: caseIds.includes(defaultCaseId) ? defaultCaseId : caseIds[0],
    stage: defaultStage,
    agentStep: 0,
    missingByCase,
    sandboxByCase,
    familyByCase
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
    getActiveFamilyOverrides: () => ({ ...(state.familyByCase[state.activeCaseId] || {}) }),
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
    setFamilyParam(key, value, caseData = null) {
      const current = state.familyByCase[state.activeCaseId] || {};
      const baseHasSpouse =
        current.hasSpouse !== undefined
          ? Boolean(current.hasSpouse)
          : caseData && caseData.hasSpouse !== undefined
            ? Boolean(caseData.hasSpouse)
            : true;
      const baseChildren =
        current.adultChildren !== undefined
          ? Number(current.adultChildren)
          : Math.max(0, Math.min(5, Number(caseData && caseData.adultChildren) || 2));

      const next = { ...current };
      let structureChanged = false;
      if (key === 'hasSpouse') {
        const wantSpouse = Boolean(value);
        if (!wantSpouse && baseChildren === 0) return;
        structureChanged = wantSpouse !== baseHasSpouse;
        next.hasSpouse = wantSpouse;
        if (!wantSpouse) {
          const sb = state.sandboxByCase[state.activeCaseId] || defaultSandbox();
          state.sandboxByCase[state.activeCaseId] = { ...sb, enableSpouseClaim: false };
        }
      } else if (key === 'adultChildren') {
        const minChildren = baseHasSpouse ? 0 : 1;
        const clamped = Math.max(minChildren, Math.min(5, Math.round(Number(value) || 0)));
        structureChanged = clamped !== baseChildren;
        next.adultChildren = clamped;
      } else if (key === 'spouseMaritalWan') {
        next.spouseMaritalWan = Math.max(0, Math.min(5000, Math.round(Number(value) || 0)));
      } else {
        return;
      }

      if (structureChanged) {
        const sb = state.sandboxByCase[state.activeCaseId] || defaultSandbox();
        state.sandboxByCase[state.activeCaseId] = {
          ...sb,
          customShares: null,
          allocationMode: sb.allocationMode === 'custom' ? 'initial' : sb.allocationMode
        };
      }

      state.familyByCase[state.activeCaseId] = next;
      notify();
    },
    resetFamilyOverrides() {
      state.familyByCase[state.activeCaseId] = {};
      notify();
    },
    setSandboxOption(key, value) {
      const current = state.sandboxByCase[state.activeCaseId] || defaultSandbox();
      const next = { ...current, [key]: value };
      if (key === 'enableAdvisorAllocation') {
        next.allocationMode = value ? 'advisor' : 'initial';
        next.customShares = null;
      }
      state.sandboxByCase[state.activeCaseId] = next;
      notify();
    },
    setAllocationMode(mode) {
      if (!['initial', 'advisor', 'statutory'].includes(mode)) return;
      const current = state.sandboxByCase[state.activeCaseId] || defaultSandbox();
      state.sandboxByCase[state.activeCaseId] = {
        ...current,
        allocationMode: mode,
        enableAdvisorAllocation: mode === 'advisor',
        customShares: null
      };
      notify();
    },
    setCustomShares(sharesMap) {
      const current = state.sandboxByCase[state.activeCaseId] || defaultSandbox();
      state.sandboxByCase[state.activeCaseId] = {
        ...current,
        allocationMode: 'custom',
        enableAdvisorAllocation: false,
        customShares: { ...(sharesMap || {}) }
      };
      notify();
    },
    applyAdvisorPreset(caseData) {
      const fam = state.familyByCase[state.activeCaseId] || {};
      const hasSpouse =
        fam.hasSpouse !== undefined
          ? Boolean(fam.hasSpouse)
          : caseData && caseData.hasSpouse !== undefined
            ? Boolean(caseData.hasSpouse)
            : true;
      state.sandboxByCase[state.activeCaseId] = {
        enableSpouseClaim: hasSpouse,
        annualGiftYears: 3,
        restructurePolicy: Boolean(caseData && caseData.hasPolicySwitch),
        enableClosedCompany: Boolean(caseData && caseData.hasCompanySwitch),
        enableAdvisorAllocation: true,
        allocationMode: 'advisor',
        customShares: null
      };
      notify();
    },
    resetSandbox() {
      state.sandboxByCase[state.activeCaseId] = defaultSandbox();
      notify();
    },
    resetCaseToDefault() {
      state.missingByCase[state.activeCaseId] = [];
      state.familyByCase[state.activeCaseId] = {};
      state.sandboxByCase[state.activeCaseId] = defaultSandbox();
      notify();
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    }
  };
}
