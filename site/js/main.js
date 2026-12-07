import { loadAppData } from './core/content-loader.js';
import { createStore, getSafeStorage } from './core/store.js';
import { bindHashRouter } from './core/router.js';
import { createCitationDrawer } from './ui/citation-drawer.js';
import { escapeHtml } from './ui/icons.js';
import { renderMarketBand } from './features/market-band.js';
import { renderCollectStage } from './features/collect.js';
import { renderAgentAuditStage } from './features/agent-audit.js';
import { renderAdvisorSandboxStage } from './features/advisor-sandbox.js';
import { renderFamilyCheck } from './features/family-check.js';
import { getFamilyState, saveFamily, resetFamily } from './core/family-state.js';
import { applyHeirPlan } from './domain/heir-plan.js';

async function bootstrap() {
  const workspaceBody = document.getElementById('workspaceBody');
  let storeRef = null;
  const scrollToId = id => document.getElementById(id).scrollIntoView({ behavior: 'smooth' });
  renderFamilyCheck(document.getElementById('familyCheck'), {
    storage: getSafeStorage(window),
    onContinue: track => {
      if (track.caseId && storeRef) {
        storeRef.setCase(track.caseId);
        storeRef.setStage('audit');
        storeRef.setAgentStep(2);
        document.querySelector('.workspace-toolbar').scrollIntoView({ behavior: 'smooth' });
      } else if (storeRef) {
        storeRef.setStage('collect');
        document.querySelector('.workspace-toolbar').scrollIntoView({ behavior: 'smooth' });
      } else {
        scrollToId('workflow');
      }
    }
  });
  try {
    const data = await loadAppData('./data');
    const store = createStore({
      storage: getSafeStorage(window),
      caseIds: data.caseOrder,
      defaultCaseId: data.caseOrder[0],
      defaultStage: 'collect'
    });
    storeRef = store;
    const drawer = createCitationDrawer(
      document.getElementById('overlay'),
      document.getElementById('drawerContent'),
      data.legalSources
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

      // 家庭成員（子女人數）會連動顧問沙盤的稅額與特留分
      const family = getFamilyState(activeCase);
      const { caseData: effectiveCase, changed: familyChanged } = applyHeirPlan(activeCase, family.children);

      if (state.stage === 'collect') {
        delete workspaceBody.dataset.sandboxCase;
        renderCollectStage(workspaceBody, { activeCase, missingDocs, store, drawer });
      } else if (state.stage === 'audit') {
        delete workspaceBody.dataset.sandboxCase;
        renderAgentAuditStage(workspaceBody, {
          activeCase,
          missingDocs,
          agentStep: state.agentStep,
          legalSources: data.legalSources,
          store,
          drawer
        });
      } else {
        renderAdvisorSandboxStage(workspaceBody, {
          activeCase: effectiveCase,
          missingDocs,
          sandboxOptions,
          store,
          drawer,
          family,
          familyChanged,
          onFamilyChange: () => {
            saveFamily();
            render();
          },
          onFamilyReset: () => {
            resetFamily(activeCase.id);
            render();
          }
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

    // 主線捷徑：個資遮罩實測盒、公式明細
    document.querySelectorAll('[data-goto]').forEach(a => {
      a.onclick = e => {
        e.preventDefault();
        const [stage, step] = a.dataset.goto.split(':');
        store.setStage(stage);
        if (stage === 'audit') store.setAgentStep(Number(step) || 0);
        requestAnimationFrame(() => {
          const target =
            (step === 'formula' && document.getElementById('formulaDetails')) || document.getElementById('workflow');
          if (target.tagName === 'DETAILS') target.open = true;
          target.scrollIntoView({ behavior: 'smooth', block: step === 'formula' ? 'center' : 'start' });
        });
      };
    });

    // 手機底部步驟列：依目前捲動位置與階段標示所在步驟
    const stepItems = [...document.querySelectorAll('.step-bar [data-step]')];
    const sectionOf = () => {
      const mid = window.innerHeight * 0.35;
      for (const id of ['roles', 'workflow', 'family']) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= mid) return id;
      }
      return 'top';
    };
    const updateStepBar = () => {
      const sec = sectionOf();
      const current = sec === 'workflow' ? store.getState().stage : sec === 'family' ? 'check' : '';
      stepItems.forEach(el => el.classList.toggle('active', el.dataset.step === current));
    };
    window.addEventListener('scroll', updateStepBar, { passive: true });
    store.subscribe(updateStepBar);

    render();
    updateStepBar();
  } catch (err) {
    workspaceBody.innerHTML = `<div class="callout callout-danger" role="alert"><div>載入靜態資料失敗：${escapeHtml(err.message)}。請以 HTTP 伺服器（如 <code>python -m http.server 8000</code>）開啟 <code>/site/</code>，勿以 <code>file://</code> 直接開啟。</div></div>`;
  }
}

bootstrap();
