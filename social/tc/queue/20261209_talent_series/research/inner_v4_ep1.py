"""第 1 篇內頁 v4（精簡版）：近年台灣科技發展 EP1 中美貿易。
Andy 12-09：「貿易戰開打可以簡單描述，原因、時間軸以及台灣的受惠，可以 1 頁。後面也不用說第幾波，
只要知道這期間的變化：收到多少訂單、科技業薪水、人力變化。不用說明『官方』『本站整理』。
文章著重發生的原因導致的結果，和薪水、產業的變化。」
頁序：1 封面 → 2 怎麼開打（原因＋時間軸＋台灣受惠）→ 3 訂單 → 4 產業 → 5 薪水 → 6 分紅與人數 → 7 懸念。
共用元件 inner_v3_kit（不改）；本檔另加 reason_cards、pay_rows 兩個元件。
數字底稿：research/ep1_tradewar.md、check_53146.md、chain_data.md、platform_bonus_research.md 第九節、
docs/marketing/channels/tc/carousel_tech_talent_stats_20261208.html（出處在 ep1_v4/post.md 首則留言）。
執行：python3 social/tc/queue/20261209_talent_series/research/inner_v4_ep1.py
輸出：ep1_v4/1_cover.jpg（複製 cover_v16）＋ 2～7、contact_sheet.jpg、overlap_report.json
"""
from __future__ import annotations

import json
import shutil
from pathlib import Path

import inner_v3_kit as K
from inner_v3_kit import BLUE, BLUE_D, BLUE_L, GREY, INK, LINE, SUB, WHITE

HERE = Path(__file__).resolve().parent
OUT = HERE.parent / "ep1_v4"
TOTAL = 7
EP = 1
X0, X1, BODY_END, GAP = K.X0, K.X1, K.BODY_END, K.GAP


# ---------------------------------------------------------------- 本篇新增元件
def reason_cards(pg, box, items, name="原因"):
    """原因卡：一列 2～3 張，每張＝藍色編號圓＋標題 38/900＋一句 32/500（≤3 行）。items=[(標題, 一句)]。"""
    x0, y0, x1, y1 = box
    n = len(items)
    w = (x1 - x0 - GAP * (n - 1)) / n
    pg.reg(name, "page", box)
    for i, (head, body) in enumerate(items):
        cb = (x0 + i * (w + GAP), y0, x0 + i * (w + GAP) + w, y1)
        cn = f"{name}{i}"
        pg.d.rounded_rectangle(cb, 24, fill=WHITE, outline=LINE, width=2)
        pg.reg(cn, name, cb)
        r = 24
        cx, cy = cb[0] + 28 + r, cb[1] + 28 + r
        pg.d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=BLUE)
        pg.reg(f"{cn}號", cn, (cx - r, cy - r, cx + r, cy + r))
        K.T(pg, (cx, cy), str(i + 1), 30, 900, WHITE, f"{cn}號字", f"{cn}號", "mm", num=0)
        K.T(pg, (cx + r + 14, cy), head, 38, 900, BLUE_D, f"{cn}標", cn, "lm")
        K.para(pg, cb[0] + 28, cy + r + 22, body, 32, 500, INK, w - 56, f"{cn}句", cn, lead=46, max_lines=3)
    return box


def pay_rows(pg, box, cols, rows, name="薪資"):
    """前後兩欄的公司列：cols=(前欄字, 後欄字)；rows=[(代號, 名字標, 公司名, 前值, 後值)] ≤3 列。
    前值灰 60/900 → 藍箭頭 → 後值藍 84/900；欄頭 34/900 對齊數字欄中心。"""
    x0, y0, x1, y1 = box
    pg.reg(name, "page", box)
    c0, c1 = 560, 880                       # 前值、後值欄中心
    hh = 52
    K.T(pg, (c0, y0 + hh / 2), cols[0], 34, 900, SUB, f"{name}欄0", name, "mm", num=0)
    K.T(pg, (c1, y0 + hh / 2), cols[1], 34, 900, BLUE_D, f"{name}欄1", name, "mm", num=0)
    ry0 = y0 + hh + 16
    n = len(rows)
    rh = (y1 - ry0 - 16 * (n - 1)) / n
    for i, (code, lab, cname, v0, v1) in enumerate(rows):
        rb = (x0, ry0 + i * (rh + 16), x1, ry0 + i * (rh + 16) + rh)
        rn = f"{name}列{i}"
        pg.d.rounded_rectangle(rb, 24, fill=WHITE, outline=LINE, width=2)
        pg.reg(rn, name, rb)
        cy = (rb[1] + rb[3]) / 2
        K.logo_box(pg, code, x0 + 28, cy - 36, 72, rn, f"{rn}LOGO", lab)
        K.T(pg, (x0 + 28 + K.logo_w(code, lab, 72) + 18, cy), cname, 40, 900, INK, f"{rn}名", rn, "lm", num=0)
        b0 = K.ink_box(v0, 60, 900)
        b1 = K.ink_box(v1, 84, 900)
        K.T(pg, (c0 - (b0[0] + b0[2]) / 2, cy - (b0[1] + b0[3]) / 2), v0, 60, 900, GREY, f"{rn}前", rn, "ls")
        K.T(pg, (c1 - (b1[0] + b1[2]) / 2, cy - (b1[1] + b1[3]) / 2), v1, 84, 900, BLUE, f"{rn}後", rn, "ls")
        ax0 = c0 + (b0[2] - b0[0]) / 2 + 20
        ax1 = c1 - (b1[2] - b1[0]) / 2 - 20
        K.arrow_r(pg, ax0, cy, ax1, 10, 28, BLUE, f"{rn}箭", rn)
    return box


