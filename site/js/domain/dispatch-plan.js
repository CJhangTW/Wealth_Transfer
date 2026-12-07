import { resolveFamilyContext } from './tax-engine.js';

export function buildDispatchChecklist(caseData, options = {}, familyOverrides = null, reservedResult = null) {
  const opts = options || {};
  const family = resolveFamilyContext(caseData, familyOverrides || opts.familyOverrides);
  const list = [];

  const needLawyer =
    Boolean(opts.enableAdvisorAllocation) ||
    opts.allocationMode === 'advisor' ||
    opts.allocationMode === 'custom' ||
    Boolean(reservedResult && reservedResult.violated) ||
    family.noChildrenWithSpouse;

  if (needLawyer) {
    let lawyerTask;
    if (reservedResult && reservedResult.violated) {
      lawyerTask = `【特留分侵害預警】調整分配比例並撰擬符合民法特留分之公證遺囑（目前有 ${reservedResult.violatedCount || 1} 位繼承人低於底線）`;
    } else if (family.noChildrenWithSpouse) {
      lawyerTask = '排查民法 §1138 第二、三順位（父母／兄弟姊妹）特留分並撰擬公證遺囑與安養信託';
    } else {
      lawyerTask =
        '撰擬符合民法特留分之公證遺囑' +
        (opts.enableClosedCompany ? '與家族股權信託契約' : '與不動產分割協議');
    }
    list.push({
      party: 'lawyer',
      partyLabel: '合作執業律師',
      priority: 'P0',
      task: lawyerTask,
      sourceIds: ['tw-civil-art1223', 'tw-trust-act']
    });
  }

  const hasDebt = (caseData.debts || []).length > 0;
  const hasGifting = (opts.annualGiftYears || 0) > 0;
  const useSpouseClaim = Boolean(opts.enableSpouseClaim && family.hasSpouse);
  if (useSpouseClaim || hasGifting || hasDebt) {
    const cpaParts = [];
    const cpaSources = [];
    if (hasDebt) {
      cpaParts.push('複核銀行未償債務餘額證明並辦理遺贈稅法 §17 扣除申報');
      cpaSources.push('tw-egta-art17');
    }
    if (useSpouseClaim) {
      cpaParts.push('複核婚前／繼承財產舉證並控管配偶剩餘財產差額一年給付期限');
      cpaSources.push('tw-civil-art1030-1', 'tw-egta-art17-1');
    }
    if (hasGifting) {
      cpaParts.push('追蹤每年 244 萬免稅贈與額度與申報紀錄');
      cpaSources.push('tw-egta-art22');
    }
    list.push({
      party: 'cpa',
      partyLabel: '合作執業會計師',
      priority: 'P0',
      task: cpaParts.join('；'),
      sourceIds: cpaSources
    });
  }

  if (opts.enableClosedCompany) {
    list.push({
      party: 'corporate_legal',
      partyLabel: '公司法務／會計師',
      priority: 'P1',
      task: '規劃閉鎖性公司章程修訂（限制股份自由外流、設計複數表決權特別股）',
      sourceIds: ['tw-company-closed']
    });
  }

  list.push({
    party: 'bank_scrivener',
    partyLabel: '地政士與信託銀行',
    priority: 'P1',
    task: '盤點土地建物謄本過戶規費，並開立預留稅源／家族安養信託專戶',
    sourceIds: ['tw-egta-art10', 'tw-trust-act']
  });

  return list;
}
