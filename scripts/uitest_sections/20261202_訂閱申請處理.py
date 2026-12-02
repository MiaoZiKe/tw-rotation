# 驗收段落「訂閱申請處理1202」（site/support.js 訂閱申請區、workers/account-api/neworders.js reserve/notify、feedback/test）
# 由 _uitest.py 用 exec 載入：ok()、wait_until()、_free_port()、ROOT 直接可用，不要 import _uitest。
# flake8: noqa
# Andy 12-02 20:56「處理」：預約改「標為已通知」、一鍵寄開放通知（confirm 寫明寄給誰、寄完自動已通知、重按不重寄）、表頭說明改現況、
#   冷啟動期預約備註加註「（已開放訂閱）」、標為測試（管理者帳號自動算測試）→ 不算未處理。devserver 沒有 Resend，不會真的寄信。
import os as _sr_os
import json as _sr_json
import subprocess as _sr_sp
import time as _sr_time

_SR_SHOT = _sr_os.environ.get("TW_SHOT_DIR", "/tmp/claude-0/-home-user/65d29faa-71e6-5c5d-b913-abe10b18ced3/scratchpad/shots")


def t_subreq_1202(b, base, code):
    T = "訂閱申請處理1202"
    errs = []
    _sr_os.makedirs(_SR_SHOT, exist_ok=True)
    origin = re.match(r"^(https?://[^/]+)", base).group(1)
    port = _free_port()
    dev = _sr_sp.Popen(["node", "--no-warnings", str(ROOT / "workers" / "account-api" / "devserver.mjs"), "--port", str(port), "--origin", origin],
                       stdout=_sr_sp.DEVNULL, stderr=_sr_sp.DEVNULL)
    api = f"http://127.0.0.1:{port}"
    ctxs = []
    try:
        import urllib.request
        up = False
        for _ in range(40):
            try:
                up = _sr_json.loads(urllib.request.urlopen(api + "/health", timeout=3).read()).get("configured") is True
                if up:
                    break
            except Exception:
                _sr_time.sleep(0.15)
        if not ok(f"{T}：本機 account-api 起得來", up):
            return

        def new_ctx(width=1440):
            c = b.new_context(viewport={"width": width, "height": 900})
            c.add_init_script("window.TW_ACCOUNT_OVERRIDE = " + _sr_json.dumps({"api": api}) + ";try{localStorage.setItem('tw.tour','done');localStorage.setItem('tw.live.on','0')}catch(e){}")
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
        ra = call(ad, "/v1/subscribe/request", {"plan": "plus", "period": "month", "note": "[預約早鳥] andy 自己測"})
        cb = new_ctx(); pb = cb.new_page(); pb.on("pageerror", lambda e: errs.append("bob:" + str(e)))
        pb.goto(base + "#overview", wait_until="domcontentloaded"); agree(pb)
        wait_until(pb, "() => !!document.getElementById('acctBtn')", 8000)
        ok(f"{T}：會員 bob 登入", login(pb, "bob"))
        rs = [call(pb, "/v1/subscribe/request", {"plan": "plus", "period": "year", "note": "要發票"}),
              call(pb, "/v1/subscribe/request", {"plan": "plus", "period": "month", "note": "[預約早鳥] 付費開放時享終身折扣，非訂閱申請、不扣款"}),
              call(pb, "/v1/subscribe/request", {"plan": "plus", "period": "month", "note": "[預約開放通知] 冷啟動期預約，非訂閱申請、不扣款"})]
        ok(f"{T}：bob 送出訂閱申請＋預約早鳥＋預約開放通知、andy 送一筆預約（測試）", ra.get("_s") == 200 and all(r.get("_s") == 200 for r in rs), (ra, rs))

        ad.evaluate("() => { location.hash = '#admin/feedback'; }")
        got = wait_until(ad, "() => document.querySelectorAll('#rqTable tbody tr[data-id]').length >= 4 ? 1 : 0", 12000)
        st = ad.evaluate("""() => { const card = document.getElementById('rqTable').closest('.card'), rows = [...document.querySelectorAll('#rqTable tbody tr[data-id]')];
          const by = (f) => rows.filter(f).map(r => ({ t: r.innerText, btn: [...r.querySelectorAll('button')].map(b => b.textContent.trim()), pick: !!r.querySelector('input.rqpick'), test: r.dataset.test === '1' }));
          return { h3: card.querySelector('h3').innerText, how: (document.getElementById('rqHowto') || {}).innerText || '', all: (document.getElementById('rqMailAll') || {}).parentElement?.innerText || '',
            sub: by(r => r.dataset.kind2 === 'subscribe'), rsv: by(r => r.dataset.kind2 === 'reserve') }; }""")
        ok(f"★ [{T}] 表頭說明改成現況（綠界正式上線、自動開通、付款與訂單核款），不再寫「金流尚未串接」", bool(got) and "綠界金流已正式上線" in st["how"] and "付款與訂單" in st["how"] and "金流尚未串接" not in st["how"], st["how"])
        ok(f"★ [{T}] 未處理只算 bob 的 3 組（andy 管理者帳號自動算測試）", "未處理 3" in st["h3"], st["h3"])
        rsv_bob = [r for r in st["rsv"] if not r["test"]]
        ok(f"★ [{T}] 預約列按鈕是「標為已通知」＋「寄開放通知」，不是「標為已開通」", len(rsv_bob) == 2 and all("標為已通知" in r["btn"] and "寄開放通知" in r["btn"] and "標為已開通" not in r["btn"] for r in rsv_bob), st["rsv"])
        ok(f"[{T}] 訂閱列維持「標為已開通」", len(st["sub"]) == 1 and "標為已開通" in st["sub"][0]["btn"], st["sub"])
        ok(f"[{T}] 冷啟動期預約備註加註「（已開放訂閱）」", any("冷啟動期預約" in r["t"] and "（已開放訂閱）" in r["t"] for r in rsv_bob), [r["t"] for r in rsv_bob])
        tst = [r for r in st["rsv"] if r["test"]]
        ok(f"[{T}] andy 自己的預約標「測試（管理者帳號）」、不能勾選寄信", len(tst) == 1 and "測試（管理者帳號）" in tst[0]["t"] and not tst[0]["pick"], tst)
        ok(f"[{T}] 全選列寫「未通知的預約（1 位）」（同一人兩種預約算 1 位）", "（1 位）" in st["all"], st["all"])
        ad.locator("#rqTable").locator("xpath=ancestor::div[contains(@class,'card')][1]").screenshot(path=f"{_SR_SHOT}/subreq_1202_before.png")

        # 標為測試（bob 的真訂閱申請）→ 未處理 3 → 2
        ad.click("#rqTable tr[data-kind2=subscribe] button.rqtestb")
        n2 = wait_until(ad, "() => /未處理 2/.test(document.getElementById('rqTable').closest('.card').querySelector('h3').innerText) && document.querySelector('#rqTable tr[data-kind2=subscribe][data-test]') ? 1 : 0", 8000)
        ok(f"★ [{T}] 按「標為測試」→ 那筆標測試、未處理 3→2、按鈕變「取消測試」", bool(n2) and "取消測試" in ad.evaluate("() => document.querySelector('#rqTable tr[data-kind2=subscribe] button.rqtestb').textContent"))
        u = call(ad, "/v1/admin/neworders/unread", {})
        ok(f"[{T}] 新單未讀不含測試（bob 只剩 2 筆預約）", u.get("subreq") == 2, u)

        # 全選 → 寄開放通知（confirm 寫明 1 位＋email）→ 已通知
        ad.check("#rqMailAll")
        bt = ad.evaluate("() => { const b = document.getElementById('rqMailSend'); return { d: b.disabled, t: b.textContent }; }")
        ok(f"[{T}] 勾全選 → 寄送鈕可按、寫「（1 位）」", not bt["d"] and "（1 位）" in bt["t"], bt)
        msgs = []
        def _dlg(d):
            msgs.append(d.message); d.accept()
        ad.on("dialog", _dlg)
        ad.click("#rqMailSend")
        done = wait_until(ad, "() => { const rs = [...document.querySelectorAll('#rqTable tr[data-kind2=reserve]:not([data-test])')]; return rs.length === 2 && rs.every(r => /已通知/.test(r.innerText) && !r.querySelector('button.rqmail1')) ? 1 : 0; }", 10000)
        ok(f"★ [{T}] 按前跳確認框「將寄…給 1 位：bob@example.com」", len(msgs) == 1 and "1 位" in msgs[0] and "bob@example.com" in msgs[0] and "andy@example.com" not in msgs[0], msgs)
        ok(f"★ [{T}] 寄完 bob 兩組預約自動變「已通知」、寄送鈕消失", bool(done))
        ids = ad.evaluate("() => [...document.querySelectorAll('#rqTable tr[data-kind2=reserve]:not([data-test])')].map(r => r.dataset.id)")
        r2 = call(ad, "/v1/admin/reserve/notify", {"ids": ids})
        ok(f"★ [{T}] 再寄一次 → 不重寄（sent 空、skipped 1）", r2.get("_s") == 200 and r2.get("sent") == [] and len(r2.get("skipped") or []) == 1, r2)
        bell = call(pb, "/v1/notices", {})
        titles = [n.get("title", "") for n in (bell.get("notices") or bell.get("list") or [])]
        ok(f"[{T}] bob 鈴鐺收到一則「已開放訂閱：早鳥 8 折已自動套用」", sum(1 for x in titles if x.startswith("已開放訂閱")) == 1 and any("早鳥 8 折已自動套用" in x for x in titles), titles[:5])
        ad.locator("#rqTable").locator("xpath=ancestor::div[contains(@class,'card')][1]").screenshot(path=f"{_SR_SHOT}/subreq_1202_after.png")
        ok(f"[{T}] 沒有 JS 錯誤", not errs, errs[:3])
    finally:
        for c in ctxs:
            try:
                c.close()
            except Exception:
                pass
        dev.terminate()


register("訂閱申請處理1202", lambda pg, b, base, code: t_subreq_1202(b, base, code))
