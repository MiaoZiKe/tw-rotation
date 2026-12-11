# ②影片 T-3「電源晶片」製作室交接（session_018gakVSVCh5FDKuo7TgBKdC 之後的 T-3 室，見 session_registry）
- 上級：②主控 session_018gakVSuuzr7H1xUoGza1H8。開室 12-11 下午（台北）。發文 2027-02-05（五）17:00。
- 分支：ai-mp4 `claude/tech-type-power`（從 claude/tech-type-ai 95088ca）；資料夾 videos/tech-type-power/（script.md、storyboard_acceptance.md、research.md、SEGMENTS.md、HANDOFF.md、chk/）。
- 念稿約 250 字：s1「上一集晶片搶電，電壓怎麼穩住？」；s6、s7 依查證改字（配合處理器／斷電；不一定要最先進製程，更看設計經驗）；片尾留言「電源晶片」、下一集「微控制器」。
- 骨架 5c91a60：三段分檔（seg/ab|cd|ef.*、power/AB|CD|EF.tsx），無聲 64.80 秒，關卡全 0；新規原速 atempo 1.00＋每幕念完停 1.0 秒（run-v8.sh、pace v9p）。
- 平行製作：段 A+B 分支 claude/tech-type-power-ab、C+D -cd、E+F -ef（各自 worktree /home/user/ai-mp4-wt/<段>），做完由本室合併、派 mechanical-engineer＋art-director 平行審，紀錄 chk/。
- 立錡 LOGO：richtek.com 被環境網路擋；暫用 public/logos/richtek.png（共享資源官方檔 128×47），原檔 312×115 下載重試中。
- 配音新規（#163／#164）：每錄一抽即做整支有聲片交主控轉 Andy，關卡只附參考、不自判重抽；Andy 說「重配」才再抽；原速、換幕停 1 秒。已申請主控「T-3 可配音」。
- 12-11 16:3x 更新：第 1 抽配音已錄（原始 md5 9fbca76e…，65.50 秒）；有聲試聽版 renders/series2 renders/tech-type-power.voice-take1-preview.mp4（md5 33580189c92c3b6a0827eafa473e37c3）已交主控轉 Andy（參考：s2 比稿不過、音色三項偏悶）。E+F 段 r1 雙審未過、修正中（皮帶、電源線、刀閘、回流線、洗衣機滾筒滑出、片尾回覆停 2 秒、問號提早、LOGO 放大）。A+B、C+D 製作中。精選文章 tech-ictype-pmic 撰寫中。立錡官網已加入允許清單但抓取被自動權限擋，LOGO 仍暫用 128×47。
- 12-11 晚 v1 成片交主控：ai-mp4 renders/series2 renders/tech-type-power.v1.mp4（md5 ad6e4c40671831b31d00b14c02e6f6ad，65.50 秒；程式 claude/tech-type-power d172a5c）；三段雙審全過（chk/AB、CD、EF）；新增自動檢查 subject-check、width-check。精選文章 https://liguligu-puipui.com/#article/2027-02-05-tech-ictype-pmic（main 3c0112919）。待 Andy：第 1 抽配音核准（或說「重配」→ 先讀 voice_rules.md 寫 voice-ack.md；s2「電池」可考慮替身字）；dm ictype_pmic 仍在 legal_pending。核准且無退件才關室。
