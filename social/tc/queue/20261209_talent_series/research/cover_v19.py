"""封面 v19（Andy 12-09：第 1 篇期間改貿易戰期間 2019→2020）：只改 ep1 數字卡兩個數字，其餘沿用 v18。
  左「科學園區徵才」+10%：104 人力銀行 2021-01-11，三大科學園區及週邊工作機會 2020 下半年比 2019 同期 +10%
      （104 原文 WebFetch 核過；原 +44.4% 是 2021Q2，與期間不符；104 查無 2020 年「半導體業」年增百分比）。
  右「科技業薪資成長」：四環節 40 家（inner_v9_ep1 名單、2019 與 2020 兩年都有申報）非主管薪資中位數平均 2019→2020。
執行：python3 social/tc/queue/20261209_talent_series/research/cover_v19.py
以下為 v18 說明：
只改第 1 篇的數字卡，其餘（版型、EP 章右上、鉤子、軌道、第 2～4 篇）全部沿用 cover_v16／v17。
Andy 12-09（看 ep1_v5 封面）：「上方是數字，除了需求，還需要薪資成長幅度；下方紅色框內容拿掉。」
數字卡改成兩個並排大數字（卡高、位置與 v16 相同，所以整頁垂直分配不變）：
  左「半導體人才需求」+44.4%：104 人力銀行，半導體業平均每月工作數 2021 第二季比 2020 第二季（同 v17）。
  右「IC 設計薪資成長」+71%：IC 設計前五名（2019 營收前五、當年已上市櫃：聯發科、聯詠、瑞昱、群聯、矽創）
      非主管薪資中位數的平均，2019 年 202.3 萬 → 2021 年 346.8 萬（公開資訊觀測站 t100sb15）。
  拿掉數字下方的「年度・來源」說明列；出處改放 post.md 首則留言（建議文字見 research/ep1_v5_data.md 第一節）。
函式：build_cover(n) -> Page（n=1 用新數字卡，其他直接呼叫 v16）；audit18(pg, n) -> 問題清單。
audit18＝cover_v16.audit16 原檢查（只把已不存在的單一置中元素「數字上註／英雄數字／數字說明」移出置中清單）
       ＋ 兩欄對稱檢查（左右欄中心對 x=540 鏡射、分隔線在 540、數字與小標各自在欄中置中、字級 ≥30）。
執行：python3 social/tc/queue/20261209_talent_series/research/cover_v18.py
輸出：research/cover_v18/ep1_cover.jpg、blur/ep1_blur300.jpg
"""
from __future__ import annotations

import csv
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(HERE.parents[2]))

import cover_v10 as v10
import cover_v12 as v12
import cover_v13 as v13
import cover_v16 as v16
from carousel_kit import BLUE, F, LINE, SUB, WHITE, _ensure_fonts

OUT = HERE / "cover_v19"
CSV = HERE.parents[4] / "docs" / "marketing" / "channels" / "tc" / "data" / "nonmgr_salary_tech_2019_2025.csv"
IC_TOP5 = ["2454", "3034", "2379", "8299", "8016"]      # 聯發科、聯詠、瑞昱、群聯、矽創（同 inner_v5_ep1.CHAINS["IC"]）
CX = v13.CX
COL_L, COL_R = 290, 790          # 兩欄中心（卡 40～1040 的左右半中心）
CAP_SIZE, NUM_SIZE = 34, 112     # 小標 34/700、大數字 112/900（兩欄並排，每欄半寬 500，數字限 440 內）


def ic_salary_growth():
    """IC 設計前五名非主管薪資中位數（仟元）2019、2021 各取五家平均，回傳 (2019 平均萬元, 2021 平均萬元, 成長%)。"""
    med = {}
    with open(CSV, encoding="utf-8") as f:
        for r in csv.DictReader(f):
            if r["code"] in IC_TOP5 and r["year"] in ("2019", "2021"):
                med[(r["code"], r["year"])] = float(r["med"])
    a = sum(med[(c, "2019")] for c in IC_TOP5) / 5 / 10
    b = sum(med[(c, "2021")] for c in IC_TOP5) / 5 / 10
    return a, b, (b / a - 1) * 100


A19, A21, GROWTH = ic_salary_growth()
# Andy 12-09：「不能只有 IC，是整體」→ 改為四環節（IC 設計、晶圓代工、台廠設備、系統廠）各前十名、
# 2019 與 2021 兩年都有申報者共 39 家，非主管薪資中位數平均 116.5→153.9 萬，+32%（inner_v7_ep1 名單）。
def overall_growth():
    import importlib.util
    spec = importlib.util.spec_from_file_location("v7", str(Path(__file__).resolve().parent / "inner_v9_ep1.py"))
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    cs = [c for L in (m.IC10, m.FD10, m.EQ10, m.SYS10) for c, _ in L if 2019 in m.DATA.get(c, {}) and 2020 in m.DATA.get(c, {})]
    a = sum(m.DATA[c][2019][1] for c in cs) / len(cs)
    b = sum(m.DATA[c][2020][1] for c in cs) / len(cs)
    return len(cs), a, b, (b / a - 1) * 100


