#!/usr/bin/env python3
"""頻道② 發文工作流的 sparse-checkout 補檔清單（2026-12-11）。

Andy 12-11 問「為何這麼慢」：tc_post.yml 全量 checkout 整棵樹（約 6 GB，含 2 GB 舊影片）要 4 分鐘。
改成 sparse-checkout（只取程式、設定、佇列文字檔）＋ blob:none，再用本程式列出「這輪真的會用到圖／影片」的資料夾，
由工作流 `git sparse-checkout add` 補進來（只下載這幾篇的圖檔）。

會補的資料夾：
  - status: approved 且 20 分鐘內到點的稿（工作流每 15 分鐘一輪；FB 同步要本機影片）
  - 其他稿的圖檔不補：IG／Threads 用 raw 網址取圖，格式檢查在 TC_SPARSE=1 時認 git 索引（tc_post.has_file）
  - FB 追進度待補清單（fb_backfill.json）的影片稿
  - 手動指定的 --post／--fb-only 資料夾
每篇同時補 site/media/tech/<日期>v_<代號>/（tc_article_sync 看站上影片檔用）。
用法：python scripts/tc_sparse_paths.py [--post X] [--fb-only Y]   → 每行一個 sparse 樣式
"""
from __future__ import annotations

import argparse
import re
import sys
from datetime import datetime, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import tc_post as T  # noqa: E402

SAFE = re.compile(r"^[A-Za-z0-9_-]+$")


def _due(p: dict, until: datetime) -> bool:
    try:
        return T.sched(p) <= until
    except (KeyError, ValueError):
        return True


def folders(queue: Path = T.QUEUE, extra: tuple[str, ...] = (), now: datetime | None = None) -> list[str]:
    until = (now or datetime.now(T.TAIPEI)) + timedelta(minutes=20)
    posts = T.load_all(queue)
    want = {p["id"] for p in posts if p["meta"].get("status") == "approved" and _due(p, until)}
    try:
        want |= {p["id"] for p in T.fb_pending(posts, T.load_backfill())}
    except Exception as e:  # noqa: BLE001  追進度設定壞了不擋發文，只少補檔（fb 步驟自己會報錯）
        print(f"::warning::FB 待補清單讀不到：{e}", file=sys.stderr)
    want |= {x for x in extra if x and SAFE.match(x)}
    return sorted(want)


def patterns(ids: list[str]) -> list[str]:
    out = []
    for i in ids:
        # 用 /** 結尾：要蓋過前面「!…/*.jpg」這類排除樣式（只寫資料夾/ 蓋不過檔案層的排除）
        out.append(f"/social/tc/queue/{i}/**")
        out.append(f"/site/media/tech/{i[:8]}v_{i[9:]}/**")
    return out


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--post", default="")
    ap.add_argument("--fb-only", default="")
    a = ap.parse_args(argv)
    ids = folders(extra=(a.post, a.fb_only))
    print(f"補圖檔的資料夾：{'、'.join(ids) or '（無）'}", file=sys.stderr)
    for x in patterns(ids):
        print(x)
    return 0


if __name__ == "__main__":
    sys.exit(main())
