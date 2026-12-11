---
channel: tc
status: draft
andy_approved: 影片 v1 已核准（12-11 Andy 在 T-3 室親口「T-3 電源晶片 v1 核准 PASS」，md5 ad6e4c40）；文案與排程待 Andy 核准後才改 approved
scheduled_at: 2027-02-05T17:00+08:00
weekday: 五
platforms: ig, threads
media: video
video: tech-type-power.v1.mp4
images: cover.jpg
title: 科技透明圈影片：電壓怎麼穩住？把一路電分成各零件要的電壓（IC 種類第 3 集）
hook_type: 問句
---
# 頻道②「科技透明圈」：影片「電壓怎麼穩住？」（電源管理晶片，IC 種類系列第 3 集）

- 依據：IC 種類系列 T-3（上一集 T-2「AI 為何用顯示卡」、下一集 T-4「微控制器」）。主控指定 2027-02-05（五）17:00。
- 狀態：draft。影片 v1 Andy 已核准；貼文文案、排程尚未經 Andy 看過，核准後才由②主控改 approved（負責人不改 status）。
- 成片：tech-type-power.v1.mp4，md5 ad6e4c40671831b31d00b14c02e6f6ad（md5.txt 同值），65.50 秒，1080×1920。來源 ai-mp4 分支 renders/series2 檔 renders/tech-type-power.v1.mp4（已核 md5）。v2（atempo 1.05）是備選，未採用。
- 封面：影片第 20 幀（script.json cover.frame=20）擷取，1080×1920，大字「電壓怎麼穩住？」（提問、7 字、#145）。ai-mp4 的 Cover 組件在本環境因 Google 字型下載憑證錯誤無法單獨渲染，故不用 T-2 那種純文字封面，改用成片第 20 幀（片頭畫面，含頁首 LOGO、「IC 種類：電源晶片」標籤、機房與電壓表）。
- 公司與 LOGO（#146）：成片 s8 念「台灣的立錡」，畫面出現立錡官方 LOGO（ai-mp4 public/logos/richtek.svg，出處立錡官網）。立錡已非上市公司、為聯發科子公司（科技新報 2015 報導；完成與下市日期未取得官方公告），**不寫股票代號**；文案只寫「台灣的立錡，就在做電源管理晶片」，不寫母公司、不寫營收客戶。
- 排程：2027-02-05（五）17:00；與 2026-12-05 相差 62 天＝偶數→17:00（#124）；`TZ=Asia/Taipei date -d 2027-02-05` 驗為 Friday。
- 留言關鍵字：片尾與文案都是「電源晶片」；dm_config 代號 type_power（原 ictype_pmic，12-11 為與本資料夾代號一致已改名，連結內容不變），回覆網址 https://liguligu-puipui.com/#article/2027-02-05-tech-ictype-pmic（文章已上 main，已不在 legal_pending）。
- 主題標籤（#158～#160）：IG 11 個＝品牌＋產業關鍵詞（#電源晶片 #電源管理晶片 #PMIC #類比晶片 #IC設計 #半導體 #科技業 #降壓轉換器 #semiconductor）＋提到的公司（#立錡）；Threads 主文 #半導體 #科技業，第 1 則留言 #立錡 #電源晶片 #電源管理晶片 #PMIC。文案不用「我們拉了／找了」（#159）。
- 不主張：不寫市占、排名、效率百分比、製程節點數字、股票代號、母公司營運；「上百萬次」只當量級（出處 ADI、Renesas 常見 1～3 MHz）；「更看設計經驗」查無明文，文案已標「本頻道的整理解讀」。
- 審查：review_art.md、review_content.md、review_legal.md（三份由獨立審查角色出具，見各檔）；article_review.md 記私訊精選文章審查。
- 內部待辦（不擋，#150；不轉 Andy）：發文前有網路的人點開 ig.txt 出處網址核對（research.md 註明多為搜尋摘要）；發文後依 #154 到 Meta Business Suite 套「電源晶片」規則並登記 social/tc/meta_rules_applied.json。
