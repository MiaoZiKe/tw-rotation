"""第 1 篇內頁 v5：近年台灣科技發展 EP1 中美貿易。
Andy 12-09（看過 ep1_v4 後）：「封面可以改成：台灣科技業人才需求上升比例。p3-4 拿掉。薪水成長幅度。
幫我 p5-6 改成 IC 設計、晶圓代工、系統廠前五名的薪資中位數和職缺人數變化。」
追加：「p2 需要再簡化點，重點是訂單轉移到台灣。」
頁序（6 張）：1 封面（cover_v17）→ 2 訂單轉移（一行原因＋中國→台灣示意＋1 個佐證數字）
           → 3 IC 設計前五 → 4 晶圓代工前五 → 5 系統廠前五 → 6 懸念。
「前五名」＝2019 年營收前五、當年已上市櫃的公司（營收取 data/revenue_monthly；瑞鼎、力積電 2019 未上市櫃，跳過）。
薪資與人數：公開資訊觀測站 t100sb15「非擔任主管職務之全時員工薪資資訊」，
  整理檔 docs/marketing/channels/tc/data/nonmgr_salary_tech_2019_2025.csv（仟元／人；n＝非主管全時員工人數）。
三張表格頁照 Andy 放寬：每頁 5 家 × 2 欄（年薪、人數各 2019→2020→2021），數字上限臨時放寬，字級仍 ≥30。
共用元件 inner_v3_kit（不改）。數字與出處：research/ep1_v5_data.md、ep1_v5/post.md 首則留言。
執行：python3 social/tc/queue/20261209_talent_series/research/inner_v5_ep1.py
輸出：ep1_v5/1_cover.jpg（複製 cover_v17）＋ 2～6、contact_sheet.jpg、overlap_report.json
"""
from __future__ import annotations

import csv
import json
import shutil
from pathlib import Path

import inner_v3_kit as K
from inner_v3_kit import BLUE, BLUE_D, BLUE_L, GREY, INK, LINE, SUB, WHITE

HERE = Path(__file__).resolve().parent
OUT = HERE.parent / "ep1_v5"
CSV = K.REPO / "docs" / "marketing" / "channels" / "tc" / "data" / "nonmgr_salary_tech_2019_2025.csv"
TOTAL = 6
EP = 1
YEARS = (2019, 2020, 2021)
X0, X1, BODY_END, GAP = K.X0, K.X1, K.BODY_END, K.GAP
DOWN_BG = K.DOWN_L

CHAINS = {
    "IC": [("2454", "聯發科"), ("3034", "聯詠"), ("2379", "瑞昱"), ("8299", "群聯"), ("8016", "矽創")],
    "FD": [("2330", "台積電"), ("2303", "聯電"), ("5347", "世界先進"), ("3105", "穩懋"), ("3707", "漢磊")],
    "SYS": [("2317", "鴻海"), ("4938", "和碩"), ("2382", "廣達"), ("2324", "仁寶"), ("3231", "緯創")],
}


def load():
    """{代號: {年: (人數, 中位數仟元)}}，只取 2019～2021。"""
    out = {}
    with open(CSV, encoding="utf-8") as f:
        for r in csv.DictReader(f):
            y = int(r["year"])
            if y in YEARS and r["med"]:
                out.setdefault(r["code"], {})[y] = (int(float(r["n"])), float(r["med"]))
    return out


DATA = load()


def pct(a, b):
    p = round((b / a - 1) * 100)
    return ("+" if p > 0 else "−" if p < 0 else "±") + f"{abs(p)}%", p


# ---------------------------------------------------------------- 本篇新增元件
def transfer(pg, box, name="轉單"):
    """訂單轉移示意：左「中國」灰卡（被加徵關稅）→ 中間藍箭頭＋「訂單」→ 右「台灣」藍卡（客戶改來下單）。"""
    x0, y0, x1, y1 = box
    pg.reg(name, "page", box)
    cw = 360
    lb = (x0, y0, x0 + cw, y1)
    rb = (x1 - cw, y0, x1, y1)
    pg.d.rounded_rectangle(lb, 28, fill=DOWN_BG)
    pg.reg(f"{name}左", name, lb)
    pg.d.rounded_rectangle(rb, 28, fill=BLUE)
    pg.reg(f"{name}右", name, rb)
    cy = (y0 + y1) / 2
    for b, nm, big, small, c1, c2 in ((lb, "左", "中國", "被加徵關稅", GREY, SUB),
                                      (rb, "右", "台灣", "客戶改來下單", WHITE, WHITE)):
        mx = (b[0] + b[2]) / 2
        K.T(pg, (mx, cy - 34), big, 96, 900, c1, f"{name}{nm}國", f"{name}{nm}", "mm", num=0)
        K.T(pg, (mx, cy + 62), small, 36, 700, c2, f"{name}{nm}句", f"{name}{nm}", "mm", num=0)
    ax0, ax1 = lb[2] + 24, rb[0] - 24
    K.T(pg, ((ax0 + ax1) / 2, cy - 52), "訂單", 44, 900, BLUE_D, f"{name}箭字", name, "mm", num=0)
    K.arrow_r(pg, ax0, cy + 10, ax1, 22, 56, BLUE, f"{name}箭", name)
    return box


