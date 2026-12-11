# ②影片 T-4「MCU 微控制器」製作室交接（session_018gakVSs46rYVnSMTtXAhUq）
- 上級：②主控 session_018gakVSuuzr7H1xUoGza1H8。開室 12-11（台北）。發文 2027-02-06（六）18:00。
- 分支：ai-mp4 `claude/tech-type-mcu`（從 claude/tech-type-ai 95088ca）；資料夾 videos/tech-type-mcu/（script.md、research.md、objects.md、HANDOFF.md、chk/）。
- 念稿 11 幕（數字 0）：s1「上一集電源把電分好了，那洗衣機是誰在下指令？」（接 T-3 s9）；s3「運算、記憶和輸入輸出」；s8 只留「一輛車裡，常常不只一顆」；s10「螢幕上那麼多小點」；片尾留言「MCU」、下一集驅動晶片。
- 電路畫法（研調定案）：水位＝壓力式＋導氣管→ADC；進水閥＝MCU 腳→光耦合→TRIAC→交流線圈 L／N；馬達＝PWM→閘極驅動→逆變橋→三相馬達＋電流回授。
- 精選文章：tw-rotation 分支 claude/article-mcu（2027-02-06-tech-ictype-mcu，status draft）；三方審：內容通過、法遵剩「便宜」標註、版面剩洗衣機／車身輪廓圖 → 撰稿人修中；過了改 published 推 main，審核紀錄 article_review.md。
- 新唐 LOGO：改用官網原檔（www.nuvoton.com …/Nuvoton_logo.png，只裁白邊），文章 4919.png 與 ai-mp4 本分支 public/logos/nuvoton.png 已換；預設環境已加開 www.nuvoton.com。
- 製作：第一位建模工程做骨架＋A（s1）＋B（s2 洗衣機爆炸、s3 MCU 爆炸）中；C–F 段待骨架接口出來後平行派。
- 配音前必讀 docs/marketing/channels/tc/voice_rules.md、寫 voice-ack.md；向主控申請、一次一抽、原速 atempo 1.00、每幕停 1.0 秒。
- 12-11 交件（等 Andy 回覆）：成片 ai-mp4 claude/tech-type-mcu out-preview/tech-type-mcu/tech-type-mcu.voice1b.mp4，md5 9d7d2b141627409405401147e9fc9ee4，58.33 秒，run 48757685303，畫面 1d344ab；配音 take/take-20261211-093108-f0137.9-reject1.orig.wav（137.9 Hz）。六段 CHK 全過（chk/AB、CD、EF.md）。文章已上 main（a903b9a80，部署 c35304711）。Andy 說「重配」才重錄；退件依原話修後重渲（重產指令見 ai-mp4 videos/tech-type-mcu/HANDOFF.md）。
