/* ============================================================================
   新單通知（2026-12-01，站主專用）—— 開站跳「有 N 筆新單未讀」＋付款與訂單／訂閱申請的未讀標記
   ----------------------------------------------------------------------------
   Andy：「有訪客點擊後有處裡除了需要 mail 通知我 這邊也要顯示，並且 我開啟網頁會跳訊息給我通知」
     · 寄信＋鈴鐺：後端 workers/account-api/neworders.js 在訂閱申請／預約／綠界建單當下呼叫 payNotifyOwner（這支不管）。
     · 這支：管理者登入開站 → /v1/admin/neworders/unread → 有新單就在右上彈一張卡「有 N 筆新單未讀」，
       每一類一列，點了跳到對應分頁（訂閱申請／預約 → #admin/feedback；綠界 → #admin/pay/orders；銀行轉帳 → #admin/pay/bankord）。
     · 付款與訂單分頁標「新 N」、列上標「新」；側欄「付款與訂單」「意見反饋」掛紅點。
     · 看過＝打開那個分頁：送 /v1/admin/neworders/seen，未讀數歸零；這次瀏覽「新」標記照舊留著（用打開前的水位畫）。
   功能鍵 adm.neworders（features.js，adminOnly，比照 chan.page）。管理者功能不發 features.json 公告。
   ============================================================================ */
