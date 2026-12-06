---
channel: tc
status: approved
scheduled_at: 2027-01-24T17:00+08:00
weekday: 日
platforms: ig, threads
media: video
video: tech-system-sites.mp4
images: cover.jpg
title: 科技透明圈影片：AI 伺服器都在台灣組？台灣、墨西哥、德州（組裝地點，S-06）
hook_type: 問句＋反差
---
# 頻道②「科技透明圈」：影片「AI 伺服器都在台灣組？台灣、墨西哥、德州（組裝地點）」

- 依據：Andy 2026-12-04「開人平行寫 S-03 到 S-07」；`docs/marketing/channels/tc/topic_list_ic_upstream_system_20261204.md` 第三節 S-06、第四節不可主張事項。
- 排程：**待排**（Andy 12-04「S-06 日期改回」：scheduled_at、weekday 清空；由②主對話第四棒依 12-05 起 17:00／18:00 逐日輪流統一排）。資料夾改回 `system_sites`（dm_config 代號 system_sites 對得上；排定後改名 `YYYYMMDD_system_sites` 也對得上）。片尾「下一集」經第四棒裁定保留（#47）。
- **2026-12-05 定版（Andy 在②主控室親口裁示「S-06 用 A」，第四棒轉達）**：成片＝AI-Mp4 `ci/voiced/sites-t1-at107` 4704d207 `out-preview/tech-system-sites-voiced-preview.mp4`（69.10 秒、1080×1920、30fps、H.264＋AAC，md5 513b292afd548ab417da71f254e11233）→ 本資料夾 `tech-system-sites.mp4`。念稿＝本分支 script.md（264 字，逐字一致）。配音：Gemini 2.5 flash TTS／Iapetus（男聲）／說明 B／cmn-TW，**一支只抽一次**第 1 抽（12-05 16:07），f0 118.8 Hz（低於 126，−5.7%；Andy 選 A＝原音高不升調，B 升調版不用）＋atempo 1.07（只改速不改音高），含停頓 4.11 字/秒、換幕 0.97–1.00 秒；pace-check v7 鏡頭停留不足 0 處；validate 0 error；3.8–5.4 kHz 無金屬嗡聲（窄帶 ≤2.2 dB，不陷波）；片尾音 −6 dB。工作分支 AI-Mp4 claude/tech-system-sites。
- 封面 `cover.jpg`：取成片第 40 幀（片頭問句「AI 伺服器都在台灣組？」＋組裝地點膠囊＋叉車機櫃），1080×1920；每 2 秒抽幀總覽目視：無重疊、安全區內、無缺字。
- 狀態：念稿＋分鏡＋IG／Threads 文案已寫，法遵審查見下方；**12-05 已配音、渲染、Andy 核准成片**；影片與 cover.jpg 已放入本資料夾。排程待②主控填 scheduled_at／weekday 與改資料夾名（暫定 2027-01-24 17:00）；未發文。
- 念稿：script.md（264 字、8 幕，含停頓 4.04 字／秒，估約 65.3 秒；12-04 更正幕 2、3、6，**須重新配音**）；分鏡：storyboard.md。
- 區隔：11/20 伺服器片沒講地點；本集只講地點與各地做哪一層，不重講櫃內組成。
- 比喻（#97）：清單原案「中央廚房在台灣，分店開到國外」→ ai-server-analyst 12-04 判斷會暗示「台灣是唯一核心、主動展店」、觀眾易補成「躲關稅」，改用中性「同一家餐廳在不同城市開分店，每家負責的菜不一定一樣」，不含原因；原因只用緯創董事長原話、標明限緯創。
- 查證：ai-server-analyst 12-04（只讀搜尋摘要；建議發文前人工開原文：輝達部落格 2025-04 美國製造、2026-07 沃斯堡開幕兩篇，數位時代 91589）。三個修正：①緯創德州官方寫的是 GB300 超級晶片模組（常見分法歸 L6 主板層），是否也組整櫃原文沒寫②緯創廠在沃斯堡，不是達拉斯③緯創德州已於 2026-07 開幕，清單舊註「產能規劃中」已過時，仍不寫產量、放量。
- 留言關鍵字：組裝地點（片尾念稿與 IG／Threads 一致，#79；原本 0 筆衝突）。已在 dm_config 登記 post_keywords.system_sites＝組裝地點，代號放 legal_pending；IG 私訊、Threads 回覆文字已寫（照 system_refdesign 措辭只換標題與網址）；私訊完整文章 `site/articles/tech/2027-01-21-tech-system-sites.json`（status draft；已登記 `site/articles/tech/index.json`，status draft 不會露出；日期 1/21）。法遵見下方。
- 不寫：見 script.md「不寫的」。

