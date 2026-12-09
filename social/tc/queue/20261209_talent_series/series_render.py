"""科技透明圈「科技人才變化」四篇輪播產圖（1080×1350）。
封面延伸 20261208_talent1/cover_A（Andy 12-08 指定喜歡 A）；每篇封面圖卡內容對應該時期，色帶只點亮該期。
數字全部來自 docs/marketing/channels/tc/carousel_tech_talent_stats_20261208.html（研調員）＋本檔補查（見各篇 post.md 出處）。
執行：python3 social/tc/queue/20261209_talent_series/series_render.py
輸出：ep1_trade／ep2_covid／ep3_ai／ep4_summary 各自的 jpg 與 overlap_report.json。
"""
from __future__ import annotations

import json
import math
import sys
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1]))
from carousel_kit import (BLUE, BLUE_L, F, INK, LINE, MUTE, ORANGE, ORANGE_D, ORANGE_L, SUB,  # noqa: E402
                          WHITE, Page, _ensure_fonts, check, wrap_check)

REPO = HERE.parents[3]
LOGO_DIR = REPO / "data" / "logos"
BOX = (40, 160, 1040, 830)
BAND = (234, 239, 247)
GREY = (148, 163, 184)
GREY_L = (226, 232, 240)
PH_BG = (240, 244, 250)

# 時期色：與品牌藍橘協調、彼此可區分；避開紅綠（台股漲跌色）與橘（薪資強調色）
ERAS = {
    "trade": dict(name="貿易戰", yr="2018～2019", start="2018 起", col=(124, 58, 237), lt=(243, 237, 254), dk=(91, 33, 182)),
    "covid": dict(name="疫情", yr="2020～2022", start="2020 起", col=(8, 145, 178), lt=(224, 244, 249), dk=(14, 116, 144)),
    "ai": dict(name="AI 爆發", yr="2023～2025", start="2023 起", col=BLUE, lt=BLUE_L, dk=(29, 78, 160)),
    "sum": dict(name="總結", yr="2019～2027", start="", col=INK, lt=(226, 232, 240), dk=INK),
}
ORDER = ["trade", "covid", "ai"]
TSMC_C, MTK_C = BLUE, ORANGE   # 全系列固定：台積電藍、聯發科橘

NAMES = {"3034": "聯詠", "2454": "聯發科", "2330": "台積電", "2354": "鴻準", "3006": "晶豪科", "2603": "長榮",
         "3592": "瑞鼎", "2317": "鴻海", "2379": "瑞昱", "5269": "祥碩", "8299": "群聯", "6669": "緯穎", "2344": "華邦電"}


# ---------------- 共用 ----------------

NAMEMARK = {"6191": "精成", "2385": "群光", "3231": "緯創"}   # 圖上方塊放不下或無標誌素材 → 公司名字標（待補官方 LOGO）
LOGO_SRC = HERE / "logo_src"   # 由 site/articles/logos/*.svg 轉出的高解析 PNG（來源見 SOURCES.md）


def logo(pg, code, x, y, size, parent):
    if code in NAMEMARK or not ((LOGO_SRC / f"{code}.png").exists() or (LOGO_DIR / f"{code}.png").exists()):
        nm = NAMEMARK.get(code, NAMES.get(code, code)[:2])
        pg.d.rounded_rectangle((x, y, x + size, y + size), 12, fill=WHITE, outline=(203, 213, 225), width=2)
        pg.reg(f"LOGO{code}", parent, (x, y, x + size, y + size))
        fs = min(28, int((size - 8) / 2))
        pg.text((x + size / 2, y + size / 2), nm, F(fs, 900), INK, f"LOGO字{code}", f"LOGO{code}", anchor="mm")
        return
    src = LOGO_SRC / f"{code}.png" if (LOGO_SRC / f"{code}.png").exists() else LOGO_DIR / f"{code}.png"
    im = Image.open(src).convert("RGBA")
    bb = im.getbbox()
    if bb:
        im = im.crop(bb)
    r = min(size / im.width, size / im.height)
    w, h = max(1, int(im.width * r)), max(1, int(im.height * r))
    im = im.resize((w, h), Image.LANCZOS)
    pg.im.paste(im, (int(x + (size - w) / 2), int(y + (size - h) / 2)), im)
    pg.reg(f"LOGO{code}", parent, (x, y, x + size, y + size))


def dashed(pg, pts, col, w=6, dash=22, gap=14):
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        L = math.hypot(x1 - x0, y1 - y0)
        if L == 0:
            continue
        ux, uy = (x1 - x0) / L, (y1 - y0) / L
        t = 0
        while t < L:
            e = min(t + dash, L)
            pg.d.line((x0 + ux * t, y0 + uy * t, x0 + ux * e, y0 + uy * e), fill=col, width=w)
            t += dash + gap


CUR = {"i": 1, "T": 0}


def inner(_idx, _total, era):
    CUR["i"] += 1
    idx, total = CUR["i"], CUR["T"]
    pg = Page(idx, total)
    E = ERAS[era]
    s = f"{idx} / {total}"
    tw = pg.d.textlength(s, font=F(28, 700))
    px0 = 1032 - tw - 44
    lab = f"{E['name']} {E['yr']}" if era != "sum" else "總結"
    cw = pg.d.textlength(lab, font=F(28, 700)) + 40
    box = (px0 - 16 - cw, 42, px0 - 16, 98)
    pg.d.rounded_rectangle(box, 28, fill=E["lt"])
    pg.reg("時期籤", "header", box)
    pg.text(((box[0] + box[2]) / 2, 70), lab, F(28, 700), E["dk"], "時期籤字", "時期籤", anchor="mm")
    pg.era = era
    return pg


def title(pg, t, sub):
    wrap_check(pg, t, F(64, 900), 1000)
    wrap_check(pg, sub, F(32, 500), 1000)
    pg.text((40, 160), t, F(64, 900), INK, "標題")
    pg.text((40, 252), sub, F(32, 500), SUB, "副標")


def read_box(pg, y0, head, lines, y1=1300):
    E = ERAS[pg.era]
    box = (40, y0, 1040, y1)
    pg.card(box, "怎麼讀卡", fill=E["lt"] if pg.era != "sum" else (232, 236, 243))
    pg.text((80, y0 + 40), head, F(36, 900), E["dk"], "怎麼讀標", "怎麼讀卡")
    y = y0 + 104
    for i, (s, strong) in enumerate(lines):
        f = F(34, 900) if strong else F(32, 500)
        wrap_check(pg, s, f, 920)
        pg.text((80, y), s, f, INK if strong else SUB, f"讀{i}", "怎麼讀卡")
        y += 60
    if y + 10 > y1:
        raise SystemExit(f"第 {pg.idx} 頁怎麼讀卡字太多")


def hbars(pg, box, rows, vmax, head=None, label_w=300, rh=None, vfont=44):
    """rows: dict(code|None, label, v|None, txt, col)。"""
    x0, y0, x1, y1 = box
    pg.card(box, "長條卡")
    y = y0 + 32
    if head:
        pg.text((x0 + 40, y), head, F(34, 900), INK, "長條卡標", "長條卡")
        y += 76
    n = len(rows)
    rh = rh or (y1 - 24 - y) / n
    for i, r in enumerate(rows):
        cy = y + rh * i + rh / 2
        lx = x0 + 40
        if r.get("code"):
            logo(pg, r["code"], lx, cy - 30, 60, "長條卡")
            lx += 76
        pg.text((lx, cy), r["label"], F(34, 900), INK, f"列名{i}", "長條卡", anchor="lm")
        bx0, bx1 = x0 + label_w, x1 - 240
        tr = (bx0, cy - 26, bx1, cy + 26)
        pg.d.rounded_rectangle(tr, 12, fill=(236, 241, 247))
        pg.reg(f"軌{i}", "長條卡", tr)
        if r.get("v") is not None:
            L = (bx1 - bx0) * r["v"] / vmax
            pg.d.rounded_rectangle((bx0, cy - 26, bx0 + max(L, 24), cy + 26), 12, fill=r["col"],
                                   outline=INK if r.get("mark") else None, width=5 if r.get("mark") else 0)
        pg.text((x1 - 36, cy), r["txt"], F(vfont, 900), r.get("tcol", r["col"]), f"值{i}", "長條卡", anchor="rm")


def columns(pg, box, items, vmax, head=None, name="柱卡", vfont=36, xfont=30, colw=None, base_pad=70, mfont=28):
    """items: (x標, 值|None, 色, 值字, 缺值字)。"""
    x0, y0, x1, y1 = box
    pg.card(box, name)
    top = y0 + 32
    if head:
        pg.text((x0 + 40, top), head, F(34, 900), INK, f"{name}標", name)
        top += 70
    base = y1 - base_pad
    ph = base - top - 56
    n = len(items)
    slot = (x1 - x0 - 80) / n
    cw = colw or min(110, slot * 0.6)
    pg.d.line((x0 + 40, base, x1 - 40, base), fill=GREY_L, width=3)
    for i, (xl, v, col, vt, miss) in enumerate(items):
        cx = x0 + 40 + slot * (i + 0.5)
        pg.text((cx, base + 14), xl, F(xfont, 700), SUB if v is not None else GREY, f"{name}x{i}", name, anchor="mt")
        if v is None:
            pg.text((cx, base - 24), miss or "查無", F(mfont, 900 if mfont > 28 else 700), GREY, f"{name}缺{i}", name, anchor="mb")
            continue
        h = ph * v / vmax
        r = (cx - cw / 2, base - h, cx + cw / 2, base)
        pg.d.rounded_rectangle(r, 10, fill=col)
        pg.reg(f"{name}柱{i}", name, (r[0], r[1], r[2], r[3] - 1))
        pg.text((cx, base - h - 10), vt, F(vfont, 900), col if col != GREY else SUB, f"{name}值{i}", name, anchor="mb")


def legend(pg, x, y, items, parent):
    for i, it in enumerate(items):
        lab, col, lt, code = it[:4]
        dot = it[4] if len(it) > 4 else col
        w = pg.d.textlength(lab, font=F(30, 900)) + (100 if code else 70)
        b = (x, y, x + w, y + 52)
        pg.d.rounded_rectangle(b, 26, fill=lt)
        pg.reg(f"圖例{i}", parent, b)
        if code:
            logo(pg, code, x + 10, y + 6, 40, f"圖例{i}")
            pg.text((x + 60, y + 26), lab, F(30, 900), col, f"圖例字{i}", f"圖例{i}", anchor="lm")
        else:
            pg.d.ellipse((x + 18, y + 14, x + 42, y + 38), fill=dot)
            pg.text((x + 54, y + 26), lab, F(30, 900), col, f"圖例字{i}", f"圖例{i}", anchor="lm")
        x += w + 16
    return x


