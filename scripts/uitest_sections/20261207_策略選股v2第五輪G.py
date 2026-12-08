# 驗收段落「策略選股v2第五輪G」（由 _uitest.py exec 載入：ok()、wait_until()、_p12_ctx()、register() 直接可用）
# Andy 12-07 第五輪 G（圖5「策略分頁只需要有一個，而不同策略寫在這分頁內即可」）：
#   主頁面向分頁列只留一個「我的策略」，所有自訂策略的卡片都列在這頁；上方頁首分頁（主頁／我的策略1／2／＋）不動。
PLUS5G = {"explore.my.n": 5, "explore.combo.custom": 12, "explore.bt.span": 3, "explore.bt.csv": True}


def _r5g(b, base, code, w=1440, h=900, mobile=False):
    T = "策略選股v2第五輪G" + ("手機" if mobile else "")
    errs: list = []
    import os as _o
    shot = _o.environ.get("R5_SHOT_DIR", "")
    c = _p12_ctx(b, plan="plus", feats=PLUS5G)
    pg = c.new_page(); pg.set_viewport_size({"width": w, "height": h})
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(base + "#explore", wait_until="domcontentloaded")
    wait_until(pg, "() => window.TwPerm && TwPerm.state().src === 'server' && !!window.TwXTabs && !!window.TwCombo && document.querySelectorAll('.xp-blk .sl-card').length > 0", 40000)
    pg.wait_for_timeout(400)
    for _ in range(2):   # 用主頁面向列的「＋ 新增策略」建兩個
        pg.click("#xpHAdd"); pg.wait_for_timeout(500)
    st = pg.evaluate("""() => { const my = [...document.querySelectorAll('#xpHT .xp-ht-my')], blk = document.querySelector('.xp-blk[data-cat="my"]');
      return { nMy: my.length, facesAll: [...document.querySelectorAll('#xpHT .xp-ht-b .xpn')].map(e => e.textContent), cnt: my[0] && my[0].querySelector('em').textContent,
        top: document.querySelectorAll('.xp-tbs .xp-tb1[data-tab]').length, on: !!my[0] && my[0].classList.contains('on'),
        cards: blk ? blk.querySelectorAll('.sl-card').length : 0, vis: !!blk && !blk.hidden,
        extra: document.querySelectorAll('.xp-blk[data-cat^="my:"]').length }; }""")
    ok(f"{T} G 兩個策略時面向列只有一個「我的策略」分頁（面向列：{st['facesAll']}）", st["nMy"] == 1 and st["facesAll"] == ["基本面", "技術面", "籌碼面", "消息面", "我的策略"] and st["extra"] == 0, st)
    ok(f"{T} G 頁首編輯分頁仍是兩個策略（{st['top']}）、面向分頁標「2」", st["top"] == 2 and st["cnt"] == "2", st)
    ok(f"{T} G 點開「我的策略」看得到每個策略卡（{st['cards']} 張）", st["on"] and st["vis"] and st["cards"] == 2, st)
    pg.click(".xp-ht-b[data-hface='fund']"); pg.wait_for_timeout(250)
    pg.click(".xp-ht-b[data-hface='my']"); pg.wait_for_timeout(250)
    v = pg.evaluate("() => [...document.querySelectorAll('.xp-blk')].filter(e => !e.hidden).map(e => e.dataset.cat)")
    ok(f"{T} G 切到基本面再切回我的策略，只顯示我的策略區塊", v == ["my"], v)
    if shot and not mobile:
        pg.evaluate("() => window.scrollTo(0, 0)"); pg.wait_for_timeout(300)
        pg.screenshot(path=f"{shot}/G_策略分頁.png")
    hrefs = pg.evaluate("() => [...document.querySelectorAll('.xp-blk[data-cat=\"my\"] .sl-more')].map(e => e.getAttribute('href'))")
    ok(f"{T} G 每張卡的 › 各連到自己的編輯頁", len(set(hrefs)) == 2 and all(h_.startswith("#explore/my/") for h_ in hrefs), hrefs)
    tid = hrefs[0].split("/")[-1]
    pg.evaluate("(id) => { TwXTabs.remove(id); }", tid); pg.evaluate("() => { location.hash = '#explore/x'; location.hash = '#explore'; }"); pg.wait_for_timeout(700)
    a = pg.evaluate("() => ({ n: document.querySelectorAll('.xp-blk[data-cat=\"my\"] .sl-card').length, em: document.querySelector('#xpHT .xp-ht-my em').textContent })")
    ok(f"{T} G 刪掉一個策略後我的策略頁剩 1 張卡、分頁數字 1", a["n"] == 1 and a["em"] == "1", a)
    if mobile:
        ok(f"{T} 手機無橫向捲軸", pg.evaluate("() => document.documentElement.scrollWidth <= innerWidth + 1"))
    ok(f"{T} 全程沒有網頁錯誤", not errs, errs[:5])
    pg.close(); c.close()


register("策略選股v2第五輪G", lambda pg, b, base, code: _r5g(b, base, code))
register("策略選股v2第五輪G手機", lambda pg, b, base, code: _r5g(b, base, code, 390, 844, True))
