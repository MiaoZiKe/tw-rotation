"""技術面條件逐日向量化的 Python 版（site/bt/bt_cond.js 的逐行對應；對帳基準）。

為什麼要有一份 Python：網頁端（Worker）自己依使用者參數算條件，Python 這份是「正確答案」，
tests/test_backtest_parity.py 對每種條件逐格比對條件矩陣、再逐筆比對交易。兩邊的算術順序刻意一致
（滾動和、EMA 種子、Wilder、KD 初始 50 都照 site/chart.js 的 KInd），所以結果是位元相同、不是「差不多」。

口徑與規則請看 bt_cond.js 開頭註解（週期 tf、只用已收完 K 棒、K 棒不足＝不成立）。改任何一邊都要同步並重跑對帳。
"""
from __future__ import annotations

import math
from datetime import date

import numpy as np
import pandas as pd

from . import bt_hist as BHI
from .bt_panel import Panel

TECH = ["ma_pos", "ma_align", "ma_cross", "k_level", "kd_cross", "rsi", "rsi_cross", "macd", "macd_cross", "boll",
        "vol_ratio", "ret_n", "vola", "new_high", "bias"]
PPY = {"D": 252, "W": 52, "M": 12, "Q": 4, "Y": 1}
NUMERIC = {"k_level", "rsi", "vol_ratio", "ret_n", "vola", "bias"}
DEF = {
    "ma_pos": {"dir": "above", "n": 20}, "ma_align": {"dir": "bull", "ns": [5, 20, 60]},
    "ma_cross": {"a": 5, "dir": "golden", "b": 20, "k": 5}, "k_level": {"n": 9, "m1": 3, "m2": 3},
    "kd_cross": {"n": 9, "m1": 3, "m2": 3, "k": 3, "kx": 100}, "rsi": {"n": 14},
    "rsi_cross": {"a": 6, "dir": "golden", "b": 12, "k": 3}, "macd": {"f": 12, "s": 26, "g": 9, "mode": "osc_pos", "k": 3},
    "macd_cross": {"f": 12, "s": 26, "g": 9, "k": 3}, "boll": {"n": 20, "k": 2, "mode": "up"}, "vol_ratio": {"n": 5},
    "ret_n": {"n": 20}, "vola": {"n": 60}, "new_high": {"n": 60}, "bias": {"n": 20},
}
OPS = {">=": lambda a, b: a >= b, "<=": lambda a, b: a <= b, ">": lambda a, b: a > b, "<": lambda a, b: a < b}
NAN = float("nan")


def _isn(x: float) -> bool:
    return x == x


# ------------------------------------------------------------------ 週期
def _period_key(s: str, tf: str) -> int:
    y, m, d = int(s[:4]), int(s[5:7]), int(s[8:10])
    if tf == "W":
        iso = date(y, m, d).isocalendar()
        return iso[0] * 100 + iso[1]
    if tf == "M":
        return y * 12 + m - 1
    if tf == "Q":
        return y * 4 + (m - 1) // 3
    return y


def completion_mask(dates: list[str], tf: str) -> list[bool]:
    """該期在日期軸上的最後一個交易日；軸上最後一天要真的走完那一期才算（週五／月底／季底／12-31）。"""
    D = len(dates)
    m = [False] * D
    for i in range(D - 1):
        m[i] = _period_key(dates[i], tf) != _period_key(dates[i + 1], tf)
    if D:
        s = dates[-1]
        y, mo, d = int(s[:4]), int(s[5:7]), int(s[8:10])
        month_end = (pd.Timestamp(s) + pd.Timedelta(days=1)).day == 1
        if tf == "W":
            m[-1] = date(y, mo, d).weekday() == 4
        elif tf == "M":
            m[-1] = month_end
        elif tf == "Q":
            m[-1] = bool(month_end and mo % 3 == 0)
        else:
            m[-1] = mo == 12 and d == 31
    return m


