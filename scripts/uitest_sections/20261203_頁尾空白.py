# 驗收段落「頁尾空白1203」（site/layout4.css 桌機頁尾貼底段；site/theme4.css main 底部留白）
# 由 _uitest.py 用 exec 載入：ok()、wait_until()、register 直接可用，不要 import _uitest。
# flake8: noqa
# Andy 12-03：「頁尾後面有多餘空白」。量法：捲到底，文件總高 − #siteFoot 底部絕對座標 ≤ 8px。
# 根因：main 底部 padding 40px（頁尾是 main 最後一個子元素）；內容短時 .layout min-height 把頁尾撐在中間。
# 範圍：桌機 1440、1280，主要路由＋#flow 三個子分頁。手機（≤640）不測、不動。
_FG_ROUTES = ["#overview", "#flow", "#flow/rotation", "#flow/sankey", "#flow/inst", "#industry", "#industry/chain",
              "#stock/2330", "#themes", "#season", "#heatmap", "#articles", "#market"]
_FG_MAX = 8


def t_foot_gap_1203(b, base, code):
    T = "頁尾空白1203"
    errs, bad = [], []
    for W in (1440, 1280):
        c = b.new_context(viewport={"width": W, "height": 900})
        c.add_init_script("try{localStorage.setItem('tw.tour','done');localStorage.setItem('tw.live.on','0');}catch(e){}")
        c.route("**/fonts.googleapis.com/**", lambda r: r.abort())
        pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(f"{W}:{e}"))
        pg.goto(base + "#overview", wait_until="domcontentloaded")
        ag = pg.get_by_role("button", name="同意並繼續")
        if ag.count():
            try: ag.first.click(timeout=1500)
            except Exception: pass
        pg.wait_for_timeout(1500)
        for r in _FG_ROUTES:
            pg.evaluate("h => { location.hash = h; }", r)
            pg.wait_for_timeout(2500)
            pg.evaluate("() => window.scrollTo(0, document.documentElement.scrollHeight)")
            pg.wait_for_timeout(600)
            gap = pg.evaluate("""() => { const f = document.getElementById('siteFoot'); if (!f || !f.getClientRects().length) return null;
              return Math.round(document.documentElement.scrollHeight - (f.getBoundingClientRect().bottom + window.scrollY)); }""")
            good = gap is not None and gap <= _FG_MAX
            ok(f"[{T}（{W}）] {r}：頁尾下方多餘空白 {gap}px ≤ {_FG_MAX}px", good, gap)
            if not good: bad.append((W, r, gap))
        c.close()
    ok(f"{T}：問題數 {len(bad)}（應為 0）", not bad, bad[:6])
    ok(f"{T}：全程沒有頁面例外", not errs, errs[:3])


register("頁尾空白1203", lambda pg, b, base, code: t_foot_gap_1203(b, base, code))
