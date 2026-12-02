---
channel: tc
status: posted
scheduled_at: 2026-12-02T18:00+08:00
weekday: 三
platforms: ig, threads
media: video
video: tech-oxidation.mp4
images: cover.jpg
title: 科技透明圈影片：氧化與熱處理，破千度只要千分之一秒（tech-oxidation v2）
hook_type: 數字＋問句（承上一支）
urls_ig: https://www.instagram.com/reel/DgcTPl2hiBm/
ids_ig: 17999364975054733
verified_ig: VIDEO
urls_threads: https://www.threads.com/@tech_01010909/post/DgcTWNchz5l
ids_threads: 18184208272431137
ids_threads_reply: 18000523245020115
verified_threads: VIDEO
urls_threads_reply: https://www.threads.com/@tech_01010909/post/DgcTf8UFR7q
ids_fb: 2923143934726049
urls_fb: https://www.facebook.com/reel/2923143934726049/
fb_posted_at: 2026-12-02T18:06+08:00
fb_error: 
done: ig, threads
urls: https://www.instagram.com/reel/DgcTPl2hiBm/ https://www.threads.com/@tech_01010909/post/DgcTWNchz5l https://www.threads.com/@tech_01010909/post/DgcTf8UFR7q
posted_at: 2026-12-02T18:06+08:00
error: 
---
# 頻道②「科技透明圈」：影片「氧化與熱處理：破千度只要千分之一秒」

- 11-23 Andy 核准（「核准」）→ status 直接寫 approved。成片來源：ai-mp4 的 out/tech-oxidation.v2.mp4（md5 前 8 碼 6d0c6eda）。
- 排程：2026-12-02（三）20:00（`TZ=Asia/Taipei date -d 2026-12-02 +%A` 已驗算星期）。tc_post 照 scheduled_at 發，再套 per_day／min_gap_hours 順延。
- 影片：1080×1920、30fps；佇列放成片原檔。網站文章另放壓縮版（crf 26）。封面：影片 0.5 秒畫面截圖 cover.jpg。
- 內容只用 ai-mp4 videos/tech-oxidation/research.md 與 script.json：原理＝百科、大學講義、專利與論文；「超過一千度、不到千分之一秒」是應用材料產品頁（廠商說明，非實測）；公司＝官網、產品說明與媒體報導，不寫市占；台灣只寫台積電是國際電氣客戶（查不到台灣自製量產的爐管或雷射退火設備）；ASM 中文名查不到第二個來源，不寫；社群文不放股票代號。查證截至 2026/11/21。
- 片尾預告：下一支光阻塗佈與顯影（還沒核准，只寫主題，不寫時間）。
- 敘述銜接（因果）：上一支洗乾淨→接著要加熱→表面髒氧化層就不均勻，所以上一支才要洗→離子卡在縫裡不導電，所以要退火活化→加熱太久會擴散，所以改尖峰退火、雷射→氧化層好、離子歸位，接著要先塗光阻才能畫線路，所以下一支看光阻塗佈與顯影。
- 留言關鍵字：氧化 → 回覆隱藏文章 https://liguligu-puipui.com/#article/2026-12-02-tech-oxidation（dm_config post_keywords「oxidation」）。
- 去 AI 味自查：不寫「非投資建議」（#46）、段與段有因果銜接（#47）、發文時間照 Andy 指定 20:00。

【主文】
🔍 氧化與熱處理：破千度只要千分之一秒

上一支洗乾淨了，接著要加熱。最先進的做法超過一千度，卻不到千分之一秒，為什麼這麼急？

先看氧化。晶圓排進爐管，通氧氣加熱到八百到一千兩百度，表面的矽就長成二氧化矽。乾式只通氧氣，慢但緻密；濕式加水氣，快很多。一管放一百多片，表面有一點髒，氧化層就長不均勻，所以上一支才要洗。

再看退火。佈植的離子卡在縫裡，晶格也被撞亂，還不會導電。加熱讓晶格排回整齊、離子補進原子的位置，才會導電，叫活化。但加熱太久，離子會擴散出去；電晶體這麼小，界線一糊就關不起來。

所以改用燈管，幾秒把晶圓拉到一千度，到頂就降溫，叫尖峰退火。更先進的用雷射，只燒表面幾層原子，不到千分之一秒（廠商說明），離子來不及跑遠。

爐管有日本國際電氣、東京威力科創；雷射退火有美國應用材料、日本迪恩士；台積電也是國際電氣的客戶（媒體報導）。氧化層長好、離子歸位，接著要先塗光阻才能畫線路，所以下一支來看光阻塗佈與顯影。

留言「氧化」，我把完整解說回覆給你

【第 1 則留言】
出處（查證截至 2026/11/21）：
・熱氧化八百到一千兩百度、乾式慢但緻密、濕式快、一管一百多片＝百科、大學講義與廠商技術文件（Wikipedia Thermal oxidation、KTH 講義、日立評論 2006）
・佈植後晶格受損、退火活化、加熱太久會擴散＝學術論文與專利（Cambridge MRS、UW ECE528、USPTO 7846803）
・尖峰退火約一千度、到頂就降溫＝專利文件（USPTO 8232114、7968440）
・雷射退火超過一千度、不到千分之一秒＝應用材料官網產品說明（廠商說明，非實測）
・公司（國際電氣、東京威力科創、應用材料、迪恩士；台積電是國際電氣客戶）＝公司官網、產品說明與媒體報導（科技新報 2023/09），只說產業分工，不寫市占
影片為示意動畫，非實際比例。
