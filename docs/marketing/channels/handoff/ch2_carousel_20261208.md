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
- Andy 12-09 再補規定：「只要是圖片，每一篇文要有唯一一組，放在聊天室讓我預覽」。之後凡產圖，一律依篇分組、頁序排好，用 SendUserFile 直接傳到聊天室，不只給路徑或總覽 HTML。本棒已補傳四篇全部圖（ep1 9、ep2 10、ep3 11、ep4 9，共 39 張）。

## 12-09 第四棒：Andy 新要求與未完成交接
Andy 12-09 原話：「科技人才變化這標題太小，疫情前那個太大，重點著重在近年科技變化；下方補充疫情前公司，不用特別說明台積電跟 IC 設計，但可以說明半導體不同游與系統廠之間的薪資、人才變化，疫情後再說明。很多篇文章資訊缺漏很多，要爬文當年分紅最高的公司，統計歸統計，平台上分享較為真實。有公司就要有 LOGO，詳細優化。」
- ✅ 已做（已推 main）：四篇封面「科技人才變化-N」標籤放大；ep1 封面改大字「近年科技變化，從疫情前說起」，「疫情前 2018～2019 貿易戰期」降為小字，下補「半導體上中下游與系統廠：薪資、人才怎麼變」。series_render.py 的 cover() 新增 era_line、sub 參數。重疊檢查 39 張全無。
- 研究：social/tc/queue/20261209_talent_series/platform_bonus_research.md。限制：PTT Tech_Job、Dcard、Glassdoor 個人分享原文查不到（只回傳 disp.cc 鏡像、新聞、104、比薪水整理），表內數字不是網友實領；2018 年查不到；廣達、緯創、台達電、雙鴻、鴻海、網通廠無數字；聯詠 1,120 萬等傳聞年度不明、信心低，不得上圖。
- ⚠️ 未完成，下一棒接手：
  1. ep1 內頁改寫：改以半導體上中下游與系統廠的薪資、人才變化為主軸，不特別對比台積電與 IC 設計；疫情後（ep2～ep4）再補說明。
  2. 把研究檔中可靠的公司公布數字（台積電、聯發科、瑞昱、日月光投控等，標年度與出處與信心度）加進各篇「資訊缺漏」處；傳聞類只放私訊文章並標「網友傳聞、未證實」。
  3. 平台實況要另派人用站內搜尋抓 PTT／Dcard 原文，再用公開資訊觀測站員工酬勞交叉驗證（本環境連不到，可走 GitHub Actions）。
  4. 每家出現的公司都要有 LOGO：先清點四篇與私訊文章出現的公司 vs site/articles/logos，缺的補官方來源並記 SOURCES.md；精成科、群光、聯發科／旺矽比對仍待人工。
  5. 「疫情前公司 1u0二劃」Andy 原字讀不出，暫解為「疫情前公司範圍說明」，建議主控向 Andy 確認。
- 狀態：全部 draft、未排程、未發出。

