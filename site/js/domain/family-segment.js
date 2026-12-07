// 家庭分群規則（取自「世代財策師」企劃書之分群規則，門檻為團隊自訂，將依訪談結果修正）
// 純確定性函數，零 DOM 依賴。判斷順序：排除 → C → B → A → 其他，符合即停止。

export const HEALTH_OPTIONS = Object.freeze([
  { value: 'healthy', label: '健康' },
  { value: 'chronic_stable', label: '慢性病穩定' },
  { value: 'hospitalized', label: '剛住院' },
  { value: 'mci', label: '輕度認知障礙' },
  { value: 'dementia', label: '中重度失智或失能' }
]);

export const CAPACITY_OPTIONS = Object.freeze([
  { value: 'self', label: '可自行決定' },
  { value: 'assisted', label: '需協助溝通' },
  { value: 'unable', label: '無法表達意願' }
]);

export const MARITAL_OPTIONS = Object.freeze([
  { value: 'both', label: '雙親健在' },
  { value: 'widowed', label: '一方過世' },
  { value: 'divorced', label: '離婚' },
  { value: 'remarried', label: '再婚' }
]);

export const TRIGGER_OPTIONS = Object.freeze([
  { value: 'none', label: '無' },
  { value: 'hospital', label: '住院' },
  { value: 'diagnosis', label: '確診重大疾病' },
  { value: 'retire', label: '退休' },
  { value: 'dispute', label: '詐騙或爭產事件' }
]);

export const ASSET_OPTIONS = Object.freeze([
  { value: 'under500', label: '500 萬以下' },
  { value: '500to3000', label: '500 萬～3,000 萬' },
  { value: 'over3000', label: '3,000 萬以上' }
]);

export const ASSET_TYPE_OPTIONS = Object.freeze([
  { value: 'property', label: '房產、存款與股票為主' },
  { value: 'company', label: '有家族公司股權' }
]);

const STABLE_HEALTH = new Set(['healthy', 'chronic_stable']);
const URGENT_TRIGGERS = new Set(['hospital', 'diagnosis']);

const labelOf = (list, value) => (list.find(o => o.value === value) || {}).label || '未填';

export const SEGMENTS = Object.freeze({
  excluded: {
    code: '排除',
    label: '需先走法院程序',
    urgency: '請先洽律師',
    nextSteps: [
      '父母已無法表達意願時，意定監護、信託等需本人辦理的安排已無法進行，通常需向法院聲請監護或輔助宣告',
      '建議先洽詢執業律師，確認程序與所需文件'
    ]
  },
  C: {
    code: 'C',
    label: '事後轉預防型',
    urgency: '中高',
    nextSteps: [
      '確認已過世一方的繼承與過戶是否辦妥，留意再轉繼承與配偶拋棄繼承的影響',
      '趁在世一方仍能自己決定，整理家庭清冊並設定指定聯絡人',
      '繼承了房子但現金不足時，提早評估繳稅資金來源'
    ]
  },
  B: {
    code: 'B',
    label: '急迫型',
    urgency: '高',
    nextSteps: [
      '優先處理需父母本人意識清楚時才能辦的事：意定監護、指定聯絡人、安養信託',
      '本週內盤點帳戶、保單、自動扣款與負債，並分享給每位兄弟姊妹',
      '請父母本人開通保險存摺，查出名下所有人身保險'
    ]
  },
  A: {
    code: 'A',
    label: '預防型',
    urgency: '中',
    nextSteps: [
      '趁父母健康，一起完成一份家庭清冊（帳戶、保單、房產、自動扣款、意願）',
      '設定指定聯絡人，並了解安養信託是否適合',
      '每年或家中發生大事時更新一次清冊'
    ]
  },
  other: {
    code: '其他',
    label: '一般提醒',
    urgency: '低',
    nextSteps: [
      '父母未滿 65 歲且無急迫事件，可先建立家庭清冊的基本架構',
      '了解保險存摺、指定聯絡人等工具，日後需要時再啟用'
    ]
  }
});

function assetTrack(assetBand, assetType) {
  if (assetBand === 'over3000') {
    const isCompany = assetType === 'company';
    return {
      id: 'advisor',
      caseId: isCompany ? 'case-b-sme-owner' : 'case-a-taipei-retiree',
      caseLabel: isCompany ? '案例 B｜中小企業主家庭' : '案例 A｜雙北退休家庭',
      text: `資產規模已接近或超過遺產稅起徵線，建議進入顧問三階段工作流做法稅試算。最接近你家的示範案例是「${isCompany ? '案例 B｜中小企業主家庭' : '案例 A｜雙北退休家庭'}」。`
    };
  }
  if (assetBand === '500to3000') {
    return {
      id: 'inventory',
      text: '以配偶＋2 名成年子女為例，115 年免稅額加基本扣除約 2,136 萬；這個規模的家庭重點多半在「資訊整理」，而不是節稅。'
    };
  }
  return {
    id: 'basic',
    text: '遺產稅負擔通常較低，重點是讓每位家人都知道東西放在哪裡、找誰處理。'
  };
}

export function classifyFamily(input = {}) {
  const age = Number(input.parentAge);
  const health = input.health || 'healthy';
  const capacity = input.capacity || 'self';
  const marital = input.marital || 'both';
  const trigger = input.trigger || 'none';
  const reasons = [];

  let segmentId;
  if (capacity === 'unable') {
    segmentId = 'excluded';
    reasons.push(`判斷能力＝${labelOf(CAPACITY_OPTIONS, capacity)}`);
  } else if (marital === 'widowed') {
    segmentId = 'C';
    reasons.push(`婚姻狀態＝${labelOf(MARITAL_OPTIONS, marital)}`);
  } else if (age >= 80 || !STABLE_HEALTH.has(health) || URGENT_TRIGGERS.has(trigger)) {
    segmentId = 'B';
    if (age >= 80) reasons.push(`父母年齡 ${age} 歲 ≥ 80 歲`);
    if (!STABLE_HEALTH.has(health)) reasons.push(`健康狀態＝${labelOf(HEALTH_OPTIONS, health)}`);
    if (URGENT_TRIGGERS.has(trigger)) reasons.push(`近期事件＝${labelOf(TRIGGER_OPTIONS, trigger)}`);
  } else if (age >= 65 && age <= 79) {
    segmentId = 'A';
    reasons.push(`父母年齡 ${age} 歲（65～79 歲）`, `健康狀態＝${labelOf(HEALTH_OPTIONS, health)}`);
  } else {
    segmentId = 'other';
    reasons.push(Number.isFinite(age) ? `父母年齡 ${age} 歲（未滿 65 歲）` : '未填寫父母年齡');
  }

  if (capacity === 'assisted' && segmentId !== 'excluded') {
    reasons.push('判斷能力＝需協助溝通（意定監護等安排宜儘早辦理）');
  }
  if (trigger === 'dispute') {
    reasons.push('近期事件＝詐騙或爭產事件（建議設定指定聯絡人並讓手足資訊對等）');
  }

  const seg = SEGMENTS[segmentId];
  return {
    segmentId,
    code: seg.code,
    label: seg.label,
    urgency: seg.urgency,
    reasons,
    nextSteps: [...seg.nextSteps],
    track: assetTrack(input.assetBand, input.assetType)
  };
}
