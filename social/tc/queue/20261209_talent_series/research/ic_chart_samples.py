"""IC 設計排名頁：三種圖表樣張（Andy 12-09 看 ep1_v5 P3 後）。
「排名前五幫我獨立做一張 IC 設計，改成用曲線圖和長條圖，以及你認為最適合的圖表方式表示
（你最適合的需要考量可能要統計前 10 名公司容納），我想看看。」
  A_line.jpg        曲線圖：五家年薪中位數 2019→2020→2021，右端標 LOGO＋名＋2021 值＋漲幅，左端標 2019 值
  B_bar.jpg         長條圖：每家一列，2019（灰）對 2021（藍）前後橫條＋右側漲幅
  C_best_top5.jpg   啞鈴圖（推薦）：每家一列，2019 灰點→2021 藍點，依漲幅排；右側薪資漲幅＋人數變化
  C_best_top10.jpg  同樣式 10 家
  overview.jpg      四張縮圖並排＋名稱
資料：公開資訊觀測站 t100sb15 非主管全時員工薪資中位數（仟元）與人數，
  整理檔 docs/marketing/channels/tc/data/nonmgr_salary_tech_2019_2025.csv；圖上 ÷10 成萬元。
排名：2019 年營收前 N（data/revenue_monthly 2019 年 12 個月加總）、且 2019 年度申報表有資料（當年已上市櫃）的 IC 設計公司。
  1 聯發科 2,462 億｜2 聯詠 644｜3 瑞昱 607｜4 群聯 447｜（瑞鼎 139：2022 才上市，跳過）｜5 矽創 138｜6 晶豪科 120｜
  （譜瑞-KY 118、矽力-KY 108：整理檔沒有 KY 公司，查無，跳過）｜7 創意 107｜8 新唐 104｜9 義隆 95｜10 天鈺 92｜（11 敦泰 92）
頁框沿用 inner_v3_kit（頁首 EP 章、階段標籤、頁碼；save() 先 audit：重疊、字級 ≥30、安全區）。
數字上限：圖表頁比照 v5 表格頁放寬（MAX_NUMS 臨時改 80），其他規則不放寬。
曲線圖的線與點是資料記號，不登記重疊（聯發科、聯詠 2021 年 399.2／401.8 只差 2.6 萬，兩點必然疊在一起，這是曲線圖的限制）；
文字、LOGO、引線端都有登記並檢查。
執行：python3 social/tc/queue/20261209_talent_series/research/ic_chart_samples.py
"""
from __future__ import annotations

import csv
from pathlib import Path

from PIL import Image, ImageDraw

import inner_v3_kit as K
from inner_v3_kit import BLUE, BLUE_D, BLUE_L, GREY, INK, LINE, SUB, WHITE
from carousel_kit import F, ORANGE

HERE = Path(__file__).resolve().parent
OUT = HERE / "ic_chart_samples"
CSV = K.REPO / "docs" / "marketing" / "channels" / "tc" / "data" / "nonmgr_salary_tech_2019_2025.csv"
YEARS = (2019, 2020, 2021)
X0, X1, BODY_END = K.X0, K.X1, K.BODY_END

TOP5 = [("2454", "聯發科"), ("3034", "聯詠"), ("2379", "瑞昱"), ("8299", "群聯"), ("8016", "矽創")]
TOP10 = TOP5 + [("3006", "晶豪科"), ("3443", "創意"), ("4919", "新唐"), ("2458", "義隆"), ("4961", "天鈺")]
# 五條線顏色：不用紅綠（台股漲跌色），藍、橘、紫、青、石板灰，彼此明度與色相都拉開
LINE_COL = {"2454": BLUE, "3034": ORANGE, "2379": (124, 58, 237), "8299": (71, 85, 105), "8016": (8, 145, 178)}
LINE_TXT = {"2454": BLUE_D, "3034": (194, 100, 0), "2379": (109, 40, 217), "8299": (51, 65, 85), "8016": (14, 116, 144)}
BAR_MID = (163, 196, 247)        # 啞鈴連接條


def load():
    out = {}
    with open(CSV, encoding="utf-8") as f:
        for r in csv.DictReader(f):
            y = int(r["year"])
            if y in YEARS and r["med"]:
                out.setdefault(r["code"], {})[y] = (int(float(r["n"])), float(r["med"]) / 10)
    return out


DATA = load()


def sal(code, y):
    return DATA[code][y][1]


def ppl(code, y):
    return DATA[code][y][0]


def pct(a, b):
    p = round((b / a - 1) * 100)
    return ("+" if p > 0 else "−" if p < 0 else "±") + f"{abs(p)}%", p


