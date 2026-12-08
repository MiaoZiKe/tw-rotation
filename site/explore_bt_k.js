/* 策略選股 v2 第 E 批：回測結果「單檔明細」（點逐筆表某檔 → 就地展開）。
 * 內容（Andy 2026-12-05 原話：「依策略點擊選到的股票看進場、出場、漲幅、年化、回撤；……像 TradingView 那樣 K 圖下方是回撤曲線圖」）：
 *   ① K 線（lightweight-charts，與個股頁 chart.js 同一個內建庫與同一組色 KUtil.colors；均線用 KInd.sma；台股紅漲綠跌）
 *      上標出該檔每一筆交易的進場 ▲／出場 ▼；進場標記數＝該檔交易數。
 *   ② K 線正下方回撤曲線，兩張圖共用同一條時間軸（日期陣列一樣 → 邏輯索引一樣）：拖曳、縮放任一張，另一張同步。
 *   ③ 該檔交易清單（進場日價、出場日價、漲幅、持有天數、出場原因）＋該檔年化與最大回撤＋CSV 匯出（explore.bt.csv，Plus 以上）。
 * 為什麼自己畫、不直接用 KChart：KChart 綁了個股頁的週期／指標／畫線／分 K 一整套；這裡只要「日 K ＋ 標記 ＋ 同軸回撤」，
 *   硬塞進去要改動個股頁共用元件（手機守門風險）。庫、色票、指標函式都沿用，只有組裝是新的。
 * 價格來源：TwBt.bars（Worker 裡已解碼的還原價，與引擎成交用同一批數字，所以標記價位一定落在 K 棒上）。
 * 「該檔年化／回撤」口徑：只做這一檔、每次訊號都照這組規則進出（含持股已滿未進組合的訊號）、空手時淨值不動；
 *   持有中逐日跟收盤、進出場吃滑價，出場日扣掉手續費與證交稅，所以每一筆複利後剛好等於表上「漲幅（已扣成本）」。
 *   年化＝總報酬依整段回測期間年化（期間 < 180 天不算，寫「—」）。這不是組合績效，旁邊要寫清楚。 */
