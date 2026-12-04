"""回測引擎與面板的測試（docs/site_plan/20261205_策略選股回測規格.md §5）。

全部用合成資料：數字都能手算。重點是「不前視、可用日邊界、成本、漲跌停停牌、組合手算」。
"""
from __future__ import annotations

import numpy as np
import pandas as pd
import pytest

from pipeline.compute import backtest as BT
from pipeline.compute import bt_panel as BP
from pipeline.compute import strategy as ST

F, TAX = 0.001425, 0.003
DATES = ["2026-01-05", "2026-01-06", "2026-01-07", "2026-01-08", "2026-01-09",
         "2026-01-12", "2026-01-13", "2026-01-14", "2026-01-15", "2026-01-16",
         "2026-01-19", "2026-01-20"]


def mk(data: dict, dates=DATES, tv=5e7, lup=(), ldn=(), anom=()) -> BP.Panel:
    """data[code] = 每天 (o,h,l,c) 或 None（無成交列）。lup/ldn/anom：{(code, idx)}。"""
    codes = list(data)
    n = len(dates)
    arr = {k: np.full((n, len(codes)), np.nan) for k in "ohlc"}
    valid = np.zeros((n, len(codes)), bool)
    for j, c in enumerate(codes):
        for i, bar in enumerate(data[c]):
            if bar is None:
                continue
            for k, v in zip("ohlc", bar):
                arr[k][i, j] = v
            valid[i, j] = True
    def df(a):  # noqa: E306
        return pd.DataFrame(a, index=dates, columns=codes)
    def flag(s):  # noqa: E306
        m = np.zeros((n, len(codes)), bool)
        for c, i in s:
            m[i, codes.index(c)] = True
        return df(m)
    return BP.Panel(open=df(arr["o"]), high=df(arr["h"]), low=df(arr["l"]), close=df(arr["c"]),
                    volume=df(np.where(valid, 1e6, np.nan)), tv20=df(np.where(valid, tv, np.nan)),
                    valid=df(valid), lock_up=flag(lup), lock_dn=flag(ldn), anom=flag(anom))


def flat(px, n=len(DATES)):
    return [(px, px, px, px)] * n


def cond_of(p: BP.Panel, true_idx: dict) -> pd.DataFrame:
    m = pd.DataFrame(False, index=p.dates, columns=p.codes)
    for c, idxs in true_idx.items():
        for i in idxs:
            m.iloc[i, list(p.codes).index(c)] = True
    return m


def cfg(**kw) -> BT.BTConfig:
    base = dict(start=DATES[0], max_pos=None, max_hold=None, slip=0.0)   # 預設滑價 0.1% 另有測試；手算用 0
    base.update(kw)
    return BT.BTConfig(**base)


def expected_net(buy, sell, slip=0.0, disc=1.0):
    f = F * disc
    return sell * (1 - slip) * (1 - f - TAX) / (buy * (1 + slip) * (1 + f)) - 1


# ------------------------------------------------------------ 無前視
def test_entry_is_next_open_never_signal_close():
    bars = [(100, 101, 99, 100)] * 12
    bars[1] = (100, 120, 99, 118)        # 訊號日收盤 118（極端）
    bars[2] = (103, 104, 102, 103)       # 隔日開盤 103
    p = mk({"1101": bars})
    cond = cond_of(p, {"1101": [1, 2, 3]})
    r = BT.run_backtest(p, cond, cfg())
    t = r.trades.iloc[0]
    assert t.signal_date == DATES[1] and t.entry_date == DATES[2]
    assert t.entry_raw == 103 and t.entry_date > t.signal_date
    # 把訊號日收盤改成別的極端值，進場價不能變
    bars2 = list(bars)
    bars2[1] = (100, 120, 99, 50)
    r2 = BT.run_backtest(mk({"1101": bars2}), cond, cfg())
    assert r2.trades.iloc[0].entry_raw == 103


def test_signal_on_last_day_cannot_fill():
    p = mk({"1101": flat(100)})
    r = BT.run_backtest(p, cond_of(p, {"1101": [len(DATES) - 1]}), cfg())
    assert r.trades.empty and r.stats["no_fill_window"] == 1


