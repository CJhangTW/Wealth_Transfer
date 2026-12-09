# AI 流程差異與企業落地藍圖介面 Implementation Plan

> **歷史紀錄**。保留 AI 流程說明與企業落地藍圖的原始實作安排及勾選狀態。結案時的文件狀態及驗算結果見[文件索引](../../README.md)。

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在不破壞既有關鍵互動與律所極簡閱讀節奏的前提下，於三階段工作區新增「本階段 AI 落地深化」懸浮視窗，並將頁尾 `#roles` 升級為 3 分頁整合面板（傳統 vs. AI 流程差異、Demo → 企業落地藍圖、AI 與專家分工邊界）。

**Architecture:** 將所有純資料與狀態輔助函數集中於零 DOM 依賴的 `site/js/domain/ai-blueprint-content.js` 供 Node 單測與瀏覽器共用；懸浮視窗由 `site/js/ui/ai-modal.js` 統一管理焦點、`Esc` 與遮罩關閉，底部三分頁由 `site/js/features/governance-band.js` 驅動並接受懸浮視窗跨區跳轉。全案維持原生 HTML5/CSS3/Vanilla ESM 與嚴格 CSP（零 inline script、零外部依賴）。

**Tech Stack:** Native HTML5, CSS3, Vanilla ECMAScript Modules, Node 22 built-in `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-08-ai-workflow-blueprint-ui-design.md`

## Global Constraints

- 純靜態零建置（無 npm 套件、無建置工具、零 inline script 符合 `site/_headers` 嚴格 CSP）。
- 100% 台灣繁體中文、0 emoji（所有圖示僅使用 `site/js/ui/icons.js` 內建 SVG）。
- Legal Services 視覺系統：深海軍藍 `#152A47`/`#1E3A5F`、霧金 `#C8A23E`、霧灰 `#F7F9FC`、高對比與 `:focus-visible` 金色外框、支援 `prefers-reduced-motion`。
- 誠實區分「4 天 MVP 已實作」與「企業落地補強」，絕不出現創業定價推銷或虛報未實作功能。
- 不得破壞既有 `site/js/domain/` 算稅／特留分引擎與 35 項自動化測試基準。

## Review Focus

1. 呼叫 `getStageAiDeepDive('unknown')` 或空值時，不得拋錯或開啟空白懸浮視窗，須安全回傳 `null` 並忽略開啟。
2. 呼叫 `normalizeGovernanceTab('invalid')` 或空值時，須穩定降級回預設 `'comparison'` 分頁，不使底部面板空白。
3. 懸浮視窗開啟時應移焦至關閉鈕、按 `Esc` 或點擊背景遮罩即關閉並還原焦點至原觸發按鈕；在階段 3 觸發開啟／關閉不得破壞既有的原地局部更新（`canPatchSandboxInPlace`）。
4. 所有動態注入懸浮視窗與底部面板之字串皆須經 `escapeHtml()` 跳脫，且內容不得包含未遮罩台灣個資或 emoji。
5. 點擊懸浮視窗內「查看完整 Demo → 企業落地藍圖」時，須先關閉懸浮視窗、切換底部面板至 `'roadmap'` 分頁並捲動至 `#roles`。

---

## File Structure

