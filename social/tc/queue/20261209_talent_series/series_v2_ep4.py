"""科技人才變化 第 4 篇 v2（AI Agent 與文字生影片，2024～2026）輪播產圖（1080×1350）。
依 research/outline_v2.md「第 4 篇」逐頁規格；共用函式取自 series_render.py（不改該檔）。
執行：python3 social/tc/queue/20261209_talent_series/series_v2_ep4.py
輸出：ep4_v2/*.jpg ＋ ep4_v2/overlap_report.json（最後一頁 A 版為主檔，B 版另存 10_next_B_backup.jpg）。
"""
from __future__ import annotations

import json
from pathlib import Path

from PIL import Image

from series_render import *  # noqa: F401,F403
from series_render import ERAS, CUR, LOGO_DIR, GREY, GREY_L, PH_BG, TSMC_C, MTK_C, BOX  # noqa: F401
from carousel_kit import _ensure_fonts

HERE = Path(__file__).resolve().parent
OUT = HERE / "ep4_v2"
NV_LOGO = HERE.parents[3] / "data" / "logos" / "tc" / "nvidia.com.png"   # 輝達：站上現有檔

ERAS["ai"]["yr"] = "2024～2026"   # 只改本程式執行期的時期籤字樣，不動 series_render.py
E = ERAS["ai"]
T = 10


# ---------------- 小工具 ----------------

def wrap(pg, s, font, maxw):
    lines, cur = [], ""
    for ch in s:
        if cur and pg.d.textlength(cur + ch, font=font) > maxw and ch not in "，。、；：）」％%":
            lines.append(cur)
            cur = ch
        else:
            cur += ch
    if cur:
        lines.append(cur)
    return lines


def para(pg, x, y, s, font, fill, maxw, name, parent, lh=None):
    lh = lh or int(font.size * 1.3)
    for i, ln in enumerate(wrap(pg, s, font, maxw)):
        pg.text((x, y), ln, font, fill, f"{name}{i}", parent)
        y += lh
    return y


def nv_logo(pg, x, y, size, parent):
    im = Image.open(NV_LOGO).convert("RGBA")
    bb = im.getbbox()
    if bb:
        im = im.crop(bb)
    r = min(size / im.width, size / im.height)
    im = im.resize((max(1, int(im.width * r)), max(1, int(im.height * r))), Image.LANCZOS)
    pg.im.paste(im, (int(x + (size - im.width) / 2), int(y + (size - im.height) / 2)), im)
    pg.reg("LOGOnvda", parent, (x, y, x + size, y + size))


def head_ok(t):
    assert len(t) <= 14, f"頁標超過 14 字：{t}"


def rb(pg, y0, lines, head="怎麼讀"):
    for s, _ in lines:
        assert len(s) <= 18, f"怎麼讀超過 18 字：{s}"
    read_box(pg, y0, head, lines)


# ---------------- 封面 ----------------

def draw_cover(pg):
    pg.d.rounded_rectangle((72, 192, 520, 244), 26, fill=E["lt"])
    pg.reg("圖例框", "圖卡", (72, 192, 520, 244))
    pg.text((296, 218), "需求從單台到整櫃", F(30, 900), E["dk"], "圖例字", "圖例框", anchor="mm")
    # 伺服器機櫃（示意）
    rack = (110, 282, 350, 656)
    pg.d.rounded_rectangle(rack, 20, fill=(226, 232, 240))
    pg.reg("機櫃", "圖卡", rack)
    for i in range(6):
        y = 304 + i * 56
        pg.d.rounded_rectangle((130, y, 330, y + 42), 10, fill=WHITE)
        pg.d.ellipse((144, y + 13, 160, y + 29), fill=E["col"] if i % 2 == 0 else ORANGE)
        pg.d.rounded_rectangle((176, y + 15, 310, y + 27), 6, fill=(203, 213, 225))
    # 箭頭
    pg.d.line((380, 470, 520, 470), fill=E["dk"], width=10)
    pg.d.polygon([(520, 444), (566, 470), (520, 496)], fill=E["dk"])
    pg.reg("箭頭", "圖卡", (380, 444, 566, 496))
    # 人與問號
    for i, cx in enumerate((650, 780)):
        col = E["col"] if i == 0 else (96, 140, 220)
        pg.d.ellipse((cx - 36, 350, cx + 36, 422), fill=col)
        pg.d.rounded_rectangle((cx - 58, 440, cx + 58, 600), 36, fill=col)
        pg.reg(f"人{i}", "圖卡", (cx - 58, 350, cx + 58, 600))
    qmark(pg, 920, 474, 52, ORANGE_D, "問號", "圖卡")


