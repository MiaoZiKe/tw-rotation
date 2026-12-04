/* ============================================================================
   選股策略「可調參數」條件模型 —— site/strategy_params.js（Andy 2026-12-04）
   ----------------------------------------------------------------------------
   Andy 原話：「策略這邊需要可以針對單一項目做數值上調整，例如技術面，需要多 KD RSI MACD 均線可以新增
   5 10 20 30 60 240…等等，上面的數值都可以做調整，目的是為了讓 User 更客製化」。

   以前每張策略卡的條件門檻寫死在 explore.js。這支把「一條條件」拆成資料：
       { t:類型, p:{參數}, op:比較, v:門檻 }            技術面（用日 K 現算）
       { t:'f', f:欄位代號, op:比較, v:門檻 }           基本面／籌碼面／消息面（讀 loadAll() 已有的 rows 欄位）
   explore.js 只負責畫面與名單；這裡負責「條件長什麼樣、怎麼算、參數範圍多少、存哪裡」。

   技術面一律用 window.KInd（chart.js）的 sma／ema／kd／rsi／macd／boll，**不另寫一套公式**
   （紅線：前端與 Python 同口徑，KD 9,3,3 初始 50、RSI Wilder、MACD 稱 DIF／MACD／OSC）。
   日 K 來自 site/data/tech_bars.json（pipeline/compute/explore.py bars_row）：最近 260 根還原收盤、
   最近 80 根最高／最低／成交量（張）。所以參數範圍有上限：均線／RSI／MACD 看得到 260 根（MA240 夠用）、
   KD 與量比只有 80 根（週期上限 30／60，否則遞迴指標還沒收斂）。
   ============================================================================ */
