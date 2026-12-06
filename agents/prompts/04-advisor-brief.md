# Agent 4｜資深顧問交接摘要與人工覆核 SOP（04-advisor-brief）

## 角色任務
彙整前三個 Agent 的輸出至 `04-advisor-brief/brief.json`，明確留下 **Human-in-the-Loop（內部資深顧問人工覆核）** 的修訂對照與專業免責界線。

## 必要欄位
1. `advisorHitl`：至少 2 組「`aiDraft`（本地 AI 初判）vs. `advisorFix`（內部資深顧問實務修正）」，點出 AI 無法自動確認的實務條件（例如婚前／繼承財產舉證、已生效保單解約折損、未分配盈餘成長、家族情感平衡）。
2. `disclaimer`：明確宣告本報告為前期盤點與溝通輔助，正式遺囑、信託契約與稅務申報須由合作執業律師與會計師依法辦理。
