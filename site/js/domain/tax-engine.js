import { TAX_RULES_2026, calcTaiwanEstateTax, round2 } from './tax-rules-2026.js';

export function calculateEstateTaxFromGross(taxableGrossWan, totalDeductionsWan) {
  const netTaxableWan = round2(Math.max(0, taxableGrossWan - totalDeductionsWan));
  return { netTaxableWan, ...calcTaiwanEstateTax(netTaxableWan) };
}

export function findDocumentByRole(caseData, role) {
  const docs = (caseData && caseData.documents) || [];
  const byRole = docs.find(d => d.docRole === role);
  if (byRole) return byRole;
  if (role === 'household') {
    return docs.find(d => d.category === '身分與親屬' || (d.name && d.name.includes('戶籍')));
  }
  if (role === 'intent') {
    return docs.find(d => d.category === '分配意願' || (d.name && d.name.includes('分配意願')));
  }
  return null;
}

export function resolveFamilyContext(caseData, familyOverrides = null) {
  const ov = familyOverrides || {};
  const defaultHasSpouse = caseData && caseData.hasSpouse !== undefined ? Boolean(caseData.hasSpouse) : true;
  const defaultChildren = Math.max(0, Math.min(5, Math.round(Number(caseData && caseData.adultChildren) || 0)));
  const defaultSpouseMarital = Math.max(0, Math.min(5000, Math.round(Number(caseData && caseData.spouseMaritalWan) || 0)));

  let hasSpouse = ov.hasSpouse !== undefined ? Boolean(ov.hasSpouse) : defaultHasSpouse;
  let adultChildren =
    ov.adultChildren !== undefined
      ? Math.max(0, Math.min(5, Math.round(Number(ov.adultChildren) || 0)))
      : defaultChildren;
  const spouseMaritalWan =
    ov.spouseMaritalWan !== undefined
      ? Math.max(0, Math.min(5000, Math.round(Number(ov.spouseMaritalWan) || 0)))
      : defaultSpouseMarital;

  if (!hasSpouse && adultChildren === 0) {
    adultChildren = 1;
  }

  const isModified =
    hasSpouse !== defaultHasSpouse ||
    adultChildren !== defaultChildren ||
    spouseMaritalWan !== defaultSpouseMarital;

  return {
    hasSpouse,
    adultChildren,
    spouseMaritalWan,
    defaultHasSpouse,
    defaultChildren,
    defaultSpouseMarital,
    noChildrenWithSpouse: hasSpouse && adultChildren === 0,
    isModified
  };
}

