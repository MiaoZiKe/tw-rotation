# 驗收段落「策略回測F批」（由 _uitest.py exec 載入）。2026-12-05 後端 F 批（bt_cond t:'f'）：基本面、籌碼面 16 個條件解除回測反灰。
# 真操作：加「月營收年增率」→按回測→績效卡數字出現；加集保大戶→回測鈕禁用＋原因文字→移除→恢復；字卡 gm 標籤「最新一季」。
# 借用「策略選股v2版面」段的 xp_open、xp_add 與「策略回測」段的 _bt_*（外掛段落共用全域，執行時才查名稱）。

def t_strat_btf_1205(b, base, code):
    T = "策略回測F批"
    errs: list = []
    c = _p12_ctx(b, plan="plus", feats=BT_PLUS, lims={"explore.bt.run": 30})
    pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    xp_open(pg, base, "fund", new=True)
    gm = pg.evaluate("() => { const b = document.querySelector('.xp-ind[data-ind=\"gm\"]'); return b ? b.textContent.trim() : ''; }")
    _bt_ok(f"{T} 毛利率指標鈕寫「最新一季」（{gm}）", "最新一季" in gm or "毛利率" in gm, gm)
    # 基本面：月營收年增率 → 回測
    xp_add(pg, "fund:ry")
    wait_until(pg, "() => !!document.querySelector('#xbSet') && !!document.querySelector('#xbRun')", 20000)
    _bt_wait_ready(pg, 40000)
    ok0 = pg.evaluate("() => ({ dis: document.querySelector('#xbRun').getAttribute('aria-disabled'), blk: document.querySelectorAll('#xbBlk li').length, gray: document.querySelectorAll('#cbChips .cb-card.xb-no').length })")
    _bt_ok(f"{T} 加「月營收年增率」：回測鈕可按、沒有反灰的條件名片", ok0["dis"] != "true" and ok0["blk"] == 0 and ok0["gray"] == 0, ok0)
    r = _bt_run(pg)
    if r["err"]:
        _bt_ok(f"{T} 月營收條件回測有結果（引擎回：{r['err']}）", False, r)
    else:
        # 12-07 第四輪（Andy 圖9）：績效卡 6 格 → 左下「回測資訊」表 #xbInfo
        _bt_ok(f"{T} 月營收條件回測：左下回測資訊 {r['cards']} 列出現數字（勝率「{r['win']}」年化「{r['ann']}」交易「{r['n']}」）、淨值圖有畫",
               r["cards"] >= 16 and "樣本" in r["win"] and any(ch.isdigit() for ch in r["ann"]) and r["cv"], r)
        if r["rows"]:
            _bt_detail(pg, T)   # 逐筆表點一檔 → K 線進出場標記
    # 籌碼面：再加融資條件也能回測
    xp_add(pg, "chip:mg5")
    pg.wait_for_timeout(800)
    _bt_wait_ready(pg, 40000)
    ok1 = pg.evaluate("() => ({ dis: document.querySelector('#xbRun').getAttribute('aria-disabled'), n: document.querySelectorAll('#cbChips .cb-card').length })")
    _bt_ok(f"{T} 再加籌碼面「融資」條件（共 {ok1['n']} 張）：回測鈕仍可按", ok1["dis"] != "true", ok1)
    # 集保（仍不能回測）：回測鈕禁用＋原因 → 移除 → 恢復
    xp_add(pg, "chip:big")
    wait_until(pg, "() => document.querySelector('#xbRun').getAttribute('aria-disabled') === 'true' && !!document.querySelector('#xbBlk li')", 20000)
    g = pg.evaluate("""() => ({ dis: document.querySelector('#xbRun').getAttribute('aria-disabled'), blk: [...document.querySelectorAll('#xbBlk li')].map(e => e.innerText.replace(/\\s+/g, ' ')),
      why: document.querySelector('#xbWhy').innerText, gray: document.querySelectorAll('#cbChips .cb-card.xb-no').length })""")
    _bt_ok(f"{T} 加集保大戶：回測鈕禁用、原因「{(g['blk'] or [''])[0][:30]}」、鈕旁「{g['why'][:24]}」、1 張名片反灰",
           g["dis"] == "true" and len(g["blk"]) == 1 and "集保" in g["blk"][0] and "不能回測" in g["why"] and g["gray"] == 1, g)
    pg.evaluate("() => document.querySelector('#xbRun').click()"); pg.wait_for_timeout(400)
    _bt_ok(f"{T} 禁用的回測鈕按了不會跑", pg.evaluate("() => !document.querySelector('#xbProg') && document.querySelector('#xbRun').textContent.trim() === '回測'"))
    # 移除集保條件（點該名片的 ✕）→ 恢復
    rm = pg.evaluate("() => { const c = document.querySelector('#cbChips .cb-card.xb-no .cb-x'); if (!c) return false; c.click(); return true; }")
    _bt_ok(f"{T} 找得到集保條件的 ✕ 並按下", rm, rm)
    pg.wait_for_timeout(1500)
    _bt_wait_ready(pg, 40000)
    g2 = pg.evaluate("() => ({ dis: document.querySelector('#xbRun').getAttribute('aria-disabled'), blk: document.querySelectorAll('#xbBlk li').length, gray: document.querySelectorAll('#cbChips .cb-card.xb-no').length })")
    _bt_ok(f"{T} 移除集保後回測鈕恢復、原因清單與反灰名片消失", g2["dis"] != "true" and g2["blk"] == 0 and g2["gray"] == 0, g2)
    pg.close(); c.close()
    _bt_ok(f"{T}：全程沒有網頁錯誤", not errs, errs[:5])


def _btf_entry(pg, b, base, code):
    try:
        t_strat_btf_1205(b, base, code)
    except Exception as e:  # noqa: BLE001
        print(("FAIL 策略回測F批 操作中途爆掉 ← " + type(e).__name__ + " " + str(e))[:700].replace("\n", " "), flush=True)
        raise


register("策略回測F批", _btf_entry)
