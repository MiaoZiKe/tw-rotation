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


def synth_panel(seed: int = 7, days: int = 330, start: str = "2025-07-01") -> BP.Panel:
    rng = np.random.default_rng(seed)
    dates = [d.strftime("%Y-%m-%d") for d in pd.bdate_range(start, periods=days)]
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
    return BP.Panel(open=df(o), high=df(h), low=df(l), close=df(c), volume=df(np.where(valid, np.random.default_rng(seed + 100).integers(2e5, 3e6, (n, N)).astype(float), np.nan)),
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


# ====================================================================== 技術面條件：網頁端（JS）自己算 vs Python
# 每種條件至少一組參數、並含週／月／季／年；條件矩陣逐格相同、交易逐筆相同、淨值差 ≤ 1e-6。
from pipeline.compute import bt_cond as BCOND  # noqa: E402

JS_COND = Path(__file__).parent / "fixtures" / "bt_parity" / "run_js_cond.js"


def _c(t, tf="D", op=None, v=None, **p):
    d = {"t": t, "p": p, "tf": tf}
    if op:
        d["op"], d["v"] = op, v
    return d


TECH_CASES = [
    ("ma_pos 日 MA10", [_c("ma_pos", n=10)]),
    ("ma_pos 週 MA5 跌破", [_c("ma_pos", "W", n=5, dir="below")]),
    ("ma_align 日 多頭 5/10/20", [_c("ma_align", dir="bull", ns=[5, 10, 20])]),
    ("ma_align 月 空頭 2/3", [_c("ma_align", "M", dir="bear", ns=[2, 3])]),
    ("ma_cross 日 黃金 5/20", [_c("ma_cross", a=5, b=20, dir="golden", k=3)]),
    ("ma_cross 週 死亡 3/8", [_c("ma_cross", "W", a=3, b=8, dir="dead", k=2)]),
    ("k_level 日 K<=30", [_c("k_level", op="<=", v=30, n=9, m1=3, m2=3)]),
    ("k_level 週 K>=60", [_c("k_level", "W", op=">=", v=60, n=5, m1=3, m2=3)]),
    ("kd_cross 日 K<80", [_c("kd_cross", n=9, m1=3, m2=3, k=3, kx=80)]),
    ("kd_cross 月", [_c("kd_cross", "M", n=3, m1=3, m2=3, k=2, kx=100)]),
    ("rsi 日 <=40", [_c("rsi", op="<=", v=40, n=14)]),
    ("rsi 月 >=55", [_c("rsi", "M", op=">=", v=55, n=3)]),
    ("rsi_cross 日 黃金 6/12", [_c("rsi_cross", a=6, b=12, dir="golden", k=3)]),
    ("rsi_cross 週 死亡 3/6", [_c("rsi_cross", "W", a=3, b=6, dir="dead", k=2)]),
    ("macd osc>0", [_c("macd", f=12, s=26, g=9, mode="osc_pos", k=3)]),
    ("macd osc<0", [_c("macd", f=12, s=26, g=9, mode="osc_neg", k=3)]),
    ("macd osc 翻正", [_c("macd", f=12, s=26, g=9, mode="osc_flip", k=3)]),
    ("macd dif 上穿", [_c("macd", f=12, s=26, g=9, mode="dif_up", k=3)]),
    ("macd dif 下穿 週", [_c("macd", "W", f=6, s=13, g=5, mode="dif_dn", k=2)]),
    ("macd_cross 日", [_c("macd_cross", f=12, s=26, g=9, k=3)]),
    ("macd_cross 季", [_c("macd_cross", "Q", f=2, s=4, g=2, k=2)]),
    ("boll 日 突破上軌", [_c("boll", n=20, k=1.0, mode="up")]),
    ("boll 週 跌破下軌", [_c("boll", "W", n=10, k=1.0, mode="down")]),
    ("vol_ratio 日 >=1.5", [_c("vol_ratio", op=">=", v=1.5, n=5)]),
    ("vol_ratio 週 >=1", [_c("vol_ratio", "W", op=">=", v=1.0, n=4)]),
    ("ret_n 日 20 日 >=5%", [_c("ret_n", op=">=", v=5, n=20)]),
    ("ret_n 季 2 季 >=0", [_c("ret_n", "Q", op=">=", v=0, n=2)]),
    ("vola 日 <=35%", [_c("vola", op="<=", v=35, n=20)]),
    ("vola 週 <=40%", [_c("vola", "W", op="<=", v=40, n=10)]),
    ("new_high 日 20", [_c("new_high", n=20)]),
    ("new_high 年 2", [_c("new_high", "Y", n=2)]),
    ("bias 日 >=3%", [_c("bias", op=">=", v=3, n=20)]),
    ("bias 月 <=-2%", [_c("bias", "M", op="<=", v=-2, n=3)]),
    ("組合 週站上MA5＋日RSI>50＋日創20高", [_c("ma_pos", "W", n=5), _c("rsi", op=">", v=50, n=14), _c("new_high", n=20)]),
    ("組合 月MACD柱>0＋日KD金叉", [_c("macd", "M", f=3, s=6, g=3, mode="osc_pos", k=1), _c("kd_cross", n=9, m1=3, m2=3, k=5, kx=100)]),
]


def _tech_panel():
    # 讓日期軸最後一天落在週三：週、月、季、年 K 的「最後一根還沒走完就不能用」規則也被對帳覆蓋到
    for days in range(780, 800):
        dts = pd.bdate_range("2023-01-02", periods=days)
        if dts[-1].weekday() == 2 and not dts[-1].is_month_end:
            break
    raw = synth_panel(seed=21, days=days, start="2023-01-02")
    years = sorted({int(str(d)[:4]) for d in raw.dates})
    # 2024 年切上下半年分片（正式資料 2020／2026 壓縮後逼近 3MB 就是這樣切），其餘整年：Python 與 JS 兩邊都要能讀
    shards = []
    for y in years:
        shards += [BP.shard_payload(raw, y, 1), BP.shard_payload(raw, y, 2)] if y == 2024 else [BP.shard_payload(raw, y)]
    assert all(shards) and any(sh["half"] == 2 for sh in shards)
    return shards, BP.panel_from_shards(shards)


@pytest.fixture(scope="module")
def tech(tmp_path_factory):
    shards, p = _tech_panel()
    start = p.dates[0]
    d = tmp_path_factory.mktemp("tech_parity")
    (d / "in.json").write_text(json.dumps({"shards": shards, "cases": [
        {"name": n, "conds": cs, "cfg": {"start": start}} for n, cs in TECH_CASES]}))
    subprocess.run(["node", str(JS_COND), str(d / "in.json"), str(d / "out.json")], check=True, timeout=300)
    js = json.loads((d / "out.json").read_text())
    py = []
    for n, cs in TECH_CASES:
        m, defined = BCOND.evaluate({"conds": cs}, p)
        res = BT.run_backtest(p, m, BT.BTConfig(start=start))
        py.append((m, defined, res))
    return p, py, js


def test_tech_cases_not_vacuous(tech):
    _, py, _ = tech
    fired = sum(1 for m, _, _ in py if m.to_numpy().any())
    traded = sum(1 for _, _, r in py if len(r.trades) >= 3)
    assert fired >= len(TECH_CASES) - 3, f"太多條件整段都不成立，對帳沒意義：{fired}/{len(TECH_CASES)}"
    assert traded >= len(TECH_CASES) // 2, f"有交易的案例太少：{traded}"


@pytest.mark.parametrize("i", range(len(TECH_CASES)), ids=[c[0] for c in TECH_CASES])
def test_tech_condition_matrix_identical(tech, i):
    p, py, js = tech
    m, defined, _ = py[i]
    j = js[i]
    assert j["name"] == TECH_CASES[i][0]
    assert defined == j["defined"]
    for k, code in enumerate(p.codes):
        assert m[code].astype(int).tolist() == j["cond"][str(code)], f"{code} 條件序列不同"


@pytest.mark.parametrize("i", range(len(TECH_CASES)), ids=[c[0] for c in TECH_CASES])
def test_tech_trades_and_equity_identical(tech, i):
    _, py, js = tech
    r, j = py[i][2], js[i]
    t = r.trades.reset_index(drop=True)
    assert len(t) == len(j["trades"]), f"筆數不同 py={len(t)} js={len(j['trades'])}"
    for k, (a, b) in enumerate(zip(t.itertuples(), j["trades"])):
        assert (a.code, a.signal_idx, a.entry_idx, a.exit_idx, a.reason, a.status) == \
               (b["code"], b["signal_idx"], b["entry_idx"], b["exit_idx"], b["reason"], b["status"]), f"第 {k} 筆"
        for f in ("entry_px", "exit_px", "gross", "net", "mae", "mfe"):
            assert getattr(a, f) == pytest.approx(b[f], abs=1e-12, rel=1e-12), f"第 {k} 筆 {f}"
    assert len(r.equity) == len(j["equity"])
    if len(r.equity):
        assert np.max(np.abs(r.equity.to_numpy() - np.array(j["equity"]))) <= 1e-6


@pytest.mark.parametrize("i", range(len(TECH_CASES)), ids=[c[0] for c in TECH_CASES])
def test_tech_no_lookahead(tech, i):
    """砍掉最後 40 個交易日重算：砍點之前（扣掉最後一天，因為最後一根週月季年 K 是否收完會變）的條件必須一模一樣。
    只要條件偷用了未來的資料（含「用未收完的週／月 K」），砍掉未來後過去的值就會變。"""
    import dataclasses
    p, py, _ = tech
    T = len(p.dates) - 40
    cut = dataclasses.replace(p, **{f.name: getattr(p, f.name).iloc[:T] for f in dataclasses.fields(p)
                                    if isinstance(getattr(p, f.name), pd.DataFrame)})
    m_cut, _ = BCOND.evaluate({"conds": TECH_CASES[i][1]}, cut)
    m_full = py[i][0]
    assert np.array_equal(m_cut.to_numpy()[:T - 1], m_full.to_numpy()[:T - 1])


def test_tech_indicators_match_pipeline_indicators():
    """條件用的指標與 pipeline/indicators.py（Python 端口徑）數值一致：RSI Wilder、KD 9,3,3 初始 50、MACD DIF/MACD/OSC。"""
    from pipeline import indicators as I
    r = np.random.default_rng(3)
    c = 50 * np.exp(np.cumsum(r.normal(0, 0.02, 300)))
    h, l = c * 1.01, c * 0.99
    s, H, L = pd.Series(c), pd.Series(h), pd.Series(l)
    assert np.allclose(I.rsi(s, 14).to_numpy(), np.array(BCOND.rsi(list(c), 14)), atol=1e-9, equal_nan=True)
    k = I.kd(H, L, s)
    K, D = BCOND.kd(list(h), list(l), list(c), 9, 3, 3)
    assert np.allclose(k["k"].to_numpy(), np.array(K), atol=1e-9, equal_nan=True)
    assert np.allclose(k["d"].to_numpy(), np.array(D), atol=1e-9, equal_nan=True)
    m = I.macd(s)
    dif, dea, osc = BCOND.macd(list(c), 12, 26, 9)
    for a, b in (("dif", dif), ("macd", dea), ("osc", osc)):
        assert np.allclose(m[a].to_numpy(), np.array(b), atol=1e-9)
    assert np.allclose(I.sma(s, 20).to_numpy(), np.array(BCOND.sma(list(c), 20)), atol=1e-9, equal_nan=True)


def test_unsupported_conditions_are_blocked():
    ok, why = BCOND.check({"t": "f", "f": "big", "op": ">=", "v": 10})
    assert not ok and "歷史" in why        # 集保大戶：只累積約 12 週
    assert not BCOND.check({"t": "f", "p": {}})[0]
    assert not BCOND.check({"t": "rsi", "tf": "H1", "op": ">=", "v": 50})[0]
    assert not BCOND.check({"t": "macd", "p": {"f": 26, "s": 12}})[0]


# ====================================================================== 前端入口（BtRun.runStrategy）整包結果 vs Python 摘要
JS_API = Path(__file__).parent / "fixtures" / "bt_parity" / "run_js_api.js"
API_CASES = [
    ("1年 週站上MA5", {"conds": [_c("ma_pos", "W", n=5)]}, {"years": 1}, {}),
    ("指定起訖 RSI＋停損停利", {"conds": [_c("rsi", op="<=", v=45, n=14)]}, {"start": "2024-03-01", "end": "2025-09-30"}, {"stop": 0.07, "take": 0.12}),
    ("1年 日 KD 金叉 6折 5檔", {"conds": [_c("kd_cross", n=9, m1=3, m2=3, k=3, kx=100)]}, {"years": 1}, {"feeDiscount": 0.6, "maxPos": 5}),
]
BLOCK_CASES = [
    ("含無歷史資料的條件（集保大戶）", {"conds": [_c("ma_pos", n=10), {"t": "f", "f": "big", "op": ">=", "v": 15}]}, {"years": 1}, {}),
    ("1小時週期", {"conds": [_c("rsi", "H1", op="<=", v=30, n=14)]}, {"years": 1}, {}),
    ("起始日早於資料暖機", {"conds": [_c("ma_pos", n=10)]}, {"start": "2023-02-01"}, {"dataFrom": "2024-01-02"}),
    ("沒有條件", {"conds": []}, {"years": 1}, {}),
]
PY_CFG = {"stop": "stop", "take": "take", "feeDiscount": "fee_discount", "maxPos": "max_pos"}


@pytest.fixture(scope="module")
def api(tmp_path_factory):
    shards, p = _tech_panel()
    b = p.close["1101"].ffill()
    bench = {"dates": list(p.dates), "c": [round(float(x), 4) for x in b.to_numpy()]}
    d = tmp_path_factory.mktemp("api")
    (d / "in.json").write_text(json.dumps({"shards": shards, "bench": bench, "cases": [
        {"spec": s, "period": per, "cfg": cfg} for _, s, per, cfg in API_CASES + BLOCK_CASES]}))
    subprocess.run(["node", str(JS_API), str(d / "in.json"), str(d / "out.json")], check=True, timeout=300)
    js = json.loads((d / "out.json").read_text())
    bs = pd.Series(bench["c"], index=bench["dates"])
    return p, js, bs


@pytest.mark.parametrize("i", range(len(API_CASES)), ids=[c[0] for c in API_CASES])
def test_api_summary_matches_python(api, i):
    p, js, bs = api
    _, spec, per, cfg = API_CASES[i]
    r = js[i]
    assert r["ok"], r.get("refused")
    start = r["period"]["start"]
    kw = {PY_CFG[k]: v for k, v in cfg.items()}
    m, _ = BCOND.evaluate(spec, p)
    exp = BT.run_backtest(p, m, BT.BTConfig(start=start, end=r["period"]["end"], **kw), bench=bs)
    s, e = r["summary"], exp.summary
    assert s["n_closed"] == e["n_closed"] and s["n_closed"] >= 5
    for k in ("win_rate", "avg_ret", "median_ret", "payoff", "profit_factor", "avg_hold", "cum_ret", "mdd", "annual",
              "bench_cum", "bench_mdd", "excess"):
        if e.get(k) is None:
            assert s.get(k) is None, k
        else:
            assert s[k] == pytest.approx(e[k], abs=1e-9, rel=1e-9), k
    assert [(w["code"], w["entry_date"], w["exit_date"]) for w in s["worst5"]] == \
           [(w["code"], w["entry_date"], w["exit_date"]) for w in e["worst5"]]
    assert len(r["trades"]) == len(exp.trades)
    assert len(r["series"]["equity"]) == len(r["series"]["drawdown"]) == len(r["series"]["bench_equity"])
    assert min(r["series"]["drawdown"]) == pytest.approx(s["mdd"], abs=1e-12)
    assert sum(1 for t in r["trades"] if t["in_portfolio"]) == s["n_portfolio"]
    assert all(r["byCode"][c]["idx"] for c in r["byCode"])


@pytest.mark.parametrize("i", range(len(BLOCK_CASES)), ids=[c[0] for c in BLOCK_CASES])
def test_api_refuses_with_reason(api, i):
    """不能回測的條件／資料不夠時：ok=false 並給使用者看得懂的原因，不回假數字。"""
    r = api[1][len(API_CASES) + i]
    assert r["ok"] is False and r["refused"]
    assert "summary" not in r and "trades" not in r


def test_write_shards_splits_halves_and_cleans_stale(tmp_path, monkeypatch):
    """單年壓縮後超過門檻就切上下半年；每天重切不會留下舊檔；半年合併後與整年逐格相同；manifest 記得 year＋half。"""
    raw = synth_panel(seed=5, days=520, start="2024-01-02")
    (tmp_path / "bt_px_2099.json").write_text("{}")          # 舊檔
    monkeypatch.setattr(BP, "SHARD_SPLIT_GZ", 10)
    info = BP.write_shards(raw, tmp_path)
    names = sorted(x["file"] for x in info)
    assert "bt_px_2024h1.json" in names and "bt_px_2024h2.json" in names and "bt_px_2024.json" not in names
    assert not (tmp_path / "bt_px_2099.json").exists()
    man = json.loads((tmp_path / "bt_manifest.json").read_text())
    assert {(x["year"], x["half"]) for x in man["shards"]} >= {(2024, 1), (2024, 2)}
    halves = [json.loads((tmp_path / n).read_text()) for n in ("bt_px_2024h1.json", "bt_px_2024h2.json")]
    full = [BP.shard_payload(raw, 2024)]
    a, b = BP.panel_from_shards(halves), BP.panel_from_shards(full)
    pd.testing.assert_frame_equal(a.close, b.close)
    pd.testing.assert_frame_equal(a.valid, b.valid)
    monkeypatch.setattr(BP, "SHARD_SPLIT_GZ", 10 ** 9)
    BP.write_shards(raw, tmp_path)
    assert (tmp_path / "bt_px_2024.json").exists() and not (tmp_path / "bt_px_2024h1.json").exists()
