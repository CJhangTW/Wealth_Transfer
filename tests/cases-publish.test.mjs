import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { publishAllCases } from '../agents/scripts/validate-and-publish.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));

test('publishAllCases validates and publishes Case A and Case B cleanly with zero errors', t => {
  const tempRoot = fs.realpathSync(os.tmpdir());
  const rootDir = fs.mkdtempSync(path.join(tempRoot, 'wt-publish-'));
  t.after(() => fs.rmSync(rootDir, { recursive: true, force: true }));

  // Parallel tests read the repository's published data as fixtures.
  fs.cpSync(path.join(ROOT, 'cases'), path.join(rootDir, 'cases'), { recursive: true });
  const knowledgeDir = path.join(rootDir, 'agents', 'knowledge');
  fs.mkdirSync(knowledgeDir, { recursive: true });
  fs.copyFileSync(
    path.join(ROOT, 'agents', 'knowledge', 'legal-sources.json'),
    path.join(knowledgeDir, 'legal-sources.json')
  );

  const res = publishAllCases({ rootDir });
  assert.deepEqual(res.errors, []);
  assert.deepEqual(res.published, ['case-a-taipei-retiree', 'case-b-sme-owner']);

  const caseA = JSON.parse(
    fs.readFileSync(path.join(rootDir, 'site', 'data', 'case-a-taipei-retiree.json'), 'utf8')
  );
  assert.equal(caseA.marketTotalWan, 6800);
  assert.equal(caseA.documents.length, 8);
  assert.ok(caseA.documents.every(d => d.toggleable === true && d.missingImpact.length > 0));
  assert.ok(caseA.documents.find(d => d.id === 'doc-a01' && d.docRole === 'household'));
  assert.ok(caseA.documents.find(d => d.id === 'doc-a07' && d.classicMissing === true));
  assert.ok(caseA.documents.find(d => d.id === 'doc-a08' && d.docRole === 'intent'));
  assert.ok(caseA.redFlags.length >= 4);
  assert.ok(caseA.advisorHitl.length >= 2);

  const caseB = JSON.parse(
    fs.readFileSync(path.join(rootDir, 'site', 'data', 'case-b-sme-owner.json'), 'utf8')
  );
  assert.equal(caseB.marketTotalWan, 9800);
  assert.equal(caseB.documents.length, 7);
  assert.ok(caseB.documents.every(d => d.toggleable === true && d.missingImpact.length > 0));
  assert.ok(caseB.documents.find(d => d.id === 'doc-b01' && d.docRole === 'household'));
  assert.ok(caseB.documents.find(d => d.id === 'doc-b06' && d.classicMissing === true));
  assert.ok(caseB.documents.find(d => d.id === 'doc-b07' && d.docRole === 'intent'));
  assert.equal(caseB.debts.length, 1);
  assert.equal(caseB.debts[0].amountWan, 500);
  assert.ok(caseB.redFlags.length >= 3);
  assert.ok(caseB.advisorHitl.length >= 2);
});
