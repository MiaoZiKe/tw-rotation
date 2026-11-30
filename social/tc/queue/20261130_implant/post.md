---
channel: tc
status: posted
scheduled_at: 2026-11-30T18:00+08:00
weekday: 一
platforms: ig, threads
media: video
video: tech-implant.mp4
images: cover.jpg
title: 科技透明圈影片：離子佈植，把離子打進矽，矽才會導電（tech-implant v3）
hook_type: 數字＋問句（承上一支）
urls_ig: https://www.instagram.com/reel/DgXJyz9v8By/
ids_ig: 18223787794358016
verified_ig: VIDEO
urls_threads: https://www.threads.com/@tech_01010909/post/DgXJ6dXCt01
ids_threads: 18117833879464749
ids_threads_reply: 17982284142132223
verified_threads: VIDEO
urls_threads_reply: https://www.threads.com/@tech_01010909/post/DgXKBRmIU6h
ids_fb: 1160290343167273
urls_fb: https://www.facebook.com/reel/1160290343167273/
fb_posted_at: 2026-11-30T18:07+08:00
fb_error: 
done: ig, threads
urls: https://www.instagram.com/reel/DgXJyz9v8By/ https://www.threads.com/@tech_01010909/post/DgXJ6dXCt01 https://www.threads.com/@tech_01010909/post/DgXKBRmIU6h
posted_at: 2026-11-30T18:07+08:00
error: 
---
# 頻道②「科技透明圈」：影片「離子佈植：把離子打進矽，矽才會導電」

- 11-23 Andy 核准（「核准」）→ status 直接寫 approved。成片來源：ai-mp4 的 out/tech-implant.v3.mp4（md5 前 8 碼 e14593e8）。之後會換成卡片修正版，屆時只換本資料夾的 tech-implant.mp4（與網站壓縮版），文案不動。
- 排程：2026-11-30（一）20:00（`TZ=Asia/Taipei date -d 2026-11-30 +%A` 已驗算星期）。tc_post 照 scheduled_at 發，再套 per_day／min_gap_hours 順延。
- 影片：1080×1920、30fps；佇列放成片原檔。網站文章另放壓縮版（crf 26）。封面：影片 0.5 秒畫面截圖 cover.jpg。
- 內容只用 ai-mp4 videos/tech-implant/research.md 與 script.json：原理＝大學講義與專利；「每秒約一千三百公里」是 100 keV 硼離子的物理計算（示意舉例）；公司＝市場研究摘要、公司官網與媒體報導，不寫市占；兆捷只寫「植入氣體」；社群文不放股票代號。查證截至 2026/11/20。
- 片尾預告：下一支清洗（12/1 已排）。
- 敘述銜接（因果）：上一支量完表面平、膜厚對→但矽還不會導電，所以打離子→因為純矽導電差，所以摻磷／硼→離子源出來什麼都有，所以要分析磁鐵篩→為了每點一樣，所以射束掃、晶圓動→打完光阻焦硬、表面髒，所以下一支看清洗。
- 留言關鍵字：佈植 → 回覆隱藏文章 https://liguligu-puipui.com/#article/2026-11-30-tech-implant（dm_config post_keywords「implant」＝佈植、離子；影片片尾念「留言離子」，所以「離子」也登記，文案寫「佈植」）。
- 去 AI 味自查：不寫「非投資建議」（#46）、段與段有因果銜接（#47）、發文時間照 Andy 指定 20:00。

【主文】
🔍 離子佈植：把離子打進矽，矽才會導電

上一支量完，表面平、膜厚也對，但這片矽還不會導電，怎麼辦？答案是把離子打進去，每秒飛約一千三百公里。

因為純矽導電很差。打進磷，多出電子，叫 N 型；打進硼，留下電洞，叫 P 型。所以先用光阻把不要打的地方遮住，再讓離子一路飛過離子源、加速管、分析磁鐵、終端站。

離子源把氣體變成電漿，磷用磷化氫、硼用三氟化硼，再用電場把離子拉出來。加速管一環一環加電壓，十萬電子伏特的硼離子，每秒約一千三百公里。但離子源裡什麼都有，所以要過分析磁鐵：離子轉彎，太重太輕的轉不過去、撞牆被擋掉，只剩對的過關。最後進終端站，射束左右掃、晶圓上下動，每一點打進的量才一樣。

離子打進矽，一路撞一路慢，停在某個深度：能量決定多深，打多久決定多濃。

機台有應用材料、亞舍立，植入氣體有台灣的兆捷（媒體報導）。這樣矽就有了導電的區域，但光阻被打到焦硬、表面也髒了，所以下一支來看清洗。

留言「佈植」，我把完整解說回覆給你

【第 1 則留言】
出處（查證截至 2026/11/20）：
・原理（摻磷成 N 型、摻硼成 P 型、光阻遮罩、離子源→加速管→分析磁鐵→終端站、射束與晶圓掃描、能量決定深度）＝大學講義與專利文件（台大半導體製程講義、UW ECE528、Berkeley EE143、USPTO 6191012）
・每秒約一千三百公里＝依 v=√(2E/m) 計算，以 100 keV 硼離子為示意舉例（實際製程能量從幾百 eV 到 MeV）
・佈植後光阻焦硬＝學術論文與專利（長庚大學論文摘要、USPTO 5503964）
・公司（應用材料、亞舍立、兆捷）＝市場研究摘要、公司官網與媒體報導（MoneyDJ、聯合報、經濟日報），只說產業分工，不寫市占
影片為示意動畫，非實際比例。
