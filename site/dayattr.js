/* ============================================================================
   今日漲跌拆解（site/dayattr.js）—— P-1205-D2，2026-12-06
   ----------------------------------------------------------------------------
   產品第一問「錢往哪跑」落到個股：這一檔今天的漲跌，多少是跟著大盤、多少是族群一起動、多少是它自己。
   資料 data/day_attr.json（pipeline/compute/dayattr.py；口徑寫在那支與 JSON 的 method，這裡只畫、不重算）。
     stocks[code] = [r, mk, gp, own, gid, beta, flag]（欄位順序看 cols）：r＝今日漲跌幅 %，mk／gp／own 三段加起來＝r。
   位置：個股頁 K 線卡名稱區下方，緊接在風險警示條 #riskBar 之後（沒有警示條就接在 #skHead 後面）；
         手機 #skHead 被藏起來時（mobile3.js 的個股頁）插在 K 線卡最上面。跟 riskflag.js 同一招，不改 industry.js／mobile3.js。
   畫什麼：一條以 0 為軸的三色堆疊橫棒 #daBar（正的往右、負的往左）＋一行字
           「今日 +X%：大盤帶 a%｜族群（名稱）帶 b%｜自己 c%」＋小字「依今日價量計算，不是原因解釋」。
   規矩：
     · 顏色不用紅綠（紅綠是漲跌）：大盤灰藍、族群青、自己紫；正負只用 0 軸左右分。
     · 只陳述「依今日價量算出來的分配」，不寫成因、不寫買賣意見。flag：beta1（上市未滿 120 日，大盤段以 beta＝1 估）、
       thin（族群成分不足 3 檔，族群段不計）、halt（前一交易日停牌、今日復牌，大盤與族群段含停牌期間累積）都在小字註明。
     · 手機（≤640 或 html.m4）只顯示橫棒＋一行「今日 +X%」，點「拆解」才展開三個數字（樣式 m4/20261206-dayattr.css）。
   功能鍵：stock.dayattr（橫棒＋大盤＋族群層，四方案全開）、stock.dayattr.own（自己那段 #daOwn：訪客鎖、註冊會員以上開）。
     stock.dayattr 被管理者關掉時整條不畫（同 risk.flag 的做法，小條不蓋大卡）；#daOwn 的鎖由 perm.js 蓋（features.js 的 note＝一行備註，不彈大卡）。
   不重畫：已畫好且 key（代號＋資料日＋自己段權限）沒變就不動 —— 不然 perm.js 掛在 #daOwn 的鎖頭會被自己拔掉、又觸發一次（迴圈，同 peerval.js）。
   ============================================================================ */
