"""頻道② IG 私訊規則套用檢查（scripts/tc_meta_rules_check.py）與 tc_ig_dm 只讀黃燈（2026-12-08）。"""
import json
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import tc_ig_dm as D  # noqa: E402
import tc_meta_rules_check as MR  # noqa: E402

TPE = timezone(timedelta(hours=8))
CFG = {"keywords": ["透明"], "post_keywords": {"resist2": ["顯影"], "asml": ["ASML"]},
       "legal_reviewed": True, "ig_dm": {"enabled": True, "mode": "poll", "public_fallback": False}}
POSTED = {"posts": [
    {"id": "20261207_resist1", "first_posted_at": "2026-12-07T17:05:34+08:00", "ig": "x", "ids_ig": "111"},
    {"id": "20261208_resist2", "first_posted_at": "2026-12-08T18:05:34+08:00", "ig": "y", "ids_ig": "222"},
]}


def _reg(applied=False, at=None):
    return {"check_since": "2026-12-08", "grace_hours": 1,
            "posts": {"20261208_resist2": {"rule": "科技-顯影", "keyword": "顯影", "applied": applied, "applied_at": at}}}


def test_grace_hour_not_yet():
    r = MR.check(datetime(2026, 12, 8, 18, 50, tzinfo=TPE), POSTED, _reg(), CFG)
    assert r["missing"] == [] and r["ok"] == []


def test_missing_after_one_hour_and_since_filter():
    r = MR.check(datetime(2026, 12, 8, 19, 30, tzinfo=TPE), POSTED, _reg(), CFG)
    assert r["missing"] == ["20261208_resist2"]           # 12-07 那篇在 check_since 前，不追溯
    assert "科技-顯影" in r["lines"][0] and r["lines"][0].startswith("⚠️")


def test_applied_ok():
    r = MR.check(datetime(2026, 12, 8, 22, 0, tzinfo=TPE), POSTED, _reg(True, "2026-12-08T21:00+08:00"), CFG)
    assert r["missing"] == [] and r["ok"] == ["20261208_resist2"]


def _run(tmp_path, monkeypatch, registry, comments):
    for name, obj in (("cfg.json", CFG), ("posted.json", POSTED), ("reg.json", registry)):
        (tmp_path / name).write_text(json.dumps(obj, ensure_ascii=False), encoding="utf-8")
    monkeypatch.setattr(D.T, "tokens_from", lambda env: {"ig": "tok"})
    monkeypatch.setattr(D.T, "preflight", lambda *a: ("999", "tech"))
    monkeypatch.setattr(D, "messaging_ctx", lambda uid, tok: (None, "權杖看不到粉絲專頁"))
    calls = []

    def api(kind, method, path, tok, params=None):
        calls.append((method, path))
        if path.endswith("/media"):
            return {"data": [{"id": "222", "timestamp": "2026-12-08T10:05:34+0000", "comments_count": len(comments)}]}
        if path.endswith("/comments"):
            return {"data": comments}
        raise AssertionError(path)

    monkeypatch.setattr(D.T, "api", api)
    out = tmp_path / "gh_out"
    monkeypatch.setenv("GITHUB_OUTPUT", str(out))
    rc, res = D.run({}, datetime(2026, 12, 8, 20, 0, tzinfo=TPE), False, tmp_path / "cfg.json", tmp_path / "state.json",
                    tmp_path / "posted.json", tmp_path / "reg.json")
    assert all(m == "GET" for m, _ in calls)                  # 只讀，不回、不私訊
    return rc, res, out.read_text(encoding="utf-8") if out.exists() else ""


C = [{"id": "c1", "text": "顯影", "timestamp": "2026-12-08T10:30:00+0000", "from": {"id": "u1", "username": "a"}},
     {"id": "c2", "text": "好看", "timestamp": "2026-12-08T10:40:00+0000", "from": {"id": "u2", "username": "b"}},
     {"id": "c3", "text": "透明", "timestamp": "2026-12-08T10:41:00+0000", "from": {"id": "u3", "username": "c"}}]


def test_ig_dm_readonly_warns_when_not_applied(tmp_path, monkeypatch, capsys):
    rc, res, out = _run(tmp_path, monkeypatch, _reg(), C)
    assert rc == 0 and res["unhandled"] == {"20261208_resist2": 1}
    assert "unhandled=20261208_resist2" in out
    log = capsys.readouterr().out
    assert "::warning::" in log and "安靜跳過" not in log and "改用保底" not in log and "public" not in res
    assert "u1" not in log and "a" + "\n" not in log           # 不印帳號
    assert not (tmp_path / "state.json").exists()


def test_ig_dm_readonly_quiet_when_applied_before_comment(tmp_path, monkeypatch):
    rc, res, out = _run(tmp_path, monkeypatch, _reg(True, "2026-12-08T18:10+08:00"), C)
    assert res["unhandled"] == {} and "unhandled=\n" in out


def test_ig_dm_readonly_comment_before_apply_still_unhandled(tmp_path, monkeypatch):
    rc, res, out = _run(tmp_path, monkeypatch, _reg(True, "2026-12-08T19:00+08:00"), C)
    assert res["unhandled"] == {"20261208_resist2": 1}
