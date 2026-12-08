"""科技透明圈「科技人才變化-1」封面（1080×1350）：照 20261115_salaryrank 封面版型，
上方大圖改為程式繪製的示意圖（三個時期的人形由少到多，非實際人數），下方圓環＋透明說＋大字＋三顆時期標籤＋右滑鈕。
執行：python3 social/tc/queue/20261208_talent1/render.py → 同資料夾 1_cover.jpg
"""
from __future__ import annotations
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1]))
from carousel_kit import (BLUE, BLUE_L, F, INK, LINE, MUTE, ORANGE, ORANGE_D, WHITE, Page,  # noqa: E402
                          _ensure_fonts, check, wrap_check)

SKY = (214, 230, 250)
GREY = (176, 190, 210)
BLUE_D = (29, 78, 160)


def person(pg, cx, base, s, col, name):
    """人形：頭（圓）＋身（圓角矩形）。s＝身高像素。"""
    bw = min(int(s * 0.46), 66)
    hr = int(bw * 0.38)
    bh = s - 2 * hr - 6
    pg.d.ellipse((cx - hr, base - s, cx + hr, base - s + 2 * hr), fill=col)
    pg.d.rounded_rectangle((cx - bw // 2, base - bh, cx + bw // 2, base), int(bw * 0.4), fill=col)
    pg.reg(name, "圖卡", (cx - bw // 2, base - s, cx + bw // 2, base))


def build():
    pg = Page(1, 1)
    # 頂列只留「科技透明圈」，拿掉欄名（照現有封面）
    pg.boxes = [b for b in pg.boxes if b[0] != "欄名"]
    pg.d.rectangle((250, 50, 470, 100), fill=WHITE)
    # ---- 上方示意圖 ----
    card = (24, 140, 1056, 792)
    pg.d.rounded_rectangle(card, 28, fill=SKY)
    pg.reg("圖卡", "page", card)
    # 三個時期底色帶
    zones = [(24, 366, "中美貿易戰", "2018～2019", 2, GREY),
             (366, 710, "疫情", "2020～2022", 3, GREY),
             (710, 1056, "AI 爆發", "2023 起", 4, BLUE)]
    base = 640
    for i, (x0, x1, nm, yr, n, col) in enumerate(zones):
        if i == 1:
            pg.d.rectangle((x0, 140, x1, 700), fill=(204, 223, 247))
        # 人形：數量由少到多、略依序變高（示意）
        gap = (x1 - x0 - 40) / max(n, 1)
        for k in range(n):
            cx = int(x0 + 20 + gap * (k + 0.5))
            person(pg, cx, base, 210 + i * 70, col if i < 2 else BLUE, f"人{i}{k}")
        pg.runs(((x0 + x1) // 2, 700 + 40), [(nm, F(40, 900), INK)], f"期名{i}", "圖卡", right=False) if False else None
        tw = pg.d.textlength(nm, font=F(40, 900))
        pg.text(((x0 + x1) / 2, 744), nm, F(40, 900), BLUE_D if i == 2 else INK, f"期名{i}", "圖卡", anchor="mm")
        pg.text(((x0 + x1) / 2, 780 - 4), yr, F(24, 500), MUTE, f"年份{i}", "圖卡", anchor="mm") if False else None
    pg.d.line((60, base + 8, 1020, base + 8), fill=BLUE_D, width=4)
    pg.reg("基準線", "圖卡", (60, base + 6, 1020, base + 10))
    pg.text((540, 180), "示意圖，非實際人數", F(26, 500), MUTE, "示意註", "圖卡", anchor="mm")
    # ---- 下方 ----
    cx, cy, r = 250, 1050, 168
    pg.d.arc((cx - r, cy - r, cx + r, cy + r), start=-80, end=250, fill=BLUE, width=34)
    pg.d.rounded_rectangle((283, 900, 455, 964), 32, fill=ORANGE)
    pg.reg("透明說鈕", "page", (283, 900, 455, 964))
    pg.text((369, 932), "透明說", F(44, 900), INK, "透明說字", "透明說鈕", anchor="mm")
    pg.text((cx, cy + 20), "科技人才", F(56, 900), INK, "環心字", "page", anchor="mm")
    pg.d.rectangle((476, 930, 480, 1060), fill=BLUE)
    pg.reg("藍線", "page", (476, 930, 480, 1060))
    wrap_check(pg, "科技人才變化-1", F(58, 900), 540)
    pg.runs((498, 990), [("科技人才變化-1", F(58, 900), INK)], "大字1", "page")
    pg.runs((498, 1062), [("貿易戰到", F(58, 900), INK), ("疫情前", F(58, 900), BLUE)], "大字2", "page")
    chips = [("1", "貿易戰", "2018"), ("2", "疫情", "2020"), ("3", "AI", "2023")]
    x = 498
    for i, (no, nm, yr) in enumerate(chips):
        w = 150
        box = (x, 1104, x + w, 1174)
        pg.d.rounded_rectangle(box, 26, fill=WHITE, outline=BLUE if i == 0 else LINE, width=3)
        pg.reg(f"標籤{i}", "page", box)
        pg.d.ellipse((x + 10, 1124, x + 44, 1158), fill=BLUE if i == 0 else (160, 190, 235))
        pg.text((x + 27, 1141), no, F(22, 900), WHITE, f"標籤號{i}", f"標籤{i}", anchor="mm")
        pg.text((x + 56, 1127), nm, F(24, 700), INK, f"標籤名{i}", f"標籤{i}", anchor="lm")
        pg.text((x + 56, 1155), yr, F(22, 700), (59, 70, 90), f"標籤年{i}", f"標籤{i}", anchor="lm")
        x += w + 16
    btn = (498, 1210, 982, 1282)
    pg.d.rounded_rectangle(btn, 36, fill=WHITE, outline=BLUE, width=4)
    pg.reg("右滑鈕", "page", btn)
    pg.text((690, 1246), "右滑看透明圈", F(34, 700), BLUE, "右滑字", "右滑鈕", anchor="mm")
    pg.text((860, 1246), ">>>", F(38, 900), BLUE, "右滑箭頭", "右滑鈕", anchor="mm")
    return pg


if __name__ == "__main__":
    _ensure_fonts()
    pg = build()
    pg.save(HERE / "1_cover.jpg")
    print("重疊檢查：", check(pg) or "無")
