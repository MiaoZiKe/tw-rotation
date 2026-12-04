"""選股探索頁（#explore）的預先計算欄位 —— site/data/explore.json。

為什麼要另外一份檔：探索頁的六個問題裡有四個需要「歷史」才能回答，而既有的全市場檔
（fundamental.json／stocks.json）只有「今天」：
  · 「相對便宜」要比的是**它自己過去五年的本益比**（DECISIONS #13：不跨族群比 PE），
    那份歷史只在個股頁 JSON（pe_history）裡，前端不可能一次載 2,000 檔個股頁。
  · 「走得穩」要 60 日波動度與均線位置（日 K 歷史）。
  · 「配息穩定」要逐年股利（dividends.by_year）。
  · 「法人在買」既有的 inst_streak.json 只列前 60 名，探索頁要的是全市場每一檔的連買天數。
所以在 build_payload 逐檔寫個股頁的那個迴圈裡，順手把這幾個數字抽出來（**只讀已經算好的東西，不多抓任何資料**）。

輸出刻意做成「欄位表＋列陣列」（cols／rows），不是每列一個 dict：2,000 檔 × 10 欄，
dict 形式的鍵名會吃掉一半以上的體積（實測 dict 約 380KB，列陣列約 140KB；上限 300KB）。
"""
from __future__ import annotations

import math

import pandas as pd

# 欄位順序 ＝ 前端 explore.js 的 COLS（兩邊一起改）
COLS = ["code", "vol60", "above20", "above60", "ret60", "pe_pct", "pe_n",
        "dy", "div_years", "buy_days", "net10", "tv20",
        # ★ 2026-10-05 第四版（四大面向）新增：籌碼面兩張、消息面兩張卡要的欄位
        "big_pct", "big_wchg", "mg_chg5", "ret5", "news7", "news_base", "mops7", "conf",
        # ★ 2026-12-04 選股策略「待補欄位」：基本面 2、籌碼面 7、消息面 4（口徑見各函式 docstring、DECISIONS）
        "pb", "debt", "f_days", "ft_days", "b400", "b400_wk", "big_wk", "ssr", "short_bal",
        "exd", "pun", "ntc", "bb_ago"]

# 籌碼沉澱與消息熱度的回看窗：都用「最近 N 個有資料的點」而不是日曆天，避免連假讓分母忽大忽小
MG_N = 5            # 融資餘額 5 個交易日變化
NEWS_DAYS = 7       # 近 7 日新聞則數
NEWS_BASE_DAYS = 28  # 基準：之前 28 天的平均每 7 日則數
CONF_AHEAD = 30     # 法說會：已公告、會議日在今天前 7 天～後 30 天內

# 大戶連增週數：兩個集保資料點相隔超過這麼多天就視為「中間缺週」，連增從這裡斷開（不把缺的那週當成有增加）
SH_GAP_DAYS = 10
# 處置／注意：「近 N 個交易日被列注意」的 N
NOTICE_N = 5
# 庫藏股重訊回看上限（天）：前端門檻可調 1～90，超過就不給天數
BB_MAX_DAYS = 90
BB_WORDS = ("買回", "庫藏股")

# 本益比歷史位置至少要幾季才算數：少於 8 季（兩年）的位置，一兩季的高低就會讓百分位亂跳
PE_MIN_Q = 8


def _r(v, nd=2):
    try:
        f = float(v)
    except (TypeError, ValueError):
        return None
    if math.isnan(f) or math.isinf(f):
        return None
    return round(f, nd)


def volatility(close: pd.Series, n: int = 60) -> float | None:
    """近 n 日日報酬的年化標準差（%）。×√252 是業界慣例，讓 25% 這種數字跟一般說法對得上。
    少於 n+1 根就不算（新股的前幾週波動本來就大，算出來會被當成「不穩」，其實是資料不夠）。"""
    c = pd.to_numeric(close, errors="coerce").dropna()
    if len(c) < n + 1:
        return None
    r = c.tail(n + 1).pct_change().dropna()
    if r.empty:
        return None
    return _r(float(r.std(ddof=1)) * math.sqrt(252) * 100, 1)


def pe_position(pe_now, pe_hist: list | None) -> tuple[float | None, int]:
    """目前本益比落在「自己過去各季本益比」的第幾百分位（0＝歷史最便宜、100＝歷史最貴）。
    虧損（pe 為空或 ≤0）不給位置 —— 虧損公司沒有本益比，硬算會把它排成「最便宜」。
    回傳 (百分位, 用了幾季)。"""
    vals = [float(x["pe"]) for x in (pe_hist or []) if isinstance(x, dict) and x.get("pe") not in (None, "")
            and _r(x.get("pe")) is not None and float(x["pe"]) > 0]
    now = _r(pe_now)
    if now is None or now <= 0 or len(vals) < PE_MIN_Q:
        return None, len(vals)
    below = sum(1 for v in vals if v < now)
    same = sum(1 for v in vals if v == now)
    return _r((below + 0.5 * same) / len(vals) * 100, 0), len(vals)


