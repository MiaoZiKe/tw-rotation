"""第 1 篇封面三方向＋併用樣張（1080×1350）。規格見 research/design_spec_v2.md 第 B、C 節。
執行：python3 social/tc/queue/20261209_talent_series/cover_samples.py
輸出：research/cover_samples/ A_big_number／B_era_rail／C_taiwan_hub／D_B_plus_A .jpg
"""
from __future__ import annotations

import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1]))
from carousel_kit import (BLUE, BLUE_L, F, INK, LINE, MUTE, ORANGE, ORANGE_D, SUB,  # noqa: E402
                          WHITE, Page, _ensure_fonts, check)

OUT = HERE / "research" / "cover_samples"
BLUE_D = (29, 78, 160)
DOWN_L = (238, 242, 247)
GREY = (148, 163, 184)
ERA_COL = [((147, 197, 253), INK), ((96, 165, 250), INK), ((31, 111, 235), WHITE), ((29, 78, 160), WHITE)]
ERA_TXT = ["① 貿易戰", "② 疫情", "③ GPT", "④ 代理 AI"]
MIN_FONT = 30


def txt(pg, xy, s, size, wt, col, name, parent="page", anchor="la"):
    assert size >= MIN_FONT, f"字級 {size} < {MIN_FONT}：{s}"
    return pg.text(xy, s, F(size, wt), col, name, parent, anchor)


def common(pg):
    """系列名最大、篇次晶片、鉤子問句、右滑鈕（四張共用）。"""
    pg.runs((40, 276), [("台灣科技業人才變化", F(108, 900), INK)], "系列名")
    pg.d.rounded_rectangle((40, 312, 200, 384), 36, fill=BLUE)
    pg.reg("篇次晶片", "page", (40, 312, 200, 384))
    txt(pg, (120, 348), "第 1 篇", 40, 900, WHITE, "篇次字", "篇次晶片", "mm")
    txt(pg, (224, 348), "貿易戰 2018～2021", 40, 700, BLUE_D, "時期字", "page", "lm")
    pg.runs((40, 1090), [("美中開打，", F(64, 900), INK)], "鉤子1")
    pg.runs((40, 1178), [("為何台灣", F(64, 900), INK), ("接到更多單？", F(64, 900), ORANGE_D)], "鉤子2")
    pg.d.rounded_rectangle((40, 1244, 440, 1304), 30, fill=WHITE, outline=BLUE, width=3)
    pg.reg("右滑框", "page", (40, 1244, 440, 1304))
    txt(pg, (240, 1274), "右滑看變化 ›››", 30, 700, BLUE, "右滑字", "右滑框", "mm")


def era_rail(pg, active=0):
    """時期軌：四格藍階漸深，目前時期加橘框。"""
    w = (1000 - 3 * 12) // 4
    for i, (fill, tc) in enumerate(ERA_COL):
        x0 = 40 + i * (w + 12)
        box = (x0, 916, x0 + w, 1000)
        pg.d.rounded_rectangle(box, 20, fill=fill, outline=ORANGE if i == active else None, width=6)
        pg.reg(f"時期{i}", "page", box)
        txt(pg, ((box[0] + box[2]) / 2, 958), ERA_TXT[i], 34, 900, tc, f"時期字{i}", f"時期{i}", "mm")