## 12-09 第五棒交接（給第六棒）
Andy 12-09 新結構原話：「第一篇應該就是中美貿易，封面就這主軸，疫情就一篇就好，再來是 GPT 問世，後來是 AI Agent 和 Text to Video 等等出現。中美貿易也需要說明當時發生的情況，為何台灣受惠且是最大、影響了哪些產業，並且需要有產業影響前後的數據圖表對比，例如半導體代工可能中美貿易前是中國有大部分占比，影響後都移動到台灣台積電身上等等。疫情那波也要說明當時時空背景發生的事情、為何台灣受惠，需要先有說明再進行分析，內文這部分幫我找專業的人進行安排，重點是封面需要鉤子式問法，快速抓目光，後續內容邏輯且重點，最後是讓人想繼續看。」
- 「疫情前公司 1u0二劃」：疑為「疫情前公司」說明之誤，已被新結構（第 1 篇＝中美貿易、疫情只一篇）涵蓋，不必再問。
- ✅ 已推 main（commit e002a546）：第 1 篇內頁改成各環節 2019→2025 變動；三篇補「公司公布分紅」頁（series_render.py 的 bonus_page）；dm_build.py 圖檔改用檔名後綴查找（頁序重排不再壞）；私訊文章傳聞標「未證實」；platform_bonus_research.md 第九節＝PTT Tech_Job 可直連，實查 167 篇（爬法：直連 ptt.cc 搜尋頁，Cookie over18=1），2017～2025 台積電、大立光、聯電、廣達、仁寶、鴻海數字與傳聞分級。Dcard 403、disp.cc 與公開資訊觀測站仍連不到。
- 研究底稿（三位專業研究員寫，路徑 social/tc/queue/20261209_talent_series/research/）：ep1_tradewar.md（半導體鏈分析，中美貿易背景與前後數據、6 個封面問句）、ep2_covid.md（財經內容編輯，疫情）、ep3_ep4_ai.md（AI 伺服器分析，GPT 問世、AI Agent 與文字生影片）。若檔案缺，代表該研究員未完成，先重派。
- LOGO：官方來源代找檔放 social/tc/queue/20261209_talent_series/logo_official/（含 SOURCES.md、查無清單）；尚未接進 series_render.py 的 logo()（它目前讀 logo_src → data/logos），第六棒接上並重跑。
- ⚠️ 未完成（全部）：新結構四篇重做（版面＋文案）。建議順序：1) 先請 tc-channel-lead 依底稿排四篇大綱（每篇＝鉤子封面問句→當時發生什麼事→為何台灣受惠→影響哪些環節→前後數據對比圖→人才薪資→懸念接下一篇）；2) 重寫 series_render.py 的 ep1～ep3、ep4 改成 AI Agent／文字生影片，沿用 hbars／columns／line_chart／bonus_page；3) 分紅頁併入對應期；4) 重跑重疊檢查、ai_review.md、dm_build.py；5) 三方複審（art-director、finance-content-editor、legal-compliance）；6) 依 Andy 規定每篇圖分組用 SendUserFile 傳聊天室。
- 規定仍有效：全部 draft、不排程、不改 status、不發出；封面小字、年份口徑照舊；總結是否保留，待新結構後再與 Andy 確認。
- 🔄 LOGO 結果（第五棒補記）：子代理人成功 0 家。公司官網 17 家全被環境網路政策擋（403），維基圖檔下載端 upload.wikimedia.org 限流 429。候選檔（維基共享資源，已確認存在、未下載）與查無清單見 logo_official/SOURCES.md：有候選＝聯發科、瑞昱、群光、大立光、祥碩、群聯、華邦電（CC BY-SA 須標示）、英業達、智易；查無＝聯詠、鴻準、精成科、漢唐、旺矽、鴻勁、瑞鼎、晶豪科（只能走官網）。解法請主控擇一：等限流後重試維基；經 update_environment 開官網網域（需使用者核可）；或請 Andy 提供檔。第 4 項因此 ⚠️ 未完成。

## 12-09 第五棒（接近 30 萬）狀態：v2 已出圖、改版規格已寫，等 Andy 決定
- 四篇 v2 草稿＝ep1_v2～ep4_v2（中美貿易 9、疫情 10、GPT 問世 10、AI Agent 與文字生影片 10＋B 版備用頁），製圖程式 series_v2_ep1～4.py，企劃 research/outline_v2.md，底稿 research/ep*.md；已推 main，全部 draft、不排程、不發出。
- Andy 看圖後指示（12-09）：系列標題「台灣科技業人才變化」要最大、下面才是補充；時間軸要水平或其他呈現；只有兩個數據的圖（如 ep1 第 3 頁 -12.4%／+20.2%）不該用長條圖；後面數據頁太擁擠、全部優化，先仔細規劃再設計，找專業 Agent；封面要更符合時事；四篇色系風格要一致。
- 改版規格：research/design_spec_v2.md（產品設計總監寫，已看 12 張）：版型系統、統一藍色漸深色票、封面方向 1 大數字海報／2 橫向時代軌道（推薦）／3 台灣島樞紐、逐篇改版對照（頁數 ep1 9→11、ep2 10→11、ep3 10→12、ep4 10→11）、函式清單（cover_v2、timeline_h、big_compare、before_after、stat_cards、pay_rows、conclusion_bar、era_rail）、驗收清單；建議先出 ep1 五張樣張給 Andy 看再套其他三篇。
- 等 Andy 決定三件事：①封面方向 1／2／3 或併用；②接受拆頁到 11～12 頁或守原頁數；③封面鉤子縮到 64（或 80）與色系改同一藍色漸深。另待：總結篇保留（放第 5 篇）與否、第 4 篇 AI Agent 補查或改名「推理模型與文字生影片」、封面實景照有無。
- 仍未完成：改版出圖、LOGO（官網被擋、維基限流，候選與查無清單見 logo_official/SOURCES.md）、三方複審、發文前回原文核對（財政部新聞稿、台積電法說、輝達 2023-05-24 新聞稿、104 報告）。
- Andy 規定：做完他說 OK 才交棒；到上限先回報問他。本棒已到線，已回報待他回覆。

