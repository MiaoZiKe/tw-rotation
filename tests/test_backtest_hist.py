"""回測 F 批：基本面／籌碼面歷史面板（pipeline/compute/bt_hist.py ↔ site/bt/bt_hist.js）的測試。

重點（規格 §3.4、批 4）：
  1. 可用日邊界：月營收次月 10 日當天可用、前一天不可用；季報 5/15、8/14、11/14、隔年 3/31 當天可用、前一天不可用；
     實際公告日比法定期限晚就取較晚者、比較早不提早。
  2. 逐日欄位的定義（連買天數、融資 5 日變化、券資比、月營收連續年增／創高、近四季合計、ROE…）用手算數字驗。
  3. 無前視：砍掉最後一段日期重算，砍點之前的條件必須一樣；把「可用日在砍點之後」的資料全部亂改，砍點之前的條件也必須一樣。
  4. Python 與 node（網頁端）對每一種新條件逐格對帳條件矩陣、逐筆對帳交易；反灰條件的原因逐字相同。
  5. G 批：自算估值（pe／pb／dy／dv）與除權息已公告（exd）的手算、可用日邊界、EPS ≤ 0 不符合、用未還原收盤、無前視；
     前後兩段分開看（split）手算與 Python↔node 對帳。
需要 node 的測試在沒有 node 時跳過（Actions 與本機都有）。
"""
from __future__ import annotations

import dataclasses
import json
import shutil
import subprocess
from pathlib import Path

import numpy as np
import pandas as pd
import pytest

from pipeline.compute import backtest as BT
from pipeline.compute import bt_cond as BC
from pipeline.compute import bt_hist as BH
from pipeline.compute import bt_panel as BP
from test_backtest_parity import synth_panel

JS_HIST = Path(__file__).parent / "fixtures" / "bt_parity" / "run_js_hist.js"
needs_node = pytest.mark.skipif(shutil.which("node") is None, reason="沒有 node")


# ====================================================================== 合成資料湖
def legal_q(y, q):
    return BH.qtr_legal(y, q)


def synth_lake(dates, codes, seed=5):
    """法人、融資券、月營收、財報、資產負債表的合成資料（數字有規律：連買會出現、營收年增有高有低、一檔缺一季…）。"""
    rng = np.random.default_rng(seed)
    n = len(dates)
    inst, mg = [], []
    for ci, code in enumerate(codes):
        ex = rng.random(n) > 0.03

        def walk(prob):
            cur, out = 1, []
            for _ in range(n):
                if rng.random() < prob:
                    cur = -cur
                out.append(cur)
            return np.array(out)
        f = walk(0.35) * rng.integers(1, 2000, n) * 1000.0 + (rng.random(n) < 0.1) * 500.0
        t = walk(0.5) * rng.integers(0, 300, n) * 1000.0
        d = f + t + rng.integers(-100, 100, n) * 1000.0
        mb = (rng.integers(20, 90, n) if code == "5009" else np.maximum(0, 2000 + np.cumsum(rng.normal(0, 60, n)))).astype(float).round()
        sb = rng.integers(0, 300, n).astype(float)
        for i in range(n):
            if ex[i]:
                inst.append((dates[i], code, f[i], t[i], d[i]))
                mg.append((dates[i], code, mb[i], sb[i]))
    inst = pd.DataFrame(inst, columns=["date", "code", "foreign_total", "trust", "inst_total"])
    mg = pd.DataFrame(mg, columns=["date", "code", "margin_balance", "short_balance"])
    rev, fin, bal = [], [], []
    for code in codes:
        base = rng.uniform(1e8, 1e9)
        for y in range(2021, 2027):
            for m in range(1, 13):
                if (y, m) > (2026, 5) or (code == "1102" and (y, m) == (2025, 3)):
                    continue
                ym = f"{y}-{m:02d}"
                rev.append((ym, code, base * 1.2 ** (y - 2021 + (m - 1) / 12) * rng.uniform(0.85, 1.15), BH.rev_legal(ym), np.nan))
        fb = rng.uniform(5e8, 3e9)
        for y in range(2021, 2027):
            for q in range(1, 5):
                if (y, q) > (2026, 1) or (code == "1103" and (y, q) == (2025, 1)):
                    continue
                r = fb * rng.uniform(0.8, 1.3)
                eps = float(rng.normal(1.0, 1.2)) if code != "2330" else 3.0
                fin.append((y, q, code, legal_q(y, q), r, r * rng.uniform(0.15, 0.45), eps * 1e8, round(eps, 2)))
                ta = 1e10 * rng.uniform(0.5, 2)
                bal.append((y, q, code, legal_q(y, q), ta, ta * rng.uniform(0.3, 0.9), float(rng.uniform(5, 60))))
    rev = pd.DataFrame(rev, columns=["ym", "code", "revenue", "announce_date", "revenue_last_year"])
    fin = pd.DataFrame(fin, columns=["year", "quarter", "code", "announce_date", "revenue", "gross_profit", "net_income", "eps"])
    bal = pd.DataFrame(bal, columns=["year", "quarter", "code", "announce_date", "total_assets", "equity_parent", "bps"])
    # 股利公告：每年 5/30 公告、7/15 除息（現金）；1103 在 2024 沒配（打斷連續年數）、2330 年年配兩次；5009 沒有任何股利；另有一筆公告日缺值與一筆股票股利
    dv = []
    for code in codes:
        if code == "5009":
            continue
        for y in range(2021, 2027):
            if code == "1103" and y == 2024:
                continue
            dv.append((code, f"{y - 1912}年", "cash", float(rng.uniform(0.5, 3)), f"{y}-05-30", f"{y}-07-15"))
            if code == "2330":
                dv.append((code, f"{y - 1912}年下半年", "cash", float(rng.uniform(0.5, 1.5)), f"{y}-10-20", f"{y}-12-10"))
    dv.append(("1101", "113年", "stock", 0.5, "2024-05-30", "2024-07-15"))
    dv.append(("1102", "113年上半年", "cash", 1.0, None, "2024-03-12"))
    dv = pd.DataFrame(dv, columns=["code", "period", "kind", "amount", "announce_date", "ex_date"])
    return {"inst": inst, "margin": mg, "rev": rev, "fin": fin, "bal": bal, "div": dv}


def load_parts(d: Path):
    man = json.loads((d / "bt_manifest.json").read_text())
    hist = man["hist"]
    parts = {}
    for ds, v in hist.items():
        files = [json.loads((d / s["file"]).read_text()) for s in v["shards"]]
        parts[ds] = files if ds in ("inst", "margin", "val") else files[0]
    return parts, {ds: v["from"] for ds, v in hist.items()}, man


def _c(f, op=">=", v=1):
    return {"t": "f", "f": f, "op": op, "v": v}


def _tc(t, tf="D", op=None, v=None, **p):
    d = {"t": t, "p": p, "tf": tf}
    if op:
        d["op"], d["v"] = op, v
    return d


@pytest.fixture(scope="module")
def world(tmp_path_factory):
    days = 900
    raw = synth_panel(seed=21, days=days, start="2023-01-02")
    years = sorted({int(str(d)[:4]) for d in raw.dates})
    shards = [BP.shard_payload(raw, y) for y in years]
    p = BP.panel_from_shards(shards)
    dates = [str(d) for d in raw.dates]
    codes = [c for c in raw.codes if c != "0050"]
    lake = synth_lake(dates, codes)
    lake["raw_close"] = raw.close * 1.0        # 未還原收盤（合成資料的價格就是真實股價）
    d = tmp_path_factory.mktemp("hist")
    BP.write_shards(raw, d)
    BH.write_hist(raw, d, froms={"inst": "2012-01-02", "margin": "2021-01-04"}, **lake)
    parts, froms, man = load_parts(d)
    return {"raw": raw, "p": p, "shards": shards, "lake": lake, "dir": d, "parts": parts, "froms": froms, "man": man,
            "h": BH.Hist(p.dates, parts, froms)}


# ====================================================================== 1. 可用日邊界
def test_legal_dates():
    assert BH.rev_legal("2025-09") == "2025-10-10"
    assert BH.rev_legal("2025-12") == "2026-01-10"          # 年底跨年
    assert [BH.qtr_legal(2025, q) for q in (1, 2, 3, 4)] == ["2025-05-15", "2025-08-14", "2025-11-14", "2026-03-31"]


