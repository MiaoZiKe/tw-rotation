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
  const ST = { sub: 'sys', cat: 'fund', tags: [], dd: false, open: {}, info: {} };
  /* ★ 2026-12-04 可調參數：PRM.cards[策略 id]＝使用者改過的條件（沒改的卡不存，用預設）；存 localStorage（TwStrat.KEY） */
  const PRM = { cards: {} };
  const HAVE = { ex: false, cand: false, streak: false, inst: false, theme: false };
  let R = [], RBY = {}, built = false, ASOF = '';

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
    try { PRM.cards = TS().load().cards; } catch (e) { PRM.cards = {}; }
    memo = {};
  }

  /* ★ 技術面用日 K（tech_bars.json）現算；沒載到就退回改版前的寫死算法（候選池／explore.json 欄位）並在畫面標示 */
  const useBars = (s) => s.cat === 'tech' && TS().barsOk();
  const usable = (s) => (useBars(s) ? true : (!s.need || HAVE[s.need]));
  const condsOf = (s) => PRM.cards[s.id] || TS().DEF[s.id];
  const isCustom = (s) => !!PRM.cards[s.id];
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
  /* ---------- 權限：explore.params.n（可自訂參數的策略卡數）----------
     「自訂」＝這張卡的條件跟預設不一樣；還原預設不佔額度。超過上限＝「調整參數」鈕反灰＋標題下一行小字（不跳卡）。 */
  const GEAR = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"/></svg>';
  const capN = () => (window.TwQuota ? window.TwQuota.pick('explore.params.n') : Infinity);
  const nCustom = () => Object.keys(PRM.cards).length;
  function gearWhy(s) {
    if (s.cat === 'tech' && !useBars(s)) return '技術面日 K 資料還沒載入，暫時不能調整參數';
    const c = capN();
    if (c !== Infinity && !isCustom(s) && nCustom() >= c) return c === 0 ? '目前方案不能自訂策略參數' : `已自訂 ${nCustom()} 張卡，達目前方案上限`;
    return '';
  }
  const paramNote = () => {
    const c = capN(); if (c === Infinity) return '';
    return c === 0 ? '調整策略參數：註冊後可自訂 2 張策略卡' : `已自訂 ${nCustom()}／${c} 張策略卡・Plus 以上不限張數`;
  };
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
      <p><b>篩選條件：</b>${esc(condTxt(s))}。${isCustom(s) ? ' <span class="sl-cus">已自訂</span>' : ''}</p>
      ${isCustom(s) ? `<p class="sl-cusnote">這是你自訂的條件；預設是「${esc(TS().DEF[s.id].map(TS().condText).join('，且 '))}」。到策略卡片牆按齒輪可以調整或還原預設。</p>` : ''}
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
  function shellWall(root) {
    root.innerHTML = `
      <div class="sl-head"><h2><span class="sl-h2t">選股策略：四個面向的條件篩選 </span>${LEGAL}</h2></div>
      <div class="sl-bar">
        <div class="nbsw sl-chips" id="slChips" role="tablist" aria-label="策略分類"></div>
        <div class="sl-barr" id="slBarR"><div class="sl-sub" id="slSub" role="tablist" aria-label="系統預設或自訂"></div></div>
      </div>
      <div class="nbbody sl-nb">${ST.sub === 'custom' ? '<section class="sl-combo" id="slCombo" aria-label="自訂組合篩選"></section>'
        : '<div class="sl-tags" id="slTags"></div><div class="sl-wall" id="slGrid"></div>'}</div>`;
    placeTags();
    if (!ST.mql) { ST.mql = window.matchMedia('(min-width:641px)'); ST.mql.addEventListener && ST.mql.addEventListener('change', placeTags); }
    root.onclick = onClick;
    if (!ST.ddDoc) { ST.ddDoc = true; document.addEventListener('pointerdown', (e) => { if (ST.dd && !e.target.closest('.sl-ddw')) { ST.dd = false; paintChips(); } }, true); }
  }
  /* ★ 2026-12-04（Andy：「介面在優化 這樣不好看」）桌機：「子標籤」下拉併到分頁列右側（跟「系統預設｜自訂」同一列，首屏多露出卡片）；
     手機（≤640）維持原位（卡片牆容器裡），所以只在 >640 搬過去，視窗縮放時跟著搬。 */
  function placeTags() {
    const tg = $('#slTags'), bar = $('#slBarR'), nb = $('.sl-nb'); if (!tg || !bar || !nb) return;
    const wide = window.matchMedia('(min-width:641px)').matches;
    if (wide) { if (tg.parentNode !== bar) bar.insertBefore(tg, bar.firstChild); } else if (tg.parentNode !== nb) nb.insertBefore(tg, nb.firstChild);
  }
  /* ★ 2026-12-04 第二層分頁（Andy：每個面向再有兩個分頁，一個系統預設、一個自訂）：網址 #explore/<面向>[/custom]，重新整理停在原處 */
  function paintSub() {
    const el = $('#slSub'); if (!el) return;
    el.innerHTML = [['sys', '系統預設'], ['custom', '自訂']].map(([k, t]) => `<button type="button" class="sl-sb${ST.sub === k ? ' on' : ''}" data-sub="${k}" title="${k === 'custom' ? '自己組條件' : '系統整理的策略卡'}" role="tab" aria-selected="${ST.sub === k}">${t}${k === 'custom' ? ' <small>自己組條件</small>' : ' <small>系統整理的策略卡</small>'}</button>`).join('');
  }
  const hashOf = (cat, sub) => `#explore/${cat}${sub === 'custom' ? '/custom' : ''}`;
  function paintChips() {
    paintSub();
    if (!$('#slChips')) { ST.dd = false; return; }   // 2026-10-08：子標籤選單開著就換頁，document 的 pointerdown 還會叫到這裡 —— 卡片牆已經不在，不畫（以前丟 TypeError）
    const cnt = (c) => (c === 'all' ? S_.length : S_.filter((s) => s.cat === c).length);
    $('#slChips').innerHTML = CATS.map(([k, en, zh]) => `<button type="button" class="sl-chip${ST.cat === k ? ' on' : ''}" data-cat="${k}" role="tab" aria-selected="${ST.cat === k}" title="${esc(en)}">${esc(zh)} <em>${cnt(k)}</em></button>`).join('');
    const tags = [...new Set(S_.filter((s) => ST.cat === 'all' || s.cat === ST.cat).flatMap((s) => s.tags))];
    /* 分類＝資料夾分頁（沿用產業地圖的 .nbsw，Andy 10-05「上方的標籤改用分頁…統一」）；
       子標籤＝一顆下拉多選（Andy 10-05「子標籤用下拉式清單篩選」）：只列目前分頁的子標籤，勾選即篩、可清除，按鈕一行不換行。
       多選是「任一符合」—— 勾越多張卡越多，跟一般電商篩選一致。 */
    ST.tags = ST.tags.filter((t) => tags.includes(t));
    const lab = ST.tags.length ? (ST.tags.length <= 2 ? ST.tags.join('、') : `${ST.tags.slice(0, 2).join('、')} 等 ${ST.tags.length} 個`) : '不限';
    if (!$('#slTags')) return;
    $('#slTags').innerHTML = `<span class="sl-tl">子標籤</span><span class="sl-ddw"><button type="button" class="sl-dd${ST.tags.length ? ' on' : ''}" id="slTagDd" aria-haspopup="listbox" aria-expanded="${ST.dd}" title="${esc(lab)}">${esc(lab)} ▾</button>`
      + (ST.dd ? `<div class="sl-ddm" id="slTagMenu" role="listbox" aria-multiselectable="true"><div class="sl-ddl">${tags.map((t) => `<label class="sl-tag${ST.tags.includes(t) ? ' on' : ''}"><input type="checkbox" data-tag="${esc(t)}" ${ST.tags.includes(t) ? 'checked' : ''}>${esc(t)}</label>`).join('')}</div>`
        + `<div class="sl-ddf"><button type="button" class="sl-ddclr" ${ST.tags.length ? '' : 'disabled'}>清除</button><button type="button" class="sl-ddok">完成</button></div></div>` : '') + '</span>' + (paramNote() ? `<span class="sl-pnote" id="slPNote" role="note" title="${esc(paramNote())}">${esc(paramNote())}</span>` : '');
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
        <div class="sl-tt" title="${esc(s.zh)}"><h3 class="sl-zh">${esc(s.name)}</h3><div class="sl-en">${esc(s.en)}${isCustom(s) ? ' <span class="sl-cus">已自訂</span>' : ''}</div></div>
        <button type="button" class="sl-gear${ST.pm === s.id ? ' on' : ''}${isCustom(s) ? ' cus' : ''}" data-g="${s.id}" aria-label="調整參數" aria-expanded="${ST.pm === s.id}" title="${esc(gearWhy(s) || '調整參數：改條件的數字，或新增條件')}"${gearWhy(s) ? ' disabled' : ''}>${GEAR}</button>
        <button type="button" class="sl-i${ST.info[s.id] ? ' on' : ''}" data-i="${s.id}" aria-expanded="${!!ST.info[s.id]}" aria-label="篩選條件">i</button>
        <a class="sl-more" href="#explore/${s.id}" aria-label="看 ${esc(s.name)} 完整名單">›</a>
      </header>
      <div class="sl-meta">${can ? `符合 <em class="sl-n">${m.length}</em> 家・${s.cat === 'tech' && !useBars(s) ? '日 K 未載入，用預設口徑' : '依成交值排序，非推薦名次'}` : '尚無資料'}</div>
      <div class="sl-rows">${can && m.length ? m.slice(0, 3).map((r, i) => rowHTML(s, r, i)).join('') + '<div class="sl-row sl-blank" aria-hidden="true"></div>'.repeat(Math.max(0, 3 - m.length))
        : `<div class="sl-none">${can ? '目前沒有符合的公司' : ''}</div>`}</div>
    </article>`;
  }
  /* ★ 第四版：卡片牆依四大面向分區 —— 每區一個區段標題（名稱＋這區在回答什麼＋幾個策略）＋該區卡片（三欄、同寬同高）。
     點晶片只留那一區；「全部」就四區依序排。某區被子標籤篩到 0 張就整區不畫（不留空標題）。 */
  function paintGrid() {
    const cats = ST.cat === 'all' ? CATS.filter((c) => c[0] !== 'all') : [CBY[ST.cat] || CATS[1]];
    $('#slGrid').dataset.one = ST.cat === 'all' ? '' : '1';   // 單一面向：分頁已寫「基本面 8」，桌機不再重複區段標題（CSS 收起，DOM 保留）
    $('#slGrid').innerHTML = cats.map(([k, en, zh, q]) => {
      const list = S_.filter((s) => s.cat === k && (!ST.tags.length || ST.tags.some((t) => s.tags.includes(t))));
      if (!list.length) return '';
      return `<section class="sl-sec" data-cat="${k}" aria-label="${esc(zh)}">
        <h3 class="sl-sech" title="${esc(q)}"><span class="sl-ici sl-c-${k}">${icon(k)}</span>${esc(zh)}
          <em class="sl-secn">${list.length} 個策略</em></h3>
        <div class="sl-grid">${list.map(cardHTML).join('')}</div></section>`;
    }).join('');
    upgrade($('#slGrid'));
  }
  /* 技術面：使用者進這個分頁才 lazy 載入日 K（tech_bars.json）；載完才畫，避免先畫舊口徑再跳成新口徑。載不到就用舊算法並標示 */
  async function ensureBars() {
    if (TS().barsState() === 'idle' || TS().barsState() === 'loading') { await TS().loadBars(App()); memo = {}; }
  }
  async function paintWall() {
    if (ST.sub === 'custom') { paintChips(); mountCombo(); return; }
    if ((ST.cat === 'tech' || ST.cat === 'all') && TS().barsState() !== 'ok' && TS().barsState() !== 'fail') {
      const g = $('#slGrid'); if (g) g.innerHTML = '<div class="sl-none sl-loading">技術面日 K 載入中…</div>';
      await ensureBars();
      if (!$('#slGrid')) return;
    }
    paintGrid(); paintChips();
  }
  /* ★ 2026-12-04 每個面向卡片牆下方的「自訂組合篩選」區塊（site/strategy_combo.js）：條件＋期間全部一起設定 */
  const comboCtx = () => ({ asof: () => ASOF, cat: () => ST.cat, App, R: () => R, logo, spark, chgCls, chgTxt, upgrade, condsOf,
    strategies: (c) => S_.filter((s) => c === 'all' || s.cat === c) });
  function mountCombo() {
    if (!window.TwCombo || !$('#slCombo')) return;
    window.TwCombo.mount(comboCtx());
  }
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
    ST.open = {}; ST.info = {}; ST.pm = null; WK.s = null;
    $$('#v-explore .sl-row.open').forEach((el) => el.classList.remove('open'));
    $$('#v-explore .sl-rbtn[aria-expanded="true"],#v-explore .sl-i.on,#v-explore .sl-gear.on').forEach((el) => { el.setAttribute('aria-expanded', 'false'); el.classList.remove('on'); });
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
    if (e.target.closest('.sl-pop-x') || (!inPop && !e.target.closest('#slPop') && !e.target.closest('.sl-rbtn,.sl-i,.sl-gear'))) closePop();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closePop(); });
  window.addEventListener('scroll', placePop, { passive: true });
  window.addEventListener('resize', placePop);
  window.addEventListener('hashchange', closePop);

  /* ---------------- 浮層：調整參數 ----------------
     沿用 openPop 的浮層（position:fixed 掛在 body 下）：卡片高度不變（Andy：「版面都要固定大小」）。
     WK＝正在編輯的草稿；每一條條件都通過 TwStrat.validate 才寫進 PRM（超出範圍的輸入擋下並在那一列提示，不套用）。
     數字輸入 300ms debounce 後重算名單與「符合 N 家」；下拉、新增、刪除、還原預設立刻重算。 */
  const WK = { s: null, conds: [] };
  const MAX_CONDS = 10;
  const optH = (opts, cur) => opts.map(([v, t]) => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${esc(t)}</option>`).join('');
  function tokenHTML(c, i) {
    const T = TS();
    if (c.t === 'f') {
      const f = T.FIELDS[c.f];
      if (f.bool) return `<span class="sl-pl">${esc(f.label)}</span><span class="sl-pfix">＝ ${f.label === '已公告法說會（會議日）' ? '有' : '是'}</span>`;
      return `<span class="sl-pl">${esc(f.label)}</span>${opSel(i, c.op)}${vInp(i, c.v, f.v)}`;
    }
    const d = T.TYPES[c.t];
    return d.tpl.map((tk) => {
      if (typeof tk === 'string') return `<span class="sl-pl">${esc(tk)}</span>`;
      if (tk.op) return opSel(i, c.op);
      if (tk.v) return vInp(i, c.v, d.v);
      if (tk.when && !tk.when(c.p)) return '';
      const q = d.params.find((x) => x.k === tk.k);
      const pre = tk.pre ? `<span class="sl-pl">${esc(tk.pre)}</span>` : '', post = tk.post ? `<span class="sl-pl">${esc(tk.post)}</span>` : '';
      if (q.kind === 'sel') return `${pre}<select class="sl-psel" data-i="${i}" data-k="${q.k}" aria-label="${esc(q.k)}">${optH(q.opts, c.p[q.k])}</select>${post}`;
      if (q.kind === 'ns') {
        const have = c.p.ns, all = [...new Set([...T.MA_STD, ...have])].sort((x, y) => x - y);
        return `<span class="sl-ns" data-i="${i}">${all.map((n) => `<button type="button" class="sl-chp${have.includes(n) ? ' on' : ''}" data-nsto="${i}" data-n="${n}" aria-pressed="${have.includes(n)}">MA${n}</button>`).join('')}`
          + `<input type="number" class="sl-pin sl-nsadd" data-nsin="${i}" min="2" max="250" step="1" placeholder="自訂" aria-label="自訂均線週期"><button type="button" class="sl-nsbtn" data-nsadd="${i}">加入</button></span>`;
      }
      return `${pre}<input type="number" class="sl-pin" inputmode="decimal" data-i="${i}" data-k="${q.k}" value="${c.p[q.k]}" min="${q.min}" max="${q.max}" step="${q.step}" aria-label="${esc(PARAM_LBL[q.k] || q.k)}">${post}`;
    }).join('');
  }
  const PARAM_LBL = { n: '週期', m1: '平滑 1', m2: '平滑 2', k: '天數', a: '短均線週期', b: '長均線週期', f: '快線週期', s: '慢線週期', g: '訊號線週期', kx: 'K 上限' };
  const opSel = (i, op) => `<select class="sl-psel sl-pop-op" data-i="${i}" data-op="1" aria-label="比較">${['>=', '<=', '>', '<'].map((o) => `<option value="${o}"${o === op ? ' selected' : ''}>${TS().OPT[o]}</option>`).join('')}</select>`;
  const vInp = (i, v, sp) => `<input type="number" class="sl-pin sl-pv" inputmode="decimal" data-i="${i}" data-v="1" value="${v}" min="${sp.min}" max="${sp.max}" step="${sp.step}" aria-label="門檻"><span class="sl-pl">${esc((sp.unit || '').trim())}</span>`;
  function paramsHTML(s) {
    const T = TS(), list = s.cat === 'tech' ? T.TECH_ORDER.map((id) => [id, T.TYPES[id].name]) : T.FIELD_ORDER[s.cat].map((id) => [id, T.FIELDS[id].label]);
    const n = WK.conds.length;
    return `<div class="sl-wt">調整參數：${esc(s.name)}${isCustom(s) ? ' <span class="sl-cus">已自訂</span>' : ''}</div>
      <p class="sl-phint">每一條都要成立才入選。數字改完 0.3 秒後自動重算；超出範圍會擋下並提示。</p>
      <div class="sl-prows" id="slPRows">${WK.conds.map((c, i) => `<div class="sl-pr" data-i="${i}"><div class="sl-pt">${tokenHTML(c, i)}</div>
        <button type="button" class="sl-pdel" data-del="${i}" aria-label="刪除這條條件" title="刪除這條條件"${n <= 1 ? ' disabled' : ''}>×</button>
        <div class="sl-perr" role="alert"></div></div>`).join('')}</div>
      <div class="sl-pfoot"><select class="sl-psel" id="slAdd" aria-label="新增條件"${n >= MAX_CONDS ? ' disabled' : ''}><option value="">＋ 新增條件</option>${list.map(([id, t]) => `<option value="${id}">${esc(t)}</option>`).join('')}</select>
        <button type="button" class="sl-prst" id="slReset"${isCustom(s) ? '' : ' disabled'}>還原預設</button>
        <span class="sl-pcnt" id="slPCnt" role="status"></span></div>
      <p class="sl-pleg">依公開資料計算的篩選結果，非推薦名次，不構成投資建議。</p>`;
  }
  function pcnt() {
    const s = WK.s, el = $('#slPCnt'); if (!s || !el) return;
    el.innerHTML = `符合 <b>${matches(s).length}</b> 家`;
  }
  function openParams(btn, id) {
    const was = ST.pm === id; closePop(); if (was) return;
    const s = SBY[id]; if (!s || gearWhy(s)) return;
    WK.s = s; WK.conds = TS().clone(condsOf(s)); ST.pm = id;
    btn.classList.add('on'); btn.setAttribute('aria-expanded', 'true');
    const p = openPop(btn, '', 'params');
    ST.pm = id; WK.s = s; btn.classList.add('on'); btn.setAttribute('aria-expanded', 'true');      // openPop 開頭的 closePop 會清掉，這裡補回
    p.addEventListener('input', onPInput); p.addEventListener('change', onPChange); p.addEventListener('click', onPClick);
    fillParams();
  }
  function fillParams() {
    const p = $('#slPop'); if (!p || !WK.s) return;
    p.innerHTML = `<button type="button" class="sl-pop-x" aria-label="關閉">×</button>${paramsHTML(WK.s)}`;
    pcnt(); placePop();
  }
  /* 檢查草稿；全部合格才寫進 PRM。回傳是否寫入 */
  function commitParams(rowErr) {
    const s = WK.s; if (!s) return false;
    let bad = false;
    WK.conds.forEach((c, i) => {
      const e = TS().validate(c), row = $(`#slPRows .sl-pr[data-i="${i}"]`); if (!row) return;
      $('.sl-perr', row).textContent = e; row.classList.toggle('bad', !!e); if (e) bad = true;
    });
    if (bad) return false;
    const wasCus = isCustom(s), def = TS().DEF[s.id];
    if (TS().same(WK.conds, def)) delete PRM.cards[s.id];
    else {
      if (!wasCus) { const c = capN(); if (c !== Infinity && nCustom() >= c) { const n = $('#slPop .sl-phint'); if (n) n.textContent = '已達目前方案可自訂的卡數上限，這張卡沒辦法再改。'; return false; } }
      PRM.cards[s.id] = TS().clone(WK.conds);
    }
    TS().save(PRM); delete memo[s.id];
    const nowCus = isCustom(s);
    if (wasCus !== nowCus) { repaintAll(); } else { paintCard(s.id); const g = $(`.sl-card[data-sid="${s.id}"] .sl-gear`); if (g) { g.classList.add('on'); g.setAttribute('aria-expanded', 'true'); POP.anchor = g; } }
    pcnt(); placePop();
    const rs = $('#slReset'); if (rs) rs.disabled = !isCustom(s);
    const hd = $('#slPop .sl-wt'); if (hd) hd.innerHTML = `調整參數：${esc(s.name)}${isCustom(s) ? ' <span class="sl-cus">已自訂</span>' : ''}`;
    return true;
  }
  /* 自訂狀態改變（變成自訂／回預設）→ 其他卡的「調整參數」鈕可能要反灰或恢復、標題列小字也要改：整面重畫並把浮層錨點接回 */
  function repaintAll() {
    paintGrid(); paintChips();
    const g = ST.pm ? $(`.sl-card[data-sid="${ST.pm}"] .sl-gear`) : null;
    if (g) { g.classList.add('on'); g.setAttribute('aria-expanded', 'true'); POP.anchor = g; }
  }
  let pTimer = 0;
  function onPInput(e) {
    const el = e.target.closest('input.sl-pin'); if (!el || el.matches('.sl-nsadd')) return;
    const c = WK.conds[+el.dataset.i]; if (!c) return;
    const v = el.value === '' ? NaN : Number(el.value);
    if (el.dataset.v) c.v = v; else c.p[el.dataset.k] = v;
    // 先即時顯示錯誤（超出範圍要擋），合格才 debounce 套用
    const row = el.closest('.sl-pr'), err = TS().validate(c);
    $('.sl-perr', row).textContent = err; row.classList.toggle('bad', !!err); el.classList.toggle('bad', !!err);
    clearTimeout(pTimer); if (!err) pTimer = setTimeout(() => commitParams(), 300);
  }
  function onPChange(e) {
    const el = e.target;
    if (el.id === 'slAdd') {
      if (!el.value || WK.conds.length >= MAX_CONDS) return;
      WK.conds.push(TS().newCond(WK.s.cat, el.value)); fillParams(); commitParams(); return;
    }
    if (el.matches('select.sl-psel')) {
      const c = WK.conds[+el.dataset.i]; if (!c) return;
      if (el.dataset.op) c.op = el.value; else c.p[el.dataset.k] = el.value;
      fillParams(); commitParams();
    }
  }
  function onPClick(e) {
    const d = e.target.closest('.sl-pdel');
    if (d && !d.disabled) { WK.conds.splice(+d.dataset.del, 1); fillParams(); commitParams(); return; }
    const t = e.target.closest('.sl-chp');
    if (t) {
      const c = WK.conds[+t.dataset.nsto], n = +t.dataset.n, a = c.p.ns, k = a.indexOf(n);
      if (k >= 0) a.splice(k, 1); else a.push(n);
      a.sort((x, y) => x - y); fillParams(); commitParams(); return;
    }
    const ad = e.target.closest('.sl-nsbtn');
    if (ad) {
      const i = +ad.dataset.nsadd, inp = $(`.sl-nsadd[data-nsin="${i}"]`), n = Number(inp.value), c = WK.conds[i];
      const row = ad.closest('.sl-pr'), err = $('.sl-perr', row);
      if (!Number.isInteger(n) || n < 2 || n > 250) { err.textContent = '均線週期要是 2 到 250 的整數'; row.classList.add('bad'); return; }
      if (c.p.ns.includes(n)) { err.textContent = '這條均線已經選了'; row.classList.add('bad'); return; }
      if (c.p.ns.length >= 6) { err.textContent = '最多選 6 條均線'; row.classList.add('bad'); return; }
      c.p.ns.push(n); c.p.ns.sort((x, y) => x - y); fillParams(); commitParams(); return;
    }
    if (e.target.closest('#slReset')) {
      const s = WK.s, was = isCustom(s); WK.conds = TS().clone(TS().DEF[s.id]);
      delete PRM.cards[s.id]; TS().save(PRM); delete memo[s.id];
      if (was) repaintAll(); else paintCard(s.id);
      const g = $(`.sl-card[data-sid="${s.id}"] .sl-gear`); if (g) { g.classList.add('on'); g.setAttribute('aria-expanded', 'true'); POP.anchor = g; }
      fillParams();
    }
  }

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
      <div class="sl-fhead"><a href="#explore/${s.cat}" class="sl-back">‹ 選股策略</a>
        <h2><span class="sl-ici sl-c-${s.cat}">${icon(s.cat)}</span>${esc(s.name)}${isCustom(s) ? ' <span class="sl-cus">已自訂</span>' : ''} <small>${esc(s.zh)}・${esc(s.en)}</small></h2></div>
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
    const ch = e.target.closest('.sl-chip'); if (ch) { closePop(); location.hash = hashOf(ch.dataset.cat, ST.sub); return; }
    const sb = e.target.closest('.sl-sb'); if (sb) { closePop(); location.hash = hashOf(ST.cat, sb.dataset.sub); return; }
    if (e.target.closest('#slTagDd')) { ST.dd = !ST.dd; paintChips(); return; }
    const tg = e.target.closest('input[data-tag]');
    if (tg) {
      const t = tg.dataset.tag; const nx = tg.checked ? [...ST.tags, t] : ST.tags.filter((x) => x !== t);
      /* 2026-10-08 權限矩陣 explore.filter：每一組不同的條件（分類＋勾選的子標籤，排序後）算一次；取消勾選回到更少條件也是一組條件，照算；全清掉不算 */
      if (nx.length && window.TwQuota && !window.TwQuota.act('explore.filter', 'filter', ST.cat + '|' + nx.slice().sort().join(','))) { tg.checked = !tg.checked; return; }
      ST.tags = nx; paintChips(); paintGrid(); return;
    }
    if (e.target.closest('.sl-ddclr')) { ST.tags = []; paintChips(); paintGrid(); return; }
    if (e.target.closest('.sl-ddok')) { ST.dd = false; paintChips(); return; }
    if (e.target.closest('#slTagMenu')) return;
    if (ST.dd) { ST.dd = false; paintChips(); }
    const gb = e.target.closest('.sl-gear'); if (gb) { openParams(gb, gb.dataset.g); return; }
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
    if (SBY[sub]) {
      ST.cat = SBY[sub].cat;
      if (ST.cat === 'tech' && TS().barsState() !== 'ok' && TS().barsState() !== 'fail') { root.innerHTML = '<div class="card"><div class="empty">技術面日 K 載入中…</div></div>'; return ensureBars().then(() => { if (seq === SHOW_SEQ && location.hash.split('/')[1] === sub) { paintFull(root, SBY[sub]); window.scrollTo(0, 0); } }); }
      paintFull(root, SBY[sub]); window.scrollTo(0, 0); return;
    }
    /* ★ 2026-10-10（Andy：「選股策略 分頁改成像 ETF 側邊欄位一樣 變成子分頁」）：#explore/<面向> 決定面向（電腦版側欄子項就是這四個網址）；
       換面向時子標籤清空（跟點頁內分頁一樣）。#explore 不帶面向：電腦版＝基本面（側欄亮基本面，畫面要一致）；手機維持原本記在記憶體的面向。 */
    const want = CBY[sub] ? sub : (document.documentElement.classList.contains('l4') ? 'all' : ST.cat);
    if (want !== ST.cat) { ST.cat = want; ST.tags = []; ST.dd = false; }
    ST.sub = CBY[sub] && sub2 === 'custom' ? 'custom' : 'sys';
    closePop(); shellWall(root); paintChips();
    if (ST.sub === 'custom') { paintWall(); } else if (ST.cat === 'tech' || ST.cat === 'all') { paintWall(); } else paintGrid();
  }
  let SHOW_SEQ = 0;
  window.TwExplore = {
    render, show, bootCheck, S: S_, SRC,
    /* 網址第二段 → 側欄要亮哪個面向（app.js route() 用）：面向本身、或完整名單頁的策略所屬面向；其餘＝基本面 */
    catOf: (sub) => (CBY[sub] ? sub : SBY[sub] ? SBY[sub].cat : 'fund'),
    /* 給 _uitest.py 對帳用：每個策略的符合清單（依成交值排序）與可用與否 */
    debug: () => ({ n: R.length, have: Object.assign({}, HAVE), cat: ST.cat, bars: TS().barsState(), custom: Object.keys(PRM.cards),
      hits: Object.fromEntries(S_.map((s) => [s.id, matches(s).map((r) => r.code)])),
      usable: Object.fromEntries(S_.map((s) => [s.id, usable(s)])) }),
  };
})();
