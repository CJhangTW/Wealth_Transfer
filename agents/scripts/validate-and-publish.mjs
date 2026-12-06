import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const PII_PATTERNS = [
  { type: 'taiwan_national_id', regex: /\b[A-Z][12]\d{8}\b/g },
  { type: 'taiwan_mobile', regex: /\b09\d{2}-?\d{3}-?\d{3}\b/g },
  { type: 'unmasked_account_number', regex: /\b\d{12,16}\b/g },
  {
    type: 'unmasked_dashed_account_number',
    regex: /\b\d{3,4}(?:-\d{2,4}){2,4}\b/g,
    predicate: m => {
      const digits = m.replace(/-/g, '');
      return digits.length >= 12 && digits.length <= 16;
    }
  }
];

const REQUIRED_FIELDS = [
  'id',
  'shortLabel',
  'amountLabel',
  'tagLabel',
  'title',
  'familyDesc',
  'marketTotalWan',
  'spouseMaritalWan',
  'adultChildren',
  'documents',
  'assets',
  'debts',
  'piiLogs',
  'redFlags',
  'advisorHitl',
  'heirs',
  'disclaimer'
];

export function detectUnmaskedPii(text) {
  if (typeof text !== 'string' || !text) return [];
  const findings = [];
  for (const { type, regex, predicate } of PII_PATTERNS) {
    regex.lastIndex = 0;
    let m;
    while ((m = regex.exec(text)) !== null) {
      if (predicate && !predicate(m[0])) continue;
      findings.push({ type, match: m[0] });
    }
  }
  return findings;
}

export function validateCaseBundle(bundle, legalSources) {
  const errors = [];
  if (!bundle || typeof bundle !== 'object') {
    return { ok: false, errors: ['bundle must be an object'] };
  }

  for (const field of REQUIRED_FIELDS) {
    if (bundle[field] === undefined || bundle[field] === null) {
      errors.push(`missing required field: ${field}`);
    }
  }

  const serialized = JSON.stringify(bundle);
  const piiFindings = detectUnmaskedPii(serialized);
  for (const leak of piiFindings) {
    errors.push(`PII leak detected (${leak.type}): ${leak.match}`);
  }

  const docIds = new Set((bundle.documents || []).map(d => d.id));
  for (const asset of bundle.assets || []) {
    if (!docIds.has(asset.sourceDocId)) {
      errors.push(`asset "${asset.id}" references unknown sourceDocId: ${asset.sourceDocId}`);
    }
  }
  for (const debt of bundle.debts || []) {
    if (!docIds.has(debt.sourceDocId)) {
      errors.push(`debt "${debt.id}" references unknown sourceDocId: ${debt.sourceDocId}`);
    }
  }

  const OFFICIAL_URL_REGEX = /^https:\/\/(law\.moj\.gov\.tw|www\.mof\.gov\.tw|www\.dot\.gov\.tw)\//;
  const sourceMap = (legalSources && legalSources.sources) || {};
  const checkSources = (list, label, requireNonEmpty = false) => {
    if (requireNonEmpty && (!Array.isArray(list) || list.length === 0)) {
      errors.push(`${label} must bind at least one valid legal sourceId`);
      return;
    }
    for (const sid of list || []) {
      const entry = sourceMap[sid];
      if (!entry) {
        errors.push(`${label} references unknown legal sourceId: ${sid}`);
      } else if (!OFFICIAL_URL_REGEX.test(entry.officialUrl || '')) {
        errors.push(`legal source ${sid} must use official ROC government URL (got: ${entry.officialUrl || 'empty'})`);
      }
    }
  };

  for (const flag of bundle.redFlags || []) {
    checkSources(flag.sources, `redFlag "${flag.title}"`, true);
  }
  for (const hitl of bundle.advisorHitl || []) {
    checkSources(hitl.sources, `advisorHitl "${hitl.topic}"`, false);
  }

  return { ok: errors.length === 0, errors };
}

