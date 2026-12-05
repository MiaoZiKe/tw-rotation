"""回測用「基本面／籌碼面」歷史面板（策略選股頁「回測」F 批，規格 §3.4、批 4）。

為什麼要另外一份：選股頁今天的名單用「現在」的 explore.json／fundamental.json 算，只有最新值；
回測要的是「每一個交易日當時已經知道的值」。這裡把資料湖的歷史推導成 as-of 面板，並且**每一筆都標上可用日**，
引擎在 t 日只能看到「可用日 ≤ t」的資料（收盤後產生訊號、隔日開盤成交，與技術面同一條紅線）。

可用日（寧可晚用，不可偷看）：
  - 月營收：次月 10 日（法定申報期限）；資料湖的 announce_date 若比法定期限晚，取較晚者。
  - 季報／年報（Q4＝年報）：法定期限 Q1 5/15、Q2 8/14、Q3 11/14、Q4 隔年 3/31（config.FINANCIAL_DEADLINES、
    fundamental.statutory_available）；announce_date 比法定期限晚時取較晚者，比較早時**仍用法定期限**（不因為早公布就提早用）。
    實測資料湖 announce_date 目前全等於法定期限（沒有真實公告日），所以實際上就是法定期限；這個規則是為了日後補到真實公告日時不必改引擎。
  - 三大法人、融資融券：交易日當天收盤後公布（盤後資料，signal 在當日收盤後產生、隔日開盤成交，不前視）。
  - 可用日當天就能用（t ＝ 可用日 → 用得到），前一天用不到。可用日若不是交易日，順延到下一個交易日自然生效。

資料來源都在資料湖（inst_daily、margin_daily、revenue_monthly、financial_q、balance_q），沒有新抓的資料；
推導結果每次重算、寫到 site/data/bt/，不寫回 data/（絕不覆寫 Parquet）。

這份檔與 site/bt/bt_hist.js 逐行對應（as-of 對齊、連買天數、融資變化…算術順序一致，tests/test_backtest_hist.py 逐格對帳）。
重的推導（月營收連續年增、創高、近四季合計、ROE…）只在這裡做一次，JS 只做「查 as-of 那一列＋比門檻」，兩邊不會各算各的。

定義（與選股頁今日名單同口徑，欄位代號同 site/strategy_params.js 的 FIELDS）：
  bd 三大法人合計（inst_total）連續淨買超天數｜td 投信連續買超｜fd 外資（foreign_total）連續淨買超｜ftd 外資＋投信同日都買超的連續天數
    連買從該日往回數；沒有法人資料列的日子（停牌）不中斷也不計入；該日自己沒有資料列＝條件算不出來（不成立）。
  mg5 融資餘額 5 個交易日變化 %（5 日前餘額 < 100 張不算）｜ssr 券資比＝融券餘額÷融資餘額×100（融資餘額 ≤ 0 不算）｜sbal 融券餘額（張）
  r5 股價 5 日漲跌（用技術面的 ret_n 同一套算）
  ry 月營收年增（2 月用 1+2 月合併，同 fundamental.revenue_momentum 的 yoy_adj）｜rs 連續年增月數｜rec 當月營收創「截至當月」歷史新高｜rm 月增
  gm 最新一季毛利率｜eps_pos 近四季合計 EPS > 0（四季要連續，否則算不出來）｜debt 負債比（最近一季）｜roe 近四季淨利 ÷ 母公司權益（兩邊各取當時最新一季，同 fundamental.valuation；
  事件日為任一邊新資料的可用日）。
G 批新增（自算估值與除權息，口徑全文見 val_wide）：
  pe 本益比＝當日未還原收盤 ÷ 近四季 EPS 合計（財報法定可用日後；EPS ≤ 0 → 算不出來＝不符合）｜pb＝收盤 ÷ 最近一季每股淨值（BPS，同法定可用日）
  dy 近 12 個月現金殖利率＝近 365 天內「已除息」的現金股利合計 ÷ 收盤 ×100｜dv 連續配現金股利年數（由去年往回數，今年不算，同今日名單）
  exd 距下次除權息日＝公告日 ≤ 當日 ≤ 除權息日的事件中最近的一個（日曆天；0＝當日除權息；公告日缺值的事件不用）。
  這組由 Python 逐日預先算好成 bt_val_<年>.json（價格是未還原收盤，不能由網頁端用還原價重算），網頁端只查值＋比門檻；
  EPS、BPS、股利都是「當時公布的數字」，沒有做配股的股本調整（與今日名單的自算口徑略有差異，頁面要標「本站自算，與官方公布值略有差異」）。
不能回測（反灰附原因）：集保大戶（只累積約 12 週）、新聞／重訊／法說／處置注意（2026-09 起）、題材熱度（當日快照）、
  本益比歷史位置（pepct，要逐季重建自身歷史本益比）。
"""
from __future__ import annotations

import gzip
import json
import logging
import math
import re
from datetime import date
from pathlib import Path

import numpy as np
import pandas as pd

from . import bt_panel as BP

log = logging.getLogger(__name__)

NAN = float("nan")
EPOCH = date(1970, 1, 1)
KEEP_DAYS = 150          # 面板第一天往前多留幾天的列（外加每檔「最後一列在這之前」的那一筆），as-of 才接得起來
MG_N = 5
MG_MIN = 100             # 融資餘額 5 日變化：5 日前餘額低於 100 張不算（分母太小，同 explore.margin_change）
OPS = {">=": lambda a, b: a >= b, "<=": lambda a, b: a <= b, ">": lambda a, b: a > b, "<": lambda a, b: a < b}

