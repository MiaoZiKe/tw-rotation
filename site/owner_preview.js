/* ============================================================================
   站主身分預覽＋次數模擬（site/owner_preview.js，2026-12-02）
   ----------------------------------------------------------------------------
   Andy 12-02：「以一般人視角 我是可以切換 plus pro 並且為貼近USER 上方的使用次數我可以更改，讓我測試到了上線是否會卡住」。

   做什麼：站主（/v1/me 的 owner 或 admin）可以把**自己這個瀏覽器**切成「訪客／註冊會員／Plus／Pro」其中一種身分來看網站：
     · 開關與每日次數＝該方案的範本（優先用線上範本 /v1/plans/public，讀不到才用 site/plan_presets.js 建議方案），
       走的是跟真會員同一條路（perm.js set() → 鎖頭、qcard.js 冷啟動卡／需註冊卡、quota.js 額度卡反灰），所以畫面與真的該身分一致。
     · 頁首一條預覽列：切身分、改「今日已用次數」（選功能 → 填已用幾次，或一鍵「剩 1 次」「用完」）、「重設」、「離開預覽」。

   怎麼做到（盡量不動別人的檔）：
     · 包住 TwAccount.user()：預覽訪客＝回 null（未登入）；預覽會員＝回一個假的會員（owner／admin 都是 false）。
       所以所有讀「是不是登入、是不是站主」的模組（perm.js owner()、qcard、coldstart、site_mode）自然照該身分畫。
     · perm.js refresh() 一個掛點：預覽中改用 permData()（該方案範本），不打 /v1/perm/me。
     · quota.js 掛點：預覽中每日次數另存 localStorage「tw.opv.quota」、累計次數用「opv:<身分>」那一格，且不送伺服器。
     · site_mode.js 掛點：預覽中不當站主（isAdmin＝false），頁首黃條上多一顆「切換身分預覽」。

   ★ 不寫入真實資料、不影響計數統計：預覽中 TwAccount.call() 只放行讀取類 API（白名單），
     其餘（扣次 /v1/quota/hit、/v1/total/use、體驗 /v1/grants/hit、文章觀看 /v1/articles/view、統計 /v1/track…、任何 put／付款）一律不送、回假的成功。
     預覽狀態只存在這台瀏覽器（localStorage tw.opv），離開預覽就清掉，包含模擬的已用次數。
   ⚠ 誠實的限制：頁首右上的帳號鈕仍是站主本人（account.js 內部畫的）；盤中即時列（livegate.js 開頁前就讀登入快取）仍照站主顯示。
   ============================================================================ */