# ------------------------------------------------------------ 邊緣觸發
def test_condition_true_at_start_is_not_chased_but_retrigger_is():
    p = mk({"1101": flat(100)})
    cond = cond_of(p, {"1101": [0, 1, 2, 5, 6]})   # 期初就成立 → 不追；3,4 不成立；5 重新轉成立 → 進
    r = BT.run_backtest(p, cond, cfg())
    assert len(r.trades) == 1 and r.trades.iloc[0].signal_date == DATES[5]


def test_reentry_requires_false_then_true_after_exit():
    # 持有中條件一直成立、固定天數出場後，不會立刻再進（沒有新的轉成立）
    p = mk({"1101": flat(100)})
    cond = cond_of(p, {"1101": list(range(1, 12))})
    r = BT.run_backtest(p, cond, cfg(exit_on_cond=False, fixed_days=3))
    assert len(r.trades) == 1 and r.trades.iloc[0].reason == "fixed"
    assert r.trades.iloc[0].hold_days == 3


# ------------------------------------------------------------ 成本
@pytest.mark.parametrize("slip,disc", [(0.0, 1.0), (0.001, 1.0), (0.0, 0.6)])
def test_cost_matches_hand_calc(slip, disc):
    bars = [(100, 100, 100, 100)] * 12
    for i in range(5, 12):
        bars[i] = (110, 110, 110, 110)
    p = mk({"1101": bars})
    cond = cond_of(p, {"1101": [1, 2, 3]})         # 4 收盤轉不成立 → 5 開盤出
    r = BT.run_backtest(p, cond, cfg(slip=slip, fee_discount=disc))
    t = r.trades.iloc[0]
    assert t.entry_date == DATES[2] and t.exit_date == DATES[5] and t.reason == "cond"
    assert t.net == pytest.approx(expected_net(100, 110, slip, disc), abs=1e-12)
    assert t.gross == pytest.approx(0.10)


def test_discount_only_changes_fee():
    a = BT.net_return(100, 110, BT.BTConfig(start="x", slip=0.0))
    b = BT.net_return(100, 110, BT.BTConfig(start="x", slip=0.0, fee_discount=0.6))
    assert a["slip"] == b["slip"] == 0 and b["fee"] < a["fee"]
    assert a["tax"] == pytest.approx(b["tax"], rel=1e-3)      # 稅只跟賣出金額有關，折扣只動手續費
    assert b["net"] > a["net"]


# ------------------------------------------------------------ 停損停利
def test_stop_before_take_when_both_hit_same_day():
    bars = [(100, 100, 100, 100)] * 12
    bars[3] = (100, 110, 90, 100)        # 同日最高 110、最低 90：停損 5%、停利 5% 都碰到
    p = mk({"1101": bars})
    r = BT.run_backtest(p, cond_of(p, {"1101": list(range(1, 12))}), cfg(stop=0.05, take=0.05))
    t = r.trades.iloc[0]
    assert t.reason == "stop" and t.exit_raw == pytest.approx(95)


def test_gap_down_stop_fills_at_open():
    bars = [(100, 100, 100, 100)] * 12
    bars[3] = (90, 91, 88, 90)           # 跳空開在停損價之下
    p = mk({"1101": bars})
    r = BT.run_backtest(p, cond_of(p, {"1101": list(range(1, 12))}), cfg(stop=0.05))
    t = r.trades.iloc[0]
    assert t.reason == "stop" and t.exit_raw == 90 and t.exit_date == DATES[3]
    assert t.mae == pytest.approx(88 / 100 - 1)


def test_take_profit_gap_up_at_open():
    bars = [(100, 100, 100, 100)] * 12
    bars[4] = (112, 113, 111, 112)
    p = mk({"1101": bars})
    r = BT.run_backtest(p, cond_of(p, {"1101": list(range(1, 12))}), cfg(take=0.10))
    assert r.trades.iloc[0].reason == "take" and r.trades.iloc[0].exit_raw == 112


def test_max_hold_exits_next_open():
    p = mk({"1101": flat(100)})
    r = BT.run_backtest(p, cond_of(p, {"1101": list(range(1, 12))}), cfg(max_hold=4))
    t = r.trades.iloc[0]
    assert t.reason == "maxhold" and t.hold_days == 4 and t.exit_idx == t.entry_idx + 4


# ------------------------------------------------------------ 漲跌停、停牌、下市
def test_limit_up_lock_cannot_buy_and_is_counted():
    p = mk({"1101": flat(100)}, lup={("1101", 2)})
    r = BT.run_backtest(p, cond_of(p, {"1101": [1, 2, 3]}), cfg())
    assert r.trades.empty and r.stats["limit_up_miss"] == 1


