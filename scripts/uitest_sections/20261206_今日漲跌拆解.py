# 驗收段落「今日漲跌拆解1206」—— P-1205-D2 今日漲跌拆解（site/dayattr.js，資料 data/day_attr.json）
# 這支由 _uitest.py 用 exec 載入它自己的全域命名空間：ok()、wait_until()、_p12_ctx()、P12_INL、SITE 直接可用，不要 import _uitest。
# ⚠ 全域名稱一律用 _DA1206_ 開頭（所有段落 exec 進同一個命名空間）。
# 真的操作（讀本機 site/data/day_attr.json 的真資料，斷言一律跟 JSON 比，不寫死數字）：
#   0. 功能鍵 stock.dayattr／stock.dayattr.own：登記（bool、own 有 veil #daOwn 與 note）、plan_presets 四方案值（own 訪客 false）、lims 不寫、
#      在「編輯：新會員體驗」清單、有公告 f-20261206-day-attr（aud all、站內連結 #stock/2330）
#   1. 註冊會員 1440：橫棒在 K 線卡名稱區下方（#riskBar 或 #skHead 之後）、一行字的四個數字＝JSON、三段寬度比＝|數字|比、
#      正負在 0 軸兩側、三色互不相同、小字「依今日價量計算，不是原因解釋」、按「?」看得到 method；換一檔數字真的跟著換；離開個股頁拿掉；
#      flag（beta1／thin）有小字；法遵字眼不出現
#   2. 訪客：#daOwn 被鎖（一行備註「免費註冊看個股層」、不彈大卡、自己的數字不外露），大盤與族群兩段看得到且數字＝JSON
#   3. 手機 390：整頁不橫捲、先只看到橫棒＋「今日 +X%」、三個數字藏著；按「拆解」真的展開三個數字、再按收起；所有字 ≥ 11px
import json as _da1206_json

_DA1206_BAD = ("買進", "賣出", "便宜", "高估", "低估", "可買", "避開", "建議")


def _da1206_pct(v):
    x = round(v * 100 + (1e-9 if v >= 0 else -1e-9)) / 100
    s = "0.00" if x == 0 else f"{x:.2f}"
    return ("+" if x > 0 else "") + s + "%"