def test_avail_date_takes_later_of_legal_and_announce():
    assert BH.avail_date("2025-11-14", "2025-11-20") == "2025-11-20"     # 公告日較晚 → 用公告日
    assert BH.avail_date("2025-11-14", "2025-11-03") == "2025-11-14"     # 公告日較早也不提早
    assert BH.avail_date("2025-11-14", None) == "2025-11-14"
    assert BH.avail_date("2025-11-14", float("nan")) == "2025-11-14"
    assert BH.avail_date("2025-11-14", "亂碼") == "2025-11-14"


def _one(code="9999", **kw):
    return pd.DataFrame([dict(code=code, **kw)])


def _tiny_hist(world, rev=None, fin=None, bal=None):
    p = world["p"]
    first = str(p.dates[0])
    parts = {}
    if rev is not None:
        parts["rev"] = BH.rev_payload(rev, first)[0]
    if fin is not None:
        parts["fin"] = BH.fin_payload(fin, bal, first)[0]
    return BH.Hist(p.dates, parts, {})


def _ix(h, d):
    return h.idx[d]


def test_revenue_boundary_tenth_of_next_month(world):
    """9 月營收（年增 100%）：10-09 還看不到、10-10 當天就能用；之前是 8 月的年增 5%。"""
    rows = []
    for y in (2024, 2025):
        for m in range(1, 13):
            if (y, m) > (2025, 9):
                break
            base = 100.0 * (1.05 if y == 2025 else 1.0)
            rows.append(dict(ym=f"{y}-{m:02d}", code="9999", revenue=(200.0 if (y, m) == (2025, 9) else base),
                             announce_date=BH.rev_legal(f"{y}-{m:02d}")))
    h = _tiny_hist(world, rev=pd.DataFrame(rows))
    v = BH.f_values(h, "ry", "9999")
    assert "2025-10-09" in h.idx and "2025-10-10" in h.idx
    assert v[_ix(h, "2025-10-09")] == pytest.approx(5.0)       # 還是 8 月的
    assert v[_ix(h, "2025-10-10")] == pytest.approx(100.0)     # 次月 10 日當天可用
    assert v[_ix(h, "2025-10-13")] == pytest.approx(100.0)


def test_revenue_weekend_legal_day_takes_effect_next_trading_day(world):
    """可用日落在週末就順延到下一個交易日：2025-11 營收法定 2025-12-10（週三），2026-02 營收法定 2026-03-10；
    用 2025-04 營收（法定 2025-05-10＝週六）驗：05-09（週五）看不到、05-12（週一）看得到。"""
    rows = [dict(ym=f"2024-{m:02d}", code="9999", revenue=100.0, announce_date=BH.rev_legal(f"2024-{m:02d}")) for m in range(1, 13)]
    rows += [dict(ym=f"2025-{m:02d}", code="9999", revenue=(300.0 if m == 4 else 100.0), announce_date=BH.rev_legal(f"2025-{m:02d}")) for m in range(1, 7)]
    h = _tiny_hist(world, rev=pd.DataFrame(rows))
    v = BH.f_values(h, "ry", "9999")
    assert pd.Timestamp("2025-05-10").weekday() == 5
    assert v[_ix(h, "2025-05-09")] == pytest.approx(0.0)
    assert v[_ix(h, "2025-05-12")] == pytest.approx(200.0)


def test_revenue_announce_date_later_than_legal_wins(world):
    rows = [dict(ym=f"2024-{m:02d}", code="9999", revenue=100.0, announce_date=BH.rev_legal(f"2024-{m:02d}")) for m in range(1, 13)]
    rows += [dict(ym=f"2025-{m:02d}", code="9999", revenue=100.0, announce_date=BH.rev_legal(f"2025-{m:02d}")) for m in range(1, 9)]
    rows.append(dict(ym="2025-09", code="9999", revenue=400.0, announce_date="2025-10-16"))   # 遲交：10-16 才公告
    h = _tiny_hist(world, rev=pd.DataFrame(rows))
    v = BH.f_values(h, "ry", "9999")
    assert v[_ix(h, "2025-10-15")] == pytest.approx(0.0)
    assert v[_ix(h, "2025-10-16")] == pytest.approx(300.0)


def _fin_frame(code, gms, announce=None, y0=2024):
    """連續幾季（從 y0 Q1 起）每季營收 100、毛利率 gms[i]%、EPS 1、淨利 1e8。"""
    fin, bal = [], []
    for i, gm in enumerate(gms):
        y, q = y0 + i // 4, i % 4 + 1
        an = (announce or {}).get((y, q), legal_q(y, q))
        fin.append(dict(year=y, quarter=q, code=code, announce_date=an, revenue=100.0, gross_profit=gm, net_income=1e8, eps=1.0))
        bal.append(dict(year=y, quarter=q, code=code, announce_date=an, total_assets=1000.0, equity_parent=400.0))
    return pd.DataFrame(fin), pd.DataFrame(bal)


@pytest.mark.parametrize("y,q,day_before,day_on", [
    (2025, 1, "2025-05-14", "2025-05-15"), (2025, 2, "2025-08-13", "2025-08-14"),
    (2025, 3, "2025-11-13", "2025-11-14"), (2025, 4, "2026-03-30", "2026-03-31")])
def test_quarter_boundary(world, y, q, day_before, day_on):
    """每一季：法定期限當天可用、前一天不可用。新一季毛利率 40%、前一季 10%。"""
    n = (y - 2024) * 4 + q
    gms = [10.0] * (n - 1) + [40.0]
    fin, bal = _fin_frame("9999", gms)
    h = _tiny_hist(world, fin=fin, bal=bal)
    v = BH.f_values(h, "gm", "9999")
    assert v[_ix(h, day_before)] == pytest.approx(10.0), f"{day_before} 不該看得到 {y}Q{q}"
    assert v[_ix(h, day_on)] == pytest.approx(40.0), f"{day_on} 當天就該看得到 {y}Q{q}"


def test_quarter_late_announce_and_early_announce(world):
    gms = [10.0] * 7 + [40.0]
    fin, bal = _fin_frame("9999", gms, announce={(2025, 4): "2026-04-08"})     # 年報遲到 4/8 才公告
    h = _tiny_hist(world, fin=fin, bal=bal)
    v = BH.f_values(h, "gm", "9999")
    assert v[_ix(h, "2026-03-31")] == pytest.approx(10.0) and v[_ix(h, "2026-04-07")] == pytest.approx(10.0)
    assert v[_ix(h, "2026-04-08")] == pytest.approx(40.0)
    fin2, bal2 = _fin_frame("9999", [10.0] * 5 + [40.0], announce={(2025, 2): "2025-07-01"})   # Q2 提早 7/1 公告：仍照 8/14
    h2 = _tiny_hist(world, fin=fin2, bal=bal2)
    v2 = BH.f_values(h2, "gm", "9999")
    assert v2[_ix(h2, "2025-08-13")] == pytest.approx(10.0) and v2[_ix(h2, "2025-08-14")] == pytest.approx(40.0)


# ====================================================================== 2. 欄位定義（手算）
def test_revenue_fields_hand_computed(world):
    """2024-01 起 15 個月：營收 100 每月；2025-01 起 120（年增 20%）…；驗年增、連續年增月數、創高、月增、2 月合併。"""
    rev = {}
    for m in range(1, 13):
        rev[(2024, m)] = 100.0
    rev.update({(2025, 1): 120.0, (2025, 2): 90.0, (2025, 3): 130.0, (2025, 4): 100.0})
    rows = [dict(ym=f"{y}-{m:02d}", code="9999", revenue=v, announce_date=BH.rev_legal(f"{y}-{m:02d}")) for (y, m), v in rev.items()]
    got = {r["p"]: r for r in BH.rev_rows(pd.DataFrame(rows))["9999"]}
    mi = lambda y, m: y * 12 + m  # noqa: E731
    r1, r2, r3, r4 = (got[mi(2025, k)] for k in (1, 2, 3, 4))
    assert r1["ry"] == pytest.approx(20.0) and r1["rs"] == 1 and r1["rec"] == 1 and r1["rm"] == pytest.approx(20.0)
    # 2 月：單月年增 −10%，但 1+2 月合併 (120+90)/(100+100) = +5% → 取合併值；單月是負的所以連續年增月數歸 0
    assert r2["ry"] == pytest.approx(5.0) and r2["rs"] == 0 and r2["rec"] == 0 and r2["rm"] == pytest.approx(-25.0)
    assert r3["ry"] == pytest.approx(30.0) and r3["rs"] == 1 and r3["rec"] == 1
    assert r4["ry"] == pytest.approx(0.0) and r4["rs"] == 0 and r4["rec"] == 0       # 年增 0 不算成長
    assert r1["a"] == "2025-02-10" and r4["a"] == "2025-05-10"
    assert mi(2024, 1) not in got        # 第一筆不給（同 revenue_momentum：少於兩筆不給）


