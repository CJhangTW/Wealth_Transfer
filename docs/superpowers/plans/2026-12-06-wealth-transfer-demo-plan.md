# 台灣資產傳承顧問工作流網站 Implementation Plan（V1.1 在地化定案版）

> **歷史紀錄**。保留專案初期的實作安排及原始勾選狀態。結案時的文件狀態及驗算結果見[文件索引](../../README.md)。

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a modular, frontend-only interactive Taiwan wealth transfer advisory workflow demo (`site/index.html`) styled with the approved Legal Services (`Trust & Authority + Minimalism`, calibrated to `uupm.cc/demo/legal-services`) visual system, showcasing two 100% Taiwan-localized cases (Case A: Taipei 68M retiree family; Case B: Taiwan SME owner 98M family), backed by a Codex/Claude Code local AI Agent evidence pipeline (`agents/`, `cases/`) and a TDD-verified deterministic 2026 Taiwan estate tax & reserved-share engine (`site/js/domain/`, `tests/`).

**Architecture:** Unstructured document extraction, PII redaction, and legal red-flag auditing live in local per-case artifacts (`cases/<id>/01..04`) governed by `AGENTS.md` and `agents/prompts/`. A deterministic Node ESM validator/publisher (`agents/scripts/validate-and-publish.mjs`) blocks PII leaks or broken `sourceId` citations before exporting clean JSON bundles to `site/data/`. The zero-build Vanilla ESM frontend (`site/`) renders the stately deep-navy & antique-gold Legal Services experience and computes all 2026 Taiwan tax, §1030-1, missing-doc delta, and Civil Code §1223 reserved-share numbers deterministically via pure domain modules tested by both `node --test` and `tests/index.html`.

**Tech Stack:** Native HTML5, CSS3, Vanilla ECMAScript Modules (zero build tools, zero runtime CDN dependencies), native SVG charts, Node.js v22 (`node --test` + validation script), Python 3.11 (`python -m http.server` for local preview).

**Spec:** `docs/superpowers/specs/2026-12-06-wealth-transfer-demo-design.md`

---

## Global Constraints

- Pure static frontend deployment only: no live backend server, no database, no paid/cloud LLM API calls at runtime, no bundler required.
- Offline demo resilience: all CSS, SVG charts, SVG icons (0 emojis), and JSON data live under `site/`; optional Google Fonts degrade seamlessly offline.
- Approved Legal Services visual system: Deep Navy `#152A47` / `#1E3A5F`, Antique Gold `#C8A23E`, alternating White `#FFFFFF` & Mist `#F7F9FC` bands, centered Serif headings (`EB Garamond` + `Noto Serif TC`) with gold rules, `Lato` + `Noto Sans TC` body, `tabular-nums`, keyboard `:focus-visible`, `prefers-reduced-motion`, 0 emojis.
- 2026 (ROC 115) Taiwan Estate & Gift Tax constants: estate exemption `1333` (萬), spouse deduction `553`, adult child `56` each, funeral `138`, verified unpaid debt deducted in full (§17); brackets `<= 5621` at `10%`, `5621–11242` at `15%` (diff `281.05`), `> 11242` at `20%` (diff `843.15`); annual gift exemption `244` per donor.
- 100% Taiwan-localized domain copy: zero foreign/U.S. jargon (no RSU, no IRS Form 706-NA).
- Strict PII redaction: all sample names, IDs, parcel numbers, accounts, tax IDs, and policy numbers must be fictional and masked.
- Incremental team documentation (`docs/01`–`docs/05`): Both co-developers co-author `docs/01`–`docs/05` incrementally with confirmation; do not bulk-generate unconfirmed records.
- Git commit convention: 所有 Git commit 訊息一律使用**繁體中文**。

## Review Focus

