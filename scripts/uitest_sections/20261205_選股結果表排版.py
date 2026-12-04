# 驗收段落「選股結果表排版」（由 _uitest.py exec 載入：ok()、wait_until()、_p12_ctx()、register() 直接可用）
# Andy 2026-12-05：「圖四排版跑掉」—— #explore/*/custom 結果表：公司名長（騰輝電子-KY）把代號擠歪壓到下一列、條件欄撐很寬值靠最右、最右欄被裁切。
# 真操作：技術面與全部面向各加 2～4 條條件，寬 1280／1440／1920 各量一次：
#   (a) 每個儲存格內容不溢出（scrollWidth<=clientWidth+1，或有省略號 text-overflow）
#   (b) 相鄰列不重疊  (c) 最右欄沒被容器裁切（不裁就能表內水平捲到底）  (d) 沒有 >300px 的純空白欄
import os as _t1205_os


def t_strat_table_1205(b, base, code):
    T = "選股結果表排版"
    errs: list = []
    shot_dir = _t1205_os.environ.get("TBL_SHOT_DIR", "")

    def go(pg, h):
        pg.goto(base + h, wait_until="domcontentloaded")
        wait_until(pg, "() => window.TwPerm && TwPerm.state().src === 'server' && !!window.TwCombo", 20000)
        wait_until(pg, "() => !!document.querySelector('#slCombo .cb-head')", 40000)
        pg.wait_for_timeout(600)

    def add(pg, val):
        pg.select_option("#cbAdd", val)
        pg.wait_for_timeout(1200)

    CHECK = """() => {
      const out = { bad: [], rows: 0, cols: 0, tw: null };
      const wrap = document.querySelector('#cbRes .cb-tw'), t = document.querySelector('#cbRes .cb-t');
      if (!t) return { none: true };
      const wr = wrap.getBoundingClientRect();
      out.tw = { cw: wrap.clientWidth, sw: wrap.scrollWidth, ox: getComputedStyle(wrap).overflowX };
      const rows = [...t.tBodies[0].rows]; out.rows = rows.length;
      // (a) 每格內容不溢出：量格內每個子元素（連結、名稱、小字、條件文字）的 scrollWidth
      rows.forEach((tr, ri) => [...tr.cells].forEach((td, ci) => {
        const els = [td, ...td.querySelectorAll('a,span,b,small')];
        els.forEach((e) => {
          const cs = getComputedStyle(e);
          if (e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0 && !(cs.textOverflow === 'ellipsis' && cs.overflow !== 'visible')) out.bad.push(`溢出 r${ri} c${ci} ${e.tagName}.${e.className} ${e.scrollWidth}>${e.clientWidth}`);
        });
        // 格內文字不可跑出格外（右邊界）
        const tr0 = td.getBoundingClientRect();
        td.querySelectorAll('b,small,span').forEach((e) => { const r = e.getBoundingClientRect(); if (r.width && r.right > tr0.right + 1) out.bad.push(`出格 r${ri} c${ci} ${e.className} ${Math.round(r.right - tr0.right)}px`); });
      }));
      // (b) 相鄰列不重疊、列高一致
      const hs = rows.map((r) => r.getBoundingClientRect());
      for (let i = 1; i < hs.length; i++) if (hs[i].top < hs[i - 1].bottom - 1) out.bad.push(`列重疊 ${i - 1}/${i}`);
      const h0 = hs.length ? Math.round(hs[0].height) : 0; out.rowH = h0;
      hs.forEach((h, i) => { if (Math.abs(h.height - h0) > 2) out.bad.push(`列高不一 r${i} ${Math.round(h.height)}≠${h0}`); });
      // (c) 最右欄：表比容器寬時要能水平捲、捲到底看得到最右欄全寬；不寬就必須整張在容器內
      const last = rows[0] && rows[0].cells[rows[0].cells.length - 1];
      wrap.scrollLeft = wrap.scrollWidth;
      const lr = last.getBoundingClientRect(), wr2 = wrap.getBoundingClientRect();
      if (lr.right > wr2.right + 1 || lr.left < wr2.left - 1) out.bad.push(`最右欄被裁 right=${Math.round(lr.right)} wrap=${Math.round(wr2.right)}`);
      if (out.tw.sw > out.tw.cw + 1 && !['auto', 'scroll'].includes(out.tw.ox)) out.bad.push('過寬但不能捲');
      wrap.scrollLeft = 0;
      // (d) 沒有 >300px 的純空白欄：欄寬 >300 時，欄內最寬內容要佔 ≥ 35%
      const ths = [...t.tHead.rows[0].cells]; out.cols = ths.length;
      ths.forEach((th, ci) => {
        const w = th.getBoundingClientRect().width; if (w <= 300) return;
        let m = 0; rows.forEach((tr) => { const td = tr.cells[ci], rg = document.createRange(); rg.selectNodeContents(td); m = Math.max(m, rg.getBoundingClientRect().width); });
        if (m < w * 0.35) out.bad.push(`空白欄 c${ci} 寬${Math.round(w)} 內容${Math.round(m)}`);
      });
      out.widths = ths.map((th) => Math.round(th.getBoundingClientRect().width));
      return out;
    }"""

    plans = [("tech", ["ma_pos", "kd_cross", "rsi"]), ("all", ["tech:ma_pos", "fund:" , "chip:"])]
    for width in (1280, 1440, 1920):
        for theme in ("light", "dark"):
            if theme == "dark" and width != 1440:
                continue
            c = _p12_ctx(b, plan="plus", width=width, theme=theme)
            pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
            pg.set_viewport_size({"width": width, "height": 900})
            for cat, adds in (("tech", ["ma_pos", "kd_cross", "rsi"]), ("all", None)):
                pg.goto(base + "#explore/tech/custom", wait_until="domcontentloaded")
                pg.evaluate("() => { try { localStorage.removeItem('tw.explore.combo.v1'); } catch (e) {} }")
                go(pg, f"#explore/{cat}/custom")
                if adds is None:
                    opts = pg.evaluate("() => [...document.querySelectorAll('#cbAdd option')].map(o => o.value).filter(Boolean)")
                    pick = [o for o in opts if o.startswith("tech:")][:1] + [o for o in opts if o.startswith("fund:")][:1] + [o for o in opts if o.startswith("chip:")][:1]
                    adds = pick
                for a in adds:
                    add(pg, a)
                    pg.click("#cbDone") if pg.evaluate("() => { const p = document.querySelector('#cbPop'); return !!p && !p.hidden; }") else None
                    pg.wait_for_timeout(300)
                wait_until(pg, "() => !!document.querySelector('#cbRes .cb-t tbody tr') || !!document.querySelector('#cbRes .cb-none')", 30000)
                pg.wait_for_timeout(1500)
                r = pg.evaluate(CHECK)
                if r.get("none"):
                    ok(f"{T} {cat} {width}px {theme}：有結果表可量（條件組合空集合時略過）", True, "no rows"); continue
                ok(f"{T} {cat} {width}px {theme}：{len(adds)} 條條件、{r['rows']} 列、欄寬 {r['widths']} → 儲存格不溢出／列不重疊／最右欄不裁／無大空白欄", not r["bad"], r["bad"][:6])
                # 壓力：把前兩列公司名換成超長名稱（Andy 的案例「騰輝電子-KY」類），列高、重疊、省略號都要守住
                pg.evaluate("() => document.querySelectorAll('#cbRes .cb-cn b').forEach((e, i) => { if (i < 2) e.textContent = '騰輝電子-KY超長公司名稱測試用字串'; })")
                r2 = pg.evaluate(CHECK)
                ok(f"{T} {cat} {width}px {theme}：公司名超長 → 仍單行省略號、代號不歪、列不重疊", not r2["bad"] and r2["rowH"] == r["rowH"], r2["bad"][:6])
                if shot_dir and theme == "light" and width == 1440 and cat == "tech":
                    pg.locator("#cbRes").screenshot(path=_t1205_os.path.join(shot_dir, "tbl_res.png"))
            pg.close(); c.close()
    ok(f"{T}：全程沒有網頁錯誤", not errs, errs[:5])


register("選股結果表排版", lambda pg, b, base, code: t_strat_table_1205(b, base, code))
