"""上櫃整體融資金額（估算）：借款成本追蹤＋上市官方校準（2026-12-02 信用交易頁資料補齊）。"""
import pandas as pd
import pytest

from pipeline.compute import mktfut


def _lake(days=30):
    ds = [f"2026-10-{i:02d}" for i in range(1, days + 1)]
    co = pd.DataFrame({"code": ["A", "B"], "name": ["甲", "乙"], "market": ["TWSE", "TPEX"], "industry": ["x", "y"]})
    md, px, mt = [], [], []
    for d in ds:
        md += [{"date": d, "code": "A", "margin_balance": 100, "margin_buy": 0, "margin_change": 0, "short_balance": 5, "short_change": 0},
               {"date": d, "code": "B", "margin_balance": 50, "margin_buy": 0, "margin_change": 0, "short_balance": 2, "short_change": 0}]
        px += [{"date": d, "code": "A", "close": 10.0}, {"date": d, "code": "B", "close": 20.0}]
        # 上市官方金額 ＝ 模型值的 0.9 倍 → 校準係數 k＝0.9
        mt.append({"date": d, "margin_money": 100 * 1000 * 10.0 * 0.6 * 0.9})
    return pd.DataFrame(mt), pd.DataFrame(md), co, pd.DataFrame(px)


def test_estimate_is_calibrated_by_twse_official():
    mt, md, co, px = _lake()
    e = mktfut.otc_money_est(mt, md, co, px)
    assert len(e) == 29
    assert e["margin_money"].iloc[-1] == pytest.approx(50 * 1000 * 20.0 * 0.6 * 0.9)
    assert e["margin_lots"].iloc[-1] == 50 and e["short_lots"].iloc[-1] == 2


def test_no_estimate_without_enough_calibration_days():
    mt, md, co, px = _lake(10)
    assert mktfut.otc_money_est(mt, md, co, px).empty


def test_build_marks_estimated_rows_and_fills_combined():
    mt, md, co, px = _lake()
    out = mktfut.build(mt.assign(margin_lots=100, margin_lots_prev=100, short_lots=5, short_lots_prev=5), md, co, px)["margin"]
    tp = out["mkts"]["tpex"]
    assert tp and all(r["money_est"] for r in tp) and out["otc_est"] is True
    # 上櫃市值 50×1000×20 ÷ 估算金額 → 1/(0.6×0.9)
    assert tp[-1]["ratio"] == pytest.approx(100 / (0.6 * 0.9))
    assert out["mkts"]["all"] and out["mkts"]["all"][-1]["money_est"] is True
