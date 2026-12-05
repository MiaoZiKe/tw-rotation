"""回測引擎（策略選股頁「回測」）。純函式，不碰檔案、不碰網路。

> 免責：歷史模擬，扣除成本；過去績效不代表未來；不構成投資建議，不下單。

不可妥協的口徑（docs/site_plan/20261205_策略選股回測規格.md §1）：
  1. 訊號 t 日收盤後產生，**t+1 日開盤價成交**；任何地方都不會用 t 日收盤價進場。
  2. 邊緣觸發：條件由「不成立」轉「成立」的那天才是訊號；回測起始日當天已成立的不追。
  3. 成本：手續費 0.1425%（買賣各一次，可選折扣）、證交稅 0.3%（只賣出）、滑價單邊（預設 0，留開關）。
  4. 成交假設：隔日開盤漲停鎖死→買不到（訊號作廢並計數）；無成交列→順延最多 5 個交易日；跌停鎖死→賣不掉順延。
  5. 停損停利同日都碰到→一律先停損（保守）；跳空以開盤價成交。
  6. 還原後單日變動異常（還原失敗）的交易排除並計數，不默默吞掉。
  7. 資料起始日晚於回測起始日→拒絕執行（BacktestRefused），不靜默回傳假結果。

兩種視角：逐筆統計（每個訊號都成交、獨立計報酬）與組合淨值（等權、最多 N 檔、同日依 20 日均成交值由大到小）。
不提供任何「自動找最佳參數」。
"""
from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any

import numpy as np
import pandas as pd

from .bt_panel import Panel

MAX_ENTRY_DELAY = 5          # 隔日無成交列時，最多順延幾個交易日進場
# 「前後兩段分開看」（規格 §6、批 5；walk-forward 的最簡版，不自動找參數）：交易日前 2/3 與後 1/3 各報一次績效。
# 門檻是工程預設、不是調出來的：兩段年化報酬差超過 20 個百分點就亮警示；任一段不足 180 天，年化不比較（只給累計）。
SPLIT_FRAC_NUM, SPLIT_FRAC_DEN = 2, 3
SPLIT_WARN_GAP = 0.20
SPLIT_MIN_DAYS = 180
SPLIT_WARN_TEXT = "前後兩段年化報酬相差超過 20 個百分點：這套規則的結果可能只靠特定盤勢，不宜只看整段平均"
SPLIT_SHORT_TEXT = "期間太短（任一段不足 180 天），年化報酬不比較，只看累計報酬"


class BacktestRefused(Exception):
    """資料不足以誠實回測（例如條件所需歷史晚於回測起始日）。"""


@dataclass
class BTConfig:
    start: str
    end: str | None = None
    fee: float = 0.001425          # 手續費（買賣各一次）
    fee_discount: float = 1.0      # 6 折＝0.6
    tax: float = 0.003             # 證交稅，只賣出
    slip: float = 0.001            # 單邊滑價 0.1%（Andy 12-05 拍板預設開）；設 0 可關閉對照
    exit_on_cond: bool = True      # 條件轉為不成立→隔日開盤出
    fixed_days: int | None = None  # 固定持有 N 個交易日（與上者並用取先到）
    stop: float | None = None      # 停損比例（0.08＝跌 8%）
    take: float | None = None      # 停利比例
    max_hold: int | None = 60      # 最長持有交易日
    max_pos: int | None = 10       # 組合最多同時持有（Andy 12-05：預設 10、可調 3～30）；None＝不限（每筆占 1/20）
    unlimited_weight: float = 1 / 20
    min_tv: float = 1e7            # 進場當日近 20 日均成交值門檻
    initial: float = 100.0
    data_from: str | None = None   # 面板（含條件所需歷史）可用的最早日期；晚於 start 就拒絕

    def __post_init__(self) -> None:
        if self.max_pos is not None and not 3 <= self.max_pos <= 30:
            raise BacktestRefused("最多同時持有檔數可調範圍為 3～30")

    @property
    def fee_eff(self) -> float:
        return self.fee * self.fee_discount


