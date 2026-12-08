# 驗收段落「策略選股v2第六輪H」（由 _uitest.py exec 載入：ok()、wait_until()、_p12_ctx()、register() 直接可用）
# Andy 12-07 第六輪 H（圖1）：分頁框內直接「×」刪除、拿掉「⋯」；雙擊分頁名就地改名（Enter 確定、Esc 取消、空白不收）；主頁不可刪不可改名。
PLUS6H = {"explore.my.n": 5, "explore.combo.custom": 12, "explore.bt.span": 3, "explore.bt.csv": True}


def _r6h(b, base, code, w=1440, h=900, mobile=False):
    T = "策略選股v2第六輪H" + ("手機" if mobile else "")
    errs: list = []
    import os as _o
    shot = _o.environ.get("R6_SHOT_DIR", "/tmp/claude-0/s/572289847361/scratchpad/r6shots")
    c = _p12_ctx(b, plan="plus", feats=PLUS6H)
    pg = c.new_page(); pg.set_viewport_size({"width": w, "height": h})
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(base + "#explore", wait_until="domcontentloaded")
    wait_until(pg, "() => window.TwPerm && TwPerm.state().src === 'server' && !!window.TwXTabs && !!document.querySelector('#xpNew')", 40000)
    pg.wait_for_timeout(500)
    for _ in range(2):
        pg.click("#xpNew"); pg.wait_for_timeout(500)
    names = lambda: pg.evaluate("() => [...document.querySelectorAll('.xp-tbs .xp-tb1[data-tab] .xpn')].map(e => e.textContent)")
    st = pg.evaluate("""() => { const x = [...document.querySelectorAll('.xp-tbs .xp-x')], hm = document.querySelector('.xp-tb1[data-home]');
      const r = x[0] && x[0].getBoundingClientRect(), t = document.querySelector('.xp-tb1[data-tab]').getBoundingClientRect();
      return { nx: x.length, nTab: document.querySelectorAll('.xp-tb1[data-tab]').length, homeX: !!hm.querySelector('.xp-x') || (!!hm.nextElementSibling && hm.nextElementSibling.classList.contains('xp-x')),
        menu: !!document.querySelector('#xpSel, #xpMenu, .xp-more'), w: r && r.width, h: r && r.height, adj: !!r && Math.abs(r.left - t.right) <= 3 }; }""")
    ok(f"{T} H 每個我的策略分頁各有一顆「×」（{st['nx']}）、主頁沒有、「⋯」選單不存在", st["nx"] == st["nTab"] == 2 and not st["homeX"] and not st["menu"], st)
    ok(f"{T} H ×貼在分頁框右側且觸控區 ≥28px（{st['w']}×{st['h']}）", st["adj"] and st["w"] >= 28 and st["h"] >= 28, st)
    if shot:
        pg.screenshot(path=f"{shot}/H_{w}_分頁.png", clip={"x": 0, "y": 0, "width": w, "height": 300})
    pg.dblclick(".xp-tb1[data-home]"); pg.wait_for_timeout(300)
    ok(f"{T} H 主頁分頁雙擊不會進改名", pg.evaluate("() => !document.querySelector('#xpRename')"))

    def go_rename(sel):
        if mobile:   # 手機：長按 0.6 秒（用 touch 型 pointer 事件模擬）
            pg.evaluate("""(sel) => document.querySelector(sel).dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch' }))""", sel)
            pg.wait_for_timeout(800)
            pg.evaluate("() => document.querySelector('#xpTabs').dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerType: 'touch' }))")
        else:
            pg.dblclick(sel)
        pg.wait_for_timeout(350)
    go_rename(".xp-tb1[data-tab]")
    ok(f"{T} H {'長按' if mobile else '雙擊'}分頁名 → 就地出現輸入框並帶原名", pg.evaluate("() => { const i = document.querySelector('#xpRename'); return !!i && i.value === '我的策略1'; }"))
    pg.fill("#xpRename", "新名甲"); pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
    ok(f"{T} H Esc 取消 → 名稱不變", names()[0] == "我的策略1" and pg.evaluate("() => !document.querySelector('#xpRename')"), names())
    go_rename(".xp-tb1[data-tab]")
    pg.fill("#xpRename", "  "); pg.keyboard.press("Enter"); pg.wait_for_timeout(300)
    ok(f"{T} H 空白按 Enter → 輸入框不收、名稱不變", pg.evaluate("() => !!document.querySelector('#xpRename')") and names()[0] != "", names())
    pg.fill("#xpRename", "新名甲"); pg.keyboard.press("Enter"); pg.wait_for_timeout(300)
    ok(f"{T} H 輸入新名 Enter → 分頁改名並存起來", names()[0] == "新名甲" and pg.evaluate("() => TwXTabs.list()[0].name") == "新名甲", names())
    go_rename(".xp-tb1[data-tab]")
    pg.fill("#xpRename", "失焦乙"); pg.click(".xp-tb1[data-home]"); pg.wait_for_timeout(500)
    ok(f"{T} H 失焦 → 確定改名", pg.evaluate("() => TwXTabs.list()[0].name") == "失焦乙", names())
    go_rename(".xp-tb1[data-tab]")
    pg.fill("#xpRename", "一二三四五六七八九十十一十二十三十四"); pg.keyboard.press("Enter"); pg.wait_for_timeout(300)
    ok(f"{T} H 名稱長度上限沿用（≤12 字）", len(names()[0]) <= 12, names())
    pg.click(".xp-tb1[data-tab] + .xp-x"); pg.wait_for_timeout(300)
    dg = pg.evaluate("() => { const d = document.querySelector('#xpDelBox .xp-dlg'); return { has: !!d, t: d ? d.querySelector('h3').textContent : '', foc: document.activeElement && document.activeElement.id, n: document.querySelectorAll('.xp-tb1[data-tab]').length, red: d ? getComputedStyle(d.querySelector('.danger')).backgroundColor : '' }; }")
    ok(f"{T} H 點 × → 跳確認框「{dg['t']}」、焦點在取消、此時還沒刪", dg["has"] and dg["t"].startswith("刪除「") and dg["foc"] == "xpDelNo" and dg["n"] == 2, dg)
    pg.click("#xpDelNo"); pg.wait_for_timeout(300)
    ok(f"{T} H 按取消 → 框關閉、分頁不刪", pg.evaluate("() => !document.querySelector('#xpDelBox') && document.querySelectorAll('.xp-tb1[data-tab]').length === 2"))
    pg.click(".xp-tb1[data-tab] + .xp-x"); pg.wait_for_timeout(200); pg.keyboard.press("Escape"); pg.wait_for_timeout(200)
    ok(f"{T} H Esc → 取消不刪", pg.evaluate("() => !document.querySelector('#xpDelBox') && document.querySelectorAll('.xp-tb1[data-tab]').length === 2"))
    pg.click(".xp-tb1[data-tab] + .xp-x"); pg.wait_for_timeout(200); pg.mouse.click(5, 5); pg.wait_for_timeout(200)
    ok(f"{T} H 點遮罩 → 取消不刪", pg.evaluate("() => !document.querySelector('#xpDelBox') && document.querySelectorAll('.xp-tb1[data-tab]').length === 2"))
    pg.click(".xp-tb1[data-tab] + .xp-x"); pg.wait_for_timeout(200); pg.click("#xpDelYes"); pg.wait_for_timeout(600)
    d = pg.evaluate("() => ({ n: document.querySelectorAll('.xp-tb1[data-tab]').length, undo: !!document.querySelector('#xpUndoGo') })")
    ok(f"{T} H 按「×」→ 該分頁消失（剩 {d['n']}）並出現「復原」", d["n"] == 1 and d["undo"], d)
    pg.click("#xpUndoGo"); pg.wait_for_timeout(600)
    ok(f"{T} H 復原 → 分頁放回原位", len(names()) == 2, names())
    if mobile:
        ok(f"{T} 手機無橫向捲軸", pg.evaluate("() => document.documentElement.scrollWidth <= innerWidth + 1"))
    ok(f"{T} 全程沒有網頁錯誤", not errs, errs[:5])
    pg.close(); c.close()


register("策略選股v2第六輪H", lambda pg, b, base, code: _r6h(b, base, code))
register("策略選股v2第六輪H手機", lambda pg, b, base, code: _r6h(b, base, code, 390, 844, True))
