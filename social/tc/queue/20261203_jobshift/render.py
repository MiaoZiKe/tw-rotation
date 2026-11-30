"""科技透明圈 中午輪播 20261203_jobshift：6 張 1080×1350 產圖＋程式重疊檢查。

版型沿用 20261115_salaryrank／paymix（social/tc/carousel_kit.py）。字型 Noto Sans TC（SIL OFL）。
執行：python3 social/tc/queue/20261203_jobshift/render.py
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
from carousel_kit import (BLUE, BLUE_L, F, H, INK, LINE, MUTE, ORANGE, ORANGE_D, ORANGE_L, SUB, W,  # noqa: E402
                          WHITE, Page, _ensure_fonts, check, wrap_check)

N = 6
GREEN_D = (21, 128, 61)
GREY_BAR = (237, 242, 247)


def cover(pg: Page, photo: Path, box=(40, 160, 1040, 830), yfrac=0.5):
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
    cover(pg, HERE / "src" / "cover_src.jpg", yfrac=0.55)
    pg.text((40, 872), "1111 人力銀行・2026 年工作機會數", F(30, 700), BLUE, "標籤")
    wrap_check(pg, "軟體職缺連三年降，", F(84, 900), 1000)
    pg.runs((40, 1010), [("軟體職缺", F(84, 900), INK), ("連三年降", F(84, 900), GREEN_D), ("，", F(84, 900), INK)], "大字1")
    pg.runs((40, 1122), [("作業員職缺增 ", F(84, 900), INK), ("35%", F(96, 900), ORANGE_D)], "大字2")
    pg.text((40, 1168), "科技業的職缺，正往製造現場移動", F(40, 500), SUB, "副標")
    pg.card((40, 1250, 420, 1312), "右滑框", r=31, fill=WHITE, outline=BLUE)
    pg.text((230, 1281), "右滑看數字 ›››", F(28, 700), BLUE, "右滑字", "右滑框", anchor="mm")
    pg.save(HERE / "1_cover.jpg")
    return pg


ROWS_1111 = [
    ("包裝及作業員", "連 3 年增加", 35),
    ("半導體製造", "3 年累計 +45%", 24),
    ("軟體工程師", "連 3 年下滑", -23),
]


def p2():
    pg = Page(2, N)
    pg.text((40, 160), "三種職缺，三個方向", F(64, 900), INK, "標題")
    pg.text((40, 252), "1111 人力銀行資料庫・2026 年工作機會數・年增率", F(32, 500), SUB, "副標")
    pg.card((40, 320, 1040, 1110), "長條卡")
    axis = 470          # 0% 軸（左右各留 ≥80px 給數字，不貼卡片邊）
    scale = 8          # 每 1% 的像素
    y = 360
    for i, (name, note, v) in enumerate(ROWS_1111):
        up = v > 0
        col = ORANGE if up else GREEN_D
        pg.runs((80, y + 50), [(name, F(44, 900), INK), ("　" + note, F(30, 500), SUB)], f"名{i}", "長條卡")
        bt, bb = y + 90, y + 170
        pg.d.line((axis, bt - 12, axis, bb + 12), fill=MUTE, width=3)
        pg.reg(f"軸{i}", "長條卡", (axis - 1, bt - 12, axis + 2, bb + 12))
        if up:
            x0, x1 = axis + 4, axis + 4 + int(v * scale)
        else:
            x0, x1 = axis - 3 + int(v * scale), axis - 3
        pg.d.rounded_rectangle((x0, bt, x1, bb), 12, fill=col)
        pg.reg(f"條{i}", "長條卡", (x0, bt, x1, bb))
        lab = f"+{v}%" if up else f"−{abs(v)}%"
        if up:
            pg.text((x1 + 18, (bt + bb) / 2), lab, F(60, 900), ORANGE_D, f"值{i}", "長條卡", anchor="lm")
        else:
            pg.text((x0 - 18, (bt + bb) / 2), lab, F(60, 900), GREEN_D, f"值{i}", "長條卡", anchor="rm")
        y += 245
    pg.card((40, 1136, 1040, 1300), "定義卡", fill=WHITE)
    pg.text((80, 1166), "工作機會數＝人力銀行上開出的職缺", F(34, 700), INK, "定義1", "定義卡")
    pg.text((80, 1226), "不是就業人數，也不是薪水高低", F(30, 500), SUB, "定義2", "定義卡")
    pg.save(HERE / "2_1111.jpg")
    return pg


def p3():
    pg = Page(3, N)
    pg.text((40, 160), "另一家算的，方向一樣", F(64, 900), INK, "標題")
    pg.text((40, 252), "104 人力銀行 2026 科技業人才報告書・每月徵才人數", F(32, 500), SUB, "副標")
    rows = [
        ("軟體及網路業", ("2024 下半年高峰", 8.0), ("2026 年", 6.3), GREEN_D),
        ("半導體業", ("2024 年", 2.7), ("2026 年", 4.1), ORANGE_D),
    ]
    y = 320
    for i, (name, a, b, col) in enumerate(rows):
        box = (40, y, 1040, y + 380)
        pg.card(box, f"卡{i}")
        pg.text((80, y + 36), name, F(44, 900), INK, f"名{i}", f"卡{i}")
        for j, (lab, v) in enumerate((a, b)):
            yy = y + 130 + j * 120
            pg.text((80, yy + 30), lab, F(28, 700), MUTE, f"標{i}{j}", f"卡{i}", anchor="lm")
            x0 = 330
            bw = int(470 * v / 8.0)
            pg.d.rounded_rectangle((x0, yy, x0 + 470, yy + 60), 12, fill=GREY_BAR)
            pg.d.rounded_rectangle((x0, yy, x0 + bw, yy + 60), 12, fill=(col if j == 1 else (148, 163, 184)))
            pg.reg(f"條{i}{j}", f"卡{i}", (x0, yy, x0 + 470, yy + 60))
            pg.runs((1000, yy + 52), [(f"{v:.1f}", F(52, 900), col if j == 1 else SUB), (" 萬", F(28, 700), SUB)],
                    f"值{i}{j}", f"卡{i}", right=True)
        y += 410
    pg.card((40, 1150, 1040, 1300), "說明卡", fill=BLUE_L)
    pg.text((80, 1176), "一家算職務、一家算產業，口徑不同", F(32, 700), INK, "說明1", "說明卡")
    pg.text((80, 1232), "但都指向：軟體在降、半導體在升", F(34, 900), BLUE, "說明2", "說明卡")
    pg.save(HERE / "3_104.jpg")
    return pg


def p4():
    pg = Page(4, N)
    pg.text((40, 160), "軟體像出書，工廠像開店", F(64, 900), INK, "標題")
    pg.text((40, 252), "為什麼擴產，缺的是現場的人", F(32, 500), SUB, "副標")
    blocks = [
        ("出書", BLUE, BLUE_L, [
            ("一本書寫好，多印一萬本，", INK, 700),
            ("不用多請一萬個作者。", INK, 700),
            ("軟體也是：程式多一萬人用，", SUB, 500),
            ("寫程式的人不必跟著翻倍。", SUB, 500),
        ]),
        ("開店", ORANGE_D, ORANGE_L, [
            ("多開一家分店，", INK, 700),
            ("就要多一組廚師和店員。", INK, 700),
            ("工廠也是：多一條產線，", SUB, 500),
            ("就要多一組人操作、維修、輪班。", SUB, 500),
        ]),
    ]
    y = 320
    for i, (tag, col, bg, lines) in enumerate(blocks):
        box = (40, y, 1040, y + 320)
        pg.card(box, f"卡{i}")
        pg.card((80, y + 40, 240, y + 120), f"標{i}", f"卡{i}", fill=bg, r=18)
        pg.text((160, y + 80), tag, F(44, 900), col, f"標字{i}", f"標{i}", anchor="mm")
        yy = y + 40
        for k, (s, c, wt) in enumerate(lines):
            wrap_check(pg, s, F(34, wt), 740)
            pg.text((280, yy), s, F(34, wt), c, f"句{i}{k}", f"卡{i}")
            yy += 60 if k != 1 else 84
        y += 344
    pg.card((40, 1008, 1040, 1300), "例卡", fill=WHITE, outline=ORANGE)
    pg.text((80, 1042), "例：2026/11 經濟部通過日月光投資案", F(32, 700), MUTE, "例1", "例卡")
    pg.runs((80, 1160), [("投資 ", F(40, 700), INK), ("1,237", F(64, 900), ORANGE_D), (" 億元擴封測，", F(40, 700), INK)], "例2", "例卡")
    pg.runs((80, 1244), [("預計增聘 ", F(40, 700), INK), ("3,553", F(64, 900), ORANGE_D), (" 名本國員工", F(40, 700), INK)], "例3", "例卡")
    pg.save(HERE / "4_why.jpg")
    return pg


def p5():
    pg = Page(5, N)
    pg.text((40, 160), "軟體職缺少了，卻更難招", F(64, 900), INK, "標題")
    pg.text((40, 252), "2026 年 10 月・1111 調查 834 份企業問卷，最難招募的職務", F(32, 500), SUB, "副標")
    pg.card((40, 320, 1040, 870), "長條卡")
    rows = [("設備工程師", 20.7), ("軟體工程師", 16.6), ("硬體工程師", 11.3), ("產線作業員", 10.8)]
    y = 360
    for i, (name, v) in enumerate(rows):
        hl = name == "軟體工程師"
        if hl:
            pg.d.rounded_rectangle((60, y - 12, 1020, y + 114), 18, fill=BLUE_L)
            pg.reg("亮底", "長條卡", (60, y - 12, 1020, y + 114))
        par = "亮底" if hl else "長條卡"
        pg.text((80, y + 51), name, F(36, 900), INK, f"名{i}", par, anchor="lm")
        x0 = 330
        bw = int(500 * v / 20.7)
        pg.d.rounded_rectangle((x0, y + 26, x0 + bw, y + 76), 12, fill=BLUE if hl else (148, 163, 184))
        pg.reg(f"條{i}", par, (x0, y + 26, x0 + bw, y + 76))
        pg.text((x0 + bw + 16, y + 51), f"{v}%", F(40, 900), BLUE if hl else SUB, f"值{i}", par, anchor="lm")
        y += 128
    pg.card((40, 900, 1040, 1300), "解讀卡", fill=WHITE)
    lines = [
        ("職缺數還排第二，但連三年在降；", INK, 700),
        ("企業卻說它第二難招。", INK, 700),
        ("104 報告：軟體網路業的職缺，", SUB, 500),
        ("約 3 成是 AI 相關職務。", SUB, 500),
        ("職缺變少、要求變高，才會又少又難招。", BLUE, 900),
    ]
    yy = 934
    for k, (s, c, wt) in enumerate(lines):
        wrap_check(pg, s, F(36, wt), 920)
        pg.text((80, yy), s, F(36, wt), c, f"解{k}", "解讀卡")
        yy += 58 if k not in (1, 3) else 76
    pg.save(HERE / "5_hard.jpg")
    return pg


def p6():
    pg = Page(6, N)
    pg.text((40, 160), "職缺在移動，你可以這樣看", F(64, 900), INK, "標題")
    pg.text((40, 252), "看懂往哪移，比看總數多寡有用", F(32, 500), SUB, "副標")
    items = [
        ("寫程式的人", "把 AI 放進你做的東西", "軟體網路業約 3 成職缺跟 AI 有關"),
        ("想進科技業的人", "看製造現場的職缺", "作業員、半導體製造職缺連年增加"),
        ("在比職缺的人", "職缺多不等於薪水高", "問清楚輪班、加班與升遷路"),
    ]
    y = 320
    for i, (who, h, s) in enumerate(items):
        box = (40, y, 1040, y + 240)
        pg.card(box, f"項{i}")
        pg.d.ellipse((80, y + 60, 200, y + 180), fill=BLUE)
        pg.reg(f"號{i}", f"項{i}", (80, y + 60, 200, y + 180))
        pg.text((140, y + 120), str(i + 1), F(64, 900), WHITE, f"號字{i}", f"號{i}", anchor="mm")
        for s_, f_ in ((who, F(28, 700)), (h, F(46, 900)), (s, F(30, 500))):
            wrap_check(pg, s_, f_, 780)
        pg.text((236, y + 34), who, F(28, 700), MUTE, f"誰{i}", f"項{i}")
        pg.text((236, y + 82), h, F(46, 900), INK, f"題{i}", f"項{i}")
        pg.text((236, y + 160), s, F(30, 500), SUB, f"說{i}", f"項{i}")
        y += 262
    pg.card((40, 1120, 1040, 1300), "收尾卡", fill=BLUE_L)
    pg.text((80, 1154), "科技業還在找人，", F(44, 900), INK, "收尾1", "收尾卡")
    pg.text((80, 1222), "只是位子換到了工廠裡。", F(44, 900), BLUE, "收尾2", "收尾卡")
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