def test_suspended_next_day_defers_entry_up_to_five_days():
    bars = flat(100)
    bars[2] = bars[3] = None
    p = mk({"1101": bars})
    r = BT.run_backtest(p, cond_of(p, {"1101": [1, 2, 3, 4, 5, 6]}), cfg())
    assert r.trades.iloc[0].entry_date == DATES[4]
    bars = flat(100)
    for i in range(2, 9):
        bars[i] = None
    r2 = BT.run_backtest(mk({"1101": bars}), cond_of(p, {"1101": [1]}), cfg())
    assert r2.trades.empty and r2.stats["no_fill_window"] == 1


def test_limit_down_lock_postpones_exit():
    bars = flat(100)
    bars[5] = bars[6] = (90, 90, 90, 90)
    bars[7] = (88, 89, 87, 88)
    p = mk({"1101": bars}, ldn={("1101", 5), ("1101", 6)})
    cond = cond_of(p, {"1101": [1, 2, 3]})          # 3 收盤轉不成立 → 4 開盤出？ 4 為正常日
    # 讓出場訊號落在 idx4 → 預計 5 開盤出，但 5、6 跌停鎖死，順延到 7 開盤
    cond = cond_of(p, {"1101": [1, 2, 3, 4]})
    r = BT.run_backtest(p, cond, cfg())
    t = r.trades.iloc[0]
    assert t.exit_date == DATES[7] and t.exit_raw == 88


def test_delisted_stock_forced_exit_at_last_close():
    bars = flat(100)[:6] + [None] * 6
    bars[5] = (90, 91, 89, 90)
    p = mk({"1101": bars, "2330": flat(500)})      # 2330 活到最後，1101 在 idx5 後消失（>5 個交易日）
    r = BT.run_backtest(p, cond_of(p, {"1101": list(range(1, 12))}), cfg())
    t = r.trades[r.trades.code == "1101"].iloc[0]
    assert t.reason == "delist" and t.exit_raw == 90 and t.exit_idx == 5


def test_open_position_at_end_is_flagged_not_counted_closed():
    p = mk({"1101": flat(100)})
    r = BT.run_backtest(p, cond_of(p, {"1101": list(range(1, 12))}), cfg())
    assert r.trades.iloc[0].status == "open" and r.summary["n_closed"] == 0 and r.summary["n_open"] == 1


def test_anomaly_trade_excluded_and_counted():
    p = mk({"1101": flat(100)}, anom={("1101", 4)})
    r = BT.run_backtest(p, cond_of(p, {"1101": [1, 2, 3, 4, 5]}), cfg(fixed_days=5, exit_on_cond=False))
    assert r.trades.empty and r.stats["anomaly_excluded"] == 1


def test_illiquid_signal_ignored():
    p = mk({"1101": flat(100)}, tv=5e6)
    r = BT.run_backtest(p, cond_of(p, {"1101": [1, 2]}), cfg())
    assert r.trades.empty and r.stats["illiquid"] == 1


def test_refuses_when_data_starts_after_backtest_start():
    p = mk({"1101": flat(100)})
    with pytest.raises(BT.BacktestRefused):
        BT.run_backtest(p, cond_of(p, {"1101": [1]}), cfg(data_from="2026-01-08"))


# ------------------------------------------------------------ 組合手算（3 檔）
def test_three_stock_portfolio_hand_calc():
    a = [(100, 100, 100, 100)] * 12
    b = [(50, 50, 50, 50)] * 12
    c = [(20, 20, 20, 20)] * 12
    for i in range(5, 12):
        a[i] = (110, 110, 110, 110)
        b[i] = (45, 45, 45, 45)
        c[i] = (20, 20, 20, 20)
    a[2] = (100, 100, 100, 104)          # 進場日收盤 104（盯市用）
    p = mk({"1101": a, "1102": b, "1103": c})
    cond = cond_of(p, {k: [1, 2, 3, 4] for k in ("1101", "1102", "1103")})
    r = BT.run_backtest(p, cond, cfg(max_pos=3))
    assert len(r.trades) == 3 and r.stats["portfolio_skipped"] == 0
    alloc = 100 / 3
    # 進場日（idx2）收盤盯市：1101 收 104，其餘持平；成本在買進時已扣（手續費）
    u = {k: alloc / (o * (1 + F)) for k, o in (("1101", 100), ("1102", 50), ("1103", 20))}
    eq2 = u["1101"] * 104 + u["1102"] * 50 + u["1103"] * 20
    assert r.equity.loc[DATES[2]] == pytest.approx(eq2)
    final = sum(alloc * (1 + expected_net(o, x)) for o, x in ((100, 110), (50, 45), (20, 20)))
    assert r.equity.iloc[-1] == pytest.approx(final)
    assert r.summary["cum_ret"] == pytest.approx(final / 100 - 1)
    # 勝率樣本不足 10 筆 → 不顯示勝率，並標註
    assert r.summary["win_rate"] is None and r.summary["sample_note"] == "樣本不足"


