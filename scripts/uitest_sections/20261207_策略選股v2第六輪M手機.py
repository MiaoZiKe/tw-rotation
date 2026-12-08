# 驗收段落「策略選股v2第六輪M手機」（由 _uitest.py exec 載入：ok()、wait_until()、_p12_ctx()、_cl()、register() 直接可用）
# Andy 12-07 第六輪 H4／Q（手機 390）：H4 上方分頁列不必橫捲就看得到全部分頁、× 觸控區 ≥28px；
# Q 每筆狀況改卡片不橫捲，點一筆仍選取並在 K 線標示。真引擎、真資料。依賴第五輪下區檔裡的 PLUS5B。
# 設 R6M_SHOT_DIR 才存截圖。


def _r6m(b, base, code):
    T = "策略選股v2第六輪M手機"
    import os as _o
    shot = _o.environ.get("R6M_SHOT_DIR", "")
    errs: list = []
    c = _p12_ctx(b, plan="plus", feats=PLUS5B)
    pg = c.new_page(); pg.set_viewport_size({"width": 390, "height": 844})
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(base + "#explore", wait_until="domcontentloaded")
    wait_until(pg, "() => window.TwPerm && TwPerm.state().src === 'server' && !!window.TwXTabs && !!window.TwCombo && !!document.querySelector('#xpNew')", 40000)
    pg.wait_for_timeout(500)
    pg.click("#xpNew"); pg.wait_for_timeout(500)
    pg.click("#xpNew"); pg.wait_for_timeout(500)

    # ---- H4：分頁列不橫捲、看得到全部、× 夠大 ----
    tb = """() => { const bar = document.querySelector('#xpTabs .xp-tbs'), vw = document.documentElement.clientWidth;
      const els = [...bar.querySelectorAll('.xp-tb1, .xp-x')], xs = [...bar.querySelectorAll('.xp-x')], tabs = [...bar.querySelectorAll('.xp-tb1[data-tab]')];
      const rs = els.map(e => e.getBoundingClientRect());
      return { sw: bar.scrollWidth, cw: bar.clientWidth, n: tabs.length, nx: xs.length, vis: rs.every(r => r.left >= -0.5 && r.right <= vw + 0.5 && r.width > 0),
        xw: Math.min(...xs.map(e => e.getBoundingClientRect().width)), xh: Math.min(...xs.map(e => e.getBoundingClientRect().height)), pagew: document.documentElement.scrollWidth <= vw + 1,
        bottom: Math.max(...rs.map(r => r.bottom)), names: tabs.map(e => e.textContent.trim()) }; }"""
    t = pg.evaluate(tb)
    ok(f"{T} H4 分頁列 scrollWidth {t['sw']} ≤ clientWidth {t['cw']}（不必橫捲）、{t['n']} 個我的策略分頁＋主頁＋「＋」全部落在 390 內", t["sw"] <= t["cw"] and t["n"] == 2 and t["vis"] and t["pagew"], t)
    ok(f"{T} H4 每個分頁都有 ×，觸控區 {t['xw']}×{t['xh']} ≥ 28px", t["nx"] == 2 and t["xw"] >= 28 and t["xh"] >= 28, t)
    ok(f"{T} H4 分頁列底緣 {round(t['bottom'])}px 在首屏內（≤844）", t["bottom"] <= 844, t)
    if shot:
        pg.evaluate("() => window.scrollTo(0, 0)"); pg.wait_for_timeout(200)
        r = pg.evaluate("() => { const e = document.querySelector('#xpTabs').getBoundingClientRect(); return { y: Math.max(0, e.top - 12), h: e.height + 24 }; }")
        pg.screenshot(path=f"{shot}/M_分頁列.png", clip={"x": 0, "y": r["y"], "width": 390, "height": min(r["h"], 150)})
    # 第二個分頁不必橫捲：真的點得到、切過去
    pg.click(".xp-tb1[data-tab] >> nth=1"); pg.wait_for_timeout(600)
    ok(f"{T} H4 不橫捲直接點第二個分頁 → 切到該分頁", pg.evaluate("() => /^#explore\\/my\\//.test(location.hash) && document.querySelector('.xp-tb1.on[data-tab]') === document.querySelectorAll('.xp-tb1[data-tab]')[1]"))
    # 長名稱也不撐破
    pg.evaluate("() => { const l = TwXTabs.list(); TwXTabs.rename(l[0].id, '一二三四五六七八九十十一十二'); location.hash = '#explore/my/' + l[1].id; }"); pg.wait_for_timeout(300)
    pg.evaluate("() => { location.hash = '#explore/my/' + TwXTabs.list()[0].id; }"); pg.wait_for_timeout(300)
    pg.evaluate("() => { location.hash = '#explore/my/' + TwXTabs.list()[1].id; }"); pg.wait_for_timeout(700)
    t2 = pg.evaluate(tb)
    if shot:
        pg.screenshot(path=f"{shot}/M_分頁列_長名.png", clip={"x": 0, "y": 0, "width": 390, "height": 300})
    t2['anc'] = pg.evaluate("() => { const o = []; for (let e = document.querySelector('#xpTabs .xp-tbs'); e && e.id !== 'v-explore'; e = e.parentElement) { const c = getComputedStyle(e), r = e.getBoundingClientRect(); o.push([e.id + '.' + e.className, c.display, c.flexWrap, c.overflowX, Math.round(r.left), Math.round(r.width)]); } return o; }")
    t2['els'] = pg.evaluate("() => [...document.querySelectorAll('#xpTabs .xp-tbs > *')].map(e => [e.className, Math.round(e.getBoundingClientRect().left), Math.round(e.getBoundingClientRect().right)])")
    ok(f"{T} H4 12 字長名稱 → 以省略號收，列仍不橫捲（scrollWidth {t2['sw']} ≤ {t2['cw']}）、× 仍 ≥28px", t2["sw"] <= t2["cw"] and t2["vis"] and t2["xw"] >= 28 and t2["pagew"], t2)

    # ---- Q：回測 → 每筆狀況卡片 ----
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
    has = pg.evaluate("() => !!document.querySelector('#xbDTbl') && !!(window.TwXBtK && TwXBtK._st())")
    ok(f"{T} 回測有結果（每筆狀況清單出現）", has)
    if not has:
        pg.close(); c.close(); return
    pg.evaluate("() => document.querySelector('#xbDTbl').scrollIntoView({block:'start', behavior:'instant'})"); pg.wait_for_timeout(300)
    q = pg.evaluate("""() => { const t = document.querySelector('#xbDTbl'), w = t.parentNode, tr = t.querySelector('tbody tr'), cs = [...tr.children].map(e => e.getBoundingClientRect()), tr0 = tr.getBoundingClientRect(), vw = document.documentElement.clientWidth;
      return { n: t.querySelectorAll('tbody tr').length, tsw: t.scrollWidth, tcw: t.clientWidth, wsw: w.scrollWidth, wcw: w.clientWidth, theadShown: getComputedStyle(t.querySelector('thead')).display !== 'none',
        inside: cs.every(r => r.left >= tr0.left - 1 && r.right <= tr0.right + 1), trw: Math.round(tr0.width), trh: Math.round(tr0.height), pagew: document.documentElement.scrollWidth <= vw + 1,
        lab: getComputedStyle(tr.children[4], '::before').content, row: tr.innerText.replace(/\\s+/g, ' ') }; }""")
    ok(f"{T} Q 每筆狀況不橫捲：容器 scrollWidth {q['wsw']} ≤ clientWidth {q['wcw']}、表 {q['tsw']} ≤ {q['tcw']}、整頁無橫捲；{q['n']} 筆改卡片（寬 {q['trw']}×高 {q['trh']}）、欄標題列收起", q["wsw"] <= q["wcw"] + 1 and q["tsw"] <= q["tcw"] + 1 and q["pagew"] and q["inside"] and not q["theadShown"] and q["n"] >= 1, q)
    ok(f"{T} Q 卡片內每格有標籤（{q['lab']}）、7 欄內容都在：{q['row']}", "漲幅" in q["lab"] and len(q["row"]) > 15, q)
    nrows = q["n"]
    pg.evaluate("() => { const f = TwXBtK._st().focus; if (f != null) TwXBtK.focus(f); }"); pg.wait_for_timeout(200)
    # 優先挑進入組合的（不是灰掉的 xb-skip）卡片，截圖才看得清楚
    live = pg.evaluate("() => [...document.querySelectorAll('#xbDTbl tbody tr')].map((r, i) => r.classList.contains('xb-skip') ? -1 : +r.dataset.ti).filter(i => i >= 0)")
    i1 = live[0] if live else 0
    i2 = live[1] if len(live) > 1 else min(2, nrows - 1)
    st = lambda: pg.evaluate("""() => { const s = TwXBtK._st(), rows = [...document.querySelectorAll('#xbDTbl tbody tr')], sel = rows.filter(r => r.classList.contains('xb-sel')), other = rows.find(r => !r.classList.contains('xb-sel'));
        let bandN = 0; try { bandN = s.hl.data().length; } catch (e) {} const bg = (e) => e ? getComputedStyle(e).backgroundColor : null;
        return { focus: s.focus == null ? null : s.focus, sel: sel.map(r => +r.dataset.ti), bandN, pl: (s.pl || []).length, selBg: bg(sel[0]), otherBg: bg(other), sw: sel[0] ? getComputedStyle(sel[0].querySelector('td')).fontWeight : '0' }; }""")
    _cl(pg, f"#xbDTbl tbody tr[data-ti='{i1}']"); pg.wait_for_timeout(600)
    m1 = st()
    ok(f"{T} Q 點第 {i1 + 1} 張卡 → K 線底色帶 {m1['bandN']} 根、進出場價虛線 {m1['pl']} 條、該卡選取色（{m1['selBg']} ≠ {m1['otherBg']}）", m1["focus"] == i1 and m1["sel"] == [i1] and m1["bandN"] >= 1 and m1["pl"] >= 1 and m1["selBg"] != m1["otherBg"] and int(m1["sw"]) >= 600, m1)
    if shot:
        pg.evaluate("(i) => document.querySelector(`#xbDTbl tbody tr[data-ti='${i}']`).scrollIntoView({block:'center', behavior:'instant'})", i1); pg.wait_for_timeout(300)
        pg.screenshot(path=f"{shot}/M_每筆狀況_選取一筆.png")
    if nrows > 1:
        _cl(pg, f"#xbDTbl tbody tr[data-ti='{i2}']"); pg.wait_for_timeout(500)
        m2 = st(); ok(f"{T} Q 點另一張（第 {i2 + 1} 筆）→ 選取換過去、只剩一張選取", m2["focus"] == i2 and m2["sel"] == [i2], m2)
        _cl(pg, f"#xbDTbl tbody tr[data-ti='{i2}']"); pg.wait_for_timeout(400)
        m3 = st(); ok(f"{T} Q 再點同一張 → 取消選取（底色帶 {m3['bandN']}）", m3["focus"] is None and not m3["sel"] and m3["bandN"] == 0, m3)
    ok(f"{T} 整頁沒有橫向捲軸", pg.evaluate("() => document.documentElement.scrollWidth <= innerWidth + 1"))
    ok(f"{T} 沒有 JS 錯誤", not errs, errs[:3])
    pg.close(); c.close()


register("策略選股v2第六輪M手機", lambda pg, b, base, code: _r6m(b, base, code))
