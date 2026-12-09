"""第 3 篇 GPT 問世（企劃 research/outline_v2.md 第 3 篇，逐頁規格）→ ep3_v2/。
重用 series_render 共用函式；執行：python3 social/tc/queue/20261209_talent_series/series_v2_ep3.py
"""
from __future__ import annotations

import json
import math
import sys
from pathlib import Path

from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
from series_render import *  # noqa: F401,F403
from series_render import (BAND, BLUE, BLUE_L, CUR, ERAS, F, GREY, GREY_L, INK, LOGO_DIR, MUTE, ORANGE,  # noqa: F401
                           ORANGE_D, ORANGE_L, PH_BG, SUB, WHITE, LINE, _ensure_fonts, check, columns, cover, inner,
                           legend, logo, read_box, title, wrap_check, HERE, Page)

OUT = HERE / "ep3_v2"
E = ERAS["ai"]
NVDA_PNG = LOGO_DIR / "tc" / "nvidia.com.png"
GREY_T = (100, 116, 139)
BROWN = (120, 84, 56)


# ---------------- 本篇小工具 ----------------

def lg(pg, key, x, y, s, parent):
    """放 LOGO；回傳佔用寬度。NVDA 用 data/logos/tc 的輝達字標；OpenAI、DeepSeek 無檔→名稱字標（待補官方 LOGO）。"""
    if key == "NVDA":
        w = int(s * 2.6)
        im = Image.open(NVDA_PNG).convert("RGBA")
        bb = im.getbbox()
        if bb:
            im = im.crop(bb)
        r = min(w / im.width, s / im.height)
        nw, nh = max(1, int(im.width * r)), max(1, int(im.height * r))
        im = im.resize((nw, nh), Image.LANCZOS)
        pg.im.paste(im, (int(x + (w - nw) / 2), int(y + (s - nh) / 2)), im)
        pg.reg(f"LOGO{key}", parent, (x, y, x + w, y + s))
        return w
    if key in ("OpenAI", "DeepSeek"):
        w = int(s * 2.6)
        pg.d.rounded_rectangle((x, y, x + w, y + s), 12, fill=WHITE, outline=(203, 213, 225), width=2)
        uid = f"{key}{int(x)}_{int(y)}"
        pg.reg(f"LOGO{uid}", parent, (x, y, x + w, y + s))
        pg.text((x + w / 2, y + s / 2), key, F(int(s * 0.42), 900), INK, f"LOGO字{uid}", f"LOGO{uid}", anchor="mm")
        return w
    logo(pg, key, x, y, s, parent)
    return s


def donut(pg, cx, cy, r, th, frac, col, track, name, parent, frac2=None, col2=None):
    box = (cx - r, cy - r, cx + r, cy + r)
    pg.d.ellipse(box, fill=track)
    if frac2:
        pg.d.pieslice(box, -90, -90 + 360 * frac2, fill=col2)
    pg.d.pieslice(box, -90, -90 + 360 * frac, fill=col)
    pg.d.ellipse((cx - r + th, cy - r + th, cx + r - th, cy + r - th), fill=WHITE)
    pg.reg(name, parent, box)


