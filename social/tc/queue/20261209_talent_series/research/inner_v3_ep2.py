"""第 2 篇內頁 v3（近年台灣科技發展 EP2：疫情 2020～2022）。用 inner_v3_kit 共用元件。
主軸：先講時空背景（疫情、遠距與宅經濟、缺晶片、運價、2022 下半年去庫存）→ 為何台灣受惠（官方說法待核＋本站推論）
     → 受惠／受壓產業 → 前後數據 3 頁（出口與接單、台積電、聯電降溫）→ 人才 → 接第 3 篇 GPT 問世。
數字來源：research/ep2_covid.md、outline_v2.md 第 2 篇、../platform_bonus_research.md 第九節、../chain_data.md
（出處網址在 ep2_v3/post.md 首則留言）。只用底稿信心「中」以上的數字。
執行：python3 social/tc/queue/20261209_talent_series/research/inner_v3_ep2.py
輸出：ep2_v3/1_cover.jpg（複製封面 v15）＋ 2～11 內頁、contact_sheet.jpg、overlap_report.json
新元件（只在本檔，不改 kit）：company_row —— 一列「LOGO＋公司名＋口徑短字」，放在前後對比元件上方。
"""
from __future__ import annotations

import json
import shutil
from pathlib import Path

import inner_v3_kit as K
from inner_v3_kit import INK, SUB

HERE = Path(__file__).resolve().parent
OUT = HERE.parent / "ep2_v3"
TOTAL = 11
EP = 2
X0, X1, BODY_END = K.X0, K.X1, K.BODY_END


def company_row(pg, y, code, cname, note, name="公司列"):
    """本篇新元件：LOGO 64×64＋公司名 38/900＋口徑短字 32/500（同一列，高 64）。回傳下緣 y。"""
    box = (X0, y, X1, y + 64)
    pg.reg(name, "page", box)
    K.logo_box(pg, code, X0, y, 64, name, f"{name}LOGO", cname)
    b = K.T(pg, (X0 + K.logo_w(code, cname, 64) + 16, y + 32), cname, 38, 900, INK, f"{name}名", name, "lm", num=0)
    if note:
        K.T(pg, (b[2] + 20, y + 32), note, 32, 500, SUB, f"{name}註", name, "lm", num=0)
    return y + 64


# ---------------------------------------------------------------- 背景
def p2_timeline(pg):
    top = K.page_title(pg, "疫情三年發生什麼事", "封城、遠距、缺晶片、塞港，到 2022 下半年轉冷", kicker="先看背景")
    K.timeline_h(pg, (X0, top, X1, BODY_END), [
        dict(date="2020 初", title="疫情擴散，\n遠距上班\n上課成常態"),
        dict(date="2020 下半年", title="8 吋晶圓\n產能吃緊，\n報價調漲"),
        dict(date="2021", title="缺晶片\n擴散到汽車"),
        dict(date="2021-09", title="貨櫃運價\n到高點", num="約 10,377 美元"),
        dict(date="2022 下半年", title="客戶去庫存，\n出口連 4 個月\n負成長", key=True),
    ])
    K.conclusion_bar(pg, "三年內，從搶貨走到去庫存", "先看需求為何一次湧進來")


def p3_demand(pg):
    top = K.page_title(pg, "需求為何突然暴增", "需求一起變多，產能卻沒有跟上", kicker="先看背景")
    K.flow_steps(pg, (X0, top, X1, BODY_END), [
        [dict(tag="遠距與宅經濟", title="筆電、網通接單變多", body="平板、顯示卡也一起拉貨", kind="up"),
         dict(tag="5G 換機", title="手機晶片用量變多", body="估計比上一代多約三到四成", kind="up")],
        dict(tag="供給", title="8 吋晶圓產能多年沒加", body="電源管理、驅動 IC 多在這裡生產", kind="grey"),
        dict(tag="2020 下半年", title="8 吋廠稼動率 90% 以上", body="部分產線超過滿載，報價調漲", kind="blue"),
    ])
    K.conclusion_bar(pg, "需求變多、產能沒加，缺貨擴散", "接著一路擴到汽車與海運")