# ---------------- 內頁 ----------------

def p2():
    pg = inner(2, T, "ai")
    head_ok("推理、機櫃與影片")
    title(pg, "推理、機櫃與影片", "2024～2026：上線的與已收掉的並排看")
    card = (40, 318, 1040, 990)
    pg.card(card, "時間軸卡")
    rows = [
        ("2024-02", "OpenAI 預覽過文字生影片 Sora", True, None),
        ("2024-09", "o1 預覽，推理模型成趨勢", False, None),
        ("2025-01-20", "DeepSeek-R1 發布，API 較 o1 低最多 95%", False, None),
        ("2025-03", "GTC：輝達稱 CPO 交換器下半年出貨", False, "nv"),
        ("2025 Q2 起", "GB200 機櫃逐步放量，導入液冷", False, None),
        ("2025-09-30", "Sora 2 與 Sora App 發表過", True, None),
        ("2026-03-24", "OpenAI 宣布關閉 Sora", True, None),
        ("2026-04-26", "Sora 網頁與 App 已停止服務", True, None),
        ("2026-09-24", "Sora API 已停止", True, None),
        ("AI Agent", "產品發表日：查無可引用來源", None, None),
    ]
    pg.d.line((112, 350, 112, 960), fill=GREY_L, width=6)
    for i, (d, t, grey, lg) in enumerate(rows):
        cy = 376 + i * 64
        if grey is None:   # 查無列
            pg.d.ellipse((96, cy - 16, 128, cy + 16), fill=WHITE, outline=GREY, width=4)
            pg.reg(f"點{i}", "時間軸卡", (96, cy - 16, 128, cy + 16))
            pg.text((150, cy), d, F(28, 900), MUTE, f"日{i}", "時間軸卡", anchor="lm")
            wrap_check(pg, t, F(28, 700), 660)
            pg.text((345, cy), t, F(28, 700), MUTE, f"事{i}", "時間軸卡", anchor="lm")
            continue
        pg.d.ellipse((96, cy - 16, 128, cy + 16), fill=GREY if grey else E["col"])
        pg.reg(f"點{i}", "時間軸卡", (96, cy - 16, 128, cy + 16))
        pg.text((150, cy), d, F(28, 900), MUTE if grey else E["dk"], f"日{i}", "時間軸卡", anchor="lm")
        wrap_check(pg, t, F(28, 700), 600 if lg else 660)
        pg.text((345, cy), t, F(28, 700), SUB if grey else INK, f"事{i}", "時間軸卡", anchor="lm")
        if lg == "nv":
            nv_logo(pg, 968, cy - 22, 44, "時間軸卡")
    rb(pg, 1006, [("2025 年推理成本降", True), ("機櫃開始改用液冷", False), ("Sora 在 2026 已收掉", False)])
    return pg


