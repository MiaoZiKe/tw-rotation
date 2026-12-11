# T-1（一顆晶片憑什麼管整支手機）三方審紀錄

> 2026-12-11 台北。**狀態：尚未審。** 本棒（發文包製作）環境沒有 Agent 工具，無法平行派 art-director、tc-channel-lead、legal-compliance；依指示停在此處，由主控派審。

## 待審範圍
| 角色 | 審什麼 | 依據 |
|---|---|---|
| art-director | cover.jpg（現為第 0 幀暫代）與版面、LOGO（聯發科）、畫面出處列 | lessons #7、#119、#145、#146、#147 |
| tc-channel-lead | post.md、ig.txt、threads.txt、排程、留言關鍵字、主題標籤、第 1 則留言 | lessons #124、#154、#157～#160、#156 |
| legal-compliance | 投資建議用語、對聯發科的事實陳述、LOGO 與商標、出處著作權、免責、dm_config ictype_soc | T-2 review_legal.md 同一清單 |

## 結論
未審（待主控派審；必改修完前 status 維持 draft）。

## art-director（封面與版面，2026-12-11 台北）
**結論：不過（封面）。** 版面其餘過。
- 主句「一顆晶片憑什麼管整支手機？」12 字、是提問、字夠大：過 #119／#145。
- 違反「不放小字」：①kicker「接上集：晶片量產」②右上標籤「IC 種類：手機晶片」③右下「示意圖，非實物比例」④下方字幕列（中文＋英文 Last episode…）⑤頁尾「一支講透一件事」與「0:00 / 1:08」時間碼（像影片截圖、不像封面）。字幕英文另違反全繁中。
- 必改：由 ai-mp4 videos/tech-type-mobile/ 的 genscript／HUD 另出乾淨封面幀：只留品牌 LOGO 列＋主句＋手機晶片主圖；關掉 kicker、字幕列、時間碼、頁尾、標籤；「示意圖」改寫進 ig.txt 出處列（已有「示意動畫」聲明），封面不放。主句下方不得壓到主晶片（現況主句框已蓋住手機上緣，出圖後驗 1080x1920 與 4:5 裁切時主句不被切）。換圖後重審；改完才可由主控改 approved。
- 次要：ig.txt／threads.txt 首句「上一集流程跑完，這一集問：…」先講接上集再問，建議問句放最前（#145 鉤子）；如採用請與 tc-channel-lead 對。

## legal-compliance
> 2026-12-11 台北。風險盤點，不是法律意見。範圍：post.md、ig.txt、threads.txt、cover.jpg（第 0 幀暫代）、script.md（s8 公司幕）；`social/tc/dm_config.json` ictype_soc；LOGO 來源 `site/articles/logos/SOURCES.md` 2454 兩列；精選文章 `site/articles/tech/2027-02-03-tech-ictype-soc.json`。只審不改檔。

| 項目 | 結論 | 依據／信心 | 必改 |
|---|---|---|---|
| ① 投資建議（《證券投資信託及顧問法》§4、§107） | 通過。無買賣、進場、推薦、目標價、股價、股票代號；聯發科只描述業務（設計手機主晶片）；IG 文末與 Threads 第 1 則留言皆有「非投資建議」。主題標籤 #聯發科 #MediaTek 屬說明性。 | 高；本頻道免費、無報酬要件 | 無 |
| ② 市占、排名誇大 | 通過。無市占、排名、龍頭、最大、第一；「多半擠在同一顆」「常常疊在」為保留語氣，有 Arm、NXP 出處。 | 高 | 無 |
| ③ 公司說法標出處 | 通過。整合 CPU／GPU／NPU／ISP／數據機＝聯發科產品頁＋Arm 官網兩來源；「設計手機主晶片」＝聯發科官網。Threads 留言「產品頁列出…」已表明是公司自述。 | 中高（研調只讀搜尋摘要，聯發科、Arm 原頁未人工點開） | 無（發文前依 post.md 內部待辦③點開核對） |
| ④ 聯發科 LOGO | 通過。s8 念到才亮、未改色未變形、未與本頻道 LOGO 並列成合作標示；Wikimedia 原檔、標公有領域，官方使用條款未確認。依 lessons #121 Andy 拍板照放、不加無合作關係聲明；全包 grep「合作關係」＝0。IG「LOGO 取自公司官網與公開共享資源，僅作辨識，商標屬各公司所有」與實際來源一致。 | 商標法 §36 I①說明性使用，中；風險低 | 無 |
| ⑤ 出處完整與正式名稱 | 通過。七組事實各有出處＋網址＋查證日；名稱：聯發科（MediaTek）、Arm、NXP、Analog Devices《Analog Dialogue》、Android 開放原始碼專案、Baseten 正確；比喻已標「我們的比喻」。只引事實未轉載原文（著作權法 §52，中高）。 | 中高 | 無 |
| ⑥ 封面 | 通過（法遵角度）：無公司名、無 LOGO、無數字，有「示意圖，非實物比例」。正式封面出來須重審。 | 高 | 無（換封面後重審） |
| ⑦ 免責 | 通過。IG：非投資建議＋示意動畫＋商標屬各公司所有。 | 高 | 無 |
| ⑧ dm_config ictype_soc | **可移出 legal_pending**。條件已滿足：精選文章已 published 上 main（d8cdb83a6），article_review.md 2026-12-11 列三方審（含法遵）修改後通過已改；IG 私訊與 Threads 回覆措辭同已審 type 系列只換標題與網址，標題與文章一致、無新事實、無投資字眼；本篇貼文法遵亦通過。由主控執行移出並在 legal_pending_note 記一筆。 | 高 | 無 |