## 法遵（legal-compliance，2026-12-04）
- 審查方式：另派 legal-compliance（非製作者）審念稿、分鏡、IG／Threads、post.md；有上網抽查 3 組關鍵字（只讀搜尋摘要）；不是法律意見。
- 結論：**有條件通過**；投顧法規風險低（無目標價、買賣暗示、股票代號）；禁用字 0 筆；不可主張 1～7 未觸及；比喻未暗示原因（通過）；聲明照 #121（無「合作關係」）。
- 已照改：①「所以看系統廠，也要看海外廠…」→「所以看到系統廠新聞，留意海外廠開了沒、做哪一層」（對象從公司改成新聞，去掉評估暗示；IG、Threads 同步）②幕 6「台灣土地電力不夠…還有地緣政治」→「台灣土地電力有限、真正的市場在美國，還有美墨關稅風險」（抽查原話第三點指美墨關稅關係不穩，非兩岸；「不夠」比原話強）③分鏡幕 6 虛線改成墨西哥—美國兩點＋關稅圖示，不得連到其他地點④出處補商業週刊（三點並列）、中央社 2025-08⑤幕 1「台灣、墨西哥和德州」→「台灣、墨西哥、德州等地」（避免只有三地）⑥Threads「鴻海休士頓廠在宣布裡」→「鴻海休士頓則列在輝達 2025 年 4 月宣布的設廠名單裡」（避免讀成已投產）⑦分鏡幕 7 層級小圖加「常見分法」標籤（不可主張 #8）。
- **發文前待人工開原文核對（法遵放行條件第 4 項，本容器只讀得到搜尋摘要）**：數位時代 91589、輝達部落格兩篇（2025-04 美國製造、2026-07 沃斯堡開幕）與台灣生態系那篇。核不到就刪該句。（原列聯合報 9647485「新產品先在台灣導入試做」一項**已處理**：12-04 改引聯合報 9645544、工商時報 20260723700678 的林建勳原話，念稿、字幕、IG、Threads 已同步，見文末「12-04 影片檔更正」。）
- 建議上級：清單第四節系統廠第 9 條「緯創德州只寫 2026-07 開幕、產能規劃中」已過時（已開幕、做運算模組），請改清單，免得後續集照舊寫。
- 私訊完整文章與 IG 私訊、Threads 回覆文字寫好後要另送法遵（不可含個股、價格）。

## 發文前檢查（排程後、改 approved 前逐項打勾）
- [ ] 人工打開原文核對（本容器只讀得到搜尋摘要；法遵放行條件第 4 項）：
  1. 數位時代 https://www.bnext.com.tw/article/91589/wistron-us-ai-factory-eight-questions （赴美原因、美墨免稅協議不穩）
  2. 輝達官方部落格三篇：https://blogs.nvidia.com/blog/nvidia-manufacture-american-made-ai-supercomputers-us/ （2025-04 宣布鴻海休士頓、緯創德州）、https://blogs.nvidia.com/blog/wistron-manufacturing-texas/ （2026-07 沃斯堡開幕、GB300）、https://blogs.nvidia.com/blog/taiwan-ecosystem-ai-infrastructure （機櫃零組件在台灣匯集）
  3. 聯合報 https://udn.com/news/story/7240/9645544 、工商時報 https://www.ctee.com.tw/news/20260723700678-430502 （林建勳「台灣仍是最主要的量產與新產品導入據點」字樣）
  4. 商業週刊 https://www.businessweekly.com.tw/business/blog/3022037 （林憲銘赴美三點並列）
  核不到的句子：念稿、字幕、IG、Threads、私訊文章同步刪；動到念稿要重配該幕。
