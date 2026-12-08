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
  const faceOf = (c) => TS().faceOf(c);
  const SHORT = { tech: '技術', fund: '基本', chip: '籌碼', news: '消息' };
  /* 12-06 第三輪（Andy）：指標清單與條件清單只顯示「簡稱」，完整名放 title；同一指標（indKey 相同）不可重複加入 */
  const ABBR = { ma_pos: 'MA', ma_align: '均線排列', ma_cross: '均線交叉', k_level: 'K值', kd_cross: 'KD', rsi: 'RSI', rsi_cross: 'RSI交叉', macd: 'MACD', macd_cross: 'MACD交叉', boll: '布林', vol_ratio: '量比', ret_n: '漲跌幅', vola: '波動度', new_high: '新高', bias: '乖離',
    roey: 'ROE逐年', epsy: '年EPS', gmq: '毛利率逐季', epsq: '季EPS', ryy: '營收年增逐月', dyy: '殖利率逐年', dcy: '股利逐年', roe: 'ROE', gm: '毛利率', eps_pos: '獲利', pe: '本益比', pepct: 'PE位置', ry: '營收', rs: '營收連增', rec: '營收新高', dy: '殖利率', dv: '連配息', pb: '淨值比', debt: '負債比',
    fi: '外資', tr: '投信', tt: '法人', mb: '融資變化', sb: '融券變化', bg: '千張大戶變化', b4: '400張變化', bd: '法人連買', td: '投信連買', fd: '外資連買', ftd: '外投同買', big: '千張大戶', bw: '千張週變', bigw: '千張連增', b400: '400張大戶', b400w: '400張連增', mg5: '融資5日', ssr: '券資比', sbal: '融券餘額', r5: '5日漲跌',
    nw: '新聞', mp: '重訊', bbn: '庫藏股重訊', cff: '法說', exf: '除權息', n7: '7日新聞', nr: '新聞熱度', conf: '法說會', confd: '距法說', thh: '題材熱度', thu: '題材資金', exd: '距除權息', npun: '非處置', ntc: '注意股', bb: '庫藏股' };
  const abbrId = (id) => ABBR[id] || id;
  const idOf = (c) => (c.t === 'f' || c.t === 's' ? c.f : c.t);
  const abbrOf = (c) => abbrId(idOf(c));
  const fullOf = (c) => { const T = TS(); return c.t === 's' ? T.SF[c.f].label : c.t === 'f' ? T.FIELDS[c.f].label : T.TYPES[c.t].name; };
  const ok = (v) => v != null && isFinite(v);
  const esc = (x) => String(x == null ? '' : x).replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const n1 = (v, d) => (ok(v) ? Number(v).toFixed(d == null ? 1 : d) : '—');
  const MAXC = 12, SHOW0 = 15, SHOW_STEP = 30, SHOW_MAX = 300;
  const NAME = { all: '全部', tech: '技術面', fund: '基本面', chip: '籌碼面', news: '消息面' };
  /* 沒有「期間」可選的既有欄位，固定顯示它的更新頻率（口徑照該欄位本身，不假裝可以改） */
  const FREQ = { roe: '最新（近四季・季）', gm: '最新一季（季）', eps_pos: '最新（近四季・季）', pepct: '最新（日）', pe: '最新（日）', ry: '最新（月）', rs: '最新（月）',
    rec: '最新（月）', dy: '最新（近 12 個月）', dv: '最新（年）', pb: '最新（日）', debt: '最新（季）', bd: '目前連續（日）', td: '目前連續（日）', fd: '目前連續（日）',
    ftd: '目前連續（日）', big: '最新（週）', bw: '近 1 週', bigw: '目前連續（週）', b400: '最新（週）', b400w: '目前連續（週）', mg5: '近 5 日', ssr: '最新（日）',
    sbal: '最新（日）', r5: '近 5 日', n7: '近 7 日', nr: '近 7 日 ÷ 前 4 週', conf: '已公告', confd: '已公告', thh: '最新（日）', thu: '今日 − 5 日平均',
    exd: '已公告', npun: '最新（日）', ntc: '近 5 個交易日', bb: '近 90 日' };
  const ST = { shown: {}, tok: 0, st: null, edit: -1, draft: null };
  /* 12-06 三欄版面：點指標先在右欄（參數欄）設定、按「加入」才真的多一條條件；草稿不在清單裡，編輯控件用 data-i="-1" 指它 */
  const condAt = (cs, i) => (i < 0 ? (ST.draft && ST.draft.c) : cs[i]);
  let CTX = null;
  const $ = (s, r) => (r || document).querySelector(s);

  /* 為什麼不用 TwQuota.pick：pick 在「連不到會員伺服器（src＝default）」時回不限，訪客就能新增條件；
     total.limit 走 pickClosed（沒資料照訪客算），擁有者／會員系統沒開（本機）仍是不限 */
  const qlim = (id) => { const Q = window.TwQuota; return !Q ? Infinity : Q.total && Q.total.limit ? Q.total.limit(id) : Q.pick(id); };
  const cap = () => qlim('explore.combo.custom');
  /* ★ 2026-12-05 策略選股 v2：「我的策略」頁籤＝一份跨面向的條件清單，用 cat＝'tab:<頁籤 id>' 表示；條件存在 TwXTabs（ctx.tabGet），
     其餘行為（字卡、編輯小視窗、結果表、通知）跟原本「全部」面向相同。 */
  const isTab = (cat) => typeof cat === 'string' && cat.indexOf('tab:') === 0;
  const allLike = (cat) => cat === 'all' || isTab(cat);
  const conds = (cat) => {
    if (isTab(cat)) { const t = CTX && CTX.tabGet ? CTX.tabGet(cat.slice(4)) : null; return t ? t.conds : []; }
    if (!ST.st) ST.st = TS().loadCombo(); return ST.st[cat] || (ST.st[cat] = []);
  };
  /* 條件上限＝四個面向「所有條件加總」（Andy 12-04：註冊 4／Plus 12／Pro 不限）；ST.st 還沒載入時先載 */
  const total = () => { const k = CTX && CTX.cat && CTX.cat(); if (isTab(k)) return conds(k).length; conds('tech'); return Object.keys(ST.st).reduce((n, k2) => n + ST.st[k2].length, 0); };
  const persist = () => {
    const cc = CTX && CTX.cat && CTX.cat();
    if (cc && nf()[cc] && nf()[cc].on) { nf()[cc].codes = null; nf()[cc].asof = (CTX.asof && CTX.asof()) || ''; nsave(); }   // 條件改了＝名單比對基準重來，避免誤通知
 if (isTab(cc)) { CTX.tabSave(cc.slice(4)); return; }
 const o = {}; Object.keys(ST.st).forEach((k) => { if (ST.st[k].length) o[k] = ST.st[k]; }); TS().saveCombo(o); };
  /* ---------------- 名單變動通知（本機版：鈴鐺走 TwNotices.pushLocal，沒有伺服器推播） ---------------- */
  const NKEY = 'tw.explore.combo.notify.v1';
  let NF = null;
  const nf = () => { if (!NF) { try { const o = JSON.parse(localStorage.getItem(NKEY) || 'null'); NF = o && o.v === 1 && o.faces && typeof o.faces === 'object' ? o.faces : {}; } catch (e) { NF = {}; } } return NF; };
  const nsave = () => { try { localStorage.setItem(NKEY, JSON.stringify({ v: 1, faces: nf() })); } catch (e) { /* 無痕等 */ } };
  const ncap = () => qlim('explore.combo.notify');
  const nOn = (cat) => !!(nf()[cat] && nf()[cat].on) && ncap() > 0;
  const nCount = () => Object.keys(nf()).filter((k) => nf()[k] && nf()[k].on).length;
  function ready(cat) {
    const T = TS();
    return conds(cat).every((c) => (c.t === 's' ? T.histState() === 'ok' : c.t === 'f' ? true : T.tfState(c.tf || 'D') === 'ok')) && (!hasTech(cat) || T.tfState('D') === 'ok');
  }
  function snapshot(cat, o) {
    const f = nf()[cat]; if (!f || !f.on || f.codes || !ready(cat)) return;
    f.codes = o.rows.map((x) => x.r.code); f.asof = (CTX.asof && CTX.asof()) || ''; nsave();
    const el = $('#cbNtNote'); if (el) el.textContent = ntNote(cat);
  }
  const ntNote = (cat) => {
    const f = nf()[cat];
    if (ncap() <= 0) return '註冊後可開啟名單變動通知';
    if (!conds(cat).length) return '先加一條條件才能開';
    if (!f || !f.on) return '開啟後，載入到新一日資料時會比對名單，有新進／移出就通知（鈴鐺；瀏覽器允許的話再跳系統通知）';
    return f.codes ? `已記下目前 ${f.codes.length} 家（資料日 ${f.asof || '—'}），下次載入到新一日資料時比對` : '正在記下目前名單…';
  };
  /* 載入新一日資料時：每個開著通知的面向用同一組條件重算，跟上次存的名單比，有新進／移出就推鈴鐺 */
  async function checkNotify(cat) {
    const f = nf()[cat]; const asof = (CTX.asof && CTX.asof()) || '';
    if (!f || !f.on || !f.codes || !asof || f.asof === asof || !conds(cat).length) return;
    await ensure(cat); if (!ready(cat)) return;
    const o = run(cat), now = o.rows.map((x) => x.r.code), old = new Set(f.codes), cur = new Set(now);
    const add = now.filter((c) => !old.has(c)), rm = f.codes.filter((c) => !cur.has(c));
    f.codes = now; f.asof = asof; nsave();
    if (!add.length && !rm.length) return;
    const R = CTX.R(), nm = (c) => { const r = R.find((x) => x.code === c); return r ? r.name : c; };
    const lst = (a) => `${a.slice(0, 3).map(nm).join('、')}${a.length > 3 ? '…' : ''}`;
    const parts = []; if (add.length) parts.push(`新進 ${add.length} 家（${lst(add)}）`); if (rm.length) parts.push(`移出 ${rm.length} 家${add.length ? '' : `（${lst(rm)}）`}`);
    if (window.TwNotices && window.TwNotices.pushLocal) {
      window.TwNotices.pushLocal({ id: `d-${asof.replace(/-/g, '')}-combo-${cat.replace(/[^\w-]/g, "-")}`, title: `${NAME[cat] || (CTX.tabName ? CTX.tabName(cat.slice(4)) : '我的策略')}自訂組合：${parts.join('，')}`,
        body: `你設定的條件重算後，符合名單有變動（資料日 ${asof}）。\n新進：${add.map(nm).join('、') || '無'}\n移出：${rm.map(nm).join('、') || '無'}\n依公開資料計算的名單變動，非推薦名次，不構成投資建議。\n[回到${isTab(cat) ? (CTX.tabName ? CTX.tabName(cat.slice(4)) : '我的策略') : NAME[cat] + '自訂組合'}](${isTab(cat) ? '#explore/my/' + cat.slice(4) : '#explore/' + cat + '/custom'})` });
    }
  }
  function checkAll(ctx) { if (ctx) CTX = ctx; ['all', 'fund', 'tech', 'chip', 'news'].concat(Object.keys(nf()).filter(isTab)).forEach((c) => { checkNotify(c).catch(() => {}); }); }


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
  /* 就地編輯小視窗的內容：沿用同一套參數／比較／門檻／週期（期間）控件，data-i 對應第幾條 */
  function popHTML(c, i, cat) {
    cat = faceOf(c);
    const dr = i < 0;
    const body = cat === 'tech' ? `<span class="cb-nm">${esc(TS().TYPES[c.t].name)}</span>${techTokens(c, i)}${tfSel(c, i)}` : fieldTokens(c, i);
    const note = cat === 'tech' ? tfNote(c) : '';
    return `<div class="cb-r" data-i="${i}"><span class="cb-no${dr ? ' cb-ck' : ''}"${dr ? ' aria-hidden="true"' : ''}>${dr ? '☐' : i + 1}</span><div class="cb-rt">${body}</div>
      <div class="cb-err" role="alert"></div>${note ? `<div class="cb-note">${esc(note)}</div>` : ''}</div>
      <div class="cb-pf">${dr ? '<span>設好參數後按「加入」，才會多一條條件</span><button type="button" class="cb-btn cb-go" id="cbDraftAdd">加入</button><button type="button" class="cb-btn" id="cbDraftX">取消</button>' : '<span>改完即時重算</span><button type="button" class="cb-btn" id="cbDone">完成</button>'}</div>`;
  }
  const NUMS = '①②③④⑤⑥⑦⑧⑨⑩⑪⑫';
  function cardText(c) {
    const T = TS(), p = c.t === 's' ? null : T.parts(c);
    let t = T.condText(c).replace(/^[^・]{1,3}線・/, '');
    if (c.t !== 's' && c.t !== 'f' && c.tf && c.tf !== 'D') t += `｜${T.TFS[c.tf].label}`;
    else if (c.t !== 's' && c.t !== 'f') t += '｜日';
    return p || c.t === 's' || c.t === 'f' ? t : t;
  }
  const addOptionsHTML = (cat) => {
    if (cat !== 'all') return addOptions(cat).map(([id, t]) => `<option value="${id}">${esc(t)}</option>`).join('');
    return ['fund', 'tech', 'chip', 'news'].map((f) => `<optgroup label="${NAME[f]}">${addOptions(f).map(([id, t]) => `<option value="${f}:${id}">${esc(t)}</option>`).join('')}</optgroup>`).join('');
  };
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
    if (hasTech(cat)) seen.add('D');
    conds(cat).forEach((c) => { if (c.t === 's') seen.add('hist'); else if (c.t !== 'f') seen.add(c.tf || 'D'); });
    seen.forEach((k) => need.push(k === 'hist' ? T.loadHist(app) : T.loadTf(app, k)));
    if (need.length) await Promise.all(need);
  }
  const hasTech = (cat) => cat === 'tech' || (allLike(cat) && conds(cat).some((c) => faceOf(c) === 'tech'));
  function run(cat) {
    const T = TS(), cs = conds(cat), R = CTX.R();
    const pool = hasTech(cat) ? R.filter((r) => T.barsOf(r.code, 'D')) : R;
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
    if (!o.rows.length) return '<div class="cb-none">目前沒有同時符合所有條件的公司。放寬其中一條，或看上面字卡的家數是從哪一條掉光的。</div>';
    const th = cs.map((c) => `<th scope="col" title="${esc(condHead(c))}">${esc(condHead(c))}</th>`).join('');
    const tr = rows.map(({ r, ev }, i) => `<tr data-code="${esc(r.code)}"><td class="cb-rk">${i + 1}</td>
      <td class="cb-co"><a href="#stock/${esc(r.code)}" class="cb-lk">${CTX.logo(r, 24)}<span class="cb-cn"><b title="${esc(r.name)}">${esc(r.name)}</b><small>${esc(r.code)}</small></span></a></td>
      <td class="cb-px"><b>${n1(r.close, r.close >= 100 ? 1 : 2)}</b><small class="${CTX.chgCls(r.chg)}">${CTX.chgTxt(r.chg)}</small></td>
      <td class="cb-sp">${CTX.spark(r.code, 64, 24)}</td>
      ${ev.map((e) => `<td class="cb-v${e.pass ? ' y' : ' n'}" title="${esc(e.txt)}"><span class="mk">${e.pass ? '✓' : '✗'}</span> ${esc(e.txt)}</td>`).join('')}</tr>`).join('');
    const more = o.rows.length > k ? `<button type="button" class="cb-btn" id="cbMore">展開更多（再看 ${Math.min(SHOW_STEP, o.rows.length - k, SHOW_MAX - k)} 家）</button>` : '';
    return `<div class="cb-tw"><table class="cb-t" style="--cbn:${cs.length}"><colgroup><col class="cb-c-rk"><col class="cb-c-co"><col class="cb-c-px"><col class="cb-c-sp">${cs.map(() => '<col class="cb-c-v">').join('')}</colgroup><thead><tr><th>#</th><th>公司</th><th>現價／漲跌</th><th>走勢</th>${th}</tr></thead><tbody>${tr}</tbody></table></div>
      <div class="cb-tf2"><span>顯示 ${rows.length}／${o.rows.length} 家，依近 20 日平均成交值排序（不是推薦名次）</span>${more}</div>`;
  }
  /* 字卡列：「全部 N 家」起點＋每條條件一張字卡（顯示篩到這一條還剩幾家，右上角 ✕ 刪除）；累計家數就在字卡上，不另排一列 */
  const FACE_ORDER = ['fund', 'tech', 'chip', 'news'];
  const FACE_ZH = { fund: '基本面', tech: '技術面', chip: '籌碼面', news: '消息面' };
  function chipsHTML(cat, o, cs) {
    const first = `<div class="cb-card cb-c0"><span class="cb-ct">全部</span><em data-n="${o.pool}">${o.pool.toLocaleString('en-US')} 家</em></div>`;
    const card = (c, i) => `<div class="cb-card${ST.edit === i ? ' on' : ''}" data-i="${i}" data-ind="${esc(idOf(c))}">
      <button type="button" class="cb-cbody" data-edit="${i}" aria-expanded="${ST.edit === i}" title="${esc(fullOf(c))}：${esc(cardText(c))}（點一下修改參數）">
        <span class="cb-ct"><i>${NUMS[i] || i + 1}</i>${allLike(cat) && !isTab(cat) ? `<u class="cb-fc cb-fc-${faceOf(c)}">${SHORT[faceOf(c)]}</u>` : ''}${isTab(cat) ? `<b class="cb-ab">${esc(abbrOf(c))}</b>` : esc(cardText(c))}</span><em data-n="${o.steps[i] != null ? o.steps[i] : 0}">剩 ${(o.steps[i] || 0).toLocaleString('en-US')} 家</em></button>
      <button type="button" class="cb-x" data-del="${i}" aria-label="刪除第 ${i + 1} 條條件" title="刪除這條條件">✕</button></div>`;
    if (!isTab(cat)) return first + cs.map(card).join('');
    /* 兩層：面向標題＋該面向已選指標簡稱（基本｜技術｜籌碼｜消息四欄） */
    const cols = FACE_ORDER.map((f) => {
      const items = cs.map((c, i) => [c, i]).filter(([c]) => faceOf(c) === f);
      return `<div class="cb-grp cb-g-${f}" data-face="${f}"><h5 class="cb-gh"><u class="cb-fc cb-fc-${f}">${FACE_ZH[f]}</u><span class="cb-gn">${items.length}</span></h5>${items.length ? items.map(([c, i]) => card(c, i)).join('') : '<span class="cb-g0">未選</span>'}</div>`;
    }).join('');
    return `${first}<div class="cb-grps" id="cbGrps">${cols}</div>`;
  }
  function capNote(cat) {
    const c = cap(), n = total();
    if (c === Infinity) return '';
    if (isTab(cat)) return c === 0 ? '目前方案只能看這個區塊；註冊後可以組合 4 條條件（這一頁四個面向合計）' : `已用 ${n}／上限 ${c} 條（這一頁四個面向合計）・Pro 不限條數`;
    return c === 0 ? '目前方案只能看這個區塊與說明；註冊後可以組合 4 條條件（四個面向合計）' : `已用 ${n}／上限 ${c} 條（四個面向合計）・Pro 不限條數`;
  }
  /* 只更新字卡列與結果表（不動編輯小視窗，打字時不會掉焦點） */
  function paintView(cat) {
    const cs = conds(cat), o = run(cat);
    snapshot(cat, o);
    const ch = $('#cbChips'); if (ch) ch.innerHTML = chipsHTML(cat, o, cs);
    const box = $('#cbRes'); if (!box) return;
    if (!cs.length) { box.innerHTML = isTab(cat) ? '<div class="cb-empty" id="cbEmpty">還沒有條件，點上面任一個指標加入。</div>' : '<div class="cb-empty" id="cbEmpty">還沒有條件。按上面「＋新增條件」選一個，會出現一張字卡，點字卡就能改參數與時間週期；所有條件一起算，同時成立才入選。</div>'; return; }
    box.innerHTML = `<div class="cb-sum" role="status">符合 <em id="cbCnt" data-n="${o.rows.length}">${o.rows.length.toLocaleString('en-US')}</em> 家
        <small>（依成交值排序，<b id="cbNoRank">非推薦名次</b>；字卡上的家數是每多加一條，在上一條結果裡再篩）</small>
        <small class="cb-sub" id="cbSub">僅為依上列條件機械篩出的統計結果，不是推薦標的，不代表任何買賣建議，也不表示這些股票未來表現較佳。</small></div>${tableHTML(cat, o, cs)}`;
    CTX.upgrade(box);
  }
  function placePop() {
    const root = $('#slCombo'), pop = $('#cbPop'), card = ST.edit >= 0 ? $(`.cb-card[data-i="${ST.edit}"]`) : null;
    if (!pop || !root || !card || pop.closest('.xp-pane')) return;
    const rr = root.getBoundingClientRect(), cr = card.getBoundingClientRect(), w = pop.offsetWidth;
    pop.style.left = `${Math.max(0, Math.min(cr.left - rr.left, rr.width - w))}px`;
    pop.style.top = `${cr.bottom - rr.top + 6}px`;
  }
  function paintPop(cat) {
    const pop = $('#cbPop'); if (!pop) return;
    const pane = !!pop.closest('.xp-pane');
    const c = ST.draft ? ST.draft.c : ST.edit >= 0 ? conds(cat)[ST.edit] : null;
    if (!c) {
      ST.edit = -1;
      if (pane) {
        /* 12-07 第五輪：右欄在沒編輯條件時＝顯示左側點選指標的「參數說明＋指標解說」（TwXInd）；沒點過才顯示操作提示 */
        const doc = CTX.idle ? CTX.idle() : '';
        pop.classList.toggle('cb-idle', !doc); pop.classList.toggle('cb-doc', !doc ? false : true);
        pop.innerHTML = doc || '<p class="cb-idle-t">左邊點指標名稱＝在這裡看它的參數說明與指標解說；點名稱左邊的小方框＝加入條件（用預設參數），再點一次＝取消。要改參數，點條件清單上的字卡，會在這裡修改。</p>'; pop.hidden = false;
      }
      else { pop.hidden = true; pop.innerHTML = ''; }
      return;
    }
    pop.classList.remove('cb-idle', 'cb-doc');
    pop.innerHTML = popHTML(c, ST.draft ? -1 : ST.edit, cat); pop.hidden = false; placePop();
  }
  function paintAll(cat) {
    const root = $('#slCombo'); if (!root) return;
    const cs = conds(cat), c = cap(), full = c !== Infinity && total() >= c, lim = full || cs.length >= MAXC;
    const strat = CTX.strategies(cat);
    const tab = isTab(cat);
    if (tab && CTX.layout) {
      const foot = `<div class="cb-foot">
        <select class="cb-sel" id="cbFrom" aria-label="從策略卡帶入"${c === 0 ? ' disabled' : ''}><option value="">從策略卡帶入…</option>${strat.map((s) => `<option value="${s.id}">${esc(SHORT[s.cat])}・${esc(s.name)}</option>`).join('')}</select>
        <button type="button" class="cb-btn" id="cbClear"${cs.length ? '' : ' disabled'}>全部清除</button>
        <label class="cb-nt${ncap() <= 0 || !cs.length ? ' off' : ''}"><input type="checkbox" id="cbNotify"${nOn(cat) ? ' checked' : ''}${ncap() <= 0 || !cs.length ? ' disabled' : ''}> 符合名單有變動時通知我</label>
        <span class="cb-cap" id="cbCap" role="note">${esc(lim && !full ? `最多 ${MAXC} 條條件` : capNote(cat))}</span></div><div class="cb-ntn" id="cbNtNote" role="note">${esc(ntNote(cat))}</div>`;
      root.innerHTML = CTX.layout({ foot, pop: '<div id="cbPop" class="cb-pop" role="region" aria-label="指標參數設定"></div>', chips: '<div class="cb-chips" id="cbChips"></div>', res: '<div id="cbRes" class="cb-res"></div>' });
      paintView(cat); paintPop(cat); return;
    }
    root.innerHTML = `${tab ? '' : `<div class="cb-head"><h3>自訂組合篩選：${esc(NAME[cat])}</h3>
        <small class="cb-legal">依公開資料計算、非推薦名次，不構成投資建議</small></div>`}
      <div class="cb-foot">
        ${tab ? '' : `<select class="cb-sel" id="cbAdd" aria-label="新增條件"${lim ? ' disabled' : ''}><option value="">＋ 新增條件</option>${addOptionsHTML(cat)}</select>`}
        <select class="cb-sel" id="cbFrom" aria-label="從策略卡帶入"${c === 0 ? ' disabled' : ''}><option value="">從策略卡帶入…</option>${strat.map((s) => `<option value="${s.id}">${allLike(cat) ? esc(SHORT[s.cat]) + '・' : ''}${esc(s.name)}</option>`).join('')}</select>
        <button type="button" class="cb-btn" id="cbClear"${cs.length ? '' : ' disabled'}>全部清除</button>
        <label class="cb-nt${ncap() <= 0 || !cs.length ? ' off' : ''}"><input type="checkbox" id="cbNotify"${nOn(cat) ? ' checked' : ''}${ncap() <= 0 || !cs.length ? ' disabled' : ''}> 符合名單有變動時通知我</label>
        <span class="cb-cap" id="cbCap" role="note">${esc(lim && !full ? `最多 ${MAXC} 條條件` : capNote(cat))}</span></div>
      <div class="cb-ntn" id="cbNtNote" role="note">${esc(ntNote(cat))}</div>
      ${tab ? '' : `<p class="cb-hint">${cat === 'all' ? '跨面向混搭：下拉依面向分組，把基本、技術、籌碼、消息的條件放在一起，全部同時成立才入選（例如「站上 MA20（日）」＋「ROE 近 5 年每年 ≥ 10%」＋「外資近 20 日買超」＋「非處置股」）。新增後下面出現字卡（左上角標面向），點字卡修改參數、時間週期或期間。' : cat === 'tech' ? '所有條件一起設定、同時成立才入選，每個條件自己選時間週期（日／週／月／季／年／1 小時／4 小時）。例如「站上 MA20（日）」＋「KD 黃金交叉（週）」＋「RSI 黃金交叉（日）」。新增後下面出現字卡，點字卡修改參數。'
        : '所有條件一起設定、同時成立才入選，每個條件自己選「期間」（例如 ROE 近 5 年每年都 ≥ 10%、外資近 20 日買超 ≥ 1,000 張）。新增後下面出現字卡，點字卡修改參數；沒有期間可選的欄位固定顯示更新頻率。'}</p>`}
      <div class="cb-chips" id="cbChips"></div>
      <div id="cbPop" class="cb-pop" role="dialog" aria-label="編輯條件" hidden></div>
      ${tab && CTX.mid ? CTX.mid() : ''}
      <div id="cbRes" class="cb-res"></div>`;
    paintView(cat); paintPop(cat);
  }
  /* 載入需要的資料 → 重算（資料還沒到之前先畫一次，條件格顯示「載入中」，不留空白） */
  async function refresh(cat) {
    const tok = ++ST.tok; paintView(cat);
    try { await ensure(cat); } catch (e) { /* 單一檔載不到 → 該條顯示未載入 */ }
    if (tok !== ST.tok || CTX.cat() !== cat) return;
    paintView(cat);
    const pop = $('#cbPop'); if (pop && !pop.hidden && ST.edit >= 0) { const c = conds(cat)[ST.edit], n = $('.cb-note', pop); if (c && n) n.textContent = tfNote(c); }
  }

  /* ---------------- 互動 ---------------- */
  let timer = 0;
  function errOf(row, msg) { const el = $('.cb-err', row); if (el) el.textContent = msg || ''; row.classList.toggle('bad', !!msg); }
  function onInput(e) {
    const el = e.target.closest('input.cb-in'); if (!el || el.matches('.cb-nsadd')) return;
    const cat = CTX.cat(), c = condAt(conds(cat), +el.dataset.i); if (!c) return;
    const v = el.value === '' ? NaN : Number(el.value);
    if (el.dataset.v) c.v = v; else c.p[el.dataset.k] = v;
    const row = el.closest('.cb-r'), err = TS().validate(c);
    errOf(row, err); el.classList.toggle('bad', !!err);
    if (+el.dataset.i < 0) return;   // 草稿：按「加入」前不寫入、不重算
    clearTimeout(timer); if (!err) timer = setTimeout(() => { persist(); paintView(cat); placePop(); }, 300);
  }
  function closeEdit(cat) { if (ST.edit < 0) return; ST.edit = -1; paintPop(cat || CTX.cat()); const ch = $('#cbChips'); if (ch) $$('.cb-card.on', ch).forEach((x) => { x.classList.remove('on'); const b = $('.cb-cbody', x); if (b) b.setAttribute('aria-expanded', 'false'); }); }
  const $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  function onChange(e) {
    const el = e.target, cat = CTX.cat(), cs = conds(cat);
    if (el.id === 'cbAdd') {
      if (!el.value) return;
      const c = cap(); if ((c !== Infinity && total() >= c) || cs.length >= MAXC) { el.value = ''; return; }
      cs.push(cat === 'all' ? TS().newComboCond(...el.value.split(':')) : TS().newComboCond(cat, el.value)); ST.edit = cs.length - 1; persist(); paintAll(cat); refresh(cat); return;   // 新增＝直接多一張字卡並自動打開編輯小視窗
    }
    if (el.id === 'cbNotify') {
      if (el.checked) {
        if (nCount() >= ncap() && !nOn(cat)) { el.checked = false; return; }
        nf()[cat] = { on: true, asof: (CTX.asof && CTX.asof()) || '', codes: null };
        try { if (window.Notification && Notification.permission === 'default') Notification.requestPermission(); } catch (e) { /* 不支援就只有鈴鐺 */ }
        nsave(); paintView(cat);
      } else { nf()[cat] = { on: false, asof: '', codes: null }; nsave(); }
      const n = $('#cbNtNote'); if (n) n.textContent = ntNote(cat); return;
    }
    if (el.id === 'cbFrom') {
      const s = CTX.strategies(cat).find((x) => x.id === el.value); if (!s) return;
      const room = Math.min(cap() === Infinity ? MAXC : cap() - total(), MAXC - cs.length);
      /* 我的策略分頁：同一指標不可重複（Andy 12-06 圖4）——帶入時略過清單裡已有的、策略卡自己重複的，免得繞過勾選框的擋重複 */
      const seen = new Set(cs.map((x) => faceOf(x) + ':' + idOf(x)));
      TS().clone(CTX.condsOf(s)).filter((x) => { if (!isTab(cat)) return true; const k = faceOf(x) + ':' + idOf(x); if (seen.has(k)) return false; seen.add(k); return true; })
        .slice(0, Math.max(0, room)).forEach((x) => { if (x.t !== 'f' && x.t !== 's') x.tf = 'D'; cs.push(x); });
      ST.edit = -1; persist(); paintAll(cat); refresh(cat); return;
    }
    const c = condAt(cs, +el.dataset.i); if (!c || !el.matches('select.cb-sel')) return;
    if (el.dataset.op) c.op = el.value;
    else if (el.dataset.tf) c.tf = el.value;
    else if (el.dataset.per) c.per = Number(el.value);
    else if (el.dataset.agg) c.agg = el.value;
    else if (el.dataset.k) c.p[el.dataset.k] = el.value;
    const err = TS().validate(c);
    if (+el.dataset.i < 0) { if (err && !(el.dataset.tf)) { errOf(el.closest('.cb-r'), err); return; } paintPop(cat); return; }
    persist();
    if (err && !(el.dataset.tf)) { errOf(el.closest('.cb-r'), err); return; }
    paintPop(cat); refresh(cat);
  }
  function onClick(e) {
    const cat = CTX.cat(), cs = conds(cat);
    const d = e.target.closest('.cb-x');
    if (d) { cs.splice(+d.dataset.del, 1); ST.edit = -1; ST.draft = null; persist(); paintAll(cat); if (CTX.draftChanged) CTX.draftChanged(); return; }
    const ed = e.target.closest('.cb-cbody');
    if (ed) { const i = +ed.dataset.edit; ST.draft = null; ST.edit = ST.edit === i ? -1 : i; paintView(cat); paintPop(cat); if (CTX.draftChanged) CTX.draftChanged(); return; }
    if (e.target.closest('#cbDraftAdd')) { draftAdd(); return; }
    if (e.target.closest('#cbDraftX')) { draftCancel(); return; }
    if (e.target.closest('#cbDone')) { closeEdit(cat); paintView(cat); return; }
    if (e.target.closest('#cbClear')) { cs.length = 0; ST.edit = -1; persist(); paintAll(cat); return; }
    if (e.target.closest('#cbMore')) { ST.shown[cat] = Math.min(SHOW_MAX, (ST.shown[cat] || SHOW0) + SHOW_STEP); paintView(cat); return; }
    const t = e.target.closest('.cb-chp');
    if (t) {
      const c = condAt(cs, +t.dataset.nsto), n = +t.dataset.n, a = c.p.ns, k = a.indexOf(n);
      if (k >= 0) a.splice(k, 1); else a.push(n);
      a.sort((x, y) => x - y); if (+t.dataset.nsto >= 0) { persist(); paintView(cat); } paintPop(cat); return;
    }
    const ad = e.target.closest('[data-nsadd]');
    if (ad) {
      const i = +ad.dataset.nsadd, inp = $(`.cb-nsadd[data-nsin="${i}"]`), n = Number(inp.value), c = condAt(cs, i), row = ad.closest('.cb-r');
      if (!Number.isInteger(n) || n < 2 || n > 250) return errOf(row, '均線週期要是 2 到 250 的整數');
      if (c.p.ns.includes(n)) return errOf(row, '這條均線已經選了');
      if (c.p.ns.length >= 6) return errOf(row, '最多選 6 條均線');
      c.p.ns.push(n); c.p.ns.sort((x, y) => x - y); if (i >= 0) { persist(); paintView(cat); } paintPop(cat);
    }
  }

  /* 「我的策略」頁的指標按鈕：加一條條件並直接開編輯小視窗（等於原本「＋新增條件」下拉選一項）；超過上限回 false */
  function addCond(face, id) {
    const cat = CTX.cat(), cs = conds(cat), c = cap();
    if ((c !== Infinity && total() >= c) || cs.length >= MAXC) return false;
    cs.push(TS().newComboCond(face, id)); ST.edit = cs.length - 1; persist(); paintAll(cat); refresh(cat); return true;
  }
  /* 三欄版面：選指標＝建一份草稿放進參數欄（還沒加入）；加入＝寫進條件清單；取消＝丟掉草稿 */
  function draftStart(face, id) {
    const cat = CTX.cat();
    /* 同一指標不可重複：已在清單裡就改成跳到那一條編輯，不新增第二條 */
    const dup = conds(cat).findIndex((x) => idOf(x) === id && faceOf(x) === face);
    if (dup >= 0) { ST.draft = null; ST.edit = dup; paintView(cat); paintPop(cat); return 'dup'; }
    ST.edit = -1; ST.draft = { face, id, c: TS().newComboCond(face, id) };
    paintView(cat); paintPop(cat); return true;
  }
  function draftAdd() {
    const cat = CTX.cat(), cs = conds(cat), c = cap();
    if (!ST.draft) return false;
    const err = TS().validate(ST.draft.c); if (err) { const r = $('#cbPop .cb-r'); if (r) errOf(r, err); return false; }
    if ((c !== Infinity && total() >= c) || cs.length >= MAXC) { const r = $('#cbPop .cb-r'); if (r) errOf(r, `最多 ${c !== Infinity ? c : MAXC} 條條件，已達上限`); return false; }
    cs.push(ST.draft.c); ST.draft = null; ST.edit = -1; persist(); paintAll(cat); refresh(cat);
    if (CTX.draftChanged) CTX.draftChanged(); return true;
  }
  /* 12-07 第四輪（Andy 圖2）：指標清單再點一次＝取消，移除該指標那一條 */
  function dropId(face, id) {
    const cat = CTX.cat(), cs = conds(cat), i = cs.findIndex((x) => idOf(x) === id && faceOf(x) === face);
    if (i < 0) return false;
    cs.splice(i, 1); ST.draft = null; ST.edit = -1; persist(); paintAll(cat); refresh(cat);
    if (CTX.draftChanged) CTX.draftChanged(); return true;
  }
  /* 12-07 第五輪：右欄說明裡「修改這一條的參數」→ 打開該指標已加入那一條的編輯；沒加入則回 false */
  function editId(face, id) {
    const cat = CTX.cat(), i = conds(cat).findIndex((x) => idOf(x) === id && faceOf(x) === face);
    if (i < 0) return false; ST.draft = null; ST.edit = i; paintView(cat); paintPop(cat); return true;
  }
  /* 回到「看說明」狀態（點指標名稱）：收掉編輯／草稿，右欄改畫 ctx.idle() */
  function showIdle() { const cat = CTX.cat(); ST.draft = null; ST.edit = -1; paintView(cat); paintPop(cat); }
  function draftCancel() { ST.draft = null; ST.edit = -1; const cat = CTX.cat(); paintView(cat); paintPop(cat); if (CTX.draftChanged) CTX.draftChanged(); }
  /* 這一頁的條件已達上限？（指標按鈕要不要反灰） */
  function full() { if (!CTX) return false; const c = cap(); return (c !== Infinity && total() >= c) || conds(CTX.cat()).length >= MAXC; }
  function mount(ctx) {
    CTX = ctx;
    const root = $('#slCombo'); if (!root) return;
    if (!root.dataset.bound) {
      root.dataset.bound = '1';
      root.addEventListener('input', onInput); root.addEventListener('change', onChange); root.addEventListener('click', onClick);
    }
    if (!ST.doc) {
      ST.doc = true;
      /* 點外面、按 Esc 收起編輯小視窗 */
      document.addEventListener('pointerdown', (e) => { if (ST.edit >= 0 && !e.target.closest('#cbPop') && !e.target.closest('.cb-cbody') && $('#cbPop') && !$('#cbPop').closest('.xp-pane')) closeEdit(); }, true);
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && ST.edit >= 0 && $('#cbPop')) closeEdit(); });
      window.addEventListener('resize', placePop);
    }
    const cat = ctx.cat();
    ST.edit = -1; ST.draft = null; paintAll(cat); refresh(cat); checkAll();
  }
  /* 開著通知的面向：網站載入約 5 秒後在背景載入選股資料並比對（不必先進選股頁） */
  setTimeout(() => { try { if (Object.keys(nf()).some((k) => nf()[k] && nf()[k].on) && window.TwExplore && window.TwExplore.bootCheck) window.TwExplore.bootCheck(); } catch (e) { /* 略 */ } }, 5000);
  window.TwCombo = { abbrId, idOf, checkAll, mount, draftStart, draftAdd, dropId, draftCancel, editId, showIdle, hasDraft: () => !!ST.draft, conds: (cat) => conds(cat), run, cap, addCond, full, repaint: (cat) => { paintAll(cat); refresh(cat); } };
})();
