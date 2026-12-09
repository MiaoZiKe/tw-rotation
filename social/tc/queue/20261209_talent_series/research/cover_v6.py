"""封面 v6 四張（1080×1350）：沿用 cover_v5 的版型、藍階色系、EP 章、階段軌道、右下右滑卡、OpenAI／Dot 原圖，
只換「鉤子標題」「大數字」與 2018／2020 階段圖示（Andy 追加，黑白版）。另輸出 titles_compare.jpg（v5 標題對 v6 標題對照表）。
執行：python3 social/tc/queue/20261209_talent_series/research/cover_v6.py
輸出：research/cover_v6/ep1_cover.jpg～ep4_cover.jpg、titles_compare.jpg
標題依 Andy 2026-12-09 四個方向優化；數字出處見各篇底稿（ep1_tradewar.md、ep2_covid.md、ep3_ep4_ai.md）。
"""
from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw

import cover_v5 as v5  # 同資料夾；會一併把 carousel_kit 加進 sys.path
from carousel_kit import BLUE, F, INK, LINE, ORANGE, ORANGE_D, SUB, WHITE, _ensure_fonts, check  # noqa: E402

HERE = Path(__file__).resolve().parent
OUT = HERE / "cover_v6"
TITLE_SIZE = 64
MAX_LINE_CHARS = 16  # lessons：每行 ≤16 字

# (篇, 鉤子第 1 行, 鉤子第 2 行分段[(字, 是否橘色)], 階段, (數字上註, 大數字, 字級, 數字說明))
EPS = [
    (1, "貿易戰開打，", [("工廠為何", False), ("搬回台灣？", True)], "貿易戰 2018～2021",
     ("台商回台投資預估創造本國就業", "53,146 個", 150, "投資台灣事務所，2019-10-03 累計核定")),
    (2, "全球停擺時，", [("訂單為何", False), ("湧向台灣？", True)], "疫情 2020～2022",
     ("台灣外銷訂單全年（2021，史上最高）", "6,741 億美元", 132, "經濟部統計處；2020、2021 連兩年創新高")),
    (3, "GPT 問世後，", [("為何是", False), ("晶片業搶人？", True)], "GPT 問世 2022-11 起",
     ("半導體業每月徵才（萬人）", "2.7 → 4.1", 150, "2024 下半年 → 2026，104 人才報告書")),
    (4, "AI 開始做事了，", [("科技業為何", False), ("還缺人？", True)], "AI Agent 2024 起",
     ("科技業每月人才缺口（2026）", "19.3 萬", 150, "104 人才報告書 2026 年版，指供需落差")),
]

# Andy 12-09 追加：2018、2020 階段圖示改用他提供的圖，轉純黑白（logo_user/*_bw.png，由 scratchpad 轉檔腳本產生），
# 規格同 OpenAI／Dot：白色圓角底、當篇放大、非當篇淡化。
STAGE_BW = {0: "tradewar_bw.png", 1: "covid19_bw.png"}
SRC_COLOR = {0: "tradewar_stage_andy.png", 1: "covid19_stage_andy.png"}


def stage_icon(pg, kind, cx, cy, k, col, bg, parent, name):
    if kind in STAGE_BW:
        if k >= 1:  # 當篇：與 GPT／Dot 同位置與尺寸（y0+128、112）
            v5.tile(pg, STAGE_BW[kind], cx, cy + 4, 112, parent, name)
        else:  # 非當篇：y0+108、76、淡化
            v5.tile(pg, STAGE_BW[kind], cx, cy, 76, parent, name, dim=True)
    else:
        v5_icon_orig(pg, kind, cx, cy, k, col, bg, parent, name)


v5_icon_orig = v5.icon

V5_TITLES = [
    ("美中開打，", "台灣接單，要多少人？"),
    ("全球缺晶片，", "產線滿載，誰在扛？"),
    ("GPT 問世後，", "半導體誰最缺人？"),
    ("AI 會做事，", "半導體缺的人變了？"),
]


def nchar(s: str) -> int:
    """估字數：全形字算 1，半形英數兩個算 1（空白不算）。"""
    full = sum(1 for c in s if ord(c) > 0x2E80)
    half = sum(1 for c in s if ord(c) <= 0x2E80 and not c.isspace())
    return full + (half + 1) // 2


def build(n, h1, h2, era, hero):
    v5.icon = stage_icon  # 只換 2018、2020 圖示，其餘照 v5
    pg = v5.build(n, h1, h2, era, hero)
    # 額外檢查：標題兩行都在 40～1040 內、每行 ≤16 字；大數字在數字卡內
    issues = []
    line2 = "".join(s for s, _ in h2)
    for nm, s in (("鉤子1", h1), ("鉤子2", line2)):
        if nchar(s) > MAX_LINE_CHARS:
            issues.append(f"{nm} 超過 {MAX_LINE_CHARS} 字：{s}")
    for nm, _p, b in pg.boxes:
        if nm in ("鉤子1", "鉤子2") and b[2] > 1040:
            issues.append(f"{nm} 超出右邊界：{b}")
        if nm == "英雄數字" and (b[0] < 70 or b[2] > 1010):
            issues.append(f"大數字太寬：{b}")
    return pg, issues


