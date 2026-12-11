# T-3 研究檔：電源管理晶片（查證日 2026-12-11）

## 查證限制（先講清楚）
- 本次工作環境的網路只開放少數網域：TI、Wikipedia、ARM、TSMC、richtek.com 等的網頁都無法直接開啟（連線被擋）。
- 因此下列來源的內容，是依搜尋結果摘錄與可開啟的頁面（科技新報）確認；原廠 PDF 的頁碼、發布日期多數未能取得，標「日期未取得」。
- 網路開放後，建議再用原廠頁面複核第 2、5 條的數字與措辭（不影響本次結論方向）。

## 結論總表
| # | 主張 | 結論 | 信心度 |
|---|---|---|---|
| 1 | 電池一種電壓，由 PMIC 轉成各零件要的不同電壓 | 成立 | 高 |
| 2 | 開關一秒切換上百萬次 | 成立（常見 1～3 MHz） | 高 |
| 3 | buck 架構與兩相電流路徑 | 成立 | 高 |
| 4 | 看誰在忙、把用不到的區塊關掉 | 需改字（輕微） | 中高 |
| 5 | 類比／混合訊號、不太需要最先進製程、靠設計經驗 | 大致成立；「反而靠設計經驗」缺直接出處，建議軟化 | 中 |
| 6 | 立錡做電源管理晶片（現屬聯發科） | 成立 | 高 |
| 7 | 開關損耗發熱，熱經封裝底部→電路板→外殼 | 成立（一般原理；手機外殼段屬合理推論） | 中 |
| 8 | 高樓下層水壓大，用減壓閥降壓 | 成立 | 高 |

## 逐條查證

### 1. 電池一種電壓，PMIC 轉換分配
- 內容：PMIC 把電池電壓轉成多路穩壓電壓；以降壓轉換器供 I/O、記憶體、處理器核心，小負載用線性穩壓器；核心電壓可動態調整。
- 來源 A：Analog Devices，「MAX8588 High-Efficiency, Low-IQ PMIC with Dynamic Core for PDAs and Smartphones」產品頁，日期未取得。https://analog.com/en/products/max8588.html 。講了：DC-DC 供 I/O、記憶體與 CPU 核心，LDO 供 SRAM、PLL、SIM，核心電壓序列式可調。
- 來源 B：Analog Devices，「MAX77714」產品頁（系統 PMIC，13 組穩壓器，供 SoC 應用處理器），日期未取得。https://www.analog.com/en/products/max77714.html 。
- 補充：Altium，「8 Standout PMICs Every Engineer Should Know」，日期未取得，https://resources.altium.com/p/pmics-portable-electronics ，講 PMIC 同時管理多路電源軌。
- 註：「只給一種電壓」是科普簡化（鋰電池電壓隨電量變動，但對外是單一電池電壓）。不須改。「螢幕、相機」各自要電壓，上述來源未逐一點名，但屬多路電源軌的一般情況（信心稍低，不影響結論）。

### 2. 「一秒切換上百萬次」
- 結論：成立。手機與處理器供電用的降壓轉換器，常見切換頻率約 1～3 MHz（每秒 100 萬～300 萬次）；也有數百 kHz（大功率、重載追求效率）與更高頻（整合式晶片內電感）。輕載時為省電會降頻（PFM），所以是「常見範圍」而非恆定。
- 來源 A：Analog Devices，LTC3307A 產品頁：1 MHz 至 3 MHz 降壓；ADP5034 產品頁：雙路 3 MHz 降壓＋LDO，對象為處理器、ASIC。https://www.analog.com/en/products/ltc3307a.html 、https://www.analog.com/ADP5034 。
- 來源 B：Texas Instruments，TPS650241-Q1 產品頁：給處理器核心的降壓，切換 2.25 MHz，含動態電壓管理。https://www.ti.com/product/TPS650241-Q1 。
- 來源 C：Renesas，DA9068 資料手冊：多核心應用處理器用 PMIC，DC-DC 2 MHz 或 3 MHz。https://www.renesas.com/en/document/dst/da9068-datasheet 。
- 來源 D：立錡 RT8092 資料（經 LCSC 經銷頁）：3 MHz、4 A 同步降壓，支援 DVS。https://www.lcsc.com/product-detail/C2992301.html （經銷商頁，官方資料手冊未取得）。
- 來源 E：Texas Instruments，SSZTAT6 設計提示：頻率越高電感越小、切換損耗越大；例：400 kHz 與 2 MHz 比較。https://ti.com/lit/SSZTAT6 。
- 學術：University of Toronto，IEEE Transactions on Power Electronics 論文，可攜式 DC-DC 控制器可達 12.3 MHz。https://www.ele.utoronto.ca/power_management/jp8.pdf 。
- 念稿「上百萬次」＝每秒百萬次以上，與 1～3 MHz 相符；念稿不寫數字，無問題。