def p3():
    pg = inner(3, T, "ai")
    head_ok("台灣接到哪一段")
    title(pg, "台灣接到哪一段", "從單台伺服器擴到整櫃：散熱電源連接綁一起")
    tl = (40, 318, 1040, 470)
    pg.card(tl, "小時間軸")
    pg.d.line((140, 410, 940, 410), fill=GREY_L, width=6)
    for k, (cx, dt, ds) in enumerate([(240, "2024 Q4", "GB200 小量出貨"), (740, "2025 Q2 起", "逐步放量，導入液冷")]):
        pg.d.ellipse((cx - 16, 394, cx + 16, 426), fill=E["col"])
        pg.reg(f"節點{k}", "小時間軸", (cx - 16, 394, cx + 16, 426))
        pg.text((cx, 358), dt, F(30, 900), E["dk"], f"節日{k}", "小時間軸", anchor="mm")
        pg.text((cx, 448), ds, F(28, 700), INK, f"節說{k}", "小時間軸", anchor="mm")
    # 左：報導與研調
    L = (40, 494, 530, 900)
    pg.card(L, "事實卡")
    pg.text((70, 520), "報導與研調", F(34, 900), E["dk"], "事實標", "事實卡")
    y = para(pg, 70, 586, "GB200：2024 Q4 小量，2025 Q2 起逐步放量（TrendForce）", F(26, 700), INK, 430, "事一", "事實卡", 34)
    y = para(pg, 70, y + 14, "GB200 NVL72 機櫃導入液冷（媒體報導）", F(26, 700), INK, 430, "事二", "事實卡", 34)
    y = para(pg, 70, y + 14, "機櫃把散熱、電源、連接綁一起（本站整理）", F(26, 700), INK, 430, "事三", "事實卡", 34)
    # 右：公司說法
    R = (550, 494, 1040, 900)
    pg.card(R, "說法卡")
    pg.text((580, 520), "公司說法", F(34, 900), ORANGE_D, "說法標", "說法卡")
    nv_logo(pg, 748, 518, 44, "說法卡")
    for k, code in enumerate(["2317", "3324", "3017"]):
        logo(pg, code, 802 + k * 56, 518, 44, "說法卡")
    y = para(pg, 580, 586, "鴻海稱第一家量產出貨 GB200", F(26, 700), INK, 430, "說一", "說法卡", 34)
    y = para(pg, 580, y + 14, "雙鴻、奇鋐：水冷板與分歧管通過輝達認證，不等於出貨量", F(26, 700), INK, 430, "說二", "說法卡", 34)
    y = para(pg, 580, y + 14, "奇鋐 2025 資本支出預估逾 50 億（公司預估）", F(26, 700), INK, 430, "說三", "說法卡", 34)
    assert y < 892, y
    rb(pg, 924, [("機櫃把散熱電源綁一起", True), ("認證不等於出貨量", False), ("公司說法已標明", False)])
    return pg


def p4():
    pg = inner(4, T, "ai")
    head_ok("徵才增加與減少")
    title(pg, "徵才增加與減少", "104 稱「位移效應」：人才在科技業內部換位置")
    for name, box, ttl, col in [("增加卡", (40, 318, 530, 900), "增加", E["dk"]),
                                ("減少卡", (550, 318, 1040, 900), "減少與停止", MUTE)]:
        pg.card(box, name)
        chip = (box[0] + 30, 346, box[0] + 30 + int(pg.d.textlength(ttl, font=F(32, 900))) + 40, 400)
        pg.d.rounded_rectangle(chip, 27, fill=E["lt"] if name == "增加卡" else GREY_L)
        pg.reg(name + "籤", name, chip)
        pg.text(((chip[0] + chip[2]) / 2, 373), ttl, F(32, 900), col, name + "籤字", name + "籤", anchor="mm")

    def item(x, y, label, val, subs, vcol, parent, k, code=None):
        lx = x
        if code:
            logo(pg, code, x, y - 4, 44, parent)
            lx = x + 56
        pg.text((lx, y), label, F(28, 900), INK, f"項名{k}", parent)
        pg.text((x, y + 44), val, F(40, 900), vcol, f"項值{k}", parent)
        for j, sb in enumerate(subs):
            wrap_check(pg, sb, F(26, 500), 440)
            pg.text((x, y + 100 + j * 32), sb, F(26, 500), SUB, f"項說{k}{j}", parent)

    item(70, 424, "半導體業每月徵才", "2.7 萬 → 4.1 萬", ["2024 下半年→2026・104"], E["dk"], "增加卡", 0)
    item(70, 574, "緯穎全球員工", "4,725 → 10,635 人", ["2021→2024・永續報告"], E["dk"], "增加卡", 1, "6669")
    item(70, 724, "光收發模組預估出貨", "+56.5%", ["2025 逾 3,190 萬個・TrendForce"], E["dk"], "增加卡", 2)
    item(580, 424, "軟體網路業每月徵才", "比高峰期少", ["104 報告・高峰月份核不到"], SUB, "減少卡", 3)
    item(580, 574, "文字生影片 Sora", "已停止服務", ["App 04-26・API 09-24（2026）"], SUB, "減少卡", 4)
    para(pg, 580, 740, "「位移效應」是 104 的用語", F(26, 700), MUTE, 430, "註", "減少卡", 32)
    rb(pg, 924, [("左欄徵才增加", True), ("右欄徵才減少", True), ("影片工具已有收掉的", False)])
    return pg


