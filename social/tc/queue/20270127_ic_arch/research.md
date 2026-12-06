# IC-3 電路藍圖 查證紀錄（2026-12-05／06，WebSearch，只引搜尋摘要）

| # | 主張（念稿用法） | 第一來源 | 第二來源 | 信心 |
|---|---|---|---|---|
| 1 | 畫藍圖第一步是把晶片分成功能區塊（分區），由架構師決定 | Perforce〈Design partitioning〉https://www.perforce.com/blog/mdx/design-partitioning（把 SoC 拆成較小的功能區塊） | 劍橋大學 SoC 設計模式〈H/W Design Partition〉https://www.cl.cam.ac.uk/~djg11/socdam-patterns-hls-touchstones/soc-design-patterns/sp3-partition/zhpf1ebe4b1b.html（分區階段由系統架構師決定處理器與硬體區塊） | 高 |
| 2 | 用硬體描述語言寫的是電路「該做什麼」，之後由軟體轉成實際的閘與連線（合成） | 新思科技〈什麼是 RTL 設計〉https://www.synopsys.com/zh-tw/glossary/what-is-register-transfer-level-design.html | 新思科技〈什麼是合成〉https://www.synopsys.com/zh-tw/glossary/what-is-synthesis.html；美國專利 6487698（RTL 以資料在暫存器間流動描述，模擬後再合成） | 高（兩頁同一家公司，另以專利文件補第三來源） |
| 3 | 處理器核心、USB 等很多晶片都要的區塊可以付授權費買現成（矽智財），通常已驗證 | SemiWiki〈Semiconductor Interface IP wiki〉https://semiwiki.com/wikis/semiconductor-ip-wikis/semiconductor-interface-ip-wiki/（USB、PCIe、DDR 等介面 IP） | Design & Reuse USB PHY 目錄 https://www.design-reuse.com/ip/116-interface-controller-phy-ip/usb/usb%20phy/；SemiWiki〈Semiconductor IP wiki〉（可重複使用、預先驗證的設計） | 高 |
| 4 | 買哪些區塊要在規劃／分區時決定；買來的區塊接口（匯流排）要相容 | Cadence 部落格〈make vs buy vs re-use〉https://community.cadence.com/cadence_blogs_8/b/fv/posts/how-will-high-level-synthesis-affect-the-make-vs-buy-vs-re-use-decision（SoC 規劃時決定自製或購買） | SemiWiki 晶心科演講整理 https://semiwiki.com/ip/andes-technology/364460-navigating-soc-tradeoffs-from-ip-to-ecosystem/（選處理器 IP 要看匯流排相容 AXI／AHB） | 中高（「格局要配合它」是我們的白話整理） |
| 5 | 晶心科：賣 RISC-V 處理器核心的矽智財公司（台股 6533） | 科技新報 2019-08-26 https://technews.tw/2019/08/26/andes-technology-devours-arm-market/ | SemiWiki 晶心科公司頁 https://semiwiki.com/wikis/company-wikis/andes-technology-wiki；官網 https://www.andestech.com/en/ | 高 |
| 6 | 力旺：賣嵌入式非揮發性記憶體矽智財，用途含存識別／加密資料、參數設定（台股 3529，上櫃） | 力旺官網 https://www.ememory.com.tw/（發文前開一次確認；原引鉅亨網個股頁，法遵 12-06 必改 1 撤下） | Design & Reuse〈Quantum tunneling mechanism in NeoFuse〉https://www.design-reuse.com/articles/49296/quantum-tunneling-mechanism-in-neofuse.html（存程式碼、識別或加密資料、時序與參數設定） | 高 |

## 對草稿的更正
- 草稿「連接 USB、接記憶體這些區塊……台灣的力旺、晶心科就在賣這種區塊」會讓人以為力旺賣 USB／記憶體介面。查證：力旺賣的是晶片內部存少量資料（金鑰、設定值）的記憶區塊，晶心科賣處理器核心。念稿改成各講各的。
- 草稿「接記憶體」改為不提（避免和力旺的「記憶區塊」混淆）。

## 不寫
- 授權費怎麼收、權利金比例（本集規定不重講）；晶心科授權張數、營收占比、「全球前三」（排名詞）；力旺「領導地位」；任何製程奈米數；股票代號只放文章、不上片。
- 樂高只當比喻物（上游總覽已用過）。
