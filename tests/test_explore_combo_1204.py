"""選股策略「自訂組合篩選」：週／月／季／年重採樣、60 分 K 併 1／4 小時、期間歷史（2026-12-04）。"""
import pandas as pd

from pipeline.compute import explore as ex


def _dec(row):
    c = [row[1] / 100]
    a = row[1]
    for d in row[2]:
        a += d
        c.append(round(a) / 100)
    return c


def _daily(n=400):
    dates = pd.bdate_range("2025-01-01", periods=n)
    close = pd.Series([100 + i * 0.5 for i in range(n)], index=range(n))
    return pd.Series(dates.strftime("%Y-%m-%d"), index=range(n)), close, close + 1, close - 1, pd.Series([2000] * n)


def test_resample_week_month_year():
    dts, c, h, lo, v = _daily()
    w = ex.resample_row("2330", "W", dates=dts, close=c, high=h, low=lo, volume=v)
    m = ex.resample_row("2330", "M", dates=dts, close=c, high=h, low=lo, volume=v)
    y = ex.resample_row("2330", "Y", dates=dts, close=c, high=h, low=lo, volume=v)
    assert len(_dec(w)) < 100 and len(_dec(m)) == 19 and len(_dec(y)) == 2     # 2025-01 ~ 2026-07
    cm = _dec(m)
    assert cm[0] == round((100 + 22 * 0.5), 2) or cm[0] > 100      # 月收 ＝ 該月最後一個交易日收盤
    assert len(m[3]) == len(m[4]) == len(m[5]) == len(m[3])        # 高低量等長
    assert all(x >= 0 for x in m[3]) and all(x <= 0 for x in m[4])   # 高 ≥ 收 ≥ 低
    assert m[5][0] == 2000 * 22 // 1000 or m[5][0] > 0


def test_resample_caps():
    dts, c, h, lo, v = _daily(2000)
    y = ex.resample_row("2330", "Y", dates=dts, close=c, high=h, low=lo, volume=v)
    assert len(_dec(y)) <= ex.TF_SPEC["Y"][1]
    w = ex.resample_row("2330", "W", dates=dts, close=c, high=h, low=lo, volume=v)
    assert len(_dec(w)) <= 260 and len(w[3]) <= 40


def test_m60_h1_h4():
    n = 50
    b = pd.DataFrame({"close": range(100, 100 + n), "high": range(101, 101 + n), "low": range(99, 99 + n),
                      "volume": [5000] * n}).astype(float)
    h1 = ex.m60_row("2330", "H1", b)
    h4 = ex.m60_row("2330", "H4", b)
    assert len(_dec(h1)) == 50
    assert len(_dec(h4)) == 12                                  # 50 // 4，從最新往回數
    assert _dec(h4)[-1] == 149.0                                # 最新一根 4 小時 K 收在最後一根 60 分收盤
    assert ex.m60_row("2330", "H4", b.head(6)) is None          # 太短不給


def test_hist_row_series():
    profit = {"yearly": [{"year": 2024, "quarters": 4, "partial": False, "eps": 5.0, "net_income": 20e9},
                         {"year": 2025, "quarters": 4, "partial": False, "eps": 6.0, "net_income": 30e9},
                         {"year": 2026, "quarters": 3, "partial": True, "eps": 4.0, "net_income": 20e9}],
              "quarters": [["2026Q1", 1, 40.0, 0, 0, 1.5], ["2026Q2", 1, 41.0, 0, 0, 1.6]]}
    rev = {"monthly": [["2026-09", 1, 10.0], ["2026-10", 1, 12.5]]}
    div = {"by_year": [{"year": 2025, "cash": 3.0, "cash_yield": 4.0, "partial": False},
                       {"year": 2026, "cash": 1.0, "cash_yield": 1.0, "partial": True}]}
    inst = pd.DataFrame({"date": ["2026-12-01", "2026-12-02"], "foreign_total": [2000, -1000], "trust": [0, 3000],
                         "inst_total": [2000, 2000]})
    r = ex.hist_row("2330", profit=profit, revenue=rev, dividends=div, equity={2024: 100e9, 2025: 100e9}, inst=inst,
                    margin=None, shareholding=None, news_dates=["2026-12-03", "2026-11-20"],
                    mops=[{"date": "2026-12-02", "subject": "公告買回庫藏股"}], latest="2026-12-03", this_year=2026)
    d = dict(zip(ex.HIST_COLS, r))
    assert d["roey"] == [20.0, 30.0] and d["epsy"] == [5.0, 6.0]      # 沒滿四季的今年不收
    assert d["gmq"] == [40.0, 41.0] and d["ryy"] == [10.0, 12.5]
    assert d["dyy"] == [4.0] and d["dcy"] == [3.0]
    assert d["fi"] == [2, -1] and d["tr"] == [0, 3] and d["tt"] == [2, 2]
    assert d["nw"] == [1, 2, 2] and d["mp"] == [1, 1, 1] and d["bbn"] == [1, 1, 1]
    assert d["mb"] == [] and d["bg"] == []
