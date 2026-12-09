"""第 1 篇完整貼文 v7：近年台灣科技發展 EP1 中美貿易（Andy 12-09 看 v6 後指示）。
Andy 指示（v6 → v7）：
  ① 補 LOGO：義隆電子 2458 用 logo_user/2458_elan_andy.png（白底，去白底直接貼）；
     新唐 4919 用 logo_user/4919_nuvoton_andy.png（白底大留白，先裁到內容再去白底）。所有 LOGO 不加框。
  ② 每個排名頁「最上面以最高薪水排序」：一律依 2021 年非主管薪資中位數由高到低排（不是漲幅）。
  ③ 晶圓代工改「前 10 名」；外商設備商拿掉，改「台廠設備前 10 名」，拆成兩頁。
  ④ 系統廠改前 10 名。
  ⑤ 每個排名頁最底下加「為什麼漲這麼多」：挑漲幅最大的 3 家，一句事實句（來源見 ep1_v5_data.md 第八節）。
     原本的結論條換成這個備註框（同樣淺藍底＋左側藍豎條，放在頁面最底）。
  ⑥ 啞鈴圖數值標籤與漲幅欄之間至少 24px：版面計算保證，畫完再逐列量一次，不足就停（raise）。
頁序（7 張）：1 封面（cover_v18 原檔）→ 2 訂單轉移（沿用 v5）→ 3 IC 設計前十名 → 4 晶圓代工前十名
           → 5 台廠設備前十名 → 6 系統廠前十名 → 7 懸念接 EP2（沿用 v5）。
名單：2019 年營收前 10（data/revenue_monthly 2019 年 12 個月加總），且整理檔有 2019、2021 薪資；
      例外：力積電 2019 年未上市櫃、無申報，但 Andy 列為候選，畫 2021 單點、漲幅欄寫「未上市」。
資料：公開資訊觀測站 t100sb15 非主管全時員工薪資中位數與人數，
      整理檔 docs/marketing/channels/tc/data/nonmgr_salary_tech_2019_2025.csv。
共用元件 inner_v3_kit、inner_v5_ep1、inner_v6_ep1（只 import 函式，皆不改）。
執行：python3 social/tc/queue/20261209_talent_series/research/inner_v7_ep1.py
"""
from __future__ import annotations

import csv
import json
import shutil
from pathlib import Path

from PIL import Image

import inner_v3_kit as K
from inner_v3_kit import BLUE, BLUE_D, BLUE_L, GREY, INK, LINE, SUB, WHITE
import inner_v5_ep1 as V5
from inner_v6_ep1 import white_to_alpha

HERE = Path(__file__).resolve().parent
SER = HERE.parent
OUT = SER / "ep1_v7"
CSV = K.REPO / "docs" / "marketing" / "channels" / "tc" / "data" / "nonmgr_salary_tech_2019_2025.csv"
TOTAL, EP = 7, 1
X0, X1 = K.X0, K.X1
BAR_MID = (163, 196, 247)
MIN_GAP = 24            # 數值標籤 ↔ 漲幅欄最小間距（Andy 紅框）
CHART_END = 1074        # 啞鈴圖底
NOTE_BOX = (X0, 1098, X1, K.SAFE_BOTTOM)   # 「為什麼漲這麼多」框

# 名單（依 2019 營收排；畫圖時改依 2021 薪資由高到低）
IC10 = [("2454", "聯發科"), ("3034", "聯詠"), ("2379", "瑞昱"), ("8299", "群聯"), ("8016", "矽創"),
        ("3006", "晶豪科"), ("3443", "創意"), ("4919", "新唐"), ("2458", "義隆電子"), ("4961", "天鈺")]
FD10 = [("2330", "台積電"), ("2303", "聯電"), ("5347", "世界先進"), ("6770", "力積電"), ("3105", "穩懋"),
        ("3707", "漢磊"), ("3016", "嘉晶"), ("2455", "全新"), ("8086", "宏捷科"), ("2342", "茂矽")]