@dataclass
class BTResult:
    trades: pd.DataFrame
    equity: pd.Series
    summary: dict[str, Any]
    stats: dict[str, int] = field(default_factory=dict)   # 買不到、資料異常…等計數


# ------------------------------------------------------------------ 成本
def net_return(entry_raw: float, exit_raw: float, cfg: BTConfig) -> dict[str, float]:
    """一筆交易的淨報酬與成本拆解（以投入 1 元為基準）。"""
    f, tax, s = cfg.fee_eff, cfg.tax, cfg.slip
    fill_in = entry_raw * (1 + s)
    fill_out = exit_raw * (1 - s)
    units = 1.0 / (fill_in * (1 + f))
    proceeds = units * fill_out * (1 - f - tax)
    return {
        "gross": exit_raw / entry_raw - 1,
        "net": proceeds - 1,
        "fee": f + f * units * fill_out,
        "tax": tax * units * fill_out,
        "slip": units * (fill_in - entry_raw) + units * (exit_raw - fill_out),
        "fill_in": fill_in, "fill_out": fill_out,
    }


# ------------------------------------------------------------------ 單檔逐筆
def _simulate_code(j: int, a: dict, cfg: BTConfig, t0: int, t1: int, stats: dict) -> list[dict]:
    O, H, L, C = a["o"][:, j], a["h"][:, j], a["l"][:, j], a["c"][:, j]
    valid, lup, ldn, anom = a["valid"][:, j], a["lup"][:, j], a["ldn"][:, j], a["anom"][:, j]
    cond, tv, xc, liq = a["cond"][:, j], a["tv"][:, j], a["xcond"][:, j], a["liq"][:, j]
    T = len(O)
    vidx = np.flatnonzero(valid)
    if len(vidx) == 0:
        return []
    last_valid = int(vidx[-1])
    delisted = bool(a["delisted"][j])
    # 邊緣觸發：t0 當天不產生訊號（期初已成立不追）
    prev = np.concatenate([[True], cond[:-1]])
    edge = cond & ~prev
    edge[: t0 + 1] = False
    trades: list[dict] = []
    busy_until = -1
    for t in np.flatnonzero(edge):
        if t < busy_until:
            continue                       # 還在持有中，訊號不重複進場
        if not valid[t] or not liq[t]:
            stats["illiquid"] += 1
            continue
        e = t + 1
        while e < T and not valid[e] and e - t <= MAX_ENTRY_DELAY:
            e += 1
        if e >= T or not valid[e]:
            stats["no_fill_window"] += 1   # 訊號在最後一天（來不及成交）或停牌太久
            continue
        if lup[e]:
            stats["limit_up_miss"] += 1    # 漲停鎖死買不到
            continue
        entry_raw = float(O[e])
        stop_px = entry_raw * (1 - cfg.stop) if cfg.stop else None
        take_px = entry_raw * (1 + cfg.take) if cfg.take else None
        pend: str | None = None
        pend_sig = -1
        d = e
        exit_idx, exit_raw, reason, status = -1, np.nan, "", "closed"
        while True:
            if d >= T:
                break
            if d > last_valid and delisted:
                exit_idx, exit_raw, reason = last_valid, float(C[last_valid]), "delist"
                break
            if not valid[d]:
                d += 1
                continue
            if pend is not None:
                if ldn[d]:
                    d += 1
                    continue               # 跌停鎖死賣不掉，順延
                exit_idx, exit_raw, reason = d, float(O[d]), pend
                break
            hit_stop = hit_take = False
            if (stop_px is not None or take_px is not None) and not ldn[d]:
                if stop_px is not None and L[d] <= stop_px:
                    hit_stop = True
                if take_px is not None and H[d] >= take_px:
                    hit_take = True
            elif stop_px is not None and ldn[d] and L[d] <= stop_px:
                pend, pend_sig = "stop", d      # 跌停鎖死：隔日開盤才賣得掉
            if hit_stop:                          # 同日兩者都碰到→先停損（保守）
                px = float(O[d]) if (d > e and O[d] <= stop_px) else stop_px
                exit_idx, exit_raw, reason = d, px, "stop"
                break
            if hit_take:
                px = float(O[d]) if (d > e and O[d] >= take_px) else take_px
                exit_idx, exit_raw, reason = d, px, "take"
                break
            if pend is None:
                held = d - e + 1
                if cfg.exit_on_cond and xc[d]:
                    pend, pend_sig = "cond", d
                elif cfg.fixed_days and held >= cfg.fixed_days:
                    pend, pend_sig = "fixed", d
                elif cfg.max_hold and held >= cfg.max_hold:
                    pend, pend_sig = "maxhold", d
            d += 1
        if exit_idx < 0:                          # 資料結束仍持有：以最後一個有效收盤盯市
            exit_idx = min(last_valid, T - 1)
            exit_raw, reason, status = float(C[exit_idx]), "open_end", "open"
        if np.any(anom[e: exit_idx + 1]):
            stats["anomaly_excluded"] += 1
            busy_until = exit_idx
            continue
        intraday = reason in ("stop", "take", "delist", "open_end")
        hi_end = exit_idx + 1 if intraday else exit_idx
        lows = L[e:hi_end][valid[e:hi_end]]
        highs = H[e:hi_end][valid[e:hi_end]]
        r = net_return(entry_raw, exit_raw, cfg)
        trades.append({
            "code": a["codes"][j], "signal_idx": int(t), "entry_idx": int(e), "exit_idx": int(exit_idx),
            "entry_px": r["fill_in"], "exit_px": r["fill_out"], "entry_raw": entry_raw, "exit_raw": exit_raw,
            "reason": reason, "status": status, "hold_days": int(exit_idx - e),
            "gross": r["gross"], "fee": r["fee"], "tax": r["tax"], "slip": r["slip"], "net": r["net"],
            "mae": float(lows.min() / entry_raw - 1) if len(lows) else 0.0,
            "mfe": float(highs.max() / entry_raw - 1) if len(highs) else 0.0,
            "tv": float(tv[t]), "intraday_exit": intraday,
        })
        busy_until = exit_idx
    return trades


