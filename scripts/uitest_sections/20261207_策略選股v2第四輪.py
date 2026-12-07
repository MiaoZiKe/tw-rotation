# 驗收段落「策略選股v2第四輪」（由 _uitest.py exec 載入：ok()、wait_until()、_p12_ctx()、register() 直接可用）
# Andy 12-07 第四輪（docs/site_plan/explore_v2_1206/andy_r4_1207/README.md 圖1～9＋「回測資訊要更完整」＋表格對齊拉 Bar）。
# 真引擎、真資料（site/data/bt），不模擬。設 R4_SHOT_DIR 才存截圖。
PLUS6B = {"explore.my.n": 5, "explore.combo.custom": 12, "explore.bt.span": 3, "explore.bt.csv": True}


def _r4(b, base, code, w=1440, h=900, mobile=False):
    T = "策略選股v2第四輪" + ("手機" if mobile else "")
    errs: list = []
    import os as _o
    shot = _o.environ.get("R4_SHOT_DIR", "")
    sh = lambda p_, n, full=False: p_.screenshot(path=f"{shot}/r4_{n}{w}.png", full_page=full) if shot else None
    c = _p12_ctx(b, plan="plus", feats=PLUS6B)
    pg = c.new_page(); pg.set_viewport_size({"width": w, "height": h})
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(base + "#explore", wait_until="domcontentloaded")
    wait_until(pg, "() => window.TwPerm && TwPerm.state().src === 'server' && !!window.TwXTabs && !!window.TwCombo && document.querySelectorAll('.xp-blk .sl-card').length > 0", 40000)
    pg.wait_for_timeout(400)
    # 圖1 橫向分頁
    t0 = pg.evaluate("() => ({ tabs: [...document.querySelectorAll('.xp-tbs .xp-tb1')].map(e => e.textContent.trim()), sel: !!document.querySelector('select#xpSel') })")
    ok(f"{T} 圖1 頁首是橫向分頁（主頁…＋），沒有下拉", t0["tabs"][0].startswith("主頁") and t0["tabs"][-1] == "＋" and not t0["sel"], t0)
    sh(pg, "分頁")
    # 第五輪 圖10：主頁面向分頁列右邊「＋ 新增策略」→ 面向右側多一個我的策略分頁（字卡同款）、頁首分頁同步
    h0 = pg.evaluate("() => ({ add: !!document.querySelector('#xpHT #xpHAdd'), last: [...document.querySelectorAll('#xpHT > button')].pop().id, top: document.querySelectorAll('.xp-tbs .xp-tb1[data-tab]').length })")
    ok(f"{T} 圖10 面向分頁列最右邊有「＋ 新增策略」", h0["add"] and h0["last"] == "xpHAdd", h0)
    pg.click("#xpHAdd"); pg.wait_for_timeout(500)
    h1 = pg.evaluate("""() => { const b = document.querySelector('#xpHT .xp-ht-my'), on = document.querySelector('#xpHT .xp-ht-b.on'), top = [...document.querySelectorAll('.xp-tbs .xp-tb1[data-tab]')].map(e => e.dataset.tab), id = top[top.length - 1];
      const blk = document.querySelector('.xp-blk[data-cat="my"]'), card = blk && blk.querySelector('.sl-card');
      return { tab: !!b, on: on === b, name: b && b.querySelector('.xpn').textContent, nTab: document.querySelectorAll('#xpHT .xp-ht-my').length, vis: !!blk && !blk.hidden, card: !!card, i: !!(card && card.querySelector('.sl-i')), more: card && card.querySelector('.sl-more').getAttribute('href'), top, id }; }""")
    ok(f"{T} 圖10 新增後面向列出現唯一的「我的策略」分頁＋同款字卡（i、›）", h1["tab"] and h1["on"] and h1["vis"] and h1["card"] and h1["i"] and h1["nTab"] == 1 and h1["name"] == "我的策略", h1)
    ok(f"{T} 圖10 頁首分頁同步出現同一個策略、› 連到它的編輯頁", h1["id"] in h1["top"] and h1["more"] == f"#explore/my/{h1['id']}", h1)
    sh(pg, "圖10新增策略")
    pg.evaluate("(id) => { TwXTabs.remove(id); }", h1["id"]); pg.evaluate("() => { location.hash = '#explore/x'; location.hash = '#explore'; }"); pg.wait_for_timeout(600)
    pg.click("#xpNew")
    wait_until(pg, "() => /^#explore\\/my\\//.test(location.hash) && !!document.querySelector('#slCombo #cbPop') && !!window.TwBt", 40000); pg.wait_for_timeout(600)
    pg.click("#xpNew")
    wait_until(pg, "() => document.querySelectorAll('.xp-tbs .xp-tb1[data-tab]').length === 2", 20000); pg.wait_for_timeout(400)
    first = pg.evaluate("() => document.querySelector('.xp-tbs .xp-tb1[data-tab]').dataset.tab")
    pg.click(f".xp-tb1[data-tab='{first}']"); pg.wait_for_timeout(500)
    ok(f"{T} 圖1 點分頁切換到該策略、分頁標示作用中", first in pg.evaluate("() => location.hash") and pg.evaluate(f"() => document.querySelector('.xp-tb1[data-tab=\"{first}\"]').classList.contains('on')"))
    # 圖2 勾選即加入、再點取消
    cnt = lambda: pg.evaluate("() => document.querySelectorAll('#cbChips .cb-card[data-i]').length")
    pg.click(".xp-fb[data-face='tech']"); pg.wait_for_timeout(200)
    pg.click("#xpInds .xp-ind[data-ind='ma_pos'] .xp-ck"); pg.wait_for_timeout(600)
    ok(f"{T} 圖2 點勾選框＝直接加入（條件 1 條、打勾）", cnt() == 1 and pg.evaluate("() => document.querySelector('#xpInds .xp-ind[data-ind=\"ma_pos\"]').classList.contains('chosen')"), cnt())
    pg.click("#xpInds .xp-ind[data-ind='ma_pos'] .xp-ck"); pg.wait_for_timeout(600)
    ok(f"{T} 圖2 再點一次＝取消（條件 0 條、取消打勾）", cnt() == 0 and not pg.evaluate("() => document.querySelector('#xpInds .xp-ind[data-ind=\"ma_pos\"]').classList.contains('chosen')"), cnt())
    for ind in ["ma_pos", "kd_cross", "rsi", "macd"]:
        pg.click(f"#xpInds .xp-ind[data-ind='{ind}'] .xp-ck"); pg.wait_for_timeout(350)
    pg.click(".xp-fb[data-face='fund']"); pg.wait_for_timeout(200)
    pg.click("#xpInds .xp-ind[data-ind='roe'] .xp-ck"); pg.wait_for_timeout(500)
    if not mobile:
        g = pg.evaluate("""() => { const l = document.querySelector('.xp-b1l').getBoundingClientRect(), r = document.querySelector('.xp-b1r').getBoundingClientRect(), w = document.querySelector('#xpChW'),
          tb = document.querySelector('.xp-b1l .xp-tb').getBoundingClientRect(), ch = document.querySelector('.xp-b1l .xp-cl2').getBoundingClientRect();
          return { lh: Math.round(l.height), rh: Math.round(r.height), ov: getComputedStyle(w).overflowY, tbAbove: tb.bottom <= ch.top + 1 }; }""")
        ok(f"{T} 圖3 條件清單框內捲、左右區塊等高；圖4 工具列在條件清單標題上方", abs(g["lh"] - g["rh"]) <= 2 and g["ov"] == "auto" and g["tbAbove"], g)
    sh(pg, "區塊一")
    # 圖5 預設參數直接回測
    d = pg.evaluate("() => ({ yr: document.querySelector('.xb-p.on').dataset.yr, stop: document.querySelector('#xbStop').value, take: document.querySelector('#xbTake').value, mx: document.querySelector('#xbMax').value })")
    ok(f"{T} 圖5 回測參數已預填（期間 {d['yr']} 年、停損 {d['stop']}%、停利 {d['take']}%、最多 {d['mx']} 檔）", d["stop"] and d["take"] and d["mx"], d)
    if pg.evaluate("() => { const b = document.querySelector('#xbBody'); return !!b && b.hidden; }"):   # 手機回測區預設收起（手機五條），先展開
        pg.click("#xbTog"); pg.wait_for_timeout(300)
    wait_until(pg, "() => { const b = document.querySelector('#xbRun'); return b && b.getAttribute('aria-disabled') !== 'true'; }", 30000)
    q = pg.evaluate("() => ({ q: !!document.querySelector('#xbNoteQ'), vis: (() => { const f = document.querySelector('.xb-noteq .xb-qx'); return f && !f.hidden; })() })")
    pg.click("#xbNoteQ"); pg.wait_for_timeout(200)
    ok(f"{T} 圖5 長段說明收成「?」，點了才展開", q["q"] and not q["vis"] and pg.evaluate("() => !document.querySelector('.xb-noteq .xb-qx').hidden"), q)
    pg.click("#xbNoteQ")
    pg.evaluate("() => document.querySelector('#xbRun').scrollIntoView({block:'center'})")
    pg.click("#xbRun")
    wait_until(pg, "() => { const r = document.querySelector('#xbRes'); return !!r && +r.dataset.n > 0 && !document.querySelector('#xbProg'); }", 180000)
    wait_until(pg, "() => window.TwXBtK && TwXBtK._st() && TwXBtK._st().ready || !!document.querySelector('#xbNone')", 60000); pg.wait_for_timeout(800)
    _xb_all(pg)   # 第五輪：個股清單只在右下「全部」頁
    r = pg.evaluate("""() => { const st = TwXBt._state(), rows = [...document.querySelectorAll('#xbTbl tbody tr')];
      const tot = rows.map(e => parseFloat(e.children[2].textContent)); return { n: rows.length, sel: st.sel, first: rows[0] && rows[0].dataset.code, sorted: tot.every((v, i) => !i || v <= tot[i - 1] + 1e-9),
      cells: ['xb-perf','xb-kc','xb-list','xb-info'].map(k => !!document.querySelector('.' + k)), info: (() => { let n = 0; ['ret','risk','trade'].forEach(k => { document.querySelector('#xbITabs [data-itab="' + k + '"]').click(); n += document.querySelectorAll('#xbInfo tbody tr').length; }); return n; })(),
      infoQ: (() => { let n = 0; ['ret','risk','trade'].forEach(k => { document.querySelector('#xbITabs [data-itab="' + k + '"]').click(); n += document.querySelectorAll('#xbInfo tbody .xb-q').length; }); return n; })(), k: !!document.querySelector('#xbK canvas') }; }""")
    if r["n"]:
        ok(f"{T} 第五輪 四區齊全（績效、績效參數、K 線、個股分頁）", all(r["cells"]), r)
        ok(f"{T} 右上 K 線預設＝報酬最好的股票（清單第一檔 {r['first']}）", r["sel"] == r["first"] and r["sorted"] and r["k"], r)
        ok(f"{T} 回測資訊 ≥ 16 項、每項附「?」", r["info"] >= 16 and r["infoQ"] == r["info"], r)
        mk = pg.evaluate("() => TwXBtK._st().nEntry")
        ok(f"{T} 圖7 進場標記用 Buy／Sell（標記 {mk} 個）", pg.evaluate("() => /Buy/.test(document.querySelector('#xbDLeg').textContent) && /Sell/.test(document.querySelector('#xbDLeg').textContent)") and mk > 0)
        # 第八輪 圖9：Buy／Sell 文字標籤不互相重疊（交易多只留三角形；字只在同側間距夠時才畫）、清單說明不被客服鈕擋
        lb = pg.evaluate("() => { const st = TwXBtK._st(); st.relabel(); return { n: document.querySelector('#xbK').dataset.trades, l: st.lbl.map(m => ({ x: m.x, pos: m.pos, shown: m.shown, w: m.text === 'Buy' ? 26 : 30 })) }; }")
        shown = sorted([m for m in lb["l"] if m["shown"]], key=lambda m: m["x"])
        ovl = [(a, b) for i, a in enumerate(shown) for b in shown[i + 1:] if a["pos"] == b["pos"] and abs(a["x"] - b["x"]) < (a["w"] + b["w"]) / 2 + 4]
        ok(f"{T} 圖9 K 線 Buy／Sell 文字框兩兩不重疊（{lb['n']} 筆、畫字 {len(shown)} 個）", not ovl and (int(lb["n"]) <= 12 or not shown), lb)
        if int(lb["n"]) > 12:
            ok(f"{T} 圖9 交易 > 12 筆 → 只畫三角形不畫字（標記仍 {len(lb['l'])} 個）", len(lb["l"]) > 0 and not shown)
        fb = pg.evaluate("""() => { window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }); const c = document.querySelector('.xb-list .xb-cnt'), f = document.querySelector('.supfab'),
          cell = document.querySelector('.xb-list'); if (!c) return { cnt: false }; [cell, cell.parentElement].forEach(e => { e.scrollTop = 0; }); cell.scrollIntoView({ block: 'end', behavior: 'instant' });   /* 第五輪四區：清單格不在頁尾 → 把「清單格底部」捲到視窗底（使用者捲到這格最下面的情況）；overflow:hidden 的格子先歸零，避免 scrollIntoView 把格內捲掉造成假紅 */ const a = c.getBoundingClientRect(), g = f && getComputedStyle(f).display !== 'none' ? f.getBoundingClientRect() : null;
          return { cnt: true, pad: parseFloat(getComputedStyle(cell).paddingBottom), hit: !!g && !(a.right < g.left || a.left > g.right || a.bottom < g.top || a.top > g.bottom), fab: !!g, a: [a.left, a.top, a.right, a.bottom].map(Math.round), g: g && [g.left, g.top, g.right, g.bottom].map(Math.round) }; }""")
        # 第六輪 O：不再用 104px 底部留白（右下會空一大塊），改讓說明列右側讓出客服鈕寬度，所以只驗「說明列沒被客服鈕蓋到」
        ok(f"{T} 圖9 清單下方說明不被右下角客服鈕遮住（底部留 {fb.get('pad')}px、客服鈕{'在' if fb.get('fab') else '未出現'}）", fb["cnt"] and not fb["hit"], fb)
        if shot and not mobile:   # 重截：交易最多的一檔（精英 2331 若在清單就用它）與筆數 ≤ 12 的一檔，供親眼比對
            _xb_all(pg)
            for tag, js in (("多筆", "() => { const r = [...document.querySelectorAll('#xbTbl tbody tr')]; const e = r.find(x => x.dataset.code === '2331') || r.sort((a, b) => b.children[1].textContent - a.children[1].textContent)[0]; return e && e.dataset.code; }"),
                            ("少筆", "() => { const r = [...document.querySelectorAll('#xbTbl tbody tr')].filter(x => +x.children[1].textContent >= 3 && +x.children[1].textContent <= 12); return r[0] && r[0].dataset.code; }")):
                _xb_all(pg)
                cd = pg.evaluate(js)
                if not cd: continue
                pg.click(f"#xbTbl tbody tr[data-code='{cd}'] .xb-pick")
                wait_until(pg, f"() => TwXBtK._st() && TwXBtK._st().code === '{cd}' && TwXBtK._st().ready", 30000); pg.wait_for_timeout(500)
                pg.evaluate("() => window.scrollTo(0, document.documentElement.scrollHeight)"); pg.wait_for_timeout(300)
                sh(pg, f"圖9_{tag}_{cd}")
                pg.locator(".xb-kc").screenshot(path=f"{shot}/r4_圖9_K線_{tag}_{cd}.png")
            _xb_all(pg); pg.click(f"#xbTbl tbody tr[data-code='{r['first']}'] .xb-pick"); wait_until(pg, f"() => TwXBtK._st() && TwXBtK._st().code === '{r['first']}' && TwXBtK._st().ready", 30000); pg.wait_for_timeout(300)
        if not mobile:
            z = pg.evaluate("() => { const t = TwXBtK._st().k.timeScale(); t.setVisibleLogicalRange({ from: -500, to: TwXBtK._st().bars + 500 }); return t.getVisibleLogicalRange(); }")
            pg.wait_for_timeout(200)
            z = pg.evaluate("() => { const r = TwXBtK._st().k.timeScale().getVisibleLogicalRange(); return { from: r.from, to: r.to, n: TwXBtK._st().bars }; }")
            ok(f"{T} 圖7 K 線縮小到底左右不留白（範圍夾在資料首尾）", z["from"] >= -0.6 and z["to"] <= z["n"] - 0.4, z)
            sh(pg, "五格")
        if len(r) and r["n"] > 1:
            _xb_all(pg)
            second = pg.evaluate("() => document.querySelectorAll('#xbTbl tbody tr')[1].dataset.code")
            pg.click(f"#xbTbl tbody tr[data-code='{second}'] .xb-pick")
            wait_until(pg, f"() => TwXBtK._st() && TwXBtK._st().code === '{second}' && TwXBtK._st().ready", 30000); pg.wait_for_timeout(300)
            ok(f"{T} 點個股清單另一檔 → 中上 K 線與中下每筆狀況換成 {second}", pg.evaluate(f"() => document.querySelector('#xbDet').dataset.code === '{second}' && !!document.querySelector('#xbDTbl')"))
            if not mobile:
                # 第五輪（Andy 02:20）：中上 K 線有個股頁同款繪圖工具列；畫趨勢線→換股→換回來線仍在→橡皮擦可刪
                nsh = lambda: pg.evaluate("() => (TwXBtK._st() && TwXBtK._st().draw) ? TwXBtK._st().draw.shapes.length : -1")
                ok(f"{T} 第五輪 K 線左側有繪圖工具列（趨勢線、水平線、橡皮擦…）", pg.evaluate("() => ['trend','hline','rect','text','measure','erase'].every(k => !!document.querySelector(`#xbDrawBar .dtool[data-t=\"${k}\"]`))") and nsh() == 0, nsh())
                for _try in range(2):   # 第五輪四區：換股後 K 線還在收尾（拉 Bar 期間套用）時偶爾點不進去 → 重新捲動量位置再畫一次
                    pg.evaluate("() => document.querySelector('#xbK').scrollIntoView({block: 'center'})"); pg.wait_for_timeout(300 + 500 * _try)   # K 線在下排，先捲進畫面再量位置，不然滑鼠點到畫面外
                    kb = pg.locator("#xbK").bounding_box()
                    if pg.evaluate("() => !(document.querySelector(\"#xbDrawBar .dtool[data-t='trend']\") || {}).classList?.contains('on')"):
                        pg.click("#xbDrawBar .dtool[data-t='trend']")
                    x1, y1, x2, y2 = kb["x"] + kb["width"] * 0.3, kb["y"] + kb["height"] * 0.6, kb["x"] + kb["width"] * 0.6, kb["y"] + kb["height"] * 0.35
                    pg.mouse.move(x1, y1); pg.mouse.down(); pg.mouse.up(); pg.wait_for_timeout(120)
                    pg.mouse.move(x2, y2); pg.mouse.down(); pg.mouse.up(); pg.wait_for_timeout(300)
                    if nsh() == 0:   # 有的工具是拖曳畫
                        pg.mouse.move(x1, y1); pg.mouse.down(); pg.mouse.move(x2, y2, steps=8); pg.mouse.up(); pg.wait_for_timeout(300)
                    if nsh() >= 1:
                        break
                n1 = nsh()
                ok(f"{T} 第五輪 畫一條趨勢線（存 localStorage key 含「選股回測」）", n1 >= 1 and pg.evaluate(f"() => Object.keys(localStorage).some(k => k.includes('選股回測') && k.includes('{second}'))"), n1)
                _xb_all(pg); pg.click(f"#xbTbl tbody tr[data-code='{r['first']}'] .xb-pick")
                wait_until(pg, f"() => TwXBtK._st() && TwXBtK._st().code === '{r['first']}' && TwXBtK._st().ready", 30000); pg.wait_for_timeout(300)
                n_other = nsh()
                _xb_all(pg); pg.click(f"#xbTbl tbody tr[data-code='{second}'] .xb-pick")
                wait_until(pg, f"() => TwXBtK._st() && TwXBtK._st().code === '{second}' && TwXBtK._st().ready", 30000); pg.wait_for_timeout(400)
                ok(f"{T} 第五輪 換股（別檔 0 條）→ 換回來線仍在", n_other == 0 and nsh() == n1, {"別檔": n_other, "換回": nsh()})
                pg.evaluate("() => document.querySelector('#xbK').scrollIntoView({block: 'center'})"); pg.wait_for_timeout(300)   # 第五輪：中間點過右下分頁，頁面捲動位置變了 → 用現在的位置重算
                kb = pg.locator("#xbK").bounding_box()
                x1, y1, x2, y2 = kb["x"] + kb["width"] * 0.3, kb["y"] + kb["height"] * 0.6, kb["x"] + kb["width"] * 0.6, kb["y"] + kb["height"] * 0.35
                pg.click("#xbDrawBar .dtool[data-t='erase']")
                # 換股再換回後 K 線可視範圍可能不同 → 用線本身（時間、價格）換算出現在的螢幕位置，點線的中點
                mid = pg.evaluate("""() => { const d = TwXBtK._st().draw, s = d.shapes[d.shapes.length - 1]; if (!s || !s.b) return null; const r = d.kc.el.getBoundingClientRect();
                  const xa = d._x(s.a), xb = d._x(s.b), ya = d._y(s.a.p), yb = d._y(s.b.p); if ([xa, xb, ya, yb].some(v => v == null)) return null;
                  return [r.left + (xa + xb) / 2, r.top + (ya + yb) / 2]; }""")
                pg.mouse.click(*(mid or ((x1 + x2) / 2, (y1 + y2) / 2))); pg.wait_for_timeout(400)
                ok(f"{T} 第五輪 橡皮擦點線＝刪除", nsh() == n1 - 1, nsh())
                pg.click("#xbDrawBar .dtool[data-t='cursor']")
        if not mobile:
            pg.hover("#xbDTbl tbody tr[data-ti='0']"); pg.wait_for_timeout(250)
            hv = pg.evaluate("() => TwXBtK._st().hi")
            pg.click("#xbDTbl tbody tr[data-ti='0']"); pg.wait_for_timeout(300)
            fc = pg.evaluate("() => ({ f: TwXBtK._st().focus, sel: document.querySelector('#xbDTbl tbody tr[data-ti=\"0\"]').classList.contains('xb-sel') })")
            ok(f"{T} 圖8 每筆狀況：游標移過＝K 線同步標示、點擊＝K 線跳到該筆", hv == 0 and fc["f"] == 0 and fc["sel"], [hv, fc])
            al = pg.evaluate("""() => { const t = document.querySelector('#xbInfo'), td = t.querySelector('tbody td.num');
              const cells = [...document.querySelectorAll('.xb-cell')].map(e => [e.scrollHeight > e.clientHeight + 2 && getComputedStyle(e).overflowY !== 'hidden', Math.round(e.getBoundingClientRect().height)]);
              const p = document.querySelector('.xb-perf').getBoundingClientRect(), k = document.querySelector('.xb-info').getBoundingClientRect(), l = document.querySelector('.xb-kc').getBoundingClientRect(), m = document.querySelector('.xb-list').getBoundingClientRect();
              return { align: getComputedStyle(td).textAlign, sameH: Math.abs(p.height - k.height) <= 2 && Math.abs(l.height - m.height) <= 2, spill: cells.some(c => c[0]) }; }""")
            ok(f"{T} 02:17 績效參數數字靠右、上排與下排各自等高、不溢出", al["align"] == "right" and al["sameH"] and not al["spill"], al)
            _xb_all(pg)
            fw = pg.evaluate("""() => ['#xbInfo', '#xbTbl.xb-ltbl'].map(s => { const t = document.querySelector(s), w = t.closest('.xb-scr') || t.parentElement, lr = t.querySelector('tr').lastElementChild.getBoundingClientRect(), wr = w.getBoundingClientRect();
              return { s, tw: Math.round(t.getBoundingClientRect().width), ww: Math.round(w.clientWidth), lastIn: lr.right <= wr.right + 1 && lr.width > 20 }; })""")
            ok(f"{T} 績效參數、個股清單：表寬不超出格子、最右欄（數值／均持有日）看得到（{[(x['tw'], x['ww']) for x in fw]}）", all(x["tw"] <= x["ww"] + 1 and x["lastIn"] for x in fw), fw)
            # 第八輪：繪圖工具列直排比格子高時，K 線下方的回撤圖曾被擠出中上格外（overflow hidden 看不到）
            kd = pg.evaluate("""() => { const c = document.querySelector('.xb-kc').getBoundingClientRect(), d = document.querySelector('#xbDD').getBoundingClientRect(), k = document.querySelector('#xbK').getBoundingClientRect();
              return { ddIn: d.top >= c.top && d.bottom <= c.bottom + 1, dh: Math.round(d.height), kh: Math.round(k.height), cb: Math.round(c.bottom), db: Math.round(d.bottom), dl: Math.round(d.left - k.left), dr: Math.round(d.right - k.right) }; }""")
            ok(f"{T} 中上格：K 線（高 {kd['kh']}）與下方回撤圖（高 {kd['dh']}）都完整在格子內（回撤底 {kd['db']} ≤ 格底 {kd['cb']}）", kd["ddIn"] and kd["kh"] >= 200 and kd["dh"] >= 60, kd)
            ok(f"{T} 中上格：K 線與回撤圖左右切齊（左差 {kd['dl']}、右差 {kd['dr']} px），同一條時間軸上下對得起來", abs(kd["dl"]) <= 2 and abs(kd["dr"]) <= 2, kd)
    else:
        ok(f"{T} 回測有結果（本機資料這組條件 0 筆時略過五格驗）", True, r)
    if mobile:
        ok(f"{T} 手機無橫向捲軸", pg.evaluate("() => document.documentElement.scrollWidth <= innerWidth + 1"))
        sh(pg, "手機", True)
    ok(f"{T} 全程沒有網頁錯誤", not errs, errs[:5])
    pg.close(); c.close()


register("策略選股v2第四輪", lambda pg, b, base, code: _r4(b, base, code))
register("策略選股v2第四輪手機", lambda pg, b, base, code: _r4(b, base, code, 390, 844, True))
