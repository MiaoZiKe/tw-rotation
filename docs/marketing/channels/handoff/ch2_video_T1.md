# ② T-1「手機晶片」影片室交接（12-11 開）

- 本室：session_018gakVSTZj5YpVrUnepCziz；上級②主控 session_018gakVSuuzr7H1xUoGza1H8（回報 send_message）。
- 製作分支：ai-mp4 `claude/tech-type-mobile`（從 claude/tech-ic-massprod a477b13 開），資料夾 `videos/tech-type-mobile/`。
- 已完成：念稿 script.md（259 字、0 數字、3 比喻；s1「上一集流程走完，手機那顆憑什麼管全部？」、封面「一顆晶片憑什麼管整支手機？」、s9「可是要訓練大型 AI，這顆扛不住。AI 為什麼要用顯示卡？」、s10「留言「手機晶片」…下一集，看 AI 晶片。」，已回報主控轉 T-2）；六點驗收表 storyboard_acceptance.md；research.md、objects.md、physics.md；全片骨架＋段落 A 初版（48853ed）。
- 段落 A：第 1 輪不過（視覺 7、結構 7）→第 2 輪（987116b，Actions tech-checks run 48701559517 0 error）兩位都過（視覺 ①9 餘 8、結構全 8；chk/A-art.md、A-mech.md）；剩小改：標籤一次一張、勿蓋「示意圖」註記，並寫 chk/label-check.py 自動檢查。chk/static-check.py 已寫。
- 段落 A～F 皆兩審過（全 8）：A 987116b、B ee705e5、C 6dd199f、D 0f5572e、E 210820b、F 224980f（Actions run 48714853518；F 第 3 輪過，加註「手機電波四面擴散，此處只畫朝塔的一段（示意）」）。前段推近鏡頭補驗兩位皆過。frame-check 已含 ⑥主體／外殼空白、⑧動態元素出界。E 第 2 輪時 frame-check 新增「主體上緣 >25%／面積 <45%」，順手推近了已過關 s2 尾、s3、s4 鏡頭，待補抽 f250、300、540、560 送兩位補驗（chk/prev-frames）。自動檢查（#153）：chk/static-check.py、label-check.py＋label-probe.mjs、frame-check.py（資料點 <20px、空場 >60%、裁邊）。
- 進行中：段落 G（s8 聯發科 LOGO），之後 H（s9–s10＋片尾卡）。frame-check 已擴充（移動元素 ≥20px、流動終點落在亮起零件）。Actions 結果分支編號≠run 編號，取圖靠分支 README 對 run（已報主控）。
- Actions 共用檢查：AI-Mp4 main tech-checks.yml（dispatch 輸入 ref／slug／stage／frames；取圖 ci/frames/<slug>-<run>）。
- Actions：檢查 workflow 由 T-2 室在 AI-Mp4 main 統一建，綠燈前用既有 ci/check/** 觸發 tech-checks.yml；勿自建。
- 段落順序：A s1｜B s2–s3｜C s4｜D s5｜E s6｜F s7｜G s8｜H s9–s10＋片尾卡；每段 mechanical-engineer＋art-director 各審，≥8 過。
- 待辦：B～H 逐段做與審→渲染前檢查→send_message 主控申請配音（tts-budget --need 1，等「T-1 可配音」）→`bash scripts/three/tts-pitch-take.sh tech-type-mobile --max=1`→take 當場進 git→run-v8.sh post→s1 實測 ≤3.0 秒（否則刪字）→Actions render-chunks 渲染→審片→交主控。
- 已知待核：聯發科等官網本機打不開（研調靠搜尋摘要）；LOGO 用 Commons 原檔，發文前人工核授權；改了共用 Hud.tsx／hudLayout.ts（鉤子大字可 \n 換行，舊片不變）。
- 12-11 13:4x 更新：A～H 八段全部兩審過（H 在分支 claude/tech-type-mobile-h 6e5efb8，待併）。配音已錄（take-20261211-045912-f0146.3.orig.wav，40eeb22；額度用 1、剩約 9）；s1 壓停頓＋s1 單獨加速到合計 1.18 上限，念完 3.10 秒（再查起音空白，仍 >3.0 列 ⚠️）；s4 asr 24% 標待人耳確認（Whisper 單截僅兩同音字差），交件以整支有聲片標秒數給 Andy 聽（主控同意，不傳片段）；s8 公司卡念完停留 1.0 秒例外（第 40 條優先，其他幕 0.8）。
- 下一步：建模工程 1 合併 H→重跑 post／s1-tighten→全片 voiced tech-checks＋full-sheet→派兩位做全片渲染前獨立審片（docs/reviews/）→push-render-assets.sh→render-chunks→成片審片→交件（SendUserFile＋主控取 mp4 路徑）。
