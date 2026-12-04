#!/usr/bin/env python3
"""頻道②「科技透明圈」發文監工（GitHub Actions 版）。

2026-12-04 Andy：「記得 能給Github Action 就放上去做，避免浪費Token」→ 取代兩個 Claude 排程：
「科技透明圈發文監工」與「到點補發（17:07）」。本檔只讀佇列、不連外，給 .github/workflows/tc_watchdog.yml 用：

- due：status: approved、而且（套 per_day／min_gap 順延後）時間已到的稿 → workflow 去觸發 tc_post.yml。
- posted 檢查：已標 posted 的稿，IG 與 Threads 兩邊都要有公開網址（urls_ig、urls_threads）。
- 時段規則（lessons #124）：自 2026-12-05 起逐日交錯，與 12-05 相差天數偶數＝17:00、奇數＝18:00；
  weekday 用程式算。檢查「明天」的影片稿：有沒有、時段、星期、是否已核准。

輸出寫到 GITHUB_OUTPUT（due、due_ids、problems、tomorrow、tomorrow_problems），也印在 log。
"""
from __future__ import annotations

import argparse
import os
import sys
from datetime import date, datetime, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import tc_post as TP  # noqa: E402

BASE = date(2026, 12, 5)          # lessons #124 起算日
FAR = date(2090, 1, 1)            # 2099 佔位稿不算排程


def slot_for(d: date) -> str | None:
    """lessons #124：與 2026-12-05 相差天數偶數＝17:00、奇數＝18:00；起算日前不檢查。"""
    if d < BASE:
        return None
    return "17:00" if (d - BASE).days % 2 == 0 else "18:00"


def _when(p: dict) -> datetime | None:
    try:
        return TP.sched(p).astimezone(TP.TAIPEI)
    except (KeyError, ValueError, TypeError):
        return None


def due_posts(posts: list[dict], now: datetime, history: list[datetime], cfg: dict) -> list[dict]:
    out = []
    for p in posts:
        if p["meta"].get("status") != "approved":
            continue
        try:
            t = TP.effective_due(p, history, cfg)
        except (KeyError, ValueError, TypeError):
            out.append(p)   # 時間格式壞也交給 tc_post 標錯
            continue
        if t <= now:
            out.append(p)
    return out


def posted_problems(posts: list[dict], now: datetime, days: int = 3) -> list[str]:
    """最近幾天標 posted 的稿，IG／Threads 都要有網址；error 也列出。"""
    out = []
    for p in posts:
        t = _when(p)
        if not t or t > now or now - t > timedelta(days=days):
            continue
        st = p["meta"].get("status")
        if st == "error":
            out.append(f"{p['id']}：發文失敗（{str(p['meta'].get('error', ''))[:120]}）")
        elif st == "posted":
            plats = p["platforms"] or ["ig", "threads"]
            miss = [x for x in ("ig", "threads") if x in plats and not p["meta"].get(f"urls_{x}")]
            if miss:
                out.append(f"{p['id']}：標了 posted 但缺 {'、'.join(miss)} 公開網址")
    return out


def tomorrow_problems(posts: list[dict], day: date) -> list[str]:
    want = slot_for(day)
    real_wd = TP.WEEKDAYS[day.weekday()]
    same = [p for p in posts if (t := _when(p)) and t.date() == day and p["media"] == "video"]
    if not same:
        return [f"明天 {day}（{real_wd}）佇列裡沒有影片稿"] if want else []
    out = []
    for p in same:
        t = _when(p)
        if want and t.strftime("%H:%M") != want:
            out.append(f"{p['id']}：scheduled_at {t:%H:%M}，規則是 {want}（lessons #124，與 12-05 相差 {(day - BASE).days} 天）")
        err, warn = TP.weekday_check(p)
        if err or warn:
            out.append(f"{p['id']}：{err or warn}")
        st = p["meta"].get("status")
        if st not in ("approved", "posted"):
            out.append(f"{p['id']}：明天要發，但 status 是 {st}（還沒核准或還在製作）")
        elif st == "approved":
            fe = TP.validate(p)
            if fe:
                out.append(f"{p['id']}：格式檢查沒過（{'；'.join(fe)[:200]}）")
    if len(same) > 1:
        out.append(f"明天 {day} 排了 {len(same)} 支影片（{'、'.join(p['id'] for p in same)}），一天只發 1 支")
    return out


def scan(now: datetime, queue: Path = TP.QUEUE, state_dir: Path = TP.STATE_DIR, cfg: dict | None = None) -> dict:
    posts = TP.load_all(queue)
    cfg = cfg if cfg is not None else TP.settings()
    due = due_posts(posts, now, TP.posted_times(state_dir), cfg)
    tmr = now.astimezone(TP.TAIPEI).date() + timedelta(days=1)
    return {
        "due_ids": [p["id"] for p in due],
        "problems": posted_problems(posts, now),
        "tomorrow": str(tmr),
        "tomorrow_problems": tomorrow_problems(posts, tmr),
    }


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="科技透明圈發文監工（只讀佇列）")
    ap.add_argument("--now", help="測試用：假裝現在時間（ISO，例如 2026-12-05T17:10+08:00）")
    a = ap.parse_args(argv)
    now = datetime.fromisoformat(a.now) if a.now else datetime.now(TP.TAIPEI)
    if now.tzinfo is None:
        now = now.replace(tzinfo=TP.TAIPEI)
    r = scan(now)
    print(f"現在（台北）：{now.astimezone(TP.TAIPEI):%Y-%m-%d %H:%M}")
    print(f"到點未發：{'、'.join(r['due_ids']) or '無'}")
    print(f"已發檢查：{'；'.join(r['problems']) or '正常'}")
    print(f"明天 {r['tomorrow']}：{'；'.join(r['tomorrow_problems']) or '正常'}")
    out = os.environ.get("GITHUB_OUTPUT")
    if out:
        with open(out, "a", encoding="utf-8") as f:
            f.write(f"due={'1' if r['due_ids'] else '0'}\n")
            f.write(f"due_ids={' '.join(r['due_ids'])}\n")
            f.write(f"problems={'；'.join(r['problems'])}\n")
            f.write(f"tomorrow={r['tomorrow']}\n")
            f.write(f"tomorrow_problems={'；'.join(r['tomorrow_problems'])}\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