# 欄位代號 → 資料集（要載入哪些分片）。fin 一個檔裡有 inc／bal／roe 三組 as-of 序列。
FIELD_DS = {"bd": "inst", "td": "inst", "fd": "inst", "ftd": "inst", "mg5": "margin", "ssr": "margin", "sbal": "margin",
            "ry": "rev", "rs": "rev", "rec": "rev", "rm": "rev", "gm": "fin", "eps_pos": "fin", "debt": "fin", "roe": "fin",
            "pe": "val", "pb": "val", "dy": "val", "dv": "val", "exd": "val"}
VAL_KEYS = ("pe", "pb", "dy", "dv", "exd")
VAL_ND = {"pe": 2, "pb": 3, "dy": 3, "dv": 0, "exd": 0}      # 分片裡各欄保留的小數位（兩邊吃同一批數字，所以對帳不受影響）
DY_DAYS = 365                                                  # 殖利率的「近一年」視窗（天）
BT_FIELDS = set(FIELD_DS) | {"r5"}
# 欄位 → (序列名, 欄名)：只有基本面用得到
SER = {"ry": ("rev", "ry"), "rs": ("rev", "rs"), "rec": ("rev", "rec"), "rm": ("rev", "rm"),
       "gm": ("inc", "gm"), "eps_pos": ("inc", "ep"), "debt": ("bal", "debt"), "roe": ("roe", "roe")}
DS_LABEL = {"inst": "三大法人", "margin": "融資融券", "rev": "月營收", "fin": "財報", "val": "估值與股利"}

_CHIP_GRAY = ("集保股權分散表的歷史只累積到 2026-09（約 12 週），不足以回測；"
              "目前只能用在今日名單，累積滿 1 年後開放")
_NEWS_GRAY = "新聞、重訊的歷史只累積到 2026-09（約 3 個月），不足以回測；目前只能用在今日名單"
_PEPCT_GRAY = "本益比歷史位置要逐季重建「自己過去的本益比」才算得出來，尚未開放回測；可改用「本益比」條件"
GRAY = {
    "big": _CHIP_GRAY, "bw": _CHIP_GRAY, "bigw": _CHIP_GRAY, "b400": _CHIP_GRAY, "b400w": _CHIP_GRAY,
    "n7": _NEWS_GRAY, "nr": _NEWS_GRAY, "bb": _NEWS_GRAY,
    "conf": "法說會日程沒有完整歷史（只有未來日程），不能回測", "confd": "法說會日程沒有完整歷史（只有未來日程），不能回測",
    "thh": "題材熱度只有當日快照，沒有歷史，不能回測", "thu": "題材熱度只有當日快照，沒有歷史，不能回測",
    "npun": "處置、注意股的歷史只累積到 2026-10，不足以回測", "ntc": "處置、注意股的歷史只累積到 2026-10，不足以回測",
    "pepct": _PEPCT_GRAY,
}


def _isn(x) -> bool:
    return x == x


# ------------------------------------------------------------------ 日期與可用日
def day_num(s: str) -> int:
    """'YYYY-MM-DD' → 距 1970-01-01 的天數（與 JS 的 Math.floor(Date.UTC/86400000) 相同）。"""
    return (date(int(s[:4]), int(s[5:7]), int(s[8:10])) - EPOCH).days


def rev_legal(ym: str) -> str:
    """月營收法定可用日：次月 10 日。"""
    y, m = int(ym[:4]), int(ym[5:7])
    y, m = (y + 1, 1) if m == 12 else (y, m + 1)
    return f"{y:04d}-{m:02d}-10"


def qtr_legal(year: int, quarter: int) -> str:
    from . import fundamental
    return fundamental.statutory_available(int(year), int(quarter))


def avail_date(legal: str, announce) -> str:
    """可用日＝法定期限與實際公告日較晚者；公告日缺值或格式不對就用法定期限。公告日比法定期限早也不提早（保守）。"""
    a = str(announce)[:10] if announce is not None and announce == announce else ""
    return max(legal, a) if re.fullmatch(r"\d{4}-\d{2}-\d{2}", a) else legal


# ------------------------------------------------------------------ 推導：月營收
def _pct(a, b):
    return float(a / b * 100 - 100) if (a is not None and b is not None and _isn(a) and _isn(b) and b > 0) else NAN


