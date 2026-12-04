/* 回測用「技術面條件」逐日向量化（網頁端自己算，使用者改參數不必回 Python）。
 * 對應 site/strategy_params.js 的 TYPES（15 種技術面條件），每個條件 {t, p:{參數}, op, v, tf}，所有條件 AND。
 *
 * 口徑（Python 對應實作：pipeline/compute/bt_cond.py，tests/test_backtest_parity.py 逐格、逐筆對帳）：
 *  - 指標公式與 site/chart.js 的 KInd 逐行相同：SMA 滾動和、EMA 以第一根當種子、RSI 用 Wilder（前 n 筆簡單平均起頭）、
 *    KD 9,3,3 初始 50（高低相同 RSV＝50）、MACD 稱 DIF／MACD／OSC、布林用母體標準差。
 *  - 週期 tf：D 日／W 週（週一～週日）／M 月／Q 季／Y 年。非日 K 只用「已收完」的 K 棒：值只在該期最後一個交易日收盤後出現，
 *    之後沿用到下一根收完為止；資料最後一天若那一期還沒走完（週：不是週五；月／季／年：不是期末）那根不存在。
 *    該期整段沒有成交列的股票不產生 K 棒；週／月／季／年 K 的高低＝期內最高／最低、量＝期內加總、收＝期內最後有效收盤。
 *  - 參數裡的「近 k 日內」「N 日」一律是「該週期的 K 棒根數」（週線的 k＝週）。
 *  - K 棒不足、停牌日、指標算不出來一律是「不成立」，不補值、不當作通過。
 *  - 當天沒有成交列的股票條件一律 0（引擎的邊緣觸發因此在復牌後會重新觸發，與 Python 一致）。
 * 基本面／籌碼面條件（t:'f'，F 批）：{t:'f', f:欄位代號, op, v}，歷史面板與可用日規則見 bt_hist.js；r5（股價 5 日漲跌）直接換成技術面 ret_n(5)。
 *   條件要用的歷史資料集（inst／margin／rev／fin）由 needs() 回報，沒載入或回測起始日早於資料起點引擎一律拒絕，不當作通過。
 * 做不到（反灰）：1 小時／4 小時週期（資料湖只有約兩個月的 60 分 K，不夠回測）；集保大戶、新聞重訊、法說會、處置注意、題材熱度、估值股利、除權息（原因見 bt_hist.js GRAY）。 */
