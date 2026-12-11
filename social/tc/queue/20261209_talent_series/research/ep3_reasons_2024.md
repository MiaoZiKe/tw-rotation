# EP3（AI 新世代，2023→2024）原因→結果查證

查證日：2026-12-11（台北）。改版原因：Andy 12-11 退件「晶圓代工 設備商 AI Server 為何明明是 AI爆發需求，你寫的內容都不是」。上一版比 2022→2023（寒冬年，多數下滑，見 `ep3_reasons.md`），AI 爆發反映在 2024 年，本版一律改比 2023→2024。

方法：WebSearch（standard），摘要只當線索；營收以「2024 全年合併營收 vs 2023」為準。信心：高＝兩個以上獨立來源數字一致（或公司官方）；中＝單一次級來源（多為科技新報月營收快訊、財經媒體）；低＝推論或來源未明載。原因欄與數字欄分開標信心。

薪資與人數＝`docs/marketing/channels/tc/data/nonmgr_salary_tech_2019_2025.csv`（證交所／櫃買非主管全時員工薪資公開資料，med÷10＝萬元）。

## A. 圖上原因句（每家一行「原因 → 結果」）

★＝AI 伺服器／AI 晶片相關（IC 設計頁）。

### IC 設計前八名

| 公司 | 原因 → 結果（圖上原句） | 2024 營收（vs 2023） | 數字信心 | 原因信心 | 來源 |
|---|---|---|---|---|---|
| 信驊★ 5274 | AI 伺服器 BMC 量價齊升 → 營收增 106% | 64.6 億，+106.3%；BMC 貢獻逾 61 億、占逾 95%；BMC 出貨 1,692.5 萬顆、+109% | 高（兩家一致） | 中（GB200 內 BMC 用量與單價提升；AI 伺服器占比公司估 15%、法人估 13%） | https://www.ctee.com.tw/news/20250107700063-439901 ；https://vocus.cc/article/67ce711cfd8978000164428b ；https://uanalyze.com.tw/articles/689349369 |
| 瑞昱 2379 | 客戶回補庫存、網通回溫 → 營收增 19% | 1,133.94 億，+19.1%；EPS 29.82 | 高（technews＋口袋） | 中（Q1 法說：PC 晶片訂單增加、中國網通客戶重新備貨；非 AI 主因） | https://finance.technews.tw/2025/01/08/rt-2379-202412-financial-report/ ；https://www.pocket.tw/school/articles/5236/ ；https://uanalyze.com.tw/articles/925564406 |
| 祥碩 5269 | USB4 普及、AMD 平台 → 營收增 26% | 80.81 億，+26.2% | 中（technews；前 11 月 +29.7% 吻合） | 中（USB4 標配化、大客戶 AMD 市占提升；非 AI 主因） | https://finance.technews.tw/2025/01/09/asmedia-5269-202412-financial-report/ ；https://tw.stock.yahoo.com/news/%E5%8D%8A%E5%B0%8E%E9%AB%94-%E5%8F%97%E6%83%A0usb4%E6%99%AE%E5%8F%8A-%E7%A5%A5%E7%A2%A9%E7%87%9F%E9%81%8B%E7%9C%8B%E4%BF%8F-015046249.html |
| 群聯★ 8299 | AI 帶動企業級 SSD → 營收增 22% | 589.36 億，+22%（歷史第三高） | 高（公司新聞稿＋technews） | 中（法說：生成式 AI 儲存需求推動企業級 SSD Pascari；aiDAPTIV+） | https://www.phison.com/images/ir_financial_report/20250110%20群聯電子新聞稿%20-%20群聯電子2024年12月份營收公告_中文_Official.pdf ；https://finance.technews.tw/2025/01/10/phisons-revenue-in-2024-will-increase-by-more-than-20-year-on-year-reaching-the-third-highest-in-history ；https://finance.technews.tw/2024/11/08/phisons-third-quarter-financial-results/ |
| 聯發科 2454 | 旗艦手機晶片回升 → 營收增 22% | 5,305.86 億，+22.4%（歷史次高） | 高（technews＋ctee/bnext） | 中（手機回溫；AI 主要表現在邊緣 AI 裝置，非資料中心） | https://finance.technews.tw/2025/01/10/mediateks-revenue-in-2024-hits-second-highest-record/ ；https://www.bnext.com.tw/article/82220/mediatek-earnings-call-2024-q4 |
| 創意★ 3443 | AI 案流片遞延 → 營收減 4.6% | 250.44 億，−4.56%；EPS 25.75 | 高（technews＋ctee） | 中（法人：Q4 兩個 AI 案，一個遞延到 2025 Q1、一個轉先進製程；消費電子疲弱） | https://finance.technews.tw/2025/01/06/guc-3443-202412-financial-report/ ；https://www.ctee.com.tw/news/20250107700067-430501 |
| 智原★ 3035 | 量產案庫存調整 → 營收減 8% | 110.6 億，−7.5%～−8%（取位不同）；EPS 4.04；量產營收 72.6 億 −18%，IP 與 NRE 創新高 | 高（technews＋鉅亨） | 高（公司說明） | https://technews.tw/?p=1347485 ；https://m.cnyes.com/news/id/5869488 |
| M31 6643 | 晶圓廠開案延後 → 營收減 8% | 約 14.8 億，−8.15%（首次衰退）；EPS 3.05 | 中（Yahoo／理財周刊同一報導；公司 Q4 新聞稿佐證 Q4 −36.9%） | 中（晶圓廠客戶貢獻年減逾五成） | https://tw.news.yahoo.com/m31-ai%E8%BB%8A%E7%94%A8%E9%9B%99%E5%BC%95%E6%93%8E-2%E5%A5%88%E7%B1%B3%E5%8A%A9%E6%94%BB%E7%87%9F%E6%94%B6%E6%8B%9A%E6%96%B0%E9%AB%98-074014338.html ；https://blog.fugle.tw/post/earnings-call-6643-2025-03-19 |


