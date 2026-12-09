"""封面 v9 四張：以 v8（系列名「近年台灣科技發展」）為基礎，圖示大幅放大（Andy：v7 圖示還是太小）。
當篇圖 318 見方（圖塊 330）、非當篇圖 172 見方（圖塊 184，不淡化、白底加灰邊）；非當篇年份名稱在圖下。
EP 章搬到鉤子右側（Andy）；左上只剩系列名，省出的高度給圖示與數字卡；鉤子與右滑卡位置不動。
執行：python3 social/tc/queue/20261209_talent_series/research/cover_v9.py
輸出：research/cover_v9/ep1～ep4_cover.jpg、size_compare_ep1.jpg（左 v8 右 v9）
"""
from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw

import cover_v5 as v5
import cover_v7 as v7
import cover_v8  # noqa: F401  確保 v7.build 已換成新系列名（本檔自建版型，僅沿用資料與常數）
from carousel_kit import BLUE, F, INK, LINE, ORANGE, ORANGE_D, SUB, WHITE, Page, _ensure_fonts, check

HERE = Path(__file__).resolve().parent
OUT = HERE / "cover_v9"
SERIES = "近年台灣科技發展"
BG, DOWN_L, GREY = v5.BG, v5.DOWN_L, (100, 116, 139)
ACT_TILE, ACT_IMG = 330, 318
OFF_TILE, OFF_IMG = 184, 172
AW, NW, GAP = 362, 200, 12
IMGS = v7.IMGS


def tile(pg, name_img, cx, cy, s, img, parent, name, outline=False):
    box = (cx - s / 2, cy - s / 2, cx + s / 2, cy + s / 2)
    pg.d.rounded_rectangle(box, int(s * 0.14), fill=WHITE, outline=(176, 188, 206) if outline else None, width=3)
    m = Image.new("L", (img, img), 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, img - 1, img - 1), int(s * 0.12), fill=255)
    pg.im.paste(v5.logo(name_img, img), (int(cx - img / 2), int(cy - img / 2)), m)
    pg.reg(name, parent, box)


