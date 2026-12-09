"""來源健康紀錄（2026-11-06 稽核 B）：跨執行累積、同日去重、成功歸零。"""
from pipeline.util import source_health as sh


def test_連續失敗按天累積_同一天多輪只算一次():
    h = {}
    fail = {"twse.price_daily": {"ok": False, "rows": 0, "error": "HTTP 500"}}
    for day in ("2026-11-02", "2026-11-03", "2026-11-03", "2026-11-03"):  # 三輪同一天
        h = sh.update(h, fail, day)
    assert h["twse.price_daily"]["consecutive_fail"] == 2
    assert h["twse.price_daily"]["last_error"] == "HTTP 500"


def test_成功就歸零_並記最新資料日期():
    h = {"x": {"last_ok_date": None, "consecutive_fail": 3, "last_fail_date": "2026-11-04", "last_error": "e"}}
    h = sh.update(h, {"x": {"ok": True, "rows": 10}}, "2026-11-05")
    assert h["x"]["consecutive_fail"] == 0
    assert h["x"]["last_ok_date"] == "2026-11-05"
    assert h["x"]["last_error"] is None


def test_沒有ok欄位的不是來源_略過():
    h = sh.update({}, {"price_daily": {"stored": 1200}}, "2026-11-05")
    assert h == {}


def test_failing_門檻兩天():
    h = {"a": {"consecutive_fail": 1}, "b": {"consecutive_fail": 2, "last_ok_date": "2026-11-01"}}
    assert [x["source"] for x in sh.failing(h)] == ["b"]


def test_meta_payload帶出連續失敗來源(monkeypatch, tmp_path):
    import json as _j
    import pipeline.build_payload as bp
    (tmp_path / "source_health.json").write_text(_j.dumps(
        {"twse.price_daily": {"consecutive_fail": 2, "last_ok_date": "2026-11-02", "last_error": "HTTP 500"},
         "tpex.price_daily": {"consecutive_fail": 0, "last_ok_date": "2026-11-05"}}))
    (tmp_path / "last_run.json").write_text(_j.dumps({"errors": [], "empty": []}))
    monkeypatch.setattr(bp.config, "STATE", tmp_path)
    monkeypatch.setattr(bp.freshness, "check", lambda *a, **k: {})
    m = bp.meta_payload("2026-11-05", 10)
    assert [x["source"] for x in m["source_failing"]] == ["twse.price_daily"]
    assert m["last_run_errors"] == []


def test_inst輪也要記_且狀態沒變時不算變動(tmp_path):
    """2026-12-09 事故：inst 輪以前完全不寫健康紀錄。persist 的回傳值決定 inst 輪要不要 commit。"""
    p = tmp_path / "source_health.json"
    steps = {"finmind.institutional": {"ok": True, "rows": 800}, "inst_official": {"ok": True, "rows": 881, "date": "2026-12-08"}}
    assert sh.persist(p, steps, "2026-12-08", now_iso="2026-12-08T08:15:00+00:00") is True   # 第一次寫入＝變動
    assert sh.persist(p, steps, "2026-12-08", now_iso="2026-12-08T08:45:00+00:00") is False  # 只有 last_seen 變，不算
    h = sh.load(p)
    assert h["finmind.institutional"]["last_ok_date"] == "2026-12-08"
    assert h["inst_official"]["last_ok_date"] == "2026-12-08"          # 步驟自帶的資料日優先
    assert h["finmind.institutional"]["last_seen"] == "2026-12-08T08:45:00+00:00"


def test_trade_date為空時用備用日_不把今天蓋上去():
    """news 輪拿不到交易日時，備用日由呼叫端傳入（湖裡最新價量日），不是執行當天日期。"""
    h = sh.update({}, {"mktfut.fut_inst": {"ok": True, "rows": 5}}, "2026-12-08")
    assert h["mktfut.fut_inst"]["last_ok_date"] == "2026-12-08"
    assert h["mktfut.fut_inst"]["last_ok_date"] != "2026-12-09"


def test_跳過與失敗分開記_沒跑的不動():
    h = {"finmind.otc_60m": {"last_ok_date": "2026-12-05", "consecutive_fail": 1, "last_fail_date": "2026-12-06",
                             "last_error": "e", "last_seen": "x"}}
    h = sh.update(h, {"finmind.otc_60m": {"ok": True, "rows": 0, "skipped": "已在湖裡"}}, "2026-12-07")
    assert h["finmind.otc_60m"]["last_state"] == "skipped"
    assert h["finmind.otc_60m"]["consecutive_fail"] == 0
    h = sh.update(h, {"finmind.stock_info": {"ok": False, "rows": 0, "error": "HTTP 402"}}, "2026-12-07")
    assert h["finmind.stock_info"]["last_state"] == "fail"
    assert "finmind.otc_60m" in h and h["finmind.otc_60m"]["last_state"] == "skipped"  # 本輪沒出現的來源不動