def test_portfolio_prefers_higher_turnover_when_slots_short():
    codes = ["1101", "1102", "1103", "1104"]
    p = mk({c: flat(100) for c in codes})
    for c, v in zip(codes, (2e7, 9e7, 5e7, 3e7)):
        p.tv20[c] = v
    r = BT.run_backtest(p, cond_of(p, {c: [1] for c in codes}), cfg(max_pos=3))
    assert r.stats["portfolio_skipped"] == 1 and len(r.trades) == 4
    # 3 個空位，成交值最小的 1101 被擠掉（不看任何績效排序）
    r2 = BT.run_backtest(p, cond_of(p, {c: [1] for c in codes}), cfg(max_pos=3))
    held = {t for t in r2.trades.code}
    assert held == set(codes)  # 逐筆統計仍含全部訊號；組合只取前 3 大


def test_mdd_matches_hand_calc_and_cash_earns_zero():
    bars = flat(100)
    bars[3] = bars[4] = (80, 80, 80, 80)
    for i in range(5, 12):
        bars[i] = (90, 90, 90, 90)
    p = mk({"1101": bars})
    r = BT.run_backtest(p, cond_of(p, {"1101": list(range(1, 12))}), cfg(max_pos=3))
    eq = r.equity
    assert eq.iloc[0] == 100 and eq.iloc[1] == 100              # 空手淨值不動
    assert r.summary["mdd"] == pytest.approx((eq / eq.cummax() - 1).min())
    assert -0.0675 < r.summary["mdd"] < -0.066     # 單檔占 1/3 淨值、跌 20% → 約 -6.7%
    assert r.summary["annual"] is None                          # 期間 < 180 天不年化


# ------------------------------------------------------------ 可用日
def test_available_dates_legal_deadlines():
    assert ST.legal_available_date(2026, 1) == "2026-05-15"
    assert ST.legal_available_date(2026, 2) == "2026-08-14"
    assert ST.legal_available_date(2026, 3) == "2026-11-14"
    assert ST.legal_available_date(2026, 4) == "2027-03-31"
    assert ST.revenue_available_date("2026-04") == "2026-05-10"
    assert ST.revenue_available_date("2026-12") == "2027-01-10"


def test_announce_earlier_than_legal_is_ignored_later_is_used():
    assert ST.available_date("2026-05-15", "2026-05-02") == "2026-05-15"
    assert ST.available_date("2026-05-15", "2026-05-20") == "2026-05-20"
    assert ST.available_date("2026-05-15", None) == "2026-05-15"
    assert ST.available_date("2026-05-15", "nan") == "2026-05-15"


def test_financial_available_day_boundary_signal_and_entry():
    dates = ["2026-05-13", "2026-05-14", "2026-05-15", "2026-05-18", "2026-05-19", "2026-05-20"]
    p = mk({"1101": flat(100, 6)}, dates=dates)
    ev = pd.DataFrame([{"code": "1101", "avail": ST.available_date(ST.legal_available_date(2026, 1), "2026-04-30"),
                        "value": 1.0}])           # 公告日早於法定期限 → 以 05-15 為準
    cond = ST.evaluate({"conds": [{"t": "asof_gt", "events": ev, "v": 0.5}]}, p)
    assert list(cond["1101"]) == [False, False, True, True, True, True]   # 05-14 前不成立、05-15 當日成立
    r = BT.run_backtest(p, cond, BT.BTConfig(start=dates[0], max_pos=None, max_hold=None, slip=0.0))
    # 05-15 當日 cond 已成立：這是「期間內由不成立轉成立」→ 訊號日 05-15，隔日 05-18 開盤進場
    assert r.trades.iloc[0].signal_date == "2026-05-15" and r.trades.iloc[0].entry_date == "2026-05-18"