def rev_rows(rev: pd.DataFrame) -> dict[str, list[dict]]:
    """每檔每個月一列：p＝月序（年×12＋月）、a＝可用日、ry／rs／rec／rm。邏輯照 fundamental.revenue_momentum，
    差別只是「每個月都算一次」而不是只算最後一個月；每一列只用該月以前的資料，沒有前視。"""
    if rev is None or rev.empty:
        return {}
    cols = ["ym", "code", "revenue"] + [c for c in ("revenue_last_year", "announce_date") if c in rev.columns]
    df = rev[cols].copy()
    df["revenue"] = pd.to_numeric(df["revenue"], errors="coerce")
    df["off"] = pd.to_numeric(df["revenue_last_year"], errors="coerce") if "revenue_last_year" in df else np.nan
    df["ann"] = df["announce_date"] if "announce_date" in df else None
    df = df.dropna(subset=["ym", "code", "revenue"])
    df = df[df["ym"].astype(str).str.match(r"^\d{4}-(0[1-9]|1[0-2])$", na=False)]
    df = df.drop_duplicates(["code", "ym"], keep="last")
    df["mi"] = df["ym"].str[:4].astype(int) * 12 + df["ym"].str[5:7].astype(int)
    out: dict[str, list[dict]] = {}
    for code, g in df.sort_values(["code", "mi"]).groupby("code"):
        mis, rvs = g["mi"].astype(int).tolist(), g["revenue"].astype(float).tolist()
        offs, yms, anns = g["off"].tolist(), g["ym"].tolist(), g["ann"].tolist()
        val = dict(zip(mis, rvs))
        off = {m: float(o) for m, o in zip(mis, offs) if _isn(o)}

        def tot(ids):
            vs = [val.get(i) for i in ids]
            return None if any(v is None for v in vs) else float(sum(vs))
        rows, streak, hi = [], 0, -math.inf
        for i, m in enumerate(mis):
            r = rvs[i]
            yoy = _pct(r, off.get(m, val.get(m - 12)))
            mom = _pct(r, val.get(m - 1))
            year, month = (m - 1) // 12, (m - 1) % 12 + 1
            yoy_adj = yoy
            if month == 2:
                a, b = tot([year * 12 + 1, year * 12 + 2]), tot([(year - 1) * 12 + 1, (year - 1) * 12 + 2])
                jf = _pct(a, b) if a is not None and b is not None else NAN
                if _isn(jf):
                    yoy_adj = jf
            streak = (1 + (streak if (i > 0 and mis[i - 1] == m - 1) else 0)) if (_isn(yoy) and yoy > 0) else 0
            hi = max(hi, r)
            if i == 0:                       # 同 revenue_momentum：不到兩筆資料的不給
                continue
            rows.append({"p": m, "a": avail_date(rev_legal(yms[i]), anns[i]), "ry": yoy_adj, "rs": streak,
                         "rec": 1 if r >= hi else 0, "rm": mom})
        out[str(code)] = rows
    return out


# ------------------------------------------------------------------ 推導：財報
def fin_rows(fin: pd.DataFrame, bal: pd.DataFrame | None) -> dict[str, dict[str, list[dict]]]:
    """每檔每一季一列，三組序列：inc（gm、ep）、bal（debt）、roe。
    單季值先把證交所來源的累計數還原（fundamental._decumulate）；近四季要四季連續，缺一季就不給（不拿三季湊）。"""
    from . import fundamental as F
    if fin is None or fin.empty:
        return {}
    f = fin.copy()
    for c in ("year", "quarter"):
        f[c] = pd.to_numeric(f[c], errors="coerce")
    f = f.dropna(subset=["year", "quarter", "code"])
    f["qidx"] = f["year"].astype(int) * 4 + f["quarter"].astype(int)
    f = f.sort_values(["code", "qidx"]).drop_duplicates(["code", "qidx"], keep="last")
    if "announce_date" not in f.columns:
        f["announce_date"] = np.nan
    f = F._decumulate(f)
    bq: dict[tuple[str, int], tuple[float, float, str]] = {}
    bq_by: dict[str, dict[int, tuple[float, float, str]]] = {}
    bps_by: dict[tuple[str, int], float] = {}
    if bal is not None and not bal.empty:
        b = bal.copy()
        for c in ("year", "quarter"):
            b[c] = pd.to_numeric(b[c], errors="coerce")
        b = b.dropna(subset=["year", "quarter", "code"])
        b["qidx"] = b["year"].astype(int) * 4 + b["quarter"].astype(int)
        b = b.sort_values(["code", "qidx"]).drop_duplicates(["code", "qidx"], keep="last")
        ann = b["announce_date"] if "announce_date" in b else pd.Series([None] * len(b), index=b.index)
        bps_s = pd.to_numeric(b["bps"], errors="coerce") if "bps" in b else pd.Series(np.nan, index=b.index)
        if "shares" in b:        # 沒有 BPS 就用 母公司權益 ÷ 股數 補
            sh_ = pd.to_numeric(b["shares"], errors="coerce")
            eq_ = pd.to_numeric(b["equity_parent"], errors="coerce")
            bps_s = bps_s.where(bps_s.notna(), (eq_ / sh_).where(sh_ > 0))
        for code, qi, ta, eq, yy, qq, an, bp_ in zip(b["code"].astype(str), b["qidx"].astype(int),
                                                     pd.to_numeric(b["total_assets"], errors="coerce"),
                                                     pd.to_numeric(b["equity_parent"], errors="coerce"),
                                                     b["year"].astype(int), b["quarter"].astype(int), ann, bps_s):
            bps_by[(code, qi)] = float(bp_) if _isn(bp_) else NAN
            bq[(code, qi)] = (float(ta) if _isn(ta) else NAN, float(eq) if _isn(eq) else NAN,
                              avail_date(qtr_legal(yy, qq), an))
            bq_by.setdefault(code, {})[qi] = bq[(code, qi)]
    out: dict[str, dict[str, list[dict]]] = {}
    for code, g in f.groupby("code"):
        code = str(code)
        q = g["qidx"].astype(int).tolist()
        yr, qt = g["year"].astype(int).tolist(), g["quarter"].astype(int).tolist()
        ann = g["announce_date"].tolist()
        eps = pd.to_numeric(g["eps"], errors="coerce").tolist()
        ni = pd.to_numeric(g["net_income"], errors="coerce").tolist()
        gp = pd.to_numeric(g["gross_profit"], errors="coerce").tolist()
        rv = pd.to_numeric(g["revenue"], errors="coerce").tolist()
        inc, n4s = [], []
        for i in range(len(q)):
            a_inc = avail_date(qtr_legal(yr[i], qt[i]), ann[i])
            gm = float(gp[i] / rv[i] * 100) if (_isn(gp[i]) and _isn(rv[i]) and rv[i]) else NAN
            complete = i >= 3 and q[i] - q[i - 3] == 3
            e4 = n4 = NAN
            if complete:
                es, ns = eps[i - 3:i + 1], ni[i - 3:i + 1]
                e4 = float(sum(es)) if all(_isn(x) for x in es) else NAN
                n4 = float(sum(ns)) if all(_isn(x) for x in ns) else NAN
            ep = NAN if not _isn(e4) else (0 if float(np.round(e4, 6)) <= 0 else 1)
            inc.append({"p": q[i], "a": a_inc, "gm": gm, "ep": ep, "e4": e4})
            n4s.append((a_inc, q[i], n4))
        bal_rows = []
        for qi, (ta, eq, a_b) in bq_by.get(code, {}).items():
            v = NAN
            if _isn(ta) and _isn(eq) and ta > 0:
                v = float((1 - eq / ta) * 100)
                v = v if 0 <= v <= 100 else NAN        # 同 explore.debt_ratios：算出 < 0 或 > 100 是資料異常，不給
            bal_rows.append({"p": qi, "a": a_b, "debt": v, "bps": bps_by.get((code, qi), NAN)})
        out[code] = {"inc": inc, "bal": bal_rows, "roe": _roe_rows(n4s, bq_by.get(code, {}))}
    return out


