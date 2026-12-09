/* ============================================================================
   選股策略（#explore）—— site/explore.js（Andy 2026-10-05 第二版，規格：docs/explore_page_spec.md）
   ----------------------------------------------------------------------------
   第一版是「六個白話問題＋泡泡圖」。Andy 看過後改方向：「改成圖片那樣類似好了，策略但寫成英文，
   並且不同面向為何篩選那些公司需要標示原因說明清楚，最好附上資料出處」。

   所以這一版是「策略卡片牆」：
     · 每個策略一張卡（英文標題＋一行中文翻譯），卡內列前 3 檔（依成交值排序 —— 不是好壞名次）。
     · 每一列點開 → 條件逐條打勾＋實際數值（為什麼入選），不讓使用者自己去猜。
     · 每張卡的「i」→ 篩選條件＋出處 ⓘ（滑過才顯示機構名）。
     · 「>」→ #explore/<策略 id> 完整名單頁：全部符合的公司＋每檔原因欄＋計算方式＋出處 ⓘ。
   2026-10-06 廢話普查第二輪（docs/copy_audit_1006_r2.md 轉交）：出處只留機構名（不寫端點代碼、FinMind 資料集名、程式路徑），
     整行「資料出處：」改成標題旁 ⓘ；卡片標題列的資料日期膠囊（.sl-date）與 i 浮層的資料日期拿掉（DECISIONS #329 轉交）。
   泡泡圖與條件積木拿掉（理由見規格 §2：卡片牆已經把「為何入選」寫在每一列上，泡泡圖要使用者
   自己對座標，等於多一步推論；交集功能改由完整名單頁的「也符合哪些策略」欄回答）。

   口徑沿用第一版（pipeline/compute/explore.py 的 explore.json＋fundamental.json＋stocks.json），
   另外用到 candidates.json（技術面兩張卡）與 inst_streak.json（投信連買）。
   排除 ETF 與近 20 日平均成交值 < 1,000 萬元的冷門股（價格不可靠）。
   ============================================================================ */
