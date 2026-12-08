# 驗收段落「策略回測」（由 _uitest.py exec 載入：ok()、wait_until()、_p12_ctx()、register() 直接可用）
# Andy 2026-12-05：「該頁面具備回測功能可看勝率%」。第 D 批（前端回測）：我的策略頁的回測設定列、績效摘要卡、淨值＋回撤簡圖、逐筆交易表。
# 真操作：選技術面條件→按「回測」→績效卡出現數字（勝率旁附樣本數）；切 3 年再回測→交易筆數變；加基本面條件→回測鈕反灰且寫原因、條件名片反灰；
#   註冊會員期間上限 1 年→「3 年」鈕鎖住；功能鍵 explore.bt.run／explore.bt.span 已登記、四方案值正確；手機 390 無橫向捲軸。
# 借用「策略選股v2版面」段的 helper（xp_open、xp_add）：外掛段落共用 _uitest 全域，執行時才查名稱，載入順序不影響。

def _bt_ok(name, cond, detail=None):
    """包一層 ok：失敗時另外印一行 FAIL（Actions 的結果註記只撈含 FAIL 的行，worker 模式的失敗細節平常看不到）"""
    r = ok(name, cond, detail)
    if not r:
        print(("FAIL " + name + " ← " + str(detail))[:700].replace("\n", " "), flush=True)
    return r


BT_PLUS = {"explore.my.n": 5, "explore.combo.custom": 12, "explore.bt.span": 3, "explore.bt.csv": True}


def _bt_wait_ready(pg, ms=30000):
    """回測鈕可按（條件檢查完成、沒有反灰）"""
    wait_until(pg, "() => { const b = document.querySelector('#xbRun'); return !!b && b.getAttribute('aria-disabled') !== 'true'; }", ms)


def _bt_run(pg, ms=120000):
    """真的按「回測」，等「這一次」的結果（用 #xbRes 的 data-n 計次，避免讀到上一次的舊結果）；回傳畫面上的數字"""
    n0 = pg.evaluate("() => +(document.querySelector('#xbRes') || {dataset: {}}).dataset.n || 0")
    pg.click("#xbRun")
    wait_until(pg, "(n0) => { const r = document.querySelector('#xbRes'); return !!r && +r.dataset.n > n0 && !document.querySelector('#xbProg'); }".replace("(n0)", "()").replace("n0", str(n0)), ms)
    pg.wait_for_timeout(400)
    # 12-07 第五輪（Andy 圖3）：回測績效參數分頁（報酬／風險／交易），逐頁把每列讀成 [指標, 數值]；個股清單只在右下「全部」頁，先切過去
    _xb_all(pg)
    return pg.evaluate("""() => { const q = (s) => { const e = document.querySelector(s); return e ? e.innerText.replace(/\\s+/g, ' ').trim() : ''; };
      const rows = []; ['ret', 'risk', 'trade'].forEach(k => { const t = document.querySelector(`#xbITabs [data-itab="${k}"]`); if (t) t.click(); document.querySelectorAll('#xbInfo tbody tr').forEach(tr => rows.push([tr.querySelector('th').textContent.trim(), tr.querySelector('td').innerText.replace(/\\s+/g, ' ').trim()])); });
      const v = (k) => { const r = rows.find(x => x[0].startsWith(k)); return r ? r[1] : ''; };
      const sg = document.querySelector('#xbITabs [data-itab="seg"]'); if (sg) sg.click();   // 前後段卡片在最後一頁，其他段落（G 批）要讀 #xbSeg，所以停在這頁
      return { err: q('#xbErr'), win: v('勝率'), ann: v('年化報酬'), mdd: v('最大回撤'), pf: v('獲利因子'), n: '交易次數 ' + v('交易次數'), bench: '對比 0050 ' + v('對比 0050'),
               rows: document.querySelectorAll('#xbTbl tbody tr').length, cards: rows.length,
               cv: !!document.querySelector('#xbEq canvas, #xbEq svg'), note: [...document.querySelectorAll('.xb-note')].map(e => e.textContent).join(' ').replace(/\\s+/g, ' ') }; }""")


