import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createStore, getSafeStorage } from '../site/js/core/store.js';
import { bindHashRouter, parseStageHash } from '../site/js/core/router.js';
import { resolveCitationPayload } from '../site/js/ui/citation-drawer.js';
import { escapeHtml } from '../site/js/ui/icons.js';
import { canPatchSandboxInPlace, canPatchReservedHeirsInPlace } from '../site/js/features/advisor-sandbox.js';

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

test('workflow hash navigation locates stages on load and hash changes while leaving page anchors alone', () => {
  const page = new EventTarget();
  page.location = { hash: '#/audit' };
  const visited = [];
  bindHashRouter(stage => visited.push(stage), page);

  page.location.hash = '#/sandbox';
  page.dispatchEvent(new Event('hashchange'));
  page.location.hash = '#roles';
  page.dispatchEvent(new Event('hashchange'));
  page.location.hash = '#/unknown';
  page.dispatchEvent(new Event('hashchange'));

  assert.deepEqual(visited, ['audit', 'sandbox', 'collect']);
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

test('Review Fix #3: getSafeStorage survives throwing window.localStorage getter', () => {
  const fakeWindow = {};
  Object.defineProperty(fakeWindow, 'localStorage', {
    get() {
      throw new Error('SecurityError: access to localStorage denied');
    }
  });
  assert.equal(getSafeStorage(fakeWindow), null);
});

test('Review Fix #1: canPatchSandboxInPlace detects mounted sandbox for same case to preserve slider DOM', () => {
  const mountedSame = { dataset: { sandboxCase: 'case-a-taipei-retiree' }, querySelector: () => ({}) };
  const mountedOther = { dataset: { sandboxCase: 'case-b-sme-owner' }, querySelector: () => ({}) };
  const unmounted = { dataset: {}, querySelector: () => null };

  assert.equal(canPatchSandboxInPlace(mountedSame, 'case-a-taipei-retiree'), true);
  assert.equal(canPatchSandboxInPlace(mountedOther, 'case-a-taipei-retiree'), false);
  assert.equal(canPatchSandboxInPlace(unmounted, 'case-a-taipei-retiree'), false);
});

test('Polish #1: escapeHtml safely escapes <, >, &, and quotes in raw text previews', () => {
  assert.equal(
    escapeHtml('次女 13.2% < 16.67% & <script>"x"</script>'),
    '次女 13.2% &lt; 16.67% &amp; &lt;script&gt;&quot;x&quot;&lt;/script&gt;'
  );
});

test('Ticket 02: store family parameter guardrails, per-case isolation, and resetCaseToDefault', () => {
  const store = createStore({
    storage: null,
    caseIds: ['case-a-taipei-retiree', 'case-b-sme-owner'],
    defaultCaseId: 'case-a-taipei-retiree'
  });

  store.setSandboxOption('enableSpouseClaim', true);
  store.setFamilyParam('adultChildren', 0);
  assert.equal(store.getActiveFamilyOverrides().adultChildren, 0);

  // Cannot disable spouse when adultChildren === 0
  store.setFamilyParam('hasSpouse', false);
  assert.notEqual(store.getActiveFamilyOverrides().hasSpouse, false);

  // Set children to 2, then disable spouse -> auto disables enableSpouseClaim
  store.setFamilyParam('adultChildren', 2);
  store.setFamilyParam('hasSpouse', false);
  assert.equal(store.getActiveFamilyOverrides().hasSpouse, false);
  assert.equal(store.getActiveSandboxOptions().enableSpouseClaim, false);

  // Cannot lower children below 1 when hasSpouse === false
  store.setFamilyParam('adultChildren', 0);
  assert.equal(store.getActiveFamilyOverrides().adultChildren, 1);

  // Case B remains isolated
  store.setCase('case-b-sme-owner');
  assert.deepEqual(store.getActiveFamilyOverrides(), {});

  // Back to Case A and reset all
  store.setCase('case-a-taipei-retiree');
  store.toggleMissingDoc('doc-a01');
  store.resetCaseToDefault();
  assert.deepEqual(store.getActiveMissingDocs(), []);
  assert.deepEqual(store.getActiveFamilyOverrides(), {});
  assert.equal(store.getActiveSandboxOptions().enableSpouseClaim, false);
});

test('Ticket 03: canPatchReservedHeirsInPlace preserves heir slider DOM when heir signature matches', () => {
  const sameCard = { dataset: { heirSig: 'spouse,son,daughter|ok|haschild' }, querySelector: () => ({}) };
  const changedCard = { dataset: { heirSig: 'spouse,son,daughter,child3|ok|haschild' }, querySelector: () => ({}) };
  assert.equal(canPatchReservedHeirsInPlace(sameCard, 'spouse,son,daughter|ok|haschild'), true);
  assert.equal(canPatchReservedHeirsInPlace(changedCard, 'spouse,son,daughter|ok|haschild'), false);
});