- [ ] 文章 JSON 與 index.json 的 status 改 published；排定後文章檔名、id、dm_config 三處網址、index.json 的日期改成排定日（目前暫用 2027-01-21）。
- [ ] 文章上線、法遵審過後，dm_config legal_pending 拿掉 system_sites。
- [ ] 影片、cover.jpg、art-director 審片紀錄（#37）、撕裂與重疊檢查都齊。

## lessons 自查（逐條比對 1～123，念稿與文案相關）
- 全過：#5（無「據了解、網友回報」）、#7（無內部代號）、#8（每句事實附機構與日期，兩來源）、#9（鉤子＋解讀＋對你：看新聞留意開了沒、做哪一層）、#10、#11（無跨口徑比較）、#12（產業鏈主軸）、#16（出處只在文案）、#32（念稿第 2 行 CEO 配音）、#46、#79（片尾關鍵字與文案一致）、#92（GB200、NVL72、GB300、L6 只放標籤）、#95（發文時間由上級排）、#97（比喻三段：分店→每家負責的菜不同→台灣導入試做、墨西哥整櫃、德州運算模組）、#101（不放查證日期框）、#103／#104（開場不接上一集）、#110（無定義不明的標題數字）、#116（鴻海、緯創、輝達同畫面放 LOGO）、#117（貼文精簡＋留言關鍵字）、#118（無比較）、#120（題名白話）、#121（grep「合作關係」0 筆）、#122（禁用字 0 筆；本集非最後一支，可預告 S-07）、#123（外商只有輝達、三幕念出，外商卡 ≥2.5 秒；讀音風險表已列；全稿 0 個「種」）、plan_v7 步調（268 字、含停頓 4.05 字／秒、換幕 1.2 秒）。
- 未完成（不屬本次範圍）：配音、渲染、#102 撕裂檢查、重疊檢查、#116 封面（art-director）、#37 審片紀錄、#27／#117 私訊完整文章與回覆文字、scheduled_at。
- 12-05 補：配音、渲染、重疊檢查、封面、Andy 審片核准已完成（見上方定版）；仍未完成：scheduled_at、私訊文章上線。

## 私訊精選文章改版（12-04，照 lessons #125 重改到 S-01／S-02 水準）
- 檔案：`site/articles/tech/2027-01-21-tech-system-sites.json`（status 維持 draft；檔名、id、日期未動；index.json 只改摘要與閱讀時間 5→8）。
- 圖示區塊 8 種：kpi、compare、img（實物插圖）、stack、chart（橫條圖）、steps（含實物插圖的時間線）、flow、stocks；每個小標底下都有圖。
- 新插圖：`site/articles/tech/img/system/s06-superchip.svg`（運算板：一顆處理器＋兩顆繪圖晶片）、`s06-sites.svg`（三地組圖，圓圈數字 1～3）、`s06-tw.svg`（工廠＋零組件料架）；由 `scripts/gen_system_illus_s06.py` 產生，共用產生器未動。
- 公司卡：鴻海 2317、緯創 3231、輝達 NVDA（NASDAQ）；LOGO 都已在 SOURCES.md，未新增。
- **出處查核後的修正**：
  1. 聯合報 9647485 查不到「新產品導入留在台灣」字樣 → 改引聯合報 9645544、工商時報 20260723700678：說話者是**緯創總經理林建勳**（不是董事長），原意是「台灣仍是最主要的量產與新產品導入（NPI）據點」。
  2. 「新產品先在台灣導入**試做**」與數位時代對不上：報導寫**加州**負責開發、試產與工程協作，德州承接規模化製造 → 文章刪「試做」，改寫「新產品導入、量產以台灣為主」，並補加州／德州分工。**念稿、字幕、IG、Threads 的「試做」寫法也要同步改（不在本次範圍，請上級排）。**
  3. 中央社 2025/08/27 是另一場論壇受訪（鼓勵企業往外走），不是德州設廠的說明 → 文章分開寫，不再和赴美三點並列。
  4. 商業週刊原文第三點寫「地緣政治」，內文指原本看好墨西哥、後來發現美墨免稅協議並不穩固 → 依法遵前次決定寫「美墨免稅協議不穩」並附這段原意；請法遵再確認。
  5. Expansión 另寫哈利斯科州州長說新廠將在托納拉；路透寫瓜達拉哈拉 → 文章寫「各報導說法不一，只寫瓜達拉哈拉一帶」，不寫兩地關係。
  6. 緯創開幕日：美國時間 7/21（台灣 7/22）。
