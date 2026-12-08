"""頻道②「科技透明圈」：已發 IG 貼文是否已在 Meta Business Suite 套用私訊規則（2026-12-08）。

起因：Andy 12-08 問「為什麼最新發的文章底下人留言，我卻沒有傳私訊給他」。
IG 留言私訊自 11-23 改由 Business Suite「留言以傳送訊息給」規則負責（dm_config.json ig_dm.public_fallback=false），
12-08 光阻第二篇發出後沒人去套「科技-顯影」，程式又因權杖看不到粉絲專頁安靜跳過，結果留言的人什麼都沒收到。

做法：比對 state/tc/posted.json（已發貼文）與 social/tc/meta_rules_applied.json（套用登記），
發文超過 grace_hours（預設 1 小時）、這篇有專屬關鍵字（dm_config.json post_keywords）、卻沒登記 applied=true → ⚠️。
只檢查 check_since 之後、lookback 天內發的貼文（之前的套用狀態查不到，不追溯）。

輸出：
- 終端：每篇一行；有問題印 ::warning::（GitHub Actions 黃色註記）。
- GITHUB_OUTPUT：ids＝未套用貼文代號（空白分隔）、ok_ids＝已套用、problems＝多行說明（給開 issue 用）。
永遠回 0（只提醒，不擋其他步驟）；只讀檔，不打任何 API。
"""
from __future__ import annotations

import argparse
import json
import os
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
import tc_dm_keys as K  # noqa: E402

TAIPEI = timezone(timedelta(hours=8))
POSTED = ROOT / "state" / "tc" / "posted.json"
REGISTRY = ROOT / "social" / "tc" / "meta_rules_applied.json"
CONFIG = ROOT / "social" / "tc" / "dm_config.json"
GUIDE = "docs/marketing/channels/tc/meta_rule_apply_guide.md"
LOOKBACK_DAYS = 3


def _load(p: Path, default):
    try:
        return json.loads(p.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return default


def _ts(s) -> datetime | None:
    try:
        t = datetime.fromisoformat(str(s).replace("Z", "+00:00"))
    except (TypeError, ValueError):
        return None
    return t if t.tzinfo else t.replace(tzinfo=TAIPEI)


def applied_at(registry: dict, post: str) -> datetime | None:
    """這篇登記的套用時間；沒登記或 applied 不是 true 回 None。給 tc_ig_dm 判斷留言是否在套用後。"""
    e = (registry.get("posts") or {}).get(post) or {}
    if e.get("applied") is not True:
        return None
    return _ts(e.get("applied_at")) or datetime.min.replace(tzinfo=TAIPEI)


def check(now: datetime, posted: dict, registry: dict, cfg: dict) -> dict:
    since = _ts(registry.get("check_since") or "2026-12-08T00:00+08:00")
    grace = timedelta(hours=float(registry.get("grace_hours", 1)))
    out = {"missing": [], "ok": [], "lines": []}
    for p in posted.get("posts") or []:
        pid = p.get("id") or ""
        t = _ts(p.get("first_posted_at"))
        if not pid or not t or not p.get("ig"):
            continue
        if (since and t < since) or now - t > timedelta(days=LOOKBACK_DAYS) or now - t < grace:
            continue
        own = K.pick(cfg.get("post_keywords"), pid)
        if not own:
            continue                                     # 沒有專屬關鍵字的貼文不用套專屬規則（通用「透明」規則常駐）
        e = (registry.get("posts") or {}).get(pid) or {}
        kw = e.get("keyword") or (own if isinstance(own, str) else "、".join(own))
        rule = e.get("rule") or f"科技-{kw}"
        hrs = (now - t).total_seconds() / 3600
        when = t.astimezone(TAIPEI).strftime("%m-%d %H:%M")
        if e.get("applied") is True:
            out["ok"].append(pid)
            out["lines"].append(f"✅ {pid}（{when} 發）規則「{rule}」已登記套用 {e.get('applied_at') or ''}")
            continue
        out["missing"].append(pid)
        out["lines"].append(
            f"⚠️ {pid}（{when} 發，已過 {hrs:.1f} 小時）IG {p.get('ig')} 還沒登記在 Business Suite 套用規則「{rule}」"
            f"（關鍵字「{kw}」）→ 留言的人收不到私訊。照 {GUIDE} 套用後，把 social/tc/meta_rules_applied.json 這篇改 applied=true")
    return out


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description="頻道② IG 私訊規則套用檢查")
    ap.add_argument("--now", default="", help="測試用：假裝現在時間（ISO）")
    a = ap.parse_args(argv)
    now = _ts(a.now) if a.now else datetime.now(TAIPEI)
    r = check(now, _load(POSTED, {}), _load(REGISTRY, {}), _load(CONFIG, {}))
    for ln in r["lines"]:
        print(ln)
        if ln.startswith("⚠️"):
            print(f"::warning::{ln}")
    if not r["lines"]:
        print("近期沒有需要套用私訊規則的已發貼文")
    gh = os.environ.get("GITHUB_OUTPUT")
    if gh:
        with open(gh, "a", encoding="utf-8") as f:
            f.write(f"ids={' '.join(r['missing'])}\nok_ids={' '.join(r['ok'])}\n")
            f.write("problems<<__TC_EOF__\n" + "\n".join(x for x in r["lines"] if x.startswith("⚠️")) + "\n__TC_EOF__\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
