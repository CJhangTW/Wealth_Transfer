import { ICONS, escapeHtml } from '../ui/icons.js';

export function renderCollectStage(container, { activeCase, missingDocs, store, drawer }) {
  const missingList = activeCase.documents.filter(d => missingDocs.includes(d.id));

  container.innerHTML = `
    ${missingList.length > 0 ? `
      <div class="callout callout-danger" role="alert">
        ${ICONS.alert}
        <div>
          <strong>已啟用模擬缺件情境：</strong>目前取消了「${missingList.map(d => escapeHtml(d.name)).join('、')}」。${missingList.map(d => escapeHtml(d.missingImpact)).join(' ')}（此狀態已同步貫穿至階段 2 與階段 3。）
        </div>
      </div>
    ` : `
      <div class="callout callout-navy">
        ${ICONS.shield}
        <div>
          <strong>${escapeHtml(activeCase.shortLabel)}（${activeCase.documents.length} / ${activeCase.documents.length} 份已備妥）：</strong>每份皆附<strong>台灣在地線上調閱管道</strong>（集保 e 手掌握、保險存摺、地政電子謄本、國稅局歸戶清單），將傳統 2～3 週準備期壓縮至 1～2 天。
        </div>
      </div>
    `}
    <div class="callout callout-gold">
      ${ICONS.pin}
      <div>
        <strong>家庭清冊視角：</strong>每份文件同時記下「放在哪裡、誰知道」，父母突然住院時，其他家人也找得到。系統只記放置位置與知情人，<strong>不記密碼、印鑑內容或完整帳號</strong>。
      </div>
    </div>

    <div class="doc-grid">
      ${activeCase.documents
        .map(doc => {
          const isMiss = missingDocs.includes(doc.id);
          return `
          <article class="doc-card ${isMiss ? 'missing' : ''}">
            <div>
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                <span class="doc-icon-box">${ICONS.file}</span>
                ${isMiss ? `<span class="badge badge-danger">${ICONS.alert}模擬缺件中</span>` : `<span class="badge badge-ok">${ICONS.check}已備妥</span>`}
              </div>
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:12px;">
                <span style="font-size:12px;font-weight:700;color:var(--gold-ink);">${escapeHtml(doc.category)}</span>
                ${doc.estimatedTime ? `<span class="badge badge-navy">${escapeHtml(doc.estimatedTime)}</span>` : ''}
              </div>
              <h3>${escapeHtml(doc.name)}</h3>
              <p>${escapeHtml(doc.summary)}</p>
              ${doc.acquisitionGuide ? `
                <div style="margin-top:10px;padding:8px 10px;background:var(--bg-mist);border-left:3px solid var(--gold);border-radius:4px;font-size:12.5px;color:var(--ink-muted);">
                  <strong style="color:var(--navy-deep);">調閱管道：</strong>${escapeHtml(doc.acquisitionGuide)}
                </div>
              ` : ''}
              ${doc.storedAt || doc.whoKnows ? `
                <dl class="doc-where">
                  ${doc.storedAt ? `<div><dt>${ICONS.pin}放在哪裡</dt><dd>${escapeHtml(doc.storedAt)}</dd></div>` : ''}
                  ${doc.whoKnows ? `<div><dt>${ICONS.users}誰知道</dt><dd>${escapeHtml(doc.whoKnows)}</dd></div>` : ''}
                </dl>
              ` : ''}
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:8px;padding-top:12px;border-top:1px solid var(--border);">
              <button class="btn btn-outline btn-sm" data-preview="${doc.id}">檢視模擬原件</button>
              ${doc.toggleable ? `
                <button class="btn ${isMiss ? 'btn-gold' : 'btn-outline'} btn-sm" data-toggle-missing="${doc.id}">
                  ${isMiss ? '補交此件' : '模擬忘記交'}
                </button>
              ` : ''}
            </div>
          </article>
        `;
        })
        .join('')}
    </div>

    <div style="text-align:right;margin-top:24px;">
      <button class="btn btn-gold" id="toAuditBtn">下一步：檢視預脫敏閘道與 AI 法稅稽核 ${ICONS.arrowRight}</button>
    </div>
  `;

  container.querySelectorAll('[data-preview]').forEach(btn => {
    btn.onclick = () => {
      const doc = activeCase.documents.find(d => d.id === btn.dataset.preview);
      drawer.openDocument(doc);
    };
  });
  container.querySelectorAll('[data-toggle-missing]').forEach(btn => {
    btn.onclick = () => store.toggleMissingDoc(btn.dataset.toggleMissing);
  });
  const nextBtn = container.querySelector('#toAuditBtn');
  if (nextBtn) {
    nextBtn.onclick = () => {
      store.setStage('audit');
      document.getElementById('workflow').scrollIntoView({ behavior: 'smooth' });
    };
  }
}
