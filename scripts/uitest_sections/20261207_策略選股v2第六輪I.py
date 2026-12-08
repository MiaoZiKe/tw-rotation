# 驗收段落「策略選股v2第六輪I」（由 _uitest.py exec 載入）：Andy 12-07 第六輪 I（圖2）瀏覽器縮放／側欄收合／切分頁後，下區個股 K 線空白、卡在「載入 K 線中…」。
import json as _json
PLUS6I = {"explore.my.n": 5, "explore.combo.custom": 12, "explore.bt.span": 3, "explore.bt.csv": True}
INK6I = """() => { const cs = [...document.querySelectorAll('#xbK canvas')]; let best = 0; cs.forEach(cv => { try { const g = cv.getContext('2d'), W = cv.width, H = cv.height; if (!W || !H) return;
    const d = g.getImageData(0, 0, W, H).data, a = [d[0], d[1], d[2]]; let n = 0; for (let i = 0; i < d.length; i += 28) if (Math.abs(d[i] - a[0]) + Math.abs(d[i + 1] - a[1]) + Math.abs(d[i + 2] - a[2]) > 40) n++; best = Math.max(best, n); } catch (e) {} });
  const k = document.querySelector('#xbK'), st = window.TwXBtK && TwXBtK._st();
  return { ink: best, nc: cs.length, w: k ? k.clientWidth : -1, h: k ? k.clientHeight : -1, loading: /載入 K 線中/.test((document.querySelector('#xbDSt') || {}).textContent || ''), ready: !!(st && st.ready), rng: !!(st && st.k && st.k.timeScale().getVisibleLogicalRange()), code: st && st.code }; }"""


