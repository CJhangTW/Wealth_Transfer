import { ICONS, escapeHtml } from '../ui/icons.js';
import {
  classifyFamily,
  HEALTH_OPTIONS,
  CAPACITY_OPTIONS,
  MARITAL_OPTIONS,
  TRIGGER_OPTIONS,
  ASSET_OPTIONS,
  ASSET_TYPE_OPTIONS
} from '../domain/family-segment.js';

const STORAGE_KEY = 'wealth-transfer-family-check-v1';

const AGE_OPTIONS = [
  { value: '60', label: '未滿 65 歲' },
  { value: '72', label: '65～79 歲' },
  { value: '82', label: '80～84 歲' },
  { value: '87', label: '85 歲以上' }
];

const FIELDS = {
  parentAge: AGE_OPTIONS,
  health: HEALTH_OPTIONS,
  capacity: CAPACITY_OPTIONS,
  marital: MARITAL_OPTIONS,
  trigger: TRIGGER_OPTIONS,
  assetBand: ASSET_OPTIONS,
  assetType: ASSET_TYPE_OPTIONS
};

const DEFAULTS = {
  parentAge: '72',
  health: 'chronic_stable',
  capacity: 'self',
  marital: 'both',
  trigger: 'none',
  assetBand: '500to3000',
  assetType: 'property'
};

function loadState(storage) {
  const state = { ...DEFAULTS };
  if (!storage) return state;
  try {
    const saved = JSON.parse(storage.getItem(STORAGE_KEY) || '{}');
    for (const [key, options] of Object.entries(FIELDS)) {
      if (options.some(o => o.value === saved[key])) state[key] = saved[key];
    }
  } catch {
    // ignore corrupted or blocked storage
  }
  return state;
}

function saveState(storage, state) {
  if (!storage) return;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // degrade to in-memory
  }
}

function selectHtml(key, label, value) {
  return `
    <label class="fc-field" for="fc-${key}">
      <span>${label}</span>
      <select id="fc-${key}" data-fc="${key}">
        ${FIELDS[key].map(o => `<option value="${o.value}" ${o.value === value ? 'selected' : ''}>${escapeHtml(o.label)}</option>`).join('')}
      </select>
    </label>`;
}

function resultHtml(r) {
  const tone = r.segmentId === 'B' || r.segmentId === 'excluded' ? 'danger' : r.segmentId === 'C' ? 'gold' : 'navy';
  const cta = r.track.caseId
    ? `<button class="btn btn-gold fc-cta" id="fcContinue">
         <span>用最接近你的案例繼續：${escapeHtml(r.track.caseLabel)}<small>直接看「為什麼是你家」的紅旗與法條依據</small></span>${ICONS.arrowRight}
       </button>`
    : `<button class="btn btn-navy fc-cta" id="fcContinue">
         <span>下一步：從文件盤點開始整理家庭清冊<small>記下每份文件放在哪裡、誰知道，家人臨時也找得到</small></span>${ICONS.arrowRight}
       </button>`;
  return `
    <div class="fc-result fc-${tone}">
      <div class="fc-result-head">
        <div>
          <div class="fc-kicker">你家的分群結果</div>
          <div class="fc-seg"><span class="fc-code">${escapeHtml(r.code)}</span>${escapeHtml(r.label)}</div>
        </div>
        <span class="badge ${tone === 'danger' ? 'badge-danger' : tone === 'gold' ? 'badge-gold' : 'badge-navy'}">${ICONS.clock}急迫度：${escapeHtml(r.urgency)}</span>
      </div>
      <div class="trigger-line">${ICONS.zap}<span><strong>觸發原因：</strong>${r.reasons.map(escapeHtml).join('；')}</span></div>
      <h4>建議下一步</h4>
      <ol class="fc-steps">${r.nextSteps.map(s => `<li>${escapeHtml(s)}</li>`).join('')}</ol>
      <p class="fc-track">${escapeHtml(r.track.text)}</p>
      ${cta}
      <p class="fc-note">以上為一般資訊提醒，依你勾選的條件由固定規則判斷，不構成個案法律或稅務意見。你的選擇只存在這台裝置的瀏覽器裡。</p>
    </div>`;
}

export function renderFamilyCheck(container, { storage = null, onContinue = () => {} } = {}) {
  if (!container) return;
  const state = loadState(storage);

  container.innerHTML = `
    <div class="fc-grid">
      <form class="panel fc-form" onsubmit="return false;" aria-label="家庭分群快篩">
        <h3>1 分鐘家庭快篩</h3>
        <p class="fc-sub">勾選父母目前的狀況，看看你家該多快開始整理，以及下一步該看哪裡。</p>
        ${selectHtml('parentAge', '父母年齡（較年長的一方）', state.parentAge)}
        ${selectHtml('health', '健康狀態', state.health)}
        ${selectHtml('capacity', '判斷能力', state.capacity)}
        ${selectHtml('marital', '婚姻狀態', state.marital)}
        ${selectHtml('trigger', '最近發生的事', state.trigger)}
        ${selectHtml('assetBand', '家庭資產大約', state.assetBand)}
        <div id="fcAssetTypeWrap">${selectHtml('assetType', '主要資產型態', state.assetType)}</div>
      </form>
      <div id="fcResult" aria-live="polite"></div>
    </div>`;

  const resultEl = container.querySelector('#fcResult');
  const typeWrap = container.querySelector('#fcAssetTypeWrap');
  const update = () => {
    typeWrap.hidden = state.assetBand !== 'over3000';
    const result = classifyFamily({ ...state, parentAge: Number(state.parentAge) });
    resultEl.innerHTML = resultHtml(result);
    const btn = resultEl.querySelector('#fcContinue');
    if (btn) btn.onclick = () => onContinue(result.track);
  };
  container.querySelectorAll('[data-fc]').forEach(el => {
    el.onchange = () => {
      state[el.dataset.fc] = el.value;
      saveState(storage, state);
      update();
    };
  });
  update();
}
