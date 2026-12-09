"""第 3 篇內頁 v3（近年台灣科技發展 EP3：GPT 問世）。用 inner_v3_kit 共用元件。
主軸：ChatGPT 上線 → 輝達財測、AI 伺服器需求、CoWoS 缺貨 → 為何台灣受惠（代工、先進封裝、伺服器系統廠）
      → 受惠／受壓環節 → 產業前後數據 3 頁 → 之後幾年的人才（徵才、中位數、分紅分頁）→ 接第 4 篇 AI Agent。
數字來源：research/ep3_ep4_ai.md 第 3 篇、outline_v2.md 第 3 篇、../chain_data.md、../platform_bonus_research.md 第九節
（出處網址在 ep3_v3/post.md 首則留言）。只用信心「中」以上；預估標「預估＋發布時間」。
執行：python3 social/tc/queue/20261209_talent_series/research/inner_v3_ep3.py
輸出：ep3_v3/1_cover.jpg（複製封面 v15）＋ 2～11 內頁、contact_sheet.jpg、overlap_report.json

本檔新增元件（未改 inner_v3_kit.py）：
- chain_rows：由上而下的供應鏈三段卡（每段可放 1～3 個 LOGO、段間向下箭頭）。
- before_after_logo：同 before_after，但標題前放公司 LOGO（kit 的 before_after 沒有 LOGO 參數）。
- LOGO 路徑：執行時把 logo_user／data/logos/tc 加進 K.LOGO_DIRS（只改記憶體中的清單，不改檔），
  OpenAI 用 Andy 原圖 openai_hi_andy.png、輝達用 data/logos/tc/nvidia.com.png。
"""
from __future__ import annotations

import json
import shutil
from pathlib import Path

import inner_v3_kit as K
from inner_v3_kit import BLUE, BLUE_D, BLUE_L, DOWN_L, GREY, INK, LINE, ORANGE, SUB, WHITE

HERE = Path(__file__).resolve().parent
OUT = HERE.parent / "ep3_v3"
TOTAL = 11
EP = 3
X0, X1, BODY_END, GAP = K.X0, K.X1, K.BODY_END, K.GAP

K.LOGO_DIRS.extend([HERE.parent / "logo_user", K.REPO / "data" / "logos" / "tc"])
OPENAI = ("openai_hi_andy", "OpenAI")
NVIDIA = ("nvidia.com", "輝達")
TSMC = ("2330", "台積電")


# ======================================================================
# 本篇新增元件
# ======================================================================
def chain_rows(pg, box, rows, name="鏈"):
    """供應鏈三段（由上而下）。rows=[dict(tag='美國', title='…', body='…', logos=[(代號, 名字標)], kind='grey'|'blue')]
    tag 膠囊 30/900；title 40/900（1 行）；body 32/500（1 行）；LOGO 72×72 靠右、最多 3 個；段間向下箭頭。"""
    x0, y0, x1, y1 = box
    pg.reg(name, "page", box)
    n = len(rows)
    ah = 44
    h = (y1 - y0 - (n - 1) * (ah + 32)) / n
    y = y0
    for i, r in enumerate(rows):
        cb = (x0, y, x1, y + h)
        cn = f"{name}{i}"
        blue = r.get("kind") == "blue"
        pg.d.rounded_rectangle(cb, 24, fill=BLUE_L if blue else DOWN_L, outline=BLUE if blue else None,
                               width=4 if blue else 0)
        pg.reg(cn, name, cb)
        logos = r.get("logos") or []
        lw = sum(K.logo_w(c, lb, 72) for c, lb in logos) + 12 * max(0, len(logos) - 1)
        tx_max = cb[2] - 28 - (lw + 24 if logos else 0)
        cy = (cb[1] + cb[3]) / 2
        tb = K.era_tag(pg, cb[0] + 28, cb[1] + 28, r["tag"], kind="solid" if blue else "white", name=f"{cn}標籤",
                       parent=cn)
        th = K.para_h(r["title"], 40, 900, tx_max - cb[0] - 28, 54)
        bh = K.para_h(r["body"], 32, 500, tx_max - cb[0] - 28) if r.get("body") else 0
        ty = tb[3] + max(14, (cb[3] - 24 - tb[3] - th - (12 + bh if bh else 0)) / 2)
        yb = K.para(pg, cb[0] + 28, ty, r["title"], 40, 900, INK, tx_max - cb[0] - 28, f"{cn}題", cn, lead=54,
                    max_lines=2)
        if r.get("body"):
            K.para(pg, cb[0] + 28, yb + 12, r["body"], 32, 500, SUB, tx_max - cb[0] - 28, f"{cn}文", cn, max_lines=2)
        lx = cb[2] - 28 - lw
        for j, (code, lab) in enumerate(logos):
            K.logo_box(pg, code, lx, cy - 36, 72, cn, f"{cn}LOGO{j}", lab)
            lx += K.logo_w(code, lab, 72) + 12
        y += h
        if i < n - 1:
            K.arrow_d(pg, (x0 + x1) / 2, y + 16, y + 16 + ah, 64, BLUE, f"{name}箭{i}", name)
            y += ah + 32
    return box


