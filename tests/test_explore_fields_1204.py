"""選股策略「待補欄位」（2026-12-04）口徑測試 —— pipeline/compute/explore.py 新增的 8 支函式。

邊界：空資料、樣本不足、除以零、財報法定可用日之前不得使用。
"""
import json

import pandas as pd

from pipeline.compute import explore


def _inst(f, t):
    return pd.DataFrame({"date": [f"2026-12-0{i + 1}" for i in range(len(f))], "foreign_total": f, "trust": t})


def test_foreign_streaks_and_joint_buy():
    fd, ftd = explore.foreign_streaks(_inst([5, -1, 3, 4, 2], [1, 1, 0, 2, 3]))
    assert fd == 3          # 最後三天外資都買
    assert ftd == 2         # 同買只算最後兩天（第三天投信 0 → 斷）
    assert explore.foreign_streaks(_inst([1, 2, -3], [1, 1, 1])) == (0, 0)   # 今天賣超 → 0
    assert explore.foreign_streaks(None) == (None, None)
    assert explore.foreign_streaks(pd.DataFrame()) == (None, None)


def _sh(weeks):
    """weeks: [(date, {level: pct})]"""
    rows = [{"date": d, "level": lv, "pct": p} for d, m in weeks for lv, p in m.items()]
    return pd.DataFrame(rows)


def test_holder_streaks_400_sum_levels_12_to_15_only():
    w = [("2026-11-06", {11: 9, 12: 1, 13: 1, 14: 1, 15: 10, 17: 100}),
         ("2026-11-13", {11: 9, 12: 1, 13: 1, 14: 1, 15: 11, 17: 100}),
         ("2026-11-20", {11: 9, 12: 1.5, 13: 1, 14: 1, 15: 11.2, 17: 100}),
         ("2026-11-27", {11: 9, 12: 1.6, 13: 1, 14: 1, 15: 11.15, 17: 100})]
    b400, w400, w1000 = explore.holder_streaks(_sh(w))
    assert b400 == 14.75                # 1.6+1+1+11.15，不含 11 級與 17 合計
    assert w400 == 3                    # 13 → 14 → 14.7 → 14.75：連三週增加
    assert w1000 == 0                   # 千張最新一週下降 → 0


def test_holder_streaks_gap_breaks_and_short_sample():
    w = [("2026-10-02", {12: 1, 15: 10}), ("2026-11-20", {12: 1, 15: 11}), ("2026-11-27", {12: 1, 15: 12})]
    _, w400, w1000 = explore.holder_streaks(_sh(w))
    assert w1000 == 1                   # 10-02 → 11-20 相隔 49 天：缺週，只算最後一週
    b400, w400, w1000 = explore.holder_streaks(_sh(w[-1:]))
    assert b400 == 13 and w400 is None and w1000 is None   # 只有一週：不給連增，不拿 0 冒充
    assert explore.holder_streaks(None) == (None, None, None)


def test_short_ratio_divide_by_zero_and_empty():
    mg = pd.DataFrame({"date": ["2026-12-02", "2026-12-03"], "margin_balance": [1000, 2000], "short_balance": [100, 600]})
    assert explore.short_ratio(mg) == (30.0, 600)
    mg0 = pd.DataFrame({"date": ["2026-12-03"], "margin_balance": [0], "short_balance": [50]})
    assert explore.short_ratio(mg0) == (None, 50)          # 融資 0：不給券資比，融券照給
    assert explore.short_ratio(None) == (None, None)
    assert explore.short_ratio(pd.DataFrame({"date": ["x"], "margin_balance": [1]})) == (None, None)


def test_buyback_ago():
    rows = [{"date": "2026-11-20", "subject": "公告本公司董事會決議買回庫藏股"},
            {"date": "2026-12-01", "subject": "公告本公司法人說明會"},
            {"date": "2026-06-01", "subject": "公告買回本公司股份"}]
    assert explore.buyback_ago(rows, "2026-12-03") == 13
    assert explore.buyback_ago(rows[1:], "2026-12-03") is None   # 6 月那則超過 90 天
    assert explore.buyback_ago([], "2026-12-03") is None
    assert explore.buyback_ago(rows, "") is None