def _roe_rows(n4s: list, bals: dict) -> list[dict]:
    """ROE 序列：與今日名單 fundamental.valuation 同口徑＝「當時最新一季的近四季淨利」÷「當時最新一季的母公司權益」，
    兩邊各取 as-of 最新、不要求同一季（2026-12-05 金融專家核可；原本硬配同季，與今日名單分母不同）。
    事件日＝任一邊新資料的可用日；每個事件日各自取可用日 ≤ 該日、期別最大者；近四季不連續或權益 ≤ 0 就是 NaN（不沿用舊值）。
    p 用事件序號（可用日遞增），引擎 as-of 取 p 最大者＝最新事件。"""
    ev = sorted({a for a, _, _ in n4s} | {v[2] for v in bals.values()})
    out = []
    for k, e in enumerate(ev):
        inc = [(q, n4) for a, q, n4 in n4s if a <= e]
        bl = [(q, v[1]) for q, v in bals.items() if v[2] <= e]
        n4 = max(inc)[1] if inc else NAN
        eq = max(bl)[1] if bl else NAN
        out.append({"p": k, "a": e, "roe": float(n4 / eq * 100) if (_isn(n4) and _isn(eq) and eq > 0) else NAN})
    return out


# ------------------------------------------------------------------ 推導：自算估值與除權息（G 批）
def _asof_pick(dn: np.ndarray, rows: list[dict], key: str) -> np.ndarray:
    """每個日期 as-of 的欄位值：只看可用日 ≤ 當日的列、取期別最大者（同期別重編取排序較後者）；與 Hist.asof 同一規則，
    差別只是這裡一次對整條日期軸做（searchsorted ＋ 前綴最佳索引），不逐日迴圈。沒有可用的列或該欄 NaN → NaN。"""
    out = np.full(len(dn), NAN)
    if not rows:
        return out
    rs = sorted(rows, key=lambda r: (r["a"], r["p"]))
    A = np.array([day_num(r["a"]) for r in rs])
    best, bp, pref = -1, 0, []
    for k, r in enumerate(rs):
        if best < 0 or r["p"] >= bp:
            best, bp = k, r["p"]
        pref.append(best)
    V = np.array([r[key] if _isn(r[key]) else NAN for r in rs], dtype=float)
    n = np.searchsorted(A, dn, side="right")           # 可用日 ≤ 當日的列數（可用日當天就能用）
    ok = n > 0
    out[ok] = V[np.array(pref)[n[ok] - 1]]
    return out


