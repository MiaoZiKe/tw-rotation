# 驗收段落「策略選股v2版面」（由 _uitest.py exec 載入：ok()、wait_until()、_p12_ctx()、register() 直接可用）
# Andy 2026-12-05：「母分頁名稱改成主頁，並且放四個面向；打開當前頁面又能同時看到 4 個面向的方塊區成 2x2；該面向超出的條件就用拉 Bar 滑動；
#   主頁 Default 條件不可以改；上面分頁改成像自選頁（自選1｜自選2 ⋯ 重新命名／刪除這一頁｜＋）那樣，打開後即可自訂策略；
#   自調策略分四個面向，點擊該面向會再出現對應的指標可以調整」。第 A 批（版面）；回測區塊先放佔位框。
# 真操作：＋新增頁籤、⋯→重新命名、雙擊改名、刪除→復原、上限鎖（訪客 0／註冊 2／Plus 5）、主頁 2×2 四塊可捲、主頁沒有調參、
#   複製到我的策略後新頁籤出現同樣條件、我的策略頁點面向→點指標→加條件→改門檻→家數變→重新整理還在、手機 390 無橫向捲軸。
import os as _tv2_os

# Plus 方案值（照 plan_presets.js）；測試伺服器沒帶範本值時，用 feats 明確給
PLUS = {"explore.my.n": 5, "explore.combo.custom": 12}


def xp_menu(pg):
    """12-06 起頁籤列是單一下拉：要按清單裡的項目（新增、重新命名、刪除、切換）前先把清單打開"""
    if pg.evaluate("() => { const m = document.querySelector('#xpMenu'); return !m || m.hidden; }"):
        pg.click("#xpSel"); pg.wait_for_timeout(200)


def xp_new(pg, tap=False):
    xp_menu(pg)
    (pg.tap if tap else pg.click)("#xpNew")


def xp_open(pg, base, face="tech", new=False):
    """開（或新增）一個「我的策略」頁籤並切到某面向，回傳頁籤 id。新增走真的按「＋」。"""
    pg.goto(base + "#explore", wait_until="domcontentloaded")
    wait_until(pg, "() => window.TwPerm && TwPerm.state().src === 'server' && !!window.TwXTabs && !!window.TwCombo && !!document.querySelector('#xpSel')", 40000)
    pg.wait_for_timeout(400)
    tid = pg.evaluate("() => { const l = TwXTabs.list(); return l.length ? l[0].id : ''; }")
    if new or not tid:
        xp_new(pg)
    else:
        pg.evaluate("(id) => { location.hash = '#explore/my/' + id; }", tid)
    wait_until(pg, "() => /^#explore\\/my\\//.test(location.hash) && !!document.querySelector('#slCombo .cb-chips')", 40000)
    pg.wait_for_timeout(500)
    xp_face(pg, face)
    return pg.evaluate("() => location.hash.split('/')[2]")


def xp_face(pg, face):
    if pg.evaluate("(f) => { const b = document.querySelector('.xp-fb[data-face=\"' + f + '\"]'); return !!b && !b.classList.contains('on'); }", face):
        pg.click(f".xp-fb[data-face=\"{face}\"]")
        pg.wait_for_timeout(300)


def xp_add(pg, val, wait=1500):
    """在我的策略頁加一條條件：'tech:ma_pos' 或只給 id（用目前面向）；真的點指標按鈕。"""
    if ":" in val:
        face, ind = val.split(":", 1)
        xp_face(pg, face)
    else:
        ind = val
    n0 = pg.evaluate("() => document.querySelectorAll('#cbChips .cb-card[data-i]').length")
    pg.click(f".xp-ind[data-ind=\"{ind}\"]")
    pg.wait_for_timeout(300)
    pg.click("#cbDraftAdd")     # 12-06 三欄版面：點指標只是在參數欄設定，按「加入」才多一條條件
    pg.wait_for_timeout(wait)
    if pg.evaluate("() => document.querySelectorAll('#cbChips .cb-card[data-i]').length") > n0:
        pg.click(f"#cbChips .cb-card[data-i=\"{n0}\"] .cb-cbody")    # 回到「新加的條件開著參數」的狀態，舊段落的改門檻照舊可用
        pg.wait_for_timeout(300)


