# S-05 整櫃 念稿：一台台疊成一整櫃，出廠前整櫃通電、通水再測一次（整櫃，L11）
由 CEO 用 API 配音，Andy 不用錄。

- 系列：系統廠系列第 5 集。開場用「一台台都開機測過了」接 S-04（能開機的一台），不說「上一集」；片尾預告 S-06（機櫃在哪裡組）。
- 一句話主旨：一台台測過還不夠，整櫃一起通電、通水、跑滿再測一次，送到機房才能接上就用。
- 區隔（對照發文包 ig.txt）：11/20 伺服器已講 18 層運算托盤、9 層交換器、5,000 多條銅線、一櫃約 1.4 公噸；11/21 液冷已講冷板、分歧管、CDU 原理；11/22 八百伏特已講銅排。本集零件只在幕 2 一句帶過（銅線、水管、銅排），不重講數量與原理，不重講重量；只講「裝成一整櫃」與「出廠前整櫃測試」。S-04 講單台開機測試，本集講整櫃一起測。
- 法遵 12-04 有條件通過，必改已改（見 post.md）：幕1 限定「液冷 AI 機櫃、廠商公布的做法」；幕5「滿負載」→「高負載」；幕6 加「廠商說」、廣達改「廣達旗下的雲達」。
- 字數：約 265 字（不含標點，「AI」算 2 字），8 幕、7 次換幕。v7 步調（12-04 上級定案）：換幕停 0.95 秒（上限 1.0、TECH_HOLD 0.80）合計 6.65 秒；含停頓全片 4.05 字／秒 → 約 65.4 秒；段內字速約 4.51 字／秒。外商卡（美超微）≥2.5 秒，公司卡（華碩、廣達＋雲達）≥2.0 秒，其餘鏡頭 ≥1.5 秒。
- 配音：金手指（#96）；整篇 1 次請求。L11、L12、NVLink、GPU、NVL72 只放畫面標籤、不念（#92）。全稿無「種」字（plan_v7 §3.1）；無「矽」「量產」。
- 外商念名（#123-5）：畫面上唯一外商＝美超微，念稿已念出（用在台慣用中文名）；畫面不放輝達名稱或 LOGO（念稿未念），72 顆標籤只寫「72 顆 GPU」。
- 比喻（#97 三段）：①比喻物＝蓋好的大樓交屋前整棟水電驗收 ②像的地方＝每戶單獨驗過，但整棟同時開水開電，總水壓、總電量夠不夠只有全棟一起試才知道 ③回本體＝72 顆繪圖晶片一起傳資料、一起吃電、共用水冷，只有整櫃一起跑，才看得出連線、供電、水冷撐不撐得住（我們的解釋，依據＝華碩、美超微公布的整櫃測試項目）。
- 讀音風險字（配音後人耳必聽，交 plan_v7 §3 格式）：
  | 字詞 | 幕 | 目標 | 說明 |
  |---|---|---|---|
  | 華碩 | 5 | 碩 4（字首 ≥ +2 半音、降 ≥ 2） | 怕念成「石」二聲；替身字候選「華朔」 |
  | 美超微 | 5 | 美 3→半上、超 1、微 1 | 「超」捲舌；外商念名 |
  | 廣達、雲達 | 6 | 廣 3→半上、達 2；雲 2、達 2 | 「旗下」旗 2 |
  | AI | 1 | 照念兩個字母 | 句中不在句首（#35） |
  | 液冷 | 1 | 液 4 | — |
  | 系統廠 | 2 | 統 3＋廠 3 → 統讀二聲；廠捲舌 | 三聲連讀 |
  | 出廠、出貨 | 1、6 | 出 1 捲舌 | 捲舌 |
  | 整櫃、整棟 | 1、3、4、6 | 整 3 捲舌 | 捲舌三聲 |
  | 水壓、總水壓 | 3 | 水 3＋壓 1 → 水半上 | 捲舌 |
  | 撐不撐得住 | 4 | 撐 1 捲舌 | 捲舌 |
  | 開關機 | 5 | 關 1 | — |
  | 七十二 | 4 | 十 2 捲舌 | — |
  | 跑滿 | 5 | 跑 3＋滿 3 → 跑讀二聲 | 三聲連讀 |

