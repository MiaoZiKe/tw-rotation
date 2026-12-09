"""科技人才變化 第 1 篇（中美貿易）v2：依 research/outline_v2.md「第 1 篇」逐頁規格。
重用 series_render 的共用函式；輸出 ep1_v2/*.jpg 與 overlap_report.json。
執行：python3 social/tc/queue/20261209_talent_series/series_v2_ep1.py
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from series_render import *  # noqa: F401,F403,E402
from series_render import (BAND, ERAS, GREY, GREY_L, NAMES, PH_BG, CUR, cover, inner, legend, logo,  # noqa: E402
                           read_box, title)
from carousel_kit import (BLUE, BLUE_L, F, INK, LINE, MUTE, ORANGE_D, SUB, WHITE, Page, _ensure_fonts,  # noqa: E402
                          check, wrap_check)

# 企劃：第 1 篇涵蓋 2018～2021，時期籤改寫年份（只改本程式的記憶體內設定，不動 series_render.py）
ERAS["trade"] = dict(ERAS["trade"], yr="2018～2021")
NAMES["HUAWEI"] = "華為"
NAMES["SMIC"] = "中芯"
NAMES["HUAWEI2"] = NAMES["HUAWEI3"] = "華為"

E = ERAS["trade"]
PUR, PUR_L = E["col"], (196, 181, 253)
SLATE, SLATE_L = (71, 85, 105), (203, 213, 225)
T = 9
OUT = HERE / "ep1_v2"


def ctext(pg, xy, s, size, wt, col, name, parent, anchor="la", maxw=None):
    f = F(size, wt)
    if maxw:
        wrap_check(pg, s, f, maxw)
    return pg.text(xy, s, f, col, name, parent, anchor=anchor)


# ---------------- P1 封面 ----------------

def draw_port(pg):
    sky = (72, 192, 1008, 676)
    pg.d.rounded_rectangle(sky, 20, fill=E["lt"])
    pg.reg("插圖", "圖卡", sky)
    d = pg.d
    # 海面
    d.rectangle((72, 560, 1008, 676), fill=(214, 224, 240))
    for k in range(6):
        y = 584 + k * 16
        for x in range(96, 1000, 120):
            d.line((x + (k % 2) * 40, y, x + 60 + (k % 2) * 40, y), fill=(190, 204, 226), width=4)
    # 碼頭堆場（左）
    cols = [PUR, PUR_L, SLATE, SLATE_L, BLUE, (147, 197, 253)]
    for r in range(3):
        for c in range(4):
            x = 100 + c * 92
            y = 500 - r * 52
            d.rectangle((x, y, x + 86, y + 48), fill=cols[(r * 4 + c) % len(cols)])
            for k in range(1, 5):
                d.line((x + k * 17, y + 4, x + k * 17, y + 44), fill=(255, 255, 255), width=2)
    d.rectangle((92, 552, 480, 566), fill=SLATE)
    # 船與貨櫃（中右）
    d.polygon([(430, 560), (980, 560), (940, 618), (470, 618)], fill=(30, 41, 59))
    for r in range(3):
        for c in range(7):
            x = 470 + c * 66
            y = 506 - r * 50
            d.rectangle((x, y, x + 62, y + 46), fill=cols[(r * 3 + c * 2) % len(cols)])
    # 岸橋吊車
    d.rectangle((520, 250, 540, 556), fill=SLATE)
    d.rectangle((760, 250, 780, 556), fill=SLATE)
    d.rectangle((500, 232, 1000, 262), fill=PUR)
    d.polygon([(500, 232), (420, 262), (500, 262)], fill=PUR)
    d.line((540, 262, 640, 396), fill=SLATE, width=5)
    d.line((660, 262, 640, 396), fill=SLATE, width=5)
    d.rectangle((600, 396, 680, 440), fill=PUR_L)


def p1():
    pg = cover(1, "trade", "美中開打，", [("為何台灣接到更多單？", ORANGE_D)], draw_port, btn="右滑看轉了多少 ›››")
    return ("cover", pg)


# ---------------- P2 時間軸 ----------------

def p2():
    pg = inner(2, T, "trade")
    title(pg, "2018 起發生什麼事", "三年內，四波關稅加上一連串禁令")
    card = (40, 308, 1040, 1004)
    pg.card(card, "時間軸卡")
    rows = [
        ("2018-01-22", "美國對太陽能板、洗衣機課保障關稅", "太陽能板 30%", None),
        ("2018-03-23", "232 條款鋼鋁關稅、簽署 301 調查", "鋼 25%、鋁 10%", None),
        ("2018-07-06", "第 1 波 301 關稅生效", "818 項、約 340 億美元、25%", None),
        ("2018-08-23", "第 2 波 301 關稅", "279 項、約 160 億美元、25%", None),
        ("2018-09-24", "第 3 波 301 關稅", "約 5,745 項、約 2,000 億美元、10%", None),
        ("2019-05-10", "第 3 波稅率調高", "10% → 25%", None),
        ("2019-05", "華為列入美國實體清單", "日期只寫到月", "HUAWEI"),
        ("2020-05-15", "外國直接產品規則修改", "華為設計的晶片受管制", "HUAWEI2"),
        ("2020-08-17", "規則擴大，再加 38 家關係企業", "華為相關合計 153 家", "HUAWEI3"),
        ("2020-09 中", "中芯停止供貨華為旗下海思", "", "SMIC"),
    ]
    y0, pitch = 322, 67
    pg.d.line((84, y0 + 30, 84, y0 + pitch * 9 + 30), fill=GREY_L, width=6)
    for i, (dt, ev, nm, lg) in enumerate(rows):
        y = y0 + i * pitch
        col = PUR if i < 6 else SLATE
        pg.d.ellipse((74, y + 20, 94, y + 40), fill=col)
        pg.reg(f"點{i}", "時間軸卡", (74, y + 20, 94, y + 40))
        pg.runs((116, y + 34), [(dt, F(27, 900), E["dk"] if i < 6 else SLATE), ("　" + ev, F(30, 900), INK)],
                f"事{i}", "時間軸卡")
        if nm:
            ctext(pg, (116, y + 40), nm, 24, 500, SUB, f"數{i}", "時間軸卡", maxw=800)
        if lg:
            logo(pg, lg, 960, y + 4, 56, "時間軸卡")
    read_box(pg, 1016, "怎麼讀", [("2018 年分三波加稅", True), ("2019 年 5 月稅率拉高", False), ("2020 年矛頭轉向晶片", False)], y1=1310)
    return ("timeline", pg)


# ---------------- P3 為何台灣受惠 ----------------

def p3():
    pg = inner(3, T, "trade")
    title(pg, "第 3 波清單受益最大", "財政部分析：在第 3 波加稅清單下，轉單加台商回流，台灣受益最大")
    card = (40, 312, 1040, 772)
    pg.card(card, "對比卡")
    ctext(pg, (80, 340), "2019 上半年・美國進口年增率", 32, 900, INK, "對比標", "對比卡", maxw=900)
    zero, k = 566, 5.5
    pg.d.line((80, zero, 1000, zero), fill=GREY_L, width=3)
    for cx, v, col, nm in [(300, -12.4, GREY, "美國自中國進口"), (740, 20.2, PUR, "美國自台灣進口")]:
        h = abs(v) * k
        box = (cx - 90, zero - h, cx + 90, zero) if v > 0 else (cx - 90, zero + 1, cx + 90, zero + h)
        pg.d.rounded_rectangle(box, 10, fill=col)
        pg.reg(f"柱{nm}", "對比卡", (box[0], box[1], box[2], box[3] - 1 if v > 0 else box[3]))
        if v > 0:
            ctext(pg, (cx, box[1] - 10), f"+{v}%", 40, 900, E["dk"], f"值{nm}", "對比卡", "mb")
        else:
            ctext(pg, (cx, box[3] + 10), f"−{abs(v)}%", 40, 900, SUB, f"值{nm}", "對比卡", "mt")
        ctext(pg, (cx, 700), nm, 30, 900, INK, f"名{nm}", "對比卡", "mm")
    ctext(pg, (80, 736), "同份通報也點名越南、墨西哥、南韓受益", 25, 500, SUB, "附註", "對比卡", "lm", maxw=900)
    cards = [("17.73%", "中國占美國進口比重", "降 2.56 個百分點", "2019 上半年"),
             ("+0.35", "台灣占美國進口比重", "變化，單位：個百分點", "2019 上半年"),
             ("+17.2%", "台灣對美出口年增", "財政部統計", "2019 全年")]
    for i, (v, a, b, c) in enumerate(cards):
        x0 = 40 + i * 339
        bx = (x0, 788, x0 + 322, 1004)
        nm = f"數字卡{i}"
        pg.card(bx, nm, fill=E["lt"])
        ctext(pg, (x0 + 24, 804), v, 56, 900, E["dk"], f"卡值{i}", nm, maxw=270)
        ctext(pg, (x0 + 24, 884), a, 26, 900, INK, f"卡名{i}", nm, maxw=274)
        ctext(pg, (x0 + 24, 920), b, 24, 500, SUB, f"卡註{i}", nm, maxw=274)
        ctext(pg, (x0 + 24, 956), c, 24, 500, SUB, f"卡期{i}", nm, maxw=274)
    read_box(pg, 1016, "怎麼讀", [("美國少買中國貨", True), ("改向台灣多買兩成", True), ("只限第 3 波清單範圍", False)], y1=1310)
    return ("rank_gain", pg)


# ---------------- P4 影響哪些產業 ----------------

def p4():
    pg = inner(4, T, "trade")
    title(pg, "受惠與受壓的產業", "同一場關稅，有人接單變多，有人出口增、產值減")
    Lc = (40, 312, 528, 836)
    Rc = (552, 312, 1040, 836)
    pg.card(Lc, "受惠卡", fill=E["lt"])
    pg.card(Rc, "受壓卡", fill=PH_BG)
    # 左
    ctext(pg, (64, 332), "受惠", 38, 900, E["dk"], "受惠標", "受惠卡")
    ctext(pg, (160, 346), "2019 上半年・年比", 24, 500, SUB, "受惠期", "受惠卡")
    items = [("伺服器　產值", "約 4 倍", "不是出口，是產值"),
             ("網通設備　產值", "+45.8%", "經濟部統計處"),
             ("電腦電子及光學", "對美出口 +90.1%", "多 26.7 億美元・301 清單產品")]
    for i, (a, b, c) in enumerate(items):
        y = 400 + i * 142
        ctext(pg, (64, y), a, 28, 900, INK, f"左名{i}", "受惠卡", maxw=430)
        ctext(pg, (64, y + 40), b, 40, 900, E["dk"], f"左值{i}", "受惠卡", maxw=430)
        ctext(pg, (64, y + 92), c, 24, 500, SUB, f"左註{i}", "受惠卡", maxw=430)
    # 右
    ctext(pg, (576, 332), "受壓", 38, 900, SLATE, "受壓標", "受壓卡")
    ctext(pg, (672, 346), "2019 上半年・年比", 24, 500, SUB, "受壓期", "受壓卡")
    for i, (a, b, c) in enumerate([("電力設備", "對美出口 +16.2%", "產值 −10.5%"),
                                   ("機械", "對美出口 +8.9%", "產值 −13.2%")]):
        y = 400 + i * 128
        ctext(pg, (576, y), a, 28, 900, INK, f"右名{i}", "受壓卡", maxw=430)
        ctext(pg, (576, y + 40), b, 32, 900, SLATE, f"右值{i}", "受壓卡", maxw=430)
        ctext(pg, (576, y + 80), c, 32, 900, SLATE, f"右值b{i}", "受壓卡", maxw=430)
    ctext(pg, (576, 660), "在中國設產線的伺服器廠，產線搬回台灣", 24, 900, INK, "右名3", "受壓卡", maxw=452)
    for j, (code, nm, to) in enumerate([("2382", "廣達", "林口"), ("2356", "英業達", "桃園")]):
        y = 696 + j * 64
        logo(pg, code, 576, y, 54, "受壓卡")
        ctext(pg, (644, y + 27), f"{nm} → {to}", 32, 900, SLATE, f"右搬{j}", "受壓卡", "lm", maxw=380)
    # 下排
    Rg = (40, 850, 560, 1004)
    pg.card(Rg, "環形卡")
    cx, cy, r = 40 + 24 + 54, 850 + 77, 54
    pg.d.arc((cx - r, cy - r, cx + r, cy + r), start=0, end=360, fill=GREY_L, width=22)
    pg.d.arc((cx - r, cy - r, cx + r, cy + r), start=-90, end=-90 + 360 * 0.472, fill=PUR, width=22)
    pg.reg("環形", "環形卡", (cx - r, cy - r, cx + r, cy + r))
    ctext(pg, (204, 876), "47.2%", 46, 900, E["dk"], "環值", "環形卡")
    ctext(pg, (204, 936), "電子零組件＋資通與視聽", 24, 900, INK, "環註1", "環形卡", maxw=340)
    ctext(pg, (204, 968), "產品占總出口・2019 全年", 24, 500, SUB, "環註2", "環形卡", maxw=340)
    Pc = (576, 850, 1040, 1004)
    pg.card(Pc, "PCB卡")
    ctext(pg, (600, 866), "影響有限：PCB", 30, 900, INK, "PCB標", "PCB卡")
    ctext(pg, (600, 916), "中國對美出口約 6 億美元，", 25, 500, SUB, "PCB註1", "PCB卡", maxw=420)
    ctext(pg, (600, 954), "不到中國 PCB 產值 3%（2019）", 25, 500, SUB, "PCB註2", "PCB卡", maxw=420)
    read_box(pg, 1016, "怎麼讀", [("左欄：訂單轉進來", True), ("右欄：出口增、產值減", True), ("電子品占出口近半", False)], y1=1310)
    return ("industries", pg)


# ---------------- P5 出口去向 ----------------

def p5():
    pg = inner(5, T, "trade")
    title(pg, "出口去向前後對比", "對美國占比三年墊高；對中國大陸＋香港先降、2020 又升")
    card = (40, 312, 1040, 1004)
    pg.card(card, "雙柱卡")
    ctext(pg, (80, 340), "占台灣總出口比重（%）", 32, 900, INK, "雙柱標", "雙柱卡", maxw=600)
    legend(pg, 80, 392, [("美國", PUR, E["lt"], None), ("中國大陸＋香港", SLATE, (226, 232, 240), None),
                         ("淺色＝推算", SUB, BAND, None, PUR_L)], "雙柱卡")
    data = [("2018", (11.8, True), (41.2, False)), ("2019", (14.1, True), (40.1, True)), ("2020", (14.6, True), (43.9, False))]
    base, top = 930, 520
    vmax = 48
    slot = 920 / 3
    pg.d.line((80, base, 1000, base), fill=GREY_L, width=3)
    for i, (yr, us, cn) in enumerate(data):
        cx = 80 + slot * (i + 0.5)
        for j, ((v, est), full, light, tag) in enumerate([(us, PUR, PUR_L, "美"), (cn, SLATE, SLATE_L, "中")]):
            bx = cx - 122 + j * 134
            h = (base - top) * v / vmax
            box = (bx, base - h, bx + 110, base)
            pg.d.rounded_rectangle(box, 10, fill=light if est else full)
            pg.reg(f"柱{yr}{tag}", "雙柱卡", (box[0], box[1], box[2], box[3] - 1))
            ctext(pg, (bx + 55, base - h - 8), (f"約 {v}" if est else f"{v}"), 30, 900,
                  (E["dk"] if tag == "美" else SLATE), f"值{yr}{tag}", "雙柱卡", "mb")
        ctext(pg, (cx, base + 22), yr, 30, 900, INK, f"年{yr}", "雙柱卡", "mt")
    read_box(pg, 1016, "怎麼讀", [("對美占比三年墊高", True), ("對中港 2019 降到約 4 成", False), ("2020 又升到 43.9%", False)], y1=1310)
    return ("export_dest", pg)


# ---------------- P6 301 清單產品 ----------------

def p6():
    pg = inner(6, T, "trade")
    title(pg, "清單產品出口與產值", "2019 上半年：對美出口增，部分產業整體產值卻下滑")
    card = (40, 312, 1040, 724)
    pg.card(card, "正負柱卡")
    ctext(pg, (80, 336), "年增率（%）", 30, 900, INK, "正負標", "正負柱卡")
    legend(pg, 330, 326, [("對美出口", PUR, E["lt"], None), ("整體產值", SLATE, (226, 232, 240), None)], "正負柱卡")
    zero, k = 590, 1.5
    groups = [("電腦電子及光學", 90.1, None), ("電力設備", 16.2, -10.5), ("機械", 8.9, -13.2), ("網通設備", None, 45.8)]
    slot = 920 / 4
    pg.d.line((80, zero, 1000, zero), fill=GREY_L, width=3)
    for i, (nm, ex, pr) in enumerate(groups):
        cx = 80 + slot * (i + 0.5)
        for j, (v, col, tcol, tag) in enumerate([(ex, PUR, E["dk"], "出"), (pr, SLATE, SLATE, "產")]):
            bx = cx - 76 + j * 78
            if v is None:
                ctext(pg, (bx + 35, zero - 14), "—", 30, 900, GREY, f"缺{i}{tag}", "正負柱卡", "mb")
                continue
            h = abs(v) * k
            box = (bx, zero - h, bx + 70, zero) if v > 0 else (bx, zero + 1, bx + 70, zero + h)
            pg.d.rounded_rectangle(box, 8, fill=col)
            pg.reg(f"柱{i}{tag}", "正負柱卡", (box[0], box[1], box[2], box[3] - 1 if v > 0 else box[3]))
            s = f"{'+' if v > 0 else '−'}{abs(v)}"
            if v > 0:
                ctext(pg, (bx + 35, box[1] - 6), s, 26, 900, tcol, f"值{i}{tag}", "正負柱卡", "mb")
            else:
                ctext(pg, (bx + 35, box[3] + 6), s, 26, 900, tcol, f"值{i}{tag}", "正負柱卡", "mt")
        ctext(pg, (cx, 668), nm, 28, 900, INK, f"組名{i}", "正負柱卡", "mm", maxw=220)
    ctext(pg, (1000, 340), "—＝該項不畫", 22, 500, MUTE, "圖註", "正負柱卡", "rm")
    # 下：出口金額
    c2 = (40, 736, 1040, 1004)
    pg.card(c2, "金額卡")
    ctext(pg, (80, 756), "出口金額（億美元）", 30, 900, INK, "金額標", "金額卡")
    ctext(pg, (1000, 770), "2019 為公告值，2018 由年增率反推（推算）", 22, 500, SUB, "金額註", "金額卡", "rm")
    rows = [("資通與視聽　2018", 353.3, "約 353.3", True, PUR), ("資通與視聽　2019", 426.8, "426.8（+20.8%）", False, PUR),
            ("電子零組件　2018", 1107.7, "約 1,107.7", True, SLATE), ("電子零組件　2019", 1125.4, "1,125.4（+1.6%）", False, SLATE)]
    for i, (lb, v, txt, est, col) in enumerate(rows):
        cy = 836 + i * 44
        ctext(pg, (80, cy), lb, 26, 900, INK, f"金額名{i}", "金額卡", "lm", maxw=330)
        L = 300 * v / 1200
        pg.d.rounded_rectangle((420, cy - 13, 420 + L, cy + 13), 8, fill=(PUR_L if col == PUR else SLATE_L) if est else col)
        pg.reg(f"金額柱{i}", "金額卡", (420, cy - 13, 420 + L, cy + 13))
        ctext(pg, (1000, cy), txt, 26, 900, E["dk"] if col == PUR else SLATE, f"金額值{i}", "金額卡", "rm")
    read_box(pg, 1016, "怎麼讀", [("左柱：對美出口年增", True), ("右柱：整體產值年增", True), ("出口增不等於產值增", False)], y1=1310)
    return ("list_goods", pg)


# ---------------- P7 半導體 ----------------

def p7():
    pg = inner(7, T, "trade")
    title(pg, "晶圓代工市占變化", "2017→2020：台積電回到約 5 成 5，中芯沒有擴大")
    card = (40, 312, 1040, 800)
    pg.card(card, "折線卡")
    ctext(pg, (80, 338), "晶圓代工營收市占（%）", 30, 900, INK, "折線標", "折線卡")
    ctext(pg, (1000, 352), "空心＝預估　實心＝單季", 24, 500, SUB, "折線註", "折線卡", "rm")
    legend(pg, 80, 384, [("台積電", BLUE, BLUE_L, "2330"), ("中芯", SLATE, (226, 232, 240), "SMIC")], "折線卡")
    pts = [("2017", "年度預估", 55.9, 5.4, True, True), ("2018 上半年", "預估", 56.1, None, True, None),
           ("2019 Q2", "單季", 49.2, 5.1, False, False), ("2019 Q4", "單季預估", 52.7, None, True, None),
           ("2020 Q3", "單季", 53.9, 4.5, False, False), ("2020 Q4", "單季預估", 55.6, 4.3, True, True)]
    n = len(pts)
    X = [110 + (1000 - 110 - 60) * i / (n - 1) for i in range(n)]
    base, ymax, k = 700, 60, 3.4
    Y = lambda v: base - v * k  # noqa: E731
    pg.d.line((80, base, 1000, base), fill=GREY_L, width=3)
    for g in (0, 20, 40, 60):
        if g:
            pg.d.line((80, Y(g), 1000, Y(g)), fill=(236, 241, 247), width=2)
    from series_render import dashed
    for si, (col, vals) in enumerate([(BLUE, [p[2] for p in pts]), (SLATE, [p[3] for p in pts])]):
        idx = [i for i, v in enumerate(vals) if v is not None]
        for a, b in zip(idx, idx[1:]):
            if b - a > 1:
                dashed(pg, [(X[a], Y(vals[a])), (X[b], Y(vals[b]))], col, w=4, dash=12, gap=10)
            else:
                pg.d.line((X[a], Y(vals[a]), X[b], Y(vals[b])), fill=col, width=7)
        for i in idx:
            est = pts[i][4] if si == 0 else pts[i][5]
            r = 11
            pg.d.ellipse((X[i] - r, Y(vals[i]) - r, X[i] + r, Y(vals[i]) + r), fill=WHITE if est else col, outline=col, width=5)
            s = f"{vals[i]}%"
            ctext(pg, (X[i], Y(vals[i]) - 18), s, 28, 900, col if si == 0 else SLATE, f"點{si}{i}", "折線卡", "mb")
    for i, (a, b, *_r) in enumerate(pts):
        ctext(pg, (X[i], base + 16), a, 23, 900, INK, f"橫{i}", "折線卡", "mt")
        ctext(pg, (X[i], base + 46), b, 21, 500, SUB, f"橫註{i}", "折線卡", "mt")
    ctext(pg, (X[1], Y(5) - 40), "2018 上半年中芯：查無", 22, 500, MUTE, "查無註", "折線卡", "mb")
    # 下：產值
    c2 = (40, 812, 1040, 1004)
    pg.card(c2, "產值卡")
    ctext(pg, (80, 828), "台灣 IC／半導體產值（兆元新台幣）", 28, 900, INK, "產值標", "產值卡")
    ctext(pg, (1000, 842), "兩機構口徑不同，分色不連線", 22, 500, SUB, "產值註", "產值卡", "rm")
    rows = [("2018　IC 產業（TSIA）", 2.6, "約 2.6 兆", PUR), ("2019　IC 產業（TSIA）", 2.66, "2.66 兆", PUR),
            ("2020　半導體（IEK）", 3.22, "3.22 兆（+20.9%）", SLATE)]
    for i, (lb, v, txt, col) in enumerate(rows):
        cy = 896 + i * 42
        ctext(pg, (80, cy), lb, 25, 900, INK, f"產名{i}", "產值卡", "lm", maxw=340)
        L = 280 * v / 3.5
        pg.d.rounded_rectangle((430, cy - 12, 430 + L, cy + 12), 8, fill=col)
        pg.reg(f"產柱{i}", "產值卡", (430, cy - 12, 430 + L, cy + 12))
        ctext(pg, (1000, cy), txt, 25, 900, E["dk"] if col == PUR else SLATE, f"產值{i}", "產值卡", "rm")
    read_box(pg, 1016, "怎麼讀", [("2019 年中低點約 49%", True), ("2020 年回到 54～56%", True), ("中芯維持約 4～5%", False)], y1=1310)
    return ("foundry", pg)


# ---------------- P8 人才與薪資 ----------------

def p8():
    pg = inner(8, T, "trade")
    title(pg, "工作機會與分紅", "非主管薪資 2017、2018 年度查無，先看承諾就業與公告分紅")
    c1 = (40, 308, 1040, 628)
    pg.card(c1, "就業卡")
    ctext(pg, (80, 326), "回台投資承諾就業（個）", 30, 900, INK, "就業標", "就業卡")
    rows = [("歡迎台商回台投資：預估創造本國就業", "2019-10-03・146 家、核定 6,152 億元（承諾）", 53146, "53,146 個", PUR),
            ("三大方案合計：工作機會", "2021 底・1,144 家、逾 1.6 兆元（與上列口徑不同）", 128000, "逾 12.8 萬個", SLATE)]
    for i, (a, b, v, txt, col) in enumerate(rows):
        y = 380 + i * 118
        ctext(pg, (80, y), a, 28, 900, INK, f"就業名{i}", "就業卡", maxw=900)
        ctext(pg, (80, y + 38), b, 24, 500, SUB, f"就業註{i}", "就業卡", maxw=900)
        L = 620 * v / 130000
        pg.d.rounded_rectangle((80, y + 74, 80 + L, y + 104), 10, fill=col)
        pg.reg(f"就業柱{i}", "就業卡", (80, y + 74, 80 + L, y + 104))
        ctext(pg, (1000, y + 89), txt, 34, 900, E["dk"] if col == PUR else SLATE, f"就業值{i}", "就業卡", "rm")
    c2 = (40, 640, 1040, 962)
    pg.card(c2, "分紅卡")
    ctext(pg, (80, 656), "台積電員工分紅平均（萬元／人）", 30, 900, INK, "分紅標", "分紅卡")
    ctext(pg, (80, 696), "會計年度・公告總額÷員工數（推算）", 24, 500, SUB, "分紅註", "分紅卡")
    rows = [("2017", 107.06, "107.06", ""), ("2018", 109.62, "109.62", ""),
            ("2019", 102.96, "102.96", "總額 463.3 億、約 4.5 萬人"), ("2020", 139, "139", "總額 695.1 億、約 5 萬人")]
    for i, (yr, v, txt, note) in enumerate(rows):
        cy = 758 + i * 50
        logo(pg, "2330", 80, cy - 20, 40, "分紅卡")
        ctext(pg, (134, cy), yr, 30, 900, INK, f"分紅年{i}", "分紅卡", "lm")
        L = 320 * v / 150
        pg.d.rounded_rectangle((226, cy - 15, 226 + L, cy + 15), 8, fill=BLUE)
        pg.reg(f"分紅柱{i}", "分紅卡", (226, cy - 15, 226 + L, cy + 15))
        ctext(pg, (226 + 320 + 14, cy), txt, 30, 900, BLUE, f"分紅值{i}", "分紅卡", "lm")
        if note:
            ctext(pg, (1000, cy), note, 22, 500, SUB, f"分紅附{i}", "分紅卡", "rm", maxw=300)
    strip = (40, 972, 1040, 1008)
    pg.d.rounded_rectangle(strip, 14, fill=E["lt"])
    pg.reg("查無條", "page", strip)
    ctext(pg, (60, 990), "非主管薪資中位數：2017、2018 年度查無（證交所 2019 年度起才公布）", 24, 900, E["dk"],
          "查無字", "查無條", "lm", maxw=960)
    read_box(pg, 1016, "怎麼讀", [("左：回台投資承諾就業", True), ("右：分紅＝總額÷人數", True), ("2020 年分紅平均跳升", False)], y1=1310)
    return ("jobs_bonus", pg)


# ---------------- P9 懸念 ----------------

def p9():
    pg = inner(9, T, "trade")
    title(pg, "2020，全世界搶晶片", "下一篇：疫情那兩年，台灣出口為何創新高")
    card = (40, 312, 1040, 840)
    pg.card(card, "出口卡")
    ctext(pg, (80, 340), "台灣全年出口（億美元）", 32, 900, INK, "出口標", "出口卡")
    base, top, vmax = 780, 470, 3600
    pg.d.line((80, base, 1000, base), fill=GREY_L, width=3)
    for cx, yr, v, col, txt in [(300, "2019", 3293.4, SLATE_L, "3,293.4"), (740, "2020", 3452.8, PUR, "3,452.8")]:
        h = (base - top) * v / vmax
        pg.d.rounded_rectangle((cx - 110, base - h, cx + 110, base), 12, fill=col)
        pg.reg(f"柱{yr}", "出口卡", (cx - 110, base - h, cx + 110, base - 1))
        ctext(pg, (cx, base - h - 10), txt, 44, 900, SLATE if yr == "2019" else E["dk"], f"值{yr}", "出口卡", "mb")
        ctext(pg, (cx, base + 22), yr, 32, 900, INK, f"年{yr}", "出口卡", "mt")
    chip = (632, 362, 848, 410)
    pg.d.rounded_rectangle(chip, 24, fill=E["lt"])
    pg.reg("新高章", "出口卡", chip)
    ctext(pg, (740, 386), "歷年新高", 28, 900, E["dk"], "新高字", "新高章", "mm")
    hook = (40, 852, 1040, 912)
    pg.d.rounded_rectangle(hook, 20, fill=BAND)
    pg.reg("鉤子條", "page", hook)
    ctext(pg, (60, 882), "全球停擺那一年，台灣出口反而創新高", 30, 900, INK, "鉤子字", "鉤子條", "lm", maxw=960)
    read_box(pg, 930, "怎麼讀", [("轉單看清單與產地", True), ("人才跟著產值移動", True), ("下一篇看疫情兩年", False)])
    return ("next", pg)


def main():
    _ensure_fonts()
    CUR.update(i=1, T=T)
    OUT.mkdir(exist_ok=True)
    for old in OUT.glob("*.jpg"):
        old.unlink()
    rep, allok = {}, True
    for k, fn in enumerate([p1, p2, p3, p4, p5, p6, p7, p8, p9]):
        name, pg = fn()
        fname = f"{k + 1}_{name}"
        pg.save(OUT / f"{fname}.jpg")
        res = check(pg)
        rep[fname] = {"元素數": len(pg.boxes), "問題": res}
        allok &= not res
        print(fname, len(pg.boxes), "重疊檢查：", res or "無")
    (OUT / "overlap_report.json").write_text(json.dumps(rep, ensure_ascii=False, indent=1))
    print("全部：", "無重疊" if allok else "有問題")


if __name__ == "__main__":
    main()
