import { ICONS, escapeHtml } from './icons.js';
import { getStageAiDeepDive } from '../domain/ai-blueprint-content.js';

export function renderStageAiModalHtml(payload) {
  if (!payload) return '';
  return `
    <div class="ai-modal-head">
      <div>
        <span class="badge badge-gold">${ICONS.cpu}${escapeHtml(payload.kicker)}</span>
        <h2 class="ai-modal-title">${escapeHtml(payload.title)}</h2>
      </div>
      <button type="button" class="btn btn-outline btn-sm" id="closeAiModalBtn" aria-label="關閉 AI 深化說明視窗">${ICONS.x}關閉</button>
    </div>

    <p class="ai-modal-summary">${escapeHtml(payload.summary)}</p>

    <div class="ai-modal-cols">
      <section class="ai-modal-card mvp">
        <div class="ai-modal-card-head">
          <span class="badge badge-ok">${ICONS.check}MVP 已驗證</span>
          <h3>${escapeHtml(payload.mvpLabel)}</h3>
        </div>
        <ul>
          ${(payload.mvpItems || []).map(item => `<li>${escapeHtml(item)}</li>`).join('')}
        </ul>
      </section>

      <section class="ai-modal-card enterprise">
        <div class="ai-modal-card-head">
          <span class="badge badge-gold">${ICONS.layers}企業落地補強</span>
          <h3>${escapeHtml(payload.enterpriseLabel)}</h3>
        </div>
        <div class="ai-modal-enhancements">
          ${(payload.enterpriseItems || [])
            .map(
              item => `
            <div class="ai-enhance-item">
              <div class="ai-enhance-top">
                <strong>${escapeHtml(item.title)}</strong>
                <span class="badge badge-navy">${escapeHtml(item.layer)}</span>
              </div>
              <p>${escapeHtml(item.detail)}</p>
            </div>
          `
            )
            .join('')}
        </div>
      </section>
    </div>

    <div class="ai-modal-foot">
      <button type="button" class="btn btn-gold btn-sm" id="jumpBlueprintBtn">
        查看完整「Demo → 企業落地藍圖」 ${ICONS.arrowRight}
      </button>
      <button type="button" class="btn btn-outline btn-sm" id="closeAiModalFootBtn">關閉視窗</button>
    </div>
  `;
}

export function createAiModal(overlayEl, dialogEl, { onJumpBlueprint } = {}) {
  if (!overlayEl || !dialogEl) {
    return { openStage() {}, close() {} };
  }

  let lastTriggerEl = null;

  const close = ({ restoreFocus = true } = {}) => {
    overlayEl.classList.remove('open');
    if (restoreFocus && lastTriggerEl && typeof lastTriggerEl.focus === 'function') {
      lastTriggerEl.focus();
    }
    lastTriggerEl = null;
  };

  overlayEl.addEventListener('click', e => {
    if (e.target === overlayEl) close();
  });
  window.addEventListener('keydown', e => {
    if (e.key === 'Escape' && overlayEl.classList.contains('open')) close();
  });

  return {
    close,
    openStage(stageKey) {
      const payload = getStageAiDeepDive(stageKey);
      if (!payload) return;
      lastTriggerEl = typeof document !== 'undefined' ? document.activeElement : null;
      dialogEl.innerHTML = renderStageAiModalHtml(payload);
      overlayEl.classList.add('open');

      const closeBtn = dialogEl.querySelector('#closeAiModalBtn');
      const closeFootBtn = dialogEl.querySelector('#closeAiModalFootBtn');
      const jumpBtn = dialogEl.querySelector('#jumpBlueprintBtn');

      if (closeBtn) {
        closeBtn.onclick = () => close();
        closeBtn.focus();
      }
      if (closeFootBtn) {
        closeFootBtn.onclick = () => close();
      }
      if (jumpBtn) {
        jumpBtn.onclick = () => {
          close({ restoreFocus: false });
          if (typeof onJumpBlueprint === 'function') {
            onJumpBlueprint(payload.targetGovernanceTab || 'roadmap');
          }
        };
      }
    }
  };
}
