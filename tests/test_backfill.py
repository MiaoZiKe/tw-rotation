"""歷史回補的額度處理。

真實事故（2026-09-11）：前一個 Actions run 把同一小時的 FinMind 額度吃掉，
下一個 run 的本機計數器從 0 起算，伺服器回 402 被當成「這檔沒資料」，
迴圈把 400 檔全部跑完、什麼都沒抓到就宣告結束。
"""
from __future__ import annotations

import json
import sys
from datetime import date, timedelta
from pathlib import Path

import pandas as pd
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from pipeline import config, run_backfill  # noqa: E402
from pipeline.util import http  # noqa: E402

#: two_step_plan 會把健檢短路成「一律通過」；驗健檢本身的測試要用這支真的
_real_finmind_reachable = run_backfill.finmind_reachable


@pytest.fixture()
def sandbox(tmp_path, monkeypatch):
    """資料湖、進度檔、額度檔全部指到暫存目錄。"""
    monkeypatch.setattr(config, "DATA", tmp_path / "data")
    monkeypatch.setattr(config, "STATE", tmp_path / "state")
    (tmp_path / "data").mkdir()
    (tmp_path / "state").mkdir()
    monkeypatch.setattr(http, "_QUOTA_FILE", tmp_path / "state" / "finmind_quota.json")
    monkeypatch.setattr(run_backfill, "PROGRESS", tmp_path / "state" / "backfill_progress.json")
    run_backfill._cov_cache.clear()
    return tmp_path


class _Resp:
    def __init__(self, status, payload):
        self.status_code = status
        self._payload = payload
        self.text = json.dumps(payload)

    def json(self):
        return self._payload


def test_402_marks_quota_exhausted(sandbox, monkeypatch):
    """伺服器回 402 → 本機額度歸零，後續呼叫不再打 API。"""
    calls = []

    class _S:
        def get(self, url, **kw):
            calls.append(url)
            return _Resp(402, {"msg": "Requests exceed the limit. Please try again later", "status": 402})

    monkeypatch.setattr(http, "session", lambda: _S())
    assert http.finmind_budget_left() > 1
    assert http.finmind_get("TaiwanStockMonthRevenue", data_id="2330", start_date="2016-01-01") is None
    assert http.finmind_budget_left() == 0
    # 第二次呼叫直接被本機計數器擋下，不會再打到伺服器
    assert http.finmind_get("TaiwanStockMonthRevenue", data_id="2454", start_date="2016-01-01") is None
    assert len(calls) == 1


def test_backfill_stops_on_rate_limit_and_does_not_mark_done(sandbox, monkeypatch):
    codes = ["2330", "2454", "2317", "2308"]
    monkeypatch.setattr(run_backfill, "target_codes", lambda limit: codes)

    served = []

    def fake_revenue(code, start, wait=False):
        served.append(code)
        if len(served) <= 2:
            return pd.DataFrame({"ym": ["2016-01"], "code": [code], "revenue": [1.0]})
        http.finmind_mark_exhausted()          # 第三檔開始撞到伺服器限流
        return pd.DataFrame()

    monkeypatch.setattr(run_backfill.finmind, "month_revenue", fake_revenue)
    summary = run_backfill.run("revenue", None, "2016-01-01")

    prog = json.loads(run_backfill.PROGRESS.read_text())
    assert summary["exhausted"] is True
    assert prog["done"].get("revenue:2330") and prog["done"].get("revenue:2454")
    assert "revenue:2317" not in prog["done"], "被限流的那檔不能記成做過"
    assert "revenue:2308" not in prog["done"], "限流後要立刻停，不能繼續燒剩下的檔"
    assert prog["complete"]["revenue"]["done"] is False


def test_backfill_marks_complete_and_skips_etf(sandbox, monkeypatch):
    codes = ["2330", "0050", "00878"]
    monkeypatch.setattr(run_backfill, "target_codes", lambda limit: codes)
    asked = []

    def fake_fin(code, start, wait=False):
        asked.append(code)
        return pd.DataFrame({"year": [2016], "quarter": [1], "period_end": ["2016-03-31"],
                             "code": [code], "type": ["EPS"], "value": [1.0]})

    monkeypatch.setattr(run_backfill.finmind, "financial_statements", fake_fin)
    summary = run_backfill.run("financial", None, "2016-01-01")

    assert asked == ["2330"], "ETF 沒有財報，不該去問 FinMind"
    prog = json.loads(run_backfill.PROGRESS.read_text())
    assert prog["done"]["financial:0050"] and prog["done"]["financial:00878"]
    assert prog["complete"]["financial"]["done"] is True
    assert summary["exhausted"] is False

    # 再跑一次：全部跳過、旗標維持 done
    asked.clear()
    run_backfill._cov_cache.clear()
    summary2 = run_backfill.run("financial", None, "2016-01-01")
    assert asked == []
    assert summary2["skipped"] == 3


def test_no_data_is_marked_done_when_budget_remains(sandbox, monkeypatch):
    monkeypatch.setattr(run_backfill, "target_codes", lambda limit: ["9999"])
    monkeypatch.setattr(run_backfill.finmind, "balance_sheet", lambda c, s, wait=False: pd.DataFrame())
    summary = run_backfill.run("balance", None, "2016-01-01")
    prog = json.loads(run_backfill.PROGRESS.read_text())
    assert summary["no_data"] == 1
    assert prog["done"]["balance:9999"] == run_backfill.NO_DATA, "回空要記成確認無資料，不是「補到了」"
    assert prog["done"]["balance:9999"], "但仍是真值：下一輪照樣跳過、不再花額度"


# ------------------------------------------------------------------ v3：done_key 帶起始日、新資料集、回補計畫

def _revenue_df(code):
    return pd.DataFrame({"ym": ["2016-01"], "code": [code], "revenue": [1.0]})


