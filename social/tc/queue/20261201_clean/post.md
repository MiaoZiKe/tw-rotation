---
channel: tc
status: posted
scheduled_at: 2026-12-01T18:00+08:00
weekday: 二
platforms: ig, threads
media: video
video: tech-clean.mp4
images: cover.jpg
title: 科技透明圈影片：清洗，先進晶片為什麼要洗五十次以上（tech-clean）
hook_type: 數字＋問句（承上一支）
urls_ig: https://www.instagram.com/reel/DgZuiBKh3BJ/
ids_ig: 18142971658769669
verified_ig: VIDEO
urls_threads: https://www.threads.com/@tech_01010909/post/DgZupSsp4p1
ids_threads: 18122509982004177
ids_threads_reply: 18135784096698942
verified_threads: VIDEO
urls_threads_reply: https://www.threads.com/@tech_01010909/post/DgZuwUsFo5X
ids_fb: 2234012750486415
urls_fb: https://www.facebook.com/reel/2234012750486415/
fb_posted_at: 2026-12-01T18:06+08:00
fb_error: 
done: ig, threads
urls: https://www.instagram.com/reel/DgZuiBKh3BJ/ https://www.threads.com/@tech_01010909/post/DgZupSsp4p1 https://www.threads.com/@tech_01010909/post/DgZuwUsFo5X
posted_at: 2026-12-01T18:06+08:00
error: 
---
# 頻道②「科技透明圈」：影片「清洗：先進晶片為什麼要洗五十次以上」

- 11-23 Andy 核准（「核准 量測、清洗」）→ status 直接寫 approved。成片來源：ai-mp4 的 out/tech-clean.afix.mp4（四道驗證報告 out/tech-clean/verify4/ 的受驗檔，已含第 4 道 12 秒鏡頭修正（338–390 幀重渲）；第 2 道聽感因 Gemini 額度 429 仍未驗）。
- 排程：2026-12-01（二）18:00（`TZ=Asia/Taipei date -d 2026-12-01 +%A` 已驗算星期）。tc_post 照 scheduled_at 發，再套 per_day／min_gap_hours 順延。
- 影片：1080×1920、30fps；佇列放成片原檔。網站文章另放壓縮版（crf 26）。封面：影片 0.5 秒畫面截圖 cover.jpg。
- 內容只用 ai-mp4 videos/tech-clean/research.md 與 script.json：原理＝專利文件與技術資料；「五十次以上」是業界整理（7 奈米以下）；公司＝市場研究摘要與媒體報導，不寫市占；辛耘、弘塑只寫「先進封裝的濕製程」；社群文不放股票代號。查證截至 2026/11/20。
- 片尾預告：下一支氧化與熱處理（還沒核准，只寫主題，不寫時間）。
- 敘述銜接（因果）：上一支打完離子光阻焦硬→線寬只剩幾十奈米，顆粒會短路，所以要洗→高溫會爆殼，所以先低溫灰化→甩乾會留水痕拉倒細線，所以用異丙醇→洗乾淨才長得出均勻氧化層、離子也要加熱才導電，所以下一支看氧化與熱處理。
- 留言關鍵字：清洗 → 回覆隱藏文章 https://liguligu-puipui.com/#article/2026-12-01-tech-clean（dm_config post_keywords「clean」）。
- 去 AI 味自查：不寫「非投資建議」（#46）、段與段有因果銜接（#47）、發文時間照 Andy 指定 18:00。

【主文】
🔍 清洗：先進晶片為什麼要洗五十次以上

上一支打完離子，光阻被打成焦硬的殼，表面也髒了。先進晶片要洗五十次以上，為什麼？

因為線寬只剩幾十奈米，一顆線寬一半大的顆粒，就可能讓線路短路。所以先去光阻：用氧電漿在低溫把硬殼慢慢燒掉，叫灰化。不能一開始就高溫，因為底下的光阻會冒氣，把殼撐破、碎片噴滿晶圓；殼燒穿後才加溫燒乾淨，殘渣再用硫酸加雙氧水溶掉。

接著是單片清洗：晶圓在轉盤上旋轉，噴嘴從中心掃到邊緣，把顆粒往外甩。黏太緊的小顆粒，就用每秒振動約一百萬次的兆音波，推出細小水流把它推走。藥液輪流換，一種去顆粒和有機物，一種去金屬，每換一次都用超純水沖淨。

最後是乾燥。直接甩乾會留水痕、拉倒細線，所以用異丙醇把水換掉，從中心往外推乾。

機台有日本的迪恩士、東京威力科創、美國科林研發；台灣辛耘、弘塑做先進封裝的濕製程（媒體報導）。表面洗乾淨，才長得出均勻的氧化層，離子也要加熱才會歸位導電，所以下一支來看氧化與熱處理。

留言「清洗」，我把完整解說回覆給你

【第 1 則留言】
出處（查證截至 2026/11/20）：
・先進晶片清洗五十次以上＝業界整理（SemiconductorX，7 奈米以下）
・灰化、光阻爆殼、硫酸加雙氧水去殘渣、單片旋轉清洗、兆音波約每秒一百萬次、輪流換藥液、異丙醇乾燥＝專利文件與技術資料（USPTO 9564344、8367555、6006765、8303724 等；Wikipedia RCA clean）
・公司（迪恩士、東京威力科創、科林研發、辛耘、弘塑）＝市場研究摘要與媒體報導（經濟日報、聯合報、科技新報），只說產業分工，不寫市占
影片為示意動畫，非實際比例。
