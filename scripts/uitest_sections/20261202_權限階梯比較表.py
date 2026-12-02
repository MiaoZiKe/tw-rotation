# 驗收段落「權限階梯比較表1202」（site/features.js permOrder／ladderCheck、site/admin.js #admin/perm 防呆、site/pricing.js 方案功能比較表）
# 由 _uitest.py 用 exec 載入：ok()、wait_until() 直接可用，不要 import _uitest。
# flake8: noqa
# Andy 12-02 四項：
#   1. #pricing 比較表分組與每列順序＝#admin/perm 開放功能表卡片順序與卡內順序（同一支 TwFeatures.permOrder）
#   2. 比較表資料＝伺服器上的實際範本（假 Worker 回的開關／每日次數／dq），不是 plan_presets.js；權限頁有的都要出現（表裡或「其他基礎功能」），四個都沒開的不顯示
#   3. 「其他基礎功能（N 項）」可點開（預設收起），依權限順序分組，項數＝名稱數
#   4. #admin/perm 儲存與「套用建議方案」都檢查 訪客 ≤ 註冊 ≤ Plus ≤ Pro，違反就擋下並標紅
# 假 Worker：page.route 攔截整個 API 網域，全部假資料（example.com），不含真實會員。
import json as _lp_json
import os as _lp_os

