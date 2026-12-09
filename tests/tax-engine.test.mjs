import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { calcTaiwanEstateTax } from '../site/js/domain/tax-rules-2026.js';
import { calculateEstateScenario, calculateEstateTaxFromGross } from '../site/js/domain/tax-engine.js';
import { evaluateReservedShares, rebalanceCustomShares } from '../site/js/domain/reserved-share.js';
import { evaluateDynamicAuditFlags } from '../site/js/domain/dynamic-audit.js';
import { buildDispatchChecklist } from '../site/js/domain/dispatch-plan.js';
import * as personalEstate from '../site/js/domain/personal-estate.js';

const ROOT = process.cwd();
const CASE_A = JSON.parse(fs.readFileSync(path.join(ROOT, 'site', 'data', 'case-a-taipei-retiree.json'), 'utf8'));
const CASE_B = JSON.parse(fs.readFileSync(path.join(ROOT, 'site', 'data', 'case-b-sme-owner.json'), 'utf8'));

const PERSONAL_BASE = { grossWan: 8000, cashWan: 200, hasSpouse: true, adultChildren: 2 };

test('帶入案例 A／B 後，個人基準與完整案例一致，保留策略所需的金額', () => {
  for (const caseData of [CASE_A, CASE_B]) {
    const baseline = calculateEstateScenario(caseData);
    const values = personalEstate.getPersonalEstateSeed(caseData, baseline);
    const personal = personalEstate.calculatePersonalEstateScenario(values);
    assert.deepEqual(
      [personal.taxableGrossWan, personal.availableCashWan, personal.taxWan, personal.cashGapWan],
      [baseline.complete.taxableGrossWan, baseline.complete.availableCashWan,
        baseline.complete.taxWan, baseline.complete.liquidityGapWan]
    );
  }
  const a = personalEstate.getPersonalEstateSeed(CASE_A, calculateEstateScenario(CASE_A));
  const b = personalEstate.getPersonalEstateSeed(CASE_B, calculateEstateScenario(CASE_B));
  assert.deepEqual([a.giftableWan, a.decedentMaritalNetWan, a.spouseMaritalNetWan,
    a.removedInsuranceWan, a.newInsuranceCashWan], [1300, 3900, 600, 700, 700]);
  assert.equal(b.debtWan, 500);
  assert.equal(b.removedInsuranceWan, null);
});

test('分年贈與達到資產上限後，增加年數不再改變稅額並回報上限', () => {
  const input = { ...PERSONAL_BASE, giftableWan: 300 };
  const first = personalEstate.calculatePersonalEstateScenario(input, { giftYears: 1 });
  const second = personalEstate.calculatePersonalEstateScenario(input, { giftYears: 2 });
  const fourth = personalEstate.calculatePersonalEstateScenario(input, { giftYears: 4 });
  assert.deepEqual([first.giftWan, first.giftLimitReached], [244, false]);
  assert.deepEqual([second.giftWan, second.giftLimitReached, second.taxWan], [300, true, 556.4]);
  assert.equal(fourth.taxWan, second.taxWan);
});

test('個人試算使用本人的家庭條件與現金，空值和零分開處理', () => {
  const calculate = personalEstate.calculatePersonalEstateScenario;
  const partial = calculate({ ...PERSONAL_BASE, cashWan: null, hasSpouse: false, adultChildren: 0 });
  assert.equal(partial.taxWan, 698.3);
  assert.equal(partial.cashGapWan, null);
  assert.equal(calculate({ ...PERSONAL_BASE, cashWan: 0 }).cashGapWan, 598.55);
  assert.equal(calculate({ ...PERSONAL_BASE, adultChildren: null }).taxWan, null);
});

test('個人試算只套用資料已填齊的策略，重新確認前先保留其他策略結果', () => {
  const input = { ...PERSONAL_BASE, giftableWan: 300, removedInsuranceWan: 200, newInsuranceCashWan: 100,
    decedentMaritalNetWan: 2600, spouseMaritalNetWan: 600 };
  const options = { giftYears: 2, policy: true, spouseClaim: true, spouseNeedsReview: true };
  const calculate = personalEstate.calculatePersonalEstateScenario;
  const pending = calculate(input, options);
  assert.deepEqual(pending.pending.spouse, ['重新確認婚後財產淨額']);
  assert.deepEqual([pending.giftWan, pending.insuranceWan, pending.availableCashWan, pending.taxWan, pending.cashGapWan],
    [300, 200, 300, 536.4, 236.4]);
  const confirmed = calculate(input, { ...options, spouseNeedsReview: false });
  assert.deepEqual([confirmed.spouseClaimWan, confirmed.taxWan, confirmed.cashGapWan], [1000, 436.4, 136.4]);
  const incomplete = calculate({ ...input, newInsuranceCashWan: null }, { ...options, spouseClaim: false });
  assert.deepEqual(incomplete.pending.policy, ['預計新增的可用現金']);
  assert.deepEqual([incomplete.giftWan, incomplete.insuranceWan, incomplete.availableCashWan], [300, 0, 200]);
});

