# ai_review（2026-12-09）第 4 篇 v3 內頁

- **沒有 AI 生成圖**：2～10 頁全部由 `../research/inner_v3_ep4.py` 用底稿數字以程式繪製（共用元件 `../research/inner_v3_kit.py`，未修改）；第 1 頁為 Andy 選定的封面 v15 原檔複製。總結頁階段圖示沿用封面同一組 Andy 提供的原圖，只換顏色、不改形狀。
- **LOGO**：OpenAI 用 `logo_user/openai_hi_andy.png`、AI Agent（Dot）用 `logo_user/dot_hi_andy.png`（Andy 原圖，未改）；鴻海、奇鋐、雙鴻、台積電、緯穎、聯發科、漢唐、廣達、台達電、群光用 `data/logos`（或 `logo_src`）既有 PNG；DeepSeek、輝達無可用 PNG，依規則用名字標。精成科無 LOGO，已整列刪除。
- **色系**：與封面 v15、第 1 篇 v3 一致；上升藍、下降灰，全篇無紅綠；橘只用在 EP 膠囊、重點節點、箭頭、重點數字（19.3 萬、3,190 萬個）、總結篇框與 CTA。
- **程式自檢（`overlap_report.json`）**：10 張內頁（含 B 版備用頁）重疊 0、最小字級 30、每頁數字 ≤6、內容在安全區內、頂層區塊間距 ≥16；任一項不過 `save()` 直接中止。
- **人工檢視**：`contact_sheet.jpg` 看過全部；全尺寸看過 P2、P3、P7、P10。
- **用字限制已落實**：Sora 只寫「曾上線」（過去式），未強調關閉；AI Agent 發表日標「日期查無」；液冷滲透率、CoWoS 產能未上圖；AI 相關職缺 7.1→9.9 萬（中偏低）未上圖；減招不寫成 AI Agent 造成，只寫「同期」與 104 用語「位移效應」；預估一律標「預估」；圖上無出處框。
- **未做 art-director 正式複審**（本稿由製作者自審）；排程前需 art-director 審過再改本檔。
