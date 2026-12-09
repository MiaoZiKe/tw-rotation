"""第 1 篇內頁 v3（近年台灣科技發展 EP1：中美貿易）。用 inner_v3_kit 共用元件。
主軸：中美貿易戰開打 → 客戶避開中國製（中國＋1）→ 台灣在第 3 波清單受益 → 受惠／受壓產業 → 前後數據 → 人才 → 接第 2 篇。
數字來源：research/ep1_tradewar.md、why_tradewar.md、check_53146.md、outline_v2.md 第 1 篇（出處網址在 ep1_v3/post.md 首則留言）。
執行：python3 social/tc/queue/20261209_talent_series/research/inner_v3_ep1.py
輸出：ep1_v3/1_cover.jpg（複製封面 v15）＋ 2～11 內頁、contact_sheet.jpg、overlap_report.json
"""
from __future__ import annotations

import json
import shutil
from pathlib import Path

import inner_v3_kit as K
from inner_v3_kit import BLUE, GREY, SUB

HERE = Path(__file__).resolve().parent
OUT = HERE.parent / "ep1_v3"
TOTAL = 11
EP = 1
X0, X1, BODY_END = K.X0, K.X1, K.BODY_END


def p2_why(pg):
    top = K.page_title(pg, "貿易戰為什麼開打？", "三條線疊在一起；美中說法並列，不選邊", kicker="先看起因")
    K.compare_rows(pg, (X0, top, X1, BODY_END), [
        dict(label="貿易\n逆差", left="2017 年美國對中國商品逆差約 3,750 億美元",
             right="把摩擦升級歸於美方的單邊與保護主義"),
        dict(label="科技與\n智財", left="301 報告：施壓技術\n移轉、智財保護不足",
             right="技術合作是企業自願的商業行為"),
        dict(label="競爭\n結構", left="視中國往半導體爬升\n為產業與安全挑戰",
             right="不接受以放棄\n「中國製造 2025」\n為談判前提"),
    ])
    K.conclusion_bar(pg, "沒有單一原因，三條線一起推", "科技業因此成了主戰場")


def p3_timeline(pg):
    top = K.page_title(pg, "2018 起發生什麼事", "先是關稅，再到中興、華為的出口管制", kicker="時間軸")
    K.timeline_h(pg, (X0, top, X1, BODY_END), [
        dict(date="2018-03", title="301 調查\n報告發布"),
        dict(date="2018-04", title="美國對中興\n下禁售令", logos=[("ZTE", "中興")]),
        dict(date="2018-07～09", title="分三波加稅", num="約 2,500 億美元"),
        dict(date="2019-05", title="第 3 波稅率\n升到 25%；\n華為列入\n實體清單", logos=[("HUAWEI", "華為")], key=True),
        dict(date="2020-05～09", title="晶片管制擴大，\n中芯停供\n華為海思", logos=[("SMIC", "中芯")]),
    ])
    K.conclusion_bar(pg, "從關稅一路延伸到晶片", "2020-01 簽第一階段協議，多數關稅未取消")


def p4_china1(pg):
    top = K.page_title(pg, "為何台灣接到單？", "客戶避開中國製，改成「中國＋1」分散產地", kicker="為何台灣受惠")
    K.flow_steps(pg, (X0, top, X1, BODY_END), [
        dict(tag="2018-09 起", title="第 3 波清單：約 2,000 億美元中國貨加稅",
             body="大量是電子產品；2019-05 稅率由 10% 升到 25%", kind="grey"),
        dict(tag="中國＋1", title="客戶把一部分訂單分散到中國以外",
             body="有中國產線的台商，約兩成調整產線", kind="blue"),
        [dict(title="台灣", body="科技業產線傾向移回台灣", kind="up"),
         dict(title="東協等地", body="紡織、化學、電機多移往東協", kind="down")],
    ])
    K.conclusion_bar(pg, "訂單分散，台灣接到其中一部分", "不是全部轉來台灣")


def p5_gain(pg):
    top = K.page_title(pg, "第 3 波清單中受益最大", "財政部分析：2019 上半年美國進口年增率", kicker="為何台灣受惠")
    mid = top + 470
    K.big_compare(pg, (X0, top, X1, mid), dict(label="美國自中國進口", num="−12.4%", dir="down", sub="2019 上半年"),
                  dict(label="美國自台灣進口", num="+20.2%", dir="up", sub="2019 上半年"))
    K.stat_cards(pg, (X0, mid + 24, X1, BODY_END), [
        dict(num="+90.1%", label="301 清單產品對美出口", note="2019 上半年", dir="up"),
        dict(num="+17.2%", label="台灣全年對美出口", note="2019 全年", dir="up"),
    ], cols=2, name="補充卡")
    K.conclusion_bar(pg, "美國少買中國貨，改向台灣多買", "限第 3 波清單；越南、墨西哥、南韓也受益")


