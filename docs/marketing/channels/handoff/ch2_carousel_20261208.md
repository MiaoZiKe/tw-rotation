# ②輪播保管室交接（2026-12-08，第三棒 session_018gakVTxbkZnjEvdyYTzwwV，前文約 21 萬）
上級＝②頻道主控（以 docs/ops/session_registry.json 為準）。前一份交接：ch2_carousel_20261206.md（Andy 原話、題庫位置、六篇草稿）。輪播整體仍暫停、不排程、不動工寫稿，等 Andy 排題。
## 本棒新增
- 12-07 傳 Andy：carousel_handoff_view_20261207.html（交接總覽）。
- 12-07 傳 Andy：carousel_topics_classified_20261207.html（全部題目五大類分類，系列名稱標在題目後）。
- 12-08 Andy 新增題「近年來科技業人才流向統計」（額外分類 E5）：carousel_talent_flow_3parts_20261208.html（可分三篇評估）；Andy 追問後做 carousel_talent_flow_by_era_20261208.html（以年代為標題，含背景、最賺產業、人才志向，數字皆附來源）。
## 待補與待決
1. 第 1 篇（2018～2019）人才志向與流向沒查到數字；2019 獲利只有前三季，口徑不同不能與 2021、2025 並排。補法：主計總處薪情平台受僱員工人數、教育部大學招生統計、104 與 1111 歷年報告、勞動部勞保統計。
2. 待 Andy 回：第 1、2 篇資料補不齊時是否合併；是否先做第 3 篇；年代切點（2020 初、2023 起）是否同意。
3. 原待決四項（恢復時間、首批題目、六篇草稿、排程日）Andy 尚未回覆。
## 規則提醒
給 Andy 的檔案一律 HTML（#144）；附連結要註明「✅ 全部要求完成」或「⚠️ 未完成：第幾項＋原因」；容器 git 很慢，推送請放背景並確認 origin/main 有該 commit。
## 12-08 後續（文案輪）
- Andy 定名：科技人才變化-1（近 10 年）、-2（近 5 年）、-3（近 3 年）；要求先看文案，並說「我要在這裡看文案」＝文案直接貼在聊天室，不只傳檔。
- 文案檔：docs/marketing/channels/tc/carousel_talent_copy_20261208.html（commit 23e757a25）；年代內容檔 carousel_talent_flow_by_era_20261208.html。
- 待 Andy 回：封面是否維持「科技人才變化-N」（與 #117 提問式衝突）；-1 缺 2016～2019 人才流向資料，補或併入 -2；三篇共用關鍵字「人才變化」。文案點頭後才做私訊文章與三方審核。
## 12-08 晚：Andy 改題（取代前面的三篇年代結構）
Andy 原話：「改成幫我統計 中美貿易戰 到疫情 到AI 爆發 在科技業這邊的人數變化。並且需要說明例如每個時代都有他的黑馬公司，如2022 疫情那波是瑞鼎薪資中位數最高。疫情之前台積電跟IC設計年薪差不多，所以大家只像是薪水高又不會太操。太疫情後+AI問世，需求急速上升，許多公司如台積電 鴻海 廣達 緯創 緯穎 等等優先薪水幅度提升，後來有了文字轉影片的需求，記憶體廠 群聯 華邦電 南亞科 慧榮等公司也發得很好。最後探究下一個會是什麼，以及未來產業動向」＋「想的詳細越好」。
- 做法：已派背景研調員（第三棒開的）產出 docs/marketing/channels/tc/carousel_tech_talent_stats_20261208.html（人數統計、各時代黑馬公司、Andy 各主張逐條查證、下一個與未來動向、-1～-4 文案草稿）。Andy 的說法當待查證主張，查不到不編數字。
- 接手第一件：看研調員回報與該 HTML；有檔就推 main（git 很慢，背景推並確認 origin/main）並用 SendUserFile 傳 Andy，同則寫「✅ 全部要求完成」或「⚠️ 未完成：第幾項＋原因」；文案也要直接貼在聊天室（Andy 12-08「我要在這裡看文案」）。
- 前文已超過 25 萬，請在本室打 /clear 或由②主控開新室接手。
## 12-08 深夜：封面版面退回重設計
Andy 看第一版封面（social/tc/queue/20261208_talent1/1_cover.jpg）原話：「去找貼文版面 很多東西都錯了 不是叫你照抄 是格式風格一樣 但你需要找人來設計版面」。錯在把「單一公司」專屬元素（公司名圓環、透明說徽章、排名標籤）照搬到多公司主題。
- 已派 art-director 背景設計：social/tc/queue/20261208_talent1/ 下 cover_A／cover_B、page_year／page_rank／page_future、design_notes.md（含上一版錯在哪、封面標題 vs #117 提問式的解法）。
- 同時另有研調員在做統計網頁 carousel_tech_talent_stats_20261208.html。兩者都完成後：推 main（git 慢，背景推＋確認 origin/main）、SendUserFile 傳 Andy（封面圖逐張、統計網頁、design_notes 做成 HTML 或直接貼重點）、同則寫「✅ 全部要求完成」或「⚠️ 未完成」。
- 本棒前文已近 30 萬硬上限，請由②主控開新室或請 Andy 在本室 /clear 後接手。
## 12-08 深夜：統計網頁完成
研調員產出 docs/marketing/channels/tc/carousel_tech_talent_stats_20261208.html（已傳 Andy）。查證結論：瑞鼎 2022 中位數最高→不符（長榮 421.3、聯發科 374.7、瑞鼎 371.9 萬，瑞鼎第 3）；疫情前台積電與 IC 設計年薪差不多→不符（2019 台積電 159.6、聯詠 239.8、聯發科 233.9 萬，單一轉述來源）；AI 後調薪→部分成立（台積電 159.6→316.2 萬，2019～2025）；記憶體廠→因果查無；未來動向只列有出處預測。缺口：主計總處分業人數序列、證交所原檔（容器被擋 403，需 Actions 跑 nonmgr_salary.py）。-1～-4 輪播文案要依查證結果改寫（原假設不成立的兩條改成反轉題）。封面版面設計（art-director）仍在背景。
## 12-08 深夜：版面設計完成（art-director）
social/tc/queue/20261208_talent1/：cover_A（圖表主視覺）、cover_B（年代時間軸）、page_year／page_rank／page_future（內頁三型，佔位）、design_notes.md；重疊檢查全無。待 Andy 選 A 或 B、封面要不要換實景照。正式稿要拿掉「版面範例」橘章、LOGO 位換官方 LOGO。文案依統計查證結果改寫後再套版。第三棒已達 30 萬上限，請接手者從這裡開始。
## 12-09 四篇貼文（tc-channel-lead）
Andy 12-08 深夜原話：「A 我很喜歡，但是幫我再多點變化…需要發布 4 篇：一篇總結，另外三篇是該時期，且封面依該時期做對應標色…幫我評估總結是否最後發布好點。先幫我做出貼文吧，需要豐富的圖表，以及有邏輯性和詳細的數據。」
- 產出：social/tc/queue/20261209_talent_series/（series_render.py、design_notes.md、review_3party.md；ep1_trade 7 張、ep2_covid 7 張、ep3_ai 8 張、ep4_summary 7 張，各有 post.md、ai_review.md、overlap_report.json）。給 Andy 的總覽：docs/marketing/channels/tc/carousel_talent_series_20261209.html（內嵌全部縮圖、每頁說明、出處、信心、評估、待補）。
- 編號定案：-1 貿易戰、-2 疫情、-3 AI 爆發、-4 總結（建議總結最後發；備案＝先發「預告」第 0 篇）。時期色：紫／青／品牌藍，總結三期全亮。
- 兩個前提照實寫成反轉題（瑞鼎 2022 第 3；2019 台積電＝聯發科 68%，12-09 補到第二來源）。記憶體因果不寫。
- 重疊檢查 29 張全無；三方審核為頻道負責人照清單自審（子執行緒無派子 agent 工具），⚠️ 正式三個子 agent 複審待②主控派。
- 待補：主計總處分業人數序列、台積電與緯穎 2022 員工數、三家 LOGO 過小與兩家待核、私訊文章正文、dm_config 關鍵字（核准時登記）。全部 status: draft、scheduled_at 2099，資料夾在第二層不會被 tc_post.py 掃到；未排程、未發出。
## 12-09 供應鏈擴充（tc-channel-lead 第二輪）
Andy 12-09 原話：「做出這四篇，記得需要含蓋的統計，不只有在 IC 設計，還有半導體中下游、Vender 和系統廠」。
- 四篇新增 10 頁（ep1 +2、ep2 +3、ep3 +3、ep4 +2，共 39 張，重疊檢查全無）；ep4 有六環節 × 三時期矩陣與黑馬／落後名單。
- 數字底稿：social/tc/queue/20261209_talent_series/chain_data.md（來源代號 A19～A25、查無清單、查過什麼）。封測三期中位數查無，2025 以「未進上市前 30（≤171.3）」表示。
- 私訊完整文章：四篇 dm_article.html（dm_build.py 產生）。
- 三方審核請求：review_request.md，⚠️ 待②主控派 art-director、finance-content-editor、legal-compliance。
- 總覽 HTML 已更新（新增頁縮圖、跨環節摘要）。仍不排程、不發出。
- 待補：goodinfo.tw／salary.tw／disp.cc 本環境連不到，完整逐年各公司數字要開放網站或在 GitHub Actions 抓官方彙總表；LOGO 精成科、緯創、群光待補。
## 12-09 三方審核後修正（tc-channel-lead 第三輪）
- 依 article_review.md 三節一次修完四篇：環節色錯開、公司固定色、散佈圖與矩陣重做、評價性用語全移除（grep 0）、晶豪科 2020 名次拿掉（ep2 封面改 2021 前三名直柱）、ep4 漲跌對照統一 2021→2025、「≤171.3」標本站推論、預測頁加非投資建議。處理結果逐項寫在 article_review.md「tc-channel-lead 12-09 處理結果」。
- 仍待：三家 LOGO 待補與 4 家待核、104 人才報告書原文重核、封面小字需 Andy 確認、三方複審。收費後個股卡的投顧法疑慮（features.js 第 126 行）未動，交主控。仍不排程、不發出。
- 12-09 複審後再修 8 項（絕對句、ep3 排行與象限、比例標題、連五年→四次、LOGO 改官方 svg 轉檔與名字標），見 article_review.md「複審後處理結果」。

