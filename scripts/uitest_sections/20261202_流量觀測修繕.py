# 驗收段落「流量觀測修繕1202」
# 這支由 _uitest.py 用 exec 載入它自己的全域命名空間：ok()、wait_until()、_adm2_ctx… 直接可用，不要 import _uitest。
# flake8: noqa

# Andy 12-02 三件（#admin/traffic，/preview/ 路徑走示範資料；window.__demoE2Extra 追加細項事件）：
#   ① IG 私訊連結落在「直接進站」：漏斗依平台把 instagram／ig／ig_text_post_permalink 合併成一列「Instagram」，點列名展開細項；
#      IG／Threads App 內建瀏覽器（UA 帶 Instagram／Barcelona）沒 referrer 也歸 instagram。
#   ② 分頁統計→精選文章的子分頁跟精選文章頁的分頁清單同一來源（TwArticles.tabs），盤前、盤後、各頻道都在。
#   ③ 各功能被用了幾次：us.pv／us.uv 不算功能、us.fe 用事件名；「其他」占比 < 10%。

FIX1202_E2 = [
    {"page": "other", "comp": "fn.land", "detail": "instagram", "n": 40},
    {"page": "other", "comp": "fn.land", "detail": "ig", "n": 25},
    {"page": "other", "comp": "fn.land", "detail": "ig_text_post_permalink", "n": 12},
    {"page": "other", "comp": "fn.signup", "detail": "ig", "n": 3},
    {"page": "other", "comp": "fn.land", "detail": "threads", "n": 30},
    {"page": "flow", "comp": "us.pv.m", "detail": "", "n": 900},
    {"page": "flow", "comp": "us.uv.d", "detail": "", "n": 500},
    {"page": "flow", "comp": "us.fe.m", "detail": "zoom", "n": 60},
    {"page": "flow", "comp": "us.fe.d", "detail": "how", "n": 40},
]


def _jsclick(pg, sel):
    return pg.evaluate("(s) => { const e = document.querySelector(s); if (!e) return false; e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); e.click(); return true; }", sel)