建議（不擋發）：a. Threads 第 1 則留言「只做設計」改「不自設晶圓廠」較精確（fabless 仍銷售晶片，避免被讀成只賣設計）；b. Threads 第 1 則留言免責補「商標屬各公司所有」與 IG 一致（#121 ③聲明原句）。

必改 0 項。結論：**通過**。

## tc-channel-lead（2026-12-11 台北，只審不改檔）
結論：**頻道規則通過**（貼文包本身無必改）；**dm_config 的 ictype_soc 暫不移出 legal_pending**。

| 項目 | 依據 | 結果 |
|---|---|---|
| 主文字數 | #157（250～450） | ✅ IG 主文約 311 字、Threads 主文約 273 字（不含出處與標籤） |
| 主題標籤＝產業關鍵詞＋所有提到公司 | #158、#159、#160 | ✅ IG 10 個：關鍵詞 #半導體 #科技業 #手機晶片 #手機主晶片 #SoC #IC設計 #semiconductor＋品牌＋#聯發科 #MediaTek（主文只點名聯發科）；Threads 主文 #半導體 #科技業，公司標籤在第 1 則留言 |
| 各家消息放 Threads 第 1 則留言 | #158 | ✅ 聯發科一則（官網天璣產品頁、無晶圓廠），中立、無市占排名 |
| 不用「我們拉了／找了」 | #159 | ✅（「是我們的比喻」屬出處說明，不在禁用句型） |
| 附加項 | #156（已由 #157～#160 對三項作廢） | ✅ post.md 已列附加項：留言關鍵字、標籤、第 1 則留言、文章連結 |
| 留言關鍵字「手機晶片」 | #117 | ✅ ig／threads 固定句一致；dm_config post_keywords.ictype_soc＝["手機晶片"] |
| 精選文章連結 | #117、#125 | ✅ ig.txt 為 https://liguligu-puipui.com/#article/2027-02-03-tech-ictype-soc；site/articles/tech/index.json 有列、文章 status published；ig_dm、threads_reply 網址相同 |
| 出處不含內部檔名 | 頻道規則 | ✅ ig.txt／threads.txt 只有公開網址與機構名，無 .md／.json／queue／script 等內部檔名 |
| 提到公司附 LOGO | #146 | ✅ 依 post.md：s8 念聯發科同幕有官方 LOGO（畫面以 art-director 審為準） |
| 排程 | #124 | ✅ 2027-02-03T17:00+08:00；與 12-05 差 60 天（偶數）＝17:00；`TZ=Asia/Taipei date` 驗為 Wednesday，與 weekday「三」一致 |
| status | 不准改 status | ✅ draft |

dm_config ictype_soc：精選文章已過三方審（article_review.md 第 39 列，法遵修改後通過已改），但**貼文文案＋IG 私訊＋Threads 回覆文字的 legal-compliance 尚未審**（本檔上方「未審」）。依 legal_pending_note「法遵審過後把代號拿掉」，須等 legal-compliance 審完這三份回覆文字才移出；移出時同步在 legal_note／legal_pending_note 記日期與結論。

非擋發建議：① IG 私訊標題「手機的大腦：一顆晶片塞進整支手機」與影片題名「一顆晶片憑什麼管整支手機？」不同，請法遵審回覆文字時一併決定是否統一；② cover.jpg 仍是第 0 幀暫代（含 kicker 與字幕），正式封面出來後須 art-director 重審，未換前不建議改 approved。

## art-director 重審（新 cover.jpg，2026-12-11 台北）
**結論：過（無小字、主句合規）；版面有一項建議修，不擋。**
- 無小字：只剩 LOGO 列與主句，過 #119／#145。主句 12 字提問，左右留白足，不裁；框底在手機上緣、未壓到主晶片（晶片約 y1000），過。
- 下方 y1490～1920 約 1/4 是淺色網格空底，與上方灰底在 y1490 有一條硬接縫，像沒排完、不是留白。IG 個人頁格狀預覽（約 4:5 中央裁）會裁掉大半，影響小；但 Reels／全螢幕封面會看到。
- 建議（可選）：主圖整體下移約 120px 並放大約 1.1 倍，讓手機底座落在 y1650 上下、框底到主圖頂不留縫；或把灰底延伸到底、網格只留最底 150px。改後主句框仍須不壓晶片。
