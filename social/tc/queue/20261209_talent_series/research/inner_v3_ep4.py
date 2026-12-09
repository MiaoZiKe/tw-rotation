"""第 4 篇內頁 v3（近年台灣科技發展 EP4：AI Agent 時代，2024～2026）。用 inner_v3_kit 共用元件。
主軸：當時發生什麼事（推理模型、DeepSeek-R1、文字生影片、AI Agent）→ 為何台灣受惠（推論需求→整櫃→液冷、電源、光通訊、先進封裝）
     → 受惠／受壓環節 → 前後數據（伺服器預估、加班、徵才）→ 人才與薪資 → 總結（A 預告總結篇／B 不預告備用）。
數字來源：research/ep3_ep4_ai.md 第 4 篇、outline_v2.md 第 4 篇、chain_data.md（A24、A25）；出處網址在 ep4_v3/post.md 首則留言。
執行：python3 social/tc/queue/20261209_talent_series/research/inner_v3_ep4.py
輸出：ep4_v3/1_cover.jpg（複製封面 v15）＋ 2～10 內頁、10_summary_B_backup.jpg、contact_sheet.jpg、overlap_report.json

本檔新增的元件（未改 inner_v3_kit.py）：
  seg_grid   ：2 欄卡片格（標題＋LOGO 同列、內文 ≤3 行），用在「為何台灣受惠」六個環節
  ba_row     ：一列前後對照（前值灰 → 後值；下降時後值灰、上升時藍），比 kit.before_after 矮，可疊 2～3 列
  wide_stat  ：橫式數字卡（左標題＋註、右大數字），高度 ≤200 也放得下
  hbars      ：橫條（每列 LOGO＋公司＋分組＋橫條＋值；signed=True 時有零軸，負值往左灰色）
  summary    ：總結頁（三列重點＋四階段小圖塊；A 版多一格橘色「總結篇」並預告，B 版改留言引導）
另：執行時把 ../logo_user 加進 K.LOGO_DIRS（只改這次執行的搜尋路徑），讓 OpenAI、Dot 用 Andy 提供的原圖。
"""
from __future__ import annotations

import json
import shutil
from pathlib import Path

import inner_v3_kit as K
from inner_v3_kit import (BLUE, BLUE_D, BLUE_L, DOWN_L, GREY, INK, LINE, MUTE, ORANGE, ORANGE_D, SUB, WHITE,
                          T, arrow_r, ink_box, para, para_h, tw, fit_size, logo_box, logo_w)

HERE = Path(__file__).resolve().parent
OUT = HERE.parent / "ep4_v3"
TOTAL = 10
EP = 4
X0, X1, BODY_END = K.X0, K.X1, K.BODY_END
K.LOGO_DIRS.append(HERE.parent / "logo_user")     # openai_hi_andy.png、dot_hi_andy.png（Andy 原圖）
OPENAI = ("openai_hi_andy", "OpenAI")
DOT = ("dot_hi_andy", "Dot")