def p6_industry(pg):
    top = K.page_title(pg, "受惠與受壓的產業", "2019 上半年：有人接單變多，有人出口增、產值減", kicker="影響哪些產業")
    mid = BODY_END - 200
    K.two_col(pg, (X0, top, X1, mid - 24),
              dict(head="受惠", kind="up", items=[
                  dict(name="伺服器", num="產值約 4 倍", note="年比"),
                  dict(name="網通設備", num="產值 +45.8%", note="年比")]),
              dict(head="受壓", kind="down", items=[
                  dict(name="電力設備", num="產值 −10.5%", note="清單產品對美出口 +16.2%"),
                  dict(name="機械", num="產值 −13.2%", note="清單產品對美出口 +8.9%")]))
    K.logo_row(pg, (X0, mid, X1, BODY_END), "中國產線受衝擊，伺服器產線搬回台灣",
               [("2382", "廣達", "廣達", "林口"), ("2356", "英業達", "英業達", "桃園")])
    K.conclusion_bar(pg, "出口增，不等於整體產值增", "電子品占台灣出口近半")


def p7_export(pg):
    top = K.page_title(pg, "出口去向：對美占比墊高", "占台灣總出口比重；對中國大陸＋香港 2020 又回升",
                       kicker="前後對比 1／3")
    K.line(pg, (X0, top, X1, BODY_END), ["2018", "2019", "2020"], [
        dict(name="中國大陸＋香港", vals=[41.2, 40.1, 43.9], col=GREY, text=["41.2%", "40.1%", "43.9%"]),
        dict(name="美國（推算）", vals=[11.8, 14.1, 14.6], col=BLUE, text=["11.8%", "14.1%", "14.6%"], hollow={0, 1, 2}),
    ], ymax=50)
    K.conclusion_bar(pg, "2019 轉向美國，但不是單向脫中", "疫情那年，對中港占比又回升")


def p8_foundry(pg):
    top = K.page_title(pg, "晶圓代工：中芯沒有擴大", "全球晶圓代工市占（依營收）；空心點＝預估",
                       kicker="前後對比 2／3")
    K.line(pg, (X0, top, X1, BODY_END), ["2017\n年度", "2019 Q2\n單季", "2020 Q4\n單季"], [
        dict(name="台積電", vals=[55.9, 49.2, 55.6], col=BLUE, text=["55.9%", "49.2%", "55.6%"], hollow={0, 2},
             dashed=True, logo=("2330", "台積電")),
        dict(name="中芯", vals=[5.4, 5.1, 4.3], col=GREY, text=["5.4%", "5.1%", "4.3%"], hollow={2},
             dashed=True, logo=("SMIC", "中芯")),
    ], ymax=65)
    K.conclusion_bar(pg, "台積電 2019 低點後回升", "中芯同期沒有擴大")


def p9_reshore(pg):
    top = K.page_title(pg, "台商回台，核定了多少？", "「歡迎台商回台投資」方案，累計至 2019-10-03",
                       kicker="前後對比 3／3")
    mid = top + 400
    K.stat_cards(pg, (X0, top, X1, mid), [
        dict(num="53,146 個", label="預期創造的本國就業機會", note="核定時的承諾值，不是已增加的就業", hero=True)],
        cols=1, name="主卡")
    K.stat_cards(pg, (X0, mid + 24, X1, BODY_END), [
        dict(num="146 家", label="通過審查的廠商"),
        dict(num="6,152 億元", label="核定投資金額（承諾）")], cols=2, name="副卡")
    K.conclusion_bar(pg, "承諾值，不等於實際投入", "只算這一個方案，不含根留台灣")


def p10_talent(pg):
    top = K.page_title(pg, "產業變了，再看人才", "產業變化之後，看台積電員工的分紅與薪資", kicker="人才與薪資")
    mid = top + 470
    K.bars(pg, (X0, top, X1, mid), [
        dict(label="2017", value=107.06, text="107.06"),
        dict(label="2018", value=109.62, text="109.62"),
        dict(label="2019", value=102.96, text="102.96")], unit="員工分紅平均＝公告總額 ÷ 員工數｜萬元／人（推算）", value_col=BLUE,
        logo=("2330", "台積電"))
    K.stat_cards(pg, (X0, mid + 24, X1, BODY_END), [
        dict(num="159.6 萬元", label="台積電非主管薪資中位數", note="2019 年度：證交所首度公布，之前查無",
             logo=("2330", "台積電"))], cols=1, name="中位數卡")
    K.conclusion_bar(pg, "2019 起，才有中位數可以比", "之後的變化，下一篇接著看")


def p11_next(pg):
    K.next_page(pg, EP, "2020 疫情來了，", "台灣出口為何創新高？", "下一篇 EP2：全世界一起搶晶片",
                cta="追蹤，下一篇接著看", hot="創新高")


PAGES = [("2_why.jpg", p2_why), ("3_timeline.jpg", p3_timeline), ("4_china_plus1.jpg", p4_china1),
         ("5_gain.jpg", p5_gain), ("6_industry.jpg", p6_industry), ("7_export_share.jpg", p7_export),
         ("8_foundry.jpg", p8_foundry), ("9_reshoring.jpg", p9_reshore), ("10_talent.jpg", p10_talent),
         ("11_next.jpg", p11_next)]


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(HERE / "cover_v15" / "ep1_cover.jpg", OUT / "1_cover.jpg")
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
