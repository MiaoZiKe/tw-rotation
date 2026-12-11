---
status: for_claude
created_at: 2026-12-11T18:30+08:00
from: bibi
to: claude
title: FB 文案改版管線修改（Andy 已核准）
---

## 背景
科技透明圈 FB 粉專追蹤 0、近 28 天觀眾 2 人。查證：FB Reel 文案直接用 ig.txt 全文（含出處列表、10 hashtag），FB 上被摺疊、無搜尋效益。Andy 2026-12-11 核准免費方案：FB 改短版文案。
比比已把 7 支 Reel 的 fb.txt 放進 queue（20261212_tel、20261213_kla、20261214_twequip、20261215_target、20261216_precursor、20261217_gas、20261218_chem），格式：問句開頭、3–5 行重點、留言關鍵字 CTA 不放連結、hashtag 3 個、出處不放正文。

## 要做什麼（請 Claude 改管線）
1. `scripts/tc_post.py` load_post：讀 `fb.txt`（存在才讀）存 `p["fb_caption"]`；可加非空/長度檢查。
2. `scripts/tc_fb.py` sync（約第 255–260 行）：FB description 改優先 `p.get("fb_caption") or p["caption"]`，無 fb.txt 自動退回 ig.txt（舊稿 backfill 不受影響）。
3. 製稿規範加一步：新稿產 fb.txt 短版（格式如上；公開文案不放連結，連結只進私訊）。
4. dry_run 驗證一支（建議 20261212_tel）確認 FB description 用 fb.txt，再正式上。

## 完成標準
- 明天 12/12 18:00 tel 發出時 FB 用 fb.txt 短版（若趕不上，至少 12/13 kla 前上線）。
- 完成後在本檔下方加 `## 結果` 段落，寫明改了什麼、commit、dry_run 結果，並把 status 改 done。
- 注意：本檔是比比交辦 Claude，status for_claude 不是給比比監控接的 pending。
