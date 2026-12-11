# IC-8 內容與事實獨立審查（2026-12-11，台北；只讀、未改檔）

| 項目｜結論｜證據／出處｜必改 |
|---|
| 14% 第一來源（2024 調查） ｜ 確認。Harry Foster（Siemens EDA）報告 2024 Siemens EDA／Wilson Research Group 調查，ASIC／SoC 第一版成功約 14%（精確值 14.4%，IC/ASIC），為二十多年最低 ｜ WebSearch：https://blogs.sw.siemens.com/verificationhorizons/2025/09/03/why-first-silicon-success-is-getting-harder-for-system-companies；2026 調查文內回頭引 14.4% ｜ 否 |
| 14% 第二來源與時效 ｜ 數字本身正確，但已過時。Siemens 於 2026-09-08 發布 2026 版調查，IC/ASIC 第一版成功只剩 5%（2024 為 14.4%），另有 2026-10-28 後續文與 SemiEngineering 轉載。成品以 2024 版 14% 當「最新」，「查證截至 2026/12/11」與「二十多年來最低」（文章 JSON 兩處）在 2027-02-01 發文時會被讀者查到更新數字 ｜ https://blogs.sw.siemens.com/verificationhorizons/2026/09/08/the-2026-functional-verification-study/；https://semiengineering.com/five-signals-from-the-2026-functional-verification-study/（皆只讀搜尋摘要，5% 未見完整資料集，需人工點開核對） ｜ 是（見下） |
| 「86% 是推算」寫法 ｜ 恰當。JSON chart 標「由 100% 減 14% 推算」，note 註明「不等於都做了一次改版」，且 ig.txt、threads.txt、影片都未出現 86%，沒有外溢 ｜ 文章 JSON chart／note ｜ 否（若改用 5% 版，此圖同步改 95% 推算或改為並列兩年） |
| 14% 表述精準度 ｜ 「受訪專案只有 14% 第一版就成功」可接受；另註「調查定義的成功」已在文章；ig／Threads 用「晶片專案」略寬，文章寫 ASIC／SoC 較準 ｜ 同上 ｜ 建議（非必改）：ig／Threads 補「ASIC／SoC」 |
| 文意與影片念稿一致 ｜ 一致。ig／threads／文章的 點亮→除錯→改版→A0 變 A1→很少直接量產／改版是常態 對應 script.md s1～s9；比喻（新車發動、考試對答案、稿子重印）三者相同；留言關鍵字「改版」與片尾一致；唯一差異是 ig／文章多出 14%，念稿沒念數字（已屬補充，OK） ｜ script.md 對照 ig.txt、threads.txt、文章 JSON ｜ 否 |
| script.md 幕表 s2 舊句 ｜ 幕表 s2 與正文第 2 句不同（檔內已註明以 script.json 為準），非阻擋，但留舊句易誤讀 ｜ script.md 佇列附註 ｜ 否（建議幕表對齊正文） |
| 不主張事項 ｜ 通過。全文無良率、改版次數、改版費用、光罩費、奈米數字；「光罩」只出現在說明小改只動幾層，非價格；無公司名、無個股、無買賣字眼；三處有「非投資建議」；比喻限度已寫 ｜ 全文檢索 ig／threads／JSON／script ｜ 否 |
| lessons #157 主文長度 ｜ 通過。IG 主文約 333 字（250～450）；Threads 主文約 269 字（上限 500）；含出處與標籤另計 ｜ 字數程式計算 ｜ 否 |
| lessons #158／#159／#160 主題標籤 ｜ 大致通過。IG 11 個含 #半導體 #科技業 #科技透明圈 #IC設計 #晶片 #WilsonResearchGroup 等關鍵詞＋機構；無「我們拉了」語句。缺口：出處機構 Siemens EDA 沒有標籤（#160「貼文提到的每家公司／機構」）；Threads 主文只有 #半導體，缺 #科技業（#160 要求至少 #半導體 #科技業，EP1 先例亦為尾加 #半導體） ｜ lessons.md #159～#160；ig.txt、threads.txt ｜ 建議（非必改）：IG 補 #SiemensEDA，Threads 主文補 #科技業 |
| 出處清單 ｜ 文章與 ig 都列 Wilson／Siemens、WikiChip、CHIPKIT；post.md 已自承「只讀搜尋摘要」，發文前需人工點開核對 ｜ post.md「已知」 ｜ 發文前人工核對（沿用 #150，不轉 Andy） |

## 必改

1. 數字時效：2027-02-01 發文前，把 14%（2024）更新為併陳或改用最新資料。建議寫法：「2024 年調查約 14%，2026 年新調查只剩約 5%（Siemens EDA／Wilson Research Group），趨勢是更難一次成功」。需同步改處：ig.txt、threads.txt 主文、post.md 說明、文章 JSON（summary、lead、kpi、chart、sources、confidence）；刪除或改寫「二十多年來最低」；「查證截至」日期更新。
   - 若維持只用 14%，至少改為明寫「2024 年調查」並刪「最新」語氣，且影片已定稿不念數字，不須重做；但仍建議採併陳，避免被讀者以 2026 年數字反駁。
2. 5% 這個新數字目前只見搜尋摘要（Siemens 部落格與 SemiEngineering），發文前需有人開原文核對；核對前不要把 5% 當唯一數字寫死。
3. 若採併陳，86% 推算圖須同步（95% 推算，仍須標「推算、不等於都做了改版」）。

結論：修改後通過
