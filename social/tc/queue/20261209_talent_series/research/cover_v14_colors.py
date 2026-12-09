"""封面 v14 配色方案：以 v13 版型為基礎（版面、字級、區塊順序、3 秒閱讀路徑都不動），只換配色。
Andy（看 v13）：「底色改其他顏色，還有黑白，我評估。」
六個方案：1 深海軍藍、2 炭黑、3 暖米白、4 淺藍灰、5 純黑白（白底）、6 反轉黑白（黑底）。
座標全部沿用 cover_v13.layout()；每個方案把卡片、細線、圖示、圖塊、進度條、EP 章、右滑卡、頁首列整套重調。
執行：python3 social/tc/queue/20261209_talent_series/research/cover_v14_colors.py
輸出：research/cover_v14_colors/ep1_c1～c6.jpg、ep4_c1～c6.jpg、overview.jpg（第 1 篇六案 3×2）
"""
from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw

import cover_v5 as v5
import cover_v10 as v10
import cover_v12 as v12
import cover_v13 as v13
from carousel_kit import F, _ensure_fonts

HERE = Path(__file__).resolve().parent
OUT = HERE / "cover_v14_colors"
W, H, CX = 1080, 1350, 540
ink, ink_h = v12.ink, v12.ink_h
MIN_FONT = 30
HEADER_FONT = 28          # 頁首共用元件（carousel_kit）原本就是 28，v13 未改，本版也不動

# ---------------------------------------------------------------- 調色盤
ORANGE = (255, 159, 28)
BLUE = (31, 111, 235)
BLUE_D = (29, 78, 160)
ERA_BLUE = [(147, 197, 253), (96, 165, 250), (31, 111, 235), (29, 78, 160)]
# 深色底：進度條改由暗到亮（越新越亮），否則最後一段深藍會融進底色
ERA_BLUE_DK = [(37, 99, 235), (59, 130, 246), (96, 165, 250), (191, 219, 254)]


def blend(a, b, t):
    """t＝b 的比例。"""
    return tuple(int(round(a[i] * (1 - t) + b[i] * t)) for i in range(3))


def base(**kw):
    return dict(kw)