- Create: `site/js/domain/ai-blueprint-content.js` — 三階段 AI 深化說明資料、a～d 傳統 vs. AI 對照資料、Demo → 企業落地三步驟資料、以及 `getStageAiDeepDive()`／`normalizeGovernanceTab()` 純函數。
- Create: `site/js/ui/ai-modal.js` — 共用懸浮視窗控制器（`createAiModal(overlayEl, dialogEl, { onJumpBlueprint })`），含 `Esc`、遮罩關閉與焦點還原。
- Create: `site/js/features/governance-band.js` — `#roles` 霧灰區三分頁互動渲染器（`renderGovernanceBand(container, { activeTab, onSelectTab })`），整合 Tab 1 對照、Tab 2 企業落地藍圖、Tab 3 既有 4 角色卡。
- Modify: `site/js/ui/icons.js` — 新增 `cpu` 與 `layers` 兩個極簡線條 SVG 圖示。
- Modify: `site/index.html` — 更新導覽列「架構與落地藍圖」、將 `#roles` 改為動態掛載容器 `#governanceBand`、新增 `#aiModalOverlay` 懸浮視窗容器。
- Modify: `site/css/style.css` — 補齊懸浮視窗（`.modal-overlay`、`.ai-modal`）、三分頁對照表與 3 欄落地藍圖卡片之響應式樣式。
- Modify: `site/js/features/collect.js`, `site/js/features/agent-audit.js`, `site/js/features/advisor-sandbox.js`, `site/js/main.js` — 在階段 1～3 加入「本階段 AI 落地深化」按鈕並接線 `aiModal` 與 `governanceBand`。
- Create: `tests/ai-blueprint.test.mjs` — 驗證純資料契約、未知鍵容錯、無 PII／無 emoji 規範與跳轉狀態。

---

### Task 1: 建立純資料與解析層 `ai-blueprint-content.js` 並補齊單元測試

**Files:**
- Create: `site/js/domain/ai-blueprint-content.js`
- Create: `tests/ai-blueprint.test.mjs`

**Interfaces:**
- Consumes: `site/js/domain/pii-gateway.js` (`detectUnmaskedPii` in test only)
- Produces:
  - `STAGE_AI_DEEPDIVES`: `Record<'collect'|'audit'|'sandbox', { stageKey, kicker, title, summary, mvpLabel, mvpItems: string[], enterpriseLabel, enterpriseItems: Array<{ title, layer, detail }>, targetGovernanceTab: 'comparison'|'roadmap'|'roles' }>`
  - `WORKFLOW_COMPARISON_ROWS`: `Array<{ stepCode: 'a'|'b'|'c'|'d', stepTitle, traditional, aiEnabled, techLayers: Array<{ label, tone: 'deterministic'|'local'|'frontier' }> }>`
  - `ENTERPRISE_ROADMAP_STEPS`: `Array<{ phase, statusBadge, statusTone: 'ok'|'gold'|'navy', title, subtitle, bullets: string[] }>`
  - `ROLE_BOUNDARY_CARDS`: `Array<{ iconKey, title, subtitle, description }>`
  - `getStageAiDeepDive(stageKey)` → object or `null`
  - `normalizeGovernanceTab(tabKey)` → `'comparison' | 'roadmap' | 'roles'`

- [ ] **Step 1: Write the failing test in `tests/ai-blueprint.test.mjs`**

```javascript
import test from 'node:test';
import assert from 'node:assert/strict';
import { detectUnmaskedPii } from '../site/js/domain/pii-gateway.js';
import {
  STAGE_AI_DEEPDIVES,
  WORKFLOW_COMPARISON_ROWS,
  ENTERPRISE_ROADMAP_STEPS,
  ROLE_BOUNDARY_CARDS,
  getStageAiDeepDive,
  normalizeGovernanceTab
} from '../site/js/domain/ai-blueprint-content.js';

test('getStageAiDeepDive covers collect/audit/sandbox and returns null for unknown keys', () => {
  for (const key of ['collect', 'audit', 'sandbox']) {
    const item = getStageAiDeepDive(key);
    assert.ok(item, `missing deep dive for ${key}`);
    assert.equal(item.stageKey, key);
    assert.ok(item.mvpItems.length >= 2);
    assert.ok(item.enterpriseItems.length >= 2);
    assert.equal(normalizeGovernanceTab(item.targetGovernanceTab), item.targetGovernanceTab);
  }
  assert.equal(getStageAiDeepDive('unknown'), null);
  assert.equal(getStageAiDeepDive(''), null);
  assert.equal(getStageAiDeepDive(null), null);
});

test('normalizeGovernanceTab accepts comparison/roadmap/roles and falls back to comparison', () => {
  assert.equal(normalizeGovernanceTab('comparison'), 'comparison');
  assert.equal(normalizeGovernanceTab('roadmap'), 'roadmap');
  assert.equal(normalizeGovernanceTab('roles'), 'roles');
  assert.equal(normalizeGovernanceTab('bad-tab'), 'comparison');
  assert.equal(normalizeGovernanceTab(''), 'comparison');
});

test('workflow comparison covers a-d, roadmap has 3 phases, roles has 4 cards, zero PII and zero emoji', () => {
  assert.deepEqual(
    WORKFLOW_COMPARISON_ROWS.map(r => r.stepCode),
    ['a', 'b', 'c', 'd']
  );
  assert.equal(ENTERPRISE_ROADMAP_STEPS.length, 3);
  assert.equal(ROLE_BOUNDARY_CARDS.length, 4);

  const serialized = JSON.stringify({
    STAGE_AI_DEEPDIVES,
    WORKFLOW_COMPARISON_ROWS,
    ENTERPRISE_ROADMAP_STEPS,
    ROLE_BOUNDARY_CARDS
  });
  assert.deepEqual(detectUnmaskedPii(serialized), []);
  assert.equal(/\p{Extended_Pictographic}/u.test(serialized), false, 'must not contain emoji');
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/ai-blueprint.test.mjs`
Expected: FAIL with `ERR_MODULE_NOT_FOUND` for `site/js/domain/ai-blueprint-content.js`.

