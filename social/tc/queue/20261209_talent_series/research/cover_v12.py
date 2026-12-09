"""封面 v12：Andy 說 v8 標題醜且沒置中 → 回 v6 骨架（EP 章＋四階段軌道＋鉤子在下＋右滑卡在右下角→此版右滑卡置中），
重新規劃 1350 高的垂直分配、全部以 x=540 為中軸置中（以墨跡像素量測，誤差 ≤2px）。
A 案：EP 章置中在系列名上方（兩側細線）。B 案：EP 章置中在鉤子問句上方（兩側細線），系列名下加橘色短線。
圖示處理沿用 cover_v11（非當篇灰色）。規格見 cover_v12_plan.md。
執行：python3 social/tc/queue/20261209_talent_series/research/cover_v12.py  輸出：research/cover_v12/
"""
from __future__ import annotations

import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

from PIL import Image, ImageDraw

import cover_v5 as v5
import cover_v9 as v9
import cover_v10 as v10
import cover_v11 as v11
from carousel_kit import BLUE, F, INK, LINE, ORANGE, ORANGE_D, SUB, WHITE, Page, _ensure_fonts, check

OUT = HERE / "cover_v12"
CX = 540
BG, DOWN_L = v5.BG, v5.DOWN_L
SERIES = "近年台灣科技發展"
TITLE_SZ, TITLE_SP = 88, 8          # 系列名字級與字距
HOOK_SZ, HOOK_LH = 60, 74
CHIP_H, EP_SZ, SL_SZ = 72, 56, 36
ACT_TILE, ACT_IMG, OFF_TILE, OFF_IMG = 330, 318, 184, 172
AW, NW, GAP = 364, 200, 12
AH, NH = 404, 290
CARD_H = 220

# 兩案垂直座標（px，1350 高）
LAYOUT = {
    "A": dict(chip_top=144, title_base=312, rule=None, card_top=338, hook_base=1112),
    "B": dict(chip_top=None, title_base=226, rule=(250, 256), card_top=276, hook_base=1130),
}


def centered_runs(pg, y_base, parts, name, sp=0, parent="page"):
    """一行多色字，以墨跡左右緣置中於 x=540；parts=[(字, font, 色)]；sp=字距（每字之間加）。"""
    d = pg.d
    items = []
    for s, f, c in parts:
        for ch in s:
            items.append((ch, f, c))
    def lay(x0):
        pos, x = [], x0
        for ch, f, c in items:
            pos.append(x)
            x += d.textlength(ch, font=f) + sp
        return pos
    pos = lay(0)
    L = pos[0] + d.textbbox((0, 0), items[0][0], font=items[0][1], anchor="ls")[0]
    R = pos[-1] + d.textbbox((0, 0), items[-1][0], font=items[-1][1], anchor="ls")[2]
    off = CX - (L + R) / 2
    top, bot = 10**9, -1
    for (ch, f, c), x in zip(items, pos):
        bb = d.textbbox((x + off, y_base), ch, font=f, anchor="ls")
        d.text((x + off, y_base), ch, font=f, fill=c, anchor="ls")
        top, bot = min(top, bb[1]), max(bot, bb[3])
    box = (L + off, top, R + off, bot)
    pg.reg(name, parent, box)
    return box


