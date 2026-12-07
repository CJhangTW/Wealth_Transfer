import test from 'node:test';
import assert from 'node:assert/strict';
import { detectUnmaskedPii } from '../site/js/domain/pii-gateway.js';
import {
  STAGE_AI_DEEPDIVES,
  WORKFLOW_COMPARISON_ROWS,
  ENTERPRISE_ROADMAP_STEPS,
  ROLE_BOUNDARY_CARDS,
  getStageAiDeepDive,
  normalizeGovernanceTab
} from '../site/js/domain/ai-blueprint-content.js';
import { renderStageAiModalHtml } from '../site/js/ui/ai-modal.js';

test('getStageAiDeepDive covers collect/audit/sandbox and returns null for unknown keys', () => {
  for (const key of ['collect', 'audit', 'sandbox']) {
    const item = getStageAiDeepDive(key);
    assert.ok(item, `missing deep dive for ${key}`);
    assert.equal(item.stageKey, key);
    assert.ok(item.mvpItems.length >= 2);
    assert.ok(item.enterpriseItems.length >= 2);
    assert.equal(normalizeGovernanceTab(item.targetGovernanceTab), item.targetGovernanceTab);
  }
  assert.equal(getStageAiDeepDive('unknown'), null);
  assert.equal(getStageAiDeepDive(''), null);
  assert.equal(getStageAiDeepDive(null), null);
});

test('normalizeGovernanceTab accepts comparison/roadmap/roles and falls back to comparison', () => {
  assert.equal(normalizeGovernanceTab('comparison'), 'comparison');
  assert.equal(normalizeGovernanceTab('roadmap'), 'roadmap');
  assert.equal(normalizeGovernanceTab('roles'), 'roles');
  assert.equal(normalizeGovernanceTab('bad-tab'), 'comparison');
  assert.equal(normalizeGovernanceTab(''), 'comparison');
});

test('workflow comparison covers a-d, roadmap has 3 phases, roles has 4 cards, zero PII and zero emoji', () => {
  assert.deepEqual(
    WORKFLOW_COMPARISON_ROWS.map(r => r.stepCode),
    ['a', 'b', 'c', 'd']
  );
  assert.equal(ENTERPRISE_ROADMAP_STEPS.length, 3);
  assert.equal(ROLE_BOUNDARY_CARDS.length, 4);

  const serialized = JSON.stringify({
    STAGE_AI_DEEPDIVES,
    WORKFLOW_COMPARISON_ROWS,
    ENTERPRISE_ROADMAP_STEPS,
    ROLE_BOUNDARY_CARDS
  });
  assert.deepEqual(detectUnmaskedPii(serialized), []);
  assert.equal(/\p{Extended_Pictographic}/u.test(serialized), false, 'must not contain emoji');
});

test('renderStageAiModalHtml renders MVP + enterprise sections and escapes HTML safely', () => {
  const html = renderStageAiModalHtml(getStageAiDeepDive('collect'));
  assert.ok(html.includes('4 天 MVP'));
  assert.ok(html.includes('VLM'));
  assert.ok(html.includes('id="closeAiModalBtn"'));
  assert.ok(html.includes('id="jumpBlueprintBtn"'));

  const escaped = renderStageAiModalHtml({
    ...getStageAiDeepDive('collect'),
    title: '<script>alert(1)</script>'
  });
  assert.equal(escaped.includes('<script>'), false);
  assert.ok(escaped.includes('&lt;script&gt;'));
});