- [ ] **Step 3: Implement `site/js/domain/ai-blueprint-content.js`**

依據規格書撰寫繁體中文結構化資料與 `getStageAiDeepDive(stageKey)`、`normalizeGovernanceTab(tabKey)`：
- `STAGE_AI_DEEPDIVES` 涵蓋 `collect`、`audit`、`sandbox`，每階段區分「4 天 MVP 已完成主體」與「企業落地周邊 AI 補強（OCR、地端 VLM 原始文件↔填報雙向核對、跨文件缺件反推、法規爬蟲×前沿篩選、去識別化前沿模型處置判讀與年度漂移複檢）」。
- `WORKFLOW_COMPARISON_ROWS` 涵蓋 `a`～`d` 四段傳統 vs. AI 對照與三層技術徽章。
- `ENTERPRISE_ROADMAP_STEPS` 涵蓋 3 階段：「4 天 MVP 核心主體（已驗證）」「Phase 1｜周邊 OCR／VLM 與私雲推理補強」「Phase 2｜法規前沿篩選與執業系統閉環」。
- `ROLE_BOUNDARY_CARDS` 完整保留既有 4 張角色卡內容。

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/ai-blueprint.test.mjs`
Expected: 3 / 3 PASS.

- [ ] **Step 5: Commit**

```powershell
git add site/js/domain/ai-blueprint-content.js tests/ai-blueprint.test.mjs
git commit -m "feat(blueprint): 建立 AI 流程對照、企業落地藍圖與三階段深化純資料模組"
```

---

### Task 2: 實作懸浮視窗 `ai-modal.js`、底部三分頁 `governance-band.js` 與樣式

**Files:**
- Modify: `site/js/ui/icons.js`
- Create: `site/js/ui/ai-modal.js`
- Create: `site/js/features/governance-band.js`
- Modify: `site/index.html`
- Modify: `site/css/style.css`
- Test: `tests/ai-blueprint.test.mjs`

**Interfaces:**
- Consumes: `site/js/domain/ai-blueprint-content.js` (`getStageAiDeepDive`, `normalizeGovernanceTab`, `WORKFLOW_COMPARISON_ROWS`, `ENTERPRISE_ROADMAP_STEPS`, `ROLE_BOUNDARY_CARDS`), `site/js/ui/icons.js` (`ICONS`, `escapeHtml`)
- Produces:
  - `ICONS.cpu`, `ICONS.layers` in `site/js/ui/icons.js`
  - `renderStageAiModalHtml(payload)` and `createAiModal(overlayEl, dialogEl, { onJumpBlueprint })` in `site/js/ui/ai-modal.js` (methods: `openStage(stageKey)`, `close()`)
  - `renderGovernanceBand(container, { activeTab, onSelectTab })` in `site/js/features/governance-band.js`

- [ ] **Step 1: Add failing tests for modal HTML rendering & XSS safety in `tests/ai-blueprint.test.mjs`**

```javascript
import { renderStageAiModalHtml } from '../site/js/ui/ai-modal.js';

