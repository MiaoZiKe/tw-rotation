"""今日漲跌拆解（pipeline/compute/dayattr.py）的口徑測試。

全部用合成資料：已知 β 的股票、已知族群因子，驗證
三段相加＝r、β 截尾、樣本不足 flag、族群排除自己、停牌／復牌、空資料。
"""
from __future__ import annotations

import numpy as np
import pandas as pd
import pytest

from pipeline import config
from pipeline.compute import dayattr

N_DAYS = 130   # 估計期 120 日＋當天＋一點緩衝


def _dates(n=N_DAYS):
    return [d.date().isoformat() for d in pd.bdate_range("2026-01-05", periods=n)]


def _index(dates, rm, sym="TSE", rm_otc=None):
    rows = []
    for s, series in (("TSE", rm), ("OTC", rm_otc if rm_otc is not None else rm)):
        c = 100.0
        for d, r in zip(dates, series):
            c *= 1 + r
            rows.append({"date": d, "symbol": s, "close": c})
    return pd.DataFrame(rows)


def _price(dates, rets: dict[str, np.ndarray], skip: dict[str, set] | None = None):
    """由日報酬組出 close 與官方 change（change＝今收−昨收，跳過的日子沒有列）。"""
    skip = skip or {}
    rows = []
    for code, rs in rets.items():
        c = 50.0
        prev = None
        for d, r in zip(dates, rs):
            c *= 1 + r
            if d in skip.get(code, set()):
                continue
            ch = 0.0 if prev is None else c - prev
            rows.append({"date": d, "code": code, "close": c, "change": ch})
            prev = c
    return pd.DataFrame(rows)


def _setup(seed=0, n_grp=5, beta=1.2, gamma=1.0):
    rng = np.random.default_rng(seed)
    dates = _dates()
    rm = rng.normal(0, 0.01, N_DAYS)
    gf = rng.normal(0, 0.008, N_DAYS)          # 族群共同因子
    rets = {}
    for k in range(n_grp):
        rets[f"11{k:02d}"] = beta * rm + gamma * gf + rng.normal(0, 0.004, N_DAYS)
    mem = pd.DataFrame({"code": list(rets), "group_id": "g1", "group_name": "測試族群"})
    markets = {c: "TWSE" for c in rets}
    return dates, rm, gf, rets, mem, markets


def test_三段相加等於r且β接近真值():
    dates, rm, gf, rets, mem, mk = _setup()
    out = dayattr.build_json(_price(dates, rets), _index(dates, rm), mem, {}, mk, dates[-1])
    assert out["cols"] == ["r", "mk", "gp", "own", "gid", "beta", "flag"]
    assert out["mkt"]["TWSE"]["name"] == "加權指數"
    assert len(out["stocks"]) == 5
    for code, (r, m, g, o, gid, b, flag) in out["stocks"].items():
        assert abs(m + g + o - r) <= 0.01 + 1e-9
        assert gid == "g1" and flag == ""
        assert 1.0 < b < 1.4          # 真值 1.2
    assert out["groups"]["g1"]["n"] == 5


def test_β截尾():
    dates, rm, gf, rets, mem, mk = _setup(beta=5.0)
    out = dayattr.build_json(_price(dates, {k: np.clip(v, -0.09, 0.09) for k, v in rets.items()}),
                             _index(dates, rm), mem, {}, mk, dates[-1])
    lo, hi = config.DAYATTR_BETA_CLIP
    for v in out["stocks"].values():
        assert v[5] == hi
    # 負 β 截到 0
    dates, rm, gf, rets, mem, mk = _setup(beta=-1.0, seed=3)
    out = dayattr.build_json(_price(dates, rets), _index(dates, rm), mem, {}, mk, dates[-1])
    for v in out["stocks"].values():
        assert v[5] == lo
        assert v[1] == 0.0          # β＝0 → 大盤段 0


def test_樣本不足給β1並標記():
    dates, rm, gf, rets, mem, mk = _setup()
    short = dates[-30:]          # 只有 29 個報酬 < 60
    rets = {k: v[-30:] for k, v in rets.items()}
    out = dayattr.build_json(_price(short, rets), _index(dates, rm), mem, {}, mk, dates[-1])
    for r, m, g, o, gid, b, flag in out["stocks"].values():
        assert b == 1.0 and flag == "beta1"
        assert abs(m - round(rm[-1] * 100, 2)) <= 0.01      # β＝1 → 大盤段＝指數漲跌
        assert abs(m + g + o - r) <= 0.01 + 1e-9


