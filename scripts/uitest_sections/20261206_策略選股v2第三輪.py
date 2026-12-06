# 驗收段落「策略選股v2第三輪」（由 _uitest.py exec 載入：ok()、wait_until()、_p12_ctx()、register() 直接可用）
# Andy 2026-12-06 22:22 圖1～圖7＋補充（docs/site_plan/explore_v2_1206/第三輪規格_20261206.md）：
#   圖1 主頁改分頁式（一次一個面向）；圖2 指標卡左側勾選小框＋簡稱、面向顯示已選數；圖3 不可回測＝醒目標籤不反灰；
#   圖4 工具列在條件清單之下、同一指標不可重複（已選換色、再點不新增）；圖5 條件清單兩層（面向標題＋簡稱）；
#   圖6 區塊一：左＝回測參數＋條件清單＋工具列、右＝符合公司（固定高框內捲）；圖7＋補充 區塊二：左＝K 線圖＋其正下方逐筆交易（固定高度框內捲）、右＝績效卡。
PLUS6B = {"explore.my.n": 5, "explore.combo.custom": 12, "explore.bt.span": 3, "explore.bt.csv": True}


def t_strat_v2_r3(b, base, code):
    T = "策略選股v2第三輪"
    errs: list = []
    import os as _o
    shot = _o.environ.get("R3_SHOT_DIR", "")   # 設了才存截圖（docs/site_plan/explore_v2_1206/r3_*.png）
    sh = lambda p_, n, full=True: p_.screenshot(path=f"{shot}/r3_{n}.png", full_page=full) if shot else None
    c = _p12_ctx(b, plan="plus", feats=PLUS6B)
    pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(base + "#explore", wait_until="domcontentloaded")
    wait_until(pg, "() => window.TwPerm && TwPerm.state().src === 'server' && !!window.TwXTabs && !!window.TwCombo && document.querySelectorAll('.xp-blk .sl-card').length > 0", 40000)
    pg.wait_for_timeout(400)

    # ---- 圖1 分頁式
    vis = lambda: pg.evaluate("() => [...document.querySelectorAll('.xp-blk')].filter(e => !e.hidden && e.getBoundingClientRect().height > 0).map(e => e.dataset.cat)")
    tabs = pg.evaluate("() => [...document.querySelectorAll('.xp-ht-b')].map(e => e.textContent.replace(/\\s+/g, ''))")
    ok(f"{T} 主頁有四個面向分頁（各附策略數），預設只顯示一個面向", len(tabs) == 4 and all(any(ch.isdigit() for ch in t) for t in tabs) and vis() == ["fund"], [tabs, vis()])
    sh(pg, "主頁1440_基本面", False)
    pg.click(".xp-ht-b[data-hface='chip']"); pg.wait_for_timeout(250)
    sh(pg, "主頁1440_籌碼面", False)
    ok(f"{T} 點「籌碼面」分頁→只顯示籌碼面策略卡，分頁標示作用中", vis() == ["chip"] and pg.evaluate("() => document.querySelector('.xp-ht-b[data-hface=\"chip\"]').getAttribute('aria-selected')") == "true"
       and pg.evaluate("() => document.querySelectorAll('.xp-blk[data-cat=\"chip\"] .sl-card').length") > 0, vis())

    # ---- 進我的策略
    pg.click("#xpSel"); pg.click("#xpNew")
    wait_until(pg, "() => /^#explore\\/my\\//.test(location.hash) && !!document.querySelector('#slCombo #cbPop')", 40000); pg.wait_for_timeout(600)
    n = pg.evaluate("""() => ({ boxes: document.querySelectorAll('#xpInds .xp-ind .xp-ck').length, plus: [...document.querySelectorAll('#xpInds .xp-ind')].some(e => /＋/.test(e.textContent)),
      names: [...document.querySelectorAll('#xpInds .xp-ind .xp-ia')].slice(0, 6).map(e => e.textContent) })""")
    ok(f"{T} 指標卡左側是勾選小框、沒有「＋」，且只顯示簡稱（{n['names']}）", n["boxes"] >= 5 and not n["plus"] and "MA" in n["names"], n)
    # 技術面：加 MA、KD
    pg.click(".xp-fb[data-face='tech']"); pg.wait_for_timeout(200)
    def add(face, ind):
        pg.click(f".xp-fb[data-face='{face}']"); pg.wait_for_timeout(150)
        pg.click(f"#xpInds .xp-ind[data-ind='{ind}']"); pg.wait_for_timeout(300)
        pg.click("#cbDraftAdd"); pg.wait_for_timeout(700)
    add("tech", "ma_pos"); add("tech", "kd_cross"); add("fund", "roe")
    cnt = lambda: pg.evaluate("() => document.querySelectorAll('#cbChips .cb-card[data-i]').length")
    ok(f"{T} 勾選三個指標→條件清單 3 條", cnt() == 3, cnt())
    pg.click(".xp-fb[data-face='tech']"); pg.wait_for_timeout(200)
    st = pg.evaluate("""() => { const b = document.querySelector('#xpInds .xp-ind[data-ind="ma_pos"]'), o = document.querySelector('#xpInds .xp-ind[data-ind="rsi"]');
      return { chosen: b.classList.contains('chosen'), ck: b.querySelector('.xp-ck').textContent, bg: getComputedStyle(b).backgroundColor, bg2: getComputedStyle(o).backgroundColor,
      badge: document.querySelector('.xp-fb[data-face="tech"] em').textContent }; }""")
    ok(f"{T} 已選指標打勾＋換色（和未選不同色）、面向顯示已選數量", st["chosen"] and st["ck"] == "✓" and st["bg"] != st["bg2"] and "2" in st["badge"], st)
    pg.click("#xpInds .xp-ind[data-ind='ma_pos']"); pg.wait_for_timeout(400)
    ed = pg.evaluate("() => ({ n: document.querySelectorAll('#cbChips .cb-card[data-i]').length, on: !!document.querySelector('#cbChips .cb-card.on'), pop: !!document.querySelector('#cbPop .cb-r[data-i=\"0\"]') })")
    ok(f"{T} 同一指標再點→不新增第二條，改成跳到該條編輯（條件數仍 3）", ed["n"] == 3 and ed["on"] and ed["pop"], ed)

    # ---- 圖5 條件清單兩層
    g = pg.evaluate("""() => [...document.querySelectorAll('#cbGrps .cb-grp')].map(e => ({ f: e.dataset.face, h: e.querySelector('.cb-gh').textContent.trim(), ab: [...e.querySelectorAll('.cb-ab')].map(x => x.textContent) }))""")
    d = {x["f"]: x for x in g}
    ok(f"{T} 條件清單依 基本｜技術｜籌碼｜消息 分組，面向標題底下列簡稱（技術面：MA、KD；基本面：ROE）",
       [x["f"] for x in g] == ["fund", "tech", "chip", "news"] and d["tech"]["ab"] == ["MA", "KD"] and d["fund"]["ab"] == ["ROE"], g)
    pg.click("#cbChips .cb-card[data-i='1'] .cb-x"); pg.wait_for_timeout(400)
    ok(f"{T} 按字卡 ✕ 刪除→條件剩 2 條", cnt() == 2, cnt())
    pg.click(".xp-fb[data-face='tech']"); pg.wait_for_timeout(150)
    pg.click("#xpInds .xp-ind[data-ind='kd_cross']"); pg.wait_for_timeout(300); pg.click("#cbDraftAdd"); pg.wait_for_timeout(600)

    # ---- 圖4／圖6／圖7 版面
    L = pg.evaluate("""() => { const r = (s) => { const e = document.querySelector(s); return e ? e.getBoundingClientRect() : null; };
      const ch = r('#cbChips'), tb = r('.xp-tb'), res = r('#cbRes'), bt = r('#xpBt'), b1l = r('.xp-b1l'), b1r = r('.xp-b1r'), b2 = r('#xpBtR');
      return { tbBelow: tb.top >= ch.bottom - 1, resRight: res.left >= b1l.right - 2, sameTop: Math.abs(b1l.top - b1r.top) < 3, btInLeft: bt.left >= b1l.left - 1 && bt.right <= b1l.right + 1, b2Below: b2.top >= Math.max(b1l.bottom, b1r.bottom) - 2 }; }""")
    ok(f"{T} 工具列（帶入／全部清除／通知我）在條件清單之下", L["tbBelow"], L)
    ok(f"{T} 區塊一：左＝回測參數＋條件清單、右＝符合公司，並排同高度起點；區塊二在其下", L["resRight"] and L["sameTop"] and L["btInLeft"] and L["b2Below"], L)

    # ---- 圖3 不可回測標籤（用條件模擬：塞一個回測不支援的條件）
    pg.evaluate("() => { const c = TwXBt._state(); c.ck = null; }")
    nb = pg.evaluate("""() => { const t = TwXBt._state(); return !!window.TwBt; }""")
    if nb:
        pg.evaluate("""() => { const st = TwXBt._state(); const cs = TwCombo.conds('tab:' + TwXTabs.list()[TwXTabs.list().length - 1].id);
          const real = window.TwBt.check; window.TwBt.check = async (c) => ({ status: c.map((x, i) => (i === 0 ? { ok: false, reason: '驗收模擬：不支援' } : { ok: true, reason: '' })), blocked: [0], ok: false }); window.__realCheck = real; TwXBt.refresh(); }""")
        pg.wait_for_timeout(900)
        tg = pg.evaluate("""() => { const c = document.querySelector('#cbChips .cb-card[data-i="0"]'), t = c && c.querySelector('.xb-tag'), cs = c && getComputedStyle(c);
          return { tag: !!t, txt: t && t.textContent, vis: t && t.getBoundingClientRect().width > 30, op: cs && cs.opacity, filter: cs && cs.filter, bg: t && getComputedStyle(t).backgroundColor, other: !!document.querySelector('#cbChips .cb-card[data-i="1"] .xb-tag') }; }""")
        ok(f"{T} 不可回測的字卡：醒目「⚠ 不可回測」標籤可見、字卡不反灰（opacity 1、無 grayscale），其他字卡沒有標籤",
           tg["tag"] and "不可回測" in (tg["txt"] or "") and tg["vis"] and tg["op"] == "1" and tg["filter"] in ("none", "") and not tg["other"], tg)
        pg.evaluate("() => { window.TwBt.check = window.__realCheck; }")
    else:
        ok(f"{T} 不可回測標籤（本機無 TwBt，略）", True)

    # ---- 圖7 逐筆交易位置與框內捲（塞人造回測結果）
    pg.evaluate("""() => {
      const dates = Array.from({ length: 60 }, (_, i) => `2026-0${1 + Math.floor(i / 30)}-${String(1 + (i % 28)).padStart(2, '0')}`);
      const trades = Array.from({ length: 40 }, (_, i) => ({ code: '2330', entry_date: dates[i % 50], exit_date: dates[(i % 50) + 5], entry_px: 100 + i, exit_px: 101 + i, net: 0.01 * (i % 7 - 3), hold_days: 5, reason: 'cond', status: 'closed', in_portfolio: true }));
      const sp = (a) => ({ start: '2026-01-01', end: '2026-02-01', days: 120, cum_ret: a, annual: a, win_rate: .5, n_closed: 20, mdd: -.1 });
      TwXBt._inject({ ok: true, summary: { n_closed: 40, win_rate: .5, annual: .1, cum_ret: .1, mdd: -.1, profit_factor: 1.2, payoff: 1.1, n_portfolio: 40, avg_hold: 5, bench_cum: .05, excess: .05, split: { first: sp(.1), second: sp(.05), warn: false, comparable: true, thin: false } },
        trades, byCode: {}, cfg: {}, series: { dates, equity: dates.map((_, i) => 100 + i), bench_equity: null, drawdown: dates.map(() => 0) } }); }""")
    pg.wait_for_timeout(700)
    G = pg.evaluate("""() => { const r = (s) => { const e = document.querySelector(s); return e ? e.getBoundingClientRect() : null; }; const eq = r('#xbEq'), tw = document.querySelector('.xb-gl .xb-tw'), cards = r('#xbCards'), cs = getComputedStyle(tw);
      return { below: tw && tw.getBoundingClientRect().top >= eq.bottom - 2, sameLeft: Math.abs(tw.getBoundingClientRect().left - eq.left) < 4, cardsRight: cards.left >= eq.right - 2, maxh: cs.maxHeight, ov: cs.overflowY, scrollable: tw.scrollHeight > tw.clientHeight + 4, h: Math.round(tw.getBoundingClientRect().height),
        sticky: getComputedStyle(tw.querySelector('thead th')).position }; }""")
    ok(f"{T} 區塊二：逐筆交易在 K 線圖正下方、績效卡在右側；逐筆框固定高度（max-height {G['maxh']}、框高 {G['h']}）可框內捲、表頭 sticky",
       G["below"] and G["sameLeft"] and G["cardsRight"] and G["maxh"] not in ("none", "") and G["ov"] in ("auto", "scroll") and G["scrollable"] and G["sticky"] == "sticky", G)
    sh(pg, "我的策略1440")
    tr = pg.evaluate("() => { const t = document.querySelector('.xb-gl .xb-tw'); t.scrollTop = 200; return t.scrollTop; }")
    ok(f"{T} 逐筆交易框真的能捲動（scrollTop {tr}）、整頁沒有橫向捲軸", tr > 0 and pg.evaluate("() => document.documentElement.scrollWidth <= window.innerWidth + 2"), tr)
    pg.close(); c.close()

    # ---- 手機 390
    c = _p12_ctx(b, plan="plus", feats=PLUS6B, width=390, touch=True)
    if c is not None:
        pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.goto(base + "#explore", wait_until="domcontentloaded")
        wait_until(pg, "() => document.querySelectorAll('.xp-blk .sl-card').length > 0", 40000); pg.wait_for_timeout(400)
        M = pg.evaluate("() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth, tabs: document.querySelectorAll('.xp-ht-b').length, vis: [...document.querySelectorAll('.xp-blk')].filter(e => !e.hidden).length })")
        sh(pg, "主頁390", False)
        ok(f"{T} 手機 390：分頁列在、一次一個面向、無橫向捲軸", M["tabs"] == 4 and M["vis"] == 1 and M["sw"] <= M["iw"] + 2, M)
        if shot:
            pg.click("#xpSel"); pg.click("#xpNew"); wait_until(pg, "() => /^#explore\\/my\\//.test(location.hash) && !!document.querySelector('#slCombo #cbPop')", 40000); pg.wait_for_timeout(500)
            for face, ind in (("tech", "ma_pos"), ("fund", "roe")):
                pg.tap(f".xp-fb[data-face='{face}']"); pg.wait_for_timeout(150)
                pg.tap(f"#xpInds .xp-ind[data-ind='{ind}']"); pg.wait_for_timeout(300)
                pg.tap("#cbDraftAdd"); pg.wait_for_timeout(700)
            sh(pg, "我的策略390")
        pg.close(); c.close()
    ok(f"{T}：全程沒有網頁錯誤", not errs, errs[:5])


register("策略選股v2第三輪", lambda pg, b, base, code: t_strat_v2_r3(b, base, code))
