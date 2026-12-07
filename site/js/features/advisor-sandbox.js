import { ICONS, fmtWan, escapeHtml } from '../ui/icons.js';
import { calculateEstateScenario } from '../domain/tax-engine.js';
import { evaluateReservedShares } from '../domain/reserved-share.js';
import { buildDispatchChecklist } from '../domain/dispatch-plan.js';
import { round2 } from '../domain/tax-rules-2026.js';

export function canPatchSandboxInPlace(container, caseId) {
  return Boolean(
    container &&
      container.dataset &&
      container.dataset.sandboxCase === caseId &&
      container.querySelector('#sandboxResultsCol')
  );
}

function renderMissingBannerHtml({ activeCase, complete, reported, missingDocDelta, missingDocs }) {
  if (!missingDocDelta.hasMissingDocs) return '';
  const totalDocs = (activeCase.documents || []).length;
  const submitted = totalDocs - missingDocDelta.missingCount;
  const missingNames = (activeCase.documents || [])
    .filter(d => missingDocs.includes(d.id))
    .map(d => escapeHtml(d.name))
    .join('、');

  const extraNotes = [];
  if (missingDocDelta.missingHouseholdDoc) {
    extraNotes.push('漏交「全戶戶籍謄本」：手上文件試算暫不計入配偶、子女扣除額與 §1030-1 差額分配。');
  }
  if (missingDocDelta.missingIntentDoc) {
    extraNotes.push('漏交「分配意願書」：特留分暫依法定應繼分均分呈現，形成訴訟排查盲區。');
  }

  return `
    <div class="callout callout-danger" role="alert">
      ${ICONS.alert}
      <div>
        <strong>缺件即時影響警報（目前僅計入 ${submitted} / ${totalDocs} 份文件）：</strong>缺「${missingNames}」。
        右側主 KPI 與公式已切換為<strong>手上文件試算 ${fmtWan(reported.taxWan)} 萬元</strong>（${reported.rateLabel} 級距），與全件補齊基準 <strong>${fmtWan(complete.taxWan)} 萬元</strong>相差 <strong>${missingDocDelta.taxDiffWan > 0 ? '+' : ''}${fmtWan(missingDocDelta.taxDiffWan)} 萬元</strong>。
        ${extraNotes.length > 0 ? `<div style="margin-top:6px;font-size:13px;">${extraNotes.map(n => `• ${n}`).join('<br/>')}</div>` : ''}
        <div style="margin-top:8px;"><button class="btn btn-navy btn-sm" id="fixMissingBtn">一鍵補齊缺件重算</button></div>
      </div>
    </div>
  `;
}

function renderDispatchHtml(dispatch) {
  return dispatch
    .map(
      d => `
    <div style="padding:10px 12px;border:1px solid var(--border);border-radius:4px;margin-bottom:8px;">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
        <span class="badge badge-navy">${d.partyLabel}</span>
        <span class="badge badge-gold">${d.priority}</span>
      </div>
      <div style="font-size:13.5px;font-weight:700;margin-top:5px;color:var(--ink);">${d.task}</div>
    </div>
  `
    )
    .join('');
}

