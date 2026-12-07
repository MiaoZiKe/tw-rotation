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
    pg.click("#xpNew")
    wait_until(pg, "() => /^#explore\\/my\\//.test(location.hash) && !!document.querySelector('#slCombo #cbPop')", 40000); pg.wait_for_timeout(600)
    n = pg.evaluate("""() => ({ boxes: document.querySelectorAll('#xpInds .xp-ind .xp-ck').length, plus: [...document.querySelectorAll('#xpInds .xp-ind')].some(e => /＋/.test(e.textContent)),
      names: [...document.querySelectorAll('#xpInds .xp-ind .xp-ia')].slice(0, 6).map(e => e.textContent) })""")
    ok(f"{T} 指標卡左側是勾選小框、沒有「＋」，且只顯示簡稱（{n['names']}）", n["boxes"] >= 5 and not n["plus"] and "MA" in n["names"], n)
    # 技術面：加 MA、KD
    pg.click(".xp-fb[data-face='tech']"); pg.wait_for_timeout(200)
    def add(face, ind):
        pg.click(f".xp-fb[data-face='{face}']"); pg.wait_for_timeout(150)
        pg.click(f"#xpInds .xp-ind[data-ind='{ind}'] .xp-ck"); pg.wait_for_timeout(300)
        (pg.is_visible("#cbDraftAdd") and pg.click("#cbDraftAdd")); pg.wait_for_timeout(700)
    add("tech", "ma_pos"); add("tech", "kd_cross"); add("fund", "roe")
    cnt = lambda: pg.evaluate("() => document.querySelectorAll('#cbChips .cb-card[data-i]').length")
    ok(f"{T} 勾選三個指標→條件清單 3 條", cnt() == 3, cnt())
    pg.click(".xp-fb[data-face='tech']"); pg.wait_for_timeout(200)
    st = pg.evaluate("""() => { const b = document.querySelector('#xpInds .xp-ind[data-ind="ma_pos"]'), o = document.querySelector('#xpInds .xp-ind[data-ind="rsi"]');
      return { chosen: b.classList.contains('chosen'), ck: b.querySelector('.xp-ck').textContent, bg: getComputedStyle(b).backgroundColor, bg2: getComputedStyle(o).backgroundColor,
      badge: document.querySelector('.xp-fb[data-face="tech"] em').textContent }; }""")
    ok(f"{T} 已選指標打勾＋換色（和未選不同色）、面向顯示已選數量", st["chosen"] and st["ck"] == "✓" and st["bg"] != st["bg2"] and "2" in st["badge"], st)
    # 12-07 第四輪（Andy 圖2「再次點擊可以取消」）：舊口徑「再點→跳到該條編輯」已取代 → 再點＝移除該條、勾勾消失；再點一次加回
    pg.click("#xpInds .xp-ind[data-ind='ma_pos'] .xp-ck"); pg.wait_for_timeout(400)
    ed = pg.evaluate("() => ({ n: document.querySelectorAll('#cbChips .cb-card[data-i]').length, chosen: document.querySelector('#xpInds .xp-ind[data-ind=\"ma_pos\"]').classList.contains('chosen') })")
    ok(f"{T} 同一指標再點＝取消：條件 3→{ed['n']} 條、MA 勾勾消失", ed["n"] == 2 and not ed["chosen"], ed)
    pg.click("#xpInds .xp-ind[data-ind='ma_pos'] .xp-ck"); pg.wait_for_timeout(500)
    ok(f"{T} 再點一次＝加回（條件 {cnt()} 條）", cnt() == 3, cnt())

    # ---- 圖5 條件清單兩層
    g = pg.evaluate("""() => [...document.querySelectorAll('#cbGrps .cb-grp')].map(e => ({ f: e.dataset.face, h: e.querySelector('.cb-gh').textContent.trim(), ab: [...e.querySelectorAll('.cb-ab')].map(x => x.textContent) }))""")
    d = {x["f"]: x for x in g}
    ok(f"{T} 條件清單依 基本｜技術｜籌碼｜消息 分組，面向標題底下列簡稱（技術面：MA、KD；基本面：ROE）",
       [x["f"] for x in g] == ["fund", "tech", "chip", "news"] and sorted(d["tech"]["ab"]) == ["KD", "MA"] and d["fund"]["ab"] == ["ROE"], g)
    pg.click("#cbChips .cb-card[data-i='1'] .cb-x"); pg.wait_for_timeout(400)
    ok(f"{T} 按字卡 ✕ 刪除→條件剩 2 條", cnt() == 2, cnt())
    for f_, i_ in (("tech", "ma_pos"), ("tech", "kd_cross"), ("fund", "roe")):   # 把剛刪掉的那條加回（點已勾的會變取消，所以只點沒勾的）
        pg.click(f".xp-fb[data-face='{f_}']"); pg.wait_for_timeout(150)
        if not pg.evaluate(f"() => document.querySelector('#xpInds .xp-ind[data-ind=\"{i_}\"]').classList.contains('chosen')"):
            pg.click(f"#xpInds .xp-ind[data-ind='{i_}'] .xp-ck"); pg.wait_for_timeout(600)

    # ---- 圖4／圖6／圖7 版面
    L = pg.evaluate("""() => { const r = (s) => { const e = document.querySelector(s); return e ? e.getBoundingClientRect() : null; };
      const ch = r('#cbChips'), tb = r('.xp-tb'), res = r('#cbRes'), bt = r('#xpBt'), b1l = r('.xp-b1l'), b1r = r('.xp-b1r'), b2 = r('#xpBtR');
      return { tbAbove: tb.bottom <= ch.top + 1, resRight: res.left >= b1l.right - 2, sameTop: Math.abs(b1l.top - b1r.top) < 3, btInLeft: bt.left >= b1l.left - 1 && bt.right <= b1l.right + 1, b2Below: b2.top >= Math.max(b1l.bottom, b1r.bottom) - 2 }; }""")
    ok(f"{T} 工具列（帶入／全部清除／通知我）在條件清單上方（12-07 Andy 圖4）", L["tbAbove"], L)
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
        trades, byCode: { '2330': { idx: trades.map((_, i) => i) } }, cfg: {}, series: { dates, equity: dates.map((_, i) => 100 + i), bench_equity: null, drawdown: dates.map(() => 0) } }); }""")
    pg.wait_for_timeout(700)
    # 12-07 第四輪（Andy 圖9 五格＋02:17「超出範圍就用拉 Bar」）：舊「逐筆交易在淨值圖正下方、績效卡在右」已取代
    #   → 中下「股票每筆狀況」在中上 K 線正下方、左下回測資訊在左上績效正下方、個股清單在右；每筆狀況框內捲、表頭 sticky
    G = pg.evaluate("""() => { const r = (s) => { const e = document.querySelector(s); return e ? e.getBoundingClientRect() : null; }; const perf = r('.xb-perf'), kc = r('.xb-kc'), li = r('.xb-list'), inf = r('.xb-info'), ea = r('.xb-each');
      const tw = document.querySelector('.xb-each .xb-scr'), cs = getComputedStyle(tw);
      return { below: ea.top >= kc.bottom - 2, sameLeft: Math.abs(ea.left - kc.left) < 4, infoBelow: inf.top >= perf.bottom - 2, listRight: li.left >= kc.right - 2 && li.left >= ea.right - 2, ov: cs.overflowY, scrollable: tw.scrollHeight > tw.clientHeight + 4, h: Math.round(tw.getBoundingClientRect().height),
        sticky: getComputedStyle(tw.querySelector('thead th')).position }; }""")
    ok(f"{T} 區塊二（圖9 五格）：每筆狀況在 K 線正下方、回測資訊在績效正下方、個股清單在右；每筆狀況框（高 {G['h']}）可框內捲、表頭 sticky",
       G["below"] and G["sameLeft"] and G["infoBelow"] and G["listRight"] and G["ov"] in ("auto", "scroll") and G["scrollable"] and G["sticky"] == "sticky", G)
    sh(pg, "我的策略1440")
    tr = pg.evaluate("() => { const t = document.querySelector('.xb-each .xb-scr'); t.scrollTop = 200; return t.scrollTop; }")
    ok(f"{T} 每筆狀況框真的能捲動（scrollTop {tr}）、整頁沒有橫向捲軸", tr > 0 and pg.evaluate("() => document.documentElement.scrollWidth <= window.innerWidth + 2"), tr)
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
            pg.click("#xpNew"); wait_until(pg, "() => /^#explore\\/my\\//.test(location.hash) && !!document.querySelector('#slCombo #cbPop')", 40000); pg.wait_for_timeout(500)
            for face, ind in (("tech", "ma_pos"), ("fund", "roe")):
                pg.tap(f".xp-fb[data-face='{face}']"); pg.wait_for_timeout(150)
                pg.tap(f"#xpInds .xp-ind[data-ind='{ind}'] .xp-ck"); pg.wait_for_timeout(300)
                (pg.is_visible("#cbDraftAdd") and pg.tap("#cbDraftAdd")); pg.wait_for_timeout(700)
            sh(pg, "我的策略390")
        pg.close(); c.close()
    ok(f"{T}：全程沒有網頁錯誤", not errs, errs[:5])


register("策略選股v2第三輪", lambda pg, b, base, code: t_strat_v2_r3(b, base, code))


def t_strat_v2_r3_verify(b, base, code):
    """第三輪補驗：用「真實」TwBt.check 與真實回測引擎（不模擬）。
    ① 加入兩條真不支援（融資餘額變化 mb、本益比歷史位置 pepct）與兩條支援（ROE roe、MA ma_pos）→「⚠ 不可回測」只在真不支援者，字卡不反灰；
    ② 真的按回測、點逐筆交易某一檔 → K 線出現、標記落在 K 棒上、console 沒報錯；③ 刪掉不支援的字卡後標籤消失、指標卡換色復原。"""
    T = "策略選股v2第三輪真驗"
    errs: list = []
    import os as _o
    shot = _o.environ.get("R3_SHOT_DIR", "")
    c = _p12_ctx(b, plan="plus", feats=PLUS6B)
    pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: errs.append("console:" + m.text) if m.type == "error" else None)
    pg.goto(base + "#explore", wait_until="domcontentloaded")
    wait_until(pg, "() => window.TwPerm && TwPerm.state().src === 'server' && !!window.TwXTabs && !!window.TwCombo && document.querySelectorAll('.xp-blk .sl-card').length > 0", 40000)
    pg.click("#xpNew")
    wait_until(pg, "() => /^#explore\\/my\\//.test(location.hash) && !!document.querySelector('#slCombo #cbPop')", 40000)
    wait_until(pg, "() => !!window.TwBt && !!document.querySelector('.xp-ind')", 20000)
    # 指標清單：真引擎問出來的不可回測
    def tags(face):
        pg.click(f".xp-fb[data-face='{face}']"); pg.wait_for_timeout(250)
        return pg.evaluate("() => Object.fromEntries([...document.querySelectorAll('#xpInds .xp-ind')].map(e => [e.dataset.ind, !!e.querySelector('.xb-tag')]))")
    wait_until(pg, "() => !!document.querySelector('.xp-fb[data-face=\"chip\"]')", 5000)
    pg.wait_for_timeout(1200)
    tc, tf, tt = tags("chip"), tags("fund"), tags("tech")
    ok(f"{T} 指標清單（真引擎）：融資餘額變化 mb、本益比歷史位置 pepct 標「不可回測」；融資 5 日變化 mg5、ROE、MA 沒有", tc.get("mb") is True and tc.get("mg5") is False and tf.get("pepct") is True and tf.get("roe") is False and not any(tt.values()), [tc.get("mb"), tc.get("mg5"), tf.get("pepct"), tf.get("roe"), tt])
    def add(face, ind):
        pg.click(f".xp-fb[data-face='{face}']"); pg.wait_for_timeout(150)
        pg.click(f"#xpInds .xp-ind[data-ind='{ind}'] .xp-ck"); pg.wait_for_timeout(300)
        (pg.is_visible("#cbDraftAdd") and pg.click("#cbDraftAdd")); pg.wait_for_timeout(600)
    for f_, i_ in (("tech", "ma_pos"), ("chip", "mb"), ("fund", "roe"), ("fund", "pepct")):
        add(f_, i_)
    pg.wait_for_timeout(1200)
    cards = lambda: pg.evaluate("""() => [...document.querySelectorAll('#cbChips .cb-card[data-i]')].map(e => { const cs = getComputedStyle(e);
      return { ab: (e.querySelector('.cb-ab') || {}).textContent, tag: !!e.querySelector('.xb-tag'), op: cs.opacity, fl: cs.filter }; })""")
    cs = cards()
    bad = {x["ab"]: x["tag"] for x in cs}
    ok(f"{T} 四張字卡（真引擎）：只有融資餘額變化、本益比歷史位置有「⚠ 不可回測」，MA、ROE 沒有；全部不反灰", len(cs) == 4 and [k for k, v in bad.items() if v].__len__() == 2 and all(x["op"] == "1" and x["fl"] in ("none", "") for x in cs), cs)
    same = {}
    for f_, i_ in (("chip", "mb"), ("fund", "pepct"), ("fund", "roe")):
        pg.click(f".xp-fb[data-face='{f_}']"); pg.wait_for_timeout(250)
        same[i_] = pg.evaluate("(id) => { const e = document.querySelector('.xp-ind[data-ind=\"' + id + '\"]'); return [!!e.querySelector('.xb-tag'), e.classList.contains('chosen'), e.querySelector('.xp-ck').textContent]; }", i_)
    ok(f"{T} 字卡與指標清單一致：mb、pepct 的指標卡有標籤且已打勾換色；roe 打勾但沒標籤", same["mb"] == [True, True, "✓"] and same["pepct"] == [True, True, "✓"] and same["roe"] == [False, True, "✓"], same)
    if shot:
        # 視窗截圖（非 full_page：側欄是 sticky/fixed、高 100vh，整頁截圖只會把它畫在第一屏，造成「底色截斷」假象）
        pg.set_viewport_size({"width": 1440, "height": 1250}); pg.wait_for_timeout(500)
        pg.evaluate("() => window.scrollTo(0, 0)")
        pg.evaluate("() => { const l = document.querySelector('#xpInds'), e = l && l.querySelector('[data-ind=\"dcy\"]'); if (l && e) l.scrollTop = e.offsetTop - 2 * e.offsetHeight; }"); pg.wait_for_timeout(300)   # 清單捲到「股利逐年（掛標）→ ROE（沒掛標）」交界，兩種都入鏡
        pg.screenshot(path=f"{shot}/r3v_不可回測真引擎.png")
    pg.set_viewport_size({"width": 1440, "height": 900}); pg.wait_for_timeout(400)
    pg.evaluate("() => window.scrollTo(0, document.documentElement.scrollHeight)"); pg.wait_for_timeout(400)
    sd = pg.evaluate("""() => { const cs = getComputedStyle(document.querySelector('.topbar'), '::before');
      return { pos: cs.position, top: cs.top, bottom: cs.bottom, bg: cs.backgroundColor, scrolled: Math.round(window.scrollY), ih: window.innerHeight }; }""")
    import io
    from PIL import Image
    im = Image.open(io.BytesIO(pg.screenshot())).convert("RGB"); w, h = im.size
    px_nav, px_main = im.getpixel((8, h - 10)), im.getpixel((600, h - 10))
    ok(f"{T} 1440×900 捲到頁底：左側導覽列底色仍蓋到視窗最下緣（fixed 底板；全頁截圖才會假性截斷）",
       sd["pos"] == "fixed" and sd["top"] == "0px" and sd["bottom"] == "0px" and sd["scrolled"] > 200 and px_nav != px_main, [sd, px_nav, px_main])
    pg.set_viewport_size({"width": 1440, "height": 1250}); pg.wait_for_timeout(300); pg.evaluate("() => window.scrollTo(0, 0)")
    # 刪掉 mb 那張：標籤與指標卡的已選色復原
    idx = pg.evaluate("() => { const e = [...document.querySelectorAll('#cbChips .cb-card[data-i]')].find(e => e.querySelector('.xb-tag') && /融資/.test(e.textContent)); return e ? +e.dataset.i : -1; }")
    pg.click(f"#cbChips .cb-card[data-i='{idx}'] .cb-x"); pg.wait_for_timeout(1000)
    pg.click(".xp-fb[data-face='chip']"); pg.wait_for_timeout(300)
    r = pg.evaluate("""() => { const e = document.querySelector('.xp-ind[data-ind="mb"]'), o = document.querySelector('.xp-ind[data-ind="sb"]'); return { chosen: e.classList.contains('chosen'), ck: e.querySelector('.xp-ck').textContent, bg: getComputedStyle(e).backgroundColor, bg2: getComputedStyle(o).backgroundColor, tag: !!e.querySelector('.xb-tag'), n: document.querySelectorAll('#cbChips .cb-card[data-i]').length, tags: document.querySelectorAll('#cbChips .xb-tag').length }; }""")
    ok(f"{T} 刪除融資字卡後：指標卡取消打勾、換色復原（與未選的同色）、仍保有不可回測標籤；字卡剩 3 條、標籤剩 1 個", (not r["chosen"]) and r["ck"] == "" and r["bg"] == r["bg2"] and r["tag"] and r["n"] == 3 and r["tags"] == 1, r)
    # ② 真回測：只留可回測的（刪 pepct）→ 跑 → 點逐筆某檔
    idx = pg.evaluate("() => { const e = [...document.querySelectorAll('#cbChips .cb-card[data-i]')].find(e => e.querySelector('.xb-tag')); return e ? +e.dataset.i : -1; }")
    pg.click(f"#cbChips .cb-card[data-i='{idx}'] .cb-x"); pg.wait_for_timeout(800)
    _bt_wait_ready(pg, 40000)
    d0 = _bt_run(pg, 180000)
    ok(f"{T} 真回測跑完有逐筆交易（{d0['rows']} 列）、績效卡 {d0['cards']} 張、無錯誤文字", d0["rows"] > 0 and d0["cards"] >= 4 and not d0["err"], d0)
    errs0 = len(errs)
    pk = pg.evaluate("() => { const b = document.querySelector('#xbTbl tbody tr .xb-pick'); return b ? b.dataset.pick : ''; }")
    pg.evaluate("(c) => { const b = [...document.querySelectorAll('#xbTbl tbody tr .xb-pick')].find(x => x.dataset.pick === c); if (b) b.scrollIntoView({block: 'center'}); }", pk)
    pg.click(f'#xbTbl tbody tr .xb-pick[data-pick="{pk}"]')
    wait_until(pg, "() => { const s = document.querySelector('#xbDSt'); return !!s && /根日 K|沒有這檔/.test(s.innerText); }", 60000); pg.wait_for_timeout(600)
    # 12-07 第四輪（Andy 圖9）：K 線在中上格（績效右邊、個股清單左邊），中下是該檔每筆狀況
    G = pg.evaluate("""() => { const r = (s) => { const e = document.querySelector(s); return e ? e.getBoundingClientRect() : null; }; const det = r('#xbDet'), k = r('#xbK'), perf = r('.xb-perf'), li = r('.xb-list'), ea = r('#xbEachBox');
      return { mid: det && perf && li && det.left >= perf.right - 2 && det.right <= li.left + 2, eachBelow: det && ea && ea.top >= det.bottom - 2, code: (document.querySelector('#xbDet') || { dataset: {} }).dataset.code, kh: k && Math.round(k.height), kw: k && Math.round(k.width), sw: document.documentElement.scrollWidth, iw: window.innerWidth }; }""")
    ok(f"{T} 點個股清單某檔：K 線在中上格（績效右、清單左）、該檔每筆狀況在正下方、無橫向捲軸", G["mid"] and G["eachBelow"] and G["code"] == pk and G["kh"] >= 200 and G["sw"] <= G["iw"] + 2, G)
    if shot:
        pg.evaluate("() => document.querySelector('#xbDet').scrollIntoView({block:'start'})"); pg.wait_for_timeout(300)
        pg.screenshot(path=f"{shot}/r3v_K線展開1440.png")
    _bt_detail(pg, T)
    ok(f"{T} 點某檔展開 K 線過程 console／網頁錯誤 0 筆", not errs, errs[:5])
    # ④ 「從策略卡帶入」不可繞過擋重複：逐一帶入每個策略卡，清單裡（面向＋指標）不得重複
    pg.evaluate("() => { const e = document.querySelector('#xbDetX'); if (e) e.click(); }")
    n_opt = pg.evaluate("() => document.querySelectorAll('#cbFrom option').length - 1")
    dup = None
    for k in range(1, min(n_opt, 12) + 1):
        pg.evaluate("(k) => { const e = document.querySelector('#cbFrom'); if (e.disabled) return; e.selectedIndex = k; e.dispatchEvent(new Event('change', { bubbles: true })); }", k)
        pg.wait_for_timeout(250)
        keys = pg.evaluate("() => [...document.querySelectorAll('#cbChips .cb-card[data-i]')].map(e => e.closest('.cb-grp').dataset.face + ':' + e.dataset.ind)")
        if len(keys) != len(set(keys)):
            dup = keys; break
    ok(f"{T} 逐一帶入策略卡（{n_opt} 個選項、最多試 12）後，條件清單沒有重複指標", dup is None and pg.evaluate("() => document.querySelectorAll('#cbChips .cb-card[data-i]').length") >= 2, dup)
    pg.close(); c.close()


register("策略選股v2第三輪真驗", lambda pg, b, base, code: t_strat_v2_r3_verify(b, base, code))


def t_strat_v2_r3_mobile(b, base, code):
    """第三輪補驗（手機 390，真引擎真回測）：區塊一、二單欄逐層、無橫向捲軸、無重疊、逐筆交易框內捲、字 ≥ 11px、整頁 ≤ 3 屏的主要區段。"""
    T = "策略選股v2第三輪手機真驗"
    errs: list = []
    import os as _o
    shot = _o.environ.get("R3_SHOT_DIR", "")
    sh = lambda p_, n, full=False: p_.screenshot(path=f"{shot}/r3v_{n}.png", full_page=full) if shot else None
    c = _p12_ctx(b, plan="plus", feats=PLUS6B, width=390, touch=True)
    if c is None:
        ok(f"{T}（本機無手機情境，略）", True); return
    pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: errs.append("console:" + m.text) if m.type == "error" else None)
    pg.goto(base + "#explore", wait_until="domcontentloaded")
    wait_until(pg, "() => document.querySelectorAll('.xp-blk .sl-card').length > 0", 40000); pg.wait_for_timeout(500)
    VH = pg.evaluate("() => window.innerHeight")
    M = pg.evaluate("""() => { const t = [...document.querySelectorAll('.xp-ht-b')], r = t.map(e => e.getBoundingClientRect()); const bl = [...document.querySelectorAll('.xp-blk')].filter(e => !e.hidden)[0];
      return { sw: document.documentElement.scrollWidth, iw: innerWidth, tabs: t.length, tabW: r.map(x => Math.round(x.width)), firstCardTop: Math.round(document.querySelector('.xp-blk:not([hidden]) .sl-card').getBoundingClientRect().top), pageH: document.documentElement.scrollHeight }; }""")
    ok(f"{T} 主頁：四個分頁、首張策略卡在首屏內（top {M['firstCardTop']} < {VH}）、無橫向捲軸", M["tabs"] == 4 and M["firstCardTop"] < VH and M["sw"] <= M["iw"] + 2, M)
    # 每個分頁都點一遍，只顯示該面向、能滑到底
    for f_ in ("fund", "tech", "chip", "news"):
        pg.tap(f".xp-ht-b[data-hface='{f_}']"); pg.wait_for_timeout(200)
        v = pg.evaluate("() => { const e = [...document.querySelectorAll('.xp-blk')].filter(x => !x.hidden); const bs = e[0].querySelector('.xp-bs'); return { n: e.length, cat: e[0].dataset.cat, cards: bs.querySelectorAll('.sl-card').length, sw: document.documentElement.scrollWidth, cols: getComputedStyle(bs).gridTemplateColumns.split(' ').length }; }")
        ok(f"{T} 主頁分頁「{f_}」：只顯示該面向、有策略卡、單欄、無橫向捲軸", v["n"] == 1 and v["cat"] == f_ and v["cards"] > 0 and v["cols"] == 1 and v["sw"] <= 392, v)
    sh(pg, "主頁390")
    pg.tap("#xpNew")
    wait_until(pg, "() => /^#explore\\/my\\//.test(location.hash) && !!document.querySelector('#slCombo #cbPop')", 40000)
    wait_until(pg, "() => !!window.TwBt && !!document.querySelector('.xp-ind')", 20000); pg.wait_for_timeout(1200)
    sh(pg, "我的策略首屏390")
    def add(face, ind):
        pg.tap(f".xp-fb[data-face='{face}']"); pg.wait_for_timeout(150)
        pg.tap(f"#xpInds .xp-ind[data-ind='{ind}'] .xp-ck"); pg.wait_for_timeout(300)
        (pg.is_visible("#cbDraftAdd") and pg.tap("#cbDraftAdd")); pg.wait_for_timeout(600)
    for f_, i_ in (("tech", "ma_pos"), ("fund", "roe"), ("chip", "mb")):
        add(f_, i_)
    pg.wait_for_timeout(1200)
    A = pg.evaluate("""() => { const r = (s) => { const e = document.querySelector(s); return e ? e.getBoundingClientRect() : null; };
      const b1l = r('.xp-b1l'), b1r = r('.xp-b1r'), b2 = r('#xpBtR'), tb = r('.xp-tb'), ch = r('#cbChips'), grps = [...document.querySelectorAll('#cbGrps .cb-grp')].map(e => Math.round(e.getBoundingClientRect().width));
      return { stack1: b1r.top >= b1l.bottom - 2, stack2: !b2 || b2.top >= b1r.bottom - 2, tbAbove: tb.bottom <= ch.top + 1, inW: [b1l, b1r].every(x => x.left >= -1 && x.right <= innerWidth + 1), grps, sw: document.documentElement.scrollWidth, tag: document.querySelectorAll('#cbChips .xb-tag').length,
        tagInside: [...document.querySelectorAll('#cbChips .cb-card')].every(c => { const cr = c.getBoundingClientRect(); return [...c.querySelectorAll('.xb-tag')].every(t => { const x = t.getBoundingClientRect(); return x.left >= cr.left - 1 && x.right <= cr.right + 1; }); }) }; }""")
    ok(f"{T} 區塊一：符合公司在回測參數＋條件清單之下（單欄逐層）、工具列在清單上方（圖4）、字卡內標籤不溢出、無橫向捲軸", A["stack1"] and A["tbAbove"] and A["inW"] and A["tagInside"] and A["tag"] == 1 and A["sw"] <= 392, A)
    pg.evaluate("() => document.querySelector('.xp-b1l').scrollIntoView({block:'start'})"); pg.wait_for_timeout(200); sh(pg, "區塊一左390")
    pg.evaluate("() => document.querySelector('.xp-b1r').scrollIntoView({block:'start'})"); pg.wait_for_timeout(200); sh(pg, "區塊一右390")
    # 符合公司框內捲
    R = pg.evaluate("() => { const w = document.querySelector('.xp-b1r .cb-tw'); if (!w) return null; w.scrollTop = 120; return { sc: w.scrollTop, can: w.scrollHeight > w.clientHeight + 4, h: Math.round(w.getBoundingClientRect().height) }; }")
    print("符合公司框", R, flush=True)
    # 移除不可回測的字卡後真回測
    idx = pg.evaluate("() => { const e = [...document.querySelectorAll('#cbChips .cb-card[data-i]')].find(e => e.querySelector('.xb-tag')); return e ? +e.dataset.i : -1; }")
    pg.tap(f"#cbChips .cb-card[data-i='{idx}'] .cb-x"); pg.wait_for_timeout(800)
    d0 = pg.evaluate("() => ({ bodyHidden: document.querySelector('#xbBody').hidden, rHidden: document.querySelector('#xpBtR').hidden, exp: document.querySelector('#xbTog').getAttribute('aria-expanded'), sw: document.documentElement.scrollWidth })")
    ok(f"{T} 回測區塊手機預設收起（左側回測參數與右側績效都收起），收起時無橫向捲軸", d0["bodyHidden"] and d0["rHidden"] and d0["exp"] == "false" and d0["sw"] <= 392, d0)
    pg.evaluate("() => document.querySelector('#xbTog').scrollIntoView({block:'center'})"); pg.tap("#xbTog"); pg.wait_for_timeout(500)
    d1 = pg.evaluate("() => ({ bodyHidden: document.querySelector('#xbBody').hidden, rHidden: document.querySelector('#xpBtR').hidden })")
    ok(f"{T} 點「回測」標頭→展開回測參數與績效區", not d1["bodyHidden"] and not d1["rHidden"], d1)
    _bt_wait_ready(pg, 40000)
    pg.evaluate("() => document.querySelector('#xbRun').scrollIntoView({block:'center'})")
    n0 = pg.evaluate("() => +(document.querySelector('#xbRes') || {dataset: {}}).dataset.n || 0")
    pg.tap("#xbRun")
    wait_until(pg, f"() => {{ const r = document.querySelector('#xbRes'); return !!r && +r.dataset.n > {n0} && !document.querySelector('#xbProg'); }}", 180000); pg.wait_for_timeout(800)
    # 12-07 第四輪（Andy 圖9 五格；手機 ≤640 改單欄逐層：績效→K 線→個股清單→回測資訊→每筆狀況）
    B = pg.evaluate("""() => { const cells = ['.xb-perf', '.xb-kc', '.xb-list', '.xb-info', '.xb-each'].map(s => document.querySelector(s).getBoundingClientRect()), eq = document.querySelector('#xbEq').getBoundingClientRect();
      const tw = document.querySelector('#xbTbl').closest('.xb-tw'), twr = tw.getBoundingClientRect(), cs = getComputedStyle(tw);
      return { rows: document.querySelectorAll('#xbTbl tbody tr').length, eqW: Math.round(eq.width), stack: cells.every((c, i) => !i || c.top >= cells[i - 1].bottom - 2), twH: Math.round(twr.height), maxh: cs.maxHeight, ov: cs.overflowY,
        inW: cells.every(c => c.left >= -1 && c.right <= innerWidth + 1), sw: document.documentElement.scrollWidth }; }""")
    ok(f"{T} 區塊二：五格單欄逐層（績效→K 線→個股清單→回測資訊→每筆狀況）、個股清單框（高 {B['twH']}px、max-height {B['maxh']}）框內捲、不超出螢幕", B["rows"] > 0 and B["stack"] and B["inW"] and B["eqW"] <= 392 and B["sw"] <= 392 and B["ov"] in ("auto", "scroll"), B)
    S1 = pg.evaluate("() => { const t = document.querySelector('#xbTbl').closest('.xb-tw'); const y0 = window.scrollY; t.scrollTop = 150; return { top: t.scrollTop, y: window.scrollY === y0, sticky: getComputedStyle(t.querySelector('thead th')).position }; }")
    ok(f"{T} 個股清單框內能捲（scrollTop {S1['top']}）、表頭 sticky、整頁沒被帶動", S1["top"] > 0 and S1["sticky"] == "sticky", S1)
    pg.evaluate("() => document.querySelector('#xpBtR').scrollIntoView({block:'start'})"); pg.wait_for_timeout(300); sh(pg, "區塊二390")
    # 點逐筆某檔展開 K 線
    pk = pg.evaluate("() => { const b = document.querySelector('#xbTbl tbody tr .xb-pick'); return b ? b.dataset.pick : ''; }")
    pg.evaluate("(c) => { const b = [...document.querySelectorAll('#xbTbl tbody tr .xb-pick')].find(x => x.dataset.pick === c); b.scrollIntoView({block: 'center'}); }", pk)
    pg.tap(f'#xbTbl tbody tr .xb-pick[data-pick="{pk}"]')
    wait_until(pg, "() => { const s = document.querySelector('#xbDSt'); return !!s && /根日 K|沒有這檔/.test(s.innerText); }", 60000); pg.wait_for_timeout(800)
    K = pg.evaluate("""() => { const k = document.querySelector('#xbK').getBoundingClientRect(), d = document.querySelector('#xbDet').getBoundingClientRect(); return { kw: Math.round(k.width), kh: Math.round(k.height), inW: d.left >= -1 && d.right <= innerWidth + 1, sw: document.documentElement.scrollWidth, cv: document.querySelectorAll('#xbK canvas').length }; }""")
    ok(f"{T} 手機點個股清單某檔：K 線出現（{K['kw']}×{K['kh']}、canvas {K['cv']}）、不超出螢幕、無橫向捲軸", K["cv"] >= 1 and K["inW"] and K["sw"] <= 392 and K["kh"] >= 150, K)
    sh(pg, "K線展開390")
    # 字 ≥ 11px、元素重疊（葉節點文字的外框兩兩不相交）
    sm = pg.evaluate("""() => { const out = []; document.querySelectorAll('#v-explore *').forEach(e => { if (!e.getClientRects().length || e.children.length) return; const t = (e.textContent || '').trim(); if (!t) return; const fs = parseFloat(getComputedStyle(e).fontSize); if (fs < 11) out.push(t.slice(0, 14) + ':' + fs); }); return out.slice(0, 8); }""")
    ok(f"{T} 區塊一、二內可見文字都 ≥ 11px", not sm, sm)
    ov = pg.evaluate("""() => { const sel = '.xb-sgs .xb-sg, #cbGrps .cb-grp, .xp-b1l, .xp-b1r, .xb-cell, .xp-tb > *'; const els = [...document.querySelectorAll(sel)].filter(e => e.getClientRects().length); const bad = [];
      for (let i = 0; i < els.length; i++) for (let j = i + 1; j < els.length; j++) { const a = els[i], b = els[j]; if (a.contains(b) || b.contains(a)) continue; const x = a.getBoundingClientRect(), y = b.getBoundingClientRect(); const w = Math.min(x.right, y.right) - Math.max(x.left, y.left), h = Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top); if (w > 3 && h > 3) bad.push((a.className + '|' + b.className).slice(0, 60)); } return bad.slice(0, 6); }""")
    ok(f"{T} 區塊一、二主要方塊互不重疊", not ov, ov)
    ok(f"{T}：手機全程沒有網頁錯誤", not errs, errs[:5])
    pg.close(); c.close()


register("策略選股v2第三輪手機真驗", lambda pg, b, base, code: t_strat_v2_r3_mobile(b, base, code))


def t_strat_v2_r3_consistent(b, base, code):
    """不可回測口徑「三處一致」：四個面向每一個指標逐一勾選加入，比對
    ① 指標清單的「⚠ 不可回測」標籤 ② 加入後字卡的標籤 ③ 回測框「不能回測的條件」清單，三者必須同進同出。
    （ROE逐年 roey 是「逐年序列」型、ROE roe 是「單一欄位」型，是兩個不同指標，前者引擎不支援、後者支援；各自一致即可。）"""
    T = "策略選股v2第三輪三處一致"
    errs: list = []
    c = _p12_ctx(b, plan="plus", feats=PLUS6B)
    pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(base + "#explore", wait_until="domcontentloaded")
    wait_until(pg, "() => window.TwPerm && TwPerm.state().src === 'server' && !!window.TwXTabs && !!window.TwCombo && document.querySelectorAll('.xp-blk .sl-card').length > 0", 40000)
    pg.click("#xpNew")
    wait_until(pg, "() => /^#explore\\/my\\//.test(location.hash) && !!document.querySelector('#slCombo #cbPop')", 40000)
    wait_until(pg, "() => !!window.TwBt && !!document.querySelector('.xp-ind')", 20000)
    pg.wait_for_timeout(1500)
    rows, bad = [], []
    for face in ("fund", "tech", "chip", "news"):
        pg.click(f".xp-fb[data-face='{face}']"); pg.wait_for_timeout(250)
        inds = pg.evaluate("() => [...document.querySelectorAll('#xpInds .xp-ind')].map(e => [e.dataset.ind, e.textContent, !!e.querySelector('.xb-tag')])")
        for ind, txt, lt in inds:
            pg.click(f".xp-fb[data-face='{face}']"); pg.wait_for_timeout(120)
            pg.click(f"#xpInds .xp-ind[data-ind='{ind}'] .xp-ck"); pg.wait_for_timeout(200)
            (pg.is_visible("#cbDraftAdd") and pg.click("#cbDraftAdd"))
            try:
                wait_until(pg, "() => document.querySelectorAll('#cbChips .cb-card[data-i]').length === 1 && !!window.TwXBt", 8000)
                pg.wait_for_timeout(700)
                wait_until(pg, "() => !document.querySelector('#xbRun') || document.querySelector('#xbWhy').textContent.indexOf('正在檢查') < 0", 8000)
            except Exception:
                pass
            r = pg.evaluate("""() => { const cd = document.querySelector('#cbChips .cb-card[data-i]'); const li = [...document.querySelectorAll('#xbBlk li')];
              return { card: !!(cd && cd.querySelector('.xb-tag')), blk: li.length, n: document.querySelectorAll('#cbChips .cb-card[data-i]').length }; }""")
            rows.append([face, ind, lt, r["card"], r["blk"] > 0])
            if not (lt == r["card"] == (r["blk"] > 0)) or r["n"] != 1:
                bad.append([face, ind, txt, lt, r])
            pg.evaluate("() => { const x = document.querySelector('#cbChips .cb-card[data-i] .cb-x'); if (x) x.click(); }"); pg.wait_for_timeout(250)
    nbad = sum(1 for r in rows if r[2])
    ok(f"{T} 四面向共 {len(rows)} 個指標逐一加入：清單標籤＝字卡標籤＝回測框列出（不可回測 {nbad} 個），不一致 {len(bad)} 個", len(rows) >= 40 and not bad, bad[:6])
    ok(f"{T} 逐一加入過程網頁錯誤 0 筆", not errs, errs[:3])
    if os.environ.get("R3_ROWS"):
        open(os.environ["R3_ROWS"], "w", encoding="utf-8").write(json.dumps(rows, ensure_ascii=False))
    pg.close(); c.close()


register("策略選股v2第三輪三處一致", lambda pg, b, base, code: t_strat_v2_r3_consistent(b, base, code))