def test_done_key_keeps_legacy_format_for_default_start(sandbox, monkeypatch):
    """既有進度檔的 "price:2330" 在 start == BACKFILL_START 時仍算做過；
    其他起始日的鍵帶日期，不會跟舊鍵混在一起。"""
    monkeypatch.setattr(config, "BACKFILL_START", "2016-01-01")
    assert run_backfill.done_key_of("price", "2330", "2016-01-01") == "price:2330"
    assert run_backfill.done_key_of("price", "2330", "2000-01-01") == "price@2000-01-01:2330"
    assert run_backfill.done_key_of("dividend", "2330", "2026-01-01", tag="m2026-09") == "dividend@m2026-09:2330"
    assert run_backfill.datasets_key_of("revenue+financial+balance", "2016-01-01") == "balance+financial+revenue"
    assert run_backfill.datasets_key_of("price", "2000-01-01") == "price@2000-01-01"
    assert run_backfill.datasets_key_of("dividend+divresult", "2026-01-01", "m2026-09") == "dividend+divresult@m2026-09"

    # 舊格式的 done 鍵 → 預設起始日跳過、不打 API
    run_backfill.PROGRESS.write_text(json.dumps({"done": {"revenue:2330": True}}))
    monkeypatch.setattr(run_backfill, "target_codes", lambda limit: ["2330"])
    asked = []

    def fake_revenue(code, start, wait=False):
        asked.append((code, start))
        return _revenue_df(code)

    monkeypatch.setattr(run_backfill.finmind, "month_revenue", fake_revenue)
    s1 = run_backfill.run("revenue", None, "2016-01-01")
    assert asked == [] and s1["skipped"] == 1

    # 換一個起始日 → 舊鍵不算數，會重抓，並寫成帶日期的新鍵；complete 的鍵也帶日期
    run_backfill._cov_cache.clear()
    s2 = run_backfill.run("revenue", None, "2010-01-01")
    assert asked == [("2330", "2010-01-01")]
    prog = json.loads(run_backfill.PROGRESS.read_text())
    assert prog["done"]["revenue@2010-01-01:2330"] is True
    assert prog["done"]["revenue:2330"] is True, "舊鍵要保留"
    assert prog["complete"]["revenue@2010-01-01"]["done"] is True
    assert s2["revenue"] == 1


def test_new_datasets_wired_and_etf_rules(sandbox, monkeypatch):
    """dividend / divresult 與 margin / holding 對 ETF 都要抓（2026-10-05 起：ETF 有配息，舊規則跳過害配息 0 列）。"""
    monkeypatch.setattr(config, "BACKFILL_START", "2016-01-01")
    monkeypatch.setattr(run_backfill, "target_codes", lambda limit: ["2330", "0050"])
    asked = {"dividend": [], "divresult": [], "margin": [], "holding": []}

    def mk(key, table_df):
        def fetch(code, start, wait=False):
            asked[key].append(code)
            return table_df(code)
        return fetch

    monkeypatch.setattr(run_backfill.finmind, "dividend_events", mk("dividend", lambda c: pd.DataFrame(
        {"code": [c], "period": ["114年"], "kind": ["cash"], "amount": [1.0], "fiscal_year": [2025],
         "announce_date": ["2026-03-01"], "ex_date": [None], "payment_date": [None]})))
    monkeypatch.setattr(run_backfill.finmind, "dividend_results", mk("divresult", lambda c: pd.DataFrame(
        {"date": ["2026-06-11"], "code": [c], "kind": ["息"], "dividend": [6.0],
         "before_price": [2255.0], "reference_price": [2249.0], "open_price": [2250.0]})))
    monkeypatch.setattr(run_backfill.finmind, "margin_history", mk("margin", lambda c: pd.DataFrame(
        {"date": ["2021-01-04"], "code": [c], "margin_balance": [1.0], "margin_change": [0.0],
         "short_balance": [0.0], "short_change": [0.0], "margin_buy": [0.0], "margin_sell": [0.0],
         "short_sell": [0.0], "short_cover": [0.0], "offset": [0.0]})))
    monkeypatch.setattr(run_backfill.finmind, "holding_history", mk("holding", lambda c: pd.DataFrame(
        {"date": ["2021-01-08"], "code": [c], "level": [15], "level_label": ["1,000,001以上"],
         "holders": [5], "shares": [9000.0], "pct": [60.0]})))

    s1 = run_backfill.run("dividend+divresult", None, "2016-01-01")
    assert asked["dividend"] == ["2330", "0050"] and asked["divresult"] == ["2330", "0050"], "ETF 也要抓配息"
    assert s1["dividend"] == 2 and s1["divresult"] == 2
    prog = json.loads(run_backfill.PROGRESS.read_text())
    assert prog["done"]["dividend:0050"] and prog["done"]["divresult:0050"]
    assert prog["complete"]["dividend+divresult"]["done"] is True

    s2 = run_backfill.run("margin+holding", None, "2021-01-01")
    assert asked["margin"] == ["2330", "0050"] and asked["holding"] == ["2330", "0050"], "ETF 有融資券與股權分散"
    assert s2["margin"] == 2 and s2["holding"] == 2
    prog = json.loads(run_backfill.PROGRESS.read_text())
    assert prog["done"]["margin@2021-01-01:0050"] and prog["done"]["holding@2021-01-01:2330"]
    assert prog["complete"]["holding+margin@2021-01-01"]["done"] is True

    # 真的寫進了既有的表
    from pipeline.util import store
    assert set(store.read("margin_daily")["code"]) == {"2330", "0050"}
    assert set(store.read("shareholding_weekly")["code"]) == {"2330", "0050"}
    assert store.read("dividend_events").iloc[0]["kind"] == "cash"
    assert store.read("dividend_results").iloc[0]["date"] == "2026-06-11"