def test_族群排除自己():
    """只有 1101 今天暴漲（個股事件），族群段應幾乎不受它自己影響、而是落在自己段。"""
    dates, rm, gf, rets, mem, mk = _setup(seed=7)
    rm[-1], gf[-1] = 0.0, 0.0
    for k in rets:
        rets[k][-1] = 0.0
    rets["1101"][-1] = 0.09
    out = dayattr.build_json(_price(dates, rets), _index(dates, rm), mem, {}, mk, dates[-1])
    r, m, g, o, *_ = out["stocks"]["1101"]
    assert r == pytest.approx(9.0, abs=0.01)
    assert abs(g) < 0.05          # 其他成分今天都 0 → 排除自己後族群段≈0
    assert o > 8.9
    # 其他成分的族群段會吃到 1101（它不是它們自己），但被 4 檔平均攤薄
    g_other = out["stocks"]["1102"][2]
    assert 0.5 < g_other < 3.5
    # 族群彙總的 part 含全部成分
    assert out["groups"]["g1"]["r"] == pytest.approx(9.0 / 5, abs=0.02)


def test_成分太少族群段為零():
    dates, rm, gf, rets, mem, mk = _setup(n_grp=2)
    out = dayattr.build_json(_price(dates, rets), _index(dates, rm), mem, {}, mk, dates[-1])
    for r, m, g, o, gid, b, flag in out["stocks"].values():
        assert g == 0.0 and flag == "thin"
        assert abs(m + g + o - r) <= 0.01 + 1e-9


def test_當天停牌不放_復牌標halt且用累積大盤():
    dates, rm, gf, rets, mem, mk = _setup()
    rm[-3:] = [0.01, 0.01, 0.01]
    px = _price(dates, rets, skip={"1100": {dates[-1]}, "1101": {dates[-2], dates[-3]}})
    out = dayattr.build_json(px, _index(dates, rm), mem, {}, mk, dates[-1])
    assert "1100" not in out["stocks"]            # 當天沒價
    r, m, g, o, gid, b, flag = out["stocks"]["1101"]
    assert flag == "halt"
    assert m == pytest.approx(b * ((1.01 ** 3) - 1) * 100, abs=0.02)   # 三天複利，不是只拿今天
    assert abs(m + g + o - r) <= 0.01 + 1e-9


def test_主族群挑法與上櫃用櫃買指數():
    dates, rm, gf, rets, mem, mk = _setup()
    rm_otc = np.random.default_rng(9).normal(0, 0.01, N_DAYS)
    rets["6100"] = 0.8 * rm_otc + np.random.default_rng(1).normal(0, 0.003, N_DAYS)
    mk["6100"] = "TPEX"
    mem = pd.concat([mem,
                     pd.DataFrame({"code": ["6100"], "group_id": ["g1"], "group_name": ["測試族群"]}),
                     pd.DataFrame({"code": ["6100", "1100"], "group_id": ["ind_x", "tiny"], "group_name": ["x", "小"]})])
    out = dayattr.build_json(_price(dates, rets), _index(dates, rm, rm_otc=rm_otc), mem, {}, mk, dates[-1])
    assert out["stocks"]["6100"][4] == "g1"       # 題材族群優先於 ind_*
    assert out["stocks"]["1100"][4] == "g1"       # 只有 1 檔的 tiny 不當主族群
    assert 0.6 < out["stocks"]["6100"][5] < 1.0   # 對櫃買指數回歸，真值 0.8
    assert out["mkt"]["TPEX"]["name"] == "櫃買指數"


def test_排除非普通股與興櫃():
    dates, rm, gf, rets, mem, mk = _setup()
    rets["0050"] = rets["1100"].copy()
    rets["7777"] = rets["1100"].copy()
    mk["0050"] = "TWSE"
    mk["7777"] = "EMERGING"
    out = dayattr.build_json(_price(dates, rets), _index(dates, rm), mem, {}, mk, dates[-1])
    assert "0050" not in out["stocks"] and "7777" not in out["stocks"]


def test_空資料與缺指數():
    out = dayattr.build_json(pd.DataFrame(), pd.DataFrame(), pd.DataFrame(), {}, {}, "2026-12-04")
    assert out["stocks"] == {} and out["v"] == 1 and "note" in out
    dates, rm, gf, rets, mem, mk = _setup()
    idx = _index(dates, rm)
    idx = idx[idx["date"] != dates[-1]]          # 當天指數沒到 → 不硬算
    out = dayattr.build_json(_price(dates, rets), idx, mem, {}, mk, dates[-1])
    assert out["stocks"] == {} and "note" in out


def test_參考價為零不除以零():
    dates, rm, gf, rets, mem, mk = _setup()
    px = _price(dates, rets)
    last = px["date"] == dates[-1]
    px.loc[last & (px["code"] == "1100"), "change"] = px.loc[last & (px["code"] == "1100"), "close"]
    out = dayattr.build_json(px, _index(dates, rm), mem, {}, mk, dates[-1])
    v = out["stocks"]["1100"]          # 參考價 0 → 退回還原價比，數字仍有限
    assert all(np.isfinite(v[:4]))
