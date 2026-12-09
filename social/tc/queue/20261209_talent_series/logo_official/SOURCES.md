# 官方 LOGO 來源紀錄（2026-12-09 查找，未完成）

## 結果摘要

本次**一個檔案都沒有下載成功**，原因是環境網路限制，不是找不到來源：

1. 各公司官網（mediatek.com、novatek.com.tw、realtek.com、chicony.com、largan.com.tw、phison.com、winbond.com、inventec.com、arcadyan.com 等 17 家官網網域）經代理一律回 403（「no rule or network setting allows this host」），此環境不允許連線。
2. 只有 `commons.wikimedia.org`（API 可用）與 `upload.wikimedia.org` 可連，但檔案下載端回 429（Wikimedia 對本環境共用出口 IP 限流），等待約 15 分鐘仍未解除。
3. 未用改 User-Agent 等方式繞過限流。

## 已在維基共享資源確認存在的候選檔（尚未下載、尚未檢查圖像內容）

| 代號 | 公司 | 候選檔（commons.wikimedia.org/wiki/…） | 尺寸（API 回報） | 授權標示 | 備註 |
|---|---|---|---|---|---|
| 2454 | 聯發科 | File:MediaTek logo.svg（備選 File:MediaTek-Logo.svg） | 1024×268 | Public domain | 下載需確認是黑字橫式；與旺矽（黃底黑 M）不同來源 |
| 2379 | 瑞昱 | File:Realtek logotype.svg | 383×76 | Public domain | |
| 2385 | 群光 | File:Chicony Electronics wordmark.svg | 3155×938 | Public domain | |
| 3008 | 大立光 | File:Largan Precision Company logo.svg | 176×34 | Public domain | |
| 5269 | 祥碩 | File:ASMedia logo.png | 9654×3543 | CC0 | |
| 8299 | 群聯 | File:Phison-logo.svg（備選 File:Phison logo.svg） | 230×44 | Public domain | |
| 2344 | 華邦電 | File:Winbond Company Logo.svg（備選 File:Winbond Electronics logo.svg） | 787×107 | CC BY-SA 4.0 | 使用需標示出處 |
| 2356 | 英業達 | File:Inventec.svg（備選 File:Inventec.png） | 256×42 | Public domain | |
| 3596 | 智易 | File:Logo of Arcadyan.svg | 未查 | 未查 | 只在搜尋結果出現，尚未查詳情 |

上表檔案實際下載 URL 形式為 `https://upload.wikimedia.org/wikipedia/commons/<hash>/<檔名>`，限流解除後可直接補抓。

## 查無清單

| 代號 | 公司 | 查過的來源 |
|---|---|---|
| 3034 | 聯詠 | 共享資源搜尋「Novatek logo」只出現俄羅斯 Novatek（天然氣公司，非聯詠，不可用）；「Novatek Microelectronics」搜尋兩次逾時／無結果；官網 novatek.com.tw 被代理擋 |
| 2354 | 鴻準 | 共享資源搜尋「Foxconn Technology Group logo」無相關檔；官網未能連線 |
| 6191 | 精成科 | 共享資源搜尋無相關檔；官網未能連線 |
| 2404 | 漢唐 | 共享資源搜尋「Marketech」「Marketech International」無結果；官網 marketech.com.tw 被擋 |
| 6223 | 旺矽 | 共享資源搜尋「MPI Corporation」無相關檔；官網 mpi.com.tw 被擋（黃底黑 M 未取得） |
| 7769 | 鴻勁 | 共享資源搜尋「Hon Precision」兩次逾時／無結果；官網未能連線 |
| 3592 | 瑞鼎 | 共享資源搜尋「Raydium Semiconductor」無結果；官網未能連線 |
| 3006 | 晶豪科 | 共享資源搜尋「Elite Semiconductor Memory」只有晶片照片（EliteMT/ESMT 標示），無 LOGO 檔；官網 esmt.com.tw 被擋 |