@pytest.fixture()
def two_step_plan(monkeypatch):
    """兩步驟計畫（+ 自動附加的月更新步驟）；scope 各一種。"""
    monkeypatch.setattr(config, "BACKFILL_START", "2016-01-01")
    steps = [
        {"datasets": "revenue", "start": "2016-01-01", "scope": "universe"},
        {"datasets": "price", "start": "2000-01-01", "scope": "groups"},
    ]
    monkeypatch.setattr(run_backfill, "PLANS", {"default": steps})
    monkeypatch.setattr(run_backfill, "target_codes", lambda limit: ["2330", "2454"])
    # run_plan 第一件事是 FinMind 健檢（1 次請求）。這幾個計畫測試驗的是計畫本身，
    # 健檢另外有專屬測試（test_token_掛掉時整輪不跑…），這裡直接當作通。
    monkeypatch.setattr(run_backfill, "finmind_reachable", lambda prog: True)
    monkeypatch.setattr(run_backfill.loader, "membership",
                        lambda cfg=None, **k: pd.DataFrame({"code": ["2330", "2330", "3034"], "group_id": ["a", "b", "a"]}))
    # run_plan 現在第一件事是補指數歷史（3 次請求）。這幾個計畫測試驗的是逐檔那幾步，
    # 不要讓它真的去打 FinMind —— 給一份最小的假資料，讓它一次就補完。
    monkeypatch.setattr(run_backfill.finmind, "index_ohlc",
                        lambda s, end=None, wait=True: pd.DataFrame(
                            {"date": ["2000-01-04", "2000-01-04"], "symbol": ["TSE", "OTC"],
                             "open": [1.0, 1.0], "high": [1.0, 1.0], "low": [1.0, 1.0],
                             "close": [1.0, 1.0], "change": [0.0, 0.0], "volume": [1.0, 1.0],
                             "turnover": [1.0, 1.0]}))
    monkeypatch.setattr(run_backfill.finmind, "futures_ohlc",
                        lambda s, end=None, wait=True: pd.DataFrame(
                            {"date": ["2000-01-04"], "symbol": ["FUT"], "open": [1.0], "high": [1.0],
                             "low": [1.0], "close": [1.0], "change": [0.0], "volume": [1.0], "turnover": [1.0]}))
    # ★ 2026-09-27：run_plan 在指數歷史之後還會補大盤分 K（backfill_index_intraday → Yahoo／FinMind 台指期逐筆），
    #   以前沒擋，這幾支測試會真的連外網；容器被出口代理擋掉時每次請求都要重試退避，
    #   完整 pytest 卡在這裡十幾分鐘。計畫測試驗的是逐檔那幾步，分 K 另有專屬測試，這裡直接當作補完。
    monkeypatch.setattr(run_backfill, "backfill_index_intraday", lambda prog, *a, **k: True)
    return steps


def test_plan_stops_when_a_step_is_exhausted(sandbox, monkeypatch, two_step_plan):
    served = {"revenue": [], "price": [], "dividend": [], "divresult": []}

    def fake_revenue(code, start, wait=False):
        served["revenue"].append(code)
        if len(served["revenue"]) == 1:
            return _revenue_df(code)
        http.finmind_mark_exhausted()          # 第二檔撞到限流
        return pd.DataFrame()

    def never(key):
        def fetch(code, start, wait=False):
            served[key].append(code)
            return pd.DataFrame()
        return fetch

    monkeypatch.setattr(run_backfill.finmind, "month_revenue", fake_revenue)
    monkeypatch.setattr(run_backfill.finmind, "price_history", never("price"))
    monkeypatch.setattr(run_backfill.finmind, "dividend_events", never("dividend"))
    monkeypatch.setattr(run_backfill.finmind, "dividend_results", never("divresult"))

    result = run_backfill.run_plan("default", None, today=date(2026, 9, 11))

    assert result["exhausted"] is True and result["done"] is False
    assert result["stopped_at"] == "revenue"
    assert served["price"] == [] and served["dividend"] == [], "第一步額度用盡，後面的步驟不能跑"
    prog = json.loads(run_backfill.PROGRESS.read_text())
    assert prog["complete"]["revenue"]["done"] is False
    assert "price@2000-01-01" not in prog["complete"]
    plan = prog["complete"]["plan:default"]
    assert plan["done"] is False and plan["month"] == "2026-09"
    assert plan["steps"] == {"revenue": False}
    assert run_backfill.plan_is_done(prog, today=date(2026, 9, 11)) is False


def test_plan_marks_done_when_every_step_completes(sandbox, monkeypatch, two_step_plan):
    served = {"revenue": [], "price": [], "dividend": [], "divresult": []}

    def rec(key, df_of):
        def fetch(code, start, wait=False):
            served[key].append((code, start))
            return df_of(code)
        return fetch

    monkeypatch.setattr(run_backfill.finmind, "month_revenue", rec("revenue", _revenue_df))
    monkeypatch.setattr(run_backfill.finmind, "price_history", rec("price", lambda c: pd.DataFrame(
        {"date": ["2000-01-04"], "code": [c], "open": [1.0], "high": [1.0], "low": [1.0], "close": [1.0],
         "change": [0.0], "volume": [1.0], "turnover": [1.0], "transactions": [1.0], "market": ["FINMIND"]})))
    monkeypatch.setattr(run_backfill.finmind, "dividend_events", rec("dividend", lambda c: pd.DataFrame(
        {"code": [c], "period": ["114年"], "kind": ["cash"], "amount": [1.0], "fiscal_year": [2025],
         "announce_date": ["2026-03-01"], "ex_date": [None], "payment_date": [None]})))
    monkeypatch.setattr(run_backfill.finmind, "dividend_results", rec("divresult", lambda c: pd.DataFrame()))

    result = run_backfill.run_plan("default", None, today=date(2026, 9, 11))

    assert result["done"] is True and result["exhausted"] is False
    # universe 步驟用 target_codes、groups 步驟只跑成分股（去重）、月更新步驟只跑成分股且起始為今年 1/1
    assert served["revenue"] == [("2330", "2016-01-01"), ("2454", "2016-01-01")]
    assert served["price"] == [("2330", "2000-01-01"), ("3034", "2000-01-01")]
    assert served["dividend"] == [("2330", "2026-01-01"), ("3034", "2026-01-01")]

    prog = json.loads(run_backfill.PROGRESS.read_text())
    assert prog["done"]["revenue:2330"] is True, "預設起始日維持舊鍵格式"
    assert prog["done"]["price@2000-01-01:3034"] is True
    assert prog["done"]["dividend@m2026-09:2330"] is True, "月更新步驟的鍵帶年月"
    assert prog["done"]["divresult@m2026-09:3034"] == run_backfill.NO_DATA, "回空＝確認無資料"
    plan = prog["complete"]["plan:default"]
    assert plan["done"] is True and plan["month"] == "2026-09" and plan["stopped_at"] is None
    assert plan["steps"] == {"revenue": True, "price@2000-01-01": True,
                             "dividend+divresult@m2026-09": True,
                             "divresult@em2026-09@etf": True,       # ETF 除息結果：每月
                             "etfdiv@w2026-37b@etf": True}          # ETF 配息公告：每週兩輪（2026-10-16）
    assert prog["complete"]["dividend+divresult@m2026-09"]["done"] is True
    assert run_backfill.plan_is_done(prog, today=date(2026, 9, 11)) is True
    assert run_backfill.plan_is_done(prog, today=date(2026, 9, 14)) is False, "換週（ETF 配息公告半週一輪）要變成未完成"
    assert run_backfill.plan_is_done(prog, today=date(2026, 10, 1)) is False, "跨月後計畫要變成未完成"

    # 再跑一次同一個月：全部命中 done_key，一次 API 都不打
    for k in served:
        served[k].clear()
    run_backfill._cov_cache.clear()
    again = run_backfill.run_plan("default", None, today=date(2026, 9, 12))
    assert again["done"] is True and all(v == [] for v in served.values())

    # 下個月：只有月更新步驟會重抓（dividend_events 沒有時間欄位，靠 respect_time=False 才不會被誤判成已補過）
    run_backfill._cov_cache.clear()
    nxt = run_backfill.run_plan("default", None, today=date(2026, 10, 5))
    assert nxt["done"] is True
    assert served["revenue"] == [] and served["price"] == []
    assert served["dividend"] == [("2330", "2026-01-01"), ("3034", "2026-01-01")]
    prog = json.loads(run_backfill.PROGRESS.read_text())
    assert prog["done"]["dividend@m2026-10:2330"] is True
    assert prog["complete"]["plan:default"]["month"] == "2026-10"


