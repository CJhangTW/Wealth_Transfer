import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildAuditRequest, readAuditResult, buildReviewReport, calculateWorkbenchTax } from '../samples/workbench/workflow.js';

const load = file => JSON.parse(readFileSync(new URL(`../site/data/${file}`, import.meta.url), 'utf8'));
const caseData = load('case-a-taipei-retiree.json');
const law = load('legal-sources.json');
const docId = 'doc-a07';
const makeRequest = (missing = [], requestId = 'test-v1') => buildAuditRequest(caseData, missing, requestId, law.version);
const auditResult = request => ({
  kind: 'workbench-audit-result', schemaVersion: 1, caseId: request.caseId, requestId: request.requestId,
  redFlags: [{ level: 'warn', title: '核對近兩年匯款', detail: '需核對受贈人及移轉日期。', sources: ['tw-egta-art15'], sourceDocIds: [docId] }]
});

test('缺件匯出排除未收文件及關聯資產，補件匯出包含脫敏證據', () => {
  const missing = makeRequest([docId]);
  assert.deepEqual(missing.missingDocumentIds, [docId]);
  assert.ok(!missing.documents.some(doc => doc.id === docId));
  assert.ok(!missing.estateInput.assets.some(asset => asset.sourceDocId === docId));
  const sample = structuredClone(caseData);
  sample.documents.find(doc => doc.id === docId).preview = '虛構格式 A123456789';
  const restored = buildAuditRequest(sample, [], 'restored-v2', law.version);
  const evidence = restored.documents.find(doc => doc.id === docId);
  assert.match(evidence.text, /A123\*\*\*789/);
  assert.ok(!JSON.stringify(restored).includes('A123456789'));
});

test('只接受當次個案的稽核，拒絕缺件證據、無效法源及實格式個資', () => {
  const request = makeRequest();
  assert.equal(readAuditResult(auditResult(request), request, law).redFlags.length, 1);
  assert.throws(() => readAuditResult(auditResult(request), makeRequest([], 'new'), law), /批次/);
  const missing = makeRequest([docId]);
  assert.throws(() => readAuditResult(auditResult(missing), missing, law), /來源文件/);
  const wrongLaw = auditResult(request);
  wrongLaw.redFlags[0].sources = ['unknown'];
  assert.throws(() => readAuditResult(wrongLaw, request, law), /法源/);
  const rawPii = auditResult(request);
  rawPii.redFlags[0].detail = 'A123456789';
  assert.throws(() => readAuditResult(rawPii, request, law), /個資/);
});

test('案例 A 缺件重算，覆核匯出綁定稽核及當次規則試算', () => {
  const missing = calculateWorkbenchTax(caseData, [docId]);
  assert.equal(missing.reported.taxWan, 176.4);
  assert.equal(missing.complete.taxWan, 206.4);
  assert.equal(missing.missingDocDelta.taxDiffWan, -30);
  const request = makeRequest([], 'restored');
  const audit = readAuditResult(auditResult(request), request, law);
  const decision = { action: 'confirm', reason: '以補齊後的匯款證據覆核。' };
  const report = buildReviewReport(caseData, request, audit, decision);
  assert.equal(report.tax.reported.taxWan, 206.4);
  assert.equal(report.review.reason, decision.reason);
  assert.equal(report.audit.redFlags[0].sourceDocIds[0], docId);
  assert.throws(() => buildReviewReport(caseData, request, audit, { action: 'confirm', reason: ' ' }), /理由/);
  assert.throws(() => buildReviewReport(caseData, makeRequest([docId]), audit, decision), /批次/);
});
