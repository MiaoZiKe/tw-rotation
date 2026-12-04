---
channel: tc
status: approved
scheduled_at: 2027-01-20T17:00+08:00
weekday: 三
platforms: ig, threads
media: video
video: tech-system-l10.mp4
images: cover.jpg
title: 科技透明圈影片：零件裝好就能送機房嗎？先開機全部測一遍（L10 整機，S-04）
hook_type: 問句＋反差
---
# 頻道②「科技透明圈」：影片「零件裝好就能送機房嗎？先開機全部測一遍（L10 整機）」

- **2026-12-05 定版（Andy 在 S-04 子聊天室核准）**：成片＝AI-Mp4 `ci/final/l10` 9b0781d `final/tech-system-l10.mp4`（Andy 看過的 final2 整支 ×1.03，70.04 秒、1080×1920、H.264＋AAC，md5 5a0321d22a92f20ea2f35b34acc0f914，入佇列後已核對相符）→ 本資料夾 `tech-system-l10.mp4`。配音 1 抽、男聲 Iapetus 135 Hz；tech-checks `ci/check/l10-final2` 0 錯誤；l10-fast 已作廢。
- 封面 `cover.jpg`：取成片第 40 幀（「整機測試／裝好就能送機房？」＋L10 整機），1080×1920；8 格抽幀（1.3／10／20／30／40／50／60／68 秒）目視無重疊、安全區內、無缺字。片內計時列顯示總長 1:12（加速前數字），Andy 看過此版核准，不再重出。
- 法遵：腳本與文章皆有條件通過、必改已改（2a496d7d9），法遵齊＋Andy 核准 → status 改 approved（新②主控 session_018gakVT1sff2LS2ypn9PsUA）。
- 依據：Andy 2026-12-04「開人平行寫 S-03 到 S-07」；清單 `docs/marketing/channels/tc/topic_list_ic_upstream_system_20261204.md` 第三節 S-04、第四節不可主張事項。
- 排程：2027-01-19（二）18:00（②第四棒 12-04 排定；`TZ=Asia/Taipei date -d 2027-01-19 +%A`＝Tuesday），#95。影片、cover.jpg 未產出前仍不准發（#37）。
- 狀態：**念稿＋文案＋分鏡已寫，法遵有條件通過、必改已改**；未配音、未渲染、未發文。影片、cover.jpg 都還沒有，不准排程（#37）。
- 念稿：script.md（268 字，v7 步調約 66.2 秒）；分鏡：storyboard.md。
- 區隔：11/20 伺服器片已講每層托盤 4 顆繪圖晶片＋2 顆處理器（裝了什麼）；本集只講這一層裝上哪些零件、裝完測什麼、測完去哪，不重講數量。
- 比喻（#97）：新房子交屋前通電、每個開關插座試一遍；對應點寫在 script.md。
- 留言關鍵字：開機測試（片尾念稿與文案一致，#79；dm_config 未有此字）。→ 回覆隱藏文章 https://liguligu-puipui.com/#article/2027-01-19-tech-system-l10。12-04 已補（上級第四棒指示）：私訊完整文章草稿 `site/articles/tech/2027-01-19-tech-system-l10.json`（已登記 `site/articles/tech/index.json`）；dm_config 登記 post_keywords.system_l10＝「開機測試」、ig_dm.contents、threads_reply.texts，代號放 legal_pending（文章法遵 12-04 有條件通過、必改已改，見 legal_article.md；上線後再拿掉）。影片渲染後補 mp4、cover 區塊（#27）。
- 不寫：見 script.md「不寫的」；不點名任何公司（本集無公司名，故無 LOGO 需求，#116 不適用）；無股票代號、無比比。

## 法遵（legal-compliance，2026-12-04）
- 審查方式：另派 legal-compliance 子代理（非製作者）審 script.md、ig.txt、threads.txt、storyboard.md；上網抽查技嘉術語頁，L10 零件、測試項目、可單獨出貨或進 L11 皆對得上（信心高；原文為「可能包含」，範圍依廠商與專案而異）；Equus、AMAX 未抽查（信心中）。不是法律意見。
- 結論：**有條件通過**。投資建議、股票代號、市占、龍頭／最大／第一 0 筆；「合作關係」0 筆（#121）；不可主張 1～9 無違反；技嘉只在出處行，屬正當引用；聲明足夠。
- 必改（已改）：①幕 2「把只有機殼、電源和風扇的空殼」→「把裝好機殼、主機板、電源和風扇的準系統」（技嘉 L6 含主機板，「只有」超出出處）②幕 3 加「通常依訂單」③threads.txt「韌體版本對、網路和硬碟能用」→「韌體版本對不對、網路和硬碟能不能用」。
- 建議（已採）：幕 1 加「通常」；比喻改「建商先通電」（避免被讀成客戶驗收）；「組裝的第二層」→「我們講的第二層」（避免被讀成業界固定第二階段）。
- 建議（交下一棒）：渲染後 art-director 確認外形、面板配色不與單一廠牌機型高度雷同；發文前（2027-01）再確認技嘉術語頁仍在。
- 改後字數 268 字（為收回改後超出的字數，另刪「就、去、家電、還要、東西、每個、被、讓它」等虛字，事實未變）。