def test_already_covered_respect_time_false_ignores_data(sandbox, monkeypatch):
    from pipeline.util import store
    store.append("dividend_events", pd.DataFrame(
        {"code": ["2330"], "period": ["114年"], "kind": ["cash"], "amount": [1.0]}))
    run_backfill._cov_cache.clear()
    assert run_backfill.already_covered("dividend_events", "2330", "2026-01-01") is True, "沒有時間欄位 → 有資料就算補過"
    assert run_backfill.already_covered("dividend_events", "2330", "2026-01-01", respect_time=False) is False


def test_monthly_step_and_unknown_plan():
    step = run_backfill.monthly_step(date(2026, 2, 3))
    assert step == {"datasets": "dividend+divresult", "start": "2026-01-01",
                    "scope": "groups", "tag": "m2026-02"}
    assert run_backfill.plan_steps("default", date(2026, 2, 3))[-3] == step
    assert len(run_backfill.plan_steps("default")) == len(run_backfill.PLAN_DEFAULT) + 3  # 族群月更新＋ETF 除息結果月更新＋ETF 配息公告每週兩輪
    with pytest.raises(KeyError):
        run_backfill.plan_steps("nope")


# --------------------------------------------- 「整個資料集回空」不等於「這些股票沒資料」
# 真實事故（2026-09-12，2026-09-19 才查出來）：
# FinMind 免費層不開 TaiwanStockHoldingSharesPer，於是 holding 那一步 500 檔全部回空，
# 每一檔都被「額度還在卻拿不到東西 → 記成做過」寫死了 done 鍵。
# 結果是 shareholding_weekly 一列都沒進來、再也沒有任何一輪會重問，
# 而網站上「大戶 4 週變化」需要 5 筆週資料，所以全市場每一檔都永遠顯示「—」。
# 這一組測試守住的分界是：一次都沒拿到 → 判定資料集不開放，不寫 done；
# 拿到過至少一次 → 其餘回空的就是真的沒資料，照舊寫 done。

def test_整組資料集全部回空時不寫done(sandbox, monkeypatch):
    codes = ["2330", "2454", "2317", "2382"]
    monkeypatch.setattr(run_backfill, "target_codes", lambda limit: codes)
    monkeypatch.setattr(run_backfill.finmind, "holding_history",
                        lambda c, s, wait=False: pd.DataFrame())
    summary = run_backfill.run("holding", None, "2021-01-01")
    prog = json.loads(run_backfill.PROGRESS.read_text())

    assert summary["no_data"] == len(codes)
    assert summary.get("unavailable") == ["holding"]
    assert not [k for k in prog["done"] if k.startswith("holding")], \
        "整個資料集都拿不到時不可以寫 done，否則下一輪會全部跳過、永遠補不回來"
    # complete 也不可以標成補齊，不然排程的 guard 會直接跳過整輪
    assert prog["complete"]["holding@2021-01-01"]["done"] is False


def test_有拿到過資料時其餘回空的照舊記done(sandbox, monkeypatch):
    codes = ["2330", "9999", "8888", "7777"]
    monkeypatch.setattr(run_backfill, "target_codes", lambda limit: codes)

    def fake_holding(code, start, wait=False):
        if code == "2330":
            return pd.DataFrame({"date": ["2026-09-04"], "code": [code],
                                 "level": ["400張以上"], "people": [1], "percent": [1.0]})
        return pd.DataFrame()

    monkeypatch.setattr(run_backfill.finmind, "holding_history", fake_holding)
    summary = run_backfill.run("holding", None, "2021-01-01")
    prog = json.loads(run_backfill.PROGRESS.read_text())

    assert summary["no_data"] == 3
    assert not summary.get("unavailable")
    assert prog["done"]["holding@2021-01-01:2330"] is True
    for c in codes[1:]:
        assert prog["done"][f"holding@2021-01-01:{c}"] == run_backfill.NO_DATA
    assert prog["complete"]["holding@2021-01-01"]["done"] is True


def test_只問到兩檔就全空不算資料集不開放(sandbox, monkeypatch):
    """門檻是 3 檔 —— 一輪只跑到一兩檔就全空，可能只是剛好那兩檔沒資料。"""
    monkeypatch.setattr(run_backfill, "target_codes", lambda limit: ["9999", "8888"])
    monkeypatch.setattr(run_backfill.finmind, "holding_history",
                        lambda c, s, wait=False: pd.DataFrame())
    run_backfill.run("holding", None, "2021-01-01")
    prog = json.loads(run_backfill.PROGRESS.read_text())
    assert prog["done"]["holding@2021-01-01:9999"] == run_backfill.NO_DATA
    assert prog["done"]["holding@2021-01-01:8888"] == run_backfill.NO_DATA


