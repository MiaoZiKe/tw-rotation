# IC 上游第 2 集 念稿：想清楚要做什麼：晶片的規格書
由 CEO 用 API 配音，Andy 不用錄。

- 系列：IC 上游系列（通用流程主線）第 2 集。第 1 集（流程總覽）另室製作，**本集不重講總覽**，也不說「前一集／上集」；開場用獨立問句鉤子（#104 精神）。片尾只說「才輪到畫藍圖」，不出現「下一集／下一步／接著看」等禁用字（#122）。
- 一句話主旨：設計晶片的第一步是寫規格書；規格寫的是取捨，寫錯後面的工作可能都白做。
- 區隔：IC 設計（11/23）只說「先定規格」三個字；上游總覽沒講。本集全新。不講架構、寫電路、驗證（第 3、4 集範圍）。
- 字數：268 字（不含標點）；換幕 0.95 秒 ×7；段內 4.8 字／秒時片長約 62.5 秒、含停頓 **4.29 字／秒**（12-05 新規 4.20～4.45；段內須落在 4.70～5.05）。**不准用 atempo 放慢**。
- 配音：金手指（#96）；整篇 1 次請求。全稿沒有英文縮寫要念；PPA 只放畫面標籤、不念（#92）。
- 外商念名（#123⑤）：全片不提任何公司，畫面也不放公司 LOGO。
- 全稿無「種」「重」「義隆」「聯詠」「量產」。
- 比喻（#97 三段，Andy 清單原比喻「辦桌」）：
  - ①比喻物＝辦桌前先跟廚師講好幾桌、預算、誰不吃辣 ②像的地方＝廚師照這張單子決定買什麼菜、備多少；單子是後面所有工作的依據 ③回本體＝晶片的規格書寫明做哪些事、多快、耗多少電、多少成本，後面每一關照它做。
  - 取捨延伸：①預算固定 ②想多上幾道菜，料就得換便宜的（兩項互相拉扯）③晶片想更快要塞更多電路，面積變大也更耗電（Synopsys PPA 說明）。
- 「這些條件通常不是工程師自己想的」：依 Pragmatic Institute（產品管理先寫下客戶與市場的問題）；不點名職稱（研調建議）。
- 風險詞（配音後人耳必聽）：規格（格二聲）、晶片（晶一聲）、辦桌、廚師、預算、不吃辣、備多少（備四聲）、拉扯、便宜（便二聲 pián）、塞（sāi）、耗電、取捨、光罩（罩四聲）、往往、吵清楚、藍圖。

| 幕 | 旁白（念稿＝字幕） | 畫面標籤（不念） | 出處 |
|---|---|---|---|
| 1 鉤子 | 設計一顆晶片，第一步不是畫電路，是先寫一份文件：規格書。 | 封面問句：設計晶片，第一步做什麼？ | Synopsys〈What is ASIC Design?〉https://www.synopsys.com/glossary/what-is-asic-design.html ；AnySilicon〈ASIC Design Flow〉https://anysilicon.com/asic-design-flow-ultimate-guide/ |
| 2 寫什麼 | 規格書寫明這顆晶片要做哪些事、算多快、耗多少電、一顆成本多少。 | 規格書四欄：功能／速度／耗電／成本 | Synopsys 繁中〈什麼是客製化 IC〉https://www.synopsys.com/zh-tw/glossary/what-is-custom-ic.html （設計最前面的架構／規格階段，要先回答要做哪些功能、速度與功耗、目標成本；該頁未稱「規格書」）；AnySilicon 同上 |
| 3 辦桌 | 像辦桌前，先跟廚師講好幾桌、預算多少、誰不吃辣；廚師照這張單子，決定買什麼菜、備多少。晶片也一樣，後面每一關，都照著規格書去做。 | 辦桌單＝規格書（我們的比喻） | 比喻＝我們的比喻（Andy 選題清單） |
| 4 取捨 | 麻煩的是，這幾項會互相拉扯。預算固定，想多上幾道菜，料就得換便宜的；晶片想算得更快，通常要塞更多電路，面積變大，也更耗電。所以寫規格，其實是在取捨。 | 速度↑ → 面積↑、耗電↑｜PPA（效能、功耗、面積）取捨 | Synopsys 繁中〈什麼是 PPA〉https://www.synopsys.com/zh-tw/glossary/what-is-power-performance-area-ppa.html （主）；Synopsys〈What is PPA〉https://www.synopsys.com/glossary/what-is-power-performance-area-ppa.html ；Cadence 部落格（次要）〈HLS PPA〉https://community.cadence.com/cadence_blogs_8/b/di/posts/hls-ppa-is-it-all-you-need-to-know |
| 5 從哪來 | 這些條件通常不是工程師自己想的，多半是從客戶和市場的需求來。 | 客戶需求、市場需求 → 規格書 | Pragmatic Institute〈Writing the Market Requirements Document〉https://pragmaticinstitute.com/resources/articles/writing-the-market-requirements-document （只支持「產品管理先寫下客戶與市場的問題」；「轉成晶片規格」不掛這篇） |
| 6 寫錯的代價 | 規格寫錯，後面的工作可能都白做；要是晶片做出來才發現，光罩往往得再做一次，時間和錢都再花一遍。 | 越晚發現越貴（示意） | All About Circuits〈First-pass silicon success…〉https://www.allaboutcircuits.com/industry-articles/first-pass-silicon-success-at-advanced-nodes-how-to-de-risk-tapeout/ ；AnySilicon 同上（規格、架構階段的錯誤到投片後才修很貴） |
| 7 收尾 | 所以這份文件要先吵清楚，才輪到畫藍圖。 | 規格書蓋章 → 交到繪圖桌 | 流程順序同幕 1 出處 |
| 8 留言 | 留言「規格書」，我把完整解說傳給你。 | 留言「規格書」 | — |

2026-12-06 註（法遵複審）：幕 6 旁白欄＝成片實念（含「光罩往往得再做一次」）；貼文與文章用「可能得回頭改光罩再做一輪，時間和錢都得再投入」（影片旁白口氣較文字強，已知差異，音軌不重配）；已核准音軌（ai-mp4 f64da27）依 lessons #134 不重配，音軌仍念原句。出處依②主控 12-06 核實判定更新（QRA 刪除、Cadence 降次要）。

不寫的：任何「規格錯誤占晶片重做幾成」的數字（只有摘要、查不到百分比）；「頻率越高越耗電」（常識補充、無出處原句）；架構師等職稱；任何公司名、LOGO、市占、股票代號；比比；#122 禁用字清單全數不用。
信心：幕 1、4 高（兩源）；幕 2、5、6 中（兩源但僅搜尋摘要）；全部為搜尋摘要，發文前人工點開原頁再核（研調時 synopsys.com、siemens.com 本環境打不開）。
