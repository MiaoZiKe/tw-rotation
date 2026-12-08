"""策略選股 v2 第 A 批：拍「有真實資料」的截圖，給 Andy 確認 A1～A5。

為什麼放 main 而不是 preview 分支：容器沒有完整 site/data，本機拍出來都是 0；
由 uitest_section.yml（input script）在 Actions 還原 site/data 後，把這支腳本複製進被驗分支再跑。
直接借用該分支 _uitest.py 的 serve()／_p12_ctx()（假的會員伺服器、Plus 方案），
所以「限定文章模式」與會員權限都走驗收既有的旁路，不必真登入。
輸出：shots_out/*.png（deviceScaleFactor 1；桌機 1440×900、手機 390×844）
"""
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts"))
import _uitest as U  # noqa: E402  （有 __main__ 保護，匯入不會開跑）
from playwright.sync_api import sync_playwright  # noqa: E402

OUT = ROOT / "shots_out"
OUT.mkdir(exist_ok=True)
PLUS = {"explore.my.n": 5, "explore.combo.custom": 12}


def face(pg, f):
    if pg.evaluate("(f) => { const b = document.querySelector('.xp-fb[data-face=\"' + f + '\"]'); return !!b && !b.classList.contains('on'); }", f):
        pg.click(f'.xp-fb[data-face="{f}"]')
        pg.wait_for_timeout(300)


def home(pg, base):
    pg.goto(base + "#explore", wait_until="domcontentloaded")
    U.wait_until(pg, "() => window.TwPerm && TwPerm.state().src === 'server' && document.querySelectorAll('.xp-blk .sl-card').length > 15", 60000)
    pg.wait_for_timeout(2000)


def new_tab(pg, tap=False):
    (pg.tap if tap else pg.click)("#xpNew")
    U.wait_until(pg, "() => /^#explore\\/my\\//.test(location.hash) && !!document.querySelector('#cbChips')", 40000)
    pg.wait_for_timeout(800)


def add_cond(pg, f, ind, val=None):
    face(pg, f)
    pg.click(f'.xp-ind[data-ind="{ind}"] .xp-ck')
    pg.wait_for_timeout(1500)
    if val is not None:
        pg.fill("#cbPop input.cb-v", str(val))
        pg.wait_for_timeout(1500)
    pg.click("#cbDone")
    pg.wait_for_timeout(1200)


def main():
    srv = U.serve()
    base = f"http://127.0.0.1:{srv.server_address[1]}/"
    with sync_playwright() as p:
        b = p.chromium.launch()
        # ---- 桌機
        c = U._p12_ctx(b, plan="plus", feats=PLUS)
        pg = c.new_page()
        pg.set_viewport_size({"width": 1440, "height": 900})
        home(pg, base)
        pg.screenshot(path=str(OUT / "A1_桌機主頁2x2.png"))
        pg.evaluate("() => { const s = document.querySelector('.xp-blk[data-cat=\"fund\"] .xp-bs'); s.scrollTop = s.scrollHeight; }")
        pg.wait_for_timeout(500)
        pg.screenshot(path=str(OUT / "A1_塊內捲動.png"))
        pg.evaluate("() => { document.querySelector('.xp-blk[data-cat=\"fund\"] .xp-bs').scrollTop = 0; }")
        pg.wait_for_timeout(300)
        pg.locator('.xp-blk[data-cat="tech"]').screenshot(path=str(OUT / "A3_策略卡.png"))
        # A2：＋新頁籤後打開 ⋯ 選單
        new_tab(pg)
        pg.click("#xpMore")
        pg.wait_for_timeout(500)
        pg.screenshot(path=str(OUT / "A2_頁籤操作.png"))
        pg.keyboard.press("Escape")
        pg.close()
        # A3：我的策略加條件
        pg = c.new_page()
        pg.set_viewport_size({"width": 1440, "height": 900})
        pg.goto(base + "#explore", wait_until="domcontentloaded")
        U.wait_until(pg, "() => window.TwPerm && TwPerm.state().src === 'server' && !!document.querySelector('#xpNew')", 60000)
        pg.wait_for_timeout(800)
        new_tab(pg)
        add_cond(pg, "tech", "rsi", 35)
        add_cond(pg, "fund", "roey")
        face(pg, "tech")
        pg.wait_for_timeout(800)
        pg.screenshot(path=str(OUT / "A3_我的策略加條件.png"))
        pg.close()
        c.close()
        # ---- 手機
        c = U._p12_ctx(b, plan="plus", width=390, touch=True, feats=PLUS)
        pg = c.new_page()
        pg.set_viewport_size({"width": 390, "height": 844})
        home(pg, base)
        pg.screenshot(path=str(OUT / "A4_手機390主頁.png"))
        new_tab(pg, tap=True)
        add_cond(pg, "tech", "rsi", 35)
        pg.wait_for_timeout(500)
        pg.screenshot(path=str(OUT / "A4_手機390我的策略.png"))
        pg.close()
        c.close()
        b.close()
    print("完成：", sorted(x.name for x in OUT.glob("*.png")))


main()
