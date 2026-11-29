"""科技透明圈：依供應鏈位置分組的非主管年薪預覽數字（2026-11-29，tc-channel-lead）。

資料：nonmgr_salary_2025.csv（證交所 t187ap46_L_5、櫃買 t187ap46_O_5，2025 年度，2026/6/30 公布，各公司申報，單位萬元）。
分組：pipeline/groups/groups.yaml 的板塊成分；分不清的公司不放。
組值：組內各公司「中位數」排一排取中間值（偶數家取中間兩家平均）；同樣算「平均」的中間值。
執行：python3 docs/marketing/channels/tc/data/chain_pay_preview.py  → 輸出 chain_pay_preview_2025.csv
"""
import csv, statistics as st, pathlib, yaml
ROOT = pathlib.Path(__file__).resolve().parents[5]
HERE = pathlib.Path(__file__).resolve().parent
G = yaml.safe_load(open(ROOT / "pipeline/groups/groups.yaml", encoding="utf-8"))["groups"]
ROWS = {r["代號"]: r for r in csv.DictReader(open(HERE / "nonmgr_salary_2025.csv", encoding="utf-8-sig"))}
# 分類原則（lessons #100，Andy 2026-11-29）：
#   跟非科技業比 → 科技這邊籠統一組「半導體產業」；
#   比較對象都在半導體／科技業內 → 分上游、中游、下游、設備與材料、電子零組件廠、系統廠（約 4～6 組，不再細切）。
IC = ["ip_asic", "hpc_network_ic", "cpu_agentic_ai", "display_driver_ic", "optical_sensing"]
IC_X = ["8081", "6138", "6719", "2436", "6693"]  # 類比 IC 只取無晶圓廠設計公司，功率分立元件不放
EQ = ["fab_process_equip", "fab_equipment", "fab_material", "silicon_wafer", "pkg_metrology", "pkg_equipment"]
COMP = ["ic_substrate", "pcb_rigid", "ccl", "mlcc", "resistor_protect", "capacitor", "power_inductor", "crystal",
        "server_psu", "liquid_cooling", "air_cooling", "chassis_rail", "ai_interconnect", "connector_ind", "optical_module"]
SYS = ["ai_server_odm", "ai_pc", "ems", "switch_wireless"]
BIG = {
    "科技內｜上游 IC 設計": (IC, IC_X),
    "科技內｜中游 晶圓製造（代工＋記憶體）": (["foundry"], ["2408", "2344", "2337"]),
    "科技內｜下游 封測（封裝＋測試代工）": (["osat"], ["2449", "3264", "6257"]),
    "科技內｜設備與材料（含封裝設備、測試介面）": (EQ, []),
    "科技內｜電子零組件廠（PCB、載板、被動、散熱、電源、機殼、連接器、光模組）": (COMP, []),
    "科技內｜系統廠（組裝代工、伺服器、筆電品牌、網通）": (SYS, []),
    "跨產業｜半導體產業（上游＋中游＋下游＋設備材料）": (IC + ["foundry", "osat"] + EQ, IC_X + ["2408", "2344", "2337", "2449", "3264", "6257"]),
    "跨產業｜金融（銀行＋金控）": (["bank", "life_fhc", "securities_fhc"], []),
    "跨產業｜貨櫃航運": (["shipping_container"], []),
    "跨產業｜石化與塑膠": (["petrochemical"], []),
    "跨產業｜電信服務": (["telecom"], []),
    "跨產業｜航空與空運": (["airline"], []),
}
SMALL = ["ip_asic", "hpc_network_ic", "display_driver_ic", "analog_power_ic", "osat", "ic_test_service",
         "pkg_metrology", "pkg_equipment", "silicon_wafer", "fab_material", "memory_module", "ic_distribution",
         "ai_server_odm", "ai_pc", "ems", "server_psu", "liquid_cooling", "air_cooling", "chassis_rail",
         "optical_module", "silicon_photonics", "ic_substrate", "pcb_rigid", "ccl", "flex_pcb", "mlcc",
         "capacitor", "ai_interconnect", "connector_ind", "panel", "switch_wireless"]


def summarize(label, codes):
    out = sorted(((float(ROWS[c]["中位數"]), float(ROWS[c]["平均"]), ROWS[c]["公司"]) for c in dict.fromkeys(codes) if c in ROWS), reverse=True)
    return {"分組": label, "家數": len(out),
            "中位數的中間值(萬)": round(st.median(o[0] for o in out), 1),
            "平均的中間值(萬)": round(st.median(o[1] for o in out), 1),
            "中位數最低(萬)": min(o[0] for o in out), "中位數最高(萬)": max(o[0] for o in out),
            "成員(公司 中位數/平均)": "（略）" if len(out) > 200 else "、".join(f"{o[2]} {o[0]:g}/{o[1]:g}" for o in out)}


rows = []
for k, (gs, extra) in BIG.items():
    rows.append(summarize("" + k, [c for g in gs for c in G[g]["codes"]] + extra))
for g in SMALL:
    rows.append(summarize("細分：" + G[g]["name"], G[g]["codes"]))
rows.append(summarize("跨產業｜全體上市櫃（1,820 家）", list(ROWS)))
with open(HERE / "chain_pay_preview_2025.csv", "w", encoding="utf-8-sig", newline="") as f:
    w = csv.DictWriter(f, fieldnames=list(rows[0]))
    w.writeheader(); w.writerows(rows)
for r in [x for x in rows if not x["分組"].startswith("細分")]:
    print(r["分組"], r["家數"], r["中位數的中間值(萬)"], r["平均的中間值(萬)"], r["中位數最低(萬)"], r["中位數最高(萬)"])
