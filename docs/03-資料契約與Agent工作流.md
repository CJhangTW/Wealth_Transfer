# 03｜資料契約與 AI Agent 工作流規格

- **文件版本**：1.0.0
- **對應比賽角色**：`03 Agent 與開發`（架構主責：張晟；案例資料與法條核對：黃齡緯）
- **對應實作目錄**：`AGENTS.md`、`agents/`、`cases/`、`site/data/`

---

## 1. 兩段式安全架構（Demo 期 vs. 正式商轉藍圖）

為回應金融法稅領域最高規格的個資隱私要求，本專案明確切分三層責任邊界：

```text
[原始客戶文件（含真實個資）]
        │
        ▼  ① 第一道防線：確定性 PII 預脫敏閘道（零模型、純程式）
        │     • Demo 期：本機執行 node agents/scripts/redact-raw.mjs
        │     • 商轉期：部署於顧問端或 AWS VPC 入口之 PII 遮罩閘道
        │     （阻擋／遮罩身分證、手機、12–16 碼連續與連字號銀行帳號）
        ▼
[已脫敏結構化文本]
        │
        ▼  ② 第二道防線：AI Agent 語意抽取與法條索引（不含算稅）
        │     • Demo 期：Codex / Claude Code 依 agents/prompts/01..04.md 執行
        │     • 商轉期：AWS Bedrock 企業零資料留存私有通道（Private VPC）
        ▼
[個案四階段留存證據（cases/<case-id>/01..04）]
        │
        ▼  ③ 第三道防線：確定性契約驗證、PII 二次阻擋與純公式算稅
        │     • 發布前：node agents/scripts/validate-and-publish.mjs 檢核並輸出 site/data/
        │     • 執行期：site/js/domain/ 純函數計算 115 年遺贈稅與特留分（零 LLM 幻覺）
```

---

## 2. 個案資料夾標準結構（`cases/<case-id>/`）

每個個案皆採完全一致的四階段留痕架構，便於評審稽核流程與團隊協作：

| 子資料夾 | 主要檔案 | 產出者 | 留存內容 |
| :--- | :--- | :--- | :--- |
| `01-raw-docs/` | `manifest.json`、`doc-*.txt` | 客戶蒐集＋預脫敏腳本 | 已去識別化模擬文件原件、台灣實務調閱管道、缺件影響說明 |
| `02-agent-extract/` | `extracted.json` | Agent 1（`01-extract.md`）＋ Agent 2（`02-valuate.md`） | 資產清冊（同時記錄 `marketWan` 與 `taxWan`）、負債清冊、繼承人分配基準、`piiRedactionLog` |
| `03-legal-audit/` | `audit.json` | Agent 3（`03-legal-audit.md`） | 法稅紅旗清單（`level`、`title`、`detail`、`sources[]`） |
| `04-advisor-brief/` | `brief.json` | Agent 4（`04-advisor-brief.md`）＋ 內部資深顧問 | `advisorHitl[]`（本地 AI 初判 vs. 資深顧問實務修正）與 `disclaimer` |

目前已完整建置並驗證通過之兩組個案：
- `cases/case-a-taipei-retiree/`（8 份文件、4 條紅旗、2 組顧問 HITL 覆核）
- `cases/case-b-sme-owner/`（7 份文件、3 條紅旗、2 組顧問 HITL 覆核）

---

## 3. 單一法源真值契約（`agents/knowledge/legal-sources.json`）

- 全案共維護 **13 條**經人工核對之台灣 115 年適用法律與稅務條文（涵蓋《遺產及贈與稅法》§10、§12-1、§15、§16-9、實質課稅八大特徵、§17、§17-1、§22；《民法》§1030-1、§1144、§1223；《公司法》閉鎖性專節；《信託法》）。
- 每筆法源必須具備 `id`、`jurisdiction: "TW"`、`statute`、`article`、`title`、`effectiveYear`、`summary` 與官方 `.gov.tw` HTTPS 網址（`law.moj.gov.tw`、`www.mof.gov.tw` 或 `www.dot.gov.tw`）。
- 個案 JSON 嚴禁重複硬編碼法條全文，一律僅引用 `sourceId`。

---

## 4. 確定性預脫敏與驗證發布指令

```powershell
# 1. 將未脫敏文字先行以確定性程式遮罩敏感個資
node agents/scripts/redact-raw.mjs <輸入檔> <輸出檔>

# 2. 驗證所有個案 Schema、PII 二次掃描、sourceDocId 參照、官方 .gov.tw 法源網址，並發布至 site/data/
node agents/scripts/validate-and-publish.mjs
```

驗證腳本強制阻擋以下任何違規情境（任一不符即以非 0 狀態碼中止且不寫入 `site/data/`）：
1. 任何欄位出現未遮罩台灣身分證字號（`[A-Z][12]\d{8}`）、手機號碼（`09XX-XXX-XXX`）、12–16 碼連續或連字號銀行帳號。
2. 資產或負債項目之 `sourceDocId` 不存在於 `01-raw-docs/manifest.json`。
3. 紅旗未綁定任何 `sourceId`，或任一 `sourceId` 不存在於 `legal-sources.json` 或未使用政府官方 `.gov.tw` 網址。