(function (root) {
  'use strict';
  var BH = root.BtHist || (typeof require !== 'undefined' ? require('./bt_hist.js') : null);
  var F_NOROW = 8;
  var TECH = ['ma_pos', 'ma_align', 'ma_cross', 'k_level', 'kd_cross', 'rsi', 'rsi_cross', 'macd', 'macd_cross', 'boll', 'vol_ratio', 'ret_n', 'vola', 'new_high', 'bias'];
  var PPY = { D: 252, W: 52, M: 12, Q: 4, Y: 1 };
  /* 參數預設值（同 strategy_params.js 的 T_()；前端傳進來通常已填滿，這裡只是缺值時的保險） */
  var DEF = {
    ma_pos: { dir: 'above', n: 20 }, ma_align: { dir: 'bull', ns: [5, 20, 60] }, ma_cross: { a: 5, dir: 'golden', b: 20, k: 5 },
    k_level: { n: 9, m1: 3, m2: 3 }, kd_cross: { n: 9, m1: 3, m2: 3, k: 3, kx: 100 }, rsi: { n: 14 },
    rsi_cross: { a: 6, dir: 'golden', b: 12, k: 3 }, macd: { f: 12, s: 26, g: 9, mode: 'osc_pos', k: 3 },
    macd_cross: { f: 12, s: 26, g: 9, k: 3 }, boll: { n: 20, k: 2, mode: 'up' }, vol_ratio: { n: 5 }, ret_n: { n: 20 },
    vola: { n: 60 }, new_high: { n: 60 }, bias: { n: 20 }
  };
  var NUMERIC = { k_level: 1, rsi: 1, vol_ratio: 1, ret_n: 1, vola: 1, bias: 1 };
  var OPS = { '>=': function (a, b) { return a >= b; }, '<=': function (a, b) { return a <= b; }, '>': function (a, b) { return a > b; }, '<': function (a, b) { return a < b; } };

  /* ---------------- 週期工具 ---------------- */
  function ymd(s) { return [+s.slice(0, 4), +s.slice(5, 7), +s.slice(8, 10)]; }
  function dayNum(s) { var p = ymd(s); return Math.floor(Date.UTC(p[0], p[1] - 1, p[2]) / 86400000); }
  function periodKey(s, tf) {
    var p = ymd(s);
    if (tf === 'W') return Math.floor((dayNum(s) + 3) / 7);       // 1970-01-01 是週四，+3 後以週一為一週的開頭
    if (tf === 'M') return p[0] * 12 + p[1] - 1;
    if (tf === 'Q') return p[0] * 4 + Math.floor((p[1] - 1) / 3);
    return p[0];
  }
  var maskCache = {};
  /** 該交易日是否為該期（週／月／季／年）在日期軸上的最後一個交易日；軸上最後一天要真的走完那一期才算 */
  function completionMask(dates, tf) {
    var ck = tf + '|' + dates.length + '|' + dates[0] + '|' + dates[dates.length - 1];
    if (maskCache[ck]) return maskCache[ck];
    var D = dates.length, m = new Uint8Array(D), i;
    for (i = 0; i < D - 1; i++) m[i] = periodKey(dates[i], tf) !== periodKey(dates[i + 1], tf) ? 1 : 0;
    if (D) {
      var s = dates[D - 1], p = ymd(s), monthEnd = new Date(Date.UTC(p[0], p[1] - 1, p[2] + 1)).getUTCDate() === 1;
      if (tf === 'W') m[D - 1] = new Date(Date.UTC(p[0], p[1] - 1, p[2])).getUTCDay() === 5 ? 1 : 0;
      else if (tf === 'M') m[D - 1] = monthEnd ? 1 : 0;
      else if (tf === 'Q') m[D - 1] = monthEnd && p[1] % 3 === 0 ? 1 : 0;
      else m[D - 1] = p[1] === 12 && p[2] === 31 ? 1 : 0;
    }
    return (maskCache[ck] = m);
  }

  /** 一檔的 K 棒序列（只含已收完的）：{n, c, h, l, v, ci}；ci＝該根在日期軸上的位置（日 K＝該日、其他＝收完那一天） */
  function buildBars(a, D, tf, mask) {
    var c = [], h = [], l = [], v = [], ci = [], d;
    if (tf === 'D') {
      for (d = 0; d < D; d++) {
        if (a.f[d] & F_NOROW) continue;
        c.push(a.c[d]); h.push(a.h[d]); l.push(a.l[d]); v.push(a.v[d]); ci.push(d);
      }
    } else {
      var has = false, hh = 0, ll = 0, vv = 0, cc = 0;
      for (d = 0; d < D; d++) {
        if (!(a.f[d] & F_NOROW)) {
          if (!has) { has = true; hh = a.h[d]; ll = a.l[d]; vv = 0; }
          else { if (a.h[d] > hh) hh = a.h[d]; if (a.l[d] < ll) ll = a.l[d]; }
          vv += a.v[d]; cc = a.c[d];
        }
        if (mask[d]) {
          if (has) { c.push(cc); h.push(hh); l.push(ll); v.push(vv); ci.push(d); }
          has = false;
        }
      }
    }
    return { n: c.length, c: Float64Array.from(c), h: Float64Array.from(h), l: Float64Array.from(l), v: Float64Array.from(v), ci: ci };
  }

  /* ---------------- 指標（與 site/chart.js KInd 同公式；缺值＝NaN） ---------------- */
  function sma(a, n) {
    var L = a.length, o = new Float64Array(L).fill(NaN), s = 0;
    for (var i = 0; i < L; i++) { s += a[i]; if (i >= n) s -= a[i - n]; if (i >= n - 1) o[i] = s / n; }
    return o;
  }
  function ema(a, n) {
    var L = a.length, o = new Float64Array(L).fill(NaN), k = 2 / (n + 1), e = null;
    for (var i = 0; i < L; i++) { e = e === null ? a[i] : a[i] * k + e * (1 - k); o[i] = e; }
    return o;
  }
  function macd(c, f, s, g) {
    var ef = ema(c, f), es = ema(c, s), L = c.length, dif = new Float64Array(L), osc = new Float64Array(L), i;
    for (i = 0; i < L; i++) dif[i] = ef[i] - es[i];
    var dea = ema(dif, g);
    for (i = 0; i < L; i++) osc[i] = dif[i] - dea[i];
    return { dif: dif, dea: dea, osc: osc };
  }
  function rsi(c, n) {
    var L = c.length, o = new Float64Array(L).fill(NaN), g = 0, l = 0;
    for (var i = 1; i < L; i++) {
      var d = c[i] - c[i - 1], up = Math.max(d, 0), dn = Math.max(-d, 0);
      if (i <= n) {
        g += up; l += dn;
        if (i === n) { g /= n; l /= n; o[i] = (l === 0 && g === 0) ? NaN : l === 0 ? 100 : 100 - 100 / (1 + g / l); }
      } else { g = (g * (n - 1) + up) / n; l = (l * (n - 1) + dn) / n; o[i] = l === 0 ? 100 : 100 - 100 / (1 + g / l); }
    }
    return o;
  }
  function kd(h, l, c, n, m1, m2) {
    var L = c.length, K = new Float64Array(L).fill(NaN), D = new Float64Array(L).fill(NaN), k = 50, d = 50;
    for (var i = 0; i < L; i++) {
      if (i < n - 1) continue;
      var hh = -Infinity, ll = Infinity;
      for (var j = i - n + 1; j <= i; j++) { hh = Math.max(hh, h[j]); ll = Math.min(ll, l[j]); }
      var rsv = hh === ll ? 50 : (c[i] - ll) / (hh - ll) * 100;
      k = k * (m1 - 1) / m1 + rsv / m1; d = d * (m2 - 1) / m2 + k / m2;
      K[i] = k; D[i] = d;
    }
    return { k: K, d: D };
  }
  function boll(c, n, kk) {
    var L = c.length, m = sma(c, n), up = new Float64Array(L).fill(NaN), lo = new Float64Array(L).fill(NaN);
    for (var i = 0; i < L; i++) {
      if (isNaN(m[i])) continue;
      var s = 0; for (var j = i - n + 1; j <= i; j++) { var x = c[j] - m[i]; s += x * x; }
      var sd = Math.sqrt(s / n); up[i] = m[i] + kk * sd; lo[i] = m[i] - kk * sd;
    }
    return { up: up, low: lo };
  }

  /* ---------------- 條件（bar 層級；回傳 Int8Array：-1 算不出來、0 不成立、1 成立） ---------------- */
  function within(i, k, test) { for (var j = 0; j < k; j++) { var x = i - j; if (x >= 1 && test(x)) return true; } return false; }
  function num(x) { return !isNaN(x); }

  function barState(cond, B, memo, tf) {
    var t = cond.t, p = cond.p, n = B.n, o = new Int8Array(n).fill(-1), i, c = B.c;
    var get = function (key, fn) { return key in memo ? memo[key] : (memo[key] = fn()); };
    var S = function (m) { return get('s' + m, function () { return sma(c, m); }); };
    var cmp = OPS[cond.op || '>='], v = Number(cond.v);
    if (t === 'ma_pos') {
      var m = S(p.n);
      for (i = 0; i < n; i++) if (num(m[i])) o[i] = (p.dir === 'below' ? c[i] < m[i] : c[i] > m[i]) ? 1 : 0;
    } else if (t === 'ma_align') {
      var ns = p.ns.slice().sort(function (x, y) { return x - y; }), ms = ns.map(S);
      for (i = 0; i < n; i++) {
        var all = true, pass = true, q;
        for (q = 0; q < ms.length; q++) if (!num(ms[q][i])) all = false;
        if (!all) continue;
        for (q = 1; q < ms.length; q++) { if (p.dir === 'bear' ? !(ms[q - 1][i] < ms[q][i]) : !(ms[q - 1][i] > ms[q][i])) pass = false; }
        o[i] = pass ? 1 : 0;
      }
    } else if (t === 'ma_cross') {
      if (p.a === p.b) return o;
      var A = S(p.a), Bm = S(p.b);
      for (i = 0; i < n; i++) {
        if (!num(A[i]) || !num(Bm[i])) continue;
        o[i] = within(i, p.k, function (x) {
          if (!num(A[x - 1]) || !num(Bm[x - 1])) return false;
          var d0 = A[x - 1] - Bm[x - 1], d1 = A[x] - Bm[x];
          return p.dir === 'dead' ? d0 >= 0 && d1 < 0 : d0 <= 0 && d1 > 0;
        }) ? 1 : 0;
      }
    } else if (t === 'k_level' || t === 'kd_cross') {
      var kk = get('kd' + p.n + ',' + p.m1 + ',' + p.m2, function () { return kd(B.h, B.l, c, p.n, p.m1, p.m2); }), K = kk.k, D = kk.d;
      for (i = 0; i < n; i++) {
        if (!num(K[i]) || !num(D[i])) continue;
        if (t === 'k_level') o[i] = cmp(K[i], v) ? 1 : 0;
        else o[i] = within(i, p.k, function (x) { return num(K[x - 1]) && num(D[x - 1]) && K[x - 1] <= D[x - 1] && K[x] > D[x] && (p.kx >= 100 || K[x] < p.kx); }) ? 1 : 0;
      }
    } else if (t === 'rsi') {
      var r = get('r' + p.n, function () { return rsi(c, p.n); });
      for (i = 0; i < n; i++) if (num(r[i])) o[i] = cmp(r[i], v) ? 1 : 0;
    } else if (t === 'rsi_cross') {
      if (p.a === p.b || p.a > p.b) return o;
      var RA = get('r' + p.a, function () { return rsi(c, p.a); }), RB = get('r' + p.b, function () { return rsi(c, p.b); });
      for (i = 0; i < n; i++) {
        if (!num(RA[i]) || !num(RB[i])) continue;
        o[i] = within(i, p.k, function (x) {
          if (!num(RA[x - 1]) || !num(RB[x - 1]) || !num(RA[x]) || !num(RB[x])) return false;
          var d0 = RA[x - 1] - RB[x - 1], d1 = RA[x] - RB[x];
          return p.dir === 'dead' ? d0 >= 0 && d1 < 0 : d0 <= 0 && d1 > 0;
        }) ? 1 : 0;
      }
    } else if (t === 'macd' || t === 'macd_cross') {
      if (p.f >= p.s) return o;
      var M = get('m' + p.f + ',' + p.s + ',' + p.g, function () { return macd(c, p.f, p.s, p.g); }), OS = M.osc, DF = M.dif, DE = M.dea;
      var mode = t === 'macd_cross' ? 'dif_up' : p.mode;
      for (i = 0; i < n; i++) {
        var ok;
        if (mode === 'osc_pos') ok = OS[i] > 0;
        else if (mode === 'osc_neg') ok = OS[i] < 0;
        else if (mode === 'osc_flip') ok = within(i, p.k, function (x) { return OS[x - 1] <= 0 && OS[x] > 0; });
        else if (mode === 'dif_dn') ok = within(i, p.k, function (x) { return DF[x - 1] >= DE[x - 1] && DF[x] < DE[x]; });
        else ok = within(i, p.k, function (x) { return DF[x - 1] <= DE[x - 1] && DF[x] > DE[x]; });
        o[i] = ok ? 1 : 0;
      }
    } else if (t === 'boll') {
      var bb = get('b' + p.n + ',' + p.k, function () { return boll(c, p.n, p.k); });
      for (i = 0; i < n; i++) if (num(bb.up[i]) && num(bb.low[i])) o[i] = (p.mode === 'down' ? c[i] < bb.low[i] : c[i] > bb.up[i]) ? 1 : 0;
    } else if (t === 'vol_ratio') {
      for (i = p.n - 1; i < n; i++) {
        var s = 0; for (var q2 = i - p.n + 1; q2 <= i; q2++) s += B.v[q2];
        var mm = s / p.n; if (!(mm > 0)) continue;
        o[i] = cmp(B.v[i] / mm, v) ? 1 : 0;
      }
    } else if (t === 'ret_n') {
      for (i = p.n; i < n; i++) { if (!c[i - p.n]) continue; o[i] = cmp((c[i] / c[i - p.n] - 1) * 100, v) ? 1 : 0; }
    } else if (t === 'vola') {
      if (p.n < 2) return o;
      var sq = Math.sqrt(PPY[tf] || 252);
      for (i = p.n; i < n; i++) {
        var rr = [], z, sum = 0;
        for (z = i - p.n + 1; z <= i; z++) rr.push(c[z] / c[z - 1] - 1);
        for (z = 0; z < rr.length; z++) sum += rr[z];
        var mean = sum / rr.length, ss = 0;
        for (z = 0; z < rr.length; z++) { var dd = rr[z] - mean; ss += dd * dd; }
        o[i] = cmp(Math.sqrt(ss / (rr.length - 1)) * sq * 100, v) ? 1 : 0;
      }
    } else if (t === 'new_high') {
      for (i = p.n - 1; i < n; i++) {
        var hi = -Infinity; for (var q3 = i - p.n + 1; q3 <= i; q3++) if (c[q3] > hi) hi = c[q3];
        o[i] = c[i] >= hi ? 1 : 0;
      }
    } else if (t === 'bias') {
      var mb = S(p.n);
      for (i = 0; i < n; i++) { if (!num(mb[i]) || !mb[i]) continue; o[i] = cmp((c[i] / mb[i] - 1) * 100, v) ? 1 : 0; }
    }
    return o;
  }

  /* ---------------- 規格整理與檢查 ---------------- */
  function normalize(cond) {
    var t = cond.t, d = DEF[t] || {}, p = {}, k;
    if (t === 'f') {
      // r5（股價 5 日漲跌）本質是技術面的 ret_n(5)，直接換成技術面條件算，不另寫第二套
      if (cond.f === 'r5') return { t: 'ret_n', p: { n: 5 }, tf: 'D', op: cond.op || '>=', v: cond.v };
      return { t: 'f', f: cond.f, p: {}, tf: 'D', op: cond.op || '>=', v: cond.v };
    }
    for (k in d) p[k] = Array.isArray(d[k]) ? d[k].slice() : d[k];
    for (k in (cond.p || {})) p[k] = cond.p[k];
    var out = { t: t, p: p, tf: cond.tf || 'D' };
    if (NUMERIC[t]) { out.op = cond.op || '>='; out.v = cond.v; }
    return out;
  }
  /** 這個條件能不能回測？回傳 {ok, reason}；反灰時 reason 是要給使用者看的原因 */
  function check(cond) {
    var t = cond && cond.t;
    if (t === 'f') return BH.check(cond);
    if (TECH.indexOf(t) < 0) return { ok: false, reason: '這個條件不支援回測' };
    var tf = cond.tf || 'D', c = normalize(cond), p = c.p;
    if (tf === 'H1' || tf === 'H4') return { ok: false, reason: '1 小時、4 小時週期只有約兩個月的資料，不足以回測，請改用日以上週期' };
    if (!PPY[tf]) return { ok: false, reason: '不支援的週期：' + tf };
    if (t === 'ma_cross' && p.a === p.b) return { ok: false, reason: '兩條均線的週期不能一樣' };
    if ((t === 'macd' || t === 'macd_cross') && p.f >= p.s) return { ok: false, reason: '快線週期要小於慢線週期' };
    if (t === 'rsi_cross' && (p.a === p.b || p.a > p.b)) return { ok: false, reason: '短 RSI 的週期要小於長 RSI' };
    if (NUMERIC[t] && !isFinite(Number(c.v))) return { ok: false, reason: '請填入門檻數值' };
    return { ok: true, reason: '' };
  }
  /** 整組條件的檢查；blocked 非空代表不能回測 */
  function checkAll(conds) {
    var st = (conds || []).map(check), blocked = [];
    st.forEach(function (s, i) { if (!s.ok) blocked.push({ index: i, reason: s.reason }); });
    return { status: st, blocked: blocked, ok: blocked.length === 0 && (conds || []).length > 0 };
  }

  /** 這組條件要載入哪些歷史資料集（字母順序）；r5 與技術面條件不需要 */
  function needs(conds) {
    var o = {};
    (conds || []).forEach(function (c) { if (c && c.t === 'f' && BH.FIELD_DS[c.f]) o[BH.FIELD_DS[c.f]] = 1; });
    return Object.keys(o).sort();
  }

  /** dec＝BtCore.decode() 的結果（含基本面／籌碼面條件時要先掛上 dec.hist＝BtHist.attach(...)）；回傳 {cond:{code:Uint8Array(D)}, defined:[每個條件有幾檔股票曾經算得出來]} */
  function compute(dec, conds) {
    var chk = checkAll(conds);
    if (!chk.ok) throw new Error(chk.blocked.length ? '有條件不能回測：' + chk.blocked[0].reason : '至少要有一個條件');
    var cs = conds.map(normalize), D = dec.dates.length, masks = {}, cond = {}, defined = cs.map(function () { return 0; });
    needs(cs).forEach(function (ds) {
      if (!dec.hist || !dec.hist.have[ds]) throw new Error(BH.DS_LABEL[ds] + '的歷史面板沒有載入，不能回測');
    });
    cs.forEach(function (c) { if (c.tf !== 'D' && !masks[c.tf]) masks[c.tf] = completionMask(dec.dates, c.tf); });
    Object.keys(dec.codes).forEach(function (code) {
      var a = dec.codes[code], res = new Uint8Array(D), bars = {}, memos = {}, states = [], ci;
      cs.forEach(function (c, k) {
        var tf = c.tf;
        if (c.t === 'f') {
          var fs = BH.fState(dec.hist, c, code, a), any0 = false;
          for (var z = 0; z < D; z++) if (fs[z] >= 0) { any0 = true; break; }
          if (any0) defined[k]++;
          states.push(fs);
          return;
        }
        if (!bars[tf]) { bars[tf] = buildBars(a, D, tf, masks[tf]); memos[tf] = {}; }
        var B = bars[tf], st = barState(c, B, memos[tf], tf), axis = new Int8Array(D).fill(-1), i, any = false;
        for (i = 0; i < B.n; i++) {
          if (st[i] >= 0) any = true;
          if (tf === 'D') axis[B.ci[i]] = st[i];
          else { var to = i + 1 < B.n ? B.ci[i + 1] : D; for (ci = B.ci[i]; ci < to; ci++) axis[ci] = st[i]; }
        }
        if (any) defined[k]++;
        states.push(axis);
      });
      for (var d = 0; d < D; d++) {
        if (a.f[d] & F_NOROW) continue;
        var ok = 1;
        for (var k2 = 0; k2 < states.length; k2++) if (states[k2][d] !== 1) { ok = 0; break; }
        res[d] = ok;
      }
      cond[code] = res;
    });
    return { cond: cond, defined: defined };
  }

  root.BtCond = { TECH: TECH, DEF: DEF, check: check, checkAll: checkAll, compute: compute, normalize: normalize, needs: needs,
    _sma: sma, _ema: ema, _rsi: rsi, _kd: kd, _macd: macd, _boll: boll };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.BtCond;
})(typeof self !== 'undefined' ? self : this);
