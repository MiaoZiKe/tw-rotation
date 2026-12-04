/* ============================================================================
   選股策略「自訂組合篩選」—— site/strategy_combo.js（Andy 2026-12-04）
   ----------------------------------------------------------------------------
   Andy 原話：「需要在不同面下方新增一個區塊，是所有設定可以一起設定不是都分開。舉例：技術面可能需要除了設定
   20MA 以上、KD、RSI，也要金色交叉，並且還可以設定哪個時間週期，例如 15min 1H 4H 1D 1W 1M 1Season 1Y」
   「依據我的概念做其他面出來」（每個面向都一樣：條件＋期間，全部一起設定）。

   這支只管畫面與互動；條件怎麼算、參數範圍、各週期的 K 線與期間歷史都在 strategy_params.js（TwStrat），
   不另寫一套指標公式。名單排序＝近 20 日平均成交值，不是推薦名次。
   explore.js 在每個面向的卡片牆下方呼叫 TwCombo.mount(ctx)；ctx 給名單資料與畫面小工具。
   ============================================================================ */
(function () {
  'use strict';
  const TS = () => window.TwStrat;
  const ok = (v) => v != null && isFinite(v);
  const esc = (x) => String(x == null ? '' : x).replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const n1 = (v, d) => (ok(v) ? Number(v).toFixed(d == null ? 1 : d) : '—');
  const MAXC = 12, SHOW0 = 15, SHOW_STEP = 30, SHOW_MAX = 300;
  const NAME = { tech: '技術面', fund: '基本面', chip: '籌碼面', news: '消息面' };
  /* 沒有「期間」可選的既有欄位，固定顯示它的更新頻率（口徑照該欄位本身，不假裝可以改） */
  const FREQ = { roe: '最新（近四季・季）', gm: '最新（近四季・季）', eps_pos: '最新（近四季・季）', pepct: '最新（日）', pe: '最新（日）', ry: '最新（月）', rs: '最新（月）',
    rec: '最新（月）', dy: '最新（近 12 個月）', dv: '最新（年）', pb: '最新（日）', debt: '最新（季）', bd: '目前連續（日）', td: '目前連續（日）', fd: '目前連續（日）',
    ftd: '目前連續（日）', big: '最新（週）', bw: '近 1 週', bigw: '目前連續（週）', b400: '最新（週）', b400w: '目前連續（週）', mg5: '近 5 日', ssr: '最新（日）',
    sbal: '最新（日）', r5: '近 5 日', n7: '近 7 日', nr: '近 7 日 ÷ 前 4 週', conf: '已公告', confd: '已公告', thh: '最新（日）', thu: '今日 − 5 日平均',
    exd: '已公告', npun: '最新（日）', ntc: '近 5 個交易日', bb: '近 90 日' };
  const ST = { shown: {}, tok: 0, st: null };
  let CTX = null;
  const $ = (s, r) => (r || document).querySelector(s);

  const cap = () => (window.TwQuota ? window.TwQuota.pick('explore.combo.custom') : Infinity);
  const conds = (cat) => { if (!ST.st) ST.st = TS().loadCombo(); return ST.st[cat] || (ST.st[cat] = []); };
  const persist = () => { const o = {}; Object.keys(ST.st).forEach((k) => { if (ST.st[k].length) o[k] = ST.st[k]; }); TS().saveCombo(o); };

  /* ---------------- 一列條件的畫面 ---------------- */
  const optH = (opts, cur) => opts.map(([v, t, off]) => `<option value="${esc(v)}"${String(v) === String(cur) ? ' selected' : ''}${off ? ' disabled' : ''}>${esc(t)}</option>`).join('');
  const opSel = (i, op) => `<select class="cb-sel cb-op" data-i="${i}" data-op="1" aria-label="比較">${['>=', '<=', '>', '<'].map((o) => `<option value="${o}"${o === op ? ' selected' : ''}>${TS().OPT[o]}</option>`).join('')}</select>`;
  const vInp = (i, v, sp) => `<input type="number" class="cb-in cb-v" inputmode="decimal" data-i="${i}" data-v="1" value="${v}" min="${sp.min}" max="${sp.max}" step="${sp.step}" aria-label="門檻"><span class="cb-l">${esc((sp.unit || '').trim())}</span>`;
  const PL = { n: '週期', m1: '平滑 1', m2: '平滑 2', k: '根數', a: '短均線週期', b: '長均線週期', f: '快線週期', s: '慢線週期', g: '訊號線週期', kx: 'K 上限' };
  function techTokens(c, i) {
    const T = TS(), d = T.TYPES[c.t];
    /* 週期不是日：「近 3 日內」改成「近 3 週內」，跟結果表欄名同一套說法 */
    const u = (c.tf && c.tf !== 'D' && T.TFS[c.tf]) ? (x) => x.replace('今日量', '本期量').replace(/日/g, T.TFS[c.tf].unit.replace('根 4 小時', '個 4 小時')) : (x) => x;
    return d.tpl.map((tk) => {
      if (typeof tk === 'string') return `<span class="cb-l">${esc(u(tk))}</span>`;
      if (tk.op) return opSel(i, c.op);
      if (tk.v) return vInp(i, c.v, d.v);
      if (tk.when && !tk.when(c.p)) return '';
      const q = d.params.find((x) => x.k === tk.k);
      const pre = tk.pre ? `<span class="cb-l">${esc(u(tk.pre))}</span>` : '', post = tk.post ? `<span class="cb-l">${esc(u(tk.post))}</span>` : '';
      if (q.kind === 'sel') return `${pre}<select class="cb-sel" data-i="${i}" data-k="${q.k}" aria-label="${esc(q.k)}">${optH(q.opts, c.p[q.k])}</select>${post}`;
      if (q.kind === 'ns') {
        const have = c.p.ns, all = [...new Set([...T.MA_STD, ...have])].sort((x, y) => x - y);
        return `<span class="cb-ns">${all.map((n) => `<button type="button" class="cb-chp${have.includes(n) ? ' on' : ''}" data-nsto="${i}" data-n="${n}" aria-pressed="${have.includes(n)}">MA${n}</button>`).join('')}<input type="number" class="cb-in cb-nsadd" data-nsin="${i}" min="2" max="250" step="1" placeholder="自訂" aria-label="自訂均線週期"><button type="button" class="cb-btn" data-nsadd="${i}">加入</button></span>`;
      }
      return `${pre}<input type="number" class="cb-in" inputmode="decimal" data-i="${i}" data-k="${q.k}" value="${c.p[q.k]}" min="${q.min}" max="${q.max}" step="${q.step}" aria-label="${esc(PL[q.k] || q.k)}">${post}`;
    }).join('');
  }
  function tfSel(c, i) {
    const T = TS();
    return `<label class="cb-per"><span class="cb-l">時間週期</span><select class="cb-sel cb-tf" data-i="${i}" data-tf="1" aria-label="時間週期">${T.TF_ORDER.map((k) => {
      const f = T.TFS[k]; return `<option value="${k}"${(c.tf || 'D') === k ? ' selected' : ''}${f.file ? '' : ' disabled'}>${esc(f.label)}${f.file ? '' : `（${f.off}）`}</option>`;
    }).join('')}</select></label>`;
  }
  function tfNote(c) {
    const tf = c.tf || 'D'; if (tf === 'D') return '';
    const T = TS(), f = T.TFS[tf], t = T.tfInfo(tf);
    if (t.state === 'loading' || t.state === 'idle') return `${f.label}線資料載入中…`;
    if (t.state !== 'ok') return `${f.label}線資料載入失敗，這條暫時算不出來`;
    const m = Math.max(2, t.med - 1);
    return `${f.label}線：多數股票有 ${t.med} 根 K 棒${f.note ? `（${f.note}）` : ''}。均線／RSI／MACD 週期請在 ${m} 以內、KD／量比／布林最多看最近 ${t.nh} 根；不夠長的股票會顯示「K 棒不足」，不硬算。`;
  }
  function fieldTokens(c, i) {
    const T = TS();
    if (c.t === 's') {
      const f = T.SF[c.f];
      const per = `<label class="cb-per"><span class="cb-l">期間</span><select class="cb-sel cb-pd" data-i="${i}" data-per="1" aria-label="期間">${optH(f.per.map((p) => { const w = T.perWhy(f, p); return [p[0], w ? `${p[1]}（${w}）` : p[1], !!w]; }), c.per)}</select></label>`;
      if (f.bool) return `<span class="cb-nm">${esc(f.label)}</span>${per}<span class="cb-l">＝ 有</span>`;
      const agg = f.mode === 'win' && c.per > 1 ? `<select class="cb-sel" data-i="${i}" data-agg="1" aria-label="達標方式">${optH([['all', '每期都'], ['avg', '平均']], c.agg)}</select>` : '';
      return `<span class="cb-nm">${esc(f.label)}</span>${per}${agg}${opSel(i, c.op)}${vInp(i, c.v, f.v)}`;
    }
    const f = T.FIELDS[c.f];
    const per = `<label class="cb-per"><span class="cb-l">期間</span><select class="cb-sel cb-pd" data-i="${i}" disabled aria-label="期間（固定）"><option>${esc(FREQ[c.f] || '最新')}</option></select></label>`;
    if (f.bool) return `<span class="cb-nm">${esc(f.label)}</span>${per}<span class="cb-l">＝ 是／有</span>`;
    return `<span class="cb-nm">${esc(f.label)}</span>${per}${opSel(i, c.op)}${vInp(i, c.v, f.v)}`;
  }
  function rowHTML(c, i, cat) {
    const body = cat === 'tech' ? `<span class="cb-nm">${esc(TS().TYPES[c.t].name)}</span>${techTokens(c, i)}${tfSel(c, i)}` : fieldTokens(c, i);
    const note = cat === 'tech' ? tfNote(c) : '';
    return `<div class="cb-r" data-i="${i}"><span class="cb-no">${i + 1}</span><div class="cb-rt">${body}</div>
      <button type="button" class="cb-del" data-del="${i}" aria-label="刪除第 ${i + 1} 條條件" title="刪除這條條件">×</button>
      <div class="cb-err" role="alert"></div>${note ? `<div class="cb-note">${esc(note)}</div>` : ''}</div>`;
  }
  const addOptions = (cat) => {
    const T = TS(), L = [];
    if (cat === 'tech') T.TECH_ORDER.forEach((id) => L.push([id, T.TYPES[id].name]));
    else {
      T.SF_ORDER[cat].forEach((id) => L.push([id, `${T.SF[id].label}（可選期間）`]));
      T.FIELD_ORDER[cat].forEach((id) => L.push([id, T.FIELDS[id].label]));
    }
    return L;
  };

  /* ---------------- 計算 ---------------- */
  async function ensure(cat) {
    const T = TS(), app = CTX.App(), need = [];
    const seen = new Set();
    conds(cat).forEach((c) => { if (c.t === 's') seen.add('hist'); else if (c.t !== 'f') seen.add(c.tf || 'D'); });
    seen.forEach((k) => need.push(k === 'hist' ? T.loadHist(app) : T.loadTf(app, k)));
    if (need.length) await Promise.all(need);
  }
  function run(cat) {
    const T = TS(), cs = conds(cat), R = CTX.R();
    const pool = cat === 'tech' ? R.filter((r) => T.barsOf(r.code, 'D')) : R;
    const out = { pool: pool.length, steps: [], rows: [] };
    if (!cs.length) return out;
    const res = pool.map((r) => ({ r, ev: cs.map((c) => { try { return T.evalCond(c, r); } catch (e) { return { label: '', txt: '算不出來', thTxt: '', pass: false }; } }) }));
    let live = res;
    cs.forEach((c, i) => { live = live.filter((x) => x.ev[i].pass); out.steps.push(live.length); });
    out.rows = live.sort((a, b) => b.r.tv - a.r.tv);
    return out;
  }
  function condHead(c) { const p = TS().condText(c); return p; }

  /* ---------------- 畫面 ---------------- */
  function tableHTML(cat, o, cs) {
    const k = ST.shown[cat] || SHOW0, rows = o.rows.slice(0, k);
    if (!o.rows.length) return '<div class="cb-none">目前沒有同時符合所有條件的公司。放寬其中一條，或看上面「累計家數」是從哪一條掉光的。</div>';
    const th = cs.map((c) => `<th scope="col" title="${esc(condHead(c))}">${esc(condHead(c))}</th>`).join('');
    const tr = rows.map(({ r, ev }, i) => `<tr data-code="${esc(r.code)}"><td class="cb-rk">${i + 1}</td>
      <td class="cb-co"><a href="#stock/${esc(r.code)}" class="cb-lk">${CTX.logo(r, 24)}<span class="cb-cn"><b>${esc(r.name)}</b><small>${esc(r.code)}</small></span></a></td>
      <td class="cb-px"><b>${n1(r.close, r.close >= 100 ? 1 : 2)}</b><small class="${CTX.chgCls(r.chg)}">${CTX.chgTxt(r.chg)}</small></td>
      <td class="cb-sp">${CTX.spark(r.code, 64, 24)}</td>
      ${ev.map((e) => `<td class="cb-v${e.pass ? ' y' : ' n'}"><span class="mk">${e.pass ? '✓' : '✗'}</span> ${esc(e.txt)}</td>`).join('')}</tr>`).join('');
    const more = o.rows.length > k ? `<button type="button" class="cb-btn" id="cbMore">展開更多（再看 ${Math.min(SHOW_STEP, o.rows.length - k, SHOW_MAX - k)} 家）</button>` : '';
    return `<div class="cb-tw"><table class="cb-t"><thead><tr><th>#</th><th>公司</th><th>現價／漲跌</th><th>走勢</th>${th}</tr></thead><tbody>${tr}</tbody></table></div>
      <div class="cb-tf2"><span>顯示 ${rows.length}／${o.rows.length} 家，依近 20 日平均成交值排序（不是推薦名次）</span>${more}</div>`;
  }
  function paintResult(cat) {
    const box = $('#cbRes'); if (!box) return;
    const cs = conds(cat);
    if (!cs.length) { box.innerHTML = '<div class="cb-empty" id="cbEmpty">還沒有條件。按上面「＋新增條件」選一個開始；所有條件會一起算，同時成立才入選。</div>'; return; }
    const o = run(cat);
    const fun = [`<li class="cb-f0"><span>全部</span><b data-n="${o.pool}">${o.pool.toLocaleString('en-US')}</b></li>`]
      .concat(o.steps.map((n, i) => `<li><span title="${esc(condHead(cs[i]))}">${i + 1}. ${esc(condHead(cs[i]).slice(0, 22))}</span><b data-n="${n}">${n.toLocaleString('en-US')}</b></li>`));
    box.innerHTML = `<div class="cb-sum" role="status">符合 <em id="cbCnt" data-n="${o.rows.length}">${o.rows.length.toLocaleString('en-US')}</em> 家
        <small>（累計家數：每多加一條就是在上一條的結果裡再篩）</small></div>
      <ol class="cb-fun" id="cbFun">${fun.join('')}</ol>${tableHTML(cat, o, cs)}`;
    CTX.upgrade(box);
  }
  function capNote(cat) {
    const c = cap(), n = conds(cat).length;
    if (c === Infinity) return '';
    return c === 0 ? '目前方案只能看這個區塊與說明；註冊後可以組合 3 條條件' : `已用 ${n}／${c} 條・Plus 以上不限條數`;
  }
  function paintAll(cat) {
    const root = $('#slCombo'); if (!root) return;
    const cs = conds(cat), c = cap(), full = c !== Infinity && cs.length >= c, lim = full || cs.length >= MAXC;
    const strat = CTX.strategies(cat);
    root.innerHTML = `<div class="cb-head"><h3>自訂組合篩選：${esc(NAME[cat])}</h3>
        <small class="cb-legal">依公開資料計算、非推薦名次，不構成投資建議</small></div>
      <p class="cb-hint">${cat === 'tech' ? '上面的卡片是一張一張看；這裡讓你把多個條件一起設定、全部同時成立才入選，而且每個條件可以選自己的時間週期（日／週／月／季／年／1 小時／4 小時）。例如「站上 MA20（日）」＋「KD 黃金交叉（週）」＋「RSI ≤ 70（日）」。'
        : '上面的卡片是一張一張看；這裡讓你把多個條件一起設定、全部同時成立才入選，而且每個條件可以選「期間」（例如 ROE 近 5 年每年都 ≥ 10%、外資近 20 日買超 ≥ 1,000 張）。沒有期間可選的欄位會固定顯示它的更新頻率。'}</p>
      <div class="cb-rows" id="cbRows">${cs.map((x, i) => rowHTML(x, i, cat)).join('')}</div>
      <div class="cb-foot">
        <select class="cb-sel" id="cbAdd" aria-label="新增條件"${lim ? ' disabled' : ''}><option value="">＋ 新增條件</option>${addOptions(cat).map(([id, t]) => `<option value="${id}">${esc(t)}</option>`).join('')}</select>
        <select class="cb-sel" id="cbFrom" aria-label="從策略卡帶入"${c === 0 ? ' disabled' : ''}><option value="">從策略卡帶入…</option>${strat.map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join('')}</select>
        <button type="button" class="cb-btn" id="cbClear"${cs.length ? '' : ' disabled'}>全部清除</button>
        <span class="cb-cap" id="cbCap" role="note">${esc(lim && !full ? `最多 ${MAXC} 條條件` : capNote(cat))}</span></div>
      <div id="cbRes" class="cb-res"></div>`;
    paintResult(cat);
  }
  /* 載入需要的資料 → 重算名單（資料還沒到之前先畫一次，條件格顯示「載入中」，不留空白） */
  async function refresh(cat) {
    const tok = ++ST.tok; paintResult(cat);
    try { await ensure(cat); } catch (e) { /* 單一檔載不到 → 該條顯示未載入 */ }
    if (tok !== ST.tok || CTX.cat() !== cat) return;
    paintAll(cat);
  }

  /* ---------------- 互動 ---------------- */
  let timer = 0;
  function errOf(row, msg) { const el = $('.cb-err', row); if (el) el.textContent = msg || ''; row.classList.toggle('bad', !!msg); }
  function onInput(e) {
    const el = e.target.closest('input.cb-in'); if (!el || el.matches('.cb-nsadd')) return;
    const cat = CTX.cat(), c = conds(cat)[+el.dataset.i]; if (!c) return;
    const v = el.value === '' ? NaN : Number(el.value);
    if (el.dataset.v) c.v = v; else c.p[el.dataset.k] = v;
    const row = el.closest('.cb-r'), err = TS().validate(c);
    errOf(row, err); el.classList.toggle('bad', !!err);
    clearTimeout(timer); if (!err) timer = setTimeout(() => { persist(); paintResult(cat); }, 300);
  }
  function onChange(e) {
    const el = e.target, cat = CTX.cat(), cs = conds(cat);
    if (el.id === 'cbAdd') {
      if (!el.value) return;
      const c = cap(); if ((c !== Infinity && cs.length >= c) || cs.length >= MAXC) { el.value = ''; return; }
      cs.push(TS().newComboCond(cat, el.value)); persist(); refresh(cat); paintAll(cat); return;
    }
    if (el.id === 'cbFrom') {
      const s = CTX.strategies(cat).find((x) => x.id === el.value); if (!s) return;
      const room = Math.min(cap(), MAXC) - cs.length;
      TS().clone(CTX.condsOf(s)).slice(0, Math.max(0, room)).forEach((x) => { if (cat === 'tech') x.tf = 'D'; cs.push(x); });
      persist(); refresh(cat); paintAll(cat); return;
    }
    const c = cs[+el.dataset.i]; if (!c || !el.matches('select.cb-sel')) return;
    if (el.dataset.op) c.op = el.value;
    else if (el.dataset.tf) c.tf = el.value;
    else if (el.dataset.per) c.per = Number(el.value);
    else if (el.dataset.agg) c.agg = el.value;
    else if (el.dataset.k) c.p[el.dataset.k] = el.value;
    const err = TS().validate(c); persist();
    if (err && !(el.dataset.tf)) { errOf(el.closest('.cb-r'), err); return; }
    refresh(cat); paintAll(cat);
  }
  function onClick(e) {
    const cat = CTX.cat(), cs = conds(cat);
    const d = e.target.closest('.cb-del');
    if (d) { cs.splice(+d.dataset.del, 1); persist(); paintAll(cat); return; }
    if (e.target.closest('#cbClear')) { cs.length = 0; persist(); paintAll(cat); return; }
    if (e.target.closest('#cbMore')) { ST.shown[cat] = Math.min(SHOW_MAX, (ST.shown[cat] || SHOW0) + SHOW_STEP); paintResult(cat); return; }
    const t = e.target.closest('.cb-chp');
    if (t) {
      const c = cs[+t.dataset.nsto], n = +t.dataset.n, a = c.p.ns, k = a.indexOf(n);
      if (k >= 0) a.splice(k, 1); else a.push(n);
      a.sort((x, y) => x - y); persist(); paintAll(cat); return;
    }
    const ad = e.target.closest('[data-nsadd]');
    if (ad) {
      const i = +ad.dataset.nsadd, inp = $(`.cb-nsadd[data-nsin="${i}"]`), n = Number(inp.value), c = cs[i], row = ad.closest('.cb-r');
      if (!Number.isInteger(n) || n < 2 || n > 250) return errOf(row, '均線週期要是 2 到 250 的整數');
      if (c.p.ns.includes(n)) return errOf(row, '這條均線已經選了');
      if (c.p.ns.length >= 6) return errOf(row, '最多選 6 條均線');
      c.p.ns.push(n); c.p.ns.sort((x, y) => x - y); persist(); paintAll(cat);
    }
  }

  function mount(ctx) {
    CTX = ctx;
    const root = $('#slCombo'); if (!root) return;
    if (!root.dataset.bound) {
      root.dataset.bound = '1';
      root.addEventListener('input', onInput); root.addEventListener('change', onChange); root.addEventListener('click', onClick);
    }
    const cat = ctx.cat();
    paintAll(cat); refresh(cat);
  }
  window.TwCombo = { mount, conds: (cat) => conds(cat), run, cap };
})();
