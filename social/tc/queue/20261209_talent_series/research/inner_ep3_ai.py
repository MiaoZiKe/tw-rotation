"""近年台灣科技發展 EP3（GPT 問世，2022→2023）完整貼文。照 EP2 定案方式與 Andy 12-11 退件累積規則：
  啞鈴圖（2022→2023 非主管薪資中位數，依漲幅排序）＋每家一行原因句、有公司就有 LOGO；
  第 2 頁＝完整世界地圖（unwrap、台灣島形不被蓋）＋XY 軸曲線（最新點橘）；IC 前八名＋★標記、其餘各五家；
  最後一頁＝Andy 的看法。
頁序（9 張）：1 封面 → 2 AI 訂單為何找上台灣 → 3 寒冬裡 AI 開始搶人 → 4～7 四環節 → 8 懸念接 EP4 → 9 Andy 的看法。
沿用 inner_ep2_covid.py 的元件（只讀），只改期間、名單、原因句與第 2、3、9 頁。
執行：python3 social/tc/queue/20261209_talent_series/research/inner_ep3_ai.py
"""
from __future__ import annotations

import csv
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import inner_v3_kit as K
from inner_v3_kit import BLUE, BLUE_D, BLUE_L, GREY, INK, LINE, SUB, WHITE
import inner_ep2_covid as E2

OUT = K.REPO / "social" / "tc" / "queue" / "20261212_ai_ep3"
TOTAL, EP = 9, 3
X0, X1 = K.X0, K.X1
Y1, Y2 = 2022, 2023


def load():
    out = {}
    with open(E2.CSV, encoding="utf-8") as f:
        for r in csv.DictReader(f):
            y = int(r["year"])
            if y in (Y1, Y2) and r["med"]:
                out.setdefault(r["code"], {})[y] = (int(float(r["n"])), float(r["med"]) / 10)
    return out


IC = [("3443", "創意"), ("5269", "祥碩"), ("2458", "義隆"), ("6643", "M31"), ("3035", "智原"),
      ("3034", "聯詠"), ("2379", "瑞昱"), ("2454", "聯發科")]
FD = [("2330", "台積電"), ("3711", "日月光"), ("2303", "聯電"), ("2449", "京元電"), ("5347", "世界先進")]
EQ = [("3583", "辛耘"), ("6223", "旺矽"), ("3413", "京鼎"), ("6187", "萬潤"), ("3131", "弘塑")]
SYS = [("3231", "緯創"), ("2382", "廣達"), ("2308", "台達電"), ("2356", "英業達"), ("6669", "緯穎")]

# 原因句：每家一行「原因 → 結果」，來源見 ep3_reasons.md（研究員查證）
WHY = json.load(open(HERE / "ep3_why.json", encoding="utf-8"))
STAR = {"3443", "6643", "3035"}            # ★＝AI 晶片設計服務／矽智財
WHY_TITLE = {"ic": "AI 帶來什麼影響？　★＝AI 晶片設計服務", "fd": "AI 帶來什麼影響？",
             "eq": "AI 帶來什麼影響？", "sys": "AI 帶來什麼影響？"}

# 套進 EP2 元件
E2.DATA = load()
E2.Y1, E2.Y2 = Y1, Y2
E2.LATE = {}
E2.STAR = STAR
E2.WHY = WHY
E2.WHY_TITLE = WHY_TITLE
E2.PICK = {"ic": [c for c, _ in IC], "fd": [c for c, _ in FD], "eq": [c for c, _ in EQ], "sys": [c for c, _ in SYS]}
R = K.REPO
E2.LOGO_SRC.update({
    "3443": R / "data/logos/3443.png", "5269": R / "data/logos/hd/5269_commons0.png",
    "6643": R / "data/logos/6643.png", "3035": R / "data/logos/3035.png",
    "3711": R / "data/logos/3711.png", "2449": R / "data/logos/2449.png",
    "6223": R / "data/logos/6223.png", "6187": R / "data/logos/6187.png",
    "2308": R / "site/articles/logos/2308.png",
})


