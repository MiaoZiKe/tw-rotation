# 驗收段落「科技透明圈文章入口」（site/articles.js 科技透明圈分頁的「影片｜文章」切換與七大主群分類，2026-12-01）
# 由 _uitest.py 用 exec 載入：ok()、wait_until() 直接可用，不要 import _uitest。
# flake8: noqa
# Andy 12-01：「精選內容要多一個文章入口，和影片分開放，把做過的文章都放那邊」「文章需要按照類別分」。
# 真的操作（站主身分，1440 與 390）：點「文章」→ 網址、類別鈕、清單換；點類別篩選；點回「影片」；其他分頁不出現切換；文章直接連結打得開。
# 12-02 改：文章入口先收起（articles.js TC_TEXT_ON=false），改驗 LOGO＋IG 入口、舊連結導回、只剩一段不溢出、0 次觀看；文章直接連結仍要打得開。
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
        elif path == "/v1/articles/stats":
            out = {"views": {"2026-11-20-tech-server": 12}}
        elif path == "/v1/articles/hidden":
            out = {"ids": []}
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
            # 12-02 Andy：「文章部分先拿掉」「放科技透明圈 LOGO＋IG」→ 切換鈕位置改成 IG 入口（TC_TEXT_ON=false）
            # 12-02 Andy「放這邊太浪費空間」→ 入口縮成小膠囊、併進 #artStage 分類鈕列（不再獨佔一列，#artKind 隱藏）
            ig = pg.evaluate("""() => { const b = document.querySelector('#artKind'); const st = document.querySelector('#artStage'); const sa = st && st.querySelector('a.tcigl'); const ha = document.querySelector('#artIgH'); const vis = (e) => !!e && !e.hidden && e.offsetHeight > 0;
              const a = vis(sa) ? sa : (vis(ha) ? ha : null); const inHead = a === ha; const both = vis(sa) && vis(ha); const h3 = document.querySelector('#artCard>.row h3');
              if (!a) return null; const r = a.getBoundingClientRect(); const s0 = st.querySelector('button[data-stage]').getBoundingClientRect();
              return {al: a.getAttribute('aria-label') || '', href: a.href, tgt: a.target, rel: a.rel, logo: !!a.querySelector('.artlg, svg, img'), txt: a.textContent, btn: b ? b.querySelectorAll('button[data-kind]').length : 0, kindHidden: !b || b.hidden || b.offsetHeight === 0,
                      h: r.height, right: r.right, tops: [r.top, r.bottom, s0.top, s0.bottom], pw: document.documentElement.scrollWidth, sameRow: Math.abs((r.top + r.bottom) / 2 - (s0.top + s0.bottom) / 2) < 4, last: inHead ? !both : st.lastElementChild === a, inHead: inHead, headRow: inHead && h3 ? Math.abs(a.getBoundingClientRect().top - h3.getBoundingClientRect().top) < 24 : null, stR: st.getBoundingClientRect().right} }""")
            ok(f"[{T}] {w} 科技透明圈分頁顯示 LOGO＋IG 入口（新分頁開 tech_01010909、沒有「影片｜文章」鈕）",
               bool(ig) and ig["href"] == "https://www.instagram.com/tech_01010909/" and ig["tgt"] == "_blank" and "noopener" in ig["rel"]
               and ig["logo"] and "tech_01010909" in (ig["txt"] + ig["al"]) and ig["btn"] == 0 and ig["h"] >= 28 and ig["kindHidden"] and ig["last"] and ig["pw"] <= w + 1 and (w <= 640 or ig["right"] <= w + 1), str(ig))
            ok(f"[{T}] {w} IG 入口不獨佔一列（桌機：與分類鈕同一列；手機：在「精選文章」標題右邊）", bool(ig) and ((w > 640 and ig["sameRow"] and not ig["inHead"]) or (w <= 640 and ig["inHead"] and ig["headRow"])), str(ig))
            # 12-02 Andy「手機版太不明顯」：不用橫滑，一開就在畫面內看得到
            ok(f"[{T}] {w} IG 入口不用滑就在畫面內", bool(ig) and ig["right"] <= w + 1 and (ig["inHead"] or ig["right"] <= ig["stR"] + 1), str(ig))
            if shot: pg.screenshot(path=f"{shot}/tc_ig_{w}.png")
            # 舊的文章網址導回影片清單
            open_(pg, "#articles/tech/text")
            wait_until(pg, "() => document.querySelectorAll('#artList .artc').length > 0", 15000)
            rd = pg.evaluate("() => ({h: location.hash, kind: document.querySelector('#artCard').dataset.kind || '', tg: document.querySelectorAll('#artStage button[data-tg]').length})")
            ok(f"[{T}] {w} 舊連結 #articles/tech/text 導回 #articles/tech、不出現文章類別鈕", rd["h"] == "#articles/tech" and rd["tg"] == 0, str(rd))
            # 12-02 修溢出：篩到只剩一段（只點「其他」）時，卡片不准超出清單框、壓到頁尾
            btn = pg.locator("#artStage button[data-stage]").last
            if btn.count():
                btn.click(); pg.wait_for_timeout(800)
            ov = pg.evaluate("""() => { const card = document.querySelector('#artCard').getBoundingClientRect(); const ft = document.querySelector('footer');
              const cs = [...document.querySelectorAll('#artList .artc')]; const lb = cs.length ? Math.max(...cs.map(c => c.getBoundingClientRect().bottom)) : 0;
              return {n: cs.length, lb: Math.round(lb), cb: Math.round(card.bottom), ft: ft ? Math.round(ft.getBoundingClientRect().top) : 99999} }""")
            ok(f"[{T}] {w} 只剩一段時卡片不溢出清單框、不壓頁尾", ov["n"] > 0 and ov["lb"] <= ov["cb"] + 1 and ov["lb"] <= ov["ft"], str(ov))
            # 12-02 點擊次數：統計讀到後，沒紀錄的卡也顯示「0 次觀看」
            vw = pg.evaluate("() => { const v = [...document.querySelectorAll('#artList .artc [data-vw]')]; return {n: v.length, shown: v.filter(x => !x.hidden).length, t: (v.find(x => !x.hidden) || {}).textContent || ''} }")
            ok(f"[{T}] {w} 卡片顯示觀看次數（沒紀錄顯示 0 次觀看）", vw["n"] > 0 and vw["shown"] == vw["n"] and "次觀看" in vw["t"], str(vw))
            open_(pg, "#articles")
            hid = pg.evaluate("() => { const b = document.querySelector('#artKind'); return !b || b.hidden }")
            ok(f"[{T}] {w} 其他分頁（全部文章）不顯示 IG 入口／切換", hid)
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
