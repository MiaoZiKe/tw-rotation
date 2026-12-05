"""回測專用價量面板（策略選股頁「回測」用）：還原開高低收＋量＋成交／漲跌停旗標。

為什麼另外產一份，而不是用 tech_bars.json：
  tech_bars 只有最近 260 根收盤、沒有開盤價、最後一根週月季年 K 是「進行中」，拿來回測會前視。
  回測需要：①開盤價（隔日開盤成交）②足夠長的歷史 ③含已下市股（不然是倖存者偏差）④還原價（與 K 線同口徑）。

口徑（跟 docs/site_plan/20261205_策略選股回測規格.md §1、§3.2 一致）：
  - 價格一律 `fundamental.adjust_prices(mode="total")`，不另寫第二套還原。
  - 漲停鎖死／跌停鎖死旗標用「未還原」的開盤與參考價（收盤 − 官方漲跌）判斷：除權息日還原後價格會跳，不能拿來判漲跌停。
  - 還原後單日變動超出 [0.62, 1.6] 倍視為還原失敗（沿用 swing_b_m2 的補救），標異常旗標，引擎會排除含該日的交易並計數。
  - 只用已收完的 K 棒：最後一個日期若是盤中快照（px_source == "mis"）整列丟掉，寧可少一天。
  - 宇宙：非 ETF（00 開頭）、近 20 日平均成交值 ≥ 1,000 萬元的「曾符合者」，逐日旗標；不用今天的名單，所以含下市股。

輸出分片 `site/data/bt/bt_px_<年>.json`：整數（價 ×100）、同日 o/h/l 存成「與收盤的差」、收盤存逐日差分，
單片壓縮後 ≤ 3MB；前端按下「回測」才 lazy 載入，首屏檔完全不受影響。
資料來源都在資料湖（price_daily、dividend_results、dividend_events），沒有新抓的資料，所以不新增資料表；
這份面板是由資料湖「推導」出來的，每次重算，不寫回 data/（遵守絕不覆寫 Parquet）。
"""
from __future__ import annotations

import gzip
import json
import logging
from dataclasses import dataclass
from pathlib import Path

import numpy as np
import pandas as pd

log = logging.getLogger(__name__)

MIN_TV = 1e7                 # 近 20 日平均成交值門檻（元），沿用前端 MIN_TV
ANOM_LO, ANOM_HI = 0.62, 1.6  # 還原後單日變動超出此範圍＝還原失敗（swing_b_m2 同口徑）
LIMIT_UP, LIMIT_DN = 1.099, 0.901   # 鎖死判斷：開盤相對參考價的倍數（規格 §1.2）
SCALE = 1000               # 價 ×1000 取整（12-05 起；×100 取整會讓 JS 與 Python 的價格有可見差異）
TV_UNIT = 1e6              # 近 20 日均成交值以「百萬元」取整存入分片（組合選股排序用）
SHARD_MAX_GZ = 3 * 1024 * 1024
SHARD_SPLIT_GZ = 2 * 1024 * 1024   # 單年壓縮後超過 2MB 就切上下半年：2020／2026 已逼近 3MB（實測約 2.9～3.0MB），再長一點就破上限

# 旗標位元（寫進分片的 f 陣列）
F_LOCK_UP, F_LOCK_DN, F_ANOM, F_NOROW, F_LIQ = 1, 2, 4, 8, 16


@dataclass
class Panel:
    """日期 × 代號 的矩陣（pandas，index＝日期字串、columns＝代號）。沒成交列的格子價格為 NaN。"""
    open: pd.DataFrame
    high: pd.DataFrame
    low: pd.DataFrame
    close: pd.DataFrame
    volume: pd.DataFrame      # 股
    tv20: pd.DataFrame        # 近 20 日平均成交值（元，未還原的真實成交值）
    valid: pd.DataFrame       # 當天有成交列
    lock_up: pd.DataFrame
    lock_dn: pd.DataFrame
    anom: pd.DataFrame
    liq: pd.DataFrame | None = None   # 逐日流動性旗標；有值時引擎用它（分片還原的面板），沒有就用 tv20 ≥ min_tv
    raw_close: pd.DataFrame | None = None   # 未還原收盤（G 批自算本益比／淨值比／殖利率要用真實股價；分片還原的面板沒有）

    @property
    def dates(self) -> pd.Index:
        return self.close.index

    @property
    def codes(self) -> pd.Index:
        return self.close.columns


