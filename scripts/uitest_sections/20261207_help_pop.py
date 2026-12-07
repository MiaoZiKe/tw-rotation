# 驗收段落「全站問號說明框」—— 2026-12-07 Andy（策略選股圖四）：「回側資訊點擊 ? 出現這樣錯誤 看不到，我順便檢查其他地方是否也發生這類錯誤請修正」。
# 逐頁找出所有「?」／ⓘ／說明泡泡的觸發點，真的點開（滑鼠 hover 也試），驗泡泡：
#   ① 整個框在視窗內（左右不超出；上下至少不被視窗切到）② 四角＋中心點用 elementFromPoint 抽樣，點到的必須是泡泡自己（沒被祖先 overflow 裁掉、也沒被別的東西蓋住）
# 桌機 1440 與手機 390 各跑。這支由 _uitest.py 用 exec 載入它自己的全域命名空間：ok()、wait_until()、SITE、fails… 直接可用。
# flake8: noqa

_HELP_ROUTES = ["overview", "flow", "industry", "industry/chain", "stock/2330", "themes", "season", "explore", "heatmap", "market",
                "etf", "earnings", "watch", "tasks", "articles", "portfolio", "delivery"]

# 觸發點的選擇器：全站各種「?」寫法（howbtn／qtip／srcinfo／sl-i／data-how），再加上「內文只有 ? ⓘ 的小按鈕」
_HELP_FIND = r"""() => {
  const vis = (e) => { const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden') return false;
    const r = e.getBoundingClientRect(); return r.width > 4 && r.height > 4 && !e.closest('[hidden]'); };
  const sel = '.adjtag,.howbtn,.qtip,.srcinfo,.sl-i,[data-how],[aria-label*="怎麼看"],[aria-label*="說明"],[class*="help"],[class*="qmark"],[class*="tipbtn"],button,span,i,b,a';
  const out = [], seen = new Set();
  document.querySelectorAll(sel).forEach((e) => {
    const t = (e.textContent || '').trim();
    const mark = /^(\?|？|ⓘ|ℹ|i|!)$/.test(t) && e.children.length === 0;
    const cls = /(^|\s)(howbtn|qtip|sl-i|adjtag)(\s|$)/.test(e.className || '') || e.hasAttribute('data-how');
    if (!(mark || cls) || !vis(e) || seen.has(e)) return;
    if (e.closest('#twTour,#twTourBtn,.sl-pop,#howPop')) return;
    seen.add(e); out.push(e);
  });
  out.forEach((e, i) => e.setAttribute('data-hp-i', String(i)));
  return out.map((e, i) => ({ i, tag: e.tagName.toLowerCase(), cls: String(e.className || '').slice(0, 40), txt: (e.textContent || '').trim(),
    ttl: e.getAttribute('data-ttl') || e.getAttribute('aria-label') || e.getAttribute('title') || '', hasTitle: !!e.getAttribute('title') }));
}"""

# 點之前記下全部可見元素；點之後找「新出現的可見元素」中最大的那個當泡泡，檢查位置
_HELP_SNAP = r"""() => { const s = new Set(); document.querySelectorAll('body *').forEach((e, i) => { if (e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden') s.add(e); });
  window.__hpSnap = s; return s.size; }"""
