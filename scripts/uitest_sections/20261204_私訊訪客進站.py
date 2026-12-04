# 驗收段落「私訊訪客進站」（site/articles.js dmGuest／dmLim／dmLocked、features.js art.dm.n）
# 這支由 _uitest.py 用 exec 載入它自己的全域命名空間：ok()、wait_until()… 直接可用，不要 import _uitest。
# 不要在這裡寫三引號模組說明（會蓋掉 _uitest 的 __doc__）。
# flake8: noqa
# Andy 12-04：「需要修改我科技頻道私訊的連結，若他是訪客，由私訊連結點入，還是可以看到其他文章和其他功能，但就是會限制文章數量」。
# 真的操作（訪客、沒登入，1440 與 390）：帶私訊碼進站讀那一篇 → 點側欄去總覽（畫面真的換）→ 回精選文章看得到「科技透明圈」分頁與清單 →
# 連讀頻道其他文章 5 篇（訪客預設 art.dm.n＝5，私訊連的那篇不算）→ 第 6 篇出現註冊卡、內文不在 DOM → 按卡上的鈕跳登入視窗。
# 測試碼是假的（只在這支用），真碼不進 repo；伺服器那層計數由 workers/account-api/tests/hidden_articles.test.mjs 驗。
import hashlib as _dm_hash
import json as _dm_json
import re as _dm_re

_DM_API = "https://acct1204.example.test"
_DM_ID = "2026-11-15-tech-2nm"
_DM_MORE = ["2026-11-16-tech-euv", "2026-11-17-tech-offer", "2026-11-17-tech-yield", "2026-11-18-tech-packaging", "2026-11-19-tech-hbm", "2026-11-21-tech-cooling"]
_DM_CODE = "dmtest1204"