- **新增引用（請 legal-compliance 審）**：輝達台灣生態系部落格的「超過 100 萬個 Vera Rubin MGX 機櫃零組件、25 個廠區」（輝達說法，TVBS 英文新聞同引）；數位時代的加州／德州分工；Expansión 的托納拉；路透改附 Investing.com 轉載網址。皆出自已列或同篇出處，未加出處外事實。
- 公司卡業務出處：鴻海＝財報四大產品分類（自由時報報導）；緯創＝鉅亨網公司基本資料、維基百科；輝達＝官網產品頁。三家官網本環境都連不上。

### 網址查核表（本環境 WebFetch 全部連不上：blogs.nvidia.com、nvidia.com、theregister.com 等 DNS 不通，一律改用搜尋摘要找第二來源）
| 網址 | 狀態 | 備註 |
|---|---|---|
| https://udn.com/news/story/7240/9647485 | 仍無法驗證 | 搜尋找不到這篇內容與「新產品導入留在台灣」字樣 → 已從文章出處移除，改引下兩列 |
| https://udn.com/news/story/7240/9645544 | 第二來源對照（https://www.ctee.com.tw/news/20260723700678-430502） | 新增；林建勳：台灣仍是最主要的量產與 NPI 據點 |
| https://www.ctee.com.tw/news/20260723700678-430502 | 第二來源對照（https://udn.com/news/story/7240/9645544） | 新增；同上 |
| https://www.businessweekly.com.tw/business/blog/3022037 | 第二來源對照（https://finance.technews.tw/2026/08/01/wistron-us-factory/） | 三大原因：土地與電力不足、市場在美國、地緣政治（美墨免稅協議不穩）；文章用「有限」較原文弱，未擴大 |
| https://www.bnext.com.tw/article/91589/wistron-us-ai-factory-eight-questions | 第二來源對照（https://udn.com/news/story/7240/9645544） | 加州開發試產、德州規模化製造；摘要未見赴美三點 → 三點只掛商業週刊 |
| https://www.cna.com.tw/news/afe/202508270049.aspx | 第二來源對照（https://wantrich.chinatimes.com/news/20250827900487-420101） | 2025/08/27 論壇受訪，資源有限、鼓勵往外走 |
| https://blogs.nvidia.com/blog/taiwan-ecosystem-ai-infrastructure | 第二來源對照（https://news.tvbs.com.tw/english/3218910） | 超過 100 萬個零組件、25 個廠區；輝達說法，無獨立驗證 |
| https://ca.investing.com/news/economy-news/foxconn-building-worlds-largest-nvidia-superchip-factory-3634110 | 第二來源對照（https://theprint.in/tech/foxconn-building-nvidia-superchip-facility-in-mexico-executives-say/2303601） | 路透 2024/10/07 轉載；標題含「最大」，文章不引這個說法 |
| https://expansion.mx/tecnologia/2025/04/07/foxconn-ya-hace-data-centers-de-nvidia-en-mexico | 第二來源對照（https://mexicobusiness.news/cloudanddata/news/foxconn-builds-nvidia-ai-servers-mexico-stargate-project） | GB200 NVL72 已在墨西哥生產、鴻海組裝；州長說新廠將在托納拉 |
| https://www.nvidia.com/en-us/data-center/gb200-nvl72/ | 第二來源對照（https://developer.nvidia.com/blog/nvidia-gb200-nvl72-delivers-trillion-parameter-llm-training-and-real-time-inference/） | 72 顆 Blackwell、36 顆 Grace；兩者皆輝達自家頁 |
| https://blogs.nvidia.com/blog/nvidia-manufacture-american-made-ai-supercomputers-us/ | 第二來源對照（Tom's Hardware、The Register、https://www.aljazeera.com/economy/2025/4/14/nvidia-commits-to-500bn-ai-server-production-in-the-us） | 2025/04/14；鴻海休士頓、緯創達拉斯 |
| https://www.tomshardware.com/tech-industry/artificial-intelligence/nvidia-aims-to-build-usd500-billion-worth-of-ai-servers-in-the-usa-by-2029 | 第二來源對照（輝達部落格 2025/04/14） | 相符 |
| https://www.theregister.com/2025/04/15/nvidia_made_in_america/ | 第二來源對照（輝達部落格 2025/04/14） | 相符 |
| https://blogs.nvidia.com/blog/wistron-manufacturing-texas/ | 第二來源對照（https://www.techpowerup.com/350985/wistron-celebrates-grand-opening-of-first-u-s-smart-factory） | 7/21 開幕、沃斯堡、GB300 超級晶片；部落格另寫一條產線將做 Vera Rubin，文章未寫 |
| https://udn.com/news/story/7240/9644304 | 第二來源對照（https://www.ctee.com.tw/news/20260722700435-430502） | 開幕、GB300 運算基板 |
| https://focustaiwan.tw/business/202607220005 | 第二來源對照（https://www.taipeitimes.com/News/biz/archives/2026/07/23/2003861201） | 相符 |
| https://www.ctee.com.tw/news/20260722700435-430502 | 第二來源對照（https://udn.com/news/story/7240/9644304） | 美國中部時間 21 日（台灣 22 日）開幕 |
| https://news.tvbs.com.tw/english/3218910 | 第二來源對照（輝達台灣生態系部落格） | 新增；引述輝達 |