### 晶圓代工與封測五家

| 公司 | 原因 → 結果 | 2024 營收 | 數字信心 | 原因信心 | 來源 |
|---|---|---|---|---|---|
| 台積電 2330 | AI 晶片投片、CoWoS 擴產 → 營收增 34% | 2 兆 8,943 億，+33.9%（新高）；AI 加速器約占 15% | 高（官方＋多家） | 高（魏哲家：2024 AI 需求強勁） | https://finance.technews.tw/2025/01/10/tsmcs-revenue-in-2024-will-reach-nearly-nt2-9-trillion-setting-a-new-record/ ；https://finance.ettoday.net/news/2889843 ；https://www.bnext.com.tw/article/82042/tsmc-earnings-call-2024-q4-qa |
| 日月光 3711 | AI 先進封測營收翻倍 → 營收增 2.3% | 5,954.1 億，+2.3%（次高）；先進封測逾 6 億美元（2023 約 2.5 億） | 高（technews＋天下） | 高（公司說明） | https://finance.technews.tw/2025/01/10/ase-fr-2024/ ；https://www.cw.com.tw/article/5136080 |
| 力成 6239 | 記憶體回溫、投資 HBM → 營收增 4.1% | 733.15 億，+4.1% | 中（technews；2025 年 749.29 億 +2.2% 回推吻合） | 低～中（2024 資本支出上修到 150 億、其中 60 億投 HBM；HBM 對 2024 營收貢獻查無） | https://finance.technews.tw/2025/01/08/pti-6239-202412-financial-report/ ；https://blog.fugle.tw/post/earnings-call-6239-2024-09-05 |
| 京元電 2449 | AI GPU 測試訂單增 → 營收增 12% | 268.56 億，+11.9%；2024 年 12 月 AI 與 HPC 占營收約 25% | 中（technews；前 11 月 +11.3% 吻合） | 中（自製預燒爐，為輝達 GPU 主要測試夥伴） | https://finance.technews.tw/2025/01/07/kyec-2449-202412-financial-report/ ；https://statementdog.com/news/11643 ；https://money.udn.com/money/story/5607/9860611 |
| 聯電 2303 | 少吃 AI，靠 22/28 奈米 → 營收增 4.4% | 2,323.03 億，+4.39%；淨利 −22.6% | 高（technews×2＋Taiwan News） | 高（公司：22/28 奈米營收 +15%） | https://finance.technews.tw/2025/01/07/umcs-2024-revenue-hits-record-high/ ；https://technews.tw/?p=1349312 |

### 台廠設備五家（CoWoS／AI 相關）