def p4_shortage(pg):
    top = K.page_title(pg, "缺貨擴散，連運費都飆", "全球貨櫃運價指數：美元／40 呎櫃", kicker="先看背景")
    mid = top + 430
    K.before_after(pg, (X0, top, X1, mid), "全球貨櫃運價", "1,420", "10,377", "2019 平均", "2021-09 高點",
                   delta="約 7.3 倍")
    K.stat_cards(pg, (X0, mid + 24, X1, BODY_END), [
        dict(num="約 2,100 億美元", label="汽車業因缺晶片\n少收的營收", note="2021 年預測值", dir="down"),
        dict(num="2,120 美元", label="2022 年底運價回落", note="2022-12 單週", dir="down"),
    ], cols=2, name="補充卡")
    K.conclusion_bar(pg, "缺晶片加上塞港，供應鏈大亂", "2022 年底運價回落，熱度退去")


# ---------------------------------------------------------------- 為何台灣
def p5_why(pg):
    top = K.page_title(pg, "為何訂單偏偏到台灣？", "左欄是官方說法，右欄是本站整理，分開看", kicker="為何台灣受惠")
    K.compare_rows(pg, (X0, top, X1, BODY_END), [
        dict(label="接單", left="財政部：\n防疫得當後，\n台灣獲得轉單",
             right="2020-04 起 253 天\n無本土病例，工廠\n沒有大規模停工"),
        dict(label="製程", left="財政部：半導體\n先進製程優勢\n持續發揮",
             right="代工、封測、IC 設計、\nPCB、組裝同在\n一條鏈，交期短"),
        dict(label="需求", left="經濟部：美國推\n5G，加上疫情下\n遠距需求",
             right="出口一半以上\n是電子產品，需求\n直接反映到接單"),
    ], heads=("官方說法（待核）", "本站整理（推論）"))
    K.conclusion_bar(pg, "多個條件同時成立，不是單一原因", "官方原文待核；右欄為本站推論")


def p6_industry(pg):
    top = K.page_title(pg, "受惠與受壓的產業", "同一波需求，有人接單衝高，有人缺料或先降溫", kicker="影響哪些產業")
    K.two_col(pg, (X0, top, X1, BODY_END),
              dict(head="受惠", kind="up", items=[
                  dict(name="電子產品接單", num="2,074 億美元", note="2021 外銷訂單"),
                  dict(name="資通訊接單", num="1,930.7 億美元", note="2021 外銷訂單"),
                  dict(name="晶圓代工", num="連 10 季創高", note="前十大單季產值，2021 Q4")]),
              dict(head="受壓／先降溫", kind="down", items=[
                  dict(name="全球汽車", num="少產約 770 萬輛", note="2021 缺晶片（預測）"),
                  dict(name="成熟製程代工", num="營收季減 30.3%", note="2022 Q4", logo=("5347", "世界先進")),
                  dict(name="驅動 IC", num="營收 −18.77%", note="2022 全年", logo=("3034", "聯詠"))]))
    K.conclusion_bar(pg, "同一波需求，有快有慢", "下游先喊停，晶圓代工較晚降溫")


# ---------------------------------------------------------------- 前後數據
def p7_export(pg):
    top = K.page_title(pg, "出口與接單，連創新高", "接單＝外銷訂單，是台灣廠商接單，含海外生產", kicker="前後對比 1／3")
    mid = BODY_END - 340
    K.bars(pg, (X0, top, X1, mid - 24), [
        dict(label="2019", value=3293.4, text="3,293.4"),
        dict(label="2020", value=3452.8, text="3,452.8"),
        dict(label="2021", value=4464.5, text="4,464.5"),
        dict(label="2022", value=4795.2, text="4,795.2")], unit="台灣全年出口｜億美元", highlight=3)
    K.big_compare(pg, (X0, mid, X1, BODY_END),
                  dict(label="2020 台灣廠商接單", num="5,336.6", sub="億美元，當年新高"),
                  dict(label="2021 台灣廠商接單", num="6,741.3", dir=None, sub="億美元，再創新高"), vs=False)
    K.conclusion_bar(pg, "出口 2022 仍創高，接單 2021 最高", "接單含海外生產，不等於台灣出口")


