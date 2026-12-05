// 基本面／籌碼面條件的對帳：讀 Python 產的輸入（價量分片＋歷史面板分片＋條件規格），用 site/bt 的 JS 自己算條件、跑引擎，
// 輸出條件矩陣與交易。另外輸出 check()／coverage 的結果讓 Python 逐字比對反灰原因。
const fs = require('fs'), path = require('path');
const site = path.join(__dirname, '..', '..', '..', 'site', 'bt');
const core = require(path.join(site, 'bt_core.js')), eng = require(path.join(site, 'bt_engine.js')), BC = require(path.join(site, 'bt_cond.js'));
const BH = require(path.join(site, 'bt_hist.js')), run = require(path.join(site, 'bt_run.js'));
const inp = JSON.parse(fs.readFileSync(process.argv[2]));
const dec = core.decode(inp.shards);
dec.hist = BH.attach(dec.dates, inp.hist.parts, inp.hist.froms);
const cases = inp.cases.map((c) => {
  const cc = BC.compute(dec, c.conds);
  const r = eng.runBacktest(dec, cc.cond, null, c.cfg || {});
  const cond = {}; for (const k in cc.cond) cond[k] = Array.from(cc.cond[k]);
  return { name: c.name, cond, defined: cc.defined, trades: r.trades, equity: r.equity, summary: r.summary };
});
const checks = (inp.checks || []).map((c) => BC.check(c));
const needs = (inp.needs || []).map((cs) => BC.needs(cs));
const cover = (inp.cover || []).map((c) => BH.coverageRefusal(dec.hist, c.needs, c.start));
// 前端入口：有掛歷史面板、沒掛歷史面板、起始日早於資料起點三種
const api = (inp.api || []).map((c) => {
  const d2 = c.noHist ? { dates: dec.dates, codes: dec.codes } : dec;
  return run.runStrategy(d2, c.spec, c.period, c.cfg || {}, null);
});
// 逐檔逐日的原始欄位值（對 Python f_values）
const vals = (inp.vals || []).map((c) => Array.from(BH.fValues(dec.hist, c.f, c.code)).map((x) => (x === x ? x : null)));
fs.writeFileSync(process.argv[3], JSON.stringify({ cases, checks, needs, cover, api, vals }));
