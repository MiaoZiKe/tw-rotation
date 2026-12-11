# ②科技透明圈 待 Andy 核准清單（唯一來源）

> 規則見 lessons #142。主控每次回報「等核准」前先看本表；沒有「本室已傳影片」時間的項目，不准寫「等核准」，先傳影片再寫。
> Andy 在任何聊天室（主控、子室、總主控）說了核准／退件，收到的那一室當下改本表並 push，再通知②主控。

| 項目 | 版本與檔案 | md5 | 秒數 | 本室已傳影片（台北） | Andy 回覆 | 下一步 |
|---|---|---|---|---|---|---|
| IC-1 晶片從想法到量產（流程總覽） | ai-mp4 claude/tech-ic-flow-v2 353c5042 `out-preview/tech-ic-flow-v2-preview.mp4`（✅ 最新） | cfef73c2 | 74.2 | 12-06 17:33 第十棒室 | ✅ 12-06「IC-1 v2 OK 可發布」 | ✅ 已入佇列 main 1b388bd8（approved，01-25 一 18:00，兩站 ✅ 12-06 18:34）；發文前人工核 8 出處 |
| IC-5 實體設計：擺位置、拉線（重做） | AI-Mp4 ci/voiced/tech-ic-pd-p2 f031f1c（✅ 最新，鉤子修正室重配一抽）；舊版 625e75e5 已退件 | e9df2d0b | 47.433 | 12-06 鉤子修正室直接傳 Andy；12-06 第十四棒室重傳 | ✅ 12-07 00:28「IC-5、IC-4 都核准 但記得 公司需要付上LOGO」（第十四棒室收到）；00:5x 鉤子修正室另收「IC-5（47.43 秒）、IC-4（52.13 秒）都可以發文」 | ✅ 已入佇列 main c70b00e7（approved，01-29 五 18:00，影片無公司不需 LOGO，兩站 ✅） |
| IC-6 簽核與可測試設計 | AI-Mp4 claude/tech-ic-signoff a44bfdcc `out-preview/tech-ic-signoff-voiced-preview.mp4`（✅ 最新） | cefe3993 | 46.97 | 12-06 20:42 第十二棒室；12-06 22:58 第十三棒室重傳（成片＋新封面） | ✅ 12-06 23:21「IC-6 OK」（第十三棒室收到；封面 3467717） | ✅ 已入佇列 main 766197c4（approved，01-30 六 17:00）；兩站 ✅ 12-07 00:08–00:09（deploy_wait）；美編 3 項優化提醒在 article_review.md，不擋上線 |
| IC-4 驗證（重做） | AI-Mp4 ci/voiced/tech-ic-verify-p2 5adb293（✅ 最新，鉤子修正室重配一抽） | 44f6f357 | 52.133 | 12-06 鉤子修正室直接傳 Andy；12-06 第十四棒室重傳 | ✅ 12-07 00:28「IC-5、IC-4 都核准 但記得 公司需要付上LOGO」（第十四棒室收到）；00:5x 鉤子修正室另收「IC-5（47.43 秒）、IC-4（52.13 秒）都可以發文」 | ✅ 已入佇列 main c70b00e7（approved，01-28 四 17:00，s6 三家 LOGO，成片 md5 9a56ee7b，兩站 ✅ 01:15／01:17；LOGO 版 12-07 01:20 已傳 Andy） |
| IC-7 投片與光罩共乘 | AI-Mp4 ci/voiced/tech-ic-tapeout-p4 ef4a7983bb `out-preview/tech-ic-tapeout-voiced-preview.mp4`（✅ 最新，台積電 LOGO 版；封面 claude/tech-ic-tapeout-logo ed3bbe4d cover.size=128）；試聽版 5527ad2 已作廢 | bfc16647 | 48.1 | 12-07 01:07 第十四棒室（試聽版）；12-07 01:40 第十五棒室（LOGO 最終版＋HTML） | ✅ 12-07 01:45「IC-7 投片與光罩共乘 OK 核准」（第十五棒室收到） | 已入佇列 main c03add7a（2027-01-31 日 18:00，三方審修改後通過，見 social/tc/queue/20270131_ic_tapeout/article_review.md） |
| IC-8 首批晶片回來（點亮與除錯） | AI-Mp4 ci/voiced/tech-ic-bringup-p1 96b53e0 `out-preview/tech-ic-bringup-voiced-preview.mp4`（✅ 最新，男聲重配 133.3 Hz，第 1 抽）；上一版 143.7 Hz 像女聲已作廢 | c9f00d2e | 35.93 | 12-07 12:39 前 IC-8 第三棒室直接傳 Andy（影片＋HTML 報告） | ❌ 12-07 Andy 退件：缺開頭銜接上一集、吸引觀眾言論、片尾留言互動＋下一集預告；元件／設備／物理細節不足、沒有爆炸分解（96b53e0 作廢） | 重作中（交接 ai-mp4 claude/tech-ic-bringup d538731 videos/tech-ic-bringup/HANDOFF.md）；待清 85edad5 誤帶舊集 HANDOFF.md、check-summary.html |
| IC-8 首批晶片回來（點亮與除錯）第八棒重作版 | AI-Mp4 ci/voiced/tech-ic-bringup-p4 1ed38941 `out-preview/tech-ic-bringup-voiced-preview.mp4`（審片 r8 8.0、run 47811598862 全過、55.6 秒） | — | 55.6 | 12-07 19:57 IC-8 第八棒傳 Andy | ✅ 12-07 Andy 核准：「IC-8 核准 先這樣 剩下的下週做」 | 已入佇列 main 3e3507fc（2027-02-01 一 17:00）；目前 draft：三方獨立審待派（入佇列室無法派子 agent，見 social/tc/queue/20270201_ic_bringup/article_review.md），過了改 approved、文章去 draft、dm_config 移出 legal_pending |
