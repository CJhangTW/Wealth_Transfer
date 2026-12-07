import { ICONS, escapeHtml } from '../ui/icons.js';
import { MAX_CHILDREN, defaultPerms, activeParents, addLog } from '../core/family-state.js';

// 家庭成員設定面板：放在顧問沙盤上方，子女人數會連動稅額扣除與特留分。
export function memberPanelHtml(st, { changed = false } = {}) {
  return `
    <div class="panel fs-members fm-panel" id="familyMembersPanel">
      <div class="fm-head">
        <h3>${ICONS.users}家庭成員設定</h3>
        ${changed ? '<span class="badge badge-gold">已調整，稅額與特留分依新家庭重算</span>' : '<span class="badge badge-navy">目前為案例原始家庭</span>'}
      </div>
      <div class="fm-grid">
        <div class="fs-member-row">
          <span>子女（${st.children.length} 位）</span>
          <div class="fs-child-list">
            ${st.children
              .map(
                c => `
              <div class="fs-child">
                <input type="text" maxlength="12" value="${escapeHtml(c.label)}" data-rename-child="${c.id}" aria-label="子女稱呼" />
                <label class="fm-ro" title="依民法只給法定最低份額（特留分）">
                  <input type="checkbox" data-reserved-only="${c.id}" ${c.reservedOnly ? 'checked' : ''} />只留特留分
                </label>
                <button class="fs-icon-btn" data-remove-child="${c.id}" ${st.children.length <= 1 ? 'disabled' : ''} aria-label="移除${escapeHtml(c.label)}">${ICONS.x}</button>
              </div>`
              )
              .join('')}
            <button class="btn btn-outline btn-sm" id="fmAddChild" ${st.children.length >= MAX_CHILDREN ? 'disabled' : ''}>＋ 新增子女</button>
          </div>
        </div>
      </div>
      <p class="fs-hint">子女人數會連動「成年子女扣除額」（每人 56 萬）與每位繼承人的特留分底線；新增的子女在父母原本的分配中分得 0 萬。配偶扣除額仍依案例計算。</p>
      ${st.children.some(c => c.reservedOnly) ? `<p class="fs-hint fm-note">勾選「只留特留分」的子女，原始意願與顧問方案都固定在法定底線，其餘份額依比例分給其他繼承人。特留分是法律保障的最低份額，遺囑無法排除；若子女對父母有重大虐待或侮辱，另可依民法第 1145 條由父母表示其不得繼承，須由律師評估舉證。</p>` : ''}
      ${changed ? '<p class="fs-hint fm-note">提醒：階段 2 的紅旗與顧問覆核文字仍是原案例內容。</p>' : ''}
      <button class="btn btn-outline btn-sm" id="fmReset">還原案例原始家庭</button>
    </div>`;
}

export function bindMemberPanel(container, st, { onChange, onReset }) {
  const addBtn = container.querySelector('#fmAddChild');
  if (addBtn) {
    addBtn.onclick = () => {
      if (st.children.length >= MAX_CHILDREN) return;
      const id = `child-${st.nextChildNo}`;
      const label = `子女 ${st.nextChildNo}`;
      st.nextChildNo += 1;
      st.children.push({ id, label, inCase: false });
      st.perms[id] = defaultPerms();
      addLog(st, `新增子女「${label}」，套用預設分享範圍`);
      onChange();
    };
  }
  container.querySelectorAll('[data-remove-child]').forEach(b => {
    b.onclick = () => {
      if (st.children.length <= 1) return;
      const child = st.children.find(c => c.id === b.dataset.removeChild);
      st.children = st.children.filter(c => c.id !== b.dataset.removeChild);
      delete st.perms[b.dataset.removeChild];
      delete st.answers[b.dataset.removeChild];
      if (st.viewer === b.dataset.removeChild) st.viewer = `parent:${activeParents(st)[0]}`;
      addLog(st, `移除子女「${child ? child.label : ''}」`);
      onChange();
    };
  });
  container.querySelectorAll('[data-rename-child]').forEach(el => {
    el.onchange = () => {
      const child = st.children.find(c => c.id === el.dataset.renameChild);
      const next = el.value.trim();
      if (!child || !next || next === child.label) {
        el.value = child ? child.label : '';
        return;
      }
      addLog(st, `將「${child.label}」改稱為「${next}」`);
      child.label = next;
      onChange();
    };
  });
  container.querySelectorAll('[data-reserved-only]').forEach(el => {
    el.onchange = () => {
      const child = st.children.find(c => c.id === el.dataset.reservedOnly);
      if (!child) return;
      child.reservedOnly = el.checked;
      addLog(st, `${el.checked ? '設定' : '取消'}「${child.label}」只留特留分`);
      onChange();
    };
  });
  const resetBtn = container.querySelector('#fmReset');
  if (resetBtn) resetBtn.onclick = onReset;
}
