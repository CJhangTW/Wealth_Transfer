# AGENTS.md｜承典家族資產傳承顧問工作流專案規範

本文件供所有在本儲存庫協作的 AI Agent（Codex / Claude Code / Antigravity / Cursor）遵循，特別確保**非軟體開發背景之團隊成員進行 Vibe Coding** 時，AI 能精準理解本專案架構、優先閱讀既有文件，且不破壞既有測試、視覺規範或資安邊界。

## 1. 與非開發成員協作原則
- **白話溝通與先確認再大改**：先用台灣白話說明「要改哪個檔案、會影響哪個畫面」，取得確認再執行跨檔案改動。
- **嚴格防幻覺**：修改文案、數字、財政部官網對帳表（`docs/04`）或受測者回饋表（`docs/05`）時，**只記錄使用者明確提供的真實資料或實際跑出的測試輸出**；尚未實測的項目保持空白待填，嚴禁代為捏造訪談回饋、截圖或法條。
- **繁體中文一致**：所有使用者介面文案、文件與 Git commit 訊息一律使用**台灣繁體中文**。

## 2. 動手前必讀：依任務分支閱讀既有文件（Context Pointers）
請勿憑猜測修改。凡涉及下列任一任務，**動手前先讀取對應文件**：

| 本次任務類型 | 必先讀取檔案 | 用途 |
| :--- | :--- | :--- |
| 了解專案全貌、背景與本機啟動方式 | `README.md`、`docs/README.md` | 快速掌握專案結構、操作指令與文件索引 |
| 修改業務情境、案例故事、痛點或市場數據 | `docs/00-市場研究與背景資料.md`、`docs/01-業務情境與產品需求.md` | 核對官方主計總處／財政部數據與雙案例規格 |
| 調整畫面排版、配色、字體、按鈕或前端元件 | `design-system/wealth-transfer-advisory/MASTER.md`、`docs/02-網站架構與前端規範.md` | 遵守 Legal Services（深藍 `#152A47`＋霧金 `#C8A23E`、0 emoji、無障礙）規範 |
| 新增／修改個案資產文件、AI 稽核紅旗或法條索引 | `docs/03-資料契約與Agent工作流.md`、`agents/README.md`、`cases/README.md` | 遵守 `cases/` 四階段格式、PII 遮罩與單一法源契約 |
| 調整 115 年遺贈稅公式、特留分邏輯或補對帳紀錄 | `docs/04-法稅規則驗證與風險邊界.md` | 核對法定稅率級距、缺件誤差基準與免責界線 |
| 編修簡報大綱、Demo 影片腳本、分工矩陣或填入真實試用回饋 | `docs/05-Demo展示與團隊分工紀錄.md` | 對齊 7 頁簡報、4 分鐘錄影分鏡、雙開發者分工與三層備援 SOP |
| 檢視或更新 1 頁系統邊界說明與 5 張關鍵截圖規格 | `docs/06-系統邊界說明與關鍵截圖.md` | 明確揭露資料風險、5 大錯誤／缺件情境與非執業法律意見邊界 |
| 查閱完整定案系統規格（含已決策之設計取捨） | `docs/superpowers/specs/2026-12-06-wealth-transfer-demo-design.md` | 衝突時以此份已核准規格書為最終依據 |

## 3. 專案架構與「唯一正確修改位置」地圖（Single Source of Truth）
本網站採「**資料源（`cases/`、`agents/`）→ 確定性檢核發布 → 純靜態前端（`site/`）**」單向資料流。請務必在正確位置修改：

| 你想改動的內容 | 唯一正確修改位置 | 連動與注意事項 |
| :--- | :--- | :--- |
| 案例 A／B 的文件、資產、負債、紅旗或顧問覆核 | `cases/<case-id>/01-raw-docs/`～`04-advisor-brief/` | 改完後執行 `node agents/scripts/validate-and-publish.mjs` 自動生成 `site/data/`；**勿直接手改 `site/data/case-*.json`** |
| 台灣 115 年法條摘要與官方網址 | `agents/knowledge/legal-sources.json` | 全站唯一法源真值；改完執行發布腳本同步至 `site/data/legal-sources.json` |
| 115 年遺產稅、§1030-1、分年贈與、特留分、派工公式 | `site/js/domain/`（`tax-rules-2026.js`、`tax-engine.js`、`reserved-share.js`、`dispatch-plan.js`） | 純確定性函數（零 DOM 依賴），修改須同步更新 `tests/tax-engine.test.mjs` 與 `site/verify.html` |
| PII 個資偵測與預脫敏規則 | `site/js/domain/pii-gateway.js` | 前後端共用（被階段 2 實測盒、`redact-raw.mjs`、`validate-and-publish.mjs` 共同引用） |
| 網站頁面版型與三階段互動畫面 | `site/index.html`、`site/css/style.css`、`site/js/features/`（`market-band`、`collect`、`agent-audit`、`advisor-sandbox`） | 保持原生 HTML/CSS/Vanilla ESM；階段 3 維持 `canPatchSandboxInPlace` 原地更新防滑桿失焦 |
| 頁面狀態、Hash 路由與側欄 | `site/js/core/`（`store.js`、`router.js`、`content-loader.js`）、`site/js/ui/` | 保留 `getSafeStorage` 容錯與 `escapeHtml()` 跳脫 |