def p5():
    pg = inner(5, T, "ai")
    head_ok("徵才人數前後對比")
    title(pg, "徵才人數前後對比", "104 科技業人才報告書：半導體增、軟體網路減")
    items = [("2024 下半年", 2.7, GREY, "2.7 萬", ""), ("2026", 4.1, E["col"], "4.1 萬", "")]
    columns(pg, (40, 318, 600, 900), items, 5, head="半導體業每月徵才", name="柱卡", vfont=44)
    a = (620, 318, 1040, 600)
    pg.card(a, "軟體卡")
    pg.text((650, 344), "軟體網路業", F(34, 900), INK, "軟體標", "軟體卡")
    y = para(pg, 650, 410, "每月徵才比高峰期少", F(30, 900), SUB, 360, "軟體說", "軟體卡", 40)
    para(pg, 650, y + 16, "高峰月份核不到，這組不畫柱", F(26, 500), MUTE, 360, "軟體註", "軟體卡", 34)
    b = (620, 624, 1040, 900)
    pg.card(b, "缺口卡")
    pg.text((650, 650), "科技業人才缺口", F(34, 900), INK, "缺口標", "缺口卡")
    pg.text((650, 712), "19.3 萬", F(64, 900), E["dk"], "缺口值", "缺口卡")
    para(pg, 650, 796, "2026-04 報告，每月供需落差，不是在職人數", F(26, 500), SUB, 360, "缺口說", "缺口卡", 32)
    rb(pg, 924, [("半導體徵才變多", True), ("軟體網路徵才變少", True), ("缺口是供需落差", False)])
    return pg


def p6():
    pg = inner(6, T, "ai")
    head_ok("電子業加班變多")
    title(pg, "電子業加班變多", "主計總處：電子零組件業加班連 29 個月年增")
    card = (40, 318, 1040, 900)
    pg.card(card, "加班卡")
    pg.text((80, 346), "每月加班小時", F(34, 900), INK, "加班標", "加班卡")
    legend(pg, 80, 408, [("2024-11 反推值", SUB, PH_BG, None, GREY), ("2025-11", E["dk"], E["lt"], None, E["col"])], "加班卡")
    groups = [("電子零組件製造業", 18.1, 20.9, "連 29 個月年增"), ("電腦電子光學製品業", 14.8, 16.4, "連 16 個月年增"),
              ("製造業整體", 17.4, 17.4, "增長連 17 月後停止")]
    base, ph, vmax = 804, 250, 24
    pg.d.line((70, base, 1010, base), fill=GREY_L, width=3)
    slot = 920 / 3
    for i, (nm, a, b, note) in enumerate(groups):
        cx = 80 + slot * (i + 0.5)
        for k, (v, col, txt) in enumerate([(a, GREY, f"約 {a}"), (b, E["col"], f"{b}")]):
            x0 = cx - 104 + k * 112
            h = ph * v / vmax
            pg.d.rounded_rectangle((x0, base - h, x0 + 96, base), 10, fill=col)
            pg.reg(f"柱{i}{k}", "加班卡", (x0, base - h, x0 + 96, base - 1))
            pg.text((x0 + 48, base - h - 8), txt, F(30, 900), SUB if k == 0 else E["dk"], f"柱值{i}{k}", "加班卡", anchor="mb")
        wrap_check(pg, nm, F(28, 900), 300)
        pg.text((cx, base + 12), nm, F(28, 900), INK, f"業名{i}", "加班卡", anchor="mt")
        wrap_check(pg, note, F(26, 500), 300)
        pg.text((cx, base + 50), note, F(26, 500), SUB, f"業註{i}", "加班卡", anchor="mt")
    rb(pg, 924, [("2024-11 是反推值", True), ("電子零組件多 2.8 小時", False), ("製造業整體持平", False)])
    return pg


