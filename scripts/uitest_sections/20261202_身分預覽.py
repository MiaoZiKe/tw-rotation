# 驗收段落「身分預覽1202」（site/owner_preview.js：站主切換訪客／註冊會員／Plus／Pro＋改今日已用次數）
# 由 _uitest.py 用 exec 載入：ok()、wait_until() 直接可用，不要 import _uitest。
# flake8: noqa
# Andy 12-02：「以一般人視角 我是可以切換 plus pro 並且為貼近USER 上方的使用次數我可以更改，讓我測試到了上線是否會卡住」。
# 真的操作（桌機 1440，假的會員 API）：
#   ① 文章模式開著：站主頁首黃條有「切換身分預覽」→ 按下去變訪客 → 被導到 #articles、黃條換成預覽列、訪客按鈕亮著。
#   ② 文章模式關著：左下 👁 進預覽（訪客）→ 個股 2330 按「法人」看得到；換 2317 再按「法人」→ 第 2 次出現「免費註冊」額度卡。
#   ③ 預覽列按「Plus」→ 同一個 2317「法人」不限、沒有額度卡（TwPerm.lim＝不限）。
#   ④ 按「註冊會員」→ 2330「法人」看得到 → 預覽列選「法人」按「用完」→ 不重新整理，立刻蓋上「今日已用完」卡（反灰）。
#   ⑤ 預覽期間沒有送出任何扣次／統計／寫入請求（/v1/quota/hit、/v1/total/use、/v1/grants/hit、/v1/articles/view、put…）。
#   ⑥ 「離開預覽」→ 預覽列消失、回到站主（owner）、模擬次數清掉。
import json as _op_json
import os as _op_os
import re as _op_re

_OP_API = "https://acct1202op.example.test"
_OP_SHOT = _op_os.environ.get("TW_SHOT_DIR", "/tmp/claude-0/-home-user/c3ba0720-6383-5d22-ab8c-29446139bb83/scratchpad/shots")
_OP_WRITE = _op_re.compile(r"/v1/(quota/hit|total/use|grants/hit|articles/view|track|.*put$|pay/(order|ecpay|bank)|subscribe/|feedback|survey|notices/(seen|read))")


