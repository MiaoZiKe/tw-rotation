# 驗收段落「策略選股v2第九輪」（由 _uitest.py exec 載入）
# Andy 12-08：X1 統計卡一排、X2 篩選列一排、X3 逐筆表至少露 6 列（1440）、X4 儲存策略右下角、X5 逐筆表表頭凍結。設 R9_SHOT_DIR 才存截圖。
_PLUS_R9 = {"explore.my.n": 5, "explore.combo.custom": 12, "explore.bt.span": 3, "explore.bt.csv": True, "explore.bt.save": True}


def _r9(b, base, code, w, h, cmp=None):
    T = f"策略選股v2第九輪@{w}"
    import os as _o
    shot = _o.environ.get("R9_SHOT_DIR", "")
    mob = w <= 640
    errs: list = []
    c = _p12_ctx(b, plan="plus", feats=dict(_PLUS_R9, **({'explore.bt.cmp': cmp} if cmp is not None else {})))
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
    has = pg.evaluate("() => !!document.querySelector('#xb5')")
    ok(f"{T} 回測有結果（四區容器出現）", has)
    if not has:
        pg.close(); c.close(); return
    tabs0 = pg.evaluate("() => TwXTabs.list().length")

    def snap(sel, name):
        if not shot:
            return
        pg.evaluate("(s) => document.querySelector(s).scrollIntoView({block:'center', behavior:'instant'})", sel); pg.wait_for_timeout(300)
        r = pg.evaluate("(s) => { const e = document.querySelector(s).getBoundingClientRect(); return { x: Math.max(0, e.left - 8), y: Math.max(0, e.top - 8), w: Math.min(e.width + 16, innerWidth), h: Math.min(e.height + 16, innerHeight - 8) }; }", sel)
        pg.screenshot(path=f"{shot}/{name}_{w}.png", clip={"x": r["x"], "y": r["y"], "width": r["w"], "height": r["h"]})

    pg.evaluate("() => { const a = document.querySelector('#xbRTabs [data-rt=\"all\"]'); if (a) { a.scrollIntoView({block:'center', behavior:'instant'}); a.click(); } }"); pg.wait_for_timeout(600)
    wait_until(pg, "() => !!document.querySelector('#xbTbl .xb-pick')", 30000)
    pg.evaluate("() => { const t = document.querySelector('#xbTbl .xb-pick'); t.scrollIntoView({block:'center', behavior:'instant'}); t.click(); }"); pg.wait_for_timeout(1500)
    wait_until(pg, "() => !!document.querySelector('#xbRPane #xbSst') && !!document.querySelector('#xbDTbl')", 30000); pg.wait_for_timeout(600)
    pg.evaluate("() => document.querySelector('#xbRPane').scrollIntoView({block:'center', behavior:'instant'})"); pg.wait_for_timeout(300)
    J = """() => { const R = (e) => e.getBoundingClientRect(), pane = document.querySelector('#xbRPane'), cell = pane.closest('.xb-cell') || pane;
      const cards = [...document.querySelectorAll('#xbSst .xb-sc')].map(R), flt = [...document.querySelectorAll('#xbFlt > *')].filter(e => e.getClientRects().length && getComputedStyle(e).display !== 'none').map(R);
      const scr = document.querySelector('#xbRPane .xb-scr'), sr = R(scr), th = R(document.querySelector('#xbDHead'));
      const rows = [...document.querySelectorAll('#xbDTbl tbody tr')].map(R).filter(r => r.top >= th.bottom - 1 && r.bottom <= sr.bottom + 1).length;
      const sv = document.querySelector('#xbSave'), sb = R(sv), cr = R(cell), cs = getComputedStyle(cell);
      const nTr = document.querySelectorAll('#xbDTbl tbody tr').length;
      const fl = document.querySelector('#xbFlt'), parts = [...fl.querySelectorAll('select,input,button')].filter(e => e.getClientRects().length).map(R);
      fl.querySelectorAll('label').forEach(l => [...l.childNodes].filter(n => n.nodeType === 3 && n.textContent.trim()).forEach(n => { const g = document.createRange(); g.selectNodeContents(n); const q = g.getBoundingClientRect(); if (q.width > 0 && q.height > 0) parts.push(q); }));
      let fltOver = 0; for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) { const a = parts[i], z = parts[j]; if (Math.min(a.right, z.right) - Math.max(a.left, z.left) > 1 && Math.min(a.bottom, z.bottom) - Math.max(a.top, z.top) > 1) fltOver++; }
      const flR = R(fl), fltOut2 = parts.some(r => r.right > flR.right + 1 || r.left < flR.left - 1);
      return { cards: cards.length, cardRows: new Set(cards.map(r => Math.round(r.top))).size, sstH: Math.round(R(document.querySelector('#xbSst')).height),
        fltRows: new Set(flt.map(r => Math.round(r.top + r.height / 2))).size, fltH: Math.round(R(document.querySelector('#xbFlt')).height), fltOut: flt.some(r => r.right > R(document.querySelector('#xbFlt')).right + 1) || fltOut2, fltOver,
        rows, nTr, scrH: Math.round(sr.height), hx: scr.scrollWidth - scr.clientWidth,
        saveRight: Math.round(cr.right - parseFloat(cs.paddingRight) - sb.right), saveBottom: Math.round(cr.bottom - parseFloat(cs.paddingBottom) - sb.bottom), saveBelowTbl: sb.top >= sr.bottom - 1 }; }"""
    m = pg.evaluate(J)
    print("R9", w, m)
    if not mob:
        ok(f"{T} X1 統計 6 卡一排（{m['cards']} 卡、{m['cardRows']} 排、高 {m['sstH']}px）", m["cards"] == 6 and m["cardRows"] == 1 and m["sstH"] <= 56)
        ok(f"{T} X2 篩選列一排不出界不重疊（{m['fltRows']} 排、高 {m['fltH']}px、重疊 {m['fltOver']} 處）", m["fltRows"] == 1 and m["fltH"] <= 32 and not m["fltOut"] and m["fltOver"] == 0)
        ok(f"{T} X3 逐筆表露出 {m['rows']} 列（共 {m['nTr']} 筆、框高 {m['scrH']}px）", m["rows"] >= min(6, m["nTr"]) and m["hx"] <= 1)
        ok(f"{T} X4 儲存策略在右下角（距右緣 {m['saveRight']}px、距底 {m['saveBottom']}px）", abs(m["saveRight"]) <= 2 and abs(m["saveBottom"]) <= 4 and m["saveBelowTbl"])
        ok(f"{T} X2 計數「N／N 筆」在每筆狀況標題列", pg.evaluate("() => !!document.querySelector('.xb-eh #xbFN')"))
        snap("#xbRPane", "r9_個股分頁")
        pg.evaluate("() => { const s = document.querySelector('#xbRPane .xb-scr'); s.scrollTop = 90; }"); pg.wait_for_timeout(250)
        st = pg.evaluate("""() => { const s = document.querySelector('#xbRPane .xb-scr'), h = document.querySelector('#xbDHead th').getBoundingClientRect(), r = s.getBoundingClientRect();
          const tb = [...document.querySelectorAll('#xbDTbl tbody th')].filter(e => getComputedStyle(e).position === 'sticky').length;
          return { st: s.scrollTop, d: Math.round(h.top - r.top), tbSticky: tb }; }""")
        ok(f"{T} X5 捲動 {st['st']}px 後表頭仍貼框頂（差 {st['d']}px、tbody 被釘 {st['tbSticky']} 格）", st["st"] == 0 or (abs(st["d"]) <= 1 and st["tbSticky"] == 0))
        snap("#xbRPane", "r9_捲動後表頭")
        pg.evaluate("() => { document.querySelector('#xbRPane .xb-scr').scrollTop = 0; }")
    else:
        ok(f"{T} 手機個股分頁不橫捲出頁", pg.evaluate("() => document.documentElement.scrollWidth <= innerWidth + 1"))
        snap("#xbRPane", "r9_個股分頁")
    if shot:
        pg.evaluate("() => document.querySelector('#xb5').scrollIntoView({block:'start', behavior:'instant'})"); pg.wait_for_timeout(300)
        pg.screenshot(path=f"{shot}/r9_下區全景_{w}.png")
    # 功能鍵 explore.bt.cmp：比較標的上限跟著方案走（預設 0050 佔 1 檔）
    cm = pg.evaluate("() => (document.querySelector('#xbCmpMsg') || {}).textContent || ''")
    want = cmp if cmp is not None else 3
    ok(f"{T} 功能鍵 explore.bt.cmp 上限 {want} 檔生效（{cm}）", f"／{want} 檔" in cm and (want > 1 or "已達上限" in cm))
    ok(f"{T} 無 JS 錯誤", not errs, "; ".join(errs[:2]))
    pg.close(); c.close()


register("策略選股v2第九輪", lambda pg, b, base, code: [_r9(b, base, code, w, 900) for w in (1280, 1440, 1790)] + [_r9(b, base, code, 390, 844, cmp=1)])
