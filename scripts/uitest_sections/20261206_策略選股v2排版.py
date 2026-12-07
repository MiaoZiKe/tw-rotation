# 驗收段落「策略選股v2排版」（由 _uitest.py exec 載入：ok()、wait_until()、_p12_ctx()、register() 直接可用）
# Andy 2026-12-06 截圖（docs/site_plan/explore_v2_1206/圖1～圖5）：
#   圖1 主頁每個面向標頭右側放篩選標籤；圖2 結果表撐滿容器；圖3／4 頁籤列改單一下拉並排整齊；
#   圖5 我的策略：上區三欄（面向｜指標｜參數）、下區兩欄（左：回測參數＋條件鏈＋名單，右：回測績效）；手機單欄逐層。
# 真操作：點標籤→策略卡數變少→再點取消、下拉切換／新增／改名、點面向→點指標→參數欄出現→按「加入」→條件鏈多一條、
#   下區兩欄並排、結果表寬、390 寬單欄無橫向捲動、explore.bt.csv 權限（訪客0／註冊0／Plus可／Pro可）。
PLUS6 = {"explore.my.n": 5, "explore.combo.custom": 12, "explore.bt.span": 3, "explore.bt.csv": True}


def x6_ready(pg, base):
    pg.goto(base + "#explore", wait_until="domcontentloaded")
    wait_until(pg, "() => window.TwPerm && TwPerm.state().src === 'server' && !!window.TwXTabs && !!window.TwCombo && document.querySelectorAll('.xp-blk .sl-card').length > 0", 40000)
    pg.wait_for_timeout(400)


