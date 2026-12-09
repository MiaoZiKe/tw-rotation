"""第 1 篇完整貼文 v6：近年台灣科技發展 EP1 中美貿易（Andy 12-09 選定啞鈴圖後）。
Andy 指示：
  ① 全部排名頁用啞鈴圖（照 ic_chart_samples 的 C_best_top10）。
  ②「圖片上 LOGO 不用再用框框表示，直接放上去」：LOGO 不畫白色圓角框與邊線，直接貼透明圖
    （白底由外緣往內轉透明）；每家 LOGO 放進同一個固定大小的槽，等比縮放、垂直置中於列；
    沒有可用 LOGO 檔的公司只寫名稱、不畫框。
  ③「義隆」改正式名稱「義隆電子」（2458；repo 內 data/logos、site/articles/logos、logo_src 都沒有 2458 LOGO → 只寫名稱）。
  ④ 晶圓代工頁＝上區晶圓代工前五名啞鈴圖＋下區五家設備商（外商在台子公司，不在證交所非主管薪資申報範圍，
    口徑為「比薪水」平台在台平均年薪；只有 ASML 查到兩年數字，其餘查無）。
  ⑤ 系統廠頁同樣改啞鈴圖（前五名，2019 營收）。
頁序（6 張）：1 封面（cover_v18 原檔）→ 2 訂單轉移（沿用 v5）→ 3 IC 設計前十名 → 4 晶圓代工＋設備商
           → 5 系統廠前五名 → 6 懸念接 EP2。
排名：2019 年營收前 N、當年已上市櫃（同 v5／ic_chart_samples）；列的順序＝依 2019→2021 薪資漲幅（同 Andy 看過的 C_best_top10）。
資料：公開資訊觀測站 t100sb15 非主管全時員工薪資中位數與人數，整理檔 docs/marketing/channels/tc/data/nonmgr_salary_tech_2019_2025.csv；
      設備商：比薪水平台（見 research/ep1_v5_data.md 第七節）。
共用元件 inner_v3_kit、inner_v5_ep1（皆不改）。圖表頁數字上限放寬（同 v5 表格頁），字級 ≥30、重疊、安全區照舊。
執行：python3 social/tc/queue/20261209_talent_series/research/inner_v6_ep1.py
"""
from __future__ import annotations

import csv
import json
import shutil
import subprocess
from pathlib import Path

from PIL import Image, ImageDraw

import inner_v3_kit as K
from inner_v3_kit import BLUE, BLUE_D, BLUE_L, GREY, INK, LINE, SUB, WHITE
import inner_v5_ep1 as V5

HERE = Path(__file__).resolve().parent
OUT = HERE.parent / "ep1_v6"
LOGO_OUT = OUT / "logos"
CSV = K.REPO / "docs" / "marketing" / "channels" / "tc" / "data" / "nonmgr_salary_tech_2019_2025.csv"
TOTAL, EP = 6, 1
X0, X1, BODY_END = K.X0, K.X1, K.BODY_END
BAR_MID = (163, 196, 247)

IC10 = [("2454", "聯發科"), ("3034", "聯詠"), ("2379", "瑞昱"), ("8299", "群聯"), ("8016", "矽創"),
        ("3006", "晶豪科"), ("3443", "創意"), ("4919", "新唐"), ("2458", "義隆電子"), ("4961", "天鈺")]
FD5 = [("2330", "台積電"), ("2303", "聯電"), ("5347", "世界先進"), ("3105", "穩懋"), ("3707", "漢磊")]
SYS5 = [("2317", "鴻海"), ("4938", "和碩"), ("2382", "廣達"), ("2324", "仁寶"), ("3231", "緯創")]
PPL_NOTE = {"3707": "合併重組"}

# 設備商：比薪水平台在台平均年薪（萬元）。只有 ASML 查到兩個年度；其餘查無（見 ep1_v5_data.md 第七節）。
VENDOR = [
    dict(code="ASML", name="艾司摩爾", y0=2024, v0=132.9, y1=2025, v1=134.7),
    dict(code="AMAT", name="應用材料"),
    dict(code="LRCX", name="科林研發"),
    dict(code="KLAC", name="科磊"),
    dict(code="8035", name="東京威力"),
]