def before_after_logo(pg, box, logo, label, v0, v1, t0, t1, delta=None, name="前後"):
    """同 K.before_after（左 v0 灰 → 箭頭 → 右 v1 藍），標題前多一個 64×64 LOGO。"""
    x0, y0, x1, y1 = box
    pg.d.rounded_rectangle(box, 24, fill=WHITE, outline=LINE, width=2)
    pg.reg(name, "page", box)
    K.logo_box(pg, logo[0], x0 + 32, y0 + 28, 64, name, f"{name}LOGO", logo[1])
    lx = x0 + 32 + K.logo_w(logo[0], logo[1], 64) + 16
    K.T(pg, (lx, y0 + 28 + 32), label, 40, 900, INK, f"{name}標", name, "lm")
    if delta:
        K.era_tag(pg, x1 - 32 - (K.tw(delta, 34, 900) + 40), y0 + 32, delta, kind="orange", name=f"{name}差",
                  parent=name, h=56, size=34)
    lw = (x1 - x0) * 0.36
    lcx, rcx = x0 + 32 + lw / 2, x1 - 32 - lw / 2
    cy = (y0 + 112 + y1 - 60) / 2
    f0 = K.fit_size(v0, 80, 900, lw, 56)
    f1 = K.fit_size(v1, 120, 900, lw + 40, 72)
    b0, b1 = K.ink_box(v0, f0, 900), K.ink_box(v1, f1, 900)
    K.T(pg, (lcx - (b0[0] + b0[2]) / 2, cy - (b0[1] + b0[3]) / 2), v0, f0, 900, GREY, f"{name}前", name, "ls")
    K.T(pg, (rcx - (b1[0] + b1[2]) / 2, cy - (b1[1] + b1[3]) / 2), v1, f1, 900, BLUE, f"{name}後", name, "ls")
    ax0 = lcx + (b0[2] - b0[0]) / 2 + 24
    ax1 = rcx - (b1[2] - b1[0]) / 2 - 24
    if ax1 - ax0 < 80:
        raise ValueError("前後數字太寬，箭頭放不下")
    K.arrow_r(pg, ax0, cy, ax1, 22, 60, BLUE, f"{name}箭頭", name)
    ty = cy + (b1[3] - b1[1]) / 2 + 48
    K.T(pg, (lcx, ty), t0, 32, 500, SUB, f"{name}前時", name, "ms", num=0)
    K.T(pg, (rcx, ty), t1, 32, 500, SUB, f"{name}後時", name, "ms", num=0)
    return box


# ======================================================================
# 各頁
# ======================================================================
def p2_timeline(pg):
    top = K.page_title(pg, "ChatGPT 上線之後", "不到一年，從聊天機器人走到 AI 晶片缺貨", kicker="時間軸")
    K.timeline_h(pg, (X0, top, X1, BODY_END), [
        dict(date="2022-11-30", title="OpenAI\n推出\nChatGPT", logos=[OPENAI]),
        dict(date="2023-03", title="GPT-4\n發布", logos=[OPENAI]),
        dict(date="2023-05-24", title="輝達財測\n遠高於預期", num="約 110 億美元", logos=[NVIDIA], key=True),
        dict(date="2023-05", title="AI 伺服器\n出貨預估\n往上調"),
        dict(date="2023-08", title="H100 缺貨，\nCoWoS 封裝\n產能不夠", logos=[TSMC]),
    ])
    K.conclusion_bar(pg, "需求先爆，產能跟不上", "財測數字是單季營收展望，不是實績")


