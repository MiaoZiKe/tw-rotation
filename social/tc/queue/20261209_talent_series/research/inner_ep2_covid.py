"""近年台灣科技發展 EP2（疫情 2020→2021）完整貼文。照 EP1 v11 定案方式：
  啞鈴圖前十名（2020→2021 非主管薪資中位數，依漲幅排序）＋具體原因句、有公司就有 LOGO、單純發文。
  頁序（7 張，同 EP1 格局）：1 封面 → 2 訂單為何湧向台灣 → 3～6 四環節前十名 → 7 懸念接 EP3（GPT 問世）。
  名單沿用 EP1（2019 營收前十），方便兩篇對照。由 inner_v11_ep1.py 複製改期間（Y1=2020、Y2=2021）。
執行：python3 social/tc/queue/20261209_talent_series/research/inner_ep2_covid.py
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
OUT = K.REPO / "social" / "tc" / "queue" / "20261211_covid_ep2"
CSV = K.REPO / "docs" / "marketing" / "channels" / "tc" / "data" / "nonmgr_salary_tech_2019_2025.csv"
TOTAL, EP = 8, 2
X0, X1 = K.X0, K.X1
BAR_MID = (163, 196, 247)
Y1, Y2 = 2020, 2021             # EP2：疫情期只看 2020→2021
MIN_GAP = 24            # 數值標籤 ↔ 漲幅欄最小間距（Andy 紅框）
WHY_FS, WHY_LH, WHY_GAP = 30, 44, 4     # 原因句字級、行高、家與家間距（v10 縮）
WHY_HEAD = 64          # 原因框標題區高（v10 由 76 縮）

# 名單（依 2019 營收排；畫圖時改依 2021 薪資由高到低）
IC10 = [("2454", "聯發科"), ("3034", "聯詠"), ("2379", "瑞昱"), ("8299", "群聯"), ("8016", "矽創"),
        ("3006", "晶豪科"), ("3443", "創意"), ("4919", "新唐"), ("2458", "義隆電子"), ("4961", "天鈺"), ("3592", "瑞鼎")]
FD10 = [("2330", "台積電"), ("2303", "聯電"), ("5347", "世界先進"), ("3105", "穩懋"),
        ("3707", "漢磊"), ("3016", "嘉晶"), ("2455", "全新"), ("8086", "宏捷科"), ("3081", "聯亞"), ("2342", "茂矽")]
EQ10 = [("6196", "帆宣"), ("2404", "漢唐"), ("6139", "亞翔"), ("5536", "聖暉"), ("3413", "京鼎"),
        ("2467", "志聖"), ("5443", "均豪"), ("3583", "辛耘"), ("3680", "家登"), ("3131", "弘塑")]
SYS10 = [("2317", "鴻海"), ("4938", "和碩"), ("2382", "廣達"), ("2324", "仁寶"), ("3231", "緯創"),
         ("2356", "英業達"), ("2357", "華碩"), ("2353", "宏碁"), ("6669", "緯穎"), ("2377", "微星")]

# 「為什麼漲這麼多」：該頁漲幅最大且查得到原因的 3 家，「原因 → 結果」一句（來源見 ep1_v5_data.md 第九節）
WHY = {   # Andy 12-11：每家一行、缺貨要寫為何缺、要寫跟疫情的關係；來源見 post.md「原因句出處」
    "ic": [("晶豪科", "利基記憶體", "韓廠退出 DDR3 → 缺貨漲價，營收增 56%"),
           ("矽創", "驅動 IC", "遠距推升面板用量、8 吋產能不足 → 營收增 61%"),
           ("瑞昱", "網通晶片", "在家上班上課帶旺筆電與網通 → 營收增 36%"),
           ("聯發科", "手機晶片", "缺晶片漲價、5G 手機晶片熱賣 → 營收增 53%"),
           ("聯詠★", "面板驅動", "遠距筆電平板熱、驅動 IC 缺 → 營收增 69%"),
           ("天鈺★", "面板驅動", "遠距帶旺螢幕、驅動 IC 缺 → 營收增逾一倍"),
           ("瑞鼎★", "面板驅動", "面板缺貨 → 2021 EPS 65 元、均薪上市第一")],
    "fd": [("台積電", "晶圓代工", "缺晶片，產能滿到超過 100% → 酬勞 712 億"),
           ("聯電", "成熟製程", "遠距缺晶片、一年兩度漲價 → 營收增 20%"),
           ("世界先進", "8 吋代工", "8 吋產能被搶、缺貨漲價 → 純益增 87%"),
           ("漢磊", "功率元件", "缺晶片調價、碳化矽占比升 → 營收增 27%"),
           ("全新", "磊晶", "5G 手機功率放大器需求、產能吃緊 → 營收增 36%")],
    "eq": [("弘塑", "濕製程設備", "缺晶片，擴建先進封裝 → 營收增 47%"),
           ("志聖", "熱製程設備", "缺料，封裝與載板擴產 → 營收增 40%"),
           ("帆宣", "廠務工程", "缺晶片，晶圓廠擴產 → 營收增 37%"),
           ("辛耘", "濕製程設備", "缺晶片，半導體擴產 → 營收增 31%"),
           ("京鼎", "設備模組", "缺晶片，設備大廠拉貨 → 營收增 23%")],
    "sys": [("微星", "電競、顯卡", "宅在家打電動、挖礦搶顯卡 → 營收增 38%"),
            ("宏碁", "筆電", "宅經濟帶旺筆電 → 營收增 15%"),
            ("華碩", "電腦品牌", "遠距需求旺、缺料仍熱銷 → 營收增 30%"),
            ("鴻海", "代工龍頭", "遠距筆電、伺服器需求旺 → 營收 5.94 兆創新高"),
            ("廣達", "筆電代工", "遠距換機潮 → 筆電出貨 7,530 萬台增 26%")],
}
WHY_TITLE = {"ic": "疫情帶來什麼影響？　★＝面板驅動 IC"}
# Andy 12-11：IC 留前 8 名；代工留台積電、聯電、世界先進、漢磊＋全新；設備、系統挑疫情最受惠
PICK = {"ic": ["3006", "8016", "2379", "2454", "3034", "4961", "4919", "2458", "3592"],
        "fd": ["2330", "2303", "5347", "3707", "2455"],
        "eq": ["3131", "2467", "6196", "3583", "3413"],
        "sys": ["2377", "2353", "2357", "2317", "2382"]}
STAR = {"3034", "4961", "3592"}
LATE = {"3592": 2022}
DBG = None   # Andy 12-11：瑞鼎 2022 上市，畫 2022 單點

# ---------------------------------------------------------------- LOGO（不加框）
R = K.REPO
V6L = SER / "ep1_v6" / "logos"          # v6 已由 SVG 轉好的透明 PNG（只讀）
LOGO_SRC = {
    "2454": R / "data/logos/hd/2454_commons1.png", "3034": R / "data/logos/3034.png",
    "2379": R / "data/logos/hd/2379_official.png", "8299": R / "data/logos/8299.png",
    "8016": R / "data/logos/8016.png", "3006": R / "data/logos/3006.png", "3443": R / "data/logos/3443.png",
    "4961": R / "data/logos/4961.png", "3592": R / "data/logos/3592.png",
    "4919": SER / "logo_user/4919_nuvoton_andy.png", "2458": SER / "logo_user/2458_elan_andy.png",
    "2330": R / "data/logos/hd/2330_commons2.png", "2303": V6L / "2303.png", "5347": V6L / "5347.png",
    "6770": R / "data/logos/6770.png", "3105": R / "data/logos/3105.png", "3707": R / "data/logos/3707.png",
    "3016": R / "data/logos/3016.png", "8086": R / "data/logos/8086.png",
    "2455": SER / "logo_user/2455_vpec_andy.png", "3081": SER / "logo_user/3081_uigc_andy.png", "2342": SER / "logo_user/2342_mosel_andy.png",
    "3413": SER / "logo_user/3413_fiti_andy.png", "5443": SER / "logo_user/5443_gpm_andy.png",
    "6196": R / "data/logos/6196.png", "2404": R / "data/logos/hd/2404_official.png",
    "6139": R / "data/logos/6139.png", "5536": R / "data/logos/5536.png", "2467": R / "data/logos/2467.png",
    "3583": R / "data/logos/3583.png", "3680": R / "data/logos/3680.png", "3131": R / "data/logos/3131.png",
    "2317": V6L / "2317.png", "4938": V6L / "4938.png", "2382": V6L / "2382.png",
    "2324": R / "site/articles/logos/2324.png", "3231": SER / "logo_src/3231.png",
    "2356": R / "data/logos/2356.png", "2357": R / "data/logos/2357.png", "2353": R / "data/logos/2353.png",
    "6669": SER / "logo_src/6669.png", "2377": R / "data/logos/2377.png",
}
NO_LOGO = {}   # v9：聯亞改用 Andy 提供檔   # v8：全新、茂矽、京鼎、均豪改用 Andy 提供檔
CROP_FIRST = {"4919", "3413", "5443", "3081"}      # 白底大留白：先裁到內容再去白底
BG_THR = {"2455": 228, "2342": 228}         # 淡灰藍底（約 240,244,250）：以較低門檻由外緣去底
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
        im = white_to_alpha(im, thr=BG_THR.get(code, 236))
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
            if y in (2019, 2020, 2021, 2022) and r["med"]:
                out.setdefault(r["code"], {})[y] = (int(float(r["n"])), float(r["med"]) / 10)
    return out


DATA = load()


def sal(c, y):
    return DATA[c][y][1] if y in DATA.get(c, {}) else None


def ppl(c, y):
    return DATA[c][y][0] if y in DATA.get(c, {}) else None


def y2v(c):
    return sal(c, Y2) if sal(c, Y2) is not None else sal(c, LATE.get(c, Y2))


def pct(a, b):
    p = round((b / a - 1) * 100)
    return ("+" if p > 0 else "−" if p < 0 else "±") + f"{abs(p)}%", p


def by_growth(rows):
    """依 Y1→Y2 薪資漲幅由高到低。"""
    return sorted(rows, key=lambda t: (sal(t[0], Y1) is None,
                                       -(sal(t[0], Y2) / sal(t[0], Y1)) if sal(t[0], Y1) else 0))


# ---------------------------------------------------------------- 啞鈴圖（10 列）
class Dumbbell:
    PC, NC = 836, 962          # 漲幅欄中心、人數欄中心

    def __init__(self, pg, box, rows, name="啞鈴"):
        self.pg, self.box, self.rows, self.name = pg, box, rows, name
        self.fs_name, self.fs_val, self.fs_pct, self.fs_ppl = 30, 30, 36, 30
        self.slot = (112, 38)
        self.r = 11
        self.name_x = X0 + 14 + self.slot[0] + 12
        self.name_end = self.name_x + max(K.tw(n, self.fs_name, 900) for _, n in rows)
        vals = [v for c, _ in rows for v in (sal(c, Y1), y2v(c)) if v is not None]
        self.vmin, self.vmax = min(vals), max(vals)
        vw = max(K.tw(f"{v:.1f}", self.fs_val, 900) for v in vals)
        self.plot0 = self.name_end + 14 + vw + 10 + self.r
        self.pct_txt = {c: (pct(sal(c, Y1), sal(c, Y2)) if sal(c, Y1) else (f"{LATE.get(c, 2022)} 上市", 0)) for c, _ in rows}
        half = max(K.tw(s, self.fs_pct, 900 if p else 700) for s, p in self.pct_txt.values()) / 2
        # 右值標籤最右緣 ≤ 漲幅欄最寬字左緣 − MIN_GAP − 4（多留 4px 吸收字形誤差）
        self.plot1 = self.PC - half - (MIN_GAP + 4) - vw - 10 - self.r
        self.gaps = []

    def X(self, v):
        return self.plot0 + (v - self.vmin) / (self.vmax - self.vmin) * (self.plot1 - self.plot0)

    def head(self, y):
        pg, d = self.pg, self.pg.d
        x = self.plot0 - 30
        for k, (yr, col) in enumerate(((Y1, GREY), (Y2, BLUE))):
            d.ellipse((x, y + 8, x + 28, y + 36), fill=col)
            pg.reg(f"{self.name}圖例點{k}", self.name, (x, y + 8, x + 28, y + 36))
            b = K.T(pg, (x + 38, y + 22), str(yr), 30, 700, SUB, f"{self.name}圖例{k}", self.name, "lm", num=0)
            x = b[2] + 26
        if any(c in LATE for c, _ in self.rows):     # 美編必修：空心點＝2022 要進圖例
            d.ellipse((x, y + 8, x + 28, y + 36), fill=WHITE, outline=BLUE, width=5)
            pg.reg(f"{self.name}圖例點2", self.name, (x, y + 8, x + 28, y + 36))
            K.T(pg, (x + 38, y + 22), "2022", 30, 700, SUB, f"{self.name}圖例2", self.name, "lm", num=0)
        K.T(pg, (self.PC, y + 22), "薪資", 30, 700, SUB, f"{self.name}欄頭0", self.name, "mm", num=0)
        K.T(pg, (self.NC, y + 22), "人數", 30, 700, SUB, f"{self.name}欄頭1", self.name, "mm", num=0)
        return y + 50

    def draw(self):
        pg, d, r = self.pg, self.pg.d, self.r
        pg.reg(self.name, "page", self.box)
        y = self.head(self.box[1])
        n, g = len(self.rows), 4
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
            a, b = sal(c, Y1), y2v(c)
            if a is None:            # 力積電：2019 未上市，只畫 2021 單點
                xb = self.X(b)
                d.ellipse((xb - r, cy - r, xb + r, cy + r), fill=WHITE, outline=BLUE, width=5)   # 空心＝2022 值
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
                s2, p2 = pct(ppl(c, Y1), ppl(c, Y2))
                K.T(pg, (self.NC, cy), s2, self.fs_ppl, 700, BLUE_D if p2 > 0 else SUB, f"{rn}人", rn, "mm")
            gap = pbx[0] - rbx[2]
            self.gaps.append((cname, gap))
            if gap < MIN_GAP:
                raise SystemExit(f"{cname} 數值標籤與漲幅欄只差 {gap}px（< {MIN_GAP}）")
            src = LOGO_SRC.get(c)
            recs.append(dict(code=c, name=cname, salary_y1=a and round(a, 1), salary_y2=round(b, 1),
                             salary_chg=s, people_y1=ppl(c, Y1), people_y2=ppl(c, Y2), people_chg=s2,
                             label_gap_px=gap,
                             logo=(str(src.relative_to(K.REPO)) if has_logo else f"無：{NO_LOGO.get(c, '')}")))
        return recs, min(gp for _, gp in self.gaps)


def why_lines(items):
    """每家拆行：第一行接在「名：」後，超寬就折到第二行（縮排對齊句首）。"""
    tx = X0 + 60
    out = []
    for nm, biz, txt in items:
        lab = f"{nm}（{biz}）："
        x_txt = tx + K.tw(lab, WHY_FS, 900) + 2
        lim = X1 - 28
        lines, cur = [], ""
        for ch in txt:
            if x_txt + K.tw(cur + ch, WHY_FS, 500) > lim:
                lines.append(cur); cur = ch
            else:
                cur += ch
        lines.append(cur)
        if len(lines) > 1:
            raise SystemExit(f"原因句超過一行（Andy 12-11 要一排）：{nm}{txt}")
        if len(lines) == 2:     # 折兩行時改在最後一個放得下的「，」後斷行，避免第二行只剩幾個字
            for k in range(len(txt) - 1, 0, -1):
                if (txt[k - 1] in "，、" or txt[k] == "→") and x_txt + K.tw(txt[:k], WHY_FS, 500) <= lim \
                        and x_txt + K.tw(txt[k:], WHY_FS, 500) <= lim:
                    lines = [txt[:k], txt[k:]]
                    break
            else:
                raise SystemExit(f"找不到「，、→」可斷行處（避免斷在數字或詞中間）：{nm}{txt}")
        if len(lines) > 2:
            raise SystemExit(f"原因句超過兩行：{nm}{txt}")
        out.append((lab, x_txt, lines))
    return out


def why_height(items):
    return WHY_HEAD + sum(len(l) for _, _, l in why_lines(items)) * WHY_LH + WHY_GAP * (len(items) - 1) + 20


def note_box(items):
    return (X0, K.SAFE_BOTTOM - why_height(items), X1, K.SAFE_BOTTOM)


def why_box(pg, items):
    """最底下的「為什麼漲這麼多」框：原因 → 結果，各家可折兩行。"""
    NB = note_box(items)
    x0, y0, x1, y1 = NB
    pg.d.rounded_rectangle(NB, 24, fill=BLUE_L)
    pg.reg("原因框", "page", NB)
    pg.d.rounded_rectangle((x0 + 28, y0 + 22, x0 + 36, y1 - 22), 4, fill=BLUE)
    pg.reg("原因豎條", "原因框", (x0 + 28, y0 + 22, x0 + 36, y1 - 22))
    tx = x0 + 60
    K.T(pg, (tx, y0 + 36), WHY_TITLE.get(why_box.key, "疫情帶來什麼影響？"), 34, 900, INK, "原因標", "原因框", "lm", num=0)
    cy = y0 + WHY_HEAD + WHY_LH / 2
    for k, (lab, x_txt, lines) in enumerate(why_lines(items)):
        K.T(pg, (tx, cy), lab, WHY_FS, 900, BLUE_D, f"原因{k}名", "原因框", "lm", num=0)
        for m, ln in enumerate(lines):
            e = K.T(pg, (x_txt, cy), ln, WHY_FS, 500, INK, f"原因{k}行{m}", "原因框", "lm")
            if e[2] > x1 - 20:
                raise SystemExit(f"原因句超出框：{ln}")
            cy += WHY_LH
        cy += WHY_GAP


SEG_SUB = {}   # EP3 起：各環節副標改含「N 家合計」整體口徑（Andy 12-11）；空＝沿用舊副標


def rank_page(title, rows, key, name):
    def fx(pg):
        top = K.page_title(pg, title, SEG_SUB.get(key) or f"非主管年薪中位數 {Y1}→{Y2}（萬元）")
        rows2 = [(c, n + ("★" if c in STAR else "")) for c, n in rows if c in PICK[key]]
        recs, mg = Dumbbell(pg, (X0, top, X1, note_box(WHY[key])[1] - 24), by_growth(rows2), name=name).draw()
        why_box.key = key
        why_box(pg, WHY[key])
        return dict(rows=recs, min_label_gap_px=mg, why=WHY[key])
    return fx


def unwrap(ring):
    """跨國際換日線的環：沿邊界逐點接續經度（不跳 360），再加一份 −360 副本補回換日線另一側。
    12-11 教訓：不可整塊依正負號搬移，否則亞非歐大陸的西非、西歐會被搬錯（印度因此漏畫）。"""
    out, off = [], 0
    for k, (lo, la) in enumerate(ring):
        if k and lo + off - out[-1][0] > 180:
            off -= 360
        elif k and lo + off - out[-1][0] < -180:
            off += 360
        out.append((lo + off, la))
    if not any(abs(p[0] - q[0]) > 180 for p, q in zip(ring, ring[1:])):
        return [out]
    return [out, [(lo - 360, la) for lo, la in out], [(lo + 360, la) for lo, la in out]]


def world_map(pg, box, name="地圖"):
    """Andy 12-11：上方改全球地圖，各地箭頭都指向台灣。點陣地圖（world-atlas 110m，Natural Earth 公有領域）。"""
    from PIL import ImageDraw
    x0, y0, x1, y1 = box
    pg.d.rounded_rectangle(box, 28, fill=K.BLUE_L)
    pg.reg(name, "page", box)
    L0, L1, A0, A1 = -180, 180, -58, 84     # Andy 12-11：地圖要完整（全經度）           # 經度、緯度範圍
    pad = 18
    mw, mh = x1 - x0 - 2 * pad, y1 - y0 - 2 * pad
    P = lambda lon, lat: (x0 + pad + (lon - L0) / (L1 - L0) * mw, y0 + pad + (A1 - lat) / (A1 - A0) * mh)
    mask = Image.new("L", (int(mw) + 2 * pad, int(mh) + 2 * pad), 0)
    md = ImageDraw.Draw(mask)
    for ring in json.load(open(HERE / "world_land_110m.json")):
        for rg in unwrap(ring):
            md.polygon([(P(lo, la)[0] - x0, P(lo, la)[1] - y0) for lo, la in rg], fill=255)
    # Andy 12-11：紅色＝疫情最嚴重地區（美、俄、巴西、墨西哥、印度；美聯社 2021-11 報導五國合占全球病歿約一半）
    red = Image.new("L", mask.size, 0)
    rdw = ImageDraw.Draw(red)
    for ring in json.load(open(HERE / "covid_hit5_110m.json")):
        for rg in unwrap(ring):
            rdw.polygon([(P(lo, la)[0] - x0, P(lo, la)[1] - y0) for lo, la in rg], fill=255)
    step, rd = 11, 3.6
    for yy in range(int(y0 + pad), int(y1 - pad), step):
        for xx in range(int(x0 + pad), int(x1 - pad), step):
            if mask.getpixel((xx - x0, yy - y0)):
                hot = red.getpixel((xx - x0, yy - y0))
                pg.d.ellipse((xx - rd, yy - rd, xx + rd, yy + rd), fill=(226, 74, 74) if hot else (178, 196, 222))
    tx, ty = P(121, 23.7)
    srcs = [("美國", -98, 38, -0.30), ("歐洲", 10, 48, -0.25), ("印度", 78, 21, -0.25), ("日本", 139, 37, 0.45)]
    for k, (nm, lo, la, bend) in enumerate(srcs):
        sx, sy = P(lo, la)
        dx, dy = tx - sx, ty - sy
        cx, cy = (sx + tx) / 2 - dy * bend, (sy + ty) / 2 + dx * bend
        pts = [((1 - u) ** 2 * sx + 2 * (1 - u) * u * cx + u * u * tx, (1 - u) ** 2 * sy + 2 * (1 - u) * u * cy + u * u * ty)
               for u in [i / 40 for i in range(41)]]
        cut = [p for p in pts if (p[0] - tx) ** 2 + (p[1] - ty) ** 2 > 40 ** 2]
        pg.d.line(cut, fill=K.ORANGE, width=7, joint="curve")
        ex, ey = cut[-1]; px, py = cut[-3]
        import math
        a = math.atan2(ey - py, ex - px)
        hd = [(ex + 22 * math.cos(a), ey + 22 * math.sin(a)),
              (ex + 14 * math.cos(a + 2.3), ey + 14 * math.sin(a + 2.3)),
              (ex + 14 * math.cos(a - 2.3), ey + 14 * math.sin(a - 2.3))]
        pg.d.polygon(hd, fill=K.ORANGE)
        pg.d.ellipse((sx - 9, sy - 9, sx + 9, sy + 9), fill=(150, 160, 175))
        lab_anchor = {"美國": "mt", "歐洲": "mt", "印度": "rm", "日本": "mb"}[nm]
        oy = {"mb": -14, "lb": -12, "mt": 14, "rm": 0}[lab_anchor]
        ox = {"lb": 12, "rm": -16}.get(lab_anchor, 0)
        lx, ly = sx + ox, sy + oy
        w = K.tw(nm + " 封城", 30, 900)
        bx = {"m": lx - w / 2, "r": lx - w, "l": lx}[lab_anchor[0]]
        by = {"t": ly, "b": ly - 40, "m": ly - 20}[lab_anchor[1]]
        pg.d.rounded_rectangle((bx - 8, by - 2, bx + w + 8, by + 40), 10, fill=(255, 255, 255))
        K.T(pg, (lx, ly), nm + " 封城", 30, 900, INK, f"{name}源{k}", name, lab_anchor, num=0)
    # Andy 12-11：台灣不能被圓點蓋住 → 畫出台灣島形（放大 2.4 倍示意）＋外圈空心環
    TW = [(121.0, 25.3), (121.6, 25.3), (122.0, 25.0), (121.9, 24.6), (121.6, 24.0), (121.4, 23.1), (120.9, 22.3),
          (120.7, 21.9), (120.6, 22.5), (120.2, 23.0), (120.1, 23.6), (120.4, 24.4), (120.8, 24.9)]
    kx = mw / (L1 - L0) * 2.4
    isl = [(tx + (lo - 121.0) * kx, ty - (la - 23.6) * kx) for lo, la in TW]
    pg.d.ellipse((tx - 30, ty - 30, tx + 30, ty + 30), fill=WHITE, outline=BLUE, width=4)
    pg.d.polygon(isl, fill=BLUE)
    pg.reg(f"{name}台灣點", name, (tx - 30, ty - 30, tx + 30, ty + 30))
    tb = (tx - 98, ty + 40, tx + 98, ty + 92)
    pg.d.rounded_rectangle(tb, 14, fill=BLUE)
    pg.reg(f"{name}台灣框", name, tb)
    K.T(pg, ((tb[0] + tb[2]) / 2, (tb[1] + tb[3]) / 2), "台灣照常出貨", 30, 900, WHITE, f"{name}台灣字", f"{name}台灣框", "mm", num=0)
    # 左下：訂單是什麼（筆電、網通、晶片）
    K.T(pg, (x0 + 30, y1 - 62), "訂單湧進：", 32, 900, BLUE_D, f"{name}品標", name, "lm", num=0)
    cx0 = x0 + 30 + K.tw("訂單湧進：", 32, 900) + 8
    for k, (ic, lab) in enumerate((("laptop", "筆電"), ("router", "網通"), ("chip", "晶片"))):
        w = 56 + 12 + K.tw(lab, 30, 900) + 20
        cb = (cx0, y1 - 96, cx0 + w, y1 - 28)
        pg.d.rounded_rectangle(cb, 16, fill=WHITE, outline=LINE, width=2)
        pg.reg(f"產品{k}", name, cb)
        draw_icon(pg, ic, cx0 + 12, y1 - 90, 56, f"產品{k}")
        K.T(pg, (cx0 + 12 + 56 + 10, (cb[1] + cb[3]) / 2), lab, 30, 900, INK, f"產品{k}字", f"產品{k}", "lm", num=0)
        cx0 = cb[2] + 12
    lg = (cx0 + 14, y1 - 62)
    pg.d.ellipse((lg[0], lg[1] - 9, lg[0] + 18, lg[1] + 9), fill=(226, 74, 74))
    pg.reg(f"{name}圖例點", name, (lg[0], lg[1] - 9, lg[0] + 18, lg[1] + 9))
    K.T(pg, (lg[0] + 28, lg[1]), "疫情最嚴重", 30, 900, (200, 50, 50), f"{name}圖例", name, "lm", num=0)


def export_line(pg, box, name="出口"):
    """Andy 12-11：曲線圖要有 X、Y 軸，最新一點換色（橘）。"""
    x0, y0, x1, y1 = box
    pg.reg(name, "page", box)
    yrs = ["2018", "2019", "2020", "2021"]
    vals = [3340.2, 3293.4, 3452.8, 4464.5]
    txt = ["3,340", "3,293", "3,453", "4,465"]
    lo, hi = 3000, 4800
    ticks = [3000, 3600, 4200, 4800]
    px0, px1, py0, py1 = x0 + 110, x1 - 60, y0 + 60, y1 - 64
    Y = lambda v: py1 - (v - lo) / (hi - lo) * (py1 - py0)
    Xs = [px0 + 50 + i * (px1 - px0 - 100) / 3 for i in range(4)]
    for t in ticks:
        yy = Y(t)
        pg.d.line((px0, yy, px1, yy), fill=LINE, width=2)
        K.T(pg, (px0 - 14, yy), f"{t:,}", 30, 700, SUB, f"{name}Y{t}", name, "rm")
    pg.d.line((px0, py0 - 10, px0, py1), fill=SUB, width=3)          # Y 軸
    pg.d.line((px0, py1, px1 + 10, py1), fill=SUB, width=3)          # X 軸
    for i, yr in enumerate(yrs):
        pg.d.line((Xs[i], py1, Xs[i], py1 + 10), fill=SUB, width=3)
        K.T(pg, (Xs[i], py1 + 18), yr, 32, 900, K.ORANGE_D if i == 3 else SUB, f"{name}X{i}", name, "mt", num=0)
    pts = [(Xs[i], Y(v)) for i, v in enumerate(vals)]
    pg.d.line(pts[:3], fill=BLUE, width=7, joint="curve")
    pg.d.line(pts[2:], fill=K.ORANGE, width=7)
    for i, (xx, yy) in enumerate(pts):
        last = i == 3
        r = 15 if last else 11
        pg.d.ellipse((xx - r, yy - r, xx + r, yy + r), fill=K.ORANGE if last else BLUE, outline=WHITE, width=4)
        pg.reg(f"{name}點{i}", name, (xx - r, yy - r, xx + r, yy + r))
        K.T(pg, (xx, yy - r - 12), txt[i], 40 if last else 34, 900, K.ORANGE_D if last else BLUE_D, f"{name}值{i}", name, "ms")


def p2_shift(pg):
    """Andy 12-11 二退：上方改全球地圖、各地箭頭指向台灣；下方出口從 2018 算起。"""
    top = K.page_title(pg, "訂單為何湧向台灣？", "2020 疫情，各國封城、遠距上班上課")
    world_map(pg, (X0, top, X1, top + 440))
    # Andy 12-11：下方改曲線圖，2018 起
    y0 = top + 468
    K.T(pg, (X0, y0 + 20), "台灣全年出口（億美元）", 30, 900, INK, "出口標", "page", "lm", num=0)
    K.T(pg, (X1, y0 + 20), "2021 年 +29.4%，當時新高", 30, 900, K.ORANGE_D, "出口註", "page", "rm", num=0)
    export_line(pg, (X0, y0 + 56, X1, K.BODY_END))
    K.conclusion_bar(pg, "台灣工廠沒停，筆電、晶片訂單湧進來", "訂單太多，工廠開始大量找人")


def draw_icon(pg, kind, x, y, sz, parent):
    """Andy 12-11：數字卡右上補對應圖示（向量手繪，藍＋橘）。"""
    from PIL import ImageDraw
    X, Y, SZ = x, y, sz
    can = Image.new("RGBA", (120, 120), (0, 0, 0, 0))
    d, O = ImageDraw.Draw(can), K.ORANGE_D
    x, y, sz = 18, 18, 84
    if kind == "people":        # 三個人頭＋橘色驚嘆號：人才缺口
        for k, (cx, r) in enumerate(((x + 18, 10), (x + 46, 13), (x + 74, 10))):
            cy = y + 30 if k != 1 else y + 24
            d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=BLUE)
            d.pieslice((cx - r * 1.9, cy + r + 2, cx + r * 1.9, cy + r * 4.6), 180, 360, fill=BLUE)
        d.ellipse((x + sz - 26, y - 4, x + sz + 2, y + 24), fill=O)
        d.rectangle((x + sz - 14, y + 1, x + sz - 10, y + 13), fill=WHITE)
        d.rectangle((x + sz - 14, y + 16, x + sz - 10, y + 19), fill=WHITE)
    elif kind == "factory":     # 廠房＋煙囪：科學園區
        d.polygon([(x, y + sz), (x, y + 40), (x + 26, y + 54), (x + 26, y + 40), (x + 52, y + 54), (x + 52, y + 20),
                   (x + 66, y + 20), (x + 66, y + 6), (x + 78, y + 6), (x + 78, y + sz)], fill=BLUE)
        for k in range(3):
            d.rectangle((x + 8 + k * 22, y + 64, x + 20 + k * 22, y + 74), fill=WHITE)
        d.ellipse((x + 62, y - 12, x + 84, y + 4), fill=O)
    elif kind == "laptop":      # 筆電：螢幕＋底座
        d.rounded_rectangle((x + 10, y + 10, x + 74, y + 56), 6, fill=BLUE)
        d.rectangle((x + 16, y + 16, x + 68, y + 50), fill=WHITE)
        d.polygon([(x, y + 62), (x + 84, y + 62), (x + 78, y + 72), (x + 6, y + 72)], fill=BLUE)
        d.rectangle((x + 34, y + 62, x + 50, y + 65), fill=O)
    elif kind == "router":      # 網通：分享器＋兩支天線＋訊號
        d.rounded_rectangle((x + 4, y + 44, x + 80, y + 72), 8, fill=BLUE)
        d.line((x + 18, y + 44, x + 12, y + 16), fill=BLUE, width=6)
        d.line((x + 66, y + 44, x + 72, y + 16), fill=BLUE, width=6)
        for k in range(3):
            d.ellipse((x + 22 + k * 16, y + 55, x + 30 + k * 16, y + 63), fill=O)
        d.arc((x + 28, y + 6, x + 56, y + 34), 200, 340, fill=O, width=5)
        d.arc((x + 20, y - 4, x + 64, y + 40), 205, 335, fill=O, width=5)
    elif kind == "chip":        # 晶片：方塊＋四邊接腳
        d.rounded_rectangle((x + 18, y + 18, x + 66, y + 66), 6, fill=BLUE)
        d.rounded_rectangle((x + 30, y + 30, x + 54, y + 54), 4, fill=O)
        for k in range(4):
            q = x + 24 + k * 12
            d.rectangle((q, y + 6, q + 5, y + 18), fill=BLUE); d.rectangle((q, y + 66, q + 5, y + 78), fill=BLUE)
            d.rectangle((x + 6, q, x + 18, q + 5), fill=BLUE); d.rectangle((x + 66, q, x + 78, q + 5), fill=BLUE)
    elif kind == "lockdown":    # 封城：灰色廠房＋紅色禁止符號
        g = (150, 160, 175)
        d.polygon([(x, y + sz), (x, y + 44), (x + 24, y + 56), (x + 24, y + 44), (x + 48, y + 56), (x + 48, y + 24),
                   (x + 60, y + 24), (x + 60, y + 10), (x + 70, y + 10), (x + 70, y + sz)], fill=g)
        R0 = (214, 58, 58)
        d.ellipse((x + 40, y + 38, x + 88, y + 86), fill=WHITE)
        d.ellipse((x + 42, y + 40, x + 86, y + 84), outline=R0, width=7)
        d.line((x + 50, y + 48, x + 78, y + 76), fill=R0, width=7)
    else:                       # 長條＋上升箭頭：薪資成長
        for k, h in enumerate((24, 40, 58)):
            d.rounded_rectangle((x + 6 + k * 26, y + sz - h, x + 26 + k * 26, y + sz), 4, fill=BLUE)
        d.line((x + 4, y + 46, x + 36, y + 26, x + 56, y + 34, x + 80, y + 6), fill=O, width=7)
        d.polygon([(x + 84, y + 2), (x + 64, y + 4), (x + 80, y + 20)], fill=O)
    bb = can.getbbox()
    can = can.crop(bb)
    r = SZ / max(can.size)
    can = can.resize((round(can.width * r), round(can.height * r)), Image.LANCZOS)
    pg.im.paste(can, (int(X), int(Y)), can)
    pg.reg(f"{parent}圖示", parent, (int(X), int(Y), int(X) + can.width, int(Y) + can.height))


def p3_hiring(pg):
    """Andy 12-11 二改：要 LOGO、更生動、補當年徵才盛況。上：新聞頭條框；下：四張數字卡（台積電附 LOGO）。"""
    top = K.page_title(pg, "疫情掀起科技大徵才", "半導體與科技廠一起搶人")
    heads = [("104", "半導體人才缺口，創六年半新高"),
             ("104", "職缺比人多，一人可挑近四份工作"),
             ("媒體", "台積電徵才不限理工，商管也搶")]
    hb = (X0, top, X1, top + 66 + 54 * len(heads) + 8)
    pg.d.rounded_rectangle(hb, 24, fill=K.BLUE_L)
    pg.reg("頭條框", "page", hb)
    K.T(pg, (X0 + 32, top + 36), "當年徵才有多熱？", 36, 900, INK, "頭條標", "頭條框", "lm", num=0)
    y = top + 66 + 27
    for i, (tag, txt) in enumerate(heads):
        tw = K.tw(tag, 30, 900) + 28
        tb = (X0 + 32, y - 22, X0 + 32 + tw, y + 22)
        pg.d.rounded_rectangle(tb, 12, fill=K.ORANGE_D)
        pg.reg(f"頭條章{i}", "頭條框", tb)
        K.T(pg, ((tb[0] + tb[2]) / 2, y), tag, 30, 900, WHITE, f"頭條章字{i}", f"頭條章{i}", "mm", num=0)
        K.T(pg, (tb[2] + 18, y), txt, 32, 700, INK, f"頭條{i}", "頭條框", "lm", num=0)
        y += 54
    # Andy 12-11：圖示與 LOGO 同位置（左上）→ 借用 stat_cards 的 logo 槽
    ob, ow = K.logo_box, K.logo_w
    K.logo_box = lambda pg_, code, x, y, size, parent="page", name=None, label=None: (
        draw_icon(pg_, code[5:], x, y, size, parent) if code.startswith("icon:") else ob(pg_, code, x, y, size, parent, name, label))
    K.logo_w = lambda code, label, size: size if code.startswith("icon:") else ow(code, label, size)
    try:
      K.stat_cards(pg, (X0, hb[3] + 20, X1, K.BODY_END), [
        dict(num="近 9,000 人", label="台積電計畫招募", note="報導稱歷年新高", dir="up", logo=("2330", "台積電")),
        dict(num="+44.4%", label="半導體人才缺口", note="比前一年同期", dir="up", logo=("icon:people", "")),
        dict(num="約 1.3 萬人", label="科學園區多出工作", note="竹科、中科、南科合計", dir="up", logo=("icon:factory", "")),
        dict(num="+24%", label="科技業薪資成長", note="四環節前十名平均", dir="up", logo=("icon:growth", "")),
    ], cols=2, name="徵才卡")
    finally:
        K.logo_box, K.logo_w = ob, ow
    K.conclusion_bar(pg, "職缺比人多，連非本科都被搶", "接著看：四個環節誰的薪水漲最多")


def p8_next(pg):
    K.next_page(pg, EP, "2022 下半年訂單轉冷，", "同年 11 月，誰上線了？", "下一篇 EP3：GPT 問世",
                cta="追蹤，下一篇接著看", hot="誰上線了")


PAGES = [
    ("2_shift.jpg", p2_shift, True),
    ("3_hiring.jpg", p3_hiring, False),
    ("4_ic_design.jpg", rank_page("IC 設計前八名＋瑞鼎", IC10, "ic", "設計"), True),
    ("5_foundry.jpg", rank_page("晶圓代工：疫情受惠五家", FD10, "fd", "代工"), True),
    ("6_equipment.jpg", rank_page("台廠設備：疫情受惠五家", EQ10, "eq", "設備"), True),
    ("7_system.jpg", rank_page("系統廠：疫情受惠五家", SYS10, "sys", "系統"), True),
    ("8_next.jpg", p8_next, False),
]


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    import cover_ep2_covid as CV
    CV.make(OUT / "1_cover.jpg")
    report = {"1_cover.jpg": "research/cover_ep2_covid.py（EP1 定案 v20 B 版型，換 EP2 鉤子與數字）",
              "logo_rule": "LOGO 不畫框：白底由外緣轉透明（4919 先裁到內容）、等比放進 112×38 槽、垂直置中",
              "no_logo": NO_LOGO, "min_label_gap_rule_px": MIN_GAP}
    paths = [OUT / "1_cover.jpg"]
    base = K.MAX_NUMS
    K.TITLE_TOP = 170      # v11 美編必修 2：標題離頁首分隔線 ≥40px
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
