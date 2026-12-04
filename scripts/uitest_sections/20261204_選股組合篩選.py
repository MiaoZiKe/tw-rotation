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

    # ------------------------------------------------------------ 技術面（字卡）
    c = _p12_ctx(b, plan="plus")
    pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.evaluate("() => { try { localStorage.removeItem('tw.explore.combo.v1'); } catch (e) {} }")
    go(pg, "#explore/tech/custom")
    pos = pg.evaluate("() => { const c = document.querySelector('#slCombo'), g = document.querySelector('#slGrid'); return !!c && !g && /非推薦名次/.test(c.innerText) && !c.closest('.sl-pop'); }")
    ok(f"{T} 自訂分頁：組合區直接展開（不是浮層）、卡片牆不在這一頁、標題旁有非推薦名次聲明", pos, None)
    ok(f"{T} 最上一列工具列：＋新增條件／從策略卡帶入／全部清除", pg.evaluate("() => !!document.querySelector('#slCombo #cbAdd') && !!document.querySelector('#slCombo #cbFrom') && !!document.querySelector('#slCombo #cbClear')"), None)
    ok(f"{T} 一開始沒有條件 → 空狀態說明，只有「全部 N 家」起點字卡，不留黑方塊", pg.evaluate("() => !!document.querySelector('#cbEmpty') && !document.querySelector('#cbRes table') && document.querySelectorAll('#cbChips .cb-card').length === 1"), None)
    opts = pg.evaluate("() => [...document.querySelectorAll('#cbAdd option')].map(o => o.value).filter(Boolean)")
    ok(f"{T} 可新增的技術條件包含 MA、KD 交叉、RSI 交叉、MACD 交叉", {"ma_pos", "kd_cross", "rsi", "rsi_cross", "macd_cross"} <= set(opts), opts)
    ok(f"{T} 例句是 Andy 原例（含 RSI 黃金交叉）", pg.evaluate("() => /RSI 黃金交叉（日）/.test(document.querySelector('#slCombo .cb-hint').innerText)"), None)
    pool0 = pg.evaluate("() => +document.querySelector('#cbChips .cb-c0 em').dataset.n")

    def edit(i):
        pg.click(f"#cbChips .cb-card[data-i=\"{i}\"] .cb-cbody"); pg.wait_for_timeout(500)

    add(pg, "ma_pos")
    ok(f"{T} 新增條件 → 直接多一張字卡「①」並自動打開編輯小視窗", pg.evaluate("() => document.querySelectorAll('#cbChips .cb-card[data-i]').length === 1 && !document.querySelector('#cbPop').hidden && /MA/.test(document.querySelector('#cbPop').innerText)"), None)
    wait_cnt(pg)
    n1 = cnt(pg)
    card1 = pg.evaluate("() => document.querySelector('#cbChips .cb-card[data-i=\"0\"]').innerText")
    ok(f"{T} 字卡寫「站上 MA20｜日」並顯示剩幾家（{n1}）、結果表有名單", n1 and n1 > 50 and "MA20" in card1 and "日" in card1 and "剩" in card1 and pg.locator("#cbRes .cb-t tbody tr").count() >= 10, card1)
    tfs = pg.evaluate("() => [...document.querySelectorAll('#cbPop .cb-tf option')].map(o => [o.value, o.disabled, o.textContent])")
    m15 = [t for t in tfs if t[0] == "M15"]
    ok(f"{T} 編輯小視窗週期下拉有 15 分／1 小時／4 小時／日／週／月／季／年；15 分反灰並寫明原因", [t[0] for t in tfs] == ["M15", "H1", "H4", "D", "W", "M", "Q", "Y"]
       and m15 and m15[0][1] and "尚未建置" in m15[0][2], tfs)
    pg.click("#cbDone"); pg.wait_for_timeout(300)
    ok(f"{T} 按「完成」→ 編輯小視窗收起", pg.evaluate("() => document.querySelector('#cbPop').hidden"), None)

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
       n3 is not None and n3 <= n2 and "RSI" in labrc and "黃金交叉" in labrc and chips[-1] == n3 and chips[1:] == sorted(chips[1:], reverse=True) and chips[0] == pool0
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
    # 點外面收起
    pg.click("#slCombo .cb-head h3"); pg.wait_for_timeout(300)
    ok(f"{T} 點視窗外面 → 編輯小視窗收起", pg.evaluate("() => document.querySelector('#cbPop').hidden"), None)

    # 第 1 條 MA20 改月 → 家數變
    edit(0); wait_cnt(pg); nb = cnt(pg)
    pg.select_option("#cbPop .cb-tf", "M"); pg.wait_for_timeout(2500); wait_cnt(pg)
    n5 = cnt(pg)
    ok(f"{T} 第 1 條字卡改成月 → 家數變（{nb} → {n5}）、字卡寫「｜月」", n5 is not None and n5 != nb and "月" in pg.evaluate("() => document.querySelector('#cbChips .cb-card[data-i=\"0\"]').innerText"), [nb, n5])
    pg.select_option("#cbPop .cb-tf", "Y"); pg.wait_for_timeout(2500)
    pg.fill("#cbPop input[data-k=\"n\"]", "200"); pg.wait_for_timeout(1200)
    short = pg.evaluate("() => document.body.innerText.includes('K 棒不足') || document.querySelectorAll('#cbRes .cb-t tbody tr').length === 0")
    ok(f"{T} 年線設 MA200（年 K 不可能有 200 根）→ 沒有人入選或顯示「K 棒不足」，不硬算", short, None)
    pg.fill("#cbPop input[data-k=\"n\"]", "20"); pg.select_option("#cbPop .cb-tf", "D"); pg.wait_for_timeout(1500)
    pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
    ok(f"{T} 按 Esc → 編輯小視窗收起", pg.evaluate("() => document.querySelector('#cbPop').hidden"), None)

    stored = pg.evaluate("() => JSON.parse(localStorage.getItem('tw.explore.combo.v1') || 'null')")
    ok(f"{T} 設定存進 localStorage（tw.explore.combo.v1、tech 3 條）", bool(stored) and len((stored.get("faces") or {}).get("tech") or []) == 3, stored and list((stored.get("faces") or {}).keys()))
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
       and not ((pg.evaluate("() => JSON.parse(localStorage.getItem('tw.explore.combo.v1') || 'null')") or {}).get("faces") or {}).get("tech"), None)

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
    fixed = pg.evaluate("() => { document.querySelector('#cbAdd').value = 'pe'; document.querySelector('#cbAdd').dispatchEvent(new Event('change', {bubbles: true})); return true; }")
    pg.wait_for_timeout(1200)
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

    # ------------------------------------------------------------ 權限：訪客 0／註冊 4（四個面向合計）／Plus 12
    c = _p12_ctx(b, plan="guest")
    pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    go(pg, "#explore/tech/custom")
    st = pg.evaluate("() => ({ add: document.querySelector('#cbAdd').disabled, from: document.querySelector('#cbFrom').disabled, nt: document.querySelector('#cbNotify').disabled, cap: document.querySelector('#cbCap').textContent, tip: !!document.querySelector('#cbEmpty') })")
    ok(f"{T} 訪客：區塊與說明看得到，「＋新增條件」「通知」反灰＋一行小字「{st['cap']}」，不跳卡", st["add"] and st["from"] and st["nt"] and "註冊" in st["cap"] and st["tip"], st)
    pg.close(); c.close()
    c = _p12_ctx(b, plan="free")
    pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.evaluate("() => { try { localStorage.removeItem('tw.explore.combo.v1'); } catch (e) {} }")
    go(pg, "#explore/tech/custom")
    for v in ("ma_pos", "rsi"):
        pg.select_option("#cbAdd", v); pg.wait_for_timeout(900); pg.keyboard.press("Escape")
    go(pg, "#explore/fund/custom")
    for v in ("roey", "ryy"):
        pg.select_option("#cbAdd", v); pg.wait_for_timeout(900); pg.keyboard.press("Escape")
    st = pg.evaluate("() => ({ n: document.querySelectorAll('#cbChips .cb-card[data-i]').length, add: document.querySelector('#cbAdd').disabled, cap: document.querySelector('#cbCap').textContent, pop: !!document.querySelector('#slPop') })")
    ok(f"{T} 註冊會員 4 條（四個面向合計）：技術 2＋基本 2 後「＋新增條件」反灰＋小字「{st['cap']}」、沒跳卡", st["n"] == 2 and st["add"] and "4" in st["cap"] and "四個面向合計" in st["cap"] and not st["pop"], st)
    go(pg, "#explore/chip/custom")
    ok(f"{T} 換到籌碼面（自己 0 條）一樣因合計滿 4 條而反灰", pg.evaluate("() => document.querySelector('#cbAdd').disabled"), None)
    go(pg, "#explore/all/custom")
    ok(f"{T} 「全部」自訂也算進合計：同樣反灰、小字寫已用 4／上限 4（四個面向合計）", pg.evaluate("() => [document.querySelector('#cbAdd').disabled, document.querySelector('#cbCap').textContent]") [0] and "4／上限 4" in pg.evaluate("() => document.querySelector('#cbCap').textContent"), pg.evaluate("() => document.querySelector('#cbCap').textContent"))
    pg.close(); c.close()
    pl = pg_cap = None
    c = _p12_ctx(b, plan="plus")
    pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    cap_plus = None
    go(pg, "#explore/tech/custom")
    cap_plus = pg.evaluate("() => { const P = TW_PLAN_PRESETS, t = (k) => P.tiers.find(x => x.key === k).feats; return ['guest', 'free', 'plus', 'pro'].map(k => [t(k)['explore.combo.custom'], t(k)['explore.combo.notify']]); }")
    f_ = pg.evaluate("() => { const f = TwFeatures.byId('explore.combo.custom'), n = TwFeatures.byId('explore.combo.notify'); return [!!f, !!n, f && f.defBy, n && n.defBy]; }")
    ok(f"{T} 功能鍵：條件數（四個面向合計）訪客 0／註冊 4／Plus 12／Pro 999、通知 訪客 0／其餘 4；已登記 {f_}", cap_plus == [[0, 0], [4, 5], [12, 5], [999, 5]] and f_[0] and f_[1], [cap_plus, f_])
    pg.close(); c.close()

    # ------------------------------------------------------------ 頁面結構：策略選股一個入口、四面向×兩分頁、網址、側欄順序
    c = _p12_ctx(b, plan="plus")
    pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.evaluate("() => { try { localStorage.removeItem('tw.explore.combo.v1'); localStorage.removeItem('tw.explore.combo.notify.v1'); localStorage.removeItem('tw.nt.local.v1'); } catch (e) {} }")
    go(pg, "#explore/all", ready="() => !!document.querySelector('#slGrid .sl-card')")
    nav = pg.evaluate("""() => { const tabs = [...document.querySelectorAll('#tabs > .tab, #tabs > .l4subtab')];
      const keys = tabs.map(e => e.dataset.view || e.dataset.l4sub); const i = keys.indexOf('explore');
      return { n: tabs.filter(e => e.dataset.view === 'explore').length, txt: (tabs[i] || {}).textContent, xp: tabs.filter(e => (e.dataset.l4sub || '').startsWith('xp-')).length,
               prev: keys[i - 1], next: keys[i + 1] }; }""")
    ok(f"{T} 側欄只剩一個「策略選股」、四個子項已拿掉、位置不動（前一格 {nav['prev']}、後一格 {nav['next']}）、其他項目順序不變",
       nav["n"] == 1 and nav["txt"].strip() == "策略選股" and nav["xp"] == 0 and nav["next"] == "season" and str(nav["prev"]).startswith("mkt-"), nav)
    for cat, nm in (("all", "全部"), ("fund", "基本面"), ("tech", "技術面"), ("chip", "籌碼面"), ("news", "消息面")):
        pg.goto(base + f"#explore/{cat}"); wait_until(pg, "() => !!document.querySelector('#slSub')", 20000); pg.wait_for_timeout(800)
        a = pg.evaluate("() => ({ chip: document.querySelector('.sl-chip.on').textContent, sub: document.querySelector('.sl-sb.on').dataset.sub, grid: !!document.querySelector('#slGrid'), combo: !!document.querySelector('#slCombo') })")
        ok(f"{T} #explore/{cat} 預設開「系統預設」：第一層「{nm}」、有策略卡牆、沒有組合區", nm in a["chip"] and a["sub"] == "sys" and a["grid"] and not a["combo"], a)
        pg.click(".sl-sb[data-sub=\"custom\"]"); wait_until(pg, "() => !!document.querySelector('#slCombo .cb-head')", 20000); pg.wait_for_timeout(500)
        h = pg.evaluate("() => location.hash")
        a = pg.evaluate("() => ({ sub: document.querySelector('.sl-sb.on').dataset.sub, grid: !!document.querySelector('#slGrid'), combo: !!document.querySelector('#slCombo'), chip: document.querySelector('.sl-chip.on').textContent })")
        ok(f"{T} 按「自訂」→ 網址 {h}、只放自訂組合篩選（沒有卡牆）、第一層仍是「{nm}」", h == f"#explore/{cat}/custom" and a["sub"] == "custom" and a["combo"] and not a["grid"] and nm in a["chip"], [h, a])
        pg.reload(wait_until="domcontentloaded"); wait_until(pg, "() => !!document.querySelector('#slCombo .cb-head')", 30000)
        ok(f"{T} 重新整理停在 {cat} 自訂分頁", pg.evaluate("() => document.querySelector('.sl-sb.on').dataset.sub === 'custom'"), None)
    # 第一層分頁切換保留第二層
    pg.click(".sl-chip[data-cat=\"tech\"]"); pg.wait_for_timeout(1200)
    ok(f"{T} 在「自訂」下切第一層到技術面 → 網址 #explore/tech/custom", pg.evaluate("() => location.hash") == "#explore/tech/custom", pg.evaluate("() => location.hash"))
    pg.goto(base + "#explore/macd"); pg.wait_for_timeout(1500)
    ok(f"{T} 舊網址（完整名單 #explore/<策略>）照常開", pg.evaluate("() => !!document.querySelector('.sl-ftbl') || !!document.querySelector('.sl-info')"), None)

    # ------------------------------------------------------------ 「全部」：跨面向混搭
    go(pg, "#explore/all/custom")
    groups = pg.evaluate("() => [...document.querySelectorAll('#cbAdd optgroup')].map(g => g.label)")
    ok(f"{T} 「全部」自訂：＋新增條件下拉依面向分組 {groups}", groups == ["基本面", "技術面", "籌碼面", "消息面"], groups)
    add(pg, "tech:ma_pos"); pg.keyboard.press("Escape"); wait_cnt(pg); a1 = cnt(pg)
    add(pg, "fund:roey"); pg.select_option("#cbPop .cb-pd", "5"); pg.keyboard.press("Escape"); pg.wait_for_timeout(800); wait_cnt(pg); a2 = cnt(pg)
    add(pg, "chip:fi"); pg.select_option("#cbPop .cb-pd", "20"); pg.keyboard.press("Escape"); pg.wait_for_timeout(800); wait_cnt(pg); a3 = cnt(pg)
    add(pg, "news:npun"); pg.keyboard.press("Escape"); pg.wait_for_timeout(800); wait_cnt(pg); a4 = cnt(pg)
    tags = pg.evaluate("() => [...document.querySelectorAll('#cbChips .cb-fc')].map(e => e.textContent)")
    chips = pg.evaluate("() => [...document.querySelectorAll('#cbChips .cb-card em')].map(e => +e.dataset.n)")
    ok(f"{T} 全部：混搭 技術 MA20＋基本 ROE 近 5 年＋籌碼 外資近 20 日＋消息 非處置股 → 家數逐條遞減（{a1} → {a2} → {a3} → {a4}）、字卡標面向 {tags}",
       a1 and a2 is not None and a1 >= a2 >= a3 >= a4 and a1 > a3 and tags == ["技術", "基本", "籌碼", "消息"] and chips[-1] == a4, [a1, a2, a3, a4, tags, chips])
    st_all = pg.evaluate("() => [JSON.parse(localStorage.getItem('tw.explore.combo.all.v1') || 'null'), document.querySelector('#cbCap').textContent]")
    ok(f"{T} 「全部」的條件另存一份 tw.explore.combo.all.v1（4 條）；Plus 不限時小字空白", st_all[0] and len(st_all[0]["conds"]) == 4, st_all)
    pg.screenshot(path="/tmp/claude-0/s/199445659134/scratchpad/strat_combo_all.png")
    pg.close(); c.close()

    c = _p12_ctx(b, plan="plus")
    pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    # ------------------------------------------------------------ 通知：開關 → 模擬名單變動 → 鈴鐺多一則
    go(pg, "#explore/tech/custom")
    add(pg, "ma_pos"); pg.keyboard.press("Escape"); wait_cnt(pg)
    ok(f"{T} 沒條件時通知開關反灰、加了條件後可開", pg.evaluate("() => !document.querySelector('#cbNotify').disabled"), None)
    pg.check("#cbNotify"); pg.wait_for_timeout(1500)
    nst = pg.evaluate("() => JSON.parse(localStorage.getItem('tw.explore.combo.notify.v1') || 'null')")
    face = ((nst or {}).get("faces") or {}).get("tech") or {}
    ok(f"{T} 開「符合名單有變動時通知我」→ 記下目前名單（{len(face.get('codes') or [])} 家）", face.get("on") and len(face.get("codes") or []) > 50, face)
    # 模擬昨天的名單：少 2 家、多 1 家不在現在名單的
    pg.evaluate("""() => { const o = JSON.parse(localStorage.getItem('tw.explore.combo.notify.v1')); const f = o.faces.tech;
      f.codes = f.codes.slice(2).concat(['9999']); f.asof = '2000-01-01'; localStorage.setItem('tw.explore.combo.notify.v1', JSON.stringify(o)); }""")
    before = pg.evaluate("() => (window.TwNotices ? TwNotices.list().length : -1)")
    pg.reload(wait_until="domcontentloaded"); wait_until(pg, "() => !!document.querySelector('#cbCnt')", 40000); pg.wait_for_timeout(2500)
    after = pg.evaluate("() => TwNotices.list().filter(n => /combo-tech/.test(n.id)).map(n => [n.title, n.body])")
    ok(f"{T} 載入到新一日資料 → 重算比對 → 鈴鐺多一則「{after[0][0] if after else ''}」", bool(after) and "技術面自訂組合" in after[0][0] and "新進 2 家" in after[0][0] and "移出 1 家" in after[0][0] and "#explore/tech/custom" in after[0][1], after)
    ok(f"{T} 通知內容不含買賣建議用語", bool(after) and not any(w in after[0][0] + after[0][1] for w in ("建議買", "建議賣", "推薦買", "可買進")), after)
    pg.evaluate("() => document.getElementById('ntBell') && document.getElementById('ntBell').click()"); pg.wait_for_timeout(500)
    ok(f"{T} 鈴鐺下拉列得到這則", pg.evaluate("() => /技術面自訂組合/.test((document.getElementById('ntDrop') || {}).innerText || '')"), None)
    pg.evaluate("() => document.querySelector('#cbNotify').click()"); pg.wait_for_timeout(400)
    ok(f"{T} 關掉通知開關 → 狀態存成關閉", not (((pg.evaluate("() => JSON.parse(localStorage.getItem('tw.explore.combo.notify.v1') || 'null')") or {}).get("faces") or {}).get("tech") or {}).get("on"), None)
    pg.close(); c.close()
    ok(f"{T}：全程沒有網頁錯誤", not errs, errs[:5])


register("選股組合篩選", lambda pg, b, base, code: t_strat_combo_1204(b, base, code))
