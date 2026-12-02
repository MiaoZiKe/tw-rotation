# 驗收段落「隱藏文章伺服器端1202」（site/articles.js artFile、workers/account-api/articles.js /v1/articles/file）
# 這支由 _uitest.py 用 exec 載入它自己的全域命名空間：ok()、wait_until()、SITE… 直接可用，不要 import _uitest。
# 不要在這裡寫三引號模組說明（會蓋掉 _uitest 的 __doc__）。
# flake8: noqa
# Andy 12-02：「隱藏分類／隱藏文章的全文，一般觀眾用 F12 或直接打網址都拿不到」。
# 正式站已不放 articles/ 的清單與全文 JSON，只經 Worker /v1/articles/file；這裡攔 Worker 路由模擬伺服器判權限：
#   ① 訪客：頻道分頁即使被打開（showhealing），伺服器回 not_found → 清單 0 篇；單篇伺服器回 not_found（站主單篇隱藏）→ 顯示讀不到、沒有內文；
#      而且前端「不會」退回去抓靜態檔（請求紀錄裡沒有 articles/healing/*.json）
#   ② 站主：伺服器給 → 清單有文章、單篇全文打得開。1440 與 390。
import json as _ah_json
import re as _ah_re

_AH_API = "https://acct1202.example.test"
_AH_ID = "2026-11-14-healing-resume"
_AH_TITLE = "48%求職青年"


