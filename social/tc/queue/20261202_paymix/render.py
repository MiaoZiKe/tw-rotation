"""科技透明圈 中午待遇輪播 20261202_paymix：6 張 1080×1350 產圖＋程式重疊檢查。

版型沿用 20261115_salaryrank（淺底、頂列藍橘細條＋左側小 LOGO＋頁碼）。
字型：Noto Sans TC（Google Fonts，SIL OFL）。找不到時自動下載到 ~/.cache/tc_fonts。
執行：python3 social/tc/queue/20261202_paymix/render.py [--photo 封面照路徑]
輸出：同資料夾 1_cover.jpg～6_offer.jpg、overlap_report.json。
無 AI 生成元素：封面是 Wikimedia Commons 實景照，其餘圖形全部由本程式畫。
"""
from __future__ import annotations

import json
import re
import sys
import urllib.request
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent
W, H = 1080, 1350
BG = (244, 247, 252)
WHITE = (255, 255, 255)
INK = (15, 23, 42)
SUB = (71, 85, 105)
MUTE = (100, 116, 139)
LINE = (226, 232, 240)
BLUE = (31, 111, 235)
BLUE_L = (232, 240, 253)
ORANGE = (255, 159, 28)
ORANGE_D = (217, 119, 6)
ORANGE_L = (255, 241, 222)
GREEN = (46, 125, 50)
BROWN = (120, 84, 56)
LEAF = (76, 160, 90)

FONT_DIR = Path.home() / ".cache" / "tc_fonts"
_fonts: dict = {}


def _ensure_fonts() -> None:
    need = [w for w in (400, 500, 700, 900) if not (FONT_DIR / f"NotoSansTC-{w}.ttf").exists()]
    if not need:
        return
    FONT_DIR.mkdir(parents=True, exist_ok=True)
    req = urllib.request.Request(
        "https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@400;500;700;900",
        headers={"User-Agent": "Wget/1.0"})
    css = urllib.request.urlopen(req, timeout=30).read().decode()
    blocks = re.findall(r"font-weight:\s*(\d+);.*?url\(([^)]+\.ttf)\)", css, re.S)
    for wt, url in blocks:
        p = FONT_DIR / f"NotoSansTC-{wt}.ttf"
        if not p.exists():
            p.write_bytes(urllib.request.urlopen(url, timeout=120).read())


def F(size: int, wt: int = 700):
    key = (size, wt)
    if key not in _fonts:
        _fonts[key] = ImageFont.truetype(str(FONT_DIR / f"NotoSansTC-{wt}.ttf"), size)
    return _fonts[key]


