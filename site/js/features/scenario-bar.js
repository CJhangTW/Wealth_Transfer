import { ICONS, fmtWan } from '../ui/icons.js';
import { resolveFamilyContext, findDocumentByRole } from '../domain/tax-engine.js';

export function renderScenarioBar(
  container,
  { activeCase, missingDocs, familyOverrides, sandboxOptions, store, drawer }
) {
  if (!container || !activeCase) return;

  const family = resolveFamilyContext(activeCase, familyOverrides);
  const totalDocs = (activeCase.documents || []).length;
  const missingCount = (missingDocs || []).length;
  const submittedCount = totalDocs - missingCount;
  const householdDoc = findDocumentByRole(activeCase, 'household');
  const missingHouseholdDoc = Boolean(householdDoc && missingDocs.includes(householdDoc.id));

  const hasSandboxChanges = Boolean(
    sandboxOptions &&
      (sandboxOptions.enableSpouseClaim ||
        sandboxOptions.annualGiftYears > 0 ||
        sandboxOptions.restructurePolicy ||
        sandboxOptions.enableClosedCompany ||
        sandboxOptions.enableAdvisorAllocation ||
        sandboxOptions.allocationMode)
  );
  const isDirty = family.isModified || missingCount > 0 || hasSandboxChanges;

  const spouseOffDisabled = family.adultChildren === 0;
  const childDecDisabled = family.hasSpouse ? family.adultChildren <= 0 : family.adultChildren <= 1;
  const childIncDisabled = family.adultChildren >= 5;
  const spouseAssetDisabled = !family.hasSpouse || missingHouseholdDoc;

  container.innerHTML = `
    <div class="scenario-bar-inner">
      <div class="scenario-bar-head">
        <span class="scenario-bar-label">${ICONS.sliders || ICONS.shield}情境參數即時試算</span>
        <span class="scenario-bar-sub">全階段連動・不破壞原始案例基準</span>
      </div>

      <div class="scenario-controls">
        <div class="scenario-chip">
          <span class="chip-label">生存配偶</span>
          <div class="seg-group" role="group" aria-label="是否有生存配偶">
            <button type="button" class="seg-btn ${family.hasSpouse ? 'active' : ''}" id="paramSpouseYes" aria-pressed="${family.hasSpouse}">有配偶</button>
            <button type="button" class="seg-btn ${!family.hasSpouse ? 'active' : ''}" id="paramSpouseNo" aria-pressed="${!family.hasSpouse}" ${spouseOffDisabled ? 'disabled title="子女數為 0 時須保留生存配偶"' : ''}>無配偶</button>
          </div>
        </div>

        <div class="scenario-chip">
          <span class="chip-label">成年子女</span>
          <div class="stepper" role="group" aria-label="成年子女數量">
            <button type="button" class="step-btn" id="paramChildDec" aria-label="減少一名子女" ${childDecDisabled ? 'disabled' : ''}>−</button>
            <span class="step-val num" id="paramChildVal">${family.adultChildren} 人</span>
            <button type="button" class="step-btn" id="paramChildInc" aria-label="增加一名子女" ${childIncDisabled ? 'disabled' : ''}>＋</button>
          </div>
        </div>

        <div class="scenario-chip ${spouseAssetDisabled ? 'disabled' : ''}">
          <span class="chip-label">配偶婚後財產</span>
          <div class="stepper" role="group" aria-label="配偶婚後自有財產（萬元）">
            <button type="button" class="step-btn" id="paramSpouseAssetDec" aria-label="減少 100 萬" ${spouseAssetDisabled || family.spouseMaritalWan <= 0 ? 'disabled' : ''}>−</button>
            <span class="step-val num" id="paramSpouseAssetVal">${fmtWan(family.spouseMaritalWan)} 萬</span>
            <button type="button" class="step-btn" id="paramSpouseAssetInc" aria-label="增加 100 萬" ${spouseAssetDisabled || family.spouseMaritalWan >= 5000 ? 'disabled' : ''}>＋</button>
          </div>
        </div>

        <button type="button" class="scenario-doc-pill ${missingCount > 0 ? 'missing' : ''}" id="paramDocsBtn" title="前往階段 1 調整文件繳交狀態">
          ${missingCount > 0 ? ICONS.alert : ICONS.check}
          <span class="num">已交文件 ${submittedCount} / ${totalDocs}</span>
          ${missingHouseholdDoc ? '<span class="pill-note">缺戶籍</span>' : ''}
        </button>

        <button type="button" class="btn ${isDirty ? 'btn-gold' : 'btn-outline'} btn-sm scenario-reset-btn" id="paramResetAllBtn" ${!isDirty ? 'disabled' : ''}>
          ${isDirty ? '還原案例預設' : '案例基準中'}
        </button>
      </div>
    </div>

    ${family.noChildrenWithSpouse ? `
      <div class="scenario-notice" role="note">
        ${ICONS.alert}
        <div>
          <strong>民法 §1138 繼承順位提醒：</strong>目前為「有配偶、0 名子女」情境。若尚有父母（第二順位）或兄弟姊妹（第三順位）健在，配偶須依法共同繼承而非單獨取得全部遺產；本試算暫以配偶單獨繼承（特留分 50%）呈現，建議預立遺囑排查二、三順位特留分。
          <button type="button" class="law-link" data-law="tw-civil-art1144" style="margin:0 0 0 6px;min-height:28px;padding:2px 8px;">${ICONS.book}民法 §1144</button>
        </div>
      </div>
    ` : ''}
  `;

  const spouseYes = container.querySelector('#paramSpouseYes');
  const spouseNo = container.querySelector('#paramSpouseNo');
  if (spouseYes) spouseYes.onclick = () => store.setFamilyParam('hasSpouse', true, activeCase);
  if (spouseNo) spouseNo.onclick = () => store.setFamilyParam('hasSpouse', false, activeCase);

  const childDec = container.querySelector('#paramChildDec');
  const childInc = container.querySelector('#paramChildInc');
  if (childDec) childDec.onclick = () => store.setFamilyParam('adultChildren', family.adultChildren - 1, activeCase);
  if (childInc) childInc.onclick = () => store.setFamilyParam('adultChildren', family.adultChildren + 1, activeCase);

  const assetDec = container.querySelector('#paramSpouseAssetDec');
  const assetInc = container.querySelector('#paramSpouseAssetInc');
  if (assetDec) {
    assetDec.onclick = () => store.setFamilyParam('spouseMaritalWan', family.spouseMaritalWan - 100, activeCase);
  }
  if (assetInc) {
    assetInc.onclick = () => store.setFamilyParam('spouseMaritalWan', family.spouseMaritalWan + 100, activeCase);
  }

  const docsBtn = container.querySelector('#paramDocsBtn');
  if (docsBtn) docsBtn.onclick = () => store.setStage('collect');

  const resetBtn = container.querySelector('#paramResetAllBtn');
  if (resetBtn) resetBtn.onclick = () => store.resetCaseToDefault();

  container.querySelectorAll('[data-law]').forEach(btn => {
    btn.onclick = () => drawer.openLaw(btn.dataset.law);
  });
}