def val_wide(p: BP.Panel, raw_close: pd.DataFrame, fin_res: dict, div: pd.DataFrame) -> dict[str, pd.DataFrame]:
    """逐日自算估值與除權息（日期 × 代號 的寬表，鍵＝VAL_KEYS）。價格一律用**未還原收盤**（還原價會因為日後的除息而失真）；
    當日沒有成交列＝全 NaN。每個 as-of 輸入都只用「可用日 ≤ 當日」的資料，所以 t 日的值在 t 日收盤後就能算出來，訊號隔日開盤成交，不前視。

    pe  ＝ 收盤 ÷ 近四季 EPS 合計（四季連續；財報法定可用日後才用）；合計 ≤ 0（先捨到 1e-6 去浮點殘差）→ NaN，條件判斷時一律「不符合」。
    pb  ＝ 收盤 ÷ 最近一季每股淨值（BPS ≤ 0 或缺 → NaN）。
    dy  ＝ 近 365 天（含當日）內「已除息且已公告」（除息日與公告日較晚者 ≤ 當日）的現金股利合計 ÷ 收盤 × 100；窗內沒有除息＝0（沒配息是明確的 0，不是算不出來）。
          「已發放」用除息日近似（資料湖發放日只有約 8 成有值）；金額是公告日就已知的數字，除息日後才計入，沒有前視。
    dv  ＝ 連續配現金股利年數：由「去年」往回數，某年（依除息日所屬西元年）現金合計 > 0 才算，遇到沒配就停；今年不算（同今日名單 explore.dividend_streak）。
          資料湖股利公告只回到最早那一年，早於那年的年份當成「不知道」就停，不會把資料缺口當成「沒配」往下數。
    exd ＝ 距下次除權息日（日曆天）：公告日 ≤ 當日 ≤ 除權息日的事件取最近的；0＝當日就是除權息日（同 explore.next_exdiv）。
          公告日缺值的事件不用（今日名單會用，但回測無法證明當時已知）；現金、股票股利都算事件。
    """
    dates = [str(d) for d in p.dates]
    dn = np.array([day_num(d) for d in dates])
    years = np.array([int(d[:4]) for d in dates])
    rc = raw_close.reindex(index=p.dates, columns=p.codes)
    valid = p.valid.to_numpy(bool)
    D, N = len(dates), len(p.codes)
    res = {k: np.full((D, N), NAN) for k in VAL_KEYS}
    cash_by, ev_by = {}, {}
    cover_year = None
    if div is not None and len(div):
        dv_ = div.copy()
        dv_["code"] = dv_["code"].astype(str)
        dv_["ex"] = dv_["ex_date"].astype(str).str.slice(0, 10)
        dv_ = dv_[dv_["ex"].str.match(r"^\d{4}-\d{2}-\d{2}$", na=False)]
        dv_["an"] = dv_["announce_date"].astype(str).str.slice(0, 10) if "announce_date" in dv_ else ""
        dv_["amt"] = pd.to_numeric(dv_["amount"], errors="coerce")
        if len(dv_):
            cover_year = int(dv_["ex"].min()[:4])
        cash = dv_[(dv_["kind"] == "cash") & (dv_["amt"] > 0)].drop_duplicates(["code", "ex"], keep="last").copy()
        # 現金股利「已知且已除息」的日子＝除息日與公告日較晚者（公告日缺值就用除息日；少數資料公告日晚於除息日，那種不能在公告前就知道金額）
        cash["eff"] = [max(x, a) if isinstance(a, str) and re.fullmatch(r"\d{4}-\d{2}-\d{2}", a) else x for x, a in zip(cash["ex"], cash["an"])]
        for c, g in cash.groupby("code"):
            g = g.sort_values("eff")
            cash_by[c] = (np.array([day_num(x) for x in g["eff"]]), g["amt"].to_numpy(float), [int(x[:4]) for x in g["eff"]])
        evs = dv_[dv_["an"].str.match(r"^\d{4}-\d{2}-\d{2}$", na=False)]
        for c, g in evs.groupby("code"):
            ev_by[c] = [(day_num(a), day_num(x)) for a, x in zip(g["an"], g["ex"]) if a <= x]
    for j, code in enumerate(p.codes):
        code = str(code)
        px = rc[code].to_numpy(float) if code in rc.columns else np.full(D, NAN)
        ok = valid[:, j] & np.isfinite(px) & (px > 0)
        if not ok.any():
            continue
        fr = fin_res.get(code)
        if fr:
            e4 = _asof_pick(dn, fr["inc"], "e4")
            with np.errstate(invalid="ignore", divide="ignore"):
                res["pe"][:, j] = np.where(ok & (np.round(e4, 6) > 0), px / e4, NAN)
            bps = _asof_pick(dn, fr["bal"], "bps")
            with np.errstate(invalid="ignore", divide="ignore"):
                res["pb"][:, j] = np.where(ok & (bps > 0), px / bps, NAN)
        cb = cash_by.get(code)
        if cb is not None:
            ex, amt, exy = cb
            cs = np.concatenate([[0.0], np.cumsum(amt)])
            hi = np.searchsorted(ex, dn, side="right")
            lo = np.searchsorted(ex, dn - DY_DAYS, side="right")
            tot = cs[hi] - cs[lo]
            yr_sum: dict[int, float] = {}
            for y, a in zip(exy, amt):
                yr_sum[y] = yr_sum.get(y, 0.0) + float(a)
        else:
            tot, yr_sum = np.zeros(D), {}
        with np.errstate(invalid="ignore", divide="ignore"):
            res["dy"][:, j] = np.where(ok, tot / px * 100, NAN)
        streak = {}
        for y in set(years.tolist()):
            n_, yy = 0, y - 1
            while cover_year is not None and yy >= cover_year and yr_sum.get(yy, 0.0) > 0:
                n_ += 1
                yy -= 1
            streak[y] = n_ if cover_year is not None else NAN
        res["dv"][:, j] = np.where(ok, np.array([streak[y] for y in years.tolist()], dtype=float), NAN)
        evs_ = ev_by.get(code)
        if evs_:
            e = np.full(D, np.inf)
            for a, x in evs_:
                i0, i1 = np.searchsorted(dn, a, side="left"), np.searchsorted(dn, x, side="right")
                if i1 > i0:
                    e[i0:i1] = np.minimum(e[i0:i1], x - dn[i0:i1])
            res["exd"][:, j] = np.where(ok & np.isfinite(e), e, NAN)
    return {k: pd.DataFrame(v, index=dates, columns=[str(c) for c in p.codes]) for k, v in res.items()}


def val_first(fin_res: dict) -> str | None:
    """自算估值最早能用的日期＝最早一筆「近四季 EPS 算得出來」的可用日（殖利率與除權息的資料更早，不是瓶頸）。"""
    best = None
    for fr in fin_res.values():
        for r in fr["inc"]:
            if _isn(r["e4"]) and (best is None or r["a"] < best):
                best = r["a"]
    return best


# ------------------------------------------------------------------ 分片輸出
def _num(x, nd=4):
    if x is None or not _isn(x):
        return None
    r = round(float(x), nd)
    return int(r) if r == int(r) else r


def _pack_rows(rows: list[dict], keys: list[str], cut: str) -> dict | None:
    """依（可用日、期別）排序；只留可用日 ≥ cut 的列，外加 cut 之前最後一筆（as-of 起點）。"""
    rows = sorted(rows, key=lambda r: (r["a"], r["p"]))
    keep = [r for r in rows if r["a"] >= cut]
    before = [r for r in rows if r["a"] < cut]
    if before:
        keep = [before[-1]] + keep
    if not keep:
        return None
    d = {"p": [int(r["p"]) for r in keep], "a": [day_num(r["a"]) for r in keep]}
    for k in keys:
        nd = 4 if k not in ("rs", "rec", "ep") else 0
        d[k] = [_num(r[k], nd) for r in keep]
    return d


