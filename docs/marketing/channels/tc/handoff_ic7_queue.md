# IC-7 入佇列室交接（前文達 15 萬收尾，尚未動任何成品檔）

## 已查證（可直接用）
- 成片 md5 bfc166471f73fb828c6776432ca64fd9 已用 raw.githubusercontent.com 抓到並核對相符（14681458 位元組）；封面 cover-real.png 1080×1920；script.md 已讀。AI-Mp4 在本容器 gh api 無權限，只能用 raw 網址。
- 台積電 LOGO 已在 site/articles/logos/2330.svg（SOURCES.md 有登記）；stocks 卡範本見 2026-11-15-tech-2nm.json（code 2330、mkt TWSE）。
- 出處（搜尋摘要，發文前人工開頁核對）：
  1. 台積電官網 CyberShuttle 多案共乘服務：https://www.tsmc.com/english/dedicatedFoundry/services/cyberShuttle ——多家客戶共用一套多專案光罩、降低試產光罩一次性成本；1998 年起提供（念稿已拿掉年份，文章也不寫年份與奈米數、不寫「每月最多十梯」以外的排程）。
  2. 台積電新聞稿（多案共乘由來）：https://pr.tsmc.com/english/news/2229
  3. 多案共乘通則：WikiChip https://en.wikichip.org/wiki/multi-project_wafer 、維基 https://en.wikipedia.org/wiki/Multi-project_wafer_service
  4. 光罩是單次最大開銷：AnySilicon https://anysilicon.com/mpw-cost-explained/ 、https://anysilicon.com/understanding-maskset-type-mpw-mlm-mlr-single-maskset/
  5. 不寫金額（念稿規定）；「最多省九成」是二手說法，不用。多案共乘費用通常不含封裝（AnySilicon），可寫成定性說明。

## 範本與流程
- 文章範本：site/articles/tech/2027-01-30-tech-ic-signoff.json（區塊型別 lead／sum／term／h／p／steps／table／img／compare／stack／stocks／mp4／cover／rel／callout）；index.json 加一列（date 2027-01-31）；#146：台積電卡要有 LOGO＋個股連結。
- 佇列範本：social/tc/queue/20270130_ic_signoff/（post.md、ig.txt、threads.txt、research.md、script.md、md5.txt、legal_review.md、article_review.md、cover.jpg、mp4）。scheduled_at 2027-01-31T18:00+08:00，weekday 日。
- 影片壓縮：IC-6 網站版約 834kbps h264＋aac（ffmpeg 可用）；放 site/media/tech/20270131v_ic_tapeout/video.mp4＋cover.jpg。文中圖用 ffmpeg 從成片抽格。
- dm_config：ic_tapeout 關鍵字「投片」已存在、回覆文已存在，不必加；三方審全過後只需把 legal_pending（約第 395 行）的 "ic_tapeout" 移除，meta_autoreply_table 第 7 列照 IC-6 前例視情況改。
- 三方審：finance-content-editor、art-director、legal-compliance 各派獨立子 agent；結果寫 article_review.md；全過 post.md 才改 approved、文章與 index 去 draft。
- pending_approvals.md 第 12 行 IC-7 改「已入佇列 main <commit>」。

## 注意
- 容器 main 本機分支會與 origin 分歧：用 `git checkout -B main origin/main`。
- 推 main 前 git grep 金鑰；只動文章與社群檔可跳 pytest（回報寫明）；推完跑 python scripts/deploy_wait.py --branch main，兩站 ✅ 才回報。

## 更新（12-07 02:40 台北）：成品已完成，只剩兩站 ✅ 與回報
- 已推 main：c03add7a（文章＋佇列＋approved）、46d27e66（待核准表）。三方審皆「修改後通過」，必改已改，見 social/tc/queue/20270131_ic_tapeout/article_review.md。
- 影片壓縮後 4820108 位元組（約 700kbps），md5 為原片 bfc166471f73fb828c6776432ca64fd9（佇列檔）。
- 待辦：`python scripts/deploy_wait.py --branch main`（容器打不開兩站，腳本背景跑中，pid 另查），兩站印 ✅ 才回報第十六棒主控 session_018gakVVCFZitJpUBa2qJRPY。
- 回報需附：commit、✅ 時間、三方審結論、文章網址 https://liguligu-puipui.com/#article/tech-ic-tapeout、md5、壓縮後大小、發文前人工核對事項（出處網址、「很早」旁白）。