1. **Unmasked PII leaking into published `site/data/`**: Real-format Taiwan National IDs (`[A-Z][12]\d{8}`), mobile phones (`09\d{8}`), or unmasked 12–16 digit account numbers must fail `validate-and-publish.mjs` before writing `site/data/`. *(Pinned in Task 2)*
2. **Broken or unofficial legal `sourceId` references**: Any red flag, audit step, or advisor note referencing an unknown `sourceId` or non-official URL must fail validation. *(Pinned in Task 2)*
3. **Aggressive gifting draining emergency cash or creating negative net assets / §1030-1**: Setting annual gift years to `10` (`2,440` 萬) when liquid Taiwan stock is smaller (Case A: `1,300` 萬; Case B: `1,200` 萬) must cap gifts at available liquid stock (never touching real estate, company equity, or cash), clamp §1030-1 at `>= 0`, and clamp net taxable estate at `>= 0`. *(Pinned in Task 4)*
4. **Combined missing-document toggle + strategy toggle**: Omitting Case A's `doc-a07` (2-yr gift `300` 萬 → tax delta `-30.0` 萬) or Case B's `doc-b06` (mortgage `500` 萬 → crosses `5,621` 萬 15% bracket, tax delta `+57.15` 萬) while toggling §1030-1 / gifting must compute both `complete` and `reported` scenarios cleanly with zero `NaN`. *(Pinned in Task 4)*
5. **Unknown URL hash or blocked `localStorage`**: Navigating to `#/nonexistent` or running where `localStorage` throws `SecurityError` must fall back cleanly to default stage (`collect`) and in-memory state without throwing. *(Pinned in Task 5)*

---

## File Structure

| Path | Responsibility |
| :--- | :--- |
| `AGENTS.md` | Root instructions for Codex / Claude Code local agent harness execution and Chinese commit convention |
| `agents/knowledge/legal-sources.json` | Single source of truth for verified 2026 Taiwan statutory articles and `law.moj.gov.tw` URLs |
| `agents/prompts/01-extract.md` .. `04-advisor-brief.md` | 4-stage SOP prompts for Codex / Claude Code local agent execution |
| `agents/scripts/validate-and-publish.mjs` | Deterministic contract, PII, `sourceId`, `sourceDocId` validator and `cases/` → `site/data/` publisher |
| `cases/case-a-taipei-retiree/01..04/*` | Case A (Taipei 68M retiree family) mock docs, extraction/PII log, legal-tax audit, advisor HITL brief |
| `cases/case-b-sme-owner/01..04/*` | Case B (Taiwan SME owner 98M family) mock docs, extraction/PII log, legal-tax audit, advisor HITL brief |
| `site/data/wealth-distribution.json` | DGBAS D1–D9 & quintile Taiwan household wealth dataset + threshold annotations |
| `site/data/legal-sources.json`, `case-*.json` | Published sanitized static bundles generated by `validate-and-publish.mjs` |
| `site/js/domain/tax-rules-2026.js` | Immutable 2026 (ROC 115) Taiwan Estate & Gift Tax constants and progressive brackets |
| `site/js/domain/tax-engine.js` | Pure deterministic calculation for Taiwan tax, §1030-1, conservative gifting cap, liquidity gap, missing-doc delta, formula breakdown |
| `site/js/domain/reserved-share.js` | Pure Civil Code §1144 / §1223 market-net-value reserved-share evaluator |
| `site/js/domain/dispatch-plan.js` | Pure Family PM cross-professional dispatch checklist generator (Lawyer / CPA / Corporate Legal / Scrivener & Trust Bank) |
| `site/js/core/content-loader.js` | Static JSON loader |
| `site/js/core/store.js` | Global app state (`activeCaseId`, `stage`, `agentStep`, `missingDocIds`, `sandboxOptions`) with safe `localStorage` fallback |
| `site/js/core/router.js` | Hash parser (`#/collect`, `#/audit`, `#/sandbox`) with safe fallback |
| `site/js/ui/icons.js`, `site/js/ui/citation-drawer.js` | Minimalist SVG icon library (0 emojis) + accessible slide-over legal/document drawer |
| `site/js/features/market-band.js` | Market proof cards, Gold-figure Case A/B selector cards, native SVG D1–D9 curve |
| `site/js/features/collect.js` | Stage 1 3-column document cards, mock原件 preview drawer, missing-document toggles |
| `site/js/features/agent-audit.js` | Stage 2 4-step Agent evidence replay, PII table, valuation table, clickable legal red flags, advisor HITL diff |
| `site/js/features/advisor-sandbox.js` | Stage 3 senior advisor live 2026 tax sandbox, formula breakdown, reserved-share bars, dispatch checklist, disclaimer |
| `site/index.html`, `site/css/style.css`, `site/js/main.js` | Formal Legal Services static app shell, styling, and bootstrap |
| `tests/*.test.mjs`, `tests/browser-suite.js`, `tests/index.html` | Automated Node (`node --test`) and browser-runnable verification suites |
| `README.md` | Project overview, local run commands, verification steps, and deployment guide |