# ---------------------------------------------------------------- LOGO（不加框）
R = K.REPO
LOGO_SRC = {
    "2454": R / "data/logos/hd/2454_commons1.png",       # MEDIATEK 字標（維基共享，公有領域）
    "3034": R / "data/logos/3034.png",
    "2379": R / "data/logos/hd/2379_official.png",
    "8299": R / "data/logos/8299.png",
    "8016": R / "data/logos/8016.png",
    "3006": R / "data/logos/3006.png",
    "3443": R / "data/logos/3443.png",
    "4961": R / "data/logos/4961.png",
    "2330": R / "data/logos/hd/2330_commons2.png",
    "2303": R / "site/articles/logos/2303.svg",
    "5347": R / "site/articles/logos/5347.svg",
    "3105": R / "data/logos/3105.png",
    "3707": R / "data/logos/3707.png",
    "2317": R / "site/articles/logos/2317.svg",
    "4938": R / "site/articles/logos/4938.svg",
    "2382": R / "site/articles/logos/2382.svg",
    "2324": R / "site/articles/logos/2324.png",
    "3231": HERE.parent / "logo_src/3231.png",
    "ASML": R / "site/articles/logos/ASML.svg",
    "AMAT": R / "site/articles/logos/AMAT.svg",
    "LRCX": R / "site/articles/logos/LRCX.svg",
    "KLAC": R / "site/articles/logos/KLAC.png",
    "8035": R / "site/articles/logos/8035.svg",
}
# 沒有可用 LOGO：2458 義隆電子（repo 無檔）、4919 新唐（data/logos 只有 32×4 px 字標，放大糊掉，改寫名稱）
NO_LOGO = {"2458": "repo 內無 2458 LOGO 檔", "4919": "data/logos/4919.png 只有 32×4 px，放大不可辨識"}
_CACHE = {}


def svg_to_png(src, dst):
    """SVG → 透明 PNG：用本機 google-chrome 無頭截圖（環境沒有 cairosvg）。"""
    html = dst.with_suffix(".html")
    html.write_text(f'<html><body style="margin:0;background:transparent">'
                    f'<img src="file://{src}" style="height:200px;display:block"></body></html>', encoding="utf-8")
    subprocess.run(["google-chrome", "--headless=new", "--no-sandbox", "--disable-gpu", "--hide-scrollbars",
                    "--default-background-color=00000000", "--window-size=3200,200", f"--screenshot={dst}",
                    f"file://{html}"], check=True, capture_output=True, timeout=90)
    html.unlink()


def white_to_alpha(im, thr=236):
    """外緣連通的近白色（RGB 皆 ≥thr）轉透明；LOGO 內部的白不動。"""
    im = im.convert("RGBA")
    w, h = im.size
    px = im.load()
    seen = set()
    stack = [(x, y) for x in range(w) for y in (0, h - 1)] + [(x, y) for y in range(h) for x in (0, w - 1)]
    while stack:
        x, y = stack.pop()
        if (x, y) in seen or not (0 <= x < w and 0 <= y < h):
            continue
        seen.add((x, y))
        r, g, b, a = px[x, y]
        if a == 0 or (r >= thr and g >= thr and b >= thr):
            px[x, y] = (r, g, b, 0)
            stack += [(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)]
    return im


def logo_img(code):
    """回傳裁掉透明邊的 RGBA LOGO（白底已轉透明），沒有就回 None。"""
    if code in _CACHE:
        return _CACHE[code]
    src = LOGO_SRC.get(code)
    im = None
    if src is not None and src.exists():
        if src.suffix == ".svg":
            png = LOGO_OUT / f"{code}.png"
            if not png.exists():
                svg_to_png(src, png)
            src = png
        im = white_to_alpha(Image.open(src))
        bb = im.getchannel("A").point(lambda a: 255 if a > 8 else 0).getbbox()
        im = im.crop(bb) if bb else None
    _CACHE[code] = im
    return im


def logo_slot(pg, code, x, cy, sw, sh, parent, nm):
    """把 LOGO 等比縮放進 sw×sh 的槽（不畫框），水平置中、垂直置中於 cy。沒 LOGO 不畫。回傳是否有畫。"""
    im = logo_img(code)
    if im is None:
        return False
    r = min(sw / im.width, sh / im.height)
    w, h = max(1, round(im.width * r)), max(1, round(im.height * r))
    im = im.resize((w, h), Image.LANCZOS)
    px, py = int(x + (sw - w) / 2), int(cy - h / 2)
    pg.im.paste(im, (px, py), im)
    pg.reg(nm, parent, (px, py, px + w, py + h))
    return True


# ---------------------------------------------------------------- 資料
def load():
    out = {}
    with open(CSV, encoding="utf-8") as f:
        for r in csv.DictReader(f):
            y = int(r["year"])
            if y in (2019, 2020, 2021) and r["med"]:
                out.setdefault(r["code"], {})[y] = (int(float(r["n"])), float(r["med"]) / 10)
    return out


