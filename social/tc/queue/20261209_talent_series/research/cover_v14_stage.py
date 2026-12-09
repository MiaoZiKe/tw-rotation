"""封面 v14 階段軌道配色方案：以 v13 為基礎，整頁版面、整頁底色、字級、區塊順序全部不動，
只改下方「四個階段圖塊」的圖塊底色與圖示顏色。
Andy（看 v13）：「底色改其他顏色，還有黑白，我評估。」——指的是下方階段圖塊的 LOGO，不是整頁底色。
六個方案（四個階段一起套）：
  A 當篇白底＋黑色原圖＋橘邊          非當篇白底＋淺灰圖示
  B 當篇淺藍底＋黑色原圖＋藍邊        非當篇白底＋淺灰圖示
  C 當篇淺橘底＋黑色原圖＋橘邊        非當篇白底＋淺灰圖示
  D 當篇淺灰底＋黑色原圖＋深藍邊      非當篇白底＋淺灰圖示
  E 當篇深藍底＋白色圖示＋橘邊（v13 現況，對照）
  F 全部黑白：當篇白底黑圖＋黑邊；非當篇白底＋灰圖＋灰邊，不用任何彩色
圖示一律用 Andy 原圖轉單色（只換顏色不改形狀）；Dot 用原本實心黑圓球，不做線框。
座標全部沿用 cover_v13（AW/NW/AH/NH、圖示尺寸、年名位置、進度條、箭頭）。
執行：python3 social/tc/queue/20261209_talent_series/research/cover_v14_stage.py
輸出：research/cover_v14_stage/ep1_A～F.jpg、ep4_A～F.jpg、overview_ep1.jpg、blur/
"""
from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageOps

import cover_v5 as v5
import cover_v10 as v10
import cover_v13 as v13
from carousel_kit import BLUE, F, INK, LINE, ORANGE, WHITE, Page, _ensure_fonts

HERE = Path(__file__).resolve().parent
OUT = HERE / "cover_v14_stage"
W, H = v13.W, v13.H
BG, DOWN_L, BLUE_D = v13.BG, v13.DOWN_L, v13.BLUE_D
IMGS = v13.IMGS
AW, NW, GAP = v13.AW, v13.NW, v13.GAP
ACT_TILE, ACT_IMG, OFF_TILE, OFF_IMG = v13.ACT_TILE, v13.ACT_IMG, v13.OFF_TILE, v13.OFF_IMG
AH, NH, GLOW, BAR_H, ARROW_H = v13.AH, v13.NH, v13.GLOW, v13.BAR_H, v13.ARROW_H

LIGHT_GREY_ICON = (178, 188, 202)     # 非當篇「淺灰」圖示（v13 為 150,162,180，淺一階讓當篇更突出）
OFF_FRAME = (190, 200, 215)           # v13 非當篇圖示框線
BLACK = (17, 17, 17)

# 每案：當篇外框色、當篇底、當篇圖示框底、圖示色、年名字色、光暈色（None＝不加光暈）；
#       非當篇圖塊底、圖示框底、圖示框線、圖示色、年名字色、非當篇圖塊外框
SCHEMES = {
    "A": dict(desc="當篇白底｜黑圖＋橘邊", ring=ORANGE, body=WHITE, tile=WHITE, icon=BLACK, lbl=INK,
              glow=ORANGE, off_body=DOWN_L, off_tile=WHITE, off_line=OFF_FRAME, off_icon=LIGHT_GREY_ICON,
              off_txt=v13.TEXT_GREY, off_ring=None),
    "B": dict(desc="當篇淺藍底｜黑圖＋藍邊", ring=BLUE, body=(219, 234, 254), tile=(219, 234, 254), icon=BLACK,
              lbl=INK, glow=BLUE, off_body=DOWN_L, off_tile=WHITE, off_line=OFF_FRAME, off_icon=LIGHT_GREY_ICON,
              off_txt=v13.TEXT_GREY, off_ring=None),
    "C": dict(desc="當篇淺橘底｜黑圖＋橘邊", ring=ORANGE, body=(255, 237, 213), tile=(255, 237, 213), icon=BLACK,
              lbl=INK, glow=ORANGE, off_body=DOWN_L, off_tile=WHITE, off_line=OFF_FRAME, off_icon=LIGHT_GREY_ICON,
              off_txt=v13.TEXT_GREY, off_ring=None),
    "D": dict(desc="當篇淺灰底｜黑圖＋深藍邊", ring=BLUE_D, body=(241, 245, 249), tile=(241, 245, 249), icon=BLACK,
              lbl=INK, glow=BLUE_D, off_body=DOWN_L, off_tile=WHITE, off_line=OFF_FRAME, off_icon=LIGHT_GREY_ICON,
              off_txt=v13.TEXT_GREY, off_ring=None),
    "E": dict(desc="當篇深藍底｜白圖＋橘邊｜（v13 現況對照）", ring=ORANGE, body=BLUE, tile=BLUE_D, icon=WHITE, lbl=WHITE,
              glow=ORANGE, off_body=DOWN_L, off_tile=WHITE, off_line=OFF_FRAME, off_icon=v13.ICON_GREY,
              off_txt=v13.TEXT_GREY, off_ring=None),
    "F": dict(desc="全黑白｜當篇黑邊黑圖｜非當篇灰邊灰圖", ring=BLACK, body=WHITE, tile=WHITE, icon=BLACK, lbl=BLACK,
              glow=None, off_body=WHITE, off_tile=WHITE, off_line=(214, 214, 214), off_icon=(160, 160, 160),
              off_txt=(128, 128, 128), off_ring=(196, 196, 196), bar=(64, 64, 64), arrow=BLACK),
}

