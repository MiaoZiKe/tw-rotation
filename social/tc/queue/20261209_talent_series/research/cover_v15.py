"""封面 v15：Andy 12-09 選定階段圖塊「方案 A」（當篇白底黑色原圖橘邊，非當篇淺灰），套用四篇。"""
from __future__ import annotations
import sys
from pathlib import Path
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import cover_v14_stage as st
import cover_v10 as v10
import cover_v13 as v13
from carousel_kit import _ensure_fonts

OUT = HERE / "cover_v15"

if __name__ == "__main__":
    _ensure_fonts()
    OUT.mkdir(exist_ok=True)
    (OUT / "blur").mkdir(exist_ok=True)
    s = st.SCHEMES["A"]
    for e in v10.EPS:
        n = e[0]
        pg, _span = st.build(*e, s)
        issues, _c = v13.audit(pg, n - 1)
        p = OUT / f"ep{n}_cover.jpg"
        pg.save(p)
        v13.blur_test(p, OUT / "blur" / f"ep{n}_blur300.jpg")
        print(p.name, "重疊檢查：", "通過" if not issues else issues)
