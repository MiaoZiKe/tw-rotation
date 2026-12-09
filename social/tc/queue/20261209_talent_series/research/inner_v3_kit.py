"""內頁 v3 共用元件（近年台灣科技發展 四篇輪播共用）。

色系與頁首沿用封面 v15（cover_v13 版型＋cover_v14_stage 方案 A）：淺底 BG、藍階＋橘強調、橘色 EP 膠囊、階段標籤。
每個函式畫圖時都把方框登記到 pg（名稱、父容器、方框），audit() 統一做：
  1. 重疊檢查（carousel_kit.check：同父容器兄弟不相交、子在父內、全在畫布內）
  2. 字級 ≥30 斷言（頁首「待遇透明圈」28 級為既有頻道頁首，豁免）
  3. 一頁數字 ≤6（年份、日期、季別不算；可用 num= 指定）
  4. 內容不出左右 40、底 1302 的安全區
  5. 頂層區塊（父容器＝page）彼此間距 ≥16
save() 會先 audit，有問題就 raise，不准出圖。

用法（接手者看 research/inner_v3_kit_README.md）：
    import inner_v3_kit as K
    pg = K.new_page(2, 11, ep=1)
    top = K.page_title(pg, "貿易戰為什麼開打？", "三條線疊在一起", kicker="先看起因")
    K.timeline_h(pg, (40, top, 1040, 1142), events)
    K.conclusion_bar(pg, "沒有單一原因")
    K.save(pg, OUT / "2_why.jpg")
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[4]
sys.path.insert(0, str(HERE.parents[2]))   # social/tc → carousel_kit
sys.path.insert(0, str(HERE))
from carousel_kit import (BG, BLUE, BLUE_L, F, INK, LINE, MUTE, ORANGE, ORANGE_D, ORANGE_L,  # noqa: E402
                          SUB, WHITE, Page, _ensure_fonts, check)

# ---------------- 色票（與封面 v15 相同） ----------------
BLUE_D = (29, 78, 160)       # 深藍：日期、階段字、系列名
DOWN_L = (238, 242, 247)     # 下降／非當篇底
GREY = (148, 163, 184)       # 對照系列、前值
CHIP_SUB = (255, 236, 205)   # EP 膠囊上的「/4」（cover_v12.CHIP_SUB 同值）
MARK = (255, 222, 173)       # 淡橘底線
ERA = [("2018", "中美貿易"), ("2020", "疫情"), ("2022", "GPT 問世"), ("2024～", "AI Agent")]
STAGE_IMGS = ["tradewar_bw.png", "covid19_bw.png", "openai_hi_andy.png", "dot_hi_andy.png"]   # 與封面同圖

# ---------------- 版面格線 ----------------
W, H = 1080, 1350
X0, X1, CW = 40, 1040, 1000
TITLE_TOP = 150
BODY_END = 1142
CONCL = (40, 1166, 1040, 1302)
SAFE_BOTTOM = 1302
GAP = 24
MIN_FONT = 30
MAX_NUMS = 6

LOGO_DIRS = [HERE.parent / "logo_src", REPO / "data" / "logos", REPO / "site" / "articles" / "logos"]


# ======================================================================
# 頁面
# ======================================================================
class KPage(Page):
    """carousel_kit.Page 加上：EP 膠囊＋階段標籤頁首、文字字級紀錄（供 audit）。"""

    def __init__(self, idx, total, ep=1, era=None):
        self.ep = ep
        self.era = ep - 1 if era is None else era
        self.texts = []          # (字, 字級, 父容器, 數字數)
        super().__init__(idx, total)

    def header(self):
        super().header()
        # EP 膠囊（同封面：橘底白字＋淡橘「/4」）與階段標籤（淺藍底深藍字）
        parts = [(f"EP{self.ep}", F(32, 900), WHITE), (" /4", F(30, 900), CHIP_SUB)]
        tw = sum(self.d.textlength(s, font=f) for s, f, _ in parts)
        x0, y0, h = 424, 45, 50
        box = (x0, y0, x0 + tw + 40, y0 + h)
        self.d.rounded_rectangle(box, h // 2, fill=ORANGE)
        self.reg("EP章", "header", box)
        self.runs((x0 + 20, y0 + 37), parts, "EP字", "EP章")
        yr, nm = ERA[self.era]
        era_tag(self, box[2] + 12, y0, f"{yr} {nm}", kind="blue", name="階段標籤", parent="header", h=h)


def new_page(idx, total, ep=1, era=None):
    """新頁。idx＝第幾張（封面是 1）、total＝總張數、ep＝第幾篇（1～4）、era＝階段（預設 ep-1）。"""
    _ensure_fonts()
    return KPage(idx, total, ep, era)


# ======================================================================
# 文字工具（全部經過 T，才能做字級斷言與數字計數）
# ======================================================================
_YEAR = re.compile(r"(?<![\d,.])(19|20)\d\d(-\d\d){0,2}(?![\d,.%])")
_QTR = re.compile(r"Q\d|第 ?\d+ ?(波|篇|頁|名|階段)|EP\d|/ ?\d")
_NUM = re.compile(r"\d[\d,.]*")


def count_nums(s):
    """數字計數：年份與日期（2018、2019-05-16）、季別（Q2）、第 N 波、EP1 不算。"""
    s = _YEAR.sub(" ", s)
    s = _QTR.sub(" ", s)
    return len(_NUM.findall(s))


def T(pg, xy, s, size, wt=700, col=INK, name=None, parent="page", anchor="la", num=None):
    """畫一段字並登記。size <30 直接 raise。num＝這段字算幾個數字（None＝自動數）。"""
    if size < MIN_FONT:
        raise ValueError(f"第 {pg.idx} 頁字級 {size} < {MIN_FONT}：{s}")
    bb = pg.text(xy, s, F(size, wt), col, name or f"字:{s[:8]}", parent, anchor)
    pg.texts.append((s, size, parent, count_nums(s) if num is None else num))
    return bb


def tw(s, size, wt=700):
    return ImageDraw.Draw(Image.new("RGB", (4, 4))).textlength(s, font=F(size, wt))


def ink_box(s, size, wt=700):
    """字在 (0,0)、anchor='ls' 的墨跡框。"""
    return ImageDraw.Draw(Image.new("RGB", (4, 4))).textbbox((0, 0), s, font=F(size, wt), anchor="ls")


_TOK = re.compile(r"[A-Za-z0-9+\-−.,%～/＋]+|.", re.S)
_NO_HEAD = set("，。、：；）」』？！%")


def wrap(s, size, wt, maxw):
    """依寬度斷行：英數字串不拆；行首不放標點。回傳行清單。"""
    lines, cur = [], ""
    for tok in _TOK.findall(s):
        if tok == "\n":
            lines.append(cur)
            cur = ""
            continue
        if cur and tw(cur + tok, size, wt) > maxw:
            if tok[0] in _NO_HEAD:
                cur += tok
                continue
            lines.append(cur.rstrip())
            cur = tok.lstrip()
        else:
            cur += tok
    if cur:
        lines.append(cur)
    for ln in lines:
        if tw(ln, size, wt) > maxw + 2:
            raise ValueError(f"字串無法斷行到 {maxw}px 內：{ln}")
    return lines


def para(pg, x, top, s, size, wt, col, maxw, name, parent="page", lead=None, max_lines=3, align="l", num=None):
    """多行文字；top＝第一行墨跡頂；align＝'l' 或 'c'（x 為中心）。超過 max_lines 直接 raise（要求改稿）。
    回傳最後一行底 y。"""
    lead = lead or int(size * 1.36)
    lines = wrap(s, size, wt, maxw)
    if len(lines) > max_lines:
        raise ValueError(f"第 {pg.idx} 頁「{s}」斷成 {len(lines)} 行，上限 {max_lines}")
    asc = -ink_box("國", size, wt)[1]
    y = top + asc
    bottom = top
    for i, ln in enumerate(lines):
        n = None if num is None else (num if i == 0 else 0)
        if align == "c":
            bb = T(pg, (x, y), ln, size, wt, col, f"{name}{i}", parent, "ms", n)
        else:
            bb = T(pg, (x, y), ln, size, wt, col, f"{name}{i}", parent, "ls", n)
        bottom = bb[3]
        y += lead
    return bottom


def para_h(s, size, wt, maxw, lead=None):
    lead = lead or int(size * 1.36)
    n = len(wrap(s, size, wt, maxw))
    asc = -ink_box("國", size, wt)[1]
    return asc + (n - 1) * lead + int(size * 0.14)


def fit_size(s, size, wt, maxw, floor):
    """單行字太寬就每次 −4 縮字，下限 floor（≥30）。"""
    while size > floor and tw(s, size, wt) > maxw:
        size -= 4
    if tw(s, size, wt) > maxw:
        raise ValueError(f"「{s}」縮到 {size} 仍超過 {maxw}px")
    return size


# ======================================================================
# 小元件
# ======================================================================
def tri(pg, cx, cy, w, h, up=True, fill=BLUE, name=None, parent="page"):
    """漲跌三角（polygon，不用 ▲▼ 字元）。"""
    if up:
        pts = [(cx - w / 2, cy + h / 2), (cx + w / 2, cy + h / 2), (cx, cy - h / 2)]
    else:
        pts = [(cx - w / 2, cy - h / 2), (cx + w / 2, cy - h / 2), (cx, cy + h / 2)]
    pg.d.polygon(pts, fill=fill)
    if name:
        pg.reg(name, parent, (cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2))


def arrow_r(pg, x0, cy, x1, th, head, fill=BLUE, name=None, parent="page"):
    """向右粗箭頭（polygon）。th＝桿粗、head＝箭頭高。"""
    hx = x1 - head * 0.9
    pg.d.polygon([(x0, cy - th / 2), (hx, cy - th / 2), (hx, cy - head / 2), (x1, cy), (hx, cy + head / 2),
                  (hx, cy + th / 2), (x0, cy + th / 2)], fill=fill)
    if name:
        pg.reg(name, parent, (x0, cy - head / 2, x1, cy + head / 2))


def arrow_d(pg, cx, y0, y1, w=48, fill=BLUE, name=None, parent="page"):
    """向下箭頭（流程用）。"""
    pg.d.polygon([(cx - w / 2, y0), (cx + w / 2, y0), (cx, y1)], fill=fill)
    if name:
        pg.reg(name, parent, (cx - w / 2, y0, cx + w / 2, y1))


def era_tag(pg, x, y, text, kind="blue", name="階段標籤", parent="page", h=48, size=30, align="l"):
    """階段小標（膠囊）。kind：blue＝淺藍底深藍字；orange＝橘底白字；solid＝深藍底白字；grey＝灰底灰字；
    up＝淺藍底藍字、down＝灰底灰字（受惠／受壓欄頭）。align='c' 時 x 為中心。回傳方框。"""
    fg, bgc = {"blue": (BLUE_D, BLUE_L), "orange": (WHITE, ORANGE), "solid": (WHITE, BLUE_D),
               "grey": (SUB, DOWN_L), "up": (BLUE, BLUE_L), "down": (SUB, DOWN_L),
               "white": (BLUE_D, WHITE)}[kind]
    w = tw(text, size, 900) + 2 * 20
    if align == "c":
        x = x - w / 2
    box = (x, y, x + w, y + h)
    pg.d.rounded_rectangle(box, h // 2, fill=bgc)
    pg.reg(name, parent, box)
    T(pg, (x + w / 2, y + h / 2), text, size, 900, fg, f"{name}字", name, "mm", num=0)
    return box


def _logo_src(code):
    return next((d / f"{code}.png" for d in LOGO_DIRS if (d / f"{code}.png").exists()), None)


def logo_w(code, label, size):
    """LOGO 方塊實際寬：有圖＝size；名字標＝max(size, 字寬＋28)。"""
    if _logo_src(code) is not None:
        return size
    return max(size, int(tw(label or code, 30, 900)) + 28)


def logo_box(pg, code, x, y, size, parent="page", name=None, label=None):
    """公司 LOGO：依序找 logo_src／data/logos／site/articles/logos 的 PNG（不重繪、不改色）；
    找不到就畫「名字標」（白底灰框＋公司簡稱，字級 ≥30）。label＝名字標要寫的字（如「華為」）。"""
    nm = name or f"LOGO{code}"
    src = _logo_src(code)
    w0 = logo_w(code, label, size)
    box = (x, y, x + w0, y + size)
    pg.d.rounded_rectangle(box, 14, fill=WHITE, outline=(203, 213, 225), width=2)
    pg.reg(nm, parent, box)
    if src is None:
        s = label or code
        T(pg, (x + w0 / 2, y + size / 2), s, 30, 900, INK, f"{nm}字", nm, "mm", num=0)
        return box
    im = Image.open(src).convert("RGBA")
    bb = im.getbbox()
    if bb:
        im = im.crop(bb)
    inner = size - 12
    r = min(inner / im.width, inner / im.height)
    w, h = max(1, int(im.width * r)), max(1, int(im.height * r))
    im = im.resize((w, h), Image.LANCZOS)
    pg.im.paste(im, (int(x + (size - w) / 2), int(y + (size - h) / 2)), im)
    return box


# ======================================================================
# 頁標＋副標、結論條
# ======================================================================
def page_title(pg, title, sub=None, kicker=None, kicker_kind="blue"):
    """頁標 64/900（一行 ≤1000px，超過 raise，請改稿）＋副標 34/500（一行）＋選用階段小標 kicker（膠囊 30/900）。
    回傳主體區起點 y（下接元件的 top）。"""
    y = TITLE_TOP
    if kicker:
        b = era_tag(pg, X0, y, kicker, kind=kicker_kind, name="段落標")
        y = b[3] + 22
    if tw(title, 64, 900) > CW:
        raise ValueError(f"頁標太長：{title}")
    asc = -ink_box("國", 64, 900)[1]
    b = T(pg, (X0, y + asc), title, 64, 900, INK, "頁標", anchor="ls")
    y = b[3]
    if sub:
        if tw(sub, 34, 500) > CW:
            raise ValueError(f"副標太長（不折行）：{sub}")
        asc = -ink_box("國", 34, 500)[1]
        b = T(pg, (X0, y + 22 + asc), sub, 34, 500, SUB, "副標", anchor="ls")
        y = b[3]
    return int(y + 28)


def conclusion_bar(pg, main, sub=None, box=CONCL):
    """結論條（取代「怎麼讀」卡）：淺藍底、左側藍豎條、主句 40/900（≤22 字）、補句 32/500（≤26 字，選用）。"""
    if len(main) > 22 or (sub and len(sub) > 26):
        raise ValueError(f"結論條太長：{main}／{sub}")
    x0, y0, x1, y1 = box
    pg.d.rounded_rectangle(box, 24, fill=BLUE_L)
    pg.reg("結論條", "page", box)
    pg.d.rounded_rectangle((x0 + 32, y0 + 24, x0 + 40, y1 - 24), 4, fill=BLUE)
    pg.reg("結論豎條", "結論條", (x0 + 32, y0 + 24, x0 + 40, y1 - 24))
    tx = x0 + 64
    if tw(main, 40, 900) > x1 - tx - 24 or (sub and tw(sub, 32, 500) > x1 - tx - 24):
        raise ValueError(f"結論條超寬：{main}")
    if sub:
        T(pg, (tx, y0 + 60), main, 40, 900, INK, "結論主句", "結論條", "ls")
        T(pg, (tx, y0 + 108), sub, 32, 500, SUB, "結論補句", "結論條", "ls")
    else:
        T(pg, (tx, (y0 + y1) / 2), main, 40, 900, INK, "結論主句", "結論條", "lm")


# ======================================================================
# 版型元件
# ======================================================================
def timeline_h(pg, box, events, name="時間軸"):
    """水平時間軸（2～5 節點，卡片上下交錯：第 1、3、5 個在軸上方，第 2、4 個在下方）。
    events=[dict(date='2018-03', title='301 調查報告', num=None, logos=[('HUAWEI','華為')], key=False)]
      date  34/900 深藍；title 38/900 黑（≤4 行，可用 \\n 指定斷行）；num 48/900 藍（選用，一卡一個）；
      logos 最多 2 個（代號, 名字標）放日期列右側 64×64；key=True → 節點實心橘、卡片橘框。
    節點等距：間距 s=(1000+24)/(n+1)，卡寬 2s−24（5 節點 317、4 節點 386、3 節點 488）。"""
    n = len(events)
    if not 2 <= n <= 5:
        raise ValueError("timeline_h 節點須 2～5 個；超過請拆頁")
    x0, y0, x1, y1 = box
    pg.reg(name, "page", box)
    s = (CW + GAP) / (n + 1)
    cw = 2 * s - GAP
    xs = [X0 + cw / 2 + i * s for i in range(n)]
    ay = (y0 + y1) / 2
    lim = ay - 40 - y0                              # 單側卡片最大高
    pad, ts, lead = 22, 38, 50
    pg.d.rounded_rectangle((x0 + 8, ay - 4, x1 - 8, ay + 4), 4, fill=BLUE)
    pg.reg(f"{name}軸", name, (x0 + 8, ay - 4, x1 - 8, ay + 4))
    lay = []
    for ev in events:
        logos = (ev.get("logos") or [])[:2]
        lws = sum(logo_w(c, lb, 64) + 8 for c, lb in logos)
        same = not logos or tw(ev["date"], 34, 900) + 12 + lws <= cw - 2 * pad   # 日期與 LOGO 同一列放得下？
        row = (64 if logos else 40) if same else 40 + 12 + 64
        th = para_h(ev["title"], ts, 900, cw - 2 * pad, lead)
        h = pad + row + 16 + th + (18 + 52 if ev.get("num") else 0) + pad
        lay.append((logos, same, row, h))
    hmax = max(t[3] for t in lay)                  # 全部卡片同高，版面整齊
    if hmax > lim:
        raise ValueError(f"時間軸卡太高（{hmax:.0f} > {lim:.0f}），請刪字")
    con = 40 + (lim - hmax) * 0.5                  # 卡片放在半邊空間的中間，連接線補長
    for i, (cx, ev) in enumerate(zip(xs, events)):
        logos, same, row, h_own = lay[i]
        h = hmax
        off = (hmax - h_own) / 2                    # 內容在卡內垂直置中
        up = i % 2 == 0
        cb = (cx - cw / 2, ay - con - h, cx + cw / 2, ay - con) if up else (cx - cw / 2, ay + con, cx + cw / 2,
                                                                              ay + con + h)
        key = ev.get("key")
        cn = f"{name}卡{i}"
        pg.d.rounded_rectangle(cb, 22, fill=WHITE, outline=ORANGE if key else LINE, width=4 if key else 2)
        pg.reg(cn, name, cb)
        # 連接線（卡↔節點）
        ly0, ly1 = (cb[3], ay - 22) if up else (ay + 22, cb[1])
        pg.d.rectangle((cx - 2, ly0, cx + 2, ly1), fill=ORANGE if key else BLUE)
        # 日期列
        dy = cb[1] + pad + off
        T(pg, (cb[0] + pad, dy + (row / 2 if same else 20)), ev["date"], 34, 900, BLUE_D, f"{cn}日期", cn, "lm", num=0)
        if same:   # LOGO 靠右，與日期同列
            lx = cb[2] - pad
            for j, (code, lab) in enumerate(logos):
                lx -= logo_w(code, lab, 64)
                logo_box(pg, code, lx, dy, 64, cn, f"{cn}LOGO{j}", lab)
                lx -= 8
        else:      # 放不下 → LOGO 換到日期下一列，靠左
            lx = cb[0] + pad
            for j, (code, lab) in enumerate(logos):
                logo_box(pg, code, lx, dy + 52, 64, cn, f"{cn}LOGO{j}", lab)
                lx += logo_w(code, lab, 64) + 8
        yy = para(pg, cb[0] + pad, dy + row + 16, ev["title"], ts, 900, INK, cw - 2 * pad, f"{cn}事件", cn, lead,
                  max_lines=4)
        if ev.get("num"):
            T(pg, (cb[0] + pad, yy + 18 + 44), ev["num"], fit_size(ev["num"], 48, 900, cw - 2 * pad, 32), 900,
              ORANGE_D if key else BLUE, f"{cn}數字", cn, "ls")
        r = 26 if key else 20
        pg.d.ellipse((cx - r, ay - r, cx + r, ay + r), fill=ORANGE if key else WHITE, outline=ORANGE if key else BLUE,
                     width=6)
    return box


def big_compare(pg, box, left, right, vs=True, name="對比"):
    """雙數字對比卡（只有兩個數字時用，禁畫長條）。left/right=dict(label, num, dir='up'|'down'|None, sub='')。
    兩卡各寬 452、中間 96 放 VS 圓。數字 150/900 起跳，太寬自動縮（下限 96）。
    dir='up' → 藍數字＋淺藍底＋上三角；'down' → 灰數字＋灰底＋下三角。"""
    x0, y0, x1, y1 = box
    mid = 96 if vs else GAP
    w = (x1 - x0 - mid) / 2
    pg.reg(name, "page", box)
    for k, (c, cx0) in enumerate(((left, x0), (right, x0 + w + mid))):
        cb = (cx0, y0, cx0 + w, y1)
        cn = f"{name}卡{k}"
        up = c.get("dir") == "up"
        down = c.get("dir") == "down"
        bgc = BLUE_L if up else DOWN_L if down else WHITE
        col = BLUE if up else SUB if down else INK
        pg.d.rounded_rectangle(cb, 24, fill=bgc)
        pg.reg(cn, name, cb)
        cx = (cb[0] + cb[2]) / 2
        yb = para(pg, cx, y0 + 36, c["label"], 38, 900, INK, w - 48, f"{cn}標", cn, max_lines=2, align="c")
        sub_h = para_h(c["sub"], 32, 500, w - 48) if c.get("sub") else 0
        bot = y1 - 36 - sub_h
        fs = fit_size(c["num"], 150, 900, w - 48, 96)
        nb = ink_box(c["num"], fs, 900)
        nh = nb[3] - nb[1]
        tri_h = 56 if c.get("dir") in ("up", "down") else 0
        block = tri_h + (20 if tri_h else 0) + nh
        top = yb + (bot - yb - block) / 2
        if top < yb + 16:
            raise ValueError(f"對比卡太矮：{c['label']}")
        if tri_h:
            tri(pg, cx, top + tri_h / 2, 64, tri_h, up, col, f"{cn}三角", cn)
        base = top + tri_h + (20 if tri_h else 0) - nb[1]
        T(pg, (cx - (nb[0] + nb[2]) / 2, base), c["num"], fs, 900, col, f"{cn}數字", cn, "ls")
        if c.get("sub"):
            para(pg, cx, bot, c["sub"], 32, 500, SUB, w - 48, f"{cn}說明", cn, max_lines=3, align="c")
    if vs:
        cx, cy = x0 + w + mid / 2, (y0 + y1) / 2
        pg.d.ellipse((cx - 36, cy - 36, cx + 36, cy + 36), fill=INK)
        pg.reg(f"{name}VS", name, (cx - 36, cy - 36, cx + 36, cy + 36))
        T(pg, (cx, cy), "VS", 30, 900, WHITE, f"{name}VS字", f"{name}VS", "mm", num=0)
    return box


def before_after(pg, box, label, v0, v1, t0, t1, delta=None, name="前後"):
    """同一對象前後對照（全寬一卡）：左 v0 灰 88/900 → 粗箭頭 → 右 v1 藍 140/900；
    label 40/900 在上，t0／t1 32/500 在數字下；delta（選用）＝右上角橘晶片（如 '+51%'）。"""
    x0, y0, x1, y1 = box
    pg.d.rounded_rectangle(box, 24, fill=WHITE, outline=LINE, width=2)
    pg.reg(name, "page", box)
    T(pg, (x0 + 32, y0 + 32 + 40), label, 40, 900, INK, f"{name}標", name, "ls")
    if delta:
        era_tag(pg, x1 - 32 - (tw(delta, 34, 900) + 40), y0 + 28, delta, kind="orange", name=f"{name}差",
                parent=name, h=56, size=34)
    lw = (x1 - x0) * 0.36
    lcx, rcx = x0 + 32 + lw / 2, x1 - 32 - lw / 2
    cy = (y0 + 100 + y1 - 60) / 2
    f0 = fit_size(v0, 88, 900, lw, 56)
    f1 = fit_size(v1, 140, 900, lw + 40, 72)
    b0, b1 = ink_box(v0, f0, 900), ink_box(v1, f1, 900)
    T(pg, (lcx - (b0[0] + b0[2]) / 2, cy - (b0[1] + b0[3]) / 2), v0, f0, 900, GREY, f"{name}前", name, "ls")
    T(pg, (rcx - (b1[0] + b1[2]) / 2, cy - (b1[1] + b1[3]) / 2), v1, f1, 900, BLUE, f"{name}後", name, "ls")
    ax0 = lcx + (b0[2] - b0[0]) / 2 + 24
    ax1 = rcx - (b1[2] - b1[0]) / 2 - 24
    if ax1 - ax0 < 80:
        raise ValueError("前後數字太寬，箭頭放不下")
    arrow_r(pg, ax0, cy, ax1, 22, 60, BLUE, f"{name}箭頭", name)
    ty = cy + (b1[3] - b1[1]) / 2 + 52
    T(pg, (lcx, ty), t0, 32, 500, SUB, f"{name}前時", name, "ms", num=0)
    T(pg, (rcx, ty), t1, 32, 500, SUB, f"{name}後時", name, "ms", num=0)
    return box


def stat_cards(pg, box, cards, cols=2, name="數字卡"):
    """數字卡格（≤6 張，每卡一個數字）。cards=[dict(num, label, note='', dir=None|'up'|'down', logo=None, hero=False)]
    cols∈{1,2,3}；數字 96/900（3 欄 72；hero=True 的卡 140），太寬自動縮；label 36/900（≤2 行）；note 30/500（≤2 行）。
    logo=(代號, 名字標) 放卡左上 64×64。"""
    if len(cards) > 6:
        raise ValueError("stat_cards 一頁最多 6 張")
    x0, y0, x1, y1 = box
    rows = -(-len(cards) // cols)
    cw = (x1 - x0 - GAP * (cols - 1)) / cols
    ch = (y1 - y0 - GAP * (rows - 1)) / rows
    pg.reg(name, "page", box)
    for i, c in enumerate(cards):
        r, k = divmod(i, cols)
        cb = (x0 + k * (cw + GAP), y0 + r * (ch + GAP), x0 + k * (cw + GAP) + cw, y0 + r * (ch + GAP) + ch)
        cn = f"{name}{i}"
        d = c.get("dir")
        bgc = BLUE_L if d == "up" else DOWN_L if d == "down" else WHITE
        col = SUB if d == "down" else ORANGE_D if d == "hl" else BLUE
        pg.d.rounded_rectangle(cb, 24, fill=bgc, outline=None if d else LINE, width=0 if d else 2)
        pg.reg(cn, name, cb)
        pad = 32
        inner = cb[2] - cb[0] - 2 * pad
        y = cb[1] + 28
        if c.get("logo"):
            logo_box(pg, c["logo"][0], cb[0] + pad, y, 64, cn, f"{cn}LOGO", c["logo"][1])
            lab_x = cb[0] + pad + logo_w(c["logo"][0], c["logo"][1], 64) + 16
            yb = para(pg, lab_x, y + 12, c["label"], 36, 900, INK, cb[2] - pad - lab_x, f"{cn}標", cn, max_lines=2)
            yb = max(yb, y + 64)
        else:
            yb = para(pg, cb[0] + pad, y, c["label"], 36, 900, INK, inner, f"{cn}標", cn, max_lines=2)
        size = 140 if c.get("hero") else (72 if cols == 3 else 96)
        fs = fit_size(c["num"], size, 900, inner, 56)
        nb = ink_box(c["num"], fs, 900)
        note_h = para_h(c["note"], 30, 500, inner) if c.get("note") else 0
        bot = cb[3] - 26 - note_h - (14 if note_h else 0)
        nh = nb[3] - nb[1]
        if bot - yb < nh + 24:
            raise ValueError(f"數字卡太矮：{c['label']}")
        base = yb + (bot - yb - nh) / 2 - nb[1]
        T(pg, (cb[0] + pad - nb[0], base), c["num"], fs, 900, col, f"{cn}數字", cn, "ls")
        if note_h:
            para(pg, cb[0] + pad, cb[3] - 26 - note_h, c["note"], 30, 500, SUB, inner, f"{cn}註", cn, max_lines=2)
    return box


def two_col(pg, box, left, right, name="兩欄"):
    """受惠／受害兩欄。left/right=dict(head='受惠', kind='up'|'down', items=[dict(name, num, note='', logo=None)])
    每欄 ≤3 項；欄頭膠囊＋三角；項目卡：名稱 38/900、數字 56/900（受惠藍／受害灰）、note 30/500。"""
    x0, y0, x1, y1 = box
    w = (x1 - x0 - GAP) / 2
    pg.reg(name, "page", box)
    for k, col_ in enumerate((left, right)):
        if len(col_["items"]) > 3:
            raise ValueError("two_col 每欄最多 3 項")
        cx0 = x0 + k * (w + GAP)
        cb = (cx0, y0, cx0 + w, y1)
        cn = f"{name}欄{k}"
        up = col_.get("kind", "up") == "up"
        pg.d.rounded_rectangle(cb, 24, fill=BLUE_L if up else DOWN_L)
        pg.reg(cn, name, cb)
        hb = era_tag(pg, cb[0] + 24 + 44, cb[1] + 24, col_["head"], kind="white", name=f"{cn}頭", parent=cn, h=56,
                     size=36)
        tri(pg, cb[0] + 24 + 18, (hb[1] + hb[3]) / 2, 36, 32, up, BLUE if up else SUB, f"{cn}三角", cn)
        items = col_["items"]
        iy0 = hb[3] + 20
        ih = (cb[3] - 20 - iy0 - 16 * (len(items) - 1)) / len(items)
        for j, it in enumerate(items):
            ib = (cb[0] + 20, iy0 + j * (ih + 16), cb[2] - 20, iy0 + j * (ih + 16) + ih)
            inn = f"{cn}項{j}"
            pg.d.rounded_rectangle(ib, 20, fill=WHITE)
            pg.reg(inn, cn, ib)
            tx = ib[0] + 24
            if it.get("logo"):
                logo_box(pg, it["logo"][0], tx, ib[1] + 20, 64, inn, f"{inn}LOGO", it["logo"][1])
                tx += logo_w(it["logo"][0], it["logo"][1], 64) + 16
            nrow = 64 if it.get("logo") else 44
            T(pg, (tx, ib[1] + 20 + nrow / 2), it["name"], fit_size(it["name"], 38, 900, ib[2] - 24 - tx, 30), 900,
              INK, f"{inn}名", inn, "lm")
            note_h = para_h(it["note"], 30, 500, ib[2] - ib[0] - 48) if it.get("note") else 0
            fs = fit_size(it["num"], 56, 900, ib[2] - ib[0] - 48, 40)
            nb = ink_box(it["num"], fs, 900)
            ny = ib[1] + 20 + nrow + 14 - nb[1]
            T(pg, (ib[0] + 24, ny), it["num"], fs, 900, BLUE if up else SUB, f"{inn}數", inn, "ls")
            nbot = ny + nb[3]
            if note_h:
                if nbot + 12 + note_h > ib[3] - 16:
                    raise ValueError(f"兩欄項目太擠：{it['name']}")
                para(pg, ib[0] + 24, nbot + 14, it["note"], 30, 500, SUB, ib[2] - ib[0] - 48, f"{inn}註", inn,
                     max_lines=2)
            elif nbot > ib[3] - 16:
                raise ValueError(f"兩欄項目太擠：{it['name']}")
    return box


def bars(pg, box, items, unit, highlight=None, name="長條", value_col=BLUE, logo=None):
    """直條圖（≥3 項才准用；兩點資料請用 big_compare／before_after）。
    items=[dict(label='2017', value=107.06, text='107.06', tag='')]；從 0 起算；
    值標 48/900 在柱頂、x 標 34/900 在柱下、tag 30/500（如「推算」）；unit 30/500 放左上角一次；
    highlight＝索引 → 該柱橘色；logo＝(代號, 名字標) 放左上角單位字前。"""
    if len(items) < 3:
        raise ValueError("bars 至少 3 項；兩點資料改用 big_compare 或 before_after")
    x0, y0, x1, y1 = box
    pg.reg(name, "page", box)
    ux = x0
    if logo:   # logo=(代號, 名字標)：畫在單位字左邊
        logo_box(pg, logo[0], x0, y0, 64, name, f"{name}LOGO", logo[1])
        ux = x0 + logo_w(logo[0], logo[1], 64) + 16
    T(pg, (ux, y0 + 32), unit, 30, 500, MUTE, f"{name}單位", name, "lm", num=0)
    has_tag = any(it.get("tag") for it in items)
    base_y = y1 - 60 - (44 if has_tag else 0)
    top_y = y0 + 64 + 76
    vmax = max(it["value"] for it in items)
    n = len(items)
    slot = (x1 - x0) / n
    bw = min(200, slot * 0.6)
    pg.d.rectangle((x0, base_y, x1, base_y + 3), fill=LINE)
    for i, it in enumerate(items):
        cx = x0 + slot * (i + 0.5)
        h = (base_y - top_y) * it["value"] / vmax
        col = ORANGE if i == highlight else value_col
        b = (cx - bw / 2, base_y - h, cx + bw / 2, base_y)
        pg.d.rounded_rectangle(b, 12, fill=col)
        pg.reg(f"{name}柱{i}", name, b)
        vt = it.get("text", str(it["value"]))
        T(pg, (cx, b[1] - 14), vt, fit_size(vt, 48, 900, slot - 16, 34), 900, ORANGE_D if i == highlight else INK,
          f"{name}值{i}", name, "ms")
        T(pg, (cx, base_y + 18), it["label"], 34, 900, SUB, f"{name}標{i}", name, "mt", num=0)
        if it.get("tag"):
            T(pg, (cx, base_y + 62), it["tag"], 30, 500, MUTE, f"{name}註{i}", name, "mt", num=0)
    return box


def line(pg, box, xlabels, series, ymax, legend=True, name="折線"):
    """折線圖（不畫 y 軸數字，只在點上標值，減少數字）。
    xlabels=['2017', '2019 Q2'...]（可含 '\\n' 換第 2 行口徑短字，如 '單季'）；
    series=[dict(name='台積電', vals=[55.9, None, ...], col=BLUE, text=['55.9%', ...], hollow={2},
                 dashed=False, pos='above'|'below', logo=('2330', None))]
    None＝查無不畫；hollow＝空心點（預估）；dashed＝虛線（口徑不同的點相連時用）；
    legend 放圖上方一列（≤3 項），有 logo 時畫在名稱前。"""
    x0, y0, x1, y1 = box
    pg.reg(name, "page", box)
    ly = y0
    if legend:
        lx = x0
        for k, s in enumerate(series):   # 順序：色點 → LOGO（選用）→ 名稱（名字標已寫名稱就不重複）
            pg.d.ellipse((lx, ly + 20, lx + 24, ly + 44), fill=s["col"])
            pg.reg(f"{name}圖例點{k}", name, (lx, ly + 20, lx + 24, ly + 44))
            lx += 24 + 12
            if s.get("logo"):
                logo_box(pg, s["logo"][0], lx, ly, 64, name, f"{name}圖例LOGO{k}", s["logo"][1])
                lx += logo_w(s["logo"][0], s["logo"][1], 64) + 12
                if _logo_src(s["logo"][0]) is None:
                    lx += 40
                    continue
            b = T(pg, (lx, ly + 32), s["name"], 34, 900, INK, f"{name}圖例{k}", name, "lm", num=0)
            lx = b[2] + 48
        ly += 64 + 24
    nl = max(len(x.split("\n")) for x in xlabels)
    py0, py1 = ly + 70, y1 - 20 - 44 * nl
    px0, px1 = x0 + 90, x1 - 90
    for g in range(5):
        gy = py1 - (py1 - py0) * g / 4
        pg.d.line((x0, gy, x1, gy), fill=LINE, width=2)
    n = len(xlabels)
    xs = [px0 + (px1 - px0) * i / (n - 1) for i in range(n)]
    for i, lab in enumerate(xlabels):
        for j, part in enumerate(lab.split("\n")):
            T(pg, (xs[i], py1 + 20 + j * 44), part, 34 if j == 0 else 30, 900 if j == 0 else 500,
              SUB if j == 0 else MUTE, f"{name}x{i}_{j}", name, "mt", num=0)

    def Y(v):
        return py1 - (py1 - py0) * v / ymax

    for k, s in enumerate(series):
        pts = [(xs[i], Y(v)) for i, v in enumerate(s["vals"]) if v is not None]
        for (ax, ay), (bx, by) in zip(pts, pts[1:]):
            if s.get("dashed"):
                L = ((bx - ax) ** 2 + (by - ay) ** 2) ** 0.5
                t = 0
                while t < L:
                    e = min(t + 22, L)
                    pg.d.line((ax + (bx - ax) * t / L, ay + (by - ay) * t / L, ax + (bx - ax) * e / L,
                               ay + (by - ay) * e / L), fill=s["col"], width=8)
                    t += 36
            else:
                pg.d.line((ax, ay, bx, by), fill=s["col"], width=8)
        for i, v in enumerate(s["vals"]):
            if v is None:
                continue
            cx, cy = xs[i], Y(v)
            r = 14
            hollow = i in s.get("hollow", set())
            pg.d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=WHITE if hollow else s["col"], outline=s["col"], width=6)
            pg.reg(f"{name}點{k}_{i}", name, (cx - r, cy - r, cx + r, cy + r))
            txt = s["text"][i]
            if s.get("pos", "above") == "above":
                T(pg, (cx, cy - 26), txt, 44, 900, s["col"] if s["col"] != GREY else SUB, f"{name}值{k}_{i}", name, "ms")
            else:
                T(pg, (cx, cy + 26), txt, 44, 900, s["col"] if s["col"] != GREY else SUB, f"{name}值{k}_{i}", name, "mt")
    return box


def flow_steps(pg, box, steps, name="流程"):
    """由上而下的流程（步驟之間畫向下箭頭）。steps 每項為 dict 或 dict 清單（清單＝同一列並排）：
    dict(tag='2018-09 起', title='第 3 波加稅', body='一句補充', kind='grey'|'blue'|'up'|'down')
    tag 膠囊 30/900；title 40/900（≤2 行）；body 32/500（≤2 行）。各列高度依內容，剩餘空白平均分到列間。"""
    x0, y0, x1, y1 = box
    pg.reg(name, "page", box)
    arrow_h = 44
    rows = [s if isinstance(s, list) else [s] for s in steps]

    def card_h(c, w):
        h = 24 + (48 + 16 if c.get("tag") else 0) + para_h(c["title"], 40, 900, w - 56, 54)
        if c.get("body"):
            h += 14 + para_h(c["body"], 32, 500, w - 56)
        return h + 28

    hs = []
    for r in rows:
        w = (x1 - x0 - GAP * (len(r) - 1)) / len(r)
        hs.append(max(card_h(c, w) for c in r))
    free = (y1 - y0) - sum(hs) - (len(rows) - 1) * (arrow_h + 32)
    if free < 0:
        raise ValueError("流程內容太多，請刪字或拆頁")
    extra = free / len(rows)
    y = y0
    for ri, r in enumerate(rows):
        w = (x1 - x0 - GAP * (len(r) - 1)) / len(r)
        h = hs[ri] + extra
        for k, c in enumerate(r):
            cb = (x0 + k * (w + GAP), y, x0 + k * (w + GAP) + w, y + h)
            cn = f"{name}{ri}_{k}"
            kind = c.get("kind", "grey")
            fill = {"grey": DOWN_L, "blue": BLUE_L, "up": BLUE_L, "down": DOWN_L, "white": WHITE}[kind]
            pg.d.rounded_rectangle(cb, 24, fill=fill, outline=BLUE if kind == "blue" else None,
                                   width=4 if kind == "blue" else 0)
            pg.reg(cn, name, cb)
            yy = cb[1] + 24 + (extra / 2)
            if c.get("tag"):
                tb = era_tag(pg, cb[0] + 28, yy, c["tag"], kind="solid" if kind == "blue" else "white",
                             name=f"{cn}標籤", parent=cn)
                yy = tb[3] + 16
            yb = para(pg, cb[0] + 28, yy, c["title"], 40, 900, INK, w - 56, f"{cn}題", cn, lead=54, max_lines=2)
            if c.get("body"):
                para(pg, cb[0] + 28, yb + 14, c["body"], 32, 500, SUB, w - 56, f"{cn}文", cn, max_lines=2)
        y += h
        if ri < len(rows) - 1:
            arrow_d(pg, (x0 + x1) / 2, y + 16, y + 16 + arrow_h, 64, BLUE, f"{name}箭{ri}", name)
            y += arrow_h + 32
    return box


def compare_rows(pg, box, rows, heads=("美方說法", "中方說法"), name="並列"):
    """立場並列表（不選邊：兩欄同色同字級）。rows=[dict(label='貿易逆差', left='…', right='…')]，≤4 列。
    左側 label 欄 200 寬（36/900，可 2 行）；右兩欄文字 34/500（≤3 行）；欄頭為兩個同款膠囊。"""
    if len(rows) > 4:
        raise ValueError("compare_rows 最多 4 列")
    x0, y0, x1, y1 = box
    pg.reg(name, "page", box)
    lw = 200
    cw = (x1 - x0 - lw - GAP * 2) / 2
    hx = [x0 + lw + GAP, x0 + lw + GAP * 2 + cw]
    for k, h in enumerate(heads):
        era_tag(pg, hx[k] + cw / 2, y0, h, kind="solid", name=f"{name}欄頭{k}", parent=name, align="c")
    ry0 = y0 + 48 + 16
    rh = (y1 - ry0 - 16 * (len(rows) - 1)) / len(rows)
    for i, r in enumerate(rows):
        rb = (x0, ry0 + i * (rh + 16), x1, ry0 + i * (rh + 16) + rh)
        rn = f"{name}列{i}"
        pg.d.rounded_rectangle(rb, 24, fill=WHITE, outline=LINE, width=2)
        pg.reg(rn, name, rb)
        lb = (rb[0] + 12, rb[1] + 12, rb[0] + lw, rb[3] - 12)
        pg.d.rounded_rectangle(lb, 18, fill=BLUE_L)
        pg.reg(f"{rn}題框", rn, lb)
        lh = para_h(r["label"], 36, 900, lw - 40, 48)
        para(pg, (lb[0] + lb[2]) / 2, (lb[1] + lb[3]) / 2 - lh / 2, r["label"], 36, 900, BLUE_D, lw - 40,
             f"{rn}題", f"{rn}題框", lead=48, max_lines=2, align="c")
        for k, key in enumerate(("left", "right")):
            cb = (hx[k], rb[1] + 12, hx[k] + cw, rb[3] - 12)
            cn = f"{rn}格{k}"
            pg.reg(cn, rn, cb)
            th = para_h(r[key], 34, 500, cw - 16, 48)
            para(pg, cb[0] + 8, (cb[1] + cb[3]) / 2 - th / 2, r[key], 34, 500, INK, cw - 16, f"{cn}字", cn, lead=48,
                 max_lines=3)
        pg.d.line((hx[1] - GAP / 2, rb[1] + 24, hx[1] - GAP / 2, rb[3] - 24), fill=LINE, width=2)
    return box


def logo_row(pg, box, title, moves, name="橫幅"):
    """一列 LOGO＋箭頭＋去處（如「廣達 → 林口」）。moves=[(代號, 名字標, 公司名, 去處)] ≤3 組；title 36/900。"""
    x0, y0, x1, y1 = box
    pg.d.rounded_rectangle(box, 24, fill=WHITE, outline=LINE, width=2)
    pg.reg(name, "page", box)
    T(pg, (x0 + 32, y0 + 28 + 38), title, 36, 900, INK, f"{name}題", name, "ls")
    n = len(moves)
    seg = (x1 - x0 - 64) / n
    cy = (y0 + 96 + y1) / 2
    for i, (code, lab, cname, dest) in enumerate(moves):
        sx = x0 + 32 + i * seg
        logo_box(pg, code, sx, cy - 36, 72, name, f"{name}LOGO{i}", lab)
        b = T(pg, (sx + logo_w(code, lab, 72) + 16, cy), cname, 36, 900, INK, f"{name}名{i}", name, "lm", num=0)
        arrow_r(pg, b[2] + 14, cy, b[2] + 70, 10, 30, ORANGE, f"{name}箭{i}", name)
        T(pg, (b[2] + 84, cy), dest, 36, 900, BLUE_D, f"{name}去{i}", name, "lm", num=0)
    return box


def next_page(pg, ep, q1, q2, next_line, cta="追蹤，下一篇接著看", hot=None, name="懸念"):
    """懸念頁（接下一篇）。q1／q2＝兩行大問句 72/900（hot＝q2 中要橘字加淡橘底線的片段，同封面鉤子）；
    中段 4 個階段圖塊（與封面同圖）：已讀＝淺藍底＋藍勾、下一篇＝白底黑圖橘框＋橘三角、其他＝灰；
    下方 next_line 40/900＋CTA 橘膠囊。整塊在 150～1302 間垂直置中。不放數字。"""
    import cover_v14_stage as st      # 封面方案 A 的圖示遮罩（只讀，不改）
    d = pg.d
    qs = [fit_size(q, 72, 900, CW, 52) for q in (q1, q2)]
    qb = [ink_box(q, z, 900) for q, z in zip((q1, q2), qs)]
    tile_w, gap, th, icon = 238, 16, 360, 170
    nb = ink_box(next_line, 40, 900)
    q_h = (qb[0][3] - qb[0][1]) + 30 + (qb[1][3] - qb[1][1]) + 8
    total = q_h + 64 + th + 64 + (nb[3] - nb[1]) + 40 + 64
    y = 150 + (SAFE_BOTTOM - 150 - total) / 2
    for k, (q, size, b) in enumerate(zip((q1, q2), qs, qb)):
        x = W / 2 - (b[0] + b[2]) / 2
        base = y - b[1]
        if k == 1 and hot and hot in q:
            pre = q[:q.index(hot)]
            hx0 = x + tw(pre, size, 900)
            hb = ImageDraw.Draw(Image.new("RGB", (4, 4))).textbbox((hx0, base), hot, font=F(size, 900), anchor="ls")
            hh = hb[3] - hb[1]
            mk = (hb[0] - 4, hb[3] - hh * 0.30, hb[2] + 4, hb[3] + 8)
            d.rounded_rectangle(mk, 8, fill=MARK)
            pg.reg("懸念底線", "marker", mk)
            T(pg, (x, base), pre, size, 900, INK, "懸念句2a", anchor="ls")
            T(pg, (hx0, base), hot, size, 900, ORANGE_D, "懸念句2b", "marker_text", anchor="ls")
            rest = q[q.index(hot) + len(hot):]
            if rest:
                T(pg, (hx0 + tw(hot, size, 900), base), rest, size, 900, INK, "懸念句2c", "marker_text2", anchor="ls")
            y = mk[3]
        else:
            bb = T(pg, (x, base), q, size, 900, INK, f"懸念句{k + 1}", anchor="ls")
            y = bb[3] + 30
    ty = y + 64
    pg.reg("階段列", "page", (40, ty, 1040, ty + th))
    lx0 = 40 + (1000 - 4 * tile_w - 3 * gap) / 2
    for i in range(4):
        x0 = lx0 + i * (tile_w + gap)
        tb = (x0, ty, x0 + tile_w, ty + th)
        tn = f"階段{i}"
        done, nxt = i < ep, i == ep
        if nxt:
            d.rounded_rectangle(tb, 26, fill=ORANGE)
            d.rounded_rectangle((tb[0] + 7, tb[1] + 7, tb[2] - 7, tb[3] - 7), 20, fill=WHITE)
        else:
            d.rounded_rectangle(tb, 26, fill=BLUE_L if done else DOWN_L)
        pg.reg(tn, "階段列", tb)
        cx = (tb[0] + tb[2]) / 2
        ib = (cx - icon / 2 - 8, tb[1] + 44, cx + icon / 2 + 8, tb[1] + 44 + icon + 16)
        d.rounded_rectangle(ib, 22, fill=WHITE, outline=None if nxt else (203, 213, 225), width=0 if nxt else 2)
        pg.reg(f"{tn}圖框", tn, ib)
        col = (17, 17, 17) if nxt else ((96, 120, 160) if done else (178, 188, 202))
        st.paste_icon(pg, STAGE_IMGS[i], icon, cx, (ib[1] + ib[3]) / 2, col)
        yr, nm = ERA[i]
        tc = INK if nxt else (BLUE_D if done else MUTE)
        T(pg, (cx, ib[3] + 40), yr, 36, 900, tc, f"{tn}年", tn, "mm", num=0)
        T(pg, (cx, ib[3] + 88), nm, 34, 900 if nxt else 700, tc, f"{tn}名", tn, "mm", num=0)
        if done:   # 已讀勾（線條，不用字元）
            gx, gy = tb[2] - 24, tb[1] + 24
            d.ellipse((gx - 18, gy - 18, gx + 18, gy + 18), fill=BLUE)
            d.line([(gx - 9, gy + 1), (gx - 2, gy + 8), (gx + 10, gy - 7)], fill=WHITE, width=5, joint="curve")
            pg.reg(f"{tn}勾", tn, (gx - 18, gy - 18, gx + 18, gy + 18))
    nx = lx0 + ep * (tile_w + gap) + tile_w / 2
    tri(pg, nx, ty + th + 34, 44, 28, True, ORANGE, "下一篇箭頭")
    y2 = ty + th + 64
    T(pg, (W / 2 - (nb[0] + nb[2]) / 2, y2 - nb[1]), next_line, 40, 900, INK, "下一篇句", anchor="ls")
    era_tag(pg, W / 2, y2 + (nb[3] - nb[1]) + 40, cta, kind="orange", name="CTA", h=64, size=34, align="c")


# ======================================================================
# 檢查與輸出
# ======================================================================
def audit(pg):
    """回傳問題清單（空＝通過）。"""
    issues = [i for i in check(pg)]
    named = {n: b for n, _, b in pg.boxes}
    for s, size, parent, _n in pg.texts:
        if size < MIN_FONT:
            issues.append(f"字級 {size} < 30：{s}")
    nums = sum(n for *_x, n in pg.texts)
    if nums > MAX_NUMS:
        issues.append(f"數字 {nums} 個 > {MAX_NUMS}：" + "、".join(s for s, _z, _p, n in pg.texts if n))
    hdr = {"header"}
    for n, p, b in pg.boxes:
        if n == "header" or p in hdr or p.startswith("EP") or p == "階段標籤" or p == "頁碼框":
            continue
        if b[0] < X0 - 1 or b[2] > X1 + 1 or b[1] < 128 or b[3] > SAFE_BOTTOM + 1:
            issues.append(f"{n} 超出安全區 {b}")
    tops = [(n, b) for n, p, b in pg.boxes if p == "page" and n != "header"]
    for i in range(len(tops)):
        for j in range(i + 1, len(tops)):
            a, b = tops[i][1], tops[j][1]
            hx = a[0] < b[2] and b[0] < a[2]
            vy = a[1] < b[3] and b[1] < a[3]
            if hx and not vy and min(abs(a[1] - b[3]), abs(b[1] - a[3])) < 16:
                issues.append(f"區塊間距 <16：{tops[i][0]} × {tops[j][0]}")
    _ = named
    return issues


def save(pg, path):
    """audit 通過才存檔；回傳數字個數。"""
    issues = audit(pg)
    if issues:
        raise SystemExit(f"{Path(path).name} 檢查未過：\n  " + "\n  ".join(issues))
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    pg.save(path)
    return sum(n for *_x, n in pg.texts), min(s for _a, s, p, _n in pg.texts)


def contact_sheet(paths, out, cols=4, tw_=360):
    """縮圖拼成一張（每張 360 寬＝手機縮圖約略大小），供人工逐頁看。"""
    ims = [Image.open(p).convert("RGB") for p in paths]
    th = int(tw_ * H / W)
    rows = -(-len(ims) // cols)
    sheet = Image.new("RGB", (cols * (tw_ + 16) + 16, rows * (th + 16) + 16), (203, 213, 225))
    for i, im in enumerate(ims):
        r, c = divmod(i, cols)
        sheet.paste(im.resize((tw_, th), Image.LANCZOS), (16 + c * (tw_ + 16), 16 + r * (th + 16)))
    sheet.save(out, quality=88)
