# 驗收段落「策略選股v2績效圖X軸」（由 _uitest.py exec 載入）：Andy 12-07 回報視窗 1152 寬（1440 螢幕 125% 縮放）時，
# 回測績效圖 X 軸日期往下壓到「檢視全期間…」說明文字與期間拉 Bar 上、三者重疊。真量：X 軸標籤底緣 ≤ 拉 Bar 頂緣 ≤ 說明文字頂緣。
PLUSX = {"explore.my.n": 5, "explore.combo.custom": 12, "explore.bt.span": 3, "explore.bt.csv": True}
# 取 X 軸日期標籤（zrender 的 text 物件）的螢幕座標底緣；拉 Bar 的頂緣由 dataZoom 元件的 view 取；說明文字用 DOM。
MEASX = """() => {
  const el = document.querySelector('#xbEq'), ch = echarts.getInstanceByDom(el), r = el.getBoundingClientRect();
  let lb = -1, n = 0, zt = 1e9;
  ch.getZr().storage.getDisplayList(true).forEach((d) => {
    const isTx = d.type === 'tspan' || d.type === 'text';
    if (isTx && d.style && /^\\d{4}-\\d{2}-\\d{2}$/.test(String(d.style.text || '').trim())) { const q = d.getBoundingRect().clone(); q.applyTransform(d.getComputedTransform() || [1,0,0,1,0,0]); n++; lb = Math.max(lb, q.y + q.height); }
  });
  const dz = ch.getModel().getComponent('dataZoom', 0), zv = ch._componentsViews.find((v) => v.type === 'dataZoom.slider');
  if (zv && zv._displayables && zv._displayables.sliderGroup) { const q = zv._displayables.sliderGroup.getBoundingRect(); zt = zv._displayables.sliderGroup.y + 0; }
  const rng = document.querySelector('#xbRng').getBoundingClientRect(), cell = el.closest('.xb-cell').getBoundingClientRect();
  return { labelBottom: lb + r.top, nLabels: n, sliderTop: r.top + (r.height - 4 - (window.innerWidth <= 640 ? 22 : 14)), rngTop: rng.top, rngBottom: rng.bottom, chartTop: r.top, chartBottom: r.bottom, chartH: r.height, cellBottom: cell.bottom, vw: window.innerWidth };
}"""


def _setup(b, vw, touch):
    c = _p12_ctx(b, plan="plus", feats=PLUSX, width=vw, touch=touch) if touch else _p12_ctx(b, plan="plus", feats=PLUSX)
    pg = c.new_page(); pg.set_viewport_size({"width": vw, "height": 900 if vw > 640 else 844})
    errs: list = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(BASEX[0] + "#explore", wait_until="domcontentloaded")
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
    pg.wait_for_timeout(1500)
    return c, pg, errs


BASEX = [""]


def _x6(b, base, code):
    T = "策略選股v2績效圖X軸"
    import os as _o, base64 as _b64
    BASEX[0] = base
    shot = _o.environ.get("FIXI_SHOT_DIR", "")
    def run(pg, c, steps):
        cdp = c.new_cdp_session(pg); bad = []
        for vw, dsf in steps:
            if vw > 640: cdp.send("Emulation.setDeviceMetricsOverride", {"width": vw, "height": 900, "deviceScaleFactor": dsf, "mobile": False}); pg.wait_for_timeout(1000)
            pg.evaluate("() => document.querySelector('#xbEq').scrollIntoView({block:'center', behavior:'instant'})"); pg.wait_for_timeout(300)
            m = pg.evaluate(MEASX)
            if shot: open(f"{shot}/fix_I_{vw}_{int(dsf*100)}.png", "wb").write(_b64.b64decode(cdp.send("Page.captureScreenshot", {"format": "png"})["data"]))
            if _o.environ.get("FIXI_PRINT"): print("  X軸量測", vw, dsf, m)
            # X 軸標籤底緣 ≤ 拉 Bar 頂緣；說明文字頂緣 ≥ 圖容器底緣（不壓在圖上）、整段在格內
            if not (m["nLabels"] >= 1 and m["labelBottom"] <= m["sliderTop"] + 0.5 and m["labelBottom"] <= m["rngTop"] + 0.5 and m["rngTop"] >= m["chartBottom"] - 0.5 and m["rngBottom"] <= m["cellBottom"] + 0.5):
                bad.append([vw, dsf, m])
        return bad
    c, pg, errs = _setup(b, 1440, False)
    bad = run(pg, c, [(1440, 1.0), (1280, 1.0), (1152, 1.25), (1152, 1.0), (1024, 1.0), (1800, 0.8), (1440, 1.0)])
    ok(f"{T} 1024／1152／1280／1440／1800 寬：X 軸日期標籤底緣 ≤ 期間拉 Bar 頂緣、說明文字頂緣 ≥ 圖底緣且在格內", not bad, bad)
    pg.close(); c.close()
    c, pg, errs2 = _setup(b, 390, True)
    bad = run(pg, c, [(390, 1.0)])
    ok(f"{T} 手機 390：X 軸日期標籤不壓到拉 Bar 與說明文字", not bad, bad)
    hs = pg.evaluate("() => document.documentElement.scrollWidth <= window.innerWidth + 1")
    ok(f"{T} 手機 390 無橫向捲軸", hs)
    ok(f"{T} 沒有 JS 錯誤", not (errs or errs2), (errs + errs2)[:3])
    pg.close(); c.close()


register("策略選股v2績效圖X軸", lambda pg, b, base, code: _x6(b, base, code))
