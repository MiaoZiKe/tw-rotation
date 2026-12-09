"""封面 v16：以 v15（v14_stage 方案 A → v13 版型）為基礎。
Andy 12-09：「EP1 /4」橘色章從置中移到頁首右上角（與左側「科技透明圈 待遇透明圈」同列、右緣距 40），
系列名與下方內容上移補位，彈性間距照 v13 權重重新分配，保持置中與比例。
函式說明（給其他人用）：build_cover(n) -> Page　產第 n 篇（1～4）封面；audit16(pg, n) -> 問題清單（空＝通過）。
執行：python3 social/tc/queue/20261209_talent_series/research/cover_v16.py
輸出：research/cover_v16/ep1_cover.jpg～ep4_cover.jpg、blur/
"""
from __future__ import annotations

import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(HERE.parents[2]))   # social/tc（carousel_kit）

import cover_v5 as v5
import cover_v10 as v10
import cover_v12 as v12
import cover_v13 as v13
import cover_v14_stage as st
from carousel_kit import BLUE, F, ORANGE, WHITE, Page, _ensure_fonts, check

OUT = HERE / "cover_v16"
H, CX = v13.H, v13.CX
HEADER_H = 128
CHIP_RIGHT = 1040                  # 右緣距 40


def layout():
    """與 v13.layout 相同的權重，只拿掉置中 EP 章（58）與其下 12 的間距，空出的高度由彈性間距吸收。"""
    title_h = v12.ink_h(v13.title_parts(), v13.T_TRACK)
    asc1, hook_h = v13.hook_block()
    track_h = v13.AH + 2 * v13.GLOW
    under = 8 + v13.BAR_H + 6 + v13.ARROW_H
    seq = [("頁首", HEADER_H, None), ("g", 0, 0.8), ("系列名", title_h, None), ("g", 0, 1.3),
           ("鉤子", hook_h, None), ("g", 0, 1.1), ("數字卡", v13.CARD_H, None), ("g", 0, 1.1),
           ("階段軌道", track_h, None), ("進度條＋箭頭", under, None), ("g", 0, 0.9),
           ("右滑卡", 56, None), ("底邊", 32, None)]
    fixed = sum(h for _, h, k in seq if k is None)
    wsum = sum(k for *_, k in seq if k)
    unit = (H - fixed) / wsum
    pos, y, table = {}, 0.0, []
    for nm, h, k in seq:
        hh = unit * k if k else h
        if nm != "g":
            pos[nm] = (y, y + hh)
        table.append((nm if nm != "g" else "間距", round(y), round(y + hh), round(hh)))
        y += hh
    assert abs(pos["右滑卡"][0] - v13.SWIPE_BOX[1]) < 1, pos["右滑卡"]
    return pos, table, asc1


def chip_right(pg, n):
    """EP 章：頁首右上，垂直置中於頁首白底（14～127），右緣 x=1040。"""
    d = pg.d
    parts = [(f"EP{n}", F(v13.EP_SIZE, 900), WHITE), (" /4", F(v13.EP_SUB, 900), v13.CHIP_SUB)]
    _, b = v12.ink(d, (0, 0), parts)
    w = (b[2] - b[0]) + 2 * 30
    ch = v13.CHIP_H
    top = (14 + 127) / 2 - ch / 2
    box = (CHIP_RIGHT - w, top, CHIP_RIGHT, top + ch)
    d.rounded_rectangle(box, ch // 2, fill=ORANGE)
    pg.reg("EP章", "header", box)
    ih = b[3] - b[1]
    dx = (box[0] + box[2]) / 2 - (b[0] + b[2]) / 2
    dy = top + (ch - ih) / 2 - b[1]
    seq, b2 = v12.ink(d, (dx, dy), parts)
    for s, f, c, x in seq:
        d.text((x, dy), s, font=f, fill=c, anchor="ls")
    pg.reg("EP字", "EP章", b2)


def build_cover(n):
    e = {x[0]: x for x in v10.EPS}[n]
    _n, h1, h2, _era, hero = e
    pos, _t, asc1 = layout()
    pg = Page(1, 1)
    chip_right(pg, n)
    v13.title(pg, pos["系列名"][0])
    l1, l2 = v13.hook_parts(h1, h2)
    base1 = pos["鉤子"][0] + asc1
    v13.hook_line(pg, base1, l1, "鉤子1")
    v13.hook_line(pg, base1 + v13.HOOK_LEAD, l2, "鉤子2")
    v13.card(pg, pos["數字卡"][0], hero)
    st.track(pg, n, pos["階段軌道"][0], st.SCHEMES["A"])
    sb = v13.SWIPE_BOX
    pg.d.rounded_rectangle(sb, 30, fill=BLUE)
    pg.reg("右滑框", "page", sb)
    v5.txt(pg, ((sb[0] + sb[2]) / 2, (sb[1] + sb[3]) / 2), "右滑看變化 ›››", v13.SWIPE, 700, WHITE, "右滑字", "右滑框", "mm")
    return pg


CENTERED = ["系列名", "數字卡", "數字上註", "英雄數字", "數字說明", "軌道列", "鉤子1", "鉤子2"]


def audit16(pg, n):
    issues = [i for i in check(pg) if "軌道列" not in i]
    bx = {nm: b for nm, _p, b in pg.boxes}
    for nm in CENTERED:
        e = (bx[nm][0] + bx[nm][2]) / 2 - CX
        if abs(e) > 2:
            issues.append(f"{nm} 置中誤差 {e:+.1f}px")
    l, r = bx["飾線左"], bx["飾線右"]
    if abs((CX - l[0]) - (r[2] - CX)) > 2:
        issues.append("飾線左右不對稱")
    if bx["EP章"][2] != CHIP_RIGHT:
        issues.append(f"EP章右緣 {bx['EP章'][2]} ≠ {CHIP_RIGHT}")
    if bx["EP章"][0] - bx["欄名"][2] < 40:
        issues.append("EP章離欄名太近")
    pairs = [("header", "飾線左"), ("header", "系列名"), ("系列名", "鉤子1"), ("鉤子1", "鉤子2"),
             ("鉤子2", "數字卡"), ("數字卡", "圖塊0"), ("當篇箭頭", "右滑框"), ("進度3", "右滑框")]
    for a, b in pairs:
        A, B = bx[a], bx[b]
        g = max(B[1] - A[3], A[1] - B[3], B[0] - A[2], A[0] - B[2])
        if g < 12:
            issues.append(f"{a} 與 {b} 間距 {g} < 12")
    return issues


def main():
    _ensure_fonts()
    OUT.mkdir(exist_ok=True)
    (OUT / "blur").mkdir(exist_ok=True)
    _p, table, _a = layout()
    print("== 垂直分配 ==")
    for row in table:
        print("  ", row)
    for n in (1, 2, 3, 4):
        pg = build_cover(n)
        issues = audit16(pg, n)
        p = OUT / f"ep{n}_cover.jpg"
        pg.save(p)
        v13.blur_test(p, OUT / "blur" / f"ep{n}_blur300.jpg")
        bx = {nm: b for nm, _q, b in pg.boxes}
        print(p.name, "檢查：", "通過" if not issues else issues, "｜EP章", bx["EP章"])


if __name__ == "__main__":
    main()
