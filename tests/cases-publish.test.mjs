import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { publishAllCases } from '../agents/scripts/validate-and-publish.mjs';

const ROOT = process.cwd();

test('publishAllCases validates and publishes Case A and Case B cleanly with zero errors', () => {
  const res = publishAllCases({ rootDir: ROOT });
  assert.deepEqual(res.errors, []);
  assert.deepEqual(res.published, ['case-a-taipei-retiree', 'case-b-sme-owner']);

  const caseA = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'site', 'data', 'case-a-taipei-retiree.json'), 'utf8')
  );
  assert.equal(caseA.marketTotalWan, 6800);
  assert.equal(caseA.documents.length, 8);
  assert.ok(caseA.documents.find(d => d.id === 'doc-a07' && d.toggleable === true));
  assert.ok(caseA.redFlags.length >= 4);
  assert.ok(caseA.advisorHitl.length >= 2);

  const caseB = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'site', 'data', 'case-b-sme-owner.json'), 'utf8')
  );
  assert.equal(caseB.marketTotalWan, 9800);
  assert.equal(caseB.documents.length, 7);
  assert.ok(caseB.documents.find(d => d.id === 'doc-b06' && d.toggleable === true));
  assert.equal(caseB.debts.length, 1);
  assert.equal(caseB.debts[0].amountWan, 500);
  assert.ok(caseB.redFlags.length >= 3);
  assert.ok(caseB.advisorHitl.length >= 2);
});