def build_bars(h, l, c, v, valid, tf: str, mask):  # noqa: E741
    """單檔 K 棒序列（只含已收完）：回傳 (c, h, l, v, ci) 都是 list；ci＝在日期軸上的位置。"""
    C, H, L, V, CI = [], [], [], [], []
    D = len(c)
    if tf == "D":
        for d in range(D):
            if valid[d]:
                C.append(c[d]); H.append(h[d]); L.append(l[d]); V.append(v[d]); CI.append(d)  # noqa: E702
        return C, H, L, V, CI
    has = False
    hh = ll = vv = cc = 0.0
    for d in range(D):
        if valid[d]:
            if not has:
                has = True
                hh, ll, vv = h[d], l[d], 0.0
            else:
                if h[d] > hh:
                    hh = h[d]
                if l[d] < ll:
                    ll = l[d]
            vv += v[d]
            cc = c[d]
        if mask[d]:
            if has:
                C.append(cc); H.append(hh); L.append(ll); V.append(vv); CI.append(d)  # noqa: E702
            has = False
    return C, H, L, V, CI


# ------------------------------------------------------------------ 指標（site/chart.js KInd 的逐行移植）
def sma(a, n):
    L = len(a)
    o = [NAN] * L
    s = 0.0
    for i in range(L):
        s += a[i]
        if i >= n:
            s -= a[i - n]
        if i >= n - 1:
            o[i] = s / n
    return o


def ema(a, n):
    k = 2 / (n + 1)
    o = [NAN] * len(a)
    e = None
    for i in range(len(a)):
        e = a[i] if e is None else a[i] * k + e * (1 - k)
        o[i] = e
    return o


def macd(c, f, s, g):
    ef, es = ema(c, f), ema(c, s)
    dif = [ef[i] - es[i] for i in range(len(c))]
    dea = ema(dif, g)
    return dif, dea, [dif[i] - dea[i] for i in range(len(c))]


def rsi(c, n):
    L = len(c)
    o = [NAN] * L
    g = l = 0.0
    for i in range(1, L):
        d = c[i] - c[i - 1]
        up, dn = max(d, 0.0), max(-d, 0.0)
        if i <= n:
            g += up
            l += dn
            if i == n:
                g /= n
                l /= n
                o[i] = NAN if (l == 0 and g == 0) else (100.0 if l == 0 else 100 - 100 / (1 + g / l))
        else:
            g = (g * (n - 1) + up) / n
            l = (l * (n - 1) + dn) / n
            o[i] = 100.0 if l == 0 else 100 - 100 / (1 + g / l)
    return o


def kd(h, l, c, n, m1, m2):  # noqa: E741
    L = len(c)
    K, D = [NAN] * L, [NAN] * L
    k = d = 50.0
    for i in range(L):
        if i < n - 1:
            continue
        hh, ll = -math.inf, math.inf
        for j in range(i - n + 1, i + 1):
            hh = max(hh, h[j])
            ll = min(ll, l[j])
        rsv = 50.0 if hh == ll else (c[i] - ll) / (hh - ll) * 100
        k = k * (m1 - 1) / m1 + rsv / m1
        d = d * (m2 - 1) / m2 + k / m2
        K[i], D[i] = k, d
    return K, D


def boll(c, n, kk):
    L = len(c)
    m = sma(c, n)
    up, lo = [NAN] * L, [NAN] * L
    for i in range(L):
        if not _isn(m[i]):
            continue
        s = 0.0
        for j in range(i - n + 1, i + 1):
            x = c[j] - m[i]
            s += x * x
        sd = math.sqrt(s / n)
        up[i], lo[i] = m[i] + kk * sd, m[i] - kk * sd
    return up, lo


# ------------------------------------------------------------------ 條件（bar 層級；-1 算不出來、0 不成立、1 成立）
def _within(i, k, test):
    for j in range(int(k)):
        x = i - j
        if x >= 1 and test(x):
            return True
    return False


