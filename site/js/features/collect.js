import { ICONS } from '../ui/icons.js';

export function renderCollectStage(container, { activeCase, missingDocs, store, drawer }) {
  const missingList = activeCase.documents.filter(d => missingDocs.includes(d.id));

  container.innerHTML = `
    ${missingList.length > 0 ? `
      <div class="callout callout-danger" role="alert">
        ${ICONS.alert}
        <div>
          <strong>已啟用模擬缺件情境：</strong>目前取消了「${missingList.map(d => d.name).join('、')}」。${missingList.map(d => d.missingImpact).join(' ')}（此狀態已同步貫穿至階段 2 與階段 3。）
        </div>
      </div>
    ` : `
      <div class="callout callout-navy">
        ${ICONS.shield}
        <div>
          <strong>${activeCase.shortLabel}（${activeCase.documents.length} / ${activeCase.documents.length} 份已備妥）：</strong>點擊任一卡片檢視去識別化模擬原件；關鍵紅旗文件可點「模擬忘記交」實測缺件誤差。
        </div>
      </div>
    `}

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
              <div style="margin-top:12px;font-size:12px;font-weight:700;color:var(--gold-ink);">${doc.category}</div>
              <h3>${doc.name}</h3>
              <p>${doc.summary}</p>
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
      <button class="btn btn-gold" id="toAuditBtn">下一步：檢視本機 AI 法稅稽核 ${ICONS.arrowRight}</button>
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