### 3. buck 架構與兩相電流
- 結論：成立。上開關導通：電流由輸入（電池）經上開關、電感、輸出電容與負載，回接地，電感儲能、電流上升。上開關關閉：電感電壓反向，電流方向不變，改由下開關（同步整流，取代二極體）導通續流，電流線性下降；兩開關交替之間留死區時間以防直通。電感與輸出電容把方波平均成平穩的直流輸出。
- 來源 A：Texas Instruments，《Buck Converter Design Basics》（文件編號 SLUP432；2026 年 TI 電源設計研討會 SEM2600 第 5 講，作者 Pradeep Shenoy、Timothy Hegarty；2026-12-11 網路搜尋兩次核實標題與年份），降壓轉換器入門：同步降壓的下管是可控 MOSFET，不同於用二極體的非同步降壓。https://www.ti.com/lit/pdf/slup432 ，日期未取得。
- 來源 B：Microchip，「Synchronous Buck Converter Overview」（MCP16311 設計說明）：兩階段電流路徑、續流、死區時間。https://developerhelp.microchip.com/xwiki/bin/view/applications/power/switching-regulators-/design-analyzer/synchronous-buck-converter-overview/ ，日期未取得。
- 來源 C：Texas Instruments，SLUAAA5（2021 年 6 月）降壓效率說明：同步降壓之損耗構成。https://ti.com/lit/pdf/sluaaa5 。
- 註：電感電流在「連續導通模式」下方向不變；輕載可能進入不連續模式（電流降到零）。念稿畫面以連續模式表示即可，不需改。

### 4. 「看誰在忙、把用不到的區塊關掉」——需改字
- 事實：
  1. 「關掉區塊」有兩層。晶片內的 power gating 由處理器晶粒內部的電源開關（header／footer 開關）完成，使該區塊與電源軌斷開、減少漏電。PMIC 能做的是：關閉整條電源軌（rail），並按處理器要求調整輸出電壓（DVS／DVFS）。
  2. 「誰在忙、誰在休息」是處理器（含其電源管理單元）判斷，經 I2C／SPMI／GPIO 等介面通知 PMIC；PMIC 本身不會「看」。
- 來源 A：Analog Devices，MAX8588 產品頁：核心電壓經序列介面可程式、用於動態電壓管理（DVS）。https://analog.com/en/products/max8588.html 。
- 來源 B：美國專利文件 US 12034373「Electronic devices and methods of controlling power in electronic devices」及 US 12474756「Electronic devices including power management circuit」（USPTO 公開全文）：每個 power domain 接專用電壓軌，SoC 經 GPIO 向 PMIC 請求變更。https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/12034373 。
- 來源 C：ASP-DAC 2006 學術論文（UC Irvine 網站 p565_6A-2）等：power gating 以 header（PMOS）／footer（NMOS）開關切斷區塊供電以減少漏電。https://www.cecs.uci.edu/~papers/aspdac06/pdf/p565_6A-2.pdf （標題未能確認，信心稍低）。
- 來源 D：芬蘭坦佩雷大學（Tampere University）課程講義 COMP.CE.250「Power & Clock」：clock gating、power gating、DVFS 之區別。https://plus.tuni.fi/graderA/static/compce250-compce250-spring-2026/lec/COMP.CE.250-7-Power&Clock.pdf 。
- 判斷：原句「它還會看誰在忙…把用不到的區塊關掉」把「判斷」與「晶片內切斷」都歸給 PMIC，嚴格說不精確。最小改法見下節。畫面第 6 幕「經電源開關切斷變暗」符合事實，建議畫面標示為「晶片內的電源開關」，不要畫成 PMIC 直接切。

