# 驗收段落「在線徽章限站主1203」（site/account.js ownerView、#acctOnline／#acctOnPop）
# 由 _uitest.py 用 exec 載入：ok()、wait_until()、register 直接可用，不要 import _uitest。
# flake8: noqa
# Andy 12-03 00:56：「一般人能看到人數，點擊無法看到其他資訊」（截圖在身分預覽中）。
# 驗：無痕訪客、站主預覽訪客／Pro → 看得到「N 人在線」、點了不出名單面板、游標不是手指；站主本人 → 點了出面板。1440 與 390。
import json as _ol_json
import re as _ol_re

_OL_API = "https://acct1203ol.example.test"


def t_online_badge_1203(b, base, code):
    T = "在線徽章限站主1203"
    errs = []

    def handler(route):
        req = route.request
        path = _ol_re.sub(r"^https?://[^/]+", "", req.url).split("?")[0]
        if req.method == "OPTIONS":
            return route.fulfill(status=204, headers={"access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "POST"})
        try: body = _ol_json.loads(req.post_data or "{}")
        except Exception: body = {}
        email = str(body.get("t") or "")[4:] or None
        out, st = {"ok": True}, 200
        if path == "/v1/me":
            out, st = ({"user": {"email": email, "name": "andy", "admin": True, "owner": True}}, 200) if email else ({"error": "auth"}, 401)
        elif path == "/v1/perm/me":
            out = {"who": "admin" if email else "guest", "plan": "free", "feats": {}, "lims": {}}
        elif path == "/v1/plans/public":
            out = {"plans": []}
        elif path == "/v1/beat":
            out = {"ok": True, "n": 7, "today": 30}
        elif path == "/v1/admin/online":
            out, st = ({"total": 7, "guests": 6, "users": [{"name": "測試", "email": "x@example.com", "route": "#overview", "seen": 0}]}, 200) if email else ({"error": "forbidden"}, 403)
        route.fulfill(status=st, body=_ol_json.dumps(out), headers={"access-control-allow-origin": "*", "content-type": "application/json"})

    def ctx(mode, w):
        mob = w <= 640
        c = b.new_context(viewport={"width": w, "height": 844 if mob else 900}, **({"has_touch": True, "is_mobile": True} if mob else {}))
        init = "window.TW_ACCOUNT_OVERRIDE = " + _ol_json.dumps({"api": _OL_API}) + ";try{localStorage.setItem('tw.tour','done');localStorage.setItem('tw.live.on','0');"
        if mode == "anon": init += "localStorage.removeItem('tw.acct.tok');localStorage.removeItem('tw.opv');"
        else: init += "localStorage.setItem('tw.acct.tok','tok-andy@example.com');" + ("localStorage.removeItem('tw.opv');" if mode == "owner" else "localStorage.setItem('tw.opv'," + _ol_json.dumps(mode) + ");")
        c.add_init_script(init + "}catch(e){}")
        c.route("**/fonts.googleapis.com/**", lambda r: r.abort())
        c.route(_OL_API + "/**", handler)
        pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(f"{w}:{e}"))
        return c, pg

    for W in (1440, 390):
        for mode, nm, want in (("anon", "無痕訪客", False), ("guest", "預覽訪客", False), ("pro", "預覽Pro", False), ("owner", "站主本人", True)):
            c, pg = ctx(mode, W)
            pg.goto(base + "#overview", wait_until="domcontentloaded")
            ag = pg.get_by_role("button", name="同意並繼續")
            if ag.count():
                try: ag.first.click(timeout=1500)
                except Exception: pass
            vis = wait_until(pg, "() => { const e = document.getElementById('acctOnline'); return !!e && !e.hidden && e.getClientRects().length > 0 && /人在線/.test(e.textContent); }", 15000)
            # 手機 390 未登入時頂欄本來就不放徽章（人數在「更多」選單那列），沒有徽章就沒有可點的東西，不算錯
            ok(f"[{T}（{W}）] {nm}：看得到「N 人在線」", bool(vis) or (W <= 640 and mode in ("anon", "guest")))
            if not vis: c.close(); continue
            cur = pg.evaluate("() => getComputedStyle(document.getElementById('acctOnline')).cursor")
            pg.evaluate("() => document.getElementById('acctOnline').click()")
            pg.wait_for_timeout(1500)
            pop = pg.evaluate("() => { const p = document.getElementById('acctOnPop'); return !!p && !p.hidden && p.getClientRects().length > 0; }")
            txt = pg.evaluate("() => (document.getElementById('acctOnPop') || {}).innerText || ''")
            if want:
                ok(f"★ [{T}（{W}）] {nm}：點徽章展開名單面板（含會員名單）", pop and "測試" in txt, txt[:80])
                ok(f"[{T}（{W}）] {nm}：游標是手指", cur == "pointer", cur)
            else:
                ok(f"★ [{T}（{W}）] {nm}：點徽章不展開任何面板", not pop, txt[:80])
                ok(f"★ [{T}（{W}）] {nm}：游標不是手指", cur != "pointer", cur)
            c.close()
    ok(f"{T}：全程沒有頁面例外", not errs, errs[:3])


register("在線徽章限站主1203", lambda pg, b, base, code: t_online_badge_1203(b, base, code))