EQ10 = [("6196", "帆宣"), ("2404", "漢唐"), ("6139", "亞翔"), ("5536", "聖暉"), ("3413", "京鼎"),
        ("2467", "志聖"), ("5443", "均豪"), ("3583", "辛耘"), ("3680", "家登"), ("3131", "弘塑")]
SYS10 = [("2317", "鴻海"), ("4938", "和碩"), ("2382", "廣達"), ("2324", "仁寶"), ("3231", "緯創"),
         ("2356", "英業達"), ("2357", "華碩"), ("2353", "宏碁"), ("6669", "緯穎"), ("2377", "微星")]

# 「為什麼漲這麼多」：該頁漲幅前三名，一句事實句（來源見 ep1_v5_data.md 第八節、post.md 首則留言）
WHY = {
    "ic": [("晶豪科", "2021 營收年增 56%"),
           ("矽創", "2021 驅動 IC 缺貨漲價，營收年增 61%"),
           ("瑞昱", "2021 營收 1,055 億元，年增 36%")],
    "fd": [("全新", "2021 營收年增 36%"),
           ("世界先進", "2021 營收年增 33%，稅後純益 118 億元"),
           ("嘉晶", "2021 營收年增 25%")],
    "eq": [("家登", "2021 營收年增 24%"),
           ("弘塑", "2021 營收年增 47%"),
           ("京鼎", "2021 營收年增 23%")],
    "sys": [("宏碁", "2021 獲利 11 年新高，營收年增 15%"),
            ("微星", "2021 營收、獲利創新高，營收年增 38%"),
            ("華碩", "2021 營收年增 30%")],
}

# ---------------------------------------------------------------- LOGO（不加框）
R = K.REPO
V6L = SER / "ep1_v6" / "logos"          # v6 已由 SVG 轉好的透明 PNG（只讀）
LOGO_SRC = {
    "2454": R / "data/logos/hd/2454_commons1.png", "3034": R / "data/logos/3034.png",
    "2379": R / "data/logos/hd/2379_official.png", "8299": R / "data/logos/8299.png",
    "8016": R / "data/logos/8016.png", "3006": R / "data/logos/3006.png", "3443": R / "data/logos/3443.png",
    "4961": R / "data/logos/4961.png",
    "4919": SER / "logo_user/4919_nuvoton_andy.png", "2458": SER / "logo_user/2458_elan_andy.png",
    "2330": R / "data/logos/hd/2330_commons2.png", "2303": V6L / "2303.png", "5347": V6L / "5347.png",
    "6770": R / "data/logos/6770.png", "3105": R / "data/logos/3105.png", "3707": R / "data/logos/3707.png",
    "3016": R / "data/logos/3016.png", "8086": R / "data/logos/8086.png",
    "6196": R / "data/logos/6196.png", "2404": R / "data/logos/hd/2404_official.png",
    "6139": R / "data/logos/6139.png", "5536": R / "data/logos/5536.png", "2467": R / "data/logos/2467.png",
    "3583": R / "data/logos/3583.png", "3680": R / "data/logos/3680.png", "3131": R / "data/logos/3131.png",
    "2317": V6L / "2317.png", "4938": V6L / "4938.png", "2382": V6L / "2382.png",
    "2324": R / "site/articles/logos/2324.png", "3231": SER / "logo_src/3231.png",
    "2356": R / "data/logos/2356.png", "2357": R / "data/logos/2357.png", "2353": R / "data/logos/2353.png",
    "6669": SER / "logo_src/6669.png", "2377": R / "data/logos/2377.png",
}
NO_LOGO = {
    "2455": "全新：repo 三個 LOGO 資料夾都沒有檔",
    "2342": "茂矽：data/logos/2342.png 是 64×64 小字標，縮放後字看不清",
    "3413": "京鼎：repo 三個 LOGO 資料夾都沒有檔",
    "5443": "均豪：data/logos/5443.png 只有 16×16，放大糊掉",
}
CROP_FIRST = {"4919"}      # 白底大留白：先裁到內容再去白底
FRAME_INSET = {"5536": 0.05, "2356": 0.12}   # favicon 自帶淺灰外框：四邊內縮切掉框（不加框）
_CACHE = {}


