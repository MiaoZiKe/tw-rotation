# IC-4 驗證 查證紀錄（2026-12-06，WebSearch 搜尋摘要；SemiAnalysis 原站此環境抓不到，開片前請主控或 CEO 開一次確認）

| # | 主張（念稿用法） | 第一來源 | 第二來源 | 信心 |
|---|---|---|---|---|
| 1 | 設計完成後在電腦模擬各種輸入、確認輸出正確（驗證） | SemiAnalysis〈The EDA Primer: From RTL to Silicon〉 https://newsletter.semianalysis.com/p/the-eda-primer-from-rtl-to-silicon （驗證＝提交矽之前證明設計確實做到該做的事） | Siemens Verification Horizons 部落格 https://blogs.sw.siemens.com/verificationhorizons/ | 中高 |
| 2 | 晶片做出來才發現錯，要改光罩再跑一輪（respin），賠時間與費用 | WikiChip〈Respin〉 https://en.wikichip.org/wiki/Respin | SemiAnalysis〈The Dark Side of the Semiconductor〉 https://newsletter.semianalysis.com/p/the-dark-side-of-the-semiconductor （摘要：光罩費用隨製程升高；也有人指出 respin 不一定整套重做 → 念稿只寫「重做光罩」不寫數字，不寫整套） | 中 |
| 3 | 驗證占專案工時最高可達七成（SemiAnalysis 2026-05-12，Gerald Wong／Dylan Patel／Sravan Kundojjala；內文註明數字源自 Siemens；免費預覽原句：verification now consumes up to 70% of total project effort, depending on the design） | SemiAnalysis EDA primer（同上，搜尋摘要） | Siemens Verification Horizons「60–70% of engineering effort in chip projects belongs in verification」；Cadence 部落格 https://community.cadence.com/cadence_blogs_8/b/fv/posts/shift-verification-left-ai-tools-for-faster-smarter-chip-design（up to 70%） | 中高（上限值，依設計而異；念稿只寫「最高可達」，畫面角標「非平均」） |
| 4 | 新思科技、益華電腦（Cadence）、西門子 EDA 都販售驗證用設計軟體 | 各家官網產品頁（開片前開一次確認）；Cadence 驗證部落格、Siemens Verification Horizons（均為自家驗證工具與方法） | 媒體報導 | 高（發片前核對官網一次） |

## 不寫
- 平均占比、「七成」當平均；光罩價格數字；晶片重做必定整套光罩；（12-07 起外商 LOGO 依 Andy 指示上畫面，僅 s6 三家官方 LOGO；）股票代號；台灣公司（無）。
- 注意：Wilson Research 2024 報告有更完整的設計／驗證工時分布與「首次投片成功率 14%」，但本次只拿到搜尋摘要標題，未讀原文，不用。
