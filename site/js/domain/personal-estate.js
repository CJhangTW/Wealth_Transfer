import { calculateEstateTaxFromGross } from './tax-engine.js';
import { TAX_RULES_2026, round2 } from './tax-rules-2026.js';

function isAmount(value) {
  return Number.isFinite(value) && value >= 0 && Number.isSafeInteger(Math.round(value * 100));
}

export function getPersonalEstateSeed(caseData, { complete, family }) {
  const insurance = caseData.assets.filter(asset => asset.category === 'insurance_risk');
  const sum = (assets, key) => round2(assets.reduce((total, asset) => total + asset[key], 0));
  const maritalAssetsWan = sum(caseData.assets.filter(asset => asset.marital), 'taxWan');
  return {
    grossWan: complete.taxableGrossWan,
    cashWan: complete.availableCashWan,
    debtWan: complete.debtDeductionWan,
    hasSpouse: family.hasSpouse,
    adultChildren: family.adultChildren,
    giftableWan: sum(caseData.assets.filter(asset => asset.liquidStock), 'taxWan'),
    decedentMaritalNetWan: round2(Math.max(0, maritalAssetsWan - complete.debtDeductionWan)),
    spouseMaritalNetWan: family.spouseMaritalWan,
    removedInsuranceWan: insurance.length ? sum(insurance, 'taxWan') : null,
    newInsuranceCashWan: insurance.length ? sum(insurance, 'marketWan') : null
  };
}

export function calculatePersonalEstateScenario(input, options = {}) {
  const rules = TAX_RULES_2026;
  const pending = { base: [], gift: [], policy: [], spouse: [] };
  const hasGross = isAmount(input.grossWan);
  const hasCash = isAmount(input.cashWan);
  const hasFamily = typeof input.hasSpouse === 'boolean';
  const hasChildren = Number.isSafeInteger(input.adultChildren) && input.adultChildren >= 0;
  const debtWan = input.debtWan ?? 0;
  if (!hasGross) pending.base.push('遺產計稅總額');
  if (!hasCash) pending.base.push('可用現金');
  if (!hasFamily) pending.base.push('是否有生存配偶');
  if (!hasChildren) pending.base.push('成年子女人數');
  if (!isAmount(debtWan)) pending.base.push('可扣除債務');

  let giftWan = 0;
  const giftYears = Math.min(10, Math.max(0, options.giftYears || 0));
  if (giftYears > 0) {
    if (!isAmount(input.giftableWan)) pending.gift.push('可用於分年贈與的資產金額');
    else if (hasGross && input.giftableWan > input.grossWan) pending.gift.push('可贈與資產金額超過遺產計稅總額');
    else if (hasGross) giftWan = round2(Math.min(input.giftableWan, giftYears * rules.annualGiftExemptionWan));
  }

  let insuranceWan = 0;
  let insuranceCashWan = 0;
  if (options.policy) {
    if (!isAmount(input.removedInsuranceWan)) pending.policy.push('預計自計稅總額移出的金額');
    if (!isAmount(input.newInsuranceCashWan)) pending.policy.push('預計新增的可用現金');
    if (hasGross && isAmount(input.removedInsuranceWan) && input.removedInsuranceWan > round2(input.grossWan - giftWan)) {
      pending.policy.push('保單移出金額超過贈與調整後的計稅總額');
    }
    if (hasGross && pending.policy.length === 0) {
      insuranceWan = input.removedInsuranceWan;
      insuranceCashWan = input.newInsuranceCashWan;
    }
  }

  let spouseClaimWan = 0;
  if (options.spouseClaim && input.hasSpouse === true) {
    if (!isAmount(input.decedentMaritalNetWan)) pending.spouse.push('被繼承人的婚後財產淨額');
    if (!isAmount(input.spouseMaritalNetWan)) pending.spouse.push('生存配偶的婚後財產淨額');
    if (pending.spouse.length === 0) {
      if (options.spouseNeedsReview) pending.spouse.push('重新確認婚後財產淨額');
      else spouseClaimWan = round2(Math.max(0, (input.decedentMaritalNetWan - input.spouseMaritalNetWan) / 2));
    }
  }

  const taxableGrossWan = hasGross ? round2(input.grossWan - giftWan - insuranceWan) : null;
  const deductionsWan = hasFamily && hasChildren && isAmount(debtWan)
    ? round2(rules.estateExemptionWan + rules.funeralDeductionWan +
        (input.hasSpouse ? rules.spouseDeductionWan : 0) +
        input.adultChildren * rules.adultChildDeductionWan + debtWan + spouseClaimWan)
    : null;
  const tax = taxableGrossWan !== null && deductionsWan !== null
    ? calculateEstateTaxFromGross(taxableGrossWan, deductionsWan)
    : { taxWan: null, netTaxableWan: null, rateLabel: null, bracketText: null };
  const availableCashWan = hasCash ? round2(input.cashWan + insuranceCashWan) : null;
  const cashGapWan = tax.taxWan !== null && availableCashWan !== null
    ? round2(Math.max(0, tax.taxWan - availableCashWan))
    : null;
  return {
    ...tax, taxableGrossWan, deductionsWan, giftWan, insuranceWan, insuranceCashWan, spouseClaimWan,
    giftLimitReached: giftYears > 0 && hasGross && pending.gift.length === 0 && giftWan >= input.giftableWan,
    availableCashWan, cashGapWan, pending
  };
}
