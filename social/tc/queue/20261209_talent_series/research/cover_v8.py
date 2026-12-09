"""封面 v8 四張：以 v7 為基礎，只把系列名換成「近年台灣科技發展」（Andy 12-09）。其餘（圖示尺寸、標題、大數字、版型）不動。
執行：python3 social/tc/queue/20261209_talent_series/research/cover_v8.py  輸出：research/cover_v8/ep1～ep4_cover.jpg
"""
from __future__ import annotations

import inspect
from pathlib import Path

import cover_v7 as v7
from carousel_kit import _ensure_fonts, check

OUT = Path(__file__).resolve().parent / "cover_v8"
SERIES = "近年台灣科技發展"

# 不改 v7 檔：取 v7.build 原始碼換掉系列名後，在 v7 命名空間內重新定義
_src = inspect.getsource(v7.build).replace("台灣科技人才變化", SERIES)
assert SERIES in _src
exec(_src, v7.__dict__)


def main():
    _ensure_fonts()
    OUT.mkdir(parents=True, exist_ok=True)
    for n, h1, h2, era, hero in v7.EPS:
        pg, extra = v7.build(n, h1, h2, era, hero)
        issues = check(pg) + extra
        pg.save(OUT / f"ep{n}_cover.jpg")
        print(f"ep{n}", "重疊與邊界檢查：", "通過" if not issues else issues)


if __name__ == "__main__":
    main()
