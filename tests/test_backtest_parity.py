"""Python 引擎 vs JS 引擎（site/bt/bt_engine.js）逐筆對帳：差異必須為 0。

做法：同一批合成資料 → bt_panel.shard_payload 編成分片 → Python 用 panel_from_shards 還原、JS 用 decode 還原
（兩邊吃同一批整數÷scale 的雙精度）→ 同一份條件矩陣與設定 → 比進出場日、代號、出場原因、價格、報酬、淨值曲線。
價格與報酬要求位元相同（abs 容忍 1e-12 只為保險）；淨值曲線 1e-9（加總順序已刻意對齊）。
需要 node；沒有就跳過（Actions 與本機都有）。
"""
from __future__ import annotations

import json
import shutil
import subprocess
from pathlib import Path

import numpy as np
import pandas as pd
import pytest

from pipeline.compute import backtest as BT
from pipeline.compute import bt_panel as BP

JS = Path(__file__).parent / "fixtures" / "bt_parity" / "run_js.js"
pytestmark = pytest.mark.skipif(shutil.which("node") is None, reason="沒有 node")


def synth_panel(seed: int = 7, days: int = 330) -> BP.Panel:
    rng = np.random.default_rng(seed)
    dates = [d.strftime("%Y-%m-%d") for d in pd.bdate_range("2025-07-01", periods=days)]
    codes = ["1101", "1102", "1103", "2330", "2454", "3008", "5009", "6005", "0050"]
    n, N = len(dates), len(codes)
    ret = rng.normal(0.0006, 0.022, (n, N))
    c = 50 * np.exp(np.cumsum(ret, axis=0)) * rng.uniform(0.5, 4, N)
    o = np.roll(c, 1, axis=0) * (1 + rng.normal(0, 0.008, (n, N)))
    o[0] = c[0]
    h = np.maximum(o, c) * (1 + np.abs(rng.normal(0, 0.01, (n, N))))
    l = np.minimum(o, c) * (1 - np.abs(rng.normal(0, 0.01, (n, N))))  # noqa: E741
    valid = rng.random((n, N)) > 0.02                  # 偶爾停牌
    valid[:, 6][int(n * 0.6):] = False                 # 5009 下市（最後成交列後再沒資料）
    valid[:20, 7] = False                              # 6005 晚上市
    tv = np.where(valid, rng.uniform(4e6, 9e7, (n, N)), np.nan)
    lup = (rng.random((n, N)) < 0.01) & valid
    ldn = (rng.random((n, N)) < 0.01) & valid
    anom = (rng.random((n, N)) < 0.002) & valid
    # 鎖死日 OHLC 全相等（與真實面板一致）
    for m in (lup, ldn):
        o[m] = c[m]; h[m] = c[m]; l[m] = c[m]  # noqa: E702

    def df(a):
        return pd.DataFrame(a, index=dates, columns=codes)
    for a in (o, h, l, c):
        a[~valid] = np.nan
    return BP.Panel(open=df(o), high=df(h), low=df(l), close=df(c), volume=df(np.where(valid, 1e6, np.nan)),
                    tv20=df(tv), valid=df(valid), lock_up=df(lup), lock_dn=df(ldn), anom=df(anom))


def synth_conds(p: BP.Panel, seed: int = 11):
    rng = np.random.default_rng(seed)
    n, N = p.close.shape
    def persist(prob):  # noqa: E306
        out = np.zeros((n, N), bool)
        state = np.zeros(N, bool)
        for i in range(n):
            flip = rng.random(N) < prob
            state = np.where(flip, ~state, state)
            out[i] = state
        return out
    return persist(0.06), persist(0.08)


CASES = [
    ("預設", {}, False),
    ("停損停利", {"stop": 0.06, "take": 0.10}, True),
    ("固定20日不看條件", {"fixed_days": 20, "exit_on_cond": False, "max_hold": 60}, False),
    ("6折無滑價最多3檔", {"fee_discount": 0.6, "slip": 0.0, "max_pos": 3}, True),
    ("不限檔數", {"max_pos": None, "stop": 0.05}, False),
    ("最多30檔最長15日", {"max_pos": 30, "max_hold": 15}, True),
    ("指定起訖", {"start": "2025-10-01", "end": "2026-05-29"}, True),
]
KEYMAP = {"fee_discount": "feeDiscount", "exit_on_cond": "exitOnCond", "fixed_days": "fixedDays", "max_hold": "maxHold",
          "max_pos": "maxPos", "unlimited_weight": "unlimitedWeight"}