def crop_to_content(im, thr=236, pad=4):
    """裁掉四周近白（RGB 皆 ≥thr）留白，保留 pad px。"""
    from PIL import ImageChops
    r, g, b = im.convert("RGB").split()
    # 三色任一 < thr 就算內容
    m = ImageChops.lighter(ImageChops.lighter(*(c.point(lambda v: 255 if v < thr else 0) for c in (r, g)),),
                           b.point(lambda v: 255 if v < thr else 0))
    bb = m.getbbox()
    if not bb:
        return im
    x0, y0, x1, y1 = bb
    return im.crop((max(0, x0 - pad), max(0, y0 - pad), min(im.width, x1 + pad), min(im.height, y1 + pad)))


def logo_img(code):
    if code in _CACHE:
        return _CACHE[code]
    src = LOGO_SRC.get(code)
    im = None
    if code not in NO_LOGO and src is not None and src.exists():
        im = Image.open(src)
        if code in CROP_FIRST:
            im = crop_to_content(im)
        if code in FRAME_INSET:
            k = FRAME_INSET[code]
            w, h = im.size
            im = im.crop((round(w * k), round(h * k), round(w * (1 - k)), round(h * (1 - k))))
        im = white_to_alpha(im)
        bb = im.getchannel("A").point(lambda a: 255 if a > 8 else 0).getbbox()
        im = im.crop(bb) if bb else None
    _CACHE[code] = im
    return im


def logo_slot(pg, code, x, cy, sw, sh, parent, nm):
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
    return DATA[c][y][1] if y in DATA.get(c, {}) else None


def ppl(c, y):
    return DATA[c][y][0] if y in DATA.get(c, {}) else None


def pct(a, b):
    p = round((b / a - 1) * 100)
    return ("+" if p > 0 else "−" if p < 0 else "±") + f"{abs(p)}%", p


def by_2021(rows):
    return sorted(rows, key=lambda t: sal(t[0], 2021), reverse=True)