def _pivot(df: pd.DataFrame, col: str) -> pd.DataFrame:
    return df.pivot(index="date", columns="code", values=col).sort_index()


def build_panel(price_raw: pd.DataFrame, price_adj: pd.DataFrame, start: str | None = None) -> Panel:
    """price_raw：未還原價（已 clean_price）；price_adj：同一份經 adjust_prices(mode="total") 的結果。

    start：只保留此日期（含）之後的列；呼叫端要自己多留暖機（算指標需要）。
    """
    raw = price_raw.copy()
    adj = price_adj.copy()
    for d in (raw, adj):
        d["date"] = d["date"].astype(str).str.slice(0, 10)
        d["code"] = d["code"].astype(str)
    if start:
        raw, adj = raw[raw["date"] >= start], adj[adj["date"] >= start]
    # 最後一天若是盤中快照就丟掉（只用已收完的 K 棒）
    if "px_source" in raw.columns and not raw.empty:
        last = raw["date"].max()
        drop = (raw["date"] == last) & (raw["px_source"] == "mis")
        if drop.any():
            keys = set(zip(raw.loc[drop, "date"], raw.loc[drop, "code"]))
            raw = raw[~drop]
            adj = adj[[(d, c) not in keys for d, c in zip(adj["date"], adj["code"])]]
    # 非 ETF
    raw = raw[~raw["code"].str.startswith("00")]
    adj = adj[adj["code"].isin(set(raw["code"]))]

    O, H, L, C = (_pivot(adj, k) for k in ("open", "high", "low", "close"))
    V = _pivot(adj, "volume") if "volume" in adj else C * np.nan
    ro, rh, rl, rc = (_pivot(raw, k) for k in ("open", "high", "low", "close"))
    chg = _pivot(raw, "change") if "change" in raw else rc * np.nan
    T = _pivot(raw, "turnover") if "turnover" in raw else rc * np.nan
    idx, cols = C.index, C.columns
    ro, rh, rl, rc, chg, T = (x.reindex(index=idx, columns=cols) for x in (ro, rh, rl, rc, chg, T))
    valid = C.notna()

    # 參考價（漲跌停基準）＝官方 收盤 − 漲跌；缺漲跌就退回「前一個有效收盤」
    ref = (rc - chg)
    prev_c = rc.ffill().shift(1)
    ref = ref.where(ref > 0, prev_c)
    lock_up = (ro >= ref * LIMIT_UP) & (ro == rh) & (rh == rl) & valid
    lock_dn = (ro <= ref * LIMIT_DN) & (ro == rh) & (rh == rl) & valid

    # 還原後單日變動異常：以前一個有效還原收盤為基準
    ratio = C / C.ffill().shift(1)
    anom = ((ratio < ANOM_LO) | (ratio > ANOM_HI)) & valid

    tv20 = T.rolling(20, min_periods=10).mean()
    return Panel(open=O, high=H, low=L, close=C, volume=V, tv20=tv20, valid=valid,
                 lock_up=lock_up.fillna(False), lock_dn=lock_dn.fillna(False), anom=anom.fillna(False), raw_close=rc)


