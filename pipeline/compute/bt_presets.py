"""策略選股頁「回測」的示範策略（預設策略卡片用）：每個面向 1～2 組，1／3／5 年各跑一次，結果照實記錄。

> 歷史模擬，扣除成本（手續費 0.1425%×2、證交稅 0.3%、滑價單邊 0.1%）；過去績效不代表未來；不構成投資建議。

重要紀律（CLAUDE/AGENTS 紅線）：
  - 規則在這裡寫死、跑完不看結果調整；結果不好就照實寫在頁面上，**不准調參數湊**。
  - 出場一律用「固定持有 20 日」或「收盤跌破 MA20」，避免「創新高類條件隔天就失效 → 天天進出」那種假策略。
  - 消息面（新聞、重訊）歷史只有約 3 個月，不預跑、標反灰與原因。
輸出 `site/data/bt/bt_presets.json`（build_payload 與 Actions 都會產）。
"""
from __future__ import annotations

import json
import logging
from pathlib import Path

import numpy as np
import pandas as pd

from . import backtest as BT
from . import strategy as ST
from .bt_panel import Panel

log = logging.getLogger(__name__)
HORIZONS = (1, 3, 5)

# 每組策略的白話規則與失效條件（規格 §6：失效條件寫不出來就代表沒想清楚）
META = [
    {"id": "tech_ma20_kd_exitma", "face": "技術面", "name": "站上月線＋KD 黃金交叉，跌破月線出場",
     "rule": "收盤站上 MA20 的同一天 KD(9,3,3) 出現黃金交叉，隔日開盤買進；收盤跌破 MA20 的隔日開盤賣出，最長持有 60 個交易日。",
     "failure": "盤整震盪、假突破頻繁時會一再停在月線附近來回進出；急跌的空頭盤勢跌破月線時往往已經損失一大段。"},
    {"id": "tech_ma20_kd_hold20", "face": "技術面", "name": "站上月線＋KD 黃金交叉，持有 20 日",
     "rule": "進場條件同上；不看任何出場訊號，固定持有 20 個交易日後隔日開盤賣出。",
     "failure": "持有期間遇到大盤急殺不會提早離場，空頭或高檔反轉的盤勢會把整段跌幅吃下來。"},
    {"id": "fund_roe_rev3_hold20", "face": "基本面", "name": "ROE≥15％且月營收年增連 3 月為正，持有 20 日",
     "rule": "近四季稅後淨利合計 ÷ 最近一期歸屬母公司權益 ≥ 15％，且最近 3 個月營收年增率皆 > 0（兩者都用法定可用日之後的資料），"
             "條件由不成立轉成立的隔日開盤買進，固定持有 20 個交易日。",
     "failure": "好消息在公布日前已被股價反映時失效；景氣循環股在高點 ROE 最漂亮、之後反轉；條件很少轉成立，樣本通常偏少。"},
    {"id": "chip_foreign5_hold20", "face": "籌碼面", "name": "外資連買 5 日，持有 20 日",
     "rule": "外資（不含外資自營商）連續 5 個交易日買超，條件由不成立轉成立的隔日開盤買進，固定持有 20 個交易日。",
     "failure": "外資大量調節與個股基本面無關、或指數型買盤造成的連買，不代表個股有理由漲；大盤空頭時連買也會被套。"},
    {"id": "news_unavailable", "face": "消息面", "name": "新聞／重訊類策略", "available": False,
     "reason": "新聞與重大訊息資料自 2026-09 才開始累積（約 3 個月），不足以回測；累積滿 1 年後開放。",
     "rule": "", "failure": ""},
]


def _kd_ok(p: Panel) -> pd.DataFrame:
    return ST.evaluate({"conds": [{"t": "close_gt_ma", "n": 20}, {"t": "kd_cross_up"}]}, p)