(function () {
  'use strict';
  let D = null, loading = null, open = false;
  const EMPTY = { stocks: {}, groups: {}, cols: [] };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const can = (id) => { const P = window.TwPerm; try { return !P || P.can(id); } catch (e) { return true; } };
  /* 帶正負號、兩位小數；0 不帶號。-0.004 這種四捨五入後是 0 的也寫 0.00% */
  const pct = (v) => { const x = Math.round(v * 100) / 100; return (x > 0 ? '+' : '') + (x === 0 ? '0.00' : x.toFixed(2)) + '%'; };

  function load() {
    if (D) return Promise.resolve(D);
    if (!loading) {
      const waitApp = new Promise((res) => { let n = 0; const t = () => (window.App && window.App.load) || ++n > 20 ? res(window.App) : setTimeout(t, 300); t(); });
      loading = waitApp.then((A) => (A && A.load ? A.load('day_attr', { fallback: null, low: true })
        : fetch('data/day_attr.json').then((r) => (r.ok ? r.json() : null))))
        .then((d) => { D = d && d.stocks ? d : EMPTY; return D; }, () => { D = EMPTY; return D; });
    }
    return loading;
  }
  function rowOf(code) {
    const a = D && D.stocks && D.stocks[code]; if (!a) return null;
    const o = {}; (D.cols || []).forEach((c, i) => { o[c] = a[i]; });
    return o;
  }

  const HOW = () => (window.App && App.howHTML ? App.howHTML('這檔今天的漲跌，有多少是跟著大盤、族群，有多少是它自己。', [
    esc((D && D.method) || '依今日價量，把漲跌幅拆成大盤、族群、自己三段，三段加起來等於今日漲跌幅'),
    '橫棒以 0 為軸：往右是正、往左是負；每段長度＝那一段的大小',
    '只是依今日價量算出的分配，不是原因解釋，也不是買賣建議',
  ]) : '');

  /* 一條三色堆疊橫棒：正的從 0 往右疊、負的從 0 往左疊；整條寬度＝(正的總和＋負的總和)，所以三段的寬度比＝三個數字的絕對值比 */
  function barHTML(p) {
    const segs = [['mk', p.mk, '大盤'], ['gp', p.gp, '族群'], ['own', p.own, '自己']];
    const pos = segs.reduce((s, x) => s + (x[1] > 0 ? x[1] : 0), 0), neg = segs.reduce((s, x) => s + (x[1] < 0 ? -x[1] : 0), 0);
    const tot = pos + neg;
    if (!(tot > 0)) return '<div class="da-track da-flat" aria-hidden="true"><i class="da-axis" style="left:50%"></i></div>';
    const zero = neg / tot * 100;
    let l = zero, r = zero;                               // 左右兩端的游標（%）
    const cells = segs.map(([k, v, nm]) => {
      if (!v) return '';
      const w = Math.abs(v) / tot * 100;
      let left;
      if (v > 0) { left = r; r += w; } else { l -= w; left = l; }
      return `<i class="da-seg ${k}" data-k="${k}" data-v="${v}" style="left:${left.toFixed(3)}%;width:${w.toFixed(3)}%" title="${nm} ${pct(v)}"></i>`;
    }).join('');
    return `<div class="da-track" aria-hidden="true">${cells}<i class="da-axis" style="left:${zero.toFixed(3)}%"></i></div>`;
  }

  function html(code, p, ownOk) {
    const g = D.groups && D.groups[p.gid];
    const gname = g ? g.name : '族群';
    const flag = p.flag || '';
    const how = `<button class="howbtn pop" data-how="da" data-ttl="今日漲跌拆解" type="button" aria-label="今日漲跌拆解怎麼看">?</button>`;
    const fine = ['依今日價量計算，不是原因解釋'];
    if (flag === 'beta1') fine.push('上市未滿 120 日，大盤段以 beta＝1 估算');
    if (flag === 'halt') fine.push('前一交易日停牌、今日復牌：大盤與族群段含停牌期間累積');
    if (flag === 'thin') fine.push('族群成分不足 3 檔，族群段不計');
    const gpTxt = flag === 'thin' && !p.gp ? `族群（${esc(gname)}）不計` : `族群（${esc(gname)}）帶 <b class="da-n" data-k="gp">${pct(p.gp)}</b>`;
    return `<div class="da-line">`
      + `<span class="da-t">今日 <b class="da-n" data-k="r">${pct(p.r)}</b></span>`
      + `<span class="da-parts"><span class="da-p" data-k="mk">大盤帶 <b class="da-n" data-k="mk">${pct(p.mk)}</b></span><i class="da-sep" aria-hidden="true">｜</i>`
      + `<span class="da-p" data-k="gp">${gpTxt}</span><i class="da-sep" aria-hidden="true">｜</i>`
      + `<span class="da-p" id="daOwn" data-k="own">自己 <b class="da-n" data-k="own">${ownOk ? pct(p.own) : '—'}</b></span></span>`
      + `<button type="button" class="da-tog" aria-expanded="${open}" aria-controls="daBar">拆解 <b aria-hidden="true">▾</b></button>${how}</div>`
      + barHTML(p)
      + `<p class="da-fine">${fine.map(esc).join('・')}</p>`
      + `<div class="howtxt" id="how-da" hidden>${HOW()}</div>`;
  }

  function paint() {
    const m = /^#stock\/([^/?]+)/.exec(location.hash || '');
    const old = document.getElementById('daBar');
    if (!m || !D || !can('stock.dayattr')) { if (old) old.remove(); return; }
    const code = decodeURIComponent(m[1]).toUpperCase();
    const card = document.getElementById('skChartCard');
    if (!card) return;
    /* 換股時舊的 K 線卡還在畫面上：卡上的報價格（data-lc）還是上一檔就先不畫（MutationObserver 會再叫）*/
    const own = card.querySelector('[data-lc]');
    if (own && String(own.dataset.lc).toUpperCase() !== code) { if (old) old.remove(); return; }
    const p = rowOf(code);
    if (!p) { if (old) old.remove(); return; }
    const ownOk = can('stock.dayattr.own');
    const key = `${code}|${D.asof}|${ownOk ? 1 : 0}`;
    /* 要在哪裡：風險警示條之後 → 名稱區之後 → （名稱區被手機藏起來）K 線卡最上面 */
    const risk = document.getElementById('riskBar');
    const head = document.getElementById('skHead');
    let anchor = null;
    if (risk && card.contains(risk)) anchor = risk;
    else if (head && card.contains(head) && head.getClientRects().length) anchor = head;
    const placed = old && old.isConnected && card.contains(old) && (anchor ? old.previousElementSibling === anchor : card.firstElementChild === old);
    if (old && old.dataset.key === key && placed) return;
    const bar = old && card.contains(old) ? old : document.createElement('div');
    bar.id = 'daBar'; bar.className = 'dabar'; bar.dataset.key = key; bar.dataset.code = code; bar.setAttribute('role', 'note');
    if (bar.dataset.flag !== (p.flag || '')) bar.dataset.flag = p.flag || '';
    bar.classList.toggle('open', open);
    bar.dataset.own = ownOk ? '1' : '0';       // 自己段被鎖時橫棒上那一段也模糊（CSS），不讓寬度洩漏數字
    if (!old || old.dataset.key !== key) {
      bar.querySelectorAll(':scope > :not(.qcov)').forEach((n) => n.remove());
      bar.insertAdjacentHTML('afterbegin', html(code, p, ownOk));
      const tog = bar.querySelector('.da-tog');
      if (tog) tog.onclick = () => { open = !open; bar.classList.toggle('open', open); tog.setAttribute('aria-expanded', String(open)); };
    }
    if (!placed) { if (anchor) anchor.after(bar); else card.prepend(bar); }
  }

  let qd = 0, err = '';
  /* setTimeout 不用 rAF：背景分頁／主執行緒忙時 rAF 會被延後好幾秒（riskflag.js 11-09 驗收抓過）*/
  function queue() { if (qd) return; qd = setTimeout(() => { qd = 0; try { paint(); } catch (e) { err = String(e && e.stack || e).slice(0, 300); } }, 50); }
  const RELEVANT = /^#stock\//;
  function boot() {
    window.addEventListener('hashchange', queue);
    window.addEventListener('tw:perm', queue);
    new MutationObserver(() => { if (RELEVANT.test(location.hash || '')) { if (D) queue(); else load().then(queue); } })
      .observe(document.body, { childList: true, subtree: true });
    if (RELEVANT.test(location.hash || '')) load().then(queue);
  }
  window.TwDayAttr = { load, paint: queue, _d: () => D, _err: () => err, _reset: () => { D = null; loading = null; } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
