"""今日漲跌拆解（P-1205-D2，2026-12-06 Andy 點頭）。

把個股當天的漲跌幅 r 拆成三段，三段相加＝r：

    大盤帶的 mk  ＝ β_i × r_m
    族群帶的 gp  ＝ γ_i × ḡ_{−i}
    自己的   own ＝ r − mk − gp

- r_m：個股所屬市場指數當天報酬（上市→加權 TSE、上櫃→櫃買 OTC，index_ohlc 收盤對前一交易日）。
- e_j ＝ r_j − β_j × r_m(j)：每檔扣掉大盤後的「超額」。
- ḡ_{−i}：主族群「排除自己」的成分 e_j 等權平均（避免自己拉族群、族群又拉自己的循環）。
- β_i：近 DAYATTR_WINDOW 個交易日（不含當天）r_i 對 r_m 的 OLS 斜率；
  γ_i：同一段期間 e_i 對 ḡ_{−i} 的 OLS 斜率。兩者都截尾在 DAYATTR_BETA_CLIP。
  有效樣本 < DAYATTR_MIN_OBS → β＝γ＝1，flag="beta1"。

為什麼族群段用「殘差 × 敏感度」而不是 β_ig×(r_g − β_g×r_m)：
  族群常混上市＋上櫃，r_g 對哪一個指數回歸都不對；先在個股層扣掉各自市場，再平均，
  族群段就天然是「大盤以外、族群共同的那一塊」，也不會跟大盤段重複算。

例外處理（細節見 docs/rules/day_attr_method.md）：
- 當天沒有價（停牌、未交易）→ 不放。
- 前一交易日停牌、今天復牌 → flag="halt"：r 用官方漲跌（對參考價），
  大盤段與族群段用停牌期間「複利累積」的 r_m 與 ḡ_{−i}，不是只拿今天那一天。
- 主族群當天有價成分 < DAYATTR_THIN → 族群段＝0，flag="thin"。
- 除權息：歷史報酬用總報酬還原價（price_adj）；當天 r 用官方「漲跌 ÷ 參考價」，
  參考價本來就扣過除權息，與站上顯示的漲跌幅一致。
- 估計期單日 |r| > DAYATTR_EST_ABS_MAX 的那天不進回歸（資料錯或無漲跌幅限制日），當天的 r 照實不截。
- flag 優先序：halt ＞ thin ＞ beta1。

這是「依今日價量做的統計拆解」，不是原因解釋；畫面要照實註明。
"""
from __future__ import annotations

import logging
import math

import numpy as np
import pandas as pd

from .. import config
from ..util.roc import is_common_stock

log = logging.getLogger(__name__)

COLS = ["r", "mk", "gp", "own", "gid", "beta", "flag"]
METHOD = ("大盤段＝β×所屬指數漲跌（β 取前 120 交易日回歸、截尾 0～3）；"
          "族群段＝對主族群其他成分扣大盤後等權報酬的敏感度×該報酬；自己段＝漲跌−前兩段")
MKT = {"TWSE": ("TSE", "加權指數"), "TPEX": ("OTC", "櫃買指數")}


def _empty(asof: str, note: str | None = None) -> dict:
    out = {"v": 1, "asof": asof, "method": METHOD, "mkt": {}, "groups": {}, "cols": list(COLS), "stocks": {}}
    if note:
        out["note"] = note
    return out


def _ols_slope(y: pd.DataFrame, x: pd.DataFrame, min_obs: int) -> tuple[pd.Series, pd.Series]:
    """逐欄 OLS 斜率（含截距）＝cov(x,y)/var(x)，只用兩邊都有值的列。

    回傳 (斜率, 有效樣本數)。樣本 < min_obs 或 var(x)≈0 → 斜率 NaN（由呼叫端決定退回值）。
    """
    m = y.notna() & x.notna()
    yv, xv = y.where(m), x.where(m)
    n = m.sum()
    xm, ym = xv.mean(), yv.mean()
    cov = ((xv - xm) * (yv - ym)).sum()
    var = ((xv - xm) ** 2).sum()
    slope = cov / var.where(var > 1e-12)
    slope = slope.where(n >= min_obs)
    return slope, n