_MK = {}


def mask(name, px):
    """原圖轉遮罩：黑＝255（圖形）、白＝0。只換顏色，不改形狀；Dot 保持實心。"""
    k = (name, px)
    if k not in _MK:
        _MK[k] = ImageOps.invert(ImageOps.autocontrast(v5.logo(name, px).convert("L")))
    return _MK[k]


def paste_icon(pg, name, px, cx, cy, col, clip_r=None):
    m = mask(name, px)
    if clip_r is not None:   # 非當篇沿用 v13 的圓角裁切
        c = Image.new("L", (px, px), 0)
        ImageDraw.Draw(c).rounded_rectangle((0, 0, px - 1, px - 1), clip_r, fill=255)
        m = ImageChopsMul(m, c)
    x0, y0 = int(cx - px / 2), int(cy - px / 2)
    pg.im.paste(col, (x0, y0, x0 + px, y0 + px), m)


def ImageChopsMul(a, b):
    from PIL import ImageChops
    return ImageChops.multiply(a, b)


def track(pg, n, gtop, s):
    d, act, txt = pg.d, n - 1, v5.txt
    ytop = gtop + GLOW
    yc = ytop + AH / 2
    xs, ws, x = [], [], 40
    for i in range(4):
        w_ = AW if i == act else NW
        xs.append(x)
        ws.append(w_)
        x += w_ + GAP
    ax0 = xs[act]
    if s["glow"] is not None:
        for off, t in [(10, 0.80), (5, 0.50)]:
            d.rounded_rectangle((ax0 - off, ytop - off, ax0 + AW + off, ytop + AH + off), 26 + off,
                                fill=v5.blend(s["glow"], BG, t))
    for i in range(4):
        w_, x0, isA = ws[i], xs[i], i == act
        h = AH if isA else NH
        y0 = ytop if isA else yc - NH / 2
        box = (x0, y0, x0 + w_, y0 + h)
        cx = x0 + w_ / 2
        nm = f"圖塊{i}"
        if isA:
            d.rounded_rectangle(box, 26, fill=s["ring"])
            d.rounded_rectangle((x0 + 7, y0 + 7, x0 + w_ - 7, y0 + h - 7), 20, fill=s["body"])
            pg.reg(nm, "page", box)
            txt(pg, (cx, y0 + 32), f"{v5.YEARS[i]} {v5.LABELS[i]}", v13.ACT_LBL, 900, s["lbl"], f"年名{i}", nm, "mm")
            cy = y0 + 56 + ACT_TILE / 2
            tb = (cx - ACT_TILE / 2, cy - ACT_TILE / 2, cx + ACT_TILE / 2, cy + ACT_TILE / 2)
            d.rounded_rectangle(tb, 30, fill=s["tile"])
            paste_icon(pg, IMGS[i], ACT_IMG, cx, cy, s["icon"])
            pg.reg(f"圖示{i}", nm, tb)
        else:
            if s["off_ring"]:
                d.rounded_rectangle(box, 22, fill=s["off_body"], outline=s["off_ring"], width=3)
            else:
                d.rounded_rectangle(box, 22, fill=s["off_body"])
            pg.reg(nm, "page", box)
            cy = y0 + 12 + OFF_TILE / 2
            tb = (cx - OFF_TILE / 2, cy - OFF_TILE / 2, cx + OFF_TILE / 2, cy + OFF_TILE / 2)
            d.rounded_rectangle(tb, int(OFF_TILE * 0.14), fill=s["off_tile"], outline=s["off_line"], width=2)
            paste_icon(pg, IMGS[i], OFF_IMG, cx, cy, s["off_icon"], clip_r=int(OFF_TILE * 0.12))
            pg.reg(f"圖示{i}", nm, tb)
            txt(pg, (cx, y0 + 12 + OFF_TILE + 24), v5.YEARS[i], v13.OFF_LBL, 900, s["off_txt"], f"年{i}", nm, "mm")
            txt(pg, (cx, y0 + 12 + OFF_TILE + 60), v5.LABELS[i], v13.OFF_LBL, 700, s["off_txt"], f"名{i}", nm, "mm")
    pg.reg("軌道列", "row", (40, ytop, 1040, ytop + AH))
    # 進度條與當篇箭頭：A～E 沿用 v13 配色；F「不用任何彩色」，改深灰進度＋黑箭頭
    by0 = ytop + AH + GLOW + 8
    for i in range(4):
        if s.get("bar"):   # F：當篇深灰、已過階段中灰，不用彩色
            col = s["bar"] if i == act else ((176, 176, 176) if i < act else LINE)
        else:
            col = v5.ERA_COL[i][0] if i <= act else LINE
        seg = (xs[i], by0, xs[i] + ws[i], by0 + BAR_H)
        d.rounded_rectangle(seg, 6, fill=col)
        pg.reg(f"進度{i}", "page", seg)
    acx = xs[act] + ws[act] / 2
    a0 = by0 + BAR_H + 6
    d.polygon([(acx - 18, a0 + ARROW_H), (acx + 18, a0 + ARROW_H), (acx, a0)], fill=s.get("arrow", ORANGE))
    pg.reg("當篇箭頭", "page", (acx - 18, a0, acx + 18, a0 + ARROW_H))
    return ytop - GLOW, a0 + ARROW_H