def test_revenue_streak_breaks_on_missing_month():
    rows = [dict(ym=f"{y}-{m:02d}", code="9999", revenue=100.0 * (1.1 if y == 2025 else 1.0), announce_date=None)
            for y in (2024, 2025) for m in range(1, 13) if not (y, m) == (2025, 5)]
    got = {r["p"]: r for r in BH.rev_rows(pd.DataFrame(rows))["9999"]}
    assert got[2025 * 12 + 4]["rs"] == 4
    assert got[2025 * 12 + 6]["rs"] == 1                  # 缺 5 月：6 月不接上 4 月，從 1 重新數
    assert got[2025 * 12 + 7]["rs"] == 2


def test_fin_fields_hand_computed():
    """EPS 1、淨利 1e8 每季；近四季要四季連續。最後一季毛利率 = 毛利 ÷ 營收。ROE = 近四季淨利 ÷ 同季母公司權益。"""
    fin, bal = _fin_frame("9999", [10.0, 20.0, 30.0, 40.0, 25.0])
    rows = BH.fin_rows(fin, bal)["9999"]
    inc = {r["p"]: r for r in rows["inc"]}
    q = lambda y, k: y * 4 + k  # noqa: E731
    assert inc[q(2024, 1)]["gm"] == pytest.approx(10.0)
    assert np.isnan(inc[q(2024, 3)]["ep"])                 # 不到四季
    assert inc[q(2024, 4)]["ep"] == 1 and inc[q(2025, 1)]["gm"] == pytest.approx(25.0)
    roe = {r["a"]: r["roe"] for r in rows["roe"]}                    # ROE 以可用日為鍵（事件序列，p 只是序號）
    assert np.isnan(roe[legal_q(2024, 3)]) and roe[legal_q(2024, 4)] == pytest.approx(4e8 / 400.0 * 100)
    debt = {r["p"]: r for r in rows["bal"]}
    assert debt[q(2024, 1)]["debt"] == pytest.approx(60.0)       # (1 − 400/1000) × 100


def test_fin_missing_quarter_breaks_ttm_and_loss_is_zero():
    fin, bal = _fin_frame("9999", [10.0] * 8)
    fin = fin[~((fin["year"] == 2024) & (fin["quarter"] == 4))].reset_index(drop=True)          # 缺 2024Q4
    fin.loc[fin["year"] == 2025, "eps"] = -1.0
    inc = {r["p"]: r for r in BH.fin_rows(fin, bal)["9999"]["inc"]}
    q = lambda y, k: y * 4 + k  # noqa: E731
    assert np.isnan(inc[q(2025, 1)]["ep"]) and np.isnan(inc[q(2025, 3)]["ep"])   # 四季裡有缺口
    assert inc[q(2025, 4)]["ep"] == 0                                              # 2025Q1~Q4 EPS 各 −1：近四季虧損 → 0（不是缺值）


def test_debt_ratio_range_and_nonpositive_equity():
    fin, bal = _fin_frame("9999", [10.0] * 4)
    bal.loc[0, "equity_parent"] = 1500.0        # 權益 > 總資產：資料異常，不給
    bal.loc[1, "total_assets"] = 0.0
    debt = {r["p"]: r["debt"] for r in BH.fin_rows(fin, bal)["9999"]["bal"]}
    assert np.isnan(debt[2024 * 4 + 1]) and np.isnan(debt[2024 * 4 + 2]) and debt[2024 * 4 + 3] == pytest.approx(60.0)
    roe_rows = BH.fin_rows(fin.assign(), bal.assign(equity_parent=-5.0))["9999"]["roe"]
    assert roe_rows and all(np.isnan(r["roe"]) for r in roe_rows)       # 權益 ≤ 0 不給 ROE（NaN，不沿用舊值）


def _daily_hist(world, inst=None, margin=None):
    p = world["p"]
    parts = {}
    dts = [str(d) for d in p.dates]
    if inst is not None:
        parts["inst"] = [BH.daily_payload("inst", inst, world["raw"], int(y)) for y in sorted({d[:4] for d in dts})]
    if margin is not None:
        parts["margin"] = [BH.daily_payload("margin", margin, world["raw"], int(y)) for y in sorted({d[:4] for d in dts})]
    for k in parts:
        parts[k] = [x for x in parts[k] if x]
    return BH.Hist(p.dates, parts, {})


def test_institutional_streaks_hand_computed(world):
    """9 天資料（從 2023-03-01 起）：外資 + + 缺列(停牌) + − + + +、投信 + − + + + − …；缺列不中斷也不計入、缺列那天自己是 NaN。"""
    p = world["p"]
    i0 = list(p.dates).index("2023-03-01")
    ds = [str(d) for d in p.dates[i0:i0 + 8]]
    fv = [5000, 3000, None, -1000, 2000, 4000, 100, -200]      # 外資（股）
    tv = [1000, -1000, None, 2000, 3000, 1000, 500, 0]
    dv = [6000, 1000, None, 500, 5000, 5000, -50, 300]
    rows = [dict(date=d, code="1101", foreign_total=f, trust=t, inst_total=x) for d, f, t, x in zip(ds, fv, tv, dv) if f is not None]
    h = _daily_hist(world, inst=pd.DataFrame(rows))
    sl = slice(i0, i0 + 8)
    nan = np.nan
    assert np.allclose(BH.f_values(h, "fd", "1101")[sl], [1, 2, nan, 0, 1, 2, 3, 0], equal_nan=True)
    assert np.allclose(BH.f_values(h, "td", "1101")[sl], [1, 0, nan, 1, 2, 3, 4, 0], equal_nan=True)
    assert np.allclose(BH.f_values(h, "bd", "1101")[sl], [1, 2, nan, 3, 4, 5, 0, 1], equal_nan=True)
    assert np.allclose(BH.f_values(h, "ftd", "1101")[sl], [1, 0, nan, 0, 1, 2, 3, 0], equal_nan=True)
    assert np.isnan(BH.f_values(h, "bd", "1101")[i0 - 1])        # 沒有資料列
    assert np.isnan(BH.f_values(h, "bd", "2330")).all()          # 整檔沒有法人資料 → 算不出來，不是 0


def test_tiny_net_buy_keeps_sign(world):
    """500 股（0.5 張）的買超不能被四捨五入成 0：連買天數要算進去。"""
    p = world["p"]
    i0 = list(p.dates).index("2023-03-01")
    ds = [str(d) for d in p.dates[i0:i0 + 3]]
    rows = [dict(date=d, code="1101", foreign_total=500.0, trust=0.0, inst_total=500.0) for d in ds]
    h = _daily_hist(world, inst=pd.DataFrame(rows))
    assert list(BH.f_values(h, "bd", "1101")[i0:i0 + 3]) == [1, 2, 3]
    assert list(BH.f_values(h, "td", "1101")[i0:i0 + 3]) == [0, 0, 0]       # 投信 0 不算買超


