"""封面 v10：以 v9 為基礎，只改第 1 篇（Andy：轉單／China+1 角度，不用回台投資）。第 2～4 篇與 v9 相同。
第 1 篇標題：「中美貿易戰開打，／客戶為何轉單台灣？」；大數字：+90.1%
（2019 上半年電腦電子及光學業〔301 加稅清單產品〕對美出口年增；經濟部統計處，中央社 2019-07-29，
科技新報 https://finance.technews.tw/2019/07/29/trade-war-taiwan-export-usa/ ；ep1_tradewar.md 第 2 點，信心高）。
執行：python3 social/tc/queue/20261209_talent_series/research/cover_v10.py  輸出：research/cover_v10/ep1～ep4_cover.jpg
"""
from __future__ import annotations

from pathlib import Path

import cover_v7 as v7
import cover_v9 as v9
from carousel_kit import _ensure_fonts, check

OUT = Path(__file__).resolve().parent / "cover_v10"

EPS = list(v7.EPS)
EPS[0] = (1, "中美貿易戰開打，", [("客戶為何", False), ("轉單台灣？", True)], "貿易戰 2018～2021",
          ("301 加稅清單產品對美出口", "+90.1%", 150, "2019 上半年・經濟部統計處"))


def main():
    _ensure_fonts()
    OUT.mkdir(parents=True, exist_ok=True)
    for n, h1, h2, era, hero in EPS:
        pg, extra = v9.build(n, h1, h2, era, hero)
        issues = check(pg) + extra
        pg.save(OUT / f"ep{n}_cover.jpg")
        print(f"ep{n}", "重疊與邊界檢查：", "通過" if not issues else issues)


if __name__ == "__main__":
    main()
