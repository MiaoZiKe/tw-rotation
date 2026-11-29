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
# 大組：名稱 -> (groups.yaml 板塊, 額外代號)
BIG = {
    "IC 設計": (["ip_asic", "hpc_network_ic", "cpu_agentic_ai", "display_driver_ic", "optical_sensing"],
               ["8081", "6138", "6719", "2436", "6693"]),  # 類比 IC 只取無晶圓廠設計公司，功率分立元件不放
    "晶圓代工": (["foundry"], []),
    "記憶體（自有晶圓廠）": ([], ["2408", "2344", "2337"]),
    "封測（封裝＋測試代工）": (["osat"], ["2449", "3264", "6257"]),
    "半導體設備與材料": (["fab_process_equip", "fab_equipment", "fab_material", "silicon_wafer"], []),
    "PCB 與載板": (["ic_substrate", "pcb_rigid", "ccl"], []),
    "被動元件": (["mlcc", "resistor_protect", "capacitor", "power_inductor", "crystal"], []),
    "系統廠與代工組裝": (["ai_server_odm", "ai_pc", "ems"], []),
    "網通設備": (["switch_wireless"], []),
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
            "成員(公司 中位數/平均)": "、".join(f"{o[2]} {o[0]:g}/{o[1]:g}" for o in out)}


rows = []
for k, (gs, extra) in BIG.items():
    rows.append(summarize("大組：" + k, [c for g in gs for c in G[g]["codes"]] + extra))
for g in SMALL:
    rows.append(summarize("細分：" + G[g]["name"], G[g]["codes"]))
with open(HERE / "chain_pay_preview_2025.csv", "w", encoding="utf-8-sig", newline="") as f:
    w = csv.DictWriter(f, fieldnames=list(rows[0]))
    w.writeheader(); w.writerows(rows)
for r in rows[:9]:
    print(r["分組"], r["家數"], r["中位數的中間值(萬)"], r["平均的中間值(萬)"], r["中位數最低(萬)"], r["中位數最高(萬)"])
