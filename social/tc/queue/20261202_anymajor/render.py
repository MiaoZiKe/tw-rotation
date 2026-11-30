"""科技透明圈 中午輪播 20261202_anymajor：6 張 1080×1350 產圖＋程式重疊檢查。

版型沿用 20261115_salaryrank／paymix（social/tc/carousel_kit.py）。字型 Noto Sans TC（SIL OFL）。
執行：python3 social/tc/queue/20261202_anymajor/render.py
輸出：同資料夾 1_cover.jpg～6_todo.jpg、overlap_report.json。
無 AI 生成元素：封面是 Wikimedia Commons 實景照（CC BY-SA 4.0），其餘圖形全部由程式畫。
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


def cover(pg: Page, photo: Path, box=(40, 160, 1040, 830), yfrac=0.35):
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


def p1():
    pg = Page(1, N)
    cover(pg, HERE / "src" / "cover_src.jpg")
    pg.text((40, 872), "104 人力銀行・2026 半導體業人才報告書", F(30, 700), BLUE, "標籤")
    wrap_check(pg, "半導體操作維修職缺，", F(84, 900), 1000)
    pg.text((40, 1010), "半導體操作維修職缺，", F(84, 900), INK, "大字1", anchor="ls")
    pg.runs((40, 1122), [("六成", F(96, 900), ORANGE_D), ("不限科系", F(84, 900), INK)], "大字2")
    pg.text((40, 1168), "科系不對，不一定進不去", F(40, 500), SUB, "副標")
    pg.card((40, 1250, 420, 1312), "右滑框", r=31, fill=WHITE, outline=BLUE)
    pg.text((230, 1281), "右滑看怎麼進 ›››", F(28, 700), BLUE, "右滑字", "右滑框", anchor="mm")
    pg.save(HERE / "1_cover.jpg")
    return pg


def p2():
    pg = Page(2, N)
    pg.text((40, 160), "每月 4.7 萬個職缺在找人", F(64, 900), INK, "標題")
    pg.text((40, 252), "2026 年 9 月・104 平台職缺統計，半導體業人才報告書", F(32, 500), SUB, "副標")
    # 上：徵才總數
    pg.card((40, 320, 1040, 560), "總數卡")
    pg.text((80, 356), "半導體業每月徵才", F(32, 700), MUTE, "總數標", "總數卡")
    pg.runs((80, 500), [("4.7", F(110, 900), BLUE), (" 萬人", F(44, 700), SUB)], "總數值", "總數卡")
    pg.card((640, 410, 1000, 500), "年增框", "總數卡", fill=ORANGE_L, r=20)
    pg.text((820, 455), "年增逾兩成", F(40, 900), ORANGE_D, "年增字", "年增框", anchor="mm")
    # 下：科系不拘比例
    pg.card((40, 590, 1040, 1300), "比例卡")
    pg.text((80, 626), "操作／技術／維修類：職缺寫「科系不拘」", F(34, 900), INK, "比例標", "比例卡")
    # 10 格：6 格橘
    cell, gap, x0, gy = 80, 12, 80, 710
    for k in range(10):
        x = x0 + k * (cell + gap)
        pg.d.rounded_rectangle((x, gy, x + cell, gy + cell), 14, fill=ORANGE if k < 6 else GREY_BAR)
    pg.reg("十格", "比例卡", (x0, gy, x0 + 10 * (cell + gap) - gap, gy + cell))
    pg.runs((80, 900), [("60", F(96, 900), ORANGE_D), ("%", F(48, 900), ORANGE_D), ("　每 10 個職缺有 6 個", F(34, 700), SUB)],
            "六成值", "比例卡")
    # 去年 vs 今年
    rows = [("2025 年報告", 58, GREY), ("2026 年報告", 60, ORANGE)]
    y = 960
    for i, (lab, v, col) in enumerate(rows):
        pg.text((80, y + 30), lab, F(30, 700), MUTE, f"年{i}", "比例卡", anchor="lm")
        bx = 310
        pg.d.rounded_rectangle((bx, y, bx + 560, y + 60), 12, fill=GREY_BAR)
        pg.d.rounded_rectangle((bx, y, bx + int(560 * v / 100), y + 60), 12, fill=col)
        pg.reg(f"條{i}", "比例卡", (bx, y, bx + 560, y + 60))
        pg.text((1000, y + 30), f"{v}%", F(44, 900), ORANGE_D if i else SUB, f"值{i}", "比例卡", anchor="rm")
        y += 90
    pg.text((80, 1168), "三大職類裡占比最多，", F(32, 700), INK, "註1", "比例卡")
    pg.text((80, 1220), "而且比去年報告又多了 2 個百分點", F(32, 500), SUB, "註2", "比例卡")
    pg.save(HERE / "2_numbers.jpg")
    return pg


def p3():
    pg = Page(3, N)
    pg.text((40, 160), "像學開車，不用先懂引擎", F(64, 900), INK, "標題")
    pg.text((40, 252), "為什麼這類職缺，可以不看科系", F(32, 500), SUB, "副標")
    blocks = [
        ("比喻", BLUE, BLUE_L, [
            ("考駕照靠的是練習：", INK, 700),
            ("多開幾次、熟悉這台車就能上路，", INK, 700),
            ("不必先讀機械系。", INK, 700),
        ]),
        ("共同點", ORANGE_D, ORANGE_L, [
            ("開車要的是照規矩、反應快、肯練，", INK, 700),
            ("不是會畫引擎設計圖。", INK, 700),
        ]),
        ("回到機台", BLUE, BLUE_L, [
            ("操作與維修也是：照標準流程做，", INK, 700),
            ("在現場一台一台練熟。", INK, 700),
            ("104 報告：這類工作重實作，", SUB, 500),
            ("大多數企業可以提供訓練。", SUB, 500),
        ]),
    ]
    heights = [300, 236, 396]
    y = 320
    for i, ((tag, col, bg, lines), hh) in enumerate(zip(blocks, heights)):
        box = (40, y, 1040, y + hh)
        pg.card(box, f"卡{i}")
        pg.card((80, y + 36, 260, y + 106), f"標{i}", f"卡{i}", fill=bg, r=18)
        pg.text((170, y + 71), tag, F(34, 900), col, f"標字{i}", f"標{i}", anchor="mm")
        yy = y + 40
        for k, (s, c, wt) in enumerate(lines):
            wrap_check(pg, s, F(36, wt), 720)
            pg.text((290, yy), s, F(36, wt), c, f"句{i}{k}", f"卡{i}")
            yy += 70
        y += hh + 24
    pg.save(HERE / "3_why.jpg")
    return pg


def p4():
    pg = Page(4, N)
    pg.text((40, 160), "不是工程師，也有 AI 職缺", F(64, 900), INK, "標題")
    pg.text((40, 252), "2026 年 7 月・104 AI 人才趨勢報告，全平台各產業月均職缺", F(32, 500), SUB, "副標")
    rows = [("專案／產品管理", 951, 3453, "3.6 倍"), ("業務銷售", 1801, 6263, "3.5 倍"), ("行銷", 2270, 6023, "2.7 倍")]
    vmax = 6263
    y = 320
    for i, (lab, a, b, mult) in enumerate(rows):
        box = (40, y, 1040, y + 290)
        pg.card(box, f"卡{i}")
        pg.text((80, y + 36), lab, F(40, 900), INK, f"職{i}", f"卡{i}")
        pg.card((800, y + 30, 1000, y + 96), f"倍框{i}", f"卡{i}", fill=ORANGE_L, r=18)
        pg.text((900, y + 63), mult, F(36, 900), ORANGE_D, f"倍字{i}", f"倍框{i}", anchor="mm")
        for k, (yr, v, col, vc) in enumerate([("2022", a, GREY, SUB), ("2026", b, BLUE, BLUE)]):
            yy = y + 130 + k * 76
            pg.text((80, yy + 26), yr, F(30, 700), MUTE, f"年{i}{k}", f"卡{i}", anchor="lm")
            bx, bw = 190, 560
            pg.d.rounded_rectangle((bx, yy, bx + bw, yy + 52), 12, fill=GREY_BAR)
            pg.d.rounded_rectangle((bx, yy, bx + max(24, int(bw * v / vmax)), yy + 52), 12, fill=col)
            pg.reg(f"條{i}{k}", f"卡{i}", (bx, yy, bx + bw, yy + 52))
            pg.text((1000, yy + 26), f"{v:,}", F(40, 900), vc, f"值{i}{k}", f"卡{i}", anchor="rm")
        y += 314
    pg.save(HERE / "4_nontech.jpg")
    return pg


def p5():
    pg = Page(5, N)
    pg.text((40, 160), "真的有人這樣轉進去", F(64, 900), INK, "標題")
    pg.text((40, 252), "勞動部桃竹苗分署 × 陽明交大 人才發展基地", F(32, 500), SUB, "副標")
    stats = [
        ("近千名", "4 年培育的學員", "2022 年底成立，2025/12 成果發表"),
        ("約 1/3", "來自跨領域背景", "不是相關科系出身"),
        ("逾 7 成", "就業學員進科技大廠", "指已就業的學員中的比例"),
    ]
    y = 320
    for i, (big, lab, note) in enumerate(stats):
        box = (40, y, 1040, y + 280)
        pg.card(box, f"卡{i}")
        pg.text((80, y + 140), big, F(96, 900), ORANGE_D if i == 1 else BLUE, f"大{i}", f"卡{i}", anchor="lm")
        wrap_check(pg, lab, F(40, 900), 560)
        wrap_check(pg, note, F(28, 500), 560)
        pg.text((460, y + 84), lab, F(40, 900), INK, f"標{i}", f"卡{i}")
        pg.text((460, y + 160), note, F(28, 500), SUB, f"註{i}", f"卡{i}")
        y += 310
    pg.save(HERE / "5_proof.jpg")
    return pg


def p6():
    pg = Page(6, N)
    pg.text((40, 160), "不是本科，先做這三件事", F(64, 900), INK, "標題")
    pg.text((40, 252), "讀完就能做的三件事", F(32, 500), SUB, "副標")
    items = [
        ("搜職缺勾「科系不拘」", "先看操作、技術、維修類"),
        ("等公部門職訓下一期", "看分署公告的簡章：資格、日期、補助"),
        ("非工程也看 AI 職缺", "專案、業務、行銷都在找會用 AI 的人"),
    ]
    y = 320
    for i, (h, s) in enumerate(items):
        box = (40, y, 1040, y + 230)
        pg.card(box, f"項{i}")
        pg.d.ellipse((80, y + 55, 200, y + 175), fill=BLUE)
        pg.reg(f"號{i}", f"項{i}", (80, y + 55, 200, y + 175))
        pg.text((140, y + 115), str(i + 1), F(64, 900), WHITE, f"號字{i}", f"號{i}", anchor="mm")
        wrap_check(pg, h, F(46, 900), 780)
        wrap_check(pg, s, F(30, 500), 780)
        pg.text((236, y + 58), h, F(46, 900), INK, f"題{i}", f"項{i}")
        pg.text((236, y + 140), s, F(30, 500), SUB, f"說{i}", f"項{i}")
        y += 260
    pg.card((40, 1120, 1040, 1300), "收尾卡", fill=BLUE_L)
    pg.text((80, 1154), "科系是一張入場券，", F(44, 900), INK, "收尾1", "收尾卡")
    pg.text((80, 1222), "但不是唯一一張。", F(44, 900), BLUE, "收尾2", "收尾卡")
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
