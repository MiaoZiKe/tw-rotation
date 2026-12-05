/* 一次完整的策略回測：條件（BtCond）→ 引擎（BtEngine）→ 前端要的整包結果（摘要、逐筆、每檔、淨值、回撤、對比 0050）。
 * 純函式、不碰 DOM／網路，所以 Web Worker 與 node（Actions 對帳、本機驗證）都跑同一份。
 * 摘要欄位名與 Python 的 backtest.summarize 相同（win_rate、annual、mdd、profit_factor、sample_note、worst5…），
 * 前端與預跑的 bt_presets.json 可以用同一套顯示程式。呼叫方式見 bt_engine.js 開頭的 README。 */
(function (root) {
  'use strict';
  var C = root.BtCond || (typeof require !== 'undefined' ? require('./bt_cond.js') : null);
  var BH = root.BtHist || (typeof require !== 'undefined' ? require('./bt_hist.js') : null);
  var E = root.BtEngine || (typeof require !== 'undefined' ? require('./bt_engine.js') : null);
  var HORIZONS = [1, 3, 5];

  function addYears(s, n) {            // 與 pandas DateOffset(years=n) 相同：2/29 往回退到 2/28
    var y = +s.slice(0, 4) + n, m = +s.slice(5, 7), d = +s.slice(8, 10), t = new Date(Date.UTC(y, m - 1, d));
    if (t.getUTCMonth() !== m - 1) t = new Date(Date.UTC(y, m, 0));
    return t.toISOString().slice(0, 10);
  }
  function dayDiff(a, b) { return Math.round((Date.parse(b) - Date.parse(a)) / 86400000); }

  /** 期間：{years:1|3|5}（預設 1）或 {start:'YYYY-MM-DD', end?:'YYYY-MM-DD'}；回傳實際 start／end（end 不晚於最後一個資料日） */
  function resolvePeriod(dates, period) {
    var last = dates[dates.length - 1], p = period || {}, end = p.end && p.end < last ? p.end : last, start;
    if (p.start) start = p.start; else start = addYears(end, -(p.years || 1));
    return { start: start, end: end, years: p.start ? null : (p.years || 1) };
  }

  function mddOf(eq, dates) {
    var peak = -Infinity, pk = 0, mdd = 0, tr = 0, pkAt = 0, i;
    for (i = 0; i < eq.length; i++) {
      if (eq[i] > peak) { peak = eq[i]; pk = i; }
      var dd = eq[i] / peak - 1;
      if (dd < mdd) { mdd = dd; tr = i; pkAt = pk; }
    }
    return { mdd: mdd, peak: eq.length ? dates[pkAt] : null, trough: eq.length ? dates[tr] : null };
  }

  /** 前後兩段分開看（規格 §6、批 5）：同一次回測依交易日切成前 2/3、後 1/3，各算勝率、累計、年化、最大回撤、交易數；
   *  不重跑、不找參數。交易以進場日歸段；後段淨值以前段最後一天為起點。與 Python backtest.split_segments 逐行對應（tests 對帳）。
   *  門檻：兩段年化差 > 20 個百分點亮警示；任一段不足 180 天不比較年化。 */
  var SPLIT_GAP = 0.20, SPLIT_MIN_DAYS = 180;
  var SPLIT_WARN = '前後兩段年化報酬相差超過 20 個百分點：這套規則的結果可能只靠特定盤勢，不宜只看整段平均';
  var SPLIT_SHORT = '期間太短（任一段不足 180 天），年化報酬不比較，只看累計報酬';
  function splitSegments(done, eq, sd, initial) {
    var n = eq.length, k = Math.floor(n * 2 / 3);
    if (n < 4 || k < 2 || n - k < 2) return null;
    var cut = sd[k];
    function mdd(a, b) { var peak = -Infinity, m = 0, i; for (i = a; i < b; i++) { if (eq[i] > peak) peak = eq[i]; var dd = eq[i] / peak - 1; if (dd < m) m = dd; } return m; }
    function seg(a, b, base, d0, d1, tr) {
      var days = dayDiff(d0, d1), nn = tr.length, wins = 0, sum = 0;
      tr.forEach(function (t) { if (t.net > 0) wins++; sum += t.net; });
      var last = eq[b - 1] / base;
      return { start: d0, end: d1, days: days, n_closed: nn, win_rate: nn >= 10 ? wins / nn : null, avg_ret: nn ? sum / nn : null,
        cum_ret: last - 1, annual: days >= SPLIT_MIN_DAYS ? Math.pow(last, 365 / days) - 1 : null, mdd: mdd(a, b) };
    }
    var a = seg(0, k, initial, sd[0], sd[k - 1], done.filter(function (t) { return t.entry_date < cut; }));
    var b = seg(k - 1, n, eq[k - 1], sd[k - 1], sd[n - 1], done.filter(function (t) { return t.entry_date >= cut; }));
    var comparable = a.annual !== null && b.annual !== null, gap = comparable ? Math.abs(a.annual - b.annual) : null, warn = comparable && gap > SPLIT_GAP;
    return { cut: cut, frac: [2, 3], first: a, second: b, comparable: comparable, gap: gap, warn: warn, thin: a.n_closed < 10 || b.n_closed < 10,
      note: warn ? SPLIT_WARN : (comparable ? '' : SPLIT_SHORT) };
  }

  /** bench：{dates, c}（0050 還原收盤）。回傳與 dates 對齊（缺的日子沿用前一日）的陣列；資料不足回 null */
  function alignBench(bench, dates) {
    if (!bench || !bench.dates || !bench.dates.length) return null;
    var idx = {}, i; bench.dates.forEach(function (d, k) { idx[d] = k; });
    var out = [], last = null;
    for (i = 0; i < dates.length; i++) {
      var k = idx[dates[i]]; if (k !== undefined) last = bench.c[k];
      out.push(last);
    }
    return out[0] === null ? null : out;
  }

  /**
   * dec：BtCore.decode() 的結果；spec：{conds:[{t,p,op,v,tf}]}；period：見 resolvePeriod；cfgIn：引擎設定（camelCase：
   * stop、take、maxPos、fixedDays、exitOnCond、maxHold、feeDiscount、slip…，不給＝預設）；bench：{dates,c}
   */
  function runStrategy(dec, spec, period, cfgIn, bench) {
    var chk = C.checkAll(spec && spec.conds);
    if (!chk.ok) return { ok: false, refused: chk.blocked.length ? '有條件不能回測：' + chk.blocked[0].reason : '至少要有一個條件', blocked: chk.blocked, status: chk.status };
    var dates = dec.dates, per = resolvePeriod(dates, period);
    var cfg = {}, k; for (k in (cfgIn || {})) cfg[k] = cfgIn[k];
    cfg.start = per.start; cfg.end = per.end;
    // 暖機：整份資料的第一天起算要滿 1 年才准用（指標要歷史）；資料是「從更早的年份開始載」時不會觸發
    var warm = cfgIn && cfgIn.dataFrom ? cfgIn.dataFrom : null;
    if (warm && warm > per.start) return { ok: false, refused: '資料自 ' + warm + ' 起才有，晚於回測起始日 ' + per.start + '，不能回測', period: per };
    if (per.start > dates[dates.length - 1]) return { ok: false, refused: '回測起始日晚於所有資料', period: per };
    // 基本面／籌碼面條件：資料集沒載入、或回測起始日早於資料起點（例如融資融券 2021-01 起）都拒絕，不靜默回傳
    var need = C.needs(spec.conds), miss = need.filter(function (ds) { return !dec.hist || !dec.hist.have[ds]; });
    if (miss.length) return { ok: false, refused: BH.DS_LABEL[miss[0]] + '的歷史面板沒有載入，不能回測', period: per };
    var cov = need.length ? BH.coverageRefusal(dec.hist, need, per.start) : null;
    if (cov) return { ok: false, refused: cov, period: per };
    var cc = C.compute(dec, spec.conds), r;
    try { r = E.runBacktest(dec, cc.cond, null, cfg); }
    catch (e) { return { ok: false, refused: String(e && e.message || e), period: per }; }
    var sd = r.dates, n = sd.length, eq = r.equity, i;
    var inPf = new Set(r.picked);
    var trades = r.trades.map(function (t) {
      return { code: t.code, signal_date: dates[t.signal_idx], entry_date: dates[t.entry_idx], exit_date: dates[t.exit_idx],
        entry_px: t.entry_px, exit_px: t.exit_px, entry_raw: t.entry_raw, exit_raw: t.exit_raw, gross: t.gross, net: t.net,
        fee: t.fee, tax: t.tax, slip: t.slip, hold_days: t.hold_days, reason: t.reason, status: t.status, mae: t.mae, mfe: t.mfe,
        in_portfolio: inPf.has(t) };
    });
    var s = r.summary;
    s.sample_note = s.n_closed < 10 ? '樣本不足' : (s.n_closed < 30 ? '樣本偏少，勝率不具代表性' : '');
    s.win_rate_raw = s.n_closed ? trades.filter(function (t) { return t.status === 'closed' && t.net > 0; }).length / s.n_closed : null;
    var days = n > 1 ? dayDiff(sd[0], sd[n - 1]) : 0;
    s.period_days = days;
    s.annual = n && days >= 180 ? Math.pow(eq[n - 1] / (cfg.initial || 100), 365 / days) - 1 : null;
    var m = mddOf(eq, sd); s.mdd_peak = m.peak; s.mdd_trough = m.trough;
    var done = trades.filter(function (t) { return t.status === 'closed'; });
    if (done.length) {
      var gs = 0, ns = 0, ms = 0; done.forEach(function (t) { gs += t.gross; ns += t.net; ms += t.mae; });
      s.avg_gross = gs / done.length; s.cost_drag = (gs - ns) / done.length; s.avg_mae = ms / done.length;
    }
    s.split = splitSegments(done, eq, sd, cfg.initial || 100);
    // 對比 0050（同期買進持有；缺值沿用前一日；與 Python summarize 的 bench_cum／bench_mdd／excess 同義）
    var ba = alignBench(bench, sd), bEq = null, bDd = null;
    if (ba && n > 1 && ba.every(function (x) { return x !== null; })) {
      bEq = ba.map(function (x) { return x / ba[0] * 100; });
      var bpeak = -Infinity; bDd = bEq.map(function (v) { if (v > bpeak) bpeak = v; return v / bpeak - 1; });
      s.bench_cum = ba[n - 1] / ba[0] - 1; s.bench_mdd = mddOf(bEq, sd).mdd; s.bench_annual = days >= 180 ? Math.pow(ba[n - 1] / ba[0], 365 / days) - 1 : null;
      s.excess = s.cum_ret - s.bench_cum;
    }
    // 最慘五筆（附同期大盤報酬，看是不是「大盤也在跌」）
    var bidx = {}; if (bench && bench.dates) bench.dates.forEach(function (d, j) { bidx[d] = j; });
    s.worst5 = done.slice().sort(function (x, y) { return x.net - y.net; }).slice(0, 5).map(function (t) {
      var a = bidx[t.entry_date], b = bidx[t.exit_date], mk = (a !== undefined && b !== undefined && bench.c[a]) ? bench.c[b] / bench.c[a] - 1 : null;
      return { code: t.code, entry_date: t.entry_date, exit_date: t.exit_date, net: t.net, reason: t.reason, market_ret: mk };
    });
    // 每檔進出場（點清單某檔用）
    var byCode = {};
    trades.forEach(function (t, j) {
      var b = byCode[t.code] || (byCode[t.code] = { n: 0, wins: 0, sum_net: 0, idx: [] });
      b.idx.push(j);
      if (t.status === 'closed') { b.n++; b.sum_net += t.net; if (t.net > 0) b.wins++; }
    });
    var dd = []; var pk = -Infinity; for (i = 0; i < n; i++) { if (eq[i] > pk) pk = eq[i]; dd.push(eq[i] / pk - 1); }
    return { ok: true, period: per, cfg: cfg, summary: s, trades: trades, byCode: byCode, worst5: s.worst5,
      series: { dates: sd, equity: eq, drawdown: dd, bench_equity: bEq, bench_drawdown: bDd },
      stats: r.stats, condInfo: cc.defined.map(function (c, j) { return { index: j, codes_defined: c }; }),
      notes: ['已含手續費、證交稅與滑價；訊號收盤後產生、隔日開盤成交；歷史模擬不代表未來，不構成投資建議。'] };
  }

  root.BtRun = { runStrategy: runStrategy, resolvePeriod: resolvePeriod, addYears: addYears, HORIZONS: HORIZONS };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.BtRun;
})(typeof self !== 'undefined' ? self : this);
