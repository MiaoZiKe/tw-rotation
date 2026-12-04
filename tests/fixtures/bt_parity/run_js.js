// 讀 Python 產的對帳輸入（分片＋條件＋設定），用 site/bt 的 JS 引擎逐案跑，輸出結果 JSON。
const fs = require('fs'), path = require('path');
const site = path.join(__dirname, '..', '..', '..', 'site', 'bt');
const core = require(path.join(site, 'bt_core.js')), eng = require(path.join(site, 'bt_engine.js'));
const inp = JSON.parse(fs.readFileSync(process.argv[2]));
const dec = core.decode(inp.shards);
const D = dec.dates.length;
const toArr = (m) => { const o = {}; for (const k in m) o[k] = Uint8Array.from(m[k]); return o; };
const cond = toArr(inp.cond), xcond = toArr(inp.xcond);
const out = inp.cases.map((c) => {
  const cfg = {}; for (const k in c.cfg) cfg[k] = c.cfg[k];
  const r = eng.runBacktest(dec, cond, c.use_xcond ? xcond : null, cfg);
  return { name: c.name, trades: r.trades, picked: r.picked.map((t) => t.entry_idx + ':' + t.code), equity: r.equity, stats: r.stats, summary: r.summary };
});
fs.writeFileSync(process.argv[3], JSON.stringify(out));
