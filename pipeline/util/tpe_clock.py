"""台北時間與「盤前／休市」判斷（2026-12-11）。

為什麼要有這支：來源的「回空」有兩種完全不同的意思。
- 盤前（台北 09:00 以前）或週末：證交所 mis 分時檔每天清晨才清空成今天的空檔，
  optivx（TXO）的正式場次要盤後才算得出 → 「今天還沒出」是常態，不是壞掉。
- 盤中或盤後（09:00 以後的平日）：同樣的空就是真的失敗。
所以判斷只看台北時間，不看 GitHub 排程的 phase（排程會延遲、phase 也不一定對得上時鐘）。
"""
from __future__ import annotations

from datetime import datetime, timedelta, timezone

TPE = timezone(timedelta(hours=8))
OPEN_HHMM = (9, 0)


def tpe_now() -> datetime:
    return datetime.now(TPE)


def pre_open(now: datetime | None = None) -> bool:
    """台北現在是週末，或平日 09:00 以前（當日正式場次還沒開始）。"""
    now = now or tpe_now()
    return now.weekday() >= 5 or (now.hour, now.minute) < OPEN_HHMM
