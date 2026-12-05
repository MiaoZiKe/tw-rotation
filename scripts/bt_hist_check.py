"""回測歷史面板（F 批）真實資料驗收（Actions 用，backtest_build.yml 在產完分片後呼叫）。

做三件事，結果同時印到 log、寫進 job summary、並用 ::notice:: 留下 annotation（容器抓不到 artifact，靠這兩處讀結論）：
  1. 分片大小表：每片原始／壓縮後 KB；任何一片壓縮後超過 2MB 就失敗（每日型應已自動切半年）。
  2. 覆蓋率：法人／融資券／營收／財報各有多少檔、資料起點，與價量面板宇宙的交集比例。
  3. 真實資料 Python ↔ node 對帳：挑幾檔大型股、每個欄位，Python（Hist.f_values）輸出逐日值到 expect.json，
     由 tests/fixtures/bt_parity/run_real.js 讀同一批分片用 JS 算並逐格比；不同就非 0 結束。
用法：python scripts/bt_hist_check.py site/data/bt expect.json
"""
from __future__ import annotations

import json
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from pipeline.compute import bt_hist as H  # noqa: E402

CODES = ["2330", "2317", "2454", "2882", "1301", "2603", "3008", "6505"]
FIELDS = ["bd", "td", "fd", "ftd", "mg5", "ssr", "sbal", "ry", "rs", "rec", "rm", "gm", "eps_pos", "debt", "roe", "pe", "pb", "dy", "dv", "exd"]


def note(msg: str) -> None:
    print(msg)
    print(f"::notice title=bt-hist::{msg}")
    sm = os.environ.get("GITHUB_STEP_SUMMARY")
    if sm:
        with open(sm, "a", encoding="utf-8") as f:
            f.write(msg + "\n\n")


def main() -> int:
    d = Path(sys.argv[1] if len(sys.argv) > 1 else ROOT / "site" / "data" / "bt")
    out = Path(sys.argv[2] if len(sys.argv) > 2 else "expect.json")
    man = json.loads((d / "bt_manifest.json").read_text(encoding="utf-8"))
    hist = man.get("hist") or {}
    bad = 0
    if set(hist) != {"inst", "margin", "rev", "fin", "val"}:
        note(f"× 歷史面板資料集不齊：{sorted(hist)}")
        return 1
    rows = []
    for ds, v in hist.items():
        tot_raw = sum(s["raw_kb"] for s in v["shards"])
        tot_gz = sum(s["gz_kb"] for s in v["shards"])
        mx = max(s["gz_kb"] for s in v["shards"])
        rows.append(f"{ds}：資料起點 {v['from']}｜{len(v['shards'])} 片｜單片最大壓縮 {mx} KB｜合計 原始 {tot_raw} KB／壓縮 {tot_gz} KB｜"
                    + "、".join(f"{s['file']}={s['gz_kb']}KB" for s in v["shards"]))
        if mx > 2048:
            bad += 1
            note(f"× {ds} 有分片壓縮後超過 2MB：{mx} KB")
    note("回測歷史面板分片大小\n" + "\n".join("- " + r for r in rows))
    px = [json.loads((d / s["file"]).read_text(encoding="utf-8")) for s in sorted(man["shards"], key=lambda s: (s["year"], s["half"]))]
    dates = [x for sh in px for x in sh["dates"]]
    uni = {c for sh in px for c in sh["codes"]}
    parts, froms = {}, {}
    for ds, v in hist.items():
        files = [json.loads((d / s["file"]).read_text(encoding="utf-8")) for s in sorted(v["shards"], key=lambda s: (s["year"], s["half"]))]
        parts[ds] = files if ds in ("inst", "margin", "val") else files[0]
        froms[ds] = v["from"]
    h = H.Hist(dates, parts, froms)
    cov = {"inst": set(h.seg["inst"]), "margin": set(h.seg["margin"]), "val": set(h.seg["val"]), "rev": set(h.ser["rev"]), "fin_inc": set(h.ser["inc"]),
           "fin_bal": set(h.ser["bal"]), "fin_roe": set(h.ser["roe"])}
    note("覆蓋率（價量面板宇宙 %d 檔）：" % len(uni) + "｜".join(f"{k} {len(v & uni)} 檔（{len(v & uni) / max(len(uni), 1):.0%}）" for k, v in cov.items()))
    # 自算估值的合理性（不是對帳）：台積電最新一天的本益比／淨值比／殖利率應落在常識範圍，離譜就代表口徑或單位錯了
    sane = []
    for c in ("2330", "2317", "2882"):
        dyv = H.f_values(h, "dy", c)
        last = max((i for i, x in enumerate(dyv) if x == x), default=len(dates) - 1)       # 該檔最後一個有成交列的日子（最新一天可能還沒補到）
        v = {f: H.f_values(h, f, c)[last] for f in ("pe", "pb", "dy", "dv", "exd")}
        sane.append(f"{c} {dates[last]} pe={v['pe']:.1f} pb={v['pb']:.2f} dy={v['dy']:.2f}% dv={v['dv']} exd={v['exd']}" if v["pe"] == v["pe"] and v["pb"] == v["pb"]
                    else f"{c} {dates[last]} pe/pb 算不出來 {v}")
        if not (v["pe"] == v["pe"] and 3 < v["pe"] < 80 and v["pb"] == v["pb"] and 0.3 < v["pb"] < 20 and 0 <= v["dy"] < 15):
            bad += 1
            note(f"× 自算估值不在常識範圍：{sane[-1]}")
    note("自算估值抽查（本站自算，不含配股股本調整）：" + "；".join(sane))
    exp = []
    for c in CODES:
        for f in FIELDS:
            vals = H.f_values(h, f, c)
            exp.append({"f": f, "code": c, "v": [None if x != x else x for x in vals]})
    out.write_text(json.dumps({"vals": exp}), encoding="utf-8")
    nz = sum(1 for e in exp if any(x is not None for x in e["v"]))
    note(f"真實資料對帳輸入：{len(CODES)} 檔 × {len(FIELDS)} 欄，其中有值 {nz} 組（全空的組合只可能是該檔沒有那類資料）")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