_HELP_CHECK = r"""(i) => {
  const btn = document.querySelector('[data-hp-i="' + i + '"]'); const snap = window.__hpSnap || new Set();
  const nw = []; document.querySelectorAll('body *').forEach((e) => { if (snap.has(e) || btn.contains(e) || e === btn) return;
    const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || cs.display === 'none') return;
    const r = e.getBoundingClientRect(); if (r.width < 40 || r.height < 14) return;
    const tx = (e.innerText || '').trim(); if (tx.length < 6) return;
    if (nw.some((x) => x.contains(e))) return; nw.forEach((x, k) => { if (e.contains(x)) nw.splice(k, 1); }); nw.push(e); });
  if (!nw.length) return { none: true };
  const pop = nw.sort((a, b) => b.getBoundingClientRect().width * b.getBoundingClientRect().height - a.getBoundingClientRect().width * a.getBoundingClientRect().height)[0];
  const r = pop.getBoundingClientRect(), vw = innerWidth, vh = innerHeight, issues = [];
  const pos = getComputedStyle(pop).position;
  if (r.left < -1 || r.right > vw + 1) issues.push('左右超出視窗 L' + Math.round(r.left) + ' R' + Math.round(r.right) + ' / ' + vw);
  if (pos === 'fixed' && (r.top < -1 || r.bottom > vh + 1)) issues.push('fixed 上下超出視窗 T' + Math.round(r.top) + ' B' + Math.round(r.bottom) + ' / ' + vh);
  // 祖先 overflow 裁切：絕對定位／fixed 的泡泡，超出任何 overflow≠visible 祖先的邊界就會被切
  if (pos === 'absolute') for (let a = pop.parentElement; a && a !== document.body && a !== document.documentElement; a = a.parentElement) {
    const o = getComputedStyle(a); if (o.overflowX === 'visible' && o.overflowY === 'visible') continue;
    const q = a.getBoundingClientRect();
    if (r.left < q.left - 1 || r.right > q.right + 1 || r.top < q.top - 1 || r.bottom > q.bottom + 1) {
      if (a.scrollHeight > a.clientHeight + 2 && o.overflowY !== 'hidden') continue;   // 會捲動的容器：內容在裡面本來就能捲到
      issues.push('被祖先 overflow 裁切：' + (a.id ? '#' + a.id : '.' + String(a.className).split(' ')[0]));
      break; } }
  // elementFromPoint 抽樣（只抽落在視窗內的點）：點到的不是泡泡自己或它的子孫＝被裁掉或被蓋住
  const pts = [[r.left + 12, r.top + 12], [r.right - 12, r.top + 12], [r.left + 12, r.bottom - 12], [r.right - 12, r.bottom - 12], [(r.left + r.right) / 2, (r.top + r.bottom) / 2]];
  let hit = 0, tried = 0; pts.forEach(([x, y]) => { if (x < 0 || y < 0 || x >= vw || y >= vh) return; tried++;
    const h = document.elementFromPoint(x, y); if (h && (pop.contains(h) || h.contains(pop))) hit++; });
  if (tried && hit < tried) issues.push('抽樣 ' + tried + ' 點只有 ' + hit + ' 點點到泡泡（被裁或被蓋）');
  const o = { none: false, pos, rect: [r.left, r.top, r.right, r.bottom].map(Math.round), issues, tx: (pop.innerText || '').trim().slice(0, 24) };
  return o; }"""