def t_traffic_fix_1202(b, base, code):
    T = "流量觀測修繕1202"
    errs: list[str] = []
    pbase = base.replace("/index.html", "/preview/style-guide/index.html")
    c, sent = _adm2_ctx(b, width=1440)
    c.add_init_script("window.__demoE2Extra = " + json.dumps(FIX1202_E2, ensure_ascii=False) + ";")
    c.route(re.compile(r".*/preview/style-guide/.*"), lambda r: r.continue_(url=r.request.url.replace("/preview/style-guide/", "/")))
    pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    try:
        pg.goto(pbase + "#admin/traffic", wait_until="domcontentloaded")
        if not ok(f"{T}：流量觀測打得開", bool(wait_until(pg, "() => !!document.getElementById('trTabs')", 15000))):
            return
        pg.wait_for_timeout(800)
        # ① 漏斗：Instagram 合併一列、展開看得到三個來源碼
        has = wait_until(pg, "() => !!document.querySelector('#trFunnel #trFunIg')", 6000)
        ok(f"{T}：漏斗有合併的 Instagram 列（可展開）", bool(has))
        if has:
            r = pg.evaluate("""() => { const rows = [...document.querySelectorAll('#trFunnel tbody tr')].map(t => t.querySelector('th').textContent.trim());
              const ig = document.querySelector('#trFunnel tr.funig td'); return { rows, land: ig ? ig.textContent.trim() : '', hidSubs: document.querySelectorAll('#trFunnel tr.funsub.hid').length }; }""")
            ok(f"{T}：Instagram 進站＝40＋25＋12＝77", r["land"].replace(",", "") == "77", r)
            ok(f"{T}：沒有另外一列 ig／ig_text_post_permalink", not any(x in ("ig", "ig_text_post_permalink", "instagram") for x in r["rows"]), r["rows"])
            ok(f"{T}：細項預設收起（3 列）", r["hidSubs"] == 3, r)
            _jsclick(pg, "#trFunIg"); pg.wait_for_timeout(300)
            vis = pg.evaluate("() => [...document.querySelectorAll('#trFunnel tr.funsub')].filter(t => t.getClientRects().length && !t.classList.contains('hid')).map(t => t.textContent)")
            dbg = pg.evaluate("() => ({ ex: document.querySelector('#trFunIg')?.getAttribute('aria-expanded'), n: document.querySelectorAll('#trFunnel tr.funsub').length, cls: [...document.querySelectorAll('#trFunnel tr.funsub')].map(t => t.className) })")
            ok(f"{T}：點 Instagram 後展開 3 個來源碼", len(vis) == 3 and any("ig_text_post_permalink" in v for v in vis), {"vis": vis, **dbg})
        # ① 內建瀏覽器使用者代理
        ia = pg.evaluate("""() => { const U = window.TwUsage; if (!U || !U.inApp) return null; const o = window.__twUA, out = [];
          for (const ua of ['Mozilla/5.0 (iPhone) Instagram 300.0', 'Mozilla/5.0 (iPhone) Barcelona 289.0', 'Mozilla/5.0 (Windows NT 10.0) Chrome/120']) { window.__twUA = ua; out.push(U.inApp()); }
          window.__twUA = o; return out; }""")
        ok(f"{T}：IG／Threads 內建瀏覽器歸 instagram、一般瀏覽器不算", ia == ["instagram", "instagram", ""], ia)
        # ② 精選文章子分頁＝精選文章頁分頁清單
        _jsclick(pg, "#trTabs button[data-t='articles']"); pg.wait_for_timeout(600)
        r2 = pg.evaluate("""() => ({ subs: [...document.querySelectorAll('#trSubs button[data-sub]')].map(b => b.dataset.sub),
          tabs: window.TwArticles && TwArticles.tabs ? TwArticles.tabs().map(x => x[0]) : [] })""")
        miss = [k for k in r2["tabs"] if k not in r2["subs"]]
        ok(f"{T}：精選文章子分頁含精選文章頁全部分頁（盤前、盤後、各頻道）", r2["tabs"] and not miss and "premarket" in r2["subs"] and "tech" in r2["subs"], {"缺": miss, **r2})
        _jsclick(pg, "#trSubs button[data-sub='premarket']"); pg.wait_for_timeout(400)
        ok(f"{T}：點「盤前消息」子分頁會切過去", pg.evaluate("() => document.querySelector('#trSubs button.on')?.dataset.sub") == "premarket")
        # ③ 各功能被用了幾次：「其他」占比 < 10%（每個有功能長條的頁面都量）
        bad = []
        tabs = pg.evaluate("() => [...document.querySelectorAll('#trTabs button[data-t]')].map(b => b.dataset.t)")
        for t in tabs:
            _jsclick(pg, f"#trTabs button[data-t='{t}']"); pg.wait_for_timeout(450)
            r3 = pg.evaluate("""() => { const box = document.getElementById('trFBars'); if (!box) return null;
              const rows = [...box.querySelectorAll('.bl')].map(e => e.textContent.trim()), ns = [...box.querySelectorAll('.bn')].map(e => +String(e.childNodes[0]?.textContent || e.textContent).replace(/[^0-9.]/g, ''));
              const tot = ns.reduce((a, b) => a + b, 0), oth = rows.reduce((a, r, i) => a + (r === '其他' ? ns[i] : 0), 0);
              return { rows, pct: tot ? oth / tot * 100 : 0, usx: rows.filter(r => /^us\\./.test(r)) }; }""")
            if r3 and (r3["pct"] >= 10 or r3["usx"]):
                bad.append((t, round(r3["pct"], 1), r3["usx"]))
        ok(f"{T}：各頁「各功能被用了幾次」其他 < 10%、沒有 us.* 代號", not bad, bad)
    finally:
        c.close()
    ok(f"{T}：沒有網頁錯誤", not errs, errs[:3])


register("流量觀測修繕1202", lambda pg, b, base, code: t_traffic_fix_1202(b, base, code))