| 公司 | 原因 → 結果 | 2024 營收 | 數字信心 | 原因信心 | 來源 |
|---|---|---|---|---|---|
| 旺矽 6223 | AI、高速傳輸探針卡 → 營收增 25% | 101.71 億，+24.85%（連 7 年新高）；EPS 24.42 | 高（鉅亨＋Yahoo） | 高（公司：垂直式探針卡需求，由 AI 與高速傳輸驅動） | https://m.cnyes.com/news/id/5897985 ；https://tw.stock.yahoo.com/news/%E5%8D%8A%E5%B0%8E%E9%AB%94-%E6%97%BA%E7%9F%BD2024%E5%A4%A7%E8%B3%BA2-4%E8%82%A1%E6%9C%AC-%E9%85%8D%E6%81%AF16%E5%85%83-%E9%9B%99%E5%89%B5%E6%96%B0%E9%AB%98-233213371.html |
| 萬潤 6187 | CoWoS 擴產設備出貨 → 營收年增 3.59 倍 | 55.34 億，年增 3.59 倍（媒體原文用語）；前三季 39.37 億、年增 3.71 倍 | 中（工商時報兩篇） | 高（客戶擴增先進封裝產能） | https://www.ctee.com.tw/news/20250108700879-430201 ；https://www.ctee.com.tw/news/20250116701142-430201 |
| 京鼎 3413 | 應材設備訂單回升 → 營收增 26% | 164.54 億，+26.1%（2023：130.51 億，−12.07%） | 高（technews；2025 年 208.41 億 +26.66% 回推吻合） | 低（最大客戶應材占 8～9 成；2024 成長原因公司說明查無，下半年月增明顯為推論） | https://finance.technews.tw/2025/01/06/fiti-3413-202412-financial-report/ ；https://uanalyze.com.tw/articles/345835408 |
| 辛耘 3583 | CoWoS 濕製程設備出貨 → 營收增 40% | 約 96.88 億，+40%（2023：69.11 億） | 中（天下「96.8 億、成長超過四成」＋Yahoo 股市 2025 年累計回推 96.88 億） | 高（濕製程為 CoWoS 必要設備，自製設備出貨創高） | https://www.cw.com.tw/article/5134117 ；https://tw.stock.yahoo.com/quote/3583/revenue |
| 弘塑 3131 | CoWoS 機台年底交貨 → 營收增 15% | 40.73 億，+14.9%；12 月 +88.9% | 中（technews；前 11 月＋12 月加總吻合） | 中（天下：靠 CoWoS 大爆發） | https://finance.technews.tw/2025/01/09/gptc-3131-202412-financial-report/ ；https://blog.104.com.tw/gptc-tw |

### AI 伺服器五家

| 公司 | 原因 → 結果 | 2024 營收 | 數字信心 | 原因信心 | 來源 |
|---|---|---|---|---|---|
| 技嘉 2376 | AI 伺服器出貨放量 → 營收增 94% | 約 2,651 億，+93.85%；EPS 15.03 | 中（technews 一家；前三季 +118% 佐證） | 高（Q1 法說：伺服器占 52.5%、其中 AI 機種逾 7 成；H100、H200 帶旺） | https://finance.technews.tw/2025/04/11/gigabyte-2024-earnings/ ；https://blog.fugle.tw/post/earnings-call-2376-2024-05-16 ；https://ec.ltn.com.tw/article/breakingnews/4674892 |
| 廣達 2382 | AI 伺服器、GB200 小量出貨 → 營收增 30% | 約 1.4 兆，+29.8%（新高）；EPS 15.49 | 高（自由＋工商） | 高 | https://ec.ltn.com.tw/article/breakingnews/4917179 ；https://www.ctee.com.tw/news/20250109700037-430502 |
| 鴻海 2317 | AI 伺服器拉貨 → 營收增 11% | 6 兆 8,599 億，+11.37%（新高） | 高（technews＋法說） | 高（公司：雲端網路成長來自 AI 雲端產品拉貨） | https://finance.technews.tw/2025/01/05/foxconn-2024/ ；https://www.bnext.com.tw/article/83416/foxconn-annual-report-2025-ai |
| 緯創 3231 | AI、通用伺服器跳升 → 營收增 21% | 約 1.04～1.05 兆，+21%～21.8%（取位不同）；EPS 6.11 | 高（自由＋中央社） | 高（董事長：AI 與通用伺服器跳躍式成長） | https://ec.ltn.com.tw/article/breakingnews/4925653 ；https://news.cnyes.com/news/id/5871819 |
| 緯穎 6669 | 雲端 AI 與通用伺服器 → 營收增 49% | 3,605.41 億，+49%（新高）；Q4 +97.5%；EPS 126.57 | 高（technews＋富果） | 高（公司說明） | https://finance.technews.tw/2025/01/08/wiwynn-fr-2024q4/ ；https://blog.fugle.tw/post/earnings-call-6669-2025-03-07 |

## B. 第 2、3、4 頁用的數字

