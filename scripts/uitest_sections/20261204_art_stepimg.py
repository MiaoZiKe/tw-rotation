# 驗收段落「精選文章步驟實物圖1204」—— 2026-12-04 新增（Andy：「圖式的鰾是不夠好 太單調 最好可以針對該物件生成對應物件」）
# 這支由 _uitest.py 用 exec 載入它自己的全域命名空間：ok()、wait_until() 直接可用，不要 import _uitest。
# flake8: noqa

# ===================================================================== 精選文章步驟實物圖1204（articles.js 的 steps item.img＋img layout:obj）
#   ① 兩篇系統廠文章：steps 有帶 img 的步驟都換成實物插圖（總覽 6＋4、參考設計 5），圖真的載入（naturalWidth>0）
#   ② 實物圖：每張可見、不超出卡片；每一步的圖與下面的標題／說明不重疊；步驟文字 ≥12px；沒有橫向捲軸
#   ③ 深淺主題：圖底色真的換了（量 .stc.im 背景）、手機 390 也量
#   ④ 安全：item.img 塞外部網址、../、javascript: 一律不出圖（退回原本的線條小圖示）；沒帶 img 的步驟輸出跟舊版一樣（沒有 hasimg）
def t_art_stepimg_1204(b, base):
    T = "精選文章步驟實物圖1204"
    API = "https://uitest-art-stepimg.invalid"
    ARTS = (("2027-01-16-tech-system-overview", 10, 2), ("2027-01-17-tech-system-refdesign", 5, 2))
    evil = {"id": "uitest-stepimg-xss", "cat": "know", "title": "步驟圖安全測試", "date": "2026-12-04", "tags": [], "summary": "", "reading_min": 1, "groups": [],
            "blocks": [{"t": "steps", "items": [
                {"label": "外部網址", "text": "x", "icon": "chip", "img": "https://evil.example/x.svg"},
                {"label": "往上跳", "text": "x", "icon": "chip", "img": "articles/tech/img/../../x.svg"},
                {"label": "腳本", "text": "x", "icon": "chip", "img": "javascript:window.__siXss=1"},
                {"label": "正常", "text": "x", "icon": "chip", "img": "articles/tech/img/system/chip.svg"},
                {"label": "沒帶圖", "text": "x", "icon": "board"}]}]}

    def prep(ctx, theme):
        ctx.add_init_script("try{localStorage.setItem('tw.live.on','0');localStorage.setItem('tw.theme'," + json.dumps(theme) + ")}catch(e){}")
        ctx.route(API + "/**", lambda r: r.fulfill(status=200, content_type="application/json", body='{"ok":true,"views":{}}'))
        ctx.route("**/fonts.googleapis.com/**", lambda r: r.abort())
        ctx.route("**/articles/posts/uitest-stepimg-xss.json", lambda r: r.fulfill(status=200, content_type="application/json", body=json.dumps(evil, ensure_ascii=False)))

    MEAS = """() => { const R = (e) => e.getBoundingClientRect();
      const hit = (a, c) => !(a.right <= c.left + 0.5 || c.right <= a.left + 0.5 || a.bottom <= c.top + 0.5 || c.bottom <= a.top + 0.5);
      const lis = [...document.querySelectorAll('#artBody .artsteps .sti.hasimg')];
      lis.forEach(l => l.scrollIntoView({block: 'center', behavior: 'instant'}));
      document.querySelectorAll('#artBody .artimgs.obj').forEach(f => f.scrollIntoView({block: 'center', behavior: 'instant'}));
      const imgs = [...document.querySelectorAll('#artBody .artsteps .stc.im img, #artBody .artimgs.obj img')];
      const stepBad = lis.filter(l => { const im = R(l.querySelector('.stc.im')); return [...l.querySelectorAll(':scope > b, :scope > span')].some(t => hit(im, R(t))); }).length;
      const clipped = lis.filter(l => { const im = R(l.querySelector('.stc.im img')), box = R(l.querySelector('.stc.im')); return im.width < 40 || im.left < box.left - 1 || im.right > box.right + 1; }).length;
      const fs = [...document.querySelectorAll('#artBody .artsteps .sti.hasimg > b, #artBody .artsteps .sti.hasimg > span, #artBody .artimgs.obj .aig span')].map(e => parseFloat(getComputedStyle(e).fontSize));
      const stc = document.querySelector('#artBody .artsteps .sti.hasimg .stc.im');
      return { n: lis.length, objImgs: document.querySelectorAll('#artBody .artimgs.obj img').length, loaded: imgs.filter(i => i.complete && i.naturalWidth > 0).length, total: imgs.length,
        stepBad, clipped, minFs: fs.length ? Math.min(...fs) : 0, sw: document.documentElement.scrollWidth - innerWidth, bg: stc ? getComputedStyle(stc).backgroundColor : '',
        theme: document.documentElement.getAttribute('data-theme') || 'dark' }; }"""

    bgs = {}
    for theme in ("dark", "light"):
        for w in (1440, 390):
            mob = w < 640
            ctx = b.new_context(viewport={"width": w, "height": 900 if not mob else 844}, device_scale_factor=1 if not mob else 2, is_mobile=mob, has_touch=mob)
            prep(ctx, theme)
            pg = ctx.new_page()
            for aid, nsteps, nobj in ARTS:
                tag = f"{theme}/{w}/{aid[-8:]}"
                pg.goto(base + "#article/" + aid, wait_until="domcontentloaded")
                wait_until(pg, "() => !!document.querySelector('#artBody .artsteps .sti.hasimg')", 20000); pg.wait_for_timeout(600)
                pg.evaluate("(t) => document.documentElement.setAttribute('data-theme', t)", theme); pg.wait_for_timeout(300)
                for i in range(pg.evaluate("() => document.querySelectorAll('#artBody .artsteps .stc.im img, #artBody .artimgs.obj img').length")):   # 逐張捲到畫面中央：lazy 圖要看得到才載入
                    pg.evaluate("(i) => document.querySelectorAll('#artBody .artsteps .stc.im img, #artBody .artimgs.obj img')[i].scrollIntoView({block: 'center', behavior: 'instant'})", i); pg.wait_for_timeout(150)
                pg.wait_for_timeout(500); m = pg.evaluate(MEAS)
                ok(f"{T}[{tag}]：帶 img 的步驟都換成實物圖（{m['n']} 步）、實物圖區塊 {m['objImgs']} 張，圖全部載入（{m['loaded']}/{m['total']}）",
                   m["n"] == nsteps and m["objImgs"] == nobj and m["loaded"] == m["total"] == nsteps + nobj, m)
                ok(f"{T}[{tag}]：每一步的圖不蓋到標題與說明、圖沒被裁掉、字 ≥12px（最小 {m['minFs']}）、沒有橫向捲軸",
                   m["stepBad"] == 0 and m["clipped"] == 0 and m["minFs"] >= 12 and m["sw"] <= 0, m)
                bgs[(theme, w, aid)] = m["bg"]
                if os.environ.get("TW_ART_STEPIMG_SHOTS"):
                    Path(os.environ["TW_ART_STEPIMG_SHOTS"]).mkdir(parents=True, exist_ok=True)
                    pg.locator("#artBody .artsteps .sti.hasimg").first.locator("xpath=ancestor::figure").screenshot(path=str(Path(os.environ["TW_ART_STEPIMG_SHOTS"]) / f"{aid[-8:]}-{theme}-{w}.png"))
            if theme == "dark" and w == 1440:
                pg.goto(base + "#article/uitest-stepimg-xss", wait_until="domcontentloaded")
                wait_until(pg, "() => !!document.querySelector('#artBody .artsteps')", 15000); pg.wait_for_timeout(600)
                x = pg.evaluate("""() => ({ xss: !!window.__siXss, hasimg: document.querySelectorAll('#artBody .artsteps .sti.hasimg').length,
                    imgs: [...document.querySelectorAll('#artBody .artsteps img')].map(i => i.getAttribute('src')),
                    plain: document.querySelectorAll('#artBody .artsteps .sti:not(.hasimg) .stc:not(.im) svg').length })""")
                ok(f"{T}：img 塞外部網址／../／javascript: 都不出圖（只剩站內正常的 1 張），不執行；沒帶圖的 4 步仍是原本的線條小圖示",
                   not x["xss"] and x["hasimg"] == 1 and x["imgs"] == ["articles/tech/img/system/chip.svg"] and x["plain"] == 4, x)
            ctx.close()
    ok(f"{T}：深色與淺色的圖底色真的換了一組（{bgs.get(('dark', 1440, ARTS[0][0]))} → {bgs.get(('light', 1440, ARTS[0][0]))}）",
       bgs.get(("dark", 1440, ARTS[0][0])) and bgs.get(("dark", 1440, ARTS[0][0])) != bgs.get(("light", 1440, ARTS[0][0])), bgs)


register("精選文章步驟實物圖1204", lambda pg, b, base, code: t_art_stepimg_1204(b, base), after="精選文章插圖1016")
