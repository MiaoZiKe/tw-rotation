# 驗收段落「策略選股v2卡片刪除」（由 _uitest.py exec 載入）
# Andy 12-08「新增篩除功能 有個小XX」：主頁「我的策略」每張卡右上小 ×；按下先確認、取消不刪、確定刪後卡片立刻消失（原本只重畫分頁列、卡片殘留）、復原卡片回來。
_PLUS_CX = {"explore.my.n": 5, "explore.combo.custom": 12, "explore.bt.save": True}


def _cx(b, base, w, h):
    T = f"策略選股v2卡片刪除@{w}"
    errs: list = []
    c = _p12_ctx(b, plan="plus", feats=_PLUS_CX)
    pg = c.new_page(); pg.set_viewport_size({"width": w, "height": h})
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(base + "#explore", wait_until="domcontentloaded")
    wait_until(pg, "() => window.TwPerm && TwPerm.state().src === 'server' && !!window.TwXTabs && document.querySelectorAll('.xp-blk .sl-card').length > 0", 40000)
    pg.wait_for_timeout(400)
    pg.click("#xpNew")
    wait_until(pg, "() => /^#explore\\/my\\//.test(location.hash)", 20000); pg.wait_for_timeout(500)
    pg.click(".xp-tb1[data-home]")
    wait_until(pg, "() => !!document.querySelector('.xp-ht-b[data-hface=\"my\"]')", 20000)
    pg.click(".xp-ht-b[data-hface='my']"); pg.wait_for_timeout(300)
    n = lambda: pg.evaluate("() => document.querySelectorAll('.xp-blk[data-cat=\"my\"] .sl-card').length")
    ok(f"{T} 我的策略卡右上有小 ×", pg.evaluate("() => { const x = document.querySelector('.xp-blk[data-cat=\"my\"] .sl-card .xp-cx'); if (!x) return false; const r = x.getBoundingClientRect(); return r.width >= 28 && r.height >= 28; }"))
    import os as _o
    if _o.environ.get("CX_SHOT_DIR"):
        pg.query_selector(".xp-blk[data-cat='my'] .sl-card").screenshot(path=f"{_o.environ['CX_SHOT_DIR']}/cx_{w}.png")
    ok(f"{T} 預設策略卡沒有 ×", pg.evaluate("() => !document.querySelector('.xp-blk:not([data-cat=\"my\"]) .xp-cx')"))
    pg.click(".xp-blk[data-cat='my'] .xp-cx"); pg.wait_for_timeout(200)
    ok(f"{T} 按 × 先跳確認框", pg.evaluate("() => !!document.querySelector('#xpDelBox')"))
    pg.click("#xpDelNo"); pg.wait_for_timeout(200)
    ok(f"{T} 取消不刪（卡片仍 1 張）", n() == 1 and pg.evaluate("() => TwXTabs.list().length") == 1)
    pg.click(".xp-blk[data-cat='my'] .xp-cx"); pg.wait_for_timeout(200); pg.click("#xpDelYes"); pg.wait_for_timeout(400)
    ok(f"{T} 確定刪除後卡片立刻消失、資料也刪", n() == 0 and pg.evaluate("() => TwXTabs.list().length") == 0)
    ok(f"{T} 出現「已刪除…復原」", pg.evaluate("() => !!document.querySelector('#xpUndoGo')"))
    pg.click("#xpUndoGo"); pg.wait_for_timeout(500)
    ok(f"{T} 按復原後卡片回來、留在主頁", n() == 1 and not pg.evaluate("() => /^#explore\\/my\\//.test(location.hash)"))
    # 12-09 Andy「這點擊之後應該是要可以看到所有股票 不是跳到策略」「跳策略需要用其他方進入」
    ok(f"{T} 卡片有「編輯」鈕連到策略分頁", pg.evaluate("() => { const e = document.querySelector('.xp-blk[data-cat=\"my\"] .sl-card .xp-edit'); return !!e && /#explore\\/my\\//.test(e.getAttribute('href')); }"))
    pg.click(".xp-blk[data-cat='my'] .sl-more"); pg.wait_for_timeout(1200)
    ok(f"{T} 按「›」開完整名單（不是跳策略分頁）", pg.evaluate("() => /^#explore\\/my_/.test(location.hash) && !!document.querySelector('#v-explore .sl-fhead') && !document.querySelector('#slCombo')"))
    ok(f"{T} 完整名單頁有「編輯條件」入口", pg.evaluate("() => !!document.querySelector('#v-explore .sl-fhead .xp-edit')"))
    pg.reload(wait_until="domcontentloaded"); wait_until(pg, "() => !!document.querySelector('#v-explore .sl-fhead')", 30000)
    ok(f"{T} 直接開完整名單網址也進得去", pg.evaluate("() => /^#explore\\/my_/.test(location.hash) && !!document.querySelector('#v-explore .sl-fhead')"))
    pg.click("#v-explore .sl-fhead .xp-edit"); pg.wait_for_timeout(800)
    ok(f"{T} 按「編輯條件」進策略分頁", pg.evaluate("() => /^#explore\\/my\\//.test(location.hash)"))
    ok(f"{T} 不橫捲出頁", pg.evaluate("() => document.documentElement.scrollWidth <= innerWidth + 1"))
    ok(f"{T} 無 JS 錯誤", not errs, "; ".join(errs[:2]))
    pg.close(); c.close()


register("策略選股v2卡片刪除", lambda pg, b, base, code: [_cx(b, base, w, h) for w, h in ((1440, 900), (390, 844))])
