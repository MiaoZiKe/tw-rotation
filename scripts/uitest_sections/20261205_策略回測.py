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


BT_PLUS = {"explore.my.n": 5, "explore.combo.custom": 12, "explore.bt.span": 3}


def _bt_wait_ready(pg, ms=30000):
    """回測鈕可按（條件檢查完成、沒有反灰）"""
    wait_until(pg, "() => { const b = document.querySelector('#xbRun'); return !!b && b.getAttribute('aria-disabled') !== 'true'; }", ms)


def _bt_run(pg, ms=120000):
    """真的按「回測」，等「這一次」的結果（用 #xbRes 的 data-n 計次，避免讀到上一次的舊結果）；回傳畫面上的數字"""
    n0 = pg.evaluate("() => +(document.querySelector('#xbRes') || {dataset: {}}).dataset.n || 0")
    pg.click("#xbRun")
    wait_until(pg, "(n0) => { const r = document.querySelector('#xbRes'); return !!r && +r.dataset.n > n0 && !document.querySelector('#xbProg'); }".replace("(n0)", "()").replace("n0", str(n0)), ms)
    pg.wait_for_timeout(400)
    return pg.evaluate("""() => { const q = (s) => { const e = document.querySelector(s); return e ? e.innerText.replace(/\\s+/g, ' ').trim() : ''; };
      return { err: q('#xbErr'), win: q('#xbWin'), ann: q('#xbAnn'), mdd: q('#xbMdd'), pf: q('#xbPf'), n: q('#xbN'), bench: q('#xbBench'),
               rows: document.querySelectorAll('#xbTbl tbody tr').length, cards: document.querySelectorAll('#xbCards .xb-c').length,
               cv: !!document.querySelector('#xbEq canvas, #xbEq svg'), note: q('.xb-note') }; }""")