# ------------------------------------------------------------------ 組合淨值
def _portfolio(trades: pd.DataFrame, a: dict, cfg: BTConfig, t0: int, t1: int) -> tuple[pd.Series, pd.DataFrame, pd.Series]:
    """回傳 (淨值, 被選中的交易, 持股比例)。"""
    C = a["c"]
    cc = pd.DataFrame(C).ffill().to_numpy()      # 盯市用：停牌日沿用前一有效收盤
    dates = a["dates"]
    by_entry: dict[int, list[int]] = {}
    for k, tr in enumerate(trades.itertuples()):
        by_entry.setdefault(tr.entry_idx, []).append(k)
    cash = cfg.initial
    pos: dict[int, dict] = {}                    # trade 位置 → {col, units, alloc}
    chosen: list[int] = []
    eq, inv = [], []
    cidx = {c: i for i, c in enumerate(a["codes"])}
    exits_open: dict[int, list[int]] = {}
    exits_intra: dict[int, list[int]] = {}
    for k, tr in enumerate(trades.itertuples()):
        (exits_intra if tr.intraday_exit else exits_open).setdefault(tr.exit_idx, []).append(k)
    for d in range(t0, t1):
        # 1) 開盤先出（釋出資金與空位）
        for k in exits_open.get(d, []):
            if k in pos:
                cash += pos[k]["alloc"] * (1 + trades.net.iloc[k])
                del pos[k]
        # 2) 開盤進場：同日依 20 日均成交值由大到小
        cand = sorted(by_entry.get(d, []), key=lambda k: -trades.tv.iloc[k])
        # 每檔占「進場前一日收盤淨值」的 1/N；當天所有進場共用同一個基準，不因先買的先扣手續費而不公平
        equity_prev = cash + sum(p["units"] * cc[max(d - 1, 0), p["col"]] for p in pos.values())
        for k in cand:
            if cfg.max_pos is not None and len(pos) >= cfg.max_pos:
                break
            w = (1 / cfg.max_pos) if cfg.max_pos else cfg.unlimited_weight
            alloc = min(w * equity_prev, cash)
            if alloc <= 1e-9:
                continue
            tr = trades.iloc[k]
            units = alloc / (tr.entry_px * (1 + cfg.fee_eff))
            pos[k] = {"col": cidx[tr.code], "units": units, "alloc": alloc}
            cash -= alloc
            chosen.append(k)
        # 3) 盤中出（停損停利、下市、期末不出）
        for k in exits_intra.get(d, []):
            if k in pos and trades.status.iloc[k] == "closed":
                cash += pos[k]["alloc"] * (1 + trades.net.iloc[k])
                del pos[k]
        mv = sum(p["units"] * cc[d, p["col"]] for p in pos.values())
        eq.append(cash + mv)
        inv.append(mv / (cash + mv) if cash + mv else 0.0)
    idx = pd.Index(dates[t0:t1])
    return pd.Series(eq, index=idx), trades.iloc[sorted(chosen)].reset_index(drop=True), pd.Series(inv, index=idx)


