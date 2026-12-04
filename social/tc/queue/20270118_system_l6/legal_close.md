# S-03 準系統（system_l6）法遵結案紀錄

- 審查者：legal-compliance（非製作者）；查證時間 2026-12-05 05:59（台北）
- 審查對象：`site/articles/tech/2027-01-18-tech-system-l6.json`（main 75285aab4）、本資料夾 `ig.txt`、`threads.txt`、`script.md`、`post.md` 第 110 行列的四項未結
- **這是風險盤點，不是法律意見。** 信心度：高／中／低；「找專業」欄＝要不要請律師或專業人士確認。

## 結論：可上線（無必改；附一項發文前條件）

- 四項未結中，①②④ 結清；③ 三頁本環境打不開，改列「發文前 2027-01 再點開確認」清單（下方第三節），**點開結果符合才可把 post.md 改 approved**。
- 本次沒有改文章 JSON、post.md、dm_config；status 維持 draft。

| 堆 | 內容 |
|---|---|
| 可以做 | 6933 公司卡＋官網 LOGO（辨識用）；AMAX 術語頁出處與「缺處理器、記憶體、硬碟、網路卡」敘述；AMAX-KY 上市、掛牌日敘述 |
| 要改做法才能做 | 三個外部頁本環境打不開 → 發文前用一般瀏覽器點開；微星頁若確定下架，照替代做法處理（見第三節） |
| 不要做 | 在 6933 公司卡加任何評價、推介、目標價、技術評分語句（替代：只保留現有 biz／why 兩欄的出處說明） |

---

## 一、6933 公司卡 LOGO 重送

| 項目 | 查證結果 | 信心 | 找專業 |
|---|---|---|---|
| 檔案 | `site/articles/logos/6933.png`（64×64 PNG）與 `data/logos/6933.png` md5 相同（c659688ae8592d058a73e3e884e54a5e） | 高 | 否 |
| 原始網址 | `data/logos/_index.json` 6933 條：`https://www.amax.tw/themes/zh-tw/assets/images/apple-touch-icon.png`，`src: site:apple-touch-icon`，原檔 144×144，抓取日 2026-09-26，抓取程式 `pipeline/sources/logos.py`（照 robots 規則） | 高（站內紀錄） | 否 |
| amax.tw 是否為公司官網 | 第三方公司資料（simplywall.st）列公司網址 www.amax.tw；本環境 2026-12-05 連 amax.tw DNS 不通，無法重開 | 中 | 否（發文前順手點開即可） |
| 是否為新聞稿媒體資源 | **不是。**查 amax.com Newsroom、Investor Relations、服務條款，皆無 LOGO 下載、品牌規範或授權條文 | 高 | 否 |
| 使用依據 | 商標指示性合理使用：商標法第 36 條第 1 項第 1 款（以誠實信用方法表示他人名稱、非作為商標使用）；只放在公司名稱旁、只縮放不改圖、不暗示合作 | 中（法條原文本次未重讀，依 `docs/logo_sources.md` 第 247 行既有查證；個案判斷） | 免費階段不必；**開始收費訂閱時與證顧法一併請律師看** |
| AMAX 服務條款 | 「AMAX product names and trademarks are the property of AMAX」；未授權第三方使用 LOGO，也未明文禁止指示性使用 | 中 | 同上 |
| 免責字樣 | 文章結尾 callout 已有「商標屬各公司所有」；SOURCES.md 已補「僅作公司辨識，非背書、不代表合作」 | 高 | 否 |

**判定：可用。** 出處列已補進 `site/articles/logos/SOURCES.md`（網址、取得日期 2026-09-26、文章使用 2026-12-04、用途：辨識用、非背書）。

建議（不擋）：若之後要求「必須是媒體資源包」才放，AMAX 目前沒有公開資源包 → 替代做法是拿掉 `logo` 欄、改文字卡（SOURCES.md「沒有 logo」段已有先例）。

## 二、AMAX 相關敘述的官方出處