def dividend_streak(by_year: list | None, this_year: int) -> int:
    """連續有配現金股利的年數：從「去年」往回數，遇到沒配（cash ≤ 0）或資料不明（unknown 佔滿）就停。
    今年不算 —— 今年還沒過完，很多公司下半年才配，算進來會讓「連續」在年中突然斷掉。"""
    if not by_year:
        return 0
    yr = {}
    for x in by_year:
        if isinstance(x, dict) and x.get("year") is not None:
            yr[int(x["year"])] = x
    n = 0
    y = this_year - 1
    while y in yr:
        x = yr[y]
        cash = _r(x.get("cash")) or 0
        if cash <= 0:
            break
        n += 1
        y -= 1
    return n


def buy_streak(inst: pd.DataFrame | None) -> tuple[int, float | None]:
    """三大法人合計（inst_total）連續淨買超幾天（從最新一天往回數）＋近 10 日淨買超（張）。
    最新一天是賣超時回 0 —— 「連買」就是到今天為止還在買。"""
    if inst is None or not isinstance(inst, pd.DataFrame) or inst.empty or "inst_total" not in inst:
        return 0, None
    s = inst.sort_values("date")["inst_total"]
    s = pd.to_numeric(s, errors="coerce").fillna(0)
    n = 0
    for v in reversed(s.tolist()):
        if v > 0:
            n += 1
        else:
            break
    net = _r(float(s.tail(10).sum()) / 1000, 0)
    return n, (int(net) if net is not None else None)   # 整數張：JSON 少寫「.0」


def holder_change(sh: pd.DataFrame | None) -> tuple[float | None, float | None]:
    """千張大戶（集保分級 15：1,000 張以上）持股比例，以及跟上一週相比的變化（百分點）。
    集保每週公布一次，少於兩週就只給比例、不給變化（不拿 0 冒充「沒變」）。"""
    if sh is None or not isinstance(sh, pd.DataFrame) or sh.empty or "level" not in sh:
        return None, None
    g = sh[pd.to_numeric(sh["level"], errors="coerce") == 15]
    g = g.assign(pct=pd.to_numeric(g["pct"], errors="coerce")).dropna(subset=["pct"])
    g = g.drop_duplicates("date", keep="last").sort_values("date")
    if g.empty:
        return None, None
    now = _r(g["pct"].iloc[-1])
    if len(g) < 2:
        return now, None
    return now, _r(float(g["pct"].iloc[-1]) - float(g["pct"].iloc[-2]))


def margin_change(mg: pd.DataFrame | None, n: int = MG_N) -> float | None:
    """融資餘額近 n 個有資料的交易日變化率（%）。融資餘額太小（< 100 張）不算 —— 分母小，一兩張就變動幾十 %。"""
    if mg is None or not isinstance(mg, pd.DataFrame) or mg.empty or "margin_balance" not in mg:
        return None
    s = pd.to_numeric(mg.drop_duplicates("date", keep="last").sort_values("date")["margin_balance"],
                      errors="coerce").dropna()
    if len(s) <= n or float(s.iloc[-1 - n]) < 100:
        return None
    return _r((float(s.iloc[-1]) / float(s.iloc[-1 - n]) - 1) * 100, 1)


def _days_ago(dates, latest: str) -> list[int]:
    t0 = pd.Timestamp(str(latest)[:10])
    d = pd.to_datetime(pd.Series(list(dates), dtype="object").astype(str).str[:10], errors="coerce").dropna()
    return [(t0 - x).days for x in d]


def news_counts(dates, latest: str) -> tuple[int, float]:
    """近 7 日（含今天）提到這檔的新聞則數，以及之前 28 天的「平均每 7 日則數」當基準。
    未來日期（時區造成的 +1 天）算進近 7 日。"""
    ago = _days_ago(dates, latest)
    n7 = sum(1 for a in ago if a < NEWS_DAYS)
    base = sum(1 for a in ago if NEWS_DAYS <= a < NEWS_DAYS + NEWS_BASE_DAYS)
    return n7, _r(base / (NEWS_BASE_DAYS / NEWS_DAYS), 2)


def mops_recent(rows: list[dict] | None, latest: str) -> tuple[int, str | None]:
    """近 7 日重大訊息則數，以及「近期法說會」的會議日（公告標題含『法人說明會』或『法說會』，
    會議日落在今天前 7 天到後 30 天內；有多場取最近一場）。"""
    rows = rows or []
    ago = _days_ago([r.get("date") for r in rows], latest)
    m7 = sum(1 for a in ago if a < NEWS_DAYS)
    t0 = pd.Timestamp(str(latest)[:10])
    best = None
    for r in rows:
        subj = str(r.get("subject") or "")
        if "法人說明會" not in subj and "法說會" not in subj:
            continue
        occ = pd.to_datetime(str(r.get("occurred") or "")[:10], errors="coerce")
        if pd.isna(occ):
            continue
        delta = (occ - t0).days
        if -7 <= delta <= CONF_AHEAD and (best is None or abs(delta) < abs((pd.Timestamp(best) - t0).days)):
            best = occ.strftime("%Y-%m-%d")
    return m7, best