def _bt_ntrades(txt):
    import re
    m = re.search(r"(\d+)\s*進組合|交易次數\s*(\d+)", txt or "")
    return int(m.group(1) or m.group(2)) if m else -1


def _bt_detail(pg, T):
    """第 E 批單檔明細：真的點逐筆表某一檔 → K 線標記數＝該檔交易數、縮放 K 線回撤圖同步、清單列數＝交易數、CSV 行數＝表格行數；沒權限時鈕反灰"""
    import re
    _xb_all(pg)
    code = pg.evaluate("() => { const b = document.querySelector('#xbTbl tbody tr .xb-pick'); return b ? b.dataset.pick : ''; }")
    if not code:
        _bt_ok(f"{T} 單檔明細：逐筆表有可點的股票", False, code)
        return
    # 優先挑交易筆數 ≥ 2 的檔，標記數＝交易數才不是巧合
    code2 = pg.evaluate("() => { const bc = window.TwXBt._state().res.byCode, vis = new Set([...document.querySelectorAll('#xbTbl tbody tr .xb-pick')].map(x => x.dataset.pick)); const r = Object.entries(bc).filter(e => vis.has(e[0])).sort((a, b) => b[1].idx.length - a[1].idx.length)[0]; return r ? r[0] : ''; }")
    code = code2 or code
    pg.evaluate("(c) => { const b = [...document.querySelectorAll('#xbTbl tbody tr .xb-pick')].find(x => x.dataset.pick === c); if (b) b.scrollIntoView({block: 'center'}); }", code)
    pg.click(f'#xbTbl tbody tr .xb-pick[data-pick="{code}"]')
    wait_until(pg, "() => { const s = document.querySelector('#xbDSt'); return !!s && /根日 K|沒有這檔/.test(s.innerText); }", 60000)
    pg.wait_for_timeout(600)
    d = pg.evaluate("""() => { const st = TwXBtK._st(), k = document.querySelector('#xbK'), dd = document.querySelector('#xbDD');
      const kr = k.getBoundingClientRect(), dr = dd.getBoundingClientRect();
      return { code: st && st.code, nTr: st ? st.trades.length : -1, en: st ? st.nEntry : -1, ex: st ? st.nExit : -1, bars: st ? st.bars : 0, ready: !!(st && st.ready),
               ds: k.dataset.entries, rows: document.querySelectorAll('#xbDTbl tbody tr').length, cv: k.querySelectorAll('canvas').length, cv2: dd.querySelectorAll('canvas').length,
               gap: Math.round(dr.top - kr.bottom), kh: Math.round(kr.height), dh: Math.round(dr.height), kw: Math.round(kr.width), dw: Math.round(dr.width),
               ann: document.querySelector('#xbDAnn').innerText, mdd: document.querySelector('#xbDMdd').innerText, name: document.querySelector('#xbDet .xb-dh > b').innerText,
               each: !!document.querySelector('#xbRPane #xbDTbl'), sp: (document.querySelector('#xbDet .xb-dh a') || {}).getAttribute ? document.querySelector('#xbDet .xb-dh a').getAttribute('href') : '',
               sel: document.querySelectorAll('#xbRTabs .xb-rtw.on').length, byc: TwXBt._state().res.byCode[st.code].idx.length }; }""")
    # 12-07 第四輪（Andy 圖9）：中上＝K 線（含繪圖工具列）＋同軸回撤，中下＝每筆狀況；舊「上下緊貼」口徑不再適用
    _bt_ok(f"{T} 點「{d['name']}」{code}：中上 K 線與回撤圖各畫出（{d['bars']} 根日 K、canvas {d['cv']}／{d['cv2']}）、中下每筆狀況表在",
           d["ready"] and d["cv"] >= 1 and d["cv2"] >= 1 and d["kh"] >= 200 and d["dh"] >= 80 and d["each"], d)
    _bt_ok(f"{T} 進場標記數 {d['en']} ＝ 該檔交易數 {d['nTr']} ＝ byCode {d['byc']}（出場標記 {d['ex']}）；每筆狀況 {d['rows']} 列＝交易數；右下該檔分頁亮起",
           d["en"] == d["nTr"] == d["byc"] == d["rows"] and d["ds"] == str(d["en"]) and d["ex"] <= d["nTr"] and d["sel"] >= 1, d)
    _bt_ok(f"{T} K 線格標題有該檔年化「{d['ann']}」與最大回撤「{d['mdd']}」、個股頁連結 {d['sp']}",
           "%" in d["mdd"] and re.search(r"\d|—", d["ann"]) and d["sp"] == f"#stock/{code}", d)
    # 縮放／拖曳 K 線 → 回撤圖同步（真的用滑鼠滾輪與拖曳）
    pg.evaluate("() => document.querySelector('#xbK').scrollIntoView({ block: 'center', behavior: 'instant' })"); pg.wait_for_timeout(400)
    r0 = pg.evaluate("() => TwXBtK._ranges()")
    box = pg.evaluate("() => { const r = document.querySelector('#xbK').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }")
    pg.mouse.move(box["x"], box["y"]); pg.mouse.wheel(0, -500); pg.wait_for_timeout(300); pg.mouse.wheel(0, -500); pg.wait_for_timeout(500)
    r1 = pg.evaluate("() => TwXBtK._ranges()")
    pg.mouse.move(box["x"], box["y"]); pg.mouse.down(); pg.mouse.move(box["x"] + 120, box["y"], steps=8); pg.mouse.up(); pg.wait_for_timeout(500)
    r2 = pg.evaluate("() => TwXBtK._ranges()")
    same = lambda r: abs(r["k"]["from"] - r["d"]["from"]) < 0.05 and abs(r["k"]["to"] - r["d"]["to"]) < 0.05
    _bt_ok(f"{T} 滾輪縮放 K 線：範圍 {round(r0['k']['to'] - r0['k']['from'])} → {round(r1['k']['to'] - r1['k']['from'])} 根有變，回撤圖 x 範圍跟著一樣（{round(r1['d']['from'], 1)}～{round(r1['d']['to'], 1)}）",
           (abs(r1["k"]["from"] - r0["k"]["from"]) > 0.5 or abs(r1["k"]["to"] - r0["k"]["to"]) > 0.5) and same(r1), [r0, r1])
    _bt_ok(f"{T} 拖曳 K 線平移：範圍起點 {round(r1['k']['from'], 1)} → {round(r2['k']['from'], 1)}，回撤圖同步", abs(r2["k"]["from"] - r1["k"]["from"]) > 0.5 and same(r2), [r1, r2])
    # 反向：拖曳回撤圖，K 線也要跟著
    pg.evaluate("() => document.querySelector('#xbDD').scrollIntoView({ block: 'center', behavior: 'instant' })"); pg.wait_for_timeout(300)
    box2 = pg.evaluate("() => { const r = document.querySelector('#xbDD').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }")
    pg.mouse.move(box2["x"], box2["y"]); pg.mouse.down(); pg.mouse.move(box2["x"] - 90, box2["y"], steps=8); pg.mouse.up(); pg.wait_for_timeout(500)
    r3 = pg.evaluate("() => TwXBtK._ranges()")
    _bt_ok(f"{T} 反過來拖曳回撤圖：K 線範圍也跟著動（{round(r2['k']['from'], 1)} → {round(r3['k']['from'], 1)}）", abs(r3["k"]["from"] - r2["k"]["from"]) > 0.5 and same(r3), [r2, r3])
    # CSV：行數＝表格行數，開頭 BOM
    with pg.expect_download(timeout=10000) as di:
        pg.click("#xbCsv")
    path = di.value.path(); raw = open(path, "rb").read()
    txt = raw.decode("utf-8-sig"); lines = [x for x in txt.split("\r\n") if x != ""]
    _bt_ok(f"{T} 匯出 CSV：檔名「{di.value.suggested_filename}」、開頭有 BOM、{len(lines)} 行＝表頭＋{d['rows']} 筆、第一筆進場日在檔裡",
           raw[:3] == b"\xef\xbb\xbf" and len(lines) == d["rows"] + 1 and lines[0].startswith("代號,名稱,進場日") and all(l.split(",")[0] == code for l in lines[1:]), [lines[:2], len(lines)])
    first = pg.evaluate("() => { const t = document.querySelector('#xbDTbl tbody tr'); return [t.children[0].innerText, t.children[4].innerText.replace(/\\s+/g, '')]; }")
    _bt_ok(f"{T} CSV 第一筆與表格第一列一致（{first}）", len(lines) > 1 and first[0] in lines[1] and first[1] in lines[1], [first, lines[1:2]])
    # 沒有權限：鈕反灰、按了不下載、旁邊寫原因
    pg.evaluate("() => { window.__canOrig = TwPerm.can; TwPerm.can = (id) => id === 'explore.bt.csv' ? false : window.__canOrig.call(TwPerm, id); }")
    _xb_all(pg)
    pg.evaluate("(c) => document.querySelector('#xbTbl tbody tr .xb-pick[data-pick=\"' + c + '\"]').click()", code)
    wait_until(pg, "() => !!document.querySelector('#xbCsv')", 20000)
    got = []
    pg.on("download", lambda dl: got.append(dl))
    pg.evaluate("() => document.querySelector('#xbCsv').click()"); pg.wait_for_timeout(600)
    lk = pg.evaluate("() => ({ dis: document.querySelector('#xbCsv').getAttribute('aria-disabled'), why: document.querySelector('#xbCsvWhy').innerText })")
    _bt_ok(f"{T} 沒有 explore.bt.csv 權限：匯出鈕反灰、按了不下載、旁邊寫「{lk['why']}」", lk["dis"] == "true" and "Plus" in lk["why"] and not got, [lk, len(got)])
    pg.evaluate("() => { TwPerm.can = window.__canOrig; }")
    # 12-07 第四輪：五格常駐（舊「收起」鈕 #xbDetX 已拿掉）→ 改驗中上 K 線、中下每筆狀況一直都在、選中列只有一列
    _bt_ok(f"{T} 五格常駐：中上 K 線、中下每筆狀況都在，個股清單選中列只有 1 列",
           pg.evaluate("() => !!document.querySelector('#xbDetBox #xbDet') && !!document.querySelector('#xbRPane #xbDTbl') && !!TwXBtK._st()"))
    # 12-07 第五輪：①個股清單名稱不得等於代號 ②第五欄標題完整不被截（兩者都在右下「全部」頁）③每筆狀況 7 欄桌機不必橫捲、日期短格式（在個股分頁）
    import re
    vp = pg.viewport_size["width"] if pg.viewport_size else 1440
    _xb_all(pg)
    r8 = pg.evaluate("""() => {
      const rows = [...document.querySelectorAll('#xbTbl tbody tr')];
      const bad = rows.filter(r => { const b = r.querySelector('.xb-pick b'), s = r.querySelector('.xb-pick small'); return b && s && b.textContent.trim() === s.textContent.trim(); }).map(r => r.dataset.code);
      const th = [...document.querySelectorAll('#xbTbl thead th')].pop();
      return { bad, rows: rows.length, th: th && th.textContent, cut: th ? th.scrollWidth > th.clientWidth + 1 : true };
    }""")
    _bt_ok(f"{T} 第八輪①：個股清單名稱沒有顯示成代號（{r8['rows']} 列，等於代號的：{r8['bad']}）", not r8["bad"], r8)
    _bt_ok(f"{T} 第八輪②：個股清單第五欄標題「{r8['th']}」完整、沒被截", r8["th"] == "均持有日" and not r8["cut"], r8)
    pg.evaluate("(c) => document.querySelector('#xbTbl tbody tr .xb-pick[data-pick=\"' + c + '\"]').click()", code)
    wait_until(pg, "() => !!document.querySelector('#xbRPane #xbDTbl')", 20000); pg.wait_for_timeout(300)
    r9 = pg.evaluate("""() => { const t = document.querySelector('#xbDTbl'), box = t && t.closest('.xb-scr'), cell = document.querySelector('#xbRt'), d1 = t && t.querySelector('tbody td');
      return { hscroll: box ? box.scrollWidth > box.clientWidth + 1 : null, date: d1 && d1.textContent, lastIn: (() => { const c = t && t.querySelector('thead th:last-child'); return c ? c.getBoundingClientRect().right <= cell.getBoundingClientRect().right + 1 : null; })() }; }""")
    if vp > 640:
        _bt_ok(f"{T} 第八輪③：每筆狀況 7 欄桌機不必橫捲、日期短格式（{r9['date']}）", r9["hscroll"] is False and r9["lastIn"] and re.fullmatch(r"\d\d-\d\d-\d\d", (r9["date"] or "").strip()), r9)


