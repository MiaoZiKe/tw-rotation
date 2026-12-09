"""封面 v7 四張（1080×1350）：依 Andy 對 v6 的意見——①階段圖示放大（當篇圖示 176 見方、非當篇 112 見方，非當篇只淡 15%）；
②第 4 篇標題改 Andy 指定字，大數字改職缺數字。其餘（EP 章、系列名、數字卡、右滑卡、藍階色系、四篇同版型）沿用 v5／v6。
執行：python3 social/tc/queue/20261209_talent_series/research/cover_v7.py
輸出：research/cover_v7/ep1_cover.jpg～ep4_cover.jpg、icon_size_compare_ep1.jpg（左 v6、右 v7）
"""
from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw

import cover_v5 as v5
import cover_v6 as v6
from carousel_kit import BLUE, F, INK, LINE, ORANGE, ORANGE_D, SUB, WHITE, Page, _ensure_fonts, check

HERE = Path(__file__).resolve().parent
OUT = HERE / "cover_v7"
BG, DOWN_L, GREY = v5.BG, v5.DOWN_L, (100, 116, 139)
ACT_TILE, ACT_IMG = 200, 176   # 當篇：圖塊 200、圖 176 見方
OFF_TILE, OFF_IMG = 128, 112   # 非當篇：圖塊 128、圖 112 見方
DIM = 0.15                     # 非當篇最多淡 15%
IMGS = ["tradewar_bw.png", "covid19_bw.png", v5.im_gpt, v5.im_dot]

EPS = list(v6.EPS)
# 第 4 篇：Andy 指定標題；大數字＝軟體網路業每月徵才 8→6.3 萬（104 統計，2026 科技業人才報告書，信心中，約數）
EPS[3] = (4, "AI 開始做事了，", [("科技產業", False), ("職缺發生什麼變化？", True)], "AI Agent 2024 起",
          ("軟體網路業每月徵才（萬人）", "8 → 6.3", 150, "高峰 → 2026，約數，104 統計"))


def tile(pg, name_img, cx, cy, s, img, parent, name, dim=False):
    """白色圓角底＋圖（圖以圓角遮罩貼入；img 為圖的邊長，s 為圖塊邊長）。"""
    box = (cx - s / 2, cy - s / 2, cx + s / 2, cy + s / 2)
    pg.d.rounded_rectangle(box, int(s * 0.16), fill=WHITE)
    ic = v5.logo(name_img, img)
    if dim:
        ic = Image.blend(ic, Image.new("RGB", ic.size, WHITE), DIM)
    pg.im.paste(ic, (int(cx - img / 2), int(cy - img / 2)))
    pg.reg(name, parent, box)


