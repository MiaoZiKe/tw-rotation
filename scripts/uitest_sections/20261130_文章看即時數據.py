# 驗收段落「文章看即時數據1130」（site/articles.js liveHTML＋site/site_mode.js LIVE／liveUI）
# 由 _uitest.py 用 exec 載入：ok()、wait_until() 直接可用，不要 import _uitest。
# flake8: noqa
# Andy 11-30 核准「網站照規劃做」（docs/site_plan/20261130_開放與收費規劃.md 階段 A）：
#   每篇文章底部 1～2 個「看即時數據」入口（資金流向排行、族群熱度），文章模式維持；手機開到未完成頁顯示「請用電腦開完整版」。
# 真的操作（文章模式開著、訪客）：桌機點兩顆入口 → 不被導回 #articles、頁上真的畫出排行／熱力圖、頂部「回到文章」點了回到同一篇；
#           手機 390 點入口 → 蓋「請用電腦開完整版」、按「回到文章」回到同一篇；其他工具路由照樣被導回。
import json as _lv_json
import os as _lv_os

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