def _r2(x: float) -> float:
    v = round(float(x) * 100.0, 2)
    return 0.0 if v == 0 else v   # 去掉 -0.0


def _primary_group(mem: pd.DataFrame) -> dict[str, str]:
    """每檔挑一個主族群，依序比：
    1. 成分數 ≥ DAYATTR_THIN 的優先（只有 1～2 檔的族群談不上「族群帶動」）；
    2. 題材族群（非 ind_*）優先於法定產業桶；
    3. 成分最多的優先（等權平均比較穩）；
    4. 同數取 membership 出現順序第一個（groups.yaml 的寫法順序，Andy 校訂的）。"""
    size = mem.groupby("group_id")["code"].nunique()
    m = mem.copy()
    m["_ord"] = np.arange(len(m))
    m["_ind"] = m["group_id"].astype(str).str.startswith("ind_")
    m["_size"] = m["group_id"].map(size)
    m["_small"] = m["_size"] < int(config.DAYATTR_THIN)
    m = m.sort_values(["code", "_small", "_ind", "_size", "_ord"], ascending=[True, True, True, False, True])
    return m.drop_duplicates("code").set_index("code")["group_id"].to_dict()


def build_json(price: pd.DataFrame, index_ohlc: pd.DataFrame, membership: pd.DataFrame,
               names: dict | None, markets: dict | None, asof: str,
               price_adj: pd.DataFrame | None = None) -> dict:
    """產出 day_attr.json 的內容（結構見模組說明與 docs/rules/day_attr_method.md）。

    price      原始價（要有 date, code, close, change；change 是官方漲跌，對參考價）。
    price_adj  總報酬還原價（歷史報酬用）；沒給就用 price（除權息日會被當成下跌，只影響 β 估計）。
    membership 長格式 (code, group_id, group_name)，應含法定產業桶 ind_*（全市場才都有族群）。
    markets    {code: "TWSE"/"TPEX"/...}；只拆上市與上櫃普通股（興櫃沒有對應指數）。
    """
    asof = str(asof)
    win = int(config.DAYATTR_WINDOW)
    min_obs = int(config.DAYATTR_MIN_OBS)
    lo, hi = config.DAYATTR_BETA_CLIP
    thin = int(config.DAYATTR_THIN)
    est_max = float(config.DAYATTR_EST_ABS_MAX)
    names, markets = names or {}, markets or {}

    if price is None or price.empty or index_ohlc is None or index_ohlc.empty:
        return _empty(asof, "缺價格或指數資料")

    # ---- 交易日曆：以加權指數有收盤的日子為準（交易日用資料裡的日期，不用執行當下）
    idx = index_ohlc.copy()
    idx["date"] = idx["date"].astype(str)
    idx["close"] = pd.to_numeric(idx["close"], errors="coerce")
    idx = idx[idx["date"] <= asof].dropna(subset=["close"])
    ic = idx.pivot_table(index="date", columns="symbol", values="close", aggfunc="last").sort_index()
    if "TSE" not in ic.columns or asof not in ic.index or ic["TSE"].notna().sum() < 2:
        return _empty(asof, "加權指數缺當天收盤")
    cal = ic.index[ic["TSE"].notna()]
    cal = list(cal[-(win + 2):])          # 多一天給第一個報酬當前值
    if cal[-1] != asof:
        return _empty(asof, "加權指數缺當天收盤")
    ic = ic.reindex(cal)
    rm_all = ic / ic.shift(1) - 1.0       # 指數日報酬（前一個交易日缺值 → NaN，不跨日硬接）
    est_dates = cal[1:-1]                 # 估計期：不含當天

    # ---- 個股範圍：上市／上櫃普通股
    px = price[["date", "code", "close", "change"]].copy()
    px["date"] = px["date"].astype(str)
    px["code"] = px["code"].astype(str)
    px = px[px["date"].isin(cal)]
    mk_of = {c: markets.get(c) for c in px["code"].unique()}
    if "market" in price.columns:   # company_info 沒有的代號才退回價量表自帶的 market
        _pm = price[price["date"].astype(str) == asof].drop_duplicates("code", keep="last")
        for c, m in zip(_pm["code"].astype(str), _pm["market"]):
            if not mk_of.get(c):
                mk_of[c] = m
    codes = sorted(c for c in px["code"].unique() if is_common_stock(c) and mk_of.get(c) in MKT)
    if not codes:
        return _empty(asof, "當天沒有上市櫃普通股價格")
    px = px[px["code"].isin(codes)]

    pa = price_adj if price_adj is not None and not price_adj.empty else price
    pa = pa[["date", "code", "close"]].copy()
    pa["date"] = pa["date"].astype(str)
    pa["code"] = pa["code"].astype(str)
    pa = pa[pa["date"].isin(cal) & pa["code"].isin(codes)]
    pa["close"] = pd.to_numeric(pa["close"], errors="coerce")
    pa = pa[pa["close"] > 0]
    P = pa.pivot_table(index="date", columns="code", values="close", aggfunc="last").reindex(index=cal, columns=codes)
    R = P / P.shift(1) - 1.0              # 只有「連續兩個交易日都有價」才有報酬

    # ---- 當天 r：官方漲跌 ÷ 參考價（= 收盤 − 漲跌），與站上顯示的漲跌幅同口徑
    today = px[px["date"] == asof].drop_duplicates("code", keep="last").set_index("code")
    cl = pd.to_numeric(today["close"], errors="coerce")
    ch = pd.to_numeric(today["change"], errors="coerce")
    ref = cl - ch
    r_today = (ch / ref.where(ref > 0)).where(cl > 0)
    # 官方漲跌缺 → 退回還原價比（同樣是總報酬）
    r_today = r_today.reindex(codes).fillna(R.loc[asof])
    traded_today = r_today.notna() & P.loc[asof].notna()

    # 前一交易日沒價、今天有價 ＝ 復牌（halt）。往回找最後一個有價日，超出視窗就不放。
    prev_has = P.iloc[-2].notna()
    resumed = traded_today & ~prev_has
    last_trade = {}
    for c in resumed[resumed].index:
        s = P[c].iloc[:-1].dropna()
        if not s.empty:
            last_trade[c] = s.index[-1]
    ok = traded_today & (~resumed | resumed.index.isin(list(last_trade)))
    R.loc[asof] = r_today.where(ok & ~resumed)       # 復牌股的當天報酬跨好幾天，不放進當天的列

    # ---- 每檔對應的市場指數報酬
    msym = pd.Series({c: MKT[mk_of[c]][0] for c in codes})
    RM = pd.DataFrame({c: rm_all[s] if s in rm_all.columns else np.nan for c, s in msym.items()},
                      index=cal)[codes]

    # ---- β：估計期 r 對 r_m（不含當天；|r| > est_max 的那天剔除）
    Re = R.loc[est_dates].where(R.loc[est_dates].abs() <= est_max)
    beta_raw, n_beta = _ols_slope(Re, RM.loc[est_dates], min_obs)
    beta = beta_raw.clip(lo, hi).fillna(1.0)
    E = R - RM.mul(beta, axis=1)
    E.loc[est_dates] = E.loc[est_dates].where(Re.notna())   # 剔除的那天也不進族群平均

    # ---- 族群：一律只用範圍內的股票
    mem = membership[["code", "group_id", "group_name"]].copy() if membership is not None and not membership.empty \
        else pd.DataFrame(columns=["code", "group_id", "group_name"])
    mem["code"] = mem["code"].astype(str)
    mem = mem[mem["code"].isin(codes)].drop_duplicates(["code", "group_id"])
    gname = mem.drop_duplicates("group_id").set_index("group_id")["group_name"].to_dict()
    prim = _primary_group(mem) if not mem.empty else {}

    valid_E = E.notna()
    S, N = {}, {}
    for gid, g in mem.groupby("group_id", sort=False):
        cs = list(g["code"].unique())
        S[gid] = E[cs].sum(axis=1, min_count=1).fillna(0.0)
        N[gid] = valid_E[cs].sum(axis=1)

    # 排除自己的族群超額 ḡ_{−i}（自己沒值的那天，就是全部成分的平均）
    LOO = pd.DataFrame(np.nan, index=cal, columns=codes)
    for c in codes:
        gid = prim.get(c)
        if gid is None:
            continue
        me = E[c].fillna(0.0)
        cnt = N[gid] - valid_E[c].astype(int)
        LOO[c] = ((S[gid] - me) / cnt.where(cnt >= 1))

    gam_raw, n_gam = _ols_slope(E.loc[est_dates], LOO.loc[est_dates], min_obs)
    gamma = gam_raw.clip(lo, hi).fillna(1.0)

    # ---- 輸出
    mkt_out = {}
    for mk_key, (sym, nm) in MKT.items():
        v = rm_all[sym].iloc[-1] if sym in rm_all.columns else np.nan
        if pd.notna(v):
            mkt_out[mk_key] = {"name": nm, "r": _r2(v)}

    rt = R.loc[asof]
    et = E.loc[asof]
    groups_out = {}
    for gid, g in mem.groupby("group_id", sort=False):
        cs = [c for c in g["code"].unique() if pd.notna(rt.get(c))]
        if not cs:
            continue
        groups_out[gid] = {"name": gname.get(gid, gid), "r": _r2(rt[cs].mean()),
                           "part": _r2(et[cs].dropna().mean()) if et[cs].notna().any() else None,
                           "n": len(cs)}

    stocks = {}
    for c in codes:
        if not ok.get(c, False):
            continue
        r = float(r_today[c])
        b, gm = float(beta[c]), float(gamma[c])
        gid = prim.get(c)
        flag = "" if (n_beta[c] >= min_obs and n_gam[c] >= min_obs and pd.notna(beta_raw[c])
                      and pd.notna(gam_raw[c])) else "beta1"
        n_today = int(N[gid].loc[asof]) if gid in N else 0
        if c in last_trade:
            # 復牌：大盤與族群用停牌期間（最後有價日之後～今天）的複利累積
            span = [d for d in cal if d > last_trade[c]]
            rm_c = float(np.prod(1.0 + RM.loc[span, c].fillna(0.0).to_numpy()) - 1.0)
            g_c = LOO.loc[span, c]
            g_cum = float(np.prod(1.0 + g_c.fillna(0.0).to_numpy()) - 1.0)
            mk = b * rm_c
            # 復牌股當天不進族群加總，門檻比照「含自己」補回 1
            gp = gm * g_cum if (gid is not None and n_today + 1 >= thin) else 0.0
            flag = "halt"
        else:
            rm_c = RM.loc[asof, c]
            mk = b * float(rm_c) if pd.notna(rm_c) else 0.0
            loo = LOO.loc[asof, c]
            # 成分數含自己：當天有價成分 < thin → 族群段給 0（只剩 1～2 檔談不上「族群」）
            if gid is None or n_today < thin or pd.isna(loo):
                gp = 0.0
                flag = "thin"
            else:
                gp = gm * float(loo)
        r2, mk2, gp2 = _r2(r), _r2(mk), _r2(gp)
        own2 = round(r2 - mk2 - gp2, 2)          # 自己段用減法吸收四捨五入，保證三段相加＝r
        own2 = 0.0 if own2 == 0 else own2
        if not all(map(math.isfinite, (r2, mk2, gp2, own2))):
            continue
        stocks[c] = [r2, mk2, gp2, own2, gid, round(b, 2), flag]

    out = _empty(asof)
    out.update({"mkt": mkt_out, "groups": groups_out, "stocks": stocks})
    return out