class Page:
    """一頁。每個畫上去的元素都登記方框，供重疊檢查。

    boxes: (名稱, 父容器, (x0,y0,x1,y1))。同一父容器下的兄弟兩兩不得相交；
    子元素必須完全落在父容器內；所有元素必須在畫布內。
    """

    def __init__(self, idx: int, total: int):
        self.im = Image.new("RGB", (W, H), BG)
        self.d = ImageDraw.Draw(self.im)
        self.boxes: list[tuple[str, str, tuple[int, int, int, int]]] = []
        self.idx, self.total = idx, total
        self.header()

    def reg(self, name: str, parent: str, box):
        self.boxes.append((name, parent, tuple(int(round(v)) for v in box)))

    def text(self, xy, s, font, fill=INK, name=None, parent="page", anchor="la"):
        bb = self.d.textbbox(xy, s, font=font, anchor=anchor)
        self.d.text(xy, s, font=font, fill=fill, anchor=anchor)
        self.reg(name or f"字:{s[:10]}", parent, bb)
        return bb

    def runs(self, xy, parts, name, parent="page", right=False):
        """一行多段不同顏色／字級的字（底線對齊）。parts=[(字, font, 顏色)]；right=True 時 x 是右緣。"""
        x, y = xy
        if right:
            x -= sum(self.d.textlength(t, font=f) for t, f, _ in parts)
        x0 = x
        top, bot = 10**9, -1
        for s, font, col in parts:
            bb = self.d.textbbox((x, y), s, font=font, anchor="ls")
            self.d.text((x, y), s, font=font, fill=col, anchor="ls")
            top, bot = min(top, bb[1]), max(bot, bb[3])
            x = bb[2]
        self.reg(name, parent, (x0, top, x, bot))
        return (x0, top, x, bot)

    def card(self, box, name, parent="page", fill=WHITE, r=24, outline=None):
        self.d.rounded_rectangle(box, r, fill=fill, outline=outline, width=2 if outline else 0)
        self.reg(name, parent, box)

    def header(self):
        d = self.d
        d.rectangle((0, 0, 910, 13), fill=BLUE)
        d.rectangle((910, 0, W, 13), fill=ORANGE)
        d.rectangle((0, 14, W, 127), fill=WHITE)
        d.line((0, 127, W, 127), fill=LINE, width=2)
        # LOGO：圓環＋橘點（同 site/articles/tech/logo.svg），放在 48px 淺藍方塊
        d.rounded_rectangle((24, 44, 72, 92), 10, fill=BLUE_L)
        cx, cy, rr = 48, 68, 13
        d.arc((cx - rr, cy - rr, cx + rr, cy + rr), start=-15, end=255, fill=BLUE, width=5)
        d.ellipse((cx + 6 - 4, cy - 12 - 4, cx + 6 + 4, cy - 12 + 4), fill=ORANGE)
        self.reg("LOGO圖示", "header", (24, 44, 72, 92))
        self.runs((86, 80), [("科技透明", F(28, 900), INK), ("圈", F(28, 900), BLUE)], "LOGO字", "header")
        self.text((258, 80), "待遇透明圈", F(28, 400), MUTE, "欄名", "header", anchor="ls")
        if self.idx > 1:
            s = f"{self.idx} / {self.total}"
            tw = d.textlength(s, font=F(28, 700))
            x1 = 1032
            x0 = x1 - tw - 44
            d.rounded_rectangle((x0, 42, x1, 98), 14, fill=BLUE_L)
            self.reg("頁碼框", "header", (x0, 42, x1, 98))
            self.text(((x0 + x1) / 2, 70), s, F(28, 700), (29, 78, 160), "頁碼", "頁碼框", anchor="mm")
        self.reg("header", "page", (0, 0, W, 128))

    def save(self, name):
        self.im.save(HERE / name, quality=92, optimize=True)


def wrap_check(page: Page, s: str, font, maxw: int):
    w = page.d.textlength(s, font=font)
    if w > maxw:
        raise SystemExit(f"第 {page.idx} 頁字太長：{s}（{w:.0f} > {maxw}）")


# ---------------- 各頁 ----------------

def p1(photo: Path):
    pg = Page(1, 6)
    # 實景照：x 40..1040, y 160..830，圓角
    box = (40, 160, 1040, 830)
    bw, bh = box[2] - box[0], box[3] - box[1]
    ph = Image.open(photo).convert("RGB")
    s = max(bw / ph.width, bh / ph.height)
    ph = ph.resize((round(ph.width * s), round(ph.height * s)), Image.LANCZOS)
    # 取景：立柱在左中，往上留天空
    ox = (ph.width - bw) // 2
    oy = max(0, int((ph.height - bh) * 0.35))
    ph = ph.crop((ox, oy, ox + bw, oy + bh))
    mask = Image.new("L", (bw, bh), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, bw, bh), 28, fill=255)
    pg.im.paste(ph, box[:2], mask)
    pg.reg("封面照", "page", box)

    pg.text((40, 872), "2025 年平均・主計總處", F(30, 700), BLUE, "標籤")
    wrap_check(pg, "月薪 5.7 萬，", F(96, 900), 1000)
    pg.runs((40, 1010), [("月薪 ", F(84, 900), INK), ("5.7", F(96, 900), BLUE), (" 萬，", F(84, 900), INK)], "大字1")
    pg.runs((40, 1122), [("年薪 ", F(84, 900), INK), ("133", F(96, 900), ORANGE_D), (" 萬？", F(84, 900), INK)], "大字2")
    pg.text((40, 1168), "電子零組件業的錢，快一半不在月薪裡", F(40, 500), SUB, "副標")
    # 右滑提示
    pg.card((40, 1250, 420, 1312), "右滑框", r=31, fill=WHITE, outline=BLUE)
    pg.text((230, 1281), "右滑看怎麼拆 ›››", F(28, 700), BLUE, "右滑字", "右滑框", anchor="mm")
    pg.save("1_cover.jpg")
    return pg


