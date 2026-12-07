import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyFamily } from '../site/js/domain/family-segment.js';

const base = { parentAge: 74, health: 'chronic_stable', capacity: 'self', marital: 'both', trigger: 'none', assetBand: '500to3000' };

test('世代財策師 Demo 家庭（74 歲高血壓穩定、雙親健在）歸入 A 預防型', () => {
  const r = classifyFamily(base);
  assert.equal(r.segmentId, 'A');
  assert.equal(r.track.id, 'inventory');
});

test('分群依序判斷：無法表達意願優先排除，即使一方過世', () => {
  assert.equal(classifyFamily({ ...base, capacity: 'unable', marital: 'widowed' }).segmentId, 'excluded');
});

test('一方過世歸入 C，即使年齡 ≥ 80', () => {
  assert.equal(classifyFamily({ ...base, marital: 'widowed', parentAge: 86 }).segmentId, 'C');
});

test('B 急迫型邊界：80 歲、85 歲以上、健康不穩、住院或確診', () => {
  assert.equal(classifyFamily({ ...base, parentAge: 79 }).segmentId, 'A');
  assert.equal(classifyFamily({ ...base, parentAge: 80 }).segmentId, 'B');
  assert.equal(classifyFamily({ ...base, parentAge: 88 }).segmentId, 'B');
  assert.equal(classifyFamily({ ...base, health: 'mci' }).segmentId, 'B');
  assert.equal(classifyFamily({ ...base, trigger: 'hospital' }).segmentId, 'B');
  assert.equal(classifyFamily({ ...base, trigger: 'diagnosis' }).segmentId, 'B');
  const r = classifyFamily({ ...base, parentAge: 82, trigger: 'hospital' });
  assert.equal(r.reasons.length, 2);
});

test('父母未滿 65 歲且無急迫事件歸入其他', () => {
  assert.equal(classifyFamily({ ...base, parentAge: 60 }).segmentId, 'other');
  assert.equal(classifyFamily({ ...base, parentAge: 64 }).segmentId, 'other');
  assert.equal(classifyFamily({ ...base, parentAge: 65 }).segmentId, 'A');
});

test('資產規模只決定建議路線，不影響分群', () => {
  assert.equal(classifyFamily({ ...base, assetBand: 'over3000' }).segmentId, 'A');
  assert.equal(classifyFamily({ ...base, assetBand: 'over3000' }).track.id, 'advisor');
  assert.equal(classifyFamily({ ...base, assetBand: 'under500' }).track.id, 'basic');
});

test('3,000 萬以上依資產型態導向最接近的示範案例', () => {
  assert.equal(classifyFamily({ ...base, assetBand: 'over3000' }).track.caseId, 'case-a-taipei-retiree');
  assert.equal(classifyFamily({ ...base, assetBand: 'over3000', assetType: 'property' }).track.caseId, 'case-a-taipei-retiree');
  assert.equal(classifyFamily({ ...base, assetBand: 'over3000', assetType: 'company' }).track.caseId, 'case-b-sme-owner');
  assert.equal(classifyFamily({ ...base, assetType: 'company' }).track.caseId, undefined);
});

test('每個結果都附觸發原因', () => {
  for (const age of [50, 70, 82]) {
    assert.ok(classifyFamily({ ...base, parentAge: age }).reasons.length >= 1);
  }
});
