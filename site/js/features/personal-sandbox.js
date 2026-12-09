import { calculatePersonalEstateScenario, getPersonalEstateSeed } from '../domain/personal-estate.js';
import { calculateEstateScenario } from '../domain/tax-engine.js';
import { escapeHtml, fmtWan, ICONS } from '../ui/icons.js';

export function createPersonalDraft(caseData, familyOverrides) {
  const baseline = calculateEstateScenario(caseData, {}, [], familyOverrides);
  const input = getPersonalEstateSeed(caseData, baseline);
  const values = Object.fromEntries(Object.entries(input).map(([name, value]) =>
    [name, value === null ? '' : String(value)]));
  values.hasSpouse = input.hasSpouse ? 'yes' : 'no';
  return {
    values,
    sourceLabel: caseData.shortLabel,
    giftYears: 0,
    policy: false,
    spouseClaim: false,
    spouseNeedsReview: false
  };
}

function amountField(name, label, step = '0.01') {
  return `<div>
    <label for="personal-${name}">${label}</label>
    <input id="personal-${name}" data-personal-value="${name}" class="num"
           type="number" inputmode="${step === '1' ? 'numeric' : 'decimal'}" min="0" step="${step}"
           aria-describedby="personal-${name}-error">
    <p id="personal-${name}-error" class="control-help sandbox-custom-error" hidden>${step === '1' ? '請輸入非負整數。' : '請輸入非負金額，最多兩位小數。'}</p>
  </div>`;
}

function renderPersonalBase(sourceLabel) {
  return `<div class="sandbox-custom-tax" id="personalEstateInputs">
    <h3 class="sandbox-tax-title">我的資料</h3>
    <p class="control-help">已帶入 ${escapeHtml(sourceLabel)} 套用策略前的完整案例資料，可直接修改。資料只用於這次頁面試算。</p>
    <div class="personal-fields">
      ${amountField('grossWan', '遺產計稅總額（萬元）')}
      ${amountField('cashWan', '可用現金（萬元）')}
      ${amountField('debtWan', '可扣除債務（萬元，可留空）')}
      <div>
        <label for="personal-hasSpouse">是否有生存配偶</label>
        <select id="personal-hasSpouse" data-personal-value="hasSpouse">
          <option value="">請選擇</option>
          <option value="yes">有</option>
          <option value="no">沒有</option>
        </select>
      </div>
      ${amountField('adultChildren', '成年子女人數', '1')}
    </div>
  </div>`;
}

function renderPersonalStrategyFields(strategy) {
  const fields = {
    spouse: `
      ${amountField('decedentMaritalNetWan', '被繼承人的婚後財產淨額（萬元）')}
      ${amountField('spouseMaritalNetWan', '生存配偶的婚後財產淨額（萬元）')}
      <p class="control-help">請填已扣相關債務，且已反映這次贈與與保單調整的金額。</p>
      <button type="button" class="btn btn-outline btn-sm" id="confirmPersonalSpouse" hidden>確認婚後財產淨額</button>`,
    gift: `${amountField('giftableWan', '可用於分年贈與的資產（金額，萬元）')}
      <p class="control-help" id="personalGiftCap" aria-live="polite" hidden>已達可贈與資產上限，增加年數不會再增加移轉金額。</p>`,
    policy: `
      ${amountField('removedInsuranceWan', '預計自計稅總額移出的金額（萬元）')}
      ${amountField('newInsuranceCashWan', '預計新增的可用現金（萬元）')}`
  };
  return `<div class="sandbox-custom-tax personal-strategy-fields" data-personal-strategy="${strategy}" hidden>
    ${fields[strategy]}
    <p class="control-help sandbox-custom-error" data-personal-pending="${strategy}" aria-live="polite" hidden></p>
  </div>`;
}