def _streak(mask) -> int:
    """布林序列從最後一個往回數連續 True 的個數。"""
    n = 0
    for v in reversed(list(mask)):
        if v:
            n += 1
        else:
            break
    return n


def foreign_streaks(inst: pd.DataFrame | None) -> tuple[int | None, int | None]:
    """(外資連續淨買超天數, 外資與投信「同一天都淨買超」的連續天數)，從最新一天往回數。

    · 外資用 foreign_total（外資＋外資自營商，跟證交所「外陸資買賣超」合計同口徑）。
    · 同買：同一天 foreign_total > 0 **且** trust > 0 才算一天；任一方賣超或持平就斷。
    · 沒有法人資料回 (None, None)（前端顯示「無資料」，不拿 0 冒充「沒在買」）。"""
    if inst is None or not isinstance(inst, pd.DataFrame) or inst.empty or "foreign_total" not in inst:
        return None, None
    d = inst.drop_duplicates("date", keep="last").sort_values("date")
    f = pd.to_numeric(d["foreign_total"], errors="coerce").fillna(0)
    t = pd.to_numeric(d["trust"], errors="coerce").fillna(0) if "trust" in d else pd.Series(0, index=d.index)
    return _streak(f > 0), _streak((f > 0) & (t > 0))


def _level_pct(sh: pd.DataFrame, levels) -> pd.DataFrame:
    g = sh[pd.to_numeric(sh["level"], errors="coerce").isin(list(levels))]
    g = g.assign(pct=pd.to_numeric(g["pct"], errors="coerce")).dropna(subset=["pct"])
    g = g.drop_duplicates(["date", "level"], keep="last")
    return g.groupby("date")["pct"].sum().sort_index().reset_index()


def _up_weeks(g: pd.DataFrame) -> int | None:
    """持股比例「比上一週高」連續幾週（從最新一週往回數）。少於兩週回 None；中間缺週（相隔 > SH_GAP_DAYS 天）就斷。"""
    if len(g) < 2:
        return None
    dt = pd.to_datetime(g["date"].astype(str).str[:10], errors="coerce").tolist()
    pc = g["pct"].astype(float).tolist()
    n = 0
    for i in range(len(pc) - 1, 0, -1):
        if pd.isna(dt[i]) or pd.isna(dt[i - 1]) or (dt[i] - dt[i - 1]).days > SH_GAP_DAYS:
            break
        if pc[i] > pc[i - 1] + 1e-9:
            n += 1
        else:
            break
    return n


def holder_streaks(sh: pd.DataFrame | None) -> tuple[float | None, int | None, int | None]:
    """(400 張以上大戶持股比例 %, 400 張以上連增週數, 千張大戶連增週數)。

    口徑（DECISIONS 2026-12-04，待 Andy 確認）：集保股權分散表分級 12（400,001～600,000 股）、
    13、14、15（1,000,001 股以上）四級的「占集保庫存數比例」相加 ＝ 400 張以上大戶持股比例。
    千張大戶只取分級 15（跟既有 holder_change 同口徑）。17＝合計、16＝差異調整，一律不加。"""
    if sh is None or not isinstance(sh, pd.DataFrame) or sh.empty or "level" not in sh:
        return None, None, None
    g400 = _level_pct(sh, (12, 13, 14, 15))
    g1000 = _level_pct(sh, (15,))
    b400 = _r(g400["pct"].iloc[-1]) if len(g400) else None
    return b400, _up_weeks(g400), _up_weeks(g1000)


def short_ratio(mg: pd.DataFrame | None) -> tuple[float | None, int | None]:
    """(券資比 %, 融券餘額 張)，用該檔最新一個有資料的交易日。

    券資比 ＝ 融券餘額 ÷ 融資餘額 × 100。融資餘額 ≤ 0 時不給券資比（除以零），融券餘額照給。"""
    if mg is None or not isinstance(mg, pd.DataFrame) or mg.empty or "short_balance" not in mg:
        return None, None
    d = mg.drop_duplicates("date", keep="last").sort_values("date")
    sb = pd.to_numeric(d["short_balance"], errors="coerce")
    mb = pd.to_numeric(d["margin_balance"], errors="coerce") if "margin_balance" in d else pd.Series(dtype=float)
    if sb.dropna().empty:
        return None, None
    s_ = float(sb.iloc[-1]) if pd.notna(sb.iloc[-1]) else None
    if s_ is None:
        return None, None
    m_ = float(mb.iloc[-1]) if len(mb) and pd.notna(mb.iloc[-1]) else None
    ratio = _r(s_ / m_ * 100, 1) if (m_ is not None and m_ > 0) else None
    return ratio, int(round(s_))