def t_help_pop_1207(b, base, code):
    T = "全站問號說明框"
    report = []                      # (頁面, 裝置, 元素, 問題) 寫給 docs 掃描清單用
    per = []
    total = {"pages": 0, "trig": 0, "opened": 0}
    for dev, vp, mobile in (("桌機1440", {"width": 1440, "height": 900}, False), ("手機390", {"width": 390, "height": 844}, True)):
        ctx = b.new_context(viewport=vp, device_scale_factor=1, is_mobile=mobile, has_touch=mobile)
        try:
            ctx.add_init_script("try{ localStorage.setItem('tw.live.on','0'); localStorage.setItem('tw.tourDone','1'); }catch(e){}")
            pg = ctx.new_page()
            pg.on("pageerror", lambda e, d=dev: fails.append(f"【{T}】{d} pageerror: {e}"))
            pg.route("**/fonts.googleapis.com/**", lambda r: r.abort())
            if not mobile:
                # 反向自驗：故意做一顆泡泡被 overflow:hidden 祖先裁掉的假「?」，掃描器必須抓得到，不然 0 問題不可信
                pg.goto(base + "#overview", wait_until="domcontentloaded"); pg.wait_for_timeout(1500)
                pg.evaluate("""() => { const w = document.createElement('div'); w.id = 'hpFake'; w.style.cssText = 'position:fixed;left:200px;top:300px;width:120px;height:30px;overflow:hidden;z-index:50;background:#222';
                  w.innerHTML = '<div style="position:relative"><button type="button" id="hpFakeB" data-hp-i="9999" onclick="this.nextElementSibling.hidden=false">?</button><div hidden style="position:absolute;top:24px;left:0;width:300px;padding:10px;background:#fff;color:#000">這是一段會被祖先裁掉的說明文字</div></div>'; document.body.appendChild(w); }""")
                pg.evaluate(_HELP_SNAP); pg.click("#hpFakeB"); pg.wait_for_timeout(200)
                rr = pg.evaluate(_HELP_CHECK, 9999)
                ok(f"【{T}】反向自驗：被 overflow 裁掉的假泡泡，掃描器抓得到", bool(rr and not rr.get("none") and rr.get("issues")), rr)
                pg.evaluate("() => document.getElementById('hpFake').remove()")
            for rt in _HELP_ROUTES:
                tag = f"【{T}】{dev} #{rt}"
                try:
                    pg.goto(base + "#" + rt, wait_until="domcontentloaded")
                    pg.wait_for_timeout(2500)
                    items = pg.evaluate(_HELP_FIND)
                except Exception as ex:
                    ok(f"{tag}：載入", False, str(ex)[:120]); continue
                total["pages"] += 1; total["trig"] += len(items)
                bad = 0
                for it in items[:60]:
                    try:
                        if pg.evaluate("() => location.hash") != "#" + rt:
                            pg.goto(base + "#" + rt, wait_until="domcontentloaded"); pg.wait_for_timeout(1500); pg.evaluate(_HELP_FIND)
                        loc = pg.locator(f'[data-hp-i="{it["i"]}"]').first
                        loc.scroll_into_view_if_needed(timeout=2000); pg.wait_for_timeout(120)
                        pg.evaluate(_HELP_SNAP)
                        if mobile:
                            loc.tap(timeout=2000)
                        else:
                            loc.click(timeout=2000)
                        pg.wait_for_timeout(350)
                        res = pg.evaluate(_HELP_CHECK, it["i"])
                    except Exception as ex:
                        continue
                    if res.get("none"):
                        # 純 title 提示（原生 tooltip）或導向別頁：不是會被裁的泡泡
                        continue
                    total["opened"] += 1
                    if res["issues"]:
                        bad += 1
                        report.append((f"#{rt}", dev, f'{it["tag"]}.{it["cls"]}「{it["txt"]}」{it["ttl"][:20]}', "；".join(res["issues"]) + f' pos={res["pos"]} rect={res["rect"]}'))
                    try:
                        pg.keyboard.press("Escape"); pg.mouse.click(2, 2) if not mobile else None
                    except Exception:
                        pass
                    pg.wait_for_timeout(80)
                per.append(f"{dev} #{rt}：觸發點 {len(items)}")
                ok(f"{tag}：{len(items)} 個觸發點，泡泡位置全在視窗內、沒被裁（問題 {bad}）", bad == 0)
        finally:
            ctx.close()
    out = Path(os.environ.get("TW_HELP_SCAN_OUT") or "/tmp/r6_L2_help_scan_raw.txt")
    try:
        out.write_text(f"頁 {total['pages']}／觸發點 {total['trig']}／真的跳出泡泡 {total['opened']}\n" + "\n".join(per) + "\n問題：\n" + "\n".join(" | ".join(r) for r in report), encoding="utf-8")
    except Exception:
        pass
    print(f"[{T}] 頁 {total['pages']}／觸發點 {total['trig']}／跳出泡泡 {total['opened']}／問題 {len(report)}")


register("全站問號說明框", lambda pg, b, base, code: t_help_pop_1207(b, base, code))
