# Wealth Transfer Demo Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a frontend-only interactive wealth transfer advisory workflow demo for Taiwan (Case A: Taipei 68M retiree family; Case B: Tech executive 75M family with U.S. RSU), combining a Codex/Claude Code local AI Agent evidence pipeline with a deterministic 2026 Taiwan/U.S. estate tax sandbox and official legal source citations.

**Architecture:** The project separates unstructured document extraction/legal auditing (executed locally via structured agent SOPs in `agents/` and audited per-case artifacts in `cases/<id>/01..04`) from deterministic financial computation (pure Vanilla ESM domain modules in `site/js/domain/` verified by automated tests in `tests/`). A local validation and publish script verifies JSON contracts, PII redaction, and legal `sourceId` integrity before exporting sanitized bundles into `site/data/` for a zero-build static web app (`site/`) deployable to Cloudflare Pages or GitHub Pages.

**Tech Stack:** Native HTML5, CSS3, Vanilla ECMAScript Modules (no bundler, no external CDN runtime dependencies), native SVG charts, Node.js v22 (`node --test` and validation/publish script), Python 3.11 (`python -m http.server` for local static preview & browser tests).

**Spec:** `docs/superpowers/specs/2026-12-06-wealth-transfer-demo-design.md`

---

## Global Constraints

- Pure static frontend deployment only: no live backend server, no database, no paid/cloud LLM API calls at runtime, no build/bundler requirement (`site/` must run directly via `python -m http.server` and static hosting).
- Offline demo resilience: all styles, SVG visualizations, and JSON data live under `site/` with zero third-party runtime CDN dependencies (only outbound legal-source links open external government sites).
- 2026 (ROC 115) Taiwan Estate & Gift Tax constants: estate exemption `1333` (萬元), spouse deduction `553`, adult child `56` per child, minor extra deduction `56 * (18 - age)` per minor child, funeral deduction `138`; estate tax brackets `<= 5621` at 10%, `5621–11242` at 15% (progressive diff `281.05`), `> 11242` at 20% (progressive diff `843.15`); annual gift exemption `244` per donor.
- U.S. Nonresident Alien estate tax constants: IRC §2001(c) progressive schedule minus IRC §2102(b)(1) unified credit `$13,000` (effectively `$60,000` threshold, up to 40%), conservative model without IRC §2106 debt proration, reference FX `32.0` TWD/USD, no U.S.–Taiwan estate tax treaty.
- Strict PII redaction: all sample names, IDs, parcel numbers, bank/brokerage accounts, and policy numbers in `cases/` and `site/data/` must be fictional and masked.
- Legal disclaimer boundary: UI must explicitly state that the system is an intake, risk-screening, and strategy-communication aid—not a substitute for licensed Taiwan attorneys, CPAs, or U.S. tax professionals.
- Incremental team documentation (`docs/01`–`docs/05`): Team 11 (2 members) explicitly requested co-authoring `docs/01`–`docs/05` incrementally with mutual confirmation to prevent hallucination; do not bulk-generate unconfirmed team role records.
- Git commit convention: 所有 Git commit 訊息一律使用**繁體中文**（例如 `feat: ...`、`docs: ...`、`test: ...`）。

## Review Focus

1. **Unmasked PII leaking into published `site/data/`**: Real-format Taiwan National IDs (`[A-Z][12]\d{8}`), unmasked 12–16 digit account numbers, or mobile numbers in case artifacts must cause `validate-and-publish.mjs` to fail loudly before writing `site/data/`. *(Pinned in Task 2)*
2. **Broken or unofficial legal `sourceId` references**: Any red flag, audit step, or advisor note referencing an unknown `sourceId` (or a source without an official `https://` URL) must fail validation. *(Pinned in Task 2)*
3. **Aggressive gifting draining emergency cash or creating negative net assets / §1030-1**: Setting annual gifts to 10 years (`2,440` 萬) when liquid stock is smaller (Case A: `1,300` 萬) must cap gifts at available non-cash liquid financial assets (never touching real estate or emergency cash), clamp §1030-1 deduction at `>= 0`, and clamp net taxable estate at `>= 0`. *(Pinned in Task 4)*
4. **Combined missing-document toggle + strategy toggle**: Toggling off Case A's 2-year remittance doc (`-30` 萬 tax understatement) or Case B's mortgage doc (`+60` 萬 tax overstatement) while adjusting sandbox levers must keep both `reported` and `complete` baselines accurate with zero `NaN` values. *(Pinned in Task 4)*
5. **Unknown URL hash or blocked `localStorage`**: Navigating to `#/nonexistent` or running in a privacy-restricted browser where `localStorage` throws `SecurityError` must cleanly fall back to `#/overview` and in-memory state without throwing. *(Pinned in Task 5)*