def us_rings():
    """從疫情五國檔取出美國本土＋阿拉斯加（環中心 緯度 > 27、經度 < −50）。"""
    out = []
    for ring in json.load(open(HERE / "covid_hit5_110m.json")):
        lo = sum(p[0] for p in ring) / len(ring)
        la = sum(p[1] for p in ring) / len(ring)
        if la > 27 and lo < -50:
            out.append(ring)
    return out


def world_map_ai(pg, box, name="地圖"):
    """完整世界點陣地圖（全經度、unwrap）；橘紅＝美國（AI 需求源頭）；兩支箭頭由美國指向台灣島形。"""
    import math
    from PIL import Image, ImageDraw
    x0, y0, x1, y1 = box
    pg.d.rounded_rectangle(box, 28, fill=K.BLUE_L)
    pg.reg(name, "page", box)
    L0, L1, A0, A1 = -180, 180, -58, 84
    pad = 18
    mw, mh = x1 - x0 - 2 * pad, y1 - y0 - 2 * pad
    P = lambda lon, lat: (x0 + pad + (lon - L0) / (L1 - L0) * mw, y0 + pad + (A1 - lat) / (A1 - A0) * mh)
    mask = Image.new("L", (int(mw) + 2 * pad, int(mh) + 2 * pad), 0)
    md = ImageDraw.Draw(mask)
    for ring in json.load(open(HERE / "world_land_110m.json")):
        for rg in E2.unwrap(ring):
            md.polygon([(P(lo, la)[0] - x0, P(lo, la)[1] - y0) for lo, la in rg], fill=255)
    red = Image.new("L", mask.size, 0)
    rdw = ImageDraw.Draw(red)
    for ring in us_rings():
        for rg in E2.unwrap(ring):
            rdw.polygon([(P(lo, la)[0] - x0, P(lo, la)[1] - y0) for lo, la in rg], fill=255)
    HOT = (226, 74, 74)
    step, rd = 11, 3.6
    for yy in range(int(y0 + pad), int(y1 - pad), step):
        for xx in range(int(x0 + pad), int(x1 - pad), step):
            if mask.getpixel((xx - x0, yy - y0)):
                hot = red.getpixel((xx - x0, yy - y0))
                pg.d.ellipse((xx - rd, yy - rd, xx + rd, yy + rd), fill=HOT if hot else (178, 196, 222))
    tx, ty = P(121, 23.7)
    srcs = [("美國：輝達、雲端巨頭", -100, 40, -0.22, "mt")]
    for k, (nm, lo, la, bend, anc) in enumerate(srcs):
        sx, sy = P(lo, la)
        dx, dy = tx - sx, ty - sy
        cx, cy = (sx + tx) / 2 - dy * bend, (sy + ty) / 2 + dx * bend
        pts = [((1 - u) ** 2 * sx + 2 * (1 - u) * u * cx + u * u * tx, (1 - u) ** 2 * sy + 2 * (1 - u) * u * cy + u * u * ty)
               for u in [i / 40 for i in range(41)]]
        cut = [p for p in pts if (p[0] - tx) ** 2 + (p[1] - ty) ** 2 > 40 ** 2]
        pg.d.line(cut, fill=K.ORANGE, width=7, joint="curve")
        ex, ey = cut[-1]; px, py = cut[-3]
        a = math.atan2(ey - py, ex - px)
        pg.d.polygon([(ex + 22 * math.cos(a), ey + 22 * math.sin(a)),
                      (ex + 14 * math.cos(a + 2.3), ey + 14 * math.sin(a + 2.3)),
                      (ex + 14 * math.cos(a - 2.3), ey + 14 * math.sin(a - 2.3))], fill=K.ORANGE)
        pg.d.ellipse((sx - 9, sy - 9, sx + 9, sy + 9), fill=(150, 160, 175))
        oy = {"mb": -14, "mt": 14}[anc]
        lx, ly = sx, sy + oy
        w = K.tw(nm, 30, 900)
        by = ly if anc == "mt" else ly - 40
        pg.d.rounded_rectangle((lx - w / 2 - 8, by - 2, lx + w / 2 + 8, by + 40), 10, fill=WHITE)
        K.T(pg, (lx, ly), nm, 30, 900, INK, f"{name}源{k}", name, anc, num=0)
    TW = [(121.0, 25.3), (121.6, 25.3), (122.0, 25.0), (121.9, 24.6), (121.6, 24.0), (121.4, 23.1), (120.9, 22.3),
          (120.7, 21.9), (120.6, 22.5), (120.2, 23.0), (120.1, 23.6), (120.4, 24.4), (120.8, 24.9)]
    kx = mw / (L1 - L0) * 2.4
    isl = [(tx + (lo - 121.0) * kx, ty - (la - 23.6) * kx) for lo, la in TW]
    pg.d.ellipse((tx - 30, ty - 30, tx + 30, ty + 30), fill=WHITE, outline=BLUE, width=4)
    pg.d.polygon(isl, fill=BLUE)
    pg.reg(f"{name}台灣點", name, (tx - 30, ty - 30, tx + 30, ty + 30))
    tb = (tx - 110, ty + 40, tx + 110, ty + 92)
    pg.d.rounded_rectangle(tb, 14, fill=BLUE)
    pg.reg(f"{name}台灣框", name, tb)
    K.T(pg, ((tb[0] + tb[2]) / 2, (tb[1] + tb[3]) / 2), "台灣接單生產", 30, 900, WHITE, f"{name}台灣字", f"{name}台灣框", "mm", num=0)
    K.T(pg, (x0 + 30, y1 - 62), "訂單湧進：", 32, 900, BLUE_D, f"{name}品標", name, "lm", num=0)
    cx0 = x0 + 30 + K.tw("訂單湧進：", 32, 900) + 8
    for k, (ic, lab) in enumerate((("chip", "AI 晶片"), ("router", "伺服器"))):
        w = 56 + 12 + K.tw(lab, 30, 900) + 20
        cb = (cx0, y1 - 96, cx0 + w, y1 - 28)
        pg.d.rounded_rectangle(cb, 16, fill=WHITE, outline=LINE, width=2)
        pg.reg(f"產品{k}", name, cb)
        E2.draw_icon(pg, ic, cx0 + 12, y1 - 90, 56, f"產品{k}")
        K.T(pg, (cx0 + 12 + 56 + 10, (cb[1] + cb[3]) / 2), lab, 30, 900, INK, f"產品{k}字", f"產品{k}", "lm", num=0)
        cx0 = cb[2] + 12
    lg = (cx0 + 14, y1 - 62)
    pg.d.ellipse((lg[0], lg[1] - 9, lg[0] + 18, lg[1] + 9), fill=HOT)
    pg.reg(f"{name}圖例點", name, (lg[0], lg[1] - 9, lg[0] + 18, lg[1] + 9))
    K.T(pg, (lg[0] + 28, lg[1]), "AI 需求源頭", 30, 900, (200, 50, 50), f"{name}圖例", name, "lm", num=0)


