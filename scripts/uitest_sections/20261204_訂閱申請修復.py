# 驗收段落「訂閱申請修復1204」（site/support.js 訂閱申請區、workers/account-api/neworders.js rqAuto／feedback/test）
# 由 _uitest.py 用 exec 載入：ok()、wait_until()、_free_port()、ROOT 直接可用，不要 import _uitest。
# flake8: noqa
# Andy 12-04「這邊請修復」：① 按鈕欄不溢出卡片（1440／1280）② 後加的管理者（非站主）送的申請不自動算測試，「標為測試」按鈕一律看得到
#   ③ 測試列狀態顯示「測試」、不算未處理，表頭「未處理 N」與畫面一致。
import os as _sf_os
import json as _sf_json
import subprocess as _sf_sp
import time as _sf_time

_SF_SHOT = _sf_os.environ.get("TW_SHOT_DIR", "/tmp/claude-0/s/390399115409/scratchpad/shots")


def t_subreq_1204(b, base, code):
    T = "訂閱申請修復1204"
    errs = []
    _sf_os.makedirs(_SF_SHOT, exist_ok=True)
    origin = re.match(r"^(https?://[^/]+)", base).group(1)
    port = _free_port()
    dev = _sf_sp.Popen(["node", "--no-warnings", str(ROOT / "workers" / "account-api" / "devserver.mjs"), "--port", str(port), "--origin", origin],
                       stdout=_sf_sp.DEVNULL, stderr=_sf_sp.DEVNULL)
    api = f"http://127.0.0.1:{port}"
    ctxs = []
    try:
        import urllib.request
        up = False
        for _ in range(40):
            try:
                up = _sf_json.loads(urllib.request.urlopen(api + "/health", timeout=3).read()).get("configured") is True
                if up:
                    break
            except Exception:
                _sf_time.sleep(0.15)
        if not ok(f"{T}：本機 account-api 起得來", up):
            return

        def new_ctx(width=1440):
            c = b.new_context(viewport={"width": width, "height": 900})
            c.add_init_script("window.TW_ACCOUNT_OVERRIDE = " + _sf_json.dumps({"api": api}) + ";try{localStorage.setItem('tw.tour','done');localStorage.setItem('tw.live.on','0')}catch(e){}")
            c.route("**/fonts.googleapis.com/**", lambda r: r.abort())
            ctxs.append(c)
            return c

        def agree(pg):
            try:
                ag = pg.get_by_role("button", name="同意並繼續"); ag.first.wait_for(timeout=2500); ag.first.click(timeout=1500)
            except Exception:
                pass

        def login(pg, who):
            pg.click("#acctBtn")
            with pg.expect_popup() as pi:
                pg.click("#acctGo")
            pop = pi.value
            pop.wait_for_selector("#as-" + who, timeout=8000)
            pop.click("#as-" + who)
            return wait_until(pg, "() => !!(window.TwAccount && TwAccount.user())", 12000)

        call = lambda pg, p, bd: pg.evaluate("([p, b]) => TwAccount.call(p, b)", [p, bd])

        ca = new_ctx(); ad = ca.new_page(); ad.on("pageerror", lambda e: errs.append("andy:" + str(e)))
        ad.goto(base + "#overview", wait_until="domcontentloaded"); agree(ad)
        wait_until(ad, "() => !!document.getElementById('acctBtn')", 8000)
        ok(f"{T}：站主 andy 登入", login(ad, "andy"))
        call(ad, "/v1/admin/plans/put", {"id": "plus", "name": "Plus", "feats": {}, "price": 299, "period": "month", "price_year": 2990})
        cb = new_ctx(); pb = cb.new_page(); pb.on("pageerror", lambda e: errs.append("bob:" + str(e)))
        pb.goto(base + "#overview", wait_until="domcontentloaded"); agree(pb)
        wait_until(pb, "() => !!document.getElementById('acctBtn')", 8000)
        ok(f"{T}：會員 bob 登入", login(pb, "bob"))
        add = call(ad, "/v1/admin/admins/add", {"email": "bob@example.com"})
        ok(f"{T}：andy 把 bob 加成管理者（非站主）", add.get("_s") == 200, add)
        long_note = "[預約早鳥] 付費開放時享終身折扣，非訂閱申請、不扣款，這是一段很長很長的備註用來把表格撐寬看按鈕欄會不會被擠出卡片外框"
        rs = [call(ad, "/v1/subscribe/request", {"plan": "plus", "period": "month", "note": "[預約早鳥] andy 自己測"}),
              call(pb, "/v1/subscribe/request", {"plan": "plus", "period": "month", "note": "要發票"}),
              call(pb, "/v1/subscribe/request", {"plan": "plus", "period": "year", "note": long_note})]
        ok(f"{T}：andy 送預約、bob（管理者）送退款＋長備註預約", all(r.get("_s") == 200 for r in rs), rs)

        ad.evaluate("() => { location.hash = '#admin/feedback'; }")
        wait_until(ad, "() => document.querySelectorAll('#rqTable tbody tr[data-id]').length >= 3 ? 1 : 0", 12000)
        st = ad.evaluate("""() => { const card = document.getElementById('rqTable').closest('.card'), rows = [...document.querySelectorAll('#rqTable tbody tr[data-id]')];
          return { h3: card.querySelector('h3').innerText, rows: rows.map(r => ({ t: r.innerText, test: r.dataset.test === '1', type: r.dataset.type,
            st: r.children[8].innerText.trim(), btn: [...r.querySelectorAll('button')].map(b => b.textContent.trim()) })) }; }""")
        bob_ref = [r for r in st["rows"] if r["type"] == "subscribe" and "要發票" in r["t"]]
        ok(f"★ [{T}] 非站主管理者（bob）的訂閱申請不被標測試、有「標為測試」按鈕", len(bob_ref) == 1 and not bob_ref[0]["test"] and "測試" not in bob_ref[0]["st"] and "標為測試" in bob_ref[0]["btn"], bob_ref)
        mine = [r for r in st["rows"] if r["test"]]
        ok(f"★ [{T}] 站主自己的申請自動算測試、狀態欄顯示「測試」不是「待處理」、仍有「取消測試」按鈕", len(mine) == 1 and mine[0]["st"] == "測試" and "取消測試" in mine[0]["btn"], mine)
        pend = sum(1 for r in st["rows"] if r["st"] == "待處理")
        ok(f"★ [{T}] 表頭「未處理 N」與畫面待處理列數一致（{pend}）", f"未處理 {pend}）" in st["h3"] and pend == 2, (st["h3"], pend))

        def no_overflow(w):
            ad.set_viewport_size({"width": w, "height": 900})
            ad.wait_for_timeout(300)
            return ad.evaluate("""() => { const card = document.getElementById('rqTable').closest('.card'), cr = card.getBoundingClientRect();
              const bad = [...card.querySelectorAll('#rqTable td.rqact button')].filter(b => { const r = b.getBoundingClientRect(); return r.right > cr.right - 1 || r.left < cr.left; }).map(b => b.textContent);
              const ths = [...document.querySelectorAll('#rqTable thead th')].map(t => Math.round(t.getBoundingClientRect().width));
              return { bad, scroll: card.scrollWidth > card.clientWidth + 1, n: card.querySelectorAll('#rqTable td.rqact button').length, cw: Math.round(cr.width), tw: Math.round(document.getElementById('rqTable').getBoundingClientRect().width), ths }; }""")
        for w in (1440, 1280):
            o = no_overflow(w)
            ok(f"★ [{T}] {w} 寬：按鈕欄全在卡片內、卡片不出橫向捲軸", o["n"] >= 6 and not o["bad"] and not o["scroll"], o)
            ad.locator("#rqTable").locator("xpath=ancestor::div[contains(@class,'card')][1]").screenshot(path=f"{_SF_SHOT}/subreq_1204_{w}.png")

        # 取消站主自己的測試 → 未處理 +1、狀態回「待處理」；再標回測試
        ad.click("#rqTable tr[data-test] button.rqtestb")
        n3 = wait_until(ad, "() => /未處理 3）/.test(document.getElementById('rqTable').closest('.card').querySelector('h3').innerText) && !document.querySelector('#rqTable tr[data-test]') ? 1 : 0", 8000)
        ok(f"[{T}] 站主申請按「取消測試」→ 計入未處理（2→3）", bool(n3))
        ad.click("#rqTable tr[data-kind2=subscribe] button.rqtestb")
        n4 = wait_until(ad, "() => { const r = document.querySelector('#rqTable tr[data-kind2=subscribe]'); return /未處理 2）/.test(document.getElementById('rqTable').closest('.card').querySelector('h3').innerText) && r && r.dataset.test === '1' && r.children[8].innerText.trim() === '測試' ? 1 : 0; }", 8000)
        ok(f"★ [{T}] bob 訂閱申請按「標為測試」→ 狀態「測試」、未處理 3→2", bool(n4))
        ok(f"[{T}] 沒有 JS 錯誤", not errs, errs[:3])
    finally:
        for c in ctxs:
            try:
                c.close()
            except Exception:
                pass
        dev.terminate()


register("訂閱申請修復1204", lambda pg, b, base, code: t_subreq_1204(b, base, code))
