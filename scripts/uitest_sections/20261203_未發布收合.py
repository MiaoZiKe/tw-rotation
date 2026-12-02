# 驗收段落「未發布收合1203」（site/articles.js paintList 的「未發布／已隱藏（只有站主看得到）」分組）
# 這支由 _uitest.py 用 exec 載入它自己的全域命名空間：ok()、wait_until()、SITE… 直接可用，不要 import _uitest。
# 不要在這裡寫三引號模組說明（會蓋掉 _uitest 的 __doc__）。
# flake8: noqa
# 12-03 主控轉達：「▸ 未發布／已隱藏」標頭是收起狀態但卡片仍顯示、點了收不起來。
# 根因：.artgrid 是 display:grid，蓋掉 hidden 屬性。修法：.artgrid[hidden]{display:none}；這一組一律預設收起，展開過才記本機。
# 真操作：站主（Worker 攔截模擬）→ #articles → 該組預設收起、卡片看不到 → 點標頭展開、卡片看得到 → 再點收起 → 重新整理維持上次狀態。1440 與 390。
import json as _pf_json
import re as _pf_re

_PF_API = "https://acct1203.example.test"


def t_art_pend_fold_1203(b, base, code):
    T = "未發布收合1203"
    errs = []
    idx = _pf_json.loads((SITE / "articles" / "index.json").read_text(encoding="utf-8"))
    ids = [a["id"] for a in (idx.get("articles") or idx.get("items") or []) if a.get("id")][:2]

    def handler(route):
        req = route.request
        path = _pf_re.sub(r"^https?://[^/]+", "", req.url).split("?")[0]
        if req.method == "OPTIONS":
            return route.fulfill(status=204, headers={"access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "POST"})
        out, st = {}, 200
        if path == "/v1/me":
            out = {"user": {"email": "andy@example.com", "name": "andy", "admin": True}}
        elif path == "/v1/perm/me":
            out = {"who": "member", "plan": "pro", "planName": "Pro", "feats": {}, "lims": {}}
        elif path == "/v1/plans/public":
            out = {"plans": []}
        elif path == "/v1/articles/hidden":
            out = {"ids": ids}
        elif path == "/v1/articles/tabs":
            out = {"hidden": []}
        elif path == "/v1/articles/file":
            try: fp = str(_pf_json.loads(req.post_data or "{}").get("path") or "")
            except Exception: fp = ""
            f = SITE / "articles" / (fp + ".json")
            if _pf_re.fullmatch(r"(?:[a-z]{2,20}/)?[\w.-]{4,80}", fp) and f.is_file(): out = {"ok": True, "data": _pf_json.loads(f.read_text(encoding="utf-8"))}
            else: out, st = {"error": "not_found"}, 404
        else:
            out = {"ok": True}
        route.fulfill(status=st, body=_pf_json.dumps(out), headers={"access-control-allow-origin": "*", "content-type": "application/json"})

    pend = "#artList section.s-pend"
    vis = "() => { const g = document.querySelector('#artList section.s-pend .artgrid'); if (!g) return -1; return [...g.querySelectorAll('.artc')].filter(c => c.getClientRects().length && c.offsetHeight > 0).length; }"
    for W in (1440, 390):
        mob = W <= 640
        c = b.new_context(viewport={"width": W, "height": 844 if mob else 900}, **({"has_touch": True, "is_mobile": True} if mob else {}))
        c.add_init_script("window.TW_ACCOUNT_OVERRIDE = " + _pf_json.dumps({"api": _PF_API}) + ";try{localStorage.setItem('tw.tour','done');localStorage.setItem('tw.live.on','0');localStorage.setItem('tw.acct.tok','tok-andy');if(!sessionStorage.getItem('pf1203')){localStorage.removeItem('tw.art.stgfold');sessionStorage.setItem('pf1203','1');}}catch(e){}")
        c.route("**/fonts.googleapis.com/**", lambda r: r.abort())
        c.route(_PF_API + "/**", handler)
        pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(f"{W}:{e}"))
        pg.goto(base + "#articles", wait_until="domcontentloaded")
        ag = pg.get_by_role("button", name="同意並繼續")
        if ag.count():
            try: ag.first.click(timeout=1500)
            except Exception: pass
        wait_until(pg, "() => !!document.querySelector('#artList .artc, #artList [data-wide]')", 20000)
        if pg.locator("#artList [data-wide]").count(): pg.click("#artList [data-wide]")   # 本機索引只有較舊文章：放寬到全部日期
        wait_until(pg, f"() => !!document.querySelector('{pend}')", 20000); pg.wait_for_timeout(800)
        ok(f"★ [{T}（{W}）] 站主清單有「未發布／已隱藏」這一組", pg.locator(pend).count() == 1)
        h = pg.locator(pend + " > .artsech")
        n0 = pg.evaluate(vis)
        ok(f"★ [{T}（{W}）] 預設收起：標頭 ▸、aria-expanded=false、卡片看不到（看得到 {n0} 張）", n0 == 0 and h.get_attribute("aria-expanded") == "false" and "▸" in h.inner_text(), [n0, h.get_attribute("aria-expanded")])
        h.scroll_into_view_if_needed(); h.click(); pg.wait_for_timeout(300)
        n1 = pg.evaluate(vis)
        ok(f"★ [{T}（{W}）] 點標頭展開：卡片看得到（{n1} 張）、標頭 ▾", n1 >= 1 and h.get_attribute("aria-expanded") == "true" and "▾" in h.inner_text(), n1)
        h.click(); pg.wait_for_timeout(300)
        n2 = pg.evaluate(vis)
        ok(f"★ [{T}（{W}）] 再點一次收得起來：卡片看不到（{n2} 張）", n2 == 0 and h.get_attribute("aria-expanded") == "false", n2)
        h.click(); pg.wait_for_timeout(300)
        pg.reload(wait_until="domcontentloaded")
        wait_until(pg, "() => !!document.querySelector('#artList .artc, #artList [data-wide]')", 20000)
        if pg.locator("#artList [data-wide]").count(): pg.click("#artList [data-wide]")
        wait_until(pg, f"() => !!document.querySelector('{pend}')", 20000); pg.wait_for_timeout(800)
        n3 = pg.evaluate(vis)
        ok(f"★ [{T}（{W}）] 展開後重新整理：記住展開（卡片 {n3} 張）", n3 >= 1, n3)
        c.close()
    ok(f"{T}：全程沒有頁面例外", not errs, errs[:3])


register("未發布收合1203", lambda pg, b, base, code: t_art_pend_fold_1203(b, base, code))