## 12-04 影片檔更正（念稿／字幕／分鏡／IG／Threads，文章 JSON 未動）
- 依據：私訊文章（commit 45b60293c）出處查核；內容審（finance-content-editor）與法遵審 12-04 意見，兩者不同處以法遵為準。
- 出處判斷：
  - 台灣句：聯合報 9645544、工商時報 20260723700678，緯創**總經理林建勳**受訪：「台灣仍是最主要的量產與新產品導入（NPI）據點」。只用這句，不寫「試做」，也不寫「先在台灣」（「先」的先後順序沒有引到出處）。
  - 「試產」：數位時代 91589 寫的是緯創**美國**據點分工——加州負責開發、試產與工程協作，德州承接規模化製造；與台灣無關，念稿不用。
  - 赴美三點：只掛商業週刊（第三點原文「地緣政治」，內文指美墨免稅協議不穩）；中央社 2025/08/27 是另一場受訪，不並列；聯合報 9647485 全部移除。
- 改句（原句→改句）：
  - 幕 2：「像餐廳在不同城市開分店：新菜先在本店試做，配方定了各地照著做，每家負責的菜不一定一樣。」（39 字）→「像餐廳在不同城市開分店：新菜在本店定案，各地照著配方做，每家負責的菜不一定一樣。」（36 字）
  - 幕 3：「伺服器也是這樣：緯創說新產品先在台灣導入試做；輝達也說新機櫃的零組件在台灣匯集。」（37 字）→「緯創總經理說，台灣仍是最主要的量產與新產品導入據點；輝達說，機櫃零件在台灣匯集。」（36 字，少 1 字）
  - 幕 6：「為什麼去美國？緯創董事長說：台灣土地電力有限、真正的市場在美國，還有美墨關稅風險。」（36 字）→「為什麼去美國？緯創董事長提到三點：台灣土地電力有限、市場在美國、美墨免稅協議不穩。」（36 字）
  - script.md 比喻說明、讀音表（刪「關稅」，加「免稅協議」「總經理」）、出處欄、「不寫的」同步；storyboard 幕 2「廚師定案新菜」、大字「本店定案→各地照著做」；幕 3 大字「台灣：量產與新產品導入主力」、緯創卡「新產品導入、量產（緯創總經理說法）」；幕 6 引號框「緯創董事長提到三點」、標籤「美墨免稅協議不穩」。
  - ig.txt／threads.txt：比喻句、台灣句、赴美三點句同上；出處行改「緯創台灣量產與新產品導入＝聯合報、工商時報；赴美三點＝商業週刊」（Threads 留言同義）。
