import { loadAppData } from './core/content-loader.js';
import { createStore, getSafeStorage } from './core/store.js';
import { bindHashRouter } from './core/router.js';
import { createCitationDrawer } from './ui/citation-drawer.js';
import { createAiModal } from './ui/ai-modal.js';
import { escapeHtml } from './ui/icons.js';
import { renderMarketBand } from './features/market-band.js';
import { renderScenarioBar } from './features/scenario-bar.js';
import { renderGovernanceBand } from './features/governance-band.js';
import { renderCollectStage } from './features/collect.js';
import { renderAgentAuditStage } from './features/agent-audit.js';
import { renderAdvisorSandboxStage } from './features/advisor-sandbox.js';

async function bootstrap() {
  const workspaceBody = document.getElementById('workspaceBody');
  try {
    const data = await loadAppData('./data');
    const store = createStore({
      storage: getSafeStorage(window),
      caseIds: data.caseOrder,
      defaultCaseId: data.caseOrder[0],
      defaultStage: 'collect'
    });
    const drawer = createCitationDrawer(
      document.getElementById('overlay'),
      document.getElementById('drawerContent'),
      data.legalSources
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

    const renderToolbar = () => {
      const state = store.getState();
      const stages = [
        { id: 'collect', num: '1', label: '階段 1｜客戶文件盤點' },
        { id: 'audit', num: '2', label: '階段 2｜本機 AI 法稅稽核' },
        { id: 'sandbox', num: '3', label: '階段 3｜資深顧問沙盤' }
      ];
      const pills = document.getElementById('stagePills');
      pills.innerHTML = stages
        .map(
          s => `
        <button class="stage-pill ${s.id === state.stage ? 'active' : ''}" data-stage="${s.id}">
          <span class="num-dot">${s.num}</span>${s.label}
        </button>
      `
        )
        .join('');
      pills.querySelectorAll('button').forEach(b => {
        b.onclick = () => store.setStage(b.dataset.stage);
      });

      const toggle = document.getElementById('caseToggle');
      toggle.innerHTML = data.caseOrder
        .map(id => {
          const item = data.cases[id];
          return `<button class="case-opt ${id === state.activeCaseId ? 'active' : ''}" data-case="${id}">${item.shortLabel}</button>`;
        })
        .join('');
      toggle.querySelectorAll('button').forEach(b => {
        b.onclick = () => store.setCase(b.dataset.case);
      });
    };

    const render = () => {
      const state = store.getState();
      const activeCase = data.cases[state.activeCaseId];
      const missingDocs = store.getActiveMissingDocs();
      const sandboxOptions = store.getActiveSandboxOptions();
      const familyOverrides = store.getActiveFamilyOverrides();

      renderMarketBand({
        cardsEl: document.getElementById('caseCards'),
        chartEl: document.getElementById('wealthChartWrap'),
        wealthData: data.wealthData,
        cases: data.cases,
        caseOrder: data.caseOrder,
        activeCaseId: state.activeCaseId,
        onSelectCase: id => store.setCase(id),
        onLaunchCase: id => {
          store.setCase(id);
          store.setStage('collect');
          document.getElementById('workflow').scrollIntoView({ behavior: 'smooth' });
        }
      });

      renderToolbar();
      renderScenarioBar(document.getElementById('scenarioBar'), {
        activeCase,
        missingDocs,
        familyOverrides,
        sandboxOptions,
        store,
        drawer
      });

      if (state.stage === 'collect') {
        delete workspaceBody.dataset.sandboxCase;
        renderCollectStage(workspaceBody, { activeCase, missingDocs, familyOverrides, store, drawer, aiModal });
      } else if (state.stage === 'audit') {
        delete workspaceBody.dataset.sandboxCase;
        renderAgentAuditStage(workspaceBody, {
          activeCase,
          missingDocs,
          familyOverrides,
          sandboxOptions,
          agentStep: state.agentStep,
          legalSources: data.legalSources,
          store,
          drawer,
          aiModal
        });
      } else {
        renderAdvisorSandboxStage(workspaceBody, {
          activeCase,
          missingDocs,
          familyOverrides,
          sandboxOptions,
          store,
          drawer,
          aiModal
        });
      }
    };

    store.subscribe(render);
    bindHashRouter(store);

    document.getElementById('heroCaseA').onclick = () => {
      store.setCase('case-a-taipei-retiree');
      store.setStage('collect');
    };
    document.getElementById('heroCaseB').onclick = () => {
      store.setCase('case-b-sme-owner');
      store.setStage('collect');
    };
    document.querySelectorAll('[data-jump]').forEach(a => {
      a.onclick = () => store.setStage(a.dataset.jump);
    });

    renderGovernance();
    render();
  } catch (err) {
    workspaceBody.innerHTML = `<div class="callout callout-danger" role="alert"><div>載入靜態資料失敗：${escapeHtml(err.message)}。請以 HTTP 伺服器（如 <code>python -m http.server 8000</code>）開啟 <code>/site/</code>，勿以 <code>file://</code> 直接開啟。</div></div>`;
  }
}

bootstrap();