# ---------- 向量圖示（white / grey 單色，統一線寬） ----------
def icon(pg, kind, cx, cy, col, parent, name, bg):
    d = pg.d
    s = 60
    if kind == "tariff":  # 吊牌＋貨櫃
        d.polygon([(cx - s, cy - 30), (cx + 20, cy - 30), (cx + s, cy + 10), (cx + 20, cy + 50), (cx - s, cy + 50)], fill=col)
        d.ellipse((cx - s + 14, cy - 8, cx - s + 38, cy + 16), fill=bg)
        box = (cx - s, cy - 30, cx + s, cy + 50)
    elif kind == "covid":  # 貨櫃堆＋口罩
        for k, (dx, dy) in enumerate([(-64, 10), (-64, -32), (-10, 10)]):
            d.rectangle((cx + dx - 2, cy + dy - 2, cx + dx + 52, cy + dy + 36), fill=col)
            for gx in range(8, 52, 14):
                d.line((cx + dx + gx, cy + dy, cx + dx + gx, cy + dy + 34), fill=bg, width=3)
        d.rounded_rectangle((cx + 20, cy - 36, cx + 72, cy - 4), 10, fill=col)
        d.arc((cx + 8, cy - 34, cx + 26, cy - 6), 90, 270, fill=col, width=4)
        box = (cx - 62, cy - 38, cx + 70, cy + 48)
    elif kind == "chat":  # 對話框＋GPT
        d.rounded_rectangle((cx - 66, cy - 40, cx + 66, cy + 28), 22, fill=col)
        d.polygon([(cx - 30, cy + 26), (cx - 50, cy + 56), (cx - 4, cy + 26)], fill=col)
        d.text((cx, cy - 6), "GPT", font=F(34, 900), fill=bg, anchor="mm")
        box = (cx - 66, cy - 40, cx + 66, cy + 56)
    else:  # agent：三節點連線
        pts = [(cx, cy - 34), (cx - 52, cy + 30), (cx + 52, cy + 30)]
        for a, b in [(0, 1), (0, 2), (1, 2)]:
            d.line((*pts[a], *pts[b]), fill=col, width=8)
        for p in pts:
            d.ellipse((p[0] - 18, p[1] - 18, p[0] + 18, p[1] + 18), fill=col)
        box = (cx - 70, cy - 52, cx + 70, cy + 48)
    pg.reg(name, parent, box)


KINDS = ["tariff", "covid", "chat", "agent"]
EVT = [("2018", "關稅"), ("2020", "疫情"), ("2022", "ChatGPT"), ("2024～", "代理型 AI")]


def era_tiles(pg, widths, heights, big):
    """四個事件圖塊；第 0 塊為當篇（放大、實心藍、加大數字）。"""
    x = 40
    centers = []
    for i in range(4):
        w, h = widths[i], heights[i]
        box = (x, 408, x + w, 408 + h)
        act = i == 0
        pg.d.rounded_rectangle(box, 28, fill=BLUE if act else DOWN_L)
        pg.reg(f"圖塊{i}", "page", box)
        fc, sc = (WHITE, WHITE) if act else (INK, SUB)
        cx = x + w / 2
        txt(pg, (cx, 408 + 54), EVT[i][0], 40, 900, fc, f"年{i}", f"圖塊{i}", "mm")
        icon(pg, KINDS[i], cx, 408 + 150, WHITE if act else GREY, f"圖塊{i}", f"圖示{i}", BLUE if act else DOWN_L)
        txt(pg, (cx, 408 + 250), EVT[i][1], 34, 700, sc, f"事件{i}", f"圖塊{i}", "mm")
        if act:
            big(pg, cx, box, i)
        centers.append(cx)
        x += w + 12
    # 簡化進度線＋4 圓點
    pg.d.line((centers[0], 950, centers[3], 950), fill=LINE, width=8)
    for i, c in enumerate(centers):
        r = 18 if i == 0 else 12
        pg.d.ellipse((c - r, 950 - r, c + r, 950 + r), fill=ORANGE if i == 0 else BLUE_D)
        pg.reg(f"節點{i}", "page", (c - r, 950 - r, c + r, 950 + r))


def big_b(pg, cx, box, i):
    txt(pg, (cx, box[1] + 330), "25%", 64, 900, WHITE, "大數字B", f"圖塊{i}", "mm")
    txt(pg, (cx, box[1] + 392), "關稅稅率", 32, 700, WHITE, "數字註B", f"圖塊{i}", "mm")


def big_d(pg, cx, box, i):
    txt(pg, (cx, box[1] + 350), "25%", 128, 900, WHITE, "大數字D", f"圖塊{i}", "mm")
    txt(pg, (cx, box[1] + 440), "第 3 波清單稅率", 32, 700, WHITE, "數字註D", f"圖塊{i}", "mm")
    txt(pg, (cx, box[1] + 484), "（2019-05）", 30, 500, (225, 236, 252), "數字註D2", f"圖塊{i}", "mm")


