/* ==================================================================================
   市場明細「大盤融資維持率」（2026-10-20，Andy 範本「大盤融資維持率 圖3-5」）  #market/margin  data-snap="margin"
   資料 data/market_fut.json（pipeline/compute/mktfut.py，只讀資料湖）。
   寫成獨立檔、app.js 只留兩個接點（MKT 分頁清單＋drawMarket 的派工一行），跟別人同時改市場明細時衝突最少。
   紅漲綠跌（--rise／--fall）。圖照圖表庫 C 款（直條）與折線；週期鈕＝近 30／60／120 日。
   ================================================================================== */
(function () {
  const KINDS = { credit: '信用交易' };
  const SNAP = { credit: 'margin' };
  const st = { days: 126, who: 'foreign', view: 'bal', tab: 'mkt', chart: 'ratio', rk: 'margin', mk: 'twse' };   // rk＝個股排行看融資（margin）或融券（short）；mk＝大盤看上市／上櫃／合計
  // 2026-11-06 Andy：信用交易頁維持率擴大成「上市＋上櫃」，分段開關切換；選擇記在 localStorage（拿不到就用預設上市）
  const MKL = { twse: '上市', tpex: '上櫃', all: '上市＋上櫃' };
  try { const v = localStorage.getItem('tw.mf.mk'); if (MKL[v]) st.mk = v; } catch (e) { /* 私密視窗 */ }
  let H = null, DATA = null, META = null;
  const txColor = () => css('--c-tx', document.documentElement.getAttribute('data-theme') !== 'light' ? '#E2E8F0' : '#0F172A');

  const css = (v, d) => { try { return getComputedStyle(document.documentElement).getPropertyValue(v).trim() || d; } catch (e) { return d; } };
  const num = (v, d = 0) => (v == null || Number.isNaN(v)) ? '—' : Number(v).toLocaleString('zh-TW', { minimumFractionDigits: d, maximumFractionDigits: d });
  const sg = (v, d = 0) => (v == null || Number.isNaN(v)) ? '—' : (v > 0 ? '+' : '') + num(v, d);
  const cls = (v) => (v > 0 ? 'up' : v < 0 ? 'down' : 'flat');
  const md = (d) => String(d || '').slice(5);
  const tail = (rows) => (st.days ? rows.slice(-st.days) : rows);

  const HOWS = {
    credit: `<b>信用交易（大盤融資維持率）怎麼看</b><br>融資＝向券商借錢買股票。<b>維持率 ＝ 融資股票總市值 ÷ 融資總餘額 × 100%</b>：數字越高，整體融資部位的安全墊越厚；越接近 130%，越多帳戶面臨追繳。<br><br>
      <b>大盤融資維持率是什麼？</b> 向券商借錢買股票（融資）時，股票現值對借款的比例。比例越高越安全；大盤整體的數字能看出槓桿部位的「安全墊」還剩多厚。<br><br>
      <b>130% 追繳門檻是什麼意思？</b> 個別融資帳戶的擔保品現值跌到借款的 130% 以下，券商會通知補錢（追繳），補不上就可能被強制賣出。這條線是個別帳戶的規則；大盤整體數字接近 130% 不代表全面斷頭，因為各戶成本不同（圖上虛線）。<br><br>
      <b>上市／上櫃／合計</b>：分段開關切換。上市＝上市個股融資餘額 × 當日收盤價加總 ÷ 上市整體融資金額；上櫃＝同一個算法換成上櫃個股與上櫃整體融資金額（櫃買中心開放資料），右軸改看櫃買指數；合計＝兩邊市值相加 ÷ 兩邊融資金額相加（不是兩個比率平均），只收兩邊都有資料的日子。上櫃整體融資金額的開放資料只給最新一天，所以上櫃與合計從開始收集那天起逐日累積，沒有更早的歷史。<br><br>
      <b>和證交所公布的維持率一樣嗎？</b> 不一樣，這裡一律是<b>估算</b>。官方公布的是「整戶擔保維持率」（例如 2026/11/05 官方 159.77%），這裡的數字通常比官方高，差異來自兩處：① <b>不是整戶</b>：官方把每一戶的融資、融券部位合在一起算，這裡只能用全市場的融資股票現值 ÷ 融資借款；② <b>沒有融券保證金</b>：整戶維持率的分子、分母都含融券的擔保品與保證金，公開資料沒有逐戶的數字，這裡完全沒算進去。所以只能看趨勢方向，不能拿來對官方數字。<br><br>
      <b>追繳是看整戶，不看單一個股</b>：證交所 2026 年 8 月重申，追繳與處分依投資人的<b>整戶</b>擔保維持率判斷，「不存在單一個股維持率低於 130% 即追繳」；坊間推估的個股維持率因為不知道每一戶的全部部位，不能當成會不會被追繳的依據。這裡也因此不提供「維持率低於 130% 的個股檔數」這類數字。<br><br>
      <b>部分估算</b>：維持率旁若標「部分估算」，代表當日部分個股資料尚未到齊，以前一日餘額補算。<br><br><b>上櫃與合計怎麼算</b>：櫃買中心開放資料只有上櫃個股融資張數、沒有整體融資金額，所以上櫃的分母（融資借款）由本站估算：每檔依當日融資買進張數×收盤價×融資成數六成累加、賣出與償還依均價扣除，再用上市「官方融資金額 ÷ 同法估算值」的近 20 日中位數校準。對照櫃買中心 2025 年 11 月公布的上櫃融資餘額，誤差約 0.1～1%。合計＝上市＋上櫃市值加總 ÷ 融資金額加總（不是兩個比率平均）。<br><br><b>限制</b>：融資成本與市值有時間差；個股排行只含上市；當日資料不足八成檔數的日子不收。融資增加標紅、減少標綠（台股慣例）。<br><br><b>個股排行</b>：分段開關切「融資／融券」。融資增減排行＝當日融資餘額增減（千張）；融券增減排行＝當日融券餘額增減（千張），融券增加代表放空的人變多（同樣增加標紅、減少標綠）。兩個排行是同一個資料日，範圍是上市個股。想看個股層級請到<a href="#stock">個股頁</a>看融資融券。資料來源：證交所公開資料。`,
  };

  function howBtn(kind) {
    return `<button class="howbtn pop" data-how="mf-${kind}" data-ttl="${KINDS[kind]}" type="button" aria-label="${KINDS[kind]}怎麼看">?</button>`
      + `<div class="howtxt" id="how-mf-${kind}" hidden><div class="howbody">${HOWS[kind]}</div></div>`;
  }
  const seg = (id, items, cur) => `<div class="seg tiny" id="${id}" role="group">${items.map(([k, l]) =>
    `<button type="button" data-k="${k}" class="${String(k) === String(cur) ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  const tile = (label, val, sub, c) => `<div class="mf-tile"><span class="mf-l">${label}</span><b class="mf-v ${c || ''}">${val}</b><span class="mf-s ${c || ''}">${sub || ''}</span></div>`;
  const empty = (msg) => `<div class="empty">${msg}</div>`;

  function shell(kind, title, sub, ctl, inner, asof) {
    return `<div class="card mf-card" data-snap="${SNAP[kind]}" id="mf-${kind}">
      <div class="row spread mf-head"><div class="mf-bar" style="margin:0">${howBtn(kind)}</div>
        <div class="mf-ctl">${ctl}</div></div>
      <div class="muted mf-sub">${sub}</div>${inner}</div>`;
  }
  const dayCtl = () => seg('mfDays', [[30, '30日'], [60, '60日'], [120, '120日']], st.days);

  function table(head, rows) {
    return `<div class="tw mf-tbl"><table><thead><tr>${head.map((h, i) => `<th class="${i ? '' : 'l'}">${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
  }

  /* ---------------- 大盤融資維持率（Andy 10-20 範本「大盤融資維持率 圖3-5」） ---------------- */
  const sortSt = { k: 'd', dir: -1 };
  function linkCharts(body, cs, getDates) {
    // 圖與圖、圖與明細表連動（style_guide §18）：滑過任一張圖 → 另一張同一天出提示、表格那天 .hl；點一下＝鎖定那天（.lk），再點取消
    if (typeof echarts === 'undefined') return;
    const inst = cs.filter(Boolean);
    inst.forEach(c => { c.group = 'mfgrp'; });
    try { echarts.connect('mfgrp'); } catch (e) { /* 舊版沒有也不影響單張 */ }
    // 2026-10-20 Andy「圖五重複出現錯誤」：連動的圖各出一個提示框 → 只讓游標所在那張出提示，另一張只留十字線（共用 App 的 TwOneTip）
    const one = window.TwOneTip ? window.TwOneTip(inst) : null;
    const rowOf = (d) => body.querySelector(`#mfTbl tr[data-d="${d}"]`);
    const clear = (cls0) => body.querySelectorAll('#mfTbl tr.' + cls0).forEach(r => r.classList.remove(cls0));
    let locked = null;
    const dts = () => getDates();
    const hl = (d) => { clear('hl'); if (d) { const r = rowOf(d); if (r) { r.classList.add('hl'); const box = r.closest('.mf-scroll'); if (box) { const t = r.offsetTop - box.clientHeight / 2; box.scrollTop = Math.max(0, t); } } } };
    inst.forEach(c => {
      // 同一個圖實例會被重畫（排序、換期間）→ 先拆掉上一輪綁的事件，免得越疊越多
      if (c.__lk) { c.off('updateAxisPointer', c.__lk.u); c.getZr().off('globalout', c.__lk.g); c.getZr().off('click', c.__lk.c); }
      const u = (e) => { const x = e.axesInfo && e.axesInfo[0]; if (x && x.value != null) hl(typeof x.value === 'number' ? dts()[x.value] : dts().find(d => md(d) === x.value)); };
      const g = () => hl(locked);
      const k = (ev) => { const p = [ev.offsetX, ev.offsetY]; if (!c.containPixel('grid', p)) { locked = null; clear('lk'); return; }
        const idx = c.convertFromPixel({ gridIndex: 0 }, p)[0]; const d = dts()[Math.round(idx)];
        clear('lk'); if (locked === d) { locked = null; return; } locked = d; const r = rowOf(d); if (r) r.classList.add('lk'); };
      c.on('updateAxisPointer', u); c.getZr().on('globalout', g); c.getZr().on('click', k); c.__lk = { u, g, c: k };
    });
    body.querySelectorAll('#mfTbl tr[data-d]').forEach(tr => {
      tr.onmouseenter = () => { const i = dts().indexOf(tr.dataset.d); if (one) one.reset(); const c0 = inst[0]; try { c0.dispatchAction({ type: 'showTip', seriesIndex: 0, dataIndex: i }); } catch (e) { /* 圖已換掉 */ } hl(tr.dataset.d); };
      tr.onmouseleave = () => hl(locked);
    });
  }
  function rankList(title, list, cls0) {
    // 長條照三大法人個股同款（軌道＋漸層；增加＝紅、減少＝綠），以該欄最大值為滿格
    const mx = Math.max(1, ...list.map(r => Math.abs(r.chg)));
    return `<div class="mf-rank"><b class="${cls0}">${title}</b>${list.length ? list.map((r, i) => `<a class="mf-rk" href="#stock/${r.code}" title="${r.code} ${H.fmt.esc(r.name || '')}（點一下到個股頁看融資融券）"><span class="mf-n">${i + 1}</span><span class="mf-nm"><b>${r.code}</b> ${H.fmt.esc(r.name || '')}</span><span class="num mf-val ${cls(r.chg)}">${sg(r.chg / 1000, 2)} 千張</span><span class="mf-sb"><span class="trk"><i class="${cls(r.chg)}" style="width:${Math.max(3, Math.abs(r.chg) / mx * 100).toFixed(1)}%"></i></span></span></a>`).join('') : '<span class="muted">—</span>'}</div>`;
  }
  const grpSel = new Set();
  // 排除 ETF：站上通用判斷＝代號 00 開頭（含槓桿 L/反向 R、債券 B、主動 A，與 app.js／industry.js 同一條）；狀態記 localStorage，預設不排除
  const isEtf = (c) => /^00/.test(String(c || ''));
  const noEtfGet = () => { try { return localStorage.getItem('tw.mf.noetf') === '1'; } catch (e) { return false; } };
  const noEtfSet = (v) => { try { localStorage.setItem('tw.mf.noetf', v ? '1' : '0'); } catch (e) { /* 無痕模式 */ } };
  function paintRank(body, rk) {
    const box = body.querySelector('#mfRankBody'); if (!box || !rk) return;
    const ne = noEtfGet();
    const rs = (rk.rows || []).filter(r => (!grpSel.size || (r.g || []).some(g => grpSel.has(g))) && !(ne && isEtf(r.code)));
    const up = rs.filter(r => r.chg > 0).sort((a, b) => b.chg - a.chg).slice(0, 8), dn = rs.filter(r => r.chg < 0).sort((a, b) => a.chg - b.chg).slice(0, 8);
    box.innerHTML = rankList('增加 Top 8', up, 'up') + rankList('減少 Top 8', dn, 'down');
  }
  function wireRank(body, rk) {
    const dd = body.querySelector('#mfGroupDD'); if (!dd || !rk || !H.msDD) return;
    const ck = body.querySelector('#mfNoEtf'); if (ck) { ck.checked = noEtfGet(); ck.onchange = () => { noEtfSet(ck.checked); paintRank(body, rk); }; }
    const cnt = {}; (rk.rows || []).forEach(r => (r.g || []).forEach(g => { cnt[g] = (cnt[g] || 0) + 1; }));
    const names = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a]);
    let ms;
    const sync = () => { ms.sync({ rows: names.map(n => ({ name: n, on: grpSel.has(n), color: css('--cat-1', '#6ec0e6'), val: cnt[n] + ' 檔' })),
      count: `共 ${names.length} 個族群 · 已選 ${grpSel.size} 個（不選＝全市場）`, label: grpSel.size ? `已選 ${grpSel.size} 個` : '全市場', n: grpSel.size }); paintRank(body, rk); };
    ms = H.msDD(dd, { menu: { rf: 'market', kind: 'mfgroup' },
      onToggle: (c) => { if (c.checked) grpSel.add(c.dataset.n); else grpSel.delete(c.dataset.n); sync(); },
      onAll: (vis) => { (vis || names).forEach(n => grpSel.add(n)); sync(); },
      onNone: (vis) => { (vis || names).forEach(n => grpSel.delete(n)); sync(); } });
    sync();
  }
  const MCOLS = [['d', '日期', r => r.d, 'l'], ['ratio', '維持率', r => num(r.ratio, 2) + '%', ''], ['margin_lots', '融資餘額(張)', r => num(r.margin_lots), ''],
    ['margin_chg', '資增減', r => sg(r.margin_chg), 'chg'], ['margin_yi', '融資金額(億)', r => num(r.margin_yi, 1), ''], ['short_lots', '融券餘額', r => num(r.short_lots), ''], ['short_chg', '券增減', r => sg(r.short_chg), 'chg']];

  function drawMargin(body) {
    // ★ 2026-10-20「圖五重複出現錯誤」根因：換期間／排序／換分頁都會 body.innerHTML 重建，上一輪的圖實例沒收 ——
    // 它仍在 echarts.connect 群組裡，提示框又 appendToBody 留在 body，連動事件一來就在舊位置多冒一個。重建前先收掉。
    body.querySelectorAll('[_echarts_instance_]').forEach((d) => { try { const i = window.echarts.getInstanceByDom(d); if (i && !i.isDisposed()) i.dispose(); } catch (e) { /* 已收掉 */ } });
    const m = (DATA && DATA.margin) || {};
    if (!(m.rows || []).length) { body.innerHTML = shell('credit', '信用交易', '融資維持率（估算）、融資融券餘額與加權指數', '', empty('尚無資料'), null); return; }
    const mks = m.mkts || { twse: m.rows };
    if (!MKL[st.mk]) st.mk = 'twse';
    // 個股排行只有上市（排行不分市場），排行分頁一律拿上市的列，免得選了上櫃又還沒資料時排行也被擋掉
    const all = st.tab === 'rank' ? (mks.twse || m.rows) : (mks[st.mk] || []);
    const idxName = (m.idx_name || {})[st.mk] || '加權指數', mkl = MKL[st.mk];
    const mkSeg = `<div class="seg tiny mf-mkseg" id="mfMkSeg" role="group" aria-label="市場">${Object.keys(MKL).map(k => `<button type="button" data-k="${k}" class="${st.mk === k ? 'on' : ''}">${k === 'all' ? '合計' : MKL[k]}</button>`).join('')}</div>`;
    const wireMk = () => body.querySelectorAll('#mfMkSeg button').forEach(b => b.onclick = () => { if (b.dataset.k === st.mk) return; st.mk = b.dataset.k;
      try { localStorage.setItem('tw.mf.mk', st.mk); } catch (e) { /* 私密視窗 */ } render('credit', body); });
    if (!all.length) {
      // 上櫃／合計還沒有任何一天的整體融資金額（櫃買開放資料只給最新一天，從開始收集那天起累積）：留著開關讓人切回上市
      body.innerHTML = `<div class="card mf-card" data-snap="margin" id="mf-credit"><div class="mf-bar"><div class="seg fp-prod mf-tab" id="mfTab" role="group" aria-label="信用交易分頁"><button type="button" data-k="mkt" class="on">大盤</button><button type="button" data-k="rank">個股排行</button></div>${howBtn('credit')}</div>${mkSeg}`
        + empty(`${mkl}融資維持率（估算）資料累積中：上櫃整體融資金額來自櫃買中心開放資料，只提供最新一天，自開始收集那天起逐日累積，第一筆收進來後就會出現。`) + `</div>`;
      wireMk();
      body.querySelectorAll('#mfTab button').forEach(b => b.onclick = () => { if (b.dataset.k === st.tab) return; st.tab = b.dataset.k; render('credit', body); });
      return;
    }
    const last = all[all.length - 1], prev = all[all.length - 2] || {};
    // 期間鈕：資料不足該期間（< 90%）就反灰，title 寫「資料自 MM/DD 起」；目前選的若不足 → 退到「全部」
    const dayOk = (d) => !d || all.length >= d * 0.9;
    if (!dayOk(st.days)) st.days = 0;
    const dayBtns = [[21, '1月'], [63, '3月'], [126, '6月'], [250, '1年'], [750, '3年'], [1250, '5年'], [0, '全部']].map(([k, l]) => dayOk(k)
      ? `<button type="button" data-k="${k}" class="${+k === +st.days ? 'on' : ''}">${l}</button>`
      : `<button type="button" data-k="${k}" disabled aria-disabled="true" title="資料自 ${md(all[0].d).replace('-', '/')} 起（${all.length} 個交易日），不足${l}">${l}</button>`).join('');
    const dlt = (a, b) => (a != null && b != null) ? a - b : null;
    // 維持率要上市個股融資到齊才算得出來（常比整體市場融資晚一天）：最新一天沒有值時，大數字改顯示最近一個有值的日子並標日期，不顯示「—」
    const rIdx = (() => { for (let i = all.length - 1; i >= 0; i--) if (all[i].ratio != null) return i; return -1; })();
    const rLast = rIdx >= 0 ? all[rIdx] : last;
    let rPrev = {}; for (let i = rIdx - 1; i >= 0; i--) if (all[i].ratio != null) { rPrev = all[i]; break; }
    const rOld = rIdx >= 0 && rIdx < all.length - 1;
    const dr = dlt(rLast.ratio, rPrev.ratio), dY = dlt(last.margin_yi, prev.margin_yi);
    const dayStale = !!(META && META.data_date && last.d && last.d < META.data_date);
    const hero = `<div class="mf-top"><div class="mf-big">${mkSeg}<span class="mf-l">${mkl}融資維持率（估算）${rOld ? ` <small class="mf-rd" title="${md(last.d).replace('-', '/')} 的${mkl}個股融資還沒到齊，維持率先顯示最近一個算得出來的日子">${md(rLast.d).replace('-', '/')}</small>` : ''}</span><b class="mf-bn ${cls(dr)}">${rLast.ratio == null ? '—' : num(rLast.ratio, 2) + '%'}${rLast.partial ? ' <small class="mf-part" title="當日部分個股資料尚未到齊，以前一日餘額補算">部分估算</small>' : ''}${rLast.money_est ? ' <small class="mf-part" id="mfEst" title="櫃買中心開放資料沒有上櫃整體融資金額，上櫃分母用個股融資買進成本逐日累算、再以上市官方融資金額校準（對照 2025-11 櫃買公布值誤差約 1%）">上櫃分母估算</small>' : ''}</b>
        <span class="${cls(dr)}">較前日 ${dr == null ? '—' : sg(dr, 2) + ' pp'}</span></div>`;
    const tiles = `<div class="mf-tiles">` + tile('融資餘額（億元）', num(last.margin_yi, 1), '', '')
      + tile('較前日（億元）', sg(dY, 1), '', cls(dY))
      + tile('融券餘額（張）', num(last.short_lots), '', '')
      + tile('融券增減（張）', sg(last.short_chg), '', cls(last.short_chg)) + `</div></div>`;
    const sorted = [...tail(all)].sort(   /* 複製一份再排：「全部」時 tail 回原陣列，就地排序會讓圖的 X 軸跟著倒過來 */
      (a, b) => { const x = a[sortSt.k], y = b[sortSt.k]; return ((x == null ? -Infinity : x) > (y == null ? -Infinity : y) ? 1 : -1) * sortSt.dir; });
    const tb = `<div class="tw mf-scroll"><table id="mfTbl"><thead><tr>${MCOLS.map(c => `<th class="${c[3] === 'l' ? 'l' : ''} mf-sort${sortSt.k === c[0] ? ' on' : ''}" data-s="${c[0]}">${c[1]}${sortSt.k === c[0] ? (sortSt.dir > 0 ? ' ▲' : ' ▼') : ''}</th>`).join('')}</tr></thead><tbody>${
      sorted.map(r => `<tr data-d="${r.d}">${MCOLS.map(c => `<td class="${c[3] === 'l' ? 'l' : 'num'} ${c[3] === 'chg' ? cls(r[c[0]]) : ''}">${c[2](r)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    // 個股排行：分段開關切「融資／融券」（2026-10-26 Andy：「需要新增一個融券的」）；同一位置換內容，不上下堆兩區（andy_ui_rules 〇-6）
    if (st.rk === 'short' && !m.short_rank) st.rk = 'margin';
    const rk = st.rk === 'short' ? m.short_rank : m.rank;
    const rkSeg = `<div class="seg tiny" id="mfRkSeg" role="group" aria-label="排行"><button type="button" data-k="margin" class="${st.rk === 'short' ? '' : 'on'}">融資</button>`
      + (m.short_rank ? `<button type="button" data-k="short" class="${st.rk === 'short' ? 'on' : ''}">融券</button>` : `<button type="button" data-k="short" disabled aria-disabled="true" title="融券排行資料尚未產出">融券</button>`) + `</div>`;
    const rankHtml = rk ? `<div class="mf-ranks"><div class="mf-rkhead"><h4 style="margin:0">${st.rk === 'short' ? '融券增減排行' : '融資增減排行'} <small class="muted">${md(rk.d).replace('-', '/')}</small></h4>${rkSeg}</div>
        <div class="mf-gsel"><div class="rotdd wide msdd" id="mfGroupDD" data-dd="mfgroup">
          <button type="button" class="ddbtn" aria-haspopup="true" aria-expanded="false" title="只看某些族群的個股">族群：<b>全市場</b><i aria-hidden="true">▾</i></button>
          <div class="ddpanel" aria-label="族群（可複選）" hidden>
            <input type="search" class="sndd-q" placeholder="搜尋族群名稱" aria-label="搜尋族群名稱" autocomplete="off">
            <div class="ddbar"><span class="muted sndd-n"></span><button type="button" class="btn small dd-all">全選</button><button type="button" class="btn small dd-none">全不選</button></div>
            <div class="ddlist"></div></div></div>
          <label class="mf-noetf" title="勾選後，增加／減少 Top 8 都排除 ETF（代號 00 開頭：一般、槓桿、反向、債券、主動式）重算前 8 名"><input type="checkbox" id="mfNoEtf"> 排除 ETF</label></div>
        <div class="mf-rkgrid" id="mfRankBody"></div></div>` : '';
    const isRank = st.tab === 'rank';
    const bar = `<div class="mf-bar"><div class="seg fp-prod mf-tab" id="mfTab" role="group" aria-label="信用交易分頁"><button type="button" data-k="mkt" class="${isRank ? '' : 'on'}">大盤</button><button type="button" data-k="rank" class="${isRank ? 'on' : ''}">個股排行</button></div>${howBtn('credit')}
        <div class="mf-ctl">${dayStale ? `<span class="mf-stale" title="資料日 ${last.d}，比最近一個交易日舊，雲端管線還沒更新到">資料未更新</span>` : ''}${isRank ? '' : `<div class="seg tiny" id="mfDays" role="group" aria-label="期間">${dayBtns}</div>`}</div></div>`;
    const mktPane = `${hero}${tiles}<div class="mf-split" data-chart="${st.chart}"><div class="mf-charts">
        <div class="mf-cseg"><div class="seg tiny" id="mfCSeg" role="group" aria-label="圖表"><button type="button" data-k="ratio" class="${st.chart === 'bal' ? '' : 'on'}">維持率</button><button type="button" data-k="bal" class="${st.chart === 'bal' ? 'on' : ''}">融資餘額</button></div></div>
        <div class="mf-cbox" data-c="ratio"><h4 class="mf-h">${mkl}融資維持率 × ${idxName}</h4><div id="mfChart" class="chart mf-ch"></div></div>
        <div class="mf-cbox" data-c="bal"><h4 class="mf-h">${mkl}融資餘額 × ${idxName}</h4><div id="mfChart2" class="chart mf-ch"></div></div></div>
        <div class="mf-tblbox"><h4 class="mf-h">每日明細 <small class="muted">（點欄名排序・點一列鎖定）</small></h4>${tb}</div></div>`;
    body.innerHTML = `<div class="card mf-card" data-snap="margin" id="mf-credit">${bar}${isRank ? (rankHtml || empty('尚無資料')) : mktPane}</div>`;
    const paint = () => {
    if (isRank) return [];
    const rows = tail(all);
    const rise = css('--rise', '#ff4d6d'), fall = css('--fall', '#2ee59d'), c1 = css('--c-mgn-ratio', '#E11D48'), cm = css('--c-mgn-bal', '#0EA5E9'), c2 = txColor(), amber = css('--c-short', '#F59E0B'), ink = css('--ink-2', '#9aa7c0');
    const xs = { type: 'category', data: rows.map(r => md(r.d)), axisLabel: { hideOverlap: true } };
    const grid = { left: 56, right: 56, top: 30, bottom: 28 }, gl = { lineStyle: { opacity: .15 } };
    const ch1 = H.chart('mfChart', { grid, legend: { top: 0, right: 0, textStyle: { color: ink } }, tooltip: { trigger: 'axis', axisPointer: { type: 'cross' } }, xAxis: xs,
      yAxis: [{ type: 'value', scale: true, min: (v) => Math.floor(Math.min(v.min, 130) - 5), axisLabel: { formatter: v => num(v, 0) + '%' }, splitLine: gl }, { type: 'value', scale: true, axisLabel: { formatter: v => num(v, 0) }, splitLine: { show: false } }],
      series: [{ name: '融資維持率(%)', type: 'line', symbol: 'none', lineStyle: { width: 2, color: c1 }, itemStyle: { color: c1 }, data: rows.map(r => r.ratio),
                 markLine: { silent: true, symbol: 'none', lineStyle: { type: 'dashed', color: amber }, label: { formatter: '130% 個別帳戶追繳線', color: amber, position: 'insideEndTop' }, data: [{ yAxis: 130 }] } },
               { name: idxName + '(右軸)', type: 'line', yAxisIndex: 1, symbol: 'none', lineStyle: { width: 2, color: c2 }, itemStyle: { color: c2 }, data: rows.map(r => r.taiex) }] });
    const ch2 = H.chart('mfChart2', { grid: { left: 56, right: 56, top: 30, bottom: 28 }, legend: { top: 0, right: 0, textStyle: { color: ink } }, tooltip: { trigger: 'axis', axisPointer: { type: 'cross' } }, xAxis: xs,
      yAxis: [{ type: 'value', scale: true, axisLabel: { formatter: v => num(v, 0) }, splitLine: gl },
              { type: 'value', scale: true, axisLabel: { formatter: v => num(v, 0) }, splitLine: { show: false } }],
      series: [{ name: '融資餘額(億元)', type: 'line', symbol: 'none', lineStyle: { width: 2, color: cm }, itemStyle: { color: cm }, data: rows.map(r => r.margin_yi) },
               { name: idxName, type: 'line', yAxisIndex: 1, symbol: 'none', lineStyle: { width: 2, color: c2 }, itemStyle: { color: c2 }, data: rows.map(r => r.taiex) }] });
    return [ch1, ch2];
    };
    const cs = paint();
    linkCharts(body, cs, () => tail(all).map(r => r.d));
    wireRank(body, rk); 
    body.querySelectorAll('#mfTab button').forEach(b => b.onclick = () => { if (b.dataset.k === st.tab) return; st.tab = b.dataset.k; render('credit', body); });
    body.querySelectorAll('#mfRkSeg button').forEach(b => b.onclick = () => { if (b.disabled || b.dataset.k === st.rk) return; st.rk = b.dataset.k; render('credit', body); });
    wireMk();
    body.querySelectorAll('#mfCSeg button').forEach(b => b.onclick = () => { st.chart = b.dataset.k; render('credit', body); });
    // 換期間：整頁重畫（圖、明細表、區間一起換；圖實例沿用，事件在 linkCharts 先拆再綁）
    body.querySelectorAll('#mfDays button').forEach(b => b.onclick = () => { if (b.disabled) return; st.days = +b.dataset.k; render('credit', body); });
    body.querySelectorAll('#mfTbl th[data-s]').forEach(th => th.onclick = () => { const k = th.dataset.s; sortSt.dir = sortSt.k === k ? -sortSt.dir : -1; sortSt.k = k; render('credit', body); });
  }

  (function css0() {
    if (document.getElementById('mfStyle')) return;
    const el = document.createElement('style'); el.id = 'mfStyle';
    el.textContent = `.mf-card{margin:0 0 14px;padding:12px 14px}.mf-head{gap:10px;flex-wrap:wrap}.mf-asof{color:var(--ink-3,#8ea0c4);font-weight:400;margin-left:6px}
.mf-ctl{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.mf-big .mf-mkseg{align-self:flex-start;margin:0 0 4px}.mf-sub{font-size:12.5px;margin:6px 0 10px}
.mf-tiles{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:0 0 10px}
.mf-tile{display:flex;flex-direction:column;gap:2px;padding:8px 10px;border:1px solid var(--line,rgba(142,160,196,.2));border-radius:8px;min-width:0}
.mf-l{font-size:12px;color:var(--ink-3,#8ea0c4)}.mf-v{font-size:18px;font-variant-numeric:tabular-nums}.mf-s{font-size:12px}
.mf-tile .up,.mf-bn.up,.mf-rank .up,.mf-rk .up,.mf-big .up,#mfTbl .up{color:var(--rise)}.mf-tile .down,.mf-bn.down,.mf-big .down,.mf-rank .down,#mfTbl .down{color:var(--fall)}.mf-tbl{margin-top:10px}
.mf-hero{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:0 0 10px}.mf-part{font-size:12px;font-weight:400;color:var(--ink-3,#8ea0c4);margin-left:6px}.mf-big{display:flex;flex-direction:column;gap:3px}.mf-bn{font-size:24px;font-variant-numeric:tabular-nums}.mf-sum{margin:4px 0 0;font-size:13px;color:var(--ink-2,#9aa7c0)}
.mf-how{display:flex;flex-direction:column;gap:4px;padding:10px 12px;border:1px solid var(--line,rgba(142,160,196,.2));border-radius:8px;font-size:13px}
.mf-grid{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:14px}.mf-main{min-width:0}.mf-aside{display:flex;flex-direction:column;gap:8px}
.mf-ex{border:1px solid var(--line,rgba(142,160,196,.2));border-radius:8px;padding:8px 10px;font-size:13px}.mf-ex summary{cursor:pointer;font-weight:600}.mf-more{font-size:13px}
.mf-h{margin:14px 0 6px}.mf-note{font-size:12.5px;margin:2px 0}.mf-card .mf-scroll{max-height:340px!important;overflow:auto!important}.mf-sort{cursor:pointer;user-select:none}.mf-sort.on{color:var(--cat-1)}
/* 2026-10-20 版面：頂端一列（大數字＋四格 KPI）、中間兩圖上下＋明細表右側等高、說明全進「?」、個股排行另一個分頁 */
.mf-bar{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:0 0 10px}.mf-bar .mf-ctl{margin-left:auto}.mf-stale{font-size:12px;font-weight:700;padding:1px 8px;border-radius:999px;border:1px solid #F59E0B;color:#F59E0B;white-space:nowrap}
.mf-top{display:grid;grid-template-columns:minmax(220px,.8fr) minmax(0,2.2fr);gap:12px;align-items:stretch;margin:0 0 10px}.mf-top .mf-tiles{margin:0}.mf-d{margin-left:8px;font-weight:400;color:var(--ink-3,#8ea0c4)}
.mf-split{display:grid;grid-template-columns:minmax(0,6fr) minmax(0,4fr);gap:12px;align-items:stretch}.mf-charts{display:flex;flex-direction:column;gap:6px;min-width:0}.mf-cbox{min-width:0}
.mf-ch{width:100%;height:clamp(170px,calc((100vh - 400px) / 2),300px)}.mf-split .mf-h{margin:4px 0 4px;font-size:16px}
.mf-tblbox{min-width:0;contain:size;display:flex;flex-direction:column}.mf-split .mf-tblbox .mf-scroll{flex:1 1 0;min-height:0;max-height:none!important}
.mf-cseg{display:none}
@media (max-width:640px){.mf-cseg{display:block;margin:0 0 6px}.mf-split[data-chart="ratio"] .mf-cbox[data-c="bal"],.mf-split[data-chart="bal"] .mf-cbox[data-c="ratio"]{display:none}}
@media (max-width:900px){.mf-top{grid-template-columns:1fr}.mf-split{display:flex;flex-direction:column}.mf-tblbox{contain:none;display:block}.mf-split .mf-tblbox .mf-scroll{max-height:320px!important}.mf-ch{height:220px}}
#mfTbl tr.hl td{background:color-mix(in srgb,var(--cyan,#8fb2f2) 14%,transparent)}#mfTbl tr.lk td{background:color-mix(in srgb,var(--cyan,#8fb2f2) 26%,transparent)}#mfTbl td,#mfTbl th{text-align:center!important}#mfTbl td.l,#mfTbl th.l{text-align:left!important}
.mf-ranks{margin-top:14px}.mf-rkhead{display:flex;align-items:center;gap:10px;margin:0 0 6px;flex-wrap:wrap}.mf-gsel{margin:0 0 8px;display:flex;align-items:center;gap:12px;flex-wrap:wrap}.mf-noetf{display:inline-flex;align-items:center;gap:5px;font-size:13px;cursor:pointer;white-space:nowrap}.mf-noetf input{width:16px;height:16px;margin:0}.mf-rkgrid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px}@media (max-width:760px){.mf-rkgrid{grid-template-columns:minmax(0,1fr)}}.mf-rank{min-width:0;display:flex;flex-direction:column;gap:4px}
.mf-rank>b{padding-left:6px}.mf-rk{display:grid;grid-template-columns:18px minmax(0,1fr) auto;column-gap:8px;row-gap:3px;align-items:start;padding:4px 6px;border-radius:6px;text-decoration:none;color:inherit}.mf-rk:hover{background:rgba(142,160,196,.12)}.mf-n{width:16px;color:var(--ink-3,#8ea0c4)}.mf-nm{min-width:0;overflow-wrap:anywhere;line-height:1.35}.mf-nm b{font-weight:600;font-variant-numeric:tabular-nums}.mf-val{white-space:nowrap;font-size:13px}
.mf-sb{grid-column:2 / 4;min-width:0;display:flex}.mf-sb .trk{flex:1;height:12px;border-radius:3px;background:color-mix(in srgb,var(--ink-3,#8ea0c4) 16%,transparent);overflow:hidden}.mf-sb i{display:block;height:12px;border-radius:3px}
.mf-sb i.up{background:linear-gradient(90deg,color-mix(in srgb,var(--rise) 45%,transparent),var(--rise))}.mf-sb i.down{background:linear-gradient(90deg,color-mix(in srgb,var(--fall) 45%,transparent),var(--fall))}
.mf-val{flex:0 0 6.5em;text-align:right;font-variant-numeric:tabular-nums;font-size:12.5px}`;
    document.head.appendChild(el);
  })();

  const DRAW = { credit: drawMargin };

  function wire(kind, body) {
    const on = (id, key) => { const el = body.querySelector('#' + id); if (!el) return;
      el.querySelectorAll('button').forEach(b => b.onclick = () => { const v = b.dataset.k; st[key] = key === 'days' ? +v : v; render(kind, body); }); };
    if (kind !== 'credit') on('mfDays', 'days');
  }
  function render(kind, body) { DRAW[kind](body); wire(kind, body);
    if (kind === 'credit' && st.tab !== 'rank' && window.TwMarginDash) window.TwMarginDash.mount(body, { meta: META, chart: H && H.chart, auto: (((DATA && DATA.margin) || {}).mkts || {}).all || [] });   // 2026-11-06 全市場信用風險（官方儀表板）人工登錄，site/margindash.js
  }

  async function draw(kind, body, title, helpers) {
    H = helpers;
    title.innerHTML = '信用交易';
    body.innerHTML = `<div class="card mf-card"><div class="empty">載入中…</div></div>`;
    try { DATA = await H.load('market_fut', { fallback: {} }); } catch (e) { DATA = {}; }
    try { META = await H.load('meta', { fallback: null }); } catch (e) { META = null; }
    if (!body.isConnected || document.getElementById('mktBody') !== body) return;
    render(kind, body);
  }

  window.TwMktFut = { kinds: KINDS, draw, has: (k) => !!KINDS[k] };
})();