def revenue_events(rev: pd.DataFrame) -> pd.DataFrame:
    """月營收年增連 3 月為正 → 事件值＝近 3 個月年增率最小值（> 0 即連 3 月為正）。可用日＝次月 10 日與公告日較晚者。"""
    if rev is None or rev.empty:
        return pd.DataFrame(columns=["code", "avail", "value"])
    r = rev.copy()
    r["code"] = r["code"].astype(str)
    r["per"] = pd.PeriodIndex(r["ym"].astype(str).str.slice(0, 7), freq="M")
    r = r.sort_values(["code", "per"]).drop_duplicates(["code", "per"], keep="last")
    pv = r.pivot(index="per", columns="code", values="revenue")
    full = pd.period_range(pv.index.min(), pv.index.max(), freq="M")
    pv = pv.reindex(full)                        # 缺月份＝NaN，年增率算不出來（不補值）
    yoy = pv / pv.shift(12) - 1
    mn = yoy.rolling(3, min_periods=3).min()
    ann = r.pivot(index="per", columns="code", values="announce_date").reindex(full)
    out = mn.stack().rename("value").reset_index()
    out = out.dropna(subset=[out.columns[-1]])
    out.columns = ["per", "code", "value"]
    a = ann.stack().rename("ann").reset_index()
    a.columns = ["per", "code", "ann"]
    out = out.merge(a, on=["per", "code"], how="left")
    out["avail"] = [ST.available_date(ST.revenue_available_date(str(p)), x) for p, x in zip(out["per"], out["ann"])]
    return out[["code", "avail", "value"]]


def roe_events(fin: pd.DataFrame, bal: pd.DataFrame) -> pd.DataFrame:
    """ROE＝近四季淨利合計 ÷ 同期歸屬母公司權益。可用日＝財報法定可用日與公告日較晚者（兩表取較晚）。"""
    if fin is None or fin.empty or bal is None or bal.empty:
        return pd.DataFrame(columns=["code", "avail", "value"])
    f = fin[["code", "year", "quarter", "net_income", "announce_date"]].copy()
    f["code"] = f["code"].astype(str)
    f = f.sort_values(["code", "year", "quarter"])
    f["idx"] = f["year"].astype(int) * 4 + f["quarter"].astype(int)
    f["ttm"] = f.groupby("code")["net_income"].transform(lambda s: s.rolling(4, min_periods=4).sum())
    f["span"] = f.groupby("code")["idx"].transform(lambda s: s - s.shift(3))
    f = f[f["span"] == 3]                        # 四季必須連續
    b = bal[["code", "year", "quarter", "equity_parent", "announce_date"]].rename(columns={"announce_date": "ann_b"}).copy()
    b["code"] = b["code"].astype(str)
    m = f.merge(b, on=["code", "year", "quarter"], how="inner")
    m = m[m["equity_parent"] > 0]
    m["value"] = m["ttm"] / m["equity_parent"]
    m["avail"] = [max(ST.available_date(ST.legal_available_date(y, q), a), ST.available_date(ST.legal_available_date(y, q), b_))
                  for y, q, a, b_ in zip(m["year"], m["quarter"], m["announce_date"], m["ann_b"])]
    return m[["code", "avail", "value"]]


def foreign_streak(inst: pd.DataFrame, p: Panel, n: int = 5) -> pd.DataFrame:
    """外資連 n 日買超（盤後公布、當日收盤後可用）。缺資料的日子＝不成立。"""
    i = inst[["date", "code", "foreign"]].copy()
    i["code"] = i["code"].astype(str)
    i["date"] = i["date"].astype(str).str.slice(0, 10)
    pv = i.pivot(index="date", columns="code", values="foreign").reindex(index=p.dates, columns=p.codes)
    return (pv > 0).astype(float).where(pv.notna()).rolling(n, min_periods=n).min() == 1


def _summ(res: BT.BTResult, start: str, end: str) -> dict:
    s = res.summary
    keys = ("n_closed", "n_open", "n_portfolio", "win_rate", "avg_ret", "median_ret", "payoff", "profit_factor", "avg_hold",
            "avg_mae", "cum_ret", "annual", "mdd", "bench_cum", "bench_mdd", "excess", "utilization", "sample_note", "period_days")
    out = {k: s.get(k) for k in keys}
    out.update(start=start, end=end, stats=res.stats, worst5=s.get("worst5", []))
    return out


