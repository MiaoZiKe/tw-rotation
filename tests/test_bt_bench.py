"""策略回測「對比 0050」基準的口徑測試。

為什麼要有：12-06 預覽站顯示 0050 三年 +214.7%，被懷疑是 2025-06-18 一拆四或除息沒處理好。
查核結果是數字正確（2026 年台股大漲；MoneyDJ 截至 11/12 三年含息約 +241%、口袋證券年化 51.6%），
但這條口徑沒有測試守著，所以補上：
①分割日前後還原價必須連續（不能出現 4 倍斷崖）
②現金股利要再投入（還原報酬 > 只看價差的報酬）
③summarize 的 bench_cum ＝ 還原收盤首尾相除（與 site/bt/bt_run.js 的 s.bench_cum 同義）
"""
import json

import numpy as np
import pandas as pd
import pytest

from pipeline.compute import fundamental as F
from pipeline.compute import bt_panel
from pipeline.compute.backtest import BTConfig, summarize


def _fake_0050():
    # 拆分前 200 元附近、2025-06-18 一拆四後 50 元附近，07-21 除息 1 元
    dates = ["2025-06-09", "2025-06-10", "2025-06-18", "2025-06-19", "2025-07-18", "2025-07-21", "2025-07-22"]
    close = [200.0, 204.0, 51.0, 52.0, 53.0, 52.0, 53.0]
    price = pd.DataFrame({"code": "0050", "date": dates, "open": close, "high": close, "low": close,
                          "close": close, "volume": 1000.0})
    # 一拆四：價格因子 0.25、股數 +3 倍；除息 1 元：因子 (53-1)/53
    actions = pd.DataFrame({"code": ["0050", "0050"], "date": ["2025-06-18", "2025-07-21"],
                            "price_factor": [0.25, 52.0 / 53.0], "share_ratio": [3.0, 0.0], "source": ["x", "x"]})
    return price, actions


def test_split_is_continuous_in_adjusted_close():
    price, actions = _fake_0050()
    adj = F.adjust_prices(price, actions, mode="total").set_index("date")["close"]
    # 204 → 51 在還原後應是 51÷(204×0.25) ≈ 0%，不是 -75%
    r = adj["2025-06-18"] / adj["2025-06-10"] - 1
    assert -0.05 < r < 0.05
    assert adj.iloc[-1] == pytest.approx(53.0)     # 最新一天因子恆為 1


def test_dividend_reinvested_total_return_beats_price_return():
    price, actions = _fake_0050()
    adj = F.adjust_prices(price, actions, mode="total").set_index("date")["close"]
    tot = adj["2025-07-22"] / adj["2025-06-19"] - 1
    assert tot > 53.0 / 52.0 - 1
    # 06-19 52 → 07-18 53（+1.92%），除息日 52 等同含息 53、再到 53（+1.92%）：複利連乘
    assert tot == pytest.approx((53.0 / 52.0) * (53.0 / 52.0) - 1)


def test_summarize_bench_cum_uses_adjusted_endpoints(tmp_path):
    price, actions = _fake_0050()
    adj = F.adjust_prices(price, actions, mode="total")
    s = pd.Series(adj["close"].to_numpy(), index=adj["date"].to_numpy())
    bt_panel.write_bench(s, tmp_path)
    js = json.loads((tmp_path / "bt_bench.json").read_text(encoding="utf-8"))
    bench = pd.Series(js["c"], index=js["dates"])
    eq = pd.Series(np.linspace(100, 110, len(bench)), index=list(bench.index))
    out = summarize(pd.DataFrame(), pd.DataFrame(), eq, eq * 0, BTConfig(start="2025-06-09"), bench, {}, list(bench.index))
    want = bench.iloc[-1] / bench.iloc[0] - 1
    assert out["bench_cum"] == pytest.approx(want, abs=1e-6)
    assert out["bench_cum"] > 0                    # 沒還原時 53/200-1 ≈ -73%，拆分不能被當成暴跌
    assert out["excess"] == pytest.approx(0.10 - want, abs=1e-6)
