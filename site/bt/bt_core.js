/* 回測 Worker 原型的核心（第 0 批 spike：只量效能，不接畫面）。
 * 同一份程式在 Web Worker（importScripts）與 node（require）都能跑，所以 Actions 可以用 node 先驗正確性、
 * 用 Playwright 量真瀏覽器。口徑與 pipeline/compute/backtest.py 的預設策略一致：
 *   條件＝收盤>MA20 且 MA20 上彎 且 收盤創前 20 日高；訊號 t 日收盤、t+1 開盤成交；
 *   條件轉不成立→隔日開盤出；最長持有 60 日；手續費 0.1425% 雙邊、證交稅 0.3%、滑價單邊 0.1%（Andy 12-05）；
 *   漲停鎖死買不到、無成交列順延 ≤5 日、期初已成立不追、還原異常日排除。
 * 這裡刻意不做停損停利與組合淨值（Python 引擎有；原型只為量「載入＋逐檔逐日運算」的時間）。 */
(function (root) {
  'use strict';
  var F_UP = 1, F_DN = 2, F_ANOM = 4, F_NOROW = 8, F_LIQ = 16;
  var FEE = 0.001425, TAX = 0.003, SLIP = 0.001, MAXHOLD = 60, MA = 20, HI = 20, DELAY = 5;

  /** shards：依日期由舊到新的分片物件陣列。回傳合併日期軸與逐檔 Float64Array（NaN＝無成交列）。 */
  function decode(shards) {
    var dates = [], off = [], i, s;
    for (i = 0; i < shards.length; i++) { off.push(dates.length); dates = dates.concat(shards[i].dates); }
    var D = dates.length, codes = {};
    shards.forEach(function (sh, si) {
      var sc = sh.scale;
      Object.keys(sh.codes).forEach(function (code) {
        var e = sh.codes[code], n = e.c.length, a = codes[code];
        if (!a) {
          a = codes[code] = { o: new Float64Array(D).fill(NaN), h: new Float64Array(D).fill(NaN), l: new Float64Array(D).fill(NaN),
            c: new Float64Array(D).fill(NaN), v: new Float64Array(D), t: new Float64Array(D), f: new Uint8Array(D).fill(F_NOROW) };
        }
        var c = 0, base = off[si] + e.i;
        for (var k = 0; k < n; k++) {
          c += e.c[k]; var d = base + k, f = e.f[k];
          a.f[d] = f; a.v[d] = e.v[k]; a.t[d] = e.t ? e.t[k] : 0;
          if (f & F_NOROW) continue;
          a.c[d] = c / sc; a.o[d] = (c + e.o[k]) / sc; a.h[d] = (c + e.h[k]) / sc; a.l[d] = (c + e.l[k]) / sc;
        }
      });
    });
    return { dates: dates, codes: codes };
  }

  function cond(a, D) {
    // 回傳 Uint8Array：收盤>MA20、MA20 上彎、收盤創前 20 日最高價新高；K 棒不足或缺值＝0
    var out = new Uint8Array(D), c = a.c, h = a.h, buf = [], sum = 0, prevMa = NaN, cnt = 0;
    var ring = new Float64Array(MA), rn = 0;
    var hh = new Float64Array(HI), hn = 0;
    var lastC = NaN;
    for (var d = 0; d < D; d++) {
      if (a.f[d] & F_NOROW) { continue; }       // 無成交列：沿用狀態、當日條件為 0
      var cl = c[d];
      // 先用「前 20 日」的最高價判斷，再把今天放進環形緩衝
      var hi = -Infinity;
      if (hn >= HI) for (var q = 0; q < HI; q++) if (hh[q] > hi) hi = hh[q];
      var ma = NaN;
      sum += cl - (cnt >= MA ? ring[cnt % MA] : 0); ring[cnt % MA] = cl; cnt++;
      if (cnt >= MA) ma = sum / MA;
      var ok = cnt >= MA && !isNaN(prevMa) && cl > ma && ma > prevMa && hn >= HI && cl > hi;
      out[d] = ok ? 1 : 0;
      prevMa = ma; hh[hn % HI] = h[d]; hn++;
    }
    return out;
  }

  function run(dec, startIdx) {
    var D = dec.dates.length, trades = 0, closed = 0, wins = 0, sumNet = 0, limitMiss = 0, anom = 0, sigs = 0;
    Object.keys(dec.codes).forEach(function (code) {
      if (code.indexOf('00') === 0) return;
      var a = dec.codes[code], cd = cond(a, D), t, busy = -1;
      for (t = startIdx + 1; t < D; t++) {
        if (!(cd[t] && !cd[t - 1])) continue;       // 邊緣觸發；startIdx 當天不產生訊號
        if (t < busy) continue;
        if ((a.f[t] & F_NOROW) || !(a.f[t] & F_LIQ)) continue;
        sigs++;
        var e = t + 1;
        while (e < D && (a.f[e] & F_NOROW) && e - t <= DELAY) e++;
        if (e >= D || (a.f[e] & F_NOROW)) continue;
        if (a.f[e] & F_UP) { limitMiss++; continue; }
        var entry = a.o[e], d = e, xi = -1, xr = NaN, pend = false, open = false;
        for (; ; d++) {
          if (d >= D) { open = true; break; }
          if (a.f[d] & F_NOROW) continue;
          if (pend) { if (a.f[d] & F_DN) continue; xi = d; xr = a.o[d]; break; }
          if (!cd[d] || d - e + 1 >= MAXHOLD) pend = true;
        }
        if (open) { busy = D; continue; }
        var bad = false;
        for (var z = e; z <= xi; z++) if (a.f[z] & F_ANOM) { bad = true; break; }
        busy = xi;
        if (bad) { anom++; continue; }
        var net = xr * (1 - SLIP) * (1 - FEE - TAX) / (entry * (1 + SLIP) * (1 + FEE)) - 1;
        trades++; closed++; sumNet += net; if (net > 0) wins++;
      }
    });
    return { signals: sigs, trades: trades, wins: wins, avgNet: closed ? sumNet / closed : 0, limitUpMiss: limitMiss, anomalyExcluded: anom };
  }

  /** 載入分片：Cache API 快取（同一檔不重載）＋進度事件。
   *  onProgress({loaded, total, file, fromCache, bytes})；base＝分片資料夾網址；years＝回測年數（另載 1 年暖機）。
   *  opts.fromYear：改成「從這一年起全載」（指定起訖日用；呼叫端自己把起始年減 1 當暖機）。
   *  上下半年切開的分片（bt_px_2026h1／h2）靠 manifest 的 year＋half 排序，這裡不用特別處理。
   *  在沒有 caches 的環境（node、無痕）自動退回一般 fetch，不會壞。 */
  /* 2026-12-06：資料檔抓到網頁（HTML）或 404 時，給看得懂的中文錯誤，不再丟出 Unexpected token '<' */
  function parseData(t, url) {
    var head = String(t || '').replace(/^\s+/, '').charAt(0);
    if (head === '<') throw new Error('回測資料檔讀取失敗：伺服器回傳的是網頁不是資料（' + String(url).replace(/^.*\//, '') + '），可能是資料尚未部署到這個網址，請稍後再試或回正式站使用。');
    try { return JSON.parse(t); } catch (e) { throw new Error('回測資料檔格式有誤（' + String(url).replace(/^.*\//, '') + '），請稍後再試。'); }
  }
  function loadManifest(base) {
    var url = base + 'bt_manifest.json';
    return fetch(url, { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error('回測資料檔讀取失敗（' + r.status + '）：bt_manifest.json，請稍後再試。');
      return r.text();
    }).then(function (t) { return parseData(t, url); });
  }
  function pickShards(man, years, fromYear) {
    var last = Math.max.apply(null, man.shards.map(function (s) { return s.year; }));
    var from = fromYear != null ? fromYear : last - years;
    return man.shards.filter(function (s) { return s.year >= from; }).sort(function (a, b) { return a.year - b.year || a.half - b.half; });
  }
  function loadFiles(base, man, want, onProgress) {
    var cacheName = 'tw-bt-v1';
    var open = (typeof caches !== 'undefined') ? caches.open(cacheName).catch(function () { return null; }) : Promise.resolve(null);
    return open.then(function (cache) {
      var done = 0;
      return Promise.all(want.map(function (s) {
        // 檔名不含版本，所以用「資料日＋大小」當快取鍵：每天重算後 raw_kb 或 dates 變了就會重載
        var url = base + s.file, key = url + '?v=' + man.asof + '-' + s.raw_kb;
        var hit = cache ? cache.match(key).catch(function () { return null; }) : Promise.resolve(null);
        return hit.then(function (res) {
          var cached = !!res;
          return (res ? Promise.resolve(res) : fetch(url).then(function (r) {
            if (!r.ok) throw new Error('回測資料檔讀取失敗（' + r.status + '）：' + s.file + '，請稍後再試。');
            if (!cache || /html/i.test(r.headers.get('content-type') || '')) return r;  // 網頁回應不進快取
            // 等 put 寫完再往下：不然頁面／Worker 一關，還沒寫完的快取就被丟掉（Actions 量測 5 年只命中 1／11）
            return cache.put(key, r.clone()).catch(function () { /* 快取失敗不影響載入 */ }).then(function () { return r; });
          })).then(function (r) { return r.text(); }).then(function (t) {
            done++; if (onProgress) onProgress({ loaded: done, total: want.length, file: s.file, fromCache: cached, bytes: t.length });
            return parseData(t, url);
          });
        });
      }));
    });
  }
  /** 基本面／籌碼面歷史面板（F 批）：needs＝BtCond.needs() 的資料集清單；每日型（inst／margin／val）依年份分片、跟技術面一樣只載 fromYear 之後，
   *  月營收與財報各一個檔。回傳 {parts:{inst:[…],margin:[…],rev:檔,fin:檔}, froms:{資料集: 最早日期}}。manifest 沒有該資料集就拒絕（不靜默略過）。 */
  function loadHist(base, man, needs, fromYear, onProgress) {
    var hm = man.hist || {}, want = [], plan = [];
    for (var i = 0; i < needs.length; i++) {
      var ds = needs[i];
      if (!hm[ds] || !hm[ds].shards || !hm[ds].shards.length) return Promise.reject(new Error('歷史面板（' + ds + '）尚未建置，不能回測'));
      var sh = hm[ds].shards.filter(function (s) { return !s.year || s.year >= fromYear; }).sort(function (a, b) { return a.year - b.year || a.half - b.half; });
      plan.push({ ds: ds, n: sh.length, from: hm[ds].from }); want = want.concat(sh);
    }
    return loadFiles(base, man, want, onProgress).then(function (files) {
      var parts = {}, froms = {}, k = 0;
      plan.forEach(function (pl) {
        var fs = files.slice(k, k + pl.n); k += pl.n; froms[pl.ds] = pl.from;
        if (pl.ds === 'inst' || pl.ds === 'margin' || pl.ds === 'val') parts[pl.ds] = fs; else parts[pl.ds] = fs[0];
      });
      return { parts: parts, froms: froms };
    });
  }
  function loadShards(base, years, onProgress, opts) {
    return loadManifest(base).then(function (man) {
      return loadFiles(base, man, pickShards(man, years, opts && opts.fromYear), onProgress);
    });
  }
  /** 0050 還原收盤（對比用）；缺檔回 null，不擋回測 */
  function loadBench(base) {
    return fetch(base + 'bt_bench.json').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
  }

  root.BtCore = { decode: decode, run: run, loadShards: loadShards, loadManifest: loadManifest, pickShards: pickShards, loadFiles: loadFiles, loadHist: loadHist, loadBench: loadBench };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.BtCore;
})(typeof self !== 'undefined' ? self : this);
