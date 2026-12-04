"""策略規格 → 逐日布林條件矩陣（回測引擎的輸入）。

規格是純資料（可存 JSON）：{"conds": [{"t": "close_gt_ma", "n": 20, "tf": "D"}, ...]}，所有條件 AND。
每個條件回傳「日期 × 代號」布林矩陣；**K 棒不足、資料缺漏一律是 False，不補值、不當作通過**。

無前視的兩個關鍵：
  1. 週／月 K 只用「已完成」的那根：值只在該週（月）最後一個交易日收盤後才出現，其餘日子沿用上一個已完成值。
     （最後一個日期若還沒走完那一週，那根不存在。）
  2. 財報／月營收用「可用日」而不是期別：可用日＝法定期限（config.FINANCIAL_DEADLINES、月營收次月 10 日）
     與實際公告日取較晚者；實際公告日早於法定期限一律不採用（寧可晚用，不可偷看）。
     可用日當天「收盤後」的訊號才能用它（隔日開盤進場）；可用日若非交易日，順延到下一個交易日。

技術指標口徑與 pipeline/indicators.py、site/chart.js 的 KInd 一致（RSI＝Wilder、SMA 種子）。
這裡只放回測第一批需要的條件；其餘由後續批次在同一個介面新增。
"""
from __future__ import annotations

from typing import Any, Callable

import numpy as np
import pandas as pd

from .. import config
from .bt_panel import Panel

# ------------------------------------------------------------------ 可用日
def legal_available_date(year: int, quarter: int) -> str:
    """財報法定可用日：Q1 5/15、Q2 8/14、Q3 11/14、Q4 隔年 3/31。"""
    m, d = config.FINANCIAL_DEADLINES[int(quarter)]
    y = int(year) + 1 if int(quarter) == 4 else int(year)
    return f"{y}-{m}-{d}"


def revenue_available_date(ym: str) -> str:
    """月營收可用日：次月 10 日（config.REVENUE_DEADLINE_DAY）。ym＝'YYYY-MM' 或 'YYYYMM'。"""
    s = str(ym).replace("-", "")
    y, m = int(s[:4]), int(s[4:6])
    y, m = (y + 1, 1) if m == 12 else (y, m + 1)
    return f"{y}-{m:02d}-{config.REVENUE_DEADLINE_DAY:02d}"


def available_date(legal: str, announce: str | None) -> str:
    """可用日＝法定期限與實際公告日取較晚者；公告日早於法定期限不採用，缺公告日用法定期限。"""
    a = str(announce)[:10] if announce is not None and str(announce) not in ("", "nan", "NaT", "None") else ""
    return max(legal, a) if a else legal


def asof_matrix(events: pd.DataFrame, dates: pd.Index, codes: pd.Index) -> pd.DataFrame:
    """events：code, avail（可用日）, value；回傳日期 × 代號 的「截至當日收盤已知的最新值」。

    同一檔多筆：依可用日排序，後者覆蓋前者；可用日不在交易日者順延到下一個交易日（searchsorted）。
    """
    out = pd.DataFrame(np.nan, index=dates, columns=codes)
    if events is None or events.empty:
        return out
    ev = events.copy()
    ev["avail"] = ev["avail"].astype(str).str.slice(0, 10)
    ev = ev.sort_values(["code", "avail"])
    dd = np.array([str(d) for d in dates])
    col_pos = {str(c): k for k, c in enumerate(codes)}
    arr = out.to_numpy().copy()
    for code, g in ev.groupby(ev["code"].astype(str)):
        k = col_pos.get(code)
        if k is None:
            continue
        pos = np.searchsorted(dd, g["avail"].to_numpy().astype(str), side="left")
        vals = g["value"].to_numpy(float)
        for p, v in zip(pos, vals):
            if p < len(dd):
                arr[p:, k] = v
    return pd.DataFrame(arr, index=dates, columns=codes)


# ------------------------------------------------------------------ 週／月 K（只用已完成）
def _completion_mask(dates: pd.Index, tf: str) -> np.ndarray:
    """該交易日是否為該週（月）最後一個交易日。最後一天要等到週五（月＝次月已出現）才算完成。"""
    ts = pd.to_datetime(pd.Index([str(d) for d in dates]))
    key = ts.to_period("W-SUN" if tf == "W" else "M")
    key = np.asarray(key.astype(str))
    m = np.zeros(len(ts), bool)
    m[:-1] = key[:-1] != key[1:]
    if len(ts):
        last = ts[-1]
        m[-1] = (last.weekday() == 4) if tf == "W" else bool(last.is_month_end)
    return m