| 對外敘述（出現位置） | 官方或可查出處 | 本次查證 | 信心 | 找專業 |
|---|---|---|---|---|
| L6 準系統缺處理器、記憶體、硬碟、網路卡等零件（文章出處清單、公司卡 why、ig.txt） | AMAX 術語頁 https://www.amax.com/server-manufacturing-levels-defined | 2026-12-05 **已點開**：Level 6＝「Integration of motherboard into chassis enclosure and power-on test」；server barebones「missing components such as CPU, memory, hard drives, networking cards, etc.」 | 高 | 否 |
| L10 配置成完整伺服器（ig.txt 第 21 行「技嘉術語頁、AMAX 術語頁」） | 同上術語頁（L10 主要出處為技嘉術語頁） | 12-04 製作方已點開；本次未逐字重核 L10 段 | 中高 | 否 |
| 6933 AMAX-KY 台灣上市、2023-11-08 掛牌（公司卡 biz） | 證交所公開資料（站內資料湖 company_info）；鉅亨網公司資料頁轉載公司自述「本公司於西元2023年11月8日於台灣證券交易所掛牌上市」 https://www.cnyes.com/twstock/profile/6933.htm | 2026-12-05 搜尋摘要；公開資訊觀測站本環境連不上 | 高（兩個來源一致） | 否 |
| 業務：AI 高效能運算、液冷整機櫃與伺服器解決方案（公司卡 biz，已標「財經網站公司資料」） | 鉅亨網公司資料、旺得富 https://wantrich.chinatimes.com/tw-market/listed/stock/6933 、科技新報公司資料 https://info.technews.tw/company/90603880-艾瑪斯科技股份有限公司 | 搜尋摘要一致 | 中高 | 否 |
| amax.com 術語頁屬於 AMAX-KY 集團（出處清單 publisher「AMAX（AMAX-KY 6933 集團）」） | amax.com 頁尾為「© 2026 AMAX Engineering」；amax.com 設有 Investor Relations 頁 https://www.amax.com/about-us/investor-relations/ ；鉅亨網列 6933 投資人聯絡信箱為 Investors@amax.com；post.md 12-04 紀錄 AMAX Engineering 為 AMAX-KY 美國子公司 | amax.com IR 頁本身**沒寫** TWSE 6933（已點開） | 中高（間接連結，無一頁同時寫兩者） | 否 |

**判定：每句 AMAX 敘述都有可查出處，結清。** Threads 已拿掉 AMAX 網址，無 AMAX 敘述，不需處理。

建議（不擋）：①公司卡 why「官網術語頁」可改「集團美國子公司 AMAX Engineering 官網術語頁」，讀者較不會誤以為是上市公司本身的頁面。②文章「四個出處，各自怎麼寫這一層」比較卡沒有 AMAX，但上一段寫「本文用到的四個出處」，實際出處清單有 AMAX 等 7 筆；措辭可改「本文用到的其中四個出處」。兩項都不涉法遵，交製作方決定。

## 三、三頁發文前點開清單

| 頁面 | 網址 | 2026-12-05 本環境結果 | WebSearch 是否仍存在 | 處理 |
|---|---|---|---|---|
| 技嘉伺服器製造層級術語頁 | https://www.gigabyte.com/glossary/server-manufacturing-levels | 站方 403 | **仍在**：搜尋結果有該網址與多語系版本，摘要含 L6 準系統、L10、L11 與「各廠中間層級定義可能不同」 | 發文前 2027-01 再點開確認 |
| 技嘉 G894-SD1-AAX5 產品頁 | https://www.gigabyte.com/tw/Enterprise/GPU-Server/G894-SD1-AAX5 | 站方 403 | **仍在**：搜尋結果有多語系產品頁與 datasheet，摘要寫支援 NVIDIA HGX B200 | 發文前 2027-01 再點開確認 |
| 微星 S2206-02 產品頁 | https://tw-store.msi.com/collections/made-to-order/products/s2206-02 | 讀取代理回 404 | **仍在搜尋索引**：標題「【訂製出貨】S2206-02 2U機架式伺服器 (L6 Barebone/…)」，摘要寫不含處理器、記憶體、硬碟（索引可能是舊快照） | 發文前 2027-01 再點開確認 |

發文前點開時看三件事：頁面還在；L6／HGX B200／L6 Barebone 字樣還在；文章轉述與頁面一致。

若微星頁確定下架（替代做法，不能只刪不補）：①刪文章出處清單微星條與比較卡微星欄、公司卡 2377；②「不含處理器、記憶體、硬碟」改只掛 AMAX 術語頁（已點開，高），不需另找新出處；③改完重送法遵看一次差異。技嘉兩頁若下架：術語頁改掛 AMAX 術語頁與科技新報（L6、L10 均有）；G894 改只掛美超微 SYS-822GS-NBRT（12-04 已點開）。

## 四、dm_config 的 legal_pending

- `social/tc/dm_config.json` 的 `legal_pending` 目前含 `system_l6`；**本次不改**。
- 判定：文章法遵通過（本紀錄）。**`system_l6` 可在文章上線後拿掉**，前提是第三節三頁發文前點開符合（或已照替代做法改完並重審）。
- 拿掉時一併處理文章 JSON 的 `status: draft`（照既有上線流程），兩邊同一個 commit。

## 五、沿用的未結風險（不擋這篇，但要記得）

| 風險 | 條文 | 信心 | 找專業 |
|---|---|---|---|
| 文章出現上市公司代號＋公司卡，若連到站內 `#stock/6933`（含技術評分、進場時機） | 《證券投資信託及顧問法》第 4 條、第 107 條：收取報酬、對不特定人、經常性提供分析意見或推介建議，未經許可屬非法經營 | 高（條文）；本篇內容本身無推介語 | **必須**：開始收訂閱費前由律師確認，屬刑責風險，不自行拍板 |
| LOGO 圖檔進 public repo 等於散布商標圖形 | 商標法第 36 條（指示性使用為個案判斷） | 中 | 收費前一併請律師看 |
