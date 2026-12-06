import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  detectUnmaskedPii,
  validateCaseBundle
} from '../agents/scripts/validate-and-publish.mjs';

const LEGAL_SOURCES = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), 'agents', 'knowledge', 'legal-sources.json'), 'utf8')
);

function makeValidBundle() {
  return {
    id: 'case-sample',
    shortLabel: '範例案例',
    amountLabel: '5,000 萬',
    tagLabel: '全台前 10%',
    title: '測試案例標題',
    familyDesc: '測試家庭成員說明',
    marketTotalWan: 5000,
    spouseMaritalWan: 500,
    adultChildren: 2,
    hasPolicySwitch: false,
    hasCompanySwitch: false,
    documents: [
      {
        id: 'doc-1',
        category: '不動產',
        name: '土地建物謄本',
        toggleable: false,
        summary: '測試謄本摘要',
        preview: '所有權人：林Ｏ國，身分證 A123***789，帳號 004-****-8901'
      }
    ],
    assets: [
      {
        id: 'a1',
        name: '自住公寓',
        category: 'real_estate',
        marketWan: 3000,
        taxWan: 1200,
        marital: true,
        liquidStock: false,
        sourceDocId: 'doc-1'
      }
    ],
    debts: [],
    piiLogs: [
      { doc: '戶籍謄本', field: '身分證字號', rawPattern: '10 碼字號', masked: 'A123***789', action: '本機遮罩寫入' }
    ],
    redFlags: [
      {
        level: 'danger',
        title: '測試紅旗',
        detail: '測試紅旗細節',
        sources: ['tw-egta-art10']
      }
    ],
    advisorHitl: [
      {
        topic: '顧問覆核項目',
        aiDraft: 'AI 初判',
        advisorFix: '顧問修正',
        sources: ['tw-civil-art1030-1']
      }
    ],
    heirs: [
      { id: 'spouse', label: '配偶', initialWan: 2000, advisorWan: 2000 },
      { id: 'son', label: '長子', initialWan: 2000, advisorWan: 1500 },
      { id: 'daughter', label: '次女', initialWan: 1000, advisorWan: 1500 }
    ],
    disclaimer: '僅供前期盤點輔助，非正式法律或稅務意見。'
  };
}

test('Review Focus #1: detects unmasked Taiwan National ID, mobile phone, and 12-16 digit account numbers', () => {
  const leaks = detectUnmaskedPii('戶長身分證 A123456789，手機 0912345678，銀行帳號 00412345678901');
  assert.equal(leaks.length, 3);

  const safe = detectUnmaskedPii('戶長身分證 A123***789，手機 0912-***-678，帳號 004-****-8901');
  assert.equal(safe.length, 0);
});

test('Review Focus #1: validateCaseBundle blocks bundle containing unmasked PII', () => {
  const bundle = makeValidBundle();
  bundle.documents[0].preview = '洩漏個資：A123456789';
  const result = validateCaseBundle(bundle, LEGAL_SOURCES);
  assert.equal(result.ok, false);
  assert.ok(result.errors.some(e => e.includes('PII')));
});

test('Review Focus #2: validateCaseBundle rejects broken legal sourceId reference', () => {
  const bundle = makeValidBundle();
  bundle.redFlags[0].sources.push('tw-egta-nonexistent');
  const result = validateCaseBundle(bundle, LEGAL_SOURCES);
  assert.equal(result.ok, false);
  assert.ok(result.errors.some(e => e.includes('tw-egta-nonexistent')));
});

test('validateCaseBundle rejects asset referencing unknown sourceDocId', () => {
  const bundle = makeValidBundle();
  bundle.assets[0].sourceDocId = 'doc-missing';
  const result = validateCaseBundle(bundle, LEGAL_SOURCES);
  assert.equal(result.ok, false);
  assert.ok(result.errors.some(e => e.includes('doc-missing')));
});

test('validateCaseBundle accepts clean valid masked bundle', () => {
  const result = validateCaseBundle(makeValidBundle(), LEGAL_SOURCES);
  assert.equal(result.ok, true);
  assert.deepEqual(result.errors, []);
});

test('Review Fix #2: rejects unofficial https URL and empty redFlag sources', () => {
  const unofficialSources = {
    version: 'test',
    sources: {
      'tw-unofficial': {
        id: 'tw-unofficial',
        officialUrl: 'https://example.com/fake-law'
      }
    }
  };
  const b1 = makeValidBundle();
  b1.redFlags[0].sources = ['tw-unofficial'];
  b1.advisorHitl[0].sources = [];
  const r1 = validateCaseBundle(b1, unofficialSources);
  assert.equal(r1.ok, false);
  assert.ok(r1.errors.some(e => e.includes('official')));

  const b2 = makeValidBundle();
  b2.redFlags[0].sources = [];
  const r2 = validateCaseBundle(b2, LEGAL_SOURCES);
  assert.equal(r2.ok, false);
  assert.ok(r2.errors.some(e => e.includes('at least one')));
});

test('Polish #2: detects dashed unmasked bank account numbers while allowing masked accounts', () => {
  const leaks = detectUnmaskedPii('銀行帳號 004-1234-5678-901 與 808-1122-3344-5566');
  assert.equal(leaks.length, 2);

  const safe = detectUnmaskedPii('銀行帳號 004-****-8901，日期 2026-12-06，地號 03**-00**');
  assert.equal(safe.length, 0);
});
