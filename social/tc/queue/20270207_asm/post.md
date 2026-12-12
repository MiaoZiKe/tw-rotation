---
channel: tc
status: approved
scheduled_at: 2027-02-07T17:00+08:00
weekday: 日
platforms: ig, threads
media: video
video: tech-asm.mp4
images: cover.jpg
title: 科技透明圈影片：設備大廠-6，ASM 先藝科技（原子層沉積）（tech-asm a1）
hook_type: 問句（接上集：設備五大）
---
# 頻道②「科技透明圈」：影片「設備大廠-6：ASM（先藝科技，ASM International）」

- 2026-12-12 Andy 在 ASM 製作室親口核准（「帮我放在 GitHub 上面，已经核准了。」）→ status 改 approved。成片：ai-mp4 out-preview/tech-asm/voiced/tech-asm.a1.mp4（A 版片尾＝預告驅動晶片；73.40 秒、1080×1920、30fps、md5 bbc974e39c4108413fda0dee5d6424d1；Actions voiced-preview run 48889062414）。封面取 1.5 秒畫面（大字「還有誰主打原子層？」）。網站 site/media/tech/20270207v_asm/ 為同一支重新壓縮的小檔。

- status 寫 draft，等 Andy 回「核准」才改 approved（不得排程發文）。成片尚未渲染：tech-asm.mp4 與 cover.jpg 還沒放進本資料夾，渲好後放入並跑 `python scripts/tc_article_sync.py` 補文章「看影片」區塊。
- 排程暫定：2027-02-07（日）17:00（`TZ=Asia/Taipei date -d 2027-02-07 +%A`＝Sunday）。
- 內容來源：ai-mp4 videos/tech-asm 的念稿 A 版（旁白為主文骨架）、研究紀錄（狀態標籤與出處）、物理規格（只取構造與物理說法）；公司數字另對過 ASM 2025 年第四季新聞稿、財報簡報、2026 上半年中期報告原文。
- 精選文章：https://liguligu-puipui.com/#article/2027-02-07-tech-asm（site/articles/tech/2027-02-07-tech-asm.json）。
- 系列：設備五大（艾司摩爾、應用材料、科林研發、東京威力科創、科磊）之後的第 6 間；上一支科磊。
- **片尾兩版**：文案目前是 **A 版**（預告驅動晶片）。改 B 版時，ig.txt、threads.txt 主文倒數第二段
  「噴進去的氣體叫前驅物，誰在做，解說裡有延伸閱讀。下一集看驅動晶片。」
  換成「噴進去的氣體叫前驅物，又是誰做的？想看這些氣體從哪來，也留言告訴我。」；fb.txt 不用改。文章末段「影片下一集看驅動晶片」同步刪掉。
- 留言關鍵字：ASM、先藝（影片片尾念「A S M」）→ 回覆 https://liguligu-puipui.com/#article/2027-02-07-tech-asm（dm_config post_keywords.asm、ig_dm.contents.asm、threads_reply.texts.asm 已登記）。
- 不寫的（查不到或對不上）：台灣營收占比、員工人數、進入台灣年份（2005–06 與 2007 衝突）、機型外形與尺寸、台灣設廠。社群文不放股票代號；市占標公司說法；台灣據點標媒體報導。
- 附加項：主題標籤（產業詞＋提到的公司 ASM／先藝科技）、留言關鍵字與第 1 則出處留言，照 KLA 那篇與交辦。

## 獨立三方審（2026-12-11，三個互不相干的子 agent 各自只看成稿）
- 法遵（legal-compliance）：第一輪修改後通過→複看**通過**。必改已改：個股卡交易所欄 NL 改 Euronext（代號欄 ASM 即公司名，與科磊、艾司摩爾卡同做法）；高雄出處改 ASM 官網新聞、補 Physics Today 與維基百科網址；台灣段補狀態標籤；貼文據點改標「媒體報導、ASM 官網新聞」。無買賣、推薦、目標價，不寫「無合作關係」，私訊與 Threads 回覆文字可用。未改（不擋）：fb.txt 不附出處（照科磊 fb 格式）。
- 事實核對（semi-chain-analyst）：第一輪修改後通過→複看**通過**。最大修正：市場規模 30 億→51～61 億美元的出處是 **ASM 自行估計（Investor Day 2025）**，不是 TechInsights（簡報第 25 頁頁尾原文），文章、貼文、出處全改；市占 >55% 為公司說法；製造據點改為「官網說新加坡為主＋新聞稿說韓國新中心、亞利桑那州廠區 2027 年初完成」，拿掉查不到的「華城」；「專做」改「主打」（ASM 也做磊晶、爐管）；「都靠」改「都用得到」；刪無出處的「規模比五大小」；每圈 0.1 奈米補「比一個原子層還薄」。
- 可讀性（art-director）：第一輪修改後通過→複看**通過**。四張插圖重畫成 4:3、字級放大到 19～22、拿掉圖內腳註；三張表縮成 2～3 欄、出處移到 note（手機不再被切）；導讀與 3 個重點的括號縮短；ig／threads 長段拆段。貼文無必改；問句開場（#145 鉤子試問法）與 A 版片尾為規定，審查者接受。
- 去 AI 味自查（ig-threads-copy 第二節 12 類）：0 筆（無空泛開場、轉折套路、號召、提醒套路、保留語、浮誇詞、結尾套路；emoji 1 個、驚嘆號 0；無三段排比、無假問句以外的問句——開頭問句為頻道規定）。開頭類型：問句（接上集）＋#1 冷知識。
- lessons 自查（相關條目）：#5 無保留語、#8 數字標機構與日期、#11 無跨口徑比較、#16 出處只在文案／留言、#46 不寫非投資建議、#47 段落因果（氣體→前驅物延伸閱讀→下一集）、#79 關鍵字寫進 dm_config、#92 白話、#121 不寫無合作關係、#125 每小標有圖示區塊（img／kpi／table／steps／chart／compare／stocks 共 7 種）、#146 提到的公司有 LOGO（五大＋ASM 在 lineup 圖，ASM 另有個股卡；ASMPT 取不到 LOGO，只為區分名稱提及）、#157 主文 250～450 字（threads 主文約 470 字含換行，上限 500 內）、#159／#160 主題標籤含提到的公司與產業詞。
