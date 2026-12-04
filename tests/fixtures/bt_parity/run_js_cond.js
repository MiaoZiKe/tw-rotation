// 讀 Python 產的對帳輸入（分片＋條件規格＋設定），用 site/bt 的 JS 條件與引擎逐案跑，輸出條件矩陣與結果。
// 條件由 JS 自己依參數算（不是 Python 先算好交給它），這才是「網頁端算」的對帳。
const fs = require('fs'), path = require('path');
const site = path.join(__dirname, '..', '..', '..', 'site', 'bt');
const core = require(path.join(site, 'bt_core.js')), eng = require(path.join(site, 'bt_engine.js')), BC = require(path.join(site, 'bt_cond.js'));
const inp = JSON.parse(fs.readFileSync(process.argv[2]));
const dec = core.decode(inp.shards);
const out = inp.cases.map((c) => {
  const cc = BC.compute(dec, c.conds);
  const r = eng.runBacktest(dec, cc.cond, null, c.cfg || {});
  const cond = {}; for (const k in cc.cond) cond[k] = Array.from(cc.cond[k]);
  return { name: c.name, cond, defined: cc.defined, trades: r.trades, equity: r.equity, summary: r.summary };
});
fs.writeFileSync(process.argv[3], JSON.stringify(out));