def p3_why(pg):
    top = K.page_title(pg, "台灣卡在哪幾段？", "從 AI 晶片到整台伺服器（本站整理）", kicker="為何台灣受惠")
    chain_rows(pg, (X0, top, X1, BODY_END), [
        dict(tag="晶片設計", title="輝達設計 AI 晶片", body="A100／H100 等 GPU", logos=[NVIDIA], kind="grey"),
        dict(tag="在台灣", title="台積電代工＋CoWoS 封裝", body="把晶片與記憶體封在一起的先進封裝",
             logos=[TSMC], kind="blue"),
        dict(tag="在台灣", title="伺服器系統廠組成整機", body="例：鴻海、廣達、緯穎",
             logos=[("2317", "鴻海"), ("2382", "廣達"), ("6669", "緯穎")], kind="blue"),
    ])
    K.conclusion_bar(pg, "三段裡，有兩段在台灣", "AI 晶片缺貨，卡在封裝這一段")


def p4_impact(pg):
    top = K.page_title(pg, "受惠與受壓的環節", "2023 年：有人接單變多，有人拿不到貨", kicker="影響哪些環節")
    K.two_col(pg, (X0, top, X1, BODY_END),
              dict(head="受惠", kind="up", items=[
                  dict(name="代工＋先進封裝", num="CoWoS 供不應求", note="2023-08 報導", logo=TSMC),
                  dict(name="AI 伺服器組裝", num="出貨預估 +38.4%", note="2023-05 發布的預估；年增"),
                  dict(name="伺服器系統廠", num="整機在台組裝", note="代工組裝廠在台灣")]),
              dict(head="受壓", kind="down", items=[
                  dict(name="AI 晶片買家", num="H100 拿不到貨", note="2023-08 報導缺貨"),
                  dict(name="排隊的晶片客戶", num="封裝產能不夠分", note="供不應求預估到隔年底")]))
    K.conclusion_bar(pg, "缺的是封裝產能，不是需求", "同期變化，不代表每個環節都受惠")


def p5_server(pg):
    top = K.page_title(pg, "AI 伺服器出貨預估", "兩次預估：2023-05 與 2024-07 發布（非實績）", kicker="前後對比 1／3")
    mid = top + 470
    K.big_compare(pg, (X0, top, X1, mid),
                  dict(label="2023 出貨（台）", num="近 120 萬", sub="2023-05 發布的預估"),
                  dict(label="2024 出貨（台）", num="167 萬", dir="up", sub="2024-07 發布的預估"))
    K.stat_cards(pg, (X0, mid + 24, X1, BODY_END), [
        dict(num="近 9%", label="占全部伺服器（2023）", note="預估"),
        dict(num="12.2%", label="占全部伺服器（2024）", note="預估", dir="up"),
    ], cols=2, name="占比卡")
    K.conclusion_bar(pg, "AI 伺服器占比，一年往上墊", "兩年是不同時間發布的預估")


def p6_cowos(pg):
    top = K.page_title(pg, "CoWoS：產能不夠用", "AI 晶片要先進封裝，這段產能在台積電", kicker="前後對比 2／3")
    mid = top + 400
    K.stat_cards(pg, (X0, top, X1, mid), [
        dict(num="40～50%", label="輝達占 CoWoS", note="2023-08 外資估計（區間）", logo=NVIDIA),
        dict(num="逾 50%", label="輝達占 CoWoS", note="2024 估計（逾五成）", logo=NVIDIA, dir="up"),
    ], cols=2, name="占比卡")
    K.stat_cards(pg, (X0, mid + 24, X1, BODY_END), [
        dict(num="擴增一倍", label="台積電 CoWoS 產能（2023-08 預估）", note="當時預估供不應求要到隔年底才緩解",
             logo=TSMC, hero=True)], cols=1, name="產能卡")
    K.conclusion_bar(pg, "最大客戶用掉約一半產能", "擴產一倍，仍是預估，不是實際產出")


