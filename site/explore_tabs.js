/* ============================================================================
   策略選股 v2「我的策略」頁籤資料層 —— site/explore_tabs.js（Andy 2026-12-05 第 A 批）
   ----------------------------------------------------------------------------
   Andy 原話：「上面分頁改成像自選頁（自選1｜自選2 ⋯ 重新命名／刪除這一頁｜＋）那樣，打開後即可自訂策略」。
   這支只管「有幾個頁籤、叫什麼、每個頁籤裡有哪些條件、能不能再新增」；畫面在 explore.js。
   · 儲存：localStorage tw.explore.tabs.v1（目前沒有通用的使用者偏好 API，登入後同步先不做，見 HANDOFF）。
   · 順序：就是陣列順序，新增一律接在最後，沒有任何「版本變了就重置」（12-02 站主排好的分頁順序固定規則）。
   · 上限：功能鍵 explore.my.n（訪客 0／註冊 2／Plus 5／Pro 10）。用 total.limit（沒資料照訪客算），
     不用 TwQuota.pick —— pick 在連不到會員伺服器時回「不限」，訪客就能新增。
   · 名稱最多 12 字（同自選頁）。條件的格式與驗證沿用 TwStrat（strategy_params.js），這裡不重寫。
   · 刪除可復原：remove() 回傳被刪的頁籤與位置，restore() 放回原位。
   ============================================================================ */
(function () {
  'use strict';
  const KEY = 'tw.explore.tabs.v1';
  const MAX_NAME = 12;
  const TS = () => window.TwStrat;
  let S = null;

  const qlim = (id) => { const Q = window.TwQuota; return !Q ? Infinity : Q.total && Q.total.limit ? Q.total.limit(id) : Q.pick(id); };
  const cap = () => qlim('explore.my.n');

  function load() {
    if (S) return S;
    S = { tabs: [] };
    let o = null; try { o = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { o = null; }
    if (o && o.v === 1 && Array.isArray(o.tabs)) {
      const seen = new Set();
      o.tabs.forEach((t) => {
        if (!t || typeof t.id !== 'string' || seen.has(t.id)) return;
        seen.add(t.id);
        const conds = TS() && TS().goodList ? TS().goodList(t.conds) : (Array.isArray(t.conds) ? t.conds : []);
        S.tabs.push({ id: t.id, name: clean(t.name) || '我的策略', conds });
      });
    }
    return S;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify({ v: 1, tabs: S.tabs })); } catch (e) { /* 無痕等 */ } }
  const clean = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, MAX_NAME);
  const newId = () => 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  const list = () => load().tabs;
  const get = (id) => load().tabs.find((t) => t.id === id) || null;
  /* 預設名稱：我的策略1、2…取沒被用掉的最小號碼 */
  function nextName(base) {
    const have = new Set(list().map((t) => t.name));
    const b = clean(base) || '我的策略';
    if (!base) { for (let i = 1; i < 99; i++) if (!have.has(b + i)) return b + i; }
    if (!have.has(b)) return b;
    for (let i = 2; i < 99; i++) { const n = b.slice(0, MAX_NAME - String(i).length) + i; if (!have.has(n)) return n; }
    return b;
  }
  /* 能不能再新增：回傳 '' 可以，否則寫原因（畫面在「＋」旁邊顯示一行小字，不跳卡） */
  function why() {
    const c = cap(), n = list().length;
    if (c === 0) return '註冊後可建立 2 個「我的策略」頁籤';
    if (c !== Infinity && n >= c) return `已建立 ${n}／${c} 個我的策略頁籤，達目前方案上限`;
    return '';
  }
  function add(name, conds) {
    if (why()) return null;
    const t = { id: newId(), name: nextName(name), conds: Array.isArray(conds) ? JSON.parse(JSON.stringify(conds)) : [] };
    load().tabs.push(t); save(); return t;
  }
  function rename(id, name) {
    const t = get(id), n = clean(name); if (!t || !n) return false;
    t.name = n; save(); return true;
  }
  function remove(id) {
    const a = load().tabs, i = a.findIndex((t) => t.id === id); if (i < 0) return null;
    const t = a.splice(i, 1)[0]; save(); return { tab: t, idx: i };
  }
  function restore(r) {
    if (!r || !r.tab || get(r.tab.id)) return false;
    const a = load().tabs; a.splice(Math.min(r.idx, a.length), 0, r.tab); save(); return true;
  }
  function setConds(id, conds) { const t = get(id); if (!t) return; t.conds = conds; save(); }
  window.TwXTabs = { list, get, add, rename, remove, restore, setConds, why, cap, nextName, MAX_NAME, KEY };
})();
