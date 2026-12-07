# 驗收段落「策略選股v2上排對齊」（由 _uitest.py exec 載入：ok()、wait_until()、_p12_ctx()、register() 直接可用）
# Andy 12-07 第八輪：上排「參數設定」框左右緣＝下排「符合 N 家」結果框左右緣；上排「面向＋指標」框＝下排「回測」框同寬。
# 1280／1440／1790 兩條欄界都要對齊（±2px），390 手機不得有橫向捲軸。真引擎、真量測（getBoundingClientRect）。
_PLUS_R8 = {"explore.my.n": 5, "explore.combo.custom": 12, "explore.bt.span": 3, "explore.bt.csv": True, "explore.bt.save": True}


def _r8(b, base, code, w, h):
    T = f"策略選股v2上排對齊@{w}"
    import os as _o
    shot = _o.environ.get("R8_SHOT_DIR", "")
    c = _p12_ctx(b, plan="plus", feats=_PLUS_R8)
    pg = c.new_page(); pg.set_viewport_size({"width": w, "height": h})
    errs: list = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(base + "#explore", wait_until="domcontentloaded")
    wait_until(pg, "() => window.TwPerm && TwPerm.state().src === 'server' && !!window.TwXTabs && !!window.TwCombo && document.querySelectorAll('.xp-blk .sl-card').length > 0", 40000)
    pg.wait_for_timeout(400)
    pg.click("#xpNew")
    wait_until(pg, "() => /^#explore\\/my\\//.test(location.hash) && !!document.querySelector('#slCombo #cbPop') && !!document.querySelector('.xp-b1r')", 40000); pg.wait_for_timeout(600)
    pg.click(".xp-fb[data-face='tech']"); pg.wait_for_timeout(200)
    for ind in ["ma_pos", "rsi"]:
        pg.click(f"#xpInds .xp-ind[data-ind='{ind}'] .xp-ck"); pg.wait_for_timeout(350)
    pg.wait_for_timeout(500)
    m = pg.evaluate("""() => { const R = s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom }; };
        const inds = [...document.querySelectorAll('#xpInds .xp-ind')].map(e => e.getBoundingClientRect());
        const pn = R('.xp-top>.xp-fw'), pr = R('.xp-top>.xp-pane');
        return { top_l: pn, top_r: pr, bt_l: R('.xp-b1l'), bt_r: R('.xp-b1r'),
          indW: inds.length ? Math.round(inds[0].width) : 0, sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth,
          faceR: R('.xp-c1'), indsBox: R('.xp-c2') }; }""")
    if _o.environ.get("R8_DBG"):
        open("/tmp/claude-0/s/580894126806/scratchpad/r8m.txt", "a").write(f"{w} " + str({k: (None if v is None else (round(v['l'],1), round(v['r'],1)) if isinstance(v, dict) else v) for k, v in m.items()}) + "\n")
    if w > 640:
        d1 = abs(m["top_r"]["l"] - m["bt_r"]["l"]); d2 = abs(m["top_r"]["r"] - m["bt_r"]["r"])
        d3 = abs(m["top_l"]["l"] - m["bt_l"]["l"]); d4 = abs(m["top_l"]["r"] - m["bt_l"]["r"])
        ok(f"{T} W1 上排「參數設定」框左緣＝下排結果框左緣（差 {d1:.1f}px ≤ 2）、右緣＝右緣（差 {d2:.1f}px ≤ 2）", d1 <= 2 and d2 <= 2, m)
        ok(f"{T} W2 上排「面向＋指標」框＝下排「回測」框同寬同位（左差 {d3:.1f}、右差 {d4:.1f} ≤ 2）；指標按鈕寬 {m['indW']}px 吃滿欄、右側不留大塊空白", d3 <= 2 and d4 <= 2 and m["indW"] >= m["indsBox"]["r"] - m["indsBox"]["l"] - 24, m)
        ok(f"{T} W2 面向欄與指標欄互不重疊、都在左框內", m["faceR"]["r"] <= m["indsBox"]["l"] + 0.5 and m["indsBox"]["r"] <= m["top_l"]["r"] + 0.5, m)
    ok(f"{T} W3 無橫向捲軸（scrollWidth {m['sw']} ≤ clientWidth {m['cw']}）", m["sw"] <= m["cw"] + 1, m)
    ok(f"{T} 無 JS 例外", not errs, errs[:2])
    if shot:
        pg.evaluate("() => window.scrollTo(0, 0)"); pg.wait_for_timeout(300)
        pg.screenshot(path=f"{shot}/r8_{w}.png", full_page=False)
    pg.close(); c.close()


register("策略選股v2上排對齊", lambda pg, b, base, code: (_r8(b, base, code, 1280, 900), _r8(b, base, code, 1440, 900), _r8(b, base, code, 1790, 1000), _r8(b, base, code, 390, 844)))