def build(p: Panel, bench: pd.Series, lake: dict | None = None) -> dict:
    """p：回測面板；bench：0050 還原收盤（index＝日期字串）；lake：{'rev','fin','bal','inst'}（不給就讀資料湖）。"""
    if lake is None:
        from ..util import store
        lake = {k: store.read(t) for k, t in (("rev", "revenue_monthly"), ("fin", "financial_q"), ("bal", "balance_q"),
                                                ("inst", "inst_daily"))}
    ev_rev, ev_roe = revenue_events(lake["rev"]), roe_events(lake["fin"], lake["bal"])
    tech = _kd_ok(p)
    specs = {
        "tech_ma20_kd_exitma": (tech, ST.evaluate({"conds": [{"t": "close_lt_ma", "n": 20}]}, p),
                                dict(exit_on_cond=True, max_hold=60)),
        "tech_ma20_kd_hold20": (tech, None, dict(exit_on_cond=False, fixed_days=20, max_hold=60)),
        "fund_roe_rev3_hold20": (ST.evaluate({"conds": [{"t": "asof_gt", "events": ev_roe, "v": 0.15, "op": ">="},
                                                          {"t": "asof_gt", "events": ev_rev, "v": 0.0}]}, p),
                                 None, dict(exit_on_cond=False, fixed_days=20, max_hold=60)),
        "chip_foreign5_hold20": (ST.evaluate({"conds": [{"t": "matrix", "m": foreign_streak(lake["inst"], p)}]}, p),
                                 None, dict(exit_on_cond=False, fixed_days=20, max_hold=60)),
    }
    dates = [str(d) for d in p.dates]
    out = {"v": 1, "asof": dates[-1], "disclaimer": "歷史模擬結果，已扣除手續費、證交稅與滑價；過去績效不代表未來；不構成投資建議。",
           "cost": {"fee": 0.001425, "fee_discount": 1.0, "tax": 0.003, "slip": 0.001, "max_pos": 10, "weighting": "等權"},
           "baseline": "同期 0050 還原價買進持有", "presets": []}
    # 面板起點＋1 年才算有足夠暖機（MA、KD、近四季 ROE、營收年增都需要歷史）；不夠就拒絕，不靜默縮短期間
    warm = (pd.Timestamp(dates[0]) + pd.DateOffset(years=1)).strftime("%Y-%m-%d")
    for m in META:
        item = {k: v for k, v in m.items()}
        item.setdefault("available", True)
        if item["available"]:
            cond, xc, kw = specs[m["id"]]
            item["runs"] = {}
            for y in HORIZONS:
                cut = (pd.Timestamp(dates[-1]) - pd.DateOffset(years=y)).strftime("%Y-%m-%d")
                try:
                    r = BT.run_backtest(p, cond, BT.BTConfig(start=cut, data_from=warm, **kw), bench=bench, exit_cond=xc)
                    item["runs"][str(y)] = _summ(r, cut, dates[-1])
                except BT.BacktestRefused as exc:
                    item["runs"][str(y)] = {"refused": str(exc)}
        out["presets"].append(item)
    return out


def write(payload: dict, path: Path) -> None:
    def clean(o):
        if isinstance(o, dict):
            return {k: clean(v) for k, v in o.items()}
        if isinstance(o, (list, tuple)):
            return [clean(v) for v in o]
        if isinstance(o, (np.floating, float)):
            return None if not np.isfinite(o) else float(o)
        if isinstance(o, (np.integer,)):
            return int(o)
        if isinstance(o, (pd.Timestamp,)):
            return str(o)[:10]
        return o
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(clean(payload), ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    log.info("寫出 %s（%.1f KB）", path.name, path.stat().st_size / 1024)