def normalize(cond: dict) -> dict:
    t = cond["t"]
    if t == "f":
        # r5（股價 5 日漲跌）本質是技術面的 ret_n(5)，直接換成技術面條件算，不另寫第二套
        if cond.get("f") == "r5":
            return {"t": "ret_n", "p": {"n": 5}, "tf": "D", "op": cond.get("op") or ">=", "v": cond.get("v"), "src": "r5"}
        return {"t": "f", "f": cond.get("f"), "p": {}, "tf": "D", "op": cond.get("op") or ">=", "v": cond.get("v")}
    p = {k: (list(v) if isinstance(v, list) else v) for k, v in DEF.get(t, {}).items()}
    p.update(cond.get("p") or {})
    out = {"t": t, "p": p, "tf": cond.get("tf") or "D"}
    if t in NUMERIC:
        out["op"] = cond.get("op") or ">="
        out["v"] = cond.get("v")
    return out


def check(cond: dict) -> tuple[bool, str]:
    t = cond.get("t")
    if t == "f":
        f = cond.get("f")
        if f in BHI.GRAY:
            return False, BHI.GRAY[f]
        if f not in BHI.BT_FIELDS:
            return False, "這個條件欄位不支援回測"
        if cond.get("op") not in (None, *OPS):
            return False, "比較方式不正確"
        try:
            float(cond.get("v"))
        except (TypeError, ValueError):
            return False, "請填入門檻數值"
        return True, ""
    if t not in TECH:
        return False, "這個條件不支援回測"
    c = normalize(cond)
    p, tf = c["p"], c["tf"]
    if tf in ("H1", "H4"):
        return False, "1 小時、4 小時週期資料不足"
    if tf not in PPY:
        return False, f"不支援的週期：{tf}"
    if t == "ma_cross" and p["a"] == p["b"]:
        return False, "兩條均線的週期不能一樣"
    if t in ("macd", "macd_cross") and p["f"] >= p["s"]:
        return False, "快線週期要小於慢線週期"
    if t == "rsi_cross" and (p["a"] == p["b"] or p["a"] > p["b"]):
        return False, "短 RSI 的週期要小於長 RSI"
    if t in NUMERIC:
        try:
            float(c["v"])
        except (TypeError, ValueError):
            return False, "請填入門檻數值"
    return True, ""


def needs(conds: list[dict]) -> set[str]:
    """這組條件要載入哪些歷史資料集（inst／margin／rev／fin）；r5 與技術面條件不需要。"""
    return {BHI.FIELD_DS[c["f"]] for c in conds if c.get("t") == "f" and c.get("f") in BHI.FIELD_DS}


