/* 回測用「基本面／籌碼面」歷史面板的網頁端（Worker／node 共用）。Python 對應實作：pipeline/compute/bt_hist.py（逐行對應，
 * tests/test_backtest_hist.py 逐格、逐筆對帳）。改任何一邊都要同步並重跑對帳。
 *
 * 資料與可用日（口徑全文在 bt_hist.py 開頭）：每筆月營收／季報都帶「法定可用日」（月營收次月 10 日、季報 5/15、8/14、11/14、隔年 3/31，
 * 實際公告日較晚時取較晚者）。t 日只看得到「可用日 ≤ t」的資料；可用日當天就能用、前一天不行。三大法人與融資融券是盤後公布的當日資料，
 * 訊號在收盤後產生、隔日開盤成交，所以當日資料可以用。
 * 重的推導（月營收連續年增／創高、近四季合計、ROE…）都在 Python 預先算好，這裡只做「查 as-of 那一列＋比門檻」與連買天數、融資變化這類逐日運算。
 * 自算估值與除權息（pe／pb／dy／dv／exd，G 批）由 Python 逐日預先算好成 bt_val 分片（價格要用未還原收盤），這裡只查值。
 * 反灰（不能回測）的欄位與原因在 GRAY：集保大戶、新聞重訊、法說、處置注意、題材熱度、本益比歷史位置。 */
