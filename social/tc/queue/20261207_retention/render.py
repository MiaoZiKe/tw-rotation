"""科技透明圈 中午輪播 20261207_retention：5 張 1080×1350 產圖＋程式重疊檢查。

版型沿用 social/tc/carousel_kit.py（同 anymajor、jobshift）。字型 Noto Sans TC（SIL OFL）。
執行：python3 social/tc/queue/20261207_retention/render.py
輸出：同資料夾 1_cover.jpg～5_todo.jpg、overlap_report.json。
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

N = 5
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
    cover(pg, HERE / "src" / "cover_src.jpg", yfrac=0.4)
    pg.text((40, 872), "104 人資 F.B.I. 報告・企業人資問卷", F(30, 700), BLUE, "標籤")
    pg.text((40, 1010), "電子資訊業新人，", F(84, 900), INK, "大字1", anchor="ls")
    pg.runs((40, 1122), [("半年後剩 ", F(84, 900), INK), ("66.2%", F(96, 900), ORANGE_D)], "大字2")
    pg.text((40, 1168), "2024 年；2023 年還有 72.5%", F(40, 500), SUB, "副標")
    pg.card((40, 1250, 420, 1312), "右滑框", r=31, fill=WHITE, outline=BLUE)
    pg.text((230, 1281), "右滑看為什麼 ›››", F(28, 700), BLUE, "右滑字", "右滑框", anchor="mm")
    pg.save(HERE / "1_cover.jpg")
    return pg


def p2():
    pg = Page(2, N)
    title(pg, "到職 6 個月，還在的新人", "2025 年 8 月・104 人資 F.B.I. 報告，受訪企業人資問卷")
    pg.card((40, 320, 1040, 900), "留卡")
    pg.text((80, 356), "新人到職 6 個月後仍在職的比例", F(34, 900), INK, "留標", "留卡")
    rows = [("電子資訊業 2023", 72.5, GREY, SUB), ("電子資訊業 2024", 66.2, ORANGE, ORANGE_D), ("全體產業 2024", 65.4, BLUE, BLUE)]
    y = 450
    for i, (lab, v, col, vc) in enumerate(rows):
        pg.text((80, y + 34), lab, F(30, 700), MUTE, f"年{i}", "留卡", anchor="lm")
        bx, bw = 350, 470
        pg.d.rounded_rectangle((bx, y, bx + bw, y + 68), 14, fill=GREY_BAR)
        pg.d.rounded_rectangle((bx, y, bx + int(bw * v / 100), y + 68), 14, fill=col)
        pg.reg(f"條{i}", "留卡", (bx, y, bx + bw, y + 68))
        pg.text((1000, y + 34), f"{v}%", F(48, 900), vc, f"值{i}", "留卡", anchor="rm")
        y += 130
    pg.text((80, 812), "一年掉了 6.3 個百分點", F(34, 900), ORANGE_D, "留註", "留卡")
    pg.card((40, 930, 1040, 1300), "讀卡", fill=BLUE_L)
    pg.text((80, 970), "怎麼讀", F(34, 900), BLUE, "讀標", "讀卡")
    lines = ["每 3 個電子資訊業新人，", "半年內約 1 個已經不在；", "電子資訊業含軟體與硬體，", "不等於半導體業。"]
    yy = 1030
    for k, s in enumerate(lines):
        wrap_check(pg, s, F(34, 700), 920)
        pg.text((80, yy), s, F(34, 700 if k < 2 else 500), INK if k < 2 else SUB, f"讀{k}", "讀卡")
        yy += 64
    pg.save(HERE / "2_six.jpg")
    return pg


def p3():
    pg = Page(3, N)
    title(pg, "離職的人，近 74% 不到 3 年", "主計總處 受僱員工進退統計・2025 年全年・全體產業")
    pg.card((40, 320, 1040, 780), "年卡")
    pg.text((80, 356), "退出工作的人，服務年資未滿 3 年的比例", F(34, 900), INK, "年標", "年卡")
    cell, gap, x0, gy = 80, 12, 80, 440
    for k in range(10):
        x = x0 + k * (cell + gap)
        pg.d.rounded_rectangle((x, gy, x + cell, gy + cell), 14, fill=GREY_BAR)
        fillw = min(1.0, max(0.0, 7.4 - k)) * cell
        if fillw > 0:
            pg.d.rounded_rectangle((x, gy, x + int(fillw), gy + cell), 14, fill=ORANGE)
    pg.reg("十格", "年卡", (x0, gy, x0 + 10 * (cell + gap) - gap, gy + cell))
    pg.runs((80, 690), [("近 74", F(110, 900), ORANGE_D), ("%", F(48, 900), ORANGE_D),
                        ("　每 4 個離職約 3 個是資淺", F(34, 700), SUB)], "年值", "年卡")
    pg.card((40, 810, 1040, 1080), "齡卡")
    pg.text((80, 846), "未滿 25 歲的流動率", F(34, 900), INK, "齡標", "齡卡")
    pg.runs((80, 1000), [("約 3 倍", F(96, 900), BLUE), ("　是全體受僱員工的流動率", F(34, 700), SUB)], "齡值", "齡卡")
    pg.card((40, 1110, 1040, 1300), "齡註卡", fill=BLUE_L)
    pg.text((80, 1146), "不是科技業才這樣：", F(34, 900), INK, "註1", "齡註卡")
    pg.text((80, 1210), "全產業的離職，都集中在前三年。", F(34, 700), BLUE, "註2", "齡註卡")
    pg.save(HERE / "3_tenure.jpg")
    return pg


def p4():
    pg = Page(4, N)
    title(pg, "新人為什麼走？", "2025 年 12 月・1111 新鮮人就業追蹤，1,069 份問卷可複選")
    rows = [("想趁年輕多方嘗試", 68.7), ("不滿意薪資", 62.5), ("工作沒有成就感", 56.2)]
    pg.card((40, 320, 1040, 760), "因卡")
    pg.text((80, 356), "新鮮人換工作的前三個原因", F(34, 900), INK, "因標", "因卡")
    y = 440
    for i, (lab, v) in enumerate(rows):
        pg.text((80, y + 30), lab, F(32, 700), INK, f"因{i}", "因卡", anchor="lm")
        bx, bw = 430, 400
        pg.d.rounded_rectangle((bx, y, bx + bw, y + 60), 12, fill=GREY_BAR)
        pg.d.rounded_rectangle((bx, y, bx + int(bw * v / 100), y + 60), 12, fill=BLUE if i == 0 else GREY)
        pg.reg(f"因條{i}", "因卡", (bx, y, bx + bw, y + 60))
        pg.text((1000, y + 30), f"{v}%", F(40, 900), BLUE if i == 0 else SUB, f"因值{i}", "因卡", anchor="rm")
        y += 100
    blocks = [
        ("圈內看法", ORANGE_D, ORANGE_L, ["排第一的不是錢，是「想試別的」：", "進來才看到真實的輪班、工時、", "工作內容，跟想像對不上就換。"]),
    ]
    y = 790
    for i, (tag, col, bg, lines) in enumerate(blocks):
        box = (40, y, 1040, y + 300)
        pg.card(box, f"卡{i}")
        pg.card((80, y + 36, 280, y + 106), f"標{i}", f"卡{i}", fill=bg, r=18)
        pg.text((180, y + 71), tag, F(34, 900), col, f"標字{i}", f"標{i}", anchor="mm")
        yy = y + 44
        for k, s in enumerate(lines):
            wrap_check(pg, s, F(34, 700), 700)
            pg.text((310, yy), s, F(34, 700), INK, f"句{i}{k}", f"卡{i}")
            yy += 76
    pg.card((40, 1120, 1040, 1300), "結卡", fill=BLUE_L)
    pg.text((80, 1156), "落差感，多半在進門前就能先問到。", F(36, 900), INK, "結1", "結卡")
    pg.text((80, 1226), "1111 樣本是立意抽樣，不代表全體新鮮人", F(28, 500), SUB, "結2", "結卡")
    pg.save(HERE / "4_why.jpg")
    return pg


def p5():
    pg = Page(5, N)
    title(pg, "進門前先問這三件事", "讀完就能做的三件事")
    items = [
        ("輪班、加班長什麼樣子", "幾班制、多久輪一次、旺季加班大概多少"),
        ("新人訓多久、誰帶你", "有沒有固定帶人的學長姐，訓練幾週"),
        ("想走之前，先寫下想解決什麼", "下一份工作要真的解決它，才不是換湯不換藥"),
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
    pg.text((80, 1154), "與其半年後才發現不適合，", F(44, 900), INK, "收尾1", "收尾卡")
    pg.text((80, 1222), "不如進門前就問清楚。", F(44, 900), BLUE, "收尾2", "收尾卡")
    pg.save(HERE / "5_todo.jpg")
    return pg


def main():
    _ensure_fonts()
    pages = [p1(), p2(), p3(), p4(), p5()]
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
