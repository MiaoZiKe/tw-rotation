"""近年台灣科技發展 EP4（系列最終篇：AI Agent／整櫃時代，2024→2025）完整貼文。
Andy 12-11「第四篇 Follow 那邏輯下去製作」＝照 EP3 定案邏輯：
  ①主數字一律產業整體口徑（N 家合計＝Σ人數×平均薪資÷Σ人數），個別公司只寫「例：」；
  ②排名只收真正受惠的公司，不硬補名額（伺服器組裝只有四家；緯穎 2025 申報人數 4,210→1,296 口徑大變，不列）；
  ③曲線 XY 軸、最新點橘色、完整世界地圖；④封面時間軸卡片延續 EP1～EP3（EP4＝2024～ AI Agent）；⑤出處兩年同口徑。
頁序（9 張）：1 封面 → 2 AI 開始做事（流程）→ 3 訂單為何還在找台灣（地圖＋輝達曲線 24Q1～25Q4）
  → 4 誰在搶人（數字卡＋收錄公司）→ 5～8 四環節（晶片封測／散熱電源／高速傳輸／伺服器組裝）→ 9 系列完結頁。
沿用 inner_ep3_ai.py、inner_ep2_covid.py 的元件（只讀不改）。
營收年增＝公開資訊觀測站月營收 2025 全年÷2024 全年（data/revenue_monthly）；原因句查證見 ep4_reasons_2025.md。
執行：python3 social/tc/queue/20261209_talent_series/research/inner_ep4_agent.py
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import inner_v3_kit as K
import inner_ep2_covid as E2
import inner_ep3_ai as E3     # 匯入時會套 EP3 設定，下面全部覆寫成 EP4
import ep4_bonus_page as BP   # Andy 12-11 新增：AI 受惠公司分紅與年薪成長頁

OUT = K.REPO / "social" / "tc" / "queue" / "20261213_agent_ep4"
TOTAL, EP = 10, 4
Y1, Y2 = 2024, 2025
E3.Y1, E3.Y2 = Y1, Y2

CHIP = [("2330", "台積電"), ("5274", "信驊"), ("3443", "創意"), ("6515", "穎崴"), ("2449", "京元電")]
COOL = [("3017", "奇鋐"), ("3324", "雙鴻"), ("6805", "富世達"), ("2308", "台達電"), ("2301", "光寶科")]
LINK = [("2383", "台光電"), ("2368", "金像電"), ("6274", "台燿"), ("3081", "聯亞"), ("4979", "華星光")]
SYS = [("3231", "緯創"), ("2382", "廣達"), ("2376", "技嘉"), ("2317", "鴻海")]

WHY = json.load(open(HERE / "ep4_why.json", encoding="utf-8"))
STAR = {"5274", "3443"}    # ★＝AI 伺服器／AI 晶片專用
WHY_TITLE = {"chip": "2025 AI 帶來什麼？　★＝AI 伺服器／晶片專用", "cool": "2025 年 AI 帶來什麼影響？",
             "link": "2025 年 AI 帶來什麼影響？", "sys": "2025 年 AI 帶來什麼影響？"}

E2.DATA = E3.load()
E2.Y1, E2.Y2 = Y1, Y2
E2.LATE = {}
E2.STAR = E3.STAR = STAR
E2.WHY = WHY
E2.WHY_TITLE = WHY_TITLE
E2.PICK = {"chip": [c for c, _ in CHIP], "cool": [c for c, _ in COOL], "link": [c for c, _ in LINK], "sys": [c for c, _ in SYS]}
SEG_TOTAL = {k: E3.seg_total(v) for k, v in E2.PICK.items()}
E2.SEG_SUB = {k: f"年薪中位數（萬元）｜{len(E2.PICK[k])} 家合計：平均年薪 {a * 100:+.0f}%、人數 {b * 100:+.0f}%"
              for k, (a, b) in SEG_TOTAL.items()}
# Andy 12-11「緯穎呢?」：緯穎放回伺服器頁（名稱標＊），但 2025 申報人數 4,210→1,296 範圍改變，不算進 4 家合計
SYS_PAGE = SYS + [("6669", "緯穎＊")]
E2.PICK["sys"] = E2.PICK["sys"] + ["6669"]
E2.SEG_SUB["sys"] = E2.SEG_SUB["sys"].replace("年薪中位數（萬元）｜4 家合計", "中位數（萬）｜4 家合計（不含＊）")
R = K.REPO
for c in ("3017", "3324", "6805", "2301", "2383", "2368", "6274", "3081", "4979", "6515", "3443", "2308"):
    E2.LOGO_SRC.setdefault(c, R / f"data/logos/{c}.png")

# ---------------------------------------------------------------- 第 2 頁：AI 開始做事 → 訂單怎麼來到台灣
E3.FLOW = [
    dict(icon="chat", title="AI 從聊天變成會做事", body="推理模型、AI Agent 一步步完成任務", logos=["OPENAI"]),
    dict(icon="gpu", title="邊想邊做，更吃算力", body="推理模型要跑更多運算", logos=["NVDA"]),
    dict(icon="server", title="輝達改賣整櫃 GB200", body="一櫃 72 顆 GPU，2025 起放量", logos=["NVDA"]),
    dict(icon="chip", title="整櫃要液冷、電源", body="散熱、電源、PCB、光通訊", logos=["3017", "2308", "2383", "3081"], tw=True),
    dict(icon="cloud", title="台廠組整櫃，出貨雲端", body="鴻海、廣達、緯創組裝整櫃", logos=["2317", "2382", "3231"], tw=True),
]


def draw_icon_any(pg, kind, x, y, sz, parent):
    if kind == "chip":
        return E2.draw_icon(pg, kind, x, y, sz, parent)
    return _draw_icon3(pg, kind, x, y, sz, parent)


_draw_icon3 = E3.draw_icon3
E3.draw_icon3 = draw_icon_any


def p2_why(pg):
    top = K.page_title(pg, "AI 開始做事，訂單怎麼來？", "一張圖看懂：AI Agent 怎麼讓台灣更忙")
    E3.flow_ai(pg, (K.X0, top, K.X1, K.BODY_END))
    K.conclusion_bar(pg, "AI 從晶片賣到整櫃，台灣接更多", "散熱、電源、板子、組裝都在台灣")


E3.NV = json.load(open(HERE / "ep4_nvidia.json", encoding="utf-8"))


def p3_map(pg):
    top = K.page_title(pg, "AI 訂單為何還在找台灣？", "美國雲端改買整櫃，2024～2025 再翻倍")
    E3.world_map_ai(pg, (K.X0, top, K.X1, top + 440))
    y0 = top + 468
    NV = E3.NV
    K.T(pg, (K.X0, y0 + 20), NV["title"], 30, 900, K.INK, "曲線標", "page", "lm", num=0)
    K.T(pg, (K.X1, y0 + 20), NV["note"], 30, 900, K.ORANGE_D, "曲線註", "page", "rm", num=0)
    E3.nv_line(pg, (K.X0, y0 + 56, K.X1, K.BODY_END))
    K.conclusion_bar(pg, NV["concl"], NV["concl_sub"])


E3.P4 = json.load(open(HERE / "ep4_p4.json", encoding="utf-8"))
E3.SEGS = [("晶片封測", CHIP), ("散熱電源", COOL), ("高速傳輸", LINK), ("伺服器", SYS)]


def p4_hiring(pg):
    P4 = E3.P4
    top = K.page_title(pg, P4["title"], P4["sub"])
    cb_top = top + 404
    E3.mini_cards(pg, (K.X0, top, K.X1, cb_top - 20), P4["cards"])
    E3.company_block(pg, (K.X0, cb_top, K.X1, K.BODY_END))
    K.conclusion_bar(pg, P4["concl"], P4["concl_sub"])


def p9_end(pg):
    """系列完結頁：前三篇打勾、EP4 卡橘框高亮（本篇＝最終篇）。"""
    K.next_page(pg, EP - 1, "四次轉折看完了，", "下一波你在哪一環？", "系列完結：2018～2025 台灣科技四次轉折",
                cta="收藏，分享給同業", hot="哪一環")


PAGES = [
    ("2_why_agent.jpg", p2_why, True),
    ("3_ai_rack.jpg", p3_map, True),
    ("4_hiring.jpg", p4_hiring, True),
    ("5_chip.jpg", E2.rank_page("晶片與封測：AI 受惠五家", CHIP, "chip", "晶片"), True),
    ("6_cooling_power.jpg", E2.rank_page("散熱與電源：整櫃受惠五家", COOL, "cool", "散熱"), True),
    ("7_pcb_optical.jpg", E2.rank_page("高速傳輸：板子與光通訊五家", LINK, "link", "傳輸"), True),
    ("8_system.jpg", E2.rank_page("AI 伺服器組裝：五家", SYS_PAGE, "sys", "系統"), True),
    ("9_bonus.jpg", BP.page, True),
    ("10_end.jpg", p9_end, False),
]


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    import cover_ep4_agent as CV
    CV.make(OUT / "1_cover.jpg")
    report = {"1_cover.jpg": "research/cover_ep4_agent.py（EP3 版型；鉤子 AI 開始做事了，誰在搶人？；19 家合計平均年薪 +16%）",
              "seg_total": {k: [round(a * 100, 1), round(b * 100, 1)] for k, (a, b) in SEG_TOTAL.items()}, "min_label_gap_rule_px": E2.MIN_GAP}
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
