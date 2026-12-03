# 驗收段落「大盤三圖即時1203」（site/market3.js m3Health／healTick／fetchOne 逾時／busy 看門狗；site/live.js stampCards 的 badge）
# 由 _uitest.py 用 exec 載入：ok()、wait_until()、register 直接可用，不要 import _uitest。
# flake8: noqa
# Andy 12-03 15:29 截圖（#overview 大盤三張圖「這邊功能沒有即時更新」）：
#   ① 加權 41,829.69 走勢只到約 10:50、之後空白，收盤後也沒補齊 ② 櫃買 310.92 −6.54 和昨天一模一樣 ③ 台指期只到 10:30 ④ 「● 即時」標章亮著。
# 驗（全部攔 API 模擬，時鐘釘在台北 2026-12-03）：
#   A. 11:30 午後斷訊（加權／台指期停在 10:50、櫃買回的是前一日）→ 標章寫「延遲・最後更新 …」、琥珀色；櫃買標題不再是昨天的數字、昨天的點也不被當成今天往後補。
#   B. 資料恢復 → 標章回「即時」。
#   C. /chart 請求掛住不回（卡死）→ 15 秒逾時後自己重打，資料恢復後走勢線真的長到新的一點（busy 旗標不會卡死）。
#   D. 15:30 收盤後分時只到 10:50（Andy 瀏覽器的狀況）→ 標章「延遲」並自動重抓；來源給完整一天後 → 補齊整天、標章「收盤」。
#   E. 櫃買回應的日期是前一日、而報價是今天 → 不當今天（資料日維持前一日）。
import calendar as _mh_cal
import json as _mh_json
from urllib.parse import urlparse as _mh_urlparse, parse_qs as _mh_qs

_MH_W = "https://fake-m3health1203.test"