DATA = load()


def sal(c, y):
    return DATA[c][y][1]


def ppl(c, y):
    return DATA[c][y][0]


def pct(a, b):
    p = round((b / a - 1) * 100)
    return ("+" if p > 0 else "−" if p < 0 else "±") + f"{abs(p)}%", p


def growth_order(rows):
    return sorted(rows, key=lambda t: sal(t[0], 2021) / sal(t[0], 2019), reverse=True)


# ---------------------------------------------------------------- 啞鈴圖
class Dumbbell:
    """啞鈴圖區塊：box 內畫圖例、欄頭、各列（LOGO 槽＋名稱＋灰點→藍點＋薪資漲幅＋人數變化）。
    big＝5 列版（字大）；scale＝(vmin, vmax) 可共用給下一區。"""

    def __init__(self, pg, box, rows, big, name="啞鈴", legend=(2019, 2021), heads=("薪資", "人數"),
                 head_text=None, row_h=None, vrange=None):
        self.pg, self.box, self.rows, self.big, self.name = pg, box, rows, big, name
        self.fs_name = 34 if big else 30
        self.slot = (122, 48) if big else (118, 40)
        self.fs_val, self.fs_pct, self.fs_ppl = (32, 40, 32) if big else (30, 36, 30)
        self.r = 14 if big else 11
        self.PC, self.NC = (832, 968) if big else (856, 978)
        names = [nm for _, nm in rows]
        self.name_x = X0 + 16 + self.slot[0] + 12
        self.name_end = self.name_x + max(K.tw(n, self.fs_name, 900) for n in names)
        vw = K.tw("433.3", self.fs_val, 700)
        self.plot0 = self.name_end + 16 + vw + 10 + self.r
        ph = K.tw("+176%", self.fs_pct, 900) / 2
        self.plot1 = self.PC - ph - 18 - vw - 10 - self.r
        if vrange is None:
            vs = [sal(c, y) for c, _ in rows for y in (2019, 2021)]
            vrange = (min(vs), max(vs))
        self.vmin, self.vmax = vrange
        self.legend, self.heads, self.head_text, self.row_h = legend, heads, head_text, row_h

    def X(self, v):
        return self.plot0 + (v - self.vmin) / (self.vmax - self.vmin) * (self.plot1 - self.plot0)

    def draw_head(self, y):
        pg, d = self.pg, self.pg.d
        x = X0 + 4
        if self.head_text:
            b = K.T(pg, (x, y + 22), self.head_text, 32, 900, BLUE_D, f"{self.name}區名", self.name, "lm", num=0)
            x = b[2] + 28
        else:
            x = self.plot0 - 30
        for k, (yr, col) in enumerate(zip(self.legend, (GREY, BLUE))):
            d.ellipse((x, y + 8, x + 28, y + 36), fill=col)
            pg.reg(f"{self.name}圖例點{k}", self.name, (x, y + 8, x + 28, y + 36))
            b = K.T(pg, (x + 38, y + 22), str(yr), 30, 700, SUB, f"{self.name}圖例{k}", self.name, "lm", num=0)
            x = b[2] + 26
        for k, (h, cx) in enumerate(zip(self.heads, (self.PC, self.NC))):
            if h:
                K.T(pg, (cx, y + 22), h, 30, 700, SUB, f"{self.name}欄頭{k}", self.name, "mm", num=0)
        return y + 52

    def row_frame(self, i, y, h):
        rb = (X0, y, X1, y + h)
        rn = f"{self.name}列{i}"
        self.pg.d.rounded_rectangle(rb, 18 if self.big else 16, fill=WHITE, outline=LINE, width=2)
        self.pg.reg(rn, self.name, rb)
        return rn, (rb[1] + rb[3]) / 2

    def company(self, code, cname, rn, cy):
        logo_slot(self.pg, code, X0 + 16, cy, *self.slot, rn, f"{rn}LOGO")
        K.T(self.pg, (self.name_x, cy), cname, self.fs_name, 900, INK, f"{rn}名", rn, "lm", num=0)

    def bell(self, a, b, rn, cy):
        d, r = self.pg.d, self.r
        xa, xb = self.X(a), self.X(b)
        lx, rx = min(xa, xb), max(xa, xb)
        d.rounded_rectangle((lx, cy - 5, rx, cy + 5), 5, fill=BAR_MID)
        d.ellipse((xa - r, cy - r, xa + r, cy + r), fill=GREY)
        d.ellipse((xb - r, cy - r, xb + r, cy + r), fill=BLUE)
        self.pg.reg(f"{rn}鈴", rn, (lx - r, cy - r, rx + r, cy + r))
        # 值標：較小的一端寫在左外側、較大的一端寫在右外側（下降時藍點在左）
        left, right = ((a, SUB, 700), (b, BLUE_D, 900)) if b >= a else ((b, BLUE_D, 900), (a, SUB, 700))
        K.T(self.pg, (lx - r - 10, cy), f"{left[0]:.1f}", self.fs_val, left[2], left[1], f"{rn}左值", rn, "rm")
        K.T(self.pg, (rx + r + 10, cy), f"{right[0]:.1f}", self.fs_val, right[2], right[1], f"{rn}右值", rn, "lm")
        s, p = pct(a, b)
        K.T(self.pg, (self.PC, cy), s, self.fs_pct, 900, BLUE if p > 0 else SUB, f"{rn}漲", rn, "mm")

    def draw(self):
        pg = self.pg
        x0, y0, x1, y1 = self.box
        pg.reg(self.name, "page", self.box)
        y = self.draw_head(y0)
        n = len(self.rows)
        g = 10 if self.big else 8
        rh = self.row_h or (y1 - y - g * (n - 1)) / n
        recs = []
        for i, (c, cname) in enumerate(self.rows):
            rn, cy = self.row_frame(i, y + i * (rh + g), rh)
            self.company(c, cname, rn, cy)
            self.bell(sal(c, 2019), sal(c, 2021), rn, cy)
            s2, p2 = pct(ppl(c, 2019), ppl(c, 2021))
            col = BLUE_D if p2 > 0 else SUB
            if c in PPL_NOTE:
                K.T(pg, (self.NC, cy - 17), s2, self.fs_ppl, 700, col, f"{rn}人", rn, "mm")
                K.T(pg, (self.NC, cy + 21), PPL_NOTE[c], 30, 500, SUB, f"{rn}人註", rn, "mm", num=0)
            else:
                K.T(pg, (self.NC, cy), s2, self.fs_ppl, 700, col, f"{rn}人", rn, "mm")
            recs.append(dict(code=c, name=cname, salary_2019=round(sal(c, 2019), 1),
                             salary_2021=round(sal(c, 2021), 1), salary_chg=pct(sal(c, 2019), sal(c, 2021))[0],
                             people_2019=ppl(c, 2019), people_2021=ppl(c, 2021), people_chg=s2,
                             logo=("無（只寫名稱）" if logo_img(c) is None else str(LOGO_SRC[c].relative_to(K.REPO)
                                   if str(LOGO_SRC[c]).startswith(str(K.REPO)) else LOGO_SRC[c]))))
        return recs, y + n * rh + (n - 1) * g