---

### Task 1: Verified Taiwan Legal Source Registry, Wealth Distribution Data & Agent Harness SOPs

**Files:**
- Create: `AGENTS.md`
- Create: `agents/knowledge/legal-sources.json`
- Create: `agents/prompts/01-extract.md`
- Create: `agents/prompts/02-valuate.md`
- Create: `agents/prompts/03-legal-audit.md`
- Create: `agents/prompts/04-advisor-brief.md`
- Create: `site/data/wealth-distribution.json`
- Test: `tests/legal-sources.test.mjs`

**Interfaces:**
- Consumes: Spec sections 3, 5, 7.1
- Produces:
  - `agents/knowledge/legal-sources.json`: `{ version, sources: Record<sourceId, { id, jurisdiction: 'TW', statute, article, title, effectiveYear, summary, officialUrl }> }` containing IDs: `tw-egta-art10`, `tw-egta-art12-1`, `tw-egta-art15`, `tw-egta-art16-9`, `tw-mof-substance-tax`, `tw-egta-art17`, `tw-egta-art17-1`, `tw-egta-art22`, `tw-civil-art1030-1`, `tw-civil-art1144`, `tw-civil-art1223`, `tw-company-closed`, `tw-trust-act`.
  - `site/data/wealth-distribution.json`: `{ source, medianWan: 894, meanWan: 1638, gini: 0.606, top20MeanWan: 5133, top20SharePct: 62.68, deciles: [{ label, percentile, netWorthWan }], thresholds: [{ id, label, amountWan, colorToken }] }`.

- [ ] **Step 1: Write the failing test**

Create `tests/legal-sources.test.mjs` asserting all 13 required Taiwan `sourceId` entries exist with `https://law.moj.gov.tw/` official URLs and non-empty summaries, and `site/data/wealth-distribution.json` has 9 strictly increasing deciles (`D1=143` .. `D9=3391`, `D5=894`, `D8=2134`) and 3 thresholds (`2136`, `3000`, `5621`).

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/legal-sources.test.mjs`
Expected: FAIL (`ENOENT`).

- [ ] **Step 3: Author `agents/knowledge/legal-sources.json`, `site/data/wealth-distribution.json`, `AGENTS.md`, and `agents/prompts/01..04.md`**

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/legal-sources.test.mjs`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add AGENTS.md agents/knowledge/legal-sources.json agents/prompts/ site/data/wealth-distribution.json tests/legal-sources.test.mjs
git commit -m "feat: 新增台灣 115 年官方原始法源索引庫、財富分布資料與本地 Agent 作業規範"
```

---

### Task 2: Deterministic Case Contract Validator, PII Guard & Site Data Publisher

**Files:**
- Create: `agents/scripts/validate-and-publish.mjs`
- Test: `tests/validator.test.mjs`

**Interfaces:**
- Consumes: `agents/knowledge/legal-sources.json`
- Produces:
  - `detectUnmaskedPii(text: string) -> Array<{ type: string, match: string }>`
  - `validateCaseBundle(bundle: object, legalSources: object) -> { ok: boolean, errors: string[] }`
  - `buildCaseBundleFromDir(caseDir: string) -> object`
  - `publishAllCases({ rootDir?: string }) -> { published: string[], errors: string[] }`

- [ ] **Step 1: Write the failing test (Review Focus #1 & #2)**

Create `tests/validator.test.mjs` covering:
- Rejecting unmasked Taiwan National ID, mobile phone, and 12–16 digit account numbers while allowing masked values (`A123***789`, `004-****-8901`). *(Review Focus #1)*
- Rejecting broken `sourceId` references in red flags or advisor notes. *(Review Focus #2)*
- Rejecting assets/debts referencing unknown `sourceDocId`.
- Accepting a valid minimal case bundle.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/validator.test.mjs`
Expected: FAIL (`Cannot find module`).