def compare_sheet():
    W, H = 1600, 1260
    im = Image.new("RGB", (W, H), WHITE)
    d = ImageDraw.Draw(im)
    d.text((60, 50), "封面標題對照：v5 → v6", font=F(60, 900), fill=INK)
    d.text((60, 130), "篇序維持時間序；橘字＝v6 懸念重點", font=F(34, 700), fill=SUB)
    x0, xa, xb, x1 = 60, 260, 900, 1540
    y = 200
    d.rounded_rectangle((x0, y, x1, y + 70), 14, fill=BLUE)
    d.text((x0 + 30, y + 35), "篇", font=F(36, 900), fill=WHITE, anchor="lm")
    d.text((xa + 20, y + 35), "v5 原標題", font=F(36, 900), fill=WHITE, anchor="lm")
    d.text((xb + 20, y + 35), "v6 新標題", font=F(36, 900), fill=WHITE, anchor="lm")
    y += 90
    names = ["EP1 中美貿易", "EP2 疫情", "EP3 GPT 問世", "EP4 AI Agent"]
    rh = 210
    for i, (n, h1, h2, _e, _h) in enumerate(EPS):
        d.rounded_rectangle((x0, y, x1, y + rh - 14), 18, fill=(244, 247, 252), outline=LINE, width=3)
        ep, lab = names[i].split(" ", 1)
        d.text((x0 + 30, y + 60), ep, font=F(48, 900), fill=ORANGE, anchor="lm")
        d.text((x0 + 30, y + 130), lab, font=F(30, 700), fill=SUB, anchor="lm")
        o1, o2 = V5_TITLES[i]
        d.text((xa + 20, y + 55), o1, font=F(40, 700), fill=SUB, anchor="lm")
        d.text((xa + 20, y + 125), o2, font=F(40, 700), fill=SUB, anchor="lm")
        d.text((xb - 40, y + 90), "→", font=F(56, 900), fill=BLUE, anchor="mm")
        d.text((xb + 20, y + 55), h1, font=F(46, 900), fill=INK, anchor="lm")
        x = xb + 20
        for s, hot in h2:
            f = F(46, 900)
            d.text((x, y + 125), s, font=f, fill=ORANGE_D if hot else INK, anchor="lm")
            x += d.textlength(s, font=f)
        assert x <= x1 - 10, f"對照表第 {n} 列超寬"
        y += rh
    d.text((60, y + 20), "大數字：EP1 53,146 個（沿用）／EP2 6,741 億美元（新）／EP3 2.7→4.1 萬（沿用）／EP4 19.3 萬（新）",
           font=F(32, 700), fill=INK)
    im.save(OUT / "titles_compare.jpg", quality=92, optimize=True)


def icons_compare():
    W, H = 1400, 1080
    im = Image.new("RGB", (W, H), WHITE)
    d = ImageDraw.Draw(im)
    d.text((60, 40), "階段圖示：Andy 原圖（左）→ 黑白版（右）", font=F(52, 900), fill=INK)
    y = 140
    for kind in (0, 1):
        src = Image.open(v5.LOGO / SRC_COLOR[kind]).convert("RGB")
        src.thumbnail((420, 420), Image.LANCZOS)
        bw = Image.open(v5.LOGO / STAGE_BW[kind]).convert("RGB").resize((420, 420), Image.LANCZOS)
        im.paste(src, (160 + (420 - src.width) // 2, y + (420 - src.height) // 2))
        d.rectangle((160, y, 580, y + 420), outline=LINE, width=3)
        d.text((700, y + 210), "→", font=F(80, 900), fill=BLUE, anchor="mm")
        im.paste(bw, (820, y))
        d.rectangle((820, y, 1240, y + 420), outline=LINE, width=3)
        d.text((60, y + 210), "2018" if kind == 0 else "2020", font=F(40, 900), fill=ORANGE, anchor="lm")
        y += 460
    im.save(OUT / "icons_bw_compare.jpg", quality=92, optimize=True)


def main():
    _ensure_fonts()
    OUT.mkdir(parents=True, exist_ok=True)
    for n, h1, h2, era, hero in EPS:
        pg, extra = build(n, h1, h2, era, hero)
        issues = check(pg) + extra
        pg.save(OUT / f"ep{n}_cover.jpg")
        print(f"ep{n}", "重疊與邊界檢查：", "通過" if not issues else issues)
    compare_sheet()
    icons_compare()
    print("對照表：", OUT / "titles_compare.jpg")


if __name__ == "__main__":
    main()