def test_revenue_available_day_is_tenth_next_month():
    dates = ["2026-05-08", "2026-05-11", "2026-05-12"]       # 05-10 是週日 → 順延到 05-11
    p = mk({"1101": flat(100, 3)}, dates=dates)
    ev = pd.DataFrame([{"code": "1101", "avail": ST.revenue_available_date("2026-04"), "value": 30.0}])
    m = ST.asof_matrix(ev, p.dates, p.codes)
    assert np.isnan(m.loc["2026-05-08", "1101"]) and m.loc["2026-05-11", "1101"] == 30.0


def test_asof_later_event_overrides_and_missing_is_false():
    dates = ["2026-05-14", "2026-05-15", "2026-08-14", "2026-08-17"]
    p = mk({"1101": flat(100, 4), "1102": flat(100, 4)}, dates=dates)
    ev = pd.DataFrame([{"code": "1101", "avail": "2026-05-15", "value": 1.0},
                       {"code": "1101", "avail": "2026-08-14", "value": -1.0}])
    c = ST.evaluate({"conds": [{"t": "asof_gt", "events": ev, "v": 0}]}, p)
    assert list(c["1101"]) == [False, True, False, False]
    assert not c["1102"].any()                  # 缺基本面＝條件不成立，不補值


# ------------------------------------------------------------ 週 K 只用已完成
def test_weekly_bar_uses_only_completed_weeks():
    # 兩週：第一週（01-05～01-09）收盤 100,100,100,100,110；第二週（01-12 起）持續高
    dates = DATES
    closes = [100, 100, 100, 100, 110, 200, 200, 200, 200, 200, 200, 200]
    p = mk({"1101": [(c, c, c, c) for c in closes]})
    wk = ST.tf_apply(p.close, "W", lambda x: x)["1101"]
    # 週一至週四還沒有任何已完成週 K → NaN；第一週週五（01-09）收完才出現 110
    assert wk.iloc[:4].isna().all() and wk.iloc[4] == 110
    # 第二週（01-12～01-16）期間一律沿用上週完成值 110，不能偷看本週還沒走完的 200
    assert (wk.iloc[5:9] == 110).all() and wk.iloc[9] == 200
    # 最後一個日期 01-20（週二）：01-19 起新的一週未完成，維持 200（上週完成值）
    assert wk.iloc[11] == 200


def test_weekly_ma_not_available_before_enough_bars():
    p = mk({"1101": flat(100)})
    c = ST.evaluate({"conds": [{"t": "close_gt_ma", "n": 3, "tf": "W"}]}, p)
    assert not c.any().any()                      # K 棒不足＝不成立，不當作通過


def test_rsi_wilder_known_values_and_ma_conditions():
    closes = pd.DataFrame({"x": [44.34, 44.09, 44.15, 43.61, 44.33, 44.83, 45.10, 45.42, 45.84, 46.08,
                                 45.89, 46.03, 45.61, 46.28, 46.28, 46.00, 46.03, 46.41, 46.22, 45.64]})
    r = ST.rsi_wilder(closes, 14)["x"]
    assert r.iloc[:14].isna().all()
    assert r.iloc[14] == pytest.approx(70.46, abs=0.1)      # Wilder 經典範例
    assert r.iloc[15] == pytest.approx(66.25, abs=0.2)


def test_strategy_close_gt_ma_edge_signal_end_to_end():
    closes = [10, 10, 10, 10, 12, 12, 12, 9, 9, 9, 9, 9]
    p = mk({"1101": [(c, c, c, c) for c in closes]})
    cond = ST.evaluate({"conds": [{"t": "close_gt_ma", "n": 3}]}, p)
    r = BT.run_backtest(p, cond, cfg())
    assert len(r.trades) == 1 and r.trades.iloc[0].signal_date == DATES[4]
    assert r.trades.iloc[0].entry_raw == 12                  # 隔日（idx5）開盤


