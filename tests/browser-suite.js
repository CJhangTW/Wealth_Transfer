import { calcTaiwanEstateTax } from '../site/js/domain/tax-rules-2026.js';
import { calculateEstateScenario } from '../site/js/domain/tax-engine.js';
import { evaluateReservedShares } from '../site/js/domain/reserved-share.js';
import { buildDispatchChecklist } from '../site/js/domain/dispatch-plan.js';
import { parseStageHash } from '../site/js/core/router.js';

function eq(actual, expected, msg) {
  if (actual !== expected) {
    throw new Error(`${msg}（實際：${actual}，預期：${expected}）`);
  }
}

export async function runBrowserSuite() {
  const [caseA, caseB, legalSources] = await Promise.all([
    fetch('../site/data/case-a-taipei-retiree.json').then(r => r.json()),
    fetch('../site/data/case-b-sme-owner.json').then(r => r.json()),
    fetch('../site/data/legal-sources.json').then(r => r.json())
  ]);

  const cases = [
    {
      name: '115 年遺產稅三級累進公式（10% / 15% / 20%）',
      fn: () => {
        eq(calcTaiwanEstateTax(2064).taxWan, 206.4, '10% 級距');
        eq(calcTaiwanEstateTax(5764).taxWan, 583.55, '15% 級距');
        eq(calcTaiwanEstateTax(12000).taxWan, 1556.85, '20% 級距');
      }
    },
    {
      name: '案例 A 基準試算（遺產稅 206.4 萬、現金缺口 6.4 萬）',
      fn: () => {
        const { complete } = calculateEstateScenario(caseA, {}, []);
        eq(complete.taxableGrossWan, 4200, '計稅總額');
        eq(complete.taxWan, 206.4, '應納稅額');
        eq(complete.liquidityGapWan, 6.4, '現金缺口');
      }
    },
    {
      name: '案例 A 啟動配偶剩餘財產差額分配（§1030-1 → 41.4 萬）',
      fn: () => {
        const { complete } = calculateEstateScenario(caseA, { enableSpouseClaim: true }, []);
        eq(complete.spouseClaimWan, 1650, '差額扣除額');
        eq(complete.taxWan, 41.4, '應納稅額');
      }
    },
    {
      name: '案例 A 分年贈與 10 年安全上限（上限 1,300 萬台股、不透支現金）',
      fn: () => {
        const { complete } = calculateEstateScenario(caseA, { annualGiftYears: 10, enableSpouseClaim: true }, []);
        eq(complete.actualGiftWan, 1300, '贈與上限');
        eq(complete.availableCashWan, 200, '保留基本現金');
      }
    },
    {
      name: '案例 A 缺件測試（漏交近 2 年匯款 300 萬 → 低估稅額 30 萬）',
      fn: () => {
        const res = calculateEstateScenario(caseA, {}, ['doc-a07']);
        eq(res.missingDocDelta.taxDiffWan, -30, '低估稅差');
      }
    },
    {
      name: '案例 B 基準試算（遺產稅 526.4 萬）與配偶差額分配（206.4 萬）',
      fn: () => {
        eq(calculateEstateScenario(caseB, {}, []).complete.taxWan, 526.4, '案例 B 基準');
        eq(calculateEstateScenario(caseB, { enableSpouseClaim: true }, []).complete.taxWan, 206.4, '案例 B 配偶差額');
      }
    },
    {
      name: '案例 B 缺件測試（漏交 500 萬貸款證明 → 跨過 5,621 萬跳 15% 級距多繳 57.15 萬）',
      fn: () => {
        const res = calculateEstateScenario(caseB, {}, ['doc-b06']);
        eq(res.reported.rateLabel, '15%', '跳升級距');
        eq(res.reported.taxWan, 583.55, '缺件稅額');
        eq(res.missingDocDelta.taxDiffWan, 57.15, '多繳稅差');
      }
    },
    {
      name: '雙案例民法 §1223 特留分紅綠燈檢核',
      fn: () => {
        eq(evaluateReservedShares(caseA, { enableAdvisorAllocation: false }).violated, true, 'A 原始紅燈');
        eq(evaluateReservedShares(caseA, { enableAdvisorAllocation: true }).violated, false, 'A 顧問綠燈');
        eq(evaluateReservedShares(caseB, { enableAdvisorAllocation: false }).violated, true, 'B 原始紅燈');
        eq(evaluateReservedShares(caseB, { enableAdvisorAllocation: true }).violated, false, 'B 顧問綠燈');
      }
    },
    {
      name: '跨專業派工清單、法源索引庫與路由容錯檢核',
      fn: () => {
        const list = buildDispatchChecklist(caseB, { enableClosedCompany: true, enableAdvisorAllocation: true });
        eq(list.some(i => i.party === 'corporate_legal'), true, '閉鎖性公司派工');
        eq(Boolean(legalSources.sources['tw-egta-art12-1']), true, '法源庫完整性');
        eq(parseStageHash('#/unknown'), 'collect', '未知路由容錯');
      }
    }
  ];

  const results = [];
  for (const item of cases) {
    try {
      item.fn();
      results.push({ name: item.name, pass: true });
    } catch (err) {
      results.push({ name: item.name, pass: false, error: err.message });
    }
  }
  return results;
}
