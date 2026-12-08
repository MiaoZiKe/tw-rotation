/* ============================ 給前端的使用說明（README） ============================
 * 檔案：bt_api.js（主執行緒入口）→ bt_worker.js（Worker）→ bt_core.js 載入解碼、bt_cond.js 條件、bt_engine.js 引擎、bt_run.js 組結果。
 * 前端只需要載入 site/bt/bt_api.js（用 <script src>）；其餘由 Worker importScripts。
 *
 *   TwBt.run({ spec, period, cfg }, { onProgress }) → Promise<result>
 *     spec   ＝ { conds: [ { t, p:{參數}, op, v, tf } ... ] }   與 site/strategy_params.js 的條件物件同形（所有條件 AND）
 *              t：ma_pos ma_align ma_cross k_level kd_cross rsi rsi_cross macd macd_cross boll vol_ratio ret_n vola new_high bias（技術面 15 種）
 *              t:'f'（F 批，基本面／籌碼面；{t:'f', f:欄位代號, op, v}，布林型 eps_pos／rec 用 op '>=' v 1）可回測的欄位 f：
 *                籌碼 bd td fd ftd（法人連買天數）mg5（融資 5 日變化 %）ssr（券資比 %）sbal（融券餘額 張）r5（股價 5 日漲跌 %）
 *                基本面 ry rs rec rm（月營收年增／連續年增月數／創高／月增）gm eps_pos debt roe（財報）。資料與可用日規則見 bt_hist.js 開頭。
 *                不能回測（TwBt.check 反灰附原因）：big bw bigw b400 b400w（集保）n7 nr bb（新聞重訊）conf confd（法說）thh thu（題材）npun ntc pepct；pe pb dy dv exd 自 G 批起可回測（本站自算，資料集 val）
 *              含 t:'f' 時 Worker 會依條件按需載入歷史面板（bt_manifest.json 的 hist）；回測起始日早於該資料起點（融資融券 2021-01）一律拒絕
 *              tf：'D' 日（預設）／'W' 週／'M' 月／'Q' 季／'Y' 年（只用已收完的 K 棒）；'H1'、'H4' 反灰
 *              op／v：數值型條件（k_level rsi vol_ratio ret_n vola bias）的比較與門檻
 *     period ＝ { years: 1 | 3 | 5 }（預設 1）或 { start:'YYYY-MM-DD', end:'YYYY-MM-DD' }（end 可省略＝最新）
 *     cfg    ＝ 進出場與成本（全可省略）：exitOnCond（條件轉不成立隔日開盤出，預設 true）、fixedDays、stop／take（0.08＝8%）、
 *              maxHold（預設 60）、maxPos（同時持有檔數 3～30，預設 10；null＝不限）、feeDiscount（6 折填 0.6）、slip（預設 0.001）
 *     onProgress ＝ function({loaded,total,file,fromCache,bytes})，載入分片時每片一次
 *   TwBt.check(conds) → Promise<{ok, status:[{ok,reason}], blocked:[{index,reason}]}>：哪些條件要反灰、原因（不載資料，很快）
 *
 * 結果 result：
 *   result.ok === false → result.refused 是要顯示給使用者的原因（條件不能回測、資料不夠暖機、期間太短…），其餘欄位沒有
 *   result.summary：{ win_rate（樣本<10 為 null）, win_rate_raw, n_closed（勝率的樣本數，一定要並排顯示）, sample_note（'樣本不足'｜'樣本偏少…'｜''）,
 *                    annual（期間<180 天為 null）, cum_ret, mdd, mdd_peak, mdd_trough, profit_factor, payoff, avg_ret, median_ret,
 *                    avg_hold, avg_mae, avg_gross, cost_drag（每筆平均被成本吃掉多少）, n_open, n_portfolio（實際進組合的筆數）, utilization,
 *                    bench_cum／bench_annual／bench_mdd／excess（對比 0050 還原價買進持有；缺資料時沒有這幾欄）, period_days, worst5[] }
 *   result.trades[]：逐筆（全部訊號，不受持股上限影響）{ code, signal_date, entry_date, exit_date, entry_px, exit_px（含滑價）, gross, net（已扣成本）,
 *                    hold_days, reason（cond｜stop｜take｜fixed｜maxhold｜delist｜open_end）, status（closed｜open）, mae, mfe, in_portfolio }
 *   result.byCode：{ 代號: { n, wins, sum_net, idx:[trades 的索引] } }  → 點清單某檔看進出場
 *   result.series：{ dates, equity（起始 100）, drawdown（≤0 的比例）, bench_equity, bench_drawdown }（淨值與回撤，K 線下方回撤圖用）
 *   result.stats／condInfo／timing／period／notes：排除筆數（漲停買不到、還原異常…）、每個條件有幾檔股票算得出來（0＝K 棒不足）、耗時、實際起訖、固定提醒文字
 * 規則與成本（紅線）：訊號收盤後產生、隔日開盤成交；手續費 0.1425%×折數、證交稅 0.3%、滑價單邊 0.1%；勝率一律與賺賠比、獲利因子、MDD、樣本數並列。
 * 改這個檔或 bt_cond.js，要同步改 pipeline/compute/backtest.py／bt_cond.py 並跑 tests/test_backtest_parity.py。
 * ====================================================================================== */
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
