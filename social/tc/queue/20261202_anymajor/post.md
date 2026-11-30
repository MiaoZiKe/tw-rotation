---
channel: tc
status: draft
scheduled_at: 2099-12-31T11:30+08:00
weekday: 四
platforms: ig, threads
images: 1_cover.jpg, 2_numbers.jpg, 3_why.jpg, 4_nontech.jpg, 5_proof.jpg, 6_todo.jpg
title: 科技透明圈輪播：半導體操作維修職缺，六成不限科系（中午輪播 B 入行門檻）
hook_type: 反差數字（#2）＋讀完能行動
---

> 2026-11-30 排程待定：Andy 11-30 退件（lessons 第 107、108 條）並指示「目前主題都還是太發散，還沒有結論，不用急，寧可把主題弄好」。原排 2026-12-02T11:30+08:00 取消，scheduled_at 改 2099-12-31 只為防誤發（status 仍 draft）；先交主題企劃 docs/marketing/channels/tc/career_topics_v2.md，Andy 定結論後才改稿、重出圖、重排日期並重算 weekday。現有圖卡與文案是舊版，含第 107 條禁用口徑（retention）與廠房封面，不可沿用。
# 頻道②「科技透明圈」：中午輪播 B「入行門檻」

- 依據：Andy 11-30「推薦前 5 名 這都不錯 1、3 我會有興趣」「等什麼?」；方向 B（social_hot_topics_1130.md 第一節）＋方向 G 非工程職數字併入（第五節）；carousel_noon_plan.md 第八節 1-4。lessons 第 99 條（中午輪播）。
- 排程：2026-12-02（三）11:30（`TZ=Asia/Taipei date -d 2026-12-02 +%A` = Wednesday）。同日 18:00 氧化影片，間隔 ≥6 小時。**status: draft，等 Andy 核准才改 approved**（不改狀態是 tc-channel-lead 的規矩）。
- 6 張 1080×1350：1_cover、2_numbers（4.7 萬、60%）、3_why（開車比喻三段齊，#97）、4_nontech（104 AI 職缺：專案、業務、行銷）、5_proof（人才發展基地）、6_todo（三件事＋收尾）。產圖 `render.py`（carousel_kit 版型）。
- 每頁頂列左側小 LOGO（#14）；不放比比、不放股票代號、不寫「非投資建議」（#46）；圖上不放出處（#2、#16）；字只靠排版字重（#3）。
- 封面：新竹科學園區光復路大門立柱（Wikimedia Commons，CC BY-SA 4.0，經裁切），只當場景，見 image_sources.md。**無 AI 圖**，其餘全部程式繪製，不需 ai_review.md。
- 重疊檢查：程式 6 頁 146 個元素 0 筆（overlap_report.json）；人工看 6 頁縮圖 0 筆。
- 數字口徑：全部寫「104 平台職缺統計」，不寫成全市場；培訓班第 04 期甄試 115-09-16 已辦完、下一期查不到，所以只寫「等分署公告下一期簡章」，不寫日期、不寫免費、不寫「現在報得到」。數字與來源表在 research.md。
- 留言關鍵字「科系」：dm_config post_keywords.anymajor（已在 legal_pending，法遵審過才拿掉）。
- 法遵（2026-11-30 legal-compliance 審）：**修改後通過，可發**（已從 legal_pending 拿掉）。無投資建議、無個股推薦或股票代號、無公司間待遇排行、無網友個資、未寫免費／保證／現在報得到；104 數字都標「平台職缺統計」、培訓班只寫「等分署公告下一期簡章」，信心度中高（數字來自多家媒體摘要互核，104 原文未開）。
  - 已改文案：104 AI 人才趨勢報告是**全平台各產業**職缺，放在半導體貼文裡會被讀成半導體業的 AI 職缺 → IG「不是工程師也有路：104 全平台（不限半導體業）要求 AI 能力的…」、出處改「104 全平台（各產業）月均 AI 相關職缺」；Threads 同步。
  - 圖上建議改（不擋發）：第 4 頁 4_nontech.jpg 副標「104 AI 人才趨勢報告・平台月均職缺（2026/7）」→「104 AI 人才趨勢報告・全平台各產業月均職缺（2026/7）」。
  - 私訊「科系」、Threads 回覆原樣通過。