# ------------------------------------------------------------------ 分片輸出
def _enc_code(p: Panel, j: int, i0: int, i1: int) -> dict | None:
    """把一檔在 [i0, i1) 內的資料編成整數陣列；沒有任何成交列則回 None。"""
    v = p.valid.iloc[i0:i1, j].to_numpy()
    if not v.any():
        return None
    first, last = int(np.argmax(v)), int(len(v) - 1 - np.argmax(v[::-1]))
    sl = slice(i0 + first, i0 + last + 1)
    c = p.close.iloc[sl, j].ffill().to_numpy()
    o = p.open.iloc[sl, j].to_numpy()
    h = p.high.iloc[sl, j].to_numpy()
    l = p.low.iloc[sl, j].to_numpy()  # noqa: E741
    ok = p.valid.iloc[sl, j].to_numpy()
    liq = (p.tv20.iloc[sl, j].to_numpy() >= MIN_TV)
    ci = np.rint(c * SCALE).astype(np.int64)
    oi = np.where(ok, np.rint(np.nan_to_num(o) * SCALE).astype(np.int64) - ci, 0)
    hi = np.where(ok, np.rint(np.nan_to_num(h) * SCALE).astype(np.int64) - ci, 0)
    li = np.where(ok, np.rint(np.nan_to_num(l) * SCALE).astype(np.int64) - ci, 0)
    vol = np.where(ok, np.rint(np.nan_to_num(p.volume.iloc[sl, j].to_numpy()) / 1000), 0).astype(np.int64)  # 張
    f = (p.lock_up.iloc[sl, j].to_numpy().astype(int) * F_LOCK_UP
         + p.lock_dn.iloc[sl, j].to_numpy().astype(int) * F_LOCK_DN
         + p.anom.iloc[sl, j].to_numpy().astype(int) * F_ANOM
         + (~ok).astype(int) * F_NOROW + liq.astype(int) * F_LIQ)
    dc = np.diff(ci, prepend=0)
    tq = np.where(ok, np.rint(np.nan_to_num(p.tv20.iloc[sl, j].to_numpy()) / TV_UNIT), 0).astype(np.int64)
    return {"i": first, "c": dc.tolist(), "t": tq.tolist(), "o": oi.tolist(), "h": hi.tolist(), "l": li.tolist(),
            "v": vol.tolist(), "f": f.tolist(), "_liq": bool(liq.any())}


def shard_payload(p: Panel, year: int, half: int = 0) -> dict:
    """某一年的分片：日期軸＋各檔（該年內曾通過流動性門檻者；含已下市）。

    half＝1／2 時只取上／下半年（單片壓縮後超過 3MB 的退路，規格 §3.2）。
    """
    ds = np.array([str(d) for d in p.dates])
    m = np.array([d.startswith(str(year)) and (half == 0 or (d[5:7] <= "06") == (half == 1)) for d in ds])
    if not m.any():
        return {}
    i0, i1 = int(np.argmax(m)), int(len(m) - np.argmax(m[::-1]))
    codes = {}
    for j, code in enumerate(p.codes):
        e = _enc_code(p, j, i0, i1)
        if e is None or not e.pop("_liq"):
            continue
        codes[str(code)] = e
    return {"v": 1, "scale": SCALE, "year": year, "half": half, "dates": ds[i0:i1].tolist(), "codes": codes,
            "flags": {"lock_up": F_LOCK_UP, "lock_dn": F_LOCK_DN, "anom": F_ANOM, "norow": F_NOROW, "liq": F_LIQ}}


def write_shards(p: Panel, out_dir: Path, years: list[int] | None = None) -> list[dict]:
    """寫分片並回傳 [{file, years, raw_kb, gz_kb, codes}]；任何一片壓縮後超過 3MB 會 log 警告（不中斷）。"""
    out_dir.mkdir(parents=True, exist_ok=True)
    ys = years or sorted({int(str(d)[:4]) for d in p.dates})
    for old in out_dir.glob("bt_px_*.json"):      # 切法每天可能不同（整年↔上下半年），舊檔留著前端會雙載、日期重疊
        old.unlink()
    info = []
    for y in ys:
        pay = shard_payload(p, y)
        if not pay:
            continue
        t = json.dumps(pay, separators=(",", ":"))
        parts = [(0, pay, t)]
        if len(gzip.compress(t.encode(), 6)) > SHARD_SPLIT_GZ:
            log.info("回測分片 %d 壓縮後超過 %d KB，改半年分片", y, SHARD_SPLIT_GZ // 1024)
            parts = []
            for half in (1, 2):
                ph = shard_payload(p, y, half)
                if ph:
                    parts.append((half, ph, json.dumps(ph, separators=(",", ":"))))
        for half, ph, th in parts:
            name = f"bt_px_{y}.json" if half == 0 else f"bt_px_{y}h{half}.json"
            (out_dir / name).write_text(th, encoding="utf-8")
            gz = len(gzip.compress(th.encode(), 6))
            info.append({"file": name, "year": y, "half": half, "raw_kb": round(len(th) / 1024), "gz_kb": round(gz / 1024),
                         "codes": len(ph["codes"]), "days": len(ph["dates"])})
            log.info("寫出 %s（%d KB，壓縮後 %d KB，%d 檔）", name, info[-1]["raw_kb"], info[-1]["gz_kb"], len(ph["codes"]))
    (out_dir / "bt_manifest.json").write_text(json.dumps({"v": 1, "scale": SCALE, "asof": str(p.dates[-1]) if len(p.dates) else "", "shards": info}, separators=(",", ":")),
                                              encoding="utf-8")
    return info


def write_bench(series: pd.Series, out_dir: Path, code: str = "0050") -> None:
    """基準（0050 還原收盤，total 口徑）：日期＋收盤。面板排除 ETF，所以另存一個小檔給「對比 0050」用。"""
    s = series.dropna().sort_index()
    s = s[s.index >= "2019-01-01"]
    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / "bt_bench.json").write_text(json.dumps({"v": 1, "code": code, "dates": [str(d) for d in s.index],
                                                       "c": [round(float(x), 4) for x in s.to_numpy()]}, separators=(",", ":")), encoding="utf-8")