test('個人遺產總額不足時不套用超額的保單減項與現金增額', () => {
  const result = personalEstate.calculatePersonalEstateScenario(
    { ...PERSONAL_BASE, grossWan: 400, giftableWan: 200, removedInsuranceWan: 300, newInsuranceCashWan: 100 },
    { giftYears: 1, policy: true }
  );
  assert.deepEqual([result.giftWan, result.insuranceWan, result.availableCashWan], [200, 0, 200]);
  assert.match(result.pending.policy.join(''), /超過/);
});

test('2026 Taiwan estate tax progressive brackets (10% / 15% / 20%)', () => {
  assert.equal(calcTaiwanEstateTax(0).taxWan, 0);
  assert.equal(calcTaiwanEstateTax(2064).taxWan, 206.4);
  assert.equal(calcTaiwanEstateTax(5621).taxWan, 562.1);
  assert.equal(calcTaiwanEstateTax(5621).rateLabel, '10%');
  assert.equal(calcTaiwanEstateTax(5764).taxWan, 583.55);
  assert.equal(calcTaiwanEstateTax(5764).rateLabel, '15%');
  assert.equal(calcTaiwanEstateTax(12000).taxWan, 1556.85);
  assert.equal(calcTaiwanEstateTax(12000).rateLabel, '20%');
});

test('Case A baseline: 4200 taxable gross, 206.4 tax, 6.4 cash liquidity gap', () => {
  const { complete } = calculateEstateScenario(CASE_A, {}, []);
  assert.equal(complete.taxableGrossWan, 4200);
  assert.equal(complete.totalDeductionsWan, 2136);
  assert.equal(complete.netTaxableWan, 2064);
  assert.equal(complete.taxWan, 206.4);
  assert.equal(complete.availableCashWan, 200);
  assert.equal(complete.liquidityGapWan, 6.4);
});

test('自訂案例 A 計稅總額在兩個級距交界前後正確套用累進稅率', () => {
  const { complete } = calculateEstateScenario(CASE_A);
  const boundaries = [
    [7756, 5620, '10%', 562],
    [7757, 5621, '10%', 562.1],
    [7758, 5622, '15%', 562.25],
    [13377, 11241, '15%', 1405.1],
    [13378, 11242, '15%', 1405.25],
    [13379, 11243, '20%', 1405.45]
  ];

  for (const [gross, net, rate, tax] of boundaries) {
    const result = calculateEstateTaxFromGross(gross, complete.totalDeductionsWan);
    assert.deepEqual(
      [result.netTaxableWan, result.rateLabel, result.taxWan],
      [net, rate, tax],
      `計稅總額 ${gross} 萬`
    );
  }
});

test('自訂總額低於扣除額時淨額與預估遺產稅為零', () => {
  const result = calculateEstateTaxFromGross(2000, 2136);
  assert.equal(result.netTaxableWan, 0);
  assert.equal(result.taxWan, 0);
});

test('Case A with spouse claim (§1030-1) drops tax to 41.4 萬', () => {
  const { complete } = calculateEstateScenario(CASE_A, { enableSpouseClaim: true }, []);
  assert.equal(complete.spouseClaimWan, 1650);
  assert.equal(complete.netTaxableWan, 414);
  assert.equal(complete.taxWan, 41.4);
});

test('Case A policy restructure + spouse claim drops tax to 6.4 萬 and clears cash gap', () => {
  const { complete } = calculateEstateScenario(
    CASE_A,
    { restructurePolicy: true, enableSpouseClaim: true },
    []
  );
  assert.equal(complete.taxableGrossWan, 3500);
  assert.equal(complete.availableCashWan, 900);
  assert.equal(complete.spouseClaimWan, 1300);
  assert.equal(complete.netTaxableWan, 64);
  assert.equal(complete.taxWan, 6.4);
  assert.equal(complete.liquidityGapWan, 0);
});