def _r6i(b, base, code, w=1440, h=900):
    T = "策略選股v2第六輪I"
    import os as _o
    shot = _o.environ.get("R6I_SHOT_DIR", "")
    errs: list = []
    c = _p12_ctx(b, plan="plus", feats=PLUS6I)
    pg = c.new_page(); pg.set_viewport_size({"width": w, "height": h})
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(base + "#explore", wait_until="domcontentloaded")
    wait_until(pg, "() => window.TwPerm && TwPerm.state().src === 'server' && !!window.TwXTabs && !!window.TwCombo && document.querySelectorAll('.xp-blk .sl-card').length > 0", 40000)
    pg.wait_for_timeout(400)
    pg.click("#xpNew")
    wait_until(pg, "() => /^#explore\\/my\\//.test(location.hash) && !!document.querySelector('#slCombo #cbPop') && !!window.TwBt", 40000); pg.wait_for_timeout(600)
    pg.click(".xp-fb[data-face='tech']"); pg.wait_for_timeout(200)
    for ind in ["ma_pos", "rsi"]:
        pg.click(f"#xpInds .xp-ind[data-ind='{ind}'] .xp-ck"); pg.wait_for_timeout(350)
    if pg.evaluate("() => { const b = document.querySelector('#xbBody'); return !!b && b.hidden; }"):
        pg.click("#xbTog"); pg.wait_for_timeout(300)
    wait_until(pg, "() => { const b = document.querySelector('#xbRun'); return b && !b.hasAttribute('aria-disabled'); }", 30000)
    pg.evaluate("() => document.querySelector('#xbRun').scrollIntoView({block:'center', behavior:'instant'})")
    pg.click("#xbRun")
    wait_until(pg, "() => { const r = document.querySelector('#xbRes'); return !!r && +r.dataset.n > 0 && !document.querySelector('#xbProg'); }", 180000)
    wait_until(pg, "() => window.TwXBtK && TwXBtK._st() && TwXBtK._st().ready || !!document.querySelector('#xbNone')", 60000); pg.wait_for_timeout(1200)
    cdp = c.new_cdp_session(pg)

    def metrics(vw, vh, dsf):
        cdp.send("Emulation.setDeviceMetricsOverride", {"width": vw, "height": vh, "deviceScaleFactor": dsf, "mobile": False})
        pg.wait_for_timeout(1000)
    def shotp(n):   # 截圖前先把 K 線區捲到畫面中間（看得到 K 線、績效圖與右下個股分頁）
        if not shot: return
        pg.evaluate("() => { const e = document.querySelector('#xbDetBox'); if (e) e.scrollIntoView({block: 'center', behavior: 'instant'}); }"); pg.wait_for_timeout(300)
        import base64 as _b64   # 縮放模擬中用 CDP 直接截（playwright 的 screenshot 會跟裝置度量覆寫打架變成全白）
        open(f"{shot}/I_{n}.png", "wb").write(_b64.b64decode(cdp.send("Page.captureScreenshot", {"format": "png"})["data"]))
    def snap():
        return pg.evaluate(INK6I)
    def good(r):   # K 線有畫出：canvas 在、有內容、沒有「載入 K 線中」殘留、物件指著現在這個容器
        return bool(r["nc"] >= 2 and r["ink"] > 120 and not r["loading"] and r["ready"] and r["rng"] and r["w"] > 100)
    def alive():   # 物件指著的 K 線容器還在文件裡（舊 bug：外殼被重畫、物件指向已移除的元素）
        return pg.evaluate("() => { const s = TwXBtK._st(); if (!s || !s.k) return false; const el = s.k.chartElement(); return el.isConnected && !!el.closest('#xbK'); }")
    r0 = snap()
    ok(f"{T} I 回測完成、縮放前 K 線有畫出", good(r0), r0)
    shotp("縮放前1440")
    # 真瀏覽器 Ctrl＋／Ctrl－：CSS 寬變窄／變寬、devicePixelRatio 變化（CDP 模擬，非 body.zoom）
    bad = []
    for vw, dsf in [(1152, 1.25), (960, 1.5), (1800, 0.8), (1440, 1.0)]:
        metrics(vw, h, dsf); r = snap()
        if not (good(r) and alive()): bad.append([vw, dsf, r])
        if (vw, dsf) == (1152, 1.25): shotp("縮放後1152_125")
    ok(f"{T} I Ctrl＋／－（1152@1.25、960@1.5、1800@0.8、回 1440）後 K 線仍有畫出、無「載入 K 線中」殘留、物件指向現在的容器", not bad, bad)
    shotp("縮放後回1440")
    # 切到別的分頁（主頁）再切回我的策略：整個分頁區重畫，K 線要重掛
    pg.evaluate("() => document.querySelector('.xp-tb1[data-home]').scrollIntoView({block:'center', behavior:'instant'})")
    pg.click(".xp-tb1[data-home]"); pg.wait_for_timeout(700)
    pg.click(".xp-tb1[data-tab]"); pg.wait_for_timeout(700)
    wait_until(pg, "() => !!document.querySelector('#xbK')", 15000); pg.wait_for_timeout(1500)
    r = snap(); ok(f"{T} I 切到主頁再切回我的策略 → K 線重新畫出", good(r) and alive(), r)
    # 切回後再縮放一次
    metrics(1152, h, 1.25); r = snap(); ok(f"{T} I 切回後再 Ctrl＋ → K 線仍在", good(r) and alive(), r); metrics(1440, h, 1.0)
    # 側欄收合／展開（桌機左側導覽）
    if pg.evaluate("() => !!document.querySelector('#l4NavBtn')"):
        for _ in range(2):
            pg.click("#l4NavBtn"); pg.wait_for_timeout(900)
            r = snap(); ok(f"{T} I 側欄收合／展開後 K 線仍有畫出且寬度跟容器一致", good(r) and alive(), r)
    # 右下個股分頁：切到「全部」→ 點另一檔 → K 線換股且有畫出
    pg.evaluate("() => { const a = document.querySelector('#xbRTabs [data-rt=\"all\"]'); a.scrollIntoView({block:'center', behavior:'instant'}); a.click(); }"); pg.wait_for_timeout(500)
    c0 = pg.evaluate("() => TwXBtK._st().code")
    if pg.evaluate("() => document.querySelectorAll('#xbTbl .xb-pick').length > 1"):
        pg.evaluate("() => { const l = [...document.querySelectorAll('#xbTbl tbody tr .xb-pick')]; const t = l.find(x => !(x.closest('tr').dataset.code === TwXBtK._st().code)) || l[1]; t.click(); }")
        wait_until(pg, "() => TwXBtK._st() && TwXBtK._st().ready", 20000); pg.wait_for_timeout(900)
        r = snap(); ok(f"{T} I 右下切「全部」再點另一檔 → K 線換股（{c0}→{r['code']}）且有畫出", good(r) and r["code"] != c0, r)
    # 縮放中再換股、再縮放（同一頁面連續操作）
    metrics(960, h, 1.5); r = snap(); ok(f"{T} I 換股後再 Ctrl＋ → K 線仍在", good(r) and alive(), r); metrics(1440, h, 1.0)

    # ---- J 回歸：縮放過後，績效圖拉 Bar ⇄ K 線仍雙向同步 ----
    pg.evaluate("() => document.querySelector('#xbEq').scrollIntoView({block: 'center', behavior: 'instant'})"); pg.wait_for_timeout(400)
    geo = pg.evaluate("() => { const r = document.querySelector('#xbEq').getBoundingClientRect(); return { l: r.left, t: r.top, w: r.width, h: r.height }; }")
    gw = geo["w"] - 50 - 14; y = geo["t"] + geo["h"] - 4 - 7; x0 = geo["l"] + 50
    pg.evaluate("() => { const e = echarts.getInstanceByDom(document.querySelector('#xbEq')), n = TwXBt._state().res.series.dates.length; e.dispatchAction({ type: 'dataZoom', dataZoomIndex: 0, startValue: 0, endValue: n - 1 }); }"); pg.wait_for_timeout(700)
    k0 = pg.evaluate("() => TwXBtK._ranges().k")
    pg.mouse.move(x0 + 2, y); pg.mouse.move(x0 + 2, y + 1); pg.mouse.down(); pg.mouse.move(x0 + gw * 0.45, y, steps=10); pg.mouse.up(); pg.wait_for_timeout(700)
    j1 = pg.evaluate("() => { const s = TwXBtK._st(), r = s.k.timeScale().getVisibleLogicalRange(), w = TwXBt._state().win; return { from: r.from, to: r.to, d0: s.dates[Math.max(0, Math.round(r.from))], win: w }; }")
    ok(f"{T} J 縮放後：績效圖拉 Bar → K 線期間跟著變（K {j1['d0']}、Bar {j1['win']}）", bool(j1["win"]) and abs(j1["from"] - k0["from"]) > 5 and j1["d0"] >= j1["win"][0], [k0, j1])
    dz = "() => { const o = echarts.getInstanceByDom(document.querySelector('#xbEq')).getOption().dataZoom[0]; return [o.startValue, o.endValue]; }"
    z0 = pg.evaluate(dz)
    kb = pg.evaluate("() => { document.querySelector('#xbK').scrollIntoView({block:'center', behavior:'instant'}); const q = document.querySelector('#xbK').getBoundingClientRect(); return { x: q.left + q.width / 2, y: q.top + q.height / 2 }; }")
    pg.mouse.move(kb["x"], kb["y"]); pg.mouse.wheel(0, -400); pg.wait_for_timeout(500)
    pg.mouse.move(kb["x"], kb["y"]); pg.mouse.down(); pg.mouse.move(kb["x"] + 160, kb["y"], steps=8); pg.mouse.up(); pg.wait_for_timeout(900)
    z1 = pg.evaluate(dz)
    ok(f"{T} J 縮放後：K 線縮放／平移 → 績效圖拉 Bar 跟著變（{z0}→{z1}）", z1 != z0, [z0, z1])
    shotp("J縮放後雙向同步")
    ok(f"{T} 沒有 JS 錯誤", not errs, errs[:3])
    cdp.send("Emulation.clearDeviceMetricsOverride")
    pg.close(); c.close()


register("策略選股v2第六輪I", lambda pg, b, base, code: _r6i(b, base, code))
