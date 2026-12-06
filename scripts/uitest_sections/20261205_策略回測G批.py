# 驗收段落「策略回測G批」（由 _uitest.py exec 載入）。2026-12-05 G 批前端：
#   pe pb dy dv exd 解除回測反灰（估值旁註「自行計算」、除權息旁註「配股…未做股本調整」）；
#   績效卡下方「前段／後段」兩段分開顯示＋年化差警示旗標（⚠️）、期間不足 180 天不比較、筆數不足顯示「樣本不足」；回測區塊底部法遵小字。
# 真操作：勾估值條件→回測→驗兩段卡；警示旗標分支用 TwXBt._inject 塞人造結果觸發（引擎只在真實資料年化差 >20 個百分點時才會 warn，不能指望剛好遇到）。
# 借用「策略選股v2版面」段的 xp_open、xp_add 與「策略回測」段的 _bt_*（外掛段落共用全域，執行時才查名稱）。

def t_strat_btg_1205(b, base, code):
    T = "策略回測G批"
    errs: list = []
    c = _p12_ctx(b, plan="plus", feats=BT_PLUS, lims={"explore.bt.run": 30})
    pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    xp_open(pg, base, "fund", new=True)
    # 估值條件：不再反灰、旁邊有「本站自算」
    xp_add(pg, "fund:pe")
    wait_until(pg, "() => !!document.querySelector('#xbSet') && !!document.querySelector('#xbRun')", 20000)
    _bt_wait_ready(pg, 40000)
    g = pg.evaluate("() => ({ dis: document.querySelector('#xbRun').getAttribute('aria-disabled'), blk: document.querySelectorAll('#xbBlk li').length, gray: document.querySelectorAll('#cbChips .cb-card.xb-no').length, val: (document.querySelector('#xbValNote') || {}).innerText || '', div: !!document.querySelector('#xbDivNote') })")
    _bt_ok(f"{T} 加「本益比」：回測鈕可按、沒有反灰名片、旁註「自行計算」（{g['val'][:20]}）", g["dis"] != "true" and g["blk"] == 0 and g["gray"] == 0 and "自行計算" in g["val"] and "差異" in g["val"] and not g["div"], g)
    # 殖利率＋距除權息：加上配股註記，仍可回測
    xp_add(pg, "fund:dy")
    xp_add(pg, "news:exd")
    _bt_wait_ready(pg, 40000)
    g2 = pg.evaluate("() => ({ dis: document.querySelector('#xbRun').getAttribute('aria-disabled'), gray: document.querySelectorAll('#cbChips .cb-card.xb-no').length, n: document.querySelectorAll('#cbChips .cb-card').length, div: (document.querySelector('#xbDivNote') || {}).innerText || '' })")
    _bt_ok(f"{T} 再加殖利率、距除權息（共 {g2['n']} 張）：仍可回測、旁註「配股…未做股本調整」", g2["dis"] != "true" and g2["gray"] == 0 and g2["n"] >= 3 and "未做股本調整" in g2["div"], g2)
    # 只留本益比＋殖利率（距除權息「近期無」會讓名單太空）：移除 exd 條件，再真的回測
    pg.evaluate("() => { const cs = [...document.querySelectorAll('#cbChips .cb-card')]; const c = cs[cs.length - 1]; const x = c && c.querySelector('.cb-x'); if (x) x.click(); }")
    pg.wait_for_timeout(1500); _bt_wait_ready(pg, 40000)
    r = _bt_run(pg)
    if r["err"]:
        _bt_ok(f"{T} 估值條件回測有結果（引擎回：{r['err']}）", False, r)
    else:
        sg = pg.evaluate("""() => ({ has: !!document.querySelector('#xbSeg'), cols: document.querySelectorAll('#xbSeg .xb-sg').length,
          txt: (document.querySelector('#xbSeg') || {innerText: ''}).innerText.replace(/\\s+/g, ' '), warn: !!document.querySelector('#xbSegWarn'), short: !!document.querySelector('#xbSegShort') })""")
        _bt_ok(f"{T} 回測後績效卡下方出現前段／後段兩段卡（{sg['cols']} 欄）", sg["has"] and sg["cols"] == 2 and "前段" in sg["txt"] and "後段" in sg["txt"] and "年化" in sg["txt"] and "勝率" in sg["txt"] and "最大回撤" in sg["txt"] and "筆" in sg["txt"], sg)
        _bt_ok(f"{T} 兩段卡下方有「怎麼用」說明、且警示或「期間不足」依真實結果二選一或皆無", "怎麼看" in sg["txt"] and not (sg["warn"] and sg["short"]), sg)
    # 人造結果：警示旗標（年化差大）
    ok_inj = pg.evaluate("""() => {
      const st = window.TwXBt._state(); if (!st.res) return false;
      const res = JSON.parse(JSON.stringify(st.res)); const mk = (a, n, w) => ({ start: '2024-01-02', end: '2025-01-02', days: 366, n_closed: n, win_rate: w, avg_ret: .01, cum_ret: a, annual: a, mdd: -.12 });
      res.summary.split = { cut: '2025-01-02', frac: [2, 3], first: mk(.1, 40, .6), second: mk(.6, 40, .4), comparable: true, gap: .5, warn: true, thin: false, note: 'x' };
      window.TwXBt._inject(res); return true; }""")
    pg.wait_for_timeout(500)
    w = pg.evaluate("() => { const e = document.querySelector('#xbSegWarn'); return { has: !!e, t: e ? e.innerText.replace(/\\s+/g, ' ') : '', ov: document.querySelector('#xbSeg').scrollWidth > document.querySelector('#xbSeg').clientWidth + 1 }; }")
    _bt_ok(f"{T} 人造「年化差 50 個百分點、後段較強」：出現 ⚠️「差異大」警示旗標（不含「過度」字樣）（{w['t'][:30]}）", ok_inj and w["has"] and "⚠️" in w["t"] and "差異大" in w["t"] and "過度" not in w["t"] and "年化 10.0%" in w["t"] and "60.0%" in w["t"] and not w["ov"], w)
    # 人造：後段明顯弱於前段 → 「後段明顯變差」文案
    pg.evaluate("""() => { const st = window.TwXBt._state(); const res = JSON.parse(JSON.stringify(st.res)); const sp = res.summary.split; sp.first.annual = .5; sp.second.annual = -.1; sp.gap = .6; window.TwXBt._inject(res); }""")
    pg.wait_for_timeout(300)
    ww = pg.evaluate("() => (document.querySelector('#xbSegWarn') || {innerText: ''}).innerText")
    _bt_ok(f"{T} 人造「後段年化明顯低於前段」：改用「後段明顯變差」文案", "⚠️" in ww and "後段明顯變差" in ww and "過度" not in ww, ww)
    # 人造：年化差小 → 無旗標
    pg.evaluate("""() => { const st = window.TwXBt._state(); const res = JSON.parse(JSON.stringify(st.res)); res.summary.split.warn = false; res.summary.split.gap = .05; window.TwXBt._inject(res); }""")
    pg.wait_for_timeout(300)
    _bt_ok(f"{T} 人造「年化差小」：沒有警示旗標", pg.evaluate("() => !document.querySelector('#xbSegWarn') && !document.querySelector('#xbSegShort')"))
    # 人造：期間不足 180 天、筆數不足
    pg.evaluate("""() => { const st = window.TwXBt._state(); const res = JSON.parse(JSON.stringify(st.res)); const sp = res.summary.split;
      sp.comparable = false; sp.gap = null; sp.warn = false; sp.thin = true; sp.second.annual = null; sp.second.days = 120; sp.second.n_closed = 4; sp.second.win_rate = null; window.TwXBt._inject(res); }""")
    pg.wait_for_timeout(300)
    s2 = pg.evaluate("() => ({ short: (document.querySelector('#xbSegShort') || {}).innerText || '', thin: !!document.querySelector('#xbSegThin'), seg: document.querySelector('#xbSeg [data-seg=b]').innerText.replace(/\\s+/g, ' ') })")
    _bt_ok(f"{T} 人造「後段 120 天、4 筆」：顯示「期間不足 180 天，不比較」與勝率「樣本不足」", "期間不足 180 天，不比較" in s2["short"] and s2["thin"] and "樣本不足" in s2["seg"], s2)
    # 法遵小字與桌機／手機寬度
    lg = pg.evaluate("() => ({ s: (document.querySelector('#xbShortLegal') || {}).innerText || '', n: (document.querySelector('.xb-note:not(.xb-shortlegal)') || {}).textContent || '', cost: (document.querySelector('#xbCostQ') || {}).title || '', txt: document.querySelector('#v-explore').innerText })")
    # 12-07 第四輪（Andy 圖5「下方文字備註用 ? 表示」）：成本說明收進「回測績效」標題旁「?」#xbCostQ（title＝滑過文字）；完整版法遵收進「回測說明與限制 ?」
    _bt_ok(f"{T} 淨值圖下短版＋「回測說明與限制 ?」完整版法遵字樣；成本說明「?」為「已計入」動態版；畫面不出現「已扣除成本」「過度擬合」", "不代表未來績效" in lg["s"] and "不保證獲利" in lg["n"] and "自行承擔風險" in lg["n"] and "已計入" in lg["cost"] and "手續費" in lg["cost"] and "已扣除成本" not in lg["txt"] and "過度擬合" not in lg["txt"], lg)
    nr = pg.evaluate("() => ({ a: !!document.querySelector('#cbNoRank'), t: (document.querySelector('#cbSub') || {}).innerText || '' })")
    _bt_ok(f"{T} 結果清單標題帶「非推薦名次」與副標", nr["a"] and "不是推薦標的" in nr["t"], nr)
    # 成本說明隨設定動態：人造滑價關閉 → 「未計入滑價」＋「結果較樂觀」
    pg.evaluate("""() => { const st = window.TwXBt._state(); const res = JSON.parse(JSON.stringify(st.res)); res.cfg = Object.assign(res.cfg || {}, { slip: 0, feeDiscount: 0.6 }); window.TwXBt._inject(res); }""")
    pg.wait_for_timeout(300)
    cs = pg.evaluate("() => { const q = document.querySelector('#xbCostQ'); const t = q ? q.title : ''; return { t, opt: /結果較樂觀/.test(t) }; }")
    _bt_ok(f"{T} 滑價關閉＋6 折：「?」成本說明改「未計入滑價」「6 折」並提示結果較樂觀", "未計入滑價" in cs["t"] and "6 折" in cs["t"] and cs["opt"], cs)
    pg.set_viewport_size({"width": 390, "height": 844}); pg.wait_for_timeout(600)
    mo = pg.evaluate("""() => { const d = document.documentElement; const s = document.querySelector('#xbSeg'); const f = (document.querySelector('#xbSeg .xb-sg') || {}).clientWidth || 0;
      return { page: d.scrollWidth <= d.clientWidth + 1, seg: !s || s.scrollWidth <= s.clientWidth + 1, w: f,
        bad: [...document.querySelectorAll('#xbSeg *')].filter(e => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').slice(0, 3).map(e => e.tagName + '.' + e.className + ':' + e.scrollWidth + '>' + e.clientWidth),
        small: [...document.querySelectorAll('#xbSeg *, #xbLegal, #xbCNote *')].filter(e => e.children.length === 0 && e.textContent.trim() && parseFloat(getComputedStyle(e).fontSize) < 11).length }; }""")
    _bt_ok(f"{T} 手機 390：整頁沒有橫向捲軸、兩段卡不被裁、字不小於 11px", mo["page"] and mo["seg"] and mo["small"] == 0, mo)
    pg.close(); c.close()
    _bt_ok(f"{T}：全程沒有網頁錯誤", not errs, errs[:5])


def _btg_entry(pg, b, base, code):
    try:
        t_strat_btg_1205(b, base, code)
    except Exception as e:  # noqa: BLE001
        print(("FAIL 策略回測G批 操作中途爆掉 ← " + type(e).__name__ + " " + str(e))[:700].replace("\n", " "), flush=True)
        raise


register("策略回測G批", _btg_entry)
