import { ICONS, escapeHtml } from '../ui/icons.js';

export function renderCollectStage(container, { activeCase, missingDocs, store, drawer, aiModal }) {
  const totalDocs = activeCase.documents.length;
  const missingList = activeCase.documents.filter(d => missingDocs.includes(d.id));
  const submittedCount = totalDocs - missingList.length;
  const classicDoc = activeCase.documents.find(d => d.classicMissing) || activeCase.documents.find(d => d.toggleable);
  const isClassicOnly = classicDoc && missingDocs.length === 1 && missingDocs[0] === classicDoc.id;

  container.innerHTML = `
    <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;margin-bottom:16px;padding:12px 16px;background:var(--bg-mist);border:1px solid var(--border);border-radius:6px;">
      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
        <span class="badge ${missingList.length > 0 ? 'badge-danger' : 'badge-ok'}">
          ${missingList.length > 0 ? ICONS.alert : ICONS.check}
          已繳交 ${submittedCount} / ${totalDocs} 份文件
        </span>
        <span style="font-size:13px;color:var(--ink-muted);">點擊任一卡片「模擬未繳交」即可即時觀察階段 2 稽核與階段 3 算稅影響</span>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:8px;">
        <button type="button" class="btn btn-outline btn-sm" id="stageAiDeepDiveBtn">
          ${ICONS.cpu}本階段 AI 落地深化
        </button>
        ${classicDoc ? `
          <button class="btn ${isClassicOnly ? 'btn-navy' : 'btn-outline'} btn-sm" id="classicMissingBtn">
            ${isClassicOnly ? '經典漏件模擬中' : '一鍵測試經典漏件'}
          </button>
        ` : ''}
        ${missingList.length > 0 ? `
          <button class="btn btn-gold btn-sm" id="restoreAllDocsBtn">全部補齊（${totalDocs}/${totalDocs}）</button>
        ` : ''}
      </div>
    </div>

    ${missingList.length > 0 ? `
      <div class="callout callout-danger" role="alert">
        ${ICONS.alert}
        <div>
          <strong>已啟用模擬缺件情境（缺 ${missingList.length} 份）：</strong>目前反選了「${missingList.map(d => escapeHtml(d.name)).join('、')}」。
          <ul style="margin:6px 0 0;padding-left:18px;font-size:13.5px;">
            ${missingList.map(d => `<li><strong>${escapeHtml(d.name)}：</strong>${escapeHtml(d.missingImpact)}</li>`).join('')}
          </ul>
          <div style="margin-top:6px;font-size:12.5px;opacity:0.9;">上述缺件狀態已即時同步至階段 2 估價表與階段 3 主 KPI 試算。</div>
        </div>
      </div>
    ` : `
      <div class="callout callout-navy">
        ${ICONS.shield}
        <div>
          <strong>${escapeHtml(activeCase.shortLabel)}（${totalDocs} / ${totalDocs} 份已備妥）：</strong>每份皆附<strong>台灣在地線上調閱管道</strong>（集保 e 手掌握、保險存摺、地政電子謄本、國稅局歸戶清單），將傳統 2～3 週準備期壓縮至 1～2 天；您也可將任一文件反選為「未繳交」測試缺件衝擊。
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
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                <span class="doc-icon-box">${ICONS.file}</span>
                <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
                  ${doc.classicMissing ? `<span class="badge badge-gold">經典實測</span>` : ''}
                  ${isMiss ? `<span class="badge badge-danger">${ICONS.alert}未繳交</span>` : `<span class="badge badge-ok">${ICONS.check}已繳交</span>`}
                </div>
              </div>
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:12px;">
                <span style="font-size:12px;font-weight:700;color:var(--gold-ink);">${escapeHtml(doc.category)}</span>
                ${doc.estimatedTime ? `<span class="badge badge-navy">${escapeHtml(doc.estimatedTime)}</span>` : ''}
              </div>
              <h3>${escapeHtml(doc.name)}</h3>
              <p>${escapeHtml(doc.summary)}</p>
              ${isMiss && doc.missingImpact ? `
                <div style="margin-top:10px;padding:8px 10px;background:var(--danger-soft);border-left:3px solid var(--danger);border-radius:4px;font-size:12.5px;color:#7F1D1D;">
                  <strong>缺件影響：</strong>${escapeHtml(doc.missingImpact)}
                </div>
              ` : doc.acquisitionGuide ? `
                <div style="margin-top:10px;padding:8px 10px;background:var(--bg-mist);border-left:3px solid var(--gold);border-radius:4px;font-size:12.5px;color:var(--ink-muted);">
                  <strong style="color:var(--navy-deep);">調閱管道：</strong>${escapeHtml(doc.acquisitionGuide)}
                </div>
              ` : ''}
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:8px;padding-top:12px;border-top:1px solid var(--border);">
              <button class="btn btn-outline btn-sm" data-preview="${doc.id}">檢視模擬原件</button>
              ${doc.toggleable ? `
                <button class="btn ${isMiss ? 'btn-gold' : 'btn-outline'} btn-sm" data-toggle-missing="${doc.id}">
                  ${isMiss ? '改為已繳交' : '模擬未繳交'}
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
  const classicBtn = container.querySelector('#classicMissingBtn');
  if (classicBtn && classicDoc) {
    classicBtn.onclick = () => store.setMissingDocs([classicDoc.id]);
  }
  const restoreBtn = container.querySelector('#restoreAllDocsBtn');
  if (restoreBtn) {
    restoreBtn.onclick = () => store.clearMissingDocs();
  }
  const deepDiveBtn = container.querySelector('#stageAiDeepDiveBtn');
  if (deepDiveBtn && aiModal) {
    deepDiveBtn.onclick = () => aiModal.openStage('collect');
  }
  const nextBtn = container.querySelector('#toAuditBtn');
  if (nextBtn) {
    nextBtn.onclick = () => {
      store.setStage('audit');
      document.getElementById('workflow').scrollIntoView({ behavior: 'smooth' });
    };
  }
}
