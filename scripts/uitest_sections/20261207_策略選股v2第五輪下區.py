# 驗收段落「策略選股v2第五輪下區」（由 _uitest.py exec 載入：ok()、wait_until()、_p12_ctx()、register() 直接可用）
# Andy 12-07 第五輪 圖3：回測下區改上下兩列四區（左上績效圖＋拉 Bar＋比較標的｜右上績效參數分頁｜左下個股 K 線｜右下個股分頁），
# 區與區之間用線條分隔、不用方框；十字線在績效圖與 K 線之間雙向同步。真引擎、真資料（site/data/bt），不模擬。設 R5_SHOT_DIR 才存截圖。
PLUS5B = {"explore.my.n": 5, "explore.combo.custom": 12, "explore.bt.span": 3, "explore.bt.csv": True}


def _xb_all(pg):
    """右下個股分頁切到「全部」（個股清單 #xbTbl 只在這一頁；預設是報酬最高那檔的個股分頁）。其他舊段落要點清單前先呼叫它。"""
    if pg.evaluate("() => !document.querySelector('#xbTbl') && !!document.querySelector('#xbRTabs [data-rt=\"all\"]')"):
        _cl(pg, "#xbRTabs [data-rt='all']"); pg.wait_for_timeout(250)


def _cl(pg, sel):
    """先捲到畫面中央再點（手機上方有固定頂列，Playwright 預設捲法會被頂列擋住點不到）"""
    pg.evaluate("(s) => { const e = document.querySelector(s); if (e) e.scrollIntoView({ block: 'center' }); }", sel); pg.wait_for_timeout(150)
    try:
        pg.click(sel, timeout=8000)
    except Exception as e:   # 失敗時把「那個位置到底是誰」印出來，方便查是被誰擋
        d = pg.evaluate("""(s) => { const e = document.querySelector(s); if (!e) return 'no element'; const r = e.getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2), p = e.parentElement;
          return { r: [r.left, r.top, r.width, r.height].map(Math.round), hit: t ? (t.tagName + '.' + t.className + '#' + t.id) : null, vis: getComputedStyle(e).visibility, op: getComputedStyle(e).opacity, par: p && [p.className, p.scrollLeft, p.scrollWidth, p.clientWidth], iw: innerWidth, sy: scrollY }; }""", sel)
        raise RuntimeError(f"點不到 {sel}：{d}") from e


