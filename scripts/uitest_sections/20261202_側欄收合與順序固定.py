# 驗收段落「側欄收合與順序固定1202」（site/layout4.js 群組收合、site/navdrag.js 順序合併規則）
# 這支由 _uitest.py 用 exec 載入它自己的全域命名空間：ok()、wait_until()… 直接可用，不要 import _uitest。
# 不要在這裡寫三引號模組說明（會蓋掉 _uitest 的 __doc__）。
# flake8: noqa
# Andy 12-02 兩件：
#   ④ 「頻道規劃」等群組標題的收合三角形點了沒反應 → 點三角形：整組（含各頁子項）真的收起、再點展開、重載後狀態仍在（localStorage l4.navFold）。
#   ⑤ 「我移動的分頁位置就固定不要動」→ 伺服器存了站主排好的順序後，重載、再「新增」分頁（已存順序裡沒有它）：
#      已存順序原樣不動，新分頁只附加在它自己群組的末端（大項、子項都一樣）。
# 假會員 Worker（page.route）：/v1/nav/order 回我們塞的順序（模擬站主排好後存在伺服器）；Andy 為管理者。
import json as _fx_json
import re as _fx_re

_FX_API = "https://fold1202.example.test"


def t_nav_fold_order_1202(b, base, code):
    T = "側欄收合與順序固定1202"
    errs = []
    # 站主排好的順序：族群與個股「只排了三項」（etf、industry、market），explore／tc／stock 當成之後新增、不在已存清單；
    # 頻道規劃子項只排了兩項；專案組內把 channels 排在 watch 前面。
    st = {"order": {"g": ["proj", "today", "money", "stock", "hist"],
                    "v": {"stock": ["etf", "industry", "market"], "proj": ["channels", "watch"]},
                    "s": {"channels": ["chn-review", "chn-overview"]}, "adm": []}}

    def handler(route):
        req = route.request
        path = _fx_re.sub(r"^https?://[^/]+", "", req.url).split("?")[0]
        if req.method == "OPTIONS":
            return route.fulfill(status=204, headers={"access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "POST"})
        try: body = _fx_json.loads(req.post_data or "{}")
        except Exception: body = {}
        tok = str(body.get("t") or "")
        email = tok[4:] if tok.startswith("tok-") else None
        out, status = {}, 200
        if path == "/v1/me":
            out, status = ({"user": {"email": email, "name": "andy", "admin": True}}, 200) if email else ({"error": "auth"}, 401)
        elif path == "/v1/perm/me":
            out = {"who": "member", "plan": "free", "planName": "免費會員", "feats": {}, "lims": {}}
        elif path == "/v1/plans/public":
            out = {"plans": []}
        elif path in ("/v1/beat", "/v1/track/batch"):
            out = {"ok": True, "n": 1}
        elif path == "/v1/nav/hidden":
            out = {"hidden": []}
        elif path == "/v1/nav/order":
            out = {"order": st["order"]}
        route.fulfill(status=status, body=_fx_json.dumps(out), headers={"access-control-allow-origin": "*", "content-type": "application/json"})

    c = b.new_context(viewport={"width": 1440, "height": 900})
    c.add_init_script("window.TW_ACCOUNT_OVERRIDE = " + _fx_json.dumps({"api": _FX_API}) + ";try{localStorage.setItem('tw.tour','done');localStorage.setItem('tw.live.on','0');localStorage.setItem('tw.acct.tok','tok-andy@example.com')}catch(e){}")
    c.route("**/fonts.googleapis.com/**", lambda r: r.abort())
    c.route(_FX_API + "/**", handler)
    pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))

    def open_():
        pg.goto(base + "#overview", wait_until="domcontentloaded")
        ag = pg.get_by_role("button", name="同意並繼續")
        if ag.count():
            try: ag.first.click(timeout=1500)
            except Exception: pass
        wait_until(pg, "() => !!document.querySelector('#tabs .l4grp[data-g=proj]') && !!document.querySelector('#tabs .tab[data-view=channels]') && !!window.TwNavOrder", 20000)
        pg.wait_for_timeout(1500)

    vis = "(s) => { const e = document.querySelector(s); return !!e && e.getClientRects().length > 0; }"
    ypos = "(sels) => sels.map(s => { const e = document.querySelector(s); return e && e.getClientRects().length ? Math.round(e.getBoundingClientRect().top) : -1; })"

    open_()
    # ═════════ ④ 群組收合
    ok(f"{T}：展開時「頻道規劃」大項與它的子項看得到", pg.evaluate(vis, "#tabs .tab[data-view=channels]") and pg.evaluate(vis, "#tabs .l4subtab[data-l4sub=chn-review]"))
    pg.click(".l4grp[data-g=proj] .car")
    pg.wait_for_timeout(300)
    ok(f"{T}：點「專案」三角形 → aria-expanded 變 false", pg.get_attribute(".l4grp[data-g=proj]", "aria-expanded") == "false")
    ok(f"{T}：收合後「頻道規劃」大項與六個子項都收起來了", not pg.evaluate(vis, "#tabs .tab[data-view=channels]") and not pg.evaluate(vis, "#tabs .l4subtab[data-l4sub=chn-review]") and not pg.evaluate(vis, "#tabs .l4subtab[data-l4sub=chn-overview]"))
    ok(f"{T}：收合後其他組不受影響（族群與個股的大項還在）", pg.evaluate(vis, "#tabs .tab[data-view=etf]"))
    pg.reload(wait_until="domcontentloaded"); open_()
    ok(f"{T}：重載後「專案」仍是收合（localStorage 記住）", pg.get_attribute(".l4grp[data-g=proj]", "aria-expanded") == "false" and not pg.evaluate(vis, "#tabs .l4subtab[data-l4sub=chn-review]"))
    pg.click(".l4grp[data-g=proj] .car"); pg.wait_for_timeout(300)
    ok(f"{T}：再點一次展開，大項與子項回來", pg.get_attribute(".l4grp[data-g=proj]", "aria-expanded") == "true" and pg.evaluate(vis, "#tabs .tab[data-view=channels]") and pg.evaluate(vis, "#tabs .l4subtab[data-l4sub=chn-review]"))
    # 「族群與個股」收合：tc／市場明細子項也要一起收（舊 CSS 清單漏過）
    pg.click(".l4grp[data-g=stock] .car"); pg.wait_for_timeout(300)
    ok(f"{T}：收合「族群與個股」→ 市場明細、題材（舊清單漏的 tc）都收起", not pg.evaluate(vis, "#tabs .tab[data-view=market]") and not pg.evaluate(vis, "#tabs .tab[data-view=tc]"))
    pg.click(".l4grp[data-g=stock] .car"); pg.wait_for_timeout(300)

    # ═════════ ⑤ 順序固定：已存順序原樣、新分頁附加在群組末端
    gs = pg.evaluate("() => [...document.querySelectorAll('#tabs .l4grp')].filter(e => e.getClientRects().length).sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top).map(e => e.dataset.g)")
    ok(f"{T}：組順序照站主排的（專案最上、今日市場第二；{gs}）", gs[:2] == ["proj", "today"], gs)
    y = pg.evaluate(ypos, ["#tabs .tab[data-view=etf]", "#tabs .tab[data-view=industry]", "#tabs .tab[data-view=market]", "#tabs .tab[data-view=explore]", "#tabs .tab[data-view=tc]"])
    ok(f"{T}：族群與個股：已存的 etf→industry→market 原樣在前（{y}）", -1 not in y[:3] and y[0] < y[1] < y[2], y)
    ok(f"{T}：新分頁（探索、題材）附加在這組末端、排在已存三項之後", -1 not in y[3:] and y[3] > y[2] and y[4] > y[2], y)
    ypr = pg.evaluate(ypos, ["#tabs .tab[data-view=channels]", "#tabs .tab[data-view=watch]", "#tabs .tab[data-view=portfolio]"])
    ok(f"{T}：專案：channels 照站主排在 watch 前面，沒排進去的 portfolio 在後（{ypr}）", ypr[0] < ypr[1] < ypr[2], ypr)
    ys = pg.evaluate(ypos, ["#tabs .l4subtab[data-l4sub=chn-review]", "#tabs .l4subtab[data-l4sub=chn-overview]", "#tabs .l4subtab[data-l4sub=chn-ch1]", "#tabs .l4subtab[data-l4sub=chn-scores]"])
    ok(f"{T}：頻道規劃子項：已存的 review→overview 原樣在前，新子項（ch1、scores）接在後面（{ys}）", ys[0] < ys[1] < ys[2] < ys[3] and -1 not in ys, ys)
    # 再模擬「又新增一個分頁」：把伺服器存的 stock 清單再砍掉一項（industry 變成「新的」）→ 重載，它跑到末端，其餘不動
    st["order"]["v"]["stock"] = ["etf", "industry"]
    pg.evaluate("() => localStorage.removeItem('tw.nav.ord')")
    pg.reload(wait_until="domcontentloaded"); open_()
    y2 = pg.evaluate(ypos, ["#tabs .tab[data-view=etf]", "#tabs .tab[data-view=industry]", "#tabs .tab[data-view=market]"])
    ok(f"{T}：再多一個「新分頁」：etf、industry 不動，market 改附加在末端（{y2}）", -1 not in y2 and y2[0] < y2[1] < y2[2], y2)
    ok(f"{T}：全程沒有頁面例外", not errs, errs[:3])
    c.close()


register("側欄收合與順序固定1202", lambda pg, b, base, code: t_nav_fold_order_1202(b, base, code))
