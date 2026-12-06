const PII_RULES = [
  {
    type: 'taiwan_national_id',
    label: '身分證字號',
    regex: /\b[A-Z][12]\d{8}\b/g,
    mask: m => `${m.slice(0, 4)}***${m.slice(-3)}`
  },
  {
    type: 'taiwan_mobile',
    label: '手機號碼',
    regex: /\b09\d{2}-?\d{3}-?\d{3}\b/g,
    mask: m => {
      const d = m.replace(/-/g, '');
      return `${d.slice(0, 4)}-***-${d.slice(-3)}`;
    }
  },
  {
    type: 'unmasked_account_number',
    label: '銀行／證券長帳號',
    regex: /\b\d{12,16}\b/g,
    mask: m => `${m.slice(0, 3)}-****-${m.slice(-4)}`
  },
  {
    type: 'unmasked_dashed_account_number',
    label: '連字號銀行帳號',
    regex: /\b\d{3,4}(?:-\d{2,4}){2,4}\b/g,
    predicate: m => {
      const digits = m.replace(/-/g, '');
      return digits.length >= 12 && digits.length <= 16;
    },
    mask: m => {
      const d = m.replace(/-/g, '');
      return `${d.slice(0, 3)}-****-${d.slice(-4)}`;
    }
  }
];

const RISK_HINTS = [
  { pattern: /(躉繳|高齡投保|一次繳清|保費高於保額)/, title: '疑似觸發「保單實質課稅」特徵，建議交由法稅稽核 Agent 覆核', sourceId: 'tw-mof-substance-tax' },
  { pattern: /(2年|二年|頭期款|生前贈與|大額匯款)/, title: '疑似涉及「死亡前 2 年贈與併計遺產」範圍', sourceId: 'tw-egta-art15' },
  { pattern: /(房貸|抵押借款|貸款餘額|未償債務)/, title: '偵測到生前負債項目，須檢附銀行餘額證明方得合法扣除', sourceId: 'tw-egta-art17' },
  { pattern: /(未上市|家族公司|股權|接班)/, title: '偵測到未上市股權，建議比對淨值估價與閉鎖性公司章程', sourceId: 'tw-company-closed' },
  { pattern: /(特留分|全留給|遺囑)/, title: '涉及家族分配意願，須檢查是否侵害民法特留分底線', sourceId: 'tw-civil-art1223' }
];

export function detectUnmaskedPii(text) {
  if (typeof text !== 'string' || !text) return [];
  const findings = [];
  for (const rule of PII_RULES) {
    rule.regex.lastIndex = 0;
    let m;
    while ((m = rule.regex.exec(text)) !== null) {
      if (rule.predicate && !rule.predicate(m[0])) continue;
      findings.push({ type: rule.type, label: rule.label, match: m[0] });
    }
  }
  return findings;
}

export function redactPiiText(text) {
  const input = String(text ?? '');
  const redactions = [];
  let redactedText = input;

  for (const rule of PII_RULES) {
    rule.regex.lastIndex = 0;
    redactedText = redactedText.replace(rule.regex, match => {
      if (rule.predicate && !rule.predicate(match)) return match;
      const masked = rule.mask(match);
      redactions.push({ type: rule.type, label: rule.label, original: match, masked });
      return masked;
    });
  }

  const riskHints = RISK_HINTS.filter(h => h.pattern.test(redactedText)).map(h => ({
    title: h.title,
    sourceId: h.sourceId
  }));

  return { redactedText, redactions, riskHints };
}