ROWS = [
    # 名稱, 月, 年, 月薪×12 佔比, 月數
    ("電子零組件製造業", 57096, 1332924),
    ("金融及保險業", 70997, 1320960),
    ("全體受僱員工", 47884, 760632),
]


def wan(n, nd=1):
    return f"{n / 10000:.{nd}f}"


def p2():
    pg = Page(2, 6)
    pg.text((40, 160), "同一份統計，三種行業", F(64, 900), INK, "標題")
    pg.text((40, 252), "2025 年平均・主計總處 薪資與生產力統計", F(32, 500), SUB, "副標")
    cb = (40, 320, 1040, 1150)
    pg.card(cb, "表格卡")
    # 欄頭
    pg.text((80, 360), "行業", F(28, 700), MUTE, "欄頭行業", "表格卡")
    pg.text((560, 360), "每月經常性薪資", F(28, 700), MUTE, "欄頭月", "表格卡")
    pg.text((1000, 360), "全年總薪資", F(28, 700), MUTE, "欄頭年", "表格卡", anchor="ra")
    pg.d.line((80, 414, 1000, 414), fill=LINE, width=2)
    y = 440
    for i, (name, m, a) in enumerate(ROWS):
        hl = i == 0
        if hl:
            pg.d.rounded_rectangle((60, y - 12, 1020, y + 220), 18, fill=BLUE_L)
            pg.reg("第一列底", "表格卡", (60, y - 12, 1020, y + 220))
        par = "第一列底" if hl else "表格卡"
        pg.text((80, y + 8), name, F(40, 900), INK, f"列{i}名", par)
        pg.runs((560, y + 120), [(wan(m), F(64, 900), BLUE), (" 萬", F(32, 700), SUB)], f"列{i}月", par)
        pg.runs((1000, y + 120), [(wan(a), F(64, 900), ORANGE_D), (" 萬", F(32, 700), SUB)], f"列{i}年", par, right=True)
        # 年薪長條（以 140 萬為滿格）
        bw = int(840 * a / 1400000)
        pg.d.rounded_rectangle((80, y + 160, 80 + 840, y + 184), 12, fill=(237, 242, 247))
        pg.d.rounded_rectangle((80, y + 160, 80 + bw, y + 184), 12, fill=ORANGE)
        pg.reg(f"列{i}長條", par, (80, y + 160, 920, y + 184))
        y += 240
        if i < 2:
            pg.d.line((80, y - 12, 1000, y - 12), fill=LINE, width=2)
    pg.card((40, 1176, 1040, 1316), "定義卡", fill=WHITE)
    pg.text((80, 1204), "經常性薪資：每月固定領的本薪與津貼", F(32, 700), INK, "定義1", "定義卡")
    pg.text((80, 1254), "全年總薪資：再加上年終、績效獎金、分紅、加班費", F(28, 500), SUB, "定義2", "定義卡")
    pg.save("2_numbers.jpg")
    return pg


