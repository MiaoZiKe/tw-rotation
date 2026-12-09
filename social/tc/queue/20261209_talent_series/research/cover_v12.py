"""封面 v12：回到 v5／v6 骨架（EP 章在上、四階段軌道、鉤子在下、右滑卡右下），重做上方標題區並全部置中。
Andy（看 v8）：「上方標題好醜，且沒有置中。回到原本這版本，但需要將版面調整適當比例」。
規格見 research/cover_v12_plan.md。兩案：
  A＝EP 章置中堆疊在系列名上方；B＝EP 章置中在鉤子問句上方一行。
沿用 v11：非當篇圖示灰 RGB(165,175,190)、當篇 318／非當篇 172 圖示、藍底橘邊。
垂直位置由 layout() 依「固定高度＋彈性間距」計算，四篇共用同一套座標（以四篇鉤子聯集量高）。
執行：python3 social/tc/queue/20261209_talent_series/research/cover_v12.py
輸出：research/cover_v12/ep1_A.jpg ep1_B.jpg ep4_A.jpg ep4_B.jpg compare_ep1.jpg
"""
from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw

import cover_v5 as v5
import cover_v10 as v10
import cover_v11 as v11
from carousel_kit import BLUE, F, INK, LINE, ORANGE, ORANGE_D, SUB, WHITE, Page, _ensure_fonts, check

HERE = Path(__file__).resolve().parent
OUT = HERE / "cover_v12"
W, H, CX = 1080, 1350, 540
BG, DOWN_L = v5.BG, v5.DOWN_L
IMGS = v11.v9.IMGS
TEXT_GREY = v11.TEXT_GREY
LINE_BLUE = (147, 197, 253)      # 標題兩側細線（藍階淺）
CHIP_SUB = (255, 237, 205)       # 「/4」淡橘白

# ---- 字級表（全部 ≥30）----
T_SIZE, T_WT, T_TRACK = 84, 900, 12       # 系列名：84、字重 900、字距 +12
EP_SIZE, EP_SUB = 60, 38                  # EP 章：「EP1」60、「/4」38
HOOK = 60                                 # 鉤子兩行
HOOK_LEAD = 80                            # 鉤子行距（基線差）
CAP, BIG, SUBT = 32, 108, 32              # 數字卡：上註、大數字、說明
ACT_LBL, OFF_LBL = 36, 30                 # 軌道：當篇年名、非當篇年／名
SWIPE = 32

# ---- 固定尺寸 ----
CHIP_H = 72
CARD_H = 216
GLOW = 16
AH, NH = 404, 290                         # 當篇圖塊高、非當篇圖塊高
AW, NW, GAP = 364, 200, 12                # 364+3×200+3×12＝1000 → 40～1040，中心 540
ACT_TILE, ACT_IMG, OFF_TILE, OFF_IMG = 330, 318, 184, 172
BAR_H, ARROW_H = 14, 20
SWIPE_BOX = (724, 1262, 1040, 1318)       # 右滑卡（右下角，底邊留 32）


def ink(d, xy, parts, track=0):
    """回傳 [(字, 字型, 色, x)] 與墨跡外框（以基線 xy 為準；track＝字距，逐字排）。"""
    x, y = xy
    out, box = [], [10**9, 10**9, -10**9, -10**9]
    for s, f, col in parts:
        chars = list(s) if track else [s]
        for ch in chars:
            bb = d.textbbox((x, y), ch, font=f, anchor="ls")
            box = [min(box[0], bb[0]), min(box[1], bb[1]), max(box[2], bb[2]), max(box[3], bb[3])]
            out.append((ch, f, col, x))
            x += d.textlength(ch, font=f) + track
    return out, box


def ctext(pg, top, parts, name, track=0, parent="page"):
    """墨跡水平置中於 x=540、墨跡上緣＝top。回傳登記框。"""
    d = pg.d
    _, b = ink(d, (0, 0), parts, track)
    dx, dy = CX - (b[0] + b[2]) / 2, top - b[1]
    seq, b2 = ink(d, (dx, dy), parts, track)
    for ch, f, col, x in seq:
        d.text((x, dy), ch, font=f, fill=col, anchor="ls")
    pg.reg(name, parent, b2)
    return b2


def ink_h(parts, track=0):
    d = ImageDraw.Draw(Image.new("RGB", (10, 10)))
    _, b = ink(d, (0, 0), parts, track)
    return b[3] - b[1]