def p7():
    pg = inner(7, T, "ai")
    head_ok("伺服器出貨預估")
    title(pg, "伺服器出貨預估", "TrendForce 歷次預估，非實績，發布時間不同")
    L = (40, 318, 640, 900)
    pg.card(L, "折線卡")
    legend(pg, 70, 342, [("AI 伺服器出貨年增", E["dk"], E["lt"], None, E["col"])], "折線卡")
    line_chart(pg, (60, 430, 620, 880), [2023, 2024, 2025], [(E["col"], {2023: 38.4, 2024: 41.5, 2025: 24.0})], 0, 50,
               [(0, 2023, "+38.4%", 16, -38), (0, 2024, "+41.5%", 0, -38), (0, 2025, "約 +24%", -14, -38)], "折線卡")
    R = (660, 318, 1040, 900)
    columns(pg, R, [("逾 3,190 萬個", 56.5, E["col"], "+56.5%", "")], 70, head="光收發模組", name="光卡", vfont=44, xfont=28)
    rb(pg, 924, [("全是 TrendForce 預估", True), ("2025 年增預估下修", False), ("光模組預估多 56.5%", False)])
    return pg


def p8():
    pg = inner(8, T, "ai")
    head_ok("非主管薪資一年變化")
    title(pg, "非主管薪資一年變化", "證交所非主管全時員工薪資中位數，2024→2025")
    card = (40, 318, 1040, 900)
    pg.card(card, "薪資卡")
    pg.text((70, 340), "單位：萬元／年；變化為本站計算", F(28, 700), SUB, "薪資標", "薪資卡")
    rows = [("2404", "漢唐", "設備材料", 167.4, 202.4, 20.9), ("2330", "台積電", "晶圓代工", 264.5, 316.2, 19.5),
            ("3131", "弘塑", "設備材料", 155.9, 183.1, 17.4), ("2382", "廣達", "系統廠", 149.0, 171.6, 15.2),
            ("2308", "台達電", "零組件", 154.3, 166.5, 7.9), ("2317", "鴻海", "系統廠", 193.7, 202.8, 4.7),
            ("2454", "聯發科", "IC 設計", 343.8, 355.2, 3.3), ("2385", "群光", "零組件", 199.0, 192.0, -3.5)]
    SEGC = dict(SEG)
    SEGC["零組件"] = SEG["供應商"]
    top, rh = 388, 62
    mid, half, lim = 780, 130, 25
    pg.d.line((mid, top, mid, top + rh * len(rows)), fill=GREY, width=3)
    for i, (code, nm, seg, a, b, ch) in enumerate(rows):
        cy = top + rh * i + rh / 2
        logo(pg, code, 66, cy - 24, 48, "薪資卡")
        pg.text((126, cy), nm, F(30, 900), INK, f"名{i}", "薪資卡", anchor="lm")
        col, lt = SEGC[seg]
        w = pg.d.textlength(seg, font=F(26, 900)) + 28
        cb = (262, cy - 20, 262 + w, cy + 20)
        pg.d.rounded_rectangle(cb, 20, fill=lt)
        pg.reg(f"籤{i}", "薪資卡", cb)
        pg.text(((cb[0] + cb[2]) / 2, cy), seg, F(26, 900), col, f"籤字{i}", f"籤{i}", anchor="mm")
        pg.text((430, cy), f"{a}→{b}", F(26, 700), SUB, f"值{i}", "薪資卡", anchor="lm")
        L = max(6, half * min(abs(ch), lim) / lim)
        if ch >= 0:
            r = (mid, cy - 18, mid + L, cy + 18)
            pg.d.rounded_rectangle(r, 8, fill=col)
            pg.reg(f"條{i}", "薪資卡", r)
            pg.text((r[2] + 10, cy), f"+{ch:.1f}%", F(30, 900), col, f"變{i}", "薪資卡", anchor="lm")
        else:
            r = (mid - L, cy - 18, mid, cy + 18)
            pg.d.rounded_rectangle(r, 8, fill=GREY)
            pg.reg(f"條{i}", "薪資卡", r)
            pg.text((r[0] - 10, cy), f"−{abs(ch):.1f}%", F(30, 900), MUTE, f"變{i}", "薪資卡", anchor="rm")
    rb(pg, 924, [("同口徑比 2024→2025", True), ("設備與代工漲幅較大", False), ("零組件有漲有跌", False)])
    return pg