(function () {
  'use strict';
  const T = () => window.TwSub;
  if (!T()) return;
  const { esc, css, call } = T();
  const A = () => window.TwAccount;
  const isAdmin = () => { const a = A(); const u = a && a.on() ? a.user() : null; return !!(u && u.admin); };
  const CATS = {
    subreq: { name: '訂閱申請／預約', go: '#admin/feedback' },
    ecpay: { name: '綠界訂單', go: '#admin/pay/orders' },
    bank: { name: '銀行轉帳訂單', go: '#admin/pay/bankord' },
    /* 12-02 付費統整 P0⑤：取消／退款申請另算未讀；轉帳待核款是待辦數（處理掉才歸零，打開分頁不會清） */
    creq: { name: '取消／退款申請', go: '#admin/pay/reqs' },
    review: { name: '轉帳待核款', go: '#admin/pay/bankord', todo: true },
  };
  const TAB_CAT = { orders: 'ecpay', bankord: 'bank', reqs: 'creq' };
  const sub = (k, u) => (k === 'subreq' && u.reserve ? `其中預約 ${u.reserve} 筆（不扣款）` : k === 'creq' && (u.cancel || u.refund) ? `取消 ${u.cancel || 0}／退款 ${u.refund || 0}` : k === 'review' ? '待你核對入帳' : '');
  const S = { u: null, view: {}, viewKeys: {}, popped: false, busy: false };
  css('nwCss', `
.nwpop{position:fixed;z-index:1400;top:64px;right:16px;width:min(340px,calc(100vw - 32px));background:var(--panel-2);color:var(--ink);border:1px solid var(--line);border-left:4px solid #e5484d;border-radius:10px;box-shadow:0 12px 32px rgba(0,0,0,.35);padding:12px 14px}
.nwpop .h{display:flex;align-items:center;gap:8px;margin:0 0 8px}
.nwpop .h b{font-size:15px}
.nwpop .h .x{margin-left:auto;background:none;border:0;color:var(--ink);font-size:18px;cursor:pointer;line-height:1;padding:4px}
.nwpop .r{display:flex;align-items:center;gap:8px;width:100%;padding:8px 10px;margin:4px 0;border:1px solid var(--line);border-radius:8px;background:transparent;color:var(--ink);cursor:pointer;font:inherit;text-align:left}
.nwpop .r:hover{background:color-mix(in srgb,#e5484d 10%,transparent)}
.nwpop .r em{font-style:normal;margin-left:auto;font-weight:700;color:#e5484d}
.nwpop .r small{opacity:.75}
.nwpop .ft{margin-top:6px;font-size:12px;opacity:.75}
.nwbadge{display:inline-block;margin-left:4px;padding:0 6px;border-radius:9px;background:#e5484d;color:#fff;font-size:11px;font-weight:700;line-height:17px;vertical-align:middle}
tr.nwrow td:first-child{box-shadow:inset 3px 0 0 #e5484d}
.nwnew{display:inline-block;margin-right:4px;padding:0 5px;border-radius:4px;background:#e5484d;color:#fff;font-size:11px;font-weight:700;line-height:16px}
.nwdot{display:inline-block;min-width:16px;height:16px;margin-left:6px;padding:0 4px;border-radius:8px;background:#e5484d;color:#fff;font-size:11px;font-weight:700;line-height:16px;text-align:center}
.nwpop.drop{border-left-width:1px;border-top:4px solid #e5484d}
.nwpop .r.z{opacity:.6}
.nwbtn .dot{background:#e5484d}
@media (max-width:640px){.nwpop{top:auto;bottom:84px;right:12px;width:calc(100vw - 24px)}}
`);
  function rows(u) {
    return Object.keys(CATS).filter((k) => u[k] > 0).map((k) => [k, u[k], sub(k, u)]);
  }
  /* manual＝點頂欄「新單」圖示打開的下拉：三列都列（0 筆也列），貼在圖示下方 */
  function popup(manual) {
    const u = S.u || (manual ? { total: 0 } : null); if (!u || (!manual && (!u.total || S.popped))) return;
    if (!manual) S.popped = true;
    let d = document.getElementById('nwPop'); if (d) d.remove();
    const rs = manual ? Object.keys(CATS).map((k) => [k, u[k] || 0, sub(k, u)]) : rows(u);
    d = document.createElement('div'); d.id = 'nwPop'; d.className = 'nwpop' + (manual ? ' drop' : ''); d.setAttribute('role', manual ? 'dialog' : 'alertdialog'); d.setAttribute('aria-label', '新單通知');
    d.innerHTML = `<div class="h"><b>${u.total ? `🛍️ 有 ${u.total} 筆新單未讀` : '🛍️ 目前沒有新單'}</b><button type="button" class="x" id="nwPopX" aria-label="${manual ? '關閉' : '稍後再看'}">×</button></div>
      ${rs.map(([k, n, sub]) => `<button type="button" class="r${n ? '' : ' z'}" data-nwgo="${k}"><span>${esc(CATS[k].name)}${sub ? `<br><small>${esc(sub)}</small>` : ''}</span><em>${n} 筆 →</em></button>`).join('')}
      <div class="ft">${manual ? '站主專用：只算訂單、訂閱與取消／退款申請，跟鈴鐺的一般公告分開。點一列跳到那個分頁。' : '點一列跳到那個分頁；看過就不再提醒。信件與鈴鐺也各有一則。'}</div>`;
    document.body.appendChild(d);
    const ib = document.getElementById('nwBtn');
    if (manual && ib && ib.getClientRects().length && innerWidth > 640) { const r = ib.getBoundingClientRect(); d.style.top = Math.round(r.bottom + 8) + 'px'; d.style.right = Math.max(8, Math.round(innerWidth - r.right)) + 'px'; }
    d.querySelector('#nwPopX').onclick = () => d.remove();
    d.querySelectorAll('[data-nwgo]').forEach((b) => { b.onclick = () => {
      d.remove();
      /* 新進的綠界／轉帳單多半還沒付款，付款與訂單預設把「未完成付款」收起來 → 從這裡進去一律打開，新單才看得到 */
      if (b.dataset.nwgo !== 'subreq') { try { const st = window.TwAdminPay && window.TwAdminPay.state(); if (st && st.f) st.f.all = true; } catch (e) { /* 略 */ } }
      location.hash = CATS[b.dataset.nwgo].go;
    }; });
  }
  function dot(id, n) {
    const t = document.getElementById(id); if (!t) return;
    let s = t.querySelector('.nwdot');
    if (!n) { if (s) s.remove(); return; }
    if (!s) { s = document.createElement('span'); s.className = 'nwdot'; t.appendChild(s); }
    s.textContent = n > 99 ? '99+' : String(n); s.title = n + ' 筆新單未讀';
  }
  /* 2026-12-02 Andy：「通知需要再給站主其他小圖示」—— 頂欄鈴鐺左邊另放一顆站主專用「新單」圖示（樣式沿用鈴鐺 .ntbell），
     紅點＝新單未讀總數，點開＝三列下拉；非管理者沒有這顆。手機頂欄位置在 mobile4.js TOOLS 清單（#nwBtn 在 #ntBell 前）。 */
  const BAG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>';
  function paintBtn() {
    let b = document.getElementById('nwBtn');
    if (!isAdmin()) { if (b) b.remove(); return; }
    const bell = document.getElementById('ntBell');
    if (!b) {
      b = document.createElement('button'); b.type = 'button'; b.id = 'nwBtn'; b.className = 'ntbell nwbtn'; b.setAttribute('aria-haspopup', 'dialog');
      b.innerHTML = BAG + '<span class="dot" id="nwBtnDot" hidden></span>';
      b.onclick = (e) => { e.stopPropagation(); const d = document.getElementById('nwPop'); if (d && d.classList.contains('drop')) { d.remove(); return; } popup(true); };
    }
    if (bell && bell.parentNode) {
      const p = bell.parentNode, inBar = p.classList && p.classList.contains('acctbar');
      if (inBar) { if (bell.nextSibling !== b) p.insertBefore(b, bell.nextSibling); }      // acctbar：鈴鐺要當第一個（notices.js place），放它右邊
      else if (bell.previousSibling !== b) p.insertBefore(b, bell);
    } else if (!b.isConnected) return;
    const n = (S.u && S.u.total) || 0, dt = b.querySelector('.dot');
    dt.hidden = !n; dt.textContent = n > 99 ? '99+' : String(n);
    b.setAttribute('aria-label', n ? `新單：${n} 筆未讀` : '新單（站主專用）'); b.title = b.getAttribute('aria-label');
  }
  document.addEventListener('click', (e) => { const d = document.getElementById('nwPop'); if (d && d.classList.contains('drop') && !e.target.closest('#nwPop') && !e.target.closest('#nwBtn')) d.remove(); });
  function paintSide() {
    paintBtn();
    const u = S.u || {};
    dot('admTabPay', u.pay != null ? u.pay : (u.ecpay || 0) + (u.bank || 0) + (u.creq || 0) + (u.review || 0));   // 12-02 去重：後端 pay 已把「新進＋待核款」同一張轉帳單算一次
    const t = document.getElementById('admTabFeedback');
    if (t) { let s = t.querySelector('.nwdot.sr'); if (!u.subreq) { if (s) s.remove(); } else { if (!s) { s = document.createElement('span'); s.className = 'nwdot sr'; t.appendChild(s); } s.textContent = '新單 ' + u.subreq; s.title = u.subreq + ' 筆新訂閱申請／預約未讀'; } }
  }
  async function refresh() {
    if (!isAdmin() || S.busy) return;
    S.busy = true;
    try {
      const j = await call('/v1/admin/neworders/unread', {});
      if (j && j._s === 200) { S.u = j; paintSide(); popup(); decoPay(); decoSub(); }
    } finally { S.busy = false; }
  }
  async function seen(cat) {
    if (!S.u || !(S.u[cat] > 0) || (CATS[cat] && CATS[cat].todo)) return;
    if (S.view[cat] == null) S.view[cat] = S.u.seen[cat];   // 這次瀏覽用打開前的水位畫「新」
    if (S.viewKeys[cat] == null && Array.isArray(S.u[cat + 'Keys'])) S.viewKeys[cat] = new Set(S.u[cat + 'Keys']);   // 同上，未讀組的鍵
    const j = await call('/v1/admin/neworders/seen', { cat });
    if (j && j._s === 200) { S.u = j; paintSide(); decoPay(); }
  }
  const wm = (cat) => (S.view[cat] != null ? S.view[cat] : S.u && S.u.seen ? S.u.seen[cat] : Infinity);
  /* 12-02 未讀去重：後端回未讀組的鍵（subreqKeys，同人同類型同方案週期＝一組），列上有 data-rqk 就照鍵標「新」，跟未讀數一致 */
  const keysOf = (cat) => (S.viewKeys[cat] != null ? S.viewKeys[cat] : S.u && Array.isArray(S.u[cat + 'Keys']) ? new Set(S.u[cat + 'Keys']) : null);
  function markRows(root, sel, cat) {
    const w = wm(cat), ks = keysOf(cat);
    root.querySelectorAll(sel).forEach((tr) => {
      const isNew = ks && tr.dataset.rqk != null ? ks.has(tr.dataset.rqk) : +tr.dataset.created > w;
      tr.classList.toggle('nwrow', isNew);
      const td = tr.querySelector('td'); if (!td) return;
      const m = td.querySelector('.nwnew');
      if (isNew && !m) td.insertAdjacentHTML('afterbegin', '<span class="nwnew" title="上次看過之後新進">新</span>');
      if (!isNew && m) m.remove();
    });
  }
  function decoPay() {
    const box = document.getElementById('payAdm'); if (!box || !S.u) return;
    for (const [tab, cat] of Object.entries(TAB_CAT)) {
      const b = box.querySelector(`[data-ptab="${tab}"]`); if (!b) continue;
      let s = b.querySelector('.nwbadge'); const n = S.u[cat] || 0;
      if (!n) { if (s) s.remove(); } else { if (!s) { s = document.createElement('span'); s.className = 'nwbadge'; b.appendChild(s); } s.textContent = '新 ' + n; }
    }
    const on = box.querySelector('[data-ptab].on'), cat = on && TAB_CAT[on.dataset.ptab];
    if (!cat) return;
    const pv = document.getElementById('payView');
    if (pv) {
      markRows(pv, 'tr.prow[data-oid][data-created]', cat);
      if (!pv._nwObs) { pv._nwObs = new MutationObserver(() => { const c = TAB_CAT[(box.querySelector('[data-ptab].on') || {}).dataset?.ptab]; if (c) { pv._nwObs.disconnect(); markRows(pv, 'tr.prow[data-oid][data-created]', c); pv._nwObs.observe(pv, { childList: true, subtree: true }); } }); pv._nwObs.observe(pv, { childList: true, subtree: true }); }
    }
    seen(cat);
  }
  function decoSub() {
    const tb = document.getElementById('rqTable'); if (!tb || !S.u) return;
    markRows(tb, 'tr[data-type="subscribe"][data-created]:not([data-test])', 'subreq');   // 12-02：測試申請不標「新」
    seen('subreq');
  }
  window.addEventListener('tw:adminpay-paint', decoPay);
  window.addEventListener('hashchange', () => setTimeout(paintSide, 80));
  let rzT = 0; window.addEventListener('resize', () => { clearTimeout(rzT); rzT = setTimeout(paintBtn, 300); });   // 側欄重畫後補回紅點
  window.addEventListener('tw:subadm-paint', () => setTimeout(decoSub, 0));
  window.addEventListener('tw:account', () => { if (isAdmin()) refresh(); else { S.u = null; const d = document.getElementById('nwPop'); if (d) d.remove(); } paintBtn(); });
  /* 開著頁面也會進新單：每 5 分鐘再查一次（新增了才再彈） */
  setInterval(() => { if (!isAdmin() || document.hidden) return; const before = S.u ? S.u.total : 0; refresh().then(() => { if (S.u && S.u.total > before) { S.popped = false; popup(); } }); }, 5 * 60 * 1000);
  const boot = () => { if (isAdmin()) { paintBtn(); refresh(); } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  window.TwNewOrders = { refresh, state: () => S };
})();