## 12-09 晚 第五棒狀態（v3 四篇完稿草稿，等 Andy 審）
- 系列名改「近年台灣科技發展」；封面定稿候選＝research/cover_v15/（階段圖塊方案 A，Andy 選定）；版型史 v4→v15 見 research/cover_v*.py 與 cover_v13_plan.md、cover_v12_plan.md。
- 內頁 v3：共用元件 research/inner_v3_kit.py（說明 inner_v3_kit_README.md）＋各篇 research/inner_v3_ep1～4.py；成品 ep1_v3（11 頁）、ep2_v3（11 頁）、ep3_v3（11 頁）、ep4_v3（10 頁＋10_summary_B_backup.jpg），各附 post.md（draft、2099 排程、留言關鍵字「科技發展」）、ai_review.md、overlap_report.json、contact_sheet.jpg；全部 audit 通過；圖已全部傳 Andy 預覽。
- 查核底稿：research/why_tradewar.md（中美貿易起因）、check_53146.md（53,146 口徑）。
- 待 Andy 決定：留言關鍵字「科技發展」或「人才變化」；總結篇保留與否（ep4 最後頁 A／B）；LOGO 缺（中興、華為、中芯、DeepSeek、輝達高解析）；第 2 篇「8 吋代工」用字；第 3 篇緯穎員工數是否保留。
- 未完成：art-director／finance-content-editor／legal-compliance 三方複審；發文前回原文核對（財政部、台積電法說、輝達 2023-05-24、104 報告、聯電稼動率）；dm_build.py 私訊文章尚未改成 v3 內容。全部 draft、不排程、不發出。

## 12-09 深夜 第五棒收尾（Andy：「先做到這裏即可」）
- ✅ EP1 已排程：social/tc/queue/20261210_tradewar_ep1，status approved，2026-12-10T12:00+08:00（四），ig＋threads，7 張圖（來源 20261209_talent_series/ep1_v11，製圖 research/inner_v11_ep1.py；封面 research/cover_v20/ep1_B_semi.jpg＝Andy 定 B 案）。單純發文：只有圖＋貼文說明主文，無 hashtag、無第 1 則留言、無留言關鍵字（lessons #156）。
- 定稿元素（不得默改，lessons #155）：系列名「近年台灣科技發展」、封面 v20 B 案（半導體人才需求 +44.4%／科技業薪資成長 +32%）、四階段圖塊方案 A（2023 AI 爆發）、EP 章右上、啞鈴圖依 2019→2020 漲幅排序、LOGO 無框。
- 未做：EP2（疫情）、EP3（AI 爆發）、EP4（AI Agent）尚未照 EP1 新方式（啞鈴圖前十名＋具體原因句、單純發文）重做；舊 v3 草稿在 ep2_v3～ep4_v3。EP1 2021 暴漲（疫情期）留給 EP2。原因查證底稿：research/reasons2020_*.md、reasons_*.md、ep1_v10_factcheck.md、ep1_v5_data.md。
- 其他：tc_post.py --check 已改為遇壞檔頭跳過；20261210_crossover/post.md（第六棒草稿）缺檔頭待補。

