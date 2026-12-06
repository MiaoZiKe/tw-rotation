/* ============================================================================
   精選文章（#articles、#articles/<類別>、#article/<id>）＋管理區「精選文章管理」（#admin/articles）—— 2026-10-14 建、2026-10-16 改版
   ----------------------------------------------------------------------------
   Andy 2026-10-14：「幫我成立一個精選文章母分頁，裡面三個小分頁……精選文章也需要分類……分成 消息 介紹 知識……
   有日期可以篩選文章以及關鍵字搜尋標題」；位置標在左側選單「今日市場 → 總覽」正下方（總覽和財經日曆之間）。
   Andy 2026-10-16 看完預覽版：
     「日期 Default 前一個月到今天」「需要填滿版面，不可以過多空白」
     「需要有族群篩選功能，上方分頁需要不同顏色以及小圖示，名稱改比比消息、比比知識、比比產業鏈，或是你幫我想更好的名稱」
     「文章內需要退回上一頁功能，且內文需要附上圖表和對應圖，或是產業關析圖，設備拆解圖……有數據都需要圖表化」
   → 分類改名：news＝比比快訊（橘、喇叭）、intro＝比比產業鏈（青綠、鏈結）、know＝比比知識（紫、燈泡）、全部＝全部文章（中性）。
     「快訊」比「消息」更像一個欄目名，而且跟選股策略的「消息面」不會撞名。顏色與圖示在頁內分頁、側欄子項、卡片徽章、麵包屑同一組（CAT_IC＋--art-*）。

   這一頁回答的問題：「網站整理過、值得讀的文章有哪些？這一篇在講什麼、數字長怎樣、跟哪些族群與股票有關？」
     · 列表頁：上方分類分頁、標題關鍵字、族群（下拉多選）、日期（預設＝台北今天往前一個月到今天）；
       卡片自適應格線（1440 三欄、800 兩欄、390 一欄）；寬螢幕右側「快速瀏覽」（各分類篇數、熱門族群一鍵篩選、最近更新）。
       所以該怎麼用：先挑類別或族群，再用關鍵字或日期縮小範圍，點卡片進去讀。
     · 單篇頁：「← 返回」（有上一頁就回上一頁，直接開網址的就回該類別清單）、麵包屑、內文區塊、圖表與示意圖、
       相關台股、站內相關頁面、資料來源、免責、文末「回到清單」；寬螢幕右側目錄。
   內文區塊（全部吃 JSON、textContent／esc 輸出、不收 HTML）：
     h／p／ul／callout／table／stocks（原有）＋ kpi（數字卡）＋ chart（bar／line／barline／hbar／range，ECharts；10-17 加 signed 正負上色、refs 參考線、bands 區間陰影）
     ＋ flow（產業關係圖：欄由左到右、手機由上到下，SVG 曲線箭頭）＋ stack（剖面拆解圖：由上到下疊層、右側引出線說明）。
     ＋ steps（編號流程圖：橫向一排、手機直向）＋ compare（2～4 欄對照卡，欄頂色條依 tone）。
     ＋ illus（2026-10-16 具象插圖：kind＝cowos／rack，圖在 site/artillus.js；Andy：「有提到特定元件，需要繪圖出來，更具像化」）。
   Andy 2026-10-16 看完第二版：
     「這邊的大小需要一致」→ 拿掉 2×2 焦點卡，清單每張卡同寬同高（內容過長截斷）。
     「版面需要調整適當大小，左右側還有空白處」→ 單篇內容欄填滿主欄（扣右側目錄），寬螢幕改放大字級而不是限寬留白。
     「需要新增點閱次數」→ 卡片與單篇「眼睛＋N 次」（會員 Worker /v1/articles/view、/v1/articles/stats；失敗就不寫）、管理區多一欄。
     「內容除了圖表，盡可能新增剖析、分解 說明圖片」→ steps／compare 兩種說明圖區塊。
     「圖表色彩需要豐富點且多樣，不要太單一」→ 文章專用調色盤 --art-p1..7（只這一頁用，紅綠保留給漲跌）。
     ★ 10-17「圖表風格需要 Follow 我網頁內的風格」→ ECharts 圖表（chart 區塊）改吃網站類別色 --cat-*、App.barStyle 漸層與圓角（見 chartOption）；
       --art-p* 只剩數字卡、關係圖、流程圖這些說明圖區塊在用。
     防複製與浮水印是全站的，在 site/protect.js，不在這支。

   資料：site/articles/index.json（清單）＋ site/articles/posts/<id>.json（點進單篇才讀）。
     ⚠ 放在 site/articles/ 而不是 site/data/：site/data/ 是 gitignore、由工作流每天重寫；文章是人工產出、要進版控。
   安全：文章內容一律當純文字（esc() 跳脫後才放進畫面），不收 HTML；圖表提示框是 HTML，所以名稱一律先 esc；
     外部網址只收 http(s)；站內連結只收 # 開頭；股票代號只收英數 4～6 碼；文章 id 只收英數、底線、點、減號。
   驗收：scripts/_uitest.py「精選文章1014」。
   ============================================================================ */
(function () {
  'use strict';
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  /* 類別圖示（Lucide 同一套線寬，currentColor 上色）：喇叭＝快訊、鏈結＝產業鏈、燈泡＝知識、四格＝全部 */
  const CAT_IC = {
    all: '<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>',
    news: '<path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
    intro: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
    premarket: '<path d="M12 2v6"/><path d="m4.93 10.93 1.41 1.41"/><path d="M2 18h2"/><path d="M20 18h2"/><path d="m19.07 10.93-1.41 1.41"/><path d="M22 22H2"/><path d="m8 6 4-4 4 4"/><path d="M16 18a4 4 0 0 0-8 0"/>',
    postmarket: '<path d="M12 10V2"/><path d="m4.93 10.93 1.41 1.41"/><path d="M2 18h2"/><path d="M20 18h2"/><path d="m19.07 10.93-1.41 1.41"/><path d="M22 22H2"/><path d="m16 6-4 4-4-4"/><path d="M16 18a4 4 0 0 0-8 0"/>',
    tech: '<rect width="16" height="16" x="4" y="4" rx="2"/><rect width="6" height="6" x="9" y="9" rx="1"/><path d="M15 2v2"/><path d="M15 20v2"/><path d="M2 15h2"/><path d="M2 9h2"/><path d="M20 15h2"/><path d="M20 9h2"/><path d="M9 2v2"/><path d="M9 20v2"/>',
    know: '<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/>',
  };
  /* 2026-11-15 Andy：頻道分頁換上各自 LOGO。PRIV[k].logo＝[淺色主題檔, 深色主題檔]（放 articles/<k>/）；沒有 logo 或做成浮水印大圖（sz≥90）時退回通用圖示。
     兩張都畫、靠 CSS 依主題顯示其一，避免換主題時要重畫整個清單。 */
  const icon = (k, sz) => (PRIV[k] && PRIV[k].logo && (sz || 16) < 90
    ? `<span class="artlg" style="--lg:${sz || 16}px"><img class="lgl" src="articles/${k}/${PRIV[k].logo[0]}" alt="${PRIV[k].t}" width="${sz || 16}" height="${sz || 16}" draggable="false"><img class="lgd" src="articles/${k}/${PRIV[k].logo[1]}" alt="${PRIV[k].t}" width="${sz || 16}" height="${sz || 16}" draggable="false"></span>`
    : iconSvg(k, sz));
  const iconSvg = (k, sz) => `<svg class="artic" viewBox="0 0 24 24" width="${sz || 16}" height="${sz || 16}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${CAT_IC[k] || (PRIV[k] && CAT_IC[PRIV[k].ic || 'tech']) || CAT_IC.all}</svg>`;
  /* 類別：名稱＋色（--art-<k>，深淺主題各一組，在 css() 定義）。紅綠保留給漲跌，所以快訊用橘、產業鏈用青綠（偏藍，跟跌的綠分得開）、知識用紫 */
  const CATS = { news: { t: '比比快訊' }, intro: { t: '比比產業鏈' }, know: { t: '比比知識' } };
  /* 手機（≤640）分頁用的短名（mobile4.css 檔尾「精選文章分頁」那節用 attr(data-s) 換上）：
     2026-10-16 Andy「手機版的分頁需要適當調整寬度」—— 360 寬四格各只有 ~84px，「比比產業鏈＋篇數」塞不下，短名才能四格等寬、不換行、不被切 */
  const CAT_S = { all: '全部', news: '快訊', intro: '產業鏈', know: '知識', premarket: '盤前', postmarket: '盤後' };
  const ALL_T = '全部文章';
  const CAT_KEYS = Object.keys(CATS);
  /* 「消息」型分頁（卡片版面相同，只差資料檔與文字）：10-26 盤前消息；10-27 Andy「還需要新增盤後消息，在盤前旁邊」→ 盤後消息。
     how＝「?」說明的 id（skeletonList 裡的 #how-<id>）；empty＝沒資料時的一句話。 */
  const NW = {
    premarket: { t: '盤前消息', file: 'articles/premarket.json', how: 'artpre', head: '台股盤前消息', empty: '尚無盤前消息，交易日開盤前會更新。' },
    postmarket: { t: '盤後消息', file: 'articles/postmarket.json', how: 'artpost', head: '台股盤後消息', empty: '今天的盤後消息還沒整理好' },
  };
  /* 2026-11-15 「科技透明圈」分頁（Andy：「影片的內容需要有內容存在……Tech 頻道的文章，且不可以顯示出來，意思是他是隱藏狀態」）。
     PRIV＝「永遠隱藏」的分頁：跟眼睛關掉的分頁一樣（一般人看不到、站主看到變淡＋刪除線），但**不歸眼睛管、也不存伺服器**：
       · 預設就是關，沒有任何開關能把它公開（眼睛不畫、toggleHide 也直接擋；hiddenNow() 每次都把 PRIV 併進去）。
       · 文章不進 articles/index.json，所以全部文章列表、搜尋、各分類篇數、側欄、熱門族群、點閱統計、站內搜尋都看不到；
         清單另放 articles/tech/index.json（只有站主打開這個分頁才讀）、全文放 articles/tech/<id>.json。
       · 但 #article/<id> 直接連結誰都打得開（要私訊給在 IG／Threads 留言關鍵字的人）：showPost 找不到索引才去讀 articles/tech/<id>.json。
     新增一篇的做法見 docs/tech_articles.md。 */
  /* ★ 頻道分頁設定表：一個頻道一列，加頻道只要在這裡加一列（再放 site/articles/<key>/ 的資料檔），其他程式都不用動。
       key＝分頁 key（小寫英文 2～20 字，同時是資料夾名與文章 cat）；t＝分頁名；s＝手機短名；
       col＝[深色主題色, 淺色主題色]（不要紅、綠，紅綠留給漲跌）；ic＝圖示 key（沿用 CAT_IC 的某一個，不加就用 tech 那顆）。
       預定的列（Andy 11-15 交代，各頻道要用時再加）：ligu 哩股哩股、caffaine CaffAIne、healing 談晴說礙。 */
  const PRIV = {
    tech: { t: '科技透明圈', s: '科技', col: ['#e3b341', '#8a6100'], logo: ['logo.svg', 'logo-d.svg'], ic: 'tech' },
    ligu: { t: '哩股哩股', s: '哩股', col: ['#5bc0eb', '#0e6f94'], logo: ['logo.png', 'logo-d.png'] },
    caffaine: { t: 'CaffAIne', s: 'AI', col: ['#d69fff', '#7a2bb0'], logo: ['logo.svg', 'logo-d.svg'] },
    healing: { t: '談晴說礙', s: '談晴', col: ['#f5a55a', '#b35c12'], logo: ['logo.svg', 'logo-d.svg'] },   // 頻道④ 晝版晴光橘（深色主題亮橘、淺色主題深橘，避開紅綠）
  };
  Object.keys(PRIV).forEach((k) => { Object.assign(PRIV[k], { file: `articles/${k}/index.json`, dir: `articles/${k}/` }); CAT_S[k] = PRIV[k].s || PRIV[k].t; });
  const TAB_KEYS = ['all'].concat(CAT_KEYS, Object.keys(NW), Object.keys(PRIV));   // 分頁由左到右
  const okId = (id) => /^[\w.-]{1,120}$/.test(String(id || ''));
  const okUrl = (u) => /^https?:\/\/[^\s"'<>]+$/i.test(String(u || ''));
  const okHash = (h) => /^#[^\s"'<>]*$/.test(String(h || ''));   // 站內連結只收 # 開頭（族群 id 可能是中文：#industry/group/ind_半導體業）
  const okCode = (c) => /^[0-9A-Z]{4,6}$/.test(String(c || ''));
  /* 11-23 外國公司（mkt 不是 TWSE／TPEx）：代號 1～6 碼英數、不連個股頁 */
  const isTwItem = (x) => !x.mkt || /^(TWSE|TPEx)$/i.test(String(x.mkt));
  const okForeign = (c) => /^[0-9A-Za-z]{1,6}$/.test(String(c || ''));
  const okDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d || ''));
  const num = (v) => { const x = typeof v === 'string' ? Number(v.replace(/,/g, '')) : Number(v); return isFinite(x) ? x : null; };
  const fmtN = (v) => { const x = num(v); return x == null ? '—' : x.toLocaleString('zh-TW', { maximumFractionDigits: 2 }); };

  /* 預設日期區間＝台北今天往前一個月到今天（Andy 10-16「日期 Default 前一個月到今天」）。
     用台北日期不用瀏覽器本地：人在國外打開也是同一個區間；一個月前的同一天不存在（3/31 → 2/31）就取那個月最後一天。 */
  const tpeToday = () => new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);
  const monthAgo = (ds) => {
    const [y, m, d] = ds.split('-').map(Number);
    let yy = y, mm = m - 1; if (mm < 1) { mm = 12; yy -= 1; }
    const last = new Date(Date.UTC(yy, mm, 0)).getUTCDate();
    return `${yy}-${String(mm).padStart(2, '0')}-${String(Math.min(d, last)).padStart(2, '0')}`;
  };
  const defRange = () => { const t = tpeToday(); return { from: monthAgo(t), to: t }; };

  const S = { nw: {}, tech: null, techP: null, unl: {}, hid: null, hidP: null, views: null, statsP: null, statsAt: 0, idx: null, idxP: null, idxErr: false, cat: 'all', q: '', from: null, to: null, grp: new Set(), ms: null,
    posts: {}, cur: '', curData: null, backOk: false, topics: null, topicsP: null, tcat: 'all', tsort: 'desc', tsels: [], jobs: null, af: { cat: 'all', grp: '', from: '', to: '', q: '' }, jf: { kind: '', st: '', q: '' }, ss: { period: '30', from: '', to: '', cat: '', grp: '', daily: null, first: null } };


  /* 「← 返回」要不要用 history.back()：只有「在站內從別頁換過來」才有上一頁可回；直接貼網址開的，回該類別清單 */
  window.addEventListener('hashchange', (e) => {
    const nh = (location.hash || '').split('/')[0];
    if (nh === '#article') { try { S.backOk = !!(e.oldURL && new URL(e.oldURL).hash && new URL(e.oldURL).pathname === location.pathname); } catch (x) { S.backOk = false; } }
  });

  /* ------------------------------------------------------------------ 樣式
     字級、顏色、間距都引用主題變數（style_guide 二～四）。類別色與剖面圖層色是這一頁自己的語意色，深淺主題各定義一組。 */
  function css() {
    if (document.getElementById('artCss')) return;
    const s = document.createElement('style'); s.id = 'artCss';
    s.textContent = `
:root{--art-all:var(--ink-2);--art-pre:#5b9cff;--art-post:#f08bc4;--art-news:#ff9d4a;--art-intro:#2fd1c1;--art-know:#b99bff;--art-hl:#f5c842;
  --art-t-chip:#5b9cff;--art-t-mem:#2ec4b6;--art-t-interposer:#f2c14e;--art-t-substrate:#ff8a65;--art-t-board:#a88bff;--art-t-bump:#c6cfdf;--art-t-other:#9aa6c0;--art-t-ink:#0b1220;
  /* 文章說明圖調色盤（Andy 10-16：「圖表色彩需要豐富點且多樣，不要太單一」）：只給這一頁的區塊用，全站其他圖不吃這一組。
     ⚠ 10-17 起 ECharts 圖表不吃這一組（改用網站 --cat-*，Andy：「圖表風格需要 Follow 我網頁內的風格」），只剩數字卡／關係圖／流程圖等說明圖。
     刻意避開紅、綠（紅漲綠跌保留給漲跌）與標註用的金色（--art-hl）；彩度壓在不刺眼的範圍。深淺主題各一組，淺色每色都 ≥ 3:1。 */
  --art-p1:#5b9cff;--art-p2:#2ec4b6;--art-p3:#a88bff;--art-p4:#ff8a65;--art-p5:#ec74b5;--art-p6:#d39b5b;--art-p7:#4cc3ef;
  --art-tn-neutral:#8e9bb8;--art-tn-accent:#5b9cff;--art-tn-warn:#f2a93b;--art-tn-good:#2ec4b6}
:root[data-theme="light"]{--art-pre:#2563c9;--art-post:#b83a7f;--art-news:#b45309;--art-intro:#0f766e;--art-know:#7e22ce;--art-hl:#a36d00;
  --art-t-chip:#2f5fb3;--art-t-mem:#0f7d72;--art-t-interposer:#946200;--art-t-substrate:#c0461e;--art-t-board:#6d4bd1;--art-t-bump:#6b7385;--art-t-other:#5d6b88;--art-t-ink:#ffffff;
  --art-p1:#2563c9;--art-p2:#0e8a74;--art-p3:#6e44d6;--art-p4:#c9502b;--art-p5:#b83a7f;--art-p6:#8a5a1e;--art-p7:#0f7fa8;
  --art-tn-neutral:#5d6b88;--art-tn-accent:#2563c9;--art-tn-warn:#a86400;--art-tn-good:#0e8a74}
.pc1{--pc:var(--art-p1)}.pc2{--pc:var(--art-p2)}.pc3{--pc:var(--art-p3)}.pc4{--pc:var(--art-p4)}.pc5{--pc:var(--art-p5)}.pc6{--pc:var(--art-p6)}.pc7{--pc:var(--art-p7)}
.k-all{--k:var(--art-all)}.k-premarket{--k:var(--art-pre)}.k-postmarket{--k:var(--art-post)}.k-news{--k:var(--art-news)}.k-intro{--k:var(--art-intro)}.k-know{--k:var(--art-know)}
.artic{flex:none;display:block}
.artlg{flex:none;display:inline-flex;align-items:center;justify-content:center;width:var(--lg);height:var(--lg);vertical-align:middle}.artlg img{width:100%;height:100%;object-fit:contain;display:block}.artlg .lgd{display:none}:root:not([data-theme="light"]) .artlg .lgl{display:none}:root:not([data-theme="light"]) .artlg .lgd{display:block}
/* 10-26 盤前消息：每天一張卡（5 則、依分類色塊、可點連結）＋「複製整包」。分類色用 --art-p*／--art-tn-*（不用紅綠，紅綠留給漲跌）。 */
#artCard #artPre{display:none}
#artCard.pre #artPre{display:block}
#artCard.pre :is(.artflt,.artmain,#artQuota){display:none!important}
/* 盤前／盤後消息的列表樣式搬到 site/m4/20261028-articles-news-align.css（10-28 對齊重做） */
#v-articles .artcard{display:flex;flex-direction:column}
@media (min-width:821px){#v-articles .artcard{min-height:calc(100vh - 110px);box-sizing:border-box}}
@media (min-width:821px){#v-articles .artcard.pre{min-height:0}}   /* 盤前消息一天只有 5 列，卡片不撐滿一屏（不留大空白） */
#v-articles .artcard h3{display:flex;align-items:baseline;gap:var(--sp-2);flex-wrap:wrap}
#v-articles .artcard h3 small{font-size:var(--fs-sm);color:var(--ink-3);font-weight:400}
#artCats{display:grid;grid-template-columns:repeat(var(--n,6),minmax(0,1fr));align-items:end;margin-top:var(--sp-2)}
/* 10-27 管理者的「眼睛」：放在每個分頁標籤裡面的最右側（Andy 紅框位置），一般人與會員整顆 hidden。
   標籤右邊留位置（.adm）才不會壓到標題與數量；眼睛垂直置中、點擊區 ≥24px，圖示 16px。 */
#artCats>button{position:relative}
#artCats.adm>button{padding-right:30px}
.arteye[hidden]{display:none}
/* 11-26 上中下游分類鈕：單選膠囊；手機一列橫向拖 */
.artstage{display:flex;flex-wrap:wrap;gap:6px;margin:var(--sp-2) 0}
/* 12-01 科技透明圈「影片｜文章」切換（兩格等寬的分段鈕，選中用頻道金色；手機同樣一排兩格） */
.artkind{display:inline-flex;width:max-content;max-width:100%;align-self:flex-start;gap:0;margin:var(--sp-2) 0 0;border:1px solid var(--line-2);border-radius:10px;overflow:hidden}
.artkind[hidden]{display:none}
/* 12-02 文章先拿掉：同一個位置改放科技透明圈 LOGO＋IG 連結 */
.artcard>.row>.tcigh{display:none}
.artstage .tcigl{display:inline-flex;align-items:center;gap:6px;height:30px;box-sizing:border-box;margin-left:auto;padding:0 12px 0 5px;border:1px solid var(--line-2);border-radius:999px;background:var(--panel);color:var(--ink-1,var(--ink));text-decoration:none;white-space:nowrap;flex:none;font-size:var(--fs-sm)}
.artstage .tcigl:hover{border-color:#e3b341}
.artstage .tcigl .artlg{border-radius:50%;overflow:hidden}
.artstage .tcigt{display:inline-flex;align-items:baseline;gap:5px}
.artstage .tcigt b{font-weight:700}
.artstage .tcigt small{font-size:inherit;color:var(--ink-2)}
.artkind button{font:inherit;font-size:var(--fs-md,14px);height:34px;min-width:96px;padding:0 16px;border:0;background:var(--panel);color:var(--ink-2);cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px}
.artkind button+button{border-left:1px solid var(--line-2)}
.artkind button em{font-style:normal;font-size:var(--fs-sm);opacity:.75}
.artkind button.on{background:color-mix(in srgb,#e3b341 18%,transparent);color:var(--ink-1,var(--ink));font-weight:700;box-shadow:inset 0 -2px 0 #e3b341}
:root[data-theme="light"] .artkind button.on{background:color-mix(in srgb,#8a6100 12%,transparent);box-shadow:inset 0 -2px 0 #8a6100}
@media (max-width:640px){.artkind{display:flex;width:100%}.artkind[hidden]{display:none}.artkind button{flex:1;min-width:0}}
.artstage button{font:inherit;font-size:var(--fs-sm);height:30px;padding:0 12px;border-radius:999px;border:1px solid var(--line-2);background:var(--panel);color:var(--ink-2);cursor:pointer;white-space:nowrap;flex:none}
.artstage button.on{border-color:var(--t4-accent-solid,var(--cyan));color:var(--t4-accent-solid,var(--cyan));font-weight:700;background:color-mix(in srgb,var(--t4-accent-solid,var(--cyan)) 12%,transparent)}
@media (max-width:640px){.artstage{flex-wrap:nowrap;overflow-x:auto;-webkit-overflow-scrolling:touch;touch-action:pan-x;scrollbar-width:none}.artstage::-webkit-scrollbar{display:none}}
/* 11-26 單篇隱藏眼睛（站主限定）＋隱藏中的卡片變灰 */
.artceye{display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;border-radius:999px;color:var(--k,var(--ink-2));cursor:pointer;flex:none;margin-left:auto}
.artceye:hover{background:color-mix(in srgb,var(--k,var(--cyan)) 22%,transparent)}
.artceye.off{color:var(--ink-3)}
.artceye svg{width:16px;height:16px}
.artc.hidd{opacity:.55;filter:grayscale(1)}
.artc .artst{align-self:flex-start;font-size:var(--fs-min);padding:1px 8px;border-radius:999px;border:1px dashed var(--ink-3);color:var(--ink-2)}
.artstg>.artsech{display:flex;align-items:center;gap:8px;width:100%;background:none;border:0;padding:6px 0;color:var(--ink);font:inherit;font-weight:700;cursor:pointer;text-align:left}
.artstg>.artsech em{font-style:normal;font-weight:400;color:var(--ink-3);font-size:var(--fs-sm)}
.artstg>.artsech .chev{width:1em;color:var(--ink-3)}
.artstg.s-pend>.artsech{color:var(--ink-2)}
.artc.hidd .tt{text-decoration:line-through}
#artPost.arthidd .artttl{opacity:.55;text-decoration:line-through}
.artmeta .artceye{margin-left:0}
/* 11-26 站主逐時觀看（C 款直條） */
.arthrls{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:4px}
.arthrls button{display:flex;align-items:center;gap:8px;width:100%;min-height:36px;padding:4px 10px;border:1px solid var(--line);border-radius:8px;background:var(--panel);color:var(--ink);font:inherit;text-align:left;cursor:pointer}
.arthrls button .t{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.arthrls button em{font-style:normal;font-family:var(--mono);color:var(--ink-2);flex:none}
.arthrls button[aria-expanded=true]{border-color:var(--cat-1,#22d3ee)}
.arthr{margin:var(--sp-2) 0 var(--sp-3);border:1px solid var(--line);border-radius:var(--r,12px);background:var(--panel-2);padding:var(--sp-3)}
.arthr h5{margin:0 0 6px;font-size:var(--fs-sm);font-weight:700;color:var(--ink-2)}
.arthr h5 small{margin-left:8px;font-weight:400;color:var(--ink-3);font-size:var(--fs-min)}
.arthr svg{display:block;width:100%;height:150px}
.arthr .bar{fill:url(#artHrG)}
.arthr .bar:hover{fill:var(--cat-1,#22d3ee);stroke:var(--ink);stroke-width:2}
.arthr .gl{stroke:var(--line);stroke-opacity:.5}
.arthr .sep{stroke:var(--line);stroke-opacity:.25}
.arthr .avg{stroke:var(--ink-3);stroke-dasharray:4 4}
.arthr .ax{fill:var(--ink-3);font-size:10px;font-family:var(--mono)}
.arthr .mx{fill:var(--ink);font-size:11px;font-weight:700;font-family:var(--mono)}
.arteye{position:absolute;right:4px;top:50%;transform:translateY(-50%);display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;border-radius:999px;color:var(--k,var(--ink-2));cursor:pointer}
.arteye:hover{background:color-mix(in srgb,var(--k,var(--cyan)) 22%,transparent)}
.arteye.off{color:var(--ink-3)}
.arteye svg{flex:none;width:16px;height:16px}
#artCats>button[hidden]{display:none!important}
#artCats>button.hid{opacity:.45}
#artCats>button.hid span{text-decoration:line-through}
#artCats>button{min-width:0;overflow:hidden;text-overflow:ellipsis;gap:6px}
#artCats>button .artic{color:var(--k)}
#artCats>button.on{color:var(--k);box-shadow:inset 0 3px 0 var(--k)}
#artCats>button.on em{color:var(--k)}
#artCats>button:hover{border-color:var(--k)}
#v-articles .nbbody{flex:1 1 auto;display:flex;flex-direction:column}
.artflt{display:flex;flex-wrap:wrap;align-items:center;gap:var(--sp-2) var(--sp-3);margin:var(--sp-2) 0 var(--sp-3)}
.artflt input{height:32px;box-sizing:border-box;background:var(--panel);color:var(--ink);border:1px solid var(--line-2);border-radius:var(--r-sm,8px);padding:0 10px;font:inherit;font-size:var(--fs-sm)}
.artflt input[type=search]{flex:1 1 220px;min-width:0}
.artflt input[type=date]{width:150px;font-family:var(--mono);font-variant-numeric:tabular-nums}
.artflt input.chg{border-color:var(--amber)}
.artflt label{display:inline-flex;align-items:center;gap:6px;font-size:var(--fs-sm);color:var(--ink-2);white-space:nowrap}
.artflt #artGrp{--ms-w:12em}
.artflt #artGrp[hidden]{display:none}
.artflt .cnt{margin-left:auto;font-size:var(--fs-sm);color:var(--ink-2);white-space:nowrap;display:inline-flex;align-items:center;gap:var(--sp-2)}
.artflt .cnt b{font-family:var(--mono);font-variant-numeric:tabular-nums;color:var(--ink)}
.artflt .cnt .rg{font-family:var(--mono);font-variant-numeric:tabular-nums;font-size:var(--fs-min);color:var(--ink-3);padding:1px 8px;border:1px solid var(--line);border-radius:999px}
.artmain{flex:1 1 auto;display:grid;grid-template-columns:minmax(0,1fr);gap:var(--sp-4);align-items:start}
/* 11-26 Andy：「旁邊這邊拿掉」→ 右側快速瀏覽側欄（分類篇數／熱門族群／最近更新）對所有人（含站主）都不畫，卡片格線吃滿整列 */
/* 卡片一律同寬同高（Andy 10-16：「這邊的大小需要一致」）：格線決定寬、固定高度決定高，內容過長一律截斷（標題 2 行、副標 1 行、摘要 3 行、族群 1 行） */
.artlist,.artgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));grid-auto-rows:var(--art-card-h,236px);gap:var(--gap-card,12px);align-items:stretch;align-content:start}
/* 10-17 Andy：「這邊不同類型需要線條隔開」→ 全部文章依類型分段，段與段之間一條分隔線＋類型名稱 */
.artlist.grouped{display:block}
.artgrid[hidden]{display:none}   /* 12-03 修收合：.artgrid 是 display:grid，會蓋掉 hidden 屬性，標頭收起了卡片卻還在 */
.artsec+.artsec{margin-top:18px;padding-top:14px;border-top:2px solid var(--line-2)}
.artsech{display:flex;align-items:center;gap:8px;margin:0 0 10px;font-size:15px;font-weight:700;color:var(--ink)}
.artsech em{font-style:normal;font-weight:400;font-size:12.5px;color:var(--ink-2)}
.artsec.k-news .artsech svg{color:var(--amber,#e08a2e)}.artsec.k-intro .artsech svg{color:var(--teal,#14a39a)}.artsec.k-know .artsech svg{color:var(--violet,#8b5cf6)}
.artc{position:relative;display:flex;flex-direction:column;gap:6px;min-width:0;height:100%;box-sizing:border-box;padding:var(--sp-3) var(--sp-4) var(--sp-3) calc(var(--sp-4) + 4px);
  border:1px solid var(--line);border-radius:var(--r,12px);overflow:hidden;
  background:linear-gradient(135deg,color-mix(in srgb,var(--k) 8%,var(--panel)) 0%,var(--panel) 55%);color:var(--ink);text-decoration:none;transition:border-color .15s,transform .15s}
.artc::before{content:"";position:absolute;left:0;top:0;bottom:0;width:4px;background:var(--k)}
.artc .wm{position:absolute;right:-10px;bottom:-12px;color:var(--k);opacity:.08;pointer-events:none}
.artc:hover,.artc:focus-visible{border-color:var(--k);transform:translateY(-1px)}
.artc .r1{display:flex;align-items:center;gap:var(--sp-2);font-size:var(--fs-min);color:var(--ink-3);white-space:nowrap}
.artc .r1 .d{font-family:var(--mono);font-variant-numeric:tabular-nums;color:var(--ink-2)}
.artc .r1 .rm{margin-left:auto;overflow:hidden;text-overflow:ellipsis}
.artc .tt{font-size:var(--fs-h3);font-weight:600;line-height:1.45;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.artc .st{font-size:var(--fs-sm);color:var(--ink-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.artc .sm{font-size:var(--fs-sm);color:var(--ink-3);line-height:1.6;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
/* 卡片最底一列：左邊族群膠囊（只留一行，放不下的藏起來）、右邊點閱數（不被族群擠掉） */
.artc .fr{margin-top:auto;display:flex;align-items:center;gap:var(--sp-2);min-width:0;flex:none}
.artc .ft{flex:1 1 auto;display:flex;gap:6px;flex-wrap:wrap;overflow:hidden;min-width:0;height:22px}
.artc .fr .artvw{font-size:var(--fs-min)}
.artc .tt,.artc .st,.artc .r1{flex:none}
.artc .sm{flex:0 1 auto;min-height:0}
/* 點閱次數（眼睛圖示＋N 次）：只有 API 有回數字才出現，失敗就整個不畫（不顯示 0） */
.artvw{display:inline-flex;align-items:center;gap:3px;font-family:var(--mono);font-variant-numeric:tabular-nums;color:var(--ink-2);white-space:nowrap;flex:none}
.artvw[hidden]{display:none}
.artvw svg{flex:none;color:var(--ink-3)}
.artc .ft .artgp{max-width:100%;overflow:hidden;text-overflow:ellipsis;box-sizing:border-box}
.arttags{display:flex;gap:6px;flex-wrap:nowrap;overflow:hidden;min-width:0}
.arttags span,.artgp{flex:none;font-size:var(--fs-min);color:var(--ink-2);background:var(--panel-3);border:1px solid var(--line);border-radius:999px;padding:1px 8px;white-space:nowrap}
.artgp{color:var(--ink);border-color:color-mix(in srgb,var(--k,var(--cyan)) 45%,var(--line))}
.artgp::before{content:"";display:inline-block;width:6px;height:6px;border-radius:50%;background:var(--k,var(--cyan));margin-right:5px;vertical-align:1px}
.artbadge{display:inline-flex;align-items:center;gap:4px;flex:none;font-size:var(--fs-min);font-weight:600;padding:1px 8px 1px 6px;border-radius:999px;color:var(--k);
  border:1px solid color-mix(in srgb,var(--k) 60%,transparent);background:color-mix(in srgb,var(--k) 12%,transparent);white-space:nowrap}
.artempty{grid-column:1/-1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:var(--sp-3);min-height:max(300px,calc(100vh - 420px));
  box-sizing:border-box;padding:28px 12px;text-align:center;color:var(--ink-2);font-size:var(--fs-body);border:1px dashed var(--line-2);border-radius:var(--r,12px)}
.artempty .artic{color:var(--ink-3)}
.artfoot{margin:var(--sp-3) 0 0;font-size:var(--fs-min);color:var(--ink-3)}
/* ⚠ 側欄用 div 不用 aside：全站 aside 規則是今日事件抽屜（position:fixed 貼右邊），用 aside 會整塊飛到畫面外。
   寬螢幕右側「快速瀏覽」：各分類篇數（受篩選影響）、熱門族群（點了就篩）、最近更新 */
.artside{display:none}
.artmain.noside{grid-template-columns:minmax(0,1fr)!important}.artmain.noside .artside{display:none!important}
@media (min-width:1280px){.artside{display:flex;flex-direction:column;gap:var(--sp-3);position:sticky;top:var(--sp-3)}}
.artside section{border:1px solid var(--line);border-radius:var(--r,12px);background:var(--panel-2);padding:var(--sp-3)}
.artside h5{margin:0 0 var(--sp-2);font-size:var(--fs-sm);font-weight:700;color:var(--ink-2)}
.artside .cr{display:grid;grid-template-columns:20px minmax(0,1fr) 2.5em;align-items:center;gap:6px;width:100%;padding:5px 4px;border:0;border-radius:var(--r-sm,8px);background:none;color:var(--ink);font:inherit;font-size:var(--fs-sm);cursor:pointer;text-align:left}
.artside .cr:hover,.artside .cr.on{background:color-mix(in srgb,var(--k) 12%,transparent)}
.artside .cr .artic{color:var(--k)}
.artside .cr .bar{grid-column:2/4;height:4px;border-radius:2px;background:var(--panel-3);overflow:hidden}
.artside .cr .bar i{display:block;height:100%;background:var(--k);border-radius:2px}
.artside .cr b{font-family:var(--mono);font-variant-numeric:tabular-nums;text-align:right}
.artside .gps{display:flex;flex-wrap:wrap;gap:6px}
.artside .gps button{font:inherit;font-size:var(--fs-min);height:26px;padding:0 9px;border-radius:999px;border:1px solid var(--line-2);background:var(--panel);color:var(--ink-2);cursor:pointer;white-space:nowrap}
.artside .gps button em{font-style:normal;font-family:var(--mono);color:var(--ink-3);margin-left:4px}
.artside .gps button.on{border-color:var(--t4-accent-solid,var(--cyan));color:var(--t4-accent-solid,var(--cyan));font-weight:700}
.artside .rc a{display:grid;grid-template-columns:auto minmax(0,1fr);gap:2px 8px;padding:6px 2px;border-top:1px solid var(--line);color:var(--ink);text-decoration:none;font-size:var(--fs-sm)}
.artside .rc a:first-of-type{border-top:0}
.artside .rc a .artic{color:var(--k);margin-top:2px}
.artside .rc a span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.artside .rc a small{grid-column:2;font-family:var(--mono);font-size:var(--fs-min);color:var(--ink-3)}
.artside .rc a:hover span{color:var(--k)}
/* ---- 單篇 ---- */
/* 單篇：內容欄填滿主欄（扣掉右側目錄），不再限 1240 置中（Andy 10-16：「版面需要調整適當大小，左右側還有空白處」）。
   寬螢幕行寬變長，用字級跟著放大（15.5 → 最多 18px）維持每行字數好讀，不用限寬留白。 */
.artpage{display:grid;grid-template-columns:minmax(0,1fr);gap:var(--sp-4);align-items:start}
@media (min-width:1280px){.artpage{grid-template-columns:minmax(0,1fr) 250px}}
.artpost{min-width:0}
.artback{display:inline-flex;align-items:center;gap:6px;height:32px;padding:0 12px;margin-bottom:var(--sp-2);border:1px solid var(--line-2);border-radius:var(--r-sm,8px);background:var(--panel-3);color:var(--ink);font:inherit;font-size:var(--fs-sm);cursor:pointer}
.artback:hover{border-color:var(--k,var(--cyan));color:var(--k,var(--cyan))}
.artcrumb{display:flex;align-items:center;gap:6px;font-size:var(--fs-sm);color:var(--ink-3);margin-bottom:var(--sp-3);white-space:nowrap;overflow:hidden}
.artcrumb a{color:var(--cyan);text-decoration:none;display:inline-flex;align-items:center;gap:4px}
.artcrumb a.kc{color:var(--k)}
.artcrumb a:hover{text-decoration:underline}
.artcrumb .cur{color:var(--ink-2);overflow:hidden;text-overflow:ellipsis}
.artpost h2.artttl{margin:var(--sp-2) 0 6px;font-size:21px;line-height:1.4;font-weight:700}
.artpost .artsub{margin:0 0 var(--sp-3);font-size:14.5px;color:var(--ink-2);line-height:1.6}
.artmeta{display:flex;flex-wrap:wrap;align-items:center;gap:var(--sp-2) var(--sp-3);font-size:var(--fs-sm);color:var(--ink-2)}
.artmeta .mono{font-family:var(--mono);font-variant-numeric:tabular-nums}
.artpost .arttags{flex-wrap:wrap;margin:var(--sp-3) 0}
.artgps{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:0 0 var(--sp-3)}
.artgps .lb{font-size:var(--fs-sm);color:var(--ink-3)}
.artgps button.artgp{font:inherit;font-size:var(--fs-min);cursor:pointer;height:24px}
.artgps button.artgp:hover{border-color:var(--k)}
.artlead{margin:var(--sp-3) 0;padding:var(--sp-3) var(--sp-4);border-left:3px solid var(--k,var(--cyan));background:var(--panel-3);border-radius:0 var(--r-sm,8px) var(--r-sm,8px) 0;
  font-size:14.5px;line-height:1.75;color:var(--ink)}
/* 2026-10-16 Andy：「精選文章字體有點大 調整一下」—— 內文 15px（原本寬螢幕放大到 16～18px）、標題 21px、小標 16px */
.artbody{font-size:15px;line-height:1.8;color:var(--ink)}
.artbody h4{margin:var(--sp-5) 0 var(--sp-2);font-size:16px;line-height:1.4;font-weight:700;display:flex;align-items:center;gap:var(--sp-2);scroll-margin-top:16px}
.artbody h4::before{content:"";flex:none;width:4px;height:16px;border-radius:2px;background:var(--k,var(--cyan))}
.artbody p{margin:0 0 var(--sp-3)}
.artbody ul{margin:0 0 var(--sp-3);padding-left:1.4em}
.artbody li{margin:4px 0}
.artbody figure.artfig{position:relative}.artbody figcaption:has(>.figcp){display:flex;justify-content:space-between;align-items:flex-start;gap:10px}.artbody figcaption>.figcp{position:static;flex:none;margin-left:auto}.artbody .figcp{position:absolute;top:0;right:0;z-index:6;border:1px solid var(--line-2);background:var(--panel);color:var(--ink);border-radius:8px;padding:4px 10px;font-size:12.5px;cursor:pointer}.artbody .figcp:hover{background:var(--row-hover)}
.artbody .artvid{margin:var(--sp-4) auto;width:100%}   /* 10-17 Andy：「影片置中，並且可以的話讓他填滿左右寬度」→ 拿掉 760 上限，吃滿內文欄 */.artbody .artvid .avt{font-weight:700;margin-bottom:8px}
.artbody .artvid .avw{position:relative;width:100%;aspect-ratio:16/9;border-radius:var(--r-sm,8px);overflow:hidden;background:#000;border:1px solid var(--line)}
.artbody .artvid.x .avw{aspect-ratio:auto;height:min(640px,80vh);background:transparent}
.artbody .artvid iframe{position:absolute;inset:0;width:100%;height:100%;border:0}
.artbody .artvid.x iframe{position:static;height:100%}
.artbody .artvid.mp4 .avm{width:fit-content;max-width:100%;margin:0 auto;display:flex;justify-content:center;background:#000;border:1px solid var(--line);border-radius:var(--r-sm,8px);overflow:hidden}
.artbody .artvid.mp4 video{display:block;width:auto;height:auto;max-width:100%;max-height:min(70vh,640px);background:#000}
.artbody .artvid .avdl{display:inline-flex;align-items:center;min-height:36px;padding:0 14px;border:1px solid var(--accent,#3b82f6);border-radius:var(--r-sm,8px);font-weight:700;font-size:13px;color:var(--accent,#3b82f6)!important;text-decoration:none}
.artbody .artvid .avdl[hidden]{display:none!important}
.artbody .artvid.mp4 .avt{text-align:center}.artbody .artvid.mp4 .avc{justify-content:center}
.artbody .artvid .avdl.lock{border-color:var(--line);color:var(--ink-2)!important;cursor:pointer}
.artbody .artvid .avc{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-top:6px;font-size:12.5px;color:var(--ink-2)}.artbody .artvid .avc a{color:var(--accent,#3b82f6);text-decoration:none}
/* 10-19 稽核 #11：文章內嵌站內 3D／2.5D 剖析圖（scene 區塊）。外框跟其他圖卡同一組 token；捲到才載入，載入前是一塊固定高度的骨架（不跳版）。 */
.artbody .artscene{margin:var(--sp-4) 0;padding:var(--sp-3);border:1px solid var(--line);border-radius:var(--r-md,10px);background:var(--panel-2,var(--panel));min-width:0}
.artscene .asc{display:flex;align-items:center;gap:8px;margin-bottom:8px;font-size:15px;line-height:1.4}
.artscene .asc .asb{flex:none;font-size:var(--fs-min);font-weight:600;color:var(--k,var(--cyan));border:1px solid color-mix(in srgb,var(--k,var(--cyan)) 50%,transparent);border-radius:999px;padding:1px 8px}
.artscene .asw{position:relative;min-width:0;min-height:220px}
.artscene[data-st="ready"] .asw{min-height:0}
.artscene .ash,.artscene .asx{display:flex;align-items:center;justify-content:center;flex-direction:column;gap:6px;min-height:220px;border:1px dashed var(--line-2);border-radius:var(--r-sm,8px);color:var(--ink-3);font-size:var(--fs-sm);text-align:center;padding:var(--sp-3)}
.artscene .asx{color:var(--ink-2)}
.artscene .asx a,.artscene .asf a{color:var(--cyan);text-decoration:none;white-space:nowrap}
.artscene .asx a:hover,.artscene .asf a:hover{text-decoration:underline}
.artscene .asw>.dgwrap{margin:0}
.artscene .asw>.dg3d{position:relative;min-width:0}
/* 10-19：3D 的說明卡排在畫布底下（three3d.js mount 的 below 參數）—— 桌機兩欄、手機一欄；說明文字最多兩行，卡片不比畫布寬 */
.artscene .dg3d .dgstage-b{grid-template-columns:repeat(2,minmax(0,1fr));padding:8px 0 0}
.artscene .dg3d .lbl3d.below{min-width:0;max-width:100%;overflow-wrap:anywhere}
.artscene .dg3d .lbl3d.below i{-webkit-line-clamp:2}
.artscene .asf{display:flex;justify-content:space-between;align-items:baseline;gap:10px;flex-wrap:wrap;margin-top:8px;font-size:13px;color:var(--ink-2);line-height:1.6}
/* 手機預覽：圖先當靜態縮圖（不吃觸控，手指照常捲頁面），點「點開互動」才放開高度與操作 */
.artscene.pv .asw{max-height:300px;overflow:hidden}
.artscene.pv .asw>*:not(.asov){pointer-events:none}
.artscene .asov{position:absolute;inset:0;z-index:5;display:flex;align-items:flex-end;justify-content:center;padding-bottom:14px;border:0;cursor:pointer;
  background:linear-gradient(to bottom,transparent 55%,color-mix(in srgb,var(--panel-2,var(--panel)) 92%,transparent));touch-action:pan-y}
.artscene .asov span{display:inline-flex;align-items:center;gap:6px;height:36px;padding:0 16px;border-radius:999px;background:var(--k,var(--cyan));color:#fff;font:inherit;font-size:14px;font-weight:600;box-shadow:0 2px 8px rgba(0,0,0,.25)}
/* 10-19 稽核 #10：副標／族群／標籤／摘要包成一組；桌機照舊攤開（切換鈕不顯示），手機預設收起（見下面 ≤640 那段） */
.arthdt{display:none}
.artbody .alead{font-size:17px;line-height:1.75;font-weight:700;margin:0 0 var(--sp-3)}
.artbody .at{font-weight:700;font-size:14px;color:var(--k,var(--cyan));margin-bottom:8px}
.artbody .asum,.artbody .aterm{margin:var(--sp-4) 0;padding:var(--sp-3) var(--sp-4);border:1px solid var(--line);border-radius:var(--r-md,10px);background:var(--panel-2,var(--panel))}
.artbody .asum ol{margin:0;padding-left:1.4em}.artbody .asum li{margin:8px 0}
.artbody .aterm dl{margin:0}.artbody .aterm dt{font-weight:700;margin-top:10px}.artbody .aterm dt:first-child{margin-top:0}.artbody .aterm dd{margin:2px 0 0;color:var(--ink-2)}
.artbody .arel{margin:var(--sp-5) 0 var(--sp-3)}.artbody .arel a{display:block;margin:8px 0;padding:10px 14px;border:1px solid var(--line);border-radius:var(--r-sm,8px);text-decoration:none;color:var(--ink)}
.artbody .arel a:hover{background:var(--row-hover)}.artbody .arel a b{display:block}.artbody .arel a span{display:block;margin-top:2px;font-size:13px;color:var(--ink-2)}
.artbody .acover{margin:var(--sp-4) 0;text-align:center}.artbody .acover img{display:block;margin:0 auto 8px;max-width:100%;max-height:min(70vh,640px);width:auto;height:auto;border:1px solid var(--line);border-radius:var(--r-sm,8px)}
.artbody .acover .acdl{display:inline-flex;align-items:center;min-height:36px;padding:0 14px;border:1px solid var(--accent,#3b82f6);border-radius:var(--r-sm,8px);font-weight:700;font-size:13px;color:var(--accent,#3b82f6)!important;text-decoration:none}
.artbody .acover figcaption{font-size:12.5px;color:var(--ink-2);margin-bottom:6px}
.artbody .callout{margin:var(--sp-4) 0;padding:var(--sp-3) var(--sp-4);border:1px solid color-mix(in srgb,var(--amber) 55%,transparent);border-radius:var(--r-sm,8px);
  background:color-mix(in srgb,var(--amber) 9%,var(--panel));font-weight:600}
.artbody .tbw{overflow-x:auto;margin:var(--sp-3) 0 var(--sp-4);border:1px solid var(--line);border-radius:var(--r-sm,8px)}
.artbody table{width:100%;border-collapse:collapse;font-size:13.5px;line-height:1.5}
.artbody th,.artbody td{padding:7px 10px;border-bottom:1px solid var(--line);text-align:left;vertical-align:top}
.artbody th{white-space:nowrap}
.artbody td:first-child{white-space:nowrap;font-weight:600}   /* 第一欄多半是項目名：一行；其餘欄是說明句，讓它換行（不然整張表要左右捲）*/
.artbody th{font-size:var(--fs-min);font-weight:600;color:var(--ink-2);background:var(--panel-3)}
.artbody tr:last-child td{border-bottom:0}
.artstk{margin:var(--sp-4) 0}
.artstk .lbl{font-size:var(--fs-sm);font-weight:700;color:var(--ink-2);margin-bottom:var(--sp-2)}
.artstk .g{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:var(--sp-2)}
.artstk.neo .g{grid-template-columns:repeat(auto-fill,minmax(230px,1fr));align-items:stretch}
.artstk.neo .g>a,.artstk.neo .g>.sc{display:flex;flex-direction:column;gap:4px;min-width:0;height:100%;box-sizing:border-box;padding:var(--sp-2) var(--sp-3);border:1px solid var(--line);border-radius:var(--r-sm,8px);background:var(--panel);color:var(--ink);text-decoration:none;line-height:1.5}
.artstk.neo .g>a:hover{border-color:var(--cyan)}
.artstk.neo .h{display:flex;gap:10px;align-items:center;min-width:0}
.artstk.neo .lg{flex:none;display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;height:28px;min-width:28px;max-width:76px;padding:2px 5px;border-radius:6px;background:#fff;box-shadow:0 0 0 1px rgba(128,128,128,.28);font-style:normal}
.artstk.neo .lg img{height:100%;width:auto;max-width:100%;object-fit:contain;display:block}
.artstk.neo .lg.tx{width:40px;padding:0;background:var(--panel-2,var(--line));color:var(--ink-2);font-size:12px;font-weight:700;letter-spacing:.5px}
.artstk.neo .t{display:flex;flex-direction:column;min-width:0}
.artstk.neo .t b{font-family:var(--mono);font-variant-numeric:tabular-nums;color:var(--cyan);font-size:var(--fs-sm);white-space:nowrap}
.artstk.neo .t b em{font-style:normal;font-family:inherit;color:var(--ink-3);font-weight:500}
.artstk.neo .t span{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.artstk.neo .bz{font-size:var(--fs-sm);color:var(--ink);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.artstk.neo .w{font-size:var(--fs-sm);color:var(--ink-3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:block}
/* 11-23 精簡剖析圖（scene size:'s'）：畫布矮一點、說明卡 3 欄小一號、預設只露前 6 張 */
.artscene.s .asw{min-height:160px}
.artscene.s .ash,.artscene.s .asx{min-height:160px}
.artscene.s .dg3d .dgstage-b{grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;padding:6px 0 0}
.artscene.s .dg3d .lbl3d.below{padding:6px 8px;font-size:12px}
.artscene.s .dg3d .lbl3d.below b{font-size:12.5px}
.artscene.s .dg3d .lbl3d.below small,.artscene.s .dg3d .lbl3d.below .chips3d{display:none!important}
.artscene.s .dg3d .lbl3d.below i{font-size:11.5px;-webkit-line-clamp:1;line-clamp:1;display:-webkit-box;-webkit-box-orient:vertical;overflow:hidden}
.artscene.s:not(.all) .dg3d .dgstage-b>*:nth-child(n+7){display:none!important}
.artscene .asmore{display:none;margin:6px auto 0;min-height:32px;padding:0 14px;border:1px solid var(--line-2,var(--line));border-radius:999px;background:var(--panel);color:var(--ink-2);font:inherit;font-size:12.5px;cursor:pointer}
.artscene.s[data-more="1"] .asmore{display:block}
.artstk a{display:flex;flex-direction:column;gap:2px;min-width:0;padding:var(--sp-2) var(--sp-3);border:1px solid var(--line);border-radius:var(--r-sm,8px);background:var(--panel);
  color:var(--ink);text-decoration:none;line-height:1.5}
.artstk a:hover{border-color:var(--cyan)}
.artstk a .h{display:flex;gap:8px;align-items:baseline;white-space:nowrap;overflow:hidden}
.artstk a .h .lg{flex:none;align-self:center;display:inline-flex;align-items:center;justify-content:center;width:68px;height:30px;padding:2px 4px;border-radius:6px;background:#fff;box-shadow:0 0 0 1px rgba(128,128,128,.28)}
.artstk a .h .lg.e{background:none;box-shadow:none}
.artstk a .h .lg img{max-width:100%;max-height:100%;width:auto;height:auto;object-fit:contain;display:block}
.artstk a .h b{font-family:var(--mono);font-variant-numeric:tabular-nums;color:var(--cyan)}
.artstk a .h span{font-weight:600;overflow:hidden;text-overflow:ellipsis}
.artstk a .w{font-size:var(--fs-sm);color:var(--ink-2);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
/* ---- 圖類區塊共用外框（figure）：標題一行、圖、底部一行小字（說明＋資料來源） ---- */
.artfig{margin:var(--sp-4) 0;padding:var(--sp-3) var(--sp-4);border:1px solid var(--line);border-radius:var(--r,12px);background-color:var(--panel-2);font-size:var(--fs-body);line-height:1.5}
/* 圖類區塊自己也帶一層浮水印（protect.js 的 --tw-wm；整頁那層被卡片底色蓋住時仍看得到） */
.artfig,.artkpi .akc{background-image:var(--tw-wm,none);background-repeat:repeat;background-size:260px 170px}
.artfig .fh{display:flex;align-items:center;gap:var(--sp-2);margin:0 0 var(--sp-2);font-size:var(--fs-h3);font-weight:600;color:var(--ink)}
.artfig .fh::before{content:"";flex:none;width:4px;height:14px;border-radius:2px;background:var(--k,var(--cyan))}
.artfig .fn2{margin:var(--sp-2) 0 0;font-size:var(--fs-min);color:var(--ink-3);line-height:1.6}
.artfig .fn2 span+span::before{content:"　"}
.artfig .mk{margin:var(--sp-2) 0 0;display:flex;flex-wrap:wrap;gap:6px 12px;font-size:var(--fs-sm);color:var(--ink-2)}
.artfig .mk span::before{content:"◆";color:var(--amber,var(--art-hl));margin-right:4px}
.artchart .cv{width:100%;height:300px}
/* kpi 數字卡 */
.artkpi{display:grid;grid-template-columns:repeat(var(--n,3),minmax(0,1fr));gap:var(--sp-2);margin:var(--sp-4) 0}
.artkpi .akc{position:relative;overflow:hidden;min-width:0;padding:var(--sp-3);border:1px solid var(--line);border-radius:var(--r,12px);background-color:color-mix(in srgb,var(--pc,var(--cyan)) 7%,var(--panel-2));text-align:center;display:flex;flex-direction:column;gap:4px;justify-content:center}
.artkpi .akc::before{content:"";position:absolute;left:0;top:0;bottom:0;width:4px;background:var(--pc,var(--cyan))}
.artkpi .akl{color:color-mix(in srgb,var(--pc,var(--ink-2)) 55%,var(--ink-2))!important}
.artkpi .akl{font-size:var(--fs-sm);color:var(--ink-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.artkpi .akv{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.artkpi .akv b{font-family:var(--mono);font-variant-numeric:tabular-nums;font-size:24px;font-weight:700;color:var(--ink);line-height:1.15}
.artkpi .akv small{font-size:var(--fs-sm);color:var(--ink-2);margin-left:4px}
.artkpi .akd{font-size:var(--fs-sm);font-family:var(--mono);font-variant-numeric:tabular-nums;font-weight:700}
.artkpi .akd.up{color:var(--rise)}.artkpi .akd.dn{color:var(--fall)}
.artkpi .akd span,.artkpi .akn{font-family:inherit;font-weight:400;color:var(--ink-3);font-size:var(--fs-min)}
.artkpi .akd span{margin-left:4px;font-family:"Noto Sans TC",system-ui,sans-serif}
/* flow 產業關係圖：欄由左到右、節點卡片在 SVG 線上面（卡片實心底，線從卡片後面穿過也不會壓到字） */
.artflow .fl{position:relative;display:grid;grid-template-columns:repeat(var(--cols,3),minmax(0,1fr));column-gap:48px;row-gap:28px;padding:4px 0}
.artflow svg.fe{position:absolute;left:0;top:0;width:100%;height:100%;overflow:visible;pointer-events:none;z-index:0}
.artflow .fe g path{fill:none;stroke:var(--ink-3);stroke-width:1.5;opacity:.7;transition:opacity .12s,stroke .12s}
.artflow .fe g polygon{fill:var(--ink-3);opacity:.8}
.artflow .fl.hov .fe g{opacity:.15}
.artflow .fl.hov .fe g.on{opacity:1}
.artflow .fl.hov .fe g.on path{stroke:var(--k,var(--cyan));stroke-width:2.2;opacity:1}
.artflow .fl.hov .fe g.on polygon{fill:var(--k,var(--cyan))}
.artflow .fcol{position:relative;z-index:1;display:flex;flex-direction:column;gap:10px;min-width:0}
.artflow .fch{align-self:flex-start;max-width:100%;font-size:var(--fs-min);font-weight:700;color:var(--fc);padding:2px 10px;border-radius:999px;border:1px solid color-mix(in srgb,var(--fc) 55%,transparent);
  background:color-mix(in srgb,var(--fc) 12%,var(--panel));white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.artflow .fnodes{display:flex;flex-direction:column;gap:12px;flex:1;justify-content:center}
.artflow .fnd{min-width:0;padding:8px 10px;border:1px solid color-mix(in srgb,var(--fc) 35%,var(--line-2));border-left:3px solid var(--fc);border-radius:10px;background:color-mix(in srgb,var(--fc) 9%,var(--panel));transition:border-color .12s,box-shadow .12s}
.artflow .fnd:hover{border-color:var(--fc);box-shadow:0 0 0 1px var(--fc)}
.artflow .fnd>b{display:block;font-size:var(--fs-sm);font-weight:700;color:var(--ink);line-height:1.4}
.artflow .fnd>span{display:block;font-size:var(--fs-min);color:var(--ink-2);line-height:1.5;margin-top:2px}
.artflow .fcodes{display:flex;flex-wrap:wrap;gap:4px;margin-top:6px}
.artflow .fcodes a{display:inline-flex;align-items:center;gap:3px;height:22px;padding:0 7px;border-radius:999px;border:1px solid var(--line-2);background:var(--panel-3);color:var(--ink);text-decoration:none;
  font-size:var(--fs-min);white-space:nowrap}
.artflow .fcodes a b{font-family:var(--mono);font-variant-numeric:tabular-nums;color:var(--cyan);font-weight:600}
.artflow .fcodes a:hover{border-color:var(--cyan)}
/* stack 剖面拆解圖：左邊疊層（寬度依 w、置中）、右邊引出線＋說明 */
.artstack .sk{display:flex;flex-direction:column;gap:6px}
.artstack .skr{display:grid;grid-template-columns:minmax(0,58fr) minmax(0,42fr);align-items:center;min-height:42px}
.artstack .skw{position:relative;display:flex;justify-content:center;align-items:center;height:100%;min-height:42px}
.artstack .skb{position:relative;z-index:1;display:flex;width:var(--w);height:38px;border-radius:6px;overflow:hidden;box-shadow:0 1px 0 rgba(0,0,0,.25)}
.artstack .sks{display:flex;align-items:center;justify-content:center;min-width:0;padding:0 6px;font-size:var(--fs-min);font-weight:700;color:var(--art-t-ink);
  background:linear-gradient(180deg,color-mix(in srgb,var(--tc) 100%,#fff 0%),color-mix(in srgb,var(--tc) 78%,var(--panel)));white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.artstack .sks+.sks{border-left:2px solid var(--panel-2)}
.artstack .skw i{position:absolute;left:calc(50% + var(--w) / 2);right:0;top:50%;border-top:1px dashed var(--ink-3);opacity:.8}
.artstack .skl{position:relative;padding:4px 0 4px 14px;min-width:0}
.artstack .skl::before{content:"";position:absolute;left:0;top:50%;width:7px;height:7px;margin-top:-4px;border-radius:50%;background:var(--tc)}
.artstack .skl b{display:block;font-size:var(--fs-sm);font-weight:700;color:var(--ink);line-height:1.4}
.artstack .skl span{display:block;font-size:var(--fs-min);color:var(--ink-2);line-height:1.5}
/* illus 具象插圖（2026-10-16，Andy：「有提到特定元件，需要繪圖出來，更具像化」）：左邊 2.5D 插圖（site/artillus.js 畫）、右邊說明欄；
   引線由 JS 依實際位置畫（從零件上的錨點 → 右側說明的編號）；說明是 HTML，字級固定不跟著圖縮。
   容器窄於 600px（手機）→ .cmp：圖右側一排編號圓點（引線接到編號），說明改成圖下方的編號清單。 */
.artillus .ilw{position:relative;display:grid;grid-template-columns:minmax(0,1fr) minmax(220px,32%);column-gap:44px;align-items:start}
.artillus .ild{position:relative;min-width:0;max-width:640px;justify-self:center;width:100%}
.artillus .ill{position:relative;list-style:none;margin:0;padding:0;min-width:0}
.artillus .ill li{position:absolute;left:0;right:0;top:0;margin:0;padding:2px 0 2px 30px;cursor:default;transition:opacity .15s}
.artillus .ill li em,.artillus .ilbs em{position:absolute;left:0;top:2px;width:22px;height:22px;border-radius:50%;box-sizing:border-box;border:1.5px solid var(--k,var(--cyan));
  background:var(--panel);color:var(--ink);font:700 12px/19px var(--mono);font-style:normal;text-align:center}
.artillus .ill li b{display:block;font-size:var(--fs-sm);font-weight:700;color:var(--ink);line-height:1.6}
.artillus .ill li span{display:block;font-size:var(--fs-min);color:var(--ink-2);line-height:1.5}
.artillus .ilbs{display:none}
.artillus svg.illn{position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;overflow:visible;z-index:2}
.artillus svg.illn path{fill:none;stroke:var(--ink-2);stroke-width:1;opacity:.85}
.artillus svg.illn circle{fill:var(--panel);stroke:var(--ink);stroke-width:1.4}
.artillus .ilw.hov svg.illn g:not(.on){opacity:.25}
.artillus .ilw.hov svg.illn g.on path{stroke:var(--k,var(--cyan));stroke-width:1.6;opacity:1}
.artillus .ilw.hov svg.illn g.on circle{stroke:var(--k,var(--cyan))}
.artillus .ilw.hov .ilsvg [data-part]:not(.on){opacity:.35}
.artillus .ilw.hov .ill li:not(.on){opacity:.45}
.artillus .ill li.on em,.artillus .ilbs em.on{background:var(--k,var(--cyan));color:var(--panel)}
.artillus .ilw.cmp{grid-template-columns:minmax(0,1fr);row-gap:var(--sp-3)}
.artillus .ilw.cmp .ild{padding-right:34px;box-sizing:border-box;max-width:none}
.artillus .ilw.cmp .ilbs{display:block;position:absolute;right:0;top:0;bottom:0;width:22px}
.artillus .ilw.cmp .ilbs em{position:absolute;left:0}
.artillus .ilw.cmp .ill{display:flex;flex-direction:column;gap:8px;height:auto!important}
.artillus .ilw.cmp .ill li{position:relative;top:auto!important}
.t-chip{--tc:var(--art-t-chip)}.t-mem{--tc:var(--art-t-mem)}.t-interposer{--tc:var(--art-t-interposer)}.t-substrate{--tc:var(--art-t-substrate)}
.t-board{--tc:var(--art-t-board)}.t-bump{--tc:var(--art-t-bump)}.t-other{--tc:var(--art-t-other)}
.artsec{margin-top:var(--sp-5);padding-top:var(--sp-3);border-top:1px solid var(--line)}
.artsec h4{margin:0 0 var(--sp-2);font-size:var(--fs-h3);font-weight:600}
.artfold>summary{list-style:none;cursor:pointer;display:flex;align-items:center}
.artfold>summary::-webkit-details-marker{display:none}
.artfold>summary h4{margin:0;display:flex;align-items:center;gap:8px;flex:1}
.artfold>summary h4 small{font-size:var(--fs-min);font-weight:400;color:var(--ink-3);font-family:var(--mono)}
.artfold>summary::after{content:"展開 ▾";font-size:var(--fs-min);color:var(--ink-3);white-space:nowrap}
.artfold[open]>summary::after{content:"收起 ▴"}
.artfold[open]>summary{margin-bottom:var(--sp-2)}
.artfold>summary:hover h4{color:var(--k,var(--cyan))}
.artlinks{display:flex;flex-wrap:wrap;gap:var(--sp-2)}
.artlinks a{display:inline-flex;align-items:center;gap:6px;height:32px;padding:0 12px;border:1px solid var(--line-2);border-radius:999px;background:var(--panel-3);color:var(--ink);
  text-decoration:none;font-size:var(--fs-sm);white-space:nowrap}
.artlinks a::after{content:"›";color:var(--cyan)}
.artlinks a:hover{border-color:var(--cyan)}
.artimgs .aigw{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;max-width:720px}.artimgs .aig{display:flex;flex-direction:column;gap:4px;text-decoration:none;color:var(--ink-2);font-size:12px;min-width:0}.artimgs .aig img{width:100%;height:auto;aspect-ratio:4/5;object-fit:cover;border-radius:6px;border:1px solid var(--line,rgba(127,127,127,.25));display:block}.artimgs.obj .aigw{grid-template-columns:repeat(var(--n,2),minmax(0,1fr));max-width:600px;gap:12px}.artimgs.obj .aig{color:var(--ink);font-size:var(--fs-sm);line-height:1.6;gap:6px}.artimgs.obj .aig img{aspect-ratio:4/3;object-fit:contain;padding:6px;box-sizing:border-box;background:color-mix(in srgb,var(--cyan) 8%,var(--panel));border-radius:12px}@media (max-width:640px){.artimgs.obj .aigw{grid-template-columns:minmax(0,1fr)}}@media (min-width:641px){.artimgs .aigw.one{grid-template-columns:minmax(0,1fr);max-width:min(100%,440px);margin-inline:auto}.artimgs .aigw.one .aig{align-items:center;text-align:center}.artimgs .aigw.one .aig img{max-height:70vh;object-fit:contain}.artimgs:not(.obj) .aigw.one{max-width:min(100%,360px)}}.artimgs .aign{font-size:12px;color:var(--ink-2);margin-top:6px}.artxl{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:10px 0}.artxl .lbl{font-size:13px;color:var(--ink-2);margin-right:4px}.artxl a{color:var(--cyan);font-size:14px;padding:4px 10px;border:1px solid var(--line,rgba(127,127,127,.3));border-radius:6px;text-decoration:none}.artsrc{margin:0;padding-left:1.4em;font-size:14px;line-height:1.7;color:var(--ink-2)}
.artsrc li{margin:4px 0;overflow-wrap:anywhere}
.artsrc a{color:var(--cyan)}
.artmore{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:var(--sp-2)}
.artmore{grid-auto-rows:150px}
.artmore .artc{padding-top:var(--sp-2);padding-bottom:var(--sp-2)}
.artmore .artc .tt{font-size:var(--fs-body)}
.artmore .artc .sm{display:none}
.artchl{display:flex;align-items:center;justify-content:space-between;gap:var(--sp-3);flex-wrap:wrap;margin:var(--sp-3) 0;padding:var(--sp-3) var(--sp-4);border:1px solid var(--k,var(--line));border-left-width:4px;border-radius:var(--r-2,8px);background:var(--bg-2,transparent);font-size:var(--fs-sm,14px);line-height:1.6;color:var(--ink-1)}
.artchl.ok{border-color:var(--ok,var(--k,var(--line)))}
.artchl .btn{flex:none;min-height:36px;padding:6px 14px;border:1px solid var(--k,var(--line));border-radius:var(--r-2,8px);background:transparent;color:var(--ink-1);font:inherit;font-weight:600;cursor:pointer;text-decoration:none}
@media (max-width:640px){.artchl{font-size:13px}.artchl .btn{width:100%;text-align:center}}
.artdisc{margin:var(--sp-4) 0 0;font-size:var(--fs-min);color:var(--ink-3);line-height:1.6}
.artend{display:flex;justify-content:center;margin-top:var(--sp-4)}
.artlive{margin:var(--sp-5) 0 var(--sp-4);padding:var(--sp-4);border:1px solid color-mix(in srgb,var(--k,var(--cyan)) 40%,var(--line,rgba(127,127,127,.25)));border-radius:12px;background:color-mix(in srgb,var(--k,var(--cyan)) 6%,var(--panel,transparent))}
.artlive .alh{display:flex;align-items:baseline;gap:var(--sp-2);flex-wrap:wrap;margin-bottom:var(--sp-3)}
.artlive .alh b{font-size:var(--fs-md,16px);font-weight:600;color:var(--ink)}
.artlive .alh span{font-size:var(--fs-sm,13px);color:var(--ink-2)}
.artlive .alg{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--sp-3)}
.artlive .alk{display:flex;align-items:center;gap:var(--sp-3);min-height:56px;padding:var(--sp-2) var(--sp-3);border:1px solid var(--line,rgba(127,127,127,.3));border-radius:10px;background:var(--panel,transparent);color:var(--ink);text-decoration:none}
.artlive .alk:hover{border-color:var(--k,var(--cyan));background:color-mix(in srgb,var(--k,var(--cyan)) 10%,var(--panel,transparent))}
.artlive .alk i{flex:none;display:grid;place-items:center;width:32px;height:32px;border-radius:8px;font-style:normal;font-size:16px;color:var(--k,var(--cyan));background:color-mix(in srgb,var(--k,var(--cyan)) 16%,transparent)}
.artlive .alk span{display:flex;flex-direction:column;min-width:0;flex:1}
.artlive .alk b{font-size:var(--fs-md,15px);font-weight:600}
.artlive .alk small{font-size:12px;color:var(--ink-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.artlive .alk em{font-style:normal;color:var(--ink-2);font-size:18px}
.artgate{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:9999;display:flex;align-items:center;gap:12px;max-width:calc(100vw - 32px);padding:10px 14px;border-radius:10px;background:var(--panel,#222);color:var(--ink,#fff);border:1px solid var(--line,rgba(127,127,127,.4));box-shadow:0 6px 24px rgba(0,0,0,.35);font-size:14px;cursor:pointer}
.artgate .gb{min-height:32px;padding:0 14px;border-radius:8px;border:0;background:var(--cyan,#2aa);color:#fff;font-size:14px;cursor:pointer}
@media (max-width:640px){.artlive .alg{grid-template-columns:1fr}}
.artend a{display:inline-flex;align-items:center;gap:6px;height:36px;padding:0 18px;border:1px solid var(--k,var(--cyan));border-radius:999px;color:var(--k,var(--cyan));text-decoration:none;font-size:var(--fs-sm);font-weight:600}
.artend a:hover{background:color-mix(in srgb,var(--k,var(--cyan)) 12%,transparent)}
.arterr{padding:var(--sp-5) var(--sp-3);text-align:center;color:var(--ink-2);font-size:var(--fs-body)}
.arterr a{color:var(--cyan)}
/* steps 編號流程圖：橫向一排（每步＝圓形圖示＋編號＋標題＋說明，步與步之間箭頭）；手機改直向（圓在左、箭頭往下） */
.artsteps .stp{--g:28px;list-style:none;margin:var(--sp-2) 0 0;padding:0;display:grid;grid-template-columns:repeat(var(--n,4),minmax(0,1fr));column-gap:var(--g);row-gap:var(--sp-3)}
.artsteps .sti{position:relative;min-width:0;display:flex;flex-direction:column;align-items:center;text-align:center;gap:6px}
.artsteps .stc{position:relative;flex:none;width:56px;height:56px;border-radius:50%;display:flex;align-items:center;justify-content:center;color:var(--pc);
  border:2px solid var(--pc);background:color-mix(in srgb,var(--pc) 14%,var(--panel));box-sizing:border-box}
.artsteps .stc em{position:absolute;right:-6px;top:-6px;min-width:20px;height:20px;padding:0 4px;box-sizing:border-box;border-radius:999px;background:var(--pc);color:var(--art-t-ink);
  font-style:normal;font-family:var(--mono);font-size:12px;font-weight:700;line-height:20px;text-align:center}
.artsteps .sti>b{display:block;max-width:100%;font-size:var(--fs-body);font-weight:700;color:var(--ink);line-height:1.4;overflow-wrap:anywhere}
.artsteps .sti>span{display:block;font-size:var(--fs-sm);color:var(--ink-2);line-height:1.6;overflow-wrap:anywhere}
.artsteps .sta{position:absolute;top:27px;left:calc(50% + 36px);width:calc(100% + var(--g) - 72px);height:2px;background:color-mix(in srgb,var(--pc) 60%,var(--ink-3));border-radius:1px}
.artsteps .sta::after{content:"";position:absolute;right:-1px;top:-4px;border-left:7px solid color-mix(in srgb,var(--pc) 60%,var(--ink-3));border-top:5px solid transparent;border-bottom:5px solid transparent}
.artsteps .sti.hasimg .stc.im{width:100%;height:108px;border-radius:12px;padding:4px}
.artsteps .stc.im img{width:100%;height:100%;object-fit:contain;display:block}
.artsteps .sti.hasimg .sta{top:54px;left:calc(100% + 4px);width:calc(var(--g) - 8px)}
/* compare 對照卡：2～4 欄，欄頂色條依 tone；結論固定貼在每欄底部（各欄結論同一條水平線） */
.artcmp .cmg{display:grid;grid-template-columns:repeat(var(--n,2),minmax(0,1fr));gap:var(--sp-3);margin-top:var(--sp-2)}
.artcmp .cmc{position:relative;min-width:0;display:flex;flex-direction:column;gap:var(--sp-2);padding:var(--sp-4) var(--sp-3) var(--sp-3);border:1px solid color-mix(in srgb,var(--tn) 40%,var(--line));
  border-radius:var(--r,12px);background:color-mix(in srgb,var(--tn) 6%,var(--panel));overflow:hidden}
.artcmp .cmc::before{content:"";position:absolute;left:0;right:0;top:0;height:4px;background:var(--tn)}
.artcmp .cmc h5{margin:0;font-size:var(--fs-h3);font-weight:700;color:var(--tn);line-height:1.4;overflow-wrap:anywhere}
.artcmp .cmc ul{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:6px}
.artcmp .cmc li{position:relative;padding-left:16px;font-size:var(--fs-sm);line-height:1.6;color:var(--ink);overflow-wrap:anywhere}
.artcmp .cmc li::before{content:"";position:absolute;left:2px;top:.62em;width:7px;height:7px;border-radius:2px;background:var(--tn)}
.artcmp .cmc .vd{margin:auto 0 0;padding:8px 10px;border-radius:8px;background:color-mix(in srgb,var(--tn) 14%,transparent);font-size:var(--fs-sm);font-weight:700;color:var(--ink);line-height:1.5}
.tn-neutral{--tn:var(--art-tn-neutral)}.tn-accent{--tn:var(--art-tn-accent)}.tn-warn{--tn:var(--art-tn-warn)}.tn-good{--tn:var(--art-tn-good)}
/* 單篇右側目錄（≥1280）：跟著捲動、點了捲到那一節（不換網址） */
.arttoc{display:none}
@media (min-width:1280px){.arttoc{display:flex;flex-direction:column;gap:var(--sp-3);position:sticky;top:var(--sp-3)}}
.arttoc section{border:1px solid var(--line);border-radius:var(--r,12px);background:var(--panel-2);padding:var(--sp-3)}
.arttoc h5{margin:0 0 var(--sp-2);font-size:var(--fs-sm);font-weight:700;color:var(--ink-2)}
.arttoc .tl button{display:block;width:100%;padding:5px 8px;border:0;border-left:2px solid var(--line-2);background:none;color:var(--ink-2);font:inherit;font-size:var(--fs-sm);text-align:left;cursor:pointer;
  white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.arttoc .tl button:hover{color:var(--k);border-left-color:var(--k)}
.arttoc .sc{display:flex;flex-wrap:wrap;gap:6px}
.arttoc .sc a{display:inline-flex;gap:4px;align-items:center;height:24px;padding:0 8px;border-radius:999px;border:1px solid var(--line-2);background:var(--panel);color:var(--ink);text-decoration:none;font-size:var(--fs-min);white-space:nowrap}
.arttoc .sc a b{font-family:var(--mono);color:var(--cyan);font-weight:600}
/* 12-04 字卡加強（Andy：「字卡部分也需要在加強」）：數字卡／對照卡／流程節點卡／公司卡。規格表 docs/tc_cards_spec.md
   原則：層次靠字級＋字重＋色條，不靠特效；字級最小 12；舊文章資料欄位不變，只改畫法。 */
.artkpi{gap:var(--sp-3)}
.artkpi .akc{padding:var(--sp-4) var(--sp-3) var(--sp-3);gap:6px;min-height:116px;border-radius:var(--r,12px)}
.artkpi .akl{font-size:var(--fs-sm);font-weight:600;letter-spacing:.2px}
.artkpi .akv b{font-size:24px;font-weight:700;color:color-mix(in srgb,var(--pc,var(--cyan)) 78%,var(--ink))}
.artkpi .akv small{font-size:var(--fs-body,14px);font-weight:600;color:var(--ink-2);margin-left:4px}
.artkpi .akd,.artkpi .akn{margin-top:auto;padding-top:8px;border-top:1px dashed color-mix(in srgb,var(--pc,var(--cyan)) 35%,var(--line))}
.artkpi .akn{display:block;font-size:var(--fs-min);color:var(--ink-2);line-height:1.5;white-space:normal;overflow:visible;text-overflow:clip}
.artkpi .akd span{font-size:var(--fs-min);color:var(--ink-2)}
.artcmp .cmc{gap:var(--sp-3);padding:var(--sp-4) var(--sp-4) var(--sp-3)}
.artcmp .cmc h5{display:flex;align-items:center;gap:var(--sp-2);font-size:17px;line-height:1.35}
.artcmp .cmc h5::before{content:"";flex:none;width:24px;height:24px;border-radius:50%;background:var(--tn) center/14px 14px no-repeat;
  background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23fff' stroke-width='3.2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M5 12.5l4.5 4.5L19 7.5'/%3E%3C/svg%3E")}
.artcmp .tn-neutral h5::before{background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23fff' stroke-width='3.2' stroke-linecap='round'%3E%3Cpath d='M6 12h12'/%3E%3C/svg%3E")}
.artcmp .tn-warn h5::before{background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23fff' stroke-width='3.2' stroke-linecap='round'%3E%3Cpath d='M12 6v7M12 18v.01'/%3E%3C/svg%3E")}
.artcmp .cmc ul{gap:var(--sp-2)}
.artcmp .cmc li{font-size:var(--fs-body,14px);line-height:1.6;padding-left:var(--sp-4)}
.artcmp .cmc li::before{top:.55em;width:8px;height:8px;border-radius:50%}
.artcmp .cmc .vd{position:relative;padding:var(--sp-2) var(--sp-3) var(--sp-2) 14px;border-radius:10px;font-size:var(--fs-body,14px);overflow:hidden}
.artcmp .cmc .vd::before{content:"結論";display:block;font-size:var(--fs-min);font-weight:700;letter-spacing:.5px;color:var(--tn);margin-bottom:2px}
.artcmp .cmc .vd::after{content:"";position:absolute;left:0;top:0;bottom:0;width:4px;background:var(--tn)}
.artflow .fcol{gap:var(--sp-3)}
.artflow .fch{font-size:var(--fs-sm);padding:3px 12px}
.artflow .fnodes{gap:var(--sp-3)}
.artflow .fnd{padding:var(--sp-3) var(--sp-3) var(--sp-3) 14px;border-left-width:4px;border-radius:12px}
.artflow .fnd>b{font-size:15px;line-height:1.4}
.artflow .fnd>span{font-size:var(--fs-sm);line-height:1.55;margin-top:4px}
/* 只有 1 欄的清單型流程（沒有欄與欄之間的箭頭）：節點改 3 欄格狀，不再一長條撐滿整行 */
.artflow .fl[style*="--cols:1"] .fnodes{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));align-content:start}
@media (max-width:820px){.artflow .fl[style*="--cols:1"] .fnodes{grid-template-columns:repeat(2,minmax(0,1fr))}}
.artflow .fcodes{gap:6px;margin-top:var(--sp-2)}
.artflow .fcodes a{height:26px;padding:0 10px;font-size:var(--fs-sm)}
/* 公司卡：桌機固定 2 欄（4 張＝2×2，不再 3＋1）、單數最後一張橫跨整列；說明全文顯示不省略；LOGO 放大 */
.artstk.neo .g{grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--sp-3)}
.artstk.neo .g>a,.artstk.neo .g>.sc{gap:var(--sp-2);padding:var(--sp-3) var(--sp-4);border-radius:12px}
.artstk.neo .g>:last-child:nth-child(odd){grid-column:1/-1}
.artstk.neo .h{gap:var(--sp-3)}
.artstk.neo .h .lg{width:auto;height:44px;min-width:60px;max-width:116px;padding:4px 8px;border-radius:8px}
.artstk.neo .h .lg.tx{width:60px;font-size:var(--fs-body,14px)}
.artstk.neo .t{gap:2px}
.artstk.neo .t b{font-size:var(--fs-sm)}
.artstk.neo .t span{font-size:var(--fs-h3,16px);font-weight:700;line-height:1.3;white-space:normal;overflow:visible;text-overflow:clip;overflow-wrap:anywhere}
.artstk.neo .bz{font-size:var(--fs-body,14px);font-weight:600;line-height:1.55;white-space:normal;overflow:visible;text-overflow:clip}
.artstk.neo .w{font-size:var(--fs-sm);line-height:1.6;color:var(--ink-2);white-space:normal;overflow:visible;text-overflow:clip;padding-top:var(--sp-2);border-top:1px solid var(--line)}
@media (max-width:820px){.artflow .fl{column-gap:32px}}
/* 手機（≤640，只限 m4 這段寬度，桌機一行都不受影響）：一欄、內文 16px、標題 21px、篩選列兩行；分類分頁四格等寬；關係圖改由上到下 */
@media (max-width:640px){
  #artCats{grid-template-columns:repeat(var(--n,4),minmax(0,1fr))!important;width:100%!important}
  :root.m4 #v-articles #artCats>button{padding:0 2px!important;gap:3px!important;min-width:0;font-size:12.5px!important}
  :root.m4 #v-articles #artCats>button em{display:none}
  :root.m4 #v-articles #artCats>button .artic{color:var(--k)}
  :root.m4 #v-articles #artCats>button.on{background:color-mix(in srgb,var(--k) 22%,transparent)!important;color:var(--k)!important;box-shadow:inset 0 -2px 0 var(--k)!important}
  :root.m4 #v-articles #artCats>button.on .artic{color:var(--k)}
  .artflt input[type=search]{flex:1 1 100%}
  .artflt label{flex:1 1 calc(50% - 8px);min-width:0}
  .artflt input[type=date]{width:100%;flex:1 1 0;min-width:0}
  .artflt #artGrp{flex:1 1 auto;--ms-w:100%}
  .artflt #artClr{flex:none}
  .artflt .cnt{margin-left:0}
  .artlist,.artgrid{--art-card-h:164px}
  .artc{padding:var(--sp-3) var(--sp-3) var(--sp-3) calc(var(--sp-3) + 4px)}
  .artc .sm{display:none}   /* 手機只留重點（準則 3）：摘要點進去才看 */
  .artempty{min-height:260px}
  .artpost h2.artttl{font-size:19px}
  /* 10-19 稽核 #10：手機第一屏要看得到鉤子圖 —— 麵包屑收掉（上面已有「← 返回」與分類徽章）、返回鈕與後設資訊縮一行，
     副標／族群／標籤／摘要（摘要跟「三句話重點」重複）收進一顆「導讀・相關族群」，點了才展開，展開過記住 */
  .artcrumb{display:none}
  .artback{margin-bottom:6px}
  .artmeta{gap:4px var(--sp-2);font-size:12.5px}
  .artpost h2.artttl{margin:6px 0 8px}
  .arthdt{display:flex;align-items:center;gap:6px;width:100%;min-height:36px;margin:0 0 var(--sp-2);padding:0 12px;border:1px solid var(--line);border-radius:var(--r-sm,8px);
    background:var(--panel-3);color:var(--ink-2);font:inherit;font-size:13px;cursor:pointer;text-align:left}
  .arthdt b{font-weight:600;color:var(--ink)}
  .arthdt small{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--ink-3);font-size:12px}
  .arthdt::after{content:"展開 ▾";flex:none;font-size:12px;color:var(--ink-3)}
  .arthd.on>.arthdt::after{content:"收起 ▴"}
  .arthd:not(.on)>.arthdb{display:none}
  .arthd>.arthdb{padding:0 2px}
  .artbody>h4:first-child{margin-top:var(--sp-3)}
  .artbody .artscene{padding:var(--sp-2)}
  .artscene .dg3d .dgstage-b{grid-template-columns:minmax(0,1fr)}
  .artscene .asc{font-size:14px;align-items:flex-start}
  .artscene .asc .asb{margin-top:1px}
  .artbody{font-size:15px;line-height:1.8}
  .artlead{font-size:14.5px}
  .artbody h4{font-size:16px}
  .artstk .g,.artstk.neo .g{grid-template-columns:minmax(0,1fr)}
  .artscene.s .dg3d .dgstage-b{grid-template-columns:repeat(2,minmax(0,1fr))}
  .artscene.s.pv .asw{max-height:240px}
  .artscene.s.k25d .asw>.dgwrap{max-width:100%}
  .artfig{padding:var(--sp-3) var(--sp-2);margin-left:0;margin-right:0}
  .artchart .cv{height:260px}
  .artkpi{grid-template-columns:repeat(2,minmax(0,1fr))!important}
  .artkpi .akv b{font-size:20px}
  .artflow .fl{grid-template-columns:minmax(0,1fr)!important;row-gap:34px}
  .artflow .fnodes{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
  .artflow .fnodes>.fnd:only-child{grid-column:1/-1}
  .artstack .skr{grid-template-columns:minmax(0,52fr) minmax(0,48fr)}
  .artstack .sks{padding:0 3px}
  .artsteps .stp{grid-template-columns:minmax(0,1fr)!important;row-gap:22px}
  .artsteps .sti{display:grid;grid-template-columns:56px minmax(0,1fr);column-gap:var(--sp-3);align-items:start;text-align:left}
  .artsteps .stc{grid-row:1/3}
  .artsteps .sti>b{align-self:end;padding-top:6px}
  .artsteps .sta{top:60px;left:27px;width:2px;height:calc(100% - 64px + 22px)}
  .artsteps .sta::after{right:auto;left:-4px;top:auto;bottom:-1px;border-left:5px solid transparent;border-right:5px solid transparent;border-top:7px solid color-mix(in srgb,var(--pc) 60%,var(--ink-3));border-bottom:0}
  .artsteps .sti.hasimg{grid-template-columns:120px minmax(0,1fr)}
  .artsteps .sti.hasimg .stc.im{height:90px}
  .artsteps .sti.hasimg .sta{top:96px;left:59px;width:2px;height:calc(100% - 100px + 22px)}
  .artcmp .cmg{grid-template-columns:minmax(0,1fr)!important}
  .artkpi{gap:var(--sp-2)}
  .artkpi .akc{padding:var(--sp-3);min-height:108px}
  .artkpi .akv b{font-size:22px}
  .artcmp .cmc{padding:var(--sp-4) var(--sp-3) var(--sp-3)}
  .artcmp .cmc h5{font-size:16px}
  .artstk.neo .g>a,.artstk.neo .g>.sc{padding:var(--sp-3)}
  .artstk.neo .h .lg{height:40px}
}
`
+ Object.keys(PRIV).map((k) => `:root{--art-${k}:${PRIV[k].col[0]}}:root[data-theme="light"]{--art-${k}:${PRIV[k].col[1]}}.k-${k}{--k:var(--art-${k})}`).join('');
    s.textContent += ADM_CSS;
    document.head.appendChild(s);
  }
  const ADM_CSS = `
/* ---- 管理區 #admin/articles（2026-10-16 二版：Andy「版面需要調整適當，周圍不要空白太多，字體也需要調整適當，表格需要對齊」）---- */
#v-subadm:has(>.artadm){max-width:none;padding-left:var(--sp-2);padding-right:var(--sp-2)}   /* 管理區預設 1280 置中 —— 這頁表格欄位多，吃滿主欄 */
#v-subadm .artadm{margin-top:var(--gap-card,12px)}
#v-subadm .artpanel[hidden]{display:none}
#v-subadm #artAdmTabsW{margin-top:0}
#v-subadm .artadm h3{margin:0;font-size:15px;font-weight:700}
#v-subadm .artadm .hd{display:flex;align-items:center;gap:var(--sp-2);flex-wrap:wrap;margin-bottom:var(--sp-2)}
#v-subadm .artadm .hd .sp{flex:1}
#v-subadm .artadm .hd .muted{font-size:var(--fs-min)}
/* ---- 點閱統計（Andy 10-16：「新增統計數據，可以統計文章點擊次數，可以篩選族群 類型，需要將資訊可視化，並且圖表 排版格式follow 流量觀測」）
   版型照 admin.js 流量觀測：區段標題列（h2＋小字＋期間元件）→ KPI 卡 → 三欄格線卡片（h3 前面一條色塊、灰色副標、.cb 圖區吃滿） */
#artStats .secttl{display:flex;align-items:center;gap:var(--sp-2);flex-wrap:wrap;margin:var(--sp-2) 0 0}
#artStats .secttl h2{margin:0;font-size:18px;font-weight:700}
#artStats .secttl small{color:var(--ink-2);font-size:13px}
#artStats .secttl .sp{flex:1}
#artStats .secttl .rpk{flex-wrap:nowrap}
#artStats .secttl select{height:30px;border-radius:8px;border:1px solid var(--line-2);background:var(--panel-3);color:var(--ink);padding:0 8px;font:inherit;font-size:13px}
#artStats .secttl .icobtn{height:30px;width:30px;display:inline-grid;place-items:center;border-radius:8px;border:1px solid var(--line-2);background:var(--panel-3);color:var(--ink);cursor:pointer}
#artStats .secttl .icobtn svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
#artStats .trkpi{display:flex;align-items:center;gap:16px;flex-wrap:wrap;padding:14px 16px;margin-top:12px}
#artStats .kpis{flex:1 1 560px;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px;margin:0}
#artStats .kpis>div{text-align:center;display:flex;flex-direction:column;align-items:center;gap:2px;font-size:13px;color:var(--ink-2);white-space:nowrap;min-width:0}
#artStats .kpis b{display:block;font-size:24px;line-height:1.15;font-weight:700;color:var(--ink);font-family:var(--mono);font-variant-numeric:tabular-nums;max-width:100%;overflow:hidden;text-overflow:ellipsis}
#artStats .kpis b.t{font-family:inherit;font-size:15px;line-height:1.6}
#artStats .kpis .ic{display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:8px;margin-bottom:2px;background:color-mix(in srgb,currentColor 16%,transparent)}
#artStats .kpis .ic svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
#artStats .admgrid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));grid-auto-rows:minmax(300px,auto);gap:var(--gap-card,12px);margin-top:12px}
#artStats .admgrid>.s2{grid-column:span 2}
#artStats .admgrid>.card{display:flex;flex-direction:column;min-width:0;padding:14px 16px;margin:0}
#artStats .admgrid>.card>h3{display:flex;align-items:center;gap:8px;white-space:nowrap;margin:0;font-size:var(--fs-h3,16px);font-weight:600;line-height:1.3}
#artStats .admgrid>.card>h3::before{content:"";width:4px;height:14px;border-radius:2px;background:var(--accent,var(--cyan));flex:none}
#artStats .admgrid>.card>.use{margin:2px 0 10px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:13px;line-height:20px;color:var(--ink-2)}
#artStats .cb{flex:1 1 auto;min-height:0;display:flex;flex-direction:column}
#artStats .empty{flex:1;display:grid;place-items:center;color:var(--ink-3);font-size:13px;min-height:120px}
#artStats .bars{flex:1;display:grid;grid-template-columns:minmax(0,9.5em) minmax(0,1fr) 6em;grid-auto-rows:32px;align-content:space-evenly;column-gap:12px;align-items:center;font-size:14px}
#artStats .bars .bl{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#artStats #artStTop.bars{grid-template-columns:minmax(0,22em) minmax(0,1fr) 6em}
#artStats .secttl small{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#artStats .bars .bt{height:10px;background:var(--panel-3);border-radius:3px;overflow:hidden;display:flex}
#artStats .bars .bt i{display:block;height:100%}
#artStats .bars .bn{font-family:var(--mono);text-align:center;white-space:nowrap;font-variant-numeric:tabular-nums}
#artStats .bars .bn small{display:inline-block;width:3em;color:var(--ink-2);font-size:12px}
#artStats .dayplot{flex:1;display:flex;gap:6px;min-height:200px}
#artStats .dayy{display:flex;flex-direction:column;justify-content:space-between;font-family:var(--mono);font-size:11px;color:var(--ink-3);text-align:right;min-width:2.5em;padding-bottom:18px}
#artStats .days{flex:1;position:relative;display:flex;align-items:flex-end;gap:2px;border-bottom:1px solid var(--line);margin-bottom:18px}
#artStats .days .dc{flex:1;min-width:0;height:100%;display:flex;flex-direction:column-reverse;position:relative;cursor:default}
#artStats .days .dc i{display:block;width:100%;flex:none}
#artStats .days .dc i:last-child{border-radius:3px 3px 0 0}
#artStats .days .dc:hover{background:color-mix(in srgb,var(--ink) 6%,transparent)}
#artStats .days .dc .dd{position:absolute;bottom:-18px;left:50%;transform:translateX(-50%);font-family:var(--mono);font-size:10.5px;color:var(--ink-3);white-space:nowrap}
#artStats .days .avg{position:absolute;left:0;right:0;border-top:1px dashed var(--ink-3);pointer-events:none}
#artStats .days .avg b{position:absolute;left:4px;top:-18px;font-size:11px;font-weight:600;color:var(--ink-2);background:var(--panel);padding:0 4px}
#artStats .dn{flex:1;display:flex;align-items:center;gap:16px;min-height:200px}
#artStats .dnc{flex:none;width:150px;height:150px;border-radius:50%;position:relative;display:grid;place-items:center}
#artStats .dnc::after{content:"";position:absolute;inset:26px;border-radius:50%;background:var(--panel)}
#artStats .dnc span{position:relative;z-index:1;text-align:center;font-size:12px;color:var(--ink-2);line-height:1.3}
#artStats .dnc span b{display:block;font-family:var(--mono);font-size:20px;color:var(--ink)}
#artStats .lg{list-style:none;margin:0;padding:0;flex:1;min-width:0;display:flex;flex-direction:column;gap:8px;font-size:13px}
#artStats .lg li{display:grid;grid-template-columns:12px minmax(0,1fr) auto 3.5em;gap:8px;align-items:center}
#artStats .lg li i{width:10px;height:10px;border-radius:3px}
#artStats .lg li span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#artStats .lg li b{font-family:var(--mono);font-weight:600}
#artStats .lg li small{color:var(--ink-3);text-align:right;font-family:var(--mono)}
#artStats .note{font-size:12px;color:var(--ink-3);margin:6px 0 0}
/* Andy 10-16：「文章管理 每個表格清單都需要限制長度，太長都使用拉Bar」→ 三張表各自限高、表內捲動、表頭固定 */
#v-subadm .artadm .tbw{overflow:auto;max-height:var(--artadm-h,420px);overscroll-behavior:contain;border:1px solid var(--line);border-radius:var(--r-sm,8px)}
#v-subadm .artadm #artAdmTopics .tbw{--artadm-h:520px}
#v-subadm .artadm thead th{position:sticky;top:0;z-index:2}
#v-subadm .artadm tbody tr:last-child>td{border-bottom:0}
#v-subadm .artadm table{width:100%;min-width:860px;border-collapse:collapse;table-layout:fixed;font-size:13px}
#v-subadm .artadm th,#v-subadm .artadm td{padding:0 10px;border-bottom:1px solid var(--line);height:36px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-align:left;vertical-align:middle}
#v-subadm .artadm th{color:var(--ink-2);font-weight:600;font-size:12px;background:var(--panel-3);height:32px}
#v-subadm .artadm th.c,#v-subadm .artadm td.c{text-align:center}
#v-subadm .artadm th.r,#v-subadm .artadm td.r{text-align:right}
#v-subadm .artadm td a{color:var(--ink);text-decoration:none}
#v-subadm .artadm td a:hover{color:var(--cyan)}
#v-subadm .artadm td.n{font-family:var(--mono);font-variant-numeric:tabular-nums}
#v-subadm .artadm .artbadge{vertical-align:middle}
#v-subadm .artadm .muted{color:var(--ink-3);font-size:12px}
#v-subadm .artadm .scb{display:inline-flex;align-items:center;gap:6px;font-family:var(--mono);font-variant-numeric:tabular-nums}
#v-subadm .artadm .scb i{display:block;width:40px;height:6px;border-radius:3px;background:var(--line);position:relative;overflow:hidden}
#v-subadm .artadm .scb i>b{position:absolute;left:0;top:0;bottom:0;border-radius:3px;background:var(--cat-1,var(--cyan))}
#v-subadm .artadm td.dm{color:var(--ink-2)}
#v-subadm .artadm .nbsw{margin-top:var(--sp-1)}
#v-subadm .artadm .nbbody{margin-bottom:0}
/* 主題可點選（整列）＋選取後的動作列 */
#v-subadm .artadm #artTpBody tr[data-tid]{cursor:pointer}
#v-subadm .artadm #artTpBody tr[data-tid]:hover>td{background:color-mix(in srgb,var(--cyan) 6%,transparent)}
#v-subadm .artadm #artTpBody tr[aria-selected=true]>td{background:color-mix(in srgb,var(--cyan) 14%,transparent)}
#v-subadm .artadm .rd{display:inline-grid;place-items:center;width:16px;height:16px;border-radius:4px;border:2px solid var(--line-2);vertical-align:middle;box-sizing:border-box;color:#fff;font-size:11px;line-height:1}
#v-subadm .artadm tr[aria-selected=true] .rd{border-color:var(--cyan);background:var(--cyan)}
#v-subadm .artadm tr[aria-selected=true] .rd::after{content:"✓"}
#v-subadm .artadm .tpact .sel{display:flex;align-items:center;gap:6px;flex-wrap:wrap;max-width:none;flex:1 1 100%;white-space:normal}
#v-subadm .artadm .tpchip{display:inline-flex;align-items:center;gap:4px;max-width:260px;height:26px;padding:0 4px 0 8px;border-radius:999px;border:1px solid var(--line-2);background:var(--panel);font-size:12.5px}
#v-subadm .artadm .tpchip span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#v-subadm .artadm .tpchip button{height:20px!important;width:20px;padding:0!important;border:0!important;background:none!important;color:var(--ink-3)!important;font-size:14px!important;line-height:1;cursor:pointer}
#v-subadm .artadm .tpcnt{font-family:var(--mono);font-size:12px;color:var(--ink-3)}
/* 已上架文章的篩選列：類別、族群、日期、關鍵字 */
#v-subadm .artadm .aflt{display:flex;align-items:center;gap:var(--sp-2);flex-wrap:wrap;margin-bottom:var(--sp-2);font-size:13px}
#v-subadm .artadm .aflt .nbsw{margin:0}
#v-subadm .artadm .aflt select,#v-subadm .artadm .aflt input{height:30px;box-sizing:border-box;padding:0 8px;border:1px solid var(--line-2);border-radius:var(--r-sm,8px);background:var(--panel);color:var(--ink);font:inherit;font-size:13px}
#v-subadm .artadm .aflt input[type=search]{width:180px}
#v-subadm .artadm .aflt label{display:inline-flex;align-items:center;gap:4px;color:var(--ink-2);white-space:nowrap}
#v-subadm .artadm .aflt .cnt{margin-left:auto;font-size:12px;color:var(--ink-3);white-space:nowrap}
#v-subadm .artadm .aflt button.clr{height:30px;padding:0 10px;border-radius:var(--r-sm,8px);border:1px solid var(--line-2);background:var(--panel-3);color:var(--ink);font:inherit;font-size:12.5px;cursor:pointer}
#v-subadm .artadm .aflt button.clr:disabled{opacity:.4;cursor:default}
/* 10-17 Andy：「日期要用線條區分」→ 產出進度依送出日期分段，每段前一條日期分隔線 */
#v-subadm .artadm tr.jdsep td{padding:6px 10px 3px;border-top:2px solid var(--accent,#3b82f6);border-bottom:1px solid var(--line,rgba(127,127,127,.25));font-size:12px;font-weight:700;color:var(--accent,#3b82f6);background:transparent;letter-spacing:.04em}
#v-subadm .artadm tbody tr.jdsep:first-child td{border-top-width:1px}
#v-subadm .artadm .tpact{display:flex;align-items:center;gap:var(--sp-2);flex-wrap:wrap;padding:var(--sp-2) var(--sp-3);margin-bottom:var(--sp-2);border:1px solid var(--line);border-radius:var(--r-sm,8px);background:var(--panel-2);font-size:13px}
#v-subadm .artadm .tpact .sel{flex:0 1 auto;min-width:0;max-width:420px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#v-subadm .artadm .tpact .sel b{color:var(--ink)}
#v-subadm .artadm .tpact input{flex:1 1 220px;min-width:160px;height:32px;box-sizing:border-box;padding:0 10px;border:1px solid var(--line-2);border-radius:var(--r-sm,8px);background:var(--panel);color:var(--ink);font:inherit;font-size:13px}
#v-subadm .artadm .tpact button{height:32px;padding:0 14px;border-radius:var(--r-sm,8px);border:1px solid var(--cyan);background:color-mix(in srgb,var(--cyan) 14%,var(--panel));color:var(--ink);font:inherit;font-size:13px;font-weight:600;cursor:pointer;white-space:nowrap}
#v-subadm .artadm .tpact button:disabled{opacity:.45;cursor:not-allowed;border-color:var(--line-2);background:var(--panel-3)}
#v-subadm .artadm .tpact .lk{display:flex;gap:6px;flex-wrap:wrap;width:100%;font-size:12px;color:var(--ink-3)}
#v-subadm .artadm .tpact .lk a{color:var(--cyan);text-decoration:none}
#v-subadm .artadm .tpcus .sel{flex:none}
#v-subadm .artadm .tpcus select{height:32px;border-radius:var(--r-sm,8px);border:1px solid var(--line-2);background:var(--panel);color:var(--ink);font:inherit;font-size:13px;padding:0 8px}
#v-subadm .artadm .tpmsg{font-size:12.5px;color:var(--ink-2);margin:0 0 var(--sp-2)}
#v-subadm .artadm .tpmsg.err{color:var(--red,#e5484d)}
#v-subadm .artadm .js{display:inline-flex;align-items:center;gap:4px;font-size:12px;padding:1px 8px;border-radius:999px;border:1px solid var(--line-2);color:var(--ink-2);margin-right:4px}
#v-subadm .artadm .js.queued{border-color:color-mix(in srgb,var(--amber,#f5a524) 60%,transparent);color:var(--amber,#f5a524)}
#v-subadm .artadm .js.working{border-color:color-mix(in srgb,var(--cyan) 60%,transparent);color:var(--cyan)}
#v-subadm .artadm .js.done{border-color:color-mix(in srgb,var(--green,#30a46c) 60%,transparent);color:var(--green,#30a46c)}
#v-subadm .artadm .js.failed{border-color:color-mix(in srgb,var(--red,#e5484d) 60%,transparent);color:var(--red,#e5484d)}
#v-subadm .artadm .js .kd{font-style:normal;font-weight:700;font-size:11px;padding:0 5px;margin-left:-4px;border-radius:999px;color:#fff;line-height:16px}
#v-subadm .artadm .js .kd.article{background:#2563eb}
#v-subadm .artadm .js .kd.video{background:#db2777}
/* 手機（≤640）：「已上架文章」表格改成每篇一張卡（Andy 看 390 截圖：欄位直接堆疊、沒有欄名、文字被截斷、看不出哪列是哪篇）。
   第一行 類別標籤＋日期、第二行 標題（最多 2 行）、第三行 相關族群（可換行）＋點閱。桌機（>640）完全不動。 */
@media (max-width:640px){
  #v-subadm #artAdmList .tbw{overflow-x:hidden}
  #v-subadm #artAdmList table{min-width:0;width:100%;display:block}
  #v-subadm #artAdmList colgroup,#v-subadm #artAdmList thead{display:none}
  #v-subadm #artAdmList tbody{display:flex;flex-direction:column;gap:8px;padding:8px}
  #v-subadm #artAdmList tbody tr[data-id]{display:grid;grid-template-columns:auto minmax(0,1fr) auto;grid-template-areas:"cat date date" "title title title" "grp grp views";gap:6px 10px;align-items:center;border:1px solid var(--line);border-radius:10px;background:var(--panel);padding:10px 12px}
  #v-subadm #artAdmList tbody tr[data-id]>td{display:block;height:auto;padding:0;border:0;white-space:normal;overflow:visible;text-overflow:clip;text-align:left;min-width:0}
  #v-subadm #artAdmList tbody tr[data-id]>td:nth-child(1){grid-area:cat}
  #v-subadm #artAdmList tbody tr[data-id]>td:nth-child(3){grid-area:date;color:var(--ink-2);font-size:13px}
  #v-subadm #artAdmList tbody tr[data-id]>td:nth-child(2){grid-area:title;font-size:15px;line-height:1.4;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}
  #v-subadm #artAdmList tbody tr[data-id]>td:nth-child(5){grid-area:grp;font-size:12.5px;line-height:1.5;color:var(--ink-2)}
  #v-subadm #artAdmList tbody tr[data-id]>td:nth-child(4){grid-area:views;font-size:13px;white-space:nowrap}
  #v-subadm #artAdmList tbody tr[data-id]>td:nth-child(4)::before{content:"點閱 ";color:var(--ink-3)}
  #v-subadm #artAdmList tbody tr[data-id]>td:nth-child(6){display:none}
  #v-subadm #artAdmList tbody tr:not([data-id])>td{display:block;padding:12px;height:auto;white-space:normal}
}
#v-subadm .artadm .js.kdc{border:0;padding:0;margin:0}#v-subadm .artadm .js.kdc .kd{margin:0;font-size:12px;padding:1px 8px;line-height:18px}
/* 2026-10-17 Andy：「這邊一直顯示排隊中，但我不清楚他狀況如何，所以多一個進度條，並且備註目前的階段」
   → 產出進度「進度」欄：一條細進度條（寬＝固定對照的百分比）＋右邊百分比＋下方「階段・更新時間」。
   顏色只有四種意思：製作中＝青、已完成＝綠、失敗＝紅（停在失敗那一格的寬度）、排隊中／已取消＝灰（空條）。 */
#v-subadm .artadm .jprog{display:flex;flex-direction:column;gap:3px;min-width:0;text-align:left}
#v-subadm .artadm .jprog .jrow{display:flex;align-items:center;gap:6px;min-width:0}
#v-subadm .artadm .jprog .jbar{flex:1 1 auto;min-width:40px;height:6px;border-radius:999px;background:color-mix(in srgb,var(--ink-3,#888) 22%,transparent);overflow:hidden}
#v-subadm .artadm .jprog .jbar>i{display:block;height:100%;border-radius:inherit;background:var(--cyan);transition:width .45s ease}
#v-subadm .artadm .jprog[data-tone=done] .jbar>i{background:var(--green,#30a46c)}
#v-subadm .artadm .jprog[data-tone=failed] .jbar>i{background:var(--red,#e5484d)}
#v-subadm .artadm .jprog[data-tone=queued] .jbar>i,#v-subadm .artadm .jprog[data-tone=cancelled] .jbar>i{background:var(--ink-3,#888)}
#v-subadm .artadm .jprog .jpct{flex:none;min-width:32px;text-align:right;font-size:11px;font-variant-numeric:tabular-nums;color:var(--ink-3)}
#v-subadm .artadm .jprog .jcap{font-size:11.5px;line-height:1.35;color:var(--ink-3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#v-subadm .artadm .jprog .jcap .js{display:inline;border:0;padding:0;margin:0;font-size:inherit;font-weight:700;border-radius:0}
#v-subadm .artadm .jprog[data-tone=failed] .jcap{color:var(--red,#e5484d)}
#v-subadm .artadm td button.cx{height:26px;padding:0 10px;border-radius:var(--r-sm,8px);border:1px solid var(--line-2);background:var(--panel-3);color:var(--ink);font:inherit;font-size:12px;cursor:pointer}
/* 2026-10-17 Andy：「產出進度和上面這合併同一份清單」→ 主題候選清單的「進度」欄：每種產出一條（小標＋進度條＋階段・時間），操作欄一條一條對齊 */
#v-subadm .artadm #artTpBody td.jpc,#v-subadm .artadm #artTpBody td.jopc{overflow:visible;white-space:normal;height:auto;padding-top:4px;padding-bottom:4px}
#v-subadm .artadm .jline{display:flex;align-items:center;gap:6px;min-height:34px;min-width:0}
#v-subadm .artadm .jline>.jprog{flex:1 1 auto}
#v-subadm .artadm .jline+.jline,#v-subadm .artadm .jop+.jop{border-top:1px dashed var(--line)}
#v-subadm .artadm .jop{display:flex;align-items:center;justify-content:center;min-height:34px}
#v-subadm .artadm .jline>.kd{flex:none;width:46px;text-align:center;font-style:normal;font-weight:700;font-size:11px;border-radius:999px;color:#fff;line-height:18px}
#v-subadm .artadm .kd.article{background:#2563eb}#v-subadm .artadm .kd.video{background:#db2777}#v-subadm .artadm .kd.topics{background:#6a4aa8}
#v-subadm .artadm .jlk{color:var(--cyan)!important;font-size:12.5px;font-weight:600}
#v-subadm .artadm .jnone{font-size:12px}
#v-subadm .artadm .cus{font-style:normal;font-size:11px;margin-left:4px;padding:0 6px;border-radius:999px;border:1px solid var(--line-2);color:var(--ink-2);vertical-align:middle}
#v-subadm .artadm .tgb{display:inline-block;font-size:11.5px;font-weight:700;padding:1px 8px;border-radius:999px;color:#fff;background:#6a4aa8;vertical-align:middle}
#v-subadm .artadm #artTpBody tr[data-nosel]{cursor:default}
#v-subadm .artadm .tpact[hidden]{display:none}   /* .tpact 是 display:flex，會蓋掉 hidden 屬性 */
#v-subadm .artadm #artJobFlt .nbsw{margin:0}
/* 新增主題面板（「＋ 新增主題」鈕打開） */
#v-subadm .artadm .tgbtn{border:1px solid #6a4aa8;color:var(--ink);background:color-mix(in srgb,#6a4aa8 14%,var(--panel));font-weight:600}
#v-subadm .artadm .tgbtn.on{background:color-mix(in srgb,#6a4aa8 30%,var(--panel))}
#v-subadm .artadm .tpgen{border-color:color-mix(in srgb,#6a4aa8 55%,var(--line))}
#v-subadm .artadm .tpgen .tgcats{display:inline-flex;gap:12px;flex-wrap:wrap}
#v-subadm .artadm .tpgen .tgc{display:inline-flex;align-items:center;gap:5px;cursor:pointer;white-space:nowrap;min-height:32px}
#v-subadm .artadm .tpgen .tgc input{flex:none;min-width:0;width:16px;height:16px;margin:0;padding:0;accent-color:#6a4aa8;cursor:pointer}
#v-subadm .artadm .tpgen .tgn{display:inline-flex;align-items:center;gap:6px;white-space:nowrap}
#v-subadm .artadm .tpgen select{height:32px;border-radius:var(--r-sm,8px);border:1px solid var(--line-2);background:var(--panel);color:var(--ink);font:inherit;font-size:13px;padding:0 8px}
#v-subadm .artadm .tpgen .tglk{flex:1 1 100%;font-size:12px;color:var(--ink-3)}
#v-subadm .artadm .tpgen .tglk.err{color:var(--red,#e5484d)}
/* 精選文章分級（2026-10-16，Andy：「精選貼文限制給 Pro 可以看，Plus 只能所有類別共 5 篇，其他的只能看到標題」）
   · #artQuota：列表頁頂端的額度條（額度卡片同一套 amber 分段條）；Pro／管理者不顯示
   · .artc .lk：卡片上取代摘要的一行狀態（鎖頭＝只看標題、勾＝已解鎖可重讀、數字＝點開會用掉 1 篇額度）
   · .artlock：單篇頁沒有授權時，內文處放的升級提示卡（qcard.js 的 .qcard，置中、不模糊任何內容——因為根本沒把全文放進 DOM） */
#artQuota{display:flex;flex-wrap:wrap;align-items:center;gap:var(--sp-2) var(--sp-4);margin:var(--sp-2) 0 0;padding:var(--sp-2) var(--sp-3);border:1px solid var(--line);border-radius:var(--r-sm,8px);background:var(--panel-2,var(--panel));font-size:var(--fs-sm);color:var(--ink-2)}
#artQuota[hidden]{display:none}
#artQuota .qk{display:inline-flex;align-items:center;gap:6px;font-weight:700;color:var(--amber)}
#artQuota .qk svg{flex:none}
#artQuota b{font-family:var(--mono);font-variant-numeric:tabular-nums;color:var(--ink)}
#artQuota .qb{display:inline-grid;grid-auto-flow:column;grid-auto-columns:22px;gap:4px;vertical-align:middle}
#artQuota .qb i{display:block;height:6px;border-radius:3px;background:var(--line-2)}
#artQuota .qb i.on{background:var(--amber)}
#artQuota .qs{flex:1 1 260px;min-width:0}
#artQuota a.qgo{margin-left:auto;display:inline-flex;align-items:center;height:30px;padding:0 14px;border-radius:999px;background:var(--amber);color:var(--bg);font-weight:700;text-decoration:none;white-space:nowrap}
:root[data-theme="light"] #artQuota a.qgo{color:var(--panel)}
#artQuota .qdemo{flex:1 1 100%;font-size:var(--fs-min);color:var(--ink-3)}
.artqt{display:inline-flex;align-items:center;gap:4px;color:var(--amber);font-family:var(--mono);font-variant-numeric:tabular-nums}
.artc .lk{display:flex;align-items:center;gap:6px;font-size:var(--fs-sm);color:var(--ink-3);line-height:1.5;min-width:0}
.artc .lk svg{flex:none;color:var(--amber)}
.artc .lk span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.artc .lk.ok{color:var(--k)}
.artc .lk.ok svg{color:var(--k)}
.artqt.free{color:var(--k,var(--cyan));font-family:inherit}   /* 2026-10-20 單篇暫時公開：用類別色的勾，不用額度的琥珀色鎖頭 */
.artc.lkd .tt{color:var(--ink)}
.artlock{display:flex;flex-direction:column;align-items:center;gap:var(--sp-4);margin:var(--sp-4) 0 var(--sp-2)}
.artlock .qcard{margin:0 auto}
.artlock .unl{width:min(520px,100%);box-sizing:border-box}
.artlock .unl h5{margin:0 0 6px;font-size:var(--fs-sm);color:var(--ink-2)}
.artlock .unl a{display:flex;align-items:center;gap:8px;min-width:0;padding:6px 0;color:var(--cyan);text-decoration:none;font-size:var(--fs-body,14px)}
.artlock .unl a span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.artlock .unl a:hover span{text-decoration:underline}
@media (max-width:640px){#artQuota a.qgo{margin-left:0;flex:1 1 100%;justify-content:center}.artlock .qcard{width:100%}}
`;

  /* ------------------------------------------------------------------ 資料 */
  const fetchJson = (url) => fetch(url, { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); });
  /* 2026-12-02 隱藏文章防直取：可被隱藏的文章檔（一般清單、舊全文、消息、頻道清單與全文）部署時已從網站拿掉
     （scripts/strip_hidden_articles.py），一律改向會員 Worker /v1/articles/file 要：伺服器依當下的隱藏名單＋站主身分決定給不給，
     所以 F12、直接打網址都拿不到隱藏的內容；站主帶權杖照拿。p＝不含 .json 的路徑（index、posts/<id>、tech/index…）。
     沒設會員 API（本機、驗收）或舊版 Worker 沒這條路由 → 退回讀靜態檔（正式站那些檔已不存在，退回也只會 404）。 */
  const artFile = (p, o) => {
    const A = window.TwAccount, cfg = window.TW_ACCOUNT_OVERRIDE || window.TW_ACCOUNT;
    const stat = () => fetchJson('articles/' + p.split('/').map(encodeURIComponent).join('/') + '.json');
    if (!(cfg && cfg.api) || !A || typeof A.call !== 'function') return stat();
    const ready = A.on && A.on() ? Promise.resolve() : new Promise((res) => { const t = setTimeout(res, 3000); window.addEventListener('tw:account-config', () => { clearTimeout(t); res(); }, { once: true }); });
    const tc = o && o.noTc ? '' : (unlRead()[p.split('/')[0]] || {}).tc;
    let gid = ''; try { gid = localStorage.getItem('tw.gid') || ''; } catch (e) { /* 私密視窗 */ }
    const hd = tc && /^g1\.[\w-]{22}\.[\w-]{22}$/.test(gid) ? { 'X-Tw-Guest': gid } : undefined;   // 12-04 私訊訪客每日篇數：伺服器用訪客編號計
    return ready.then(() => A.call('/v1/articles/file', Object.assign({ path: p }, typeof tc === 'string' && tc ? { tc } : {}), hd)).then((j) => {
      const dm = j && j.dm;
      if (dm && typeof dm === 'object') {
        if (typeof dm.g === 'string' && /^g1\.[\w-]{22}\.[\w-]{22}$/.test(dm.g)) { try { localStorage.setItem('tw.gid', dm.g); } catch (e) { /* 私密視窗 */ } }
        if (Array.isArray(dm.used)) dmWrite(dmRead().concat(dm.used));
      }
      if (j && j.error === 'quota') { const e = new Error('quota'); e.quota = true; throw e; }   // 12-04 私訊訪客今天額滿：不退回靜態檔
      if (j && j.ok && j.data && typeof j.data === 'object') return j.data;
      if (j && j._s === 404 && j.error === 'not_found') throw new Error('404');   // 隱藏或沒有這個檔：不退回靜態檔
      return stat();
    });
  };

  /* ===== 2026-11-16 頻道解鎖（Andy：「沒註冊只能看那篇；有註冊且有追蹤頻道可以看該頻道所有文章」）=====
     網站查不到 IG 追蹤狀態，所以用「IG 私訊連結」當憑證：私訊只在 tc_ig_dm.py 確認追蹤後才發，連結帶 ?tc=<頻道碼>
     （例 https://liguligu-puipui.com/?tc=XXXX#article/<id>）。本站只存碼的 sha256（articles/unlock.json），開連結時比對：
       · 對 → 在這台裝置記 tw.chunl＝{tech:{ch:1,arts:[單篇 id…]}}（單篇一律記，頻道全開要 ch:1），並把 ?tc 從網址拿掉。
       · 讀文章：任何人用連結都能讀那一篇；頻道全部文章＝「已登入會員」且這台裝置有 ch:1（未登入先記著，登入後自動生效）。
     限制（誠實寫）：① 憑證是連結不是帳號，連結轉傳＝對方也解鎖（可換碼讓舊連結失效）；② 解鎖記在這台裝置，換裝置要再開一次私訊連結；
     ③ 沒有雲端寫入（會員 Worker 要另外部署才能存帳號），所以不跨裝置。 */
  const UNL_KEY = 'tw.chunl';
  const unlRead = () => { try { const o = JSON.parse(localStorage.getItem(UNL_KEY) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } };
  const unlWrite = (o) => { try { localStorage.setItem(UNL_KEY, JSON.stringify(o)); } catch (e) { /* 私密視窗：只在這次有效 */ } };
  const unlAdd = (k, id, ch, tc) => {
    const o = unlRead(), e = o[k] || { ch: 0, arts: [] };
    if (ch) e.ch = 1;
    if (tc) e.tc = tc;   // 12-02 憑證本身也記著：頻道隱藏時伺服器要憑證才給清單／全文（/v1/articles/file）
    if (id && okId(id) && !e.arts.includes(id)) e.arts = e.arts.concat(id).slice(-200);
    e.ts = Date.now(); o[k] = e; unlWrite(o);
  };
  const chUnlocked = (k) => !!(unlRead()[k] && unlRead()[k].ch);
  const memberOn = () => { try { const u = window.TwAccount && TwAccount.user && TwAccount.user(); return !!(u && (u.email || u.name || u.admin)); } catch (e) { return false; } };
  /* 這個頻道分頁此刻能不能給這個人看：站主永遠可；一般人＝已登入＋這台裝置有頻道憑證 */
  /* 2026-11-25 頻道分頁眼睛：站主打開眼睛＝這個頻道公開（任何人看得到分頁與清單）；預設仍是關。
     「公開」記在伺服器的隱藏名單裡，用 'show'+key 當標記（例 showtech；Worker 的鍵格式 a-z 2～20 字剛好吃得下，不用改 Worker）。
     沒有標記＝隱藏（讀不到、被清空都回到隱藏，不會意外公開）。 */
  const privOpen = (k) => !!PRIV[k] && !!(S.hid && S.hid.has('show' + k));
  /* 2026-12-04 私訊訪客放行（Andy：「若他是訪客，由私訊連結點入，還是可以看到其他文章和其他功能，但就是會限制文章數量」）：
     以前要「已登入＋憑證」才看得到頻道清單；現在訪客有憑證也看得到清單、可逛其他文章，但頻道單篇全文每天最多 dmLim() 篇（功能鍵 art.dm.n）。
     計數兩層：本機 tw.dm.reads（沒會員 API 時也擋）＋伺服器 /v1/articles/file 用訪客編號＋IP 雜湊計（Worker 回 402 quota＝今天額滿）。
     不算的：私訊連的那一篇、這台裝置讀過的（unlRead().arts）、同一篇同一天重看。登入後照會員規則（不限）。 */
  const canPriv = (k) => !!PRIV[k] && (privOpen(k) || isAdminUser() || chUnlocked(k));
  const dmGuest = (k) => !!PRIV[k] && chUnlocked(k) && !memberOn() && !isAdminUser();
  const DM_KEY = 'tw.dm.reads';
  const dmDay = () => new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);   // 台北日期（換日就歸零）
  function dmLim() {
    try { const v = ((window.TwPerm && TwPerm.state && TwPerm.state().feats) || {})['art.dm.n']; if (Number.isInteger(v)) return v >= 999 ? Infinity : Math.max(0, v); } catch (e) { /* 照預設 */ }
    try { const F = window.TwFeatures, f = F && F.byId && F.byId('art.dm.n'), d = f && F.defOf ? F.defOf(f, 'guest') : 5; return Number.isInteger(d) ? (d >= 999 ? Infinity : d) : 5; } catch (e) { return 5; }
  }
  const dmRead = () => { try { const o = JSON.parse(localStorage.getItem(DM_KEY) || 'null'); return o && o.d === dmDay() && Array.isArray(o.ids) ? o.ids.filter(okId) : []; } catch (e) { return []; } };
  const dmWrite = (ids) => { try { localStorage.setItem(DM_KEY, JSON.stringify({ d: dmDay(), ids: [...new Set(ids)].filter(okId).slice(-50) })); } catch (e) { /* 私密視窗 */ } };
  const dmFree = (k, id) => { const e = unlRead()[k]; return !!(e && Array.isArray(e.arts) && e.arts.includes(id)); };
  /* 這一篇此刻要不要擋（只問本機；伺服器另外再擋一次）*/
  const dmOver = (k, id) => dmGuest(k) && !dmFree(k, id) && !dmRead().includes(id) && dmRead().length >= dmLim();
  async function sha256Hex(t) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t));
    return [...new Uint8Array(buf)].map((x) => x.toString(16).padStart(2, '0')).join('');
  }
  /* 開站就處理一次 ?tc=：比對成功才記；不論成不成功都把 ?tc 從網址拿掉（不留在書籤與分享裡） */
  S.unP = (async () => {
    let tc = ''; try { tc = new URLSearchParams(location.search).get('tc') || ''; } catch (e) { /* 舊瀏覽器 */ }
    if (!tc) return;
    try { history.replaceState(null, '', location.pathname + (location.hash || '')); } catch (e) { /* 忽略 */ }
    try {
      if (!/^[\w-]{4,40}$/.test(tc) || !(window.crypto && crypto.subtle)) return;
      const j = await fetchJson('articles/unlock.json');
      const h = await sha256Hex(tc);
      Object.keys(PRIV).forEach((k) => {
        const hs = j && j[k] && Array.isArray(j[k].sha256) ? j[k].sha256 : [];
        if (hs.includes(h)) { const m = (location.hash || '').match(/^#article\/([^/?]+)/); unlAdd(k, m ? decodeURIComponent(m[1]) : '', true, tc); }
      });
      window.dispatchEvent(new Event('tw:chunl'));
    } catch (e) { /* 讀不到就維持原狀：只能看連結那一篇 */ }
  })();
  /* 族群欄位：[{id,name}]；只收字串、長度有上限（id 拿來比對與當 data-*，一律 esc 後才進 HTML） */
  const cleanGroups = (g) => (Array.isArray(g) ? g : []).filter((x) => x && typeof x.id === 'string' && x.id && x.id.length <= 80 && x.name)
    .map((x) => ({ id: x.id, name: String(x.name).slice(0, 40) }));
  function loadIndex() {
    if (S.idx) return Promise.resolve(S.idx);
    if (!S.idxP) {
      S.idxP = artFile('index').then((j) => {
        const list = (j && Array.isArray(j.articles) ? j.articles : [])
          .filter((a) => a && okId(a.id) && CATS[a.cat] && okDate(a.date) && (!a.status || a.status === 'published'))
          .map((a) => Object.assign({}, a, { groups: cleanGroups(a.groups) }));
        /* 2026-11-26 Andy：「後面還沒發布的需要先隱藏」—— 日期還沒到的不進一般清單；
           同日 Andy：「其他後續的文章是隱藏的狀態顯示在上面，我也可看到」→ 另存 S.futIdx，只有站主的清單會併進來（排最上方、灰色＋未發布標籤） */
        S.futIdx = list.filter((a) => a.date > tpeToday()).map((a) => Object.assign(a, { fut: true }));
        for (let i = list.length - 1; i >= 0; i--) if (list[i].fut) list.splice(i, 1);
        list.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : String(a.id).localeCompare(String(b.id))));
        S.idx = { updated: j && j.updated, list }; S.idxErr = false; return S.idx;
      }).catch(() => { S.idxP = null; S.idxErr = true; return null; });
    }
    return S.idxP;
  }
  /* ------------------------------------------------------------------ 新文章的全文：只在會員後端（2026-10-16 防白嫖）
     索引裡 src:'api' 的文章，公開檔只有標題／分類／日期／族群，全文要 POST /v1/articles/get（帶登入權杖）才拿得到；
     訪客／註冊會員（0 篇）被伺服器 403、Plus 第 6 篇 402、Pro／管理者不限。次數由伺服器記，這裡只把伺服器回報的「已讀清單」併進快取給畫面用。
     舊的 4 篇（沒有 src）維持原樣：靜態 JSON、本機計數。 */
  const isRemote = (m) => !!m && m.src === 'api';
  /* 單篇暫時公開（2026-10-20，Andy：「暫時把這篇設成免費公開」，為了用訪客畫面錄功能影片）：index.json 那篇帶 "open": true。
     這個旗標**只管畫面**（卡片不上鎖、詳情頁不看額度直接去抓全文、不扣 Plus 額度）；真正放不放行由 Worker 自己的 OPEN_ARTICLE_IDS 決定
     （workers/account-api/articles.js，兩份清單由 anti_freeload.test.mjs 比對一致）。改這個旗標騙不到全文：Worker 不在清單上的照樣 401／403。
     關掉＝兩邊都拿掉、推 main。 */
  const isOpenArt = (m) => !!m && m.open === true;
  const legacyIds = () => new Set((S.idx ? S.idx.list : []).filter((a) => !isRemote(a)).map((a) => a.id));
  async function remoteGet(id, pub) {   // pub＝公開文章：沒登入也去問（Worker 不看權杖）
    const A = window.TwAccount, T = TQ();
    if (!A || !A.call || (!pub && (!A.user || !A.user()))) return { kind: 'auth' };
    const j = await A.call('/v1/articles/get', { id });
    if (!j) return { kind: 'net' };
    if (j.ok && j.open && j.post && j.post.title) return { kind: 'ok', d: Object.assign({}, j.post, { src: 'api' }) };   // 公開那篇：不帶額度欄位，不動本機計數
    const keep = legacyIds();
    if (T && Array.isArray(j.reads) && Object.prototype.hasOwnProperty.call(j, 'limit') && j.limit != null) { T.merge(AID, j.reads, (k) => !keep.has(k)); T.setLimit(AID, j.limit); }
    if (j.ok && j.post && j.post.title) return { kind: 'ok', d: Object.assign({}, j.post, { src: 'api' }) };
    if (j._s === 401 || j.error === 'auth') return { kind: 'auth' };
    if (j.error === 'quota') return { kind: 'quota' };
    if (j.error === 'forbidden') { if (T) T.setLimit(AID, 0); return { kind: 'forbidden' }; }
    if (j.error === 'not_found') return { kind: 'nf' };
    return { kind: 'net' };
  }
  function loadPost(id) {
    if (!okId(id)) return Promise.resolve(null);
    if (isRemote(S.idx && S.idx.list.find((a) => a.id === id))) return remoteGet(id).then((r) => (r.kind === 'ok' ? r.d : null));   // 管理者用：伺服器照樣驗身分
    if (S.posts[id]) return S.posts[id];
    S.posts[id] = artFile('posts/' + id).catch(() => { delete S.posts[id]; return null; });
    return S.posts[id];
  }
  /* 科技透明圈（隱藏分頁）：清單只有站主打開分頁時才讀；單篇用直接連結時，showPost 直接讀 articles/tech/<id>.json（不經清單）。
     欄位照一般文章（見 docs/tech_articles.md）；cat 一律當 tech，open:true＝不走額度。讀不到＝當作沒有。 */
  function loadTech() {   // 2026-11-15：所有 PRIV 頻道（tech、ligu…）的清單一起讀、併成一份，每篇帶自己的 cat；filtered() 依 cat 分開
    if (S.tech) return Promise.resolve(S.tech);
    if (!S.techP) S.techP = Promise.all(Object.keys(PRIV).map((k) => artFile(k + '/index').then((j) => ({ k, j })).catch(() => ({ k, j: null })))).then((rs) => {
      const list = [];
      const fut = [];
      rs.forEach(({ k, j }) => (j && Array.isArray(j.articles) ? j.articles : []).filter((a) => a && okId(a.id) && okDate(a.date))   // 未來日期（排程中、還沒發）不進清單（只給站主看，S.futTech）；直接連結照樣讀得到
        .forEach((a) => (a.date > tpeToday() ? fut : list).push(Object.assign({}, a, { cat: k, open: true, groups: cleanGroups(a.groups) }, a.date > tpeToday() ? { fut: true } : {}))));
      S.futTech = fut;
      list.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : String(a.id).localeCompare(String(b.id))));
      S.tech = { updated: rs.map((r) => r.j && r.j.updated).filter(Boolean).sort().pop(), list }; return S.tech;
    }).catch(() => { S.techP = null; return null; });
    return S.techP;
  }
  /* 直接連結：依 id 裡的頻道代號（YYYY-MM-DD-<key>-…）先試那個頻道，其他頻道當備援 */
  function loadUnlisted(id) {
    if (!okId(id)) return Promise.resolve(null);
    if (!S.unl[id]) {
      const ks = Object.keys(PRIV), hit = ks.find((k) => new RegExp('^\\d{4}-\\d{2}-\\d{2}-' + k + '-').test(id));
      const order = hit ? [hit].concat(ks.filter((k) => k !== hit)) : ks;
      const tryK = (i) => (i >= order.length ? Promise.resolve(null) : artFile(order[i] + '/' + id, { noTc: dmFree(order[i], id) })
        .then((d) => (d && d.title && Array.isArray(d.blocks) ? Object.assign({}, d, { id, cat: order[i] }) : tryK(i + 1)))
        .catch((e) => (e && e.quota ? { quota: true, id, cat: order[i] } : tryK(i + 1))));
      S.unl[id] = tryK(0).then((d) => { if (!d || d.quota) delete S.unl[id]; return d; });   // 額滿不快取：登入後要能重讀
    }
    return S.unl[id];
  }
  function loadTopics() {
    if (S.topics) return Promise.resolve(S.topics);
    if (!S.topicsP) S.topicsP = fetchJson('articles/topics.json').then((j) => { S.topics = { updated: j && j.updated, list: (j && Array.isArray(j.topics) ? j.topics : []).filter((t) => t && t.title) }; return S.topics; })
      .catch(() => { S.topicsP = null; return null; });
    return S.topicsP;
  }
  /* ------------------------------------------------------------------ 點閱次數（Andy 10-16：「需要新增點閱次數」）
     會員 Worker 的兩支公開 API（不需要登入，所以不帶權杖 t —— 也不經過 TwAccount.call，免得權杖失效時被當成登出）：
       POST {api}/v1/articles/view  {"id"} → {"ok":true,"id","views":N}   單篇打開時送一次；同一個瀏覽器分頁 30 分鐘內同一篇不重送（sessionStorage）
       POST {api}/v1/articles/stats {}     → {"views":{"<id>":N,…}}      列表頁載入時讀一次
     帳號 API 網址沒設定（repo 預設）、連不到、回非 2xx、格式不對 → 一律當作沒有數字，畫面上不寫（不顯示 0、不跳錯）。 */
  const VIEW_TTL = 30 * 60 * 1000;
  const acctApi = () => { const A = window.TwAccount; const u = A && typeof A.api === 'function' ? A.api() : ''; return typeof u === 'string' ? u : ''; };
  function apiPost(path, body) {
    const base = acctApi(); if (!base) return Promise.resolve(null);
    return fetch(base + path, { method: 'POST', headers: { 'content-type': 'text/plain' }, body: JSON.stringify(body || {}), credentials: 'omit' })
      .then((r) => (r.ok ? r.json() : null)).catch(() => null);
  }
  const putViews = (m) => { if (!m || typeof m !== 'object') return; S.views = S.views || {}; Object.keys(m).forEach((k) => { const v = Number(m[k]); if (okId(k) && Number.isFinite(v) && v >= 0) S.views[k] = Math.floor(v); }); };
  function loadStats(force) {
    if (!acctApi()) return Promise.resolve(null);
    if (S.statsP && !force && Date.now() - S.statsAt < 60e3) return S.statsP;
    S.statsAt = Date.now();
    S.statsP = apiPost('/v1/articles/stats', {}).then((j) => { if (j && j.views && typeof j.views === 'object') { S.statsOk = true; putViews(j.views); paintViews(); } return S.views; });
    return S.statsP;
  }
  function recordView(id) {
    if (!okId(id) || !acctApi()) return Promise.resolve(null);
    if (isAdminUser()) return loadStats();   // 11-26 Andy：站主自己看不算（Worker 端也擋：帶站主權杖的 view 不計數）
    let seen = 0; try { seen = Number(sessionStorage.getItem('tw.art.seen.' + id)) || 0; } catch (e) { seen = 0; }
    if (Date.now() - seen < VIEW_TTL) return loadStats();   // 30 分鐘內看過：不重送，只讀目前數字
    try { sessionStorage.setItem('tw.art.seen.' + id, String(Date.now())); } catch (e) { /* 私密視窗：照送 */ }
    return apiPost('/v1/articles/view', { id }).then((j) => {
      if (j && j.ok !== false && Number.isFinite(Number(j.views))) { putViews({ [id]: Number(j.views) }); paintViews(); }
      else { try { sessionStorage.removeItem('tw.art.seen.' + id); } catch (e) { /* 略 */ } }
      return S.views;
    });
  }
  /* ------------------------------------------------------------------ 單篇隱藏（2026-11-26，Andy：「每個文章都具備 隱藏功能 和觀看功能 隱藏功能只有我可以動」）
     名單在會員 Worker：/v1/articles/hidden（公開讀）、/v1/articles/hidden/put（站主寫，非站主 403）。
     一般人：清單不出現、直接連結顯示「此文章已隱藏」；站主：照常看得到，卡片變灰、眼睛劃線，點眼睛切換。 */
  S.hidIds = new Set();
  function loadHidIds(force) {
    if (!acctApi()) return Promise.resolve(S.hidIds);
    if (S.hidIdsP && !force && Date.now() - S.hidIdsAt < 60e3) return S.hidIdsP;
    S.hidIdsAt = Date.now();
    S.hidIdsP = apiPost('/v1/articles/hidden', {}).then((j) => { if (j && Array.isArray(j.ids)) S.hidIds = new Set(j.ids.filter(okId)); return S.hidIds; });
    return S.hidIdsP;
  }
  const artHid = (id) => S.hidIds.has(id);
  const ceyeHTML = (id) => { if (!isAdminUser()) return ''; const off = artHid(id); return `<span class="artceye${off ? ' off' : ''}" role="button" tabindex="0" data-hid="${esc(id)}" aria-pressed="${off ? 'true' : 'false'}" title="${off ? '這篇目前對外隱藏（一般人看不到），點一下恢復顯示' : '這篇目前對外顯示，點一下隱藏（一般人將看不到）'}">${off ? EYE_OFF : EYE_ON}</span>`; };
  async function toggleArtHide(id) {
    const hide = !artHid(id);
    const r = await acctCall('/v1/articles/hidden/put', { id, hide });
    if (!r || r._s !== 200 || !Array.isArray(r.ids)) { alert('隱藏設定沒有存成功（可能沒登入站主帳號或連不到伺服器），請再試一次'); return; }
    S.hidIds = new Set(r.ids.filter(okId)); S.hidIdsAt = Date.now(); S.hidIdsP = Promise.resolve(S.hidIds);
    const head = (location.hash || '').replace(/^#/, '').split('/')[0];
    if (head === 'articles') paintList();
    else $$('[data-hid="' + id + '"]').forEach((e) => { e.outerHTML = ceyeHTML(id); });
    $$('#artPost').forEach((p) => p.classList.toggle('arthidd', artHid(id)));
  }
  document.addEventListener('click', (ev) => {
    const e = ev.target && ev.target.closest && ev.target.closest('.artceye'); if (!e) return;
    ev.preventDefault(); ev.stopPropagation(); toggleArtHide(e.dataset.hid);
  }, true);
  document.addEventListener('keydown', (ev) => {
    const e = ev.target && ev.target.closest && ev.target.closest('.artceye'); if (!e || (ev.key !== 'Enter' && ev.key !== ' ')) return;
    ev.preventDefault(); ev.stopPropagation(); toggleArtHide(e.dataset.hid);
  }, true);
  /* 站主：單篇最近 24 小時逐時觀看（圖表庫 C 款直條）。資料只從 /v1/articles/stats/hourly（站主權杖）拿，一般人頁面上沒有這塊、也拿不到 */
  function hourlyHTML(j) {
    const hs = j.hours, W = 720, H = 150, L = 30, B = 26, T = 18, cw = (W - L - 6) / 24, bw = Math.min(12, cw * 0.6);
    const max = Math.max(1, ...hs), tot = hs.reduce((a, x) => a + x, 0), avg = tot / 24, y = (v) => T + (H - T - B) * (1 - v / max);
    const hh = (i) => new Date(j.end - (23 - i) * 3600e3 + 8 * 3600e3).getUTCHours();
    const mi = hs.indexOf(Math.max(...hs));
    let g = '';
    for (let k = 0; k <= 2; k++) { const v = (max * k) / 2, yy = y(v); g += `<line x1="${L}" x2="${W - 4}" y1="${yy}" y2="${yy}" class="gl"/><text x="${L - 4}" y="${yy + 4}" class="ax" text-anchor="end">${Math.round(v)}</text>`; }
    hs.forEach((v, i) => {
      const x = L + i * cw + (cw - bw) / 2, h0 = hh(i), yy = y(v);
      if (i) g += `<line x1="${L + i * cw}" x2="${L + i * cw}" y1="${T}" y2="${H - B}" class="sep"/>`;
      g += `<rect class="bar" data-i="${i}" x="${x.toFixed(1)}" y="${yy.toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(0, H - B - yy).toFixed(1)}" rx="3"><title>${String(h0).padStart(2, '0')}:00～${String((h0 + 1) % 24).padStart(2, '0')}:00　${v} 次（${tot ? Math.round((v / tot) * 100) : 0}%）</title></rect>`;
      if (i % 3 === 0) g += `<text x="${L + i * cw + cw / 2}" y="${H - B + 14}" class="ax" text-anchor="middle">${h0}時</text>`;
    });
    if (tot) { const ya = y(avg); g += `<line x1="${L}" x2="${W - 4}" y1="${ya}" y2="${ya}" class="avg"/>`; g += `<text x="${L + mi * cw + cw / 2}" y="${y(hs[mi]) - 4}" class="mx" text-anchor="middle">${hs[mi]}</text>`; }
    return `<section class="arthr" data-tot="${tot}"><h5>最近 24 小時逐時觀看<small>共 ${tot} 次・虛線＝每小時平均</small></h5>
<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="最近 24 小時逐時觀看次數"><defs><linearGradient id="artHrG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--cat-1,#22d3ee)"/><stop offset="1" stop-color="var(--cat-1,#22d3ee)" stop-opacity=".45"/></linearGradient></defs>${g}</svg></section>`;
  }
  /* 12-02 Andy：「這是在觀測流量那邊統計，觀眾不用看到」→ 單篇逐時圖只在管理區流量觀測（admin.js renderTraffic 呼叫）。
     清單依總觀看次數排行（前 30 篇），點一篇在原地展開該篇最近 24 小時逐時圖；資料只從站主權杖拿，非站主 Worker 回 403，畫面也不掛。 */
  S.hrOpen = new Map();   // 已展開的篇：id → 逐時資料（管理頁每次重畫都照原樣畫回，不重抓、不收合）
  function hrListHTML() {
    const all = [...(S.idx ? S.idx.list : []), ...(S.futIdx || [])];
    const tOf = new Map(all.map((a) => [a.id, a.title]));
    const ids = Object.keys(S.views || {}).filter((k) => (S.views[k] || 0) > 0).sort((x, y) => S.views[y] - S.views[x]).slice(0, 30);
    return `<section class="card arthrbox" id="admArtHr"><h3>單篇文章：最近 24 小時逐時觀看</h3><p class="use">依總觀看次數排行，點一篇展開該篇逐時圖（只有站主看得到；站主自己看不計）</p>`
      + (ids.length ? `<ol class="arthrls">${ids.map((k) => { const j = S.hrOpen.get(k); return `<li><button type="button" data-hrid="${esc(k)}" aria-expanded="${!!j}"><span class="t">${esc(tOf.get(k) || k)}</span><em>${S.views[k].toLocaleString('zh-TW')} 次</em></button><div class="arthrw"${j ? '' : ' hidden'}>${j ? hourlyHTML(j) : ''}</div></li>`; }).join('')}</ol>` : '<p class="use">還沒有觀看紀錄。</p>') + '</section>';
  }
  function mountHourly(host) {
    if (!host) return;
    if (!isAdminUser()) { host.innerHTML = ''; return; }
    css();
    host.onclick = (ev) => {
      const btn = ev.target.closest('button[data-hrid]'); if (!btn) return;
      const id = btn.dataset.hrid, w = btn.nextElementSibling, open = w.hidden;
      w.hidden = !open; btn.setAttribute('aria-expanded', String(open));
      if (!open) { S.hrOpen.delete(id); return; }
      w.innerHTML = '<p class="use">載入中…</p>';
      acctCall('/v1/articles/stats/hourly', { id }).then((j) => {
        if (!j || j._s !== 200 || !Array.isArray(j.hours) || j.hours.length !== 24) { w.innerHTML = '<p class="use">讀不到逐時資料（需站主登入）。</p>'; return; }
        S.hrOpen.set(id, j);
        const cur = document.querySelector(`#admArtHr button[data-hrid="${CSS.escape(id)}"]`);
        const ww = cur ? cur.nextElementSibling : w; ww.hidden = false; ww.innerHTML = hourlyHTML(j); if (cur) cur.setAttribute('aria-expanded', 'true');
      });
    };
    if (S.idx && S.statsOk) host.innerHTML = hrListHTML();   // 有快取：同步畫，重畫不閃
    Promise.all([loadIndex().catch(() => null), loadStats()]).then(() => { if (host.isConnected && isAdminUser() && !host.firstChild) host.innerHTML = hrListHTML(); });
  }
  /* 拿到數字之後只改畫面上的點閱格（不整頁重畫，免得清單捲動位置、輸入框焦點被打斷） */
  function paintViews() {
    $$('[data-vw]').forEach((el) => {
      const v = viewsOf(el.dataset.vw);
      if (v == null) { el.hidden = true; const t0 = el.querySelector('span'); if (t0) t0.textContent = ''; return; }
      el.hidden = false; const t = el.querySelector('span'); if (t) t.textContent = v.toLocaleString('zh-TW') + ' 次觀看';
    });
    $$('#artAdmList td[data-vwc]').forEach((td) => { const v = viewsOf(td.dataset.vwc); td.textContent = v == null ? '—' : v.toLocaleString('zh-TW'); });
  }
  window.addEventListener('tw:account-config', () => {   // 帳號 API 網址比文章頁晚就緒（直接開文章網址）：就緒時補讀
    const h = (location.hash || '').replace(/^#/, '').split('/');
    if (h[0] === 'articles' || h[0] === 'admin') loadStats(true);
    else if (h[0] === 'article' && S.cur && S.curData) recordOpen(S.cur);   // 沒授權（沒讀全文）的單篇不算點閱
  });
  /* 2026-10-16（Andy：「精選文章其他分頁有的功能 他也要有 例如導覽 限制」）：管理區可以把文章對某個方案關掉或限每日篇數
     （features.js art.read、art.cat.<類別>）。被擋住的那一篇讀者其實沒看到內文 —— 不算一次點閱，不然「哪篇文章最多人看」會被看不到的人灌高。
     判斷直接問權限與額度（TwPerm／TwQuota），不等鎖頭畫上去：鎖頭是下一個畫格才掛，等畫面會讓點閱晚送、數字晚出來。
     額度：今天這一篇已經算過 → 照常；還沒算、而且已經用滿 → 擋（跟 quota.js evaluate 同一條規則）。*/
  function artBlocked(cat) {
    const P = window.TwPerm, Q = window.TwQuota, h = location.hash || '';
    return ['art.read', 'art.cat.' + cat].some((fid) => {
      try {
        if (P && P.can && !P.can(fid)) return true;
        const lim = Q && Q.limit ? Q.limit(fid) : Infinity;
        if (!Number.isFinite(lim)) return false;
        const key = Q.unitKey(fid, h), used = Q.used(fid) || [];
        return !!key && !used.includes(key) && used.length >= lim;
      } catch (e) { return false; }
    });
  }
  function recordOpen(id, fresh) {   // fresh＝真的剛打開這一篇（showPost）；帳號 API 晚就緒的補送不再記一次流量細項
    if (S.cur !== id || (location.hash || '').replace(/^#/, '').split('/')[0] !== 'article') return;
    const cat = (S.curData && S.curData.id === id && S.curData.cat) || catOf(id);
    if (artBlocked(cat)) { loadStats(); return; }
    /* 流量觀測（管理區 → 精選文章分頁）的「被點最多的文章」：細項＝標題（account.js 會截成 24 字、拿掉引號等字元），一篇打開一次記一次 */
    try { if (fresh && window.TwT && S.curData && S.curData.id === id) window.TwT('read', S.curData.title || id); } catch (e) { /* 統計失敗不影響閱讀 */ }
    recordView(id);
  }
  /* 權限／身分晚到或換了（登入、登出、管理者改了範本）：列表重畫；單篇只在「讀不讀得到」的規則真的變了才重載（避免記額度又觸發重載的迴圈） */
  function regate() {
    const head = (location.hash || '').replace(/^#/, '').split('/')[0];
    if (head === 'articles') { if ($('#artList')) { paintList(); syncReads(); } }
    else if (head === 'article' && S.cur && S.sig && S.sig !== sigOf(access())) { const id = S.cur; S.cur = ''; showPost(id); }
  }
  window.addEventListener('tw:perm', regate);
  window.addEventListener('tw:account', regate);
  const catOf = (id) => { const a = S.idx && S.idx.list.find((x) => x.id === id); return a ? a.cat : ''; };

  /* 2026-10-16 Andy：「精選文章已經裡面有分頁，側邊子分頁就拿掉」→ 側欄沒有子項可亮，這裡只負責把殘留的 art-* 清掉
     （舊版快取的 app.js 還會掛 data-l4sub="art-…"，留著會讓母項變成「讓位給子項」的半亮樣式） */
  function markSub() {
    const r = document.documentElement;
    if (/^art-/.test(r.getAttribute('data-l4sub') || '')) r.removeAttribute('data-l4sub');
  }

  /* ------------------------------------------------------------------ 共用小片段 */
  const catT = (k) => (CATS[k] ? CATS[k].t : NW[k] ? NW[k].t : PRIV[k] ? PRIV[k].t : ALL_T);
  const badge = (cat) => `<span class="artbadge k-${CATS[cat] || PRIV[cat] ? cat : 'all'}">${icon(CATS[cat] || PRIV[cat] ? cat : 'all', 13)}${esc(catT(cat))}</span>`;
  const tagsHTML = (tags) => (Array.isArray(tags) && tags.length ? `<div class="arttags">${tags.slice(0, 8).map((t) => `<span>${esc(t)}</span>`).join('')}</div>` : '');
  const EYE = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  /* 點閱數：只有拿到有效數字才寫（API 失敗、沒有這一篇 → 不畫，不顯示 0） */
  /* 12-02 Andy：「科技透明圈卡沒有點擊次數」→ 查清是「沒顯示」不是「沒資料」：Worker /v1/articles/stats 只回有人看過的文章（站主自己看不計），
     科技透明圈多數篇還沒有紀錄，原本沒紀錄就整格藏起來。改成：統計讀成功後，沒紀錄的顯示「0 次觀看」；讀失敗（沒網路、Worker 掛）才藏。 */
  const viewsOf = (id) => { const v = S.views && S.views[id]; if (Number.isFinite(v) && v >= 0) return Math.floor(v); return S.statsOk && okId(id) ? 0 : null; };
  const vwHTML = (id) => { const v = viewsOf(id); return `<span class="artvw" data-vw="${esc(id)}" title="觀看次數"${v == null ? ' hidden' : ''}>${EYE}<span>${v == null ? '' : v.toLocaleString('zh-TW') + ' 次觀看'}</span></span>`; };
  /* ------------------------------------------------------------------ 分級（2026-10-16，功能鍵 art.read.n）
     Andy：「精選貼文限制給 Pro 可以看，Plus 只能所有類別共 5 篇，其他的只能看到標題」。
     · full（Pro、管理者、擁有者、會員系統沒開、預覽版）＝全文都能讀
     · quota（Plus）＝所有分類合計累計最多讀 N 篇全文；同一篇重讀不重算、打開過的永遠能讀（記在 quota.js 的 TwQuota.total，不歸零）
     · none（訪客、註冊會員）＝只看標題與分類
     沒授權的文章**不把全文放進 DOM**（不是 CSS 藏）：單篇頁連文章 JSON 都不去抓；列表卡片也不放摘要與副標。
     ⚠ 只擋畫面、非伺服器端：文章 JSON 是靜態公開檔，懂技術的人直接開網址還是拿得到（跟全站其他額度同一個限制）。 */
  const AID = 'art.read.n';
  const LOCK_IC = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path fill="currentColor" d="M5 7V5a3 3 0 1 1 6 0v2h.5A1.5 1.5 0 0 1 13 8.5v5a1.5 1.5 0 0 1-1.5 1.5h-7A1.5 1.5 0 0 1 3 13.5v-5A1.5 1.5 0 0 1 4.5 7H5zm1.5 0h3V5a1.5 1.5 0 1 0-3 0v2z"/></svg>';
  const CHK_IC = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M3 8.4l3.1 3.1L13 4.6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const TQ = () => (window.TwQuota && window.TwQuota.total) || null;
  /* 2026-10-16 防白嫖 fail-closed：計數模組（quota.js）沒載入（被擋掉、載入失敗）時，**不再全開**，照訪客算（只看標題）；
     只有「預覽版」與「會員系統根本沒開」（本機、沒設 account_config）才不鎖 */
  function noTotalFallback() {
    if (window.TW_PREVIEW) return { mode: 'full' };
    const A = window.TwAccount, c = window.TW_ACCOUNT_OVERRIDE || window.TW_ACCOUNT;
    if (A && A.on ? !A.on() : !(c && typeof c.api === 'string' && c.api)) return { mode: 'full' };
    return { mode: 'none', lim: 0, used: 0, ids: [], tier: 'guest', demo: '' };
  }
  function access() {
    const T = TQ(); if (!T) return noTotalFallback();
    const lim = T.limit(AID);
    if (lim === Infinity) return { mode: 'full' };
    const ids = T.used(AID);
    return { mode: lim > 0 ? 'quota' : 'none', lim, used: ids.length, ids, tier: T.tier(), demo: T.demo() };
  }
  const mayOpen = (a, id) => a.mode === 'full' || (a.mode === 'quota' && (a.ids.includes(id) || a.used < a.lim));
  const isOpened = (a, id) => a.mode === 'full' || (a.mode === 'quota' && a.ids.includes(id));
  const sigOf = (a) => a.mode + ':' + (a.lim == null ? '' : a.lim);
  function tierName(t) {
    if (t === 'guest') return '訪客'; if (t === 'free') return '註冊會員'; if (t === 'plus') return 'Plus'; if (t === 'pro') return 'Pro';
    const P = window.TwPerm; const n = P && P.state && P.state().planName; return n || t || '會員';
  }
  /* 「Plus 可以讀幾篇」寫在卡片上的數字：讀建議方案的 Plus 範本（沒有就 5） */
  function plusN() {
    const pr = window.TW_PLAN_PRESETS, t = pr && (pr.tiers || []).find((x) => x.key === 'plus'), v = t && t.feats && t.feats[AID];
    return Number.isInteger(v) && v > 0 && v < 999 ? v : 5;
  }
  /* 沒授權時單篇頁內文處放的升級提示卡（沿用 qcard.js 的 .qcard 款式）*/
  function lockOpts(a) {
    const n = plusN();
    if (a.mode === 'dm') {
      return { kind: 'lock', kick: '訪客・IG 私訊專屬', title: '今天可讀的 ' + a.lim + ' 篇已讀完',
        sub: '從 IG 私訊連結進站的訪客，每天可讀 ' + a.lim + ' 篇頻道文章全文，明天自動恢復。免費註冊並登入，就能看頻道全部文章。', lh: '免費註冊後',
        items: [{ t: '頻道全部文章', s: '不限篇數' }, { t: '更多工具', s: '更多每日使用次數' }],
        btn: '免費註冊／登入', href: '#pricing/need/art.dm.n', btnCls: 'qactgo' };
    }
    if (a.mode === 'none') {
      return { kind: 'lock', kick: tierName(a.tier) + '・精選文章', title: '這篇文章的全文需要 Plus 以上',
        sub: '目前的身分只能看標題與分類，摘要與內文不會顯示。', lh: '這些方案可以讀全文',
        items: [{ t: 'Plus', s: '累計 ' + n + ' 篇全文（所有分類合計）' }, { t: 'Pro', s: '全文不限篇數' }],
        btn: a.tier === 'guest' ? '登入或升級' : '升級 Plus', href: '#pricing/need/' + AID, btnCls: 'qactgo' };
    }
    return { kind: 'lock', kick: tierName(a.tier) + '・精選文章全文額度', title: '全文額度 ' + a.used + '／' + a.lim + ' 篇已用完',
      sub: '額度是所有分類合計、累計計算（不是每日，不會重置）。已經打開過的文章可以隨時重讀，其他文章只顯示標題。',
      lh: '升級後', items: [{ t: 'Pro', s: '全文不限篇數' }], btn: '升級 Pro', href: '#pricing/plan/pro', btnCls: 'qactgo' };
  }
  /* 等會員權限載入完再決定（不然訪客第一次進來，權限還沒回就先當「全開」把全文抓下來）。連不到伺服器時最多等 4 秒，之後照全站慣例放行（perm.js：寧可多給，不要誤鎖） */
  function permReady() {
    const P = window.TwPerm, A = window.TwAccount;
    if (!P || !A || !A.on || !A.on() || window.TW_PREVIEW || (P.owner && P.owner()) || P.state().src !== 'default') return Promise.resolve();
    return new Promise((res) => { let n = 0; const t = setInterval(() => { if (P.state().src !== 'default' || ++n > 40) { clearInterval(t); res(); } }, 100); });
  }
  const cardHTML = (a, acc) => {
    acc = acc || access();
    const free = isOpenArt(a), open = free || isOpened(acc, a.id), may = mayOpen(acc, a.id);
    const lk = free ? (acc.mode === 'full' ? '' : `<div class="lk ok free">${CHK_IC}<span>限時公開，免登入看全文</span></div>`)
      : open ? (acc.mode === 'full' ? '' : `<div class="lk ok">${CHK_IC}<span>已解鎖，可隨時重讀</span></div>`)
      : `<div class="lk">${LOCK_IC}<span>${may ? `點開會用掉 1 篇額度（剩 ${acc.lim - acc.used} 篇）` : acc.mode === 'none' ? '全文需 Plus 以上' : '額度已用完・只顯示標題'}</span></div>`;
    return `<a class="artc k-${esc(a.cat)}${open ? '' : ' lkd'}${artHid(a.id) || a.fut ? ' hidd' : ''}"${free ? ' data-free="1"' : ''} href="#article/${encodeURIComponent(a.id)}" data-id="${esc(a.id)}" data-cat="${esc(a.cat)}" data-date="${esc(a.date)}" data-lock="${open ? 0 : 1}" data-groups="${esc((a.groups || []).map((g) => g.id).join(' '))}" title="${esc(a.title)}">
    <span class="wm">${icon(a.cat, 96)}</span>
    <div class="r1">${badge(a.cat)}<span class="d">${esc(a.date)}</span><span class="rm" title="閱讀時間">約 ${esc(Number(a.reading_min) || 1)} 分鐘</span>${ceyeHTML(a.id)}</div>${a.fut ? `<div class="artst fut">未發布・${esc(Number(a.date.slice(5, 7)) + '/' + Number(a.date.slice(8, 10)))} 上架</div>` : artHid(a.id) ? '<div class="artst">已隱藏</div>' : ''}
    <div class="tt">${esc(a.title)}</div>${open && a.subtitle ? `<div class="st">${esc(a.subtitle)}</div>` : ''}
    ${open && a.summary ? `<div class="sm">${esc(a.summary)}</div>` : ''}${lk}
    <div class="fr"><div class="ft">${(a.groups || []).slice(0, 4).map((g) => `<span class="artgp">${esc(g.name)}</span>`).join('')}${(a.groups || []).length ? '' : (Array.isArray(a.tags) ? a.tags.slice(0, 5).map((t) => `<span class="artgp">${esc(t)}</span>`).join('') : '')}</div>${vwHTML(a.id)}</div></a>`;
  };
  /* 10-16 Andy：「不必要資訊改成收合，像是相關連結」→ 文末「站內相關頁面／資料來源／同類別其他文章」預設收起（手機準則 5：使用者展開過才記住） */
  const FOLD_KEY = 'tw.art.fold';
  const foldOpen = (k) => { try { return (JSON.parse(localStorage.getItem(FOLD_KEY) || '{}') || {})[k] ? ' open' : ''; } catch (e) { return ''; } };
  document.addEventListener('toggle', (e) => {
    const d = e.target; if (!d || !d.classList || !d.classList.contains('artfold')) return;
    try { const m = JSON.parse(localStorage.getItem(FOLD_KEY) || '{}') || {}; m[d.dataset.fold] = d.open ? 1 : 0; localStorage.setItem(FOLD_KEY, JSON.stringify(m)); } catch (err) { /* 私密視窗：只這次有效 */ }
  }, true);
  const DISC = 'ⓘ 本站文章為公開資訊與產業知識的整理，不構成任何投資建議；內容以資料來源發布時點為準，投資前請自行查證並評估風險。';

  /* ------------------------------------------------------------------ 列表頁 */
  /* ★ 10-16 拿掉「最新一篇放大成 2×2 焦點卡」（Andy：「這邊的大小需要一致」）：所有卡片同一尺寸，見 .artlist／.artc 的 CSS */
  function ensureRange() { if (S.from == null || S.to == null) { const d = defRange(); S.from = d.from; S.to = d.to; } }
  function resetFilters() { const d = defRange(); S.stage = 'all'; S.tg = 'all'; S.q = ''; S.from = d.from; S.to = d.to; S.grp = new Set(); if (S.ms) S.ms.set({ selected: [] }); }
  function filtered(cat, ignoreCat, noGrp, kind) {
    const q = S.q.trim().toLowerCase();
    const own = isAdminUser();
    let src = PRIV[cat] && !ignoreCat ? (canPriv(cat) && S.tech ? S.tech.list : []) : (S.idx ? S.idx.list : []);   // 隱藏分頁的清單另外來；「全部文章」永遠只看 index.json
    if (own) src = src.concat((PRIV[cat] && !ignoreCat ? S.futTech : S.futIdx) || []);   // 11-26 站主看得到還沒上架的
    const kd = cat === 'tech' && !ignoreCat ? (kind || S.kind) : '';   // 12-01 科技透明圈：影片／文章分開
    return src.filter((a) => (own || !artHid(a.id)) && (!kd || (kd === 'text') === isText(a))
      && (kd === 'text' ? (kind || S.tg === 'all' || tcgOf(a) === S.tg) : (S.stage === 'all' || stageOf(a) === S.stage)) && (ignoreCat || cat === 'all' || a.cat === cat)
      && (!q || String(a.title).toLowerCase().includes(q))
      && (a.fut || PRIV[cat] || ((!S.from || a.date >= S.from) && (!S.to || a.date <= S.to)))   // 頻道隱藏分頁只有站主看、篇數少，不套日期區間；未上架的（站主才有）不套
      && (noGrp || !S.grp.size || (a.groups || []).some((g) => S.grp.has(g.id))));
  }
  /* 11-26 Andy：「這邊篩選需要依據當前頁面進行」→ 族群選項與篇數只算目前分頁＋目前其他條件（不含族群本身）的文章 */
  function groupStats() {
    const m = new Map();
    filtered(S.cat, false, true).forEach((a) => (a.groups || []).forEach((g) => { const o = m.get(g.id) || { id: g.id, name: g.name, n: 0 }; o.n += 1; m.set(g.id, o); }));
    return [...m.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, 'zh-Hant'));
  }
  /* 2026-10-16（Andy：「精選文章其他分頁有的功能 他也要有」）：卡片標題旁的「?」跟全站同一套（app.js wireHowto 委派、跳出式），
     內容寫到「所以我該怎麼用」；條列 ≤5 條、每條 ≤30 字（_uitest「說明精簡」的量法）。App 比這支早載入；萬一沒有就退回純條列。*/
  const HOW_ART = (() => {
    const q = '這一頁回答：網站整理過的文章有哪些、各在講什麼';
    const li = ['上方分頁切類別，分頁上的數字＝目前條件下的篇數', '關鍵字、族群、日期三個條件一起作用', '卡片上的眼睛圖示＝這篇被打開過幾次',
      '所以：先挑類別或族群縮小範圍，再點卡片讀全文', '讀完點「相關族群」，看提到同一族群的其他文章'];
    const A = window.App;
    return A && A.howHTML ? A.howHTML(q, li) : `<b class="howq">${esc(q)}</b><ul>${li.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`;
  })();
  const HOW_PRE = (() => {
    const q = '這一頁回答：開盤前最受關注的 5 則消息是什麼';
    const li = ['每天一張卡：5 則標題，色塊＝分類（新聞、事件、科技、總經）', '點標題直接開原文；較早的日子點日期列就在原地展開', '右上「複製整包」＝一段純文字（分類｜標題＋連結）',
      '所以：開盤前先掃這 5 則，要轉給別人就按複製貼上', '消息只是背景，進出場仍看資金流向與技術面'];
    const A = window.App;
    return A && A.howHTML ? A.howHTML(q, li) : `<b class="howq">${esc(q)}</b><ul>${li.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`;
  })();
  const HOW_POST = (() => {
    const q = '這一頁回答：收盤後最受關注的消息是什麼';
    const li = ['每天一張卡：當天收盤後整理的幾則標題，色塊＝分類（新聞、事件、科技、總經）', '點標題直接開原文；較早的日子點日期列就在原地展開', '右上「複製整包」＝一段純文字（分類｜標題＋連結）',
      '所以：收盤後掃一遍，對照隔天早上的盤前消息，看哪些事還在延燒', '消息只是背景，進出場仍看資金流向與技術面'];
    const A = window.App;
    return A && A.howHTML ? A.howHTML(q, li) : `<b class="howq">${esc(q)}</b><ul>${li.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`;
  })();
  const EYE_ON = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  const EYE_OFF = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M9.9 4.2A10 10 0 0 1 12 4c6.5 0 10 8 10 8a17 17 0 0 1-3.2 4.4"/><path d="M6.6 6.6A17 17 0 0 0 2 12s3.5 8 10 8a9.7 9.7 0 0 0 5.4-1.6"/><path d="M14.1 14.1a3 3 0 1 1-4.2-4.2"/><path d="m2 2 20 20"/></svg>';
  /* 11-26 上中下游分類（Andy：「並且要幫我類別分類 例如半導體上 中下游等等 其他」）：索引欄位 chain_stage，缺值＝其他；單選＋全部 */
  const STAGES = [['all', '全部'], ['up', '半導體上游'], ['mid', '半導體中游'], ['down', '半導體下游'], ['ai', 'AI 伺服器與應用'], ['other', '其他']];
  const STAGE_TIP = { up: 'IC 設計／IP／EDA、材料（矽晶圓、光罩、光阻、化學品、氣體）、設備', mid: '晶圓製造與各製程步驟、晶圓代工、記憶體', down: '封裝、測試、先進封裝、載板', ai: '伺服器、散熱、電源、光通訊、網路', other: '待遇、產業總覽、無法歸類者' };
  const stageOf = (a) => { const v = a && a.chain_stage; return STAGES.some((x) => x[0] === v && v !== 'all') ? v : 'other'; };
  S.stage = 'all';
  /* ★ 2026-12-01 科技透明圈「文章」入口（Andy：「精選內容要多一個文章入口，和影片分開放，把做過的文章都放那邊」「文章需要按照類別分」）：
     tech 分頁上方多一排「影片｜文章」；影片＝原本 62 篇影片文章（照舊依上中下游分），文章＝索引帶 kind:"article" 的純文字長文（私訊完整文章等），
     依輪播七大主群分類（索引欄位 tcg＝c1～c7，缺值＝其他），可單選篩選、清單也依主群分段收合。
     網址：#articles/tech（影片）、#articles/tech/text（文章）。功能鍵 art.ch.tech.text（features.js）：訪客關。驗收：_uitest「科技透明圈文章入口」。 */
  S.kind = 'video'; S.tg = 'all';
  const TCG = [['all', '全部'], ['c1', '缺人與職缺冷熱'], ['c2', '入行門檻'], ['c3', '起薪與整體薪酬'], ['c4', '選科系與升學'], ['c5', '工作現場與留任'], ['c6', '求職流程'], ['c7', '長期出路與國際'], ['c0', '其他']];
  const tcgOf = (a) => { const v = a && a.tcg; return TCG.some((x) => x[0] === v && v !== 'all') ? v : 'c0'; };
  const isText = (a) => !!(a && a.kind === 'article');
  const techKind = () => S.cat === 'tech';   // 只有科技透明圈分頁分影片／文章
  /* 12-02 Andy：「文章部分先拿掉」→ 常數開關：false＝只留影片清單，原本「影片｜文章」那排換成 LOGO＋IG 入口；
     改 true 就整組切換與七大類別鈕原樣回來（資料、文章 JSON、功能鍵都沒刪）。#articles/tech/text 關著時導回 #articles/tech。 */
  const TC_TEXT_ON = false;
  const TC_IG = 'https://www.instagram.com/tech_01010909/';
  function paintKind(root) {
    const igh = $('#artIgH', root);   // 12-02 Andy「手機板太不明顯」附圖指定：手機版 IG 入口放「精選文章」標題右邊空白處（樣式在 m4/20261202-tc-ig.css，桌機不顯示）
    if (igh) { igh.hidden = !(techKind() && !TC_TEXT_ON); if (!igh.hidden && !igh.firstChild) igh.innerHTML = `${icon('tech', 22)}<b>IG</b><small>@tech_01010909</small>`; }
    const box = $('#artKind', root); if (!box) return;
    box.hidden = !techKind(); if (box.hidden) return;
    if (!TC_TEXT_ON) { box.hidden = true; box.innerHTML = ''; box.onclick = null; return; }   // 12-02 Andy「放這邊太浪費空間」→ IG 入口縮成小膠囊、併到 #artStage 分類鈕列最右（paintStage）
    const n = (k) => filtered('tech', false, false, k).length;
    box.innerHTML = [['video', '影片'], ['text', '文章']].map(([k, t]) => `<button type="button" role="tab" data-kind="${k}" class="${S.kind === k ? 'on' : ''}" aria-selected="${S.kind === k}">${esc(t)}<em>${S.tech ? n(k) : ''}</em></button>`).join('');
    box.onclick = (ev) => { const b = ev.target.closest('button[data-kind]'); if (!b || b.dataset.kind === S.kind) return; const h = b.dataset.kind === 'text' ? '#articles/tech/text' : '#articles/tech'; if (location.hash !== h) location.hash = h; };
  }
  const STG_KEY = 'tw.art.stgfold';
  const stgFold = () => { try { return JSON.parse(localStorage.getItem(STG_KEY) || '{}') || {}; } catch (e) { return {}; } };
  function paintStage(root) {
    const box = $('#artStage', root); if (!box) return;
    if (techKind() && S.kind === 'text') {
      box.setAttribute('aria-label', '文章類別');
      box.innerHTML = TCG.map(([k, t]) => `<button type="button" data-tg="${k}" class="${S.tg === k ? 'on' : ''}" aria-pressed="${S.tg === k}">${esc(t)}</button>`).join('');
      box.onclick = (ev) => { const b = ev.target.closest('button[data-tg]'); if (!b) return; S.tg = b.dataset.tg; paintStage(root); paintList(); };
      return;
    }
    box.setAttribute('aria-label', '產業鏈分類');
    box.innerHTML = STAGES.map(([k, t]) => `<button type="button" data-stage="${k}" class="${S.stage === k ? 'on' : ''}" aria-pressed="${S.stage === k}"${STAGE_TIP[k] ? ` title="${esc(STAGE_TIP[k])}"` : ''}>${esc(t)}</button>`).join('')
      + (techKind() && !TC_TEXT_ON ? `<a class="tcigl" href="${TC_IG}" target="_blank" rel="noopener noreferrer" aria-label="開啟科技透明圈 Instagram @tech_01010909（新分頁）">${icon('tech', 20)}<span class="tcigt"><b>IG</b><small>@tech_01010909</small></span></a>` : '');
    box.onclick = (ev) => { const b = ev.target.closest('button[data-stage]'); if (!b) return; S.stage = b.dataset.stage; paintStage(root); paintList(); };
  }
  function skeletonList(root) {
    root.innerHTML = `
<div class="card artcard" id="artCard">
  <div class="row spread"><h3>精選文章 <small id="artUpd"></small> <button class="howbtn pop" data-how="artlist" data-ttl="精選文章怎麼看" type="button" aria-label="精選文章怎麼看">?</button></h3><a class="tcigh" id="artIgH" href="https://www.instagram.com/tech_01010909/" target="_blank" rel="noopener noreferrer" aria-label="開啟科技透明圈 Instagram @tech_01010909（新分頁）" hidden></a></div>
  <div class="howtxt" id="how-artlist" hidden>${HOW_ART}</div>
  <div class="howtxt" id="how-artpre" hidden>${HOW_PRE}</div>
  <div class="howtxt" id="how-artpost" hidden>${HOW_POST}</div>
  <div class="nbsw" id="artCats" role="tablist" aria-label="文章分類">
    ${TAB_KEYS.map((k) => `<button type="button" role="tab" class="k-${k}" data-cat="${k}" data-s="${esc(CAT_S[k])}" title="${esc(catT(k))}">${icon(k, 15)}<span>${esc(catT(k))}</span><em></em><span class="arteye" role="button" tabindex="0" hidden data-cat="${k}">${EYE_ON}</span></button>`).join('')}
  </div>
  <div class="nbbody">
    <div id="artPre"></div>
    <div id="artQuota" hidden></div>
    <div class="artkind" id="artKind" role="tablist" aria-label="影片或文章" hidden></div>
    <div class="artstage" id="artStage" role="group" aria-label="產業鏈分類"></div>
    <div class="artflt">
      <input type="search" id="artQ" placeholder="搜尋標題關鍵字" aria-label="搜尋標題關鍵字" autocomplete="off">
      <div id="artGrp" hidden></div>
      <label>從 <input type="date" id="artFrom" aria-label="開始日期"></label>
      <label>到 <input type="date" id="artTo" aria-label="結束日期"></label>
      <button type="button" class="btn small" id="artClr" title="回到預設：近一個月、全部族群、不限關鍵字">清除篩選</button>
      <span class="cnt"><span class="rg" id="artRange"></span><span id="artCount" aria-live="polite"></span></span>
    </div>
    <div class="artmain">
      <div class="artlist" id="artList"></div>
    </div>
  </div>
  <p class="artfoot">${esc(DISC)}</p>
</div>`;
    const q = $('#artQ', root), f = $('#artFrom', root), t = $('#artTo', root);
    q.addEventListener('input', () => { S.q = q.value; paintList(); });
    f.addEventListener('change', () => { S.from = okDate(f.value) ? f.value : ''; paintList(); });
    t.addEventListener('change', () => { S.to = okDate(t.value) ? t.value : ''; paintList(); });
    $('#artClr', root).onclick = () => { resetFilters(); paintStage(root); paintList(); };
    paintStage(root);
    $$('#artCats>button', root).forEach((b) => {
      b.onclick = () => { const h = b.dataset.cat === 'all' ? '#articles' : '#articles/' + b.dataset.cat; if (location.hash !== h) location.hash = h; };
    });
    S.ms = null;
  }
  function mountGroups(root) {
    const host = $('#artGrp', root); if (!host) return;
    const gs = groupStats();
    const have = new Set(gs.map((g) => g.id));
    if ([...S.grp].some((g) => !have.has(g))) S.grp = new Set([...S.grp].filter((g) => have.has(g)));   // 換分頁後不存在的族群自動取消
    host.hidden = !gs.length;
    if (!gs.length || !window.TwMS) return;
    const items = gs.map((g) => ({ v: g.id, t: g.name, n: g.n }));
    if (!S.ms || S.ms.host !== host) {
      S.ms = window.TwMS.mount(host, { id: 'artGroups', label: '族群', items, selected: [...S.grp], placeholder: '搜尋族群…', width: '12em',
        onChange: (set) => { S.grp = set ? new Set(set) : new Set(); paintList(); } });
    } else S.ms.set({ items, selected: [...S.grp] });
  }
  function paintSide(root) {
    const side = $('#artSide', root); if (!side || !S.idx) return;   // 11-26 起清單頁不放 #artSide，這支自然不做事
    /* 11-23 Andy：快速瀏覽只有站主看得到；讀者／訪客完全不渲染，卡片格線吃滿原本側欄的寬度（.noside） */
    const own = isAdminUser() || !!window.TW_PREVIEW, mn = side.parentNode;
    if (mn && mn.classList) mn.classList.toggle('noside', !own);
    if (!own) { side.innerHTML = ''; return; }
    const pool = filtered('all', true);
    const mx = Math.max(1, ...CAT_KEYS.map((k) => pool.filter((a) => a.cat === k).length));
    const gs = groupStats().slice(0, 14);
    const recent = S.idx.list.slice(0, 5);
    side.innerHTML = `
<section><h5>分類篇數（目前篩選）</h5>${CAT_KEYS.map((k) => { const n = pool.filter((a) => a.cat === k).length;
      return `<button type="button" class="cr k-${k}${S.cat === k ? ' on' : ''}" data-cat="${k}">${icon(k, 16)}<span>${esc(catT(k))}</span><b>${n}</b><span class="bar"><i style="width:${Math.round(100 * n / mx)}%"></i></span></button>`; }).join('')}</section>
${gs.length ? `<section><h5>熱門族群</h5><div class="gps">${gs.map((g) => `<button type="button" data-gid="${esc(g.id)}" class="${S.grp.has(g.id) ? 'on' : ''}" title="只看提到「${esc(g.name)}」的文章">${esc(g.name)}<em>${g.n}</em></button>`).join('')}</div></section>` : ''}
<section class="rc"><h5>最近更新</h5>${recent.map((a) => `<a class="k-${esc(a.cat)}" href="#article/${encodeURIComponent(a.id)}" title="${esc(a.title)}">${icon(a.cat, 14)}<span>${esc(a.title)}</span><small>${esc(a.date)}</small></a>`).join('')}</section>`;
    $$('.cr', side).forEach((b) => { b.onclick = () => { const h = '#articles/' + b.dataset.cat; if (location.hash !== h) location.hash = h; }; });
    $$('.gps button', side).forEach((b) => {
      b.onclick = () => { const id = b.dataset.gid; if (S.grp.has(id)) S.grp.delete(id); else S.grp.add(id); if (S.ms) S.ms.set({ selected: [...S.grp] }); paintList(); };
    });
  }
  /* 列表頁頂端的額度條：Pro／管理者（full）不顯示；Plus 顯示「已讀 k／N 篇・剩幾篇」＋分段條；訪客、註冊會員顯示「只能看標題」＋升級鈕 */
  function paintQuota(root, acc) {
    const el = $('#artQuota', root); if (!el) return;
    if (acc.mode === 'full') { el.hidden = true; el.innerHTML = ''; el.dataset.mode = 'full'; return; }
    const n = plusN(), name = tierName(acc.tier);
    let h;
    if (acc.mode === 'none') {
      h = `<span class="qk">${LOCK_IC}${esc(name)}</span><span class="qs">目前只能看<b>標題與分類</b>。全文需 Plus 以上：Plus 所有分類合計累計可讀 <b>${n}</b> 篇全文（不是每日），Pro 全文不限篇數。</span>`
        + `<a class="qgo" href="#pricing/need/${AID}">${acc.tier === 'guest' ? '登入或升級' : '升級 Plus'}</a>`;
    } else {
      const segs = Math.min(10, acc.lim), lit = Math.min(segs, Math.ceil(Math.min(acc.used, acc.lim) / (acc.lim / segs) - 1e-9)), left = Math.max(0, acc.lim - acc.used);
      h = `<span class="qk">${LOCK_IC}${esc(name)} 全文額度</span><span class="qb" role="progressbar" aria-label="已讀全文篇數" aria-valuemin="0" aria-valuemax="${acc.lim}" aria-valuenow="${acc.used}">${Array.from({ length: segs }, (_, i) => `<i class="${i < lit ? 'on' : ''}"></i>`).join('')}</span>`
        + `<span class="qs">已讀 <b>${acc.used}／${acc.lim}</b> 篇・剩 <b>${left}</b> 篇（所有分類合計、累計不是每日，不會重置）。打開過的永遠能重讀，其餘文章只顯示標題。</span>`
        + (left === 0 ? '<a class="qgo" href="#pricing/plan/pro">升級 Pro 不限篇數</a>' : '');
    }
    if (acc.demo) h += `<span class="qdemo">預覽示範身分：${esc(tierName(acc.demo))}（網址加 ?demo_tier=guest／free／plus／pro 切換，?demo_tier=off 取消；計數與正式資料分開）</span>`;
    el.dataset.mode = acc.mode; el.dataset.used = String(acc.used || 0); el.dataset.lim = String(acc.lim == null ? '' : acc.lim);
    el.innerHTML = h; el.hidden = false;
  }
  function paintList() {
    const root = document.getElementById('v-articles'); if (!root || !$('#artList', root)) return;
    ensureRange();
    const q = $('#artQ', root), f = $('#artFrom', root), t = $('#artTo', root);
    if (q.value !== S.q) q.value = S.q;
    if (f.value !== S.from) f.value = S.from;
    if (t.value !== S.to) t.value = S.to;
    // 跟預設不同的篩選＝外框換色（style_guide 八：狀態用顏色不用文字）；預設日期區間不算「改過」
    const D = defRange();
    q.classList.toggle('chg', !!S.q.trim()); f.classList.toggle('chg', S.from !== D.from); t.classList.toggle('chg', S.to !== D.to);
    f.max = S.to || ''; t.min = S.from || '';
    const rg = $('#artRange', root);
    rg.textContent = (S.from || '不限') + ' ～ ' + (S.to || '不限');
    rg.dataset.from = S.from || ''; rg.dataset.to = S.to || '';
    $$('#artCats>button', root).forEach((b) => {
      const on = b.dataset.cat === S.cat;
      b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false');
      const em = $('em', b); if (em) em.textContent = S.idx && !NW[b.dataset.cat] && !(PRIV[b.dataset.cat] && !S.tech) ? String(filtered(b.dataset.cat).length) : '';
    });
    paintHide(root);
    const isPre = !!NW[S.cat];
    const card = $('#artCard', root); if (card) { card.classList.toggle('pre', isPre); card.dataset.cat = S.cat; card.dataset.kind = techKind() ? S.kind : ''; if (dmGuest(S.cat)) card.dataset.dm = '1'; else delete card.dataset.dm; }
    paintKind(root); paintStage(root);
    const hb = $('.howbtn', card || root); if (hb) { hb.dataset.how = isPre ? NW[S.cat].how : 'artlist'; hb.dataset.ttl = isPre ? NW[S.cat].t + '怎麼看' : '精選文章怎麼看'; hb.setAttribute('aria-label', hb.dataset.ttl); }
    if (isPre) { paintPre(root); return; }
    const box = $('#artList', root), cnt = $('#artCount', root);
    if (!S.idx) {
      box.innerHTML = S.idxErr ? '<div class="artempty">文章清單暫時讀不到，請稍後重新整理。</div>' : '<div class="artempty">載入中…</div>';
      cnt.textContent = ''; return;
    }
    mountGroups(root);
    $('#artUpd', root).textContent = S.idx.updated ? '更新 ' + S.idx.updated : '';
    const list = filtered(S.cat);
    cnt.innerHTML = `共 <b>${list.length}</b> 篇`;
    cnt.dataset.n = String(list.length);
    const dirty = !!(S.q.trim() || S.from !== D.from || S.to !== D.to || S.grp.size);
    const acc = access();
    paintQuota(root, acc);
    /* 10-17 Andy：「這邊不同類型需要線條隔開」→ 「全部文章」依類型分段（快訊 → 產業鏈 → 知識），每段上方一條分隔線＋類型名稱與篇數；
       只有一種類型、或在單一類型分頁時照舊一整片。卡片仍在 #artList 底下（.artc），每段自己一個同樣規格的格線（.artgrid）。 */
    /* 11-26 Andy：「我並沒有看到依據上中下游或是其他類別做分類，他是可以收納的」→ 清單依上中下游分組，每組標題＋篇數、點標題收合／展開
       （預設收起、使用者展開過才記住；只有一組時直接展開 —— CLAUDE.md 手機五條第 5 條）。
       站主：還沒上架與手動隱藏的文章另成一組「未發布／已隱藏」排最上方。 */
    const own = isAdminUser();
    const pend = own ? list.filter((a) => a.fut || artHid(a.id)) : [];
    const rest = list.filter((a) => !pend.includes(a));
    const secs = [];
    if (pend.length) secs.push({ k: 'pend', t: '未發布／已隱藏（只有站主看得到）', l: pend });
    if (techKind() && S.kind === 'text') TCG.slice(1).forEach(([k, t]) => { const l = rest.filter((a) => tcgOf(a) === k); if (l.length) secs.push({ k: 'tg-' + k, t, l }); });
    else STAGES.slice(1).forEach(([k, t]) => { const l = rest.filter((a) => stageOf(a) === k); if (l.length) secs.push({ k, t, l }); });
    const fo = stgFold();
    /* 12-02 修「卡片溢出壓頁尾」：清單一律包成分段（section＞.artgrid），只剩一段時原本沒加 grouped，整段被當成固定列高（236px）的一格，
       卡片從框底溢出、蓋到頁尾（科技透明圈文章 3 篇全在「未發布」、或篩到只剩一個上中下游時都會發生）。有清單就一律 grouped。 */
    box.classList.toggle('grouped', secs.length > 0);
    box.innerHTML = !list.length ? '' : secs.map((x) => {
      /* 12-03：「未發布／已隱藏」一律預設收起（就算只剩這一組），展開過才記住 */
      const open = x.k === 'pend' ? !!fo.pend : (secs.length === 1 || !!fo[x.k]);
      return `<section class="artsec artstg s-${x.k}" data-stage="${x.k}"><button type="button" class="artsech" aria-expanded="${open}" data-stg="${x.k}"><span class="chev" aria-hidden="true">${open ? '▾' : '▸'}</span><span>${esc(x.t)}</span><em>${x.l.length} 篇</em></button><div class="artgrid"${open ? '' : ' hidden'}>${x.l.map((a) => cardHTML(a, acc)).join('')}</div></section>`;
    }).join('');
    $$('.artsech[data-stg]', box).forEach((h) => { h.onclick = () => { const k = h.dataset.stg, g = h.nextElementSibling, open = g.hidden; g.hidden = !open; h.setAttribute('aria-expanded', String(open)); $('.chev', h).textContent = open ? '▾' : '▸'; const m = stgFold(); m[k] = open ? 1 : 0; try { localStorage.setItem(STG_KEY, JSON.stringify(m)); } catch (e) { /* 私密視窗 */ } }; });
    if (!list.length) box.innerHTML = `<div class="artempty k-${S.cat === 'all' ? 'all' : S.cat}" id="artEmpty">${icon(S.cat, 40)}<div>${dirty ? '這個條件下沒有符合的文章，換個關鍵字、族群或放寬日期試試。' : (techKind() && S.kind === 'text' ? '這個類別還沒有文章。' : '近一個月這個分類還沒有文章。')}</div>`
        + `${dirty ? '<button type="button" class="btn small" data-clr>清除篩選</button>' : '<button type="button" class="btn small" data-wide>看全部日期</button>'}</div>`;
    const c2 = $('[data-clr]', box); if (c2) c2.onclick = () => { resetFilters(); paintList(); };
    const c3 = $('[data-wide]', box); if (c3) c3.onclick = () => { S.from = ''; S.to = ''; paintList(); };
    paintSide(root);
  }
  /* ------------------------------------------------------------------ 盤前消息（10-26）
     資料：articles/premarket.json（pipeline/premarket_news.py 寫入）{updated, days:[{date, items:[{cat,title,url,source,time}]}]}，新到舊。
     預設只有最新一天展開（其餘一列一天、點日期在原地展開）；一次先列 7 天，「看更早」再多 7 天。 */
  const PM_CATS = ['新聞', '事件', '科技', '總經'];
  const PM_STEP = 7;
  function loadPre(key) {
    key = key || S.cat;
    const st = S.nw[key] || (S.nw[key] = { data: null, p: null, n: 0, open: null });
    if (st.data) return Promise.resolve(st.data);
    if (!st.p) {
      st.p = artFile(key).then((j) => {
        const days = (j && Array.isArray(j.days) ? j.days : []).filter((d) => d && okDate(d.date) && Array.isArray(d.items))
          .map((d) => ({ date: d.date, items: d.items.filter((i) => i && i.title && PM_CATS.includes(i.cat)).slice(0, 8)
            .map((i) => ({ cat: i.cat, title: String(i.title).slice(0, 160), url: okUrl(i.url) ? i.url : '', source: String(i.source || '').slice(0, 20), time: String(i.time || ''), desc: String(i.desc || '').slice(0, 90) })) }))
          .filter((d) => d.items.length);
        days.sort((a, b) => (a.date < b.date ? 1 : -1));
        st.data = { updated: j && j.updated, days }; return st.data;
      }).catch(() => { st.p = null; st.data = { updated: '', days: [] }; return st.data; });   // 讀不到＝當作還沒有資料，不報錯
    }
    return st.p;
  }
  const mdDate = (d) => d.slice(5).replace('-', '/');
  const hhmm = (t) => { const m = /T(\d\d:\d\d)/.exec(t || ''); const d = /^\d{4}-(\d\d)-(\d\d)/.exec(t || ''); return m && d ? `${d[1]}/${d[2]} ${m[1]}` : ''; };
  /* 複製整包：日期標題＋每則「分類｜標題」換行接連結（沒有連結就只有標題），貼到哪都是純文字 */
  function preText(day, key) {
    return `【${NW[key || 'premarket'].head}｜${day.date}】\n` + day.items.map((i, n) => `${n + 1}. ${i.cat}｜${i.title}${i.url ? '\n' + i.url : ''}`).join('\n');
  }
  function copyText(txt) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(txt).then(() => true).catch(() => legacyCopy(txt));
    return Promise.resolve(legacyCopy(txt));
  }
  function legacyCopy(txt) {
    try { const ta = document.createElement('textarea'); ta.value = txt; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;left:-9999px;top:0';
      document.body.appendChild(ta); ta.select(); const r = document.execCommand('copy'); ta.remove(); return !!r; } catch (e) { return false; }
  }
  function dayHTML(d, open) {
    const items = d.items.map((i) => {
      // 2026-10-27 Andy：「盤前消息後面五個標題需要有簡短敘述」→ 標題下一行顯示 desc（新聞摘要整理，80 字內）
      const t0 = i.url ? `<a class="tt" href="${esc(i.url)}" target="_blank" rel="noopener noreferrer">${esc(i.title)}</a>` : `<span class="tt">${esc(i.title)}</span>`;
      const t = `<span class="pmw">${t0}${i.desc ? `<span class="ds">${esc(i.desc)}</span>` : ''}</span>`;
      const sm = [i.source, hhmm(i.time)].filter(Boolean).join('・');
      return `<div class="pmi"><span class="pmk c-${esc(i.cat)}">${esc(i.cat)}</span>${t}${sm ? `<span class="sm">${esc(sm)}</span>` : ''}</div>`;
    }).join('');
    return `<section class="pmday${open ? ' open' : ''}" data-date="${esc(d.date)}"><div class="pmh"><button type="button" class="pmt" aria-expanded="${open ? 'true' : 'false'}"><span class="pc" aria-hidden="true">›</span><span class="pd">${esc(d.date)}</span><span class="pn">${d.items.length} 則</span></button>`
      + `<button type="button" class="btn small pmcp" data-copy="${esc(d.date)}" title="複製成純文字：日期標題＋每則「分類｜標題」與連結">複製整包</button></div><div class="pmbody">${items}</div></section>`;
  }
  function paintPre(root) {
    const box = $('#artPre', root); if (!box) return;
    const key = S.cat, st = S.nw[key] || (S.nw[key] = { data: null, p: null, n: 0, open: null });
    if (!st.data) {
      box.innerHTML = '<div class="artempty">載入中…</div>';
      loadPre(key).then(() => { if (S.cat === key) paintPre(root); });
      return;
    }
    const days = st.data.days, upd = $('#artUpd', root);
    if (upd) upd.textContent = st.data.updated ? '更新 ' + st.data.updated : '';
    if (!days.length) { box.innerHTML = `<div class="artempty k-${key}" id="artPreEmpty">${icon(key, 40)}<div>${esc(NW[key].empty)}</div></div>`; return; }
    const shown = Math.min(days.length, st.n || PM_STEP);
    const opened = st.open || (st.open = new Set([days[0].date]));
    box.innerHTML = days.slice(0, shown).map((d) => dayHTML(d, opened.has(d.date))).join('')
      + (shown < days.length ? `<button type="button" class="btn small pmmore" id="artPreMore">看更早（還有 ${days.length - shown} 天）</button>` : '');
    $$('.pmt', box).forEach((b) => {
      b.onclick = () => {
        const sec = b.closest('.pmday'), on = !sec.classList.contains('open'), dte = sec.dataset.date;
        sec.classList.toggle('open', on); b.setAttribute('aria-expanded', on ? 'true' : 'false');
        if (on) opened.add(dte); else opened.delete(dte);
      };
    });
    $$('.pmcp', box).forEach((b) => {
      b.onclick = () => {
        const d = days.find((x) => x.date === b.dataset.copy); if (!d) return;
        const txt = preText(d, key);
        copyText(txt).then((okc) => {
          b.dataset.copied = txt; b.classList.toggle('done', !!okc);
          b.textContent = okc ? '已複製' : '複製失敗，請長按選取';
          setTimeout(() => { b.textContent = '複製整包'; b.classList.remove('done'); }, 1800);
        });
      };
    });
    const more = $('#artPreMore', box); if (more) more.onclick = () => { st.n = shown + PM_STEP; paintPre(root); };
  }
  /* ------------------------------------------------------------------ 隱藏分頁（10-27）
     Andy：「這邊需要新增一個眼睛，可以讓管理者選擇隱藏，其他所有的分頁也都需要新增隱藏功能，我點擊後其他人就看不到」。
     · 設定存在伺服器（會員 Worker /v1/articles/tabs 公開讀、/v1/articles/tabs/put 管理者寫），所以對所有人生效；
       上次讀到的結果另存 localStorage（tw.art.hid）只拿來「第一眼就不出現」，每次進頁仍以伺服器為準。
     · 一般人與會員：被隱藏的分頁標籤不出現、直接打該路由導回「全部」（#articles）。
     · 管理者：標籤照舊在（半透明＋刪除線），分頁上方多一列眼睛，眼睛斜線＝目前對外隱藏。
     · 預覽版（TW_PREVIEW）會員 API 寫入被擋，所以眼睛只改這個瀏覽器（tw.art.hid.pv），讓 Andy 能試、又不會動到正式站。
     · 11-06 Andy：「補上隱藏功能」→ 「全部文章」也有眼睛、也能隱藏（以前不行，因為它是導回點）。
       被隱藏的分頁（一般人）一律導到第一個沒被隱藏的分頁；全部都隱藏就導回 #overview。文章本身不受影響：隱藏的是分頁入口，不是文章。 */
  const HID_KEY = window.TW_PREVIEW ? 'tw.art.hid.pv' : 'tw.art.hid';
  const isMark = (k) => typeof k === 'string' && k.startsWith('show') && !!PRIV[k.slice(4)];   // 'show'+頻道 key＝站主把這個頻道打開了
  const tabOk = (k) => TAB_KEYS.includes(k) || isMark(k);
  const withPriv = (set) => { Object.keys(PRIV).forEach((k) => { if (set.has('show' + k)) set.delete(k); else set.add(k); }); return set; };   // 頻道分頁預設隱藏，有 show 標記才公開
  const hidRead = () => { try { const a = JSON.parse(localStorage.getItem(HID_KEY) || '[]'); return withPriv(new Set(Array.isArray(a) ? a.filter(tabOk) : [])); } catch (e) { return withPriv(new Set()); } };
  const hidSave = () => { try { localStorage.setItem(HID_KEY, JSON.stringify([...S.hid])); } catch (e) { /* 存不了就只留在記憶體 */ } };
  const hiddenNow = () => (S.hid || (S.hid = hidRead()));
  const canEye = () => !!window.TW_PREVIEW || isAdminUser();
  function loadHidden() {
    if (window.TW_PREVIEW) { S.hid = hidRead(); S.hidDone = true; return Promise.resolve(S.hid); }
    if (!S.hidP) {
      const A = window.TwAccount;
      const cfg = window.TW_ACCOUNT_OVERRIDE || window.TW_ACCOUNT;
      const ready = !(cfg && cfg.api) || (A && A.on && A.on()) ? Promise.resolve() : new Promise((res) => { const t = setTimeout(res, 3000); window.addEventListener('tw:account-config', () => { clearTimeout(t); res(); }, { once: true }); });
      S.hidP = ready.then(() => acctCall('/v1/articles/tabs', {})).then((j) => {
        if (j && j._s === 200 && Array.isArray(j.hidden)) { S.hid = withPriv(new Set(j.hidden.filter(tabOk))); hidSave(); }
        S.hidDone = true;
        return hiddenNow();
      }).catch(() => { S.hidDone = true; return hiddenNow(); }).finally(() => { setTimeout(() => { S.hidP = null; }, 60000); });   // 一分鐘內不重問；回來看時會再讀一次
    }
    return S.hidP;
  }
  /* 一般人打到被隱藏的分頁 → 導到第一個沒被隱藏的分頁（11-06 起「全部」也能隱藏，所以導回點不再固定是全部）；
     全部分頁都被隱藏＝整個精選文章對一般人關閉，比照側欄「隱藏分頁」（navhide.js）導回 #overview。
     回 true＝已導走，呼叫端不要再往下畫。管理者永遠看得到，不導。 */
  function guardHidden() {
    if (PRIV[S.cat] && !canPriv(S.cat)) {
      /* 站主直接開 #articles/tech（或重新整理）時，登入資料比頁面晚幾百毫秒才回來：有登入權杖又還沒確認身分，先等（最多 5 秒），
         等到 tw:account 再重畫；等不到或不是站主才導回。沒有權杖的訪客立刻導回。 */
      let tok = false; try { tok = !!localStorage.getItem('tw.acct.tok'); } catch (e) { /* 私密視窗 */ }
      const who = window.TwAccount && TwAccount.user && TwAccount.user();   // 已確認是一般會員 → 不用等
      if (tok && !who && !S.acctGiveUp) {
        if (!S.acctT) S.acctT = setTimeout(() => { S.acctT = null; S.acctGiveUp = true; if (location.hash.replace(/^#/, '').split('/')[0] === 'articles') guardHidden(); }, 5000);
        return true;
      }
      location.replace('#articles'); return true;   // 非站主（含預覽版訪客）一律導回全部文章
    }
    if (canEye() || PRIV[S.cat]) return false;   // 頻道分頁走上面的 canPriv，不歸「眼睛隱藏名單」管
    const hid = hiddenNow();
    if (!hid.has(S.cat)) return false;
    const first = TAB_KEYS.find((k) => !hid.has(k));
    location.replace(first ? (first === 'all' ? '#articles' : '#articles/' + first) : '#overview');
    return true;
  }
  function paintHide(root) {
    const hid = hiddenNow(), adm = canEye();
    const tabs = $$('#artCats>button', root);
    tabs.forEach((b) => {
      const off = hid.has(b.dataset.cat);
      const pv = !!PRIV[b.dataset.cat], me = isAdminUser(), mine = pv && canPriv(b.dataset.cat);
      b.hidden = pv ? !mine : off && !adm;
      b.classList.toggle('hid', pv ? (me && off) : off && adm);
      b.title = pv ? catT(b.dataset.cat) + (!off ? '（已公開：任何人看得到這個分頁）' : me ? '（目前隱藏：一般人與會員看不到，文章只能用直接連結打開）' : '（已解鎖：你從私訊連結解鎖了這個頻道的全部文章）') : off && adm ? catT(b.dataset.cat) + '（目前對外隱藏，只有管理者看得到）' : catT(b.dataset.cat);
    });
    const n = tabs.filter((b) => !b.hidden).length;
    const cats = $('#artCats', root);
    if (cats) cats.style.setProperty('--n', String(n));
    if (cats) cats.classList.toggle('adm', adm);
    if (cats) cats.classList.toggle('many7', n >= 7);   // 7 格以上手機改橫向拖（m4/20261115-articles-tabs7.css）
    if (cats) cats.classList.toggle('many', n >= 6);   // 手機六格塞不下圖示＋文字（m4 檔 .many 隱藏圖示）
    $$('#artCats .arteye', root).forEach((e) => {
      e.hidden = !adm;   // 11-25 起頻道分頁也有眼睛
      const off = hid.has(e.dataset.cat), nm = catT(e.dataset.cat);
      e.classList.toggle('off', off); e.innerHTML = off ? EYE_OFF : EYE_ON;
      e.setAttribute('aria-pressed', off ? 'true' : 'false');
      e.title = off ? `「${nm}」目前對外隱藏（一般訪客與會員看不到），點一下恢復顯示` : `「${nm}」目前對外顯示，點一下隱藏（一般訪客與會員將看不到這個分頁）`;
      e.setAttribute('aria-label', e.title);
      if (!e.onclick) {
        // 眼睛在分頁標籤裡面：點眼睛只切隱藏，不能同時切到那個分頁
        e.onclick = (ev) => { ev.stopPropagation(); ev.preventDefault(); toggleHide(e.dataset.cat); };
        e.onkeydown = (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.stopPropagation(); ev.preventDefault(); toggleHide(e.dataset.cat); } };
      }
    });
  }
  async function toggleHide(k) {
    if (!canEye() || !TAB_KEYS.includes(k)) return;
    const root = document.getElementById('v-articles'); if (!root) return;
    const was = new Set(hiddenNow()), next = new Set(was);
    if (next.has(k)) { next.delete(k); if (PRIV[k]) next.add('show' + k); } else { next.add(k); next.delete('show' + k); }   // 頻道分頁：打開＝加 show 標記
    S.hid = next; hidSave(); paintHide(root);   // 先改畫面（點了馬上有感），伺服器回失敗再還原
    if (window.TW_PREVIEW) return;
    const r = await acctCall('/v1/articles/tabs/put', { hidden: [...next].filter((x) => !PRIV[x]) });   // 頻道 key 本身不存（預設就隱藏），只存 show 標記
    if (r && r._s === 200 && Array.isArray(r.hidden)) { S.hid = withPriv(new Set(r.hidden.filter(tabOk))); hidSave(); paintHide(root); return; }
    S.hid = was; hidSave(); paintHide(root);
    const e = $(`.arteye[data-cat="${k}"]`, root);
    if (e) { const t = e.title; e.title = '儲存失敗，請稍後再試'; e.classList.add('err'); setTimeout(() => { e.classList.remove('err'); paintHide(root); }, 2500); void t; }
  }
  window.addEventListener('tw:account', () => { const r = document.getElementById('v-articles'); if (r && $('#artCats', r)) { paintHide(r); try { paintSide(r); } catch (e) { /* 側欄只是輔助 */ } if (!guardHidden() && (isAdminUser() || canPriv('tech'))) { if (PRIV[S.cat] && !S.idx && location.hash.replace(/^#/, '').split('/')[0] === 'articles') showList(S.cat); else loadTech().then(() => paintList()); } } });
  window.addEventListener('tw:chunl', () => { const r = document.getElementById('v-articles'); if (r && $('#artCats', r)) paintHide(r); });
  async function showList(cat) {
    css();
    const root = document.getElementById('v-articles'); if (!root) return;
    S.cat = CATS[cat] || NW[cat] || PRIV[cat] ? cat : 'all';
    S.cur = ''; S.curData = null;
    ensureRange();
    markSub(S.cat);
    if (!$('#artList', root)) { disposeCharts(root); skeletonList(root); }
    await S.unP;   // ?tc= 憑證先處理完，頻道分頁才判得準
    if (PRIV[S.cat] && !S.hidDone && !canPriv(S.cat)) await Promise.race([loadHidden(), new Promise((r) => setTimeout(r, 4000))]);   // 一般人直接打已公開的頻道分頁：先等伺服器名單，免得被誤導回
    if (guardHidden()) return;
    paintList();
    loadStats();
    loadHidIds().then(() => { if (location.hash.replace(/^#/, '').split('/')[0] === 'articles' && $('#artList')) paintList(); });
    if (isAdminUser() || Object.keys(PRIV).some(canPriv)) loadTech().then(() => { if (location.hash.replace(/^#/, '').split('/')[0] === 'articles') paintList(); });
    /* 隱藏設定不卡清單：回來了才補畫分頁列，被隱藏的分頁（一般人）導回「全部」 */
    loadHidden().then(() => { if (location.hash.replace(/^#/, '').split('/')[0] !== 'articles') return; const r = document.getElementById('v-articles'); if (r && $('#artCats', r)) { if (!guardHidden()) { paintHide(r); if (Object.keys(PRIV).some(privOpen)) loadTech().then(() => { if (location.hash.replace(/^#/, '').split('/')[0] === 'articles') paintList(); }); } } });
    await Promise.all([loadIndex(), permReady()]);
    if (location.hash.replace(/^#/, '').split('/')[0] !== 'articles') return;   // 讀清單的時候使用者已經換頁
    if (guardHidden()) return;
    paintList();
    syncReads();
  }
  /* 防白嫖：登入的 Plus 會員，「哪幾篇已解鎖、還剩幾篇」以伺服器為準（換瀏覽器／清資料也對得上）。同步回來後重畫列表 */
  function syncReads() {
    const T = TQ(); if (!T || !T.remote || !T.remote()) return;
    const keep = legacyIds();
    T.sync(AID).then((r) => {
      if (!r || !r.ok || r.local) return;
      if (Array.isArray(r.used)) T.merge(AID, r.used, (k) => !keep.has(k));
    });
  }
  let repaintT = 0;
  window.addEventListener('tw:total', (e) => {          // 計數（伺服器回報）變了：列表／單篇的鎖定狀態重畫
    if (!e || !e.detail || e.detail.id !== AID) return;
    clearTimeout(repaintT);
    repaintT = setTimeout(() => {
      const head = (location.hash || '').replace(/^#/, '').split('/')[0];
      if (head === 'articles' && document.getElementById('artList')) paintList();
    }, 60);
  });

  /* ------------------------------------------------------------------ 單篇：內文區塊 */
  const NPAL = 7;   // 文章調色盤 --art-p1..7（css() 定義，深淺主題各一組）
  const TONES = ['chip', 'mem', 'interposer', 'substrate', 'board', 'bump'];
  const tone = (t) => (TONES.includes(t) ? t : 'other');
  const clampW = (w) => { const x = num(w); return x == null ? 1 : Math.max(0.12, Math.min(1, x)); };
  const figFoot = (b) => {
    const parts = [];
    if (b.note) parts.push(`<span>${esc(b.note)}</span>`);
    if (b.source) parts.push(`<span>資料來源：${esc(b.source)}</span>`);
    return parts.length ? `<p class="fn2">${parts.join('')}</p>` : '';
  };
  function kpiHTML(b) {
    const its = (Array.isArray(b.items) ? b.items : []).filter((x) => x && (x.label || x.value != null)).slice(0, 8);
    if (!its.length) return '';
    return `<div class="artkpi" style="--n:${Math.min(4, its.length)}">${its.map((x, i) => {
      const d = String(x.delta == null ? '' : x.delta).trim();
      const dc = /^\+/.test(d) ? 'up' : /^[-−]/.test(d) ? 'dn' : '';
      return `<div class="akc pc${(i % NPAL) + 1}"><div class="akl" title="${esc(x.label)}">${esc(x.label)}</div><div class="akv"><b>${esc(x.value)}</b>${x.unit ? `<small>${esc(x.unit)}</small>` : ''}</div>`
        + (d ? `<div class="akd ${dc}">${esc(d)}${x.note ? `<span>${esc(x.note)}</span>` : ''}</div>` : (x.note ? `<div class="akn" title="${esc(x.note)}">${esc(x.note)}</div>` : '')) + '</div>';
    }).join('')}</div>`;
  }
  function chartHTML(b, bi) {
    if (!Array.isArray(b.x) || !b.x.length || !Array.isArray(b.series) || !b.series.length) return '';
    const horiz = b.kind === 'hbar' || b.kind === 'range';
    const h = horiz ? Math.max(170, b.x.length * (b.kind === 'range' ? 46 : 30) + 70) : null;
    const marks = (Array.isArray(b.marks) ? b.marks : []).filter((m) => m && m.text && b.x.map(String).includes(String(m.x)));
    return `<figure class="artfig artchart" data-bi="${bi}" data-kind="${esc(b.kind || 'bar')}">${b.title ? `<figcaption class="fh">${esc(b.title)}</figcaption>` : ''}
      <div class="cv" id="artCh${bi}"${h ? ` style="height:${h}px"` : ''}></div>
      ${horiz && marks.length ? `<div class="mk">${marks.map((m) => `<span>${esc(m.x)}：${esc(m.text)}</span>`).join('')}</div>` : ''}${figFoot(b)}</figure>`;
  }
  function flowHTML(b, bi) {
    const cols = (Array.isArray(b.columns) ? b.columns : []).filter((c) => c && Array.isArray(c.nodes) && c.nodes.length).slice(0, 6);
    if (!cols.length) return '';
    const nm = (c) => { const L = window.App && window.App.L; return (L && L.cname && L.cname[c]) || ''; };
    return `<figure class="artfig artflow" data-bi="${bi}">${b.title ? `<figcaption class="fh">${esc(b.title)}</figcaption>` : ''}
      <div class="fl" style="--cols:${cols.length}"><svg class="fe" aria-hidden="true"></svg>${cols.map((c, ci) => `<div class="fcol" style="--fc:var(--art-p${(ci % NPAL) + 1})"><div class="fch" title="${esc(c.label)}">${esc(c.label || '')}</div><div class="fnodes">${c.nodes.filter((n) => n && n.label).map((n) => {
        const codes = (Array.isArray(n.codes) ? n.codes : []).filter(okCode).slice(0, 6);
        return `<div class="fnd" data-nid="${esc(n.id || '')}"><b>${esc(n.label)}</b>${n.sub ? `<span>${esc(n.sub)}</span>` : ''}${codes.length ? `<div class="fcodes">${codes.map((c) => `<a href="#stock/${esc(c)}" title="到個股頁"><b>${esc(c)}</b>${nm(c) ? esc(nm(c)) : ''}</a>`).join('')}</div>` : ''}</div>`;
      }).join('')}</div></div>`).join('')}</div>${figFoot(b)}</figure>`;
  }
  function stackHTML(b, bi) {
    const ls = (Array.isArray(b.layers) ? b.layers : []).filter((l) => l && l.label).slice(0, 14);
    if (!ls.length) return '';
    return `<figure class="artfig artstack" data-bi="${bi}">${b.title ? `<figcaption class="fh">${esc(b.title)}</figcaption>` : ''}<div class="sk">${ls.map((l) => {
      const w = clampW(l.w);
      const sp = (Array.isArray(l.split) ? l.split : []).filter((x) => x && x.label);
      const tot = sp.reduce((s, x) => s + clampW(x.w), 0) || 1;
      const segs = sp.length ? sp.map((x) => `<span class="sks t-${tone(x.tone || l.tone)}" style="flex:${(clampW(x.w) / tot).toFixed(4)} 1 0" title="${esc(x.label)}">${esc(x.label)}</span>`).join('')
        : `<span class="sks t-${tone(l.tone)}" style="flex:1 1 0" title="${esc(l.label)}">${esc(l.label)}</span>`;
      return `<div class="skr t-${tone(l.tone)}" style="--w:${(w * 100).toFixed(1)}%"><div class="skw"><div class="skb">${segs}</div><i></i></div><div class="skl"><b>${esc(l.label)}</b>${l.sub ? `<span>${esc(l.sub)}</span>` : ''}</div></div>`;
    }).join('')}</div>${figFoot(b)}</figure>`;
  }
  /* steps 說明圖的圖示（簡潔線條風、currentColor 上色；Lucide 同一套 24×24、線寬 2） */
  const STEP_IC = {
    chip: '<rect x="6" y="6" width="12" height="12" rx="1.5"/><rect x="9.5" y="9.5" width="5" height="5" rx=".5"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>',
    wafer: '<circle cx="12" cy="12" r="9"/><path d="M7.5 8.5h9M6.5 12h11M7.5 15.5h9M9.5 6v12M14.5 6v12"/><path d="M10.5 20.9h3"/>',
    package: '<rect x="3" y="10" width="18" height="8" rx="1.5"/><rect x="8" y="6" width="8" height="4" rx="1"/><path d="M6 18v3M10 18v3M14 18v3M18 18v3"/>',
    substrate: '<path d="M3 16l9 4 9-4"/><path d="M3 12l9 4 9-4"/><path d="M3 8l9 4 9-4-9-4-9 4z"/>',
    board: '<rect x="3" y="4" width="18" height="16" rx="2"/><rect x="7" y="8" width="5" height="5" rx=".5"/><path d="M15 9h2M15 12h2M7 16.5h10"/>',
    server: '<rect x="3" y="4" width="18" height="7" rx="1.5"/><rect x="3" y="13" width="18" height="7" rx="1.5"/><path d="M7 7.5h.01M7 16.5h.01M11 7.5h6M11 16.5h6"/>',
    cool: '<circle cx="12" cy="12" r="2"/><path d="M12 10c-.5-3.5.5-7 3.5-7 2.5 0 2.5 4-1.5 7.2"/><path d="M14 12c3.5-.5 7 .5 7 3.5 0 2.5-4 2.5-7.2-1.5"/><path d="M12 14c.5 3.5-.5 7-3.5 7-2.5 0-2.5-4 1.5-7.2"/><path d="M10 12c-3.5.5-7-.5-7-3.5 0-2.5 4-2.5 7.2 1.5"/>',
    power: '<path d="M13 2 4 14h7l-1 8 9-12h-7l1-8z"/>',
    net: '<circle cx="12" cy="5" r="2.5"/><circle cx="5" cy="19" r="2.5"/><circle cx="19" cy="19" r="2.5"/><path d="M12 7.5V12M12 12l-5.3 5.3M12 12l5.3 5.3"/>',
    money: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="3"/><path d="M6 9.5v.01M18 14.5v.01"/>',
    chart: '<path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 5-6"/>',
    factory: '<path d="M3 21V10l6 4v-4l6 4V5l6 3v13z"/><path d="M7 18h2M12 18h2M17 18h2"/>',
    truck: '<path d="M2 6h11v10H2z"/><path d="M13 10h4l4 4v2h-8z"/><circle cx="6" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>',
    memory: '<rect x="2" y="7" width="20" height="10" rx="1.5"/><path d="M6 10v4M10 10v4M14 10v4M18 10v4M5 17v3M9 17v3M15 17v3M19 17v3"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  };
  /* 12-04 steps 步驟可帶實物插圖 item.img（站內 articles/<小寫>/img/…/<檔>.svg|webp|png|jpg）：有圖就把圓形小圖示換成該物件的插圖；沒帶 img 的步驟輸出與原本完全相同 */
  const okStepImg = (v) => typeof v === 'string' && /^articles\/[a-z]{2,20}\/img\/(?:[a-z0-9_-]{1,30}\/)?[\w.-]{1,120}\.(svg|webp|png|jpg|jpeg)$/.test(v);
  const stepIc = (k) => (STEP_IC[k] ? `<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${STEP_IC[k]}</svg>` : '');
  /* steps 編號流程圖：{t:'steps', title, note, items:[{label, text, icon}]}（2～8 步）。
     這張圖回答「這件事是怎麼一步一步走到下一環的」：由左到右照順序讀，每步顏色不同、圓圈右上是第幾步。 */
  /* ⚠ 圖示名記在 data-sic 不是 data-icon：icons.js 會替全站任何 [data-icon] 元素自動補一顆標題小圖示（實測每一步上面多一顆長條圖）。 */
  function stepsHTML(b, bi) {
    const its = (Array.isArray(b.items) ? b.items : []).filter((x) => x && x.label).slice(0, 8);
    if (!its.length) return '';
    return `<figure class="artfig artsteps" data-bi="${bi}">${b.title ? `<figcaption class="fh">${esc(b.title)}</figcaption>` : ''}
      <ol class="stp" style="--n:${its.length}">${its.map((x, i) => `<li class="sti pc${(i % NPAL) + 1}${okStepImg(x.img) ? ' hasimg' : ''}" data-sic="${esc(STEP_IC[x.icon] ? x.icon : '')}"><div class="stc${okStepImg(x.img) ? ' im' : ''}">${okStepImg(x.img) ? `<img src="${esc(x.img)}" alt="${esc(x.alt || x.label)}" loading="lazy" decoding="async">` : (stepIc(x.icon) || `<b style="font-family:var(--mono);font-size:20px">${i + 1}</b>`)}<em>${i + 1}</em></div>`
        + `<b>${esc(x.label)}</b>${x.text ? `<span>${esc(x.text)}</span>` : ''}${i < its.length - 1 ? '<i class="sta" aria-hidden="true"></i>' : ''}</li>`).join('')}</ol>${figFoot(b)}</figure>`;
  }
  /* compare 對照卡：{t:'compare', title, note, cols:[{label, tone:'neutral|accent|warn|good', points:[…], verdict}]}（2～4 欄）。
     這張圖回答「這幾個選項差在哪、各自的結論是什麼」：同一列由左到右比，每欄最底下那句是結論。 */
  const CMP_TONES = ['neutral', 'accent', 'warn', 'good'];
  function compareHTML(b, bi) {
    const cols = (Array.isArray(b.cols) ? b.cols : []).filter((c) => c && c.label).slice(0, 4);
    if (!cols.length) return '';
    return `<figure class="artfig artcmp" data-bi="${bi}">${b.title ? `<figcaption class="fh">${esc(b.title)}</figcaption>` : ''}
      <div class="cmg" style="--n:${cols.length}">${cols.map((c) => { const tn = CMP_TONES.includes(c.tone) ? c.tone : 'neutral';
        const pts = (Array.isArray(c.points) ? c.points : []).filter((x) => x != null && String(x).trim()).slice(0, 10);
        return `<section class="cmc tn-${tn}" data-tone="${tn}"><h5>${esc(c.label)}</h5>${pts.length ? `<ul>${pts.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}${c.verdict ? `<p class="vd">${esc(c.verdict)}</p>` : ''}</section>`; }).join('')}</div>${figFoot(b)}</figure>`;
  }
  /* illus 具象插圖：{t:'illus', kind:'cowos'|'rack'|'custom', title, note, parts:[{id, label, sub}]}（custom 另帶 view／depth／shapes，見 site/artillus.js）
     ★ 2026-10-17 帶 "style": 2 → 第 2 版畫法（docs/articles/illus_style.md），svg 多掛 class ilv2；沒帶的舊圖輸出一個字都不變。
     這張圖回答「文章講的那個零件長什麼樣、在哪一層」：圖由 site/artillus.js 依 kind 畫，parts 只換說明文字（id 要是該 kind 認得的）。
     編號照 kind 預設順序（由上而下）；引線在 hydrate() → wireIllus() 依實際位置畫。 */
  /* 10-17 Andy：「所有文章內容 包含精選，只要是管理者 都可以隨意複製 內容與圖片」
     管理者在文章裡每一張圖（插圖、圖表、流程…）的標題右邊多一顆「複製圖片」：把那張圖連同編號、說明畫成 PNG 放進剪貼簿（不支援就改成下載）。
     做法：複製一份圖的 DOM、每個節點寫死計算後的樣式、canvas 換成圖片，包進 SVG foreignObject 畫到 2 倍大的 canvas。一般訪客與會員看不到這顆鈕。 */
  const isAdminUser = () => { try { const u = window.TwAccount && TwAccount.user && TwAccount.user(); return !!(u && u.admin); } catch (e) { return false; } };
  function inlineStyles(src, dst) {
    if (src.nodeType !== 1) return;
    const cs = getComputedStyle(src); let t = '';
    for (let i = 0; i < cs.length; i++) { const k = cs[i]; t += k + ':' + cs.getPropertyValue(k) + ';'; }
    dst.setAttribute('style', t);
    if (src.tagName === 'CANVAS') { const img = document.createElement('img'); try { img.src = src.toDataURL('image/png'); } catch (e) { /* 跨來源就留空 */ } img.setAttribute('style', t); dst.replaceWith(img); return; }
    const a = src.children, b = dst.children;
    for (let i = 0; i < a.length; i++) if (b[i]) inlineStyles(a[i], b[i]);
  }
  async function figPng(fig) {
    const r = fig.getBoundingClientRect(), w = Math.ceil(r.width), h = Math.ceil(r.height);
    const c = fig.cloneNode(true); c.querySelectorAll('.figcp').forEach((x) => x.remove());
    inlineStyles(fig, c);
    c.querySelectorAll('.figcp').forEach((x) => x.remove());
    c.style.margin = '0';   // 圖本身的上下外距不要畫進去（不然上緣多一條底色）
    const solid = (el) => { const v = el && getComputedStyle(el).backgroundColor; return v && !/rgba\(.*,\s*0\)$|transparent/.test(v) ? v : ''; };
    const bg = solid(document.getElementById('artPost')) || solid(document.body) || solid(document.documentElement) || '#0b1220';
    const xml = new XMLSerializer().serializeToString(c);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><foreignObject x="0" y="0" width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml" style="width:${w}px;height:${h}px;background:${bg}">${xml}</div></foreignObject></svg>`;
    const img = new Image(); img.decoding = 'sync';
    await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });
    const k = 2, cv = document.createElement('canvas'); cv.width = w * k; cv.height = h * k;
    const g = cv.getContext('2d'); g.scale(k, k); g.drawImage(img, 0, 0);
    return await new Promise((ok) => cv.toBlob(ok, 'image/png'));
  }
  window.addEventListener('tw:account', () => { const r = document.getElementById('artPost'); if (r) adminCopyBtns(r.parentElement || document); });
  /* 11-26 Andy：「精選文章內所有資訊只有我可以下載 其他人不行」（docs/marketing/channels/article_standard.md 11-22「下載只給站主」）
     非站主：文章內圖片／影片／圖表停用右鍵選單與拖曳另存；插圖組的「開原圖」連結拿掉 href（不能另開原檔）。站主照常。
     ⚠ 只能擋畫面上的入口：截圖、錄影、開發者工具抓靜態檔，技術上無法完全擋。 */
  const MEDIA_SEL = '#artPost img, #artPost video, #artPost canvas, #artPost svg, #artPost .aig';
  ['contextmenu', 'dragstart'].forEach((ev) => document.addEventListener(ev, (e) => {
    if (isAdminUser()) return;
    const t = e.target && e.target.closest && e.target.closest(MEDIA_SEL);
    if (t) e.preventDefault();
  }, true));
  function lockMedia(root) {
    const own = isAdminUser();
    $$('#artPost .aig', root).forEach((a) => {
      if (!a.dataset.href) a.dataset.href = a.getAttribute('href') || '';
      if (own) { if (a.dataset.href) a.setAttribute('href', a.dataset.href); }
      else { a.removeAttribute('href'); a.removeAttribute('target'); }
    });
    $$('#artPost img, #artPost video', root).forEach((m) => { if (own) m.removeAttribute('draggable'); else m.setAttribute('draggable', 'false'); });
  }
  window.addEventListener('tw:account', () => { if (document.getElementById('artPost')) lockMedia(document); });
  function adminCopyBtns(root) {
    if (!isAdminUser()) return;
    $$('#artPost figure.artfig', root).forEach((fig, i) => {
      if (fig.querySelector('.figcp')) return;
      const b = document.createElement('button'); b.type = 'button'; b.className = 'figcp'; b.textContent = '複製圖片'; b.title = '管理者限定：把這張圖複製成圖片';
      b.onclick = async () => {
        b.disabled = true; b.textContent = '處理中…';
        try {
          const blob = await figPng(fig);
          if (navigator.clipboard && window.ClipboardItem) { await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]); b.textContent = '已複製'; }
          else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = ((S.curData && S.curData.id) || 'article') + '-' + (i + 1) + '.png'; a.click(); b.textContent = '已下載'; }
        } catch (e) { b.textContent = '複製失敗'; }
        setTimeout(() => { b.disabled = false; b.textContent = '複製圖片'; }, 1800);
      };
      const fh = fig.querySelector(':scope > figcaption.fh, :scope > figcaption');
      if (fh) fh.appendChild(b); else fig.insertBefore(b, fig.firstChild);
    });
  }
  function illusHTML(b, bi) {
    const I = window.TwArtIllus;
    if (!I || !I.has(b.kind)) return '';
    const parts = I.parts(b.kind, b.parts, b);
    const g = I.draw(b.kind, b); if (!g || !parts.length) return '';
    const vb = g.vb.join(' ');
    return `<figure class="artfig artillus" data-bi="${bi}" data-kind="${esc(b.kind)}">${b.title ? `<figcaption class="fh">${esc(b.title)}</figcaption>` : ''}
      <div class="ilw"><div class="ild"><svg class="ilsvg${g.v2 ? ' ilv2' : ''}" viewBox="${vb}" role="img" aria-label="${esc(b.title || '')}">${g.body}</svg>
        <div class="ilbs">${parts.map((p, i) => `<em data-part="${esc(p.id)}" title="${esc(p.label)}">${i + 1}</em>`).join('')}</div></div>
        <ol class="ill">${parts.map((p, i) => `<li data-part="${esc(p.id)}"><em>${i + 1}</em><b>${esc(p.label)}</b>${p.sub ? `<span>${esc(p.sub)}</span>` : ''}</li>`).join('')}</ol>
        <svg class="illn" aria-hidden="true"></svg></div>${figFoot(b)}</figure>`;
  }
  /* 擺說明、畫引線：說明盡量放在它那一層的同一高度（由上往下不重疊），引線＝錨點 →（必要時先往上）→ 往右 → 說明的編號 */
  function layIllus(fig, b) {
    const W = $('.ilw', fig), svg = $('svg.ilsvg', fig), ln = $('svg.illn', fig); if (!W || !svg || !ln) return;
    const R = W.getBoundingClientRect(); if (!R.width) return;
    const A = fig._anc; if (!A) return;
    W.classList.toggle('cmp', R.width < 600);
    const cmp = W.classList.contains('cmp');
    const ctm = svg.getScreenCTM(); if (!ctm) return;
    const toPx = (x, y) => { const p = svg.createSVGPoint(); p.x = x; p.y = y; const q = p.matrixTransform(ctm); return [q.x - R.left, q.y - R.top]; };
    const SR = svg.getBoundingClientRect(), sTop = SR.top - R.top, sBot = SR.bottom - R.top, sRight = SR.right - R.left;
    const items = (cmp ? $$('.ilbs em', fig) : $$('.ill li', fig)).map((el) => {
      const a = A[el.dataset.part]; if (!a) return null;
      const p = toPx(a.x, a.y), oy = a.out != null ? toPx(a.x, a.out)[1] : p[1];
      return { el, id: el.dataset.part, p, oy };
    }).filter(Boolean);
    const host = cmp ? $('.ilbs', fig) : $('.ill', fig);
    const HR = host.getBoundingClientRect(), hTop = HR.top - R.top;
    const gap = cmp ? 4 : 10;
    let prev = -1e9;
    const lay = items.map((it) => { const h = it.el.offsetHeight || 22; const head = cmp ? h / 2 : 13; let top = Math.max(it.oy - hTop - head, prev + gap, 0); prev = top + h; return { it, top, h, head }; });
    const limit = cmp ? Math.max(0, sBot - sTop) : Math.max(sBot - hTop, 0);
    if (lay.length && prev > limit) { let over = prev - limit; for (let i = lay.length - 1; i >= 0 && over > 0; i--) { const room = i ? lay[i].top - (lay[i - 1].top + lay[i - 1].h + gap) : lay[i].top; const mv = Math.min(over, Math.max(0, room)); for (let j = i; j < lay.length; j++) lay[j].top -= mv; over -= mv; } }
    lay.forEach((l) => { l.it.el.style.top = l.top.toFixed(1) + 'px'; });
    if (!cmp) host.style.height = Math.max(sBot - hTop, lay.length ? lay[lay.length - 1].top + lay[lay.length - 1].h : 0).toFixed(1) + 'px';
    else host.style.height = '';
    const out = [];
    lay.forEach((l) => {
      const er = l.it.el.querySelector('em') || l.it.el; const e = er.getBoundingClientRect();
      const tx = e.left - R.left - 3, ty = e.top - R.top + e.height / 2;
      const [ax, ay] = l.it.p, by = l.it.oy;
      const xe = Math.max(ax + 6, Math.min(sRight + (cmp ? 2 : 12), tx - 10));
      const d = `M${ax.toFixed(1)},${ay.toFixed(1)}${by !== ay ? ` V${by.toFixed(1)}` : ''} H${xe.toFixed(1)} L${tx.toFixed(1)},${ty.toFixed(1)}`;
      out.push(`<g data-part="${esc(l.it.id)}"><path d="${d}"/><circle cx="${ax.toFixed(1)}" cy="${ay.toFixed(1)}" r="3"/></g>`);
    });
    ln.setAttribute('viewBox', `0 0 ${Math.round(R.width)} ${Math.round(R.height)}`);
    ln.innerHTML = out.join('');
    fig.dataset.lines = String(out.length);
  }
  function wireIllus(fig, b) {
    const I = window.TwArtIllus; if (!I) return;
    fig._anc = I.anchors ? I.anchors(b.kind, b) : null;
    layIllus(fig, b);
    const W = $('.ilw', fig); if (!W) return;
    if (typeof ResizeObserver !== 'undefined') { let raf = 0; W._ro = new ResizeObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => layIllus(fig, b)); }); W._ro.observe(W); }
    // 滑過（或點）說明／編號 → 那個零件與它的引線亮起來、其他變淡
    const hi = (id) => { W.classList.toggle('hov', !!id); $$('[data-part]', W).forEach((e) => e.classList.toggle('on', !!id && e.dataset.part === id)); fig.dataset.hi = id || ''; };
    //   滑鼠：滑過就亮、離開就恢復；觸控：點一下亮、再點一次（或點別處）恢復 —— 觸控不吃 pointerover，免得「點」被拆成「滑過＋點」互相抵消
    let pt = 'mouse';
    W.addEventListener('pointerdown', (ev) => { pt = ev.pointerType || 'mouse'; });
    W.addEventListener('pointerover', (ev) => { if (ev.pointerType !== 'mouse') return; const t = ev.target.closest('.ill li, .ilbs em'); if (t) hi(t.dataset.part); });
    W.addEventListener('pointerleave', (ev) => { if (ev.pointerType === 'mouse') hi(''); });
    W.addEventListener('click', (ev) => { if (pt === 'mouse') return; const t = ev.target.closest('.ill li, .ilbs em'); hi(t && fig.dataset.hi !== t.dataset.part ? t.dataset.part : ''); });
  }
  /* ------------------------------------------------------------------ 單篇：站內 3D／2.5D 剖析圖（scene 區塊）
     10-19 Andy：「知識需要有該產品架構圖 2.5D 3D，可以從網站內素材拿」；稽核 #11：文章裡直接嵌站內的圖，不用重畫、也不用把人帶走。
     {t:'scene', kind:'3d'|'25d', id, title?, caption?}
       3d  ＝ three3d.js 的 SCENES（產業鏈頁的 3D 剖析圖，可旋轉、點零件）
       25d ＝ themes3d.js 的題材等角剖析圖（點環節亮起、點代號進個股頁）
     · 延遲載入：區塊捲到畫面附近（IntersectionObserver，上下 200px）才去抓 three3d.js／themes3d.js 與初始化，
       沒捲到的文章一行 3D 程式都不載（首頁瘦身那套 TwLazy，跟產業頁共用同一份快取，不會重抓）。
     · 手機（≤640）：先給靜態預覽（固定高度、不吃觸控，手指照常捲頁面），點「點開互動」才在原地放開高度與操作 —— 不跳頁。
     · 失敗（id 不存在、瀏覽器不支援 WebGL、程式載不到）：整塊換成一行說明＋「到站內頁面看」連結，文章其他部分照常。
     · id 只收小寫英數底線（白名單格式），JSON 的字串不會進到網址或 HTML；格式不對整塊不畫。
     · 3D 尊重方案開關（features.js ind.3d）：方案沒開 3D 的身分只看到說明＋連結（不扣每日次數 —— 次數是給產業頁切 3D 用的）。*/
  const SCENE_HASH3 = { semiconductor: '#industry/group/ai_adv_packaging', ai_server: '#industry/ai_server', motion_axis: '#industry/group/factory_automation' };
  const okSid = (x) => /^[a-z][a-z0-9_]{1,39}$/.test(String(x || ''));
  const sceneKind = (b) => (b.kind === '3d' ? '3d' : b.kind === '25d' || b.kind === '2.5d' ? '25d' : '');
  const sceneHash = (k, id) => (k === '3d' ? SCENE_HASH3[id] || '#industry/group/' + id : '#heatmap/theme/' + id);
  const isPhone = () => { try { return matchMedia('(max-width:640px)').matches; } catch (e) { return false; } };
  function sceneHTML(b, bi) {
    const k = sceneKind(b), id = String(b.id || '');
    if (!k || !okSid(id)) return '';
    const href = sceneHash(k, id);
    return `<figure class="artscene k${k}${b.size === 's' ? ' s' : ''}" data-bi="${bi}" data-kind="${k}" data-sid="${esc(id)}" data-href="${esc(href)}" data-st="idle">`
      + `<figcaption class="asc"><span class="asb">${k === '3d' ? '3D 剖析圖' : '2.5D 剖析圖'}</span><b>${esc(b.title || '')}</b></figcaption>`
      + `<div class="asw"><div class="ash">捲到這裡就會載入互動圖…</div></div>`
      + (b.size === 's' ? '<button type="button" class="asmore"></button>' : '')
      + `<div class="asf">${b.caption ? `<span>${esc(b.caption)}</span>` : '<span></span>'}<a class="asl" href="${esc(href)}">在站內完整頁面看 ↗</a></div></figure>`;
  }
  function lazyGroup(g) {
    const L = window.TwLazy;
    if (!L) return Promise.reject(new Error('沒有載入器'));
    /* 'r3d'＝只有 three3d.js（index.html 的 template#lazy-r3d）；舊版 index 沒有這組就退回整包產業頁 */
    if (g === 'r3d' && !(L.srcs && L.srcs('r3d').length)) g = 'ind';
    return L.load(g);
  }
  function disposeScene(fig) {
    if (fig._v) { try { fig._v.dispose(); } catch (e) { /* 已經收過 */ } fig._v = null; }
    const dg = fig.querySelector('.asw > .dgwrap'); if (dg && dg._dg3ro) { dg._dg3ro.disconnect(); dg._dg3ro = null; }
  }
  /* 2.5D：上色與點擊跟題材頁同一套規則（app.js wireThemeDiagram）—— 能對到供應鏈環節就用環節色、同一張圖顏色不重複；
     點環節＝亮起它、其他變淡（再點一次取消）；點代號＝進個股頁。 */
  function wireScene25(root) {
    const A = window.App || {}, L = A.L, PAL = A.PALETTE || ['#4dc2b5', '#a78bfa', '#f59e0b', '#34d399', '#f472b6', '#60a5fa'];
    const used = new Set(), color = {}; let i = 0;
    const pick = (seg) => {
      const sc = seg && L && L.segColor ? L.segColor(seg) : '';
      if (sc && sc !== '#8ea0c4' && !used.has(sc)) { used.add(sc); return sc; }
      while (used.has(PAL[i % PAL.length]) && i < PAL.length * 2) i++;
      const c = PAL[i++ % PAL.length]; used.add(c); return c;
    };
    const nodes = $$('[data-part]', root);
    $$('.vstep[data-p]', root).forEach((n) => { const id = n.dataset.p; if (!(id in color)) color[id] = pick(n.dataset.seg); n.style.setProperty('--c', color[id]); });
    nodes.forEach((n) => { const id = n.dataset.part; if (!id) return; if (!(id in color)) color[id] = pick(n.dataset.seg); n.style.setProperty('--c', color[id]); });
    let cur = null;
    const paint = () => nodes.forEach((n) => { n.classList.toggle('sel', !!cur && n.dataset.part === cur); n.classList.toggle('dim', !!cur && n.dataset.part !== cur); });
    nodes.forEach((n) => { n.style.cursor = 'pointer'; n.onclick = (e) => { e.stopPropagation(); cur = cur === n.dataset.part ? null : n.dataset.part; paint(); }; });
    $$('.scode', root).forEach((n) => { n.style.cursor = 'pointer'; n.onclick = (e) => { e.stopPropagation(); if (okCode(n.dataset.code)) location.hash = '#stock/' + n.dataset.code; }; });
    $$('[data-chain]', root).forEach((n) => { n.style.cursor = 'pointer'; n.onclick = (e) => { e.stopPropagation(); if (/^[\w-]{1,60}$/.test(n.dataset.chain)) location.hash = '#industry/' + n.dataset.chain; }; });
  }
  /* size:'s'：說明卡預設只露前 6 張，其餘收在按鈕後面（three3d 的卡片是非同步搬進 .dgstage-b，所以輪詢幾次等它出現） */
  function wireMore(fig) {
    const btn = $('.asmore', fig); if (!btn) return;
    const upd = () => {
      const n = $$('.dgstage-b > *', fig).length;
      if (n > 6) { fig.dataset.more = '1'; btn.textContent = fig.classList.contains('all') ? '收合零件' : `展開全部 ${n} 個零件`; }
      return n;
    };
    btn.onclick = () => { fig.classList.toggle('all'); upd(); };
    let t = 0; const tick = () => { if (!fig.isConnected) return; if (!upd() && t++ < 20) setTimeout(tick, 250); };
    tick();
  }
  function scenePreview(fig) {
    const w = $('.asw', fig); if (!w || $('.asov', w)) return;
    fig.classList.add('pv');
    const ov = document.createElement('button');
    ov.type = 'button'; ov.className = 'asov'; ov.setAttribute('aria-label', '點開互動：在這裡直接旋轉、點零件');
    ov.innerHTML = '<span>點開互動 ⤢</span>';
    ov.onclick = (e) => {
      e.preventDefault(); e.stopPropagation();
      fig.classList.remove('pv'); ov.remove(); fig.dataset.open = '1';
      if (fig._v && fig._v.refit) { try { fig._v.refit(); } catch (x) { /* 量不到就照原樣 */ } }
    };
    w.appendChild(ov);
  }
  async function initScene(fig) {
    const k = fig.dataset.kind, id = fig.dataset.sid, w = $('.asw', fig), href = fig.dataset.href || '#industry';
    const fail = (why) => {
      if (!fig.isConnected) return;
      disposeScene(fig); fig.classList.remove('pv'); fig.dataset.st = 'fail';
      w.innerHTML = `<div class="asx"><span>這張${k === '3d' ? ' 3D ' : ' 2.5D '}圖暫時載不出來${why ? '（' + esc(why) + '）' : ''}。</span><a href="${esc(href)}">到站內頁面看 ↗</a></div>`;
    };
    fig.dataset.st = 'loading';
    w.innerHTML = '<div class="ash">載入互動圖中…</div>';
    try {
      if (k === '3d') {
        const P = window.TwPerm;
        if (P && P.can && !P.can('ind.3d')) {
          fig.dataset.st = 'locked';
          w.innerHTML = `<div class="asx"><span>3D 互動剖析圖是會員方案功能。</span><a href="${esc(href)}">到產業頁看平面剖析圖 ↗</a></div>`;
          return;
        }
        await lazyGroup('r3d');
        const R = window.Rack3D;
        if (!R || !R.hasScene(id)) return fail('站內沒有這張圖');
        if (!R.supported()) return fail('這個瀏覽器不支援 3D');
        if (!fig.isConnected) return;
        w.innerHTML = '<div class="dg3d"></div>';
        const phone = isPhone();
        const segC = (seg) => { const L = window.App && window.App.L; return (L && L.segColor && L.segColor(seg)) || '#8ea0c4'; };
        /* 10-19 Andy 截圖（800G 交換器）：右欄說明卡超出文章欄被切掉、畫面上方一大片空白、模型偏小偏下。
           below：說明卡一律排在畫布底下（文件流裡，不會被切；桌機排兩欄，CSS 在 .artscene 範圍內）；
           maxH：給一個有限的高度上限，three3d.js 的 tighten() 才會把畫布收到模型剛好塞得下的高度（產業頁同一套），模型置中、不留上方空白。
           anim 一律關：動畫開著時零件會自己動（交換器那顆光模組會來回抽插、整台自轉），取景量到的範圍跟幾秒後畫面上的不一樣，
           實測桌機 1440 模型偏右上 10%；文章裡要的是一張穩定、置中的圖，想轉自己拖。 */
        const small = fig.classList.contains('s');
        const capH = small ? () => (isPhone() ? 240 : 340) : () => Math.round(Math.max(340, Math.min(560, (window.innerHeight || 800) * 0.7)));
        const v = await R.mount(w.firstChild, id, { color: segC, anim: false, onSeg: () => {}, below: true, maxH: capH });
        if (!v) return fail();
        if (!fig.isConnected) { try { v.dispose(); } catch (e) { /* 已離開這篇 */ } return; }
        fig._v = v; fig.dataset.st = 'ready';
        if (small) wireMore(fig);
        if (phone) scenePreview(fig);
      } else {
        await lazyGroup('thm');
        const T = window.ThemeDiagrams;
        if (!T || typeof T[id] !== 'function') return fail('站內沒有這張圖');
        if (!fig.isConnected) return;
        w.innerHTML = `<div class="dgwrap">${T[id]()}</div>`;
        const root = w.firstChild;
        /* fit() 會依容器寬重畫（換掉整張 svg），所以先 fit 再接點擊；之後寬度變了重畫時由 fit 的回呼重接 */
        if (T.fit) T.fit(root, () => wireScene25(root));
        wireScene25(root);
        fig.dataset.st = 'ready';
        if (isPhone()) scenePreview(fig);
      }
    } catch (e) {
      fail(e && e.message ? String(e.message).slice(0, 40) : '');
    }
  }
  function wireScenes(root) {
    const figs = $$('.artscene', root); if (!figs.length) return;
    const go = (fig) => { if (fig.dataset.st === 'idle') initScene(fig); };
    if (typeof IntersectionObserver === 'undefined') { figs.forEach(go); return; }
    const io = new IntersectionObserver((ents) => ents.forEach((e) => { if (e.isIntersecting) { io.unobserve(e.target); go(e.target); } }), { rootMargin: '200px 0px' });
    figs.forEach((f) => io.observe(f));
    root._sceneIO = io;
  }

  /* 11-23 Andy：下載影片只有站主可用；讀者看不到任何下載鈕（hidden＋不給 href／download），<video> 另有 nodownload＋禁右鍵 */
  function dlOk() { try { return isAdminUser() || !!window.TW_PREVIEW; } catch (e) { return false; } }
  function paintDl(root) {
    const ok = dlOk();
    $$('a.avdl', root || document).forEach((a) => {
      if (ok) { a.hidden = false; a.setAttribute('href', a.dataset.src || ''); if (a.dataset.dl) a.setAttribute('download', a.dataset.dl); }
      else { a.hidden = true; a.removeAttribute('href'); a.removeAttribute('download'); }
    });
  }
  window.addEventListener('tw:perm', () => paintDl());
  window.addEventListener('tw:account', () => paintDl());
  new MutationObserver((ms) => { if (ms.some((m) => [...m.addedNodes].some((n) => n.nodeType === 1 && (n.matches('.artvid.mp4') || n.querySelector('.artvid.mp4'))))) paintDl(); }).observe(document.documentElement, { childList: true, subtree: true });

  function blockHTML(b, bi) {
    if (!b || typeof b !== 'object') return '';
    switch (b.t) {
      case 'h': return `<h4 data-bi="${bi}">${esc(b.text)}</h4>`;
      case 'p': return `<p>${esc(b.text)}</p>`;
      case 'ul': return Array.isArray(b.items) ? `<ul>${b.items.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '';
      case 'callout': return `<div class="callout" role="note">${esc(b.text)}</div>`;
      /* 10-17 Andy：「像是這種發佈會，他會有影片，最好是把影片也可以附上在文章中」「會有的區塊是可以直接播放」
         影片區塊：文章裡直接嵌入官方播放器（YouTube 用不留 cookie 的網域；X 用官方嵌入頁），lazy 載入；下方註明來源與日期，附原始連結。
         只收白名單格式的 id，JSON 的字串不會進到網址或 HTML。{t:'video', provider:'youtube'|'x', id, title?, source?, date?} */
      case 'video': {
        const pv = b.provider === 'x' ? 'x' : b.provider === 'youtube' ? 'youtube' : '', id = String(b.id || '');
        if (!(pv === 'youtube' ? /^[A-Za-z0-9_-]{11}$/.test(id) : pv === 'x' ? /^\d{10,25}$/.test(id) : false)) return '';
        const src = pv === 'youtube' ? `https://www.youtube-nocookie.com/embed/${id}?rel=0&playsinline=1` : `https://platform.twitter.com/embed/Tweet.html?id=${id}&theme=dark&dnt=true`;
        const href = pv === 'youtube' ? `https://www.youtube.com/watch?v=${id}` : `https://x.com/i/status/${id}`;
        const cap = [b.source ? '來源：' + b.source : '', b.date || ''].filter(Boolean).join('・');
        return `<figure class="artvid ${pv}">${b.title ? `<figcaption class="avt">${esc(b.title)}</figcaption>` : ''}<div class="avw"><iframe src="${src}" title="${esc(b.title || '影片')}" loading="lazy" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>`
          + `<div class="avc">${cap ? `<span>${esc(cap)}</span>` : ''}<a href="${href}" target="_blank" rel="noopener">在 ${pv === 'youtube' ? 'YouTube' : 'X'} 開啟 ↗</a></div></figure>`;
      }
      /* 2026-11-15 Andy：「做好的影片都需要放在網站上對應的文章內，並且都具備下載功能」
         自家 mp4：{t:'mp4', src:'media/<頻道小寫英文>/<資料夾>/<檔名>.mp4', poster?:'media/…/<檔名>.jpg|png|webp', title?, note?}
         · 文章內直接播（controls、playsinline、preload=metadata），直式影片靠 max-height 不撐爆畫面；下方「下載影片」鈕（同網域，download 屬性有效）
         · src／poster 只收白名單路徑，JSON 字串進不了任意網址；不符直接不畫（不留空框）
         · 下載是功能鍵 art.video.dl（features.js）：訪客關、註冊會員以上開；沒權限＝鈕換成「登入後可下載」，點了開登入視窗，影片本身照播 */
      case 'mp4': {
        const src = String(b.src || ''), pst = String(b.poster || '');
        if (!/^media\/[a-z0-9_-]{2,20}\/[\w.-]{1,80}\/[\w.-]{1,120}\.mp4$/.test(src) || src.includes('..')) return '';
        const poster = /^media\/[a-z0-9_-]{2,20}\/[\w.-]{1,80}\/[\w.-]{1,120}\.(jpg|jpeg|png|webp)$/.test(pst) && !pst.includes('..') ? pst : '';
        const folder = src.split('/')[2];
        const dlName = (String(b.title || '').replace(/[\\/:*?"<>|\r\n]+/g, ' ').trim().slice(0, 60) || folder) + '.mp4';
        return `<figure class="artvid mp4" data-bi="${bi}">${b.title ? `<figcaption class="avt">${esc(b.title)}</figcaption>` : ''}<div class="avm"><video controls controlsList="nodownload noremoteplayback" disablePictureInPicture oncontextmenu="return false" playsinline preload="metadata" src="${esc(src)}"${poster ? ` poster="${esc(poster)}"` : ''} aria-label="${esc(b.title || '影片')}"></video></div>`
          + `<div class="avc">${b.note ? `<span>${esc(String(b.note).replace(/[；，;,]?\s*(登入後)?可下載/g, ''))}</span>` : '<span></span>'}<a class="avdl" hidden data-src="${esc(src)}" data-dl="${esc(dlName)}">下載影片 ⬇</a></div></figure>`;
      }
      case 'table': {
        const head = Array.isArray(b.head) ? b.head : [], rows = Array.isArray(b.rows) ? b.rows : [];
        return `<div class="tbw"><table>${head.length ? `<thead><tr>${head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead>` : ''}<tbody>${rows.map((r) => `<tr>${(Array.isArray(r) ? r : [r]).map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
      }
      /* 11-23 Andy：有公司就盡量附 LOGO。logo 欄位只收站內 articles/logos/ 底下的圖（維基共享資源下載、授權記在 SOURCES.md）。 */
      case 'stocks': {
        /* 11-23：item 可加 biz（主要業務一句）、mkt（交易所）；mkt 不是台股（TWSE／TPEx／沒填）＝外國公司：不連 #stock、代號放寬 1～6 碼英數。
           卡片有 biz／mkt 任一個才走新版（LOGO 或文字卡＋代號・交易所＋業務一行＋本文角色一行、等高）；舊資料維持原樣。 */
        const its = (Array.isArray(b.items) ? b.items : []).filter((x) => x && (isTwItem(x) ? okCode(x.code) : okForeign(x.code)));
        if (!its.length) return '';
        const anyF = its.some((x) => !isTwItem(x)), neo = its.some((x) => x.biz || x.mkt);
        const ttl = esc(b.title || (anyF ? '相關公司' : '相關台股'));   // 11-23：新版卡片的標題用文章小標（h4）樣式，文章裡不再另放一個同名小標（避免重複標題）
        if (neo) {
          const abbr = (n, c) => { n = String(n || '').trim(); if (/[A-Za-z]/.test(n) && !/[\u4e00-\u9fff]/.test(n)) { const w = n.split(/[\s.\-]+/).filter(Boolean); return (w.length > 1 ? w[0][0] + w[1][0] : n.slice(0, 2)).toUpperCase(); } return n ? Array.from(n).slice(0, 2).join('') : String(c).slice(0, 2); };
          return `<div class="artstk neo"><h4 class="sth">${ttl}</h4><div class="g">${its.map((x) => {
            const tw = isTwItem(x), mk = tw ? '' : String(x.mkt || '').replace(/[^\w .-]/g, '').slice(0, 12);
            const lg = okLogo(x.logo) ? `<i class="lg"${/^#[0-9a-f]{6}$/i.test(x.logobg || '') ? ` style="background:${x.logobg}"` : ''}><img src="${esc(x.logo)}" alt="" loading="lazy" decoding="async"></i>` : `<i class="lg tx" aria-hidden="true">${esc(abbr(x.name, x.code))}</i>`;
            const inner = `<div class="h">${lg}<div class="t"><b>${esc(x.code)}${mk ? `<em>・${esc(mk)}</em>` : ''}</b><span>${esc(x.name || '')}</span></div></div>${x.biz ? `<div class="bz">${esc(x.biz)}</div>` : ''}${x.why ? `<div class="w">${esc(x.why)}</div>` : ''}`;
            return tw ? `<a href="#stock/${esc(x.code)}" data-code="${esc(x.code)}" title="${esc((x.name || '') + ' ' + x.code)}：到個股頁看 K 線與基本面">${inner}</a>`
              : `<div class="sc" data-code="${esc(x.code)}" title="${esc((x.name || '') + ' ' + x.code + (mk ? '・' + mk : ''))}">${inner}</div>`;
          }).join('')}</div></div>`;
        }
        return `<div class="artstk"><div class="lbl">${ttl}</div><div class="g">${its.map((x) => `<a href="#stock/${esc(x.code)}" data-code="${esc(x.code)}" title="${esc((x.name || '') + ' ' + x.code)}：到個股頁看 K 線與基本面">
          <div class="h">${okLogo(x.logo) ? `<i class="lg"${/^#[0-9a-f]{6}$/i.test(x.logobg || '') ? ` style="background:${x.logobg}"` : ''}><img src="${esc(x.logo)}" alt="" loading="lazy" decoding="async"></i>` : (its.some((y) => okLogo(y.logo)) ? '<i class="lg e" aria-hidden="true"></i>' : '')}<b>${esc(x.code)}</b><span>${esc(x.name || '')}</span></div>${x.why ? `<div class="w">${esc(x.why)}</div>` : ''}</a>`).join('')}</div></div>`;
      }
      /* 2026-11-15 頻道貼文存檔（談晴說礙等）：{t:'img', items:[{src:'articles/<頻道>/img/<檔名>.jpg', alt, cap?}], title?, note?}
         只收站內 articles/<小寫英文>/img/ 底下的 jpg／png／webp，JSON 字串進不了任意網址。 */
      case 'img': {
        const its = (Array.isArray(b.items) ? b.items : []).filter((x) => x && /^articles\/[a-z]{2,20}\/img\/(?:[a-z0-9_-]{1,30}\/)?[\w.-]{1,120}\.(jpg|jpeg|png|webp|svg)$/.test(String(x.src || '')));
        if (!its.length) return '';
        return `<figure class="artfig artimgs${b.layout === 'obj' ? ' obj' : ''}" data-bi="${bi}">${b.title ? `<figcaption class="fh">${esc(b.title)}</figcaption>` : ''}<div class="aigw${its.length === 1 ? ' one' : ''}"${b.layout === 'obj' ? ` style="--n:${Math.min(its.length, 3)}"` : ''}>${its.map((x, i) => `<a href="${esc(x.src)}" target="_blank" rel="noopener" class="aig"><img src="${esc(x.src)}" alt="${esc(x.alt || `第 ${i + 1} 張`)}" loading="lazy" decoding="async"><span>${esc(x.cap || `${i + 1}／${its.length}`)}</span></a>`).join('')}</div>${b.note ? `<div class="aign">${esc(b.note)}</div>` : ''}</figure>`;
      }
      /* 外部連結清單（例如本篇在 IG／Threads 的公開網址）：{t:'links', title?, items:[{label, url}]}，只收 http(s) */
      case 'links': {
        const its = (Array.isArray(b.items) ? b.items : []).filter((x) => x && x.label && okUrl(x.url));
        if (!its.length) return '';
        return `<div class="artxl">${b.title ? `<div class="lbl">${esc(b.title)}</div>` : ''}${its.map((x) => `<a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.label)} ↗</a>`).join('')}</div>`;
      }
      /* 2026-11-20 科技透明圈文章補強（獨立站樣板同一組欄位；只有新文章用到，舊文章沒這些 t 不受影響）
         lead 結論 {text, more?}｜sum 3 個重點 {title?, items[]}｜term 名詞框 {title?, items:[{k,v}]}
         rel 延伸閱讀 {title?, items:[{id,title,why?}]}（連站內文章 #article/<id>）｜cover 原圖可下載 {src:'media/<頻道>/<資料夾>/cover.jpg', alt, title?, note?} */
      case 'lead': return `<p class="alead">${esc(b.text)}</p>${b.more ? `<p>${esc(b.more)}</p>` : ''}`;
      case 'sum': return Array.isArray(b.items) && b.items.length ? `<div class="asum"><div class="at">${esc(b.title || '3 個重點')}</div><ol>${b.items.map((x) => `<li>${esc(x)}</li>`).join('')}</ol></div>` : '';
      case 'term': return Array.isArray(b.items) && b.items.length ? `<div class="aterm"><div class="at">${esc(b.title || '名詞解釋')}</div><dl>${b.items.map((x) => `<dt>${esc(x.k)}</dt><dd>${esc(x.v)}</dd>`).join('')}</dl></div>` : '';
      case 'rel': {
        const its = (Array.isArray(b.items) ? b.items : []).filter((x) => x && okId(x.id) && x.title);
        return its.length ? `<section class="arel"><div class="at">${esc(b.title || '延伸閱讀')}</div>${its.map((x) => `<a href="#article/${esc(x.id)}"><b>${esc(x.title)}</b>${x.why ? `<span>${esc(x.why)}</span>` : ''}</a>`).join('')}</section>` : '';
      }
      /* 11-23 Andy：影片下方的封面原圖整塊不顯示（讀者與站主都不顯示）；JSON 內的 cover 區塊保留不用刪 */
      case 'cover': return '';
      case 'kpi': return kpiHTML(b);
      case 'chart': return chartHTML(b, bi);
      case 'flow': return flowHTML(b, bi);
      case 'stack': return stackHTML(b, bi);
      case 'illus': return illusHTML(b, bi);
      case 'steps': return stepsHTML(b, bi);
      case 'compare': return compareHTML(b, bi);
      case 'scene': return sceneHTML(b, bi);
      default: return '';
    }
  }

  /* ------------------------------------------------------------------ 單篇：圖表（ECharts，走 App.chart 包裝層：提示框掛 body、長條漸層、尺寸自動跟） */
  function okLogo(u) { return /^articles\/logos\/[\w.-]{1,40}\.(svg|png|jpg|webp)$/.test(String(u || '')); }
  function cssv(n, fb) { try { return getComputedStyle(document.documentElement).getPropertyValue(n).trim() || fb; } catch (e) { return fb; } }
  function chartOption(b) {
    /* ★ 2026-10-17（Andy：「圖表風格需要 Follow 我網頁內的風格」）：文章圖表改吃網站本體同一套（docs/chart_library.md C 直條／D 橫條／E 時間軸）。
       以前文章自己一套：--art-p1..7 七色調色盤（橫條每列一色）、自己算的漸層（50%／42%）、四角都圓、金色標註、橫條有直格線、數字用黑體。
       現在：
         · 顏色＝網站類別色盤 --cat-1..4（同一系列一個色；單系列一律 --cat-1 青藍，跟管理區、產業地圖同一個色）；
           柱＋線同圖時線從 --cat-3（琥珀）起輪，跟個股頁「月營收＋YoY」同一組；紅漲綠跌＝網站 --rise／--fall
         · 漸層＝網站 App.barStyle.dir（直條上實下 45%、橫條左 55% 右實；負值方向相反）—— 呼叫網站那一支，不複製
         · 圓角＝只圓長出去那一端 3px（App.barStyle.R），不是四角圓
         · 粗細、底軌、柱頂數字字級、時間軸格線＝交給 App.chart 的共用層（softenOption／TimeGrid），這裡不再寫 barMaxWidth
         · 選取／標註＝琥珀（--amber，C 款「被選那根換強調色」）；滑過＝該條 2px 外框、其他維持原色（C／D 款）
         · 數值標籤等寬字（App.MONO）、軸字 12px ink3、橫條不畫直格線（D 款靠底軌與零軸線）、名稱不截斷（D 款） */
    const A = window.App || {};
    const CH = A.CH || {};
    const C = { hl: cssv('--amber', CH.amber || '#ffb454'),
      ink: cssv('--ink', CH.ink || '#fbfaf6'), ink2: cssv('--ink-2', CH.ink2 || '#c8d0e2'), ink3: cssv('--ink-3', CH.ink3 || '#9ba8c4'), line: cssv('--line', CH.line || '#26385f'), grid: cssv('--grid', CH.grid || 'rgba(255,255,255,.06)'), panel: cssv('--panel', '#142142') };
    /* 12-05 深色主題文字對比：軸標、數值標、圖例的字各升一階（ink3→ink2、ink2→ink）；淺色主題維持原本那一階，外觀不變。線條與參考線仍用原色 */
    const DARKT = document.documentElement.getAttribute('data-theme') !== 'light';
    const TX2 = DARKT ? C.ink : C.ink2, TX3 = DARKT ? C.ink2 : C.ink3;
    const NF = A.NUM_FONT || 'monospace';
    const MF = A.MONO || NF;
    const CAT = [1, 2, 3, 4].map((k) => cssv('--cat-' + k, [CH.cyan, CH.violet, CH.amber, CH.lime][k - 1] || '#8fb2f2'));
    const P = CAT;                                            // 長條系列：cat-1 起輪
    const PL = [CAT[2], CAT[1], CAT[3], CAT[0]];              // 跟長條同圖的折線：琥珀起輪（藍橘一組，色盲也分得出）
    const rgbaOf = (c, a) => { const m = /^#([0-9a-f]{6})$/i.exec(String(c).trim()); if (!m) return c; const h = m[1]; return `rgba(${parseInt(h.slice(0, 2), 16)},${parseInt(h.slice(2, 4), 16)},${parseInt(h.slice(4), 16)},${a})`; };
    const BS = A.barStyle || null;
    const RR = (BS && BS.R) || 3;
    // 同色漸層：網站那一支（App.barStyle.dir）；它認不得的色（極少見）才退回同一組比例自己算
    const grad = (c, horiz, neg) => (BS && BS.dir && BS.dir(c, horiz, !!neg)) || (horiz
      ? { type: 'linear', x: 0, y: 0, x2: 1, y2: 0, colorStops: neg ? [{ offset: 0, color: rgbaOf(c, 1) }, { offset: 1, color: rgbaOf(c, 0.55) }] : [{ offset: 0, color: rgbaOf(c, 0.55) }, { offset: 1, color: rgbaOf(c, 1) }] }
      : { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: neg ? [{ offset: 0, color: rgbaOf(c, 0.45) }, { offset: 1, color: rgbaOf(c, 1) }] : [{ offset: 0, color: rgbaOf(c, 1) }, { offset: 1, color: rgbaOf(c, 0.45) }] });
    // 圓角只圓長出去那一端（[左上, 右上, 右下, 左下]）
    const cap = (horiz, neg) => (horiz ? (neg ? [RR, 0, 0, RR] : [0, RR, RR, 0]) : (neg ? [0, 0, RR, RR] : [RR, RR, 0, 0]));
    const barSt = (c, horiz, v) => { const neg = v != null && v < 0; return { color: grad(c, horiz, neg), borderRadius: cap(horiz, neg) }; };
    const hlStyle = (horiz, v) => barSt(C.hl, horiz, v);
    const EMPH = { itemStyle: { borderColor: C.ink, borderWidth: 2 } };   // 滑過：該條加 2px 外框、其他維持原色
    const kind = ['bar', 'line', 'barline', 'hbar', 'range'].includes(b.kind) ? b.kind : 'bar';
    const x = b.x.map(String), n = x.length;
    const unit = b.unit ? String(b.unit) : '', u2 = b.y2unit ? String(b.y2unit) : '';
    const hl = new Set((Array.isArray(b.highlight) ? b.highlight : []).map(Number).filter((i) => i >= 0 && i < n));
    const marks = new Map(); (Array.isArray(b.marks) ? b.marks : []).forEach((m) => { if (m && m.text) { const i = x.indexOf(String(m.x)); if (i >= 0) marks.set(i, String(m.text)); } });
    const tipBase = Object.assign({}, A.tip || {}, { trigger: 'axis', triggerOn: 'mousemove|click' });
    const axLab = { color: TX3, fontSize: 12, fontFamily: NF };
    /* 橫條的類別名（D 款：名稱在左、完整不截斷，黑體 ink2 —— 產業地圖「族群漲跌幅」同一組）。
       手機寬度有限：超過 7em 換行（不加省略號，字一個都不少）；桌機整段照寫，containLabel 自己留寬。 */
    const isNarrow = document.documentElement.classList.contains('m4') || window.innerWidth <= 640;
    const catLabH = Object.assign({ color: TX2, fontSize: 12, fontFamily: 'Noto Sans TC, sans-serif' }, isNarrow ? { width: 96, overflow: 'break', lineHeight: 14 } : {});
    const legend = (names) => (names.length > 1 ? { top: 0, left: 0, textStyle: { color: TX2, fontSize: 12 }, data: names } : undefined);   // 網站圖例（個股頁營收圖手機版同一組）
    const ser0 = b.series.filter((s) => s && Array.isArray(s.data)).slice(0, 4);
    const sName = (s, i) => String(s.name || ('系列' + (i + 1)));

    /* ★ 2026-10-17（visual_playbook 第 7 節高優先 #1、#2；Andy：「觀眾大多為視覺系生物，對圖片圖表敏感度高於文字」）
       ① signed:true（別名 sign:true）：長條依正負上色 —— 台股慣例紅漲綠跌，直接用站上的 --rise／--fall（深淺主題各自一組、對底色對比都量過），
          標籤與提示框的數字帶正負號。漲跌、買賣超這種圖以前正負同色，一眼看不出誰跌。
       ② refs:[{y,label}]（hbar／range 用 x）：水平（橫條時是垂直）參考線；bands:[{from,to,label}]：類別軸上的區間陰影（升息期間、2008 年那段）。
       全部白名單：數值一定要是有限數字、離資料範圍太遠的丟掉（不然整張圖被壓扁）、最多 4 條／4 段；
       文字一律清成純文字（去掉控制字元，ECharts 富文字用的大括號與直線換成全形），而且只從 formatter「函式」回傳 —— 不當 ECharts 樣板字串、也不進 HTML。
       沒帶這三個欄位的舊圖：下面每一段都不會動到 option（驗收比對舊圖 option 逐字一樣）。 */
    const signed = b.signed === true || b.sign === true;
    const RISE = cssv('--rise', '#ff4d6d'), FALL = cssv('--fall', '#2ee59d'), FLAT = cssv('--flat', '#8ea0c4');
    const sgnCol = (v) => (v > 0 ? RISE : v < 0 ? FALL : FLAT);
    const fmtS = (v) => { const z = num(v); return z == null ? '—' : (z > 0 ? '+' : '') + fmtN(z); };
    const fmtV = signed ? fmtS : fmtN;
    const plain = (t, max) => String(t == null || typeof t === 'object' ? '' : t).replace(/[\u0000-\u001f\u007f]/g, '').replace(/\{/g, '｛').replace(/\}/g, '｝').replace(/\|/g, '｜').trim().slice(0, max);
    const realNum = (v) => ((typeof v === 'number' || (typeof v === 'string' && v.trim() !== '')) ? num(v) : null);
    const horizK = kind === 'hbar' || kind === 'range';
    const refs0 = (Array.isArray(b.refs) ? b.refs : []).map((r) => {
      if (!r || typeof r !== 'object' || Array.isArray(r)) return null;
      const v = realNum(horizK ? (r.x != null ? r.x : r.y) : r.y);
      return v == null || Math.abs(v) > 1e15 ? null : { v, label: plain(r.label != null ? r.label : r.text, 24) };
    }).filter(Boolean).slice(0, 4);
    // 區間：from／to 先找一模一樣的類別；找不到而且類別是遞增的日期字串（2022-03、2024-10-01），就取落在區間裡的第一根與最後一根
    const DATEY = /^\d{4}([-/.]\d{1,2}){0,2}$/;
    const dateCats = n > 1 && x.every((c) => DATEY.test(c)) && x.every((c, i) => i === 0 || x[i - 1] < c);
    const catIdx = (v, first) => {
      if (v == null || typeof v === 'object') return -1;
      const t = String(v), k = x.indexOf(t); if (k >= 0) return k;
      if (!dateCats || !DATEY.test(t)) return -1;
      if (first) return x.findIndex((c) => c >= t || c.startsWith(t));
      for (let i = n - 1; i >= 0; i--) if (x[i] <= t || x[i].startsWith(t)) return i;
      return -1;
    };
    const bands = (Array.isArray(b.bands) ? b.bands : []).map((r) => {
      if (!r || typeof r !== 'object' || Array.isArray(r)) return null;
      let i0 = catIdx(r.from, true), i1 = catIdx(r.to, false);
      if (i0 < 0 || i1 < 0) return null;
      if (i0 > i1) [i0, i1] = [i1, i0];
      return { i0, i1, label: plain(r.label != null ? r.label : r.text, 14) };
    }).filter(Boolean).slice(0, 4);
    const refFit = (lo, hi) => {     // 資料範圍上下各再一個「範圍寬」以外的參考線丟掉（寫錯單位的 1e6 不會把整張圖壓成一條線）
      if (!isFinite(lo) || !isFinite(hi)) { refs0.length = 0; return; }
      const span = Math.max(hi - lo, Math.abs(hi), Math.abs(lo), 1e-9);
      for (let i = refs0.length - 1; i >= 0; i--) if (refs0[i].v < lo - span || refs0[i].v > hi + span) refs0.splice(i, 1);
    };
    /* 參考線與留白掛在一條看不見的輔助系列上（名稱 REFN）：
       · 參考線的值也放進這條系列的資料 → ECharts 算座標範圍時會把它算進去、刻度照樣取整，線不會畫到圖外；
       · 正負長條：把最負那根再往外推一點，負值標籤（在長條下方／左方）才不會壓到軸的字；
       · 舊圖完全沒有這條系列。提示框一律把它濾掉。
       區間陰影另外一條自訂系列（BANDN）：ECharts 的 markArea 在類別軸上只能從「第一根的中心」畫到「最後一根的中心」，
       頭尾兩根各被切掉一半（看起來像那根不在區間裡）；自己畫才能蓋滿整格（第一根左緣到最後一根右緣）。 */
    const REFN = '__artaux';
    const BANDN = '__artband';
    const auxSeries = (extra) => {
      const vals = refs0.map((r) => r.v).concat(extra || []);
      const bs = bandSeries();
      if (!vals.length) return bs;
      const valAx = horizK ? 'xAxis' : 'yAxis';
      const o = { name: REFN, id: REFN, type: 'line', silent: true, symbol: 'none', showSymbol: false, lineStyle: { opacity: 0, width: 0 }, tooltip: { show: false }, z: 1,
        data: x.map((c, i) => (i < vals.length ? (horizK ? [vals[i], c] : vals[i]) : (horizK ? [null, c] : null))) };
      if (refs0.length) o.markLine = { silent: true, symbol: 'none', animation: false,
        lineStyle: { color: C.ink2, type: 'dashed', width: 1.4 },
        data: refs0.map((r) => ({ [valAx]: r.v, label: { show: true, position: horizK ? 'start' : 'insideEndTop', color: C.ink, fontSize: 12, fontFamily: NF,
          backgroundColor: C.panel, padding: [2, 4], borderRadius: 3, formatter: () => (r.label ? r.label + ' ' : '') + fmtN(r.v) + unit } })) };
      return bs ? [o, bs] : o;
    };
    function bandSeries() {
      if (!bands.length) return null;
      const fill = rgbaOf(C.ink3, 0.16);
      return { name: BANDN, id: BANDN, type: 'custom', silent: true, z: 0, animation: false, legendHoverLink: false, tooltip: { show: false }, emphasis: { disabled: true }, clip: false,   // 不裁切：標籤在繪圖區上方那一條（矩形自己已經夾在繪圖區裡）
        encode: horizK ? { y: 0 } : { x: 0 }, dimensions: ['i0', 'i1'],
        data: bands.map((r) => [r.i0, r.i1]),
        renderItem: (params, api) => {
          const cs = params.coordSys, r = bands[params.dataIndex];
          if (!r) return null;
          if (!horizK) {
            const w = api.size([1, 0])[0];
            const a = api.coord([r.i0, 0])[0] - w / 2, z = api.coord([r.i1, 0])[0] + w / 2;
            const L = Math.max(cs.x, a), R = Math.min(cs.x + cs.width, z);
            if (!(R > L)) return null;
            const kids = [{ type: 'rect', shape: { x: L, y: cs.y, width: R - L, height: cs.height }, style: { fill } }];
            /* 標籤放在繪圖區上方那一條（grid.top 多留了 20px），置中在陰影上方。可用寬度＝到「相鄰陰影中心」的距離（兩邊各拿一半，
               所以相鄰兩段的字一定不會疊）且不超出繪圖區左右；太長才截成「…」。手機上窄的陰影（3 根 ≈ 34px）也放得下兩三個字以上。 */
            if (r.label) {
              const mid = (q) => (api.coord([q.i0, 0])[0] + api.coord([q.i1, 0])[0]) / 2;
              const me = Math.min(Math.max((L + R) / 2, cs.x), cs.x + cs.width);
              let room = 2 * Math.min(me - cs.x, cs.x + cs.width - me);
              bands.forEach((q) => { if (q !== r) room = Math.min(room, Math.abs(mid(q) - me) - 6); });
              room = Math.max(room, R - L, 24);
              kids.push({ type: 'text', style: { text: r.label, x: me, y: cs.y - 4, align: 'center', verticalAlign: 'bottom', fill: C.ink2, fontSize: 12, width: room, overflow: 'truncate', ellipsis: '…' } });
            }
            return { type: 'group', children: kids };
          }
          const h = api.size([0, 1])[1];
          const ya = api.coord([0, r.i0])[1], yz = api.coord([0, r.i1])[1];
          const T = Math.max(cs.y, Math.min(ya, yz) - h / 2), B = Math.min(cs.y + cs.height, Math.max(ya, yz) + h / 2);
          if (!(B > T)) return null;
          const kids = [{ type: 'rect', shape: { x: cs.x, y: T, width: cs.width, height: B - T }, style: { fill } }];
          if (r.label) kids.push({ type: 'text', style: { text: r.label, x: cs.x + cs.width - 4, y: T + 3, align: 'right', verticalAlign: 'top', fill: C.ink2, fontSize: 12 } });
          return { type: 'group', children: kids };
        } };
    }
    const auxTop = bands.some((r) => r.label) && !horizK ? 20 : 0;      // 直的：陰影標籤放在繪圖區上方那一條
    const refTop = refs0.length && horizK ? 20 : 0;                     // 橫的：參考線標籤放在線的頂端（繪圖區上方；類別軸是反向的，所以是 start 那一端）
    const noAux = (arr) => arr.filter((p) => p && p.seriesName !== REFN && p.seriesName !== BANDN);

    if (kind === 'range') {
      const out = [], names = [];
      let lo = Infinity, hi = -Infinity;
      ser0.forEach((s, si) => {
        const pr = x.map((_, i) => { const d = s.data[i]; const a = Array.isArray(d) ? num(d[0]) : null, z = Array.isArray(d) ? num(d[1]) : null; return a == null || z == null ? null : [Math.min(a, z), Math.max(a, z)]; });
        pr.forEach((p) => { if (p) { lo = Math.min(lo, p[0]); hi = Math.max(hi, p[1]); } });
        const col = P[si % P.length];
        names.push(sName(s, si));
        // 區間條＝D 款橫條：同一系列一個色（單系列 --cat-1），只圓右端；左端數字照舊在條內左側
        out.push({ name: sName(s, si) + '__base', type: 'bar', stack: 'r' + si, silent: true, itemStyle: { color: 'transparent' }, data: pr.map((p) => (p ? p[0] : null)),
          label: { show: true, position: 'insideRight', color: TX2, fontSize: 12, fontFamily: MF, formatter: (q) => fmtN(q.value) }, tooltip: { show: false } });
        out.push({ name: sName(s, si), type: 'bar', stack: 'r' + si, emphasis: EMPH, data: pr.map((p, i) => (p ? { value: p[1] - p[0], _r: p, itemStyle: hl.has(i) ? hlStyle(true) : barSt(col, true) } : null)),
          itemStyle: { color: grad(col, true), borderRadius: cap(true, false) },
          label: { show: true, position: 'right', color: TX2, fontSize: 12, fontFamily: MF, formatter: (q) => (q.data && q.data._r ? fmtN(q.data._r[1]) + unit : '') } });
      });
      if (!isFinite(lo)) return null;
      const pad = Math.max((hi - lo) * 0.3, Math.abs(hi) * 0.05, 1);
      let mn = Math.floor(lo - pad); if (lo >= 0 && mn < 0) mn = 0;
      refFit(lo, hi);
      if (refs0.some((r) => r.v < mn)) mn = Math.floor(Math.min(...refs0.map((r) => r.v)));
      const ax = auxSeries(); if (ax) out.push(...[].concat(ax));
      return {
        grid: { left: 8, right: 64, top: (names.length > 1 ? 30 : 8) + refTop, bottom: 4, containLabel: true },
        legend: legend(names),
        tooltip: Object.assign({}, tipBase, { axisPointer: { type: 'shadow' }, formatter: (ps) => {
          const arr = (Array.isArray(ps) ? ps : [ps]).filter((p) => p.data && p.data._r);
          if (!arr.length) return '';
          const i = arr[0].dataIndex;
          return `<b>${esc(x[i])}</b>` + arr.map((p) => `<br>${p.marker}${esc(p.seriesName)}：${fmtN(p.data._r[0])} ～ ${fmtN(p.data._r[1])}${esc(unit)}`).join('') + (marks.has(i) ? `<br>◆ ${esc(marks.get(i))}` : '');
        } }),
        xAxis: { type: 'value', min: mn, name: unit, nameLocation: 'end', nameTextStyle: { color: TX3, fontSize: 12 }, axisLabel: axLab, splitLine: { show: false }, axisLine: { show: false }, axisTick: { show: false } },
        yAxis: { type: 'category', inverse: true, data: x, axisLabel: catLabH, axisTick: { show: false }, axisLine: { show: false } },
        series: out, timeGrid: false, m4dz: false,
      };
    }

    if (kind === 'hbar') {
      const s = ser0[0]; if (!s) return null;
      const vals = x.map((_, i) => num(s.data[i]));
      const pos = vals.filter((v) => v != null && v > 0);
      const logAx = !signed && pos.length === vals.length && pos.length > 1 && Math.max(...pos) / Math.min(...pos) > 200;   // 差距太大（6 萬倍 vs 100 倍）改對數軸，小的那條才看得到
      const fin = vals.filter((v) => v != null), lo = Math.min(0, ...fin), hi = Math.max(0, ...fin);
      refFit(lo, hi); if (logAx) for (let i = refs0.length - 1; i >= 0; i--) if (refs0[i].v <= 0) refs0.splice(i, 1);
      // 正負橫條：負值標籤在長條左邊，最負那根再往左推 22% 的範圍，標籤才不會壓到左邊的類別名稱
      const aux = auxSeries(signed && lo < 0 ? [lo - (hi - lo) * 0.22] : null);
      // D 款：同一系列一個色（--cat-1）；選取／標註那列換琥珀。正負上色時顏色不能換（紅綠有意義），改成 2px 外框
      const barItem = (v, i) => {
        if (!signed) return hl.has(i) || marks.has(i) ? hlStyle(true, v) : barSt(P[0], true, v);
        const st = barSt(sgnCol(v), true, v);
        return hl.has(i) || marks.has(i) ? Object.assign(st, { borderColor: C.ink, borderWidth: 2 }) : st;
      };
      return {
        grid: { left: 8, right: 64, top: 8 + refTop, bottom: logAx ? 24 : 4, containLabel: true },
        tooltip: Object.assign({}, tipBase, { axisPointer: { type: 'shadow' }, formatter: (ps) => { const p = noAux(Array.isArray(ps) ? ps : [ps])[0]; if (!p) return ''; const i = p.dataIndex;
          return `<b>${esc(x[i])}</b><br>${p.marker}${esc(p.seriesName)}：${fmtV(vals[i])}${esc(unit)}` + (marks.has(i) ? `<br>◆ ${esc(marks.get(i))}` : ''); } }),
        // D 款：不畫直格線、不畫數值軸線（產業地圖族群漲跌幅同一組）；有正有負時零軸那條用 ink3 1.5px 分正負
        xAxis: logAx ? { type: 'log', logBase: 10, name: (unit ? unit + '・' : '') + '對數刻度', nameLocation: 'middle', nameGap: 26, nameTextStyle: { color: TX3, fontSize: 12 }, axisLabel: axLab, splitLine: { show: false }, axisLine: { show: false }, axisTick: { show: false } }
          : Object.assign({ type: 'value', name: unit, nameTextStyle: { color: TX3, fontSize: 12 }, axisLabel: axLab, splitLine: { show: false }, axisLine: { show: false }, axisTick: { show: false } },
            /* 12-04 最長那根的數值標籤（例：4,650）會超出底軌末端：軸上限多留 15% 再取整（跟網站 theme4 長條同一招），標籤落在底軌內 */
            window.T4 && typeof window.T4.niceUp === 'function' ? { max: (v) => (v.max > 0 ? window.T4.niceUp(v.max * 1.15) : v.max) } : {}),
        yAxis: { type: 'category', inverse: true, data: x, axisLabel: catLabH, axisTick: { show: false },
          axisLine: lo < 0 ? { show: true, onZero: true, lineStyle: { color: C.ink3, width: 1.5 } } : { show: false } },
        series: [{ name: sName(s, 0), type: 'bar', emphasis: EMPH,
          data: vals.map((v, i) => { const d = { value: v, itemStyle: barItem(v, i) }; if (signed && v != null && v < 0) d.label = { position: 'left' }; return d; }),
          itemStyle: { color: grad(signed ? RISE : P[0], true) },
          label: { show: true, position: 'right', color: TX2, fontSize: 12, fontFamily: MF, formatter: (q) => fmtV(q.value) + (marks.has(q.dataIndex) ? ' ◆' : '') } }].concat(aux ? [].concat(aux) : []),
        timeGrid: false, m4dz: false,
      };
    }

    // bar／line／barline：直的
    const isM = document.documentElement.classList.contains('m4') || window.innerWidth <= 640;
    const hasY2 = ser0.some((s) => Number(s.axis) === 1);
    const names = ser0.map(sName);
    const showLab = (i) => !marks.has(i) && (n <= (isM ? 6 : 10) || i === n - 1 || hl.has(i));
    // 系列色：長條 --cat-1 起輪；折線在有長條的圖從琥珀起輪（個股頁「月營收＋YoY」同一組），純折線圖從 --cat-1 起輪
    const anyBarS = ser0.some((s, si) => (s.type === 'bar') || (s.type !== 'line' && (kind === 'bar' || (kind === 'barline' && si === 0))));
    let barK = 0, lineK = 0;
    const series = ser0.map((s, si) => {
      const typ = s.type === 'line' || s.type === 'bar' ? s.type : (kind === 'line' ? 'line' : kind === 'barline' && si > 0 ? 'line' : 'bar');
      const ax = hasY2 && Number(s.axis) === 1 ? 1 : 0;
      const col = typ === 'bar' ? P[barK++ % P.length] : (anyBarS ? PL : P)[lineK++ % P.length];
      const vals = x.map((_, i) => num(s.data[i]));
      const sg = signed && typ === 'bar';      // 正負上色只套長條；同一張圖的折線照原本的色
      const lab = { show: false, position: 'top', color: TX2, fontSize: 12, fontFamily: MF, formatter: (q) => (sg ? fmtS : fmtN)(q.value) };
      const o = { name: sName(s, si), type: typ, yAxisIndex: ax, itemStyle: { color: typ === 'bar' ? grad(sg ? RISE : col, false) : col }, label: lab,
        data: vals.map((v, i) => { const d = { value: v };
          if (sg) { d.itemStyle = barSt(sgnCol(v), false, v); if (hl.has(i)) Object.assign(d.itemStyle, { borderColor: C.ink, borderWidth: 2 }); }
          else if (typ === 'bar') d.itemStyle = hl.has(i) ? hlStyle(false, v) : barSt(col, false, v);
          if (si === 0 || typ === 'bar' || ser0.length === 1) { if (showLab(i)) d.label = sg && v != null && v < 0 ? { show: true, position: 'bottom' } : { show: true }; } return d; }) };
      if (typ === 'line') Object.assign(o, { symbol: 'circle', symbolSize: 6, showAllSymbol: true, lineStyle: { width: 2, color: col }, z: 3 });
      else o.emphasis = EMPH;
      return o;
    });
    // 標註點：放在第一個系列的那根上，文字在點上方；右半邊的靠右對齊（不衝出圖外）
    if (marks.size && series[0]) {
      const s0 = series[0];
      s0.markPoint = { symbol: 'circle', symbolSize: 9, itemStyle: { color: C.hl, borderColor: C.panel, borderWidth: 2 },
        data: [...marks.entries()].sort((p, q) => p[0] - q[0]).map(([i, t], k) => { const v = s0.data[i].value; const right = i > (n - 1) / 2 && n > 1;
          // 好幾個標註時一高一低錯開（不然相鄰兩根的標籤會疊在一起）
          return { coord: [x[i], v], value: v, name: t, label: { show: true, position: 'top', distance: 6 + (k % 2) * 26, align: n === 1 ? 'center' : right ? 'right' : 'left', offset: [right ? 6 : -6, 0],
            formatter: () => `${t}　${fmtN(v)}${unit}`, color: C.ink, fontSize: 12, backgroundColor: C.panel, borderColor: C.hl, borderWidth: 1, borderRadius: 4, padding: [3, 6] } }; }) };
    }
    const unitOf = (si) => (series[si] && series[si].yAxisIndex === 1 ? u2 : unit);
    const sgnOf = (si) => signed && series[si] && series[si].type === 'bar';
    let aux = null;
    if (signed || refs0.length || bands.length) {
      const fin = []; series.forEach((s) => { if (s.yAxisIndex !== 1) s.data.forEach((d) => { if (d.value != null) fin.push(d.value); }); });
      const lo = Math.min(0, ...fin), hi = Math.max(0, ...fin);
      refFit(lo, hi);
      // 正負直條：負值標籤在長條下方，最負那根再往下推 14% 的範圍，標籤才不會壓到橫軸的字
      aux = auxSeries(signed && lo < 0 && fin.length ? [lo - (hi - lo) * 0.14] : null);
    }
    const y = (ax) => ({ type: 'value', name: ax ? u2 : unit, nameTextStyle: { color: TX3, fontSize: 12, align: ax ? 'right' : 'left' }, axisLabel: Object.assign({}, axLab, ax ? { formatter: (v) => fmtN(v) } : { formatter: (v) => (Math.abs(v) >= 10000 ? Math.round(v).toLocaleString('zh-TW') : fmtN(v)) }),
      splitLine: ax ? { show: false } : { lineStyle: { color: C.grid } }, scale: false });
    return {
      grid: { left: 8, right: hasY2 ? 8 : 14, top: (names.length > 1 ? 34 : 14) + (marks.size > 1 ? 56 : marks.size ? 30 : 12) + auxTop, bottom: 4, containLabel: true },
      legend: legend(names),
      tooltip: Object.assign({}, tipBase, { axisPointer: { type: series.some((s) => s.type === 'bar') ? 'shadow' : 'line' }, formatter: (ps) => {
        const arr = Array.isArray(ps) ? ps : [ps]; if (!arr.length) return '';
        const i = arr[0].dataIndex;
        return `<b>${esc(x[i])}</b>` + noAux(arr).map((p) => `<br>${p.marker}${esc(p.seriesName)}：${(sgnOf(p.seriesIndex) ? fmtS : fmtN)(p.value)}${esc(unitOf(p.seriesIndex))}`).join('') + (marks.has(i) ? `<br>◆ ${esc(marks.get(i))}` : '');
      } }),
      // 正負長條：類別字固定在繪圖區最下面（預設會黏在 0 那條線上，壓到負的長條）
      xAxis: Object.assign({ type: 'category', data: x, axisLabel: { color: TX3, fontSize: 12, hideOverlap: true }, axisTick: { alignWithLabel: true }, axisLine: { lineStyle: { color: C.line } } },
        signed ? { axisLine: { onZero: false, lineStyle: { color: C.line } } } : {}),
      yAxis: hasY2 ? [y(0), y(1)] : [y(0)],
      series: aux ? series.concat([].concat(aux)) : series, m4dz: false,
    };
  }
  function disposeCharts(root) {
    if (root && root._sceneIO) { root._sceneIO.disconnect(); root._sceneIO = null; }
    $$('.artscene', root).forEach(disposeScene);
    if (typeof echarts === 'undefined') return;
    $$('.artchart .cv', root).forEach((el) => { const c = echarts.getInstanceByDom(el); if (c) c.dispose(); if (el._ro) { el._ro.disconnect(); el._ro = null; } });
    $$('.artflow .fl', root).forEach((el) => { if (el._ro) { el._ro.disconnect(); el._ro = null; } });
  }

  /* ------------------------------------------------------------------ 單篇：關係圖的線（量完節點位置才畫；容器尺寸一變就重畫） */
  function drawFlow(fig, b) {
    const box = $('.fl', fig), svg = $('svg.fe', fig); if (!box || !svg) return;
    const R = box.getBoundingClientRect(); if (!R.width) return;
    const nodes = new Map(); $$('.fnd', box).forEach((n) => { if (n.dataset.nid) nodes.set(n.dataset.nid, n); });
    const cols = $$('.fcol', box);
    const vert = cols.length > 1 && cols[1].getBoundingClientRect().top > cols[0].getBoundingClientRect().bottom - 2;   // 欄被排成上下（手機）
    const rel = (el) => { const r = el.getBoundingClientRect(); return { l: r.left - R.left, r: r.right - R.left, t: r.top - R.top, b: r.bottom - R.top, cx: (r.left + r.right) / 2 - R.left, cy: (r.top + r.bottom) / 2 - R.top }; };
    const out = [];
    (Array.isArray(b.edges) ? b.edges : []).forEach((e) => {
      if (!Array.isArray(e) || e.length < 2) return;
      const A = nodes.get(String(e[0])), B = nodes.get(String(e[1])); if (!A || !B || A === B) return;
      const a = rel(A), z = rel(B);
      let p, tip, dir;
      if (!vert && z.l > a.r + 8) { const dx = (z.l - a.r) / 2; p = `M${a.r},${a.cy} C${a.r + dx},${a.cy} ${z.l - 2 - dx},${z.cy} ${z.l - 2},${z.cy}`; tip = [z.l - 1, z.cy]; dir = [1, 0]; }
      else if (!vert && a.l > z.r + 8) { const dx = (a.l - z.r) / 2; p = `M${a.l},${a.cy} C${a.l - dx},${a.cy} ${z.r + 2 + dx},${z.cy} ${z.r + 2},${z.cy}`; tip = [z.r + 1, z.cy]; dir = [-1, 0]; }
      else if (z.t > a.b) { const dy = (z.t - a.b) / 2; p = `M${a.cx},${a.b} C${a.cx},${a.b + dy} ${z.cx},${z.t - 2 - dy} ${z.cx},${z.t - 2}`; tip = [z.cx, z.t - 1]; dir = [0, 1]; }
      else if (a.t > z.b) { const dy = (a.t - z.b) / 2; p = `M${a.cx},${a.t} C${a.cx},${a.t - dy} ${z.cx},${z.b + 2 + dy} ${z.cx},${z.b + 2}`; tip = [z.cx, z.b + 1]; dir = [0, -1]; }
      else if (z.l > a.r + 4) { const dx = (z.l - a.r) / 2; p = `M${a.r},${a.cy} C${a.r + dx},${a.cy} ${z.l - 2 - dx},${z.cy} ${z.l - 2},${z.cy}`; tip = [z.l - 1, z.cy]; dir = [1, 0]; }   // 手機同一列左右兩張
      else if (a.l > z.r + 4) { const dx = (a.l - z.r) / 2; p = `M${a.l},${a.cy} C${a.l - dx},${a.cy} ${z.r + 2 + dx},${z.cy} ${z.r + 2},${z.cy}`; tip = [z.r + 1, z.cy]; dir = [-1, 0]; }
      else return;
      const [tx, ty] = tip, [ux, uy] = dir, L = 7, W = 4;
      const poly = `${tx},${ty} ${tx - ux * L + uy * W},${ty - uy * L - ux * W} ${tx - ux * L - uy * W},${ty - uy * L + ux * W}`;
      out.push(`<g data-a="${esc(e[0])}" data-b="${esc(e[1])}"><path d="${p}"/><polygon points="${poly}"/></g>`);
    });
    svg.setAttribute('viewBox', `0 0 ${Math.round(R.width)} ${Math.round(R.height)}`);
    svg.innerHTML = out.join('');
    fig.dataset.edges = String(out.length);
  }
  function wireFlow(fig, b) {
    const box = $('.fl', fig); if (!box) return;
    drawFlow(fig, b);
    if (typeof ResizeObserver !== 'undefined') { let raf = 0; box._ro = new ResizeObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => drawFlow(fig, b)); }); box._ro.observe(box); }
    // 滑過節點：跟它相連的線亮起來、其他變淡（看得出「這一環接到誰」）
    box.addEventListener('pointerover', (ev) => {
      const n = ev.target.closest('.fnd'); if (!n) return;
      box.classList.add('hov'); const id = n.dataset.nid;
      $$('svg.fe g', box).forEach((g) => g.classList.toggle('on', g.dataset.a === id || g.dataset.b === id));
    });
    box.addEventListener('pointerleave', () => { box.classList.remove('hov'); $$('svg.fe g.on', box).forEach((g) => g.classList.remove('on')); });
  }
  function wireChl(root) {
    const b = $('#artChlLogin', root);
    if (b) b.onclick = () => { try { window.TwAccount && TwAccount.login && TwAccount.login(); } catch (e) { /* 帳號功能沒開 */ } };
  }
  /* 登入、解鎖狀態變了：只換提示列，不重載文章 */
  function repaintChl() {
    const el = document.getElementById('artChl'), d = S.curData; if (!el || !d) return;
    const h = chBanner(d, d.cat || 'tech', { unl: true });
    const t = document.createElement('div'); t.innerHTML = h;
    if (t.firstElementChild) { el.replaceWith(t.firstElementChild); wireChl(document); }
  }
  window.addEventListener('tw:account', repaintChl);
  window.addEventListener('tw:chunl', repaintChl);
  function hydrate(root, d) {
    wireChl(root);
    const blocks = Array.isArray(d.blocks) ? d.blocks : [];
    $$('.artchart', root).forEach((fig) => {
      const b = blocks[+fig.dataset.bi]; const el = $('.cv', fig); if (!b || !el) return;
      const opt = chartOption(b);
      if (!opt || !window.App || !window.App.chart) { fig.remove(); return; }
      window.App.chart(el, opt);
    });
    $$('.artflow', root).forEach((fig) => { const b = blocks[+fig.dataset.bi]; if (b) wireFlow(fig, b); });
    $$('.artillus', root).forEach((fig) => { const b = blocks[+fig.dataset.bi]; if (b) wireIllus(fig, b); });
    wireScenes(root);
    /* 導讀（副標・族群・標籤・摘要）：手機預設收起，按了才展開；展開過就記住（手機準則 5）。桌機切換鈕不顯示，內容一直攤開。 */
    const hd = $('#artHd', root), hdt = $('#artHdT', root);
    if (hd && hdt) hdt.onclick = () => { const on = !hd.classList.contains('on'); hd.classList.toggle('on', on); hdt.setAttribute('aria-expanded', on ? 'true' : 'false'); try { localStorage.setItem(HD_KEY, on ? '1' : '0'); } catch (e) { /* 私密視窗 */ } };
    $$('.arttoc .tl button', root).forEach((bt) => { bt.onclick = () => { const h = root.querySelector(`#artBody h4[data-bi="${bt.dataset.bi}"]`); if (h) h.scrollIntoView({ behavior: 'smooth', block: 'start' }); }; });
    $$('.artgps button[data-gid]', root).forEach((bt) => { bt.onclick = () => { S.grp = new Set([bt.dataset.gid]); location.hash = '#articles'; }; });
    const back = $('#artBack', root);
    if (back) back.onclick = () => { if (S.backOk && history.length > 1) history.back(); else location.hash = back.dataset.to; };
  }

  /* 10-19 稽核 #10（390 手機 8 篇第一屏都看不到圖）：副標・相關族群・標籤・摘要包成一組。
     桌機：切換鈕 display:none，內容照舊攤開（跟以前一模一樣）；手機（≤640）：預設收成一顆「導讀・相關族群」，鉤子圖上到第一屏。 */
  const HD_KEY = 'tw.art.hd';
  function hdHTML(d, groups) {
    const inner = `${d.subtitle ? `<p class="artsub">${esc(d.subtitle)}</p>` : ''}`
      + `${groups.length ? `<div class="artgps"><span class="lb">相關族群</span>${groups.map((g) => `<button type="button" class="artgp" data-gid="${esc(g.id)}" title="看其他提到「${esc(g.name)}」的文章">${esc(g.name)}</button>`).join('')}</div>` : ''}`
      + `${tagsHTML(d.tags)}${d.summary ? `<div class="artlead">${esc(d.summary)}</div>` : ''}`;
    if (!inner) return '';
    let on = false; try { on = localStorage.getItem(HD_KEY) === '1'; } catch (e) { /* 私密視窗 */ }
    const parts = [d.subtitle || d.summary ? '導讀' : '', groups.length ? '相關族群' : '', !groups.length && Array.isArray(d.tags) && d.tags.length ? '標籤' : ''].filter(Boolean).join('・');
    const peek = groups.length ? groups.map((g) => g.name).join('、') : (d.subtitle || '');
    return `<div class="arthd${on ? ' on' : ''}" id="artHd"><button type="button" class="arthdt" id="artHdT" aria-expanded="${on ? 'true' : 'false'}" aria-controls="artHdB"><b>${esc(parts || '導讀')}</b><small>${esc(peek)}</small></button><div class="arthdb" id="artHdB">${inner}</div></div>`;
  }
  /* 頻道解鎖提示（只在「用連結打開的頻道單篇」出現）：訪客→註冊提示；已登入但沒憑證→怎麼解鎖；已解鎖→去看全部 */
  function chBanner(d, cat, meta) {
    if (!(meta && meta.unl) || !PRIV[cat] || isAdminUser()) return '';
    const nm = esc(catT(cat));
    if (dmGuest(cat)) {
      const lim = dmLim(), used = dmRead().length;
      const q = Number.isFinite(lim) ? `訪客每天可讀 ${lim} 篇（今天已讀 ${Math.min(used, lim)} 篇），` : '';
      return `<div class="artchl ok" id="artChl" data-st="dm"><span>可以逛「${nm}」其他文章：${q}<b>免費註冊後不限篇數。</b></span><a class="btn" href="#articles/${cat}" id="artChlGo">看${nm}全部文章</a></div>`;
    }
    if (canPriv(cat)) return `<div class="artchl ok" id="artChl" data-st="ok"><span>已解鎖「${nm}」全部文章</span><a class="btn" href="#articles/${cat}" id="artChlGo">看${nm}全部文章</a></div>`;
    if (!memberOn()) return `<div class="artchl" id="artChl" data-st="guest"><span>這是「${nm}」的單篇分享，只能看這一篇。<b>註冊並追蹤頻道，即可看全部文章。</b></span><button type="button" class="btn" id="artChlLogin">登入／註冊</button></div>`;
    return `<div class="artchl" id="artChl" data-st="nogate"><span>已登入，但這台裝置還沒解鎖「${nm}」全部文章。追蹤頻道、留言關鍵字後，從私訊的連結再開一次就會解鎖。</span></div>`;
  }
  /* ★ 2026-11-30 階段 A（docs/site_plan/20261130_開放與收費規劃.md；Andy：「網站照規劃做」）：每篇文章底部「看即時數據」入口。
     只連桌機已穩定的兩頁：資金流向排行（#flow/rotation：輪動時鐘＋族群資金排行）、族群熱度（#heatmap/industry）。
     文章模式（site_mode.js）會放行這兩頁（LIVE）；手機開到會由 site_mode.js 顯示「請用電腦開完整版」。
     功能鍵 art.live（features.js），關掉時整段不顯示。點下去先記住這篇（sessionStorage tw.artlive.from），頁上「回到文章」用。 */
  const LIVE_LINKS = [
    { h: '#flow/rotation', t: '資金流向排行', s: '今天錢往哪些族群跑', ic: '⇄' },
    { h: '#heatmap/industry', t: '族群熱度', s: '全市場冷熱一眼看完', ic: '▦' },
  ];
  function liveHTML() {
    /* 12-02：訪客 art.live 次數＝0 也要顯示（點了出「註冊後可試用此功能」小提示）；只有範本把開關本身關掉才整段隱藏 */
    try { const P = window.TwPerm; if (P && P.state && (P.state().feats || {})['art.live'] === false && !(P.owner && P.owner())) return ''; } catch (e) { /* 權限還沒載入：照常顯示 */ }
    return `<section class="artlive" id="artLive" aria-label="看即時數據"><div class="alh"><b>看即時數據</b><span>文章裡的族群，現在盤面怎麼走</span></div>`
      + `<div class="alg">${LIVE_LINKS.map((x) => `<a class="alk" href="${x.h}" data-live="${x.h}"><i aria-hidden="true">${x.ic}</i><span><b>${esc(x.t)}</b><small>${esc(x.s)}</small></span><em aria-hidden="true">›</em></a>`).join('')}</div></section>`;
  }
  /* ★ 2026-12-02 Andy：「精選文章 科技頻道內的連結 若是非會員 點擊後不會有效果，我剛剛點擊後會跳到主頁」「點擊文章股票 跳躍功能 也需要設定權限 看即時數據 綁一起」。
     文章裡會跳到站內工具頁的連結（相關公司卡片 #stock/代號、站內相關頁面、文中提到的股票、圖解的代號／產業鏈）共用 art.live 的每日次數：
     訪客 0＝點了完全沒反應（不換網址，所以不會被文章模式導回首頁）、註冊會員每日 10 次、Plus／Pro 照方案（目前不限）；每點一次算一次。
     放行：文章／訂閱／公告等文章模式本來就開的頁、底部「看即時數據」兩顆入口、外部連結（http 開頭，新分頁）。
     用捕獲階段攔在最前面：.scode／[data-chain] 自己的 onclick 與瀏覽器預設跳轉都還沒發生。 */
  const LINK_FREE = ['articles', 'article', 'pricing', 'notices', 'support', 'terms', 'privacy', 'privacy-promo', 'disclaimer', 'refund', 'data-deletion', 'leave'];
  /* 小提示框：3 秒自動消失、點一下也可關掉；訪客（次數 0）附「註冊」鈕，沿用站內既有的 TwAccount.login()。 */
  function gateToast(guest) {
    let n = document.getElementById('artGate');
    if (n) n.remove();
    n = document.createElement('div'); n.id = 'artGate'; n.className = 'artgate'; n.setAttribute('role', 'status');
    n.innerHTML = `<span>${guest ? '註冊後可試用此功能' : '今日次數已用完'}</span>${guest ? '<button type="button" class="gb">註冊</button>' : ''}`;
    document.body.appendChild(n);
    const off = () => { clearTimeout(n._t); n.remove(); };
    n.onclick = (e) => { if (e.target.closest && e.target.closest('.gb')) { try { window.TwAccount && TwAccount.login && TwAccount.login(); } catch (er) { /* 帳號功能沒開 */ } } off(); };
    n._t = setTimeout(off, 3000);
  }
  document.addEventListener('click', (ev) => {
    const t = ev.target && ev.target.closest ? ev.target : null;
    if (!t || !t.closest('.artpage')) return;
    const a = t.closest('a[href^="#"], .scode[data-code], [data-chain]');
    if (!a) return;
    const live = !!a.closest('#artLive');
    let head = '';
    if (a.tagName === 'A') {
      head = decodeURIComponent((a.getAttribute('href') || '').replace(/^#\/?/, '').split('/')[0].split('?')[0] || '');
      if (!/^[a-z][\w-]*$/i.test(head) || LINK_FREE.indexOf(head) >= 0) return;
    }
    let pass = true, zero = false;
    try {
      const Q = window.TwQuota, P = window.TwPerm;
      zero = !!(P && P.lim && P.lim('art.live') === 0);
      if (live) pass = !zero;   // 底部入口不計次；只有訪客（0 次）擋
      else if (Q && Q.use) pass = Q.use('art.live', a);
    } catch (e) { pass = true; /* 額度模組壞掉：不擋 */ }
    if (!pass) { ev.preventDefault(); ev.stopPropagation(); ev.stopImmediatePropagation(); gateToast(zero); return; }
    if (live) { try { sessionStorage.setItem('tw.artlive.from', location.hash || '#articles'); } catch (e) { /* 私密視窗 */ } }
  }, true);
  function postHTML(d, meta, acc) {
    acc = acc || access();
    const qnote = meta && meta.unl ? '' : isOpenArt(meta) ? (acc.mode === 'full' ? '' : `<span class="artqt free" title="這篇暫時開放給所有人閱讀，不佔 Plus 全文額度">${CHK_IC}限時公開・不佔額度</span>`)
      : acc.mode === 'quota' ? `<span class="artqt" title="Plus 精選文章全文額度：所有分類合計、累計不歸零">${LOCK_IC}全文額度 ${acc.used}／${acc.lim} 篇</span>` : '';
    const cat = CATS[d.cat] || PRIV[d.cat] ? d.cat : (meta && meta.cat) || '';   // 11-15：頻道分頁的文章顯示自己頻道（以前一律當科技透明圈）
    const kk = CATS[cat] || PRIV[cat] ? cat : 'all';
    const links = (Array.isArray(d.site_links) ? d.site_links : []).filter((l) => l && okHash(l.hash) && l.label);
    const srcs = (Array.isArray(d.sources) ? d.sources : []).filter((s) => s && (s.title || s.url));
    const more = S.idx ? S.idx.list.filter((a) => a.cat === cat && a.id !== d.id).slice(0, 3) : [];
    const groups = cleanGroups(d.groups && d.groups.length ? d.groups : meta && meta.groups);
    const upd = okDate(d.updated) && d.updated !== d.date ? `<span>更新 <span class="mono">${esc(d.updated)}</span></span>` : '';
    const blocks = Array.isArray(d.blocks) ? d.blocks : [];
    const toc = blocks.map((b, i) => (b && b.t === 'h' && b.text ? `<button type="button" data-bi="${i}" title="${esc(b.text)}">${esc(b.text)}</button>` : '')).join('');
    const codes = [];
    blocks.forEach((b) => { if (b && b.t === 'stocks' && Array.isArray(b.items)) b.items.forEach((x) => { if (x && isTwItem(x) && okCode(x.code) && !codes.some((c) => c.code === x.code)) codes.push({ code: x.code, name: x.name || '' }); }); });
    const listHash = CATS[cat] || (PRIV[cat] && canPriv(cat)) ? '#articles/' + cat : '#articles';   // 頻道分頁只有站主回得去，其他人回全部文章
    const endK = listHash === '#articles' ? 'all' : cat;
    return `
<div class="artpage k-${kk}">
<article class="card artpost" id="artPost" data-id="${esc(d.id)}" data-cat="${esc(cat)}">
  <button type="button" class="artback" id="artBack" data-to="${listHash}" title="回上一頁">← 返回</button>
  <nav class="artcrumb" aria-label="麵包屑"><a href="#articles">精選文章</a><span aria-hidden="true">›</span>${CATS[cat] ? `<a class="kc" href="#articles/${cat}">${icon(cat, 14)}${esc(catT(cat))}</a><span aria-hidden="true">›</span>` : ''}<span class="cur">${esc(d.title)}</span></nav>
  <div class="artmeta">${cat ? badge(cat) : ''}<span class="mono">${esc(d.date || '')}</span>${upd}<span>閱讀約 ${esc(Number(d.reading_min) || 1)} 分鐘</span>${vwHTML(d.id)}${ceyeHTML(d.id)}${qnote}${d.confidence ? `<span title="資料信心：依來源數量與一致性自評">資料信心 ${esc(d.confidence)}</span>` : ''}</div>
  <h2 class="artttl">${esc(d.title)}</h2>
  ${chBanner(d, cat, meta)}
  ${hdHTML(d, groups)}
  <div class="artbody" id="artBody">${blocks.map(blockHTML).join('')}</div>
  ${liveHTML()}
  ${links.length ? `<details class="artsec artfold" id="artLinks" data-fold="links"${foldOpen('links')}><summary><h4>站內相關頁面<small>${links.length}</small></h4></summary><div class="artlinks">${links.map((l) => `<a href="${esc(l.hash)}">${esc(l.label)}</a>`).join('')}</div></details>` : ''}
  ${srcs.length ? `<details class="artsec artfold" id="artSrc" data-fold="src"${foldOpen('src')}><summary><h4>資料來源<small>${srcs.length}</small></h4></summary><ol class="artsrc">${srcs.map((s) => {
    const t = esc(s.title || s.url), info = [s.publisher, s.date].filter(Boolean).map(esc).join('，');
    return `<li>${okUrl(s.url) ? `<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${t}</a>` : t}${info ? `（${info}）` : ''}</li>`; }).join('')}</ol></details>` : ''}
  ${more.length ? `<details class="artsec artfold" id="artMore" data-fold="more"${foldOpen('more')}><summary><h4>同類別其他文章<small>${more.length}</small></h4></summary><div class="artmore">${more.map((a) => cardHTML(a, acc)).join('')}</div></details>` : ''}
  <p class="artdisc">${esc(DISC)}</p>
  <div class="artend"><a href="${listHash}" id="artEnd">${icon(endK, 15)}回到${esc(catT(endK))}清單</a></div>
</article>
<div class="arttoc" role="complementary" aria-label="本文目錄">
  ${toc ? `<section><h5>本文目錄</h5><div class="tl">${toc}</div></section>` : ''}
  ${codes.length ? `<section><h5>文中提到的股票</h5><div class="sc">${codes.map((c) => `<a href="#stock/${esc(c.code)}"><b>${esc(c.code)}</b>${esc(c.name)}</a>`).join('')}</div></section>` : ''}
</div>
</div>`;
  }
  async function showPost(id) {
    css();
    const root = document.getElementById('v-articles'); if (!root) return;
    const changed = S.cur !== id; S.cur = id;
    markSub(catOf(id));
    if (changed) { disposeCharts(root); root.innerHTML = '<div class="card artpost"><div class="arterr">載入中…</div></div>'; window.scrollTo({ top: 0 }); }
    const gone = () => S.cur !== id || location.hash.replace(/^#/, '').split('/')[0] !== 'article';
    const [idx] = await Promise.all([loadIndex(), permReady(), S.unP, Promise.race([loadHidIds(), new Promise((r) => setTimeout(r, 3000))])]);
    if (gone()) return;
    if (artHid(id) && !isAdminUser()) {   // 11-26 站主隱藏的文章：一般人直接連結也只看到這行
      S.curData = null; S.sig = sigOf(access()); disposeCharts(root);
      root.innerHTML = `<div class="card artpost" id="artPost"><button type="button" class="artback" id="artBack" data-to="#articles">← 返回</button><nav class="artcrumb"><a href="#articles">精選文章</a><span aria-hidden="true">›</span><span class="cur">此文章已隱藏</span></nav><div class="arterr" id="artErr" data-hidden="1">此文章已隱藏。<br><a href="#articles">回精選文章清單</a></div></div>`;
      hydrate(root, {}); document.title = '此文章已隱藏｜精選文章';
      return;
    }
    const meta0 = idx ? idx.list.find((a) => a.id === id) : null;
    /* 隱藏分頁的文章（科技透明圈）：不在 index.json，但有直接連結就打開（不看額度、不記點閱、不列同類別）；清單裡找不到才去讀 */
    const hitK = meta0 ? '' : Object.keys(PRIV).find((k) => new RegExp('^\\d{4}-\\d{2}-\\d{2}-' + k + '-').test(id)) || '';
    const unl = meta0 ? null : hitK && dmOver(hitK, id) ? { quota: true, id, cat: hitK } : await loadUnlisted(id);
    if (gone()) return;
    if (unl && unl.quota) return dmLocked(root, id, unl.cat);
    const dmCnt = !!(unl && dmGuest(unl.cat || 'tech') && !dmFree(unl.cat || 'tech', id));
    const meta = meta0 || (unl ? { id, cat: unl.cat || 'tech', title: unl.title, date: unl.date, open: true, unl: true } : null);
    const notFound = () => {
      S.curData = null; S.sig = sigOf(access());
      root.innerHTML = `<div class="card artpost" id="artPost"><button type="button" class="artback" id="artBack" data-to="#articles">← 返回</button><nav class="artcrumb"><a href="#articles">精選文章</a><span aria-hidden="true">›</span><span class="cur">找不到文章</span></nav>
        <div class="arterr" id="artErr">這篇文章暫時讀不到（可能還在整理或已下架）。<br><a href="#articles">回精選文章清單</a></div></div>`;
      hydrate(root, {});
    };
    /* 沒授權：不去抓文章 JSON，頁面只用清單上的標題、分類、日期、族群（這些本來就是列表卡片公開的資料）＋升級提示卡 */
    const locked = (acc) => {
      if (idx && !meta) return notFound();
      S.curData = null; S.sig = sigOf(acc);
      markSub(meta && meta.cat);
      disposeCharts(root);
      root.innerHTML = lockedHTML(meta, acc, id);
      hydrate(root, {});
      loadStats();   // 11-26：沒授權也看得到觀看次數（只讀、不記一次）
      document.title = (meta ? meta.title : '精選文章') + '｜精選文章';
    };
    let acc = access();
    const free = isOpenArt(meta);
    if (!free && !mayOpen(acc, id)) return locked(acc);
    let d;
    if (unl) {
      d = unl;
    } else if (isRemote(meta)) {
      /* 新文章：伺服器才是裁判。本機判斷「可以讀」只代表「值得去問」；伺服器說不行（402 額度滿、403 沒權限、401 沒登入）就退回鎖定頁；連不到＝不顯示（fail-closed） */
      const r = await remoteGet(id, free);
      if (gone()) return;
      if (r.kind === 'nf') return notFound();
      if (r.kind === 'net') {
        S.curData = null; S.sig = sigOf(acc); disposeCharts(root);
        root.innerHTML = `<div class="card artpost" id="artPost"><button type="button" class="artback" id="artBack" data-to="#articles">← 返回</button><div class="arterr" id="artErr">會員伺服器暫時連不到，全文無法顯示。<br><a href="#article/${esc(encodeURIComponent(id))}" id="artRetry">重新載入</a>　<a href="#articles">回精選文章清單</a></div></div>`;
        hydrate(root, {});
        return;
      }
      if (r.kind !== 'ok') { const a2 = access(); return locked(a2.mode === 'full' ? { mode: 'none', lim: 0, used: 0, ids: [], tier: a2.tier || 'guest' } : a2); }
      d = r.d;
    } else {
      d = await loadPost(id);
      if (gone()) return;
      if (!d || !d.title) return notFound();
      /* 讀得到才記一次額度（讀不到的 id 不扣）；同一篇重讀不重算。兩個分頁同時用掉最後一格的競態：use 回 false → 退回鎖定頁。舊的靜態文章維持本機計數（它本來就是公開檔） */
      if (acc.mode === 'quota' && !free && !TQ().useLocal(AID, id)) return locked(access());
    }
    acc = access();
    S.sig = sigOf(acc);
    markSub(CATS[d.cat] ? d.cat : meta && meta.cat);
    disposeCharts(root);
    root.innerHTML = postHTML(d, meta, acc);
    S.curData = d;
    hydrate(root, d);
    { const pp = $('#artPost', root); if (pp) pp.classList.toggle('arthidd', artHid(id)); }
    lockMedia(root);
    /* 12-02 Andy：「這是在觀測流量那邊統計，觀眾不用看到」→ 逐時圖從文章頁拿掉，移到 #admin/traffic（mountHourly） */
    adminCopyBtns(root);
    if (dmCnt) dmWrite(dmRead().concat(id));   // 12-04 私訊訪客：讀到全文才算一篇（本機那份；伺服器另記）
    if (unl) unlAdd(unl.cat || 'tech', id, false);   // 用連結讀到的單篇，記在這台裝置（之後登入了仍看得到這篇）
    if (!unl) recordOpen(d.id, true);   // 隱藏分頁的文章不記點閱（不進統計、不進管理區報表）
    document.title = d.title + '｜精選文章';
  }
  /* 2026-12-04 私訊訪客今天的篇數用完：單篇頁換成註冊卡（沿用 lockedHTML＋qcard 的 .qcard；按鈕直接開登入／註冊）。
     標題只用頻道清單上已公開的那一行（清單本來就給私訊訪客看），內文不放進 DOM。 */
  function dmLocked(root, id, k) {
    const a = S.tech && Array.isArray(S.tech.list) ? S.tech.list.find((x) => x.id === id) : null;
    const meta = { id, cat: k, title: a ? a.title : catT(k) + '文章', date: a ? a.date : '' };
    const lim = dmLim(), acc = { mode: 'dm', lim: Number.isFinite(lim) ? lim : 0, used: dmRead().length, ids: [], tier: 'guest' };
    S.curData = null; S.sig = sigOf(acc);
    disposeCharts(root);
    root.innerHTML = lockedHTML(meta, acc, id);
    hydrate(root, {});
    const pp = $('#artPost', root); if (pp) pp.dataset.dm = 'quota';
    const go = $('#artLock .qc-go', root);
    if (go) { go.id = 'artDmReg'; go.onclick = (e) => { try { if (window.TwAccount && TwAccount.login) { e.preventDefault(); TwAccount.login(); } } catch (er) { /* 帳號功能沒開：照連結去訂閱頁 */ } }; }
    document.title = meta.title + '｜精選文章';
  }
  /* 沒授權的單篇頁：版型跟 postHTML 的頭部一致（返回、麵包屑、分類徽章、日期、標題、相關族群），內文處換成升級提示卡。
     不放副標、摘要、標籤、區塊、站內連結、資料來源 —— 那些都是內文。Plus 額度用完時，下面列出「已解鎖的文章」讓他重讀。 */
  function lockedHTML(meta, acc, id) {
    const cat = meta && CATS[meta.cat] ? meta.cat : '', kk = cat || 'all';
    const title = meta ? meta.title : '精選文章';
    const groups = cleanGroups(meta && meta.groups);
    const listHash = cat ? '#articles/' + cat : '#articles';
    const QC = window.TwQCard;
    if (QC && QC.css) QC.css();
    const card = QC ? QC.html(lockOpts(acc)) : `<p>${esc(lockOpts(acc).title)}</p>`;
    const open = (S.idx ? S.idx.list : []).filter((a) => acc.mode === 'quota' && acc.ids.includes(a.id));
    const unl = open.length ? `<div class="unl"><h5>你已解鎖的文章（可隨時重讀）</h5>${open.map((a) => `<a href="#article/${encodeURIComponent(a.id)}">${CHK_IC}<span>${esc(a.title)}</span></a>`).join('')}</div>` : '';
    return `
<div class="artpage k-${kk}">
<article class="card artpost artlocked" id="artPost" data-id="${esc(id)}" data-lock="1">
  <button type="button" class="artback" id="artBack" data-to="${listHash}" title="回上一頁">← 返回</button>
  <nav class="artcrumb" aria-label="麵包屑"><a href="#articles">精選文章</a><span aria-hidden="true">›</span>${cat ? `<a class="kc" href="#articles/${cat}">${icon(cat, 14)}${esc(catT(cat))}</a><span aria-hidden="true">›</span>` : ''}<span class="cur">${esc(title)}</span></nav>
  <div class="artmeta">${cat ? badge(cat) : ''}${meta ? `<span class="mono">${esc(meta.date || '')}</span>` : ''}${meta ? vwHTML(meta.id) : ''}</div>
  <h2 class="artttl">${esc(title)}</h2>
  ${groups.length ? `<div class="artgps"><span class="lb">相關族群</span>${groups.map((g) => `<span class="artgp">${esc(g.name)}</span>`).join('')}</div>` : ''}
  <div class="artlock" id="artLock">${card}${unl}</div>
  ${liveHTML()}
  <p class="artdisc">${esc(DISC)}</p>
  <div class="artend"><a href="${listHash}" id="artEnd">${icon(kk, 15)}回到${esc(catT(cat))}清單</a></div>
</article>
</div>`;
  }

  /* ------------------------------------------------------------------ 進入點（app.js route() 呼叫） */
  function show(head, rest) {
    if (head === 'article') return showPost(rest && rest[0]);
    S.kind = TC_TEXT_ON && rest && rest[0] === 'tech' && rest[1] === 'text' ? 'text' : 'video';
    if (!TC_TEXT_ON && rest && rest[0] === 'tech' && rest[1] === 'text') { try { history.replaceState(null, '', '#articles/tech'); } catch (e) { /* 略 */ } }   // 12-02 文章入口先關：舊連結導回影片   // 12-01 科技透明圈「影片｜文章」：#articles/tech/text＝文章
    return showList(rest && rest[0]);
  }

  /* ------------------------------------------------------------------ 管理區 #admin/articles */
  /* 預覽版（window.TW_PREVIEW）比照其他管理頁可瀏覽（DECISIONS #343）；正式站沒有這個旗標，行為不變 */
  function isAdmin() { if (window.TW_PREVIEW) return true; const A = window.TwAccount; const u = A && A.on && A.on() && A.user && A.user(); return !!(u && u.admin); }
  /* 產出佇列（2026-10-16，Andy：「claude 指負責產出文章，內容……點選清單內主題，點選後我可以再次點選產生精選文章，或是短影片」）
     按鈕 → 會員 Worker /v1/articles/jobs/add 排一筆 → GitHub Actions（article-jobs.yml）每小時同步進 repo →
     Claude 排程撰寫、推上 main → 文章 index.json 帶同一個 topic 時自動標「已上架」。*/
  const KIND_T = { article: '精選文章', video: '短影片', topics: '新增主題' };   // topics＝請 Claude 生成新的主題候選（10-17「新增主題」鈕）
  const KIND_S = { article: '文章', video: '短影片', topics: '主題' };   // 進度欄每條前面的小標
  const JST = { queued: '排隊中', working: '製作中', done: '已完成', failed: '失敗', cancelled: '已取消' };   // 10-17：「撰寫」變成其中一個階段，狀態改叫「製作中」
  /* 2026-10-17 產出進度的「階段」：Worker（workers/account-api/articles.js STAGES）只存格子名，百分比固定在這裡對照 ——
     外部（工作流、Claude）只能挑一格，不能填「87%」這種看起來很準其實沒意義的數字。順序就是一篇文章實際做的順序。 */
  const STG = { queued: ['排隊中', 0], plan: ['安排主題', 10], research: ['查資料', 25], write: ['撰寫', 45], illus: ['插圖', 65],
    review: ['驗收', 80], publish: ['發布中', 92], done: ['已完成', 100], failed: ['失敗', 0], cancelled: ['已取消', 0] };
  const WORK_STG = ['plan', 'research', 'write', 'illus', 'review', 'publish'];
  const acctCall = (path, body) => { const A = window.TwAccount; return A && typeof A.call === 'function' ? A.call(path, body) : Promise.resolve(null); };
  function loadJobs() {
    return acctCall('/v1/articles/jobs/list', {}).then((j) => { S.jobs = j && Array.isArray(j.jobs) ? j.jobs : null; return S.jobs; });
  }
  const twTime = (ms) => { if (!Number.isFinite(Number(ms))) return ''; const d = new Date(Number(ms) + 8 * 3600e3); return d.toISOString().slice(5, 16).replace('T', ' '); };
  const pubOfTopic = (tid) => { const l = S.idx ? S.idx.list.filter((a) => a.topic === tid) : []; return l.length ? l[0] : null; };   // 清單已依日期新到舊
  function admTabGet() { try { return localStorage.getItem('tw.art.admtab') === 'stats' ? 'stats' : 'topics'; } catch (e) { return 'topics'; } }
  function setAdmTab(v, t) {
    S.admTab = t === 'stats' ? 'stats' : 'topics';
    $$('#artAdmTabs>button', v).forEach((b) => { const on = b.dataset.t === S.admTab; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); });
    const pt = $('#artPanelTopics', v), ps = $('#artPanelStats', v);
    if (pt) pt.hidden = S.admTab !== 'topics'; if (ps) ps.hidden = S.admTab !== 'stats';
  }
  async function renderAdmin(v) {
    css();
    if (!isAdmin()) {
      v.innerHTML = '<div class="card artadm"><h3>精選文章管理</h3><p class="muted">這一頁只有管理者看得到。</p></div>';
      return;
    }
    v.innerHTML = '<div class="card artadm"><p class="muted">載入中…</p></div>';
    const [idx, tp] = await Promise.all([loadIndex(), loadTopics(), loadJobs()]);
    if (location.hash !== '#admin/articles') return;
    loadStats(true);
    const list = idx ? idx.list : [];
    const gm = new Map(); list.forEach((a) => (a.groups || []).forEach((g) => { if (!gm.has(g.id)) gm.set(g.id, g.name); }));
    const grpOpts = [...gm].sort((x, y) => x[1].localeCompare(y[1], 'zh-Hant')).map(([id, n]) => `<option value="${esc(id)}">${esc(n)}</option>`).join('');
    /* 2026-10-16 Andy：「需要分成兩個分頁，一個是跟文章主題有關，另一個是統計數據」→ 兩個分頁：
       「文章主題」＝已上架文章＋主題候選＋產出進度（維持原樣）＋最下面「產貼文頻率設定」（artsched.js）；「統計數據」＝原本的點閱統計（#artStats，原樣搬入）。
       兩塊都一次畫好、用 hidden 切換（所以切回來不會重抓、篩選與勾選都還在）；選哪個分頁存 localStorage（只是每人自己的習慣）。*/
    S.admTab = admTabGet();
    v.innerHTML = `
<div class="artadm" id="artAdmTabsW"><div class="nbsw lv2" id="artAdmTabs" role="tablist" aria-label="精選文章管理分頁">
  <button type="button" role="tab" id="artTabTopics" data-t="topics" aria-controls="artPanelTopics">文章主題</button><button type="button" role="tab" id="artTabStats" data-t="stats" aria-controls="artPanelStats">統計數據</button></div></div>
<div class="artpanel" id="artPanelTopics" role="tabpanel" aria-labelledby="artTabTopics">
<div class="card artadm" id="artAdmList">
  <div class="hd"><h3>已上架文章</h3><span class="muted">${list.length} 篇${idx && idx.updated ? '・清單更新 ' + esc(idx.updated) : ''}</span></div>
  <div class="aflt" id="artAdmFlt">
    <div class="nbsw lv2" id="artAfCats" role="tablist" aria-label="已上架文章類別"><button type="button" role="tab" data-cat="all">全部</button>${CAT_KEYS.map((k) => `<button type="button" role="tab" data-cat="${k}">${CATS[k].t}</button>`).join('')}</div>
    <select id="artAfGrp" aria-label="族群"><option value="">全部族群</option>${grpOpts}</select>
    <label>日期 <input type="date" id="artAfFrom" aria-label="起"></label><label>～ <input type="date" id="artAfTo" aria-label="迄"></label>
    <input type="search" id="artAfQ" placeholder="搜尋標題" aria-label="搜尋標題">
    <button type="button" class="clr" id="artAfClr">清除</button>
    <span class="cnt" id="artAfCnt"></span>
  </div>
  <div class="tbw"><table><colgroup><col style="width:120px"><col><col style="width:110px"><col style="width:70px"><col style="width:14%"><col style="width:14%"></colgroup>
  <thead><tr><th class="c">類別</th><th>標題</th><th class="c">日期</th><th class="r" title="會員 Worker 統計的點閱次數；讀不到寫「—」">點閱</th><th>相關族群</th><th>來源主題</th></tr></thead><tbody id="artAdmBody"></tbody></table></div>
</div>
<div class="card artadm" id="artAdmTopics">
  <div class="hd"><h3>主題候選清單</h3><span class="muted" id="artTpUpd">${tp && tp.updated ? '更新 ' + esc(tp.updated) : ''}・依日期分段（新 → 舊）・點列勾選主題（最多 5 個、可跨類別），再按上方按鈕交給 Claude 撰寫；進度欄就是產出進度</span><span class="sp"></span>
    <button type="button" class="btn small tgbtn" id="artTgBtn" aria-expanded="false" aria-controls="artTgPanel">＋ 新增主題</button>
    <button type="button" class="btn small" id="artTpSort" title="切換分數排序方向（每個日期分段裡面排）"></button></div>
  <div class="tpact tpgen" id="artTgPanel" hidden>
    <span class="sel"><b>新增主題</b></span>
    <span class="tgcats" role="group" aria-label="要生成哪幾類（可單選或多選）">${CAT_KEYS.map((k) => `<label class="tgc"><input type="checkbox" data-tgcat="${k}" checked>${CATS[k].t}</label>`).join('')}</span>
    <label class="tgn">每類 <select id="artTgN" aria-label="每類幾個">${[1, 2, 3, 4, 5].map((n) => `<option value="${n}"${n === 3 ? ' selected' : ''}>${n}</option>`).join('')}</select> 個</label>
    <input type="text" id="artTgKw" maxlength="40" placeholder="關鍵字（選填），例如：CoWoS 產能">
    <button type="button" id="artTgGo">送出</button>
    <span class="tglk" id="artTgHint"></span>
  </div>
  <div class="tpact" id="artTpAct">
    <div class="sel" id="artTpSel"></div>
    <input type="text" id="artTpNote" maxlength="500" placeholder="給 Claude 的補充（選填；會寫進公開的 repo，請勿填個資）">
    <button type="button" id="artGenArt" data-kind="article" disabled>產生精選文章</button>
    <button type="button" id="artGenVid" data-kind="video" disabled>產生短影片</button>
  </div>
  <div class="tpact tpcus" id="artCus">
    <span class="sel"><b>自訂主題</b></span>
    <select id="artCusCat" aria-label="類別">${CAT_KEYS.map((k) => `<option value="${k}">${CATS[k].t}</option>`).join('')}</select>
    <input type="text" id="artCusT" maxlength="100" placeholder="自己填主題，例如：今天新聞 馬斯克飛天電動車介紹">
    <button type="button" id="artCusArt" data-kind="article" disabled>產生精選文章</button>
    <button type="button" id="artCusVid" data-kind="video" disabled>產生短影片</button>
  </div>
  <p class="tpmsg" id="artTpMsg" role="status" hidden></p>
  <div class="aflt" id="artJobFlt">
    <div class="nbsw lv2" id="artTpCats" role="tablist" aria-label="候選主題分類"><button type="button" role="tab" data-cat="all">全部</button>${CAT_KEYS.map((k) => `<button type="button" role="tab" data-cat="${k}">${CATS[k].t}</button>`).join('')}</div>
    <select id="artJfKind" aria-label="產出種類"><option value="">全部種類</option>${Object.keys(KIND_T).map((k) => `<option value="${k}">${KIND_T[k]}</option>`).join('')}</select>
    <select id="artJfSt" aria-label="狀態"><option value="">全部狀態</option><option value="none">未產出</option>${Object.keys(JST).map((k) => `<option value="${k}">${JST[k]}</option>`).join('')}</select>
    <input type="search" id="artJfQ" placeholder="搜尋標題、理由或補充" aria-label="搜尋標題、理由或補充">
    <button type="button" class="clr" id="artJfClr">清除</button>
    <button type="button" class="clr" id="artJfRef" title="重新讀一次進度（停在這頁時每分鐘也會自己更新）。排隊中的請求由 Claude 在台北 08:05～23:05 每小時處理；進度條照「安排主題 → 查資料 → 撰寫 → 插圖 → 驗收 → 發布中 → 已完成」走">↻ 更新進度</button>
    <span class="cnt" id="artJfCnt"></span>
  </div>
  <div class="nbbody"><div class="tbw"><table><colgroup><col style="width:44px"><col style="width:104px"><col style="width:150px"><col style="width:24%"><col><col style="width:80px"><col style="width:250px"><col style="width:90px"></colgroup>
  <thead><tr><th class="c">選</th><th>分數</th><th class="c">類別</th><th>標題</th><th>理由／補充</th><th class="c">建議形式</th><th>進度</th><th class="c">操作</th></tr></thead><tbody id="artTpBody"></tbody></table></div></div>
</div>
<div id="artSchedHost"></div>
</div>
<div class="artpanel" id="artPanelStats" role="tabpanel" aria-labelledby="artTabStats"><section id="artStats" class="artadm"></section></div>`;
    /* 產貼文頻率設定（site/artsched.js）：每週幾 × 哪個時段、各類別幾篇、啟用開關 */
    if (window.TwArtSched) window.TwArtSched.mount($('#artSchedHost', v), { call: acctCall, cats: CAT_KEYS.map((k) => [k, CATS[k].t]) });
    setAdmTab(v, S.admTab);
    $('#artAdmTabs', v).addEventListener('click', (e) => { const b = e.target.closest('button[data-t]'); if (b) { setAdmTab(v, b.dataset.t); try { localStorage.setItem('tw.art.admtab', b.dataset.t); } catch (x) { /* 私密視窗：只在這次有效 */ } } });
    $$('#artTpCats>button', v).forEach((b) => { b.onclick = () => { S.tcat = b.dataset.cat; paintTopics(v); }; });
    $('#artTpSort', v).onclick = () => { S.tsort = S.tsort === 'desc' ? 'asc' : 'desc'; paintTopics(v); };
    $('#artTpBody', v).addEventListener('click', (e) => {
      if (e.target.closest('a, button')) return;   // 進度欄的「看文章」、操作欄的「取消」不算勾選
      const tr = e.target.closest('tr[data-tid]'); if (!tr || tr.dataset.nosel) return;
      toggleSel(v, tr.dataset.tid);
    });
    $('#artTpSel', v).addEventListener('click', (e) => { const b = e.target.closest('button[data-rm]'); if (b) toggleSel(v, b.dataset.rm); });
    // 已上架文章篩選
    const af = S.af;
    $$('#artAfCats>button', v).forEach((b) => { b.onclick = () => { af.cat = b.dataset.cat; paintAdmList(v); }; });
    const bind = (id, k, ev) => { const el = $(id, v); el.value = af[k]; el.addEventListener(ev, () => { af[k] = el.value.trim(); paintAdmList(v); }); };
    bind('#artAfGrp', 'grp', 'change'); bind('#artAfFrom', 'from', 'change'); bind('#artAfTo', 'to', 'change'); bind('#artAfQ', 'q', 'input');
    if (af.grp && !gm.has(af.grp)) af.grp = '';
    $('#artAfClr', v).onclick = () => { Object.assign(af, { cat: 'all', grp: '', from: '', to: '', q: '' }); ['#artAfGrp', '#artAfFrom', '#artAfTo', '#artAfQ'].forEach((id) => { $(id, v).value = ''; }); paintAdmList(v); };
    paintAdmList(v);
    // 產出進度篩選（Andy 10-16：「產出進度也需要有篩選功能」）
    const jf = S.jf;
    const jb = (id, k, ev) => { const el = $(id, v); el.value = jf[k]; el.addEventListener(ev, () => { jf[k] = el.value.trim(); paintTopics(v); }); };
    jb('#artJfKind', 'kind', 'change'); jb('#artJfSt', 'st', 'change'); jb('#artJfQ', 'q', 'input');
    $('#artJfClr', v).onclick = () => { Object.assign(jf, { kind: '', st: '', q: '' }); ['#artJfKind', '#artJfSt', '#artJfQ'].forEach((id) => { $(id, v).value = ''; }); paintTopics(v); };
    /* 2026-10-17 進度條：Andy 看的是「現在做到哪」，停在這頁時每分鐘自己重讀一次（分頁在背景就不讀），也可以按「↻ 更新進度」馬上讀 */
    const jobRefresh = async () => { const rb = $('#artJfRef', v); if (rb) rb.disabled = true; await loadJobs(); paintTopics(v); if (rb) rb.disabled = false; };
    $('#artJfRef', v).onclick = jobRefresh;
    clearInterval(S.jobTick);
    S.jobTick = setInterval(() => { if (!document.body.contains(v) || !$('#artTpBody', v)) { clearInterval(S.jobTick); return; } if (!document.hidden && location.hash === '#admin/articles') jobRefresh(); }, 60000);
    $$('#artGenArt,#artGenVid', v).forEach((b) => { b.onclick = () => submitJob(v, b.dataset.kind); });
    /* 10-16 Andy：「也需要我填寫主題 產文章，例如 今天新聞 馬斯克飛天電動車介紹」→ 自訂主題：topic_id＝c-<類別>-<時間>，標題＝填的字 */
    const cusT = $('#artCusT', v), cusB = $$('#artCusArt,#artCusVid', v);
    const cusSync = () => cusB.forEach((b) => { b.disabled = cusT.value.trim().length < 2; });
    cusT.addEventListener('input', cusSync); cusSync();
    cusB.forEach((b) => { b.onclick = async () => {
      const title = cusT.value.trim(), cat = $('#artCusCat', v).value, kind = b.dataset.kind;
      if (title.length < 2 || !CATS[cat]) return;
      cusB.forEach((x) => { x.disabled = true; });
      const note = (($('#artTpNote', v) || {}).value || '').trim();
      const r = await acctCall('/v1/articles/jobs/add', { topic_id: `c-${cat}-${Date.now().toString(36)}`, kind, title, note });
      if (r && r.job) { tpMsg(v, `已送出 #${r.job.id}：自訂主題「${title}」${KIND_T[kind]}（${CATS[cat].t}）。${r.fired ? '已通知 Claude 立刻開工' : 'Claude 下一輪（整點 :05）會撰寫'}`); cusT.value = ''; }
      else tpMsg(v, r && r.error === 'preview_readonly' ? '預覽版不會真的送出（不改正式站的佇列）' : r && r._s === 403 ? '送出失敗：登入身分不是管理者（請重新登入）' : '送出失敗：連不到會員伺服器，請稍後再試', true);
      cusSync(); await loadJobs(); paintTopics(v);
    }; });
    $('#artTpBody', v).addEventListener('click', async (e) => {
      const b = e.target.closest('button[data-cancel]'); if (!b) return;
      b.disabled = true;
      const r = await acctCall('/v1/articles/jobs/cancel', { id: Number(b.dataset.cancel) });
      tpMsg(v, r && r.ok ? `已取消 #${b.dataset.cancel}` : '取消失敗：這筆可能已經開始撰寫', !(r && r.ok));
      await loadJobs(); paintTopics(v);
    });
    tgBind(v);
    paintTopics(v);
    paintStats(v); Promise.all([loadDaily(), loadStats(true)]).then(() => { if (location.hash === '#admin/articles') paintStats(v); });
  }
  function tpMsg(v, t, err) { const m = $('#artTpMsg', v); if (!m) return; m.hidden = !t; m.textContent = t || ''; m.classList.toggle('err', !!err); }
  const SEL_MAX = 5;
  function toggleSel(v, tid) {
    const i = S.tsels.indexOf(tid);
    if (i >= 0) { S.tsels.splice(i, 1); tpMsg(v, ''); }
    else if (S.tsels.length >= SEL_MAX) { tpMsg(v, `最多一次選 ${SEL_MAX} 個主題，先取消一個再選`, true); return; }
    else { S.tsels.push(tid); tpMsg(v, ''); }
    paintTopics(v);
  }
  async function submitJob(v, kind) {
    const picks = S.tsels.map((id) => S.trows && S.trows.get(id)).filter(Boolean);   // 候選主題與自訂主題（合併清單的列）都能再排
    if (!picks.length || !KIND_T[kind]) return;
    $$('#artGenArt,#artGenVid', v).forEach((b) => { b.disabled = true; });
    const note = (($('#artTpNote', v) || {}).value || '').trim();
    const ok = [], dup = [], bad = []; let err = '', fired = false;
    for (const t of picks) {   // 一筆一筆送（Worker 端逐筆檢查重複），不並發
      const r = await acctCall('/v1/articles/jobs/add', { topic_id: t.id, kind, title: t.title, note });
      if (r && r.job) { (r.dup ? dup : ok).push(`#${r.job.id}「${t.title}」`); if (r.fired) fired = true; }
      else { bad.push(`「${t.title}」`); err = err || (r && r.error === 'preview_readonly' ? '預覽版不會真的送出（不改正式站的佇列）' : r && r._s === 403 ? '登入身分不是管理者（請重新登入）' : r && r.error === 'too_many' ? '排隊中的請求太多（上限 100 筆）' : '連不到會員伺服器，請稍後再試'); }
    }
    const parts = [];
    if (ok.length) parts.push(`已送出 ${ok.length} 筆${KIND_T[kind]}：${ok.join('、')}`);
    if (dup.length) parts.push(`已經在排隊、不重複送出：${dup.join('、')}`);
    if (bad.length) parts.push(`送出失敗（${err}）：${bad.join('、')}`);
    tpMsg(v, parts.join('；') + (ok.length ? (fired ? '。已通知 Claude 立刻開工，完成後出現在「已上架文章」' : '。Claude 下一輪（整點 :05）會撰寫，完成後出現在「已上架文章」') : ''), !!bad.length);
    if (!bad.length) { S.tsels = []; if ($('#artTpNote', v)) $('#artTpNote', v).value = ''; }
    await loadJobs(); paintTopics(v);
  }
  /* 10-16 Andy：「清除」按了「沒作用」→ 沒有任何篩選時按了畫面本來就不會變；改成沒有篩選＝反灰不能按，有篩選才亮 */
  function clrState(b, on) { if (!b) return; b.disabled = !on; b.title = on ? '清除所有篩選條件' : '目前沒有篩選條件'; }
  function paintAdmList(v) {
    const body = $('#artAdmBody', v); if (!body) return;
    const af = S.af, all = S.idx ? S.idx.list : [];
    $$('#artAfCats>button', v).forEach((b) => { const on = b.dataset.cat === af.cat; b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); });
    clrState($('#artAfClr', v), !!((af.cat && af.cat !== 'all') || af.grp || af.from || af.to || af.q));
    const q = af.q.toLowerCase();
    const rows = all.filter((a) => (af.cat === 'all' || a.cat === af.cat) && (!af.grp || (a.groups || []).some((g) => g.id === af.grp))
      && (!af.from || a.date >= af.from) && (!af.to || a.date <= af.to) && (!q || String(a.title).toLowerCase().includes(q) || (a.tags || []).some((t) => String(t).toLowerCase().includes(q))));
    const c = $('#artAfCnt', v); if (c) { c.textContent = `${rows.length}／${all.length} 篇`; c.dataset.n = String(rows.length); }
    const tpTitle = (id) => { const t = S.topics && S.topics.list.find((x) => x.id === id); return t ? t.title : ''; };
    body.innerHTML = rows.length ? rows.map((a) => { const gs = (a.groups || []).map((g) => g.name);
      return `<tr data-id="${esc(a.id)}" data-cat="${esc(a.cat)}" data-date="${esc(a.date)}"><td class="c">${badge(a.cat)}</td><td class="l" title="${esc(a.title)}"><a href="#article/${encodeURIComponent(a.id)}">${esc(a.title)}</a></td>
    <td class="n c">${esc(a.date)}</td><td class="n r" data-vwc="${esc(a.id)}">${viewsOf(a.id) == null ? '—' : viewsOf(a.id).toLocaleString('zh-TW')}</td>
    <td class="dm" title="${esc(gs.join('、'))}">${gs.length ? esc(gs.join('、')) : '<span class="muted">—</span>'}</td>
    <td class="dm" title="${esc(tpTitle(a.topic))}">${a.topic && tpTitle(a.topic) ? esc(tpTitle(a.topic)) : '<span class="muted">—</span>'}</td>
    </tr>`; }).join('')
      : `<tr><td colspan="6" class="muted">${S.idx ? (all.length ? '沒有符合篩選條件的文章' : '還沒有上架的文章') : '文章清單讀不到'}</td></tr>`;
  }
  /* ---------------- 點閱統計 ---------------- */
  function loadDaily() {
    return acctCall('/v1/articles/stats/daily', {}).then((j) => { const ss = S.ss;
      ss.daily = j && Array.isArray(j.rows) ? j.rows.filter((r) => Array.isArray(r) && /^\d{4}-\d\d-\d\d$/.test(r[0]) && okId(r[1]) && Number.isFinite(+r[2])) : null;
      ss.first = j && /^\d{4}-\d\d-\d\d$/.test(String(j.first || '')) ? j.first : null; return ss.daily; });
  }
  const dShift = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 86400e3).toISOString().slice(0, 10);
  const nf = (n) => Math.round(n).toLocaleString('zh-TW');
  const CAT_COL = { news: 'var(--art-news)', intro: 'var(--art-intro)', know: 'var(--art-know)' };
  const ICO = { eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', avg: '<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/>',
    doc: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/>', star: '<path d="M12 3l2.9 6 6.1.9-4.5 4.3 1.1 6.3L12 17.8 6.4 20.5l1.1-6.3L3 9.9 9.1 9z"/>', sum: '<path d="M18 4H6l6 8-6 8h12"/>' };
  const kpi = (ic, col, n, lab, cls) => `<div style="color:${col}"><span class="ic"><svg viewBox="0 0 24 24" aria-hidden="true">${ICO[ic]}</svg></span><b${cls ? ` class="${cls}"` : ''} title="${esc(String(n))}">${esc(String(n))}</b><span>${esc(lab)}</span></div>`;
  function statRange() {
    const ss = S.ss, today = tpeToday();
    if (ss.period === 'since') return { from: ss.from || dShift(today, -29), to: ss.to || today };
    return { from: dShift(today, -(+ss.period - 1)), to: today };
  }
  function paintStats(v) {
    const box = $('#artStats', v); if (!box) return;
    const ss = S.ss, list = S.idx ? S.idx.list : [], byId = new Map(list.map((a) => [a.id, a]));
    const gm = new Map(); list.forEach((a) => (a.groups || []).forEach((g) => { if (!gm.has(g.id)) gm.set(g.id, g.name); }));
    if (ss.grp && !gm.has(ss.grp)) ss.grp = '';
    const rng = statRange();
    const pass = (a) => a && (!ss.cat || a.cat === ss.cat) && (!ss.grp || (a.groups || []).some((g) => g.id === ss.grp));
    const rows = (ss.daily || []).filter((r) => r[0] >= rng.from && r[0] <= rng.to && pass(byId.get(r[1])));
    const days = []; for (let d = rng.from; d <= rng.to && days.length < 400; d = dShift(d, 1)) days.push(d);
    const perDay = {}, perArt = {}, perCat = {}, perGrp = {};
    rows.forEach(([d, id, n]) => { const a = byId.get(id); n = +n;
      (perDay[d] = perDay[d] || {})[a.cat] = (perDay[d][a.cat] || 0) + n;
      perArt[id] = (perArt[id] || 0) + n; perCat[a.cat] = (perCat[a.cat] || 0) + n;
      (a.groups || []).forEach((g) => { if (!ss.grp || g.id === ss.grp) perGrp[g.id] = (perGrp[g.id] || 0) + n; }); });
    const tot = Object.values(perCat).reduce((x, y) => x + y, 0);
    const dsum = (d) => Object.values(perDay[d] || {}).reduce((x, y) => x + y, 0);
    const top = Object.entries(perArt).sort((x, y) => y[1] - x[1]);
    const life = list.filter(pass).reduce((s0, a) => s0 + (viewsOf(a.id) || 0), 0);
    const opt = [['7', '近 7 天'], ['30', '近 30 天'], ['90', '近 90 天'], ['365', '近 365 天'], ['since', '起始日期～至今']];
    const dmax = Math.max(1, ...days.map(dsum)), avg = tot / Math.max(1, days.length), few = days.length <= 14;
    const tip = (d) => `${d}：${nf(dsum(d))} 次` + CAT_KEYS.filter((k) => perDay[d] && perDay[d][k]).map((k) => `\n${CATS[k].t} ${nf(perDay[d][k])}`).join('');
    const dayHtml = !ss.daily ? '<div class="empty">讀不到每日點閱（會員伺服器沒回應）</div>' : !tot ? '<div class="empty">這段期間沒有點閱紀錄</div>'
      : `<div class="dayplot"><div class="dayy">${[1, 0.75, 0.5, 0.25, 0].map((f) => `<span>${nf(dmax * f)}</span>`).join('')}</div><div class="days" id="artStDays">${days.map((d, i) =>
        `<div class="dc" data-day="${d}" data-n="${dsum(d)}" title="${esc(tip(d))}">${CAT_KEYS.filter((k) => perDay[d] && perDay[d][k]).map((k) => `<i style="height:${(perDay[d][k] / dmax * 100).toFixed(1)}%;background:${CAT_COL[k]}"></i>`).join('')}${few || i % Math.ceil(days.length / 8) === 0 ? `<span class="dd">${d.slice(5).replace('-', '/')}</span>` : ''}</div>`).join('')}
        ${days.length > 1 ? `<div class="avg" style="bottom:${(avg / dmax * 100).toFixed(1)}%"><b>平均 ${nf(avg)}</b></div>` : ''}</div></div>`;
    let acc = 0;
    const segs = CAT_KEYS.filter((k) => perCat[k]).map((k) => { const a0 = acc; acc += perCat[k] / tot * 360; return `${CAT_COL[k]} ${a0.toFixed(2)}deg ${acc.toFixed(2)}deg`; });
    const donut = !tot ? '<div class="empty">沒有資料</div>' : `<div class="dn" id="artStDonut"><div class="dnc" role="img" aria-label="各類別點閱占比" style="background:conic-gradient(${segs.join(',')})"><span>期間點閱<b>${nf(tot)}</b></span></div>
      <ul class="lg">${CAT_KEYS.filter((k) => perCat[k]).sort((x, y) => perCat[y] - perCat[x]).map((k) => `<li data-k="${k}" data-n="${perCat[k]}"><i style="background:${CAT_COL[k]}"></i><span>${CATS[k].t}</span><b>${nf(perCat[k])}</b><small>${(perCat[k] / tot * 100).toFixed(1)}%</small></li>`).join('')}</ul></div>`;
    const barsH = (ents, nm, colOf, id) => !ents.length ? '<div class="empty">沒有資料</div>' : `<div class="bars" id="${id}">` + (() => { const mx = Math.max(...ents.map((e) => e[1]), 1);
      return ents.map(([k, n]) => `<span class="bl" title="${esc(nm(k))}" data-k="${esc(k)}">${esc(nm(k))}</span><span class="bt"><i style="width:${(n / mx * 100).toFixed(1)}%;background:${colOf(k)}"></i></span><span class="bn" data-n="${n}">${nf(n)}<small> ${(n / Math.max(1, tot) * 100).toFixed(0)}%</small></span>`).join(''); })() + '</div>';
    const topArt = barsH(top.slice(0, 10), (id) => (byId.get(id) || {}).title || id, (id) => CAT_COL[(byId.get(id) || {}).cat] || 'var(--cyan)', 'artStTop');
    const grpEnts = Object.entries(perGrp).sort((x, y) => y[1] - x[1]).slice(0, 10);
    const grpBars = barsH(grpEnts, (g) => gm.get(g) || g, () => 'var(--cat-1,var(--cyan))', 'artStGrp');
    const best = top[0] && byId.get(top[0][0]);
    box.innerHTML = `<div class="secttl"><h2>點閱統計</h2><small>共 ${nf(tot)} 次點閱</small><span class="sp"></span>
      <select id="artStCat" aria-label="類別"><option value="">全部類別</option>${CAT_KEYS.map((k) => `<option value="${k}"${ss.cat === k ? ' selected' : ''}>${CATS[k].t}</option>`).join('')}</select>
      <select id="artStGrpSel" aria-label="族群"><option value="">全部族群</option>${[...gm].sort((x, y) => x[1].localeCompare(y[1], 'zh-Hant')).map(([id, n]) => `<option value="${esc(id)}"${ss.grp === id ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select>
      ${(() => { const ref = '<button type="button" class="icobtn" id="artStRef" title="重新整理" aria-label="重新整理"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12a9 9 0 0 0-15.5-6.2L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 15.5 6.2L21 16"/><path d="M16 16h5v5"/></svg></button>';
        return window.RangePick ? window.RangePick.html({ id: 'artStRng', options: opt, value: ss.period, from: rng.from, to: rng.to, max: tpeToday(), custom: 'since', extra: ref }) : ref; })()}</div>
    <div class="card trkpi"><div class="kpis" id="artStKpi">${kpi('eye', 'var(--cyan)', nf(tot), '期間點閱')}${kpi('avg', 'var(--art-intro)', nf(avg), '日平均')}${kpi('doc', 'var(--art-know)', nf(top.length), '被點文章數')}${kpi('star', 'var(--art-news)', best ? best.title : '—', '最熱門文章', 't')}${kpi('sum', 'var(--ink-2)', nf(life), '累計點閱（上架至今）')}</div></div>
    <div class="admgrid">
      <div class="card s2" id="artStDayCard"><h3>每天被點幾次？</h3><p class="use" title="每天的文章點閱次數，依類別顏色堆疊；虛線＝期間平均">依類別堆疊・虛線＝平均</p><div class="cb">${dayHtml}</div></div>
      <div class="card" id="artStCatCard"><h3>各類別占多少？</h3><p class="use">期間點閱依類別分</p><div class="cb">${donut}</div></div>
      <div class="card s2" id="artStTopCard"><h3>哪篇文章最多人看？</h3><p class="use">期間點閱前 10 名・顏色＝類別</p><div class="cb">${topArt}</div></div>
      <div class="card" id="artStGrpCard"><h3>哪個族群最多人看？</h3><p class="use" title="一篇文章掛多個族群時，點閱分別算進每個族群">文章點閱依相關族群加總・前 10</p><div class="cb">${grpBars}</div></div>
    </div>
    <p class="note">每日點閱自 ${esc(ss.first || '2026-10-16')} 開始記錄；之前的只有累計數。只記「哪天、哪篇、幾次」，不記是誰；同一人 30 分鐘內重複打開只算一次。</p>`;
    $('#artStCat', box).onchange = (e) => { ss.cat = e.target.value; paintStats(v); };
    $('#artStGrpSel', box).onchange = (e) => { ss.grp = e.target.value; paintStats(v); };
    $('#artStRef', box).onclick = () => { loadDaily().then(() => { loadStats(true); paintStats(v); }); };
    if (window.RangePick) window.RangePick.bind($('#artStRng', box), { onChange: ({ value, from, to }) => { ss.period = value; if (value === 'since') { ss.from = from; ss.to = to; } paintStats(v); } });
  }
  /* 一筆請求的進度格。回答「這筆現在做到哪一步、多久之前動過」：
     排隊中 → 灰空條＋「排隊中・下一輪 :05 開工」（Claude 排程每小時台北 :05 處理佇列）；
     製作中 → 青條到該階段百分比＋「撰寫・18:42」；完成 → 綠滿條；失敗 → 紅條停在失敗那一格＋「失敗・卡在撰寫・18:42」；
     舊資料沒有 stage：製作中當「安排主題」、其他照 status。
     .js 那一顆只放狀態／階段名稱本身（既有驗收用 .js:not(.kdc) 的字比對狀態，所以時間放在它外面）。 */
  function jobProg(j) {
    const sg = WORK_STG.includes(j.stage) ? j.stage : '';
    const today = twTime(Date.now()).slice(0, 5);
    const when = (ms) => { const t = twTime(ms); return t ? (t.slice(0, 5) === today ? t.slice(6) : t.slice(0, 5).replace('-', '/') + ' ' + t.slice(6)) : ''; };
    const at = when(j.stage_at || j.updated || j.created);
    let tone, key, lab, tail;
    if (j.status === 'done') { tone = 'done'; key = 'done'; lab = '已完成'; tail = at; }
    else if (j.status === 'cancelled') { tone = 'cancelled'; key = 'cancelled'; lab = '已取消'; tail = when(j.updated || j.created); }
    else if (j.status === 'failed') { tone = 'failed'; key = sg || 'queued'; lab = '失敗'; tail = (sg ? `卡在${STG[sg][0]}・` : '') + at; }
    else if (j.status === 'working') { tone = 'working'; key = sg || 'plan'; lab = STG[key][0]; tail = at; }
    else { tone = 'queued'; key = 'queued'; lab = '排隊中'; tail = (() => { const h = new Date(Date.now() + 8 * 3600e3).getUTCHours(); if (h >= 23 || h < 8) return '明早 08:05 開工'; return Date.now() - Number(j.created) < 15 * 60e3 ? '已通知 Claude・準備開工' : '下一輪 :05 開工'; })(); }   /* 白天送出會立刻叫醒排程（Worker artFire），剛送出的不寫「下一輪」免得 Andy 以為要等 */
    const pct = j.status === 'cancelled' ? 0 : STG[key][1];
    const aria = `${lab}${tail ? '・' + tail : ''}（${pct}%）`;
    return `<div class="jprog" data-tone="${tone}" data-stage="${esc(key)}" data-pct="${pct}" title="${esc(aria)}">`
      + `<div class="jrow"><span class="jbar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-label="${esc(aria)}"><i style="width:${pct}%"></i></span><span class="jpct">${pct}%</span></div>`
      + `<div class="jcap"><span class="js ${esc(j.status)}">${esc(lab)}</span>${tail ? '・' + esc(tail) : ''}</div></div>`;
  }
  /* ---------------- 主題候選清單＝產出進度（2026-10-17 合併成一張表）
     Andy 10-17：「產出進度和上面這合併同一份清單」「這邊也需要日期區分」。
     · 每一列是一個主題：topics.json 的候選＋佇列裡 topic_id 不在候選裡的請求（自訂 c-…、排程 sch-…、新增主題 gen-…，類別欄標「自訂」）。
     · 日期＝主題的 added 與它最新一筆請求的送出日（台北）取較新的；依日期分段（新 → 舊），每段前一條 tr.jdsep。
       段內：自訂（直接送出的請求）在上、新的先；候選照分數排（排序鈕切方向）。所以剛送出請求的候選主題會跳到今天那一段。
     · 進度欄：每種產出（文章／短影片／新增主題）只列最新一筆的進度條（同一主題文章＋短影片就兩條）；沒有請求寫「未產出」。
       操作欄跟進度欄一條一條對齊：排隊中「取消」、完成的文章「看文章」、其他「—」。
     · 篩選（種類／狀態／搜尋）是針對「進度那幾條」：選了種類或狀態，只留下有符合那一條的主題，而且只畫符合的那幾條。 */
  const isoDay = (ms) => (Number.isFinite(Number(ms)) && Number(ms) > 0 ? new Date(Number(ms) + 8 * 3600e3).toISOString().slice(0, 10) : '');
  const WD = '日一二三四五六';
  const dayLab = (d) => (/^\d{4}-\d{2}-\d{2}$/.test(d) ? `${d.slice(5, 7)}/${d.slice(8, 10)}（${WD[new Date(d + 'T00:00:00Z').getUTCDay()]}）` : '未標日期');
  /* 10-16 Andy：「產完後 進度這邊也需要更新」→ 文章已上架（index 有同一個 topic）就直接算「已完成」，不等同步工作流把狀態標回伺服器（篩選也照這個） */
  const effJob = (j) => { const live = j.kind === 'article' && ['queued', 'working'].includes(j.status) && pubOfTopic(j.topic_id); return live ? Object.assign({}, j, { status: 'done', stage: 'done', result: live.id }) : j; };
  const cusCat = (tid, kind) => { if (kind === 'topics' || /^gen-/.test(tid)) return 'gen'; const m = /^c-(news|intro|know)-/.exec(tid) || /-(news|intro|know)-\d+$/.exec(tid); return m ? m[1] : ''; };
  const TG_SHORT = { news: '快訊', intro: '產業鏈', know: '知識' };
  /* 新增主題請求的 note 是給機器讀的 cats=…;n=…;kw=…，畫面上翻成人話 */
  const genNote = (note) => { const kw = (/;kw=(.+)$/.exec(String(note || '')) || [])[1]; return kw ? `關鍵字：${kw}` : '沒有指定關鍵字（Claude 從當天熱門族群與新聞挑）'; };
  function topicRows() {
    const tl = S.topics ? S.topics.list : [], known = new Set(tl.map((t) => t.id)), by = new Map();
    (S.jobs || []).forEach((j) => { const e = effJob(j), a = by.get(j.topic_id); if (a) a.push(e); else by.set(j.topic_id, [e]); });
    const rows = tl.map((t) => ({ id: t.id, custom: false, gen: false, cat: t.cat, title: t.title, why: t.why || '', form: t.format_hint || '', score: Number(t.score) || 0, added: t.added || '', js: by.get(t.id) || [], last: 0 }));
    by.forEach((js, tid) => {
      if (known.has(tid)) return;
      const last = js.slice().sort((x, y) => y.id - x.id)[0], c = cusCat(tid, last.kind);
      rows.push({ id: tid, custom: true, gen: c === 'gen', cat: c, title: last.title || tid, why: c === 'gen' ? genNote(last.note) : (last.note || ''), form: '', score: null, added: '', js, last: Number(last.id) || 0 });
    });
    rows.forEach((r) => {
      r.lines = [];
      Object.keys(KIND_T).forEach((k) => {
        const l = r.js.filter((j) => j.kind === k).sort((x, y) => y.id - x.id);
        if (l.length) r.lines.push({ kind: k, job: l[0] });
        else if (k === 'article') { const pub = pubOfTopic(r.id); if (pub) r.lines.push({ kind: k, job: null, pub }); }   // 舊文章：有上架、沒有請求紀錄
      });
      r.day = [r.added, ...r.js.map((j) => isoDay(j.created))].filter(Boolean).sort().pop() || '';
    });
    return rows;
  }
  const lineSt = (ln) => (ln.job ? ln.job.status : 'done');
  function jline(ln) {
    const j = ln.job || { status: 'done', stage: 'done' };   // 只有已上架的舊文章：滿條、不寫時間
    return `<div class="jline" data-kind="${ln.kind}"${ln.job ? ` data-job="${esc(ln.job.id)}"` : ' data-pub="1"'}><em class="kd ${ln.kind}">${KIND_S[ln.kind]}</em>${jobProg(j)}</div>`;
  }
  function jop(ln) {
    const j = ln.job;
    let h = '<span class="muted">—</span>';
    if (j && j.status === 'queued') h = `<button type="button" class="cx" data-cancel="${esc(j.id)}" aria-label="取消${esc(KIND_T[ln.kind])}請求 #${esc(j.id)}">取消</button>`;
    else {
      const pub = ln.pub || (ln.kind === 'article' && j && j.status === 'done' && j.result && S.idx && S.idx.list.find((a) => a.id === j.result));
      if (pub) h = `<a class="jlk" href="#article/${encodeURIComponent(pub.id)}" title="${esc(pub.title)}">看文章</a>`;
    }
    return `<div class="jop" data-kind="${ln.kind}"${j ? ` data-job="${esc(j.id)}"` : ''}>${h}</div>`;
  }
  function paintTopics(v) {
    const body = $('#artTpBody', v); if (!body) return;
    $$('#artTpCats>button', v).forEach((b) => { const on = b.dataset.cat === S.tcat; b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); });
    $('#artTpSort', v).textContent = S.tsort === 'desc' ? '分數：高 → 低' : '分數：低 → 高';
    const all = topicRows();
    S.trows = new Map(all.filter((r) => !r.gen).map((r) => [r.id, r]));
    S.tsels = S.tsels.filter((id) => S.trows.has(id));
    const sels = S.tsels.map((id) => S.trows.get(id));
    const st = $('#artTpSel', v);
    if (st) st.innerHTML = `已選主題 <span class="tpcnt">${sels.length}／${SEL_MAX}</span>：` + (sels.length
      ? sels.map((t) => `<span class="tpchip" data-tid="${esc(t.id)}">${CATS[t.cat] ? badge(t.cat) : ''}<span title="${esc(t.title)}">${esc(t.title)}</span><button type="button" data-rm="${esc(t.id)}" aria-label="取消選取 ${esc(t.title)}">×</button></span>`).join('')
      : '<span class="muted">尚未選擇（點下方列勾選，最多 5 個，可跨類別）</span>');
    $$('#artGenArt,#artGenVid', v).forEach((b) => { b.disabled = !sels.length; });
    const jf = S.jf, q = jf.q.toLowerCase();
    clrState($('#artJfClr', v), !!(jf.kind || jf.st || jf.q));
    if (!S.topics && !S.jobs) { body.innerHTML = '<tr><td colspan="8" class="muted">主題候選清單與產出紀錄都讀不到</td></tr>'; return; }
    const kindOk = (ln) => !jf.kind || ln.kind === jf.kind;
    const view = [];
    all.forEach((r) => {
      if (S.tcat !== 'all' && r.cat !== S.tcat) return;
      if (q && ![r.title, r.why, ...r.js.map((j) => j.note || '')].some((x) => String(x).toLowerCase().includes(q))) return;
      let show = r.lines;
      if (jf.st === 'none') { if (r.lines.some(kindOk)) return; }
      else if (jf.kind || jf.st) { show = r.lines.filter((ln) => kindOk(ln) && (!jf.st || lineSt(ln) === jf.st)); if (!show.length) return; }
      view.push(Object.assign({}, r, { show }));
    });
    const dir = S.tsort === 'desc' ? 1 : -1;
    view.sort((a, b) => (b.day || '').localeCompare(a.day || '') || (Number(b.custom) - Number(a.custom)) || (a.custom ? b.last - a.last : ((b.score - a.score) * dir || a.id.localeCompare(b.id))));
    const c = $('#artJfCnt', v);
    if (c) { c.textContent = `${view.length}／${all.length} 個主題${S.jobs ? '' : '・讀不到產出紀錄（會員伺服器沒回應）'}`; c.dataset.n = String(view.length); }
    const mx = 5;   // 分數是 1～5 分（市場研調的評分口徑）
    let lastD = null;
    body.innerHTML = view.length ? view.map((r) => {
      const sep = r.day !== lastD ? `<tr class="jdsep" data-date="${esc(r.day)}"><td colspan="8">${esc(dayLab(r.day))}</td></tr>` : '';
      lastD = r.day;
      const catH = CATS[r.cat] ? badge(r.cat) : r.gen ? '<span class="tgb">新增主題</span>' : '<span class="muted">—</span>';
      const scH = r.score == null ? '<span class="muted">—</span>'
        : `<span class="scb"><i><b style="width:${Math.round(100 * Math.min(mx, r.score) / mx)}%"></b></i>${esc(r.score)}<small class="muted">/5</small></span>`;
      return sep + `<tr data-tid="${esc(r.id)}" data-day="${esc(r.day)}" data-score="${r.score == null ? '' : esc(r.score)}"${r.custom ? ' data-custom="1"' : ''}${r.gen ? ' data-nosel="1"' : ''} aria-selected="${S.tsels.includes(r.id) ? 'true' : 'false'}">
      <td class="c">${r.gen ? '' : '<span class="rd" aria-hidden="true"></span>'}</td>
      <td class="n">${scH}</td>
      <td class="c">${catH}${r.custom && !r.gen ? '<em class="cus">自訂</em>' : ''}</td><td class="l" title="${esc(r.title)}">${esc(r.title)}</td>
      <td class="dm" title="${esc(r.why)}">${r.why ? esc(r.why) : '<span class="muted">—</span>'}</td><td class="c">${esc(r.form)}</td>
      <td class="jpc">${r.show.length ? r.show.map(jline).join('') : '<span class="muted jnone">未產出</span>'}</td>
      <td class="c jopc">${r.show.map(jop).join('')}</td></tr>`;
    }).join('') : `<tr><td colspan="8" class="muted">${jf.kind || jf.st || jf.q ? '沒有符合篩選條件的主題' : '這個分類沒有候選主題'}</td></tr>`;
  }
  /* ---------------- 新增主題（2026-10-17）
     Andy 10-17：「多新增一個新增主題 Btn，當我點擊，你會在最上新增最新主題，可以單選和多選分類，也可以我提供關鍵字你幫我生成主題」。
     送出＝排一筆 kind:'topics' 到產出佇列（會員 Worker 叫醒 Claude 排程）；Claude 照 docs/articles/topic_gen.md 生成、寫回 topics.json（added＝當天），
     所以新主題會出現在清單最上面那一段。note 是機器讀的結構化字串，Worker 端用同一套規則再擋一次。 */
  const TG_BAD = /[;=<>\u0000-\u001f\u007f]/;
  const nextRun = () => { const h = new Date(Date.now() + 8 * 3600e3).getUTCHours(); return h >= 23 || h < 8 ? '明早 08:05' : '下一輪整點 :05'; };
  function tgState(v) {
    const cats = CAT_KEYS.filter((k) => { const c = $(`#artTgPanel input[data-tgcat="${k}"]`, v); return c && c.checked; });
    const n = Number(($('#artTgN', v) || {}).value), kw = String(($('#artTgKw', v) || {}).value || '').replace(/\s+/g, ' ').trim();
    const err = !cats.length ? '至少勾一個類別' : !(Number.isInteger(n) && n >= 1 && n <= 5) ? '每類要 1～5 個' : TG_BAD.test(kw) ? '關鍵字不能有 ; = < > 這幾個符號' : kw.length > 40 ? '關鍵字最多 40 個字' : '';
    return { cats, n, kw, err };
  }
  function tgSync(v) {
    const st = tgState(v), go = $('#artTgGo', v), h = $('#artTgHint', v);
    if (go) go.disabled = !!st.err;
    if (!st.err) { const m = $('#artTpMsg', v); if (m && /^新增主題沒送出/.test(m.textContent)) tpMsg(v, ''); }   // 改對了就把上一次的錯誤提示收掉
    if (h) { h.textContent = st.err || `會請 Claude 生成 ${st.cats.map((k) => CATS[k].t).join('、')} 各 ${st.n} 個主題${st.kw ? `，圍繞關鍵字「${st.kw}」` : ''}`; h.classList.toggle('err', !!st.err); }
    return st;
  }
  function tgBind(v) {
    const btn = $('#artTgBtn', v), pn = $('#artTgPanel', v); if (!btn || !pn) return;
    const openP = (on) => { pn.hidden = !on; btn.setAttribute('aria-expanded', String(on)); btn.classList.toggle('on', on); };
    btn.onclick = () => { openP(pn.hidden); if (!pn.hidden) tgSync(v); };
    pn.addEventListener('change', () => tgSync(v));
    $('#artTgKw', v).addEventListener('input', () => tgSync(v));
    $('#artTgGo', v).onclick = async () => {
      const st = tgSync(v);
      if (st.err) { tpMsg(v, '新增主題沒送出：' + st.err, true); return; }
      const go = $('#artTgGo', v); go.disabled = true;
      const title = `新增主題：${st.cats.map((k) => TG_SHORT[k]).join('、')}（各 ${st.n} 個）`;
      const note = `cats=${st.cats.join(',')};n=${st.n}${st.kw ? ';kw=' + st.kw : ''}`;
      const r = await acctCall('/v1/articles/jobs/add', { topic_id: `gen-${Date.now()}`, kind: 'topics', title, note });
      if (r && r.job) {
        tpMsg(v, `已送出 #${r.job.id}：${title}${st.kw ? `，關鍵字「${st.kw}」` : ''}。` + (r.fired ? '已通知 Claude 生成主題，完成後會出現在清單最上面' : `Claude ${nextRun()}會生成主題，完成後會出現在清單最上面`));
        $('#artTgKw', v).value = ''; openP(false);
      } else {
        tpMsg(v, r && r.error === 'preview_readonly' ? '預覽版不會真的送出（不改正式站的佇列）' : r && r._s === 403 ? '送出失敗：登入身分不是管理者（請重新登入）'
          : r && r.error === 'bad_input' ? '新增主題沒送出：格式不對（請重新勾選類別與個數）' : '送出失敗：連不到會員伺服器，請稍後再試', true);
      }
      tgSync(v); await loadJobs(); paintTopics(v);
    };
    tgSync(v);
  }

  (window.TwSubRoutes = window.TwSubRoutes || []).push((head, rest) => {
    if (head !== 'admin' || rest[0] !== 'articles') return null;
    const T = window.TwSub; const v = T && T.view ? T.view('v-subadm') : document.getElementById('v-subadm'); if (!v) return null;
    renderAdmin(v);
    return 'v-subadm';
  });
  // 管理者身分是非同步回來的（登入、/v1/me）：回來時若正停在這一頁就重畫一次
  window.addEventListener('tw:account', () => { if (location.hash === '#admin/articles') { const v = document.getElementById('v-subadm'); if (v) renderAdmin(v); } });
  /* 12-02 隱藏文章防直取：清單／全文由伺服器依身分給，身分（登入、登出、換成站主）一換就丟掉快取，下次畫面重讀，
     不然站主剛登入看到的會是訪客版（隱藏的都不在），或登出後還留著站主版 */
  let artWho = '';
  window.addEventListener('tw:account', () => {
    const who = (() => { try { const u = window.TwAccount && TwAccount.user && TwAccount.user(); return u ? (isAdminUser() ? 'a:' : 'm:') + (u.email || u.name || '') : ''; } catch (e) { return ''; } })();
    if (who === artWho) return;
    artWho = who;
    Object.assign(S, { idx: null, idxP: null, tech: null, techP: null, unl: {}, posts: {}, nw: {} });
    if (/^#articles?\b/.test(location.hash || '')) { try { window.dispatchEvent(new HashChangeEvent('hashchange')); } catch (e) { /* 下一次切頁自然會重畫 */ } }
  });

  /* 2026-10-16：左上搜尋框（app.js initSearch）也搜得到文章標題 —— 給它一份已上架清單（id、標題、類別名、日期），順序＝最新在前 */
  function searchList() {
    return loadIndex().then((idx) => (idx && Array.isArray(idx.list) ? idx.list : []).filter((a) => a && okId(a.id) && a.title)
      .map((a) => ({ id: a.id, title: String(a.title), cat: a.cat, catName: catT(a.cat), date: a.date || '' })));
  }
  /* 12-02 Andy：管理區「分頁統計→精選文章」子分頁跟這裡的分頁清單同一來源（不再寫死）：[[鍵, 名稱], …]，順序＝分頁由左到右 */
  const tabList = () => TAB_KEYS.map((k) => [k, k === 'all' ? ALL_T : catT(k)]);
  window.TwArticles = { show, catOf, state: () => S, renderAdmin, searchList, icon, mountHourly, tabs: tabList };
  /* 保險：這支排在 app.js 後面載入。若 app.js 第一次跑 route() 時這支還沒載好（直接開 #articles／#article/<id> 的網址），
     那一次就沒人畫 —— 開站後看一眼：頁面已經切到 #v-articles 但裡面是空的，就自己補畫一次。*/
  function boot() {
    css();   // 側欄子項的類別色、--art-* 變數要在第一次進文章頁之前就有
    const h = (location.hash || '').replace(/^#/, '').split('/').map((x) => { try { return decodeURIComponent(x); } catch (e) { return x; } });
    const v = document.getElementById('v-articles');
    if ((h[0] === 'articles' || h[0] === 'article') && v && !v.firstChild) show(h[0], h.slice(1));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(boot, 0)); else setTimeout(boot, 0);
})();