function renderResultsColHtml({ activeCase, baseline, complete, display, missingDocDelta, reserved, savedWan, formulaOpen = true }) {
  const totalDocs = (activeCase.documents || []).length;
  const submitted = totalDocs - (missingDocDelta.missingCount || 0);
  const isMissing = missingDocDelta.hasMissingDocs;
  const taxSub = isMissing
    ? `補齊全件基準 ${fmtWan(complete.taxWan)} 萬（偏差 ${missingDocDelta.taxDiffWan > 0 ? '+' : ''}${fmtWan(missingDocDelta.taxDiffWan)} 萬）`
    : `原為 ${fmtWan(baseline.taxWan)} 萬（省下 ${fmtWan(savedWan)} 萬）`;
  const cashSub = isMissing
    ? `手上可用現金 ${fmtWan(display.availableCashWan)} 萬（全件基準 ${fmtWan(complete.availableCashWan)} 萬）`
    : `可用現金稅源 ${fmtWan(display.availableCashWan)} 萬`;

  return `
    <div class="panel" style="margin-bottom:20px;">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:14px;">
        <h3 style="margin:0;font-size:21px;color:var(--navy-deep);">即時確定性算稅總覽</h3>
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
          ${isMissing ? `<span class="badge badge-danger">依手上 ${submitted}/${totalDocs} 份試算</span>` : ''}
          <span class="badge badge-gold">邊際稅率 ${display.rateLabel}</span>
        </div>
      </div>

      <div class="kpi-pair">
        <div class="kpi-box ${isMissing ? 'danger' : display.taxWan < baseline.taxWan ? 'ok' : 'danger'}">
          <div style="font-size:12.5px;font-weight:700;color:var(--ink-muted);">${isMissing ? '預估 115 年遺產稅（手上文件）' : '預估 115 年台灣遺產稅'}</div>
          <div class="val num">${fmtWan(display.taxWan)} 萬</div>
          <div style="font-size:12px;color:var(--ink-muted);margin-top:4px;">${taxSub}</div>
        </div>
        <div class="kpi-box ${display.liquidityGapWan > 0 ? 'danger' : 'ok'}">
          <div style="font-size:12.5px;font-weight:700;color:var(--ink-muted);">${isMissing ? '繳稅現金流動性（手上文件）' : '繳稅現金流動性'}</div>
          <div class="val num">${display.liquidityGapWan > 0 ? '缺 ' + fmtWan(display.liquidityGapWan) + ' 萬' : '現金充足'}</div>
          <div style="font-size:12px;color:var(--ink-muted);margin-top:4px;">${cashSub}</div>
        </div>
      </div>

      <details id="formulaDetails" ${formulaOpen ? 'open' : ''}>
        <summary>展開 115 年完整算稅公式明細（${isMissing ? '目前手上文件試算' : '供現場即時驗算'}）</summary>
        <div class="table-wrap" style="margin-top:10px;"><table>
          <tbody>
            ${display.formulaSteps
              .map(
                s =>
                  `<tr><td>${s.emphasis ? `<strong>${s.label}</strong>` : s.label}</td><td class="right num">${s.emphasis ? `<strong>${fmtWan(s.amountWan)} 萬</strong>` : `${fmtWan(s.amountWan)} 萬`}</td></tr>`
              )
              .join('')}
          </tbody>
        </table></div>
      </details>
    </div>

    <div class="panel" style="margin-bottom:18px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;gap:8px;flex-wrap:wrap;">
        <h3 style="margin:0;font-size:19px;color:var(--navy-deep);">特留分合規檢核（市價淨值 ${fmtWan(reserved.marketNetWan)} 萬）</h3>
        ${reserved.missingIntentDoc
          ? `<span class="badge badge-gold">${ICONS.alert}缺分配意願・法定均分試算</span>`
          : `<span class="badge ${reserved.violated ? 'badge-danger' : 'badge-ok'}">${reserved.violated ? ICONS.alert + '侵害特留分' : ICONS.check + '符合民法底線'}</span>`
        }
      </div>
      ${reserved.missingIntentDoc ? `
        <div class="callout callout-gold" style="margin-bottom:12px;padding:10px 14px;font-size:13px;">
          ${ICONS.alert}
          <div><strong>特留分排查盲區：</strong>階段 1 已反選「分配意願書」，系統目前改依法定應繼分均分呈現，無法檢核長輩實際偏重分配是否侵害特留分。</div>
        </div>
      ` : ''}
      <p style="font-size:13px;color:var(--ink-muted);margin-top:0;">金色垂直線為法定特留分底線（${fmtWan(reserved.floorPct)}% ＝ ${fmtWan(reserved.floorWan)} 萬元）：</p>
      ${reserved.heirs
        .map(
          h => `
        <div style="margin-bottom:12px;">
          <div style="display:flex;justify-content:space-between;font-size:13.5px;">
            <span>${escapeHtml(h.label)} ${h.violated ? '<strong style="color:var(--danger);">（低於底線）</strong>' : ''}</span>
            <span class="num"><strong>${fmtWan(h.assignedWan)} 萬</strong>（${fmtWan(h.pct)}%）</span>
          </div>
          <div class="share-track">
            <div class="share-fill ${h.violated ? 'danger' : ''}" style="width:${Math.min(100, h.pct)}%;"></div>
            <div class="share-floor" style="left:${reserved.floorPct}%;"></div>
          </div>
        </div>
      `
        )
        .join('')}
    </div>

    <div class="callout callout-gold" style="margin-bottom:0;">
      ${ICONS.shield}
      <div><strong>法律與 AI 邊界聲明：</strong>${activeCase.disclaimer}</div>
    </div>
  `;
}

