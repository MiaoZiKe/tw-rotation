"""封面 v11：以 v10 為基礎，非當篇階段圖示轉中灰（Andy：下方 LOGO 不適該階段就反點灰色）。
圖示黑色像素 → RGB(165,175,190)，白底保留（線性對應，不是透明度淡化）；年份與名稱字用同色系灰 RGB(140,152,170)。
當篇圖示、尺寸、版型、集數章、標題、大數字全不動。
執行：python3 social/tc/queue/20261209_talent_series/research/cover_v11.py  輸出：research/cover_v11/ep1～ep4_cover.jpg
"""
from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw, ImageOps

import cover_v5 as v5
import cover_v9 as v9
import cover_v10 as v10
from carousel_kit import WHITE, _ensure_fonts, check

OUT = Path(__file__).resolve().parent / "cover_v11"
ICON_GREY = (165, 175, 190)
TEXT_GREY = (140, 152, 170)
_GC = {}


def grey_logo(name, px):
    k = (name, px)
    if k not in _GC:
        g = ImageOps.autocontrast(v5.logo(name, px).convert("L"))  # 黑→0、白→255
        _GC[k] = ImageOps.colorize(g, black=ICON_GREY, white=(255, 255, 255)).convert("RGB")
    return _GC[k]


def tile(pg, name_img, cx, cy, s, img, parent, name, outline=False):
    box = (cx - s / 2, cy - s / 2, cx + s / 2, cy + s / 2)
    pg.d.rounded_rectangle(box, int(s * 0.14), fill=WHITE, outline=(176, 188, 206) if outline else None, width=3)
    m = Image.new("L", (img, img), 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, img - 1, img - 1), int(s * 0.12), fill=255)
    pic = grey_logo(name_img, img) if outline else v5.logo(name_img, img)  # outline=True 即非當篇
    pg.im.paste(pic, (int(cx - img / 2), int(cy - img / 2)), m)
    pg.reg(name, parent, box)


v9.tile = tile
v9.GREY = TEXT_GREY

# ---- 下方一列（鉤子兩行＋EP 章）置中重排（Andy 追加）----
import inspect

HF, HL, CW = 56, 76, 250   # 鉤子字級 56（原 64，為讓第 4 篇第二行讓出章的位置）、行距 76、章寬 250
_src = inspect.getsource(v9.build)
_src = _src.replace("pg.runs((40, 1112), [(hook1, F(64, 900), INK)]", "pg.runs((40, HY), [(hook1, F(HF, 900), INK)]")
_src = _src.replace("pg.runs((40, 1200), [(s, F(64, 900),", "pg.runs((40, HY + HL), [(s, F(HF, 900),")
_src = _src.replace("eb = (1040 - cw, 1024, 1040, 1124)", "eb = (1040 - CW, CY - 50, 1040, CY + 50)")
_src = _src.replace("eb[0] + 36 + w1 + 14, 1082", "eb[0] + (CW - (w1 + 14 + w2)) / 2 + w1 + 14, CY + 8")
_src = _src.replace("eb[0] + 36, 1074", "eb[0] + (CW - (w1 + 14 + w2)) / 2, CY")
_src = _src.replace("F(84, 900), F(52, 900)", "F(76, 900), F(48, 900)")
assert "HY + HL" in _src and "CY + 8" in _src and "CW - (w1" in _src
exec(_src.replace("def build(", "def build_row("), v9.__dict__)
HY, CY = 1100, 1100


def row_build(n, h1, h2, era, hero):
    v9.HF, v9.HL, v9.CW, v9.HY, v9.CY = HF, HL, CW, HY, CY
    return v9.build_row(n, h1, h2, era, hero)


def calibrate():
    """四篇取聯集：列頂＝鉤子1 最高、列底＝鉤子2 最低；列上下間距相等（上緣＝橘箭頭底、下緣＝右滑卡頂）。"""
    global HY, CY
    tops, bots = [], []
    for n, h1, h2, era, hero in v10.EPS:
        pg, _ = row_build(n, h1, h2, era, hero)
        bx = {nm: b for nm, _p, b in pg.boxes}
        tops.append(bx["鉤子1"][1])
        bots.append(bx["鉤子2"][3])
        up, dn = bx["當篇箭頭"][3], bx["右滑框"][1]
    top, bot = min(tops), max(bots)
    gap = (dn - up - (bot - top)) / 2
    want_top = up + gap
    HY = HY + (want_top - top)
    CY = want_top + (bot - top) / 2
    return up, dn, gap, top, bot


def main():
    _ensure_fonts()
    info = calibrate()
    print('列基準（上界, 下界, 上下間距, 列頂, 列底）：', info, '→ HY', HY, 'CY', CY)
    OUT.mkdir(parents=True, exist_ok=True)
    for n, h1, h2, era, hero in v10.EPS:
        pg, extra = row_build(n, h1, h2, era, hero)
        issues = check(pg) + extra
        pg.save(OUT / f"ep{n}_cover.jpg")
        print(f"ep{n}", "重疊與邊界檢查：", "通過" if not issues else issues)


if __name__ == "__main__":
    main()
