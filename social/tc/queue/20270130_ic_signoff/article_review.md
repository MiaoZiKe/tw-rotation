# 私訊精選文章 2027-01-30-tech-ic-signoff 審查（#125）

> 本 session 沒有派子 agent 的工具，以下三項都是 tc-channel-lead 照各角色清單自審，**不算獨立三方審**。照 IC 上游規格書（第一輪）前例：自審先入庫、文章 status 維持 draft（index 也標 draft，站上不列），等 art-director／finance-content-editor／legal-compliance 獨立審過，再把文章 JSON 與 index 的 status 改 published、拿掉 dm_config legal_pending 的 ic_signoff。期限：2027-01-30 17:00 前（否則影片發出時私訊回覆只送預設文字）。

| 角色清單 | 自審結論 | 說明 |
|---|---|---|
| art-director（版面與圖表） | 通過（待獨立複看） | 7 個小標每個下面都有圖示區塊；型別 steps、table、img、compare、stack、stocks、mp4 共 7 種（≥4）；實物配圖：影片截圖 3 張（驗收站、房子＋驗收單、晶片探測點）＋chip.svg；手機 390 截圖未做（容器無瀏覽器渲染本機站，交獨立審時補） |
| finance-content-editor（內容與詳細度） | 通過（待獨立複看） | 每段有「怎麼運作」與比喻對應（兩組同號對照）；掃描鏈一步一步 5 步；三段式：結論 lead＋圈內解讀＋「對你代表什麼」；數字：只有項數「四」，無數據需進 kpi；提到的公司新思、益華、西門子都有個股卡＋LOGO |
| legal-compliance | 通過（待獨立複看） | 見 legal_review.md；每個事實附出處、比喻標本頻道的解釋、不談買賣、商標聲明照 #121 |

## 內容審（finance-content-editor，#125 第 5 條）——獨立審
> 審查時間：2026-12-06 23:49（台北）。只讀 lessons.md #125 與文章 JSON、research.md，與上方自審分開判斷。結論：**通過（附 3 項已修正、2 項提醒）**。

| #125 條目 | 結論 | 說明 |
|---|---|---|
| 1 每段配圖、≥4 種型別 | 通過 | 7 個小標各有 steps／table／img／compare／stack／stocks／mp4；型別 ≥7 種 |
| 2 公司＝連結＋LOGO | 通過（提醒） | 新思、益華、西門子都有卡與 LOGO；AnySilicon、IEEE、Wikipedia 非上市公司或非公司，不需卡。西門子 why 已改成明講引用旗下 Siemens EDA 的 Calibre 部落格 |
| 3 數據＝圖表 | 通過 | 全文只有項數「四」，無需 kpi／chart；已確認沒有門檻、面積、市占數字 |
| 4 更詳細、事實有出處 | 通過（已修） | 各段有「怎麼運作」＋比喻對應；掃描鏈 5 步。本次修：①刪除查無出處的「簽核時也會檢查測試電路接得對不對」；②電壓降出處由 Wikipedia 改 AnySilicon（摘要、詞條、內文三處）；③「比喻的限度」補「內建自我測試」，避免讀者以為可測試設計只有掃描鏈 |
| 5 三方審 | 未全過 | 本審只代表內容與詳細度；art-director 與 legal-compliance 仍待獨立審，文章維持 draft |

提醒：①所有出處仍只讀到搜尋摘要，發文前要人工點開網址核對；②Wikipedia 可測試設計連結已統一為 Design_for_testing。

## 法遵審（legal-compliance，#125 第 5 條）——獨立審
> 審查時間：2026-12-06 23:49（台北）。未參考 legal_review.md 自審結論，自行判斷；全文見 legal_review.md「獨立法遵審（2026-12-06 台北時間）」段。結論：**通過**。

| 檢查 | 結論 | 說明 |
|---|---|---|
| 個股推薦、買賣暗示、績效保證（證顧法 §4、§107） | 通過 | stocks 三家只作引用來源，why 寫明引用哪一頁；note＋callout 寫「不構成任何買賣或投資建議」；無價格、無買賣字眼、無績效說法 |
| 出處 | 通過（提醒） | 每段標來源，sources 7 筆，confidence 誠實寫只讀摘要；電壓降掛 AnySilicon，與 research.md 一致。發文前要人工點開網址核對 |
| LOGO 與商標（#121） | 通過 | 三家 LOGO 照放，來源記 SOURCES.md；「合作關係」0 筆；callout 有「商標屬各公司所有」 |
| 引用他站文字 | 通過 | 全為繁中改寫的定性說明，無直接引文、無整段翻譯 |
| 免責聲明 | 通過 | callout 含公開資訊整理、非投資建議、比喻為本頻道解釋、插圖示意、商標、查證日 |

文章本身未改字。三方審進度：內容審、法遵審已獨立通過；art-director 仍待獨立審，文章維持 draft。
