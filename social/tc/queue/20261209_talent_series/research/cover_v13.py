"""封面 v13：以 v12 A 案為基礎，用「3 秒閱讀路徑」重排視覺層級。
Andy（看 v12 A）：「中間的 LOGO 有點太吸引目光，導致文字部分會忽略。重新評估所有圖片、字體和排版，以 3 秒吸引人為目標。」
規格見 research/cover_v13_plan.md。
  第一眼＝鉤子問句（上移到標題下方、字級 60→76、關鍵字橘色加淡橘底線）
  第二眼＝大數字（數字卡緊接鉤子）
  第三眼＝階段軌道與系列名（當篇圖示 318→224、改「藍底白圖」去掉大黑塊；EP 章縮小輔助）
四篇共用同一套座標（鉤子高度取四篇聯集）。
執行：python3 social/tc/queue/20261209_talent_series/research/cover_v13.py
輸出：research/cover_v13/ep1_cover.jpg～ep4_cover.jpg、compare_ep1.jpg、blur/（3 秒模糊測試）
"""
from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageOps

import cover_v5 as v5
import cover_v10 as v10
import cover_v11 as v11
import cover_v12 as v12
from carousel_kit import BLUE, F, INK, LINE, ORANGE, ORANGE_D, SUB, WHITE, Page, _ensure_fonts, check

HERE = Path(__file__).resolve().parent
OUT = HERE / "cover_v13"
W, H, CX = 1080, 1350, 540
BG, DOWN_L = v5.BG, v5.DOWN_L
IMGS = v11.v9.IMGS
BLUE_D = (29, 78, 160)
LINE_BLUE = v12.LINE_BLUE
CHIP_SUB = v12.CHIP_SUB
MARK = (255, 222, 173)            # 鉤子關鍵字淡橘底線
ICON_GREY = (150, 162, 180)       # 非當篇圖示（比 v11 的 165,175,190 深一階，縮小後仍認得出）
TEXT_GREY = (128, 141, 160)       # 非當篇年／名
ink, ink_h = v12.ink, v12.ink_h
OUTLINE = {"dot_hi_andy.png"}       # 當篇時改線框的圖示（AI Agent 實心圓）

# ---- 字級表（全部 ≥30）----
T_SIZE, T_WT, T_TRACK = 56, 900, 10       # 系列名：84→56，藍深色，退為第三眼
EP_SIZE, EP_SUB = 44, 30                  # EP 章：60/38→44/30
HOOK, HOOK_LEAD = 74, 96                  # 鉤子：60→74，行距 96
CAP, BIG, SUBT = 32, 116, 30              # 數字卡：上註、大數字 108→116、說明
UNIT = 64                                 # 大數字後的中文單位（第 2 篇「億美元」）
ACT_LBL, OFF_LBL = 32, 30
SWIPE = 32

# ---- 固定尺寸 ----
CHIP_H = 58
CARD_H = 252
GLOW = 10
AW, NW, GAP = 304, 220, 12                # 304+3×220+3×12＝1000 → 40～1040
ACT_TILE, ACT_IMG = 232, 204              # 當篇圖示 318→204（框 232）
OFF_TILE, OFF_IMG = 164, 152              # 非當篇圖示 172→152
AH = 56 + ACT_TILE + 18                   # 當篇圖塊高 306
NH = 12 + OFF_TILE + 84                   # 非當篇圖塊高 260
BAR_H, ARROW_H = 12, 18
SWIPE_BOX = v12.SWIPE_BOX


def title_parts():
    return [(v11.v9.SERIES, F(T_SIZE, T_WT), BLUE_D)]


def hook_parts(h1, h2):
    l1 = [(h1, F(HOOK, 900), INK, False)]
    l2 = [(s, F(HOOK, 900), ORANGE_D if hot else INK, hot) for s, hot in h2]
    return l1, l2


