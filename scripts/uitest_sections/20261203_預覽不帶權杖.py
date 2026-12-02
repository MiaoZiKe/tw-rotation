# 驗收段落「預覽不帶權杖1203」（site/owner_preview.js 預覽中 call 加 {anon:1}、site/account.js call 第四參數）
# 這支由 _uitest.py 用 exec 載入：ok()、wait_until()、SITE、register 直接可用，不要 import _uitest。
# flake8: noqa
# 12-03 Andy「OK」：身分預覽中呼叫 Worker 不帶站主權杖，完全當一般人（看不到隱藏分類）；離開預覽恢復。
# 模擬伺服器：healing 頻道（分頁設成公開）清單只給帶站主權杖的人，沒權杖回 not_found。
# 驗：預覽四身分 → 除了 /v1/me 以外所有 Worker 請求都沒有 t、healing 0 篇、一般文章（全部）照樣看得到、預覽列還在；
#     站主沒預覽（＝離開預覽後）→ healing 看得到、請求有帶 t。1440 與 390。
import json as _pa_json
import re as _pa_re

_PA_API = "https://acct1203pa.example.test"


def t_preview_anon_1203(b, base, code):
    T = "預覽不帶權杖1203"
    errs = []
    sent = []
    pre = _pa_json.loads((SITE / "articles" / "premarket.json").read_text(encoding="utf-8"))
    ttl = next((it.get("title") for d in pre.get("days", []) for it in d.get("items", []) if it.get("title")), "")

    def handler(route):
        req = route.request
        path = _pa_re.sub(r"^https?://[^/]+", "", req.url).split("?")[0]
        if req.method == "OPTIONS":
            return route.fulfill(status=204, headers={"access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "POST"})
        try: body = _pa_json.loads(req.post_data or "{}")
        except Exception: body = {}
        tok = str(body.get("t") or "")
        email = tok[4:] if tok.startswith("tok-") else None
        out, st = {}, 200
        if path != "/v1/me": sent.append((path, bool(tok)))
        if path == "/v1/me":
            out = {"user": {"email": email, "name": "andy", "admin": True, "owner": True}} if email else {"error": "auth"}
            st = 200 if email else 401
        elif path == "/v1/perm/me":
            out = {"who": "admin" if email else "guest", "plan": "free", "planName": "免費會員", "feats": {}, "lims": {}}
        elif path == "/v1/plans/public":
            out = {"plans": []}
        elif path == "/v1/articles/tabs":
            out = {"hidden": ["showtech", "showhealing"]}
        elif path == "/v1/articles/file":
            fp = str(body.get("path") or "")
            f = SITE / "articles" / (fp + ".json")
            if fp.startswith("healing/") and not email: out, st = {"error": "not_found"}, 404
            elif _pa_re.fullmatch(r"(?:[a-z]{2,20}/)?[\w.-]{4,80}", fp) and f.is_file(): out = {"ok": True, "data": _pa_json.loads(f.read_text(encoding="utf-8"))}
            else: out, st = {"error": "not_found"}, 404
        else:
            out = {"ok": True}
        route.fulfill(status=st, body=_pa_json.dumps(out), headers={"access-control-allow-origin": "*", "content-type": "application/json"})

    def ctx(tier, w):
        mob = w <= 640
        c = b.new_context(viewport={"width": w, "height": 844 if mob else 900}, **({"has_touch": True, "is_mobile": True} if mob else {}))
        init = "window.TW_ACCOUNT_OVERRIDE = " + _pa_json.dumps({"api": _PA_API}) + ";try{localStorage.setItem('tw.tour','done');localStorage.setItem('tw.live.on','0');"
        init += "localStorage.setItem('tw.acct.tok','tok-andy@example.com');" + ("localStorage.setItem('tw.opv'," + _pa_json.dumps(tier) + ");" if tier else "localStorage.removeItem('tw.opv');")
        init += "}catch(e){}"
        c.add_init_script(init)
        c.route("**/fonts.googleapis.com/**", lambda r: r.abort())
        c.route(_PA_API + "/**", handler)
        # 正式站已經沒有這些靜態檔：攔成 404，確保驗的是 Worker 那條路
        c.route(_pa_re.compile(r".*/articles/(index|premarket|postmarket|posts/.*|(tech|ligu|caffaine|healing)/[^/]+)\.json(\?.*)?$"), lambda r: r.fulfill(status=404, body="nf"))
        pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(f"{w}:{e}"))
        return c, pg

    def open_(pg, hash_):
        pg.goto(base + hash_, wait_until="domcontentloaded")
        ag = pg.get_by_role("button", name="同意並繼續")
        if ag.count():
            try: ag.first.click(timeout=1500)
            except Exception: pass
        pg.wait_for_timeout(2500)
        if pg.locator("#artList [data-wide]").count(): pg.click("#artList [data-wide]"); pg.wait_for_timeout(800)   # 本機索引只有較舊文章：放寬到全部日期

    for W in (1440, 390):
        for tier, nm in (("guest", "預覽訪客"), ("free", "預覽註冊會員"), ("plus", "預覽Plus"), ("pro", "預覽Pro"), ("", "站主（離開預覽）")):
            sent.clear()
            c, pg = ctx(tier, W)
            open_(pg, "#articles/healing")
            wait_until(pg, "() => document.querySelectorAll('#artList .artc').length > 0", 6000 if tier else 12000)
            n = pg.locator("#artList .artc[data-cat=healing]").count()
            withT = sorted({p for p, t in sent if t})
            if tier:
                ok(f"★ [{T}（{W}）] {nm}：Worker 請求（/v1/me 以外）都沒帶站主權杖", sent and not withT, [withT, len(sent)])
                ok(f"★ [{T}（{W}）] {nm}：伺服器當一般人 → 隱藏頻道 healing 0 篇（{n} 篇）", n == 0, n)
                ok(f"[{T}（{W}）] {nm}：預覽列還在（/v1/me 照帶權杖，預覽沒有失效）", pg.locator("#opvExit").count() == 1)
                open_(pg, "#articles")
                m = pg.locator("#artList .artc").count() if wait_until(pg, "() => document.querySelectorAll('#artList .artc').length > 0", 12000) else 0
                ok(f"★ [{T}（{W}）] {nm}：公開文章照樣看得到（{m} 篇）", m > 0, m)
            else:
                ok(f"★ [{T}（{W}）] {nm}：請求恢復帶權杖、healing 看得到（{n} 篇）", n > 0 and "/v1/articles/file" in withT, [n, withT])
            c.close()
    ok(f"{T}：全程沒有頁面例外", not errs, errs[:3])


register("預覽不帶權杖1203", lambda pg, b, base, code: t_preview_anon_1203(b, base, code))