def build_from_lake(start: str = "2020-01-01", out_dir: Path | None = None) -> list[dict]:
    """從資料湖組面板並寫分片（build_payload 與手動驗證共用）。"""
    from .. import config
    from ..util import store
    from . import fundamental
    price = fundamental.clean_price(store.read("price_daily"))
    actions = fundamental.corporate_actions(price, store.read("dividend_results"), store.read("dividend_events"))
    adj = fundamental.adjust_prices(price, actions, mode="total")
    p = build_panel(price, adj, start=start)
    out = out_dir or (config.SITE_DATA / "bt")
    b50 = adj[adj["code"].astype(str) == "0050"]
    if not b50.empty:
        write_bench(pd.Series(b50["close"].to_numpy(), index=b50["date"].astype(str).str.slice(0, 10).to_numpy()), out)
    info = write_shards(p, out)
    from . import bt_hist          # 基本面／籌碼面歷史面板（F 批）：要在 write_shards 之後，它會把 hist 摘要併進同一份 manifest
    bt_hist.write_from_lake(p, out)
    return info


def panel_from_shards(shards: list[dict]) -> Panel:
    """把分片（依日期由舊到新）還原成 Panel。JS 端 bt_core.js 的 decode 做同樣的事，所以兩邊吃到的是同一批數字
    （價格＝整數 ÷ scale，兩邊都是 IEEE 雙精度除法，位元相同），Python／JS 引擎對帳才能做到差異 0。"""
    dates: list[str] = []
    off = []
    for sh in shards:
        off.append(len(dates))
        dates += sh["dates"]
    D = len(dates)
    codes = sorted({c for sh in shards for c in sh["codes"]})
    cidx = {c: i for i, c in enumerate(codes)}
    N = len(codes)
    O, H, L, C = (np.full((D, N), np.nan) for _ in range(4))
    TV = np.zeros((D, N))
    VOL = np.zeros((D, N))
    F = np.full((D, N), F_NOROW, dtype=np.int64)
    for si, sh in enumerate(shards):
        sc = sh["scale"]
        for code, e in sh["codes"].items():
            j, n, b = cidx[code], len(e["c"]), off[si] + e["i"]
            c = np.cumsum(np.array(e["c"], dtype=np.int64))
            f = np.array(e["f"], dtype=np.int64)
            ok = (f & F_NOROW) == 0
            sl = slice(b, b + n)
            F[sl, j] = f
            TV[sl, j] = np.array(e["t"], dtype=np.int64) * TV_UNIT
            VOL[sl, j] = np.array(e["v"], dtype=np.float64)       # 張；與 JS decode 的 a.v 同一批數字
            C[sl, j] = np.where(ok, c / sc, np.nan)
            O[sl, j] = np.where(ok, (c + np.array(e["o"], dtype=np.int64)) / sc, np.nan)
            H[sl, j] = np.where(ok, (c + np.array(e["h"], dtype=np.int64)) / sc, np.nan)
            L[sl, j] = np.where(ok, (c + np.array(e["l"], dtype=np.int64)) / sc, np.nan)

    def df(a):
        return pd.DataFrame(a, index=dates, columns=codes)
    valid = (F & F_NOROW) == 0
    return Panel(open=df(O), high=df(H), low=df(L), close=df(C), volume=df(VOL),
                 tv20=df(TV), valid=df(valid), lock_up=df((F & F_LOCK_UP) > 0), lock_dn=df((F & F_LOCK_DN) > 0),
                 anom=df((F & F_ANOM) > 0), liq=df((F & F_LIQ) > 0))