def _mh_index(idx, date="20261203", end_min=13 * 60 + 33, prev=None, last=None):
    """mis 當日分時檔形狀：09:01 起每分鐘一點，到 end_min（含）。date 可以是前一日（模擬來源沒翻日）。"""
    prev = prev or {"TSE": 41252.01, "OTC": 310.92, "FUT": 41117.0}[idx]
    last = last or {"TSE": 42043.09, "OTC": 324.92, "FUT": 42040.0}[idx]
    y, mo, d = int(date[:4]), int(date[4:6]), int(date[6:])
    day0 = _mh_cal.timegm((y, mo, d, 0, 0, 0, 0, 0, 0)) - 8 * 3600
    b0 = 9 * 60 if idx != "FUT" else 8 * 60 + 45
    total = 270 if idx != "FUT" else 300
    arr = []
    for i in range(total):
        m = b0 + i + 1
        if m > end_min:
            break
        c = prev + (last - prev) * (i + 1) / total + ((i % 17) - 8) * prev / 30000.0
        arr.append({"t": str((day0 + m * 60) * 1000), "ts": "%02d%02d00" % (m // 60, m % 60), "c": "%.2f" % c, "s": str(800 + (i % 50) * 9)})
    lc = float(arr[-1]["c"])
    em = int(arr[-1]["ts"][:2]) * 60 + int(arr[-1]["ts"][2:4])
    info = {"n": {"TSE": "發行量加權股價指數", "OTC": "櫃買指數", "FUT": "臺指期"}[idx], "d": date, "t": "%02d:%02d:00" % (em // 60, em % 60),
            "y": "%.2f" % prev, "z": "%.2f" % lc, "o": "%.2f" % prev, "h": "%.2f" % (lc * 1.002), "l": "%.2f" % (prev * .998), "v": "512345"}
    return {"rtcode": "0000", "rtmessage": "OK", "ohlcArray": arr, "infoArray": [info], "staticObj": {"tv": "1", "tz": "1"}}


def _mh_quote(date, hhmmss, tse=(41829.69, 41252.01), otc=(324.92, 310.92)):
    def row(code, name, ex, z, y):
        return {"c": code, "ch": code + ".tw", "ex": ex, "n": name, "d": date, "t": hhmmss, "z": "%.2f" % z, "y": "%.2f" % y,
                "o": "%.2f" % y, "h": "%.2f" % (z * 1.003), "l": "%.2f" % (y * .997), "v": "1000"}
    return {"rtcode": "0000", "msgArray": [row("t00", "發行量加權股價指數", "tse", *tse), row("o00", "櫃買指數", "otc", *otc)]}


def t_m3_health_1203(b, base, code):
    T = "大盤三圖即時1203"
    errs = []
    mode = {"chart": "stale", "quote": ("20261203", "10:50:00"), "hang": False}
    hits = {"chart": 0, "hang": 0}

    def worker(route):
        u = _mh_urlparse(route.request.url)
        q = _mh_qs(u.query)
        hdr = {"access-control-allow-origin": "*", "content-type": "application/json; charset=utf-8"}
        if u.path == "/chart":
            hits["chart"] += 1
            idn = (q.get("id") or ["TSE"])[0].upper()
            if mode["hang"]:
                hits["hang"] += 1
                return                                    # 故意不回：模擬半開連線，請求一直掛著
            md = mode["chart"]
            if md == "stale":                             # 午後斷訊：加權、台指期停在 10:50；櫃買還是前一日的整天
                body = _mh_index("OTC", "20261202", 13 * 60 + 33, prev=317.46, last=310.92) if idn == "OTC" else _mh_index(idn, end_min=10 * 60 + 50)
            elif md == "fresh1130":
                body = _mh_index(idn, end_min=11 * 60 + 30)
            elif md == "partial":                         # 收盤後只到 10:50（Andy 瀏覽器那份殘缺的）
                body = _mh_index(idn, end_min=10 * 60 + 50)
            else:                                         # 完整一天
                body = _mh_index(idn)
            return route.fulfill(status=200, headers=hdr, body=_mh_json.dumps(body))
        if u.path == "/quote":
            return route.fulfill(status=200, headers=hdr, body=_mh_json.dumps(_mh_quote(*mode["quote"])))
        if u.path in ("/fut", "/futchart", "/futnight", "/y", "/stream", "/futstream"):
            return route.fulfill(status=404, headers=hdr, body='{"error":"n/a"}')
        return route.fulfill(status=404, headers=hdr, body='{"error":"not found"}')

    def mk(clock):
        c = b.new_context(viewport={"width": 1440, "height": 900}, device_scale_factor=1)
        c.add_init_script("window.TW_LIVE_OVERRIDE=true;try{localStorage.setItem('tw.tour','done');"
                          "localStorage.setItem('tw.live.proxy','" + _MH_W + "');"
                          "['tw.m3.mode','tw.m3.tf','tw.m3.big','tw.m3.fut','tw.m3.nightpts','tw.m3.futsym','m3.snap.TSE','m3.snap.OTC','m3.snap.FUT','m3.last.TSE','m3.last.OTC','m3.last.FUT'].forEach(k=>localStorage.removeItem(k));}catch(e){}")
        c.route("**/fonts.googleapis.com/**", lambda r: r.abort())
        c.route("https://tw-taifex.miaozike.deno.net/**", lambda r: r.abort())
        c.route(_MH_W + "/**", worker)
        pg = c.new_page()
        pg.clock.install(time=clock)                      # ★ 一定要在 goto 之前（時間照常往前走）
        pg.on("pageerror", lambda e: errs.append(str(e)))
        return c, pg

    def open_page(pg):
        pg.goto("about:blank")
        pg.goto(base + "#overview", wait_until="domcontentloaded")
        ag = pg.get_by_role("button", name="同意並繼續")
        if ag.count():
            try: ag.first.click(timeout=1500)
            except Exception: pass
        wait_until(pg, "() => window.Market3 && document.getElementById('m3c-TSE')", 15000)
        pg.evaluate("() => window.Market3.refresh(true)")

    badge_js = """() => { const w = document.querySelector('#m3Frame .livetg[data-livekey="m3"]'); if (!w) return null; const b = w.querySelector('.livetg-b');
        return { text: (b.textContent || '').trim(), kind: w.dataset.badge, pressed: b.getAttribute('aria-pressed'), cls: w.className, tip: b.title,
                 color: getComputedStyle(b).color }; }"""
    st_js = """() => { const S = window.Market3.state; const o = {}; ['TSE','OTC','FUT'].forEach(id => { const d = S.data[id]; o[id] = d && d.points ? { n: d.points.length,
        last: d.points.length ? d.points[d.points.length-1].min : null, date: d.date } : null; }); o.health = window.Market3.health().kind; o.stuck = S.stuckN || 0; return o; }"""
    head_js = """(id) => { const n = document.querySelector('#m3Grid .m3-card[data-id="' + id + '"] .m3-px'); return n ? n.textContent.trim() : ''; }"""

    def shot(pg, name):
        d = _mh_os.environ.get("TW_M3H_SHOT_DIR")
        if not d:
            return
        try:
            pg.evaluate("() => document.getElementById('m3Frame').scrollIntoView({block:'start'})"); pg.wait_for_timeout(500)
            pg.locator("#m3Frame").first.screenshot(path=d + "/" + name)
        except Exception as e:
            errs.append("截圖失敗：" + str(e)[:80])

    # ---------- A／E：台北 12-03（四）11:30 午後斷訊
    c, pg = mk("2026-12-03T03:30:00Z")
    open_page(pg)
    got = wait_until(pg, "() => { const w = document.querySelector('#m3Frame .livetg[data-livekey=\"m3\"]'); return w && w.dataset.badge === 'delay'; }", 20000)
    bd = pg.evaluate(badge_js) or {}
    ok(f"[{T}] A 午後斷訊：標章改寫「延遲・最後更新 …」（不再寫即時）", bool(got) and bd.get("text", "").startswith("延遲・最後更新") and "即時" not in bd.get("text", ""), bd)
    ok(f"[{T}] A 標章是琥珀色（bad／delay 樣式）、開關仍是開著（按鈕功能沒被改）", "bad" in bd.get("cls", "") and "delay" in bd.get("cls", "") and bd.get("pressed") == "true", bd)
    ok(f"[{T}] A 提示寫出是哪幾張、各自停在幾點（含櫃買是上一個交易日）", "加權" in bd.get("tip", "") and "櫃買" in bd.get("tip", "") and "10:50" in bd.get("tip", "") and "12/02" in bd.get("tip", ""), bd.get("tip", "")[:200])
    s = pg.evaluate(st_js)
    ok(f"[{T}] E 櫃買回應的日期是前一日、報價是今天 → 資料日維持 20261202，不把昨天的點當今天往後補", s["OTC"] and s["OTC"]["date"] == "20261202" and s["OTC"]["n"] == 270, s)
    shot(pg, "m3_1440_delay.png")
    h = pg.evaluate(head_js, "OTC")
    ok(f"[{T}] E 櫃買標題數字改用今天的即時報價（324.92），不是昨天的 310.92", h == "324.92", h)
    ok(f"[{T}] A 加權走勢線停在 10:50 就是停在 10:50（650 分＝10:50），沒有被假資料補長", s["TSE"] and s["TSE"]["last"] <= 10 * 60 + 52, s)
    ok(f"[{T}] A 健康度判成 delay", s["health"] == "delay", s)

    # ---------- B：資料恢復 → 標章回即時
    mode["chart"] = "fresh1130"; mode["quote"] = ("20261203", "11:30:00")
    got = wait_until(pg, "() => { const w = document.querySelector('#m3Frame .livetg[data-livekey=\"m3\"]'); return w && w.dataset.badge === 'live'; }", 45000)
    bd = pg.evaluate(badge_js) or {}
    s = pg.evaluate(st_js)
    ok(f"[{T}] B 資料恢復後自己回到「即時」（沒重新整理頁面）", bool(got) and bd.get("text") == "即時", [bd, s])
    shot(pg, "m3_1440_live.png")
    ok(f"[{T}] B 三張走勢線都長到 11:30 以後、櫃買換成今天", s["TSE"]["last"] >= 11 * 60 + 29 and s["OTC"]["date"] == "20261203", s)
    # ---------- C：請求掛住不回
    n_before = pg.evaluate("() => window.Market3.state.data.TSE.points.length")
    mode["hang"] = True
    pg.wait_for_timeout(12500)                            # 讓計時器打出一輪（掛住的請求）
    mode["quote"] = ("20261203", "11:59:00")
    mode["chart"] = "full"
    hang_seen = hits["hang"]
    ok(f"[{T}] C 掛住的請求真的發生過（模擬成立）", hang_seen >= 1, hits)
    mode["hang"] = False
    got = wait_until(pg, "() => window.Market3.state.data.TSE.points.length > %d" % (n_before + 20), 50000)
    s = pg.evaluate(st_js)
    ok(f"[{T}] C 請求掛住後（逾時 15 秒／看門狗）自己重打，走勢線長出新的點（busy 沒卡死）", bool(got), [n_before, s])
    c.close()

    # ---------- D：15:30 收盤後，分時只有 10:50 以前
    mode["chart"] = "partial"; mode["quote"] = ("20261203", "13:33:00"); mode["hang"] = False
    c, pg = mk("2026-12-03T07:30:00Z")
    open_page(pg)
    got = wait_until(pg, "() => { const w = document.querySelector('#m3Frame .livetg[data-livekey=\"m3\"]'); return w && w.dataset.badge === 'delay'; }", 20000)
    bd = pg.evaluate(badge_js) or {}
    ok(f"[{T}] D 收盤後分時只到 10:50 → 標章寫「延遲」而不是即時／收盤", bool(got) and bd.get("text", "").startswith("延遲・最後更新 10:5"), bd)
    mode["chart"] = "full"
    got = wait_until(pg, "() => { const w = document.querySelector('#m3Frame .livetg[data-livekey=\"m3\"]'); return w && w.dataset.badge === 'close'; }", 70000)
    bd = pg.evaluate(badge_js) or {}
    s = pg.evaluate(st_js)
    ok(f"[{T}] D 來源給完整一天後自己補齊：加權、櫃買走勢線到 13:30 以後", bool(got) and s["TSE"]["last"] >= 13 * 60 + 30 and s["OTC"]["last"] >= 13 * 60 + 30 and s["TSE"]["n"] >= 260, s)
    ok(f"[{T}] D 收盤後標章寫「收盤 …」（灰色，不是即時）", bd.get("text", "").startswith("收盤") and "closed" in bd.get("cls", ""), bd)
    shot(pg, "m3_1440_close.png")
    c.close()

    # ---------- F：手機 390 寬，午後斷訊 → 標章不撐破版面、沒有橫向捲軸、文字 ≥ 11px
    mode["chart"] = "stale"; mode["quote"] = ("20261203", "10:50:00"); mode["hang"] = False
    c = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    c.add_init_script("window.TW_LIVE_OVERRIDE=true;try{localStorage.setItem('tw.tour','done');"
                      "localStorage.setItem('tw.live.proxy','" + _MH_W + "');}catch(e){}")
    c.route("**/fonts.googleapis.com/**", lambda r: r.abort())
    c.route("https://tw-taifex.miaozike.deno.net/**", lambda r: r.abort())
    c.route(_MH_W + "/**", worker)
    pg = c.new_page()
    pg.clock.install(time="2026-12-03T03:30:00Z")
    pg.on("pageerror", lambda e: errs.append(str(e)))
    open_page(pg)
    got = wait_until(pg, "() => { const w = document.querySelector('.livetg[data-livekey=\"m3\"]'); return w && w.dataset.badge === 'delay'; }", 20000)
    mb = pg.evaluate("""() => { const w = document.querySelector('.livetg[data-livekey="m3"]'); if (!w) return null; const b = w.querySelector('.livetg-b'), r = b.getBoundingClientRect();
        return { text: (b.textContent || '').trim(), left: r.left, right: r.right, w: r.width, vis: r.width > 0 && getComputedStyle(w).display !== 'none', fs: parseFloat(getComputedStyle(b).fontSize),
                 sw: document.documentElement.scrollWidth, iw: innerWidth }; }""")
    ok(f"[{T}] F 手機 390：延遲標章看得到、整顆在螢幕內（右緣 ≤ 390）", bool(got) and bool(mb) and mb["vis"] and mb["right"] <= mb["iw"] + 1 and mb["left"] >= 0, mb)
    ok(f"[{T}] F 手機 390：沒有橫向捲軸、標章字級 ≥ 11px", bool(mb) and mb["sw"] <= mb["iw"] + 1 and mb["fs"] >= 11, mb)
    shot(pg, "m3_390_delay.png")
    ok(f"[{T}] 整段沒有頁面錯誤", not errs, errs[:3])
    c.close()


import os as _mh_os
register("大盤三圖即時1203", lambda pg, b, base, code: t_m3_health_1203(b, base, code))
