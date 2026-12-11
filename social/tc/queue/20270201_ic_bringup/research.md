# IC-8 查證（2026-12-11，入佇列室；只讀搜尋摘要）
> AI-Mp4 claude/tech-ic-bringup 的 videos/tech-ic-bringup/research.md 是 IC-7 投片的舊檔誤帶（內容是投片、光罩），本檔為 IC-8 重新查證。

| 成片說法（幕） | 狀態 | 出處 |
|---|---|---|
| s2 晶片回來先通電、放測試板、看它動不動，叫點亮 | 已確定（業界通用，英文 bring-up） | CHIPKIT 論文 https://arxiv.org/pdf/2001.04504 （先查時脈、重置、電源順序、基本對外通訊）；Electronics For You〈Post-silicon validation methodology part 2〉https://electronicsforu.com/electronics-projects/electronics-design-guides/post-silicon-validation-methodology-part-2 （先拿到穩定的上電程序，再加複雜功能）；維基百科〈Post-silicon validation〉https://en.wikipedia.org/wiki/Post-silicon_validation |
| s4 跑程式，跟電腦模擬對一對，不一樣就是毛病，叫除錯 | 已確定 | Design & Reuse〈The silicon enigma: Bridging the gap between simulation and silicon〉https://www.design-reuse.com/articles/35124/bridging-the-gap-between-simulation-and-silicon.html （模擬全過、實片在測試機上出錯的案例）；維基百科〈Post-silicon validation〉 |
| s5 找到毛病回頭改設計、再投片 | 已確定 | WikiChip〈Stepping〉https://en.wikichip.org/wiki/stepping ；Siemens Verification Horizons（邏輯與功能錯誤是改版主因，2016 調查）https://blogs.sw.siemens.com/verificationhorizons/2016/12/02/part-12-the-2016-wilson-research-group-functional-verification-study/ |
| s6 新版名字往上加一格，A0 變 A1 | 已確定（常見叫法，各家不同） | WikiChip〈Stepping〉（第一版通常叫 A0，小改加數字、大改換字母）；維基百科〈Stepping level〉https://en.wikipedia.org/wiki/Stepping_level ；Espressif 用另一套命名（各家不同的反例）https://docs.espressif.com/projects/esp-chip-errata/en/latest/01-chip-identification/index.html |
| s6 有時只改上面幾層，有時得全部重做 | 已確定 | WikiChip〈Stepping〉（只改金屬層→改數字；所有光罩層都改→改字母）；Metal ECO flow https://eternallearning.github.io/metal-eco-flow （只改的幾層金屬層重做光罩）；Siemens Aprisa 部落格〈A cure for ECO headaches〉https://blogs.sw.siemens.com/aprisa/2022/04/26/a-cure-for-eco-headaches-aprisa-automates-metal-eco/ |
| s7 第一版常有毛病，很少直接量產，改版是常態 | 已確定（有數字） | Wilson Research Group／Siemens EDA〈2024 IC/ASIC Functional Verification Trend Report〉https://verificationacademy.com/topics/planning-measurement-and-analysis/wrg-industry-data-and-trends/2024-siemens-eda-and-wilson-research-group-ic-asic-functional-verification-trend-report/ ：受訪 ASIC／SoC 專案第一版就成功只有 14%（二十多年來最低）；同一調查作者 Harry Foster 部落格 https://blogs.sw.siemens.com/verificationhorizons/2025/09/03/why-first-silicon-success-is-getting-harder-for-system-companies 同數字。兩處同一調查、數字一致。**更新（12-11 內容獨立審）**：2026 版調查（Siemens Verification Horizons 2026-09-08 https://blogs.sw.siemens.com/verificationhorizons/2026/09/08/the-2026-functional-verification-study/ ；SemiEngineering〈Five signals from the 2026 functional verification study〉轉述趨勢）IC/ASIC 第一版成功約 5%，2024 為 14.4%；文案改併陳兩年，刪「二十多年來最低」。 |
| s8 改到全部過關才量產 | 已確定（流程通則；量產另見 IC-9） | 本系列 IC-1 流程總覽（2027-01-25-tech-ic-flow） |

- 數字只用第一版成功比例：2024 約 14%、2026 約 5%（同一調查系列；樣本數只見於搜尋摘要，文章不寫）。86% 推算圖已刪。不寫改版次數、改版費用、良率、奈米數字。
- 比喻（新車原型第一次發動、考試對答案、稿子有錯字要重印）為本頻道的解釋。
- 不提任何公司、不放 LOGO（成片也沒有）；Wilson Research Group 與 Siemens EDA 只作為調查出處。