test('Review Focus #3: Case A 10-year gifting caps at 1300 liquid stock and never produces negative cash/net/§1030-1', () => {
  const { complete } = calculateEstateScenario(
    CASE_A,
    { annualGiftYears: 10, enableSpouseClaim: true, restructurePolicy: true },
    []
  );
  assert.equal(complete.actualGiftWan, 1300);
  assert.equal(complete.availableCashWan, 900);
  assert.ok(complete.spouseClaimWan >= 0);
  assert.ok(complete.netTaxableWan >= 0);
  assert.ok(complete.taxWan >= 0);
  assert.equal(Number.isNaN(complete.taxWan), false);
});

test('Case B baseline (526.4 萬) and spouse claim (206.4 萬)', () => {
  const base = calculateEstateScenario(CASE_B, {}, []).complete;
  assert.equal(base.taxableGrossWan, 7900);
  assert.equal(base.debtDeductionWan, 500);
  assert.equal(base.totalDeductionsWan, 2636);
  assert.equal(base.netTaxableWan, 5264);
  assert.equal(base.rateLabel, '10%');
  assert.equal(base.taxWan, 526.4);

  const claimed = calculateEstateScenario(CASE_B, { enableSpouseClaim: true }, []).complete;
  assert.equal(claimed.spouseClaimWan, 3200);
  assert.equal(claimed.netTaxableWan, 2064);
  assert.equal(claimed.taxWan, 206.4);
});

test('Review Focus #4: missing-doc toggles compute exact deltas and survive combined strategies', () => {
  const missA = calculateEstateScenario(CASE_A, {}, ['doc-a07']);
  assert.equal(missA.missingDocDelta.hasMissingDocs, true);
  assert.equal(missA.missingDocDelta.taxDiffWan, -30);

  const missB = calculateEstateScenario(CASE_B, {}, ['doc-b06']);
  assert.equal(missB.reported.netTaxableWan, 5764);
  assert.equal(missB.reported.rateLabel, '15%');
  assert.equal(missB.reported.taxWan, 583.55);
  assert.equal(missB.missingDocDelta.taxDiffWan, 57.15);

  const missBCombo = calculateEstateScenario(
    CASE_B,
    { enableSpouseClaim: true, annualGiftYears: 3 },
    ['doc-b06']
  );
  assert.equal(Number.isNaN(missBCombo.reported.taxWan), false);
  assert.equal(Number.isNaN(missBCombo.missingDocDelta.taxDiffWan), false);
  assert.ok(missBCombo.missingDocDelta.taxDiffWan > 0);
});

test('Reserved shares (Civil Code §1223) catch initial violations and pass under advisor plan', () => {
  const resA0 = evaluateReservedShares(CASE_A, { enableAdvisorAllocation: false });
  assert.equal(resA0.marketNetWan, 6800);
  assert.equal(resA0.violated, true);
  assert.equal(resA0.heirs.find(h => h.id === 'daughter').violated, true);

  const resA1 = evaluateReservedShares(CASE_A, { enableAdvisorAllocation: true });
  assert.equal(resA1.violated, false);

  const resB0 = evaluateReservedShares(CASE_B, { enableAdvisorAllocation: false });
  assert.equal(resB0.marketNetWan, 9300);
  assert.equal(resB0.floorWan, 1550);
  assert.equal(resB0.violated, true);

  const resB1 = evaluateReservedShares(CASE_B, { enableAdvisorAllocation: true });
  assert.equal(resB1.violated, false);
});

test('Dispatch checklist dynamically reflects selected strategies', () => {
  const listB = buildDispatchChecklist(CASE_B, {
    enableSpouseClaim: true,
    enableClosedCompany: true,
    enableAdvisorAllocation: true
  });
  assert.ok(listB.some(i => i.party === 'lawyer'));
  assert.ok(listB.some(i => i.party === 'cpa'));
  assert.ok(listB.some(i => i.party === 'corporate_legal'));
  assert.ok(listB.some(i => i.party === 'bank_scrivener'));
});

