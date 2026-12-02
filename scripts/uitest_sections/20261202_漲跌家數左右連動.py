# 驗收段落「漲跌家數左右連動1202」
# 這支由 _uitest.py 用 exec 載入它自己的全域命名空間：ok()、wait_until()、_p12_ctx()、_sub_ctx() 直接可用，不要 import _uitest。
# Andy 2026-12-02 退件：「為何沒同步兩邊圖表，圖表間的互動不一致，並且需安排使用者測試驗證」（訪客／免費身分，右上「今日 3 次已用完」）。
#   原因：左邊長條點擊吃 heat.link、右邊級距鈕吃 ov.advdec.tiles，兩套權限各管一邊。
#   修法：級距篩選這件事兩邊都只看 ov.advdec.tiles（同一份每日次數）。
# 使用者測試：四種身分（站主、Plus、註冊、訪客）× 桌機 1440、1280（兩種都是並排），每一格真的操作：
#   ① 點左邊「漲停」長條 → 右邊只亮有漲停的族群、其餘反灰，左邊只有漲停那根原色
#   ② 點右邊級距鈕 → 左邊那根長條跟著亮起來
#   ②-2 點長條圖空白背景 → 兩邊回預設；並排時點長條不開下方清單
#   ③ 按「清除篩選」→ 兩邊都回原樣
#   ④ 次數用完（站主／Pro 不限次 → 驗「不會被鎖」）→ 左點長條、右點級距都沒反應、計數不再增加，只有一行鎖定小字
import os as _t1202_os
import pathlib as _t1202_pl

_T1202_KEY = "ov.advdec.tiles"

_T1202_STATE = """() => { const el = document.getElementById('breadth'), ci = echarts.getInstanceByDom(el);
  const op = ci.getOption().series[0].data.map(d => (d.itemStyle && d.itemStyle.opacity != null) ? d.itemStyle.opacity : 1);
  const gs = [...document.querySelectorAll('#adtGrid .adt-g')];
  return { sel: [...Array(11).keys()].filter(i => AdvDec.has(i)), lit: op.map((o, i) => o >= .99 ? i : -1).filter(i => i >= 0),
    on: gs.filter(g => !g.classList.contains('dim')).map(g => ({ n: +g.dataset.n, lu: +g.dataset.lu, ld: +g.dataset.ld })),
    dim: gs.filter(g => g.classList.contains('dim')).length, total: gs.length,
    pressed: [...document.querySelectorAll('#adtBins button.on')].map(b => +b.dataset.b),
    used: (TwQuota.used('""" + _T1202_KEY + """') || []).length, out: TwQuota.out('""" + _T1202_KEY + """'),
    notes: [...document.querySelectorAll('span.qnote[data-f="ov.advdec.tiles"]')].filter(x => x.getClientRects().length).map(x => x.textContent),
    side: !!document.querySelector('#ovBreadthCard.adt-side'), cur: ci.getOption().series[0].cursor }; }"""

_T1202_BAR = """(i) => { const el = document.getElementById('breadth'), ci = echarts.getInstanceByDom(el);
  const v = ci.getOption().series[0].data[i].value; const p = ci.convertToPixel({ seriesIndex: 0 }, [i, Math.max(v, 1) / 2]);
  const r = el.getBoundingClientRect(); return { x: r.left + p[0], y: Math.min(r.top + p[1], r.bottom - 34), v }; }"""