- [ ] **Step 3: Implement `agents/scripts/validate-and-publish.mjs`**

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/validator.test.mjs`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add agents/scripts/validate-and-publish.mjs tests/validator.test.mjs
git commit -m "feat: 新增個案資料契約驗證、PII 脫敏阻擋與靜態資料發布腳本"
```

---

### Task 3: Case A (雙北退休 6,800 萬) & Case B (中小企業主 9,800 萬) Mock Documents & 4-Stage Evidence

**Files:**
- Create: `cases/case-a-taipei-retiree/01-raw-docs/manifest.json` + masked mock documents (`doc-a01`..`doc-a08`), `02-agent-extract/extracted.json`, `03-legal-audit/audit.json`, `04-advisor-brief/brief.json`
- Create: `cases/case-b-sme-owner/01-raw-docs/manifest.json` + masked mock documents (`doc-b01`..`doc-b07`), `02-agent-extract/extracted.json`, `03-legal-audit/audit.json`, `04-advisor-brief/brief.json`
- Generate: `site/data/case-a-taipei-retiree.json`, `site/data/case-b-sme-owner.json`, `site/data/legal-sources.json`
- Test: `tests/cases-publish.test.mjs`

**Interfaces:**
- Consumes: `agents/knowledge/legal-sources.json`, `agents/scripts/validate-and-publish.mjs`
- Produces: Validated `site/data/case-a-taipei-retiree.json` & `site/data/case-b-sme-owner.json` matching exact spec figures (Case A: `marketTotalWan=6800`, `taxable=4200`, toggleable `doc-a07` `300` 萬; Case B: `marketTotalWan=9800`, `taxable=7900`, debt `500` 萬 on toggleable `doc-b06`).

- [ ] **Step 1: Write the failing publish & integrity test**

Create `tests/cases-publish.test.mjs` asserting `publishAllCases()` succeeds with `0` errors and emits both `case-a-taipei-retiree` (8 docs, `doc-a07` toggleable) and `case-b-sme-owner` (7 docs, `doc-b06` toggleable), with zero PII findings and 100% valid `sourceId` references.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/cases-publish.test.mjs`
Expected: FAIL (missing case JSON manifests).

- [ ] **Step 3: Author Case A & Case B 4-stage files and run `node agents/scripts/validate-and-publish.mjs`**

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/cases-publish.test.mjs`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add cases/ site/data/ tests/cases-publish.test.mjs
git commit -m "feat: 新增雙台灣在地案例模擬資產文件與本地 Agent 四階段留存證據"
```

---

### Task 4: Deterministic 2026 Taiwan Estate Tax, Reserved-Share & Dispatch Engine (`site/js/domain/`)

**Files:**
- Create: `site/js/domain/tax-rules-2026.js`
- Create: `site/js/domain/tax-engine.js`
- Create: `site/js/domain/reserved-share.js`
- Create: `site/js/domain/dispatch-plan.js`
- Test: `tests/tax-engine.test.mjs`

**Interfaces:**
- Consumes: Published case JSON schema from Task 3
- Produces:
  - `calcTaiwanEstateTax(netTaxableWan: number) -> { taxWan: number, rateLabel: string, bracketText: string }`
  - `calculateEstateScenario(caseData, options?, missingDocIds?) -> { complete: ScenarioMetrics, reported: ScenarioMetrics, missingDocDelta: { hasMissingDocs: boolean, taxDiffWan: number, warnings: string[] } }`
  - `evaluateReservedShares(caseData, options?) -> { violated: boolean, marketNetWan: number, floorPct: number, floorWan: number, heirs: Array<{ id, label, assignedWan, pct, floorWan, violated }> }`
  - `buildDispatchChecklist(caseData, options?) -> Array<{ party, partyLabel, priority, task, sourceIds }>`

- [ ] **Step 1: Write the failing test (pinning exact spec numbers + Review Focus #3 & #4)**

Create `tests/tax-engine.test.mjs`:
- `test_case_a_baseline`: `taxableGrossWan === 4200`, `totalDeductionsWan === 2136`, `netTaxableWan === 2064`, `taxWan === 206.4`, `availableCashWan === 200`, `liquidityGapWan === 6.4`.
- `test_case_a_spouse_claim`: `enableSpouseClaim: true` → `spouseClaimWan === 1650`, `netTaxableWan === 414`, `taxWan === 41.4`.
- `test_case_a_policy_and_spouse_claim`: `restructurePolicy: true, enableSpouseClaim: true` → `taxableGrossWan === 3500`, `availableCashWan === 900`, `spouseClaimWan === 1300`, `netTaxableWan === 64`, `taxWan === 6.4`, `liquidityGapWan === 0`.
- `test_case_a_annual_gift_cap_and_clamping`: `annualGiftYears: 10, enableSpouseClaim: true` → `actualGiftWan === 1300` (capped at TW stock, never touching real estate or 200 cash), `spouseClaimWan >= 0`, `netTaxableWan >= 0`. *(Review Focus #3)*
- `test_case_b_baseline_and_spouse_claim`: baseline `taxableGrossWan === 7900`, `totalDeductionsWan === 2636`, `netTaxableWan === 5264`, `taxWan === 526.4`, `rateLabel === '10%'`; with `enableSpouseClaim: true` → `spouseClaimWan === 3200`, `netTaxableWan === 2064`, `taxWan === 206.4`.
- `test_case_b_missing_mortgage_jumps_to_15pct_bracket`: omitting `doc-b06` → `reported.netTaxableWan === 5764`, `reported.rateLabel === '15%'`, `reported.taxWan === 583.55`, `missingDocDelta.taxDiffWan === 57.15`; omitting `doc-a07` in Case A → `missingDocDelta.taxDiffWan === -30`. *(Review Focus #4)*
- `test_reserved_shares_both_cases`: Case A daughter `900 < 1133.3` (`violated: true`) → `enableAdvisorAllocation: true` (`violated: false`); Case B daughter `1200 < 1550` (`violated: true`) → `enableAdvisorAllocation: true` (`violated: false`).

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/tax-engine.test.mjs`
Expected: FAIL (`Cannot find module`).

