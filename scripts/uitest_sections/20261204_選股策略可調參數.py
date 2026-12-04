# 驗收段落「選股策略可調參數」
# 這支由 _uitest.py 用 exec 載入它自己的全域命名空間：ok()、wait_until()、_p12_ctx()、register() 直接可用，不要 import _uitest。
# Andy 2026-12-04：「策略這邊需要可以針對單一項目做數值上調整，例如技術面，需要多 KD RSI MACD 均線可以新增 5 10 20 30 60 240…」。
# 真的操作：Plus 進 #explore/tech → 開「均線多頭排列」的調整參數 → 新增 K 值條件、改門檻 → 符合家數真的變；
#   新增「收盤站上 MA240」→ 家數變；超出範圍的輸入被擋並出現提示；還原預設 → 家數回到原值；
#   重新整理後自訂還在（localStorage）；完整名單頁顯示「已自訂」；基本面卡改門檻；
#   訪客「調整參數」鈕反灰＋一行小字；註冊會員 2 張卡上限（Andy 12-04 拍板；第三張卡反灰）；
#   ★ 12-04 待補欄位：籌碼面新增「外資連續淨買超」→ 改天數 → 家數變；消息面新卡「除權息前」改天數；浮層開關不改變卡片高度；
#   口徑對帳：日 K 現算的 RSI／OSC 跟 candidates.json 的 Python 值差在容許範圍內。
import json as _t1204_json  # noqa: F401