PAL = {
    1: base(name="方案1 深海軍藍", bg=(15, 30, 60), dark=True,
            head_bg=(10, 21, 45), head_line=(38, 56, 92), stripe=(BLUE, ORANGE),
            logo_tile=(28, 48, 88), logo_ring=(96, 165, 250), logo_dot=ORANGE,
            brand=(255, 255, 255), brand_acc=(96, 165, 250), head_mute=(160, 174, 198),
            chip_bg=ORANGE, chip_fg=(15, 30, 60), chip_sub=(92, 52, 8),
            title=(147, 197, 253), title_line=(59, 110, 190), title_dot=(147, 197, 253),
            hook=(255, 255, 255), hot=ORANGE, mark=blend((15, 30, 60), ORANGE, 0.30), mark_style="hl",
            card=(24, 43, 82), card_line=(46, 68, 112), cap=(186, 198, 218), big=(96, 165, 250),
            sub=(186, 198, 218),
            act_ring=ORANGE, act_bg=BLUE, act_tile=BLUE_D, act_fg=(255, 255, 255),
            glow=[(10, 0.55), (5, 0.25)],
            off_bg=(26, 46, 86), off_tile=(36, 58, 102), off_tile_line=(62, 86, 132),
            off_icon=(150, 168, 198), off_text=(160, 176, 204),
            bars=ERA_BLUE_DK, bar_off=(40, 60, 98), arrow=ORANGE,
            swipe_bg=BLUE, swipe_fg=(255, 255, 255)),
    2: base(name="方案2 炭黑", bg=(24, 24, 27), dark=True,
            head_bg=(16, 16, 18), head_line=(52, 52, 58), stripe=(BLUE, ORANGE),
            logo_tile=(42, 42, 48), logo_ring=(96, 165, 250), logo_dot=ORANGE,
            brand=(250, 250, 250), brand_acc=(96, 165, 250), head_mute=(161, 161, 170),
            chip_bg=ORANGE, chip_fg=(24, 24, 27), chip_sub=(92, 52, 8),
            title=(147, 197, 253), title_line=(59, 110, 190), title_dot=(147, 197, 253),
            hook=(250, 250, 250), hot=ORANGE, mark=blend((24, 24, 27), ORANGE, 0.30), mark_style="hl",
            card=(39, 39, 44), card_line=(63, 63, 70), cap=(190, 190, 198), big=(96, 165, 250),
            sub=(190, 190, 198),
            act_ring=ORANGE, act_bg=BLUE, act_tile=BLUE_D, act_fg=(255, 255, 255),
            glow=[(10, 0.55), (5, 0.25)],
            off_bg=(39, 39, 44), off_tile=(52, 52, 58), off_tile_line=(78, 78, 86),
            off_icon=(161, 161, 170), off_text=(170, 170, 180),
            bars=ERA_BLUE_DK, bar_off=(58, 58, 64), arrow=ORANGE,
            swipe_bg=BLUE, swipe_fg=(255, 255, 255)),
    3: base(name="方案3 暖米白", bg=(250, 246, 238), dark=False,
            head_bg=(255, 253, 248), head_line=(232, 223, 205), stripe=(BLUE_D, ORANGE),
            logo_tile=(232, 240, 253), logo_ring=BLUE, logo_dot=ORANGE,
            brand=(15, 30, 60), brand_acc=BLUE, head_mute=(110, 104, 92),
            chip_bg=ORANGE, chip_fg=(15, 30, 60), chip_sub=(92, 52, 8),
            title=BLUE_D, title_line=(147, 197, 253), title_dot=BLUE,
            hook=(15, 30, 60), hot=(210, 88, 0), mark=(255, 222, 173), mark_style="hl",
            card=(255, 255, 255), card_line=(232, 223, 205), cap=(84, 78, 68), big=BLUE,
            sub=(84, 78, 68),
            act_ring=ORANGE, act_bg=BLUE, act_tile=BLUE_D, act_fg=(255, 255, 255),
            glow=[(10, 0.80), (5, 0.50)],
            off_bg=(242, 236, 224), off_tile=(255, 255, 255), off_tile_line=(222, 212, 192),
            off_icon=(128, 122, 110), off_text=(100, 94, 84),
            bars=ERA_BLUE, bar_off=(232, 223, 205), arrow=ORANGE,
            swipe_bg=BLUE, swipe_fg=(255, 255, 255)),
    4: base(name="方案4 淺藍灰", bg=(232, 238, 246), dark=False,
            head_bg=(255, 255, 255), head_line=(208, 218, 232), stripe=(BLUE, ORANGE),
            logo_tile=(232, 240, 253), logo_ring=BLUE, logo_dot=ORANGE,
            brand=(15, 30, 60), brand_acc=BLUE, head_mute=(90, 104, 126),
            chip_bg=ORANGE, chip_fg=(15, 30, 60), chip_sub=(92, 52, 8),
            title=BLUE_D, title_line=(120, 170, 240), title_dot=BLUE,
            hook=(15, 30, 60), hot=(210, 88, 0), mark=(255, 222, 173), mark_style="hl",
            card=(255, 255, 255), card_line=(208, 218, 232), cap=(71, 85, 105), big=BLUE,
            sub=(71, 85, 105),
            act_ring=ORANGE, act_bg=BLUE, act_tile=BLUE_D, act_fg=(255, 255, 255),
            glow=[(10, 0.80), (5, 0.50)],
            off_bg=(219, 227, 238), off_tile=(255, 255, 255), off_tile_line=(196, 208, 224),
            off_icon=(118, 132, 154), off_text=(82, 96, 118),
            bars=ERA_BLUE, bar_off=(208, 218, 232), arrow=ORANGE,
            swipe_bg=BLUE, swipe_fg=(255, 255, 255)),
    5: base(name="方案5 純黑白", bg=(255, 255, 255), dark=False,
            head_bg=(255, 255, 255), head_line=(214, 214, 214), stripe=((17, 17, 17), (17, 17, 17)),
            logo_tile=(17, 17, 17), logo_ring=(255, 255, 255), logo_dot=(255, 255, 255),
            brand=(17, 17, 17), brand_acc=(17, 17, 17), head_mute=(96, 96, 96),
            chip_bg=(17, 17, 17), chip_fg=(255, 255, 255), chip_sub=(200, 200, 200),
            title=(17, 17, 17), title_line=(160, 160, 160), title_dot=(17, 17, 17),
            hook=(17, 17, 17), hot=(17, 17, 17), mark=(17, 17, 17), mark_style="ul",
            card=(246, 246, 246), card_line=(214, 214, 214), cap=(80, 80, 80), big=(17, 17, 17),
            sub=(80, 80, 80),
            act_ring=(17, 17, 17), act_bg=(48, 48, 48), act_tile=(78, 78, 78), act_fg=(255, 255, 255),
            glow=[(10, 0.82), (5, 0.55)],
            off_bg=(242, 242, 242), off_tile=(255, 255, 255), off_tile_line=(208, 208, 208),
            off_icon=(120, 120, 120), off_text=(88, 88, 88),
            bars=[(176, 176, 176), (128, 128, 128), (72, 72, 72), (17, 17, 17)], bar_off=(228, 228, 228), arrow=(17, 17, 17),
            swipe_bg=(17, 17, 17), swipe_fg=(255, 255, 255)),
    6: base(name="方案6 反轉黑白", bg=(12, 12, 12), dark=True,
            head_bg=(0, 0, 0), head_line=(56, 56, 56), stripe=((245, 245, 245), (245, 245, 245)),
            logo_tile=(245, 245, 245), logo_ring=(12, 12, 12), logo_dot=(12, 12, 12),
            brand=(245, 245, 245), brand_acc=(245, 245, 245), head_mute=(170, 170, 170),
            chip_bg=(245, 245, 245), chip_fg=(12, 12, 12), chip_sub=(80, 80, 80),
            title=(245, 245, 245), title_line=(110, 110, 110), title_dot=(245, 245, 245),
            hook=(245, 245, 245), hot=(245, 245, 245), mark=(245, 245, 245), mark_style="ul",
            card=(30, 30, 30), card_line=(64, 64, 64), cap=(184, 184, 184), big=(245, 245, 245),
            sub=(184, 184, 184),
            act_ring=(245, 245, 245), act_bg=(58, 58, 58), act_tile=(86, 86, 86), act_fg=(255, 255, 255),
            glow=[(10, 0.70), (5, 0.40)],
            off_bg=(30, 30, 30), off_tile=(42, 42, 42), off_tile_line=(72, 72, 72),
            off_icon=(160, 160, 160), off_text=(170, 170, 170),
            bars=[(96, 96, 96), (144, 144, 144), (196, 196, 196), (245, 245, 245)], bar_off=(44, 44, 44), arrow=(245, 245, 245),
            swipe_bg=(245, 245, 245), swipe_fg=(12, 12, 12)),
}