# --------------------------------------------- 指數歷史（大盤／櫃買／台指期）
# Andy 2026-09-15：「櫃買 台指期怎麼可能沒有日線數據」。當時改成讀資料湖是對的，
# 但沒有人把歷史補進湖裡：run_daily 抓指數寫死 since = now - 40 天，
# 回補計畫裡又沒有這張表 —— 實測只有 32 個交易日，月 K 2 根、季 K 1 根。
# 這不是「還沒補完」，是設計上永遠不會變多，所以當時回報「已修好」是不對的。

def test_指數歷史會補進資料湖(sandbox, monkeypatch):
    from pipeline.util import store
    calls = []

    def fake_index(start, end=None, wait=True):
        calls.append(("index", start))
        return pd.DataFrame({"date": ["2000-01-04", "2000-01-05"], "symbol": ["TSE", "OTC"],
                             "open": [8756.0, 8849.0], "high": [8900.0, 8900.0],
                             "low": [8700.0, 8800.0], "close": [8849.0, 8756.0],
                             "change": [93.0, -93.0], "volume": [1.0, 1.0], "turnover": [1.0, 1.0]})

    def fake_fut(start, end=None, wait=True):
        calls.append(("fut", start))
        return pd.DataFrame({"date": ["2000-01-04"], "symbol": ["FUT"], "open": [8700.0],
                             "high": [8800.0], "low": [8600.0], "close": [8750.0],
                             "change": [50.0], "volume": [1.0], "turnover": [1.0]})

    monkeypatch.setattr(run_backfill.finmind, "index_ohlc", fake_index)
    monkeypatch.setattr(run_backfill.finmind, "futures_ohlc", fake_fut)

    prog = {"done": {}, "complete": {}}
    assert run_backfill.backfill_indices(prog) is True
    assert calls == [("index", "2000-01-01"), ("fut", "2000-01-01")], "要從 2000 年補，不是 40 天"
    assert len(store.read("index_ohlc")) == 3
    assert prog["complete"]["index_ohlc"]["done"] is True

    # 補過就不再花額度
    calls.clear()
    assert run_backfill.backfill_indices(prog) is True
    assert calls == [], "已經補過就不應該再打 API"


def test_指數回空時不標done(sandbox, monkeypatch):
    """回空要下一輪重試，不可以像 holding 那樣被永久標記成做過。"""
    monkeypatch.setattr(run_backfill.finmind, "index_ohlc",
                        lambda s, end=None, wait=True: pd.DataFrame())
    monkeypatch.setattr(run_backfill.finmind, "futures_ohlc",
                        lambda s, end=None, wait=True: pd.DataFrame())
    prog = {"done": {}, "complete": {}}
    assert run_backfill.backfill_indices(prog) is False
    assert "index_ohlc" not in prog["complete"]


# --------------------------------------------- 封印：不開放的資料集不可以每輪都重問
# 真實事故（2026-09-19，連續三輪空轉）：
# revenue / financial / balance 整組回 400，「判定為不開放」只存在那一輪的記憶體裡，
# 從來沒寫進進度檔 —— 於是每一輪都重問全部 506 檔、每一輪都把 FinMind 額度燒光，
# 計畫永遠停在第 1 步，後面幾千檔個股的價量與法人永遠輪不到。
# 而且 finished_all 寫成「只要有 unavailable 就永遠不算完成」，等於一個永遠不開放的
# 資料集可以把整個計畫鎖死。這一組測試把兩件事都釘住。

def test_不開放的資料集會被記進進度檔(sandbox, monkeypatch):
    monkeypatch.setattr(http, "_last_error",
                        {"dataset": "TaiwanStockHoldingSharesPer", "data_id": "2330",
                         "status": 400, "msg": "Your level is register"})
    monkeypatch.setattr(run_backfill, "target_codes",
                        lambda limit: ["2330", "2454", "2317", "2382"])
    monkeypatch.setattr(run_backfill.finmind, "holding_history",
                        lambda c, s, wait=False: pd.DataFrame())

    run_backfill.run("holding", None, "2021-01-01")
    prog = json.loads(run_backfill.PROGRESS.read_text())

    rec = prog["unavailable"]["holding"]
    assert rec["since"] and rec["last_probe"], "要帶時間戳，下一輪才知道隔多久可以再探"
    assert rec["probes"] == 1
    assert "400" in rec["last_reason"] and "register" in rec["last_reason"], \
        "要把上游回應的原文留下來，不然下一個人還是不知道為什麼失敗"


def test_封印期內完全不重問也不燒額度(sandbox, monkeypatch):
    asked = []
    monkeypatch.setattr(run_backfill, "target_codes",
                        lambda limit: [str(9000 + i) for i in range(40)])

    def fake(code, start, wait=False):
        asked.append(code)
        return pd.DataFrame()

    monkeypatch.setattr(run_backfill.finmind, "holding_history", fake)
    run_backfill.PROGRESS.write_text(json.dumps({
        "done": {}, "complete": {},
        "unavailable": {"holding": {"since": "2026-09-19T00:00:00+00:00",
                                    "last_probe": run_backfill._now().isoformat(),
                                    "probes": 1}},
    }, ensure_ascii=False))

    before = http.finmind_budget_left()
    summary = run_backfill.run("holding", None, "2021-01-01")

    assert asked == [], "封印期內一次請求都不該發"
    assert http.finmind_budget_left() == before
    assert summary["finished"] is True, \
        "★ 確定不開放的資料集不可以讓這一步永遠算未完成 —— 那會把整個計畫鎖死在第 1 步"
    prog = json.loads(run_backfill.PROGRESS.read_text())
    assert prog["complete"]["holding@2021-01-01"]["done"] is True


