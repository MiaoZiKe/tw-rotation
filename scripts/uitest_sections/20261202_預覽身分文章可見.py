# 驗收段落「預覽身分文章可見1202」（site/owner_preview.js 白名單、site/articles.js artFile）
# 這支由 _uitest.py 用 exec 載入：ok()、wait_until()、SITE、register 直接可用，不要 import _uitest。
# flake8: noqa
# 12-02 21:37 Andy 截圖：身分預覽切 Pro（其他身分也一樣）時盤前消息「尚無盤前消息」、科技透明圈 0 篇。
# 根因：文章改走 Worker /v1/articles/file 後，身分預覽的 TwAccount.call 白名單沒有這條 → 回假的成功（沒資料）→ 退回靜態檔（正式站已刪）→ 0 篇。
# 驗：無痕訪客、站主預覽「訪客／註冊會員／Plus／Pro」四種，盤前消息有標題、科技透明圈清單 > 0 篇（1440 與 390）。
import json as _pv_json
import re as _pv_re

_PV_API = "https://acct1202pv.example.test"


def t_preview_articles_1202(b, base, code):
    T = "預覽身分文章可見1202"
    errs = []
    pre = _pv_json.loads((SITE / "articles" / "premarket.json").read_text(encoding="utf-8"))
    ttl = next((it.get("title") for d in pre.get("days", []) for it in d.get("items", []) if it.get("title")), "")

    def handler(route):
        req = route.request
        path = _pv_re.sub(r"^https?://[^/]+", "", req.url).split("?")[0]
        if req.method == "OPTIONS":
            return route.fulfill(status=204, headers={"access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "POST"})
        try: body = _pv_json.loads(req.post_data or "{}")
        except Exception: body = {}
        tok = str(body.get("t") or "")
        email = tok[4:] if tok.startswith("tok-") else None
        out, st = {}, 200
        if path == "/v1/me":
            out = {"user": {"email": email, "name": "andy", "admin": True, "owner": True}} if email else {"error": "auth"}
            st = 200 if email else 401
        elif path == "/v1/perm/me":
            out = {"who": "admin" if email else "guest", "plan": "free", "planName": "免費會員", "feats": {}, "lims": {}}
        elif path == "/v1/plans/public":
            out = {"plans": []}
        elif path == "/v1/articles/tabs":
            out = {"hidden": ["showtech"]}
        elif path == "/v1/articles/file":
            fp = str(body.get("path") or "")
            f = SITE / "articles" / (fp + ".json")
            if _pv_re.fullmatch(r"(?:[a-z]{2,20}/)?[\w.-]{4,80}", fp) and f.is_file(): out = {"ok": True, "data": _pv_json.loads(f.read_text(encoding="utf-8"))}
            else: out, st = {"error": "not_found"}, 404
        else:
            out = {"ok": True}
        route.fulfill(status=st, body=_pv_json.dumps(out), headers={"access-control-allow-origin": "*", "content-type": "application/json"})

    def ctx(tier, w):
        mob = w <= 640
        c = b.new_context(viewport={"width": w, "height": 844 if mob else 900}, **({"has_touch": True, "is_mobile": True} if mob else {}))
        init = "window.TW_ACCOUNT_OVERRIDE = " + _pv_json.dumps({"api": _PV_API}) + ";try{localStorage.setItem('tw.tour','done');localStorage.setItem('tw.live.on','0');"
        init += ("localStorage.setItem('tw.acct.tok','tok-andy@example.com');localStorage.setItem('tw.opv'," + _pv_json.dumps(tier) + ");") if tier else "localStorage.removeItem('tw.acct.tok');"
        init += "}catch(e){}"
        c.add_init_script(init)
        c.route("**/fonts.googleapis.com/**", lambda r: r.abort())
        c.route(_PV_API + "/**", handler)
        # 正式站已經沒有這些靜態檔：攔成 404，確保驗的是 Worker 那條路
        c.route(_pv_re.compile(r".*/articles/(index|premarket|postmarket|posts/.*|(tech|ligu|caffaine|healing)/[^/]+)\.json(\?.*)?$"), lambda r: r.fulfill(status=404, body="nf"))
        pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(f"{w}:{e}"))
        return c, pg

    def open_(pg, hash_):
        pg.goto(base + hash_, wait_until="domcontentloaded")
        ag = pg.get_by_role("button", name="同意並繼續")
        if ag.count():
            try: ag.first.click(timeout=1500)
            except Exception: pass
        pg.wait_for_timeout(2500)

    for W in (1440, 390):
        for tier, nm in (("", "無痕訪客"), ("guest", "預覽訪客"), ("free", "預覽註冊會員"), ("plus", "預覽Plus"), ("pro", "預覽Pro")):
            c, pg = ctx(tier, W)
            open_(pg, "#articles/premarket")
            got = wait_until(pg, "() => { const e = document.body; return !e.innerText.includes('尚無盤前消息') && e.innerText.includes(" + _pv_json.dumps(ttl) + "); }", 12000) if ttl else False
            ok(f"★ [{T}（{W}）] {nm}：盤前消息有內容（含「{ttl[:12]}」、不是「尚無盤前消息」）", bool(got), pg.inner_text("body")[:120])
            open_(pg, "#articles/tech")
            n = 0
            if wait_until(pg, "() => document.querySelectorAll('#artList .artc').length > 0", 12000): n = pg.locator("#artList .artc").count()
            ok(f"★ [{T}（{W}）] {nm}：科技透明圈清單 > 0 篇（{n} 篇）", n > 0, n)
            c.close()
    ok(f"{T}：全程沒有頁面例外", not errs, errs[:3])


register("預覽身分文章可見1202", lambda pg, b, base, code: t_preview_articles_1202(b, base, code))
