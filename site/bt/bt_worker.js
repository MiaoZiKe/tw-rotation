/* 回測 Worker 原型：用 Cache API 載入分片、解碼、跑一輪，回報進度事件與各階段毫秒。不接畫面。
 * 訊息：{progress:{loaded,total,file,fromCache,bytes}}（載入中，每片一次）；最後一則是結果物件。 */
importScripts('bt_core.js');
self.onmessage = function (ev) {
  var m = ev.data, t0 = performance.now(), T = {}, hits = 0, rawBytes = 0;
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
