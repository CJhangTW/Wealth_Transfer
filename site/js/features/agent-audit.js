import { ICONS, fmtWan } from '../ui/icons.js';

export function renderAgentAuditStage(container, { activeCase, missingDocs, agentStep, legalSources, store, drawer }) {
  const sourceMap = (legalSources && legalSources.sources) || {};
  const steps = [
    { t: '1. 文件抽取與個資遮罩', s: '敏感資料於本機脫敏留痕' },
    { t: '2. 市價與稅法估價對照', s: '區分實價、公告現值與淨值' },
    { t: '3. 法稅紅旗與原始法條', s: '每條結論直連官方條文' },
    { t: '4. 資深顧問人工覆核點', s: '界定 AI 與專家判斷界線' }
  ];

  const renderLawChips = ids =>
    (ids || [])
      .map(sid => {
        const src = sourceMap[sid];
        if (!src) return '';
        return `<button class="law-link" data-law="${sid}">${ICONS.book}${src.statute} ${src.article}</button>`;
      })
      .join('');

  let body = '';
  if (agentStep === 0) {
    body = `
      <h3 style="margin-top:0;font-size:20px;color:var(--navy-deep);">本機 AI Agent 個資脫敏處理紀錄</h3>
      <p style="color:var(--ink-muted);margin-top:0;">由 Codex / Claude Code 本地代理依 <code>agents/prompts/01-extract.md</code> 於受控環境抽取欄位並執行 PII 遮罩，確保客戶原件不上傳公有雲。</p>
      <div class="table-wrap"><table>
        <thead><tr><th>來源文件</th><th>敏感欄位</th><th>原始格式類型</th><th>脫敏留存值</th><th>處理狀態</th></tr></thead>
        <tbody>
          ${activeCase.piiLogs
            .map(
              r =>
                `<tr><td>${r.doc}</td><td>${r.field}</td><td>${r.rawPattern}</td><td class="num"><strong>${r.masked}</strong></td><td><span class="badge badge-ok">${ICONS.check}${r.action}</span></td></tr>`
            )
            .join('')}
        </tbody>
      </table></div>
    `;
  } else if (agentStep === 1) {
    body = `
      <h3 style="margin-top:0;font-size:20px;color:var(--navy-deep);">資產市價 vs. 115 年遺產稅計稅基準</h3>
      <p style="color:var(--ink-muted);margin-top:0;">台灣不動產係以土地公告現值＋房屋評定價格計稅，未上市股份以公司淨值估定。</p>
      ${renderLawChips(['tw-egta-art10'])}
      <div class="table-wrap" style="margin-top:14px;"><table>
        <thead><tr><th>資產／負債項目</th><th class="right">市價估算（萬）</th><th class="right">遺產稅計稅值（萬）</th><th>檢核狀態</th></tr></thead>
        <tbody>
          ${activeCase.assets
            .map(a => {
              const miss = missingDocs.includes(a.sourceDocId);
              return `<tr style="${miss ? 'opacity:0.45;text-decoration:line-through;' : ''}"><td>${a.name}</td><td class="right num">${fmtWan(a.marketWan)}</td><td class="right num"><strong>${fmtWan(a.taxWan)}</strong></td><td>${miss ? `<span class="badge badge-danger">${ICONS.alert}缺件未計入</span>` : `<span class="badge badge-ok">${ICONS.check}已核對</span>`}</td></tr>`;
            })
            .join('')}
          ${activeCase.debts
            .map(d => {
              const miss = missingDocs.includes(d.sourceDocId);
              return `<tr style="${miss ? 'opacity:0.45;text-decoration:line-through;' : ''}"><td>減：${d.name}</td><td class="right num">-${fmtWan(d.amountWan)}</td><td class="right num"><strong>-${fmtWan(d.amountWan)}</strong></td><td>${miss ? `<span class="badge badge-danger">${ICONS.alert}缺證明未扣</span>` : `<span class="badge badge-ok">${ICONS.check}可扣除</span>`}</td></tr>`;
            })
            .join('')}
        </tbody>
      </table></div>
    `;
  } else if (agentStep === 2) {
    body = `
      <h3 style="margin-top:0;font-size:20px;color:var(--navy-deep);">法稅紅旗稽核清單（點擊任一法條查閱官方原文）</h3>
      ${activeCase.redFlags
        .map(
          f => `
        <div style="padding:16px 18px;border:1px solid var(--border);border-left:4px solid ${f.level === 'danger' ? 'var(--danger)' : 'var(--gold)'};border-radius:6px;margin-bottom:12px;">
          <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-bottom:6px;">
            <span class="badge ${f.level === 'danger' ? 'badge-danger' : 'badge-gold'}">${f.level === 'danger' ? '高風險紅旗' : '法規留意'}</span>
            <strong style="font-size:15.5px;color:var(--navy-deep);">${f.title}</strong>
          </div>
          <p style="margin:0 0 8px;font-size:14px;color:var(--ink-muted);">${f.detail}</p>
          <div>${renderLawChips(f.sources)}</div>
        </div>
      `
        )
        .join('')}
    `;
  } else {
    body = `
      <h3 style="margin-top:0;font-size:20px;color:var(--navy-deep);">本地 AI 初判 vs. 內部資深顧問人工覆核（Human-in-the-Loop）</h3>
      ${activeCase.advisorHitl
        .map(
          h => `
        <div style="padding:16px 18px;border:1px solid var(--border);border-radius:6px;background:var(--bg-mist);margin-bottom:12px;">
          <strong style="font-size:15.5px;color:var(--navy-deep);display:block;margin-bottom:8px;">${h.topic}</strong>
          <div style="font-size:14px;color:var(--ink-muted);margin-bottom:6px;"><strong>本地 AI 初判：</strong>${h.aiDraft}</div>
          <div style="font-size:14px;color:var(--navy);margin-bottom:6px;"><strong>資深顧問覆核：</strong>${h.advisorFix}</div>
          <div>${renderLawChips(h.sources)}</div>
        </div>
      `
        )
        .join('')}
    `;
  }

  container.innerHTML = `
    ${missingDocs.length > 0 ? `<div class="callout callout-danger" role="alert">${ICONS.alert}<div>偵測到階段 1 模擬缺件（${missingDocs.length} 份），估價表與階段 3 沙盤已同步揭露缺件誤差。</div></div>` : ''}
    <div class="agent-tabs" role="tablist" aria-label="本機 AI 處理階段">
      ${steps
        .map(
          (s, i) =>
            `<button class="agent-tab ${i === agentStep ? 'active' : ''}" data-agent-step="${i}" role="tab" aria-selected="${i === agentStep}"><strong>${s.t}</strong><span>${s.s}</span></button>`
        )
        .join('')}
    </div>
    <div class="panel">${body}</div>
    <div style="display:flex;justify-content:space-between;margin-top:24px;flex-wrap:wrap;gap:10px;">
      <button class="btn btn-outline" id="backCollectBtn">返回階段 1 文件盤點</button>
      <button class="btn btn-gold" id="toSandboxBtn">下一步：進入資深顧問互動沙盤 ${ICONS.arrowRight}</button>
    </div>
  `;

  container.querySelectorAll('[data-agent-step]').forEach(btn => {
    btn.onclick = () => store.setAgentStep(Number(btn.dataset.agentStep));
  });
  container.querySelectorAll('[data-law]').forEach(btn => {
    btn.onclick = () => drawer.openLaw(btn.dataset.law);
  });
  const backBtn = container.querySelector('#backCollectBtn');
  if (backBtn) backBtn.onclick = () => store.setStage('collect');
  const nextBtn = container.querySelector('#toSandboxBtn');
  if (nextBtn) {
    nextBtn.onclick = () => {
      store.setStage('sandbox');
      document.getElementById('workflow').scrollIntoView({ behavior: 'smooth' });
    };
  }
}
