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

// ---- F 批：基本面／籌碼面歷史面板（有 hist 才跑）。載入全部分片、掛到 dec.hist，跑三組策略 1／3／5 年，並與 Python 輸出的逐日值逐格對帳。
if (man.hist) {
  const BH = require(path.join(root, 'site/bt/bt_hist.js'));
  const t1 = Date.now(), parts = {}, froms = {};
  Object.keys(man.hist).forEach((ds) => {
    const fs_ = man.hist[ds].shards.slice().sort((a, b) => a.year - b.year || a.half - b.half).map((x) => JSON.parse(fs.readFileSync(path.join(dir, x.file))));
    parts[ds] = (ds === 'inst' || ds === 'margin' || ds === 'val') ? fs_ : fs_[0]; froms[ds] = man.hist[ds].from;
  });
  dec.hist = BH.attach(dec.dates, parts, froms);
  console.log(`歷史面板載入＋對齊：${Date.now() - t1} ms；資料起點 ${JSON.stringify(froms)}`);
  const S = {
    '成長＋獲利（營收年增、ROE、週線站上MA10）': { conds: [{ t: 'f', f: 'ry', op: '>=', v: 10 }, { t: 'f', f: 'roe', op: '>=', v: 10 }, { t: 'ma_pos', tf: 'W', p: { n: 10, dir: 'above' } }] },
    '籌碼（外資連買3日＋融資5日不增）': { conds: [{ t: 'f', f: 'fd', op: '>=', v: 3 }, { t: 'f', f: 'mg5', op: '<=', v: 0 }] },
    '體質（近四季獲利、毛利率≥20、負債比≤60、營收創高）': { conds: [{ t: 'f', f: 'eps_pos', op: '>=', v: 1 }, { t: 'f', f: 'gm', op: '>=', v: 20 }, { t: 'f', f: 'debt', op: '<=', v: 60 }, { t: 'f', f: 'rec', op: '>=', v: 1 }] },
    '價值（自算本益比≤15、淨值比≤2、殖利率≥4）': { conds: [{ t: 'f', f: 'pe', op: '<=', v: 15 }, { t: 'f', f: 'pb', op: '<=', v: 2 }, { t: 'f', f: 'dy', op: '>=', v: 4 }] },
    '除權息（已公告、距除權息≤10天＋連續配息≥5年）': { conds: [{ t: 'f', f: 'exd', op: '<=', v: 10 }, { t: 'f', f: 'dv', op: '>=', v: 5 }] }
  };
  Object.keys(S).forEach((name) => {
    [1, 3, 5].forEach((years) => {
      const t0 = Date.now(), r = run.runStrategy(dec, S[name], { years }, { dataFrom: run.addYears(dec.dates[0], 1) }, bench), ms = Date.now() - t0;
      if (!r.ok) { console.log(`[${name}] ${years}年 ok=false：${r.refused}`); bad++; return; }
      const s = r.summary, f = (x) => (x == null ? '—' : (x * 100).toFixed(1) + '%');
      console.log(`[${name}] ${years}年 ${ms} ms 筆數=${s.n_closed}（進組合 ${s.n_portfolio}）勝率=${f(s.win_rate)} 年化=${f(s.annual)} MDD=${f(s.mdd)} 條件算得出來的檔數=${JSON.stringify(r.condInfo.map((c) => c.codes_defined))}`);
      if (s.split) { const a = s.split.first, b = s.split.second; console.log(`  前後兩段（切點 ${s.split.cut}）：前 ${a.n_closed} 筆 累計 ${f(a.cum_ret)} 年化 ${f(a.annual)} MDD ${f(a.mdd)}｜後 ${b.n_closed} 筆 累計 ${f(b.cum_ret)} 年化 ${f(b.annual)} MDD ${f(b.mdd)}｜可比=${s.split.comparable} 警示=${s.split.warn}`); }
      else if (years >= 3) { console.log('  × 3 年以上沒有前後兩段結果'); bad++; }
      if (!s.n_closed || r.condInfo.some((c) => !c.codes_defined)) { console.log('  × 沒有交易或有條件整段算不出來'); bad++; }
    });
  });
  // 起始日早於資料起點必須被拒絕（不是靜默回傳）
  const early = run.runStrategy(dec, { conds: [{ t: 'f', f: 'mg5', op: '<=', v: 0 }] }, { start: '2020-06-01' }, { dataFrom: '2020-01-01' }, bench);
  if (early.ok || !/融資融券資料自/.test(early.refused || '')) { console.log('× 起始日早於融資資料起點沒有被拒絕', early.refused); bad++; } else console.log('起始日早於融資資料起點 → 拒絕：' + early.refused);
  // 與 Python 逐日值逐格對帳
  const ef = process.argv[3];
  if (ef && fs.existsSync(ef)) {
    const exp = JSON.parse(fs.readFileSync(ef)).vals; let diff = 0, cells = 0, nz = 0;
    exp.forEach((e) => {
      const got = BH.fValues(dec.hist, e.f, e.code);
      for (let i = 0; i < e.v.length; i++) { cells++; const a = got[i] === got[i] ? got[i] : null; if (a !== null) nz++; if (a !== e.v[i]) { diff++; if (diff <= 5) console.log(`  × ${e.f} ${e.code} ${dec.dates[i]} js=${a} py=${e.v[i]}`); } }
    });
    console.log(`Python↔JS 真實資料逐日值對帳：${exp.length} 組、${cells} 格（有值 ${nz}），不同 ${diff}`);
    if (diff || !nz) bad++;
  }
}
process.exit(bad ? 1 : 0);
