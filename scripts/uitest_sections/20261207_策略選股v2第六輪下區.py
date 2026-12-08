# 驗收段落「策略選股v2第六輪下區」（由 _uitest.py exec 載入：ok()、wait_until()、_p12_ctx()、_cl()、register() 直接可用）
# Andy 12-07 第六輪 I～P（回測下區）：I 縮放／改寬後各圖不空白；J 績效圖拉 Bar ⇄ K 線雙向同步期間；K 離開圖表提示框／十字線消失；
# L「?」說明框不被裁切；M 點一筆＝K 線底色帶＋放大標記＋進出場價虛線＋清單選取色（再點取消）；N 表格對齊與內距；O 右下兩分頁吃滿高度。
# 真引擎、真資料（site/data/bt），不模擬。設 R5_SHOT_DIR 才存截圖。依賴第五輪下區檔裡的 PLUS5B（檔名排序在前，已載入）。

TIP_JS = """() => [...document.querySelectorAll('body > div')].filter(d => /z-index:\\s*9999999/.test(d.style.cssText) && d.textContent.trim().length > 4 && getComputedStyle(d).display !== 'none' && getComputedStyle(d).visibility !== 'hidden' && +getComputedStyle(d).opacity > 0.05 && d.getBoundingClientRect().width > 20).length"""