def title_parts():
    return [(v11.v9.SERIES, F(T_SIZE, T_WT), INK)]


def hook_parts(h1, h2):
    l1 = [(h1, F(HOOK, 900), INK)]
    l2 = [(s, F(HOOK, 900), ORANGE_D if hot else INK) for s, hot in h2]
    return l1, l2


def hook_block():
    """四篇鉤子聯集：回傳（第 1 行墨跡上緣到基線的距離最大值, 區塊總高）。"""
    d = ImageDraw.Draw(Image.new("RGB", (10, 10)))
    asc1, below2 = 0, 0
    for _n, h1, h2, _e, _h in v10.EPS:
        l1, l2 = hook_parts(h1, h2)
        _, b1 = ink(d, (0, 0), l1)
        _, b2 = ink(d, (0, HOOK_LEAD), l2)
        asc1 = max(asc1, -b1[1])
        below2 = max(below2, b2[3])
    return asc1, asc1 + below2


def layout(case):
    """固定元件高度＋彈性間距。彈性間距均分剩餘高度（每段至少 16）。回傳 {元件: (上, 下)} 與分配表。"""
    title_h = ink_h(title_parts(), T_TRACK)
    asc1, hook_h = hook_block()
    track_h = AH + 2 * GLOW
    under = 8 + BAR_H + 6 + ARROW_H          # 光暈下緣→進度條→箭頭（固定，緊貼軌道）
    if case == "A":
        seq = [("頁首", 128, None), ("g", 0, "flex"), ("EP章", CHIP_H, None), ("g", 16, None),
               ("系列名", title_h, None), ("g", 0, "flex"), ("數字卡", CARD_H, None), ("g", 0, "flex"),
               ("階段軌道", track_h, None), ("進度條＋箭頭", under, None), ("g", 0, "flex"),
               ("鉤子", hook_h, None), ("g", 0, "flex"), ("右滑卡", 56, None), ("底邊", 32, None)]
    else:
        seq = [("頁首", 128, None), ("g", 0, "flex"), ("系列名", title_h, None), ("g", 0, "flex"),
               ("數字卡", CARD_H, None), ("g", 0, "flex"), ("階段軌道", track_h, None),
               ("進度條＋箭頭", under, None), ("g", 0, "flex"), ("EP章", CHIP_H, None), ("g", 18, None),
               ("鉤子", hook_h, None), ("g", 0, "flex"), ("右滑卡", 56, None), ("底邊", 32, None)]
    fixed = sum(h for _, h, k in seq if k is None)
    nflex = sum(1 for *_, k in seq if k == "flex")
    flex = (H - fixed) / nflex
    assert flex >= 16, f"{case} 案彈性間距 {flex:.1f} < 16，版面太擠"
    pos, y, table = {}, 0.0, []
    for nm, h, k in seq:
        hh = flex if k == "flex" else h
        if nm != "g":
            pos[nm] = (y, y + hh)
        table.append((nm if nm != "g" else "間距", round(y), round(y + hh), round(hh)))
        y += hh
    assert abs(y - H) < 0.5
    # 右滑卡與鉤子：右滑卡固定在 SWIPE_BOX，用來驗算
    assert abs(pos["右滑卡"][0] - SWIPE_BOX[1]) < 1, pos["右滑卡"]
    return pos, table, asc1