def p9():
    pg = inner(9, T, "ai")
    head_ok("公告分紅總額變化")
    title(pg, "公告分紅總額變化", "公司公告員工分紅總額（億元），不算平均")
    card = (40, 318, 1040, 770)
    pg.card(card, "分紅卡")
    pg.text((70, 336), "各列自己比長度，不跨公司比", F(28, 700), SUB, "分紅標", "分紅卡")
    rows = [("2330", "台積電", "2024", "2025", 1405.9, 2061.45, "+46.6%"),
            ("2382", "廣達", "2023", "2024", 30.03, 38.87, "+29.4%"),
            ("2324", "仁寶", "2023", "2024", 7.51, 8.14, "+8.4%")]
    for i, (code, nm, y0, y1, a, b, ch) in enumerate(rows):
        cy = 464 + i * 132
        logo(pg, code, 70, cy - 30, 60, "分紅卡")
        pg.text((146, cy), nm, F(32, 900), INK, f"名{i}", "分紅卡", anchor="lm")
        for k, (yr, v, col) in enumerate([(y0, a, GREY), (y1, b, E["col"])]):
            by = cy - 42 + k * 46
            L = 340 * v / b
            pg.text((372, by + 18), yr, F(26, 700), SUB, f"年{i}{k}", "分紅卡", anchor="rm")
            r = (390, by, 390 + L, by + 36)
            pg.d.rounded_rectangle(r, 8, fill=col)
            pg.reg(f"條{i}{k}", "分紅卡", r)
            pg.text((r[2] + 10, by + 18), f"{v:,.2f}".rstrip("0").rstrip(".") if v < 100 else f"{v:,.2f}".rstrip("0").rstrip("."),
                    F(26, 900), SUB if k == 0 else E["dk"], f"值{i}{k}", "分紅卡", anchor="lm")
        pg.text((1010, cy), ch, F(36, 900), E["dk"], f"變{i}", "分紅卡", anchor="rm")
    c2 = (40, 794, 1040, 900)
    pg.card(c2, "月數卡", fill=E["lt"])
    pg.text((70, 812), "對照：104 調查 2025 預估年終", F(28, 900), E["dk"], "月數標", "月數卡")
    pg.text((70, 856), "半導體業 1.98 個月　全產業 1.56 個月", F(30, 900), INK, "月數值", "月數卡")
    rb(pg, 924, [("柱子是公告總額", True), ("廣達仁寶不算平均", False), ("年度不同已標柱下", False)])
    return pg