(function () {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pct = (v, d) => (v == null || !isFinite(v) ? '—' : `${(v * 100).toFixed(d == null ? 1 : d)}%`);
  const sgn = (v) => (v == null || !isFinite(v) ? '' : v > 0 ? 'up' : v < 0 ? 'down' : '');
  const px = (v) => (v == null || !isFinite(v) ? '—' : Number(v).toFixed(Number(v) >= 100 ? 1 : 2));
  const REASON = { cond: '條件失效', stop: '停損', take: '停利', fixed: '持有到期', maxhold: '最長持有', delist: '下市', open_end: '仍持有' };
  const can = () => { try { return !!(window.TwPerm && window.TwPerm.can('explore.bt.csv')); } catch (e) { return false; } };

  let ST = null;   // 目前打開的那一檔：{ code, res, bars, charts… }；驗收也從 TwXBtK._st() 讀

  const tradesOf = (code, res) => ((res.byCode[code] && res.byCode[code].idx) || []).map((i) => res.trades[i]).sort((a, b) => (a.entry_date < b.entry_date ? -1 : 1));

  /* 該檔淨值與回撤（口徑見檔頭）。bars＝TwBt.bars 的回傳；回傳與 bars.dates 等長 */
  function perStock(trades, bars, periodDays) {
    const n = bars.dates.length, at = {}; bars.dates.forEach((d, i) => { at[d] = i; });
    const eq = new Array(n).fill(1); let cur = 1, last = -1, i0 = 0;
    const done = [];
    trades.forEach((t) => {
      const iE = at[t.entry_date], open = t.status === 'open', iX = open ? n - 1 : at[t.exit_date];
      if (iE == null || iX == null || iE <= last || iX < iE) return;
      for (let d = i0; d < iE; d++) eq[d] = cur;
      for (let d = iE; d <= iX; d++) {
        const prev = d === iE ? t.entry_px : bars.c[d - 1], now = (d === iX && !open) ? t.exit_px : bars.c[d];
        cur *= now / prev;
        if (d === iX && !open) cur *= (1 + t.net) / (t.exit_px / t.entry_px);   // 出場日一次扣掉手續費與證交稅
        eq[d] = cur;
      }
      i0 = iX + 1; last = iX; done.push(t);
    });
    for (let d = i0; d < n; d++) eq[d] = cur;
    let pk = -Infinity, mdd = 0; const dd = eq.map((v) => { if (v > pk) pk = v; const x = v / pk - 1; if (x < mdd) mdd = x; return x; });
    const total = cur - 1;
    return { eq, dd, mdd, total, annual: periodDays >= 180 ? Math.pow(cur, 365 / periodDays) - 1 : null, counted: done.length };
  }

  const sd = (d) => String(d || '').slice(2);   // 12-07 第八輪：2024-05-22 → 24-05-22，7 欄在桌機 1440 不必橫捲；完整日期放 title 與 CSV
  /* ---- 12-07 第七輪 R（Andy 圖1）：每筆狀況加排序與篩選 ----
   * 設計：row 的 data-ti 永遠是「這筆在 trades 陣列的原始序號」，所以排序、篩選之後 hover／點選／K 線標示全部沿用原本的邏輯，
   * 不必另外對照；篩選後被濾掉的列不在 DOM 裡，也就點不到。篩選狀態依代號記在 FSM（切走再切回、換版重畫都保留）。
   * 手機版表頭收起（卡片版），所以多一個「排序」下拉＋方向鈕（桌機隱藏、手機顯示），兩邊共用同一份狀態。 */
  const SORTS = [['entry', '進場日', (t) => t.entry_date], ['entp', '進場價', (t) => t.entry_px], ['exit', '出場日', (t) => (t.status === 'open' ? '9999-99-99' : t.exit_date)],
    ['exp', '出場價', (t) => t.exit_px], ['net', '漲幅（已扣成本）', (t) => t.net], ['hold', '持有天數', (t) => t.hold_days], ['rs', '出場原因', (t) => REASON[t.reason] || t.reason]];
  const FSM = {};   // 代號 → { key, dir, reason, sign, d1, d2 }
  const fsOf = (code) => (FSM[code] = FSM[code] || { key: '', dir: 1, reason: '', sign: '', d1: '', d2: '' });
  /* 回傳通過篩選並排好序的原始序號 */
  function viewIdx(trades, f) {
    let ix = trades.map((t, i) => i).filter((i) => { const t = trades[i];
      if (f.reason && t.reason !== f.reason) return false;
      if (f.sign === 'win' && !(t.net > 0)) return false;
      if (f.sign === 'loss' && !(t.net <= 0)) return false;
      if (f.d1 && t.entry_date < f.d1) return false;
      if (f.d2 && t.entry_date > f.d2) return false;
      return true; });
    const sk = SORTS.find((x) => x[0] === f.key);
    if (sk) ix.sort((a, b) => { const va = sk[2](trades[a]), vb = sk[2](trades[b]); const c = va == null ? (vb == null ? 0 : 1) : vb == null ? -1 : va < vb ? -1 : va > vb ? 1 : 0; return c ? c * f.dir : a - b; });
    return ix;
  }
  function rowsHTML(trades, ix) {
    if (!ix.length) return '<tr class="xb-fnone"><td colspan="7">沒有符合篩選條件的交易，按「清除篩選」看全部</td></tr>';
    return ix.map((i) => { const t = trades[i]; return `<tr data-ti="${i}" class="xb-trow${t.in_portfolio ? '' : ' xb-skip'}"${t.in_portfolio ? ' title="游標移過＝K 線標示這一筆；點一下＝K 線跳到這一筆"' : ' title="持股已滿，未進入組合（不計入組合績效）"'}><td class="num" title="${esc(t.entry_date)}">${sd(t.entry_date)}</td><td class="num">${px(t.entry_px)}</td>
      <td class="num"${t.status === 'open' ? '' : ` title="${esc(t.exit_date)}"`}>${t.status === 'open' ? '仍持有' : sd(t.exit_date)}</td><td class="num">${px(t.exit_px)}</td>
      <td class="num ${sgn(t.net)}"><b>${t.net > 0 ? '+' : ''}${pct(t.net)}</b></td><td class="num">${t.hold_days}</td><td class="xb-rs">${esc(REASON[t.reason] || t.reason)}</td></tr>`; }).join('');
  }
  const isFiltered = (f) => !!(f.reason || f.sign || f.d1 || f.d2);
  function theadHTML(f) {
    const th = (k, label, num) => { const on = f.key === k; return `<th${num ? ' class="num"' : ''} aria-sort="${on ? (f.dir > 0 ? 'ascending' : 'descending') : 'none'}"><button type="button" class="xb-sk${on ? ' on' : ''}" data-sk="${k}" title="點一下排序：升冪→降冪→回到原順序">${label}<i aria-hidden="true">${on ? (f.dir > 0 ? '▲' : '▼') : '↕'}</i></button></th>`; };
    return `<tr>${SORTS.map((x, i) => th(x[0], x[1], i < 6)).join('')}</tr>`;
  }
  /* 第九輪 X2：「N／N 筆」計數從篩選列移到「每筆狀況」標題列右側，篩選列才壓得成一排（id 不變，applyFlt 照樣更新） */
  const fnHTML = (shown, total) => `<span class="xb-fn" id="xbFN" role="status" aria-live="polite" data-n="${shown}" data-total="${total}">${shown}／${total} 筆</span>`;
  function fltHTML(trades, f, shown) {
    const rs = []; trades.forEach((t) => { if (rs.indexOf(t.reason) < 0) rs.push(t.reason); });
    return `<div class="xb-flt" id="xbFlt" role="group" aria-label="篩選與排序每筆狀況">
      <label title="出場原因">出場<select id="xbFR" aria-label="出場原因"><option value="">全部</option>${rs.map((r) => `<option value="${esc(r)}"${f.reason === r ? ' selected' : ''}>${esc(REASON[r] || r)}</option>`).join('')}</select></label>
      <label>漲幅<select id="xbFS"><option value="">全部</option><option value="win"${f.sign === 'win' ? ' selected' : ''}>賺（漲幅為正）</option><option value="loss"${f.sign === 'loss' ? ' selected' : ''}>賠（漲幅為負或持平）</option></select></label>
      <label class="xb-fd" title="進場日區間">進場<input type="date" id="xbFD1" value="${esc(f.d1)}" aria-label="進場日起"><span aria-hidden="true">～</span><input type="date" id="xbFD2" value="${esc(f.d2)}" aria-label="進場日迄"></label>
      <label class="xb-fm">排序<select id="xbFSort"><option value="">原順序（進場日）</option>${SORTS.map((x) => `<option value="${x[0]}"${f.key === x[0] ? ' selected' : ''}>${x[1]}</option>`).join('')}</select><button type="button" id="xbFDir" aria-label="排序方向" title="切換升冪／降冪">${f.dir > 0 ? '升冪 ▲' : '降冪 ▼'}</button></label>
      <button type="button" id="xbFClr" class="xb-fclr" title="清除篩選與排序" aria-label="清除篩選與排序"${isFiltered(f) || f.key ? '' : ' disabled'}>清除</button>
      </div>`;
  }
  function tableHTML(trades, code) {
    const f = fsOf(code), ix = viewIdx(trades, f);
    return `<div class="xb-tw"><table class="xb-tbl xb-dtbl" id="xbDTbl"><colgroup><col><col><col><col><col><col><col></colgroup><thead id="xbDHead">${theadHTML(f)}</thead><tbody>${rowsHTML(trades, ix)}</tbody></table></div>`;
  }
  /* 條件變了 → 只重畫表頭／列／計數與 K 線標記，不動 K 線範圍；被濾掉的那一筆若正被選取就取消選取 */
  function applyFlt() {
    if (!ST) return; const trades = ST.trades, f = fsOf(ST.code), ix = viewIdx(trades, f);
    ST.vis = new Set(ix);
    const tb = $('#xbDTbl tbody'), th = $('#xbDHead'), n = $('#xbFN');
    if (tb) tb.innerHTML = rowsHTML(trades, ix);
    if (th) th.innerHTML = theadHTML(f);
    if (n) { n.textContent = `${ix.length}／${trades.length} 筆`; n.dataset.n = String(ix.length); }
    const so = $('#xbFSort'); if (so) so.value = f.key; const dr = $('#xbFDir'); if (dr) dr.textContent = f.dir > 0 ? '升冪 ▲' : '降冪 ▼';
    const cl = $('#xbFClr'); if (cl) cl.disabled = !(isFiltered(f) || f.key);
    if (ST.focus != null && !ST.vis.has(ST.focus)) focus(ST.focus);   // focus(同一筆)＝取消選取
    ST.hi = null; try { if (ST.hl) { if (ST.focus != null) band(ST.focus, true); else ST.hl.setData([]); } } catch (e) { /* 已銷毀 */ }
    markRows(); ST.relabel && ST.relabel();
    const kEl = $('#xbK'); if (kEl) kEl.dataset.visMarks = String((ST.marks || []).filter((m) => ST.vis.has(m.ti)).length);
  }

  /* 12-07 第四輪（Andy 圖9）：拆成兩格——中上＝K 線＋同軸回撤（htmlK）；中下＝該檔每筆狀況（htmlT，與 K 線連動）。html() 保留＝兩格接在一起 */
  function htmlK(code, res, nameOf) {
    const nm = (nameOf && nameOf(code)) || code;
    return `<section class="xb-det" id="xbDet" data-code="${esc(code)}" aria-label="${esc(nm)} K 線">
      <div class="xb-dh"><h4 class="xb-h">個股 K 線</h4><b>${esc(nm)}</b> <small>${esc(code)}</small><a class="xb-sp" href="#stock/${esc(code)}">個股頁</a></div>
      <p class="xb-dleg" id="xbDLeg"><span class="xb-mk in">▲ Buy</span> 進場（訊號隔日開盤）・<span class="xb-mk up">▼ Sell</span> 賺錢出場・<span class="xb-mk down">▼ Sell</span> 賠錢出場；黃線＝20 日均線；下圖＝這檔回撤，同一條時間軸。</p>
      <div class="xb-kw"><div class="drawbar xb-drawbar" id="xbDrawBar" role="toolbar" aria-label="畫線工具"></div><div class="xb-kv" id="xbK" aria-label="K 線與進出場標記"></div></div>
      <div class="xb-ddv" id="xbDD" aria-label="該檔回撤曲線"></div>
      <p class="xb-dst" id="xbDSt" role="status">載入 K 線中…</p></section>`;
  }
  /* 12-07 第五輪（Andy 圖3）：右下個股分頁的內容＝該股統計（筆數、累積報酬、勝率、均持有、該檔年化、最大回撤）＋每筆狀況＋匯出 CSV（原中下格併入）。
   * 統計口徑：筆數／累積報酬／勝率／均持有＝該檔每一筆交易（含持股已滿未進組合的訊號）；累積報酬＝各筆漲幅（已扣成本）連乘。
   * 該檔年化與最大回撤要等 K 線價格載入後才算得出來（見 mount），先顯示「…」。 */
  function statsHTML(trades, nm, code) {
    const closed = trades.filter((t) => t.status === 'closed'), tot = trades.reduce((a, t) => a * (1 + (t.net || 0)), 1) - 1;
    const win = closed.length ? closed.filter((t) => t.net > 0).length / closed.length : null, hold = trades.reduce((a, t) => a + (t.hold_days || 0), 0) / (trades.length || 1);
    const c = (l, v, id, tip, cls) => `<div class="xb-sc ${cls}" title="${esc(tip)}"><dt>${l}</dt><dd${id ? ` id="${id}"` : ''}>${v}</dd></div>`;
    return `<div class="xb-sh"><b>${esc(nm)}</b> <small>${esc(code)}</small><a class="xb-sp" href="#stock/${esc(code)}">個股頁</a></div>
      <dl class="xb-sst" id="xbSst" aria-label="${esc(nm)} 統計">
        ${c('筆數', `${trades.length}<small>已出場 ${closed.length}</small>`, '', '這一檔的交易筆數（含持股已滿、未進入組合的訊號）', 'sc-n')}
        ${c('累積報酬', `<span class="${sgn(tot)}">${tot > 0 ? '+' : ''}${pct(tot)}</span>`, 'xbDTot', '各筆漲幅（已扣手續費、證交稅、滑價）連乘；只做這一檔，不是組合績效', 'sc-r')}
        ${c('勝率', `${win == null ? '—' : pct(win, 0)}<small>樣本 ${closed.length} 筆</small>`, '', '已出場交易中賺錢的比例，樣本少參考性低', 'sc-w')}
        ${c('均持有', `${hold.toFixed(0)}<small>交易日</small>`, '', '每筆從進場到出場平均經過的交易日', 'sc-h')}
        ${c('該檔年化', '…', 'xbDAnn', '只做這一檔、空手時淨值不動，把累積報酬依整段回測期間年化；期間不足 180 天不算', 'sc-a')}
        ${c('最大回撤', '…', 'xbDMdd', '只做這一檔的淨值從高點跌到最低點的最大跌幅（不是組合回撤）')}
      </dl>`;
  }
  /* 第七輪 T：儲存策略鈕（功能鍵 explore.bt.save）。只有按下才存，邏輯在 explore_bt.js（它握有目前頁籤的條件）；這裡只畫鈕與提示位置 */
  const canSave = () => { try { return !!(window.TwPerm && window.TwPerm.can('explore.bt.save')); } catch (e) { return false; } };
  const saveBtn = () => `<button type="button" class="xb-save" id="xbSave"${canSave() ? '' : ' aria-disabled="true"'} title="把目前這組選股條件存成一個新的「我的策略」分頁（按了才會存）">儲存策略</button><span class="xb-savemsg" id="xbSaveMsg" role="status" aria-live="polite">${canSave() ? '' : '註冊會員以上可儲存策略'}</span>`;
  function htmlT(code, res, nameOf) {
    const trades = tradesOf(code, res), nm = (nameOf && nameOf(code)) || code, closed = trades.filter((t) => t.status === 'closed').length;
    const allow = can();
    return `${statsHTML(trades, nm, code)}<h4 class="xb-h xb-eh">每筆狀況<small class="xb-hs">　${trades.length} 筆（已出場 ${closed}）・游標移過或點一列，左邊 K 線同步</small>${fnHTML(viewIdx(trades, fsOf(code)).length, trades.length)}</h4>
      ${fltHTML(trades, fsOf(code), viewIdx(trades, fsOf(code)).length)}<div class="xb-scr">${tableHTML(trades, code)}</div>
      <div class="xb-dact"><button type="button" class="xb-csv" id="xbCsv"${allow ? '' : ' aria-disabled="true"'}>匯出 CSV</button><span class="xb-why" id="xbCsvWhy">${allow ? '逐筆交易，內容與上表一致（Excel 可直接開）' : 'Plus 以上可匯出 CSV'}</span>${saveBtn()}</div>`;
  }
  const html = (code, res, nameOf) => htmlK(code, res, nameOf) + htmlT(code, res, nameOf);

  /* CSV：表頭＋逐筆（與 #xbDTbl 同欄同值，前面多代號與名稱方便合併檔案）；開頭加 BOM，Excel 才不會把中文開成亂碼 */
  function csvText(code, res, nameOf) {
    const q = (v) => { const s = String(v == null ? '' : v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const nm = (nameOf && nameOf(code)) || '';
    const head = ['代號', '名稱', '進場日', '進場價', '出場日', '出場價', '漲幅（已扣成本）', '持有天數', '出場原因'];
    const rows = tradesOf(code, res).map((t) => [code, nm, t.entry_date, px(t.entry_px), t.status === 'open' ? '仍持有' : t.exit_date, px(t.exit_px),
      `${t.net > 0 ? '+' : ''}${pct(t.net)}`, t.hold_days, REASON[t.reason] || t.reason]);
    return '﻿' + [head].concat(rows).map((r) => r.map(q).join(',')).join('\r\n') + '\r\n';
  }
  function download(code, res, nameOf) {
    const blob = new Blob([csvText(code, res, nameOf)], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `回測逐筆_${code}.csv`;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  /* 該檔年化與最大回撤填進個股分頁的統計列（分頁切走再切回來會重畫，所以獨立成函式，切回時再填一次） */
  function fillStats() {
    if (!ST || !ST.ps) return; const ps = ST.ps, ann = $('#xbDAnn'), mdd = $('#xbDMdd');
    if (ann) { ann.innerHTML = `<span class="${sgn(ps.annual)}">${pct(ps.annual)}</span>${ps.annual == null ? '<small>期間不足半年</small>' : ''}`; }
    if (mdd) mdd.innerHTML = `<span class="xb-ddv2">${pct(ps.mdd)}</span>`;
    markRows();   // 分頁切走再切回來表格重畫，選取色要補回
  }
  function destroy() {
    if (!ST) return;
    try { ST.ro && ST.ro.disconnect(); ST.offScroll && ST.offScroll(); clearTimeout(ST.rt); } catch (e) { /* 已銷毀 */ }
    try { ST.draw && ST.draw.destroy(); } catch (e) { /* 已銷毀 */ }
    try { ST.k && ST.k.remove(); } catch (e) { /* 已銷毀 */ }
    try { ST.d && ST.d.remove(); } catch (e) { /* 已銷毀 */ }
    ST = null;
  }

  async function mount(code, res, nameOf) {
    destroy();
    const kEl = $('#xbK'), dEl = $('#xbDD'), msg = $('#xbDSt'); if (!kEl || !dEl) return;
    const LWC = window.LightweightCharts, KU = window.KUtil, KI = window.KInd;
    const trades = tradesOf(code, res);
    const mine = ST = { code, res, trades, nEntry: 0, nExit: 0, bars: 0, k: null, d: null, ready: false };
    if (!LWC || !KU || !window.TwBt || !window.TwBt.bars) { msg.textContent = 'K 線元件還沒載入，請重新整理頁面。'; return; }
    const se = res.series.dates, bars = await window.TwBt.bars(code, se[0], se[se.length - 1]).catch(() => null);
    if (ST !== mine || !document.body.contains(kEl)) return;   // 等資料時使用者已換檔或收起
    if (!bars || !bars.dates.length) { msg.textContent = '沒有這檔的價格資料，無法畫 K 線（交易清單仍可看、可匯出）。'; kEl.classList.add('isempty'); dEl.classList.add('isempty'); return; }
    KU.refreshTheme(); const C = KU.colors, n = bars.dates.length;
    const ps = perStock(trades, bars, res.summary.period_days || 0);
    mine.ps = ps; fillStats();

    const common = (visible) => ({
      autoSize: true, layout: { attributionLogo: false, background: { color: C.bg }, textColor: C.text, fontSize: 12 },
      grid: { vertLines: { visible: false }, horzLines: { color: C.grid } },
      rightPriceScale: { borderColor: C.line || C.grid, minimumWidth: 64 },
      timeScale: { borderColor: C.line || C.grid, visible, rightOffset: 0, barSpacing: 6, minBarSpacing: 0.5, fixLeftEdge: true, fixRightEdge: true },   // 12-07 Andy 圖7：縮小到底左右不可留白
      handleScale: { axisPressedMouseMove: { time: true, price: false }, mouseWheel: true, pinch: true },
      handleScroll: { mouseWheel: true, pressedMouseMove: true, horzTouchDrag: true, vertTouchDrag: false },
      localization: { locale: 'zh-TW' }
    });
    const k = mine.k = LWC.createChart(kEl, common(false)), dchart = mine.d = LWC.createChart(dEl, common(true));
    const candle = k.addSeries(LWC.CandlestickSeries, { upColor: C.up, downColor: C.down, borderUpColor: C.up, borderDownColor: C.down, wickUpColor: C.up, wickDownColor: C.down, priceLineVisible: false, lastValueVisible: false });   // 第六輪 P：最新價標籤會蓋住右側刻度，關掉（最新價看十字線或下方清單）
    const cdata = bars.dates.map((d, i) => ({ time: d, open: bars.o[i], high: bars.h[i], low: bars.l[i], close: bars.c[i] }));
    candle.setData(cdata);
    const ma = KI.sma(bars.c, 20), maS = k.addSeries(LWC.LineSeries, { color: C.ma[0], lineWidth: 1, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false });
    maS.setData(bars.dates.map((d, i) => (ma[i] == null ? null : { time: d, value: ma[i] })).filter(Boolean));
    /* 標記：進場一筆一個；出場只標已出場的（仍持有沒有出場日）。同一天進出多筆也各自一個，所以標記數＝交易數 */
    const set = new Set(bars.dates), marks = [];
    trades.forEach((t) => {
      if (set.has(t.entry_date)) { marks.push({ ti: trades.indexOf(t), time: t.entry_date, position: 'belowBar', shape: 'arrowUp', color: C.ma[0], text: 'Buy' }); mine.nEntry++; }
      if (t.status === 'closed' && set.has(t.exit_date)) { marks.push({ ti: trades.indexOf(t), time: t.exit_date, position: 'aboveBar', shape: 'arrowDown', color: t.net > 0 ? C.up : C.down, text: 'Sell' }); mine.nExit++; }
    });
    marks.sort((a, b) => (a.time < b.time ? -1 : a.time > b.time ? 1 : 0));
    /* 12-07 第八輪 Andy 圖9：交易一多（64 筆）Buy／Sell 字糊成一團。三角形一律保留（滑過仍有十字線與下方清單可看詳情）；
       文字只在「同一側、相鄰標記水平距離 ≥ LBL_GAP」才畫，交易 > 12 筆一律不畫字。距離隨縮放變，所以縮放／拖曳後重算。 */
    const LBL_GAP = 32, LBL_MAX = 12;
    mine.vis = new Set(viewIdx(trades, fsOf(code)));
    const allMarks = marks;
    const plug = LWC.createSeriesMarkers(candle, allMarks.filter((m) => mine.vis.has(m.ti)).map((m) => Object.assign({}, m, { text: '' })));
    const relabel = () => {
      const marks = allMarks.filter((m) => mine.vis.has(m.ti));   // 第七輪 R：K 線標記只畫篩選後的列
      let on = marks.length <= LBL_MAX * 2 && mine.vis.size <= LBL_MAX;
      const xs = marks.map((m) => { const x = k.timeScale().timeToCoordinate(m.time); return x == null ? null : x; });
      const text = marks.map((m, i) => {
        if (!on || xs[i] == null) return false;
        for (let j = 0; j < marks.length; j++) if (j !== i && marks[j].position === m.position && xs[j] != null && Math.abs(xs[j] - xs[i]) < LBL_GAP) return false;
        return true;
      });
      mine.lbl = marks.map((m, i) => ({ time: m.time, pos: m.position, x: xs[i], text: m.text, shown: text[i] }));
      try {   // 第六輪 M：被選取那一筆的進出場標記放大（size 3）並一定標字（Buy／Sell＋價），其他維持原樣
        plug.setMarkers(marks.map((m, i) => { const o = { time: m.time, position: m.position, shape: m.shape, color: m.color, text: text[i] ? m.text : '' };
          if (mine.focus != null && m.ti === mine.focus) { o.size = 3; o.text = `${m.text} ${px(m.position === 'belowBar' ? trades[m.ti].entry_px : trades[m.ti].exit_px)}`; }
          return o; }));
      } catch (e) { /* 舊版沒有 setMarkers */ }
    };
    mine.relabel = relabel;
    const dds = dchart.addSeries(LWC.BaselineSeries, { baseValue: { type: 'price', price: 0 }, topLineColor: C.down, topFillColor1: 'rgba(0,0,0,0)', topFillColor2: 'rgba(0,0,0,0)',
      bottomLineColor: C.down, bottomFillColor1: 'rgba(46,229,157,.04)', bottomFillColor2: 'rgba(46,229,157,.38)', lineWidth: 1, priceLineVisible: false,
      priceFormat: { type: 'custom', formatter: (v) => `${(v * 100).toFixed(1)}%`, minMove: 0.001 } });
    dds.setData(bars.dates.map((d, i) => ({ time: d, value: ps.dd[i] })));
    /* 同軸：兩張圖的日期一樣 → 邏輯索引一樣，直接把可視範圍互相複製（lock 防止來回遞迴） */
    let lock = false;
    const link = (a, b) => a.timeScale().subscribeVisibleLogicalRangeChange((r) => { if (lock || !r) return; lock = true; try { b.timeScale().setVisibleLogicalRange(r); } finally { lock = false; } });
    link(k, dchart); link(dchart, k);
    const sh = Math.max(0, n - 260); k.timeScale().setVisibleLogicalRange({ from: sh, to: n - 1 }); dchart.timeScale().setVisibleLogicalRange({ from: sh, to: n - 1 });
    k.timeScale().subscribeVisibleLogicalRangeChange(() => relabel()); relabel();
    mine.candle = candle; mine.dds = dds; mine.ix = {}; bars.dates.forEach((d, i) => { mine.ix[d] = i; }); mine.hl = k.addSeries(LWC.HistogramSeries, { priceScaleId: 'xbband', priceLineVisible: false, lastValueVisible: false, base: 0, autoscaleInfoProvider: () => ({ priceRange: { minValue: 0, maxValue: 1 } }) });
    try { k.priceScale('xbband').applyOptions({ scaleMargins: { top: 0, bottom: 0 }, visible: false }); } catch (e) { /* 舊版 */ }   // 第六輪 M：整段半透明底色帶（值固定 1、獨立隱藏刻度，鋪滿整個圖高）
    mine.plug = plug; mine.marks = allMarks; mine.C = C;
    mine.bc = bars;
    /* 12-07 第五輪（Andy 02:20「K線圖需要具備一般個股繪圖功能」）：重用 site/drawtools.js（DECISIONS #289），不另寫一套。
       這張圖是直接用 LightweightCharts 建的，不是 KChart，所以給 Drawings 一個只含它會用到的欄位的轉接物件（chart／candle／el／data／opts）。
       localStorage key「tw.draw.選股回測.<代號>」跟個股頁（tw.draw.<代號>.<週期>）分開，不互相蓋線；工具列掛法照 industry.js drawBar()。 */
    try {
      const DT = window.DrawTools, bar = $('#xbDrawBar');
      if (DT && bar) {
        kEl.style.position = kEl.style.position || 'relative';
        const kc = { chart: k, candle, el: kEl, data: cdata, opts: {}, legendRect: null };
        mine.draw = new DT.Drawings(kc, `tw.draw.選股回測.${code}`);
        DT.mountBar(bar, { tool: 'cursor', get: () => (ST && ST.draw) || null, onTool: () => {}, onStyle: () => {} });
      }
    } catch (e) { mine.draw = null; }
    try {   // 第八輪：桌機工具列在 K 線左邊 → 回撤圖左邊讓出同寬，兩張圖的時間軸才會上下對齊（手機工具列在上方、不用讓）
      const bar = $('#xbDrawBar'), kw = bar && bar.parentElement;
      if (kw && getComputedStyle(kw).flexDirection === 'row') { const off = bar.offsetWidth + (parseFloat(getComputedStyle(kw).columnGap) || 0); dEl.style.marginLeft = `${off}px`; dEl.style.width = `calc(100% - ${off}px)`; }
    } catch (e) { /* 對不齊不影響功能 */ }
    try {   // 十字游標同步：K 線上移到哪天，下面回撤圖也亮那一天
      k.subscribeCrosshairMove((p) => {
        try { if (p && p.time) dchart.setCrosshairPosition(ps.dd[bars.dates.indexOf(p.time)], p.time, dds); else dchart.clearCrosshairPosition(); } catch (e) { /* 舊版沒有 */ }
        if (mine.sync) return;   // 這是績效圖叫我亮的，不要再回喊一次
        mine.cdate = (p && p.time) ? String(p.time) : null;
        if (window.TwXBtK.onCross) window.TwXBtK.onCross(mine.cdate);   // 績效圖（含回撤格）同一天顯示垂直線與數值
      });
    } catch (e) { /* 舊版沒有 */ }
    /* 第六輪 J：K 線使用者拉／縮／平移 → 通知績效圖同步期間。程式自己設的範圍（setWin／focus／初始）記在 lastAB，值一樣就不回報，避免來回無限迴圈 */
    mine.cw = kEl.clientWidth; mine.lastAB = [sh, n - 1]; mine.quiet = Date.now() + 500;   // 剛畫好、剛縮放視窗時的範圍變動不是使用者拉的，不回報
    k.timeScale().subscribeVisibleLogicalRangeChange((r) => {
      if (!r || !mine.ready || Date.now() < mine.quiet) return; const a = Math.max(0, Math.round(r.from)), b = Math.min(n - 1, Math.round(r.to));
      if (kEl.clientWidth !== mine.cw) { mine.cw = kEl.clientWidth; mine.lastAB = [a, b]; return; }   // 容器寬度變了（視窗縮放）造成的範圍改變不是使用者拉的
      if (mine.lastAB && mine.lastAB[0] === a && mine.lastAB[1] === b) return;
      mine.lastAB = [a, b]; clearTimeout(mine.rt);
      mine.rt = setTimeout(() => { if (ST === mine && window.TwXBtK.onRange && b - a >= 1) { window.TwXBtK.win = [bars.dates[a], bars.dates[b]]; window.TwXBtK.onRange(bars.dates[a], bars.dates[b]); } }, 60);
    });
    /* 第六輪 K：游標離開 K 線／回撤圖（或頁面捲動）→ 十字線與同步的績效圖提示框一起收掉 */
    const leave = () => { try { k.clearCrosshairPosition(); dchart.clearCrosshairPosition(); } catch (e) { /* 已銷毀 */ } mine.cdate = null; if (window.TwXBtK.onCross) window.TwXBtK.onCross(null); };
    [kEl, dEl].forEach((e) => ['mouseleave', 'pointerleave'].forEach((t) => e.addEventListener(t, leave))); window.addEventListener('scroll', leave, { passive: true });
    mine.offScroll = () => window.removeEventListener('scroll', leave);
    /* 第六輪 I（Andy 圖2）：瀏覽器縮放／視窗改寬時 autoSize 偶爾跟不上（容器 0×0 或剛換版面）→ 自己再量一次、強制 resize，
       範圍若被清掉（null）就補回目前記錄的範圍，K 線與回撤圖不會空白或錯位 */
    if (window.ResizeObserver) {
      let lastW = 0, lastH = 0;
      mine.ro = new ResizeObserver(() => {
        const w = kEl.clientWidth, h = kEl.clientHeight, dw = dEl.clientWidth, dh = dEl.clientHeight; if (!(w > 0 && h > 0)) return;
        if (w === lastW && h === lastH) return; lastW = w; lastH = h; mine.quiet = Date.now() + 400;
        try {
          k.resize(w, h); dchart.resize(dw, dh);
          if (!k.timeScale().getVisibleLogicalRange()) { const ab = mine.lastAB || [sh, n - 1]; k.timeScale().setVisibleLogicalRange({ from: ab[0], to: ab[1] }); dchart.timeScale().setVisibleLogicalRange({ from: ab[0], to: ab[1] }); }
          relabel();
        } catch (e) { /* 圖已銷毀 */ }
      });
      mine.ro.observe(kEl); mine.ro.observe(dEl);
    }
    mine.bars = n; mine.ps = ps; mine.dates = bars.dates; mine.ready = true;
    if (window.TwXBtK.win) setWin(window.TwXBtK.win[0], window.TwXBtK.win[1]);   // 績效圖下方拉 Bar 已經縮過 → 換股後 K 線仍停在同一段期間
    msg.innerHTML = `共 ${n} 根日 K・進場標記 <b id="xbDEn">${mine.nEntry}</b> 個、出場標記 <b>${mine.nExit}</b> 個（對應 ${trades.length} 筆交易）`;
    kEl.dataset.entries = String(mine.nEntry); kEl.dataset.exits = String(mine.nExit); kEl.dataset.trades = String(trades.length); kEl.dataset.visMarks = String(allMarks.filter((m) => mine.vis.has(m.ti)).length);
  }

  /* 12-07 第四輪（Andy 圖8）：每筆狀況列 → 游標移過＝K 線十字線落在進場日、進出區間畫一條粗線高亮；點擊＝K 線跳到並置中該筆區間 */
  function span(t) { if (!ST || !ST.ix) return null; const a = ST.ix[t.entry_date], b = t.status === 'open' ? ST.bars - 1 : ST.ix[t.exit_date]; return a == null ? null : { a, b: b == null ? a : b }; }
  /* 底色帶：持有期間（進場日～出場日；仍持有到最後一根）整段半透明。hover＝淡、選取＝濃 */
  function band(i, strong) {
    const t = ST.trades[i], r = t && span(t); if (!r) { ST.hl.setData([]); return false; }
    const B = ST.bc, col = strong ? 'rgba(245,166,35,.34)' : 'rgba(245,166,35,.16)';
    ST.hl.setData(B.dates.slice(r.a, r.b + 1).map((d) => ({ time: d, value: 1, color: col }))); return true;
  }
  function hl(i) {
    if (!ST || !ST.ready) return; const t = ST.trades[i], r = t && span(t);
    if (!r) { if (ST.focus == null) ST.hl.setData([]); try { ST.k.clearCrosshairPosition(); } catch (e) { /* 舊版 */ } ST.hi = null; return; }
    band(i, ST.focus === i);
    ST.hi = i;
  }
  /* 進出場價水平虛線（只有被選取那筆才畫） */
  function priceLines(i) {
    (ST.pl || []).forEach((l) => { try { ST.candle.removePriceLine(l); } catch (e) { /* 已移除 */ } }); ST.pl = [];
    const t = i == null ? null : ST.trades[i]; if (!t) return;
    const mk = (price, title, color) => { try { ST.pl.push(ST.candle.createPriceLine({ price, color, lineWidth: 1, lineStyle: 2, axisLabelVisible: true, title })); } catch (e) { /* 舊版 */ } };
    mk(t.entry_px, '進場', ST.C.ma[0]); if (t.status === 'closed' && t.exit_px != null) mk(t.exit_px, '出場', t.net > 0 ? ST.C.up : ST.C.down);
  }
  function markRows() { document.querySelectorAll('#xbDTbl tbody tr').forEach((x) => x.classList.toggle('xb-sel', ST && ST.focus != null && +x.dataset.ti === ST.focus)); }
  /* 第六輪 M：點某一筆＝選取（底色帶＋放大標記＋進出場價虛線＋清單選取色＋K 線平移到該筆）；點另一筆換過去；再點同一筆取消 */
  function focus(i) {
    if (!ST || !ST.ready) return;
    if (ST.focus === i) { ST.focus = null; ST.hl.setData([]); ST.hi = null; priceLines(null); markRows(); try { ST.k.clearCrosshairPosition(); } catch (e) { /* 舊版 */ } ST.relabel && ST.relabel(); return; }
    const t = ST.trades[i], r = t && span(t); if (!r) return;
    const w = Math.max(40, (r.b - r.a) * 3), c = (r.a + r.b) / 2;
    let from = Math.round(c - w / 2), to = Math.round(c + w / 2); if (from < 0) { to -= from; from = 0; } if (to > ST.bars - 1) { from = Math.max(0, from - (to - ST.bars + 1)); to = ST.bars - 1; }
    ST.focus = i; ST.lastAB = [from, to];
    ST.k.timeScale().setVisibleLogicalRange({ from, to }); band(i, true); ST.hi = i; priceLines(i); markRows(); ST.relabel && ST.relabel();
    const row = document.querySelector(`#xbDTbl tbody tr[data-ti="${i}"]`); if (row && row.scrollIntoView) row.scrollIntoView({ block: 'nearest' });
  }
  /* 績效圖拉 Bar → K 線（與其回撤圖，兩張同軸）縮放到同一段日期；日期換算成這檔 K 線的邏輯索引 */
  /* 拖拉 Bar 時事件很密：K 線與回撤圖互相同步是非同步的，連續快速設定會讓舊範圍被回填蓋掉 → 只在停手 50ms 後套用最後一次 */
  let winTimer = 0;
  function setWin(d1, d2) {
    clearTimeout(winTimer);
    winTimer = setTimeout(() => {
      if (!ST || !ST.ready) return; const ds = ST.dates; let a = 0, b = ds.length - 1;
      while (a < ds.length && ds[a] < d1) a++; while (b >= 0 && ds[b] > d2) b--;
      if (b - a < 1) return;
      try { ST.lastAB = [a, b]; ST.k.timeScale().setVisibleLogicalRange({ from: a, to: b }); ST.d.timeScale().setVisibleLogicalRange({ from: a, to: b }); ST.winSet = [ds[a], ds[b]]; } catch (e) { /* 圖已銷毀 */ }
    }, 50);
  }
  /* 績效圖游標在某天 → K 線與回撤圖同一天出現十字線（該天這檔沒有價格就清掉） */
  function crossAt(date) {
    if (!ST || !ST.ready) return; if ((date || null) === ST.cdate) return; ST.cdate = date || null;
    ST.sync = true;
    try {
      const i = date ? ST.ix[date] : undefined;
      if (i != null) { ST.k.setCrosshairPosition(ST.bc.c[i], date, ST.candle); ST.d.setCrosshairPosition(ST.ps.dd[i], date, ST.dds); }
      else { ST.k.clearCrosshairPosition(); ST.d.clearCrosshairPosition(); }
    } catch (e) { /* 舊版沒有 */ } finally { ST.sync = false; }
  }
  let bound = false;
  function bind() {
    if (bound) return; bound = true;
    document.addEventListener('mouseover', (e) => { const r = e.target.closest && e.target.closest('#xbDTbl tbody tr[data-ti]'); if (r && ST && ST.hi !== +r.dataset.ti) hl(+r.dataset.ti); });
    document.addEventListener('mouseout', (e) => { const r = e.target.closest && e.target.closest('#xbDTbl tbody'); if (r && !(e.relatedTarget && r.contains(e.relatedTarget)) && ST) { if (ST.focus != null) hl(ST.focus); else hl(-1); } });
    document.addEventListener('click', (e) => { const r = e.target.closest && e.target.closest('#xbDTbl tbody tr[data-ti]'); if (r) focus(+r.dataset.ti); });
    /* 第七輪 R：點表頭排序（升冪→降冪→回原順序）、篩選控制項、清除 */
    document.addEventListener('click', (e) => {
      const t = e.target; if (!ST || !t.closest) return; const f = fsOf(ST.code);
      const sk = t.closest('.xb-sk');
      if (sk) { const k = sk.dataset.sk; if (f.key !== k) { f.key = k; f.dir = 1; } else if (f.dir > 0) f.dir = -1; else { f.key = ''; f.dir = 1; } applyFlt(); return; }
      if (t.closest('#xbFDir')) { f.dir = -f.dir; if (!f.key) f.key = 'entry'; applyFlt(); return; }
      if (t.closest('#xbFClr')) { FSM[ST.code] = null; const g = fsOf(ST.code); ['xbFR', 'xbFS', 'xbFD1', 'xbFD2'].forEach((id) => { const el = $('#' + id); if (el) el.value = ''; }); void g; applyFlt(); }
    });
    document.addEventListener('change', (e) => {
      const t = e.target; if (!ST || !t.id) return; const f = fsOf(ST.code);
      if (t.id === 'xbFR') f.reason = t.value; else if (t.id === 'xbFS') f.sign = t.value; else if (t.id === 'xbFD1') f.d1 = t.value; else if (t.id === 'xbFD2') f.d2 = t.value;
      else if (t.id === 'xbFSort') { f.key = t.value; f.dir = 1; } else return;
      applyFlt();
    });
    document.addEventListener('click', (e) => {
      const b = e.target.closest && e.target.closest('#xbCsv'); if (!b || !ST) return;
      if (b.getAttribute('aria-disabled') === 'true') { const w = $('#xbCsvWhy'); if (w) w.textContent = 'Plus 以上可匯出 CSV；目前方案不能匯出'; return; }
      download(ST.code, ST.res, window.TwXBtK._nameOf);
    });
  }

  window.TwXBtK = {
    htmlK: (code, res, nameOf) => { bind(); window.TwXBtK._nameOf = nameOf; return htmlK(code, res, nameOf); },
    htmlT: (code, res, nameOf) => { bind(); window.TwXBtK._nameOf = nameOf; return htmlT(code, res, nameOf); },
    hl, focus, fillStats, setWin, crossAt, win: null, onCross: null,
    html: (code, res, nameOf) => { bind(); window.TwXBtK._nameOf = nameOf; return html(code, res, nameOf); },
    mount: (code, res, nameOf) => { window.TwXBtK._nameOf = nameOf; return mount(code, res, nameOf); },
    destroy, csvText, perStock, _st: () => ST, _fs: (c) => fsOf(c),
    /* 驗收用：兩張圖目前的可視邏輯範圍 */
    _ranges: () => (ST && ST.k && ST.d ? { k: ST.k.timeScale().getVisibleLogicalRange(), d: ST.d.timeScale().getVisibleLogicalRange() } : null)
  };
})();