def spread(want, lo, hi, gap):
    """標籤避讓：want＝各標籤想要的中心 y，回傳不相撞（間距 ≥gap）且落在 lo～hi 的中心 y（保持原順序）。"""
    order = sorted(range(len(want)), key=lambda i: want[i])
    ys = [want[i] for i in order]
    for i in range(1, len(ys)):
        ys[i] = max(ys[i], ys[i - 1] + gap)
    if ys[-1] > hi:
        ys[-1] = hi
        for i in range(len(ys) - 2, -1, -1):
            ys[i] = min(ys[i], ys[i + 1] - gap)
    if ys[0] < lo:
        raise ValueError("標籤放不下")
    out = [0.0] * len(want)
    for k, i in enumerate(order):
        out[i] = ys[k]
    return out


def name_w(code, cname, size, logo):
    """LOGO＋公司名的寬（沒 LOGO 檔時名字標已含名稱，不再另寫名）。"""
    if K._logo_src(code) is None:
        return K.logo_w(code, cname, logo)
    return logo + 10 + K.tw(cname, size, 900)


def logo_name(pg, code, cname, x, cy, size, logo, parent, nm):
    K.logo_box(pg, code, x, cy - logo / 2, logo, parent, f"{nm}LOGO", cname)
    if K._logo_src(code) is None:
        return x + K.logo_w(code, cname, logo)
    b = K.T(pg, (x + logo + 10, cy), cname, size, 900, INK, f"{nm}名", parent, "lm", num=0)
    return b[2]


# ================================================================ A 曲線圖
def page_A(pg):
    top = K.page_title(pg, "IC 設計前五名薪水", "非主管年薪中位數 2019→2020→2021（萬元）")
    box = (X0, top, X1, BODY_END)
    pg.reg("折線", "page", box)
    d = pg.d
    xs = [196, 386, 576]
    py0, py1 = top + 40, BODY_END - 70
    vmin, vmax = 150, 420

    def Y(v):
        return py1 - (v - vmin) / (vmax - vmin) * (py1 - py0)

    for g in (200, 300, 400):
        d.line((186, Y(g), 586, Y(g)), fill=LINE, width=2)
    d.line((186, py1, 586, py1), fill=(203, 213, 225), width=3)
    for i, yr in enumerate(YEARS):
        K.T(pg, (xs[i], py1 + 18), str(yr), 34, 900, SUB, f"x{i}", "折線", "mt", num=0)
    codes = [c for c, _ in TOP5]
    # 線與點（資料記號）：先畫灰階低的，最後畫藍色，讓主色在最上層
    for c in reversed(codes):
        pts = [(xs[i], Y(sal(c, y))) for i, y in enumerate(YEARS)]
        d.line(pts, fill=LINE_COL[c], width=7, joint="curve")
        for (px, py) in pts:
            d.ellipse((px - 9, py - 9, px + 9, py + 9), fill=WHITE, outline=LINE_COL[c], width=5)
    # 右端標籤：引線＋LOGO＋名＋2021 值＋漲幅
    LH = 66
    ry = spread([Y(sal(c, 2021)) for c in codes], py0, py1 + 10, LH)
    for k, (c, cname) in enumerate(TOP5):
        y_end, yl = Y(sal(c, 2021)), ry[k]
        d.line((xs[2] + 14, y_end, 596, y_end, 610, yl, 618, yl), fill=LINE_COL[c], width=3)
        x = logo_name(pg, c, cname, 622, yl, 32, 56, "折線", f"右{k}")
        v = f"{sal(c, 2021):.1f}"
        b = K.T(pg, (x + 14, yl), v, 40, 900, LINE_TXT[c], f"右值{k}", "折線", "lm")
        s, _p = pct(sal(c, 2019), sal(c, 2021))
        b2 = K.T(pg, (X1, yl), s, 32, 700, SUB, f"右漲{k}", "折線", "rm")
        assert b2[0] - b[2] >= 12, (cname, b, b2)
    # 左端：2019 值
    ly = spread([Y(sal(c, 2019)) for c in codes], py0, py1 - 10, 40)
    for k, (c, cname) in enumerate(TOP5):
        y0 = Y(sal(c, 2019))
        if abs(ly[k] - y0) > 3:
            d.line((xs[0] - 12, y0, 172, ly[k]), fill=LINE_COL[c], width=2)
        K.T(pg, (166, ly[k]), f"{sal(c, 2019):.1f}", 30, 700, LINE_TXT[c], f"左值{k}", "折線", "rm")
    K.conclusion_bar(pg, "2021 這一年薪水跳最多", "群聯是唯一 2021 比 2020 低的一家")