| 項目 | 內容 | 信心 | 來源 |
|---|---|---|---|
| ChatGPT 上線 | 2022-11-30，OpenAI | 高（常識級，多家） | 舊檔 `ep3_reasons.md` |
| GPU 由台積電代工、CoWoS 封裝；台廠組 AI 伺服器 | 輝達 Blackwell（GB200）採台積電 CoWoS；運算主板鴻海、緯創；廣達、緯穎組伺服器 | 高 | https://www.bnext.com.tw/article/79792/trendforce-ai-server ；https://technews.tw/2024/08/13/blackwell-gpu/ ；https://www.bnext.com.tw/article/77266/tsmc-cowos-ai |
| 雲端大廠是輝達大客戶 | 雲端服務商約占輝達資料中心營收一半（FY25 Q3）、四成多（FY25 Q1） | 高（輝達法說） | https://nvidianews.nvidia.com/news/nvidia-announces-financial-results-for-third-quarter-fiscal-2025 ；https://investing.com/news/stock-market-news/earnings-call-nvidia-reports-record-revenue-optimistic-on-ai-and-networking-93CH-3454513 |
| 2024 台灣出口 | 4,750.7 億美元，+9.9%（次高）；資通與視聽 1,325 億美元、+59%；對美 +46.1% | 高（財政部，多家一致） | https://finance.technews.tw/2025/01/09/last-year-exports-hit-the-second-highest-level-in-history/ ；https://www.thenewslens.com/article/247499 |
| 緯穎非主管員工 | 2,895 → 4,210 人（+45.4%）；薪資中位數 91.0 → 77.4 萬（−15%，大量新進人員拉低中位數為推論） | 高（CSV） | CSV |
| 台積電非主管員工 | 64,614 → 68,647 人（+6.2%） | 高（CSV） | CSV |
| 信驊非主管薪資中位數 | 292.3 → 400.4 萬（+37%） | 高（CSV） | CSV |

### 輝達資料中心季營收（億美元；FY＝輝達會計年度，圖上以結束月份所在日曆季標示）

| 圖上標籤 | 輝達會計季 | 季末 | 億美元 | 核對 | 來源 |
|---|---|---|---|---|---|
| 23Q1 | FY24 Q1 | 2023/4 | 42.8 | 符 | 舊檔 `ep3_reasons.md` C 節 |
| 23Q2 | FY24 Q2 | 2023/7 | 103.2 | 符 | 同上 |
| 23Q3 | FY24 Q3 | 2023/10 | 145.1 | 符 | 同上 |
| 23Q4 | FY24 Q4 | 2024/1 | 184.0 | 符 | 同上 |
| 24Q1 | FY25 Q1 | 2024/4 | 226 | 符（22.6B，季增 23%、年增 427%） | https://nvidianews.nvidia.com/news/nvidia-announces-financial-results-for-first-quarter-fiscal-2025 |
| 24Q2 | FY25 Q2 | 2024/7 | 263 | 符（26.3B，季增 16%、年增 154%） | https://nvidianews.nvidia.com/news/nvidia-announces-financial-results-for-second-quarter-fiscal-2025 |
| 24Q3 | FY25 Q3 | 2024/10 | 308 | 符（30.8B，季增 17%、年增 112%） | https://nvidianews.nvidia.com/news/nvidia-announces-financial-results-for-third-quarter-fiscal-2025 |
| 24Q4 | FY25 Q4 | 2025/1 | 356 | 符（35.6B，季增 16%、年增 93%；全年 1,152 億） | https://nvidianews.nvidia.com/news/nvidia-announces-financial-results-for-fourth-quarter-and-fiscal-2025 |

兩年比：23Q1 42.8 → 24Q4 356，約 8.3 倍。

## C. 查無／待補

- 京鼎 2024 成長原因：公司說明查無，圖上「應材設備訂單回升」依「應材占營收 8～9 成」與下半年月營收大增推論，原因信心低。
- 力成 HBM 對 2024 營收的貢獻：查無，只查到 2024 資本支出 150 億中 60 億投 HBM。
- 技嘉 2024 全年 AI 伺服器占比：查無（只有 Q1「伺服器 52.5%、其中 AI 逾 7 成」）。
- 廣達、鴻海 AI 伺服器單獨營收：查無。
- 京元電 2024 年輝達營收占比：查無。
- 祥碩、瑞昱、聯發科 2024 成長非 AI 主因，圖上照實寫（不加★）。
- 雲端大廠 LOGO：repo 無微軟、Google、亞馬遜、Meta LOGO，第 2 頁第 5 步只寫「美國雲端大廠」不點名，因此不需 LOGO。
