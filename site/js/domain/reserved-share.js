import { round2 } from './tax-rules-2026.js';

export function evaluateReservedShares(caseData, options = {}) {
  const opts = options || {};
  const totalDebtWan = (caseData.debts || []).reduce((sum, d) => sum + (Number(d.amountWan) || 0), 0);
  const marketNetWan = round2(Math.max(0, (Number(caseData.marketTotalWan) || 0) - totalDebtWan));

  const heirCount = Math.max(1, (caseData.heirs || []).length);
  const statutoryShareRatio = 1 / heirCount;
  const reservedRatio = statutoryShareRatio / 2;
  const floorPct = round2(reservedRatio * 100);
  const floorWan = round2(marketNetWan * reservedRatio);

  const heirs = (caseData.heirs || []).map(h => {
    const assignedWan = round2(opts.enableAdvisorAllocation ? h.advisorWan : h.initialWan);
    const pct = marketNetWan > 0 ? round2((assignedWan / marketNetWan) * 100) : 0;
    const violated = assignedWan + 0.1 < floorWan;
    return {
      id: h.id,
      label: h.label,
      reservedOnly: Boolean(h.reservedOnly),
      assignedWan,
      pct,
      floorWan,
      violated
    };
  });

  return {
    violated: heirs.some(h => h.violated),
    marketNetWan,
    floorPct,
    floorWan,
    heirs
  };
}