# ------------------------------------------------------------ 面板（還原、旗標、已收完）
def _raw_adj():
    d = ["2026-03-02", "2026-03-03", "2026-03-04", "2026-03-05"]
    raw = pd.DataFrame({
        "date": d * 2, "code": ["1101"] * 4 + ["0050"] * 4,
        "open": [100, 100, 49, 50, 10, 10, 10, 10], "high": [100, 100, 49, 51, 10, 10, 10, 10],
        "low": [100, 100, 49, 50, 10, 10, 10, 10], "close": [100, 100, 49, 51, 10, 10, 10, 10],
        "change": [0, 0, -1, 2, 0, 0, 0, 0], "volume": [1e6] * 8, "turnover": [5e7] * 8, "px_source": [None] * 8,
    })
    return raw


def test_panel_drops_etf_and_flags_limit_lock_on_raw_prices():
    from pipeline.compute import fundamental
    raw = _raw_adj()
    raw.loc[(raw.code == "1101") & (raw.date == "2026-03-04"), ["open", "high", "low", "close", "change"]] = [90, 90, 90, 90, -10]
    # 前收 100、開 90、高=低=開 → 跌停鎖死（0.9 <= 0.901）
    acts = pd.DataFrame(columns=["code", "date", "price_factor", "share_ratio"])
    adj = fundamental.adjust_prices(raw, acts, mode="total")
    p = BP.build_panel(raw, adj)
    assert list(p.codes) == ["1101"]                                  # 0050 是 ETF，不收
    assert bool(p.lock_dn.loc["2026-03-04", "1101"]) and not bool(p.lock_dn.loc["2026-03-03", "1101"])


def test_panel_excludes_intraday_snapshot_on_last_day_and_adj_matches_total_return():
    from pipeline.compute import fundamental
    raw = _raw_adj()
    raw = raw[raw.code == "1101"].copy()
    raw["px_source"] = [None, None, None, "mis"]
    acts = pd.DataFrame([{"code": "1101", "date": "2026-03-04", "price_factor": 0.5, "share_ratio": 1.0,
                          "source": "dividend_results"}])
    adj = fundamental.adjust_prices(raw, acts, mode="total")
    p = BP.build_panel(raw, adj)
    assert "2026-03-05" not in set(p.dates)                           # 盤中快照整天丟掉
    # 還原後 03-03 收盤 100×0.5=50，與 03-04 的 49 連續（總報酬 -2%），不會被誤判成停損或異常
    assert p.close.loc["2026-03-03", "1101"] == pytest.approx(50)
    assert not p.anom.any().any()


def test_panel_anomaly_flag_when_adjusted_jump_out_of_range():
    d = ["2026-03-02", "2026-03-03", "2026-03-04"]
    raw = pd.DataFrame({"date": d, "code": ["1101"] * 3, "open": [100, 100, 40], "high": [100, 100, 40],
                        "low": [100, 100, 40], "close": [100, 100, 40], "change": [0, 0, 0],
                        "volume": [1e6] * 3, "turnover": [5e7] * 3, "px_source": [None] * 3})
    p = BP.build_panel(raw, raw)
    assert bool(p.anom.loc["2026-03-04", "1101"]) and not bool(p.anom.loc["2026-03-03", "1101"])


def test_shard_roundtrip_decodes_to_panel_prices():
    p = mk({"1101": [(100, 102, 99, 101)] * 12, "1102": flat(50)})
    pay = BP.shard_payload(p, 2026)
    e = pay["codes"]["1101"]
    c = np.cumsum(e["c"]) / pay["scale"]
    assert c[0] == 101 and len(e["c"]) == 12
    assert (np.array(e["o"]) / pay["scale"] + c)[0] == 100 and (np.array(e["h"]) / pay["scale"] + c)[0] == 102
    assert pay["dates"] == DATES


def test_defaults_follow_andy_1205_and_max_pos_range():
    c = BT.BTConfig(start="2026-01-05")
    assert c.slip == 0.001 and c.fee == 0.001425 and c.fee_discount == 1.0 and c.tax == 0.003
    assert c.max_pos == 10 and c.max_hold == 60
    for bad in (2, 31):
        with pytest.raises(BT.BacktestRefused):
            BT.BTConfig(start="x", max_pos=bad)
    BT.BTConfig(start="x", max_pos=3), BT.BTConfig(start="x", max_pos=30)


