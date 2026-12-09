import { ICONS, fmtWan, escapeHtml } from '../ui/icons.js';
import { calculateEstateScenario } from '../domain/tax-engine.js';
import { evaluateReservedShares, rebalanceCustomShares } from '../domain/reserved-share.js';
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

export function canPatchReservedHeirsInPlace(reservedCard, heirSig) {
  return Boolean(
    reservedCard &&
      reservedCard.dataset &&
      reservedCard.dataset.heirSig === heirSig &&
      reservedCard.querySelector('#reservedHeirsList')
  );
}

function getHeirSig(reserved) {
  return `${reserved.heirs.map(h => h.id).join(',')}|${reserved.missingIntentDoc ? 'miss' : 'ok'}|${
    reserved.noChildrenWithSpouse ? 'nochild' : 'haschild'
  }`;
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
        案例試算與公式採用<strong>手上文件試算 ${fmtWan(reported.taxWan)} 萬元</strong>（${reported.rateLabel} 級距），與全件補齊基準 <strong>${fmtWan(complete.taxWan)} 萬元</strong>相差 <strong>${missingDocDelta.taxDiffWan > 0 ? '+' : ''}${fmtWan(missingDocDelta.taxDiffWan)} 萬元</strong>。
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

function renderTaxCardInnerHtml({ activeCase, baseline, complete, display, missingDocDelta, savedWan, formulaOpen = true }) {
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
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:14px;">
      <h3 style="margin:0;font-size:21px;color:var(--navy-deep);">案例試算</h3>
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
  `;
}

function renderReservedBadgeInner(reserved) {
  if (reserved.missingIntentDoc) {
    return `${ICONS.alert}缺分配意願・法定均分試算`;
  }
  return reserved.violated ? `${ICONS.alert}侵害特留分` : `${ICONS.check}符合民法底線`;
}

function getReservedBadgeClass(reserved) {
  if (reserved.missingIntentDoc) return 'badge badge-gold';
  return `badge ${reserved.violated ? 'badge-danger' : 'badge-ok'}`;
}

function renderReservedCardInnerHtml(reserved) {
  const canDrag = !reserved.missingIntentDoc && reserved.heirs.length > 1;
  const activeMode = reserved.allocationSource;

  return `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;gap:8px;flex-wrap:wrap;">
      <h3 id="reservedTitle" style="margin:0;font-size:19px;color:var(--navy-deep);">特留分合規檢核（市價淨值 ${fmtWan(reserved.marketNetWan)} 萬）</h3>
      <span id="reservedBadge" class="${getReservedBadgeClass(reserved)}">${renderReservedBadgeInner(reserved)}</span>
    </div>

    ${!reserved.missingIntentDoc ? `
      <div class="alloc-mode-bar" role="group" aria-label="遺產分配方案模式">
        <button type="button" class="alloc-mode-btn ${activeMode === 'initial' ? 'active' : ''}" data-alloc-mode="initial">長輩原意</button>
        <button type="button" class="alloc-mode-btn ${activeMode === 'advisor' ? 'active' : ''}" data-alloc-mode="advisor">顧問合規方案</button>
        <button type="button" class="alloc-mode-btn ${activeMode === 'statutory' ? 'active' : ''}" data-alloc-mode="statutory">法定應繼分均分</button>
        ${activeMode === 'custom' ? `<span class="badge badge-navy" id="customModeTag">自訂聯動比例（總和 100%）</span>` : `<span id="customModeTag"></span>`}
      </div>
    ` : `
      <div class="callout callout-gold" style="margin-bottom:12px;padding:10px 14px;font-size:13px;">
        ${ICONS.alert}
        <div><strong>特留分排查盲區：</strong>階段 1 已反選「分配意願書」，系統目前改依法定應繼分均分呈現，無法檢核長輩實際偏重分配是否侵害特留分。</div>
      </div>
    `}

    ${reserved.noChildrenWithSpouse ? `
      <div class="callout callout-navy" style="margin-bottom:12px;padding:10px 14px;font-size:12.5px;">
        ${ICONS.shield}
        <div><strong>無子女試算說明：</strong>目前以配偶單獨繼承（特留分 50%）呈現；若尚有父母或兄弟姊妹健在，依民法 §1138 須依法共同繼承。</div>
      </div>
    ` : ''}

    <p id="reservedFloorDesc" style="font-size:13px;color:var(--ink-muted);margin:0 0 12px;">
      金色垂直線為法定特留分底線（${fmtWan(reserved.floorPct)}% ＝ ${fmtWan(reserved.floorWan)} 萬元）${canDrag ? '，拖拉下方滑桿即時聯動試算（總和恆為 100%）' : ''}：
    </p>

    <div id="reservedHeirsList">
      ${reserved.heirs
        .map(
          h => `
        <div class="heir-row" data-heir-row="${escapeHtml(h.id)}">
          <div style="display:flex;justify-content:space-between;font-size:13.5px;gap:8px;">
            <span>
              ${escapeHtml(h.label)}
              <strong data-heir-status style="color:var(--danger);">${h.violated ? '（低於底線）' : ''}</strong>
            </span>
            <span class="num" data-heir-amount><strong>${fmtWan(h.assignedWan)} 萬</strong>（${fmtWan(h.pct)}%）</span>
          </div>
          <div class="share-track">
            <div class="share-fill ${h.violated ? 'danger' : ''}" data-heir-fill style="width:${Math.min(100, h.pct)}%;"></div>
            <div class="share-floor" data-heir-floor style="left:${reserved.floorPct}%;"></div>
          </div>
          ${canDrag ? `
            <input
              type="range"
              class="heir-slider"
              data-heir-slider="${escapeHtml(h.id)}"
              aria-label="${escapeHtml(h.label)}分配比例百分比"
              min="0"
              max="100"
              step="1"
              value="${Math.round(h.pct)}"
            />
          ` : ''}
        </div>
      `
        )
        .join('')}
    </div>
  `;
}

function bindReservedControls(reservedCard, { activeCase, store }) {
  reservedCard.querySelectorAll('[data-alloc-mode]').forEach(btn => {
    btn.onclick = () => store.setAllocationMode(btn.dataset.allocMode);
  });

  reservedCard.querySelectorAll('[data-heir-slider]').forEach(slider => {
    slider.oninput = () => {
      const changedId = slider.dataset.heirSlider;
      const newPct = Number(slider.value);
      const liveReserved = evaluateReservedShares(
        activeCase,
        store.getActiveSandboxOptions(),
        store.getActiveMissingDocs(),
        store.getActiveFamilyOverrides()
      );
      const currentShares = {};
      const heirIds = [];
      for (const h of liveReserved.heirs) {
        currentShares[h.id] = h.pct;
        heirIds.push(h.id);
      }
      const nextShares = rebalanceCustomShares(currentShares, changedId, newPct, heirIds);
      store.setCustomShares(nextShares);
    };
  });
}

function patchReservedCardInPlace(reservedCard, reserved) {
  const titleEl = reservedCard.querySelector('#reservedTitle');
  if (titleEl) {
    titleEl.textContent = `特留分合規檢核（市價淨值 ${fmtWan(reserved.marketNetWan)} 萬）`;
  }
  const badgeEl = reservedCard.querySelector('#reservedBadge');
  if (badgeEl) {
    badgeEl.className = getReservedBadgeClass(reserved);
    badgeEl.innerHTML = renderReservedBadgeInner(reserved);
  }
  const floorDesc = reservedCard.querySelector('#reservedFloorDesc');
  const canDrag = !reserved.missingIntentDoc && reserved.heirs.length > 1;
  if (floorDesc) {
    floorDesc.textContent = `金色垂直線為法定特留分底線（${fmtWan(reserved.floorPct)}% ＝ ${fmtWan(reserved.floorWan)} 萬元）${canDrag ? '，拖拉下方滑桿即時聯動試算（總和恆為 100%）' : ''}：`;
  }

  reservedCard.querySelectorAll('[data-alloc-mode]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.allocMode === reserved.allocationSource);
  });
  const customTag = reservedCard.querySelector('#customModeTag');
  if (customTag) {
    if (reserved.allocationSource === 'custom') {
      customTag.className = 'badge badge-navy';
      customTag.textContent = '自訂聯動比例（總和 100%）';
    } else {
      customTag.className = '';
      customTag.textContent = '';
    }
  }

  const activeEl = typeof document !== 'undefined' ? document.activeElement : null;
  for (const h of reserved.heirs) {
    const row = reservedCard.querySelector(`[data-heir-row="${h.id}"]`);
    if (!row) continue;
    const statusEl = row.querySelector('[data-heir-status]');
    if (statusEl) statusEl.textContent = h.violated ? '（低於底線）' : '';
    const amountEl = row.querySelector('[data-heir-amount]');
    if (amountEl) amountEl.innerHTML = `<strong>${fmtWan(h.assignedWan)} 萬</strong>（${fmtWan(h.pct)}%）`;
    const fillEl = row.querySelector('[data-heir-fill]');
    if (fillEl) {
      fillEl.style.width = `${Math.min(100, h.pct)}%`;
      fillEl.classList.toggle('danger', Boolean(h.violated));
    }
    const floorEl = row.querySelector('[data-heir-floor]');
    if (floorEl) floorEl.style.left = `${reserved.floorPct}%`;
    const slider = row.querySelector('[data-heir-slider]');
    if (slider && activeEl !== slider) {
      slider.value = String(Math.round(h.pct));
    }
  }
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
  const reserved = evaluateReservedShares(activeCase, sandboxOptions, missingDocs, familyOverrides);
  const dispatch = buildDispatchChecklist(activeCase, sandboxOptions, familyOverrides, reserved);
  const savedWan = round2(baseline.taxWan - complete.taxWan);
  const heirSig = getHeirSig(reserved);

  const spouseHelpHtml = !family.hasSpouse
    ? '<span style="color:var(--ink-muted);font-weight:700;">目前設定為「無生存配偶」，依法不適用民法 §1030-1 剩餘財產差額分配請求權。</span>'
    : missingDocDelta.missingHouseholdDoc
      ? '<span style="color:var(--danger);font-weight:700;">目前漏交戶籍謄本，手上文件試算暫無法主張 §1030-1（補交戶籍後即生效）。</span>'
      : `生存配偶依法請求婚後財產差額一半（目前配偶婚後財產 ${fmtWan(family.spouseMaritalWan)} 萬），合法自遺產總額扣除。`;

  const allocHelpText = reserved.missingIntentDoc
    ? '目前漏交分配意願書，右側改依法定應繼分均分試算。'
    : `確保全體 ${reserved.heirs.length} 位繼承人皆符合法定特留分底線（${fmtWan(reserved.floorPct)}%），預防扣減訴訟與共有僵局。`;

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
    container.querySelector('#optSpouseHelp').innerHTML = spouseHelpHtml;
    const giftEl = container.querySelector('#optGift');
    if (Number(giftEl.value) !== sandboxOptions.annualGiftYears) {
      giftEl.value = String(sandboxOptions.annualGiftYears);
    }
    container.querySelector('#optGiftLabel').textContent =
      `${sandboxOptions.annualGiftYears} 年（移轉 ${fmtWan(display.actualGiftWan)} 萬）`;
    container.querySelector('#caseGiftCap').hidden = !display.giftLimitReached;
    syncCheck('optClosed', sandboxOptions.enableClosedCompany);
    syncCheck('optAlloc', reserved.allocationSource === 'advisor', reserved.missingIntentDoc);

    const allocHelp = container.querySelector('#optAllocHelp');
    if (allocHelp) allocHelp.textContent = allocHelpText;

    const dispatchEl = container.querySelector('#sandboxDispatchList');
    if (dispatchEl) dispatchEl.innerHTML = renderDispatchHtml(dispatch);

    const taxCard = container.querySelector('#sandboxTaxCard');
    if (taxCard) {
      const detailsEl = taxCard.querySelector('#formulaDetails');
      const formulaOpen = detailsEl ? detailsEl.open : true;
      taxCard.innerHTML = renderTaxCardInnerHtml({
        activeCase,
        baseline,
        complete,
        display,
        missingDocDelta,
        savedWan,
        formulaOpen
      });
    }

    const reservedCard = container.querySelector('#sandboxReservedCard');
    if (reservedCard) {
      if (canPatchReservedHeirsInPlace(reservedCard, heirSig)) {
        patchReservedCardInPlace(reservedCard, reserved);
      } else {
        reservedCard.dataset.heirSig = heirSig;
        reservedCard.innerHTML = renderReservedCardInnerHtml(reserved);
        bindReservedControls(reservedCard, { activeCase, store });
      }
    }
    return;
  }

  const formulaOpen = container.querySelector('#formulaDetails')?.open ?? container.dataset.caseFormulaOpen !== 'false';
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
          <p class="control-help" id="caseGiftCap" ${display.giftLimitReached ? '' : 'hidden'}>已達案例的可贈與資產上限，增加年數不會再增加移轉金額。</p>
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
            <input type="checkbox" id="optAlloc" ${reserved.allocationSource === 'advisor' ? 'checked' : ''} ${reserved.missingIntentDoc ? 'disabled' : ''} />
          </div>
          <div class="control-help" id="optAllocHelp">${escapeHtml(allocHelpText)}</div>
          <button class="law-link" data-law="tw-civil-art1223">${ICONS.book}民法 §1223 特留分</button>
        </div>

        <div style="margin-top:20px;padding-top:16px;border-top:1px solid var(--border);">
          <h4 style="margin:0 0 10px;font-family:var(--font-serif);font-size:18px;color:var(--navy-deep);">家族 PM 跨專業落地派工清單</h4>
          <div id="sandboxDispatchList">${renderDispatchHtml(dispatch)}</div>
        </div>
      </div>

      <div id="sandboxResultsCol">
        <div class="panel" id="sandboxTaxCard" style="margin-bottom:20px;">
          ${renderTaxCardInnerHtml({ activeCase, baseline, complete, display, missingDocDelta, savedWan, formulaOpen })}
        </div>

        <div class="panel" id="sandboxReservedCard" data-heir-sig="${escapeHtml(heirSig)}" style="margin-bottom:18px;">
          ${renderReservedCardInnerHtml(reserved)}
        </div>

        <div class="callout callout-gold" style="margin-bottom:0;">
          ${ICONS.shield}
          <div><strong>法律與 AI 邊界聲明：</strong>${activeCase.disclaimer}</div>
        </div>
      </div>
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
  container.querySelector('#optGift').oninput = event =>
    store.setSandboxOption('annualGiftYears', Number(event.target.value));
  container.querySelector('#resetOptBtn').onclick = () => store.resetSandbox();
  bindCheck('optClosed', 'enableClosedCompany');
  bindCheck('optAlloc', 'enableAdvisorAllocation');

  const reservedCard = container.querySelector('#sandboxReservedCard');
  if (reservedCard) bindReservedControls(reservedCard, { activeCase, store });

  const applyAll = container.querySelector('#applyAllBtn');
  if (applyAll) applyAll.onclick = () => store.applyAdvisorPreset(activeCase);
  const fixBtn = container.querySelector('#fixMissingBtn');
  if (fixBtn) fixBtn.onclick = () => store.clearMissingDocs();
}

export function renderSandboxFooter(container, aiModal) {
  container.innerHTML = `
    <div style="margin-top:24px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
      <a class="btn btn-outline" href="#/audit">返回階段 2 本機 AI 法稅稽核</a>
      <button type="button" class="btn btn-outline btn-sm" data-stage-ai>
        ${ICONS.cpu}本階段 AI 落地深化
      </button>
    </div>
    <aside class="panel" aria-label="顧問接洽" style="margin-top:24px;">
      <p style="margin:0 0 8px;">有更多傳承規劃問題？歡迎聯絡我們。</p>
      <details id="advisorContact">
        <summary class="btn btn-outline btn-sm">聯絡我們</summary>
        <p class="control-help" style="margin-bottom:0;">接洽流程示意：後續由真人顧問接洽，專業諮詢依服務內容收費。</p>
      </details>
    </aside>`;
  container.querySelector('[data-stage-ai]').onclick = () => aiModal.openStage('sandbox');
}
