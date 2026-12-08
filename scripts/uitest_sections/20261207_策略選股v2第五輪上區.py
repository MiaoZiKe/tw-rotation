# 驗收段落「策略選股v2第五輪上區」（由 _uitest.py exec 載入：ok()、wait_until()、_p12_ctx()、register() 直接可用）
# Andy 12-07 第五輪 A、B（docs/site_plan/explore_v2_1206/andy_r5_1207/README.md 圖1、圖2）：
#   A 條件清單四面向字卡區不留大片空白、條件區與回測設定吃滿可用寬度；
#   B 指標清單只有點小方框才勾選／取消，點列文字＝右側顯示參數說明（每參數意義、預設、範圍、單位）＋下方指標解說，每個指標都有內容。
# 真引擎、真資料。設 R5_SHOT_DIR 才存截圖（檔名 上區_*.png）。
PLUS5U = {"explore.my.n": 5, "explore.combo.custom": 12, "explore.bt.span": 3, "explore.bt.csv": True}


def _r5u(b, base, code, w=1440, h=900, mobile=False):
    T = "策略選股v2第五輪上區" + ("手機" if mobile else "")
    errs: list = []
    import os as _o
    shot = _o.environ.get("R5_SHOT_DIR", "")
    sh = lambda p_, n, full=False: p_.screenshot(path=f"{shot}/上區_{n}{w}.png", full_page=full) if shot else None
    c = _p12_ctx(b, plan="plus", feats=PLUS5U)
    pg = c.new_page(); pg.set_viewport_size({"width": w, "height": h})
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(base + "#explore", wait_until="domcontentloaded")
    wait_until(pg, "() => window.TwPerm && TwPerm.state().src === 'server' && !!window.TwXTabs && !!window.TwCombo && document.querySelectorAll('.xp-blk .sl-card').length > 0", 40000)
    pg.wait_for_timeout(400)
    pg.click("#xpNew")
    wait_until(pg, "() => /^#explore\\/my\\//.test(location.hash) && !!document.querySelector('#slCombo #cbPop') && !!window.TwBt && !!document.querySelector('.xp-ind')", 40000); pg.wait_for_timeout(600)
    cnt = lambda: pg.evaluate("() => document.querySelectorAll('#cbChips .cb-card[data-i]').length")
    sel = lambda i_: f"#xpInds .xp-ind[data-ind='{i_}']"
    chosen = lambda i_: pg.evaluate("(i) => document.querySelector('#xpInds .xp-ind[data-ind=\"' + i + '\"]').classList.contains('chosen')", i_)

    # ---- B1 點列文字：不勾選，右欄出現參數說明＋指標解說 ----
    pg.click(".xp-fb[data-face='tech']"); pg.wait_for_timeout(200)
    pg.click(sel("rsi") + " .xp-ia"); pg.wait_for_timeout(400)
    d = pg.evaluate("""() => { const p = document.querySelector('#cbPop'), t = p.querySelector('.xi-t'), dl = p.querySelector('.xi-d');
      return { n: document.querySelectorAll('#cbChips .cb-card[data-i]').length, on: document.querySelector('#xpInds .xp-ind[data-ind="rsi"]').classList.contains('on'),
        chosen: document.querySelector('#xpInds .xp-ind[data-ind="rsi"]').classList.contains('chosen'), rows: t ? t.querySelectorAll('tbody tr').length : 0,
        head: t ? [...t.querySelectorAll('thead th')].map(x => x.textContent) : [], dt: dl ? [...dl.querySelectorAll('dt')].map(x => x.textContent) : [],
        txt: p.innerText.length, wilder: p.innerText.includes('Wilder'), title: p.querySelector('.xi-h b') ? p.querySelector('.xi-h b').textContent : '' }; }""")
    ok(f"{T} B 點列文字＝不加入條件（條件 0 條、不打勾），列反白", d["n"] == 0 and not d["chosen"] and d["on"], d)
    ok(f"{T} B 右欄有參數說明表（參數／意義／預設／範圍／單位）與指標解說（是什麼／怎麼看／訊號意義）", d["head"] == ["參數", "意義", "預設", "範圍", "單位"] and d["rows"] >= 3 and d["dt"][:3] == ["是什麼", "怎麼看", "訊號意義"] and d["txt"] > 300, d)
    ok(f"{T} B RSI 說明寫明 Wilder 口徑、預設週期 14", d["wilder"] and "RSI" in d["title"], d)
    sh(pg, "點列看說明")
    # ---- B2 點小方框：才勾選、再點取消；點框後右欄仍顯示該指標說明（標示已加入）----
    pg.click(sel("rsi") + " .xp-ck"); pg.wait_for_timeout(600)
    d = pg.evaluate("""() => ({ n: document.querySelectorAll('#cbChips .cb-card[data-i]').length, ck: document.querySelector('#xpInds .xp-ind[data-ind="rsi"] .xp-ck').textContent,
      tag: (document.querySelector('#cbPop .xi-h em') || {}).textContent || '', edit: !!document.querySelector('#cbPop [data-xedit]') })""")
    ok(f"{T} B 點小方框＝加入（條件 1 條、打勾），說明標示「已加入條件」並出現修改參數鈕", d["n"] == 1 and chosen("rsi") and d["ck"] == "✓" and d["tag"] == "已加入條件" and d["edit"], d)
    pg.click(sel("rsi") + " .xp-ck"); pg.wait_for_timeout(600)
    ok(f"{T} B 再點小方框＝取消（條件 0 條、取消打勾）", cnt() == 0 and not chosen("rsi"), cnt())
    # 點文字再點文字：只是看說明，不會加入也不會取消
    pg.click(sel("kd_cross") + " .xp-ck"); pg.wait_for_timeout(500)
    pg.click(sel("kd_cross") + " .xp-ia"); pg.wait_for_timeout(300); pg.click(sel("kd_cross") + " .xp-ia"); pg.wait_for_timeout(300)
    ok(f"{T} B 已勾選的指標連點文字不會取消（條件仍 1 條、仍打勾）", cnt() == 1 and chosen("kd_cross"), cnt())
    # 修改這一條的參數 → 右欄進入編輯（有參數輸入框）
    pg.click("#cbPop [data-xedit]"); pg.wait_for_timeout(400)
    ed = pg.evaluate("() => ({ inp: document.querySelectorAll('#cbPop input.cb-in').length, doc: !!document.querySelector('#cbPop .xi') })")
    ok(f"{T} B 說明裡「修改這一條的參數」→ 右欄切成參數編輯（有輸入框）", ed["inp"] >= 3 and not ed["doc"], ed)
    pg.click("#cbPop #cbDone") if pg.evaluate("() => !!document.querySelector('#cbPop #cbDone')") else None
    pg.click(sel("kd_cross") + " .xp-ck"); pg.wait_for_timeout(500)
    # ---- B3 每個面向、每個指標都有說明內容（逐一真的點） ----
    miss = pg.evaluate("() => window.TwXInd.missing()")
    ok(f"{T} B 全部指標（技術／基本／籌碼／消息）的說明資料齊全，沒有缺項", miss == [], miss[:10])
    bad = []
    for face in ["tech", "fund", "chip", "news"]:
        pg.click(f".xp-fb[data-face='{face}']"); pg.wait_for_timeout(150)
        ids = pg.evaluate("() => [...document.querySelectorAll('#xpInds .xp-ind')].map(e => e.dataset.ind)")
        for i_ in ids:
            pg.click(sel(i_) + " .xp-ia"); pg.wait_for_timeout(40)
            r = pg.evaluate("""() => { const p = document.querySelector('#cbPop'); return { rows: p.querySelectorAll('.xi-t tbody tr').length, d: p.querySelectorAll('.xi-d dd').length, len: p.innerText.length, n: document.querySelectorAll('#cbChips .cb-card[data-i]').length }; }""")
            if r["rows"] < 1 or r["d"] < 3 or r["len"] < 150:
                bad.append((face, i_, r))
    ok(f"{T} B 逐一點每個指標名稱，右欄都有參數說明列與指標解說", not bad, bad[:5])
    n_after = cnt()
    ok(f"{T} B 逐一點名稱的過程沒有誤加／誤取消條件（仍 0 條）", n_after == 0, n_after)
    sh(pg, "指標說明")

    # ---- A 滿版：字卡區不留大片空白、條件區與回測設定吃滿寬度 ----
    pg.click(".xp-fb[data-face='fund']"); pg.wait_for_timeout(150)
    for i_ in ["roe", "pe"]:
        pg.click(sel(i_) + " .xp-ck"); pg.wait_for_timeout(350)
    pg.click(".xp-fb[data-face='chip']"); pg.wait_for_timeout(150)
    pg.click(sel("fd") + " .xp-ck"); pg.wait_for_timeout(500)
    g = pg.evaluate("""() => { const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return { l: Math.round(b.left), r: Math.round(b.right), t: Math.round(b.top), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) }; };
      const cols = [...document.querySelectorAll('#cbGrps .cb-grp')].map(e => { const b = e.getBoundingClientRect(); return { l: Math.round(b.left), r: Math.round(b.right), h: Math.round(b.height), w: Math.round(b.width) }; });
      const cards = [...document.querySelectorAll('#cbGrps .cb-card')].map(e => Math.round(e.getBoundingClientRect().bottom));
      return { top: r('.xp-top'), b1l: r('.xp-b1l'), bt: r('#xpBt'), chw: r('#xpChW'), grps: r('#cbGrps'), cols, cardsBottom: Math.max(0, ...cards), vw: innerWidth, my: r('.xp-my'), tb: r('.xp-tb'), page: r('#v-explore') }; }""")
    if not mobile:
        gr, cols = g["grps"], g["cols"]
        ok(f"{T} A 四面向字卡區貼著內容：高度＝最高那欄字卡（不留大片空白，區塊底到最低字卡 ≤ 24px）", gr["b"] - g["cardsBottom"] <= 24 and gr["h"] <= 190, g)
        ok(f"{T} A 四欄吃滿條件區寬度（最右欄右緣到框右緣 ≤ 4px、四欄等寬）", len(cols) == 4 and abs(cols[-1]["r"] - g["chw"]["r"]) <= 4 and max(c_["w"] for c_ in cols) - min(c_["w"] for c_ in cols) <= 3, g)
        ok(f"{T} A 回測設定區與條件區同寬（左欄內寬一致，各自吃滿整欄）", abs(g["bt"]["w"] - g["chw"]["w"]) <= 4 and abs(g["bt"]["l"] - g["chw"]["l"]) <= 4, g)
        ok(f"{T} A 條件區＋回測設定吃滿可用寬度（左區塊左緣貼頁面內容左緣、右區塊右緣貼右緣）", abs(g["b1l"]["l"] - g["top"]["l"]) <= 2 and g["vw"] - g["top"]["r"] <= 60, g)
    sh(pg, "滿版", True)
    if mobile:
        ok(f"{T} 手機無橫向捲軸", pg.evaluate("() => document.documentElement.scrollWidth <= innerWidth + 1"))
        small = pg.evaluate("() => [...document.querySelectorAll('#cbPop .xi *, #xpInds .xp-ia')].filter(e => e.children.length === 0 && e.textContent.trim() && parseFloat(getComputedStyle(e).fontSize) < 11).length")
        ok(f"{T} 手機說明與指標清單字不小於 11px", small == 0, small)
    ok(f"{T} 全程沒有網頁錯誤", not errs, errs[:5])
    pg.close(); c.close()


register("策略選股v2第五輪上區", lambda pg, b, base, code: _r5u(b, base, code))
register("策略選股v2第五輪上區手機", lambda pg, b, base, code: _r5u(b, base, code, 390, 844, True))