def t_strat_params_1204(b, base, code):
    T = "選股策略可調參數"
    errs: list = []

    def go(pg, h, ready="() => !!document.querySelector('#slGrid .sl-card')"):
        pg.goto(base + h, wait_until="domcontentloaded")
        wait_until(pg, "() => window.TwPerm && TwPerm.state().src === 'server' && !!window.TwQuota && !!window.TwStrat", 20000)
        wait_until(pg, ready, 30000)
        pg.wait_for_timeout(500)

    cnt = lambda pg: pg.evaluate("() => { const e = document.querySelector('#slPCnt b'); return e ? +e.textContent : null; }")  # noqa: E731
    card_n = lambda pg, sid: pg.evaluate(f"() => {{ const e = document.querySelector('.sl-card[data-sid=\"{sid}\"] .sl-n'); return e ? +e.textContent : null; }}")  # noqa: E731
    gear = lambda sid: f".sl-card[data-sid=\"{sid}\"] .sl-gear"  # noqa: E731

    def settle(pg):
        pg.wait_for_timeout(700)    # 輸入 300ms debounce ＋重畫

    # ---------------------------------------------------------------- 0. 功能鍵登記
    c = _p12_ctx(b, plan="plus")
    pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    go(pg, "#explore/tech")
    d = pg.evaluate("""() => { const F = TwFeatures, f = F.byId('explore.params.n'), P = TW_PLAN_PRESETS, tier = (k) => P.tiers.find(t => t.key === k);
        return { reg: f ? [f.kind, f.unit, f.opts.join(','), f.defBy.guest, f.defBy.free] : null,
                 pres: ['guest', 'free', 'plus', 'pro'].map(k => tier(k).feats['explore.params.n']) }; }""")
    # Andy 12-04 拍板「選股策略可調參數，註冊會員改成 2 張」
    ok(f"{T} 功能鍵 explore.params.n 已登記（limit、張、opts、訪客 0、註冊 2）、四方案範本 訪客 0／註冊 2／Plus 999／Pro 999",
       d["reg"] == ["limit", "張", "0,1,2,3,5,10,999", 0, 2] and d["pres"] == [0, 2, 999, 999], d)

    # ---------------------------------------------------------------- 1. 技術面改用日 K
    st = pg.evaluate("() => TwExplore.debug()")
    ok(f"{T} 進技術面才載入日 K（tech_bars）且載到", st["bars"] == "ok", st)
    h0 = pg.evaluate("() => document.querySelector('.sl-card[data-sid=\"macd\"]').getBoundingClientRect().height")
    n_card0 = card_n(pg, "macd")
    ok(f"{T} 均線多頭排列卡有符合家數（日 K 現算）", n_card0 is not None and n_card0 > 0, n_card0)

    # ---------------------------------------------------------------- 2. (a) 加 KD 條件、改 K 門檻
    pg.click(gear("macd"))
    wait_until(pg, "() => !!document.querySelector('#slPop .sl-pr')", 5000)
    rows0 = pg.locator("#slPop .sl-pr").count()
    n0 = cnt(pg)
    ok(f"{T} 開「調整參數」：浮層列出 3 條預設條件、浮層的「符合 N 家」＝卡片上的家數", rows0 == 3 and n0 == n_card0, [rows0, n0, n_card0])
    h1 = pg.evaluate("() => document.querySelector('.sl-card[data-sid=\"macd\"]').getBoundingClientRect().height")
    ok(f"{T} 浮層打開時卡片高度不變（版面固定大小）", abs(h0 - h1) < 0.5, [h0, h1])
    pg.select_option("#slAdd", "k_level"); settle(pg)
    rows1 = pg.locator("#slPop .sl-pr").count(); n1 = cnt(pg)
    tagged = pg.evaluate("() => !!document.querySelector('.sl-card[data-sid=\"macd\"] .sl-cus')")
    ok(f"{T} (a) 新增「K 值」條件（預設 K ≤ 20）→ 第 4 列出現、符合家數變少、卡片標「已自訂」", rows1 == 4 and n1 is not None and n1 < n0 and tagged and card_n(pg, "macd") == n1, [rows1, n0, n1, tagged])
    pg.fill("#slPop .sl-pr:nth-child(4) input[data-v]", "95"); settle(pg)
    n2 = cnt(pg)
    ok(f"{T} (a) 把 K 門檻從 20 改成 95 → 符合家數真的變多（{n1} → {n2}）、卡片上同步", n2 is not None and n2 > n1 and card_n(pg, "macd") == n2, [n1, n2])
    pg.fill("#slPop .sl-pr:nth-child(4) input[data-k=\"n\"]", "14"); settle(pg)
    n2b = cnt(pg)
    ok(f"{T} (a) 改 KD 的週期（9→14）也能重算（{n2} → {n2b}）", n2b is not None and not pg.evaluate("() => document.querySelector('#slPop .sl-pr.bad')"), [n2, n2b])

    # ---------------------------------------------------------------- 3. (b) 站上 MA240
    pg.select_option("#slAdd", "ma_pos"); settle(pg)
    nb0 = cnt(pg)
    pg.fill("#slPop .sl-pr:nth-child(5) input[data-k=\"n\"]", "240"); settle(pg)
    nb1 = cnt(pg)
    lab = pg.evaluate("() => document.querySelector('#slPop .sl-pr:nth-child(5) .sl-pt').innerText")
    ok(f"{T} (b) 新增「收盤站上 MA」並把週期改成 240 → 家數變了（{nb0} → {nb1}）、列文字是「{lab.strip()}」", nb1 is not None and nb1 != nb0 and "MA" in lab and "240" in pg.input_value("#slPop .sl-pr:nth-child(5) input[data-k=\"n\"]"), [nb0, nb1, lab])

    # ---------------------------------------------------------------- 4. 超出範圍要擋
    pg.fill("#slPop .sl-pr:nth-child(5) input[data-k=\"n\"]", "1000"); pg.wait_for_timeout(700)
    err = pg.evaluate("() => (document.querySelector('#slPop .sl-pr:nth-child(5) .sl-perr') || {}).textContent || ''")
    keep = cnt(pg)
    ok(f"{T} 週期輸入 1000（上限 250）→ 那一列出現提示「{err}」、家數沿用上一個合格值不變", "250" in err and keep == nb1, [err, keep, nb1])
    pg.fill("#slPop .sl-pr:nth-child(5) input[data-k=\"n\"]", "20"); settle(pg)
    ok(f"{T} 改回合法值 → 提示消失", pg.evaluate("() => !(document.querySelector('#slPop .sl-pr:nth-child(5) .sl-perr') || {}).textContent"), None)

    # ---------------------------------------------------------------- 5. 均線排列可多選＋自訂
    pg.click("#slPop .sl-pr:nth-child(1) .sl-chp[data-n=\"10\"]"); settle(pg)
    ns = pg.evaluate("() => [...document.querySelectorAll('#slPop .sl-pr:nth-child(1) .sl-chp.on')].map(e => +e.dataset.n)")
    pg.fill("#slPop .sl-pr:nth-child(1) .sl-nsadd", "240"); pg.click("#slPop .sl-pr:nth-child(1) .sl-nsbtn"); settle(pg)
    ns2 = pg.evaluate("() => [...document.querySelectorAll('#slPop .sl-pr:nth-child(1) .sl-chp.on')].map(e => +e.dataset.n)")
    ok(f"{T} 均線排列：點 MA10 加入、自訂 240 加入 → {ns} → {ns2}", ns == [5, 10, 20, 60] and ns2 == [5, 10, 20, 60, 240], [ns, ns2])

    # ---------------------------------------------------------------- 6. 重新整理後自訂還在；完整名單頁顯示自訂條件
    stored = pg.evaluate("() => JSON.parse(localStorage.getItem('tw.explore.params.v1') || 'null')")
    ok(f"{T} 自訂寫進 localStorage（tw.explore.params.v1）", bool(stored) and "macd" in (stored.get("cards") or {}), stored and list((stored.get("cards") or {}).keys()))
    nfin = card_n(pg, "macd")
    pg.keyboard.press("Escape")
    pg.reload(wait_until="domcontentloaded")
    wait_until(pg, "() => !!window.TwStrat && !!document.querySelector('#slGrid .sl-card')", 30000); pg.wait_for_timeout(800)
    ok(f"{T} 重新整理後：卡片仍標「已自訂」、家數一致（{nfin}）", pg.evaluate("() => !!document.querySelector('.sl-card[data-sid=\"macd\"] .sl-cus')") and card_n(pg, "macd") == nfin, [nfin, card_n(pg, "macd")])
    pg.click(".sl-card[data-sid=\"macd\"] .sl-more")
    wait_until(pg, "() => !!document.querySelector('#slTbl') || !!document.querySelector('.sl-finfo')", 15000); pg.wait_for_timeout(500)
    fi = pg.evaluate("() => (document.querySelector('.sl-finfo') || {}).innerText || ''")
    ok(f"{T} 完整名單頁「篩選條件」顯示目前自訂的條件（含 K 值、MA240）與「已自訂」", "已自訂" in fi and "K 值" in fi and "MA240" in fi, fi[:300])
    pg.go_back(); wait_until(pg, "() => !!document.querySelector('#slGrid .sl-card')", 15000); pg.wait_for_timeout(500)

    # ---------------------------------------------------------------- 7. (c) 還原預設
    pg.click(gear("macd")); wait_until(pg, "() => !!document.querySelector('#slPop #slReset')", 5000)
    pg.click("#slReset"); settle(pg)
    n3 = cnt(pg)
    ok(f"{T} (c) 還原預設 → 家數回到原值（{n3}＝{n_card0}）、3 條條件、「已自訂」拿掉、localStorage 不再存這張卡",
       n3 == n_card0 and pg.locator("#slPop .sl-pr").count() == 3 and not pg.evaluate("() => !!document.querySelector('.sl-card[data-sid=\"macd\"] .sl-cus')")
       and "macd" not in ((pg.evaluate("() => JSON.parse(localStorage.getItem('tw.explore.params.v1') || '{\"cards\":{}}')") or {}).get("cards") or {}), [n3, n_card0])
    pg.keyboard.press("Escape")

    # ---------------------------------------------------------------- 8. 基本面卡：改門檻、新增欄位
    pg.evaluate("() => { location.hash = '#explore/fund'; }")
    wait_until(pg, "() => !!document.querySelector('.sl-card[data-sid=\"quality\"]')", 15000); pg.wait_for_timeout(400)
    q0 = card_n(pg, "quality")
    pg.click(gear("quality")); wait_until(pg, "() => !!document.querySelector('#slPop .sl-pr')", 5000)
    pg.fill("#slPop .sl-pr:nth-child(1) input[data-v]", "40"); settle(pg)
    q1 = cnt(pg)
    pg.select_option("#slAdd", "pe"); settle(pg)
    q2 = cnt(pg); labq = pg.evaluate("() => document.querySelector('#slPop .sl-pr:nth-child(3) .sl-pt').innerText")
    ok(f"{T} 基本面「高獲利品質」：ROE 門檻 15→40（{q0} → {q1}）、再新增「本益比」條件（→ {q2}）；列文字「{labq.strip()[:20]}」", q1 is not None and q1 < q0 and q2 is not None and q2 <= q1 and "本益比" in labq, [q0, q1, q2])
    pg.click("#slReset"); settle(pg)
    ok(f"{T} 基本面還原預設 → 家數回 {q0}", cnt(pg) == q0, cnt(pg))
    pg.keyboard.press("Escape")

    # ---------------------------------------------------------------- 8b. 籌碼面：新增「外資連續淨買超」→ 改天數 → 家數變（2026-12-04 待補欄位）
    pg.evaluate("() => { location.hash = '#explore/chip'; }")
    wait_until(pg, "() => !!document.querySelector('.sl-card[data-sid=\"accum\"]') && !!document.querySelector('.sl-card[data-sid=\"ftbuy\"]')", 15000); pg.wait_for_timeout(400)
    ft_n = card_n(pg, "ftbuy")
    ok(f"{T} 籌碼面新卡「外資投信同買」有符合家數（{ft_n}）", ft_n is not None and ft_n > 0, ft_n)
    pg.click(gear("accum")); wait_until(pg, "() => !!document.querySelector('#slPop .sl-pr')", 5000)
    opts = pg.evaluate("() => [...document.querySelectorAll('#slAdd option')].map(o => o.value)")
    ok(f"{T} 籌碼面「＋新增條件」清單有外資連買、同買、400 張大戶、千張連增、券資比、融券餘額", all(k in opts for k in ("fd", "ftd", "b400", "b400w", "bigw", "ssr", "sbal")), opts)
    f0 = cnt(pg)
    pg.select_option("#slAdd", "fd"); settle(pg)
    f1 = cnt(pg); labf = pg.evaluate("() => document.querySelector('#slPop .sl-pr:nth-child(2) .sl-pt').innerText")
    pg.fill("#slPop .sl-pr:nth-child(2) input[data-v]", "1"); settle(pg)
    f2 = cnt(pg)
    pg.fill("#slPop .sl-pr:nth-child(2) input[data-v]", "15"); settle(pg)
    f3 = cnt(pg)
    ok(f"{T} 籌碼面「法人連續買超」新增「外資連續淨買超」（預設 ≥5 天：{f0} → {f1}），天數改 1 → {f2}、改 15 → {f3}（家數真的變）；列文字「{labf.strip()[:16]}」",
       "外資" in labf and None not in (f1, f2, f3) and f1 <= f0 and f2 >= f1 and f3 <= f1 and f2 != f3 and card_n(pg, "accum") == f3, [f0, f1, f2, f3])
    pg.fill("#slPop .sl-pr:nth-child(2) input[data-v]", "25"); pg.wait_for_timeout(700)
    e25 = pg.evaluate("() => (document.querySelector('#slPop .sl-pr:nth-child(2) .sl-perr') || {}).textContent || ''")
    ok(f"{T} 外資連買天數輸入 25（上限 20）→ 擋下提示「{e25}」", "20" in e25, e25)
    pg.click("#slReset"); settle(pg)
    ok(f"{T} 籌碼面還原預設 → 家數回 {f0}", cnt(pg) == f0, cnt(pg))
    pg.keyboard.press("Escape")
    # 消息面新卡：除權息前（排除處置股）＋新欄位在清單裡
    pg.evaluate("() => { location.hash = '#explore/news'; }")
    wait_until(pg, "() => !!document.querySelector('.sl-card[data-sid=\"exdiv\"]')", 15000); pg.wait_for_timeout(400)
    pg.click(gear("exdiv")); wait_until(pg, "() => !!document.querySelector('#slPop .sl-pr')", 5000)
    nopts = pg.evaluate("() => [...document.querySelectorAll('#slAdd option')].map(o => o.value)")
    e0 = cnt(pg); pg.fill("#slPop .sl-pr:nth-child(1) input[data-v]", "30"); settle(pg); e1 = cnt(pg)
    ok(f"{T} 消息面「除權息前」卡：清單有 exd／npun／ntc／bb；距除權息 ≤10 → ≤30 天（{e0} → {e1}，不會變少）",
       all(k in nopts for k in ("exd", "npun", "ntc", "bb")) and e0 is not None and e1 is not None and e1 >= e0, [nopts, e0, e1])
    pg.click("#slReset"); settle(pg); pg.keyboard.press("Escape")
    c.close()

    # ---------------------------------------------------------------- 9. 口徑對帳：日 K 現算 vs candidates.json（Python）
    c = _p12_ctx(b, plan="plus")
    pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    go(pg, "#explore/tech")
    rec = pg.evaluate("""async () => { const cand = await (await fetch('data/candidates.json')).json(); const TS = window.TwStrat; const out = []; let n = 0;
        for (const c of cand) { if (n >= 40) break; if (!TS.barsOf(c.code) || c.rsi == null || c.osc == null) continue; n++;
          out.push({ code: c.code, rsi: c.rsi, rsiJs: TS.metric(c.code, 'rsi', { n: 14 }), osc: c.osc, oscJs: TS.metric(c.code, 'macd', { mode: 'osc_pos' }) }); }
        return out; }""")
    bad_r = [x for x in rec if x["rsiJs"] is None or abs(x["rsi"] - x["rsiJs"]) > 1.5]
    bad_o = [x for x in rec if x["oscJs"] is None or abs(x["osc"] - x["oscJs"]) > max(0.05, abs(x["osc"]) * 0.1)]
    ok(f"{T} 口徑對帳：{len(rec)} 檔候選股，日 K 現算 RSI(14) 與 Python 值差 ≤ 1.5（異常 {len(bad_r)}）、OSC(12,26,9) 差在 10% 內（異常 {len(bad_o)}）",
       len(rec) >= 10 and not bad_r and not bad_o, (bad_r[:3], bad_o[:3]))
    c.close()

    # ---------------------------------------------------------------- 10. (d) 訪客：鈕反灰＋一行小字；註冊會員 1 張上限
    c = _p12_ctx(b, plan="guest")
    pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    go(pg, "#explore/fund")
    g = pg.evaluate("""() => { const e = document.querySelector('.sl-card[data-sid="quality"] .sl-gear'), n = document.querySelector('#slPNote');
        return { dis: !!e && e.disabled, op: e ? +getComputedStyle(e).opacity : 1, note: n ? n.textContent : '', fs: n ? parseFloat(getComputedStyle(n).fontSize) : 0, pop: !!document.querySelector('.sl-pop,.qcard') }; }""")
    ok(f"{T} (d) 訪客：「調整參數」鈕反灰（disabled）、旁邊一行小字「{g['note']}」（≥ 11px）、不跳卡", g["dis"] and g["op"] < 1 and "註冊" in g["note"] and g["fs"] >= 11 and not g["pop"], g)
    pg.click(".sl-card[data-sid=\"quality\"] .sl-gear", force=True); pg.wait_for_timeout(300)
    ok(f"{T} 訪客點反灰的鈕不會開浮層", not pg.evaluate("() => !!document.querySelector('#slPop')"), None)
    c.close()

    c = _p12_ctx(b, plan="free")
    pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    go(pg, "#explore/fund")
    pg.click(gear("quality")); wait_until(pg, "() => !!document.querySelector('#slPop .sl-pr')", 5000)
    pg.fill("#slPop .sl-pr:nth-child(1) input[data-v]", "25"); settle(pg)
    pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
    f = pg.evaluate("""() => { const o = document.querySelector('.sl-card[data-sid="margin"] .sl-gear'), n = document.querySelector('#slPNote');
        return { otherDis: !!o && o.disabled, note: n ? n.textContent : '' }; }""")
    ok(f"{T} 註冊會員（上限 2 張，Andy 12-04 拍板）：自訂第 1 張後，第 2 張卡的鈕仍可按、小字「{f['note']}」", not f["otherDis"] and "1／2" in f["note"], f)
    pg.click(gear("margin")); wait_until(pg, "() => !!document.querySelector('#slPop .sl-pr')", 5000)
    pg.fill("#slPop .sl-pr:nth-child(1) input[data-v]", "45"); settle(pg)
    pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
    f = pg.evaluate("""() => { const g = (s) => document.querySelector(`.sl-card[data-sid="${s}"] .sl-gear`), n = document.querySelector('#slPNote');
        return { thirdDis: !!g('value') && g('value').disabled, op: g('value') ? +getComputedStyle(g('value')).opacity : 1, q: !!g('quality') && g('quality').disabled, m: !!g('margin') && g('margin').disabled, note: n ? n.textContent : '' }; }""")
    ok(f"{T} 註冊會員自訂第 2 張後：第 3 張卡（低本益比）的鈕反灰、已自訂的兩張還能開、小字「{f['note']}」", f["thirdDis"] and f["op"] < 1 and not f["q"] and not f["m"] and "2／2" in f["note"], f)
    for sid in ("quality", "margin"):
        pg.click(gear(sid)); wait_until(pg, "() => !!document.querySelector('#slReset')", 5000); pg.click("#slReset"); settle(pg)
        pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
    ok(f"{T} 註冊會員兩張都還原預設後，第 3 張卡的鈕恢復可按（還原不佔額度）", pg.evaluate("() => { const o = document.querySelector('.sl-card[data-sid=\"value\"] .sl-gear'); return !!o && !o.disabled; }"), None)
    c.close()
    ok(f"{T}：全程沒有網頁錯誤", not errs, errs[:5])


register("選股策略可調參數", lambda pg, b, base, code: t_strat_params_1204(b, base, code))
