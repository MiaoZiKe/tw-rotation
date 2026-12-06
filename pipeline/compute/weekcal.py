"""事件週曆（P-1205-M2，2026-12-06，site/weekcal.js）：把「這幾週會發生的公司事件」合併成一頁。

為什麼是合併而不是新來源：除權息（資料湖 dividend_events／etf_dividend_events 的 ex_date）、
法說會（earnings.mops_events 已解析好的 conf／invite）、股東會（重大訊息主旨「召開…股東(臨時)會」、
內文「股東(臨時)會召開日期：116/01/28」）三樣資料站上本來就有，只是散在財經日曆／ETF 配息頁／重大訊息裡，
使用者要「這週有哪些事」得跑三個地方。這裡只做合併與日期過濾，不重抓任何東西。

日期口徑：週範圍用「資料日（latest）」所在那週的週一起算，不用執行當下日期（專案規則：交易日用資料裡的日期）；
前端再用使用者當天（台北）挑出「本週」「下週」兩格。共產出 3 週，週末或週一清晨資料還沒更新時前端仍有資料可切。
"""
from __future__ import annotations

import re
from datetime import date, timedelta

import pandas as pd

from ..util import roc
from . import earnings

WEEKS = 3                                   # 產出幾週（前端只顯示本週／下週，多一週是保底）
# 股東會：主旨要同時有「召開」與「股東…會」；「決議事項」是開完會的結果公告，不算預告
SH_SUBJ = re.compile(r"召開.*股東(?:常|臨時)?(?:大)?會|股東(?:常|臨時)?(?:大)?會.*召開|召開.*股東會", re.S)
SH_DONE = re.compile(r"重要決議|決議事項|改選結果|選任結果")
SH_DATE = re.compile(r"股東(?:常|臨時)?(?:大)?會召開日期[^：:\n]*[：:]\s*(\d{2,3}/\d{1,2}/\d{1,2})")
SUB_RE = re.compile(r"^代.{0,12}子公司|^代.{0,6}公司")      # 代子公司公告的是外國子公司自己的股東會，不是母公司股東會


def week_range(asof: str, weeks: int = WEEKS) -> tuple[str, str]:
    """資料日所在週的週一，到第 weeks 週的週日（含）。"""
    d = date.fromisoformat(asof)
    mon = d - timedelta(days=d.weekday())
    return mon.isoformat(), (mon + timedelta(days=7 * weeks - 1)).isoformat()


def parse_sh_date(detail) -> str | None:
    """內文「股東(臨時)會召開日期：115/12/29」→ 西元 ISO；抓不到回 None（不猜）。"""
    m = SH_DATE.search(str(detail or ""))
    if not m:
        return None
    d = roc.roc_to_date(m.group(1))
    return d.isoformat() if d else None


def classify_subject(subj: str) -> str | None:
    """主旨分類：回 'sh'（股東會預告）或 None。已開完會的決議事項公告不算。"""
    s = re.sub(r"\s+", "", str(subj or ""))
    if not s or SH_DONE.search(s) or SUB_RE.search(s):
        return None
    return "sh" if SH_SUBJ.search(s) else None


def shareholder_events(material_news: pd.DataFrame | None, start: str, end: str) -> list[dict]:
    if material_news is None or material_news.empty:
        return []
    out, seen = [], set()
    for _, r in material_news.iterrows():
        if classify_subject(r.get("subject")) != "sh":
            continue
        d = parse_sh_date(r.get("detail"))
        if not d or not (start <= d <= end):
            continue
        code = str(r["code"])
        key = (code, d)
        if key in seen:                       # 同一場常有公告＋更正兩則
            continue
        seen.add(key)
        subj = re.sub(r"\s+", "", str(r.get("subject") or ""))
        out.append({"d": d, "k": "sh", "code": code, "name": str(r.get("name") or ""),
                    "label": "股東臨時會" if "臨時" in subj else "股東常會",
                    "title": subj[:60], "ann": str(r.get("date") or "")[:10]})
    return out


def dividend_events(div: pd.DataFrame | None, start: str, end: str, is_etf: bool) -> list[dict]:
    """除權息：同一檔同一個除息日的現金與股票股利合成一筆；金額欄是「現金股利（元／股）」。"""
    if div is None or div.empty:
        return []
    x = div[div["ex_date"].astype(str).between(start, end)]
    out = []
    for (code, d), g in x.groupby(["code", "ex_date"]):
        cash = g.loc[g["kind"] == "cash", "amount"].sum()
        stock = g.loc[g["kind"] == "stock", "amount"].sum()
        ev = {"d": str(d), "k": "div", "code": str(code), "etf": bool(is_etf),
              "cash": round(float(cash), 4) if cash and cash > 0 else None,
              "stock": round(float(stock), 4) if stock and stock > 0 else None,
              "pay": str(g["payment_date"].dropna().iloc[0]) if g["payment_date"].notna().any() else None}
        if ev["cash"] is None and ev["stock"] is None:
            continue
        out.append(ev)
    return out


def conf_events(material_news: pd.DataFrame | None, start: str, end: str) -> list[dict]:
    """法說會：直接重用財報日曆已解析好的 conf／invite（含時間、地點），只過濾日期。"""
    out = []
    for e in earnings.mops_events(material_news, set(), conf_all=True):
        if e["k"] in ("conf", "invite") and start <= e["d"] <= end:
            out.append({"d": e["d"], "k": "conf", "code": e["code"], "name": e.get("name", ""),
                        "time": e.get("time", ""), "place": e.get("place", ""), "title": e.get("title", "")[:60]})
    return out


def build(asof: str, names: dict, div: pd.DataFrame | None, etf_div: pd.DataFrame | None,
          material_news: pd.DataFrame | None) -> dict:
    start, end = week_range(asof)
    evs = (dividend_events(div, start, end, False) + dividend_events(etf_div, start, end, True)
           + shareholder_events(material_news, start, end) + conf_events(material_news, start, end))
    for e in evs:
        e["name"] = names.get(e["code"]) or e.get("name") or e["code"]
    order = {"div": 0, "conf": 1, "sh": 2}
    evs.sort(key=lambda e: (e["d"], order[e["k"]], e["code"]))
    mon = date.fromisoformat(start)
    return {"asof": asof, "start": start, "end": end,
            "weeks": [{"start": (mon + timedelta(days=7 * i)).isoformat(),
                       "end": (mon + timedelta(days=7 * i + 6)).isoformat()} for i in range(WEEKS)],
            "events": evs,
            "src": "資料來源：公開資訊觀測站重大訊息（法說會、股東會）、證交所／櫃買除權息公告、投信配息公告；日期以公告為準，可能異動"}