def chip(pg, top, n, flank=True):
    d = pg.d
    fe, fs = F(EP_SZ, 900), F(SL_SZ, 900)
    w1, w2 = d.textlength(f"EP{n}", font=fe), d.textlength("/4", font=fs)
    gap = 12
    tw = w1 + gap + w2
    cw = tw + 80
    x0, x1 = CX - cw / 2, CX + cw / 2
    box = (x0, top, x1, top + CHIP_H)
    d.rounded_rectangle(box, CHIP_H // 2, fill=ORANGE)
    pg.reg("EP章", "page", box)
    cy = top + CHIP_H / 2
    sx = CX - tw / 2
    pg.text((sx, cy), f"EP{n}", fe, WHITE, "EP字", "EP章", "lm")
    pg.text((sx + w1 + gap, cy + 6), "/4", fs, (255, 237, 205), "進度字", "EP章", "lm")
    if flank:  # 兩側細線，左右各從 40／1040 到章外 28px
        for nm, a, b in (("章線左", 40, x0 - 28), ("章線右", x1 + 28, 1040)):
            ln = (a, cy - 2, b, cy + 2)
            d.rounded_rectangle(ln, 2, fill=(176, 188, 206))
            pg.reg(nm, "page", ln)
    return box


def build(n, h1, h2, era, hero, variant):
    L = LAYOUT[variant]
    pg = Page(1, 1)
    d = pg.d
    act = n - 1
    txt = v5.txt
    # ---- 頁首列下：EP 章（A）／系列名 ----
    if variant == "A":
        chip(pg, L["chip_top"], n)
    centered_runs(pg, L["title_base"], [(SERIES, F(TITLE_SZ, 900), INK)], "系列名", sp=TITLE_SP)
    if L["rule"]:
        r = (CX - 60, L["rule"][0], CX + 60, L["rule"][1])
        d.rounded_rectangle(r, 3, fill=ORANGE)
        pg.reg("系列名線", "page", r)
    # ---- 數字卡 ----
    ct = L["card_top"]
    HB = (40, ct, 1040, ct + CARD_H)
    d.rounded_rectangle(HB, 28, fill=WHITE, outline=LINE, width=3)
    pg.reg("數字卡", "page", HB)
    cap, big, bsize, sub = hero
    txt(pg, (CX, ct + 28), cap, 32, 700, SUB, "數字上註", "數字卡", "mm")
    pg.text((CX, ct + 108), big, F(108, 900), BLUE, "英雄數字", "數字卡", anchor="mm")
    txt(pg, (CX, ct + 192), sub, 32, 900, INK, "數字說明", "數字卡", "mm")
    # ---- 階段軌道 ----
    ytop = ct + CARD_H + 16
    yc = ytop + AH / 2
    xs, ws, x = [], [], 40
    for i in range(4):
        w_ = AW if i == act else NW
        xs.append(x); ws.append(w_); x += w_ + GAP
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
            v11.tile(pg, v9.IMGS[i], cx, y0 + 62 + ACT_TILE / 2, ACT_TILE, ACT_IMG, name, f"圖示{i}")
        else:
            d.rounded_rectangle(box, 24, fill=DOWN_L)
            pg.reg(name, "page", box)
            v11.tile(pg, v9.IMGS[i], cx, y0 + 14 + OFF_TILE / 2, OFF_TILE, OFF_IMG, name, f"圖示{i}", outline=True)
            txt(pg, (cx, y0 + 14 + OFF_TILE + 26), v5.YEARS[i], 30, 900, v11.TEXT_GREY, f"年{i}", name, "mm")
            txt(pg, (cx, y0 + 14 + OFF_TILE + 60), v5.LABELS[i], 30, 700, v11.TEXT_GREY, f"名{i}", name, "mm")
    by0 = ytop + AH + 12
    for i in range(4):
        col = v5.ERA_COL[i][0] if i <= act else LINE
        seg = (xs[i], by0, xs[i] + ws[i], by0 + 14)
        d.rounded_rectangle(seg, 9, fill=col)
        pg.reg(f"進度{i}", "page", seg)
    acx = xs[act] + ws[act] / 2
    ay = by0 + 14 + 6
    d.polygon([(acx - 20, ay + 20), (acx + 20, ay + 20), (acx, ay)], fill=ORANGE)
    pg.reg("當篇箭頭", "page", (acx - 20, ay, acx + 20, ay + 20))
    # ---- B 案：EP 章在鉤子上 ----
    if variant == "B":
        chip(pg, ay + 20 + 20, n)
    # ---- 鉤子（置中）----
    fh = F(HOOK_SZ, 900)
    centered_runs(pg, L["hook_base"], [(h1, fh, INK)], "鉤子1")
    centered_runs(pg, L["hook_base"] + HOOK_LH, [(s, fh, ORANGE_D if hot else INK) for s, hot in h2], "鉤子2")
    # ---- 右滑卡（置中）----
    SB = (CX - 165, 1250, CX + 165, 1310)
    d.rounded_rectangle(SB, 30, fill=BLUE)
    pg.reg("右滑框", "page", SB)
    txt(pg, (CX, 1280), "右滑看變化 ›››", 32, 700, WHITE, "右滑字", "右滑框", "mm")
    return pg, []


def ink_center(im, y0, y1, x0, x1, bg, thr=40):
    """量 [y0,y1)×[x0,x1) 內與背景色差>thr 的像素左右緣，回傳 (左, 右, 中心)。"""
    px = im.load()
    xs = [x for x in range(x0, x1) for y in range(int(y0), int(y1))
          if sum(abs(px[x, y][k] - bg[k]) for k in range(3)) > thr]
    if not xs:
        return None
    return min(xs), max(xs), (min(xs) + max(xs)) / 2


def verify(pg, tag):
    """置中誤差：以 pg.boxes 取各元素 y 範圍，在對應背景下掃墨跡。"""
    bx = {nm: b for nm, _p, b in pg.boxes}
    out = []
    jobs = [("系列名", BG, 0, 1080), ("鉤子1", BG, 0, 1080), ("鉤子2", BG, 0, 1080),
            ("EP章", BG, 0, 1080), ("右滑框", BG, 0, 1080),
            ("數字上註", WHITE, 60, 1020), ("英雄數字", WHITE, 60, 1020), ("數字說明", WHITE, 60, 1020)]
    for nm, bg, xa, xb in jobs:
        if nm not in bx:
            continue
        b = bx[nm]
        r = ink_center(pg.im, b[1] - 1, b[3] + 2, xa, xb, bg)
        out.append((nm, r[0], r[1], r[2], r[2] - CX))
    return out


def main():
    _ensure_fonts()
    OUT.mkdir(parents=True, exist_ok=True)
    eps = {n: (n, h1, h2, era, hero) for n, h1, h2, era, hero in v10.EPS}
    worst = 0
    for v in ("A", "B"):
        for n in (1, 4):
            pg, extra = build(*eps[n], v)
            issues = check(pg) + extra
            for nm, _p, b in pg.boxes:
                if nm in ("鉤子1", "鉤子2", "系列名") and (b[0] < 40 or b[2] > 1040):
                    issues.append(f"{nm} 超出 40～1040：{b}")
            pg.save(OUT / f"ep{n}_{v}.jpg")
            pg.im = Image.open(OUT / f"ep{n}_{v}.jpg").convert("RGB")
            print(f"ep{n}_{v} 重疊與邊界檢查：", "通過" if not issues else issues)
            for nm, l, r, c, e in verify(pg, f"ep{n}_{v}"):
                worst = max(worst, abs(e))
                print(f"   {nm:6s} 墨跡 {l}～{r} 中心 {c:.1f} 偏差 {e:+.1f}")
            bx = {nm: b for nm, _p, b in pg.boxes}
            print("   垂直：", {k: (bx[k][1], bx[k][3]) for k in ("EP章", "系列名", "數字卡", "圖塊%d" % (n - 1), "當篇箭頭", "鉤子1", "鉤子2", "右滑框") if k in bx})
    print("最大置中偏差 px：", worst)
    compare()


def compare():
    items = [("v8 舊（被嫌醜）", HERE / "cover_v8" / "ep1_cover.jpg"), ("v11 現行", HERE / "cover_v11" / "ep1_cover.jpg"),
             ("v12 A 章在上", OUT / "ep1_A.jpg"), ("v12 B 章在鉤子上", OUT / "ep1_B.jpg")]
    w = 300
    h = int(1350 * w / 1080)
    im = Image.new("RGB", (len(items) * (w + 20) + 20, h + 70), WHITE)
    dd = ImageDraw.Draw(im)
    for i, (lab, p) in enumerate(items):
        x = 20 + i * (w + 20)
        im.paste(Image.open(p).convert("RGB").resize((w, h), Image.LANCZOS), (x, 60))
        dd.text((x + w // 2, 30), lab, font=F(26, 900), fill=INK, anchor="mm")
    im.save(OUT / "compare_ep1.jpg", quality=92)


if __name__ == "__main__":
    main()