def _mdd(eq: pd.Series) -> dict[str, Any]:
    if eq.empty:
        return {"mdd": 0.0, "peak": None, "trough": None, "recover": None}
    peak = eq.cummax()
    dd = eq / peak - 1
    tr = dd.idxmin()
    pk = eq.loc[:tr].idxmax()
    after = eq.loc[tr:]
    rec = after[after >= eq.loc[pk]]
    return {"mdd": float(dd.min()), "peak": pk, "trough": tr, "recover": rec.index[0] if len(rec) else None}


# ------------------------------------------------------------------ 主流程
def run_backtest(panel: Panel, cond: pd.DataFrame, cfg: BTConfig, bench: pd.Series | None = None,
                 exit_cond: pd.DataFrame | None = None) -> BTResult:
    """panel：還原價面板；cond：與 panel 同形的布林矩陣（日期 × 代號，AND 後的條件組合）。

    exit_cond：出場訊號矩陣（True＝收盤後觸發、隔日開盤出）；不給＝「進場條件不成立」就出場。
    bench：基準（例 0050 還原收盤）；用來算同期買進持有與每筆交易當時的大盤區間報酬。
    """
    dates = [str(d) for d in panel.dates]
    start = cfg.start
    if cfg.data_from and cfg.data_from > start:
        raise BacktestRefused(f"資料自 {cfg.data_from} 起才有，晚於回測起始日 {start}，不能回測")
    t0 = next((i for i, d in enumerate(dates) if d >= start), None)
    if t0 is None:
        raise BacktestRefused("回測起始日晚於所有資料")
    t1 = len(dates) if not cfg.end else sum(1 for d in dates if d <= cfg.end)
    if t1 - t0 < 2:
        raise BacktestRefused("回測期間太短")
    cond = cond.reindex(index=panel.dates, columns=panel.codes).fillna(False).astype(bool)
    xcond = (~cond) if exit_cond is None else exit_cond.reindex(index=panel.dates, columns=panel.codes).fillna(False).astype(bool)
    codes = [str(c) for c in panel.codes]
    nonetf = np.array([not c.startswith("00") for c in codes])
    # 下市判斷用「完整面板」：最後一筆成交列距面板最後一天超過 5 個交易日＝下市（不是停牌）
    vfull = panel.valid.to_numpy(bool)
    lastv = np.where(vfull.any(axis=0), len(vfull) - 1 - np.argmax(vfull[::-1], axis=0), -1)
    sl = slice(0, t1)                          # cfg.end 之後的資料一律不看
    dates = dates[:t1]
    a = {
        "dates": dates, "codes": codes, "delisted": lastv < len(vfull) - 1 - MAX_ENTRY_DELAY,
        "o": panel.open.to_numpy(float)[sl], "h": panel.high.to_numpy(float)[sl], "l": panel.low.to_numpy(float)[sl],
        "c": panel.close.to_numpy(float)[sl], "valid": vfull[sl],
        "lup": panel.lock_up.to_numpy(bool)[sl], "ldn": panel.lock_dn.to_numpy(bool)[sl],
        "anom": panel.anom.to_numpy(bool)[sl], "cond": (cond.to_numpy(bool) & nonetf[None, :])[sl],
        "tv": panel.tv20.to_numpy(float)[sl],
        "xcond": xcond.to_numpy(bool)[sl],
        "liq": (panel.liq.to_numpy(bool) if panel.liq is not None else (panel.tv20.to_numpy(float) >= cfg.min_tv))[sl],
    }
    stats = {"illiquid": 0, "no_fill_window": 0, "limit_up_miss": 0, "anomaly_excluded": 0}
    rows: list[dict] = []
    has_sig = np.flatnonzero(a["cond"][t0:t1].any(axis=0))
    for j in has_sig:
        rows += _simulate_code(int(j), a, cfg, t0, t1, stats)
    cols = ["code", "signal_idx", "entry_idx", "exit_idx", "entry_px", "exit_px", "entry_raw", "exit_raw", "reason",
            "status", "hold_days", "gross", "fee", "tax", "slip", "net", "mae", "mfe", "tv", "intraday_exit"]
    allt = pd.DataFrame(rows, columns=cols)
    if not allt.empty:
        allt = allt.sort_values(["entry_idx", "code"], kind="stable").reset_index(drop=True)
    eq, picked, inv = _portfolio(allt, a, cfg, t0, t1)
    stats["portfolio_skipped"] = int(len(allt) - len(picked))

    def _fmt(df: pd.DataFrame) -> pd.DataFrame:
        if df.empty:
            return df.assign(signal_date=[], entry_date=[], exit_date=[])
        d = df.copy()
        for k in ("signal", "entry", "exit"):
            d[f"{k}_date"] = [dates[i] for i in d[f"{k}_idx"]]
        return d
    allt, picked = _fmt(allt), _fmt(picked)
    summary = summarize(allt, picked, eq, inv, cfg, bench, stats, dates)
    return BTResult(trades=allt, equity=eq, summary=summary, stats=stats)