def test_debt_ratios_respects_legal_deadline():
    b = pd.DataFrame({
        "code": ["1101", "1101", "2330", "9999", "8888"],
        "year": [2026, 2026, 2026, 2026, 2026], "quarter": [2, 3, 2, 2, 2],
        "announce_date": ["2026-08-14", "2026-11-14", "2026-08-14", "2026-08-14", "2026-08-14"],
        "total_assets": [1000, 1000, 500, 0, 100], "equity_parent": [600, 400, 400, 10, 150]})
    # 11-13：Q3 法定期限 11-14 還沒到，只能用 Q2 → 1101 負債比 40%
    d = explore.debt_ratios(b, "2026-11-13")
    assert d["1101"] == 40.0 and d["2330"] == 20.0
    assert "9999" not in d               # 總資產 0：除以零不給
    assert "8888" not in d               # 權益 > 總資產：資料異常不給
    assert explore.debt_ratios(b, "2026-11-14")["1101"] == 60.0
    assert explore.debt_ratios(b, "2026-05-01") == {}
    assert explore.debt_ratios(None, "2026-11-14") == {}


def test_pb_ratios_official_first():
    off = pd.DataFrame({"code": ["1101", "1102"], "pb": [0.8, None]})
    cmp_ = pd.DataFrame({"code": ["1101", "1102", "6488"], "pb": [0.9, 1.2, -1]})
    d = explore.pb_ratios(off, cmp_)
    assert d == {"1101": 0.8, "1102": 1.2}     # 官方優先；官方缺 → 自算；≤0 不給
    assert explore.pb_ratios(None, None) == {}


def test_next_exdiv_only_announced_future():
    e = pd.DataFrame({"code": ["2330", "2330", "1101", "1102"],
                      "ex_date": ["2026-12-10", "2027-03-15", "2026-11-01", "2026-12-20"],
                      "announce_date": ["2026-11-25", "2026-11-25", "2026-10-01", "2026-12-10"]})
    d = explore.next_exdiv(e, "2026-12-03")
    assert d == {"2330": 7}          # 1101 已除息、1102 還沒公告（不能用未來才知道的事）
    assert explore.next_exdiv(None, "2026-12-03") == {}


def test_risk_flags():
    pun = pd.DataFrame({"date": ["2026-12-03", "2026-11-20"], "code": ["6908", "1234"],
                        "end": ["2026-12-10", "2026-11-27"]})
    ntc = pd.DataFrame({"date": ["2026-12-01", "2026-12-02", "2026-12-03", "2026-11-01"],
                        "code": ["2330", "2330", "6908", "2330"]})
    f = explore.risk_flags(ntc, pun, "2026-12-03", ["2026-11-27", "2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03"])
    assert f["6908"] == (1, 1)
    assert f["2330"] == (0, 2)       # 11-01 不在近 5 個交易日
    assert "1234" not in f           # 處置已結束
    assert explore.risk_flags(None, None, "2026-12-03") == {}


def test_stock_row_new_cols_json_safe_and_payload_drops_etf():
    close = pd.Series([100.0 + i for i in range(70)])
    row = explore.stock_row("2330", close=close, ma20=None, ma60=None, turnover=pd.Series([1e8] * 30),
                            pe_now=None, pe_hist=None, dividends=None, inst=None, this_year=2026,
                            latest="2026-12-03", pb=float("nan"), debt=55.55, exd=7, risk=(1, 2))
    assert len(row) == len(explore.COLS)
    o = dict(zip(explore.COLS, row))
    assert o["pb"] is None and o["debt"] in (55.5, 55.6)
    assert o["exd"] == 7 and o["pun"] == 1 and o["ntc"] == 2
    assert o["f_days"] is None and o["ssr"] is None
    json.dumps(row, allow_nan=False)
    p = explore.payload([row, ["0050"] + [None] * (len(explore.COLS) - 1)], "2026-12-03")
    assert [r[0] for r in p["rows"]] == ["2330"]
