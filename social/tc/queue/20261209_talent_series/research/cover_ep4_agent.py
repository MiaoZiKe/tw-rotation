"""EP4（系列最終篇）封面：沿用 EP3 版型（cover_v16.build_cover，單一大數字卡），只換 EP4 鉤子與數字。
數字（EP3 確立：主數字一律產業整體口徑）：本篇收錄 AI 機櫃供應鏈 19 家合計非主管全時員工平均年薪
255.4 → 296.0 萬元（2024 → 2025，+15.9%；＝Σ人數×平均薪資÷Σ人數，同 19 家兩年都有申報）；科技業 836 家同口徑 +9.8%。
來源 docs/marketing/channels/tc/data/nonmgr_salary_tech_2019_2025.csv（證交所／櫃買非主管薪資公開資料）。
"""
from __future__ import annotations

import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import cover_v19 as v19
import cover_v10 as v10

EP4 = (4, "AI 開始做事了，", [("誰在", False), ("搶人？", True)], "AI Agent 2024→2025",
       ("AI 機櫃鏈 19 家合計・非主管平均年薪", "+16%", 150, "255 → 296 萬元（2024 → 2025）・科技業整體 +10%"))


def make(out: Path):
    v19._ensure_fonts()
    v10.EPS[:] = [EP4 if e[0] == 4 else e for e in v10.EPS]
    pg = v19.v16.build_cover(4)
    issues = v19.v16.audit16(pg, 4)
    pg.save(out)
    print("封面：AI 機櫃鏈 19 家合計平均年薪 +16%；檢查：", "通過" if not issues else issues)
    if issues:
        raise SystemExit(1)


if __name__ == "__main__":
    make(Path(sys.argv[1]) if len(sys.argv) > 1 else HERE / "_ep4_cover_test.jpg")