## 4. 不可逾越之專案護欄（Hard Guardrails）
- **純靜態零建置**：`site/` 僅使用原生 HTML5 + CSS3 + Vanilla ECMAScript Modules，對應 Cloudflare Pages（Build output directory：`site`）；保持零後端伺服器、零資料庫、零建置工具（不執行 `npm install` 引入 React/Vite/Tailwind）、零線上付費 LLM API。
- **100% 台灣在地化**：所有文案、案例與法條皆採台灣白話與民國 115 年（2026）法規，聚焦台灣本土家庭與中小企業傳承，不混入外國稅法或陌生外商術語。
- **兩段式資安防線**：Demo 期採「本機純程式預脫敏（`agents/scripts/redact-raw.mjs`）→ AI 語意整理 → 確定性公式算稅」；正式商轉採金融業合規之 **AWS Bedrock 零資料留存私有通道（VPC）＋ PII 遮罩閘道**。所有案例檔案均須使用虛構脫敏值（如 `A123***789`、`004-****-8901`），並經 `validate-and-publish.mjs` 阻擋實格式個資與非政府 `.gov.tw` 網址。
- **零幻覺算稅與法務邊界**：所有稅額、流動性缺口、缺件誤差與特留分數字一律由 `site/js/domain/` 確定性規則計算並經測試驗證；所有畫面與報告保留「前期盤點與溝通輔助，非執業律師／會計師正式意見」免責聲明。
- **視覺一致性**：遵守 Legal Services（Trust & Authority + Minimalism）風格——深海軍藍 `#152A47`/`#1E3A5F`、霧金 `#C8A23E`、純白與霧灰 `#F7F9FC` 交錯、襯線大標、等寬數字 `tabular-nums`、使用 `site/js/ui/icons.js` 內建 SVG 圖示（不使用 emoji）。

## 5. 本地 AI Agent 個案處理 SOP
處理 `cases/<case-id>/` 新案或更新既有個案時，依序執行：
0. **預脫敏閘道**：若來源文字含原始個資，先執行 `node agents/scripts/redact-raw.mjs <原始檔> <脫敏輸出檔>`。
1. `agents/prompts/01-extract.md`：讀取 `01-raw-docs/` 輸出 `02-agent-extract/extracted.json`（含 `piiRedactionLog` 與 `sourceDocId` 綁定）。
2. `agents/prompts/02-valuate.md`：依《遺贈稅法》§10 區分 `marketWan` 與 `taxWan`。
3. `agents/prompts/03-legal-audit.md`：輸出 `03-legal-audit/audit.json`，每條紅旗至少綁定一個有效 `sourceId`。
4. `agents/prompts/04-advisor-brief.md`：輸出 `04-advisor-brief/brief.json`，明確記錄「AI 初判 vs. 資深顧問人工覆核（HITL）」與免責聲明。

## 6. 每次修改之完成門檻（Completion Criteria）
任何程式、個案資料或法源修改完成前，**必須實際執行並確認全部通過**才可回報完成或提交：

```powershell
# 1. 契約驗證、PII 個資阻擋掃描、官方 .gov.tw 網址檢查並發布至 site/data/（須 exit 0）
node agents/scripts/validate-and-publish.mjs

# 2. 執行全套自動化驗算與單元測試（須 100% PASS，目前 29/29）
node --test tests/*.test.mjs

# 3. 本機靜態伺服器預覽（ES Modules 須透過 HTTP 開啟，勿直接雙擊 file://）
python -m http.server 8000
# 預覽正式網站：http://localhost:8000/site/index.html
# 預覽瀏覽器即時驗算頁：http://localhost:8000/site/verify.html
```
