export const TAX_RULES_2026 = Object.freeze({
  yearLabel: '民國 115 年（2026）',
  estateExemptionWan: 1333,
  spouseDeductionWan: 553,
  adultChildDeductionWan: 56,
  funeralDeductionWan: 138,
  annualGiftExemptionWan: 244,
  bracket1MaxWan: 5621,
  bracket2MaxWan: 11242,
  bracket2DiffWan: 281.05,
  bracket3DiffWan: 843.15
});

export function round2(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

export function calcTaiwanEstateTax(netTaxableWan) {
  const net = Math.max(0, Number(netTaxableWan) || 0);
  if (net <= 0) {
    return { taxWan: 0, rateLabel: '0%', bracketText: '免稅（遺產淨額 ≤ 0）' };
  }
  if (net <= TAX_RULES_2026.bracket1MaxWan) {
    return {
      taxWan: round2(net * 0.1),
      rateLabel: '10%',
      bracketText: '5,621 萬以下 × 10%'
    };
  }
  if (net <= TAX_RULES_2026.bracket2MaxWan) {
    return {
      taxWan: round2(net * 0.15 - TAX_RULES_2026.bracket2DiffWan),
      rateLabel: '15%',
      bracketText: '5,621 萬～1 億 1,242 萬 × 15% － 累進差額 281.05 萬'
    };
  }
  return {
    taxWan: round2(net * 0.2 - TAX_RULES_2026.bracket3DiffWan),
    rateLabel: '20%',
    bracketText: '逾 1 億 1,242 萬 × 20% － 累進差額 843.15 萬'
  };
}
