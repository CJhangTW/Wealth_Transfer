import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { buildHeirPlan, applyHeirPlan } from '../site/js/domain/heir-plan.js';
import { evaluateReservedShares } from '../site/js/domain/reserved-share.js';
import { calculateEstateScenario } from '../site/js/domain/tax-engine.js';

const ROOT = process.cwd();
const CASE_A = JSON.parse(fs.readFileSync(path.join(ROOT, 'site', 'data', 'case-a-taipei-retiree.json'), 'utf8'));
const CASE_B = JSON.parse(fs.readFileSync(path.join(ROOT, 'site', 'data', 'case-b-sme-owner.json'), 'utf8'));
const sum = (heirs, key) => Math.round(heirs.reduce((s, h) => s + h[key], 0) * 100) / 100;

test('子女名單未變動時沿用案例原始數字，只換稱呼', () => {
  const plan = buildHeirPlan(CASE_A, [{ id: 'son', label: '長子' }, { id: 'daughter', label: '次女' }]);
  assert.equal(plan.changed, false);
  assert.equal(plan.adultChildren, 2);
  assert.deepEqual(plan.heirs.map(h => h.initialWan), [1300, 4600, 900]);
  assert.deepEqual(plan.heirs.map(h => h.advisorWan), [2400, 2600, 1800]);
  assert.equal(plan.heirs[1].label, '長子');
});

test('新增第三位子女：原始意願分 0 萬並亮紅燈，顧問方案補到特留分底線且總額不變', () => {
  const kids = [{ id: 'son', label: '長子' }, { id: 'daughter', label: '次女' }, { id: 'child-3', label: '三女' }];
  const { caseData } = applyHeirPlan(CASE_A, kids);
  assert.equal(caseData.adultChildren, 3);
  assert.equal(caseData.heirs.length, 4);
  assert.equal(caseData.heirs[3].initialWan, 0);
  assert.equal(sum(caseData.heirs, 'initialWan'), 6800);
  assert.equal(sum(caseData.heirs, 'advisorWan'), 6800);

  const before = evaluateReservedShares(caseData, { enableAdvisorAllocation: false });
  const after = evaluateReservedShares(caseData, { enableAdvisorAllocation: true });
  assert.equal(before.floorPct, 12.5);
  assert.equal(before.floorWan, 850);
  assert.equal(before.violated, true);
  assert.equal(after.violated, false);
});

test('新增子女多扣一份成年子女扣除額 56 萬', () => {
  const kids = [{ id: 'son', label: '長子' }, { id: 'daughter', label: '次女' }, { id: 'child-3', label: '三女' }];
  const { caseData } = applyHeirPlan(CASE_A, kids);
  const base = calculateEstateScenario(CASE_A).complete;
  const more = calculateEstateScenario(caseData).complete;
  assert.equal(base.netTaxableWan - more.netTaxableWan, 56);
  assert.equal(more.taxWan, 200.8);
});

test('移除次女：份額依比例分給其他人，總額與扣除額同步調整', () => {
  const { caseData } = applyHeirPlan(CASE_B, [{ id: 'son', label: '接班長子' }]);
  assert.equal(caseData.adultChildren, 1);
  assert.equal(caseData.heirs.length, 2);
  assert.equal(sum(caseData.heirs, 'initialWan'), 9300);
  assert.equal(sum(caseData.heirs, 'advisorWan'), 9300);
  assert.equal(evaluateReservedShares(caseData, { enableAdvisorAllocation: true }).violated, false);
});

test('六位子女時每人顧問分配都不低於特留分底線', () => {
  const kids = Array.from({ length: 6 }, (_, i) => ({ id: i < 2 ? ['son', 'daughter'][i] : `child-${i + 1}`, label: `子女 ${i + 1}` }));
  const { caseData } = applyHeirPlan(CASE_B, kids);
  const res = evaluateReservedShares(caseData, { enableAdvisorAllocation: true });
  assert.equal(res.violated, false);
  assert.equal(sum(caseData.heirs, 'advisorWan'), 9300);
});

test('勾選只留特留分：該子女固定在底線，其餘依比例分配且總額不變', () => {
  const kids = [{ id: 'son', label: '長子', reservedOnly: true }, { id: 'daughter', label: '次女' }];
  const { caseData, changed } = applyHeirPlan(CASE_A, kids);
  assert.equal(changed, true);
  const son = caseData.heirs.find(h => h.id === 'son');
  const floor = evaluateReservedShares(caseData).floorWan;
  assert.equal(son.initialWan, floor);
  assert.equal(son.advisorWan, floor);
  assert.equal(son.reservedOnly, true);
  assert.equal(sum(caseData.heirs, 'initialWan'), 6800);
  assert.equal(sum(caseData.heirs, 'advisorWan'), 6800);
  const adv = evaluateReservedShares(caseData, { enableAdvisorAllocation: true });
  assert.equal(adv.violated, false);
  assert.equal(adv.heirs.find(h => h.id === 'son').reservedOnly, true);
});

test('只留特留分的子女原本低於底線時會被補到底線', () => {
  const kids = [{ id: 'son', label: '長子' }, { id: 'daughter', label: '次女' }, { id: 'child-3', label: '三子', reservedOnly: true }];
  const { caseData } = applyHeirPlan(CASE_A, kids);
  const c3 = caseData.heirs.find(h => h.id === 'child-3');
  assert.equal(c3.initialWan, 850);
  assert.equal(c3.advisorWan, 850);
  assert.equal(sum(caseData.heirs, 'initialWan'), 6800);
  assert.equal(evaluateReservedShares(caseData, { enableAdvisorAllocation: true }).violated, false);
});