def t_owner_preview_1202(b, base, code):
    T = "身分預覽1202"
    errs, reqs = [], []
    _op_os.makedirs(_OP_SHOT, exist_ok=True)

    def handler(route):
        req = route.request
        path = _op_re.sub(r"^https?://[^/]+", "", req.url).split("?")[0]
        if req.method == "OPTIONS":
            return route.fulfill(status=204, headers={"access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "POST"})
        reqs.append(path)
        out, s = {"ok": True}, 200
        if path == "/v1/me":
            out = {"user": {"email": "owner@example.com", "name": "站主", "admin": True, "owner": True}}
        elif path == "/v1/perm/me":
            out = {"who": "admin", "plan": "pro", "planName": "站主", "feats": {}, "lims": {}}
        elif path == "/v1/plans/public":
            out = {"plans": [{"id": "guest", "name": "訪客", "builtin": True, "feats": {}, "lims": {"stock.inst": 1}, "price": 0},
                             {"id": "free", "name": "註冊會員", "builtin": True, "feats": {}, "lims": {"stock.inst": 5}, "price": 0},
                             {"id": "plus", "name": "Plus", "feats": {}, "lims": {}, "price": 199, "price_year": 1990},
                             {"id": "pro", "name": "Pro", "feats": {}, "lims": {}, "price": 399, "price_year": 3990}]}
        elif path in ("/v1/articles/tabs", "/v1/nav/hidden"):
            out = {"hidden": []}
        elif path == "/v1/articles/hidden":
            out = {"ids": []}
        route.fulfill(status=s, body=_op_json.dumps(out), headers={"access-control-allow-origin": "*", "content-type": "application/json"})

    def ctx(mode_on):
        c = b.new_context(viewport={"width": 1440, "height": 900})
        init = (("window.TW_SITE_MODE_OFF = 0;window.TW_SITE_MODE_TEST = {articlesOnly: true};" if mode_on else "window.TW_SITE_MODE_OFF = 1;") + "window.TW_ACCOUNT_OVERRIDE = " + _op_json.dumps({"api": _OP_API}) +
                ";try{localStorage.setItem('tw.tour','done');localStorage.setItem('tw.live.on','0');localStorage.setItem('tw.acct.tok','tok-owner');}catch(e){}")
        c.add_init_script(init)
        c.route("**/fonts.googleapis.com/**", lambda r: r.abort())
        c.route(_OP_API + "/**", handler)
        pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
        return c, pg

    def agree(pg):
        try:
            ag = pg.get_by_role("button", name="同意並繼續"); ag.first.wait_for(timeout=800); ag.first.click(timeout=1000)
        except Exception: pass

    def bar(pg):
        return pg.evaluate("""() => { const b = document.getElementById('opvBar'); if (!b || !b.getClientRects().length) return null;
          const on = b.querySelector('button[aria-pressed="true"]'); return { on: on ? on.textContent.trim() : '', txt: b.innerText.replace(/\\s+/g, ' ') }; }""")

    INST = """() => { const t = document.getElementById('stockTab'); const c = document.querySelector('#stockTab[data-qlk] .qcard, [data-qlk] .qcard');
      return { shown: !!(t && t.getClientRects().length), qlk: !!document.querySelector('[data-qlk]'), card: c ? c.textContent.replace(/\\s+/g, ' ') : '',
               lim: window.TwPerm ? String(window.TwPerm.lim('stock.inst')) : '?', who: window.TwPerm ? window.TwPerm.state().who : '?' }; }"""

    def inst(pg, code_):
        pg.goto(base + "#stock/" + code_, wait_until="domcontentloaded"); agree(pg)
        try: wait_until(pg, "() => !!document.querySelector('#stockTabs button[data-t=\"inst\"]')", 15000)
        except Exception: pass
        try: pg.click('#stockTabs button[data-t="inst"]', timeout=4000)
        except Exception: pass
        pg.wait_for_timeout(1500)
        return pg.evaluate(INST)

    # ① 文章模式開著：黃條入口
    c, pg = ctx(True)
    pg.goto(base + "#overview", wait_until="domcontentloaded"); agree(pg)
    try: wait_until(pg, "() => !!document.getElementById('opvOpen')", 8000)
    except Exception: pass
    ok(f"★ [{T}] 站主頁首黃條有「切換身分預覽」鈕", pg.evaluate("() => /切換身分預覽/.test((document.getElementById('siteModeBar') || {}).innerText || '')"))
    pg.click("#opvOpen"); pg.wait_for_load_state("domcontentloaded"); agree(pg)
    try: wait_until(pg, "() => !!document.getElementById('opvBar') && location.hash === '#articles'", 10000)
    except Exception: pass
    st = bar(pg)
    ok(f"★ [{T}] 按下去 → 預覽列出現、目前身分「訪客」、站主黃條不見", bool(st) and st["on"] == "訪客" and not pg.evaluate("!!document.getElementById('siteModeBar')"), st)
    ok(f"★ [{T}] 訪客預覽在文章模式下被導到 #articles（跟真的訪客一樣）、TwAccount.user() 是 null", pg.evaluate("location.hash") == "#articles" and pg.evaluate("window.TwAccount.user() === null"), pg.evaluate("location.hash"))
    pg.screenshot(path=f"{_OP_SHOT}/opv_1440_articles_guest.png")
    pg.click("#opvExit"); pg.wait_for_load_state("domcontentloaded"); pg.wait_for_timeout(1500)
    c.close()

    # ② 文章模式關著：左下 👁 → 訪客；第 2 檔「法人」出現註冊卡
    c, pg = ctx(False)
    pg.goto(base + "#overview", wait_until="domcontentloaded"); agree(pg)
    try: wait_until(pg, "() => !!document.getElementById('opvFab')", 8000)
    except Exception: pass
    ok(f"[{T}] 沒有文章模式黃條時，左下有「👁 身分預覽」", pg.evaluate("() => !!document.getElementById('opvFab')"))
    pg.click("#opvFab"); pg.wait_for_load_state("domcontentloaded"); agree(pg)
    try: wait_until(pg, "() => !!document.getElementById('opvBar') && window.TwPerm && window.TwPerm.state().src === 'opv'", 10000)
    except Exception: pass
    n0 = len(reqs)
    a = inst(pg, "2330")
    ok(f"[{T}] 訪客預覽：2330「法人」第 1 次看得到（上限 1）", a["shown"] and not a["card"] and a["lim"] == "1" and a["who"] == "guest", a)
    a = inst(pg, "2317")
    # 卡上的鈕跟真的訪客一樣：冷啟動開著＝「免費註冊」，已開放訂閱＝「升級」（驗收伺服器預設把冷啟動關掉）
    ok(f"★ [{T}] 訪客預覽：換 2317「法人」第 2 次 → 蓋上額度卡（今日已用完 1/1）", "已用完 1/1" in a["card"] and ("免費註冊" in a["card"] or "升級" in a["card"]), a)
    pg.screenshot(path=f"{_OP_SHOT}/opv_1440_guest_card.png")
    pg.evaluate("() => { const e = document.querySelector('[data-qlk]') || document.getElementById('stockTab'); if (e) e.scrollIntoView({ block: 'center' }); }"); pg.wait_for_timeout(400)
    pg.screenshot(path=f"{_OP_SHOT}/opv_1440_guest_card_card.png")
    pg.evaluate("window.scrollTo(0, 0)")

    # ③ 切 Plus → 不限
    pg.click('#opvBar button[data-opv-t="plus"]'); pg.wait_for_load_state("domcontentloaded"); agree(pg)
    try: wait_until(pg, "() => window.TwPerm && window.TwPerm.state().src === 'opv' && window.TwPerm.state().who === 'member'", 10000)
    except Exception: pass
    a = inst(pg, "2317")
    ok(f"★ [{T}] 切 Plus：2317「法人」不限（lim＝Infinity）、沒有額度卡", a["lim"] == "Infinity" and not a["card"] and a["shown"], a)
    ok(f"[{T}] 預覽列身分換成 Plus、範本來源寫「線上範本」", (bar(pg) or {}).get("on") == "Plus" and "線上範本" in (bar(pg) or {}).get("txt", ""), bar(pg))

    # ④ 註冊會員 → 改已用次數「用完」→ 立即反灰
    pg.click('#opvBar button[data-opv-t="free"]'); pg.wait_for_load_state("domcontentloaded"); agree(pg)
    try: wait_until(pg, "() => window.TwPerm && window.TwPerm.state().src === 'opv' && window.TwPerm.state().plan === 'free'", 10000)
    except Exception: pass
    a = inst(pg, "2330")
    ok(f"[{T}] 註冊會員預覽：2330「法人」看得到（上限 5）", a["shown"] and not a["card"] and a["lim"] == "5", a)
    try: wait_until(pg, "() => !!document.querySelector('#opvFeat option[value=\"stock.inst\"]')", 5000)
    except Exception: pass
    pg.select_option("#opvFeat", "stock.inst"); pg.wait_for_timeout(300)
    pg.click('#opvBar button[data-opv-a="out"]'); pg.wait_for_timeout(1200)
    a2 = pg.evaluate(INST)
    used = pg.evaluate("() => window.TwOwnerPv.usedOf('stock.inst')")
    ok(f"★ [{T}] 預覽列按「用完」→ 不重新整理、立刻蓋上「今日已用完」卡（反灰）", "已用完" in a2["card"] or "用完" in a2["card"], [a2, used])
    ok(f"[{T}] 已用次數欄顯示 5／5", used == 5 and "5" in (pg.evaluate("document.getElementById('opvUsed').value") or ""), used)
    pg.screenshot(path=f"{_OP_SHOT}/opv_1440_free_out.png")
    pg.evaluate("() => { const e = document.querySelector('[data-qlk]') || document.getElementById('stockTab'); if (e) e.scrollIntoView({ block: 'center' }); }"); pg.wait_for_timeout(400)
    pg.screenshot(path=f"{_OP_SHOT}/opv_1440_free_out_card.png")
    pg.evaluate("window.scrollTo(0, 0)")
    pg.click('#opvBar button[data-opv-a="reset"]'); pg.wait_for_timeout(1200)
    ok(f"[{T}] 按「重設」→ 模擬次數歸零", pg.evaluate("() => window.TwOwnerPv.usedOf('stock.inst')") <= 1)

    # ⑤ 預覽期間沒有任何寫入／扣次／統計請求
    bad = [p for p in reqs[n0:] if _OP_WRITE.search(p)]
    ok(f"★ [{T}] 預覽期間沒有送出扣次、統計或寫入請求（不影響真實資料）", not bad, bad[:5])

    # ⑥ 離開預覽
    pg.click("#opvExit"); pg.wait_for_load_state("domcontentloaded"); agree(pg); pg.wait_for_timeout(2000)
    st = pg.evaluate("() => ({ bar: !!document.getElementById('opvBar'), owner: !!(window.TwAccount.user() || {}).owner, k: localStorage.getItem('tw.opv'), q: localStorage.getItem('tw.opv.quota') })")
    ok(f"★ [{T}] 離開預覽 → 預覽列消失、回到站主、模擬資料清掉", not st["bar"] and st["owner"] and st["k"] is None and st["q"] is None, st)
    fk = pg.evaluate("() => { const f = window.TwFeatures.byId('owner.preview'), P = window.TW_PLAN_PRESETS; return [!!f, !!(f && f.ownerOnly), P.tiers.map((t) => t.feats['owner.preview'])]; }")
    ok(f"[{T}] 功能鍵 owner.preview 已註冊（僅站主、四方案關）", fk[0] and fk[1] and fk[2] == [False] * 4, fk)
    c.close()
    ok(f"[{T}] 沒有 JS 錯誤", not errs, errs[:3])


register("身分預覽1202", lambda pg, b, base, code: t_owner_preview_1202(b, base, code))