def build(n, hook1, hook2_parts, era_txt, hero):
    pg = Page(1, 1)
    d = pg.d
    act = n - 1
    txt = v5.txt
    pg.runs((40, 250), [(SERIES, F(112, 900), INK)], "系列名")

    HB = (40, 276, 1040, 516)
    d.rounded_rectangle(HB, 28, fill=WHITE, outline=LINE, width=3)
    pg.reg("數字卡", "page", HB)
    cap, big, bsize, sub = hero
    txt(pg, (540, 304), cap, 32, 700, SUB, "數字上註", "數字卡", "mm")
    pg.text((540, 396), big, F(108, 900), BLUE, "英雄數字", "數字卡", anchor="mm")
    txt(pg, (540, 488), sub, 32, 900, INK, "數字說明", "數字卡", "mm")

    AH, NH = 416, 290
    ytop = 532
    yc = ytop + AH / 2
    xs, ws = [], []
    x = 40
    for i in range(4):
        w_ = AW if i == act else NW
        xs.append(x)
        ws.append(w_)
        x += w_ + GAP
    ax0 = xs[act]
    for off, t in [(16, 0.82), (11, 0.62), (6, 0.38)]:
        d.rounded_rectangle((ax0 - off, ytop - off, ax0 + AW + off, ytop + AH + off), 28 + off, fill=v5.blend(ORANGE, BG, t))
    for i in range(4):
        w_, x0 = ws[i], xs[i]
        isA = i == act
        h = AH if isA else NH
        y0 = ytop if isA else yc - NH / 2
        box = (x0, y0, x0 + w_, y0 + h)
        cx = x0 + w_ / 2
        name = f"圖塊{i}"
        if isA:
            d.rounded_rectangle(box, 28, fill=ORANGE)
            d.rounded_rectangle((x0 + 8, y0 + 8, x0 + w_ - 8, y0 + h - 8), 22, fill=BLUE)
            pg.reg(name, "page", box)
            txt(pg, (cx, y0 + 34), f"{v5.YEARS[i]} {v5.LABELS[i]}", 36, 900, WHITE, f"年名{i}", name, "mm")
            tile(pg, IMGS[i], cx, y0 + 62 + ACT_TILE / 2, ACT_TILE, ACT_IMG, name, f"圖示{i}")
        else:
            d.rounded_rectangle(box, 24, fill=DOWN_L)
            pg.reg(name, "page", box)
            tile(pg, IMGS[i], cx, y0 + 14 + OFF_TILE / 2, OFF_TILE, OFF_IMG, name, f"圖示{i}", outline=True)
            txt(pg, (cx, y0 + 14 + OFF_TILE + 26), v5.YEARS[i], 30, 900, GREY, f"年{i}", name, "mm")
            txt(pg, (cx, y0 + 14 + OFF_TILE + 60), v5.LABELS[i], 30, 700, GREY, f"名{i}", name, "mm")

    by0, by1 = 964, 978
    for i in range(4):
        col = v5.ERA_COL[i][0] if i <= act else LINE
        seg = (xs[i], by0, xs[i] + ws[i], by1)
        d.rounded_rectangle(seg, 9, fill=col)
        pg.reg(f"進度{i}", "page", seg)
    acx = xs[act] + ws[act] / 2
    d.polygon([(acx - 20, 1004), (acx + 20, 1004), (acx, 984)], fill=ORANGE)
    pg.reg("當篇箭頭", "page", (acx - 20, 984, acx + 20, 1004))

    pg.runs((40, 1112), [(hook1, F(64, 900), INK)], "鉤子1")
    pg.runs((40, 1200), [(s, F(64, 900), ORANGE_D if hot else INK) for s, hot in hook2_parts], "鉤子2")

    SB = (710, 1250, 1040, 1310)
    d.rounded_rectangle(SB, 30, fill=BLUE)
    pg.reg("右滑框", "page", SB)
    txt(pg, (875, 1280), "右滑看變化 ›››", 32, 700, WHITE, "右滑字", "右滑框", "mm")

    # EP 章：鉤子右側（右緣與右滑卡對齊 1040），EP 84／「/4」52
    fe, fs = F(84, 900), F(52, 900)
    w1 = d.textlength(f"EP{n}", font=fe)
    w2 = d.textlength("/4", font=fs)
    cw = w1 + 14 + w2 + 72
    eb = (1040 - cw, 1024, 1040, 1124)
    d.rounded_rectangle(eb, 50, fill=ORANGE)
    pg.reg("EP章", "page", eb)
    pg.text((eb[0] + 36, 1074), f"EP{n}", fe, WHITE, "EP字", "EP章", "lm")
    pg.text((eb[0] + 36 + w1 + 14, 1082), "/4", fs, (255, 237, 205), "進度字", "EP章", "lm")

    issues = []
    bx = {nm: b for nm, _p, b in pg.boxes}
    c = bx['EP章']
    for nm in ('鉤子1', '鉤子2', '右滑框', '進度%d' % act, '當篇箭頭'):
        o = bx[nm]
        gx = max(o[0] - c[2], c[0] - o[2])
        gy = max(o[1] - c[3], c[1] - o[3])
        if max(gx, gy) < 16:
            issues.append(f'EP章與{nm}間距不足 16：{o}')
    for nm, _p, b in pg.boxes:
        if nm in ("鉤子1", "鉤子2", "系列名") and b[2] > 1040:
            issues.append(f"{nm} 超出右邊界 {b}")
        if nm.startswith("圖示"):
            s = b[2] - b[0]
            need = ACT_TILE if int(nm[2:]) == act else OFF_TILE
            if s < need - 1:
                issues.append(f"{nm} 尺寸 {s} < {need}")
    return pg, issues


def compare():
    a = Image.open(HERE / "cover_v8" / "ep1_cover.jpg").convert("RGB")
    b = Image.open(OUT / "ep1_cover.jpg").convert("RGB")
    w = 420
    h = int(1350 * w / 1080)
    a, b = a.resize((w, h), Image.LANCZOS), b.resize((w, h), Image.LANCZOS)
    im = Image.new("RGB", (w * 2 + 60, h + 80), WHITE)
    im.paste(a, (20, 60))
    im.paste(b, (w + 40, 60))
    dd = ImageDraw.Draw(im)
    dd.text((20 + w // 2, 30), "v8（圖示 176／112）", font=F(28, 900), fill=INK, anchor="mm")
    dd.text((w + 40 + w // 2, 30), "v9（圖示 318／172）", font=F(28, 900), fill=ORANGE_D, anchor="mm")
    im.save(OUT / "size_compare_ep1.jpg", quality=92)


def main():
    _ensure_fonts()
    OUT.mkdir(parents=True, exist_ok=True)
    for n, h1, h2, era, hero in v7.EPS:
        pg, extra = build(n, h1, h2, era, hero)
        issues = check(pg) + extra
        pg.save(OUT / f"ep{n}_cover.jpg")
        print(f"ep{n}", "重疊與邊界檢查：", "通過" if not issues else issues)
    compare()


if __name__ == "__main__":
    main()