| 幕 | 旁白（念稿＝字幕） | 字數 | 畫面（標籤不念） | 鏡頭 | 出處 |
|---|---|---|---|---|---|
| 1 鉤子 | 一台台伺服器都開機測過了，裝進櫃子就能出貨嗎？液冷 AI 機櫃，廠商公布的做法是：出廠前整櫃通電、通水，再測一次。 | 48 | 一台台托盤亮綠燈 → 推進空機櫃 → 封面問句「裝進櫃子就能出貨？」→ 整櫃通電燈＋水管流動 | 最多 4 鏡，各 ≥1.5 秒 | 華碩伺服器網站〈ASUS's 6 Layers Rack-Scale Validation for NVIDIA Vera Rubin NVL72〉 https://servers.asus.com/insight/ASUS-Rack-Scale-Validationn-for-NVIDIA-Vera-Rubin-NVL72；美超微 2026-09-23 新聞稿〈Now Shipping NVIDIA Vera Rubin NVL72 Racks〉 https://www.supermicro.com/en/pressreleases/supermicro-now-shipping-nvidia-vera-rubin-nvl72-racks |
| 2 疊成一整櫃 | 這一層，系統廠把運算主機和交換器裝進機櫃，接好銅線、水管和銅排。 | 28 | 分層條「L6 → L10 → **L11 整櫃**（常見分法，各廠不同）」；托盤、交換器滑進櫃；背面銅線、水管、銅排依序亮起（每樣一鏡，跟讀高亮） | 最多 4 鏡；零件只高亮不加數字 | L11＝機櫃內元件都接好線的整櫃：Glenn Klockwood HPC 術語表 https://www.glennklockwood.com/garden/manufacturing-level；美超微機櫃服務手冊（L11 含組裝、設定、測試） https://www.supermicro.com/manuals/brochure/Brochure-Rack-Services.pdf；技嘉伺服器詞彙表（各廠定義可能不同） https://www.gigabyte.com/glossary/server-manufacturing-levels；零件回顧＝11/20 https://liguligu-puipui.com/#article/2026-11-20-tech-server、11/21 https://liguligu-puipui.com/#article/2026-11-21-tech-cooling、11/22 https://liguligu-puipui.com/#article/2026-11-22-tech-800v 三篇文章所列出處 |
| 3 比喻 | 像蓋大樓：每戶水電驗過了，整棟一起開，總水壓、總電量夠不夠，要全棟試才知道。 | 32 | 大樓剖面，每戶亮勾 → 全棟水龍頭、燈同時開 → 總水管、總電箱讀數 | 最多 3 鏡 | 我們的比喻 |
| 4 回本體 | 機櫃也一樣：七十二顆繪圖晶片一起傳資料、吃電、共用水冷，整櫃一起跑，才看得出撐不撐得住。 | 38 | 「72 顆 GPU」標籤；資料線、電流、水流三色同時流動 → 「整櫃一起跑」 | 最多 4 鏡 | 72 顆＝11/20 文章所列出處（輝達文件） https://liguligu-puipui.com/#article/2026-11-20-tech-server；「撐不撐得住」是我們的解釋 |
| 5 測什麼 | 華碩公布的新一代機櫃驗證，會測整櫃連線、供電，還要反覆開關機、跑高負載；美國的美超微也說，每櫃連水冷一起測。 | 47 | 華碩 LOGO 卡 ≥2.0 秒：清單「整櫃連線｜供電｜反覆開關機｜高負載」逐項打勾 → 美超微 LOGO 卡 ≥2.5 秒（外商）：「液冷一起測」 | 2 張公司卡＋最多 2 鏡 | 華碩伺服器網站 https://servers.asus.com/insight/ASUS-Rack-Scale-Validationn-for-NVIDIA-Vera-Rubin-NVL72（L11：互連完整性、機櫃供電；重複開關機、高負載壓力測試）；HPCwire 轉述 https://hpcwire.com/off-the-wire/asus-ramps-up-nvidia-vera-rubin-nvl72-shipments-showcases-ai-factory-reference-architecture-at-sc26；美超微 2026-09-23 新聞稿 https://www.supermicro.com/en/pressreleases/supermicro-now-shipping-nvidia-vera-rubin-nvl72-racks（每櫃含完整液冷測試與驗證）。兩者都是新一代（Vera Rubin）平台，所以念「新一代」 |
| 6 為什麼 | 廠商說，測完出貨，到機房接上電和水就能開始用。台灣廣達旗下的雲達，也公布過整櫃測試。 | 37 | 整櫃上卡車 → 機房接電、接水、亮燈 → 廣達＋雲達 LOGO 同卡 ≥2.0 秒（念到哪家亮哪家） | 最多 3 鏡 | 測完到機房即可開始用（廠商說法）：美超微機櫃服務手冊 https://www.supermicro.com/manuals/brochure/Brochure-Rack-Services.pdf、戴爾部落格〈Dell Delivers Market's First NVIDIA GB300 NVL72 to CoreWeave〉 https://www.dell.com/en-us/blog/dell-delivers-market-s-first-nvidia-gb300-nvl72-to-coreweave/；廣達旗下雲達部落格 2025-08 https://blog.qct.io/?p=1904（GB300 NVL72 的 L10 伺服器與 L11 機櫃系統測試驗證） |
| 7 預告 | 再往上，是好幾櫃連成一群。下一集：這些機櫃在哪裡組？ | 22 | 鏡頭拉遠，多櫃連線成排（標籤 L12）→ 地圖淡入（不標地名） | 2 鏡 | L12＝多櫃連成叢集（常見分法）：技嘉伺服器詞彙表 https://www.gigabyte.com/glossary/server-manufacturing-levels、美超微機櫃服務手冊 https://www.supermicro.com/manuals/brochure/Brochure-Rack-Services.pdf、Klockwood 術語表 https://www.glennklockwood.com/garden/manufacturing-level |
| 8 收尾 | 留言「整櫃」，我把完整解說傳給你。 | 13 | 留言「整櫃」 | 1 鏡 | — |

不寫的：組裝的步驟先後（查不到來源）；洩漏測試、燒機的壓力與時數（查不到公開規格）；鴻海、緯創的整櫃測試（查不到）；緯穎（不可主張 #3，不放 GPU 路線）；英業達、廣達的分層占比（不可主張 #1）；一櫃重量 1.36～1.4 公噸（11/20 已講）；Counterpoint 預測；各廠毛利；「業界標準」字眼（分層只說常見分法）；GB200 液冷漏水的報導（單一媒體、與本集主旨無關）。
