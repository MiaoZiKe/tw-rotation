"""EP3 封面：沿用 EP2 定案版型（cover_v16.build_cover，單一大數字卡），只換 EP3 鉤子與數字。
Andy 12-11 退件：鉤子改「AI 新世代，誰在搶人？」；數字改 2023→2024。
數字（Andy 12-11 二次退件「不該只有單間公司要整體」）：本篇收錄 AI 供應鏈 19 家合計非主管全時員工平均年薪
193.2 → 225.2 萬元（2023 → 2024，+16.6%；12-11 再拿掉創意、智原、M31、聯電（只留 AI 受惠）；＝Σ人數×平均薪資÷Σ人數，同 19 家兩年都有申報）；科技業 819 家同口徑 +10.6%。
來源 docs/marketing/channels/tc/data/nonmgr_salary_tech_2019_2025.csv（證交所／櫃買非主管薪資公開資料）。
"""
from __future__ import annotations

import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import cover_v19 as v19
import cover_v10 as v10

EP3 = (3, "AI 新世代，", [("誰在", False), ("搶人？", True)], "AI 爆發 2023→2024",
       ("AI 供應鏈 19 家合計・非主管平均年薪", "+17%", 150, "193 → 225 萬元（2023 → 2024）・科技業整體 +11%"))


def make(out: Path):
    v19._ensure_fonts()
    v10.EPS[:] = [EP3 if e[0] == 3 else e for e in v10.EPS]
    pg = v19.v16.build_cover(3)
    issues = v19.v16.audit16(pg, 3)
    pg.save(out)
    print("封面：AI 供應鏈 19 家合計平均年薪 +17%；檢查：", "通過" if not issues else issues)
    if issues:
        raise SystemExit(1)


if __name__ == "__main__":
    make(Path(sys.argv[1]) if len(sys.argv) > 1 else HERE / "_ep3_cover_test.jpg")
