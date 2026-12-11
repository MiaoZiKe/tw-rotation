"""2026-12-11 誤報修復：盤前（台北 08:37～08:43）那輪，兩個來源被記成「連續失敗」。

- mis.index_minute：清晨檔案清空，三檔都 0 筆 → 以前記 ok:false「回空（0 筆）」。
- optivx.daily：FinMind 回 3080 列但正式場次還沒算得出 → 以前記 error「算不出隱含波動率」。
兩者都是「今天還沒出」，盤前／週末要宣告 skipped；盤中、盤後同樣的結果仍是真失敗，不准放水。
"""
from datetime import date, datetime

import pandas as pd
import pytest

from pipeline import run_daily
from pipeline.sources import mis, optivx
from pipeline.util.tpe_clock import pre_open, TPE

PRE = datetime(2026, 12, 11, 8, 43, tzinfo=TPE)     # 週五盤前（實際出事的時間）
SESSION = datetime(2026, 12, 11, 10, 30, tzinfo=TPE)  # 週五盤中
AFTER = datetime(2026, 12, 11, 15, 40, tzinfo=TPE)    # 週五盤後
SAT = datetime(2026, 12, 12, 10, 0, tzinfo=TPE)       # 週六

# 只有夜盤列、算不出任何一天的原始資料（normalize 會把 after_market 濾掉）
NO_REGULAR = [{"date": "2026-12-11", "contract_date": "202612", "strike_price": 30000,
               "call_put": "call", "trading_session": "after_market",
               "settlement_price": 100, "close": 100}] * 3


# ---------------------------------------------------------------- 時鐘判斷
@pytest.mark.parametrize("now,expect", [(PRE, True), (SAT, True), (SESSION, False), (AFTER, False)])
def test_pre_open_只在盤前與週末成立(now, expect):
    assert pre_open(now) is expect


# ---------------------------------------------------------------- optivx
def test_optivx_盤前算不出_記skipped_不記失敗():
    out = optivx.daily_update(today=date(2026, 12, 11), fetch=lambda s, e: list(NO_REGULAR),
                              last="2026-12-10", now=PRE)
    assert out.empty
    assert "skipped" in out.attrs and "error" not in out.attrs


def test_optivx_盤後算不出_仍記失敗():
    out = optivx.daily_update(today=date(2026, 12, 11), fetch=lambda s, e: list(NO_REGULAR),
                              last="2026-12-10", now=AFTER)
    assert out.empty and "error" in out.attrs and "skipped" not in out.attrs
    assert "算不出隱含波動率" in out.attrs["error"]


def test_optivx_盤中算不出_仍記失敗():
    out = optivx.daily_update(today=date(2026, 12, 11), fetch=lambda s, e: list(NO_REGULAR),
                              last="2026-12-10", now=SESSION)
    assert "error" in out.attrs


def test_optivx_盤前沒有任何列_照舊skipped():
    out = optivx.daily_update(today=date(2026, 12, 11), fetch=lambda s, e: [],
                              last="2026-12-10", now=PRE)
    assert "skipped" in out.attrs and "error" not in out.attrs


# ---------------------------------------------------------------- mis 分時
@pytest.fixture
def _clean(monkeypatch):
    run_daily.RESULT["steps"].clear()
    run_daily.RESULT["empty"].clear()
    yield


def _patch_mis_empty(monkeypatch, now):
    monkeypatch.setattr(run_daily, "_tpe_now", lambda: now)
    monkeypatch.setattr(mis, "index_minute_bars", lambda *a, **k: pd.DataFrame())


def test_mis_盤前三檔都空_記skipped_不記失敗(monkeypatch, _clean):
    _patch_mis_empty(monkeypatch, PRE)
    run_daily.step("mis.index_minute", run_daily.collect_index_minute)
    s = run_daily.RESULT["steps"]["mis.index_minute"]
    assert s["ok"] is True and "skipped" in s
    assert "mis.index_minute" not in run_daily.RESULT["empty"]


def test_mis_盤中三檔都空_仍記失敗(monkeypatch, _clean):
    _patch_mis_empty(monkeypatch, SESSION)
    run_daily.step("mis.index_minute", run_daily.collect_index_minute)
    assert run_daily.RESULT["steps"]["mis.index_minute"]["ok"] is False
    assert "mis.index_minute" in run_daily.RESULT["empty"]


def test_mis_盤後三檔都空_仍記失敗(monkeypatch, _clean):
    _patch_mis_empty(monkeypatch, AFTER)
    run_daily.step("mis.index_minute", run_daily.collect_index_minute)
    assert run_daily.RESULT["steps"]["mis.index_minute"]["ok"] is False


# ---------------------------------------------------------------- last_ok_date 以資料日為準（12-11 晚間修）
def test_optivx_湖已到今天_回報資料日():
    out = optivx.daily_update(today=date(2026, 12, 11), fetch=lambda s, e: [], last="2026-12-11", now=AFTER)
    assert out.attrs["skipped"] and out.attrs["date"] == "2026-12-11"


def test_step帶出來源的資料日_health用它而非價量日(monkeypatch):
    from pipeline.util import source_health
    monkeypatch.setattr(run_daily, "RESULT", {"steps": {}, "errors": [], "empty": []})
    df = pd.DataFrame()
    df.attrs["skipped"] = "湖裡已有"
    df.attrs["date"] = "2026-12-11"
    run_daily.step("x.src", lambda: df)
    h = source_health.update({}, run_daily.RESULT["steps"], "2026-12-10")   # 價量日還停在 T-1
    assert h["x.src"]["last_ok_date"] == "2026-12-11"