def p3():
    pg = Page(3, 6)
    pg.text((40, 160), "月薪 ×12，只佔年薪一半", F(64, 900), INK, "標題")
    pg.text((40, 252), "其他是年終、績效獎金、分紅、加班費", F(32, 500), SUB, "副標")
    cb = (40, 320, 1040, 1300)
    pg.card(cb, "長條卡")
    # 圖例
    pg.d.rounded_rectangle((80, 368, 112, 400), 6, fill=BLUE)
    pg.reg("圖例藍", "長條卡", (80, 368, 112, 400))
    pg.text((126, 384), "月薪 ×12", F(30, 700), INK, "圖例藍字", "長條卡", anchor="lm")
    pg.d.rounded_rectangle((330, 368, 362, 400), 6, fill=ORANGE)
    pg.reg("圖例橘", "長條卡", (330, 368, 362, 400))
    pg.text((376, 384), "其他：年終、績效、分紅、加班", F(30, 700), INK, "圖例橘字", "長條卡", anchor="lm")
    y = 460
    for i, (name, m, a) in enumerate(ROWS):
        share = m * 12 / a
        sp = round(share * 100)
        pg.text((80, y), name, F(40, 900), INK, f"列{i}名", "長條卡")
        x0, x1 = 80, 1000
        bt, bb = y + 80, y + 196
        xm = x0 + int((x1 - x0) * share)
        pg.d.rounded_rectangle((x0, bt, x1, bb), 16, fill=ORANGE)
        pg.d.rounded_rectangle((x0, bt, xm, bb), 16, fill=BLUE)
        pg.d.rectangle((xm - 16, bt, xm, bb), fill=BLUE)
        pg.reg(f"列{i}條", "長條卡", (x0, bt, x1, bb))
        pg.text((x0 + 28, (bt + bb) / 2), f"{sp}%", F(56, 900), WHITE, f"列{i}藍數", f"列{i}條", anchor="lm")
        pg.text((x1 - 28, (bt + bb) / 2), f"{100 - sp}%", F(56, 900), INK, f"列{i}橘數", f"列{i}條", anchor="rm")
        y += 280
    pg.save("3_split.jpg")
    return pg


def p4():
    pg = Page(4, 6)
    pg.text((40, 160), "一年等於領 23 個月月薪", F(64, 900), INK, "標題")
    pg.text((40, 252), "全年總薪資 ÷ 每月經常性薪資，2025 年平均", F(32, 500), SUB, "副標")
    cb = (40, 320, 1040, 1300)
    pg.card(cb, "月曆卡")
    y = 360
    cols, cell, gap = 12, 64, 10
    for i, (name, m, a) in enumerate(ROWS):
        months = a / m
        pg.text((80, y), name, F(36, 900), INK, f"列{i}名", "月曆卡")
        pg.runs((1000 - pg.d.textlength(f"{months:.1f} 個月", font=F(52, 900)) - 10, y + 50),
                [(f"{months:.1f}", F(52, 900), BLUE if i == 0 else INK), (" 個月", F(30, 700), SUB)],
                f"列{i}月數", "月曆卡")
        gy = y + 84
        n_full = int(months)
        frac = months - n_full
        for k in range(24):
            r, c = divmod(k, cols)
            x = 80 + c * (cell + gap) + 0
            yy = gy + r * (cell + gap)
            box = (x, yy, x + cell, yy + cell)
            pg.d.rounded_rectangle(box, 10, fill=(237, 242, 247))
            col = BLUE if k < 12 else ORANGE
            if k < n_full:
                pg.d.rounded_rectangle(box, 10, fill=col)
            elif k == n_full and frac > 0:
                pg.d.rounded_rectangle((x, yy, x + max(12, int(cell * frac)), yy + cell), 10, fill=col)
        pg.reg(f"列{i}格", "月曆卡", (80, gy, 80 + cols * (cell + gap) - gap, gy + 2 * cell + gap))
        y += 84 + 2 * cell + gap + 70
    # 圖例
    ly = 1240
    pg.d.rounded_rectangle((80, ly - 16, 112, ly + 16), 6, fill=BLUE)
    pg.reg("圖例藍", "月曆卡", (80, ly - 16, 112, ly + 16))
    pg.text((126, ly), "前 12 個月＝月薪 ×12", F(28, 700), INK, "圖例藍字", "月曆卡", anchor="lm")
    pg.d.rounded_rectangle((520, ly - 16, 552, ly + 16), 6, fill=ORANGE)
    pg.reg("圖例橘", "月曆卡", (520, ly - 16, 552, ly + 16))
    pg.text((566, ly), "多出來的＝獎金、分紅等", F(28, 700), INK, "圖例橘字", "月曆卡", anchor="lm")
    pg.save("4_months.jpg")
    return pg


