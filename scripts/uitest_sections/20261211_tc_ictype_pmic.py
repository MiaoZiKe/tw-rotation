# 驗收段落「電源晶片文章1211」（site/articles/tech/2027-02-05-tech-ictype-pmic.json，IC 種類 T-3）
# 由 _uitest.py 用 exec 載入：ok()、wait_until()、register() 直接可用，不要 import _uitest。
# flake8: noqa
# 真的操作：日期還沒到（2027-02-05）也要能用直接連結打開；數圖表型別 ≥4、每個小標底下有圖、公司卡真的出現、聯發科卡連個股頁、手機桌機無橫向捲軸，並截圖。
import os as _pm_os

_PM_SHOT = _pm_os.path.join(_pm_os.path.dirname(_pm_os.path.abspath(__file__)), "..", "..", "docs", "marketing", "channels", "tc", "shots", "20261211_pmic")


def t_ictype_pmic_1211(b, base, code):
    T = "電源晶片文章1211"
    errs = []
    _pm_os.makedirs(_PM_SHOT, exist_ok=True)
    for W in (1440, 390):
        mob = W <= 640
        c = b.new_context(viewport={"width": W, "height": 844 if mob else 900}, **({"has_touch": True, "is_mobile": True} if mob else {}))
        c.add_init_script("try{localStorage.setItem('tw.tour','done');localStorage.setItem('tw.live.on','0');}catch(e){}")
        c.route("**/fonts.googleapis.com/**", lambda r: r.abort())
        pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(f"{W}:{e}"))
        pg.goto(base + "#article/2027-02-05-tech-ictype-pmic", wait_until="domcontentloaded")
        ag = pg.get_by_role("button", name="同意並繼續")
        if ag.count():
            try: ag.first.click(timeout=1500)
            except Exception: pass
        wait_until(pg, "() => !!document.querySelector('.artstk.neo')", 20000)
        pg.wait_for_timeout(1200)
        pg.evaluate("async () => { for (const im of document.querySelectorAll('.artstk.neo img')) { im.loading = 'eager'; im.scrollIntoView(); await new Promise(r => setTimeout(r, 80)); } }")
        pg.wait_for_timeout(1200)
        info = pg.evaluate("""() => {
            const kinds = ['artkpi','artchart','artflow','artsteps','artcmp','artstack','artillus','tbw','artstk'].filter(k => document.querySelector('.' + k));
            const hs = [...document.querySelectorAll('h4[data-bi]')];
            const bare = hs.filter(h => { let e = h.nextElementSibling; while (e && e.tagName !== 'H4') { if (e.matches('figure, .artkpi, .tbw, .artstk, .artfig')) return false; e = e.nextElementSibling; } return true; }).map(h => h.textContent);
            const cards = [...document.querySelectorAll('.artstk.neo .g > *')];
            return { kinds, bare, n: cards.length, logoOk: [...document.querySelectorAll('.artstk.neo img')].every(i => i.complete && i.naturalWidth > 0) && document.querySelectorAll('.artstk.neo img').length === 1, tw: cards.filter(e => e.tagName === 'A').map(e => [e.dataset.code, e.getAttribute('href')]),
              title: document.body.innerText.includes('把一路電分成各零件要的電壓') ? '電源管理晶片' : '', ovf: document.documentElement.scrollWidth - innerWidth,
              txt: document.body.innerText.includes('立錡') && document.body.innerText.includes('查證截至 2026/12/11') };
        }""")
        ok(f"★ [{T}（{W}）] 日期未到也能用直接連結打開（標題：{info['title'][:20]}）", "電源管理晶片" in info["title"], info["title"])
        ok(f"★ [{T}（{W}）] 圖表型別 ≥4（{len(info['kinds'])}：{'、'.join(info['kinds'])}）", len(info["kinds"]) >= 4, info["kinds"])
        ok(f"★ [{T}（{W}）] 每個小標底下都有圖示區塊（沒配圖：{info['bare']}）", not info["bare"], info["bare"])
        ok(f"★ [{T}（{W}）] 公司卡 2 張，聯發科連 #stock/2454、立錡為文字卡、聯發科 LOGO 載入", info["n"] == 2 and info["tw"] == [["2454", "#stock/2454"]] and info["logoOk"], info)
        ok(f"[{T}（{W}）] 結尾聲明在、沒有橫向捲軸", info["txt"] and info["ovf"] <= 1, info)
        pg.evaluate("() => scrollTo(0, 0)"); pg.wait_for_timeout(300)
        pg.screenshot(path=_pm_os.path.join(_PM_SHOT, f"pmic_{'m' if mob else 'd'}.png"), full_page=True)
        c.close()
    ok(f"{T}：全程沒有頁面例外", not errs, errs[:3])


register("電源晶片文章1211", lambda pg, b, base, code: t_ictype_pmic_1211(b, base, code))