# ======================================================================
# 本篇新增元件
# ======================================================================
def seg_grid(pg, box, cards, cols=2, name="環節"):
    """卡片格。cards=[dict(title, body, logos=[(代號, 名字標)], kind='blue'|'white', num=None)]。
    標題 40/900 與 LOGO（64）同列；內文 32/500 ≤3 行；num＝內文數字個數（None 自動數）。"""
    x0, y0, x1, y1 = box
    rows = -(-len(cards) // cols)
    cw = (x1 - x0 - K.GAP * (cols - 1)) / cols
    ch = (y1 - y0 - K.GAP * (rows - 1)) / rows
    pg.reg(name, "page", box)
    for i, c in enumerate(cards):
        r, k = divmod(i, cols)
        cb = (x0 + k * (cw + K.GAP), y0 + r * (ch + K.GAP), x0 + k * (cw + K.GAP) + cw, y0 + r * (ch + K.GAP) + ch)
        cn = f"{name}{i}"
        blue = c.get("kind") == "blue"
        pg.d.rounded_rectangle(cb, 24, fill=BLUE_L if blue else WHITE, outline=None if blue else LINE,
                               width=0 if blue else 2)
        pg.reg(cn, name, cb)
        pad = 26
        ty = cb[1] + 22
        T(pg, (cb[0] + pad, ty + 32), c["title"], 40, 900, BLUE_D if blue else INK, f"{cn}題", cn, "lm", num=0)
        lx = cb[2] - pad
        for j, (code, lab) in enumerate(c.get("logos") or []):
            lx -= logo_w(code, lab, 64)
            logo_box(pg, code, lx, ty, 64, cn, f"{cn}LOGO{j}", lab)
            lx -= 8
        if lx < cb[0] + pad + tw(c["title"], 40, 900) + 12:
            raise ValueError(f"環節卡標題與 LOGO 擠在一起：{c['title']}")
        bh = para_h(c["body"], 32, 500, cb[2] - cb[0] - 2 * pad)
        if ty + 64 + 10 + bh > cb[3] - 18:
            raise ValueError(f"環節卡太矮：{c['title']}")
        para(pg, cb[0] + pad, ty + 64 + 12, c["body"], 32, 500, SUB, cb[2] - cb[0] - 2 * pad, f"{cn}文", cn,
             max_lines=3, num=c.get("num"))
    return box


def ba_row(pg, box, label, v0, v1, t0, t1, up=True, logo=None, name="前後列"):
    """一列前後對照：上方 label 40/900（可帶 LOGO）；左前值灰 72/900 → 橘箭頭 → 右後值 104/900（上升藍、下降灰）；
    數字下方 t0／t1 30/500。"""
    x0, y0, x1, y1 = box
    pg.d.rounded_rectangle(box, 24, fill=BLUE_L if up else DOWN_L)
    pg.reg(name, "page", box)
    lx = x0 + 32
    if logo:
        logo_box(pg, logo[0], lx, y0 + 22, 64, name, f"{name}LOGO", logo[1])
        lx += logo_w(logo[0], logo[1], 64) + 16
    T(pg, (lx, y0 + 22 + 32), label, 40, 900, INK, f"{name}標", name, "lm", num=0)
    K.tri(pg, x1 - 48, y0 + 54, 36, 32, up, BLUE if up else SUB, f"{name}三角", name)
    lw, rw = 340, 460
    lcx, rcx = x0 + 32 + lw / 2, x1 - 32 - rw / 2
    f0 = fit_size(v0, 72, 900, lw, 48)
    f1 = fit_size(v1, 104, 900, rw, 56)
    b0, b1 = ink_box(v0, f0, 900), ink_box(v1, f1, 900)
    tb = y1 - 26                                     # 時間字基線
    cy = (y0 + 96 + tb - 44) / 2                     # 數字區中線
    T(pg, (lcx - (b0[0] + b0[2]) / 2, cy - (b0[1] + b0[3]) / 2), v0, f0, 900, GREY, f"{name}前", name, "ls")
    T(pg, (rcx - (b1[0] + b1[2]) / 2, cy - (b1[1] + b1[3]) / 2), v1, f1, 900, BLUE if up else SUB, f"{name}後",
      name, "ls")
    ax0 = lcx + (b0[2] - b0[0]) / 2 + 24
    ax1 = rcx - (b1[2] - b1[0]) / 2 - 24
    if ax1 - ax0 < 70:
        raise ValueError(f"前後列箭頭放不下：{label}")
    arrow_r(pg, ax0, cy, ax1, 16, 48, ORANGE, f"{name}箭頭", name)
    T(pg, (lcx, tb), t0, 30, 500, SUB, f"{name}前時", name, "ms", num=0)
    T(pg, (rcx, tb), t1, 30, 500, SUB, f"{name}後時", name, "ms", num=0)
    if cy + (b1[3] - b1[1]) / 2 > tb - 36 or cy - (b1[3] - b1[1]) / 2 < y0 + 92:
        raise ValueError(f"前後列太矮：{label}")
    return box


def wide_stat(pg, box, label, num, note=None, name="橫式數字卡"):
    """橫式數字卡：左 label 38/900＋note 30/500，右大數字 96/900 橘深（重點）。"""
    x0, y0, x1, y1 = box
    pg.d.rounded_rectangle(box, 24, fill=WHITE, outline=LINE, width=2)
    pg.reg(name, "page", box)
    fs = fit_size(num, 96, 900, 420, 64)
    nb = ink_box(num, fs, 900)
    nx = x1 - 36 - (nb[2] - nb[0])
    T(pg, (nx - nb[0], (y0 + y1) / 2 - (nb[1] + nb[3]) / 2), num, fs, 900, ORANGE_D, f"{name}數字", name, "ls")
    mw = nx - 36 - (x0 + 36)
    lh = para_h(label, 38, 900, mw)
    nh = para_h(note, 30, 500, mw) if note else 0
    top = (y0 + y1) / 2 - (lh + (12 + nh if note else 0)) / 2
    yb = para(pg, x0 + 36, top, label, 38, 900, INK, mw, f"{name}標", name, max_lines=2)
    if note:
        para(pg, x0 + 36, yb + 12, note, 30, 500, SUB, mw, f"{name}註", name, max_lines=2)
    return box


def hbars(pg, box, rows, unit, signed=False, name="橫條"):
    """橫條。rows=[dict(code, label, group, value, text)]；每列：LOGO 64＋公司 36/900＋分組 30/500＋橫條＋值 44/900。
    signed=True：零軸在橫條區左側 1/6，負值往左、灰色。"""
    x0, y0, x1, y1 = box
    pg.reg(name, "page", box)
    T(pg, (x0, y0 + 22), unit, 30, 500, MUTE, f"{name}單位", name, "lm", num=0)
    ry0 = y0 + 56
    gap = 12
    rh = (y1 - ry0 - gap * (len(rows) - 1)) / len(rows)
    bx0 = x0 + 300
    vw = 190                                          # 值字預留寬
    if signed:
        vmin = min(0, min(r["value"] for r in rows))
        vmax = max(r["value"] for r in rows)
        L = x1 - 24 - vw - bx0
        scale = L / (vmax - vmin)
        zx = bx0 + (-vmin) * scale
    else:
        vmax = max(r["value"] for r in rows)
        scale = (x1 - 24 - vw - bx0) / vmax
        zx = bx0
    for i, r in enumerate(rows):
        rb = (x0, ry0 + i * (rh + gap), x1, ry0 + i * (rh + gap) + rh)
        rn = f"{name}列{i}"
        pg.d.rounded_rectangle(rb, 20, fill=WHITE)
        pg.reg(rn, name, rb)
        cy = (rb[1] + rb[3]) / 2
        logo_box(pg, r["code"], rb[0] + 20, cy - 32, 64, rn, f"{rn}LOGO", r["label"])
        nx = rb[0] + 20 + logo_w(r["code"], r["label"], 64) + 14
        T(pg, (nx, cy - 4), r["label"], 36, 900, INK, f"{rn}名", rn, "ls", num=0)
        T(pg, (nx, cy + 6), r["group"], 30, 500, MUTE, f"{rn}組", rn, "lt", num=0)
        v = r["value"]
        neg = v < 0
        bl, br = (zx + v * scale, zx) if neg else (zx, zx + v * scale)
        col = GREY if neg else BLUE
        bb = (bl, cy - 22, max(br, bl + 6), cy + 22)
        pg.d.rounded_rectangle(bb, 10, fill=col)
        pg.reg(f"{rn}條", rn, bb)
        T(pg, ((zx if neg else br) + 16, cy), r["text"], 44, 900, SUB if neg else BLUE_D, f"{rn}值", rn, "lm")
        if nx + max(tw(r["label"], 36, 900), tw(r["group"], 30, 500)) > min(bl, zx) - 12:
            raise ValueError(f"橫條名稱壓到條：{r['label']}")
    if signed:
        pg.d.rectangle((zx - 2, ry0 - 8, zx + 2, y1), fill=SUB)
    return box


def summary(pg, preview=True, name="總結"):
    """總結頁：頁標＋三列重點（標籤膠囊＋主句＋補句）＋四階段小圖塊（全打勾）。
    preview=True（A 版）：第 5 格橘框「總結篇」＋下一篇句＋CTA；False（B 版）：只有四格＋留言引導。"""
    import cover_v14_stage as st      # 只讀圖示遮罩
    top = K.page_title(pg, "這一波，變了什麼？", "2024～2026：從推理模型到一整個機櫃", kicker="本篇總結")
    pts = [("產業", "需求從單台伺服器擴到整櫃", "液冷、光通訊、先進封裝一起動"),
           ("職缺", "半導體徵才增、軟體網路減", "人才在科技業內部換位置"),
           ("人才", "非主管薪資一年漲幅各家不同", "設備與代工漲幅較大")]
    rh, g = 128, 16
    for i, (tag, a, b) in enumerate(pts):
        rb = (X0, top + i * (rh + g), X1, top + i * (rh + g) + rh)
        rn = f"{name}列{i}"
        pg.d.rounded_rectangle(rb, 24, fill=WHITE, outline=LINE, width=2)
        pg.reg(rn, "page", rb)
        K.era_tag(pg, rb[0] + 28, (rb[1] + rb[3]) / 2 - 28, tag, kind="solid", name=f"{rn}標籤", parent=rn, h=56,
                  size=34)
        tx = rb[0] + 28 + tw(tag, 34, 900) + 40 + 28
        T(pg, (tx, rb[1] + 58), a, 40, 900, INK, f"{rn}主", rn, "ls", num=0)
        T(pg, (tx, rb[1] + 104), b, 32, 500, SUB, f"{rn}補", rn, "ls", num=0)
    y = top + 3 * rh + 2 * g + 40
    n = 5 if preview else 4
    tg = 16
    tile_w = (1000 - tg * (n - 1)) / n if preview else 200
    th, icon = 250, 96
    lx0 = X0 if preview else X0 + (1000 - (4 * tile_w + 3 * tg)) / 2
    pg.reg("階段列", "page", (lx0, y, lx0 + n * tile_w + (n - 1) * tg, y + th))
    for i in range(n):
        x0 = lx0 + i * (tile_w + tg)
        tb = (x0, y, x0 + tile_w, y + th)
        tn = f"階段{i}"
        cx = (tb[0] + tb[2]) / 2
        if i == 4:   # 總結篇（下一篇）
            pg.d.rounded_rectangle(tb, 24, fill=ORANGE)
            pg.d.rounded_rectangle((tb[0] + 7, tb[1] + 7, tb[2] - 7, tb[3] - 7), 18, fill=WHITE)
            pg.reg(tn, "階段列", tb)
            T(pg, (cx, tb[1] + 92), "總結篇", 40, 900, INK, f"{tn}名", tn, "mm", num=0)
            T(pg, (cx, tb[1] + 150), "四波", 34, 900, ORANGE_D, f"{tn}副1", tn, "mm", num=0)
            T(pg, (cx, tb[1] + 194), "一次對照", 34, 900, ORANGE_D, f"{tn}副2", tn, "mm", num=0)
            continue
        pg.d.rounded_rectangle(tb, 24, fill=BLUE_L)
        pg.reg(tn, "階段列", tb)
        ib = (cx - icon / 2 - 6, tb[1] + 40, cx + icon / 2 + 6, tb[1] + 40 + icon + 12)
        pg.d.rounded_rectangle(ib, 18, fill=WHITE, outline=(203, 213, 225), width=2)
        pg.reg(f"{tn}圖框", tn, ib)
        st.paste_icon(pg, K.STAGE_IMGS[i], icon, cx, (ib[1] + ib[3]) / 2, (96, 120, 160))
        yr, nm = K.ERA[i]
        T(pg, (cx, ib[3] + 32), yr, 32, 900, BLUE_D, f"{tn}年", tn, "mm", num=0)
        T(pg, (cx, ib[3] + 74), nm, fit_size(nm, 32, 900, tile_w - 16, 30), 900, BLUE_D, f"{tn}名", tn, "mm", num=0)
        gx, gy = tb[2] - 20, tb[1] + 20
        pg.d.ellipse((gx - 16, gy - 16, gx + 16, gy + 16), fill=BLUE)
        pg.d.line([(gx - 8, gy + 1), (gx - 2, gy + 7), (gx + 9, gy - 6)], fill=WHITE, width=5, joint="curve")
        pg.reg(f"{tn}勾", tn, (gx - 16, gy - 16, gx + 16, gy + 16))
    y += th + 30
    if preview:
        line_, cta = "下一篇：總結篇，四波人才變化一次看", "追蹤，下一篇接著看"
    else:
        line_, cta = "四波看完，你在哪一段？", "留言說說你的觀察"
    nb = ink_box(line_, 40, 900)
    T(pg, (K.W / 2 - (nb[0] + nb[2]) / 2, y - nb[1]), line_, 40, 900, INK, "收尾句", anchor="ls", num=0)
    K.era_tag(pg, K.W / 2, y + (nb[3] - nb[1]) + 26, cta, kind="orange", name="CTA", h=64, size=34, align="c")


# ======================================================================
# 各頁
# ======================================================================
def p2_timeline(pg):
    top = K.page_title(pg, "2024 起發生什麼事", "推理模型、文字生影片、AI Agent 陸續出現", kicker="時間軸")
    K.timeline_h(pg, (X0, top, X1, BODY_END), [
        dict(date="2024-09", title="OpenAI 預覽\no1 推理模型", logos=[OPENAI]),
        dict(date="2025-01", title="DeepSeek-R1\n發布，API 價\n比 o1 最多\n低 95%", logos=[("DEEPSEEK", "DeepSeek")]),
        dict(date="2025-09", title="文字生影片\nSora 2 與\nApp 曾上線", logos=[OPENAI]),
        dict(date="日期查無", title="AI Agent\n出現，AI 開始\n替人做事", logos=[DOT], key=True),
    ])
    K.conclusion_bar(pg, "推理變便宜，AI 從回答走向做事", "需求跟著從一台伺服器擴到整櫃")


def p3_why(pg):
    top = K.page_title(pg, "為何台灣受惠？", "需求從單台伺服器擴到整櫃，台灣接到好幾段", kicker="為何台灣受惠")
    seg_grid(pg, (X0, top, X1, BODY_END), [
        dict(title="推論需求", body="推理模型上線，\n推論要大量運算", kind="blue"),
        dict(title="整櫃機櫃", body="GB200 機櫃 2025 Q2 起放量；\n鴻海稱首家量產出貨\n（公司說法）",
             logos=[("2317", "鴻海")], kind="blue", num=0),
        dict(title="液冷", body="機櫃導入液冷；雙鴻、奇鋐\n水冷板列入認證名單\n（公司說法）",
             logos=[("3017", "奇鋐"), ("3324", "雙鴻")]),
        dict(title="電源", body="電源跟散熱、連接\n一起綁進整個機櫃\n（本站整理）"),
        dict(title="光通訊", body="輝達宣布首款 CPO\n交換器 2025 下半年出貨", logos=[("NVDA", "輝達")]),
        dict(title="先進封裝", body="AI 晶片採用\n台積電 CoWoS 封裝", logos=[("2330", "台積電")]),
    ])
    K.conclusion_bar(pg, "價值從一台擴到一整櫃", "列入名單不等於出貨量")


def p4_segments(pg):
    top = K.page_title(pg, "受惠與受壓的環節", "同期：硬體端擴張，軟體網路徵才減少", kicker="影響哪些環節")
    K.two_col(pg, (X0, top, X1, BODY_END),
              dict(head="受惠", kind="up", items=[
                  dict(name="AI 伺服器廠（例）", num="4,725→10,635 人", note="全球員工，2021→2024",
                       logo=("6669", "緯穎")),
                  dict(name="光通訊：光收發模組", num="+56.5%", note="2025 出貨預估"),
                  dict(name="2025 資本支出", num="預估逾 50 億元", logo=("3017", "奇鋐"))]),
              dict(head="受壓／持平", kind="down", items=[
                  dict(name="軟體網路業", num="約 8→6.3 萬", note="每月徵才，高峰→2026"),
                  dict(name="製造業整體", num="加班持平", note="2025-11 與前一年同月相同")]))
    K.conclusion_bar(pg, "人才在科技業內部換位置", "前後數字接著看")


def p5_server(pg):
    top = K.page_title(pg, "AI 伺服器出貨預估", "歷次發布的出貨年增率預估；空心點＝預估", kicker="前後對比 1／3")
    mid = BODY_END - 200
    K.line(pg, (X0, top, X1, mid - 24), ["2023\n2023-05 估", "2024\n2024-07 估", "2025\n2025 初估"], [
        dict(name="AI 伺服器出貨年增（預估）", vals=[38.4, 41.5, 24], col=BLUE, text=["+38.4%", "+41.5%", "約 +24%"],
             hollow={0, 1, 2}, dashed=True)], ymax=55)
    wide_stat(pg, (X0, mid, X1, BODY_END), "2025 光收發模組出貨", "逾 3,190 萬個", "預估，2025-02 發布")
    K.conclusion_bar(pg, "年增預估都是正的，2025 下修", "全是預估，不是實際出貨")


def p6_overtime(pg):
    top = K.page_title(pg, "電子零組件業加班變多", "每月平均加班工時；2024-11 為反推值", kicker="前後對比 2／3")
    mid = top + 400
    K.before_after(pg, (X0, top, X1, mid), "電子零組件製造業每月加班", "18.1", "20.9 小時", "2024-11（反推）", "2025-11",
                   delta="+2.8 小時")
    K.stat_cards(pg, (X0, mid + 24, X1, BODY_END), [
        dict(num="連 29 個月", label="加班工時年增", note="至 2025-11", dir="up"),
        dict(num="27.9 小時", label="2025 前 11 月平均", note="1980 年以來同期新高", dir="up")], cols=2, name="補充卡")
    K.conclusion_bar(pg, "電子零組件業加班連續拉長", "製造業整體 2025-11 持平")


def p7_jobs(pg):
    top = K.page_title(pg, "徵才：一增一減", "每月徵才人數（萬人），人力銀行平台統計", kicker="前後對比 3／3")
    h = 272
    ba_row(pg, (X0, top, X1, top + h), "半導體業", "2.7 萬", "4.1 萬", "2024 下半年", "2026", up=True, name="半導體列")
    y2 = top + h + 24
    ba_row(pg, (X0, y2, X1, y2 + h), "軟體網路業", "約 8 萬", "約 6.3 萬", "高峰", "2026", up=False, name="軟體列")
    wide_stat(pg, (X0, y2 + h + 24, X1, BODY_END), "科技業人才缺口（每月）", "19.3 萬", "供需落差，不是在職人數")
    K.conclusion_bar(pg, "同樣是科技業，徵才方向相反", "104 稱為「位移效應」")


def p8_salary(pg):
    top = K.page_title(pg, "非主管薪資中位數", "2025 年度，同口徑多家；分組為本站歸類", kicker="人才與薪資 1／2")
    hbars(pg, (X0, top, X1, BODY_END), [
        dict(code="2454", label="聯發科", group="IC 設計", value=355.2, text="355.2"),
        dict(code="2330", label="台積電", group="晶圓代工", value=316.2, text="316.2"),
        dict(code="6669", label="緯穎", group="系統廠", value=227.0, text="227.0"),
        dict(code="2317", label="鴻海", group="系統廠", value=202.8, text="202.8"),
        dict(code="2404", label="漢唐", group="設備材料", value=202.4, text="202.4"),
        dict(code="2382", label="廣達", group="系統廠", value=171.6, text="171.6"),
    ], "萬元／年｜非主管全時員工薪資中位數")
    K.conclusion_bar(pg, "產業變了，再看人才", "同一條產業鏈，各段薪資差距大")


def p9_change(pg):
    top = K.page_title(pg, "一年漲幅各家不同", "非主管薪資中位數 2024→2025 變化（本站計算）", kicker="人才與薪資 2／2")
    hbars(pg, (X0, top, X1, BODY_END), [
        dict(code="2404", label="漢唐", group="設備材料", value=20.9, text="+20.9%"),
        dict(code="2330", label="台積電", group="晶圓代工", value=19.5, text="+19.5%"),
        dict(code="2382", label="廣達", group="系統廠", value=15.2, text="+15.2%"),
        dict(code="2308", label="台達電", group="零組件", value=7.9, text="+7.9%"),
        dict(code="2454", label="聯發科", group="IC 設計", value=3.3, text="+3.3%"),
        dict(code="2385", label="群光", group="零組件", value=-3.5, text="−3.5%"),
    ], "2024→2025 年度變化｜同口徑", signed=True)
    K.conclusion_bar(pg, "設備與代工漲幅較大", "零組件有漲有跌")


def p10_summary_a(pg):
    summary(pg, preview=True)


def p10_summary_b(pg):
    summary(pg, preview=False)


PAGES = [("2_timeline.jpg", p2_timeline), ("3_why_taiwan.jpg", p3_why), ("4_segments.jpg", p4_segments),
         ("5_server_forecast.jpg", p5_server), ("6_overtime.jpg", p6_overtime), ("7_jobs.jpg", p7_jobs),
         ("8_salary_2025.jpg", p8_salary), ("9_salary_change.jpg", p9_change), ("10_summary.jpg", p10_summary_a)]
BACKUP = ("10_summary_B_backup.jpg", p10_summary_b)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(HERE / "cover_v15" / "ep4_cover.jpg", OUT / "1_cover.jpg")
    report = {}
    paths = [OUT / "1_cover.jpg"]
    for i, (fn, fx) in enumerate(PAGES + [BACKUP], start=2):
        idx = min(i, TOTAL)
        pg = K.new_page(idx, TOTAL, ep=EP)
        fx(pg)
        nums, minf = K.save(pg, OUT / fn)
        report[fn] = dict(overlap=0, numbers=nums, min_font=minf)
        print(f"{fn}：重疊 0、數字 {nums} 個、最小字 {minf}")
        if (fn, fx) != BACKUP:
            paths.append(OUT / fn)
    K.contact_sheet(paths + [OUT / BACKUP[0]], OUT / "contact_sheet.jpg")
    (OUT / "overlap_report.json").write_text(json.dumps(report, ensure_ascii=False, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
