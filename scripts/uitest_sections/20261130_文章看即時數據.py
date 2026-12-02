# 驗收段落「文章看即時數據1130」（site/articles.js liveHTML＋site/site_mode.js LIVE／liveUI）
# 由 _uitest.py 用 exec 載入：ok()、wait_until() 直接可用，不要 import _uitest。
# flake8: noqa
# Andy 11-30 核准「網站照規劃做」（docs/site_plan/20261130_開放與收費規劃.md 階段 A）：
#   每篇文章底部 1～2 個「看即時數據」入口（資金流向排行、族群熱度），文章模式維持；手機開到未完成頁顯示「請用電腦開完整版」。
# 真的操作（文章模式開著、訪客）：桌機點兩顆入口 → 不被導回 #articles、頁上真的畫出排行／熱力圖、頂部「回到文章」點了回到同一篇；
#           手機 390 點入口 → 蓋「請用電腦開完整版」、按「回到文章」回到同一篇；其他工具路由照樣被導回。
import json as _lv_json
import os as _lv_os
import re as _lv_re

_LV_SHOT = _lv_os.environ.get("TW_SHOT_DIR", "/tmp/claude-0/-home-user-tw-rotation/d6a7fb7a-c46d-5718-aa91-5c5f768ac85a/scratchpad/shots")


def t_art_live_1130(b, base, code):
    T = "文章看即時數據1130"
    errs = []
    _lv_os.makedirs(_LV_SHOT, exist_ok=True)
    idx = _lv_json.load(open(str(SITE / "articles" / "index.json"), encoding="utf-8"))["articles"]
    aid = idx[0]["id"]
    for W in (1440, 390):
        mob = W <= 640
        c = b.new_context(viewport={"width": W, "height": 844 if mob else 900}, **({"has_touch": True, "is_mobile": True} if mob else {}))
        c.add_init_script("window.TW_SITE_MODE_OFF=0;window.TW_SITE_MODE_TEST={articlesOnly:true};try{localStorage.removeItem('tw.acct.tok');localStorage.setItem('tw.tour','done');localStorage.setItem('tw.live.on','0')}catch(e){}")
        c.route("**/fonts.googleapis.com/**", lambda r: r.abort())
        pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(f"{W}:{e}"))
        art = "#article/" + aid
        pg.goto(base + art, wait_until="domcontentloaded")
        try:
            ag = pg.get_by_role("button", name="同意並繼續"); ag.first.wait_for(timeout=2500); ag.first.click(timeout=1500)
        except Exception: pass
        got = wait_until(pg, "() => document.querySelectorAll('#artLive a.alk').length", 20000)
        labels = pg.evaluate("() => [...document.querySelectorAll('#artLive a.alk b')].map(e => e.textContent.trim())")
        ok(f"★ [{T}（{W}）] 文章底部有「看即時數據」兩顆入口：資金流向排行、族群熱度", got and labels == ["資金流向排行", "族群熱度"], labels)
        # 12-02 Andy：「預約早鳥：付費開放時享終身折扣」「這不用特別說」→ 文章底部不再出現
        ok(f"[{T}（{W}）] 文章底部不再有「預約早鳥」那行", pg.evaluate("() => !document.querySelector('#artEarly') && !(document.getElementById('artLive')||{textContent:''}).textContent.includes('預約早鳥')"))
        pg.evaluate("() => document.getElementById('artLive').scrollIntoView({block:'center'})"); pg.wait_for_timeout(400)
        pg.screenshot(path=f"{_LV_SHOT}/artlive_{W}_entry.png")
        for i, (h, sel) in enumerate((("#flow/rotation", "#flowRotCard"), ("#heatmap/industry", "#v-heatmap"))):
            if i:
                pg.goto(base + art, wait_until="domcontentloaded"); wait_until(pg, "() => document.querySelectorAll('#artLive a.alk').length", 15000)
            pg.click(f"#artLive a.alk[data-live='{h}']"); pg.wait_for_timeout(2500)
            hh = pg.evaluate("location.hash")
            ok(f"★ [{T}（{W}）] 點 {h} → 沒被導回 #articles", hh.startswith(h.split("/")[0]), hh)
            if not mob:
                vis = pg.evaluate(f"() => {{ const e = document.querySelector('{sel}'); return !!(e && e.getClientRects().length && e.getBoundingClientRect().height > 100); }}")
                bar = pg.evaluate("() => { const b = document.getElementById('artLiveBack'); return b ? b.getAttribute('href') : null; }")
                ok(f"★ [{T}（{W}）] {h} 頁真的畫出來（{sel} 高 >100）、頂部「回到文章」指回這篇", vis and bar == art, [vis, bar])
                pg.screenshot(path=f"{_LV_SHOT}/artlive_{W}_{h.split('/')[0][1:]}.png")
                if i == 0:
                    pg.click("#artLiveBack"); pg.wait_for_timeout(1200)
                    ok(f"[{T}（{W}）] 按「回到文章」回到同一篇、頂部條消失", pg.evaluate("location.hash") == art and not pg.evaluate("!!document.getElementById('artLiveBar')"))
            else:
                ov = pg.evaluate("() => { const o = document.getElementById('artPcOnly'); return o && o.getClientRects().length ? o.innerText : ''; }")
                ok(f"★ [{T}（{W}）] 手機開到 {h} → 蓋「請用電腦開完整版」", "請用電腦開完整版" in ov, ov[:60])
                if i == 0:
                    pg.screenshot(path=f"{_LV_SHOT}/artlive_{W}_pconly.png")
                    pg.click("#artPcBack"); pg.wait_for_timeout(1200)
                    ok(f"[{T}（{W}）] 按「回到文章」回到同一篇、提示消失", pg.evaluate("location.hash") == art and not pg.evaluate("!!document.getElementById('artPcOnly')"))
        pg.goto(base + "#overview", wait_until="domcontentloaded")
        try: wait_until(pg, "() => location.hash === '#articles'", 6000)
        except Exception: pass
        ok(f"[{T}（{W}）] 其他工具路由（#overview）照樣導回 #articles", pg.evaluate("location.hash") == "#articles")
        c.close()
    ok(f"[{T}] 沒有 JS 錯誤", not errs, errs[:3])