def _bt_ntrades(txt):
    import re
    m = re.search(r"(\d+)\s*進組合|交易次數\s*(\d+)", txt or "")
    return int(m.group(1) or m.group(2)) if m else -1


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
               spans: ['guest', 'free', 'plus', 'pro'].map(k => t(k)['explore.bt.span']) }; }""")
    _bt_ok(f"{T} 功能鍵 explore.bt.run／explore.bt.span 已登記；每日次數 訪客 0／註冊 5／Plus 30／Pro 不限（不寫）、期間 0／1／3／5 年",
       d["run"] and d["span"] and d["runs"] == [0, 5, 30, None] and d["spans"] == [0, 1, 3, 5], d)

    # ------------------------------------------------------------ 技術面條件 → 回測 1 年
    tid = xp_open(pg, base, "tech", new=True)
    xp_add(pg, "tech:ma_pos")
    wait_until(pg, "() => !!document.querySelector('#xbSet') && !!document.querySelector('#xbRun')", 20000)
    _bt_wait_ready(pg)
    s0 = pg.evaluate("""() => ({ yrs: [...document.querySelectorAll('#xbSet [data-yr]')].map(e => e.textContent.trim()), on: [...document.querySelectorAll('#xbSet [data-yr].on')].map(e => e.textContent.trim()),
      exit: !!document.querySelector('#xbExit'), stop: !!document.querySelector('#xbStop'), take: !!document.querySelector('#xbTake'), mx: +document.querySelector('#xbMax').value,
      note: document.querySelector('.xb-note').innerText }); """)
    _bt_ok(f"{T} 設定列：期間 {s0['yrs']}（預設 1 年）、出場／停損／停利／最多持股 {s0['mx']} 檔都在、固定提醒文字在",
       s0["yrs"] == ["1 年", "3 年", "5 年", "指定日期"] and s0["on"] == ["1 年"] and s0["exit"] and s0["stop"] and s0["take"] and s0["mx"] == 10 and "不代表未來" in s0["note"], s0)
    r1 = _bt_run(pg)
    if r1["err"]:
        _bt_ok(f"{T} 回測 1 年有出結果（引擎回：{r1['err']}）", False, r1)
    else:
        n1 = _bt_ntrades(r1["n"])
        _bt_ok(f"{T} 回測 1 年：績效卡 6 格出現數字（勝率「{r1['win']}」年化「{r1['ann']}」MDD「{r1['mdd']}」獲利因子「{r1['pf']}」交易「{r1['n']}」）",
           r1["cards"] == 6 and "樣本" in r1["win"] and any(ch.isdigit() for ch in r1["ann"]) and "%" in r1["mdd"] and n1 >= 0, r1)
        _bt_ok(f"{T} 勝率旁邊一定附樣本數、對比 0050 有欄位、淨值回撤圖有畫出來、逐筆表有列（{r1['rows']} 列）、免責文字在",
           "樣本" in r1["win"] and "0050" in r1["bench"] and r1["cv"] and (r1["rows"] > 0 or n1 == 0) and "不構成任何投資建議" in r1["note"], r1)
        # 逐筆表排版：名稱不壓到右欄、整頁無橫向捲軸
        lay = pg.evaluate("""() => { const t = document.querySelector('#xbTbl'); if (!t) return { none: true };
          const w = t.parentElement, bad = []; [...t.querySelectorAll('tbody tr')].slice(0, 30).forEach(tr => { const td = tr.children, a = td[0].getBoundingClientRect(), b2 = td[1].getBoundingClientRect();
            if (a.right > b2.left + 1) bad.push(tr.dataset.code); if (td[0].scrollWidth > td[0].clientWidth + 1 && getComputedStyle(td[0]).textOverflow !== 'ellipsis') bad.push('cut:' + tr.dataset.code); });
          const last = t.querySelector('thead th:last-child').getBoundingClientRect();
          return { bad, clipped: last.right > w.getBoundingClientRect().right + 1 && w.scrollWidth <= w.clientWidth, hx: document.documentElement.scrollWidth - document.documentElement.clientWidth, cols: t.querySelectorAll('thead th').length }; }""")
        _bt_ok(f"{T} 逐筆交易表排版：6 欄、名稱不壓到右欄（{lay.get('bad')}）、右欄沒被裁、整頁無橫向捲軸", lay.get("none") or (lay["cols"] == 6 and not lay["bad"] and not lay["clipped"] and lay["hx"] <= 0), lay)
        if r1["rows"]:
            link = pg.evaluate("() => { const a = document.querySelector('#xbTbl tbody tr a'); return a ? a.getAttribute('href') : ''; }")
            _bt_ok(f"{T} 逐筆表每列的股票能點到個股頁（{link}）", link.startswith("#stock/"), link)

        # ---------------------------------------------------------- 切 3 年 → 筆數變
        pg.click("#xbSet [data-yr=\"3\"]"); pg.wait_for_timeout(300)
        on3 = pg.evaluate("() => [...document.querySelectorAll('#xbSet [data-yr].on')].map(e => e.textContent.trim())")
        r3 = _bt_run(pg)
        n3 = _bt_ntrades(r3["n"])
        _bt_ok(f"{T} 切 3 年再回測：期間鈕變 {on3}、交易次數 {n1} → {n3} 有變（期間拉長訊號變多）", on3 == ["3 年"] and not r3["err"] and n3 > n1, [r1["n"], r3["n"], r3["err"]])

    # ---------------------------------------------------------- 加基本面條件 → 回測鈕反灰、寫原因
    fid = pg.evaluate("() => TwStrat.FIELD_ORDER.fund[0]")
    xp_add(pg, f"fund:{fid}", 1800)
    wait_until(pg, "() => document.querySelector('#xbRun') && document.querySelector('#xbRun').getAttribute('aria-disabled') === 'true' && !!document.querySelector('#xbBlk li')", 20000)
    g = pg.evaluate("""() => ({ dis: document.querySelector('#xbRun').getAttribute('aria-disabled'), blk: [...document.querySelectorAll('#xbBlk li')].map(e => e.innerText.replace(/\\s+/g, ' ')),
      why: document.querySelector('#xbWhy').innerText, gray: document.querySelectorAll('#cbChips .cb-card.xb-no').length, tip: [...document.querySelectorAll('#cbChips .cb-card.xb-no')].map(e => e.title) })""")
    _bt_ok(f"{T} 加基本面條件：回測鈕反灰、下方寫原因「{g['blk']}」、鈕旁寫「{g['why'][:30]}」、該條件名片反灰 {g['gray']} 張且 title 有原因",
       g["dis"] == "true" and len(g["blk"]) == 1 and "歷史資料" in g["blk"][0] and g["gray"] == 1 and "不能回測" in g["tip"][0], g)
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
    pg.tap("#xpNew"); wait_until(pg, "() => /^#explore\\/my\\//.test(location.hash) && !!document.querySelector('#xbTog')", 30000); pg.wait_for_timeout(600)
    m = pg.evaluate("""() => ({ hx: document.documentElement.scrollWidth - document.documentElement.clientWidth, open: document.querySelector('#xbTog').getAttribute('aria-expanded'),
      hidden: document.querySelector('#xbBody').hidden, sum: document.querySelector('#xbSum').innerText })""")
    _bt_ok(f"{T} 手機 390：回測區預設收起（顯示摘要一行「{m['sum'][:24]}」）、無橫向捲軸", m["open"] == "false" and m["hidden"] and m["hx"] <= 0, m)
    pg.tap("#xbTog"); pg.wait_for_timeout(300)
    m2 = pg.evaluate("""() => { const small = []; document.querySelectorAll('#xpBt button, #xpBt label, #xpBt span, #xpBt small, #xpBt p').forEach(e => { if (e.getClientRects().length && e.textContent.trim() && parseFloat(getComputedStyle(e).fontSize) < 11) small.push(e.textContent.trim().slice(0, 10)); });
      return { open: document.querySelector('#xbTog').getAttribute('aria-expanded'), vis: !document.querySelector('#xbBody').hidden, hx: document.documentElement.scrollWidth - document.documentElement.clientWidth, small }; }""")
    _bt_ok(f"{T} 手機 390：點「回測」標題展開、無橫向捲軸、字不小於 11px（{m2['small']}）", m2["open"] == "true" and m2["vis"] and m2["hx"] <= 0 and not m2["small"], m2)
    pg.close(); c.close()
    _bt_ok(f"{T}：全程沒有網頁錯誤", not errs, errs[:5])


def _bt_entry(pg, b, base, code):
    try:
        t_strat_bt_1205(b, base, code)
    except Exception as e:  # noqa: BLE001
        print(("FAIL 策略回測 操作中途爆掉 ← " + type(e).__name__ + " " + str(e))[:700].replace("\n", " "), flush=True)
        raise


register("策略回測", _bt_entry)
