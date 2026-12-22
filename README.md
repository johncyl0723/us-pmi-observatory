# 美國 PMI 與庫存週期觀測站

網站：https://johncyl0723.github.io/us-pmi-observatory/

資料與網站都放在這個儲存庫，由 GitHub 每天自動更新，不需要任何一台電腦開著。

- **自動更新**：每天台北時間約 07:47 開始。GitHub 的排程可能晚幾分鐘到數十分鐘。
- **手動更新**：到 [Actions](https://github.com/johncyl0723/us-pmi-observatory/actions/workflows/update.yml) 按 **Run workflow**。更新時會一併重新分析。
- **更新失敗**：讀不到的來源沿用舊值，並列在該次執行的摘要。全部來源都失敗時，該次執行會標示為失敗。

## 檔案

| 路徑 | 內容 |
| --- | --- |
| `state/state.json` | 目前資料、分析與歷史版本。過去的版本可從 git 紀錄取回 |
| `dashboard.html` | 網頁樣板 |
| `lib/` | 資料來源、檢查與判讀規則 |
| `refresh.mjs` | 更新一次資料 |
| `build-static.mjs` | 產生 `dist/` 靜態網站 |

本機執行需要 Node.js 24，不需安裝套件：`node --test`、`node refresh.mjs`、`node build-static.mjs`。

## 資料來源

FRED（37 組）、ISM 於 PR Newswire 發布的月報（2 組）、S&P Global 美國 PMI 初值與終值（2 組，取自 Trading Economics 的公開轉述，並非 S&P 直接授權）。美國服飾進口為 Census FT900 的固定快照，不會自動更新。數據權利屬原發布機構，本站僅供研究參考。