- 字數秒數（plan_v7）：268→264 字（幕 2 −3、幕 3 −1、幕 6 ±0）；段內 4.64 字／秒、換幕 1.2 秒×7，含停頓約 4.04 字／秒、約 65.3 秒；分鏡 cue 已依 4.65 字／秒重排（幕 3 起點 17.24、幕 8 收聲 65.17）。3D 製作室實量為 4.16 字／秒，少 4 字後推算約 4.15～4.16，仍貼上限，配音後要實量；**幕 2、3、6 須重新配音（整篇 1 次請求）**。
- 文章 JSON：本次未動，等三方審齊後統一改。

## S-06 三方審齊後修改（12-04 傍晚，私訊精選文章 JSON＋插圖）
- 文章照三方審必改 1～6 改完：台灣卡結論「新產品導入與量產的主要據點」、比喻本體「主要的新菜在本店定案，各分店分工製作」（全文結論與比喻不再用「先」）；25 個廠區全文改「新一代（Vera Rubin）機櫃零組件從 25 個廠區匯集到台灣」（含 s06-tw 圖說、出處標題、數字卡備註補 Vera Rubin 世代）；托納拉句改「將在托納拉（瓜達拉哈拉都會區）」、說明改「廠址報導不一…本文以『瓜達拉哈拉一帶』概稱」；流程節點「地緣政治：美墨免稅協議不穩固」、說明「原本押注墨西哥，經 2025 年地緣政治風波後，發現美墨免稅協議並不穩固」（法遵複看：原文 2026/07 的「去年」＝2025 年，發文前人工核對）；超級晶片圖說區分 GB200 比例參考與德州 GB300；分層圖兩層加「世代不同，僅示意層級」；長條圖標籤縮短「繪圖晶片」「處理器」。
- **對齊上方「出處查核後的修正」第 5 條（第 58 行）**：「各報導說法不一，只寫瓜達拉哈拉一帶，不寫兩地關係」已改為「廠址報導不一：路透寫瓜達拉哈拉，Expansión 引述州長說在托納拉（同屬瓜達拉哈拉都會區），本文以『瓜達拉哈拉一帶』概稱」，以本段為準。
- 插圖：`scripts/gen_system_illus_s06.py` 圓圈編號半徑 13→20、字級 15→26；s06-sites 物件放大 1.12 倍；s06-tw 畫布 480×180→480×360（4:3，留白在 SVG 內）、物件放大 1.2 倍錯開。截圖 `/tmp/claude-0/s/826370584562/scratchpad/shots06fix/`（手機 390、桌機 1280，深淺色）。
- 複看：art-director 修改後通過（必改兩項已改）；legal-compliance 修改後通過（「去年」改年份、出處標題兩處已改）。
- **待上級走 main 修（共用元件，本分支不動）**：①桌機單張插圖過大（`site/articles.js` 約第 534 行，桌機 1280 顯示 690×518）②長條圖深色主題類別標籤對比不足、底軌過亮（共用 hbar 色彩，S-07 同病）。
