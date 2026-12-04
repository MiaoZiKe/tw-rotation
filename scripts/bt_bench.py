"""回測第 0 批 spike 的量測腳本（在 GitHub Actions 跑，容器只跑小樣本）。

  python scripts/bt_bench.py --years 1 --out /tmp/p1.json     # 產面板分片＋Python 引擎＋node＋瀏覽器 Worker
  python scripts/bt_bench.py --merge /tmp/parts --out data/_state/bt_bench.json
量到的東西：分片 raw/gz 大小、Python 面板與引擎秒數、node 與瀏覽器（CPU 1x／4x）Worker 的載入／解碼／計算秒數，
以及 Python 與 JS 交易筆數對帳（同一預設策略；JS 讀整數 ×100 的分片、Python 用未取整價，筆數應幾乎相同）。
結果不好照實寫，不調參數。
"""
from __future__ import annotations

import argparse, gzip, json, subprocess, sys, threading, time
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
SPEC = {"conds": [{"t": "close_gt_ma", "n": 20}, {"t": "ma_up", "n": 20}, {"t": "new_high", "n": 20}]}


def py_part(years: int) -> tuple[dict, object]:
    from pipeline import config
    from pipeline.compute import backtest as BT, bt_panel, fundamental, strategy as ST
    from pipeline.util import store
    t = time.time()
    price = fundamental.clean_price(store.read("price_daily"))
    acts = fundamental.corporate_actions(price, store.read("dividend_results"), store.read("dividend_events"))
    adj = fundamental.adjust_prices(price, acts, mode="total")
    t_adj = time.time() - t
    t = time.time()
    p = bt_panel.build_panel(price, adj, start=f"{int(str(price['date'].max())[:4]) - years - 2}-01-01")
    t_panel = time.time() - t
    t = time.time()
    info = bt_panel.write_shards(p, config.SITE_DATA / "bt")
    t_write = time.time() - t
    cut = (pd_ts(str(p.dates[-1])) - pd_ts_off(years)).strftime("%Y-%m-%d")
    t = time.time()
    cond = ST.evaluate(SPEC, p)
    t_cond = time.time() - t
    t = time.time()
    r = BT.run_backtest(p, cond, BT.BTConfig(start=cut), bench=adj[adj.code == "0050"].set_index("date")["close"])
    t_bt = time.time() - t
    s = r.summary
    keep = {k: s.get(k) for k in ("n_closed", "n_open", "win_rate", "avg_ret", "median_ret", "payoff", "cum_ret", "annual",
                                  "mdd", "bench_cum", "bench_mdd", "excess", "utilization", "avg_hold", "sample_note")}
    presets = None
    if years == 5:      # 示範策略 1／3／5 年摘要只在 5 年那台算一次（面板最長）
        from pipeline.compute import bt_presets
        t = time.time()
        bench = adj[adj.code == "0050"].set_index("date")["close"]
        presets = bt_presets.build(p, bench)
        bt_presets.write(presets, config.SITE_DATA / "bt" / "bt_presets.json")
        presets = json.loads((config.SITE_DATA / "bt" / "bt_presets.json").read_text(encoding="utf-8"))   # 轉成純 JSON 型別
        log_t = round(time.time() - t, 1)
        print("presets sec", log_t)
    return {"presets": presets, "years": years, "start": cut, "end": str(p.dates[-1]), "shards": info,
            "python_sec": {"adjust_prices": round(t_adj, 1), "panel": round(t_panel, 1), "write_shards": round(t_write, 1),
                           "conditions": round(t_cond, 1), "backtest": round(t_bt, 1)},
            "python_summary": keep, "python_stats": r.stats, "python_trades": int(len(r.trades)),
            "python_closed": int((r.trades.status == "closed").sum()) if len(r.trades) else 0}, p


def pd_ts(s):
    import pandas as pd
    return pd.Timestamp(s)


def pd_ts_off(years):
    import pandas as pd
    return pd.DateOffset(years=years)


def node_part(years: int) -> dict:
    js = f"""const fs=require('fs'),core=require('{ROOT}/site/bt/bt_core.js');
const man=JSON.parse(fs.readFileSync('{ROOT}/site/data/bt/bt_manifest.json'));
const last=Math.max(...man.shards.map(s=>s.year));
const want=man.shards.filter(s=>s.year>last-{years}-1);
let t=Date.now();const sh=want.map(s=>JSON.parse(fs.readFileSync('{ROOT}/site/data/bt/'+s.file)));const parse=Date.now()-t;t=Date.now();
const dec=core.decode(sh);const decode=Date.now()-t;t=Date.now();
const cut=new Date(dec.dates[dec.dates.length-1]);cut.setFullYear(cut.getFullYear()-{years});const cs=cut.toISOString().slice(0,10);
const s=dec.dates.findIndex(d=>d>=cs);const res=core.run(dec,s);
console.log(JSON.stringify({{parse_ms:parse,decode_ms:decode,compute_ms:Date.now()-t,start:dec.dates[s],result:res}}));"""
    return json.loads(subprocess.check_output(["node", "-e", js], text=True))