export function renderAdvisorSandboxStage(
  container,
  { activeCase, missingDocs, familyOverrides, sandboxOptions, store, drawer }
) {
  const baseline = calculateEstateScenario(activeCase, {}, [], familyOverrides).complete;
  const { complete, reported, family, missingDocDelta } = calculateEstateScenario(
    activeCase,
    sandboxOptions,
    missingDocs,
    familyOverrides
  );
  const display = missingDocDelta.hasMissingDocs ? reported : complete;
  const reserved = evaluateReservedShares(activeCase, sandboxOptions, missingDocs);
  const dispatch = buildDispatchChecklist(activeCase, sandboxOptions, familyOverrides);
  const savedWan = round2(baseline.taxWan - complete.taxWan);

  const spouseHelpHtml = !family.hasSpouse
    ? '<span style="color:var(--ink-muted);font-weight:700;">目前設定為「無生存配偶」，依法不適用民法 §1030-1 剩餘財產差額分配請求權。</span>'
    : missingDocDelta.missingHouseholdDoc
      ? '<span style="color:var(--danger);font-weight:700;">目前漏交戶籍謄本，手上文件試算暫無法主張 §1030-1（補交戶籍後即生效）。</span>'
      : `生存配偶依法請求婚後財產差額一半（目前配偶婚後財產 ${fmtWan(family.spouseMaritalWan)} 萬），合法自遺產總額扣除。`;

  if (canPatchSandboxInPlace(container, activeCase.id)) {
    const bannerEl = container.querySelector('#sandboxMissingBanner');
    if (bannerEl) {
      bannerEl.innerHTML = renderMissingBannerHtml({ activeCase, complete, reported, missingDocDelta, missingDocs });
      const fixBtn = bannerEl.querySelector('#fixMissingBtn');
      if (fixBtn) fixBtn.onclick = () => store.clearMissingDocs();
    }

    const syncCheck = (id, val, disabled = false) => {
      const el = container.querySelector(`#${id}`);
      if (el) {
        el.checked = Boolean(val);
        el.disabled = Boolean(disabled);
      }
    };
    syncCheck('optSpouse', family.hasSpouse && sandboxOptions.enableSpouseClaim, !family.hasSpouse);
    syncCheck('optPolicy', sandboxOptions.restructurePolicy);
    syncCheck('optClosed', sandboxOptions.enableClosedCompany);
    syncCheck('optAlloc', sandboxOptions.enableAdvisorAllocation);

    const spouseHelp = container.querySelector('#optSpouseHelp');
    if (spouseHelp) {
      spouseHelp.innerHTML = spouseHelpHtml;
    }

    const giftEl = container.querySelector('#optGift');
    if (giftEl && Number(giftEl.value) !== sandboxOptions.annualGiftYears) {
      giftEl.value = String(sandboxOptions.annualGiftYears);
    }
    const giftLabel = container.querySelector('#optGiftLabel');
    if (giftLabel) {
      giftLabel.textContent = `${sandboxOptions.annualGiftYears} 年（移轉 ${fmtWan(display.actualGiftWan)} 萬）`;
    }

    const dispatchEl = container.querySelector('#sandboxDispatchList');
    if (dispatchEl) dispatchEl.innerHTML = renderDispatchHtml(dispatch);

    const resultsCol = container.querySelector('#sandboxResultsCol');
    if (resultsCol) {
      const detailsEl = resultsCol.querySelector('#formulaDetails');
      const formulaOpen = detailsEl ? detailsEl.open : true;
      resultsCol.innerHTML = renderResultsColHtml({
        activeCase,
        baseline,
        complete,
        display,
        missingDocDelta,
        reserved,
        savedWan,
        formulaOpen
      });
    }
    return;
  }

  container.dataset.sandboxCase = activeCase.id;
  container.innerHTML = `
    <div id="sandboxMissingBanner">${renderMissingBannerHtml({ activeCase, complete, reported, missingDocDelta, missingDocs })}</div>

    <div class="sandbox-grid">
      <div class="panel">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:16px;flex-wrap:wrap;">
          <h3 style="margin:0;font-size:21px;color:var(--navy-deep);">顧問規劃策略調整</h3>
          <div style="display:flex;gap:8px;">
            <button class="btn btn-gold btn-sm" id="applyAllBtn">套用完整建議</button>
            <button class="btn btn-outline btn-sm" id="resetOptBtn">還原基準</button>
          </div>
        </div>

        <div class="control-row">
          <div class="control-top">
            <label for="optSpouse">1. 啟動「配偶剩餘財產差額分配請求權」</label>
            <input type="checkbox" id="optSpouse" ${family.hasSpouse && sandboxOptions.enableSpouseClaim ? 'checked' : ''} ${!family.hasSpouse ? 'disabled' : ''} />
          </div>
          <div class="control-help" id="optSpouseHelp">${spouseHelpHtml}</div>
          <button class="law-link" data-law="tw-civil-art1030-1">${ICONS.book}民法 §1030-1</button>
          <button class="law-link" data-law="tw-egta-art17-1">${ICONS.book}遺贈稅法 §17-1</button>
        </div>

        <div class="control-row">
          <div class="control-top">
            <label for="optGift">2. 提早分年免稅贈與（每年 244 萬）</label>
            <span class="num" id="optGiftLabel" style="color:var(--gold-ink);">${sandboxOptions.annualGiftYears} 年（移轉 ${fmtWan(display.actualGiftWan)} 萬）</span>
          </div>
          <input type="range" id="optGift" min="0" max="10" step="1" value="${sandboxOptions.annualGiftYears}" />
          <div class="control-help">保守模型：優先移轉流動台股，不動用不動產與應急現金，並同步連動重算配偶差額。</div>
          <button class="law-link" data-law="tw-egta-art22">${ICONS.book}遺贈稅法 §22</button>
        </div>

        ${activeCase.hasPolicySwitch ? `
          <div class="control-row">
            <div class="control-top">
              <label for="optPolicy">3. 調整高齡保單為合規預留稅源架構</label>
              <input type="checkbox" id="optPolicy" ${sandboxOptions.restructurePolicy ? 'checked' : ''} />
            </div>
            <div class="control-help">事前採合規保障型壽險：移出遺產計稅 700 萬並增加 700 萬可用現金稅源。</div>
            <button class="law-link" data-law="tw-mof-substance-tax">${ICONS.book}保單實質課稅態樣</button>
          </div>
        ` : ''}

        ${activeCase.hasCompanySwitch ? `
          <div class="control-row">
            <div class="control-top">
              <label for="optClosed">3. 導入閉鎖性公司與家族股權信託</label>
              <input type="checkbox" id="optClosed" ${sandboxOptions.enableClosedCompany ? 'checked' : ''} />
            </div>
            <div class="control-help">鎖住接班長子經營控制權，防範股權外流並兼顧未進公司次女之盈餘權益。</div>
            <button class="law-link" data-law="tw-company-closed">${ICONS.book}公司法閉鎖性專節</button>
          </div>
        ` : ''}

        <div class="control-row">
          <div class="control-top">
            <label for="optAlloc">4. 改採顧問建議之「合規遺囑分配方案」</label>
            <input type="checkbox" id="optAlloc" ${sandboxOptions.enableAdvisorAllocation ? 'checked' : ''} />
          </div>
          <div class="control-help">補足次女特留分底線（${fmtWan(reserved.floorPct)}%），預防日後扣減訴訟與共有僵局。</div>
          <button class="law-link" data-law="tw-civil-art1223">${ICONS.book}民法 §1223 特留分</button>
        </div>

        <div style="margin-top:20px;padding-top:16px;border-top:1px solid var(--border);">
          <h4 style="margin:0 0 10px;font-family:var(--font-serif);font-size:18px;color:var(--navy-deep);">家族 PM 跨專業落地派工清單</h4>
          <div id="sandboxDispatchList">${renderDispatchHtml(dispatch)}</div>
        </div>
      </div>

      <div id="sandboxResultsCol">${renderResultsColHtml({
        activeCase,
        baseline,
        complete,
        display,
        missingDocDelta,
        reserved,
        savedWan
      })}</div>
    </div>

    <div style="margin-top:24px;">
      <button class="btn btn-outline" id="backAuditBtn">返回階段 2 本機 AI 法稅稽核</button>
    </div>
  `;

  container.querySelectorAll('[data-law]').forEach(btn => {
    btn.onclick = () => drawer.openLaw(btn.dataset.law);
  });

  const bindCheck = (id, key) => {
    const el = container.querySelector(`#${id}`);
    if (el) el.onchange = () => store.setSandboxOption(key, el.checked);
  };
  bindCheck('optSpouse', 'enableSpouseClaim');
  bindCheck('optPolicy', 'restructurePolicy');
  bindCheck('optClosed', 'enableClosedCompany');
  bindCheck('optAlloc', 'enableAdvisorAllocation');

  const giftEl = container.querySelector('#optGift');
  if (giftEl) giftEl.oninput = () => store.setSandboxOption('annualGiftYears', Number(giftEl.value));

  const applyAll = container.querySelector('#applyAllBtn');
  if (applyAll) applyAll.onclick = () => store.applyAdvisorPreset(activeCase);
  const resetBtn = container.querySelector('#resetOptBtn');
  if (resetBtn) resetBtn.onclick = () => store.resetSandbox();
  const fixBtn = container.querySelector('#fixMissingBtn');
  if (fixBtn) fixBtn.onclick = () => store.clearMissingDocs();
  const backBtn = container.querySelector('#backAuditBtn');
  if (backBtn) backBtn.onclick = () => store.setStage('audit');
}