def t_art_hidden_server_1202(b, base, code):
    T = "隱藏文章伺服器端1202"
    errs = []
    calls = []

    def handler(route):
        req = route.request
        path = _ah_re.sub(r"^https?://[^/]+", "", req.url).split("?")[0]
        if req.method == "OPTIONS":
            return route.fulfill(status=204, headers={"access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "POST"})
        try: body = _ah_json.loads(req.post_data or "{}")
        except Exception: body = {}
        tok = str(body.get("t") or "")
        email = tok[4:] if tok.startswith("tok-") else None
        adm = email == "andy@example.com"
        out, st = {}, 200
        if path == "/v1/me":
            out = {"user": {"email": email, "name": email.split("@")[0], "admin": adm}} if email else {"error": "auth"}
            st = 200 if email else 401
        elif path == "/v1/perm/me":
            out = {"who": "member" if email else "guest", "plan": "free", "planName": "免費會員", "feats": {}, "lims": {}}
        elif path == "/v1/plans/public":
            out = {"plans": []}
        elif path in ("/v1/beat", "/v1/track/batch"):
            out = {"ok": True, "n": 1}
        elif path == "/v1/articles/tabs":
            out = {"hidden": [] if adm else ["showhealing"]}   # 訪客這邊故意讓頻道「公開」，驗的是伺服器說不給時前端也拿不到
        elif path == "/v1/articles/file":
            fp = str(body.get("path") or "")
            m = _ah_re.fullmatch(r"(?:([a-z]{2,20})/)?([\w.-]{4,80})", fp)
            k, aid = (m.group(1), m.group(2)) if m else ("", "")
            aid = None if aid == "index" else aid
            calls.append((email or "訪客", k or "(一般)", aid))
            f = SITE / "articles" / (fp + ".json")
            # 模擬伺服器：一般清單、消息照給；頻道（healing）清單與單篇對非站主一律 not_found（＝頻道隱藏＋該篇被站主單篇隱藏）
            if m and f.is_file() and (adm or not k or k == "posts"): out = {"ok": True, "data": _ah_json.loads(f.read_text(encoding="utf-8"))}
            else: out, st = {"error": "not_found"}, 404
        route.fulfill(status=st, body=_ah_json.dumps(out), headers={"access-control-allow-origin": "*", "content-type": "application/json"})

    def ctx(email, w, stat):
        mob = w <= 640
        c = b.new_context(viewport={"width": w, "height": 844 if mob else 900}, **({"has_touch": True, "is_mobile": True} if mob else {}))
        init = "window.TW_ACCOUNT_OVERRIDE = " + _ah_json.dumps({"api": _AH_API}) + ";try{localStorage.setItem('tw.tour','done');localStorage.setItem('tw.live.on','0');"
        init += ("localStorage.setItem('tw.acct.tok'," + _ah_json.dumps("tok-" + email) + ");" if email else "localStorage.removeItem('tw.acct.tok');") + "}catch(e){}"
        c.add_init_script(init)
        c.route("**/fonts.googleapis.com/**", lambda r: r.abort())
        c.route(_AH_API + "/**", handler)
        pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(f"{w}:{e}"))
        pg.on("request", lambda r: stat.append(r.url) if _ah_re.search(r"/articles/(tech|ligu|caffaine|healing|posts)/[^/]+\.json", r.url) else None)
        return c, pg

    def open_(pg, hash_):
        pg.goto(base + hash_, wait_until="domcontentloaded")
        ag = pg.get_by_role("button", name="同意並繼續")
        if ag.count():
            try: ag.first.click(timeout=1500)
            except Exception: pass
        wait_until(pg, "() => !!document.querySelector('#artCats>button[data-cat=all]') || !!document.querySelector('#artPost')", 20000)
        pg.wait_for_timeout(1800)

    cards = "() => [...document.querySelectorAll('#artList .artc')].map(a => a.dataset.id + '|' + a.dataset.cat)"
    for W in (1440, 390):
        # ── 訪客：伺服器不給 → 看不到
        stat = []; calls.clear()
        c, pg = ctx(None, W, stat)
        open_(pg, "#articles/healing")
        wait_until(pg, "() => !!document.querySelector('#artList')", 8000); pg.wait_for_timeout(1200)
        lst = pg.evaluate(cards)
        ok(f"★ [{T}（{W}）] 訪客：頻道清單伺服器回 not_found → 沒有任何 healing 卡片（{len(lst)} 張）", not any(x.endswith("|healing") for x in lst), lst[:5])
        ok(f"★ [{T}（{W}）] 訪客：清單有去問伺服器（/v1/articles/file healing/index）", any(x[1] == "healing" and x[2] is None for x in calls), calls[:6])
        open_(pg, "#article/" + _AH_ID)
        wait_until(pg, "() => !!document.querySelector('#artErr') || !!document.querySelector('#artBody')", 15000)
        ok(f"★ [{T}（{W}）] 訪客：單篇直接連結伺服器回 not_found → 顯示讀不到、頁面沒有全文", pg.locator("#artErr").count() == 1 and pg.locator("#artBody").count() == 0 and "不敢投履歷" not in pg.inner_text("body"), pg.inner_text("#artPost")[:80] if pg.locator("#artPost").count() else "")
        ok(f"★ [{T}（{W}）] 訪客：伺服器說不給時，前端不會退回去抓靜態檔（沒有 articles/<頻道>/*.json 請求）", not stat, stat[:3])
        c.close()

        # ── 站主：伺服器給 → 看得到
        stat = []; calls.clear()
        c, pg = ctx("andy@example.com", W, stat)
        open_(pg, "#articles")
        wait_until(pg, "() => [...document.querySelectorAll('#artCats>button')].some(b => b.dataset.cat === 'healing' && b.getClientRects().length)", 10000)
        pg.locator("#artCats>button[data-cat=healing]").scroll_into_view_if_needed()
        pg.click("#artCats>button[data-cat=healing]")
        wait_until(pg, "() => document.querySelectorAll('#artList .artc').length > 0", 8000); pg.wait_for_timeout(800)
        lst = pg.evaluate(cards)
        ok(f"★ [{T}（{W}）] 站主：頻道清單經伺服器拿到（≥ 6 篇，含 {_AH_ID}）", len(lst) >= 6 and (_AH_ID + "|healing") in lst, lst[:4])
        ok(f"[{T}（{W}）] 站主：清單是經 Worker 拿的、沒有抓靜態檔", any(x[0] == "andy@example.com" and x[1] == "healing" for x in calls) and not stat, [calls[:3], stat[:3]])
        open_(pg, "#article/" + _AH_ID)
        wait_until(pg, "() => !!document.querySelector('#artPost .artttl')", 15000)
        ok(f"★ [{T}（{W}）] 站主：單篇全文打得開（標題含「{_AH_TITLE}」、有內文）", _AH_TITLE in (pg.inner_text("#artPost .artttl") if pg.locator("#artPost .artttl").count() else "") and pg.locator("#artBody").count() == 1, pg.inner_text("#artPost")[:80] if pg.locator("#artPost").count() else "")
        c.close()
    ok(f"{T}：全程沒有頁面例外", not errs, errs[:3])


register("隱藏文章伺服器端1202", lambda pg, b, base, code: t_art_hidden_server_1202(b, base, code))
