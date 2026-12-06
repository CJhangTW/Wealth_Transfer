import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createStore } from '../site/js/core/store.js';
import { parseStageHash } from '../site/js/core/router.js';
import { resolveCitationPayload } from '../site/js/ui/citation-drawer.js';

const LEGAL_SOURCES = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), 'site', 'data', 'legal-sources.json'), 'utf8')
);

test('Review Focus #5: parseStageHash falls back to collect for unknown or empty hash', () => {
  assert.equal(parseStageHash(''), 'collect');
  assert.equal(parseStageHash('#/nonexistent'), 'collect');
  assert.equal(parseStageHash('#/collect'), 'collect');
  assert.equal(parseStageHash('#/audit'), 'audit');
  assert.equal(parseStageHash('#/sandbox'), 'sandbox');
});

test('Review Focus #5: createStore survives throwing localStorage and isolates per-case state', () => {
  const brokenStorage = {
    getItem() { throw new Error('SecurityError: storage denied'); },
    setItem() { throw new Error('SecurityError: storage denied'); }
  };

  const store = createStore({
    storage: brokenStorage,
    caseIds: ['case-a-taipei-retiree', 'case-b-sme-owner'],
    defaultCaseId: 'case-a-taipei-retiree'
  });

  store.toggleMissingDoc('doc-a07');
  store.setSandboxOption('enableSpouseClaim', true);
  assert.deepEqual(store.getActiveMissingDocs(), ['doc-a07']);
  assert.equal(store.getActiveSandboxOptions().enableSpouseClaim, true);

  store.setCase('case-b-sme-owner');
  assert.deepEqual(store.getActiveMissingDocs(), []);
  assert.equal(store.getActiveSandboxOptions().enableSpouseClaim, false);

  store.setCase('case-a-taipei-retiree');
  assert.deepEqual(store.getActiveMissingDocs(), ['doc-a07']);
  assert.equal(store.getActiveSandboxOptions().enableSpouseClaim, true);
});

test('resolveCitationPayload returns verified source and handles unknown sourceId gracefully', () => {
  const found = resolveCitationPayload('tw-egta-art15', LEGAL_SOURCES);
  assert.equal(found.found, true);
  assert.equal(found.statute, '遺產及贈與稅法');
  assert.match(found.officialUrl, /^https:\/\/law\.moj\.gov\.tw\//);

  const missing = resolveCitationPayload('tw-unknown-999', LEGAL_SOURCES);
  assert.equal(missing.found, false);
});
