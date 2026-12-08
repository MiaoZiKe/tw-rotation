"""科技透明圈「科技人才變化」版面設計稿（1080×1350）：封面 2 案＋內頁 3 型。
骨架照 20261202_anymajor／20261204_talentgap（主題文版型）：頂列 → 大圖卡(40,160,1040,830) → 藍色標籤 → 兩行大字 → 右滑鈕。
本檔所有數字都是佔位（00.0 萬），圖上沒有任何實際人數或薪資；沒有公司名。
執行：python3 social/tc/queue/20261208_talent1/design_render.py
輸出：cover_A.jpg cover_B.jpg page_year.jpg page_rank.jpg page_future.jpg，各跑 check()。
"""
from __future__ import annotations
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1]))
from carousel_kit import (BLUE, BLUE_L, F, INK, LINE, MUTE, ORANGE, ORANGE_D, ORANGE_L, SUB,  # noqa: E402
                          WHITE, Page, _ensure_fonts, check, wrap_check)

TOTAL = 4
BOX = (40, 160, 1040, 830)          # 與主題文封面大圖同位置
PH = (148, 163, 184)                # 佔位字灰
PH_BG = (240, 244, 250)
BAND = (234, 239, 247)
BLUE_D = (29, 78, 160)


# ---------------- 共用骨架 ----------------

def cover_text(pg, line1, line2, hi, btn):
    """封面下半部：藍色系列標籤＋兩行提問大字＋右滑鈕。與 anymajor 封面同位置。"""
    pg.d.rounded_rectangle((40, 860, 372, 916), 28, fill=BLUE_L)
    pg.reg("系列標籤", "page", (40, 860, 372, 916))
    pg.text((206, 889), "科技人才變化-1", F(32, 900), BLUE_D, "系列標籤字", "系列標籤", anchor="mm")
    wrap_check(pg, line1, F(96, 900), 1000)
    wrap_check(pg, line2, F(96, 900), 1000)
    pg.runs((40, 1040), [(line1, F(96, 900), INK)], "大字1")
    parts = []
    for s, col in hi:
        parts.append((s, F(96, 900), col))
    pg.runs((40, 1160), parts, "大字2")
    pg.d.rounded_rectangle((40, 1236, 440, 1304), 34, fill=WHITE, outline=BLUE, width=3)
    pg.reg("右滑框", "page", (40, 1236, 440, 1304))
    pg.text((240, 1270), btn, F(30, 700), BLUE, "右滑字", "右滑框", anchor="mm")


def title(pg, t, sub):
    wrap_check(pg, t, F(64, 900), 740)
    wrap_check(pg, sub, F(32, 500), 1000)
    pg.text((40, 160), t, F(64, 900), INK, "標題")
    pg.text((40, 252), sub, F(32, 500), SUB, "副標")
    # 「版面範例」只出現在設計稿，正式稿拿掉
    pg.d.rounded_rectangle((820, 172, 1040, 232), 30, fill=ORANGE_L)
    pg.reg("範例章", "page", (820, 172, 1040, 232))
    pg.text((930, 202), "版面範例", F(32, 900), ORANGE_D, "範例章字", "範例章", anchor="mm")


def dashed(pg, pts, col, w=6, dash=22, gap=14):
    """折線虛線（純裝飾，不登記方框；位置由登記過的容器框住）。"""
    import math
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        L = math.hypot(x1 - x0, y1 - y0)
        ux, uy = (x1 - x0) / L, (y1 - y0) / L
        t = 0
        while t < L:
            e = min(t + dash, L)
            pg.d.line((x0 + ux * t, y0 + uy * t, x0 + ux * e, y0 + uy * e), fill=col, width=w)
            t += dash + gap


def new_cover():
    pg = Page(1, 1)          # 封面不畫頁碼；頂列照 anymajor（含欄名「待遇透明圈」）
    return pg


# ---------------- 封面 A：圖表主視覺 ----------------