def t_dayattr_1206(b, base, code):
    T = "今日漲跌拆解1206"
    errs: list = []
    D = _da1206_json.load(open(str(SITE / "data" / "day_attr.json"), encoding="utf-8"))
    cols = D["cols"]
    row = lambda cd: dict(zip(cols, D["stocks"][cd]))  # noqa: E731
    pick = lambda cond: next((cd for cd in D["stocks"] if cond(row(cd))), None)  # noqa: E731
    # 主測股：2330 在 JSON 裡且沒有 flag 最好；否則找一檔三段都不為 0 的
    main = "2330" if "2330" in D["stocks"] and not row("2330")["flag"] else pick(lambda r: not r["flag"] and r["mk"] and r["gp"] and r["own"])
    # 第二檔：三段都不為 0、跟主測股漲跌不同、在 site/data/stock/ 有個股檔（個股頁才畫得出來）
    other = next((cd for cd in D["stocks"] if cd != main and not row(cd)["flag"] and row(cd)["mk"] and row(cd)["gp"] and row(cd)["own"]
                  and row(cd)["r"] != row(main)["r"] and (SITE / "data" / "stock" / f"{cd}.json").exists()), None)
    has = lambda cd: (SITE / "data" / "stock" / f"{cd}.json").exists()  # noqa: E731
    c_b1 = next((cd for cd in D["stocks"] if row(cd)["flag"] == "beta1" and has(cd)), None)
    c_ha = next((cd for cd in D["stocks"] if row(cd)["flag"] == "halt" and has(cd)), None)
    c_th = next((cd for cd in D["stocks"] if row(cd)["flag"] == "thin" and has(cd)), None)

    def agree(pg):
        ag = pg.get_by_role("button", name="同意並繼續")
        if ag.count() and ag.first.is_visible():
            ag.first.click(); pg.wait_for_timeout(300)

    def stock(pg, cd, fresh=True):
        if fresh:
            pg.goto(base + "#stock/" + cd, wait_until="domcontentloaded")
        else:
            pg.evaluate(f"() => {{ location.hash = '#stock/{cd}'; }}")
        want_ = f"() => {{ const c = document.getElementById('daBar'); return !!c && c.dataset.code === '{cd}' && !!c.querySelector('.da-line'); }}"
        r_ = wait_until(pg, want_, 30000)
        pg.wait_for_timeout(800)                       # 個股頁載完後總覽會再重畫一次，條會被補回來：等穩了再讀
        r_ = r_ and wait_until(pg, want_, 8000)
        if not r_:
            ok(f"{T} 個股頁 {cd} 的拆解條畫得出來", False, pg.evaluate("() => [location.hash, !!document.getElementById('skChartCard'), !!document.getElementById('daBar'), window.TwDayAttr && TwDayAttr._err()]"))
        return r_

    read = lambda pg: pg.evaluate("""() => { const e = document.getElementById('daBar'); const q = (s) => e.querySelector(s);
        const num = (k) => { const n = e.querySelector('.da-n[data-k="' + k + '"]'); return n ? n.textContent : null; };
        const tr = q('.da-track').getBoundingClientRect(), ax = q('.da-axis').getBoundingClientRect();
        return { code: e.dataset.code, r: num('r'), mk: num('mk'), gp: num('gp'), own: num('own'), line: q('.da-line').innerText, fine: q('.da-fine').innerText,
          prev: e.previousElementSibling && e.previousElementSibling.id, card: !!e.closest('#skChartCard'),
          trW: tr.width, axX: ax.left + ax.width / 2 - tr.left,
          segs: [...e.querySelectorAll('.da-seg')].map(s => { const r = s.getBoundingClientRect(); return { k: s.dataset.k, v: +s.dataset.v, w: r.width, l: r.left - tr.left, bg: getComputedStyle(s).backgroundColor }; }) }; }""")

    # ------------------------------------------------------------ 0. 登記
    c = _p12_ctx(b, plan="free")
    pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    stock(pg, main); agree(pg)
    d = pg.evaluate("""() => { const F = TwFeatures, P = TW_PLAN_PRESETS, keys = ['stock.dayattr', 'stock.dayattr.own'];
        const tier = (k) => P.tiers.find(t => t.key === k);
        const BAN = ['mkt.cand', 'mkt.cand.n', 'explore.list', 'explore.list.n', 'stock.ai', 'stock.mtf', 'live.tick', 'stock.k_min'];
        const ed = F.list.filter(f => f.kind === 'bool' && !f.adminOnly && f.cat !== 'grp' && !BAN.includes(f.id)).map(f => f.id);
        return { reg: keys.map(k => { const f = F.byId(k); return f && [f.kind, !!f.limBy, ((f.veil || [])[0] || [])[0] || '', !!f.note, f.route.source]; }),
          lims: ['guest', 'free', 'plus', 'pro'].map(t => keys.map(k => tier(t).lims[k] == null ? null : tier(t).lims[k])),
          feats: ['guest', 'free', 'plus', 'pro'].map(t => keys.map(k => tier(t).feats[k])),
          inEditor: keys.map(k => ed.includes(k)) }; }""")
    ok(f"{T} stock.dayattr 登記：bool、沒有每日次數、不蓋 veil（小條不蓋大卡）", d["reg"][0][:3] == ["bool", False, ""], d["reg"])
    ok(f"{T} stock.dayattr.own 登記：bool、veil＝#daOwn、有 note（一行備註）、沒有每日次數", d["reg"][1][:4] == ["bool", False, "#daOwn", True], d["reg"])
    ok(f"{T} plan_presets.js：四方案 stock.dayattr 都 true；stock.dayattr.own 訪客 false、註冊會員／Plus／Pro true；lims 都不寫",
       d["feats"] == [[True, False], [True, True], [True, True], [True, True]] and all(x is None for r_ in d["lims"] for x in r_), (d["feats"], d["lims"]))
    ok(f"{T} 「編輯：新會員體驗」清單列得到兩個鍵（不在法遵禁止清單）", all(d["inEditor"]), d["inEditor"])
    notes = _da1206_json.load(open(str(SITE / "notices" / "features.json"), encoding="utf-8"))
    nt = [n for n in notes if n.get("id") == "f-20261206-day-attr"]
    ok(f"{T} 同一個 commit 有「功能更新」公告（f-20261206-day-attr、給所有人、有 #stock/2330 站內連結）",
       len(nt) == 1 and nt[0]["aud"] == "all" and "](#stock/2330)" in nt[0]["body"], nt[:1])
    for bad in _DA1206_BAD:
        ok(f"{T} 法遵：公告不出現「{bad}」", not nt or bad not in nt[0]["title"] + nt[0]["body"])

    # ------------------------------------------------------------ 1. 註冊會員 1440
    R = row(main)
    g = D["groups"].get(R["gid"], {})
    s = read(pg)
    ok(f"{T} ★ 拆解條在 K 線卡裡、名稱區下方（前一個節點是 #riskBar 或 #skHead）", s["card"] and s["prev"] in ("riskBar", "skHead"), s["prev"])
    want = {"r": _da1206_pct(R["r"]), "mk": _da1206_pct(R["mk"]), "gp": _da1206_pct(R["gp"]), "own": _da1206_pct(R["own"])}
    ok(f"{T} ★ 一行字四個數字＝JSON（今日 {want['r']}｜大盤 {want['mk']}｜族群 {want['gp']}｜自己 {want['own']}）",
       {k: s[k] for k in want} == want, (s, want))
    ok(f"{T} 一行字句型：今日 +X%：大盤帶…｜族群（{g.get('name')}）帶…｜自己…",
       s["line"].replace("\n", "").replace(" ", "").startswith(f"今日{want['r']}") and f"族群（{g.get('name')}）帶" in s["line"] and "｜自己" in s["line"].replace(" ", ""), s["line"])
    ok(f"{T} 小字：依今日價量計算，不是原因解釋", "依今日價量計算，不是原因解釋" in s["fine"], s["fine"])
    tot = sum(abs(x["v"]) for x in s["segs"])
    bad = [x for x in s["segs"] if abs(x["w"] / s["trW"] * 100 - abs(x["v"]) / tot * 100) > 1.0]
    ok(f"{T} ★ 三段寬度比例＝|數字| 比例（誤差 ≤1%，{len(s['segs'])} 段）", len(s["segs"]) >= 2 and not bad
       and {x["k"] for x in s["segs"]} <= {"mk", "gp", "own"} and all(abs(x["v"] - R[x["k"]]) < 1e-6 for x in s["segs"]), (s["segs"], bad))
    side = [(x["l"] + x["w"] / 2 < s["axX"]) == (x["v"] < 0) for x in s["segs"]]
    ok(f"{T} ★ 正的段在 0 軸右邊、負的段在左邊", all(side), (s["segs"], s["axX"]))
    ok(f"{T} 三段顏色互不相同（大盤灰藍／族群青／自己紫）", len({x["bg"] for x in s["segs"]}) == len(s["segs"]), [x["bg"] for x in s["segs"]])
    pg.locator("#daBar .howbtn").click(); pg.wait_for_timeout(400)
    how = pg.evaluate("() => [...document.querySelectorAll('.howtxt, .howpop, [role=dialog]')].filter(e => e.getClientRects().length > 0).map(e => e.innerText).join(' ')")
    ok(f"{T} 按「?」看得到 JSON 的 method 口徑、也寫「不是原因解釋」", D["method"][:12] in how and "不是" in how, how[:200])
    pg.keyboard.press("Escape"); pg.wait_for_timeout(200)
    allt = pg.evaluate("() => document.getElementById('daBar').innerText") + how
    for bad in _DA1206_BAD:
        ok(f"{T} 法遵：拆解條與說明不出現「{bad}」", bad not in allt)
    # 換一檔：數字真的跟著換
    if other:
        stock(pg, other, fresh=False)
        s2 = read(pg); R2 = row(other)
        ok(f"{T} ★ 換到 {other}：條跟著換、數字＝JSON（{_da1206_pct(R2['r'])}）", s2["code"] == other and s2["r"] == _da1206_pct(R2["r"]) and s2["own"] == _da1206_pct(R2["own"]) and s2["r"] != s["r"], (s2, R2))
    for cd, flagk, txt in ((c_b1, "beta1", "beta＝1"), (c_th, "thin", "族群成分不足"), (c_ha, "halt", "今日復牌")):
        if cd:
            stock(pg, cd, fresh=False)
            f_ = pg.evaluate("() => document.getElementById('daBar').querySelector('.da-fine').innerText")
            ok(f"{T} flag {flagk}（{cd}）：小字註明「{txt}」", txt in f_, f_)
        else:
            print(f"      （JSON 裡沒有 {flagk} 的股票，這項略過）")
    pg.evaluate("() => { location.hash = '#overview'; }"); pg.wait_for_timeout(600)
    ok(f"{T} 離開個股頁 → 拆解條拿掉", not pg.evaluate("() => !!document.getElementById('daBar')"))
    c.close()

    # ------------------------------------------------------------ 2. 訪客：自己那段被鎖
    c = _p12_ctx(b, plan="guest")
    pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    stock(pg, main); agree(pg)
    wait_until(pg, "() => !!document.querySelector('#daOwn > .qcov .qcard.qcnote')", 10000)
    a = pg.evaluate(P12_INL, "#daOwn")
    ok(f"{T} ★ 訪客：#daOwn 被鎖——一行備註「免費註冊看個股層」、不彈大卡", a["on"] and "免費註冊看個股層" in a["txt"] and not a["big"], a)
    sg = read(pg)
    ok(f"{T} ★ 訪客：大盤與族群兩段看得到、數字＝JSON（{want['mk']}／{want['gp']}）", sg["mk"] == want["mk"] and sg["gp"] == want["gp"] and sg["r"] == want["r"], sg)
    own_vis = pg.evaluate("() => { const e = document.getElementById('daOwn'); const r = e.getBoundingClientRect(); return { h: r.height, plk: e.hasAttribute('data-plk'), txt: e.innerText, ni: [...document.querySelectorAll('#daBar .da-n:not([data-k=own])')].every(n => !n.closest('[data-plk]')) }; }")
    ok(f"{T} 訪客：自己的數字不外露（顯示「—」、不含 JSON 的 {want['own']}）、被鎖那格高度 < 80px、大盤族群兩格不在鎖裡",
       own_vis["plk"] and want["own"] not in own_vis["txt"] and own_vis["h"] < 80 and own_vis["ni"], own_vis)
    c.close()

    # ------------------------------------------------------------ 3. 手機 390
    c = _p12_ctx(b, plan="free", width=390, touch=True)
    pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    stock(pg, main); agree(pg); pg.wait_for_timeout(600)
    m = pg.evaluate("""() => { const e = document.getElementById('daBar'), r = e.getBoundingClientRect();
        const vis = (s) => [...e.querySelectorAll(s)].some(n => n.getClientRects().length > 0 && getComputedStyle(n).visibility !== 'hidden');
        return { l: r.left, r: r.right, vw: innerWidth, page: document.scrollingElement.scrollWidth, track: vis('.da-track'), t: vis('.da-t'),
          parts: vis('.da-parts'), tog: vis('.da-tog'), prev: e.previousElementSibling && e.previousElementSibling.id }; }""")
    ok(f"{T} 手機 390：條在畫面寬度內、整頁沒有橫向捲軸", m["l"] >= 0 and m["r"] <= m["vw"] + 0.5 and m["page"] <= m["vw"], m)
    ok(f"{T} ★ 手機 390：先只看到橫棒＋「今日 +X%」＋「拆解」鈕，三個數字藏著", m["track"] and m["t"] and m["tog"] and not m["parts"], m)
    pg.locator("#daBar .da-tog").click(); pg.wait_for_timeout(250)
    o = pg.evaluate("""() => { const e = document.getElementById('daBar'); return { parts: [...e.querySelectorAll('.da-parts .da-n')].filter(n => n.getClientRects().length > 0).map(n => n.textContent),
        exp: e.querySelector('.da-tog').getAttribute('aria-expanded'), page: document.scrollingElement.scrollWidth, vw: innerWidth }; }""")
    ok(f"{T} ★ 手機 390：按「拆解」→ 真的展開三個數字＝JSON（{want['mk']}／{want['gp']}／{want['own']}）、整頁仍不橫捲",
       o["parts"] == [want["mk"], want["gp"], want["own"]] and o["exp"] == "true" and o["page"] <= o["vw"], o)
    pg.locator("#daBar .da-tog").click(); pg.wait_for_timeout(250)
    ok(f"{T} 手機 390：再按一次 → 三個數字收起", pg.evaluate("() => [...document.querySelectorAll('#daBar .da-parts .da-n')].every(n => n.getClientRects().length === 0)"))
    fs = pg.evaluate("() => [...document.querySelectorAll('#daBar *')].filter(n => n.getClientRects().length > 0 && n.childNodes.length && [...n.childNodes].some(x => x.nodeType === 3 && x.textContent.trim())).map(n => parseFloat(getComputedStyle(n).fontSize))")
    ok(f"{T} 手機 390：條內文字都 ≥ 11px（最小 {min(fs) if fs else 0}px）", bool(fs) and min(fs) >= 11, fs)
    c.close()
    ok(f"{T}：全程沒有網頁錯誤", not errs, errs[:5])


register("今日漲跌拆解1206", lambda pg, b, base, code: t_dayattr_1206(b, base, code))
