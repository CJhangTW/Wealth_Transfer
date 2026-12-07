import { round2 } from './tax-rules-2026.js';
import { findDocumentByRole, resolveFamilyContext } from './tax-engine.js';

const EXTRA_CHILD_LABELS = ['三子女（新增）', '四子女（新增）', '五子女（新增）'];

export function buildDynamicHeirTemplates(caseData, family) {
  const rawHeirs = (caseData && caseData.heirs) || [];
  const spouseTemplate = rawHeirs.find(h => h.id === 'spouse') || {
    id: 'spouse',
    label: '配偶',
    initialWan: 0,
    advisorWan: 0
  };
  const childTemplates = rawHeirs.filter(h => h.id !== 'spouse');

  const list = [];
  if (family.hasSpouse) {
    list.push({ ...spouseTemplate, role: 'spouse' });
  }

  for (let i = 0; i < family.adultChildren; i++) {
    if (i < childTemplates.length) {
      list.push({ ...childTemplates[i], role: i === 0 ? 'primary_child' : 'other_child' });
    } else {
      const extraIdx = i - 2;
      list.push({
        id: `child${i + 1}`,
        label: EXTRA_CHILD_LABELS[extraIdx] || `第 ${i + 1} 名子女`,
        initialWan: 0,
        advisorWan: 0,
        role: 'other_child'
      });
    }
  }

  if (list.length === 0) {
    list.push({ ...spouseTemplate, role: 'spouse' });
  }
  return list;
}

export function rebalanceCustomShares(currentShares, changedId, newPct, heirIds) {
  const ids = Array.isArray(heirIds) ? heirIds.filter(Boolean) : [];
  if (ids.length === 0) return {};
  if (ids.length === 1) return { [ids[0]]: 100 };

  const clamped = round2(Math.max(0, Math.min(100, Number(newPct) || 0)));
  const remaining = round2(100 - clamped);
  const others = ids.filter(id => id !== changedId);

  const rawOthers = others.map(id => Math.max(0, Number(currentShares && currentShares[id]) || 0));
  const otherSum = rawOthers.reduce((s, v) => s + v, 0);

  const result = { [changedId]: clamped };
  let allocated = clamped;

  for (let i = 0; i < others.length; i++) {
    const id = others[i];
    if (i === others.length - 1) {
      result[id] = round2(Math.max(0, 100 - allocated));
    } else {
      const share =
        otherSum > 0
          ? round2((rawOthers[i] / otherSum) * remaining)
          : round2(remaining / others.length);
      result[id] = share;
      allocated = round2(allocated + share);
    }
  }

  return result;
}

function normalizePercentages(rawMap, ids) {
  const values = ids.map(id => Math.max(0, Number(rawMap[id]) || 0));
  const sum = values.reduce((s, v) => s + v, 0);
  const out = {};
  let running = 0;
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i];
    if (i === ids.length - 1) {
      out[id] = round2(Math.max(0, 100 - running));
    } else {
      const pct = sum > 0 ? round2((values[i] / sum) * 100) : round2(100 / ids.length);
      out[id] = pct;
      running = round2(running + pct);
    }
  }
  return out;
}

function computeModePercentages(templates, caseData, baselineMarketNetWan, mode, floorPct) {
  const ids = templates.map(t => t.id);
  const n = templates.length;
  if (n === 1) return { [ids[0]]: 100 };

  if (mode === 'statutory' || mode === 'statutory_fallback') {
    const equal = {};
    for (const id of ids) equal[id] = 100 / n;
    return normalizePercentages(equal, ids);
  }

  const rawHeirs = (caseData && caseData.heirs) || [];
  const origSpouse = rawHeirs.find(h => h.id === 'spouse');
  const origPrimary = rawHeirs.find(h => h.id === 'son') || rawHeirs[1];
  const origSecondary = rawHeirs.find(h => h.id === 'daughter') || rawHeirs[2];

  const hasSpouse = templates.some(t => t.role === 'spouse');
  const children = templates.filter(t => t.role !== 'spouse');

  if (mode === 'initial') {
    const raw = {};
    if (hasSpouse && origSpouse) {
      const spRatio = baselineMarketNetWan > 0 ? origSpouse.initialWan / baselineMarketNetWan : 1 / n;
      raw[origSpouse.id] = spRatio * 100;
      const childPool = Math.max(0, 100 - raw[origSpouse.id]);
      if (children.length === 1) {
        raw[children[0].id] = childPool;
      } else if (children.length >= 2) {
        const pOrig = origPrimary ? origPrimary.initialWan : 0;
        const sOrig = origSecondary ? origSecondary.initialWan : 0;
        const pShare = pOrig + sOrig > 0 ? (pOrig / (pOrig + sOrig)) * childPool : childPool * 0.7;
        const otherPool = Math.max(0, childPool - pShare);
        raw[children[0].id] = pShare;
        for (let i = 1; i < children.length; i++) {
          raw[children[i].id] = otherPool / (children.length - 1);
        }
      }
      return normalizePercentages(raw, ids);
    }

    // No spouse: children split using original primary vs secondary skew
    const pOrig = origPrimary ? origPrimary.initialWan : 75;
    const sOrig = origSecondary ? origSecondary.initialWan : 25;
    const pPct = pOrig + sOrig > 0 ? (pOrig / (pOrig + sOrig)) * 100 : 75;
    const rest = Math.max(0, 100 - pPct);
    raw[children[0].id] = pPct;
    for (let i = 1; i < children.length; i++) {
      raw[children[i].id] = rest / (children.length - 1);
    }
    return normalizePercentages(raw, ids);
  }

  // Advisor compliant mode: guarantee every heir >= floorPct + safety buffer
  const safeMin = Math.min(round2(floorPct + 3), round2(100 / n));
  const rawWeights = {};
  for (const t of templates) {
    if (t.advisorWan > 0) {
      rawWeights[t.id] = t.advisorWan;
    } else if (origSecondary && origSecondary.advisorWan > 0) {
      rawWeights[t.id] = origSecondary.advisorWan;
    } else {
      rawWeights[t.id] = 100 / n;
    }
  }
  const basePct = normalizePercentages(rawWeights, ids);
  const surplusPool = round2(Math.max(0, 100 - safeMin * n));
  const excessWeights = {};
  for (const id of ids) {
    excessWeights[id] = Math.max(0.5, basePct[id] - safeMin + 2);
  }
  const excessTotal = ids.reduce((s, id) => s + excessWeights[id], 0);
  const advisorPct = {};
  for (const id of ids) {
    advisorPct[id] = safeMin + (excessWeights[id] / excessTotal) * surplusPool;
  }
  return normalizePercentages(advisorPct, ids);
}

