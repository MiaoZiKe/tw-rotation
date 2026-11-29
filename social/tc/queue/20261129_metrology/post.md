---
channel: tc
status: posted
scheduled_at: 2026-11-29T18:00+08:00
weekday: 日
platforms: ig, threads
media: video
video: tech-metrology.mp4
images: cover.jpg
title: 科技透明圈影片：量測與檢測，每做完一步都要量一次（tech-metrology v2）
hook_type: 問句（承上一支）
urls_ig: https://www.instagram.com/reel/DgUk0OLu3-7/
ids_ig: 18203540788386266
verified_ig: VIDEO
urls_threads: https://www.threads.com/@tech_01010909/post/DgUk5QQBvLY
ids_threads: 18073986863780550
ids_threads_reply: 18646504132056535
verified_threads: VIDEO
urls_threads_reply: https://www.threads.com/@tech_01010909/post/DgUlAR-G7yr
ids_fb: 4787859398151022
urls_fb: https://www.facebook.com/reel/4787859398151022/
fb_posted_at: 2026-11-29T18:05+08:00
fb_error: 
done: ig, threads
urls: https://www.instagram.com/reel/DgUk0OLu3-7/ https://www.threads.com/@tech_01010909/post/DgUk5QQBvLY https://www.threads.com/@tech_01010909/post/DgUlAR-G7yr
posted_at: 2026-11-29T18:05+08:00
error: 
---
# 頻道②「科技透明圈」：影片「量測與檢測：每做完一步，都要量一次」

- 11-23 Andy 核准（「核准 量測、清洗」）→ status 直接寫 approved。成片來源：ai-mp4 的 out/tech-metrology.v2.afix.mp4（四道驗證報告 out/tech-metrology/verify4/ 的受驗檔；第 2、4 道機器標記經人工判讀為誤判，畫面不用修）。
- 排程：2026-11-29（日）18:00（`TZ=Asia/Taipei date -d 2026-11-29 +%A` 已驗算星期）。tc_post 照 scheduled_at 發，再套 per_day／min_gap_hours 順延。
- 影片：1080×1920、30fps；佇列放成片原檔。網站文章另放壓縮版（crf 26）。封面：影片 0.5 秒畫面截圖 cover.jpg。
- 內容只用 ai-mp4 videos/tech-metrology/research.md 與 script.json：原理＝技術文件與廠商說明；疊對約 2 奈米與數據回饋曝光機＝SEMI Engineering 報導；公司都是官網／媒體報導列名，不寫市占（各家市調對不上）；華洋精機是光罩微粒檢測、牧德是晶圓與封裝外觀檢查，分開寫；社群文不放股票代號。查證截至 2026/11/20。
- 片尾預告：下一支離子佈植（還沒核准，只寫主題，不寫時間）。
- 敘述銜接（因果）：上一支磨完真的平嗎→前面歪了後面全白做，所以每步都要量→光學快但不細、電子束細但慢，所以先光學再電子束→量過才放行，接著要把雜質打進矽裡，所以下一支看離子佈植。
- 留言關鍵字：量測 → 回覆隱藏文章 https://liguligu-puipui.com/#article/2026-11-29-tech-metrology（dm_config post_keywords「metrology」）。
- 去 AI 味自查：不寫「非投資建議」（#46）、段與段有因果銜接（#47）、發文時間照 Andy 指定 18:00。

【主文】
🔍 量測與檢測：每做完一步，都要量一次

上一支把晶圓磨平了，但真的平嗎？兩層線路疊起來，誤差只差兩奈米左右，這要怎麼量？

晶圓是一層層做的，前面歪了，後面全白做，所以每一步都要量，還要找缺陷。先量厚度：光打在膜上，表面和底部各反射一次，兩道光疊起來亮暗不同，就算得出厚度。再量線寬：電子束掃過去，從跑出來的電子看出線的邊緣。接著量疊對：兩層各刻一組紋路，光打上去兩邊亮度不同，差多少就是歪多少。

最後找缺陷。光學掃得快但看不細，電子束看得細卻很慢，所以先用光學找出可疑處，再用電子束看清楚。量到歪了，數字送回曝光機修正；量到缺陷，就把那片挑出來。

疊對有科磊、艾司摩爾，電子束有應用材料、日立先端科技；台灣的華洋精機做光罩微粒檢測，牧德做晶圓外觀檢查（媒體報導）。量過沒問題才放行，接下來要把雜質打進矽裡，才控制得了導電，所以下一支來看離子佈植。

留言「量測」，我把完整解說回覆給你

【第 1 則留言】
出處（查證截至 2026/11/20）：
・量測原理（膜厚靠兩道反射光干涉、電子束量線寬、兩組紋路量疊對、光學先掃再用電子束複檢）＝技術文件與廠商說明（halbleiter.org、SemiconductorX、SPIE、ASML 與應用材料官網）
・疊對誤差約 2 奈米、量測數據送回曝光機修正＝SEMI Engineering 報導
・公司（科磊、艾司摩爾、應用材料、日立先端科技、華洋精機、牧德）＝公司官網與媒體報導（科技新報、工商時報、經濟日報），只說產業分工，不寫市占
影片為示意動畫，非實際比例。
