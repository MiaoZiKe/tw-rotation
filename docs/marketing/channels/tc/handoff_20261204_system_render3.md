# 系統廠渲染第三棒交接（2026-12-04，session_018gakVSb7eMWCS5gnTf2UaP）

上級：頻道②主對話第五棒 session_018gakVQsiycWdcDpfuEs3vt（12-04 17:19 起；前任第四棒 …VRM6219hfw8Kw1c8MQ、…VTjKYJQPQXVGG4Uvzy）。前一棒：handoff_20261204_system_render2.md。

## 已完成（12-04 台北約 16:30）
- 上游 v7 第二棒 session_018gakVTaXhk89kMVnRvFm41 已同步參數（AI-Mp4 claude/tech-upstream-v7 d4732de，`videos/tech-upstream/v7-pron/sample-s7/params.md`）。
- 系統廠今日唯一 1 次額度已用：S-01 幕4 整句試聽（正式念稿真句，方案 B「第一類」）＋正式後處理。成品在 AI-Mp4 claude/tech-system-overview **848a8e1** `videos/tech-system-overview/v7-pron/sample-s4/`（params.md 有完整量測）。
- 量測：f0 中位 137.1、IQR 59.0、重心 1522 Hz（基準約 118／51／0.8–1.4 kHz）；單句 f0 偏高屬預期，看整支。
- 字速：發聲區段 4.08 字／秒，比規劃段內 4.65 慢約 12%；推估整支含停頓約 3.61，過不了 v7 關卡 3.95（atempo 1.05 也只 3.80）。與上游同一風險，等上游整支第 1 抽實測再定對策。
- 人耳短檔：`s4-clip-第一類.wav`、`s4-clip-廣達仁寶.wav`，已交上級轉 Andy。

## 待辦（明天，台北 16:00 額度重置後；每日總量 ≤7，上游優先）
1. 先看上游整支第 1 抽字速結論，再決定系統廠提示詞／hold 對策。
2. （已完成 12-04）兩集念稿「種」改方案 B：S-01 062e510、S-02 5432e2a（genscript.py、script.json、_tts.txt）。S-01 比喻卡標題同步改「第一類／第二類」；S-02 畫面標籤「100 多種組合（輝達說法）」照 script.md 保留（兩項第四棒 12-04 16:23 裁定同意；重配重排渲染後要截 S-01 比喻卡給第四棒）。storyboard／timeline／tts-manifest 仍是舊字，重配時由流程重產。
3. 兩集試配（pron-trial 系統廠版）；Andy 點頭讀音短檔前不跑整支。
4. 全程：畫面定版不動（S-01 全過、S-02 8d30b78），status draft，不發文、不改排程。

## 12-04 17:45 自查補做（第五棒要求對照 video_rules／lessons）
- 樣本補逐字對齊：60／60、信心 0.956；低分「一」「寫」「替」已切人耳短檔（AI-Mp4 S-01 分支 sample-s4/，最新 commit 見 ls-remote）。
- 音高 137 Hz 超出聲音第 1 條 112～126：整支一律走 tts-pitch-take／tts-gate-take 門檻。
- 明天試配已備好：AI-Mp4 claude/tech-system-refdesign 1e60af3 `videos/tech-system-refdesign/v7-pron/`（cand-r1／r2、toneWatch-system.json、README 執行步驟，2 次請求）。
- 外商念名比對（規劃第 4 節）：S-01 畫面公司名＝廣達、仁寶、鴻海，S-02＝輝達、華碩、技嘉，全都有念；MGX／HGX 為英文縮寫只放標籤不念（聲音第 18 條）；無 Grace、英特爾、超微、蘋果。外商卡 ≥2.5 秒待重配後 pace-check。

## 第五棒 12-04 17:34 裁定
- 音高門檻採 lessons #96 金手指 126–136 Hz（晚於 video_rules 112–126），照 tts-pitch-take 正式路徑配。審片門檻 9.0。
- 明天固定順序：上游 v7 未完成抽 → S-01 → S-02 → S-03 B 版 → S-04；每支過關即停。

| 順序 | 項目 | 預估請求 | 前提 |
|---|---|---|---|
| 1 | 上游 v7 未完成抽 | 1～2（上游自估） | 上游優先 |
| 2 | 系統廠讀音試配（S-01＋S-02 合一份，refdesign 1e60af3） | 2（固定） | 先回報上級；可與 Andy 聽 S-01 樣本短檔並行 |
| 3 | S-01 整支 | 1～2（上限 5） | Andy 點頭短檔；上游第 1 抽字速對策已定 |
| 4 | S-02 整支 | 1～2（上限 5） | 同上＋華碩替身選定 |
| 5 | S-03 B 版、S-04 | 餘額 | 由上游／第五棒排 |
- 12-05 合計預估 5～8：超過 7 時 S-02 整支順延 12-06。

## 上游第二棒 12-04 17:39 同步
- Andy 12-04「旁白間無聲維持 1 秒」：ALIGN_SILENCE_MAX=1.0（不用規劃第 1 節的 1.3）。
- ⚠️ 連動：換幕停頓 tail 實際上限變 1.0，規劃第 1 節 tail 1.2（容許 1.10–1.30）、TECH_HOLD 1.05、pace-check v7 tail 1.10–1.30 都對不上；重配前要照上游定的新值改（推算 hold≈0.85），不然 pace-check 會判 tail 不過。
- 字速推估跟著變：S-01 若說話慢 12%，tail 1.0 時含停頓約 3.68 字／秒，仍低於 3.95；等上游第 1 抽實測。
- 12-04 17:40 上游第二棒回：查清 Andy 原話（句間或含換幕）前，系統廠先照原 tail 1.2／TECH_HOLD 1.05 不動；新值與第 1 抽字速之後一起傳。
- 12-04 17:43 上游查清：tech-andy-fixes 第 39 條「旁白間無聲 ≤1 秒」含換幕。建議值（待第五棒核可）：TECH_HOLD 0.80（tail 0.95）、ALIGN_GAP_MAX 1.0、ALIGN_SILENCE_MAX 1.0、pace-check v7 tail 0.85–1.00，字速 3.95–4.15 不變。系統廠核可後照同組改。
- 上游整支兩抽：f0 112.3／121.5（低於 126–136 不合格，已停抽等裁定）；第 2 抽含停頓 4.135 字／秒（tail 1.0）→ **整支並沒有單句試聽那麼慢**，系統廠「慢 12%」推估不成立的機率高；反而整支 f0 偏低，與單句偏高相反。

## 第五棒 12-04 17:47 裁定（已寫進 plan_v7_system 開頭覆蓋註記）
- 停頓採上游乙案：TECH_HOLD 0.80、tail 0.95、ALIGN_GAP_MAX 1.0、ALIGN_SILENCE_MAX 1.0、pace-check tail 0.85–1.00、字速 3.95–4.15。
- Andy 新指示「能給 GitHub Action 就放上去做，避免浪費 Token」：配音後處理、量測、tone-check、渲染、測試一律走 Actions，聊天室只觸發、讀結果。**下一棒第一件事**：查 AI-Mp4 現有 workflow（render 分段那支）能否加配音後處理＋measure.py＋fa.py＋tone-check 的工作，沒有就照 render_pipeline.md 架一支；本棒今天的量測是在容器跑的（Andy 指示之前）。
- 上游改由第三棒 session_018gakVRfRKsx69Ua57XuLBm 接手，數值同步找它。
- 本聊天室前文已近 25 萬 token，明天額度恢復前交棒；接手者讀本檔即可。
