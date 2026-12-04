/* 回測引擎（JS，與 pipeline/compute/backtest.py 逐行對應）。
 * 輸入：decode() 的結果＋逐檔進出場條件（0/1 陣列）＋設定。輸出：逐筆交易、組合淨值、摘要。
 * 規則（與 Python 相同，改任何一邊都要同步並重跑 tests/test_backtest_parity.py）：
 *  訊號 t 日收盤→t+1 日開盤成交；邊緣觸發、期初已成立不追；漲停鎖死買不到；無成交列順延 ≤5 日；
 *  跌停鎖死賣不掉順延；停損停利同日先停損、跳空以開盤價；固定天數／最長持有；下市強制出場；
 *  還原異常日排除；組合等權最多 N 檔、同日依 20 日均成交值由大到小（同值依代號）。
 * 價格直接用分片整數 ÷ scale 的雙精度（不再另外取整），所以與 Python 吃同一批數字。 */
(function (root) {
  'use strict';
  var F_UP = 1, F_DN = 2, F_ANOM = 4, F_NOROW = 8, F_LIQ = 16, DELAY = 5;

  function netReturn(entryRaw, exitRaw, cfg) {
    var f = cfg.fee * cfg.feeDiscount, tax = cfg.tax, s = cfg.slip;
    var fillIn = entryRaw * (1 + s), fillOut = exitRaw * (1 - s);
    var units = 1.0 / (fillIn * (1 + f));
    var proceeds = units * fillOut * (1 - f - tax);
    return { gross: exitRaw / entryRaw - 1, net: proceeds - 1, fee: f + f * units * fillOut, tax: tax * units * fillOut,
      slip: units * (fillIn - entryRaw) + units * (exitRaw - fillOut), fillIn: fillIn, fillOut: fillOut };
  }

  function defaults(c) {
    var d = { start: null, end: null, fee: 0.001425, feeDiscount: 1.0, tax: 0.003, slip: 0.001, exitOnCond: true, fixedDays: null,
      stop: null, take: null, maxHold: 60, maxPos: 10, unlimitedWeight: 1 / 20, initial: 100.0 };
    for (var k in c) d[k] = c[k];
    if (d.maxPos !== null && (d.maxPos < 3 || d.maxPos > 30)) throw new Error('最多同時持有檔數可調範圍為 3～30');
    return d;
  }

  function simulateCode(code, a, cd, xc, cfg, t0, T, lastValid, delisted, stats) {
    var out = [], busy = -1, t, e, d;
    var prev = true;
    for (t = 0; t < T; t++) {
      var edge = cd[t] && !prev; prev = cd[t] === 1;
      if (t <= t0 || !edge) continue;
      if (t < busy) continue;
      if ((a.f[t] & F_NOROW) || !(a.f[t] & F_LIQ)) { stats.illiquid++; continue; }
      e = t + 1;
      while (e < T && (a.f[e] & F_NOROW) && e - t <= DELAY) e++;
      if (e >= T || (a.f[e] & F_NOROW)) { stats.no_fill_window++; continue; }
      if (a.f[e] & F_UP) { stats.limit_up_miss++; continue; }
      var entryRaw = a.o[e];
      var stopPx = cfg.stop ? entryRaw * (1 - cfg.stop) : null, takePx = cfg.take ? entryRaw * (1 + cfg.take) : null;
      var pend = null, exitIdx = -1, exitRaw = NaN, reason = '', status = 'closed';
      for (d = e; ; d++) {
        if (d >= T) break;
        if (d > lastValid && delisted) { exitIdx = lastValid; exitRaw = a.c[lastValid]; reason = 'delist'; break; }
        if (a.f[d] & F_NOROW) continue;
        var ldn = (a.f[d] & F_DN) !== 0;
        if (pend !== null) {
          if (ldn) continue;
          exitIdx = d; exitRaw = a.o[d]; reason = pend; break;
        }
        var hitStop = false, hitTake = false;
        if ((stopPx !== null || takePx !== null) && !ldn) {
          if (stopPx !== null && a.l[d] <= stopPx) hitStop = true;
          if (takePx !== null && a.h[d] >= takePx) hitTake = true;
        } else if (stopPx !== null && ldn && a.l[d] <= stopPx) pend = 'stop';
        if (hitStop) { exitIdx = d; exitRaw = (d > e && a.o[d] <= stopPx) ? a.o[d] : stopPx; reason = 'stop'; break; }
        if (hitTake) { exitIdx = d; exitRaw = (d > e && a.o[d] >= takePx) ? a.o[d] : takePx; reason = 'take'; break; }
        if (pend === null) {
          var held = d - e + 1;
          if (cfg.exitOnCond && xc[d]) pend = 'cond';
          else if (cfg.fixedDays && held >= cfg.fixedDays) pend = 'fixed';
          else if (cfg.maxHold && held >= cfg.maxHold) pend = 'maxhold';
        }
      }
      if (exitIdx < 0) { exitIdx = Math.min(lastValid, T - 1); exitRaw = a.c[exitIdx]; reason = 'open_end'; status = 'open'; }
      var bad = false, z;
      for (z = e; z <= exitIdx; z++) if (a.f[z] & F_ANOM) { bad = true; break; }
      if (bad) { stats.anomaly_excluded++; busy = exitIdx; continue; }
      var intraday = reason === 'stop' || reason === 'take' || reason === 'delist' || reason === 'open_end';
      var hiEnd = intraday ? exitIdx + 1 : exitIdx, lo = Infinity, hi = -Infinity;
      for (z = e; z < hiEnd; z++) if (!(a.f[z] & F_NOROW)) { if (a.l[z] < lo) lo = a.l[z]; if (a.h[z] > hi) hi = a.h[z]; }
      var r = netReturn(entryRaw, exitRaw, cfg);
      out.push({ code: code, signal_idx: t, entry_idx: e, exit_idx: exitIdx, entry_px: r.fillIn, exit_px: r.fillOut,
        entry_raw: entryRaw, exit_raw: exitRaw, reason: reason, status: status, hold_days: exitIdx - e,
        gross: r.gross, fee: r.fee, tax: r.tax, slip: r.slip, net: r.net,
        mae: lo === Infinity ? 0.0 : lo / entryRaw - 1, mfe: hi === -Infinity ? 0.0 : hi / entryRaw - 1,
        tv: a.t[t] * 1e6, intraday_exit: intraday });
      busy = exitIdx;
    }
    return out;
  }

  function median(v) { var s = v.slice().sort(function (x, y) { return x - y; }), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; }

  /** dec：decode() 結果；cond/xcond：{code: Uint8Array(D)}（xcond 缺＝用 ~cond）；回傳 {trades, picked, equity, summary, stats} */
  function runBacktest(dec, cond, xcond, cfgIn) {
    var cfg = defaults(cfgIn), dates = dec.dates, Dfull = dates.length, i;
    var t0 = -1; for (i = 0; i < Dfull; i++) if (dates[i] >= cfg.start) { t0 = i; break; }
    if (t0 < 0) throw new Error('回測起始日晚於所有資料');
    var t1 = Dfull; if (cfg.end) { t1 = 0; for (i = 0; i < Dfull; i++) if (dates[i] <= cfg.end) t1++; }
    if (t1 - t0 < 2) throw new Error('回測期間太短');
    var codes = Object.keys(dec.codes).sort(), stats = { illiquid: 0, no_fill_window: 0, limit_up_miss: 0, anomaly_excluded: 0 };
    var all = [];
    codes.forEach(function (code) {
      if (code.indexOf('00') === 0) return;
      var a = dec.codes[code], cd = cond[code]; if (!cd) return;
      var lastV = -1; for (i = Dfull - 1; i >= 0; i--) if (!(a.f[i] & F_NOROW)) { lastV = i; break; }
      if (lastV < 0) return;
      var delisted = lastV < Dfull - 1 - DELAY;
      var any = false; for (i = t0; i < t1; i++) if (cd[i]) { any = true; break; }
      if (!any) return;
      var xc = xcond && xcond[code] ? xcond[code] : null;
      if (!xc) { xc = new Uint8Array(Dfull); for (i = 0; i < Dfull; i++) xc[i] = cd[i] ? 0 : 1; }
      var sl = function (x) { return x.subarray ? x.subarray(0, t1) : x.slice(0, t1); };
      var view = { o: sl(a.o), h: sl(a.h), l: sl(a.l), c: sl(a.c), f: sl(a.f), t: sl(a.t) };
      var lvs = -1; for (i = t1 - 1; i >= 0; i--) if (!(a.f[i] & F_NOROW)) { lvs = i; break; }
      if (lvs < 0) return;
      all = all.concat(simulateCode(code, view, sl(cd), sl(xc), cfg, t0, t1, lvs, delisted, stats));
    });
    all.sort(function (x, y) { return x.entry_idx - y.entry_idx || (x.code < y.code ? -1 : x.code > y.code ? 1 : 0); });
    var pf = portfolio(all, dec, codes, cfg, t0, t1);
    stats.portfolio_skipped = all.length - pf.picked.length;
    return { trades: all, picked: pf.picked, equity: pf.eq, dates: dates.slice(t0, t1), stats: stats, summary: summarize(all, pf, cfg) };
  }

  function portfolio(trades, dec, codes, cfg, t0, t1) {
    var cidx = {}; codes.forEach(function (c, k) { cidx[c] = k; });
    var cc = {}; // 盯市用：停牌日沿用前一有效收盤
    codes.forEach(function (c) {
      var a = dec.codes[c], out = new Float64Array(t1), last = NaN;
      for (var d = 0; d < t1; d++) { if (!(a.f[d] & F_NOROW)) last = a.c[d]; out[d] = last; }
      cc[c] = out;
    });
    var byEntry = {}, exOpen = {}, exIntra = {};
    trades.forEach(function (tr, k) {
      (byEntry[tr.entry_idx] = byEntry[tr.entry_idx] || []).push(k);
      var m = tr.intraday_exit ? exIntra : exOpen; (m[tr.exit_idx] = m[tr.exit_idx] || []).push(k);
    });
    var fee = cfg.fee * cfg.feeDiscount, cash = cfg.initial, pos = new Map(), chosen = [], eq = [], inv = [];
    for (var d = t0; d < t1; d++) {
      (exOpen[d] || []).forEach(function (k) { var p = pos.get(k); if (p) { cash += p.alloc * (1 + trades[k].net); pos.delete(k); } });
      var cand = (byEntry[d] || []).slice().sort(function (x, y) { return trades[y].tv - trades[x].tv; });
      var sPrev = 0; pos.forEach(function (p) { sPrev += p.units * cc[p.code][Math.max(d - 1, 0)]; });
      var eqPrev = cash + sPrev;   // 與 Python「cash + sum(...)」同一個加法順序，位元相同
      for (var q = 0; q < cand.length; q++) {
        var k = cand[q];
        if (cfg.maxPos !== null && pos.size >= cfg.maxPos) break;
        var w = cfg.maxPos ? 1 / cfg.maxPos : cfg.unlimitedWeight, alloc = Math.min(w * eqPrev, cash);
        if (alloc <= 1e-9) continue;
        var tr = trades[k];
        pos.set(k, { code: tr.code, units: alloc / (tr.entry_px * (1 + fee)), alloc: alloc });
        cash -= alloc; chosen.push(k);
      }
      (exIntra[d] || []).forEach(function (k) {
        var p = pos.get(k);
        if (p && trades[k].status === 'closed') { cash += p.alloc * (1 + trades[k].net); pos.delete(k); }
      });
      var mv = 0; pos.forEach(function (p) { mv += p.units * cc[p.code][d]; });
      eq.push(cash + mv); inv.push(cash + mv ? mv / (cash + mv) : 0.0);
    }
    chosen.sort(function (x, y) { return x - y; });
    return { eq: eq, inv: inv, picked: chosen.map(function (k) { return trades[k]; }) };
  }

  function summarize(all, pf, cfg) {
    var done = all.filter(function (t) { return t.status === 'closed'; }), n = done.length, s = { n_closed: n,
      n_open: all.length - n, n_portfolio: pf.picked.length };
    if (n) {
      var r = done.map(function (t) { return t.net; }), w = r.filter(function (x) { return x > 0; }), l = r.filter(function (x) { return x <= 0; });
      var sum = function (v) { return v.reduce(function (a, b) { return a + b; }, 0); };
      s.win_rate = n >= 10 ? w.length / n : null; s.avg_ret = sum(r) / n; s.median_ret = median(r);
      s.payoff = w.length && l.length && sum(l) !== 0 ? (sum(w) / w.length) / Math.abs(sum(l) / l.length) : null;
      s.profit_factor = l.length && sum(l) !== 0 ? sum(w) / Math.abs(sum(l)) : null;
      s.avg_hold = sum(done.map(function (t) { return t.hold_days; })) / n;
    }
    var eq = pf.eq; if (eq.length) {
      s.cum_ret = eq[eq.length - 1] / cfg.initial - 1;
      var peak = -Infinity, mdd = 0; eq.forEach(function (v) { if (v > peak) peak = v; var dd = v / peak - 1; if (dd < mdd) mdd = dd; });
      s.mdd = mdd; s.utilization = pf.inv.reduce(function (a, b) { return a + b; }, 0) / pf.inv.length;
    }
    return s;
  }

  root.BtEngine = { runBacktest: runBacktest, netReturn: netReturn };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.BtEngine;
})(typeof self !== 'undefined' ? self : this);
