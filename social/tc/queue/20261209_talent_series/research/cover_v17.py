"""封面 v17：只改第 1 篇的數字卡，其餘（版型、EP 章右上、第 2～4 篇）全部沿用 cover_v16。
Andy 12-09：「封面可以改成：台灣科技業人才需求上升比例。」
數字：104 人力銀行「半導體業平均每月人才缺口（工作數）」2021 第二季 27,701 人，年增 44.4%
（https://blog.104.com.tw/104data-semiconductor-recruit-engineer/ ，2021-08-04，WebFetch 原文核過）。
口徑與挑選理由見 research/ep1_v5_data.md。
函式：build_cover(n) -> Page（n=1 用新數字卡，其他直接呼叫 v16）；audit 沿用 cover_v16.audit16。
執行：python3 social/tc/queue/20261209_talent_series/research/cover_v17.py
輸出：research/cover_v17/ep1_cover.jpg、blur/ep1_blur300.jpg
"""
from __future__ import annotations

import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(HERE.parents[2]))

import cover_v10 as v10
import cover_v13 as v13
import cover_v16 as v16
from carousel_kit import _ensure_fonts

OUT = HERE / "cover_v17"
# (上註＝指標名稱, 大數字, 字級（v13 未用）, 說明列＝年度與來源簡稱)
HERO_EP1 = ("台灣半導體業人才需求", "+44.4%", 150, "2021 第二季比前一年・104 人力銀行")


def build_cover(n):
    if n != 1:
        return v16.build_cover(n)
    orig = list(v10.EPS)
    e = list(orig[0])
    e[4] = HERO_EP1
    v10.EPS[0] = tuple(e)
    try:
        return v16.build_cover(1)
    finally:
        v10.EPS[:] = orig


def main():
    _ensure_fonts()
    (OUT / "blur").mkdir(parents=True, exist_ok=True)
    pg = build_cover(1)
    issues = v16.audit16(pg, 1)
    p = OUT / "ep1_cover.jpg"
    pg.save(p)
    v13.blur_test(p, OUT / "blur" / "ep1_blur300.jpg")
    print(p.name, "檢查：", "通過" if not issues else issues)
    if issues:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
