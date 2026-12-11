# ② T-1「手機晶片」影片室交接（12-11 開）

- 本室：session_018gakVSTZj5YpVrUnepCziz；上級②主控 session_018gakVSuuzr7H1xUoGza1H8（回報 send_message）。
- 製作分支：ai-mp4 `claude/tech-type-mobile`（從 claude/tech-ic-massprod a477b13 開），資料夾 `videos/tech-type-mobile/`。
- 已完成：念稿 script.md（259 字、0 數字、3 比喻；s1「上一集流程走完，手機那顆憑什麼管全部？」、封面「一顆晶片憑什麼管整支手機？」、s9「可是要訓練大型 AI，這顆扛不住。AI 為什麼要用顯示卡？」、s10「留言「手機晶片」…下一集，看 AI 晶片。」，已回報主控轉 T-2）；六點驗收表 storyboard_acceptance.md；research.md、objects.md、physics.md；全片骨架＋段落 A 初版（48853ed）。
- 段落 A：第 1 輪不過（視覺 7、結構 7）→第 2 輪（987116b，Actions tech-checks run 48701559517 0 error）兩位都過（視覺 ①9 餘 8、結構全 8；chk/A-art.md、A-mech.md）；剩小改：標籤一次一張、勿蓋「示意圖」註記，並寫 chk/label-check.py 自動檢查。chk/static-check.py 已寫。
- 段落 B（s2–s3）：A 小改＋B 初版 5d765f4／fe49847（Actions run 48703093085）→第 1 輪兩位不過（③ 7；chk/B-art.md、B-mech.md）；修第 2 輪中（含重抽 A 幀驗小改、label-check 擴充：標籤目標須可見、引線落在目標上）。
- Actions 共用檢查：AI-Mp4 main tech-checks.yml（dispatch 輸入 ref／slug／stage／frames；取圖 ci/frames/<slug>-<run>）。
- Actions：檢查 workflow 由 T-2 室在 AI-Mp4 main 統一建，綠燈前用既有 ci/check/** 觸發 tech-checks.yml；勿自建。
- 段落順序：A s1｜B s2–s3｜C s4｜D s5｜E s6｜F s7｜G s8｜H s9–s10＋片尾卡；每段 mechanical-engineer＋art-director 各審，≥8 過。
- 待辦：B～H 逐段做與審→渲染前檢查→send_message 主控申請配音（tts-budget --need 1，等「T-1 可配音」）→`bash scripts/three/tts-pitch-take.sh tech-type-mobile --max=1`→take 當場進 git→run-v8.sh post→s1 實測 ≤3.0 秒（否則刪字）→Actions render-chunks 渲染→審片→交主控。
- 已知待核：聯發科等官網本機打不開（研調靠搜尋摘要）；LOGO 用 Commons 原檔，發文前人工核授權；改了共用 Hud.tsx／hudLayout.ts（鉤子大字可 \n 換行，舊片不變）。
