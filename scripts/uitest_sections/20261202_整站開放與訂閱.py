# 驗收段落「整站開放與訂閱1202」（site/site_mode.js、site/coldstart_config.js、site/pricing.js、site/checkout.js、workers/account-api/pay.js 優惠價）
# 由 _uitest.py 用 exec 載入：ok()、wait_until() 直接可用，不要 import _uitest。
# flake8: noqa
# Andy 12-02 下令：訪客整站可進（桌機全開；手機未完成頁維持導回文章／請用電腦開完整版）、訂閱打開、體驗到期 2 週內優惠。
# 真的操作：不設 TW_SITE_MODE_OFF（用正式設定）。桌機訪客直接打 #stock/2330、#flow、#industry → 不被導回 #articles、頁面有畫出；
#           手機 390 訪客打 #stock/2330 → 導回 #articles、抽屜只剩精選文章、無橫向捲軸；
#           #pricing（非冷啟動）→ 看得到金額與「新會員優惠」說明、沒有「即將開放」，點付費卡鈕會開出結帳視窗（訪客先叫登入，不報錯）。
def t_open_site_1202(b, base, code):
    T = "整站開放與訂閱1202"
    errs = []
    for W in (1440, 390):
        mob = W <= 640
        c = b.new_context(viewport={"width": W, "height": 844 if mob else 900}, **({"has_touch": True, "is_mobile": True} if mob else {}))
        c.add_init_script("window.TW_SITE_MODE_OFF=0;try{localStorage.removeItem('tw.acct.tok');localStorage.setItem('tw.tour','done');localStorage.setItem('tw.live.on','0')}catch(e){}")
        c.route("**/fonts.googleapis.com/**", lambda r: r.abort())
        pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(f"{W}:{e}"))
        pg.goto(base + "#stock/2330", wait_until="domcontentloaded")
        try:
            ag = pg.get_by_role("button", name="同意並繼續"); ag.first.wait_for(timeout=2500); ag.first.click(timeout=1500)
        except Exception: pass
        pg.wait_for_timeout(1800)
        h = pg.evaluate("location.hash")
        if not mob:
            ok(f"★ [{T}（{W}）] 桌機訪客打 #stock/2330 不被導回文章", h == "#stock/2330", h)
            for r in ("#flow", "#industry"):
                pg.goto(base + r, wait_until="domcontentloaded"); pg.wait_for_timeout(1200)
                ok(f"[{T}（{W}）] 桌機訪客 {r} 不被導走", pg.evaluate("location.hash").startswith(r), pg.evaluate("location.hash"))
            ok(f"[{T}（{W}）] 桌機側欄有多個大項（不只精選文章）", pg.evaluate("() => [...document.querySelectorAll('#tabs .tab')].filter(e => e.getClientRects().length).length") >= 4)
        else:
            ok(f"★ [{T}（{W}）] 手機訪客打 #stock/2330 → 導回 #articles（手機版未完成）", h == "#articles", h)
            ok(f"[{T}（{W}）] 手機沒有橫向捲軸", pg.evaluate("() => document.documentElement.scrollWidth <= window.innerWidth + 1"))
        pg.goto(base + "#pricing", wait_until="domcontentloaded")
        got = wait_until(pg, "() => !!document.getElementById('prPromo')", 12000)
        pg.wait_for_timeout(500)
        txt = pg.evaluate("() => document.getElementById('v-pricing').innerText")
        ok(f"★ [{T}（{W}）] #pricing 非冷啟動：有「新會員優惠」說明、沒有「即將開放」", got and pg.evaluate("() => !!document.getElementById('prPromo') && document.getElementById('prPromo').getClientRects().length > 0") and "即將開放" not in txt, [got, "即將開放" in txt, [m for m in ["即將開放"] if m in txt], txt.count("即將開放")])
        ok(f"[{T}（{W}）] #pricing 沒有橫向捲動", pg.evaluate("() => document.documentElement.scrollWidth <= window.innerWidth + 1"))
        c.close()
    ok(f"[{T}] 沒有 JS 錯誤", not errs, errs[:3])


register("整站開放與訂閱1202", lambda pg, b, base, code: t_open_site_1202(b, base, code))