# ---------------------------------------------------------------- 各頁
def p3_ic(pg):
    top = K.page_title(pg, "IC 設計前十名薪水", "非主管年薪中位數 2019→2021，依漲幅排（萬元）")
    recs, _ = Dumbbell(pg, (X0, top, X1, BODY_END), growth_order(IC10), big=False).draw()
    K.conclusion_bar(pg, "十家都漲，晶豪科漲最多", "人數九家增加，只有矽創略減")
    return recs


def p4_fd(pg):
    top = K.page_title(pg, "晶圓代工前五名＋設備商", "上下兩區口徑不同，不能直接比高低（萬元）")
    rows = growth_order(FD5)
    vs = [sal(c, y) for c, _ in rows for y in (2019, 2021)]
    vr = (min(vs), max(vs))
    up = Dumbbell(pg, (X0, top, X1, top + 488), rows, big=True, name="代工", head_text="晶圓代工",
                  vrange=vr)
    recs, _ = up.draw()
    # 下區：設備商（外商在台子公司）
    y0 = top + 488 + 24
    box = (X0, y0, X1, BODY_END)
    pg.reg("設備", "page", box)
    b = K.T(pg, (X0 + 4, y0 + 20), "設備商 5 家：在台平均年薪", 32, 900, BLUE_D, "設備區名", "設備", "lm", num=0)
    lx = b[2] + 28
    for k, (yr, col) in enumerate(((2024, GREY), (2025, BLUE))):
        pg.d.ellipse((lx, y0 + 6, lx + 28, y0 + 34), fill=col)
        pg.reg(f"設備圖例點{k}", "設備", (lx, y0 + 6, lx + 28, y0 + 34))
        bb = K.T(pg, (lx + 38, y0 + 20), str(yr), 30, 700, SUB, f"設備圖例{k}", "設備", "lm", num=0)
        lx = bb[2] + 26
    K.T(pg, (X0 + 4, y0 + 64), "比薪水平台統計（網友填報），非證交所申報", 30, 500, SUB, "設備口徑", "設備", "lm",
        num=0)
    lo = Dumbbell(pg, box, [(v["code"], v["name"]) for v in VENDOR], big=True, name="設備", vrange=vr)
    lo.name = "設備"
    asml = VENDOR[0]
    ry = y0 + 96
    rh = 86
    rn, cy = lo.row_frame(0, ry, rh)
    lo.company(asml["code"], asml["name"], rn, cy - 0)
    lo.bell(asml["v0"], asml["v1"], rn, cy)
    # 其餘四家：一列四格，LOGO＋「查無」
    gy = ry + rh + 10
    gh = BODY_END - gy
    cw = (X1 - X0 - 3 * 10) / 4
    vend = []
    for k, v in enumerate(VENDOR[1:]):
        cb = (X0 + k * (cw + 10), gy, X0 + k * (cw + 10) + cw, gy + gh)
        cn = f"設備格{k}"
        pg.d.rounded_rectangle(cb, 16, fill=WHITE, outline=LINE, width=2)
        pg.reg(cn, "設備", cb)
        cy2 = gy + gh * 0.36
        if not logo_slot(pg, v["code"], cb[0] + 16, cy2, cw - 32, 44, cn, f"{cn}LOGO"):
            K.T(pg, ((cb[0] + cb[2]) / 2, cy2), v["name"], 30, 900, INK, f"{cn}名", cn, "mm", num=0)
        K.T(pg, ((cb[0] + cb[2]) / 2, gy + gh * 0.76), f"{v['name']} 查無", 30, 700, SUB, f"{cn}查無", cn, "mm",
            num=0)
        vend.append(dict(code=v["code"], name=v["name"], value="查無"))
    vend.insert(0, dict(code="ASML", name="艾司摩爾", values={asml["y0"]: asml["v0"], asml["y1"]: asml["v1"]},
                        unit="萬元，在台平均年薪，比薪水平台"))
    K.conclusion_bar(pg, "代工薪水穩漲，台積電人數多兩成", "設備商在台薪資只查到艾司摩爾")
    return dict(foundry=recs, vendors=vend)