@pytest.fixture(scope="module")
def parity(tmp_path_factory):
    raw = synth_panel()
    shards = [s for s in (BP.shard_payload(raw, 2025), BP.shard_payload(raw, 2026)) if s]
    assert len(shards) == 2 and all(s["codes"] for s in shards)
    p = BP.panel_from_shards(shards)
    cond, xc = synth_conds(p)
    cond_df = pd.DataFrame(cond, index=p.dates, columns=p.codes)
    x_df = pd.DataFrame(xc, index=p.dates, columns=p.codes)
    start = p.dates[0]
    cases, expected = [], []
    for name, kw, use_x in CASES:
        base = dict(start=start)
        base.update(kw)
        cfg = BT.BTConfig(**base)
        js_cfg = {KEYMAP.get(k, k): v for k, v in base.items()}
        cases.append({"name": name, "cfg": js_cfg, "use_xcond": use_x})
        expected.append(BT.run_backtest(p, cond_df, cfg, exit_cond=x_df if use_x else None))
    d = tmp_path_factory.mktemp("parity")
    (d / "in.json").write_text(json.dumps({
        "shards": shards, "cases": cases,
        "cond": {c: cond_df[c].astype(int).tolist() for c in cond_df.columns},
        "xcond": {c: x_df[c].astype(int).tolist() for c in x_df.columns}}))
    subprocess.run(["node", str(JS), str(d / "in.json"), str(d / "out.json")], check=True, timeout=120)
    return expected, json.loads((d / "out.json").read_text())


def test_synthetic_cases_actually_exercise_the_engine(parity):
    exp, _ = parity
    reasons = set()
    for r in exp:
        reasons |= set(r.trades.reason)
    assert len(exp[0].trades) >= 20
    assert {"cond", "stop", "take", "fixed", "maxhold", "delist", "open_end"} <= reasons
    assert any(r.stats["limit_up_miss"] > 0 for r in exp)
    assert any(r.stats["portfolio_skipped"] > 0 for r in exp)


@pytest.mark.parametrize("i", range(len(CASES)))
def test_trades_identical(parity, i):
    exp, js = parity
    r, j = exp[i], js[i]
    assert j["name"] == CASES[i][0]
    t = r.trades.reset_index(drop=True)
    assert len(t) == len(j["trades"]), f"筆數不同 py={len(t)} js={len(j['trades'])}"
    for k, (a, b) in enumerate(zip(t.itertuples(), j["trades"])):
        assert (a.code, a.signal_idx, a.entry_idx, a.exit_idx, a.reason, a.status) == \
               (b["code"], b["signal_idx"], b["entry_idx"], b["exit_idx"], b["reason"], b["status"]), f"第 {k} 筆"
        for f in ("entry_px", "exit_px", "entry_raw", "exit_raw", "gross", "fee", "tax", "slip", "net", "mae", "mfe", "tv"):
            assert getattr(a, f) == pytest.approx(b[f], abs=1e-12, rel=1e-12), f"第 {k} 筆 {f}"
    assert r.stats == j["stats"]


@pytest.mark.parametrize("i", range(len(CASES)))
def test_portfolio_and_summary_identical(parity, i):
    exp, js = parity
    r, j = exp[i], js[i]
    assert len(r.equity) == len(j["equity"])
    assert np.max(np.abs(r.equity.to_numpy() - np.array(j["equity"]))) <= 1e-9
    assert [f"{a.entry_idx}:{a.code}" for a in r.trades.itertuples() if False] == []
    s, js_s = r.summary, j["summary"]
    for k in ("n_closed", "n_open", "n_portfolio"):
        assert s[k] == js_s[k]
    for k in ("win_rate", "avg_ret", "median_ret", "payoff", "profit_factor", "avg_hold", "cum_ret", "mdd", "utilization"):
        if s.get(k) is None:
            assert js_s.get(k) is None
        else:
            assert s[k] == pytest.approx(js_s[k], abs=1e-9, rel=1e-9), k