function computeSingle(caseData, options, missingDocIds, familyOverrides) {
  const opts = options || {};
  const missingSet = new Set(missingDocIds || []);
  const family = resolveFamilyContext(caseData, familyOverrides || opts.familyOverrides);

  const householdDoc = findDocumentByRole(caseData, 'household');
  const intentDoc = findDocumentByRole(caseData, 'intent');
  const missingHouseholdDoc = Boolean(householdDoc && missingSet.has(householdDoc.id));
  const missingIntentDoc = Boolean(intentDoc && missingSet.has(intentDoc.id));

  let taxableGrossWan = 0;
  let marketGrossWan = 0;
  let maritalTaxAssetsWan = 0;
  let liquidStockWan = 0;
  let availableCashWan = 0;

  for (const asset of caseData.assets || []) {
    if (missingSet.has(asset.sourceDocId)) continue;
    let taxVal = Number(asset.taxWan) || 0;
    const marketVal = Number(asset.marketWan) || 0;
    if (asset.category === 'insurance_risk' && opts.restructurePolicy) {
      taxVal = 0;
      availableCashWan += marketVal;
    }
    taxableGrossWan += taxVal;
    marketGrossWan += marketVal;
    if (asset.marital) maritalTaxAssetsWan += taxVal;
    if (asset.liquidStock) liquidStockWan += taxVal;
    if (asset.category === 'cash') availableCashWan += marketVal;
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
  const spouseClaimAllowed = family.hasSpouse && !missingHouseholdDoc;
  const spouseClaimWan =
    opts.enableSpouseClaim && spouseClaimAllowed
      ? round2(Math.max(0, (decedentMaritalNetWan - family.spouseMaritalWan) / 2))
      : 0;

  const spouseDeductionWan = !family.hasSpouse || missingHouseholdDoc ? 0 : TAX_RULES_2026.spouseDeductionWan;
  const childDeductionWan = missingHouseholdDoc
    ? 0
    : family.adultChildren * TAX_RULES_2026.adultChildDeductionWan;
  const baseDeductionsWan =
    TAX_RULES_2026.estateExemptionWan +
    spouseDeductionWan +
    childDeductionWan +
    TAX_RULES_2026.funeralDeductionWan;

  const totalDeductionsWan = round2(baseDeductionsWan + debtDeductionWan + spouseClaimWan);
  const { netTaxableWan, taxWan, rateLabel, bracketText } =
    calculateEstateTaxFromGross(taxableGrossWan, totalDeductionsWan);
  const liquidityGapWan = round2(Math.max(0, taxWan - availableCashWan));
  const marketNetWan = round2(Math.max(0, marketGrossWan - debtDeductionWan));

  let baseDeductionLabel;
  if (missingHouseholdDoc) {
    baseDeductionLabel = '減：免稅額 1,333＋喪葬 138（缺戶籍證明，暫不計配偶與子女扣除額）';
  } else if (!family.hasSpouse) {
    baseDeductionLabel = `減：免稅額 1,333＋無配偶 0＋子女 ${childDeductionWan}（${family.adultChildren} 人）＋喪葬 138`;
  } else {
    baseDeductionLabel = `減：免稅額 1,333＋配偶 ${spouseDeductionWan}＋子女 ${childDeductionWan}＋喪葬 138`;
  }

  let spouseClaimLabel = '減：配偶剩餘財產差額分配（民法 §1030-1）';
  if (!family.hasSpouse) {
    spouseClaimLabel = '減：配偶剩餘財產差額分配（無生存配偶不適用）';
  } else if (missingHouseholdDoc) {
    spouseClaimLabel = '減：配偶剩餘財產差額分配（缺戶籍證明暫無法舉證）';
  }

  const formulaSteps = [
    { label: `遺產計稅總額（已扣分年贈與 ${actualGiftWan} 萬）`, amountWan: taxableGrossWan },
    { label: baseDeductionLabel, amountWan: -baseDeductionsWan },
    ...(debtDeductionWan > 0 ? [{ label: '減：生前未償債務（遺贈稅法 §17）', amountWan: -debtDeductionWan }] : []),
    { label: spouseClaimLabel, amountWan: -spouseClaimWan },
    { label: '課稅遺產淨額', amountWan: netTaxableWan, emphasis: true },
    { label: `應納遺產稅（${bracketText}）`, amountWan: taxWan, emphasis: true }
  ];

  return {
    taxableGrossWan,
    marketGrossWan: round2(marketGrossWan),
    marketNetWan,
    actualGiftWan,
    giftLimitReached: giftYears > 0 && actualGiftWan >= liquidStockWan,
    spouseDeductionWan,
    childDeductionWan,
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
    missingHouseholdDoc,
    missingIntentDoc,
    family,
    formulaSteps
  };
}

export function calculateEstateScenario(caseData, options = {}, missingDocIds = [], familyOverrides = null) {
  const effectiveFamily = familyOverrides || (options && options.familyOverrides) || null;
  const complete = computeSingle(caseData, options, [], effectiveFamily);
  const cleanMissing = Array.isArray(missingDocIds) ? missingDocIds.filter(Boolean) : [];
  const reported = cleanMissing.length > 0 ? computeSingle(caseData, options, cleanMissing, effectiveFamily) : complete;

  const taxDiffWan = round2(reported.taxWan - complete.taxWan);
  const cashGapDiffWan = round2(reported.liquidityGapWan - complete.liquidityGapWan);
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
    family: complete.family,
    missingDocDelta: {
      hasMissingDocs: cleanMissing.length > 0,
      missingCount: cleanMissing.length,
      taxDiffWan,
      cashGapDiffWan,
      missingHouseholdDoc: reported.missingHouseholdDoc,
      missingIntentDoc: reported.missingIntentDoc,
      warnings
    }
  };
}
