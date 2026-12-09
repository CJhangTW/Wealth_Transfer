import { ICONS, escapeHtml } from './icons.js';

export function resolveCitationPayload(sourceId, legalSources, contextNote = '') {
  const map = (legalSources && legalSources.sources) || {};
  const src = map[sourceId];
  if (!src) {
    return { found: false, sourceId, contextNote };
  }
  return {
    found: true,
    id: src.id,
    statute: src.statute,
    article: src.article,
    title: src.title,
    effectiveYear: src.effectiveYear,
    summary: src.summary,
    officialUrl: src.officialUrl,
    contextNote
  };
}

export function createCitationDrawer(overlayEl, contentEl, legalSources, lawDialog) {
  let lastTriggerEl = null;

  const close = () => {
    overlayEl.classList.remove('open');
    if (lastTriggerEl && typeof lastTriggerEl.focus === 'function') {
      lastTriggerEl.focus();
    }
    lastTriggerEl = null;
  };

  const openHtml = html => {
    lastTriggerEl = document.activeElement;
    contentEl.innerHTML = html;
    overlayEl.classList.add('open');
    const closeBtn = contentEl.querySelector('[data-close-citation], #closeDrawerBtn');
    if (closeBtn) {
      closeBtn.onclick = close;
      closeBtn.focus();
    }
  };

  overlayEl.addEventListener('click', e => {
    if (e.target === overlayEl) close();
  });
  window.addEventListener('keydown', e => {
    if (e.key === 'Escape' && overlayEl.classList.contains('open')) close();
  });

  const openLaw = (sourceId, contextNote = '', modalTrigger = null) => {
    const payload = resolveCitationPayload(sourceId, legalSources, contextNote);
    if (!payload.found) return;
    const markup = `
      <div class="drawer-head">
        <div>
          <span class="badge badge-gold">${escapeHtml(payload.effectiveYear)}</span>
          <h2${modalTrigger ? ' id="citationTitle"' : ''} style="margin:10px 0 4px;font-size:22px;color:var(--navy-deep);">${escapeHtml(payload.statute)} ${escapeHtml(payload.article)}</h2>
          <div style="font-size:14px;color:var(--ink-muted);">${escapeHtml(payload.title)}</div>
        </div>
        <button type="button" class="btn btn-outline btn-sm" data-close-citation aria-label="關閉法源">${ICONS.x}關閉</button>
      </div>
      <p style="font-size:15.5px;line-height:1.85;margin-top:0;">${escapeHtml(payload.summary)}</p>
      ${payload.contextNote ? `<div class="callout callout-navy" style="margin-top:14px;">${ICONS.shield}<div>${escapeHtml(payload.contextNote)}</div></div>` : ''}
      <div style="margin-top:24px;padding-top:18px;border-top:1px solid var(--border);">
        <a class="btn btn-navy" href="${escapeHtml(payload.officialUrl)}" target="_blank" rel="noopener noreferrer">
          前往全國法規資料庫查閱原文 ${ICONS.ext}
        </a>
      </div>
    `;
    if (!modalTrigger) {
      openHtml(markup);
      return;
    }
    lawDialog.innerHTML = markup;
    const closeBtn = lawDialog.querySelector('[data-close-citation]');
    closeBtn.onclick = () => lawDialog.close();
    lawDialog.addEventListener('close', () => modalTrigger.focus({ preventScroll: true }), { once: true });
    lawDialog.showModal();
    closeBtn.focus();
  };

  return {
    close,
    openLaw,
    openLawModal(sourceId, trigger) {
      openLaw(sourceId, '', trigger);
    },
    openDocument(doc) {
      if (!doc) return;
      openHtml(`
        <div class="drawer-head">
          <div>
            <span class="badge badge-gold">${escapeHtml(doc.category)}</span>
            <h2 style="margin:10px 0 4px;font-size:21px;color:var(--navy-deep);">${escapeHtml(doc.name)}</h2>
          </div>
          <button class="btn btn-outline btn-sm" id="closeDrawerBtn" aria-label="關閉文件預覽">${ICONS.x}關閉</button>
        </div>
        <p style="font-size:14px;color:var(--ink-muted);margin-top:0;">以下為去識別化模擬文件素材（實際作業留存於本機 cases/ 目錄）：</p>
        ${doc.acquisitionGuide ? `<div class="callout callout-gold" style="margin-bottom:14px;">${ICONS.shield}<div><strong>台灣實務調閱管道（${escapeHtml(doc.estimatedTime || '快速取得')}）：</strong>${escapeHtml(doc.acquisitionGuide)}</div></div>` : ''}
        <div class="mock-paper">${escapeHtml(doc.preview)}</div>
      `);
    }
  };
}