function renderPersonalResult() {
  return `<div class="panel personal-result" id="personalEstateResult">
    <h3 class="sandbox-tax-title">我的試算</h3>
    <p class="control-help" id="personalBasePending" aria-live="polite"></p>
    <div class="kpi-pair" aria-live="polite">
      <div class="kpi-box">
        <div>預估遺產稅</div>
        <strong class="val num" id="personalTax"></strong>
      </div>
      <div class="kpi-box">
        <div>繳稅現金缺口</div>
        <strong class="val num" id="personalCashGap"></strong>
      </div>
    </div>
    <dl class="sandbox-custom-breakdown">
      <div><dt>調整後的計稅總額</dt><dd id="personalGross" class="num"></dd></div>
      <div><dt>免稅額與扣除額</dt><dd id="personalDeductions" class="num"></dd></div>
      <div><dt>課稅遺產淨額</dt><dd id="personalNet" class="num"></dd></div>
      <div><dt>適用級距</dt><dd id="personalRate"></dd></div>
      <div><dt>本次可用現金</dt><dd id="personalCash" class="num"></dd></div>
      <div data-personal-effect="gift" hidden><dt>分年贈與移轉</dt><dd id="personalGiftEffect" class="num"></dd></div>
      <div data-personal-effect="policy" hidden><dt>保單調整</dt><dd id="personalPolicyEffect" class="num"></dd></div>
      <div data-personal-effect="spouse" hidden><dt>配偶差額扣除</dt><dd id="personalSpouseEffect" class="num"></dd></div>
    </dl>
    <p class="control-help" id="personalFormula"></p>
  </div>`;
}

export function renderPersonalSandboxStage(container, state, { activeCase, drawer }) {
  const caseFormula = container.querySelector('#formulaDetails');
  if (caseFormula) container.dataset.caseFormulaOpen = String(caseFormula.open);
  delete container.dataset.sandboxCase;
  container.innerHTML = `
    ${renderPersonalBase(state.sourceLabel)}
    <div class="sandbox-grid">
      <div class="panel">
        <div class="workflow-stage-actions" style="margin:0 0 16px;align-items:center;">
          <h3 class="sandbox-tax-title" style="margin:0;">顧問規劃策略調整</h3>
          <button type="button" class="btn btn-outline btn-sm" id="resetOptBtn">重設個人策略</button>
        </div>
        <div class="control-row">
          <div class="control-top">
            <label for="optSpouse">1. 啟動「配偶剩餘財產差額分配請求權」</label>
            <input type="checkbox" id="optSpouse">
          </div>
          <p class="control-help">依你輸入的婚後財產淨額估算。</p>
          ${renderPersonalStrategyFields('spouse')}
          <button type="button" class="law-link" data-law="tw-civil-art1030-1">${ICONS.book}民法 §1030-1</button>
          <button type="button" class="law-link" data-law="tw-egta-art17-1">${ICONS.book}遺贈稅法 §17-1</button>
        </div>
        <div class="control-row">
          <div class="control-top">
            <label for="optGift">2. 提早分年免稅贈與（每年 244 萬）</label>
            <span class="num" id="optGiftLabel" style="color:var(--gold-ink);"></span>
          </div>
          <input type="range" id="optGift" min="0" max="10" step="1">
          <p class="control-help">依可贈與資產金額及年數估算移轉金額。</p>
          ${renderPersonalStrategyFields('gift')}
          <button type="button" class="law-link" data-law="tw-egta-art22">${ICONS.book}遺贈稅法 §22</button>
        </div>
        <div class="control-row">
          <div class="control-top">
            <label for="optPolicy">3. 保單規劃</label>
            <input type="checkbox" id="optPolicy">
          </div>
          <p class="control-help">用你填入的情境金額估算稅額和可用現金。</p>
          ${renderPersonalStrategyFields('policy')}
          <button type="button" class="law-link" data-law="tw-mof-substance-tax">${ICONS.book}保單實質課稅態樣</button>
        </div>
      </div>
      <div id="sandboxResultsCol">
        ${renderPersonalResult()}
        <div class="callout callout-gold" style="margin-bottom:0;">
          ${ICONS.shield}
          <div><strong>法律與 AI 邊界聲明：</strong>${escapeHtml(activeCase.disclaimer)}</div>
        </div>
      </div>
    </div>`;
  container.querySelectorAll('[data-law]').forEach(button => {
    button.onclick = () => drawer.openLaw(button.dataset.law);
  });
  bindPersonalSandbox(container, state);
}

const formatAmount = value => value === null ? '待填' : `${fmtWan(value)} 萬`;

