import { ICONS, escapeHtml } from '../ui/icons.js';
import {
  WORKFLOW_COMPARISON_ROWS,
  ENTERPRISE_ROADMAP_STEPS,
  ROLE_BOUNDARY_CARDS,
  normalizeGovernanceTab
} from '../domain/ai-blueprint-content.js';

const TABS = [
  { id: 'comparison', title: '1. 傳統 vs. AI 流程差異', sub: 'a～d 四階段優化與技術分層' },
  { id: 'roadmap', title: '2. Demo → 企業落地藍圖', sub: '4 天 MVP 主體到周邊 AI 補齊' },
  { id: 'roles', title: '3. AI 與專家分工邊界', sub: '中立顧問與執業律師／會計師職責' }
];

function toneBadgeClass(tone) {
  if (tone === 'deterministic') return 'badge-navy';
  if (tone === 'local') return 'badge-gold';
  return 'badge-ok';
}

function renderComparisonPanel() {
  return `
    <div class="panel">
      <div style="display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:10px;margin-bottom:14px;">
        <div>
          <h3 style="margin:0 0 4px;font-size:21px;color:var(--navy-deep);">既有流程 vs. AI 賦能流程四階段對照（a～d）</h3>
          <p style="margin:0;font-size:13.5px;color:var(--ink-muted);">算稅與特留分堅持由確定性程式鎖死零幻覺；AI 精準切入非結構化原件核對、法規篩選與去識別化策略初判。</p>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <span class="badge badge-navy">確定性程式</span>
          <span class="badge badge-gold">地端 OCR・VLM</span>
          <span class="badge badge-ok">去識別化前沿模型</span>
        </div>
      </div>

      <div class="table-wrap">
        <table class="compare-table">
          <thead>
            <tr>
              <th style="width:17%;">工作階段</th>
              <th style="width:31%;">傳統流程（人工＋純程式化）</th>
              <th style="width:34%;">AI 介入優化流程</th>
              <th style="width:18%;">採用技術分層</th>
            </tr>
          </thead>
          <tbody>
            ${WORKFLOW_COMPARISON_ROWS.map(
              row => `
              <tr>
                <td>
                  <span class="step-code-dot">${escapeHtml(row.stepCode)}</span>
                  <strong style="color:var(--navy-deep);">${escapeHtml(row.stepTitle)}</strong>
                </td>
                <td style="color:var(--ink-muted);">${escapeHtml(row.traditional)}</td>
                <td style="color:var(--ink);font-weight:500;">${escapeHtml(row.aiEnabled)}</td>
                <td>
                  <div style="display:flex;flex-wrap:wrap;gap:5px;">
                    ${row.techLayers
                      .map(t => `<span class="badge ${toneBadgeClass(t.tone)}">${escapeHtml(t.label)}</span>`)
                      .join('')}
                  </div>
                </td>
              </tr>
            `
            ).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function renderRoadmapPanel() {
  return `
    <div class="roadmap-3">
      ${ENTERPRISE_ROADMAP_STEPS.map(
        step => `
        <article class="roadmap-card">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
            <span style="font-size:12px;font-weight:700;letter-spacing:0.06em;color:var(--gold-ink);">${escapeHtml(step.phase)}</span>
            <span class="badge badge-${escapeHtml(step.statusTone)}">${escapeHtml(step.statusBadge)}</span>
          </div>
          <h3>${escapeHtml(step.title)}</h3>
          <p class="roadmap-sub">${escapeHtml(step.subtitle)}</p>
          <ul>
            ${step.bullets.map(b => `<li>${escapeHtml(b)}</li>`).join('')}
          </ul>
        </article>
      `
      ).join('')}
    </div>
  `;
}

function renderRolesPanel() {
  return `
    <div class="roles-4">
      ${ROLE_BOUNDARY_CARDS.map(
        card => `
        <article class="role-card">
          <div class="role-banner" aria-hidden="true">
            ${ICONS[card.iconKey] || ICONS.shield}
          </div>
          <div class="role-body">
            <h3>${escapeHtml(card.title)}</h3>
            <div class="role-sub">${escapeHtml(card.subtitle)}</div>
            <p>${escapeHtml(card.description)}</p>
          </div>
        </article>
      `
      ).join('')}
    </div>
  `;
}

export function renderGovernanceBand(container, { activeTab = 'comparison', onSelectTab } = {}) {
  if (!container) return;
  const tab = normalizeGovernanceTab(activeTab);

  let panelHtml;
  if (tab === 'roadmap') panelHtml = renderRoadmapPanel();
  else if (tab === 'roles') panelHtml = renderRolesPanel();
  else panelHtml = renderComparisonPanel();

  container.innerHTML = `
    <div class="gov-tabs" role="tablist" aria-label="AI 架構、落地藍圖與專業邊界分頁">
      ${TABS.map(
        t => `
        <button
          type="button"
          class="gov-tab ${t.id === tab ? 'active' : ''}"
          data-gov-tab="${t.id}"
          role="tab"
          aria-selected="${t.id === tab}"
        >
          <strong>${escapeHtml(t.title)}</strong>
          <span>${escapeHtml(t.sub)}</span>
        </button>
      `
      ).join('')}
    </div>
    <div role="tabpanel">${panelHtml}</div>
  `;

  container.querySelectorAll('[data-gov-tab]').forEach(btn => {
    btn.onclick = () => {
      if (typeof onSelectTab === 'function') {
        onSelectTab(btn.dataset.govTab);
      }
    };
  });
}
