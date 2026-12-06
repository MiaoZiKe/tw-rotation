# 規格書集製作室 交接（12-06）
- 上級：②主控 session_018gakVUhg6nSMFRooauzMow；TTS 不必等 Andy（主控 12-06 依 #132 更正）。
- tw-rotation 分支 claude/tc-ic-spec：念稿 268 字、分鏡、ig、threads、post、legal_review（有條件通過，必改 3 條已改 1daa911f 起）。
- ai-mp4 分支 claude/tech-ic-spec：video-editor 子 agent 製作 3D 無聲預覽（Actions 渲染），念稿幕 5、6 在法遵後改過，需以最新 script.md 為準。
- 待辦：無聲預覽三審→配音 1 抽→有聲預覽→pace v7、重疊逐幀、撕裂、抽格→預覽交主控（分支＋路徑＋md5）→Andy 核准→入佇列＋私訊文章 site/articles/tech/2027-01-26-tech-ic-spec.json（draft）→推 main→回報主控封存。

## 12-05 進度更新
- ✅ 3D 無聲預覽：ai-mp4 分支 `claude/tech-ic-spec` commit 0ff183d；`videos/tech-ic-spec/ci/tech-ic-spec-silent.mp4`，66.67 秒、md5 b09e08f293e20ec623dede63c0733f86；聯絡表 ci/sheets/sheet00～11；layout／card-overlap／flow／kinematics／撕裂 0 error（tsc 5 個既有檔錯誤非本片）。
- 出處列改泛稱（不印公司名），原始出處留 script.md。
- 🔄 無聲片三審進行中：美術、結構、內容對稿（三個背景代理）。已知幕 5 構圖偏近待改。
- 待辦：三審必改 → 配音 1 抽（男聲 126–150 Hz、429 不重試）→ 有聲預覽 → pace v7、聲調、重疊、撕裂、抽格 → send_message ②主控（分支、路徑、md5）。
- 12-05：②主控換第七棒 session_018gakVSg72iAsnAXj3a3RM1，之後一律向它回報。三審必改清單 ai-mp4 videos/tech-ic-spec/review-r1.md（14 條），製作代理修改中。
- 12-05：無聲預覽 run 10（ai-mp4 e2f5c64，md5 49aba9281215f7cae5b0522942ef7ab0）三審全過；已交製作代理配音 1 抽（男聲 126–150 Hz、429 不重試、被權限擋就回報請 Andy 回「同意送 IC-2 配音 1 次」）＋有聲預覽。
- 12-05：✅ 有聲預覽 ai-mp4 fce6684 videos/tech-ic-spec/ci/voiced/tech-ic-spec-voiced-preview.mp4 md5 b8db979d663acce7778800d654d3ebca（配音 1 抽 131.9 Hz、atempo 1.10 只加速、pace 4.28），已交第七棒主控傳 Andy；等 Andy 核准（人耳重點：便宜、光罩、備、格、塞、往往）。核准後：入佇列（影片、cover.jpg、md5、抽幀）＋私訊文章 draft 三方審＋推 main。
- 12-06：Andy 核准 90 分、旁白 OK；幕 5 水平細線抖動要修＋新增靜止區閃爍檢查（寫進 tech-andy-fixes）。音軌與換幕停頓完全沿用 fce6684（lessons #134），只修畫面。製作代理處理中；修好只交一支給主控 session_018gakVSg72iAsnAXj3a3RM1，再等核准才入佇列。
- 12-06：✅ 抖動修正版 ai-mp4 f64da27 videos/tech-ic-spec/ci/tech-ic-spec-voiced-v2.mp4 md5 4ab4875591ae27aa637f6e8137386d9e（根因 HUD 掃描細線；音軌與核准版逐位元同；flicker-check 修後 0.23–0.47 ≤1.6；tech-andy-fixes 第 49 條）已交主控，等 Andy 核准。
- 12-06：②主控換第八棒 session_018gakVUWiXuBM9MQi7wPG44（第七棒已把 v2 傳 Andy），之後向第八棒回報；規則 lessons #132、#134、#135。
- 12-06：私訊文章草稿 site/articles/tech/2027-01-26-tech-ic-spec.json（分支 f86438293）三位獨立審（法遵、財經內容編輯、美術）皆修改後通過；必改 7 條（公開欄位去內部字、出處實際點開核實、光罩口氣統一、換 Siemens 出處、補物件圖、手機圖可放大、換兩張配圖）已交作者（tc-channel-lead）修改中。另待辦：dm_config 其他 IC 集短代號連結。
- 12-06：文章第二輪 da5541512：必改 7＋建議 5 已改（公開欄位去內部字、光罩口氣統一、刪「只重做幾片」句、補 spec.jpg 與分層圖、五圖裁 4:3、換 tradeoff／mask 圖）；_uitest --only 文章 可用 PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers 跑，本篇無失敗。
## 接手者待辦（本室 token 近上限）
1. 等 Andy 核准影片 v2（ai-mp4 f64da27，md5 4ab4875591ae27aa637f6e8137386d9e）；有修改照 lessons #132／#134／#135，音軌不動。
2. 核准後：入佇列本資料夾（影片、cover.jpg、md5、抽幀）；依 lessons #133 影片放 site/media/tech/ 跑 python scripts/tc_article_sync.py 補文章「看影片」；文章修改處派法遵、finance-content-editor、art-director 三方複看；推 main（不 force），deploy_wait 印 ✅。
3. 出處公開 8 筆（試開曾含已刪的 QRA 等共 9 筆）本容器網路擋住全部打不開（synopsys、anysilicon、cadence、pragmaticinstitute、qracorp、allaboutcircuits、siemens），文章暫寫「整理日」；發文前須在能連外處點開核實後改「查證日」。
4. dm_config 其他 IC 集（ic_flow、ic_arch、ic_verify、ic_layout）私訊連結短代號開不到，待各集文章代號定案一起改。
5. 主控：②第八棒 session_018gakVUWiXuBM9MQi7wPG44。
- 12-06：出處第三輪（主控判定）已改 21589ef97：#7 QRA 刪、#5 降次要、#4 加繁中 PPA、#2／#6 對應句改寫；念稿幕 6 文字改「就得回頭改光罩再做一輪」（音軌不動）。
## 本室已到 25 萬 token 收尾，接手者待辦（追加）
6. 法遵複審第三輪修改處（作者無法派代理，未做）；第二、三輪修改處三方複看。
7. 待決：成片字幕維持原句（與音軌一致）；ig.txt 第 13 行、threads.txt 第 8 行內文仍「光罩往往得再做一次」、ig 有「再花一遍」，是否統一成新說法。
- 12-06：主控定案：成片字幕維持原句；IG／Threads 內文已由主控統一（777eccf6e）；法遵複審由主控派；本室收尾，Andy 核准後由第八棒照本檔接手。
- 12-06：✅ 抖動第二次修（IC-2 抖動再修子室）：真正根因＝幕 5 卡片文字貼圖奇偶幀字型粗細交替（Remotion 兩分頁一個字型未載入就快取細體）。v3＝ai-mp4 claude/tech-ic-spec-fix2 e283dcb（程式 7309dfc），videos/tech-ic-spec/ci/tech-ic-spec-voiced-v3.mp4，md5 5a3f28edcd8bd05f966ebcbd8b3bd113，67.67 秒、2030 幀；幕 5 奇偶交替 O 53.42→0.47；撕裂 0；音軌封包 md5 與核准版相同 bc819508951651d18a433ef9d8098fce。flicker-check 第二道對 v2 判不過（s5、s9）。lessons #139（main 451b3b5f）。主控改為②第九棒 session_018gakVUzfJJinNf18YKMznM。
- 待辦：flicker-check 第二道對片尾卡 s9 誤報（合法快速運動，O 10.44；v2／v3 一樣，相鄰幀差 1.88 < 隔一幀差 2.54＝運動）→ 建議加「同區塊連續交替 ≥4 幀」持續性條件或比照 E 不查 s9；Andy 核准 v3 後照上方待辦入佇列（影片改用 v3）。