def t_strat_v2_1205(b, base, code):
    T = "策略選股v2版面"
    errs: list = []
    shot = _tv2_os.environ.get("V2_SHOT_DIR", "")

    # ------------------------------------------------------------ 功能鍵
    c = _p12_ctx(b, plan="plus", feats=PLUS)
    pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(base + "#explore", wait_until="domcontentloaded")
    wait_until(pg, "() => window.TwPerm && TwPerm.state().src === 'server' && !!window.TwFeatures && !!window.TW_PLAN_PRESETS", 30000)
    d = pg.evaluate("""() => { const F = TwFeatures, f = F.byId('explore.my.n'), P = TW_PLAN_PRESETS, t = (k) => P.tiers.find(x => x.key === k).feats;
      return { f: !!f, old: !!F.byId('explore.params.n'), pres: ['guest', 'free', 'plus', 'pro'].map(k => t(k)['explore.my.n']), oldp: ['guest', 'free', 'plus', 'pro'].map(k => t(k)['explore.params.n']) }; }""")
    ok(f"{T} 功能鍵 explore.my.n 已登記、四方案 訪客 0／註冊 2／Plus 5／Pro 10；舊 explore.params.n 已併入移除", d["f"] and d["pres"] == [0, 2, 5, 10] and not d["old"] and all(x is None for x in d["oldp"]), d)

    # ------------------------------------------------------------ 主頁：頁籤列、2×2、唯讀
    pg.set_viewport_size({"width": 1280, "height": 900})
    wait_until(pg, "() => document.querySelectorAll('#slGrid .xp-blk .sl-card').length >= 15", 40000)
    pg.wait_for_timeout(1500)
    a = pg.evaluate("""() => { const tabs = ['主頁'].concat([...document.querySelectorAll('#xpMenu .xpi[data-tab]')].map(e => e.firstChild.textContent), ['＋']);
      const bl = [...document.querySelectorAll('.xp-blk')].map(e => { const r = e.getBoundingClientRect(), s = e.querySelector('.xp-bs'); return { c: e.dataset.cat, l: Math.round(r.left), t: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), b: Math.round(r.bottom), r: Math.round(r.right), sh: s.scrollHeight, ch: s.clientHeight, ov: getComputedStyle(s).overflowY }; });
      return { tabs, bl, h2: document.querySelector('#v-explore .sl-head h2').textContent, on: [document.querySelector('#xpSel .xpn').textContent],
               hx: document.documentElement.scrollWidth - document.documentElement.clientWidth, vh: innerHeight }; }""")
    bl = a["bl"]
    ok(f"{T} 頁籤列：主頁（選中）＋「＋」；沒有舊的面向分頁與系統預設／自訂分頁", a["tabs"][0] == "主頁" and a["tabs"][-1] == "＋" and a["on"] == ["主頁"] and not pg.evaluate("() => !!document.querySelector('#slChips, #slSub, .sl-chip, .sl-sb')"), a["tabs"])
    ok(f"{T} 主頁 2×2：四個面向 {[x['c'] for x in bl]}，上排同 top、下排同 top、同寬同高（{[(x['w'], x['h']) for x in bl]}）",
       [x["c"] for x in bl] == ["fund", "tech", "chip", "news"] and bl[0]["t"] == bl[1]["t"] and bl[2]["t"] == bl[3]["t"] and bl[2]["t"] > bl[0]["t"] + 200 and bl[0]["l"] == bl[2]["l"] and bl[1]["l"] == bl[3]["l"] and bl[1]["l"] > bl[0]["l"] + 200
       and len({(x["w"], x["h"]) for x in bl}) == 1, bl)
    ok(f"{T} 1280×900 一屏同時看到 4 塊（下排下緣 {bl[2]['b']} ≤ 視窗 {a['vh']}）、沒有橫向捲軸", bl[2]["b"] <= a["vh"] and bl[3]["b"] <= a["vh"] and a["hx"] <= 0, [bl[2]["b"], a["vh"], a["hx"]])
    ok(f"{T} 每塊內策略卡超出時塊內可捲（overflow-y:auto 且內容高 > 可視高）：{[(x['sh'], x['ch']) for x in bl]}", all(x["ov"] == "auto" and x["sh"] > x["ch"] + 20 for x in bl), bl)
    # 真的捲：捲動塊內 → scrollTop 變、整頁沒跟著動、最後一張卡進入可視
    y0 = pg.evaluate("() => scrollY")
    s1 = pg.evaluate("""() => { const s = document.querySelector('.xp-blk[data-cat="fund"] .xp-bs'); s.scrollTop = 0; const t0 = s.scrollTop; s.scrollTop = s.scrollHeight; return { t0, t1: s.scrollTop, mx: s.scrollHeight - s.clientHeight }; }""")
    pg.wait_for_timeout(300)
    last = pg.evaluate("""() => { const s = document.querySelector('.xp-blk[data-cat="fund"] .xp-bs'), cs = [...s.querySelectorAll('.sl-card')], r = cs[cs.length - 1].getBoundingClientRect(), sr = s.getBoundingClientRect();
      return { n: cs.length, vis: r.bottom <= sr.bottom + 2 && r.top >= sr.top - 2, y: scrollY }; }""")
    ok(f"{T} 基本面塊內捲到底 → scrollTop {s1['t0']}→{s1['t1']}、最後一張卡（共 {last['n']} 張）進入可視、整頁沒跟著捲", s1["t1"] > s1["t0"] and last["vis"] and last["y"] == y0, [s1, last, y0])
    # 唯讀：沒有齒輪、沒有調參輸入、沒有調整參數字樣；每張卡有「複製到我的策略」
    ro = pg.evaluate("""() => { const g = document.querySelector('#slGrid'); const cards = [...g.querySelectorAll('.sl-card')];
      return { gear: g.querySelectorAll('.sl-gear').length, pin: g.querySelectorAll('input,select').length, txt: /調整參數|還原預設|新增條件/.test(g.innerText), cards: cards.length, cp: cards.filter(c => c.querySelector('.xp-copy')).length, cus: g.querySelectorAll('.sl-cus').length }; }""")
    ok(f"{T} 主頁條件唯讀：沒有齒輪、沒有任何輸入／下拉、沒有「調整參數」字樣；{ro['cards']} 張卡都有「複製到我的策略」", ro["gear"] == 0 and ro["pin"] == 0 and not ro["txt"] and ro["cards"] >= 15 and ro["cp"] == ro["cards"] and ro["cus"] == 0, ro)
    # 點一列仍會展開「為什麼入選」（原地浮層），點「i」仍看得到篩選條件
    pg.click('.xp-blk[data-cat="fund"] .sl-rbtn >> nth=0'); pg.wait_for_timeout(400)
    ok(f"{T} 主頁卡片點一列 → 原地浮層列出逐條入選原因", pg.evaluate("() => { const p = document.querySelector('#slPop'); return !!p && /為什麼入選/.test(p.innerText) && !!p.querySelector('a.sl-go[href^=\"#stock/\"]'); }"), None)
    pg.keyboard.press("Escape"); pg.wait_for_timeout(200)
    if shot:
        pg.screenshot(path=_tv2_os.path.join(shot, "v2A_home_light.png"))
    # 舊網址
    pg.goto(base + "#explore/fund"); pg.wait_for_timeout(1500)
    ok(f"{T} 舊網址 #explore/fund → 一樣是主頁（四塊都在）", pg.evaluate("() => document.querySelectorAll('.xp-blk').length === 4"), None)
    pg.goto(base + "#explore/macd"); wait_until(pg, "() => !!document.querySelector('.sl-ftbl')", 20000); pg.wait_for_timeout(500)
    pg.click(".sl-back"); wait_until(pg, "() => location.hash === '#explore' && document.querySelectorAll('.xp-blk').length === 4", 15000)
    ok(f"{T} 完整名單頁 #explore/<策略> 照常開，「‹ 選股策略」回到主頁（#explore）", True, None)

    # ------------------------------------------------------------ ＋新增、改名、刪除、復原
    pg.evaluate("() => { try { localStorage.removeItem('tw.explore.tabs.v1'); } catch (e) {} }")
    pg.goto(base + "#explore"); wait_until(pg, "() => !!document.querySelector('#xpNew')", 20000); pg.wait_for_timeout(600)
    n0 = pg.locator("#xpMenu .xpi[data-tab]").count() + 0
    xp_new(pg); wait_until(pg, "() => /^#explore\\/my\\//.test(location.hash)", 10000); pg.wait_for_timeout(500)
    t1 = pg.evaluate("() => ({ n: document.querySelectorAll('#xpMenu .xpi[data-tab]').length, on: document.querySelector('#xpSel .xpn').textContent.trim(), more: !!document.querySelector('#xpSel'), h: location.hash, faces: document.querySelectorAll('.xp-fb').length, home: !!document.querySelector('.xp-home') })")
    ok(f"{T} 按「＋」→ 頁籤數 {n0}→{t1['n']}、新頁籤「{t1['on']}」選中並出現「⋯」、換到我的策略頁（四面向切換）、網址 {t1['h']}", t1["n"] == n0 + 1 and t1["on"].startswith("我的策略1") and t1["more"] and t1["faces"] == 4 and not t1["home"], t1)
    xp_new(pg); pg.wait_for_timeout(600)
    names = pg.evaluate("() => [...document.querySelectorAll('#xpMenu .xpi[data-tab]')].map(e => e.firstChild.textContent)")
    ok(f"{T} 再按「＋」→ 預設名稱依序「我的策略1、我的策略2」：{names}", names == ["我的策略1", "我的策略2"], names)
    # ⋯ → 重新命名（名稱最多 12 字）
    xp_menu(pg); pg.wait_for_timeout(300)
    mv = pg.evaluate("() => { const m = document.querySelector('#xpMenu'); return { vis: !m.hidden, items: [...m.querySelectorAll('button')].map(x => x.textContent.trim()) }; }")
    ok(f"{T} 開下拉清單 → 含「重新命名這一頁」「刪除這一頁」（我的策略頁才有）：{mv['items']}", mv["vis"] and any("重新命名" in x for x in mv["items"]) and any("刪除" in x for x in mv["items"]), mv)
    pg.click("#xpMenu [data-xren]"); pg.wait_for_timeout(300)
    pg.fill("#xpRename", "短線波段策略甲乙丙丁戊己庚辛"); pg.keyboard.press("Enter"); pg.wait_for_timeout(400)
    nm = pg.evaluate("() => document.querySelector('#xpSel .xpn').textContent")
    stored = pg.evaluate("() => JSON.parse(localStorage.getItem('tw.explore.tabs.v1')).tabs.map(t => t.name)")
    ok(f"{T} 重新命名：輸入 14 字 → 頁籤只留 12 字「{nm}」、存進 localStorage、順序不變 {stored}", nm == "短線波段策略甲乙丙丁戊己" and stored[-1] == nm and len(stored) == 2 and stored[0] == "我的策略1", [nm, stored])
    pg.dblclick("#xpSel"); pg.wait_for_timeout(300)
    ok(f"{T} 雙擊選中的頁籤 → 也能直接改名（出現輸入框）", pg.evaluate("() => !!document.querySelector('#xpRename')"), None)
    pg.fill("#xpRename", "我的第二套"); pg.keyboard.press("Enter"); pg.wait_for_timeout(300)
    ok(f"{T} 雙擊改名後頁籤文字變「我的第二套」", pg.evaluate("() => document.querySelector('#xpSel .xpn').textContent") == "我的第二套", None)
    # 刪除這一頁 → 消失；復原放回原位
    xp_menu(pg); pg.click("#xpMenu [data-xdel]"); pg.wait_for_timeout(600)
    d1 = pg.evaluate("() => ({ names: [...document.querySelectorAll('#xpMenu .xpi[data-tab]')].map(e => e.firstChild.textContent), h: location.hash, undo: (document.querySelector('#xpUndo') || {}).textContent || '' })")
    ok(f"{T} 「⋯」→ 刪除這一頁 → 該頁消失、回主頁、出現「已刪除… 復原」：{d1['names']}／{d1['undo']}", "我的第二套" not in d1["names"] and d1["h"] == "#explore" and "已刪除" in d1["undo"] and "復原" in d1["undo"], d1)
    pg.click("#xpUndoGo"); pg.wait_for_timeout(600)
    d2 = pg.evaluate("() => [...document.querySelectorAll('#xpMenu .xpi[data-tab]')].map(e => e.firstChild.textContent)")
    ok(f"{T} 按「復原」→ 頁籤回到原本位置（順序固定不被打亂）：{d2}", d2 == ["我的策略1", "我的第二套"], d2)
    # 重新整理後順序與名稱都還在
    pg.reload(wait_until="domcontentloaded"); wait_until(pg, "() => !!document.querySelector('#xpSel')", 30000); pg.wait_for_timeout(800)
    d3 = pg.evaluate("() => [...document.querySelectorAll('#xpMenu .xpi[data-tab]')].map(e => e.firstChild.textContent)")
    ok(f"{T} 重新整理後頁籤順序與名稱不變：{d3}", d3[-2:] == ["我的策略1", "我的第二套"], d3)
    # 上限鎖：Plus 5 個
    for _ in range(3):
        xp_new(pg); pg.wait_for_timeout(500)
    lk = pg.evaluate("() => { const b = document.querySelector('#xpNew'); return { dis: b.disabled, n: document.querySelectorAll('#xpMenu .xpi[data-tab]').length, note: (document.querySelector('#xpTNote .xp-lim') || {}).textContent || '', modal: !!document.querySelector('.qcard, .qcov, .modal.on') }; }")
    ok(f"{T} Plus 上限 5：建滿 {lk['n']} 個後「＋」反灰、旁邊一行小字「{lk['note']}」、沒有跳出升級卡", lk["dis"] and lk["n"] == 5 and "5／5" in lk["note"] and not lk["modal"], lk)
    pg.close(); c.close()

    # 註冊會員 2 個
    c = _p12_ctx(b, plan="free")
    pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(base + "#explore", wait_until="domcontentloaded")
    wait_until(pg, "() => window.TwPerm && TwPerm.state().src === 'server' && !!window.TwXTabs && !!document.querySelector('#xpNew')", 40000); pg.wait_for_timeout(600)
    for _ in range(2):
        xp_new(pg); pg.wait_for_timeout(500)
    lk = pg.evaluate("() => { const b = document.querySelector('#xpNew'); return { dis: b.disabled, n: document.querySelectorAll('#xpMenu .xpi[data-tab]').length, note: (document.querySelector('#xpTNote .xp-lim') || {}).textContent || '', title: b.title }; }")
    ok(f"{T} 註冊會員上限 2：建滿後「＋」反灰＋小字「{lk['note']}」", lk["dis"] and lk["n"] == 2 and "2／2" in lk["note"], lk)
    pg.close(); c.close()
    # 訪客 0 個
    c = _p12_ctx(b, plan="guest")
    pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(base + "#explore", wait_until="domcontentloaded")
    wait_until(pg, "() => window.TwPerm && TwPerm.state().src === 'server' && !!document.querySelector('#xpNew') && document.querySelectorAll('.xp-blk .sl-card').length > 5", 40000); pg.wait_for_timeout(800)
    gs = pg.evaluate("""() => { const b = document.querySelector('#xpNew'), cp = [...document.querySelectorAll('.xp-copy')];
      return { dis: b.disabled, note: (document.querySelector('#xpTNote .xp-lim') || {}).textContent || '', cp: cp.length, cpdis: cp.filter(x => x.getAttribute('aria-disabled') === 'true').length, blks: document.querySelectorAll('.xp-blk').length }; }""")
    ok(f"{T} 訪客：看得到主頁四塊；「＋」與每張卡的「複製到我的策略」反灰、小字「{gs['note']}」", gs["dis"] and "註冊" in gs["note"] and gs["blks"] == 4 and gs["cp"] > 5 and gs["cpdis"] == gs["cp"], gs)
    pg.click(".xp-copy >> nth=0", force=True); pg.wait_for_timeout(400)
    ok(f"{T} 訪客按反灰的「複製」→ 沒有建出頁籤、網址不變", pg.evaluate("() => location.hash") == "#explore" and pg.evaluate("() => TwXTabs.list().length") == 0, None)
    pg.close(); c.close()

    # ------------------------------------------------------------ 我的策略頁：四面向切換、指標、條件、回測版位、結果表
    c = _p12_ctx(b, plan="plus", feats=PLUS)
    pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.set_viewport_size({"width": 1440, "height": 900})
    tid = xp_open(pg, base, "tech", new=True)
    f0 = pg.evaluate("""() => ({ faces: [...document.querySelectorAll('.xp-fb')].map(e => e.textContent.trim().replace(/\\s+/g, '')), on: document.querySelector('.xp-fb.on').dataset.face,
      inds: [...document.querySelectorAll('.xp-ind')].map(e => e.dataset.ind), empty: !!document.querySelector('#cbEmpty'), add: !!document.querySelector('#cbAdd') })""")
    ok(f"{T} 我的策略頁：上方四面向 {f0['faces']}，點「技術面」→ 列出技術指標 {f0['inds'][:6]}…（共 {len(f0['inds'])}）；一開始沒有條件顯示空狀態", [x[:3] for x in f0["faces"]] == ["基本面", "技術面", "籌碼面", "消息面"] and f0["on"] == "tech" and {"ma_pos", "kd_cross", "rsi", "rsi_cross", "macd_cross"} <= set(f0["inds"]) and f0["empty"] and not f0["add"], f0)
    xp_face(pg, "fund")
    fi = pg.evaluate("() => [...document.querySelectorAll('.xp-ind')].map(e => e.dataset.ind)")
    xp_face(pg, "tech")
    ok(f"{T} 切到「基本面」→ 指標換成基本面的（{fi[:4]}…），技術面指標不在", "roey" in fi and "ma_pos" not in fi, fi)
    xp_add(pg, "rsi")
    wait_until(pg, "() => { const e = document.querySelector('#cbCnt'); return !!e; }", 30000); pg.wait_for_timeout(600)
    c1 = pg.evaluate("() => ({ chips: document.querySelectorAll('#cbChips .cb-card[data-i]').length, pop: !document.querySelector('#cbPop').hidden, n: +document.querySelector('#cbCnt').dataset.n, fb: document.querySelector('.xp-fb[data-face=\"tech\"]').textContent.replace(/\\s+/g, ''), tab: document.querySelector('#xpSel em').textContent.replace(/ 條/, '') })")
    ok(f"{T} 點指標「RSI」→ 多一張字卡並打開編輯小視窗、結果 {c1['n']} 家、面向鈕顯示「{c1['fb']}」、頁籤條件數 {c1['tab']}", c1["chips"] == 1 and c1["pop"] and c1["n"] > 0 and "已選1條" in c1["fb"] and c1["tab"] == "1", c1)
    # 改門檻 → 家數即時變
    pg.fill("#cbPop input.cb-v", "35"); pg.wait_for_timeout(1500)
    c2 = pg.evaluate("() => +document.querySelector('#cbCnt').dataset.n")
    pg.fill("#cbPop input.cb-v", "75"); pg.wait_for_timeout(1500)
    c3 = pg.evaluate("() => +document.querySelector('#cbCnt').dataset.n")
    ok(f"{T} 改 RSI 門檻 35 → 75 → 符合家數真的變（{c2} → {c3}）", c2 != c3, [c2, c3])
    pg.click("#cbDone"); pg.wait_for_timeout(300)
    xp_add(pg, "fund:roey"); pg.click("#cbDone"); pg.wait_for_timeout(1500)
    c4 = pg.evaluate("() => ({ chips: document.querySelectorAll('#cbChips .cb-card[data-i]').length, tags: [...document.querySelectorAll('#cbChips .cb-fc')].map(e => e.textContent), fb: [...document.querySelectorAll('.xp-fb')].map(e => e.textContent.replace(/\\s+/g, '')) })")
    ok(f"{T} 跨面向：再加基本面「ROE」→ 字卡標面向 {c4['tags']}、兩個面向鈕各顯示已選 1 條", c4["chips"] == 2 and c4["tags"] == ["技術", "基本"] and sum("已選1條" in x for x in c4["fb"]) == 2, c4)
    # 版面順序：面向 → 指標 → 條件字卡 → 回測版位 → 結果表
    ly = pg.evaluate("""() => { const t = (s) => { const e = document.querySelector(s); return e ? Math.round(e.getBoundingClientRect().top) : -1; };
      return { faces: t('#xpFaces'), inds: t('#xpInds'), chips: t('#cbChips'), bt: t('#xpBt'), set: t('#xbSet'), res: t('#cbRes') }; }""")
    ok(f"{T} 版位順序（12-06 圖5 版面）：面向 {ly['faces']}＝指標 {ly['inds']} 同一排 < 回測區 {ly['bt']}（設定列 {ly['set']}）< 條件字卡 {ly['chips']} < 篩選結果 {ly['res']}（第 D 批起回測區是真的設定列，不再是佔位框）",
       0 < ly["faces"] and abs(ly["faces"] - ly["inds"]) <= 40 and ly["inds"] < ly["bt"] <= ly["set"] < ly["chips"] < ly["res"], ly)
    if shot:
        pg.screenshot(path=_tv2_os.path.join(shot, "v2A_my_light.png"))
    # 重新整理後還在、同一個頁籤
    pg.reload(wait_until="domcontentloaded"); wait_until(pg, "() => !!document.querySelector('#cbCnt')", 40000); pg.wait_for_timeout(1000)
    r1 = pg.evaluate("() => ({ chips: document.querySelectorAll('#cbChips .cb-card[data-i]').length, h: location.hash.split('/')[2], on: document.querySelector('#xpSel .xpn').textContent })")
    ok(f"{T} 重新整理後條件字卡（2 張）與頁籤都還在", r1["chips"] == 2 and r1["h"] == tid, r1)
    # 條件上限：Plus 12 條，每頁各自計算；Plus 到不了就用註冊 4 條驗上限鎖
    pg.close(); c.close()
    c = _p12_ctx(b, plan="free")
    pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    xp_open(pg, base, "tech", new=True)
    for v in ("tech:ma_pos", "tech:rsi", "fund:roey", "chip:fi"):
        xp_add(pg, v, 1000); pg.keyboard.press("Escape"); pg.wait_for_timeout(200)
    lm = pg.evaluate("() => ({ n: document.querySelectorAll('#cbChips .cb-card[data-i]').length, dis: [...document.querySelectorAll('.xp-ind')].every(e => e.disabled), cap: document.querySelector('#cbCap').textContent, modal: !!document.querySelector('.qcard, .qcov, .modal.on') })")
    ok(f"{T} 註冊會員條件 4 條（這一頁四個面向合計）：加滿後所有指標按鈕反灰＋小字「{lm['cap']}」、沒跳卡", lm["n"] == 4 and lm["dis"] and "4／上限 4" in lm["cap"] and not lm["modal"], lm)
    xp_open(pg, base, "tech", new=True)
    l2 = pg.evaluate("() => ({ n: document.querySelectorAll('#cbChips .cb-card[data-i]').length, dis: [...document.querySelectorAll('.xp-ind')].some(e => e.disabled) })")
    ok(f"{T} 第二個頁籤條件各自計算：新頁籤 0 條、指標按鈕可按", l2["n"] == 0 and not l2["dis"], l2)
    pg.close(); c.close()

    # ------------------------------------------------------------ 複製到我的策略
    c = _p12_ctx(b, plan="plus", feats=PLUS)
    pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(base + "#explore", wait_until="domcontentloaded")
    wait_until(pg, "() => window.TwPerm && TwPerm.state().src === 'server' && document.querySelectorAll('.xp-blk .sl-card').length > 15", 40000); pg.wait_for_timeout(1000)
    sid, nm0, hn, dn = pg.evaluate("""() => { const c = document.querySelector('.sl-card[data-sid="quality"]'); return [c.dataset.sid, c.querySelector('.sl-zh').textContent, +c.querySelector('.sl-n').textContent, TwStrat.DEF.quality.length]; }""")
    pg.click('.sl-card[data-sid="quality"] .xp-copy'); wait_until(pg, "() => /^#explore\\/my\\//.test(location.hash) && !!document.querySelector('#cbCnt')", 40000); pg.wait_for_timeout(1500)
    cp = pg.evaluate("() => ({ name: document.querySelector('#xpSel .xpn').textContent, chips: document.querySelectorAll('#cbChips .cb-card[data-i]').length, n: +document.querySelector('#cbCnt').dataset.n, tabs: document.querySelectorAll('#xpMenu .xpi[data-tab]').length, hasHome: !!document.querySelector('.xp-home') })")
    ok(f"{T} 主頁「{nm0}」按「複製到我的策略」→ 新增頁籤「{cp['name']}」並開啟、帶入 {cp['chips']} 條條件（原卡 {dn} 條）、符合 {cp['n']} 家 ＝ 主頁卡片 {hn} 家",
       cp["name"] == nm0[:12] and cp["chips"] == dn and cp["n"] == hn and cp["tabs"] == 1 and not cp["hasHome"], [cp, hn, dn])
    # 在複製出來的頁籤改條件 → 不影響主頁預設卡
    pg.click("#cbChips .cb-card[data-i=\"0\"] .cb-cbody"); pg.wait_for_timeout(400)
    pg.fill("#cbPop input.cb-v", "99"); pg.wait_for_timeout(1500)
    xp_menu(pg); pg.click("#xpMenu .xpi[data-home]"); wait_until(pg, "() => document.querySelectorAll('.xp-blk .sl-card').length > 15", 20000); pg.wait_for_timeout(800)
    hn2 = pg.evaluate("() => +document.querySelector('.sl-card[data-sid=\"quality\"] .sl-n').textContent")
    ok(f"{T} 在我的策略頁改條件 → 主頁預設卡的家數不變（{hn} → {hn2}）", hn2 == hn, [hn, hn2])
    # 順序固定：頁籤順序
    pg.click('.sl-card[data-sid="macd"] .xp-copy'); wait_until(pg, "() => /^#explore\\/my\\//.test(location.hash) && !!document.querySelector('#cbCnt')", 40000); pg.wait_for_timeout(1000)
    od = pg.evaluate("() => [...document.querySelectorAll('#xpMenu .xpi[data-tab]')].map(e => e.firstChild.textContent)")
    ok(f"{T} 再複製一張技術面卡 → 新頁籤接在最後、前一頁不動：{od}", len(od) == 2 and od[0] == nm0[:12], od)
    if shot:
        pg.screenshot(path=_tv2_os.path.join(shot, "v2A_my_copy.png"))
    # 舊網址 #explore/<面向>/custom → 轉去第一個我的策略
    pg.goto(base + "#explore/tech/custom"); wait_until(pg, "() => /^#explore\\/my\\//.test(location.hash)", 20000)
    ok(f"{T} 舊網址 #explore/tech/custom → 轉到第一個我的策略頁籤", pg.evaluate("() => document.querySelector('#xpSel .xpn').textContent") == nm0[:12], None)
    # 側欄只有一個「策略選股」、位置不動
    nav = pg.evaluate("""() => { const tabs = [...document.querySelectorAll('#tabs > .tab, #tabs > .l4subtab')]; const keys = tabs.map(e => e.dataset.view || e.dataset.l4sub); const i = keys.indexOf('explore');
      return { n: tabs.filter(e => e.dataset.view === 'explore').length, xp: tabs.filter(e => (e.dataset.l4sub || '').startsWith('xp-')).length, next: keys[i + 1], prev: keys[i - 1] }; }""")
    ok(f"{T} 側欄只有一個「策略選股」、位置不動（前 {nav['prev']}、後 {nav['next']}）", nav["n"] == 1 and nav["xp"] == 0 and nav["next"] == "season" and str(nav["prev"]).startswith("mkt-"), nav)
    pg.close(); c.close()

    # ------------------------------------------------------------ 深色主頁截圖＋手機 390
    if shot:
        c = _p12_ctx(b, plan="plus", theme="dark", feats=PLUS)
        pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.set_viewport_size({"width": 1440, "height": 900})
        pg.goto(base + "#explore", wait_until="domcontentloaded")
        wait_until(pg, "() => document.querySelectorAll('.xp-blk .sl-card').length > 15", 40000); pg.wait_for_timeout(1500)
        pg.screenshot(path=_tv2_os.path.join(shot, "v2A_home_dark.png"))
        pg.close(); c.close()
    c = _p12_ctx(b, plan="plus", width=390, touch=True, feats=PLUS)
    pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.set_viewport_size({"width": 390, "height": 844})
    pg.goto(base + "#explore", wait_until="domcontentloaded")
    wait_until(pg, "() => window.TwPerm && TwPerm.state().src === 'server' && document.querySelectorAll('.xp-blk .sl-card').length > 15", 40000); pg.wait_for_timeout(1200)
    m = pg.evaluate("""() => { const bl = [...document.querySelectorAll('.xp-blk')].map(e => e.getBoundingClientRect());
      const small = [...document.querySelectorAll('#v-explore .xp-blk *')].filter(e => e.children.length === 0 && (e.textContent || '').trim() && getComputedStyle(e).display !== 'none' && parseFloat(getComputedStyle(e).fontSize) < 11 && !e.closest('svg') && !e.closest('.spkw')).length;
      return { hx: document.documentElement.scrollWidth - document.documentElement.clientWidth, cols: new Set(bl.map(r => Math.round(r.left))).size, w: Math.round(bl[0].width), sh: document.documentElement.scrollHeight, small,
               tabsOk: !!document.querySelector('#xpTabs') && document.querySelector('#xpTabs').getBoundingClientRect().right <= innerWidth + 1 }; }""")
    ok(f"{T} 手機 390：四塊單欄堆疊（欄數 {m['cols']}、寬 {m['w']}）、無橫向捲軸、整頁高 {m['sh']} ≤ 3 屏（2532）、文字不小於 11px（{m['small']} 處過小）", m["hx"] <= 0 and m["cols"] == 1 and m["sh"] <= 2532 and m["small"] == 0 and m["tabsOk"], m)
    xp_new(pg, tap=True); wait_until(pg, "() => /^#explore\\/my\\//.test(location.hash) && !!document.querySelector('#cbChips')", 30000); pg.wait_for_timeout(800)
    mm = pg.evaluate("() => ({ hx: document.documentElement.scrollWidth - document.documentElement.clientWidth, faces: document.querySelectorAll('.xp-fb').length })")
    ok(f"{T} 手機 390：我的策略頁無橫向捲軸、四面向鈕在", mm["hx"] <= 0 and mm["faces"] == 4, mm)
    if shot:
        pg.screenshot(path=_tv2_os.path.join(shot, "v2A_my_mobile.png"))
    pg.close(); c.close()
    ok(f"{T}：全程沒有網頁錯誤", not errs, errs[:5])


register("策略選股v2版面", lambda pg, b, base, code: t_strat_v2_1205(b, base, code))
