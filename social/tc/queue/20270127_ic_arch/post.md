---
channel: tc
status: approved
scheduled_at: 2027-01-27T18:00+08:00
weekday: 三
platforms: ig, threads
media: video
video: tech-ic-arch.mp4
images: cover.jpg
title: 科技透明圈影片：晶片的藍圖怎麼畫？先分區，再寫，常用的買現成（IC 上游第 3 集）
hook_type: 問句
---
# 頻道②「科技透明圈」：影片「畫藍圖：先分區，再用文字寫出電路，常用的買現成（架構、RTL、矽智財）」

- 依據：Andy 12-05「接續完成 IC 上游影片」；清單 `docs/marketing/channels/tc/topic_list_ic_upstream_system_20261204.md` 第一節第 3 集、第四節不可主張事項。
- 排程：2027-01-27（三）18:00（與 12-05 相差 53 天＝奇數＝18:00，#124 公式）；dm_config 代號 ic_arch、留言關鍵字「電路藍圖」已登記。
- 狀態：🛠️ 念稿＋分鏡＋文案已寫、法遵審查中；未配音、未渲染、未核准。
- 念稿：script.md（308 字，語速新規 4.20～4.45 字／秒→約 69～73 秒）；分鏡：storyboard.md；查證：research.md。
- 查證更正：草稿把力旺寫成賣 USB／記憶體介面區塊，查證後改為「力旺賣存加密金鑰、設定值的小記憶區塊」，晶心科賣處理器核心（research.md）。
- 區隔：不重講流程總覽與規格書；不講授權怎麼收費。
- 製作：AI-Mp4 分支 claude/tech-ic-arch，渲染走 GitHub Actions。
- 私訊精選文章：`site/articles/tech/2027-01-27-tech-ic-arch.json`（status draft，待寫）。

