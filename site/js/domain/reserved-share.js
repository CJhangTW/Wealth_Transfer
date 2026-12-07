import { round2 } from './tax-rules-2026.js';
import { findDocumentByRole } from './tax-engine.js';

export function evaluateReservedShares(caseData, options = {}, missingDocIds = []) {
  const opts = options || {};
  const missingSet = new Set(Array.isArray(missingDocIds) ? missingDocIds.filter(Boolean) : []);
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

  const heirCount = Math.max(1, (caseData.heirs || []).length);
  const statutoryShareRatio = 1 / heirCount;
  const reservedRatio = statutoryShareRatio / 2;
  const floorPct = round2(reservedRatio * 100);
  const floorWan = round2(marketNetWan * reservedRatio);

  const scale = baselineMarketNetWan > 0 ? marketNetWan / baselineMarketNetWan : 0;

  const heirs = (caseData.heirs || []).map(h => {
    let assignedWan;
    if (missingIntentDoc) {
      assignedWan = round2(marketNetWan * statutoryShareRatio);
    } else {
      const rawWan = Number(opts.enableAdvisorAllocation ? h.advisorWan : h.initialWan) || 0;
      assignedWan = missingSet.size > 0 ? round2(rawWan * scale) : round2(rawWan);
    }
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

  return {
    violated: heirs.some(h => h.violated),
    marketNetWan,
    baselineMarketNetWan,
    floorPct,
    floorWan,
    missingIntentDoc,
    allocationSource: missingIntentDoc ? 'statutory_fallback' : opts.enableAdvisorAllocation ? 'advisor' : 'initial',
    heirs
  };
}