def p5():
    pg = Page(5, 6)
    pg.text((40, 160), "月薪像樹幹，獎金像果實", F(64, 900), INK, "標題")
    pg.text((40, 252), "電子零組件製造業，2025 年平均比前一年", F(32, 500), SUB, "副標")
    # 左：樹
    lc = (40, 320, 520, 860)
    pg.card(lc, "樹卡")
    d = pg.d
    d.rectangle((255, 600, 305, 800), fill=BROWN)
    d.polygon([(255, 800), (225, 830), (335, 830), (305, 800)], fill=BROWN)
    d.ellipse((120, 370, 440, 640), fill=LEAF)
    pg.reg("樹冠", "樹卡", (120, 370, 440, 640))
    pg.reg("樹幹", "樹卡", (225, 640, 335, 830))
    for (fx, fy) in [(190, 450), (300, 420), (380, 500), (230, 560), (345, 585)]:
        d.ellipse((fx - 20, fy - 20, fx + 20, fy + 20), fill=ORANGE)
    # 樹幹標籤（放在樹幹左右空白）
    pg.card((64, 690, 214, 770), "幹標", "樹卡", fill=BLUE_L, r=16)
    pg.text((139, 730), "月薪", F(34, 900), BLUE, "幹標字", "幹標", anchor="mm")
    pg.card((346, 690, 500, 770), "果標", "樹卡", fill=ORANGE_L, r=16)
    pg.text((423, 730), "獎金分紅", F(30, 900), ORANGE_D, "果標字", "果標", anchor="mm")
    # 右：年增率長條
    rc = (550, 320, 1040, 860)
    pg.card(rc, "增率卡")
    pg.text((590, 360), "比前一年多了", F(32, 700), MUTE, "增率標", "增率卡")
    base = 800
    for i, (lab, v, col) in enumerate([("每月經常性薪資", 3.06, BLUE), ("全年總薪資", 8.52, ORANGE)]):
        x0 = 620 + i * 210
        top = base - int(330 * v / 8.52)
        d.rounded_rectangle((x0, top, x0 + 150, base), 14, fill=col)
        pg.reg(f"柱{i}", "增率卡", (x0, top, x0 + 150, base))
        pg.text((x0 + 75, top - 14), f"+{v:.2f}%", F(40, 900), INK, f"柱{i}值", "增率卡", anchor="md")
        pg.text((x0 + 75, base + 14), lab, F(24, 700), SUB, f"柱{i}名", "增率卡", anchor="ma")
    # 下：類比說明（#97 三段：比喻物、共同特性、回到本體）
    bc = (40, 890, 1040, 1300)
    pg.card(bc, "說明卡")
    lines = [
        ("樹幹每年穩穩長一點，不會一年就變細。", INK, 700),
        ("月薪也是，調薪通常一年一小步。", SUB, 500),
        ("果實多少，要看那一年的收成。", INK, 700),
        ("員工酬勞依公司當年獲利分派，年終看各公司制度。", SUB, 500),
        ("2025 年製造業年終、績效獎金發得多，年薪多長一截。", ORANGE_D, 700),
    ]
    yy = 930
    for i, (s, col, wt) in enumerate(lines):
        wrap_check(pg, s, F(34, wt), 920)
        pg.text((80, yy), s, F(34, wt), col, f"說明{i}", "說明卡")
        yy += 70 if i % 2 == 0 else 84
    pg.save("5_why.jpg")
    return pg


