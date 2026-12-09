import { ICONS, fmtWan, escapeHtml } from '../ui/icons.js';
import { redactPiiText } from '../domain/pii-gateway.js';
import { evaluateDynamicAuditFlags } from '../domain/dynamic-audit.js';
import { findDocumentByRole } from '../domain/tax-engine.js';

const DEFAULT_GATEWAY_SAMPLE =
  '戶長林大明，身分證 A123456789，手機 0912-345-678，台銀帳戶 004-1234-5678-901。去年 64 歲一次躉繳壽險 700 萬，前年匯給長子頭期款 300 萬，名下另有房貸 500 萬。';

const renderedAudit = new WeakMap();

export function renderAgentAuditStage(
  container,
  { activeCase, missingDocs, familyOverrides, sandboxOptions, legalSources, store, drawer, aiModal }
) {
  const sourceMap = (legalSources && legalSources.sources) || {};
  const auditLive = evaluateDynamicAuditFlags(activeCase, {
    sandboxOptions,
    missingDocs,
    familyOverrides
  });
  const householdDoc = findDocumentByRole(activeCase, 'household');
  const intentDoc = findDocumentByRole(activeCase, 'intent');
  const missHousehold = Boolean(householdDoc && missingDocs.includes(householdDoc.id));
  const missIntent = Boolean(intentDoc && missingDocs.includes(intentDoc.id));

  const steps = [
    { title: '2.1 個資預脫敏', summary: '先遮罩敏感個資，再交由 AI 整理。', action: '展開遮罩紀錄' },
    { title: '2.2 市價與稅法估價', summary: '同一筆資產分別列出市價與計稅值。', action: '展開估價表' },
    { title: '2.3 法稅紅旗與缺件盲區', summary: '顯示需要補件或交由顧問確認的項目。', action: '展開紅旗明細' },
    { title: '2.4 資深顧問人工覆核', summary: '列出 AI 初判與顧問需要確認的事項。', action: '展開覆核紀錄' }
  ];

  const renderLawChips = ids =>
    (ids || [])
      .map(sid => {
        const src = sourceMap[sid];
        if (!src) return '';
        return `<button type="button" class="law-link" data-law="${escapeHtml(sid)}">${ICONS.book}${escapeHtml(src.statute)} ${escapeHtml(src.article)}</button>`;
      })
      .join('');

  const renderPiiPanel = () => `
      <h3 style="margin-top:0;font-size:20px;color:var(--navy-deep);">兩段式資安防線：本機確定性預脫敏 → AI 語意整理</h3>
      <div class="callout callout-navy" style="margin-bottom:16px;">
        ${ICONS.shield}
        <div>
          <strong>安全架構說明：</strong>Demo 期由本機純程式腳本（<code>agents/scripts/redact-raw.mjs</code>）先行遮罩身分證、手機與完整銀行帳號，再將脫敏文本交由 Coding Agent 整理；正式商轉則改採金融業合規之 <strong>AWS Bedrock 零資料留存私有通道（VPC）＋ PII 遮罩閘道</strong>，前端靜態網站永遠僅呈現去識別化報告。
        </div>
      </div>

      <div class="table-wrap" style="margin-bottom:22px;"><table>
        <thead><tr><th>來源文件</th><th>敏感欄位</th><th>原始格式類型</th><th>脫敏留存值</th><th>處理狀態</th></tr></thead>
        <tbody>
          ${activeCase.piiLogs
            .map(
              r =>
                `<tr><td>${escapeHtml(r.doc)}</td><td>${escapeHtml(r.field)}</td><td>${escapeHtml(r.rawPattern)}</td><td class="num"><strong>${escapeHtml(r.masked)}</strong></td><td><span class="badge badge-ok">${ICONS.check}${escapeHtml(r.action)}</span></td></tr>`
            )
            .join('')}
        </tbody>
      </table></div>

      <div style="border:1px solid var(--border-strong);border-top:3px solid var(--gold);border-radius:6px;padding:18px 20px;background:var(--bg-mist);">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:8px;">
          <strong style="font-size:16px;color:var(--navy-deep);">PII 預脫敏閘道・現場即時實測盒（純瀏覽器本機確定性引擎）</strong>
          <button class="btn btn-outline btn-sm" id="fillPiiSampleBtn">帶入含個資範例文字</button>
        </div>
        <p style="margin:0 0 10px;font-size:13.5px;color:var(--ink-muted);">可直接於此輸入任意虛構身分證字號、手機或 12–16 碼銀行帳號，立即驗證本機確定性閘道在資料進入任何 AI 模型前如何自動攔截遮罩：</p>
        <textarea id="piiTestInput" rows="3" aria-label="輸入待預脫敏測試文字" style="width:100%;padding:10px 12px;border:1px solid var(--border-strong);border-radius:4px;font-family:var(--font-sans);font-size:14px;line-height:1.6;">${escapeHtml(DEFAULT_GATEWAY_SAMPLE)}</textarea>
        <div id="piiTestOutput" style="margin-top:12px;"></div>
      </div>
    `;
  const valuation = `
      <h3 style="margin-top:0;font-size:20px;color:var(--navy-deep);">資產市價 vs. 115 年遺產稅計稅基準</h3>
      <p style="color:var(--ink-muted);margin-top:0;">台灣不動產係以土地公告現值＋房屋評定價格計稅，未上市股份以公司淨值估定。</p>
      ${renderLawChips(['tw-egta-art10'])}
      <div class="table-wrap" style="margin-top:14px;"><table>
        <thead><tr><th>資產／負債／非金額文件項目</th><th class="right">市價估算（萬）</th><th class="right">遺產稅計稅值（萬）</th><th>檢核狀態</th></tr></thead>
        <tbody>
          ${activeCase.assets
            .map(a => {
              const miss = missingDocs.includes(a.sourceDocId);
              return `<tr style="${miss ? 'opacity:0.45;text-decoration:line-through;' : ''}"><td>${escapeHtml(a.name)}</td><td class="right num">${fmtWan(a.marketWan)}</td><td class="right num"><strong>${fmtWan(a.taxWan)}</strong></td><td>${miss ? `<span class="badge badge-danger">${ICONS.alert}缺件未計入</span>` : `<span class="badge badge-ok">${ICONS.check}已核對</span>`}</td></tr>`;
            })
            .join('')}
          ${activeCase.debts
            .map(d => {
              const miss = missingDocs.includes(d.sourceDocId);
              return `<tr style="${miss ? 'opacity:0.45;text-decoration:line-through;' : ''}"><td>減：${escapeHtml(d.name)}</td><td class="right num">-${fmtWan(d.amountWan)}</td><td class="right num"><strong>-${fmtWan(d.amountWan)}</strong></td><td>${miss ? `<span class="badge badge-danger">${ICONS.alert}缺證明未扣</span>` : `<span class="badge badge-ok">${ICONS.check}可扣除</span>`}</td></tr>`;
            })
            .join('')}
          ${householdDoc ? `
            <tr style="${missHousehold ? 'background:var(--danger-soft);' : ''}">
              <td>非金額佐證：${escapeHtml(householdDoc.name)}（${auditLive.family.hasSpouse ? '有配偶' : '無配偶'}、成年子女 ${auditLive.family.adultChildren} 人）</td>
              <td class="right num">—</td>
              <td class="right num"><strong>${missHousehold ? '暫停扣除' : `扣除 ${fmtWan(auditLive.display.spouseDeductionWan + auditLive.display.childDeductionWan)} 萬`}</strong></td>
              <td>${missHousehold ? `<span class="badge badge-danger">${ICONS.alert}缺戶籍・暫停扣除額</span>` : `<span class="badge badge-ok">${ICONS.check}法定舉證完成</span>`}</td>
            </tr>
          ` : ''}
          ${intentDoc ? `
            <tr style="${missIntent ? 'background:var(--gold-soft);' : ''}">
              <td>非金額佐證：${escapeHtml(intentDoc.name)}</td>
              <td class="right num">—</td>
              <td class="right num">—</td>
              <td>${missIntent ? `<span class="badge badge-gold">${ICONS.alert}缺意願書・特留分盲區</span>` : `<span class="badge badge-ok">${ICONS.check}已納入特留分檢核</span>`}</td>
            </tr>
          ` : ''}
        </tbody>
      </table></div>
    `;
  const levelStyle = level => {
    if (level === 'blindspot') {
      return {
        border: '1px dashed #D97706',
        left: '4px solid #B91C1C',
        bg: '#FFFBF2',
        badgeClass: 'badge-danger',
        badgeText: '缺件盲區・未揭露風險'
      };
    }
    if (level === 'danger') {
      return {
        border: '1px solid var(--border)',
        left: '4px solid var(--danger)',
        bg: 'var(--bg-white)',
        badgeClass: 'badge-danger',
        badgeText: '高風險紅旗'
      };
    }
    if (level === 'warn') {
      return {
        border: '1px solid var(--border)',
        left: '4px solid var(--gold)',
        bg: 'var(--bg-white)',
        badgeClass: 'badge-gold',
        badgeText: '法規留意'
      };
    }
    return {
      border: '1px solid var(--border)',
      left: '4px solid var(--ok)',
      bg: '#F8FDF9',
      badgeClass: 'badge-ok',
      badgeText: '已達合規／風險緩解'
    };
  };

  const risks = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:14px;">
        <h3 style="margin:0;font-size:20px;color:var(--navy-deep);">即時法稅紅旗與缺件盲區清單（直連全國法規資料庫）</h3>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          ${auditLive.counts.danger > 0 ? `<span class="badge badge-danger">${ICONS.alert}高風險 ${auditLive.counts.danger}</span>` : ''}
          ${auditLive.counts.blindspot > 0 ? `<span class="badge badge-gold">${ICONS.alert}缺件盲區 ${auditLive.counts.blindspot}</span>` : ''}
          ${auditLive.counts.warn > 0 ? `<span class="badge badge-navy">法規留意 ${auditLive.counts.warn}</span>` : ''}
          ${auditLive.counts.ok > 0 ? `<span class="badge badge-ok">${ICONS.check}已緩解 ${auditLive.counts.ok}</span>` : ''}
        </div>
      </div>

      ${auditLive.flags
        .map(f => {
          const st = levelStyle(f.level);
          return `
          <div style="padding:16px 18px;border:${st.border};border-left:${st.left};background:${st.bg};border-radius:6px;margin-bottom:12px;">
            <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">
              <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;">
                <span class="badge ${st.badgeClass}">${st.badgeText}</span>
                <strong style="font-size:15.5px;color:var(--navy-deep);">${escapeHtml(f.title)}</strong>
              </div>
              ${f.relatedDocId ? `<button class="btn btn-outline btn-sm" data-restore-doc="${escapeHtml(f.relatedDocId)}">一鍵補交此件</button>` : ''}
            </div>
            <p style="margin:0 0 8px;font-size:14px;color:var(--ink-muted);">${escapeHtml(f.detail)}</p>
            <div>${renderLawChips(f.sources)}</div>
          </div>
        `;
        })
        .join('')}
    `;
  const renderReviewPanel = () => `
      <h3 style="margin-top:0;font-size:20px;color:var(--navy-deep);">本地 AI 初判 vs. 內部資深顧問人工覆核（Human-in-the-Loop）</h3>
      ${activeCase.advisorHitl
        .map(
          h => `
        <div style="padding:16px 18px;border:1px solid var(--border);border-radius:6px;background:var(--bg-mist);margin-bottom:12px;">
          <strong style="font-size:15.5px;color:var(--navy-deep);display:block;margin-bottom:8px;">${escapeHtml(h.topic)}</strong>
          <div style="font-size:14px;color:var(--ink-muted);margin-bottom:6px;"><strong>本地 AI 初判：</strong>${escapeHtml(h.aiDraft)}</div>
          <div style="font-size:14px;color:var(--navy);margin-bottom:6px;"><strong>資深顧問覆核：</strong>${escapeHtml(h.advisorFix)}</div>
          <div>${renderLawChips(h.sources)}</div>
        </div>
      `
        )
        .join('')}
    `;

  const missingName = activeCase.documents.find(doc => missingDocs.includes(doc.id))?.name;
  const { danger, warn, blindspot } = auditLive.counts;
  const summary = [
    missingDocs.length ? `<span class="badge badge-danger">缺件 ${missingDocs.length} 份${missingName ? `｜${escapeHtml(missingName)}待補` : ''}</span>` : '',
    danger ? `<span class="badge badge-danger">高風險紅旗 ${danger} 項</span>` : '',
    blindspot ? `<span class="badge badge-gold">缺件盲區 ${blindspot} 項</span>` : '',
    warn ? `<span class="badge badge-gold">法規留意 ${warn} 項</span>` : ''
  ].join('') || '<span class="audit-synopsis">目前無缺件或待處理風險提示</span>';
  const impact = missingDocs.length ? `<div class="callout callout-danger">${ICONS.alert}<div>缺件情境預估遺產稅 ${fmtWan(auditLive.display.taxWan)} 萬，與全件基準相差 ${auditLive.missingDocDelta.taxDiffWan > 0 ? '+' : ''}${fmtWan(auditLive.missingDocDelta.taxDiffWan)} 萬。</div></div>` : '';
  const previous = renderedAudit.get(container);
  const sameCase = previous?.caseId === activeCase.id;
  const panels = { valuation, risks, summary, impact };
  const model = { caseId: activeCase.id, ...panels };
  renderedAudit.set(container, model);

  if (sameCase) {
    Object.entries(panels).forEach(([name, markup]) => {
      if (previous[name] !== markup) container.querySelector(`[data-audit-${name}]`).innerHTML = markup;
    });
    return;
  }

  const bodies = [
    renderPiiPanel(),
    `<div data-audit-valuation>${valuation}</div>`,
    `<div data-audit-impact>${impact}</div><div data-audit-risks>${risks}</div>`,
    renderReviewPanel()
  ];
  container.innerHTML = `
    <div class="audit-intro">
      <p>先看四步摘要，需要時可展開明細。</p>
      <button type="button" class="btn btn-outline btn-sm" data-stage-ai>${ICONS.cpu}本階段 AI 落地深化</button>
    </div>
    ${steps.map((step, index) => `
      <details class="audit-step">
        <summary>
          <span>
            <strong>${step.title}</strong>
            <span class="audit-synopsis">${step.summary}</span>
            ${index === 2 ? `<span class="audit-signal" data-audit-summary aria-live="polite">${summary}</span>` : ''}
          </span>
          <span class="audit-step-action"><span>${step.action} ＋</span><span>收合 −</span></span>
        </summary>
        <div class="audit-step-body">${bodies[index]}</div>
      </details>
    `).join('')}
    <div class="workflow-stage-actions">
      <a class="btn btn-outline" href="#/collect">返回階段 1 文件盤點</a>
      <a class="btn btn-gold" href="#/sandbox">往下看顧問沙盤 ${ICONS.arrowRight}</a>
    </div>
  `;

  const inputEl = container.querySelector('#piiTestInput');
  const outputEl = container.querySelector('#piiTestOutput');
  const updatePiiPreview = () => {
    if (!inputEl || !outputEl) return;
    const res = redactPiiText(inputEl.value);
    outputEl.innerHTML = `
      <div style="background:#fff;border:1px solid var(--border);border-radius:4px;padding:12px 14px;margin-bottom:10px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
          <strong style="font-size:13.5px;color:var(--navy-deep);">預脫敏輸出（可安全交由 AI 語意整理之版本）</strong>
          <span class="badge ${res.redactions.length > 0 ? 'badge-ok' : 'badge-navy'}">已攔截遮罩 ${res.redactions.length} 筆敏感個資</span>
        </div>
        <div class="num" style="font-size:14px;color:var(--ink);white-space:pre-wrap;">${escapeHtml(res.redactedText)}</div>
      </div>
      ${res.riskHints.length > 0 ? `
        <div style="font-size:13px;color:var(--ink-muted);">
          <strong style="color:var(--navy-deep);">預檢觸發法源路由：</strong>
          ${res.riskHints.map(h => `<button class="law-link" data-law="${h.sourceId}">${ICONS.book}${escapeHtml(h.title)}</button>`).join('')}
        </div>
      ` : ''}
    `;
  };
  if (inputEl) {
    inputEl.oninput = updatePiiPreview;
    updatePiiPreview();
  }
  const fillBtn = container.querySelector('#fillPiiSampleBtn');
  if (fillBtn && inputEl) {
    fillBtn.onclick = () => {
      inputEl.value = DEFAULT_GATEWAY_SAMPLE;
      updatePiiPreview();
    };
  }

  container.onclick = event => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.dataset.restoreDoc) {
      const summaryEl = button.closest('details').querySelector('summary');
      store.toggleMissingDoc(button.dataset.restoreDoc);
      summaryEl.focus({ preventScroll: true });
    } else if (button.dataset.law) {
      if (button.closest('[data-audit-risks]')) drawer.openLawModal(button.dataset.law, button);
      else drawer.openLaw(button.dataset.law);
    } else if (button.hasAttribute('data-stage-ai')) {
      aiModal.openStage('audit');
    }
  };
}
