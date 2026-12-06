import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { detectUnmaskedPii, redactPiiText } from '../site/js/domain/pii-gateway.js';

test('redactPiiText masks Taiwan ID, mobile phone, continuous and dashed bank accounts cleanly', () => {
  const raw = '戶長身分證 A123456789，手機 0912-345-678，台銀 00412345678901，合庫 006-1234-5678-901。去年一次躉繳保單且有房貸 500 萬。';
  const result = redactPiiText(raw);

  assert.equal(detectUnmaskedPii(result.redactedText).length, 0, 'redacted output must have zero unmasked PII');
  assert.ok(result.redactedText.includes('A123***789'));
  assert.ok(result.redactedText.includes('0912-***-678'));
  assert.ok(result.redactedText.includes('004-****-8901'));
  assert.ok(result.redactedText.includes('006-****-8901'));
  assert.equal(result.redactions.length, 4);
  assert.ok(result.riskHints.some(h => h.sourceId === 'tw-mof-substance-tax'));
  assert.ok(result.riskHints.some(h => h.sourceId === 'tw-egta-art17'));
});

test('redactPiiText leaves already-masked text and normal dates untouched', () => {
  const safe = '日期 2026-12-07，身分證 A123***789，帳號 004-****-8901，公告現值 1,150 萬。';
  const result = redactPiiText(safe);
  assert.equal(result.redactedText, safe);
  assert.equal(result.redactions.length, 0);
});

test('agents/scripts/redact-raw.mjs CLI redacts input file into clean output file', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wt-redact-'));
  const inFile = path.join(tmpDir, 'raw.txt');
  const outFile = path.join(tmpDir, 'clean.txt');
  fs.writeFileSync(inFile, '客戶 B120987654，電話 0988777666，帳號 808-1122-3344-5566', 'utf8');

  execFileSync('node', ['agents/scripts/redact-raw.mjs', inFile, outFile], { cwd: process.cwd() });
  const cleaned = fs.readFileSync(outFile, 'utf8');
  assert.equal(detectUnmaskedPii(cleaned).length, 0);
  assert.ok(cleaned.includes('B120***654'));
  fs.rmSync(tmpDir, { recursive: true, force: true });
});
