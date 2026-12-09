import { detectUnmaskedPii, redactPiiText } from '../../site/js/domain/pii-gateway.js';
import { calculateEstateScenario } from '../../site/js/domain/tax-engine.js';

const schemaVersion = 1;
const resultKind = 'workbench-audit-result';
const auditLevels = new Set(['high', 'warn', 'info']);
const reviewActions = new Set(['confirm', 'revise', 'return']);

function requireText(value, label) {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`請填寫${label}。`);
  if (detectUnmaskedPii(value.normalize('NFKC')).length) throw new Error(`${label}含未遮罩個資，請遮罩後再試。`);
  return value.trim();
}

function getMissing(caseData, missingIds) {
  const selected = new Set(missingIds);
  const missing = caseData.documents.filter(doc => selected.has(doc.id)).map(doc => doc.id);
  if (missing.length !== selected.size) throw new Error('缺件清單含未知的文件編號。');
  return missing;
}

export function buildAuditRequest(caseData, missingIds, requestId, legalSourceVersion) {
  const missingDocumentIds = getMissing(caseData, missingIds);
  const received = caseData.documents.filter(doc => !missingDocumentIds.includes(doc.id));
  if (!received.length) throw new Error('目前沒有已收文件可供離線稽核。');
  const included = new Set(received.map(doc => doc.id));
  const household = received.some(doc => doc.docRole === 'household');

  return {
    kind: 'workbench-audit-request', schemaVersion, caseId: caseData.id, requestId, legalSourceVersion,
    missingDocumentIds,
    documents: received.map(doc => ({
      id: doc.id,
      name: requireText(doc.name, '文件名稱'),
      text: requireText(redactPiiText(doc.preview?.normalize('NFKC')).redactedText, '文件文字')
    })),
    estateInput: {
      assets: caseData.assets.filter(asset => included.has(asset.sourceDocId)),
      debts: caseData.debts.filter(debt => included.has(debt.sourceDocId)),
      family: household ? {
        hasSpouse: caseData.hasSpouse ?? true,
        adultChildren: caseData.adultChildren,
        spouseMaritalWan: caseData.spouseMaritalWan
      } : null
    }
  };
}

function requireCurrentAudit(data, request) {
  if (data?.kind !== resultKind || data.schemaVersion !== schemaVersion || !Array.isArray(data.redFlags)) {
    throw new Error('稽核 JSON 格式不符，請依工作台的離線稽核指引產生結果。');
  }
  if (data.caseId !== request.caseId || data.requestId !== request.requestId) {
    throw new Error('稽核結果與目前個案或匯出批次不符，請使用本次匯出的資料重新稽核。');
  }
}

export function readAuditResult(data, request, legalIndex) {
  requireCurrentAudit(data, request);
  const availableDocIds = new Set(request.documents.map(doc => doc.id));
  const redFlags = data.redFlags.map((flag, index) => {
    const label = `第 ${index + 1} 筆紅旗`;
    if (!auditLevels.has(flag?.level)) throw new Error(`${label}的風險分級無效。`);
    if (!Array.isArray(flag.sources) || !flag.sources.length ||
        flag.sources.some(source => typeof source !== 'string' || !Object.hasOwn(legalIndex.sources, source))) {
      throw new Error(`${label}缺少有效的官方法源。`);
    }
    if (!Array.isArray(flag.sourceDocIds) || !flag.sourceDocIds.length ||
        flag.sourceDocIds.some(id => !availableDocIds.has(id))) {
      throw new Error(`${label}引用的來源文件不在本次已收文件中。`);
    }
    return {
      level: flag.level,
      title: requireText(flag.title, `${label}標題`),
      detail: requireText(flag.detail, `${label}說明`),
      sources: [...new Set(flag.sources)],
      sourceDocIds: [...new Set(flag.sourceDocIds)]
    };
  });
  return { kind: resultKind, schemaVersion, caseId: request.caseId, requestId: request.requestId, redFlags };
}

export function calculateWorkbenchTax(caseData, missingIds) {
  return calculateEstateScenario(caseData, {}, getMissing(caseData, missingIds));
}

export function buildReviewReport(caseData, request, audit, review) {
  requireCurrentAudit(audit, request);
  if (request.caseId !== caseData.id) throw new Error('覆核個案與匯出批次不符。');
  if (!reviewActions.has(review.action)) throw new Error('請選擇覆核決定。');
  return {
    kind: 'workbench-review-report', schemaVersion, caseId: caseData.id, requestId: request.requestId,
    legalSourceVersion: request.legalSourceVersion,
    receivedDocumentIds: request.documents.map(doc => doc.id),
    missingDocumentIds: request.missingDocumentIds,
    audit,
    tax: { ruleYear: 115, ...calculateWorkbenchTax(caseData, request.missingDocumentIds) },
    review: { action: review.action, reason: requireText(review.reason, '覆核理由'), reviewedAt: new Date().toISOString() },
    disclaimer: caseData.disclaimer
  };
}
