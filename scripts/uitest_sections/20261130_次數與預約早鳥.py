# 驗收段落「次數與預約早鳥1130」（site/features.js limBy、site/plan_presets.js、site/pricing.js 預約早鳥）
# 由 _uitest.py 用 exec 載入：ok()、wait_until() 直接可用，不要 import _uitest。
# flake8: noqa
# Andy 11-30 核准「網站照規劃做」（docs/site_plan/20261130_開放與收費規劃.md 第 3 項）：
#   訪客進階功能每天各 1 次、第 2 次要求註冊；註冊會員每日上限；保留付款預約制，做「預約早鳥」入口。
# 真的操作：讀頁上的 TwFeatures／TW_PLAN_PRESETS 對值；桌機 1440 與手機 390 打開 #pricing/early → 預約早鳥列在畫面上、按鈕可點、捲到可見；
#           訪客按「預約早鳥」→ 叫出登入（不扣款、不開結帳）。
import os as _eb_os

_EB_SHOT = _eb_os.environ.get("TW_SHOT_DIR", "/tmp/claude-0/-home-user-tw-rotation/d6a7fb7a-c46d-5718-aa91-5c5f768ac85a/scratchpad/shots")
_EB_ADV = ["flow.rot", "ind.3d", "stock.inst", "stock.holders", "stock.mtf"]


def t_quota_early_1130(b, base, code):
    T = "次數與預約早鳥1130"
    errs = []
    _eb_os.makedirs(_EB_SHOT, exist_ok=True)
    for W in (1440, 390):
        mob = W <= 640
        c = b.new_context(viewport={"width": W, "height": 844 if mob else 900}, **({"has_touch": True, "is_mobile": True} if mob else {}))
        c.add_init_script("try{localStorage.removeItem('tw.acct.tok');localStorage.setItem('tw.tour','done');localStorage.setItem('tw.live.on','0')}catch(e){}")
        c.route("**/fonts.googleapis.com/**", lambda r: r.abort())
        # 驗收伺服器預設把冷啟動關掉；預約早鳥只在冷啟動期出現 → 這段回原檔（enabled: true）
        _cold = (SITE / "coldstart_config.js").read_text(encoding="utf-8").replace("enabled: false,", "enabled: true,")
        c.route("**/coldstart_config.js*", lambda r: r.fulfill(status=200, body=_cold, headers={"content-type": "application/javascript; charset=utf-8"}))
        pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(f"{W}:{e}"))
        pg.goto(base + "#pricing/early", wait_until="domcontentloaded")
        try:
            ag = pg.get_by_role("button", name="同意並繼續"); ag.first.wait_for(timeout=2500); ag.first.click(timeout=1500)
        except Exception: pass
        got = wait_until(pg, "() => { const e = document.getElementById('prEarly'); return e && e.getClientRects().length ? 1 : 0; }", 15000)
        pg.wait_for_timeout(700)
        st = pg.evaluate("""() => { const e = document.getElementById('prEarly'), r = e.getBoundingClientRect(), b = document.getElementById('prEarlyGo');
          return { txt: e.innerText, inView: r.top >= 0 && r.bottom <= innerHeight, bw: b.getBoundingClientRect().width, bh: b.getBoundingClientRect().height, over: document.documentElement.scrollWidth > innerWidth + 1 }; }""")
        ok(f"★ [{T}（{W}）] #pricing/early：預約早鳥列在畫面上、寫明終身折扣與不扣款", got and "終身折扣" in st["txt"] and "不扣款" in st["txt"] and st["inView"], st)
        ok(f"[{T}（{W}）] 按鈕夠大（高 ≥40）、頁面沒有橫向捲動", st["bh"] >= 40 and not st["over"], st)
        pg.screenshot(path=f"{_EB_SHOT}/early_{W}.png")
        if not mob:
            vals = pg.evaluate("""(ks) => { const F = window.TwFeatures, P = window.TW_PLAN_PRESETS; const g = F.limDefaults('guest'), f = F.limDefaults('free');
              const tl = (k) => (P.tiers.find((t) => t.key === k) || {}).lims || {}; const tf = (k) => (P.tiers.find((t) => t.key === k) || {}).feats || {};
              return ks.map((k) => [k, g[k], f[k], tl('guest')[k], tl('free')[k], tf('guest')[k]]).concat([['keys', !!F.byId('promo.early'), !!F.byId('art.live')]]); }""", _EB_ADV)
            bad = [v for v in vals[:-1] if v[1:] != [1, 5, 1, 5, True]]
            ok(f"★ [{T}] 四項進階功能：訪客每天 1 次、註冊會員 5 次（features.js limBy＋建議方案一致、訪客開）", not bad, bad or vals)
            ok(f"[{T}] 功能鍵 promo.early 已註冊", vals[-1][1], vals[-1])
        c.close()
    ok(f"[{T}] 沒有 JS 錯誤", not errs, errs[:3])


register("次數與預約早鳥1130", lambda pg, b, base, code: t_quota_early_1130(b, base, code))