def hook_block():
    d = ImageDraw.Draw(Image.new("RGB", (10, 10)))
    asc1, below2 = 0, 0
    for _n, h1, h2, _e, _h in v10.EPS:
        l1, l2 = hook_parts(h1, h2)
        _, b1 = ink(d, (0, 0), [p[:3] for p in l1])
        _, b2 = ink(d, (0, HOOK_LEAD), [p[:3] for p in l2])
        asc1 = max(asc1, -b1[1])
        below2 = max(below2, b2[3] + 10)      # +10：關鍵字底線
    return asc1, asc1 + below2


def layout():
    title_h = ink_h(title_parts(), T_TRACK)
    asc1, hook_h = hook_block()
    track_h = AH + 2 * GLOW
    under = 8 + BAR_H + 6 + ARROW_H
    # 彈性間距加權：鉤子上方、鉤子與數字卡之間給較多呼吸（w＝權重）
    seq = [("頁首", 128, None), ("g", 0, 1.0), ("EP章", CHIP_H, None), ("g", 12, None),
           ("系列名", title_h, None), ("g", 0, 1.3), ("鉤子", hook_h, None), ("g", 0, 1.1),
           ("數字卡", CARD_H, None), ("g", 0, 1.1), ("階段軌道", track_h, None),
           ("進度條＋箭頭", under, None), ("g", 0, 0.9), ("右滑卡", 56, None), ("底邊", 32, None)]
    fixed = sum(h for _, h, k in seq if k is None)
    wsum = sum(k for *_, k in seq if k)
    unit = (H - fixed) / wsum
    assert unit * 0.9 >= 20, f"彈性間距 {unit:.1f} 太小"
    pos, y, table = {}, 0.0, []
    for nm, h, k in seq:
        hh = unit * k if k else h
        if nm != "g":
            pos[nm] = (y, y + hh)
        table.append((nm if nm != "g" else "間距", round(y), round(y + hh), round(hh)))
        y += hh
    assert abs(y - H) < 0.5
    assert abs(pos["右滑卡"][0] - SWIPE_BOX[1]) < 1, pos["右滑卡"]
    return pos, table, asc1