test('Polish #3 & #5: formula label scales dynamically with adultChildren and Case B default CPA cites debt verification', () => {
  const threeChildCase = { ...CASE_A, adultChildren: 3 };
  const { complete } = calculateEstateScenario(threeChildCase, {}, []);
  assert.ok(
    complete.formulaSteps.some(s => s.label.includes('子女 168')),
    'formula label should show 3 * 56 = 168'
  );

  const defaultDispatchB = buildDispatchChecklist(CASE_B, {});
  const cpaItem = defaultDispatchB.find(i => i.party === 'cpa');
  assert.ok(cpaItem, 'Case B with debt should include CPA item');
  assert.ok(cpaItem.task.includes('未償債務'), `expected debt task, got: ${cpaItem.task}`);
  assert.equal(cpaItem.task.includes('244'), false, 'should not mention annual gift when annualGiftYears is 0');
});

test('Ticket 01: missing household doc suspends spouse/child deductions & §1030-1; missing intent falls back to statutory shares', () => {
  const missHousehold = calculateEstateScenario(CASE_A, { enableSpouseClaim: true }, ['doc-a01']);
  assert.equal(missHousehold.missingDocDelta.missingHouseholdDoc, true);
  assert.equal(missHousehold.reported.spouseDeductionWan, 0);
  assert.equal(missHousehold.reported.childDeductionWan, 0);
  assert.equal(missHousehold.reported.spouseClaimWan, 0);
  assert.equal(missHousehold.reported.baseDeductionsWan, 1471);
  assert.equal(missHousehold.reported.netTaxableWan, 2729);
  assert.equal(missHousehold.reported.taxWan, 272.9);
  assert.equal(missHousehold.complete.taxWan, 41.4);

  const missCash = calculateEstateScenario(CASE_A, {}, ['doc-a05']);
  assert.equal(missCash.reported.availableCashWan, 0);
  assert.equal(missCash.reported.liquidityGapWan, 186.4);

  const missIntent = evaluateReservedShares(CASE_A, { enableAdvisorAllocation: false }, ['doc-a08']);
  assert.equal(missIntent.missingIntentDoc, true);
  assert.equal(missIntent.allocationSource, 'statutory_fallback');
  assert.equal(missIntent.violated, false);
  assert.equal(missIntent.heirs.length, 3);
  assert.ok(missIntent.heirs.every(h => Math.abs(h.pct - 33.33) <= 0.05));
});

test('Ticket 02: family parameter overrides (children 0..5, no spouse, spouse marital assets) drive tax & guardrails', () => {
  const fourKids = calculateEstateScenario(CASE_A, {}, [], { adultChildren: 4 });
  assert.equal(fourKids.complete.childDeductionWan, 224);
  assert.equal(fourKids.complete.netTaxableWan, 1952);
  assert.equal(fourKids.complete.taxWan, 195.2);

  const noSpouse = calculateEstateScenario(CASE_A, { enableSpouseClaim: true }, [], {
    hasSpouse: false,
    adultChildren: 2
  });
  assert.equal(noSpouse.complete.spouseDeductionWan, 0);
  assert.equal(noSpouse.complete.spouseClaimWan, 0);
  assert.equal(noSpouse.complete.netTaxableWan, 2617);
  assert.equal(noSpouse.complete.taxWan, 261.7);

  const zeroKidsWithSpouse = calculateEstateScenario(CASE_A, {}, [], { hasSpouse: true, adultChildren: 0 });
  assert.equal(zeroKidsWithSpouse.complete.childDeductionWan, 0);
  assert.equal(zeroKidsWithSpouse.family.noChildrenWithSpouse, true);
  assert.equal(zeroKidsWithSpouse.complete.taxWan, 217.6);

  const clampedBothZero = calculateEstateScenario(CASE_A, {}, [], { hasSpouse: false, adultChildren: 0 });
  assert.equal(clampedBothZero.family.adultChildren, 1);

  const wealthySpouse = calculateEstateScenario(CASE_A, { enableSpouseClaim: true }, [], {
    spouseMaritalWan: 4000
  });
  assert.equal(wealthySpouse.complete.spouseClaimWan, 0);

  const noSpouseDispatch = buildDispatchChecklist(CASE_A, { enableSpouseClaim: true }, { hasSpouse: false });
  assert.equal(noSpouseDispatch.some(d => d.party === 'cpa'), false);
});

