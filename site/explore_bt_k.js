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

  function tableHTML(trades) {
    const rows = trades.map((t) => `<tr${t.in_portfolio ? '' : ' class="xb-skip" title="持股已滿，未進入組合（不計入組合績效）"'}><td class="num">${esc(t.entry_date)}</td><td class="num">${px(t.entry_px)}</td>
      <td class="num">${t.status === 'open' ? '仍持有' : esc(t.exit_date)}</td><td class="num">${px(t.exit_px)}</td>
      <td class="num ${sgn(t.net)}"><b>${t.net > 0 ? '+' : ''}${pct(t.net)}</b></td><td class="num">${t.hold_days}</td><td class="xb-rs">${esc(REASON[t.reason] || t.reason)}</td></tr>`).join('');
    return `<div class="xb-tw"><table class="xb-tbl xb-dtbl" id="xbDTbl"><thead><tr><th>進場日</th><th>進場價</th><th>出場日</th><th>出場價</th><th>漲幅（已扣成本）</th><th>持有天數</th><th>出場原因</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  }

  /* 外殼：先給畫面骨架（交易清單馬上有、圖與年化回撤等 K 棒載入後補） */
  function html(code, res, nameOf) {
    const trades = tradesOf(code, res), nm = (nameOf && nameOf(code)) || code, closed = trades.filter((t) => t.status === 'closed').length;
    const allow = can();
    return `<section class="xb-det" id="xbDet" data-code="${esc(code)}" aria-label="${esc(nm)} 單檔明細">
      <div class="xb-dh"><b>${esc(nm)}</b> <small>${esc(code)}</small><a class="xb-sp" href="#stock/${esc(code)}">個股頁</a><button type="button" class="xb-x" id="xbDetX" aria-label="收起單檔明細">收起</button></div>
      <div class="xb-dcards" id="xbDCards"><div class="xb-c"><small>交易筆數</small><b>${trades.length}</b><em>已出場 ${closed}・仍持有 ${trades.length - closed}</em></div>
        <div class="xb-c"><small>該檔年化</small><b id="xbDAnn">…</b><em id="xbDTot"></em></div>
        <div class="xb-c"><small>該檔最大回撤</small><b id="xbDMdd">…</b><em>只做這一檔的回撤</em></div></div>
      <p class="xb-dleg" id="xbDLeg">K 線上 <span class="xb-mk in">▲ 進</span> 進場（訊號隔日開盤）・<span class="xb-mk up">▼ 出</span> 賺錢出場・<span class="xb-mk down">▼ 出</span> 賠錢出場；黃線＝20 日均線；下圖＝這檔的回撤，與 K 線同一條時間軸，拖曳縮放會一起動。</p>
      <div class="xb-kv" id="xbK" aria-label="K 線與進出場標記"></div>
      <div class="xb-ddv" id="xbDD" aria-label="該檔回撤曲線"></div>
      <p class="xb-dst" id="xbDSt" role="status">載入 K 線中…</p>
      <h5 class="xb-h">該檔交易清單（${trades.length} 筆）</h5>${tableHTML(trades)}
      <div class="xb-dact"><button type="button" class="xb-csv" id="xbCsv"${allow ? '' : ' aria-disabled="true"'}>匯出 CSV</button><span class="xb-why" id="xbCsvWhy">${allow ? '逐筆交易，內容與上表一致（Excel 可直接開）' : 'Plus 以上可匯出 CSV'}</span></div>
      <p class="xb-cnt">年化與回撤算「只做這一檔、每次訊號都進場」的歷史模擬（含未進組合的訊號、空手時不動），不是組合績效。</p></section>`;
  }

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

  function destroy() {
    if (!ST) return;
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
    const ann = $('#xbDAnn'), mdd = $('#xbDMdd'), tot = $('#xbDTot');
    if (ann) { ann.innerHTML = `<span class="${sgn(ps.annual)}">${pct(ps.annual)}</span>`; tot.textContent = `累積 ${pct(ps.total)}${ps.annual == null ? '・期間不足半年不算年化' : ''}`; }
    if (mdd) mdd.innerHTML = `<span class="down">${pct(ps.mdd)}</span>`;

    const common = (visible) => ({
      autoSize: true, layout: { attributionLogo: false, background: { color: C.bg }, textColor: C.text, fontSize: 12 },
      grid: { vertLines: { visible: false }, horzLines: { color: C.grid } },
      rightPriceScale: { borderColor: C.line || C.grid, minimumWidth: 64 },
      timeScale: { borderColor: C.line || C.grid, visible, rightOffset: 2, barSpacing: 6, minBarSpacing: 1 },
      handleScale: { axisPressedMouseMove: { time: true, price: false }, mouseWheel: true, pinch: true },
      handleScroll: { mouseWheel: true, pressedMouseMove: true, horzTouchDrag: true, vertTouchDrag: false },
      localization: { locale: 'zh-TW' }
    });
    const k = mine.k = LWC.createChart(kEl, common(false)), dchart = mine.d = LWC.createChart(dEl, common(true));
    const candle = k.addSeries(LWC.CandlestickSeries, { upColor: C.up, downColor: C.down, borderUpColor: C.up, borderDownColor: C.down, wickUpColor: C.up, wickDownColor: C.down, priceLineVisible: false });
    candle.setData(bars.dates.map((d, i) => ({ time: d, open: bars.o[i], high: bars.h[i], low: bars.l[i], close: bars.c[i] })));
    const ma = KI.sma(bars.c, 20), maS = k.addSeries(LWC.LineSeries, { color: C.ma[0], lineWidth: 1, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false });
    maS.setData(bars.dates.map((d, i) => (ma[i] == null ? null : { time: d, value: ma[i] })).filter(Boolean));
    /* 標記：進場一筆一個；出場只標已出場的（仍持有沒有出場日）。同一天進出多筆也各自一個，所以標記數＝交易數 */
    const set = new Set(bars.dates), marks = [];
    trades.forEach((t) => {
      if (set.has(t.entry_date)) { marks.push({ time: t.entry_date, position: 'belowBar', shape: 'arrowUp', color: C.ma[0], text: '進' }); mine.nEntry++; }
      if (t.status === 'closed' && set.has(t.exit_date)) { marks.push({ time: t.exit_date, position: 'aboveBar', shape: 'arrowDown', color: t.net > 0 ? C.up : C.down, text: '出' }); mine.nExit++; }
    });
    marks.sort((a, b) => (a.time < b.time ? -1 : a.time > b.time ? 1 : 0));
    LWC.createSeriesMarkers(candle, marks);
    const dds = dchart.addSeries(LWC.BaselineSeries, { baseValue: { type: 'price', price: 0 }, topLineColor: C.down, topFillColor1: 'rgba(0,0,0,0)', topFillColor2: 'rgba(0,0,0,0)',
      bottomLineColor: C.down, bottomFillColor1: 'rgba(46,229,157,.04)', bottomFillColor2: 'rgba(46,229,157,.38)', lineWidth: 1, priceLineVisible: false,
      priceFormat: { type: 'custom', formatter: (v) => `${(v * 100).toFixed(1)}%`, minMove: 0.001 } });
    dds.setData(bars.dates.map((d, i) => ({ time: d, value: ps.dd[i] })));
    /* 同軸：兩張圖的日期一樣 → 邏輯索引一樣，直接把可視範圍互相複製（lock 防止來回遞迴） */
    let lock = false;
    const link = (a, b) => a.timeScale().subscribeVisibleLogicalRangeChange((r) => { if (lock || !r) return; lock = true; try { b.timeScale().setVisibleLogicalRange(r); } finally { lock = false; } });
    link(k, dchart); link(dchart, k);
    const sh = Math.max(0, n - 260); k.timeScale().setVisibleLogicalRange({ from: sh - 0.5, to: n + 1.5 }); dchart.timeScale().setVisibleLogicalRange({ from: sh - 0.5, to: n + 1.5 });
    try {   // 十字游標同步：K 線上移到哪天，下面回撤圖也亮那一天
      k.subscribeCrosshairMove((p) => { try { if (p && p.time) dchart.setCrosshairPosition(ps.dd[bars.dates.indexOf(p.time)], p.time, dds); else dchart.clearCrosshairPosition(); } catch (e) { /* 舊版沒有 */ } });
    } catch (e) { /* 舊版沒有 */ }
    mine.bars = n; mine.ps = ps; mine.dates = bars.dates; mine.ready = true;
    msg.innerHTML = `共 ${n} 根日 K・進場標記 <b id="xbDEn">${mine.nEntry}</b> 個、出場標記 <b>${mine.nExit}</b> 個（對應 ${trades.length} 筆交易）`;
    kEl.dataset.entries = String(mine.nEntry); kEl.dataset.exits = String(mine.nExit); kEl.dataset.trades = String(trades.length);
  }

  let bound = false;
  function bind() {
    if (bound) return; bound = true;
    document.addEventListener('click', (e) => {
      const b = e.target.closest && e.target.closest('#xbCsv'); if (!b || !ST) return;
      if (b.getAttribute('aria-disabled') === 'true') { const w = $('#xbCsvWhy'); if (w) w.textContent = 'Plus 以上可匯出 CSV；目前方案不能匯出'; return; }
      download(ST.code, ST.res, window.TwXBtK._nameOf);
    });
  }

  window.TwXBtK = {
    html: (code, res, nameOf) => { bind(); window.TwXBtK._nameOf = nameOf; return html(code, res, nameOf); },
    mount: (code, res, nameOf) => { window.TwXBtK._nameOf = nameOf; return mount(code, res, nameOf); },
    destroy, csvText, perStock, _st: () => ST,
    /* 驗收用：兩張圖目前的可視邏輯範圍 */
    _ranges: () => (ST && ST.k && ST.d ? { k: ST.k.timeScale().getVisibleLogicalRange(), d: ST.d.timeScale().getVisibleLogicalRange() } : null)
  };
})();
