# 驗收段落「新單通知1201」（site/neworders.js、workers/account-api/neworders.js、site/notices.js payLink、admin_pay.js／support.js 未讀標記）
# 由 _uitest.py 用 exec 載入：ok()、wait_until()、_free_port()、ROOT 直接可用，不要 import _uitest。
# flake8: noqa
# Andy 12-02：「有訪客點擊後有處裡除了需要 mail 通知我 這邊也要顯示，並且 我開啟網頁會跳訊息給我通知」
# 真的操作（devserver 真的 worker.js；⚠ --workers 1）：bob 送訂閱申請＋綠界結帳建單 → andy 開站：
#   彈窗「有 2 筆新單未讀」（手機 390、桌機 1440 各一次）→ 鈴鐺有兩則 → 點「綠界訂單」→ 綠界訂單分頁、列上「新」→ 未讀歸零；
#   #admin/feedback 訂閱申請列「新」；再開站不再彈；bob（非管理者）不彈、打未讀端點 403。
import os as _no_os
import json as _no_json
import subprocess as _no_sp
import time as _no_time

_NO_SHOT = _no_os.environ.get("TW_SHOT_DIR", "/tmp/claude-0/-home-user/65d29faa-71e6-5c5d-b913-abe10b18ced3/scratchpad/shots")