### 5. 類比／混合訊號、不太需要最先進製程、靠設計經驗
- 類比：科技新報（曲建仲，2015-09-08，「數位類比一家親：從聯發科、立錡合併效益理解兩種 IC 的差異」）：類比 IC 處理連續訊號，含電源管理；類比 IC「大多不使用先進製程」，數位 IC「大多會使用先進製程」。https://technews.tw/2015/09/08/digital-analogy-ic-mediatek-richtek/ 。（已直接讀取）
- 製程：PMIC 常用 BCD（Bipolar-CMOS-DMOS）製程，成熟節點居多；Arm 社群部落格「BCD – the most interesting process technology you haven't heard of」（2012-09-24）：180 nm BCD 是智慧型手機 PMIC 的甜蜜點，較複雜裝置約 130 nm。https://community.arm.com/groups/soc-implementation/blog/2012/09/24/bcd--the-most-interesting-process-technology-you-havent-heard-of （摘自搜尋摘要）。
- 反向資料（須注意）：TSMC「Smartphone BCD」頁指出數位含量高的智慧 PMIC 推動 BCD 走向先進節點（130BCD 到 22BCD）；聯電有 55 nm BCD。https://www.tsmc.com/english/dedicatedFoundry/technology/platform_smartphone_tech_BCD 。所以「不太需要最先進製程」成立，但不是「完全不用」；「不太需要」這個軟性說法是安全的。
- 「反而靠設計經驗」：未找到直接以此為題的原廠或學術出處。報導（gvm.com.tw「類比 IC 龍頭〉每個決策，都影響全球」）提到立錡創辦人與晶圓廠共同開發類比專屬製程，間接支持「類比靠製程與電路設計 know-how」，但不等於有明文。信心中。建議把絕對語氣放軟，見修改建議。

### 6. 立錡做電源管理晶片
- 官網：Richtek（立錡科技）「Company Profile」：成立於 1998 年，自述為類比 IC 公司，專長高效能電源管理；產品含 DC/DC、LDO、充電器、電量計、顯示電源驅動、USB Type-C／PD 控制器。https://www.richtek.com/About%20Richtek/Company%20Profile （官網頁面僅經搜尋摘要確認）。
- 媒體：科技新報（2015-09-08）：立錡是台灣最大的類比 IC 設計公司，產品含放大器、驅動器、電源管理、電池管理、電源監控；聯發科宣布收購、預計 2016 年完成 100% 持股。同上網址。
- 補充：數位時代（Bnext，2015-09-07）「半導體產業整併！聯發科收購立錡科技，瞄準 IOT 電源管理」。https://www.bnext.com.tw/article/37300/BN-2015-09-07-160551-34 。
- 注意：任務說明寫「6286.TW，現為聯發科子公司」。依 2015～2016 年報導，聯發科於 2016 年第二季取得其餘 49% 股權、成為 100% 持股，立錡之後下市，6286 代號不宜再當作現行股票代號使用。信心中（下市日期未取得官方公告）。念稿只寫「台灣的立錡」，畫面不要放 6286。
- 念稿沒有寫「子公司」，無需改。

### 7. 開關損耗發熱，熱經封裝→電路板→外殼
- 結論：成立。TI 說明降壓損耗主要來自切換損耗、導通損耗與驅動損耗，且切換損耗隨頻率與電流增加；散熱主要經封裝底部（含外露散熱墊）→ PCB 的散熱貫孔與銅層。
- 來源 A：Texas Instruments，SLVAED3（切換頻率對效率、熱的影響）。https://ti.com/lit/pdf/slvaed3 ，日期未取得。
- 來源 B：Texas Instruments，SLYT793（汽車降壓轉換器熱設計文章）：佈局是熱表現的最大影響因素，有效銅面積決定結到環境熱阻；外露墊是最低熱阻路徑，墊下以貫孔接地層。https://ti.com/lit/pdf/slyt793 ，日期未取得。
- 來源 C：Texas Instruments，SLUAAA5（2021 年 6 月）。https://ti.com/lit/pdf/sluaaa5 。
- 註：手機 PMIC 多為 WLCSP（無外露墊），熱經焊球傳到主機板；「再到外殼散出」屬合理推論，原廠文件未逐字寫手機外殼。畫面維持「微熱往外導」即可，不要出現溫度數字。

### 8. 高樓水塔與減壓閥
- 來源 A：優多 uptogo，「減壓閥安裝在哪裡？大樓水壓配置、故障噪音檢測與維修關鍵全解析」。https://uptogo.com.tw/?p=1644244 ，日期未取得。講了：頂樓水塔重力給水，低樓層壓力較高，每降 10 公尺約增加 1 kg/cm²；超過規範壓力應設中間水槽或減壓閥。
- 來源 B：BERMAD，「Using PRVs for pressure regulation in high-rise buildings」，https://www.bermad.com/kc/blog/using-prvs-pressure-regulation-issues-high-rise/ ，日期未取得；來源 C：美國能源部 PNNL，「Service Water Pressure」，https://basc.pnnl.gov/resource-guides/service-water-pressure 。講了：由上往下供水時，壓力隨樓層下降而升高，須以減壓閥控制。
- 比喻提醒（不必改字）：減壓閥是靠「耗掉壓力」降壓，較像線性穩壓器（LDO）；降壓轉換器（buck）則是高效率切換轉換。念稿用「減壓閥＝晶片本體」是整顆 PMIC 的比喻，沒有錯；但畫面第 5 幕不要說「像減壓閥一樣浪費掉」。