def test_margin_fields_hand_computed(world):
    p = world["p"]
    i0 = list(p.dates).index("2023-03-01")
    ds = [str(d) for d in p.dates[i0:i0 + 8]]
    mb = [1000, 1010, 1020, 1030, 1040, 1100, 1200, 90]
    sb = [100, 100, 100, 100, 100, 100, 150, 30]
    rows = [dict(date=d, code="1101", margin_balance=a, short_balance=b) for d, a, b in zip(ds, mb, sb)]
    rows += [dict(date=d, code="1102", margin_balance=a, short_balance=b) for d, a, b in zip(ds, [50, 60, 70, 80, 90, 95, 99, 0], sb)]
    h = _daily_hist(world, margin=pd.DataFrame(rows))
    mg = BH.f_values(h, "mg5", "1101")
    assert np.isnan(mg[i0 + 4])                                     # 不滿 5 日
    assert mg[i0 + 5] == pytest.approx((1100 / 1000 - 1) * 100)
    assert mg[i0 + 6] == pytest.approx((1200 / 1010 - 1) * 100)
    assert np.isnan(BH.f_values(h, "mg5", "1102")[i0 + 6])         # 5 日前餘額 < 100 張不算
    ssr = BH.f_values(h, "ssr", "1101")
    assert ssr[i0 + 6] == pytest.approx(150 / 1200 * 100) and np.isnan(BH.f_values(h, "ssr", "1102")[i0 + 7])   # 融資餘額 0 → 不給
    assert BH.f_values(h, "sbal", "1101")[i0 + 7] == 30


# ====================================================================== 3. 檔案與分片
def test_write_hist_manifest_and_shards(world):
    man, d = world["man"], world["dir"]
    assert man["shards"] and set(man["hist"]) == {"inst", "margin", "rev", "fin", "val"}
    assert man["hist"]["margin"]["from"] == "2021-01-04" and man["hist"]["inst"]["from"] == "2012-01-02"
    for ds, v in man["hist"].items():
        for s in v["shards"]:
            assert (d / s["file"]).exists() and s["gz_kb"] > 0 and s["raw_kb"] >= s["gz_kb"] // 2
    assert {s["file"] for s in man["hist"]["rev"]["shards"]} == {"bt_rev.json"}


def test_write_hist_splits_halves_and_cleans_stale(world, tmp_path, monkeypatch):
    raw, lake = world["raw"], world["lake"]
    (tmp_path / "bt_inst_2099.json").write_text("{}")
    BP.write_shards(raw, tmp_path)
    monkeypatch.setattr(BP, "SHARD_SPLIT_GZ", 10)
    BH.write_hist(raw, tmp_path, **lake)
    man = json.loads((tmp_path / "bt_manifest.json").read_text())
    names = {s["file"] for s in man["hist"]["inst"]["shards"]}
    assert "bt_inst_2024h1.json" in names and "bt_inst_2024h2.json" in names and "bt_inst_2024.json" not in names
    assert not (tmp_path / "bt_inst_2099.json").exists()
    parts, froms, _ = load_parts(tmp_path)
    h_split = BH.Hist(world["p"].dates, parts, froms)
    h_full = world["h"]
    for code in ("1101", "2330", "5009"):
        for f in ("bd", "td", "fd", "ftd"):
            assert np.array_equal(BH.f_values(h_split, f, code), BH.f_values(h_full, f, code), equal_nan=True), (code, f)
        assert np.array_equal(BH.f_values(h_split, "mg5", code), BH.f_values(h_full, "mg5", code), equal_nan=True)
    monkeypatch.setattr(BP, "SHARD_SPLIT_GZ", 10 ** 9)
    BH.write_hist(raw, tmp_path, **lake)
    assert (tmp_path / "bt_inst_2024.json").exists() and not (tmp_path / "bt_inst_2024h1.json").exists()


def test_payload_values_are_exact_json_roundtrip(world):
    """分片裡的數字是 Python 與 JS 都吃同一批：JSON 來回後 Hist 讀到的值與合成資料湖逐筆相同（法人張數 ＝ 股數 ÷ 1000，保留小數）。"""
    inst = world["lake"]["inst"]
    row = inst[(inst["code"] == "1101")].iloc[100]
    d = world["h"].idx[row["date"]]
    assert world["h"].daily("inst", "1101", "f")[d] == pytest.approx(row["foreign_total"] / 1000)
    assert world["h"].daily("inst", "1101", "d")[d] == pytest.approx(row["inst_total"] / 1000)


# ====================================================================== 4. 反灰與拒絕
GRAY_FIELDS = ["big", "bw", "bigw", "b400", "b400w", "n7", "nr", "bb", "conf", "confd", "thh", "thu", "npun", "ntc", "pepct"]
VAL_FIELDS = ["pe", "pb", "dy", "dv", "exd"]
ALL_NEW = ["bd", "td", "fd", "ftd", "mg5", "ssr", "sbal", "r5", "ry", "rs", "rec", "rm", "gm", "eps_pos", "debt", "roe"] + VAL_FIELDS


@pytest.mark.parametrize("f", GRAY_FIELDS)
def test_gray_fields_blocked_with_reason(f):
    ok, why = BC.check(_c(f))
    assert not ok and why


def test_gray_reasons_say_when_data_starts():
    assert "2026-09" in BC.check(_c("big"))[1] and "12 週" in BC.check(_c("b400w"))[1]
    assert "2026-09" in BC.check(_c("n7"))[1] and "2026-10" in BC.check(_c("ntc"))[1]
    assert "本益比" in BC.check(_c("pepct"))[1]


@pytest.mark.parametrize("f", ALL_NEW)
def test_new_fields_pass_check(f):
    assert BC.check(_c(f)) == (True, "")


def test_check_rejects_bad_threshold_and_unknown():
    assert not BC.check({"t": "f", "f": "roe", "op": ">=", "v": None})[0]
    assert not BC.check({"t": "f", "f": "roe", "op": ">=", "v": "abc"})[0]
    assert not BC.check({"t": "f", "f": "roe", "op": "=>", "v": 1})[0]
    assert "不支援" in BC.check({"t": "f", "f": "不存在", "op": ">=", "v": 1})[1]
    assert "不支援" in BC.check({"t": "f", "p": {}})[1]


def test_evaluate_refuses_without_hist_and_with_gray(world):
    p = world["p"]
    with pytest.raises(ValueError, match="歷史面板"):
        BC.evaluate({"conds": [_c("roe", ">=", 10)]}, p)
    with pytest.raises(ValueError, match="歷史"):
        BC.evaluate({"conds": [_c("big", ">=", 10)]}, p, world["h"])
    h_nofin = BH.Hist(p.dates, {k: v for k, v in world["parts"].items() if k != "fin"}, {})
    with pytest.raises(ValueError, match="財報"):
        BC.evaluate({"conds": [_c("roe", ">=", 10)]}, p, h_nofin)


def test_coverage_refusal_when_period_starts_before_data(world):
    h = world["h"]
    assert BH.coverage_refusal(h, {"margin"}, "2020-06-01") == "融資融券資料自 2021-01-04 起才有，晚於回測起始日 2020-06-01，不能回測"
    assert BH.coverage_refusal(h, {"margin"}, "2021-01-04") is None
    assert BH.coverage_refusal(h, {"inst", "rev"}, "2023-01-02") is None


# ====================================================================== 5. Python 與 node 對帳
CASES = [
    ("bd 連買>=3", [_c("bd", ">=", 3)]),
    ("td 投信連買>=2", [_c("td", ">=", 2)]),
    ("fd 外資連買>=3", [_c("fd", ">=", 3)]),
    ("ftd 同買>=2", [_c("ftd", ">=", 2)]),
    ("mg5 融資減>=-3%（<=）", [_c("mg5", "<=", -3)]),
    ("mg5 融資增>=5%", [_c("mg5", ">=", 5)]),
    ("ssr 券資比>=10", [_c("ssr", ">=", 10)]),
    ("sbal 融券>=150", [_c("sbal", ">=", 150)]),
    ("r5 5日漲>=3", [_c("r5", ">=", 3)]),
    ("ry 營收年增>=20", [_c("ry", ">=", 20)]),
    ("rs 連續年增>=3", [_c("rs", ">=", 3)]),
    ("rec 營收創高", [_c("rec", ">=", 1)]),
    ("rm 月增>=10", [_c("rm", ">=", 10)]),
    ("gm 毛利率>=30", [_c("gm", ">=", 30)]),
    ("eps_pos 近四季獲利", [_c("eps_pos", ">=", 1)]),
    ("debt 負債比<=50", [_c("debt", "<=", 50)]),
    ("roe>=8", [_c("roe", ">=", 8)]),
    ("組合 營收年增＋外資連買", [_c("ry", ">=", 10), _c("fd", ">=", 2)]),
    ("組合 技術週MA5＋毛利率＋融資降", [_tc("ma_pos", "W", n=5), _c("gm", ">=", 25), _c("mg5", "<=", 0)]),
    ("組合 獲利＋roe＋日RSI", [_c("eps_pos", ">=", 1), _c("roe", ">=", 5), _tc("rsi", op=">", v=45, n=14)]),
    ("pe 本益比<=20", [_c("pe", "<=", 20)]),
    ("pb 淨值比<=6", [_c("pb", "<=", 6)]),
    ("dy 殖利率>=3", [_c("dy", ">=", 3)]),
    ("dv 連續配息>=2年", [_c("dv", ">=", 2)]),
    ("exd 除權息<=30天", [_c("exd", "<=", 30)]),
    ("組合 低本益比＋殖利率＋外資連買", [_c("pe", "<=", 25), _c("dy", ">=", 2), _c("fd", ">=", 1)]),
    ("組合 營收年增＋淨值比＋技術面", [_c("ry", ">=", 5), _c("pb", "<=", 10), _tc("ma_pos", n=10)]),
]
CHECKS = [_c(f, ">=", 1) for f in GRAY_FIELDS + ALL_NEW] + [
    {"t": "f", "f": "roe", "op": ">=", "v": None}, {"t": "f", "f": "roe", "op": "=>", "v": 1}, {"t": "f", "f": "不存在", "op": ">=", "v": 1},
    {"t": "f", "p": {}}, {"t": "zzz", "p": {}}]