def line_chart(pg, plot, years, series, ymin, ymax, labels, parent, shade=None, missing=(), xlabels=True):
    """plot=(x0,y0,x1,y1) 繪圖區（含底下年份字）。series: (色, {年:值})。labels: (系列, 年, 字, dx, dy)。"""
    x0, y0, x1, y1 = plot
    pg.reg("繪圖區", parent, plot)
    base = y1 - 50 if xlabels else y1 - 8
    top = y0 + 10
    n = len(years)
    X = {yr: x0 + 50 + (x1 - x0 - 100) * i / (n - 1) for i, yr in enumerate(years)}
    Y = lambda v: base - (base - top) * (v - ymin) / (ymax - ymin)  # noqa: E731
    if shade:
        for a, b, col in shade:
            xa = X[a] - (X[years[1]] - X[years[0]]) / 2 if a in X else x0
            xb = X[b] + (X[years[1]] - X[years[0]]) / 2 if b in X else x1
            pg.d.rectangle((max(x0, xa), top, min(x1, xb), base), fill=col)
    for k in range(5):
        yy = top + (base - top) * k / 4
        pg.d.line((x0 + 10, yy, x1 - 10, yy), fill=(236, 241, 247), width=2)
    pg.d.line((x0 + 10, base, x1 - 10, base), fill=GREY_L, width=3)
    for yr in years:
        if xlabels:
            pg.text((X[yr], base + 12), str(yr), F(28, 700), GREY if yr in missing else SUB, f"年{yr}", "繪圖區", anchor="mt")
        if yr in missing:
            dashed(pg, [(X[yr], top + 4), (X[yr], base - 4)], GREY_L, w=3, dash=10, gap=10)
    for col, data in series:
        ys = [y for y in years if y in data]
        for a, b in zip(ys, ys[1:]):
            gap = years.index(b) - years.index(a) > 1
            if gap:
                dashed(pg, [(X[a], Y(data[a])), (X[b], Y(data[b]))], col, w=4, dash=12, gap=10)
            else:
                pg.d.line((X[a], Y(data[a]), X[b], Y(data[b])), fill=col, width=7)
        for y in ys:
            r = 9
            pg.d.ellipse((X[y] - r, Y(data[y]) - r, X[y] + r, Y(data[y]) + r), fill=WHITE, outline=col, width=5)
    for i, (si, yr, s, dx, dy) in enumerate(labels):
        col, data = series[si]
        cx, cy = X[yr] + dx, Y(data[yr]) + dy
        bb = pg.d.textbbox((cx, cy), s, font=F(30, 900), anchor="mm")
        pg.d.rounded_rectangle((bb[0] - 6, bb[1] - 5, bb[2] + 6, bb[3] + 5), 8, fill=WHITE)
        pg.text((cx, cy), s, F(30, 900), col if col != GREY else SUB, f"點{i}", "繪圖區", anchor="mm")
    return X, Y


# ---------------- 封面 ----------------

def cover(n, era, l1, parts2, draw, btn="右滑看變化 ›››", era_line=None, sub=None):
    pg = Page(1, 1)
    pg.era = era
    E = ERAS[era]
    pg.d.rounded_rectangle(BOX, 28, fill=WHITE, outline=LINE, width=3)
    pg.reg("圖卡", "page", BOX)
    draw(pg)
    for i, k in enumerate(ORDER):
        e = ERAS[k]
        x0 = 60 + i * 324
        x1 = x0 + 312
        lit = era == "sum" or era == k
        fill, c1, c2 = (e["col"], WHITE, (235, 240, 250)) if lit else (BAND, INK, SUB)
        box = (x0, 694, x1, 808)
        pg.d.rounded_rectangle(box, 22, fill=fill)
        pg.reg(f"年代{i}", "圖卡", box)
        pg.text(((x0 + x1) / 2, 735), e["name"], F(44, 900), c1, f"年代名{i}", f"年代{i}", anchor="mm")
        pg.text(((x0 + x1) / 2, 781), e["start"], F(30, 500), c2, f"年代年{i}", f"年代{i}", anchor="mm")
    tag = f"科技人才變化-{n}"
    tw = pg.d.textlength(tag, font=F(46, 900)) + 80
    pg.d.rounded_rectangle((40, 836, 40 + tw, 916), 40, fill=E["lt"])
    pg.reg("系列標籤", "page", (40, 836, 40 + tw, 916))
    pg.text((40 + tw / 2, 876), tag, F(46, 900), E["dk"], "系列標籤字", "系列標籤", anchor="mm")
    wrap_check(pg, l1, F(96, 900), 1000)
    if era_line:
        pg.text((40, 964), era_line, F(40, 700), E["dk"], "時期小字", "page", anchor="lm")
        y1, y2, by = 1088, 1194, 1280
    else:
        y1, y2, by = 1040, 1160, 1236
    pg.runs((40, y1), [(l1, F(96, 900), INK)], "大字1")
    pg.runs((40, y2), [(s, F(96, 900), c) for s, c in parts2], "大字2")
    if pg.boxes[-1][2][2] > 1040:
        raise SystemExit("封面大字太長")
    if sub:
        pg.text((40, 1238), sub, F(32, 700), SUB, "補充小字", "page", anchor="lm")
    bc = E["col"] if era != "sum" else BLUE
    pg.d.rounded_rectangle((40, by, 440, by + 60), 30, fill=WHITE, outline=bc, width=3)
    pg.reg("右滑框", "page", (40, by, 440, by + 60))
    pg.text((240, by + 30), btn, F(30, 700), bc, "右滑字", "右滑框", anchor="mm")
    return pg


def qmark(pg, x, y, r, col, name, parent, fill=WHITE, tcol=None):
    pg.d.ellipse((x - r, y - r, x + r, y + r), fill=fill, outline=col, width=6)
    pg.reg(name, parent, (x - r, y - r, x + r, y + r))
    pg.text((x, y - 2), "?", F(int(r * 1.3), 900), tcol or col, name + "字", name, anchor="mm")


def draw_trade(pg):
    E = ERAS["trade"]
    pg.d.rounded_rectangle((72, 192, 520, 244), 26, fill=E["lt"])
    pg.reg("圖例框", "圖卡", (72, 192, 520, 244))
    pg.text((296, 218), "2019 非主管薪資中位數", F(30, 900), E["dk"], "圖例字", "圖例框", anchor="mm")
    plot = (72, 268, 1008, 676)
    pg.reg("繪圖區", "圖卡", plot)
    rows = [("3034", "聯詠", 239.8, E["col"]), ("2454", "聯發科", 233.9, MTK_C), ("2330", "台積電", 159.6, TSMC_C)]
    for i, (code, nm, v, col) in enumerate(rows):
        cy = 330 + i * 130
        logo(pg, code, 92, cy - 34, 68, "繪圖區")
        pg.text((178, cy), nm, F(40, 900), INK, f"名{i}", "繪圖區", anchor="lm")
        bx0, bx1 = 360, 880
        L = (bx1 - bx0) * v / 260
        pg.d.rounded_rectangle((bx0, cy - 30, bx0 + L, cy + 30), 14, fill=col)
        pg.reg(f"條{i}", "繪圖區", (bx0, cy - 30, bx0 + L, cy + 30))
        qmark(pg, 944, cy, 38, col if col != ORANGE else ORANGE_D, f"問{i}", "繪圖區")


def draw_covid(pg):
    E = ERAS["covid"]
    pg.d.rounded_rectangle((72, 192, 560, 244), 26, fill=E["lt"])
    pg.reg("圖例框", "圖卡", (72, 192, 560, 244))
    pg.text((316, 218), "2021 上市非主管薪資前三名", F(30, 900), E["dk"], "圖例字", "圖例框", anchor="mm")
    plot = (72, 262, 1008, 676)
    pg.reg("繪圖區", "圖卡", plot)
    base = 620
    for i, (v, rk) in enumerate([(401.8, "第 2"), (433.3, "第 1"), (399.2, "第 3")]):
        cx = 260 + i * 280
        h = 250 * v / 433.3
        pg.d.rounded_rectangle((cx - 80, base - h, cx + 80, base), 16, fill=E["col"] if rk == "第 1" else BAND)
        pg.reg(f"柱{i}", "繪圖區", (cx - 80, base - h, cx + 80, base - 1))
        qmark(pg, cx, int(base - h - 46), 38, E["col"] if rk == "第 1" else MUTE, f"問{i}", "繪圖區")
        pg.text((cx, base + 26), rk, F(32, 900), INK, f"名次{i}", "繪圖區", anchor="mm")
    pg.d.line((100, base, 980, base), fill=GREY_L, width=3)


def draw_ai(pg):
    E = ERAS["ai"]
    nx = legend(pg, 72, 192, [("台積電", BLUE, BLUE_L, "2330"), ("聯發科", ORANGE_D, ORANGE_L, "2454")], "圖卡")
    pg.d.rounded_rectangle((776, 192, 1008, 244), 26, fill=PH_BG)
    pg.reg("問章", "圖卡", (776, 192, 1008, 244))
    pg.text((892, 218), "差距剩多少？", F(30, 900), SUB, "問章字", "問章", anchor="mm")
    years = [2019, 2020, 2021, 2022, 2023, 2024, 2025]
    tsmc = {2019: 159.6, 2021: 185.1, 2022: 243.5, 2023: 224.8, 2024: 264.5, 2025: 316.2}
    mtk = {2019: 233.9, 2021: 399.2, 2022: 374.7, 2023: 309.4, 2024: 343.8, 2025: 355.2}
    X, Y = line_chart(pg, (72, 262, 900, 676), years, [(ORANGE, mtk), (BLUE, tsmc)], 130, 420, [], "圖卡",
                      shade=[(2023, 2025, (232, 240, 253))], missing=(2020,), xlabels=False)
    qmark(pg, 952, int((Y(316.2) + Y(355.2)) / 2), 40, BLUE, "問號", "圖卡")


def draw_sum(pg):
    xs = [72 + i * 242 for i in range(4)]
    for i, x in enumerate(xs):
        box = (x, 196, x + 210, 668)
        if i < 3:
            e = ERAS[ORDER[i]]
            pg.d.rounded_rectangle(box, 24, fill=e["lt"])
            pg.reg(f"期卡{i}", "圖卡", box)
            pg.text((x + 105, 250), e["name"], F(36, 900), e["dk"], f"期名{i}", f"期卡{i}", anchor="mm")
            qmark(pg, x + 105, 420, 62, e["col"], f"期問{i}", f"期卡{i}")
            pg.text((x + 105, 560), "榜首是誰", F(30, 700), e["dk"], f"期說{i}", f"期卡{i}", anchor="mm")
            pg.text((x + 105, 610), "薪水多少", F(30, 700), e["dk"], f"期說b{i}", f"期卡{i}", anchor="mm")
        else:
            pg.d.rounded_rectangle(box, 24, fill=ORANGE_L)
            dashed(pg, [(x + 4, 200), (x + 206, 200), (x + 206, 664), (x + 4, 664), (x + 4, 200)], ORANGE, w=4, dash=14, gap=10)
            pg.reg("下一卡", "圖卡", box)
            pg.text((x + 105, 250), "人才缺口", F(36, 900), ORANGE_D, "下一名", "下一卡", anchor="mm")
            qmark(pg, x + 105, 420, 62, ORANGE_D, "下一問", "下一卡")
            pg.text((x + 105, 560), "下一個在哪", F(30, 700), ORANGE_D, "下一說", "下一卡", anchor="mm")
            pg.text((x + 105, 610), "看預測", F(30, 700), ORANGE_D, "下一說b", "下一卡", anchor="mm")