function bindPersonalSandbox(container, state) {
  const fields = container.querySelectorAll('[data-personal-value]');
  const spouse = container.querySelector('#optSpouse');
  const gift = container.querySelector('#optGift');
  const policy = container.querySelector('#optPolicy');
  const confirmation = container.querySelector('#confirmPersonalSpouse');

  const refresh = () => {
    const input = {};
    fields.forEach(field => {
      const name = field.dataset.personalValue;
      if (name === 'hasSpouse') {
        input[name] = field.value === '' ? null : field.value === 'yes';
        return;
      }
      const valid = field.validity.valid && (field.value === '' ||
        Number.isSafeInteger(Math.round(field.valueAsNumber * 100)));
      input[name] = !valid ? NaN : field.value === '' ? null : field.valueAsNumber;
      field.setAttribute('aria-invalid', String(!valid));
      container.querySelector(`#personal-${name}-error`).hidden = valid;
    });
    spouse.checked = state.spouseClaim && input.hasSpouse !== false;
    spouse.disabled = input.hasSpouse === false;
    gift.value = state.giftYears;
    policy.checked = state.policy;
    const result = calculatePersonalEstateScenario(input, state);
    const active = { spouse: spouse.checked, gift: state.giftYears > 0, policy: state.policy };
    for (const name of ['spouse', 'gift', 'policy']) {
      const panel = container.querySelector(`[data-personal-strategy="${name}"]`);
      const notice = panel.querySelector('[data-personal-pending]');
      panel.hidden = !active[name];
      notice.hidden = result.pending[name].length === 0;
      notice.textContent = notice.hidden ? '' : `尚未套用：${result.pending[name].join('、')}。`;
      container.querySelector(`[data-personal-effect="${name}"]`).hidden = !active[name];
    }
    container.querySelector('#personalGiftCap').hidden = !result.giftLimitReached;
    confirmation.hidden = !result.pending.spouse.includes('重新確認婚後財產淨額');
    container.querySelector('#optGiftLabel').textContent =
      `${state.giftYears} 年（移轉 ${fmtWan(result.giftWan)} 萬）`;
    const output = {
      personalTax: formatAmount(result.taxWan),
      personalCashGap: formatAmount(result.cashGapWan),
      personalGross: formatAmount(result.taxableGrossWan),
      personalDeductions: formatAmount(result.deductionsWan),
      personalNet: formatAmount(result.netTaxableWan),
      personalRate: result.rateLabel ?? '待填',
      personalCash: formatAmount(result.availableCashWan),
      personalGiftEffect: result.pending.gift.length ? '待補資料' : formatAmount(result.giftWan),
      personalPolicyEffect: result.pending.policy.length ? '待補資料' :
        `移出計稅總額 ${formatAmount(result.insuranceWan)}，新增現金 ${formatAmount(result.insuranceCashWan)}`,
      personalSpouseEffect: result.pending.spouse.length ? '待補資料或確認' : formatAmount(result.spouseClaimWan),
      personalFormula: result.bracketText ?? '',
      personalBasePending: result.pending.base.length ? `請補填：${result.pending.base.join('、')}。` : ''
    };
    for (const [id, value] of Object.entries(output)) {
      const element = container.querySelector(`#${id}`);
      if (element.textContent !== value) element.textContent = value;
    }
  };

  const requestReview = () => {
    if (state.spouseClaim) state.spouseNeedsReview = true;
  };
  fields.forEach(field => {
    const name = field.dataset.personalValue;
    field.value = state.values[name] ?? '';
    field.oninput = () => {
      state.values[name] = field.value;
      if (name === 'hasSpouse' && field.value === 'no') {
        state.spouseClaim = false;
        state.spouseNeedsReview = false;
      }
      if (['giftableWan', 'removedInsuranceWan', 'newInsuranceCashWan'].includes(name) ||
          ((state.giftYears > 0 || state.policy) &&
          ['grossWan', 'decedentMaritalNetWan', 'spouseMaritalNetWan'].includes(name))) {
        requestReview();
      }
      refresh();
    };
  });

  spouse.onchange = () => {
    state.spouseClaim = spouse.checked;
    state.spouseNeedsReview = spouse.checked && (state.giftYears > 0 || state.policy);
    refresh();
  };
  gift.oninput = () => {
    state.giftYears = Number(gift.value);
    requestReview();
    refresh();
  };
  policy.onchange = () => {
    state.policy = policy.checked;
    requestReview();
    refresh();
  };
  confirmation.onclick = () => {
    state.spouseNeedsReview = false;
    refresh();
    spouse.focus({ preventScroll: true });
  };
  container.querySelector('#resetOptBtn').onclick = () => {
    Object.assign(state, { giftYears: 0, policy: false, spouseClaim: false, spouseNeedsReview: false });
    refresh();
  };
  refresh();
}