## 12-11 EP2 疫情篇輪播室（session_018gakVSokAfEPpzv456mwNH）進度
- 草稿：social/tc/queue/20261211_covid_ep2/（8 張，draft、2099 防誤發）；製圖 research/inner_ep2_covid.py（由 inner_v11_ep1 改 2020→2021）、封面 research/cover_ep2_covid.py（單一大數字 6,741 億美元，Andy 指定）。
- Andy 12-11 退件待改：①原因框每家一行、凡「缺貨」要寫為何缺貨、要寫跟疫情的關係；②IC 設計只留前 8 名（2020→2021 漲幅：晶豪科、矽創、瑞昱、聯發科、聯詠、天鈺、新唐、義隆電子），天鈺、聯詠、瑞鼎三家特別標「面板缺貨」；查瑞鼎分紅（3592 2022 上市，觀測站只有 2022 起，2022 非主管中位數 371.9 萬）；③代工只留台積電、聯電、漢磊（Andy 原字「和累」暫解為漢磊）、世界先進＋一家疫情受惠廠；④設備、系統廠只挑疫情最受惠的幾家。
- 研究員已派（finance-content-editor）查原因句與瑞鼎；結果回來後改 WHY 與各頁名單、重出、傳圖、推 main。
- 未做：art-director 審（ai_review.md）、tc_post --check、首則留言出處全文。Andy 說 OK 才改 approved，時段避開 17:00 科林。
- 12-11 二改已推：P3 徵才頁改「頭條框（104 缺口六年半新高、一人可挑近四份工作、台積電徵才不限理工）＋四張數字卡（台積電附 LOGO）」；退件第一輪（原因一行、IC 前八、代工五家、設備五家、系統四家、瑞鼎原因框）已完成。
- 待辦：Andy 會補「他的看法」放最後一頁（P8，現在是懸念頁，需加一區或新增一頁）；之後 art-director 審、tc_post --check、首則留言整理、Andy OK 才改 approved 排程（避開 17:00）。
- 12-11 三改已推：P3 三張數字卡右上補向量圖示（人才缺口＝人頭＋驚嘆號、科學園區＝廠房、薪資＝上升長條），函式 draw_icon。
- 12-11 四改已推：P3 圖示改放左上，與台積電 LOGO 同位置（借 stat_cards logo 槽，code 前綴 icon:）。
- ⚠️ 12-11 Andy 最新退件（本室已到 30 萬上限，交下一棒）：①第 2 頁「訂單為何湧向台灣」不夠吸引人，要更生動（可加 LOGO／圖示、筆電網通晶片示意、出口創高感）；②IC 設計頁要補瑞鼎進圖（瑞鼎 2022 上市，觀測站無 2020～2021 值：可畫 2022 單點並註「2022 上市」，參考 inner_v8_ep1 力積電單點寫法）；③系統廠補成前五名（現為微星、宏碁、華碩、廣達，第五家從緯穎、鴻海選，緯穎 2021 營收僅 +3% 要寫實）。另待 Andy 補「他的看法」放最後一頁。
- 12-11 第二棒（session_018gakVQyTFgRzsUg9coh9c3 本室）：退件三項已改——P2 加封城／筆電／網通／晶片圖示＋2019～2021 出口長條（2021 橘）；P4 補瑞鼎（空心點＝2022 值 371.9、薪資欄「2022 上市」，標題「IC 設計前八名＋瑞鼎」）；P7 補鴻海成五家。ig.txt／threads.txt 已補【主文】【第 1 則留言】，tc_post --check 通過。仍待：Andy「他的看法」放最後一頁、Andy OK 才改 approved（避開 17:00 科林）。
- 12-11 第二棒續：P2 經 Andy 四輪退件已定為「完整世界點陣地圖（紅＝疫情最嚴重五國）＋四箭頭指向台灣島形」＋「2018～2021 出口曲線（XY 軸、2021 橘點）」；完整 8 張已傳。仍待 Andy 看法（放最後一頁）與 OK 才改 approved（避開 17:00 科林）。本室約 26 萬，下一棒讀本段即可接續。
- 12-11 12:05 第二棒交棒（約 29 萬）：EP2 已 approved 12:00；12:01 兩輪 tc_post 手動觸發（48710155651 執行中、48710170212 排隊），卡在 actions/checkout（repo .git 約 14G、全量取檔）。下一棒：①確認發出，回報 Andy IG／Threads 連結（post.md urls_ig／urls_threads）；沒發就查 run 紀錄處理到發出。②Andy 問「為何這麼慢」的避免機制：tc_post.yml checkout 改 sparse-checkout（只取 scripts/、social/tc/ 等發文需要的路徑）＋fetch-depth 1，先用 dry_run 驗證再上；並在 lessons 記一條。③Andy 看法若補來，放 EP3 或另發。
- 12-11 12:20 第三棒：✅ EP2 已發出 12:05（IG https://www.instagram.com/p/Dgy1RDuldE8/ 、Threads https://www.threads.com/@tech_01010909/post/Dgy1VpZFeYb 、第 1 則留言 https://www.threads.com/@tech_01010909/post/Dgy1X7nFQBY ）。避免機制已推 main 9fe57ae2：tc_post.yml 改 sparse-checkout＋blob:none＋fetch-depth 1（新增 scripts/tc_sparse_paths.py、tc_post.has_file），checkout 239 秒→4 秒（試跑 run 48712073920 全程 7 秒）；lessons 已記。待辦：下一次真正發文看回寫與 checkout 秒數；其他只讀 social/ 的發文工作流（channel_post.yml 等）照同法改。Andy 看法仍未補。
- 12-11 12:2x Andy 新交辦（第二棒已超 30 萬，未開工，交第三棒）：「接續按照那樣的規則思路 製作後面一篇輪播」＝EP3（2022 下半年訂單轉冷→同年 11 月 GPT 上線，期間 2022→2023）。做法照 EP2：複製 research/inner_ep2_covid.py→inner_ep3_ai.py（Y1,Y2=2022,2023、EP=3、TITLE/WHY/PICK 換 EP3）、封面 cover_ep2_covid.py→cover_ep3_ai.py；背景資料 research/ep3_ep4_ai.md；草稿 social/tc/queue/<日期>_ai_ep3/（draft、2099）。必守 EP2 退件累積規則（lessons.md 12-11 各條）：第 2 頁要生動（完整世界地圖用 unwrap()、台灣島形不被蓋、曲線圖要 XY 軸且最新點換色、用「疫情最嚴重」這類 Andy 指定字眼）、原因框每家一行寫清因果、IC 前八名＋特殊標記、各環節五家、上市年不足畫空心單點＋圖例、主題標籤＝產業詞＋每家公司（IG 30 上限，Threads 留言 ≤500 字，改完先 --check）、說「貼文」＝依頁序傳全部圖＋文案。另待辦：tc_post.yml 改 sparse-checkout 縮短發文等待（Andy 問「為何這麼慢」）。
- 12-11 EP3 輪播室（session_018gakVSuuzr7H1xUoGza1H8 的子室）：草稿 social/tc/queue/20261212_ai_ep3/（9 張，draft、2099）；製圖 research/inner_ep3_ai.py＋cover_ep3_ai.py，資料 ep3_why.json／ep3_p3.json／ep3_nvidia.json／ep3_andy_view.json，查證 ep3_reasons.md；文案 _main.txt＋_news.txt → _build.py。--check 通過。待辦：世界先進、京鼎原因句（研究員補查中）、台達電已查（+4.4%）待放進 ep3_why.json、art-director 審（ai_review.md）、傳圖給 Andy、向 Andy 要第 9 頁「Andy 的看法」，OK 才 approved（避開 17:00／18:00）。
- 12-11 EP3 依 Andy 退件改版完成（未發文、status 仍 draft／2099）：期間改 2023→2024；9 張＝1 封面「AI 新世代，誰在搶人？」（緯穎非主管員工 +45%）→2 AI 為何爆發流程（OpenAI→輝達 GPU→台積電代工＋CoWoS→台廠組 AI 伺服器→美國雲端，向量圖示＋LOGO）→3 地圖＋輝達曲線延到 24Q4→4 誰在搶人（數字卡＋四環節收錄公司）→5～8 四環節（補信驊、群聯、力成、技嘉、鴻海）→9 懸念；看法頁已刪；查證 research/ep3_reasons_2024.md；美編審 ai_review.md（負責人照 art-director 清單代審，必修 1 項已改）；tc_post --check ✓。待辦：傳圖＋文案給 Andy，OK 才改 approved（避開 17:00／18:00）。
- 12-11 EP3 二次退件（Andy「不該只有單間公司要整體」）已改：封面＝23 家合計非主管平均年薪 +15%（科技業 +11%）；第 4 頁數字卡改合計＋「例：緯穎」；第 5～8 頁副標加 N 家合計；主文先整體後例子；lessons 已記；art-director 審過、重疊 0、tc_post --check ✓。仍 draft／2099，Andy OK 才排程（避開 17:00／18:00）。
- 12-11 Andy 再退件「拿掉」創意、智原、M31：IC 改前五名（信驊、瑞昱、祥碩、群聯、聯發科），全篇合計改 20 家（平均年薪 192.7→222.6 萬元 +16%、人數 +2.6%），封面／第 4 頁／主文／標籤同步；重疊 0、--check ✓。仍 draft。
- 12-11 Andy「排名只留受惠的」：再拿掉聯電，代工封測改四家；合計改 19 家（193.2→225.2 萬元 +17%、人數 +3.0%）。緯穎保留（營收 +49% 為 AI 受惠，薪資 −15% 照實）。
- 12-11 EP4 輪播室（②主控 session_018gakVSuuzr7H1xUoGza1H8 的子室，系列最終篇）：草稿 social/tc/queue/20261213_agent_ep4/（9 張，draft、2099）；製圖 research/inner_ep4_agent.py＋cover_ep4_agent.py，資料 ep4_why.json／ep4_p4.json／ep4_nvidia.json，查證 ep4_reasons_2025.md。期間 2024→2025；四環節＝晶片封測 5／散熱電源 5／高速傳輸（PCB、光通訊）5／伺服器組裝 4（緯穎 2025 母公司人數 4,210→1,296 口徑變，不列）；19 家合計平均年薪 255→296 萬元 +16%、人數 +10%（科技業 836 家 +10%、+2%）；第 9 頁＝系列完結頁。重疊 0、最小字 30、tc_post --check ✓。待辦：art-director 審（ai_review.md）、傳圖給 Andy，Andy OK 才改 approved 排中午（避開 17:00／18:00）。
- 12-11 EP4 Andy 追加「一頁說明 AI 受惠公司近年分紅、年薪成長」：已加第 9 頁（共 10 張），2023→2025 分紅總額＋非主管平均年薪雙橫條；廣達、緯創分紅查無公開金額（待 MOPS 年報補），照實標示。仍 draft，Andy OK 才排程。
- 12-11 EP4 Andy「分紅還需要備註大約幾個月」：第 9 頁每家名稱下加分紅約當月數（2025 分紅÷非主管人數÷平均月薪，本站估算）：台積電約 8、技嘉約 4、緯穎約 4（2024，2025 口徑變）、鴻海月數不估（分紅涵蓋人數大於申報人數，算出 12.4 不合理）。仍 draft。
- 12-11 Andy 給 6 家分紅月數公式與估算（每人分紅＝員工酬勞÷申報人數；月數＝÷（非主管平均年薪÷12））：第 9 頁已套用（台積電 8、技嘉 4、緯穎 4＊、鴻海不估、廣達論壇估 3～5、緯創 2～4）。⚠️ 待核：緯穎 2025 員工酬勞 Andy 寫 11.9 億、議事錄原文 35 億，圖上分紅條仍用 35 億。仍 draft。
- 12-11 Andy「緯穎呢?」：第 8 頁放回緯穎（名稱標＊、原因框註人數範圍改變、營收 +164%），4 家合計不含緯穎。⚠️ 本室約 29 萬已到上限，下一棒接手。
- 12-11 EP4 第二棒（session_018gakVQovGwgaKgHhMm9Qfv）：緯穎員工酬勞已核——以議事錄為準 2023／2024／2025 年度＝8／16／35 億元，11.9 億無公告依據（≈92 萬×1,296 反推）；酬勞含子公司員工、母公司人數口徑變，第 9 頁緯穎改「月數不估」，口徑註改「分紅＝公司公告員工酬勞」「緯穎、鴻海分紅含子公司」；第 8 頁緯穎原因句改「台南廠分割、人數不可比；營收增 164%」；標籤補 #緯穎。全稿重疊 0、tc_post --check ✓，仍 draft／2099。待：Andy 退件逐項改、Andy OK 由主控排程。
- 12-11 EP4 第二棒：第 9 頁照 Andy 樣稿改版（每人分紅＝非主管平均年薪−N×14，N 由樣稿反推：台積電 8.0／緯創 6.8／廣達 6.5／技嘉、鴻海 5.6 萬；緯穎＝議事錄酬勞÷申報人數 2023→2024，8 億÷2,895、16 億÷4,210；每家加比例行；排序技嘉、廣達、台積電、緯創、緯穎、鴻海）。鴻海成長照資料 +14%（樣稿寫 +15% 為四捨五入差）。留言末句改每人分紅。重疊 0、--check ✓，仍 draft。
- 12-11 15:5x Andy 在 EP4 室直接下令「排 12-13 中午」：已改 approved、2026-12-13T12:00（週日），本室執行。