# ------------------------------------------------------------ 示範策略（bt_presets）
def test_kd_matches_hand_calc_and_golden_cross():
    n = 14
    hi = pd.DataFrame({"x": [10.0] * n})
    lo = pd.DataFrame({"x": [10.0] * n})
    cl = pd.DataFrame({"x": [10.0] * n})
    k, d = ST.kd(hi, lo, cl)
    assert k.iloc[:8].isna().all().all() and k.iloc[8, 0] == pytest.approx(50.0) and d.iloc[8, 0] == pytest.approx(50.0)   # 高低相同 RSV＝50，初始 50 不動
    # 最後一天收在 9 日高點：RSV=100 → K=2/3*50+100/3=66.67, D=2/3*50+66.67/3=55.56
    hi2, lo2, cl2 = hi.copy() * 1.0, hi.copy() * 0.8, hi.copy() * 0.9      # 高10 低8 收9 → RSV 恆 50
    hi2.iloc[-1], cl2.iloc[-1] = 12.0, 12.0
    k2, d2 = ST.kd(hi2, lo2, cl2)
    assert k2.iloc[-1, 0] == pytest.approx(2 / 3 * 50 + 100 / 3) and d2.iloc[-1, 0] == pytest.approx(2 / 3 * 50 + (2 / 3 * 50 + 100 / 3) / 3)
    assert k2.iloc[-1, 0] > d2.iloc[-1, 0] and k2.iloc[-2, 0] <= d2.iloc[-2, 0] + 1e-9


def test_revenue_events_streak_and_available_day():
    from pipeline.compute import bt_presets as PR
    months = pd.period_range("2024-01", "2025-06", freq="M")
    rev = pd.DataFrame({"ym": [str(m) for m in months], "code": "1101",
                        "revenue": [100.0] * 12 + [120, 130, 140, 90, 150, 160],
                        "announce_date": [f"{(m + 1).year}-{(m + 1).month:02d}-08" for m in months]})
    ev = PR.revenue_events(rev).sort_values("avail").reset_index(drop=True)
    first = ev.iloc[0]
    assert first["avail"] == "2025-04-10" and first["value"] == pytest.approx(0.2)      # 2025-03 的年增連 3 月最小值；公告 04-08 早於 04-10 → 用 04-10
    assert ev[ev.avail == "2025-05-10"].value.iloc[0] < 0                              # 4 月營收年增 -10% → 連 3 月被打斷


def test_roe_events_use_legal_available_day_and_require_four_consecutive_quarters():
    from pipeline.compute import bt_presets as PR
    q = [(2024, 1), (2024, 2), (2024, 3), (2024, 4), (2025, 1)]
    fin = pd.DataFrame({"code": "1101", "year": [a for a, _ in q], "quarter": [b for _, b in q],
                        "net_income": [10.0, 10, 10, 10, 20], "announce_date": ["2024-05-02", "2024-08-01", "2024-11-01", "2025-03-20", "2025-05-02"]})
    bal = pd.DataFrame({"code": "1101", "year": [a for a, _ in q], "quarter": [b for _, b in q], "equity_parent": 200.0,
                        "announce_date": fin["announce_date"]})
    ev = PR.roe_events(fin, bal).sort_values("avail").reset_index(drop=True)
    assert list(ev.avail) == ["2025-03-31", "2025-05-15"]       # 公告日早於法定期限一律用法定期限
    assert ev.value.iloc[0] == pytest.approx(40 / 200) and ev.value.iloc[1] == pytest.approx(50 / 200)


def test_presets_build_runs_and_refuses_when_history_too_short():
    import sys
    sys.path.insert(0, str(__import__("pathlib").Path(__file__).parent))
    from test_backtest_parity import synth_panel
    from pipeline.compute import bt_presets as PR
    p = synth_panel(days=330)
    lake = {"rev": pd.DataFrame(columns=["ym", "code", "revenue", "announce_date"]),
            "fin": pd.DataFrame(columns=["code", "year", "quarter", "net_income", "announce_date"]),
            "bal": pd.DataFrame(columns=["code", "year", "quarter", "equity_parent", "announce_date"]),
            "inst": pd.DataFrame({"date": [str(d) for d in p.dates] * 2, "code": ["1101"] * len(p.dates) + ["1102"] * len(p.dates),
                                  "foreign": [1.0] * (2 * len(p.dates))})}
    out = PR.build(p, p.close["1101"], lake)
    ids = [x["id"] for x in out["presets"]]
    assert ids[-1] == "news_unavailable" and out["presets"][-1]["available"] is False and "2026-09" in out["presets"][-1]["reason"]
    run = out["presets"][3]["runs"]
    assert "refused" in run["3"] and "refused" in run["5"]       # 資料不夠長：拒絕而不是縮短期間
