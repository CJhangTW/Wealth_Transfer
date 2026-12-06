export function buildDispatchChecklist(caseData, options = {}) {
  const opts = options || {};
  const list = [];

  if (opts.enableAdvisorAllocation) {
    list.push({
      party: 'lawyer',
      partyLabel: '合作執業律師',
      priority: 'P0',
      task:
        '撰擬符合民法特留分之公證遺囑' +
        (opts.enableClosedCompany ? '與家族股權信託契約' : '與不動產分割協議'),
      sourceIds: ['tw-civil-art1223', 'tw-trust-act']
    });
  }

  if (opts.enableSpouseClaim || (opts.annualGiftYears || 0) > 0 || (caseData.debts || []).length > 0) {
    list.push({
      party: 'cpa',
      partyLabel: '合作執業會計師',
      priority: 'P0',
      task:
        '複核婚前／繼承財產舉證清單、' +
        (opts.enableSpouseClaim
          ? '申報配偶剩餘財產差額分配並控管一年給付期限'
          : '追蹤每年 244 萬贈與免稅額申報紀錄'),
      sourceIds: ['tw-civil-art1030-1', 'tw-egta-art17-1', 'tw-egta-art22']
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
