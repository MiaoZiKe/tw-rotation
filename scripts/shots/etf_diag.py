"""ETF 手機版診斷：量除息表、報酬率前 5 的實際版面，輸出 JSON 與截圖到 shots_out/（由 uitest_section.yml 的 script 輸入跑）。"""
import json
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts"))
import _uitest as U  # noqa: E402
from playwright.sync_api import sync_playwright  # noqa: E402

OUT = ROOT / "shots_out"
OUT.mkdir(exist_ok=True)
R = {}


def main():
    srv = U.serve()
    base = f"http://127.0.0.1:{srv.server_address[1]}/"
    with sync_playwright() as p:
        b = p.chromium.launch()
        for W in (402, 360):
            ctx = b.new_context(**dict(U.MOBILE_VP, viewport={"width": W, "height": 874}))
            ctx.add_init_script("try{ localStorage.setItem('tw.live.on','0'); localStorage.setItem('tw.tourDone','1'); }catch(e){}")
            m = ctx.new_page()
            m.route("**/fonts.googleapis.com/**", lambda r: r.abort())
            cdp = ctx.new_cdp_session(m)
            J = m.evaluate
            m.goto(base + "#etf/cal", wait_until="domcontentloaded"); m.wait_for_timeout(5000)
            try:
                m.wait_for_selector('#etfCalList', timeout=40000)
            except Exception:
                m.screenshot(path=str(OUT / f'calfail_{W}.png'))
                R[f'{W}_calfail'] = m.evaluate("() => ({ hash: location.hash, v: [...document.querySelectorAll('.view.on')].map(e => e.id), body: document.body.innerText.slice(0, 300) })")
                ctx.close(); continue
            J("() => document.getElementById('etfCalList').scrollIntoView({block:'start', behavior:'instant'})"); m.wait_for_timeout(500)
            R[f"{W}_cal"] = J("""() => { const l = document.getElementById('etfCalList'), rail = document.querySelector('.calwrap > .m4rail'), th = rail && rail.firstElementChild;
                const tb = th && th.getBoundingClientRect(); const hit = tb ? document.elementFromPoint(tb.left + tb.width / 2, tb.top + tb.height / 2) : null;
                const cut = [...l.querySelectorAll('*')].filter(e => e.getClientRects().length && getComputedStyle(e).textOverflow === 'ellipsis' && e.scrollWidth > e.clientWidth + 0.5)
                  .map(e => ({ tag: e.tagName, cls: e.className, txt: e.textContent.trim().slice(0, 30), sw: e.scrollWidth, cw: e.clientWidth, ws: getComputedStyle(e).whiteSpace, ov: getComputedStyle(e).overflow }));
                const t = l.querySelector('table.et'); const cols = t ? [...t.querySelectorAll('thead th')].map(h => Math.round(h.getBoundingClientRect().width)) : [];
                const lastTxt = t ? [...l.querySelectorAll('th:last-child, td:last-child')].slice(0, 4).map(c => ({ t: c.textContent.trim().slice(0, 24), w: Math.round(c.getBoundingClientRect().width), r: Math.round(c.getBoundingClientRect().right) })) : [];
                return { lw: Math.round(l.getBoundingClientRect().width), cw: l.clientWidth, sw: l.scrollWidth, pad: getComputedStyle(l).padding, railLeft: rail && Math.round(rail.getBoundingClientRect().left),
                  railRect: tb && [tb.left, tb.top, tb.width, tb.height], hit: hit && (hit.tagName + '.' + hit.className + '#' + hit.id), cut, cols, tableW: t && Math.round(t.getBoundingClientRect().width), lastTxt,
                  st: l.scrollTop, sh: l.scrollHeight, ch: l.clientHeight, ovy: getComputedStyle(l).overflowY }; }""")
            # 拖拉測試
            rr = R[f"{W}_cal"]["railRect"]
            if rr:
                x, y = rr[0] + rr[2] / 2, rr[1] + rr[3] / 2
                tp = lambda t, xx, yy: cdp.send("Input.dispatchTouchEvent", {"type": t, "touchPoints": [] if t == "touchEnd" else [{"x": xx, "y": yy}]})
                tp("touchStart", x, y)
                for k in range(1, 13):
                    tp("touchMove", x, y + 120 * k / 12); m.wait_for_timeout(16)
                tp("touchEnd", 0, 0); m.wait_for_timeout(500)
                R[f"{W}_cal_after"] = J("() => ({ st: document.getElementById('etfCalList').scrollTop, ws: window.scrollY })")
            m.screenshot(path=str(OUT / f"cal_{W}.png"))
            m.goto(base + "#etf/list", wait_until="domcontentloaded"); m.wait_for_timeout(3500)
            m.locator(".m4trisg > button").nth(1).tap(); m.wait_for_timeout(800)
            R[f"{W}_rk"] = J("""() => [...document.querySelectorAll('#etfRetTopCard .rkrow:not(.ghost)')].filter(r => r.getClientRects().length).map(r => { const nm = r.querySelector('.nm'), cs = getComputedStyle(nm);
                return { code: r.dataset.code, rowW: Math.round(r.getBoundingClientRect().width), cols: getComputedStyle(r).gridTemplateColumns, nmW: nm.clientWidth, nmSW: nm.scrollWidth, fs: cs.fontSize, ws: cs.whiteSpace, ov: cs.overflowX,
                  txt: nm.textContent.trim(), cdFs: getComputedStyle(nm.querySelector('.cd')).fontSize, ls: cs.letterSpacing, ff: cs.fontFamily.slice(0, 40) }; })""")
            m.screenshot(path=str(OUT / f"rk_{W}.png"))
            ctx.close()
        b.close()
    (OUT / "etf_diag.json").write_text(json.dumps(R, ensure_ascii=False, indent=1), encoding="utf-8")
    print(json.dumps(R, ensure_ascii=False))


if __name__ == "__main__":
    main()
