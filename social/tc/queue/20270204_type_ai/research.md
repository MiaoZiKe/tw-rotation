# T-2 研調（semi-chain-analyst，12-11；WebSearch 摘要為主）

> 限制：本機網路只放行搜尋，docs.nvidia.com、tsmc.com、vertiv.com 等原文頁**抓不到**（WebFetch 名稱解析失敗），以下引句皆來自搜尋摘要，發文前請人工點開核對一次。
> 「來源」欄標註性質：官方＝公司自己發布；教材／學術＝論文或書；媒體＝報導。

| # | 念稿／畫面用法 | 結論（可畫、可念的寫法） | 來源（出版者、日期） | 信心 |
|---|---|---|---|---|
| 1 | s2「成千上萬個乘法加法」；乘加電路圖 | 神經網路層的前向傳播、梯度計算都直接表示成矩陣乘法；矩陣乘法由大量「乘了再累加」組成（tensor core 做的是點積／矩陣乘加）。可念「乘法加法」，不寫次數。 | ①NVIDIA 官方「Deep Learning Performance：Matrix Multiplication Background／Linear/Fully-Connected Layers」https://docs.nvidia.com/deeplearning/performance/dl-performance-fully-connected/index.html （講：前向、激活梯度、權重梯度「directly expressed as matrix-matrix multiplications」）②NVIDIA GTC 2020 s21929 簡報 https://developer.download.nvidia.com/video/gputechconf/gtc/2020/presentations/s21929-tensor-core-performance-on-nvidia-gpus-the-ultimate-guide.pdf （講：tensor core 加速點積、可視為矩陣乘；全連接層受惠）。注意：兩份同為 NVIDIA；「乘加」字面僅間接出現，教科書第二來源待補（建議 Goodfellow《Deep Learning》第 6 章或 Sze 等人 IEEE Proc. 2017「Efficient Processing of DNNs」，未查證，勿引用）。 | 中高（矩陣乘法＝高；「乘加」措辭＝中） |
| 2 | s3、s4 教授 vs 小學生 | CPU＝少數核心＋大快取、同時處理少數執行緒、擅長序列；GPU＝大量（數百至數千）核心、同時處理數千執行緒、擅長平行。比喻成立；「小學生只會簡單算術」是比喻，單顆 GPU 核心較簡單、較弱屬實。 | ①NVIDIA 部落格〈What's the Difference Between a CPU and a GPU?〉2009-12-16 https://blogs.nvidia.com/blog/2009/12/16/whats-the-difference-between-a-cpu-and-a-gpu （CPU「just a few cores with lots of cache… a few software threads」；GPU「hundreds of cores… thousands of threads simultaneously」）②AWS「The difference between GPUs and CPUs」https://aws.amazon.com/compare/the-difference-between-gpus-and-cpus/ （CPU 較少核心、循序；GPU 較多核心、平行）。③DigitalOcean 同旨。 | 高 |
| 3 | s6 封裝爆炸圖 | CoWoS＝台積電 2.5D 封裝：運算晶粒與 HBM 並排放在**矽中介層**上（中介層含高密度走線、可嵌深溝槽電容），再接合到封裝**載板**；載板底部為錫球。製程順序（WikiChip）：晶粒經微凸塊接合到中介層→減薄→做 C4 凸塊→切單→接合到載板。 | ①台積電 3DFabric CoWoS 頁 https://3dfabric.tsmc.com/english/dedicatedFoundry/technology/cowos.htm （講：2.5D、矽中介層、HBM 疊於其上；2012 年量產）②台積電「HPC Wafer Level System Integration」https://www.tsmc.com/english/dedicatedFoundry/technology/platform_HPC_tech_WLSI （講：矽中介層上高密度互連、HBM）③WikiChip「CoWoS」https://en.wikichip.org/wiki/cowos （講：微凸塊→中介層→載板的流程）。 | 高 |
| 3b | HBM 疊層細節 | HBM 由多顆 DRAM 晶粒垂直堆疊，下方有一顆**底層邏輯晶粒**，層間以**矽穿孔（TSV）＋微凸塊**連接；JEDEC 標準；一疊最多約 8～12 層（依世代）。畫 8 層即可，不標世代、不標容量。 | ①Wikipedia「High Bandwidth Memory」（引 JEDEC，2013 採標）②IEEE 論文摘要（SK hynix HBM3，JSSC 2023-01）：核心 DRAM 晶粒疊在 base logic die 上、以 TSV 連接，HBM3 最多 12 層③Siemens EDA 部落格 2026-04-24 https://blogs.sw.siemens.com/semiconductor-packaging/2026/04/24/hbm3e-hbm4-ic-design-guide/ （HBM4 仍用微凸塊）。 | 高 |
| 4 | s7 冷板 | 直接晶片液冷（direct-to-chip）：冷板貼在晶片上，冷卻液流經板內**微流道**吸熱；溫熱液體經歧管回**冷卻分配單元（CDU）**，CDU 內熱交換器把熱交給另一側（設施水）再往室外排；冷卻液再以泵送回。入口冷、出口熱。 | ①Vertiv 教育文章「Understanding direct-to-chip cooling in HPC infrastructure」https://www.vertiv.com/en-us/about/news-and-insights/articles/educational-articles/understanding-direct-to-chip-cooling-in-hpc-infrastructure-a-deep-dive-into-liquid-cooling （CDU 泵出冷液、收回熱液、熱交換器排熱）②Supermicro 液冷元件資料表 https://www.supermicro.com/solutions/datasheet_Liquid_Cooling_Components.pdf （歧管供液給每台伺服器並收回熱液到 CDU）③NSF 學術論文（par.nsf.gov purl/10529800 等）：微流道冷板高熱傳係數。皆廠商／學術，非獨立測試。 | 高（原理）；中（念稿「用水」） |
| 5 | s7 供電電路圖 | 多相降壓（multiphase／interleaved buck）是 12V VRM 最常見方案之一：各相相位錯開、輪流導通，降低輸出漣波；資料中心趨勢是 48V（或 54V）配電減少線損，常見兩段式 48V→12V→約 1V，或直接 48V→1V。「核心電壓約 1V 以下」屬一般說法，念稿不報數字，只畫 12V 輸入、輸出標「低電壓」。 | ①TI「Multiphase solutions: processor core power」https://ti.com/power-management/multiphase.html （自然交錯、相間電流平衡）②Analog Devices「Simplify your data center's 48V-to-12V power conversion」https://www.analog.com/en/resources/technical-articles/simplify-your-data-centers-48vto12v-power-conversion.html （四相交錯降低漣波）③Princeton 論文 Chen review 2023 https://swh.princeton.edu/~minjie/files/chen-review-2023.pdf （多相降壓為廣用 12V VRM；48V 配電降 I²R）。實機佐證：Tom's Hardware 2022 報導 H100 SXM5 模組供電為 29 顆大電流電感，每顆接 2 個功率級。 | 高 |
| 6 | s8「量身訂做…針對自己的用途設計」 | 雲端大廠為自己的負載自研 AI 專用晶片（ASIC）趨勢屬實。「更省電」有定性說法（固定功能晶片在其專屬運算上效率較高、但彈性較低），但數字多為廠商自述、且比較對象常是舊款 GPU → **念稿維持「針對自己的用途設計」，不寫省電。** | ①Tom's Hardware〈The custom AI ASIC state of play〉2026-05 https://www.tomshardware.com/tech-industry/semiconductors/custom-ai-asics-examined-from-broadcom-to-mtia （大廠為自家負載造專用晶片；ASIC 對特定運算較有效率、換來彈性較低）②HCLTech「Generative AI and custom silicon」https://www.hcltech.com/trends-and-insights/generative-ai-purpose-built-custom-silicon （purpose-built）③HPCwire 2026-08-18 https://www.hpcwire.com/2026/08/18/whats-hot-now-custom-ai-chips/ 。 | 高（趨勢）；省電＝低，不寫 |
| 7a | s9 世芯 | 世芯＝台積電 OIP 夥伴；自述專注 HPC／AI ASIC，服務一線系統與雲端服務公司，含先進封裝；2025 年 HPC／AI ASIC 占營收 83%（公司公布的結果，不念數字）。 | ①台積電 OIP 世芯頁 https://www.tsmc.com/dedicatedFoundry/oip/value_chain_aggregator_alchip ②世芯 Q4／FY2025 財報新聞稿（semiwiki 轉載 https://www.semiwiki.com/forum/threads/alchip-technologies-reports-q4-and-2025-fy-financial-results.24811/ ；公司說雲端客戶轉向客製晶片）③數位時代 https://www.bnext.com.tw/article/90634/3661-3443-2454-ai 。客戶名稱媒體有報導，公司未公開 → 不寫。 | 中高 |
| 7b | s9 創意 | 創意＝台積電 OIP 夥伴；提供 HBM3／HBM3E 控制器與 PHY、GLink-2.5D 等 IP，及 2.5D／3D 封裝平台；2024-09 公司新聞稿稱其 3nm HBM3E IP 被「某主要雲端服務商（CSP）與數家 HPC 公司」採用（**是 IP，不是整顆晶片**）；整顆 AI ASIC 專案的客戶只見媒體傳聞，公司未證實。 | ①台積電 OIP 創意頁 https://www.tsmc.com/english/dedicatedFoundry/oip/value-chain-alliance/guc ②TrendForce 2024-09-25 轉載創意新聞稿 https://www.trendforce.com/news/2024/09/25/news-guc-announces-hbm3e-ip-adoption-by-multiple-csps-and-successful-collaboration-with-micron/ ③數位時代 https://www.bnext.com.tw/article/90634/3661-3443-2454-ai （報導，客戶為傳聞）。 | 中（創意的「整顆晶片」）；高（提供 ASIC 設計服務與 IP） |
| 7c | LOGO | 兩家**已入檔**：`/home/user/ai-mp4/public/logos/guc.png`（官網 https://www.guc-asic.com/dist/assets/img/other/policy_logo_570x145.png）、`/home/user/ai-mp4/public/logos/alchip.svg`（官網 https://www.alchip.com/dist/assets/img/logo.svg），皆 IC-9 12-11 從官網下載、未改色未重畫（見 videos/tech-ic-massprod/assets.md）。Wikimedia Commons 搜尋無確認的原檔（HandWiki 提到 File:Alchip Logo.svg，Commons 本體未證實）→ 不另找。T-2 直接沿用，Brand.tsx 的 LOGOS 已登記 guc、alchip 即可。 | 實查檔案存在（ls，12-11）；assets.md | 高 |
| 8 | s8 光纖 | 光在**纖芯**（折射率較高）與**包層**（較低）界面發生全反射被導引；超過臨界角的光線留在纖芯，只有在接受角錐內入射的光被導引；彎曲、散射、吸收會造成損耗。畫鋸齒反射即可（多模畫法）；單模則為窄芯，畫成近直線＋標「單模」亦可，擇一不混。外被（塗層／護套）不導光。 | ①IEEE Technology Navigator「Optical fiber」https://technav.ieee.org/topic/optical-fiber/ （核心約 1.46／包層約 1.45 的示例折射率；Snell 定律）②Wikipedia「Optical fiber」③arXiv physics/0405053（教學論文：TIR、Tyndall 1870 水柱實驗）。 | 高 |
| 9 | s10 冷熱通道 | 伺服器進風面朝**冷通道**、排風面朝**熱通道**：冷空氣由冷通道進機櫃前面→穿過設備→由機櫃後面排到熱通道；圍堵（門、側板、頂板）避免熱氣回流到機櫃頂部。畫法：冷通道藍箭頭由前方進、熱通道橘箭頭由後方出，兩列機櫃背對背、面對面交替。 | ①ENERGY STAR「Containment enclosures」https://www.energystar.gov/products/data_center_equipment/16-more-ways-cut-energy-waste-data-center/containmentenclosures ②TechTarget「Hot/cold aisle」https://searchdatacenter.techtarget.com/definition/hot-cold-aisle ③美國專利 US 9072193（空氣由冷通道經設備到熱通道）。 | 高 |

