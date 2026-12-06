# 交接：②科技透明圈「台積電系列」輪播子聊天室（12-06 台北，前文超過 25 萬 token 收尾）

## 已完成
| 項目 | 檔案 | 提交 |
|---|---|---|
| 台積電系列題庫：Andy 12 題＋研調三批（9＋11＋13）＝45 題，另投資面附錄 8 題 | `carousel_tsmc_series_topics_20261204.md`／`.html` | 1d9ca0c、06cb45c9、66ecab92 |
| 新系列「半導體圈內最常問」23 題 | `carousel_semi_industry_faq_20261205.md`／`.html` | 66ecab92 |
| 兩份 HTML 網址改可點連結 | 同上 `.html` | 8921e3eb |

兩份題庫與 HTML 都已用 SendUserFile 附給 Andy。

## 待辦（等 Andy）
- 等 Andy 排兩個系列的主題順序；排定前不擬稿、不排程、不改任何稿件 status。
- 擬稿時：數字全部重查；網址是搜尋摘要整理、未逐一開頁核對（Dcard／PTT 要人工開頁）；匿名指控不寫成事實；選股味重的題目（半導體系列第 5、15、16、17、20 題）只講原理；守 lessons #117、#125。

## 工具
- 轉 HTML：`python3 md2html.py 輸入.md 輸出.html "標題"`（需 `pip install markdown`；腳本內容見本檔提交前的子聊天室暫存區，可依同樣做法重寫：Markdown 轉 HTML、表格可橫捲、網址轉短連結、深淺色）。
- 本機主倉庫 git fetch 極慢；改用 `git clone --depth 1 --filter=blob:none --sparse` 小複本提交推送較快。

## 上層
- ②頻道主控現役：第九棒 session_018gakVUzfJJinNf18YKMznM（以 `docs/ops/session_registry.json` 為準）。
