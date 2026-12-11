---
channel: tc
status: draft
andy_approved: 2026-12-11「T-2 核准可以準備發布」（②主控室，對象 v3-preview md5 80d2fcaf）
blocked_by: 成片畫面出處列約 2～40 秒寫「research.md」（內部檔名，#7），需只重渲染畫面（配音不動）並經 Andy 同意換片（#155）；見 review_art.md
scheduled_at: 2027-02-04T18:00+08:00
weekday: 四
platforms: ig, threads
media: video
video: tech-type-ai.mp4
images: cover.jpg
title: 科技透明圈影片：AI 為何用顯示卡？同時做幾千件小事（IC 種類第 2 集）
hook_type: 問句
---
# 頻道②「科技透明圈」：影片「AI 為何用顯示卡？」（GPU 與 AI 加速器，IC 種類系列第 2 集）

- 依據：IC 種類系列 T-2（上一集 T-1「手機的大腦」、下一集 T-3「電源晶片」）。
- 狀態：draft（Andy 已核准成片，status 改 approved 與發文授權由②主控室處理；本棒不改）。
- 核准：✅ Andy 12-11「T-2 核准可以準備發布」（②主控室；pending_approvals.md T-2 列）。
- 成片：AI-Mp4 claude/tech-type-ai e830caa `out-preview/tech-type-ai/tech-type-ai.v3.mp4`（與核准的 v3-preview 同檔），60.80 秒，1080×1920／30fps，md5 80d2fcafd2d3e07a8199024a84392881（本資料夾 tech-type-ai.mp4，md5.txt 同值）。
- 封面：照 IC-7／IC-8 封面版型（AI-Mp4 Cover 組件，同頁首、同字級與配色），由 script.json cover 渲染 → cover.jpg；主句「AI 為何／用顯示卡？」（提問、9 字、無小字，#145）；右上分類標籤「IC 種類：AI 晶片」為版型固定元素。s1「上一集是手機大腦，AI 為何用顯示卡？」提問句（#145）。
- 公司與 LOGO（#146）：成片 s9 念「創意電子、世芯」，畫面同幕出現兩家官方 LOGO（AI-Mp4 public/logos/guc.png、alchip.svg，官網下載未改色）；站內 LOGO 已有 site/articles/logos/3443.png（創意）、3661.svg（世芯-KY），來源記於 site/articles/logos/SOURCES.md，私訊精選文章上線時公司卡沿用並附站內個股連結 #stock/3443、#stock/3661。NVIDIA、AWS、台積電、Vertiv、Tom's Hardware 只在出處列作文件來源，主文不點名。
- 排程：2027-02-04（四）18:00（與 2026-12-05 相差 61 天＝奇數→18:00，#124；`TZ=Asia/Taipei date` 驗 Thursday）；當天佇列無其他影片。
- 留言關鍵字：片尾與文案都是「AI晶片」；dm_config 代號由原預留的 ictype_gpu 改名為 type_ai（＝本資料夾日期後那段，tc_dm_keys 才對得到），關鍵字「AI晶片」，回覆網址 #article/tech-ictype-gpu。
- 私訊精選文章：site/articles/tech/ 尚無 tech-ictype-gpu（未建）。照範例做法，type_ai 留在 dm_config legal_pending，文章建好並過三方審（#125）前，留言一律回 default 已審文字，不送空連結。→ 內部待辦：派 content-planner 依 #125 寫文章（創意 3443、世芯 3661 公司卡＋LOGO＋個股連結），三方審過後再把 type_ai 從 legal_pending 拿掉；須在 2027-02-04 前完成。
- 主題標籤（#158～#160）：IG 14 個＝品牌＋產業關鍵詞（#AI晶片 #顯示卡 #GPU #ASIC #HBM #液冷 #IC設計 #半導體 #科技業 #semiconductor）＋提到的公司（#創意電子 #世芯 #世芯KY）；Threads 主文 #半導體 #科技業，第 1 則留言 #創意電子 #世芯 #AI晶片 #GPU #HBM。文案不用「我們拉了／找了」（#159）。
- 不主張：不寫市占、排名、龍頭、算力倍數、功耗與電壓數字；不點名雲端客戶、不寫「雲端大廠」；「訂製晶片更省電」無第二來源不寫；創意只寫「提供設計服務與 HBM 相關 IP」，不寫整顆晶片客戶。
- 審查：review_art.md（有條件通過：封面過；成片出處列 research.md 必改，待 Andy 決定）、review_content.md（通過）、review_legal.md（通過）。本棒無派子 agent 工具，三份皆由負責人依各角色清單執行，非獨立審。
- 內部待辦（不擋，#150；不轉 Andy）：發文前有網路的人點開 ig.txt 出處網址核對（research.md 註明只讀搜尋摘要）；發文後依 #154 到 Meta Business Suite 套「AI晶片」規則並登記 social/tc/meta_rules_applied.json。