def _first_avail(rows_by_code: dict) -> str | None:
    best = None
    for rs in rows_by_code.values():
        for r in (rs if isinstance(rs, list) else [x for v in rs.values() for x in v]):
            if best is None or r["a"] < best:
                best = r["a"]
    return best


def rev_payload(rev: pd.DataFrame, first_date: str) -> tuple[dict, str | None]:
    rows = rev_rows(rev)
    cut = (pd.Timestamp(first_date) - pd.Timedelta(days=KEEP_DAYS)).strftime("%Y-%m-%d")
    codes = {}
    for c, rs in rows.items():
        d = _pack_rows(rs, ["ry", "rs", "rec", "rm"], cut)
        if d:
            codes[c] = d
    return {"v": 1, "kind": "rev", "series": {"rev": codes}}, _first_avail(rows)


def fin_payload(fin: pd.DataFrame, bal: pd.DataFrame, first_date: str, rows: dict | None = None) -> tuple[dict, str | None]:
    rows = rows if rows is not None else fin_rows(fin, bal)
    cut = (pd.Timestamp(first_date) - pd.Timedelta(days=KEEP_DAYS)).strftime("%Y-%m-%d")
    series = {"inc": {}, "bal": {}, "roe": {}}
    for c, ser in rows.items():
        for name, keys in (("inc", ["gm", "ep"]), ("bal", ["debt"]), ("roe", ["roe"])):
            d = _pack_rows(ser[name], keys, cut)
            if d:
                series[name][c] = d
    return {"v": 1, "kind": "fin", "series": series}, _first_avail(rows)


INST_COLS = (("foreign_total", "f"), ("trust", "t"), ("inst_total", "d"))
MARGIN_COLS = (("margin_balance", "mb"), ("short_balance", "sb"))


def daily_payload(kind: str, df: pd.DataFrame, p: BP.Panel, year: int, half: int = 0) -> dict:
    """法人／融資券某一年（或上下半年）的逐日序列，日期軸＝回測面板的交易日。只收該段內曾通過流動性門檻的代號（含已下市）。
    inst 一檔三組（f 外資、t 投信、d 合計，單位張＝股數÷1000，保留正負號與小數，連買判斷用）；margin 兩組（mb 融資餘額、sb 融券餘額，張）。
    沒有資料列的日子存 null（不是 0）。"""
    cols = {"inst": INST_COLS, "margin": MARGIN_COLS, "val": tuple((k, k) for k in VAL_KEYS)}[kind]
    ds = np.array([str(d) for d in p.dates])
    my = np.array([d.startswith(str(year)) for d in ds])
    m = np.array([a and (half == 0 or (d[5:7] <= "06") == (half == 1)) for a, d in zip(my, ds)])
    if not m.any():
        return {}
    i0, i1 = int(np.argmax(m)), int(len(m) - np.argmax(m[::-1]))
    dates = ds[i0:i1].tolist()
    # 代號名單用「整年」判斷（不是只看這半年）：切不切半年，同一檔的資料範圍都一樣，連買天數不會因為分片切法不同而變
    y0, y1 = int(np.argmax(my)), int(len(my) - np.argmax(my[::-1]))
    liq = (p.tv20.iloc[y0:y1] >= BP.MIN_TV).any(axis=0)
    uni = set(str(c) for c in p.codes[liq.to_numpy()])
    codes = {}
    mats = {}
    if kind == "val":           # 自算估值：df 是 val_wide 的 {欄: 日期×代號 寬表}，已經對齊面板日期軸
        cs = sorted(uni & set(df["pe"].columns))
        mats = {k: df[k].reindex(index=dates, columns=cs) for k in VAL_KEYS}
    else:
        sub = df[df["date"].astype(str).str.slice(0, 10).between(dates[0], dates[-1]) & df["code"].astype(str).isin(uni)].copy()
        sub["date"] = sub["date"].astype(str).str.slice(0, 10)
        sub["code"] = sub["code"].astype(str)
        sub = sub.drop_duplicates(["date", "code"], keep="last")
        if not sub.empty:
            mats = {k: sub.pivot(index="date", columns="code", values=c).reindex(index=dates) for c, k in cols if c in sub}
    if mats:
        exist_col = cols[0][1] if cols[0][1] in mats else next(iter(mats))
        for code in mats[exist_col].columns:
            ex = mats[exist_col][code].notna().to_numpy()
            if kind in ("inst", "val"):      # inst：該列存在但某欄空值＝0（同 explore.buy_streak 的 fillna(0)）；val：任一欄有值就算有資料
                ex = ex | np.any([mats[k][code].notna().to_numpy() for k in mats], axis=0)
            if not ex.any():
                continue
            first, last = int(np.argmax(ex)), int(len(ex) - 1 - np.argmax(ex[::-1]))
            e = {"i": first}
            for k, mat in mats.items():
                arr = mat[code].to_numpy()[first:last + 1]
                if kind == "inst":
                    e[k] = [None if not ex[first + j] else _num(0 if not _isn(v) else v / 1000, 3) for j, v in enumerate(arr)]
                else:
                    e[k] = [_num(v, VAL_ND[k] if kind == "val" else 3) for v in arr]
            codes[code] = e
    return {"v": 1, "kind": kind, "year": year, "half": half, "dates": dates, "codes": codes}


def _gz_kb(t: str) -> int:
    return round(len(gzip.compress(t.encode(), 6)) / 1024)