## 交接（12-06，本室 session_018gakVUQzFACCuCAxZcLjP7）
- 法遵：有條件通過，必改 2 條已改（legal_review.md）；②主控 12-06 裁定照 #132：無聲片三審過直接送配音（1 抽、126–150 Hz、男聲、429 不重試）。
- 無聲預覽 v1：AI-Mp4 claude/tech-ic-arch 5570c97e；renders/series2 分支 renders/tech-ic-arch.v1.mp4（75.27 秒，md5 5d949ae1d6496cb82ed28ed27c946ac2）；聯絡表 videos/tech-ic-arch/contact-sheet-v1.jpg。
- CEO 看聯絡表退件：畫面出處列寫「research.md 出處 N」（內部檔名上片，#7），改成實際機構名；開場「（無出處：開場問句）」整行拿掉。力旺 LOGO 取不到（官網 403、Commons 無檔），公司卡用文字，照 11-23 文章慣例。
- 待辦：改出處列→v2 渲染→合併獨立審查（機構＋物理＋外觀，#131④）→配音 1 抽→有聲預覽、pace-check、重疊逐幀、抽格→交②主控（分支＋路徑＋md5）→Andy 核准→入佇列＋精選文章 JSON。
- 12-06 無聲 v2（ai-mp4 renders/series2 renders/tech-ic-arch.v2.mp4，md5 cf13a7cc…）：出處列已改機構名；合併獨立審查第 1 輪不過（機構 6／物理 7／外觀 5／細節 6，review_silent_v2.md），8 條必改已交製作出 v3，v3 後送第 2 輪（#131④ 最多 2 輪）。
- 12-06 無聲 v3（md5 aaaebead…）第 2 輪：物理 8、外觀 8，機構 7、細節 7 不過（齒輪浮空、力旺卡貼框）→ v4（ai-mp4 renders/series2 renders/tech-ic-arch.v4.mp4，md5 70ddf8a10293d4796314a2245553dd59）兩條已改，依審查員建議由 CEO 抽格 check-v4.jpg 確認放行（齒輪同軸實心、力旺卡兩行留邊、幕 5 退讓約 43 px）。→ 送配音 1 抽、出有聲預覽。
- 12-06 有聲預覽 v1：ai-mp4 claude/tech-ic-arch（59c88381）renders/tech-ic-arch.voiced-v1.mp4，78.03 秒，md5 dfb1f8a2d3aaeef868d4d4aeecc200f3；配音 1 抽（男聲，tts-requests.json 1 筆）；原音 f0 119.4 Hz（低於 126–150，未升調）；含停頓 4.23 字／秒（atempo 1.015 只加快）；各關卡 0 error。讀音短檔 renders/voiced-v1-pron/（繞、鑰字首未達四聲門檻、重驗差 0.3，待人耳）。已交第七棒主控轉 Andy；升音高對照版 p107 製作中。
- 待 Andy：選原音或升調版、聽讀音短檔、核准成片。核准後：成片＋cover.jpg＋md5＋抽幀入本資料夾、post.md status approved、寫精選文章 site/articles/tech/2027-01-27-tech-ic-arch.json（draft，#125 三方審）、推 main（不 force）、回報主控封存本室。
- 12-06 升調對照版：ai-mp4 claude/tech-ic-arch（76265dc9）renders/tech-ic-arch.voiced-v1-p107.mp4，78.00 秒，md5 00c6b6daee25966f819fd38e1a7245ce，f0 128.3 Hz（×1.072，速度不變）；短檔 renders/voiced-v1-p107-pron/。已交第七棒主控，待 Andy 二選一＋核准。
- 12-06 Andy（經第七棒主控轉）：選**原音版 voiced-v1**（md5 dfb1f8a2…），升調 p107 作廢不用；#134 以後只交一版、語速再加快、念法要有起伏；#135 交件加跑靜止區域抖動檢查。→ 原音版抖動檢查進行中；入佇列等主控定新語速，若要加快只整篇加速、不重配。
- 12-06 主控定新語速（lessons #134 第 4 點）：含停頓 4.55–4.85、純說話 5.6–6.0、加速上限 1.18、換幕 0.6–0.8 秒。指示 IC-3 原音整篇 atempo 1.10（不重配不移調）→ voiced-v2，pace-check 換幕門檻改 0.6–0.8，跑抖動檢查；音高四分位距 5.1 半音低於新門檻 6.5，照實標出由 Andy 判斷。已交製作 agent 進行中。**本室前文已滿約 25 萬**：接手者讀本節＋ai-mp4 claude/tech-ic-arch 的 renders/ 與 videos/tech-ic-arch/；交件對象第七棒 session_018gakVSg72iAsnAXj3a3RM1（只交一支：分支＋路徑＋md5＋字速＋抖動數字）。

## 交接給接手室（12-06，本室前文超過 25 萬停工）
- 抖動檢查（#135）voiced-v1：腳本 ai-mp4 claude/tech-ic-arch videos/tech-ic-arch/jitter-check.py（81b2d147）；報告 renders/voiced-v1-jitter/jitter-report.txt（舊片對照 baseline-tech-icdist-report.txt）。門檻 mad>2.0／rowflick>8／位移>0.5 px（以舊片 tech-icdist.v1 為底）。結果：字幕卡留白最大 mad 0.67、位移 0.48 px，無水平細線、無摩爾紋；全片最大 mad 2.79（最後一幀頁尾）；背景格線左緣超門檻 693 幀（舊片 532），分布全片非局部；**片頭第 22～24 幀（約 0.7～0.8 秒）rowflick 34.8、位移 3 px 尖峰，舊片沒有，須人眼看開頭 1 秒**。結論：有條件過。
- voiced-v2 未做，步驟：①原音 videos/tech-ic-arch/take/take1.orig.wav 整篇 atempo 1.10（不重配、不移調、不送配音）②genscript TECH_HOLD 0.80＋headSec 0.15 縮到合計約 0.7 秒、改 run-v7.sh ③pace-check.py 加新設定檔換幕 0.6–0.8、含停頓 4.55–4.85、純說話 5.6–6.0 ④渲染：推 ci/voiced/tech-ic-arch-<新名>（ci-job.txt：slug、套速 wav、run 腳本，第 4 行 pace-only 可先看時間軸），再推 ci/check/tech-ic-arch-v 跑 card-overlap、layout-check（tech-checks 的 run() 要改成失敗也回推）⑤輸出 renders/tech-ic-arch.voiced-v2.mp4，跑 jitter-check.py、撕裂、pron-tone.py；音高四分位距用 scripts/voice-measure.py（v1＝34.8 Hz≈5.1 半音，低於新門檻 6.5，照實標出由 Andy 判斷）⑥只交一支給第七棒主控（分支＋路徑＋md5＋字速＋抖動數字）。本機沒有 node_modules，重運算全走 Actions。
- 之後：Andy 核准→入本資料夾（影片、cover.jpg、md5、抽幀）、status approved、精選文章 site/articles/tech/2027-01-27-tech-ic-arch.json（draft，#125 三方審）、推 main（不 force）、回報主控封存。