def split_segments(allt: pd.DataFrame, eq: pd.Series, cfg: BTConfig) -> dict[str, Any] | None:
    """前後兩段分開看：把**同一次**回測依交易日切成前 2/3、後 1/3，各算勝率、累計、年化、最大回撤、交易數。
    不重跑、不重新找參數（只是把已經算好的淨值曲線與交易切兩半）；交易以進場日歸段，進場日 ≥ 後段第一天者算後段。
    後段淨值以前段最後一天為起點接續，所以兩段累計相乘＝整段累計。與 site/bt/bt_run.js 的 splitSegments 逐行對應（tests 對帳）。"""
    n = len(eq)
    k = n * SPLIT_FRAC_NUM // SPLIT_FRAC_DEN
    if n < 4 or k < 2 or n - k < 2:
        return None
    idx = [str(i)[:10] for i in eq.index]
    v = [float(x) for x in eq.to_numpy()]
    cut = idx[k]

    def span(a: str, b: str) -> int:
        return (pd.Timestamp(b) - pd.Timestamp(a)).days

    def mdd(xs: list[float]) -> float:
        peak, m = -np.inf, 0.0
        for x in xs:
            peak = max(peak, x)
            m = min(m, x / peak - 1)
        return m

    def seg(xs: list[float], base: float, d0: str, d1: str, trades: pd.DataFrame) -> dict[str, Any]:
        days = span(d0, d1)
        r = trades.net if len(trades) else pd.Series(dtype=float)
        nn = int(len(r))
        return {"start": d0, "end": d1, "days": days, "n_closed": nn,
                "win_rate": float((r > 0).mean()) if nn >= 10 else None,
                "avg_ret": float(r.mean()) if nn else None,
                "cum_ret": xs[-1] / base - 1,
                "annual": float((xs[-1] / base) ** (365 / days) - 1) if days >= SPLIT_MIN_DAYS else None,
                "mdd": mdd(xs)}
    done = allt[allt.status == "closed"] if not allt.empty else allt
    first = done[done.entry_date < cut] if len(done) else done
    second = done[done.entry_date >= cut] if len(done) else done
    a = seg(v[:k], cfg.initial, idx[0], idx[k - 1], first)
    b = seg(v[k - 1:], v[k - 1], idx[k - 1], idx[-1], second)
    comparable = a["annual"] is not None and b["annual"] is not None
    gap = abs(a["annual"] - b["annual"]) if comparable else None
    warn = bool(comparable and gap > SPLIT_WARN_GAP)
    return {"cut": cut, "frac": [SPLIT_FRAC_NUM, SPLIT_FRAC_DEN], "first": a, "second": b, "comparable": comparable,
            "gap": gap, "warn": warn, "thin": bool(a["n_closed"] < 10 or b["n_closed"] < 10),
            "note": SPLIT_WARN_TEXT if warn else ("" if comparable else SPLIT_SHORT_TEXT)}