# ---------------------------------------------------------------- 各頁
def p2_why(pg):
    top = K.page_title(pg, "貿易戰怎麼開打？", "三個原因，美國開始對中國商品加稅", kicker="原因")
    rb = top + 236
    reason_cards(pg, (X0, top, X1, rb), [
        ("逆差", "美國向中國\n買得多、賣得少"),
        ("智財", "技術移轉、\n智慧財產起爭議"),
        ("競爭", "中國科技業\n快速追上來"),
    ])
    K.timeline_h(pg, (X0, rb + 24, X1, BODY_END), [
        dict(date="2018-03", title="美國啟動\n301 調查"),
        dict(date="2018-07", title="開始對中國\n商品加稅"),
        dict(date="2019-05", title="稅率拉到 25%\n華為上黑名單", logos=[("HUAWEI", "華為")], key=True),
        dict(date="2020-05", title="晶片管制\n再擴大"),
    ])
    K.conclusion_bar(pg, "客戶避開中國製，訂單轉向台灣", "伺服器、網通產線也搬回台灣")


def p3_orders(pg):
    top = K.page_title(pg, "台灣接到多少單？", "賣到美國的金額，兩年一路往上", kicker="訂單變化")
    mid = top + 430
    K.bars(pg, (X0, top, X1, mid), [
        dict(label="2018", value=394.9, text="約 395"),
        dict(label="2019", value=462.8, text="約 463"),
        dict(label="2020", value=505.8, text="約 506")], unit="台灣對美出口｜億美元", highlight=2)
    K.stat_cards(pg, (X0, mid + 24, X1, BODY_END), [
        dict(num="+90.1%", label="被加稅的產品賣美國", note="2019 上半年", dir="up"),
        dict(num="+17.2%", label="台灣整體賣美國", note="2019 全年", dir="up"),
    ], cols=2, name="成長卡")
    K.conclusion_bar(pg, "兩年多賣美國約 110 億美元", "美國客戶改向台灣下單")


def p4_industry(pg):
    top = K.page_title(pg, "哪些產業接最多？", "伺服器、網通接單最多，產線搬回台灣", kicker="產業變化")
    mid = top + 470
    K.stat_cards(pg, (X0, top, X1, mid), [
        dict(num="約 4 倍", label="伺服器產值", note="2019 上半年，比前一年", dir="up"),
        dict(num="+45.8%", label="網通設備產值", note="2019 上半年，比前一年", dir="up"),
    ], cols=2, name="產值卡")
    K.logo_row(pg, (X0, mid + 24, X1, BODY_END), "伺服器產線從中國搬回台灣",
               [("2382", "廣達", "廣達", "林口"), ("2356", "英業達", "英業達", "桃園")])
    K.conclusion_bar(pg, "訂單回來，工廠也跟著回來", "台灣接下美國的伺服器、網通訂單")


def p5_pay(pg):
    top = K.page_title(pg, "科技業薪水漲了多少？", "非主管年薪中位數（萬元）", kicker="薪水變化")
    pay_rows(pg, (X0, top, X1, BODY_END), ("2019", "2021"), [
        ("2330", "台積電", "台積電", "159.6", "185.1"),
        ("2454", "聯發科", "聯發科", "233.9", "399.2"),
        ("3034", "聯詠", "聯詠", "239.8", "401.8"),
    ])
    K.conclusion_bar(pg, "接單變多，薪水一起往上", "IC 設計漲最多，台積電也在漲")


def p6_people(pg):
    top = K.page_title(pg, "分紅回升，人也變多", "以台積電為例：員工分紅與員工人數", kicker="人力變化")
    mid = top + 420
    K.bars(pg, (X0, top, X1, mid), [
        dict(label="2017", value=107.06, text="107"),
        dict(label="2019", value=102.96, text="103"),
        dict(label="2020", value=139.0, text="139")], unit="員工分紅平均｜萬元／人", highlight=2,
        logo=("2330", "台積電"))
    K.before_after(pg, (X0, mid + 24, X1, BODY_END), "台積電員工人數", "51,297", "56,831", "2019 年底", "2020 年底")
    K.conclusion_bar(pg, "訂單多了，公司開始搶人", "台商回台，預期再創造 5.3 萬個工作")


def p7_next(pg):
    K.next_page(pg, EP, "2020 疫情來了，", "台灣出口為何創新高？", "下一篇 EP2：全世界一起搶晶片",
                cta="追蹤，下一篇接著看", hot="創新高")


PAGES = [("2_why.jpg", p2_why), ("3_orders.jpg", p3_orders), ("4_industry.jpg", p4_industry),
         ("5_pay.jpg", p5_pay), ("6_people.jpg", p6_people), ("7_next.jpg", p7_next)]


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(HERE / "cover_v16" / "ep1_cover.jpg", OUT / "1_cover.jpg")
    report = {"1_cover.jpg": "複製 research/cover_v16/ep1_cover.jpg（cover_v16.py audit 通過）"}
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