(function () {
  'use strict';
  var A = window.TwAccount;
  if (!A || !A.user || A.__opv) return;
  var K = 'tw.opv', QK = 'tw.opv.quota', TOT_K = 'tw.total';
  var TIERS = [['guest', '訪客'], ['free', '註冊會員'], ['plus', 'Plus'], ['pro', 'Pro']];
  var NAME = {}; TIERS.forEach(function (t) { NAME[t[0]] = t[1]; });

  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* 私密視窗：略 */ } }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) { /* 略 */ } }

  var realUser = A.user.bind(A), realCall = A.call ? A.call.bind(A) : null, realTrack = A.track ? A.track.bind(A) : null;
  var priv = function (u) { return !!(u && (u.owner || u.admin)); };
  function rawTier() { var t = lsGet(K) || ''; return NAME[t] ? t : ''; }
  /* 現在預覽的身分：只有真的站主／管理員才算數（別人的瀏覽器就算被塞了 tw.opv 也沒作用） */
  function tier() { var t = rawTier(); return t && priv(realUser()) ? t : ''; }

  var fakes = {};
  A.user = function () {
    var u = realUser(), t = u && priv(u) ? rawTier() : '';
    if (!t) return u;
    if (t === 'guest') return null;
    return fakes[t] || (fakes[t] = { email: 'opv-' + t + '@preview.local', name: '預覽：' + NAME[t], owner: false, admin: false, opv: t });
  };
  /* 預覽中只放行「讀」的 API；寫入、扣次、統計一律不送 */
  var READ = /^\/v1\/(me|plans\/public|perm\/me|articles\/(get|file|tabs|hidden|stats(\/[a-z]+)?)|grants\/(public|me)|notices(\/mine)?|nav\/(order|hidden)|lists\/get|mdash\/get|data\/.*|billing\/me|invite\/me|wish\/mine|pay\/my|session)$/;
  var ME = /^\/v1\/me$/;
  if (realCall) A.call = function (path, body, hd) {
    if (tier() && !READ.test(String(path || ''))) return Promise.resolve({ _s: 200, ok: true, opv: 1 });
    /* 12-03 Andy「OK」：預覽中呼叫 Worker 不帶站主權杖，伺服器把你當一般人（看不到隱藏分類、隱藏文章）；
       只有確認站主身分的 /v1/me 照帶（不然預覽本身會失效）。離開預覽會重新整理，之後照常帶權杖。 */
    /* 身分還沒確認（開站第一個 /v1/me 回來前）但這台瀏覽器在預覽中 → 也先不帶；確認不是站主就清掉預覽旗標 */
    var u0 = realUser(), pend = rawTier() && (!u0 || priv(u0));
    if (ME.test(String(path || ''))) return realCall(path, body, hd).then(function (j) { if (j && j.user && !priv(j.user)) lsDel(K); return j; });
    if (tier() || pend) return realCall(path, body, hd, { anon: 1 });
    return realCall(path, body, hd);
  };
  if (realTrack) A.track = function () { if (tier()) return; return realTrack.apply(null, arguments); };
  A.__opv = true;

  /* ---------------- 方案範本 → perm.js 吃的形狀 ---------------- */
  function pickPlan(plans, t) {
    if (!Array.isArray(plans)) return null;
    var by = function (f) { for (var i = 0; i < plans.length; i++) if (plans[i] && f(plans[i])) return plans[i]; return null; };
    if (t === 'guest' || t === 'free') return by(function (p) { return p.id === t; });
    var re = t === 'plus' ? /plus/i : /pro/i;
    return by(function (p) { return p.id === t; }) || by(function (p) { return p.id !== 'guest' && p.id !== 'free' && re.test(String(p.name || '')) && !(t === 'pro' && /plus/i.test(String(p.name || ''))); });
  }
  function preset(t) {
    var P = window.TW_PLAN_PRESETS, ts = (P && P.tiers) || [];
    for (var i = 0; i < ts.length; i++) if (ts[i].key === t) return ts[i];
    return null;
  }
  var SRC = { src: '', t: '' };
  function permData() {
    var t = tier();
    var done = function (plans) {
      var p = pickPlan(plans, t), src = '線上範本';
      var TP = window.TwPricing, st = TP && TP.state ? TP.state() : null;
      if (!p || (st && st.src !== 'server')) { p = preset(t); src = '建議方案（線上範本讀不到）'; }
      p = p || {};
      SRC.src = src; SRC.t = t;
      var pid = t === 'guest' ? '' : (t === 'free' ? 'free' : (p.id || p.key || t));
      setTimeout(paint, 0);
      return { who: t === 'guest' ? 'guest' : 'member', plan: pid, planName: t === 'guest' ? '' : (p.name || NAME[t]),
        feats: Object.assign({}, p.feats || {}), lims: Object.assign({}, p.lims || {}), dq: Number.isInteger(p.dq) ? p.dq : null };
    };
    var TP = window.TwPricing;
    if (TP && TP.ensure) return Promise.race([TP.ensure(), new Promise(function (r) { setTimeout(function () { r(null); }, 6000); })]).then(done, function () { return done(null); });
    return Promise.resolve(done(null));
  }

  /* ---------------- 模擬「今日已用次數」 ---------------- */
  var tpeDay = function () { return new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10); };
  function qLoad() { var d = null; try { d = JSON.parse(lsGet(QK) || 'null'); } catch (e) { d = null; } if (!d || d.day !== tpeDay() || typeof d.k !== 'object') d = { day: tpeDay(), k: {} }; return d; }
  var TOTALS = ['events.total', 'art.read.n'];
  var fakeKeys = function (n) { var a = []; for (var i = 1; i <= n; i++) a.push('opv' + i); return a; };
  function usedOf(id) {
    if (TOTALS.indexOf(id) >= 0) { var Q = window.TwQuota; return Q && Q.total ? Q.total.used(id).length : 0; }
    return (qLoad().k[id] || []).length;
  }
  function setUsed(id, n) {
    n = Math.max(0, Math.min(999, n | 0));
    if (TOTALS.indexOf(id) >= 0) {
      var all = {}; try { all = JSON.parse(lsGet(TOT_K) || '{}') || {}; } catch (e) { all = {}; }
      var w = 'opv:' + tier(); all[w] = Object.assign({}, all[w]); all[w][id] = fakeKeys(n);
      lsSet(TOT_K, JSON.stringify(all));
      try { window.dispatchEvent(new CustomEvent('tw:total', { detail: { id: id } })); } catch (e) { /* 舊瀏覽器 */ }
    } else {
      var d = qLoad(); d.k[id] = fakeKeys(n); lsSet(QK, JSON.stringify(d));
    }
    kick();
  }
  function clearUsed() {
    lsDel(QK);
    var all = {}; try { all = JSON.parse(lsGet(TOT_K) || '{}') || {}; } catch (e) { all = {}; }
    var ch = false; Object.keys(all).forEach(function (k) { if (/^opv:/.test(k)) { delete all[k]; ch = true; } });
    if (ch) lsSet(TOT_K, JSON.stringify(all));
  }
  /* 改完次數：額度卡、鎖頭、文章篇數立刻重算（不用重新整理） */
  function kick() {
    try { if (window.TwQuota && window.TwQuota.evaluate) window.TwQuota.evaluate(); } catch (e) { /* 略 */ }
    try { if (window.TwPerm && window.TwPerm.apply) window.TwPerm.apply(); } catch (e) { /* 略 */ }
    try { window.dispatchEvent(new CustomEvent('tw:perm', { detail: window.TwPerm ? window.TwPerm.state() : {} })); } catch (e) { /* 略 */ }
    paint();
  }
  /* 這個身分有上限的功能：每日次數（lims N≥1、全站每日 dq）＋累計（今日事件、文章篇數） */
  function limitedList() {
    var P = window.TwPerm, F = window.TwFeatures, Q = window.TwQuota; if (!P || !F) return [];
    var st = P.state(), out = [], h = location.hash || '';
    Object.keys(st.lims || {}).forEach(function (id) {
      var n = st.lims[id], f = F.byId(id);
      if (!f || !Number.isInteger(n) || n < 1 || (st.feats && st.feats[id] === false)) return;
      out.push({ id: id, name: f.name || id, lim: n, here: !!(f.route && f.route.test && f.route.test(h)) });
    });
    if (Number.isInteger(st.dq)) out.push({ id: 'quota.all', name: '全站每日研究額度', lim: st.dq, here: false });
    if (Q && Q.total) TOTALS.forEach(function (id) { var n = Q.total.limit(id), f = F.byId(id); if (n !== Infinity && n > 0) out.push({ id: id, name: (f && f.name) || id, lim: n, here: false, tot: true }); });
    var onPage = currentIds();
    out.forEach(function (x) { if (onPage[x.id]) x.here = true; });
    out.sort(function (a, b) { return (b.here - a.here) || a.name.localeCompare(b.name, 'zh-Hant'); });
    return out;
  }
  /* 目前畫面上有的功能（看 features.js 的 veil 選擇器在不在畫面上） */
  function currentIds() {
    var F = window.TwFeatures, o = {}; if (!F || !Array.isArray(F.list)) return o;
    try {
      F.list.forEach(function (f) {
        if (f.route && f.route.test && !f.route.test(location.hash || '')) return;
        (f.veil || []).some(function (v) { var s = Array.isArray(v) ? v[0] : v, w = Array.isArray(v) ? v[1] : null; if (w && !document.querySelector(w)) return false; var e = s && document.querySelector(s); if (e && e.getClientRects().length) { o[f.id] = 1; return true; } return false; });
      });
    } catch (e) { /* 略 */ }
    return o;
  }

  /* ---------------- 預覽列 ---------------- */
  function css() {
    if (document.getElementById('opvCss')) return;
    var s = document.createElement('style'); s.id = 'opvCss';
    s.textContent =
      '#opvBar{display:flex;align-items:center;gap:8px 12px;flex-wrap:wrap;margin:0;padding:6px 16px;font-size:12.5px;line-height:1.5;background:color-mix(in srgb,var(--cyan,#22d3ee) 16%,var(--panel,#111));color:var(--ink,#eee);border-bottom:1px solid color-mix(in srgb,var(--cyan,#22d3ee) 45%,transparent)}' +
      '#opvBar b{font-weight:700}#opvBar .opvg{display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap}' +
      '#opvBar button,#opvBar select,#opvBar input{font:inherit;font-size:12px;min-height:28px;padding:2px 10px;border-radius:999px;border:1px solid color-mix(in srgb,currentColor 55%,transparent);background:transparent;color:inherit;cursor:pointer}' +
      '#opvBar select{max-width:240px;border-radius:8px;background:var(--panel,#111)}#opvBar input{width:56px;border-radius:8px;cursor:text;text-align:right}' +
      '#opvBar button:hover{background:color-mix(in srgb,currentColor 14%,transparent)}' +
      '#opvBar button[aria-pressed="true"]{background:#1d4ed8;border-color:#1d4ed8;color:#fff}' +
      '#opvBar .opvsrc,#opvBar .opvlim{opacity:.75}#opvBar .opvx{margin-left:auto}' +
      '#opvFab{position:fixed;left:12px;bottom:12px;z-index:1200;font:inherit;font-size:12px;min-height:32px;padding:4px 12px;border-radius:999px;border:1px solid color-mix(in srgb,var(--cyan,#22d3ee) 60%,transparent);background:var(--panel,#111);color:var(--ink,#eee);cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.3)}' +
      '#siteModeBar #opvOpen{border-style:dashed}';
    document.head.appendChild(s);
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var sel = '', manual = false;   // manual＝站主自己挑過功能；換頁就回到「目前畫面上的功能優先」
  function bar() {
    var t = tier(), b = document.getElementById('opvBar');
    if (!t) { if (b) b.remove(); return; }
    if (!b) {
      b = document.createElement('div'); b.id = 'opvBar'; b.setAttribute('role', 'region'); b.setAttribute('aria-label', '身分預覽');
      document.body.insertBefore(b, document.body.firstChild);
      b.addEventListener('click', onClick); b.addEventListener('change', onChange);
    }
    var list = limitedList();
    if (!manual || !list.some(function (x) { return x.id === sel; })) sel = list.length ? list[0].id : '';
    var cur = list.filter(function (x) { return x.id === sel; })[0];
    var used = cur ? usedOf(cur.id) : 0;
    var h = '<b>👁 身分預覽中</b><span class="opvg" role="group" aria-label="切換身分">' +
      TIERS.map(function (x) { return '<button type="button" data-opv-t="' + x[0] + '" aria-pressed="' + (x[0] === t ? 'true' : 'false') + '">' + x[1] + '</button>'; }).join('') + '</span>' +
      '<span class="opvsrc">' + esc(SRC.t === t && SRC.src ? SRC.src : '讀取範本中…') + '</span>' +
      '<span class="opvg"><label for="opvFeat">今日已用次數</label>' +
      (list.length ? '<select id="opvFeat">' + list.map(function (x) { return '<option value="' + esc(x.id) + '"' + (x.id === sel ? ' selected' : '') + '>' + (x.here ? '● ' : '') + esc(x.name) + '（' + (x.tot ? '累計 ' : '每日 ') + x.lim + '）</option>'; }).join('') + '</select>' +
        '<input id="opvUsed" type="number" min="0" max="999" inputmode="numeric" value="' + used + '" aria-label="已用次數">' +
        '<span class="opvlim">／' + (cur ? cur.lim : '-') + '</span>' +
        '<button type="button" data-opv-a="set">套用</button><button type="button" data-opv-a="left1">剩 1 次</button><button type="button" data-opv-a="out">用完</button>'
        : '<span class="opvlim">這個身分沒有設次數上限的功能（不限）</span>') + '</span>' +
      '<button type="button" data-opv-a="reset" title="清掉模擬的已用次數（只有這個預覽）">重設</button>' +
      '<button type="button" class="opvx" data-opv-a="exit" id="opvExit">離開預覽</button>';
    if (b.dataset.h !== h) { b.innerHTML = h; b.dataset.h = h; }
  }
  function fab() {
    var u = realUser(), f = document.getElementById('opvFab');
    var show = priv(u) && !tier() && !document.getElementById('siteModeBar');
    if (!show) { if (f) f.remove(); return; }
    if (!f) { f = document.createElement('button'); f.type = 'button'; f.id = 'opvFab'; f.textContent = '👁 身分預覽'; f.title = '用訪客／註冊會員／Plus／Pro 的身分看網站（只在這台瀏覽器）'; f.addEventListener('click', function () { start('guest'); }); document.body.appendChild(f); }
  }
  /* site_mode.js 頁首黃條畫完會叫這個：多一顆入口 */
  function slot(host) {
    if (!host || tier() || !priv(realUser())) return;
    var b = document.createElement('button'); b.type = 'button'; b.id = 'opvOpen'; b.textContent = '切換身分預覽（訪客／會員／Plus／Pro）';
    b.addEventListener('click', function (ev) { ev.stopPropagation(); start('guest'); });
    var pv = host.querySelector('#siteModePv');
    if (pv && pv.nextSibling) host.insertBefore(b, pv.nextSibling); else host.appendChild(b);
  }
  function paint() { if (!document.body) return; css(); bar(); fab(); }

  function start(t) {
    if (!priv(realUser()) || !NAME[t]) return;
    if (rawTier() !== t) clearUsed();   // 換身分＝重新開始一份模擬次數
    lsSet(K, t);
    location.reload();
  }
  function exit() { clearUsed(); lsDel(K); location.reload(); }
  function onClick(ev) {
    var x = ev.target.closest && ev.target.closest('button'); if (!x) return;
    var t = x.getAttribute('data-opv-t'); if (t) { if (t !== tier()) start(t); return; }
    var a = x.getAttribute('data-opv-a'), cur = limitedList().filter(function (y) { return y.id === sel; })[0];
    if (a === 'exit') return exit();
    if (a === 'reset') { clearUsed(); kick(); return; }
    if (!cur) return;
    var inp = document.getElementById('opvUsed');
    if (a === 'set') setUsed(cur.id, parseInt(inp && inp.value, 10) || 0);
    else if (a === 'left1') setUsed(cur.id, Math.max(0, cur.lim - 1));
    else if (a === 'out') setUsed(cur.id, cur.lim);
  }
  function onChange(ev) { if (ev.target && ev.target.id === 'opvFeat') { sel = ev.target.value; manual = true; paint(); } }

  window.TwOwnerPv = { tier: tier, on: function () { return !!tier(); }, permData: permData, slot: slot, start: start, exit: exit, setUsed: setUsed, usedOf: usedOf, list: limitedList, qkey: QK, paint: paint };

  var raf = 0; function later() { if (!raf) raf = setTimeout(function () { raf = 0; paint(); }, 300); }
  ['tw:perm', 'tw:account', 'tw:plans', 'tw:total'].forEach(function (e) { window.addEventListener(e, later); });
  window.addEventListener('hashchange', function () { manual = false; later(); });
  /* 頁內切分頁（個股「法人」「資券」…）不換網址：點完重看一次目前畫面上的功能 */
  document.addEventListener('click', function (ev) { if (tier() && !(ev.target.closest && ev.target.closest('#opvBar'))) { manual = false; later(); } }, true);
  /* 真身分確認不是站主（例如權杖過期）而 tw.opv 還在 → 清掉，免得下一個登入的人被預覽 */
  window.addEventListener('tw:account', function () { var u = realUser(); if (rawTier() && u && !priv(u)) { lsDel(K); clearUsed(); } });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', paint); else paint();
})();