# ================================================================ B 長條圖
def page_B(pg):
    top = K.page_title(pg, "IC 設計前五名薪水", "非主管年薪中位數 2019 對 2021（萬元）")
    box = (X0, top, X1, BODY_END)
    pg.reg("長條", "page", box)
    d = pg.d
    # 圖例＋欄頭
    lx = X0 + 8
    for k, (yr, col) in enumerate(((2019, GREY), (2021, BLUE))):
        d.rounded_rectangle((lx, top + 8, lx + 28, top + 36), 6, fill=col)
        pg.reg(f"圖例塊{k}", "長條", (lx, top + 8, lx + 28, top + 36))
        b = K.T(pg, (lx + 40, top + 22), str(yr), 30, 700, SUB, f"圖例{k}", "長條", "lm", num=0)
        lx = b[2] + 36
    PC = 950
    K.T(pg, (PC, top + 22), "漲幅", 30, 700, SUB, "欄頭漲幅", "長條", "mm", num=0)
    ry0 = top + 56
    g = 12
    rh = (BODY_END - ry0 - g * 4) / 5
    bx0, bx1, vmax = 250, 770, 420
    for i, (c, cname) in enumerate(TOP5):
        rb = (X0, ry0 + i * (rh + g), X1, ry0 + i * (rh + g) + rh)
        rn = f"列{i}"
        d.rounded_rectangle(rb, 22, fill=WHITE, outline=LINE, width=2)
        pg.reg(rn, "長條", rb)
        cy = (rb[1] + rb[3]) / 2
        logo_name(pg, c, cname, X0 + 18, cy, 34, 56, rn, rn)
        for k, (yr, col, tcol, dy) in enumerate(((2019, GREY, SUB, -25), (2021, BLUE, BLUE_D, 25))):
            v = sal(c, yr)
            bb = (bx0, cy + dy - 19, bx0 + (bx1 - bx0) * v / vmax, cy + dy + 19)
            d.rounded_rectangle(bb, 8, fill=col)
            pg.reg(f"{rn}條{k}", rn, bb)
            K.T(pg, (bb[2] + 12, cy + dy), f"{v:.1f}", 30, 900 if k else 700, tcol, f"{rn}值{k}", rn, "lm")
        s, p = pct(sal(c, 2019), sal(c, 2021))
        K.T(pg, (PC, cy), s, 44, 900, BLUE if p > 0 else SUB, f"{rn}漲", rn, "mm")
    K.conclusion_bar(pg, "聯詠、聯發科 2021 年薪約 400 萬", "矽創兩年漲最多，群聯漲最少")