def buyback_ago(rows: list[dict] | None, latest: str) -> int | None:
    """最近一則「主旨含『買回』或『庫藏股』」的重大訊息距今幾天（0＝最新交易日當天）；BB_MAX_DAYS 內沒有回 None。
    只看公告日（date），未來日期（時區）當 0。"""
    if not latest:
        return None
    t0 = pd.Timestamp(str(latest)[:10])
    best = None
    for r in rows or []:
        subj = str(r.get("subject") or "")
        if not any(w in subj for w in BB_WORDS):
            continue
        d = pd.to_datetime(str(r.get("date") or "")[:10], errors="coerce")
        if pd.isna(d):
            continue
        a = max(0, (t0 - d).days)
        if a <= BB_MAX_DAYS and (best is None or a < best):
            best = a
    return best


def debt_ratios(balance_q: pd.DataFrame | None, latest: str) -> dict:
    """代號 → 負債比 %（最近一季、**法定可用日 announce_date ≤ 最新交易日** 的那一季）。

    負債比 ＝ (總資產 − 母公司業主權益) ÷ 總資產 × 100。資料湖的資產負債表只存了總資產與母公司權益
    （pipeline/sources/finmind.py _BS_FIELDS），沒有「負債總額」與「非控制權益」，所以分子裡含非控制權益，
    有子公司少數股權的集團會**略高估**（DECISIONS 2026-12-04 記這個限制）。
    總資產 ≤ 0 或缺值不給；算出 < 0（母公司權益 > 總資產，資料異常）也不給。"""
    if balance_q is None or not isinstance(balance_q, pd.DataFrame) or balance_q.empty:
        return {}
    b = balance_q.copy()
    if "announce_date" in b:
        b = b[b["announce_date"].astype(str).str[:10] <= str(latest)[:10]]
    if b.empty:
        return {}
    b["qidx"] = pd.to_numeric(b["year"], errors="coerce") * 4 + pd.to_numeric(b["quarter"], errors="coerce")
    b = b.dropna(subset=["qidx"]).sort_values(["code", "qidx"]).groupby("code").tail(1)
    ta = pd.to_numeric(b["total_assets"], errors="coerce")
    eq = pd.to_numeric(b["equity_parent"], errors="coerce")
    out = {}
    for c, a, e in zip(b["code"].astype(str), ta, eq):
        if pd.isna(a) or pd.isna(e) or a <= 0:
            continue
        v = (1 - e / a) * 100
        if 0 <= v <= 100:
            out[c] = _r(v, 1)
    return out


def pb_ratios(official: pd.DataFrame | None, computed: pd.DataFrame | None) -> dict:
    """代號 → 股價淨值比。先用證交所每日本益比殖利率淨值比（valuation_daily.pb，交易所公布值），
    沒有的（上櫃目前不在那張表）退回 收盤 ÷ 每股淨值（fundamental.valuation 的 pb，BPS 已照股本變動換算）。
    ≤ 0 一律不給（淨值為負的公司 PBR 沒有意義）。"""
    out: dict = {}
    for df in (computed, official):            # 後寫的蓋前面：官方值優先
        if df is None or not isinstance(df, pd.DataFrame) or df.empty or "pb" not in df:
            continue
        for c, v in zip(df["code"].astype(str), pd.to_numeric(df["pb"], errors="coerce")):
            if pd.notna(v) and v > 0:
                out[c] = _r(v, 2)
    return out


def next_exdiv(events: pd.DataFrame | None, latest: str) -> dict:
    """代號 → 距下次除權息交易日幾天（日曆天；0＝最新交易日當天）。
    只看已公告（announce_date ≤ 最新交易日）且除權息日 ≥ 最新交易日的事件；現金、股票取最近一個。"""
    if events is None or not isinstance(events, pd.DataFrame) or events.empty or "ex_date" not in events:
        return {}
    e = events.copy()
    day = str(latest)[:10]
    e["_ex"] = e["ex_date"].astype(str).str[:10]
    e = e[e["_ex"] >= day]
    if "announce_date" in e:
        ad = e["announce_date"].astype(str).str[:10]
        e = e[(ad <= day) | e["announce_date"].isna()]
    t0 = pd.Timestamp(day)
    out: dict = {}
    for c, x in zip(e["code"].astype(str), pd.to_datetime(e["_ex"], errors="coerce")):
        if pd.isna(x):
            continue
        d = (x - t0).days
        if c not in out or d < out[c]:
            out[c] = d
    return out


