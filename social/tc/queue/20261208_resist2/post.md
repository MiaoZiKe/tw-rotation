---
channel: tc
status: posted
scheduled_at: 2026-12-08T18:00+08:00
weekday: 二
platforms: ig, threads
media: video
video: tech-resist2.mp4
images: cover.jpg
title: 科技透明圈影片：光阻-2，塗上去、洗出來的機器（tech-resist2 v4）
hook_type: 問句（接上一支）＋冷知識（#1）
urls_ig: https://www.instagram.com/reel/Dgrv827B0g3/
ids_ig: 18078123419742444
verified_ig: VIDEO
urls_threads: https://www.threads.com/@tech_01010909/post/DgrwEf3qipR
ids_threads: 18175681861467682
ids_threads_reply: 18186199483428099
verified_threads: VIDEO
urls_threads_reply: https://www.threads.com/@tech_01010909/post/DgrwLc5m6BK
ids_fb: 3339211569608716
urls_fb: https://www.facebook.com/reel/3339211569608716/
fb_posted_at: 2026-12-08T18:05+08:00
fb_error: 
done: ig, threads
urls: https://www.instagram.com/reel/Dgrv827B0g3/ https://www.threads.com/@tech_01010909/post/DgrwEf3qipR https://www.threads.com/@tech_01010909/post/DgrwLc5m6BK
posted_at: 2026-12-08T18:05+08:00
error: 
---
# 頻道②「科技透明圈」：影片「光阻-2：塗上去、洗出來的機器」

- 11-25 Andy 確認成片 OK（光罩-2、光阻-1、光阻-2 都說 OK）；文案 Andy 還沒看過 → status 寫 draft，等 Andy 回「核准」才改 approved。成片來源：ai-mp4 的 out/tech-resist2.v4.mp4（md5 前 8 碼 9ecbe9c8），未重渲。
- 法遵 2026-11-27 審過：貼文文案、IG 私訊與 Threads 回覆、網站文章公司段無投資建議、無個股推薦或目標價，公司描述中立且標出處；原樣通過；dm_config 已從 legal_pending 拿掉。
- 排程：2026-12-08（二）18:00（`TZ=Asia/Taipei date -d 2026-12-08 +%A` 已驗算星期），照 docs/marketing/channels/tc/schedule_1203.md。tc_post 照 scheduled_at 發，再套 per_day／min_gap_hours 順延。
- 2026-12-04 改時段：Andy「從明天開始，單日17:00、單日18:00 交錯」（lessons #124）→ 本支 18:00（與 12-05 相差 3 天）。
- 影片：1080×1920、30fps；佇列放成片原檔。封面：影片 0.5 秒畫面截圖 cover.jpg。
- 內容只用 ai-mp4 videos/tech-resist2/research.md 與 script.json（旁白為主文骨架），不加 research 沒有的數字。查證截至 2026/11/24。
- 系列 2「代工的供應商」第 6 集：上一支光阻-1 講光阻要塗得又薄又平，這支看誰塗、誰洗。
- 片尾預告：下一支設備五大-1 ASML（已排 12/9）。
- 敘述銜接（因果）：光阻要塗薄又平→塗佈顯影機旋轉甩薄→轉越快越薄→烤乾、進曝光機、回來再烤→顯影洗出圖案→為什麼連在曝光機旁，因為曝光後的光阻怕等→TEL 說極紫外光用的幾乎是他們做的→台南有維修中心→圖案準不準看曝光機，所以下一支看艾司摩爾。
- 社群文不放股票代號；塗佈顯影機整體市占（兩份估計八成五以上）、SCREEN 個別市占、「台灣 80 家供應商」單一來源，不寫（research 第 12、14、17 列）；TEL 的「幾乎都是他們做的」標公司說法。
- 留言關鍵字：顯影 → 回覆隱藏文章 https://liguligu-puipui.com/#article/2026-12-08-tech-resist2（dm_config post_keywords「resist2」已登記；文章與回覆文字已建立；法遵 2026-11-27 審過）。
- 去 AI 味自查：第 1～12 類 0 筆；不寫「非投資建議」（#46）、段與段有因果銜接（#47）、開頭接上一支＋問句（#81）；lessons 第 76～87 條自查全過（#85 節奏屬成片，成片 Andy 已 OK）。

【主文】
🔍 光阻-2：塗上去、洗出來的機器

上集說光阻要塗得又薄又平，誰塗得出來？是黏在曝光機旁邊的這台機器，叫塗佈顯影機，晶圓進出曝光機，都要經過它。

先在晶圓中心滴一小灘光阻，再高速旋轉，甩成薄膜。轉越快，膜越薄，極紫外光用的光阻，只有幾十奈米厚。接著放上加熱板烤掉溶劑，機械手臂把晶圓送進曝光機，照出看不見的圖案。拿回來再烤一次，讓照到光的地方反應完全，然後噴顯影液，照到光的光阻溶掉，再沖水、甩乾、烤硬，圖案就出來了。

為什麼要跟曝光機連在一起？因為曝光後的光阻怕等，放久了圖案會走樣。東京威力科創說，極紫外光用的這種機器，幾乎都是他們做的（公司說法）。在台灣，它在台南設了維修中心，零組件也找在地廠商加工（公司說法）。

塗得再均勻，圖案準不準，還是看曝光機，下一支來看艾司摩爾。

留言「顯影」，我把完整解說回覆給你

【第 1 則留言】
出處（查證截至 2026/11/24）：
・旋轉塗佈、轉速越快膜越薄＝USPTO 8465901、6327793，LBL〈Spin coating photoresist〉、DTU Nanolab
・極紫外光光阻約 40 nm＝USPTO 8614047、9810983；Univ. of Birmingham SPIE 2025（38 nm）
・軟烤、曝光後烘烤、顯影（TMAH）＝USPTO 9298093、10281822、9583344，UW EE 527 講義
・與曝光機連線、曝光後光阻怕等（空氣中鹼性物質使酸失活）＝USPTO 6770424、6743564、6749988，EPFL CMi〈TEL ACT-8〉
・東京威力科創極紫外光塗佈顯影機量產市場 100%＝公司說法（Digitimes 2020/9/29 新聞稿；2025、2026 年 SEMICON 報導再提），整體市占不寫
・台南營運中心（維修中心）2024/12/3 開幕＝科技新報、數位時代；聚焦在地零組件加工＝公司說法（1111 新聞 2022）
影片為示意動畫，非實際比例。
