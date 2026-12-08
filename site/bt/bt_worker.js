/* 回測 Worker。兩種訊息：
 *  ① 舊的效能量測（scripts/bt_bench.py 在用）：{base, years} → 進度事件 {progress} 與最後的量測結果。
 *  ② 前端回測：{cmd:'run', id, base, spec, period, cfg} → {id, progress}（載入中）、{id, result}（完成）或 {id, error}；
 *     {cmd:'check', id, conds} → {id, result:{status,blocked,ok}}（條件能不能回測，反灰用）。
 * 已載入的分片解碼後留在 Worker 裡（key＝資料日＋檔名清單），連按「回測」不會重載、重解碼。 */
importScripts('bt_core.js', 'bt_engine.js', 'bt_hist.js', 'bt_cond.js', 'bt_run.js');
var CACHE = { key: null, dec: null, bench: undefined, hkey: null };

function benchOnce(base) {
  if (CACHE.bench !== undefined) return Promise.resolve(CACHE.bench);
  return self.BtCore.loadBench(base).then(function (b) { CACHE.bench = b; return b; });
}

function runCmd(m) {
  var t0 = performance.now(), base = m.base || '../data/bt/', hits = 0;
  return self.BtCore.loadManifest(base).then(function (man) {
    // 先用資料日推出期間，才知道要載哪幾年（起始年再往前 1 年當指標暖機）
    var per = self.BtRun.resolvePeriod([man.asof], m.period);
    var minYear = Math.min.apply(null, man.shards.map(function (s) { return s.year; }));
    var fromYear = Math.max(minYear, +per.start.slice(0, 4) - 1);
    var want = self.BtCore.pickShards(man, 0, fromYear), key = man.asof + '|' + want.map(function (s) { return s.file + s.raw_kb; }).join(',');
    var p = CACHE.key === key ? Promise.resolve(CACHE.dec) : self.BtCore.loadFiles(base, man, want, function (pg) {
      if (pg.fromCache) hits++; self.postMessage({ id: m.id, progress: pg });
    }).then(function (shards) {
      var dec = self.BtCore.decode(shards); CACHE.key = key; CACHE.dec = dec; return dec;
    });
    // 含基本面／籌碼面條件才載歷史面板（每日型依年份分片、月營收與財報各一檔）；條件本身不能回測時不白載，交給 runStrategy 回拒絕原因
    var need = self.BtCond.checkAll((m.spec && m.spec.conds) || []).ok ? self.BtCond.needs(m.spec.conds) : [];
    var hp = p.then(function (dec) {
      if (!need.length) return dec;
      var hkey = key + '|' + need.join(',');
      if (CACHE.hkey === hkey && dec.hist) return dec;
      return self.BtCore.loadHist(base, man, need, fromYear, function (pg) {
        if (pg.fromCache) hits++; self.postMessage({ id: m.id, progress: pg });
      }).then(function (h) { dec.hist = self.BtHist.attach(dec.dates, h.parts, h.froms); CACHE.hkey = hkey; return dec; });
    });
    return Promise.all([hp, benchOnce(base)]).then(function (x) {
      var dec = x[0], t1 = performance.now(), cfg = {}, k;
      for (k in (m.cfg || {})) cfg[k] = m.cfg[k];
      // 載入的第一個分片就是整份面板最早的一年 → 暖機要滿 1 年；否則（從更晚的年份開始載）已多留 1 年，不必再查
      if (fromYear === minYear) cfg.dataFrom = self.BtRun.addYears(dec.dates[0], 1);
      var res = self.BtRun.runStrategy(dec, m.spec, m.period, cfg, x[1]);
      res.timing = { load_ms: Math.round(t1 - t0), run_ms: Math.round(performance.now() - t1), cache_hits: hits, shards: want.length,
        codes: Object.keys(dec.codes).length, days: dec.dates.length, asof: man.asof };
      return res;
    });
  });
}

self.onmessage = function (ev) {
  var m = ev.data;
  if (m.cmd === 'check') { self.postMessage({ id: m.id, result: self.BtCond.checkAll(m.conds) }); return; }
  /* 單檔日 K（第 E 批 K 線進出場標記用）：從已解碼的面板取，與引擎用同一批還原價，所以標記價位對得上 K 棒。
     沒有 run 過（CACHE.dec 空）或查無此檔就回 null，前端寫「沒有這檔的價格資料」。無成交列（NaN）的日子略過。 */
  if (m.cmd === 'bars') {
    var dec = CACHE.dec, a = dec && dec.codes[m.code], out = null;
    if (a) {
      out = { code: m.code, dates: [], o: [], h: [], l: [], c: [], v: [] };
      for (var d = 0; d < dec.dates.length; d++) {
        var dt = dec.dates[d];
        if ((m.start && dt < m.start) || (m.end && dt > m.end) || a.c[d] !== a.c[d]) continue;
        out.dates.push(dt); out.o.push(a.o[d]); out.h.push(a.h[d]); out.l.push(a.l[d]); out.c.push(a.c[d]); out.v.push(a.v[d]);
      }
    }
    self.postMessage({ id: m.id, result: out }); return;
  }
  if (m.cmd === 'run') {
    runCmd(m).then(function (r) { self.postMessage({ id: m.id, result: r }); })
      .catch(function (e) { self.postMessage({ id: m.id, error: String(e && e.message || e) }); });
    return;
  }
  // ① 舊的效能量測
  var t0 = performance.now(), T = {}, hits = 0, rawBytes = 0;
  self.BtCore.loadShards(m.base || '../data/bt/', m.years, function (p) {
    if (p.fromCache) hits++; rawBytes += p.bytes; self.postMessage({ progress: p });
  }).then(function (shards) {
    T.load = performance.now() - t0; var t1 = performance.now();
    var dec = self.BtCore.decode(shards);
    T.decode = performance.now() - t1; t1 = performance.now();
    var D = dec.dates.length, start = D - 1, cut = new Date(dec.dates[D - 1]); cut.setFullYear(cut.getFullYear() - m.years);
    var cs = cut.toISOString().slice(0, 10); for (var i = 0; i < D; i++) if (dec.dates[i] >= cs) { start = i; break; }
    var res = self.BtCore.run(dec, start);
    T.compute = performance.now() - t1; T.total = performance.now() - t0;
    self.postMessage({ years: m.years, shards: shards.length, cacheHits: hits, rawBytes: rawBytes, codes: Object.keys(dec.codes).length,
      days: D, start: dec.dates[start], ms: T, result: res });
  }).catch(function (e) { self.postMessage({ error: String(e) }); });
};
