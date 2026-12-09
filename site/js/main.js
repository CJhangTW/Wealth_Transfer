import { loadAppData } from './core/content-loader.js';
import { createStore, getSafeStorage } from './core/store.js';
import { bindHashRouter } from './core/router.js';
import { createCitationDrawer } from './ui/citation-drawer.js';
import { createAiModal } from './ui/ai-modal.js';
import { escapeHtml } from './ui/icons.js';
import { renderMarketBand } from './features/market-band.js';
import { renderGovernanceBand } from './features/governance-band.js';
import { renderCollectStage } from './features/collect.js';
import { renderAgentAuditStage } from './features/agent-audit.js';
import { renderAdvisorSandboxStage, renderSandboxFooter } from './features/advisor-sandbox.js';
import { createPersonalDraft, renderPersonalSandboxStage } from './features/personal-sandbox.js';

async function bootstrap() {
  const workspaceBody = document.getElementById('workspaceBody');
  try {
    const data = await loadAppData('./data');
    const store = createStore({
      storage: getSafeStorage(window),
      caseIds: data.caseOrder,
      defaultCaseId: data.caseOrder[0]
    });
    const drawer = createCitationDrawer(
      document.getElementById('overlay'),
      document.getElementById('drawerContent'),
      data.legalSources,
      document.getElementById('lawDialog')
    );

    let governanceTab = 'comparison';
    const renderGovernance = () => {
      renderGovernanceBand(document.getElementById('governanceBand'), {
        activeTab: governanceTab,
        onSelectTab: tab => {
          governanceTab = tab;
          renderGovernance();
        }
      });
    };

    const aiModal = createAiModal(
      document.getElementById('aiModalOverlay'),
      document.getElementById('aiModalDialog'),
      {
        onJumpBlueprint: tab => {
          governanceTab = tab || 'roadmap';
          renderGovernance();
          const rolesEl = document.getElementById('roles');
          if (rolesEl) rolesEl.scrollIntoView({ behavior: 'smooth' });
        }
      }
    );

    let personalMode = false;
    const personalDrafts = new Map();
    const selectCase = id => {
      personalMode = false;
      store.setCase(id);
    };
    const focusStage = stage => {
      const section = document.getElementById(`/${stage}`);
      const heading = section.querySelector('h3');
      heading.focus({ preventScroll: true });
      section.scrollIntoView({ behavior: 'instant' });
      return heading;
    };

    const toggle = document.getElementById('caseToggle');
    toggle.innerHTML = data.caseOrder.map(id =>
      `<button type="button" class="case-opt" data-case="${escapeHtml(id)}">${escapeHtml(data.cases[id].shortLabel)}</button>`
    ).join('');
    const caseButtons = toggle.querySelectorAll('[data-case]');
    caseButtons.forEach(button => {
      button.onclick = () => selectCase(button.dataset.case);
    });
    const personalButton = document.getElementById('personalModeBtn');

    const collectBody = document.getElementById('collectBody');
    const auditBody = document.getElementById('auditBody');
    const sandboxBody = document.getElementById('sandboxBody');
    const sandboxFooter = document.getElementById('sandboxFooter');
    renderSandboxFooter(sandboxFooter, aiModal);
    let renderedMarketCase;
    let renderedCollectInputs;

    const renderSandbox = stageOptions => {
      const { activeCase, familyOverrides } = stageOptions;
      personalButton.textContent = personalMode ? '返回案例試算' : '自訂試算';
      if (!personalMode) {
        renderAdvisorSandboxStage(sandboxBody, stageOptions);
        return;
      }
      if (!personalDrafts.has(activeCase.id)) {
        personalDrafts.set(activeCase.id, createPersonalDraft(activeCase, familyOverrides));
      }
      if (!sandboxBody.querySelector('#personalEstateResult')) {
        renderPersonalSandboxStage(sandboxBody, personalDrafts.get(activeCase.id), { activeCase, drawer });
      }
    };

    const render = () => {
      const state = store.getState();
      const activeCase = data.cases[state.activeCaseId];
      const familyOverrides = store.getActiveFamilyOverrides();
      caseButtons.forEach(button => {
        const selected = button.dataset.case === state.activeCaseId;
        button.classList.toggle('active', selected);
        button.setAttribute('aria-pressed', String(selected));
      });
      const missingDocs = store.getActiveMissingDocs();
      const sandboxOptions = store.getActiveSandboxOptions();

      if (renderedMarketCase !== state.activeCaseId) {
        renderMarketBand({
          cardsEl: document.getElementById('caseCards'),
          chartEl: document.getElementById('wealthChartWrap'),
          wealthData: data.wealthData,
          cases: data.cases,
          caseOrder: data.caseOrder,
          activeCaseId: state.activeCaseId,
          onSelectCase: selectCase,
          onLaunchCase: id => {
            selectCase(id);
            window.location.hash = '#workflow';
            document.getElementById('workflow').scrollIntoView();
          }
        });
        renderedMarketCase = state.activeCaseId;
      }

      const collectInputs = JSON.stringify([state.activeCaseId, missingDocs, familyOverrides]);
      if (renderedCollectInputs !== collectInputs) {
        renderCollectStage(collectBody, { activeCase, missingDocs, familyOverrides, store, drawer, aiModal });
        renderedCollectInputs = collectInputs;
      }
      const stageOptions = { activeCase, missingDocs, familyOverrides, sandboxOptions, store, drawer, aiModal };
      renderAgentAuditStage(auditBody, { ...stageOptions, legalSources: data.legalSources });
      renderSandbox(stageOptions);
    };

    personalButton.onclick = () => {
      personalMode = !personalMode;
      render();
    };

    store.subscribe(render);

    document.getElementById('heroCaseA').onclick = () => {
      selectCase('case-a-taipei-retiree');
    };
    document.getElementById('heroCaseB').onclick = () => {
      selectCase('case-b-sme-owner');
    };

    renderGovernance();
    render();
    document.getElementById('workspaceLoading').hidden = true;
    document.getElementById('workflowStages').hidden = false;
    const initialHash = window.location.hash;
    let initialStageHeading;
    bindHashRouter(stage => {
      const heading = focusStage(stage);
      initialStageHeading ??= heading;
    });
    if (initialStageHeading) {
      const alignAfterFonts = () => document.fonts.ready.then(() => {
        requestAnimationFrame(() => {
          if (window.location.hash === initialHash && document.activeElement === initialStageHeading) {
            initialStageHeading.closest('section').scrollIntoView({ behavior: 'instant' });
          }
        });
      });
      if (document.readyState === 'complete') alignAfterFonts();
      else window.addEventListener('load', alignAfterFonts, { once: true });
    }
  } catch (err) {
    workspaceBody.innerHTML = `<div class="callout callout-danger" role="alert"><div>載入靜態資料失敗：${escapeHtml(err.message)}。請以 HTTP 伺服器（如 <code>python -m http.server 8000</code>）開啟 <code>/site/</code>，勿以 <code>file://</code> 直接開啟。</div></div>`;
  }
}

const contactDialog = document.getElementById('advisorContactDialog');
document.getElementById('advisorContactButton').onclick = () => contactDialog.showModal();

bootstrap();
