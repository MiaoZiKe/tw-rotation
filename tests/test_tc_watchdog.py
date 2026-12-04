"""頻道② 發文監工（scripts/tc_watchdog.py）：時段規則、到點判斷、明天的稿檢查。"""
import sys
from datetime import date, datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import tc_post as TP  # noqa: E402
import tc_watchdog as W  # noqa: E402

CFG = {"enabled": True, "threads": True, "ig": True, "per_day": 1, "min_gap_hours": 0.0}


def _post(q: Path, name: str, when: str, wd: str, status: str = "approved"):
    d = q / name
    d.mkdir(parents=True)
    (d / "post.md").write_text(
        f"---\nchannel: tc\nstatus: {status}\nscheduled_at: {when}\nweekday: {wd}\n"
        "platforms: ig, threads\nmedia: video\nvideo: v.mp4\nimages: cover.jpg\n---\n本文\n", encoding="utf-8")
    (d / "v.mp4").write_bytes(b"0")
    (d / "cover.jpg").write_bytes(b"0")
    (d / "ig.txt").write_text("文案", encoding="utf-8")
    (d / "threads.txt").write_text("【主文】\n主文\n【第 1 則留言】\n留言", encoding="utf-8")


def test_時段公式逐日交錯():
    assert W.slot_for(date(2026, 12, 5)) == "17:00"
    assert W.slot_for(date(2026, 12, 6)) == "18:00"
    assert W.slot_for(date(2026, 12, 31)) == "17:00"   # 佇列與排程表都是 17:00（#124 範例筆誤）
    assert W.slot_for(date(2027, 1, 1)) == "18:00"
    assert W.slot_for(date(2027, 1, 23)) == "18:00"
    assert W.slot_for(date(2026, 12, 4)) is None


def test_到點才算due(tmp_path):
    _post(tmp_path / "q", "20261205_a", "2026-12-05T17:00+08:00", "六")
    early = W.scan(datetime(2026, 12, 5, 16, 59, tzinfo=TP.TAIPEI), tmp_path / "q", tmp_path / "s", CFG)
    late = W.scan(datetime(2026, 12, 5, 17, 7, tzinfo=TP.TAIPEI), tmp_path / "q", tmp_path / "s", CFG)
    assert early["due_ids"] == [] and late["due_ids"] == ["20261205_a"]


def test_明天時段錯星期錯未核准都抓(tmp_path):
    q = tmp_path / "q"
    _post(q, "20261206_b", "2026-12-06T17:00+08:00", "六", status="draft")   # 應 18:00、應是日
    r = W.scan(datetime(2026, 12, 5, 18, 47, tzinfo=TP.TAIPEI), q, tmp_path / "s", CFG)
    msg = "；".join(r["tomorrow_problems"])
    assert "規則是 18:00" in msg and "星期對不上" in msg and "draft" in msg


def test_明天正常不通知(tmp_path):
    q = tmp_path / "q"
    _post(q, "20261206_b", "2026-12-06T18:00+08:00", "日")
    r = W.scan(datetime(2026, 12, 5, 18, 47, tzinfo=TP.TAIPEI), q, tmp_path / "s", CFG)
    assert r["tomorrow_problems"] == [] and r["problems"] == []


def test_明天沒稿要通知(tmp_path):
    (tmp_path / "q").mkdir()
    r = W.scan(datetime(2026, 12, 5, 18, 47, tzinfo=TP.TAIPEI), tmp_path / "q", tmp_path / "s", CFG)
    assert "沒有影片稿" in r["tomorrow_problems"][0]


def test_posted缺網址要通知(tmp_path):
    q = tmp_path / "q"
    _post(q, "20261205_a", "2026-12-05T17:00+08:00", "六", status="posted")
    p = q / "20261205_a" / "post.md"
    p.write_text(p.read_text(encoding="utf-8").replace("status: posted", "status: posted\nurls_ig: https://x"), encoding="utf-8")
    r = W.scan(datetime(2026, 12, 5, 18, 0, tzinfo=TP.TAIPEI), q, tmp_path / "s", CFG)
    assert r["problems"] and "threads" in r["problems"][0]


def test_監工workflow不准cancel_in_progress():
    s = (Path(__file__).resolve().parents[1] / ".github/workflows/tc_watchdog.yml").read_text(encoding="utf-8")
    assert "cancel-in-progress: false" in s and "cancel-in-progress: true" not in s