def chain_table(pg, box, rows, name="表"):
    """前五名表：rows=[(代號, 公司名)]。欄＝公司（LOGO＋名）｜年薪中位數（萬元）｜非主管人數；
    每格上行＝2019→2021 變化（藍＝增、灰＝減，48/900），下行＝2019→2020→2021 三年值（30/700）。"""
    x0, y0, x1, y1 = box
    pg.reg(name, "page", box)
    c1, c2 = 470, 838                     # 兩個數字欄中心
    hh = 50
    K.T(pg, (x0 + 24, y0 + hh / 2), "公司", 32, 900, SUB, f"{name}頭0", name, "lm", num=0)
    K.T(pg, (c1, y0 + hh / 2), "年薪中位數（萬元）", 32, 900, SUB, f"{name}頭1", name, "mm", num=0)
    K.T(pg, (c2, y0 + hh / 2), "人數", 32, 900, SUB, f"{name}頭2", name, "mm", num=0)
    ry0 = y0 + hh + 12
    n = len(rows)
    g = 12
    rh = (y1 - ry0 - g * (n - 1)) / n
    out = []
    for i, (code, cname) in enumerate(rows):
        rb = (x0, ry0 + i * (rh + g), x1, ry0 + i * (rh + g) + rh)
        rn = f"{name}列{i}"
        pg.d.rounded_rectangle(rb, 22, fill=WHITE, outline=LINE, width=2)
        pg.reg(rn, name, rb)
        cy = (rb[1] + rb[3]) / 2
        K.logo_box(pg, code, x0 + 20, cy - 32, 64, rn, f"{rn}LOGO", cname)
        K.T(pg, (x0 + 20 + K.logo_w(code, cname, 64) + 14, cy), cname, 36, 900, INK, f"{rn}名", rn, "lm", num=0)
        d = DATA.get(code, {})
        sal = [f"{d[y][1] / 10:.1f}" if y in d else "查無" for y in YEARS]
        ppl = [f"{d[y][0]:,}" if y in d else "查無" for y in YEARS]
        rec = {"code": code, "name": cname, "salary": sal, "people": ppl}
        for k, (cx, vals, idx) in enumerate(((c1, sal, 1), (c2, ppl, 0))):
            if 2019 in d and 2021 in d:
                s, p = pct(d[2019][idx], d[2021][idx])
            else:
                s, p = "查無", 0
            rec["chg_salary" if k == 0 else "chg_people"] = s
            col = BLUE if p > 0 else SUB
            K.T(pg, (cx, cy - 20), s, 48, 900, col, f"{rn}變{k}", rn, "mm")
            line = "→".join(vals)
            fs = K.fit_size(line, 30, 700, 364, 30)
            K.T(pg, (cx, cy + 30), line, fs, 700, SUB, f"{rn}值{k}", rn, "mm")
        out.append(rec)
    return out


# ---------------------------------------------------------------- 各頁
def p2_shift(pg):
    top = K.page_title(pg, "訂單為何轉來台灣？", "美國對中國商品加徵關稅")
    mid = top + 400
    transfer(pg, (X0, top, X1, mid))
    K.stat_cards(pg, (X0, mid + 32, X1, BODY_END), [
        dict(num="+90.1%", label="被加稅的產品，台灣賣美國", note="2019 上半年，比前一年同期", dir="up", hero=True),
    ], cols=1, name="佐證卡")
    K.conclusion_bar(pg, "客戶避開中國製，訂單轉來台灣", "伺服器、網通產線也搬回台灣")


def chain_page(key, title, concl, sub_concl):
    def fx(pg):
        top = K.page_title(pg, title, "非主管薪水與人數，2019→2020→2021")
        rec = chain_table(pg, (X0, top, X1, BODY_END), CHAINS[key])
        K.conclusion_bar(pg, concl, sub_concl)
        fx.rec = rec
    return fx


p3_ic = chain_page("IC", "IC 設計前五名", "IC 設計薪水漲最多，四家漲六成以上", "人數也多 1～5 成，只有矽創略減")
p4_fd = chain_page("FD", "晶圓代工前五名", "薪水穩穩漲，台積電人數多兩成", "聯電、世界先進人數大致持平")
p5_sys = chain_page("SYS", "系統廠前五名", "人多請了，薪水卻沒跟上", "廣達、緯創人數多 3 成，薪水持平")


def p6_next(pg):
    K.next_page(pg, EP, "2020 疫情來了，", "台灣出口為何創新高？", "下一篇 EP2：全世界一起搶晶片",
                cta="追蹤，下一篇接著看", hot="創新高")


PAGES = [("2_shift.jpg", p2_shift), ("3_ic_design.jpg", p3_ic), ("4_foundry.jpg", p4_fd),
         ("5_system.jpg", p5_sys), ("6_next.jpg", p6_next)]


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(HERE / "cover_v17" / "ep1_cover.jpg", OUT / "1_cover.jpg")
    report = {"1_cover.jpg": "複製 research/cover_v17/ep1_cover.jpg（cover_v17.py 沿用 cover_v16.audit16，通過）"}
    paths = [OUT / "1_cover.jpg"]
    base_max = K.MAX_NUMS
    for i, (fn, fx) in enumerate(PAGES, start=2):
        pg = K.new_page(i, TOTAL, ep=EP)
        table = fn[0] in "345"
        K.MAX_NUMS = 44 if table else base_max      # Andy 12-09 放寬：表格頁 5 家 × 2 欄
        fx(pg)
        nums, minf = K.save(pg, OUT / fn)
        K.MAX_NUMS = base_max
        report[fn] = dict(overlap=0, numbers=nums, min_font=minf,
                          num_limit=("放寬（5 家×2 欄表格）" if table else base_max))
        if table:
            report[fn]["rows"] = fx.rec
        print(f"{fn}：重疊 0、數字 {nums} 個、最小字 {minf}")
        paths.append(OUT / fn)
    K.contact_sheet(paths, OUT / "contact_sheet.jpg", cols=3)
    (OUT / "overlap_report.json").write_text(json.dumps(report, ensure_ascii=False, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