# ---------------- 12-09 擴充：整條供應鏈（IC 設計以外的環節） ----------------
# 環節色只用在環節標籤，標籤一律附文字（不靠顏色辨識）
SEG = {
    "IC 設計": ((30, 58, 95), (226, 232, 240)),      # 深藍灰
    "晶圓代工": ((63, 98, 18), (236, 243, 222)),      # 橄欖
    "封測": ((100, 116, 139), (241, 245, 249)),       # 灰
    "設備材料": ((146, 64, 14), (254, 237, 220)),     # 赭褐
    "供應商": ((157, 23, 77), (252, 231, 243)),       # 酒紅
    "系統廠": ((68, 64, 60), (231, 229, 228)),        # 暖深灰
}
SEG_ORDER = ["IC 設計", "晶圓代工", "封測", "設備材料", "供應商", "系統廠"]
# 站上 data/logos 沒有，或圖檔不是公司標誌（群光為鍵盤照片）→ 中性佔位，列待補
LOGO_PLACEHOLDER = {"6191", "3231", "2385"}
NAMES.update({"2404": "漢唐", "7769": "鴻勁", "3131": "弘塑", "6223": "旺矽", "2385": "群光", "2308": "台達電",
              "6191": "精成科", "3596": "智易", "2382": "廣達", "2357": "華碩", "2377": "微星", "2303": "聯電",
              "2324": "仁寶", "3231": "緯創", "4938": "和碩", "2356": "英業達"})