- [ ] **Step 3: Implement `tax-rules-2026.js`, `tax-engine.js`, `reserved-share.js`, `dispatch-plan.js`**

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/tax-engine.test.mjs`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add site/js/domain/ tests/tax-engine.test.mjs
git commit -m "feat: 實作 115 年台灣遺產稅、特留分與跨專業派工確定性規則引擎"
```

---

### Task 5: Core State/Router, Legal Services Shell & Market Evidence Band (`site/`)

**Files:**
- Create: `site/css/style.css`
- Create: `site/js/core/content-loader.js`
- Create: `site/js/core/store.js`
- Create: `site/js/core/router.js`
- Create: `site/js/ui/icons.js`
- Create: `site/js/ui/citation-drawer.js`
- Create: `site/js/features/market-band.js`
- Create: `site/index.html`
- Create: `site/js/main.js`
- Test: `tests/store-router.test.mjs`

**Interfaces:**
- Consumes: `site/data/*.json`, `design-system/wealth-transfer-advisory/tokens.css`
- Produces:
  - `createStore({ storage?, defaultCaseId?: string }) -> { getState(), setCase(id), setStage(stage), setAgentStep(n), toggleMissingDoc(docId), clearMissingDocs(), setSandboxOption(key, val), applyAdvisorPreset(caseData), resetSandbox(), subscribe(fn) }`
  - `parseStageHash(hash: string) -> 'collect' | 'audit' | 'sandbox'`
  - `resolveCitationPayload(sourceId, legalSources) -> { found, statute, article, title, effectiveYear, summary, officialUrl }`

