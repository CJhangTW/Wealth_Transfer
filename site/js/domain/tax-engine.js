import { TAX_RULES_2026, calcTaiwanEstateTax, round2 } from './tax-rules-2026.js';

function computeSingle(caseData, options, missingDocIds) {
  const opts = options || {};
  const missingSet = new Set(missingDocIds || []);

  let taxableGrossWan = 0;
  let maritalTaxAssetsWan = 0;
  let liquidStockWan = 0;
  let availableCashWan = 0;

  for (const asset of caseData.assets || []) {
    if (missingSet.has(asset.sourceDocId)) continue;
    let taxVal = Number(asset.taxWan) || 0;
    if (asset.category === 'insurance_risk' && opts.restructurePolicy) {
      taxVal = 0;
      availableCashWan += Number(asset.marketWan) || 0;
    }
    taxableGrossWan += taxVal;
    if (asset.marital) maritalTaxAssetsWan += taxVal;
    if (asset.liquidStock) liquidStockWan += taxVal;
    if (asset.category === 'cash') availableCashWan += Number(asset.marketWan) || 0;
  }

  let debtDeductionWan = 0;
  for (const debt of caseData.debts || []) {
    if (!missingSet.has(debt.sourceDocId)) {
      debtDeductionWan += Number(debt.amountWan) || 0;
    }
  }

  const giftYears = Math.max(0, Math.min(10, Number(opts.annualGiftYears) || 0));
  const requestedGiftWan = giftYears * TAX_RULES_2026.annualGiftExemptionWan;
  const actualGiftWan = round2(Math.min(requestedGiftWan, liquidStockWan));

  taxableGrossWan = round2(Math.max(0, taxableGrossWan - actualGiftWan));
  maritalTaxAssetsWan = round2(Math.max(0, maritalTaxAssetsWan - actualGiftWan));

  const decedentMaritalNetWan = Math.max(0, maritalTaxAssetsWan - debtDeductionWan);
  const spouseMaritalWan = Number(caseData.spouseMaritalWan) || 0;
  const spouseClaimWan = opts.enableSpouseClaim
    ? round2(Math.max(0, (decedentMaritalNetWan - spouseMaritalWan) / 2))
    : 0;

  const childDeductionWan = (Number(caseData.adultChildren) || 0) * TAX_RULES_2026.adultChildDeductionWan;
  const baseDeductionsWan =
    TAX_RULES_2026.estateExemptionWan +
    TAX_RULES_2026.spouseDeductionWan +
    childDeductionWan +
    TAX_RULES_2026.funeralDeductionWan;

  const totalDeductionsWan = round2(baseDeductionsWan + debtDeductionWan + spouseClaimWan);
  const netTaxableWan = round2(Math.max(0, taxableGrossWan - totalDeductionsWan));
  const { taxWan, rateLabel, bracketText } = calcTaiwanEstateTax(netTaxableWan);
  const liquidityGapWan = round2(Math.max(0, taxWan - availableCashWan));

  const formulaSteps = [
    { label: `遺產計稅總額（已扣分年贈與 ${actualGiftWan} 萬）`, amountWan: taxableGrossWan },
    { label: `減：免稅額 1,333＋配偶 553＋子女 ${childDeductionWan}＋喪葬 138`, amountWan: -baseDeductionsWan },
    ...(debtDeductionWan > 0 ? [{ label: '減：生前未償債務（遺贈稅法 §17）', amountWan: -debtDeductionWan }] : []),
    { label: '減：配偶剩餘財產差額分配（民法 §1030-1）', amountWan: -spouseClaimWan },
    { label: '課稅遺產淨額', amountWan: netTaxableWan, emphasis: true },
    { label: `應納遺產稅（${bracketText}）`, amountWan: taxWan, emphasis: true }
  ];

  return {
    taxableGrossWan,
    actualGiftWan,
    baseDeductionsWan,
    debtDeductionWan,
    spouseClaimWan,
    totalDeductionsWan,
    netTaxableWan,
    taxWan,
    rateLabel,
    bracketText,
    availableCashWan: round2(availableCashWan),
    liquidityGapWan,
    formulaSteps
  };
}

export function calculateEstateScenario(caseData, options = {}, missingDocIds = []) {
  const complete = computeSingle(caseData, options, []);
  const cleanMissing = Array.isArray(missingDocIds) ? missingDocIds.filter(Boolean) : [];
  const reported = cleanMissing.length > 0 ? computeSingle(caseData, options, cleanMissing) : complete;

  const taxDiffWan = round2(reported.taxWan - complete.taxWan);
  const warnings = [];
  if (cleanMissing.length > 0) {
    for (const docId of cleanMissing) {
      const doc = (caseData.documents || []).find(d => d.id === docId);
      if (doc && doc.missingImpact) {
        warnings.push(`${doc.name}：${doc.missingImpact}`);
      }
    }
  }

  return {
    complete,
    reported,
    missingDocDelta: {
      hasMissingDocs: cleanMissing.length > 0,
      taxDiffWan,
      warnings
    }
  };
}