(function () {
  'use strict';
  const ok = (v) => v != null && isFinite(v);
  const n1 = (v, d) => (ok(v) ? Number(v).toFixed(d == null ? 1 : d) : '—');
  const sg = (v, d) => (ok(v) ? `${v > 0 ? '+' : ''}${Number(v).toFixed(d == null ? 1 : d)}` : '—');
  const KEY = 'tw.explore.params.v1';
  const OPS = { '>=': (a, b) => a >= b, '<=': (a, b) => a <= b, '>': (a, b) => a > b, '<': (a, b) => a < b };
  const OPT = { '>=': '≥', '<=': '≤', '>': '>', '<': '<' };
  const KI = () => window.KInd;

  /* ---------------- 參數規格 ---------------- */
  const NUM = (k, def, min, max, step, label) => ({ k, kind: 'num', def, min, max, step: step || 1, label: label || '' });
  const SEL = (k, def, opts) => ({ k, kind: 'sel', def, opts });
  const NS = (k, def) => ({ k, kind: 'ns', def, min: 2, max: 250, cnt: [2, 6] });
  const VSP = (def, min, max, step, unit, op) => ({ def, min, max, step, unit: unit || '', op: op || '>=' });
  const MA_STD = [5, 10, 20, 30, 60, 120, 240];

  /* ---------------- 技術面類型 ----------------
     tpl：畫面與文字的樣板（字串＝固定字；{k}＝參數；{op}／{v}＝比較與門檻；when＝這個參數什麼時候才顯示）。
     calc(b, p)：b 是解碼後的日 K。數值型回 {v, txt}（過不過由 op／v 決定）；布林型回 {pass, txt}。 */
  const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
  const last = (a) => (a && a.length ? a[a.length - 1] : null);
  /* 同一檔同一組參數的指標只算一次（四張卡、完整名單頁都會重複用到） */
  const memo = (b, key, fn) => (key in b.cache ? b.cache[key] : (b.cache[key] = fn()));
  const sma = (b, n) => memo(b, 'sma' + n, () => KI().sma(b.c, n));
  const kdOf = (b, p) => memo(b, `kd${p.n},${p.m1},${p.m2}`, () => KI().kd(b.h, b.l, b.c80, p.n, p.m1, p.m2));
  const rsiOf = (b, n) => memo(b, 'rsi' + n, () => KI().rsi(b.c, n));
  const macdOf = (b, p) => memo(b, `macd${p.f},${p.s},${p.g}`, () => KI().macd(b.c, p.f, p.s, p.g));
  const within = (arr, k, test) => {   // 近 k 根（含今天）內，有沒有哪一根 i 讓 test(i) 成立；回「幾日前」（0＝今天）或 -1
    for (let j = 0; j < k; j++) { const i = arr.length - 1 - j; if (i >= 1 && test(i)) return j; }
    return -1;
  };
  const crossTxt = (j, k) => (j >= 0 ? (j === 0 ? '今天交叉' : `${j} 日前交叉`) : `近 ${k} 日無交叉`);

  const TYPES = {
    ma_pos: { name: '收盤站上／跌破均線', params: [SEL('dir', 'above', [['above', '站上'], ['below', '跌破']]), NUM('n', 20, 2, 250, 1)],
      tpl: ['收盤', { k: 'dir' }, ' MA', { k: 'n' }],
      calc(b, p) {
        const m = last(sma(b, p.n)), L = last(b.c); if (!ok(m) || !ok(L)) return null;
        return { pass: p.dir === 'below' ? L < m : L > m, txt: `收盤 ${n1(L, 2)}／MA${p.n} ${n1(m, 2)}` };
      } },
    ma_align: { name: '均線多（空）頭排列', params: [SEL('dir', 'bull', [['bull', '多頭'], ['bear', '空頭']]), NS('ns', [5, 20, 60])],
      tpl: ['均線', { k: 'dir' }, '排列：', { k: 'ns' }],
      calc(b, p) {
        const ns = p.ns.slice().sort((x, y) => x - y), ms = ns.map((n) => last(sma(b, n)));
        if (ms.some((x) => !ok(x))) return null;
        let pass = true;
        for (let i = 1; i < ms.length; i++) { if (p.dir === 'bear' ? !(ms[i - 1] < ms[i]) : !(ms[i - 1] > ms[i])) pass = false; }
        return { pass, txt: ns.map((n, i) => `MA${n} ${n1(ms[i], 1)}`).join(' ／ ') };
      } },
    ma_cross: { name: '均線黃金／死亡交叉', params: [NUM('a', 5, 2, 250, 1), SEL('dir', 'golden', [['golden', '黃金交叉'], ['dead', '死亡交叉']]), NUM('b', 20, 2, 250, 1), NUM('k', 5, 1, 30, 1)],
      tpl: ['MA', { k: 'a' }, ' ', { k: 'dir' }, ' MA', { k: 'b' }, '，近 ', { k: 'k' }, ' 日內'],
      check(p) { return p.a === p.b ? '兩條均線的週期不能一樣' : ''; },
      calc(b, p) {
        const A = sma(b, p.a), B = sma(b, p.b);
        if (!ok(last(A)) || !ok(last(B))) return null;
        const dif = (i) => A[i] - B[i];
        const j = within(A, p.k, (i) => ok(A[i - 1]) && ok(B[i - 1]) && (p.dir === 'dead' ? dif(i - 1) >= 0 && dif(i) < 0 : dif(i - 1) <= 0 && dif(i) > 0));
        return { pass: j >= 0, txt: `${crossTxt(j, p.k)}（MA${p.a} ${n1(last(A), 1)}／MA${p.b} ${n1(last(B), 1)}）` };
      } },
    k_level: { name: 'K 值高於／低於', params: [NUM('n', 9, 2, 30, 1), NUM('m1', 3, 1, 9, 1), NUM('m2', 3, 1, 9, 1)], v: VSP(20, 0, 100, 1, '', '<='),
      tpl: ['K 值（', { k: 'n' }, ',', { k: 'm1' }, ',', { k: 'm2' }, '）', { op: 1 }, { v: 1 }],
      calc(b, p) { const K = last(kdOf(b, p).k); return ok(K) ? { v: K, txt: `K ${n1(K)}` } : null; } },
    kd_cross: { name: 'KD 黃金交叉', params: [NUM('n', 9, 2, 30, 1), NUM('m1', 3, 1, 9, 1), NUM('m2', 3, 1, 9, 1), NUM('k', 3, 1, 30, 1), NUM('kx', 100, 1, 100, 1)],
      tpl: ['KD（', { k: 'n' }, ',', { k: 'm1' }, ',', { k: 'm2' }, '）黃金交叉，近 ', { k: 'k' }, ' 日內，且 K <', { k: 'kx' }],
      calc(b, p) {
        const kd = kdOf(b, p), K = kd.k, D = kd.d; if (!ok(last(K)) || !ok(last(D))) return null;
        const j = within(K, p.k, (i) => ok(K[i - 1]) && ok(D[i - 1]) && K[i - 1] <= D[i - 1] && K[i] > D[i] && (p.kx >= 100 || K[i] < p.kx));
        return { pass: j >= 0, txt: `${crossTxt(j, p.k)}（K ${n1(last(K))}／D ${n1(last(D))}）` };
      } },
    rsi: { name: 'RSI 高於／低於', params: [NUM('n', 14, 2, 100, 1)], v: VSP(70, 0, 100, 1, '', '<='),
      tpl: ['RSI（', { k: 'n' }, '）', { op: 1 }, { v: 1 }],
      calc(b, p) { const r = last(rsiOf(b, p.n)); return ok(r) ? { v: r, txt: `RSI ${n1(r)}` } : null; } },
    macd: { name: 'MACD 柱翻正／DIF 上穿', params: [NUM('f', 12, 2, 60, 1), NUM('s', 26, 3, 120, 1), NUM('g', 9, 2, 30, 1),
      SEL('mode', 'osc_pos', [['osc_pos', '柱狀體 OSC > 0'], ['osc_neg', '柱狀體 OSC < 0'], ['osc_flip', 'OSC 翻正'], ['dif_up', 'DIF 上穿 MACD'], ['dif_dn', 'DIF 下穿 MACD']]), NUM('k', 3, 1, 30, 1)],
      tpl: ['MACD（', { k: 'f' }, ',', { k: 's' }, ',', { k: 'g' }, '）', { k: 'mode' }, { k: 'k', when: (p) => /flip|dif_/.test(p.mode), pre: '，近 ', post: ' 日內' }],
      check(p) { return p.f >= p.s ? '快線週期要小於慢線週期' : ''; },
      calc(b, p) {
        const m = macdOf(b, p), O = m.osc, DF = m.dif, DE = m.dea; if (!ok(last(O))) return null;
        const o = last(O); let pass, txt = `OSC ${sg(o, 2)}`;
        if (p.mode === 'osc_pos') pass = o > 0;
        else if (p.mode === 'osc_neg') pass = o < 0;
        else if (p.mode === 'osc_flip') { const j = within(O, p.k, (i) => O[i - 1] <= 0 && O[i] > 0); pass = j >= 0; txt = `${j >= 0 ? (j === 0 ? '今天翻正' : `${j} 日前翻正`) : `近 ${p.k} 日未翻正`}（OSC ${sg(o, 2)}）`; }
        else { const up = p.mode === 'dif_up', j = within(DF, p.k, (i) => (up ? DF[i - 1] <= DE[i - 1] && DF[i] > DE[i] : DF[i - 1] >= DE[i - 1] && DF[i] < DE[i])); pass = j >= 0; txt = `${crossTxt(j, p.k)}（DIF ${sg(last(DF), 2)}／MACD ${sg(last(DE), 2)}）`; }
        return { pass, txt, v: o };
      } },
    rsi_cross: { name: 'RSI 黃金／死亡交叉', params: [NUM('a', 6, 2, 30, 1), SEL('dir', 'golden', [['golden', '黃金交叉'], ['dead', '死亡交叉']]), NUM('b', 12, 2, 30, 1), NUM('k', 3, 1, 30, 1)],
      tpl: ['RSI（', { k: 'a' }, '）', { k: 'dir' }, ' RSI（', { k: 'b' }, '），近 ', { k: 'k' }, ' 日內'],
      check(p) { return p.a === p.b ? '兩條 RSI 的週期不能一樣' : (p.a > p.b ? '短 RSI 的週期要小於長 RSI' : ''); },
      calc(b, p) {
        const A = rsiOf(b, p.a), B = rsiOf(b, p.b);
        if (!ok(last(A)) || !ok(last(B))) return null;
        const dif = (i) => A[i] - B[i];
        const j = within(A, p.k, (i) => ok(A[i - 1]) && ok(B[i - 1]) && ok(A[i]) && ok(B[i]) && (p.dir === 'dead' ? dif(i - 1) >= 0 && dif(i) < 0 : dif(i - 1) <= 0 && dif(i) > 0));
        return { pass: j >= 0, txt: `${crossTxt(j, p.k)}（RSI${p.a} ${n1(last(A))}／RSI${p.b} ${n1(last(B))}）` };
      } },
    macd_cross: { name: 'MACD 黃金交叉', params: [NUM('f', 12, 2, 60, 1), NUM('s', 26, 3, 120, 1), NUM('g', 9, 2, 30, 1), NUM('k', 3, 1, 30, 1)],
      tpl: ['MACD（', { k: 'f' }, ',', { k: 's' }, ',', { k: 'g' }, '）DIF 上穿 MACD，近 ', { k: 'k' }, ' 日內'],
      check(p) { return p.f >= p.s ? '快線週期要小於慢線週期' : ''; },
      calc(b, p) {
        const m = macdOf(b, p), DF = m.dif, DE = m.dea; if (!ok(last(DF)) || !ok(last(DE))) return null;
        const j = within(DF, p.k, (i) => ok(DF[i - 1]) && ok(DE[i - 1]) && DF[i - 1] <= DE[i - 1] && DF[i] > DE[i]);
        return { pass: j >= 0, txt: `${crossTxt(j, p.k)}（DIF ${sg(last(DF), 2)}／MACD ${sg(last(DE), 2)}）` };
      } },
    boll: { name: '布林通道突破', params: [NUM('n', 20, 2, 120, 1), NUM('k', 2, 0.5, 4, 0.1), SEL('mode', 'up', [['up', '突破上軌'], ['down', '跌破下軌']])],
      tpl: ['收盤', { k: 'mode' }, '布林（', { k: 'n' }, ',', { k: 'k' }, '）'],
      calc(b, p) {
        const bb = memo(b, `boll${p.n},${p.k}`, () => KI().boll(b.c, p.n, p.k));
        const L = last(b.c), u = last(bb.up), d = last(bb.low); if (!ok(u) || !ok(d)) return null;
        return { pass: p.mode === 'down' ? L < d : L > u, txt: `收盤 ${n1(L, 2)}／${p.mode === 'down' ? '下軌 ' + n1(d, 2) : '上軌 ' + n1(u, 2)}` };
      } },
    vol_ratio: { name: '量比', params: [NUM('n', 5, 2, 60, 1)], v: VSP(2, 0, 50, 0.1, ' 倍', '>='),
      tpl: ['量比（今日量 ÷ ', { k: 'n' }, ' 日均量）', { op: 1 }, { v: 1 }],
      calc(b, p) {
        const v = b.v; if (!v || v.length < p.n) return null;
        const m = mean(v.slice(-p.n)); if (!(m > 0)) return null;
        const r = last(v) / m; return { v: r, txt: `${n1(r)} 倍` };
      } },
    ret_n: { name: '近 N 日漲跌', params: [NUM('n', 20, 1, 250, 1)], v: VSP(10, -100, 1000, 0.5, '%', '>='),
      tpl: ['近 ', { k: 'n' }, ' 日漲跌', { op: 1 }, { v: 1 }],
      calc(b, p) {
        const c = b.c; if (c.length <= p.n || !c[c.length - 1 - p.n]) return null;
        const r = (last(c) / c[c.length - 1 - p.n] - 1) * 100; return { v: r, txt: `${sg(r)}%` };
      } },
    vola: { name: 'N 日年化波動度', params: [NUM('n', 60, 5, 250, 1)], v: VSP(30, 0, 300, 0.5, '%', '<='),
      tpl: [{ k: 'n' }, ' 日年化波動度', { op: 1 }, { v: 1 }],
      calc(b, p) {
        const c = b.c; if (c.length < p.n + 1) return null;
        const w = c.slice(-(p.n + 1)), r = []; for (let i = 1; i < w.length; i++) r.push(w[i] / w[i - 1] - 1);
        const m = mean(r), sd = Math.sqrt(r.reduce((s, x) => s + (x - m) ** 2, 0) / (r.length - 1));
        const v = sd * Math.sqrt(b.ppy || 252) * 100; return { v, txt: `${n1(v)}%` };
      } },
    new_high: { name: '創 N 日新高', params: [NUM('n', 60, 2, 250, 1)],
      tpl: ['收盤創 ', { k: 'n' }, ' 日新高'],
      calc(b, p) {
        const c = b.c; if (c.length < p.n) return null;
        const hi = Math.max(...c.slice(-p.n)), L = last(c); return { pass: L >= hi, txt: `收盤 ${n1(L, 2)}／${p.n} 日高 ${n1(hi, 2)}` };
      } },
    bias: { name: '乖離率', params: [NUM('n', 20, 2, 250, 1)], v: VSP(5, -50, 100, 0.5, '%', '>='),
      tpl: ['乖離率（收盤 ÷ MA', { k: 'n' }, ' − 1）', { op: 1 }, { v: 1 }],
      calc(b, p) {
        const m = last(sma(b, p.n)), L = last(b.c); if (!ok(m) || !m) return null;
        const v = (L / m - 1) * 100; return { v, txt: `${sg(v)}%` };
      } },
  };
  const TECH_ORDER = ['ma_pos', 'ma_align', 'ma_cross', 'k_level', 'kd_cross', 'rsi', 'rsi_cross', 'macd', 'macd_cross', 'boll', 'vol_ratio', 'ret_n', 'vola', 'new_high', 'bias'];

  /* ---------------- 其餘三面向：欄位清單（explore.js loadAll() 的 rows 已經有） ---------------- */
  const FD = (label, cat, get, vs, fmt, extra) => Object.assign({ label, cat, get, v: vs, fmt }, extra || {});
  const FMT = {
    pct: (v) => `${n1(v)}%`, pct2: (v) => `${n1(v, 2)}%`, sgpct: (v) => `${sg(v)}%`, x: (v) => `${n1(v)} 倍`, day: (v) => `${ok(v) ? Math.round(v) : '—'} 天`,
    mon: (v) => `${ok(v) ? v : '—'} 個月`, yr: (v) => `${ok(v) ? v : '—'} 年`, pp: (v) => `${sg(v, 2)} 個百分點`, pos: (v) => `第 ${n1(v, 0)} 百分位`,
    cnt: (v) => `${ok(v) ? v : '—'} 則`, sc: (v) => `${n1(v, 0)} 分`, yn: (v) => (v ? '是' : '否'),
    wk: (v) => `${ok(v) ? v : '—'} 週`, lot: (v) => `${ok(v) ? Math.round(v).toLocaleString('en-US') : '—'} 張`, tm: (v) => `${ok(v) ? v : '—'} 次`,
    x2: (v) => `${n1(v, 2)} 倍`,
  };
  const FIELDS = {
    roe: FD('ROE（近四季）', 'fund', (r) => r.roe, VSP(15, -50, 100, 0.5, '%'), FMT.pct),
    gm: FD('毛利率（近四季）', 'fund', (r) => r.gm, VSP(20, -100, 100, 0.5, '%'), FMT.pct, { skip: (r) => r.fin }),
    eps_pos: FD('近四季有獲利', 'fund', (r) => (r.loss ? 0 : (r.eps != null ? 1 : null)), null, FMT.yn, { bool: true }),
    pepct: FD('本益比歷史位置（0＝自身歷史最低）', 'fund', (r) => r.pepct, VSP(30, 0, 100, 1, '', '<='), FMT.pos),
    pe: FD('本益比（有獲利）', 'fund', (r) => r.pe, VSP(12, 0, 500, 0.5, ' 倍', '<='), FMT.x),
    ry: FD('最新一月營收年增', 'fund', (r) => r.ry, VSP(10, -100, 1000, 1, '%'), FMT.pct),
    rs: FD('月營收連續年增', 'fund', (r) => r.rs, VSP(3, 0, 120, 1, ' 個月'), FMT.mon),
    rec: FD('最新月營收創歷史新高', 'fund', (r) => (r.rec ? 1 : 0), null, FMT.yn, { bool: true }),
    dy: FD('近 12 個月現金殖利率', 'fund', (r) => r.dy, VSP(4, 0, 30, 0.1, '%'), FMT.pct2),
    dv: FD('連續配現金股利', 'fund', (r) => r.dv, VSP(5, 0, 50, 1, ' 年'), FMT.yr),
    /* ★ 2026-12-04 待補欄位（pipeline/compute/explore.py；範圍照研調文件第三～五節） */
    pb: FD('股價淨值比', 'fund', (r) => r.pb, VSP(1.5, 0.3, 5, 0.1, ' 倍', '<='), FMT.x2),
    debt: FD('負債比（最近一季）', 'fund', (r) => r.debt, VSP(50, 10, 90, 1, '%', '<='), FMT.pct),
    bd: FD('三大法人合計連續淨買超', 'chip', (r) => r.bd, VSP(5, 0, 60, 1, ' 天'), FMT.day),
    td: FD('投信連續買超', 'chip', (r) => r.td, VSP(3, 0, 60, 1, ' 天'), FMT.day),
    big: FD('千張大戶持股比例', 'chip', (r) => r.big, VSP(10, 0, 100, 0.5, '%'), FMT.pct),
    bw: FD('千張大戶持股比例週變化', 'chip', (r) => r.bw, VSP(0.5, -20, 20, 0.1, ' 個百分點'), FMT.pp),
    mg5: FD('融資餘額 5 日變化', 'chip', (r) => r.mg5, VSP(-5, -100, 100, 1, '%', '<='), FMT.pct),
    r5: FD('股價 5 日漲跌', 'chip', (r) => r.r5, VSP(0, -50, 100, 0.5, '%', '>'), FMT.pct),
    fd: FD('外資連續淨買超', 'chip', (r) => r.fd, VSP(5, 1, 20, 1, ' 天'), FMT.day),
    ftd: FD('外資＋投信同買連續天數', 'chip', (r) => r.ftd, VSP(3, 1, 10, 1, ' 天'), FMT.day),
    b400: FD('400 張以上大戶持股比例', 'chip', (r) => r.b400, VSP(50, 0, 100, 0.5, '%'), FMT.pct),
    b400w: FD('400 張以上大戶持股比連增', 'chip', (r) => r.b400w, VSP(4, 2, 8, 1, ' 週'), FMT.wk),
    bigw: FD('千張大戶持股比連增', 'chip', (r) => r.bigw, VSP(2, 1, 8, 1, ' 週'), FMT.wk),
    ssr: FD('券資比（融券 ÷ 融資）', 'chip', (r) => r.ssr, VSP(30, 0, 100, 1, '%'), FMT.pct),
    sbal: FD('融券餘額', 'chip', (r) => r.sbal, VSP(1000, 0, 1000000, 100, ' 張'), FMT.lot),
    n7: FD('近 7 日新聞則數', 'news', (r) => r.n7, VSP(3, 0, 500, 1, ' 則'), FMT.cnt),
    nr: FD('新聞則數相對前 4 週平均', 'news', (r) => r.nr, VSP(2, 0, 50, 0.5, ' 倍'), FMT.x),
    conf: FD('已公告法說會（會議日）', 'news', (r) => (r.conf ? 1 : 0), null, (v) => (v ? '有' : '無'), { bool: true }),
    confd: FD('距會議日（負數＝已開完）', 'news', (r) => r.confd, VSP(30, -30, 365, 1, ' 天', '<='), FMT.day),
    thh: FD('所屬題材熱度（0–100）', 'news', (r) => r.thh, VSP(60, 0, 100, 1, ' 分'), FMT.sc),
    thu: FD('題材資金佔比：今日 − 5 日平均', 'news', (r) => r.thu, VSP(0, -20, 20, 0.1, ' 個百分點', '>'), FMT.pp),
    /* na：explore.json 有載到、但這檔就是「沒有」（例如沒有已公告的除權息）時顯示的字，不寫成「無資料」 */
    exd: FD('距下次除權息日', 'news', (r) => r.exd, VSP(10, 0, 30, 1, ' 天', '<='), FMT.day, { na: (r) => (r.exOk ? '近期無已公告除權息' : '') }),
    npun: FD('非處置股（排除處置中）', 'news', (r) => (r.pun == null ? null : (r.pun ? 0 : 1)), null, FMT.yn, { bool: true }),
    ntc: FD('近 5 個交易日被列注意股', 'news', (r) => r.ntc, VSP(0, 0, 5, 1, ' 次', '<='), FMT.tm),
    bb: FD('距最近一則庫藏股相關重訊', 'news', (r) => r.bb, VSP(30, 1, 90, 1, ' 天', '<='), FMT.day, { na: (r) => (r.exOk ? '近 90 天無庫藏股重訊' : '') }),
  };
  const FIELD_ORDER = {
    fund: ['roe', 'gm', 'eps_pos', 'pe', 'pepct', 'ry', 'rs', 'rec', 'dy', 'dv', 'pb', 'debt'],
    chip: ['bd', 'td', 'fd', 'ftd', 'big', 'bw', 'bigw', 'b400', 'b400w', 'mg5', 'ssr', 'sbal', 'r5'],
    news: ['n7', 'nr', 'conf', 'confd', 'thh', 'thu', 'exd', 'npun', 'ntc', 'bb'],
  };
  const F_ = (f, op, v) => ({ t: 'f', f, op: op || FIELDS[f].v.op, v: v == null ? FIELDS[f].v.def : v });
  const FB_ = (f) => ({ t: 'f', f, op: '>=', v: 1 });
  const T_ = (t, p, op, v) => { const d = TYPES[t], o = {}; d.params.forEach((q) => { o[q.k] = q.kind === 'ns' ? q.def.slice() : q.def; }); Object.assign(o, p || {}); const c = { t, p: o }; if (d.v) { c.op = op || d.v.op; c.v = v == null ? d.v.def : v; } return c; };

  /* 每張策略卡的預設條件：數值照 explore.js 改版前寫死的門檻（technicals 四張改用通用條件表達） */
  const DEF = {
    quality: [F_('roe', '>=', 15), F_('gm', '>=', 20)],
    margin: [F_('gm', '>=', 40), FB_('eps_pos')],
    below: [F_('pepct', '<=', 30), F_('pe', '>', 0)],
    value: [F_('pe', '<=', 12), F_('roe', '>=', 10)],
    accel: [F_('rs', '>=', 3), F_('ry', '>=', 10)],
    record: [FB_('rec'), F_('ry', '>', 0)],
    accum: [F_('bd', '>=', 5)],
    trust: [F_('td', '>=', 3)],
    divcon: [F_('dy', '>=', 4), F_('dv', '>=', 5)],
    whale: [F_('bw', '>=', 0.5), F_('big', '>=', 10)],
    settle: [F_('mg5', '<=', -5), F_('r5', '>', 0)],
    buzz: [F_('n7', '>=', 3), F_('nr', '>=', 2)],
    conf: [FB_('conf'), F_('confd', '<=', 30)],
    themeup: [F_('thh', '>=', 60), F_('thu', '>', 0)],
    pbr: [F_('pb', '<=', 1.5), FB_('eps_pos')],
    ftbuy: [F_('ftd', '>=', 3)],
    exdiv: [F_('exd', '<=', 10), FB_('npun')],
    lead: [T_('ret_n', { n: 60 }, '>=', 20), T_('ma_pos', { n: 20, dir: 'above' })],
    macd: [T_('ma_align', { dir: 'bull', ns: [5, 20, 60] }), T_('macd', { f: 12, s: 26, g: 9, mode: 'osc_pos' }), T_('rsi', { n: 14 }, '<=', 70)],
    steady: [T_('vola', { n: 60 }, '<=', 30), T_('ma_pos', { n: 20, dir: 'above' }), T_('ma_pos', { n: 60, dir: 'above' })],
    volup: [T_('vol_ratio', { n: 5 }, '>=', 2), T_('ret_n', { n: 1 }, '>', 0)],
  };

  /* ---------------- 參數檢查（輸入超出範圍要擋並提示） ---------------- */
  function chkNum(q, v) {
    if (typeof v !== 'number' || !isFinite(v)) return `${q.label || '數字'}請輸入數字`;
    if (v < q.min || v > q.max) return `${q.label || ''}要在 ${q.min} 到 ${q.max} 之間`;
    if (q.step >= 1 && !Number.isInteger(v)) return `${q.label || ''}要是整數`;
    return '';
  }
  const PL = { n: '週期', m1: '平滑 1', m2: '平滑 2', k: '天數', a: '短均線週期', b: '長均線週期', f: '快線週期', s: '慢線週期', g: '訊號線週期', kx: 'K 上限' };
  function validate(c) {
    if (c.t === 's') return validateS(c);
    if (c.tf && c.tf !== 'D') { if (!TFS[c.tf]) return '週期錯誤'; if (!TFS[c.tf].file) return `${TFS[c.tf].label}：${TFS[c.tf].off}`; }
    if (c.t === 'f') {
      const f = FIELDS[c.f]; if (!f) return '未知欄位';
      if (f.bool) return '';
      if (!OPS[c.op]) return '比較方式錯誤';
      return chkNum({ label: '門檻', min: f.v.min, max: f.v.max, step: f.v.step }, c.v);
    }
    const d = TYPES[c.t]; if (!d) return '未知條件';
    for (const q of d.params) {
      const v = c.p[q.k];
      if (q.kind === 'num') { const e = chkNum({ label: PL[q.k] || '', min: q.min, max: q.max, step: q.step }, v); if (e) return e; }
      else if (q.kind === 'sel') { if (!q.opts.some((o) => o[0] === v)) return '選項錯誤'; }
      else if (q.kind === 'ns') {
        if (!Array.isArray(v) || v.length < q.cnt[0] || v.length > q.cnt[1]) return `均線要選 ${q.cnt[0]}～${q.cnt[1]} 條`;
        if (new Set(v).size !== v.length) return '均線週期不能重複';
        for (const x of v) { const e = chkNum({ label: '均線週期', min: q.min, max: q.max, step: 1 }, x); if (e) return e; }
      }
    }
    if (d.check) { const e = d.check(c.p); if (e) return e; }
    if (d.v) {
      if (!OPS[c.op]) return '比較方式錯誤';
      const e = chkNum({ label: '門檻', min: d.v.min, max: d.v.max, step: d.v.step }, c.v); if (e) return e;
    }
    return '';
  }

  /* ---------------- 文字（標籤／門檻） ---------------- */
  function parts(c) {
    if (c.t === 's') return partsS(c);
    if (c.t === 'f') {
      const f = FIELDS[c.f];
      if (f.bool) return { label: f.label, th: '' };
      return { label: f.label, th: `${OPT[c.op]} ${f.fmt(c.v)}` };
    }
    const d = TYPES[c.t]; let label = '', th = '', inTh = false;
    d.tpl.forEach((tk) => {
      if (typeof tk === 'string') { (inTh ? (th += tk) : (label += tk)); return; }
      if (tk.op) { inTh = true; th += OPT[c.op]; return; }
      if (tk.v) { th += ` ${c.v}${d.v.unit}`; return; }
      const q = d.params.find((x) => x.k === tk.k);
      if (tk.when && !tk.when(c.p)) return;
      let s;
      if (q.kind === 'sel') s = q.opts.find((o) => o[0] === c.p[q.k])[1];
      else if (q.kind === 'ns') s = c.p.ns.slice().sort((x, y) => x - y).map((n) => 'MA' + n).join(c.p.dir === 'bear' ? ' < ' : ' > ');
      else s = String(c.p[q.k]);
      label += (tk.pre || '') + s + (tk.post || '');
    });
    label = label.trim(); th = th.trim();
    if (c.tf && c.tf !== 'D' && TFS[c.tf]) {
      /* 週期不是日：「近 3 日內」改成「近 3 週內」、「今日量」改成「本期量」，前面註明週期（組合篩選用） */
      const u = TFS[c.tf].unit.replace('根 4 小時', '個 4 小時');
      label = `${TFS[c.tf].label}線・` + label.replace('今日量', '本期量').replace(/日/g, u);
      th = th.replace(/日/g, u);
    }
    return { label, th };
  }
  const condText = (c) => { const p = c.t === 's' ? partsS(c) : parts(c); return p.th ? `${p.label} ${p.th}` : p.label; };

  /* ---------------- K 線（日：tech_bars.json；其他週期：tech_bars_<w|m|q|y|h1|h4>.json，選到才載） ----------------
     ★ 2026-12-04 自訂組合篩選（Andy：「可以設定哪個時間週期 15min 1H 4H 1D 1W 1M 1Season 1Y」）。
     週／月／季／年由 build_payload 用同一份還原日 K 重採樣；1H／4H 由資料湖全市場 60 分 K 合併（4 根併 1 根）；
     15 分：全市場沒有歷史 K（只有 456 檔的 tape_5m 成交快照，沒有 OHLC）→ 列出但反灰，不假裝。 */
  const TFS = {
    M15: { label: '15 分', unit: '根', ppy: 0, off: '分 K 全市場資料尚未建置' },
    H1: { label: '1 小時', unit: '小時', ppy: 1260, file: 'tech_bars_h1', note: '資料湖的 60 分 K，約兩個月、未還原' },
    H4: { label: '4 小時', unit: '根 4 小時', ppy: 315, file: 'tech_bars_h4', note: '60 分 K 連續 4 根併 1 根，約兩個月' },
    D: { label: '日', unit: '日', ppy: 252, file: 'tech_bars' },
    W: { label: '週', unit: '週', ppy: 52, file: 'tech_bars_w' },
    M: { label: '月', unit: '月', ppy: 12, file: 'tech_bars_m' },
    Q: { label: '季', unit: '季', ppy: 4, file: 'tech_bars_q' },
    Y: { label: '年', unit: '年', ppy: 1, file: 'tech_bars_y' },
  };
  const TF_ORDER = ['M15', 'H1', 'H4', 'D', 'W', 'M', 'Q', 'Y'];
  const BT = {};       // 週期 → { state, rows, dec, asof, p, nc, nh, med }
  TF_ORDER.forEach((k) => { BT[k] = { state: TFS[k].file ? 'idle' : 'off', rows: null, dec: {}, asof: '', p: null, nc: 0, nh: 0, med: 0 }; });
  const B = BT.D;
  function decode(row, tf) {
    const code = row[0], c0 = row[1], dc = row[2], dh = row[3], dl = row[4], v = row[5];
    const c = [c0 / 100]; let a = c0;
    for (let i = 0; i < dc.length; i++) { a += dc[i]; c.push(Math.round(a) / 100); }
    const n = dh.length, c80 = c.slice(-n);
    return { code, tf: tf || 'D', ppy: TFS[tf || 'D'].ppy, c, c80, h: c80.map((x, i) => x + dh[i] / 100), l: c80.map((x, i) => x + dl[i] / 100), v: v && v.length ? v : null, cache: {} };
  }
  function loadTf(app, tf) {
    tf = tf || 'D'; const t = BT[tf];
    if (!t || t.state === 'off') return Promise.resolve();
    if (t.p) return t.p;
    t.state = 'loading';
    const get = app && app.load ? app.load(TFS[tf].file) : Promise.resolve(null);
    t.p = Promise.resolve(get).then((d) => {
      if (d && Array.isArray(d.rows) && d.rows.length) {
        t.rows = {}; d.rows.forEach((r) => { t.rows[r[0]] = r; }); t.asof = d.asof || ''; t.nc = d.n_close || 0; t.nh = d.n_hl || 0;
        const ls = d.rows.map((r) => r[2].length + 1).sort((x, y) => x - y); t.med = ls[Math.floor(ls.length / 2)] || 0;
        t.state = 'ok';
      } else t.state = 'fail';
    }).catch(() => { t.state = 'fail'; });
    return t.p;
  }
  const loadBars = (app) => loadTf(app, 'D');
  const barsOk = (tf) => BT[tf || 'D'].state === 'ok';
  const barsOf = (code, tf) => {
    const t = BT[tf || 'D'];
    if (!t.rows || !t.rows[code]) return null;
    return t.dec[code] || (t.dec[code] = decode(t.rows[code], tf || 'D'));
  };
  /* 這個週期「最多可用多長的參數」：多數股票的 K 棒數（med）與檔內上限（nc／nh）。給畫面提示用 */
  const tfInfo = (tf) => { const t = BT[tf || 'D']; return { state: t.state, med: t.med, nc: t.nc, nh: t.nh, asof: t.asof }; };

  /* ---------------- 算一條條件 ---------------- */
  /* 回 {label, txt, thTxt, pass, skip?}；取不到值（資料不足）＝不符合，不猜（跟 explore.js 舊版 check() 同原則） */
  function evalCond(c, r) {
    const pt = parts(c);
    if (c.t === 'f') {
      const f = FIELDS[c.f];
      if (f.skip && f.skip(r)) return { label: f.label, txt: '金融業無此項，略過', thTxt: '', pass: true, skip: true };
      let v = null; try { v = f.get(r); } catch (e) { v = null; }
      const na = (f.na && f.na(r)) || '無資料';
      if (f.bool) return { label: f.label, val: v, txt: ok(v) ? f.fmt(v) : na, thTxt: '', pass: ok(v) && v >= 1 };
      return { label: f.label, val: v, txt: ok(v) ? f.fmt(v) : na, thTxt: pt.th, pass: ok(v) && OPS[c.op](+v, c.v) };
    }
    if (c.t === 's') return evalS(c, r);
    const d = TYPES[c.t], tf = c.tf || 'D', b = barsOf(r.code, tf);
    let out = null; if (b) { try { out = d.calc(b, c.p); } catch (e) { out = null; } }
    if (!out) return { label: pt.label, txt: !barsOk(tf) ? (BT[tf].state === 'loading' ? '載入中' : '週期資料未載入') : (b ? 'K 棒不足' : '無此週期資料'), thTxt: pt.th, pass: false };
    if (d.v) return { label: pt.label, val: out.v, txt: out.txt, thTxt: pt.th, pass: ok(out.v) && OPS[c.op](out.v, c.v) };
    return { label: pt.label, txt: out.txt, thTxt: '', pass: !!out.pass };
  }
  /* 卡片右側那一個關鍵指標（技術面用日 K 現算） */
  function metric(code, t, p) {
    const b = barsOf(code), d = TYPES[t]; if (!b || !d) return null;
    try { const o = d.calc(b, Object.assign(T_(t).p, p || {})); return o ? o.v : null; } catch (e) { return null; }
  }


  /* ---------------- 期間欄位（自訂組合篩選：基本／籌碼／消息面的「期間」） ----------------
     歷史來自 site/data/combo_hist.json（build_payload 逐檔從已組好的 page 與切片抽，序列 舊→新）。
     mode：win＝近 N 期「每期都達標」或「平均達標」；sum＝近 N 日合計；chg＝N 日變化率 %；chgpp＝N 週變化（百分點）；
           cnt＝近 N 日則數（hist 內 3 格 7／30／90 日）；fut＝未來 N 日內有（距會議日／除權息日 0～N 天）。
     per：[值, 顯示名, 不可用原因（有就反灰）]。期間不夠長的個股＝「資料不足」，不拿短的湊數。 */
  const H = { state: 'idle', by: null, p: null, asof: '', newsFrom: '', mopsFrom: '' };
  function loadHist(app) {
    if (H.p) return H.p;
    H.state = 'loading';
    const get = app && app.load ? app.load('combo_hist') : Promise.resolve(null);
    H.p = Promise.resolve(get).then((d) => {
      if (d && Array.isArray(d.rows) && d.rows.length) {
        H.by = {}; d.rows.forEach((row) => { const o = {}; d.cols.forEach((k, i) => { o[k] = row[i]; }); H.by[o.code] = o; });
        H.asof = d.asof || ''; H.newsFrom = d.news_from || ''; H.mopsFrom = d.mops_from || ''; H.state = 'ok';
      } else H.state = 'fail';
    }).catch(() => { H.state = 'fail'; });
    return H.p;
  }
  const yrs = (a) => a.map((n) => [n, `近 ${n} 年`]);
  const days = (a) => a.map((n) => [n, `近 ${n} 日`]);
  const SF = {
    /* 基本面 */
    roey: { cat: 'fund', label: 'ROE（逐年）', ser: 'roey', mode: 'win', per: yrs([1, 3, 5]), v: VSP(10, -50, 100, 0.5, '%'), fmt: FMT.pct, freq: '年（年報）' },
    epsy: { cat: 'fund', label: '年度 EPS', ser: 'epsy', mode: 'win', per: yrs([1, 3, 5]), v: VSP(0, -50, 500, 0.5, ' 元', '>'), fmt: (v) => `${n1(v, 2)} 元`, freq: '年（年報）' },
    gmq: { cat: 'fund', label: '毛利率（單季）', ser: 'gmq', mode: 'win', per: [[1, '最新一季'], [4, '近四季'], [12, '近三年（12 季）'], [20, '近五年（20 季）']], v: VSP(20, -100, 100, 0.5, '%'), fmt: FMT.pct, freq: '季', skip: (r) => r.fin },
    epsq: { cat: 'fund', label: '單季 EPS', ser: 'epsq', mode: 'win', per: [[1, '最新一季'], [4, '近四季'], [12, '近三年（12 季）'], [20, '近五年（20 季）']], v: VSP(0, -50, 100, 0.1, ' 元', '>'), fmt: (v) => `${n1(v, 2)} 元`, freq: '季' },
    ryy: { cat: 'fund', label: '月營收年增', ser: 'ryy', mode: 'win', per: [[1, '最新 1 個月'], [3, '近 3 個月'], [6, '近 6 個月'], [12, '近 12 個月'], [36, '近 3 年（36 個月）'], [60, '近 5 年（60 個月）']], v: VSP(0, -100, 1000, 1, '%', '>'), fmt: FMT.pct, freq: '月' },
    dyy: { cat: 'fund', label: '現金殖利率（逐年）', ser: 'dyy', mode: 'win', per: yrs([1, 3, 5]), v: VSP(4, 0, 30, 0.1, '%'), fmt: FMT.pct2, freq: '年' },
    dcy: { cat: 'fund', label: '每股現金股利（逐年）', ser: 'dcy', mode: 'win', per: yrs([1, 3, 5]), v: VSP(0, 0, 500, 0.1, ' 元', '>'), fmt: (v) => `${n1(v, 2)} 元`, freq: '年' },
    /* 籌碼面 */
    fi: { cat: 'chip', label: '外資買賣超合計', ser: 'fi', mode: 'sum', per: days([1, 5, 10, 20, 60]), v: VSP(1000, -1000000, 1000000, 100, ' 張'), fmt: FMT.lot, freq: '日' },
    tr: { cat: 'chip', label: '投信買賣超合計', ser: 'tr', mode: 'sum', per: days([1, 5, 10, 20, 60]), v: VSP(100, -1000000, 1000000, 50, ' 張'), fmt: FMT.lot, freq: '日' },
    tt: { cat: 'chip', label: '三大法人買賣超合計', ser: 'tt', mode: 'sum', per: days([1, 5, 10, 20, 60]), v: VSP(1000, -1000000, 1000000, 100, ' 張'), fmt: FMT.lot, freq: '日' },
    mb: { cat: 'chip', label: '融資餘額變化', ser: 'mb', mode: 'chg', per: days([1, 5, 10, 20, 60]), v: VSP(-5, -100, 1000, 1, '%', '<='), fmt: FMT.sgpct, freq: '日', min: 100 },
    sb: { cat: 'chip', label: '融券餘額變化', ser: 'sb', mode: 'chg', per: days([1, 5, 10, 20, 60]), v: VSP(20, -100, 1000, 1, '%'), fmt: FMT.sgpct, freq: '日', min: 100 },
    bg: { cat: 'chip', label: '千張大戶持股比變化', ser: 'bg', mode: 'chgpp', per: [[1, '近 1 週'], [2, '近 2 週'], [4, '近 4 週'], [8, '近 8 週']], v: VSP(0.3, -20, 20, 0.1, ' 個百分點'), fmt: FMT.pp, freq: '週' },
    b4: { cat: 'chip', label: '400 張大戶持股比變化', ser: 'b4', mode: 'chgpp', per: [[1, '近 1 週'], [2, '近 2 週'], [4, '近 4 週'], [8, '近 8 週']], v: VSP(0.3, -20, 20, 0.1, ' 個百分點'), fmt: FMT.pp, freq: '週' },
    /* 消息面 */
    nw: { cat: 'news', label: '新聞則數', ser: 'nw', mode: 'cnt', per: [[7, '近 7 日', 0], [30, '近 30 日', 1], [90, '近 90 日', 2]], v: VSP(3, 0, 500, 1, ' 則'), fmt: FMT.cnt, freq: '日', from: 'newsFrom' },
    mp: { cat: 'news', label: '重大訊息則數', ser: 'mp', mode: 'cnt', per: [[7, '近 7 日', 0], [30, '近 30 日', 1], [90, '近 90 日', 2]], v: VSP(1, 0, 500, 1, ' 則'), fmt: FMT.cnt, freq: '日', from: 'mopsFrom' },
    bbn: { cat: 'news', label: '庫藏股相關重訊則數', ser: 'bbn', mode: 'cnt', per: [[7, '近 7 日', 0], [30, '近 30 日', 1], [90, '近 90 日', 2]], v: VSP(1, 0, 50, 1, ' 則'), fmt: FMT.cnt, freq: '日', from: 'mopsFrom' },
    cff: { cat: 'news', label: '法說會（已公告）', ser: 'confd', mode: 'fut', per: [[7, '未來 7 日內'], [30, '未來 30 日內'], [60, '未來 60 日內', '法說會只收已公告、會議日在 30 天內的']], fmt: (v) => `距會議日 ${v} 天`, freq: '日', bool: true },
    exf: { cat: 'news', label: '除權息（已公告）', ser: 'exd', mode: 'fut', per: [[7, '未來 7 日內'], [30, '未來 30 日內'], [60, '未來 60 日內']], fmt: (v) => `距除權息 ${v} 天`, freq: '日', bool: true },
  };
  const SF_ORDER = {
    fund: ['roey', 'epsy', 'gmq', 'epsq', 'ryy', 'dyy', 'dcy'],
    chip: ['fi', 'tr', 'tt', 'mb', 'sb', 'bg', 'b4'],
    news: ['nw', 'mp', 'bbn', 'cff', 'exf'],
  };
  /* 期間不可用的原因（空字串＝可用）：資料來源本身沒有那麼長，就照實反灰 */
  function perWhy(f, p) {
    if (p[2]) return p[2];
    if (f.from && H.state === 'ok' && H[f.from] && H.asof) {
      const have = Math.round((Date.parse(H.asof) - Date.parse(H[f.from])) / 864e5) + 1;
      if (have < p[0]) return `資料只從 ${H[f.from]} 起（約 ${have} 天）`;
    }
    return '';
  }
  function validateS(c) {
    const f = SF[c.f]; if (!f) return '未知欄位';
    const p = f.per.find((x) => x[0] === c.per); if (!p) return '期間錯誤';
    const w = perWhy(f, p); if (w) return w;
    if (f.bool) return '';
    if (!OPS[c.op]) return '比較方式錯誤';
    if (f.mode === 'win' && c.agg !== 'all' && c.agg !== 'avg') return '達標方式錯誤';
    return chkNum({ label: '門檻', min: f.v.min, max: f.v.max, step: f.v.step }, c.v);
  }
  const perName = (f, n) => (f.per.find((x) => x[0] === n) || [0, ''])[1];
  function labelS(c) { const f = SF[c.f]; return `${f.label}（${perName(f, c.per)}${f.mode === 'win' && c.per > 1 ? (c.agg === 'avg' ? '平均' : '每期') : ''}）`; }
  function partsS(c) {
    const f = SF[c.f]; if (f.bool) return { label: `${f.label}・${perName(f, c.per)}`, th: '' };
    return { label: labelS(c), th: `${OPT[c.op]} ${f.fmt(c.v)}` };
  }
  function evalS(c, r) {
    const f = SF[c.f], pt = partsS(c), nm = pt.label;
    if (f.skip && f.skip(r)) return { label: nm, txt: '金融業無此項，略過', thTxt: '', pass: true, skip: true };
    const no = (t) => ({ label: nm, txt: t, thTxt: pt.th, pass: false });
    if (f.mode === 'fut') {
      const d = r[f.ser === 'confd' ? 'confd' : 'exd'];
      if (!ok(d)) return no(f.ser === 'exd' && !r.exOk ? '無資料' : '近期沒有已公告的');
      return { label: nm, val: d, txt: f.fmt(d), thTxt: '', pass: d >= 0 && d <= c.per };
    }
    const h = H.by && H.by[r.code];
    if (!h) return no(H.state === 'loading' ? '載入中' : '無資料');
    const s = h[f.ser], n = c.per, T = OPS[c.op];
    if (f.mode === 'cnt') {
      const i = f.per.find((x) => x[0] === n)[2], v = s && s[i];
      return ok(v) ? { label: nm, val: v, txt: f.fmt(v), thTxt: pt.th, pass: T(v, c.v) } : no('無資料');
    }
    if (!Array.isArray(s) || !s.length) return no('無資料');
    if (f.mode === 'sum') {
      if (s.length < n) return no('資料不足');
      const v = s.slice(-n).reduce((a, x) => a + x, 0);
      return { label: nm, val: v, txt: f.fmt(v), thTxt: pt.th, pass: T(v, c.v) };
    }
    if (f.mode === 'chg' || f.mode === 'chgpp') {
      if (s.length < n + 1) return no('資料不足');
      const a = s[s.length - 1], b0 = s[s.length - 1 - n];
      if (!ok(a) || !ok(b0)) return no('無資料');
      if (f.mode === 'chg') { if (b0 < (f.min || 0)) return no('基期太小'); const v = (a / b0 - 1) * 100; return { label: nm, val: v, txt: f.fmt(v), thTxt: pt.th, pass: T(v, c.v) }; }
      const v = a - b0; return { label: nm, val: v, txt: f.fmt(v), thTxt: pt.th, pass: T(v, c.v) };
    }
    /* win */
    if (s.length < n) return no(`只有 ${s.length} ${f.freq.charAt(0) === '月' ? '個月' : f.freq.charAt(0)}資料`);
    const w = s.slice(-n);
    if (w.some((x) => !ok(x))) return no('有缺值');
    if (c.agg === 'avg' && n > 1) { const v = w.reduce((a, x) => a + x, 0) / n; return { label: nm, val: v, txt: `平均 ${f.fmt(v)}`, thTxt: pt.th, pass: T(v, c.v) }; }
    const pass = w.every((x) => T(x, c.v));
    return { label: nm, val: w[w.length - 1], txt: n === 1 ? f.fmt(w[0]) : w.slice(-6).map((x) => n1(x, f.fmt === FMT.pct2 || f.v.step < 1 ? 1 : 0)).join('／') + (n > 6 ? '…' : ''), thTxt: pt.th, pass };
  }
  const newS = (id) => { const f = SF[id], c = { t: 's', f: id, per: f.per.find((x) => !x[2])[0], op: f.bool ? '>=' : f.v.op, v: f.bool ? 1 : f.v.def }; if (f.mode === 'win') c.agg = 'all'; return c; };

  /* ---------------- 組合篩選的儲存（每個面向一份，localStorage tw.explore.combo.v1） ---------------- */
  const CKEY = 'tw.explore.combo.v1';
  const AKEY = 'tw.explore.combo.all.v1';   // 「全部」分頁跨面向組合另存一份
  const faceOf = (c) => (c.t === 's' ? SF[c.f].cat : c.t === 'f' ? FIELDS[c.f].cat : 'tech');
  function goodList(a) {
    if (!Array.isArray(a) || a.length > 12) return [];
    return a.filter((c) => { try { return c && (c.t === 's' ? SF[c.f] : (c.t === 'f' ? FIELDS[c.f] : TYPES[c.t])) && !validate(c); } catch (e) { return false; } });
  }
  function loadCombo() {
    const out = {};
    let o = null; try { o = JSON.parse(localStorage.getItem(CKEY) || 'null'); } catch (e) { o = null; }
    ['tech', 'fund', 'chip', 'news'].forEach((cat) => {
      const good = o && o.v === 1 && o.faces ? goodList(o.faces[cat]) : [];
      if (good.length) out[cat] = good;
    });
    let al = null; try { al = JSON.parse(localStorage.getItem(AKEY) || 'null'); } catch (e) { al = null; }
    const g = al && al.v === 1 ? goodList(al.conds) : [];
    if (g.length) out.all = g;
    return out;
  }
  function saveCombo(st) {
    try {
      const faces = {}; Object.keys(st).forEach((k) => { if (k !== 'all') faces[k] = st[k]; });
      localStorage.setItem(CKEY, JSON.stringify({ v: 1, faces }));
      localStorage.setItem(AKEY, JSON.stringify({ v: 1, conds: st.all || [] }));
    } catch (e) { /* 無痕等 */ }
  }
  function newComboCond(cat, id) {
    if (cat === 'tech') { const c = T_(id); c.tf = 'D'; return c; }
    return SF[id] ? newS(id) : newCond(cat, id);
  }

  /* ---------------- 儲存（localStorage；登入同步目前沒有通用的使用者偏好 API，見 HANDOFF） ---------------- */
  const clone = (x) => JSON.parse(JSON.stringify(x));
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  function load() {
    let o = null; try { o = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { o = null; }
    const cards = {};
    if (o && o.v === 1 && o.cards && typeof o.cards === 'object') {
      Object.keys(o.cards).forEach((id) => {
        const a = o.cards[id];
        if (!DEF[id] || !Array.isArray(a) || !a.length || a.length > 12) return;
        let good = true; a.forEach((c) => { try { if (!c || validate(c)) good = false; } catch (e) { good = false; } });
        if (good && !same(a, DEF[id])) cards[id] = clone(a);
      });
    }
    return { cards };
  }
  function save(st) { try { localStorage.setItem(KEY, JSON.stringify({ v: 1, cards: st.cards })); } catch (e) { /* 無痕等 */ } }
  function newCond(cat, id) {
    if (cat === 'tech') return T_(id);
    const f = FIELDS[id]; return f.bool ? FB_(id) : F_(id);
  }

  window.TwStrat = { TYPES, TECH_ORDER, FIELDS, FIELD_ORDER, DEF, MA_STD, OPT, validate, parts, condText, evalCond, metric,
    loadBars, barsOk, barsOf, barsState: () => B.state, barsAsof: () => B.asof, load, save, same, clone, newCond, KEY,
    TFS, TF_ORDER, loadTf, tfInfo, tfState: (tf) => BT[tf].state, SF, SF_ORDER, perWhy, perName, loadHist, histState: () => H.state,
    histInfo: () => ({ asof: H.asof, newsFrom: H.newsFrom, mopsFrom: H.mopsFrom }), loadCombo, saveCombo, newComboCond, faceOf, CKEY, AKEY };
})();
