# IC-8 交接（第 8 集：第一批晶片回來，點亮、找問題、改版）

寫於 2026-12-07。上級＝②主控第十六棒 session_018gakVVCFZitJpUBa2qJRPY。預定發文 2027-02-01（一）17:00。
狀態：**尚未開做。** 沒有念稿、沒有配音、沒有渲染、沒有任何 mp4。本室只做完開工準備，用量到換棒線，所以交棒。

## 已完成
1. 讀完 `video_rules.md`、第 8 集選題與文案草稿、第四節不可主張事項、lessons #134～#150（含 #63、#117、#119 的原話摘要）。
2. 影片倉庫 `MiaoZiKe/ai-mp4` 經 Andy 在本室口頭允許，已 `add_repo` 加入並淺層複製到 `/home/user/ai-mp4`（新室要重做：add_repo 後複製，複製前先 `find . -maxdepth 1 -name '*:*'`）。
3. 在本地從 `claude/tech-ic-tapeout-logo`（IC-7 最新）開出 `claude/tech-ic-bringup`，**未推送**。分支命名建議沿用上一集：`claude/tech-ic-bringup`，有聲預覽走 `ci/voiced/tech-ic-bringup-p1`。
4. 原則：規範原文在分支 `claude/nifty-goodall-syke8a-1548` 的 `docs/channels/tech-andy-fixes.md`（46 KB）與 `tech-review-deductions.md`，用 `git fetch --depth 1 origin <分支>` 後 `git show FETCH_HEAD:<路徑>` 讀，已抓到 FETCH_HEAD 但**還沒讀內文**。

## 沒做、新室要做（照順序）
1. 讀 `tech-andy-fixes.md` 與 `tech-review-deductions.md`（分段讀，不要整份貼）。
2. 複製 IC-7 的 `videos/tech-ic-tapeout/` 為 `videos/tech-ic-bringup/`，改：`script.md`、`genscript.py`（SLUG、S 幕表、TRAIL、片尾留言關鍵字）、`gen-model.mjs`（3D 場景，91 KB，要改成測試板點亮、波形比對、改版三段）、`run-v8.sh`、`assets.md`、`research.md`。
3. 念稿（≤260 字）依選題清單草稿改寫，開頭 s1 必須是提問句、封面主句約 15 字內、不放小字（#145、#119）。建議 s1：「第一批晶片回來，會直接量產嗎？先從通電那一刻說起。」（需試問法自查）
4. 出處與不可主張：「只改幾層光罩」要第二來源，查不到就不寫；A0、A1 只說「常見叫法」；不寫良率、改版次數、光罩費金額、奈米數字。台灣公司：無，不需 LOGO；但若畫面或旁白提到台積電等公司，就要附官方 LOGO（#146）。
5. 配音：不用問 Andy（#136），只抽 1 次，帶 `NODE_USE_ENV_PROXY=1`；只交一版（#134）；配好後轉文字比稿（#140）；語速、起伏門檻見 #134 第 4 點。
6. 檢查：hook-gate、版面逐幀、抖動奇偶 O（#139）逐幀量化、字幕保留英文備註（#147）。重運算走 GitHub Actions 分段渲染，不在本機渲染。
7. 交件：SendUserFile 直接傳 Andy，同則附 HTML 說明（最新版、md5、秒數，#137、#144）；登記 `pending_approvals.md` 推 main（不 force）；再 send_message 回報②主控。
8. 入佇列時 post.md 檔頭寫 `andy_approved`（日期＋原話）與 `blocked_by`（內部待辦），請 Andy 審前先查他是否已核准（#150，②主控 12-07 補充）。

## 本室遇到的狀況
- `add_repo` 第一次被使用者中斷，第二次被權限分類器擋下，直到 Andy 親口允許才通過。新室若再被擋，要先向 Andy 要同意。
- 背景拉取程式碼指令的結束碼 1 只是最後一個 `grep` 沒找到檔案，不是拉取失敗。
- 用量：開工到此已接近換棒線（15 萬），沒有走到 21 萬停手線。

## 驗收自查（交件時逐條填）
- 開頭與封面是否鉤子試問法（附 s1 原句與封面原句）：待填
- 念到的公司是否都有 LOGO：待填
- 中文正確、英文備註對得上：待填
- 旁白只交一版、md5、秒數、是否最新：待填

## 第二棒進度（12-07）
- 念稿 v1 已寫：`docs/marketing/channels/tc/ic8/script.md`（146 字、s1 為提問句、封面為提問句無小字）。
- 卡點：`add_repo` 加 `MiaoZiKe/ai-mp4` 被權限分類器擋下，需 Andy 在本室同意；交接檔寫的 `claude/tech-ic-tapeout-logo`、規範分支 `claude/nifty-goodall-syke8a-1548` 在遠端不存在（遠端僅 `claude/tech-ic-arch`、`claude/tech-ic-flow`），影片模板與規範原文需從 ai-mp4 取。
- 未做：配音、渲染、有聲預覽、pending_approvals 登記（沒有預覽檔，不登記）。

## 第二棒收尾（12-07，用量到 15 萬換棒線）
- Andy 已在本室同意加入 ai-mp4；已 add_repo＋register_repo_root，淺層複製在 `/home/user/ai-mp4`（容器會回收，新室要重做：add_repo → 複製前 `find . -maxdepth 1 -name '*:*'` → `git clone --depth 1`）。
- 遠端分支 `claude/tech-ic-tapeout-logo` 在 ai-mp4 存在（先前誤以為不存在，是因為在 tw-rotation 找）。已在本地從它開出 `claude/tech-ic-bringup`，**未改檔、未推送**。
- 念稿 v1 在 tw-rotation 的 `docs/marketing/channels/tc/ic8/script.md`；新室第 2 步：複製 `videos/tech-ic-tapeout/` 為 `videos/tech-ic-bringup/`，把幕表換成念稿 v1（genscript.py 約 20 KB、gen-model.mjs 約 91 KB，分段讀）。
- 規範原文分支 `claude/nifty-goodall-syke8a-1548` 在 ai-mp4 也請先用 `git ls-remote --heads origin` 確認，別在 tw-rotation 找。
- 配音、渲染、有聲預覽、pending_approvals 登記：全部未做。