def test_確定不開放的資料集不會讓計畫永遠停在第一步(sandbox, monkeypatch, two_step_plan):
    """事故重現：第 1 步的資料集永遠不開放時，第 2 步以後要照樣跑得到。"""
    served = {"revenue": [], "price": [], "dividend": [], "divresult": []}

    def rec(key, df_of):
        def fetch(code, start, wait=False):
            served[key].append(code)
            return df_of(code)
        return fetch

    monkeypatch.setattr(run_backfill.finmind, "month_revenue",
                        rec("revenue", lambda c: pd.DataFrame()))
    monkeypatch.setattr(run_backfill.finmind, "price_history", rec("price", lambda c: pd.DataFrame(
        {"date": ["2000-01-04"], "code": [c], "open": [1.0], "high": [1.0], "low": [1.0],
         "close": [1.0], "change": [0.0], "volume": [1.0], "turnover": [1.0],
         "transactions": [1.0], "market": ["FINMIND"]})))
    monkeypatch.setattr(run_backfill.finmind, "dividend_events",
                        rec("dividend", lambda c: pd.DataFrame()))
    monkeypatch.setattr(run_backfill.finmind, "dividend_results",
                        rec("divresult", lambda c: pd.DataFrame()))
    run_backfill.PROGRESS.write_text(json.dumps({
        "done": {}, "complete": {},
        "unavailable": {"revenue": {"since": "2026-09-19T00:00:00+00:00",
                                    "last_probe": run_backfill._now().isoformat(),
                                    "probes": 3}},
    }, ensure_ascii=False))

    result = run_backfill.run_plan("default", None, today=date(2026, 9, 21))

    assert served["revenue"] == [], "封印中的第 1 步不該再問"
    assert served["price"], "★ 第 2 步一定要跑得到 —— 這正是空轉三輪時沒發生的事"
    prog = json.loads(run_backfill.PROGRESS.read_text())
    assert prog["complete"]["plan:default"]["stopped_at"] is None
    assert prog["complete"]["plan:default"]["steps"]["revenue"] is True
    assert prog["done"]["price@2000-01-01:2330"] is True
    assert result["exhausted"] is False


def test_超過24小時只拿少量樣本重探(sandbox, monkeypatch):
    asked = []
    monkeypatch.setattr(run_backfill, "target_codes",
                        lambda limit: [str(9000 + i) for i in range(40)])

    def fake(code, start, wait=False):
        asked.append(code)
        return pd.DataFrame()

    monkeypatch.setattr(run_backfill.finmind, "holding_history", fake)
    stale = (run_backfill._now() - timedelta(hours=25)).isoformat()
    run_backfill.PROGRESS.write_text(json.dumps({
        "done": {}, "complete": {},
        "unavailable": {"holding": {"since": stale, "last_probe": stale, "probes": 1}},
    }, ensure_ascii=False))

    run_backfill.run("holding", None, "2021-01-01")

    # ★ 2026-10-03（#304）：封印前多問 1 次台積電當反證，所以是「5 檔樣本＋1 次反證」
    assert asked[:-1] == [str(9000 + i) for i in range(run_backfill.PROBE_CODES)], "重探只拿少量樣本，不是整包重問"
    assert asked[-1] == run_backfill.CANARY_CODE
    prog = json.loads(run_backfill.PROGRESS.read_text())
    assert prog["unavailable"]["holding"]["probes"] == 2, "探過要累加，並把時間戳往後推"
    assert prog["unavailable"]["holding"]["last_probe"] > stale


def test_探測成功就解除封印(sandbox, monkeypatch):
    monkeypatch.setattr(run_backfill, "target_codes", lambda limit: ["2330", "2454", "2317"])
    monkeypatch.setattr(run_backfill.finmind, "holding_history",
                        lambda c, s, wait=False: pd.DataFrame(
                            {"date": ["2026-09-04"], "code": [c], "level": ["400張以上"],
                             "people": [1], "percent": [1.0]}))
    stale = (run_backfill._now() - timedelta(hours=25)).isoformat()
    run_backfill.PROGRESS.write_text(json.dumps({
        "done": {}, "complete": {},
        "unavailable": {"holding": {"since": stale, "last_probe": stale, "probes": 4}},
    }, ensure_ascii=False))

    run_backfill.run("holding", None, "2021-01-01")
    prog = json.loads(run_backfill.PROGRESS.read_text())

    assert "holding" not in prog.get("unavailable", {}), "探到資料就要解封，不然永遠補不到"
    assert prog["done"]["holding@2021-01-01:2317"] is True, "解封後這一輪剩下的檔要恢復全量"


def test_第一次整組掛掉也不准把額度燒完(sandbox, monkeypatch):
    """2026-09-19 少的就是這道閘：必定失敗的請求吃掉 506 次額度。"""
    asked = []
    monkeypatch.setattr(run_backfill, "target_codes",
                        lambda limit: [str(9000 + i) for i in range(100)])

    def fake(code, start, wait=False):
        asked.append(code)
        return pd.DataFrame()

    monkeypatch.setattr(run_backfill.finmind, "holding_history", fake)
    run_backfill.run("holding", None, "2021-01-01")

    # ★ 2026-10-03（#304）：收手前多問 1 次台積電當反證（台積電也空才收手）
    assert len(asked) == run_backfill.EMPTY_STREAK_LIMIT + 1, "連續回空到上限就要收手"
    assert asked[-1] == run_backfill.CANARY_CODE
    prog = json.loads(run_backfill.PROGRESS.read_text())
    assert "holding" in prog["unavailable"]


# --------------------------------------------- token 整個失效 vs 單一資料集不開放
# 2026-09-19 那輪連 TaiwanStockPrice（最基本、前一天還在用的資料集）都回 400，
# 但日誌只寫狀態碼，所以分不出是 token 掛了還是那三個資料集不開放。
# 健檢就是用 1 次額度把這件事問清楚。