NV = json.load(open(HERE / "ep3_nvidia.json", encoding="utf-8"))   # 輝達資料中心季營收（億美元），研究員核對


def nv_line(pg, box, name="曲線"):
    """XY 軸曲線，最新一點橘色。"""
    x0, y0, x1, y1 = box
    pg.reg(name, "page", box)
    labs, vals = NV["labels"], NV["values"]
    n = len(vals)
    lo, hi = 0, NV["ymax"]
    ticks = NV["ticks"]
    px0, px1, py0, py1 = x0 + 100, x1 - 50, y0 + 58, y1 - 64
    Y = lambda v: py1 - (v - lo) / (hi - lo) * (py1 - py0)
    Xs = [px0 + 46 + i * (px1 - px0 - 92) / (n - 1) for i in range(n)]
    for t in ticks:
        yy = Y(t)
        pg.d.line((px0, yy, px1, yy), fill=LINE, width=2)
        K.T(pg, (px0 - 14, yy), f"{t:,}", 30, 700, SUB, f"{name}Y{t}", name, "rm")
    pg.d.line((px0, py0 - 10, px0, py1), fill=SUB, width=3)
    pg.d.line((px0, py1, px1 + 10, py1), fill=SUB, width=3)
    for i, lb in enumerate(labs):
        pg.d.line((Xs[i], py1, Xs[i], py1 + 10), fill=SUB, width=3)
        K.T(pg, (Xs[i], py1 + 18), lb, 30, 900, K.ORANGE_D if i == n - 1 else SUB, f"{name}X{i}", name, "mt", num=0)
    pts = [(Xs[i], Y(v)) for i, v in enumerate(vals)]
    pg.d.line(pts[:-1], fill=BLUE, width=7, joint="curve")
    pg.d.line(pts[-2:], fill=K.ORANGE, width=7)
    for i, (xx, yy) in enumerate(pts):
        last = i == n - 1
        r = 15 if last else 11
        pg.d.ellipse((xx - r, yy - r, xx + r, yy + r), fill=K.ORANGE if last else BLUE, outline=WHITE, width=4)
        pg.reg(f"{name}點{i}", name, (xx - r, yy - r, xx + r, yy + r))
        if i in NV["show"]:
            K.T(pg, (xx + (0 if last else 0), yy - r - 12), f"{vals[i]:.0f}", 40 if last else 32, 900,
                K.ORANGE_D if last else BLUE_D, f"{name}值{i}", name, "ms")