# ---------------------------------------------------------------- 啞鈴圖（10 列）
class Dumbbell:
    PC, NC = 846, 978          # 漲幅欄中心、人數欄中心

    def __init__(self, pg, box, rows, name="啞鈴"):
        self.pg, self.box, self.rows, self.name = pg, box, rows, name
        self.fs_name, self.fs_val, self.fs_pct, self.fs_ppl = 30, 30, 36, 30
        self.slot = (112, 38)
        self.r = 11
        self.name_x = X0 + 14 + self.slot[0] + 12
        self.name_end = self.name_x + max(K.tw(n, self.fs_name, 900) for _, n in rows)
        vals = [v for c, _ in rows for v in (sal(c, 2019), sal(c, 2021)) if v is not None]
        self.vmin, self.vmax = min(vals), max(vals)
        vw = max(K.tw(f"{v:.1f}", self.fs_val, 900) for v in vals)
        self.plot0 = self.name_end + 14 + vw + 10 + self.r
        self.pct_txt = {c: (pct(sal(c, 2019), sal(c, 2021)) if sal(c, 2019) else ("未上市", 0)) for c, _ in rows}
        half = max(K.tw(s, self.fs_pct, 900 if p else 700) for s, p in self.pct_txt.values()) / 2
        # 右值標籤最右緣 ≤ 漲幅欄最寬字左緣 − MIN_GAP − 4（多留 4px 吸收字形誤差）
        self.plot1 = self.PC - half - (MIN_GAP + 4) - vw - 10 - self.r
        self.gaps = []

    def X(self, v):
        return self.plot0 + (v - self.vmin) / (self.vmax - self.vmin) * (self.plot1 - self.plot0)

    def head(self, y):
        pg, d = self.pg, self.pg.d
        x = self.plot0 - 30
        for k, (yr, col) in enumerate(((2019, GREY), (2021, BLUE))):
            d.ellipse((x, y + 8, x + 28, y + 36), fill=col)
            pg.reg(f"{self.name}圖例點{k}", self.name, (x, y + 8, x + 28, y + 36))
            b = K.T(pg, (x + 38, y + 22), str(yr), 30, 700, SUB, f"{self.name}圖例{k}", self.name, "lm", num=0)
            x = b[2] + 26
        K.T(pg, (self.PC, y + 22), "薪資", 30, 700, SUB, f"{self.name}欄頭0", self.name, "mm", num=0)
        K.T(pg, (self.NC, y + 22), "人數", 30, 700, SUB, f"{self.name}欄頭1", self.name, "mm", num=0)
        return y + 50

    def draw(self):
        pg, d, r = self.pg, self.pg.d, self.r
        pg.reg(self.name, "page", self.box)
        y = self.head(self.box[1])
        n, g = len(self.rows), 6
        rh = (self.box[3] - y - g * (n - 1)) / n
        recs = []
        for i, (c, cname) in enumerate(self.rows):
            rb = (X0, y + i * (rh + g), X1, y + i * (rh + g) + rh)
            rn = f"{self.name}列{i}"
            d.rounded_rectangle(rb, 14, fill=WHITE, outline=LINE, width=2)
            pg.reg(rn, self.name, rb)
            cy = (rb[1] + rb[3]) / 2
            has_logo = logo_slot(pg, c, X0 + 14, cy, *self.slot, rn, f"{rn}LOGO")
            K.T(pg, (self.name_x, cy), cname, self.fs_name, 900, INK, f"{rn}名", rn, "lm", num=0)
            a, b = sal(c, 2019), sal(c, 2021)
            if a is None:            # 力積電：2019 未上市，只畫 2021 單點
                xb = self.X(b)
                d.ellipse((xb - r, cy - r, xb + r, cy + r), fill=BLUE)
                pg.reg(f"{rn}鈴", rn, (xb - r, cy - r, xb + r, cy + r))
                rbx = K.T(pg, (xb + r + 10, cy), f"{b:.1f}", self.fs_val, 900, BLUE_D, f"{rn}右值", rn, "lm")
            else:
                xa, xb = self.X(a), self.X(b)
                lx, rx = min(xa, xb), max(xa, xb)
                d.rounded_rectangle((lx, cy - 5, rx, cy + 5), 5, fill=BAR_MID)
                d.ellipse((xa - r, cy - r, xa + r, cy + r), fill=GREY)
                d.ellipse((xb - r, cy - r, xb + r, cy + r), fill=BLUE)
                pg.reg(f"{rn}鈴", rn, (lx - r, cy - r, rx + r, cy + r))
                lft, rgt = ((a, SUB, 700), (b, BLUE_D, 900)) if b >= a else ((b, BLUE_D, 900), (a, SUB, 700))
                K.T(pg, (lx - r - 10, cy), f"{lft[0]:.1f}", self.fs_val, lft[2], lft[1], f"{rn}左值", rn, "rm")
                rbx = K.T(pg, (rx + r + 10, cy), f"{rgt[0]:.1f}", self.fs_val, rgt[2], rgt[1], f"{rn}右值", rn, "lm")
            s, p = self.pct_txt[c]
            if a is None:
                pbx = K.T(pg, (self.PC, cy), s, 30, 700, SUB, f"{rn}漲", rn, "mm", num=0)
                K.T(pg, (self.NC, cy), "—", 30, 700, SUB, f"{rn}人", rn, "mm", num=0)
                s2 = "—"
            else:
                pbx = K.T(pg, (self.PC, cy), s, self.fs_pct, 900, BLUE if p > 0 else SUB, f"{rn}漲", rn, "mm")
                s2, p2 = pct(ppl(c, 2019), ppl(c, 2021))
                K.T(pg, (self.NC, cy), s2, self.fs_ppl, 700, BLUE_D if p2 > 0 else SUB, f"{rn}人", rn, "mm")
            gap = pbx[0] - rbx[2]
            self.gaps.append((cname, gap))
            if gap < MIN_GAP:
                raise SystemExit(f"{cname} 數值標籤與漲幅欄只差 {gap}px（< {MIN_GAP}）")
            src = LOGO_SRC.get(c)
            recs.append(dict(code=c, name=cname, salary_2019=a and round(a, 1), salary_2021=round(b, 1),
                             salary_chg=s, people_2019=ppl(c, 2019), people_2021=ppl(c, 2021), people_chg=s2,
                             label_gap_px=gap,
                             logo=(str(src.relative_to(K.REPO)) if has_logo else f"無：{NO_LOGO.get(c, '')}")))
        return recs, min(gp for _, gp in self.gaps)