## 畫面出處正式名稱（第 2～8 幕）
| 幕 | 畫面出處短名 |
|---|---|
| 2 多種電壓 | Analog Devices 產品文件 |
| 3 水塔 | 美國 PNNL 給水壓力指南 |
| 4 減壓閥＝晶片 | Analog Devices 產品文件 |
| 5 降壓電路 | TI 技術文件 |
| 6 關掉區塊 | ASP-DAC 學術論文 |
| 7 類比 | 科技新報 |
| 8 公司 | 立錡官網 |

註：第 3 幕若主控偏好台灣來源，可改「優多 uptogo」，但那是民間網站，不是機構或文件名；本表採 PNNL。第 6 幕出處標題未能完全確認，建議網路開放後複核，或改為「Analog Devices 產品文件」（該文件確實涵蓋動態電壓調整）。

## 念稿修改建議
1. 第 6 幕（需改）
   - 原：它還會看誰在忙、誰在休息，把用不到的區塊關掉省電。
   - 改：它還會配合處理器，誰在忙、誰在休息，把用不到的區塊斷電省電。
   - 說明：去掉「看」，改成「配合處理器」，避免把判斷與晶片內切斷歸給 PMIC；字數 +0～1。
2. 第 7 幕（建議，非錯誤）
   - 原：不太需要最先進製程，反而靠設計經驗。
   - 改：不一定要最先進製程，更看設計經驗。
   - 說明：「反而」缺直接出處，且部分數位含量高的 PMIC 已走向較先進 BCD；改成「不一定…更看…」才站得住，字數相同。若主控不改，風險屬低。
3. 其餘句子（第 2、3、4、5、8 幕）：無。

## 畫面建議（非念稿）
- 第 6 幕畫面標「晶片內電源開關」；PMIC 只畫「關電源軌、調整電壓」。
- 第 8 幕 LOGO 卡不放股票代號。

## LOGO（立錡）
- 狀態：未取得。
- 試過的來源：
  1. https://www.richtek.com/ 與 https://www.richtek.com/~/media/Richtek/Logo/richtek-logo.svg ：連線被本環境網路規則擋下（HTTP 403，proxy 拒絕，3 次）。WebFetch 對 www.richtek.com 同樣無法解析。官方檔因此取不到。
  2. 維基共享資源 File:Richtek_logo.PNG（https://commons.wikimedia.org/wiki/File:Richtek_logo.PNG ，原檔 https://upload.wikimedia.org/wikipedia/commons/b/b9/Richtek_logo.PNG ）：頁面可讀，來源欄標 Richtek 自製，授權標「文字不具著作權（public domain）」並附商標提示；尺寸 312×115，小於要求的 400 px 寬，透明背景頁面未載明。下載時 Wikimedia 持續回 HTTP 429（流量限制，已間隔重試 6 次、共約 10 分鐘），故未存檔。
- 未寫入 /home/user/ai-mp4/public/logos/richtek.*（沒有已驗證的圖片檔）。
- 建議：網路開放 richtek.com（或 Wikimedia 限流解除）後，由主控再取一次；官方 SVG 優先。商標權屬立錡，使用請依官方品牌規範。

## 我沒問到、但撞到的錯誤或缺漏
- 任務敘述「立錡（6286.TW，現為聯發科子公司）」中的股票代號可能已不存在（2016 年全面持股後下市）；請別在畫面或字幕寫 6286。
- 專案 tw-rotation 的供應鏈 yaml 若以 6286 收錄立錡，也需另行核對（本次未讀該檔）。
- 念稿檔頭「數字：0 個」成立；念稿「約 250 字」未逐字核算。

## LOGO 更新（2026-12-11 晚）
- 經 Andy 同意自立錡官網下載導覽列向量原檔：https://www.richtek.com/en/media_12a23baa9f496cceb3d12d9a73b3816f8e4dd7200.svg ，md5 4e3e103ed9006cc24832cfac29db19b2，存 public/logos/richtek.svg（深藍 #072B61，無 script）。上方「官網與 Wikimedia 取不到」為當時紀錄，已由此取代。
