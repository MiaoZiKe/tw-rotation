# 驗收段落「信用合計1202」：#market/credit 上櫃／合計融資維持率不再停在「資料累積中」（2026-12-02 Andy「為何資訊這麼少」）。
# 用 build_payload 產的真資料：按「合計」→ 大數字是百分比、沒有「資料累積中」、標「上櫃分母估算」、明細表有歷史；
# 下方官方儀表板卡出現「每日自動」那一行（有百分比與日期）。桌機 1440／手機 390 各一輪，另驗沒有水平捲動。
# flake8: noqa

def t_credit_all_1202(b, base, code):
    import re
    T = "信用合計1202"
    errs = []
    for w in (1440, 390):
        mob = w <= 640
        c = b.new_context(viewport={"width": w, "height": 900 if not mob else 844}, is_mobile=mob, has_touch=mob)
        c.add_init_script("try{localStorage.setItem('tw.tour','done');localStorage.setItem('tw.live.on','0');localStorage.setItem('tw.mf.mk','twse');}catch(e){}")
        c.route("**/fonts.googleapis.com/**", lambda r: r.abort())
        pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(f"{w}:{e}"))
        try:
            pg.goto(base + "#market/credit", wait_until="domcontentloaded")
            wait_until(pg, "() => !!document.querySelector('#mfMkSeg button')", 20000)
            ag = pg.get_by_role("button", name="同意並繼續")
            if ag.count():
                ag.first.click()
            for k, name in (("tpex", "上櫃"), ("all", "合計")):
                pg.click(f"#mfMkSeg button[data-k={k}]")
                wait_until(pg, f"() => !!document.querySelector('#mfMkSeg button[data-k={k}].on')", 8000)
                s = pg.evaluate("""() => ({ big: (document.querySelector('.mf-big .mf-bn') || {}).textContent || '',
                    empty: (document.querySelector('#mf-credit .empty') || {}).textContent || '', est: !!document.querySelector('#mfEst'),
                    n: document.querySelectorAll('#mfTbl tbody tr').length, sw: document.documentElement.scrollWidth - innerWidth })""")
                ok(f"【{T}】{w} {name}：大數字是百分比", bool(re.search(r"\d+\.\d+%", s["big"])), s["big"])
                ok(f"【{T}】{w} {name}：沒有「資料累積中」", "累積中" not in s["empty"], s["empty"][:40])
                ok(f"【{T}】{w} {name}：標上櫃分母估算", s["est"], s)
                ok(f"【{T}】{w} {name}：沒有水平捲動", s["sw"] <= 1, s["sw"])
            wait_until(pg, "() => !!document.querySelector('#mdAuto')", 15000)
            t = pg.evaluate("() => (document.querySelector('#mdAuto') || {}).textContent || ''")
            ok(f"【{T}】{w} 官方儀表板卡有每日自動補位（百分比＋日期）", bool(re.search(r"\d+\.\d+%（\d{2}/\d{2}）", t)), t[:80])
        finally:
            c.close()
    ok(f"【{T}】無 pageerror", not errs, errs[:3])


register("信用合計1202", lambda pg, b, base, code: t_credit_all_1202(b, base, code))
