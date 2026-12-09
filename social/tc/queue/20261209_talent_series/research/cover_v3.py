"""封面 v3 四張（1080×1350）：綜合方向 1（大數字）與方向 2（階段軌道）。規格見 design_spec_v2.md B、C 節。
執行：python3 social/tc/queue/20261209_talent_series/research/cover_v3.py
輸出：research/cover_v3/ep1_cover.jpg～ep4_cover.jpg
品牌圖示規則：無官方檔，不自行重繪任何公司 LOGO；OpenAI／Grok／Dot 一律「名稱字標徽章」＋通用語意圖示，待換官方 LOGO。
"""
from __future__ import annotations

import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[2]))
from carousel_kit import (BLUE, BLUE_L, F, INK, LINE, MUTE, ORANGE, ORANGE_D, SUB,  # noqa: E402
                          WHITE, Page, _ensure_fonts, check)

OUT = HERE / "cover_v3"
BLUE_D = (29, 78, 160)
DOWN_L = (238, 242, 247)
GREY = (148, 163, 184)
BG = (244, 247, 252)
ERA_COL = [((147, 197, 253), INK), ((96, 165, 250), INK), ((31, 111, 235), WHITE), ((29, 78, 160), WHITE)]
YEARS = ["2018", "2020", "2022", "2024～"]
LABELS = ["中美貿易", "疫情", "GPT 問世", "AI Agent"]
MIN_FONT = 30
SERIES = "台灣科技業人才變化"


def txt(pg, xy, s, size, wt, col, name, parent="page", anchor="la"):
    assert size >= MIN_FONT, f"字級 {size} < {MIN_FONT}：{s}"
    return pg.text(xy, s, F(size, wt), col, name, parent, anchor)


def blend(a, b, t):
    return tuple(int(a[i] * (1 - t) + b[i] * t) for i in range(3))


# ---------- 通用語意圖示（單色；非任何公司 LOGO） ----------
def icon(pg, kind, cx, cy, k, col, bg, parent, name):
    d = pg.d

    def P(x, y):
        return (cx + x * k, cy + y * k)

    def R(x0, y0, x1, y1):
        return (cx + x0 * k, cy + y0 * k, cx + x1 * k, cy + y1 * k)

    def cont(x0, y0, x1, y1):  # 貨櫃：實心矩形＋直紋
        d.rectangle(R(x0, y0, x1, y1), fill=col)
        x = x0 + 10
        while x < x1 - 4:
            d.line((*P(x, y0 + 5), *P(x, y1 - 5)), fill=bg, width=max(2, int(3 * k)))
            x += 12

    if kind == 0:  # 貨櫃＋雙向箭頭
        cont(-42, -40, 42, 0)
        yy = 28
        d.line((*P(-34, yy), *P(34, yy)), fill=col, width=max(4, int(9 * k)))
        d.polygon([P(-56, yy), P(-30, yy - 18), P(-30, yy + 18)], fill=col)
        d.polygon([P(56, yy), P(30, yy - 18), P(30, yy + 18)], fill=col)
        box = R(-56, -40, 56, 46)
    elif kind == 1:  # 貨櫃＋口罩
        cont(-60, -42, 0, 0)
        d.arc(R(-30, 0, -6, 34), 90, 270, fill=col, width=max(3, int(5 * k)))
        d.arc(R(46, 0, 70, 34), -90, 90, fill=col, width=max(3, int(5 * k)))
        d.rounded_rectangle(R(-18, -6, 58, 42), int(12 * k), fill=col)
        for yy in (8, 18, 28):
            d.line((*P(-6, yy), *P(46, yy)), fill=bg, width=max(2, int(3 * k)))
        box = R(-60, -42, 70, 42)
    elif kind == 2:  # 對話泡泡＋星芒（通用語意，非 OpenAI 圖形）
        d.rounded_rectangle(R(-56, -42, 56, 26), int(24 * k), fill=col)
        d.polygon([P(-30, 24), P(-48, 52), P(-2, 24)], fill=col)
        pts = []
        for i in range(8):
            import math
            r = 26 if i % 2 == 0 else 7
            a = math.pi / 4 * i - math.pi / 2
            pts.append(P(r * math.cos(a), -8 + r * math.sin(a)))
        d.polygon(pts, fill=bg)
        box = R(-56, -42, 56, 52)
    else:  # 機器人節點
        d.line((*P(0, -26), *P(0, -46)), fill=col, width=max(3, int(6 * k)))
        d.ellipse(R(-9, -58, 9, -40), fill=col)
        d.rounded_rectangle(R(-40, -26, 40, 34), int(16 * k), fill=col)
        d.rounded_rectangle(R(-54, -6, -42, 18), int(5 * k), fill=col)
        d.rounded_rectangle(R(42, -6, 54, 18), int(5 * k), fill=col)
        d.ellipse(R(-24, -6, -8, 10), fill=bg)
        d.ellipse(R(8, -6, 24, 10), fill=bg)
        d.line((*P(-14, 22), *P(14, 22)), fill=bg, width=max(3, int(5 * k)))
        box = R(-54, -58, 54, 34)
    pg.reg(name, parent, box)


