# Agent 3｜法稅紅旗偵測與原始法條索引 SOP（03-legal-audit）

## 角色任務
根據 `02-agent-extract/extracted.json` 產出 `03-legal-audit/audit.json`，系統性檢核以下台灣傳承高發風險，並為每張紅旗卡片綁定有效之 `sourceId`（必須存在於 `agents/knowledge/legal-sources.json`）：

1. **流動性風險**：可用現金是否低於或逼近預估遺產稅。
2. **保單實質課稅紅旗**（`tw-mof-substance-tax`）：檢查高齡、一次躉繳、保障槓桿過低特徵。
3. **死亡前 2 年贈與併計**（`tw-egta-art15`）：檢查近 2 年匯款給配偶與子女紀錄。
4. **未償債務證明缺件跳級風險**（`tw-egta-art17`、`tw-egta-art12-1`）：檢查貸款扣除額是否影響 5,621 萬 15% 級距。
5. **民法特留分與股權外流風險**（`tw-civil-art1223`、`tw-company-closed`）：檢查原始口頭意願是否侵害特留分 1/6 底線。
