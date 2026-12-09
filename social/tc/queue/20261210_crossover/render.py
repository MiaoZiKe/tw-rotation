"""②輪播第六棒 A：非本科進科技圈比例增加，核心原因為何（7 頁，draft）。"""
import sys
from pathlib import Path
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "20261209_talent_series" / "research"))
import inner_v3_kit as K
from carousel_kit import Page

class P(K.KPage):
    def header(self):
        Page.header(self)
        K.era_tag(self, 424, 45, "非本科跨界", kind="blue", name="階段標籤", parent="header", h=50)

def page(i):
    K._ensure_fonts()
    return P(i, 7, 1)

out = []
def save(pg, name):
    p = HERE / name; K.save(pg, p); out.append(p)

# 1 封面
pg = page(1)
y = 300
for ln in ["非本科進科技圈", "比例增加，", "核心原因為何？"]:
    b = K.T(pg, (K.X0, y), ln, 96, 900, K.INK, f"封面標{ln}"); y = b[3] + 18
b = K.T(pg, (K.X0, y + 40), "三個原因，一個入口", 44, 700, K.BLUE_D, "封面副標")
K.stat_cards(pg, (K.X0, b[3] + 60, K.X1, K.BODY_END), [
    dict(num="2.4→6.5兆", label="台灣 IC 產值", note="2016→2025", dir="up"),
    dict(num="6成", label="操作技術類職缺", note="不限科系（2026）", dir="up")], cols=2)
K.conclusion_bar(pg, "答案在第 3～6 頁", "看完知道非本科該從哪個門進")
save(pg, "1_cover.jpg")

# 2 比例真的在增加？
pg = page(2)
top = K.page_title(pg, "比例真的在增加？", "沒有機構公布在職人數，看三個方向", kicker="先講清楚")
K.stat_cards(pg, (K.X0, top, K.X1, K.BODY_END), [
    dict(num="6成", label="操作／技術／維修類", note="職缺不限科系", dir="up", hero=True),
    dict(num="+2～3", label="三大職類科系不拘", note="比例比前一年高", dir="up"),
    dict(num="1/3", label="半導體培訓基地學員", note="是跨領域背景", dir="up"),
    dict(num="4成", label="想進半導體的求職者", note="不是工程學科", dir=None)], cols=2)
K.conclusion_bar(pg, "增加的是開給非本科的位子", "企業端放寬，學員端也真的有人進來")
save(pg, "2_ratio.jpg")

# 3 原因一：產業變大
pg = page(3)
top = K.page_title(pg, "原因一：產業變大近三倍", "台灣 IC 產業產值", kicker="原因一")
K.before_after(pg, (K.X0, top, K.X1, K.BODY_END), "IC 產業產值", "2.4 兆", "6.5 兆", "2016", "2025", delta="約 2.7 倍")
K.conclusion_bar(pg, "協會估 2026 還要再破 9 兆", "產能一路蓋，就要一路找人")
save(pg, "3_output.jpg")

# 4 原因二：位子變多
pg = page(4)
top = K.page_title(pg, "原因二：多出約 7 萬個位子", "三大科學園區上班人數", kicker="原因二")
K.bars(pg, (K.X0, top, K.X1, K.BODY_END), [
    dict(label="2016", value=26.9, text="26.9萬"),
    dict(label="2022", value=32.3, text="32.3萬"),
    dict(label="2025", value=34.0, text="約34萬")], "萬人", highlight=2)
K.conclusion_bar(pg, "園區營收八成以上來自積體電路", "位子增加的主力就是半導體")
save(pg, "4_jobs.jpg")

# 5 原因三：本科生不夠分
pg = page(5)
top = K.page_title(pg, "原因三：本科生不夠分", "半導體業每月徵才人數", kicker="原因三")
K.big_compare(pg, (K.X0, top, K.X1, K.BODY_END),
    dict(label="2025 年 5 月", num="3.4萬", dir=None, sub="每月職缺"),
    dict(label="2026 上半年", num="4.7萬", dir="up", sub="年增逾兩成"))
K.conclusion_bar(pg, "招不滿，企業只好放寬科系", "放寬最多的是操作、技術、維修類")
save(pg, "5_shortage.jpg")

# 6 為何都想來
pg = page(6)
top = K.page_title(pg, "為何大家都想擠進來？", "本國籍全時受僱員工平均年薪，2024 年", kicker="為何想來")
K.big_compare(pg, (K.X0, top, K.X1, K.BODY_END),
    dict(label="全國", num="77.6萬", dir=None, sub="平均總薪資"),
    dict(label="新竹市（竹科所在）", num="129.8萬", dir="up", sub="全台縣市第一"))
K.conclusion_bar(pg, "竹科所在的新竹市，平均年薪全台最高", "產業集中的地方，薪水就往上拉")
save(pg, "6_pay.jpg")

# 7 門開在哪
pg = page(7)
top = K.page_title(pg, "非本科，門開在哪？", "從入口一路往上走", kicker="收尾")
K.flow_steps(pg, (K.X0, top, K.X1, K.BODY_END), [
    dict(tag="入口", title="操作技術員、品管、廠務環安", body="六成不限科系，企業多半自己訓練", kind="up"),
    dict(tag="補強", title="職訓班或跨域學程", body="勞動部 2025 年開 65 班", kind="blue"),
    dict(tag="往上", title="製程助理工程師", body="設備、研發工程師仍以電機、機械本科為主", kind="grey")])
K.conclusion_bar(pg, "先挑對入口，比先補證照有用", "留言「跨科系」拿完整版")
save(pg, "7_entry.jpg")

K.contact_sheet(out, HERE / "contact_sheet.jpg")
print("ok", len(out))