def chip(pg, n, top):
    d = pg.d
    fe, fs = F(EP_SIZE, 900), F(EP_SUB, 900)
    parts = [(f"EP{n}", fe, WHITE), (" /4", fs, CHIP_SUB)]
    _, b = ink(d, (0, 0), parts)
    w = (b[2] - b[0]) + 2 * 40
    box = (CX - w / 2, top, CX + w / 2, top + CHIP_H)
    d.rounded_rectangle(box, CHIP_H // 2, fill=ORANGE)
    pg.reg("EP章", "page", box)
    th = b[3] - b[1]
    ctext(pg, top + (CHIP_H - th) / 2, parts, "EP字", parent="EP章")


def title(pg, top):
    b = ctext(pg, top, title_parts(), "系列名", T_TRACK)
    my = (b[1] + b[3]) / 2
    d = pg.d
    for side in (-1, 1):
        inner = (b[0] - 28) if side < 0 else (b[2] + 28)
        outer = inner + side * 64
        x0, x1 = min(inner, outer), max(inner, outer)
        d.rounded_rectangle((x0, my - 2, x1, my + 2), 2, fill=LINE_BLUE)
        dot = outer - side * 0  # 外端小點
        d.ellipse((dot - 5, my - 5, dot + 5, my + 5), fill=BLUE)
        pg.reg("飾線左" if side < 0 else "飾線右", "page", (x0 - 5, my - 5, x1 + 5, my + 5))


def card(pg, top, hero):
    cap, big, _bsize, sub = hero
    box = (40, top, 1040, top + CARD_H)
    pg.d.rounded_rectangle(box, 28, fill=WHITE, outline=LINE, width=3)
    pg.reg("數字卡", "page", box)
    ctext(pg, top + 20, [(cap, F(CAP, 700), SUB)], "數字上註", parent="數字卡")
    hb = ink_h([(big, F(BIG, 900), BLUE)])
    ctext(pg, top + CARD_H / 2 - hb / 2 + 2, [(big, F(BIG, 900), BLUE)], "英雄數字", parent="數字卡")
    sh = ink_h([(sub, F(SUBT, 900), INK)])
    ctext(pg, top + CARD_H - 20 - sh, [(sub, F(SUBT, 900), INK)], "數字說明", parent="數字卡")


def track(pg, n, gtop):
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
    for off, t in [(16, 0.82), (11, 0.62), (6, 0.38)]:
        d.rounded_rectangle((ax0 - off, ytop - off, ax0 + AW + off, ytop + AH + off), 28 + off,
                            fill=v5.blend(ORANGE, BG, t))
    for i in range(4):
        w_, x0, isA = ws[i], xs[i], i == act
        h = AH if isA else NH
        y0 = ytop if isA else yc - NH / 2
        box = (x0, y0, x0 + w_, y0 + h)
        cx = x0 + w_ / 2
        nm = f"圖塊{i}"
        if isA:
            d.rounded_rectangle(box, 28, fill=ORANGE)
            d.rounded_rectangle((x0 + 8, y0 + 8, x0 + w_ - 8, y0 + h - 8), 22, fill=BLUE)
            pg.reg(nm, "page", box)
            txt(pg, (cx, y0 + 32), f"{v5.YEARS[i]} {v5.LABELS[i]}", ACT_LBL, 900, WHITE, f"年名{i}", nm, "mm")
            v11.tile(pg, IMGS[i], cx, y0 + 58 + ACT_TILE / 2, ACT_TILE, ACT_IMG, nm, f"圖示{i}")
        else:
            d.rounded_rectangle(box, 24, fill=DOWN_L)
            pg.reg(nm, "page", box)
            v11.tile(pg, IMGS[i], cx, y0 + 14 + OFF_TILE / 2, OFF_TILE, OFF_IMG, nm, f"圖示{i}", outline=True)
            txt(pg, (cx, y0 + 14 + OFF_TILE + 26), v5.YEARS[i], OFF_LBL, 900, TEXT_GREY, f"年{i}", nm, "mm")
            txt(pg, (cx, y0 + 14 + OFF_TILE + 60), v5.LABELS[i], OFF_LBL, 700, TEXT_GREY, f"名{i}", nm, "mm")
    pg.reg("軌道列", "row", (40, ytop, 1040, ytop + AH))
    by0 = ytop + AH + GLOW + 8
    for i in range(4):
        col = v5.ERA_COL[i][0] if i <= act else LINE
        seg = (xs[i], by0, xs[i] + ws[i], by0 + BAR_H)
        d.rounded_rectangle(seg, 7, fill=col)
        pg.reg(f"進度{i}", "page", seg)
    acx = xs[act] + ws[act] / 2
    a0 = by0 + BAR_H + 6
    d.polygon([(acx - 20, a0 + ARROW_H), (acx + 20, a0 + ARROW_H), (acx, a0)], fill=ORANGE)
    pg.reg("當篇箭頭", "page", (acx - 20, a0, acx + 20, a0 + ARROW_H))


def build(case, n, h1, h2, era, hero):
    pos, _table, asc1 = layout(case)
    pg = Page(1, 1)
    chip(pg, n, pos["EP章"][0])
    title(pg, pos["系列名"][0])
    card(pg, pos["數字卡"][0], hero)
    track(pg, n, pos["階段軌道"][0])
    l1, l2 = hook_parts(h1, h2)
    # 第 1 行基線＝鉤子區塊頂＋四篇最大上伸；第 2 行基線＋行距。逐行墨跡置中。
    base1 = pos["鉤子"][0] + asc1
    for i, parts in enumerate((l1, l2)):
        _, b = ink(pg.d, (0, base1 + i * HOOK_LEAD), parts)
        ctext(pg, b[1], parts, f"鉤子{i + 1}")
    d = pg.d
    d.rounded_rectangle(SWIPE_BOX, 30, fill=BLUE)
    pg.reg("右滑框", "page", SWIPE_BOX)
    v5.txt(pg, ((SWIPE_BOX[0] + SWIPE_BOX[2]) / 2, (SWIPE_BOX[1] + SWIPE_BOX[3]) / 2), "右滑看變化 ›››",
           SWIPE, 700, WHITE, "右滑字", "右滑框", "mm")
    return pg


CENTERED = ["EP章", "EP字", "系列名", "數字卡", "數字上註", "英雄數字", "數字說明", "軌道列", "鉤子1", "鉤子2"]


def audit(pg, act):
    issues = [i for i in check(pg) if "軌道列" not in i]
    bx = {nm: b for nm, _p, b in pg.boxes}
    cen = {}
    for nm in CENTERED:
        b = bx[nm]
        e = (b[0] + b[2]) / 2 - CX
        cen[nm] = e
        if abs(e) > 2:
            issues.append(f"{nm} 置中誤差 {e:+.1f}px")
    # 飾線左右對稱
    l, r = bx["飾線左"], bx["飾線右"]
    if abs((CX - l[0]) - (r[2] - CX)) > 2:
        issues.append("飾線左右不對稱")
    for nm in ("鉤子1", "鉤子2", "系列名"):
        if bx[nm][0] < 40 or bx[nm][2] > 1040:
            issues.append(f"{nm} 超出左右安全邊 {bx[nm]}")
    # 鉤子第 2 行與右滑卡至少 16、與箭頭至少 16
    names = [nm for nm, *_ in pg.boxes]
    pairs = [("鉤子2", "右滑框"), ("當篇箭頭", "鉤子1"), ("當篇箭頭", "EP章"), ("EP章", "鉤子1"),
             ("EP章", "系列名"), ("系列名", "數字卡"), ("header", "EP章"), ("header", "系列名")]
    for a, b in pairs:
        if a in names and b in names:
            A, B = bx[a], bx[b]
            gx = max(B[0] - A[2], A[0] - B[2])
            gy = max(B[1] - A[3], A[1] - B[3])
            if max(gx, gy) < 16:
                issues.append(f"{a} 與 {b} 間距 {max(gx, gy)} < 16")
    s = bx[f"圖示{act}"]
    if s[2] - s[0] < ACT_TILE - 1:
        issues.append("當篇圖示過小")
    return issues, cen


def compare():
    w = 300
    h = int(H * w / W)
    srcs = [("v8（被嫌醜）", HERE / "cover_v8" / "ep1_cover.jpg"), ("v11（最新）", HERE / "cover_v11" / "ep1_cover.jpg"),
            ("v12 A 案", OUT / "ep1_A.jpg"), ("v12 B 案", OUT / "ep1_B.jpg")]
    pad, top = 24, 70
    im = Image.new("RGB", (pad + len(srcs) * (w + pad), h + top + pad), WHITE)
    dd = ImageDraw.Draw(im)
    for i, (lb, p) in enumerate(srcs):
        x = pad + i * (w + pad)
        im.paste(Image.open(p).convert("RGB").resize((w, h), Image.LANCZOS), (x, top))
        dd.rectangle((x - 1, top - 1, x + w, top + h), outline=LINE)
        dd.text((x + w / 2, top / 2), lb, font=F(30, 900), fill=ORANGE_D if "v12" in lb else INK, anchor="mm")
    im.save(OUT / "compare_ep1.jpg", quality=92)


def main():
    _ensure_fonts()
    OUT.mkdir(parents=True, exist_ok=True)
    for case in ("A", "B"):
        _pos, table, _ = layout(case)
        print(f"== {case} 案垂直分配（名稱, 上, 下, 高）==")
        for row in table:
            print("  ", row)
    for n, h1, h2, era, hero in v10.EPS:
        if n not in (1, 4):
            continue
        for case in ("A", "B"):
            pg = build(case, n, h1, h2, era, hero)
            issues, cen = audit(pg, n - 1)
            pg.save(OUT / f"ep{n}_{case}.jpg")
            print(f"ep{n}_{case}", "檢查：", "通過" if not issues else issues)
            print("   置中誤差：", {k: round(v, 1) for k, v in cen.items()})
    compare()


if __name__ == "__main__":
    main()
