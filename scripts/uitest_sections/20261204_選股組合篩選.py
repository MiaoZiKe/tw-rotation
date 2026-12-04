# 驗收段落「選股組合篩選」（由 _uitest.py exec 載入：ok()、wait_until()、_p12_ctx()、register() 直接可用）
# Andy 2026-12-04：「需要在不同面下方新增一個區塊，所有設定可以一起設定…技術面除了 20MA 以上、KD、RSI 也要金色交叉，
#   並且還可以設定哪個時間週期」「依據我的概念做其他面出來」。
# 真操作：技術面組合區加「站上 MA20（日）」→「KD 黃金交叉（週）」→「RSI(14) ≤ 70（日）」每步家數 ≤ 前一步；改週期為月 → 家數變；
#   基本面「ROE ≥ 10%（近 5 年）」＋「營收年增 > 0（連續 3 個月）」→ 家數變；籌碼面「外資買超（近 5 日）」改成近 20 日 → 家數變；
#   全部清除 → 區塊回空；重整後設定還在（localStorage）；訪客按鈕反灰、註冊 3 條上限；15 分反灰。
import json as _t1204c_json  # noqa: F401


def t_strat_combo_1204(b, base, code):
    T = "選股組合篩選"
    errs: list = []


    def go(pg, h, ready="() => !!document.querySelector('#slCombo .cb-head')"):
        pg.goto(base + h, wait_until="domcontentloaded")
        wait_until(pg, "() => window.TwPerm && TwPerm.state().src === 'server' && !!window.TwQuota && !!window.TwStrat && !!window.TwCombo", 20000)
        wait_until(pg, ready, 40000)
        pg.wait_for_timeout(600)

    cnt = lambda pg: pg.evaluate("() => { const e = document.querySelector('#cbCnt'); return e ? +e.dataset.n : null; }")  # noqa: E731
    fun = lambda pg: pg.evaluate("() => [...document.querySelectorAll('#cbFun li b')].map(e => +e.dataset.n)")  # noqa: E731

    def add(pg, val):
        pg.select_option("#cbAdd", val)
        pg.wait_for_timeout(1500)

    def wait_cnt(pg):
        wait_until(pg, "() => { const e = document.querySelector('#cbCnt'); return !!e && !document.querySelector('#cbRes .cb-v.n .mk[data-x]'); }", 20000)
        pg.wait_for_timeout(500)

    # ------------------------------------------------------------ 技術面
    c = _p12_ctx(b, plan="plus")
    pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.evaluate("() => { try { localStorage.removeItem('tw.explore.combo.v1'); } catch (e) {} }")
    go(pg, "#explore/tech")
    ok(f"{T} 技術面卡片牆下方直接展開「自訂組合篩選」區塊（不是浮層）、標題旁有非推薦名次聲明",
       pg.evaluate("() => { const s = document.querySelector('#slCombo'); return !!s && /自訂組合篩選/.test(s.innerText) && /非推薦名次/.test(s.innerText) && !s.closest('.sl-pop'); }"), None)
    ok(f"{T} 一開始沒有條件 → 區塊是「空」的說明，不留黑方塊", pg.evaluate("() => !!document.querySelector('#cbEmpty') && !document.querySelector('#cbRes table')"), None)
    opts = pg.evaluate("() => [...document.querySelectorAll('#cbAdd option')].map(o => o.value).filter(Boolean)")
    ok(f"{T} 可新增的技術條件包含 MA、KD 交叉、RSI、MACD", {"ma_pos", "kd_cross", "rsi", "macd"} <= set(opts), opts)

    add(pg, "ma_pos")
    wait_cnt(pg)
    n1 = cnt(pg)
    ok(f"{T} 加「收盤站上 MA20（日）」→ 有名單、表格列出公司與每條條件的實際值", n1 and n1 > 50 and pg.locator("#cbRes .cb-t tbody tr").count() >= 10, n1)
    tfs = pg.evaluate("() => [...document.querySelectorAll('.cb-r:nth-child(1) .cb-tf option')].map(o => [o.value, o.disabled, o.textContent])")
    m15 = [t for t in tfs if t[0] == "M15"]
    ok(f"{T} 週期下拉有 15 分／1 小時／4 小時／日／週／月／季／年；15 分反灰並寫明原因", [t[0] for t in tfs] == ["M15", "H1", "H4", "D", "W", "M", "Q", "Y"]
       and m15 and m15[0][1] and "尚未建置" in m15[0][2], tfs)

    add(pg, "kd_cross")
    pg.select_option(".cb-r:nth-child(2) .cb-tf", "W")
    pg.wait_for_timeout(2500); wait_cnt(pg)
    n2 = cnt(pg)
    note = pg.evaluate("() => (document.querySelector('.cb-r:nth-child(2) .cb-note') || {}).textContent || ''")
    ok(f"{T} 再加「KD 黃金交叉」並把週期設成週 → 家數 ≤ 前一步（{n1} → {n2}）、列下提示這個週期最多可用多長的參數", n2 is not None and n2 <= n1 and "週線" in note and "K 棒" in note, [n1, n2, note[:60]])

    add(pg, "rsi")
    pg.wait_for_timeout(800); wait_cnt(pg)
    n3 = cnt(pg)
    ok(f"{T} 再加「RSI ≤ 70（日）」→ 家數 ≤ 前一步（{n2} → {n3}）；累計家數條 {fun(pg)}",
       n3 is not None and n3 <= n2 and fun(pg)[-1] == n3 and fun(pg)[1:] == sorted(fun(pg)[1:], reverse=True), [n2, n3, fun(pg)])
    lab3 = pg.evaluate("() => [...document.querySelectorAll('#cbRes thead th')].slice(4).map(e => e.textContent)")
    ok(f"{T} 結果表每條條件一欄、欄名帶週期：{lab3}", len(lab3) == 3 and "週線" in lab3[1], lab3)
    sty = pg.evaluate("() => { const t = document.querySelector('#cbRes .cb-t'); return t ? [...t.querySelectorAll('tbody tr:first-child td.cb-v')].map(e => e.classList.contains('y')) : []; }")
    ok(f"{T} 第一列每條條件都是 ✓（入選＝全部成立）", sty == [True, True, True], sty)

    # 改週期：把第 1 條（MA20）從日改成月 → 家數變
    pg.select_option(".cb-r:nth-child(1) .cb-tf", "M")
    pg.wait_for_timeout(2500); wait_cnt(pg)
    n4 = cnt(pg)
    ok(f"{T} 把第 1 條週期從日改成月 → 家數變（{n3} → {n4}）", n4 is not None and n4 != n3, [n3, n4])
    # 年 K 不夠長：MA240 在年線顯示 K 棒不足而不是硬算
    pg.select_option(".cb-r:nth-child(1) .cb-tf", "Y"); pg.wait_for_timeout(2500)
    pg.fill(".cb-r:nth-child(1) input[data-k=\"n\"]", "200"); pg.wait_for_timeout(1200)
    short = pg.evaluate("() => document.body.innerText.includes('K 棒不足') || document.querySelectorAll('#cbRes .cb-t tbody tr').length === 0")
    ok(f"{T} 年線設 MA200（年 K 不可能有 200 根）→ 沒有人入選或顯示「K 棒不足」，不硬算", short, None)
    pg.fill(".cb-r:nth-child(1) input[data-k=\"n\"]", "20"); pg.select_option(".cb-r:nth-child(1) .cb-tf", "D"); pg.wait_for_timeout(1500)

    # 重整後設定還在
    stored = pg.evaluate("() => JSON.parse(localStorage.getItem('tw.explore.combo.v1') || 'null')")
    ok(f"{T} 設定存進 localStorage（tw.explore.combo.v1、tech 3 條）", bool(stored) and len((stored.get("faces") or {}).get("tech") or []) == 3, stored and list((stored.get("faces") or {}).keys()))
    pg.reload(wait_until="domcontentloaded"); wait_until(pg, "() => !!document.querySelector('#cbCnt')", 40000); pg.wait_for_timeout(800)
    ok(f"{T} 重新整理後 3 條條件還在", pg.locator("#cbRows .cb-r").count() == 3, pg.locator("#cbRows .cb-r").count())

    # 展開更多
    if pg.locator("#cbMore").count():
        r0 = pg.locator("#cbRes .cb-t tbody tr").count(); pg.click("#cbMore"); pg.wait_for_timeout(500)
        ok(f"{T} 「展開更多」→ 名單變長（{r0} → {pg.locator('#cbRes .cb-t tbody tr').count()}）", pg.locator("#cbRes .cb-t tbody tr").count() > r0, r0)
    # 點公司 → 個股頁
    href = pg.evaluate("() => (document.querySelector('#cbRes .cb-lk') || {}).getAttribute && document.querySelector('#cbRes .cb-lk').getAttribute('href')")
    ok(f"{T} 名單的公司可以點進個股頁（{href}）", bool(href) and href.startswith("#stock/"), href)

    # 刪一條 → 家數放寬；全部清除 → 區塊回空
    pg.click(".cb-r:nth-child(3) .cb-del"); pg.wait_for_timeout(1200)
    ok(f"{T} 刪掉第 3 條 → 剩 2 條", pg.locator("#cbRows .cb-r").count() == 2, None)
    pg.click("#cbClear"); pg.wait_for_timeout(600)
    ok(f"{T} 全部清除 → 區塊回到空狀態、localStorage 也清掉", pg.locator("#cbRows .cb-r").count() == 0 and bool(pg.evaluate("() => !!document.querySelector('#cbEmpty')"))
       and not ((pg.evaluate("() => JSON.parse(localStorage.getItem('tw.explore.combo.v1') || 'null')") or {}).get("faces") or {}).get("tech"), None)

    # 超出範圍的輸入擋下
    add(pg, "rsi")
    pg.fill(".cb-r:nth-child(1) input[data-k=\"n\"]", "1000"); pg.wait_for_timeout(500)
    err = pg.evaluate("() => (document.querySelector('.cb-r:nth-child(1) .cb-err') || {}).textContent || ''")
    ok(f"{T} RSI 週期輸入 1000 → 那一列出現提示「{err}」", "100" in err, err)
    pg.close()

    # ------------------------------------------------------------ 基本面：ROE 近 5 年 ＋ 營收年增連續 3 個月
    pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    go(pg, "#explore/fund")
    add(pg, "roey")
    pg.select_option(".cb-r:nth-child(1) .cb-pd", "5"); pg.wait_for_timeout(1000)
    pers = pg.evaluate("() => [...document.querySelectorAll('.cb-r:nth-child(1) .cb-pd option')].map(o => o.textContent)")
    wait_cnt(pg); f1 = cnt(pg)
    ok(f"{T} 基本面「ROE ≥ 10%（近 5 年每年）」有名單（{f1}）、期間下拉：{pers}", f1 is not None and f1 > 0 and any("近 5 年" in x for x in pers), [f1, pers])
    add(pg, "ryy")
    pg.select_option(".cb-r:nth-child(2) .cb-pd", "3"); pg.wait_for_timeout(1200); wait_cnt(pg)
    f2 = cnt(pg)
    ok(f"{T} 再加「月營收年增 > 0（近 3 個月每月）」→ 家數變且 ≤ 前一步（{f1} → {f2}）", f2 is not None and f2 <= f1 and f2 != f1, [f1, f2])
    pg.select_option(".cb-r:nth-child(1) .cb-agg, .cb-r:nth-child(1) [data-agg]", "avg"); pg.wait_for_timeout(1000); wait_cnt(pg)
    f3 = cnt(pg)
    ok(f"{T} ROE 從「每期都」改「平均」→ 家數 ≥ 原本（{f2} → {f3}）", f3 is not None and f3 >= f2, [f2, f3])
    fixed = pg.evaluate("() => { document.querySelector('#cbAdd').value = 'pe'; document.querySelector('#cbAdd').dispatchEvent(new Event('change', {bubbles: true})); return true; }")
    pg.wait_for_timeout(1200)
    pe_per = pg.evaluate("() => { const s = document.querySelector('.cb-r:nth-child(3) .cb-pd'); return s ? [s.disabled, s.options[0].textContent] : null; }")
    ok(f"{T} 沒有期間可選的欄位（本益比）固定顯示更新頻率且不能改：{pe_per}", bool(pe_per) and pe_per[0] and "最新" in pe_per[1], pe_per)
    pg.screenshot(path="/tmp/claude-0/s/199445659134/scratchpad/strat_combo_fund.png", full_page=False) if False else None
    pg.close()

    # ------------------------------------------------------------ 籌碼面：外資買超 近 5 日 → 近 20 日
    pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    go(pg, "#explore/chip")
    add(pg, "fi")
    pg.select_option(".cb-r:nth-child(1) .cb-pd", "5"); pg.wait_for_timeout(1000); wait_cnt(pg)
    g1 = cnt(pg)
    pg.select_option(".cb-r:nth-child(1) .cb-pd", "20"); pg.wait_for_timeout(1000); wait_cnt(pg)
    g2 = cnt(pg)
    ok(f"{T} 籌碼面「外資買賣超合計 ≥ 1,000 張」近 5 日 → 近 20 日 → 家數變（{g1} → {g2}）", g1 is not None and g2 is not None and g1 != g2, [g1, g2])
    pg.close()

    # ------------------------------------------------------------ 消息面：期間含「未來」且 60 日反灰
    pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    go(pg, "#explore/news")
    add(pg, "cff")
    ps = pg.evaluate("() => [...document.querySelectorAll('.cb-r:nth-child(1) .cb-pd option')].map(o => [o.textContent, o.disabled])")
    ok(f"{T} 消息面「法說會」期間：未來 7／30 日可選、未來 60 日反灰並寫原因：{ps}", len(ps) == 3 and ps[2][1] and not ps[0][1], ps)
    pg.close()
    c.close()

    # ------------------------------------------------------------ 權限：訪客 0（按鈕反灰＋小字）、註冊 3 條
    c = _p12_ctx(b, plan="guest")
    pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    go(pg, "#explore/tech")
    st = pg.evaluate("() => ({ add: document.querySelector('#cbAdd').disabled, from: document.querySelector('#cbFrom').disabled, cap: document.querySelector('#cbCap').textContent, tip: !!document.querySelector('#cbEmpty') })")
    ok(f"{T} 訪客：區塊與說明看得到，「＋新增條件」反灰＋一行小字「{st['cap']}」，不跳卡", st["add"] and st["from"] and "註冊" in st["cap"] and st["tip"], st)
    pg.close(); c.close()
    c = _p12_ctx(b, plan="free")
    pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.evaluate("() => { try { localStorage.removeItem('tw.explore.combo.v1'); } catch (e) {} }")
    go(pg, "#explore/tech")
    for v in ("ma_pos", "rsi", "vol_ratio"):
        pg.select_option("#cbAdd", v); pg.wait_for_timeout(900)
    st = pg.evaluate("() => ({ n: document.querySelectorAll('#cbRows .cb-r').length, add: document.querySelector('#cbAdd').disabled, cap: document.querySelector('#cbCap').textContent, pop: !!document.querySelector('#slPop') })")
    ok(f"{T} 註冊會員 3 條：加滿 3 條後「＋新增條件」反灰＋小字「{st['cap']}」、沒跳卡", st["n"] == 3 and st["add"] and "3" in st["cap"] and not st["pop"], st)
    pg.close(); c.close()
    ok(f"{T}：全程沒有網頁錯誤", not errs, errs[:5])


register("選股組合篩選", lambda pg, b, base, code: t_strat_combo_1204(b, base, code))