def risk_flags(notice: pd.DataFrame | None, punish: pd.DataFrame | None, latest: str,
               recent_dates: list | None = None) -> dict:
    """代號 → (處置中 0/1, 近 NOTICE_N 個交易日被列「注意股」的次數)。

    · 處置：公告日 ≤ 最新交易日，且處置迄日 ≥ 最新交易日（含「今天盤後公告、明天起處置」的，選股是給下一個交易日用的）。
    · 注意：recent_dates＝最近 NOTICE_N 個交易日（由呼叫端用價量表的日期給，不用執行當下日期）；
      沒給就只看最新交易日當天。"""
    day = str(latest)[:10]
    out: dict = {}
    if punish is not None and isinstance(punish, pd.DataFrame) and not punish.empty and "end" in punish:
        p = punish[(punish["date"].astype(str).str[:10] <= day) & (punish["end"].astype(str).str[:10] >= day)]
        for c in p["code"].astype(str).unique():
            out[c] = [1, 0]
    if notice is not None and isinstance(notice, pd.DataFrame) and not notice.empty:
        ds = {str(x)[:10] for x in (recent_dates or [day])}
        n = notice[notice["date"].astype(str).str[:10].isin(ds)].drop_duplicates(["date", "code"])
        for c, k in n.groupby(n["code"].astype(str)).size().items():
            out.setdefault(c, [0, 0])[1] = int(k)
    return {c: tuple(v) for c, v in out.items()}


def stock_row(code: str, *, close: pd.Series, ma20, ma60, turnover: pd.Series,
              pe_now, pe_hist, dividends: dict | None, inst: pd.DataFrame | None,
              this_year: int, shareholding: pd.DataFrame | None = None,
              margin: pd.DataFrame | None = None, news_dates=None, mops: list | None = None,
              latest: str | None = None, pb=None, debt=None, exd=None,
              risk: tuple | None = None) -> list:
    """一檔一列（順序照 COLS）。pb／debt／exd／risk 由呼叫端用全市場表先算好（pb_ratios、debt_ratios、
    next_exdiv、risk_flags）再逐檔傳進來，避免每檔重掃一次全表。"""
    c = pd.to_numeric(close, errors="coerce").dropna()
    last = float(c.iloc[-1]) if len(c) else None
    ret60 = None
    if len(c) > 60 and c.iloc[-61]:
        ret60 = _r((last / float(c.iloc[-61]) - 1) * 100, 1)
    a20 = 1 if (last is not None and _r(ma20) is not None and last > float(ma20)) else 0
    a60 = 1 if (last is not None and _r(ma60) is not None and last > float(ma60)) else 0
    pct, n = pe_position(pe_now, pe_hist)
    dv = dividends or {}
    dy = _r(dv.get("yield_ttm"), 2)
    dyears = dividend_streak(dv.get("by_year"), this_year)
    bd, net10 = buy_streak(inst)
    tv = pd.to_numeric(turnover, errors="coerce").dropna().tail(20)
    tv20 = _r(float(tv.mean()) / 1e6, 1) if len(tv) else None      # 百萬元
    ret5 = None
    if len(c) > 5 and c.iloc[-6]:
        ret5 = _r((last / float(c.iloc[-6]) - 1) * 100, 1)
    big_pct, big_wchg = holder_change(shareholding)
    mg5 = margin_change(margin)
    day = latest or ""   # 沒給最新交易日就不算消息面（不拿執行當下日期當交易日，CLAUDE.md 第 3 條）
    n7, nbase = news_counts(news_dates or [], day) if day else (0, 0)
    m7, conf = mops_recent(mops, day) if day else (0, None)
    fd, ftd = foreign_streaks(inst)
    b400, b400w, bigw = holder_streaks(shareholding)
    ssr, sbal = short_ratio(margin)
    bb = buyback_ago(mops, day) if day else None
    pun, ntc = risk if risk else (0, 0)
    return [code, volatility(c), a20, a60, ret60, pct, n, dy, dyears, bd, net10, tv20,
            big_pct, big_wchg, mg5, ret5, n7, nbase, m7, conf,
            _r(pb), _r(debt, 1), fd, ftd, b400, b400w, bigw, ssr, sbal, exd, pun, ntc, bb]


def payload(rows: list[list], asof: str) -> dict:
    """ETF（代號 00 開頭）不收：前端選股頁本來就跳過、族群同業估值（peerval）也只比普通股；
    省下約 15% 列數，讓 2026-12-04 新增 13 欄後仍守住 300KB 上限。"""
    rows = [r for r in rows if r and not str(r[0]).startswith("00")]
    return {"v": 1, "asof": asof, "cols": COLS, "rows": rows}


# ---------------------------------------------------------------------------
# ★ 2026-12-04 選股策略「技術面可調參數」要的日 K（site/data/tech_bars.json）
#   Andy：「技術面需要多 KD RSI MACD 均線可以新增 5 10 20 30 60 240…上面的數值都可以做調整」。
#   使用者改了 MA／KD／RSI 的週期，前端就得自己用日 K 重算，所以要一份全市場（過濾後）的 K 線。
#   只讀 build_payload 逐檔迴圈裡已經算好的 `ind`／`g`，不多抓任何資料。
#   體積：收盤 ×100 取整後差分、高低用「相對收盤的差」、成交量用張，cols/rows 格式（不是每檔一個 dict）。
# ---------------------------------------------------------------------------
BARS_COLS = ["code", "c0", "dc", "dh", "dl", "v"]
BARS_N_CLOSE = 260      # 最近 260 根還原收盤（MA240 至少要 240 根，多給 20 根讓「近 k 日內交叉」算得出來）
BARS_N_HL = 80          # 最近 80 根最高／最低／成交量（KD、布林、量比、創新高都夠用）
BARS_MIN_TV = 10_000_000  # 近 20 日平均成交值下限（元）＝ 1,000 萬元，跟前端 MIN_TV 同口徑