def cover_a():
    pg = new_cover()
    pg.d.rounded_rectangle(BOX, 28, fill=WHITE, outline=LINE, width=3)
    pg.reg("圖卡", "page", BOX)
    # 圖例（左）與示意章（右）
    pg.d.rounded_rectangle((72, 192, 300, 244), 26, fill=BLUE_L)
    pg.reg("圖例人數框", "圖卡", (72, 192, 300, 244))
    pg.d.ellipse((90, 206, 114, 230), fill=BLUE)
    pg.text((130, 218), "人數", F(32, 900), BLUE_D, "圖例人數", "圖例人數框", anchor="lm")
    pg.d.rounded_rectangle((316, 192, 544, 244), 26, fill=ORANGE_L)
    pg.reg("圖例薪資框", "圖卡", (316, 192, 544, 244))
    pg.d.ellipse((334, 206, 358, 230), fill=ORANGE)
    pg.text((374, 218), "薪資", F(32, 900), ORANGE_D, "圖例薪資", "圖例薪資框", anchor="lm")
    pg.d.rounded_rectangle((820, 192, 1008, 244), 26, fill=PH_BG)
    pg.reg("示意章", "圖卡", (820, 192, 1008, 244))
    pg.text((914, 218), "示意圖", F(32, 700), SUB, "示意章字", "示意章", anchor="mm")
    # 繪圖區（座標軸＋年代分隔）
    plot = (72, 272, 1008, 672)
    pg.reg("繪圖區", "圖卡", plot)
    pg.d.line((plot[0], plot[3], plot[2], plot[3]), fill=PH, width=4)           # X 軸（時間）
    pg.d.line((plot[0], plot[1], plot[0], plot[3]), fill=PH, width=4)           # Y 軸
    for x in (384, 696):
        dashed(pg, [(x, plot[1] + 10), (x, plot[3] - 4)], (203, 213, 225), w=3, dash=10, gap=10)
    cx = (228, 540, 852)
    # 兩條不表態方向的虛線（平緩起伏）：藍＝人數、橘＝薪資
    blue_pts = [(plot[0] + 6, 440), (cx[0], 400), (cx[1], 460), (cx[2], 410), (plot[2] - 6, 430)]
    orange_pts = [(plot[0] + 6, 590), (cx[0], 570), (cx[1], 600), (cx[2], 565), (plot[2] - 6, 580)]
    dashed(pg, blue_pts, BLUE, w=7)
    dashed(pg, orange_pts, ORANGE, w=7)
    # 每個年代各一顆問號（留懸念，呼應封面提問）
    for i, x in enumerate(cx):
        by = blue_pts[i + 1][1]
        r = 40
        pg.d.ellipse((x - r, by - r, x + r, by + r), fill=WHITE, outline=BLUE, width=6)
        pg.reg(f"問號藍{i}", "繪圖區", (x - r, by - r, x + r, by + r))
        pg.text((x, by - 2), "?", F(52, 900), BLUE, f"問號藍字{i}", f"問號藍{i}", anchor="mm")
        oy = orange_pts[i + 1][1]
        pg.d.ellipse((x - r, oy - r, x + r, oy + r), fill=WHITE, outline=ORANGE, width=6)
        pg.reg(f"問號橘{i}", "繪圖區", (x - r, oy - r, x + r, oy + r))
        pg.text((x, oy - 2), "?", F(52, 900), ORANGE_D, f"問號橘字{i}", f"問號橘{i}", anchor="mm")
    # 年代色帶（AI 爆發＝主色）
    eras = [("貿易戰", "2018 起", 60, 372), ("疫情", "2020 起", 384, 696), ("AI 爆發", "2023 起", 708, 1020)]
    for i, (nm, yr, x0, x1) in enumerate(eras):
        fill, c1, c2 = (BLUE, WHITE, (214, 230, 250)) if i == 2 else (BAND, INK, SUB)
        box = (x0, 694, x1, 808)
        pg.d.rounded_rectangle(box, 22, fill=fill)
        pg.reg(f"年代{i}", "圖卡", box)
        pg.text(((x0 + x1) / 2, 735), nm, F(44, 900), c1, f"年代名{i}", f"年代{i}", anchor="mm")
        pg.text(((x0 + x1) / 2, 781), yr, F(30, 500), c2, f"年代年{i}", f"年代{i}", anchor="mm")
    cover_text(pg, "三波浪潮下，", "", [("科技人才", INK), ("怎麼變？", ORANGE_D)], "右滑看變化 ›››")
    return pg


