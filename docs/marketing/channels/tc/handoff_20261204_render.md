# ② 科技透明圈 渲染流程交接（2026-12-04，上游總覽 v6 子聊天室）

給：系統廠系列渲染窗口（新聊天室）。只讀這份＋該片規格即可開工。

## 開工
1. `add_repo` MiaoZiKe/ai-mp4（access push；每個聊天室各自加）→ `git clone --depth 1 --filter=blob:limit=5m https://github.com/MiaoZiKe/ai-mp4 /home/user/ai-mp4`（給 10 分鐘逾時）→ `register_repo_root`。
2. 主分支只有 42 個檔；各片原始檔在 `claude/*` 分支（上游在 `claude/nifty-goodall-syke8a-1548`，v6 在 `claude/tech-upstream-v6`），素材與成品在 `renders/series2`。找片：逐分支 `git fetch --depth 1 --filter=blob:none origin <分支>` 後 `git ls-tree -r --name-only` grep slug。
3. 從該片所在分支開新分支，用 `git worktree add` 開工作樹，避免和別人衝突。

## 流程（以 videos/<slug>/README.md 為準）
genscript.py →（silent-timeline）→ 配音 `NODE_USE_ENV_PROXY=1 bash scripts/three/tts-gate-take.sh <slug>`（generativelanguage.googleapis.com 由代理注入金鑰）→ align → 再跑 genscript → subs（重產 storyboard）→ 六項檢查（validate、layout-check、card-overlap、kinematics、flow、precheck）→ `bash scripts/three/push-render-assets.sh <slug> <ver>` → 觸發 `.github/workflows/render-chunks.yml`（workflow_dispatch：slug、ver，其他用預設）→ 從 renders/series2 分支取 `renders/<slug>.<ver>.mp4` → torn-check、silencedetect、響度 → art-director 逐幀審（每 0.5 秒全解析度抽格）。

## 踩到的坑
- **讀音替身字沒套到**：v5 的 genscript.py 寫死三條替身字，沒讀 `scripts/three/tts-subst.json`，所以「義隆→益隆」沒生效。v6 已改成整表套用；其他片的 genscript 若是舊寫法要先檢查 `_tts.txt` 有沒有套上。
- **配音抽數**：規定最多 3 抽。不要用迴圈連跑，過關那一抽會被後面覆蓋（v6 因此抽了 9 次）。本機語音辨識需要 torch：`/home/user/ai-up/.venv`（CPU 版 torch＋transformers）可參考，換容器要重裝。
- **語速**：先看原始含停頓字速，已在 4.10–4.45 字／秒內就用 atempo 1.0，不要硬套 1.08（會超標）。
- **Actions 產物下載被代理擋**：改從 renders/series2 分支取成品檔。
- **重疊檢查**：程式 card-overlap 之外，人工抽格要做到每 0.5 秒，不要只抽二十幾格。
- **禁用字**：lessons.md 沒有獨立清單，要自己整理（大廠、龍頭、最大、市占、排名、下一集、下一支、接著看……）逐一掃念稿、字幕、字卡、3D 貼圖字。
- tw-rotation 很大，不要 git pull；用 `git fetch --filter=blob:none origin main`，改動推到獨立分支，用 commit-tree 推（免整個 checkout）。

## 上游總覽 v6 現況（12-04）
- ai-mp4：`claude/tech-upstream-v6`（cdaff97），成片 `renders/tech-upstream.v6.mp4`（Actions run 47249284549；109.73 秒、3292 幀）。
- tw-rotation：`claude/tc-upstream-v6`，排程 2027-01-23 18:00，status draft，待 art-director 審片與 Andy 看片 PASS。

## v7 重配（Andy 12-04 退件 v6）待接手
- 退件：「義隆」仍念成「以」龍；「種」不標準；步調太快、畫面切太快；外商要念名；配之前先規劃審閱。lessons 第 123 條。
- 規劃：ai-mp4 `videos/tech-upstream/plan-v7.md`（分支 claude/tech-upstream-v6，95ecbdc），審閱結論 `plan-v7-review.md`（reviewer 審中）。新關卡 `scripts/three/tone-check.py`、試配 `scripts/three/pron-trial.sh`、`tts-subst.json` toneWatch。
- 卡點：gemini-2.5-flash-preview-tts 當日額度被 v6 九抽用完（429），台北 16:00 重置。重置後在 ai-mp4 根目錄跑 `NODE_USE_ENV_PROXY=1 bash scripts/three/pron-trial.sh tech-upstream`，結果填 plan-v7.md 第 2.3 節，勝出短句（renders/v7-pron/trial/）先傳 Andy 聽。
- 注意：同一替身字每抽聲調不同，只換字擋不住 → 整支配音每抽都跑 tone-check，不過就重抽（上限照規劃）；不要用迴圈連抽覆蓋。
- 之後：整支配音（步調照 plan-v7 第 3 節）→ render-chunks → art-director 每 0.5 秒逐幀審 → 換 queue mp4／cover → Andy 看片 PASS 才 approved（排程 2027-01-23 18:00）。
