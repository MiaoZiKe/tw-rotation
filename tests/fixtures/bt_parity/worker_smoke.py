"""真瀏覽器（Playwright）煙霧測試：前端入口 TwBt.run／TwBt.check 經 Web Worker 在真實分片上跑。
用法：python tests/fixtures/bt_parity/worker_smoke.py [站台資料夾，預設 site]。需要 playwright 與 chromium（Actions 已裝）。
驗：①check 能把基本面條件與 1 小時週期標成不能回測並附原因 ②run 回傳 ok、有交易、有淨值／回撤／對比 0050 序列
③第二次 run 走記憶體快取（耗時明顯較短、cache_hits 不再增加載入）④不可回測的條件 run 會被拒絕而不是回假數字。"""
import functools
import http.server
import json
import sys
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

root = Path(sys.argv[1] if len(sys.argv) > 1 else Path(__file__).resolve().parents[3] / "site")
handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(root))
handler.log_message = lambda *a, **k: None
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
threading.Thread(target=srv.serve_forever, daemon=True).start()
url = f"http://127.0.0.1:{srv.server_address[1]}/bt/bt_smoke.html"

SPEC = {"conds": [{"t": "ma_pos", "tf": "W", "p": {"n": 10, "dir": "above"}}, {"t": "rsi", "tf": "D", "p": {"n": 14}, "op": ">=", "v": 50}]}
bad = []
with sync_playwright() as pw:
    b = pw.chromium.launch()
    pg = b.new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(url)
    chk = pg.evaluate("TwBt.check([{t:'ma_pos'},{t:'f',f:'roe'},{t:'rsi',tf:'H1',op:'>=',v:50}])")
    print("check:", json.dumps(chk, ensure_ascii=False)[:300])
    if not (chk["status"][0]["ok"] and not chk["status"][1]["ok"] and not chk["status"][2]["ok"] and chk["status"][1]["reason"]):
        bad.append("check 結果不對")
    out = []
    for years in (1, 1, 3):
        r = pg.evaluate("(a) => TwBt.run({spec: a.spec, period: {years: a.years}}, {onProgress: (p) => (window.__n = (window.__n || 0) + 1)})", {"spec": SPEC, "years": years})
        out.append(r)
        if not r.get("ok"):
            bad.append(f"{years}年 run 失敗：{r.get('refused')}")
            continue
        s = r["summary"]
        print(f"{years}年 筆數={s['n_closed']} 勝率={s.get('win_rate')} 年化={s.get('annual')} MDD={s['mdd']} 對比0050={s.get('bench_cum')} "
              f"耗時={r['timing']} 期間={r['period']['start']}~{r['period']['end']}")
        if not s["n_closed"] or not r["series"]["bench_equity"] or len(r["series"]["equity"]) != len(r["series"]["drawdown"]):
            bad.append(f"{years}年 結果缺欄位")
    if out[0].get("ok") and out[1].get("ok") and out[1]["timing"]["load_ms"] > max(2000, out[0]["timing"]["load_ms"] * 0.8):
        bad.append("第二次 run 沒有走記憶體快取")
    blocked = pg.evaluate("(a) => TwBt.run({spec: {conds: [{t:'f', f:'roe', op:'>=', v:15}]}, period: {years: 1}})", None)
    if blocked.get("ok") or not blocked.get("refused"):
        bad.append("不可回測的條件沒有被拒絕")
    if errs:
        bad.append(f"頁面錯誤：{errs[:2]}")
    b.close()
print("FAIL " + "; ".join(bad) if bad else "OK")
sys.exit(1 if bad else 0)
