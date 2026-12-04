// 真實資料煙霧測試（Actions 用）：讀 site/data/bt 的分片，走前端同一條路徑跑 1／3／5 年三組策略，印耗時與摘要。
// 任何一組 ok=false、沒有交易、或序列出現 NaN 就以非 0 結束（回測頁上線前的最後一道關）。
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..', '..', '..'), dir = process.argv[2] || path.join(root, 'site', 'data', 'bt');
const core = require(path.join(root, 'site/bt/bt_core.js')), run = require(path.join(root, 'site/bt/bt_run.js'));
const man = JSON.parse(fs.readFileSync(path.join(dir, 'bt_manifest.json')));
const bench = fs.existsSync(path.join(dir, 'bt_bench.json')) ? JSON.parse(fs.readFileSync(path.join(dir, 'bt_bench.json'))) : null;
const spec = { conds: [{ t: 'ma_pos', tf: 'W', p: { n: 10, dir: 'above' } }, { t: 'rsi', tf: 'D', p: { n: 14 }, op: '>=', v: 50 }, { t: 'new_high', tf: 'D', p: { n: 60 } }] };
let bad = 0;
const t00 = Date.now();
const shards = core.pickShards(man, 0, 0).map((s) => JSON.parse(fs.readFileSync(path.join(dir, s.file))));
const dec = core.decode(shards);
console.log(`載入＋解碼 ${shards.length} 片、${Object.keys(dec.codes).length} 檔、${dec.dates.length} 日：${Date.now() - t00} ms；基準檔：${bench ? bench.dates.length + ' 日' : '沒有'}`);
for (const years of [1, 3, 5]) {
  const t0 = Date.now();
  const r = run.runStrategy(dec, spec, { years }, { dataFrom: run.addYears(dec.dates[0], 1) }, bench);
  const ms = Date.now() - t0;
  if (!r.ok) { console.log(`${years}年 ok=false：${r.refused}`); if (years < 5) bad++; continue; }
  const s = r.summary, f = (x, d) => (x == null ? '—' : (x * 100).toFixed(d == null ? 1 : d) + '%');
  console.log(`${years}年 ${ms} ms 筆數=${s.n_closed}（進組合 ${s.n_portfolio}）勝率=${f(s.win_rate)} 年化=${f(s.annual)} MDD=${f(s.mdd)} PF=${s.profit_factor == null ? '—' : s.profit_factor.toFixed(2)} 對比0050=${f(s.bench_cum)} 期間=${r.period.start}~${r.period.end}`);
  const all = r.series.equity.concat(r.series.drawdown);
  if (!s.n_closed || all.some((x) => !isFinite(x))) { console.log('  × 沒有交易或序列有非數值'); bad++; }
}
process.exit(bad ? 1 : 0);