def p2_ai(pg):
    top = K.page_title(pg, "AI 訂單為何找上台灣？", "2022-11 ChatGPT 上線，美國大廠搶買 AI 晶片")
    world_map_ai(pg, (X0, top, X1, top + 440))
    y0 = top + 468
    K.T(pg, (X0, y0 + 20), NV["title"], 30, 900, INK, "曲線標", "page", "lm", num=0)
    K.T(pg, (X1, y0 + 20), NV["note"], 30, 900, K.ORANGE_D, "曲線註", "page", "rm", num=0)
    nv_line(pg, (X0, y0 + 56, X1, K.BODY_END))
    K.conclusion_bar(pg, NV["concl"], NV["concl_sub"])


P3 = json.load(open(HERE / "ep3_p3.json", encoding="utf-8"))


def p3_hiring(pg):
    top = K.page_title(pg, P3["title"], P3["sub"])
    heads = [tuple(h) for h in P3["heads"]]
    hb = (X0, top, X1, top + 66 + 54 * len(heads) + 8)
    pg.d.rounded_rectangle(hb, 24, fill=K.BLUE_L)
    pg.reg("頭條框", "page", hb)
    K.T(pg, (X0 + 32, top + 36), P3["head_title"], 36, 900, INK, "頭條標", "頭條框", "lm", num=0)
    y = top + 66 + 27
    for i, (tag, txt) in enumerate(heads):
        tw = K.tw(tag, 30, 900) + 28
        tb = (X0 + 32, y - 22, X0 + 32 + tw, y + 22)
        pg.d.rounded_rectangle(tb, 12, fill=K.ORANGE_D)
        pg.reg(f"頭條章{i}", "頭條框", tb)
        K.T(pg, ((tb[0] + tb[2]) / 2, y), tag, 30, 900, WHITE, f"頭條章字{i}", f"頭條章{i}", "mm", num=0)
        K.T(pg, (tb[2] + 18, y), txt, 32, 700, INK, f"頭條{i}", "頭條框", "lm", num=0)
        y += 54
    ob, ow = K.logo_box, K.logo_w
    K.logo_box = lambda pg_, code, x, y, size, parent="page", name=None, label=None: (
        E2.draw_icon(pg_, code[5:], x, y, size, parent) if code.startswith("icon:") else ob(pg_, code, x, y, size, parent, name, label))
    K.logo_w = lambda code, label, size: size if code.startswith("icon:") else ow(code, label, size)
    try:
        cards = [dict(c, logo=tuple(c["logo"])) for c in P3["cards"]]
        K.stat_cards(pg, (X0, hb[3] + 20, X1, K.BODY_END), cards, cols=2, name="徵才卡")
    finally:
        K.logo_box, K.logo_w = ob, ow
    K.conclusion_bar(pg, P3["concl"], P3["concl_sub"])


