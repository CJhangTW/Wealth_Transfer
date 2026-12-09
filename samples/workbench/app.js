import { buildAuditRequest, readAuditResult, calculateWorkbenchTax, buildReviewReport } from './workflow.js';

const element = id => document.getElementById(id);
const number = new Intl.NumberFormat('zh-TW', { maximumFractionDigits: 2 });
const wan = amount => `${number.format(amount)} 萬元`;
const levels = { high: '高風險', warn: '需核對', info: '留意事項' };

function node(tag, text) {
  const item = document.createElement(tag);
  if (text !== undefined) item.textContent = text;
  return item;
}

function status(id, message, isError = false) {
  const item = element(id);
  item.textContent = message;
  item.toggleAttribute('data-error', isError);
}

function downloadJson(name, contents) {
  const blob = new Blob([`${JSON.stringify(contents, null, 2)}\n`], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = node('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function evidenceDetail(doc) {
  const details = node('details');
  details.append(node('summary', `${doc.id}｜${doc.name}`), node('pre', doc.text));
  return details;
}

function renderAudit(audit, request, lawIndex) {
  const documents = new Map(request.documents.map(doc => [doc.id, doc]));
  const cards = audit.redFlags.map(flag => {
    const card = node('article');
    const links = node('ul');
    card.append(node('h3', `${levels[flag.level]}｜${flag.title}`), node('p', flag.detail));
    for (const id of flag.sources) {
      const source = lawIndex.sources[id];
      const link = node('a', `${source.statute} ${source.article}`);
      link.href = source.officialUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      const item = node('li');
      item.append(link);
      links.append(item);
    }
    card.append(links, ...flag.sourceDocIds.map(id => evidenceDetail(documents.get(id))));
    return card;
  });
  element('redFlags').replaceChildren(...cards);
}

async function readJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`案例或法源資料無法讀取（HTTP ${response.status}）。`);
  return response.json();
}

function initialize(caseData, legalIndex) {
  let request = null;
  let audit = null;
  let importAttempt = 0;
  const fields = caseData.documents.map(doc => {
    const label = node('label');
    const input = node('input');
    input.type = 'checkbox';
    input.checked = true;
    label.append(input, `${doc.id}｜${doc.name}`);
    element('documents').append(label);
    return { doc, input };
  });

  const missingIds = () => fields.filter(({ input }) => !input.checked).map(({ doc }) => doc.id);

  function clearAudit() {
    importAttempt += 1;
    audit = null;
    element('redFlags').replaceChildren();
    element('exportReview').disabled = true;
    element('reviewForm').reset();
    status('reviewStatus', '');
  }

  function updateDocumentState() {
    const missing = missingIds();
    request = null;
    clearAudit();
    element('auditFile').value = '';
    element('auditFile').disabled = true;
    element('evidenceList').replaceChildren();
    element('evidencePreview').hidden = true;
    status('requestStatus', '依目前文件狀態匯出新的稽核資料。');
    status('auditStatus', '請先完成第 2 步匯出。');
    status('documentStatus', `已收 ${fields.length - missing.length}／${fields.length} 份。${missing.length ? `缺件 ${missing.join('、')}。` : '文件已齊。'}`);

    const { reported, complete, missingDocDelta } = calculateWorkbenchTax(caseData, missing);
    element('reportedTax').textContent = wan(reported.taxWan);
    element('completeTax').textContent = wan(complete.taxWan);
    const difference = element('taxDifference');
    difference.textContent = `${missingDocDelta.taxDiffWan > 0 ? '+' : ''}${wan(missingDocDelta.taxDiffWan)}`;
    difference.toggleAttribute('data-change', missingDocDelta.taxDiffWan !== 0);
    const message = missing.length ? `目前試算僅計入已收文件。${missingDocDelta.warnings.join(' ')}` : '已用全件資料重算。';
    status('taxStatus', message, missing.length > 0);
    element('taxFormula').replaceChildren(...reported.formulaSteps.map(step => node('li', `${step.label}　${wan(step.amountWan)}`)));
  }

  element('documents').addEventListener('change', updateDocumentState);
  element('simulateMissing').addEventListener('click', () => {
    const remittance = fields.find(({ doc }) => doc.classicMissing);
    if (remittance && remittance.input.checked) {
      remittance.input.checked = false;
      updateDocumentState();
    }
  });
  element('restoreDocuments').addEventListener('click', () => {
    if (!missingIds().length) return;
    for (const { input } of fields) input.checked = true;
    updateDocumentState();
  });

  element('exportRequest').addEventListener('click', () => {
    try {
      if (!request) {
        request = buildAuditRequest(caseData, missingIds(), crypto.randomUUID(), legalIndex.version);
        element('evidenceList').replaceChildren(...request.documents.map(evidenceDetail));
        element('evidencePreview').hidden = false;
        element('auditFile').disabled = false;
        status('auditStatus', '請依指引執行離線稽核，再匯入本次 JSON。');
      }
      downloadJson(`${request.caseId}-audit-request.json`, request);
      status('requestStatus', `已匯出 ${request.documents.length} 份脫敏證據。批次 ${request.requestId}`);
    } catch (error) {
      status('requestStatus', error.message, true);
    }
  });

  element('auditFile').addEventListener('change', async event => {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file || !request) return;
    clearAudit();
    const currentRequest = request;
    const currentAttempt = importAttempt;
    try {
      status('auditStatus', '正在讀取稽核 JSON。');
      const text = await file.text();
      if (currentAttempt !== importAttempt) return;
      let parsed;
      try {
        parsed = JSON.parse(text);
      } catch {
        throw new Error('選擇的檔案不是有效的稽核 JSON。');
      }
      audit = readAuditResult(parsed, currentRequest, legalIndex);
      renderAudit(audit, currentRequest, legalIndex);
      element('exportReview').disabled = false;
      status('auditStatus', `已匯入本次稽核結果，共 ${audit.redFlags.length} 筆紅旗。`);
    } catch (error) {
      if (currentAttempt === importAttempt) status('auditStatus', error.message, true);
    }
  });

  element('reviewForm').addEventListener('submit', event => {
    event.preventDefault();
    if (!request || !audit) return;
    try {
      const report = buildReviewReport(caseData, request, audit, {
        action: element('reviewAction').value, reason: element('reviewReason').value
      });
      downloadJson(`${request.caseId}-review-report.json`, report);
      status('reviewStatus', '已匯出本次顧問覆核報告。');
    } catch (error) {
      status('reviewStatus', error.message, true);
    }
  });

  updateDocumentState();
  element('loading').hidden = true;
  element('workbench').hidden = false;
}

try {
  const [caseData, legalIndex] = await Promise.all([
    readJson('../../site/data/case-a-taipei-retiree.json'), readJson('../../site/data/legal-sources.json')
  ]);
  initialize(caseData, legalIndex);
} catch (error) {
  status('loading', `無法開啟工作台。請從專案根目錄啟動本機 HTTP 伺服器。${error.message}`, true);
}
