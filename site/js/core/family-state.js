// 家庭成員與分享設定的共用狀態（顧問沙盤與手足共享共用同一份）。
// 只存在使用者瀏覽器的 localStorage，不上傳任何資料；讀寫失敗時退回記憶體。

const STORAGE_KEY = 'wealth-transfer-family-share-v1';

export const MAX_CHILDREN = 6;
export const PARENT_MODES = [
  { value: 'both', label: '雙親健在', parents: ['father', 'mother'] },
  { value: 'father', label: '僅父親', parents: ['father'] },
  { value: 'mother', label: '僅母親', parents: ['mother'] }
];
export const PARENT_LABEL = { father: '父親', mother: '母親' };

export const defaultPerms = () => ({ docs: true, assets: true, tax: true, allocation: false, flags: true });
const shortLabel = label => String(label).replace(/（.*?）/g, '').trim() || String(label);

function getStorage() {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

function isValidCaseState(s) {
  return Boolean(
    s &&
      typeof s === 'object' &&
      typeof s.parentMode === 'string' &&
      Array.isArray(s.children) &&
      s.children.length > 0 &&
      s.children.every(c => c && typeof c.id === 'string' && typeof c.label === 'string') &&
      s.perms &&
      typeof s.perms === 'object' &&
      s.children.every(c => s.perms[c.id] && typeof s.perms[c.id] === 'object') &&
      Array.isArray(s.log) &&
      typeof s.viewer === 'string'
  );
}

function loadSaved() {
  const storage = getStorage();
  if (!storage) return {};
  try {
    const raw = JSON.parse(storage.getItem(STORAGE_KEY) || '{}');
    const out = {};
    for (const [caseId, s] of Object.entries(raw || {})) {
      if (isValidCaseState(s)) {
        out[caseId] = { answers: {}, nextChildNo: s.children.length + 1, ...s, log: s.log.slice(-50) };
      }
    }
    return out;
  } catch {
    return {};
  }
}

const stateByCase = loadSaved();

export function saveFamily() {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(stateByCase));
  } catch {
    // degrade to in-memory
  }
}

export function nowLabel() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

// caseData 必須是案例原始資料（未套用家庭調整），用來建立預設子女名單
export function getFamilyState(caseData) {
  if (!stateByCase[caseData.id]) {
    const children = (caseData.heirs || [])
      .filter(h => h.id !== 'spouse')
      .map(h => ({ id: h.id, label: shortLabel(h.label), inCase: true }));
    const perms = {};
    for (const c of children) perms[c.id] = defaultPerms();
    stateByCase[caseData.id] = {
      parentMode: 'both',
      children,
      nextChildNo: children.length + 1,
      viewer: 'parent:father',
      perms,
      answers: {},
      log: [{ time: nowLabel(), text: '父母建立家庭清冊，預設「分配方案與特留分」暫不開放給子女' }]
    };
  }
  return stateByCase[caseData.id];
}

export function resetFamily(caseId) {
  delete stateByCase[caseId];
  saveFamily();
}

export function activeParents(st) {
  return (PARENT_MODES.find(m => m.value === st.parentMode) || PARENT_MODES[0]).parents;
}

export function currentActor(st) {
  return st.viewer.startsWith('parent:') ? PARENT_LABEL[st.viewer.slice(7)] || '父母' : '父母';
}

export function addLog(st, text) {
  st.log.push({ time: nowLabel(), text: `${currentActor(st)}${text}` });
  if (st.log.length > 50) st.log = st.log.slice(-50);
}