## 渲染與審片
- 待頻道②主對話派 ai-mp4 配音、渲染，之後 art-director 審片；照 storyboard.md 交件關卡與 v7 規劃。

## 精選文新標準預盤點（12-04，②第四棒轉 Andy「公司要有個股連結＋LOGO、數據要多樣圖表與流程」；範本未出，先列清單不改文章）
- 文章提到的台股公司：**技嘉（2376）**，只出現在出處與「分層怎麼分」段（技嘉官網術語頁）。若照新標準要放個股連結＋LOGO，連結用站內 `#stock/2376`，LOGO 照 #116 取官方素材。
- 非台股公司：AMAX、Equus（皆為美國伺服器整合商，查無台股代號），只當出處，不放個股連結。
- 本文沒有點名任何組裝廠（鴻海、廣達、緯穎等是 11/20 伺服器片內容，本文未引用；各廠 L10 分工比重查不到第二來源，不可主張 #1），要加公司段落須先查證。
- 可做成圖表／流程圖的段落（本文沒有數字型資料，以流程與對照為主）：
  1. 分層流程圖：L6 準系統 → L10 整機 → L11 整櫃 → L12 多櫃叢集（標「常見分法，各廠不同」，L10 高亮）。
  2. 準系統 vs 整機對照表：L6 已裝（主機板、機殼、電源、散熱）／L10 加裝（處理器、繪圖晶片、記憶體、硬碟、網路卡）。
  3. 測試流程圖：開機驗證 → 零件偵測 → 韌體版本檢查 → 網路與儲存測試 → 燒機與壓力測試 → 單台出貨或送 L11（標「可能包含，依廠商與專案而異」）。
  4. 比喻對照圖：交屋前建商通電試開關插座 ↔ 伺服器開機逐項測試。
  5. 三家分層定義對照表：技嘉／AMAX／Equus 對 L10 的寫法差異（取自已查出處，不加數字）。

## 私訊文章出處網址查核表（2026-12-04，依 scratchpad review/url_check_s03_s04.md 的 S-04 段）
| 網址 | 狀態 | 備註 |
|---|---|---|
| https://www.gigabyte.com/glossary/server-manufacturing-levels | 第二來源對照（/id/、/za/） | 四層、L10 定義、單獨出貨或進 L11、五項測試（may include）相符；頁面未明寫五項測試屬 L10；五類零件清單未驗到 |
| https://www.amax.com/server-manufacturing-levels-defined | 第二來源對照（amax.com/?p=3144、medium 轉載） | 相符：Level 10＝Full Server Assembly and Testing |
| https://channel.equuscs.com/services/integration/ | 第二來源對照（?p=9122） | 不符：Equus 的 Level 10 只有「測試」，組裝在前幾層（文章已改寫） |

### 12-04 夜 白名單開通後逐一點開（第二棒接手）
| 網址 | 狀態 | 原頁怎麼寫 | 處理 |
|---|---|---|---|
| https://channel.equuscs.com/services/integration/ | **已點開** | LEVEL 6 主機板入機殼並通電測試；LEVEL 7「CPU & RAM」含繪圖卡；LEVEL 8 儲存；LEVEL 9 網路卡；LEVEL 10 標題「Testing」，內文「Full assembly of server chassis with full system and component-level testing, OS/Firmware, and software integration, delivered as a fully-integrated server solution」 | ⚠️ **原寫「Level 10 只有測試、組裝在前幾層」不對**：L10 內文也含整機組裝。已改為「L10 標題寫測試、內容同樣是整機組裝與全系統測試；處理器、記憶體、繪圖卡放 Level 7（AMAX 放 Level 9）」，對照表結論、註腳、出處標題同步改 |
| https://www.amax.com/server-manufacturing-levels-defined | **已點開** | Level 10：Full Server Assembly and Testing（含作業系統與軟體整合） | 相符；AMAX 改為 6933 AMAX-KY 上市公司卡（見 S-03 post.md 同日更正） |
| https://www.gigabyte.com/glossary/server-manufacturing-levels | 打不開（站方 403） | — | 發文前需用一般瀏覽器點開 |

- 第 37 行「AMAX 查無台股代號」更正：AMAX 屬台灣上市 6933 AMAX-KY 集團（證交所公開資料），已補公司卡與 LOGO；Equus 仍為非上市。IG、Threads、念稿的 L10 寫法「各家寫法與範圍不完全相同」仍成立，不用改。
- legal_article.md 第 24 點的待核項目，結果以本表為準。
