# IC-6 簽核／可測試設計 查證紀錄（2026-12-06，WebSearch 摘要）

| # | 主張（念稿用法） | 第一來源 | 第二來源 | 信心 |
|---|---|---|---|---|
| 1 | 簽核＝交件（tape-out）前必須通過的一系列驗證；常見項目：時序（訊號能否在目標節拍內到達）、功耗、版圖規則檢查（間距等製造規則）、版圖與電路對照（LVS，對得上設計）；念稿只寫定性四項，不寫數字 | Wikipedia〈Signoff (electronic design automation)〉https://en.wikipedia.org/wiki/Signoff_(electronic_design_automation) | Siemens EDA Calibre 部落格（DRC／LVS 說明）https://blogs.sw.siemens.com/calibre/2025/10/06/design-rule-checking-in-todays-integrated-circuit-design-environment ；Cadence 部落格（in-design signoff）https://community.cadence.com/cadence_blogs_8/b/di/posts/tortoise-versus-hare-or-how-to-improve-your-time-to-tapeout-using-in-design-signoff | 高（定性）；電壓降另以 AnySilicon https://anysilicon.com/the-ultimate-signoff-tapeout-checklist/ 為出處，不掛 Wikipedia |
| 2 | 交屋前驗屋比喻：一項項打勾，全過才簽名 | 選題清單第 6 集 | — | 比喻，不需出處 |
| 3 | 設計時先加入測試用電路（可測試設計 DFT，例如掃描鏈 scan chain），晶片做好後可從這些電路進行檢查；加入時機各家做法不同（選題清單「不可主張事項」IC 上游第 1 條：不可斷言固定順序） | 查無出處、不使用（原「簽核檢查清單含掃描鏈連線檢查」已刪） | 選題清單第 6 集草稿 | 中（念稿只寫「先留測試用的電路」「在哪一關放進去，各家做法不同」） |
| 4 | 「檢修孔」比喻是否貼切：待 semi-chain-analyst 確認（選題清單註記），念稿保留「像在牆上預留檢修孔」，交件時請主控確認 | 選題清單 | — | 已確認：貼切（見下方「檢修孔比喻確認」），不需改字 |

## 不寫
- 任何數字、公司名與 LOGO、台灣公司（無）、測試機台與挑良品（下游總覽已講）、可測試設計的固定先後順序、「每家」「一定」等絕對說法。

## 檢修孔比喻確認（2026-12-06，主控指示；無 semi-chain-analyst 角色可派，由本室以公開資料查證）
- 結論：貼切，念稿不需改字、不需重配。
- 依據：可測試設計（DFT）＝設計階段把測試用結構放進晶片，讓製造後能檢查；晶片內部邏輯埋得深，測試只能碰到外部腳位與少數測試點，所以要額外加入測試用的輸入輸出與掃描鏈來「進到內部」（Synopsys〈What is Design for Test〉https://www.synopsys.com/glossary/what-is-design-for-test.html、Wikipedia〈Design for testing〉https://en.wikipedia.org/wiki/Design_for_testing、IEEE Xplore topic〈Design for testability〉https://technav.ieee.org/topic/design-for-testability/）。這與「牆上先預留檢修孔，之後才方便檢查」的功能一致（事先留、事後從這裡進去查）。
- 比喻的限度（念稿已避開）：只說「先留測試用的電路」「做好以後要檢查，就能從這裡下手」，不說測試機台怎麼測、不說放入的先後（各家不同）。
