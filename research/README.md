# 歷史驗證

用政府的分產業實際訂單、庫存與工業生產，檢查 ISM 製造業訊號是否領先（2012-10 至 2026-11，166 個月）。

- `collect.mjs`：由 Actions 抓取 ISM 月報與 FRED，寫入 `ism.json`、`fred.json`
- `parse.py`：整理產業名單、指數與回覆比例，寫入 `panel.json`；名單數與報告所述產業數不符者不採用
- `validate.py`：產業層級的主要檢定，寫在看結果之前
- `aggregate.py`：產業廣度、庫存階段、回覆結構
- `breadth.py`、`robust.py`：看過首輪結果後加做的穩健性檢查，屬探索性質
- `*.txt`：各檔的輸出

執行：`python3 -I research/parse.py`，再執行其餘各檔（需要 numpy、pandas）。官方數據為最新修訂值，不是當時公布值。
