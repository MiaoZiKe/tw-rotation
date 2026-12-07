# 驗收段落「策略選股v2第七輪」（由 _uitest.py exec 載入：ok()、wait_until()、_p12_ctx()、register() 直接可用）
# Andy 12-07 第七輪：R 每筆狀況排序／篩選、S 全部清單靠左＋內距、T 儲存策略（只有按下才存）、U 統計卡片置中上色、V 績效參數表不重疊。
# 1440 與 390 各跑一遍；真引擎、真資料。設 R7_SHOT_DIR 才存截圖。
_PLUS_R7 = {"explore.my.n": 5, "explore.combo.custom": 12, "explore.bt.span": 3, "explore.bt.csv": True, "explore.bt.save": True}


def _r7(b, base, code, w, h):
    T = f"策略選股v2第七輪@{w}"
    import os as _o
    shot = _o.environ.get("R7_SHOT_DIR", "")
    mob = w <= 640
    errs: list = []
    c = _p12_ctx(b, plan="plus", feats=_PLUS_R7)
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

    # ---- V：績效參數表四個分頁，捲到頂／捲到底都不重疊 ----
    JV = """() => { const body = document.querySelector('#xbIBody'), tabs = document.querySelector('#xbITabs'), tb = tabs.getBoundingClientRect(), bb = body.getBoundingClientRect();
        const trs = [...body.querySelectorAll('tr')].filter(r => r.getClientRects().length);
        const cells = trs.length ? trs.flatMap(r => [...r.children].map(c => ({ c, r }))) : [...body.querySelectorAll('.xb-sg')].map(c => ({ c, r: c }));
        const rects = cells.map(x => x.c.getBoundingClientRect());
        let over = false; for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) { const a = rects[i], z = rects[j]; if (Math.min(a.right, z.right) - Math.max(a.left, z.left) > 1 && Math.min(a.bottom, z.bottom) - Math.max(a.top, z.top) > 1) over = true; }
        const out = cells.some((x, i) => trs.length && (rects[i].top < x.r.getBoundingClientRect().top - 1 || rects[i].bottom > x.r.getBoundingClientRect().bottom + 1));
        const firstTop = rects.length ? Math.round(Math.min(...rects.map(r => r.top)) - Math.max(tb.bottom, bb.top)) : null;
        const sameBottom = trs.every(r => { const l = [...r.children].map(x => x.getBoundingClientRect().bottom); return Math.max(...l) - Math.min(...l) <= 1; });
        const vc = trs.every(r => { const cs = [...r.children].map(x => x.getBoundingClientRect()); return Math.abs(cs[0].height - cs[cs.length - 1].height) <= 1; });
        const al = trs.length ? [...new Set(trs.map(r => getComputedStyle(r.lastElementChild).textAlign))] : ['n/a'];
        return { n: cells.length, over, out, firstTop, st: body.scrollTop, sameBottom, vc, al, sh: body.scrollHeight, ch: body.clientHeight }; }"""
    for g, lab in [("ret", "報酬"), ("risk", "風險"), ("trade", "交易"), ("seg", "前後段")]:
        pg.evaluate("(g) => document.querySelector('#xbITabs [data-itab=\"' + g + '\"]').click()", g); pg.wait_for_timeout(300)
        pg.evaluate("() => { document.querySelector('#xbIBody').scrollTop = 0; }"); pg.wait_for_timeout(120)
        top = pg.evaluate(JV)
        pg.evaluate("() => { const b = document.querySelector('#xbIBody'); b.scrollTop = b.scrollHeight; }"); pg.wait_for_timeout(150)
        bot = pg.evaluate(JV)
        ok(f"{T} V「{lab}」分頁 捲到頂：第一列不被分頁列蓋住（差 {top['firstTop']}px ≥ 0）、所有格子互不重疊、每格都在自己那一列內", top["n"] > 0 and top["firstTop"] is not None and top["firstTop"] >= -0.5 and not top["over"] and not top["out"], top)
        ok(f"{T} V「{lab}」分頁 捲到底（scrollTop {bot['st']}）所有格子互不重疊、每格都在自己那一列內（列標題不釘在頂端壓住下一列）", not bot["over"] and not bot["out"], bot)
        ok(f"{T} V「{lab}」分頁 同一列左右兩格同高同底（標籤與數值垂直置中、分隔線貫穿）", top["vc"] and top["sameBottom"] and top["al"] in (["right"], ["n/a"]), top)
        if g == "ret":
            pg.evaluate("() => { document.querySelector('#xbIBody').scrollTop = 0; }")
            snap("#xbIWrap", "V_績效參數表")
            if _o.environ.get("R7_DBG"):
                print("DBGV", pg.evaluate("() => [...document.querySelectorAll('#xbInfo tbody tr:nth-child(2) > *, #xbInfo tbody tr:nth-child(2)')].map(e => { const c = getComputedStyle(e); return [e.tagName, c.borderTopWidth + ' ' + c.borderTopColor, c.borderBottomWidth + ' ' + c.borderBottomColor, c.boxShadow, c.position, Math.round(e.getBoundingClientRect().width), c.backgroundColor]; })"))
    pg.evaluate("() => document.querySelector('#xbITabs [data-itab=\"ret\"]').click()")

    # ---- S：「全部」清單靠左＋內距 ----
    pg.evaluate("() => { const a = document.querySelector('#xbRTabs [data-rt=\"all\"]'); a.scrollIntoView({block:'center', behavior:'instant'}); a.click(); }"); pg.wait_for_timeout(600)
    t = pg.evaluate("""() => { const tb = document.querySelector('#xbTbl'); if (!tb) return null; const hs = [...tb.querySelectorAll('thead th')], cs = [...tb.querySelector('tbody tr').children];
        return hs.map((h, i) => { const c = cs[i], hh = getComputedStyle(h), cc = getComputedStyle(c);
          return { t: h.textContent.trim(), hal: hh.textAlign, cal: cc.textAlign, pl: Math.min(parseFloat(hh.paddingLeft), parseFloat(cc.paddingLeft)), pr: Math.min(parseFloat(hh.paddingRight), parseFloat(cc.paddingRight)), cut: c.scrollWidth > c.clientWidth + 1 || h.scrollWidth > h.clientWidth + 1 }; }); }""")
    ok(f"{T} S 全部清單五欄都在", bool(t) and len(t) == 5, t)
    if t and len(t) == 5:
        ok(f"{T} S 每欄標題與內容 text-align:left", all(x["hal"] in ("left", "start") and x["cal"] in ("left", "start") for x in t), [(x["t"], x["hal"], x["cal"]) for x in t])
        ok(f"{T} S 每欄左右內距 ≥ 12px", all(x["pl"] >= 12 and x["pr"] >= 12 for x in t), [(x["t"], x["pl"], x["pr"]) for x in t])
        ok(f"{T} S 沒有任何欄被截斷", not any(x["cut"] for x in t), [(x["t"], x["cut"]) for x in t])
    ok(f"{T} S 頁面沒有橫向捲軸", pg.evaluate("() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1"))
    snap("#xbRt", "S_全部清單")

    # ---- 進個股分頁 ----
    pg.evaluate("() => { const t = document.querySelector('#xbTbl .xb-pick'); t.click(); }"); pg.wait_for_timeout(1200)
    wait_until(pg, "() => TwXBtK._st() && TwXBtK._st().ready", 60000)
    info = pg.evaluate("() => { const s = TwXBtK._st(); return { n: s.trades.length, code: s.code, nets: s.trades.map(t => t.net), rs: s.trades.map(t => t.reason), ed: s.trades.map(t => t.entry_date) }; }")
    N = info["n"]
    if not pg.evaluate("() => !!document.querySelector('#xbFN')"):
        print("DBG", pg.evaluate("() => [document.querySelector('#xbRPane') && document.querySelector('#xbRPane').dataset.rt, (document.querySelector('#xbRPane')||{innerHTML:''}).innerHTML.slice(0, 300)]"))
    ok(f"{T} R 個股分頁有每筆狀況（{N} 筆）與篩選列、計數「{N}／{N} 筆」", N >= 2 and pg.evaluate("() => document.querySelector('#xbFN').textContent") == f"{N}／{N} 筆", info)

    # ---- U：統計卡 ----
    u = pg.evaluate("""() => { const cs = [...document.querySelectorAll('#xbSst .xb-sc')]; return cs.map(c => { const d = c.querySelector('dd'), s = d.querySelector('span') || d; return { t: c.querySelector('dt').textContent, al: getComputedStyle(d).textAlign, col: getComputedStyle(s).color, w: Math.round(c.getBoundingClientRect().width), bg: getComputedStyle(c).backgroundColor }; }); }""")
    ok(f"{T} U 統計 6 張卡、數值 text-align:center", len(u) == 6 and all(x["al"] == "center" for x in u), u)
    ok(f"{T} U 統計數值依意義用 ≥3 種不同顏色", len(set(x["col"] for x in u)) >= 3, [(x["t"], x["col"]) for x in u])
    ok(f"{T} U 統計卡有底色（區塊化）", all(x["bg"] not in ("rgba(0, 0, 0, 0)", "transparent") for x in u), u)
    snap("#xbRt", "U_統計卡")

    # ---- R：排序 ----
    def order():
        return pg.evaluate("() => [...document.querySelectorAll('#xbDTbl tbody tr[data-ti]')].map(r => +r.dataset.ti)")
    base_order = order()
    ok(f"{T} R 預設列數 {N}", len(base_order) == N, base_order[:5])
    if mob:
        pg.select_option("#xbFSort", "net"); pg.wait_for_timeout(200)
    else:
        pg.click("#xbDTbl th .xb-sk[data-sk='net']"); pg.wait_for_timeout(200)
    o1 = order(); v1 = [info["nets"][i] for i in o1]
    ok(f"{T} R 排序：漲幅升冪（列順序真的改變，且數值遞增）", o1 != base_order and v1 == sorted(v1), v1[:6])
    aria = pg.evaluate("() => { const th = [...document.querySelectorAll('#xbDTbl thead th')].find(x => x.querySelector('[data-sk=net]')); return [th.getAttribute('aria-sort'), th.querySelector('i').textContent]; }")
    ok(f"{T} R 排序：標題箭頭 ▲／aria-sort ascending", aria == ["ascending", "▲"], aria)
    if mob:
        pg.click("#xbFDir")
    else:
        pg.click("#xbDTbl th .xb-sk[data-sk='net']")
    pg.wait_for_timeout(200)
    o2 = order(); v2 = [info["nets"][i] for i in o2]
    aria2 = pg.evaluate("() => { const th = [...document.querySelectorAll('#xbDTbl thead th')].find(x => x.querySelector('[data-sk=net]')); return [th.getAttribute('aria-sort'), th.querySelector('i').textContent]; }")
    ok(f"{T} R 排序：再按一次降冪（數值遞減、箭頭 ▼）", v2 == sorted(v2, reverse=True) and aria2 == ["descending", "▼"], [v2[:6], aria2])
    pg.evaluate("() => document.querySelector('#xbDTbl tbody tr[data-ti]').scrollIntoView({block:'nearest'})")
    pg.click("#xbDTbl tbody tr[data-ti] >> nth=0"); pg.wait_for_timeout(300)
    foc = pg.evaluate("() => TwXBtK._st().focus")
    ok(f"{T} R 排序後點第一列 → 選取的是該筆（focus={foc}，應為 {o2[0]}）", foc == o2[0])

    # ---- R：篩選 ----
    nwin = sum(1 for v in info["nets"] if v is not None and v > 0)
    sel = "win"
    if nwin == 0 or nwin == N:
        sel = "loss" if nwin == N else "win"
    want = nwin if sel == "win" else N - nwin
    pg.select_option("#xbFS", sel); pg.wait_for_timeout(250)
    rows = order(); fn = pg.evaluate("() => document.querySelector('#xbFN').textContent")
    ok(f"{T} R 篩選「{sel}」：列數 {len(rows)} ＝ {want}、計數「{fn}」", len(rows) == want and fn == f"{want}／{N} 筆", [rows[:5], fn])
    ok(f"{T} R 篩選後選取狀態一致（被濾掉的選取已取消，或仍在表內）", pg.evaluate("() => TwXBtK._st().focus === null || document.querySelectorAll('#xbDTbl tbody tr.xb-sel').length === 1"))
    vm = pg.evaluate("() => document.querySelector('#xbK').dataset.visMarks")
    ok(f"{T} R 篩選後 K 線標記只剩篩選後的列（標記數 {vm} ≤ 2×{want}）", vm is not None and int(vm) <= 2 * want)
    rsn = sorted(set(info["rs"]))
    pg.select_option("#xbFS", "")
    if len(rsn) >= 2:
        pg.select_option("#xbFR", rsn[0]); pg.wait_for_timeout(250)
        k = sum(1 for r in info["rs"] if r == rsn[0])
        ok(f"{T} R 篩選出場原因「{rsn[0]}」：列數 {len(order())} ＝ {k}", len(order()) == k and k < N, k)
        pg.select_option("#xbFR", "")
    ed = sorted(info["ed"]); mid = ed[len(ed) // 2]; kd = sum(1 for d in info["ed"] if d >= mid)
    pg.fill("#xbFD1", mid); pg.dispatch_event("#xbFD1", "change"); pg.wait_for_timeout(250)
    ok(f"{T} R 日期篩選（進場日 ≥ {mid}）：列數 {len(order())} ＝ {kd}", len(order()) == kd)
    ok(f"{T} R 篩選列每個控制項都在畫面內（不被切掉）、頁面無橫向捲軸", pg.evaluate("() => [...document.querySelectorAll('#xbFlt > *, #xbFlt label > *')].filter(e => e.getClientRects().length).every(e => e.getBoundingClientRect().right <= innerWidth + 0.5) && document.documentElement.scrollWidth <= innerWidth + 1"))
    snap("#xbRt", "R_每筆狀況篩選後")
    pg.click("#xbFClr"); pg.wait_for_timeout(250)
    ok(f"{T} R 清除篩選與排序 → 回到 {N}／{N} 筆、原順序", order() == base_order and pg.evaluate("() => document.querySelector('#xbFN').textContent") == f"{N}／{N} 筆")
    pg.fill("#xbFD1", "2099-01-01"); pg.dispatch_event("#xbFD1", "change"); pg.wait_for_timeout(250)
    ok(f"{T} R 篩到 0 筆 → 顯示「沒有符合」、計數 0／{N}", pg.evaluate("() => !!document.querySelector('#xbDTbl tr.xb-fnone') && document.querySelector('#xbFN').dataset.n === '0'"))
    pg.click("#xbFClr"); pg.wait_for_timeout(200)

    # ---- T：儲存策略 ----
    ok(f"{T} T 沒按儲存前：策略分頁數不變（{tabs0}）", pg.evaluate("() => TwXTabs.list().length") == tabs0)
    has_save = pg.evaluate("() => !!document.querySelector('#xbSave')")
    ok(f"{T} T 「儲存策略」鈕在匯出 CSV 同一列", has_save and pg.evaluate("() => { const a = document.querySelector('#xbSave').getBoundingClientRect(), b = document.querySelector('#xbCsv').getBoundingClientRect(); return Math.abs((a.top + a.height / 2) - (b.top + b.height / 2)) < 30 || innerWidth <= 640; }"))
    tid = pg.evaluate("() => TwXTabs.list()[0].id")
    pg.evaluate("() => { location.hash = '#explore'; }"); pg.wait_for_timeout(900)
    ok(f"{T} T 沒按就離開 → 仍是 {tabs0} 個，沒有偷偷新增", pg.evaluate("() => TwXTabs.list().length") == tabs0)
    pg.evaluate("(h) => { location.hash = h; }", f"#explore/my/{tid}"); pg.wait_for_timeout(1500)
    ok(f"{T} T 離開再回來仍是 {tabs0} 個", pg.evaluate("() => TwXTabs.list().length") == tabs0)
    # 離開再回來回測結果可能還在、也可能要重跑；沒有鈕就重跑
    if not pg.evaluate("() => !!document.querySelector('#xbSave')"):
        if not pg.evaluate("() => !!document.querySelector('#xbRTabs')"):
            wait_until(pg, "() => { const b = document.querySelector('#xbRun'); return b && !b.hasAttribute('aria-disabled'); }", 30000)
            pg.evaluate("() => document.querySelector('#xbRun').scrollIntoView({block:'center', behavior:'instant'})")
            pg.click("#xbRun")
            wait_until(pg, "() => { const r = document.querySelector('#xbRes'); return !!r && +r.dataset.n > 0 && !document.querySelector('#xbProg'); }", 180000)
            pg.wait_for_timeout(1200)
        pg.evaluate("() => { const t = document.querySelector('#xbTbl .xb-pick'); if (t) t.click(); }"); pg.wait_for_timeout(1200)
    has_save = pg.evaluate("() => !!document.querySelector('#xbSave')")
    ok(f"{T} T 回測頁可再按到「儲存策略」", has_save)
    if has_save:
        pg.evaluate("() => document.querySelector('#xbSave').scrollIntoView({block:'center', behavior:'instant'})")
        pg.click("#xbSave"); pg.wait_for_timeout(500)
        msg = pg.evaluate("() => document.querySelector('#xbSaveMsg').textContent")
        ok(f"{T} T 按下後有成功提示（{msg}）", "已儲存" in msg)
        ok(f"{T} T 按下後我的策略分頁多一個（{tabs0} → {tabs0 + 1}）、頁首分頁列出現", pg.evaluate("() => TwXTabs.list().length") == tabs0 + 1 and pg.evaluate("() => document.querySelectorAll('#xpTabs .xp-tb1[data-tab]').length") == tabs0 + 1)
        snap("#xbRt", "T_儲存後提示")
        pg.click("#xbSave"); pg.wait_for_timeout(300)
        ok(f"{T} T 同一組條件再按一次不會重複新增", pg.evaluate("() => TwXTabs.list().length") == tabs0 + 1)
        pg.evaluate("() => { location.hash = '#explore'; }"); pg.wait_for_timeout(1200)
        ok(f"{T} T 主頁「我的策略」清單也看得到新策略", pg.evaluate("() => { const b = document.querySelector('.xp-ht-b[data-hface=\"my\"]'); if (b) b.click(); return document.querySelectorAll('.xp-blk[data-cat=\"my\"] .sl-card').length; }") >= tabs0 + 1)
        if shot:
            pg.evaluate("() => window.scrollTo(0, 0)"); pg.wait_for_timeout(300)
            r = pg.evaluate("() => { const e = document.querySelector('#xpTabs').getBoundingClientRect(); return { y: Math.max(0, e.top - 8), h: e.height + 16 }; }")
            pg.screenshot(path=f"{shot}/T_主頁分頁_{w}.png", clip={"x": 0, "y": r["y"], "width": w, "height": min(r["h"], 220)})
        pg.reload(wait_until="domcontentloaded")
        wait_until(pg, "() => !!window.TwXTabs && document.querySelectorAll('#xpTabs .xp-tb1[data-tab]').length > 0", 40000)
        ok(f"{T} T 重新整理後仍在（{tabs0 + 1} 個）", pg.evaluate("() => TwXTabs.list().length") == tabs0 + 1 and pg.evaluate("() => document.querySelectorAll('#xpTabs .xp-tb1[data-tab]').length") == tabs0 + 1)
    ok(f"{T} 沒有 JS 錯誤", not errs, errs[:3])
    pg.close(); c.close()


register("策略選股v2第七輪", lambda pg, b, base, code: (_r7(b, base, code, 1440, 900), _r7(b, base, code, 390, 844)))