def test_token掛掉時整輪不跑並寫進進度檔(sandbox, monkeypatch, two_step_plan):
    served = []
    # two_step_plan 把健檢短路成「一律通過」，這一條要驗的正是健檢本身，所以拿回真的那支
    monkeypatch.setattr(run_backfill, "finmind_reachable", _real_finmind_reachable)
    monkeypatch.setattr(http, "_last_error",
                        {"dataset": "TaiwanStockPrice", "data_id": "2330",
                         "status": 400, "msg": "Your level is register"})
    monkeypatch.setattr(run_backfill.finmind, "price_history",
                        lambda c, s, wait=False: pd.DataFrame())
    monkeypatch.setattr(run_backfill.finmind, "month_revenue",
                        lambda c, s, wait=False: served.append(c) or pd.DataFrame())

    result = run_backfill.run_plan("default", None, today=date(2026, 9, 21))

    assert result.get("finmind_down") is True and result["done"] is False
    assert served == [], "健檢不過就不該再發任何逐檔請求"
    prog = json.loads(run_backfill.PROGRESS.read_text())
    assert prog["finmind_health"]["ok"] is False
    assert "400" in prog["finmind_health"]["detail"]
    assert "plan:default" not in prog.get("complete", {}), \
        "健檢不過不可以動計畫的完成旗標，不然下一輪會被 guard 跳過"


def test_健檢通過時照常跑(sandbox, monkeypatch):
    monkeypatch.setattr(run_backfill.finmind, "price_history",
                        lambda c, s, wait=False: pd.DataFrame(
                            {"date": ["2026-09-18"], "code": [c], "open": [1.0], "high": [1.0],
                             "low": [1.0], "close": [1.0], "change": [0.0], "volume": [1.0],
                             "turnover": [1.0], "transactions": [1.0], "market": ["FINMIND"]}))
    prog = {"done": {}, "complete": {}}
    assert run_backfill.finmind_reachable(prog) is True
    assert prog["finmind_health"]["ok"] is True


def test_指數只拿到部分代號不標done(sandbox, monkeypatch):
    """index_ohlc 是一支函式抓兩個指數；只回到加權時它仍然非空，
    照舊標 done 的話櫃買永遠只有 40 天（Andy 要的是 3 年以上）。"""
    monkeypatch.setattr(run_backfill.finmind, "index_ohlc",
                        lambda s, end=None, wait=True: pd.DataFrame(
                            {"date": ["2000-01-04"], "symbol": ["TSE"], "open": [1.0],
                             "high": [1.0], "low": [1.0], "close": [1.0], "change": [0.0],
                             "volume": [1.0], "turnover": [1.0]}))
    monkeypatch.setattr(run_backfill.finmind, "futures_ohlc",
                        lambda s, end=None, wait=True: pd.DataFrame())
    prog = {"done": {}, "complete": {}}
    assert run_backfill.backfill_indices(prog) is False
    assert "index_ohlc" not in prog["complete"]


# ---------------------------------------------------------------- 全市場日線（2026-10-04）
# 4561 健椿（2018 上櫃）K 線只有 15 根：價量回補只涵蓋族群成分股。PLAN_DEFAULT 加了
# price@2000-01-01@market；逐檔 done 鍵跟 groups 那一步同格式，已補過的不能重抓。

def _px(code):
    return pd.DataFrame(
        {"date": ["2018-03-01"], "code": [code], "open": [1.0], "high": [1.0], "low": [1.0], "close": [1.0],
         "change": [0.0], "volume": [1.0], "turnover": [1.0], "transactions": [1.0], "market": ["FINMIND"]})


def test_預設計畫有全市場日線步驟():
    keys = [run_backfill.datasets_key_of(s["datasets"], s["start"], s.get("tag"), s.get("scope"))
            for s in run_backfill.PLAN_DEFAULT]
    assert "price@2000-01-01@market" in keys
    assert "price@2000-01-01" in keys, "族群那一步保留（完成鍵不同，不互相擋）"


def test_全市場日線跳過族群已補的並在額度用完時接續(sandbox, monkeypatch, two_step_plan):
    two_step_plan[:] = [
        {"datasets": "price", "start": "2000-01-01", "scope": "groups"},
        {"datasets": "price", "start": "2000-01-01", "scope": "market"},
    ]
    monkeypatch.setattr(run_backfill, "market_codes", lambda: ["2330", "3034", "4561", "4562", "4563"])
    monkeypatch.setattr(run_backfill.finmind, "dividend_events", lambda c, s, wait=False: pd.DataFrame())
    monkeypatch.setattr(run_backfill.finmind, "dividend_results", lambda c, s, wait=False: pd.DataFrame())
    served: list[str] = []
    budget = {"n": 3}                     # 第三次請求撞到額度（402）

    def fetch(code, start, wait=False):
        served.append(code)
        budget["n"] -= 1
        if budget["n"] <= 0:
            http.finmind_mark_exhausted()
            return pd.DataFrame()
        return _px(code)

    monkeypatch.setattr(run_backfill.finmind, "price_history", fetch)
    r1 = run_backfill.run_plan("default", None, today=date(2026, 10, 4))
    assert served == ["2330", "3034", "4561"], "族群步驟補 2330/3034，全市場步驟不重抓它們"
    assert r1["exhausted"] is True and r1["stopped_at"] == "price@2000-01-01@market"
    prog = json.loads(run_backfill.PROGRESS.read_text())
    assert "price@2000-01-01:4561" not in prog["done"], "撞額度才空的那檔不能記成做過"
    step = prog["complete"]["price@2000-01-01@market"]
    assert step["done"] is False and step["remaining"]["price"] == 3

    # 下一小時：額度恢復，從 4561 接續；2330/3034 一次都不再問
    served.clear()
    budget["n"] = 99
    http._QUOTA_FILE.unlink()
    run_backfill._cov_cache.clear()
    r2 = run_backfill.run_plan("default", None, today=date(2026, 10, 4))
    assert served == ["4561", "4562", "4563"]
    assert r2["done"] is True
    prog = json.loads(run_backfill.PROGRESS.read_text())
    assert prog["done"]["price@2000-01-01:4563"] is True
    from pipeline.util import store
    assert {"4561", "4562", "4563"} <= set(store.read("price_daily")["code"])