def t_dm_guest_1204(b, base, code):
    T = "私訊訪客進站"
    errs = []
    h = _dm_hash.sha256(_DM_CODE.encode()).hexdigest()

    def handler(route):
        req = route.request
        path = _dm_re.sub(r"^https?://[^/]+", "", req.url).split("?")[0]
        if req.method == "OPTIONS":
            return route.fulfill(status=204, headers={"access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "POST"})
        out = {}
        if path == "/v1/me":
            out = {"error": "auth"}
        elif path == "/v1/perm/me":
            out = {"who": "guest", "plan": "guest", "planName": "訪客", "feats": {}, "lims": {}}
        elif path == "/v1/plans/public":
            out = {"plans": []}
        elif path in ("/v1/beat", "/v1/track/batch"):
            out = {"ok": True, "n": 1}
        elif path == "/v1/articles/tabs":
            out = {"hidden": []}
        route.fulfill(status=401 if out.get("error") == "auth" else 200, body=_dm_json.dumps(out), headers={"access-control-allow-origin": "*", "content-type": "application/json"})

    def ctx(w):
        mob = w <= 640
        c = b.new_context(viewport={"width": w, "height": 844 if mob else 900}, **({"has_touch": True, "is_mobile": True} if mob else {}))
        init = "window.TW_ACCOUNT_OVERRIDE = " + _dm_json.dumps({"api": _DM_API}) + ";try{localStorage.setItem('tw.tour','done');localStorage.setItem('tw.live.on','0');localStorage.removeItem('tw.acct.tok');"
        init += "if(!sessionStorage.getItem('zzDm')){localStorage.removeItem('tw.chunl');localStorage.removeItem('tw.dm.reads');sessionStorage.setItem('zzDm','1')}}catch(e){}"
        c.add_init_script(init)
        c.route("**/fonts.googleapis.com/**", lambda r: r.abort())
        c.route("**/articles/unlock.json*", lambda r: r.fulfill(status=200, content_type="application/json", body=_dm_json.dumps({"tech": {"sha256": [h]}})))
        c.route(_DM_API + "/**", handler)
        pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(f"{w}:{e}"))
        return c, pg

    post_ready = "() => !!document.querySelector('#artPost .artttl')"

    def open_(pg, url, sel=post_ready):
        pg.goto(url, wait_until="domcontentloaded")
        ag = pg.get_by_role("button", name="同意並繼續")
        if ag.count():
            try: ag.first.click(timeout=1500)
            except Exception: pass
        wait_until(pg, sel, 20000)
        pg.wait_for_timeout(1200)

    tabvis = "() => { const b = document.querySelector('#artCats>button[data-cat=tech]'); return !!b && !b.hidden && b.getClientRects().length > 0; }"
    chl = "() => { const e = document.getElementById('artChl'); return e ? e.dataset.st : ''; }"
    body_n = "() => document.querySelectorAll('#artBody > *').length"
    for W in (1440, 390):
        c, pg = ctx(W)
        # ① 帶私訊碼進站：讀得到那一篇、提示改成「可以逛其他文章＋每天 5 篇」
        open_(pg, base + "?tc=" + _DM_CODE + "&utm_source=ig&utm_medium=dm#article/" + _DM_ID)
        ok(f"★ [{T}（{W}）] 訪客帶私訊碼：讀得到私訊那一篇（有內文）", "兩奈米" in pg.inner_text("#artPost .artttl") and pg.evaluate(body_n) > 0, pg.inner_text("#artPost .artttl")[:30])
        ok(f"★ [{T}（{W}）] 訪客帶私訊碼：提示「可以逛其他文章、每天可讀 5 篇」＋看全部文章鈕", pg.evaluate(chl) == "dm" and "每天可讀 5 篇" in pg.inner_text("#artChl") and pg.locator("#artChlGo").count() == 1,
           pg.evaluate("() => (document.getElementById('artChl')||{}).innerText || ''"))
        # ② 去其他頁（不被鎖在那一篇）：桌機點側欄總覽；手機只開文章（phoneArticlesOnly），改點側欄的精選文章
        if W > 640:
            before = pg.evaluate("() => location.hash")
            lk = pg.locator("button.tab[data-view=overview]:visible").first
            lk.click(); pg.wait_for_timeout(2500)
            ok(f"★ [{T}（{W}）] 訪客點側欄「總覽」→ 真的換頁（網址與畫面都變）", pg.evaluate("() => location.hash").startswith("#overview") and pg.evaluate("() => { const v = document.getElementById('v-overview'); return !!v && v.offsetHeight > 200; }"),
               [before, pg.evaluate("() => location.hash")])
        # ③ 回精選文章：科技透明圈分頁看得到、點進去有清單（以前訪客看不到）
        open_(pg, base + "#articles", "() => !!document.querySelector('#artCats>button[data-cat=all]')")
        wait_until(pg, tabvis, 8000)
        ok(f"★ [{T}（{W}）] 訪客（有私訊碼）：精選文章出現「科技透明圈」分頁", pg.evaluate(tabvis), "")
        pg.locator("#artCats>button[data-cat=tech]").click(); pg.wait_for_timeout(1500)
        wait_until(pg, "() => document.querySelectorAll('#artList .artc').length > 3", 12000)
        ok(f"★ [{T}（{W}）] 訪客點「科技透明圈」→ 清單列出頻道文章、沒被遮罩", pg.evaluate("() => location.hash").startswith("#articles/tech") and pg.evaluate("() => document.querySelectorAll('#artList .artc').length") > 3
           and pg.evaluate("() => !document.querySelector('#artCard .qcov, #artCard[data-qlock], #artCard .qcard')"), pg.evaluate("() => location.hash"))
        # ④ 連讀 5 篇其他文章：都讀得到；第 6 篇註冊卡
        for i, aid in enumerate(_DM_MORE[:5]):
            open_(pg, base + "#article/" + aid)
            ok(f"[{T}（{W}）] 訪客讀第 {i + 1} 篇其他文章（{aid}）：有內文", pg.evaluate(body_n) > 0 and not pg.evaluate("() => !!document.getElementById('artLock')"), aid)
        ok(f"[{T}（{W}）] 本機記了今天讀 5 篇（私訊那篇不算）", len(pg.evaluate("() => (JSON.parse(localStorage.getItem('tw.dm.reads')||'{}').ids)||[]")) == 5,
           pg.evaluate("() => localStorage.getItem('tw.dm.reads')"))
        open_(pg, base + "#article/" + _DM_MORE[5], "() => !!document.querySelector('#artPost')")
        wait_until(pg, "() => !!document.querySelector('#artLock .qcard')", 8000)
        ok(f"★ [{T}（{W}）] 第 6 篇：出現註冊卡（今天可讀的 5 篇已讀完）、內文不在畫面", pg.evaluate("() => !!document.querySelector('#artLock .qcard')") and "已讀完" in pg.inner_text("#artLock")
           and not pg.evaluate("() => !!document.getElementById('artBody')"), pg.evaluate("() => (document.getElementById('artLock')||{}).innerText || ''")[:80])
        ok(f"[{T}（{W}）] 註冊卡沒有橫向捲軸", pg.evaluate("() => document.documentElement.scrollWidth - innerWidth") <= 1)
        if W == 1440:
            try: pg.screenshot(path="/tmp/claude-0/s/225375973968/scratchpad/dm_guest_lock_1440.png")
            except Exception: pass
        pg.locator("#artDmReg").scroll_into_view_if_needed(); pg.click("#artDmReg"); pg.wait_for_timeout(800)
        ok(f"★ [{T}（{W}）] 按註冊卡的「免費註冊／登入」→ 跳出登入視窗", pg.evaluate("() => !!document.querySelector('[role=dialog], .acctdlg, #acctDlg, .tw-dlg')"), "")
        # ⑤ 已讀過的仍可重讀；私訊那篇仍可讀
        open_(pg, base + "#article/" + _DM_MORE[0])
        ok(f"[{T}（{W}）] 今天讀過的文章仍可重讀", pg.evaluate(body_n) > 0, "")
        open_(pg, base + "#article/" + _DM_ID)
        ok(f"[{T}（{W}）] 私訊連的那一篇額滿後仍可讀", pg.evaluate(body_n) > 0, "")
        c.close()
    ok(f"[{T}] 全程沒有頁面錯誤", not errs, errs[:3])


register("私訊訪客進站", lambda pg, b, base, code: t_dm_guest_1204(b, base, code), after="頻道解鎖1116")