def _r5b(b, base, code, w=1440, h=900, mobile=False):
    T = "策略選股v2第五輪下區" + ("手機" if mobile else "")
    errs: list = []
    import os as _o
    shot = _o.environ.get("R5_SHOT_DIR", "")
    sh = lambda p_, n, full=False: p_.screenshot(path=f"{shot}/下區_{n}{w}.png", full_page=full) if shot else None
    c = _p12_ctx(b, plan="plus", feats=PLUS5B)
    pg = c.new_page(); pg.set_viewport_size({"width": w, "height": h})
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(base + "#explore", wait_until="domcontentloaded")
    wait_until(pg, "() => window.TwPerm && TwPerm.state().src === 'server' && !!window.TwXTabs && !!window.TwCombo && document.querySelectorAll('.xp-blk .sl-card').length > 0", 40000)
    pg.wait_for_timeout(400)
    pg.click("#xpNew")
    wait_until(pg, "() => /^#explore\\/my\\//.test(location.hash) && !!document.querySelector('#slCombo #cbPop') && !!window.TwBt", 40000); pg.wait_for_timeout(600)
    pg.click(".xp-fb[data-face='tech']"); pg.wait_for_timeout(200)
    for ind in ["ma_pos", "rsi"]:
        pg.click(f"#xpInds .xp-ind[data-ind='{ind}'] .xp-ck"); pg.wait_for_timeout(350)   # 第五輪 B：只有點小框才勾選
    if pg.evaluate("() => { const b = document.querySelector('#xbBody'); return !!b && b.hidden; }"):
        pg.click("#xbTog"); pg.wait_for_timeout(300)
    wait_until(pg, "() => { const b = document.querySelector('#xbRun'); return b && !b.hasAttribute('aria-disabled'); }", 30000)
    pg.evaluate("() => document.querySelector('#xbRun').scrollIntoView({block:'center'})")
    pg.click("#xbRun")
    wait_until(pg, "() => { const r = document.querySelector('#xbRes'); return !!r && +r.dataset.n > 0 && !document.querySelector('#xbProg'); }", 180000)
    wait_until(pg, "() => window.TwXBtK && TwXBtK._st() && TwXBtK._st().ready || !!document.querySelector('#xbNone')", 60000); pg.wait_for_timeout(1200)
    has = pg.evaluate("() => !!document.querySelector('#xb5')")
    ok(f"{T} 回測有結果（四區容器出現）", has)
    if not has:
        pg.close(); c.close(); return
    best = pg.evaluate("() => TwXBt._state().sel")

    # ---- 一、四區結構：上下兩列、線條分隔、沒有方框 ----
    g = pg.evaluate("""() => { const q = (s) => document.querySelector(s), r = (e) => { const b = e.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom, w: b.width, h: b.height }; };
      const cells = ['.xb-perf', '.xb-info', '.xb-kc', '.xb-list'].map(s => q('#xb5 ' + s)); if (cells.some(x => !x)) return { miss: true };
      const [p, i, k, l] = cells.map(r), cs = cells.map(e => getComputedStyle(e)), w = (v) => parseFloat(v) || 0, big = getComputedStyle(q('#xb5'));
      return { p, i, k, l, outer: w(big.borderTopWidth) > 0,
        boxless: cs.every(c => ['Top', 'Left'].every(s => w(c['border' + s + 'Width']) === 0 || c['border' + s + 'Style'] === 'none') && c.backgroundColor === 'rgba(0, 0, 0, 0)'),
        lines: { pR: w(cs[0].borderRightWidth) > 0, pB: w(cs[0].borderBottomWidth) > 0, iB: w(cs[1].borderBottomWidth) > 0, kR: w(cs[2].borderRightWidth) > 0 },
        old: !!q('.xb-each'), nCell: document.querySelectorAll('#xb5 > .xb-cell').length }; }""")
    if mobile:
        ok(f"{T} 單欄逐層：績效圖→績效參數→K 線→個股分頁由上而下", not g.get("miss") and g["p"]["t"] < g["i"]["t"] < g["k"]["t"] < g["l"]["t"] and abs(g["p"]["l"] - g["l"]["l"]) < 3 and g["nCell"] == 4, g)
    else:
        ok(f"{T} 上下兩列四區（左上績效圖、右上績效參數、左下 K 線、右下個股分頁）", not g.get("miss") and g["i"]["l"] >= g["p"]["r"] - 1 and g["k"]["t"] >= g["p"]["b"] - 1 and g["l"]["t"] >= g["i"]["b"] - 1 and abs(g["p"]["t"] - g["i"]["t"]) < 2 and abs(g["k"]["t"] - g["l"]["t"]) < 2 and g["nCell"] == 4 and not g["old"], g)
        ok(f"{T} 同一大區塊只有外框一層、四區本身無方框無底色、用直線＋橫線分隔", g["outer"] and g["boxless"] and all(g["lines"].values()), g)
        ok(f"{T} 右欄（績效參數、個股分頁）寬度只取放得下文字的寬度（{round(g['i']['w'])}px，≤ 560）", g["i"]["w"] <= 560 and g["i"]["w"] >= 380 and abs(g["i"]["w"] - g["l"]["w"]) < 2, g["i"])
    sh(pg, "全區")

    # ---- 二、績效參數分頁（報酬／風險／交易／前後段）＋每項「?」 ----
    it = pg.evaluate("() => [...document.querySelectorAll('#xbITabs [data-itab]')].map(e => [e.dataset.itab, e.textContent.trim(), e.getAttribute('aria-pressed')])")
    ok(f"{T} 績效參數分四頁：報酬／風險／交易／前後段，預設停在報酬", [x[1] for x in it] == ["報酬", "風險", "交易", "前後段"] and it[0][2] == "true", it)
    tot = 0; qn = 0; units = 0; fit = []
    for k, _l, _s in it:
        _cl(pg, f"#xbITabs [data-itab='{k}']"); pg.wait_for_timeout(150)
        d = pg.evaluate("""() => { const b = document.querySelector('#xbIBody'), rows = [...b.querySelectorAll('tbody tr')]; return { g: b.dataset.g, n: rows.length, q: b.querySelectorAll('tbody .xb-q').length,
          u: [...b.querySelectorAll('tbody .xb-q')].filter(e => /單位|無單位/.test(e.title)).length, seg: !!b.querySelector('#xbSeg'), sw: b.scrollWidth, cw: b.clientWidth, on: document.querySelector('#xbITabs .on').dataset.itab }; }""")
        if k == "seg":
            ok(f"{T} 前後段分頁顯示前後兩段卡片", d["seg"] and d["on"] == "seg", d)
        else:
            tot += d["n"]; qn += d["q"]; units += d["u"]
            ok(f"{T} 績效參數「{_l}」頁有內容、每項附「?」", d["n"] >= 3 and d["q"] == d["n"] and d["on"] == k, d)
        fit.append(d["sw"] <= d["cw"] + 1)
    ok(f"{T} 三頁合計 ≥ 20 項，每項「?」都寫到單位或口徑（{units}/{qn} 含「單位」）", tot >= 20 and units >= qn - 1, [tot, qn, units])
    ok(f"{T} 各頁表格不超出右欄寬（沒有橫向捲動）", all(fit), fit)
    _cl(pg, "#xbITabs [data-itab='ret']"); pg.wait_for_timeout(120)
    q1 = pg.evaluate("() => { const q = document.querySelector('#xbIBody tbody .xb-q'); q.click(); const x = q.parentNode.querySelector('.xb-qx'); const v = !x.hidden && x.getBoundingClientRect().width > 100; q.click(); return { v, len: x.textContent.length }; }")
    ok(f"{T} 點「?」展開詳細說明（{q1['len']} 字）", q1["v"] and q1["len"] > 40, q1)

    # ---- 三、拉 Bar：拖兩端縮放，績效圖與 K 線一起縮 ----
    pg.evaluate("() => document.querySelector('#xbEq').scrollIntoView({block: 'center'})"); pg.wait_for_timeout(400)
    rg0 = pg.evaluate("() => document.querySelector('#xbRng').textContent")
    ok(f"{T} 績效圖下方有拉 Bar（dataZoom slider）、說明字寫全期間", pg.evaluate("() => { const o = echarts.getInstanceByDom(document.querySelector('#xbEq')).getOption(); return o.dataZoom.some(z => z.type === 'slider'); }") and "全期間" in rg0, rg0)
    geo = pg.evaluate("""() => { const el = document.querySelector('#xbEq'), r = el.getBoundingClientRect(), o = echarts.getInstanceByDom(el).getOption(), n = TwXBt._state().res.series.dates.length;
      return { l: r.left, t: r.top, w: r.width, h: r.height, n, z: o.dataZoom[0] }; }""")
    gw = geo["w"] - 50 - 14; y = geo["t"] + geo["h"] - 4 - 7; x0 = geo["l"] + 50
    hit0 = pg.evaluate("([x, y]) => { const e = document.elementFromPoint(x, y); return e ? e.tagName + '.' + e.className + '#' + e.id : null; }", [x0 + 1, y])
    pg.mouse.move(x0 + 2, y); pg.mouse.move(x0 + 2, y + 1); pg.mouse.down(); pg.mouse.move(x0 + gw * 0.30, y, steps=10); pg.mouse.up(); pg.wait_for_timeout(400)
    z1 = pg.evaluate("() => { const o = echarts.getInstanceByDom(document.querySelector('#xbEq')).getOption().dataZoom[0], st = TwXBt._state(); return { a: o.startValue, b: o.endValue, win: st.win, rng: document.querySelector('#xbRng').textContent }; }")
    ok(f"{T} 拖左端往右 → 檢視範圍縮短、說明字改成「檢視 起～迄」（起點 index {z1['a']}）", z1["a"] > geo["n"] * 0.15 and z1["win"] and "全期間" not in z1["rng"] and "檢視 " in z1["rng"], [z1, geo, hit0, y, x0])
    kr = pg.evaluate("() => { const s = TwXBtK._st(), r = s.k.timeScale().getVisibleLogicalRange(), w = TwXBt._state().win; return { from: r.from, to: r.to, d0: s.dates[Math.max(0, Math.round(r.from))], d1: s.dates[Math.min(s.dates.length - 1, Math.round(r.to))], win: w, n: s.dates.length }; }")
    ok(f"{T} 各圖跟著縮：個股 K 線可視範圍落在拉 Bar 選的期間（K 線 {kr['d0']}～{kr['d1']}，拉 Bar {kr['win']}）", kr["win"] and kr["d0"] >= kr["win"][0] and kr["d1"] <= kr["win"][1] and kr["from"] > 0, kr)
    dd = pg.evaluate("() => { const s = TwXBtK._st(), a = s.k.timeScale().getVisibleLogicalRange(), b = s.d.timeScale().getVisibleLogicalRange(); return Math.abs(a.from - b.from) < 1 && Math.abs(a.to - b.to) < 1; }")
    ok(f"{T} K 線下的回撤圖同樣跟著縮", dd)
    sh(pg, "拉Bar縮放")
    pg.mouse.move(x0 + gw * 0.30 + 40, y); pg.mouse.down(); pg.mouse.move(x0 + 8, y, steps=8); pg.mouse.up(); pg.wait_for_timeout(300)   # 拖中間平移（先抓住中間再往回）

    # ---- 四、比較標的：預設 0050、最多 3 檔、可加可移除 ----
    ser = lambda: pg.evaluate("() => echarts.getInstanceByDom(document.querySelector('#xbEq')).getOption().series.map(s => s.name)")
    chips = lambda: pg.evaluate("() => [...document.querySelectorAll('#xbCmpChips .xb-chip')].map(e => e.dataset.cmp)")
    s0 = ser()
    ok(f"{T} 比較標的預設 0050（1 檔）、圖上有策略淨值＋0050＋回撤三條線", chips() == ["0050"] and len(s0) == 3, [chips(), s0])
    add = lambda v: (pg.fill("#xbCmpIn", v), _cl(pg, "#xbCmpAdd"), pg.wait_for_timeout(1800))
    add("2330")
    wait_until(pg, "() => document.querySelectorAll('#xbCmpChips .xb-chip').length >= 2", 15000)
    s1 = ser()
    ok(f"{T} 加入第二個比較標的 2330 → 多一個標籤、圖上多一條線（{len(s0)}→{len(s1)}）", chips() == ["0050", "2330"] and len(s1) == len(s0) + 1, [chips(), s1])
    ret = pg.evaluate("() => { document.querySelector('#xbITabs [data-itab=\"ret\"]').click(); return [...document.querySelectorAll('#xbIBody tbody th')].map(e => e.textContent).filter(t => /對比/.test(t)); }")
    ok(f"{T} 績效參數「報酬」頁多出對比 2330 那一列（對比標的 {len(ret)} 列）", len(ret) >= 2, ret)
    add("2317")
    c3 = chips()
    ok(f"{T} 第三個比較標的 2317 加得進去（共 3 檔）", len(c3) == 3, c3)
    add("2454")
    c4 = chips(); msg = pg.evaluate("() => document.querySelector('#xbCmpMsg').textContent")
    ok(f"{T} 第 4 檔被擋（仍 3 檔、提示最多 3 檔）", len(c4) == 3 and "2454" not in c4 and "3" in msg, [c4, msg])
    _cl(pg, "#xbCmpChips .xb-chip[data-cmp='2330'] .xb-chipx"); pg.wait_for_timeout(500)
    ok(f"{T} 按標籤上的 × 移除比較標的 → 剩 2 檔、圖上少一條線", chips() == ["0050", "2317"] and len(ser()) == len(s0) + 1, [chips(), ser()])
    _cl(pg, "#xbCmpChips .xb-chip[data-cmp='0050'] .xb-chipx"); pg.wait_for_timeout(400)
    ok(f"{T} 預設的 0050 也能移除（只剩 2317）", chips() == ["2317"], chips())
    sh(pg, "比較標的")

    # ---- 五、右下個股分頁：全部＋各股，預設開報酬最高那檔，點清單新增、× 關閉 ----
    tabs = lambda: pg.evaluate("() => ({ t: [...document.querySelectorAll('#xbRTabs [data-rt]')].map(e => e.dataset.rt), on: (document.querySelector('#xbRTabs .on') || {}).textContent, pane: document.querySelector('#xbRPane').dataset.rt, kc: (document.querySelector('#xbDet') || {dataset: {}}).dataset.code })")
    t0 = tabs()
    ok(f"{T} 個股分頁預設：第 1 頁「全部」＋自動開第 2 頁＝報酬最高那檔（{best}）、K 線同一檔", t0["t"] == ["all", best] and t0["pane"] == best and t0["kc"] == best, t0)
    st0 = pg.evaluate("() => ({ sst: !!document.querySelector('#xbRPane #xbSst'), tbl: !!document.querySelector('#xbRPane #xbDTbl'), csv: !!document.querySelector('#xbRPane #xbCsv'), ann: (document.querySelector('#xbDAnn') || {}).textContent })")
    ok(f"{T} 個股分頁內容＝該股統計＋每筆狀況＋匯出 CSV（該檔年化已算出：{st0['ann']}）", st0["sst"] and st0["tbl"] and st0["csv"] and st0["ann"] and st0["ann"] != "…", st0)
    _cl(pg, "#xbRTabs [data-rt='all']"); pg.wait_for_timeout(300)
    lst = pg.evaluate("() => ({ pane: document.querySelector('#xbRPane').dataset.rt, rows: document.querySelectorAll('#xbTbl tbody tr').length, k: document.querySelector('#xbDet').dataset.code })")
    ok(f"{T} 點「全部」頁 → 顯示個股清單（{lst['rows']} 檔），K 線不動", lst["pane"] == "all" and lst["rows"] >= 1 and lst["k"] == best, lst)
    if lst["rows"] >= 2:
        second = pg.evaluate("() => document.querySelectorAll('#xbTbl tbody tr')[1].dataset.code")
        _cl(pg, f"#xbTbl tbody tr[data-code='{second}'] .xb-pick")
        wait_until(pg, f"() => TwXBtK._st() && TwXBtK._st().code === '{second}' && TwXBtK._st().ready", 30000); pg.wait_for_timeout(400)
        t1 = tabs()
        ok(f"{T} 點清單另一檔 {second} → 往右新增分頁並切過去、K 線換股", t1["t"] == ["all", best, second] and t1["pane"] == second and t1["kc"] == second, t1)
        _cl(pg, "#xbRTabs [data-rt='all']"); pg.wait_for_timeout(200)
        _cl(pg, f"#xbTbl tbody tr[data-code='{second}'] .xb-pick"); pg.wait_for_timeout(500)
        ok(f"{T} 同一檔再點 → 不重複開分頁（仍 3 頁）", tabs()["t"] == ["all", best, second], tabs())
        _cl(pg, f"#xbRTabs [data-rx='{best}']"); pg.wait_for_timeout(300)
        t2 = tabs()
        ok(f"{T} 按分頁上的 × → 關掉該頁（剩 全部＋{second}）、作用中分頁不變", t2["t"] == ["all", second] and t2["pane"] == second, t2)
        _cl(pg, f"#xbRTabs [data-rx='{second}']"); pg.wait_for_timeout(300)
        t3 = tabs()
        ok(f"{T} 關掉最後一個個股分頁 → 回到「全部」頁（清單）", t3["t"] == ["all"] and t3["pane"] == "all" and pg.evaluate("() => !!document.querySelector('#xbTbl')"), t3)
        _cl(pg, f"#xbTbl tbody tr[data-code='{best}'] .xb-pick")
        wait_until(pg, f"() => TwXBtK._st() && TwXBtK._st().code === '{best}' && TwXBtK._st().ready", 30000); pg.wait_for_timeout(500)
    else:
        ok(f"{T} 清單只有 1 檔，略過新增／關閉分頁驗證", True)
        _cl(pg, f"#xbTbl tbody tr[data-code='{best}'] .xb-pick"); pg.wait_for_timeout(500)

    # ---- 六、十字線雙向同步 ----
    if not mobile:
        pg.evaluate("() => document.querySelector('#xbK').scrollIntoView({block: 'center'})"); pg.wait_for_timeout(300)
        kb = pg.locator("#xbK").bounding_box()
        pg.mouse.move(kb["x"] + kb["width"] * 0.35, kb["y"] + kb["height"] * 0.5); pg.mouse.move(kb["x"] + kb["width"] * 0.5, kb["y"] + kb["height"] * 0.5, steps=4); pg.wait_for_timeout(500)
        a1 = pg.evaluate("""() => { const d = TwXBtK._st().cdate, tips = [...document.querySelectorAll('body > div')].filter(e => d && e.textContent.indexOf(d) >= 0 && /策略淨值/.test(e.textContent) && getComputedStyle(e).display !== 'none' && getComputedStyle(e).visibility !== 'hidden');
          return { kdate: d, eq: TwXBt._xs.eq, tip: tips.length > 0, tipTxt: tips[0] ? tips[0].textContent.slice(0, 60) : '' }; }""")
        ok(f"{T} 十字線 K 線→績效圖：游標在 K 線 {a1['kdate']}，績效圖同日顯示垂直線與數值（含策略淨值、回撤）", a1["kdate"] and a1["eq"] == a1["kdate"] and a1["tip"], a1)
        sh(pg, "十字線K線端")
        pg.evaluate("() => document.querySelector('#xbEq').scrollIntoView({block: 'center'})"); pg.wait_for_timeout(300)
        eb = pg.locator("#xbEq").bounding_box()
        pg.mouse.move(eb["x"] + eb["width"] * 0.55, eb["y"] + eb["height"] * 0.25); pg.mouse.move(eb["x"] + eb["width"] * 0.6, eb["y"] + eb["height"] * 0.25, steps=4); pg.wait_for_timeout(500)
        a2 = pg.evaluate("() => ({ eq: TwXBt._xs.eq, k: TwXBtK._st().cdate, has: !!(TwXBtK._st().ix && TwXBtK._st().ix[TwXBt._xs.eq]) })")
        ok(f"{T} 十字線 績效圖→K 線：游標在績效圖 {a2['eq']}，K 線同日（{a2['k']}）亮起十字線", a2["eq"] and a2["k"] == a2["eq"] and a2["has"], a2)
        mv = pg.evaluate("() => { const e = TwXBt._xs.eq; return e; }")
        pg.mouse.move(eb["x"] + eb["width"] * 0.8, eb["y"] + eb["height"] * 0.3, steps=3); pg.wait_for_timeout(400)
        mv2 = pg.evaluate("() => ({ eq: TwXBt._xs.eq, k: TwXBtK._st().cdate })")
        ok(f"{T} 十字線換到另一天 → K 線跟著換（{mv}→{mv2['eq']}）", mv2["eq"] and mv2["eq"] != mv and mv2["k"] == mv2["eq"], mv2)
        sh(pg, "十字線績效圖端")
        pg.mouse.move(5, 5); pg.wait_for_timeout(400)

    # ---- 七、版面：各區不超出、不重疊、無橫向捲軸 ----
    L = pg.evaluate("""() => { const cells = ['perf', 'info', 'kc', 'list'].map(k => document.querySelector('#xb5 .xb-' + k)), rs = cells.map(e => e.getBoundingClientRect());
      const ov = []; for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) { const a = rs[i], b = rs[j]; if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) ov.push([i, j]); }
      const sp = cells.map((e, i) => (e.scrollWidth > e.clientWidth + 2) ? ['寬', i, e.scrollWidth, e.clientWidth] : null).filter(Boolean);
      const out = [...document.querySelectorAll('#xb5 .xb-scr')].map(e => e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflowX === 'hidden' ? e.className : null).filter(Boolean);
      return { ov, sp, out, hs: document.documentElement.scrollWidth <= innerWidth + 1 }; }""")
    ok(f"{T} 四區互不重疊、各區沒有內容被切掉、頁面無橫向捲軸", not L["ov"] and not L["sp"] and not L["out"] and L["hs"], L)
    if not mobile:
        cl = pg.evaluate("() => { const k = document.querySelector('.xb-kc').getBoundingClientRect(), d = document.querySelector('#xbDD').getBoundingClientRect(), e = document.querySelector('#xbEq').getBoundingClientRect(), p = document.querySelector('.xb-perf').getBoundingClientRect(), n = document.querySelector('#xbShortLegal').getBoundingClientRect(); return { ddIn: d.bottom <= k.bottom + 1, eqIn: e.bottom <= p.bottom + 1, noteIn: n.bottom <= p.bottom + 1, eh: Math.round(e.height) }; }")
        ok(f"{T} 績效圖（高 {cl['eh']}px）、拉 Bar、法遵小字都在左上區內；K 線回撤圖在左下區內", cl["ddIn"] and cl["eqIn"] and cl["noteIn"] and cl["eh"] >= 240, cl)
    # 文字不小於 11px（含右欄分頁、標籤、統計）
    fs = pg.evaluate("() => [...document.querySelectorAll('#xb5 .xb-it, #xb5 .xb-rt, #xb5 .xb-chip, #xb5 .xb-cmsg, #xb5 .xb-sst dt, #xb5 .xb-sst dd small, #xb5 .xb-rng')].filter(e => e.offsetParent && parseFloat(getComputedStyle(e).fontSize) < 11).map(e => e.className)")
    ok(f"{T} 分頁、標籤、統計列文字都 ≥ 11px", not fs, fs)
    if mobile:
        bt = pg.evaluate("() => [...document.querySelectorAll('#xb5 .xb-rx, #xb5 .xb-chipx, #xb5 .xb-it, #xb5 .xb-rt, #xbCmpAdd')].filter(e => e.offsetParent).map(e => { const r = e.getBoundingClientRect(); return [e.className, Math.round(r.width), Math.round(r.height)]; }).filter(x => x[1] < 28 || x[2] < 28)")
        ok(f"{T} 手機可點的 ×、分頁、加入鈕都 ≥ 28px", not bt, bt)
        ok(f"{T} 手機無橫向捲軸", pg.evaluate("() => document.documentElement.scrollWidth <= innerWidth + 1"))
        sh(pg, "手機", True)
        if shot:
            pg.locator("#xb5").screenshot(path=f"{shot}/下區_四區整塊{w}.png")
    else:
        pg.evaluate("() => document.querySelector('#xb5').scrollIntoView({block:'start'})"); pg.wait_for_timeout(300)
        sh(pg, "完成")
        if shot:
            pg.locator("#xb5").screenshot(path=f"{shot}/下區_四區整塊{w}.png")
    ok(f"{T} 全程沒有網頁錯誤", not errs, errs[:5])
    pg.close(); c.close()


register("策略選股v2第五輪下區", lambda pg, b, base, code: _r5b(b, base, code))
register("策略選股v2第五輪下區手機", lambda pg, b, base, code: _r5b(b, base, code, 390, 844, True))