def p8_next(pg):
    K.next_page(pg, EP, "AI 不只會聊天，", "開始自己做事了？", "下一篇 EP4：AI Agent",
                cta="追蹤，下一篇接著看", hot="自己做事")


VIEW = json.load(open(HERE / "ep3_andy_view.json", encoding="utf-8"))


def p9_view(pg):
    """最後一頁：Andy 的看法（文字由 Andy 提供，ep3_andy_view.json）。"""
    top = K.page_title(pg, "Andy 的看法", VIEW.get("sub") or None)
    box = (X0, top + 10, X1, K.BODY_END)
    pg.d.rounded_rectangle(box, 28, fill=K.BLUE_L)
    pg.reg("看法框", "page", box)
    pg.d.rounded_rectangle((X0 + 32, box[1] + 40, X0 + 42, box[3] - 40), 5, fill=K.ORANGE)
    pg.reg("看法豎條", "看法框", (X0 + 32, box[1] + 40, X0 + 42, box[3] - 40))
    y = box[1] + 50
    for k, para in enumerate(VIEW["paras"]):
        h = K.para_h(para, 40, 700, X1 - X0 - 110, lead=62)
        K.para(pg, X0 + 72, y, para, 40, 700, INK, X1 - X0 - 110, f"看法{k}", "看法框", lead=62, max_lines=8)
        y += h + 34
    if y > box[3] - 20:
        raise SystemExit("Andy 的看法文字超出框，請縮短或改字級")
    K.conclusion_bar(pg, VIEW["concl"], VIEW.get("concl_sub"))


PAGES = [
    ("2_ai.jpg", p2_ai, True),
    ("3_hiring.jpg", p3_hiring, False),
    ("4_ic_design.jpg", E2.rank_page("IC 設計前八名", IC, "ic", "設計"), True),
    ("5_foundry.jpg", E2.rank_page("晶圓代工與封測：五大廠", FD, "fd", "代工"), True),
    ("6_equipment.jpg", E2.rank_page("台廠設備：CoWoS 相關五家", EQ, "eq", "設備"), True),
    ("7_system.jpg", E2.rank_page("AI 伺服器：五家", SYS, "sys", "系統"), True),
    ("8_next.jpg", p8_next, False),
    ("9_view.jpg", p9_view, False),
]


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    import cover_ep3_ai as CV
    CV.make(OUT / "1_cover.jpg")
    report = {"1_cover.jpg": "research/cover_ep3_ai.py（EP2 定案版型，換 EP3 鉤子與數字）", "min_label_gap_rule_px": E2.MIN_GAP}
    paths = [OUT / "1_cover.jpg"]
    base = K.MAX_NUMS
    K.TITLE_TOP = 170
    for i, (fn, fx, chart) in enumerate(PAGES, start=2):
        pg = K.new_page(i, TOTAL, ep=EP)
        K.MAX_NUMS = 80 if chart else base
        rec = fx(pg)
        nums, minf = K.save(pg, OUT / fn)
        K.MAX_NUMS = base
        report[fn] = dict(overlap=0, numbers=nums, min_font=minf)
        if rec:
            report[fn].update(rec)
        print(f"{fn}：audit 通過（重疊 0）、數字 {nums} 個、最小字 {minf}")
        paths.append(OUT / fn)
    K.contact_sheet(paths, OUT / "contact_sheet.jpg", cols=3)
    (OUT / "overlap_report.json").write_text(json.dumps(report, ensure_ascii=False, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