def t_advdec_link_1202(b, base, code):
    T = "漲跌家數左右連動1202"
    errs: list = []
    sh = _t1202_os.environ.get("TW_ADT_SHOTS")
    if sh:
        _t1202_pl.Path(sh).mkdir(parents=True, exist_ok=True)

    def go(pg, again=False):
        if again:
            pg.reload(wait_until="domcontentloaded")
        else:
            pg.goto(base + "#overview", wait_until="domcontentloaded")
        wait_until(pg, "() => window.TwPerm && TwPerm.state().src === 'server' && !!window.TwQuota && !!window.AdvDec", 15000)
        pg.evaluate("() => { const e = document.getElementById('ovBreadthCard'); if (e) e.scrollIntoView({ block: 'center' }); }")
        wait_until(pg, "() => { const e = document.getElementById('breadth'); return !!e && +e.dataset.total > 0 && !!echarts.getInstanceByDom(e) && !!document.querySelector('#adtGrid .adt-g'); }", 25000)
        pg.wait_for_timeout(600)

    def bar(pg, i):
        ON = "(a) => { const e = document.elementFromPoint(a.x, a.y); return !!(e && e.closest('#breadth')); }"
        for _ in range(6):   # 版面還在長（上方卡片晚到）時捲動位置會跑掉 → 重捲到圖真的在畫面上再點
            pg.evaluate("() => document.getElementById('breadth').scrollIntoView({ block: 'center' })"); pg.wait_for_timeout(400)
            p = pg.evaluate(_T1202_BAR, i)
            if pg.evaluate(ON, p):
                break
        ok(f"{T} 點長條的位置真的在 #breadth 圖上（第 {i} 根）", pg.evaluate(ON, p), p)
        n0 = pg.evaluate("() => [AdvDec.size(), (TwQuota.used('ov.advdec.tiles') || []).length]")
        pg.mouse.click(p["x"], p["y"]); pg.wait_for_timeout(450)
        if pg.evaluate("() => [AdvDec.size(), (TwQuota.used('ov.advdec.tiles') || []).length]") == n0 and pg.evaluate("() => AdvDec.selOk()"):
            pg.wait_for_timeout(600); pg.mouse.click(p["x"], p["y"]); pg.wait_for_timeout(450)   # 點下去那一刻圖剛好在重畫（主題／資料晚到），沒收到 → 再點一次（狀態沒變才補，不會加減兩次）   # 有 heat.link 的身分會開下方清單，關掉不影響篩選

    st = lambda pg: pg.evaluate(_T1202_STATE)  # noqa: E731

    who = [("站主", None, None), ("Plus", "plus", 50), ("註冊", "free", 10), ("訪客", "guest", 3)]
    for width in (1440, 1280):
        for name, plan, lim in who:
            tag = f"{T} {name}×{width}"
            if plan is None:
                c, _sent, _st = _sub_ctx(b, "admin", owner=True, plan="free", width=width)
            else:
                c = _p12_ctx(b, plan=plan, width=width) if plan != "plus" else _sub_ctx(b, "member", plan="plus", feats={}, lims={_T1202_KEY: lim}, width=width)[0]
            pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
            go(pg)
            s0 = st(pg)
            ok(f"{tag}：桌機並排（分布＋族群字卡同時在畫面）", s0["side"] and s0["total"] > 5, s0)
            if lim is not None:
                ok(f"{tag}：每日上限照現行設定 {lim} 次", pg.evaluate(f"() => TwPerm.lim('{_T1202_KEY}')") == lim, pg.evaluate(f"() => TwPerm.lim('{_T1202_KEY}')"))
            # 漲停那根沒有股票時改點最右邊有家數的那一根（篩選口徑一樣）
            cnt = pg.evaluate("() => echarts.getInstanceByDom(document.getElementById('breadth')).getOption().series[0].data.map(d => d.value)")
            k = 10 if cnt[10] else max(i for i in range(11) if cnt[i])
            # ① 左點長條 → 右篩選＋反灰
            bar(pg, k)
            s1 = st(pg)
            key = "lu" if k == 10 else None
            okon = all((x[key] == x["n"]) if key else True for x in s1["on"])
            ok(f"{tag} ① 點左邊{'漲停' if k == 10 else f'第 {k} 級'}長條：右邊只亮符合的族群（{len(s1['on'])} 個）、其餘 {s1['dim']} 個反灰；左邊只有這根原色；右邊級距鈕同步按下",
               s1["sel"] == [k] and s1["lit"] == [k] and s1["pressed"] == [k] and len(s1["on"]) > 0 and okon and s1["dim"] > 0 and s1["used"] == s0["used"] + (0 if lim is None else 1),
               {kk: s1[kk] for kk in ("sel", "lit", "pressed", "dim", "used")})
            ok(f"{tag} ①-2 並排時點長條不開下方個股清單（#udPanel 藏著）", pg.evaluate("() => { const e = document.getElementById('udPanel'); return !e || e.hidden; }"))
            if sh and width == 1440:
                pg.locator("#ovBreadthCard").screenshot(path=str(_t1202_pl.Path(sh) / f"1440_{name}_漲停.png"))
            # ② 右點級距 → 左長條連動
            j = next(i for i in (0, 1, 9, 2, 8, 3, 7, 4, 6, 5) if cnt[i] and i != k)
            pg.click(f'#adtBins button[data-b="{j}"]'); pg.wait_for_timeout(450)
            s2 = st(pg)
            ok(f"{tag} ② 點右邊第 {j} 級級距鈕：左邊第 {j} 根長條跟著亮（現在亮 {s2['lit']}）",
               sorted(s2["sel"]) == sorted([k, j]) and sorted(s2["lit"]) == sorted([k, j]), {kk: s2[kk] for kk in ("sel", "lit", "used")})
            # ②-2 點長條圖空白背景 → 左右一起回預設（再點一根長條後，點圖上方空白）
            pg.evaluate("() => document.getElementById('breadth').scrollIntoView({ block: 'center' })"); pg.wait_for_timeout(300)
            bp = pg.evaluate("""() => { const el = document.getElementById('breadth'), ci = echarts.getInstanceByDom(el), r = el.getBoundingClientRect();
              const d = ci.getOption().series[0].data.map(x => x.value), mx = Math.max(...d); let i = d.indexOf(Math.min(...d));
              const p = ci.convertToPixel({ seriesIndex: 0 }, [i, mx * 0.95]); return { x: r.left + p[0], y: r.top + p[1] }; }""")
            pg.mouse.click(bp["x"], bp["y"]); pg.wait_for_timeout(450)
            s2b = st(pg)
            ok(f"{tag} ②-2 點長條圖空白：篩選歸零、長條全亮、族群數回到全部（{s2b['total']}）、沒有反灰、「清除篩選」藏起來、不扣次",
               s2b["sel"] == [] and len(s2b["lit"]) == 11 and s2b["dim"] == 0 and s2b["total"] == s0["total"] and s2b["used"] == s2["used"]
               and pg.evaluate("() => document.getElementById('adtClear').hidden"), {kk: s2b[kk] for kk in ("sel", "lit", "dim", "total", "used")})
            # 重新選兩級給 ③ 驗清除鈕（直接呼叫不扣次：訪客每日只有 3 次，前面 ①② 已用 2 次）
            pg.evaluate("(a) => { AdvDec.toggle(a[0]); AdvDec.toggle(a[1]); }", [k, j]); pg.wait_for_timeout(400)
            s2 = st(pg)
            # ③ 清除篩選
            pg.click("#adtClear"); pg.wait_for_timeout(400)
            s3 = st(pg)
            ok(f"{tag} ③ 清除篩選：兩邊回原樣（長條全亮、沒有反灰）、清除不扣次", s3["sel"] == [] and len(s3["lit"]) == 11 and s3["dim"] == 0 and s3["used"] == s2["used"],
               {kk: s3[kk] for kk in ("sel", "lit", "dim", "used")})
            # ④ 次數用完 → 兩邊都鎖
            if lim is None:
                for _ in range(4):
                    bar(pg, k)
                s4 = st(pg)
                ok(f"{tag} ④ 不限次：連點不會被鎖、沒有鎖定小字", not s4["out"] and not s4["notes"] and s4["cur"] == "pointer", {kk: s4[kk] for kk in ("out", "notes", "cur")})
            else:
                pg.evaluate("(a) => { const d = JSON.parse(localStorage.getItem('tw.quota') || '{}'); d.day = d.day || new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);"
                            " d.k = d.k || {}; d.k[a[0]] = Array.from({ length: a[1] }, (_, i) => 'fill' + i); localStorage.setItem('tw.quota', JSON.stringify(d)); }", [_T1202_KEY, lim])
                go(pg, again=True)
                s4 = st(pg)
                bar(pg, k)
                s5 = st(pg)
                pg.click(f'#adtBins button[data-b="{j}"]', force=True); pg.wait_for_timeout(450)
                s6 = st(pg)
                note = f"今日 {lim} 次已用完・Plus 以上可增加"
                ok(f"{tag} ④ 用完 {lim} 次：左點長條沒反應、右點級距沒反應、計數停在 {lim}、長條游標不是手指、只有一行「{note}」",
                   s4["out"] and s5["sel"] == [] and s6["sel"] == [] and s6["used"] == lim and s5["cur"] == "default" and s6["notes"] == [note] and len(s6["lit"]) == 11,
                   {"out": s4["out"], "sel5": s5["sel"], "sel6": s6["sel"], "used": s6["used"], "cur": s5["cur"], "notes": s6["notes"]})
                if sh and width == 1440:
                    pg.locator("#ovBreadthCard").screenshot(path=str(_t1202_pl.Path(sh) / f"1440_{name}_用完.png"))
            c.close()
    # 權限說明同步（Andy：「這邊有使用次數上限，記得也要同步在權限管理和會員權限那邊備註」）：權限管理頁、方案比較表都讀 features.js desc
    PHR = "用完左右兩邊一起鎖"
    c, _sent, _st = _sub_ctx(b, "admin", owner=True, plan="free", width=1440)
    pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(base + "#admin/perm", wait_until="domcontentloaded")
    ok(f"{T} 權限管理頁 #admin/perm 的 ov.advdec.tiles 說明寫了並排後的計次口徑（「{PHR}」）", bool(wait_until(pg, f"() => document.body.innerHTML.includes('{PHR}') ? 1 : 0", 20000)))
    pg.evaluate("() => { location.hash = '#pricing'; }")
    ok(f"{T} 會員方案比較 #pricing 的說明也同步（「{PHR}」）", bool(wait_until(pg, f"() => document.body.innerHTML.includes('{PHR}') ? 1 : 0", 20000)))
    # 公告檔在測試環境被 _sub_ctx 換成假通知，所以直接讀 repo 檔
    _nf = _t1202_pl.Path(__file__).resolve().parents[1] / "site" / "notices" / "features.json" if "__file__" in globals() else _t1202_pl.Path("site/notices/features.json")
    ok(f"{T} 功能更新公告有這則（f-20261202-advdec-link）", any(x.get("id") == "f-20261202-advdec-link" for x in __import__("json").loads(_nf.read_text(encoding="utf-8"))), str(_nf))
    c.close()
    ok(f"{T}：全程沒有網頁錯誤", not errs, errs[:5])


register("漲跌家數左右連動1202", lambda pg, b, base, code: t_advdec_link_1202(b, base, code))
