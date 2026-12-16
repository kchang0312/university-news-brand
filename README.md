# 大學品牌新聞評量與重製系統

依《大學品牌行銷新聞AI評量與重製操作手冊 V2.3（雙體例・行銷優先版）》開發的單頁網頁系統。

## 功能

- 選擇發布體例：A 報紙新聞、B 雜誌報導、C 雙版本（預設 A）
- 貼上新聞初稿與選填補充資料，由 AI 執行 SOP STEP 1–6
- 四構面八指標評分；加權得分、核心行銷得分（85 分）、總分、等級與重點報導門檻（總分 ≥ 80 且大學特色 ≥ 21）由網頁依手冊公式計算
- 重製稿核心行銷得分未提升時，自動依 STEP 6 再修訂一次
- 依 STEP 7 順序輸出：完整重製報導、核心行銷定位、評量比較、三項修改建議、三個候選標題、待補充及查證事項
- 一鍵複製報導或完整報告；最近 8 筆紀錄存於瀏覽器 localStorage

## 執行環境

系統有兩種呼叫 AI 的方式，頁面會自動判斷：

1. **claude.ai Artifact**：透過 `claude.use("sample")` 呼叫 Claude，不需金鑰或存取碼。
2. **Vercel 後端**（`api/claude.js`）：在 Vercel 或 GitHub Pages 開啟時，頁面會顯示「存取碼」欄位，經後端以 Anthropic API 金鑰呼叫 Claude（串流回傳）。API 金鑰只存在 Vercel 環境變數，不會出現在前端。

### 部署到 Vercel

1. 在 Vercel 匯入此 GitHub 儲存庫（Framework Preset 選 Other，不需建置指令）。
2. 在 Project Settings → Environment Variables 設定：
   - `ANTHROPIC_API_KEY`（必填）：Anthropic API 金鑰
   - `ACCESS_CODE`（必填）：使用者需輸入的存取碼
   - `ANTHROPIC_MODEL`（選填）：預設 `claude-opus-5-5`
   - `ALLOWED_ORIGINS`（選填）：允許跨網域呼叫的來源，預設 `https://kchang0312.github.io`
3. 重新部署。Vercel 網址即可直接使用。
4. 若也要讓 GitHub Pages 版本可用，將 `index.html` 中 `<meta name="api-base" content="">` 的 content 設為 Vercel 網址（例如 `https://university-news-brand.vercel.app`）。

API 使用量依 Anthropic 計費。存取碼請只提供給校內授權人員。

## 檔案

- `index.html`：完整前端系統（HTML、CSS、JavaScript 與作業手冊全文皆在同一檔案）
- `api/claude.js`：Vercel Serverless Function，代理呼叫 Anthropic API
- `vercel.json`、`package.json`：Vercel 設定

## 注意

評分屬編輯專業判斷，不代表已證實的招生效果。所有報導均須經過人工事實及倫理查證。