def p7_scale(pg):
    top = K.page_title(pg, "代工與伺服器廠擴編", "年底全球員工人數：同一家公司跟自己比", kicker="前後對比 3／3")
    mid = top + (BODY_END - top - GAP) / 2
    before_after_logo(pg, (X0, top, X1, mid), TSMC, "台積電全球員工（人）", "65,152", "91,487", "2021 年底",
                      "2025 年底", delta="約 +40%", name="台積電")
    before_after_logo(pg, (X0, mid + GAP, X1, BODY_END), ("6669", "緯穎"), "緯穎全球員工（人）", "4,725", "10,635",
                      "2021 年底", "2024 年底", name="緯穎")
    K.conclusion_bar(pg, "產能擴，公司規模也變大", "2022 年底人數查無，跳過；增幅為推算")


def p8_hiring(pg):
    top = K.page_title(pg, "之後幾年：半導體搶人", "產業變化之後，再看人才需求", kicker="人才與薪資 1／3")
    mid = top + 440
    K.before_after(pg, (X0, top, X1, mid), "半導體業每月徵才（104 統計）", "2.7 萬", "4.1 萬", "2024 下半年", "2026")
    K.flow_steps(pg, (X0, mid + 24, X1, BODY_END), [[
        dict(tag="2023", title="AI 晶片\n缺貨", kind="grey"),
        dict(tag="之後", title="封裝、伺服器\n擴產", kind="grey"),
        dict(tag="再之後", title="半導體\n徵才增加", kind="blue")]], name="順序")
    K.conclusion_bar(pg, "先是產業變，之後才是搶人", "時間先後，不代表單一原因")


def p9_median(pg):
    top = K.page_title(pg, "台積電薪資中位數", "非主管全時員工；2022 年度是 ChatGPT 上線前的基準", kicker="人才與薪資 2／3")
    K.bars(pg, (X0, top, X1, BODY_END), [
        dict(label="2022", value=243.5, text="243.5", tag="基準"),
        dict(label="2023", value=224.8, text="224.8", tag="先回落"),
        dict(label="2024", value=264.5, text="264.5"),
        dict(label="2025", value=316.2, text="316.2")],
        unit="台積電非主管薪資中位數｜萬元／年", logo=TSMC)
    K.conclusion_bar(pg, "不是一路漲：2023 先降", "2022→2025 合計多約三成（推算）")


def p10_bonus(pg):
    top = K.page_title(pg, "台積電分紅：先降再升", "與中位數是不同口徑，分開看", kicker="人才與薪資 3／3")
    K.bars(pg, (X0, top, X1, BODY_END), [
        dict(label="2022 年度", value=186.77, text="186.77", tag="新聞推算"),
        dict(label="2023 年度", value=149.52, text="149.52", tag="新聞推算"),
        dict(label="2024 年度", value=200.84, text="200.84", tag="新聞推算")],
        unit="員工分紅平均＝公告總額 ÷ 員工數｜萬元／人", logo=TSMC)
    K.conclusion_bar(pg, "2023 年度回落，2024 再升", "各年人數口徑不同；實際依職級而異")


def p11_next(pg):
    K.next_page(pg, EP, "AI 開始自己做事，", "人才又往哪裡走？", "下一篇 EP4：AI Agent",
                cta="追蹤，下一篇接著看", hot="往哪裡走")


PAGES = [("2_timeline.jpg", p2_timeline), ("3_why_taiwan.jpg", p3_why), ("4_impact.jpg", p4_impact),
         ("5_ai_server.jpg", p5_server), ("6_cowos.jpg", p6_cowos), ("7_scale.jpg", p7_scale),
         ("8_hiring.jpg", p8_hiring), ("9_median.jpg", p9_median), ("10_bonus.jpg", p10_bonus),
         ("11_next.jpg", p11_next)]


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(HERE / "cover_v15" / "ep3_cover.jpg", OUT / "1_cover.jpg")
    report = {}
    paths = [OUT / "1_cover.jpg"]
    for i, (fn, fx) in enumerate(PAGES, start=2):
        pg = K.new_page(i, TOTAL, ep=EP)
        fx(pg)
        nums, minf = K.save(pg, OUT / fn)
        report[fn] = dict(overlap=0, numbers=nums, min_font=minf)
        print(f"{fn}：重疊 0、數字 {nums} 個、最小字 {minf}")
        paths.append(OUT / fn)
    K.contact_sheet(paths, OUT / "contact_sheet.jpg")
    (OUT / "overlap_report.json").write_text(json.dumps(report, ensure_ascii=False, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