def bar_state(cond: dict, c, h, l, v, tf: str, memo: dict):  # noqa: E741
    t, p, n = cond["t"], cond["p"], len(c)
    o = [-1] * n

    def get(key, fn):
        if key not in memo:
            memo[key] = fn()
        return memo[key]

    def S(m):
        return get(("s", m), lambda: sma(c, m))
    cmp = OPS[cond.get("op") or ">="]
    thr = float(cond["v"]) if cond.get("v") is not None else 0.0
    if t == "ma_pos":
        m = S(p["n"])
        for i in range(n):
            if _isn(m[i]):
                o[i] = 1 if ((c[i] < m[i]) if p["dir"] == "below" else (c[i] > m[i])) else 0
    elif t == "ma_align":
        ns = sorted(p["ns"])
        ms = [S(x) for x in ns]
        for i in range(n):
            if not all(_isn(x[i]) for x in ms):
                continue
            ok = True
            for q in range(1, len(ms)):
                good = ms[q - 1][i] < ms[q][i] if p["dir"] == "bear" else ms[q - 1][i] > ms[q][i]
                if not good:
                    ok = False
            o[i] = 1 if ok else 0
    elif t == "ma_cross":
        if p["a"] == p["b"]:
            return o
        A, B = S(p["a"]), S(p["b"])

        def tx(x):
            if not _isn(A[x - 1]) or not _isn(B[x - 1]):
                return False
            d0, d1 = A[x - 1] - B[x - 1], A[x] - B[x]
            return (d0 >= 0 and d1 < 0) if p["dir"] == "dead" else (d0 <= 0 and d1 > 0)
        for i in range(n):
            if _isn(A[i]) and _isn(B[i]):
                o[i] = 1 if _within(i, p["k"], tx) else 0
    elif t in ("k_level", "kd_cross"):
        K, D = get(("kd", p["n"], p["m1"], p["m2"]), lambda: kd(h, l, c, p["n"], p["m1"], p["m2"]))

        def tk(x):
            return _isn(K[x - 1]) and _isn(D[x - 1]) and K[x - 1] <= D[x - 1] and K[x] > D[x] and (p["kx"] >= 100 or K[x] < p["kx"])
        for i in range(n):
            if not _isn(K[i]) or not _isn(D[i]):
                continue
            o[i] = (1 if cmp(K[i], thr) else 0) if t == "k_level" else (1 if _within(i, p["k"], tk) else 0)
    elif t == "rsi":
        r = get(("r", p["n"]), lambda: rsi(c, p["n"]))
        for i in range(n):
            if _isn(r[i]):
                o[i] = 1 if cmp(r[i], thr) else 0
    elif t == "rsi_cross":
        if p["a"] == p["b"] or p["a"] > p["b"]:
            return o
        RA, RB = get(("r", p["a"]), lambda: rsi(c, p["a"])), get(("r", p["b"]), lambda: rsi(c, p["b"]))

        def tr(x):
            if not (_isn(RA[x - 1]) and _isn(RB[x - 1]) and _isn(RA[x]) and _isn(RB[x])):
                return False
            d0, d1 = RA[x - 1] - RB[x - 1], RA[x] - RB[x]
            return (d0 >= 0 and d1 < 0) if p["dir"] == "dead" else (d0 <= 0 and d1 > 0)
        for i in range(n):
            if _isn(RA[i]) and _isn(RB[i]):
                o[i] = 1 if _within(i, p["k"], tr) else 0
    elif t in ("macd", "macd_cross"):
        if p["f"] >= p["s"]:
            return o
        DF, DE, OS = get(("m", p["f"], p["s"], p["g"]), lambda: macd(c, p["f"], p["s"], p["g"]))
        mode = "dif_up" if t == "macd_cross" else p["mode"]
        for i in range(n):
            if mode == "osc_pos":
                ok = OS[i] > 0
            elif mode == "osc_neg":
                ok = OS[i] < 0
            elif mode == "osc_flip":
                ok = _within(i, p["k"], lambda x: OS[x - 1] <= 0 and OS[x] > 0)
            elif mode == "dif_dn":
                ok = _within(i, p["k"], lambda x: DF[x - 1] >= DE[x - 1] and DF[x] < DE[x])
            else:
                ok = _within(i, p["k"], lambda x: DF[x - 1] <= DE[x - 1] and DF[x] > DE[x])
            o[i] = 1 if ok else 0
    elif t == "boll":
        up, lo = get(("b", p["n"], p["k"]), lambda: boll(c, p["n"], p["k"]))
        for i in range(n):
            if _isn(up[i]) and _isn(lo[i]):
                o[i] = 1 if ((c[i] < lo[i]) if p["mode"] == "down" else (c[i] > up[i])) else 0
    elif t == "vol_ratio":
        nn = int(p["n"])
        for i in range(nn - 1, n):
            s = 0.0
            for q in range(i - nn + 1, i + 1):
                s += v[q]
            mm = s / nn
            if not (mm > 0):
                continue
            o[i] = 1 if cmp(v[i] / mm, thr) else 0
    elif t == "ret_n":
        nn = int(p["n"])
        for i in range(nn, n):
            if not c[i - nn]:
                continue
            o[i] = 1 if cmp((c[i] / c[i - nn] - 1) * 100, thr) else 0
    elif t == "vola":
        nn = int(p["n"])
        if nn < 2:
            return o
        sq = math.sqrt(PPY.get(tf, 252))
        for i in range(nn, n):
            rr = [c[z] / c[z - 1] - 1 for z in range(i - nn + 1, i + 1)]
            s = 0.0
            for x in rr:
                s += x
            mean = s / len(rr)
            ss = 0.0
            for x in rr:
                dd = x - mean
                ss += dd * dd
            o[i] = 1 if cmp(math.sqrt(ss / (len(rr) - 1)) * sq * 100, thr) else 0
    elif t == "new_high":
        nn = int(p["n"])
        for i in range(nn - 1, n):
            hi = -math.inf
            for q in range(i - nn + 1, i + 1):
                if c[q] > hi:
                    hi = c[q]
            o[i] = 1 if c[i] >= hi else 0
    elif t == "bias":
        mb = S(p["n"])
        for i in range(n):
            if _isn(mb[i]) and mb[i]:
                o[i] = 1 if cmp((c[i] / mb[i] - 1) * 100, thr) else 0
    return o


