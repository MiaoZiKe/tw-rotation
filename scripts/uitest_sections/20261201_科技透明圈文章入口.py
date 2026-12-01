# 驗收段落「科技透明圈文章入口」（site/articles.js 科技透明圈分頁的「影片｜文章」切換與七大主群分類，2026-12-01）
# 由 _uitest.py 用 exec 載入：ok()、wait_until() 直接可用，不要 import _uitest。
# flake8: noqa
# Andy 12-01：「精選內容要多一個文章入口，和影片分開放，把做過的文章都放那邊」「文章需要按照類別分」。
# 真的操作（站主身分，1440 與 390）：點「文章」→ 網址、類別鈕、清單換；點類別篩選；點回「影片」；其他分頁不出現切換；文章直接連結打得開。
import os as _tx_os
import json as _tx_json
import re as _tx_re

_TX_API = "https://acct1201tx.example.test"
_TX_ID = "2026-11-15-tech-2nm"
_TX_TITLE = "兩奈米不是尺寸"


def t_tc_text_1201(b, base, code):
    T = "科技透明圈文章入口"
    errs = []

    def handler(route):
        req = route.request
        path = _tx_re.sub(r"^https?://[^/]+", "", req.url).split("?")[0]
        if req.method == "OPTIONS":
            return route.fulfill(status=204, headers={"access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "POST"})
        try: body = _tx_json.loads(req.post_data or "{}")
        except Exception: body = {}
        tok = str(body.get("t") or "")
        email = tok[4:] if tok.startswith("tok-") else None
        out = {}
        if path == "/v1/me":
            out = {"user": {"email": email, "name": email.split("@")[0], "admin": email == "andy@example.com"}} if email else {"error": "auth"}
        elif path == "/v1/perm/me":
            out = {"who": "member" if email else "guest", "plan": "free", "planName": "免費會員", "feats": {}, "lims": {}}
        elif path == "/v1/plans/public":
            out = {"plans": []}
        elif path in ("/v1/beat", "/v1/track/batch"):
            out = {"ok": True, "n": 1}
        elif path == "/v1/articles/tabs":
            out = {"hidden": []}
        route.fulfill(status=200 if out.get("error") != "auth" else 401, body=_tx_json.dumps(out), headers={"access-control-allow-origin": "*", "content-type": "application/json"})

    def ctx(email, w):
        mob = w <= 640
        c = b.new_context(viewport={"width": w, "height": 844 if mob else 900}, **({"has_touch": True, "is_mobile": True} if mob else {}))
        init = "window.TW_ACCOUNT_OVERRIDE = " + _tx_json.dumps({"api": _TX_API}) + ";try{localStorage.setItem('tw.tour','done');localStorage.setItem('tw.live.on','0');"
        init += ("localStorage.setItem('tw.acct.tok'," + _tx_json.dumps("tok-" + email) + ");" if email else "localStorage.removeItem('tw.acct.tok');") + "}catch(e){}"
        c.add_init_script(init)
        c.route("**/fonts.googleapis.com/**", lambda r: r.abort())
        c.route(_TX_API + "/**", handler)
        pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(f"{w}:{e}"))
        return c, pg

    def open_(pg, hash_):
        pg.goto(base + hash_, wait_until="domcontentloaded")
        ag = pg.get_by_role("button", name="同意並繼續")
        if ag.count():
            try: ag.first.click(timeout=1500)
            except Exception: pass
        wait_until(pg, "() => !!document.querySelector('#artCats>button[data-cat=all]') || !!document.querySelector('#artPost')", 20000)
        pg.wait_for_timeout(1500)

    shot = _tx_os.environ.get("TW_SHOT_DIR", "")
    for w in (1440, 390):
        c, pg = ctx("andy@example.com", w)
        try:
            open_(pg, "#articles/tech")
            wait_until(pg, "() => document.querySelectorAll('#artList .artc').length > 0", 15000)
            k = pg.evaluate("() => { const b = document.querySelector('#artKind'); return b && !b.hidden ? [...b.querySelectorAll('button')].map(x => [x.dataset.kind, x.classList.contains('on'), x.textContent]) : null }")
            ok(f"[{T}] {w} 科技透明圈分頁有「影片｜文章」兩格、預設影片", bool(k) and len(k) == 2 and k[0][0] == "video" and k[0][1], str(k))
            nv = pg.evaluate("() => document.querySelectorAll('#artList .artc').length")
            pg.click("#artKind button[data-kind=text]"); pg.wait_for_timeout(1200)
            st = pg.evaluate("() => ({h: location.hash, kind: document.querySelector('#artCard').dataset.kind, tg: document.querySelectorAll('#artStage button[data-tg]').length, n: document.querySelectorAll('#artList .artc').length})")
            ok(f"[{T}] {w} 點「文章」→ 網址 #articles/tech/text、類別鈕 9 顆、清單換成文章（影片 {nv} 篇→文章 {st['n']} 篇）",
               st["h"] == "#articles/tech/text" and st["kind"] == "text" and st["tg"] == 9 and 0 < st["n"] < nv, str(st))
            if shot: pg.screenshot(path=f"{shot}/tc_text_{w}.png")
            pg.click("#artStage button[data-tg=c1]"); pg.wait_for_timeout(500)
            e1 = pg.evaluate("() => ({n: document.querySelectorAll('#artList .artc').length, e: !!document.querySelector('#artEmpty')})")
            pg.click("#artStage button[data-tg=c4]"); pg.wait_for_timeout(500)
            n4 = pg.evaluate("() => document.querySelectorAll('#artList .artc').length")
            ok(f"[{T}] {w} 類別篩選真的換清單（缺人 0 篇＋空白提示、選科系 {n4} 篇）", e1["n"] == 0 and e1["e"] and n4 > 0, f"{e1} {n4}")
            pg.click("#artKind button[data-kind=video]"); pg.wait_for_timeout(1200)
            back = pg.evaluate("() => ({h: location.hash, n: document.querySelectorAll('#artList .artc').length, stg: document.querySelectorAll('#artStage button[data-stage]').length})")
            ok(f"[{T}] {w} 點回「影片」→ 影片清單與上中下游分類回來", back["h"] == "#articles/tech" and back["n"] == nv and back["stg"] == 6, str(back))
            open_(pg, "#articles")
            hid = pg.evaluate("() => { const b = document.querySelector('#artKind'); return !b || b.hidden }")
            ok(f"[{T}] {w} 其他分頁（全部文章）不顯示影片／文章切換", hid)
            open_(pg, "#article/2026-12-01-tech-art-master-vs-bachelor")
            wait_until(pg, "() => !!document.querySelector('#artPost h4')", 15000)
            ok(f"[{T}] {w} 文章直接連結打得開、有小標與表格", pg.evaluate("() => document.querySelectorAll('#artPost h4').length > 2 && !!document.querySelector('#artPost table')"))
            if w > 640:
                ow = pg.evaluate("() => document.documentElement.scrollWidth <= innerWidth + 1")
            else:
                ow = pg.evaluate("() => document.documentElement.scrollWidth <= innerWidth + 1")
            ok(f"[{T}] {w} 沒有橫向捲動", ow)
        finally:
            c.close()
    ok(f"[{T}] 沒有頁面錯誤", not errs, "; ".join(errs[:3]))


register("科技透明圈文章入口", lambda pg, b, base, code: t_tc_text_1201(b, base, code))
