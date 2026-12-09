"""來源健康紀錄 data/_state/source_health.json（2026-11-06 稽核 B）。

為什麼要跨執行累積：單看「這一輪 ok／false」看不出某來源已經連續壞三天。
這裡每個來源記：最後一次真的有資料的交易日（last_ok_date）、連續失敗幾天（consecutive_fail）、最後的錯誤原因。

計數以「天」為單位，不是以「執行次數」：一天跑三輪（15:30／18:30／21:30）都失敗，只算一天。
同一天多次寫入是冪等的（last_fail_date 去重）。
"""
from __future__ import annotations

import json
from pathlib import Path

ERR_EMPTY = "回空（0 筆）"


def update(health: dict, steps: dict, day: str, *, now_iso: str | None = None) -> dict:
    """依本輪 RESULT["steps"] 更新健康紀錄（純函式，不碰檔案）。

    只看帶 "ok" 欄位的步驟（那是來源層級）；只有 stored／stored 計數的表格列不算來源。
    day：呼叫端給的備用資料日（YYYY-MM-DD）。步驟若自帶 "date"（例如官方法人的資料日），以步驟自己的為準。
    last_state 分三種，不混在一起：
      ok      ：這輪真的抓到資料
      skipped ：這輪沒抓（湖裡已有、額度用完、未到時間）——不是失敗，也不是成功抓到新資料
      fail    ：真的失敗（回空或例外）
    本輪沒出現在 steps 裡的來源一律不動：「沒跑」不能被記成失敗，也不能把舊的成功日蓋掉。
    """
    out = {k: dict(v) for k, v in (health or {}).items()}
    for name, info in (steps or {}).items():
        if not isinstance(info, dict) or "ok" not in info:
            continue
        e = out.get(name, {"last_ok_date": None, "consecutive_fail": 0, "last_fail_date": None,
                           "last_error": None, "last_seen": None})
        e["last_seen"] = now_iso or e.get("last_seen")
        if info.get("ok"):
            e["last_ok_date"] = str(info.get("date") or day)[:10]
            e["consecutive_fail"] = 0
            e["last_error"] = None
            e["last_state"] = "skipped" if info.get("skipped") else "ok"
        else:
            e["last_state"] = "fail"
            if e.get("last_fail_date") != day:          # 同一天只計一次
                e["consecutive_fail"] = int(e.get("consecutive_fail") or 0) + 1
                e["last_fail_date"] = day
            e["last_error"] = str(info.get("error") or ERR_EMPTY)[:300]
        out[name] = e
    return out


_STATUS_KEYS = ("last_ok_date", "consecutive_fail", "last_fail_date", "last_error", "last_state")


def persist(path: Path, steps: dict, day: str, *, now_iso: str | None = None) -> bool:
    """讀檔、更新、寫回；回傳「狀態欄位」有沒有變（不看 last_seen）。

    為什麼不看 last_seen：每輪的時間戳都會變，如果拿它判斷，inst 輪每 30 分鐘都會 commit 一次。
    inst 輪靠這個回傳值決定要不要讓工作流 commit（沒變就不 commit、不部署）。
    """
    before = load(path)
    after = update(before, steps, day, now_iso=now_iso)
    changed = any(
        {k: before.get(n, {}).get(k) for k in _STATUS_KEYS} != {k: after[n].get(k) for k in _STATUS_KEYS}
        for n in after
    ) or set(after) != set(before)
    save(path, after)
    return changed


def load(path: Path) -> dict:
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}


def save(path: Path, health: dict) -> None:
    path.write_text(json.dumps(health, ensure_ascii=False, indent=2, sort_keys=True), encoding="utf-8")


def failing(health: dict, min_days: int = 2) -> list[dict]:
    """連續失敗達 min_days 天的來源（給資料狀態列用）。門檻 2 天：單日回空可能是端點偶發，兩天才講。"""
    out = []
    for name, e in sorted(health.items()):
        n = int(e.get("consecutive_fail") or 0)
        if n >= min_days:
            out.append({"source": name, "days": n, "last_ok_date": e.get("last_ok_date"),
                        "last_error": e.get("last_error")})
    return out