def evaluate(spec: dict, p: Panel, hist: "BHI.Hist | None" = None) -> tuple[pd.DataFrame, list[int]]:
    """所有條件 AND；回傳（日期 × 代號 布林矩陣, 每個條件「有幾檔曾經算得出來」）。
    含基本面／籌碼面條件時要給 hist（bt_hist.Hist，日期軸必須與 p 相同）；沒給或缺資料集就拒絕，不當作通過。"""
    conds = spec.get("conds", [])
    if not conds:
        raise ValueError("至少要有一個條件")
    for c in conds:
        ok, why = check(c)
        if not ok:
            raise ValueError(why)
    cs = [normalize(c) for c in conds]
    for ds in needs(cs):
        if hist is None or ds not in hist.have:
            raise ValueError(f"{BHI.DS_LABEL[ds]}的歷史面板沒有載入，不能回測")
    if hist is not None and hist.dates != [str(d) for d in p.dates]:
        raise ValueError("歷史面板的日期軸與價量面板不同")
    dates = [str(d) for d in p.dates]
    D = len(dates)
    masks = {c["tf"]: completion_mask(dates, c["tf"]) for c in cs if c["tf"] != "D"}
    H, L, C = p.high.to_numpy(), p.low.to_numpy(), p.close.to_numpy()
    V = p.volume.to_numpy() if p.volume is not None else np.zeros_like(C)
    VAL = p.valid.to_numpy()
    out = np.zeros((D, len(p.codes)), dtype=bool)
    defined = [0] * len(cs)
    for j in range(len(p.codes)):
        valid = VAL[:, j].tolist()
        cc, hh, ll, vv = C[:, j].tolist(), H[:, j].tolist(), L[:, j].tolist(), np.nan_to_num(V[:, j]).tolist()
        bars, memos, states = {}, {}, []
        for k, c in enumerate(cs):
            tf = c["tf"]
            if c["t"] == "f":
                axis = BHI.f_state(hist, c, str(p.codes[j]), valid)
                if any(x >= 0 for x in axis):
                    defined[k] += 1
                states.append(axis)
                continue
            if tf not in bars:
                bars[tf] = build_bars(hh, ll, cc, vv, valid, tf, masks.get(tf))
                memos[tf] = {}
            bc, bh, bl, bv, ci = bars[tf]
            st = bar_state(c, bc, bh, bl, bv, tf, memos[tf])
            axis = [-1] * D
            if any(x >= 0 for x in st):
                defined[k] += 1
            for i, s in enumerate(st):
                if tf == "D":
                    axis[ci[i]] = s
                else:
                    to = ci[i + 1] if i + 1 < len(ci) else D
                    for x in range(ci[i], to):
                        axis[x] = s
            states.append(axis)
        for d in range(D):
            if not valid[d]:
                continue
            out[d, j] = all(s[d] == 1 for s in states)
    return pd.DataFrame(out, index=p.dates, columns=p.codes), defined
