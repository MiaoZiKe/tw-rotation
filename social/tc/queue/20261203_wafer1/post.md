---
channel: tc
status: posted
scheduled_at: 2026-12-03T18:00+08:00
weekday: 四
platforms: ig, threads
media: video
video: tech-wafer1.mp4
images: cover.jpg
title: 科技透明圈影片：矽晶圓-1，一塊砂怎麼變成晶圓（tech-wafer1 v3）
hook_type: 問句（接上一支）＋冷知識（#1）
urls_ig: https://www.instagram.com/reel/Dge4EiiMwbV/
ids_ig: 18153456367567475
verified_ig: VIDEO
urls_threads: https://www.threads.com/@tech_01010909/post/Dge4L7cvinI
ids_threads: 17885199912627326
ids_threads_reply: 17909801571656357
verified_threads: VIDEO
urls_threads_reply: https://www.threads.com/@tech_01010909/post/Dge4TJAkXHE
ids_fb: 1875482086985123
urls_fb: https://www.facebook.com/reel/1875482086985123/
fb_posted_at: 2026-12-03T18:06+08:00
fb_error: 
done: ig, threads
urls: https://www.instagram.com/reel/Dge4EiiMwbV/ https://www.threads.com/@tech_01010909/post/Dge4L7cvinI https://www.threads.com/@tech_01010909/post/Dge4TJAkXHE
posted_at: 2026-12-03T18:06+08:00
error: 
---
# 頻道②「科技透明圈」：影片「矽晶圓-1：一塊砂怎麼變成晶圓」

- 11-25 Andy 確認成片 OK（「矽晶圓-1、矽晶圓-2、光罩-1。 都OK」）；文案 Andy 還沒看過 → status 寫 draft，等 Andy 核准才改 approved。成片來源：ai-mp4 的 out/tech-wafer1.v3.mp4（md5 前 8 碼 aa1ddd5b），未重渲。
- 法遵 2026-11-27 審過：貼文文案、IG 私訊與 Threads 回覆、網站文章公司段無投資建議、無個股推薦或目標價，公司描述中立且標出處；原樣通過；dm_config 已從 legal_pending 拿掉。
- 排程：2026-12-03（四）18:00（`TZ=Asia/Taipei date -d 2026-12-03 +%A` 已驗算星期），照 docs/marketing/channels/tc/schedule_1203.md。tc_post 照 scheduled_at 發，再套 per_day／min_gap_hours 順延。
- 影片：1080×1920、30fps；佇列放成片原檔。封面：影片 0.5 秒畫面截圖 cover.jpg。
- 內容只用 ai-mp4 videos/tech-wafer1/research.md 與 script.json（旁白為主文骨架），不加 research 沒有的數字。查證截至 2026/11/24。
- 系列 2「代工的供應商」第 1 集：上一支氧化收尾前段製程，這支開始看代工廠外面的供應商（第一段開頭接上一支）。
- 片尾預告：下一支矽晶圓-2（台勝科、合晶各做什麼，已排 12/4）。
- 敘述銜接（因果）：晶片要十一個九，因為靠刻意摻雜控制導電→所以先用西門子法提純→但多晶矽原子排得亂，所以拉晶→切片拋光才是晶圓→全球五家→台灣還有誰，所以下一支看。
- 社群文不放股票代號；個別市占、名次兩來源對不上，不寫（research 第 15、16 列）。
- 留言關鍵字：拉晶 → 回覆隱藏文章 https://liguligu-puipui.com/#article/2026-12-03-tech-wafer1（dm_config post_keywords「wafer1」已登記；文章與回覆文字已建立；法遵 2026-11-27 審過）。
- 去 AI 味自查：第 1～12 類 0 筆；不寫「非投資建議」（#46）、段與段有因果銜接（#47）、開頭接上一支＋問句（#81）。

【主文】
🔍 矽晶圓-1：一塊砂怎麼變成晶圓

前段製程講完了，這週開始看代工廠外面的供應商，第一個是晶圓。晶片做在晶圓上，晶圓是砂子變的，怎麼變成一面鏡子？

砂子是二氧化矽，先在電弧爐裡跟碳一起燒，把氧帶走，變成純度約九成八的冶金級矽。但晶片要十一個九，一千億個原子裡雜質不到一個。因為晶片是靠刻意摻進極少量的硼、磷控制導電，多出來的雜質會讓電晶體跑掉。

所以先用西門子法，把矽變成氣體蒸餾，再一層層長回通電的細矽棒上，叫多晶矽。但多晶矽原子排得亂，還不能用，所以放進石英坩堝，加熱到一千四百多度熔掉。晶種浸下去，一邊慢轉一邊往上拉，原子跟著晶種排隊，長成單晶晶棒；十二吋晶棒每分鐘拉不到一毫米。

晶棒用鑽石線切成薄片，再研磨、拋光成鏡面，才是晶圓。為什麼是十二吋？面積是八吋的兩倍多，同一道製程一次做出的晶片多一倍以上。

全球主要是日本信越、勝高，台灣環球晶，德國世創，和一家韓國廠，五家合計超過八成（媒體報導）。台灣除了環球晶，還有台勝科、合晶，各做什麼？下一支來看。

留言「拉晶」，我把完整解說回覆給你

【第 1 則留言】
出處（查證截至 2026/11/24）：
・冶金級矽約 98～99%、西門子法提純＝USPTO 9067338、11512001，Fraunhofer ISE 報告，Wacker 2022 年報
・電子級最高約十一個九＝Bernreuter Research、USPTO 11512001（一千億個原子雜質不到一個為換算）
・拉晶約一千四百多度、12 吋每分鐘約 0.3～0.7 毫米＝Wikipedia〈Czochralski method〉、PVA TePla、USPTO 6689209
・切片、研磨、拋光；12 吋面積是 8 吋 2.25 倍＝Wikipedia〈Wafer (electronics)〉、Wevolver
・五大廠與合計八成以上＝Mark LaPedus 報導、旺得富 2026/07（約 83%）、官股投顧報告（12 吋約 85%）；個別市占兩來源對不上，不寫
影片為示意動畫，非實際比例。
