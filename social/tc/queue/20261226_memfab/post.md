---
channel: tc
status: draft
scheduled_at: 2026-12-26T18:00+08:00
weekday: 六
platforms: ig, threads
media: video
video: tech-memfab.mp4
images: cover.jpg
title: 科技透明圈影片：記憶體製造：記憶體在哪做（tech-memfab v2）
hook_type: 問句（接上一支）
---
# 頻道②「科技透明圈」：影片「記憶體製造：記憶體在哪做」（中游補充篇 M2）

- status 寫 draft：v2 是重做版（API 重配），已傳 Andy、**待 Andy 看 v2**，他說 OK 才改 approved。成片來源：ai-mp4 素材分支 renders/series2 的 renders/tech-memfab.v2.mp4（64.8 秒、1080×1920、30fps、md5 5e3a485d03eab85d69c78558469235f5）。審片紀錄見 ai-mp4 videos/tech-memfab/README.md。換版時只換 tech-memfab.mp4 與 cover.jpg（網站 site/media/tech/20261226v_memfab/ 同步換，網站用的是同一支重新壓縮的小檔）。
- 法遵：**還沒審**。貼文文案、IG 私訊、Threads 回覆、網站文章待 legal-compliance 審；dm_config 已把 memfab 放進 legal_pending（審過前回覆一律改送預設文字）。
- 排程：2026-12-26（六）18:00（`TZ=Asia/Taipei date -d 2026-12-26 +%a` 算出），中游補充篇 M1～M6 排 12/25～12/30（handoff_20261129.md）；時間照 lessons 第 95 條固定 18:00。
- 影片：封面取第 40 幀（約 1.3 秒，script.json cover.frame）：kicker「接上集：成熟製程代工」＋大字「記憶體在哪做？」。
- 內容用 ai-mp4 videos/tech-memfab/ 的 script.json（旁白為主文骨架）、research.md（狀態標籤與出處）；數字只用 research 有出處的。
- 鏈：上一支 12/25 M1 成熟製程代工（片頭「前一集看完成熟製程代工」）；下一支 12/27 M3 化合物半導體（片尾「下一集看碳化矽和氮化鎵」）。
- 社群文不放股票代號；市占一律不寫；不用沒有出處的市場地位字眼（主要是、龍頭、第一、最大、數一數二）；不寫「非投資建議」（#46）；不放比比。
- 留言關鍵字：記憶體廠（與 script.json 片尾 endCard.comment 一致）→ 回覆隱藏文章 https://liguligu-puipui.com/#article/2026-12-26-tech-memfab（dm_config 已登記；放 legal_pending，等法遵）。
- 去 AI 味自查：第 1～12 類 0 筆；段與段有因果（#47）、開頭接上一支＋問句（#81）；白話用詞（#92）。
- lessons 自查（逐條比對 1～96）：文案相關全過——#5 無保留語／AI 腔、#8 每個數字標出處、#11 無單一公司比全國、#16 出處只放文案、#31／#40／#81 接上一支＋預告下一支、#46 不寫非投資建議、#79 片尾與文案關鍵字一致且寫進 dm_config、#92 白話用詞、#95 固定 18:00。影片類（節奏、捲舌、物理感、擬真度）屬成片審查。

【主文】
🔍 記憶體製造：記憶體又是在哪裡做？

上集看完成熟製程代工。那手機、電腦裡的記憶體，又是在哪裡做？答案是另一種晶圓廠。

記憶體分三種。動態記憶體像書桌，拿東西快，但斷電就清空。快閃記憶體有兩種：儲存型像倉庫，斷電不消失；編碼型像便條紙，記開機指令。

做法也不一樣。動態記憶體每一格是一個開關配一個電容，電容又細又高，像一排筷子站著。儲存型則疊三百多層薄膜，再往下鑽深孔，像千層蛋糕插吸管；SK 海力士 2024 年量產 321 層（公司公布）。

因為做法特別，記憶體大廠多半自己設計、自己製造。動態記憶體國際上有三星、SK 海力士、美光（TrendForce 2026 第二季統計）。

台灣走利基型，量小、規格特別：南亞科做動態記憶體，華邦電兩種都做，旺宏主攻快閃（媒體報導）。美光在台中、桃園也有大廠，做高頻寬記憶體（媒體報導）。

但電動車要耐高壓，矽晶圓撐不住。那換什麼？下一支看碳化矽和氮化鎵。

留言「記憶體廠」，我把完整解說回覆給你

【第 1 則留言】
出處（查證截至 2026/11/28）：
・動態記憶體＝1 個電晶體＋1 個電容、斷電清空＝Semiconductor Engineering；專利 TWI517150B
・儲存型與編碼型快閃差異＝Semiconductor Engineering、TechTarget
・3D 堆疊與垂直深孔＝USPTO 11302706；SK 海力士 321 層＝公司 2024/11 量產公告（科技新報、AnandTech 報導）
・三星、SK 海力士、美光＝TrendForce 2026 第二季動態記憶體營收統計（媒體轉述）；市占數字不寫
・南亞科、華邦電、旺宏產品＝數位時代、科技新報、工商時報報導
・美光台中、桃園廠＝科技新報 2026/10/15、聯合報報導
・矽耐壓不夠＝Farnell〈Wide Bandgap Semiconductor〉、MIT Lincoln Lab 論文
影片為示意動畫，非特定機型、非實際比例。
