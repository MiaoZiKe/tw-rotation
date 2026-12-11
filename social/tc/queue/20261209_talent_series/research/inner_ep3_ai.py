"""近年台灣科技發展 EP3（AI 新世代，2023→2024）完整貼文。Andy 12-11 退件改版：
  比較期間改 2023→2024（AI 爆發反映在 2024）；四環節選真正吃到 AI 需求的公司，原因句寫 2024 AI 因果＋營收年增
  （查證：ep3_reasons_2024.md）；IC 前八名補信驊（伺服器 BMC）；拿掉 Andy 的看法頁。
頁序（9 張）：1 封面（AI 新世代，誰在搶人？）→ 2 AI 為何爆發（流程＋圖示＋LOGO）→ 3 訂單為何找上台灣（地圖＋輝達曲線）
  → 4 AI 新世代誰在搶人（數字卡＋各環節公司）→ 5～8 四環節 → 9 懸念接 EP4。
沿用 inner_ep2_covid.py 的元件（只讀不改），本檔只改期間、名單、原因句與第 2～4 頁。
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
Y1, Y2 = 2023, 2024


def load():
    out = {}
    with open(E2.CSV, encoding="utf-8") as f:
        for r in csv.DictReader(f):
            y = int(r["year"])
            if y in (Y1, Y2) and r["med"]:
                out.setdefault(r["code"], {})[y] = (int(float(r["n"])), float(r["med"]) / 10)
    return out


IC = [("5274", "信驊"), ("2379", "瑞昱"), ("5269", "祥碩"), ("8299", "群聯"), ("2454", "聯發科"),
      ("3443", "創意"), ("3035", "智原"), ("6643", "M31")]
FD = [("2330", "台積電"), ("3711", "日月光"), ("6239", "力成"), ("2449", "京元電"), ("2303", "聯電")]
EQ = [("6223", "旺矽"), ("6187", "萬潤"), ("3413", "京鼎"), ("3583", "辛耘"), ("3131", "弘塑")]
SYS = [("2376", "技嘉"), ("2382", "廣達"), ("2317", "鴻海"), ("3231", "緯創"), ("6669", "緯穎")]

# 原因句：每家一行「原因 → 結果」（2024 AI 因果＋營收年增），來源與信心見 ep3_reasons_2024.md
WHY = json.load(open(HERE / "ep3_why.json", encoding="utf-8"))
STAR = {"5274", "8299", "3443", "3035"}    # ★＝AI 伺服器／AI 晶片相關
WHY_TITLE = {"ic": "2024 AI 帶來什麼？　★＝AI 伺服器／晶片相關", "fd": "2024 年 AI 帶來什麼影響？",
             "eq": "2024 年 AI 帶來什麼影響？", "sys": "2024 年 AI 帶來什麼影響？"}

# 套進 EP2 元件
E2.DATA = load()
E2.Y1, E2.Y2 = Y1, Y2
E2.LATE = {}
E2.STAR = STAR
E2.WHY = WHY
E2.WHY_TITLE = WHY_TITLE
E2.PICK = {"ic": [c for c, _ in IC], "fd": [c for c, _ in FD], "eq": [c for c, _ in EQ], "sys": [c for c, _ in SYS]}


def seg_total(codes):
    """整體口徑（Andy 12-11「不該只有單間公司要整體」）：N 家合計平均年薪＝Σ(人數×平均薪資)÷Σ人數、人數合計，兩年同一批公司。"""
    tot = {Y1: [0, 0.0], Y2: [0, 0.0]}
    with open(E2.CSV, encoding="utf-8") as f:
        for r in csv.DictReader(f):
            y = int(r["year"])
            if r["code"] in codes and y in tot and r["avg"]:
                tot[y][0] += float(r["n"]); tot[y][1] += float(r["n"]) * float(r["avg"])
    (n1, p1), (n2, p2) = tot[Y1], tot[Y2]
    return (p2 / n2) / (p1 / n1) - 1, n2 / n1 - 1


SEG_TOTAL = {k: seg_total(v) for k, v in E2.PICK.items()}
E2.SEG_SUB = {k: f"年薪中位數（萬元）｜{len(E2.PICK[k])} 家合計：平均年薪 {a * 100:+.0f}%、人數 {b * 100:+.0f}%"
              for k, (a, b) in SEG_TOTAL.items()}
R = K.REPO
E2.LOGO_SRC.update({
    "3443": R / "data/logos/3443.png", "5269": R / "data/logos/hd/5269_commons0.png",
    "6643": R / "data/logos/6643.png", "3035": R / "data/logos/3035.png",
    "3711": R / "data/logos/3711.png", "2449": R / "data/logos/2449.png",
    "6223": R / "data/logos/6223.png", "6187": R / "data/logos/6187.png",
    "2308": R / "site/articles/logos/2308.png",
    "5274": R / "data/logos/5274.png", "6239": R / "data/logos/6239.png", "2376": R / "data/logos/2376.png",
    "OPENAI": E2.SER / "logo_user/openai_hi_andy.png",
    "NVDA": E2.SER / "logo_user/nvda_from_svg.png",     # site/articles/logos/NVDA.svg 經 svg_mini.py 轉檔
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


def p3_map(pg):
    top = K.page_title(pg, "AI 訂單為何找上台灣？", "美國大廠搶買 AI 晶片，2023～2024 一路暴增")
    world_map_ai(pg, (X0, top, X1, top + 440))
    y0 = top + 468
    K.T(pg, (X0, y0 + 20), NV["title"], 30, 900, INK, "曲線標", "page", "lm", num=0)
    K.T(pg, (X1, y0 + 20), NV["note"], 30, 900, K.ORANGE_D, "曲線註", "page", "rm", num=0)
    nv_line(pg, (X0, y0 + 56, X1, K.BODY_END))
    K.conclusion_bar(pg, NV["concl"], NV["concl_sub"])



# ---------------------------------------------------------------- 第 2 頁：AI 為何爆發（Andy 12-11：獨立一頁、生動、搭配圖示）
def draw_icon3(pg, kind, x, y, sz, parent):
    """EP3 新增向量圖示（藍＋橘，同 inner_ep2_covid.draw_icon 作法）；其他種類交回 EP2 的 draw_icon。"""
    from PIL import Image, ImageDraw
    if kind not in ("chat", "gpu", "wafer", "server", "cloud", "ship"):
        return E2.draw_icon(pg, kind, x, y, sz, parent)
    X, Y, SZ = x, y, sz
    can = Image.new("RGBA", (120, 120), (0, 0, 0, 0))
    d, O, B = ImageDraw.Draw(can), K.ORANGE, BLUE
    if kind == "chat":          # 兩個對話泡泡＋打字點：ChatGPT
        d.rounded_rectangle((6, 14, 86, 66), 16, fill=B)
        d.polygon([(22, 64), (16, 84), (40, 64)], fill=B)
        for k in range(3):
            d.ellipse((24 + k * 20, 34, 36 + k * 20, 46), fill=WHITE)
        d.rounded_rectangle((52, 60, 114, 100), 14, fill=O)
        d.polygon([(96, 98), (106, 114), (84, 98)], fill=O)
        d.rectangle((64, 74, 102, 80), fill=WHITE)
        d.rectangle((64, 84, 90, 88), fill=WHITE)
    elif kind == "gpu":         # 顯示卡：機板＋兩顆風扇＋金手指
        d.rounded_rectangle((4, 24, 116, 88), 10, fill=B)
        for cx in (34, 84):
            d.ellipse((cx - 22, 34, cx + 22, 78), fill=WHITE)
            d.ellipse((cx - 16, 40, cx + 16, 72), fill=O)
            d.ellipse((cx - 5, 51, cx + 5, 61), fill=WHITE)
        for k in range(8):
            d.rectangle((20 + k * 11, 88, 26 + k * 11, 100), fill=O)
    elif kind == "wafer":       # 晶圓：圓片＋格線＋橘色單顆晶片
        d.ellipse((8, 8, 112, 112), fill=B)
        for t in range(28, 100, 18):
            d.line((t, 14, t, 106), fill=(120, 160, 230), width=3)
            d.line((14, t, 106, t), fill=(120, 160, 230), width=3)
        d.rectangle((47, 47, 73, 73), fill=O)
        d.polygon([(50, 6), (70, 6), (60, 16)], fill=WHITE)
    elif kind == "server":      # 伺服器機櫃：三層＋指示燈
        d.rounded_rectangle((18, 4, 102, 116), 10, fill=B)
        for k in range(3):
            yy = 14 + k * 34
            d.rounded_rectangle((28, yy, 92, yy + 26), 6, fill=WHITE)
            d.ellipse((34, yy + 8, 44, yy + 18), fill=O)
            d.rectangle((52, yy + 10, 84, yy + 15), fill=(150, 180, 230))
    elif kind == "cloud":       # 雲＋向上箭頭：雲端資料中心
        d.ellipse((8, 44, 56, 92), fill=B)
        d.ellipse((34, 22, 92, 80), fill=B)
        d.ellipse((66, 46, 114, 94), fill=B)
        d.rectangle((30, 66, 92, 94), fill=B)
        d.polygon([(60, 40), (80, 62), (68, 62), (68, 84), (52, 84), (52, 62), (40, 62)], fill=O)
    elif kind == "ship":        # 貨櫃船：出口
        d.polygon([(6, 72), (114, 72), (98, 104), (20, 104)], fill=B)
        for k, col in enumerate((O, (120, 160, 230), O)):
            d.rectangle((22 + k * 28, 46, 46 + k * 28, 70), fill=col)
        d.rectangle((50, 22, 74, 44), fill=(120, 160, 230))
        d.line((14, 110, 106, 110), fill=(120, 160, 230), width=5)
    bb = can.getbbox()
    can = can.crop(bb)
    r = SZ / max(can.size)
    can = can.resize((round(can.width * r), round(can.height * r)), Image.LANCZOS)
    ox, oy = int(X + (SZ - can.width) / 2), int(Y + (SZ - can.height) / 2)
    pg.im.paste(can, (ox, oy), can)
    pg.reg(f"{parent}圖示", parent, (ox, oy, ox + can.width, oy + can.height))


FLOW = [   # Andy 12-11：OpenAI → 需要 GPU（輝達）→ 台積電代工＋CoWoS → 台灣廠組 AI 伺服器 → 出貨美國雲端
    dict(icon="chat", title="OpenAI 推出 ChatGPT", body="2022-11 上線，全世界搶著用 AI", logos=["OPENAI"]),
    dict(icon="gpu", title="AI 需要大量 GPU 運算", body="訓練、回答都靠輝達的 AI 晶片", logos=["NVDA"]),
    dict(icon="wafer", title="台積電代工＋CoWoS 封裝", body="輝達 GPU 在台灣做出來", logos=["2330"], tw=True),
    dict(icon="server", title="台灣廠組成 AI 伺服器", body="廣達、鴻海、緯創、緯穎組裝", logos=["2382", "2317", "3231", "6669"], tw=True),
    dict(icon="cloud", title="出貨美國雲端大廠", body="放進資料中心，供全世界用 AI", logos=[], us=True),
]


def flow_ai(pg, box, name="流程"):
    x0, y0, x1, y1 = box
    pg.reg(name, "page", box)
    n, ah = len(FLOW), 30
    h = (y1 - y0 - ah * (n - 1)) / n
    for i, st in enumerate(FLOW):
        top = y0 + i * (h + ah)
        cb = (x0, top, x1, top + h)
        cn = f"{name}{i}"
        tw_ = st.get("tw")
        pg.d.rounded_rectangle(cb, 24, fill=K.BLUE_L if tw_ else WHITE, outline=BLUE if tw_ else LINE, width=4 if tw_ else 2)
        pg.reg(cn, name, cb)
        cy = top + h / 2
        # 步驟號（橘圓）
        nb = (x0 + 18, cy - 24, x0 + 66, cy + 24)
        pg.d.ellipse(nb, fill=K.ORANGE)
        pg.reg(f"{cn}號", cn, nb)
        K.T(pg, (x0 + 42, cy), str(i + 1), 32, 900, WHITE, f"{cn}號字", f"{cn}號", "mm", num=0)
        # 圖示（白底圓）
        isz = 96
        ib = (x0 + 80, cy - isz / 2 - 6, x0 + 80 + isz + 12, cy + isz / 2 + 6)
        pg.d.ellipse(ib, fill=WHITE, outline=(203, 213, 225), width=2)
        pg.reg(f"{cn}圖框", cn, ib)
        draw_icon3(pg, st["icon"], ib[0] + 18, ib[1] + 18, isz - 24, f"{cn}圖框")
        tx = ib[2] + 22
        # LOGO 區（右側）
        lg = st["logos"]
        if len(lg) == 1:
            lw = 200 if lg[0] == "NVDA" else 92
            lx = x1 - 24 - lw
            ok = E2.logo_slot(pg, lg[0], lx, cy, lw, 60 if lw > 100 else 76, cn, f"{cn}LOGO")
        elif lg:
            lw = 2 * 112 + 10
            lx = x1 - 20 - lw
            ok = True
            for k, c in enumerate(lg):
                r_, q = divmod(k, 2)
                ok &= E2.logo_slot(pg, c, lx + q * 122, cy - 25 + r_ * 50, 112, 42, cn, f"{cn}LOGO{k}")
        else:
            lx, ok = x1 - 24, True
        if not ok:
            raise SystemExit(f"第 2 頁 LOGO 缺檔：{lg}")
        if st.get("us"):
            ub = K.era_tag(pg, x1 - 24 - (K.tw("美國", 30, 900) + 40), cy - 24, "美國", kind="solid", name=f"{cn}美國", parent=cn)
            lx = ub[0]
        if tw_:
            K.era_tag(pg, lx - 16 - (K.tw("台灣", 30, 900) + 40), cy - 24, "台灣", kind="orange", name=f"{cn}台灣", parent=cn)
            lx -= K.tw("台灣", 30, 900) + 40 + 16
        maxw = lx - 16 - tx
        for s_, fs, wt in ((st["title"], 38, 900), (st["body"], 30, 500)):
            if K.tw(s_, fs, wt) > maxw:
                raise SystemExit(f"第 2 頁字太長：{s_}（{K.tw(s_, fs, wt):.0f} > {maxw:.0f}）")
        K.T(pg, (tx, cy - 22), st["title"], 38, 900, INK, f"{cn}題", cn, "lm", num=0)
        K.T(pg, (tx, cy + 26), st["body"], 30, 500, SUB, f"{cn}文", cn, "lm")
        if i < n - 1:
            K.arrow_d(pg, x0 + 42, top + h + 4, top + h + ah - 4, 34, K.ORANGE, f"{name}箭{i}", name)


def p2_why(pg):
    top = K.page_title(pg, "AI 為什麼突然爆發？", "一張圖看懂：ChatGPT 的訂單怎麼來到台灣")
    flow_ai(pg, (X0, top, X1, K.BODY_END))
    K.conclusion_bar(pg, "AI 越紅，台灣越忙", "晶片、封裝、伺服器都在台灣完成")


P4 = json.load(open(HERE / "ep3_p3.json", encoding="utf-8"))
SEGS = [("IC 設計", IC), ("代工封測", FD), ("設備", EQ), ("伺服器", SYS)]


def company_block(pg, box, name="收錄"):
    """Andy 12-11：統計頁補「只有那些公司」——四個環節各列本篇收錄公司（小 LOGO＋名稱），IC 八家分兩排。"""
    x0, y0, x1, y1 = box
    pg.d.rounded_rectangle(box, 24, fill=K.BLUE_L)
    pg.reg(name, "page", box)
    K.T(pg, (x0 + 28, y0 + 34), "本篇收錄的公司", 34, 900, INK, f"{name}標", name, "lm", num=0)
    K.T(pg, (x1 - 28, y0 + 34), "★＝AI 伺服器／晶片相關", 30, 700, K.ORANGE_D, f"{name}註", name, "rm", num=0)
    rows = []
    for seg, lst in SEGS:
        if len(lst) > 5:
            rows += [(seg, lst[:4]), ("", lst[4:])]
        else:
            rows.append((seg, lst))
    top = y0 + 66
    rh = (y1 - 14 - top) / len(rows)
    tag_w = max(K.tw(sg, 30, 900) for sg, _ in SEGS) + 36
    for r, (seg, lst) in enumerate(rows):
        cy = top + rh * r + rh / 2
        if seg:
            tb = (x0 + 24, cy - 24, x0 + 24 + tag_w, cy + 24)
            pg.d.rounded_rectangle(tb, 24, fill=BLUE_D)
            pg.reg(f"{name}段{r}", name, tb)
            K.T(pg, ((tb[0] + tb[2]) / 2, cy), seg, 30, 900, WHITE, f"{name}段字{r}", f"{name}段{r}", "mm", num=0)
        x = x0 + 24 + tag_w + 14
        # 美編必修：字標型 LOGO 太小 → 每列剩餘寬度平均分給 LOGO 槽（最寬 84）
        base = sum(6 + 46 + 6 + K.tw(nm + ("★" if c in STAR else ""), 30, 900) + 10 + 8 for c, nm in lst)
        lw = min(84, 46 + int((x1 - 12 - x - base) // len(lst)))
        for c, nm in lst:
            lab = nm + ("★" if c in STAR else "")
            w = 6 + lw + 6 + K.tw(lab, 30, 900) + 10
            cb = (x, cy - 25, x + w, cy + 25)
            pg.d.rounded_rectangle(cb, 14, fill=WHITE, outline=LINE, width=2)
            cn = f"{name}{r}_{c}"
            pg.reg(cn, name, cb)
            if not E2.logo_slot(pg, c, x + 6, cy, lw, 36, cn, f"{cn}LOGO"):
                raise SystemExit(f"{nm} 沒有 LOGO（Andy：提到公司就有 LOGO）")
            K.T(pg, (x + 6 + lw + 6, cy), lab, 30, 900, INK, f"{cn}名", cn, "lm", num=0)
            x = cb[2] + 8
        if x - 8 > x1 - 12:
            raise SystemExit(f"收錄公司列超寬：{seg}")


def mini_cards(pg, box, cards, name="徵才卡"):
    """2×2 精簡數字卡（騰出下方給「本篇收錄的公司」）：上排 LOGO／圖示＋標題；下排大數字＋註。"""
    x0, y0, x1, y1 = box
    pg.reg(name, "page", box)
    cw, ch = (x1 - x0 - K.GAP) / 2, (y1 - y0 - K.GAP) / 2
    for i, c in enumerate(cards):
        r, k = divmod(i, 2)
        cb = (x0 + k * (cw + K.GAP), y0 + r * (ch + K.GAP), x0 + k * (cw + K.GAP) + cw, y0 + r * (ch + K.GAP) + ch)
        cn = f"{name}{i}"
        pg.d.rounded_rectangle(cb, 24, fill=K.BLUE_L)
        pg.reg(cn, name, cb)
        lx, ly = cb[0] + 26, cb[1] + 22
        code = c["logo"][0]
        if code.startswith("icon:"):
            draw_icon3(pg, code[5:], lx, ly, 56, cn)
            ok = True
        else:
            pg.d.rounded_rectangle((lx, ly, lx + 56, ly + 56), 12, fill=WHITE)
            pg.reg(f"{cn}LOGO底", cn, (lx, ly, lx + 56, ly + 56))
            ok = E2.logo_slot(pg, code, lx + 4, ly + 28, 48, 48, f"{cn}LOGO底", f"{cn}LOGO")
        if not ok:
            raise SystemExit(f"{c['label']} 沒有 LOGO")
        K.T(pg, (lx + 56 + 14, ly + 28), c["label"], 34, 900, INK, f"{cn}標", cn, "lm", num=0)
        nb = K.ink_box(c["num"], 80, 900)
        base = cb[3] - 26
        e = K.T(pg, (lx - nb[0], base), c["num"], 80, 900, BLUE, f"{cn}數字", cn, "ls")
        K.T(pg, (e[2] + 18, base - 6), c["note"], 30, 500, SUB, f"{cn}註", cn, "ls")
        if K.tw(c["label"], 34, 900) + 70 > cw - 40 or e[2] + 18 + K.tw(c["note"], 30, 500) > cb[2] - 16:
            raise SystemExit(f"數字卡超寬：{c['label']}")


def p4_hiring(pg):
    top = K.page_title(pg, P4["title"], P4["sub"])
    cb_top = top + 404
    mini_cards(pg, (X0, top, X1, cb_top - 20), P4["cards"])
    company_block(pg, (X0, cb_top, X1, K.BODY_END))
    K.conclusion_bar(pg, P4["concl"], P4["concl_sub"])


def p8_next(pg):
    K.next_page(pg, EP, "AI 不只會聊天，", "開始自己做事了？", "下一篇 EP4：AI Agent",
                cta="追蹤，下一篇接著看", hot="自己做事")


PAGES = [
    ("2_why_ai.jpg", p2_why, True),
    ("3_ai.jpg", p3_map, True),
    ("4_hiring.jpg", p4_hiring, True),
    ("5_ic_design.jpg", E2.rank_page("IC 設計：AI 相關前八名", IC, "ic", "設計"), True),
    ("6_foundry.jpg", E2.rank_page("晶圓代工與封測：五大廠", FD, "fd", "代工"), True),
    ("7_equipment.jpg", E2.rank_page("台廠設備：AI 擴產五家", EQ, "eq", "設備"), True),
    ("8_system.jpg", E2.rank_page("AI 伺服器：五家", SYS, "sys", "系統"), True),
    ("9_next.jpg", p8_next, False),
]


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    import cover_ep3_ai as CV
    CV.make(OUT / "1_cover.jpg")
    report = {"1_cover.jpg": "research/cover_ep3_ai.py（EP2 定案版型；鉤子 AI 新世代，誰在搶人？；23 家合計平均年薪 +15%）", "seg_total": {k: [round(a * 100, 1), round(b * 100, 1)] for k, (a, b) in SEG_TOTAL.items()}, "min_label_gap_rule_px": E2.MIN_GAP}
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