def build(n, hook1, hook2_parts, era_txt, hero):
    pg = Page(1, 1)
    d = pg.d
    act = n - 1
    txt = v5.txt
    fe, fs = F(80, 900), F(52, 900)
    w1 = d.textlength(f"EP{n}", font=fe)
    w2 = d.textlength("/4", font=fs)
    eb = (40, 150, 40 + w1 + w2 + 96, 240)
    d.rounded_rectangle(eb, 47, fill=ORANGE)
    pg.reg("EP章", "page", eb)
    pg.text((76, 195), f"EP{n}", fe, WHITE, "EP字", "EP章", "lm")
    pg.text((76 + w1 + 16, 204), "/4", fs, (255, 237, 205), "進度字", "EP章", "lm")
    pg.runs((40, 366), [("台灣科技人才變化", F(112, 900), INK)], "系列名")

    # 數字卡（壓縮 12px：430-690 → 414-662）
    HB = (40, 410, 1040, 676)
    d.rounded_rectangle(HB, 28, fill=WHITE, outline=LINE, width=3)
    pg.reg("數字卡", "page", HB)
    cap, big, bsize, sub = hero
    txt(pg, (540, 432), cap, 34, 700, SUB, "數字上註", "數字卡", "mm")
    pg.text((540, 530), big, F(bsize, 900), BLUE, "英雄數字", "數字卡", anchor="mm")
    txt(pg, (540, 652), sub, 34, 900, INK, "數字說明", "數字卡", "mm")

    # 階段軌道：當篇 330×290、非當篇 211×232；年份與名稱縮成一行（當篇）／兩個短行（非當篇）
    AW, AH, NW, NH = 330, 290, 211, 232
    ytop = 688
    yc = ytop + AH / 2
    xs, ws = [], []
    x = 40
    for i in range(4):
        w_ = AW if i == act else NW
        xs.append(x)
        ws.append(w_)
        x += w_ + 12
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
            txt(pg, (cx, y0 + 32), f"{v5.YEARS[i]} {v5.LABELS[i]}", 36, 900, WHITE, f"年名{i}", name, "mm")
            tile(pg, IMGS[i], cx, y0 + 66 + ACT_TILE / 2, ACT_TILE, ACT_IMG, name, f"圖示{i}")
        else:
            d.rounded_rectangle(box, 24, fill=DOWN_L)
            pg.reg(name, "page", box)
            txt(pg, (cx, y0 + 26), v5.YEARS[i], 32, 900, GREY, f"年{i}", name, "mm")
            txt(pg, (cx, y0 + 60), v5.LABELS[i], 30, 700, GREY, f"名{i}", name, "mm")
            tile(pg, IMGS[i], cx, y0 + 84 + OFF_TILE / 2, OFF_TILE, OFF_IMG, name, f"圖示{i}", dim=True)

    # 進度條與箭頭（整體隨軌道上移）
    by0, by1 = 998, 1014
    for i in range(4):
        col = v5.ERA_COL[i][0] if i <= act else LINE
        seg = (xs[i], by0, xs[i] + ws[i], by1)
        d.rounded_rectangle(seg, 9, fill=col)
        pg.reg(f"進度{i}", "page", seg)
    acx = xs[act] + ws[act] / 2
    d.polygon([(acx - 22, 1042), (acx + 22, 1042), (acx, 1020)], fill=ORANGE)
    pg.reg("當篇箭頭", "page", (acx - 22, 1020, acx + 22, 1042))

    pg.runs((40, 1112), [(hook1, F(64, 900), INK)], "鉤子1")
    pg.runs((40, 1200), [(s, F(64, 900), ORANGE_D if hot else INK) for s, hot in hook2_parts], "鉤子2")

    SB = (710, 1250, 1040, 1310)
    d.rounded_rectangle(SB, 30, fill=BLUE)
    pg.reg("右滑框", "page", SB)
    txt(pg, (875, 1280), "右滑看變化 ›››", 32, 700, WHITE, "右滑字", "右滑框", "mm")

    issues = []
    for nm, _p, b in pg.boxes:
        if nm in ("鉤子1", "鉤子2") and b[2] > 1040:
            issues.append(f"{nm} 超出右邊界 {b}")
        if nm.startswith("圖示"):
            s = b[2] - b[0]
            need = ACT_TILE if int(nm[2:]) == act else OFF_TILE
            if s < need - 1:
                issues.append(f"{nm} 尺寸 {s} < {need}")
    return pg, issues


def compare():
    a = Image.open(HERE / "cover_v6" / "ep1_cover.jpg").convert("RGB")
    b = Image.open(OUT / "ep1_cover.jpg").convert("RGB")
    w = 420
    h = int(1350 * w / 1080)
    a, b = a.resize((w, h), Image.LANCZOS), b.resize((w, h), Image.LANCZOS)
    im = Image.new("RGB", (w * 2 + 60, h + 80), WHITE)
    im.paste(a, (20, 60))
    im.paste(b, (w + 40, 60))
    dd = ImageDraw.Draw(im)
    dd.text((20 + w // 2, 30), "v6（圖示 112／76）", font=F(28, 900), fill=INK, anchor="mm")
    dd.text((w + 40 + w // 2, 30), "v7（圖示 176／112）", font=F(28, 900), fill=ORANGE_D, anchor="mm")
    im.save(OUT / "icon_size_compare_ep1.jpg", quality=92)


def main():
    _ensure_fonts()
    OUT.mkdir(parents=True, exist_ok=True)
    for n, h1, h2, era, hero in EPS:
        pg, extra = build(n, h1, h2, era, hero)
        issues = check(pg) + extra
        pg.save(OUT / f"ep{n}_cover.jpg")
        print(f"ep{n}", "重疊與邊界檢查：", "通過" if not issues else issues)
    compare()


if __name__ == "__main__":
    main()