def badge(pg, cx, cy, s, col, parent, name, fill=None):
    """名稱字標徽章：圓角框＋字（統一樣式；非官方 LOGO，待換）。"""
    f = F(30, 900)
    w = pg.d.textlength(s, font=f) + 28
    box = (cx - w / 2, cy - 22, cx + w / 2, cy + 22)
    pg.d.rounded_rectangle(box, 12, fill=fill, outline=col, width=3)
    pg.reg(name, parent, box)
    pg.d.text((cx, cy), s, font=f, fill=col, anchor="mm")
    return w


# ---------- 版型 ----------
def build(n, hook1, hook2_parts, era_txt, hero):
    pg = Page(1, 1)
    d = pg.d
    act = n - 1
    # 系列名（最大字）
    pg.runs((40, 276), [(SERIES, F(108, 900), INK)], "系列名")
    # 篇次晶片（含「共 4 篇」）＋時期字
    fill, tc = ERA_COL[act]
    f = F(40, 900)
    s = f"第 {n} 篇 ／ 共 4 篇"
    w = d.textlength(s, font=f) + 56
    box = (40, 312, 40 + w, 384)
    d.rounded_rectangle(box, 36, fill=fill)
    pg.reg("篇次晶片", "page", box)
    txt(pg, (40 + w / 2, 348), s, 40, 900, tc, "篇次字", "篇次晶片", "mm")
    txt(pg, (40 + w + 24, 348), era_txt, 40, 700, BLUE_D, "時期字", "page", "lm")

    # 英雄數字卡
    HB = (40, 400, 1040, 684)
    d.rounded_rectangle(HB, 28, fill=WHITE, outline=LINE, width=3)
    pg.reg("數字卡", "page", HB)
    cap, big, bsize, sub = hero
    txt(pg, (540, 438), cap, 34, 700, SUB, "數字上註", "數字卡", "mm")
    pg.text((540, 540), big, F(bsize, 900), BLUE, "英雄數字", "數字卡", anchor="mm")
    txt(pg, (540, 660), sub, 34, 900, INK, "數字說明", "數字卡", "mm")

    # 階段圖塊軌道（當篇放大、實心、發光邊；其餘變淡）
    AW, AH, NW, NH = 352, 260, 204, 210
    ytop, yc = 700, 700 + 130
    xs, ws = [], []
    x = 40
    for i in range(4):
        w_ = AW if i == act else NW
        xs.append(x)
        ws.append(w_)
        x += w_ + 12
    ax0 = xs[act]
    # 發光（先畫，被鄰塊蓋住也無妨）
    for off, t in [(16, 0.82), (11, 0.62), (6, 0.38)]:
        d.rounded_rectangle((ax0 - off, ytop - off, ax0 + AW + off, ytop + AH + off), 28 + off, fill=blend(ORANGE, BG, t))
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
            fc, ic, bc = WHITE, WHITE, WHITE
            bgc = BLUE
        else:
            d.rounded_rectangle(box, 24, fill=DOWN_L)
            pg.reg(name, "page", box)
            fc, ic, bc = GREY, (176, 188, 206), GREY
            bgc = DOWN_L
        has_badge = i in (2, 3)
        if isA:
            txt(pg, (cx, y0 + 42), YEARS[i], 44, 900, fc, f"年{i}", name, "mm")
            if has_badge:
                icon(pg, i, cx, y0 + 134, 0.95, ic, bgc, name, f"圖示{i}")
                if i == 2:
                    badge(pg, cx, y0 + 222, "OpenAI", bc, name, f"徽章{i}")
                else:
                    wg = pg.d.textlength("Grok", font=F(30, 900)) + 28
                    wd = pg.d.textlength("Dot", font=F(30, 900)) + 28
                    gx = cx - (wg + wd + 12) / 2
                    badge(pg, gx + wg / 2, y0 + 222, "Grok", bc, name, "徽章Grok")
                    badge(pg, gx + wg + 12 + wd / 2, y0 + 222, "Dot", bc, name, "徽章Dot")
            else:
                icon(pg, i, cx, y0 + 124, 1.2, ic, bgc, name, f"圖示{i}")
                txt(pg, (cx, y0 + 214), LABELS[i], 40, 900, fc, f"名{i}", name, "mm")
        else:
            txt(pg, (cx, y0 + 32), YEARS[i], 40, 900, fc, f"年{i}", name, "mm")
            icon(pg, i, cx, y0 + 108, 0.85, ic, bgc, name, f"圖示{i}")
            if i == 2:
                badge(pg, cx, y0 + 180, "OpenAI", bc, name, f"徽章{i}")
            else:
                txt(pg, (cx, y0 + 176), LABELS[i], 32, 700, fc, f"名{i}", name, "mm")

    # 進度條：已讀＋當篇填藍階，未讀淡；當篇下方大橘箭頭
    by0, by1 = 980, 996
    for i in range(4):
        col = ERA_COL[i][0] if i <= act else LINE
        seg = (xs[i], by0, xs[i] + ws[i], by1)
        d.rounded_rectangle(seg, 9, fill=col)
        pg.reg(f"進度{i}", "page", seg)
    acx = xs[act] + ws[act] / 2
    tri = [(acx - 28, 1034), (acx + 28, 1034), (acx, 1002)]
    # 箭頭指向當篇圖塊（朝上）
    d.polygon(tri, fill=ORANGE)
    pg.reg("當篇箭頭", "page", (acx - 28, 1002, acx + 28, 1034))

    # 鉤子
    pg.runs((40, 1112), [(hook1, F(64, 900), INK)], "鉤子1")
    parts = []
    for s2, hot in hook2_parts:
        parts.append((s2, F(64, 900), ORANGE_D if hot else INK))
    pg.runs((40, 1200), parts, "鉤子2")

    # 右滑小字卡：右下角（距右 40、距下 40）
    SB = (710, 1250, 1040, 1310)
    d.rounded_rectangle(SB, 30, fill=BLUE)
    pg.reg("右滑框", "page", SB)
    txt(pg, (875, 1280), "右滑看變化 ›››", 32, 700, WHITE, "右滑字", "右滑框", "mm")
    return pg