(function (root) {
  'use strict';
  var F_NOROW = 8, MG_N = 5, MG_MIN = 100;
  var OPS = { '>=': function (a, b) { return a >= b; }, '<=': function (a, b) { return a <= b; }, '>': function (a, b) { return a > b; }, '<': function (a, b) { return a < b; } };
  var FIELD_DS = { bd: 'inst', td: 'inst', fd: 'inst', ftd: 'inst', mg5: 'margin', ssr: 'margin', sbal: 'margin', ry: 'rev', rs: 'rev', rec: 'rev', rm: 'rev', gm: 'fin', eps_pos: 'fin', debt: 'fin', roe: 'fin', pe: 'val', pb: 'val', dy: 'val', dv: 'val', exd: 'val' };
  var VAL_KEYS = { pe: 1, pb: 1, dy: 1, dv: 1, exd: 1 };
  var SER = { ry: ['rev', 'ry'], rs: ['rev', 'rs'], rec: ['rev', 'rec'], rm: ['rev', 'rm'], gm: ['inc', 'gm'], eps_pos: ['inc', 'ep'], debt: ['bal', 'debt'], roe: ['roe', 'roe'] };
  var DS_LABEL = { inst: '三大法人', margin: '融資融券', rev: '月營收', fin: '財報', val: '估值與股利' };
  var CHIP = '集保股權分散表的歷史只累積到 2026-09（約 12 週），不足以回測；目前只能用在今日名單，累積滿 1 年後開放', NEWS = '新聞、重訊的歷史只累積到 2026-09（約 3 個月），不足以回測；目前只能用在今日名單', PEPCT = '本益比歷史位置要逐季重建「自己過去的本益比」才算得出來，尚未開放回測；可改用「本益比」條件';
  var GRAY = {
    big: CHIP, bw: CHIP, bigw: CHIP, b400: CHIP, b400w: CHIP, n7: NEWS, nr: NEWS, bb: NEWS,
    conf: '法說會日程沒有完整歷史（只有未來日程），不能回測', confd: '法說會日程沒有完整歷史（只有未來日程），不能回測', thh: '題材熱度只有當日快照，沒有歷史，不能回測', thu: '題材熱度只有當日快照，沒有歷史，不能回測', npun: '處置、注意股的歷史只累積到 2026-10，不足以回測', ntc: '處置、注意股的歷史只累積到 2026-10，不足以回測',
    pepct: PEPCT
  };
  function isField(f) { return FIELD_DS.hasOwnProperty(f) || f === 'r5'; }

  function dayNum(s) { return Math.floor(Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / 86400000); }

  /** 條件欄位能不能回測（只管 t:'f'）；回傳 {ok, reason}，reason 與 Python bt_cond.check 逐字相同 */
  function check(cond) {
    var f = cond.f;
    if (GRAY.hasOwnProperty(f)) return { ok: false, reason: GRAY[f] };
    if (!isField(f)) return { ok: false, reason: '這個條件欄位不支援回測' };
    if (cond.op != null && !OPS.hasOwnProperty(cond.op)) return { ok: false, reason: '比較方式不正確' };
    if (cond.v === null || cond.v === undefined || cond.v === '' || !isFinite(Number(cond.v))) return { ok: false, reason: '請填入門檻數值' };
    return { ok: true, reason: '' };
  }

  /** parts：{inst:[分片], margin:[分片], rev:檔, fin:檔}；froms：{資料集: 最早日期}。逐日序列對齊 dates（回測面板的日期軸） */
  function attach(dates, parts, froms) {
    var D = dates.length, idx = {}, dn = new Array(D), i, h = { dates: dates, D: D, froms: froms || {}, have: {}, seg: { inst: {}, margin: {}, val: {} }, ser: {} };
    for (i = 0; i < D; i++) { idx[dates[i]] = i; dn[i] = dayNum(dates[i]); }
    h.dn = dn;
    ['inst', 'margin', 'val'].forEach(function (kind) {
      (parts[kind] || []).forEach(function (sh) {
        h.have[kind] = true;
        var gi = sh.dates.map(function (d) { return idx[d] === undefined ? -1 : idx[d]; });
        Object.keys(sh.codes).forEach(function (code) {
          var e = sh.codes[code], first = Object.keys(e).filter(function (k) { return k !== 'i'; })[0], n = e[first].length, ix = new Int32Array(n), k;
          for (k = 0; k < n; k++) ix[k] = gi[e.i + k];
          (h.seg[kind][code] = h.seg[kind][code] || []).push({ ix: ix, e: e });
        });
      });
    });
    ['rev', 'fin'].forEach(function (kind) {
      if (!parts[kind]) return;
      h.have[kind] = true;
      Object.keys(parts[kind].series).forEach(function (s) { h.ser[s] = parts[kind].series[s]; });
    });
    return h;
  }

  function daily(h, kind, code, key) {
    var out = new Float64Array(h.D).fill(NaN), segs = h.seg[kind][code] || [];
    segs.forEach(function (s) {
      var arr = s.e[key];
      for (var k = 0; k < s.ix.length; k++) if (s.ix[k] >= 0 && arr[k] !== null) out[s.ix[k]] = arr[k];
    });
    return out;
  }
  function asof(h, sname, code, key) {
    var s = (h.ser[sname] || {})[code], out = new Float64Array(h.D).fill(NaN);
    if (!s) return out;
    var A = s.a, P = s.p, V = s[key], n = A.length, ptr = 0, best = -1, bestp = 0;
    for (var d = 0; d < h.D; d++) {
      var dn = h.dn[d];
      while (ptr < n && A[ptr] <= dn) { if (best < 0 || P[ptr] >= bestp) { best = ptr; bestp = P[ptr]; } ptr++; }
      if (best >= 0 && V[best] !== null) out[d] = V[best];
    }
    return out;
  }
  function streakVals(x, ok) {
    var out = new Float64Array(x.length).fill(NaN), run = 0;
    for (var d = 0; d < x.length; d++) { if (x[d] !== x[d]) continue; run = ok(d) ? run + 1 : 0; out[d] = run; }
    return out;
  }
  function fValues(h, f, code) {
    var d, out;
    if (f === 'bd' || f === 'td' || f === 'fd' || f === 'ftd') {
      var F = daily(h, 'inst', code, 'f'), T = daily(h, 'inst', code, 't'), Dd = daily(h, 'inst', code, 'd');
      if (f === 'bd') return streakVals(Dd, function (i) { return Dd[i] > 0; });
      if (f === 'td') return streakVals(T, function (i) { return T[i] > 0; });
      if (f === 'fd') return streakVals(F, function (i) { return F[i] > 0; });
      return streakVals(F, function (i) { return F[i] > 0 && T[i] > 0; });
    }
    if (f === 'mg5') {
      var mb = daily(h, 'margin', code, 'mb'); out = new Float64Array(h.D).fill(NaN);
      for (d = MG_N; d < h.D; d++) { var a = mb[d], b = mb[d - MG_N]; if (a === a && b === b && b >= MG_MIN) out[d] = (a / b - 1) * 100; }
      return out;
    }
    if (f === 'ssr') {
      var mb2 = daily(h, 'margin', code, 'mb'), sb = daily(h, 'margin', code, 'sb'); out = new Float64Array(h.D).fill(NaN);
      for (d = 0; d < h.D; d++) if (mb2[d] === mb2[d] && sb[d] === sb[d] && mb2[d] > 0) out[d] = sb[d] / mb2[d] * 100;
      return out;
    }
    if (f === 'sbal') return daily(h, 'margin', code, 'sb');
    if (VAL_KEYS.hasOwnProperty(f)) return daily(h, 'val', code, f);   // 自算估值與除權息：Python 已逐日算好，這裡只查值
    return asof(h, SER[f][0], code, SER[f][1]);
  }
  /** 一個條件在每個交易日的狀態（Int8Array）：-1 算不出來、0 不成立、1 成立；沒有成交列的日子一律 -1。a＝decode 的單檔資料（用 a.f 判斷成交列） */
  function fState(h, cond, code, a) {
    var val = fValues(h, cond.f, code), cmp = OPS[cond.op], thr = Number(cond.v), out = new Int8Array(h.D).fill(-1);
    for (var d = 0; d < h.D; d++) if (!(a.f[d] & F_NOROW) && val[d] === val[d]) out[d] = cmp(val[d], thr) ? 1 : 0;
    return out;
  }
  /** 回測起始日早於資料起點就拒絕（不是靜默回傳）；回傳原因或 null */
  function coverageRefusal(h, needs, start) {
    for (var i = 0; i < needs.length; i++) {
      var ds = needs[i], fr = h && h.froms && h.froms[ds];
      if (fr && start < fr) return DS_LABEL[ds] + '資料自 ' + fr + ' 起才有，晚於回測起始日 ' + start + '，不能回測';
    }
    return null;
  }

  root.BtHist = { FIELD_DS: FIELD_DS, GRAY: GRAY, DS_LABEL: DS_LABEL, isField: isField, check: check, attach: attach, fValues: fValues, fState: fState,
    coverageRefusal: coverageRefusal, dayNum: dayNum };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.BtHist;
})(typeof self !== 'undefined' ? self : this);
