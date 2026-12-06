# IC-1 製作室交接（session_018gakVTuirosCAcvtD2uJJn；上級＝②主控 session_018gakVUhg6nSMFRooauzMow）
- ✅ 查證（semi-chain-analyst）、念稿 322 字、分鏡、IG／Threads、法遵有條件通過＋4 必改照改＋兩家官網核對（tw-rotation 分支 claude/tech-ic-flow）。
- 🛠️ 製作：ai-mp4 分支 claude/tech-ic-flow（由 claude/tech-system-compare 14093bb 分出），slug tech-ic-flow；做法照 videos/tech-system-compare/。
- 待辦：3D 建模＋genscript → Actions 無聲預覽與檢查 → 三審 → 配音（#132 不等 Andy，一支只抽 1 次）→ ci/voiced 有聲預覽 → pace v7（4.20–4.45）、逐幀重疊、抽格 → 預覽交②主控（分支＋路徑＋md5）→ Andy 核准 → 入佇列 mp4／cover／md5／抽幀＋文章 site/articles/tech/2027-01-25-tech-ic-flow.json（draft）＋ dm_config ic_flow 網址改 #article/2027-01-25-tech-ic-flow → 推 main。

## 12-05 更新：無聲預覽已出
- ai-mp4 分支 claude/tech-ic-flow 最新 f615dde；Actions run 47546125373 全過。
- 無聲預覽：ai-mp4 分支 renders/tech-ic-flow，路徑 renders/tech-ic-flow.silent.mp4，md5 48602bab5268cb1546117aa9ba455973，78.67 秒，估 4.33 字／秒。
- 抽格總表：ai-mp4 分支 ci/frames/icflow-12，ci-frames/sheet00～13.jpg；版面、卡片重疊、運動學、flow 檢查 0 error。
- 待優化：起點螢幕驅動晶片 45 度偏斜、光罩站晶圓鏡頭上半偏空、公司站開場站牌燈未亮。
- 下一步：三審（合併一次獨立審查，最多 2 輪）→ 配音（#132 直接送、只抽 1 次）→ 有聲預覽 → pace v7 → 交②主控。

## 12-05 更新：三審過、配音卡權限
- 三審第 1 輪有條件通過（畫面「矽」3 處、開場晶片歪斜）→ 已修，ai-mp4 commit 944987d，run 47547581160 全過。
- 修正版無聲：renders/tech-ic-flow.silent.mp4，md5 bea310f20f5c2a933533a34e0af5130e；總表 ci/frames/icflow-13。第 2 輪複查我親看 sheet00、sheet10 通過。
- ⚠️ 配音請求 `node scripts/tts-take.mjs tech-ic-flow --audition=take1` 被權限系統擋下，未送出（TTS 0 次）。需 Andy 本人在本室明確同意，或在設定加放行規則；不可由其他 agent 代送。
- 放行後：只抽 1 次 → ci/voiced 有聲預覽 → pace v7、音高 126–150 Hz、聲調關卡、風險字短 wav → 交②主控。

## 12-05 更新：有聲預覽已交②主控第七棒（session_018gakVSg72iAsnAXj3a3RM1）
- 有聲：ai-mp4 分支 ci/voiced/ic-flow-take1（aabe1e4），out-preview/tech-ic-flow-voiced-preview.mp4，md5 06101e3a748e594d916e5b1dfe81d5e6，72.80 秒。
- 字速 4.73（含停頓）、加速 1.09、四分位距 6.81 半音、音高中位 113 Hz（只回報）、抖動超標 0 幀、重疊 0 筆。
- 等 Andy 核准 → 入佇列（mp4、cover.jpg、md5、抽幀）、精選文章 site/articles/tech/2027-01-25-tech-ic-flow.json（draft）、dm_config ic_flow 網址改 #article/2027-01-25-tech-ic-flow、推 main。

## 12-06 入佇列室（IC-1）進度與交接（前文達 15 萬，#143）
- 上級＝②主控 session_018gakVSiiYncRCLR6HiuCVE。已 git merge origin/main 進本分支（教訓檔衝突取 main 版）。
- ✅ 已做：script.md／ig.txt／threads.txt 改 v2 念稿用字（s4「變成真正的電路圖」、s7「從電路佈局一路做到出貨」）；cover.jpg（影片第 1 秒抽格，同 IC-2 做法）；frames/t5～t60；md5.txt（cfef73c2…，與成片相符）；網站影片 site/media/tech/20270125v_ic_flow/video.mp4（約 860kbps，8MB）＋cover.jpg。
- 時間核對（#124 程式算）：2027-01-25 與 12-05 差 51 天（奇數）＝18:00，週一。
- ❌ 未做（接手者）：
  1. 精選文章 site/articles/tech/2027-01-25-tech-ic-flow.json 尚不存在（status draft；照 2027-01-26-tech-ic-spec.json 欄位與 #125 圖表規則；video 欄「tech-ic-flow（科技透明圈短影片，影片網址待發布後補上）」）＋ site/articles/tech/index.json 加列＋配圖 img/ic-flow/（取自成片抽格、先過 art-director）。完成後跑 python scripts/tc_article_sync.py 補「看影片」。
  2. dm_config.json 的 ic_flow 連結改 #article/2027-01-25-tech-ic-flow。
  3. #125 三方審（art-director、finance-content-editor、legal-compliance；非核心用 sonnet）結論寫進本資料夾 article_review.md；法遵無剩餘必改，才把 post.md 的 status 由 draft 改 approved，並把 post.md 的 video 狀態行改寫為入佇列完成。
  4. 發文前待人工：出處網址（SemiAnalysis、維基、DZone、AllAboutCircuits、創意、世芯、力旺）在能連外處點開核實；確認 dm_config「晶片流程」自動回覆；發文後 video 欄改「tech-ic-flow（科技透明圈每日短影片）」。
  5. 併 main（不 force，先 git pull）→ python scripts/deploy_wait.py 兩站印 ✅ → 以 send_message 交件主控，並把交件內容做成排版好的 HTML（#144）放 scratchpad 回報路徑。
- 不准發文。post.md status 目前仍 draft，三方審前不准改 approved。

## 12-06 第二棒入佇列室進度與交接（前文達 15 萬，#143）
- 上級＝②主控 session_018gakVT4rW3mMzje1BtoBEb。分支 claude/tech-ic-flow。
- ✅ 已做：精選文章 site/articles/tech/2027-01-25-tech-ic-flow.json（status draft；kpi／flow／steps／stack／compare／table／stocks 三家含 LOGO／mp4／cover，8 張配圖 img/ic-flow/ 取自成片 8、17、27、32、47、52、60、64 秒抽格）；index.json 已加列（draft）；dm_config ic_flow 兩處已改 #article/2027-01-25-tech-ic-flow。tc_article_sync 跑過：無需更新（影片區塊已寫入）。
- ❌ 未做（接手者）：
  1. #125 三方審（art-director、content-planner、legal-compliance，皆 model sonnet）→ 結論寫 social/tc/queue/20270125_ic_flow/article_review.md；先修必改。法遵無剩餘必改才把 post.md 與文章（含 index.json）status 改 approved，post.md video 狀態行改入佇列完成。
  2. git pull 併 main（不 force）→ python scripts/deploy_wait.py --branch main 兩站 ✅。
  3. 給 Andy 的 HTML 交件摘要（#144）放 docs/marketing/channels/tc/，send_message 主控：main commit、兩站 ✅、HTML 路徑、發文前人工待辦（出處網址核實、dm_config 自動回覆確認、發文後 video 欄改「tech-ic-flow（科技透明圈每日短影片）」）。
- 不准發文。