def chip(pg, n, top):
    d = pg.d
    parts = [(f"EP{n}", F(EP_SIZE, 900), WHITE), (" /4", F(EP_SUB, 900), CHIP_SUB)]
    _, b = ink(d, (0, 0), parts)
    w = (b[2] - b[0]) + 2 * 30
    box = (CX - w / 2, top, CX + w / 2, top + CHIP_H)
    d.rounded_rectangle(box, CHIP_H // 2, fill=ORANGE)
    pg.reg("EP章", "page", box)
    v12.ctext(pg, top + (CHIP_H - (b[3] - b[1])) / 2, parts, "EP字", parent="EP章")


def title(pg, top):
    b = v12.ctext(pg, top, title_parts(), "系列名", T_TRACK)
    my = (b[1] + b[3]) / 2
    for side in (-1, 1):
        inner = (b[0] - 22) if side < 0 else (b[2] + 22)
        outer = inner + side * 52
        x0, x1 = min(inner, outer), max(inner, outer)
        pg.d.rounded_rectangle((x0, my - 2, x1, my + 2), 2, fill=LINE_BLUE)
        pg.d.ellipse((outer - 4, my - 4, outer + 4, my + 4), fill=BLUE)
        pg.reg("飾線左" if side < 0 else "飾線右", "page", (x0 - 4, my - 4, x1 + 4, my + 4))


def hook_line(pg, base, parts, name):
    """一行鉤子：墨跡置中；hot 段先畫淡橘底線（字的下 30%），再畫字。"""
    d = pg.d
    plain = [p[:3] for p in parts]
    _, b = ink(d, (0, base), plain)
    dx = CX - (b[0] + b[2]) / 2
    seq, b2 = ink(d, (dx, base), plain)
    # 每字對應 hot
    flags = []
    for s, _f, _c, hot in parts:
        flags += [hot] * 1          # ink() 在 track=0 時整段為一個單位
    for (s, f, _c, x), hot in zip(seq, flags):
        if hot:
            bb = d.textbbox((x, base), s, font=f, anchor="ls")
            h = bb[3] - bb[1]
            mk = (bb[0] - 4, bb[3] - h * 0.30, bb[2] + 2, bb[3] + 8)
            d.rounded_rectangle(mk, 8, fill=MARK)
            pg.reg(f"{name}底線", "marker", mk)
    for s, f, c, x in seq:
        d.text((x, base), s, font=f, fill=c, anchor="ls")
    box = (min(b2[0], b2[0]), b2[1], b2[2], b2[3] + (8 if any(flags) else 0))
    pg.reg(name, "page", box)
    return box


def card(pg, top, hero):
    cap, big, _bsize, sub = hero
    box = (40, top, 1040, top + CARD_H)
    pg.d.rounded_rectangle(box, 28, fill=WHITE, outline=LINE, width=3)
    pg.reg("數字卡", "page", box)
    v12.ctext(pg, top + 22, [(cap, F(CAP, 700), SUB)], "數字上註", parent="數字卡")
    ch = ink_h([(cap, F(CAP, 700), SUB)])
    sh = ink_h([(sub, F(SUBT, 700), SUB)])
    st = top + CARD_H - 22 - sh
    sb = v12.ctext(pg, st, [(sub, F(SUBT, 700), SUB)], "數字說明", parent="數字卡")
    # 大數字墨跡垂直置中於「上註底～說明頂」之間
    # 數字後的中文單位（如「億美元」）縮到 UNIT 級，避免整塊藍字壓過鉤子
    fb = F(BIG, 900)
    num, _sp, unit = big.partition(" ")
    parts = [(num, fb, BLUE)] if not unit or unit[0] in "0123456789→" else [(num, fb, BLUE), (" " + unit, F(UNIT, 900), BLUE)]
    if len(parts) == 1:
        parts = [(big, fb, BLUE)]
    bh = ink_h(parts)
    mid = (top + 22 + ch + sb[1]) / 2
    v12.ctext(pg, mid - bh / 2, parts, "英雄數字", parent="數字卡")


_IC = {}


def white_logo(name, px):
    """當篇：黑→白、白→透明（藍底白圖），回傳 (白圖, 遮罩)。"""
    k = (name, px)
    if k not in _IC:
        g = ImageOps.invert(ImageOps.autocontrast(v5.logo(name, px).convert("L")))
        if name in OUTLINE:   # 實心大面積圖示改線框（外框線寬約 6px），去掉整塊實心
            pad = Image.new("L", (px + 20, px + 20), 0)
            pad.paste(g, (10, 10))
            pad = ImageChops.subtract(pad, pad.filter(ImageFilter.MinFilter(13)))
            g = pad.crop((10, 10, px + 10, px + 10))
        _IC[k] = g
    return _IC[k]


def grey_logo(name, px):
    k = ("g", name, px)
    if k not in _IC:
        g = ImageOps.invert(white_logo(name, px))   # 與當篇同一套線框處理，非當篇也不留灰色實心圓
        _IC[k] = ImageOps.colorize(g, black=ICON_GREY, white=(255, 255, 255)).convert("RGB")
    return _IC[k]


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
    for off, t in [(10, 0.80), (5, 0.50)]:
        d.rounded_rectangle((ax0 - off, ytop - off, ax0 + AW + off, ytop + AH + off), 26 + off,
                            fill=v5.blend(ORANGE, BG, t))
    for i in range(4):
        w_, x0, isA = ws[i], xs[i], i == act
        h = AH if isA else NH
        y0 = ytop if isA else yc - NH / 2
        box = (x0, y0, x0 + w_, y0 + h)
        cx = x0 + w_ / 2
        nm = f"圖塊{i}"
        if isA:
            d.rounded_rectangle(box, 26, fill=ORANGE)
            d.rounded_rectangle((x0 + 7, y0 + 7, x0 + w_ - 7, y0 + h - 7), 20, fill=BLUE)
            pg.reg(nm, "page", box)
            txt(pg, (cx, y0 + 32), f"{v5.YEARS[i]} {v5.LABELS[i]}", ACT_LBL, 900, WHITE, f"年名{i}", nm, "mm")
            # 圖示區：淺一階的藍圓角框，裡面白色圖示（無白底、無黑塊）
            cy = y0 + 56 + ACT_TILE / 2
            tb = (cx - ACT_TILE / 2, cy - ACT_TILE / 2, cx + ACT_TILE / 2, cy + ACT_TILE / 2)
            d.rounded_rectangle(tb, 30, fill=BLUE_D)
            m = white_logo(IMGS[i], ACT_IMG)
            pg.im.paste(WHITE, (int(cx - ACT_IMG / 2), int(cy - ACT_IMG / 2),
                                int(cx - ACT_IMG / 2) + ACT_IMG, int(cy - ACT_IMG / 2) + ACT_IMG), m)
            pg.reg(f"圖示{i}", nm, tb)
        else:
            d.rounded_rectangle(box, 22, fill=DOWN_L)
            pg.reg(nm, "page", box)
            cy = y0 + 12 + OFF_TILE / 2
            tb = (cx - OFF_TILE / 2, cy - OFF_TILE / 2, cx + OFF_TILE / 2, cy + OFF_TILE / 2)
            d.rounded_rectangle(tb, int(OFF_TILE * 0.14), fill=WHITE, outline=(190, 200, 215), width=2)
            mk = Image.new("L", (OFF_IMG, OFF_IMG), 0)
            ImageDraw.Draw(mk).rounded_rectangle((0, 0, OFF_IMG - 1, OFF_IMG - 1), int(OFF_TILE * 0.12), fill=255)
            pg.im.paste(grey_logo(IMGS[i], OFF_IMG), (int(cx - OFF_IMG / 2), int(cy - OFF_IMG / 2)), mk)
            pg.reg(f"圖示{i}", nm, tb)
            txt(pg, (cx, y0 + 12 + OFF_TILE + 24), v5.YEARS[i], OFF_LBL, 900, TEXT_GREY, f"年{i}", nm, "mm")
            txt(pg, (cx, y0 + 12 + OFF_TILE + 60), v5.LABELS[i], OFF_LBL, 700, TEXT_GREY, f"名{i}", nm, "mm")
    pg.reg("軌道列", "row", (40, ytop, 1040, ytop + AH))
    by0 = ytop + AH + GLOW + 8
    for i in range(4):
        col = v5.ERA_COL[i][0] if i <= act else LINE
        seg = (xs[i], by0, xs[i] + ws[i], by0 + BAR_H)
        d.rounded_rectangle(seg, 6, fill=col)
        pg.reg(f"進度{i}", "page", seg)
    acx = xs[act] + ws[act] / 2
    a0 = by0 + BAR_H + 6
    d.polygon([(acx - 18, a0 + ARROW_H), (acx + 18, a0 + ARROW_H), (acx, a0)], fill=ORANGE)
    pg.reg("當篇箭頭", "page", (acx - 18, a0, acx + 18, a0 + ARROW_H))


def build(n, h1, h2, era, hero):
    pos, _t, asc1 = layout()
    pg = Page(1, 1)
    chip(pg, n, pos["EP章"][0])
    title(pg, pos["系列名"][0])
    l1, l2 = hook_parts(h1, h2)
    base1 = pos["鉤子"][0] + asc1
    hook_line(pg, base1, l1, "鉤子1")
    hook_line(pg, base1 + HOOK_LEAD, l2, "鉤子2")
    card(pg, pos["數字卡"][0], hero)
    track(pg, n, pos["階段軌道"][0])
    pg.d.rounded_rectangle(SWIPE_BOX, 30, fill=BLUE)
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
    l, r = bx["飾線左"], bx["飾線右"]
    if abs((CX - l[0]) - (r[2] - CX)) > 2:
        issues.append("飾線左右不對稱")
    for nm in ("鉤子1", "鉤子2", "系列名", "飾線左", "飾線右"):
        if bx[nm][0] < 40 or bx[nm][2] > 1040:
            issues.append(f"{nm} 超出左右安全邊 {bx[nm]}")
    pairs = [("header", "EP章"), ("EP章", "系列名"), ("系列名", "鉤子1"), ("鉤子1", "鉤子2"),
             ("鉤子2", "數字卡"), ("數字卡", "圖塊0"), ("當篇箭頭", "右滑框"), ("進度3", "右滑框")]
    for a, b in pairs:
        A, B = bx[a], bx[b]
        gy = max(B[1] - A[3], A[1] - B[3])
        gx = max(B[0] - A[2], A[0] - B[2])
        if max(gx, gy) < 12:
            issues.append(f"{a} 與 {b} 間距 {max(gx, gy)} < 12")
    # 底線落在鉤子2 框內
    for nm, p, b in pg.boxes:
        if p == "marker" and not (b[1] >= bx["鉤子2"][1] - 1 and b[3] <= bx["鉤子2"][3] + 1):
            issues.append(f"{nm} 超出鉤子2")
    return issues, cen


def blur_test(src, dst):
    im = Image.open(src).convert("RGB")
    im = im.resize((300, int(H * 300 / W)), Image.LANCZOS).filter(ImageFilter.GaussianBlur(2))
    im.save(dst, quality=92)


def compare():
    w = 300
    h = int(H * w / W)
    srcs = [("v12 A 案", HERE / "cover_v12" / "ep1_A.jpg", "第一眼：黑色大 LOGO", INK),
            ("v13", OUT / "ep1_cover.jpg", "第一眼：鉤子問句", ORANGE_D)]
    pad, top = 30, 120
    im = Image.new("RGB", (pad + len(srcs) * (w + pad), h + top + pad), WHITE)
    dd = ImageDraw.Draw(im)
    for i, (lb, p, eye, col) in enumerate(srcs):
        x = pad + i * (w + pad)
        im.paste(Image.open(p).convert("RGB").resize((w, h), Image.LANCZOS), (x, top))
        dd.rectangle((x - 1, top - 1, x + w, top + h), outline=LINE)
        dd.text((x + w / 2, 36), lb, font=F(30, 900), fill=col, anchor="mm")
        dd.text((x + w / 2, 84), eye, font=F(26, 700), fill=col, anchor="mm")
    im.save(OUT / "compare_ep1.jpg", quality=92)


def main():
    _ensure_fonts()
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "blur").mkdir(exist_ok=True)
    _pos, table, _ = layout()
    print("== 垂直分配（名稱, 上, 下, 高）==")
    for row in table:
        print("  ", row)
    for n, h1, h2, era, hero in v10.EPS:
        pg = build(n, h1, h2, era, hero)
        issues, cen = audit(pg, n - 1)
        p = OUT / f"ep{n}_cover.jpg"
        pg.save(p)
        blur_test(p, OUT / "blur" / f"ep{n}_blur300.jpg")
        bx = {nm: b for nm, _p, b in pg.boxes}
        print(f"ep{n}", "檢查：", "通過" if not issues else issues)
        print("   置中誤差：", {k: round(v, 1) for k, v in cen.items()})
        print("   鉤子寬：", bx["鉤子1"][2] - bx["鉤子1"][0], bx["鉤子2"][2] - bx["鉤子2"][0],
              " 大數字寬：", bx["英雄數字"][2] - bx["英雄數字"][0])
    blur_test(HERE / "cover_v12" / "ep1_A.jpg", OUT / "blur" / "v12_ep1_A_blur300.jpg")
    compare()


if __name__ == "__main__":
    main()