def p5_sys(pg):
    top = K.page_title(pg, "系統廠前五名薪水", "非主管年薪中位數 2019→2021，依漲幅排（萬元）")
    recs, _ = Dumbbell(pg, (X0, top, X1, BODY_END), growth_order(SYS5), big=True).draw()
    K.conclusion_bar(pg, "人多請了，薪水卻沒跟上", "廣達、緯創人數多 3 成，薪水持平")
    return recs


PAGES = [("2_shift.jpg", V5.p2_shift, False), ("3_ic_design.jpg", p3_ic, True),
         ("4_foundry_vendor.jpg", p4_fd, True), ("5_system.jpg", p5_sys, True), ("6_next.jpg", V5.p6_next, False)]


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    LOGO_OUT.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(HERE / "cover_v18" / "ep1_cover.jpg", OUT / "1_cover.jpg")
    report = {"1_cover.jpg": "複製 research/cover_v18/ep1_cover.jpg（封面階段圖塊不是公司 LOGO，不改）",
              "logo_rule": "LOGO 不畫框：白底由外緣轉透明、等比放進固定槽（10 家頁 118×40、5 家頁 132×50）、垂直置中",
              "no_logo": NO_LOGO}
    paths = [OUT / "1_cover.jpg"]
    base = K.MAX_NUMS
    for i, (fn, fx, chart) in enumerate(PAGES, start=2):
        pg = K.new_page(i, TOTAL, ep=EP)
        K.MAX_NUMS = 80 if chart else base
        rec = fx(pg)
        nums, minf = K.save(pg, OUT / fn)
        K.MAX_NUMS = base
        report[fn] = dict(overlap=0, numbers=nums, min_font=minf, num_limit=("放寬（啞鈴圖）" if chart else base))
        if rec:
            report[fn]["rows"] = rec
        print(f"{fn}：audit 通過（重疊 0）、數字 {nums} 個、最小字 {minf}")
        paths.append(OUT / fn)
    K.contact_sheet(paths, OUT / "contact_sheet.jpg", cols=3)
    (OUT / "overlap_report.json").write_text(json.dumps(report, ensure_ascii=False, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