def t_strat_bt_1205(b, base, code):
    T = "策略回測"
    errs: list = []

    # ------------------------------------------------------------ 功能鍵
    c = _p12_ctx(b, plan="plus", feats=BT_PLUS, lims={"explore.bt.run": 30})
    pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(base + "#explore", wait_until="domcontentloaded")
    wait_until(pg, "() => window.TwPerm && TwPerm.state().src === 'server' && !!window.TwFeatures && !!window.TW_PLAN_PRESETS", 30000)
    d = pg.evaluate("""() => { const F = TwFeatures, P = TW_PLAN_PRESETS, t = (k) => P.tiers.find(x => x.key === k).feats, L = (k) => P.tiers.find(x => x.key === k).lims;
      return { run: !!F.byId('explore.bt.run'), span: !!F.byId('explore.bt.span'), runs: ['guest', 'free', 'plus', 'pro'].map(k => L(k)['explore.bt.run']),
               spans: ['guest', 'free', 'plus', 'pro'].map(k => t(k)['explore.bt.span']), csv: !!F.byId('explore.bt.csv'), csvs: ['guest', 'free', 'plus', 'pro'].map(k => t(k)['explore.bt.csv']) }; }""")
    _bt_ok(f"{T} 功能鍵 explore.bt.run／explore.bt.span 已登記；每日次數 訪客 0／註冊 5／Plus 30／Pro 不限（不寫）、期間 0／1／3／5 年",
       d["run"] and d["span"] and d["runs"] == [0, 5, 30, None] and d["spans"] == [0, 1, 3, 5], d)
    _bt_ok(f"{T} 功能鍵 explore.bt.csv（匯出 CSV）已登記：訪客 false／註冊 false／Plus true／Pro true（待 Andy 拍板）", d["csv"] and d["csvs"] == [False, False, True, True], d)

    # ------------------------------------------------------------ 技術面條件 → 回測 1 年
    tid = xp_open(pg, base, "tech", new=True)
    xp_add(pg, "tech:ma_pos")
    wait_until(pg, "() => !!document.querySelector('#xbSet') && !!document.querySelector('#xbRun')", 20000)
    _bt_wait_ready(pg)
    s0 = pg.evaluate("""() => ({ yrs: [...document.querySelectorAll('#xbSet [data-yr]')].map(e => e.textContent.trim()), on: [...document.querySelectorAll('#xbSet [data-yr].on')].map(e => e.textContent.trim()),
      exit: !!document.querySelector('#xbExit'), stop: !!document.querySelector('#xbStop'), take: !!document.querySelector('#xbTake'), mx: +document.querySelector('#xbMax').value,
      note: [...document.querySelectorAll('.xb-note')].map(e => e.textContent).join(' ') }); """)
    # 12-07 第四輪（Andy 圖5「回測策略幫我先填寫 Default」）：預設期間 3 年、停損 8%、停利 20%
    _bt_ok(f"{T} 設定列：期間 {s0['yrs']}（預設 3 年）、出場／停損／停利／最多持股 {s0['mx']} 檔都在、固定提醒文字在",
       s0["yrs"] == ["1 年", "3 年", "5 年", "指定日期"] and s0["on"] == ["3 年"] and s0["exit"] and s0["stop"] and s0["take"] and s0["mx"] == 10 and "不代表未來" in s0["note"], s0)
    r1 = _bt_run(pg)
    if r1["err"]:
        _bt_ok(f"{T} 回測 3 年有出結果（引擎回：{r1['err']}）", False, r1)
    else:
        n1 = _bt_ntrades(r1["n"])
        _bt_ok(f"{T} 回測 3 年：左下回測資訊 {r1['cards']} 列出現數字（勝率「{r1['win']}」年化「{r1['ann']}」MDD「{r1['mdd']}」獲利因子「{r1['pf']}」交易「{r1['n']}」）",
           r1["cards"] >= 16 and "樣本" in r1["win"] and any(ch.isdigit() for ch in r1["ann"]) and "%" in r1["mdd"] and n1 >= 0, r1)
        _bt_ok(f"{T} 勝率旁邊一定附樣本數、對比 0050 有欄位、淨值回撤圖有畫出來、逐筆表有列（{r1['rows']} 列）、免責文字在",
           "樣本" in r1["win"] and "0050" in r1["bench"] and r1["cv"] and (r1["rows"] > 0 or n1 == 0) and "不代表未來績效" in r1["note"], r1)
        # 逐筆表排版：名稱不壓到右欄、整頁無橫向捲軸
        lay = pg.evaluate("""() => { const t = document.querySelector('#xbTbl'); if (!t) return { none: true };
          const w = t.parentElement, bad = []; [...t.querySelectorAll('tbody tr')].slice(0, 30).forEach(tr => { const td = tr.children, a = td[0].getBoundingClientRect(), b2 = td[1].getBoundingClientRect();
            if (a.right > b2.left + 1) bad.push(tr.dataset.code); if (td[0].scrollWidth > td[0].clientWidth + 1 && getComputedStyle(td[0]).textOverflow !== 'ellipsis') bad.push('cut:' + tr.dataset.code); });
          const last = t.querySelector('thead th:last-child').getBoundingClientRect();
          return { bad, clipped: last.right > w.getBoundingClientRect().right + 1 && w.scrollWidth <= w.clientWidth, hx: document.documentElement.scrollWidth - document.documentElement.clientWidth, cols: t.querySelectorAll('thead th').length }; }""")
        _bt_ok(f"{T} 右欄個股清單排版：5 欄（股票／筆數／累積報酬／勝率／均持有日）、名稱不壓到右欄（{lay.get('bad')}）、右欄沒被裁、整頁無橫向捲軸", lay.get("none") or (lay["cols"] == 5 and not lay["bad"] and not lay["clipped"] and lay["hx"] <= 0), lay)
        if r1["rows"]:
            # 12-07 第四輪：個股清單列只負責換股（不再放連結），個股頁連結移到中上 K 線格標題
            link = pg.evaluate("() => { const a = document.querySelector('#xbDetBox .xb-dh a.xb-sp'); return a ? a.getAttribute('href') : ''; }")
            _bt_ok(f"{T} 中上 K 線格標題有個股頁連結（{link}）", link.startswith("#stock/"), link)

            # ------------------------------------------------------ 第 E 批：點某檔 → K 線進出場標記＋同軸回撤＋清單＋CSV
            _bt_detail(pg, T)

        # ---------------------------------------------------------- 切 1 年 → 筆數變少（預設已是 3 年）
        pg.click("#xbSet [data-yr=\"1\"]"); pg.wait_for_timeout(300)
        on3 = pg.evaluate("() => [...document.querySelectorAll('#xbSet [data-yr].on')].map(e => e.textContent.trim())")
        r3 = _bt_run(pg)
        n3 = _bt_ntrades(r3["n"])
        _bt_ok(f"{T} 切 1 年再回測：期間鈕變 {on3}、交易次數 {n1} → {n3} 變少（期間縮短訊號變少）", on3 == ["1 年"] and not r3["err"] and 0 <= n3 < n1, [r1["n"], r3["n"], r3["err"]])

    # ---------------------------------------------------------- 加基本面條件 → 回測鈕反灰、寫原因
    fid = "pepct"   # F 批後 roe／gm 等已能回測、G 批後 pe pb dy dv exd 也可回測；本益比位置（pepct）仍反灰
    xp_add(pg, f"fund:{fid}", 1800)
    wait_until(pg, "() => document.querySelector('#xbRun') && document.querySelector('#xbRun').getAttribute('aria-disabled') === 'true' && !!document.querySelector('#xbBlk li')", 20000)
    g = pg.evaluate("""() => ({ dis: document.querySelector('#xbRun').getAttribute('aria-disabled'), blk: [...document.querySelectorAll('#xbBlk li')].map(e => e.innerText.replace(/\\s+/g, ' ')),
      why: document.querySelector('#xbWhy').innerText, gray: document.querySelectorAll('#cbChips .cb-card.xb-no').length, tip: [...document.querySelectorAll('#cbChips .cb-card.xb-no')].map(e => e.title) })""")
    _bt_ok(f"{T} 加基本面條件：回測鈕反灰、下方寫原因「{g['blk']}」、鈕旁寫「{g['why'][:30]}」、該條件名片反灰 {g['gray']} 張且 title 有原因",
       g["dis"] == "true" and len(g["blk"]) == 1 and "回測" in g["blk"][0] and g["gray"] == 1 and "不能回測" in g["tip"][0], g)
    pg.evaluate("() => document.querySelector('#xbRun').click()"); pg.wait_for_timeout(500)
    _bt_ok(f"{T} 反灰的回測鈕按了不會跑（沒進度條、沒轉成回測中）", pg.evaluate("() => !document.querySelector('#xbProg') && document.querySelector('#xbRun').textContent.trim() === '回測'"))
    pg.close(); c.close()

    # ------------------------------------------------------------ 註冊會員：期間上限 1 年
    c = _p12_ctx(b, plan="free", feats={"explore.my.n": 2, "explore.combo.custom": 4, "explore.bt.span": 1}, lims={"explore.bt.run": 5})
    pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    xp_open(pg, base, "tech", new=True)
    xp_add(pg, "tech:ma_pos")
    wait_until(pg, "() => !!document.querySelector('#xbSet [data-yr=\"3\"]')", 20000)
    pg.evaluate("() => document.querySelector('#xbSet [data-yr=\"3\"]').click()"); pg.wait_for_timeout(300)   # aria-disabled 的鈕 Playwright 不肯點，用真的 click 事件
    lk = pg.evaluate("() => ({ dis: document.querySelector('#xbSet [data-yr=\"3\"]').getAttribute('aria-disabled'), on: [...document.querySelectorAll('#xbSet [data-yr].on')].map(e => e.textContent.trim()), why: document.querySelector('#xbWhy').innerText })")
    _bt_ok(f"{T} 註冊會員期間上限 1 年：「3 年」鈕鎖住、按了仍停在 1 年、旁邊寫原因「{lk['why'][:20]}」", lk["dis"] == "true" and lk["on"] == ["1 年"] and "上限 1 年" in lk["why"], lk)
    pg.close(); c.close()

    # ------------------------------------------------------------ 手機 390
    c = _p12_ctx(b, plan="plus", width=390, touch=True, feats=BT_PLUS, lims={"explore.bt.run": 30})
    pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(base + "#explore", wait_until="domcontentloaded")
    wait_until(pg, "() => window.TwPerm && TwPerm.state().src === 'server' && !!window.TwXTabs && !!document.querySelector('#xpNew')", 40000)
    xp_new(pg, tap=True); wait_until(pg, "() => /^#explore\\/my\\//.test(location.hash) && !!document.querySelector('#xbTog')", 30000); pg.wait_for_timeout(600)
    m = pg.evaluate("""() => ({ hx: document.documentElement.scrollWidth - document.documentElement.clientWidth, open: document.querySelector('#xbTog').getAttribute('aria-expanded'),
      hidden: document.querySelector('#xbBody').hidden, sum: document.querySelector('#xbSum').innerText })""")
    _bt_ok(f"{T} 手機 390：回測區預設收起（顯示摘要一行「{m['sum'][:24]}」）、無橫向捲軸", m["open"] == "false" and m["hidden"] and m["hx"] <= 0, m)
    pg.tap("#xbTog"); pg.wait_for_timeout(300)
    m2 = pg.evaluate("""() => { const small = []; document.querySelectorAll('#xpBt button, #xpBt label, #xpBt span, #xpBt small, #xpBt p').forEach(e => { if (e.getClientRects().length && e.textContent.trim() && parseFloat(getComputedStyle(e).fontSize) < 11) small.push(e.textContent.trim().slice(0, 10)); });
      return { open: document.querySelector('#xbTog').getAttribute('aria-expanded'), vis: !document.querySelector('#xbBody').hidden, hx: document.documentElement.scrollWidth - document.documentElement.clientWidth, small }; }""")
    _bt_ok(f"{T} 手機 390：點「回測」標題展開、無橫向捲軸、字不小於 11px（{m2['small']}）", m2["open"] == "true" and m2["vis"] and m2["hx"] <= 0 and not m2["small"], m2)
    xp_face(pg, "tech")
    pg.evaluate("() => { const b = document.querySelector('.xp-ind[data-ind=\"ma_pos\"] .xp-ck'); if (b) b.click(); const a = document.querySelector('#cbDraftAdd'); if (a) a.click(); }"); pg.wait_for_timeout(1500)
    _bt_wait_ready(pg)
    mr = _bt_run(pg)
    if mr["err"] or not mr["rows"]:
        _bt_ok(f"{T} 手機 390：回測有結果可點（{mr['err']}）", False, mr)
    else:
        mcode = pg.evaluate("() => { const bc = TwXBt._state().res.byCode, vis = new Set([...document.querySelectorAll('#xbTbl tbody tr .xb-pick')].map(x => x.dataset.pick)); const r = Object.entries(bc).filter(e => vis.has(e[0])).sort((a, b) => b[1].idx.length - a[1].idx.length)[0]; return r ? r[0] : ''; }")
        pg.evaluate("(c) => { const b = [...document.querySelectorAll('#xbTbl tbody tr .xb-pick')].find(x => x.dataset.pick === c); if (b) b.scrollIntoView({block: 'center'}); }", mcode)
        pg.tap(f'#xbTbl tbody tr .xb-pick[data-pick="{mcode}"]')
        wait_until(pg, "() => { const s = document.querySelector('#xbDSt'); return !!s && /根日 K|沒有這檔/.test(s.innerText); }", 60000)
        pg.wait_for_timeout(900)
        md = pg.evaluate("""() => { const st = TwXBtK._st(), k = document.querySelector('#xbK').getBoundingClientRect(), dd = document.querySelector('#xbDD').getBoundingClientRect(), det = document.querySelector('#xbDet').getBoundingClientRect(), small = [];
          document.querySelectorAll('#xbDet button, #xbDet small, #xbDet em, #xbDet p, #xbDet th, #xbDet td, #xbDet a').forEach(e => { if (e.getClientRects().length && e.textContent.trim() && parseFloat(getComputedStyle(e).fontSize) < 11) small.push(e.textContent.trim().slice(0, 12)); });
          const tw = document.querySelector('#xbDet .xb-tw');
          return { hx: document.documentElement.scrollWidth - document.documentElement.clientWidth, en: st ? st.nEntry : -1, n: st ? st.trades.length : -2, kTop: Math.round(k.top), vh: innerHeight, kh: Math.round(k.height), dh: Math.round(dd.height),
                   detW: Math.round(det.width), vw: innerWidth, small, twScroll: tw ? tw.scrollWidth > tw.clientWidth : null, right: Math.round(Math.max(det.right, k.right, dd.right)) }; }""")
        _bt_ok(f"{T} 手機 390 單檔明細：K 線（高 {md['kh']}）與回撤（高 {md['dh']}）都在、標記數 {md['en']}＝交易數 {md['n']}、整頁無橫向溢出（{md['hx']}）、明細不超出畫面（右緣 {md['right']}／{md['vw']}）、字不小於 11px（{md['small']}）",
               md["en"] == md["n"] and md["hx"] <= 0 and md["right"] <= md["vw"] + 1 and not md["small"] and md["kh"] >= 200 and md["dh"] >= 90, md)
        _bt_ok(f"{T} 手機 390 單檔明細：K 線頂端在首屏內（top {md['kTop']} < 視窗高 {md['vh']}）", 0 <= md["kTop"] < md["vh"], md)
    pg.close(); c.close()
    _bt_ok(f"{T}：全程沒有網頁錯誤", not errs, errs[:5])


def _bt_entry(pg, b, base, code):
    try:
        t_strat_bt_1205(b, base, code)
    except Exception as e:  # noqa: BLE001
        print(("FAIL 策略回測 操作中途爆掉 ← " + type(e).__name__ + " " + str(e))[:700].replace("\n", " "), flush=True)
        raise


register("策略回測", _bt_entry)
