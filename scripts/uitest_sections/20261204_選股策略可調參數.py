# 驗收段落「選股策略可調參數」
# 這支由 _uitest.py 用 exec 載入它自己的全域命名空間：ok()、wait_until()、_p12_ctx()、register() 直接可用，不要 import _uitest。
# Andy 2026-12-04：「策略這邊需要可以針對單一項目做數值上調整…」。
# ★ 2026-12-05 策略選股 v2：卡片上的「調整參數」齒輪與浮層已拿掉（Andy：「主頁 Default 條件不可以改」），改在「我的策略」頁用指標按鈕＋字卡調整，
#   explore.params.n 併入 explore.my.n／explore.combo.custom；原本逐張卡調參的操作斷言隨 UI 退役，對應的真操作移到「策略選股v2版面」「選股組合篩選」。
#   這支只保留跟 UI 無關、仍然有效的「口徑對帳」：日 K 現算的 RSI／OSC 跟 candidates.json 的 Python 值差在容許範圍內。
import json as _t1204_json  # noqa: F401


def t_strat_params_1204(b, base, code):
    T = "選股策略可調參數"
    errs: list = []

    def go(pg, h, ready="() => !!document.querySelector('#slGrid .sl-card')"):
        pg.goto(base + h, wait_until="domcontentloaded")
        wait_until(pg, "() => window.TwPerm && TwPerm.state().src === 'server' && !!window.TwQuota && !!window.TwStrat", 20000)
        wait_until(pg, ready, 30000)
        pg.wait_for_timeout(500)

    # ---------------------------------------------------------------- 9. 口徑對帳：日 K 現算 vs candidates.json（Python）
    c = _p12_ctx(b, plan="plus")
    pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    go(pg, "#explore", ready="() => !!window.TwStrat && TwStrat.barsState() === 'ok' && document.querySelectorAll('.xp-blk .sl-card').length > 10")
    rec = pg.evaluate("""async () => { const cand = await (await fetch('data/candidates.json')).json(); const TS = window.TwStrat; const out = []; let n = 0;
        for (const c of cand) { if (n >= 40) break; if (!TS.barsOf(c.code) || c.rsi == null || c.osc == null) continue; n++;
          out.push({ code: c.code, rsi: c.rsi, rsiJs: TS.metric(c.code, 'rsi', { n: 14 }), osc: c.osc, oscJs: TS.metric(c.code, 'macd', { mode: 'osc_pos' }) }); }
        return out; }""")
    bad_r = [x for x in rec if x["rsiJs"] is None or abs(x["rsi"] - x["rsiJs"]) > 1.5]
    bad_o = [x for x in rec if x["oscJs"] is None or abs(x["osc"] - x["oscJs"]) > max(0.05, abs(x["osc"]) * 0.1)]
    ok(f"{T} 口徑對帳：{len(rec)} 檔候選股，日 K 現算 RSI(14) 與 Python 值差 ≤ 1.5（異常 {len(bad_r)}）、OSC(12,26,9) 差在 10% 內（異常 {len(bad_o)}）",
       len(rec) >= 10 and not bad_r and not bad_o, (bad_r[:3], bad_o[:3]))
    c.close()

    ok(f"{T}：全程沒有網頁錯誤", not errs, errs[:5])


register("選股策略可調參數", lambda pg, b, base, code: t_strat_params_1204(b, base, code))