N_ALL, ALL19, ALL21, ALL_G = overall_growth()
HEROES = [("科學園區徵才", "+10%"), ("科技業薪資成長", f"+{ALL_G:.0f}%")]


def card2(pg, top, _hero):
    """兩欄數字卡：白卡（40～1040、高 v13.CARD_H）＋中間淡分隔線；每欄＝小標（上）＋大數字（墨跡置中於小標底～卡底）。"""
    d = pg.d
    box = (40, top, 1040, top + v13.CARD_H)
    d.rounded_rectangle(box, 28, fill=WHITE, outline=LINE, width=3)
    pg.reg("數字卡", "page", box)
    cap_top = top + 30
    for k, (cx, (cap, big)) in enumerate(zip((COL_L, COL_R), HEROES)):
        cb = d.textbbox((0, 0), cap, font=F(CAP_SIZE, 700), anchor="ls")
        dy = cap_top - cb[1]
        d.text((cx - (cb[0] + cb[2]) / 2, dy), cap, font=F(CAP_SIZE, 700), fill=SUB, anchor="ls")
        cbox = (cx - (cb[2] - cb[0]) / 2, cap_top, cx + (cb[2] - cb[0]) / 2, cap_top + cb[3] - cb[1])
        pg.reg(f"數字上註{k}", "數字卡", cbox)
        nb = d.textbbox((0, 0), big, font=F(NUM_SIZE, 900), anchor="ls")
        mid = (cbox[3] + box[3] - 10) / 2
        nx = cx - (nb[0] + nb[2]) / 2
        ny = mid - (nb[3] - nb[1]) / 2 - nb[1]
        d.text((nx, ny), big, font=F(NUM_SIZE, 900), fill=BLUE, anchor="ls")
        pg.reg(f"英雄數字{k}", "數字卡", (nx + nb[0], ny + nb[1], nx + nb[2], ny + nb[3]))
    sep = (CX - 1.5, top + 40, CX + 1.5, top + v13.CARD_H - 40)
    d.rectangle(sep, fill=LINE)
    pg.reg("分隔線", "數字卡", sep)


def build_cover(n):
    if n != 1:
        return v16.build_cover(n)
    orig = v13.card
    v13.card = card2
    try:
        return v16.build_cover(1)
    finally:
        v13.card = orig


def audit18(pg, n):
    orig = list(v16.CENTERED)
    v16.CENTERED[:] = [x for x in orig if x not in ("數字上註", "英雄數字", "數字說明")]
    try:
        issues = v16.audit16(pg, n)
    finally:
        v16.CENTERED[:] = orig
    bx = {nm: b for nm, _p, b in pg.boxes}
    for k, cx in enumerate((COL_L, COL_R)):
        for nm in (f"數字上註{k}", f"英雄數字{k}"):
            e = (bx[nm][0] + bx[nm][2]) / 2 - cx
            if abs(e) > 2:
                issues.append(f"{nm} 欄內置中誤差 {e:+.1f}px")
        if bx[f"英雄數字{k}"][2] - bx[f"英雄數字{k}"][0] > 440:
            issues.append(f"英雄數字{k} 太寬，超出半欄")
    if COL_L + COL_R != 2 * CX:
        issues.append("左右欄不對稱")
    s = bx["分隔線"]
    if abs((s[0] + s[2]) / 2 - CX) > 2:
        issues.append("分隔線不在中線")
    for k in (0, 1):
        g = bx[f"英雄數字{k}"][1] - bx[f"數字上註{k}"][3]
        if g < 16:
            issues.append(f"欄{k} 小標與數字間距 {g} < 16")
        g2 = bx["數字卡"][3] - bx[f"英雄數字{k}"][3]
        if g2 < 24:
            issues.append(f"欄{k} 數字離卡底 {g2} < 24")
    return issues


def main():
    _ensure_fonts()
    (OUT / "blur").mkdir(parents=True, exist_ok=True)
    pg = build_cover(1)
    issues = audit18(pg, 1)
    p = OUT / "ep1_cover.jpg"
    pg.save(p)
    v13.blur_test(p, OUT / "blur" / "ep1_blur300.jpg")
    print(f"IC 設計前五名非主管薪資中位數平均：2019 {A19:.1f} 萬 → 2021 {A21:.1f} 萬，{GROWTH:+.1f}%")
    print(f"四環節 {N_ALL} 家 2019 {ALL19:.1f} 萬 → 2020 {ALL21:.1f} 萬，{ALL_G:+.2f}%")
    print(p.name, "檢查：", "通過" if not issues else issues)
    if issues:
        raise SystemExit(1)


if __name__ == "__main__":
    _ = v10, v12
    main()
