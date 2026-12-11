"""EP2 封面：沿用 EP1 定案（cover_v19 兩欄數字卡＝cover_v20 B 版型），只換 EP2 鉤子與兩個數字。
左：台灣出口年增 +29.4%（2021 全年 4,464.5 億美元，財政部；technews 2022-01-07 開頁）
右：科技業薪資成長＝四環節各前十名、2020 與 2021 都有申報者，非主管薪資中位數平均 2020→2021。
"""
from __future__ import annotations

import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import cover_v19 as v19
import cover_v10 as v10
import inner_v11_ep1 as m


def growth_2020_2021():
    cs = [c for L in (m.IC10, m.FD10, m.EQ10, m.SYS10) for c, _ in L
          if 2020 in m.DATA.get(c, {}) and 2021 in m.DATA.get(c, {})]
    a = sum(m.DATA[c][2020][1] for c in cs) / len(cs)
    b = sum(m.DATA[c][2021][1] for c in cs) / len(cs)
    return len(cs), a, b, (b / a - 1) * 100


N, A, B, G = growth_2020_2021()


def make(out: Path):
    """Andy 12-11：封面用原 EP2 單一大數字「台灣外銷訂單全年（2021，史上最高）6,741 億美元」（cover_v10.EPS 第 2 篇設定）。"""
    v19._ensure_fonts()
    pg = v19.v16.build_cover(2)
    issues = v19.v16.audit16(pg, 2)
    pg.save(out)
    print("封面：單一大數字 6,741 億美元；檢查：", "通過" if not issues else issues)
    if issues:
        raise SystemExit(1)