---

## File Structure

| Path | Responsibility |
| :--- | :--- |
| `AGENTS.md` | Root instructions for Codex / Claude Code local agent harness execution and project rules |
| `agents/knowledge/legal-sources.json` | Single source of truth for verified Taiwan & U.S. legal/tax articles and official URLs |
| `agents/prompts/01-extract.md` .. `04-advisor-brief.md` | 4-stage SOP prompts for Codex / Claude Code agent execution on `cases/<id>/` |
| `agents/scripts/validate-and-publish.mjs` | Deterministic contract, PII, `sourceId`, `sourceDocId` validator and `cases/` → `site/data/` publisher |
| `cases/case-a-taipei-retiree/01..04/*` | Case A mock documents, extraction/PII log, legal-tax audit trace, advisor HITL brief |
| `cases/case-b-tech-rsu/01..04/*` | Case B mock documents, extraction/PII log, legal-tax audit trace, advisor HITL brief |
| `site/data/wealth-distribution.json` | DGBAS D1–D9 & quintile Taiwan household wealth dataset + threshold annotations |
| `site/data/legal-sources.json`, `case-*.json` | Published sanitized static bundles generated by `validate-and-publish.mjs` |
| `site/js/domain/tax-rules-2026.js` | Immutable 2026 Taiwan EGTA & IRC §2001(c)/§2102 rate tables and constants |
| `site/js/domain/tax-engine.js` | Pure deterministic calculation for Taiwan tax, §1030-1, §11 foreign credit waterfall, U.S. tax, liquidity gap, missing-doc delta |
| `site/js/domain/reserved-share.js` | Pure Civil Code §1144 / §1223 market-value reserved-share & minor-trust protection evaluator |
| `site/js/domain/dispatch-plan.js` | Pure Family PM cross-professional dispatch checklist generator (Lawyer / CPA / Bank & Scrivener) |
| `site/js/core/content-loader.js` | Static JSON loader with schema sanity checks |
| `site/js/core/store.js` | Global app state (`activeCaseId`, `missingDocIds`, `sandboxOptions`) with safe `localStorage` fallback |
| `site/js/core/router.js` | Hash router (`#/overview`, `#/collect`, `#/agent-audit`, `#/advisor-sandbox`) with fallback |
| `site/js/ui/citation-drawer.js` | Reusable slide-over legal citation drawer displaying official excerpt, year, reasoning, and external link |
| `site/js/features/overview.js` | Home page with native SVG D1–D9 wealth distribution chart and Case A/B selector |
| `site/js/features/collect.js` | Stage 1 document checklist, realistic mock document viewer modal, and missing-document simulation toggles |
| `site/js/features/agent-audit.js` | Stage 2 interactive 4-step Agent Pipeline replay, PII redaction diff, and clickable legal-flag cards |
| `site/js/features/advisor-sandbox.js` | Stage 3 senior advisor commentary, disclaimer, live sliders/toggles, 4-row tax waterfall, formula drawer, dispatch list |
| `site/index.html`, `site/css/style.css`, `site/js/main.js` | Static app shell, styling, navigation bar, and bootstrap |
| `tests/*.test.mjs`, `tests/index.html` | Automated Node (`node --test`) and browser-runnable verification suites |
| `README.md` | Project overview, local run commands, deployment guide, and Demo walkthrough |

---

### Task 1: Legal Source Registry, Wealth Distribution Data & Agent Harness SOPs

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
- Consumes: Spec sections 3, 5, 6.1, 7.1
- Produces:
  - `agents/knowledge/legal-sources.json`: `{ version: string, sources: Record<sourceId, { id, jurisdiction: 'TW'|'US', statute, article, title, effectiveYear, summary, officialUrl }> }` containing at least IDs: `tw-egta-art10`, `tw-egta-art11`, `tw-egta-art12-1`, `tw-egta-art15`, `tw-egta-art16-9`, `tw-egta-art17`, `tw-egta-art17-1`, `tw-egta-art22`, `tw-mof-115-notice`, `tw-mof-substance-tax`, `tw-civil-art1030-1`, `tw-civil-art1144`, `tw-civil-art1223`, `tw-trust-act`, `us-irc-2001c`, `us-irc-2101-2102`, `us-irs-706na`, `us-irs-5173`.
  - `site/data/wealth-distribution.json`: `{ source, medianWan: 894, meanWan: 1638, gini: 0.606, top20MeanWan: 5133, top20SharePct: 62.68, deciles: [{ label, percentile, netWorthWan }], thresholds: [{ id, label, amountWan, note }] }`.