def bars_row(code: str, *, close: pd.Series, high: pd.Series, low: pd.Series,
             volume: pd.Series | None, turnover: pd.Series) -> list | None:
    """一檔一列 [code, c0, dc[], dh[], dl[], v[]]；不合格（ETF、冷門股、資料太短）回 None。

    · c0＝第一根收盤 ×100 取整；dc＝之後每根相對前一根的差（×100 取整的差分，還原時累加即可）。
    · dh／dl＝最近 80 根「最高／最低 − 收盤」×100 取整（最高 ≥ 收盤 → dh ≥ 0；最低 ≤ 收盤 → dl ≤ 0）。
    · v＝最近 80 根成交量（張＝股數 ÷ 1000，四捨五入）；沒有成交量欄就給空陣列（前端量比類條件取不到值＝不符合）。
    """
    if not code or str(code).startswith("00"):          # ETF（代號 00 開頭）不收，口徑同 explore.js
        return None
    tv = pd.to_numeric(turnover, errors="coerce").dropna().tail(20)
    if len(tv) < 20 or float(tv.mean()) < BARS_MIN_TV:
        return None
    c = pd.to_numeric(close, errors="coerce").dropna().tail(BARS_N_CLOSE)
    if len(c) < 30:
        return None
    ci = [int(round(float(x) * 100)) for x in c]
    dc = [ci[i] - ci[i - 1] for i in range(1, len(ci))]
    n = min(BARS_N_HL, len(c))
    cc = c.tail(n)
    h = pd.to_numeric(high, errors="coerce").reindex(cc.index)
    lo = pd.to_numeric(low, errors="coerce").reindex(cc.index)
    dh, dl = [], []
    for i, (cv, hv, lv) in enumerate(zip(cc, h, lo)):
        # 缺最高／最低就用收盤本身（差 0），不讓一個缺值讓整檔掉出去
        dh.append(int(round((float(hv) - float(cv)) * 100)) if pd.notna(hv) else 0)
        dl.append(int(round((float(lv) - float(cv)) * 100)) if pd.notna(lv) else 0)
    if volume is not None:
        vv = pd.to_numeric(volume, errors="coerce").reindex(cc.index).fillna(0)
        v = [int(round(float(x) / 1000)) for x in vv]
    else:
        v = []
    return [str(code), ci[0], dc, dh, dl, v]


def bars_payload(rows: list[list], asof: str) -> dict:
    return {"v": 1, "asof": asof, "cols": BARS_COLS, "n_close": BARS_N_CLOSE, "n_hl": BARS_N_HL,
            "rows": [r for r in rows if r]}


# ---------------------------------------------------------------------------
# ★ 2026-12-04 選股策略「自訂組合篩選」（Andy：「技術面除了 20MA 以上、KD、RSI 也要金色交叉，還可以設定時間週期
#   15min 1H 4H 1D 1W 1M 1Season 1Y」；「依據我的概念做其他面出來」）
#   做法：日 K 照舊（tech_bars.json）；週／月／季／年由「同一份還原日 K」重採樣；1 小時／4 小時由資料湖已有的全市場
#   60 分 K 現場合併；15 分全市場沒有歷史（只有 456 檔的 tape_5m 成交快照，無 OHLC）→ 前端灰掉。
#   不多抓任何資料、不寫資料湖；輸出格式與 tech_bars 相同（c0＋差分），前端同一支 decode 就能用。
# ---------------------------------------------------------------------------
TF_SPEC = {      # 週期代號 → (檔名, 收盤根數上限, 高低量根數上限)
    "W": ("tech_bars_w", 260, 40), "M": ("tech_bars_m", 120, 36), "Q": ("tech_bars_q", 60, 24), "Y": ("tech_bars_y", 20, 20),
    "H1": ("tech_bars_h1", 240, 120), "H4": ("tech_bars_h4", 120, 60),
}