register("文章看即時數據1130", lambda pg, b, base, code: t_art_live_1130(b, base, code))


# ---------------------------------------------------------------------------------------------
# 12-02 Andy 10:33：文章「相關公司」卡片點擊跳個股頁，跟「看即時數據」綁同一個功能鍵 art.live（TwQuota.use，每點一次算一次）
#   訪客（lims.art.live＝0）：點了完全沒反應、不跳頁（hash 不變，也不被文章模式導回首頁）；註冊會員每日 10 次，第 11 次被擋；
#   外部連結與文章內導覽（#articles…）不計次；底部「看即時數據」入口不計次。1440 與 390 都驗。
# 假 Worker：page.route 攔整個 API 網域，全部假資料。
_SK_API = "https://artstk1202.example.test"
_SK_CORS = {"access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "POST, GET, OPTIONS"}
_SK_AID = "2026-11-15-tech-2nm"


def _sk_ctx(b, W, member):
    mob = W <= 640

    def handle(route):
        req = route.request
        if req.method == "OPTIONS":
            return route.fulfill(status=204, headers=_SK_CORS, body="")
        path = _lv_re.sub(r"^https?://[^/]+", "", req.url).split("?")[0]
        out = {}
        if path == "/v1/me":
            out = {"user": {"email": "m@example.test", "name": "測試會員", "admin": False}} if member else {}
        elif path == "/v1/perm/me":
            out = ({"who": "member", "plan": "free", "planName": "註冊會員", "feats": {}, "lims": {"art.live": 10}, "dq": None} if member
                   else {"who": "guest", "feats": {}, "lims": {"art.live": 0}, "dq": None})
        route.fulfill(status=200, body=_lv_json.dumps(out), headers=dict(_SK_CORS, **{"content-type": "application/json"}))

    c = b.new_context(viewport={"width": W, "height": 844 if mob else 900}, **({"has_touch": True, "is_mobile": True} if mob else {}))
    c.add_init_script("window.TW_ACCOUNT_OVERRIDE = " + _lv_json.dumps({"api": _SK_API}) + ";window.TW_SITE_MODE_OFF=" + ("1" if (member and not mob) else "0") + ";window.TW_SITE_MODE_TEST={articlesOnly:" + ("false" if member else "true") + "};"
                      "try{localStorage.setItem('tw.tour','done');localStorage.setItem('tw.live.on','0');"
                      + ("localStorage.setItem('tw.acct.tok','tok-test')" if member else "localStorage.removeItem('tw.acct.tok')") + "}catch(e){}")
    c.route("**/fonts.googleapis.com/**", lambda r: r.abort())
    c.route("**/notices/features.json*", lambda r: r.fulfill(status=200, content_type="application/json", body="[]"))
    c.route(_SK_API + "/**", handle)
    return c


def t_art_stk_1202(b, base, code):
    T = "文章相關公司點擊1202"
    errs = []
    _lv_os.makedirs(_LV_SHOT, exist_ok=True)
    for W in (1440, 390):
        mob = W <= 640
        for member in (False, True):
            who = "會員" if member else "訪客"
            c = _sk_ctx(b, W, member)
            pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(f"{W}:{e}"))
            art = "#article/" + _SK_AID
            pg.goto(base + art, wait_until="domcontentloaded")
            try:
                ag = pg.get_by_role("button", name="同意並繼續"); ag.first.wait_for(timeout=2500); ag.first.click(timeout=1500)
            except Exception: pass
            got = wait_until(pg, "() => document.querySelectorAll('.artpage .artstk a[href^=\"#stock/\"]').length", 20000)
            wait_until(pg, "() => window.TwPerm && window.TwPerm.state().src === 'server'", 8000)
            lim = pg.evaluate("() => window.TwPerm && window.TwPerm.lim ? window.TwPerm.lim('art.live') : null")
            ok(f"[{T}（{W}・{who}）] 文章有相關公司卡片、art.live 上限＝{0 if not member else 10}", got and lim == (10 if member else 0), [got, lim])
            pg.evaluate("() => document.querySelector('.artpage .artstk a[href^=\"#stock/\"]').scrollIntoView({block:'center'})"); pg.wait_for_timeout(300)
            if not member:
                for i in range(2):
                    pg.click(".artpage .artstk a[href^='#stock/']", timeout=3000); pg.wait_for_timeout(900)
                    h = pg.evaluate("location.hash")
                    ok(f"★ [{T}（{W}・{who}）] 點相關公司卡第 {i + 1} 下：網址不變（沒跳個股頁、沒被導回首頁）", h == art, h)
                pg.screenshot(path=f"{_LV_SHOT}/artstk_{W}_guest.png")
                # 12-02 Andy 拍板：訪客照常看得到底部「看即時數據」，點入口／相關公司都出「註冊後可試用此功能」小提示、網址不變
                ok(f"★ [{T}（{W}・{who}）] 訪客看得到文章底部「看即時數據」兩顆入口", pg.evaluate("() => document.querySelectorAll('#artLive a.alk').length") == 2)
                pg.evaluate("() => { const g = document.getElementById('artGate'); if (g) g.remove(); }")
                pg.click(".artpage .artstk a[href^='#stock/']", timeout=3000); pg.wait_for_timeout(300)
                gt = pg.evaluate("() => { const g = document.getElementById('artGate'); return g ? [g.innerText, !!g.querySelector('.gb'), g.getBoundingClientRect().bottom <= innerHeight] : null; }")
                ok(f"★ [{T}（{W}・{who}）] 點相關公司卡：出「註冊後可試用此功能」提示（含註冊鈕、在畫面內）、網址不變", bool(gt) and "註冊後可試用此功能" in gt[0] and gt[1] and gt[2] and pg.evaluate("location.hash") == art, [gt, pg.evaluate("location.hash")])
                pg.screenshot(path=f"{_LV_SHOT}/artstk_{W}_toast.png")
                pg.wait_for_timeout(3300)
                ok(f"[{T}（{W}・{who}）] 提示 3 秒後自己消失", pg.evaluate("() => !document.getElementById('artGate')"))
                pg.evaluate("() => document.getElementById('artLive').scrollIntoView({block:'center'})")
                for hh in ("#flow/rotation", "#heatmap/industry"):
                    pg.click(f"#artLive a.alk[data-live='{hh}']", timeout=3000); pg.wait_for_timeout(300)
                    ok(f"★ [{T}（{W}・{who}）] 點看即時數據 {hh}：出提示、網址不變", pg.evaluate("() => !!document.getElementById('artGate')") and pg.evaluate("location.hash") == art, pg.evaluate("location.hash"))
                    pg.click("#artGate", timeout=2000) if pg.evaluate("() => !!document.getElementById('artGate')") else None
                ok(f"[{T}（{W}・{who}）] 點提示可關掉", pg.evaluate("() => !document.getElementById('artGate')"))
            else:
                ok(f"[{T}（{W}・{who}）] 註冊會員：文章底部「看即時數據」照常顯示", pg.evaluate("() => !!document.querySelector('#artLive a.alk')"))
                done = 0
                for i in range(10):
                    pg.goto(base + art, wait_until="domcontentloaded")
                    wait_until(pg, "() => document.querySelectorAll('.artpage .artstk a[href^=\"#stock/\"]').length", 15000)
                    wait_until(pg, "() => window.TwPerm && window.TwPerm.state().src === 'server'", 8000)
                    pg.click(".artpage .artstk a[href^='#stock/']", timeout=3000); pg.wait_for_timeout(500)
                    # 12-02 手機也開放個股頁（site_mode.js）：桌機、手機都真的跳到 #stock/，且額度逐次扣一
                    if pg.evaluate("location.hash").startswith("#stock/") and pg.evaluate("() => window.TwQuota.left('art.live')") == 10 - (i + 1): done += 1
                ok(f"★ [{T}（{W}・{who}）] 前 10 次點相關公司卡都跳到 #stock/ 且額度逐次扣一", done == 10, done)
                pg.goto(base + art, wait_until="domcontentloaded")
                wait_until(pg, "() => document.querySelectorAll('.artpage .artstk a[href^=\"#stock/\"]').length", 15000)
                wait_until(pg, "() => window.TwPerm && window.TwPerm.state().src === 'server'", 8000)
                pg.click(".artpage .artstk a[href^='#stock/']", timeout=3000); pg.wait_for_timeout(900)
                ok(f"★ [{T}（{W}・{who}）] 第 11 次被擋：網址不變、沒跳頁、出「今日次數已用完」", pg.evaluate("location.hash") == art and "今日次數已用完" in pg.evaluate("() => (document.getElementById('artGate')||{innerText:''}).innerText"), pg.evaluate("location.hash"))
                pg.screenshot(path=f"{_LV_SHOT}/artstk_{W}_member11.png")
            c.close()
    ok(f"[{T}] 沒有 JS 錯誤", not errs, errs[:3])


register("文章相關公司點擊1202", lambda pg, b, base, code: t_art_stk_1202(b, base, code))