# ---------------------------------------------------------------- 對比度
def lum(c):
    def ch(v):
        v /= 255
        return v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4
    r, g, b = (ch(x) for x in c)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def cr(a, b):
    la, lb = sorted((lum(a), lum(b)), reverse=True)
    return (la + 0.05) / (lb + 0.05)


def contrast_rows(p):
    """(項目, 前景, 背景, 門檻)。字級 ≤32 視為一般字（4.5），≥44 為大字（3）；圖示、外框為非文字（3）。"""
    rows = [
        ("頁首品牌字 28", p["brand"], p["head_bg"], 4.5),
        ("頁首欄名 28", p["head_mute"], p["head_bg"], 4.5),
        ("EP 字 44", p["chip_fg"], p["chip_bg"], 3.0),
        ("EP「/4」30", p["chip_sub"], p["chip_bg"], 4.5),
        ("系列名 56", p["title"], p["bg"], 3.0),
        ("鉤子 74", p["hook"], p["bg"], 3.0),
        ("鉤子關鍵字 74", p["hot"], p["bg"], 3.0),
        ("數字上註 32", p["cap"], p["card"], 4.5),
        ("大數字 116", p["big"], p["card"], 3.0),
        ("數字說明 30", p["sub"], p["card"], 4.5),
        ("當篇年名 32", p["act_fg"], p["act_bg"], 4.5),
        ("當篇圖示", p["act_fg"], p["act_tile"], 3.0),
        # 當篇圖塊辨識：外框或內底任一與底色 ≥3 即可（淺色方案靠藍內底，深色方案靠橘／白外框）
        ("當篇圖塊對底色", max((p["act_ring"], p["act_bg"]), key=lambda c: cr(c, p["bg"])), p["bg"], 3.0),
        ("非當篇圖示", p["off_icon"], p["off_tile"], 3.0),
        ("非當篇年名 30", p["off_text"], p["off_bg"], 4.5),
        ("右滑字 32", p["swipe_fg"], p["swipe_bg"], 4.5),
        ("右滑卡對底色", p["swipe_bg"], p["bg"], 3.0),
    ]
    if p["mark_style"] == "hl":
        rows.append(("關鍵字對底線色", p["hot"], p["mark"], 3.0))
    return rows