- [ ] **Step 1: Write the failing test**

Create `tests/legal-sources.test.mjs` using `node:test` and `node:assert/strict`:
- Assert all 18 required `sourceId` keys exist in `agents/knowledge/legal-sources.json`.
- Assert every source has non-empty `statute`, `article`, `summary`, and `officialUrl` starting with `https://` on an official government/statutory domain (`law.moj.gov.tw`, `dot.gov.tw`, `mof.gov.tw`, `irs.gov`, `law.cornell.edu`).
- Assert `site/data/wealth-distribution.json` has 9 strictly increasing `deciles` (`D1=143` through `D9=3391`, `D5=894`, `D8=2134`) and 3 thresholds (`2136`, `3000`, `5621`).

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/legal-sources.test.mjs`
Expected: FAIL (`ENOENT` on `legal-sources.json` and `wealth-distribution.json`).

- [ ] **Step 3: Author `agents/knowledge/legal-sources.json`, `site/data/wealth-distribution.json`, `AGENTS.md`, and `agents/prompts/01..04.md`**

- Populate `legal-sources.json` with accurate 2026 (ROC 115) statutory summaries and verified official URLs (`law.moj.gov.tw`, `mof.gov.tw` / `dot.gov.tw`, `irs.gov`).
- Populate `wealth-distribution.json` using the exact DGBAS numbers from `docs/00-市場研究與背景資料.md`.
- Write concise, strict SOP prompts in `agents/prompts/01-extract.md` through `04-advisor-brief.md` specifying input files, PII masking rules, JSON output schema, and mandatory `sourceId` citation discipline for Codex / Claude Code execution.
- Write root `AGENTS.md` explaining the repo rules, static-only constraint, tax-engine boundary, and Codex / Claude Code local agent workflow.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/legal-sources.test.mjs`
Expected: PASS (all assertions green).

- [ ] **Step 5: Commit**

```powershell
git add AGENTS.md agents/knowledge/legal-sources.json agents/prompts/ site/data/wealth-distribution.json tests/legal-sources.test.mjs
git commit -m "feat: 新增官方原始法源索引庫、台灣資產分布資料與本地 Agent 作業規範"
```

---

### Task 2: Deterministic Case Validator, PII Guard & Publisher (`agents/scripts/validate-and-publish.mjs`)

**Files:**
- Create: `agents/scripts/validate-and-publish.mjs`
- Test: `tests/validator.test.mjs`

**Interfaces:**
- Consumes: `agents/knowledge/legal-sources.json`
- Produces:
  - Exported functions from `agents/scripts/validate-and-publish.mjs`:
    - `detectUnmaskedPii(text: string) -> Array<{ type: string, match: string }>`
    - `validateCaseBundle(bundle: object, legalSources: object) -> { ok: boolean, errors: string[] }`
    - `buildCaseBundleFromDir(caseDir: string) -> object`
    - `publishAllCases({ rootDir?: string }) -> { published: string[], errors: string[] }`
  - CLI entrypoint: `node agents/scripts/validate-and-publish.mjs` exits `0` and writes `site/data/<caseId>.json` + `site/data/legal-sources.json`, or exits `1` printing all validation errors.

