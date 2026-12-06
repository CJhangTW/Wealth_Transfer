# AGENTS.md｜承典家族資產傳承顧問工作流專案規範

本文件供本地帶框架 AI Coding Agent（Codex / Claude Code / Antigravity）於本儲存庫執行工作流與開發時長期遵循。

## 1. 專案硬性約束
- **純靜態前端**：`site/` 僅包含原生 HTML5 + CSS3 + Vanilla ECMAScript Modules，不得引入後端伺服器、資料庫、付費雲端 LLM API 或建置打包工具。
- **100% 台灣在地化**：所有文案、案例與法條皆使用台灣本土白話與民國 115 年（2026）法規，不得引入外國稅法或陌生外商術語。
- **零幻覺算稅邊界**：本地 AI Agent 負責「非結構化文件抽取、PII 遮罩、法源索引與紅旗敘述」；所有遺產稅、§1030-1 差額分配、分年贈與上限與特留分數字一律由 `site/js/domain/` 確定性規則引擎計算並通過 `tests/` 驗算。
- **單一法源真值**：所有法律條文僅維護於 `agents/knowledge/legal-sources.json`，個案與前端一律以 `sourceId` 引用。
- **敏感個資阻擋**：任何新增或修改之個案檔案必須先通過 `node agents/scripts/validate-and-publish.mjs`（內建 PII 實格式掃描與 `sourceId` 參照檢查）方可發布至 `site/data/`。
- **Git Commit 規範**：所有 Git commit 訊息一律使用**繁體中文**。

## 2. 本地 AI Agent 四階段個案處理 SOP
針對 `cases/<case-id>/` 執行分析時，依序遵循以下四份提示詞規範：
1. `agents/prompts/01-extract.md`：讀取 `01-raw-docs/` 並輸出 `02-agent-extract/extracted.json`（含 PII 脫敏日誌與缺件檢核）。
2. `agents/prompts/02-valuate.md`：依《遺產及贈與稅法》§10 區分市價與計稅基準（土地公告現值、房屋評定價格、未上市淨值）。
3. `agents/prompts/03-legal-audit.md`：輸出 `03-legal-audit/audit.json`，每條紅旗皆須綁定 `agents/knowledge/legal-sources.json` 中有效之 `sourceId`。
4. `agents/prompts/04-advisor-brief.md`：輸出 `04-advisor-brief/brief.json`，明確記錄「AI 初判 vs. 資深顧問人工覆核（Human-in-the-Loop）」修正紀錄與免責邊界。

完成後務必執行驗證與發布：
```powershell
node agents/scripts/validate-and-publish.mjs
node --test tests/*.test.mjs
```