- [ ] **Step 1: Write the failing test (Review Focus #5)**

Create `tests/store-router.test.mjs`:
- `parseStageHash('#/unknown') === 'collect'` and `parseStageHash('#/sandbox') === 'sandbox'`. *(Review Focus #5)*
- `createStore` with a storage mock throwing `SecurityError` degrades cleanly to in-memory state and keeps per-case `missingDocIds` and `sandboxOptions` isolated. *(Review Focus #5)*
- `resolveCitationPayload` resolves valid `sourceId` and returns `{ found: false }` for unknown IDs without throwing.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/store-router.test.mjs`
Expected: FAIL.

- [ ] **Step 3: Implement core store/router/loader, SVG icons, citation drawer, Legal Services CSS/HTML shell, and market-band module**

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/store-router.test.mjs`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add site/index.html site/css/ site/js/core/ site/js/ui/ site/js/features/market-band.js site/js/main.js tests/store-router.test.mjs
git commit -m "feat: 建立 Legal Services 正式靜態網站外殼、容錯狀態路由與市場實證區"
```

---

### Task 6: Modular Interactive 3-Stage Workspace (`collect`, `agent-audit`, `advisor-sandbox`) & Browser Test Suite

**Files:**
- Create: `site/js/features/collect.js`
- Create: `site/js/features/agent-audit.js`
- Create: `site/js/features/advisor-sandbox.js`
- Modify: `site/js/main.js` (wire all 3 stage renderers cleanly)
- Create: `tests/browser-suite.js`
- Create: `tests/index.html`

**Interfaces:**
- Consumes: `store`, `citationDrawer`, `calculateEstateScenario`, `evaluateReservedShares`, `buildDispatchChecklist`, `site/data/*.json`
- Produces: Complete modular interactive 3-stage workflow in `site/index.html` + browser-executable test dashboard at `tests/index.html`.

- [ ] **Step 1: Implement `collect.js`, `agent-audit.js`, `advisor-sandbox.js`, and wire into `site/js/main.js`**

- Preserve exact Legal Services (`uupm.cc/demo/legal-services`) styling, 3-column Stage 1 document cards with preview drawer & missing-doc toggle, 4-tab Stage 2 Agent evidence + PII log + valuation table + clickable legal citations + HITL diff, and 2-column Stage 3 live 2026 tax sandbox + formula breakdown + reserved-share bars + Lawyer/CPA/Bank dispatch checklist + legal disclaimer.

- [ ] **Step 2: Create `tests/browser-suite.js` and `tests/index.html`**

- Zero-dependency browser ESM test runner importing `../site/js/domain/*.js` and fetching `../site/data/*.json` to display live pass/fail cards in Chrome/Edge at `http://localhost:8000/tests/`.

- [ ] **Step 3: Run full Node test suite and validator**

Run:
```powershell
node agents/scripts/validate-and-publish.mjs
node --test tests/*.test.mjs
```
Expected: Both exit `0` with 100% passing assertions.

- [ ] **Step 4: Commit**

```powershell
git add site/js/features/ site/js/main.js tests/browser-suite.js tests/index.html
git commit -m "feat: 完成模組化三階段互動工作區與瀏覽器端自動化驗算測試頁"
```

---

### Task 7: Root `README.md`, End-to-End Verification & Co-Developers Incremental `docs/01`–`docs/05` Checkpoints

**Files:**
- Create: `README.md`

**Interfaces:**
- Consumes: Finalized `docs/`, `agents/`, `cases/`, `site/`, `tests/`, `design-system/`
- Produces: Complete root `README.md` (overview, 2 localized cases, local preview commands, validator & Node/browser test commands, Cloudflare Pages / GitHub Pages deployment guide, AI/legal disclaimer).

- [ ] **Step 1: Author root `README.md`**

- [ ] **Step 2: Run full end-to-end verification (validator + all tests + static HTTP reachability check)**

Run:
```powershell
node agents/scripts/validate-and-publish.mjs
node --test tests/*.test.mjs
```
Expected: Exit `0`, all tests green, `site/index.html` and `tests/index.html` serve cleanly over HTTP.

- [ ] **Step 3: Commit**

```powershell
git add README.md
git commit -m "docs: 補齊專案總覽 README 並完成端到端驗算驗證"
```

- [ ] **Step 4: Co-Developers Incremental `docs/01`–`docs/05` Checkpoints (Human-in-the-Loop)**

After completing and reviewing the live site, interactively co-author and confirm `docs/01` through `docs/05` one document at a time with both co-developers so every role record, test evidence, and pitch script reflects verified facts without hallucination.
