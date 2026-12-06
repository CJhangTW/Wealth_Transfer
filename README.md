# 承典家族資產傳承顧問｜Wealth Transfer Advisory Workflow

[![CI](https://github.com/CJhangTW/Wealth_Transfer/actions/workflows/ci.yml/badge.svg)](https://github.com/CJhangTW/Wealth_Transfer/actions/workflows/ci.yml)
![Runtime](https://img.shields.io/badge/Runtime-Vanilla%20ESM%20%7C%20Zero%20Build-1E3A5F)
![Node](https://img.shields.io/badge/Node.js-22%2B-1E3A5F)
![Tax%20Rules](https://img.shields.io/badge/TW%20Tax%20Rules-2026%20(ROC%20115)-C8A23E)
![License](https://img.shields.io/badge/License-MIT-475569)

面向台灣 3,000 萬～1 億元「準高資產家庭」與中立接案資產顧問（Family PM）設計之**純前端靜態互動工作流平台**。透過「確定性預脫敏閘道 → 離線 AI Agent 證據管線 → 前端確定性 115 年法稅規則引擎」三層架構，在零後端伺服器、零執行期付費 API 的條件下，兼顧**敏感財產個資防護**與**零幻覺法稅試算**。

- **正式線上展示**：[https://wealth-transfer.cjhang.com/](https://wealth-transfer.cjhang.com/)
- **瀏覽器即時驗算頁**：[https://wealth-transfer.cjhang.com/verify](https://wealth-transfer.cjhang.com/verify)

---

## Architecture

本專案刻意將「非結構化文件理解（AI 擅長）」與「法定稅額／特留分精算（確定性程式擅長）」解耦，採單向可稽核資料流：

```mermaid
flowchart LR
  A["原始客戶文件<br/>(未脫敏)"] --> B["Stage 0: 確定性 PII 預脫敏<br/>agents/scripts/redact-raw.mjs"]
  B --> C["Stage 1-4: AI 語意抽取與法條索引<br/>Demo: Codex / Claude Code<br/>Prod: AWS Bedrock Private VPC"]
  C --> D["個案四階段留存證據<br/>cases/&lt;case-id&gt;/01..04"]
  D --> E["契約檢核 + PII 阻擋 + .gov.tw 驗證<br/>agents/scripts/validate-and-publish.mjs"]
  L["單一法源真值庫<br/>agents/knowledge/legal-sources.json"] --> E
  E --> F["去識別化靜態資料包<br/>site/data/*.json"]
  F --> G["純前端 Vanilla ESM 應用<br/>site/index.html + site/js/domain/"]
  G --> H["Cloudflare Pages 靜態託管<br/>site/_headers (Strict CSP)"]
```

### 核心工程決策
- **零幻覺算稅（Deterministic Domain Layer）**：AI 僅負責抽取欄位、辨識紅旗與綁定 `sourceId`；所有遺產稅、配偶剩餘財產差額分配（民法 §1030-1）、分年贈與上限與特留分（民法 §1223）一律由 `site/js/domain/` 純函數即時重算並通過自動化單元測試。
- **兩段式資安防線（Defense in Depth）**：前後端共用同一份確定性遮罩引擎 `site/js/domain/pii-gateway.js`；發布前由 `validate-and-publish.mjs` 強制阻擋未遮罩身分證、手機、連續與連字號銀行帳號，以及非台灣政府 `.gov.tw` 官方網址。
- **單一真值源（Single Source of Truth）**：所有法源條文集中維護於 `agents/knowledge/legal-sources.json`，所有個案原件與稽核紀錄集中於 `cases/`；`site/data/` 為自動化檢核產出物，不應手動編輯。
- **零建置純靜態部署**：原生 HTML5 + CSS3 + Vanilla ESM，無 React／Vite／npm 依賴，支援 Cloudflare Pages 直接發布與本機完全離線展示。

---

## Built-in Domain Scenarios

內建兩組 100% 台灣在地化驗證案例，所有試算數值均與民國 115 年（2026）《遺產及贈與稅法》及《民法》條文對齊：

| 案例 ID | 家庭輪廓（市價規模） | 未規劃基準稅額 | 關鍵策略效益 | 模擬缺件偏差驗證 |
| :--- | :--- | :---: | :--- | :--- |
| `case-a-taipei-retiree` | 林氏雙北退休家庭（6,800 萬，全台前 5%～8%） | **206.4 萬**（現金僅 200 萬，缺口 6.4 萬） | 啟動 §1030-1 降至 **41.4 萬**；搭配合規壽險降至 **6.4 萬**、現金充足、特留分轉綠燈 | 漏交近 2 年匯款 300 萬（`doc-a07`）→ 低估 **-30.0 萬** |
| `case-b-sme-owner` | 陳氏傳產中小企業主（9,800 萬，全台前 2%～3%） | **526.4 萬**（10%，緊鄰 5,621 萬跳級線） | 啟動 §1030-1 降至 **206.4 萬**；導入閉鎖性公司防股權外流並補足次女特留分 | 漏交 500 萬廠房借款證明（`doc-b06`）→ 跨入 **15% 級距**多繳 **+57.15 萬** |

---

## Repository Structure

```text
.
├── AGENTS.md / CLAUDE.md                 # AI Coding Agent 規範總入口（Codex / Claude Code / Antigravity）
├── CONTRIBUTING.md                       # 雙開發者與非工程成員 Vibe Coding 協作指南
├── .github/workflows/ci.yml              # GitHub Actions 自動化契約、PII、同步與單元測試關卡
├── agents/
│   ├── knowledge/legal-sources.json      # 13 條台灣 115 年官方原始法源單一真值庫（law.moj.gov.tw）
│   ├── prompts/01..04.md                 # 本地 AI 四階段標準作業提示詞（extract / valuate / audit / brief）
│   └── scripts/
│       ├── redact-raw.mjs                # Stage 0 本機確定性 PII 預脫敏 CLI
│       └── validate-and-publish.mjs      # Schema、PII、sourceDocId、.gov.tw 驗證與 site/data/ 發布器
├── cases/
│   ├── case-a-taipei-retiree/01..04/     # 案例 A 四階段留存證據與模擬去識別化文件
│   └── case-b-sme-owner/01..04/          # 案例 B 四階段留存證據與模擬去識別化文件
├── design-system/wealth-transfer-advisory/ # Legal Services (Trust & Authority + Minimalism) 設計系統
├── docs/                                 # 市場研究、PRD、前端規範、資料契約、驗證邊界與展示腳本
├── site/                                 # Cloudflare Pages 純靜態發布目錄（Build output directory）
│   ├── index.html                        # 正式展示網站（含三階段互動與 PII 閘道現場實測盒）
│   ├── verify.html                       # 獨立靜態瀏覽器即時驗算測試頁（9 項核心驗算）
│   ├── 404.html / favicon.svg / _headers # 錯誤引導頁、品牌圖示與 Cloudflare 嚴格安全標頭
│   ├── css/style.css
│   ├── data/                             # 由 validate-and-publish.mjs 自動產生，請勿手改
│   └── js/
│       ├── core/                         # content-loader、store（含 getSafeStorage）、router
│       ├── domain/                       # pii-gateway、tax-rules-2026、tax-engine、reserved-share、dispatch-plan
│       ├── ui/                           # icons（0 emoji + escapeHtml）、citation-drawer
│       └── features/                     # market-band、collect、agent-audit、advisor-sandbox
└── tests/                                # Node 22 原生 test runner 自動化測試套件（29 tests）
```

---

## Quick Start

### Prerequisites
- **Node.js 22+**（使用內建 `node --test` 與 ESM，零第三方 npm 套件）
- **Python 3.x**（僅用於本機靜態 HTTP 預覽）

### Local Commands

```powershell
# 1. （選用）對含個資文字執行本機確定性預脫敏
node agents/scripts/redact-raw.mjs <input.txt> <output-redacted.txt>

# 2. 執行個案契約檢核、PII 掃描、.gov.tw 網址檢查並同步發布至 site/data/
node agents/scripts/validate-and-publish.mjs

# 3. 執行全套自動化驗算與安全測試（目前 29 / 29 PASS）
node --test tests/*.test.mjs

# 4. 啟動本機靜態伺服器（ES Modules 需透過 HTTP 開啟，請勿使用 file://）
python -m http.server 8000
```

啟動後於瀏覽器開啟：
- **正式互動網站**：`http://localhost:8000/site/index.html`
- **獨立瀏覽器即時驗算頁**：`http://localhost:8000/site/verify.html`

---

## Verification & CI Quality Gate

每次 push 或 Pull Request 至 `main`／`develop`，[`.github/workflows/ci.yml`](.github/workflows/ci.yml) 自動執行三道檢查：
1. `node agents/scripts/validate-and-publish.mjs` — 確保無 PII 外洩、無斷鏈 `sourceDocId`／`sourceId`、所有法源指向官方 `.gov.tw`。
2. `git diff --exit-code site/data/` — 確保 `site/data/` 與 `cases/` 及 `legal-sources.json` 保持嚴格同步。
3. `node --test tests/*.test.mjs` — 執行全部 **29 項自動化測試**：

| 測試檔案 | 涵蓋驗證重點 | 測試數 |
| :--- | :--- | :---: |
| `tests/legal-sources.test.mjs` | 13 條官方原始法源結構與 `.gov.tw` 網域、主計總處 D1–D9 單調性與警戒線 | 2 |
| `tests/pii-gateway.test.mjs` | 身分證／手機／連續與連字號帳號預脫敏、`redact-raw.mjs` CLI 實檔處理與法源預檢 | 3 |
| `tests/validator.test.mjs` | 阻擋未遮罩 PII、非官方 HTTPS 網址、空紅旗法源、未知 `sourceDocId` | 7 |
| `tests/cases-publish.test.mjs` | 雙案例四階段結構建置與發布完整性 | 1 |
| `tests/tax-engine.test.mjs` | 115 年 10%/15%/20% 累進公式、§1030-1、10 年贈與上限不透支、缺件跳級偏差、特留分與派工 | 10 |
| `tests/store-router.test.mjs` | 未知 Hash 路由容錯、`localStorage` 遭拒降級、沙盤原地更新不失焦、`escapeHtml` | 6 |

---

## Deployment & Security Headers

### Cloudflare Pages
| 設定欄位 | 建議值 |
| :--- | :--- |
| Framework preset | `None` |
| Build command | *(留空或 `exit 0`)* |
| Build output directory | `site` |

### Static Security Headers (`site/_headers`)
隨 `site/` 一併生效於 Cloudflare Pages：
- **Strict CSP**：`script-src 'self'`（全站零 inline script，`verify.html` 邏輯已獨立拆至 `site/js/verify-main.js`）、`frame-ancestors 'none'`、`object-src` 受限於 `default-src 'self'`。
- **防嗅探與點擊劫持**：`X-Content-Type-Options: nosniff`、`X-Frame-Options: DENY`、`Referrer-Policy: strict-origin-when-cross-origin`、`Permissions-Policy` 關閉相機／麥克風／定位／支付權限。

---

## Documentation Index

- [docs/README.md](docs/README.md) — 專案全套文件索引（`docs/00`～`docs/06` 與系統規格書／實作計畫）
- [docs/06-系統邊界說明與關鍵截圖.md](docs/06-系統邊界說明與關鍵截圖.md) — 一頁式系統資料風險、錯誤情境與法務邊界說明
- [AGENTS.md](AGENTS.md) — 供 AI Coding Agent 遵循之架構地圖、硬性護欄與完成驗證門檻
- [CONTRIBUTING.md](CONTRIBUTING.md) — 雙開發者與非工程成員協作操作指南

---

## Disclaimer & License

- **免責聲明**：本專案所有個案人物、證號、帳號、統編與地號皆為虛構脫敏資料；系統定位為「前期資產盤點、法稅風險初篩與家族溝通輔助工具」，不構成正式法律意見或稅務簽證，正式遺囑、閉鎖性公司章程與遺產贈與稅申報須委由執業律師與會計師依法辦理。
- **授權條款**：採 [MIT License](LICENSE) 授權（Copyright © 2026 Cheng Jhang & Wei Huang）。
