# 承典家族資產傳承顧問｜台灣中立接案傳承工作流展示網站

> 第 11 組（2 人小組）Demo Day 作品・純前端靜態互動網站 × 本機 AI Agent 證據管線 × 115 年（2026）確定性台灣法稅沙盤

**產品一句話**：鎖定台灣 3,000 萬～1 億元「準高資產族」服務真空，以「客戶文件盤點 → 本機 AI 脫敏與法條溯源 → 資深顧問確定性沙盤與跨專業派工」三階段透明工作流，展現接案型中立資產顧問（Family PM）如何安全、零幻覺地解決家族傳承落地卡關。

---

## 核心特色與兩組 100% 台灣在地案例

1. **案例 A｜林氏雙北退休家庭（市價 6,800 萬，全台前 5%～8%）**
   - 痛點：雙北兩間無貸款房產佔總市價 67.6%、名下存款僅 200 萬不夠繳 206.4 萬遺產稅、64 歲一次躉繳 700 萬壽險踩中實質課稅、前年匯給長子 300 萬購屋款依法併計遺產、口頭分配侵害次女法定特留分。
2. **案例 B｜陳氏傳產中小企業主家庭（市價 9,800 萬，全台前 2%～3%）**
   - 痛點：未上市家族公司 70% 股權估值 4,200 萬、緊鄰 5,621 萬「15% 稅率跳級線」（漏交 500 萬廠房銀行貸款證明即跳進 15% 級距平白多繳 57.15 萬）、長子接班與未進公司次女之特留分正面衝突、缺乏閉鎖性公司防股權外流機制。

---

## 專案目錄結構

- `AGENTS.md` — 供 Codex / Claude Code 本地帶框架 Agent 代理執行之規範總入口。
- `design-system/wealth-transfer-advisory/` — 透過 `ui-ux-pro-max` 產出之 Legal Services（Trust & Authority + Minimalism）設計系統與 Token。
- `docs/` — 依比賽 5 大角色留存之市場調研、設計規格書與實作計畫（`docs/01`～`docs/05` 採第 11 組逐步確認增量定稿，詳見 [docs/README.md](docs/README.md)）。
- `agents/` — 本機 AI 四階段提示詞 SOP（`prompts/`）、台灣 115 年官方原始法源單一真值庫（`knowledge/legal-sources.json`）、以及契約／PII 脫敏驗證與發布腳本（`scripts/validate-and-publish.mjs`）。
- `cases/` — 每個個案獨立保存 `01-raw-docs` → `02-agent-extract` → `03-legal-audit` → `04-advisor-brief` 四階段證據。
- `site/` — 純前端靜態網站（無後端、無建置打包、零執行期付費 API，Cloudflare Pages 發布目錄）：
  - `site/index.html`：正式模組化入口（Legal Services 深藍＋霧金風格，含階段 1 調閱指引與階段 2 PII 預脫敏現場實測盒）。
  - `site/verify.html`：獨立靜態瀏覽器驗算頁（隨 `site/` 一併部署於 Cloudflare Pages 亦可執行）。
- `tests/` — Node 自動化驗算與契約測試（`*.test.mjs`），以及可直接在瀏覽器檢視的即時驗算測試頁（`tests/index.html`）。

---

## 本機執行、驗證與測試

在專案根目錄執行：

```powershell
# 0. 本機確定性預脫敏示範（資料進入 AI 語意整理前先由純程式遮罩 PII）
node agents/scripts/redact-raw.mjs <原始文字檔> <脫敏輸出檔>

# 1. 執行個案契約檢核、PII 個資阻擋掃描，並發布去識別化靜態資料至 site/data/
node agents/scripts/validate-and-publish.mjs

# 2. 執行全套自動化驗算與單元測試（115 年稅法、特留分、缺件誤差、PII 阻擋、路由容錯）
node --test tests/*.test.mjs

# 3. 啟動純靜態預覽伺服器（勿直接以 file:// 開啟 ES Modules）
python -m http.server 8000
```

啟動後於瀏覽器開啟：
- **正式展示網站**：`http://localhost:8000/site/index.html`
- **瀏覽器端即時驗算測試頁**：`http://localhost:8000/tests/index.html`

---

## 靜態部署（Cloudflare Pages / GitHub Pages）

本網站為純靜態 HTML + CSS + Vanilla ECMAScript Modules，無須任何建置工具或環境變數：
- **Cloudflare Pages**：Framework preset 選 `None`、Build command 留空（或 `exit 0`）、Build output directory 填 `site`。
- **GitHub Pages**：發布根目錄後直接瀏覽 `/site/`，或將 `site/` 設為靜態發布目錄。

---

## 資料安全與法律免責界線

- 所有範例人物、身分證字號、帳號、統編、地號與保單號均為虛構去識別化資料；Demo 階段採「本機純程式預脫敏（`redact-raw.mjs`）→ AI 語意整理 → 確定性公式算稅」兩段式防線，正式商轉規劃採金融業合規之 **AWS Bedrock 零資料留存私有通道（VPC）＋ PII 遮罩閘道**，前端靜態網站永遠僅呈現脫敏後報告。
- 本系統定位為「前期資產盤點、風險初篩與家族溝通輔助工具」，所有最終公證遺囑、閉鎖性公司章程修訂、信託契約與遺產贈與稅申報，均須委由具執照之執業律師、會計師與地政士依法辦理。
