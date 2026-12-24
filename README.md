# 美國 PMI 與庫存週期觀測站

網站：https://johncyl0723.github.io/us-pmi-observatory/

資料與網站都放在這個儲存庫，由 GitHub 每天自動更新，不需要任何一台電腦開著。

- **自動更新**：每天台北時間 01:17 起每小時嘗試一次，當天更新成功後就不再重複。GitHub 的排程可能延遲數小時，所以從凌晨開始，讓資料在早上前備妥。
- **手動更新**：到 [Actions](https://github.com/johncyl0723/us-pmi-observatory/actions/workflows/update.yml) 按 **Run workflow**。更新時會一併重新分析。
- **更新失敗**：讀不到的來源沿用舊值，並列在該次執行的摘要。全部來源都失敗時，該次執行會標示為失敗。

## 檔案

| 路徑 | 內容 |
| --- | --- |
| `state/state.json` | 目前資料、分析與歷史版本。過去的版本可從 git 紀錄取回 |
| `state/ism-history.json` | 2012-07 起的 ISM 新訂單與自有存貨指數，供四段圖計算 |
| `site/` | 網頁（五個分頁）與圖檔。`phase.js` 是庫存週期四段圖的判斷規則 |
| `dashboard.html` | 2026-12-22 以前的舊版網頁，已不發布，保留備查 |
| `lib/` | 資料來源、檢查與判讀規則 |
| `refresh.mjs` | 更新一次資料 |
| `build-static.mjs` | 產生 `dist/` 靜態網站 |

本機執行需要 Node.js 24，不需安裝套件：`node --test`、`node refresh.mjs`、`node build-static.mjs`。

## 資料來源

FRED（37 組）、ISM 於 PR Newswire 發布的月報（2 組，另讀取製造業 18 個產業的增減名單）、S&P Global 美國 PMI 初值與終值（2 組，取自 Trading Economics 的公開轉述，並非 S&P 直接授權）。美國服飾進口為 Census FT900 的固定快照，不會自動更新。首頁的公布日取自 ISM 與 Census 的 2027 年表，寫在 `site/index.html` 的 `CAL`，2027 年底前需補上新年度。數據權利屬原發布機構，本站僅供研究參考。