## 念稿逐句檢核
| 念稿 | 判定 | 建議 |
|---|---|---|
| 「一次要做成千上萬個乘法加法」 | 可念（量級形容，非數字主張） | 維持 |
| 「一般處理器像幾位教授…顯示卡晶片像一操場的小學生」 | 可念 | 維持（比喻；畫面標「比喻」） |
| 「旁邊疊著高頻寬記憶體，封在同一塊底座上」 | 可念。嚴格說 HBM 是自己「疊」多層，與運算晶粒「並排」；念稿的「疊著」指 HBM 本身多層，**畫面務必畫並排在中介層上，不能畫成疊在晶粒上** | 維持；若怕誤解可改「旁邊並排著高頻寬記憶體」（字數不增） |
| 「還要用水把熱帶走」 | 液冷＝冷卻液（多為水加添加劑）；並非所有加速卡都用 | 建議「還要用液體把熱帶走」（字數同）；若堅持「水」，畫面寫「冷卻液」 |
| 「有些雲端服務商乾脆量身訂做，只做 AI 的晶片，針對自己的用途設計」 | 可念；沒有寫省電，符合 | 維持 |
| 「台灣的創意電子、世芯，就在幫雲端服務商設計這種晶片」 | 世芯：公司自述服務雲端客戶（中高）；創意：公司公開只確定 IP 被雲端服務商採用，整顆晶片為媒體傳聞（中） | 建議改「台灣的創意電子、世芯，提供這類晶片的設計服務」，不指名客戶身分，最安全 |
| 「可是幾千顆晶片同時搶電，電壓怎麼穩住？」 | 懸念句，非事實主張 | 維持 |

## 不可主張
- 不寫市占、排名、龍頭、股價、算力倍數、功耗與電壓數字。
- 不點名雲端客戶；不寫台積電持股創意／世芯的比例（創意只可說「台積電轉投資」，本片不念）。
- NVIDIA 不念、不放 LOGO；模組外觀畫通用「OAM／SXM 類」，不貼 NVIDIA 標誌或型號。
- 「訂製晶片更省電」查不到獨立數據，不寫。

## 你沒問到、但我撞到
- 乘加的教科書第二來源本機查不到，只有 NVIDIA 兩份；若要升「高」，請人補 Goodfellow 或 Sze 論文頁碼。
- SXM 是 NVIDIA 專有外型；OAM 是 OCP 開放規格（NVIDIA 的 HGX 底板規格已貢獻給 OCP）。兩者不是同一回事，物件表不要把 SXM 標成 OAM。
