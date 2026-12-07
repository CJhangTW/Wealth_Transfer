import { calculateEstateScenario, findDocumentByRole } from './tax-engine.js';
import { evaluateReservedShares } from './reserved-share.js';
import { round2 } from './tax-rules-2026.js';

function fmtNum(n) {
  return Number(n || 0).toLocaleString('zh-TW', { maximumFractionDigits: 2 });
}

export function evaluateDynamicAuditFlags(
  caseData,
  { sandboxOptions = {}, missingDocs = [], familyOverrides = null } = {}
) {
  const missingSet = new Set(Array.isArray(missingDocs) ? missingDocs.filter(Boolean) : []);
  const { complete, reported, family, missingDocDelta } = calculateEstateScenario(
    caseData,
    sandboxOptions,
    missingDocs,
    familyOverrides
  );
  const display = missingDocDelta.hasMissingDocs ? reported : complete;
  const reserved = evaluateReservedShares(caseData, sandboxOptions, missingDocs, familyOverrides);

  const flags = [];
  const handledMissingDocIds = new Set();

  // 1. Household document blindspot
  const householdDoc = findDocumentByRole(caseData, 'household');
  if (missingDocDelta.missingHouseholdDoc && householdDoc) {
    handledMissingDocIds.add(householdDoc.id);
    flags.push({
      id: 'blindspot-household',
      kind: 'blindspot',
      level: 'blindspot',
      relatedDocId: householdDoc.id,
      title: '缺件盲區：未繳交「全戶戶籍謄本」，無法核認配偶與子女扣除額',
      detail: `依遺贈稅法 §17，手上文件試算暫不計入配偶（553 萬）、子女扣除額及 §1030-1 差額分配，目前預估遺產稅 ${fmtNum(display.taxWan)} 萬（較補齊基準偏差 ${missingDocDelta.taxDiffWan > 0 ? '+' : ''}${fmtNum(missingDocDelta.taxDiffWan)} 萬）。`,
      sources: ['tw-egta-art12-1', 'tw-egta-art17-1', 'tw-civil-art1144']
    });
  }

  // 2. Estate tax bracket & cash liquidity live check
  if (display.rateLabel === '15%' || display.rateLabel === '20%') {
    const gapNote =
      display.liquidityGapWan > 0
        ? `；且手上可用現金僅 ${fmtNum(display.availableCashWan)} 萬，繳稅現金缺口達 ${fmtNum(display.liquidityGapWan)} 萬。`
        : `；手上可用現金為 ${fmtNum(display.availableCashWan)} 萬。`;
    flags.push({
      id: 'tax-bracket-jump',
      kind: 'risk',
      level: 'danger',
      title: `遺產淨額跨入 ${display.rateLabel} 累進稅率（預估遺產稅 ${fmtNum(display.taxWan)} 萬）`,
      detail: `目前課稅遺產淨額為 ${fmtNum(display.netTaxableWan)} 萬，已超過 5,621 萬元 10% 門檻${gapNote}`,
      sources: ['tw-egta-art12-1', 'tw-egta-art17']
    });
  } else if (display.liquidityGapWan > 0) {
    flags.push({
      id: 'cash-liquidity-gap',
      kind: 'risk',
      level: 'danger',
      title: `繳稅現金不足（預估稅額 ${fmtNum(display.taxWan)} 萬 vs 可用現金 ${fmtNum(display.availableCashWan)} 萬）`,
      detail: `目前現金流動性缺口 ${fmtNum(display.liquidityGapWan)} 萬；繼承發生時銀行帳戶立即凍結，家屬將面臨籌措現金完稅的流動性壓力。`,
      sources: ['tw-egta-art12-1', 'tw-egta-art10']
    });
  } else if (display.netTaxableWan >= 4800) {
    const bufferWan = round2(5621 - display.netTaxableWan);
    flags.push({
      id: 'near-15-bracket',
      kind: 'risk',
      level: 'warn',
      title: `緊鄰 5,621 萬「15% 跳級稅率警戒線」（目前遺產淨額 ${fmtNum(display.netTaxableWan)} 萬）`,
      detail: `目前維持 10% 級距（預估遺產稅 ${fmtNum(display.taxWan)} 萬），距 15% 門檻僅差 ${fmtNum(bufferWan)} 萬，資產增值或漏附債務證明皆可能觸發跳級。`,
      sources: ['tw-egta-art12-1', 'tw-egta-art17']
    });
  } else {
    flags.push({
      id: 'tax-liquidity-ok',
      kind: 'ok',
      level: 'ok',
      title: `目前遺產稅與現金流動性可控（預估稅額 ${fmtNum(display.taxWan)} 萬／可用現金 ${fmtNum(display.availableCashWan)} 萬）`,
      detail: `目前邊際稅率為 ${display.rateLabel}，課稅遺產淨額 ${fmtNum(display.netTaxableWan)} 萬，手上現金足以支應預估遺產稅。`,
      sources: ['tw-egta-art12-1']
    });
  }

  // 3. Debt documents (missing debt proof blindspot)
  for (const debt of caseData.debts || []) {
    if (missingSet.has(debt.sourceDocId)) {
      handledMissingDocIds.add(debt.sourceDocId);
      flags.push({
        id: `blindspot-debt-${debt.id}`,
        kind: 'blindspot',
        level: 'blindspot',
        relatedDocId: debt.sourceDocId,
        title: `缺件盲區：未繳交「${debt.name}」餘額證明（${fmtNum(debt.amountWan)} 萬）`,
        detail: `缺少銀行確實債務證明將無法依遺贈稅法 §17 扣除 ${fmtNum(debt.amountWan)} 萬，導致手上試算稅額為 ${fmtNum(display.taxWan)} 萬（較補齊基準偏差 ${missingDocDelta.taxDiffWan > 0 ? '+' : ''}${fmtNum(missingDocDelta.taxDiffWan)} 萬）。`,
        sources: ['tw-egta-art17', 'tw-egta-art12-1']
      });
    }
  }

  // 4. High-risk asset checks (insurance_risk, gift_2yr, company_equity)
  for (const asset of caseData.assets || []) {
    const isMiss = missingSet.has(asset.sourceDocId);
    if (asset.category === 'insurance_risk') {
      if (isMiss) {
        handledMissingDocIds.add(asset.sourceDocId);
        flags.push({
          id: `blindspot-policy-${asset.id}`,
          kind: 'blindspot',
          level: 'blindspot',
          relatedDocId: asset.sourceDocId,
          title: `缺件盲區：未繳交高齡壽險保單，無法稽核 ${fmtNum(asset.taxWan)} 萬實質課稅風險`,
          detail: '此保單原可能踩中財政部高齡、躉繳實質課稅態樣；漏交將使 AI 無法事前示警併計遺產與現金規劃風險。',
          sources: ['tw-mof-substance-tax', 'tw-egta-art16-9']
        });
      } else if (sandboxOptions.restructurePolicy) {
        flags.push({
          id: `ok-policy-${asset.id}`,
          kind: 'ok',
          level: 'ok',
          title: `已於沙盤試算合規預留稅源保單（移出計稅 ${fmtNum(asset.marketWan)} 萬並補充現金）`,
          detail: '事前規劃合規保障型壽險可排除實質課稅併計並提供免凍結完稅現金；針對已生效舊保單仍須由顧問核算解約折損。',
          sources: ['tw-egta-art16-9', 'tw-mof-substance-tax']
        });
      } else {
        flags.push({
          id: `risk-policy-${asset.id}`,
          kind: 'risk',
          level: 'danger',
          title: `高齡一次躉繳壽險踩中「實質課稅」併計紅旗（${fmtNum(asset.taxWan)} 萬）`,
          detail: '同時具備高齡投保、一次躉繳與低保障槓桿特徵，極高機率遭國稅局依實質課稅原則併入遺產總額課稅。',
          sources: ['tw-mof-substance-tax', 'tw-egta-art16-9']
        });
      }
    } else if (asset.category === 'gift_2yr') {
      if (isMiss) {
        handledMissingDocIds.add(asset.sourceDocId);
        flags.push({
          id: `blindspot-gift2yr-${asset.id}`,
          kind: 'blindspot',
          level: 'blindspot',
          relatedDocId: asset.sourceDocId,
          title: `缺件盲區：未繳交近 2 年大額匯款紀錄，漏計死亡前 2 年贈與 ${fmtNum(asset.taxWan)} 萬`,
          detail: '漏交資金往來紀錄會低估應納遺產稅；國稅局得依法追查死亡前二年內贈與親屬之資金並補稅裁罰。',
          sources: ['tw-egta-art15']
        });
      } else {
        flags.push({
          id: `risk-gift2yr-${asset.id}`,
          kind: 'risk',
          level: 'warn',
          title: `近 2 年贈與親屬 ${fmtNum(asset.taxWan)} 萬依法併入遺產課稅`,
          detail: '依遺贈稅法第 15 條規定，死亡前二年內贈與配偶及子女之財產視為遺產，仍須加回遺產總額計算。',
          sources: ['tw-egta-art15']
        });
      }
    } else if (asset.category === 'company_equity') {
      if (isMiss) {
        handledMissingDocIds.add(asset.sourceDocId);
        flags.push({
          id: `blindspot-equity-${asset.id}`,
          kind: 'blindspot',
          level: 'blindspot',
          relatedDocId: asset.sourceDocId,
          title: `缺件盲區：未繳交未上市公司財報與股東名簿（漏估 ${fmtNum(asset.taxWan)} 萬淨值）`,
          detail: '缺少最新資產負債表與股東名簿將無法依遺贈稅法 §10 估定公司淨值，亦無法檢核股權外流與接班控制權風險。',
          sources: ['tw-egta-art10', 'tw-company-closed']
        });
      } else if (sandboxOptions.enableClosedCompany) {
        flags.push({
          id: `ok-equity-${asset.id}`,
          kind: 'ok',
          level: 'ok',
          title: '已規劃導入閉鎖性公司與家族股權信託，鎖定接班經營權',
          detail: '透過章程限制股份自由轉讓與特別股設計，達成「分家不離業」並降低外部股東介入風險。',
          sources: ['tw-company-closed', 'tw-trust-act']
        });
      } else {
        flags.push({
          id: `risk-equity-${asset.id}`,
          kind: 'risk',
          level: 'warn',
          title: '一般股份有限公司股份可自由轉讓，具股權外流風險',
          detail: '未改制閉鎖性公司或設立家族股權信託前，未來繼承分割或子女婚姻財務變動恐引進外部股東介入經營。',
          sources: ['tw-company-closed', 'tw-trust-act']
        });
      }
    }
  }

  // 5. Any other unchecked asset documents (real estate, stocks, bank cash)
  const otherMissingAssets = (caseData.assets || []).filter(
    a => missingSet.has(a.sourceDocId) && !handledMissingDocIds.has(a.sourceDocId)
  );
  if (otherMissingAssets.length > 0) {
    const names = otherMissingAssets.map(a => a.name).join('、');
    const omittedTax = round2(otherMissingAssets.reduce((s, a) => s + (Number(a.taxWan) || 0), 0));
    const omittedMarket = round2(otherMissingAssets.reduce((s, a) => s + (Number(a.marketWan) || 0), 0));
    flags.push({
      id: 'blindspot-other-assets',
      kind: 'blindspot',
      level: 'blindspot',
      relatedDocId: otherMissingAssets[0].sourceDocId,
      title: `缺件盲區：漏交 ${otherMissingAssets.length} 份資產證明，少計遺產計稅值 ${fmtNum(omittedTax)} 萬`,
      detail: `未納入項目：${names}（合計市價 ${fmtNum(omittedMarket)} 萬／計稅值 ${fmtNum(omittedTax)} 萬），將造成遺產稅嚴重低估及特留分基數失真。`,
      sources: ['tw-egta-art10']
    });
  }

  // 6. Reserved share / inheritance order live check
  const intentDoc = findDocumentByRole(caseData, 'intent');
  if (reserved.missingIntentDoc && intentDoc) {
    flags.push({
      id: 'blindspot-intent',
      kind: 'blindspot',
      level: 'blindspot',
      relatedDocId: intentDoc.id,
      title: '缺件盲區：未繳交「分配意願書」，尚未排查民法 §1223 特留分爭議',
      detail: `無法判讀長輩實際偏重分配，階段 3 目前改依法定應繼分均分試算（法定特留分底線 ${fmtNum(reserved.floorPct)}% ＝ ${fmtNum(reserved.floorWan)} 萬），須補齊意願訪談紀錄以排除訴訟風險。`,
      sources: ['tw-civil-art1144', 'tw-civil-art1223']
    });
  } else if (reserved.violated) {
    const violatedText = reserved.heirs
      .filter(h => h.violated)
      .map(h => `${h.label}（${fmtNum(h.assignedWan)} 萬／${fmtNum(h.pct)}%）`)
      .join('、');
    flags.push({
      id: 'risk-reserved-share',
      kind: 'risk',
      level: 'danger',
      title: `目前分配方案侵害民法「特留分」底線（${reserved.violatedCount} 位繼承人低於 ${fmtNum(reserved.floorPct)}%）`,
      detail: `受侵害對象：${violatedText}。依目前市價淨值 ${fmtNum(reserved.marketNetWan)} 萬，法定特留分底線為 ${fmtNum(reserved.floorPct)}%（${fmtNum(reserved.floorWan)} 萬），日後具特留分扣減訴訟與不動產／股權共有僵局風險。`,
      sources: ['tw-civil-art1144', 'tw-civil-art1223']
    });
  } else if (reserved.noChildrenWithSpouse) {
    flags.push({
      id: 'warn-no-children-order',
      kind: 'risk',
      level: 'warn',
      title: '「有配偶、0 子女」繼承順位提醒：須排查父母或兄弟姊妹特留分',
      detail: '目前以配偶單獨繼承試算（特留分 50%），惟依民法 §1138／§1144，若尚有父母或兄弟姊妹健在須依法共同繼承，建議預立遺囑排查二、三順位特留分。',
      sources: ['tw-civil-art1144', 'tw-civil-art1223']
    });
  } else {
    flags.push({
      id: 'ok-reserved-share',
      kind: 'ok',
      level: 'ok',
      title: `目前分配方案符合民法 §1223 特留分底線（全體 ${reserved.heirs.length} 位繼承人皆達標）`,
      detail: `依目前市價淨值 ${fmtNum(reserved.marketNetWan)} 萬，法定特留分底線為 ${fmtNum(reserved.floorPct)}%（${fmtNum(reserved.floorWan)} 萬），全體繼承人分配額均高於法定底線。`,
      sources: ['tw-civil-art1144', 'tw-civil-art1223']
    });
  }

  return {
    flags,
    counts: {
      danger: flags.filter(f => f.level === 'danger').length,
      blindspot: flags.filter(f => f.level === 'blindspot').length,
      warn: flags.filter(f => f.level === 'warn').length,
      ok: flags.filter(f => f.level === 'ok').length
    },
    family,
    display,
    complete,
    reserved,
    missingDocDelta
  };
}
