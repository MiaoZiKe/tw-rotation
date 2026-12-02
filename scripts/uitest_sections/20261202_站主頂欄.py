# 驗收段落「站主頂欄1202」（site/m4/20261202-站主頂欄.css）
# 由 _uitest.py 用 exec 載入：ok()、wait_until() 直接可用，不要 import _uitest。
# flake8: noqa
# 12-02 站主（管理員）登入時，手機 390 寬頂欄最右邊的錄影眼睛＋帳號鈕超出畫面、按不到。
# 真的操作（假的會員 API，站主身分）：
#   ① 390、360：頂欄每顆鈕都在畫面內（左 ≥0、右 ≤ 視窗寬）、整頁不橫向捲動、帳號鈕中心點得到（elementFromPoint 打到它本人）。
#   ② 真的點帳號鈕 → 帳號選單打開，裡面有「錄影模式（隱藏名稱）」（頂欄眼睛收起來後的入口）。
#   ③ 桌機 1440：錄影眼睛照樣在頁首、看得到（手機改動不影響桌機）。
import json as _sh_json
import re as _sh_re

_SH_API = "https://acct1202sh.example.test"


def t_owner_topbar_1202(b, base, code):
    T = "站主頂欄1202"
    errs = []

    def handler(route):
        req = route.request
        path = _sh_re.sub(r"^https?://[^/]+", "", req.url).split("?")[0]
        if req.method == "OPTIONS":
            return route.fulfill(status=204, headers={"access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "POST"})
        out = {"ok": True}
        if path == "/v1/me":
            out = {"user": {"email": "owner@example.com", "name": "站主", "admin": True, "owner": True}}
        elif path == "/v1/perm/me":
            out = {"who": "admin", "plan": "pro", "planName": "站主", "feats": {}, "lims": {}}
        elif path == "/v1/plans/public":
            out = {"plans": []}
        elif path in ("/v1/articles/tabs", "/v1/nav/hidden"):
            out = {"hidden": []}
        route.fulfill(status=200, body=_sh_json.dumps(out), headers={"access-control-allow-origin": "*", "content-type": "application/json"})

    def open_(w):
        mob = w <= 640
        c = b.new_context(viewport={"width": w, "height": 844 if mob else 900}, **({"has_touch": True, "is_mobile": True} if mob else {}))
        c.add_init_script("window.TW_SITE_MODE_OFF = 1;window.TW_ACCOUNT_OVERRIDE = " + _sh_json.dumps({"api": _SH_API}) +
                          ";try{localStorage.setItem('tw.tour','done');localStorage.setItem('tw.live.on','0');localStorage.setItem('tw.acct.tok','tok-owner');}catch(e){}")
        c.route("**/fonts.googleapis.com/**", lambda r: r.abort())
        c.route(_SH_API + "/**", handler)
        pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(f"{w}:{e}"))
        pg.goto(base + "#overview", wait_until="domcontentloaded")
        try:
            ag = pg.get_by_role("button", name="同意並繼續"); ag.first.wait_for(timeout=1500); ag.first.click(timeout=1000)
        except Exception: pass
        wait_until(pg, "() => !!document.getElementById('recEye') && !!document.getElementById('acctBtn')", 15000)
        pg.wait_for_timeout(800)
        return c, pg

    GEO = """() => { const vw = document.documentElement.clientWidth, t = document.getElementById('m4Tools');
      const bad = [], all = [];
      (t ? [...t.children] : []).forEach((e) => { const cs = getComputedStyle(e), r = e.getBoundingClientRect();
        if (cs.display === 'none' || e.hidden || !r.width) return;
        all.push(e.id || e.className); if (r.left < 0 || r.right > vw + 0.5 || r.top < 0) bad.push([e.id || e.className, Math.round(r.left), Math.round(r.right)]); });
      const a = document.getElementById('acctBtn'), r = a.getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return { vw, sw: document.documentElement.scrollWidth, bad, all, acctR: Math.round(r.right), hit: !!(hit && hit.closest('#acctBtn')),
               eyeShown: getComputedStyle(document.getElementById('recEye')).display !== 'none' }; }"""

    for W in (390, 360):
        c, pg = open_(W)
        g = pg.evaluate(GEO)
        ok(f"★ [{T}] {W} 寬站主頂欄每顆鈕都在畫面內", not g["bad"] and len(g["all"]) >= 5, g)
        ok(f"[{T}] {W} 寬整頁不橫向捲動", g["sw"] <= g["vw"], g)
        ok(f"★ [{T}] {W} 寬帳號鈕點得到（中心點打到帳號鈕本人）", g["hit"] and g["acctR"] <= g["vw"], g)
        ok(f"[{T}] {W} 寬錄影眼睛收進帳號選單（頂欄不顯示）", not g["eyeShown"], g)
        pg.click("#acctBtn"); pg.wait_for_timeout(600)
        m = pg.evaluate("() => { const r = document.querySelector('.m4am [data-own=\"rec\"]'); return !!(r && r.getBoundingClientRect().height > 0); }")
        ok(f"★ [{T}] {W} 寬真的點帳號鈕 → 選單打開、有「錄影模式（隱藏名稱）」", m, m)
        c.close()

    c, pg = open_(1440)
    d = pg.evaluate("() => { const e = document.getElementById('recEye'), r = e.getBoundingClientRect(); return { shown: getComputedStyle(e).display !== 'none' && r.width > 0, right: Math.round(r.right) }; }")
    ok(f"[{T}] 桌機 1440 錄影眼睛照樣在頁首（不受手機樣式影響）", d["shown"] and d["right"] <= 1440, d)
    c.close()
    ok(f"[{T}] 沒有 JS 錯誤", not errs, errs[:3])


register("站主頂欄1202", lambda pg, b, base, code: t_owner_topbar_1202(b, base, code))