def test_計畫含2012起的法人與財報步驟且旗標不與2016衝突():
    """2026-10-26 回測需要更長訓練窗：inst／revenue+financial+balance 補到 2012，完成旗標不可撞 2016 那步。"""
    steps = [s for s in run_backfill.PLAN_DEFAULT if s["start"] == "2012-01-01"]
    assert {s["datasets"] for s in steps} == {"inst", "revenue+financial+balance"}
    keys = [run_backfill.datasets_key_of(s["datasets"], s["start"], s.get("tag"), s.get("scope"))
            for s in run_backfill.PLAN_DEFAULT]
    assert len(keys) == len(set(keys))
    assert run_backfill.datasets_key_of("inst", "2012-01-01", None, "universe") == "inst@2012-01-01"
    assert run_backfill.done_key_of("inst", "2330", "2012-01-01") == "inst@2012-01-01:2330"


def test_futlab2_三塊各自標旗標_回空不標_補過不重抓(monkeypatch):
    """台指期研究 2008 起資料：intl／DGS10／fut_inst 各自旗標；失敗回空不標 done，補過不再打 API。"""
    import pandas as pd
    from pipeline.sources import macro as macro_src
    saved, appended, calls = [], [], {"intl": 0, "fred": 0, "fm": 0}
    monkeypatch.setattr(run_backfill, "_save_progress", lambda p: saved.append(1))
    monkeypatch.setattr(run_backfill.store, "append", lambda t, df: appended.append(t) or len(df))
    monkeypatch.setattr(run_backfill.http, "finmind_budget_left", lambda: 100)

    def intl(period="2y", start=None):
        calls["intl"] += 1
        assert start == "2008-01-01"
        return pd.DataFrame({"date": ["2008-01-02"], "symbol": ["^GSPC"], "close": [1.0]})
    monkeypatch.setattr(macro_src, "intl_daily", intl)
    monkeypatch.setattr(macro_src, "fred_series",
                        lambda sid, start: (calls.__setitem__("fred", calls["fred"] + 1) or pd.DataFrame()))
    monkeypatch.setattr(run_backfill.http, "finmind_get",
                        lambda *a, **k: (calls.__setitem__("fm", calls["fm"] + 1) or []))
    prog = {"complete": {}}
    assert run_backfill.backfill_futlab2(prog) is False          # FRED、FinMind 回空
    assert set(prog["complete"]) == {"futlab2_intl"}
    assert appended == ["intl_daily"]
    monkeypatch.setattr(run_backfill.mktfut, "parse_fut_inst",
                        lambda rows, fid: pd.DataFrame({"date": ["2008-01-02"], "futures_id": ["TX"], "who": ["foreign"]}))
    monkeypatch.setattr(macro_src, "fred_series",
                        lambda sid, start: pd.DataFrame({"date": ["2008-01-02"], "series": [sid], "value": [3.0]}))
    assert run_backfill.backfill_futlab2(prog) is True
    assert set(prog["complete"]) == {"futlab2_intl", "futlab2_dgs10", "futlab2_fut"}
    assert calls["intl"] == 1                                    # 補過的不重抓
    assert "macro" in appended and "fut_inst" in appended


def test_pit名單依各年當時成交值前N檔且旗標獨立(monkeypatch):
    """事後選股偏誤：2013 年的龍頭（現已掉出榜）要在名單內；旗標與 universe 那步錯開。"""
    import pandas as pd
    rows = []
    for y, big in ((2012, "1101"), (2013, "2002")):
        for c, tv in (("2330", 1.0), (big, 9.0), ("1234", 5.0), ("00878", 99.0)):
            rows.append({"date": f"{y}-03-01", "code": c, "turnover": tv})
    monkeypatch.setattr(run_backfill.store, "read", lambda t: pd.DataFrame(rows))
    assert run_backfill.pit_codes(years=[2012, 2013], top=2) == ["1101", "1234", "2002"]   # ETF 排除、依年聯集
    assert run_backfill.datasets_key_of("inst", "2012-01-01", None, "pit") == "inst@2012-01-01@pit"
    assert run_backfill._codes_for_scope("pit", None) is not None


def test_下市名單解析與回補逐檔記done(monkeypatch):
    """只收 2010 後下市的 4 碼普通股；逐檔 done、有資料才 append。"""
    import pandas as pd
    from pipeline.sources import delisted
    rows = [{"date": "2015-03-02", "stock_id": "1234", "stock_name": "甲"},
            {"date": "2005-01-01", "stock_id": "2222", "stock_name": "乙"},   # 太早
            {"date": "2019-06-01", "stock_id": "00878", "stock_name": "ETF"},
            {"date": "2020-06-01", "stock_id": "3333", "stock_name": "丙"}]
    lst = delisted.parse_delisting(rows)
    assert list(lst["code"]) == ["3333", "1234"]
    assert delisted.parse_delisting([{"x": 1}]).empty
    appended = []
    monkeypatch.setattr(delisted, "delisted_list", lambda **k: lst)
    monkeypatch.setattr(run_backfill.http, "finmind_budget_left", lambda: 100)
    monkeypatch.setattr(run_backfill.http, "finmind_last_error", lambda d=None: None)
    monkeypatch.setattr(run_backfill.finmind, "price_history",
                        lambda c, s, **k: pd.DataFrame({"date": ["2014-01-02"], "code": [c], "close": [1.0]}) if c == "1234" else pd.DataFrame())
    monkeypatch.setattr(run_backfill.store, "append", lambda t, df: appended.append((t, len(df))) or len(df))
    monkeypatch.setattr(run_backfill, "_save_progress", lambda p: None)
    prog = {"complete": {}, "done": {}}
    assert run_backfill.backfill_delisted(prog) is True
    # 2026-12-06：名單先落地 delisted_info（補下市股名稱），再逐檔回補價量
    assert appended == [("delisted_info", 2), ("price_daily", 1)]
    assert prog["done"] == {"delisted_px:3333": True, "delisted_px:1234": True}
    assert prog["complete"]["delisted_px"]["done"] is True
    assert prog["complete"]["delisted_names"]["done"] is True
    # 價量已補完、只差名單的舊進度：只落地名單、不重抓價量
    appended.clear()
    prog2 = {"complete": {"delisted_px": {"done": True}}, "done": {}}
    assert run_backfill.backfill_delisted(prog2) is True
    assert appended == [("delisted_info", 2)]