NEEDS = [[_c("bd")], [_c("r5")], [_c("ry"), _c("gm"), _c("fd")], [_tc("rsi", op=">", v=1, n=14), _c("mg5"), _c("ssr")], []]
VALS = [(f, c) for f in ("bd", "td", "fd", "ftd", "mg5", "ssr", "sbal", "ry", "rs", "rec", "rm", "gm", "eps_pos", "debt", "roe", "pe", "pb", "dy", "dv", "exd")
        for c in ("1101", "1102", "1103", "2330", "5009")]


@pytest.fixture(scope="module")
def parity(world, tmp_path_factory):
    if shutil.which("node") is None:
        pytest.skip("沒有 node")
    p, h = world["p"], world["h"]
    start = p.dates[0]
    d = tmp_path_factory.mktemp("hist_parity")
    apis = [
        {"spec": {"conds": [_c("ry", ">=", 15), _c("fd", ">=", 2)]}, "period": {"start": "2023-03-01", "end": "2025-06-30"}, "cfg": {"dataFrom": "2023-01-02"}},
        {"spec": {"conds": [_c("mg5", "<=", 0)]}, "period": {"start": "2020-06-01"}, "cfg": {}},               # 起始日早於融資資料起點
        {"spec": {"conds": [_c("roe", ">=", 5)]}, "period": {"start": "2023-03-01"}, "cfg": {}, "noHist": True},   # 沒載歷史面板
        {"spec": {"conds": [_c("big", ">=", 5)]}, "period": {"start": "2023-03-01"}, "cfg": {}},                # 反灰
        {"spec": {"conds": [_tc("ma_pos", n=10)]}, "period": {"start": "2023-03-01"}, "cfg": {}, "noHist": True},  # 純技術面不受影響
        {"spec": {"conds": [_c("ry", ">=", 15), _c("fd", ">=", 2)]}, "period": {"start": "2023-03-01"}, "cfg": {}},           # 前後兩段（長期間，年化可比）
        {"spec": {"conds": [_c("pe", "<=", 25), _c("dy", ">=", 1)]}, "period": {"start": "2023-03-01", "end": "2025-06-30"}, "cfg": {}},
        {"spec": {"conds": [_c("fd", ">=", 2)]}, "period": {"start": "2026-01-02"}, "cfg": {}},                                 # 短期間（不足 180 天，年化不比較）
    ]
    cover = [{"needs": ["margin"], "start": "2020-06-01"}, {"needs": ["inst", "margin"], "start": "2023-06-01"}, {"needs": ["inst", "rev"], "start": "2012-01-01"}]
    (d / "in.json").write_text(json.dumps({
        "shards": world["shards"], "hist": {"parts": world["parts"], "froms": world["froms"]},
        "cases": [{"name": n, "conds": cs, "cfg": {"start": start}} for n, cs in CASES],
        "checks": CHECKS, "needs": NEEDS, "cover": cover, "api": apis,
        "vals": [{"f": f, "code": c} for f, c in VALS]}))
    subprocess.run(["node", str(JS_HIST), str(d / "in.json"), str(d / "out.json")], check=True, timeout=600)
    js = json.loads((d / "out.json").read_text())
    py = []
    for n, cs in CASES:
        m, defined = BC.evaluate({"conds": cs}, p, h)
        py.append((m, defined, BT.run_backtest(p, m, BT.BTConfig(start=start))))
    return py, js, cover


@needs_node
def test_cases_not_vacuous(parity):
    py, _, _ = parity
    fired = [n for (n, _), (m, _, _) in zip(CASES, py) if m.to_numpy().any()]
    traded = sum(1 for _, _, r in py if len(r.trades) >= 3)
    assert len(fired) >= len(CASES) - 2, f"太多條件整段都不成立，對帳沒意義：{set(n for n, _ in CASES) - set(fired)}"
    assert traded >= len(CASES) // 2, f"有交易的案例太少：{traded}"
    for (n, _), (m, defined, _) in zip(CASES, py):
        assert all(x > 0 for x in defined), f"{n}：有條件完全算不出來 {defined}"


@needs_node
@pytest.mark.parametrize("i", range(len(CASES)), ids=[c[0] for c in CASES])
def test_condition_matrix_identical(parity, world, i):
    py, js, _ = parity
    m, defined, _ = py[i]
    j = js["cases"][i]
    assert j["name"] == CASES[i][0] and defined == j["defined"]
    for code in world["p"].codes:
        assert m[code].astype(int).tolist() == j["cond"][str(code)], f"{code} 條件序列不同"


@needs_node
@pytest.mark.parametrize("i", range(len(CASES)), ids=[c[0] for c in CASES])
def test_trades_and_equity_identical(parity, i):
    py, js, _ = parity
    r, j = py[i][2], js["cases"][i]
    t = r.trades.reset_index(drop=True)
    assert len(t) == len(j["trades"]), f"筆數不同 py={len(t)} js={len(j['trades'])}"
    for k, (a, b) in enumerate(zip(t.itertuples(), j["trades"])):
        assert (a.code, a.signal_idx, a.entry_idx, a.exit_idx, a.reason, a.status) == \
               (b["code"], b["signal_idx"], b["entry_idx"], b["exit_idx"], b["reason"], b["status"]), f"第 {k} 筆"
        for f in ("entry_px", "exit_px", "gross", "net", "mae", "mfe"):
            assert getattr(a, f) == pytest.approx(b[f], abs=1e-12, rel=1e-12), f"第 {k} 筆 {f}"
    if len(r.equity):
        assert np.max(np.abs(r.equity.to_numpy() - np.array(j["equity"]))) <= 1e-6


@needs_node
def test_raw_field_values_identical(parity, world):
    """每個欄位的逐日原始值（還沒比門檻）兩邊逐格相同：比條件矩陣更嚴，連「剛好差一點沒過門檻」的差異都會抓到。"""
    _, js, _ = parity
    h = world["h"]
    for (f, c), got in zip(VALS, js["vals"]):
        exp = [None if x != x else x for x in BH.f_values(h, f, c)]
        assert got == exp, f"{f} {c}"


@needs_node
def test_check_and_needs_reasons_identical(parity):
    _, js, _ = parity
    for c, got in zip(CHECKS, js["checks"]):
        ok, why = BC.check(c)
        assert got["ok"] == ok and got["reason"] == why, c
    for cs, got in zip(NEEDS, js["needs"]):
        assert sorted(BC.needs(cs)) == got


@needs_node
def test_coverage_and_api_refusals_identical(parity, world):
    _, js, cover = parity
    for c, got in zip(cover, js["cover"]):
        assert BH.coverage_refusal(world["h"], c["needs"], c["start"]) == got
    a = js["api"]
    assert a[0]["ok"] and a[0]["summary"]["n_closed"] >= 1
    assert a[1]["ok"] is False and a[1]["refused"] == "融資融券資料自 2021-01-04 起才有，晚於回測起始日 2020-06-01，不能回測"
    assert "summary" not in a[1] and "trades" not in a[1]
    assert a[2]["ok"] is False and "財報的歷史面板沒有載入" in a[2]["refused"]
    assert a[3]["ok"] is False and "12 週" in a[3]["refused"]
    assert a[4]["ok"] is True


