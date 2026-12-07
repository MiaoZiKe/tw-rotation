# 驗收段落「選股組合篩選」（由 _uitest.py exec 載入：ok()、wait_until()、_p12_ctx()、register() 直接可用）
# Andy 2026-12-04：「需要在不同面下方新增一個區塊，所有設定可以一起設定…技術面除了 20MA 以上、KD、RSI 也要金色交叉，
#   並且還可以設定哪個時間週期」「依據我的概念做其他面出來」。
# 真操作：技術面組合區加「站上 MA20（日）」→「KD 黃金交叉（週）」→「RSI(14) ≤ 70（日）」每步家數 ≤ 前一步；改週期為月 → 家數變；
#   基本面「ROE ≥ 10%（近 5 年）」＋「營收年增 > 0（連續 3 個月）」→ 家數變；籌碼面「外資買超（近 5 日）」改成近 20 日 → 家數變；
#   全部清除 → 區塊回空；重整後設定還在（localStorage）；訪客按鈕反灰、註冊 3 條上限；15 分反灰。
# ★ 2026-12-05 策略選股 v2：自訂組合搬進「我的策略」頁籤（#explore/my/<id>）。本段保留原本的引擎驗收（字卡、編輯小視窗、期間、通知），
#   入口改成 xp_open()／xp_add()（20261205_策略選股v2版面.py）：真的按「＋」新增頁籤、點面向、點指標按鈕；
#   原本的面向分頁、系統預設／自訂分頁、「＋新增條件」下拉已不存在，對應斷言移到「策略選股v2版面」。
import json as _t1204c_json  # noqa: F401


