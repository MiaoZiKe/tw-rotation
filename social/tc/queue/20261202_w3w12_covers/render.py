"""科技透明圈 W3／W12 共 6 篇輪播封面（1080×1350）：程式繪製，無 AI、無照片、無公司 LOGO。
版型沿用 social/tc/carousel_kit.py（頂列藍橘細條＋頻道 LOGO）。封面只放一句提問大字（lessons #119），不放小字。
執行：python3 social/tc/queue/20261202_w3w12_covers/render.py  → docs/marketing/channels/tc/drafts/covers/*.jpg＋overlap_report.json
"""
from __future__ import annotations
import json, sys
from pathlib import Path
from PIL import ImageDraw

HERE = Path(__file__).resolve().parent
OUT = HERE.parents[3] / "docs/marketing/channels/tc/drafts/covers"
sys.path.insert(0, str(HERE.parents[1]))
from carousel_kit import (BLUE, BLUE_L, F, INK, LINE, MUTE, ORANGE, ORANGE_D, WHITE, Page,  # noqa: E402
                          _ensure_fonts, check, wrap_check)

GREY = (203, 213, 225)
CARD = (40, 170, 1040, 800)


def base(l1, l2, hi1=None, hi2=None):
    """hi = 該行要上橘色的片段"""
    pg = Page(1, 1)
    pg.card(CARD, "圖卡")
    for y, line, hi in ((1000, l1, hi1), (1130, l2, hi2)):
        wrap_check(pg, line, F(112, 900), 1000)
        if hi and hi in line:
            a, b = line.split(hi, 1)
            parts = [(a, F(112, 900), INK), (hi, F(112, 900), ORANGE_D), (b, F(112, 900), INK)]
            parts = [p for p in parts if p[0]]
        else:
            parts = [(line, F(112, 900), INK)]
        pg.runs((40, y + 20), parts, f"大字:{line}")
    return pg


def bar(pg, x0, x1, ybot, h, fill, name, r=14):
    pg.d.rounded_rectangle((x0, ybot - h, x1, ybot), r, fill=fill)
    pg.reg(name, "圖卡", (x0, ybot - h, x1, ybot))


def baseline(pg, y, x0=90, x1=990):
    pg.d.line((x0, y, x1, y), fill=LINE, width=4)
    pg.reg("基準線", "圖卡", (x0, y - 2, x1, y + 2))


def arrow_up(pg, cx, ytop, ybot, col, name):
    pg.d.line((cx, ybot, cx, ytop + 30), fill=col, width=14)
    pg.d.polygon([(cx - 36, ytop + 44), (cx + 36, ytop + 44), (cx, ytop)], fill=col)
    pg.reg(name, "圖卡", (cx - 36, ytop, cx + 36, ybot))


def c_w31():  # 5 年加薪，哪家最多？：五根高低不同的長條，最高一根橘
    pg = base("5 年加薪，", "哪家最多？", hi2="最多")
    hs = [170, 230, 290, 360, 500]
    for i, h in enumerate(hs):
        x0 = 110 + i * 170
        bar(pg, x0, x0 + 130, 740, h, ORANGE if i == 4 else GREY, f"長條{i}")
    baseline(pg, 756)
    return pg


def c_w32():  # 三年薪水翻倍，有幾家？：一根矮、一根兩倍高、中間箭頭
    pg = base("三年薪水翻倍，", "有幾家？", hi2="幾家")
    bar(pg, 160, 400, 740, 250, GREY, "舊長條")
    bar(pg, 680, 920, 740, 500, ORANGE, "新長條（兩倍）")
    arrow_up(pg, 540, 360, 640, BLUE, "箭頭")
    baseline(pg, 756)
    return pg


def c_w33():  # 新人進去，能漲到幾倍？：四階階梯，最底階有一個小圓點（新人）
    pg = base("新人進去，", "能漲到幾倍？", hi2="幾倍")
    for i in range(4):
        x0 = 130 + i * 210
        bar(pg, x0, x0 + 200, 740, 140 + i * 130, ORANGE if i == 3 else GREY, f"階{i}", r=10)
    pg.d.ellipse((160, 516, 220, 576), fill=BLUE)
    pg.reg("新人點", "圖卡", (160, 516, 220, 576))
    baseline(pg, 756)
    return pg


def c_w121():  # 跳槽真的加 15%？：岔路，一條往上一條平
    pg = base("跳槽真的", "加 15%？", hi2="15%")
    pg.d.line((110, 600, 420, 600), fill=INK, width=18)
    pg.d.line((420, 600, 640, 300), fill=ORANGE, width=18)
    pg.d.line((420, 600, 900, 600), fill=GREY, width=18)
    pg.d.polygon([(700, 250), (610, 290), (672, 345)], fill=ORANGE)
    pg.d.polygon([(960, 600), (900, 560), (900, 640)], fill=GREY)
    pg.reg("起點線", "圖卡", (110, 591, 411, 609))
    pg.reg("跳槽線", "圖卡", (430, 250, 700, 555))
    pg.reg("留任線", "圖卡", (430, 560, 960, 640))
    pg.d.ellipse((420 - 28, 600 - 28, 420 + 28, 600 + 28), fill=BLUE)
    return pg


def c_w122():  # 跳 3 次，10 年後最高？：三級階梯線 vs 平緩線
    pg = base("跳 3 次，", "10 年後最高？", hi2="最高")
    pts = [(110, 700), (330, 700), (330, 560), (550, 560), (550, 420), (770, 420), (770, 280), (960, 280)]
    pg.d.line(pts, fill=ORANGE, width=18, joint="curve")
    pg.reg("跳槽階梯線", "圖卡", (110, 271, 960, 709))
    return pg


def c_w123():  # 留下來，6 年漲多少？：緩升線＋6 個刻度點
    pg = base("留下來，", "6 年漲多少？", hi2="漲多少")
    pts = [(130 + i * 150, 640 - i * 36) for i in range(6)]
    pg.d.line(pts, fill=GREY, width=16, joint="curve")
    for i, (x, y) in enumerate(pts):
        col = ORANGE if i == 5 else BLUE
        pg.d.ellipse((x - 26, y - 26, x + 26, y + 26), fill=col)
        pg.reg(f"年點{i}", "圖卡", (x - 26, y - 26, x + 26, y + 26))
    return pg


JOBS = [("W3-1_5-6_raise_5yr", c_w31), ("W3-2_3-10_median_double", c_w32), ("W3-3_3-22_median_vs_starting", c_w33),
        ("W12-1_6-14_jobhop_raise", c_w121), ("W12-2_6-18_hops_10yr", c_w122), ("W12-3_7-13_hop_vs_stay", c_w123)]

if __name__ == "__main__":
    _ensure_fonts()
    OUT.mkdir(parents=True, exist_ok=True)
    rep = {}
    for name, fn in JOBS:
        pg = fn()
        pg.save(OUT / f"{name}_cover.jpg")
        rep[name] = {"elements": len(pg.boxes), "issues": check(pg)}
    (OUT / "overlap_report.json").write_text(json.dumps(rep, ensure_ascii=False, indent=1), encoding="utf-8")
    print(json.dumps({k: v["issues"] for k, v in rep.items()}, ensure_ascii=False))