def t_neworders_1201(b, base, code):
    T = "新單通知1201"
    errs = []
    _no_os.makedirs(_NO_SHOT, exist_ok=True)
    origin = re.match(r"^(https?://[^/]+)", base).group(1)
    port = _free_port()
    dev = _no_sp.Popen(["node", "--no-warnings", str(ROOT / "workers" / "account-api" / "devserver.mjs"), "--port", str(port), "--origin", origin],
                       stdout=_no_sp.DEVNULL, stderr=_no_sp.DEVNULL)
    api = f"http://127.0.0.1:{port}"
    ctxs = []
    try:
        import urllib.request
        up = False
        for _ in range(40):
            try:
                up = _no_json.loads(urllib.request.urlopen(api + "/health", timeout=3).read()).get("configured") is True
                if up:
                    break
            except Exception:
                _no_time.sleep(0.15)
        if not ok(f"{T}：本機 account-api 起得來", up):
            return

        def new_ctx(width=1440, tok=None):
            mob = width <= 640
            c = b.new_context(viewport={"width": width, "height": 844 if mob else 900}, **({"has_touch": True, "is_mobile": True} if mob else {}))
            c.add_init_script("window.TW_ACCOUNT_OVERRIDE = " + _no_json.dumps({"api": api}) + ";try{localStorage.setItem('tw.tour','done');localStorage.setItem('tw.live.on','0')}catch(e){}")
            if tok:
                c.add_init_script("try{localStorage.setItem('tw.acct.tok'," + _no_json.dumps(tok) + ")}catch(e){}")
            c.route("**/fonts.googleapis.com/**", lambda r: r.abort())
            ctxs.append(c)
            return c

        def agree(pg):
            try:
                ag = pg.get_by_role("button", name="同意並繼續"); ag.first.wait_for(timeout=2500); ag.first.click(timeout=1500)
            except Exception:
                pass

        def login(pg, who):
            pg.click("#acctBtn")
            with pg.expect_popup() as pi:
                pg.click("#acctGo")
            pop = pi.value
            pop.wait_for_selector("#as-" + who, timeout=8000)
            pop.click("#as-" + who)
            return wait_until(pg, "() => !!(window.TwAccount && TwAccount.user())", 12000)

        call = lambda pg, p, bd: pg.evaluate("([p, b]) => TwAccount.call(p, b)", [p, bd])

        # ① andy 登入、設定 Plus 價格（拿權杖給後面重開用）
        ca = new_ctx(); ad = ca.new_page(); ad.on("pageerror", lambda e: errs.append("andy:" + str(e)))
        ad.goto(base + "#overview", wait_until="domcontentloaded"); agree(ad)
        wait_until(ad, "() => !!document.getElementById('acctBtn')", 8000)
        ok(f"{T}：站主 andy 登入", login(ad, "andy"))
        r = call(ad, "/v1/admin/plans/put", {"id": "plus", "name": "Plus", "feats": {}, "price": 299, "period": "month", "price_year": 2990})
        ok(f"{T}：前置 Plus 定價", r.get("_s") == 200, r)
        atok = ad.evaluate("() => TwAccount.tok()")
        wait_until(ad, "() => !!(window.TwNewOrders && TwNewOrders.state().u)", 6000)
        ok(f"{T}：還沒有新單 → 不彈窗", ad.evaluate("() => !document.getElementById('nwPop')"))
        nb0 = ad.evaluate("() => { const b = document.getElementById('nwBtn'), d = document.getElementById('nwBtnDot'); return b ? { vis: b.getClientRects().length > 0, dot: d ? d.hidden : null, nextBell: (b.nextElementSibling || {}).id } : null; }")
        ok(f"{T}（12-02）：站主頂欄有「新單」圖示、在鈴鐺左邊、0 筆不顯示紅點", bool(nb0) and nb0["vis"] and nb0["dot"] is True and nb0["nextBell"] == "ntBell", nb0)

        # ② bob（訪客會員）送訂閱申請＋按綠界結帳建單
        cb = new_ctx(); pb = cb.new_page(); pb.on("pageerror", lambda e: errs.append("bob:" + str(e)))
        pb.goto(base + "#overview", wait_until="domcontentloaded"); agree(pb)
        wait_until(pb, "() => !!document.getElementById('acctBtn')", 8000)
        ok(f"{T}：會員 bob 登入", login(pb, "bob"))
        r1 = call(pb, "/v1/subscribe/request", {"plan": "plus", "period": "year", "note": "要發票"})
        r2 = call(pb, "/v1/pay/ecpay/create", {"plan": "plus", "period": "month", "back": base.split("#")[0]})
        ok(f"{T}：bob 送出訂閱申請、建立綠界訂單", r1.get("_s") == 200 and r2.get("_s") == 200, (r1, {k: r2.get(k) for k in ("_s", "error")}))
        oid = r2.get("id", "")
        pb.wait_for_timeout(800)
        ok(f"{T}（12-02）：非管理者沒有「新單」圖示", pb.evaluate("() => !document.getElementById('nwBtn')"))
        ok(f"{T}：非管理者不彈窗、打未讀端點被擋", pb.evaluate("() => !document.getElementById('nwPop')") and call(pb, "/v1/admin/neworders/unread", {}).get("_s") == 403)

        # ③ 手機 390：andy 開站 → 彈窗（只截圖、按 × 關掉，不算看過）
        cm = new_ctx(390, atok); pm = cm.new_page(); pm.on("pageerror", lambda e: errs.append("m:" + str(e)))
        pm.goto(base + "#overview", wait_until="domcontentloaded"); agree(pm)
        got = wait_until(pm, "() => { const d = document.getElementById('nwPop'); return d && d.getClientRects().length ? 1 : 0; }", 12000)
        st = pm.evaluate("() => { const d = document.getElementById('nwPop'); if (!d) return null; const r = d.getBoundingClientRect(); return { t: d.innerText, l: r.left, r: r.right, top: r.top, b: r.bottom, w: innerWidth, h: innerHeight, over: document.documentElement.scrollWidth > innerWidth + 1 }; }")
        ok(f"★ [{T}（390）] 站主開站跳「有 2 筆新單未讀」，在畫面內、不撐出橫向捲動", bool(got) and st and "有 2 筆新單未讀" in st["t"] and st["l"] >= 0 and st["r"] <= st["w"] and st["b"] <= st["h"] and not st["over"], st)
        pm.screenshot(path=f"{_NO_SHOT}/neworders_390.png")
        tb = pm.evaluate("() => { const b = document.getElementById('nwBtn'), t = document.getElementById('m4Tools'); if (!b || !t) return { b: !!b, t: !!t }; const r = b.getBoundingClientRect(); const kids = [...t.children].filter(e => e.getClientRects().length).map(e => { const q = e.getBoundingClientRect(); return [e.id || e.className, Math.round(q.left), Math.round(q.right)]; }); return { inTools: b.parentNode === t, nextBell: (b.nextElementSibling || {}).id, l: r.left, r: r.right, w: innerWidth, kids, out: kids.filter(k => k[1] < 0 || k[2] > innerWidth).length, over: document.documentElement.scrollWidth > innerWidth + 1 }; }")
        ok(f"★ [{T}（390）] 手機頂欄有「新單」圖示（鈴鐺左邊），圖示在畫面內、不撐出橫向捲動（站主頂欄最右的身分預覽眼睛＋帳號鈕原本就超出 390，另案）", tb.get("inTools") and tb.get("nextBell") == "ntBell" and tb.get("l", -1) >= 0 and tb.get("r", 999) <= tb.get("w", 0) and not tb.get("over"), tb)
        pm.click("#nwPopX")
        ok(f"[{T}（390）] 按 × 關掉", pm.evaluate("() => !document.getElementById('nwPop')"))

        # ④ 桌機 1440：重開 → 彈窗兩列、鈴鐺兩則
        cd = new_ctx(1440, atok); pd = cd.new_page(); pd.on("pageerror", lambda e: errs.append("d:" + str(e)))
        pd.goto(base + "#overview", wait_until="domcontentloaded"); agree(pd)
        got = wait_until(pd, "() => { const d = document.getElementById('nwPop'); return d && d.getClientRects().length ? 1 : 0; }", 12000)
        t = pd.evaluate("() => (document.getElementById('nwPop') || {}).innerText || ''")
        ok(f"★ [{T}（1440）] 彈窗：訂閱申請／預約 1 筆、綠界訂單 1 筆", bool(got) and "有 2 筆新單未讀" in t and "訂閱申請／預約" in t and "綠界訂單" in t, t)
        pd.screenshot(path=f"{_NO_SHOT}/neworders_1440.png")
        side = pd.evaluate("() => { const e = document.querySelector('#admTabPay .nwdot'); return e ? e.textContent : ''; }")
        bell = call(pd, "/v1/notices", {})
        titles = [n.get("title", "") for n in (bell.get("notices") or bell.get("list") or [])]
        ok(f"{T}：鈴鐺有「新訂閱申請」「新訂單」各一則", any(x.startswith("新訂閱申請：") for x in titles) and any(x.startswith("新訂單：") for x in titles), titles[:6])
        # ⑤ 點「綠界訂單」→ 綠界訂單分頁、該列標「新」、之後未讀歸零
        pd.click("#nwPop [data-nwgo=ecpay]")
        on = wait_until(pd, "() => { const b = document.querySelector('#payTabs [data-ptab=orders].on'); return b ? 1 : 0; }", 10000)
        hit = wait_until(pd, f"() => {{ const tr = [...document.querySelectorAll('tr.prow[data-oid]')].find(t => t.dataset.oid === {_no_json.dumps(oid)}); return tr && tr.querySelector('.nwnew') ? 1 : 0; }}", 8000)
        ok(f"★ [{T}] 點彈窗「綠界訂單」→ 付款與訂單的綠界訂單分頁、那筆訂單標「新」", bool(on) and bool(hit), {"side": side, "on": on, "dbg": pd.evaluate("() => ({ tab: (document.querySelector('#payTabs [data-ptab].on') || {}).dataset, rows: [...document.querySelectorAll('tr.prow')].map(t => [t.dataset.oid, t.dataset.created, !!t.querySelector('.nwnew')]).slice(0, 5), st: TwNewOrders.state(), txt: (document.getElementById('payView') || {}).innerText?.slice(0, 300) })")})
        pd.wait_for_timeout(800)
        u = call(pd, "/v1/admin/neworders/unread", {})
        ok(f"{T}：看過綠界訂單 → 綠界未讀歸零、訂閱申請仍 1", u.get("ecpay") == 0 and u.get("subreq") == 1, u)
        pd.screenshot(path=f"{_NO_SHOT}/neworders_pay_1440.png")
        # ⑥ #admin/feedback：訂閱申請列標「新」、看過歸零
        pd.evaluate("() => { location.hash = '#admin/feedback'; }")
        hit2 = wait_until(pd, "() => { const tr = document.querySelector('#rqTable tr[data-type=subscribe]'); return tr && tr.querySelector('.nwnew') ? 1 : 0; }", 10000)
        ok(f"★ [{T}] 意見反饋與訂閱申請：bob 那筆訂閱申請標「新」", bool(hit2))
        pd.wait_for_timeout(800)
        u = call(pd, "/v1/admin/neworders/unread", {})
        ok(f"{T}：看過訂閱申請 → 全部未讀 0", u.get("total") == 0, u)
        # ⑦ 再開一次站：不彈
        pd.goto(base + "#overview", wait_until="domcontentloaded"); pd.reload(wait_until="domcontentloaded")
        wait_until(pd, "() => !!(window.TwNewOrders && TwNewOrders.state().u)", 8000)
        pd.wait_for_timeout(500)
        ok(f"{T}：都看過了再開站 → 不再彈窗", pd.evaluate("() => !document.getElementById('nwPop')"))
        # ⑧ 12-02 Andy「重複的幫我篩選」＋「站主其他小圖示」：bob 同類型再送 3 筆 → 頂欄新單圖示紅點 1（同鍵去重）、點開五列、點列跳分頁；
        #    訂閱申請表合併成 1 列「×3 筆」，展開看到其餘 2 列；關掉合併 → 回到逐筆
        for i in range(3):
            rr = call(pb, "/v1/subscribe/request", {"plan": "plus", "period": "month", "note": f"重複第 {i + 1} 次"})
            ok(f"{T}（12-02）：bob 同類型第 {i + 1} 筆送出", rr.get("_s") == 200, rr)
        pd.goto(base + "#overview", wait_until="domcontentloaded"); pd.reload(wait_until="domcontentloaded")
        dot3 = wait_until(pd, "() => { const d = document.getElementById('nwBtnDot'); return d && !d.hidden && d.textContent === '1' ? 1 : 0; }", 12000)
        ok(f"★ [{T}（1440）] 頂欄「新單」圖示紅點＝1（12-02 未讀去重：同人同類型同方案週期 3 筆＝1 組）", bool(dot3), pd.evaluate("() => { const b = document.getElementById('nwBtn'); return b ? b.outerHTML.slice(0, 200) : null; }"))
        pd.evaluate("() => { const d = document.getElementById('nwPop'); if (d) d.remove(); }")
        pd.click("#nwBtn")
        dd = pd.evaluate("() => { const d = document.querySelector('#nwPop.drop'); return d ? { n: d.querySelectorAll('[data-nwgo]').length, t: d.innerText } : null; }")
        ok(f"★ [{T}（1440）] 點「新單」圖示 → 下拉五列（訂閱申請／綠界／銀行轉帳／取消退款申請／轉帳待核款，12-02 付費統整 P0⑤）", bool(dd) and dd["n"] == 5 and "訂閱申請／預約" in dd["t"] and "1 筆" in dd["t"] and "取消／退款申請" in dd["t"] and "轉帳待核款" in dd["t"], dd)
        pd.screenshot(path=f"{_NO_SHOT}/nwbtn_1440.png")
        pd.click("#nwPop [data-nwgo=subreq]")
        got = wait_until(pd, "() => document.querySelectorAll('#rqTable tbody tr[data-id]').length ? 1 : 0", 10000)
        st = pd.evaluate("() => { const rs = [...document.querySelectorAll('#rqTable tbody tr[data-id]')]; const g = rs.find(r => r.dataset.n === '3'); return { h: location.hash, rows: rs.length, sub: document.querySelectorAll('#rqTable tr.rqsub').length, subVis: [...document.querySelectorAll('#rqTable tr.rqsub')].filter(t => !t.hidden).length, g: g ? g.innerText : null, h3: (document.querySelector('#rqTable')?.closest('.card')?.querySelector('h3') || {}).innerText }; }")
        ok(f"★ [{T}] 點下拉「訂閱申請／預約」→ 訂閱申請表：同人同類型 3 筆合併成 1 列「×3 筆」（共 2 列）", bool(got) and st["h"] == "#admin/feedback" and st["rows"] == 2 and st["sub"] == 2 and st["subVis"] == 0 and st["g"] and "×3 筆" in st["g"], st)
        nw = pd.evaluate("() => [...document.querySelectorAll('#rqTable tbody tr[data-id]')].map(r => ({ n: r.dataset.n, k: !!r.dataset.rqk, nw: !!r.querySelector('.nwnew') }))")
        ok(f"★ [{T}] 未讀去重：「新」照同鍵標——×3 那組標「新」、先前看過那組不標", len(nw) == 2 and all(x["k"] for x in nw) and [x["nw"] for x in nw if x["n"] == "3"] == [True] and [x["nw"] for x in nw if x["n"] != "3"] == [False], nw)
        pd.click("#rqTable button.rqn")
        vis = pd.evaluate("() => [...document.querySelectorAll('#rqTable tr.rqsub')].filter(t => !t.hidden).length")
        ok(f"[{T}] 點「×3 筆」展開其餘 2 筆", vis == 2, vis)
        pd.screenshot(path=f"{_NO_SHOT}/rqdedup_1440.png")
        pd.click("#rqDedup")
        n4 = wait_until(pd, "() => document.querySelectorAll('#rqTable tbody tr[data-id]').length === 4 ? 1 : 0", 5000)
        ok(f"[{T}] 關掉「合併重複」→ 逐筆 4 列", bool(n4))
        pd.click("#rqDedup")
        ok(f"[{T}] 沒有 JS 錯誤", not errs, errs[:3])
    finally:
        for c in ctxs:
            try:
                c.close()
            except Exception:
                pass
        dev.terminate()


register("新單通知1201", lambda pg, b, base, code: t_neworders_1201(b, base, code))
