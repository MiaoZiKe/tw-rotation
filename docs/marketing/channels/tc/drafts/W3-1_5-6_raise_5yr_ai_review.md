# 封面審查紀錄（ai_review）：W3-1_5-6_raise_5yr
- 審的圖：docs/marketing/channels/tc/drafts/covers/W3-1_5-6_raise_5yr_cover.jpg（1080×1350）
- 產圖：social/tc/queue/20261202_w3w12_covers/render.py（程式繪製，版型沿用 carousel_kit；無 AI 生圖、無照片；封面無公司名，故封面不放公司 LOGO）
- 封面句：5 年加薪，哪家最多？（9 字；稿件第 1 頁封面句），與稿件相同，未改稿件正文
- 審查人：視覺總監；時間：2026-12-01（台北）

## 結論：通過（封面圖形版）。LOGO：依 lessons #121（Andy 12-04 拍板）照放 LOGO
依 lessons #121（Andy 12-04 拍板）照放 LOGO，並依 #116 公司名配 LOGO。本封面的封面句與圖形皆不出現公司名，LOGO 與公司名一一對應的規則在封面無對象，故封面不加 LOGO（硬加會變成沒有公司名的孤立 LOGO，違反一一對應）。內頁：稿件 LOGO 欄指定放 LOGO 的公司＝頁 3 台積電、智邦；頁 4 華泰、瑞昱、廣達；頁 5 台積電；頁 6 台積電、廣達、聯發科、聯電；LOGO 取官方素材（data/logos 或公司官網），不重畫、不變形、不改色，內頁已於 2026-12-04 出圖並逐頁核對（見文末「內頁審查」）。

| # | 規則 | 結果 | 說明 |
|---|---|---|---|
| 1 | #117／#119 提問式鉤子、一句、約 15 字內 | 通過 | 句子見上，3 秒內讀完 |
| 2 | #119 封面不放小字 | 通過 | 除頂列頻道角標（沿用既有版型）外，全是 112px 大字與圖形 |
| 3 | 封面無數字 | 通過 | 稿件標示封面「無數字」；圖形只表示方向，無刻度無數字（W12-1 標題的 15% 是稿件封面句本身） |
| 4 | #107 封面切題 | 通過 | 用示意圖形而非無關廠房照；若 Andy 要求照片，需另取授權照 |
| 5 | #116／#121 公司名配 LOGO | 通過（封面無對象） | 封面無公司名，不加 LOGO；內頁 LOGO 清單見結論，依 #121 照放 |
| 6 | 比比不出現 | 通過 | 無 |
| 7 | 主色克制 | 通過 | 藍橘品牌色加灰階，橘色只給重點一處與標題關鍵詞 |
| 8 | 與法遵 C1／C4 | 不適用 | 封面無公司名、無數字；聲明在說明文 |

## 重疊檢查
2026-12-04 依 #121 重新執行 render.py 出圖並複跑：重疊檢查 0 筆（六篇 issues 皆空，overlap_report.json 已更新），封面圖檔與 12-01 版位元一致（封面無公司名，無 LOGO 可加）。以下為檢查方式：
程式重疊檢查（carousel_kit.check，圖形、標題、頂列兩兩比對＋超出畫布）：0 筆重疊；報告 docs/marketing/channels/tc/drafts/covers/overlap_report.json。人工看 1080 與 540 縮圖：標題不被圖形壓住、圖形不頂邊（圖卡內留白 ≥ 40px）。

## 建議（不動稿件）
無。

## 內頁審查（2026-12-04）
- 審的圖：docs/marketing/channels/tc/drafts/pages/W3-1_5-6_raise_5yr/p02.jpg～p07.jpg（1080×1350，程式繪製，無 AI 生圖、無照片）
- 出圖：social/tc/queue/20261204_w3w12_pages/render.py（文字直接讀稿件「精簡貼文」表，未改稿件）
- 審查人：視覺總監；時間：2026-12-04（台北）

### LOGO 逐頁核對（#116／#121：公司名＝LOGO 一一對應、照放官方 LOGO、不加無合作關係聲明）
| 頁 | 公司名 | LOGO 檔 | 來源授權 |
|---|---|---|---|
| p03 | 台積電 | data/logos/hd/2330_commons2.png | Commons TSMC_wordmark.svg，公有領域 |
| p03 | 智邦 | data/logos/hd/2345_commons0.png | Commons Accton_logo.svg，公有領域 |
| p04 | 華泰 | data/logos/hd/2329_official.png | 官網 ose.com.tw 原圖（180px 圖示，縮 0.72 倍） |
| p04 | 瑞昱 | data/logos/hd/2379_commons0.png | Commons Realtek_logotype.svg，公有領域 |
| p04 | 廣達 | data/logos/hd/2382_commons1.png | Commons Quanta_Computer.svg，公有領域 |
| p05 | 台積電 | data/logos/hd/2330_commons2.png | Commons TSMC_wordmark.svg，公有領域 |
| p06 | 台積電 | data/logos/hd/2330_commons2.png | Commons TSMC_wordmark.svg，公有領域 |
| p06 | 廣達 | data/logos/hd/2382_commons1.png | Commons Quanta_Computer.svg，公有領域 |
| p06 | 聯發科 | data/logos/hd/2454_commons1.png | Commons MediaTek_Logo_wiki.svg，公有領域 |
| p06 | 聯電 | data/logos/tc/umc.com.png | Commons UMC-Logo.svg，公有領域（等比放大 1.35 倍，目視仍清楚） |

核對結果：頁面上每個公司名都有對應 LOGO、每個 LOGO 都有對應公司名，無缺漏、無孤立 LOGO；LOGO 等比縮放、未改色、未重畫；頁面無「與該公司有合作」類聲明。比比未出現。

### 重疊檢查
- 程式：pages/overlap_report.json，本篇各頁 0 筆重疊、公司名缺 LOGO 0 筆。
- 人工抽格：逐頁（p02～p07）縮圖目視，重點看 p03、p04、p06：標題、內文、LOGO 卡、頂列頁碼互不壓住、不出框、留白足夠；頁尾 CTA 頁（留言鈕與「下一篇」）不重疊。

### 其他項目
主色克制：藍橘品牌色加灰階，橘色只給數字與關鍵詞；字級統一；各頁版面一致。

### 結論：通過（內頁 p02～p07）
未改 render.py、未改稿件。小建議（不擋）：無。status 維持 draft，不碰排程、不發文。