def _write_daily(kind: str, df: pd.DataFrame, p: BP.Panel, out_dir: Path) -> list[dict]:
    info = []
    for y in sorted({int(str(d)[:4]) for d in p.dates}):
        pay = daily_payload(kind, df, p, y)
        if not pay or not pay["codes"]:
            continue
        t = json.dumps(pay, separators=(",", ":"))
        parts = [(0, pay, t)]
        if len(gzip.compress(t.encode(), 6)) > BP.SHARD_SPLIT_GZ:       # 同技術面：單片壓縮後超過門檻就切上下半年
            parts = []
            for half in (1, 2):
                ph = daily_payload(kind, df, p, y, half)
                if ph and ph["codes"]:
                    parts.append((half, ph, json.dumps(ph, separators=(",", ":"))))
        for half, ph, th in parts:
            name = f"bt_{kind}_{y}.json" if half == 0 else f"bt_{kind}_{y}h{half}.json"
            (out_dir / name).write_text(th, encoding="utf-8")
            info.append({"file": name, "year": y, "half": half, "raw_kb": round(len(th) / 1024), "gz_kb": _gz_kb(th),
                         "codes": len(ph["codes"]), "days": len(ph["dates"])})
            log.info("寫出 %s（%d KB，壓縮後 %d KB，%d 檔）", name, info[-1]["raw_kb"], info[-1]["gz_kb"], info[-1]["codes"])
    return info


def write_hist(p: BP.Panel, out_dir: Path, *, inst=None, margin=None, rev=None, fin=None, bal=None,
               div=None, raw_close=None, froms: dict | None = None) -> dict:
    """寫歷史面板並把摘要併進 bt_manifest.json 的 hist 欄（要在 bt_panel.write_shards 之後呼叫，write_shards 會重寫 manifest）。
    froms：{資料集: 該資料集在資料湖的最早日期}，前端用來拒絕「回測起始日早於資料起點」。回傳 hist 摘要。
    div（dividend_events）與 raw_close（未還原收盤，預設取 p.raw_close）都有、且有財報時，另外產自算估值與除權息的 bt_val_<年>.json（G 批）。"""
    out_dir.mkdir(parents=True, exist_ok=True)
    for pat in ("bt_inst_*.json", "bt_margin_*.json", "bt_val_*.json", "bt_rev.json", "bt_fin.json"):    # 切法每天可能不同，舊檔留著前端會雙載
        for old in out_dir.glob(pat):
            old.unlink()
    first = str(p.dates[0])
    froms = dict(froms or {})
    hist: dict = {}
    for kind, df in (("inst", inst), ("margin", margin)):
        if df is None or len(df) == 0:
            continue
        sh = _write_daily(kind, df, p, out_dir)
        if sh:
            hist[kind] = {"from": froms.get(kind) or str(df["date"].astype(str).str.slice(0, 10).min()), "shards": sh}
    fin_res = fin_rows(fin, bal) if fin is not None and len(fin) else None
    rc = raw_close if raw_close is not None else getattr(p, "raw_close", None)
    if fin_res is not None and rc is not None and div is not None:
        sh = _write_daily("val", val_wide(p, rc, fin_res, div), p, out_dir)
        if sh:
            hist["val"] = {"from": froms.get("val") or val_first(fin_res), "shards": sh}
    for kind, pay_fn, args in (("rev", rev_payload, (rev, first)), ("fin", fin_payload, (fin, bal, first, fin_res))):
        src = args[0]
        if src is None or len(src) == 0:
            continue
        pay, fa = pay_fn(*args)
        t = json.dumps(pay, separators=(",", ":"))
        name = f"bt_{kind}.json"
        (out_dir / name).write_text(t, encoding="utf-8")
        n = max(len(v) for v in pay["series"].values()) if pay["series"] else 0
        hist[kind] = {"from": froms.get(kind) or fa, "shards": [{"file": name, "year": 0, "half": 0, "raw_kb": round(len(t) / 1024),
                                                                "gz_kb": _gz_kb(t), "codes": n, "days": 0}]}
        log.info("寫出 %s（%d KB，壓縮後 %d KB）", name, hist[kind]["shards"][0]["raw_kb"], hist[kind]["shards"][0]["gz_kb"])
    mf = out_dir / "bt_manifest.json"
    man = json.loads(mf.read_text(encoding="utf-8")) if mf.exists() else {"v": 1, "shards": []}
    man["hist"] = hist
    mf.write_text(json.dumps(man, separators=(",", ":")), encoding="utf-8")
    return hist


def _lake_from(table: str, col: str = "date") -> str | None:
    """資料表在資料湖裡的最早日期（只讀最早那一年的分割檔，不載整張表）。"""
    from .. import config
    from ..util import store
    d = config.DATA / table
    ys = sorted(int(x.name.split("=")[1]) for x in d.glob("year=*") if x.name.split("=")[1].isdigit()) if d.exists() else []
    if not ys:
        return None
    df = store.read(table, years=[ys[0]])
    return str(df[col].astype(str).str.slice(0, 10).min()) if not df.empty else None


def write_from_lake(p: BP.Panel, out_dir: Path) -> dict:
    """從資料湖讀五張表並寫歷史面板（build_payload 與手動驗證共用）。法人／融資只讀面板涵蓋的年份。"""
    from ..util import store
    ys = sorted({int(str(d)[:4]) for d in p.dates})
    kw = dict(
        inst=store.read("inst_daily", years=ys), margin=store.read("margin_daily", years=ys),
        rev=store.read("revenue_monthly"), fin=store.read("financial_q"), bal=store.read("balance_q"),
        div=store.read("dividend_events"),
        froms={"inst": _lake_from("inst_daily"), "margin": _lake_from("margin_daily")})
    return write_hist(p, out_dir, **kw)