# ---------------- 封面 B：年代時間軸主視覺 ----------------

def cover_b():
    pg = new_cover()
    pg.d.rounded_rectangle(BOX, 28, fill=WHITE, outline=LINE, width=3)
    pg.reg("圖卡", "page", BOX)
    rows = [("貿易戰", "2018 年起", False), ("疫情", "2020 年起", False), ("AI 爆發", "2023 年起", True)]
    ys = [196, 396, 596]
    # 左側時間軸（裝飾線，先畫在底層）
    pg.d.line((140, ys[0] + 90, 140, ys[2] + 90), fill=(203, 213, 225), width=6)
    for i, ((nm, yr, hot), y) in enumerate(zip(rows, ys)):
        box = (64, y, 1016, y + 180)
        pg.d.rounded_rectangle(box, 28, fill=BLUE if hot else BAND)
        pg.reg(f"列{i}", "圖卡", box)
        c1, c2 = (WHITE, (214, 230, 250)) if hot else (INK, SUB)
        # 序號圓
        pg.d.ellipse((92, y + 50, 188, y + 130), fill=WHITE)
        pg.reg(f"節點{i}", f"列{i}", (92, y + 50, 188, y + 130))
        pg.text((140, y + 88), str(i + 1), F(52, 900), BLUE, f"節點字{i}", f"節點{i}", anchor="mm")
        pg.text((222, y + 64), nm, F(64, 900), c1, f"期名{i}", f"列{i}", anchor="lm")
        pg.text((222, y + 132), yr, F(32, 500), c2, f"期年{i}", f"列{i}", anchor="lm")
        pill = (676, y + 46, 988, y + 134)
        pg.d.rounded_rectangle(pill, 44, fill=WHITE if hot else (214, 224, 240))
        pg.reg(f"問號膠囊{i}", f"列{i}", pill)
        pg.text((832, y + 90), "人數・薪資？", F(36, 900), BLUE_D if hot else INK, f"問號膠囊字{i}", f"問號膠囊{i}", anchor="mm")
    cover_text(pg, "三波浪潮下，", "", [("科技人才", INK), ("怎麼變？", ORANGE_D)], "右滑看變化 ›››")
    return pg


# ---------------- 內頁 1：年代對照表 ----------------

def page_year():
    pg = Page(2, TOTAL)
    title(pg, "三個年代對照", "年月・來源名稱，口徑說明")
    eras = [("貿易戰", "2018～2019"), ("疫情", "2020～2022"), ("AI 爆發", "2023 起")]
    y = 318
    for i, (nm, yr) in enumerate(eras):
        hot = i == 2
        card = (40, y, 1040, y + 300)
        pg.card(card, f"年代卡{i}", fill=WHITE, outline=BLUE if hot else None)
        pg.d.ellipse((72, y + 34, 140, y + 102), fill=BLUE if hot else (160, 190, 235))
        pg.reg(f"號{i}", f"年代卡{i}", (72, y + 34, 140, y + 102))
        pg.text((106, y + 68), str(i + 1), F(40, 900), WHITE, f"號字{i}", f"號{i}", anchor="mm")
        pg.text((164, y + 68), nm, F(48, 900), INK, f"期名{i}", f"年代卡{i}", anchor="lm")
        pg.text((1008, y + 68), yr, F(32, 500), SUB, f"期年{i}", f"年代卡{i}", anchor="rm")
        for k, (lab, x0, x1) in enumerate([("人數", 72, 520), ("薪資", 560, 1008)]):
            t = (x0, y + 140, x1, y + 270)
            pg.d.rounded_rectangle(t, 22, fill=PH_BG)
            pg.reg(f"格{i}{k}", f"年代卡{i}", t)
            pg.text((x0 + 24, y + 205), lab, F(32, 700), MUTE, f"格標{i}{k}", f"格{i}{k}", anchor="lm")
            pg.text((x1 - 24, y + 205), "00.0 萬", F(54, 900), PH, f"格值{i}{k}", f"格{i}{k}", anchor="rm")
        y += 324
    return pg


