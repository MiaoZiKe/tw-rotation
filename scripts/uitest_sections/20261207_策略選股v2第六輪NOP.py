# 驗收段落「策略選股v2第六輪NOP」（由 _uitest.py exec 載入：ok()、wait_until()、_p12_ctx()、register() 直接可用）
# Andy 12-07 第六輪 N／O／P：N「全部」股票清單表的欄寬與內距（不貼框邊）、O 右側滿版＋上列收緊、P 字級下限與標題對齊。
# 只驗桌機（1440）；真引擎、真資料（site/data/bt），不模擬。規格：docs/site_plan/explore_v2_1206/r6_P_規格.md
_PLUS_NOP = {"explore.my.n": 5, "explore.combo.custom": 12, "explore.bt.span": 3, "explore.bt.csv": True}


def _r6nop(b, base, code, w=1440, h=900):
    T = "策略選股v2第六輪NOP"
    errs: list = []
    c = _p12_ctx(b, plan="plus", feats=_PLUS_NOP)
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
    pg.evaluate("() => { const a = document.querySelector('#xbRTabs [data-rt=\"all\"]'); a.scrollIntoView({block:'center', behavior:'instant'}); a.click(); }"); pg.wait_for_timeout(600)

    # ---- N：「全部」股票清單表（股票／筆數／累積報酬／勝率／均持有日）真操作量測 ----
    t = pg.evaluate("""() => { const tb = document.querySelector('#xbTbl'); if (!tb) return null; const hs = [...tb.querySelectorAll('thead th')], cs = [...tb.querySelector('tbody tr').children], tw = tb.getBoundingClientRect().width;
        return hs.map((h, i) => { const c = cs[i], hh = getComputedStyle(h), cc = getComputedStyle(c);
          return { t: h.textContent.trim(), w: Math.round(h.getBoundingClientRect().width), pl: Math.min(parseFloat(hh.paddingLeft), parseFloat(cc.paddingLeft)), pr: Math.min(parseFloat(hh.paddingRight), parseFloat(cc.paddingRight)),
            hal: hh.textAlign, cal: cc.textAlign, num: c.classList.contains('num'), cut: c.scrollWidth > c.clientWidth + 1 || h.scrollWidth > h.clientWidth + 1, tw: Math.round(tw) }; }); }""")
    ok(f"{T} N 清單表五欄都在（股票／筆數／累積報酬／勝率／均持有日）", bool(t) and len(t) == 5, t)
    if t and len(t) == 5:
        ok(f"{T} N 各欄左右內距 ≥ 8px", all(x["pl"] >= 8 and x["pr"] >= 8 for x in t), [(x["t"], x["pl"], x["pr"]) for x in t])
        ok(f"{T} N 首欄左內距 ≥ 16px、末欄右內距 ≥ 16px（不貼框邊）", t[0]["pl"] >= 16 and t[-1]["pr"] >= 16, [t[0]["pl"], t[-1]["pr"]])
        ok(f"{T} N 數字欄（筆數／累積報酬／勝率／均持有日）內容與標題都靠右、股票欄靠左", all(x["cal"] == "right" and x["hal"] == "right" for x in t[1:]) and t[0]["cal"] == "left" and t[0]["hal"] == "left", [(x["t"], x["hal"], x["cal"]) for x in t])
        ok(f"{T} N 沒有任何欄被截斷（無「…」）", not any(x["cut"] for x in t), [(x["t"], x["cut"]) for x in t])
        ok(f"{T} N 欄寬不再偏斜：最窄欄 ≥ 56px、最寬欄 ≤ 表寬 35%", min(x["w"] for x in t) >= 56 and max(x["w"] for x in t) <= t[0]["tw"] * 0.35, [(x["t"], x["w"]) for x in t])
    ok(f"{T} N 股票欄名稱與代號同一行（列高 ≤ 40px）", pg.evaluate("() => { const r = document.querySelector('#xbTbl tbody tr'); return !!r && r.getBoundingClientRect().height <= 40; }"))

    # ---- O：右側滿版＋上列收緊；O1 右下與 K 線區底部齊 ----
    o = pg.evaluate("""() => { const q = s => document.querySelector(s), r = e => e.getBoundingClientRect(), b = r(q('#xb5')), bd = r(q('#xpBody')), bc = getComputedStyle(q('#xpBody')), hd = q('#xbRt .xb-dh, .xb-info .xb-h'),
        ti = r(q('.xb-info .xb-h')), tp = r(q('.xb-perf .xb-h')), last = (e) => Math.max(...[...e.children].filter(x => x.getClientRects().length).map(x => x.getBoundingClientRect().bottom)),
        kc = q('#xbDetBox'), rp = q('#xbRPane'), ib = q('#xbIBody'), it = q('#xbInfo'); return { gapR: Math.round(bd.right - parseFloat(bc.paddingRight) - parseFloat(bc.borderRightWidth) - b.right), gapL: Math.round(b.left - bd.left - parseFloat(bc.paddingLeft) - parseFloat(bc.borderLeftWidth)),
        dTitle: Math.round(Math.abs(ti.top - tp.top)), perfH: Math.round(r(q('.xb-perf')).height), kGap: Math.round(Math.abs(last(kc.querySelector('.xb-det') || kc) - last(rp))), ibOver: ib.scrollHeight - ib.clientHeight,
        wrap: getComputedStyle(q('#xpBtR')).borderTopWidth, wrapPad: getComputedStyle(q('#xpBtR')).paddingLeft }; }""")
    ok(f"{T} O 外層回測框無額外框線與內距（框 {o['wrap']}、內距 {o['wrapPad']}）→ 四區左右貼齊分頁內容寬（差 {o['gapL']}／{o['gapR']}px ≤ 1）", o["wrap"] == "0px" and o["wrapPad"] == "0px" and abs(o["gapL"]) <= 1 and abs(o["gapR"]) <= 1, o)
    ok(f"{T} O2 上列高度 ≤ 430px、績效參數表不需捲動（溢出 {o['ibOver']}px）", o["perfH"] <= 430 and o["ibOver"] <= 2, o)
    ok(f"{T} O2 左右上標題同一水平線（差 {o['dTitle']}px ≤ 2）", o["dTitle"] <= 2, o)
    ok(f"{T} O1 右下「全部」底部與左邊 K 線區底部差 {o['kGap']}px ≤ 24（含清單計數列）", o["kGap"] <= 24, o)
    pg.evaluate("() => { const t = document.querySelector('#xbTbl .xb-pick'); t.click(); }"); pg.wait_for_timeout(900)
    o1 = pg.evaluate("""() => { const kc = document.querySelector('#xbDetBox'), rp = document.querySelector('#xbRPane'), last = (e) => Math.max(...[...e.children].filter(x => x.getClientRects().length).map(x => x.getBoundingClientRect().bottom));
        return { gap: Math.round(Math.abs(last(kc.querySelector('.xb-det') || kc) - last(rp))), box: Math.round(Math.abs(kc.getBoundingClientRect().bottom - document.querySelector('#xbRt').getBoundingClientRect().bottom)) }; }""")
    ok(f"{T} O1 個股分頁底部與左邊 K 線區底部差 {o1['gap']}px ≤ 24、兩格框底差 {o1['box']}px ≤ 2", o1["gap"] <= 24 and o1["box"] <= 2, o1)

    # ---- P：下區可見文字不小於 12px、圖軸字級 12px ----
    small = pg.evaluate("""() => { const out = []; document.querySelectorAll('#xb5 *').forEach(e => { if (!e.children.length && e.textContent.trim() && e.getClientRects().length) { const f = parseFloat(getComputedStyle(e).fontSize); if (f < 12) out.push([e.textContent.trim().slice(0, 12), f]); } }); return out.slice(0, 8); }""")
    ok(f"{T} P 回測下區沒有小於 12px 的文字", not small, small)
    ax = pg.evaluate("() => { const e = echarts.getInstanceByDom(document.querySelector('#xbEq')), o = e.getOption(); return [[].concat(o.yAxis[0].axisLabel)[0].fontSize, [].concat(o.xAxis[1].axisLabel)[0].fontSize]; }")
    ok(f"{T} P 績效圖軸標字級 12px（{ax}）", ax[0] >= 12 and ax[1] >= 12, ax)
    ok(f"{T} 沒有 JS 錯誤", not errs, errs[:3])
    pg.close(); c.close()


register("策略選股v2第六輪NOP", lambda pg, b, base, code: _r6nop(b, base, code))