# ---------------------------------------------------------------- 繪製
SIZES = []          # 記錄本頁所有字級，交件前檢查 ≥30


def F2(size, wt):
    SIZES.append(size)
    return F(size, wt)


def header(pg, p):
    d = pg.d
    d.rectangle((0, 0, W, H), fill=p["bg"])
    pg.boxes = []
    d.rectangle((0, 0, 910, 13), fill=p["stripe"][0])
    d.rectangle((910, 0, W, 13), fill=p["stripe"][1])
    d.rectangle((0, 14, W, 127), fill=p["head_bg"])
    d.line((0, 127, W, 127), fill=p["head_line"], width=2)
    d.rounded_rectangle((24, 44, 72, 92), 10, fill=p["logo_tile"])
    cx, cy, rr = 48, 68, 13
    d.arc((cx - rr, cy - rr, cx + rr, cy + rr), start=-15, end=255, fill=p["logo_ring"], width=5)
    d.ellipse((cx + 6 - 4, cy - 12 - 4, cx + 6 + 4, cy - 12 + 4), fill=p["logo_dot"])
    pg.reg("LOGO圖示", "header", (24, 44, 72, 92))
    pg.runs((86, 80), [("科技透明", F(HEADER_FONT, 900), p["brand"]), ("圈", F(HEADER_FONT, 900), p["brand_acc"])],
            "LOGO字", "header")
    pg.text((258, 80), "待遇透明圈", F(HEADER_FONT, 400), p["head_mute"], "欄名", "header", anchor="ls")
    pg.reg("header", "page", (0, 0, W, 128))