def p8_tsmc(pg):
    top = K.page_title(pg, "台積電：營收與獲利前後", "2019 對比 2022，日曆年", kicker="前後對比 2／3")
    y = company_row(pg, top, "2330", "台積電", "合併財報｜新台幣億元")
    h = (BODY_END - (y + 24) - 24) / 2
    b1 = (X0, y + 24, X1, y + 24 + h)
    b2 = (X0, b1[3] + 24, X1, BODY_END)
    K.before_after(pg, b1, "營收", "10,700", "22,639", "2019", "2022", delta="約 2.1 倍", name="營收")
    K.before_after(pg, b2, "稅後純益", "3,453", "10,165", "2019", "2022", delta="約 2.9 倍", name="純益")
    K.conclusion_bar(pg, "獲利放大的幅度，比營收更大", "只比 2019 與 2022 兩個年度")


def p9_cool(pg):
    top = K.page_title(pg, "從滿載到降溫", "產能利用率在 2022 年底開始下滑", kicker="前後對比 3／3")
    y = company_row(pg, top, "2303", "聯電", "產能利用率｜單季")
    mid = y + 24 + 410
    K.big_compare(pg, (X0, y + 24, X1, mid), dict(label="2020 Q4", num="99%", dir="up", sub="接近滿載"),
                  dict(label="2022 Q4", num="90%", dir="down", sub="開始下滑"), vs=False)
    K.stat_cards(pg, (X0, mid + 24, X1, BODY_END), [
        dict(num="−23.2%", label="2022-12 外銷訂單", note="單月年增率", dir="down"),
        dict(num="約 70%", label="2023 Q1 產能利用率", note="聯電公司預期", dir="down"),
    ], cols=2, name="降溫卡")
    K.conclusion_bar(pg, "高點不是常態，下游先喊停", "上游晶圓代工到年底才明顯降溫")


# ---------------------------------------------------------------- 人才
def p10_talent(pg):
    top = K.page_title(pg, "產業變了，再看人才", "非主管全時員工薪資中位數，2019→2022 增幅", kicker="人才與薪資")
    mid = top + 360
    K.stat_cards(pg, (X0, top, X1, mid), [
        dict(num="+52.6%", label="台積電", note="晶圓代工", dir="up", logo=("2330", "台積電")),
        dict(num="+60.2%", label="聯發科", note="IC 設計", dir="up", logo=("2454", "聯發科")),
        dict(num="+34.4%", label="聯詠", note="IC 設計", dir="up", logo=("3034", "聯詠")),
    ], cols=3, name="中位數卡")
    K.stat_cards(pg, (X0, mid + 24, X1, BODY_END), [
        dict(num="139 萬元", label="台積電員工分紅平均", note="2020 年度｜公告總額\n÷員工數（推算）",
             logo=("2330", "台積電")),
        dict(num="+3.8%", label="對照：全國薪資中位數", note="口徑不同：全國本國籍\n全時員工，2019→2022",
             dir="down"),
    ], cols=2, name="分紅卡")
    K.conclusion_bar(pg, "同樣受惠，各家漲幅不同", "全國數字只作對照，不與單一公司比")


def p11_next(pg):
    K.next_page(pg, EP, "2022 下半年訂單轉冷，", "同年 11 月，誰上線了？", "下一篇 EP3：GPT 問世",
                cta="追蹤，下一篇接著看", hot="誰上線了")


PAGES = [("2_timeline.jpg", p2_timeline), ("3_demand.jpg", p3_demand), ("4_shortage.jpg", p4_shortage),
         ("5_why_taiwan.jpg", p5_why), ("6_industry.jpg", p6_industry), ("7_export_orders.jpg", p7_export),
         ("8_tsmc.jpg", p8_tsmc), ("9_cooldown.jpg", p9_cool), ("10_talent.jpg", p10_talent),
         ("11_next.jpg", p11_next)]


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(HERE / "cover_v15" / "ep2_cover.jpg", OUT / "1_cover.jpg")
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
