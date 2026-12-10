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

## 留言自動回覆／私訊（Andy 2026-12-10 決定）

- 設定檔：`social/tc/dm_config.json`（關鍵字、回覆文字、私訊內容都在這裡；推上 main 後約 5 分鐘生效）。
- 新規則上線流程（核准門檻）：Claude 新增或修改規則時，代號必須先放進 `legal_pending`——這段期間程式只送已審過的 default 文字，不送新文案。毛毛定時檢查設定檔，發現新規則就把關鍵字、回覆範本、私訊連結整理給 Andy 看；Andy 核准後，才把代號從 `legal_pending` 移除正式啟用。未經 Andy 核准，不要移除 `legal_pending` 裡的代號。
- 核准後執行全自動：有人在影片／貼文底下留言符合關鍵字，系統自動公開回覆並私訊相關連結（含既有的追蹤確認流程與防重複、防洗版限制），不用再逐則問 Andy。
- 貼文同理：稿件丟進 `social/tc/queue/`，Andy 核准（status: approved）後到排定時間由 tc_post.yml 自動發出；draft 不會自動發。

## Hashtag 規則（Andy 2026-12-10 決定）

- IG 文案（ig.txt）結尾約 10 個 hashtag，分四層：品牌（#科技透明圈）、主題／公司（依該篇內容）、產業（#半導體設備／#半導體材料／#IC設計 等）、客群（#設備工程師／#製程工程師／#半導體工程師 等對應職類）＋ #科技業 #semiconductor。不要堆 20 個以上，不要掛不相干的熱門公司名。
- Threads 文案（threads.txt）只加 1 個主題標籤 #半導體，放在主文結尾、【第 1 則留言】之前；Threads 掛一串 hashtag 無效。
- 新稿件一開始就照此格式寫；2026-12-11 至 2027-01-31 已核准待發文案已由比比補齊（commit a31ef9d）。
