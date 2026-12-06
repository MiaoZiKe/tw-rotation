/* 策略選股 v2 第 D 批：「我的策略」頁的回測區塊（設定列＋績效卡＋淨值回撤簡圖＋逐筆交易表）。
 * 引擎在 site/bt/bt_api.js（TwBt.run／TwBt.check，Web Worker，不卡畫面）；這支只管畫面與額度，不碰計算。
 * 規劃書 docs/site_plan/20261205_策略選股v2規劃.md §2.2 ③④⑧。K 線進出場標記與回撤同軸屬 E 批，這批只放淨值＋回撤簡圖。
 * 為什麼狀態放在模組變數：組合篩選區塊每次重畫都會重建 #xpBt，使用者設好的期間、已跑出的結果不能跟著消失。
 * 紅線：勝率一律旁附樣本數；固定提醒文字不能省；不能回測的條件明講原因，不編數字。 */
(function () {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  /* 法遵字樣全部集中在這個物件：審定版出處 docs/site_plan/explore_v2_G_法遵字樣.md（法遵與風險專家 2026-12-05），要換字只改這裡。
   * short＝績效卡正下方短版；main＝回測區塊頁底完整版（.xb-note，_uitest 驗它）；
   * val／split＝條件旁註；warnBig／warnWorse＝前後兩段警示兩種文案（審定版明令不寫「過度配適／過度擬合」，也不給調參建議）。 */
  const LEGAL = {
    short: '以下為歷史資料模擬結果，只描述過去，不代表未來績效，也不是任何買賣建議。',
    main: '本頁回測為依公開歷史資料所做的模擬，過去模擬結果不代表未來績效，亦不保證獲利。模擬採收盤後訊號、隔日開盤成交，已計入手續費、證交稅與滑價（金額見績效卡旁說明），但未計入股息再投入、整數股與零股、借券與融資融券成本、現金利息；停牌、漲跌停以規則近似，實際無法成交的情況可能與模擬不同。日 K 無法判斷同日先後時，一律假設先觸及停損。條件門檻與預設策略為市場常見經驗值，不是買賣建議，也不是對任何個股的分析意見或推介。投資決策與結果請自行判斷並自行承擔風險。',
    val: '本益比、淨值比、殖利率為本站依公開財報與股價自行計算（股價 ÷ 法定公告期限後取得的最近四季 EPS／最近一期淨值），與證交所或櫃買中心公布值可能略有差異，歷史回測只使用自算值。',
    split: '本條件依已公告的除權息資料判斷。股票股利（配股）未做股本調整，含配股的個股，股價、本益比、殖利率與報酬數值可能產生偏差，使用時請自行留意。',
    segHead: '前後兩段分開看',
    segTip: '把同一次回測依時間切成前 2/3、後 1/3，看績效是不是只靠某一段行情；不是重新找參數。',
    warnBig: '差異大：前後兩段表現差距很大（%A 對 %B）。這代表此策略的結果高度依賴所選期間，單一整體數字可能不具代表性，過去較好的一段不代表未來也會如此。',
    warnWorse: '後段明顯變差：近期這一段表現明顯弱於前段，策略條件在近期盤勢可能已經失效。',
    short180: '期間不足 180 天，不比較（只看累計報酬）。',
    thin: '樣本不足',
    howto: '怎麼看：兩段接近，結果較不依賴特定期間；兩段差很多，代表結果依賴所選期間，不宜只看整段數字。',
    listNote: '依成交值排序，非推薦名次',
    listSub: '僅為依上列條件機械篩出的統計結果，不是推薦標的，不代表任何買賣建議，也不表示這些股票未來表現較佳。'
  };
  /* 成本說明（績效卡旁）：數字隨 res.cfg 動態產生，不寫死「已扣除成本」；滑價關閉時明講未計入並提示結果較樂觀 */
  function costInfo(res) {
    const c = (res && res.cfg) || {}, d = (c.feeDiscount == null ? 1 : c.feeDiscount), sl = (c.slip == null ? 0.001 : c.slip), fee = (c.fee == null ? 0.001425 : c.fee);
    const pc = (v) => `${+(v * 100).toFixed(4)}%`;
    const disc = d >= 1 ? '未打折' : `${+(d * 10).toFixed(1)} 折`;
    return { off: !(sl > 0), txt: `以下績效已計入：手續費 ${pc(fee)}（買、賣各一次，目前${disc}）、證交稅 ${pc(c.tax == null ? 0.003 : c.tax)}（ETF 0.1%，賣出時）、${sl > 0 ? `滑價單邊 ${pc(sl)}` : '未計入滑價'}。` };
  }
  const NOTE = LEGAL.main;
  /* 「?」說明：點或滑過才展開（Andy 圖5：長段說明收成「?」）；title 給滑過，點了切換 .xb-qx 的 hidden */
  const Q = (txt, id) => `<span class="xb-qw"><button type="button" class="xb-q"${id ? ` id="${id}"` : ''} aria-label="說明" aria-expanded="false" title="${esc(txt)}">?</button><span class="xb-qx" role="note" hidden>${esc(txt)}</span></span>`;
  const VAL_F = { pe: 1, pb: 1, dy: 1 }, DIV_F = { dy: 1, dv: 1, exd: 1 };
  const TRADE_PAGE = 50;
  let CTX = null, bound = false, obs = null, seq = 0;
  /* 每個「我的策略」頁籤各自一份：設定、狀態、結果 */
  const BY = {};
  const tabId = () => (CTX && CTX.tabId ? CTX.tabId() : '');
  /* 12-07 第四輪（Andy 圖5「回測策略先填 Default」）：預設＝期間 3 年（方案上限較短就取上限）、條件失效隔日出、停損 8%、停利 20%、最多持股 10 檔；
     一進頁有條件即可直接按回測。選這組的理由：3 年涵蓋多頭與修正、停損 8% 為常見風控上限、停利 20% 約 2.5 倍停損、10 檔分散單一個股風險。 */
  const defYears = () => { const c = spanCap(); return isFinite(c) ? ([5, 3, 1].find((y) => y <= Math.min(3, c)) || 1) : 3; };
  const S = () => (BY[tabId()] || (BY[tabId()] = { years: defYears(), start: '', end: '', exit: 'cond', days: 10, stop: '8', take: '20', maxPos: 10, open: null, busy: false, prog: null, res: null, err: '', ck: null, shown: TRADE_PAGE, note: '' }));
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
    const ci = costInfo(res);
    return `<p class="xb-cost" id="xbCost">${esc(ci.txt)}${ci.off ? ' <b class="xb-opt" id="xbOpt">結果較樂觀</b>' : ''}</p><div class="xb-cards" id="xbCards">
      ${cell('勝率', s.win_rate == null ? '—' : pct(s.win_rate, 0), `樣本 ${s.n_closed} 筆${s.sample_note ? '・' + esc(s.sample_note) : ''}`, low ? 'low' : '', 'xbWin')}
      ${cell('年化報酬', `<span class="${sgn(s.annual)}">${pct(s.annual)}</span>`, `累積 ${pct(s.cum_ret)}`, '', 'xbAnn')}
      ${cell('最大回撤 MDD', `<span class="down">${pct(s.mdd)}</span>`, '', '', 'xbMdd')}
      ${cell('獲利因子', num(s.profit_factor), `賺賠比 ${num(s.payoff)}`, '', 'xbPf')}
      ${cell('交易次數', String(tr.length), `進組合 ${s.n_portfolio} 筆・均持有 ${num(s.avg_hold, 0)} 日`, '', 'xbN')}
      <div class="xb-c" id="xbBench"><small>對比 0050（買進持有）</small><b>${bench}</b></div>
    </div><p class="xb-note xb-shortlegal" id="xbShortLegal">${LEGAL.short}</p>${low ? '<p class="xb-warn">樣本不足 30 筆，勝率參考性低；可放寬條件或拉長期間。</p>' : ''}`;
  }
  /* 前後兩段：資料來自 summary.split（引擎已算好，這裡只排版）；警示邏輯完全吃 split.warn／comparable／thin */
  function segHTML(res) {
    const sp = res.summary && res.summary.split; if (!sp) return '';
    const one = (name, g) => {
      const win = g.win_rate == null ? `<span class="muted">${LEGAL.thin}</span>` : pct(g.win_rate, 0);
      const ann = g.annual == null ? '<span class="muted">—</span>' : `<span class="${sgn(g.annual)}">${pct(g.annual)}</span>`;
      return `<div class="xb-sg" data-seg="${name === '前段' ? 'a' : 'b'}"><h5>${name}<small>${esc(g.start)} ～ ${esc(g.end)}（${g.days} 天）</small></h5>
        <dl><div><dt>累計報酬</dt><dd class="${sgn(g.cum_ret)}">${pct(g.cum_ret)}</dd></div><div><dt>年化</dt><dd>${ann}</dd></div>
        <div><dt>勝率</dt><dd>${win}<small>${g.n_closed} 筆</small></dd></div><div><dt>最大回撤</dt><dd class="down">${pct(g.mdd)}</dd></div>
        <div><dt>交易筆數</dt><dd>${g.n_closed}</dd></div></dl></div>`;
    };
    const an = (g) => (g.annual == null ? '—' : `年化 ${pct(g.annual)}`);
    const worse = sp.warn && sp.second.annual != null && sp.first.annual != null && sp.second.annual < sp.first.annual;
    const flag = sp.warn ? `<p class="xb-segwarn warn" id="xbSegWarn" role="note"><b>⚠️ ${esc(worse ? LEGAL.warnWorse : LEGAL.warnBig.replace('%A', an(sp.first)).replace('%B', an(sp.second)))}</b></p>`
      : (!sp.comparable ? `<p class="xb-segwarn" id="xbSegShort">${LEGAL.short180}</p>` : '');
    return `<section class="xb-seg" id="xbSeg" aria-label="${LEGAL.segHead}"><h4 class="xb-h">${LEGAL.segHead}<small class="xb-hs">　${LEGAL.segTip}</small></h4>
      ${flag}<div class="xb-sgs">${one('前段', sp.first)}${one('後段', sp.second)}</div>
      ${sp.thin ? `<p class="xb-segwarn" id="xbSegThin">任一段交易少於 10 筆，該段勝率顯示「${LEGAL.thin}」。</p>` : ''}<p class="xb-segwarn">${LEGAL.howto}</p></section>`;
  }
  /* 估值（自算）與除權息（配股未調整）的註記：只在條件裡真的用到時才出現，免得無關策略多一堆字 */
  function condNoteHTML() {
    const cs = conds(), fs = cs.filter((c) => c && c.t === 'f').map((c) => c.f);
    const v = fs.some((f) => VAL_F[f]), d = fs.some((f) => DIV_F[f]);
    if (!v && !d) return '<p class="xb-cnote" id="xbCNote" hidden></p>';
    return `<p class="xb-cnote" id="xbCNote">${v ? `<span id="xbValNote">估值為自算 ${Q(LEGAL.val)}</span>` : ''}${d ? `<span id="xbDivNote">配股未調整 ${Q(LEGAL.split)}</span>` : ''}</p>`;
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
  /* ---- 12-07 第四輪：個股清單（每檔彙總）與完整回測資訊 ---- */
  function stocksOf(res) {
    const out = Object.keys(res.byCode || {}).map((code) => {
      const ts = (res.byCode[code].idx || []).map((i) => res.trades[i]);
      const tot = ts.reduce((a, t) => a * (1 + (t.net || 0)), 1) - 1, cl = ts.filter((t) => t.status === 'closed');
      return { code, n: ts.length, tot, win: cl.length ? cl.filter((t) => t.net > 0).length / cl.length : null, hold: ts.reduce((a, t) => a + (t.hold_days || 0), 0) / (ts.length || 1) };
    });
    return out.sort((a, b) => b.tot - a.tot);
  }
  const best = (res) => { const l = stocksOf(res); return l.length ? l[0].code : null; };
  function listHTML(res) {
    const st = S(), l = stocksOf(res);
    if (!l.length) return '<p class="xb-warn" id="xbNone">這段期間沒有任何訊號進場（條件太嚴或期初已成立不追）。</p>';
    return `<div class="xb-tw xb-scr"><table class="xb-tbl xb-ltbl" id="xbTbl"><colgroup><col class="c-nm"><col class="c-n"><col class="c-r"><col class="c-w"><col class="c-h"></colgroup>
      <thead><tr><th>股票</th><th class="num">筆數</th><th class="num">累積報酬</th><th class="num">勝率</th><th class="num">均持有日</th></tr></thead><tbody>${l.map((x) => `<tr data-code="${esc(x.code)}" class="xb-pk${st.sel === x.code ? ' xb-sel' : ''}">
      <td class="xb-nm"><button type="button" class="xb-pick" data-pick="${esc(x.code)}" aria-label="看 ${esc(nameOf(x.code) || x.code)} 的 K 線與每筆狀況"><b>${esc(nameOf(x.code) || x.code)}</b> <small>${esc(x.code)}</small></button></td>
      <td class="num">${x.n}</td><td class="num ${sgn(x.tot)}"><b>${x.tot > 0 ? '+' : ''}${pct(x.tot)}</b></td><td class="num">${x.win == null ? '—' : pct(x.win, 0)}</td><td class="num">${num(x.hold, 0)}</td></tr>`).join('')}</tbody></table></div>
      <p class="xb-cnt">共 ${l.length} 檔、${(res.trades || []).length} 筆；依累積報酬排序（非推薦名次）</p>`;
  }
  /* 完整回測資訊：組合口徑（只算進組合的已出場交易）；夏普值用淨值日報酬年化（√252、無風險利率 0）；曝險＝持有部位的交易日比例 */
  function infoRows(res) {
    const s = res.summary, se = res.series || {}, tr = (res.trades || []).filter((t) => t.in_portfolio !== false), cl = tr.filter((t) => t.status === 'closed');
    const nets = cl.map((t) => t.net), wins = nets.filter((v) => v > 0), loss = nets.filter((v) => v <= 0);
    const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
    let w = 0, l = 0, mw = 0, ml = 0; cl.slice().sort((a, b) => (a.exit_date < b.exit_date ? -1 : 1)).forEach((t) => { if (t.net > 0) { w++; l = 0; } else { l++; w = 0; } mw = Math.max(mw, w); ml = Math.max(ml, l); });
    const eq = se.equity || [], dts = se.dates || [], rets = []; for (let i = 1; i < eq.length; i++) if (eq[i - 1] > 0 && eq[i] != null) rets.push(eq[i] / eq[i - 1] - 1);
    const m = avg(rets), sd = rets.length > 1 ? Math.sqrt(rets.reduce((a, r) => a + (r - m) * (r - m), 0) / (rets.length - 1)) : 0;
    const sharpe = sd > 0 ? (m / sd) * Math.sqrt(252) : null;
    const at = {}; dts.forEach((d, i) => { at[d] = i; }); const held = new Uint8Array(dts.length);
    tr.forEach((t) => { const a = at[t.entry_date], b = t.status === 'open' ? dts.length - 1 : at[t.exit_date]; if (a == null || b == null) return; for (let i = a; i <= b; i++) held[i] = 1; });
    const expo = dts.length ? held.reduce((a, x) => a + x, 0) / dts.length : null;
    const yr = {}; dts.forEach((d, i) => { const y = String(d).slice(0, 4); if (!yr[y]) yr[y] = { a: i ? eq[i - 1] : eq[i], b: eq[i] }; else yr[y].b = eq[i]; });
    const bestT = nets.length ? Math.max(...nets) : null, worstT = nets.length ? Math.min(...nets) : null;
    const P = (v, d) => `<span class="${sgn(v)}">${v != null && v > 0 ? '+' : ''}${pct(v, d)}</span>`;
    const rows = [
      ['總報酬', P(s.cum_ret), '整段回測期間組合淨值的累計漲跌（起始 100）。組合最多同時持有 N 檔、每檔投入進場前一日淨值的 1/N，賺賠滾入下一筆（逐日盯市的複利淨值）；不是把每筆交易報酬相加或全部連乘。交易次數是所有訊號，實際進組合的筆數較少。'],
      ['年化報酬', P(s.annual), '把總報酬換算成每年平均複利報酬，期間不同的策略才能比較。'],
      ['最大回撤 MDD', `<span class="down">${pct(s.mdd)}</span>`, '淨值從最高點跌到最低點的最大跌幅；代表最糟情況要承受多大的帳面虧損。'],
      ['對比 0050（買進持有）', s.bench_cum == null ? '—' : P(s.bench_cum), '同期間買進 0050 抱著不動的報酬（還原價：股利再投入、2025-06-18 一拆四已還原），用來比較策略有沒有比大盤好。'],
      ['超額報酬', s.excess == null ? '—' : P(s.excess), '策略總報酬減掉 0050 同期報酬。'],
      ['勝率', `${s.win_rate == null ? '—' : pct(s.win_rate, 0)} <small>樣本 ${s.n_closed} 筆</small>`, '已出場交易中賺錢的比例；樣本少於 30 筆參考性低。'],
      ['獲利因子', num(s.profit_factor), '所有賺錢交易的總獲利 ÷ 所有賠錢交易的總虧損；大於 1 代表整體賺錢。'],
      ['賺賠比', num(s.payoff), '平均每筆獲利 ÷ 平均每筆虧損。'],
      ['交易次數', `${tr.length} <small>已出場 ${cl.length}</small>`, '進入組合的交易筆數（持股已滿沒進組合的訊號不算）。'],
      ['平均每筆報酬', P(avg(nets), 2), '已出場交易的平均漲幅（已扣手續費、證交稅、滑價）。'],
      ['平均獲利／平均虧損', `${P(avg(wins), 2)}／${P(avg(loss), 2)}`, '賺錢那幾筆的平均漲幅，與賠錢那幾筆的平均跌幅。'],
      ['最佳／最差單筆', `${P(bestT)}／${P(worstT)}`, '單一筆交易的最大獲利與最大虧損。'],
      ['平均持有天數', `${num(s.avg_hold, 0)} 日`, '每筆交易從進場到出場平均經過的交易日。'],
      ['最大連勝／連敗', `${mw}／${ml} 筆`, '依出場順序連續賺錢、連續賠錢的最多筆數；連敗越長越考驗心理。'],
      ['夏普值', num(sharpe), '每承擔一單位波動換到多少報酬（日報酬年化、無風險利率以 0 計）；越高越好，1 以上算不錯。'],
      ['曝險時間比例', pct(expo, 0), '回測期間有持股的交易日比例；越低代表越多時間是空手。']
    ];
    const ys = Object.keys(yr).sort().map((y) => [`${y} 年報酬`, P(yr[y].a ? yr[y].b / yr[y].a - 1 : null), `${y} 年內組合淨值的漲跌（不完整年度只算有資料的那段）。`]);
    return rows.concat(ys);
  }
  function infoHTML(res) {
    return `<div class="xb-tw xb-scr"><table class="xb-tbl xb-itbl" id="xbInfo"><colgroup><col class="c-k"><col class="c-v"></colgroup><thead><tr><th>指標</th><th class="num">數值</th></tr></thead><tbody>
      ${infoRows(res).map(([k, v, q]) => `<tr><th scope="row">${esc(k)} ${Q(q)}</th><td class="num">${v}</td></tr>`).join('')}</tbody></table>
      ${segHTML(res)}</div>`;
  }
  function resultHTML() {
    const st = S();
    if (st.err) return `<p class="xb-err" id="xbErr" role="alert">${esc(st.err)}</p>`;
    const res = st.res; if (!res) return '<p class="xb-hint" id="xbHint">預設參數已填好，有條件即可直接按「回測」：會用歷史資料模擬這組條件的進出場，並列出每一檔、每一筆交易。</p>';
    if (!st.sel || !res.byCode[st.sel]) st.sel = best(res);
    const K = window.TwXBtK, has = st.sel && K;
    /* 12-07 第四輪（Andy 圖9 五格）：左上＝回測績效｜中上＝個股 K 線（預設報酬最好）｜右整欄＝個股清單｜左下＝回測資訊｜中下＝股票每筆狀況 */
    const ci = costInfo(res);
    return `<div class="xb-5" id="xb5">
      <section class="xb-cell xb-perf" aria-label="回測績效"><h4 class="xb-h">回測績效 ${Q(ci.txt + (ci.off ? '（未計入滑價，結果較樂觀）' : ''), 'xbCostQ')}</h4><div class="xb-ch"><div id="xbEq" class="xb-cv" aria-label="淨值曲線（起始 100）與回撤"></div></div>
        <p class="xb-note xb-shortlegal" id="xbShortLegal">${LEGAL.short}</p></section>
      <section class="xb-cell xb-kc" id="xbDetBox" aria-label="個股 K 線">${has ? K.htmlK(st.sel, res, nameOf) : ''}</section>
      <section class="xb-cell xb-list" aria-label="個股清單"><h4 class="xb-h">個股清單 ${Q('點一檔 → 中間的 K 線與每筆狀況換成那一檔。累積報酬＝該檔每一筆交易漲幅（已扣成本）連乘。')}</h4>${listHTML(res)}</section>
      <section class="xb-cell xb-info" aria-label="回測資訊"><h4 class="xb-h">回測資訊 ${Q('組合口徑：只算進入組合的交易；滑過或點每一項的「?」看怎麼解讀。')}</h4>${infoHTML(res)}</section>
      <section class="xb-cell xb-each" id="xbEachBox" aria-label="股票每筆狀況">${has ? K.htmlT(st.sel, res, nameOf) : ''}</section></div>`;
  }
  /* 12-06 排版（Andy 圖5）：左欄＝回測參數＋法遵說明（接著是條件鏈與名單，由 explore.js 排）；右欄＝績效卡、前後兩段、K 線與回撤、逐筆交易 */
  const bodyHTML = () => `<div class="xb-set" id="xbSet">${settingHTML()}</div>${blockHTML()}${condNoteHTML()}${progHTML()}<p class="xb-note xb-noteq">回測說明與限制 ${Q(NOTE, 'xbNoteQ')}<span class="xb-qfull" hidden>${NOTE}</span></p>`;
  const bodyRHTML = () => `<div id="xbRes" data-n="${S().n || 0}">${resultHTML()}</div>`;
  function html() {
    const st = S(); if (st.open == null) st.open = (window.innerWidth || 1024) > 640;
    return `<div class="xp-bt xp-bt-on" id="xpBt" aria-label="回測"><button type="button" class="xp-bth xb-hd" id="xbTog" aria-expanded="${st.open}"><b>回測</b><span id="xbSum">${esc(summaryLine())}</span><i aria-hidden="true">${st.open ? '收起' : '展開'}</i></button>
      <div class="xb-body" id="xbBody"${st.open ? '' : ' hidden'}>${bodyHTML()}</div></div>`;
  }
  function htmlR() {
    const st = S(); if (st.open == null) st.open = (window.innerWidth || 1024) > 640;
    return `<div class="xp-bt xp-btr" id="xpBtR" aria-label="回測績效"${st.open ? '' : ' hidden'}><div class="xb-hd xb-hdr"><b>回測績效</b><span>回測績效、個股 K 線、個股清單、回測資訊、每筆狀況</span></div>${bodyRHTML()}</div>`;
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
  function togQ(b) { const x = b.parentNode.querySelector('.xb-qx'); if (!x) return; x.hidden = !x.hidden; b.setAttribute('aria-expanded', String(!x.hidden)); }
  function pick(code) {
    const st = S(); if (!st.res || !st.res.byCode[code] || !window.TwXBtK) return;
    st.sel = code;
    const kb = $('#xbDetBox'), eb = $('#xbEachBox'); if (!kb || !eb) return;
    kb.innerHTML = window.TwXBtK.htmlK(code, st.res, nameOf); eb.innerHTML = window.TwXBtK.htmlT(code, st.res, nameOf);
    document.querySelectorAll('#xbTbl tbody tr').forEach((r) => r.classList.toggle('xb-sel', r.dataset.code === code));
    window.TwXBtK.mount(code, st.res, nameOf);
    /* 第八輪：手機單欄時 K 線格在清單上方，點了清單看不到換股 → 捲回 K 線格（桌機五格同屏不動） */
    if ((window.innerWidth || 1024) <= 640 && kb.getBoundingClientRect().top < 0) kb.scrollIntoView({ block: 'start' });
  }
  function unpick() {
    const st = S(); st.sel = null; const box = $('#xbDetBox'); if (box) box.innerHTML = '';
    document.querySelectorAll('#xbTbl tbody tr.xb-sel').forEach((r) => r.classList.remove('xb-sel'));
    if (window.TwXBtK) window.TwXBtK.destroy();
  }
  function sum() { const e = $('#xbSum'); if (e) e.textContent = summaryLine(); }
  function repaintRes() { const e = $('#xbRes'); if (!e) return; e.dataset.n = String(S().n || 0); e.innerHTML = resultHTML(); drawChart(); sum(); mountDet(); }
  function repaintProg() { const p = $('#xbProg'), h = progHTML(); if (p) { if (h) p.outerHTML = h; else p.remove(); } else if (h) { const r = $('#xbCNote'); if (r) r.insertAdjacentHTML('afterend', h); } }
  function refreshRunBtn() { const b = $('#xbRun'), w = $('#xbWhy'); if (!b) return; const no = whyNo(); b.toggleAttribute('aria-disabled', !!no); if (b.getAttribute('aria-disabled') !== 'true') b.removeAttribute('aria-disabled'); if (w && no) w.textContent = no; }

  /* 條件名片：不可回測＝醒目標籤（⚠ 不可回測，橘紅底白字＋邊框），不再反灰；原因放 title 與下方清單 */
  function decorate() {
    const b = blockedList(), map = {}; b.forEach((x) => { map[x.i] = x.reason; });
    document.querySelectorAll('#cbChips .cb-card[data-i]').forEach((el) => {
      const i = +el.dataset.i, r = map[i], tag = el.querySelector('.xb-tag');
      el.classList.toggle('xb-no', !!r);
      if (r) {
        el.setAttribute('data-btno', r);
        if (!tag) { const bd = el.querySelector('.cb-cbody'); if (bd) bd.insertAdjacentHTML('beforeend', '<b class="xb-tag" role="note">⚠ 不可回測</b>'); }
        else tag.title = r;
        el.title = `不能回測：${r}`;
      } else {
        el.removeAttribute('data-btno'); if (tag) tag.remove();
        if (el.title && el.title.indexOf('不能回測') === 0) el.removeAttribute('title');
      }
    });
    window.dispatchEvent(new CustomEvent('tw:btblocked'));
  }
  function repaintCNote() { const e = $('#xbCNote'); if (e) e.outerHTML = condNoteHTML(); }
  async function recheck() {
    const my = ++seq, cs = conds();
    S().ck = null;
    if (!window.TwBt) { S().ck = { status: cs.map(() => ({ ok: true, reason: '' })), blocked: [], ok: cs.length > 0 }; }
    else { try { const c = await window.TwBt.check(cs.map((c) => Object.assign({}, c))); if (my !== seq) return; S().ck = c; } catch (e) { if (my !== seq) return; S().ck = { status: cs.map(() => ({ ok: true, reason: '' })), blocked: [], ok: cs.length > 0 }; } }
    repaintSet(); decorate(); repaintCNote();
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
      const root = e.target.closest && e.target.closest('#xpBt, #xpBtR'); if (!root) return;
      const st = S(), t = e.target;
      let b;
      if ((b = t.closest('.xb-q'))) { togQ(b); return; }
      if ((b = t.closest('#xbTog'))) { st.open = !st.open; b.setAttribute('aria-expanded', String(st.open)); const bd = $('#xbBody'); if (bd) bd.hidden = !st.open; const br = $('#xpBtR'); if (br) br.hidden = !st.open; b.querySelector('i').textContent = st.open ? '收起' : '展開'; if (st.open) drawChart(); return; }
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
    htmlR: () => htmlR(),
    /* 組合區塊畫好之後呼叫：檢查條件、反灰；之後條件有變也靠 refresh（tabSave 會通知）＋ MutationObserver 補條件名片重畫 */
    mount() {
      if (obs) obs.disconnect();
      const root = $('#slCombo');
      if (root && window.MutationObserver) { obs = new MutationObserver(() => decorate()); obs.observe(root, { childList: true, subtree: true }); }
      drawChart(); recheck();
    },
    refresh, _state: () => S(),
    /* 驗收用：把人造結果塞進目前頁籤的畫面（測警示旗標分支），不動引擎也不扣額度 */
    _inject(res) { const st = S(); st.res = res; st.err = ''; st.sig = JSON.stringify(conds()); st.n = (st.n || 0) + 1; repaintRes(); }
  };
})();