# ====================================================================== 6. 無前視
ALL_COND_CASES = [c for c in CASES]


def _cut(p, T):
    return dataclasses.replace(p, **{f.name: getattr(p, f.name).iloc[:T] for f in dataclasses.fields(p)
                                     if isinstance(getattr(p, f.name), pd.DataFrame)})


@pytest.mark.parametrize("i", range(len(CASES)), ids=[c[0] for c in CASES])
def test_no_lookahead_truncate_tail(world, i):
    """砍掉最後 60 個交易日重算：砍點之前的條件（含最後一天）必須一模一樣。偷用了未來資料就會變。"""
    p, h = world["p"], world["h"]
    T = len(p.dates) - 60
    cut = _cut(p, T)
    h_cut = BH.Hist(cut.dates, world["parts"], world["froms"])
    m_cut, _ = BC.evaluate({"conds": CASES[i][1]}, cut, h_cut)
    m_full, _ = BC.evaluate({"conds": CASES[i][1]}, p, h)
    assert np.array_equal(m_cut.to_numpy(), m_full.to_numpy()[:T])


def test_no_lookahead_future_data_perturbed(world, tmp_path):
    """把「可用日在砍點之後」的資料全部亂改（法人、融資券、月營收、財報、資產負債表），重新產出歷史面板：砍點（含）之前的所有條件必須不變。
    這比「砍日期」更狠：它直接證明面板在 t 日沒有偷用可用日 > t 的列（含營收連續年增／創高、近四季合計這些預先推導出來的欄位）。"""
    p, lake = world["p"], world["lake"]
    dates = [str(d) for d in p.dates]
    X = dates[len(dates) // 2 + 37]
    rng = np.random.default_rng(99)
    L = {k: v.copy() for k, v in lake.items()}
    for k, cols in (("inst", ["foreign_total", "trust", "inst_total"]), ("margin", ["margin_balance", "short_balance"])):
        m = L[k]["date"] > X
        for c in cols:
            L[k].loc[m, c] = rng.integers(-5000, 5000, int(m.sum())) * 1000.0 if k == "inst" else rng.integers(0, 4000, int(m.sum())).astype(float)
    m = L["rev"]["announce_date"] > X
    L["rev"].loc[m, "revenue"] = rng.uniform(1e6, 1e10, int(m.sum()))
    for k in ("fin", "bal"):
        m = L[k]["announce_date"] > X
        for c in [c for c in ("revenue", "gross_profit", "net_income", "eps", "total_assets", "equity_parent", "bps") if c in L[k]]:
            L[k].loc[m, c] = rng.uniform(-1e9, 1e10, int(m.sum())) if c not in ("eps", "bps") else rng.normal(0, 3, int(m.sum()))
    m = L["div"]["announce_date"].fillna("0000") > X          # 股利公告：公告日在砍點後的整筆亂改；除息日在砍點後的金額也亂改
    L["div"].loc[m, "amount"] = rng.uniform(0.1, 9, int(m.sum()))
    L["div"].loc[m, "ex_date"] = [f"{X[:4]}-{(k % 12) + 1:02d}-{(k % 27) + 1:02d}" if f"{X[:4]}-{(k % 12) + 1:02d}" > X[:7] else "2030-01-02" for k in range(int(m.sum()))]
    m2 = L["div"]["ex_date"].fillna("0000") > X
    L["div"].loc[m2, "amount"] = rng.uniform(0.1, 9, int(m2.sum()))
    rcl = L["raw_close"].copy()
    rcl.loc[[d for d in rcl.index if d > X]] = rcl.loc[[d for d in rcl.index if d > X]] * rng.uniform(0.3, 3, (len([d for d in rcl.index if d > X]), rcl.shape[1]))
    L["raw_close"] = rcl
    BP.write_shards(world["raw"], tmp_path)
    BH.write_hist(world["raw"], tmp_path, froms=world["froms"], **L)
    parts2, froms2, _ = load_parts(tmp_path)
    h2 = BH.Hist(p.dates, parts2, froms2)
    T = dates.index(X)
    fields = ["bd", "td", "fd", "ftd", "mg5", "ssr", "sbal", "ry", "rs", "rec", "rm", "gm", "eps_pos", "debt", "roe"] + VAL_FIELDS
    changed_after = 0
    for f in fields:
        for code in ("1101", "1102", "1103", "2330", "3008"):
            a, b = BH.f_values(world["h"], f, code), BH.f_values(h2, f, code)
            assert np.array_equal(a[:T + 1], b[:T + 1], equal_nan=True), f"{f} {code} 在 {X} 之前被未來資料影響"
            changed_after += int(not np.array_equal(a[T + 1:], b[T + 1:], equal_nan=True))
    assert changed_after >= len(fields), "亂改後面的資料竟然沒有任何變化，測試沒有意義"


def test_conditions_only_see_rows_available_on_that_day(world):
    """逐日全檢：任何一天 t、任何 as-of 欄位，值必須等於「只拿可用日 ≤ t 的列」重新算出來的最新一期。"""
    h = world["h"]
    for code in ("1101", "2330", "1103"):
        s = h.ser["rev"][code]
        for d in (50, 300, 600, 850):
            dn = h.dn[d]
            rows = [(a, p, k) for k, (a, p) in enumerate(zip(s["a"], s["p"])) if a <= dn]
            exp = np.nan
            if rows:
                best = max(rows, key=lambda r: (r[1], r[2]))
                exp = np.nan if s["ry"][best[2]] is None else float(s["ry"][best[2]])
            got = BH.f_values(h, "ry", code)[d]
            assert (np.isnan(exp) and np.isnan(got)) or got == pytest.approx(exp), (code, d)


def test_roe_uses_latest_equity_not_same_quarter():
    """ROE 分母＝當時最新一季權益（同今日名單 fundamental.valuation），不是跟淨利同一季。
    情境：2024Q4 損益表晚到（公告日 2025-04-20），資產負債表 2024Q4 照法定 3/31 就有；
    4/1～4/19 近四季淨利還是 Q3 那組（可用日 11/14），分母卻已是 Q4 權益 800。"""
    fin, bal = _fin_frame("9999", [10.0] * 4, announce={(2024, 4): "2025-04-20"})
    bal.loc[bal["quarter"] == 4, "equity_parent"] = 800.0
    bal["announce_date"] = [legal_q(2024, k) for k in (1, 2, 3, 4)]
    rows = BH.fin_rows(fin, bal)["9999"]["roe"]
    roe = {r["a"]: r["roe"] for r in rows}
    assert roe["2024-11-14"] != roe["2024-11-14"]                                    # 只有 3 季損益 → NaN
    assert roe["2025-03-31"] != roe["2025-03-31"]                                    # Q4 損益還沒公告，近四季仍不全
    assert roe["2025-04-20"] == pytest.approx(4e8 / 800.0 * 100)                     # 損益到齊：分母是最新（Q4）權益


# ====================================================================== 7. G 批：自算估值與除權息（手算、可用日邊界）
def _val_hist(world, px=100.0, fin=None, bal=None, div=None, raw_close=None):
    """用世界面板的日期軸、1101 一檔：未還原收盤固定 px（可另給 raw_close），回傳（寬表, Hist）。"""
    p = world["p"]
    rc = raw_close if raw_close is not None else (p.close * 0 + px)
    fr = BH.fin_rows(fin, bal) if fin is not None else {}
    wide = BH.val_wide(p, rc, fr, div if div is not None else pd.DataFrame(columns=["code", "kind", "amount", "announce_date", "ex_date"]))
    parts = {"val": [x for x in (BH.daily_payload("val", wide, world["raw"], int(y)) for y in sorted({str(d)[:4] for d in p.dates})) if x]}
    return wide, BH.Hist(p.dates, parts, {})


def _ev(kind, amount, ann, ex, code="1101"):
    return dict(code=code, period="x", kind=kind, amount=amount, announce_date=ann, ex_date=ex)


def _eps_frames(eps_list, code="1101", y0=2024, bps=None):
    fin, bal = _fin_frame(code, [10.0] * len(eps_list), y0=y0)
    fin["eps"] = eps_list
    if bps is not None:
        bal["bps"] = bps
    return fin, bal


def test_pe_hand_computed_and_legal_boundary(world):
    """2024 四季 EPS 各 1（合計 4）→ 年報法定可用日 2025-03-31 當天 PE ＝ 100 ÷ 4 ＝ 25，前一個交易日算不出來；
    2025Q1 EPS −10 → 近四季合計 −7 ≤ 0：5/15 起 PE 不給（不是 0、不沿用舊值）。"""
    fin, bal = _eps_frames([1.0, 1.0, 1.0, 1.0, -10.0])
    wide, h = _val_hist(world, fin=fin, bal=bal)
    pe = BH.f_values(h, "pe", "1101")
    ix = lambda d: h.idx[d]  # noqa: E731
    assert np.isnan(pe[ix("2025-03-28")])                               # Q4 季底已過、但年報要到 3/31 才可用
    assert pe[ix("2025-03-31")] == pytest.approx(25.0)
    assert pe[ix("2025-05-14")] == pytest.approx(25.0)                   # Q1 5/15 才可用，前一天仍是舊的近四季
    assert np.isnan(pe[ix("2025-05-15")]) and np.isnan(pe[ix("2025-06-02")])   # EPS ≤ 0 → 算不出來
    assert wide["pe"].loc["2025-03-31", "1101"] == pytest.approx(25.0)


def test_pe_nonpositive_eps_never_matches(world):
    """EPS ≤ 0（含浮點殘差 0.1＋(−0.3)＋0.2）：任何門檻（含 >= 0）都不符合；條件狀態是「算不出來」不是「不成立」。"""
    fin, bal = _eps_frames([0.1, -0.3, 0.2, 0.0, 0.5])
    _, h = _val_hist(world, fin=fin, bal=bal)
    d = h.idx["2025-04-15"]                                              # 近四季 = 0.1−0.3+0.2+0.0 ≈ 0 → 不給
    assert np.isnan(BH.f_values(h, "pe", "1101")[d])
    valid = [True] * h.D
    for op, v in ((">=", 0), ("<=", 1000), (">", 0), ("<", 99999)):
        assert BH.f_state(h, {"f": "pe", "op": op, "v": v}, "1101", valid)[d] == -1
    m, _ = BC.evaluate({"conds": [_c("pe", "<=", 1000)]}, world["p"], h)
    assert not m["1101"].iloc[d]


def test_pe_uses_raw_close_not_adjusted(world):
    """價格要用未還原收盤：給一份和還原價完全不同的 raw_close，PE 必須等於 raw ÷ EPS，與 p.close 無關。"""
    fin, bal = _eps_frames([2.0, 2.0, 2.0, 2.0])
    raw = world["p"].close * 0 + 80.0
    assert not np.allclose(world["p"].close["1101"].dropna(), 80.0)
    _, h = _val_hist(world, fin=fin, bal=bal, raw_close=raw)
    assert BH.f_values(h, "pe", "1101")[h.idx["2025-04-01"]] == pytest.approx(80.0 / 8.0)


def test_pb_hand_computed_and_boundary(world):
    fin, bal = _eps_frames([1.0] * 3, bps=[20.0, 25.0, -5.0])
    _, h = _val_hist(world, px=100.0, fin=fin, bal=bal)
    pb = BH.f_values(h, "pb", "1101")
    assert np.isnan(pb[h.idx["2024-05-14"]]) and pb[h.idx["2024-05-15"]] == pytest.approx(5.0)
    assert pb[h.idx["2024-08-13"]] == pytest.approx(5.0) and pb[h.idx["2024-08-14"]] == pytest.approx(4.0)
    assert np.isnan(pb[h.idx["2024-11-14"]])                              # BPS ≤ 0 → 不給


def test_pb_falls_back_to_equity_over_shares(world):
    fin, bal = _eps_frames([1.0] * 2)
    bal["shares"] = [10.0, 10.0]
    bal["equity_parent"] = [400.0, 500.0]
    _, h = _val_hist(world, px=100.0, fin=fin, bal=bal)
    assert BH.f_values(h, "pb", "1101")[h.idx["2024-05-15"]] == pytest.approx(100.0 / 40.0)


def test_dy_window_and_effective_day(world):
    """近 365 天、已除息才計入：7/10 配 2、12/20 配 3。除息前一天是 0（沒配是明確的 0）；滿一年那天舊的那筆掉出視窗。"""
    div = pd.DataFrame([_ev("cash", 2.0, "2024-06-20", "2024-07-10"), _ev("cash", 3.0, "2024-11-20", "2024-12-20"),
                        _ev("stock", 1.0, "2024-06-20", "2024-07-10")])
    fin, bal = _eps_frames([1.0] * 4)
    _, h = _val_hist(world, px=100.0, div=div, fin=fin, bal=bal)
    dy = BH.f_values(h, "dy", "1101")
    ix = lambda d: h.idx[d]  # noqa: E731
    assert dy[ix("2024-07-09")] == 0.0 and dy[ix("2024-07-10")] == pytest.approx(2.0)      # 股票股利不算現金殖利率
    assert dy[ix("2024-12-19")] == pytest.approx(2.0) and dy[ix("2024-12-20")] == pytest.approx(5.0)
    assert dy[ix("2025-07-09")] == pytest.approx(5.0)                                       # 2024-07-10 仍在視窗內
    assert dy[ix("2025-07-10")] == pytest.approx(3.0)                                       # 滿 365 天：掉出視窗
    assert dy[ix("2025-12-19")] == pytest.approx(3.0) and dy[ix("2025-12-22")] == 0.0


def test_dy_not_counted_before_announced(world):
    """資料異常：除息日 7/10 但公告日 7/22（先除息後公告）→ 公告前不知道金額，公告日起才計入。"""
    div = pd.DataFrame([_ev("cash", 2.0, "2024-07-22", "2024-07-10")])
    _, h = _val_hist(world, px=100.0, div=div)
    dy = BH.f_values(h, "dy", "1101")
    assert dy[h.idx["2024-07-19"]] == 0.0 and dy[h.idx["2024-07-22"]] == pytest.approx(2.0)


def test_dv_streak_counts_prior_years_only(world):
    """2021～2023 年年配、2024 沒配：2023 年任何一天看到 2（2021、2022；今年不算）、2024 年看到 3、2025 年看到 0（去年沒配就停）。
    早於資料湖最早一年（2021）的年份不知道，不往下數。"""
    div = pd.DataFrame([_ev("cash", 1.0, f"{y}-05-01", f"{y}-07-01") for y in (2021, 2022, 2023)])
    _, h = _val_hist(world, px=100.0, div=div)
    dv = BH.f_values(h, "dv", "1101")
    assert dv[h.idx["2023-03-01"]] == 2 and dv[h.idx["2023-12-29"]] == 2
    assert dv[h.idx["2024-01-02"]] == 3 and dv[h.idx["2024-12-30"]] == 3
    assert dv[h.idx["2025-01-02"]] == 0
    div2 = pd.DataFrame([_ev("cash", 1.0, f"{y}-05-01", f"{y}-07-01") for y in (2021, 2023)])
    _, h2 = _val_hist(world, px=100.0, div=div2)
    assert BH.f_values(h2, "dv", "1101")[h2.idx["2024-06-03"]] == 1                         # 2022 沒配 → 只算到 2023


def test_exd_announced_only_and_zero_on_exday(world):
    div = pd.DataFrame([_ev("cash", 1.0, "2024-05-20", "2024-06-10"),
                        _ev("stock", 0.5, "2024-05-20", "2024-08-12"),            # 較遠的一筆：取最近的
                        _ev("cash", 1.0, None, "2024-09-02"),                      # 公告日缺值：不用（無法證明當時已知）
                        _ev("cash", 1.0, "2024-10-21", "2024-10-14")])             # 公告日晚於除息日：不用
    _, h = _val_hist(world, div=div)
    e = BH.f_values(h, "exd", "1101")
    ix = lambda d: h.idx[d]  # noqa: E731
    assert np.isnan(e[ix("2024-05-17")])                                              # 公告前一天：未來除權息還沒公告，看不到
    assert e[ix("2024-05-20")] == 21 and e[ix("2024-06-07")] == 3 and e[ix("2024-06-10")] == 0
    assert e[ix("2024-06-11")] == (pd.Timestamp("2024-08-12") - pd.Timestamp("2024-06-11")).days     # 除息過了 → 換下一筆
    assert e[ix("2024-08-12")] == 0 and np.isnan(e[ix("2024-08-13")])
    assert np.isnan(e[ix("2024-09-02")]) and np.isnan(e[ix("2024-10-14")])


def test_val_manifest_from_and_shard_cleanup(world, tmp_path):
    (tmp_path / "bt_val_2099.json").write_text("{}")
    BP.write_shards(world["raw"], tmp_path)
    BH.write_hist(world["raw"], tmp_path, froms=world["froms"], **world["lake"])
    man = json.loads((tmp_path / "bt_manifest.json").read_text())
    assert man["hist"]["val"]["from"] and not (tmp_path / "bt_val_2099.json").exists()
    assert all((tmp_path / s["file"]).exists() for s in man["hist"]["val"]["shards"])
    # 少了股利表 → 不產 val（前端會因為「資料集沒載入」拒絕，不當作通過）
    lake2 = {k: v for k, v in world["lake"].items() if k != "div"}
    BH.write_hist(world["raw"], tmp_path, froms=world["froms"], **lake2)
    assert "val" not in json.loads((tmp_path / "bt_manifest.json").read_text())["hist"]


def test_val_needs_and_refusal_without_dataset(world):
    assert BC.needs([_c("pe"), _c("exd")]) == {"val"}
    h = BH.Hist(world["p"].dates, {k: v for k, v in world["parts"].items() if k != "val"}, {})
    with pytest.raises(ValueError, match="估值與股利"):
        BC.evaluate({"conds": [_c("dy", ">=", 3)]}, world["p"], h)


# ====================================================================== 8. G 批：前後兩段分開看
def _seg_case(n=60, rets=None, initial=100.0, trades=None):
    """合成淨值（每天報酬 rets）與已完成交易，回傳 (allt, eq)。"""
    idx = [d.strftime("%Y-%m-%d") for d in pd.bdate_range("2024-01-02", periods=n)]
    eq = pd.Series(initial * np.cumprod(1 + np.array(rets if rets is not None else [0.001] * n)), index=idx)
    rows = [dict(code="1101", entry_date=idx[i], exit_date=idx[min(i + 3, n - 1)], status="closed", net=nt) for i, nt in (trades or [])]
    return pd.DataFrame(rows, columns=["code", "entry_date", "exit_date", "status", "net"]), eq


def test_split_hand_computed():
    n = 60
    trades = [(i, 0.02 if i % 4 == 0 else -0.01) for i in range(0, 56, 6)]          # 10 筆（前段 7、後段 3）
    allt, eq = _seg_case(n, trades=trades)
    s = BT.split_segments(allt, eq, BT.BTConfig(start="2024-01-02"))
    k = 60 * 2 // 3
    assert s["cut"] == eq.index[k] and s["frac"] == [2, 3]
    assert s["first"]["start"] == eq.index[0] and s["first"]["end"] == eq.index[k - 1] and s["second"]["start"] == eq.index[k - 1]
    assert s["first"]["cum_ret"] == pytest.approx(eq.iloc[k - 1] / 100.0 - 1)
    assert s["second"]["cum_ret"] == pytest.approx(eq.iloc[-1] / eq.iloc[k - 1] - 1)
    assert (1 + s["first"]["cum_ret"]) * (1 + s["second"]["cum_ret"]) == pytest.approx(eq.iloc[-1] / 100.0)   # 兩段相乘＝整段
    assert s["first"]["n_closed"] == len([i for i, _ in trades if i < k]) and s["second"]["n_closed"] == len([i for i, _ in trades if i >= k])
    assert s["first"]["n_closed"] + s["second"]["n_closed"] == len(trades)
    assert s["first"]["win_rate"] is None and s["second"]["win_rate"] is None     # 每段不到 10 筆 → 不給勝率
    assert s["thin"] and s["first"]["mdd"] == 0.0                                   # 單調上升：無回撤
    assert s["comparable"] is False and s["warn"] is False and "180" in s["note"]  # 期間 < 180 天：不比較年化


def test_split_mdd_and_win_rate():
    rets = [0.01] * 20 + [-0.05, -0.05] + [0.0] * 38
    trades = [(i, 0.03 if i < 12 else -0.02) for i in range(0, 20)] + [(i, 0.01) for i in range(41, 59)]
    allt, eq = _seg_case(60, rets, trades=trades)
    s = BT.split_segments(allt, eq, BT.BTConfig(start="2024-01-02"))
    assert s["first"]["mdd"] == pytest.approx(0.95 * 0.95 - 1)
    assert s["second"]["mdd"] == 0.0
    assert s["first"]["n_closed"] == 20 and s["first"]["win_rate"] == pytest.approx(12 / 20)
    assert s["second"]["n_closed"] == 18 and s["second"]["win_rate"] == 1.0         # 18 筆全勝 = 勝率 1（樣本數一起給）


def test_split_warn_when_annual_gap_over_20pp():
    n = 600
    k = n * 2 // 3
    rets = [0.0009] * k + [-0.0006] * (n - k)                                          # 前段年化約 +25%、後段約 −14%
    allt, eq = _seg_case(n, rets)
    s = BT.split_segments(allt, eq, BT.BTConfig(start="2024-01-02"))
    assert s["comparable"] and s["warn"] and s["gap"] > 0.20 and "20 個百分點" in s["note"]
    allt2, eq2 = _seg_case(n, [0.0005] * n)                                            # 兩段一樣 → 不警示
    s2 = BT.split_segments(allt2, eq2, BT.BTConfig(start="2024-01-02"))
    assert s2["comparable"] and not s2["warn"] and s2["gap"] < 0.02 and s2["note"] == ""


def test_split_none_when_too_short_and_summary_carries_it(world):
    allt, eq = _seg_case(3)
    assert BT.split_segments(allt, eq, BT.BTConfig(start="2024-01-02")) is None
    p = world["p"]
    m, _ = BC.evaluate({"conds": [_c("fd", ">=", 2)]}, p, world["h"])
    r = BT.run_backtest(p, m, BT.BTConfig(start="2023-03-01"))
    sp = r.summary["split"]
    assert sp["first"]["n_closed"] + sp["second"]["n_closed"] == r.summary["n_closed"]
    assert sp["first"]["end"] < sp["cut"] <= sp["second"]["end"]


@needs_node
def test_split_and_val_api_identical_python_node(parity, world):
    """前端入口（runStrategy）的 summary.split 與 Python run_backtest 逐欄相同；含年化可比、年化不比較（短期間）兩種。"""
    _, js, _ = parity
    p, h = world["p"], world["h"]
    cases = [(5, [_c("ry", ">=", 15), _c("fd", ">=", 2)], "2023-03-01", None),
             (6, [_c("pe", "<=", 25), _c("dy", ">=", 1)], "2023-03-01", "2025-06-30"),
             (7, [_c("fd", ">=", 2)], "2026-01-02", None)]
    seen_comparable = seen_short = False
    for i, conds, start, end in cases:
        a = js["api"][i]
        assert a["ok"], a.get("refused")
        m, _ = BC.evaluate({"conds": conds}, p, h)
        r = BT.run_backtest(p, m, BT.BTConfig(start=start, end=end))
        ps, js_s = r.summary["split"], a["summary"]["split"]
        assert (ps is None) == (js_s is None)
        if ps is None:
            continue
        for k in ("cut", "frac", "comparable", "warn", "thin", "note"):
            assert ps[k] == js_s[k], (i, k)
        assert (ps["gap"] is None) == (js_s["gap"] is None) and (ps["gap"] is None or ps["gap"] == pytest.approx(js_s["gap"], abs=1e-12))
        for seg in ("first", "second"):
            for k, v in ps[seg].items():
                w = js_s[seg][k]
                assert (v is None) == (w is None) and (v is None or (v == w if isinstance(v, str) else v == pytest.approx(w, abs=1e-12, rel=1e-12))), (i, seg, k, v, w)
        seen_comparable |= bool(ps["comparable"])
        seen_short |= not ps["comparable"]
    assert seen_comparable and seen_short, "兩種情形都要出現，對帳才不是空轉"