def summarize(allt: pd.DataFrame, picked: pd.DataFrame, eq: pd.Series, inv: pd.Series, cfg: BTConfig,
              bench: pd.Series | None, stats: dict, dates: list[str]) -> dict[str, Any]:
    done = allt[allt.status == "closed"] if not allt.empty else allt
    n = len(done)
    s: dict[str, Any] = {"n_closed": n, "n_open": int((allt.status == "open").sum()) if not allt.empty else 0,
                         "n_portfolio": len(picked)}
    s["sample_note"] = "樣本不足" if n < 10 else ("樣本偏少，勝率不具代表性" if n < 30 else "")
    if n:
        r = done.net
        win, lose = r[r > 0], r[r <= 0]
        s["win_rate"] = float((r > 0).mean()) if n >= 10 else None
        s["avg_ret"], s["median_ret"] = float(r.mean()), float(r.median())
        s["payoff"] = float(win.mean() / abs(lose.mean())) if len(win) and len(lose) and lose.mean() != 0 else None
        s["profit_factor"] = float(win.sum() / abs(lose.sum())) if len(lose) and lose.sum() != 0 else None
        s["avg_hold"], s["median_hold"] = float(done.hold_days.mean()), float(done.hold_days.median())
        s["avg_mae"] = float(done.mae.mean())
        worst = done.nsmallest(5, "net")
        bd = bench.copy() if bench is not None else None
        if bd is not None:
            bd.index = [str(i)[:10] for i in bd.index]
        w = []
        for t in worst.itertuples():
            mkt = None
            if bd is not None:
                b0 = bd.reindex([t.entry_date]).iloc[0] if t.entry_date in bd.index else None
                b1 = bd.reindex([t.exit_date]).iloc[0] if t.exit_date in bd.index else None
                mkt = float(b1 / b0 - 1) if b0 and b1 and not np.isnan(b0) and not np.isnan(b1) else None
            w.append({"code": t.code, "entry_date": t.entry_date, "exit_date": t.exit_date, "net": float(t.net),
                      "reason": t.reason, "market_ret": mkt})
        s["worst5"] = w
    if len(eq):
        s["cum_ret"] = float(eq.iloc[-1] / cfg.initial - 1)
        days = (pd.Timestamp(eq.index[-1]) - pd.Timestamp(eq.index[0])).days
        s["period_days"] = int(days)
        s["annual"] = float((eq.iloc[-1] / cfg.initial) ** (365 / days) - 1) if days >= 180 else None
        s.update(_mdd(eq))
        s["utilization"] = float(inv.mean())
        s["split"] = split_segments(allt, eq, cfg)
    if bench is not None and len(eq):
        b = bench.copy()
        b.index = [str(i)[:10] for i in b.index]
        b = b.reindex(eq.index).ffill().dropna()
        if len(b) > 1:
            s["bench_cum"] = float(b.iloc[-1] / b.iloc[0] - 1)
            s["bench_mdd"] = _mdd(b)["mdd"]
            if "cum_ret" in s:
                s["excess"] = s["cum_ret"] - s["bench_cum"]
    s["stats"] = dict(stats)
    return s