test('renderStageAiModalHtml renders MVP + enterprise sections and escapes HTML safely', () => {
  const html = renderStageAiModalHtml(getStageAiDeepDive('collect'));
  assert.ok(html.includes('4 天 MVP'));
  assert.ok(html.includes('VLM'));
  assert.ok(html.includes('id="closeAiModalBtn"'));
  assert.ok(html.includes('id="jumpBlueprintBtn"'));

  const escaped = renderStageAiModalHtml({
    ...getStageAiDeepDive('collect'),
    title: '<script>alert(1)</script>'
  });
  assert.equal(escaped.includes('<script>'), false);
  assert.ok(escaped.includes('&lt;script&gt;'));
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/ai-blueprint.test.mjs`
Expected: FAIL with `ERR_MODULE_NOT_FOUND` for `site/js/ui/ai-modal.js`.

- [ ] **Step 3: Implement `icons.js` additions, `ai-modal.js`, `governance-band.js`, `index.html`, and `style.css`**

1. 在 `site/js/ui/icons.js` 加入 `cpu` 與 `layers` 兩個 SVG 圖示（0 emoji）。
2. 建立 `site/js/ui/ai-modal.js`：
   - `renderStageAiModalHtml(payload)` 以 `escapeHtml()` 跳脫所有文字，呈現「4 天 MVP 已完成主體骨架」與「企業落地周邊 AI 補強」雙區塊，底部提供 `查看完整 Demo → 企業落地藍圖`（`#jumpBlueprintBtn`）與 `關閉`（`#closeAiModalBtn`）。
   - `createAiModal(overlayEl, dialogEl, { onJumpBlueprint })`：處理 `openStage(stageKey)`（若 `getStageAiDeepDive` 回傳 `null` 則直接 return）、開啟時保存 `document.activeElement` 並聚焦 `#closeAiModalBtn`、`Esc` 與點遮罩關閉並還原焦點；點擊 `#jumpBlueprintBtn` 時先關閉並呼叫 `onJumpBlueprint(payload.targetGovernanceTab)`（預設 `'roadmap'`）。
3. 建立 `site/js/features/governance-band.js`：
   - `renderGovernanceBand(container, { activeTab = 'comparison', onSelectTab })` 透過 `normalizeGovernanceTab(activeTab)` 渲染 3 分頁（`role="tablist"`）：
     - Tab 1 `comparison`：a～d 精簡對照表＋技術分層徽章（確定性／地端 OCR・VLM／雲端前沿）。
     - Tab 2 `roadmap`：3 欄水平演進卡片（4 天 MVP 核心主體 → Phase 1 周邊文件 AI 與私雲推理 → Phase 2 法規前沿篩選與執業系統閉環）。
     - Tab 3 `roles`：保留既有 4 張 `.role-card`。
4. 更新 `site/index.html`：
   - 導覽列 `#roles` 連結文案更新為 `架構與落地藍圖`。
   - `#roles` 區段標題更新為 `AI 流程優化、企業落地藍圖與專業邊界`，內部改為 `<div id="governanceBand"></div>`。
   - 頁面底部新增 `<div class="modal-overlay" id="aiModalOverlay" role="dialog" aria-modal="true" aria-label="本階段 AI 技術深化與企業落地說明"><div class="ai-modal" id="aiModalDialog"></div></div>`。
5. 更新 `site/css/style.css`：補齊 `.modal-overlay`、`.ai-modal`、`.gov-tabs`、`.compare-table`、`.roadmap-3`、`.layer-pill` 與行動裝置斷點樣式。

- [ ] **Step 4: Run tests to verify pass**

Run: `node --test tests/ai-blueprint.test.mjs`
Expected: 4 / 4 PASS.

- [ ] **Step 5: Commit**

```powershell
git add site/js/ui/icons.js site/js/ui/ai-modal.js site/js/features/governance-band.js site/index.html site/css/style.css tests/ai-blueprint.test.mjs
git commit -m "feat(ui): 實作 AI 深化懸浮視窗與頁尾架構落地三分頁面板"
```

---

### Task 3: 將「本階段 AI 落地深化」按鈕接入階段 1～3 與主程式，並完成全套驗證

**Files:**
- Modify: `site/js/features/collect.js`
- Modify: `site/js/features/agent-audit.js`
- Modify: `site/js/features/advisor-sandbox.js`
- Modify: `site/js/main.js`
- Modify: `docs/02-網站架構與前端規範.md`

**Interfaces:**
- Consumes: `createAiModal` (`site/js/ui/ai-modal.js`), `renderGovernanceBand` (`site/js/features/governance-band.js`)
- Produces: 三階段完整按鈕觸發（`aiModal.openStage('collect'|'audit'|'sandbox')`）與懸浮視窗一鍵跳轉 `#roles` 並切換至 `'roadmap'` 分頁。

- [ ] **Step 1: Wire `aiModal` and `governanceBand` in `site/js/main.js`**

- 維護 `let governanceTab = 'comparison';` 狀態與 `renderGovernance()` 函式。
- 初始化 `const aiModal = createAiModal(document.getElementById('aiModalOverlay'), document.getElementById('aiModalDialog'), { onJumpBlueprint: tab => { governanceTab = tab || 'roadmap'; renderGovernance(); document.getElementById('roles')?.scrollIntoView({ behavior: 'smooth' }); } });`。
- 將 `aiModal` 傳入 `renderCollectStage`、`renderAgentAuditStage`、`renderAdvisorSandboxStage`。

- [ ] **Step 2: Add compact 「本階段 AI 落地深化」 button to Stage 1, Stage 2, Stage 3**

- `site/js/features/collect.js`：於頂部操作列右側加入 `<button class="btn btn-outline btn-sm" id="stageAiDeepDiveBtn">${ICONS.cpu}本階段 AI 落地深化</button>`，點擊呼叫 `aiModal?.openStage('collect')`。
- `site/js/features/agent-audit.js`：於四步驟分頁列上方補上精簡工具列右側放置同款按鈕，點擊呼叫 `aiModal?.openStage('audit')`。
- `site/js/features/advisor-sandbox.js`：於沙盤底部返回列右側放置同款按鈕（不影響 `#sandboxResultsCol` 與滑桿原地更新 DOM 結構），點擊呼叫 `aiModal?.openStage('sandbox')`。

- [ ] **Step 3: Sync module list in `docs/02-網站架構與前端規範.md`**

補充記錄 `ai-blueprint-content.js`、`ai-modal.js`、`governance-band.js`。

- [ ] **Step 4: Run full validation, all unit tests, and JS syntax check**

Run:
```powershell
node agents/scripts/validate-and-publish.mjs; if ($LASTEXITCODE -ne 0) { exit 1 }; node --test tests/*.test.mjs; if ($LASTEXITCODE -ne 0) { exit 1 }; Get-ChildItem -Recurse site/js -Filter *.js | ForEach-Object { node --check $_.FullName; if ($LASTEXITCODE -ne 0) { exit 1 } }
```
Expected: `validate-and-publish.mjs` exit 0，全套測試 39 / 39 PASS，所有 JS 語法檢查通過。

- [ ] **Step 5: Commit**

```powershell
git add site/js/main.js site/js/features/collect.js site/js/features/agent-audit.js site/js/features/advisor-sandbox.js docs/02-網站架構與前端規範.md docs/superpowers/specs/2026-12-08-ai-workflow-blueprint-ui-design.md docs/superpowers/plans/2026-12-08-ai-workflow-blueprint-ui.md
git commit -m "feat(workflow): 串接三階段 AI 落地深化懸浮視窗與底部企業落地藍圖跳轉"
```