# ------------------------------------------------------------------ 載入與 as-of 對齊（JS 版是 site/bt/bt_hist.js）
class Hist:
    """parts：{'inst':[分片…], 'margin':[分片…], 'val':[分片…], 'rev': 檔, 'fin': 檔}（bt_hist 寫出的 JSON 物件）；froms：{資料集: 最早日期}。
    dates：回測面板的日期軸（引擎吃的那一條）。逐日序列對齊到這條軸；as-of 序列依「可用日 ≤ 該日」取當時最新一期。"""

    def __init__(self, dates, parts: dict, froms: dict | None = None):
        self.dates = [str(d) for d in dates]
        self.D = len(self.dates)
        self.idx = {d: i for i, d in enumerate(self.dates)}
        self.dn = [day_num(d) for d in self.dates]
        self.froms = dict(froms or {})
        self.have = {k for k, v in parts.items() if v}
        self.seg = {"inst": {}, "margin": {}, "val": {}}
        for kind in ("inst", "margin", "val"):
            for sh in parts.get(kind) or []:
                gi = [self.idx.get(d, -1) for d in sh["dates"]]
                for code, e in sh["codes"].items():
                    n = len(next(v for k, v in e.items() if k != "i"))
                    ix = [gi[e["i"] + k] for k in range(n)]
                    self.seg[kind].setdefault(code, []).append((ix, e))
        self.ser = {}
        for kind in ("rev", "fin"):
            if parts.get(kind):
                self.ser.update(parts[kind]["series"])

    def daily(self, kind: str, code: str, key: str) -> list[float]:
        out = [NAN] * self.D
        for ix, e in self.seg[kind].get(code, ()):
            arr = e[key]
            for k, g in enumerate(ix):
                if g >= 0 and arr[k] is not None:
                    out[g] = float(arr[k])
        return out

    def asof(self, sname: str, code: str, key: str) -> list[float]:
        """每個日期 as-of 的欄位值（沒有可用的列或該欄空值＝NaN）。同期別多筆（重編）取排序較後者。"""
        s = self.ser.get(sname, {}).get(code)
        out = [NAN] * self.D
        if not s:
            return out
        A, P, V = s["a"], s["p"], s[key]
        n, ptr, best, bestp = len(A), 0, -1, 0
        for d in range(self.D):
            dn = self.dn[d]
            while ptr < n and A[ptr] <= dn:
                if best < 0 or P[ptr] >= bestp:
                    best, bestp = ptr, P[ptr]
                ptr += 1
            if best >= 0 and V[best] is not None:
                out[d] = float(V[best])
        return out


def _streak_vals(x: list[float], ok) -> list[float]:
    """逐日連續天數：該日沒資料列（NaN）→ 算不出來（NaN）且不中斷之前的連買；有資料列 → 符合就 +1、不符合歸 0。"""
    out, run = [NAN] * len(x), 0
    for d, v in enumerate(x):
        if v != v:
            continue
        run = run + 1 if ok(d) else 0
        out[d] = float(run)
    return out


def f_values(h: Hist, f: str, code: str) -> list[float]:
    """欄位 f 在每個交易日的值（NaN＝算不出來）。r5 不在這裡（走技術面 ret_n）。"""
    if f in ("bd", "td", "fd", "ftd"):
        F_, T_, D_ = h.daily("inst", code, "f"), h.daily("inst", code, "t"), h.daily("inst", code, "d")
        if f == "bd":
            return _streak_vals(D_, lambda d: D_[d] > 0)
        if f == "td":
            return _streak_vals(T_, lambda d: T_[d] > 0)
        if f == "fd":
            return _streak_vals(F_, lambda d: F_[d] > 0)
        return _streak_vals(F_, lambda d: F_[d] > 0 and T_[d] > 0)
    if f == "mg5":
        mb = h.daily("margin", code, "mb")
        out = [NAN] * h.D
        for d in range(MG_N, h.D):
            a, b = mb[d], mb[d - MG_N]
            if a == a and b == b and b >= MG_MIN:
                out[d] = (a / b - 1) * 100
        return out
    if f == "ssr":
        mb, sb = h.daily("margin", code, "mb"), h.daily("margin", code, "sb")
        return [(sb[d] / mb[d] * 100) if (mb[d] == mb[d] and sb[d] == sb[d] and mb[d] > 0) else NAN for d in range(h.D)]
    if f == "sbal":
        return h.daily("margin", code, "sb")
    if f in VAL_KEYS:        # 自算估值與除權息：Python 已逐日算好（價格要用未還原收盤），這裡只查值
        return h.daily("val", code, f)
    s, k = SER[f]
    return h.asof(s, code, k)


def coverage_refusal(h: Hist | None, needs, start: str) -> str | None:
    """回測起始日早於資料起點就拒絕（不是靜默回傳）；回傳原因或 None。needs 照字母順序檢查，與 JS 一致。"""
    for ds in sorted(needs):
        fr = h.froms.get(ds) if h is not None else None
        if fr and start < fr:
            return f"{DS_LABEL[ds]}資料自 {fr} 起才有，晚於回測起始日 {start}，不能回測"
    return None


def f_state(h: Hist, cond: dict, code: str, valid) -> list[int]:
    """一個基本面／籌碼面條件在每個交易日的狀態：-1 算不出來、0 不成立、1 成立。沒有成交列的日子一律 -1。"""
    val = f_values(h, cond["f"], code)
    cmp, thr = OPS[cond["op"]], float(cond["v"])
    return [(1 if cmp(val[d], thr) else 0) if (valid[d] and val[d] == val[d]) else -1 for d in range(h.D)]
