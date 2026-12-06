# 本地 AI Agent 工作流與知識庫說明

本資料夾存放用於離線／本機處理客戶資產文件之 Agent 定義、提示詞模板與官方原始法源索引。

## 設計原則（資安與零幻覺）
1. **敏感文件不上公網**：客戶模擬文件由本機 Agent 於受控環境讀取並執行 PII 脫敏，不直接透過公開網頁傳送至外部 LLM API。
2. **AI 負責理解與檢索、規則引擎負責算稅**：Agent 輸出結構化資產項目、紅旗偵測與法源索引（`sourceId`）；實際稅額、級距與沙盤重算統一由前端確定性規則引擎計算並經單元測試驗算。
3. **Human-in-the-Loop**：所有 Agent 產出皆須進入個案的 `04-advisor-brief/`，留存內部資深顧問審閱與修正紀錄後，才發布至前端網站。

## 執行模式（Codex / Claude Code 框架代理）
本專案不另寫外部 LLM API 呼叫器，而是由帶有框架之 **Codex** 或 **Claude Code** 本地代理依序讀取 `prompts/` 規範與個案 `01-raw-docs/` 執行分析，再透過 `scripts/` 內之確定性檢核腳本驗證 JSON 契約、PII 遮罩與 `sourceId` 法源引用後發布至 `site/data/`。

## 目錄規劃
- `prompts/`：四階段 Agent 提示詞模板（`01-extract`、`02-valuate`、`03-legal-audit`、`04-advisor-brief`）。
- `scripts/`：資料契約驗證、PII 檢核與 `cases/` → `site/data/` 發布腳本。
- `knowledge/`：官方原始法條與稅務來源索引庫（`legal-sources.json`）。
