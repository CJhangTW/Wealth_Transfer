import { round2 } from './tax-rules-2026.js';

// 依使用者調整後的子女名單，重建繼承人分配（純確定性函數，零 DOM 依賴）。
// 規則：
// 1. 子女名單與案例原始子女完全相同 → 沿用案例的原始意願與顧問方案（只換稱呼）。
// 2. 有新增或移除子女時：
//    - 原始意願：新增的子女分得 0 萬（父母原本的分配沒有考慮到他）；
//      被移除子女原本的份額，依其他繼承人原始份額的比例分給他們。
//    - 顧問方案：從原始意願出發，把低於特留分底線的人補到底線，
//      差額由高於底線者依其超出部分的比例分攤（總額不變）。
// 3. 成年子女扣除額人數＝子女人數（假設子女皆已成年）。
// 4. 勾選「只留特留分」的子女：原始意願與顧問方案都固定為特留分底線，
//    多出（或不足）的金額依其他繼承人份額比例分配（總額不變）。

function marketNetOf(caseData) {
  const debt = (caseData.debts || []).reduce((s, d) => s + (Number(d.amountWan) || 0), 0);
  return Math.max(0, (Number(caseData.marketTotalWan) || 0) - debt);
}

function fixRounding(list, key, target) {
  const sum = round2(list.reduce((s, h) => s + h[key], 0));
  const diff = round2(target - sum);
  if (diff !== 0 && list.length > 0) {
    const largest = list.reduce((a, b) => (b[key] > a[key] ? b : a));
    largest[key] = round2(largest[key] + diff);
  }
}

export function topUpToReservedShare(amounts, floorWan) {
  const out = amounts.map(a => ({ ...a }));
  const deficit = out.reduce((s, h) => s + Math.max(0, floorWan - h.amount), 0);
  if (deficit <= 0) return out.map(h => ({ ...h, amount: round2(h.amount) }));
  const excessTotal = out.reduce((s, h) => s + Math.max(0, h.amount - floorWan), 0);
  if (excessTotal < deficit) return out.map(h => ({ ...h, amount: round2(h.amount) }));
  return out.map(h => {
    if (h.amount < floorWan) return { ...h, amount: round2(floorWan) };
    const excess = h.amount - floorWan;
    return { ...h, amount: round2(h.amount - (deficit * excess) / excessTotal) };
  });
}

// 把指定的人固定在底線，差額依其餘人份額比例分攤
export function pinToFloor(heirs, key, pinnedIds, floorWan) {
  const pinned = new Set(pinnedIds);
  const others = heirs.filter(h => !pinned.has(h.id));
  if (pinned.size === 0 || others.length === 0) return heirs;
  const total = round2(heirs.reduce((s, h) => s + h[key], 0));
  const freed = heirs.filter(h => pinned.has(h.id)).reduce((s, h) => s + (h[key] - floorWan), 0);
  const othersTotal = others.reduce((s, h) => s + h[key], 0);
  const out = heirs.map(h => {
    if (pinned.has(h.id)) return { ...h, [key]: round2(floorWan) };
    const share = othersTotal > 0 ? h[key] / othersTotal : 1 / others.length;
    return { ...h, [key]: round2(Math.max(0, h[key] + freed * share)) };
  });
  const free = out.filter(h => !pinned.has(h.id));
  const diff = round2(total - out.reduce((s, h) => s + h[key], 0));
  if (diff !== 0 && free.length > 0) {
    const largest = free.reduce((a, b) => (b[key] > a[key] ? b : a));
    largest[key] = round2(largest[key] + diff);
  }
  return out;
}

export function buildHeirPlan(caseData, children) {
  const base = buildBasePlan(caseData, children);
  const list = Array.isArray(children) ? children : [];
  const pinnedIds = list.filter(c => c.reservedOnly).map(c => c.id).filter(id => base.heirs.some(h => h.id === id));
  if (pinnedIds.length === 0) return base;
  const floorWan = marketNetOf(caseData) / Math.max(1, base.heirs.length) / 2;
  let heirs = pinToFloor(base.heirs, 'initialWan', pinnedIds, floorWan);
  heirs = pinToFloor(heirs, 'advisorWan', pinnedIds, floorWan);
  // 顧問方案仍須確保其他人不低於底線
  const topped = topUpToReservedShare(
    heirs.map(h => ({ id: h.id, amount: h.advisorWan })),
    floorWan
  );
  heirs = heirs.map((h, i) => ({ ...h, advisorWan: topped[i].amount, reservedOnly: pinnedIds.includes(h.id) }));
  return { ...base, changed: true, heirs };
}

function buildBasePlan(caseData, children) {
  const caseHeirs = caseData.heirs || [];
  const spouse = caseHeirs.find(h => h.id === 'spouse');
  const caseChildren = caseHeirs.filter(h => h.id !== 'spouse');
  const list = Array.isArray(children) && children.length > 0 ? children : caseChildren.map(h => ({ id: h.id, label: h.label }));

  const caseIds = caseChildren.map(h => h.id).join('|');
  const listIds = list.map(c => c.id).join('|');
  const unchanged = caseIds === listIds;

  if (unchanged) {
    return {
      changed: false,
      adultChildren: list.length,
      heirs: caseHeirs.map(h => {
        const c = list.find(x => x.id === h.id);
        return { ...h, label: c ? c.label : h.label };
      })
    };
  }

  const marketNetWan = marketNetOf(caseData);
  const byId = new Map(caseHeirs.map(h => [h.id, h]));
  const remaining = [
    ...(spouse ? [{ id: spouse.id, label: spouse.label, base: Number(spouse.initialWan) || 0 }] : []),
    ...list.map(c => ({ id: c.id, label: c.label, base: byId.has(c.id) ? Number(byId.get(c.id).initialWan) || 0 : 0 }))
  ];

  const keptIds = new Set(remaining.map(h => h.id));
  const removedWan = caseHeirs.filter(h => !keptIds.has(h.id)).reduce((s, h) => s + (Number(h.initialWan) || 0), 0);
  const baseTotal = remaining.reduce((s, h) => s + h.base, 0);

  const initial = remaining.map(h => ({
    id: h.id,
    label: h.label,
    amount: baseTotal > 0 ? h.base + (removedWan * h.base) / baseTotal : 0
  }));
  initial.forEach(h => (h.amount = round2(h.amount)));
  fixRounding(initial, 'amount', round2(initial.reduce((s, h) => s + h.amount, 0)));

  const floorWan = (marketNetWan / Math.max(1, initial.length)) / 2;
  const advisor = topUpToReservedShare(initial, floorWan);
  const initialTotal = round2(initial.reduce((s, h) => s + h.amount, 0));
  fixRounding(advisor, 'amount', initialTotal);

  return {
    changed: true,
    adultChildren: list.length,
    heirs: initial.map((h, i) => ({ id: h.id, label: h.label, initialWan: h.amount, advisorWan: advisor[i].amount }))
  };
}

export function applyHeirPlan(caseData, children) {
  const plan = buildHeirPlan(caseData, children);
  return { caseData: { ...caseData, adultChildren: plan.adultChildren, heirs: plan.heirs }, changed: plan.changed };
}