def completed_bars(series: pd.DataFrame, tf: str) -> pd.DataFrame:
    """把日序列（例如收盤）轉成已完成 W／M K 棒的值；只在完成日有值，其餘 NaN。"""
    if tf == "D":
        return series
    m = _completion_mask(series.index, tf)
    out = pd.DataFrame(np.nan, index=series.index, columns=series.columns)
    out.loc[m] = series.ffill().loc[m]       # 該週最後一個有效收盤
    return out


def tf_apply(daily_close: pd.DataFrame, tf: str, fn: Callable[[pd.DataFrame], pd.DataFrame]) -> pd.DataFrame:
    """在已完成 K 棒序列上做 fn（如均線），結果對齊回日曆：完成日起沿用，直到下一根完成。"""
    if tf == "D":
        return fn(daily_close)
    bars = completed_bars(daily_close, tf)
    m = _completion_mask(daily_close.index, tf)
    compact = bars.loc[m]
    res = fn(compact)
    out = pd.DataFrame(np.nan, index=daily_close.index, columns=daily_close.columns)
    out.loc[m] = res.to_numpy()
    return out.ffill()


# ------------------------------------------------------------------ 指標（與 KInd 同口徑）
def sma(x: pd.DataFrame, n: int) -> pd.DataFrame:
    return x.rolling(n, min_periods=n).mean()


def rsi_wilder(close: pd.DataFrame, n: int = 14) -> pd.DataFrame:
    """Wilder RSI：前 n 根簡單平均當種子，之後 (prev*(n-1)+cur)/n。"""
    d = close.diff()
    up, dn = d.clip(lower=0), (-d).clip(lower=0)
    au = up.copy()
    ad = dn.copy()
    a_u = np.full(close.shape, np.nan)
    a_d = np.full(close.shape, np.nan)
    U, D = up.to_numpy(), dn.to_numpy()
    for j in range(close.shape[1]):
        u, dd = U[:, j], D[:, j]
        ok = np.flatnonzero(~np.isnan(u))
        if len(ok) <= n:
            continue
        s = ok[0]                           # diff 的第一個有效列（第二根）
        if s + n > len(u):
            continue
        a_u[s + n - 1, j] = np.nanmean(u[s: s + n])
        a_d[s + n - 1, j] = np.nanmean(dd[s: s + n])
        for i in range(s + n, len(u)):
            a_u[i, j] = (a_u[i - 1, j] * (n - 1) + (0 if np.isnan(u[i]) else u[i])) / n
            a_d[i, j] = (a_d[i - 1, j] * (n - 1) + (0 if np.isnan(dd[i]) else dd[i])) / n
    au = pd.DataFrame(a_u, index=close.index, columns=close.columns)
    ad = pd.DataFrame(a_d, index=close.index, columns=close.columns)
    rs = au / ad.replace(0, np.nan)
    r = 100 - 100 / (1 + rs)
    return r.where(~((ad == 0) & au.notna()), 100.0)


# ------------------------------------------------------------------ 條件
def _cond_close_gt_ma(p: Panel, c: dict) -> pd.DataFrame:
    n, tf = int(c["n"]), c.get("tf", "D")
    ma = tf_apply(p.close, tf, lambda x: sma(x, n))
    cl = tf_apply(p.close, tf, lambda x: x)
    return cl > ma


def _cond_ma_up(p: Panel, c: dict) -> pd.DataFrame:
    n, tf = int(c["n"]), c.get("tf", "D")
    ma = tf_apply(p.close, tf, lambda x: sma(x, n))
    prev = tf_apply(p.close, tf, lambda x: sma(x, n).shift(1))
    return ma > prev


def _cond_new_high(p: Panel, c: dict) -> pd.DataFrame:
    n = int(c["n"])                         # 收盤創前 n 日（不含當日）最高價新高
    return p.close > p.high.rolling(n, min_periods=n).max().shift(1)


def _cond_rsi_gt(p: Panel, c: dict) -> pd.DataFrame:
    n, tf = int(c.get("n", 14)), c.get("tf", "D")
    return tf_apply(p.close, tf, lambda x: rsi_wilder(x, n)) > float(c["v"])