export function evaluateReservedShares(caseData, options = {}, missingDocIds = [], familyOverrides = null) {
  const opts = options || {};
  const missingSet = new Set(Array.isArray(missingDocIds) ? missingDocIds.filter(Boolean) : []);
  const family = resolveFamilyContext(caseData, familyOverrides || opts.familyOverrides);
  const intentDoc = findDocumentByRole(caseData, 'intent');
  const missingIntentDoc = Boolean(intentDoc && missingSet.has(intentDoc.id));

  const allDebtWan = (caseData.debts || []).reduce((sum, d) => sum + (Number(d.amountWan) || 0), 0);
  const baselineMarketNetWan = round2(Math.max(0, (Number(caseData.marketTotalWan) || 0) - allDebtWan));

  let marketNetWan = baselineMarketNetWan;
  if (missingSet.size > 0) {
    const includedAssetsMarket = (caseData.assets || []).reduce(
      (sum, a) => (missingSet.has(a.sourceDocId) ? sum : sum + (Number(a.marketWan) || 0)),
      0
    );
    const includedDebts = (caseData.debts || []).reduce(
      (sum, d) => (missingSet.has(d.sourceDocId) ? sum : sum + (Number(d.amountWan) || 0)),
      0
    );
    marketNetWan = round2(Math.max(0, includedAssetsMarket - includedDebts));
  }

  const templates = buildDynamicHeirTemplates(caseData, family);
  const heirIds = templates.map(t => t.id);
  const heirCount = Math.max(1, templates.length);
  const statutoryShareRatio = 1 / heirCount;
  const reservedRatio = statutoryShareRatio / 2;
  const floorPct = round2(reservedRatio * 100);
  const floorWan = round2(marketNetWan * reservedRatio);

  let mode;
  if (missingIntentDoc) {
    mode = 'statutory_fallback';
  } else if (['initial', 'advisor', 'statutory', 'custom'].includes(opts.allocationMode)) {
    mode = opts.allocationMode;
  } else {
    mode = opts.enableAdvisorAllocation ? 'advisor' : 'initial';
  }

  const isBaselineStructure =
    family.hasSpouse === family.defaultHasSpouse &&
    family.adultChildren === family.defaultChildren &&
    templates.length === (caseData.heirs || []).length;

  let heirs;
  if (isBaselineStructure && missingSet.size === 0 && (mode === 'initial' || mode === 'advisor')) {
    heirs = templates.map(h => {
      const assignedWan = round2(mode === 'advisor' ? h.advisorWan : h.initialWan);
      const pct = marketNetWan > 0 ? round2((assignedWan / marketNetWan) * 100) : 0;
      const violated = marketNetWan > 0 && assignedWan + 0.1 < floorWan;
      return {
        id: h.id,
        label: h.label,
        assignedWan,
        pct,
        floorWan,
        violated
      };
    });
  } else {
    let pctMap;
    if (mode === 'custom' && opts.customShares && heirIds.every(id => opts.customShares[id] !== undefined)) {
      pctMap = normalizePercentages(opts.customShares, heirIds);
    } else {
      const fallbackMode = mode === 'custom' ? 'initial' : mode;
      pctMap = computeModePercentages(templates, caseData, baselineMarketNetWan, fallbackMode, floorPct);
    }

    let runningWan = 0;
    heirs = templates.map((h, idx) => {
      const pct = pctMap[h.id];
      const assignedWan =
        idx === templates.length - 1
          ? round2(Math.max(0, marketNetWan - runningWan))
          : round2((marketNetWan * pct) / 100);
      runningWan = round2(runningWan + assignedWan);
      const violated = marketNetWan > 0 && assignedWan + 0.1 < floorWan;
      return {
        id: h.id,
        label: h.label,
        assignedWan,
        pct,
        floorWan,
        violated
      };
    });
  }

  const violatedCount = heirs.filter(h => h.violated).length;

  return {
    violated: violatedCount > 0,
    violatedCount,
    marketNetWan,
    baselineMarketNetWan,
    floorPct,
    floorWan,
    missingIntentDoc,
    noChildrenWithSpouse: family.noChildrenWithSpouse,
    allocationSource: mode,
    heirs
  };
}
