"""科技透明圈 中午輪播共用產圖工具（版型沿用 20261115_salaryrank／paymix：淺底、頂列藍橘細條＋左側小 LOGO＋頁碼）。

每個畫上去的元素登記方框，check() 做程式重疊檢查。各篇的 render.py import 這支。
"""
from __future__ import annotations

import json
import re
import sys
import urllib.request
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

W, H = 1080, 1350
BG = (244, 247, 252)
WHITE = (255, 255, 255)
INK = (15, 23, 42)
SUB = (71, 85, 105)
MUTE = (100, 116, 139)
LINE = (226, 232, 240)
BLUE = (31, 111, 235)
BLUE_L = (232, 240, 253)
ORANGE = (255, 159, 28)
ORANGE_D = (217, 119, 6)
ORANGE_L = (255, 241, 222)
GREEN = (46, 125, 50)
BROWN = (120, 84, 56)
LEAF = (76, 160, 90)

FONT_DIR = Path.home() / ".cache" / "tc_fonts"
_fonts: dict = {}


def _ensure_fonts() -> None:
    need = [w for w in (400, 500, 700, 900) if not (FONT_DIR / f"NotoSansTC-{w}.ttf").exists()]
    if not need:
        return
    FONT_DIR.mkdir(parents=True, exist_ok=True)
    req = urllib.request.Request(
        "https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@400;500;700;900",
        headers={"User-Agent": "Wget/1.0"})
    css = urllib.request.urlopen(req, timeout=30).read().decode()
    blocks = re.findall(r"font-weight:\s*(\d+);.*?url\(([^)]+\.ttf)\)", css, re.S)
    for wt, url in blocks:
        p = FONT_DIR / f"NotoSansTC-{wt}.ttf"
        if not p.exists():
            p.write_bytes(urllib.request.urlopen(url, timeout=120).read())


def F(size: int, wt: int = 700):
    key = (size, wt)
    if key not in _fonts:
        _fonts[key] = ImageFont.truetype(str(FONT_DIR / f"NotoSansTC-{wt}.ttf"), size)
    return _fonts[key]


class Page:
    """一頁。每個畫上去的元素都登記方框，供重疊檢查。

    boxes: (名稱, 父容器, (x0,y0,x1,y1))。同一父容器下的兄弟兩兩不得相交；
    子元素必須完全落在父容器內；所有元素必須在畫布內。
    """

    def __init__(self, idx: int, total: int):
        self.im = Image.new("RGB", (W, H), BG)
        self.d = ImageDraw.Draw(self.im)
        self.boxes: list[tuple[str, str, tuple[int, int, int, int]]] = []
        self.idx, self.total = idx, total
        self.header()

    def reg(self, name: str, parent: str, box):
        self.boxes.append((name, parent, tuple(int(round(v)) for v in box)))

    def text(self, xy, s, font, fill=INK, name=None, parent="page", anchor="la"):
        bb = self.d.textbbox(xy, s, font=font, anchor=anchor)
        self.d.text(xy, s, font=font, fill=fill, anchor=anchor)
        self.reg(name or f"字:{s[:10]}", parent, bb)
        return bb

    def runs(self, xy, parts, name, parent="page", right=False):
        """一行多段不同顏色／字級的字（底線對齊）。parts=[(字, font, 顏色)]；right=True 時 x 是右緣。"""
        x, y = xy
        if right:
            x -= sum(self.d.textlength(t, font=f) for t, f, _ in parts)
        x0 = x
        top, bot = 10**9, -1
        for s, font, col in parts:
            bb = self.d.textbbox((x, y), s, font=font, anchor="ls")
            self.d.text((x, y), s, font=font, fill=col, anchor="ls")
            top, bot = min(top, bb[1]), max(bot, bb[3])
            x = bb[2]
        self.reg(name, parent, (x0, top, x, bot))
        return (x0, top, x, bot)

    def card(self, box, name, parent="page", fill=WHITE, r=24, outline=None):
        self.d.rounded_rectangle(box, r, fill=fill, outline=outline, width=2 if outline else 0)
        self.reg(name, parent, box)

    def header(self):
        d = self.d
        d.rectangle((0, 0, 910, 13), fill=BLUE)
        d.rectangle((910, 0, W, 13), fill=ORANGE)
        d.rectangle((0, 14, W, 127), fill=WHITE)
        d.line((0, 127, W, 127), fill=LINE, width=2)
        # LOGO：圓環＋橘點（同 site/articles/tech/logo.svg），放在 48px 淺藍方塊
        d.rounded_rectangle((24, 44, 72, 92), 10, fill=BLUE_L)
        cx, cy, rr = 48, 68, 13
        d.arc((cx - rr, cy - rr, cx + rr, cy + rr), start=-15, end=255, fill=BLUE, width=5)
        d.ellipse((cx + 6 - 4, cy - 12 - 4, cx + 6 + 4, cy - 12 + 4), fill=ORANGE)
        self.reg("LOGO圖示", "header", (24, 44, 72, 92))
        self.runs((86, 80), [("科技透明", F(28, 900), INK), ("圈", F(28, 900), BLUE)], "LOGO字", "header")
        self.text((258, 80), "待遇透明圈", F(28, 400), MUTE, "欄名", "header", anchor="ls")
        if self.idx > 1:
            s = f"{self.idx} / {self.total}"
            tw = d.textlength(s, font=F(28, 700))
            x1 = 1032
            x0 = x1 - tw - 44
            d.rounded_rectangle((x0, 42, x1, 98), 14, fill=BLUE_L)
            self.reg("頁碼框", "header", (x0, 42, x1, 98))
            self.text(((x0 + x1) / 2, 70), s, F(28, 700), (29, 78, 160), "頁碼", "頁碼框", anchor="mm")
        self.reg("header", "page", (0, 0, W, 128))

    def save(self, path):
        self.im.save(path, quality=92, optimize=True)


def wrap_check(page: Page, s: str, font, maxw: int):
    w = page.d.textlength(s, font=font)
    if w > maxw:
        raise SystemExit(f"第 {page.idx} 頁字太長：{s}（{w:.0f} > {maxw}）")


# ---------------- 重疊檢查 ----------------

def inter(a, b):
    return not (a[2] <= b[0] or b[2] <= a[0] or a[3] <= b[1] or b[3] <= a[1])


def inside(a, b):
    return a[0] >= b[0] and a[1] >= b[1] and a[2] <= b[2] and a[3] <= b[3]


def check(pg: Page):
    issues = []
    named = {n: b for n, _, b in pg.boxes}
    named["page"] = (0, 0, W, H)
    named["header"] = named.get("header", (0, 0, W, 128))
    for n, p, b in pg.boxes:
        if not inside(b, (0, 0, W, H)):
            issues.append(f"{n} 超出畫布 {b}")
        if p in named and p != "page" and not inside(b, named[p]):
            issues.append(f"{n} 超出父容器 {p}：{b} vs {named[p]}")
    by_parent: dict[str, list] = {}
    for n, p, b in pg.boxes:
        by_parent.setdefault(p, []).append((n, b))
    for p, lst in by_parent.items():
        for i in range(len(lst)):
            for j in range(i + 1, len(lst)):
                if inter(lst[i][1], lst[j][1]):
                    issues.append(f"[{p}] {lst[i][0]} × {lst[j][0]}")
    return issues


