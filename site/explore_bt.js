/* 策略選股 v2 第 D 批：「我的策略」頁的回測區塊（設定列＋績效卡＋淨值回撤簡圖＋逐筆交易表）。
 * 引擎在 site/bt/bt_api.js（TwBt.run／TwBt.check，Web Worker，不卡畫面）；這支只管畫面與額度，不碰計算。
 * 規劃書 docs/site_plan/20261205_策略選股v2規劃.md §2.2 ③④⑧。K 線進出場標記與回撤同軸屬 E 批，這批只放淨值＋回撤簡圖。
 * 為什麼狀態放在模組變數：組合篩選區塊每次重畫都會重建 #xpBt，使用者設好的期間、已跑出的結果不能跟著消失。
 * 紅線：勝率一律旁附樣本數；固定提醒文字不能省；不能回測的條件明講原因，不編數字。 */
(function () {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const NOTE = '歷史模擬結果，已扣除手續費、證交稅與滑價；過去績效不代表未來；回測結果不是績效保證，不構成任何投資建議或參考。';
  const TRADE_PAGE = 50;
  let CTX = null, bound = false, obs = null, seq = 0;
  /* 每個「我的策略」頁籤各自一份：設定、狀態、結果 */
  const BY = {};
  const tabId = () => (CTX && CTX.tabId ? CTX.tabId() : '');
  const S = () => (BY[tabId()] || (BY[tabId()] = { years: 1, start: '', end: '', exit: 'cond', days: 10, stop: '', take: '', maxPos: 10, open: null, busy: false, prog: null, res: null, err: '', ck: null, shown: TRADE_PAGE, note: '' }));
  const conds = () => (CTX && CTX.conds ? CTX.conds() : []);
  const pct = (v, d) => (v == null || !isFinite(v) ? '—' : `${(v * 100).toFixed(d == null ? 1 : d)}%`);
  const sgn = (v) => (v == null || !isFinite(v) ? '' : v > 0 ? 'up' : v < 0 ? 'down' : '');
  const num = (v, d) => (v == null || !isFinite(v) ? '—' : Number(v).toFixed(d == null ? 2 : d));
  const px = (v) => (v == null || !isFinite(v) ? '—' : Number(v).toFixed(Number(v) >= 100 ? 1 : 2));
  const REASON = { cond: '條件失效', stop: '停損', take: '停利', fixed: '持有到期', maxhold: '最長持有', delist: '下市', open_end: '仍持有' };
  const quota = () => window.TwQuota || null;
  /* 期間上限（年）：explore.bt.span；連不到會員伺服器時 pick 回不限 */
  const spanCap = () => { try { return quota() ? quota().pick('explore.bt.span') : Infinity; } catch (e) { return Infinity; } };
  const runLeft = () => { try { const q = quota(); return q && q.left ? q.left('explore.bt.run') : Infinity; } catch (e) { return Infinity; } };

  function blockedList() {
    const ck = S().ck; if (!ck || !ck.status) return [];
    const cs = conds();
    return ck.status.map((s, i) => (s && !s.ok ? { i, reason: s.reason, c: cs[i] } : null)).filter(Boolean);
  }
  /* 條件說明文字（沿用 TwStrat.condText；沒有就退回條件代號） */
  const condName = (c) => { try { return window.TwStrat.condText(c); } catch (e) { return c && (c.t || c.f) || '條件'; } };

  function periodOk(st) {
    const cap = spanCap();
    if (st.years === 'd') {
      if (!st.start || !st.end) return { ok: false, why: '請選起訖日期' };
      const d = (new Date(st.end) - new Date(st.start)) / 86400000;
      if (!(d > 0)) return { ok: false, why: '結束日要晚於開始日' };
      if (isFinite(cap) && d > cap * 366) return { ok: false, why: `目前方案期間上限 ${cap} 年` };
    } else if (isFinite(cap) && st.years > cap) return { ok: false, why: `目前方案期間上限 ${cap} 年` };
    return { ok: true, why: '' };
  }
  /* 回測鈕為什麼不能按（回傳一行字；空字串＝可以按） */
  function whyNo() {
    const st = S(), cs = conds();
    if (st.busy) return '回測進行中';
    if (!cs.length) return '請先在上面加入至少一個條件';
    const b = blockedList();
    if (b.length) return `有 ${b.length} 個條件不能回測：${b[0].reason}`;
    if (!st.ck) return '正在檢查條件…';
    const p = periodOk(st); if (!p.ok) return p.why;
    if (quota() && runLeft() <= 0) return '今日回測次數已用完';
    return '';
  }

  function settingHTML() {
    const st = S(), cap = spanCap(), no = whyNo();
    const yb = [1, 3, 5].map((y) => { const lock = isFinite(cap) && y > cap; return `<button type="button" class="xb-p${st.years === y ? ' on' : ''}" data-yr="${y}" aria-pressed="${st.years === y}"${lock ? ' aria-disabled="true" title="目前方案期間上限 ' + cap + ' 年"' : ''}>${y} 年</button>`; }).join('');
    const left = runLeft();
    return `<div class="xb-row"><span class="xb-l">期間</span>${yb}<button type="button" class="xb-p${st.years === 'd' ? ' on' : ''}" data-yr="d" aria-pressed="${st.years === 'd'}">指定日期</button>
        ${st.years === 'd' ? `<input type="date" class="xb-in" id="xbStart" value="${esc(st.start)}" aria-label="開始日"><span>～</span><input type="date" class="xb-in" id="xbEnd" value="${esc(st.end)}" aria-label="結束日">` : ''}</div>
      <div class="xb-row"><span class="xb-l">出場</span>
        <select class="xb-in" id="xbExit" aria-label="出場方式"><option value="cond"${st.exit === 'cond' ? ' selected' : ''}>條件失效隔日出</option><option value="fixed"${st.exit === 'fixed' ? ' selected' : ''}>固定持有天數</option></select>
        ${st.exit === 'fixed' ? `<input type="number" class="xb-in xb-n" id="xbDays" min="1" max="250" step="1" value="${esc(st.days)}" aria-label="持有天數"><span>日</span>` : ''}
        <label class="xb-f">停損 <input type="number" class="xb-in xb-n" id="xbStop" min="1" max="50" step="1" placeholder="不設" value="${esc(st.stop)}" aria-label="停損百分比">%</label>
        <label class="xb-f">停利 <input type="number" class="xb-in xb-n" id="xbTake" min="1" max="500" step="1" placeholder="不設" value="${esc(st.take)}" aria-label="停利百分比">%</label>
        <label class="xb-f">最多持股 <input type="number" class="xb-in xb-n" id="xbMax" min="3" max="30" step="1" value="${esc(st.maxPos)}" aria-label="最多同時持有檔數">檔</label></div>
      <div class="xb-row xb-go"><button type="button" class="xb-run" id="xbRun"${no ? ' aria-disabled="true"' : ''}>${st.busy ? '回測中…' : '回測'}</button>
        <span class="xb-why" id="xbWhy" role="status">${esc(no || (isFinite(left) ? `今日還可回測 ${left} 次（同一組設定同一天只算一次）` : '進場：訊號隔日開盤；成本：手續費 0.1425%＋證交稅 0.3%＋滑價 0.1%'))}</span></div>`;
  }
  function blockHTML() {
    const b = blockedList(); if (!b.length) return '';
    return `<ul class="xb-blk" id="xbBlk" aria-label="不能回測的條件">${b.map((x) => `<li><b>${esc(condName(x.c))}</b>　${esc(x.reason)}</li>`).join('')}</ul>`;
  }
  function progHTML() {
    const st = S(); if (!st.busy) return '';
    const p = st.prog, pc = p && p.total ? Math.min(100, Math.round((p.loaded / p.total) * 100)) : 0;
    return `<div class="xb-prog" id="xbProg" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pc}"><i style="width:${pc}%"></i><span>載入歷史資料 ${pc}%</span></div>`;
  }
  function cardHTML(res) {
    const s = res.summary, tr = res.trades || [];
    const low = s.n_closed < 30;
    const cell = (l, v, sub, cls, id) => `<div class="xb-c${cls ? ' ' + cls : ''}"${id ? ` id="${id}"` : ''}><small>${esc(l)}</small><b>${v}</b>${sub ? `<em>${sub}</em>` : ''}</div>`;
    const bench = s.bench_cum != null ? `${pct(s.bench_cum)}<em>超額 <span class="${sgn(s.excess)}">${s.excess > 0 ? '+' : ''}${pct(s.excess)}</span></em>` : '<span class="muted">缺資料</span>';
    return `<div class="xb-cards" id="xbCards">
      ${cell('勝率', s.win_rate == null ? '—' : pct(s.win_rate, 0), `樣本 ${s.n_closed} 筆${s.sample_note ? '・' + esc(s.sample_note) : ''}`, low ? 'low' : '', 'xbWin')}
      ${cell('年化報酬', `<span class="${sgn(s.annual)}">${pct(s.annual)}</span>`, `累積 ${pct(s.cum_ret)}`, '', 'xbAnn')}
      ${cell('最大回撤 MDD', `<span class="down">${pct(s.mdd)}</span>`, '', '', 'xbMdd')}
      ${cell('獲利因子', num(s.profit_factor), `賺賠比 ${num(s.payoff)}`, '', 'xbPf')}
      ${cell('交易次數', String(tr.length), `進組合 ${s.n_portfolio} 筆・均持有 ${num(s.avg_hold, 0)} 日`, '', 'xbN')}
      <div class="xb-c" id="xbBench"><small>對比 0050（買進持有）</small><b>${bench}</b></div>
    </div>${low ? '<p class="xb-warn">樣本不足 30 筆，勝率參考性低；可放寬條件或拉長期間。</p>' : ''}`;
  }
  function tradesHTML(res) {
    const st = S(), tr = (res.trades || []).slice().sort((a, b) => (a.entry_date < b.entry_date ? 1 : -1));
    if (!tr.length) return '<p class="xb-warn" id="xbNone">這段期間沒有任何訊號進場（條件太嚴或期初已成立不追）。</p>';
    const nm = (c) => (CTX && CTX.nameOf ? CTX.nameOf(c) : '');
    const rows = tr.slice(0, st.shown).map((t) => `<tr data-code="${esc(t.code)}" class="xb-pk${t.in_portfolio ? '' : ' xb-skip'}${st.sel === t.code ? ' xb-sel' : ''}"${t.in_portfolio ? '' : ' title="持股已滿，未進入組合（不計入績效）"'}>
      <td class="xb-nm"><button type="button" class="xb-pick" data-pick="${esc(t.code)}" aria-label="看 ${esc(nm(t.code) || t.code)} 的 K 線與進出場"><b>${esc(nm(t.code) || t.code)}</b> <small>${esc(t.code)}</small></button><a class="xb-sp" href="#stock/${esc(t.code)}" title="到個股頁">個股頁</a></td>
      <td class="num">${esc(t.entry_date)}<small>${px(t.entry_px)}</small></td><td class="num">${t.status === 'open' ? '仍持有' : esc(t.exit_date)}<small>${px(t.exit_px)}</small></td>
      <td class="num ${sgn(t.net)}"><b>${t.net > 0 ? '+' : ''}${pct(t.net)}</b></td><td class="num">${t.hold_days}</td><td class="xb-rs">${esc(REASON[t.reason] || t.reason)}</td></tr>`).join('');
    return `<div class="xb-tw"><table class="xb-tbl" id="xbTbl"><thead><tr><th>股票</th><th>進場日／價</th><th>出場日／價</th><th>漲幅（已扣成本）</th><th>持有日</th><th>出場原因</th></tr></thead><tbody>${rows}</tbody></table></div>
      ${tr.length > st.shown ? `<button type="button" class="xb-more" id="xbMore">再顯示 ${Math.min(TRADE_PAGE, tr.length - st.shown)} 筆（共 ${tr.length} 筆）</button>` : `<p class="xb-cnt">共 ${tr.length} 筆</p>`}`;
  }
  const nameOf = (c) => (CTX && CTX.nameOf ? CTX.nameOf(c) : '');
  function resultHTML() {
    const st = S();
    if (st.err) return `<p class="xb-err" id="xbErr" role="alert">${esc(st.err)}</p>`;
    const res = st.res; if (!res) return '<p class="xb-hint" id="xbHint">設好期間與出場規則後按「回測」，會用歷史資料模擬這組條件的進出場，並列出每一筆交易。</p>';
    return `${cardHTML(res)}<div class="xb-ch"><div id="xbEq" class="xb-cv" aria-label="淨值曲線（起始 100）與回撤"></div></div>
      <div id="xbDetBox">${st.sel && res.byCode[st.sel] && window.TwXBtK ? window.TwXBtK.html(st.sel, res, nameOf) : ''}</div>
      <h4 class="xb-h">逐筆交易<small class="xb-hs">　點某一檔 → 上方展開 K 線進出場標記與回撤</small></h4>${tradesHTML(res)}`;
  }
  const bodyHTML = () => `<div class="xb-set" id="xbSet">${settingHTML()}</div>${blockHTML()}${progHTML()}<div id="xbRes" data-n="${S().n || 0}">${resultHTML()}</div><p class="xb-note">${NOTE}</p>`;
  function html() {
    const st = S(); if (st.open == null) st.open = (window.innerWidth || 1024) > 640;
    return `<div class="xp-bt xp-bt-on" id="xpBt" aria-label="回測"><button type="button" class="xp-bth xb-hd" id="xbTog" aria-expanded="${st.open}"><b>回測</b><span id="xbSum">${esc(summaryLine())}</span><i aria-hidden="true">${st.open ? '收起' : '展開'}</i></button>
      <div class="xb-body" id="xbBody"${st.open ? '' : ' hidden'}>${bodyHTML()}</div></div>`;
  }
  function summaryLine() {
    const st = S();
    return `${st.years === 'd' ? '指定日期' : st.years + ' 年'}・${st.exit === 'cond' ? '條件失效出場' : `持有 ${st.days} 日`}・最多 ${st.maxPos} 檔${st.res ? `・勝率 ${st.res.summary.win_rate == null ? '—' : pct(st.res.summary.win_rate, 0)}（${st.res.summary.n_closed} 筆）` : ''}`;
  }

  /* 淨值（左軸）＋回撤（下方）簡圖；圖容器一律走 App.chart（掛 ResizeObserver） */
  function drawChart() {
    const st = S(), res = st.res, el = $('#xbEq'); if (!res || !res.series || !el) return;
    const A = window.App || {}, se = res.series, cs = getComputedStyle(document.documentElement);
    const rise = cs.getPropertyValue('--rise').trim() || '#ff4d6d', fall = cs.getPropertyValue('--fall').trim() || '#2ee59d', cy = cs.getPropertyValue('--cyan').trim() || '#8fb2f2', mut = cs.getPropertyValue('--ink-3').trim() || '#9ba8c4';
    const pair = (a) => se.dates.map((d, i) => [d, a ? a[i] : null]);
    const opt = {
      animation: false, grid: [{ left: 44, right: 12, top: 28, height: '48%' }, { left: 44, right: 12, top: '68%', height: '20%' }],
      legend: { top: 0, textStyle: { color: mut, fontSize: 11 }, data: ['策略淨值', '0050'], selectedMode: false },
      tooltip: { trigger: 'axis', valueFormatter: (v) => (v == null ? '—' : Number(v).toFixed(2)) },
      xAxis: [{ type: 'category', data: se.dates, gridIndex: 0, axisLabel: { show: false }, axisTick: { show: false } }, { type: 'category', data: se.dates, gridIndex: 1, axisLabel: { color: mut, fontSize: 11 } }],
      yAxis: [{ type: 'value', scale: true, gridIndex: 0, axisLabel: { color: mut, fontSize: 11 }, splitLine: { lineStyle: { opacity: .25 } } },
        { type: 'value', gridIndex: 1, max: 0, axisLabel: { color: mut, fontSize: 11, formatter: (v) => `${(v * 100).toFixed(0)}%` }, splitLine: { lineStyle: { opacity: .25 } } }],
      series: [{ name: '策略淨值', type: 'line', showSymbol: false, data: se.equity, lineStyle: { width: 2, color: cy }, itemStyle: { color: cy } },
        ...(se.bench_equity ? [{ name: '0050', type: 'line', showSymbol: false, data: se.bench_equity, lineStyle: { width: 1, color: mut, type: 'dashed' }, itemStyle: { color: mut } }] : []),
        { name: '回撤', type: 'line', xAxisIndex: 1, yAxisIndex: 1, showSymbol: false, data: se.drawdown, areaStyle: { color: fall, opacity: .25 }, lineStyle: { width: 1, color: fall }, itemStyle: { color: fall }, tooltip: { valueFormatter: (v) => `${(v * 100).toFixed(1)}%` } }]
    };
    void rise; void pair;
    if (A.chart) A.chart(el, opt);
  }

  /* 局部重畫：不重建整個 #xpBt，免得輸入框失焦 */
  function repaintSet() { const e = $('#xbSet'); if (e) e.innerHTML = settingHTML(); const b = $('#xbBlk'), h = blockHTML(); if (b) b.outerHTML = h || '<span id="xbBlk" hidden></span>'; else if (h) { const s = $('#xbSet'); if (s) s.insertAdjacentHTML('afterend', h); } sum(); }
  /* 單檔明細（第 E 批，site/explore_bt_k.js）：選了哪一檔記在狀態裡，重畫結果區時跟著回來 */
  function mountDet() { const st = S(); if (window.TwXBtK) { if (st.sel && st.res && st.res.byCode[st.sel]) window.TwXBtK.mount(st.sel, st.res, nameOf); else window.TwXBtK.destroy(); } }
  function pick(code) {
    const st = S(); if (!st.res || !st.res.byCode[code] || !window.TwXBtK) return;
    st.sel = code;
    const box = $('#xbDetBox'); if (!box) return;
    box.innerHTML = window.TwXBtK.html(code, st.res, nameOf);
    document.querySelectorAll('#xbTbl tbody tr.xb-sel').forEach((r) => r.classList.remove('xb-sel'));
    document.querySelectorAll('#xbTbl tbody tr').forEach((r) => { if (r.dataset.code === code) r.classList.add('xb-sel'); });
    window.TwXBtK.mount(code, st.res, nameOf);
    try { box.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) { /* 舊瀏覽器 */ }
  }
  function unpick() {
    const st = S(); st.sel = null; const box = $('#xbDetBox'); if (box) box.innerHTML = '';
    document.querySelectorAll('#xbTbl tbody tr.xb-sel').forEach((r) => r.classList.remove('xb-sel'));
    if (window.TwXBtK) window.TwXBtK.destroy();
  }
  function sum() { const e = $('#xbSum'); if (e) e.textContent = summaryLine(); }
  function repaintRes() { const e = $('#xbRes'); if (!e) return; e.dataset.n = String(S().n || 0); e.innerHTML = resultHTML(); drawChart(); sum(); mountDet(); }
  function repaintProg() { const p = $('#xbProg'), h = progHTML(); if (p) { if (h) p.outerHTML = h; else p.remove(); } else if (h) { const r = $('#xbRes'); if (r) r.insertAdjacentHTML('beforebegin', h); } }
  function refreshRunBtn() { const b = $('#xbRun'), w = $('#xbWhy'); if (!b) return; const no = whyNo(); b.toggleAttribute('aria-disabled', !!no); if (b.getAttribute('aria-disabled') !== 'true') b.removeAttribute('aria-disabled'); if (w && no) w.textContent = no; }

  /* 條件名片反灰＋寫原因（title 與下方清單同一句） */
  function decorate() {
    const b = blockedList(), map = {}; b.forEach((x) => { map[x.i] = x.reason; });
    document.querySelectorAll('#cbChips .cb-card[data-i]').forEach((el) => {
      const i = +el.dataset.i, r = map[i];
      el.classList.toggle('xb-no', !!r);
      if (r) el.setAttribute('data-btno', r); else el.removeAttribute('data-btno');
      if (r) el.title = `不能回測：${r}`; else if (el.title && el.title.indexOf('不能回測') === 0) el.removeAttribute('title');
    });
  }
  async function recheck() {
    const my = ++seq, cs = conds();
    S().ck = null;
    if (!window.TwBt) { S().ck = { status: cs.map(() => ({ ok: true, reason: '' })), blocked: [], ok: cs.length > 0 }; }
    else { try { const c = await window.TwBt.check(cs.map((c) => Object.assign({}, c))); if (my !== seq) return; S().ck = c; } catch (e) { if (my !== seq) return; S().ck = { status: cs.map(() => ({ ok: true, reason: '' })), blocked: [], ok: cs.length > 0 }; } }
    repaintSet(); decorate();
  }
  /* 條件被改過：舊結果不再對得上條件，清掉免得誤導 */
  function refresh() {
    const st = S();
    if (st.res && st.sig !== JSON.stringify(conds())) { st.res = null; st.err = ''; repaintRes(); }
    recheck();
  }

  async function run() {
    const st = S(), no = whyNo(); if (no) { const w = $('#xbWhy'); if (w) w.textContent = no; return; }
    const cs = conds().map((c) => JSON.parse(JSON.stringify(c)));
    const period = st.years === 'd' ? { start: st.start, end: st.end } : { years: st.years };
    const cfg = { exitOnCond: st.exit === 'cond', maxPos: Math.max(3, Math.min(30, +st.maxPos || 10)) };
    if (st.exit === 'fixed') cfg.fixedDays = Math.max(1, +st.days || 10);
    if (+st.stop > 0) cfg.stop = +st.stop / 100;
    if (+st.take > 0) cfg.take = +st.take / 100;
    /* 次數：同一組設定同一天只算一次（act 的 key）；用完 act 回 false */
    const key = JSON.stringify([cs, period, cfg]).slice(0, 400);
    if (quota() && quota().act && !quota().act('explore.bt.run', 'filter', key)) { repaintSet(); return; }
    st.busy = true; st.err = ''; st.prog = { loaded: 0, total: 1 }; st.sig = JSON.stringify(conds());
    repaintSet(); repaintProg();
    const tid = tabId();
    try {
      const res = await window.TwBt.run({ spec: { conds: cs }, period, cfg }, { onProgress: (p) => { BY[tid].prog = p; if (tid === tabId()) repaintProg(); } });
      BY[tid].busy = false; BY[tid].prog = null;
      if (res && res.ok === false) { BY[tid].res = null; BY[tid].err = res.refused || '這組條件目前無法回測'; } else { BY[tid].res = res; BY[tid].shown = TRADE_PAGE; BY[tid].sel = null; }
    } catch (e) { BY[tid].busy = false; BY[tid].prog = null; BY[tid].res = null; BY[tid].err = String((e && e.message) || e); }
    BY[tid].n = (BY[tid].n || 0) + 1;   // 第幾次回測完成（驗收靠它判斷「這一次」跑完了，不會讀到舊結果）
    if (tid === tabId()) { repaintProg(); repaintSet(); repaintRes(); }
  }

  function bind() {
    if (bound) return; bound = true;
    document.addEventListener('click', (e) => {
      const root = e.target.closest && e.target.closest('#xpBt'); if (!root) return;
      const st = S(), t = e.target;
      let b;
      if ((b = t.closest('#xbTog'))) { st.open = !st.open; b.setAttribute('aria-expanded', String(st.open)); const bd = $('#xbBody'); if (bd) bd.hidden = !st.open; b.querySelector('i').textContent = st.open ? '收起' : '展開'; if (st.open) drawChart(); return; }
      if ((b = t.closest('[data-yr]'))) {
        const v = b.dataset.yr === 'd' ? 'd' : +b.dataset.yr;
        if (b.getAttribute('aria-disabled') === 'true') { const w = $('#xbWhy'); if (w) w.textContent = b.title; return; }
        st.years = v;
        if (v === 'd' && !st.end) { const d = new Date(); st.end = d.toISOString().slice(0, 10); d.setFullYear(d.getFullYear() - 1); st.start = d.toISOString().slice(0, 10); }
        repaintSet(); return;
      }
      if (t.closest('#xbRun')) { if (t.closest('#xbRun').getAttribute('aria-disabled') === 'true') { const w = $('#xbWhy'); if (w) w.textContent = whyNo(); return; } run(); return; }
      if ((b = t.closest('#xbDetX'))) { unpick(); return; }
      if (t.closest('a')) return;   // 「個股頁」連結照常跳轉
      if ((b = t.closest('#xbTbl tbody tr[data-code]'))) { pick(b.dataset.code); return; }
      if (t.closest('#xbMore')) { st.shown += TRADE_PAGE; const r = $('#xbRes'); if (r) { const y = window.scrollY; repaintRes(); window.scrollTo(0, y); } }
    });
    document.addEventListener('change', (e) => {
      const el = e.target; if (!el.closest || !el.closest('#xbSet')) return; const st = S();
      if (el.id === 'xbExit') { st.exit = el.value; repaintSet(); }
      else if (el.id === 'xbStart') { st.start = el.value; refreshRunBtn(); }
      else if (el.id === 'xbEnd') { st.end = el.value; refreshRunBtn(); }
    });
    document.addEventListener('input', (e) => {
      const el = e.target; if (!el.closest || !el.closest('#xbSet')) return; const st = S();
      const m = { xbDays: 'days', xbStop: 'stop', xbTake: 'take', xbMax: 'maxPos' }[el.id];
      if (m) { st[m] = el.value; sum(); }
    });
  }

  /* 外面（explore.js）呼叫：ctx＝{ tabId(), conds(), nameOf(code) } */
  window.TwXBt = {
    html: (ctx) => { CTX = ctx; bind(); return html(); },
    /* 組合區塊畫好之後呼叫：檢查條件、反灰；之後條件有變也靠 refresh（tabSave 會通知）＋ MutationObserver 補條件名片重畫 */
    mount() {
      if (obs) obs.disconnect();
      const root = $('#slCombo');
      if (root && window.MutationObserver) { obs = new MutationObserver(() => decorate()); obs.observe(root, { childList: true, subtree: true }); }
      drawChart(); recheck();
    },
    refresh, _state: () => S()
  };
})();
