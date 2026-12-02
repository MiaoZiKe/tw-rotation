# 驗收段落「夜盤分時1203」（site/market3.js fetchFutNightKept／nightGaps；workers/quote-proxy/worker.js /futnight）
# 由 _uitest.py 用 exec 載入：ok()、wait_until()、register 直接可用，不要 import _uitest。
# flake8: noqa
# Andy 12-03 00:57：#overview「台指期（夜盤）」只有 1～2 個點，圖下寫「本頁每分鐘收集的成交價（非完整分時）」。
# 驗：① 即時那條（/futchart）失敗時改讀伺服器快照（/futnight）→ 一整晚的線、沒有長空白、有參考價虛線、有量柱；
#     ② 快照中間缺一段 → 那段標「資料收集中」；③ 什麼序列都沒有、只有一筆報價 → 圖上寫「資料收集中」。
#     ④ 加權、櫃買兩張不受影響（照樣有昨收虛線）。1440 寬。
import json as _nt_json
import os as _nt_os
from urllib.parse import urlparse as _nt_urlparse, parse_qs as _nt_qs

_NT_W = "https://fake-night1203.test"
_NT_DATE = "20261202"
_NT_REF = 41117.0


def _nt_hhmmss(m):
    m = m % (24 * 60)
    return "%02d%02d00" % (m // 60, m % 60)


def _nt_series(n=600, hole=None):
    """期交所 getChartData1M 形狀的夜盤分時：15:01 起每分鐘一根，共 n 根；hole＝(起, 迄) 分鐘索引，那段不給。"""
    ticks = []
    for i in range(n):
        if hole and hole[0] <= i < hole[1]:
            continue
        c = _NT_REF + 60 * ((i % 90) / 90.0) + i * 0.15
        ticks.append([_nt_hhmmss(15 * 60 + 1 + i), "%.0f" % (c - 3), "%.0f" % (c + 5), "%.0f" % (c - 6), "%.0f" % c, str(20 + (i % 37))])
    last = float(ticks[-1][4])
    return {"RtCode": "0", "RtMsg": "", "RtData": {"SymbolID": "TXFL6-M", "DispCName": "臺指期126",
            "Info": {"Status": "0", "Sessions": [{"Start": "1500", "End": "0500"}]},
            "Quote": {"CDate": _NT_DATE, "CRefPrice": "%.0f" % _NT_REF, "COpenPrice": "41120", "CHighPrice": "41250",
                      "CLowPrice": "41080", "CLastPrice": "%.0f" % last, "CTotalVolume": "61234"},
            "Field": ["T", "O", "H", "L", "C", "V"], "Ticks": ticks}}


def _nt_quote(n=600):
    last = float(_nt_series(n)["RtData"]["Ticks"][-1][4])
    return {"RtCode": "0", "RtMsg": "", "RtData": {"QuoteList": [
        {"SymbolID": "TXF-P", "DispCName": "臺指現貨", "CRefPrice": "41000", "CTotalVolume": "", "CLastPrice": "", "CDate": _NT_DATE, "CTime": ""},
        {"SymbolID": "TXFL6-M", "DispCName": "臺指期126", "CLastPrice": "%.0f" % last, "CRefPrice": "%.0f" % _NT_REF,
         "COpenPrice": "41120", "CHighPrice": "41250", "CLowPrice": "41080", "CTotalVolume": "61234",
         "OpenInterest": "90000", "SettlementPrice": "41117", "CDate": _NT_DATE, "CTime": _nt_hhmmss(15 * 60 + n) + ""}]}}


def _nt_index(idx):
    """mis 當日分時形狀（加權／櫃買），09:01～13:30。"""
    import calendar
    prev = {"TSE": 27500.0, "OTC": 255.0, "FUT": 27510.0}[idx]
    last = {"TSE": 27620.0, "OTC": 256.2, "FUT": 27600.0}[idx]
    b0 = 9 * 60 if idx != "FUT" else 8 * 60 + 45
    n = 270 if idx != "FUT" else 300
    day0 = calendar.timegm((2026, 12, 2, 0, 0, 0, 0, 0, 0)) - 8 * 3600
    arr = []
    for i in range(n):
        m = b0 + i + 1
        c = prev + (last - prev) * (i + 1) / n + ((i % 17) - 8) * prev / 20000.0
        arr.append({"t": str((day0 + m * 60) * 1000), "ts": "%02d%02d00" % (m // 60, m % 60), "c": "%.2f" % c, "s": str(800 + (i % 50) * 9)})
    info = {"n": {"TSE": "發行量加權股價指數", "OTC": "櫃買指數", "FUT": "臺指期126"}[idx], "d": _NT_DATE, "t": "13:33:00",
            "y": "%.2f" % prev, "z": "%.2f" % last, "o": "%.2f" % prev, "h": "%.2f" % (last * 1.002), "l": "%.2f" % (prev * .998), "v": "512345"}
    return {"rtcode": "0000", "rtmessage": "OK", "ohlcArray": arr, "infoArray": [info], "staticObj": {"tv": "1", "tz": "1"}}


def t_night_series_1203(b, base, code):
    T = "夜盤分時1203"
    errs = []
    mode = {"chart": 502, "kept": "full", "fut": True}
    hits = {"kept": 0, "chart": 0}

    def worker(route):
        u = _nt_urlparse(route.request.url)
        q = _nt_qs(u.query)
        hdr = {"access-control-allow-origin": "*", "access-control-expose-headers": "x-tw-at, x-tw-symbol", "content-type": "application/json; charset=utf-8"}
        if u.path == "/chart":
            return route.fulfill(status=200, headers=hdr, body=_nt_json.dumps(_nt_index((q.get("id") or ["TSE"])[0].upper())))
        if u.path == "/fut":
            if (q.get("session") or ["day"])[0] != "night":
                return route.fulfill(status=200, headers=hdr, body='{"RtCode":"0","RtData":{"QuoteList":[]}}')
            if not mode["fut"]:
                return route.fulfill(status=502, headers=hdr, body='{"error":"upstream failed"}')
            return route.fulfill(status=200, headers=hdr, body=_nt_json.dumps(_nt_quote()))
        if u.path == "/futchart":
            hits["chart"] += 1
            return route.fulfill(status=mode["chart"], headers=hdr, body='{"error":"upstream failed","upstream_status":520}')
        if u.path == "/futnight":
            hits["kept"] += 1
            if mode["kept"] is None:
                return route.fulfill(status=404, headers=hdr, body='{"error":"no night snapshot"}')
            body = _nt_series(600, hole=(60, 120) if mode["kept"] == "hole" else None)
            h2 = dict(hdr); h2["x-tw-at"] = "0"; h2["x-tw-symbol"] = "TXFL6-M"
            return route.fulfill(status=200, headers=h2, body=_nt_json.dumps(body))
        return route.fulfill(status=404, headers=hdr, body='{"error":"not found"}')

    c = b.new_context(viewport={"width": 1440, "height": 900}, device_scale_factor=1)
    c.add_init_script("window.TW_LIVE_OVERRIDE=true;try{localStorage.setItem('tw.tour','done');"
                      "localStorage.setItem('tw.live.proxy','" + _NT_W + "');"
                      "['tw.m3.mode','tw.m3.tf','tw.m3.big','tw.m3.fut','tw.m3.nightpts','tw.m3.futsym'].forEach(k=>localStorage.removeItem(k));}catch(e){}")
    c.route("**/fonts.googleapis.com/**", lambda r: r.abort())
    c.route("https://tw-taifex.miaozike.deno.net/**", lambda r: r.abort())   # 主要來源（Deno）不通：逼前端走 Worker
    c.route(_NT_W + "/**", worker)
    pg = c.new_page()
    pg.on("pageerror", lambda e: errs.append(str(e)))

    opt_of = """() => { const el = document.getElementById('m3c-FUT'); if (!el || typeof echarts === 'undefined') return null;
        const i = echarts.getInstanceByDom(el); if (!i) return null; const o = i.getOption();
        const s0 = (o.series || [])[0] || {}, s1 = (o.series || [])[1] || {};
        const pr = (s0.data || []), vv = (s1.data || []);
        let first = -1, last = -1, n = 0, holes = 0, run = 0;
        pr.forEach((v, k) => { if (v != null) { if (first < 0) first = k; last = k; n++; if (run >= 10) holes++; run = 0; } else if (first >= 0) run++; });
        const cats = ((o.xAxis || [])[0] || {}).data || [];
        const ml = (((s0.markLine || {}).data) || []).map(d => d.yAxis);
        const ma = (((s0.markArea || {}).data) || []).length;
        const vn = vv.filter(v => v != null && +(typeof v === 'object' ? v.value : v) > 0).length;
        return { n, first: cats[first], last: cats[last], longHoles: holes, ml, ma, vn, kind: el.dataset.kind,
                 fb: el.dataset.fallback || '', via: window.Market3.futChartVia, shown: window.Market3.shown }; }"""

    def go(sess="night"):
        pg.goto("about:blank")   # 同網址只換 hash 不會重載，先離開才是真的重新開頁
        pg.goto(base + "#overview", wait_until="domcontentloaded")
        ag = pg.get_by_role("button", name="同意並繼續")
        if ag.count():
            try: ag.first.click(timeout=1500)
            except Exception: pass
        wait_until(pg, "() => window.Market3 && document.getElementById('m3c-FUT')", 15000)
        pg.evaluate(f"() => window.Market3.forceClock('{sess}')")
        wait_until(pg, f"() => window.Market3.session === '{sess}'", 6000)
        pg.evaluate("() => window.Market3.refresh(true)")

    # ① 即時那條 502 → 讀伺服器快照 → 一整晚的線
    go()
    got = wait_until(pg, "() => window.Market3.shown === 'night' && window.Market3.futChartVia === 'kv'", 15000)
    pg.wait_for_timeout(1200)
    o = pg.evaluate(opt_of) or {}
    ok(f"[{T}] 即時分時失敗時改讀伺服器快照（/futnight 有被打、來源標成 kv）", bool(got) and hits["kept"] >= 1, {"hits": hits, "via": o.get("via"), "shown": o.get("shown")})
    ok(f"[{T}] 夜盤整段走勢：15:01 起 600 個點，一條完整的線", o.get("n", 0) >= 590 and o.get("first") == "15:01", o)
    ok(f"[{T}] 線中間沒有 ≥10 分鐘的長空白", o.get("longHoles") == 0, o)
    ok(f"[{T}] 有參考價虛線（41,117）", _NT_REF in (o.get("ml") or []), o.get("ml"))
    ok(f"[{T}] 有成交量柱（來源有量就畫）", o.get("vn", 0) >= 500, o.get("vn"))
    ok(f"[{T}] 沒有「非完整分時」那句退場說明、也沒有說明面板", "非完整分時" not in o.get("fb", "") and pg.locator("#m3c-FUT .m3-night").count() == 0, o.get("fb"))
    ok(f"[{T}] 沒有「資料收集中」區塊（資料是完整的）", o.get("ma") == 0, o.get("ma"))
    for idx, nm in (("TSE", "加權"), ("OTC", "櫃買")):
        ml = pg.evaluate("(id) => { const el = document.getElementById('m3c-' + id); const i = el && echarts.getInstanceByDom(el); if (!i) return null;"
                         " const s = i.getOption().series[0]; return [((s.markLine||{}).data||[]).length, (s.data||[]).filter(v=>v!=null).length, ((s.markArea||{}).data||[]).length]; }", idx)
        ok(f"[{T}] {nm}那張照舊：有昨收虛線、有線、沒有「資料收集中」", bool(ml) and ml[0] == 1 and ml[1] > 200 and ml[2] == 0, ml)
    shot = _nt_os.environ.get("TW_NIGHT_SHOT")
    if shot:
        try:
            pg.locator("#m3").first.screenshot(path=shot)
        except Exception as e:
            errs.append("截圖失敗：" + str(e)[:80])

    # ② 快照中間缺 16:01～17:00 → 那段標「資料收集中」
    mode["kept"] = "hole"
    go()
    wait_until(pg, "() => window.Market3.futChartVia === 'kv'", 15000)
    pg.wait_for_timeout(1200)
    o2 = pg.evaluate(opt_of) or {}
    ok(f"[{T}] 中間缺一小時 → 那段標「資料收集中」（markArea 1 段）", o2.get("ma") == 1, o2)
    lbl = pg.evaluate("() => { const i = echarts.getInstanceByDom(document.getElementById('m3c-FUT')); const s = i.getOption().series[0];"
                      " const f = ((s.markArea||{}).label||{}).formatter; return typeof f === 'string' ? f : ''; }")
    ok(f"[{T}] 標示文字就是「資料收集中」", lbl == "資料收集中", lbl)

    # ③ 什麼序列都沒有、只收到一筆報價 → 圖上寫「資料收集中」
    mode["kept"] = None
    go()
    wait_until(pg, "() => window.Market3.shown === 'night'", 15000)
    has = wait_until(pg, "() => /資料收集中/.test((document.querySelector('#m3c-FUT .m3-night')||{}).textContent||'')", 8000)
    ok(f"[{T}] 沒有分時、只有一筆報價 → 圖上寫「資料收集中」", bool(has), pg.evaluate("() => [window.Market3.shown, window.Market3.nightPoints, (document.getElementById('m3c-FUT')||{}).dataset, (document.querySelector('#m3c-FUT .m3-night')||{}).textContent||'']"))

    ok(f"[{T}] 整段沒有頁面錯誤", not errs, errs[:3])
    c.close()


register("夜盤分時1203", lambda pg, b, base, code: t_night_series_1203(b, base, code))