def _pack_bars(code: str, c: pd.Series, h: pd.Series, lo: pd.Series, v: pd.Series | None,
               n_close: int, n_hl: int, min_close: int = 2) -> list | None:
    """把一組（已按時間排序、同索引）的收盤／最高／最低／量打成 tech_bars 的一列 [code, c0, dc, dh, dl, v]。"""
    c = pd.to_numeric(c, errors="coerce").dropna().tail(n_close)
    if len(c) < min_close:
        return None
    ci = [int(round(float(x) * 100)) for x in c]
    dc = [ci[i] - ci[i - 1] for i in range(1, len(ci))]
    n = min(n_hl, len(c))
    cc = c.tail(n)
    hh = pd.to_numeric(h, errors="coerce").reindex(cc.index)
    ll = pd.to_numeric(lo, errors="coerce").reindex(cc.index)
    dh = [int(round((float(a) - float(b)) * 100)) if pd.notna(a) else 0 for a, b in zip(hh, cc)]
    dl = [int(round((float(a) - float(b)) * 100)) if pd.notna(a) else 0 for a, b in zip(ll, cc)]
    if v is not None:
        vv = pd.to_numeric(v, errors="coerce").reindex(cc.index).fillna(0)
        vol = [int(round(float(x) / 1000)) for x in vv]
    else:
        vol = []
    return [str(code), ci[0], dc, dh, dl, vol]


def resample_row(code: str, tf: str, *, dates: pd.Series, close: pd.Series, high: pd.Series, low: pd.Series,
                 volume: pd.Series | None) -> list | None:
    """日 K → 週（W）／月（M）／季（Q）／年（Y）K：收＝期末收、高＝期內最高、低＝期內最低、量＝期內合計。
    最後一根是「進行中」的這週／月／季／年（還沒收完），跟看盤軟體一致。"""
    n_close, n_hl = TF_SPEC[tf][1], TF_SPEC[tf][2]
    d = pd.DataFrame({"high": pd.to_numeric(high, errors="coerce"), "low": pd.to_numeric(low, errors="coerce"),
                      "close": pd.to_numeric(close, errors="coerce")})
    d["volume"] = pd.to_numeric(volume, errors="coerce") if volume is not None else 0.0
    d.index = pd.to_datetime(pd.Series(dates).astype(str).str[:10].values, errors="coerce")
    d = d[d.index.notna() & d["close"].notna()]
    if d.empty:
        return None
    per = d.index.to_period({"W": "W", "M": "M", "Q": "Q", "Y": "Y"}[tf])
    g = d.groupby(per)
    agg = pd.DataFrame({"close": g["close"].last(), "high": g["high"].max(), "low": g["low"].min(), "volume": g["volume"].sum()})
    return _pack_bars(code, agg["close"], agg["high"], agg["low"], agg["volume"] if volume is not None else None,
                      n_close, n_hl)


