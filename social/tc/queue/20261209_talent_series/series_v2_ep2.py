"""第 2 篇（疫情）v2：依 research/outline_v2.md 第 2 篇逐頁規格。
共用函式取自 series_render.py（不改動）。輸出 ep2_v2/。
執行：python3 social/tc/queue/20261209_talent_series/series_v2_ep2.py
"""
from series_render import *  # noqa: F401,F403
from series_render import (HERE, BLUE, BLUE_L, ORANGE, ORANGE_D, ORANGE_L, INK, SUB, MUTE, WHITE, LINE,  # noqa: F401
                           F, Page, check, wrap_check, _ensure_fonts, ERAS, GREY, GREY_L, PH_BG, TSMC_C, MTK_C,
                           CUR, inner, title, read_box, legend, line_chart, columns, cover, logo, dashed, json)

E = ERAS["covid"]
C, DK, LT = E["col"], E["dk"], E["lt"]
SLATE = (71, 85, 105)
PURPLE = (124, 58, 237)


def wl(pg, s, font, maxw):
    """依像素寬度逐字折行。"""
    out, cur = [], ""
    for ch in s:
        if pg.d.textlength(cur + ch, font=font) > maxw and cur:
            out.append(cur)
            cur = ch
        else:
            cur += ch
    if cur:
        out.append(cur)
    return out


def para(pg, x, y, s, size, wt, col, maxw, name, parent, lh=None):
    f = F(size, wt)
    lh = lh or int(size * 1.4)
    for i, ln in enumerate(wl(pg, s, f, maxw)):
        pg.text((x, y), ln, f, col, f"{name}{i}", parent)
        y += lh
    return y


def ring(pg, cx, cy, r, frac, name, parent, col=C, w=30):
    bb = (cx - r, cy - r, cx + r, cy + r)
    pg.d.ellipse(bb, outline=GREY_L, width=w)
    pg.d.arc(bb, start=-90, end=-90 + 360 * frac, fill=col, width=w)
    pg.reg(name, parent, bb)


def cover_art(pg):
    pg.d.rounded_rectangle((72, 192, 1008, 676), 24, fill=LT)
    pg.reg("插圖", "圖卡", (72, 192, 1008, 676))
    # 水面
    pg.d.rectangle((72, 600, 1008, 676), fill=(186, 230, 253))
    # 貨櫃堆
    cols = [C, (100, 116, 139), BLUE, (14, 116, 144), (148, 163, 184), (29, 78, 160)]
    k = 0
    for row in range(4):
        for i in range(5 - row if row else 5):
            x = 110 + i * 150 + row * 75
            y = 576 - row * 78
            pg.d.rectangle((x, y, x + 140, y + 70), fill=cols[(k + row) % len(cols)])
            for t in range(1, 6):
                pg.d.line((x + t * 23, y + 6, x + t * 23, y + 64), fill=(255, 255, 255, 90), width=2)
            k += 1
    # 吊車
    pg.d.rectangle((790, 290, 810, 600), fill=INK)
    pg.d.rectangle((870, 290, 890, 600), fill=INK)
    pg.d.rectangle((760, 262, 1000, 290), fill=INK)
    pg.d.rectangle((400, 262, 1000, 282), fill=SLATE)
    pg.d.line((470, 282, 470, 360), fill=INK, width=5)
    pg.d.rectangle((440, 360, 500, 392), fill=ORANGE)