def build(n, h1, h2, era, hero, s):
    """與 v13.build 相同，只把 track 換成本檔的配色版。"""
    pos, _t, asc1 = v13.layout()
    pg = Page(1, 1)
    v13.chip(pg, n, pos["EP章"][0])
    v13.title(pg, pos["系列名"][0])
    l1, l2 = v13.hook_parts(h1, h2)
    base1 = pos["鉤子"][0] + asc1
    v13.hook_line(pg, base1, l1, "鉤子1")
    v13.hook_line(pg, base1 + v13.HOOK_LEAD, l2, "鉤子2")
    v13.card(pg, pos["數字卡"][0], hero)
    span = track(pg, n, pos["階段軌道"][0], s)
    sb = v13.SWIPE_BOX
    pg.d.rounded_rectangle(sb, 30, fill=BLUE)
    pg.reg("右滑框", "page", sb)
    v5.txt(pg, ((sb[0] + sb[2]) / 2, (sb[1] + sb[3]) / 2), "右滑看變化 ›››", v13.SWIPE, 700, WHITE,
           "右滑字", "右滑框", "mm")
    return pg, span


def lum(c):
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]


def salience(path, boxes):
    """3 秒測試量化：縮 300 寬、模糊 2px 後，各區塊相對頁底的平均亮度差（越大越搶眼）。"""
    im = Image.open(path).convert("RGB")
    k = 300 / W
    im = im.resize((300, int(H * k)), Image.LANCZOS).filter(ImageFilter.GaussianBlur(2))
    bgl = lum(BG)
    out = {}
    for nm, b in boxes.items():
        c = im.crop(tuple(int(round(v * k)) for v in b))
        px = [lum(p) for p in c.get_flattened_data()]
        out[nm] = sum(abs(p - bgl) for p in px) / len(px)
    return out


def overview(strips, path):
    lw, pad = 300, 20
    sw = W
    hs = [st.height for _k, st in strips]
    im = Image.new("RGB", (lw + sw + pad, sum(hs) + pad * (len(strips) + 1)), WHITE)
    dd = ImageDraw.Draw(im)
    y = pad
    for (k, st), h in zip(strips, hs):
        im.paste(st, (lw, y))
        dd.rectangle((lw - 1, y - 1, lw + sw, y + h), outline=LINE, width=2)
        dd.text((30, y + h / 2 - 50), f"方案 {k}", font=F(52, 900), fill=INK, anchor="lm")
        desc = SCHEMES[k]["desc"]
        lines = desc.split("｜")
        for j, ln in enumerate(lines):
            dd.text((30, y + h / 2 + 10 + j * 40), ln, font=F(30, 700), fill=(71, 85, 105), anchor="lm")
        y += h + pad
    im.save(path, quality=92)


def main():
    _ensure_fonts()
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "blur").mkdir(exist_ok=True)
    eps = {e[0]: e for e in v10.EPS}
    strips = []
    for n in (1, 4):
        for k, s in SCHEMES.items():
            pg, (t0, t1) = build(*eps[n], s)
            issues, _cen = v13.audit(pg, n - 1)
            p = OUT / f"ep{n}_{k}.jpg"
            pg.save(p)
            bp = OUT / "blur" / f"ep{n}_{k}_blur300.jpg"
            v13.blur_test(p, bp)
            bx = {nm: b for nm, _p, b in pg.boxes}
            hook = (min(bx["鉤子1"][0], bx["鉤子2"][0]), bx["鉤子1"][1], max(bx["鉤子1"][2], bx["鉤子2"][2]), bx["鉤子2"][3])
            sal = salience(p, {"鉤子": hook, "當篇圖塊": bx[f"圖塊{n - 1}"], "大數字": bx["英雄數字"]})
            first = max(sal, key=sal.get)
            print(f"ep{n}_{k}", "重疊檢查：", "通過" if not issues else issues,
                  "｜模糊顯著度", {a: round(b, 1) for a, b in sal.items()}, "→ 最搶眼：", first)
            if n == 1:
                strips.append((k, Image.open(p).convert("RGB").crop((0, int(t0) - 14, W, int(t1) + 14))))
    overview(strips, OUT / "overview_ep1.jpg")


if __name__ == "__main__":
    main()