# ================================================================ C 啞鈴圖
def page_C(pg, rows, title, concl, sub_concl):
    n = len(rows)
    big = n <= 5
    top = K.page_title(pg, title, "非主管年薪中位數 2019→2021，依漲幅排（萬元）")
    box = (X0, top, X1, BODY_END)
    pg.reg("啞鈴", "page", box)
    d = pg.d
    fs_name, logo = (36, 64) if big else (30, 52)
    fs_val, fs_pct, fs_ppl = (34, 44, 34) if big else (30, 36, 30)
    r = 15 if big else 11
    PC, NC = (815, 968) if big else (856, 978)       # 薪資漲幅欄、人數欄中心
    # 圖例＋欄頭
    lx = 250 if not big else 280
    for k, (yr, col) in enumerate(((2019, GREY), (2021, BLUE))):
        d.ellipse((lx, top + 8, lx + 28, top + 36), fill=col)
        pg.reg(f"圖例點{k}", "啞鈴", (lx, top + 8, lx + 28, top + 36))
        b = K.T(pg, (lx + 38, top + 22), str(yr), 30, 700, SUB, f"圖例{k}", "啞鈴", "lm", num=0)
        lx = b[2] + 32
    K.T(pg, (PC, top + 22), "薪資", 30, 700, SUB, "欄頭薪資", "啞鈴", "mm", num=0)
    K.T(pg, (NC, top + 22), "人數", 30, 700, SUB, "欄頭人數", "啞鈴", "mm", num=0)
    rows = sorted(rows, key=lambda t: sal(t[0], 2021) / sal(t[0], 2019), reverse=True)
    ry0 = top + 56
    g = 12 if big else 8
    rh = (BODY_END - ry0 - g * (n - 1)) / n
    name_end = X0 + 18 + max(name_w(c, nm, fs_name, logo) for c, nm in rows)
    vw = K.tw("433.3", fs_val, 700)
    plot0 = name_end + 18 + vw + 12 + r          # 最小 2019 點的 x
    ph = max(K.tw(pct(sal(c, 2019), sal(c, 2021))[0], fs_pct, 900) for c, _ in rows) / 2
    plot1 = PC - ph - 20 - vw - 12 - r           # 最大 2021 點的 x（值標右緣離漲幅欄 ≥20）
    vmin = min(sal(c, 2019) for c, _ in rows)
    vmax = max(sal(c, 2021) for c, _ in rows)

    def X(v):
        return plot0 + (v - vmin) / (vmax - vmin) * (plot1 - plot0)

    for i, (c, cname) in enumerate(rows):
        rb = (X0, ry0 + i * (rh + g), X1, ry0 + i * (rh + g) + rh)
        rn = f"列{i}"
        d.rounded_rectangle(rb, 20 if big else 16, fill=WHITE, outline=LINE, width=2)
        pg.reg(rn, "啞鈴", rb)
        cy = (rb[1] + rb[3]) / 2
        logo_name(pg, c, cname, X0 + 18, cy, fs_name, logo, rn, rn)
        a, b = sal(c, 2019), sal(c, 2021)
        xa, xb = X(a), X(b)
        d.rounded_rectangle((xa, cy - 5, xb, cy + 5), 5, fill=BAR_MID)
        d.ellipse((xa - r, cy - r, xa + r, cy + r), fill=GREY)
        d.ellipse((xb - r, cy - r, xb + r, cy + r), fill=BLUE)
        pg.reg(f"{rn}鈴", rn, (xa - r, cy - r, xb + r, cy + r))
        K.T(pg, (xa - r - 10, cy), f"{a:.1f}", fs_val, 700, SUB, f"{rn}前", rn, "rm")
        K.T(pg, (xb + r + 10, cy), f"{b:.1f}", fs_val, 900, BLUE_D, f"{rn}後", rn, "lm")
        s, p = pct(a, b)
        K.T(pg, (PC, cy), s, fs_pct, 900, BLUE if p > 0 else SUB, f"{rn}漲", rn, "mm")
        s2, p2 = pct(ppl(c, 2019), ppl(c, 2021))
        K.T(pg, (NC, cy), s2, fs_ppl, 700, BLUE_D if p2 > 0 else SUB, f"{rn}人", rn, "mm")
    K.conclusion_bar(pg, concl, sub_concl)
    return [(c, nm) for c, nm in rows]


PAGES = [
    ("A_line.jpg", "A 曲線圖（5 家）", page_A),
    ("B_bar.jpg", "B 長條圖（5 家）", page_B),
    ("C_best_top5.jpg", "C 啞鈴圖（5 家）",
     lambda pg: page_C(pg, TOP5, "IC 設計前五名薪水", "五家都漲，矽創漲最多", "人數四家增加，只有矽創略減")),
    ("C_best_top10.jpg", "C 啞鈴圖（10 家）",
     lambda pg: page_C(pg, TOP10, "IC 設計前十名薪水", "十家都漲，晶豪科漲最多", "人數九家增加，只有矽創略減")),
]


def overview(items, out):
    tw_, pad, cap = 360, 20, 60
    th = int(tw_ * 1350 / 1080)
    sheet = Image.new("RGB", (len(items) * (tw_ + pad) + pad, th + cap + 2 * pad), (226, 232, 240))
    d = ImageDraw.Draw(sheet)
    for i, (p, label) in enumerate(items):
        x = pad + i * (tw_ + pad)
        sheet.paste(Image.open(p).convert("RGB").resize((tw_, th), Image.LANCZOS), (x, pad))
        d.text((x + tw_ / 2, pad + th + 14), label, font=F(30, 900), fill=INK, anchor="mt")
    sheet.save(out, quality=90)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    base = K.MAX_NUMS
    items = []
    for fn, label, fx in PAGES:
        pg = K.new_page(3, 6, ep=1)
        K.MAX_NUMS = 80
        fx(pg)
        nums, minf = K.save(pg, OUT / fn)
        K.MAX_NUMS = base
        print(f"{fn}：audit 通過、數字 {nums} 個、最小字 {minf}")
        items.append((OUT / fn, label))
    overview(items, OUT / "overview.jpg")
    print("前 10 名（依漲幅）：")
    for c, nm in sorted(TOP10, key=lambda t: sal(t[0], 2021) / sal(t[0], 2019), reverse=True):
        print(f"  {nm}（{c}）{sal(c, 2019):.1f}→{sal(c, 2020):.1f}→{sal(c, 2021):.1f} 萬 {pct(sal(c, 2019), sal(c, 2021))[0]}"
              f"｜人數 {ppl(c, 2019):,}→{ppl(c, 2021):,} {pct(ppl(c, 2019), ppl(c, 2021))[0]}")


if __name__ == "__main__":
    main()