## 12-06 接手室（session_018gakVSkr3L6rMTDE1nZaKG）：voiced-v2 已交
- 成片：ai-mp4 claude/tech-ic-arch（68b2af6）renders/tech-ic-arch.voiced-v2.mp4，71.37 秒，md5 b491f18719f1871dc1720bfd626683a1。原音 take1.orig.wav 整篇 atempo 1.10（take1.t110.wav；不重配、不移調、不剪靜音、未呼叫配音 API）；run-v8.sh：TECH_HOLD 0.55＋headSec 0.15、ALIGN_GAP_MAX／SILENCE_MAX 0.8；pace-check 新增 --profile=v8。
- 數字：含停頓 4.64 字／秒（v8 門檻 4.55–4.85 ✔）、換幕 0.70–0.77 秒（中位 0.73）、鏡頭最短 2.20 秒、公司卡最短 3.77 秒；純說話 5.86 字／秒（312 字÷53.26 秒，量 t110 音軌）；音高中位 120 Hz、四分位距 5.0 半音（成片混音量 5.1，低於新門檻 6.5，照實標出）、10–90% 範圍 9.1 半音（低於 12）。
- 檢查：validate／layout（0 error、13 warning）／card-overlap 0／kinematics／flow／precheck 0 error（ai-mp4 ci/check/tech-ic-arch-v2）；撕裂 0／2141 幀；抖動（renders/voiced-v2-jitter）：字幕卡留白最大 mad 0.62、位移 0.50 px，出處列最大 mad 2.28（37 幀、換幕外字變化），背景格線左緣最大 rowflick 10.8、超門檻 514 幀（v1 同框 598、舊片 532，全片分布非局部）。
- 片頭第 22～24 幀尖峰人眼確認：開場推鏡時 3D 地板下緣平滑單向移動（約 3 px），非抖動、不用修畫面；jitter-check 背景框改從 y1520 起避開地板。
- 讀音：同一抽只做保音高加速，聲調輪廓同 v1 短檔（renders/voiced-v1-pron/，繞、鑰仍待人耳）；fa.json 在 Actions 產物內，本機沒重跑 pron-tone。
- tech-checks.yml 已改：單項失敗也寫結果並回推；ci-job 第 2 行可指定 pace 門檻。
- 待 Andy 核准 → 入本資料夾、status approved、精選文章 JSON（#125）、推 main。
- 12-06 ②主控換第八棒 session_018gakVUWiXuBM9MQi7wPG44（之後回報對象）；v2 已由第八棒傳 Andy，等「核准」或「重配 1 次」，期間不另做版本。
- 12-06 Andy「IC-3 核准 可以發片」（第八棒轉）：成片、cover（第 40 幀）、網站影片已入佇列（ba6783de）；精選文章＋#125 三方審已派 tc-channel-lead（sonnet）進行中；三方過才改 approved，之後推 main 回報第八棒。
- 12-06 ②主控換第九棒 session_018gakVUzfJJinNf18YKMznM（回報對象）。三方審：內容 7.5 有條件（4 必改）、法遵有條件（3 必改）、版面審進行中。