test('Ticket 03: dynamic heirs, 0-child/no-spouse reserved shares, linked 100% rebalancing, and lawyer dispatch linkage', () => {
  // 3 children + spouse => 4 heirs => floor 12.5%
  const fourHeirsInit = evaluateReservedShares(CASE_A, { allocationMode: 'initial' }, [], {
    hasSpouse: true,
    adultChildren: 3
  });
  assert.equal(fourHeirsInit.heirs.length, 4);
  assert.equal(fourHeirsInit.floorPct, 12.5);
  assert.equal(fourHeirsInit.violated, true);

  // Advisor mode with 4 heirs guarantees all compliant
  const fourHeirsAdvisor = evaluateReservedShares(CASE_A, { allocationMode: 'advisor' }, [], {
    hasSpouse: true,
    adultChildren: 3
  });
  assert.equal(fourHeirsAdvisor.heirs.length, 4);
  assert.equal(fourHeirsAdvisor.violated, false);

  // No spouse + 2 children => 2 heirs => floor 25%
  const noSpouseTwoKids = evaluateReservedShares(CASE_A, { allocationMode: 'initial' }, [], {
    hasSpouse: false,
    adultChildren: 2
  });
  assert.equal(noSpouseTwoKids.heirs.length, 2);
  assert.equal(noSpouseTwoKids.floorPct, 25);
  assert.equal(noSpouseTwoKids.violated, true);

  // Spouse + 0 children => sole spouse => floor 50%, 100% share
  const zeroKids = evaluateReservedShares(CASE_A, {}, [], { hasSpouse: true, adultChildren: 0 });
  assert.equal(zeroKids.heirs.length, 1);
  assert.equal(zeroKids.floorPct, 50);
  assert.equal(zeroKids.noChildrenWithSpouse, true);
  assert.equal(zeroKids.violated, false);

  // Linked auto-balancing always sums to 100
  const balanced = rebalanceCustomShares({ spouse: 34, son: 33, daughter: 33 }, 'son', 80, [
    'spouse',
    'son',
    'daughter'
  ]);
  const totalPct = Math.round((balanced.spouse + balanced.son + balanced.daughter) * 100) / 100;
  assert.equal(totalPct, 100);
  assert.equal(balanced.son, 80);

  const customEval = evaluateReservedShares(CASE_A, { allocationMode: 'custom', customShares: balanced }, []);
  assert.equal(customEval.violated, true);

  const violatedDispatch = buildDispatchChecklist(CASE_A, { allocationMode: 'custom' }, {}, customEval);
  const lawyer = violatedDispatch.find(d => d.party === 'lawyer');
  assert.ok(lawyer && lawyer.task.includes('特留分侵害預警'));
});

test('Ticket 04: dynamic audit flags stay synced with live tax/reserved shares and expose missing-doc blindspots with valid legal sources', () => {
  const legalSources = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'site', 'data', 'legal-sources.json'), 'utf8')
  );

  // Case A baseline: cash gap + policy risk + 2yr gift + reserved share violation
  const liveA = evaluateDynamicAuditFlags(CASE_A, {});
  assert.equal(liveA.counts.blindspot, 0);
  assert.ok(liveA.flags.some(f => f.id === 'cash-liquidity-gap' && f.title.includes('206.4')));
  assert.ok(liveA.flags.some(f => f.id === 'risk-reserved-share' && f.title.includes('16.67%')));

  // Case A missing household + policy + intent => 3 blindspots
  const missA = evaluateDynamicAuditFlags(CASE_A, { missingDocs: ['doc-a01', 'doc-a06', 'doc-a08'] });
  assert.ok(missA.flags.some(f => f.id === 'blindspot-household'));
  assert.ok(missA.flags.some(f => f.id === 'blindspot-policy-a5'));
  assert.ok(missA.flags.some(f => f.id === 'blindspot-intent'));

  // Case B missing debt proof => 15% bracket jump flag + debt blindspot
  const missB = evaluateDynamicAuditFlags(CASE_B, { missingDocs: ['doc-b06'] });
  assert.ok(missB.flags.some(f => f.id === 'tax-bracket-jump' && f.title.includes('15%')));
  assert.ok(missB.flags.some(f => f.id === 'blindspot-debt-d1'));

  // Every generated flag binds at least one valid official sourceId
  for (const res of [liveA, missA, missB]) {
    for (const flag of res.flags) {
      assert.ok(Array.isArray(flag.sources) && flag.sources.length > 0, `flag ${flag.id} missing sources`);
      for (const sid of flag.sources) {
        assert.ok(legalSources.sources[sid], `unknown legal sourceId ${sid} on flag ${flag.id}`);
      }
    }
  }
});