EPS = [
    (1, "美中開打，", [("為何台灣", False), ("接到更多單？", True)], "貿易戰 2018～2021",
     ("美國對中國商品加徵關稅", "25%", 180, "第 3 波清單稅率（2019-05）")),
    (2, "全球停擺，", [("台灣出口", False), ("為何創新高？", True)], "疫情 2020～2022",
     ("2021 年台灣出口年增", "+29.4%", 180, "出口 4,464.5 億美元，史上最高")),
    (3, "GPT 問世後，", [("誰的", False), ("薪水變了？", True)], "GPT 問世 2022-11 起",
     ("台積電非主管薪資中位數（萬元／年）", "243.5 → 316.2", 118, "2022 年 → 2025 年")),
    (4, "AI 開始會做事，", [("人才", False), ("往哪走？", True)], "AI Agent 2024 起",
     ("OpenAI 2026-03 宣布關閉文字生影片 App", "Sora 已關閉", 118, "網頁版與 App 2026-04-26 停止服務")),
]


def main():
    _ensure_fonts()
    OUT.mkdir(parents=True, exist_ok=True)
    for n, h1, h2, era, hero in EPS:
        pg = build(n, h1, h2, era, hero)
        issues = check(pg)
        pg.save(OUT / f"ep{n}_cover.jpg")
        print(f"ep{n}", "重疊檢查：", "通過" if not issues else issues)


if __name__ == "__main__":
    main()
