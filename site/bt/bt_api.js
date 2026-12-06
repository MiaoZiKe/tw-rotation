/* 前端呼叫回測的入口（主執行緒用；實際計算在 bt_worker.js 的 Web Worker，不卡畫面）。
 * 用法與回傳欄位見 bt_engine.js 開頭的 README。這支檔不依賴其他前端檔。
 *   <script src="bt/bt_api.js"></script>
 *   TwBt.run({ spec, period, cfg }, { onProgress }).then(function (res) { ... });
 *   TwBt.check(conds).then(function (c) { c.status[i].reason … });   // 哪個條件要反灰、為什麼
 * Worker 與資料夾路徑都以這支檔自己的網址推算（預設 ../data/bt/），所以 preview 子路徑也能用。 */
(function (root) {
  'use strict';
  var here = (document.currentScript && document.currentScript.src) || '';
  var seq = 0, worker = null, pending = {};

  function ensure() {
    if (worker) return worker;
    worker = new Worker(new URL('bt_worker.js', here || location.href));
    worker.onmessage = function (ev) {
      var m = ev.data, p = pending[m.id]; if (!p) return;
      if (m.progress) { if (p.onProgress) p.onProgress(m.progress); return; }
      delete pending[m.id];
      if (m.error) p.reject(new Error(m.error)); else p.resolve(m.result);
    };
    worker.onerror = function (e) {
      Object.keys(pending).forEach(function (k) { pending[k].reject(new Error('回測計算失敗：' + (e.message || e))); delete pending[k]; });
      worker = null;
    };
    return worker;
  }
  function call(msg, onProgress) {
    return new Promise(function (resolve, reject) {
      var id = ++seq; pending[id] = { resolve: resolve, reject: reject, onProgress: onProgress };
      msg.id = id; ensure().postMessage(msg);
    });
  }
  /* 2026-12-06 根因修正：分支預覽（preview/<名稱>/）不含 data/，preview_boot.js 只改寫主畫面的 fetch，
   * Worker 裡的 fetch 攔不到 → 抓到 preview/<名稱>/data/bt/ 回的是網頁（Unexpected token '<'）。
   * 預覽版有 TW_PREVIEW.dataRoot 時，直接把資料夾指到正式站的 data/bt/。正式站沒有 TW_PREVIEW，行為不變。 */
  function dataBase(opts) {
    if (opts && opts.base) return opts.base;
    var pv = root.TW_PREVIEW;
    if (pv && pv.dataRoot) return new URL(pv.dataRoot + 'bt/', location.href).href;
    return new URL('../data/bt/', here || location.href).href;
  }

  root.TwBt = {
    /** req：{spec:{conds:[…]}, period:{years:1|3|5} 或 {start,end}, cfg:{…引擎設定}}；opts：{onProgress, base} */
    run: function (req, opts) {
      return call({ cmd: 'run', base: dataBase(opts), spec: req.spec, period: req.period || { years: 1 }, cfg: req.cfg || {} }, opts && opts.onProgress);
    },
    /** 單檔日 K（已跑過 run 才有；與引擎同一批還原價）：回 {dates,o,h,l,c,v} 或 null */
    bars: function (code, start, end) { return call({ cmd: 'bars', code: code, start: start, end: end }); },
    check: function (conds) { return call({ cmd: 'check', conds: conds }); }
  };
})(window);