def why_box(pg, items):
    """最底下的「為什麼漲這麼多」框（取代結論條）。"""
    x0, y0, x1, y1 = NOTE_BOX
    pg.d.rounded_rectangle(NOTE_BOX, 24, fill=BLUE_L)
    pg.reg("原因框", "page", NOTE_BOX)
    pg.d.rounded_rectangle((x0 + 28, y0 + 22, x0 + 36, y1 - 22), 4, fill=BLUE)
    pg.reg("原因豎條", "原因框", (x0 + 28, y0 + 22, x0 + 36, y1 - 22))
    tx = x0 + 60
    K.T(pg, (tx, y0 + 38), "為什麼漲這麼多？", 34, 900, INK, "原因標", "原因框", "lm", num=0)
    for k, (nm, txt) in enumerate(items):
        cy = y0 + 92 + k * 42
        b = K.T(pg, (tx, cy), f"{nm}：", 30, 900, BLUE_D, f"原因{k}名", "原因框", "lm", num=0)
        e = K.T(pg, (b[2] + 2, cy), txt, 30, 500, INK, f"原因{k}", "原因框", "lm")
        if e[2] > x1 - 20:
            raise SystemExit(f"原因句太長：{nm}{txt}")


def rank_page(title, rows, key, name):
    def fx(pg):
        top = K.page_title(pg, title, "非主管年薪中位數，依 2021 由高到低（萬元）")
        recs, mg = Dumbbell(pg, (X0, top, X1, CHART_END), by_2021(rows), name=name).draw()
        why_box(pg, WHY[key])
        return dict(rows=recs, min_label_gap_px=mg, why=WHY[key])
    return fx


PAGES = [
    ("2_shift.jpg", V5.p2_shift, False),
    ("3_ic_design.jpg", rank_page("IC 設計前十名薪水", IC10, "ic", "設計"), True),
    ("4_foundry.jpg", rank_page("晶圓代工前十名薪水", FD10, "fd", "代工"), True),
    ("5_equipment.jpg", rank_page("台廠設備前十名薪水", EQ10, "eq", "設備"), True),
    ("6_system.jpg", rank_page("系統廠前十名薪水", SYS10, "sys", "系統"), True),
    ("7_next.jpg", V5.p6_next, False),
]


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(HERE / "cover_v18" / "ep1_cover.jpg", OUT / "1_cover.jpg")
    report = {"1_cover.jpg": "複製 research/cover_v18/ep1_cover.jpg（不改）",
              "logo_rule": "LOGO 不畫框：白底由外緣轉透明（4919 先裁到內容）、等比放進 112×38 槽、垂直置中",
              "no_logo": NO_LOGO, "min_label_gap_rule_px": MIN_GAP}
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
            report[fn].update(rec)
        extra = f"、標籤↔漲幅最小 {rec['min_label_gap_px']:.0f}px" if rec else ""
        print(f"{fn}：audit 通過（重疊 0）、數字 {nums} 個、最小字 {minf}{extra}")
        paths.append(OUT / fn)
    K.contact_sheet(paths, OUT / "contact_sheet.jpg", cols=4)
    (OUT / "overlap_report.json").write_text(json.dumps(report, ensure_ascii=False, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
