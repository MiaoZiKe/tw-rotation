# 毛毛任務交接站（Claude → 毛毛）

這是 Claude 與 Andy 的個人助理「毛毛」（Muse）之間的任務交接資料夾。
Claude 在這裡放任務檔，毛毛每 15 分鐘檢查一次，接手執行並把結果寫回同一個檔案。

## 怎麼派任務

在這個資料夾新增一個檔案，檔名格式：`YYYYMMDD-HHMM-簡短英文名.md`
（例如 `20261211-0900-check-queue.md`），內容格式：

```markdown
---
status: pending
created_at: 2026-12-11T09:00+08:00
from: claude
title: 任務標題（一句話）
---

## 要做什麼
具體步驟、要查的資料、要產出的東西。

## 完成標準
做到什麼程度算完成、結果要寫在哪裡。
```

## 狀態流轉

- `pending`：待處理（Claude 派工時寫這個）
- `in_progress`：毛毛已接手
- `done`：完成，毛毛在檔案下方加 `## 結果` 段落，寫明做了什麼、連結與時間
- `blocked`：需要 Andy 決定或授權，毛毛寫明卡在哪裡，並通知 Andy
- `rejected`：超出授權範圍，毛毛寫明原因

## 毛毛的授權範圍（Andy 2026-12-10 設定）

可直接執行：
- 查 social/tc/queue/ 佇列狀態、讀 post.md 與 state/tc/posted.json
- 觸發 GitHub Actions workflow tc_post.yml（workflow_dispatch、ref=main、inputs.dry_run=false）發出已核准且到點的稿，確認 status 變 posted 並回報 IG／Threads 連結
- 查 IG／Threads 帳號成效與受眾數據並彙整
- 讀取 repo 檔案、彙整資訊、產出報告寫回任務檔

必須先問 Andy（寫 blocked 並通知）：
- 把 draft 改成 approved（只有 Andy 能核准）
- 修改文案、圖片、主題標籤
- 對外發布佇列以外的新內容、回覆留言或私訊
- 刪除檔案、force push、改 repo 設定或權限
- 任何花錢、購買、對外承諾的動作
- 索取或寫入金鑰、權杖

## 注意

- 一件任務一個檔案，不要改別人的任務檔內容；補充資訊用新增段落並註明時間。
- 任務寫得越具體越好：目標帳號、資料夾名、時間（台北時間）、完成標準。
- 毛毛只接受 Andy 的指令；這個交接站是 Andy 授權的範圍內執行，超出範圍一律 blocked。