def _r6b(b, base, code, w=1440, h=900, mobile=False):
    T = "策略選股v2第六輪下區" + ("手機" if mobile else "")
    import os as _o
    shot = _o.environ.get("R5_SHOT_DIR", "")
    sh = lambda p_, n: p_.screenshot(path=f"{shot}/下區_{n}{w}.png") if shot else None
    errs: list = []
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
        pg.click(f"#xpInds .xp-ind[data-ind='{ind}'] .xp-ck"); pg.wait_for_timeout(350)
    if pg.evaluate("() => { const b = document.querySelector('#xbBody'); return !!b && b.hidden; }"):
        pg.click("#xbTog"); pg.wait_for_timeout(300)
    wait_until(pg, "() => { const b = document.querySelector('#xbRun'); return b && !b.hasAttribute('aria-disabled'); }", 30000)
    pg.evaluate("() => document.querySelector('#xbRun').scrollIntoView({block:'center', behavior:'instant'})")
    pg.click("#xbRun")
    wait_until(pg, "() => { const r = document.querySelector('#xbRes'); return !!r && +r.dataset.n > 0 && !document.querySelector('#xbProg'); }", 180000)
    wait_until(pg, "() => window.TwXBtK && TwXBtK._st() && TwXBtK._st().ready || !!document.querySelector('#xbNone')", 60000); pg.wait_for_timeout(1200)
    has = pg.evaluate("() => !!document.querySelector('#xb5') && !!(window.TwXBtK && TwXBtK._st())")
    ok(f"{T} 回測有結果（四區容器與 K 線出現）", has)
    if not has:
        pg.close(); c.close(); return
    ink = """() => { const cs = [...document.querySelectorAll('#xbK canvas')], out = []; cs.forEach(cv => { try { const g = cv.getContext('2d'), W = cv.width, H = cv.height; if (!W || !H) return;
        const d = g.getImageData(0, 0, W, H).data, a = [d[0], d[1], d[2]]; let n = 0; for (let i = 0; i < d.length; i += 4 * 7) if (Math.abs(d[i] - a[0]) + Math.abs(d[i + 1] - a[1]) + Math.abs(d[i + 2] - a[2]) > 40) n++; out.push(n); } catch (e) {} });
      const k = document.querySelector('#xbK'), r = k.getBoundingClientRect(), cv = cs[0]; return { ink: Math.max(0, ...out), w: Math.round(r.width), h: Math.round(r.height), cw: k.firstElementChild ? Math.round(k.firstElementChild.getBoundingClientRect().width) : 0,
        loading: /載入 K 線中/.test((document.querySelector('#xbDSt') || {}).textContent || ''), rng: TwXBtK._ranges() }; }"""

    # ---- I：縮放／改寬後各圖不空白、不錯位 ----
    seq = [(w, h, "1")] if mobile else [(w, h, "1"), (1100, h, "1"), (1100, h, "1.25"), (w, h, "0.8"), (w, h, "1")]
    bad = []
    for vw, vh, z in seq:
        pg.set_viewport_size({"width": vw, "height": vh}); pg.evaluate("(z) => { document.body.style.zoom = z; }", z); pg.wait_for_timeout(900)
        r = pg.evaluate(ink)
        if not (r["ink"] > 120 and not r["loading"] and abs(r["cw"] - r["w"]) <= 4 and r["rng"] and r["rng"]["k"]):
            bad.append([vw, z, r])
    if mobile:   # 手機：直向 390 → 橫向 560 → 回 390
        for vw in (560, 390):
            pg.set_viewport_size({"width": vw, "height": 700}); pg.wait_for_timeout(900); r = pg.evaluate(ink)
            if not (r["ink"] > 120 and not r["loading"] and abs(r["cw"] - r["w"]) <= 4):
                bad.append([vw, r])
    pg.evaluate("() => { document.body.style.zoom = ''; }"); pg.set_viewport_size({"width": w, "height": h}); pg.wait_for_timeout(700)
    ok(f"{T} I 改視窗寬與縮放（0.8／1.25）後 K 線有畫內容、沒卡在載入中、畫布寬＝容器寬", not bad, bad)
    ep = pg.evaluate("() => { const e = echarts.getInstanceByDom(document.querySelector('#xbEq')), c = document.querySelector('#xbEq canvas, #xbEq svg'); return { w: e.getWidth(), cw: document.querySelector('#xbEq').clientWidth, has: !!c }; }")
    ok(f"{T} I 績效圖寬度跟容器一致、仍在", ep["has"] and abs(ep["w"] - ep["cw"]) <= 2, ep)
    sh(pg, "I縮放後")

    # ---- L：每個「?」說明框完整在視窗內、點得到 ----
    def qcheck(sel, label):
        pg.evaluate("(s) => { const e = document.querySelector(s); if (e) e.scrollIntoView({ block: 'center', behavior: 'instant' }); }", sel); pg.wait_for_timeout(200)
        pg.click(sel, timeout=8000); pg.wait_for_timeout(200)
        d = pg.evaluate("""(s) => { const b = document.querySelector(s), x = b.parentNode.querySelector('.xb-qx'), r = x.getBoundingClientRect(), vw = document.documentElement.clientWidth, vh = innerHeight;
          const t = document.elementFromPoint(r.left + r.width / 2, r.top + Math.min(r.height / 2, 20)); return { open: !x.hidden, r: [r.left, r.top, r.right, r.bottom].map(Math.round), vw, vh, inside: r.left >= 0 && r.top >= 0 && r.right <= vw && r.bottom <= vh, hit: !!t && x.contains(t), hitEl: t ? t.tagName + '.' + t.className + '#' + t.id : null, txt: x.textContent.length,
          anc: (() => { const o = []; for (let e = x.parentElement; e && e !== document.body; e = e.parentElement) { const c = getComputedStyle(e); if (c.zIndex !== 'auto' || c.transform !== 'none' || c.filter !== 'none' || c.contain !== 'none' || c.isolation !== 'auto' || c.willChange !== 'auto' || +c.opacity < 1 || c.position === 'sticky') o.push(e.tagName + '.' + e.className + ' z' + c.zIndex + ' ' + c.position + ' ' + c.contain + ' ' + c.transform); } return o; })() }; }""", sel)
        ok(f"{T} L「?」{label}：說明框展開、完整在視窗內、elementFromPoint 打得到", d["open"] and d["inside"] and d["hit"] and d["txt"] > 10, d)
        pg.mouse.click(5, 5); pg.wait_for_timeout(150)
        ok(f"{T} L「?」{label}：點外面收起", pg.evaluate("(s) => document.querySelector(s).parentNode.querySelector('.xb-qx').hidden", sel))
    qcheck("#xb5 .xb-perf .xb-q", "回測績效標題")
    qcheck("#xb5 .xb-info .xb-q", "績效參數標題")
    qcheck("#xbIBody tbody tr:last-child .xb-q", "績效參數表最後一列")
    qcheck("#xbIBody tbody tr:first-child .xb-q", "績效參數表第一列")
    qn = pg.evaluate("() => document.querySelectorAll('#xbIBody tbody .xb-q').length")
    ok(f"{T} L 檢查範圍：績效圖標題、績效參數標題與每一列「?」（本頁 {qn} 個）、回測說明與限制；explore.js 的 ⓘ 走 placePop 定位不在此列", qn >= 3)
    pg.evaluate("() => document.querySelector('#xbNoteQ').scrollIntoView({block:'center', behavior:'instant'})"); pg.wait_for_timeout(200)
    pg.click("#xbNoteQ"); pg.wait_for_timeout(200)
    nd = pg.evaluate("() => { const x = document.querySelector('#xbNoteQ').parentNode.querySelector('.xb-qx'), r = x.getBoundingClientRect(); return { o: !x.hidden, ok: r.left >= 0 && r.right <= document.documentElement.clientWidth && r.top >= 0 && r.bottom <= innerHeight }; }")
    ok(f"{T} L 頁底「回測說明與限制」？也完整在視窗內", nd["o"] and nd["ok"], nd)
    sh(pg, "L說明框")
    pg.mouse.click(5, 5); pg.wait_for_timeout(150)

    # ---- J：績效圖拉 Bar ⇄ K 線雙向同步；K：離開圖表提示框消失 ----
    if not mobile:
        pg.evaluate("() => document.querySelector('#xbEq').scrollIntoView({block: 'center', behavior: 'instant'})"); pg.wait_for_timeout(400)
        geo = pg.evaluate("() => { const r = document.querySelector('#xbEq').getBoundingClientRect(); return { l: r.left, t: r.top, w: r.width, h: r.height }; }")
        gw = geo["w"] - 50 - 14; y = geo["t"] + geo["h"] - 4 - 7; x0 = geo["l"] + 50
        pg.evaluate("() => { const e = echarts.getInstanceByDom(document.querySelector('#xbEq')), n = TwXBt._state().res.series.dates.length; e.dispatchAction({ type: 'dataZoom', dataZoomIndex: 0, startValue: 0, endValue: n - 1 }); }"); pg.wait_for_timeout(700)   # 先回全期間，從乾淨狀態驗
        r0 = pg.evaluate("() => TwXBtK._ranges().k")
        pg.mouse.move(x0 + 2, y); pg.mouse.move(x0 + 2, y + 1); pg.mouse.down(); pg.mouse.move(x0 + gw * 0.45, y, steps=10); pg.mouse.up(); pg.wait_for_timeout(700)
        j1 = pg.evaluate("() => { const s = TwXBtK._st(), r = s.k.timeScale().getVisibleLogicalRange(), w = TwXBt._state().win; return { from: r.from, to: r.to, d0: s.dates[Math.max(0, Math.round(r.from))], win: w }; }")
        ok(f"{T} J 績效圖拉 Bar 縮短期間 → K 線可見範圍改變且起點落在該期間（K {j1['d0']}、Bar {j1['win']}）", j1["win"] and abs(j1["from"] - r0["from"]) > 5 and j1["d0"] >= j1["win"][0], [r0, j1])
        # K 線反向：K 線上滾輪縮放、拖曳平移 → 績效圖拉 Bar 與說明字跟著變
        dz = "() => { const o = echarts.getInstanceByDom(document.querySelector('#xbEq')).getOption().dataZoom[0]; return [o.startValue, o.endValue]; }"
        rng0 = pg.evaluate("() => document.querySelector('#xbRng').textContent"); z0 = pg.evaluate(dz)
        kb = pg.evaluate("() => { document.querySelector('#xbK').scrollIntoView({block:'center', behavior:'instant'}); const q = document.querySelector('#xbK').getBoundingClientRect(); return { x: q.left + q.width / 2, y: q.top + q.height / 2 }; }")
        pg.mouse.move(kb["x"], kb["y"]); pg.mouse.wheel(0, -400); pg.wait_for_timeout(500)
        pg.mouse.move(kb["x"], kb["y"]); pg.mouse.down(); pg.mouse.move(kb["x"] + 160, kb["y"], steps=8); pg.mouse.up(); pg.wait_for_timeout(900)
        rng1 = pg.evaluate("() => document.querySelector('#xbRng').textContent"); z1 = pg.evaluate(dz)
        kr1 = pg.evaluate("() => { const s = TwXBtK._st(), r = s.k.timeScale().getVisibleLogicalRange(); return [Math.max(0, Math.round(r.from)), Math.min(s.dates.length - 1, Math.round(r.to))]; }")
        ok(f"{T} J K 線縮放／平移 → 績效圖拉 Bar 與說明字同步（Bar {z0}→{z1}）", rng1 != rng0 and z1 != z0 and abs(z1[1] - z1[0] - (kr1[1] - kr1[0])) <= max(8, 0.2 * (z1[1] - z1[0])), [rng0, rng1, z0, z1, kr1])
        pg.wait_for_timeout(500)
        stable = []
        for _ in range(3):
            stable.append(pg.evaluate("() => JSON.stringify(TwXBtK._ranges().k)")); pg.wait_for_timeout(250)
        ok(f"{T} J 雙向同步不會無限來回（範圍 0.75 秒內穩定）", len(set(stable)) == 1, stable)
        sh(pg, "J雙向同步")

        pg.evaluate("() => document.querySelector('#xbEq').scrollIntoView({block: 'center', behavior: 'instant'})"); pg.wait_for_timeout(300)
        geo = pg.evaluate("() => { const r = document.querySelector('#xbEq').getBoundingClientRect(); return { l: r.left, t: r.top, w: r.width, h: r.height }; }")
        pg.mouse.move(geo["l"] + geo["w"] * 0.5, geo["t"] + 60); pg.mouse.move(geo["l"] + geo["w"] * 0.52, geo["t"] + 62, steps=4); pg.wait_for_timeout(500)
        t_on = pg.evaluate(TIP_JS); dbg0 = pg.evaluate("() => [...document.querySelectorAll('div')].filter(d => /position:\\s*absolute/.test(d.style.cssText) && d.textContent.includes('2025')).slice(0, 4).map(d => d.className + '|' + d.parentElement.tagName + '.' + d.parentElement.className + '|' + d.style.cssText.slice(0, 160) + '|' + d.textContent.slice(0, 20))"); kc_on = pg.evaluate("() => TwXBtK._st().cdate")
        sh(pg, "K提示框出現")
        pg.mouse.move(5, 5, steps=3); pg.wait_for_timeout(500)
        t_off = pg.evaluate(TIP_JS); kc_off = pg.evaluate("() => TwXBtK._st().cdate")
        dbg = pg.evaluate("() => { const el = document.querySelector('#xbEq'); return [...el.querySelectorAll('div')].map(d => d.className + '|' + d.children.length + '|' + d.textContent.trim().slice(0, 12) + '|' + getComputedStyle(d).display + '|' + getComputedStyle(d).opacity + '|' + getComputedStyle(d).visibility).slice(0, 8); }") if t_on == 0 else None
        ok(f"{T} K 績效圖：游標移入出現提示框（{t_on}）、移出後消失（{t_off}）、K 線同步十字線清掉", t_on >= 1 and t_off == 0 and kc_on and not kc_off, [t_on, t_off, kc_on, kc_off, dbg0])
        kg = pg.evaluate("() => { document.querySelector('#xbK').scrollIntoView({block:'center', behavior:'instant'}); const r = document.querySelector('#xbK').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 3 }; }")
        pg.mouse.move(kg["x"], kg["y"]); pg.mouse.move(kg["x"] + 20, kg["y"] + 4, steps=4); pg.wait_for_timeout(500)
        p_on = pg.evaluate("() => ({ c: TwXBtK._st().cdate, t: TwXBt._xs.eq })"); p_hit = pg.evaluate("([x, y]) => { const e = document.elementFromPoint(x, y); return e ? e.tagName + '.' + e.className + '#' + e.id : null; }", [kg["x"] + 20, kg["y"] + 4])
        pg.mouse.move(5, 5, steps=3); pg.wait_for_timeout(500)
        p_off = pg.evaluate("() => ({ c: TwXBtK._st().cdate, t: TwXBt._xs.eq })"); p_tip = pg.evaluate(TIP_JS)
        ok(f"{T} K K 線：游標移入有十字線日期（{p_on['c']}）、移出後 K 線十字線與績效圖提示框都消失", p_on["c"] and not p_off["c"] and not p_off["t"] and p_tip == 0, [p_on, p_off, p_tip, p_hit, kg])

    # ---- M：點某一筆 → K 線標示、清單選取色；再點另一筆換過去；再點同一筆取消 ----
    nrows = pg.evaluate("() => document.querySelectorAll('#xbDTbl tbody tr').length")
    pg.evaluate("() => { const f = TwXBtK._st().focus; if (f != null) TwXBtK.focus(f); }")   # 先取消，從乾淨狀態驗
    pg.wait_for_timeout(200)
    i1, i2 = 0, min(2, nrows - 1)
    st = lambda: pg.evaluate("""() => { const s = TwXBtK._st(), rows = [...document.querySelectorAll('#xbDTbl tbody tr')], sel = rows.filter(r => r.classList.contains('xb-sel')),
        bg = (e) => getComputedStyle(innerWidth <= 640 ? e : e.querySelector('td')).backgroundColor, other = rows.find(r => !r.classList.contains('xb-sel'));
        let bandN = 0; try { bandN = s.hl.data().length; } catch (e) {} return { focus: s.focus == null ? null : s.focus, sel: sel.map(r => +r.dataset.ti), bandN, pl: (s.pl || []).length, selBg: sel[0] ? bg(sel[0]) : null, otherBg: other ? bg(other) : null, sw: sel[0] ? getComputedStyle(sel[0].querySelector('td')).fontWeight : '0' }; }""")
    _cl(pg, f"#xbDTbl tbody tr[data-ti='{i1}']"); pg.wait_for_timeout(500)
    m1 = st(); sh(pg, "M選取一筆")
    ok(f"{T} M 點第 {i1 + 1} 筆 → K 線底色帶 {m1['bandN']} 根、進出場價虛線 {m1['pl']} 條、清單該列選取色（{m1['selBg']} ≠ {m1['otherBg']}）", m1["focus"] == i1 and m1["sel"] == [i1] and m1["bandN"] >= 1 and m1["pl"] >= 1 and m1["selBg"] != m1["otherBg"] and int(m1["sw"]) >= 600, m1)
    ok(f"{T} M 選取後 K 線可見範圍包含該筆進場日（自動平移）", pg.evaluate("(i) => { const s = TwXBtK._st(), t = s.trades[i], a = s.ix[t.entry_date], r = s.k.timeScale().getVisibleLogicalRange(); return a >= r.from - 1 && a <= r.to + 1; }", i1))
    if nrows > 1:
        _cl(pg, f"#xbDTbl tbody tr[data-ti='{i2}']"); pg.wait_for_timeout(500)
        m2 = st(); ok(f"{T} M 點另一筆（第 {i2 + 1} 筆）→ 選取換過去、只剩一列選取", m2["focus"] == i2 and m2["sel"] == [i2] and m2["bandN"] >= 1, m2)
        sh(pg, "M換另一筆")
        _cl(pg, f"#xbDTbl tbody tr[data-ti='{i2}']"); pg.wait_for_timeout(400)
        pg.mouse.move(5, 5); pg.wait_for_timeout(300)
        m3 = st(); ok(f"{T} M 再點同一筆 → 取消（底色帶 {m3['bandN']}、虛線 {m3['pl']}、無選取列）", m3["focus"] is None and not m3["sel"] and m3["bandN"] == 0 and m3["pl"] == 0, m3)
        _cl(pg, f"#xbDTbl tbody tr[data-ti='{i1}']"); pg.wait_for_timeout(400)

    # ---- N：每筆狀況與全部清單表格對齊與內距 ----
    def tbl(sel):
        return pg.evaluate("""(s) => { const t = document.querySelector(s); if (!t) return null; const out = []; const hs = [...t.querySelectorAll('thead th')], cs = [...t.querySelector('tbody tr').children];
          hs.forEach((h, i) => { const c = cs[i], hh = getComputedStyle(h), cc = getComputedStyle(c); out.push({ al: hh.textAlign === cc.textAlign, pl: Math.min(parseFloat(hh.paddingLeft), parseFloat(cc.paddingLeft)), pr: Math.min(parseFloat(hh.paddingRight), parseFloat(cc.paddingRight)), a: cc.textAlign, num: c.classList.contains('num'), cut: c.scrollWidth > c.clientWidth + 1 }); }); return out; }""", sel)

    def nchk(sel, lab):
        r = tbl(sel); okk = bool(r) and all(x["al"] and x["pl"] >= 8 and x["pr"] >= 8 for x in r) and (all(x["a"] in ("left", "start") for x in r) if sel == "#xbTbl" else all((x["a"] == "right") == x["num"] for x in r))   # 第七輪 Andy：全部清單表改一律靠左
        ok(f"{T} N {lab}：標題與內容同對齊、數字欄右對齊文字欄左對齊、左右內距 ≥ 8px", okk, r)
    if not mobile:   # 手機的每筆狀況已改卡片（沒有欄標題），對齊／內距由「策略選股v2第六輪M手機」驗
        nchk("#xbDTbl", "每筆狀況表")
    if not mobile:
        ok(f"{T} N 每筆狀況表桌機日期與數字欄不被截斷（沒有「…」）", not any(x["cut"] for x in tbl("#xbDTbl") if x["num"]), tbl("#xbDTbl"))
    sh(pg, "N每筆狀況表")

    # ---- O：右下兩分頁吃滿高度（桌機四區）----
    fill = lambda: pg.evaluate("""() => { const kc = document.querySelector('#xbDetBox'), rp = document.querySelector('#xbRPane'); if (!kc || !rp) return null;
        const last = (e) => Math.max(...[...e.children].filter(x => x.getClientRects().length).map(x => x.getBoundingClientRect().bottom)), scr = rp.querySelector('.xb-scr'),
          others = [...rp.children].filter(x => x !== scr).reduce((a, x) => { const c = getComputedStyle(x); return a + x.getBoundingClientRect().height + (parseFloat(c.marginTop) || 0) + (parseFloat(c.marginBottom) || 0); }, 0), det = kc.querySelector('.xb-det') || kc;
        return { kBottom: Math.round(last(det)), lBottom: Math.round(last(rp)), scrH: Math.round(scr.getBoundingClientRect().height), avail: Math.round(rp.getBoundingClientRect().height - others), gap: Math.round(Math.abs(last(det) - last(rp))) }; }""")
    if not mobile:
        o1 = fill()
        ok(f"{T} O 個股分頁：底部與 K 線區差 {o1 and o1['gap']}px ≤ 8、每筆狀況表格高度 {o1 and o1['scrH']}／可用 {o1 and o1['avail']} ≥ 90%", bool(o1) and o1["gap"] <= 8 and o1["scrH"] >= o1["avail"] * 0.9, o1)
        sh(pg, "O個股分頁")
        pg.evaluate("() => { const a = document.querySelector('#xbRTabs [data-rt=\"all\"]'); a.scrollIntoView({block:'center', behavior:'instant'}); a.click(); }"); pg.wait_for_timeout(500)
        o2 = fill()
        ok(f"{T} O 全部清單：底部與 K 線區差 {o2 and o2['gap']}px ≤ 8、清單表格高度 {o2 and o2['scrH']}／可用 {o2 and o2['avail']} ≥ 90%", bool(o2) and o2["gap"] <= 8 and o2["scrH"] >= o2["avail"] * 0.9, o2)
        sh(pg, "O全部清單")
    else:
        pg.evaluate("() => { const a = document.querySelector('#xbRTabs [data-rt=\"all\"]'); a.scrollIntoView({block:'center', behavior:'instant'}); a.click(); }"); pg.wait_for_timeout(500)
        sh(pg, "O全部清單")
    nchk("#xbTbl", "全部清單表")
    # 全部清單 → 點股票仍走得到個股（點得到底）
    if pg.evaluate("() => !!document.querySelector('#xbTbl .xb-pick')"):
        _cl(pg, "#xbTbl tbody tr:nth-child(2) .xb-pick"); pg.wait_for_timeout(700)
        ok(f"{T} 全部清單點股票 → 切到該股分頁與 K 線", pg.evaluate("() => TwXBtK._st() && TwXBtK._st().ready && !!document.querySelector('#xbDTbl')"))
    if mobile:
        ok(f"{T} 手機沒有橫向捲軸", pg.evaluate("() => document.documentElement.scrollWidth <= innerWidth + 1"))
    ok(f"{T} 沒有 JS 錯誤", not errs, errs[:3])
    pg.close(); c.close()


register("策略選股v2第六輪下區", lambda pg, b, base, code: _r6b(b, base, code))
register("策略選股v2第六輪下區手機", lambda pg, b, base, code: _r6b(b, base, code, 390, 844, True))