# ---------- 四張 ----------
def page_A():
    pg = Page(1, 1)
    common(pg)
    BOX = (40, 408, 1040, 900)
    pg.d.rounded_rectangle(BOX, 28, fill=WHITE, outline=LINE, width=3)
    pg.reg("圖卡", "page", BOX)
    # 襯底：貨櫃吊車剪影（預混淺藍，不登記＝純襯底，數字壓在其上）
    c = BLUE_L
    d = pg.d
    d.rectangle((350, 470, 730, 510), fill=c)
    d.rectangle((350, 470, 390, 860), fill=c)
    d.rectangle((690, 470, 730, 860), fill=c)
    d.rectangle((300, 560, 780, 580), fill=c)
    d.rectangle((440, 580, 640, 640), fill=c)
    for k in range(3):
        d.rectangle((420 + k * 80, 800, 490 + k * 80, 860), fill=c)
    txt(pg, (540, 470), "美中貿易戰 · 台灣接單", 34, 700, SUB, "上註", "圖卡", "mm")
    txt(pg, (540, 640), "25%", 220, 900, BLUE, "英雄數字", "圖卡", "mm")
    txt(pg, (540, 790), "第 3 波清單稅率（2019-05）", 40, 900, INK, "數字說明", "圖卡", "mm")
    txt(pg, (540, 850), "美國對中國商品加徵", 32, 500, SUB, "數字註", "圖卡", "mm")
    era_rail(pg, 0)
    return pg


def page_B():
    pg = Page(1, 1)
    common(pg)
    era_tiles(pg, [235] * 4, [460, 360, 360, 360], big_b)
    return pg


def page_D():
    pg = Page(1, 1)
    common(pg)
    era_tiles(pg, [340, 208, 208, 208], [520, 360, 360, 360], big_d)
    return pg


# 台灣島簡化輪廓（經緯度，約 14 點）
TW = [(121.9, 25.3), (121.5, 25.3), (121.2, 25.05), (120.9, 24.85), (120.55, 24.3), (120.15, 23.7), (120.1, 23.0),
      (120.3, 22.55), (120.85, 21.9), (121.0, 22.3), (121.15, 22.8), (121.6, 24.0), (121.85, 24.6), (122.0, 25.1)]


def arrow(d, x0, x1, y, col):
    s = 1 if x1 > x0 else -1
    d.polygon([(x0, y - 18), (x1 - s * 50, y - 18), (x1 - s * 50, y - 44), (x1, y), (x1 - s * 50, y + 44),
               (x1 - s * 50, y + 18), (x0, y + 18)], fill=col)


def page_C():
    pg = Page(1, 1)
    common(pg)
    BOX = (40, 408, 1040, 900)
    pg.d.rounded_rectangle(BOX, 28, fill=WHITE, outline=LINE, width=3)
    pg.reg("圖卡", "page", BOX)
    k = 108
    pts = [(540 + (lo - 121.0) * k * 0.917, 658 - (la - 23.6) * k) for lo, la in TW]
    pg.d.polygon(pts, fill=BLUE)
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    pg.reg("台灣島", "圖卡", (min(xs), min(ys), max(xs), max(ys)))
    for cx, name, col in [(150, "美", BLUE_D), (930, "中", BLUE_D)]:
        pg.d.ellipse((cx - 72, 580, cx + 72, 724), fill=col)
        pg.reg(f"國{name}", "圖卡", (cx - 72, 580, cx + 72, 724))
        txt(pg, (cx, 652), name, 76, 900, WHITE, f"國字{name}", f"國{name}", "mm")
    arrow(pg.d, 240, 420, 652, BLUE)
    arrow(pg.d, 840, 660, 652, BLUE)
    pg.reg("箭頭左", "圖卡", (240, 608, 420, 696))
    pg.reg("箭頭右", "圖卡", (660, 608, 840, 696))
    txt(pg, (330, 560), "訂單", 48, 900, BLUE_D, "左標", "圖卡", "mm")
    txt(pg, (750, 560), "25%", 56, 900, ORANGE_D, "右標", "圖卡", "mm")
    txt(pg, (540, 436), "美中拉鋸，訂單往台灣流", 36, 700, SUB, "上註", "圖卡", "mm")
    txt(pg, (540, 870), "台灣＝供應鏈樞紐", 34, 900, BLUE_D, "下註", "圖卡", "mm")
    era_rail(pg, 0)
    return pg


def main():
    _ensure_fonts()
    OUT.mkdir(parents=True, exist_ok=True)
    for name, fn in [("A_big_number", page_A), ("B_era_rail", page_B), ("C_taiwan_hub", page_C), ("D_B_plus_A", page_D)]:
        pg = fn()
        issues = check(pg)
        pg.save(OUT / f"{name}.jpg")
        print(name, "重疊檢查：", "通過" if not issues else issues)


if __name__ == "__main__":
    main()
