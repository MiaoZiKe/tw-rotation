# 驗收段落「精選文圖表與公司卡1204」（site/articles/tech/2027-01-16、01-17 系統廠兩篇私訊精選文章）
# 由 _uitest.py 用 exec 載入：ok()、wait_until() 直接可用，不要 import _uitest。
# flake8: noqa
# Andy 12-04：「提到的公司 就要有相關公司個股連結以及LOGO ，有數據 就需要多樣的圖表 流程等等 表示」（lessons #124）。
# 真的操作：開兩篇真檔（不攔截），數圖表型別 ≥4、每個小標底下都有圖、公司卡 LOGO 真的載入、台股卡連到 #stock/<代號>、點卡真的跳到個股頁，並截手機與桌機整頁圖。
import os as _fr_os

_FR_SHOT = _fr_os.path.join(_fr_os.path.dirname(_fr_os.path.abspath(__file__)), "..", "..", "docs", "marketing", "channels", "tc", "shots", "20261204_featured")
_FR_IDS = ["2027-01-16-tech-system-overview", "2027-01-17-tech-system-refdesign"]


def t_featured_rich_1204(b, base, code):
    T = "精選文圖表與公司卡1204"
    errs = []
    _fr_os.makedirs(_FR_SHOT, exist_ok=True)
    for W in (1440, 390):
        mob = W <= 640
        c = b.new_context(viewport={"width": W, "height": 844 if mob else 900}, **({"has_touch": True, "is_mobile": True} if mob else {}))
        c.add_init_script("try{localStorage.setItem('tw.tour','done');localStorage.setItem('tw.live.on','0');}catch(e){}")
        c.route("**/fonts.googleapis.com/**", lambda r: r.abort())
        pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(f"{W}:{e}"))
        for aid in _FR_IDS:
            pg.goto(base + "#article/" + aid, wait_until="domcontentloaded")
            ag = pg.get_by_role("button", name="同意並繼續")
            if ag.count():
                try: ag.first.click(timeout=1500)
                except Exception: pass
            wait_until(pg, "() => !!document.querySelector('.artstk.neo')", 20000)
            pg.wait_for_timeout(1200)
            pg.evaluate("async () => { for (const im of document.querySelectorAll('.artstk.neo img')) { im.loading = 'eager'; im.scrollIntoView(); await new Promise(r => setTimeout(r, 60)); } }")
            pg.wait_for_timeout(1500)
            info = pg.evaluate("""() => {
                const kinds = new Set(['artkpi','artchart','artflow','artsteps','artcmp','artstack','artillus','tbw','artstk'].filter(k => document.querySelector('.' + k)));
                const hs = [...document.querySelectorAll('h4[data-bi]')];
                const bare = hs.filter(h => { let e = h.nextElementSibling; while (e && e.tagName !== 'H4') { if (e.matches('figure, .artkpi, .tbw, .artstk')) return false; e = e.nextElementSibling; } return true; }).map(h => h.textContent);
                const cards = [...document.querySelectorAll('.artstk.neo .g > *')];
                const imgs = cards.map(e => e.querySelector('img'));
                return { kinds: [...kinds], bare, n: cards.length, noLogo: cards.filter((e, i) => !imgs[i] || !(imgs[i].complete && imgs[i].naturalWidth > 0)).map(e => e.dataset.code),
                  tw: cards.filter(e => e.tagName === 'A').map(e => [e.dataset.code, e.getAttribute('href')]),
                  flowLinks: document.querySelectorAll('.artflow a[href^="#stock/"]').length,
                  ovf: document.documentElement.scrollWidth - innerWidth };
            }""")
            ok(f"★ [{T}（{W}）{aid[-9:]}] 圖表型別 ≥4（{len(info['kinds'])}：{'、'.join(info['kinds'])}）", len(info["kinds"]) >= 4, info["kinds"])
            ok(f"★ [{T}（{W}）{aid[-9:]}] 每個小標底下都有圖示區塊（沒配圖：{info['bare']}）", not [x for x in info["bare"] if x not in ("本文不寫的",)], info["bare"])
            ok(f"★ [{T}（{W}）{aid[-9:]}] 公司卡 {info['n']} 張，LOGO 全部真的載入", info["n"] >= 4 and not info["noLogo"], info["noLogo"])
            ok(f"★ [{T}（{W}）{aid[-9:]}] 台股卡都連到 #stock/<代號>、流程圖節點也有個股連結", all(h == "#stock/" + cd for cd, h in info["tw"]) and len(info["tw"]) >= 4 and info["flowLinks"] >= 3, info)
            ok(f"[{T}（{W}）{aid[-9:]}] 沒有橫向捲軸", info["ovf"] <= 1, info["ovf"])
            pg.evaluate("() => scrollTo(0, 0)"); pg.wait_for_timeout(300)
            pg.screenshot(path=_fr_os.path.join(_FR_SHOT, f"{aid[11:]}_{'m' if mob else 'd'}.png"), full_page=True)
        # 真的點台股卡：要跳到個股頁
        first = pg.locator(".artstk.neo .g > a").first
        cd = first.get_attribute("data-code")
        first.click(); pg.wait_for_timeout(800)
        ok(f"★ [{T}（{W}）] 點台股卡跳到個股頁 #stock/{cd}", pg.evaluate("() => location.hash") == "#stock/" + cd, pg.evaluate("() => location.hash"))
        c.close()
    ok(f"{T}：全程沒有頁面例外", not errs, errs[:3])


register("精選文圖表與公司卡1204", lambda pg, b, base, code: t_featured_rich_1204(b, base, code))