def p6():
    pg = Page(6, 6)
    pg.text((40, 160), "比 offer，先問這三件事", F(64, 900), INK, "標題")
    pg.text((40, 252), "月薪只是年薪的一部分", F(32, 500), SUB, "副標")
    items = [
        ("保障幾個月？", "合約寫明、每年一定會發的有幾個月"),
        ("過去三年發幾個月？", "獎金、分紅、員工酬勞，三年各發多少"),
        ("獲利差的那年剩多少？", "景氣不好時，整包會縮到多少"),
    ]
    y = 330
    for i, (h, s) in enumerate(items):
        box = (40, y, 1040, y + 230)
        pg.card(box, f"問{i}")
        pg.d.ellipse((80, y + 55, 200, y + 175), fill=BLUE)
        pg.reg(f"問{i}號", f"問{i}", (80, y + 55, 200, y + 175))
        pg.text((140, y + 115), str(i + 1), F(64, 900), WHITE, f"問{i}號字", f"問{i}號", anchor="mm")
        wrap_check(pg, h, F(48, 900), 780)
        wrap_check(pg, s, F(30, 500), 780)
        pg.text((236, y + 58), h, F(48, 900), INK, f"問{i}題", f"問{i}")
        pg.text((236, y + 140), s, F(30, 500), SUB, f"問{i}說", f"問{i}")
        y += 260
    pg.card((40, 1120, 1040, 1300), "收尾卡", fill=BLUE_L)
    pg.text((80, 1166), "科技業的年薪要看整包，", F(40, 900), INK, "收尾1", "收尾卡")
    pg.text((80, 1226), "也要看那包會不會變小。", F(40, 900), BLUE, "收尾2", "收尾卡")
    pg.save("6_offer.jpg")
    return pg


# ---------------- 重疊檢查 ----------------

def inter(a, b):
    return not (a[2] <= b[0] or b[2] <= a[0] or a[3] <= b[1] or b[3] <= a[1])


def inside(a, b):
    return a[0] >= b[0] and a[1] >= b[1] and a[2] <= b[2] and a[3] <= b[3]


def check(pg: Page):
    issues = []
    named = {n: b for n, _, b in pg.boxes}
    named["page"] = (0, 0, W, H)
    named["header"] = named.get("header", (0, 0, W, 128))
    for n, p, b in pg.boxes:
        if not inside(b, (0, 0, W, H)):
            issues.append(f"{n} 超出畫布 {b}")
        if p in named and p != "page" and not inside(b, named[p]):
            issues.append(f"{n} 超出父容器 {p}：{b} vs {named[p]}")
    by_parent: dict[str, list] = {}
    for n, p, b in pg.boxes:
        by_parent.setdefault(p, []).append((n, b))
    for p, lst in by_parent.items():
        for i in range(len(lst)):
            for j in range(i + 1, len(lst)):
                if inter(lst[i][1], lst[j][1]):
                    issues.append(f"[{p}] {lst[i][0]} × {lst[j][0]}")
    return issues


def main(argv):
    photo = HERE / "src" / "cover_src.jpg"
    if "--photo" in argv:
        photo = Path(argv[argv.index("--photo") + 1])
    _ensure_fonts()
    pages = [p1(photo), p2(), p3(), p4(), p5(), p6()]
    rep = {}
    total = 0
    for pg in pages:
        iss = check(pg)
        rep[f"{pg.idx}"] = {"elements": len(pg.boxes), "issues": iss}
        total += len(iss)
    (HERE / "overlap_report.json").write_text(json.dumps(rep, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"重疊檢查：程式 {len(pages)} 頁 {sum(r['elements'] for r in rep.values())} 個元素，{total} 筆")
    for k, r in rep.items():
        for s in r["issues"]:
            print(f"  第{k}頁 {s}")
    return 1 if total else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