def ep():
    T = 10
    CUR.update(i=1, T=T)
    out = []
    out.append(("cover", cover(2, "covid", "全球停擺，", [("台灣出口", INK), ("為何創新高？", ORANGE_D)],
                               cover_art, btn="右滑看背景 ›››")))

    # P2 時間軸
    pg = inner(2, T, "covid")
    title(pg, "疫情三年發生什麼", "封城、遠距、缺晶片、塞港，到 2022 下半年轉冷")
    pg.card((40, 318, 1040, 972), "時間軸卡")
    rows = [("2020 年初", "疫情擴散，遠距上班上課成常態"),
            ("2020-04 起", "台灣連續 253 天無本土病例"),
            ("2020 下半年", "8 吋晶圓產能吃緊、調漲報價"),
            ("2020-12", "單月出口 330 億、單季 972 億美元"),
            ("2021 年", "缺晶片擴及汽車業"),
            ("2021-09", "貨櫃運價高點 10,377 美元／櫃"),
            ("2022 Q2 起", "客戶開始調庫存"),
            ("2022-09～12", "出口連 4 個月負成長，12 月 −12.1%")]
    pg.d.line((100, 350, 100, 940), fill=GREY_L, width=6)
    for i, (d, s) in enumerate(rows):
        y = 366 + i * 76
        hot = i >= 6
        pg.d.ellipse((84, y - 16, 116, y + 16), fill=ORANGE_D if hot else C)
        pg.reg(f"點{i}", "時間軸卡", (84, y - 16, 116, y + 16))
        pg.text((140, y), d, F(30, 900), ORANGE_D if hot else DK, f"日{i}", "時間軸卡", anchor="lm")
        wrap_check(pg, s, F(28, 700), 600)
        pg.text((410, y), s, F(28, 700), INK, f"事{i}", "時間軸卡", anchor="lm")
    read_box(pg, 996, "怎麼讀", [("2020 年遠距需求拉高", True), ("2021 年缺貨擴到汽車", False), ("2022 下半年去庫存", False)])
    out.append(("timeline", pg))

    # P3 需求為何暴增
    pg = inner(3, T, "covid")
    title(pg, "需求為何突然暴增", "需求變多，8 吋產能多年沒加，缺貨就擴散")
    pg.card((40, 318, 1040, 690), "稼動卡")
    ring(pg, 250, 504, 120, 0.9, "環形", "稼動卡")
    pg.text((250, 504), "90%", F(60, 900), DK, "環字", "環形", anchor="mm")
    pg.text((420, 392), "8 吋晶圓廠稼動率", F(38, 900), INK, "稼標", "稼動卡")
    pg.text((420, 452), "90% 以上", F(64, 900), DK, "稼值", "稼動卡")
    pg.text((420, 546), "2020-11，部分超過 100%", F(30, 700), INK, "稼註", "稼動卡")
    pg.text((420, 596), "報導引述業界，非單一公司公告", F(26, 500), SUB, "稼註2", "稼動卡")
    cells = [("遠距需求", "財政部列為 2020 出口動能；經濟部：筆電、平板、網通、顯示卡接單"),
             ("5G 手機", "半導體含量比 4G 手機多約 30～40%（報導引述估計，非官方）"),
             ("8 吋產能", "多年沒加產能，需求一來就吃緊，缺貨跟著擴散")]
    for i, (h, s) in enumerate(cells):
        x0 = 40 + i * 340
        b = (x0, 714, x0 + 320, 984)
        pg.card(b, f"格{i}", fill=LT)
        pg.text((x0 + 28, 740), h, F(34, 900), DK, f"格標{i}", f"格{i}")
        para(pg, x0 + 28, 796, s, 27, 500, INK, 264, f"格文{i}_", f"格{i}", lh=38)
    read_box(pg, 1004, "怎麼讀", [("遠距要筆電和網通", True), ("5G 手機晶片用更多", False), ("8 吋產能多年沒加", False)])
    out.append(("demand", pg))

    # P4 為何台灣受惠
    pg = inner(4, T, "covid")
    title(pg, "為何偏偏是台灣", "官方說法與本站整理（推論）分開看")
    L = (40, 318, 528, 776)
    R = (552, 318, 1040, 776)
    pg.card(L, "官方欄", fill=LT)
    pg.card(R, "推論欄", fill=PH_BG)
    pg.text((70, 344), "官方說法", F(36, 900), DK, "官標", "官方欄")
    y = 404
    for i, s in enumerate(["財政部：防疫得當後獲得轉單", "財政部：半導體先進製程優勢", "財政部：遠距商機、年底拉貨",
                           "經濟部：美國推動 5G 與疫情下遠距需求"]):
        y = para(pg, 70, y, s, 28, 700, INK, 430, f"官{i}_", "官方欄", lh=38) + 20
    pg.d.rounded_rectangle((576, 340, 576 + 250, 392), 26, fill=ORANGE_L)
    pg.reg("推論章", "推論欄", (576, 340, 826, 392))
    pg.text((701, 366), "本站整理（推論）", F(28, 900), ORANGE_D, "推論章字", "推論章", anchor="mm")
    y = 416
    for i, s in enumerate(["①晶圓代工、封測、IC 設計、PCB、組裝同在一條鏈，交期短",
                           "②疫情初期工廠沒有大規模停工（253 天無本土病例）",
                           "③先進製程領先"]):
        y = para(pg, 576, y, s, 28, 700, INK, 440, f"推{i}_", "推論欄", lh=38) + 20
    c1 = (40, 800, 640, 984)
    c2 = (664, 800, 1040, 984)
    pg.card(c1, "比重卡")
    ring(pg, 140, 892, 52, 0.5351, "比重環", "比重卡", w=22)
    pg.text((222, 836), "電子零組件＋資通視聽", F(28, 700), INK, "比重標", "比重卡")
    pg.text((222, 878), "占 2020 出口", F(28, 700), INK, "比重標2", "比重卡")
    pg.text((222, 920), "53.51%", F(48, 900), DK, "比重值", "比重卡")
    pg.card(c2, "GDP卡")
    pg.text((694, 836), "2020 GDP 成長率", F(28, 700), INK, "GDP標", "GDP卡")
    pg.text((694, 878), "（初步）", F(28, 700), INK, "GDP標2", "GDP卡")
    pg.text((694, 920), "3.11%", F(48, 900), DK, "GDP值", "GDP卡")
    read_box(pg, 1006, "怎麼讀", [("左欄是官方說法", True), ("右欄是本站推論", False), ("出口一半以上靠電子", False)])
    out.append(("why_taiwan", pg))

    # P5 受惠與受壓
    pg = inner(5, T, "covid")
    title(pg, "受惠與受壓的產業", "同一波需求，有人訂單衝高，有人缺料或先降溫")
    A = (40, 318, 528, 988)
    B = (552, 318, 1040, 988)
    pg.card(A, "受惠欄", fill=LT)
    pg.card(B, "受壓欄", fill=PH_BG)
    pg.text((70, 344), "受惠", F(38, 900), DK, "惠標", "受惠欄")
    pg.text((582, 344), "受壓／先降溫", F(38, 900), SLATE, "壓標", "受壓欄")
    left = [("資通訊產品外銷訂單 2020→2021", "1,644.4→1,930.7 億美元"),
            ("電子產品外銷訂單 2020→2021", "1,614.4→2,074 億美元"),
            ("前十大晶圓代工 2021 Q4", "單季產值 295.5 億美元，連 10 季創高"),
            ("電子零組件出口 2022", "逾 2,000 億美元，+16.4%")]
    y = 412
    for i, (lab, v) in enumerate(left):
        pg.text((70, y), lab, F(24, 500), SUB, f"惠名{i}", "受惠欄")
        y = para(pg, 70, y + 34, v, 30, 900, INK, 430, f"惠值{i}_", "受惠欄", lh=40) + 38
    ry = 412
    pg.text((582, ry), "汽車業（全球，預測）2021", F(24, 500), SUB, "壓名0", "受壓欄")
    ry = para(pg, 582, ry + 34, "缺晶片，損失營收約 2,100 億美元、少產約 770 萬輛", 30, 900, INK, 430, "壓值0_", "受壓欄", lh=40) + 40
    for i, (code, nm, v) in enumerate([("5347", "世界先進・8 吋代工", "2022 Q4 營收季減 30.3%"),
                                       ("3034", "聯詠・驅動 IC", "2022 營收 −18.77%")], 1):
        logo(pg, code, 582, ry, 64, "受壓欄")
        pg.text((662, ry + 2), nm, F(24, 500), SUB, f"壓名{i}", "受壓欄")
        para(pg, 662, ry + 34, v, 30, 900, INK, 360, f"壓值{i}_", "受壓欄", lh=40)
        ry += 150
    read_box(pg, 1006, "怎麼讀", [("左欄：訂單衝上來", True), ("右欄：缺料或先降溫", False), ("同一波有快有慢", False)])
    out.append(("industries", pg))

    # P6 出口與訂單
    pg = inner(6, T, "covid")
    title(pg, "出口與訂單前後", "2019→2022 出口約多 45.6%，年底轉負成長")
    pg.card((40, 318, 1040, 800), "雙柱卡")
    pg.text((80, 346), "億美元", F(30, 900), INK, "單位", "雙柱卡")
    legend(pg, 560, 336, [("出口", DK, LT, None, C), ("外銷訂單", SLATE, PH_BG, None, SLATE)], "雙柱卡")
    data = [("2019", 3293.4, None), ("2020", 3452.8, 5336.6), ("2021", 4464.5, 6741.3), ("2022", 4795.2, 6667.9)]
    base, vmax, hmax = 740, 7000, 280
    pg.d.line((70, base, 1010, base), fill=GREY_L, width=3)
    for i, (yr, ex, od) in enumerate(data):
        cx = 70 + 940 / 4 * (i + 0.5)
        pg.text((cx, base + 14), yr, F(30, 700), SUB, f"年{i}", "雙柱卡", anchor="mt")
        for j, (v, col, dx) in enumerate([(ex, C, -53), (od, SLATE, 53)]):
            bx = cx + dx
            if v is None:
                pg.text((bx, base - 20), "未列", F(26, 700), GREY, f"缺{i}", "雙柱卡", anchor="mb")
                continue
            h = hmax * v / vmax
            pg.d.rounded_rectangle((bx - 48, base - h, bx + 48, base), 8, fill=col)
            pg.reg(f"柱{i}{j}", "雙柱卡", (bx - 48, base - h, bx + 48, base - 1))
            pg.text((bx, base - h - 8), f"{v:,.1f}", F(24, 900), col, f"柱值{i}{j}", "雙柱卡", anchor="mb")
    mc = (40, 820, 1040, 990)
    pg.card(mc, "年增卡")
    pg.text((80, 842), "2022-12 單月年增率", F(30, 900), INK, "年增標", "年增卡")
    zx = 620
    pg.d.line((zx, 890, zx, 976), fill=GREY, width=3)
    for i, (nm, v, ln) in enumerate([("出口", "−12.1%", 12.1), ("外銷訂單", "−23.2%", 23.2)]):
        cy = 910 + i * 46
        pg.text((80, cy), nm, F(28, 700), SUB, f"年增名{i}", "年增卡", anchor="lm")
        pg.d.rounded_rectangle((zx - ln * 15, cy - 14, zx, cy + 14), 6, fill=ORANGE_D)
        pg.reg(f"年增條{i}", "年增卡", (zx - ln * 15, cy - 14, zx, cy + 14))
        pg.text((zx + 24, cy), v, F(30, 900), ORANGE_D, f"年增值{i}", "年增卡", anchor="lm")
    read_box(pg, 1006, "怎麼讀", [("2021 出口年增 29.4%", True), ("2022 全年仍創新高", False), ("年底單月已轉負", False)])
    out.append(("export_orders", pg))

    # P7 台積電獲利
    pg = inner(7, T, "covid")
    title(pg, "台積電獲利前後", "2019 對比 2022：營收約 2.1 倍、稅後純益約 2.9 倍")
    pg.card((40, 318, 1040, 920), "獲利卡")
    logo(pg, "2330", 76, 344, 60, "獲利卡")
    pg.text((156, 374), "億元新台幣", F(30, 900), INK, "單位", "獲利卡", anchor="lm")
    legend(pg, 560, 346, [("2019", SLATE, PH_BG, None, (148, 163, 184)), ("2022", DK, LT, None, C)], "獲利卡")
    base, vmax, hmax = 790, 24000, 330
    pg.d.line((70, base, 1010, base), fill=GREY_L, width=3)
    groups = [("營收", 10699.85, 22638.91, "營收約 2.1 倍"), ("稅後純益", 3452.64, 10165.3, "純益約 2.9 倍")]
    for g, (nm, a, b, chip) in enumerate(groups):
        cx = 70 + 940 / 2 * (g + 0.5)
        pg.text((cx, base + 14), nm, F(32, 900), INK, f"組名{g}", "獲利卡", anchor="mt")
        for j, (v, col, dx) in enumerate([(a, (148, 163, 184), -85), (b, C, 85)]):
            bx = cx + dx
            h = hmax * v / vmax
            pg.d.rounded_rectangle((bx - 70, base - h, bx + 70, base), 10, fill=col)
            pg.reg(f"柱{g}{j}", "獲利卡", (bx - 70, base - h, bx + 70, base - 1))
            pg.text((bx, base - h - 8), f"{v:,.2f}" if v > 9999 or nm == "營收" else f"{v:,.1f}", F(26, 900), SLATE if j == 0 else DK, f"值{g}{j}", "獲利卡", anchor="mb")
        cw = pg.d.textlength(chip + "（本站計算）", font=F(26, 900)) + 40
        cb = (cx - cw / 2, 858, cx + cw / 2, 906)
        pg.d.rounded_rectangle(cb, 24, fill=ORANGE_L)
        pg.reg(f"倍數{g}", "獲利卡", cb)
        pg.text((cx, 882), chip + "（本站計算）", F(26, 900), ORANGE_D, f"倍數字{g}", f"倍數{g}", anchor="mm")
    read_box(pg, 944, "怎麼讀", [("營收約 2.1 倍", True), ("稅後純益約 2.9 倍", True), ("比的是 2019 對 2022", False)])
    out.append(("tsmc_profit", pg))

    # P8 從滿載到降溫
    pg = inner(8, T, "covid")
    title(pg, "從滿載到降溫", "運價、稼動率一起看：2021 最熱，2022 年底轉冷")

    def mini(box, name, head, sub, pts, ymin, ymax, col, vtxts, last_dash, chip, code=None):
        pg.card(box, name)
        pg.text((box[0] + 30, box[1] + 28), head, F(34, 900), INK, f"{name}標", name)
        pg.text((box[0] + 30, box[1] + 78), sub, F(24, 500), SUB, f"{name}副", name)
        if code:
            logo(pg, code, box[2] - 96, box[1] + 24, 64, name)
        top, base = box[1] + 200, box[3] - 150
        xs = [box[0] + 100, (box[0] + box[2]) / 2 - 10, box[2] - 110]
        Y = lambda v: base - (base - top) * (v - ymin) / (ymax - ymin)  # noqa: E731
        pg.d.line((box[0] + 24, base, box[2] - 24, base), fill=GREY_L, width=3)
        for k in range(2):
            a, b = (xs[k], Y(pts[k][1])), (xs[k + 1], Y(pts[k + 1][1]))
            if last_dash and k == 1:
                dashed(pg, [a, b], col, w=4, dash=12, gap=10)
            else:
                pg.d.line((*a, *b), fill=col, width=7)
        for k, (xl, v) in enumerate(pts):
            x, y = xs[k], Y(v)
            hollow = last_dash and k == 2
            pg.d.ellipse((x - 10, y - 10, x + 10, y + 10), fill=WHITE, outline=col, width=5)
            pg.text((x, y - 22), vtxts[k], F(28, 900), col, f"{name}值{k}", name, anchor="mb")
            pg.text((x, base + 14), xl, F(24, 700), SUB, f"{name}x{k}", name, anchor="mt")
        cw = pg.d.textlength(chip, font=F(26, 900)) + 36
        cb = (box[0] + 30, box[3] - 74, box[0] + 30 + cw, box[3] - 26)
        pg.d.rounded_rectangle(cb, 24, fill=ORANGE_L)
        pg.reg(f"{name}章", name, cb)
        pg.text(((cb[0] + cb[2]) / 2, (cb[1] + cb[3]) / 2), chip, F(26, 900), ORANGE_D, f"{name}章字", f"{name}章", anchor="mm")

    mini((40, 318, 528, 900), "運價卡", "貨櫃運價", "Drewry 指數・美元／40 呎櫃",
         [("2019 平均", 1420), ("2021-09", 10377), ("2022-12-22", 2120)], 0, 11500, C,
         ["1,420", "10,377", "2,120"], False, "高點約 7.3 倍（本站計算）")
    mini((552, 318, 1040, 900), "稼動卡", "聯電稼動率", "季報・單位 %",
         [("2020 Q4", 99), ("2022 Q4", 90), ("2023 Q1", 70)], 50, 108, DK,
         ["99%", "90%", "預期約 70%"], True, "2023 Q1 為預期，非實績", code="2303")
    read_box(pg, 924, "怎麼讀", [("運價高點約 7 倍", True), ("稼動率 99% 到 90%", False), ("隔年首季預期約 7 成", False)])
    out.append(("cooling", pg))

    # P9 薪資與分紅
    pg = inner(9, T, "covid")
    title(pg, "薪資中位數與分紅", "上：非主管中位數｜下：分紅總額÷人數，口徑不同")
    pg.card((40, 318, 1040, 690), "薪資卡")
    pg.text((70, 340), "非主管全時員工薪資中位數・萬元／年", F(28, 900), INK, "薪資標", "薪資卡")
    ser = [("2330", TSMC_C, {2019: 159.6, 2021: 185.1, 2022: 243.5}),
           ("2454", MTK_C, {2019: 233.9, 2021: 399.2, 2022: 374.7}),
           ("3034", PURPLE, {2019: 239.8, 2021: 401.8, 2022: 322.2}),
           ("2354", SLATE, {2019: 238.8, 2021: 339.0, 2022: 163.4})]
    X, Y = line_chart(pg, (60, 384, 730, 684), [2019, 2020, 2021, 2022], [(c, d) for _, c, d in ser], 130, 420, [],
                      "薪資卡", missing=(2020,))
    pg.text((X[2020], 450), "查無", F(26, 900), GREY, "查無", "繪圖區", anchor="mm")
    ys = sorted([(Y(d[2022]), code, c, d) for code, c, d in ser])
    pos = [y for y, *_ in ys]
    for i in range(1, len(pos)):
        pos[i] = max(pos[i], pos[i - 1] + 66)
    for (y0, code, c, d), py in zip(ys, pos):
        pct = (d[2022] / d[2019] - 1) * 100
        logo(pg, code, 752, py - 22, 44, "薪資卡")
        pg.text((808, py - 6), f"{d[2019]:.1f}→{d[2022]:.1f}", F(25, 900), c if c != MTK_C else ORANGE_D, f"端{code}", "薪資卡", anchor="lm")
        pg.text((808, py + 20), f"{pct:+.1f}%".replace("-", "−"), F(25, 900), c if c != MTK_C else ORANGE_D, f"幅{code}", "薪資卡", anchor="lm")
    pg.card((40, 706, 1040, 996), "分紅卡")
    pg.text((70, 726), "公告分紅總額÷人數（推算）・萬元／人", F(28, 900), INK, "分紅標", "分紅卡")
    legend(pg, 70, 768, [("台積電", TSMC_C, BLUE_L, "2330"), ("聯電（台灣員工）", DK, LT, "2303")], "分紅卡")
    pg.text((1010, 794), "虛線柱＝人數口徑不同", F(24, 500), SUB, "虛線註", "分紅卡", anchor="rm")
    tsmc = {2019: 102.96, 2020: 139, 2021: 124.9, 2022: 186.77}
    umc = {2020: 16.6, 2021: 31.8}
    base, hmax, vmax = 946, 100, 190
    pg.d.line((70, base, 1010, base), fill=GREY_L, width=3)
    for i, yr in enumerate([2019, 2020, 2021, 2022]):
        cx = 70 + 940 / 4 * (i + 0.5)
        pg.text((cx, base + 8), str(yr), F(26, 700), SUB, f"分年{yr}", "分紅卡", anchor="mt")
        v = tsmc[yr]
        h = hmax * v / vmax
        bx = cx - 52
        if yr == 2021:
            pg.d.rounded_rectangle((bx - 45, base - h, bx + 45, base), 8, fill=WHITE, outline=TSMC_C, width=4)
        else:
            pg.d.rounded_rectangle((bx - 45, base - h, bx + 45, base), 8, fill=TSMC_C)
        pg.reg(f"分柱{yr}", "分紅卡", (bx - 45, base - h, bx + 45, base - 1))
        pg.text((bx, base - h - 6), f"{v:g}" if yr != 2022 else "186.77", F(24, 900), TSMC_C, f"分值{yr}", "分紅卡", anchor="mb")
        ux = cx + 52
        if yr in umc:
            hu = hmax * umc[yr] / vmax
            pg.d.rounded_rectangle((ux - 45, base - hu, ux + 45, base), 8, fill=C)
            pg.reg(f"聯柱{yr}", "分紅卡", (ux - 45, base - hu, ux + 45, base - 1))
            pg.text((ux, base - hu - 6), f"約 {umc[yr]}", F(24, 900), DK, f"聯值{yr}", "分紅卡", anchor="mb")
        else:
            pg.text((ux, base - 14), "查無", F(24, 700), GREY, f"聯缺{yr}", "分紅卡", anchor="mb")
    read_box(pg, 1006, "怎麼讀", [("上圖：非主管中位數", True), ("下圖：分紅＝總額÷人數", False), ("2020 年度中位數查無", False)])
    out.append(("pay", pg))

    # P10 懸念
    pg = inner(10, T, "covid")
    title(pg, "訂單轉冷那年，誰上線？", "下一篇：2022-11-30，ChatGPT 上線之後")
    pg.card((40, 318, 1040, 700), "預告卡")
    pg.d.line((120, 372, 120, 650), fill=GREY_L, width=6)
    nodes = [("2022-09～12", "出口連 4 個月負成長", "12 月外銷訂單 −23.2%（年增率）", ORANGE_D),
             ("2022-11-30", "ChatGPT 上線", "", DK)]
    for i, (d, a, b, col) in enumerate(nodes):
        y = 372 + i * 160
        pg.d.ellipse((100, y - 20, 140, y + 20), fill=col)
        pg.reg(f"預點{i}", "預告卡", (100, y - 20, 140, y + 20))
        pg.text((176, y - 24), d, F(32, 900), col, f"預日{i}", "預告卡", anchor="lm")
        pg.text((176, y + 22), a, F(38, 900), INK, f"預事{i}", "預告卡", anchor="lm")
        if b:
            pg.text((176, y + 72), b, F(28, 500), SUB, f"預補{i}", "預告卡", anchor="lm")
    pg.card((40, 724, 1040, 984), "意義卡", fill=LT)
    pg.text((76, 752), "對你代表什麼", F(36, 900), DK, "意義標", "意義卡")
    y = para(pg, 76, 812, "看到訂單、稼動率、庫存三個數字一起轉向，就知道景氣在換檔，徵才與分紅通常也會跟著調整。", 30, 700, INK, 880, "意義文", "意義卡", lh=46)
    pg.text((76, y + 8), "（後半句為本站整理）", F(26, 500), SUB, "意義註", "意義卡")
    read_box(pg, 1006, "怎麼讀", [("高點不是常態", True), ("看訂單、稼動率、庫存", False), ("下一篇看 GPT 之後", False)])
    out.append(("next", pg))
    return out


if __name__ == "__main__":
    _ensure_fonts()
    d = HERE / "ep2_v2"
    d.mkdir(exist_ok=True)
    for old in d.glob("*.jpg"):
        old.unlink()
    rep, allok = {}, True
    for k, (name, pg) in enumerate(ep()):
        fn = f"{k + 1}_{name}"
        pg.save(d / f"{fn}.jpg")
        res = check(pg)
        rep[fn] = {"元素數": len(pg.boxes), "問題": res}
        allok &= not res
        print(fn, len(pg.boxes), "重疊檢查：", res or "無")
    (d / "overlap_report.json").write_text(json.dumps(rep, ensure_ascii=False, indent=1))
    print("全部：", "無重疊" if allok else "有問題")