# ---------------- 內頁 2：黑馬公司排行 ----------------

def page_rank():
    pg = Page(3, TOTAL)
    title(pg, "各年代的黑馬公司", "年月・來源名稱，口徑說明")
    # 年代切換籤（目前選 AI 爆發）
    x = 40
    for i, nm in enumerate(["貿易戰", "疫情", "AI 爆發"]):
        w = 312
        box = (x, 322, x + w, 394)
        hot = i == 2
        pg.d.rounded_rectangle(box, 36, fill=BLUE if hot else WHITE, outline=BLUE if hot else LINE, width=3)
        pg.reg(f"籤{i}", "page", box)
        pg.text(((box[0] + box[2]) / 2, 358), nm, F(34, 900), WHITE if hot else SUB, f"籤字{i}", f"籤{i}", anchor="mm")
        x += w + 32
    card = (40, 422, 1040, 1296)
    pg.card(card, "排行卡")
    names = "ABCDE"
    for i in range(5):
        y = 442 + i * 166
        row = (60, y, 1020, y + 166)
        if i == 0:
            pg.d.rounded_rectangle(row, 24, fill=BLUE_L)
        pg.reg(f"列{i}", "排行卡", row)
        pg.text((108, y + 83), str(i + 1), F(52, 900), BLUE, f"名次{i}", f"列{i}", anchor="mm")
        logo = (166, y + 33, 266, y + 133)
        pg.d.rounded_rectangle(logo, 20, fill=(226, 232, 240))
        pg.reg(f"LOGO位{i}", f"列{i}", logo)
        pg.text((216, y + 83), "LOGO", F(28, 700), MUTE, f"LOGO字{i}", f"LOGO位{i}", anchor="mm")
        pg.text((294, y + 59), f"公司 {names[i]}", F(46, 900), INK, f"公司{i}", f"列{i}", anchor="lm")
        pg.text((294, y + 115), "業務類別", F(30, 500), SUB, f"類別{i}", f"列{i}", anchor="lm")
        pg.text((996, y + 83), "00.0 萬", F(48, 900), PH, f"值{i}", f"列{i}", anchor="rm")
    return pg


# ---------------- 內頁 3：未來動向 ----------------

def page_future():
    pg = Page(4, TOTAL)
    title(pg, "接下來往哪走", "年月・來源名稱，口徑說明")
    y = 320
    for i, c in enumerate("ABC"):
        card = (40, y, 1040, y + 200)
        pg.card(card, f"動向卡{i}")
        pg.d.ellipse((80, y + 45, 190, y + 155), fill=BLUE)
        pg.reg(f"號{i}", f"動向卡{i}", (80, y + 45, 190, y + 155))
        pg.text((135, y + 100), str(i + 1), F(60, 900), WHITE, f"號字{i}", f"號{i}", anchor="mm")
        pg.text((226, y + 76), f"動向標題 {c}", F(46, 900), INK, f"題{i}", f"動向卡{i}", anchor="lm")
        pg.text((226, y + 140), "一句話說明，約 20 字", F(30, 500), SUB, f"說{i}", f"動向卡{i}", anchor="lm")
        y += 224
    card = (40, 1000, 1040, 1300)
    pg.card(card, "提醒卡", fill=ORANGE_L)
    pg.text((80, 1060), "給你的提醒", F(34, 700), INK, "提醒標", "提醒卡", anchor="lm")
    pg.text((80, 1134), "結論一句話，約 20 字", F(44, 900), ORANGE_D, "提醒句", "提醒卡", anchor="lm")
    pg.text((80, 1214), "補充一句話，約 24 字", F(30, 500), SUB, "提醒註", "提醒卡", anchor="lm")
    return pg


if __name__ == "__main__":
    _ensure_fonts()
    allok = True
    for name, fn in [("cover_A", cover_a), ("cover_B", cover_b), ("page_year", page_year),
                     ("page_rank", page_rank), ("page_future", page_future)]:
        pg = fn()
        pg.save(HERE / f"{name}.jpg")
        res = check(pg)
        allok &= not res
        print(f"{name} 重疊檢查：", res or "無")
    print("全部：", "無重疊" if allok else "有問題")