def _cond_rsi_lt(p: Panel, c: dict) -> pd.DataFrame:
    n, tf = int(c.get("n", 14)), c.get("tf", "D")
    return tf_apply(p.close, tf, lambda x: rsi_wilder(x, n)) < float(c["v"])


def _cond_vol_ratio_gt(p: Panel, c: dict) -> pd.DataFrame:
    n = int(c["n"])                         # 當日量 ≥ x × 前 n 日均量（不含當日）
    return p.volume >= float(c["x"]) * p.volume.rolling(n, min_periods=n).mean().shift(1)


def _cond_asof_gt(p: Panel, c: dict) -> pd.DataFrame:
    """基本面序列條件：c["events"]＝DataFrame(code, avail, value)，已含可用日；op＝">"（預設）或 ">="。"""
    m = asof_matrix(c["events"], p.dates, p.codes)
    return m >= float(c["v"]) if c.get("op") == ">=" else m > float(c["v"])


def _cond_matrix(p: Panel, c: dict) -> pd.DataFrame:
    """已算好的日期 × 代號 布林矩陣（籌碼面等「當日盤後公布、當日收盤後可用」的條件由呼叫端對齊後傳入）。"""
    return c["m"].reindex(index=p.dates, columns=p.codes).fillna(False).astype(bool)


def kd(high: pd.DataFrame, low: pd.DataFrame, close: pd.DataFrame, n: int = 9) -> tuple[pd.DataFrame, pd.DataFrame]:
    """KD 9,3,3，K、D 初始 50（RSV＝(收−N 日低)/(N 日高−N 日低)×100；K＝2/3 前K＋1/3 RSV；D＝2/3 前D＋1/3 K）。
    停牌日以前一日數值延續（不更新）；不足 N 根為 NaN；高低相同時 RSV 取 50。"""
    hh, ll, cc = high.ffill(), low.ffill(), close.ffill()
    hi, lo = hh.rolling(n, min_periods=n).max(), ll.rolling(n, min_periods=n).min()
    rsv = ((cc - lo) / (hi - lo).replace(0, np.nan) * 100).where(hi.notna())
    rsv = rsv.where((hi - lo) != 0, 50.0).where(hi.notna())
    R = rsv.to_numpy()
    K = np.full(R.shape, np.nan)
    D = np.full(R.shape, np.nan)
    k = np.full(R.shape[1], 50.0)
    d = np.full(R.shape[1], 50.0)
    for i in range(R.shape[0]):
        ok = ~np.isnan(R[i])
        k = np.where(ok, 2 / 3 * k + 1 / 3 * R[i], k)
        d = np.where(ok, 2 / 3 * d + 1 / 3 * k, d)
        K[i] = np.where(ok, k, np.nan)
        D[i] = np.where(ok, d, np.nan)
    return pd.DataFrame(K, index=close.index, columns=close.columns), pd.DataFrame(D, index=close.index, columns=close.columns)


def _cond_kd_cross_up(p: Panel, c: dict) -> pd.DataFrame:
    """KD 黃金交叉：今日 K>D 且前一個有效日 K≤D（事件日當天為 True）。"""
    k, d = kd(p.high, p.low, p.close)
    return (k > d) & (k.shift(1) <= d.shift(1))


def _cond_close_lt_ma(p: Panel, c: dict) -> pd.DataFrame:
    n = int(c["n"])
    return p.close < sma(p.close, n)


CONDITIONS: dict[str, Callable[[Panel, dict], pd.DataFrame]] = {
    "close_gt_ma": _cond_close_gt_ma, "ma_up": _cond_ma_up, "new_high": _cond_new_high,
    "rsi_gt": _cond_rsi_gt, "rsi_lt": _cond_rsi_lt, "vol_ratio_gt": _cond_vol_ratio_gt, "asof_gt": _cond_asof_gt,
    "matrix": _cond_matrix, "kd_cross_up": _cond_kd_cross_up, "close_lt_ma": _cond_close_lt_ma,
}


def evaluate(spec: dict[str, Any], p: Panel) -> pd.DataFrame:
    """所有條件 AND；任一條件缺值（NaN→False）該格就是 False。"""
    out = p.valid.copy()
    for c in spec.get("conds", []):
        fn = CONDITIONS.get(c["t"])
        if fn is None:
            raise ValueError(f"未知的條件：{c['t']}")
        out = out & fn(p, c).fillna(False).astype(bool)
    return out.fillna(False)
