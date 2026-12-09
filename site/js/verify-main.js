import { calcTaiwanEstateTax } from './domain/tax-rules-2026.js';
import { calculateEstateScenario, calculateEstateTaxFromGross } from './domain/tax-engine.js';
import { calculatePersonalEstateScenario, getPersonalEstateSeed } from './domain/personal-estate.js';
import { evaluateReservedShares, rebalanceCustomShares } from './domain/reserved-share.js';
import { evaluateDynamicAuditFlags } from './domain/dynamic-audit.js';
import { buildDispatchChecklist } from './domain/dispatch-plan.js';
import { parseStageHash } from './core/router.js';
import { escapeHtml } from './ui/icons.js';

const eq = (actual, expected, msg) => {
  if (actual !== expected) throw new Error(`${msg}（實際：${actual}，預期：${expected}）`);
};

async function run() {
  const [caseA, caseB, legalSources] = await Promise.all([
    fetch('./data/case-a-taipei-retiree.json').then(r => r.json()),
    fetch('./data/case-b-sme-owner.json').then(r => r.json()),
    fetch('./data/legal-sources.json').then(r => r.json())
  ]);

  const checks = [
    {
      name: '我的試算：帶入 A／B 案例與分年贈與上限',
      fn: () => {
        for (const caseData of [caseA, caseB]) {
          const baseline = calculateEstateScenario(caseData);
          const personal = calculatePersonalEstateScenario(getPersonalEstateSeed(caseData, baseline));
          eq(personal.taxWan, baseline.complete.taxWan, '帶入案例後的稅額');
          eq(personal.cashGapWan, baseline.complete.liquidityGapWan, '帶入案例後的現金缺口');
        }
        const input = { ...getPersonalEstateSeed(caseA, calculateEstateScenario(caseA)), giftableWan: 300 };
        const atLimit = calculatePersonalEstateScenario(input, { giftYears: 2 });
        const afterLimit = calculatePersonalEstateScenario(input, { giftYears: 4 });
        eq(atLimit.giftLimitReached, true, '達到資產上限');
        eq(afterLimit.taxWan, atLimit.taxWan, '超過上限後稅額維持相同');
      }
    },
    {
      name: '我的試算：分年贈與、保單與配偶差額重新確認',
      fn: () => {
        const input = { grossWan: 8000, cashWan: 200, hasSpouse: true, adultChildren: 2,
          giftableWan: 300, removedInsuranceWan: 200, newInsuranceCashWan: 100,
          decedentMaritalNetWan: 2600, spouseMaritalNetWan: 600 };
        const options = { giftYears: 2, policy: true, spouseClaim: true };
        const pending = calculatePersonalEstateScenario(input, { ...options, spouseNeedsReview: true });
        eq(pending.taxWan, 536.4, '先套用贈與與保單');
        eq(pending.cashGapWan, 236.4, '待確認時的現金缺口');
        eq(pending.spouseClaimWan, 0, '暫緩納入配偶差額');
        const confirmed = calculatePersonalEstateScenario(input, options);
        eq(confirmed.taxWan, 436.4, '確認後的個人遺產稅');
        eq(confirmed.cashGapWan, 136.4, '確認後的個人現金缺口');
      }
    },
    {
      name: '115 年遺產稅三級累進公式（10% / 15% / 20%）',
      fn: () => {
        eq(calcTaiwanEstateTax(2064).taxWan, 206.4, '10% 級距');
        eq(calcTaiwanEstateTax(5764).taxWan, 583.55, '15% 級距');
        eq(calcTaiwanEstateTax(12000).taxWan, 1556.85, '20% 級距');
      }
    },
    {
      name: '自訂遺產計稅總額：兩個累進級距交界前後',
      fn: () => {
        const { complete } = calculateEstateScenario(caseA);
        const boundaries = [
          [7756, 5620, '10%', 562],
          [7757, 5621, '10%', 562.1],
          [7758, 5622, '15%', 562.25],
          [13377, 11241, '15%', 1405.1],
          [13378, 11242, '15%', 1405.25],
          [13379, 11243, '20%', 1405.45]
        ];
        for (const [gross, net, rate, tax] of boundaries) {
          const result = calculateEstateTaxFromGross(gross, complete.totalDeductionsWan);
          eq(result.netTaxableWan, net, `${gross} 萬的課稅淨額`);
          eq(result.rateLabel, rate, `${gross} 萬適用級距`);
          eq(result.taxWan, tax, `${gross} 萬的預估稅額`);
        }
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
      name: '案例 A 配偶剩餘財產差額分配（§1030-1 → 41.4 萬）',
      fn: () => {
        const { complete } = calculateEstateScenario(caseA, { enableSpouseClaim: true }, []);
        eq(complete.spouseClaimWan, 1650, '差額扣除額');
        eq(complete.taxWan, 41.4, '應納稅額');
      }
    },
    {
      name: '案例 A 10 年分年贈與安全上限（上限 1,300 萬台股、不透支現金）',
      fn: () => {
        const { complete } = calculateEstateScenario(caseA, { annualGiftYears: 10, enableSpouseClaim: true }, []);
        eq(complete.actualGiftWan, 1300, '贈與上限');
        eq(complete.availableCashWan, 200, '保留現金');
      }
    },
    {
      name: '案例 A 缺件測試（漏交近 2 年匯款 300 萬 → 低估稅額 30 萬）',
      fn: () => {
        eq(calculateEstateScenario(caseA, {}, ['doc-a07']).missingDocDelta.taxDiffWan, -30, '低估稅差');
      }
    },
    {
      name: '案例 B 基準（526.4 萬）與配偶差額分配（206.4 萬）',
      fn: () => {
        eq(calculateEstateScenario(caseB, {}, []).complete.taxWan, 526.4, '案例 B 基準');
        eq(calculateEstateScenario(caseB, { enableSpouseClaim: true }, []).complete.taxWan, 206.4, '案例 B 配偶差額');
      }
    },
    {
      name: '案例 B 缺件測試（漏交 500 萬貸款證明 → 跳 15% 級距多繳 57.15 萬）',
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
    },
    {
      name: '全文件缺件連動（漏交戶籍暫停扣除額與 §1030-1、漏交意願書轉法定均分）',
      fn: () => {
        const missHouse = calculateEstateScenario(caseA, { enableSpouseClaim: true }, ['doc-a01']);
        eq(missHouse.missingDocDelta.missingHouseholdDoc, true, '缺戶籍旗標');
        eq(missHouse.reported.spouseDeductionWan, 0, '缺戶籍暫停配偶扣除');
        eq(missHouse.reported.spouseClaimWan, 0, '缺戶籍暫停 §1030-1');
        const missIntent = evaluateReservedShares(caseA, {}, ['doc-a08']);
        eq(missIntent.missingIntentDoc, true, '缺意願書旗標');
        eq(missIntent.allocationSource, 'statutory_fallback', '改依法定均分');
      }
    },
    {
      name: '家庭結構彈性變數（子女 0～5 人、無配偶與配偶婚後財產即時連動）',
      fn: () => {
        eq(calculateEstateScenario(caseA, {}, [], { adultChildren: 4 }).complete.taxWan, 195.2, '4 子女遺產稅');
        eq(
          calculateEstateScenario(caseA, { enableSpouseClaim: true }, [], { hasSpouse: false, adultChildren: 2 })
            .complete.spouseClaimWan,
          0,
          '無配偶不適用 §1030-1'
        );
        eq(
          calculateEstateScenario(caseA, {}, [], { hasSpouse: false, adultChildren: 0 }).family.adultChildren,
          1,
          '防呆阻擋無繼承人'
        );
      }
    },
    {
      name: '動態繼承人名單與聯動自動平衡特留分滑桿（總和恆 100%）',
      fn: () => {
        const fourHeirs = evaluateReservedShares(caseA, { allocationMode: 'advisor' }, [], {
          hasSpouse: true,
          adultChildren: 3
        });
        eq(fourHeirs.heirs.length, 4, '3 子女共 4 位繼承人');
        eq(fourHeirs.floorPct, 12.5, '4 人特留分底線 12.5%');
        eq(fourHeirs.violated, false, '顧問方案全數合規');
        const balanced = rebalanceCustomShares({ spouse: 34, son: 33, daughter: 33 }, 'son', 80, [
          'spouse',
          'son',
          'daughter'
        ]);
        eq(Math.round((balanced.spouse + balanced.son + balanced.daughter) * 100) / 100, 100, '聯動總和 100%');
      }
    },
    {
      name: '階段 2 即時動態法稅紅旗與缺件盲區標記（全結論直連官方條文）',
      fn: () => {
        const liveMiss = evaluateDynamicAuditFlags(caseB, { missingDocs: ['doc-b06', 'doc-b07'] });
        eq(liveMiss.counts.blindspot >= 2, true, '標記貸款與意願書盲區');
        eq(liveMiss.display.rateLabel, '15%', '缺貸款即跳 15%');
        eq(
          liveMiss.flags.every(f => Array.isArray(f.sources) && f.sources.every(s => Boolean(legalSources.sources[s]))),
          true,
          '全數動態紅旗具備有效官方條文'
        );
      }
    }
  ];

  const results = checks.map(item => {
    try {
      item.fn();
      return { name: item.name, pass: true };
    } catch (err) {
      return { name: item.name, pass: false, error: err.message };
    }
  });

  const passed = results.filter(r => r.pass).length;
  const summary = document.getElementById('summary');
  summary.className = passed === results.length ? 'callout callout-navy' : 'callout callout-danger';
  summary.innerHTML = `<div><strong>驗算結果：${passed} / ${results.length} 項全數通過</strong>（直接呼叫 <code>site/js/domain/</code> 確定性純函數與 <code>site/data/</code> 正式資料，適用於 Cloudflare Pages 獨立靜態部署）</div>`;

  document.getElementById('list').innerHTML = results
    .map(
      r => `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;padding:12px 14px;border:1px solid var(--border);border-radius:6px;margin-bottom:8px;background:#fff;">
      <div>
        <div style="font-weight:700;color:var(--navy-deep);">${escapeHtml(r.name)}</div>
        ${r.error ? `<div style="font-size:13px;color:var(--danger);margin-top:4px;">${escapeHtml(r.error)}</div>` : ''}
      </div>
      <span class="badge ${r.pass ? 'badge-ok' : 'badge-danger'}">${r.pass ? 'PASS' : 'FAIL'}</span>
    </div>
  `
    )
    .join('');
}

run().catch(err => {
  const summary = document.getElementById('summary');
  summary.className = 'callout callout-danger';
  summary.textContent = `測試載入失敗：${err.message}（請使用 HTTP 伺服器開啟 /site/verify.html）`;
});