def seg_chip(pg, x, y, seg, parent, name, font=28, anchor_right=False):
    col, lt = SEG[seg]
    w = pg.d.textlength(seg, font=F(font, 900)) + 32
    x0 = x - w if anchor_right else x
    b = (x0, y, x0 + w, y + font + 20)
    pg.d.rounded_rectangle(b, (font + 20) // 2, fill=lt)
    pg.reg(name, parent, b)
    pg.text(((b[0] + b[2]) / 2, (b[1] + b[3]) / 2), seg, F(font, 900), col, name + "字", name, anchor="mm")
    return b


def chain_matrix(pg, box, rows, head):
    """rows: [(列名, 列色, [(環節, 公司, 值字) 或 (環節, None, '查無')])]；格子色深淺依值。"""
    x0, y0, x1, y1 = box
    pg.card(box, "矩陣卡")
    pg.text((x0 + 30, y0 + 28), head, F(30, 900), INK, "矩陣標", "矩陣卡")
    lw = 130
    cw = (x1 - x0 - 40 - lw) / 6
    hy = y0 + 92
    for j, s in enumerate(SEG_ORDER):
        cx = x0 + 20 + lw + cw * (j + 0.5)
        pg.text((cx, hy + 20), s, F(28, 900), SEG[s][0], f"欄{j}", "矩陣卡", anchor="mm")
    rh = (y1 - (hy + 56) - 20) / len(rows)
    for i, (rn, rcol, cells) in enumerate(rows):
        ry = hy + 56 + rh * i
        pg.text((x0 + 28, ry + rh / 2 - 18), rn[0], F(30, 900), rcol, f"列名{i}", "矩陣卡", anchor="lm")
        pg.text((x0 + 28, ry + rh / 2 + 22), rn[1], F(28, 700), SUB, f"列年{i}", "矩陣卡", anchor="lm")
        for j, (seg, co, vt) in enumerate(cells):
            bx = x0 + 20 + lw + cw * j
            b = (bx + 6, ry + 8, bx + cw - 6, ry + rh - 8)
            if co:
                v = float(vt)
                a = min(1, max(0, (v - 100) / 340))
                col, lt = SEG[seg]
                fill = tuple(int(lt[k] + (col[k] - lt[k]) * a * 0.35) for k in range(3))
                pg.d.rounded_rectangle(b, 14, fill=fill)
                pg.reg(f"格{i}{j}", "矩陣卡", b)
                tc = INK
                pg.text(((b[0] + b[2]) / 2, b[1] + rh * 0.32), co, F(28, 900), tc, f"格名{i}{j}", f"格{i}{j}", anchor="mm")
                pg.text(((b[0] + b[2]) / 2, b[1] + rh * 0.66), vt, F(32, 900), tc, f"格值{i}{j}", f"格{i}{j}", anchor="mm")
            else:
                pg.d.rounded_rectangle(b, 14, fill=WHITE, outline=GREY_L, width=3)
                pg.reg(f"格{i}{j}", "矩陣卡", b)
                lines = vt.split("|")
                for k2, ln in enumerate(lines):
                    pg.text(((b[0] + b[2]) / 2, (b[1] + b[3]) / 2 + (k2 - (len(lines) - 1) / 2) * 38), ln, F(28, 700), SUB,
                            f"格名{i}{j}{k2}", f"格{i}{j}", anchor="mm")


def seg_rank(pg, box, rows, vmax, head):
    """跨環節排行：每列＝LOGO＋公司＋環節籤＋長條＋值。rows: (code, 名, 環節, 值)。"""
    x0, y0, x1, y1 = box
    pg.card(box, "排行卡")
    pg.text((x0 + 36, y0 + 28), head, F(30, 900), INK, "排行標", "排行卡")
    top = y0 + 92
    rh = (y1 - 20 - top) / len(rows)
    for i, (code, nm, seg, v) in enumerate(rows):
        cy = top + rh * i + rh / 2
        logo(pg, code, x0 + 30, cy - 26, 52, "排行卡")
        pg.text((x0 + 96, cy), nm, F(32, 900), INK, f"排名{i}", "排行卡", anchor="lm")
        seg_chip(pg, x0 + 236, cy - 24, seg, "排行卡", f"排籤{i}")
        bx0, bx1 = x0 + 400, x1 - 170
        L = (bx1 - bx0) * v / vmax
        pg.d.rounded_rectangle((bx0, cy - 20, bx0 + L, cy + 20), 10, fill=SEG[seg][0])
        pg.reg(f"排條{i}", "排行卡", (bx0, cy - 20, bx0 + L, cy + 20))
        pg.text((x1 - 30, cy), f"{v:.1f}", F(36, 900), SEG[seg][0], f"排值{i}", "排行卡", anchor="rm")


def diverge(pg, box, rows, head, lim=60):
    """正負分歧長條：rows: (code, 名, 環節, 起值字, 終值字, 變化%)。"""
    x0, y0, x1, y1 = box
    pg.card(box, "分歧卡")
    pg.text((x0 + 36, y0 + 28), head, F(30, 900), INK, "分歧標", "分歧卡")
    top = y0 + 92
    mid = x0 + 660
    half = 230
    rh = (y1 - 20 - top) / len(rows)
    pg.d.line((mid, top, mid, y1 - 20), fill=GREY, width=3)
    for i, (code, nm, seg, a, b, ch) in enumerate(rows):
        cy = top + rh * i + rh / 2
        logo(pg, code, x0 + 30, cy - 26, 52, "分歧卡")
        pg.text((x0 + 96, cy - 18), nm, F(32, 900), INK, f"分名{i}", "分歧卡", anchor="lm")
        pg.text((x0 + 96, cy + 22), f"{a}→{b}", F(28, 700), SUB, f"分值{i}", "分歧卡", anchor="lm")
        L = half * min(abs(ch), lim) / lim
        col = ORANGE if ch > 0 else (148, 163, 184)
        if ch >= 0:
            r = (mid, cy - 22, mid + max(L, 6), cy + 22)
            pg.d.rounded_rectangle(r, 8, fill=col)
            pg.text((r[2] + 12, cy), f"+{ch:.0f}%", F(34, 900), ORANGE_D, f"分變{i}", "分歧卡", anchor="lm")
        else:
            r = (mid - max(L, 6), cy - 22, mid, cy + 22)
            pg.d.rounded_rectangle(r, 8, fill=col)
            pg.text((r[0] - 12, cy), f"{ch:.0f}%", F(34, 900), MUTE, f"分變{i}", "分歧卡", anchor="rm")
        pg.reg(f"分條{i}", "分歧卡", r)


def range_rows(pg, box, rows, head, lo=140, hi=370):
    """區間圖：每環節一列，畫查到公司的最低到最高。rows: (環節, [(名, 值)] 或 [])。"""
    x0, y0, x1, y1 = box
    pg.card(box, "區間卡")
    pg.text((x0 + 36, y0 + 28), head, F(30, 900), INK, "區間標", "區間卡")
    top = y0 + 92
    ax0, ax1 = x0 + 400, x0 + 790
    X = lambda v: ax0 + (ax1 - ax0) * (v - lo) / (hi - lo)  # noqa: E731
    rh = (y1 - 70 - top) / len(rows)
    for k in range(lo, hi + 1, 50 if hi - lo > 150 else 25):
        if k % 100 == 0:
            pg.d.line((X(k), top, X(k), y1 - 64), fill=(236, 241, 247), width=2)
            pg.text((X(k), y1 - 56), f"{k}", F(28, 700), SUB, f"刻{k}", "區間卡", anchor="mt")
    for i, (seg, pts) in enumerate(rows):
        cy = top + rh * i + rh / 2
        seg_chip(pg, x0 + 30, cy - 24, seg, "區間卡", f"區籤{i}")
        col = SEG[seg][0]
        if not pts or isinstance(pts, str):
            pg.text((X(250), cy), pts or "本次查無", F(30, 700), SUB, f"區無{i}", "區間卡", anchor="mm")
            continue
        pts = sorted(pts, key=lambda t: t[1])
        a, b = pts[0], pts[-1]
        if len(pts) > 1:
            pg.d.rounded_rectangle((X(a[1]), cy - 10, X(b[1]), cy + 10), 10, fill=SEG[seg][1])
        for nm, v in (pts[0], pts[-1]):
            pg.d.ellipse((X(v) - 12, cy - 12, X(v) + 12, cy + 12), fill=col)
        pg.text((X(b[1]) + 22, cy), f"{b[0]} {b[1]:.1f}", F(28, 900), col, f"區高{i}", "區間卡", anchor="lm")
        if len(pts) > 1:
            pg.text((X(a[1]) - 22, cy), f"{a[0]} {a[1]:.1f}", F(28, 700), SUB, f"區低{i}", "區間卡", anchor="rm")


def scatter_log(pg, box, pts, head):
    """散佈圖：x＝非主管人數（對數刻度）、y＝中位數。pts: (名, 人數, 值, 環節, dx, dy, anchor)。"""
    x0, y0, x1, y1 = box
    pg.card(box, "散佈卡")
    pg.text((x0 + 36, y0 + 28), head, F(30, 900), INK, "散佈標", "散佈卡")
    plot = (x0 + 30, y0 + 84, x1 - 30, y1 - 20)
    pg.reg("散佈區", "散佈卡", plot)
    px0, py0, px1, py1 = plot[0] + 70, plot[1] + 10, plot[2] - 20, plot[3] - 60
    lx0, lx1 = math.log10(150), math.log10(120000)
    X = lambda n: px0 + (px1 - px0) * (math.log10(n) - lx0) / (lx1 - lx0)  # noqa: E731
    Y = lambda v: py1 - (py1 - py0) * (v - 130) / (380 - 130)  # noqa: E731
    for v in (150, 200, 250, 300, 350):
        pg.d.line((px0, Y(v), px1, Y(v)), fill=(236, 241, 247), width=2)
        pg.text((px0 - 12, Y(v)), str(v), F(28, 700), SUB, f"y{v}", "散佈區", anchor="rm")
    for n, s in ((1000, "1 千"), (10000, "1 萬"), (100000, "10 萬")):
        pg.d.line((X(n), py0, X(n), py1), fill=(236, 241, 247), width=2)
        pg.text((X(n), py1 + 14), s, F(28, 700), SUB, f"x{n}", "散佈區", anchor="mt")
    pg.d.line((px0, py1, px1, py1), fill=GREY_L, width=3)
    for i, (nm, n, v, seg, dx, dy, anc) in enumerate(pts):
        cx, cy = X(n), Y(v)
        if abs(dx) > 30 or abs(dy) > 30:
            pg.d.line((cx, cy, cx + dx * 0.8, cy + dy * 0.8), fill=GREY, width=2)
        pg.d.ellipse((cx - 11, cy - 11, cx + 11, cy + 11), fill=SEG[seg][0], outline=WHITE, width=3)
        pg.text((cx + dx, cy + dy), nm, F(30, 900), SEG[seg][0], f"散名{i}", "散佈區", anchor=anc)


def seg_legend(pg, x, y, segs, parent):
    for i, s in enumerate(segs):
        b = seg_chip(pg, x, y, s, parent, f"環例{i}")
        x = b[2] + 12


# ---- 各篇新增頁 ----

def ep1_chain(out):
    E = ERAS["trade"]
    pg = inner(0, 0, "trade")
    title(pg, "2019 六個環節，查到三格", "2019 年度・非主管全時員工薪資中位數，各環節查到的最高者")
    card = (40, 318, 1040, 880)
    pg.card(card, "拼圖卡")
    tiles = [("IC 設計", "3034", "聯詠", "239.8 萬"), ("晶圓代工", "2330", "台積電", "159.6 萬"), ("封測", None, None, None),
             ("設備材料", None, None, None), ("供應商", "2354", "鴻準", "238.8 萬"), ("系統廠", None, None, None)]
    for k, (seg, code, nm, v) in enumerate(tiles):
        c, r = k % 3, k // 3
        b = (64 + c * 324, 346 + r * 262, 364 + c * 324, 590 + r * 262)
        col, lt = SEG[seg]
        pg.card(b, f"拼{k}", "拼圖卡", fill=lt if code else WHITE, r=20, outline=None if code else GREY_L)
        pg.text((b[0] + 24, b[1] + 22), seg, F(30, 900), col, f"拼環{k}", f"拼{k}")
        if code:
            logo(pg, code, b[0] + 24, b[1] + 90, 56, f"拼{k}")
            pg.text((b[0] + 96, b[1] + 118), nm, F(34, 900), INK, f"拼名{k}", f"拼{k}", anchor="lm")
            pg.text((b[0] + 24, b[1] + 196), v, F(40, 900), col, f"拼值{k}", f"拼{k}", anchor="lm")
        else:
            pg.text(((b[0] + b[2]) / 2, b[1] + 150), "查無", F(44, 900), GREY, f"拼無{k}", f"拼{k}", anchor="mm")
    read_box(pg, 904, "怎麼讀", [("封測、設備材料、系統廠 2019 查無", True), ("首年公開整理只列前段班，原始彙總表未取得", False),
                                ("查到的三家裡，供應商鴻準跟 IC 設計同級", False)])
    out.append(("x_chain2019", pg))

    pg = inner(0, 0, "trade")
    title(pg, "2019 前段班的供應商", "2019～2025 年度・鴻準非主管薪資中位數")
    card = (40, 318, 1040, 940)
    pg.card(card, "線卡")
    legend(pg, 80, 346, [("鴻準", (157, 23, 77), (252, 231, 243), "2354")], "線卡")
    seg_chip(pg, 1000, 346, "供應商", "線卡", "線籤", anchor_right=True)
    years = list(range(2019, 2026))
    fx = {2019: 238.8, 2021: 339.0, 2022: 163.4, 2023: 155.3, 2025: 166.3}
    line_chart(pg, (60, 420, 1020, 920), years, [((157, 23, 77), fx)], 100, 380,
               [(0, 2019, "238.8", 0, -40), (0, 2021, "339.0", 0, -40), (0, 2022, "163.4", 0, 40),
                (0, 2023, "155.3", 0, 40), (0, 2025, "166.3", 0, -40)], "線卡", missing=(2020, 2024))
    read_box(pg, 964, "怎麼讀", [("2021 衝到 339.0 萬，隔年少了一半以上", True), ("2020、2024 年本次查無，以虛線帶過", False),
                                ("同一家公司，不同年可以差很多", False)])
    out.append(("x_foxconntech", pg))


def ep2_chain(out):
    pg = inner(0, 0, "covid")
    title(pg, "2021 年，各環節誰最高", "2021 年度・非主管全時員工薪資中位數，本站查到的公司")
    seg_rank(pg, (40, 318, 1040, 1020), [
        ("3006", "晶豪科", "IC 設計", 433.3), ("2354", "鴻準", "供應商", 339.0), ("2377", "微星", "系統廠", 193.5),
        ("2330", "台積電", "晶圓代工", 185.1), ("2317", "鴻海", "系統廠", 182.9), ("6191", "精成科", "供應商", 178.7),
        ("2404", "漢唐", "設備材料", 119.0)], 460, "單位：萬元／年")
    read_box(pg, 1044, "怎麼讀", [("IC 設計最高，供應商鴻準第二", True), ("封測 2021 年中位數本次查無", False)])
    out.append(("x_chain2021", pg))

    pg = inner(0, 0, "covid")
    title(pg, "誰的中位數降最多", "2021→2022 年度・非主管薪資中位數變化，本站計算")
    diverge(pg, (40, 318, 1040, 1000), [
        ("2330", "台積電", "晶圓代工", "185.1", "243.5", 31.5), ("2404", "漢唐", "設備材料", "119.0", "127.7", 7.3),
        ("2317", "鴻海", "系統廠", "182.9", "176.8", -3.3), ("2454", "聯發科", "IC 設計", "399.2", "374.7", -6.1),
        ("2377", "微星", "系統廠", "193.5", "147.8", -23.6), ("2354", "鴻準", "供應商", "339.0", "163.4", -51.8)],
        "右＝上升、左＝下降；單位：萬元")
    read_box(pg, 1024, "怎麼讀", [("鴻準少了一半、微星少了約四分之一", True), ("同一年，台積電反而多了約三成", False)])
    out.append(("x_after", pg))

    pg = inner(0, 0, "covid")
    title(pg, "系統廠五家差多少", "2022 年度・非主管全時員工平均數，非中位數")
    hbars(pg, (40, 318, 1040, 980), [
        dict(code="2382", label="廣達", v=150.1, txt="150.1 萬", col=(68, 64, 60), tcol=INK),
        dict(code="2324", label="仁寶", v=135.2, txt="135.2 萬", col=(68, 64, 60), tcol=INK),
        dict(code="3231", label="緯創", v=131.8, txt="131.8 萬", col=(68, 64, 60), tcol=INK),
        dict(code="4938", label="和碩", v=129.9, txt="129.9 萬", col=(68, 64, 60), tcol=INK),
        dict(code="2356", label="英業達", v=102.4, txt="102.4 萬", col=(68, 64, 60), tcol=INK)],
        170, head="代工組裝五家，單位：萬元／年", vfont=40)
    read_box(pg, 1004, "怎麼讀", [("同是系統廠，最高跟最低差 47.7 萬", True), ("這頁是平均數，不跟其他頁的中位數比", False)])
    out.append(("x_five", pg))


def ep3_chain(out):
    pg = inner(0, 0, "ai")
    title(pg, "2025 年，六個環節一張看", "2025 年度・非主管薪資中位數，本站查到的最低到最高")
    range_rows(pg, (40, 318, 1040, 1040), [
        ("IC 設計", [("聯詠", 265.2), ("瑞昱", 319.3), ("祥碩", 337.4), ("聯發科", 355.2)]),
        ("晶圓代工", [("台積電", 316.2)]),
        ("封測", "三家都未進上市前 30"),
        ("設備材料", [("旺矽", 150.1), ("弘塑", 183.1), ("漢唐", 202.4), ("鴻勁", 266.7)]),
        ("供應商", [("鴻準", 166.3), ("台達電", 166.5), ("精成科", 167.7), ("群光", 192.0)]),
        ("系統廠", [("華碩", 153.9), ("廣達", 171.6), ("鴻海", 202.8), ("緯穎", 227.0)])],
        "上市為主、未含上櫃 IC 設計；旺矽、弘塑為上櫃")
    read_box(pg, 1064, "怎麼讀", [("IC 設計最高，台積電已進同一區間", True), ("封測：該榜第 30 名 171.3 萬，本站推論低於此", False)])
    out.append(("x_range2025", pg))

    pg = inner(0, 0, "ai")
    E = ERAS["ai"]
    title(pg, "IC 設計以外的上升者", "非主管薪資中位數・起訖年依查得資料，本站計算")
    card = (40, 318, 1040, 1040)
    pg.card(card, "對照卡")
    legend(pg, 80, 342, [("起始年", SUB, PH_BG, None, GREY), ("2025", E["dk"], E["lt"], None, (96, 140, 220))], "對照卡")
    rows = [("2404", "漢唐", "設備材料", "2021", 119.0, 202.4, "+70%"), ("2385", "群光", "供應商", "2021", 148.2, 192.0, "+30%"),
            ("2382", "廣達", "系統廠", "2024", 149.0, 171.6, "+15%"), ("2317", "鴻海", "系統廠", "2021", 182.9, 202.8, "+11%"),
            ("2308", "台達電", "供應商", "2024", 154.3, 166.5, "+8%")]
    for i, (code, nm, seg, y0_, a, b, ch) in enumerate(rows):
        y = 418 + i * 126
        logo(pg, code, 80, y + 20, 56, "對照卡")
        pg.text((150, y + 30), nm, F(32, 900), INK, f"對名{i}", "對照卡", anchor="lm")
        pg.text((150, y + 76), f"{y0_}→2025", F(28, 700), SUB, f"對年{i}", "對照卡", anchor="lm")
        bx0, bx1 = 340, 760
        for j, (v, col) in enumerate([(a, GREY), (b, (96, 140, 220))]):
            yy = y + 8 + j * 50
            L = (bx1 - bx0) * v / 230
            pg.d.rounded_rectangle((bx0, yy, bx0 + L, yy + 38), 10, fill=col)
            pg.reg(f"對條{i}{j}", "對照卡", (bx0, yy, bx0 + L, yy + 38))
            pg.text((bx0 + L + 12, yy + 19), f"{v:.1f}", F(28, 900), SUB if j == 0 else E["dk"], f"對值{i}{j}", "對照卡", anchor="lm")
        pg.text((1000, y + 52), ch, F(40, 900), ORANGE_D, f"對變{i}", "對照卡", anchor="rm")
    read_box(pg, 1064, "怎麼讀", [("漢唐 2021→2025 +70%，四次都上升", True), ("起訖年不同，只比方向，不排名次", False)])
    out.append(("x_risers", pg))

    pg = inner(0, 0, "ai")
    title(pg, "人數和薪資，有沒有關係？", "2025 年度・非主管全時員工人數與薪資中位數，9 家")
    pts = [("台積電", 74988, 316.2, "晶圓代工", 0, -26, "mb"), ("聯發科", 11823, 355.2, "IC 設計", 0, -26, "mb"),
           ("台達電", 13046, 166.5, "供應商", 70, 56, "lm"), ("廣達", 10886, 171.6, "系統廠", 0, -64, "mb"),
           ("鴻海", 4096, 202.8, "系統廠", -24, 0, "rm"), ("緯穎", 1296, 227.0, "系統廠", 24, 0, "lm"),
           ("漢唐", 838, 202.4, "設備材料", -24, 0, "rm"), ("鴻勁", 602, 266.7, "設備材料", 24, 0, "lm"),
           ("弘塑", 219, 183.1, "設備材料", 24, 0, "lm")]
    scatter_log(pg, (40, 318, 1040, 980), pts, "橫軸＝非主管人數，對數刻度；縱軸＝萬元，從 130 起")
    read_box(pg, 1004, "怎麼讀", [("從這 9 家看不出人多就給得少", True),
                                ("樣本不是完整名單；人數為上市公司本身申報", False)])
    out.append(("x_scatter", pg))


def ep4_chain(out):
    pg = inner(0, 0, "sum")
    title(pg, "六環節 × 三時期", "非主管薪資中位數・各格為本站查到的上市公司中最高，萬元")
    rows = [(("貿易戰", "2019"), ERAS["trade"]["dk"], [("IC 設計", "聯詠", "239.8"), ("晶圓代工", "台積電", "159.6"), ("封測", None, "查無"),
                                                   ("設備材料", None, "查無"), ("供應商", "鴻準", "238.8"), ("系統廠", None, "查無")]),
            (("疫情", "2021"), ERAS["covid"]["dk"], [("IC 設計", "晶豪科", "433.3"), ("晶圓代工", "台積電", "185.1"), ("封測", None, "查無"),
                                                 ("設備材料", "漢唐", "119.0"), ("供應商", "鴻準", "339.0"), ("系統廠", "微星", "193.5")]),
            (("AI 爆發", "2025"), ERAS["ai"]["dk"], [("IC 設計", "聯發科", "355.2"), ("晶圓代工", "台積電", "316.2"), ("封測", None, "未進|前 30"),
                                                  ("設備材料", "鴻勁", "266.7"), ("供應商", "群光", "192.0"), ("系統廠", "緯穎", "227.0")])]
    chain_matrix(pg, (40, 318, 1040, 1000), rows, "同一欄內比較：顏色越深＝越高")
    read_box(pg, 1024, "怎麼讀", [("查得到的數字裡，IC 設計三期都在前段", True), ("查無＝本站沒查到，不是低；各格非完整排名", False)])
    out.append(("x_matrix", pg))

    pg = inner(0, 0, "sum")
    title(pg, "中位數漲跌對照", "2021→2025 年度・非主管薪資中位數，本站計算")
    cols = [("上升較多", ORANGE_D, ORANGE_L, [("2330", "台積電", "185.1→316.2", "+71%"), ("2404", "漢唐", "119.0→202.4", "+70%"),
                                          ("2385", "群光", "148.2→192.0", "+30%"), ("2317", "鴻海", "182.9→202.8", "+11%")]),
            ("下降較多", MUTE, PH_BG, [("3006", "晶豪科", "433.3→193.8", "-55%"), ("2354", "鴻準", "339.0→166.3", "-51%"),
                                    ("3034", "聯詠", "401.8→265.2", "-34%"), ("2454", "聯發科", "399.2→355.2", "-11%"),
                                    ("6191", "精成科", "178.7→167.7", "-6%"), ("2379", "瑞昱", "327.0→319.3", "-2%")])]
    for k, (hd, col, lt, items) in enumerate(cols):
        b = (40 + k * 512, 318, 528 + k * 512, 1040)
        pg.card(b, f"名單{k}", fill=lt)
        pg.text((b[0] + 30, 346), hd, F(40, 900), col, f"名單標{k}", f"名單{k}")
        for i, (code, nm, yr, ch) in enumerate(items):
            y = 430 + i * 100
            logo(pg, code, b[0] + 28, y + 14, 52, f"名單{k}")
            pg.text((b[0] + 96, y + 22), nm, F(32, 900), INK, f"名{k}{i}", f"名單{k}")
            pg.text((b[0] + 96, y + 64), yr, F(28, 700), SUB, f"年{k}{i}", f"名單{k}")
            pg.text((b[2] - 28, y + 40), ch, F(38, 900), col, f"變{k}{i}", f"名單{k}", anchor="rm")
    read_box(pg, 1064, "怎麼讀", [("同一窗口比：2021 的高點多數回落", True), ("祥碩 2021 查無，未列入；只比方向", False)])
    out.append(("x_lists", pg))


# ---------------- 第 1 篇：貿易戰 ----------------

def bonus_page(era, title_t, sub, rows, vmax, lines, head):
    pg = inner(0, 0, era)
    title(pg, title_t, sub)
    hbars(pg, (40, 318, 1040, 900), rows, vmax, head=head, label_w=330, vfont=40)
    read_box(pg, 924, "怎麼讀", lines)
    return pg


def ep1():
    T = 10
    CUR.update(i=1, T=T)
    out = []
    out.append(("1_cover", cover(1, "trade", "近年科技變化，", [("從疫情前說起", ORANGE_D)], draw_trade, era_line="疫情前 2018～2019　貿易戰期", sub="半導體上中下游與系統廠：薪資、人才怎麼變")))

    pg = inner(2, T, "trade")
    title(pg, "貿易戰那兩年", "2018～2020・公開報導與證交所公告整理")
    E = ERAS["trade"]
    card = (40, 318, 1040, 980)
    pg.card(card, "時間軸卡")
    nodes = [("2018", "美方陸續加徵關稅", "供應鏈開始調整"),
             ("2019 前三季", "電子類股獲利 6,290 億", "上市櫃類股第一"),
             ("2020 年 6 月 30 日", "證交所首度公布", "非主管薪資中位數"),
             ("2018 年度", "這個口徑查無", "所以本集只有 2019 一個點")]
    pg.d.line((112, 380, 112, 900), fill=GREY_L, width=6)
    for i, (d, a, b) in enumerate(nodes):
        y = 352 + i * 152
        pg.d.ellipse((92, y + 36, 132, y + 76), fill=E["col"] if i < 3 else GREY)
        pg.reg(f"點{i}", "時間軸卡", (92, y + 36, 132, y + 76))
        pg.text((168, y + 22), d, F(32, 900), E["dk"] if i < 3 else MUTE, f"日{i}", "時間軸卡")
        pg.text((168, y + 72), a, F(36, 900), INK, f"事{i}", "時間軸卡")
        pg.text((604, y + 80), b, F(28, 500), SUB, f"補{i}", "時間軸卡")
    read_box(pg, 1004, "怎麼讀", [("2019 是第一年能用同口徑比薪水", True), ("沒有前一年，所以本集不畫趨勢線", False)])
    out.append(("2_timeline", pg))

    pg = inner(3, T, "trade")
    title(pg, "2019 年，誰給最多", "2019 年度・證交所非主管全時員工薪資中位數")
    hbars(pg, (40, 318, 1040, 900), [
        dict(code="3034", label="聯詠", v=239.8, txt="239.8 萬", col=E["col"]),
        dict(code="2354", label="鴻準", v=238.8, txt="238.8 萬", col=E["col"]),
        dict(code="2454", label="聯發科", v=233.9, txt="233.9 萬", col=MTK_C, tcol=ORANGE_D),
        dict(code="2330", label="台積電", v=159.6, txt="159.6 萬", col=TSMC_C)],
        260, head="單位：萬元／年")
    read_box(pg, 924, "怎麼讀", [("聯詠是 2019 年榜單居首", True), ("IC 設計、供應商、代工都有公司進榜", False),
                                ("同口徑看各環節，下一頁看 2019→2025 怎麼變", False)])
    out.append(("3_rank2019", pg))

    pg = inner(4, T, "trade")
    title(pg, "上中下游與系統廠，變不一樣", "非主管薪資中位數，本站計算變動幅度；灰色＝下降")
    SGC = {"IC 設計": (124, 58, 237), "晶圓代工": TSMC_C, "供應商": (157, 23, 77), "系統廠": (180, 83, 9)}
    hbars(pg, (40, 318, 1040, 900), [
        dict(code="2330", label="代工 台積電", v=98.1, txt="+98%", col=SGC["晶圓代工"]),
        dict(code="2454", label="IC 設計 聯發科", v=52, txt="+52%", col=SGC["IC 設計"]),
        dict(code="3034", label="IC 設計 聯詠", v=11, txt="+11%", col=SGC["IC 設計"]),
        dict(code="2317", label="系統廠 鴻海", v=10.9, txt="+11%", col=SGC["系統廠"]),
        dict(code="2354", label="供應商 鴻準", v=30.4, txt="-30%", col=GREY, tcol=SUB)],
        100, head="2019→2025（鴻海為 2021→2025）", label_w=380, vfont=40)
    read_box(pg, 924, "怎麼讀", [("同樣 6 年，各環節差很多", True), ("代工翻倍、IC 設計小漲、供應商下降", True),
                                ("系統廠只查到 2021 起，不與 2019 並排", False), ("2019→2025 的完整環節對照看後面兩集", False)])
    out.append(("4_chains", pg))

    out.append(("4b_bonus", bonus_page("trade", "公司公布的分紅，2017～2019", "平均每人分紅・新聞以員工數推算，單位：萬元", [
        dict(code="2330", label="台積電 2017", v=107.06, txt="107.1", col=TSMC_C),
        dict(code="2330", label="台積電 2018", v=109.62, txt="109.6", col=TSMC_C),
        dict(code="2330", label="台積電 2019", v=102.96, txt="103.0", col=TSMC_C),
        dict(label="大立光 2016", v=90, txt="約 90", col=GREY, tcol=SUB)], 130,
        [("台積電三年都在 103～110 萬", True), ("2019 年減約 6%，總額 463.3 億", False),
         ("平均＝總額÷員工數的推算，不是每人實領", False), ("2018 年度這個薪資口徑查無，分紅有公布", False)],
        "會計年度（隔年 2 月董事會公告）")))

    pg = inner(5, T, "trade")
    title(pg, "那一年，電子最賺", "2019 年前三季・台灣經濟新報，上市櫃類股獲利")
    hbars(pg, (40, 318, 1040, 820), [
        dict(label="電子", v=6290, txt="6,290 億", col=E["col"]),
        dict(label="金融保險", v=3466, txt="3,466 億", col=GREY, tcol=SUB),
        dict(label="半導體", v=2996, txt="2,996 億", col=GREY, tcol=SUB)], 6600, head="獲利前三名的類股", label_w=240)
    read_box(pg, 844, "怎麼讀", [("電子類股獲利是金融保險的 1.8 倍", True), ("這份排名把半導體另列一類", False),
                                ("這是前三季，不能跟全年數字並排", False), ("賺得多不等於薪水高，下一頁看口徑", False)])
    out.append(("5_profit", pg))

    pg = inner(6, T, "trade")
    title(pg, "先看懂這個數字", "證交所非主管全時員工薪資・2019 年度起公布")
    card = (40, 318, 1040, 640)
    pg.card(card, "中位卡")
    pg.text((80, 350), "中位數＝全部人排隊，站中間那位", F(34, 900), INK, "中位標", "中位卡")
    hs = [50, 62, 74, 86, 98, 108, 118, 130, 140]
    for i, h in enumerate(hs):
        x = 110 + i * 96
        mid = i == 4
        col = ORANGE if mid else E["col"] if i > 4 else (196, 181, 253)
        pg.d.ellipse((x - 18, 590 - h - 40, x + 18, 590 - h - 4), fill=col)
        pg.d.rounded_rectangle((x - 22, 590 - h, x + 22, 590), 10, fill=col)
        pg.reg(f"人{i}", "中位卡", (x - 22, 590 - h - 40, x + 22, 590))
    pg.text((498, 620), "中位數", F(28, 900), ORANGE_D, "中位字", "中位卡", anchor="mm")
    for k, (hd, items, col, lt) in enumerate([("算進去", ["全時員工", "非主管職"], E["dk"], E["lt"]),
                                              ("不算進去", ["經理人", "部分工時"], MUTE, PH_BG)]):
        b = (40 + k * 512, 664, 528 + k * 512, 960)
        pg.card(b, f"口徑卡{k}", fill=lt)
        pg.text((b[0] + 40, 696), hd, F(36, 900), col, f"口徑標{k}", f"口徑卡{k}")
        for j, s in enumerate(items):
            pg.text((b[0] + 40, 780 + j * 76), "・" + s, F(36, 700), INK, f"口徑{k}{j}", f"口徑卡{k}")
    read_box(pg, 984, "平均數呢", [("平均會被少數高薪拉高", True), ("所以中位數和平均數，一律分開看", False),
                                 ("看薪水先問：中位還是平均、含不含主管", False)])
    out.append(("6_howto", pg))

    ep1_chain(out)

    pg = inner(7, T, "trade")
    title(pg, "台積電的起點：5.1 萬人", "2019 年底・台積電全球員工數")
    items = [("2019", 51297, E["col"], "51,297", "")] + [(str(y), None, GREY, "", "？") for y in range(2020, 2026)]
    columns(pg, (40, 318, 1040, 900), items, 100000, head="後面六年怎麼變，下兩集揭曉", vfont=34, mfont=56)
    read_box(pg, 924, "下一集", [("疫情那幾年，誰的薪水衝最快？", True), ("2021 年前三名揭曉", False),
                                ("留言「人才變化」，私訊完整對照表", True)])
    out.append(("7_next", pg))
    return out


# ---------------- 第 2 篇：疫情 ----------------

def ep2():
    T = 11
    CUR.update(i=1, T=T)
    E = ERAS["covid"]
    out = [("1_cover", cover(2, "covid", "疫情那幾年，", [("誰的薪水", INK), ("衝最快？", ORANGE_D)], draw_covid))]

    pg = inner(2, T, "covid")
    title(pg, "2021 年，前三名", "2021 年度・證交所非主管全時員工薪資中位數")
    hbars(pg, (40, 318, 1040, 900), [
        dict(code="3006", label="晶豪科", v=433.3, txt="433.3 萬", col=E["col"]),
        dict(code="3034", label="聯詠", v=401.8, txt="401.8 萬", col=E["col"]),
        dict(code="2454", label="聯發科", v=399.2, txt="399.2 萬", col=MTK_C, tcol=ORANGE_D),
        dict(code="2330", label="台積電", v=185.1, txt="185.1 萬", col=TSMC_C)],
        460, head="上市公司，單位：萬元／年")
    read_box(pg, 924, "怎麼讀", [("前三名都是 IC 設計", True), ("台積電 185.1 萬，不到晶豪科的一半", True),
                                ("2019 年的榜首聯詠，2021 掉到第 2", False)])
    out.append(("2_rank2021", pg))

    pg = inner(3, T, "covid")
    title(pg, "晶豪科：2021 上市第一", "2021～2025 年度・晶豪科非主管薪資中位數")
    logo(pg, "3006", 968, 170, 72, "page")
    items = [("2021", 433.3, E["col"], "433.3", ""), ("2022", None, GREY, "", "未進前 30"), ("2023", 197.0, GREY, "197.0", ""),
             ("2024", None, GREY, "", "查無"), ("2025", 193.8, GREY, "193.8", "")]
    columns(pg, (40, 318, 1040, 900), items, 460, head="單位：萬元／年", vfont=40, xfont=32)
    read_box(pg, 924, "怎麼讀", [("2021 年 433.3 萬，上市第一", True), ("之後沒有再回到 400 萬以上", False),
                                ("2025 年 193.8 萬，上市第 19", False)])
    out.append(("3_esmt", pg))

    pg = inner(4, T, "covid")
    title(pg, "2022 年，瑞鼎是第 3", "2022 年度・上市非主管全時員工薪資中位數")
    hbars(pg, (40, 318, 1040, 800), [
        dict(code="2603", label="1 長榮", v=421.3, txt="421.3 萬", col=GREY, tcol=SUB),
        dict(code="2454", label="2 聯發科", v=374.7, txt="374.7 萬", col=MTK_C, tcol=ORANGE_D),
        dict(code="3592", label="3 瑞鼎", v=371.9, txt="371.9 萬", col=E["col"])],
        450, head="上市前三名，單位：萬元／年", label_w=330)
    read_box(pg, 824, "常聽到的說法", [("「2022 年瑞鼎中位數最高」", True), ("同口徑是上市第 3，第 1 是航運的長榮", True),
                                     ("只看 IC 設計，瑞鼎第 2，輸聯發科 2.8 萬", False), ("上櫃公司那年的排名，本次查無", False)])
    out.append(("4_rank2022", pg))

    pg = inner(5, T, "covid")
    title(pg, "瑞鼎，一年一個樣", "2021～2024 年度・瑞鼎非主管薪資中位數")
    logo(pg, "3592", 968, 170, 72, "page")
    items = [("2021", None, GREY, "", "未進前 30"), ("2022", 371.9, ORANGE, "371.9", ""),
             ("2023", 213.9, E["col"], "213.9", ""), ("2024", 261.2, E["col"], "261.2", "")]
    columns(pg, (40, 318, 1040, 900), items, 400, head="單位：萬元／年", vfont=44, xfont=32)
    read_box(pg, 924, "怎麼讀", [("2022 衝上來，2023 少了 158 萬", True), ("只看一年榜單，容易把高點當常態", False),
                                ("2021 年它在上市前 30 名之外", False)])
    out.append(("5_raydium", pg))

    pg = inner(6, T, "covid")
    title(pg, "台積電還在追", "2019～2022 年度・非主管薪資中位數")
    card = (40, 318, 1040, 940)
    pg.card(card, "線卡")
    legend(pg, 80, 346, [("聯發科", ORANGE_D, ORANGE_L, "2454"), ("台積電", (29, 78, 160), BLUE_L, "2330")], "線卡")
    years = [2019, 2020, 2021, 2022]
    mtk = {2019: 233.9, 2021: 399.2, 2022: 374.7}
    tsmc = {2019: 159.6, 2021: 185.1, 2022: 243.5}
    line_chart(pg, (60, 420, 1020, 920), years, [(MTK_C, mtk), (TSMC_C, tsmc)], 120, 440,
               [(0, 2019, "233.9", 0, -40), (0, 2021, "399.2", 0, -40), (0, 2022, "374.7", -10, -40),
                (1, 2019, "159.6", 0, -40), (1, 2021, "185.1", 0, 40), (1, 2022, "243.5", -10, 40)],
               "線卡", missing=(2020,))
    read_box(pg, 964, "怎麼讀", [("2021 差距最大：只有聯發科的 46%", True), ("2022 拉回到 65%", False),
                                ("2020 年完整榜單查無，虛線帶過", False)])
    out.append(("6_chase", pg))

    out.append(("6b_bonus", bonus_page("covid", "公司公布的分紅，疫情兩年", "平均每人分紅・新聞以員工數推算，單位：萬元", [
        dict(code="2330", label="台積電 2020", v=139, txt="139.0", col=TSMC_C),
        dict(code="2330", label="台積電 2021", v=124.9, txt="124.9", col=TSMC_C),
        dict(code="2303", label="聯電 2020", v=16.6, txt="16.6", col=(14, 116, 144)),
        dict(code="2303", label="聯電 2021", v=31.8, txt="31.8", col=(14, 116, 144))], 160,
        [("台積電 2020 年 139 萬，比前年多 36 萬", True), ("聯電 2021 年分紅幾乎翻倍", True),
         ("2021 台積電 124.9 萬以約 5.7 萬人推算，口徑與前年不同", False), ("平均不等於個人實領", False)],
        "會計年度（隔年 2 月董事會公告）")))

    ep2_chain(out)

    pg = inner(7, T, "covid")
    title(pg, "公司更賺，人也更多", "2019～2021・證交所、台積電永續報告書")
    k = (40, 318, 400, 860)
    pg.card(k, "KPI卡", fill=E["lt"])
    pg.text((70, 352), "2021 上市公司", F(30, 700), E["dk"], "K標1", "KPI卡")
    pg.text((70, 396), "稅前淨利", F(30, 700), E["dk"], "K標2", "KPI卡")
    pg.text((70, 470), "5.02 兆", F(64, 900), INK, "K值", "KPI卡")
    pg.text((70, 590), "年增", F(30, 700), E["dk"], "K標3", "KPI卡")
    pg.text((70, 636), "74.03%", F(64, 900), ORANGE_D, "K值2", "KPI卡")
    items = [("2019", 51297, GREY, "51,297", ""), ("2020", 56831, E["col"], "56,831", ""), ("2021", 65152, E["col"], "65,152", "")]
    columns(pg, (424, 318, 1040, 860), items, 70000, head="台積電全球員工", vfont=32, xfont=30)
    logo(pg, "2330", 952, 346, 56, "柱卡")
    read_box(pg, 884, "對你代表什麼", [("2021 年前三名都是 IC 設計", True), ("台積電兩年多了 1.4 萬人", False),
                                     ("下一集：AI 來了，誰追上來？", True), ("留言「人才變化」，私訊完整對照表", False)], y1=1310)
    out.append(("7_scale", pg))
    return out


# ---------------- 第 3 篇：AI 爆發 ----------------

def ep3():
    T = 12
    CUR.update(i=1, T=T)
    E = ERAS["ai"]
    out = [("1_cover", cover(3, "ai", "AI 來了，誰追上", [("IC 設計的", INK), ("薪水？", ORANGE_D)], draw_ai))]

    pg = inner(2, T, "ai")
    title(pg, "台積電 6 年約翻倍", "2019～2025 年度・證交所非主管薪資中位數")
    card = (40, 318, 1040, 960)
    pg.card(card, "線卡")
    legend(pg, 80, 346, [("台積電", E["dk"], E["lt"], "2330")], "線卡")
    pg.d.rounded_rectangle((736, 346, 1000, 398), 26, fill=E["lt"])
    pg.reg("AI區例", "線卡", (736, 346, 1000, 398))
    pg.text((868, 372), "淺藍＝AI 爆發", F(28, 700), E["dk"], "AI區例字", "AI區例", anchor="mm")
    years = list(range(2019, 2026))
    tsmc = {2019: 159.6, 2021: 185.1, 2022: 243.5, 2023: 224.8, 2024: 264.5, 2025: 316.2}
    line_chart(pg, (60, 420, 1020, 940), years, [(E["col"], tsmc)], 120, 340,
               [(0, 2019, "159.6", 0, -40), (0, 2021, "185.1", 0, 40), (0, 2022, "243.5", 0, -40),
                (0, 2023, "224.8", 0, 40), (0, 2024, "264.5", 0, -40), (0, 2025, "316.2", -20, -40)],
               "線卡", shade=[(2023, 2025, (238, 244, 254))], missing=(2020,))
    read_box(pg, 984, "怎麼讀", [("2025 年 316.2 萬，比 2019 多 98%", True), ("2023 曾小降到 224.8 萬", False),
                                ("2020 年完整榜單查無，虛線帶過", False)])
    out.append(("2_tsmc", pg))

    pg = inner(3, T, "ai")
    title(pg, "比例從 46% 升到 89%", "台積電÷聯發科・非主管薪資中位數，本站計算")
    items = [("2019", 68, GREY, "68%", ""), ("2020", None, GREY, "", "查無"), ("2021", 46, GREY, "46%", ""),
             ("2022", 65, GREY, "65%", ""), ("2023", 73, E["col"], "73%", ""), ("2024", 77, E["col"], "77%", ""),
             ("2025", 89, E["col"], "89%", "")]
    columns(pg, (40, 318, 1040, 920), items, 100, head="100%＝跟聯發科一樣多", vfont=34)
    read_box(pg, 944, "怎麼讀", [("AI 這三年，比例一路往上", True), ("台積電約 7.5 萬人、聯發科約 1.2 萬人", False),
                                ("人數差六倍，中位數代表的人群不同", False)])
    out.append(("3_ratio", pg))

    pg = inner(4, T, "ai")
    title(pg, "IC 設計回落，台積電上來", "2021→2025 年度・非主管薪資中位數")
    card = (40, 318, 1040, 1000)
    pg.card(card, "對照卡")
    legend(pg, 80, 342, [("2021", SUB, PH_BG, None, GREY), ("2025", E["dk"], E["lt"], None, (96, 140, 220))], "對照卡")
    rows = [("3034", "聯詠", 401.8, 265.2, "-34%"), ("2454", "聯發科", 399.2, 355.2, "-11%"),
            ("2379", "瑞昱", 327.0, 319.3, "-2%"), ("2330", "台積電", 185.1, 316.2, "+71%")]
    for i, (code, nm, a, b, ch) in enumerate(rows):
        y = 420 + i * 144
        logo(pg, code, 80, y + 30, 60, "對照卡")
        pg.text((156, y + 60), nm, F(34, 900), INK, f"對名{i}", "對照卡", anchor="lm")
        bx0, bx1 = 320, 760
        for j, (v, col) in enumerate([(a, GREY), (b, (96, 140, 220))]):
            yy = y + 14 + j * 58
            L = (bx1 - bx0) * v / 420
            pg.d.rounded_rectangle((bx0, yy, bx0 + L, yy + 42), 10, fill=col)
            pg.reg(f"對條{i}{j}", "對照卡", (bx0, yy, bx0 + L, yy + 42))
            pg.text((bx0 + L + 12, yy + 21), f"{v:.1f}", F(30, 900), SUB if j == 0 else E["dk"], f"對值{i}{j}", "對照卡", anchor="lm")
        pg.text((1000, y + 60), ch, F(44, 900), ORANGE_D if ch.startswith("+") else MUTE, f"對變{i}", "對照卡", anchor="rm")
    read_box(pg, 1024, "怎麼讀", [("2021 是 IC 設計的高點，之後回落", True), ("台積電四年多了 71%，追進同一區間", False)])
    out.append(("4_shift", pg))

    pg = inner(5, T, "ai")
    title(pg, "2025 年，誰給多少", "2025 年度・非主管薪資中位數，本站挑 8 家")
    hbars(pg, (40, 318, 1040, 1096), [
        dict(code="2454", label="聯發科", v=355.2, txt="355.2", col=MTK_C, tcol=ORANGE_D),
        dict(code="5269", label="祥碩", v=337.4, txt="337.4", col=GREY, tcol=INK, mark=True),
        dict(code="2379", label="瑞昱", v=319.3, txt="319.3", col=GREY, tcol=SUB),
        dict(code="2330", label="台積電", v=316.2, txt="316.2", col=TSMC_C, tcol=INK, mark=True),
        dict(code="3034", label="聯詠", v=265.2, txt="265.2", col=GREY, tcol=SUB),
        dict(code="8299", label="群聯", v=246.9, txt="246.9", col=GREY, tcol=INK, mark=True),
        dict(code="6669", label="緯穎", v=227.0, txt="227.0", col=GREY, tcol=SUB),
        dict(code="2317", label="鴻海", v=202.8, txt="202.8", col=GREY, tcol=INK, mark=True)],
        380, head="單位：萬元／年；群聯為上櫃", vfont=40)
    read_box(pg, 1120, "怎麼讀", [("粗黑框＝本集點名、中位數上升的公司", True)])
    out.append(("5_rank2025", pg))

    pg = inner(6, T, "ai")
    title(pg, "AI 這三年，祥碩中位數 +79%", "2022～2025 年度・非主管薪資中位數")
    items = [("2022", 188.2, GREY, "188.2", ""), ("2023", 205.4, E["col"], "205.4", ""),
             ("2024", 248.6, E["col"], "248.6", ""), ("2025", 337.4, E["col"], "337.4", "")]
    columns(pg, (40, 318, 640, 900), items, 360, head="祥碩", name="祥碩卡", vfont=32, xfont=28)
    logo(pg, "5269", 556, 342, 56, "祥碩卡")
    items = [("2024", 213.7, GREY, "213.7", ""), ("2025", 246.9, E["col"], "246.9", "")]
    columns(pg, (664, 318, 1040, 900), items, 360, head="群聯", name="群聯卡", vfont=32, xfont=28)
    logo(pg, "8299", 956, 342, 56, "群聯卡")
    read_box(pg, 924, "怎麼讀", [("祥碩 3 年漲 79%，2025 上市第 2", True), ("群聯一年 +15.5%，上櫃第 7", False),
                                ("記憶體不是全都漲：華邦電 2022～2024", False), ("都沒進上市前 30", False)])
    out.append(("6_darkhorse", pg))

    pg = inner(7, T, "ai")
    title(pg, "人也變多了", "年底全球員工數・台積電、緯穎永續報告書")
    items = [("2019", 51297, GREY, "5.1萬", ""), ("2020", 56831, GREY, "5.7萬", ""), ("2021", 65152, GREY, "6.5萬", ""),
             ("2022", None, GREY, "", "查無"), ("2023", 77045, E["col"], "7.7萬", ""), ("2024", 84512, E["col"], "8.5萬", ""),
             ("2025", 91487, E["col"], "9.1萬", "")]
    columns(pg, (40, 318, 1040, 740), items, 100000, head="台積電", name="台積卡", vfont=30, xfont=28)
    logo(pg, "2330", 916, 334, 92, "台積卡")
    items = [("2021", 4725, GREY, "4,725", ""), ("2022", None, GREY, "", "查無"), ("2023", 7257, E["col"], "7,257", ""),
             ("2024", 10635, E["col"], "10,635", "")]
    columns(pg, (40, 760, 1040, 1110), items, 12000, head="緯穎", name="緯穎卡", vfont=30, xfont=28, base_pad=56)
    logo(pg, "6669", 916, 776, 92, "緯穎卡")
    read_box(pg, 1130, "怎麼讀", [("台積電 6 年 +78%，緯穎 3 年 +125%", True)], y1=1310)
    out.append(("7_headcount", pg))

    out.append(("7b_bonus", bonus_page("ai", "公司公布的分紅，AI 三年", "平均每人分紅・新聞以員工數推算，單位：萬元", [
        dict(code="2330", label="台積電 2022", v=186.77, txt="186.8", col=TSMC_C),
        dict(code="2330", label="台積電 2023", v=149.52, txt="149.5", col=TSMC_C),
        dict(code="2330", label="台積電 2024", v=200.84, txt="200.8", col=TSMC_C),
        dict(code="2303", label="聯電 2023", v=41.8, txt="41.8", col=(29, 78, 160)),
        dict(code="3008", label="大立光 2022", v=56, txt="約 56", col=GREY, tcol=SUB),
        dict(code="3008", label="大立光 2024", v=58.3, txt="58.3", col=GREY, tcol=SUB)], 230,
        [("台積電 2023 年降 20%、2024 年回升到 200.8 萬", True), ("聯電、大立光是公司公告總額÷員工數推算", False),
         ("2025 年度：總額 2,061 億（104 職場力，平均約 264 萬）", False), ("平均不等於個人實領", False)],
        "會計年度（隔年 2 月董事會公告）")))

    ep3_chain(out)

    pg = inner(8, T, "ai")
    title(pg, "缺人在哪？看徵才", "104《2026 年科技業人才報告書》，每月徵才數")
    card = (40, 318, 1040, 860)
    pg.card(card, "徵才卡")
    legend(pg, 80, 346, [("2024 下半年", SUB, PH_BG, None, GREY), ("2026", E["dk"], E["lt"], None, E["col"])], "徵才卡")
    for i, (nm, a, b, at, bt, ch) in enumerate([("半導體", 2.7, 4.1, "約 2.7 萬", "約 4.1 萬", "+52%"),
                                                 ("軟體網路", 8.0, 6.3, "約 8 萬", "約 6.3 萬", "-21%")]):
        y = 440 + i * 200
        pg.text((80, y + 60), nm, F(36, 900), INK, f"徵名{i}", "徵才卡", anchor="lm")
        for j, (v, t, col) in enumerate([(a, at, GREY), (b, bt, E["col"])]):
            yy = y + 6 + j * 66
            L = 420 * v / 8.5
            pg.d.rounded_rectangle((280, yy, 280 + L, yy + 50), 10, fill=col)
            pg.reg(f"徵條{i}{j}", "徵才卡", (280, yy, 280 + L, yy + 50))
            pg.text((292 + L, yy + 25), t, F(30, 900), SUB if j == 0 else E["dk"], f"徵值{i}{j}", "徵才卡", anchor="lm")
        pg.text((1000, y + 60), ch, F(44, 900), ORANGE_D if ch.startswith("+") else MUTE, f"徵變{i}", "徵才卡", anchor="rm")
    pg.d.rounded_rectangle((80, 764, 1000, 836), 20, fill=ORANGE_L)
    pg.reg("缺口框", "徵才卡", (80, 764, 1000, 836))
    pg.text((110, 800), "報告估人才缺口", F(34, 700), INK, "缺口標", "缺口框", anchor="lm")
    pg.text((970, 800), "19.3 萬", F(44, 900), ORANGE_D, "缺口值", "缺口框", anchor="rm")
    read_box(pg, 884, "對你代表什麼", [("職缺往半導體走，軟體網路降溫", True), ("這是徵才數，不是在職人數", False),
                                     ("下一集總結：下一個人才缺口在哪？", True), ("留言「人才變化」，私訊完整對照表", False)], y1=1310)
    out.append(("8_demand", pg))
    return out


# ---------------- 第 4 篇：總結 ----------------

def ep4():
    T = 9
    CUR.update(i=1, T=T)
    out = [("1_cover", cover(4, "sum", "三波浪潮下，", [("科技人才", INK), ("怎麼變？", ORANGE_D)], draw_sum))]

    pg = inner(2, T, "sum")
    title(pg, "各時期的榜首與躍升者", "非主管薪資中位數・證交所公布，104 職場力等整理")
    card = (40, 318, 1040, 1100)
    pg.card(card, "時間軸卡")
    nodes = [("trade", "2019", "3034", "聯詠", "239.8 萬", "榜單居首"),
             ("covid", "2021", "3006", "晶豪科", "433.3 萬", "上市第 1"),
             ("covid", "2022", "3592", "瑞鼎", "371.9 萬", "上市第 3"),
             ("ai", "2025", "5269", "祥碩", "337.4 萬", "上市第 2")]
    pg.d.line((112, 380, 112, 1040), fill=GREY_L, width=6)
    for i, (era, yr, code, nm, v, rk) in enumerate(nodes):
        e = ERAS[era]
        y = 350 + i * 186
        pg.d.ellipse((92, y + 50, 132, y + 90), fill=e["col"])
        pg.reg(f"點{i}", "時間軸卡", (92, y + 50, 132, y + 90))
        b = (160, y, 1010, y + 150)
        pg.card(b, f"節{i}", "時間軸卡", fill=e["lt"], r=20)
        pg.text((190, y + 22), f"{e['name']}・{yr}", F(30, 900), e["dk"], f"節期{i}", f"節{i}")
        logo(pg, code, 190, y + 72, 56, f"節{i}")
        pg.text((262, y + 100), nm, F(38, 900), INK, f"節名{i}", f"節{i}", anchor="lm")
        pg.text((980, y + 50), v, F(44, 900), e["dk"], f"節值{i}", f"節{i}", anchor="rm")
        pg.text((980, y + 112), rk, F(30, 700), SUB, f"節名次{i}", f"節{i}", anchor="rm")
    read_box(pg, 1124, "怎麼讀", [("每個時期排最前面的公司都不一樣", True)])
    out.append(("2_darkhorses", pg))

    pg = inner(3, T, "sum")
    title(pg, "七年走勢一張看", "2019～2025 年度・非主管薪資中位數")
    card = (40, 318, 1040, 1000)
    pg.card(card, "線卡")
    legend(pg, 70, 346, [("聯發科", ORANGE_D, ORANGE_L, "2454"), ("聯詠", SUB, PH_BG, "3034"),
                         ("台積電", (29, 78, 160), BLUE_L, "2330")], "線卡")
    years = list(range(2019, 2026))
    mtk = {2019: 233.9, 2021: 399.2, 2022: 374.7, 2023: 309.4, 2024: 343.8, 2025: 355.2}
    nvt = {2019: 239.8, 2021: 401.8, 2022: 322.2, 2023: 302.8, 2024: 286.5, 2025: 265.2}
    tsmc = {2019: 159.6, 2021: 185.1, 2022: 243.5, 2023: 224.8, 2024: 264.5, 2025: 316.2}
    line_chart(pg, (60, 420, 1020, 980), years, [(MTK_C, mtk), (GREY, nvt), (TSMC_C, tsmc)], 120, 440,
               [(1, 2019, "239.8", 0, -38), (2, 2019, "159.6", 0, 40), (1, 2021, "401.8", 0, -38),
                (2, 2021, "185.1", 0, 40), (0, 2025, "355.2", -10, -36), (2, 2025, "316.2", -64, -30), (1, 2025, "265.2", -10, 38)],
               "線卡", shade=[(2019, 2019, (247, 248, 250)), (2020, 2022, (238, 241, 245)), (2023, 2025, (247, 248, 250))],
               missing=(2020,))
    read_box(pg, 1024, "怎麼讀", [("IC 設計 2021 到頂後回落，台積電一路追", True), ("淺灰底色分三段：2019／2020～2022／2023～2025", False)])
    out.append(("3_lines", pg))

    pg = inner(4, T, "sum")
    title(pg, "誰漲、誰降", "2021→2025 年度・非主管薪資中位數變化，本站計算")
    card = (40, 318, 1040, 1010)
    pg.card(card, "象限卡")
    plot = (80, 350, 1000, 980)
    pg.reg("象限區", "象限卡", plot)
    px0, py0, px1, py1 = 190, 360, 990, 900
    X = lambda v: px0 + (px1 - px0) * (v - 160) / (560 - 160)  # noqa: E731
    Y = lambda p: py1 - (py1 - py0) * (p + 45) / (80 + 45)  # noqa: E731
    pg.d.rectangle((px0, py0, X(300), Y(0)), fill=(255, 247, 237))
    pg.d.rectangle((X(300), Y(0), px1, py1), fill=(241, 245, 249))
    pg.d.line((px0, Y(0), px1, Y(0)), fill=GREY, width=3)
    pg.d.line((X(300), py0, X(300), py1), fill=GREY, width=3)
    pg.d.line((px0, py0, px0, py1), fill=GREY_L, width=3)
    for t in (60, 30, 0, -30):
        pg.text((px0 - 12, Y(t)), f"{t:+d}%" if t else "0%", F(28, 700), SUB, f"y{t}", "象限區", anchor="rm")
    pg.text((px0 - 12, py0), "上升", F(28, 900), ORANGE_D, "軸y1", "象限區", anchor="ra")
    pg.text((px0 - 12, py1), "下降", F(28, 900), MUTE, "軸y2", "象限區", anchor="rd")
    pg.text((px0 + 10, 924), "← 2021 中位數低", F(28, 700), SUB, "軸x1", "象限區")
    pg.text((px1 - 10, 924), "2021 中位數高 →", F(28, 700), SUB, "軸x2", "象限區", anchor="ra")
    pts = [("2330", "台積電 +71%", 185.1, 70.8, "r", 0), ("2317", "鴻海 +11%", 182.9, 10.9, "r", 0),
           ("2379", "瑞昱 -2%", 327.0, -2.4, "r", 0), ("2454", "聯發科 -11%", 399.2, -11.0, "r", 40),
           ("3034", "聯詠 -34%", 401.8, -34.0, "r", 10)]
    for i, (code, s_, x, y, side, dy) in enumerate(pts):
        cx, cy = X(x), Y(y)
        pg.d.ellipse((cx - 10, cy - 10, cx + 10, cy + 10), fill=ORANGE if y > 0 else GREY)
        tw = pg.d.textlength(s_, font=F(30, 900))
        uw = 48 + 10 + tw
        ux0 = cx + 20 if side == "r" else cx - 20 - uw
        uy = cy + dy
        if dy:
            pg.d.line((cx, cy, ux0 - 6, uy), fill=GREY, width=2)
        pg.d.rounded_rectangle((ux0 - 6, uy - 30, ux0 + uw + 6, uy + 30), 12, fill=WHITE)
        pg.reg(f"點單元{i}", "象限區", (ux0 - 6, uy - 30, ux0 + uw + 6, uy + 30))
        logo(pg, code, ux0, uy - 24, 48, f"點單元{i}")
        pg.text((ux0 + 58, uy), s_, F(30, 900), ORANGE_D if y > 0 else INK, f"點字{i}", f"點單元{i}", anchor="lm")
    read_box(pg, 1034, "怎麼讀", [("左上：2021 起點低、之後上升（台積電）", True), ("右下：2021 起點高、之後下降（IC 設計）", False)])
    out.append(("4_quadrant", pg))

    pg = inner(5, T, "sum")
    title(pg, "三期對照表", "證交所非主管薪資中位數、台積電永續報告書")
    card = (40, 318, 1040, 1080)
    pg.card(card, "表卡")
    cols = [(80, "時期"), (330, "該年點名公司"), (650, "台積電薪資"), (870, "台積電人數")]
    for j, (x, h) in enumerate(cols):
        pg.text((x, 356), h, F(30, 900), MUTE, f"表頭{j}", "表卡")
    pg.d.line((70, 414, 1010, 414), fill=GREY_L, width=3)
    rows = [("trade", "2019", "聯詠", "239.8", "159.6", "51,297"),
            ("covid", "2021", "晶豪科", "433.3", "185.1", "65,152"),
            ("ai", "2025", "祥碩", "337.4", "316.2", "91,487")]
    for i, (era, yr, nm, v, ts, hc) in enumerate(rows):
        e = ERAS[era]
        y = 430 + i * 200
        b = (64, y, 1016, y + 180)
        pg.card(b, f"表列{i}", "表卡", fill=e["lt"], r=20)
        pg.text((90, y + 50), e["name"], F(36, 900), e["dk"], f"表期{i}", f"表列{i}", anchor="lm")
        pg.text((90, y + 120), yr, F(32, 700), SUB, f"表年{i}", f"表列{i}", anchor="lm")
        pg.text((330, y + 50), nm, F(34, 900), INK, f"表名{i}", f"表列{i}", anchor="lm")
        pg.text((330, y + 120), v + " 萬", F(34, 900), e["dk"], f"表值{i}", f"表列{i}", anchor="lm")
        pg.text((650, y + 90), ts + " 萬", F(36, 900), INK, f"表台{i}", f"表列{i}", anchor="lm")
        pg.text((990, y + 90), hc, F(36, 900), INK, f"表人{i}", f"表列{i}", anchor="rm")
    read_box(pg, 1104, "怎麼讀", [("台積電薪資約翻倍、人數多 78%", True)])
    out.append(("5_table", pg))

    ep4_chain(out)

    pg = inner(6, T, "sum")
    title(pg, "下一個人才缺口：看產業預測", "2026 年 11 月・TrendForce 預測，不是事實・非投資建議")
    hbars(pg, (40, 318, 1040, 820), [
        dict(label="雲端資本支出", v=60, txt="+60%", col=BLUE),
        dict(label="AI 伺服器", v=36, txt="+36%", col=BLUE),
        dict(label="晶圓代工", v=30, txt="約 +30%", col=BLUE)], 70, head="2027 年預測成長率", label_w=300)
    card = (40, 844, 1040, 1010)
    pg.card(card, "機器人卡")
    pg.text((80, 880), "人型機器人", F(34, 900), INK, "機標", "機器人卡")
    pg.text((80, 940), "2027 年是商業價值驗證關鍵年", F(34, 700), SUB, "機說", "機器人卡")
    read_box(pg, 1034, "風險也要看", [("TrendForce 提醒：留意現金流", True), ("與資料中心成本是否讓訂單遞延", False)])
    out.append(("6_forecast", pg))

    pg = inner(7, T, "sum")
    title(pg, "對應哪些人才", "本站整理：方向對應職能屬推論，非調查")
    rows = [("雲端與 AI 伺服器", "組裝、系統整合、散熱、電源"), ("晶圓代工與先進封裝", "製程、設備、封裝測試"),
            ("記憶體", "DRAM 偏緊；NAND 2027 下半年恐轉鬆"), ("人型機器人", "嵌入式、控制、感測")]
    for i, (a, b) in enumerate(rows):
        y = 318 + i * 150
        pg.card((40, y, 1040, y + 130), f"向{i}")
        pg.d.rounded_rectangle((64, y + 22, 384, y + 108), 20, fill=BLUE_L)
        pg.reg(f"向源{i}", f"向{i}", (64, y + 22, 384, y + 108))
        pg.text((224, y + 65), a, F(30, 900), (29, 78, 160), f"向源字{i}", f"向源{i}", anchor="mm")
        pg.text((398, y + 65), "→", F(40, 900), ORANGE_D, f"箭{i}", f"向{i}", anchor="lm")
        pg.text((450, y + 65), b, F(30, 700), INK, f"向職{i}", f"向{i}", anchor="lm")
    read_box(pg, 930, "給你的三件事", [("1. 比薪水，先對口徑：中位、非主管", True), ("2. 看多年走勢，不看單一年", True),
                                     ("3. 預測會變，每季回頭核對", True), ("留言「人才變化」，私訊完整對照表", False)], y1=1310)
    out.append(("7_talent", pg))
    return out


if __name__ == "__main__":
    _ensure_fonts()
    allok = True
    for folder, fn in [("ep1_trade", ep1), ("ep2_covid", ep2), ("ep3_ai", ep3), ("ep4_summary", ep4)]:
        d = HERE / folder
        d.mkdir(exist_ok=True)
        rep = {}
        for old in d.glob("*.jpg"):
            old.unlink()
        for k, (name, pg) in enumerate(fn()):
            name = f"{k + 1}_{name.split('_', 1)[1]}"
            pg.save(d / f"{name}.jpg")
            res = check(pg)
            rep[name] = {"元素數": len(pg.boxes), "問題": res}
            allok &= not res
            print(folder, name, len(pg.boxes), "重疊檢查：", res or "無")
        (d / "overlap_report.json").write_text(json.dumps(rep, ensure_ascii=False, indent=1))
    print("全部：", "無重疊" if allok else "有問題")