def p10(ver):
    pg = inner(10, T, "ai")
    if ver == "A":
        head_ok("四次浪潮，人怎麼移？")
        title(pg, "四次浪潮，人怎麼移？", "下一篇：四段人才變化一次對照")
        lines = [("每波受惠環節不同", True), ("看自己在哪一段", False), ("下一篇四波一次看", False)]
        foot = "四次浪潮放同一張圖，哪一段一直缺人？"
    else:
        head_ok("下一波會在哪一段？")
        title(pg, "下一波會在哪一段？", "四篇看完：每一波受惠的環節不一樣")
        lines = [("每波受惠環節不同", True), ("看自己在哪一段", False), ("留言說你的觀察", False)]
        foot = "你在的那一段，這幾年人變多還是變少？"
    card = (40, 318, 1040, 900)
    pg.card(card, "四波卡")
    nodes = [("trade", "2018", "貿易戰", "第 1 篇"), ("covid", "2020", "疫情", "第 2 篇"),
             ("ai", "2022-11", "GPT 問世", "第 3 篇"), ("ai", "2024～2026", "AI Agent", "第 4 篇")]
    pg.d.line((120, 436, 960, 436), fill=GREY_L, width=6)
    for i, (era, yr, nm, ep) in enumerate(nodes):
        e = ERAS[era]
        x = 64 + i * 238
        pg.d.ellipse((x + 82, 420, x + 114, 452), fill=e["col"])
        pg.reg(f"點{i}", "四波卡", (x + 82, 420, x + 114, 452))
        b = (x, 480, x + 196, 740)
        fill = e["col"] if i == 3 else e["lt"]
        pg.d.rounded_rectangle(b, 22, fill=fill)
        pg.reg(f"波{i}", "四波卡", b)
        c1, c2 = (WHITE, (235, 240, 250)) if i == 3 else (e["dk"], SUB)
        wrap_check(pg, yr, F(30, 900), 180)
        pg.text((x + 98, 540), yr, F(30, 900), c1, f"波年{i}", f"波{i}", anchor="mm")
        wrap_check(pg, nm, F(34, 900), 180)
        pg.text((x + 98, 612), nm, F(34, 900), c1 if i == 3 else INK, f"波名{i}", f"波{i}", anchor="mm")
        pg.text((x + 98, 690), ep, F(28, 700), c2, f"波篇{i}", f"波{i}", anchor="mm")
    pg.text((70, 800), "同樣叫 AI 產業，半導體與軟體網路", F(30, 900), INK, "對你一", "四波卡")
    pg.text((70, 848), "徵才方向相反（本站整理）", F(30, 900), INK, "對你二", "四波卡")
    rb(pg, 924, lines)
    return pg


def ep(ver="A"):
    CUR.update(i=1, T=T)
    out = [("cover", cover(4, "ai", "AI 開始會做事，", [("人才往哪走？", ORANGE_D)], draw_cover))]
    out += [("timeline", p2()), ("taiwan", p3()), ("shift", p4()), ("hiring", p5()), ("overtime", p6()),
            ("forecast", p7()), ("median", p8()), ("bonus", p9()), ("next", p10(ver))]
    return out


if __name__ == "__main__":
    _ensure_fonts()
    OUT.mkdir(exist_ok=True)
    for old in OUT.glob("*.jpg"):
        old.unlink()
    rep, allok = {}, True
    for k, (name, pg) in enumerate(ep("A")):
        fn = f"{k + 1}_{name}"
        pg.save(OUT / f"{fn}.jpg")
        res = check(pg)
        rep[fn] = {"元素數": len(pg.boxes), "問題": res}
        allok &= not res
        print(fn, len(pg.boxes), "重疊檢查：", res or "無")
    nameB, pgB = ep("B")[-1]
    pgB.save(OUT / "10_next_B_backup.jpg")
    res = check(pgB)
    rep["10_next_B_backup"] = {"元素數": len(pgB.boxes), "問題": res}
    allok &= not res
    print("10_next_B_backup", len(pgB.boxes), "重疊檢查：", res or "無")
    (OUT / "overlap_report.json").write_text(json.dumps(rep, ensure_ascii=False, indent=1))
    print("全部：", "無重疊" if allok else "有問題")
