# IC-1 念稿：一顆晶片從想法到大量生產，要過哪幾關？（IC 上游系列第 1 集・流程總覽）
由 CEO 用 API 配音，Andy 不用錄。念稿是唯一真實來源，旁白＝字幕。

- 系列：IC 上游系列第 1 集＝總覽（lessons #103）。**獨立開場，不接上一集**（#104）：全片與文案不得出現「前一集／上集／上一集」。系列第一支，片尾依 #103② 帶出第一支細項「規格書」，但不用 #122② 禁用字（下一集／下一支／下一步／接著看）。
- 一句話主旨：不管哪一類晶片，大致都走同一條路：規格→藍圖→檢查→排電路→驗收→交件做光罩→點亮改版→大量生產，共八關。
- 區隔：IC 設計（11/23）講晶片內部電晶體與金屬層；上游總覽（1/17）講公司分哪幾類。本集只講「各關順序與每關做什麼」，不重講晶片內部結構、不重講公司分類（創意、世芯、力旺只一句帶到對應關卡）。
- 字數：322 字（不含標點，AI 算一字）；語速新規（Andy 12-05「後續的語速可以快點」）含停頓 4.20–4.45 字／秒，估 **約 72～77 秒**；不准用 atempo 放慢。
- 配音：金手指（#96），整篇 1 次請求、一支只抽 1 次（#132）。英文縮寫只念「AI」。
- 風險字（#106、#123）：全稿**不用「量產」改「大量生產」、無「種」、無「矽」**；人耳必聽：晶片、晶圓廠（圓）、規格書（規）、驗圖、營造廠、光罩（罩四聲）、底片、創意電子、世芯（世四聲）、力旺（旺四聲）、授權（授四聲）、改版、出貨。
- 外商念名（#123⑤）：本集畫面不出現任何外商公司名或 LOGO。
- 比喻（#97 三段）：
  - 蓋房子：①比喻物＝蓋房子 ②像的地方＝先談需求、畫圖、驗圖，沒問題才交給營造廠動工 ③回本體＝晶片前面幾關都在電腦裡做完，才交給晶圓廠。
  - 印刷底片：①比喻物＝印刷底片 ②像的地方＝底片錯了，印出來就全錯 ③回本體＝晶片做出來才發現錯，常常得改光罩再跑一輪，花時間也花錢（所以前面要檢查很細）。
- 不可主張（清單第四節＋本集查證）：不寫可測試設計在哪一關；不寫各關花幾個月；不寫光罩費金額；不寫「一定全部重做光罩」（念稿用「改光罩」）；不寫首版成功率數字；不點名設計服務的客戶；不寫「雲端大廠」。

| 幕 | 旁白（念稿＝字幕） | 畫面標籤（不念） | 出處 |
|---|---|---|---|
| 1 鉤子 | 一顆晶片，從一個想法到大量生產，要過哪幾關？手機、AI 伺服器、螢幕裡的晶片，大致都走同一條路。 | 封面問句：一顆晶片，要過哪幾關？｜三顆晶片（手機、伺服器、螢幕）走上同一條路 | 常見流程＝SemiAnalysis〈The EDA primer: from RTL to silicon〉https://newsletter.semianalysis.com/p/the-eda-primer-from-rtl-to-silicon；維基百科〈積體電路設計〉https://en.wikipedia.org/wiki/Integrated_circuit_design |
| 2 蓋房子 | 這條路很像蓋房子：先談需求、畫圖、驗圖，沒問題才交給營造廠動工。晶片也是，前面幾關都在電腦裡做完，才交給晶圓廠。 | 蓋房子＝晶片設計｜營造廠＝晶圓廠 | 同上；比喻＝我們的比喻 |
| 3 設計三關 | 先想清楚要做什麼，寫成規格書；再畫藍圖，用專門的語言寫出電路；接著反覆檢查，模擬有沒有畫錯。 | ① 規格書 ② 畫藍圖（RTL） ③ 反覆檢查（驗證） | SemiAnalysis 同上；DZone〈How does the ASIC design flow cycle work〉https://dzone.com/articles/how-does-the-asic-design-flow-cycle-works |
| 4 排電路＋驗收 | 確定沒錯，再把藍圖變成真正的電路圖，擺好元件、拉好線，最後總驗收，全過才交件。 | ④ 排電路（擺放、繞線） ⑤ 總驗收（簽核） | 同上 |
| 5 光罩 | 交件後，工廠先做光罩，像印刷的底片：底片錯了，印出來就全錯。晶片做出來才發現錯，常常得改光罩再跑一輪，花時間也花錢。 | ⑥ 交件・做光罩（投片）｜光罩＝底片 | AllAboutCircuits〈First-pass silicon success at advanced nodes〉https://www.allaboutcircuits.com/industry-articles/first-pass-silicon-success-at-advanced-nodes-how-to-de-risk-tapeout/；SemiAnalysis〈The dark side of the semiconductor〉https://www.semianalysis.com/p/the-dark-side-of-the-semiconductor；比喻＝我們的比喻 |
| 6 點亮改版 | 第一批晶片回來，設計公司還要自己通電、找問題，有問題就改版，過關才大量生產。 | ⑦ 點亮・改版 ⑧ 大量生產 | 維基百科同上；AllAboutCircuits 同上 |
| 7 台灣公司 | 有些關卡可以外包：創意電子、世芯幫客戶從電路佈局一路做到出貨；力旺授權現成的記憶體電路區塊，不必每塊自己寫。 | 創意電子、世芯 LOGO 同卡（設計服務，④～⑧）｜力旺 LOGO（矽智財，②） | 創意電子官網 https://www.guc-asic.com/zh-tw/、世芯官網 https://www.alchip.com/en/；台積電 OIP：創意 https://www.tsmc.com/dedicatedFoundry/oip/value_chain_aggregator_guc、世芯 https://www.tsmc.com/english/dedicatedFoundry/oip/value-chain-alliance/alchip；數位時代 https://www.bnext.com.tw/article/77247/ai-ip-guc；力旺＝鉅亨網公司簡介 https://www.cnyes.com/twstock/intro.aspx?code=3529、iThome https://www.ithome.com.tw/pr/165194 |
| 8 收尾 | 這八關，系列會一集拆一關，先從規格書開始。留言「晶片流程」，我把完整解說傳給你。 | 八關總覽條（①～⑧），① 規格書亮起｜留言「晶片流程」 | — |

不寫的：晶片內部電晶體與金屬層（11/23 已講）；設計公司分類（1/17 已講）；設計軟體外商名（本集不碰軟體）；光罩費估計；首版成功率；客戶名；股票代號；比比；#122② 禁用字全數不用。