- [ ] **Step 1: Write the failing test (including Review Focus #1 & #2)**

Create `tests/validator.test.mjs`:
- `test_detects_unmasked_taiwan_id_and_account_number`: verifies `detectUnmaskedPii("身分證 A123456789 帳號 00412345678901")` returns 2 findings, while masked `"A123***789"` and `"004-****-8901"` return 0 findings. *(Review Focus #1)*
- `test_rejects_broken_legal_source_id`: passes a case bundle whose red flag cites `"tw-egta-nonexistent"` and asserts `validateCaseBundle` returns `ok: false` with an error naming `"tw-egta-nonexistent"`. *(Review Focus #2)*
- `test_rejects_missing_sourceDocId_on_asset`: passes an asset referencing unknown `sourceDocId: "doc-999"` and asserts `ok: false`.
- `test_accepts_valid_minimal_case_bundle`: passes a well-formed masked bundle referencing valid `sourceDocId` and valid `sourceId` and asserts `ok: true, errors: []`.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/validator.test.mjs`
Expected: FAIL (`Cannot find module '../agents/scripts/validate-and-publish.mjs'`).

- [ ] **Step 3: Implement `agents/scripts/validate-and-publish.mjs`**

- Implement `detectUnmaskedPii` scanning strings for Taiwan National ID (`/\b[A-Z][12]\d{8}\b/g`), Taiwan mobile (`/\b09\d{2}-?\d{3}-?\d{3}\b/g`), and unmasked 12–16 digit numeric account/policy sequences (`/\b\d{12,16}\b/g`).
- Implement `validateCaseBundle` checking required top-level fields (`id`, `title`, `profile`, `documents`, `assets`, `debts`, `agentSteps`, `redFlags`, `advisorReview`, `heirs`, `initialWillAllocation`, `recommendedAllocation`), PII scan over serialized JSON, every asset/debt `sourceDocId` exists in `documents`, and every `sourceId` in `agentSteps`/`redFlags`/`advisorReview` exists in `legalSources.sources`.
- Implement `buildCaseBundleFromDir` merging `01-raw-docs/manifest.json` + doc files, `02-agent-extract/extracted.json`, `03-legal-audit/audit.json`, and `04-advisor-brief/brief.json` into one clean frontend JSON payload.
- Guard CLI execution via `import.meta.url` so tests can import pure functions cleanly.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/validator.test.mjs`
Expected: PASS (4/4 tests green).

- [ ] **Step 5: Commit**

```powershell
git add agents/scripts/validate-and-publish.mjs tests/validator.test.mjs
git commit -m "feat: 新增個案資料契約驗證、PII 脫敏檢核與靜態資料發布腳本"
```

---

### Task 3: Case A & Case B Mock Documents & 4-Stage Local Agent Evidence (`cases/`)

**Files:**
- Create: `cases/case-a-taipei-retiree/01-raw-docs/manifest.json` and realistic masked document files (`doc-a01`..`doc-a08` covering 戶籍謄本、台北大安謄本與房屋稅籍、板橋老屋謄本、集保庫存、存款餘額證明、高齡躉繳保單摘要、近2年大額匯款紀錄、家族分配意願表)
- Create: `cases/case-a-taipei-retiree/02-agent-extract/extracted.json`
- Create: `cases/case-a-taipei-retiree/03-legal-audit/audit.json`
- Create: `cases/case-a-taipei-retiree/04-advisor-brief/brief.json`
- Create: `cases/case-b-tech-rsu/01-raw-docs/manifest.json` and realistic masked document files (`doc-b01`..`doc-b07` covering 戶籍謄本含未成年子女、竹北房地謄本與稅籍、房貸餘額證明、台股集保庫存、美股 RSU Vesting 與美國券商對帳單、台外幣存款證明、監護與信託現況表)
- Create: `cases/case-b-tech-rsu/02-agent-extract/extracted.json`
- Create: `cases/case-b-tech-rsu/03-legal-audit/audit.json`
- Create: `cases/case-b-tech-rsu/04-advisor-brief/brief.json`
- Generate: `site/data/case-a-taipei-retiree.json`, `site/data/case-b-tech-rsu.json`, `site/data/legal-sources.json`
- Test: `tests/cases-publish.test.mjs`

**Interfaces:**
- Consumes: `agents/knowledge/legal-sources.json`, `agents/scripts/validate-and-publish.mjs`
- Produces: Validated frontend-ready `site/data/case-a-taipei-retiree.json` & `site/data/case-b-tech-rsu.json` with exact spec figures:
  - Case A: `marketTotal=6800`, `taxableAssets`: Taipei condo (`market:3200, taxValue:1150, category:'real_estate', marital:true`), Banqiao rental (`market:1400, taxValue:550, category:'real_estate', marital:true`), TW stocks (`market:1300, taxValue:1300, category:'stock_tw', liquid:true, marital:true`), Cash (`market:200, taxValue:200, category:'cash', liquid:true, marital:true`), Life policy (`market:700, taxValue:700, category:'insurance_risk', substanceRisk:true, marital:true`), 2-yr gift (`market:0, taxValue:300, category:'gift_2yr', marital:false, sourceDocId:'doc-a07'`); `spouseMaritalAssetsWan: 600`; `heirs`: spouse + 2 adult children (ages 36, 33); `initialWillAllocation` giving daughter only `900` (13.2% < 16.67%).
  - Case B: `marketTotal=7500`, `debts`: mortgage (`amountWan:600, sourceDocId:'doc-b03'`), `taxableAssets`: Zhubei condo (`market:2000, taxValue:800, category:'real_estate', marital:true`), TW stocks (`market:2400, taxValue:2400, category:'stock_tw', liquid:true, marital:true`), US RSU (`market:2800, taxValue:2800, category:'stock_us_rsu', usSitus:true, liquid:true, marital:true`), Cash (`market:300, taxValue:300, category:'cash', liquid:true, marital:true`); `spouseMaritalAssetsWan: 800`; `heirs`: spouse + 2 minor children (ages 10, 6); `hasMinorTrust: false` initially.

- [ ] **Step 1: Write the failing publish & data integrity test**

Create `tests/cases-publish.test.mjs` asserting:
- `publishAllCases()` succeeds with `errors.length === 0` and publishes `['case-a-taipei-retiree', 'case-b-tech-rsu']`.
- Case A bundle contains 8 documents, including toggleable `doc-a07` (2-yr remittance), 4 agent steps, `>= 3` legal red flags, and advisor HITL revision diffs.
- Case B bundle contains 7 documents, including toggleable `doc-b03` (mortgage balance), US RSU asset with `usSitus: true` (`2800` 萬), and minor children ages `10` and `6`.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/cases-publish.test.mjs`
Expected: FAIL (missing `manifest.json` / `extracted.json` in `cases/`).

- [ ] **Step 3: Author Case A & Case B 4-stage files following `agents/prompts/01..04.md` and run publisher**

- Populate realistic, cleanly masked Traditional Chinese documents in `01-raw-docs/` (matching real Taiwan land transcript / tax notice / securities statement / policy summary / RSU vesting layout).
- Populate `02-agent-extract/extracted.json` (with `piiRedactionLog` showing masked vs. raw pattern class), `03-legal-audit/audit.json` (with exact `sourceId` citations & trace), and `04-advisor-brief/brief.json` (with advisor HITL overrides & commentary).
- Run `node agents/scripts/validate-and-publish.mjs`.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/cases-publish.test.mjs`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add cases/ site/data/ tests/cases-publish.test.mjs
git commit -m "feat: 新增 Case A 與 Case B 模擬資產文件及本地 Agent 四階段留存證據"
```

---

### Task 4: Deterministic 2026 Taiwan/U.S. Tax, Reserved-Share & Dispatch Engine (`site/js/domain/`)

**Files:**
- Create: `site/js/domain/tax-rules-2026.js`
- Create: `site/js/domain/tax-engine.js`
- Create: `site/js/domain/reserved-share.js`
- Create: `site/js/domain/dispatch-plan.js`
- Test: `tests/tax-engine.test.mjs`

**Interfaces:**
- Consumes: Published case JSON schema from Task 3
- Produces:
  - `calculateUsEstateTaxUsd(usSitusUsd: number) -> { grossTaxUsd: number, unifiedCreditUsd: number, netTaxUsd: number, effectiveRate: number }`
  - `calculateEstateScenario(caseData: object, options?: { enableSpouseClaim?: boolean, annualGiftYears?: number, restructurePolicy?: boolean, usReallocatePct?: number, enableAdvisorAllocation?: boolean }, missingDocIds?: string[]) -> { complete: ScenarioMetrics, reported: ScenarioMetrics, missingDocDelta: { hasMissingDocs: boolean, twTaxDiffWan: number, globalTaxDiffWan: number, warnings: string[] } }`
  - `evaluateReservedShares(caseData: object, options: object, spouseClaimDeductionWan: number) -> { status: 'red'|'green', netDistributableMarketWan: number, heirs: Array<{ id, role, statutorySharePct, reservedFloorPct, assignedPct, assignedWan, floorWan, violated: boolean }>, minorTrustWarning: boolean, summary: string }`
  - `buildDispatchChecklist(caseData: object, options: object) -> Array<{ party: 'lawyer'|'cpa'|'bank_scrivener', partyLabel: string, priority: 'P0'|'P1'|'P2', title: string, reason: string, sourceIds: string[] }>`

- [ ] **Step 1: Write the failing test (pinning exact spec numbers + Review Focus #3 & #4)**

Create `tests/tax-engine.test.mjs` testing against published `site/data/case-a-taipei-retiree.json` and `site/data/case-b-tech-rsu.json`:
- `test_case_a_baseline`: `taxableGrossWan === 4200`, `totalDeductionsWan === 2136`, `netTaxableWan === 2064`, `twAssessedTaxWan === 206.4`, `globalTaxWan === 206.4`, `availableCashWan === 200`, `liquidityGapWan === 6.4`.
- `test_case_a_spouse_claim`: `enableSpouseClaim: true` → `spouseClaimDeductionWan === 1650`, `netTaxableWan === 414`, `twAssessedTaxWan === 41.4`.
- `test_case_a_policy_restructure`: `restructurePolicy: true` → `taxableGrossWan === 3500`, `availableCashWan === 900`, `liquidityGapWan === 0`; combined with `enableSpouseClaim: true` → `spouseClaimDeductionWan === 1300` (`(3200-600)/2`), `netTaxableWan === 64`, `twAssessedTaxWan === 6.4`.
- `test_case_a_annual_gift_cap_and_clamping`: `annualGiftYears: 10, enableSpouseClaim: true` → gifts capped at `1300` (all TW stock, never touching real estate or `200` cash), `2yr` gift `300` remains included, `spouseClaimDeductionWan >= 0`, `netTaxableWan >= 0`. *(Review Focus #3)*
- `test_case_b_baseline_and_sec11_waterfall`: `taxableGrossWan === 6300`, `totalDeductionsWan === 3856`, `netTaxableWan === 2444`, `twAssessedTaxWan === 244.4`, `usTaxUsd === 284050`, `usTaxWan === 908.96` (rounded display `909.0`), `sec11ForeignCreditWan === 244.4`, `twPayableWan === 0`, `globalTaxWan === 908.96`, `liquidityGapWan === 608.96`.
- `test_case_b_us_rsu_100pct_reallocation`: `usReallocatePct: 100` → `usTaxUsd === 0`, `sec11ForeignCreditWan === 0`, `twPayableWan === 244.4`, `globalTaxWan === 244.4`, `liquidityGapWan === 0`.
- `test_missing_doc_deltas`: omitting `doc-a07` in Case A produces `twTaxDiffWan === -30`; omitting `doc-b03` in Case B produces `twTaxDiffWan === +60` (even when combined with `usReallocatePct: 100`, no `NaN`). *(Review Focus #4)*
- `test_reserved_shares_case_a_and_case_b`: Case A initial allocation flags daughter (`13.2% < 16.67%`, `status === 'red'`) and flips to `'green'` when `enableAdvisorAllocation: true`; Case B flags `minorTrustWarning === true` initially and clears when `enableAdvisorAllocation: true`.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/tax-engine.test.mjs`
Expected: FAIL (`Cannot find module '../site/js/domain/tax-engine.js'`).

- [ ] **Step 3: Implement `tax-rules-2026.js`, `tax-engine.js`, `reserved-share.js`, and `dispatch-plan.js`**

- Implement full IRC §2001(c) progressive schedule (`$10k` up to `>$1M` at 40%) minus `$13,000` unified credit.
- Implement Taiwan 2026 progressive estate tax (`10% / 15% / 20%`), §11 foreign tax credit capped by `twAssessedTax - twTaxWithoutForeignAssets`, conservative gifting cap (non-cash liquid financial assets only, preserving real estate and cash), §1030-1 dynamic recomputation (`Math.max(0, (decedentPostGiftMaritalNet - spouseMarital) / 2)`), and dual-track `complete` vs. `reported` calculation for missing-document overlays.
- Implement `formulaSteps` array on every result so Stage 3 UI can render transparent line-by-line audit math.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/tax-engine.test.mjs`
Expected: PASS (all assertions green).

- [ ] **Step 5: Commit**

```powershell
git add site/js/domain/ tests/tax-engine.test.mjs
git commit -m "feat: 實作 2026 台美遺產稅、特留分與跨專業派工確定性規則引擎"
```

---

### Task 5: Static App Shell, Safe State/Router & Home Overview Page (`site/`)

**Files:**
- Create: `site/index.html`
- Create: `site/css/style.css`
- Create: `site/js/core/content-loader.js`
- Create: `site/js/core/store.js`
- Create: `site/js/core/router.js`
- Create: `site/js/features/overview.js`
- Create: `site/js/main.js`
- Test: `tests/store-router.test.mjs`

**Interfaces:**
- Consumes: `site/data/wealth-distribution.json`, `site/data/legal-sources.json`, `site/data/case-*.json`
- Produces:
  - `createStore({ storage?, defaultCaseId?: string }) -> { getState(), setCase(caseId), toggleMissingDoc(docId), setSandboxOption(key, value), resetCase(), subscribe(fn) }`
  - `parseRoute(hash: string) -> 'overview' | 'collect' | 'agent-audit' | 'advisor-sandbox'`
  - `renderOverview(container: HTMLElement, ctx: { state, store, wealthData, cases, activeCase, navigate })`

- [ ] **Step 1: Write the failing test (pinning Review Focus #5)**

Create `tests/store-router.test.mjs`:
- `test_unknown_hash_falls_back_to_overview`: `parseRoute('#/bogus') === 'overview'` and `parseRoute('') === 'overview'`, while valid routes resolve accurately. *(Review Focus #5)*
- `test_store_survives_throwing_storage`: passing a mock `storage` whose `getItem`/`setItem` throw `SecurityError` does not throw; `setCase`, `toggleMissingDoc`, and `setSandboxOption` still update in-memory state cleanly and preserve separate state per case. *(Review Focus #5)*

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/store-router.test.mjs`
Expected: FAIL (`Cannot find module '../site/js/core/store.js'`).

- [ ] **Step 3: Implement app shell, styling, store, router, loader, and `#/overview`**

- Style `site/css/style.css` with a calm, high-trust advisory visual system (deep navy `#0F2942`, warm ivory `#F8F7F4`, crisp card borders, amber/crimson red-flag badges, emerald pass indicators, responsive grid, print-safe).
- Build `site/js/features/overview.js` with an interactive **native SVG D1–D9 Taiwan Household Net Worth Curve**, clearly marking `2,136 萬` (D8 / estate tax threshold), `3,000 萬` (D9 / custom advisor threshold), `5,621 萬` (15% bracket), plus highlighted pins for Case A (`6,800 萬`) and Case B (`7,500 萬`), Case A/B cards, and CTA to `#/collect`.
- Wire `site/js/main.js` with persistent top header (Case A / Case B switcher + 4-stage stepper + global disclaimer badge).

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/store-router.test.mjs`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add site/index.html site/css/style.css site/js/core/ site/js/features/overview.js site/js/main.js tests/store-router.test.mjs
git commit -m "feat: 建立純前端網站外殼、容錯路由狀態管理與首頁台灣資產分布視覺化"
```

---

### Task 6: Stage 1 (Client Document Collection) & Stage 2 (Agent Audit Replay + Legal Citation Drawer)

**Files:**
- Create: `site/js/ui/citation-drawer.js`
- Create: `site/js/features/collect.js`
- Create: `site/js/features/agent-audit.js`
- Modify: `site/js/main.js` (register `#/collect` and `#/agent-audit` renderers and mount citation drawer)
- Test: `tests/ui-contracts.test.mjs`

**Interfaces:**
- Consumes: `store`, `activeCase`, `legalSources`, `calculateEstateScenario`
- Produces:
  - `createCitationDrawer(rootEl, legalSources) -> { open(sourceId, contextNote?: string), close() }`
  - `resolveCitationPayload(sourceId, legalSources, contextNote?) -> { found: boolean, title, statute, article, effectiveYear, summary, officialUrl, contextNote }`
  - `renderCollect(container, ctx)` and `renderAgentAudit(container, ctx)`

- [ ] **Step 1: Write the failing test**

Create `tests/ui-contracts.test.mjs`:
- `test_resolve_citation_payload_returns_verified_source`: verifies valid `sourceId` (`tw-egta-art15`, `us-irc-2101-2102`) returns official URL and statute details, and missing ID degrades gracefully (`found: false`) without throwing.
- `test_collect_toggleable_docs_match_tax_engine_deltas`: verifies every toggleable document in Case A and Case B matches a `sourceDocId` present in `assets` or `debts`.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/ui-contracts.test.mjs`
Expected: FAIL (`Cannot find module '../site/js/ui/citation-drawer.js'`).

- [ ] **Step 3: Implement `citation-drawer.js`, `collect.js`, `agent-audit.js`, and wire into `main.js`**

- `collect.js`: 5-category checklist, "檢視模擬文件原件" modal displaying the de-identified document text and structured fields, plus "模擬缺件測試" toggle switches wired to `store.toggleMissingDoc(docId)` with immediate live impact summary banner.
- `agent-audit.js`: Interactive 4-step Agent Pipeline Stepper (step click + auto-play toggle), PII redaction before/after table, asset valuation comparison table (market vs. tax basis), red-flag cards with clickable `[法條]` badges opening `citation-drawer`, and missing-document propagation banner if any doc was toggled off in Stage 1.
- `citation-drawer.js`: Accessible slide-over drawer (`Esc` / backdrop click to close) showing statute/article, 2026 effective note, case-specific reasoning, and `target="_blank" rel="noopener noreferrer"` official URL.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/ui-contracts.test.mjs`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add site/js/ui/ site/js/features/collect.js site/js/features/agent-audit.js site/js/main.js tests/ui-contracts.test.mjs
git commit -m "feat: 實作階段 1 客戶文件蒐集與階段 2 Agent 分析透視及法源側欄"
```

---

### Task 7: Stage 3 (Senior Advisor Interactive Sandbox) & Browser Test Runner (`tests/index.html`)

**Files:**
- Create: `site/js/features/advisor-sandbox.js`
- Modify: `site/js/main.js` (register `#/advisor-sandbox`)
- Create: `tests/browser-suite.js`
- Create: `tests/index.html`

**Interfaces:**
- Consumes: `calculateEstateScenario`, `evaluateReservedShares`, `buildDispatchChecklist`, `store`, `citationDrawer`
- Produces:
  - `renderAdvisorSandbox(container, ctx)`
  - Browser-executable test page at `http://localhost:8000/tests/` verifying the exact domain tax & reserved-share engine in real Chrome/Edge without Node.

- [ ] **Step 1: Write `site/js/features/advisor-sandbox.js` and wire into `site/js/main.js`**

- Senior advisor commentary panel highlighting Human-in-the-Loop overrides (what AI flagged vs. what the senior advisor refined) + prominent non-lawyer / non-CPA legal & AI limitation boundary box.
- Live control panel wired to `store.setSandboxOption`:
  - `enableSpouseClaim` toggle (Civil Code §1030-1)
  - `annualGiftYears` range slider (`0–10`, 244 萬/yr capped at liquid stock)
  - `restructurePolicy` toggle (Case A)
  - `usReallocatePct` range slider (`0%–100%`, Case B)
  - `enableAdvisorAllocation` toggle (Case A reserved share / Case B minor trust)
- Live comparison dashboard: Before vs. After KPIs, 4-row §11 tax waterfall (shown clearly for Case B), cash liquidity gap gauge, missing-document deviation alert box (when Stage 1 has unchecked docs), expandable step-by-step formula breakdown, reserved-share bar visualization, clickable legal citations, and dynamic Lawyer / CPA / Bank & Scrivener dispatch checklist.

- [ ] **Step 2: Create `tests/browser-suite.js` and `tests/index.html`**

- Mirror the core domain engine assertions from `tests/tax-engine.test.mjs` using zero-dependency browser ESM imports from `../site/js/domain/` so judges can open `http://localhost:8000/tests/` directly in a browser and see all 2026 tax & reserved-share checks pass live.

- [ ] **Step 3: Run full Node test suite and verify static server + browser rendering**

Run: `node --test tests/*.test.mjs`
Expected: PASS (100% of suites green).
Start local `python -m http.server 8000`, verify `http://localhost:8000/site/` (all 4 stages across Case A and Case B) and `http://localhost:8000/tests/` (all browser tests green, 0 console errors).

- [ ] **Step 4: Commit**

```powershell
git add site/js/features/advisor-sandbox.js site/js/main.js tests/index.html tests/browser-suite.js
git commit -m "feat: 實作階段 3 資深顧問互動沙盤與瀏覽器端自動化驗算測試頁"
```

---

### Task 8: Root `README.md`, End-to-End Verification & Team 11 `docs/01`–`docs/05` Checkpoints

**Files:**
- Create: `README.md`

**Interfaces:**
- Consumes: Finalized `docs/`, `agents/`, `cases/`, `site/`, `tests/`
- Produces: Complete project `README.md` matching `coffee-path` clarity (product summary, local preview command, validation command, browser test URL, Cloudflare Pages / GitHub Pages deployment steps, and disclaimer).

- [ ] **Step 1: Author root `README.md`**

Include: one-sentence product pitch, 4-stage demo tour, Case A / Case B highlights, `node agents/scripts/validate-and-publish.mjs`, `node --test tests/*.test.mjs`, `python -m http.server 8000`, Cloudflare Pages / GitHub Pages static deployment instructions, and explicit AI/legal disclaimer.

- [ ] **Step 2: Run full end-to-end verification**

Run:
```powershell
node agents/scripts/validate-and-publish.mjs
node --test tests/*.test.mjs
```
Expected: Both exit `0` with all checks passing and `git status` clean of unintended artifacts.

- [ ] **Step 3: Commit**

```powershell
git add README.md
git commit -m "docs: 補齊專案 README 並完成端到端測試驗證"
```

- [ ] **Step 4: Team 11 Incremental Documentation Checkpoints (Human-in-the-Loop, No Hallucination)**

Following Team 11's explicit instruction, do **not** bulk-generate `docs/01`–`docs/05` automatically. After verifying the working deliverables (or in parallel as Team 11 chooses), interactively co-author and confirm each role document one by one:
1. Confirm `docs/01-業務情境與產品需求.md` (with actual Case A/B doc list & acceptance checks)
2. Confirm `docs/02-網站架構與前端規範.md` & `docs/03-資料契約與Agent工作流.md` (grounded in the actual built `site/` and `agents/`)
3. Confirm `docs/04-法稅規則驗證與風險邊界.md` (with real test run outputs from `tests/`)
4. Confirm `docs/05-Demo展示與團隊分工紀錄.md` (after Team 11 confirms member role split, pitch duration, and user feedback)