def t_strat_combo_1204(b, base, code):
    T = "選股組合篩選"
    errs: list = []


    def go(pg, h, ready=None, keep=False):
        """開一個全新（沒條件）的我的策略頁籤並切到 h 指的面向；keep=True 沿用第一個既有頁籤（累計條件數用）"""
        parts = h.split("/")
        face = parts[1] if len(parts) > 2 and parts[1] != "all" else "tech"
        pg.goto(base + "#explore", wait_until="domcontentloaded")
        wait_until(pg, "() => window.TwPerm && TwPerm.state().src === 'server' && !!window.TwXTabs && !!window.TwCombo && !!document.querySelector('#xpNew')", 40000)
        if not keep:
            pg.evaluate("() => TwXTabs.list().slice().forEach(t => TwXTabs.remove(t.id))")
        xp_open(pg, base, face, new=not keep)

    cnt = lambda pg: pg.evaluate("() => { const e = document.querySelector('#cbCnt'); return e ? +e.dataset.n : null; }")  # noqa: E731
    fun = lambda pg: pg.evaluate("() => [...document.querySelectorAll('#cbFun li b')].map(e => +e.dataset.n)")  # noqa: E731

    def add(pg, val):
        xp_add(pg, val, 1500)

    def wait_cnt(pg):
        wait_until(pg, "() => { const e = document.querySelector('#cbCnt'); return !!e && !document.querySelector('#cbRes .cb-v.n .mk[data-x]'); }", 20000)
        pg.wait_for_timeout(500)

    # ------------------------------------------------------------ 技術面（字卡）
    c = _p12_ctx(b, plan="plus", feats=PLUS)
    pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.evaluate("() => { try { localStorage.removeItem('tw.explore.combo.v1'); } catch (e) {} }")
    go(pg, "#explore/tech/custom")
    ok(f"{T} 我的策略頁：組合區直接展開（不是浮層）、主頁卡片牆不在這一頁、有字卡列與全部清除／從策略卡帶入", pg.evaluate("() => { const c = document.querySelector('#slCombo'); return !!c && !document.querySelector('#slGrid') && !c.closest('.sl-pop') && !!c.querySelector('#cbFrom') && !!c.querySelector('#cbClear'); }"), None)
    ok(f"{T} 一開始沒有條件 → 空狀態說明，只有「全部 N 家」起點字卡，不留黑方塊", pg.evaluate("() => !!document.querySelector('#cbEmpty') && !document.querySelector('#cbRes table') && document.querySelectorAll('#cbChips .cb-card').length === 1"), None)
    opts = pg.evaluate("() => [...document.querySelectorAll('.xp-ind')].map(o => o.dataset.ind)")
    ok(f"{T} 技術面可加入的指標包含 MA、KD 交叉、RSI 交叉、MACD 交叉", {"ma_pos", "kd_cross", "rsi", "rsi_cross", "macd_cross"} <= set(opts), opts)
    pool0 = pg.evaluate("() => +document.querySelector('#cbChips .cb-c0 em').dataset.n")

    def edit(i):
        pg.click(f"#cbChips .cb-card[data-i=\"{i}\"] .cb-cbody"); pg.wait_for_timeout(500)

    add(pg, "ma_pos")
    ok(f"{T} 新增條件 → 直接多一張字卡「①」並自動打開編輯小視窗", pg.evaluate("() => document.querySelectorAll('#cbChips .cb-card[data-i]').length === 1 && !document.querySelector('#cbPop').hidden && /MA/.test(document.querySelector('#cbPop').innerText)"), None)
    wait_cnt(pg)
    n1 = cnt(pg)
    # 12-07 第四輪（Andy 圖3 條件清單四欄）：字卡面上只寫簡稱（①MA），完整「站上 MA20｜日」放在字卡 title（滑過看）
    card1 = pg.evaluate("() => { const c = document.querySelector('#cbChips .cb-card[data-i=\"0\"]'); return c.innerText + ' ／ ' + c.querySelector('.cb-cbody').title; }")
    ok(f"{T} 字卡簡稱＋滑過寫「站上 MA20｜日」並顯示剩幾家（{n1}）、結果表有名單", n1 and n1 > 50 and "MA20" in card1 and "日" in card1 and "剩" in card1 and pg.locator("#cbRes .cb-t tbody tr").count() >= 10, card1)
    tfs = pg.evaluate("() => [...document.querySelectorAll('#cbPop .cb-tf option')].map(o => [o.value, o.disabled, o.textContent])")
    ok(f"{T} 編輯小視窗週期下拉有 1 小時／4 小時／日／週／月／季／年（15 分依 Andy 12-04 拿掉）", [t[0] for t in tfs] == ["H1", "H4", "D", "W", "M", "Q", "Y"], tfs)
    pg.click("#cbDone"); pg.wait_for_timeout(300)
    ok(f"{T} 按「完成」→ 編輯小視窗收起", pg.evaluate("() => { const p = document.querySelector('#cbPop'); return p.hidden || p.classList.contains('cb-idle'); }"), None)

    add(pg, "kd_cross")
    pg.select_option("#cbPop .cb-tf", "W")
    pg.wait_for_timeout(2500); wait_cnt(pg)
    n2 = cnt(pg)
    note = pg.evaluate("() => (document.querySelector('#cbPop .cb-note') || {}).textContent || ''")
    ok(f"{T} 再加「KD 黃金交叉」→ 小視窗改週期為週 → 家數 ≤ 前一步（{n1} → {n2}）、提示這個週期最多可用多長的參數", n2 is not None and n2 <= n1 and "週線" in note and "K 棒" in note, [n1, n2, note[:60]])

    add(pg, "rsi_cross")
    pg.wait_for_timeout(800); wait_cnt(pg)
    n3 = cnt(pg)
    labrc = pg.evaluate("() => document.querySelector('#cbPop .cb-rt').innerText")
    chips = pg.evaluate("() => [...document.querySelectorAll('#cbChips .cb-card em')].map(e => +e.dataset.n)")
    ok(f"{T} 再加「RSI 黃金交叉」（預設 RSI 6 穿 12、近 3 日）→ 家數 ≤ 前一步（{n2} → {n3}）；字卡上的累計家數 {chips}、沒有第二排膠囊",
       n3 is not None and n3 <= n2 and "RSI" in labrc and "黃金交叉" in labrc and chips[-1] == n3 and chips[1:] == sorted(chips[1:], reverse=True) and chips[0] >= chips[1]
       and pg.locator("#cbFun").count() == 0, [n2, n3, chips])
    pg.click("#cbDone")
    lab3 = pg.evaluate("() => [...document.querySelectorAll('#cbRes thead th')].slice(4).map(e => e.textContent)")
    ok(f"{T} 結果表每條條件一欄、欄名帶週期：{lab3}", len(lab3) == 3 and "週線" in lab3[1], lab3)
    sty = pg.evaluate("() => { const t = document.querySelector('#cbRes .cb-t'); return t ? [...t.querySelectorAll('tbody tr:first-child td.cb-v')].map(e => e.classList.contains('y')) : []; }")
    ok(f"{T} 第一列每條條件都是 ✓（入選＝全部成立）", sty == [True, True, True], sty)

    # 點字卡再改：第 3 條 RSI 黃金交叉改週線 → 家數變
    edit(2)
    ok(f"{T} 點字卡 → 就地開出編輯小視窗", pg.evaluate("() => !document.querySelector('#cbPop').hidden && /RSI/.test(document.querySelector('#cbPop').innerText)"), None)
    pg.select_option("#cbPop .cb-tf", "W"); pg.wait_for_timeout(2500); wait_cnt(pg)
    n4 = cnt(pg)
    ok(f"{T} RSI 黃金交叉改週線 → 家數變（{n3} → {n4}）", n4 is not None and n4 != n3, [n3, n4])
    pg.fill("#cbPop input[data-k=\"a\"]", "40"); pg.wait_for_timeout(500)
    err_rc = pg.evaluate("() => (document.querySelector('#cbPop .cb-err') || {}).textContent || ''")
    ok(f"{T} RSI 短週期輸入 40（上限 30）→ 提示「{err_rc}」", "30" in err_rc, err_rc)
    pg.fill("#cbPop input[data-k=\"a\"]", "6"); pg.wait_for_timeout(500)
    pg.select_option("#cbPop .cb-tf", "D"); pg.wait_for_timeout(1500)
    # 12-06 第三輪三欄版面起，參數欄是常駐欄（.xp-pane，不是浮動小視窗）：點外面不收，免得改到一半消失；按「完成」才回佔位
    pg.click("#v-explore .sl-head h2"); pg.wait_for_timeout(300)
    ok(f"{T} 參數欄是常駐欄：點外面不會收起（仍在編輯 RSI）", pg.evaluate("() => { const p = document.querySelector('#cbPop'); return !p.hidden && !p.classList.contains('cb-idle') && /RSI/.test(p.innerText) && !!p.closest('.xp-pane'); }"), None)
    pg.click("#cbDone"); pg.wait_for_timeout(300)

    # 第 1 條 MA20 改月 → 家數變
    edit(0); wait_cnt(pg); nb = cnt(pg)
    pg.select_option("#cbPop .cb-tf", "M"); pg.wait_for_timeout(2500); wait_cnt(pg)
    n5 = cnt(pg)
    ok(f"{T} 第 1 條字卡改成月 → 家數變（{nb} → {n5}）、字卡寫「｜月」", n5 is not None and n5 != nb and "月" in pg.evaluate("() => document.querySelector('#cbChips .cb-card[data-i=\"0\"] .cb-cbody').title"), [nb, n5])
    pg.select_option("#cbPop .cb-tf", "Y"); pg.wait_for_timeout(2500)
    pg.fill("#cbPop input[data-k=\"n\"]", "200"); pg.wait_for_timeout(1200)
    short = pg.evaluate("() => document.body.innerText.includes('K 棒不足') || document.querySelectorAll('#cbRes .cb-t tbody tr').length === 0")
    ok(f"{T} 年線設 MA200（年 K 不可能有 200 根）→ 沒有人入選或顯示「K 棒不足」，不硬算", short, None)
    pg.fill("#cbPop input[data-k=\"n\"]", "20"); pg.select_option("#cbPop .cb-tf", "D"); pg.wait_for_timeout(1500)
    pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
    ok(f"{T} 按 Esc → 編輯小視窗收起", pg.evaluate("() => { const p = document.querySelector('#cbPop'); return p.hidden || p.classList.contains('cb-idle'); }"), None)

    stored = pg.evaluate("() => JSON.parse(localStorage.getItem('tw.explore.tabs.v1') || 'null')")
    ok(f"{T} 設定存進 localStorage（tw.explore.tabs.v1、這一頁 3 條）", bool(stored) and len(stored["tabs"][0]["conds"]) == 3, stored)
    pg.reload(wait_until="domcontentloaded"); wait_until(pg, "() => !!document.querySelector('#cbCnt')", 40000); pg.wait_for_timeout(800)
    ok(f"{T} 重新整理後 3 張字卡還在", pg.locator("#cbChips .cb-card[data-i]").count() == 3, pg.locator("#cbChips .cb-card[data-i]").count())
    if pg.locator("#cbMore").count():
        r0 = pg.locator("#cbRes .cb-t tbody tr").count(); pg.click("#cbMore"); pg.wait_for_timeout(500)
        ok(f"{T} 「展開更多」→ 名單變長（{r0} → {pg.locator('#cbRes .cb-t tbody tr').count()}）", pg.locator("#cbRes .cb-t tbody tr").count() > r0, r0)
    href = pg.evaluate("() => (document.querySelector('#cbRes .cb-lk') || {}).getAttribute && document.querySelector('#cbRes .cb-lk').getAttribute('href')")
    ok(f"{T} 名單的公司可以點進個股頁（{href}）", bool(href) and href.startswith("#stock/"), href)

    # ✕ 刪除字卡 → 剩 2 張；全部清除 → 回空
    pg.click("#cbChips .cb-card[data-i=\"2\"] .cb-x"); pg.wait_for_timeout(1200)
    ok(f"{T} 按字卡右上角 ✕ → 刪掉第 3 條、剩 2 張", pg.locator("#cbChips .cb-card[data-i]").count() == 2, None)
    pg.click("#cbClear"); pg.wait_for_timeout(600)
    ok(f"{T} 全部清除 → 區塊回到空狀態、localStorage 也清掉", pg.locator("#cbChips .cb-card[data-i]").count() == 0 and bool(pg.evaluate("() => !!document.querySelector('#cbEmpty')"))
       and not pg.evaluate("() => JSON.parse(localStorage.getItem('tw.explore.tabs.v1') || 'null').tabs[0].conds.length"), None)

    add(pg, "rsi")
    pg.fill("#cbPop input[data-k=\"n\"]", "1000"); pg.wait_for_timeout(500)
    err = pg.evaluate("() => (document.querySelector('#cbPop .cb-err') || {}).textContent || ''")
    ok(f"{T} RSI 週期輸入 1000 → 提示「{err}」", "100" in err, err)
    # MACD 黃金交叉也在
    pg.keyboard.press("Escape"); add(pg, "macd_cross"); wait_cnt(pg)
    ok(f"{T} 加「MACD 黃金交叉」→ 有字卡、家數有值", pg.locator("#cbChips .cb-card[data-i]").count() == 2 and cnt(pg) is not None, cnt(pg))
    pg.close()

    # ------------------------------------------------------------ 基本面：ROE 近 5 年 ＋ 營收年增連續 3 個月
    pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    go(pg, "#explore/fund/custom")
    add(pg, "roey")
    pg.select_option("#cbPop .cb-pd", "5"); pg.wait_for_timeout(1000)
    pers = pg.evaluate("() => [...document.querySelectorAll('#cbPop .cb-pd option')].map(o => o.textContent)")
    wait_cnt(pg); f1 = cnt(pg)
    ok(f"{T} 基本面「ROE ≥ 10%（近 5 年每年）」有名單（{f1}）、期間下拉：{pers}", f1 is not None and f1 > 0 and any("近 5 年" in x for x in pers), [f1, pers])
    add(pg, "ryy")
    pg.select_option("#cbPop .cb-pd", "3"); pg.wait_for_timeout(1200); wait_cnt(pg)
    f2 = cnt(pg)
    ok(f"{T} 再加「月營收年增 > 0（近 3 個月每月）」→ 家數變且 ≤ 前一步（{f1} → {f2}）", f2 is not None and f2 <= f1 and f2 != f1, [f1, f2])
    pg.click("#cbChips .cb-card[data-i=\"0\"] .cb-cbody"); pg.wait_for_timeout(400); pg.select_option("#cbPop [data-agg]", "avg"); pg.wait_for_timeout(1000); wait_cnt(pg)
    f3 = cnt(pg)
    ok(f"{T} ROE 從「每期都」改「平均」→ 家數 ≥ 原本（{f2} → {f3}）", f3 is not None and f3 >= f2, [f2, f3])
    add(pg, 'pe')
    pe_per = pg.evaluate("() => { const s = document.querySelector('#cbPop .cb-pd'); return s ? [s.disabled, s.options[0].textContent] : null; }")
    ok(f"{T} 沒有期間可選的欄位（本益比）固定顯示更新頻率且不能改：{pe_per}", bool(pe_per) and pe_per[0] and "最新" in pe_per[1], pe_per)
    pg.screenshot(path="/tmp/claude-0/s/199445659134/scratchpad/strat_combo_fund.png", full_page=False) if False else None
    pg.close()

    # ------------------------------------------------------------ 籌碼面：外資買超 近 5 日 → 近 20 日
    pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    go(pg, "#explore/chip/custom")
    add(pg, "fi")
    pg.select_option("#cbPop .cb-pd", "5"); pg.wait_for_timeout(1000); wait_cnt(pg)
    g1 = cnt(pg)
    pg.select_option("#cbPop .cb-pd", "20"); pg.wait_for_timeout(1000); wait_cnt(pg)
    g2 = cnt(pg)
    ok(f"{T} 籌碼面「外資買賣超合計 ≥ 1,000 張」近 5 日 → 近 20 日 → 家數變（{g1} → {g2}）", g1 is not None and g2 is not None and g1 != g2, [g1, g2])
    pg.close()

    # ------------------------------------------------------------ 消息面：期間含「未來」且 60 日反灰
    pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    go(pg, "#explore/news/custom")
    add(pg, "cff")
    ps = pg.evaluate("() => [...document.querySelectorAll('#cbPop .cb-pd option')].map(o => [o.textContent, o.disabled])")
    ok(f"{T} 消息面「法說會」期間：未來 7／30 日可選、未來 60 日反灰並寫原因：{ps}", len(ps) == 3 and ps[2][1] and not ps[0][1], ps)
    pg.close()
    c.close()

    # ------------------------------------------------------------ 權限：註冊 4 條（這一頁四個面向合計）；訪客不能建頁籤（見「策略選股v2版面」）
    c = _p12_ctx(b, plan="free")
    pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    go(pg, "#explore/tech/custom")
    for v in ("tech:ma_pos", "tech:rsi", "fund:roey", "fund:ryy"):
        xp_add(pg, v, 900); pg.keyboard.press("Escape")
    st = pg.evaluate("() => ({ n: document.querySelectorAll('#cbChips .cb-card[data-i]').length, add: [...document.querySelectorAll('.xp-ind:not(.chosen) .xp-ck')].every(e => e.disabled), cap: document.querySelector('#cbCap').textContent, pop: !!document.querySelector('#slPop') })")
    ok(f"{T} 註冊會員 4 條（這一頁四個面向合計）：技術 2＋基本 2 後未勾的指標按鈕全反灰（已勾的留著可再點取消，Andy 圖2）＋小字「{st['cap']}」、沒跳卡", st["n"] == 4 and st["add"] and "4" in st["cap"] and "四個面向合計" in st["cap"] and not st["pop"], st)
    xp_face(pg, "chip")
    ok(f"{T} 換到籌碼面（自己 0 條）一樣因這一頁合計滿 4 條而反灰", pg.evaluate("() => [...document.querySelectorAll('.xp-ind:not(.chosen) .xp-ck')].every(e => e.disabled)"), None)
    pg.close(); c.close()

    c = _p12_ctx(b, plan="plus", feats=PLUS)
    pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.evaluate("() => { try { localStorage.removeItem('tw.explore.combo.notify.v1'); localStorage.removeItem('tw.nt.local.v1'); } catch (e) {} }")

    # ------------------------------------------------------------ 「全部」：跨面向混搭
    go(pg, "#explore/all/custom")
    add(pg, "tech:ma_pos"); pg.keyboard.press("Escape"); wait_cnt(pg); a1 = cnt(pg)
    add(pg, "fund:roey"); pg.select_option("#cbPop .cb-pd", "5"); pg.keyboard.press("Escape"); pg.wait_for_timeout(800); wait_cnt(pg); a2 = cnt(pg)
    add(pg, "chip:fi"); pg.select_option("#cbPop .cb-pd", "20"); pg.keyboard.press("Escape"); pg.wait_for_timeout(800); wait_cnt(pg); a3 = cnt(pg)
    add(pg, "news:npun"); pg.keyboard.press("Escape"); pg.wait_for_timeout(800); wait_cnt(pg); a4 = cnt(pg)
    tags = pg.evaluate("() => [...document.querySelectorAll('#cbChips .cb-fc')].map(e => e.textContent)")
    chips = pg.evaluate("() => [...document.querySelectorAll('#cbChips .cb-card em')].map(e => +e.dataset.n)")
    ok(f"{T} 全部：混搭 技術 MA20＋基本 ROE 近 5 年＋籌碼 外資近 20 日＋消息 非處置股 → 家數逐條遞減（{a1} → {a2} → {a3} → {a4}）、條件清單四欄面向標題 {tags}（Andy 圖3）",
       a1 and a2 is not None and a1 >= a2 >= a3 >= a4 and a1 > a3 and tags == ["基本面", "技術面", "籌碼面", "消息面"] and chips[-1] == a4, [a1, a2, a3, a4, tags, chips])
    st_all = pg.evaluate("() => [JSON.parse(localStorage.getItem('tw.explore.tabs.v1') || 'null'), document.querySelector('#cbCap').textContent]")
    ok(f"{T} 跨面向 4 條條件存在這個頁籤（tw.explore.tabs.v1）", st_all[0] and len(st_all[0]["tabs"][0]["conds"]) == 4, st_all)
    pg.screenshot(path="/tmp/claude-0/s/199445659134/scratchpad/strat_combo_all.png")
    pg.close(); c.close()

    c = _p12_ctx(b, plan="plus", feats=PLUS)
    pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    # ------------------------------------------------------------ 通知：開關 → 模擬名單變動 → 鈴鐺多一則
    go(pg, "#explore/tech/custom")
    tkey = "tab:" + pg.evaluate("() => location.hash.split('/')[2]")
    ok(f"{T} 沒條件時通知開關反灰", pg.evaluate("() => document.querySelector('#cbNotify').disabled"), None)
    add(pg, "ma_pos"); pg.keyboard.press("Escape"); wait_cnt(pg)
    ok(f"{T} 加了條件後通知開關可開", pg.evaluate("() => !document.querySelector('#cbNotify').disabled"), None)
    pg.check("#cbNotify"); pg.wait_for_timeout(1500)
    nst = pg.evaluate("() => JSON.parse(localStorage.getItem('tw.explore.combo.notify.v1') || 'null')")
    face = ((nst or {}).get("faces") or {}).get(tkey) or {}
    ok(f"{T} 開「符合名單有變動時通知我」→ 記下目前名單（{len(face.get('codes') or [])} 家）", face.get("on") and len(face.get("codes") or []) > 50, face)
    # 模擬昨天的名單：少 2 家、多 1 家不在現在名單的
    pg.evaluate("""(k) => { const o = JSON.parse(localStorage.getItem('tw.explore.combo.notify.v1')); const f = o.faces[k];
      f.codes = f.codes.slice(2).concat(['9999']); f.asof = '2000-01-01'; localStorage.setItem('tw.explore.combo.notify.v1', JSON.stringify(o)); }""", tkey)
    before = pg.evaluate("() => (window.TwNotices ? TwNotices.list().length : -1)")
    pg.reload(wait_until="domcontentloaded"); wait_until(pg, "() => !!document.querySelector('#cbCnt')", 40000); pg.wait_for_timeout(2500)
    after = pg.evaluate("() => TwNotices.list().filter(n => /combo-tab-/.test(n.id)).map(n => [n.title, n.body])")
    dbg = pg.evaluate("() => [JSON.stringify(JSON.parse(localStorage.getItem('tw.explore.combo.notify.v1'))).slice(0, 400), TwNotices.list().map(n => n.id).slice(0, 5), location.hash]")
    ok(f"{T} 載入到新一日資料 → 重算比對 → 鈴鐺多一則「{after[0][0] if after else ''}」", bool(after) and "自訂組合" in after[0][0] and "新進 2 家" in after[0][0] and "移出 1 家" in after[0][0] and "#explore/my/" in after[0][1], [after, dbg])
    ok(f"{T} 通知內容不含買賣建議用語", bool(after) and not any(w in after[0][0] + after[0][1] for w in ("建議買", "建議賣", "推薦買", "可買進")), after)
    pg.evaluate("() => document.getElementById('ntBell') && document.getElementById('ntBell').click()"); pg.wait_for_timeout(500)
    ok(f"{T} 鈴鐺下拉列得到這則", pg.evaluate("() => /自訂組合/.test((document.getElementById('ntDrop') || {}).innerText || '')"), None)
    pg.evaluate("() => document.querySelector('#cbNotify').click()"); pg.wait_for_timeout(400)
    ok(f"{T} 關掉通知開關 → 狀態存成關閉", not (((pg.evaluate("() => JSON.parse(localStorage.getItem('tw.explore.combo.notify.v1') || 'null')") or {}).get("faces") or {}).get(tkey) or {}).get("on"), None)
    pg.close(); c.close()
    ok(f"{T}：全程沒有網頁錯誤", not errs, errs[:5])


register("選股組合篩選", lambda pg, b, base, code: t_strat_combo_1204(b, base, code))
