// 走前端同一條路徑（BtRun.runStrategy）：分片 → decode → 條件 → 引擎 → 整包結果。輸出給 Python 比摘要欄位。
const fs = require('fs'), path = require('path');
const site = path.join(__dirname, '..', '..', '..', 'site', 'bt');
const core = require(path.join(site, 'bt_core.js')), run = require(path.join(site, 'bt_run.js'));
const inp = JSON.parse(fs.readFileSync(process.argv[2]));
const dec = core.decode(inp.shards);
const out = inp.cases.map((c) => run.runStrategy(dec, c.spec, c.period, c.cfg || {}, inp.bench));
fs.writeFileSync(process.argv[3], JSON.stringify(out));
