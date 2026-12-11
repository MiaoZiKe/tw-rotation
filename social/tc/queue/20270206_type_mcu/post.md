---
channel: tc
status: approved
andy_approved: 「T-4「MCU PASS 可以 發布」（2026-12-11，製作室）；成片 tech-type-mcu.v2.mp4 md5 dbe4ea86bf16c4348a1f5bea18f9cf71
scheduled_at: 2027-02-06T18:00+08:00
weekday: 六
platforms: ig, threads
media: video
video: tech-type-mcu.v2.mp4
images: cover.jpg
title: 科技透明圈影片：誰叫洗衣機動？家電裡的小電腦（微控制器 MCU，IC 種類第 4 集）
hook_type: 問句
---
# 頻道②「科技透明圈」：影片「誰叫洗衣機動？」（微控制器 MCU，IC 種類系列第 4 集）

- 依據：IC 種類系列 T-4（上一集 T-3「電壓怎麼穩住？」電源晶片、下一集 T-5 驅動晶片）。主控指定 2027-02-06（六）18:00。
- 狀態：approved（12-11 ②主控指示：Andy 原話「T-4「MCU PASS 可以 發布」」＋三方審過、必改已改）。
- 成片：tech-type-mcu.v2.mp4，md5 dbe4ea86bf16c4348a1f5bea18f9cf71（md5.txt 同值），53.00 秒，1080×1920。來源 ai-mp4 分支 claude/tech-type-mcu（3301f7b）檔 out-preview/tech-type-mcu/tech-type-mcu.v2.mp4（atempo 1.05＋換幕 0.7 秒，run 48764482415；已核 md5）。voice1b 為前一版，未採用。照 T-3 做法直接放入本資料夾。
- 封面：照 T-2／T-3 封面版型，由 ai-mp4 同一個 Cover 組件以 videos/tech-type-mcu/script.json cover 渲染（1080×1920）→ cover.jpg；主句「誰叫／洗衣機動？」（提問、7 字、無小字，#145、#119）；右上分類標籤「IC 種類：微控制器」為版型固定元素，與 T-3 封面並排比對一致。渲染備註：同 T-3，改用完整 chromium（REMOTION_BROWSER=/opt/pw-browsers/chromium-1243/chrome-linux64/chrome）。
- 公司與 LOGO（#146）：成片 s9 念「台灣的新唐」，同幕出現新唐官方 LOGO（ai-mp4 public/logos/nuvoton.png，官網原檔 www.nuvoton.com Nuvoton_logo.png 只裁白邊；文章用站內 site/articles/logos/4919.png）。文案只寫「台灣的新唐，就在做微控制器」，不寫股票代號、營收、客戶、市占。Microchip、意法半導體、德州儀器、Arm、Embedded World 只作出處，主文不點名，故不列主題標籤。
- 排程：2027-02-06（六）18:00；與 2026-12-05 相差 63 天＝奇數→18:00（#124）；`TZ=Asia/Taipei date -d 2027-02-06` 驗為 Saturday。
- 留言關鍵字：片尾與文案都是「MCU」；dm_config 代號 type_mcu（原 ictype_mcu，12-11 為與本資料夾代號一致已改名），關鍵字 MCU、mcu、微控制器；回覆網址改完整 id https://liguligu-puipui.com/#article/2027-02-06-tech-ictype-mcu（文章已上 main、status published；三方審見 article_review.md），已移出 legal_pending。
- 主題標籤（#158～#160）：IG 12 個＝品牌＋產業關鍵詞（#微控制器 #MCU #單晶片 #IC設計 #半導體 #科技業 #嵌入式系統 #家電 #車用電子 #semiconductor）＋提到的公司（#新唐）；Threads 主文 #半導體 #科技業，第 1 則留言 #新唐 #微控制器 #MCU #嵌入式系統。文案不用「我們拉了／找了」（#159）。
- 字數（#157）：IG 主文 341 字（出處前）、全文 1428 字；Threads 主文 283 字（≤500）、第 1 則留言 418 字。
- 禁用字（#122）：IG、Threads 全文掃過「大廠、龍頭、名次字、最大、最高、冠軍、主要是、專做、下一集、下一支、下一步、接著看、前一集、上集」零筆；預告改寫「下回，看驅動晶片」。無內部檔名。
- 影片念稿含「下一集」：片尾「下一集，看驅動晶片」屬 Andy 12-11 親口 PASS 的成片 v2，系列與 T-3 一致，影片不動；文案端改「下回」。
- 不主張：不寫市占、排名、顆數、時脈數字、待機電流數字、股票代號；車上顆數只說「常常不只一顆」（Arm、瑞薩官網）；「便宜、穩定」標本頻道的解釋（同文章法遵必改）；管家、小電腦、睡覺／醒標本頻道的比喻；「水位感測器」為念稿用字，文案加註「實際多量水壓換算水位，本頻道白話說法」。
- 內部待辦（不擋，#150；不轉 Andy）：①Embedded World 網址截斷，貼文出處已改用瑞薩官網（文章 json 仍列 Embedded World，發文前有網路的人核對或替換）；文章引用專利 US 5130624 原文待核；其餘出處多為搜尋摘要，點開核對。②發文後依 #154 到 Meta Business Suite 套「MCU」規則並登記 social/tc/meta_rules_applied.json。③（已完成）貼文三方審見下節。
- 貼文三方審（12-11，②主控派）：
  | 角色 | 結論 | 已改 |
  |---|---|---|
  | art-director（美編） | 通過 | — |
  | finance-content-editor（內容） | 修改後通過→已改 | post.md 註明影片念稿「下一集」屬 Andy PASS 成片、文案改「下回」 |
  | legal-compliance（法遵） | 修改後通過→已改 | ①「水位感測器」：WebSearch 查不到 TI TIDU466 原文明確寫水位（ti.com 本環境連不到），文案保留並加白話註；TI 出處句改「讀感測器」②比喻標示改「管家、小電腦、睡覺／醒是本頻道的比喻」（IG、Threads 留言）③Embedded World 截斷網址換成瑞薩（Renesas）官網〈Microcontrollers & Microprocessors〉https://www.renesas.com/en/products/microcontrollers-microprocessors （搜尋摘要：每輛車約 20 顆瑞薩 MCU，標公司說法）④刪「所以一輛車裡」的「所以」（只改文案） |