def m60_row(code: str, tf: str, bars: pd.DataFrame | None) -> list | None:
    """資料湖的 60 分 K → 1 小時（H1，原樣）或 4 小時（H4，連續 4 根併 1 根，跟個股頁 industry.js 同做法，
    從最新一根往回數，所以最新一根一定是完整的 4 根）。60 分 K 是當時的實際價（未還原），只有約兩個月，
    所以長週期指標會「K 棒不足」。"""
    if bars is None or bars.empty or not {"close", "high", "low"} <= set(bars.columns):
        return None
    n_close, n_hl = TF_SPEC[tf][1], TF_SPEC[tf][2]
    b = bars.reset_index(drop=True)
    vol = b["volume"] if "volume" in b else None
    if tf == "H1":
        return _pack_bars(code, b["close"], b["high"], b["low"], vol, n_close, n_hl)
    n = (len(b) // 4) * 4
    if n < 8:
        return None
    b = b.iloc[len(b) - n:].reset_index(drop=True)
    grp = b.index // 4
    g = b.groupby(grp)
    v4 = g["volume"].sum() if vol is not None else None
    return _pack_bars(code, g["close"].last(), g["high"].max(), g["low"].min(), v4, n_close, n_hl)


def tf_payload(rows: list[list], asof: str, tf: str) -> dict:
    return {"v": 1, "tf": tf, "asof": asof, "cols": BARS_COLS, "n_close": TF_SPEC[tf][1], "n_hl": TF_SPEC[tf][2],
            "rows": [r for r in rows if r]}


# ---------------------------------------------------------------------------
# ★ 其他三面向「期間」要的歷史（site/data/combo_hist.json，lazy 載入）
#   欄位口徑：全部由 build_payload 逐檔迴圈已組好的 page（profit／revenue／dividends）與已切好的
#   inst／margin／shareholding／news／mops 切片取，不多讀湖。序列一律 舊→新。
# ---------------------------------------------------------------------------
HIST_COLS = ["code", "roey", "epsy", "gmq", "epsq", "ryy", "dyy", "dcy",
             "fi", "tr", "tt", "mb", "sb", "bg", "b4", "nw", "mp", "bbn"]
HIST_DAYS = 60


def _tail_list(vals, n: int, nd: int | None = 1) -> list:
    out = []
    for x in list(vals)[-n:]:
        r = _r(x, nd) if nd is not None else x
        out.append(r)
    return out


def equity_by_year(balance_q: pd.DataFrame | None, latest: str) -> dict:
    """代號 → {年度: 該年度最後一季的母公司權益}，只收法定可用日 ≤ 最新交易日的。年度 ROE 的分母。"""
    if balance_q is None or not isinstance(balance_q, pd.DataFrame) or balance_q.empty:
        return {}
    b = balance_q.copy()
    if "announce_date" in b:
        b = b[b["announce_date"].astype(str).str[:10] <= str(latest)[:10]]
    b["y"] = pd.to_numeric(b["year"], errors="coerce")
    b["q"] = pd.to_numeric(b["quarter"], errors="coerce")
    b = b.dropna(subset=["y", "q"])
    b = b[b["q"] == 4]
    out: dict = {}
    for c, y, e in zip(b["code"].astype(str), b["y"], pd.to_numeric(b["equity_parent"], errors="coerce")):
        if pd.notna(e) and e > 0:
            out.setdefault(c, {})[int(y)] = float(e)
    return out


def hist_row(code: str, *, profit: dict | None, revenue: dict | None, dividends: dict | None,
             equity: dict | None, inst: pd.DataFrame | None, margin: pd.DataFrame | None,
             shareholding: pd.DataFrame | None, news_dates=None, mops: list | None = None,
             latest: str = "", this_year: int = 0) -> list:
    """一檔一列（順序照 HIST_COLS）。取不到的序列給空陣列（前端顯示「無資料」，不補 0）。"""
    # --- 基本面（年度／季度／月度序列）---
    roey, epsy = [], []
    for y in (profit or {}).get("yearly") or []:
        if not isinstance(y, dict) or y.get("partial") or y.get("quarters") != 4:
            continue
        yr, ni = y.get("year"), y.get("net_income")
        eq = (equity or {}).get(int(yr)) if yr is not None else None
        roey.append(_r(float(ni) / eq * 100, 1) if (ni is not None and eq) else None)
        epsy.append(_r(y.get("eps"), 2))
    qs = (profit or {}).get("quarters") or []
    gmq = _tail_list([q[2] for q in qs if len(q) > 5], 20, 1)
    epsq = _tail_list([q[5] for q in qs if len(q) > 5], 20, 2)
    ryy = _tail_list([m[2] for m in ((revenue or {}).get("monthly") or []) if len(m) > 2], 60, 1)
    dyy, dcy = [], []
    for y in (dividends or {}).get("by_year") or []:
        if not isinstance(y, dict) or y.get("partial") or y.get("year") is None or int(y["year"]) >= this_year:
            continue
        dyy.append(_r(y.get("cash_yield"), 2))
        dcy.append(_r(y.get("cash"), 2))
    # --- 籌碼面（日序列，張）---
    fi = tr = tt = []
    if inst is not None and isinstance(inst, pd.DataFrame) and not inst.empty:
        d = inst.drop_duplicates("date", keep="last").sort_values("date").tail(HIST_DAYS)

        def lots(col):
            return [int(round(float(x) / 1000)) for x in pd.to_numeric(d[col], errors="coerce").fillna(0)] if col in d else []
        fi, tr, tt = lots("foreign_total"), lots("trust"), lots("inst_total")
    mb = sb = []
    if margin is not None and isinstance(margin, pd.DataFrame) and not margin.empty:
        d = margin.drop_duplicates("date", keep="last").sort_values("date").tail(HIST_DAYS + 1)
        mb = [None if pd.isna(x) else int(round(float(x))) for x in pd.to_numeric(d.get("margin_balance"), errors="coerce")] \
            if "margin_balance" in d else []
        sb = [None if pd.isna(x) else int(round(float(x))) for x in pd.to_numeric(d.get("short_balance"), errors="coerce")] \
            if "short_balance" in d else []
    bg, b4 = [], []
    if shareholding is not None and isinstance(shareholding, pd.DataFrame) and not shareholding.empty and "level" in shareholding:
        bg = [_r(x, 2) for x in _level_pct(shareholding, (15,))["pct"].tail(9)]
        b4 = [_r(x, 2) for x in _level_pct(shareholding, (12, 13, 14, 15))["pct"].tail(9)]
    # --- 消息面（近 7／30／90 日則數；日曆天，含今天）---
    def cnt3(dates):
        ago = _days_ago(dates, latest) if latest else []
        return [sum(1 for a in ago if a < w) for w in (7, 30, 90)]
    nw = cnt3(news_dates or [])
    mp = cnt3([r.get("date") for r in (mops or [])])
    bbn = cnt3([r.get("date") for r in (mops or []) if any(w in str(r.get("subject") or "") for w in BB_WORDS)])
    return [str(code), roey, epsy, gmq, epsq, ryy, dyy, dcy, fi, tr, tt, mb, sb, bg, b4, nw, mp, bbn]


def hist_payload(rows: list[list], asof: str, news_from: str = "", mops_from: str = "") -> dict:
    return {"v": 1, "asof": asof, "cols": HIST_COLS, "news_from": news_from, "mops_from": mops_from,
            "rows": [r for r in rows if r]}
