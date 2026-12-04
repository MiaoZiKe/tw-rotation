/* 回測 Worker 原型：載入分片（fetch→JSON）、解碼、跑一輪，並回報各階段毫秒與傳輸大小。不接畫面。 */
importScripts('bt_core.js');
self.onmessage = function (ev) {
  var m = ev.data, t0 = performance.now(), T = {};
  var base = m.base || '../data/bt/';
  fetch(base + 'bt_manifest.json', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (man) {
    var years = m.years, last = Math.max.apply(null, man.shards.map(function (s) { return s.year; }));
    var want = man.shards.filter(function (s) { return s.year > last - years - 1; });   // 回測年數＋1 年暖機
    var net = 0, xfer = 0;
    return Promise.all(want.map(function (s) {
      return fetch(base + s.file).then(function (r) { return r.text(); }).then(function (t) { net += t.length; return t; });
    })).then(function (texts) {
      T.fetch = performance.now() - t0; var t1 = performance.now();
      var shards = texts.map(function (t) { return JSON.parse(t); });
      T.parse = performance.now() - t1; t1 = performance.now();
      var dec = self.BtCore.decode(shards);
      T.decode = performance.now() - t1; t1 = performance.now();
      var D = dec.dates.length, start = dec.dates.length - 1, cut = new Date(dec.dates[D - 1]); cut.setFullYear(cut.getFullYear() - years);
      var cs = cut.toISOString().slice(0, 10); for (var i = 0; i < D; i++) if (dec.dates[i] >= cs) { start = i; break; }
      var res = self.BtCore.run(dec, start);
      T.compute = performance.now() - t1; T.total = performance.now() - t0;
      self.postMessage({ years: years, shards: want.length, rawBytes: net, codes: Object.keys(dec.codes).length, days: D, start: dec.dates[start], ms: T, result: res });
    });
  }).catch(function (e) { self.postMessage({ error: String(e) }); });
};