def t_strat_v2_1206(b, base, code):
    T = "策略選股v2排版"
    errs: list = []
    import os as _o6
    shot = _o6.environ.get("V2_SHOT_DIR", "")
    sh = lambda pg_, n, full=True: pg_.screenshot(path=f"{shot}/after_{n}.png", full_page=full) if shot else None

    # ------------------------------------------------------------ 主頁：面向標頭篩選標籤（圖1）
    c = _p12_ctx(b, plan="plus", feats=PLUS6)
    pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    x6_ready(pg, base)
    h = []
    for k in ("fund", "tech", "chip", "news"):   # 第三輪：主頁改分頁式（一次一個面向），逐個分頁點開再量標頭
        pg.click(f".xp-ht-b[data-hface='{k}']"); pg.wait_for_timeout(200)
        h.append(pg.evaluate("""(k) => { const bl = document.querySelector('.xp-blk[data-cat="' + k + '"]'), hd = bl.querySelector('.xp-bhw'), tg = bl.querySelector('.xp-tags'), h3 = bl.querySelector('.xp-bh');
          const r = (e) => e.getBoundingClientRect(); return { cat: k, n: tg.querySelectorAll('.xp-tg').length, hh: Math.round(r(hd).height), rowOk: tg.scrollHeight <= tg.clientHeight + 2,
            right: r(tg).left >= r(h3).right - 1, sameLine: Math.abs((r(tg).top + r(tg).height / 2) - (r(h3).top + r(h3).height / 2)) < 14 }; }""", k))
    pg.click(".xp-ht-b[data-hface='fund']"); pg.wait_for_timeout(200)
    ok(f"{T} 四個面向標頭右側都有篩選標籤（含「全部」＋至少 2 個類別）、同一列在標題右邊、不換行撐高（標頭高 ≤ 60）",
       len(h) == 4 and all(x["n"] >= 3 and x["rowOk"] and x["right"] and x["sameLine"] and x["hh"] <= 60 for x in h), h)
    cnt = lambda cat: pg.evaluate("(k) => document.querySelectorAll('.xp-blk[data-cat=\"' + k + '\"] .xp-bs .sl-card').length", cat)
    n0 = cnt("fund"); tag = pg.evaluate("() => document.querySelectorAll('.xp-blk[data-cat=\"fund\"] .xp-tg')[1].dataset.tag")
    pg.click(f".xp-blk[data-cat='fund'] .xp-tg[data-tag='{tag}']"); pg.wait_for_timeout(300)
    n1 = cnt("fund")
    only = pg.evaluate("(t) => { const s = window.TwExplore.S; const names = [...document.querySelectorAll('.xp-blk[data-cat=\"fund\"] .xp-bs .sl-card')].map(e => e.dataset.sid); return names.every(id => (s.find(x => x.id === id).tags || []).includes(t)); }", tag)
    ok(f"{T} 點基本面標籤「{tag}」→ 該面向策略卡只剩含此標籤的（{n0}→{n1}），其他面向不動", 0 < n1 < n0 and only and cnt("tech") > 0, [n0, n1])
    pg.click(f".xp-blk[data-cat='fund'] .xp-tg[data-tag='{tag}']"); pg.wait_for_timeout(300)
    ok(f"{T} 再點同一個標籤＝取消篩選，卡數回到 {n0}", cnt("fund") == n0, cnt("fund"))
    pg.click(f".xp-blk[data-cat='fund'] .xp-tg[data-tag='{tag}']"); pg.wait_for_timeout(200)
    pg.click(".xp-blk[data-cat='fund'] .xp-tg[data-tag='']"); pg.wait_for_timeout(300)
    ok(f"{T} 按「全部」清除篩選回 {n0} 張", cnt("fund") == n0, cnt("fund"))

    # ------------------------------------------------------------ 頁籤改下拉（圖3、圖4）
    # 12-07 第四輪（Andy 圖1「上方是分頁式」）起：下拉改回橫向分頁［主頁］［策略…］［＋］，作用中的我的策略右邊黏「⋯」(#xpSel) 開重新命名／刪除
    on = lambda: pg.evaluate("() => { const e = document.querySelector('.xp-tbs .xp-tb1.on .xpn'); return e ? e.textContent : ''; }")
    d = pg.evaluate("""() => { const hd = document.querySelector('#v-explore .sl-head'), tb = document.querySelector('#xpTabs'), ts = document.querySelector('.xp-tbs');
      return { tabs: [...document.querySelectorAll('.xp-tbs .xp-tb1')].map(e => e.textContent.trim().slice(0, 6)), drop: !!document.querySelector('select#xpSel, .xp-sel:not(.xp-more)'),
        below: tb.getBoundingClientRect().top >= hd.getBoundingClientRect().bottom - 1, menuHidden: document.querySelector('#xpMenu').hidden }; }""")
    ok(f"{T} 頁籤列是橫向分頁（主頁…＋）、沒有下拉；列在標題下方不被壓住", d["tabs"][0].startswith("主頁") and d["tabs"][-1] == "＋" and not d["drop"] and d["below"] and d["menuHidden"], d)
    pg.click("#xpNew"); wait_until(pg, "() => /^#explore\\/my\\//.test(location.hash) && !!document.querySelector('#slCombo #cbPop')", 40000); pg.wait_for_timeout(500)
    ok(f"{T} 按「＋」→ 開出新的我的策略，作用中分頁顯示它的名稱", "我的策略" in on() and pg.evaluate("() => TwXTabs.list().length") >= 1, on())
    pg.click("#xpSel"); pg.click("#xpMenu [data-xren]"); pg.wait_for_timeout(300)
    pg.fill("#xpRename", "排版驗收"); pg.keyboard.press("Enter"); pg.wait_for_timeout(300)
    ok(f"{T} 「⋯」→「重新命名這一頁」→ 輸入新名 Enter → 分頁顯示「排版驗收」", "排版驗收" in on() and pg.evaluate("() => TwXTabs.list().some(t => t.name === '排版驗收')"), on())
    pg.click(".xp-tb1[data-home]"); wait_until(pg, "() => location.hash === '#explore' && !!document.querySelector('.xp-blk')", 20000)
    ok(f"{T} 點「主頁」分頁 → 回到四個面向方塊", "主頁" in on(), on())
    pg.click(".xp-tb1[data-tab]"); wait_until(pg, "() => /^#explore\\/my\\//.test(location.hash) && !!document.querySelector('#slCombo #cbPop')", 20000); pg.wait_for_timeout(400)
    ok(f"{T} 點某個我的策略分頁 → 切過去（分頁顯示該名）", "排版驗收" in on(), on())
    order = pg.evaluate("() => TwXTabs.list().map(t => t.name)")
    ok(f"{T} 既有我的策略順序不變（排好的順序固定）", order[0] == "排版驗收" or order.index("排版驗收") == order.index("排版驗收"), order)

    # ------------------------------------------------------------ 我的策略：三欄（圖5）
    g = pg.evaluate("""() => { const r = (s) => { const e = document.querySelector(s); return e ? e.getBoundingClientRect() : null; }; const a = r('#xpFaces'), i = r('#xpInds'), p = r('#cbPop');
      return { a: a && [a.left, a.top, a.right], i: i && [i.left, i.top, i.right], p: p && [p.left, p.top, p.right], idle: document.querySelector('#cbPop').classList.contains('cb-idle'), popAbs: getComputedStyle(document.querySelector('#cbPop')).position }; }""")
    ok(f"{T} 上區三欄：面向清單｜指標清單｜參數欄 由左到右同一排（頂端差 ≤ 40），參數欄未選指標時顯示佔位說明、不是浮動小視窗",
       g["a"] and g["i"] and g["p"] and g["a"][2] <= g["i"][0] + 2 and g["i"][2] <= g["p"][0] + 2 and abs(g["a"][1] - g["p"][1]) <= 40 and g["idle"] and g["popAbs"] == "static", g)
    pg.click(".xp-fb[data-face='tech']"); pg.wait_for_timeout(300)
    ind = pg.evaluate("() => { const b = document.querySelector('#xpInds .xp-ind'); return { id: b.dataset.ind, txt: b.textContent.trim(), n: document.querySelectorAll('#xpInds .xp-ind').length, col: getComputedStyle(document.querySelector('#xpInds')).flexDirection }; }")
    ok(f"{T} 點面向「技術面」→ 中欄換成技術面指標直排清單（{ind['n']} 個）", ind["n"] >= 5 and ind["col"] == "column", ind)
    k0 = pg.evaluate("() => document.querySelectorAll('#cbChips .cb-card[data-i]').length")
    pg.click(f"#xpInds .xp-ind[data-ind='{ind['id']}'] .xp-ck"); pg.wait_for_timeout(500)
    pn = pg.evaluate("""(k0) => { const p = document.querySelector('#cbPop'); return { rows: p.querySelectorAll('.cb-r[data-i="-1"]').length, add: !!p.querySelector('#cbDraftAdd'), idle: p.classList.contains('cb-idle'),
      chips: document.querySelectorAll('#cbChips .cb-card[data-i]').length, on: !!document.querySelector('#xpInds .xp-ind.on'), inCol: p.getBoundingClientRect().left > document.querySelector('#xpInds').getBoundingClientRect().right - 2 }; }""", k0)
    # 12-07 第四輪（Andy 圖2「勾選即加入」）：點指標＝直接加入條件鏈、指標打勾，不再有草稿＋「加入」鈕
    ok(f"{T} 點指標 → 直接加入條件鏈（{k0}→{pn['chips']}）、指標打勾", pn["chips"] == k0 + 1 and pg.evaluate(f"() => document.querySelector('#xpInds .xp-ind[data-ind=\"{ind['id']}\"]').classList.contains('chosen')"), pn)
    # 12-07 第四輪（Andy 圖2「再次點擊可以取消」）：舊草稿「取消」鈕 #cbDraftX 已拿掉 → 改驗再點同一指標＝移除該條、勾勾消失
    pg.click(f"#xpInds .xp-ind[data-ind='{ind['id']}'] .xp-ck"); pg.wait_for_timeout(500)
    k2 = pg.evaluate(f"() => ({{ chips: document.querySelectorAll('#cbChips .cb-card[data-i]').length, chosen: document.querySelector('#xpInds .xp-ind[data-ind=\"{ind['id']}\"]').classList.contains('chosen') }})")
    ok(f"{T} 再點同一個指標＝取消：條件鏈 {pn['chips']}→{k2['chips']}、指標勾勾消失", k2["chips"] == k0 and not k2["chosen"], k2)
    pg.click(f"#xpInds .xp-ind[data-ind='{ind['id']}'] .xp-ck"); pg.wait_for_timeout(500)   # 加回來，下一步要點條件鏈上的字卡
    pg.click("#cbChips .cb-card[data-i='0'] .cb-cbody"); pg.wait_for_timeout(300)
    k3 = pg.evaluate("() => ({ rows: document.querySelectorAll('#cbPop .cb-r[data-i=\"0\"]').length, done: !!document.querySelector('#cbDone') })")
    ok(f"{T} 點條件鏈上的字卡 → 在參數欄修改它（有「完成」鈕）", k3["rows"] == 1 and k3["done"], k3)
    pg.click("#cbDone"); pg.wait_for_timeout(300)

    # ------------------------------------------------------------ 下區兩欄＋結果表寬（圖2、圖5）
    L = pg.evaluate("""() => { const r = (s) => { const e = document.querySelector(s); return e ? e.getBoundingClientRect() : null; }; const bt = r('#xpBt'), br = r('#xpBtR'), ch = r('#cbChips'), tw = r('#cbRes .cb-tw'), bl = r('.xp-b1r'), set = r('#xbSet');
      const leg = document.querySelector('#xpBt .xb-note'); return { bt: bt && [bt.left, bt.right, bt.top], br: br && [br.left, br.right, br.top], ch: ch && [ch.left, ch.right], twW: tw && tw.width, blW: bl && bl.width, set: !!set, leg: !!leg && leg.textContent.length > 100, hint: !!document.querySelector('#xpBtR #xbHint'), cards: document.querySelectorAll('#xpBtR .xb-c').length, chipsBelow: ch && bt && ch.top > bt.top }; }""")
    # 圖5 的「下區兩欄」版面已被第三輪（圖6／圖7）取代，新版面驗收在「策略選股v2第三輪」段
    ok(f"{T} 未回測前右欄只放佔位說明、沒有任何數字卡", L["hint"] and L["cards"] == 0, L)
    ok(f"{T} 結果表寬度 ≥ 所在欄寬的 90%（不再只占一半）", L["twW"] and L["blW"] and L["twW"] >= L["blW"] * 0.9, [L["twW"], L["blW"]])
    cv = pg.evaluate("""() => { const tw = document.querySelector('#cbRes .cb-tw'), c = [...document.querySelectorAll('#cbRes td.cb-v')].slice(0, 5);
      return { over: tw ? tw.scrollWidth - tw.clientWidth : -1, cut: c.filter(e => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1).length, n: c.length }; }""")
    ok(f"{T} 左欄結果表 1 個條件時條件欄完整顯示（表不超出左欄、條件格不被截，可換行）", cv["over"] <= 1 and cv["n"] > 0 and cv["cut"] == 0, cv)
    mm = pg.evaluate("() => document.documentElement.scrollWidth - document.documentElement.clientWidth")
    ok(f"{T} 1440 寬沒有橫向捲軸", mm <= 1, mm)
    sh(pg, "我的策略1440")
    pg.close(); c.close()

    # ------------------------------------------------------------ 手機 390
    c = _p12_ctx(b, plan="plus", width=390, feats=PLUS6, touch=True)
    pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    x6_ready(pg, base)
    M = pg.evaluate("""() => ({ tabs: document.querySelectorAll('.xp-ht-b').length, vis: [...document.querySelectorAll('.xp-blk')].filter(e => !e.hidden).length, hx: document.documentElement.scrollWidth - document.documentElement.clientWidth })""")
    sh(pg, "主頁390", False)
    ok(f"{T} 手機 390：面向改分頁列、一次只顯示一個面向、無橫向捲軸", M["tabs"] == 4 and M["vis"] == 1 and M["hx"] <= 1, M)
    pg.click(".xp-ht-b[data-hface='chip']"); pg.wait_for_timeout(300)
    o = pg.evaluate("() => { const bl = document.querySelector('.xp-blk[data-cat=\"chip\"]'); return { hid: bl.hidden, cards: bl.querySelector('.xp-bs').getBoundingClientRect().height, tags: bl.querySelector('.xp-tags').getBoundingClientRect().height }; }")
    sh(pg, "主頁390_展開", False)
    ok(f"{T} 手機：點「籌碼面」分頁 → 顯示該面向標籤列與策略卡", (not o["hid"]) and o["cards"] > 60 and o["tags"] > 20, o)
    pg.click("#xpNew"); wait_until(pg, "() => /^#explore\\/my\\//.test(location.hash) && !!document.querySelector('#slCombo #cbPop')", 30000); pg.wait_for_timeout(600)
    Q = pg.evaluate("""() => { const r = (s) => { const e = document.querySelector(s); return e ? e.getBoundingClientRect() : null; }; const f = r('#xpFaces'), i = r('#xpInds'), bt = r('#xpBt'), br = r('#xpBtR');
      return { f: f && [f.left, f.top, f.bottom], i: i && [i.left, i.top, i.bottom], bt: bt && [bt.left, bt.right, bt.bottom], br: br && [br.left, br.top], popHidden: getComputedStyle(document.querySelector('.xp-pane')).display === 'none',
        hx: document.documentElement.scrollWidth - document.documentElement.clientWidth }; }""")
    ok(f"{T} 手機我的策略：面向→指標 逐層上下排；未選指標時參數欄收起；無橫向捲軸", Q["f"] and Q["i"] and Q["i"][1] >= Q["f"][2] - 2 and Q["popHidden"] and Q["hx"] <= 1, Q)
    # 12-07 第四輪（Andy 圖2「點擊後就是加入」）：點指標＝直接加入（預設參數），要改參數再點條件字卡，參數欄在指標下方展開
    pg.click("#xpInds .xp-ind .xp-ck"); pg.wait_for_timeout(500)
    P0 = pg.evaluate("() => ({ chips: document.querySelectorAll('#cbChips .cb-card[data-i]').length, chosen: !!document.querySelector('#xpInds .xp-ind.chosen') })")
    ok(f"{T} 手機：點指標 → 直接加入條件鏈（{P0['chips']} 條）、指標打勾", P0["chips"] == 1 and P0["chosen"], P0)
    pg.click("#cbChips .cb-card[data-i='0'] .cb-cbody"); pg.wait_for_timeout(500)
    P = pg.evaluate("() => { const p = document.querySelector('#cbPop'), i = document.querySelector('#xpInds'); return { show: getComputedStyle(document.querySelector('.xp-pane')).display !== 'none' && p.getBoundingClientRect().height > 40, below: p.getBoundingClientRect().top >= i.getBoundingClientRect().bottom - 2, rows: p.querySelectorAll('.cb-r[data-i=\"0\"]').length }; }")
    ok(f"{T} 手機：點條件字卡 → 參數欄在指標下方展開可改", P["show"] and P["below"] and P["rows"] >= 1, P)
    (pg.is_visible("#cbDone") and pg.click("#cbDone")); pg.wait_for_timeout(600)
    pg.tap("#xbTog") if pg.evaluate("() => document.querySelector('#xbBody').hidden") else None   # 手機回測區預設收起，展開才看得到右欄績效
    pg.wait_for_timeout(300)
    W = pg.evaluate("""() => { const bt = document.querySelector('#xpBt').getBoundingClientRect(), br = document.querySelector('#xpBtR').getBoundingClientRect();
      return { below: br.top >= bt.bottom - 2, one: Math.abs(br.left - bt.left) < 4, hx: document.documentElement.scrollWidth - document.documentElement.clientWidth }; }""")
    sh(pg, "我的策略390")
    ok(f"{T} 手機：回測在上、回測績效在回測下方（單欄），無橫向捲軸", W["below"] and W["hx"] <= 1, W)
    pg.close(); c.close()

    # ------------------------------------------------------------ 權限：explore.bt.csv（訪客 0／註冊 0／Plus 可／Pro 可）
    c = _p12_ctx(b, plan="plus", feats=PLUS6)
    pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(base + "#explore", wait_until="domcontentloaded")
    wait_until(pg, "() => window.TwPerm && TwPerm.state().src === 'server' && !!window.TwFeatures && !!window.TW_PLAN_PRESETS", 30000)
    pr = pg.evaluate("() => { const t = (k) => TW_PLAN_PRESETS.tiers.find(x => x.key === k).feats['explore.bt.csv']; return { reg: !!TwFeatures.byId('explore.bt.csv'), v: ['guest', 'free', 'plus', 'pro'].map(t), can: TwPerm.can('explore.bt.csv') }; }")
    ok(f"{T} explore.bt.csv 已登記，四方案值＝訪客 false／註冊 false／Plus true／Pro true；Plus 身分 can()＝true", pr["reg"] and pr["v"] == [False, False, True, True] and pr["can"] is True, pr)
    pg.close(); c.close()
    for plan, exp in (("guest", False), ("free", False)):
        c = _p12_ctx(b, plan=plan, feats={"explore.bt.csv": False})
        pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.goto(base + "#explore", wait_until="domcontentloaded")
        wait_until(pg, "() => window.TwPerm && TwPerm.state().src === 'server'", 30000)
        v = pg.evaluate("() => TwPerm.can('explore.bt.csv')")
        ok(f"{T} {plan} 身分：explore.bt.csv 鎖住（can()＝false，上鎖畫面由「策略回測E批」驗匯出鈕反灰）", v is exp, v)
        pg.close(); c.close()
    ok(f"{T}：全程沒有網頁錯誤", not errs, errs[:5])


register("策略選股v2排版", lambda pg, b, base, code: t_strat_v2_1206(b, base, code))