_LP_API = "https://ladder1202.example.test"
_LP_SHOT = _lp_os.environ.get("TW_SHOT_DIR", "/tmp/claude-0/-home-user/9158de10-b6a1-5aca-a6b3-402a131817d6/scratchpad/shots")
_LP_CORS = {"access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "POST, GET, OPTIONS"}


def _lp_plans():
    # 伺服器範本：故意跟 plan_presets.js 不一樣（art.live 全關＝站主不開放；art.video.dl 註冊會員關、Plus 開；stock.draw 只有 Pro 開），
    # 並且 free 的 ind.3d 次數 5、plus 10（合理）、dq 15／不限／不限／不限。
    return [
        {"id": "guest", "name": "訪客", "builtin": True, "price": 0, "period": "month", "dq": 15, "members": 0,
         "feats": {"art.live": False, "art.video.dl": False, "stock.draw": False}, "lims": {"ind.3d": 1}},
        {"id": "free", "name": "註冊會員", "builtin": True, "price": 0, "period": "month", "dq": None, "members": 0,
         "feats": {"art.live": False, "art.video.dl": False, "stock.draw": False}, "lims": {"ind.3d": 5}},
        {"id": "plus", "name": "Plus", "builtin": False, "price": 299, "price_year": 2990, "period": "month", "dq": None, "members": 0,
         "feats": {"art.live": False, "art.video.dl": True, "stock.draw": False}, "lims": {"ind.3d": 10}},
        {"id": "pro", "name": "Pro", "builtin": False, "price": 549, "price_year": 5490, "period": "month", "dq": None, "members": 0,
         "feats": {"art.live": False, "art.video.dl": True, "stock.draw": True}, "lims": {}},
    ]


def _lp_ctx(b, st, W, admin):
    def handle(route):
        req = route.request
        if req.method == "OPTIONS":
            return route.fulfill(status=204, headers=_LP_CORS, body="")
        path = re.sub(r"^https?://[^/]+", "", req.url).split("?")[0]
        try:
            body = _lp_json.loads(req.post_data or "{}")
        except Exception:  # noqa: BLE001
            body = {}
        out = {}
        if path == "/v1/me":
            out = {"user": {"email": "owner@example.com", "name": "站主", "admin": admin, "owner": admin}}
        elif path == "/v1/perm/me":
            out = {"who": "member", "plan": "free", "planName": "註冊會員", "feats": {}, "lims": {}, "dq": None}
        elif path in ("/v1/plans/public", "/v1/admin/plans/get"):
            out = {"plans": st["plans"]}
        elif path == "/v1/admin/plans/put":
            st["puts"].append(body)
            for p in st["plans"]:
                if p["id"] == body.get("id"):
                    for k in ("feats", "lims", "dq"):
                        if k in body:
                            p[k] = body[k]
            out = {"plans": st["plans"]}
        elif path == "/v1/admin/perm/list":
            out = {"rows": [], "users": [], "now": 0}
        elif path == "/v1/articles/tabs":
            out = {"hidden": ["all", "news", "intro", "know"]}  # 站主用眼睛關掉的分頁；科技透明圈沒有 showtech＝預設隱藏
        elif path == "/v1/admin/members":
            out = {"members": []}
        elif path == "/v1/admin/grants/defs/list":
            out = {"defs": [], "max": 40}
        route.fulfill(status=200, body=_lp_json.dumps(out), headers=dict(_LP_CORS, **{"content-type": "application/json"}))

    c = b.new_context(viewport={"width": W, "height": 900})
    c.add_init_script("window.TW_ACCOUNT_OVERRIDE = " + _lp_json.dumps({"api": _LP_API}) + ";"
                      "try{localStorage.setItem('tw.tour','done');localStorage.setItem('tw.tourDone','1');localStorage.setItem('tw.live.on','0');localStorage.setItem('tw.acct.tok','tok-test')}catch(e){}")
    c.route("**/fonts.googleapis.com/**", lambda r: r.abort())
    c.route("**/notices/features.json*", lambda r: r.fulfill(status=200, content_type="application/json", body="[]"))
    c.route(_LP_API + "/**", handle)
    return c


def _lp_consent(pg):
    try:
        a = pg.get_by_role("button", name="同意並繼續")
        if a.count() and a.first.is_visible():
            a.first.click(timeout=1500)
            pg.wait_for_timeout(200)
    except Exception:  # noqa: BLE001
        pass


def t_ladder_1202(b, base, code):
    T = "權限階梯比較表1202"
    errs = []
    _lp_os.makedirs(_LP_SHOT, exist_ok=True)

    # ---------------- 1～3：#pricing 比較表
    st = {"plans": _lp_plans(), "puts": []}
    c = _lp_ctx(b, st, 1440, False)
    pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(f"pricing: {e}"))
    pg.goto(base + "#pricing", wait_until="domcontentloaded")
    _lp_consent(pg)
    got = wait_until(pg, "() => !!document.querySelector('#prTable tr[data-f]') && window.TwPricing && window.TwPricing.state().src === 'server'", 15000)
    ok(f"[{T}] #pricing 比較表畫出來、資料來源＝伺服器", bool(got), pg.evaluate("() => window.TwPricing && window.TwPricing.state().src"))
    r = pg.evaluate("""() => {
      const F = window.TwFeatures, ord = F.permOrder(), pos = new Map(); let i = 0;
      ord.forEach((x) => x.fs.forEach((f) => pos.set(f.id, i++)));
      const ids = [...document.querySelectorAll('#prTable tr[data-f]')].map((t) => t.dataset.f).filter((k) => pos.has(k));
      const cats = [...document.querySelectorAll('#prTable tr.cat td')].map((t) => t.textContent.trim()).filter((n) => ord.some((x) => x.cat.name === n));
      const catOrd = ord.map((x) => x.cat.name).filter((n) => cats.includes(n));
      const cell = (id) => { const t = document.querySelector(`#prTable tr[data-f="${id}"]`); return t ? [...t.cells].slice(1).map((c) => c.textContent.trim()) : null; };
      const btn = document.getElementById('prBaseBtn'), list = document.getElementById('prBaseList');
      const n0 = btn ? +document.getElementById('prBaseN').textContent : -1, hidden0 = list ? list.hidden : null;
      if (btn) btn.click();
      const names = list ? [...list.querySelectorAll('i')].map((x) => x.textContent) : [];
      const groups = list ? [...list.querySelectorAll('.prbg > b')].map((x) => x.textContent) : [];
      const gOrd = ['研究瀏覽'].concat(ord.map((x) => x.cat.name), ['族群觀測']).filter((n) => groups.includes(n));
      /* 權限頁上每一個方案權益都要出現（表內一列或展開清單裡），四個方案都沒開的（art.live）不出現 */
      const inTable = new Set([...document.querySelectorAll('#prTable tr[data-f]')].map((t) => t.dataset.f));
      const shown = new Set([...inTable].map((k) => (F.byId(k) || {}).name).concat(names));
      const miss = F.list.filter((f) => f.cat !== 'grp' && !f.adminOnly && !f.ownerOnly && f.id !== 'watch.size' && f.id !== 'art.live' && !F.hiddenByOwner(f) && !(window.TwPricing.state().plans || []).every((p) => !F.effOf(p, f).on) && !shown.has(f.name)).map((f) => f.id);
      return { sorted: ids.every((k, j) => j === 0 || pos.get(ids[j - 1]) < pos.get(k)), n: ids.length, catsOk: JSON.stringify(cats) === JSON.stringify(catOrd), cats,
        dl: !!document.querySelector('#prTable tr[data-f="art.video.dl"]') || names.includes((F.byId('art.video.dl') || {}).name), draw: cell('stock.draw'), live: !!document.querySelector('#prTable tr[data-f="art.live"]') || names.includes((F.byId('art.live') || {}).name),
        n0, hidden0, nNames: names.length, open: list && !list.hidden, gOk: JSON.stringify(groups) === JSON.stringify(gOrd), groups, miss };
    }""")
    ok(f"★ [{T}] 比較表的列順序與分組順序＝#admin/perm 開放功能表（TwFeatures.permOrder）", r["sorted"] and r["catsOk"] and r["n"] > 0, r)
    ok(f"★ [{T}] 比較表跟伺服器範本同步：下載影片（12-02 起僅站主，非方案權益）不出現；畫線工具只有 Pro ✓；站主全關的「看即時數據」不出現",
       r["dl"] is False and r["draw"] == ["—", "—", "✓"] and not r["live"], r)
    ok(f"★ [{T}] 「其他基礎功能（N 項）」預設收起、點開列出 N 個名稱、依權限順序分組", r["hidden0"] is True and r["open"] and r["n0"] == r["nNames"] and r["n0"] > 0 and r["gOk"], r)
    ok(f"[{T}] 權限頁的方案權益一項都沒漏（表內或展開清單）", not r["miss"], r["miss"][:10])
    hid = pg.evaluate("""() => {
      const ids = ['art.cat.news', 'art.cat.intro', 'art.cat.know', 'art.ch.tech', 'art.ch.tech.text'];
      const F = window.TwFeatures, names = ids.map((i) => F.byId(i) && F.byId(i).name);
      const rows = ids.filter((i) => document.querySelector(`#prTable tr[data-f="${i}"]`));
      const base = [...document.querySelectorAll('#prBaseList i')].map((x) => x.textContent).filter((t) => names.includes(t));
      return { rows, base, flagged: ids.filter((i) => F.hiddenByOwner(F.byId(i))) };
    }""")
    ok(f"★ [{T}] 站主在精選文章隱藏的分頁（快訊／產業鏈／知識／科技透明圈）比較表與「其他基礎功能」都不列", not hid["rows"] and not hid["base"] and len(hid["flagged"]) == 5, hid)
    pg.evaluate("() => document.getElementById('prCmp').scrollIntoView({ block: 'start' })")
    pg.wait_for_timeout(300)
    pg.screenshot(path=f"{_LP_SHOT}/ladder_pricing_1440.png")
    c.close()

    # ---------------- 4：#admin/perm 防呆
    st = {"plans": _lp_plans(), "puts": []}
    c = _lp_ctx(b, st, 1440, True)
    pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(f"admin: {e}"))
    pg.goto(base + "#admin/perm", wait_until="domcontentloaded")
    _lp_consent(pg)
    got = wait_until(pg, "() => document.querySelectorAll('#pmCats .pmcat').length > 3", 15000)
    ok(f"[{T}] #admin/perm 開放功能表畫出來", bool(got))
    r = pg.evaluate("""() => { const ord = window.TwFeatures.permOrder();
      const cards = [...document.querySelectorAll('#pmCats .pmcat')].map((c) => c.dataset.cat), rows = [...document.querySelectorAll('#pmCats .pmrow[data-f]')].map((x) => x.dataset.f);
      return { cardsOk: JSON.stringify(cards) === JSON.stringify(ord.map((x) => x.cat.id)), rowsOk: JSON.stringify(rows) === JSON.stringify(ord.flatMap((x) => x.fs.map((f) => f.id))), cards }; }""")
    ok(f"[{T}] #admin/perm 卡片與卡內順序讀 TwFeatures.permOrder", r["cardsOk"] and r["rowsOk"], r)
    wait_until(pg, "() => !!document.querySelector('#pmCats [data-qhid=\"art.cat.news\"]')", 6000)
    hq = pg.evaluate("() => [...document.querySelectorAll('#pmCats [data-qhid]')].map((x) => x.dataset.qhid)")
    ok(f"★ [{T}] #admin/perm 開放功能表同步標「已隱藏」（快訊／產業鏈／知識／科技透明圈）", set(["art.cat.news", "art.cat.intro", "art.cat.know", "art.ch.tech"]) <= set(hq), hq)
    # 切到「註冊會員」→ 把 3D 剖析圖每日次數改成 50（> Plus 10）→ 儲存 → 擋下、標紅、沒有送 plans/put
    pg.evaluate("() => { const b = document.querySelector('#ptTier button[data-tier=\"free\"]'); if (b) b.click(); }")
    wait_until(pg, "() => !!document.querySelector('#pmCats .pmrow[data-f=\"ind.3d\"] [data-limb]')", 6000)
    pg.click('#pmCats .pmrow[data-f="ind.3d"] [data-limb]')
    pg.fill('#pmCats .pmlimpop input.pmlim', "50")
    pg.click('#pmCats .pmlimpop button[data-limok]')
    pg.wait_for_timeout(300)
    n_put = len(st["puts"])
    pg.click("#pmSaveGo")
    pg.wait_for_timeout(500)
    r = pg.evaluate("""() => ({ stat: (document.getElementById('pmStat') || {}).textContent || '', red: !!document.querySelector('#pmCats .pmrow.lad[data-f="ind.3d"]'),
      box: (document.getElementById('pmLad') || {}).hidden === false ? document.getElementById('pmLad').textContent : '' })""")
    ok(f"★ [{T}] 註冊會員 3D 改成每日 50（> Plus 10）按儲存 → 擋下、那一列標紅、沒有寫進伺服器",
       "擋下" in r["stat"] and r["red"] and "3D" in r["box"] and len(st["puts"]) == n_put, dict(r, puts=len(st["puts"]) - n_put))
    pg.screenshot(path=f"{_LP_SHOT}/ladder_admin_block_1440.png")
    # 改回 3 → 儲存 → 通過、送出
    pg.click('#pmCats .pmrow[data-f="ind.3d"] [data-limb]')
    pg.fill('#pmCats .pmlimpop input.pmlim', "3")
    pg.click('#pmCats .pmlimpop button[data-limok]')
    pg.click("#pmSaveGo")
    for _ in range(40):
        if len(st["puts"]) > n_put:
            break
        pg.wait_for_timeout(100)
    # 假範本訪客沒寫單項次數（＝不限）→ 其他列本來就倒掛、照實標紅；這裡只看剛改的 3D 那列不再標紅
    lad_gone = bool(wait_until(pg, "() => !document.querySelector('#pmCats .pmrow.lad[data-f=\"ind.3d\"]') && ![...document.querySelectorAll('#pmCats .pmrow.lad')].some((x) => /3D/.test(x.textContent))", 4000))
    ok(f"[{T}] 改回每日 3（≤ Plus）→ 儲存成功、送出 plans/put", len(st["puts"]) == n_put + 1 and lad_gone,
       [st["puts"][-1:] if st["puts"] else None, pg.evaluate("() => [...document.querySelectorAll('#pmCats .pmrow.lad')].map((x) => x.dataset.f || x.textContent.slice(0, 30))")])
    # 全站每日額度：註冊會員改成 20（Plus 不限 → 沒違反），訪客 15 ≤ 20 → 通過；Plus 改成 10（< 註冊會員 20？註冊會員現在 20）→ 擋
    r = pg.evaluate("""() => { const F = window.TwFeatures; const P = window.TW_PLAN_PRESETS;
      const plans = P.tiers.map((t) => ({ id: t.key, name: t.name, feats: t.feats, lims: t.lims || {}, dq: t.dq }));
      return { presetBad: F.ladderCheck(plans).map((x) => x.msg) }; }""")
    ok(f"★ [{T}] 建議方案（plan_presets.js）本身符合 訪客 ≤ 註冊 ≤ Plus ≤ Pro", not r["presetBad"], r["presetBad"][:5])
    # 套用建議方案：先把假伺服器的 Pro dq 設成 5（套用後 Pro 會被 preset 改成不限 → 通過）；再用壞的 preset 驗擋下
    pg.evaluate("""() => { const P = window.TW_PLAN_PRESETS, t = P.tiers.find((x) => x.key === 'plus'); window.__lpDq = t.dq; t.dq = 1; }""")
    pg.click("#ptPreset")
    wait_until(pg, "() => !!document.getElementById('ppGo')", 4000)
    r = pg.evaluate("() => ({ dis: document.getElementById('ppGo').disabled, lad: (document.getElementById('ppLad') || {}).textContent || '' })")
    ok(f"★ [{T}] 套用建議方案：套用後倒掛（Plus 全站額度 1 < 註冊會員）→ 列出紅字、「確定套用」鎖住", r["dis"] and "全站每日額度" in r["lad"], r)
    pg.screenshot(path=f"{_LP_SHOT}/ladder_preset_block_1440.png")
    pg.evaluate("() => { const P = window.TW_PLAN_PRESETS; P.tiers.find((x) => x.key === 'plus').dq = window.__lpDq; document.querySelectorAll('.subdlg [data-close]').forEach((b) => b.click()); }")
    c.close()
    ok(f"[{T}] 沒有 JS 錯誤", not errs, errs[:3])


register("權限階梯比較表1202", lambda pg, b, base, code: t_ladder_1202(b, base, code))
