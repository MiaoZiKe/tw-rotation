"""科技透明圈 中午輪播 20261204_talentgap：6 張 1080×1350 產圖＋程式重疊檢查。

版型沿用 social/tc/carousel_kit.py（同 anymajor、jobshift）。字型 Noto Sans TC（SIL OFL）。
執行：python3 social/tc/queue/20261204_talentgap/render.py
輸出：同資料夾 1_cover.jpg～6_todo.jpg、overlap_report.json。
無 AI 生成元素：封面是 Wikimedia Commons 實景照（CC BY 4.0），其餘圖形全部由程式畫。
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1]))
from carousel_kit import (BLUE, BLUE_L, F, INK, MUTE, ORANGE, ORANGE_D, ORANGE_L, SUB,  # noqa: E402
                          WHITE, Page, _ensure_fonts, check, wrap_check)

N = 6
GREY = (148, 163, 184)
GREY_BAR = (237, 242, 247)


def cover(pg: Page, photo: Path, box=(40, 160, 1040, 830), yfrac=0.45):
    bw, bh = box[2] - box[0], box[3] - box[1]
    ph = Image.open(photo).convert("RGB")
    s = max(bw / ph.width, bh / ph.height)
    ph = ph.resize((round(ph.width * s), round(ph.height * s)), Image.LANCZOS)
    ox = (ph.width - bw) // 2
    oy = max(0, int((ph.height - bh) * yfrac))
    ph = ph.crop((ox, oy, ox + bw, oy + bh))
    mask = Image.new("L", (bw, bh), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, bw, bh), 28, fill=255)
    pg.im.paste(ph, box[:2], mask)
    pg.reg("封面照", "page", box)


def title(pg, t, sub):
    wrap_check(pg, t, F(64, 900), 1000)
    wrap_check(pg, sub, F(32, 500), 1000)
    pg.text((40, 160), t, F(64, 900), INK, "標題")
    pg.text((40, 252), sub, F(32, 500), SUB, "副標")


def p1():
    pg = Page(1, N)
    cover(pg, HERE / "src" / "cover_src.jpg")
    pg.text((40, 872), "SEMI 台灣會員調查・2026・受訪半導體業者", F(30, 700), BLUE, "標籤")
    pg.runs((40, 1010), [("77.7%", F(96, 900), ORANGE_D), (" 受訪業者", F(84, 900), INK)], "大字1")
    wrap_check(pg, "說國內招人有困難", F(84, 900), 1000)
    pg.text((40, 1122), "說國內招人有困難", F(84, 900), INK, "大字2", anchor="ls")
    pg.text((40, 1168), "缺的不是某一個科系", F(40, 500), SUB, "副標")
    pg.card((40, 1250, 420, 1312), "右滑框", r=31, fill=WHITE, outline=BLUE)
    pg.text((230, 1281), "右滑看缺哪種人 ›››", F(28, 700), BLUE, "右滑字", "右滑框", anchor="mm")
    pg.save(HERE / "1_cover.jpg")
    return pg


def p2():
    pg = Page(2, N)
    title(pg, "招不到人，業者自評 5.44 分", "2026 年 1～2 月・SEMI 首次台灣會員年度調查，受訪管理階層")
    pg.card((40, 320, 1040, 760), "困難卡")
    pg.text((80, 356), "國內招募有困難的受訪業者", F(34, 900), INK, "困難標", "困難卡")
    cell, gap, x0, gy = 80, 12, 80, 440
    for k in range(10):
        x = x0 + k * (cell + gap)
        pg.d.rounded_rectangle((x, gy, x + cell, gy + cell), 14, fill=GREY_BAR)
        fillw = min(1.0, max(0.0, 7.77 - k)) * cell
        if fillw > 0:
            pg.d.rounded_rectangle((x, gy, x + int(fillw), gy + cell), 14, fill=ORANGE)
    pg.reg("十格", "困難卡", (x0, gy, x0 + 10 * (cell + gap) - gap, gy + cell))
    pg.runs((80, 680), [("77.7", F(110, 900), ORANGE_D), ("%", F(48, 900), ORANGE_D),
                        ("　每 10 家約 8 家", F(34, 700), SUB)], "困難值", "困難卡")
    pg.card((40, 790, 1040, 1200), "分數卡")
    pg.text((80, 826), "人才夠不夠用？業者自己打分，滿分 10", F(34, 900), INK, "分數標", "分數卡")
    rows = [("全體受訪業者", 5.44, BLUE)]
    y = 930
    for i, (lab, v, col) in enumerate(rows):
        pg.text((80, y + 34), lab, F(32, 700), MUTE, f"分標{i}", "分數卡", anchor="lm")
        bx, bw = 330, 520
        pg.d.rounded_rectangle((bx, y, bx + bw, y + 68), 14, fill=GREY_BAR)
        pg.d.rounded_rectangle((bx, y, bx + int(bw * v / 10), y + 68), 14, fill=col)
        pg.reg(f"分條{i}", "分數卡", (bx, y, bx + bw, y + 68))
        pg.text((1000, y + 34), f"{v:.2f}", F(48, 900), col if i else BLUE, f"分值{i}", "分數卡", anchor="rm")
        y += 110
    pg.text((80, 1066), "滿分 10，只拿到一半多一點；", F(34, 700), INK, "分註1", "分數卡")
    pg.text((80, 1122), "連業者自己都覺得人不夠用", F(32, 500), SUB, "分註2", "分數卡")
    pg.save(HERE / "2_numbers.jpg")
    return pg


def p3():
    pg = Page(3, N)
    title(pg, "業者說最缺這三種人", "同一份 SEMI 會員調查")
    items = [
        ("製程／製造工程", "把每一道製程調穩，讓產線良率站得住"),
        ("研發創新", "新製程、新材料、新封裝的開發"),
        ("設備製程支援", "機台裝機、調校、出問題時現場排除"),
    ]
    y = 320
    for i, (h, s) in enumerate(items):
        box = (40, y, 1040, y + 200)
        pg.card(box, f"項{i}")
        pg.d.ellipse((80, y + 45, 190, y + 155), fill=BLUE)
        pg.reg(f"號{i}", f"項{i}", (80, y + 45, 190, y + 155))
        pg.text((135, y + 100), str(i + 1), F(60, 900), WHITE, f"號字{i}", f"號{i}", anchor="mm")
        wrap_check(pg, h, F(46, 900), 800)
        wrap_check(pg, s, F(30, 500), 800)
        pg.text((226, y + 46), h, F(46, 900), INK, f"題{i}", f"項{i}")
        pg.text((226, y + 124), s, F(30, 500), SUB, f"說{i}", f"項{i}")
        y += 224
    pg.card((40, 1000, 1040, 1300), "跨卡", fill=ORANGE_L)
    pg.runs((80, 1176), [("42.0", F(96, 900), ORANGE_D), ("%", F(44, 900), ORANGE_D)], "跨值", "跨卡")
    pg.text((400, 1034), "的受訪業者認為：", F(34, 700), INK, "跨1", "跨卡")
    pg.text((400, 1088), "跨領域人才不足，", F(40, 900), INK, "跨2", "跨卡")
    pg.text((400, 1146), "是未來 3 年最大瓶頸", F(40, 900), ORANGE_D, "跨3", "跨卡")
    pg.text((400, 1210), "比缺單一科系的人更難補", F(30, 500), SUB, "跨4", "跨卡")
    pg.save(HERE / "3_three.jpg")
    return pg


def p4():
    pg = Page(4, N)
    title(pg, "最難招的，都卡在「跨」", "2026 年 8 月・SEMI 測試與量測產業調查")
    pg.card((40, 320, 1040, 760), "難卡")
    pg.text((80, 356), "受訪業者說最難招募的三類人才", F(34, 900), INK, "難標", "難卡")
    tags = ["光學量測", "跨領域系統整合", "先進封裝測試"]
    y = 440
    for i, t in enumerate(tags):
        w = pg.d.textlength(t, font=F(44, 900)) + 80
        pg.card((80, y, 80 + w, y + 84), f"籤{i}", "難卡", fill=BLUE_L, r=20)
        pg.text((80 + w / 2, y + 42), t, F(44, 900), BLUE, f"籤字{i}", f"籤{i}", anchor="mm")
        y += 100
    blocks = [
        ("共同點", ORANGE_D, ORANGE_L, ["一個人要同時懂兩三個領域，", "例如光學加機構、電訊號加散熱。"]),
        ("為什麼難", BLUE, BLUE_L, ["學校照科系分開教，", "這種複合訓練較少。"]),
    ]
    y = 790
    for i, (tag, col, bg, lines) in enumerate(blocks):
        box = (40, y, 1040, y + 240)
        pg.card(box, f"卡{i}")
        pg.card((80, y + 36, 280, y + 106), f"標{i}", f"卡{i}", fill=bg, r=18)
        pg.text((180, y + 71), tag, F(34, 900), col, f"標字{i}", f"標{i}", anchor="mm")
        yy = y + 44
        for k, s in enumerate(lines):
            wrap_check(pg, s, F(34, 700), 700)
            pg.text((310, yy), s, F(34, 700), INK, f"句{i}{k}", f"卡{i}")
            yy += 76
        y += 264
    pg.save(HERE / "4_cross.jpg")
    return pg


def p5():
    pg = Page(5, N)
    title(pg, "業者怎麼補人", "SEMI 會員調查・受訪業者的做法")
    stats = [
        ("51.6%", "透過產學合作培育人才", "從學校就開始培養"),
        ("56.7%", "計畫增加外國專業人才比例", "大型企業 88.6% 已聘外國專業人才"),
        ("71.3%", "主要靠分紅獎勵金留人", "分紅跟公司獲利連動"),
    ]
    y = 320
    for i, (big, lab, note) in enumerate(stats):
        box = (40, y, 1040, y + 290)
        pg.card(box, f"卡{i}")
        pg.text((80, y + 145), big, F(92, 900), ORANGE_D if i == 1 else BLUE, f"大{i}", f"卡{i}", anchor="lm")
        wrap_check(pg, lab, F(38, 900), 560)
        wrap_check(pg, note, F(28, 500), 560)
        pg.text((450, y + 90), lab, F(38, 900), INK, f"標{i}", f"卡{i}")
        pg.text((450, y + 166), note, F(28, 500), SUB, f"註{i}", f"卡{i}")
        y += 320
    pg.save(HERE / "5_fix.jpg")
    return pg


def p6():
    pg = Page(6, N)
    title(pg, "想進半導體，這樣補自己", "讀完就能做的三件事")
    items = [
        ("本科之外，補一個相鄰領域", "製程＋資料分析、設備＋電控、封裝＋材料"),
        ("職缺說明找「整合」「跨部門」", "這類職缺多半是業者說難補的那類"),
        ("走產學合作的路", "過半受訪業者靠產學合作培育，留意學校實習與合開課"),
    ]
    y = 320
    for i, (h, s) in enumerate(items):
        box = (40, y, 1040, y + 230)
        pg.card(box, f"項{i}")
        pg.d.ellipse((80, y + 55, 200, y + 175), fill=BLUE)
        pg.reg(f"號{i}", f"項{i}", (80, y + 55, 200, y + 175))
        pg.text((140, y + 115), str(i + 1), F(64, 900), WHITE, f"號字{i}", f"號{i}", anchor="mm")
        wrap_check(pg, h, F(42, 900), 780)
        wrap_check(pg, s, F(28, 500), 780)
        pg.text((236, y + 60), h, F(42, 900), INK, f"題{i}", f"項{i}")
        pg.text((236, y + 140), s, F(28, 500), SUB, f"說{i}", f"項{i}")
        y += 260
    pg.card((40, 1120, 1040, 1300), "收尾卡", fill=BLUE_L)
    pg.text((80, 1154), "業者缺的不是某一系，", F(44, 900), INK, "收尾1", "收尾卡")
    pg.text((80, 1222), "是能接起兩條線的人。", F(44, 900), BLUE, "收尾2", "收尾卡")
    pg.save(HERE / "6_todo.jpg")
    return pg


def main():
    _ensure_fonts()
    pages = [p1(), p2(), p3(), p4(), p5(), p6()]
    rep, total = {}, 0
    for pg in pages:
        iss = check(pg)
        rep[str(pg.idx)] = {"elements": len(pg.boxes), "issues": iss}
        total += len(iss)
    (HERE / "overlap_report.json").write_text(json.dumps(rep, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"重疊檢查：程式 {len(pages)} 頁 {sum(r['elements'] for r in rep.values())} 個元素，{total} 筆")
    for k, r in rep.items():
        for s in r["issues"]:
            print(f"  第{k}頁 {s}")
    return 1 if total else 0


if __name__ == "__main__":
    sys.exit(main())
