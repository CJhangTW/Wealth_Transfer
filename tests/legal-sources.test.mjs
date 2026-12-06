import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const LEGAL_PATH = path.join(ROOT, 'agents', 'knowledge', 'legal-sources.json');
const WEALTH_PATH = path.join(ROOT, 'site', 'data', 'wealth-distribution.json');

const REQUIRED_SOURCE_IDS = [
  'tw-egta-art10',
  'tw-egta-art12-1',
  'tw-egta-art15',
  'tw-egta-art16-9',
  'tw-mof-substance-tax',
  'tw-egta-art17',
  'tw-egta-art17-1',
  'tw-egta-art22',
  'tw-civil-art1030-1',
  'tw-civil-art1144',
  'tw-civil-art1223',
  'tw-company-closed',
  'tw-trust-act'
];

test('legal-sources.json contains all 13 verified Taiwan statutory sources with official URLs', () => {
  const data = JSON.parse(fs.readFileSync(LEGAL_PATH, 'utf8'));
  assert.ok(data.version, 'version must be set');
  assert.ok(data.sources && typeof data.sources === 'object', 'sources map must exist');

  for (const id of REQUIRED_SOURCE_IDS) {
    const src = data.sources[id];
    assert.ok(src, `missing required legal source: ${id}`);
    assert.equal(src.id, id);
    assert.equal(src.jurisdiction, 'TW');
    assert.ok(src.statute && src.statute.length > 0, `${id}: statute missing`);
    assert.ok(src.article && src.article.length > 0, `${id}: article missing`);
    assert.ok(src.summary && src.summary.length > 10, `${id}: summary too short`);
    assert.match(
      src.officialUrl,
      /^https:\/\/(law\.moj\.gov\.tw|www\.mof\.gov\.tw|www\.dot\.gov\.tw)\//,
      `${id}: officialUrl must point to official ROC government domain`
    );
  }
});

test('wealth-distribution.json contains strictly increasing D1-D9 deciles and 3 thresholds', () => {
  const data = JSON.parse(fs.readFileSync(WEALTH_PATH, 'utf8'));
  assert.equal(data.medianWan, 894);
  assert.equal(data.meanWan, 1638);
  assert.equal(data.gini, 0.606);
  assert.equal(data.top20MeanWan, 5133);
  assert.equal(data.top20SharePct, 62.68);

  assert.equal(data.deciles.length, 9);
  assert.equal(data.deciles[0].netWorthWan, 143);
  assert.equal(data.deciles[4].netWorthWan, 894);
  assert.equal(data.deciles[7].netWorthWan, 2134);
  assert.equal(data.deciles[8].netWorthWan, 3391);
  for (let i = 1; i < data.deciles.length; i++) {
    assert.ok(
      data.deciles[i].netWorthWan > data.deciles[i - 1].netWorthWan,
      'deciles must be strictly increasing'
    );
  }

  const amounts = data.thresholds.map(t => t.amountWan);
  assert.deepEqual(amounts, [2136, 3000, 5621]);
});