def chip(pg, p, n, top):
    d = pg.d
    parts = [(f"EP{n}", F2(v13.EP_SIZE, 900), p["chip_fg"]), (" /4", F2(v13.EP_SUB, 900), p["chip_sub"])]
    _, b = ink(d, (0, 0), parts)
    w = (b[2] - b[0]) + 2 * 30
    box = (CX - w / 2, top, CX + w / 2, top + v13.CHIP_H)
    d.rounded_rectangle(box, v13.CHIP_H // 2, fill=p["chip_bg"])
    pg.reg("EP章", "page", box)
    v12.ctext(pg, top + (v13.CHIP_H - (b[3] - b[1])) / 2, parts, "EP字", parent="EP章")


def title(pg, p, top):
    parts = [(v13.v11.v9.SERIES, F2(v13.T_SIZE, v13.T_WT), p["title"])]
    b = v12.ctext(pg, top, parts, "系列名", v13.T_TRACK)
    my = (b[1] + b[3]) / 2
    for side in (-1, 1):
        inner = (b[0] - 22) if side < 0 else (b[2] + 22)
        outer = inner + side * 52
        x0, x1 = min(inner, outer), max(inner, outer)
        pg.d.rounded_rectangle((x0, my - 2, x1, my + 2), 2, fill=p["title_line"])
        pg.d.ellipse((outer - 4, my - 4, outer + 4, my + 4), fill=p["title_dot"])
        pg.reg("飾線左" if side < 0 else "飾線右", "page", (x0 - 4, my - 4, x1 + 4, my + 4))


def hook_line(pg, p, base, parts, name):
    """同 v13.hook_line；底線樣式：hl＝字下 30% 色塊（彩色方案）、ul＝7px 粗底線（黑白方案）。"""
    d = pg.d
    plain = [q[:3] for q in parts]
    _, b = ink(d, (0, base), plain)
    dx = CX - (b[0] + b[2]) / 2
    seq, b2 = ink(d, (dx, base), plain)
    flags = [q[3] for q in parts]
    for (s, f, _c, x), hot in zip(seq, flags):
        if hot:
            bb = d.textbbox((x, base), s, font=f, anchor="ls")
            h = bb[3] - bb[1]
            if p["mark_style"] == "hl":
                mk = (bb[0] - 4, bb[3] - h * 0.30, bb[2] + 2, bb[3] + 8)
                d.rounded_rectangle(mk, 8, fill=p["mark"])
            else:
                mk = (bb[0] - 2, bb[3] + 2, bb[2] + 2, bb[3] + 9)
                d.rounded_rectangle(mk, 3, fill=p["mark"])
            pg.reg(f"{name}底線", "marker", mk)
    for s, f, c, x in seq:
        d.text((x, base), s, font=f, fill=c, anchor="ls")
    box = (b2[0], b2[1], b2[2], b2[3] + (8 if any(flags) else 0))
    pg.reg(name, "page", box)
    return box


def card(pg, p, top, hero):
    cap, big, _bsize, sub = hero
    box = (40, top, 1040, top + v13.CARD_H)
    pg.d.rounded_rectangle(box, 28, fill=p["card"], outline=p["card_line"], width=3)
    pg.reg("數字卡", "page", box)
    cp = [(cap, F2(v13.CAP, 700), p["cap"])]
    v12.ctext(pg, top + 22, cp, "數字上註", parent="數字卡")
    ch = ink_h(cp)
    sp = [(sub, F2(v13.SUBT, 700), p["sub"])]
    sh = ink_h(sp)
    sb = v12.ctext(pg, top + v13.CARD_H - 22 - sh, sp, "數字說明", parent="數字卡")
    fb = F2(v13.BIG, 900)
    num, _s, unit = big.partition(" ")
    if not unit or unit[0] in "0123456789→":
        parts = [(big, fb, p["big"])]
    else:
        parts = [(num, fb, p["big"]), (" " + unit, F2(v13.UNIT, 900), p["big"])]
    bh = ink_h(parts)
    mid = (top + 22 + ch + sb[1]) / 2
    v12.ctext(pg, mid - bh / 2, parts, "英雄數字", parent="數字卡")


def paste_icon(pg, name, px, x, y, col):
    m = v13.white_logo(name, px)      # 圖示線條＝255；底＝0（AI Agent 實心圓已是線框）
    pg.im.paste(col, (int(x), int(y), int(x) + px, int(y) + px), m)


def track(pg, p, n, gtop):
    d, act = pg.d, n - 1
    AW, NW, GAP, AH, NH, GLOW = v13.AW, v13.NW, v13.GAP, v13.AH, v13.NH, v13.GLOW
    ytop = gtop + GLOW
    yc = ytop + AH / 2
    xs, ws, x = [], [], 40
    for i in range(4):
        w_ = AW if i == act else NW
        xs.append(x)
        ws.append(w_)
        x += w_ + GAP
    ax0 = xs[act]
    for off, t in p["glow"]:
        d.rounded_rectangle((ax0 - off, ytop - off, ax0 + AW + off, ytop + AH + off), 26 + off,
                            fill=blend(p["act_ring"], p["bg"], t))
    for i in range(4):
        w_, x0, isA = ws[i], xs[i], i == act
        h = AH if isA else NH
        y0 = ytop if isA else yc - NH / 2
        box = (x0, y0, x0 + w_, y0 + h)
        cx = x0 + w_ / 2
        nm = f"圖塊{i}"
        if isA:
            d.rounded_rectangle(box, 26, fill=p["act_ring"])
            d.rounded_rectangle((x0 + 7, y0 + 7, x0 + w_ - 7, y0 + h - 7), 20, fill=p["act_bg"])
            pg.reg(nm, "page", box)
            SIZES.append(v13.ACT_LBL)
            v5.txt(pg, (cx, y0 + 32), f"{v5.YEARS[i]} {v5.LABELS[i]}", v13.ACT_LBL, 900, p["act_fg"],
                   f"年名{i}", nm, "mm")
            cy = y0 + 56 + v13.ACT_TILE / 2
            T = v13.ACT_TILE
            tb = (cx - T / 2, cy - T / 2, cx + T / 2, cy + T / 2)
            d.rounded_rectangle(tb, 30, fill=p["act_tile"])
            I = v13.ACT_IMG
            paste_icon(pg, v13.IMGS[i], I, cx - I / 2, cy - I / 2, p["act_fg"])
            pg.reg(f"圖示{i}", nm, tb)
        else:
            d.rounded_rectangle(box, 22, fill=p["off_bg"])
            pg.reg(nm, "page", box)
            T, I = v13.OFF_TILE, v13.OFF_IMG
            cy = y0 + 12 + T / 2
            tb = (cx - T / 2, cy - T / 2, cx + T / 2, cy + T / 2)
            d.rounded_rectangle(tb, int(T * 0.14), fill=p["off_tile"], outline=p["off_tile_line"], width=2)
            paste_icon(pg, v13.IMGS[i], I, cx - I / 2, cy - I / 2, p["off_icon"])
            pg.reg(f"圖示{i}", nm, tb)
            SIZES.extend([v13.OFF_LBL, v13.OFF_LBL])
            v5.txt(pg, (cx, y0 + 12 + T + 24), v5.YEARS[i], v13.OFF_LBL, 900, p["off_text"], f"年{i}", nm, "mm")
            v5.txt(pg, (cx, y0 + 12 + T + 60), v5.LABELS[i], v13.OFF_LBL, 700, p["off_text"], f"名{i}", nm, "mm")
    pg.reg("軌道列", "row", (40, ytop, 1040, ytop + AH))
    by0 = ytop + AH + GLOW + 8
    for i in range(4):
        col = p["bars"][i] if i <= act else p["bar_off"]
        seg = (xs[i], by0, xs[i] + ws[i], by0 + v13.BAR_H)
        d.rounded_rectangle(seg, 6, fill=col)
        pg.reg(f"進度{i}", "page", seg)
    acx = xs[act] + ws[act] / 2
    a0 = by0 + v13.BAR_H + 6
    A = v13.ARROW_H
    d.polygon([(acx - 18, a0 + A), (acx + 18, a0 + A), (acx, a0)], fill=p["arrow"])
    pg.reg("當篇箭頭", "page", (acx - 18, a0, acx + 18, a0 + A))


def build(c, n, h1, h2, era, hero):
    p = PAL[c]
    SIZES.clear()
    pos, _t, asc1 = v13.layout()
    pg = v13.Page(1, 1)
    header(pg, p)
    chip(pg, p, n, pos["EP章"][0])
    title(pg, p, pos["系列名"][0])
    fh = F2(v13.HOOK, 900)
    l1 = [(h1, fh, p["hook"], False)]
    l2 = [(s, fh, p["hot"] if hot else p["hook"], hot) for s, hot in h2]
    base1 = pos["鉤子"][0] + asc1
    hook_line(pg, p, base1, l1, "鉤子1")
    hook_line(pg, p, base1 + v13.HOOK_LEAD, l2, "鉤子2")
    card(pg, p, pos["數字卡"][0], hero)
    track(pg, p, n, pos["階段軌道"][0])
    SB = v13.SWIPE_BOX
    pg.d.rounded_rectangle(SB, 30, fill=p["swipe_bg"])
    pg.reg("右滑框", "page", SB)
    SIZES.append(v13.SWIPE)
    v5.txt(pg, ((SB[0] + SB[2]) / 2, (SB[1] + SB[3]) / 2), "右滑看變化 ›››", v13.SWIPE, 700, p["swipe_fg"],
           "右滑字", "右滑框", "mm")
    return pg


# ---------------------------------------------------------------- 總覽
def overview(paths):
    tw = 330
    th = int(H * tw / W)
    pad, lab = 30, 96
    cols, rows = 3, 2
    Wo = pad + cols * (tw + pad)
    Ho = pad + rows * (lab + th + pad)
    im = Image.new("RGB", (Wo, Ho), (206, 208, 212))
    dd = ImageDraw.Draw(im)
    for k, c in enumerate(sorted(paths)):
        r, q = divmod(k, cols)
        x = pad + q * (tw + pad)
        y = pad + r * (lab + th + pad)
        p = PAL[c]
        dd.text((x + tw / 2, y + 22), p["name"], font=F(30, 900), fill=(17, 17, 17), anchor="mm")
        dd.text((x + tw / 2, y + 66), "底 RGB " + ",".join(map(str, p["bg"])), font=F(30, 700),
                fill=(60, 60, 60), anchor="mm")
        th_im = Image.open(paths[c]).convert("RGB").resize((tw, th), Image.LANCZOS)
        im.paste(th_im, (x, y + lab))
        dd.rectangle((x - 1, y + lab - 1, x + tw, y + lab + th), outline=(120, 120, 120))
    im.save(OUT / "overview.jpg", quality=92)
    return im.size


def main():
    _ensure_fonts()
    OUT.mkdir(parents=True, exist_ok=True)
    eps = {e[0]: e for e in v10.EPS}
    ep1 = {}
    for c in PAL:
        for n in (1, 4):
            pg = build(c, *eps[n])
            issues, cen = v13.audit(pg, n - 1)
            small = [s for s in SIZES if s < MIN_FONT]
            if small:
                issues.append(f"字級低於 30：{small}")
            path = OUT / f"ep{n}_c{c}.jpg"
            pg.save(path)
            if n == 1:
                ep1[c] = path
            worst = max(abs(v) for v in cen.values())
            print(f"c{c} ep{n}", "重疊／間距／置中：", "通過" if not issues else issues,
                  f"最小字級 {min(SIZES)}（頁首 {HEADER_FONT} 除外）", f"置中誤差最大 {worst:.1f}px")
    print("overview", overview(ep1))
    print("\n== 對比度實測（WCAG 2）==")
    for c, p in PAL.items():
        rows = contrast_rows(p)
        bad = [(nm, round(cr(a, b), 2), th) for nm, a, b, th in rows if cr(a, b) < th]
        print(p["name"], "全部達標" if not bad else f"未達標 {bad}")
        print("   ", "；".join(f"{nm} {cr(a, b):.1f}" for nm, a, b, th in rows))


if __name__ == "__main__":
    main()