(function () {
  'use strict';
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const App = () => window.App || {};
  const TS = () => window.TwStrat;
  const ok = (v) => v != null && isFinite(v);
  const n1 = (v, d) => (ok(v) ? Number(v).toFixed(d == null ? 1 : d) : '—');
  const MIN_TV = 10;          // 近 20 日平均成交值下限（百萬元）

  /* ---------------- 資料出處 ----------------
     畫面只寫「機構名」：[項目, 機構]。實際走的端點與資料集（證交所 OpenAPI、櫃買中心、FinMind 回補、集保開放資料、
     鉅亨／TechNews／經濟日報 RSS）照 pipeline/sources 與 docs/v3_sources_spec.md —— 那是工程口徑，讀者用不到，不上畫面
     （Andy 10-06：「出處：…（證交所 OpenAPI t187ap04）…讀者看了沒意義」）。法人與融資的歷史是經 FinMind 取得，但原始公布機構是證交所／櫃買中心。 */
  const SRC = {
    price: ['股價', '臺灣證券交易所、證券櫃檯買賣中心'],
    fin: ['財報', '公開資訊觀測站'],
    rev: ['月營收', '公開資訊觀測站'],
    per: ['本益比', '臺灣證券交易所'],
    div: ['股利', '臺灣證券交易所'],
    inst: ['三大法人買賣超', '臺灣證券交易所、證券櫃檯買賣中心'],
    tech: ['技術指標', '本站計算'],
    calc: ['衍生數值', '本站計算'],
    tdcc: ['集保股權分散表', '臺灣集中保管結算所'],
    mgn: ['融資融券餘額', '臺灣證券交易所、證券櫃檯買賣中心'],
    news: ['新聞', '鉅亨網、TechNews 科技新報、經濟日報'],
    mops: ['重大訊息', '公開資訊觀測站'],
    theme: ['題材熱度', '本站計算'],
    pbv: ['股價淨值比', '臺灣證券交易所（上櫃以收盤 ÷ 每股淨值自算）'],
    bal: ['資產負債表', '公開資訊觀測站'],
    risk: ['注意／處置股', '臺灣證券交易所、證券櫃檯買賣中心'],
  };
  /* 出處 ⓘ：跟全站 App.srcInfo 同一個寫法（claude/copy-trim2 分支，還沒上 main）—— 有就直接用它；
     沒有就產出同樣的標記（class srcinfo＋title；樣式等 .srcinfo 進 index.html 才有，這之前借既有的 .muted 灰字）。
     App.srcInfo 上 main 之後，這裡的退回寫法可以刪掉。 */
  const srcI = (src) => (App().srcInfo ? App().srcInfo(src, '')
    : (src ? `<span class="srcinfo muted" tabindex="0" role="note" aria-label="出處" title="${esc('出處：' + src)}">ⓘ</span>` : ''));
  const srcOf = (s) => [...new Set(s.src)].map((k) => `${SRC[k][1]}（${SRC[k][0]}）`).join('；');

  /* ---------------- 分類（晶片） ---------------- */
  /* ★ 2026-10-05 第四版（Andy：「需要分成以下大族群：基本面、技術面、籌碼面、消息面」）：
     原本 7 類（基本／估值／成長／技術／籌碼／股利／動能）收成 4 大面向。估值與股利併入基本面、
     動能（60 日漲幅、帶量上漲）併入技術面；消息面是新的一類。第 4 欄是區段標題下那行「這一區在回答什麼」。 */
  /* ★ 2026-10-06（Andy：「全部分頁拿掉」）：只留四個面向，預設基本面；重新整理一律回基本面（不讀 localStorage）。 */
  const CATS = [
    ['all', 'All', '全部', '四個面向的策略一次看完；自訂分頁可以跨面向混搭條件'],
    ['fund', 'Fundamentals', '基本面', '公司本身賺不賺、成長快不快、價格貴不貴、配息穩不穩'],
    ['tech', 'Technicals', '技術面', '股價走勢與成交量：趨勢有沒有站穩、量有沒有跟上'],
    ['chip', 'Positioning', '籌碼面', '誰在買：法人、千張大戶、融資散戶的部位怎麼變'],
    ['news', 'News Flow', '消息面', '最近有沒有事：新聞變多、公司公告法說會、所屬題材升溫'],
  ];
  const CBY = {}; CATS.forEach((c) => { CBY[c[0]] = c; });
  const ICON = {   // 簡單線條圖示（currentColor），一個分類一個
    fund: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    val: '<circle cx="12" cy="12" r="8"/><path d="M12 7v10M9 9.5h4.5a2 2 0 010 4H10a2 2 0 000 4h5"/>',
    grow: '<path d="M3 17l6-6 4 4 8-8M15 7h6v6"/>',
    tech: '<path d="M3 12h4l3-7 4 14 3-7h4"/>',
    chip: '<path d="M4 20h16M6 16V9m4 7V6m4 10v-5m4 5V4"/>',
    divd: '<path d="M12 3v18M7 8c0-2 2-3 5-3s5 1 5 3-2 3-5 3-5 1-5 3 2 3 5 3 5-1 5-3"/>',
    mom: '<path d="M13 3L4 14h7l-1 7 9-11h-7z"/>',
    news: '<path d="M4 5h13v14H6a2 2 0 01-2-2zM17 9h3v8a2 2 0 01-2 2M7 9h7M7 13h7M7 16h4"/>',
    my: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
  };
  const icon = (c) => `<svg class="sl-ic" viewBox="0 0 24 24" aria-hidden="true">${ICON[c] || ''}</svg>`;

  /* ---------------- 策略 ----------------
     conds：每一條 [標籤, 取值, 比較, 門檻, 格式]。符合＝全部條件成立；理由就是逐條把「實際值 vs 門檻」寫出來。
     key：卡片右側那一個關鍵指標。need：要哪一份資料（缺就顯示「尚無資料」，不要硬算）。 */
  const pct = (v) => `${n1(v)}%`;
  const days = (v) => `${ok(v) ? Math.round(v) : '—'} 天`;
  const S_ = [
    { id: 'quality', name: '高獲利品質', cat: 'fund', en: 'Quality Earners', zh: '高獲利品質：ROE 與毛利率都高', tags: ['ROE', '毛利率'],
      key: ['ROE', (r) => r.roe, pct], src: ['fin', 'calc'],
      how: 'ROE＝近四季稅後淨利 ÷ 平均股東權益；毛利率＝近四季毛利 ÷ 營收。金融業沒有毛利率，只看 ROE。',
      care: '景氣循環股在高峰時 ROE 最漂亮；借很多錢的公司 ROE 也會被墊高。' },
    { id: 'margin', name: '毛利率領先', cat: 'fund', en: 'Margin Leaders', zh: '毛利率領先：產品有議價力', tags: ['毛利率', '獲利'],
      key: ['毛利率', (r) => r.gm, pct], src: ['fin', 'calc'],
      how: '毛利率＝近四季毛利 ÷ 近四季營收；獲利＝近四季 EPS 合計 > 0。',
      care: '不同產業的正常毛利率差很多（軟體、IC 設計天生高），最好跟同業比。' },
    { id: 'below', name: '本益比在自身歷史低檔', cat: 'fund', en: 'Below Own History', zh: '本益比在自身歷史低檔：落在自身 5 年第 30 百分位以下', tags: ['本益比', '歷史比較'], need: 'ex',
      key: ['本益比位置', (r) => r.pepct, (v) => `P${n1(v, 0)}`], src: ['per', 'fin', 'calc'],
      how: '把目前本益比放進「這家公司自己近 5 年各季本益比」裡排位置（至少 8 季才算）。不跨族群比（不同產業本益比天生不同）。',
      care: '本益比低於自己過去，可能反映市場預期未來獲利下滑。' },
    { id: 'value', name: '低本益比且真的有賺', cat: 'fund', en: 'Low P/E, Real Profits', zh: '低本益比且真的有賺', tags: ['本益比', 'ROE'],
      key: ['本益比', (r) => r.pe, (v) => `${n1(v)} 倍`], src: ['per', 'fin', 'calc'],
      how: '本益比＝收盤價 ÷ 近四季 EPS（虧損公司沒有本益比，不會入選）；再要求 ROE ≥ 10%，排除本益比低但 ROE 不到 10% 的。',
      care: '金融、航運、原物料等景氣股本益比常年偏低，低不一定代表被低估。' },
    { id: 'accel', name: '營收加速', cat: 'fund', en: 'Revenue Accelerators', zh: '營收加速：月營收連續年增', tags: ['營收', '年增'],
      key: ['營收年增', (r) => r.ry, (v) => `${v >= 0 ? '+' : ''}${n1(v)}%`], src: ['rev', 'calc'],
      how: '年增率＝當月營收 ÷ 去年同月營收 − 1；連續月數＝年增率連續為正的月份數。跟去年同月比可以避開淡旺季。',
      care: '去年同期如果特別差（基期低），年增率會看起來很漂亮。' },
    { id: 'record', name: '月營收創新高', cat: 'fund', en: 'Record-High Sales', zh: '月營收創歷史新高', tags: ['營收', '創新高'],
      key: ['營收年增', (r) => r.ry, (v) => `${v >= 0 ? '+' : ''}${n1(v)}%`], src: ['rev', 'calc'],
      how: '最新公布的月營收高於這家公司過去每一個月的營收，而且比去年同月成長。',
      care: '月營收創高不等於獲利創高：毛利可能在下滑。' },
    { id: 'accum', name: '法人連續買超', cat: 'chip', en: 'Institutional Accumulation', zh: '三大法人連續淨買超', tags: ['三大法人', '連續買超'], need: 'inst',
      key: ['連買', (r) => r.bd, (v) => `${v} 天`], src: ['inst', 'calc'],
      how: '外資＋投信＋自營商每日買賣超相加，從最近一個交易日往回數連續為正的天數；今天一轉賣就歸零。',
      care: '法人也會看錯；外資有時只是被動調整指數成分。' },
    { id: 'trust', name: '投信連續買超', cat: 'chip', en: 'Fund Manager Favorites', zh: '投信連續買超', tags: ['投信', '連續買超'], need: 'streak',
      key: ['投信連買', (r) => r.td, (v) => `${v} 天`], src: ['inst', 'calc'],
      how: '只看投信（國內基金）每日買賣超，從最近一個交易日往回數連續為正的天數。只列連買天數前 60 名。',
      care: '投信季底常有「作帳」買盤，季初可能反手。' },
    { id: 'steady', name: '穩健上升', cat: 'tech', en: 'Steady Uptrend', zh: '穩健上升：低波動且站上均線', tags: ['低波動', '均線'], need: 'ex',
      conds: [['60 日年化波動度', (r) => r.vol, '<=', 30, pct], ['收盤站上 20 日均線', (r) => r.a20, '>=', 1, (v) => (v ? '是' : '否')], ['收盤站上 60 日均線', (r) => r.a60, '>=', 1, (v) => (v ? '是' : '否')]],
      key: ['波動度', (r) => r.vol, pct], kb: ['波動度', (r) => TS().metric(r.code, 'vola', { n: 60 }), pct], src: ['price', 'tech', 'calc'],
      how: '波動度＝近 60 日日報酬標準差 × √252（年化）；均線用還原後日 K 收盤價。',
      care: '穩不代表會漲，可能只是盤整；財報或消息可能讓它突然大動。' },
    { id: 'macd', name: '均線多頭排列', cat: 'tech', en: 'Bullish MA Alignment', zh: '均線多頭排列＋MACD 柱翻正', tags: ['均線', 'MACD'], need: 'cand',
      conds: [['均線多頭排列（5>20>60）', (r) => r.align, '>=', 1, (v) => (v === 1 ? '是' : '否')], ['MACD 柱（OSC）', (r) => r.osc, '>', 0, (v) => n1(v, 2)], ['RSI(14) 未過熱', (r) => r.rsi, '<=', 70, (v) => n1(v)]],
      key: ['OSC', (r) => r.osc, (v) => `${v >= 0 ? '+' : ''}${n1(v, 2)}`], kb: ['OSC', (r) => TS().metric(r.code, 'macd', { mode: 'osc_pos' }), (v) => `${v >= 0 ? '+' : ''}${n1(v, 2)}`], src: ['price', 'tech'],
      how: '只涵蓋技術面候選池（依成交值與技術分數篩出的數百檔），不是全市場。OSC＝DIF − MACD。',
      care: '技術訊號會反覆；多頭排列常出現在已經漲一段之後。' },
    { id: 'lead', name: '60 日漲幅領先', cat: 'tech', en: '60-Day Leaders', zh: '近 60 日漲幅領先且仍站上均線', tags: ['報酬', '趨勢'], need: 'ex',
      conds: [['近 60 日漲跌', (r) => r.ret, '>=', 20, pct], ['收盤站上 20 日均線', (r) => r.a20, '>=', 1, (v) => (v ? '是' : '否')]],
      key: ['60 日', (r) => r.ret, (v) => `${v >= 0 ? '+' : ''}${n1(v)}%`], kb: ['60 日', (r) => TS().metric(r.code, 'ret_n', { n: 60 }), (v) => `${v >= 0 ? '+' : ''}${n1(v)}%`], src: ['price', 'calc'],
      how: '近 60 日漲跌＝今天收盤 ÷ 60 個交易日前收盤 − 1（還原權息）。',
      care: '已經漲多的股票波動也大，回檔幅度常常很深。' },
    { id: 'volup', name: '帶量上漲', cat: 'tech', en: 'Volume Surge', zh: '帶量上漲：成交量放大且收紅', tags: ['成交量', '價格'], need: 'cand',
      conds: [['量比（今日量 ÷ 5 日均量）', (r) => r.vr, '>=', 2, (v) => `${n1(v)} 倍`], ['今日漲跌', (r) => r.chg, '>', 0, pct]],
      key: ['量比', (r) => r.vr, (v) => `${n1(v)}x`], kb: ['量比', (r) => TS().metric(r.code, 'vol_ratio', { n: 5 }), (v) => `${n1(v)}x`], src: ['price', 'tech'],
      how: '只涵蓋技術面候選池（不是全市場）。量比＝今日成交量 ÷ 近 5 日平均量。',
      care: '爆量可能是主力出貨或消息面一次性反應，隔天常見反轉。' },
    { id: 'divcon', name: '穩定配息', cat: 'fund', en: 'Dividend Consistency', zh: '穩定配息：殖利率不低且連年配現金', tags: ['殖利率', '配息年數'], need: 'ex',
      key: ['殖利率', (r) => r.dy, (v) => `${n1(v, 2)}%`], src: ['div', 'price', 'calc'],
      how: '殖利率＝近 12 個月現金股利 ÷ 目前股價；連續年數從去年往回數（今年還沒過完不算）。',
      care: '股價大跌也會讓殖利率變高；配息後要填息才算真的賺到。' },

    /* ---------- 籌碼面（第四版新增） ---------- */
    { id: 'whale', name: '千張大戶週增', cat: 'chip', en: 'Whale Accumulation', zh: '千張大戶持股比例比上週增加', tags: ['集保', '大戶'], need: 'ex',
      key: ['週增', (r) => r.bw, (v) => `+${n1(v, 2)}pp`], src: ['tdcc', 'calc'],
      how: '集保每週公布一次股權分散表；「千張大戶」＝持有 1,000 張以上的股東合計持股比例。週變化＝最新一週 − 上一週（百分點）。另外要求大戶比例 ≥ 10%，排除大戶本來就極少、一點變動就被放大的股票。',
      care: '集保只看「持有人」不看「是誰」：可能是公司派、也可能是 ETF 申購；每週一次，比股價慢一週。' },
    { id: 'settle', name: '籌碼沉澱', cat: 'chip', en: 'Margin Unwinding', zh: '融資減少＋股價上漲', tags: ['融資', '散戶'], need: 'ex',
      key: ['融資 5 日', (r) => r.mg5, (v) => `${n1(v)}%`], src: ['mgn', 'price', 'calc'],
      how: '融資餘額 5 日變化＝今天融資餘額 ÷ 5 個交易日前 − 1（融資餘額不足 100 張的不算，分母太小會亂跳）；股價 5 日漲跌用還原收盤價。融資退場、股價卻往上，代表籌碼從散戶手上移到其他人手上。',
      care: '融資減少也可能是被斷頭（股價先大跌）；要搭配股價一起看，所以才要求 5 日是上漲。' },
    /* ---------- 消息面（第四版新增：只用站上已經合法取得的新聞列表、重大訊息與題材熱度） ---------- */
    { id: 'buzz', name: '新聞則數激增', cat: 'news', en: 'News Spike', zh: '近 7 日被新聞提到的次數暴增', tags: ['新聞', '關注度'], need: 'ex',
      key: ['7 日新聞', (r) => r.n7, (v) => `${v} 則`], src: ['news', 'calc'],
      how: '數「標題或內文標到這個股票代號」的新聞則數。基準＝之前 28 天的平均每 7 日則數（基準低於 0.5 則以 0.5 計，避免從 0 變 1 就算無限倍）。只算鉅亨、TechNews、經濟日報這幾個來源，不是全網。',
      care: '新聞多不代表好消息：利空、處分、意外也會讓則數暴增。點進個股頁看新聞標題再判斷。' },
    { id: 'conf', name: '近期法說會', cat: 'news', en: 'Upcoming Investor Conference', zh: '已公告法說會、會議日在近期', tags: ['重大訊息', '法說會'], need: 'ex',
      key: ['法說日', (r) => (r.conf ? 1 : null), (v, r) => (r && r.conf ? r.conf.slice(5).replace('-', '/') : '—')], src: ['mops', 'calc'],
      how: '從公開資訊觀測站重大訊息裡找主旨含「法人說明會」或「法說會」的公告，取公告寫的會議日；會議日落在今天前 7 天到後 30 天內才列入（剛開完的一週也算，因為市場還在消化）。',
      care: '法說會是「資訊揭露的時間點」，不是好壞訊號；會前常有預期行情、會後可能反向。' },
    { id: 'themeup', name: '題材升溫', cat: 'news', en: 'Theme Heating Up', zh: '所屬題材熱度高且資金佔比上升', tags: ['題材', '熱度'], need: 'theme',
      key: ['題材熱度', (r) => r.thh, (v) => `${n1(v, 0)} 分`], src: ['theme', 'news', 'price'],
      how: '只看本站題材熱度頁的題材成分股。熱度＝資金佔比變化、佔比排名、法人 5 日淨買、新聞提及量的加權百分位（0–100）；再要求題材今天的資金佔比高於 5 日平均（正在升溫，不是退燒中）。一檔屬於多個題材時取符合條件中熱度最高的那個。',
      care: '題材熱度是族群層級的訊號，不代表裡面每一檔都同步受惠；成分由人工維護，可能漏列。' },
    /* ---------- 2026-12-04 待補欄位補上後的三張新卡（每個面向一張） ---------- */
    { id: 'pbr', name: '低股價淨值比且有獲利', cat: 'fund', en: 'Low P/B, Profitable', zh: '股價淨值比低、近四季有獲利', tags: ['股價淨值比', '獲利'], need: 'ex',
      key: ['淨值比', (r) => r.pb, (v) => `${n1(v, 2)} 倍`], src: ['pbv', 'fin', 'calc'],
      how: '股價淨值比＝收盤價 ÷ 每股淨值。上市用證交所每日公布值；上櫃（證交所表裡沒有）以收盤 ÷ 最近一季每股淨值自算（淨值照法定公告期限才算可用）。再要求近四季 EPS 合計 > 0，排除帳面便宜但在虧錢的。',
      care: '淨值比低可能是資產品質差、獲利能力弱（ROE 低），金融、傳產天生偏低；最好跟同業比。' },
    { id: 'ftbuy', name: '外資投信同買', cat: 'chip', en: 'Foreign + Trust Buying', zh: '外資與投信同一天都買超、連續數天', tags: ['外資', '投信', '連續買超'], need: 'ex',
      key: ['同買', (r) => r.ftd, (v) => `${v} 天`], src: ['inst', 'calc'],
      how: '外資（含外資自營商）與投信在同一個交易日都淨買超才算一天，從最近一個交易日往回數連續天數；任一方賣超或持平就歸零。',
      care: '兩大法人同買常出現在已經上漲一段的股票；外資也可能只是被動調整指數成分。' },
    { id: 'exdiv', name: '除權息前（排除處置股）', cat: 'news', en: 'Before Ex-Dividend', zh: '已公告除權息、除權息日在近期，且不在處置中', tags: ['除權息', '處置股'], need: 'ex',
      key: ['距除權息', (r) => r.exd, (v) => `${v} 天`], src: ['div', 'risk', 'calc'],
      how: '從證交所、櫃買中心的除權息預告找「已公告、除權息交易日還沒到」的最近一次，算距最新交易日幾天（日曆天）。處置股＝已公告處置、處置期間還沒結束（含明天才開始的）。',
      care: '除權息當天股價會扣掉股利，不是賺到；填息要看之後走勢。處置股撮合變慢、要預收款，流動性差。' },
  ];
  /* 依四大面向、再依 Andy 列的順序排（卡片牆依這個順序分區畫） */
  const ORDER = ['record', 'accel', 'quality', 'margin', 'value', 'below', 'pbr', 'divcon', 'lead', 'macd', 'steady', 'volup', 'trust', 'accum', 'ftbuy', 'whale', 'settle', 'buzz', 'conf', 'themeup', 'exdiv'];
  S_.sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id));
  const SBY = {}; S_.forEach((s) => { SBY[s.id] = s; });

  /* ---------------- 狀態與資料 ---------------- */
  const ST = { cat: 'fund', open: {}, info: {}, tab: null, face: 'tech', hface: 'fund', unbt: null, tagf: { fund: '', tech: '', chip: '', news: '' }, indSel: null, menu: false, editing: null, undo: null, msg: '' };
  const HAVE = { ex: false, cand: false, streak: false, inst: false, theme: false };
  let R = [], RBY = {}, built = false, ASOF = '', NALL = {};

  async function loadAll() {
    const A = App();
    const get = (n) => (A.load ? A.load(n).catch(() => null) : Promise.resolve(null));
    const [fund, stocks, ex, cand, streak, th] = await Promise.all(['fundamental', 'stocks', 'explore', 'candidates', 'inst_streak', 'themes'].map(get));
    HAVE.ex = !!(ex && Array.isArray(ex.rows) && ex.rows.length);
    HAVE.theme = !!(th && Array.isArray(th.themes) && th.themes.length);
    /* 題材升溫：每檔取「熱度最高且資金佔比正在上升」的題材；都沒有在升溫就取熱度最高的那個（讓原因欄照實寫 ✗） */
    const thBy = {};
    ((th && th.themes) || []).forEach((t) => {
      const up = ok(t.share) && ok(t.share5) ? +(t.share - t.share5).toFixed(2) : null;
      (t.members || []).forEach((m) => {
        const cur = thBy[m.code], score = (up > 0 ? 1000 : 0) + (t.heat || 0);
        if (!cur || score > cur.score) thBy[m.code] = { score, heat: t.heat, up, name: t.name };
      });
    });
    const day0 = (ex && ex.asof) || ''; ASOF = day0;
    const dd = (a, b) => (a && b ? Math.round((Date.parse(a) - Date.parse(b)) / 864e5) : null);
    HAVE.cand = Array.isArray(cand) && cand.length > 0;
    HAVE.streak = !!(streak && Array.isArray(streak.trust));
    HAVE.inst = HAVE.ex || !!(streak && Array.isArray(streak.total));
    const fx = {}; (fund || []).forEach((f) => { fx[f.code] = f; });
    const exRow = {};
    if (HAVE.ex) ex.rows.forEach((row) => { const o = {}; ex.cols.forEach((c, i) => { o[c] = row[i]; }); exRow[o.code] = o; });
    const cd = {}; (cand || []).forEach((c) => { cd[c.code] = c; });
    const td = {}; ((streak && streak.trust) || []).forEach((s) => { td[s.code] = s.streak_days; });
    const tot = {}; ((streak && streak.total) || []).forEach((s) => { tot[s.code] = s.streak_days; });
    const rows = [];
    NALL = {}; (stocks || []).forEach((s) => { if (s && s.code && s.name) NALL[s.code] = s.name; });   // 12-07 第八輪：回測個股清單含低成交值股票（不在 R 內），名稱改查全市場表，否則顯示成代號
    (stocks || []).forEach((s) => {
      const f = fx[s.code] || {};
      if (!s.code || /^00/.test(s.code) || s.group_id === 'ind_ETF' || f.group_id === 'ind_ETF') return;
      const e = exRow[s.code] || {}, c = cd[s.code] || {};
      const tv = e.tv20 != null ? e.tv20 : (s.turnover != null ? s.turnover / 1e6 : null);
      if (tv == null || tv < MIN_TV) return;
      rows.push({
        code: s.code, name: s.name || f.name || s.code, group: s.group || f.group_name || '—', close: s.close, chg: s.chg_pct, tv,
        roe: f.roe, gm: f.gross_margin, pe: f.pe, eps: f.ttm_eps, loss: !!f.is_loss, fin: /金融|銀行|保險|證券|金控/.test(s.group || f.group_name || '') && f.gross_margin == null,
        ry: f.rev_yoy, rs: f.rev_streak, rec: !!f.rev_record_high,
        pepct: e.pe_pct, vol: e.vol60, a20: e.above20, a60: e.above60, ret: e.ret60, dy: e.dy, dv: e.div_years,
        bd: HAVE.ex ? e.buy_days : (tot[s.code] || 0),
        td: td[s.code] || 0,
        align: c.ma_align, osc: c.osc, rsi: c.rsi, vr: c.vol_ratio, inCand: !!cd[s.code],
        big: e.big_pct, bw: e.big_wchg, mg5: e.mg_chg5, r5: e.ret5,
        n7: e.news7, nr: ok(e.news7) ? e.news7 / Math.max(e.news_base || 0, 0.5) : null,
        conf: e.conf || null, confd: e.conf ? dd(e.conf, day0) : null,
        /* ★ 2026-12-04 待補欄位（explore.json 沒載到就全是 undefined → 條件顯示「無資料」，不猜） */
        pb: e.pb, debt: e.debt, fd: e.f_days, ftd: e.ft_days, b400: e.b400, b400w: e.b400_wk, bigw: e.big_wk,
        ssr: e.ssr, sbal: e.short_bal, exd: e.exd, pun: e.pun, ntc: e.ntc, bb: e.bb_ago, exOk: !!exRow[s.code],
        thh: thBy[s.code] ? thBy[s.code].heat : null, thu: thBy[s.code] ? thBy[s.code].up : null, thn: thBy[s.code] ? thBy[s.code].name : '',
      });
    });
    R = rows; RBY = {}; rows.forEach((r) => { RBY[r.code] = r; });
    memo = {};
  }

  /* ★ 技術面用日 K（tech_bars.json）現算；沒載到就退回改版前的寫死算法（候選池／explore.json 欄位）並在畫面標示 */
  const useBars = (s) => s.cat === 'tech' && TS().barsOk();
  const usable = (s) => (s.tabId ? condsOf(s).length > 0 : useBars(s) ? true : (!s.need || HAVE[s.need]));
  const condsOf = (s) => (s.tabId ? ((XT().get(s.tabId) || {}).conds || []) : TS().DEF[s.id]);   // 2026-12-05 主頁預設條件唯讀（Andy：「主頁 Default 條件不可以改」），要調就複製到「我的策略」
  const OPS = { '>=': (a, b) => a >= b, '<=': (a, b) => a <= b, '>': (a, b) => a > b };
  /* 退回用的舊算法：只有技術面四張（有 s.conds 寫死的門檻）；其餘面向一律走通用條件 */
  function legacyCheck(s, r) {
    return s.conds.map(([label, get, op, th, fmt]) => {
      let v = null; try { v = get(r); } catch (e) { v = null; }
      return { label, val: v, txt: ok(v) ? fmt(v) : '無資料', thTxt: `${op === '>=' ? '≥' : op === '<=' ? '≤' : '>'} ${fmt(th)}`, pass: ok(v) && OPS[op](+v, th) };
    });
  }
  /* 逐條檢查：回傳 [{label, val, txt, thTxt, pass}]；有任何一條取不到值就算不符合（不猜） */
  function check(s, r) {
    if (s.cat === 'tech' && !useBars(s)) return legacyCheck(s, r);
    return condsOf(s).map((c) => TS().evalCond(c, r));
  }
  const passAll = (s, r) => check(s, r).every((c) => c.pass);
  let memo = {};
  function matches(s) {
    if (memo[s.id]) return memo[s.id];
    /* 技術面宇集＝ tech_bars 裡有日 K 的股票；其餘面向＝全部 R */
    const pool = useBars(s) ? R.filter((r) => TS().barsOf(r.code)) : R;
    const out = usable(s) ? pool.filter((r) => { try { return passAll(s, r); } catch (e) { return false; } }).sort((a, b) => b.tv - a.tv) : [];
    memo[s.id] = out; return out;
  }
  const keyOf = (s) => (useBars(s) && s.kb ? s.kb : s.key);
  const reasonLine = (c) => `${c.label} ${c.txt}${c.skip ? '' : ` ${c.thTxt}`} ${c.pass ? '✓' : '✗'}`;
  const chgCls = (v) => (v > 0 ? 'up' : v < 0 ? 'dn' : '');
  const chgTxt = (v) => (ok(v) ? `${v > 0 ? '+' : ''}${n1(v, 2)}%` : '—');
  const spark = (code, w, h) => `<span class="spkw" data-spk="${esc(code)}" data-w="${w}" data-h="${h}">${App().sparkSVG ? App().sparkSVG(code, { w, h }) : ''}</span>`;
  const logo = (r, sz) => (App().logo ? App().logo(r.code, r.name, sz) : '');
  const LEG_OP = { '>=': '≥', '<=': '≤', '>': '>' };
  const condTxt = (s) => (s.cat === 'tech' && !useBars(s)
    ? s.conds.map(([label, , op, th, fmt]) => `${label} ${LEG_OP[op]} ${fmt(th)}`).join('，且 ')
    : condsOf(s).map(TS().condText).join('，且 '));
  /* 浮層用的精簡版（Andy 10-05：「"?"內標示篩選條件即可，不用說太多」）：只留條件；出處收在標題旁 ⓘ（openPop 那裡）。
     完整的計算方式／門檻留在「完整名單」頁（infoHTML）。 */
  function infoBrief(s) {
    return `<div class="sl-info sl-brief" data-info="${s.id}">
      <p><b>篩選條件：</b>${esc(condTxt(s))}。</p></div>`;
  }
  function infoHTML(s) {
    return `<div class="sl-info" data-info="${s.id}">
      <p><b>篩選條件：</b>${esc(condTxt(s))}。</p>
      <p><b>計算方式：</b>${esc(s.how)}</p>
      <p><b>共同門檻：</b>排除 ETF，以及近 20 日平均成交值低於 1,000 萬元的冷門股（成交太少，價格不可靠）。</p>
      <p class="sl-care"><b>要小心：</b>${esc(s.care)}</p></div>`;
  }

  /* ---------------- 畫面：策略卡片牆 ---------------- */
  // 2026-10-06 Andy：頂端黃色提示列會蓋住下方內容 → 法遵免責改放標題右側小字（同一行），不刪；原本的操作說明句移除（廢話）
  /* ★ 2026-10-07（Andy：統計計算、不構成投資參考的提醒放在分頁上方，一行小字、不另起欄位）：畫面那一句跟全站統一（App.DISC_LINE），
     改前那一句的細節（條件篩選僅供研究、非證券投資顧問、依成交值排序不是好壞名次）搬進 title，滑過看得到。*/
  /* ★ 2026-10-07（Andy：「也是一樣出現標題重複」）：頁首已有「選股策略」大標，正文 h2 原本也只寫「選股策略」→ 跟週期統計同一個模式，
     改成「頁名：這一區在看什麼」，免責那一行照舊掛在同一列（_uitest「標題重複普查」驗頁首與正文第一個標題不再相同）。*/
  const LEGAL_LINE = (window.App && window.App.DISC_LINE) || '以下為依公開資料統計計算之結果，不構成任何投資建議或參考';
  const LEGAL = `<small class="xp-legal" role="note" id="xpLegal" title="條件篩選結果僅供研究，不構成投資建議；本站非證券投資顧問。名單依成交值排序，不是好壞名次。">${LEGAL_LINE}</small>`;
  /* ---------------- v2 外殼：頁籤列（主頁｜我的策略1 ⋯｜＋）----------------
     Andy 12-05：「上面分頁改成像自選頁（自選1｜自選2 ⋯ 重新命名／刪除這一頁｜＋）那樣，打開後即可自訂策略」。
     版型照 site/watchpage.js：全站共用 .nbsw 資料夾頁籤，選中頁籤右邊黏「⋯」（重新命名／刪除這一頁），最後一顆「＋」；
     雙擊頁籤也能改名。順序＝建立順序、新分頁接在最後，不重置（12-02 站主排好的順序固定規則）。 */
  const XT = () => window.TwXTabs;
  const HOME_HASH = '#explore', tabHash = (id) => `#explore/my/${id}`;
  function shell(root) {
    root.innerHTML = `
      <div class="sl-head"><h2>選股策略：四個面向的條件篩選 ${LEGAL}</h2></div>
      <div class="xp-tabw" id="xpTabW"><div class="xp-tabs" id="xpTabs"></div>
        <div class="xp-tnote" id="xpTNote" role="note"></div></div>
      <div class="nbbody xp-body" id="xpBody"></div>`;
    root.onclick = onClick; root.ondblclick = onDbl; root.onpointerdown = onPD; root.onpointerup = root.onpointercancel = root.onpointermove = onPU; root.onkeydown = onKey;
  }
  /* 12-06 Andy：「頁籤列 主頁｜我的策略1 ⋯｜＋ 改成一個下拉清單」：一顆按鈕顯示目前頁，點開清單＝主頁、每個我的策略、＋新增、（我的策略頁才有）重新命名／刪除。
     順序＝建立順序、新增接最後，不重排（12-02 站主排好的順序固定規則）；數量上限仍是 explore.my.n。 */
  function paintTabs() {
    const bar = $('#xpTabs'); if (!bar) return;
    const tabs = XT().list(), cur = ST.tab, ct = cur ? XT().get(cur) : null;
    const lim = XT().why(), cap = XT().cap();
    const cname = ct ? ct.name : '主頁';
    /* 12-07 第四輪（Andy 圖1「上方是分頁式」）：橫向分頁［主頁］［策略1］［策略2…］［＋］，點分頁切換、點＋新增；
       每個我的策略分頁框內有「×」刪除（第六輪 H 取代「⋯」）。順序＝建立順序、新增接最後，不重排（12-02 規則）。 */
    const tb = (on, attr, label, sub) => `<button type="button" class="xp-tb1${on ? ' on' : ''}" role="tab" aria-selected="${on}" ${attr}><span class="xpn">${label}</span>${sub}</button>`;
    const inner = `<div class="xp-tbs" role="tablist" aria-label="策略頁">${tb(!cur, 'data-home="1"', '主頁', '<em>預設</em>')}${tabs.map((t) => (ST.editing === t.id
        ? `<span class="xpedit"><input id="xpRename" value="${esc(t.name)}" maxlength="${XT().MAX_NAME}" aria-label="新的策略名稱"></span>`
        : tb(cur === t.id, `data-tab="${esc(t.id)}"`, esc(t.name), `<em>${t.conds.length} 條</em>`) + `<button type="button" class="xp-x" data-xdel="${esc(t.id)}" title="刪除「${esc(t.name)}」（可復原）" aria-label="刪除「${esc(t.name)}」">×</button>`)).join('')}
      <button type="button" class="xp-tb1 xp-add xpnew" id="xpNew" ${lim ? 'aria-disabled="true" disabled' : ''} title="${esc(lim || '新增一個我的策略')}" aria-label="新增我的策略">＋</button></div>`;
    void cname;
    /* 12-07 第六輪 H（Andy 圖1）：拿掉「⋯」選單；每個我的策略分頁框內直接有「×」刪除，雙擊（手機長按）分頁名＝就地改名；主頁不可刪不可改名 */
    bar.innerHTML = inner;
    const note = $('#xpTNote');
    if (note) {
      const nOk = !lim ? (cap !== Infinity ? `已建立 ${tabs.length}／${cap} 個我的策略` : '') : lim;
      note.innerHTML = `${ST.undo ? `<span class="xp-undo" id="xpUndo">已刪除「${esc(ST.undo.tab.name)}」<button type="button" id="xpUndoGo">復原</button></span>` : ''}${ST.msg ? `<span class="xp-msg" role="status">${esc(ST.msg)}</span>` : ''}<span class="xp-lim">${esc(nOk)}</span>`;
    }
    const ri = $('#xpRename'); if (ri) { ri.focus({ preventScroll: true }); ri.select(); ri.addEventListener('blur', () => setTimeout(() => { if (ri.isConnected && $('#xpRename') === ri) finishRename('blur'); }, 0)); }   // 輸入框被重畫換掉時的 blur 不算失焦確定
  }
  function closeMenu() { ST.menu = false; }   // ⋯ 選單已移除；保留空殼讓其他呼叫點不必改
  function finishRename(save) {
    const id = ST.editing; if (!id) return;
    const inp = $('#xpRename');
    /* 空白不收：按 Enter 時名稱是空的就留在輸入框（不關、不存）；失焦時空白＝放棄、保留原名 */
    if (save && inp && !inp.value.trim()) { if (save === 'enter') { inp.classList.add('bad'); inp.focus(); return; } save = false; }
    ST.editing = null; ST.pendRen = null;   // 改名結束就清掉「雙擊接續」旗標，免得 0.8 秒內切頁又跳回改名框
    if (save && inp) XT().rename(id, inp.value.trim());
    paintTabs();
  }
  function startRename(id) { if (!id || !XT().get(id)) return; ST.editing = id; closeMenu(); paintTabs(); }
  function onDbl(e) {
    const t = e.target.closest('.xp-tb1[data-tab]'); if (!t) return;
    e.preventDefault(); ST.pendRen = t.dataset.tab; setTimeout(() => { ST.pendRen = null; }, 800); startRename(t.dataset.tab);
  }
  /* 手機雙擊不好按：長按分頁名 0.6 秒也能改名（觸控才算，避免滑鼠按住誤觸） */
  let lpT = 0, lpFired = 0;
  function onPD(e) {
    const t = e.target.closest('.xp-tb1[data-tab]'); if (!t || e.pointerType === 'mouse') return;
    clearTimeout(lpT); lpT = setTimeout(() => { lpFired = Date.now(); startRename(t.dataset.tab); }, 600);
  }
  function onPU() { clearTimeout(lpT); }
  function onKey(e) {
    if (e.target.id === 'xpRename') {
      if (e.key === 'Enter') { e.preventDefault(); finishRename('enter'); }
      else if (e.key === 'Escape') { e.preventDefault(); finishRename(false); }
    }
  }
  /* 「＋」：新增一頁並開它；超過上限時鈕反灰（旁邊一行小字寫原因，不跳卡） */
  function newTab(name, conds) {
    const t = XT().add(name, conds); if (!t) return null;
    ST.undo = null; ST.editing = null; closeMenu();
    location.hash = tabHash(t.id); return t;
  }
  /* Andy 拍板：按 × 先跳確認框（站上沒有現成的，做小型 modal）；Esc／點遮罩＝取消、焦點預設在「取消」，確定才刪，刪後仍有「復原」提示列 */
  function askDel(id) {
    const t = XT().get(id); if (!t) return;
    const old = document.getElementById('xpDelBox'); if (old) old.remove();
    const back = document.createElement('div'); back.id = 'xpDelBox'; back.className = 'xp-dlg-back';
    back.innerHTML = `<div class="xp-dlg" role="alertdialog" aria-modal="true" aria-labelledby="xpDelT" aria-describedby="xpDelD"><h3 id="xpDelT">刪除「${esc(t.name)}」？</h3><p id="xpDelD">此策略的條件設定會一併刪除</p><div class="xp-dlg-b"><button type="button" id="xpDelNo">取消</button><button type="button" id="xpDelYes" class="danger">刪除</button></div></div>`;
    const prev = document.activeElement;
    const close = () => { document.removeEventListener('keydown', kd, true); back.remove(); if (prev && prev.focus && prev.isConnected) prev.focus({ preventScroll: true }); };
    const kd = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } else if (e.key === 'Tab') { e.preventDefault(); (document.activeElement === $('#xpDelNo') ? $('#xpDelYes') : $('#xpDelNo')).focus(); } };
    back.addEventListener('click', (e) => { if (e.target === back || e.target.id === 'xpDelNo') close(); else if (e.target.id === 'xpDelYes') { close(); delTab(id); } });
    document.addEventListener('keydown', kd, true);
    document.body.appendChild(back); $('#xpDelNo').focus();
  }
  function delTab(id) {
    id = id || ST.tab; if (!id) return;
    const r = XT().remove(id); closeMenu(); if (!r) return;
    ST.undo = r; clearTimeout(ST.undoT); ST.undoT = setTimeout(() => { ST.undo = null; paintTabs(); }, 12000);
    if (id === ST.tab) location.hash = HOME_HASH; else { paintTabs(); if (!ST.tab) paintHome(); }   // 12-08 Andy：在主頁刪了，「我的策略」卡也要一起消失（原本只重畫分頁列，卡片殘留）
  }

  /* ---------------- 主頁：四個面向 2×2（唯讀）----------------
     Andy 12-05：「打開當前頁面又能同時看到 4 個面向的方塊區成 2x2；該面向超出的條件就用拉 Bar 滑動可以觀看；主頁 Default 條件不可以改」。
     每塊內放該面向的策略卡（唯讀，沒有齒輪），超出用區內捲動；要調數字就按卡上「複製到我的策略」。 */
  function copyWhy(s) {
    const c = XT() && XT().why();
    if (c) return c;
    if (s.cat === 'tech' && !useBars(s)) return '技術面日 K 資料還沒載入，暫時不能複製';
    return '';
  }
  function paintBlock(k) {
    const el = $(`.xp-blk[data-cat="${k}"] .xp-bs`); if (!el) return;
    const list = S_.filter((s) => s.cat === k);
    if (k === 'tech' && TS().barsState() !== 'ok' && TS().barsState() !== 'fail') { el.innerHTML = '<div class="sl-none sl-loading">技術面日 K 載入中…</div>'; return; }
    const tg = ST.tagf[k] || '', shown = tg ? list.filter((s) => (s.tags || []).includes(tg)) : list;
    el.innerHTML = shown.map(cardHTML).join('') || '<div class="sl-none">這個標籤下沒有策略</div>';
    el.scrollTop = 0; upgrade(el);
    paintTagRow(k);
  }
  /* 面向標頭右邊的篩選標籤：取該面向內所有策略的條件類別（s.tags）去重，依出現順序排；一列可橫向捲動，不換行撐高標頭 */
  function tagsOf(k) { const out = []; S_.filter((s) => s.cat === k).forEach((s) => (s.tags || []).forEach((t) => { if (!out.includes(t)) out.push(t); })); return out; }
  function paintTagRow(k) {
    const row = $(`.xp-blk[data-cat="${k}"] .xp-tags`); if (!row) return;
    const cur = ST.tagf[k] || '';
    row.innerHTML = `<button type="button" class="xp-tg${cur ? '' : ' on'}" data-cat="${k}" data-tag="" aria-pressed="${!cur}">全部</button>`
      + tagsOf(k).map((t) => `<button type="button" class="xp-tg${cur === t ? ' on' : ''}" data-cat="${k}" data-tag="${esc(t)}" aria-pressed="${cur === t}">${esc(t)}</button>`).join('');
    const n = $(`.xp-blk[data-cat="${k}"] .sl-secn`), all = S_.filter((s) => s.cat === k).length, sh = cur ? S_.filter((s) => s.cat === k && (s.tags || []).includes(cur)).length : all;
    if (n) n.textContent = cur ? `${sh}／${all} 個策略` : `${all} 個策略`;
  }
  /* 12-07 第五輪（Andy 圖10「策略頁面新增 "新增策略功能"…在圖一右邊新增策略分頁 裡面的策略就是字卡方式表示 跟其他面向一樣」）：
     面向分頁列最右邊「＋ 新增策略」；每個「我的策略」在面向分頁右側多一個分頁，內容是一張跟預設策略同款的字卡（符合家數、前 3 名、迷你走勢、i、›），
     按「›」進該策略的編輯頁（＝頁首分頁那一頁）。資料與頁首分頁共用 TwXTabs，上限同 explore.my.n；順序＝建立順序（12-02 規則）。 */
  const TV_FMT = (v) => (v >= 100 ? `${n1(v / 100, 1)} 億` : `${Math.round(v)} 百萬`);
  function myStrat(t) {
    const id = `my_${t.id}`;
    const s = { id, tabId: t.id, cat: 'my', name: t.name, en: `我的策略・${t.conds.length} 條條件`, zh: t.name, src: [], tags: [], key: ['成交值', (r) => r.tv, TV_FMT] };
    SBY[id] = s; delete memo[id]; return s;
  }
  /* 12-07 第五輪 G（Andy 圖5「策略分頁只需要有一個，而不同策略寫在這分頁內即可」）：面向列只留一個「我的策略」分頁，所有自訂策略的卡都列在這頁 */
  function paintMyCard() {
    const el = $('.xp-blk[data-cat="my"] .xp-bs'); if (!el) return;
    const list = XT().list();
    el.innerHTML = list.map((t) => cardHTML(myStrat(t))).join('') || '<div class="sl-none">還沒有自訂策略，按上面「＋ 新增策略」建立</div>'; upgrade(el);
    const n = $('.xp-blk[data-cat="my"] .sl-secn'); if (n) n.textContent = `${list.length} 個策略`;
  }
  function addMyHome() {
    if (XT().why()) return;
    const t = XT().add(); if (!t) return;
    ST.hface = 'my'; paintTabs(); paintHome();
  }
  /* 12-06 第三輪（Andy 圖1）：主頁改分頁式——一排面向分頁（各附策略數），一次只顯示一個面向的策略卡（多欄格狀）；四個面向的卡仍都畫在 DOM，只是非作用中的 hidden */
  function setHFace(k) {
    ST.hface = k;
    $$('.xp-ht-b').forEach((b) => { const on = b.dataset.hface === k; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
    $$('.xp-blk').forEach((bl) => { bl.hidden = bl.dataset.cat !== k; });
  }
  async function paintHome() {
    const body = $('#xpBody'); if (!body) return;
    const cats = CATS.filter((c) => c[0] !== 'all');
    const mys = XT().list(), mlim = XT().why(), mcap = XT().cap();
    if (ST.hface && ST.hface.startsWith('my:')) ST.hface = 'my';
    if (ST.hface === 'my' && !mys.length) ST.hface = 'fund';   // 還沒有任何自訂策略就不顯示「我的策略」分頁（維持舊的四個面向）
    const myBtn = `<button type="button" class="xp-ht-b xp-ht-my" role="tab" data-hface="my" title="我的策略：所有自訂策略的卡片都在這頁"><span class="sl-ici sl-c-my">${icon('my')}</span><span class="xpn">我的策略</span><em>${mys.length}</em></button>`;
    const myBlk = `<section class="xp-blk sl-sec xp-blk-my" data-cat="my" aria-label="我的策略" role="tabpanel" hidden>
        <div class="xp-bhw"><h3 class="sl-sech xp-bh"><em class="sl-secn">${mys.length} 個策略</em></h3></div>
        <div class="xp-bs" role="region" aria-label="我的策略卡"></div></section>`;
    const addT = mlim || `新增一個我的策略分頁${mcap !== Infinity ? `（已建立 ${mys.length}／${mcap}）` : ''}`;
    body.innerHTML = `<div class="xp-ht" id="xpHT" role="tablist" aria-label="四個面向與我的策略">${cats.map(([k, en, zh, q]) => `<button type="button" class="xp-ht-b" role="tab" data-hface="${k}" title="${esc(q)}"><span class="sl-ici sl-c-${k}">${icon(k)}</span><span class="xpn">${esc(zh)}</span><em>${S_.filter((s) => s.cat === k).length}</em></button>`).join('')}${mys.length ? myBtn : ''}<button type="button" class="xp-ht-add" id="xpHAdd" ${mlim ? 'aria-disabled="true" disabled ' : ''}title="${esc(addT)}" aria-label="新增策略">＋ 新增策略${mcap !== Infinity && mcap > 0 ? `<em>${mys.length}／${mcap}</em>` : ''}</button></div>
      <div class="xp-home" id="slGrid">${mys.length ? myBlk : ''}${cats.map(([k, en, zh, q]) => `<section class="xp-blk sl-sec" data-cat="${k}" aria-label="${esc(zh)}" role="tabpanel" hidden>
        <div class="xp-bhw"><h3 class="sl-sech xp-bh" title="${esc(q)}"><em class="sl-secn">${S_.filter((s) => s.cat === k).length} 個策略</em></h3>
        <div class="xp-tags" role="group" aria-label="${esc(zh)}篩選標籤"></div></div>
        <div class="xp-bs" role="region" aria-label="${esc(zh)}策略卡"></div></section>`).join('')}</div>
      <p class="xp-foot xp-legal">名單僅為依上列條件機械篩出的統計結果，不是推薦標的，不代表任何買賣建議，也不表示這些股票未來表現較佳。</p>
      <p class="xp-foot">預設條件唯讀；想自己調，按卡片上的「複製到我的策略」，或按上面「＋」從空白開始</p>`;
    cats.forEach(([k]) => { ST.tagf[k] = ''; paintBlock(k); });
    paintMyCard();
    setHFace(ST.hface || 'fund');
    if (TS().barsState() !== 'ok' && TS().barsState() !== 'fail') {
      const seq = SHOW_SEQ; await ensureBars();
      if (seq === SHOW_SEQ && $('.xp-home')) { paintBlock('tech'); }
    }
  }
  /* ---------------- 我的策略頁：四面向切換＋指標＋條件字卡＋（回測佔位）＋結果表 ---------------- */
  const FACES = [['fund', '基本面'], ['tech', '技術面'], ['chip', '籌碼面'], ['news', '消息面']];
  function faceList(f) {
    const T = TS();
    return f === 'tech' ? T.TECH_ORDER.map((id) => [id, T.TYPES[id].name])
      : [...T.SF_ORDER[f].map((id) => [id, `${T.SF[id].label}（可選期間）`]), ...T.FIELD_ORDER[f].map((id) => [id, T.FIELDS[id].label])];
  }
  const tabKey = () => `tab:${ST.tab}`;
  function faceCount(f) { return (window.TwCombo ? window.TwCombo.conds(tabKey()) : []).filter((c) => TS().faceOf(c) === f).length; }
  const chosenSet = (f) => new Set((window.TwCombo ? window.TwCombo.conds(tabKey()) : []).filter((c) => TS().faceOf(c) === f).map((c) => window.TwCombo.idOf(c)));
  function facesHTML() {
    const lim = window.TwCombo ? window.TwCombo.full() : false;
    const f = ST.face, sel = ST.indSel && ST.indSel.face === f ? ST.indSel.id : '', chosen = chosenSet(f), fz = (FACES.find((x) => x[0] === f) || [])[1] || '';
    const ab = (id) => (window.TwCombo ? window.TwCombo.abbrId(id) : id);
    const un = (ST.unbt && ST.unbt[f]) || {};
    /* 指標卡：左側勾選小框（已加入＝打勾、整張換色，再點＝跳到那一條編輯），只顯示簡稱，完整名放 title；不可回測的指標掛醒目標籤 */
    /* 12-07 第五輪（Andy 圖2）：只有點左側「小方框」才勾選／取消；點列上的文字＝在右側參數欄看這個指標的參數說明與指標解說（不加入） */
    const btn = ([id, t]) => { const full = t.replace('（可選期間）', ''), on = chosen.has(id), bad = un[id], dis = lim && !on;
      return `<div class="xp-ind${sel === id ? ' on' : ''}${on ? ' chosen' : ''}${bad ? ' unbt' : ''}${dis ? ' dis' : ''}" data-ind="${esc(id)}"><button type="button" class="xp-ck" role="checkbox" aria-checked="${on}" aria-label="${esc(on ? `取消「${full}」` : `加入「${full}」`)}"${dis ? ' disabled' : ''} title="${esc((dis ? '條件數已達上限' : on ? `「${full}」已加入，點小方框取消` : `點小方框加入「${full}」（預設參數）`) + (bad ? `（不可回測：${bad}）` : ''))}">${on ? '✓' : ''}</button><button type="button" class="xp-ia" aria-pressed="${sel === id}" title="${esc(`看「${full}」的參數說明與指標解說`)}">${esc(ab(id))}</button>${bad ? '<b class="xb-tag" role="note">⚠ 不可回測</b>' : ''}</div>`; };
    return `<div class="xp-col xp-c1"><div class="xp-cl">面向</div><div class="xp-faces" id="xpFaces" role="tablist" aria-label="四個面向">${FACES.map(([k, zh]) => `<button type="button" class="xp-fb${f === k ? ' on' : ''}" role="tab" aria-selected="${f === k}" data-face="${k}"><span class="sl-ici sl-c-${k}">${icon(k)}</span><span class="xpn">${zh}</span>${faceCount(k) ? `<em>已選 ${faceCount(k)} 條</em>` : '<em class="z">已選 0 條</em>'}</button>`).join('')}</div></div>
      <div class="xp-col xp-c2"><div class="xp-cl">${esc(fz)}指標（點小框勾選，點名稱看說明）</div><div class="xp-inds" id="xpInds" aria-label="${esc(fz)}指標">${faceList(f).map(btn).join('')}</div></div>`;
  }
  /* 哪些指標不可回測：用每個指標的預設條件問回測引擎一次（非同步），回來後重畫指標清單 */
  async function loadUnbt() {
    if (ST.unbt || !window.TwBt || !window.TwBt.check) return;
    const T = TS(), items = [];
    FACES.forEach(([f]) => faceList(f).forEach(([id]) => { try { items.push([f, id, T.newComboCond(f, id)]); } catch (e) { /* 略 */ } }));
    try {
      const c = await window.TwBt.check(items.map((x) => JSON.parse(JSON.stringify(x[2]))));
      const m = {}; FACES.forEach(([f]) => { m[f] = {}; });
      c.status.forEach((st, i) => { if (st && !st.ok) m[items[i][0]][items[i][1]] = st.reason || '回測引擎不支援'; });
      ST.unbt = m; paintFaces();
    } catch (e) { /* 查不到就不標 */ }
  }
  function paintFaces() { const el = $('#xpFacesW'); if (el) el.innerHTML = facesHTML(); }
  /* 回測區塊（第 D 批）：內容在 site/explore_bt.js（TwXBt）；沒載入時退回舊佔位框，免得整頁壞掉 */
  let NMAP = null, NMAP_N = -1;
  const nameOf = (code) => { if (!NMAP || NMAP_N !== R.length) { NMAP = {}; R.forEach((r) => { NMAP[r.code] = r.name; }); NMAP_N = R.length; } return NMAP[code] || NALL[code] || ''; };
  const btCtx = () => ({ tabId: () => ST.tab || '', conds: () => (window.TwCombo ? window.TwCombo.conds(tabKey()) : []), nameOf,
    /* 第七輪 T：回測區「儲存策略」→ 複製目前這頁的條件成新的「我的策略」頁籤（上限同 explore.my.n，超過就回原因、不存）。不切頁，留在原處看結果 */
    save: () => {
      const why = XT().why(); if (why) return { ok: false, msg: why };
      const cs = window.TwCombo ? window.TwCombo.conds(tabKey()) : []; if (!cs.length) return { ok: false, msg: '目前沒有任何條件可以儲存' };
      const t = XT().add('回測策略', JSON.parse(JSON.stringify(cs))); if (!t) return { ok: false, msg: XT().why() || '儲存失敗' };
      paintTabs(); if (!ST.tab) paintHome();   /* 在我的策略頁（回測區所在）不能重畫 #xpBody，會把剛跑好的回測結果與提示一起洗掉；主頁清單回主頁時會重畫 */
      return { ok: true, name: t.name, id: t.id };
    } });
  const btRHTML = () => (window.TwXBt && window.TwXBt.htmlR ? window.TwXBt.htmlR() : '');
  /* 12-06 Andy 圖5 版面：上區三欄（面向｜指標｜參數）＋下緣一列工具；下區兩欄（左：回測參數＋條件鏈＋名單；右：回測績效）。
     手機（≤640）由 site/m4/20261206-explore-v2-layout.css 改成單欄逐層。 */
  /* 第三輪（Andy 圖6、圖7）：區塊一＝左（回測參數＋條件清單＋工具列）｜右（符合公司名單，固定高框內捲）；區塊二＝左（K 線圖＋其下逐筆交易框內捲）｜右（績效卡、前後兩段） */
  const layoutHTML = (p) => `<div class="xp-top"><div class="xp-fw" id="xpFacesW">${facesHTML()}</div>
      <div class="xp-col xp-c3 xp-pane"><div class="xp-cl">參數設定</div>${p.pop}</div></div>
    <div class="xp-b1"><div class="xp-b1l">${btHTML()}<div class="xp-tb">${p.foot}</div><div class="xp-cl xp-cl2">條件清單（基本｜技術｜籌碼｜消息）</div><div class="xp-chw" id="xpChW">${p.chips}</div></div><div class="xp-b1r">${p.res}</div></div>
    <div class="xp-b2">${btRHTML()}</div>`;
  const btHTML = () => (window.TwXBt ? window.TwXBt.html(btCtx()) : '<div class="xp-bt" id="xpBt" aria-label="回測"><div class="xp-bth"><b>回測</b><span>載入中</span></div></div>');
  async function paintMy() {
    const body = $('#xpBody'); if (!body) return;
    ST.indSel = null;
    body.innerHTML = `<div class="xp-my"><section class="sl-combo" id="slCombo" aria-label="我的策略條件"></section></div>`;
    if (window.TwCombo) window.TwCombo.mount(comboCtx());
    if (window.TwXBt) window.TwXBt.mount();
    loadUnbt();
  }

  function rowHTML(s, r, i) {
    const k = keyOf(s), kv = k[1](r), open = ST.open[s.id] === r.code;
    return `<div class="sl-row${open ? ' open' : ''}" data-sid="${s.id}" data-code="${esc(r.code)}">
      <button type="button" class="sl-rbtn" aria-expanded="${open}" title="${esc(check(s, r).map(reasonLine).join('\n'))}">
        <span class="sl-rank">${i + 1}</span>${logo(r, 26)}
        <span class="sl-nm"><b>${esc(r.name)}</b><small>${esc(r.code)}</small></span>
        <span class="sl-px"><b>${n1(r.close, r.close >= 100 ? 1 : 2)}</b><small class="${chgCls(r.chg)}">${chgTxt(r.chg)}</small></span>
        ${spark(r.code, 64, 24)}
        <span class="sl-key"><small>${esc(k[0])}</small><b>${ok(kv) ? esc(k[2](kv, r)) : '—'}</b></span>
      </button>
</div>`;
  }
  function reasonBox(s, r) {
    return `<div class="sl-why"><div class="sl-wt">${esc(r.name)} ${esc(r.code)}・為什麼入選「${esc(s.name)}」</div><ul>${check(s, r).map((c) => `<li class="${c.pass ? 'y' : 'n'}"><span class="mk">${c.pass ? '✓' : '✗'}</span>${esc(c.label)}　<b>${esc(c.txt)}</b>${c.skip ? '' : ` <small>${esc(c.thTxt)}</small>`}</li>`).join('')}</ul>
      <a class="sl-go" href="#stock/${esc(r.code)}">看個股頁 →</a></div>`;
  }
  function cardHTML(s) {
    const can = usable(s), m = matches(s);
    return `<article class="sl-card" data-sid="${s.id}" data-cat="${s.cat}">
      <header class="sl-ch">
        <span class="sl-ici sl-c-${s.cat}">${icon(s.cat)}</span>
        <div class="sl-tt" title="${esc(s.zh)}"><h3 class="sl-zh">${esc(s.name)}</h3><div class="sl-en">${esc(s.en)}</div></div>
        ${s.tabId ? `<a class="xp-copy xp-edit" href="${tabHash(s.tabId)}" title="進入這個策略調整條件">編輯</a>` : ''}
        ${s.tabId ? '' : `<button type="button" class="xp-copy" data-copy="${s.id}" ${copyWhy(s) ? 'aria-disabled="true" ' : ''}title="${esc(copyWhy(s) || '複製這張卡的條件，到「我的策略」新增一頁來調整')}">複製到我的策略</button>`}
        <button type="button" class="sl-i${ST.info[s.id] ? ' on' : ''}" data-i="${s.id}" aria-expanded="${!!ST.info[s.id]}" aria-label="篩選條件">i</button>
        ${s.tabId ? `<button type="button" class="xp-x xp-cx" data-xdel="${s.tabId}" aria-label="刪除 ${esc(s.name)}" title="刪除這個策略">×</button>` : ''}
        <a class="sl-more" href="#explore/${s.id}" aria-label="看 ${esc(s.name)} 完整名單">›</a>
      </header>
      <div class="sl-meta">${s.tabId && !can ? '還沒有條件，按「編輯」進去加入條件' : can ? `符合 <em class="sl-n">${m.length}</em> 家・依成交值排序，非推薦名次${s.cat === 'tech' && !useBars(s) ? '（日 K 未載入，用預設口徑）' : ''}` : '尚無資料'}</div>
      <div class="sl-rows">${can && m.length ? m.slice(0, 3).map((r, i) => rowHTML(s, r, i)).join('') + '<div class="sl-row sl-blank" aria-hidden="true"></div>'.repeat(Math.max(0, 3 - m.length))
        : `<div class="sl-none">${can ? '目前沒有符合的公司' : ''}</div>`}</div>
    </article>`;
  }
  /* 技術面：使用者進這個分頁才 lazy 載入日 K（tech_bars.json）；載完才畫，避免先畫舊口徑再跳成新口徑。載不到就用舊算法並標示 */
  async function ensureBars() {
    if (TS().barsState() === 'idle' || TS().barsState() === 'loading') { await TS().loadBars(App()); memo = {}; }
  }
  /* ★ 2026-12-04 組合篩選區塊（site/strategy_combo.js）。v2：每個「我的策略」頁籤一份條件，cat＝'tab:<id>' */
  const comboCtx = () => ({ asof: () => ASOF, cat: () => (ST.tab ? tabKey() : 'all'), App, R: () => R, logo, spark, chgCls, chgTxt, upgrade, condsOf,
    strategies: () => S_, tabGet: (id) => XT().get(id), tabSave: (id) => { const t = XT().get(id); if (t) XT().setConds(id, t.conds); paintFaces(); paintTabs(); if (window.TwXBt) window.TwXBt.refresh(); },
    tabName: (id) => { const t = XT().get(id); return t ? t.name : '我的策略'; }, mid: btHTML, layout: layoutHTML, draftChanged: () => { paintFaces(); },
    /* 參數欄沒有在編輯條件時：顯示目前點選指標的說明（沒點過就回 ''，由 strategy_combo 顯示預設提示） */
    idle: () => { const s = ST.indSel; if (!s || !window.TwXInd) return ''; return window.TwXInd.html(s.face, s.id, chosenSet(s.face).has(s.id)); } });
  /* 名單變動通知：不進選股頁也能比對（combo 開著通知時，網站載入後在背景呼叫） */
  async function bootCheck() { try { if (!R.length) await loadAll(); window.TwCombo.checkAll(comboCtx()); } catch (e) { /* 略 */ } }
  function paintCard(id) {
    const el = $(`.sl-card[data-sid="${id}"]`); if (!el) return;
    const t = document.createElement('div'); t.innerHTML = cardHTML(SBY[id]);
    el.replaceWith(t.firstElementChild); upgrade($(`.sl-card[data-sid="${id}"]`));
  }
  function upgrade(root) {
    const A = App();
    if (A.sparkLoad) A.sparkLoad().then(() => { $$('.spkw[data-spk]:empty', root).forEach((el) => { el.innerHTML = A.sparkSVG(el.dataset.spk, { w: +el.dataset.w, h: +el.dataset.h }); }); });
    if (A.logoMapLoad) A.logoMapLoad().then(() => A.logoUpgrade && A.logoUpgrade(root));
  }

  /* ---------------- 浮層：「為什麼入選」與「i」 ----------------
     Andy：「版面都要固定大小，不是一大一小」。以前原因與出處在卡內原地展開，會把那張卡撐高、整列跟著變形；
     改成貼在按鈕旁的浮層（position:fixed，掛在 body 下），卡片高度永遠不動。點外面、Esc、換頁都會關；捲動時跟著按鈕重新定位。 */
  function closePop() {
    const p = $('#slPop'); if (p) p.remove();
    ST.open = {}; ST.info = {};
    $$('#v-explore .sl-row.open').forEach((el) => el.classList.remove('open'));
    $$('#v-explore .sl-rbtn[aria-expanded="true"],#v-explore .sl-i.on').forEach((el) => { el.setAttribute('aria-expanded', 'false'); el.classList.remove('on'); });
  }
  function openPop(anchor, html, kind) {
    closePop();
    const p = document.createElement('div');
    p.id = 'slPop'; p.className = `sl-pop sl-pop-${kind}`; p.setAttribute('role', 'dialog');
    p.innerHTML = `<button type="button" class="sl-pop-x" aria-label="關閉">×</button>${html}`;
    document.body.appendChild(p);
    POP.anchor = anchor; placePop();
    return p;
  }
  const POP = { anchor: null };
  /* 浮層跟著按鈕走：捲動時重新定位，而不是關掉（Playwright／使用者點按鈕前的自動捲動也會發 scroll，
     一捲就關會讓剛打開的浮層立刻消失） */
  function placePop() {
    const p = $('#slPop'), an = POP.anchor; if (!p) return;
    if (!an || !an.isConnected) { closePop(); return; }
    const a = an.getBoundingClientRect(), w = p.offsetWidth, h = p.offsetHeight;
    const x = Math.min(Math.max(8, a.left), innerWidth - w - 8);
    let y = a.bottom + 6; if (y + h > innerHeight - 8) y = Math.max(8, a.top - h - 6);
    p.style.left = `${x}px`; p.style.top = `${y}px`;
  }
  document.addEventListener('click', (e) => {
    if (!$('#slPop')) return;
    /* 浮層內的按鈕（新增／刪除／切均線）會重畫浮層，按下去的那顆在事件冒泡到 document 時已經脫離 DOM，closest 找不到 #slPop
       → 用事件發生當下的路徑（composedPath）判斷「點在浮層裡」，不然一按就被當成點外面而關掉 */
    const inPop = (e.composedPath ? e.composedPath() : []).some((n) => n && n.id === 'slPop');
    if (e.target.closest('.sl-pop-x') || (!inPop && !e.target.closest('#slPop') && !e.target.closest('.sl-rbtn,.sl-i'))) closePop();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closePop(); });
  window.addEventListener('scroll', placePop, { passive: true });
  window.addEventListener('resize', placePop);
  window.addEventListener('hashchange', closePop);

  /* ---------------- 畫面：完整名單頁（#explore/<id>） ---------------- */
  const FULL = { n: 100 };
  function paintFull(root, s) {
    const m = matches(s), can = usable(s);
    const others = (r) => S_.filter((o) => o.id !== s.id && usable(o) && matches(o).includes(r)).map((o) => o.name);
    /* 2026-10-08 權限矩陣 explore.list.n：完整名單最多顯示前幾檔（訪客 5、註冊會員 20、付費不限） */
    const capN = window.TwQuota ? window.TwQuota.pick('explore.list.n') : Infinity;
    const shown = Math.min(FULL.n, capN);
    const rows = m.slice(0, shown).map((r, i) => {
      const cs = check(s, r), kv = keyOf(s)[1](r), ot = others(r);
      return `<tr data-code="${esc(r.code)}"><td class="num">${i + 1}</td>
        <td><a href="#stock/${esc(r.code)}" class="sl-tlink">${logo(r, 20)}<b>${esc(r.name)}</b> <small>${esc(r.code)}</small></a><div class="sl-grp">${esc(r.group)}</div></td>
        <td class="num">${n1(r.close, r.close >= 100 ? 1 : 2)}<div class="${chgCls(r.chg)}">${chgTxt(r.chg)}</div></td>
        <td>${spark(r.code, 72, 24)}</td>
        <td class="num"><b>${ok(kv) ? esc(keyOf(s)[2](kv, r)) : '—'}</b></td>
        <td class="sl-rsn">${cs.map((c) => `<span class="${c.pass ? 'y' : 'n'}">${esc(reasonLine(c))}</span>`).join('')}</td>
        <td class="sl-oth">${ot.length ? ot.map((x) => `<span>${esc(x)}</span>`).join('') : '—'}</td></tr>`;
    }).join('');
    root.innerHTML = `${LEGAL}
      <div class="sl-fhead"><a href="#explore" class="sl-back">‹ 選股策略</a>${s.tabId ? `<a class="xp-copy xp-edit" href="${tabHash(s.tabId)}">編輯條件</a>` : ''}
        <h2><span class="sl-ici sl-c-${s.cat}">${icon(s.cat)}</span>${esc(s.name)} <small>${esc(s.zh)}・${esc(s.en)}</small></h2></div>
      <div class="card sl-finfo"><h3>篩選條件 ${srcI(srcOf(s))}</h3>${infoHTML(s)}</div>
      <div class="card sl-ftbl"><h3>${can ? `符合的公司 <em class="sl-n" id="slFullN">${m.length}</em> 家 <small>依近 20 日平均成交值排序（流動性），不是好壞名次</small>` : '尚無資料'}</h3>
        ${can && m.length ? `<div class="sl-tw"><table class="sl-table" id="slTbl"><thead><tr><th>#</th><th>公司</th><th>現價／漲跌</th><th>走勢</th><th>${esc(keyOf(s)[0])}</th><th>為什麼入選（實際值／門檻）</th><th>也符合</th></tr></thead><tbody>${rows}</tbody></table></div>
        ${m.length > capN ? `<div class="sl-cap" id="slCap" role="note">目前方案只顯示前 ${capN} 家（共 ${m.length} 家）<button type="button" class="sl-all" id="slCapGo">看更多 →</button></div>`
          : m.length > FULL.n ? `<button type="button" class="sl-all" id="slAll">顯示全部 ${m.length} 家</button>` : ''}` : (can ? '<div class="sl-none">今天沒有公司同時符合全部條件。</div>' : '')}</div>`;
    root.onclick = onClick;
    upgrade(root);
  }

  /* ---------------- 互動 ---------------- */
  function onClick(e) {
    /* ---- v2 頁籤列 ---- */
    if (e.target.closest('#xpUndoGo')) { const r = ST.undo; ST.undo = null; if (r && XT().restore(r)) { if (ST.tab) location.hash = tabHash(r.tab.id); else { ST.hface = 'my'; paintTabs(); paintHome(); } } else paintTabs(); return; }   // 12-08：主頁按復原留在主頁、卡片回來
    const t1 = e.target.closest('.xp-tb1[data-home], .xp-tb1[data-tab]'); if (t1) { if (Date.now() - lpFired < 700) return; closePop(); closeMenu(); const id = t1.dataset.tab || null; if (id !== ST.tab) location.hash = id ? tabHash(id) : HOME_HASH; return; }
    const hm = e.target.closest('.xpi[data-home]'); if (hm) { closePop(); closeMenu(); if (ST.tab) location.hash = HOME_HASH; else paintTabs(); return; }
    const tb = e.target.closest('.xpi[data-tab]'); if (tb) { closePop(); closeMenu(); if (tb.dataset.tab !== ST.tab) location.hash = tabHash(tb.dataset.tab); else paintTabs(); return; }
    const xd = e.target.closest('.xp-x[data-xdel]'); if (xd) { askDel(xd.dataset.xdel); return; }
    if (e.target.closest('#xpNew')) { if (!XT().why()) newTab(); return; }
    /* ---- 主頁面向標頭的篩選標籤：點了只留該標籤的策略卡，再點取消；「全部」清除 ---- */
    const ht = e.target.closest('.xp-ht-b'); if (ht) { setHFace(ht.dataset.hface); return; }
    if (e.target.closest('#xpHAdd')) { addMyHome(); return; }
    const tg = e.target.closest('.xp-tg'); if (tg) {
      const k = tg.dataset.cat, v = tg.dataset.tag || '';
      ST.tagf[k] = v && ST.tagf[k] !== v ? v : '';
      paintBlock(k); return;
    }
    const cp = e.target.closest('.xp-copy'); if (cp) {
      const s = SBY[cp.dataset.copy]; if (!s || copyWhy(s)) return;
      closePop();
      const room = window.TwCombo ? window.TwCombo.cap() : Infinity;
      const cs = TS().clone(condsOf(s)).map((x) => { if (x.t !== 'f' && x.t !== 's') x.tf = 'D'; return x; });
      const keep = room === Infinity ? cs : cs.slice(0, Math.max(0, room));
      if (!keep.length) { ST.msg = '目前方案的條件數不夠，沒辦法複製這張卡'; paintTabs(); return; }
      ST.msg = keep.length < cs.length ? `已複製前 ${keep.length} 條（目前方案條件數上限）` : '';
      newTab(s.name, keep); return;
    }
    /* ---- 我的策略頁：四面向切換、指標加入 ---- */
    const fb = e.target.closest('.xp-fb'); if (fb) { ST.face = fb.dataset.face; paintFaces(); return; }
    const ind = e.target.closest('.xp-ind'); if (ind) {
      if (!window.TwCombo) return;
      const id = ind.dataset.ind, mob = window.matchMedia && window.matchMedia('(max-width:640px)').matches;
      if (e.target.closest('.xp-ck')) {
        /* 小方框：勾選＝直接用預設參數加入；已勾再點＝取消（移除該條）。要改參數點條件卡或說明裡的「修改這一條的參數」 */
        const bt = e.target.closest('.xp-ck'); if (bt.disabled) return;
        ST.indSel = { face: ST.face, id };
        if (ind.classList.contains('chosen')) window.TwCombo.dropId(ST.face, id);
        else if (window.TwCombo.draftStart(ST.face, id) === true) window.TwCombo.draftAdd();
        paintFaces();
      } else { ST.indSel = { face: ST.face, id }; window.TwCombo.showIdle(); paintFaces(); }
      if (mob) { const pn = $('#cbPop'); if (pn && pn.scrollIntoView) pn.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
      return;
    }
    const xe = e.target.closest('[data-xedit]'); if (xe && window.TwCombo) { window.TwCombo.editId(ST.face, xe.dataset.xedit); return; }
    const ib = e.target.closest('.sl-i'); if (ib) {
      const id = ib.dataset.i, was = ST.info[id]; closePop(); if (was) return;
      ST.info[id] = true; ib.classList.add('on'); ib.setAttribute('aria-expanded', 'true');
      openPop(ib, `<div class="sl-wt">${esc(SBY[id].name)}：篩選條件 ${srcI(srcOf(SBY[id]))}</div>${infoBrief(SBY[id])}`, 'info'); return;
    }
    const rb = e.target.closest('.sl-rbtn'); if (rb) {
      const row = rb.closest('.sl-row'), id = row.dataset.sid, code = row.dataset.code;
      const was = ST.open[id] === code; closePop(); if (was) return;
      ST.open[id] = code; row.classList.add('open'); rb.setAttribute('aria-expanded', 'true');
      openPop(rb, reasonBox(SBY[id], RBY[code]), 'why'); return;
    }
    if (e.target.closest('#slCapGo')) { if (window.TwQuota) window.TwQuota.pickBlock('explore.list.n', window.TwQuota.pick('explore.list.n')); return; }
    const all = e.target.closest('#slAll'); if (all) { FULL.n = 1e9; const s = SBY[(location.hash.split('/')[1] || '')]; if (s) paintFull($('#v-explore'), s); }
  }

  async function render(sub, sub2) {
    const root = $('#v-explore'); if (!root) return;
    root.innerHTML = '<div class="card"><div class="empty">選股策略載入中…</div></div>';
    try { await loadAll(); } catch (e) { root.innerHTML = '<div class="card"><div class="empty">資料載入失敗，請重新整理</div></div>'; return; }
    built = true; show(sub, sub2);
  }
  function show(sub, sub2) {
    if (!built) return render(sub, sub2);
    const root = $('#v-explore'); if (!root) return;
    FULL.n = 100;
    const seq = ++SHOW_SEQ;
    if (!SBY[sub] && /^my_/.test(sub)) { const t0 = XT().get(sub.slice(3)); if (t0) myStrat(t0); }   // 12-09 Andy：我的策略卡「›」看完整名單（直接開網址也要能進）
    if (SBY[sub]) {
      ST.cat = SBY[sub].cat;
      if (ST.cat === 'tech' && TS().barsState() !== 'ok' && TS().barsState() !== 'fail') { root.innerHTML = '<div class="card"><div class="empty">技術面日 K 載入中…</div></div>'; return ensureBars().then(() => { if (seq === SHOW_SEQ && location.hash.split('/')[1] === sub) { paintFull(root, SBY[sub]); window.scrollTo(0, 0); } }); }
      paintFull(root, SBY[sub]); window.scrollTo(0, 0); return;
    }
    /* ★ 2026-12-05 v2 路由：#explore＝主頁；#explore/my/<頁籤 id>＝我的策略；舊的 #explore/<面向>、#explore/all 一律當主頁；
       舊的 #explore/<面向>/custom 轉去第一個我的策略（沒有就主頁）；#explore/<策略 id> 完整名單頁照舊。 */
    if (sub === 'my') {
      const t = XT().get(sub2);
      if (!t) { location.replace(HOME_HASH); return; }
      ST.tab = t.id; ST.msg = ST.msg || '';
    } else {
      if (CBY[sub] && sub2 === 'custom' && XT().list().length) { location.replace(tabHash(XT().list()[0].id)); return; }
      if (CBY[sub] && CBY[sub][0] !== 'all') ST.cat = sub;
      ST.tab = null;
    }
    closePop(); closeMenu(); ST.editing = (ST.pendRen && ST.pendRen === ST.tab && XT().get(ST.pendRen)) ? ST.pendRen : null;   // 雙擊的第一下已切頁，改名狀態要接得住
    if (!$('#xpTabs')) shell(root);
    paintTabs();
    if (ST.tab) paintMy(); else paintHome();
    const msg = ST.msg; ST.msg = ''; if (msg) setTimeout(() => { const n = $('#xpTNote .xp-msg'); if (n && n.textContent === msg) { n.remove(); } }, 6000);
  }
  let SHOW_SEQ = 0;
  /* 權限晚到（會員資料回來、方案換了）→ 頁籤「＋」、複製鈕、指標鈕的上限狀態要跟著重畫；不然頁面先用訪客的 0 畫出來就一直反灰 */
  window.addEventListener('tw:perm', () => {
    if (!built || !$('#xpTabs')) return;
    paintTabs();
    if (ST.tab && window.TwCombo && $('#slCombo')) { window.TwCombo.repaint(tabKey()); paintFaces(); }
    else if ($('.xp-home')) ['fund', 'tech', 'chip', 'news'].forEach(paintBlock);
    /* ★ 2026-12-07：主頁面向列的「＋ 新增策略」是 paintHome() 畫的；權限晚到時只重畫字卡會讓它停在訪客的反灰（註冊後可建立…），這裡跟著更新 */
    const add = $('#xpHAdd');
    if (add) {
      const lim = XT().why(), cap = XT().cap(), n = XT().list().length;
      add.disabled = !!lim; if (lim) add.setAttribute('aria-disabled', 'true'); else add.removeAttribute('aria-disabled');
      add.title = lim || `新增一個我的策略分頁${cap !== Infinity ? `（已建立 ${n}／${cap}）` : ''}`;
      add.innerHTML = `＋ 新增策略${cap !== Infinity && cap > 0 ? `<em>${n}／${cap}</em>` : ''}`;
    }
  });
  window.TwExplore = {
    render, show, bootCheck, S: S_, SRC,
    /* 網址第二段 → 側欄要亮哪個面向（app.js route() 用）：面向本身、或完整名單頁的策略所屬面向；其餘＝基本面 */
    catOf: (sub) => (CBY[sub] ? sub : SBY[sub] ? SBY[sub].cat : 'fund'),
    tabs: () => XT().list().map((t) => ({ id: t.id, name: t.name, n: t.conds.length })),
    /* 給 _uitest.py 對帳用：每個策略的符合清單（依成交值排序）與可用與否 */
    debug: () => ({ n: R.length, have: Object.assign({}, HAVE), cat: ST.cat, bars: TS().barsState(),
      hits: Object.fromEntries(S_.map((s) => [s.id, matches(s).map((r) => r.code)])),
      usable: Object.fromEntries(S_.map((s) => [s.id, usable(s)])) }),
  };
})();