def browser_part(years: int) -> list[dict]:
    from playwright.sync_api import sync_playwright
    site = ROOT / "site"
    srv = ThreadingHTTPServer(("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory=str(site)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    out = []
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        ctx = b.new_context()          # 同一個 context：第二輪會吃到 Cache API 快取（驗證快取真的有用）
        for cpu in (1, 4):
            pg = ctx.new_page()
            cdp = pg.context.new_cdp_session(pg)
            cdp.send("Emulation.setCPUThrottlingRate", {"rate": cpu})
            pg.goto(f"http://127.0.0.1:{srv.server_port}/bt/bt_perf.html?years={years}")
            pg.wait_for_function("window.__bt !== null", timeout=300_000)
            r = pg.evaluate("window.__bt")
            r["cpu_throttle"] = cpu
            r["progress_events"] = len(pg.evaluate("window.__progress"))
            out.append(r)
            pg.close()
        b.close()
    srv.shutdown()
    return out


def live_sizes(base: str) -> dict | None:
    """Pages 實際壓縮大小：帶 Accept-Encoding: gzip 取線上分片（尚未部署就是 None）。"""
    import urllib.request
    try:
        out = {}
        for y in range(2020, 2027):
            req = urllib.request.Request(f"{base}/data/bt/bt_px_{y}.json", headers={"Accept-Encoding": "gzip"})
            with urllib.request.urlopen(req, timeout=60) as r:
                body = r.read()
                out[y] = {"encoding": r.headers.get("Content-Encoding"), "transfer_bytes": len(body)}
        return out
    except Exception as exc:  # noqa: BLE001
        return {"error": str(exc)[:120]}


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--years", type=int)
    ap.add_argument("--merge")
    ap.add_argument("--out", required=True)
    ap.add_argument("--live", default="https://liguligu-puipui.com")
    a = ap.parse_args()
    if a.merge:
        parts = [json.loads(f.read_text()) for f in sorted(Path(a.merge).rglob("part_*.json"))]
        pre = next((r.pop("presets") for r in parts if r.get("presets")), None)
        if pre:
            Path(a.out).parent.mkdir(parents=True, exist_ok=True)
            (Path(a.out).parent / "bt_presets.json").write_text(json.dumps(pre, ensure_ascii=False, indent=1), encoding="utf-8")
            for it in pre["presets"]:
                for y, rr in (it.get("runs") or {}).items():
                    if "refused" in rr:
                        print(f"PRESET {it['id']} {y}年 拒絕：{rr['refused']}")
                        continue
                    f = lambda v, p=1: "—" if v is None else f"{v * 100:.{p}f}%"  # noqa: E731
                    print(f"PRESET {it['id']} {y}年 n={rr['n_closed']}(+{rr['n_open']}持有) 勝率={f(rr['win_rate'])} 年化={f(rr['annual'])} "
                          f"MDD={f(rr['mdd'])} PF={rr['profit_factor'] and round(rr['profit_factor'], 2)} 累積={f(rr['cum_ret'])} "
                          f"0050累積={f(rr.get('bench_cum'))} 超額={f(rr.get('excess'))} 組合筆數={rr['n_portfolio']}")
        big = [(s["file"], s["gz_kb"]) for r in parts for s in r["shards"] if s["gz_kb"] > 3072]
        split = sorted({s["file"] for r in parts for s in r["shards"] if s.get("half")})
        print(f"半年切片觸發：{split}；超過 3MB 的分片：{big}")
        res = {"v": 1, "generated": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "runs": parts,
               "live_pages": live_sizes(a.live)}
        Path(a.out).parent.mkdir(parents=True, exist_ok=True)
        Path(a.out).write_text(json.dumps(res, ensure_ascii=False, indent=1), encoding="utf-8")
        for r in parts:
            print(f"{r['years']}年 shards={[s['gz_kb'] for s in r['shards']]}KB py={r['python_sec']} node={r['node']} "
                  f"browser={[ (b['cpu_throttle'], round(b['ms']['total']), 'hits', b['cacheHits'], 'prog', b['progress_events']) for b in r['browser']]} "
                  f"py_closed={r['python_closed']} js_closed={r['node']['result']['trades']}")
        return
    r, _ = py_part(a.years)
    r["node"] = node_part(a.years)
    r["browser"] = browser_part(a.years)
    Path(a.out).write_text(json.dumps(r, ensure_ascii=False), encoding="utf-8")
    print(json.dumps({k: r[k] for k in ("years", "python_sec", "python_closed")}, ensure_ascii=False), r["node"])


if __name__ == "__main__":
    main()