## 12-09 第四棒接手
- 第四棒接手第三棒（30 萬超限）。用量警戒期只收尾人才系列四篇待補，不開新題、不排程、不改 status、不發出。
- 第四棒盤點（12-09）：四篇文字／版面／重疊檢查（39 張全無）已收齊，無可在本環境再做的收尾。剩餘待補全都要人工或外部來源，清單如下，供主控一次轉達：
  1. 待 Andy 決定：封面 A/B、輪播四項、封面小字確認、總結最後發或先發預告第 0 篇。
  2. LOGO（#146 擋上線）：精成科、群光為白底名字標；聯發科、旺矽、鴻準、華碩、鴻勁需人工比對官方來源（旺矽黃底黑「M」與聯發科過像）；聯詠、瑞昱、聯電、漢唐方塊內偏小。
  3. 資料：104 人才報告書原文重核；漢唐 2023、鴻海 2023、群光／精成科 2023 未核；主計總處分業人數序列、台積電與緯穎 2022 員工數；goodinfo／salary.tw／disp.cc 本環境連不到，需開放網站或 GitHub Actions 抓官方彙總表。
  4. 三方複審：art-director 只需看 ep3 p5、ep4 p4 與 LOGO 修改處；finance-content-editor、legal-compliance 待主控派。
  5. features.js 第 126 行（收費後個股卡投顧法疑慮）交主控，未動。
- 狀態：全部 draft、未排程、未發出。第四棒到此收尾，無進行中工作。
- Andy 12-09 補規定：「若前一棒有圖或是檔案，交棒後要附上」。接手棒須把前一棒的圖與檔案隨交棒一併傳給 Andy（SendUserFile）。本棒已補傳：總覽 HTML、四篇封面、article_review.md；全部 39 張圖在 social/tc/queue/20261209_talent_series/ep1～ep4 資料夾。
