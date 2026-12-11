---
channel: tc
status: draft
andy_approved: 2026-12-11「核准成片 v3」（②主控轉述；發文授權與改 approved 由主控依 video_rules 第 13 條處理）
scheduled_at: 2027-02-03T17:00+08:00
weekday: 三
platforms: ig, threads
type: video
media: video
video: tech-type-mobile.v3.mp4
images: cover.jpg
title: 科技透明圈影片：一顆晶片憑什麼管整支手機？（IC 種類系列第 1 集，手機主晶片 SoC）
hook_type: 問句
---
# 頻道②「科技透明圈」：影片「一顆晶片憑什麼管整支手機？」（手機主晶片，IC 種類系列第 1 集）

- 依據：IC 種類系列 T-1（上一集 IC-9「晶片量產」、下一集 T-2「AI 為何用顯示卡」）。
- 狀態：draft。三方審尚未執行（本棒無 Agent 工具，見 review.md），待主控派審、必改修完後才可由主控改 approved。
- 成片：tech-type-mobile.v3.mp4，68.60 秒，md5 f64c862754cfe6a19f4ff5ca9ac64dc4（md5.txt 同值）；來源 ai-mp4 分支 renders/series2 的 renders/tech-type-mobile.v3-preview.mp4（內容與 v3 相同），raw 網址 https://github.com/MiaoZiKe/AI-Mp4/raw/renders/series2/renders/tech-type-mobile.v3.mp4。
- 封面：目前 cover.jpg ＝ 成片第 0 幀抽出（script.json cover.frame 0；主句「一顆晶片憑什麼／管整支手機？」無小字，但第 0 幀另有 kicker「接上集：晶片量產」與字幕，**暫代**）。ai-mp4 claude/tech-type-mobile 的 videos/tech-type-mobile/cover.jpg 出來後須換掉，並重審封面。
- 精選文章：https://liguligu-puipui.com/#article/2027-02-03-tech-ictype-soc（已上線，index.json 有列，d8cdb83a6 改 published；dm_config 關鍵字「手機晶片」＝ictype_soc 已登記，但 ictype_soc 仍在 legal_pending 名單：文章已過三方審、須由主控／法遵確認後移出，否則留言回 default 文字，#125）。
- 公司與 LOGO（#146）：成片 s8 念「台灣的聯發科」，同幕出現聯發科官方 LOGO（站內 site/articles/logos/2454.png／2454.svg，來源 SOURCES.md 第 69、70 列；官方使用條款未能打開確認，僅作辨識）。Arm、NXP、Analog Devices、Android、Baseten 只作出處，主文不點名。
- 排程：2027-02-03（三）17:00（與 2026-12-05 相差 60 天＝偶數→17:00，#124；`TZ=Asia/Taipei date` 驗 Wednesday）。
- 主題標籤（#158～#160）：IG 10 個＝品牌＋產業關鍵詞（#科技透明圈 #手機晶片 #手機主晶片 #SoC #IC設計 #半導體 #科技業 #semiconductor）＋提到的公司（#聯發科 #MediaTek）；Threads 主文 #半導體 #科技業，第 1 則留言 #聯發科 #MediaTek #手機晶片 #SoC #IC設計。主文 303 字（IG）、267 字（Threads，含標籤）；各家消息（聯發科）放 Threads 第 1 則留言（#158）；文案不用「我們拉了／找了」（#159）。
- 本篇附加項：留言關鍵字「手機晶片」（片尾與文案固定句；ictype_soc 已預留）、主題標籤、第 1 則留言、精選文章連結——#156 已被 #157～#160、12-09 起影片規則涵蓋，沿用 T-2 做法。
- 不主張：市占、排名、龍頭、製程奈米數、跑分、哪支手機用哪顆、股價；不寫「全都內建數據機」「全部記憶體都疊」「閒置整塊斷電」；「晶片降速」說成手機降速（系統與晶片共同觸發）。
- 已知 ⚠️（Andy 12-11 已核准，不擋；詳見 docs/marketing/channels/handoff/T1_compliance.html）：s1 念完 3.63 秒；s3「書桌」、s4／s5「主」「找」自動檢查標念偏；共用 pace-check v8 門檻被 Andy 原速取代。
- 內部待辦：①派三方審；②封面換正式 cover.jpg；③發文前有網路的人點開 ig.txt 出處網址核對（研調只讀搜尋摘要，聯發科、Arm 官網原頁須人工點開）；④發文後依 #154 套 Meta 規則「手機晶片」並登記 social/tc/meta_rules_applied.json。