export function buildCaseBundleFromDir(caseDir) {
  const rawDir = path.join(caseDir, '01-raw-docs');
  const extractPath = path.join(caseDir, '02-agent-extract', 'extracted.json');
  const auditPath = path.join(caseDir, '03-legal-audit', 'audit.json');
  const briefPath = path.join(caseDir, '04-advisor-brief', 'brief.json');

  const manifest = JSON.parse(fs.readFileSync(path.join(rawDir, 'manifest.json'), 'utf8'));
  const extracted = JSON.parse(fs.readFileSync(extractPath, 'utf8'));
  const audit = JSON.parse(fs.readFileSync(auditPath, 'utf8'));
  const brief = JSON.parse(fs.readFileSync(briefPath, 'utf8'));

  const documents = manifest.documents.map(doc => {
    const filePath = path.join(rawDir, doc.file);
    const preview = fs.readFileSync(filePath, 'utf8').trim();
    return {
      id: doc.id,
      category: doc.category,
      name: doc.name,
      toggleable: Boolean(doc.toggleable),
      missingImpact: doc.missingImpact || '',
      summary: doc.summary,
      preview
    };
  });

  return {
    id: manifest.id,
    shortLabel: manifest.shortLabel,
    amountLabel: manifest.amountLabel,
    tagLabel: manifest.tagLabel,
    title: manifest.title,
    familyDesc: manifest.familyDesc,
    marketTotalWan: extracted.marketTotalWan,
    spouseMaritalWan: extracted.spouseMaritalWan,
    adultChildren: extracted.adultChildren,
    hasPolicySwitch: Boolean(extracted.hasPolicySwitch),
    hasCompanySwitch: Boolean(extracted.hasCompanySwitch),
    documents,
    assets: extracted.assets,
    debts: extracted.debts,
    piiLogs: extracted.piiRedactionLog,
    redFlags: audit.redFlags,
    advisorHitl: brief.advisorHitl,
    heirs: extracted.heirs,
    disclaimer: brief.disclaimer
  };
}

export function publishAllCases({ rootDir = process.cwd() } = {}) {
  const legalSourcesPath = path.join(rootDir, 'agents', 'knowledge', 'legal-sources.json');
  const legalSources = JSON.parse(fs.readFileSync(legalSourcesPath, 'utf8'));

  const casesRoot = path.join(rootDir, 'cases');
  const outDir = path.join(rootDir, 'site', 'data');
  fs.mkdirSync(outDir, { recursive: true });

  const caseDirs = fs
    .readdirSync(casesRoot, { withFileTypes: true })
    .filter(d => d.isDirectory())
    .map(d => d.name)
    .sort();

  const published = [];
  const errors = [];
  const bundlesToWrite = [];

  for (const dirName of caseDirs) {
    const fullDir = path.join(casesRoot, dirName);
    try {
      const bundle = buildCaseBundleFromDir(fullDir);
      const check = validateCaseBundle(bundle, legalSources);
      if (!check.ok) {
        for (const err of check.errors) {
          errors.push(`[${dirName}] ${err}`);
        }
      } else {
        bundlesToWrite.push({ fileName: `${bundle.id}.json`, bundle });
        published.push(bundle.id);
      }
    } catch (err) {
      errors.push(`[${dirName}] failed to build bundle: ${err.message}`);
    }
  }

  if (errors.length === 0) {
    fs.writeFileSync(
      path.join(outDir, 'legal-sources.json'),
      JSON.stringify(legalSources, null, 2) + '\n',
      'utf8'
    );
    for (const item of bundlesToWrite) {
      fs.writeFileSync(
        path.join(outDir, item.fileName),
        JSON.stringify(item.bundle, null, 2) + '\n',
        'utf8'
      );
    }
  }

  return { published, errors };
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) {
  const res = publishAllCases();
  if (res.errors.length > 0) {
    console.error('驗證失敗，未發布至 site/data/：');
    for (const err of res.errors) console.error(' -', err);
    process.exit(1);
  }
  console.log(`驗證並發布完成：${res.published.join(', ')}`);
}