def pill(pg, box, fill, name, parent, text, font, col):
    pg.d.rounded_rectangle(box, (box[3] - box[1]) // 2, fill=fill)
    pg.reg(name, parent, box)
    pg.text(((box[0] + box[2]) / 2, (box[1] + box[3]) / 2), text, font, col, name + "字", name, anchor="mm")


# ---------------- 封面圖 ----------------

def draw_cover(pg):
    legend(pg, 72, 192, [("AI 伺服器機櫃", E["dk"], E["lt"], None, E["col"])], "圖卡")
    for i in range(5):
        x0 = 100 + i * 178
        b = (x0, 290, x0 + 150, 650)
        pg.d.rounded_rectangle(b, 14, fill=(30, 41, 59))
        pg.reg(f"機櫃{i}", "圖卡", b)
        for k in range(7):
            yy = 312 + k * 46
            pg.d.rounded_rectangle((x0 + 14, yy, x0 + 136, yy + 34), 6, fill=(51, 65, 85))
            led = ORANGE if (i + k) % 3 == 0 else (96, 165, 250)
            pg.d.ellipse((x0 + 24, yy + 11, x0 + 36, yy + 23), fill=led)
            pg.d.line((x0 + 52, yy + 17, x0 + 124, yy + 17), fill=(100, 116, 139), width=3)


# ---------------- 各頁 ----------------

def ep():
    T = 10
    CUR.update(i=1, T=T)
    out = [("1_cover", cover(3, "ai", "GPT 問世後，", [("誰的薪水變了？", ORANGE_D)], draw_cover))]

    # P2 時間軸
    pg = inner(2, T, "ai")
    title(pg, "ChatGPT 上線之後", "從聊天機器人到 AI 晶片缺貨，約一年半")
    card = (40, 318, 1040, 960)
    pg.card(card, "時間軸卡")
    rows = [("2022-11-30", "OpenAI 推出 ChatGPT", "", "OpenAI"),
            ("2023-03-14", "GPT-4 發布", "", "OpenAI"),
            ("2023-05-24", "輝達財測大幅高於預期", "單季營收財測約 110 億美元", "NVDA"),
            ("2023-05-29", "黃仁勳 COMPUTEX 台北演講", "", "NVDA"),
            ("2023-08", "H100／A100 缺貨，CoWoS 產能受限", "台積電預估產能擴增一倍", "2330"),
            ("2024-07", "TrendForce 上修 AI 伺服器預估", "預估 167 萬台", None)]
    for i, (d, s_, n, key) in enumerate(rows):
        y = 330 + i * 104
        cy = y + 52
        if key:
            w = int(56 * 2.6) if key in ("NVDA", "OpenAI") else 56
            lg(pg, key, 64 + (150 - w) / 2, cy - 28, 56, "時間軸卡")
        pg.text((236, y + 8), d, F(28, 900), E["dk"], f"日{i}", "時間軸卡")
        if n:
            wrap_check(pg, n, F(28, 900), 560)
            pg.text((1004, y + 8), n, F(28, 900), INK, f"數{i}", "時間軸卡", anchor="ra")
        wrap_check(pg, s_, F(34, 900), 760)
        pg.text((236, y + 46), s_, F(34, 900), INK, f"事{i}", "時間軸卡")
        if i < 5:
            pg.d.line((64, y + 102, 1016, y + 102), fill=GREY_L, width=2)
    read_box(pg, 984, "怎麼讀", [("2022 年底上線", True), ("2023 年財測大超預期", False), ("封裝產能跟著吃緊", False)])
    out.append(("2_timeline", pg))

    # P3 台灣卡在哪一段
    pg = inner(3, T, "ai")
    title(pg, "台灣卡在哪一段", "輝達 A100／H100 用台積電 CoWoS 先進封裝")
    card = (40, 318, 1040, 720)
    pg.card(card, "環卡")
    pg.text((540, 336), "輝達占 CoWoS 比重", F(32, 900), INK, "環標", "環卡", anchor="ma")
    donut(pg, 290, 540, 115, 38, 0.40, E["col"], PH_BG, "環1", "環卡", frac2=0.50, col2=(147, 187, 247))
    pg.text((290, 540), "40～50%", F(32, 900), E["dk"], "環1字", "環1", anchor="mm")
    pg.text((290, 676), "2023-08・外資估計", F(28, 700), SUB, "環1註", "環卡", anchor="mm")
    donut(pg, 790, 540, 115, 38, 0.52, E["col"], PH_BG, "環2", "環卡")
    pg.text((790, 540), "逾五成", F(32, 900), E["dk"], "環2字", "環2", anchor="mm")
    pg.text((790, 676), "2024・TrendForce", F(28, 700), SUB, "環2註", "環卡", anchor="mm")
    card2 = (40, 744, 1040, 960)
    pg.card(card2, "鏈卡")
    pill(pg, (80, 760, 360, 812), E["lt"], "本站整理章", "鏈卡", "本站整理", F(28, 900), E["dk"])
    names = [("GPU 設計", "NVDA"), ("台積電 CoWoS 封裝", "2330"), ("伺服器組裝", None)]
    xs = [(80, 330), (390, 700), (760, 1000)]
    for i, ((nm, key), (a, b)) in enumerate(zip(names, xs)):
        box = (a, 836, b, 936)
        pg.d.rounded_rectangle(box, 18, fill=E["lt"] if i == 1 else PH_BG)
        pg.reg(f"鏈{i}", "鏈卡", box)
        if key == "NVDA":
            lg(pg, key, a + 14, 846, 36, f"鏈{i}")
            pg.text(((a + b) / 2, 908), nm, F(30, 900), INK, f"鏈名{i}", f"鏈{i}", anchor="mm")
        elif key:
            lg(pg, key, a + 14, 848, 40, f"鏈{i}")
            pg.text((a + 66, 886), nm, F(26, 900), INK, f"鏈名{i}", f"鏈{i}", anchor="lm")
        else:
            pg.text(((a + b) / 2, 886), nm, F(30, 900), INK, f"鏈名{i}", f"鏈{i}", anchor="mm")
        if i < 2:
            pg.text(((b + xs[i + 1][0]) / 2, 886), "→", F(34, 900), ORANGE_D, f"鏈箭{i}", "鏈卡", anchor="mm")
    read_box(pg, 984, "怎麼讀", [("AI 晶片要先進封裝", True), ("這段產能在台灣", False), ("輝達用掉約一半", False)])
    out.append(("3_cowos", pg))

    # P4 哪些環節跟著動
    pg = inner(4, T, "ai")
    title(pg, "哪些環節跟著動", "左：同期擴張｜右：同期下滑（同期不等於因果）")
    for k, (hd, col, lt, x0) in enumerate([("同期擴張", E["dk"], E["lt"], 40), ("同期下滑", GREY_T, PH_BG, 552)]):
        pill(pg, (x0, 318, x0 + 488, 372), lt, f"欄頭{k}", "page", hd, F(34, 900), col)
    left = [("2330", "晶圓代工", "65,152 → 77,045 人", "全球員工人數・2021→2023 年底"),
            ("2330", "先進封裝", "預估產能擴一倍", "CoWoS 供不應求・2023-08"),
            ("2404", "設備材料・本站歸類", "127.7 → 202.4 萬", "非主管薪資中位數 2022→2025")]
    right = [("2454", "IC 設計（部分）", "374.7 → 355.2 萬", "非主管薪資中位數 2022→2025", "-5.2%"),
             ("3034", "IC 設計（部分）", "322.2 → 265.2 萬", "非主管薪資中位數 2022→2025", "-17.7%")]
    for i, (code, lab, big, small) in enumerate(left):
        b = (40, 388 + i * 190, 528, 388 + i * 190 + 176)
        nm = f"左{i}"
        pg.card(b, nm)
        logo(pg, code, b[0] + 24, b[1] + 20, 52, nm)
        wrap_check(pg, lab, F(30, 900), 380)
        pg.text((b[0] + 92, b[1] + 46), lab, F(30, 900), E["dk"], f"左標{i}", nm, anchor="lm")
        wrap_check(pg, big, F(38, 900), 440)
        pg.text((b[0] + 24, b[1] + 94), big, F(38, 900), INK, f"左大{i}", nm, anchor="lm")
        wrap_check(pg, small, F(26, 500), 440)
        pg.text((b[0] + 24, b[1] + 140), small, F(26, 500), SUB, f"左小{i}", nm, anchor="lm")
    for i, (code, lab, big, small, ch) in enumerate(right):
        b = (552, 388 + i * 285, 1040, 388 + i * 285 + 275)
        nm = f"右{i}"
        pg.card(b, nm)
        logo(pg, code, b[0] + 24, b[1] + 24, 56, nm)
        pg.text((b[0] + 96, b[1] + 52), lab, F(30, 900), GREY_T, f"右標{i}", nm, anchor="lm")
        pg.text((b[0] + 24, b[1] + 124), big, F(38, 900), INK, f"右大{i}", nm, anchor="lm")
        pg.text((b[0] + 24, b[1] + 176), ch, F(60, 900), GREY_T, f"右變{i}", nm, anchor="lm")
        pg.text((b[0] + 24, b[1] + 238), small, F(26, 500), SUB, f"右小{i}", nm, anchor="lm")
    read_box(pg, 984, "怎麼讀", [("左欄同期擴張", True), ("右欄同期下滑", False), ("同期不等於因果", False)])
    out.append(("4_shift", pg))

    # P5 財測 vs 預期
    pg = inner(5, T, "ai")
    title(pg, "財測一出，差多少", "2023-05-24：輝達單季營收財測 vs 分析師原本預期")
    box = (40, 318, 1040, 900)
    pg.card(box, "雙柱卡")
    pg.text((80, 350), "單位：億美元・單季營收", F(34, 900), INK, "雙柱標", "雙柱卡")
    lg(pg, "NVDA", 1040 - 40 - 146, 346, 56, "雙柱卡")
    base = 830
    pg.d.line((80, base, 1000, base), fill=GREY_L, width=3)
    for i, (xl, v, col, vt) in enumerate([("分析師預期", 72, GREY, "約 72"), ("輝達財測（展望）", 110, E["col"], "約 110")]):
        cx = 270 + i * 500
        h = 354 * v / 125
        r = (cx - 55, base - h, cx + 55, base)
        pg.d.rounded_rectangle(r, 10, fill=col)
        pg.reg(f"雙柱{i}", "雙柱卡", (r[0], r[1], r[2], r[3] - 1))
        pg.text((cx, base - h - 10), vt, F(44, 900), SUB if i == 0 else E["dk"], f"雙值{i}", "雙柱卡", anchor="mb")
        pg.text((cx, base + 14), xl, F(30, 700), SUB, f"雙名{i}", "雙柱卡", anchor="mt")
    pill(pg, (370, 640, 670, 700), ORANGE_L, "差距章", "雙柱卡", "差距約 +53%", F(36, 900), ORANGE_D)
    pg.text((520, 724), "本站計算 110÷72", F(26, 500), SUB, "差距註", "雙柱卡", anchor="mm")
    read_box(pg, 924, "怎麼讀", [("市場原本估 72 億", True), ("輝達給出 110 億", False), ("差距約五成", False)])
    out.append(("5_guidance", pg))

    # P6 AI 伺服器預估
    pg = inner(6, T, "ai")
    title(pg, "AI 伺服器出貨預估", "TrendForce 預估，出貨與占比一起上修（預估，非實績）")
    pg.card((40, 318, 1040, 740), "出貨卡")
    pg.text((80, 346), "出貨預估（萬台）", F(34, 900), INK, "出貨標", "出貨卡")
    base = 690
    pg.d.line((80, base, 1000, base), fill=GREY_L, width=3)
    for i, (xl, xs_, v, vt, yoy) in enumerate([("2023 預估", "2023-05 發布", 120, "近 120", "年增 +38.4%"),
                                                ("2024 預估", "2024-07 發布", 167, "167", "年增 +41.5%")]):
        cx = 270 + i * 500
        h = 195 * v / 167
        r = (cx - 55, base - h, cx + 55, base)
        pg.d.rounded_rectangle(r, 10, fill=E["col"] if i else (147, 187, 247))
        pg.reg(f"出貨柱{i}", "出貨卡", (r[0], r[1], r[2], r[3] - 1))
        pg.text((cx, base - h - 10), vt, F(44, 900), E["dk"], f"出貨值{i}", "出貨卡", anchor="mb")
        pg.text((cx, base - h - 66), yoy, F(28, 700), ORANGE_D, f"出貨增{i}", "出貨卡", anchor="mb")
        pg.text((cx, base + 10), xl, F(28, 900), INK, f"出貨名{i}", "出貨卡", anchor="mt")
    pg.d.line((540, 400, 540, 690), fill=GREY_L, width=3)
    pg.card((40, 764, 1040, 960), "占比卡")
    for i, (txt, frac) in enumerate([("近 9%", 0.09), ("12.2%", 0.122)]):
        cx = 140 + i * 500
        donut(pg, cx, 862, 66, 24, frac, E["col"], PH_BG, f"占環{i}", "占比卡")
        pg.text((cx + 90, 846), txt, F(44, 900), E["dk"], f"占值{i}", "占比卡", anchor="lm")
        pg.text((cx + 90, 896), "占整體伺服器", F(26, 500), SUB, f"占註{i}", "占比卡", anchor="lm")
    read_box(pg, 984, "怎麼讀", [("全是 TrendForce 預估", True), ("2024 預估 167 萬台", False), ("占比 9% 到 12.2%", False)])
    out.append(("6_forecast", pg))

    # P7 員工人數
    pg = inner(7, T, "ai")
    title(pg, "台積電全球員工前後", "2021→2025 年底全球員工：多約 4 成")
    items = [("2021", 65152, E["col"], "65,152", ""), ("2022", None, GREY, "", "查無"), ("2023", 77045, E["col"], "77,045", ""),
             ("2024", 84512, E["col"], "84,512", ""), ("2025", 91487, E["col"], "91,487", "")]
    columns(pg, (40, 318, 1040, 900), items, 100000, head="年底全球員工人數", vfont=34, mfont=44)
    lg(pg, "2330", 1040 - 40 - 60, 336, 60, "柱卡")
    pill(pg, (700, 400, 1000, 452), ORANGE_L, "增幅章", "柱卡", "約 +40%（本站計算）", F(26, 900), ORANGE_D)
    read_box(pg, 924, "怎麼讀", [("年底全球員工人數", True), ("2022 年查無留空", False), ("四年多約 4 成", False)])
    out.append(("7_headcount", pg))

    # P8 非主管薪資中位數
    pg = inner(8, T, "ai")
    title(pg, "非主管薪資漲跌", "證交所非主管薪資中位數・分組為本站歸類")
    card = (40, 318, 1040, 980)
    pg.card(card, "薪卡")
    pg.text((80, 344), "萬元／年，右側＝2022→2025 變化", F(32, 900), INK, "薪標", "薪卡")
    GC = {"IC 設計": (124, 58, 237), "晶圓代工": BLUE, "設備材料": (8, 145, 178), "零組件": BROWN, "系統廠": ORANGE_D}
    legend(pg, 80, 396, [(g, INK, PH_BG, None, c) for g, c in GC.items()], "薪卡")
    data = [("5269", "祥碩", "IC 設計", 188.2, 337.4, 79.3), ("2404", "漢唐", "設備材料", 127.7, 202.4, 58.5),
            ("2330", "台積電", "晶圓代工", 243.5, 316.2, 29.9), ("2317", "鴻海", "系統廠", 176.8, 202.8, 14.7),
            ("2385", "群光", "零組件", 167.6, 192.0, 14.6), ("2379", "瑞昱", "IC 設計", 306.9, 319.3, 4.0),
            ("2354", "鴻準", "零組件", 163.4, 166.3, 1.8), ("2454", "聯發科", "IC 設計", 374.7, 355.2, -5.2),
            ("3034", "聯詠", "IC 設計", 322.2, 265.2, -17.7)]
    sc = 450 / 97.0
    zx = 430 + 17.7 * sc
    for i, (code, nm, g, a, b, ch) in enumerate(data):
        y = 466 + i * 56
        cy = y + 28
        logo(pg, code, 64, cy - 22, 44, "薪卡")
        pg.text((120, cy), nm, F(30, 900), INK, f"薪名{i}", "薪卡", anchor="lm")
        pg.text((232, cy), f"{a:.1f}→{b:.1f}", F(26, 700), SUB, f"薪值{i}", "薪卡", anchor="lm")
        L = abs(ch) * sc
        x0, x1 = (zx, zx + L) if ch >= 0 else (zx - L, zx)
        pg.d.rounded_rectangle((x0, cy - 17, x1, cy + 17), 8, fill=GC[g])
        pg.reg(f"薪條{i}", "薪卡", (x0, cy - 17, x1, cy + 17))
        pg.text((1004, cy), f"{ch:+.1f}%".replace("+-", "-"), F(30, 900), INK if ch >= 0 else GREY_T, f"薪變{i}", "薪卡", anchor="rm")
    read_box(pg, 1004, "怎麼讀", [("同口徑比 2022→2025", True), ("IC 設計有漲有跌", False), ("代工與設備漲幅較大", False)])
    out.append(("8_salary", pg))

    # P9 公告分紅
    pg = inner(9, T, "ai")
    title(pg, "分紅：公告總額÷人數", "台積電員工業績獎金與分紅，每人平均（推算，實際依職級而異）")
    card = (40, 318, 1040, 960)
    pg.card(card, "分紅卡")
    pg.text((80, 346), "萬元／人；柱下為公告總額", F(34, 900), INK, "分紅標", "分紅卡")
    lg(pg, "2330", 1040 - 40 - 60, 336, 60, "分紅卡")
    legend(pg, 80, 408, [("各年人數口徑不同・新聞推算", E["dk"], E["lt"], None, E["col"])], "分紅卡")
    its = [("2021", 124.9, "124.9", "712 億"), ("2022", 186.77, "186.77", "1,214.04 億"), ("2023", 149.52, "149.52", "1,001.8 億"),
           ("2024", 200.84, "200.84", "1,405.9 億"), ("2025", 264, "約 264", "2,061.45 億")]
    base = 840
    pg.d.line((70, base, 1010, base), fill=GREY_L, width=3)
    slot = 940 / 5
    for i, (yr, v, vt, tot) in enumerate(its):
        cx = 70 + slot * (i + 0.5)
        h = 300 * v / 264
        r = (cx - 52, base - h, cx + 52, base)
        pg.d.rounded_rectangle(r, 10, fill=E["col"])
        pg.reg(f"分柱{i}", "分紅卡", (r[0], r[1], r[2], r[3] - 1))
        pg.text((cx, base - h - 10), vt, F(34, 900), E["dk"], f"分值{i}", "分紅卡", anchor="mb")
        pg.text((cx, base + 12), yr, F(30, 900), INK, f"分年{i}", "分紅卡", anchor="mt")
        wrap_check(pg, tot, F(26, 700), 176)
        pg.text((cx, base + 56), tot, F(26, 700), SUB, f"分總{i}", "分紅卡", anchor="mt")
    read_box(pg, 984, "怎麼讀", [("2023 年分紅先回落", True), ("2025 平均約 264 萬", False), ("各年人數口徑不同", False)])
    out.append(("9_bonus", pg))

    # P10 懸念
    pg = inner(10, T, "ai")
    title(pg, "AI 開始自己做事？", "下一篇：推理模型、機櫃液冷、文字生影片之後的人才流向")
    card = (40, 318, 1040, 700)
    pg.card(card, "預告卡")
    nodes = [("2025-01-20", "DeepSeek-R1", "DeepSeek"), ("2025-09-30", "Sora 2 與 App 上線", "OpenAI")]
    for i, (d, s_, key) in enumerate(nodes):
        b = (70 + i * 520, 360, 70 + i * 520 + 420, 660)
        nm = f"預{i}"
        pg.card(b, nm, "預告卡", fill=E["lt"], r=20)
        lg(pg, key, b[0] + 30, b[1] + 30, 56, nm)
        pg.text((b[0] + 30, b[1] + 130), d, F(32, 900), E["dk"], f"預日{i}", nm)
        wrap_check(pg, s_, F(36, 900), 360)
        pg.text((b[0] + 30, b[1] + 190), s_, F(36, 900), INK, f"預事{i}", nm)
    pg.text((540, 510), "→", F(44, 900), ORANGE_D, "預箭", "預告卡", anchor="mm")
    card = (40, 724, 1040, 960)
    pg.card(card, "意義卡")
    pg.text((80, 752), "對你代表什麼", F(36, 900), E["dk"], "意義標", "意義卡")
    for j, (s_, strong) in enumerate([("同一波 AI，各環節薪資變化不一樣", True), ("找工作看自己在哪一段，不看「AI 概念」", False)]):
        wrap_check(pg, s_, F(32, 900 if strong else 500), 920)
        pg.text((80, 820 + j * 62), s_, F(32, 900 if strong else 500), INK if strong else SUB, f"意義{j}", "意義卡")
    read_box(pg, 984, "怎麼讀", [("聊天之後換做事", True), ("機櫃、液冷接著來", False), ("下一篇看人才去哪", False)])
    out.append(("10_next", pg))
    return out


if __name__ == "__main__":
    _ensure_fonts()
    OUT.mkdir(exist_ok=True)
    for old in OUT.glob("*.jpg"):
        old.unlink()
    rep, allok = {}, True
    for k, (name, pg) in enumerate(ep()):
        name = f"{k + 1}_{name.split('_', 1)[1]}"
        pg.save(OUT / f"{name}.jpg")
        res = check(pg)
        rep[name] = {"元素數": len(pg.boxes), "問題": res}
        allok &= not res
        print(name, len(pg.boxes), "重疊檢查：", res or "無")
    (OUT / "overlap_report.json").write_text(json.dumps(rep, ensure_ascii=False, indent=1))
    print("全部：", "無重疊" if allok else "有問題")
