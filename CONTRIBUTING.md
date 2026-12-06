# 團隊協作與 Vibe Coding 上手小抄（CONTRIBUTING）

這份指南寫給**非軟體工程背景的團隊成員**（與 AI 閱讀的 [`AGENTS.md`](AGENTS.md) 互補）。你不需要懂程式細節，只要照下面 5 個步驟就能安全地用 AI 一起改文案、補資料與預覽網站。

---

## 5 步安全改網站

### 步驟 1：先拉取最新進度
開啟終端機（PowerShell 或 VS Code 終端機），確認拿到隊友最新的改動：
```powershell
git pull origin develop
```

### 步驟 2：用台灣白話跟你的 AI 講需求
無論你用 Claude Code、Codex、Antigravity 或 Cursor，AI 都會自動讀取本專案的 `AGENTS.md`（或 `CLAUDE.md`）。你可以直接用白話下指令，例如：
- 「請先依 `AGENTS.md` 閱讀相關文件，幫我微調案例 B 的顧問覆核文案，先告訴我會改哪個檔再動手。」
- 「我剛做完財政部官網對帳，結果都是吻合的，請幫我更新 `docs/04-法稅規則驗證與風險邊界.md` 的對帳表。」
- 「我訪談了一位受測者，這是他的真實回答：[貼上原話]，請幫我記進 `docs/05-Demo展示與團隊分工紀錄.md`。」

> **兩個小提醒**：
> 1. 改完案例資料時，AI 會幫你改 `cases/` 裡面的原檔（不要手改 `site/data/`，那個是自動生成的）。
> 2. 千萬不要把真實親友的身分證字號或真實銀行帳號放進專案裡；若要測脫敏，先存進 `.gitignore` 保護的 `raw-input/` 資料夾，或直接用網頁階段 2 的現場實測盒。

### 步驟 3：改完一定要跑這兩行檢查
看到全部顯示 PASS、沒有紅字錯誤，就代表沒有改壞算稅公式或外洩個資：
```powershell
node agents/scripts/validate-and-publish.mjs
node --test tests/*.test.mjs
```

### 步驟 4：在本機瀏覽器打開看畫面
請透過本機伺服器開啟（不要在檔案總管直接雙擊 `index.html`）：
```powershell
python -m http.server 8000
```
接著用瀏覽器打開：
- 正式網站：`http://localhost:8000/site/index.html`
- 驗算測試頁：`http://localhost:8000/site/verify.html`

### 步驟 5：用繁體中文提交
確認畫面與 29 項測試都沒問題後，請 AI 幫你用繁體中文寫 commit 訊息並推送到 `develop` 分支（GitHub Actions 也會再自動幫我們雙重檢查一次）。
