/* 台股資金輪動儀表板 v3 —— 前端只畫圖不運算（K 線指標除外，因為要能調參數）。
   路由：#overview / #flow / #industry / #industry/<chain> / #stock/<code> / #heatmap[/theme/<id>] / #season
   （舊的 #themes[/<id>] 2026-09-24 併進熱力圖分頁，進來會被導到 #heatmap/theme[/<id>]）
   台股慣例：紅漲綠跌。 */
(function () {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  /* ★ 2026-10-06 即時僅管理者（Andy：「所有的即時功能，只有在我這帳號才會出現，其他帳號都隱藏」，DECISIONS #326）。
     閘門在 site/livegate.js；這支檔裡的即時入口（漲跌家數「盤後／⚡ 即時」、輪動時鐘與資金分流樹的「即時」鈕、
     總覽摘要卡右上角的即時開關）開頭都問它。不是管理者 → 鈕不掛（或整列藏起來）、按了也不動作、不打任何報價端點。*/
  const liveOK = () => !!(window.TwLive && window.TwLive.canLive());   // 2026-10-08：站主或管理員（livegate.js canLive）
  const D = {};                       // 已載入的 JSON
  const charts = {};                  // ECharts 實例
  /* ★ 2026-09-25（R3 審查）：畫布上的等寬字一律用這一串，跟 CSS `--mono` 同一條退路。
     ECharts／Canvas 的字型只寫 'JetBrains Mono' 時，沒裝這個字的電腦（Windows 預設、這個容器）
     會退回瀏覽器預設的**襯線體**，座標軸數字變成細細的 Times。CSS 那邊有退路，畫布這邊沒有，
     於是同一頁 HTML 的數字是等寬黑體、圖上的數字是襯線體。改這串要跟 index.html 的 --mono 一起改。*/
  const MONO_FF = '"JetBrains Mono", "SFMono-Regular", Menlo, Consolas, monospace';
  /* 圖表色票。深色是預設值；切到明亮主題時 refreshPalette() 會就地改寫這個物件
     （所有圖表都是在 render 當下才讀它，改完重畫就會換色）。 */
  const CH = { up: '#ff4d6d', down: '#2ee59d', cyan: '#8fb2f2', violet: '#b39af0', amber: '#ffb454', lime: '#b5c65a',
    ink: '#fbfaf6', ink2: '#c8d0e2', ink3: '#9ba8c4', line: '#26385f', grid: 'rgba(255,255,255,.05)', panel: '#142142',
    /* 熱力圖 v2 的色階（refreshPalette 會從 --hm-* 重讀；這裡只是讀到之前的保底值，跟深色主題的 token 同值）*/
    card: '#142142',
    hm: ['#078353', '#066542', '#0D4A35', '#495265', '#6B1927', '#A01831', '#D31239'], hmNa: '#2A3350',
    hmV: ['#1F4E8C', '#7EA6D8', '#F0B4AC', '#E0776B', '#B3261E'], hmT: ['#26363B', '#1B5C66', '#13828D', '#27AEB3', '#6FD6CF'], hmInkDark: '#1A1F2B' };
  /* ★ 市場明細「籌碼配色」（2026-10-20 Andy：「圖表顏色需要再鮮豔豐富點」；三大法人／期貨籌碼／信用交易三頁共用，寫進 docs/style_guide.md 十九）。
     身分色只用在「誰」的圖例、直條與線；紅漲綠跌（CH.up／CH.down）只用在數字與個股長條 —— 兩套語意不混。 */
  const CHIP = { foreign: '#3F6BC4', trust: '#BF8416', dealer: '#8D6BD0', retail: '#2A9D8F', idxLight: '#14213D', idxDark: '#FBFAF6', lineW: 2 };
  window.TwChipColors = CHIP;
  /* 分類色盤。深色主題那組是螢光色，畫在近白色的面板上（供應鏈環節的小標籤、
     族群卡片、折線）對比度只有 1.5 左右，等於看不見（Andy 2026-09-16
     「切換回白色 UI 後需要更改的顏色」）。淺色主題換成同色相壓深的一組。
     ★ 切換時是**就地改寫這個陣列**（length=0 再 push），不是換一個新陣列 ——
       外面已經拿走 PALETTE 參照的地方才會跟著變。
     ★★ 2026-09-21：族群換成 tide-tw.app 的板塊之後，卡片從 28 張變成 117 張
        （83 個手寫板塊 + 33 個法定產業別自動桶 + ETF），而色盤只有 14 色 ——
        `PALETTE[gidx % 14]` 於是產生 446 對「兩個不同板塊長得一模一樣」。
        熱力圖、桑基圖、輪動時鐘都是跨產業鏈顯示的，那裡一定看得到。
        **14 → 34 色。為什麼剛好是 34：**
        - 每條產業鏈的族群索引是「連續的一段」（半導體 0–23、AI 伺服器 24–42、
          一般電子 43–60 …、法定產業別自動桶 83–116）。最長的一段是自動桶的 **34** 張，
          所以色盤只要 ≥34，任何一條鏈內部就不會有兩張卡同色。
        - `supply_chain.yaml` 現在有 **34** 個環節（color_idx 0–33），34 色剛好讓
          剖析圖的每個環節各有一色，不再兩個環節共用一個顏色。
        - 再往上加沒有意義：新色與既有色的 CIEDE2000 下限訂在 **10**
          （對照組：Tableau 20 的下限 9.1、Kelly 22 色的 10.0 —— 這是公認做得到的極限附近），
          超過 34 色就一定得把某兩色壓到「看起來一樣」，那跟同色對使用者沒有差別。
        新增的 20 色**大多刻意壓低彩度**：既有 14 色配在「人工校訂的產業鏈」上，
        新色多半落在法定產業別自動桶，讓主線亮、雜項退後，畫面才有重點。
        另外三條硬性條件，改這一段之前先量過再改：
        ① 每個新色與 --rise／--fall 的 ΔE ≥18（鎖定區最差只有 5.7），
           不會被讀成「這個板塊在漲／在跌」；
        ② 深色對 --chartbg 的對比 ≥7.2、淺色對白底 ≥4.30
           —— 都不低於鎖定區自己最弱的那一個（深 5.75、淺 4.25）；
        ③ 索引相鄰的兩色 ΔE ≥34（卡片在格線裡是相鄰的，那裡最容易看錯）。
        量測腳本的作法：CIEDE2000 ＋ 依 L.init() 重現 gidx／color_idx 的配色順序。*/
  const PALETTE_DARK = [
    /* 0–7：⑤C 主色盤（2026-11-10，Andy 選 LOGO ⑤C）。藍、金、青綠、紫、天藍、橄欖、粉紫、灰藍，彼此明度錯開；刻意不含紅與銅紅（紅漲綠跌、強調色都不是資料色）。8–33：依序取離前面所有色最遠者、彩度壓低（主線亮、雜項退後）。對 #142142 對比 ≥4.9，與漲跌色 ΔE ≥18。依據 docs/brand/theme_5c.md 第四節。舊 34 色（含鎖定區 14 色）整組替換：索引沒變，只是同一個板塊換成新色。 */
    '#7fa2e8', '#e2b04a', '#b8946a', '#b39af0', '#6ec0e6', '#b5c65a', '#d98cb8',
    '#a3adba', '#f3d47f', '#0099e0', '#99a14b', '#eeb1fe', '#a88e3d', '#c086d0',
    '#c1b778', '#9c89ae', '#1eeef3', '#e6b3c9', '#039fb6', '#fcc4be', '#609b90',
    '#feaf78', '#49c1c5', '#cfa18d', '#a9e6fc', '#ffd4b9', '#8290b6', '#eddbb3',
    '#b1b3dc', '#95a079', '#e9d5fd', '#c0cba3', '#bad3fb', '#a7e9e3'
  ];
  const PALETTE_LIGHT = [
    /* 同上，淺色版：對 #FBFAF6 對比 ≥4.3。 */
    '#2b4c8c', '#9e6d0c', '#8c6a4a', '#7a4fb0', '#2a78ac', '#6e7d18', '#a5527f',
    '#6a7686', '#715c05', '#8a67b3', '#6b652a', '#534b95', '#89753c', '#685eaa',
    '#545733', '#a15899', '#79734d', '#5c6dbb', '#81632f', '#674e84', '#665232',
    '#82598d', '#0f5e66', '#9c6971', '#387b89', '#7b4c5a', '#2d5f7a', '#7d4068',
    '#4b6587', '#89617a', '#637296', '#654c6b', '#756d92', '#53577b'
  ];
  const PALETTE = PALETTE_DARK.slice();

  // ---------------------------------------------------------------- 工具
  const _nf = {};
  const nfOf = (d) => _nf[d] || (_nf[d] = new Intl.NumberFormat('zh-TW', { minimumFractionDigits: d, maximumFractionDigits: d }));
  const fmt = {
    /* ★ 2026-09-25 效能（perf-2）：`toLocaleString(…, 選項)` 每呼叫一次就在底層新建一個 Intl 格式器（首次開總覽 4 倍降速量到 147ms）。
       同一個小數位數共用一個 Intl.NumberFormat，輸出一字不差（toLocaleString 內部就是用同樣的參數建它）。*/
    n(v, d = 2) { if (v === null || v === undefined || Number.isNaN(v)) return '—'; return nfOf(d).format(Number(v)); },
    i(v) { if (v === null || v === undefined) return '—'; return Math.round(v).toLocaleString('zh-TW'); },
    /* ★ 2026-09-24：先四捨五入到顯示位數、再決定正負號。
       以前用原始值判斷，-0.04 會顯示成「-0.0%」（toFixed 保留負號），+0.04 顯示「+0.0%」——
       畫面上是 0 卻帶著方向。捨入後等於 0 的一律顯示「0.0%」、不帶正負號（-0 也在這裡歸零）。*/
    pct(v, d = 1) { if (v === null || v === undefined || Number.isNaN(Number(v))) return '—'; const r = Number(Number(v).toFixed(d)); const z = r === 0 ? 0 : r; return (z > 0 ? '+' : '') + z.toFixed(d) + '%'; },
    yi(v) { if (v === null || v === undefined) return '—'; const a = Math.abs(v); if (a >= 1e8) return (v / 1e8).toFixed(a >= 1e10 ? 0 : 1) + ' 億'; if (a >= 1e4) return (v / 1e4).toFixed(0) + ' 萬'; return fmt.i(v); },
    lot(v) { if (v === null || v === undefined) return '—'; const a = Math.abs(v); if (a >= 1e4) return (v / 1e4).toFixed(1) + ' 萬張'; return fmt.i(v) + ' 張'; },
    cls(v) { return v > 0 ? 'up' : v < 0 ? 'down' : 'flat'; },
    esc(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); },
    /* ★ 2026-10-03（DECISIONS #300，Andy：「TPEX 就是上櫃，改成上櫃」）：交易所代號 → 畫面上的中文。
       資料欄位（stocks.json／個股 JSON 的 market）仍是 TWSE／TPEX，**只在給人看的地方翻成中文**，
       內部比對（篩選、報價代號、udMktOf）一律照舊用代號。
       不分大小寫：以前篩選鈕那一行寫成 'TPEx'（大小寫對不上資料裡的 'TPEX'），翻譯落空，畫面才會看到英文「TPEX」。
       認不得的代號（日後若出現興櫃）原樣顯示，不要默默吞掉。*/
    mkt(m) { const k = String(m ?? '').toUpperCase(); return k === 'TWSE' || k === 'TSE' ? '上市' : k === 'TPEX' || k === 'OTC' ? '上櫃' : String(m ?? ''); },
  };
  const upDown = (v) => (v > 0 ? CH.up : v < 0 ? CH.down : CH.ink3);
  // #rrggbb + 透明度 → rgba()：色票只寫一份，要半透明時就地調
  const hexA = (hex, a) => {
    const h = String(hex || '').replace('#', '');
    const n = h.length === 3 ? h.split('').map(c => c + c).join('') : h;
    const v = parseInt(n || '888888', 16);
    return `rgba(${(v >> 16) & 255},${(v >> 8) & 255},${v & 255},${a})`;
  };
  /* 兩個 #rrggbb 之間線性插值（t=0 回 a、t=1 回 b）。
     輪動時鐘的「越外圈顏色越深」用它：把族群色往面板底色調淡＝靠近圓心，
     整條混色只用色票、不寫死任何色碼，所以淺色主題切過去一樣成立。*/
  const mixHex = (a, b, t) => {
    const un = (h) => { const x = String(h || '').replace('#', '');
      const y = x.length === 3 ? x.split('').map(c => c + c).join('') : x;
      const v = parseInt(y || '888888', 16);
      return [(v >> 16) & 255, (v >> 8) & 255, v & 255]; };
    const A = un(a), B = un(b), u = Math.max(0, Math.min(1, t));
    const c = A.map((x, i) => Math.round(x + (B[i] - x) * u));
    return '#' + c.map(x => x.toString(16).padStart(2, '0')).join('');
  };

  /* 紅漲綠跌的連續色。
     2026-09-18（Andy 圖13）：以前紅綠是寫死的深色主題霓虹值，而且透明度一路拉到 0.95，
     在淺色主題的白底上變成「很濃的紅塊配白字」，字幾乎讀不到。
     改成①顏色讀 CH.up/CH.down（切主題時 refreshPalette 會就地換掉）
     ②淺色主題的透明度上限壓到 0.62 —— 白底上是淡色塊，配深色字才讀得到（見 treeSkin）。*/
  const chgColor = (v, cap = 3) => {
    const lt = theme() === 'light';
    if (v === null || v === undefined) return lt ? hexA(CH.ink3, .18) : '#334155';
    const t = Math.max(-1, Math.min(1, v / cap));
    const lo = lt ? .15 : .25, hi = lt ? .62 : .95;
    return hexA(t >= 0 ? CH.up : CH.down, lo + (hi - lo) * Math.abs(t));
  };
  /* 熱力（0-100）→ 顏色。題材熱力圖用，同樣不准寫死色碼。*/
  const heatColor = (h) => {
    const lt = theme() === 'light';
    if (h >= 75) return hexA(CH.up, lt ? .62 : .85);
    if (h >= 60) return hexA(CH.up, lt ? .42 : .72);
    if (h >= 45) return hexA(CH.violet, lt ? .38 : .70);
    if (h >= 30) return hexA(CH.cyan, lt ? .34 : .55);
    return hexA(CH.ink3, lt ? .24 : .50);
  };
  /* 三張 treemap（產業板塊 #indTree、總覽熱力圖、題材熱力圖）共用的「殼」。
     ★ ECharts 的 treemap 是用 itemStyle.borderColor 當整片底色的（方塊間的縫就是它），
       以前三處都寫死 '#0a1326'，所以淺色主題切過去整張圖還是黑底 —— Andy 圖13 講的就是這個。
     標籤色也一起收在這裡：淺色主題底下方塊是淡色，白字會消失，要改用深色字。*/
  const treeSkin = () => {
    const lt = theme() === 'light';
    return {
      border: CH.panel,
      label: { color: lt ? CH.ink : '#fff', textShadowColor: lt ? 'rgba(255,255,255,.75)' : '#000', textShadowBlur: lt ? 3 : 4 },
      upper: { color: lt ? CH.ink2 : '#c8d0e2', backgroundColor: lt ? 'rgba(40,35,25,.06)' : 'rgba(0,0,0,.25)' },   // 淺色暖化（v2 第 3 批）
    };
  };

  /* ================================================================ 熱力圖 v2（2026-09-24）
     規格：docs/design_system_v2.md §3.1。三張 treemap（總覽 #heat、熱力圖頁 #indTree、題材 #themeMap）共用。
     Andy：「包含他的熱力圖 明顯好看很多，幫我優化圖表」。從他給的參考截圖量到、並改成我們自己的做法的四件事：
       ① **離散 7 格色階**取代連續透明度 —— 連續色讀不出「這格是哪一級」，7 格配圖例一眼就對得上。
          小漲小跌最暗、大漲大跌最亮、0 是中性灰；色相跟 --rise／--fall 同一個（不是抄對方的色）。
       ② 方塊之間 **2px** 間隙（產業鏈之間 6px），間隙色＝卡片底，看起來是「白縫」而不是黑框。
       ③ 方塊圓角 3px。
       ④ 標籤分三級：放得下「名稱＋數值」才寫兩行、只放得下名稱就只寫名稱（必要時截斷成「前 N 字…」）、
          再小就**什麼都不寫** —— 以前會截成「M +」「AI -0」這種看不懂的殘字。
          不寫字的方塊資訊沒有消失：滑上去有提示框、圖下方的連結列照樣列出前 14 名。
     顏色一律讀 CSS token（--hm-*），**不准寫死**；切主題時 refreshPalette() 會重讀。*/
  const HM_KIND = {
    // 邊界定義照規格寫（不准就近湊）：v<-3｜-3≤v<-1｜-1≤v<0｜四捨五入到 2 位＝0｜0<v≤1｜1<v≤3｜v>3
    chg: { title: '漲跌幅 (%)', edges: [-3, -1, 0, 1, 3], cells: ['<-3', '-3~-1', '-1~0', '0', '0~1', '1~3', '>3'] },
    // 總覽那張的顏色是資金流向 pp（5 日 vs 20 日佔比）。門檻＝原本「×3、cap 3」換算回來，色的飽和點不變。
    flow: { title: '資金流向 (pp)', edges: [-1, -0.33, 0, 0.33, 1], cells: ['<-1', '-1~-0.33', '-0.33~0', '0', '0~0.33', '0.33~1', '>1'] },
    // 題材熱度 0～100：不用紅綠（紅在這個站是「漲」，熱度不是漲跌），改 5 格單一色相。切點跟舊的 heatColor 一樣。
    // heat＝深藍→淺藍→淺紅→深紅（藍＝冷、紅＝熱）。heatT 是舊的湖水藍，2026-09-25 起前端不再提供，
    // 定義留著只是讓 hmBin／hmColor 碰到舊存的 'heatT' 不會出錯。
    heat: { title: '熱度', edges: [30, 45, 60, 75], cells: ['<30', '30~45', '45~60', '60~75', '≥75'] },
    heatT: { title: '熱度', edges: [30, 45, 60, 75], cells: ['<30', '30~45', '45~60', '60~75', '≥75'] },
  };
  /* 值 → 第幾格（-1＝無資料）。7 格那兩種回 0～6、熱度回 0～4。*/
  const hmBin = (v, kind) => {
    if (v === null || v === undefined || !Number.isFinite(+v)) return -1;
    v = +v;
    const e = HM_KIND[kind].edges;
    if (kind === 'heat' || kind === 'heatT') return v < e[0] ? 0 : v < e[1] ? 1 : v < e[2] ? 2 : v < e[3] ? 3 : 4;
    if (Math.round(v * 100) / 100 === 0) return 3;
    if (v < e[0]) return 0; if (v < e[1]) return 1; if (v < 0) return 2;
    if (v <= e[3]) return 4; if (v <= e[4]) return 5; return 6;
  };
  const hmColor = (bin, kind) => (bin < 0 ? CH.hmNa : (kind === 'heat' ? CH.hmV : kind === 'heatT' ? CH.hmT : CH.hm)[bin]);
  /* 熱度那兩組最亮的兩格（第 4、5 格）太亮，白字不到 4.5:1，改深字。*/
  const hmDarkInk = (bin, kind) => (kind === 'heat' && bin >= 1 && bin <= 3) || (kind === 'heatT' && bin >= 3);   // 淺藍／淺紅三格配深字
  const hmCount = (kind) => HM_KIND[kind].cells.length;
  /* 方塊的一格資料：顏色、第幾格、圖例聚焦時的透明度。`focus`＝圖例被點中的那一格（null＝沒有聚焦）。
     無資料的格子底色是淺灰（淺色主題）／深藍灰（深色），字色跟著換，不然白字會看不見。*/
  const hmItem = (bin, kind, focus) => {
    const dim = focus != null && focus !== bin;
    const na = bin < 0;
    return { bin, itemStyle: { color: hmColor(bin, kind), opacity: dim ? 0.25 : 1 },
      label: { color: dim ? CH.ink3 : (na ? (theme() === 'light' ? CH.ink : CH.ink2) : hmDarkInk(bin, kind) ? CH.hmInkDark : '#fff') } };
  };
  /* treemap 的殼：間隙 2／6、圓角 3、間隙色＝卡片底。`nested`＝有產業鏈分組那一層。
     ⚠ ECharts 的 treemap 用「父節點的 borderColor」當間隙的顏色 —— 所以這裡的 borderColor 就是「縫」的顏色。*/
  const hmSeries = (nested, upperH) => {
    const gapC = CH.card;
    const leaf = { itemStyle: { borderWidth: 0, gapWidth: 0, borderRadius: 3, borderColor: gapC } };
    // 動效上限 240ms（全站那條規矩；chart() 的預設是 500）；使用者要求減少動態就整個關掉
    let reduce = false; try { reduce = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { /* 舊瀏覽器 */ }
    return {
      /* 今日時間軸播放中（Andy 10-30「即時的播放要跟原來一樣絲滑」）：補間時間＝一格的間隔、等速，一格接著一格，色塊面積與顏色漸變不跳 */
      animation: !reduce, animationDuration: 240,
      animationDurationUpdate: (window.Tape && Tape.playing) ? Tape.stepMs : 240, animationEasingUpdate: (window.Tape && Tape.playing) ? 'linear' : 'cubicInOut',
      itemStyle: { borderWidth: 0, gapWidth: 2, borderColor: gapC, borderRadius: 3 },
      label: { show: true, fontSize: 12, fontWeight: 700, lineHeight: 16, color: '#fff', textShadowBlur: 0,
        overflow: 'truncate', ellipsis: '…', fontFamily: 'Noto Sans TC, JetBrains Mono, sans-serif' },
      /* 產業鏈的分組小標：高 22、12px 粗體 --ink-2、底色＝卡片底（不再是半透明黑條），跟 6px 間隙連成一片。
         ⚠ formatter 一定要自己寫：沒寫的話 upperLabel 會沿用 label 的 formatter（那支只認葉子），小標就變成空白。*/
      upperLabel: { show: !!nested, height: upperH || 22, fontSize: 12, fontWeight: 700, color: CH.ink2,
        backgroundColor: 'transparent', textShadowBlur: 0, formatter: (p) => p.name, overflow: 'truncate', ellipsis: '…' },
      levels: nested
        // 根節點（第 0 層）不要小標：它沒有名字，留著只會在最上面多一條 22px 的空白
        ? [{ itemStyle: { borderWidth: 0, gapWidth: 6, borderColor: gapC }, upperLabel: { show: false } },
          { itemStyle: { borderWidth: 0, gapWidth: 2, borderColor: gapC, borderRadius: 0 } }, leaf]
        : [{ itemStyle: { borderWidth: 0, gapWidth: 2, borderColor: gapC } }, leaf],
    };
  };
  /* ---- 標籤分三級（兩段式）----
     ECharts 的 label.formatter 拿不到方塊尺寸，所以：先 setOption 一次 → 讀每一格排好的 {width,height}
     → 算好每格要寫幾行 → 第二次 setOption 把新的 formatter 寫回去（跟輪動時鐘的標籤避讓同一個做法）。
     字寬用 canvas measureText 量，不用「字數 × 12」估（中英數混排差很多）。*/
  /* ★ 2026-09-24 效能：以前每量一次字都重設一次 ctx.font（瀏覽器每次都要重新解析字型字串），而且同一個名字每次重畫都重量。
     熱力圖一次要量上百格（放不下時還要逐字截短再量），R6 量到自身時間 102ms（4 倍降速 508ms）。
     改成：字級沒變就不重設 font；量過的「字級＋字串」記起來（上限 4000 筆，滿了整包清掉重來）。量法完全一樣，數字一模一樣。*/
  let _hmCtx = null, _hmFs = 0;
  const _hmW = new Map();
  const hmTextW = (s, fs) => {
    const str = String(s), key = fs + '|' + str;
    const hit = _hmW.get(key); if (hit !== undefined) return hit;
    if (!_hmCtx) { try { _hmCtx = document.createElement('canvas').getContext('2d'); } catch (e) { _hmCtx = null; } }
    if (!_hmCtx) return str.length * fs;
    if (_hmFs !== fs) { _hmCtx.font = `700 ${fs}px Noto Sans TC, JetBrains Mono, sans-serif`; _hmFs = fs; }
    const w = _hmCtx.measureText(str).width;
    if (_hmW.size > 4000) _hmW.clear();
    _hmW.set(key, w);
    return w;
  };
  const hmKey = (d) => (d ? (d.gid || d.id || d.cid || d.name) : '');
  /* 規則（規格 §3.1-5）：
       寬 ≥ 名稱與數值中較寬者 + 16 **且** 高 ≥ 44 → 兩行（名稱／數值）
       寬 ≥ 48 **且** 高 ≥ 24 → 只有名稱；放不下就截成「前 N 字…」
         N ≥ max(2, 名稱字數的一半)，達不到就不寫 —— 2026-09-24 審查 R4：「石化與塑膠產業」截成「石化…」、
         「基礎建設與能源」截成「基礎建…」都是殘字，看不出是哪一塊，不如留白讓滑鼠提示講。
       更小 → 不寫 */
  function hmLayoutLabels(c, valueOf) {
    if (!c || c.isDisposed()) return {};
    const sm = c.getModel().getSeriesByIndex(0); if (!sm) return {};
    /* ★ 2026-10-08（Andy：「熱力圖至少要一點文字在上面」）：手機（≤640）字級 10px、門檻放寬（寬 ≥ 36、高 ≥ 20 就寫名稱），
       名稱太長先用短名（拿掉括號與空白後面那段：「高速交換器 800G / 1.6T」→「高速交換器」），再不行才截字（至少 2 字）。桌機規矩不動。 */
    const mob = (window.innerWidth || 1440) <= 640;
    const tree = sm.getData().tree; const fs = mob ? 10 : 12;
    const out = {};
    tree.root.eachNode(n => {
      if (n.children && n.children.length) return;
      const l = n.getLayout(); if (!l || !l.isInView) return;
      const raw = n.getModel().option || {};
      const full = String(n.name || ''), val = valueOf(raw);
      const name = mob ? (full.replace(/[（(].*$/, '').split(/\s+/)[0] || full) : full;
      const w = l.width, h = l.height;
      const nw = hmTextW(name, fs), vw = val ? hmTextW(val, fs) : 0;
      let text = '', mode = 0;
      /* ★ 2026-09-25（審查 R4：「HBM 高頻寬記憶體」117×220、「光學鏡頭」這種中型方塊高度夠，卻只寫名字，
         漲跌要滑過才看得到）：以前「兩行」的條件是**整個名字**放得下；名字一長就退成只寫名稱。
         改成：高 ≥ 44 且數值放得下時，名稱照「只寫名稱」同一套規矩截短（至少留一半的字），再接數值那一行。*/
      const PADW = mob ? 6 : 12;
      const trunc = () => {
        if (nw + PADW <= w) return name;
        const chars = Array.from(name);
        const kMin = mob ? 2 : Math.max(2, Math.ceil(chars.length / 2));
        for (let k = chars.length - 1; k >= kMin; k--) {
          const t = chars.slice(0, k).join('') + '…';
          if (hmTextW(t, fs) + PADW <= w) return t;
        }
        return '';
      };
      const H2 = mob ? 30 : 44, WMIN = mob ? 36 : 48, HMIN = mob ? 20 : 24;
      if (val && w >= Math.max(nw, vw) + PADW + 4 && h >= H2) { text = name + '\n' + val; mode = 2; }
      else if (val && w >= WMIN && h >= H2 && vw + PADW + 4 <= w && trunc()) { text = trunc() + '\n' + val; mode = 2; }
      else if (w >= WMIN && h >= HMIN) {
        if (nw + PADW <= w) { text = name; mode = 1; }
        else {
          const chars = Array.from(name);
          const kMin = mob ? 2 : Math.max(2, Math.ceil(chars.length / 2));
          for (let k = chars.length - 1; k >= kMin; k--) {
            const t = chars.slice(0, k).join('') + '…';
            if (hmTextW(t, fs) + PADW <= w) { text = t; mode = 1; break; }
          }
        }
      }
      out[hmKey(raw)] = { mode, text, w: Math.round(w), h: Math.round(h) };
    });
    return out;
  }
  /* 畫完後補上標籤；尺寸變了（視窗縮放、滾輪放大、放大罩）再算一次。
     `finished` 會在每一次重畫之後觸發，所以用「尺寸簽名」擋掉重複計算，不然會無限迴圈。*/
  function hmRelabel(c, valueOf) {
    if (!c) return;
    const el = c.getDom();
    const apply = () => {
      if (c.isDisposed()) return;
      el._hmLab = hmLayoutLabels(c, valueOf);
      el._hmSig = c.getWidth() + 'x' + c.getHeight();
      const lab = el._hmLab;
      /* 產業鏈小標（upperLabel）同一套：以前交給 ECharts 自己截，窄欄裡會變成「基礎建…」「傳產與…」。
         現在量過寬度再決定：放得下全名就全名；放不下先退成「與」前面那一段（基礎建設與能源 → 基礎建設，
         仍然看得出是哪一條鏈）；再不行才照葉子的規矩截（至少留一半的字），連那樣都放不下就不寫。*/
      const up = {};
      const sm = c.getModel().getSeriesByIndex(0);
      if (sm) sm.getData().tree.root.eachNode(n => {
        if (!n.depth || !(n.children && n.children.length)) return;
        const l = n.getLayout(); if (!l) return;
        const name = String(n.name || ''), w = l.width - 10;
        const fit = (t) => hmTextW(t, 12) <= w;
        let t = '';
        if (fit(name)) t = name;
        else if (name.includes('與') && fit(name.split('與')[0])) t = name.split('與')[0];
        else {
          const ch = Array.from(name);
          for (let k = ch.length - 1; k >= Math.max(2, Math.ceil(ch.length / 2)); k--) {
            if (fit(ch.slice(0, k).join('') + '…')) { t = ch.slice(0, k).join('') + '…'; break; }
          }
        }
        up[name] = t;
      });
      el._hmUp = up;
      const mobL = (window.innerWidth || 1440) <= 640;
      c.setOption({ series: [{ label: Object.assign({ formatter: (p) => { const m = lab[hmKey(p.data)]; return m ? m.text : ''; } }, mobL ? { fontSize: 10, lineHeight: 12 } : {}),
        upperLabel: { formatter: (p) => (p.name in up ? up[p.name] : p.name) } }] });
    };
    /* ★ 2026-09-24 效能：第二段（寫回標籤）挪到下一幀開頭（requestAnimationFrame）。
       rAF 在瀏覽器畫出下一幀**之前**執行，所以畫面上不會先閃一張沒字的熱力圖；
       但它是另一個任務 —— 首次開總覽時「畫熱力圖」這一大塊從一個長任務拆成兩個，中間瀏覽器能喘口氣處理點擊與捲動。*/
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(apply); else apply();
    if (!el._hmFin) {
      el._hmFin = true;
      c.on('finished', () => {
        if (c.isDisposed() || !el._hmRe) return;
        const sig = c.getWidth() + 'x' + c.getHeight();
        if (sig !== el._hmSig) el._hmRe();
      });
    }
    el._hmRe = apply;
  }
  /* 提示框（規格 §3.1-7）：標題 13px 半粗＋所屬 12px；每一列「色點 名稱 …… 值」，值靠右、等寬數字。*/
  function hmTip(title, sub, rows, foot) {
    const row = (r) => `<div style="display:flex;align-items:center;gap:8px;margin-top:6px;font-size:12px;color:${CH.ink3}">`
      + `<span style="width:6px;height:6px;border-radius:50%;background:${r.dot || CH.ink3};flex:none"></span><span>${r.k}</span>`
      + `<span style="margin-left:auto;padding-left:14px;font-size:13px;color:${r.c || CH.ink};font-variant-numeric:tabular-nums;white-space:nowrap">${r.v}</span></div>`;
    return `<div style="min-width:180px;line-height:1.35"><div style="font-size:13px;font-weight:600;color:${CH.ink}">${fmt.esc(title)}`
      + `${sub ? ` <span style="font-size:12px;font-weight:400;color:${CH.ink3}">${fmt.esc(sub)}</span>` : ''}</div>`
      + rows.map(row).join('')
      + (foot ? `<div style="margin-top:8px;font-size:12px;color:${CH.ink3}">${foot}</div>` : '') + '</div>';
  }
  // transitionDuration 0：ECharts 預設 0.4 秒淡入淡出，途中的提示框是半透明的，會跟後面方塊的字疊在一起（Andy 2026-09-24 截圖）
  const hmTipOpt = () => ({ ...tip, padding: [12, 14], transitionDuration: 0 });
  /* 圖例（規格 §3.1-6）：圖的右下、圖底往下 16px；左邊標題、右邊一條膠囊，每格是一級。
     點一格 → 只亮這一級的方塊（其他退到 25%）；再點一次還原。`onFocus(bin|null)` 由呼叫端重畫。
     掛在 .zwrap 外面（跟 linkRow 同一個理由：放大時不會跟著被裁掉），而且排在連結列前面。*/
  function hmLegend(afterId, kind, focus, onFocus) {
    const el = document.getElementById(afterId); if (!el) return null;
    const at = el.closest('.zwrap') || el;
    let lg = at.nextElementSibling;
    if (!lg || !lg.classList.contains('hmlegend')) {
      lg = document.createElement('div'); lg.className = 'hmlegend'; lg.id = afterId + 'Legend';
      at.parentNode.insertBefore(lg, at.nextSibling);
    }
    const K = HM_KIND[kind];
    lg.dataset.kind = kind;
    lg.classList.toggle('focus', focus != null);
    lg.innerHTML = `<span class="hmttl">${K.title}</span>`
      + `<span class="hmbar" role="group" aria-label="${K.title} 圖例">`
      + K.cells.map((t, i) => `<button type="button" class="hmcell${focus === i ? ' on' : ''}${hmDarkInk(i, kind) ? ' dk' : ''}" data-bin="${i}" style="--c:${hmColor(i, kind)}"`
        + ` aria-pressed="${focus === i}" title="${K.title} ${t}">${t}</button>`).join('')
      + '</span>';
    $$('.hmcell', lg).forEach(b => b.onclick = () => { const i = +b.dataset.bin; onFocus(focus === i ? null : i); });
    return lg;
  }
  /* ★ 2026-10-06（Andy：「這類資訊一律拿掉」）：卡片標題列的日期膠囊（hmDate）整支拿掉。
     資料新鮮度只看全站的資料狀態／版號徽章與頁首時間（DECISIONS #329、docs/date_chip_audit_1006.md）。*/
  /* 出處小圖示（2026-10-06 廢話普查，Andy：「出處：公開資訊觀測站…」這種整行出處讀者看了沒意義）：
     出處不佔正文，改成段落標題旁的小 ⓘ，滑過（手機長按／聚焦）才顯示「出處＋資料日期」。
     全站共用一支（App.srcInfo／window.srcInfo），樣式 .srcinfo 在 index.html。*/
  const srcInfo = (src, date) => (src || date)
    ? `<span class="srcinfo" tabindex="0" role="note" aria-label="出處" title="${fmt.esc([src ? '出處：' + src : '', date ? '資料日期：' + date : ''].filter(Boolean).join('\n'))}">ⓘ</span>` : '';
  window.srcInfo = srcInfo;
  const hmLS = (k, d) => { try { return localStorage.getItem(k) || d; } catch (e) { return d; } };
  const hmLSset = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* 私密視窗：只影響記不記得 */ } };
  /* ★ 2026-09-24 效能（R6 審查 2.5 節）：
     ① **同一份檔同時被要兩次只抓一次**：以前 load() 要等抓完才把結果寫進 D，同時進來的第二個呼叫看不到，
        於是 index_ohlc（329KB）每次開總覽都抓兩次（market3.js 兩處同時要）；帶 fallback 的呼叫（opt）更是**每次都重抓**，
        sankey_daily 在總覽抓一次、進資金流向又抓一次。現在「抓成功過」就直接回快取，「正在抓」就共用同一個 promise。
        抓失敗的照舊可以重試（不記成功）。
     ② **網址已經帶版本鍵（?v=generated_at）就讓瀏覽器快取**：以前一律 `cache:'no-store'`，每按一次重新整理都整包重抓
        （總覽 18 個請求、5.1MB 原始／1.06MB gzip）。版本鍵在每次部署都會換（build_payload 每次都重寫 meta），
        所以新資料一定是新網址、舊快取不可能被拿來冒充新資料。
        ⚠ meta.json 本身（還沒有版本鍵的時候）照舊 no-store —— 版本鍵就是從它來的，它一舊全部都舊。*/
  /* ★ 2026-10-04 晚（Andy 21:20：「若是有最後一筆數據，就把它存起來，隔天有新的再覆蓋，這樣以後打開就能直接貼上，
     不用一直取得數據，所有的數據都需要 Follow 這方法」）：全站「先貼上次存的、背景再更新」（stale-while-revalidate）。
     · 存在哪：IndexedDB（tw-snap／f），一份檔一筆 {name, ver（meta.generated_at）, savedAt, used, size, data}。
       不用 sw.js 的 Cache Storage —— sw.js 刻意不快取 data/**（見它開頭那條規則），改那裡會動到「新部署一定拿到新檔」的保證。
     · 怎麼用：load() 同時發兩件事 —— 讀存檔、抓網路。網路先到就照舊；存檔先到就先回存檔給呼叫端畫，
       頁首掛「這是上次存的資料（日期 時間），更新中…」，網路回來：內容一樣 → 只拿掉標示；不一樣 → 覆蓋存檔、
       等這一輪所有背景抓取都結束後重畫**目前這一頁一次**（不是每份檔重畫一次；大盤三張圖不重掛，見 renderOverview）。
     · 網路那一支一律等「新的 meta」拿到版本鍵才發（meta 本身也可以先貼存檔），所以舊存檔不可能讓我們去抓舊網址。
     · 上限 50MB，超過依最久未用（used）淘汰；SNAP_SCHEMA 換掉＝整批作廢（存檔格式或 payload 口徑大改時改這個字串）。
     · 私密視窗／IndexedDB 打不開／任何錯誤 → 當作沒有存檔，走原流程，不報錯。
     · 盤中即時（live.js、market3 的 Worker）不走這裡，照舊即時。*/
  const SNAP_SCHEMA = 'snap1', SNAP_MAX = 50 * 1024 * 1024;
  const Snap = (() => {
    let dbp = null;
    const open = () => dbp || (dbp = new Promise((res) => {
      try {
        /* 自動化驗收（navigator.webdriver）預設不用存檔：_uitest 很多段落是攔截 data/*.json 換成假資料來驗口徑，
           存檔先到會讓那些段落驗到上一段的資料。要驗存檔本身的段落設 window.__TW_SNAP__ = 1 打開。*/
        if (!window.indexedDB || /[?&]nosnap=1(&|$)/.test(location.search) || (navigator.webdriver && !window.__TW_SNAP__)) return res(null);
        const rq = indexedDB.open('tw-snap', 1);
        rq.onupgradeneeded = () => { try { rq.result.createObjectStore('f', { keyPath: 'name' }); } catch (e) { /* 已存在 */ } };
        rq.onsuccess = () => res(rq.result); rq.onerror = () => res(null); rq.onblocked = () => res(null);
        setTimeout(() => res(null), 1500);
      } catch (e) { res(null); }
    }));
    const tx = async (mode, fn) => { const db = await open(); if (!db) return null;
      return new Promise((res) => { try { const t = db.transaction('f', mode); const st = t.objectStore('f');
        const r = fn(st); t.oncomplete = () => res(r && 'result' in r ? r.result : true); t.onerror = t.onabort = () => res(null);
      } catch (e) { res(null); } }); };
    return {
      /* data-gw：付費檔一律不留存檔（登出、降級或共用電腦之後不能還看得到），之前存過的也刪掉 */
      drop: (name) => tx('readwrite', st => st.delete(name)),
      get: async (name) => { const r = await tx('readonly', st => st.get(name));
        return r && r.schema === SNAP_SCHEMA ? r : null; },
      put: async (name, ver, data, size) => {
        await tx('readwrite', st => st.put({ name, schema: SNAP_SCHEMA, ver, savedAt: Date.now(), used: Date.now(), size, data }));
        // 容量：總和超過上限就從最久沒用的開始刪；schema 不同的一律刪
        const all = await tx('readonly', st => st.getAll()); if (!all) return;
        let tot = 0; const keep = [];
        all.forEach(r => { if (r.schema !== SNAP_SCHEMA) tx('readwrite', st => st.delete(r.name)); else { tot += r.size || 0; keep.push(r); } });
        keep.sort((x, y) => (x.used || 0) - (y.used || 0));
        while (tot > SNAP_MAX && keep.length > 1) { const r = keep.shift(); tot -= r.size || 0; if (r.name !== name) await tx('readwrite', st => st.delete(r.name)); }
      },
    };
  })();
  const STALE = {};            // name → 存檔時間（ms）：目前畫面上這份是存檔、網路版還沒回來
  let _swrChanged = new Set(), _swrPass = false, _swrDefer = false;
  function staleTag() {
    const ks = Object.keys(STALE);
    let el = document.getElementById('staleTag');
    // ★ 2026-10-07 Andy：「這不要對使用者顯示出來，除了我」→ 只給擁有者帳號看（owner 旗標由 Worker 判定）
    const A = window.TwAccount, u = A && A.user && A.user();
    if (!ks.length || !(u && u.owner)) { if (el) el.remove(); return; }
    const t = Math.min.apply(null, ks.map(k => STALE[k]));
    const s = new Date(t).toLocaleString('sv-SE', { timeZone: 'Asia/Taipei' }).slice(0, 16);
    if (!el) { el = document.createElement('div'); el.id = 'staleTag'; el.className = 'staletag'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
    el.textContent = `這是上次存的資料（${s}），更新中…`;
  }
  function swrSettle() {
    staleTag();
    if (Object.keys(STALE).length || !_swrChanged.size) { if (!Object.keys(STALE).length) _swrChanged.clear(); return; }
    /* ★ 2026-10-07 晚（Andy 22:57 第三次回報「圖案還是沒更新…清單反灰、等播放結束才恢復」，播放真實條件1007）：
       線上重現（存檔先貼、網路版晚到而且內容不同 → 這裡重畫整頁）：route() 第一行 stopAllPlay() 把播放停在 07-29，
       接著 renderFlow 重跑把樹與右欄畫回最新一天（10-06），拉Bar 卻留在 07-29 —— 圖、清單、拉Bar 三個講三個日期。
       本機驗收的資料是同一份、存檔與網路版一模一樣，這一步永遠不會發生，所以上一輪全綠。
       改成：有播放器在播就先不重畫，記一筆；播完（或按 ⏸）由 playBar 的 stop() 叫回來再套用。*/
    if (anyPlaying()) { _swrDefer = true; return; }
    _swrDefer = false;
    _swrChanged.clear();
    // 有份檔真的換了 → 目前這一頁重畫一次（別頁清掉 rendered，下次進去自然用新的）
    Object.keys(rendered).forEach(k => delete rendered[k]);
    _swrPass = true;
    Promise.resolve(route()).catch(() => {}).finally(() => { _swrPass = false;
      window.dispatchEvent(new CustomEvent('tw:data-refreshed')); });
  }
  /* ★ 2026-10-07 開頁速度第二輪：「首屏畫完了」的閘門。開站第一次 route() 結束（或最多 20 秒）就放行。
     首屏用不到、但之後會用到的大檔（industry_map、supply_chain、candidates、groups_detail、news 完整版）排在它後面才發，
     不跟首屏的圖搶頻寬。⚠ 首屏 route() 的 await 鏈裡**不准**等任何排在 bootPaint 後面的東西，不然會互等卡死。*/
  let _bootPaintOk = null;
  const bootPaint = new Promise((r) => { _bootPaintOk = r; setTimeout(r, 20000); });
  const afterPaint = (name, opt) => bootPaint.then(() => load(name, opt));
  /* 開站小檔（link_index、etf_freq）：只有 meta.lite_files 列了才抓，沒列（舊資料、預覽分支吃正式站資料）直接回 null 走舊流程。
     ⚠ 不要「先抓抓看、404 再退回」：_uitest 的開頁用 networkidle 等，那兩個 404 請求在它的環境裡一直算「進行中」，
     整頁 goto 逾時（2026-10-07 perf2 合併後踩到）。不發注定 404 的請求，也省一次往返。*/
  async function loadLite(name) {
    // 用手上已有的 meta（可能是開頁存檔那份）就好，不等網路版：存檔情境下網路版可能晚好幾秒，等它就把首屏卡住
    const m = D.meta || await (_metaNet || Promise.resolve(null)).catch(() => null);
    if (!(m && Array.isArray(m.lite_files) && m.lite_files.includes(name))) return null;
    return load(name, { fallback: null });
  }
  let _metaNet = null;         // 新的 meta（網路版）—— 其他檔的版本鍵一律等它
  const _loading = {}, _loaded = {};
  function load(name, opt) {
    if (_loaded[name] || STALE[name] || (D[name] && !opt)) return Promise.resolve(D[name]);
    if (_loading[name]) return _loading[name];
    const paidP = window.TwGw && window.TwGw.on() ? window.TwGw.isPaid(name).catch(() => false) : Promise.resolve(false);
    const net = (async () => {
      let ver = '';
      if (name !== 'meta') { const m = await (_metaNet || Promise.resolve(D.meta)); ver = (m && m.generated_at) || ''; }
      /* 2026-10-04：opt.low ＝ 這份不是用來「畫」首屏的（例如 groups_detail 只給點方塊後的面板），用低優先權讓頻寬先給要畫圖的檔。*/
      /* 2026-10-06 data-gw：付費檔改走 gateway（site/datagw.js；沒設定時 paidP 一律 false，走原路）*/
      if (await paidP) { const x = await window.TwGw.get(name); return { data: x.data, txt: x.txt, ver, paid: true }; }
      const fo = ver ? {} : { cache: 'no-store' }; if (opt && opt.low) fo.priority = 'low';
      const r = await fetch(`data/${name}.json?v=${ver}`, fo);
      if (!r.ok) throw new Error(r.status);
      const txt = await r.text();
      return { data: JSON.parse(txt), txt, ver: name === 'meta' ? '' : ver };
    })();
    if (name === 'meta') _metaNet = net.then(x => x.data, () => null);
    const snap = paidP.then((p) => (p ? (Snap.drop(name).catch(() => {}), null) : Snap.get(name))).catch(() => null);
    _loading[name] = (async () => {
      let first = null;
      // 誰先到用誰；網路先到（或沒有存檔）就是原流程
      try { first = await Promise.race([net.then(x => ({ net: x }), () => ({ netErr: 1 })), snap.then(s => s ? { snap: s } : new Promise(() => {}))]); }
      catch (e) { first = { netErr: 1 }; }
      const saveNet = (x) => { if (!x.paid) Snap.put(name, x.ver, x.data, x.txt.length).catch(() => {}); };
      if (first.net) { D[name] = first.net.data; _loaded[name] = true; saveNet(first.net); }
      else if (first.snap) {
        const sp = first.snap; D[name] = sp.data; STALE[name] = sp.savedAt; staleTag();
        net.then((x) => {
          const same = JSON.stringify(sp.data) === JSON.stringify(x.data);
          D[name] = x.data; _loaded[name] = true; if (!same) { saveNet(x); _swrChanged.add(name); }
        }, () => { _loaded[name] = true; /* 網路失敗：留著存檔 */ })
          .finally(() => { delete STALE[name]; swrSettle(); });
      } else {
        // 網路先失敗了：還有存檔就用存檔（標示照掛，不冒充新資料）
        const sp = await snap;
        if (sp) { D[name] = sp.data; STALE[name] = sp.savedAt; staleTag(); }
        else { console.warn('載入失敗', name); D[name] = opt && opt.fallback !== undefined ? opt.fallback : null; }
      }
      delete _loading[name];
      return D[name];
    })();
    return _loading[name];
  }
  /* ★ 2026-10-04 首頁瘦身第二階段：總覽的資金輪盤＋摘要卡只用 flow_v3 的 date／rrg／sankey（約 100KB），
     flow_v3 整份約 1MB（inst_daily、share_daily、periods 是資金流向頁才用的）。build_payload 另外輸出 rrg_lite.json
     ＝ 那三欄原封不動的拷貝（同一次計算，口徑一模一樣）。讀不到（舊資料、預覽分支吃正式站資料）就退回 flow_v3。
     已經載過 flow_v3（先去過資金流向頁）就直接用它，不多抓一份。*/
  async function loadRrgLite() {
    if (D.flow_v3) return D.flow_v3;
    const r = await load('rrg_lite', { fallback: null });
    if (r && r.rrg && (r.rrg.points || []).length) return r;
    return load('flow_v3');
  }
  /* ★ 驗收用的 SVG renderer 開關（2026-09-20）。
     線上版一律 canvas（效能）—— 但 canvas 畫出來的字在 DOM 上完全不存在，
     所以 `_preview.py` 的文字重疊掃描對「圖裡的字」是物理性全盲的：
     它永遠報 0 筆，Andy 一換螢幕就看到壓字。SVG renderer 會產生真的 <text> 節點，
     量得出來。
     為什麼用網址參數（`?svg=1`）當主要開關，而不是只認一個全域變數：
       1. 它撐得過 `pg.goto()` 與重新整理，不用每開一頁就補一次 add_init_script；
       2. 人可以自己貼網址重現同一個畫面（`index.html?svg=1#overview`），
          回報裡的數字才驗得回來。
     `window.__TW_SVG_RENDER__` 保留成第二條路，給沒辦法改網址的呼叫端用。
     ⚠ SVG 與 canvas 的字寬量法略有差異，版面不保證 100% 相同 ——
     量到的重疊要人工看截圖確認，不要照單全收。 */
  function wantRenderer() {
    try {
      if (window.__TW_SVG_RENDER__) return 'svg';
      if (/[?&]svg=1(&|$)/.test(location.search)) return 'svg';
    } catch (e) { /* 取不到就當 canvas */ }
    return 'canvas';
  }
  /* ---------------- 全站圖表圓滑化（Andy 2026-09-24：「所有的長條圖 圓餅圖 等圖表都顯得太過銳利，需要圓滑化」
     ＋ 同一天給了參考圖：「所有的長條圖，不管直的橫的都參考圖二這樣的風格」—— 圖二＝產業地圖「全市場族群漲幅」那張）
     做成**一組共用預設**，在 chart() 這一層套，不是每張圖各寫一次（各寫一次一定會漏，下一張新圖也不會有）。
       · 長條（橫、直）：**膠囊形** —— 兩端全圓，圓角＝長條厚度的一半。
         做法是給一個很大的圓角（999）：zrender 畫圓角矩形時會把「同一邊兩個角加起來超過邊長」的圓角等比縮回去，
         所以實際畫出來剛好是半個厚度的半圓，不必先量每一根有多粗（厚度會隨列數與視窗寬度變）。
         這一條**蓋掉**各圖自己寫的小圓角（排行 [0,4,4,0]、產業地圖 5、分佈 [3,3,0,0]…）—— Andy 要的是全站同一個樣子。
       · 堆疊長條：同一根柱子只圓**最外面那一段**的外端（中間那幾段圓了會變成一串珠子）；負值那一疊圓另一端。
         ⚠ 圓角陣列是**螢幕座標**的 [左上, 右上, 右下, 左下]（zrender 會把負寬／負高的矩形翻正再套），要依方向與正負挑角。
       · 厚度：非堆疊的一律 barMaxWidth 18（寫成 72% 的直方圖也壓回 18，跟參考圖一樣是細長條，不是一塊磚）。
       · 數值標籤：有開標籤的，字級補到 12px、等寬字；沒寫位置的放在「長出去的那一端外側」（正值右／上、負值左／下）。
         沒有標籤、而且不超過 16 根、不是堆疊的，補一個帶正負號的數值標籤。
         ⚠ 圖自己寫了位置的一律尊重（排行圖的標籤位置與留白是量過的，改了會壓到族群名）；
           超過 16 根的（月營收 36 根、法人每日）不補 —— 一根一個數字只會糊成一排。
       · 類別軸的字：小於 12px 的補到 12px（全站 12px 下限）。
       · 圓餅：一律甜甜圈（沒寫環的補成 58%／78%）＋ 扇區圓角 ＋ 扇區間隙（padAngle，ECharts 5.5 起）＋ 滑過外擴 4px；
         中心兩行字＋下方兩欄圖例由各圖自己寫（產業地圖那張是範本）。
       · 儀表：圓頭（axisLine／progress 的 roundCap）。
       · 折線：端點與轉折改圓（lineStyle.cap／join = round）。
         ⚠ **不碰 smooth**：週期統計的曲線圖 Andy 今天才因為「平滑曲線畫出假波浪」改成直線段；
           圓的只有線頭與轉角，線段本身還是直的，不會多畫出資料沒有的起伏。
       · 不動：熱力圖 treemap（本來就有 3px 圓角）、K 線（candlestick 那張圖的成交量柱也不動）、custom。
     套在 chart() 建立的實例上，而且**包住那個實例的 setOption** —— 很多圖之後會自己 setOption 換資料
     （滑過高亮、播放），只在第一次套的話，第一次互動之後圓角就不見了。*/
  const SOFT_CAP = 3;                  // 2026-09-24 Andy：膠囊「圓弧化太嚴重」，改回上一版的小圓角 3px（只圓外端）
  const SOFT_LABEL_MAX = 16;           // 沒有標籤的長條，最多幾根才自動補數值標籤
  function softenOption(opt, inst) {
    if (!opt || typeof opt !== 'object' || !Array.isArray(opt.series) && !(opt.series && typeof opt.series === 'object')) return opt;
    const series = Array.isArray(opt.series) ? opt.series : [opt.series];
    const meta = (inst && inst._softMeta) || [];
    const typeOf = (s, i) => (s && s.type) || (meta[i] && meta[i].type) || '';
    const hasK = series.some((s, i) => /^(candlestick|k)$/.test(typeOf(s, i))) || !!(inst && inst._softK);
    const axisArr = (a) => (Array.isArray(a) ? a : (a ? [a] : null));
    const xs = axisArr(opt.xAxis), ys = axisArr(opt.yAxis);
    const isHoriz = (s, i) => {
      if (ys) { const y = ys[(s && s.yAxisIndex) || 0]; if (y && y.type) return y.type === 'category'; }
      if (xs) { const x = xs[(s && s.xAxisIndex) || 0]; if (x && x.type) return x.type === 'value'; }
      return !!(meta[i] && meta[i].horiz);
    };
    const val = (d) => {
      const v = d != null && typeof d === 'object' && !Array.isArray(d) ? d.value : d;
      const n = Array.isArray(v) ? v[v.length - 1] : v;
      return typeof n === 'number' ? n : (n == null || n === '' || n === '-' ? null : +n);
    };
    const R = SOFT_CAP;
    const outer = (horiz, neg) => (horiz ? (neg ? [R, 0, 0, R] : [0, R, R, 0]) : (neg ? [0, 0, R, R] : [R, R, 0, 0]));
    const endPos = (horiz, neg) => (horiz ? (neg ? 'left' : 'right') : (neg ? 'bottom' : 'top'));
    const asObj = (s, k) => {
      const d = s.data[k];
      if (d != null && typeof d === 'object' && !Array.isArray(d)) return (s.data[k] = { ...d });
      return (s.data[k] = { value: d });
    };
    const setR = (s, k, br) => { const o = asObj(s, k); o.itemStyle = { ...(o.itemStyle || {}), borderRadius: br }; };
    const isBar = (s, i) => s && typeof s === 'object' && typeOf(s, i) === 'bar' && !hasK && Array.isArray(s.data);
    // 堆疊：同一個 stack 名下，每個 dataIndex 找出正、負兩邊各自最外面那一段
    const stacks = {};
    series.forEach((s, i) => { if (isBar(s, i) && s.stack != null) (stacks[s.stack] = stacks[s.stack] || []).push(s); });
    Object.values(stacks).forEach(arr => {
      const n = Math.max(...arr.map(s => s.data.length));
      for (let k = 0; k < n; k++) {
        let pos = null, neg = null;
        arr.forEach(s => { const v = val(s.data[k]); if (v > 0) pos = s; else if (v < 0) neg = s; });
        arr.forEach(s => {
          if (k >= s.data.length) return;
          const v = val(s.data[k]); if (!v) return;
          setR(s, k, s === pos ? outer(isHoriz(s, series.indexOf(s)), false) : s === neg ? outer(isHoriz(s, series.indexOf(s)), true) : 0);
        });
      }
      arr.forEach(s => { if (s.itemStyle && s.itemStyle.borderRadius != null) s.itemStyle = { ...s.itemStyle, borderRadius: 0 }; });
    });
    const bumpAxis = (ax) => {
      if (!ax || typeof ax !== 'object') return;
      const al = ax.axisLabel;
      if (al && typeof al === 'object' && typeof al.fontSize === 'number' && al.fontSize < 12) ax.axisLabel = { ...al, fontSize: 12 };
    };
    let anyBar = false;
    const barState = { did: false };
    /* 類別少的長條要多寬（見下面 #348 那段）。回傳：null＝照舊細條；'50%' 之類＝這個系列的 barWidth；''＝同一格並排好幾組，
       不寫 barWidth（ECharts 預設：格與格之間留 20%、組內留 30%），只把上限放寬。
       · 類別數＝類別軸（直條看 x、橫條看 y）的 data 長度，沒寫就用這個系列的筆數；時間軸／數值軸當底的一律算「多」
       · 只有一組（一個系列、或同一個 stack）→ 每格 50%；圖自己寫了接近的百分比（40～60%）就照它的
       · 堆疊又自己寫了 barWidth 的（組成長條、股利堆疊）不碰 */
    const wideOf = {};
    const barWide = (s, i, h) => {
      const axs = h ? ys : xs, k = h ? 'yAxisIndex' : 'xAxisIndex';
      if (!axs && meta[i] && 'wide' in meta[i]) return meta[i].wide;          // 局部更新（沒帶軸）：照第一次整張設定時決定的
      if (s.stack != null && s.barWidth != null) return null;
      const xi = s[k] || 0, ax = axs ? axs[xi] : null;
      if (ax && ax.type && ax.type !== 'category') return null;
      const n = ax && Array.isArray(ax.data) ? ax.data.length : s.data.length;
      if (!n || n > BAR.FEW_N) return null;
      const keys = new Set();
      series.forEach((q, qi) => { if (isBar(q, qi) && isHoriz(q, qi) === h && (q[k] || 0) === xi && q.id !== 'tw-thick-bar') keys.add(q.stack != null ? 's:' + q.stack : 'i:' + qi); });
      if (keys.size > 1) return '';
      const own = typeof s.barWidth === 'string' && /%$/.test(s.barWidth) ? parseFloat(s.barWidth) : null;
      return Math.round(own != null && own >= 40 && own <= 60 ? own : BAR.FEW_PCT) + '%';
    };
    series.forEach((s, i) => {
      if (!s || typeof s !== 'object') return;
      const t = typeOf(s, i);
      if (hasK && t === 'bar' && Array.isArray(s.data) && !s.silent) { BAR.apply(s, isHoriz(s, i), val, asObj); return; }   // K 線下的成交量柱：只換漸層，其餘（粗細、圓角）照圖自己的
      if (isBar(s, i)) {
        anyBar = true;
        const h = isHoriz(s, i);
        // 厚度 14～18px（參考圖）：非堆疊的一律上限 18（barMaxWidth 的優先權高於 barWidth，寫成百分比的也壓得住）；
        // 堆疊的多半是一整根「組成」長條（漲跌家數），照它自己寫的
        const thick = s.id === 'tw-thick-bar';   // 10-08：明確宣告「粗直條」的系列（ETF 每月入帳，Andy 要加粗）不套細長條上限，寬度照它自己寫的 barWidth
        /* ★ 2026-10-09（Andy：「下方調整長條圖適當寬度」，DECISIONS #348）：類別少的長條改「依格寬比例」。
           12px 上限是給時間序列（K 線量、月營收 36 根、法人每日 63 根）用的；套在 11 根的漲跌家數上，1440 一格約 100px 只畫 12px，
           整張圖又細又空。所以依「這根軸上有幾個類別」決定：≤ BAR.FEW_N（20）個類別 → 每格寬的 50%（並排好幾組就用 ECharts 預設分格），
           上限直條 BAR.V_WIDE（48px）、橫條 BAR.H_WIDE（20px，排行橫條不要變成一塊磚）；多的照舊直條 ≤ 12、橫條 10。
           手機格子窄，百分比自己跟著縮，不另外寫一套。
           ⚠ 之後只帶 data 的局部 setOption（滑過高亮、清單亮暗）沒有軸、可能只帶一個系列 → 沿用第一次整張設定時記在 _softMeta 的決定，
             不然局部更新一次就被壓回 12px。 */
        const wide = thick ? null : barWide(s, i, h);
        wideOf[i] = wide;
        if (wide != null) {
          if (wide) s.barWidth = wide;
          s.barMaxWidth = h ? BAR.H_WIDE : BAR.V_WIDE;
        } else {
          if (!thick && s.barMaxWidth == null && (s.stack == null || s.barWidth == null)) s.barMaxWidth = 18;
          /* ★ 長條共用風格（BAR，DECISIONS #338）：粗細 ≤ 10／12；非漲跌的色換成管理區青藍漸層（逐色判斷：紅／綠／灰不動）；單一系列、橫條且全為非負值補底軌 */
          if (!thick && s.stack == null) s.barMaxWidth = Math.min(s.barMaxWidth == null ? 99 : s.barMaxWidth, h ? BAR.H : BAR.V_MAX);
        }
        if (!s.solid) {   // 系列寫 solid:true＝實色直條（市場明細籌碼配色，Andy 10-20：不要漸層淡化、不換青藍）
          const nBar = series.filter((q, qi) => isBar(q, qi)).length;
          let mine = false;
          const sc = s.itemStyle && s.itemStyle.color;
          const hasData = s.data.some(d => d && typeof d === 'object' && !Array.isArray(d) && d.itemStyle && d.itemStyle.color != null);
          if (sc != null && !barState.did && BAR.swap(sc)) { s.itemStyle = { ...s.itemStyle, color: BAR.fix(sc, h) }; mine = true; }
          else if (sc == null && !hasData && s.color == null && nBar === 1) { s.itemStyle = { ...(s.itemStyle || {}), color: BAR.grad(h) }; mine = true; }
          if (hasData && (!barState.did || mine)) {
            s.data.forEach((d, k) => { if (d && typeof d === 'object' && !Array.isArray(d) && d.itemStyle && BAR.swap(d.itemStyle.color)) { const o = asObj(s, k); o.itemStyle = { ...o.itemStyle, color: BAR.fix(o.itemStyle.color, h) }; mine = true; } });
          }
          if (mine) barState.did = true;
          if (h && s.stack == null && nBar === 1 && s.showBackground == null && s.data.length && s.data.every(d => { const v = val(d); return v == null || v >= 0; }))
            { s.showBackground = true; s.backgroundStyle = { color: BAR.track(), borderRadius: SOFT_CAP }; }
        }
        if (!s.solid) BAR.apply(s, h, val, asObj);      // 一律同色漸層（見 BAR.dir）；solid 的系列不套
        // 數值標籤：有開的補字級與等寬字、沒寫位置的放到長出去那一端的外側
        const lab = s.label;
        const inside = lab && typeof lab.position === 'string' && /inside/.test(lab.position);
        if (lab && lab.show) {
          s.label = { ...lab, fontSize: Math.max(12, lab.fontSize || 12), fontFamily: lab.fontFamily || MONO_FF };
          if (lab.position == null && !inside) {
            s.data.forEach((d, k) => { const v = val(d); if (v == null) return;
              const o = asObj(s, k); if (!(o.label && o.label.position)) o.label = { ...(o.label || {}), position: endPos(h, v < 0) }; });
          }
        } else if (!lab && s.type === 'bar' && s.stack == null && s.data.length <= SOFT_LABEL_MAX) {
          // ⚠ 只在「整張圖設定」時補（series 寫了 type）；之後只換 data 的局部更新不補，免得蓋掉圖自己的標籤
          s.label = { show: true, fontSize: 12, fontFamily: MONO_FF, color: CH.ink2,
            formatter: (q) => { const v = +q.value; if (!isFinite(v)) return '';
              const a = Math.abs(v); const txt = a >= 100 ? v.toFixed(0) : a >= 10 ? v.toFixed(1) : v.toFixed(2);
              return (v > 0 ? '+' : '') + txt; } };
          s.data.forEach((d, k) => { const v = val(d); if (v == null) return; const o = asObj(s, k); o.label = { ...(o.label || {}), position: endPos(h, v < 0) }; });
        }
        // 每一根的標籤字級也補到 12（有些圖把字級寫在 data 上）
        s.data.forEach((d, k) => { if (d && typeof d === 'object' && d.label && typeof d.label.fontSize === 'number' && d.label.fontSize < 12) s.data[k] = { ...d, label: { ...d.label, fontSize: 12 } }; });
      } else if (t === 'pie') {
        /* 圓餅一律甜甜圈（Andy 參考圖一）：沒自己寫環的（radius 不是陣列）補成內 58%／外 78%，
           滑過外擴 ≤ 4px。中心兩行字與下方圖例是「那張圖要講什麼」，由各圖自己寫（產業地圖那張就是範本）。
           ⚠ 全站目前只有產業地圖那一張圓餅，這一段是給「下一張新圓餅」的預設，不必每張各記一次。*/
        if (s.type === 'pie' && !Array.isArray(s.radius)) s.radius = [DONUT.R_IN + '%', DONUT.R_OUT + '%'];
        if (s.type === 'pie' && !(s.emphasis && s.emphasis.scaleSize != null)) s.emphasis = { ...(s.emphasis || {}), scale: true, scaleSize: DONUT.SCALE, itemStyle: { borderColor: CH.ink, borderWidth: DONUT.BORDER_HI, ...((s.emphasis || {}).itemStyle || {}) } };
        s.itemStyle = { borderRadius: DONUT.RADIUS, ...(s.itemStyle || {}) };
        if (s.padAngle == null && Array.isArray(s.data) && s.data.length > 1) s.padAngle = DONUT.PAD_ANGLE;
      } else if (t === 'gauge') {
        s.axisLine = { ...(s.axisLine || {}) };
        if (s.axisLine.roundCap == null) s.axisLine.roundCap = true;
        if (s.progress && s.progress.roundCap == null) s.progress = { ...s.progress, roundCap: true };
      } else if (t === 'line') {
        const ls = s.lineStyle || {};
        s.lineStyle = { ...ls, cap: ls.cap || 'round', join: ls.join || 'round' };
        /* ★ 2026-09-25（審查 R5）：只寫 lineStyle.color 的折線，**圖例的小圓圈與 tooltip 的色點**
           吃的是 itemStyle.color —— 沒給就退回 ECharts 預設色盤（藍／綠／黃），
           於是「千張大戶」圖例是藍圈、線卻是紅的，會讀錯。這裡全站統一補：
           有線色、沒點色 → 點色就用線色。已經自己寫了 itemStyle.color 的不動。*/
        if (ls.color != null && !(s.itemStyle && s.itemStyle.color != null)) {
          s.itemStyle = { ...(s.itemStyle || {}), color: ls.color };
        }
      }
    });
    if (anyBar) { (xs || []).forEach(bumpAxis); (ys || []).forEach(bumpAxis); }
    if (inst) {
      // 記住每個 series 的種類與方向：之後只帶 data 的局部 setOption（沒寫 type、沒帶軸）也認得出來
      const m2 = meta.slice();
      series.forEach((s, i) => { m2[i] = { type: typeOf(s, i), horiz: isHoriz(s, i) };
        if (i in wideOf) m2[i].wide = wideOf[i]; else if (meta[i] && 'wide' in meta[i]) m2[i].wide = meta[i].wide; });
      inst._softMeta = m2;
      if (hasK) inst._softK = true;
    }
    return opt;
  }
  /* ★ 2026-09-26（Andy：「幫我檢查所有有這樣過多小數點的問題修正」）：提示框的**預設**數字格式。
     他抓到的是資金集中度「20 日均 34.951174999999985」—— 那張圖的 tooltip 沒寫 formatter，
     ECharts 就把 JS 算出來的浮點數原樣吐出來（均線是前端自己加總再除的，一定帶二進位誤差）。
     與其一張一張等人抓，這裡在 chart() 統一補：**沒寫 formatter、也沒寫 valueFormatter 的提示框**，
     數字一律整數照印（千分位）、非整數 2 位 —— 對齊全站口徑（股價／指數／pp／比率 2 位）。
     單位補不出來的就不補（猜錯單位比沒單位更糟）；唯一會補的是 %：y 軸刻度自己就寫 `{value}%` 的圖，
     提示框的數字跟刻度同一個單位，這個推論不會錯。
     ⚠ 不碰的情況：值是陣列（散點圖 [x, y]、時間軸的 [時間, 值]）或 K 棒／盒鬚圖 —— ECharts 對陣列會逐維各印一格，
       塞一支 valueFormatter 會把它們擠成一串，而且可能把時間戳當數字印。這幾種圖在站上都自己寫了 formatter。*/
  const tipNum = (v, unit) => {
    if (v == null || v === '' || v === '-') return '—';
    const x = Number(v);
    if (!isFinite(x)) return typeof v === 'string' ? v : '—';
    return (Number.isInteger(x) ? x.toLocaleString('zh-TW') : fmt.n(x, 2)) + (unit || '');
  };
  function withTipFmt(o) {
    const t0 = o && o.tooltip;
    const t = Array.isArray(t0) ? t0[0] : t0;
    if (!t || typeof t !== 'object' || t.formatter != null || t.valueFormatter != null || t.show === false) return o;
    const ser = Array.isArray(o.series) ? o.series : o.series ? [o.series] : [];
    const arrayish = ser.some(s => s && (/candlestick|boxplot|scatter|effectScatter|graph|sankey|treemap|sunburst|tree|map|lines|custom|parallel|themeRiver/.test(s.type || '')
      || (Array.isArray(s.data) && s.data.slice(0, 6).some(d => Array.isArray(d) || (d && typeof d === 'object' && Array.isArray(d.value))))));
    if (arrayish) return o;
    const ys = Array.isArray(o.yAxis) ? o.yAxis : o.yAxis ? [o.yAxis] : [];
    const pctAx = ys.length && ys.every(y => y && y.axisLabel && typeof y.axisLabel.formatter === 'string' && /%/.test(y.axisLabel.formatter));
    const nt = { ...t, valueFormatter: (v) => tipNum(v, pctAx ? '%' : '') };
    return { ...o, tooltip: Array.isArray(t0) ? [nt, ...t0.slice(1)] : nt };
  }
  /* ★ 2026-10-07（Andy：「幫我處理這問題 其他圖表一樣不要發生」）：提示框被卡片邊緣切掉。
     根因：甜甜圈為了讓提示框「跟在游標外側、避開中心字」把 confine 關掉，提示框於是長在圖表容器裡，
     游標停在左上角時提示框被推到容器外，卡片（.card 的 overflow:hidden）把左半邊裁掉，只剩「67 億（66.6%）」。
     confine:true 在小甜甜圈上也救不了 —— 圖區本身就放不下一張提示卡。
     全站一致做法（寫進 docs/style_guide.md）：**所有 ECharts 提示框一律 appendToBody**（掛在 body 上，任何祖先的 overflow 都裁不到），
     位置由圖自己的 position 函式決定（甜甜圈避圓心那套照留），最後一律再夾進視窗內（左右上下各留 4px）；
     沒寫 position 的圖用預設「游標右下，放不下就翻到左／上」。
     在 setOption 包裝層做，所以之後局部 setOption 帶新 tooltip 也吃得到。 */
  const TIP_GAP = 14, TIP_EDGE = 4;
  function tipPlace(userPos, inst) {
    return function (pt, params, dom, rect, size) {
      const w = size.contentSize[0], h = size.contentSize[1];
      const el = inst.getDom(), r = el.getBoundingClientRect();
      const vw = document.documentElement.clientWidth || window.innerWidth, vh = window.innerHeight;
      if (dom) dom._chartDom = el;                 // 提示框已不在圖容器裡：圖自己的 position 要找回圖容器（例：時鐘避開圖例）用 dom._chartDom
      let p = typeof userPos === 'function' ? userPos(pt, params, dom, rect, size) : null;
      let x, y;
      if (Array.isArray(p) && typeof p[0] === 'number' && typeof p[1] === 'number') { x = p[0]; y = p[1]; }
      else if (p && typeof p === 'object' && !Array.isArray(p) && typeof p.left === 'number' && typeof p.top === 'number') { x = p.left; y = p.top; }
      else if (p != null) return p;                // 圖自己回字串（'top'、'inside'）就照它的
      else {
        x = pt[0] + TIP_GAP; y = pt[1] + TIP_GAP;
        if (r.left + x + w > vw - TIP_EDGE) x = pt[0] - w - TIP_GAP;
        if (r.top + y + h > vh - TIP_EDGE) y = pt[1] - h - TIP_GAP;
      }
      x = Math.max(TIP_EDGE - r.left, Math.min(x, vw - TIP_EDGE - w - r.left));
      y = Math.max(TIP_EDGE - r.top, Math.min(y, vh - TIP_EDGE - h - r.top));
      return [x, y];
    };
  }
  /* 提示框掛在 body 上之後，隱藏時仍留在最後的位置；視窗縮窄（1440 → 800）時那個看不見的框會撐出橫向捲軸。
     縮放視窗就把所有 ECharts 提示框（z-index 9999999）收回左上角。 */
  if (typeof window !== 'undefined') window.addEventListener('resize', () => {
    for (const d of document.body ? document.body.children : []) {
      if ((d.getAttribute('style') || '').indexOf('9999999') >= 0) { d.style.left = '0px'; d.style.top = '0px'; d.style.transform = 'none'; }
    }
  }, { passive: true });
  /* ★ 2026-11-06（Andy：「偶爾會跑出左上角那問題 幫我處理不要讓他顯示」）：
     左上角（側欄 LOGO 上）殘留「0:00 ● 走勢（相對大盤） -0.76 ● 資金占比 2.44」的提示框。
     根因：上面 tipSafe 讓所有 ECharts 提示框都掛在 <body>。有些卡片（今日走勢驗證 #tvChart 每 5 秒、輪動時鐘等）重畫時是
     `el.innerHTML = ...` 整塊換掉，舊的圖容器被拆下來，但**舊的 ECharts 實例沒 dispose** —— 它的提示框 DOM 還留在 body 裡，
     滑鼠剛好停在圖上的那一刻被拆，就再也沒有 mouseout 把它收掉；視窗縮放又會把它歸位到 (0,0)，於是就卡在左上角。
     修法（共用工具，全站圖都吃到）：① chart() 建的每個實例都登記；② 容器已經不在頁面上的實例一律 hideTip＋dispose（連 body 上的提示框一起拆掉）；
     ③ 保險：任何可見的 ECharts 提示框若貼在 (0,0) 附近、而滑鼠底下又不是圖 → 直接藏起來（下次 showTip 時 ECharts 會重設樣式）。
     觸發時機：每秒一次＋換路由＋分頁切回來。只動提示框，不動版面。 */
  const _ecAll = new Set();
  function sweepGhostTips() {
    _ecAll.forEach((c) => {
      try {
        if (c.isDisposed()) { _ecAll.delete(c); return; }
        const d = c.getDom();
        if (!d || !d.isConnected) { c.dispatchAction({ type: 'hideTip' }); c.dispose(); _ecAll.delete(c); }
      } catch (e) { _ecAll.delete(c); }
    });
    if (!document.body) return;
    const hoverChart = !!document.querySelector('[_echarts_instance_]:hover');
    for (const d of document.body.children) {
      if (d.style.zIndex !== '9999999') continue;
      const cs = getComputedStyle(d);
      if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity === 0) continue;
      const r = d.getBoundingClientRect();
      // 提示框是 position:absolute 掛在 body，(0,0) 指的是整頁座標，所以要加上捲動量
      if (!hoverChart && r.left + scrollX < 8 && r.top + scrollY < 8) { d.style.visibility = 'hidden'; d.style.opacity = '0'; }
    }
  }
  if (typeof window !== 'undefined') {
    setInterval(sweepGhostTips, 1000);
    window.addEventListener('hashchange', () => { setTimeout(sweepGhostTips, 0); setTimeout(sweepGhostTips, 400); });
    document.addEventListener('visibilitychange', sweepGhostTips);
    window.__sweepGhostTips = sweepGhostTips;
  }
  function tipSafe(o, inst) {
    if (!o || typeof o !== 'object' || !o.tooltip) return o;
    const fix = (t) => {
      if (!t || typeof t !== 'object' || t.show === false) return t;
      const up = t.position;
      if (up != null && typeof up !== 'function') return Object.assign({}, t, { appendToBody: true, confine: false });  // 固定位置（陣列／字串）：只搬到 body
      if (up && up._tipSafe) return Object.assign({}, t, { appendToBody: true, confine: false });
      const f = tipPlace(up, inst); f._tipSafe = true;
      return Object.assign({}, t, { appendToBody: true, confine: false, position: f });
    };
    return Object.assign({}, o, { tooltip: Array.isArray(o.tooltip) ? o.tooltip.map(fix) : fix(o.tooltip) });
  }
  /* ★ 2026-10-20（資金輪動勾族群就丟「reading 'width'」、排行長條畫一半）：
     softenOption 會替「單一橫條、全為非負值」補底軌（showBackground）。排行從 15 列（有負值、沒底軌）
     篩成 1～3 個全正的族群時，底軌由關轉開 —— ECharts 5.5.1 這條更新路徑拿**舊資料的索引**去取新資料的版面
     （BarView._renderNormal 的 `0===x.length?M=w(n)`），索引超過新筆數就是 undefined，整輪 render 中斷。
     所以底軌由關轉開時先 clear() 再畫（只有這一下沒有補間），不靠各張圖自己記得。*/
  function bgFlipReset(c, o) {
    const ns = o && o.series; if (!ns || !c.getOptionRaw) return;
    let os; try { os = (c.getOptionRaw() || {}).series; } catch (e) { return; }
    if (!Array.isArray(os) || !os.length) return;
    const arr = Array.isArray(ns) ? ns : [ns];
    if (arr.some((s, i) => s && s.showBackground && os[i] && os[i].type === 'bar' && !os[i].showBackground)) c.clear();
  }
  function chart(id, option, opts) {
    const el = typeof id === 'string' ? document.getElementById(id) : id; if (!el) return null;
    if (typeof echarts === 'undefined') { el.innerHTML = '<div class="empty">圖表函式庫載入失敗</div>'; return null; }
    el.classList.remove('isempty');
    const want = wantRenderer();
    let c = echarts.getInstanceByDom(el);
    // renderer 是 init 當下決定的，中途要換只能整個 dispose 重建
    if (c && el._renderer && el._renderer !== want) { c.dispose(); c = null; }
    let fresh = false;
    if (!c) { c = echarts.init(el, null, { renderer: want }); el._renderer = want; fresh = true; _ecAll.add(c); }
    if (!c._soft) {                      // 圓滑化：包住這個實例的 setOption（之後的局部更新也吃得到，見 softenOption）
      const raw = c.setOption.bind(c);
      c.setOption = (o2, ...rest) => { const o3 = tipSafe(softenOption(o2, c), c); bgFlipReset(c, o3); return raw(o3, ...rest); };
      /* ★ 2026-10-06（DECISIONS #337）：時間軸分隔線是補在 series 最後面的 custom 系列（id `__tgrid*`）。
         圖自己與驗收讀 getOption().series 時**看不到它**（不然「series.length」「series.map」「slice(2)」這類既有讀法全部會多一個怪東西）；
         要看原樣用 getOptionRaw()。 */
      const rawGet = c.getOption.bind(c);
      c.getOption = (...a) => {
        const o = rawGet(...a);
        if (o && Array.isArray(o.series) && o.series.some(s => s && typeof s.id === 'string' && s.id.indexOf('__tgrid') === 0))
          o.series = o.series.filter(s => !(s && typeof s.id === 'string' && s.id.indexOf('__tgrid') === 0));
        return o;
      };
      c.getOptionRaw = rawGet;
      c._soft = true;
    }
    if (window.T4 && window.T4.normalize) option = window.T4.normalize(option);   // 設計 v4 §4：只留水平格線、圖例不壓繪圖區（theme4.js）
    let full = withTipFmt(Object.assign({ backgroundColor: 'transparent', textStyle: { fontFamily: 'Noto Sans TC, JetBrains Mono, sans-serif', color: CH.ink2 }, animationDuration: 500 }, option));
    /* ★ 2026-09-24 效能：**圖表第一次出現不播進場動畫**（長條長出來、扇形轉開那一段 0.24～0.5 秒）。
       首次開總覽時七八張圖同時進場，每一幀都要把每張圖重畫一次 —— 實測把進場動畫拿掉，
       總阻塞時間（TBT）2.6／3.3 秒 → 1.3／2.0 秒、最長卡住 1.8／1.4 秒 → 0.8／0.7 秒（同一台機器交錯量兩輪）。
       只拿掉「第一次建立這張圖」的那一次：之後換篩選、拖時間軸、播放的**更新補間**（animationDurationUpdate）完全不動，
       輪動時鐘的絲滑移動、排行換位都照舊。下一次經由 chart() 重畫就回到原本的進場時間。
       ⚠ 系列自己寫了 animationDuration 的（熱力圖 240ms）那一層也要一起歸零，不然系列層會蓋過頂層。*/
    if (fresh) {
      full = Object.assign({}, full, { animationDuration: 0 });
      const ser = full.series;
      const zero = (x) => (x && typeof x === 'object' && x.animationDuration != null ? Object.assign({}, x, { animationDuration: 0 }) : x);
      if (Array.isArray(ser)) full.series = ser.map(zero); else if (ser) full.series = zero(ser);
    }
    /* ★ 2026-10-06（Andy：「所有長條圖…都需要 Y 軸微微區分月份及年份」，DECISIONS #337）：
       橫軸是時間（time 軸、或類別是日期字串）的圖，統一補一組很淡的垂直分隔線（年線較明顯、月線極淡）。
       不逐張手改；細節與分層規則在 site/timegrid.js。圖自己不要的：option.timeGrid = false 或 xAxis.timeGrid = false。*/
    if (window.TimeGrid) { full = window.TimeGrid.applyToOption(full, el); delete full.timeGrid; }
    /* ★ 2026-10-09 Andy（手機）：「所有曲線圖表新增下面縮放功能」→ 手機（html.m4）時間序列折線圖統一補「區間縮放拉桿」（ECharts dataZoom slider）。
       規則與樣式只在 mobile4.js 最後一節（M4DZ）；桌機 M4DZ 一進來就原樣回傳，一個屬性都不動。圖自己不要的：option.m4dz = false。 */
    if (window.M4DZ) full = window.M4DZ(full, el); else delete full.m4dz;
    c.setOption(full, opts && opts.notMerge !== false);
    // 容器在 display:none 或還沒排版時 init 出來會是 0×0，畫完就是一片空白而且不會自己好。
    // 盯著容器尺寸，一變就 resize，這樣切分頁、展開說明、視窗縮放都不會留下空白圖。
    if (!el._ro && typeof ResizeObserver !== 'undefined') {
      el._ro = new ResizeObserver(() => {
        const i = echarts.getInstanceByDom(el);
        if (!i || !(el.clientWidth > 0) || !(el.clientHeight > 0)) return;
        /* ★ 2026-09-21：尺寸沒有真的變就不要再 resize 一次。
           `resize()` 會**立刻**重排並且吃掉正在跑的補間動畫；
           資金分流樹展開族群時容器要長高，是「先自己 resize 到新高度、再 setOption 補間」，
           如果 ResizeObserver 隨後又補一次 resize，換位動畫就會在第一幀被切斷
           （實測：y 從 885 直接跳到 1007，中間一格都沒有）。
           ResizeObserver 本來就只在尺寸變動時才發，所以這道閘門平常是 no-op。*/
        const sig = el.clientWidth + 'x' + el.clientHeight;
        if (el._roSize === sig) return;
        el._roSize = sig;
        /* ★ 2026-09-24 效能：observe() 之後瀏覽器**一定**會先回呼一次（報「現在的尺寸」），
           那時圖表剛 init、尺寸本來就對 —— 以前這一次也照樣 resize，等於每張圖一建好就再整張重畫一遍
           （首次開資金流向實測 5 張圖各白畫一次，約 0.5 秒）。圖表自己的尺寸已經等於容器就不動。*/
        if (i.getWidth() === el.clientWidth && i.getHeight() === el.clientHeight) return;
        i.resize();
      });
      el._ro.observe(el);
    }
    charts[el.id || Math.random()] = c; return c;
  }
  /* ★ 2026-09-25（審查 R5）：畫布上的字族以前只寫 'JetBrains Mono' 一個字 ——
     這個站沒有自帶字型檔（index.html 註解：公司網路擋 CDN），沒裝這個字的電腦（Windows 預設就沒有）
     會退回瀏覽器預設的**襯線體**，軸上的數字變成細細的 Times。
     退路刻意接**無襯線**而不是等寬（Consolas 之類）：等寬字比原本的 Times 寬一截，
     軸標籤是照原本的寬度留邊的，換成等寬會把「-10.0 萬張」這種刻度切掉；無襯線寬度接近，
     而且跟其他圖（吃 chart() 預設 textStyle 的 Noto Sans TC）同一個樣子。*/
  const NUM_FONT = 'JetBrains Mono, "Noto Sans TC", "Microsoft JhengHei", "PingFang TC", sans-serif';
  const axisStyle = { axisLine: { lineStyle: { color: CH.line } }, axisLabel: { color: CH.ink3, fontFamily: NUM_FONT, fontSize: 12 }, splitLine: { lineStyle: { color: CH.grid } } };  // 設計 v4 §4：軸字 12
  /* ---------------- 長條共用風格（Andy 2026-10-06：「全站長條改用管理區配色」＋18:05 拍板「兩端 A 小圓角 3px，不要膠囊」，DECISIONS #338）----------------
     範本＝管理區流量觀測（site/admin.js：.bars .bt、.days i）。全站長條（ECharts 與手刻 div）從這一份取：
       · 色票：--cat-1（青藍）；橫條由左往右漸層（cat-1 55% → 實色）、直條由上往下漸層（實色 → 45%）
       · 粗細：橫條 10px（--chart-bar-h）、直條寬 ≤ 12px；底軌 var(--panel-3)；圓角 3px（只圓長出去那一端，SOFT_CAP）
       · 滑過：該條加亮＋2px 外框（ink 色）、其他維持原色，另有提示卡（style_guide 十一）
       · ⚠ 漲跌語意色（紅漲綠跌）一律不動：紅／綠的長條只套粗細、圓角、底軌；灰色（去年同期之類的對照）也不動
       · 同一張圖有好幾個「非漲跌的有色系列」（例如現金股利 vs 股票股利）：只有第一個換成青藍漸層，其餘保留自己的色（要分得出類別）
     ⚠ 2026-10-06 查到上一版「全站 0 張生效」的原因：當時掃到的長條全是漲跌色或雙系列，條件寫成「單一系列且沒有任何自己的色」，
       真正的非漲跌長條（營收、成交量…）都寫了自己的青色 rgba，被當成「有自己的顏色」跳過。現在改成逐色判斷（紅／綠／灰留、其餘換）。 */
  const BAR = {
    H: 10, V_MAX: 12, R: 3,
    FEW_N: 20, FEW_PCT: 50, V_WIDE: 48, H_WIDE: 20,   // 2026-10-09 #348：≤ 20 個類別的長條改每格 50%、上限直條 48／橫條 20px（多的照舊 12／10）
    cssVar(n, fb) { try { const v = getComputedStyle(document.documentElement).getPropertyValue(n).trim(); return v || fb; } catch (e) { return fb; } },
    cat() { return BAR.cssVar('--cat-1', CH.cyan); },
    track() { return BAR.cssVar('--panel-3', CH.card); },
    grad(h, a) { const c = BAR.cat(); a = a == null ? 1 : a;
      const g = BAR.grad0(h, c, a); g._base = hexA(c, a); return g; },
    grad0(h, c, a) {
      return h ? { type: 'linear', x: 0, y: 0, x2: 1, y2: 0, colorStops: [{ offset: 0, color: hexA(c, .55 * a) }, { offset: 1, color: hexA(c, a) }] }
        : { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: hexA(c, a) }, { offset: 1, color: hexA(c, .45 * a) }] }; },
    parse(c) { const m = /^#([0-9a-f]{6})$/i.exec(String(c).trim()); if (m) return [parseInt(m[1].slice(0, 2), 16), parseInt(m[1].slice(2, 4), 16), parseInt(m[1].slice(4), 16), 1];
      const q = /rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)(?:[,\s/]+([\d.]+))?/i.exec(c); return q ? [+q[1], +q[2], +q[3], q[4] == null ? 1 : +q[4]] : null; },
    /* 這個顏色字串該不該換成青藍漸層：非字串（漸層／函式）、紅／綠（漲跌語意）、灰（對照）一律不換 */
    swap(c) {
      if (typeof c !== 'string') return false;
      const p = BAR.parse(c); if (!p) return false;
      const mx = Math.max(p[0], p[1], p[2]), mn = Math.min(p[0], p[1], p[2]), sat = mx ? (mx - mn) / mx : 0;
      if (sat < .25) return false;                                                      // 灰
      const red = p[0] > p[1] + 50 && p[0] > p[2] + 25, green = p[1] > p[0] + 50 && p[1] > p[2] + 10;
      return !(red || green);
    },
    fix(c, h) { if (!BAR.swap(c)) return c; const p = BAR.parse(c); return BAR.grad(h, p[3]); },
    /* ★ 長條一律同色漸層（Andy 2026-10-07：「部分長條圖沒有 Follow 圖二那樣的漸層，改成漸層但對應顏色不變」）
       任何 ECharts 長條的實色（紅漲綠跌、類別色、調色盤色）都換成「同一個色」的漸層，色相不動、只改透明度：
         · 直條（往上長）：柱頂實色 → 柱底 45%（C 款）；往下長（負值）反過來：柱底（遠端）實色 → 靠零軸 45%
         · 橫條（往右長）：左 55% → 右實色（D 款）；往左長（負值）：左（遠端）實色 → 右（靠零軸）55%
       色字串只認 #hex／rgb()／rgba()；認不得的（漸層物件、css 變數）原樣保留。已是漸層的（BAR.grad 做的）以 _base 取回底色。*/
    base(c) { return typeof c === 'string' ? (BAR.parse(c) ? c : null) : (c && c._base) || null; },
    dir(c, h, neg) {
      const b = BAR.base(c); if (!b) return null; const p = BAR.parse(b); if (!p) return null;
      const a = p[3], rgba = (k) => `rgba(${p[0]},${p[1]},${p[2]},${+(a * k).toFixed(3)})`, lo = h ? .55 : .45;
      // 橫條往右長：左淡右實；往左長：左實右淡。直條往上長：上實下淡；往下長：上淡下實
      const g = h ? { type: 'linear', x: 0, y: 0, x2: 1, y2: 0, colorStops: neg ? [{ offset: 0, color: rgba(1) }, { offset: 1, color: rgba(lo) }] : [{ offset: 0, color: rgba(lo) }, { offset: 1, color: rgba(1) }] }
                  : { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: neg ? [{ offset: 0, color: rgba(lo) }, { offset: 1, color: rgba(1) }] : [{ offset: 0, color: rgba(1) }, { offset: 1, color: rgba(lo) }] };
      g._base = b; return g;
    },
    /* 對一個 bar 系列就地套漸層。valOf＝取一筆資料的數值（判正負）；asObj＝把第 k 筆資料轉成物件 */
    apply(s, h, valOf, asObj) {
      const isNeg = (d) => { const v = valOf(d); return v != null && v < 0; };
      let anyNeg = false; s.data.forEach(d => { if (isNeg(d)) anyNeg = true; });
      let hasOwn = false;
      s.data.forEach((d, k) => {
        if (d && typeof d === 'object' && !Array.isArray(d) && d.itemStyle && d.itemStyle.color != null) {
          hasOwn = true;
          const g = BAR.dir(d.itemStyle.color, h, isNeg(d));
          if (g) { const o = asObj(s, k); o.itemStyle = { ...o.itemStyle, color: g }; }
        }
      });
      const sc = s.itemStyle && s.itemStyle.color;
      const mk = (c, neg) => BAR.dir(c, h, neg);
      let nc = null;
      if (typeof sc === 'function') {
        nc = (q) => { const r = sc(q); return mk(r, isNeg(q && q.data != null ? q.data : q && q.value)) || r; };
      } else if (sc != null) {
        const b = BAR.base(sc);
        if (b) nc = anyNeg ? ((q) => mk(b, isNeg(q && q.data != null ? q.data : q && q.value))) : mk(b, false);
      } else if (!hasOwn || s.data.some(d => !(d && typeof d === 'object' && !Array.isArray(d) && d.itemStyle && d.itemStyle.color != null))) {
        // 沒寫色：吃調色盤（ECharts 會把調色盤色放在 params.color）
        nc = (q) => mk(q && q.color, isNeg(q && q.data != null ? q.data : q && q.value)) || (q && q.color);
      }
      if (nc) { if (typeof nc === 'function') nc.__grad = true; s.itemStyle = { ...(s.itemStyle || {}), color: nc }; }
    },
  };
  const tip = { backgroundColor: '#182749', borderColor: '#3b4f7f', textStyle: { color: '#fbfaf6', fontSize: 13 }, padding: [8, 10], confine: true };  // 設計 v4 §4：提示框 13、內距 8×10

  /* ---------------- 甜甜圈共用風格（Andy 2026-10-06：「所有的圓餅圖風格都 Follow 產業地圖內的圓餅風格」，DECISIONS #331）----------------
     範本＝產業地圖「成交值占比」。全站不論 ECharts 或手畫 SVG 的圓餅／甜甜圈，視覺與互動參數都從這一份取，
     不准各圖自己寫一套（以前管理區的功能使用占比用淡粉色盤、滑過沒有外框，扇區分不出來）。
       · 環：內 68%／外 92%，扇區間隙 1.2°、圓角 6px、扇區邊框 1px（面板色）；內側一圈細軌道（內 65%～65.8%，ink3 22%）
       · 滑過：外擴 4px、外框 3px（ink 色）、其餘扇區不淡化；動畫 200ms（≤ 240）
       · 中心兩行字：上＝名稱（12～12.5px、ink3），下＝大百分比（等寬、粗體、邊長 ≥ 200 固定 28px、更小才縮（最小 20））；滑過換成那一塊的，滑開還原
       · 配色：飽和的分類色盤（深淺各一組）；「其他」＝ink3 38% 灰
       · 提示框：A.tip 底，標題粗體＝名稱，下面「值（占比）」「漲跌（紅漲綠跌，有才寫）」，有下一層才寫一句「點一下…」
       · 圖例：右側一列一項（色塊｜名稱｜值｜占比）；卡寬 < 420 才退到下面（照 #328） */
  const DONUT_COLORS = {
    /* 10-08 暗色提亮（見 style_guide 第十七節）：同色相、明度拉到 L≈68–80，在 #0b1220 上對比 ≥7，未選中疊 .5 透明度仍保有色相 */
    dark: ['#5b9dff', '#ff8a6b', '#34d6c0', '#e8b06e', '#f58bbd', '#b39bff', '#f5c842', '#84e05a', '#3fd0f7', '#a9b8d8'],
    light: ['#2f5fb3', '#d9482b', '#1f8f82', '#8a5a2b', '#cf4a86', '#6f4fc2', '#b8860b', '#4a8a15', '#0b7fa6', '#5d6b88'],
  };
  const DONUT = {
    R_IN: 68, R_OUT: 92, PAD_ANGLE: 1.2, RADIUS: 6, BORDER: 1, BORDER_HI: 3, SCALE: 4, MS: 200,
    TRACK: [65, 65.8], SIDE_MIN: 420, MIN: 160,
    /* 提示框跟在游標外側（背離圓心那一側）。★ 以「離圓心更遠」為準：算出提示卡矩形後，若碰到半徑 avoid×R 的圓（中心字與內圈）就沿「圓心→游標」方向往外推到不碰為止。
       avoid＝要避開的圓半徑占整個圖半徑的比例：單圈甜甜圈＝內徑（R_IN）；兩圈的時鐘＝內圈外緣。 */
    tipPosFor(avoid, extra) {
      return function (pt, params, dom, rect, size) {
        const W = size.viewSize[0], H = size.viewSize[1], w = size.contentSize[0], h = size.contentSize[1], cx = W / 2, cy = H / 2, rc = Math.min(W, H) / 2 * avoid;
        const dx = pt[0] - cx, dy = pt[1] - cy, len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len;
        let x = dx >= 0 ? pt[0] + 14 : pt[0] - w - 14, y = dy >= 0 ? pt[1] + 14 : pt[1] - h - 14;
        if (Math.abs(dx) < W * 0.18) x = pt[0] - w / 2;
        const hit = () => { const nx = Math.max(x, Math.min(cx, x + w)), ny = Math.max(y, Math.min(cy, y + h)); return Math.hypot(nx - cx, ny - cy) < rc + 6; };
        for (let k = 0; k < 60 && hit(); k++) { x += ux * 6; y += uy * 6; }
        /* 還要避開 extra(dom) 給的矩形（例如圖例）：碰到就改放游標左側／上方（四種組合挑第一個不碰圓也不碰矩形的） */
        const rs = extra ? (extra(dom) || []) : [];
        const bad = (xx, yy) => { const nx = Math.max(xx, Math.min(cx, xx + w)), ny = Math.max(yy, Math.min(cy, yy + h));
          return Math.hypot(nx - cx, ny - cy) < rc + 6 || rs.some(q => xx < q.r && xx + w > q.l && yy < q.b && yy + h > q.t); };
        if (rs.length && bad(x, y)) {
          const cand = [[pt[0] - w - 14, y], [x, pt[1] - h - 14], [pt[0] - w - 14, pt[1] - h - 14], [pt[0] - w / 2, pt[1] - h - 14], [pt[0] - w - 14, pt[1] + 14],
            [pt[0] - w / 2, cy - Math.min(W, H) / 2 - h - 6], [pt[0] - w / 2, cy + Math.min(W, H) / 2 + 6], [cx - Math.min(W, H) / 2 - w - 6, pt[1] - h / 2]];   // 最後三個：環的正上方／正下方／左外側
          const ok2 = cand.find(c => !bad(c[0], c[1])); if (ok2) { x = ok2[0]; y = ok2[1]; }
        }
        return [x, y];
      };
    },
    tipPos(pt, params, dom, rect, size) { return DONUT.tipPosFor(DONUT.R_IN / 100)(pt, params, dom, rect, size); },
    colors() { return DONUT_COLORS[theme() === 'light' ? 'light' : 'dark']; },
    color(i) { const c = DONUT.colors(); return c[i % c.length]; },
    other() { return hexA(CH.ink3, .38); },
    /* 一個扇區的資料項：color 沒給就依序號取色盤；isOther 用灰；hi＝是不是滑過的那一塊 */
    item(d, i, hi) {
      const col = d.color || (d.isOther ? DONUT.other() : DONUT.color(i));
      const { color, isOther, ...rest } = d;
      return { ...rest, itemStyle: { color: col, borderColor: hi ? CH.ink : CH.panel, borderWidth: hi ? DONUT.BORDER_HI : DONUT.BORDER } };
    },
    /* 兩個 series（主環＋內側軌道）。o 會蓋到主環上（data、cursor…）；滑過外框由原生 emphasis 負責 */
    series(o) {
      return [{ type: 'pie', radius: [DONUT.R_IN + '%', DONUT.R_OUT + '%'], center: ['50%', '50%'], minAngle: 2, padAngle: DONUT.PAD_ANGLE,
        avoidLabelOverlap: false, label: { show: false }, labelLine: { show: false },
        itemStyle: { borderRadius: DONUT.RADIUS },
        emphasis: { scale: true, scaleSize: DONUT.SCALE, label: { show: false }, itemStyle: { borderColor: CH.ink, borderWidth: DONUT.BORDER_HI } },
        ...o },
      { type: 'pie', radius: [DONUT.TRACK[0] + '%', DONUT.TRACK[1] + '%'], center: ['50%', '50%'], silent: true, animation: false,
        label: { show: false }, labelLine: { show: false }, tooltip: { show: false }, emphasis: { disabled: true },
        itemStyle: { borderRadius: 0 }, data: [{ name: '_track', value: 1, itemStyle: { color: hexA(CH.ink3, .22) } }] }];
    },
    /* 提示框內容。o：{ valLabel: '成交值'、val: 已格式化的值、pct: 占比、chg: 漲跌 %（可省）、hint: '點一下…'（可省）}*/
    tipHtml(name, o) {
      return `<b>${fmt.esc(name)}</b><br>${o.valLabel || '值'} ${o.val}（${fmt.n(o.pct, 1)}%）`
        + (o.chg != null ? `<br>漲跌 <span style="color:${upDown(o.chg)}">${fmt.pct(o.chg)}</span>` : '')
        + (o.hint ? `<br><small>${fmt.esc(o.hint)}</small>` : '');
    },
    /* 中心兩行字（S＝甜甜圈邊長 px）。top:'middle'＋圓心 50%，不管容器怎麼變都跟圓心對齊 */
    center(t1, t2, S, frac) {
      const ff = 'Noto Sans TC, sans-serif', innerD = S * (frac || DONUT.R_IN / 100);   // 內圈（洞）直徑 px
      /* ★ 中心字一律在內徑 70% 以內（Andy 16:35：時鐘內圈小，「3,706 次」壓到扇格）：基準字級邊長 ≥ 200 → 28，再依「數字行」估算寬度縮到放得進去（ASCII 約 0.62em、中文 1em），下限 12 */
      const base = S >= 200 ? 28 : Math.max(20, Math.round(S * 0.115)), em = Array.from(String(t2).replace(/[{}|]/g, '')).reduce((a, c) => a + (c.charCodeAt(0) < 128 ? 0.62 : 1), 0) || 1;
      const bFs = Math.max(12, Math.min(base, Math.floor(innerD * 0.7 / em))), aFs = S < 200 ? 12 : 12.5;
      return [{ text: `{a|${String(t1).replace(/[{}|]/g, '')}}\n{b|${t2}}`, left: 'center', top: 'middle',
        textStyle: { rich: {
          a: { color: CH.ink3, fontSize: aFs, fontWeight: 400, fontFamily: ff, lineHeight: 20,
            width: Math.round(Math.min(120, innerD * 0.7)), align: 'center', overflow: 'truncate', ellipsis: '…' },
          b: { color: CH.ink, fontSize: bFs, fontWeight: 700, fontFamily: MONO_FF, lineHeight: Math.round(bFs * 1.18), align: 'center' } } } }];
    },
    /* 一般用法：parts＝[{name, value, isOther?, color?, hint?, chg?}]；op＝{ size, fmtVal, valLabel, hint, centerLabel, centerValue, cursor }。
       回傳 { option, tot }。滑過時中心字與外框用 wireHover 接。 */
    option(parts, op) {
      op = op || {};
      const tot = parts.reduce((s, d) => s + (d.value || 0), 0) || 1, S = op.size || 160, fv = op.fmtVal || ((v) => fmt.i(v));
      return { tot, option: {
        tooltip: { ...tip, confine: false, position: DONUT.tipPos, trigger: 'item', formatter: (p) => { const d = parts.find((x) => x.name === p.name) || {};
          return DONUT.tipHtml(p.name, { valLabel: op.valLabel, val: fv(p.value), pct: p.percent, chg: d.chg, hint: d.hint != null ? d.hint : op.hint }); } },
        title: DONUT.center(op.centerLabel || '合計', op.centerValue != null ? op.centerValue : fv(tot), S),
        animationDurationUpdate: DONUT.MS,
        series: DONUT.series({ cursor: op.cursor || 'default', data: parts.map((d, i) => DONUT.item(d, i, false)) }) } };
    },
    /* 「滑過換中心字＋外框」接到一張 ECharts 甜甜圈上（獨立的圖用；產業地圖自己連動長條，不走這支）*/
    wireHover(inst, parts, op) {
      if (!inst) return;
      op = op || {};
      const S = op.size || 160, tot = parts.reduce((s, d) => s + (d.value || 0), 0) || 1, fv = op.fmtVal || ((v) => fmt.i(v));
      const base = [op.centerLabel || '合計', op.centerValue != null ? op.centerValue : fv(tot)];
      const paint = (nm) => { if (inst.isDisposed()) return; const hd = nm ? parts.find((x) => x.name === nm) : null;
        try { inst.setOption({ title: DONUT.center(hd ? hd.name : base[0], hd ? fmt.n(hd.value / tot * 100, 1) + '%' : base[1], S),
          series: [{ data: parts.map((d, i) => DONUT.item(d, i, !!hd && d.name === nm)) }] }); } catch (e) { /* tooltip 與 dispose 競態，下一次 hover 正常 */ } };
      inst.off('mouseover'); inst.off('globalout');
      inst.on('mouseover', (p) => { if (p.seriesIndex === 0) paint(p.name); });
      inst.on('globalout', () => paint(null));
    },
  };

  /* ---------------- 明亮／深色主題（Andy 2026-09-14）----------------
     版面本身全部吃 CSS 變數，換主題是一行 setAttribute 的事。
     麻煩的是圖表：ECharts 與 Lightweight Charts 的顏色是 JS 在畫的當下寫死進去的，
     不會跟著 CSS 變。所以切換時要做三件事：
       1. 把 CSS 變數的值讀回 CH / axisStyle / tip（下次畫圖就是新色）
       2. 把現有的 ECharts 實例全部 dispose（留著的話只會 resize，不會換色）
       3. 清掉 rendered 旗標再跑一次 route()，讓目前這一頁整個重畫
     不用 location.reload() 是因為那會把展開的列、勾選、K 線縮放全部弄掉。 */
  const THEME_KEY = 'tw.theme';
  const theme = () => (document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark');
  function refreshPalette() {
    const s = getComputedStyle(document.documentElement);
    const v = (n, d) => (s.getPropertyValue(n) || '').trim() || d;
    CH.up = v('--rise', '#ff4d6d'); CH.down = v('--fall', '#2ee59d');
    CH.cyan = v('--cyan', '#8fb2f2'); CH.violet = v('--violet', '#b39af0');
    CH.amber = v('--amber', '#ffb454'); CH.lime = v('--lime', '#b5c65a');
    CH.ink = v('--ink', '#fbfaf6'); CH.ink2 = v('--ink-2', '#c8d0e2'); CH.ink3 = v('--ink-3', '#9ba8c4');
    CH.line = v('--line', '#26385f'); CH.grid = v('--grid', 'rgba(255,255,255,.05)');
    CH.panel = v('--chartbg', '#142142');
    // 分類色盤就地換一組（不能換新陣列，L.scolor 之類的地方拿的是同一個參照）
    const src = theme() === 'light' ? PALETTE_LIGHT : PALETTE_DARK;
    PALETTE.length = 0; src.forEach(c => PALETTE.push(c));
    if (L.ready) L.recolor();                 // 族群／環節色要跟著新色盤重算
    axisStyle.axisLine.lineStyle.color = CH.line;
    axisStyle.axisLabel.color = CH.ink3;
    axisStyle.splitLine.lineStyle.color = CH.grid;
    axisStyle.splitLine.lineStyle.type = v('--t4-grid-type', 'solid');   // 設計 v4：科技 HUD 的格線是虛線（theme4.css 的 --t4-grid-type）
    CH.card = v('--panel', '#142142');
    CH.hm = ['--hm-n3', '--hm-n2', '--hm-n1', '--hm-0', '--hm-p1', '--hm-p2', '--hm-p3'].map((n, i) => v(n, CH.hm[i]));
    CH.hmNa = v('--hm-na', CH.hmNa);
    CH.hmV = ['--hm-v1', '--hm-v2', '--hm-v3', '--hm-v4', '--hm-v5'].map((n, i) => v(n, CH.hmV[i]));
    CH.hmT = ['--hm-t1', '--hm-t2', '--hm-t3', '--hm-t4', '--hm-t5'].map((n, i) => v(n, CH.hmT[i]));
    CH.hmInkDark = v('--hm-ink-dark', CH.hmInkDark);
    /* ★ 2026-09-24 設計系統 v2 §2.2：提示框改成半透明＋毛玻璃、圓角 10、柔和陰影。
       透明度是算過的（淺色 86%／深色 88%），參考站的 70% 疊在最深的方塊上次要字只剩 3.71:1。*/
    tip.backgroundColor = v('--tip-bg', 'rgba(20,30,54,.88)');
    tip.borderColor = v('--tip-line', '#3b4f7f');
    tip.borderWidth = theme() === 'light' ? 0 : 1;
    tip.extraCssText = `border-radius:10px;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);box-shadow:${v('--tip-sh', '0 8px 24px -8px rgba(0,0,0,.55)')};`;
    tip.textStyle.color = CH.ink;
    if (window.KUtil && window.KUtil.refreshTheme) window.KUtil.refreshTheme();
  }
  function applyTheme(name, redraw) {
    document.documentElement.setAttribute('data-theme', name === 'light' ? 'light' : 'dark');
    /* 2026-10-18（DECISIONS #360）：這裡不再存檔 —— 換主題有三種來源（手動、自動到點、換風格重畫），
       只有「手動」要記，而且記的是「到下一個切換點為止」，由 setThemeManual() 交給 index.html 的 TWTA 寫。
       沒有 TWTA（index.html 那段被拿掉）才退回舊行為：永久存 tw.theme。 */
    if (!window.TWTA) { try { localStorage.setItem(THEME_KEY, theme()); } catch (e) { /* 私密視窗，忽略 */ } }
    const meta = document.querySelector('meta[name="theme-color"]');
    // 淺色＝--bg（設計系統 v2 第 3 批：#f2efe8 → 暖紙底 #F2EFE8；手機瀏覽器的網址列顏色跟頁底一致）
    if (meta) meta.setAttribute('content', theme() === 'light' ? '#F2EFE8' : '#0e1830');
    const btn = document.getElementById('themeBtn');
    if (btn) { btn.textContent = theme() === 'light' ? '🌙' : '☀'; btn.title = theme() === 'light' ? '切換成深色' : '切換成明亮'; }
    refreshPalette();
    if (!redraw) return;
    stopAllPlay(); prunePlayers();      // 換主題會 dispose 全部圖表，播放中的計時器要先停（只清離開 DOM 的，理由見 route()）
    Object.keys(charts).forEach(k => { try { charts[k].dispose(); } catch (e) { /* 忽略 */ } delete charts[k]; });
    Object.keys(rendered).forEach(k => delete rendered[k]);
    window.dispatchEvent(new CustomEvent('tw:theme', { detail: { theme: theme() } }));
    route();
  }
  /* ★ 2026-10-18 主題自動切換（Andy：「幫我將頁面Default 為 亮色 晚上12:00-05:00 為黑色 網頁手機版都是」，DECISIONS #360）
     · 手動（☀／🌙、外觀面板的深色｜淺色、手機「⋯」裡的明暗，全部都是按 #themeBtn）→ setThemeManual：只算到下一個切換點。
     · 頁面開著跨過 00:00／05:00 要當場換、不用重新整理：
         ① setTimeout 對準下一個切換點（或手動選擇到期的那一刻，兩個其實是同一個時間點）
         ② 每 30 秒再對一次（電腦睡眠喚醒、時區改了、計時器被瀏覽器節流，①都可能晚到或不到）
         ③ 分頁切回前景（visibilitychange）馬上對一次 —— 背景分頁的計時器最慢一分鐘才跑一次
       三條都只做同一件事：TWTA.pick() 跟畫面上的不一樣才整頁換色（applyTheme 會 dispose 圖表重畫，不能每 30 秒白做一次）。*/
  function setThemeManual(m) {
    if (window.TWTA) window.TWTA.set(m);
    applyTheme(m, true);
    armThemeAuto();
  }
  let themeAutoT = 0;
  function themeAutoCheck() {
    const A = window.TWTA; if (!A || A.legacy) return;
    const m = A.pick();
    if (m !== theme()) applyTheme(m, true);
  }
  function armThemeAuto() {
    const A = window.TWTA; if (!A || A.legacy) return;
    clearTimeout(themeAutoT);
    const ms = Math.max(200, A.next() - Date.now() + 300);
    themeAutoT = setTimeout(() => { themeAutoCheck(); armThemeAuto(); }, Math.min(ms, 2147000000));
  }
  function initThemeAuto() {
    const A = window.TWTA; if (!A || A.legacy) return;
    armThemeAuto();
    setInterval(themeAutoCheck, 30000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { themeAutoCheck(); armThemeAuto(); } });
  }
  // 沒東西可畫就把高度收掉，只留一行字 —— 不要留一個 420px 的黑方塊讓人以為壞了
  const empty = (id, msg) => {
    const el = typeof id === 'string' ? document.getElementById(id) : id; if (!el) return;
    const c = echarts.getInstanceByDom(el); if (c) c.dispose();
    el.classList.add('isempty');
    el.innerHTML = `<div class="empty">${msg || '尚無資料'}</div>`;
  };

  /* ---------------- 點了才出現的資訊：點外面就關、按 Esc 也關（Andy 2026-09-24） ----------------
     原話：「不需要"收起"選項，點擊背景即可消除（每個點擊資訊都確保是這樣功能）」。
     以前每個面板各寫一顆「收起 ✕」，外面點了不會關、有的有 Esc 有的沒有 —— 同一件事有好幾種答案。
     改成全站**一份**登記表：面板打開時登記「我是誰、怎麼關」，這裡統一判斷「是不是點到外面」。

     三個判斷，每一個都踩過坑才這樣寫：
       ① **按下（pointerdown）時記「按在哪」，放開後的 click 跑完才真的關**（setTimeout 0）。
          · 只看 click：在面板裡拖滑桿、放開時滑鼠已經在面板外，click 的 target 是共同祖先 → 誤關（DECISIONS #151）。
          · 在 pointerdown 當下就關：面板一收，下面的版面往上縮，放開那一下就點到別的東西上了。
          · 手機上手指滑動捲頁是 pointercancel，不會有 click —— 所以捲頁不會把面板關掉。
       ② **按下到關之間，面板自己被改過（重畫內容、換 hidden）就不關**。
          點另一塊熱力圖方塊＝面板換成另一個族群，不是「關掉」；點象限卡「改善」＝換一段。
          用 MutationObserver 認，不必在每一個「打開的入口」各加一行登記 —— 那種寫法一定會漏。
       ③ 網址（hash）在這之間變了＝使用者去了別的地方，一律不動（換頁本來就會處理）。
     放大罩（#zoomOv）是蓋在整頁上面的另一層：點在罩裡不算點到頁面上的面板外面。*/
  const DZ = [];
  let dzPend = null;
  const dzInside = (e, t) => e.els.some(x => x && x.contains(t))
    || e.ignore.some(s => { try { return !!(t.closest && t.closest(s)); } catch (er) { return false; } });
  const dzOpen = (e) => { try { return !!e.isOpen(); } catch (er) { return false; } };
  function dismissable(el, close, opts) {
    if (!el) return;
    const o = opts || {};
    let e = DZ.find(x => x.el === el);
    if (!e) {
      e = { el, dirty: false, mo: null };
      DZ.push(e);
    }
    e.els = [el].concat(o.also || []);
    e.close = close;
    /* 合併（2026-09-24）：main 那批把「怎麼看 ?」鋪到全站每張卡片上 —— 按某張卡的說明鈕
       不該順手把別的面板（例如題材細節）當成「點外面」關掉；說明盒自己（.howtxt）照舊點外面就關。*/
    /* #twTour（site/tour.js 逐步導覽）：按「下一步」不算點在面板外面 —— 不然導覽正在框的零件小卡、抽屜會被自己的按鈕關掉 */
    /* 2026-10-09（導覽普查1009）：導覽的入口鈕（右上「平台導覽」、頁名旁「導覽」／手機 🧭、手機兩列小選單）也不算點外面 ——
       族群頁的剖析圖就是這裡登記的面板，按「導覽」那一下把它收回「族群總覽」，導覽第二步就框不到圖、卡住 20 秒 */
    /* 2026-10-10：#qcModal（置中升級卡）也不算點外面 —— 今日事件抽屜裡點第 11 則新聞跳出升級卡，關卡片那一下不該順手把抽屜收掉 */
    e.ignore = (o.ignore || []).concat(['#lgBanner', '#lgTour', '#twTour', '#twTourBtn', '#twPageTourBtn', '#twTourPick', '#qcModal'],
      el.classList && el.classList.contains('howtxt') ? [] : ['.howbtn', '.howtxt']);
    e.isOpen = o.isOpen || (() => el.isConnected && !el.hidden && el.getClientRects().length > 0);
    if (!e.mo && typeof MutationObserver !== 'undefined') {
      e.mo = new MutationObserver(() => { e.dirty = true; });
    }
    if (e.mo) {
      /* ⚠ 面板多半是在「重畫內容」的同一段程式裡順手登記的 —— 這時觀察者手上還有剛剛那一批變動沒送出。
         直接 disconnect() 會把它們丟掉，「點另一顆象限卡＝換一段」就會被誤認成「點外面」而關掉（驗收抓到的）。
         所以先把手上的變動收下來記成 dirty；監看的對象沒換就不必重掛。*/
      if (e.mo.takeRecords().length) e.dirty = true;
      const sig = e.els.filter(Boolean);
      if (!e.watch || e.watch.length !== sig.length || e.watch.some((x, i) => x !== sig[i])) {
        e.mo.disconnect();
        sig.forEach(x => e.mo.observe(x, { childList: true, attributes: true, attributeFilter: ['hidden'] }));
        e.watch = sig;
      }
    }
    return e;
  }
  function dzFinish() {
    const p = dzPend; dzPend = null;
    if (!p) return;
    if (location.hash !== p.hash) return;                  // ③ 換頁了
    p.list.forEach(e => {
      if (e.dirty || !dzOpen(e)) return;                    // ② 面板自己換了內容／已經關了
      try { e.close(); } catch (er) { /* 關閉失敗不要卡住其他面板 */ }
    });
  }
  document.addEventListener('pointerdown', (ev) => {
    if (ev.pointerType === 'mouse' && ev.button !== 0) return;      // 右鍵、中鍵不算
    const t = ev.target;
    if (!t || !t.closest) return;
    // 按在頁面捲軸上（target 是 <html>、座標在內容寬度之外）：那是在捲頁，不是點背景
    if (t === document.documentElement && ev.clientX >= document.documentElement.clientWidth) return;
    /* ★ 2026-09-25：標題旁「?」的跳出式說明（#howPop＋背景 #howBack）是蓋在整頁上面的浮層，
       點它的背景＝「關說明」，不是「點面板外面」—— 不然題材剖析圖、個股頁的就地面板會跟著說明一起被收掉。*/
    if (t.closest('#howBack, #howPop')) return;
    const inZoom = !!t.closest('#zoomOv');
    const list = DZ.filter(e => {
      if (!dzOpen(e)) return false;
      if (inZoom && !e.el.closest('#zoomOv')) return false;         // 在放大罩裡點，不動底下頁面的面板
      return !dzInside(e, t);
    });
    list.forEach(e => { e.dirty = false; });
    dzPend = list.length ? { list, hash: location.hash, at: Date.now() } : null;
  }, true);
  document.addEventListener('pointercancel', () => { dzPend = null; }, true);
  document.addEventListener('click', () => { if (dzPend) setTimeout(dzFinish, 0); }, true);
  // 放開之後沒有 click（例如在頁面上按住拖出畫面）：保底 400ms 後照樣判斷一次
  document.addEventListener('pointerup', () => { const p = dzPend; if (p) setTimeout(() => { if (dzPend === p) dzFinish(); }, 400); }, true);
  document.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Escape') return;
    // 跳出式說明開著時，Esc 只關說明（howPop 自己接），底下的面板不動
    const hp = document.getElementById('howPop'); if (hp && !hp.hidden) return;
    const ov = document.getElementById('zoomOv');
    const zoomOpen = !!(ov && !ov.hidden);
    DZ.forEach(e => {
      if (!dzOpen(e)) return;
      if (zoomOpen && !e.el.closest('#zoomOv')) return;             // 放大罩開著時 Esc 先關罩（openZoom 自己接）
      try { e.close(); } catch (er) { /* 同上 */ }
    });
  });
  /* ★ 2026-09-24 效能（Andy：「開啟網頁都會卡頓一陣子」）：ECharts 的 `resize()` **不管尺寸有沒有變都會整張重畫**。
     以前全站好幾個地方「對每一張圖都 resize 一次」—— 視窗 resize 事件（大盤三張圖每畫一次就派一次、事件欄開關也派一次）、
     換頁後的 resizeVisibleCharts、手機換段、說明展開 —— 首次開總覽實測這幾輪白畫就佔掉 400～600ms 的長任務。
     改成一支共用的 `resizeIfChanged()`：容器尺寸跟圖表現在的尺寸一樣就不動；容器藏起來（寬或高是 0）也不動
     （藏起來時 resize 會把圖縮成 100px，等那頁打開又是一塊空白 —— 2026-09-24 抓過一次）。
     ⚠ 只省「白畫」：尺寸真的變了照樣 resize，所以版面、縮放、切分頁的行為一點都沒變。
     ⚠ 容器有 padding 時 getWidth() 會比 clientWidth 小 → 判成「變了」→ 照舊 resize（寧可多畫，不可漏畫）。*/
  function resizeIfChanged(c) {
    if (!c || !c.resize || (c.isDisposed && c.isDisposed())) return false;
    const el = c.getDom && c.getDom(); if (!el) return false;
    const w = el.clientWidth, h = el.clientHeight;
    if (!(w > 0) || !(h > 0)) return false;
    if (c.getWidth() === w && c.getHeight() === h) return false;
    c.resize(); return true;
  }
  const resizeAllCharts = () => { Object.values(charts).forEach(c => { try { resizeIfChanged(c); } catch (e) { /* 已經 dispose 的圖 */ } }); };
  window.addEventListener('resize', resizeAllCharts);
  /* ★ 2026-09-28（設計 v4 收尾）：視窗**寬度**變了就把滑過提示收掉。
     提示框是圖內的絕對定位 div，位置是照舊寬度算的；1440 時停在右側的提示，縮成 1100 之後還留在 1342～1599px，
     整頁多出 7px 橫向捲軸（驗收「總覽摘要卡列」在前面段落把滑鼠留在圖上時重現）。只看寬度：手機捲動時網址列收合
     只改高度，不能因此把使用者剛點出來的提示收掉。*/
  let _tipW = window.innerWidth, _tipT = 0;
  window.addEventListener('resize', () => {
    if (window.innerWidth === _tipW) return;
    _tipW = window.innerWidth;
    const roots = [...document.querySelectorAll('[_echarts_instance_]')];
    roots.forEach(el => { try { const c = echarts.getInstanceByDom(el); if (c) c.dispatchAction({ type: 'hideTip' }); } catch (e) { /* 已經 dispose 的圖 */ } });
    /* 光 hideTip 不夠：ECharts 收提示只把它設成 visibility:hidden／opacity:0，**位置照舊**，
       隱形的框一樣會把頁面撐寬（實測 #heat 裡那個還在 1342～1599px）。等收起動畫跑完，把收起來的提示框歸位到圖的左上角；
       下次滑過 ECharts 會自己重算位置。認法：圖根節點底下 z-index 9999999 的那個 div（ECharts 的 HTML 提示框）。*/
    clearTimeout(_tipT);
    _tipT = setTimeout(() => document.querySelectorAll('[_echarts_instance_] > div').forEach(d => {
      if (d.style.zIndex !== '9999999') return;
      const cs = getComputedStyle(d);
      if (cs.visibility === 'hidden' || cs.opacity === '0' || cs.display === 'none') { d.style.transform = 'none'; d.style.left = '0px'; d.style.top = '0px'; }
    }), 350);
  });
  /* ★ 2026-09-24 效能：**首屏以外的卡片延後畫**（Andy：「開啟網頁都會卡頓一陣子」）。
     以前總覽／資金流向一進來就把整頁十幾張圖**在同一個任務裡**全部畫完 —— 實測首次開總覽那一個任務 1.4 秒、
     資金流向 1.5 秒，這段時間整頁點不動、捲不動。其中一半是還在畫面下方、使用者根本還沒捲到的卡片。
     `whenNear(el, fn)`：卡片已經在畫面裡（或離畫面不到 NEAR_PX）→ 當場畫，跟以前一模一樣；
     還在下面 → 等它捲近了（IntersectionObserver）才畫；使用者沒捲，也會在瀏覽器**閒下來**時一張一張補畫
     （requestIdleCallback，每張各自一個任務，最慢 NEAR_IDLE_MAX 毫秒內一定畫）。
     所以功能一個都沒少：只是「畫的順序」從「全部一起」變成「看得到的先、看不到的閒了再畫」。
     ⚠ 同一個容器重排（換主題重畫、篩選改了）時，以最後一次交代的為準（Map 以元素為鍵），不會畫兩次舊的。*/
  const NEAR_PX = 240, NEAR_IDLE_MAX = 2500;
  const _near = new Map();
  let _nearIO = null, _nearIdle = 0;
  function runNear(el) {
    const fn = _near.get(el); if (!fn) return;
    _near.delete(el);
    if (_nearIO) _nearIO.unobserve(el);
    try { fn(); } catch (e) { console.warn('延後畫的卡片失敗', el && el.id, e); }
  }
  function nearIdle() {
    if (_nearIdle || !_near.size) return;
    const ric = window.requestIdleCallback || ((f) => setTimeout(f, 120));
    _nearIdle = ric(() => {
      _nearIdle = 0;
      /* ★ 2026-10-03 電腦版子分頁：資金流向／熱力圖裡「別的子分頁」的卡是 display:none —— 閒下來也不偷畫，
         等切到那個子分頁、卡片露出來（IntersectionObserver 會叫）才畫，這才是「各子分頁只畫自己的卡」。
         只限掛 l4 的電腦版、只限這兩頁：手機分段導覽藏起來的段落照舊閒下來就補畫（行為不變）。 */
      const sub = (document.documentElement.classList.contains('l4') || document.documentElement.classList.contains('m4')) && document.documentElement.hasAttribute('data-l4sub');
      let pick = null;
      for (const el of _near.keys()) {
        if (sub && !el.getClientRects().length && el.closest('#v-flow, #v-heatmap')) continue;
        pick = el; break;
      }
      if (!pick) return;                 // 剩下的全是藏起來的子分頁卡：等 IntersectionObserver
      runNear(pick);
      nearIdle();
    }, { timeout: NEAR_IDLE_MAX });
  }
  // 讓出主執行緒一次：等下一幀畫完再接著做（分頁在背景時 rAF 不跑，用 setTimeout 保底，不會卡住）
  const yieldFrame = () => new Promise(r => {
    let done = false; const go = () => { if (!done) { done = true; setTimeout(r, 0); } };
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(go);
    setTimeout(go, 100);
  });
  function whenNear(el, fn) {
    if (!el || typeof IntersectionObserver === 'undefined') { fn(); return; }
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.top < window.innerHeight + NEAR_PX && r.bottom > -NEAR_PX) { _near.delete(el); fn(); return; }
    if (!_nearIO) _nearIO = new IntersectionObserver((es) => es.forEach(e => { if (e.isIntersecting) runNear(e.target); }),
      { rootMargin: NEAR_PX + 'px 0px' });
    _near.set(el, fn);
    _nearIO.observe(el);
    nearIdle();
  }
  /* 瀏覽器縮放（Ctrl +/-）會改 devicePixelRatio，而 ECharts 是在 init 當下記住 DPR 的。
     只呼叫 resize() 的話畫布尺寸對了、內部座標還是舊 DPR，結果就是「圖縮到中間一小塊、周圍一片黑」
     （Andy 縮小視窗後熱力圖變一小塊就是這個）。DPR 一變就整個丟掉重建，沒有別的解法。 */
  let _dpr = window.devicePixelRatio || 1;
  (function watchDPR() {
    const onChange = () => {
      const d = window.devicePixelRatio || 1;
      if (d !== _dpr) {
        _dpr = d;
        Object.keys(charts).forEach(k => { try { charts[k].dispose(); } catch (e) { /* 已經沒了 */ } delete charts[k]; });
        Object.keys(rendered).forEach(k => delete rendered[k]);
        route();
      }
      try { matchMedia(`(resolution: ${d}dppx)`).addEventListener('change', onChange, { once: true }); }
      catch (e) { /* 舊瀏覽器沒有這個 media query，退回只靠 resize */ }
    };
    onChange();
  })();
  /* 滾輪放大：Andy 要「可以用滾輪放大，但縮小最多就是原始畫面」。
     三個關鍵：
     1. 不用 CSS transform 縮放 —— 那是把畫好的點陣圖拉大，字會糊。
        改成把內容的寬高乘上倍率，ECharts 用新尺寸重畫，放多大都清楚；SVG 本來就是向量。
     2. **外框高度在放大時鎖死**。不鎖的話卡片會被撐成 4 倍高，整頁版面都被推開
        （Andy：「放大部份會影響到整頁面」）。放大只在框內發生，框外的版面完全不動。
     3. 倍率下限是 1（原始畫面）；已經 1 倍還往下滾就不攔 wheel，讓頁面正常往下捲。 */
  function wheelZoom(box, opts) {
    if (!box || box._zoom) return box && box._zoom;
    const o = Object.assign({ max: 4, onZoom: null }, opts || {});
    // 捲動層自己包一層，徽章才不會跟著內容捲走
    let pane = box.querySelector(':scope > .zpane');
    if (!pane) {
      pane = document.createElement('div'); pane.className = 'zpane';
      while (box.firstChild) pane.appendChild(box.firstChild);
      box.appendChild(pane);
    }
    const inner = pane.firstElementChild; if (!inner) return null;
    let k = 1, baseH = 0, calm = 0;
    box.classList.add('zwrap');
    const badge = document.createElement('div');
    badge.className = 'zbadge'; badge.textContent = '滾輪放大';
    box.appendChild(badge);
    /* ★ 2026-09-24（審查 R4）：角標以前只寫「雙擊還原」，可是雙擊的第一下會先被圖當成「點方塊」而跳頁
       （產業熱力跳到族群頁、題材熱力展開細節），使用者照著提示做反而被帶走。
       修法兩層：① 放大時有一顆真的「還原」鈕（徽章 pointer-events:none 點不到，所以另外做一顆按鈕）；
       ② 放大狀態下，圖上的單擊導頁一律經過 defer() 延後 260ms，這段時間內收到雙擊就取消（見下面 defer）。*/
    const reset = document.createElement('button');
    reset.type = 'button'; reset.className = 'zreset'; reset.textContent = '還原 1×';
    reset.title = '縮放還原成原始大小'; reset.setAttribute('aria-label', '縮放還原成原始大小'); reset.hidden = true;
    box.appendChild(reset);
    let pend = null;
    const cancelPend = () => { if (pend) { clearTimeout(pend); pend = null; } };
    const setK = (nk) => {
      nk = Math.max(1, Math.min(o.max, nk));
      if (Math.abs(nk - k) < 0.001) return false;
      if (!baseH) baseH = inner.clientHeight || inner.offsetHeight || 320;
      k = nk;
      if (k <= 1.001) {
        inner.style.width = ''; inner.style.height = ''; pane.style.height = '';
        box.classList.remove('zoomed');
      } else {
        pane.style.height = baseH + 'px';           // ← 外框高度鎖住，卡片不會被撐高
        inner.style.width = (k * 100) + '%';
        inner.style.height = Math.round(baseH * k) + 'px';
        box.classList.add('zoomed');
      }
      badge.textContent = k <= 1.001 ? '滾輪放大　·　放大後可拖曳' : k.toFixed(1) + '×　拖曳移動　·　雙擊或按「還原」';
      reset.hidden = k <= 1.001;
      if (o.onZoom) o.onZoom(k);
      return true;
    };
    pane.addEventListener('wheel', (e) => {
      const zin = e.deltaY < 0;
      /* 已經是原始大小又繼續往下滾 → 交還給頁面捲動。
         但「剛剛才還原成 1 倍」的那一瞬間不能馬上交還：使用者手還在滾，
         一放手整頁就被帶著往下衝（Andy：「還原成正常大小 他會導致整體頁面往下」）。
         所以還原後留 450ms 的緩衝，這段時間內的 wheel 一律吃掉，停手後才恢復正常捲動。 */
      if (!zin && k <= 1.001) {
        if (Date.now() < calm) { e.preventDefault(); e.stopPropagation(); calm = Date.now() + 450; }
        return;
      }
      e.preventDefault(); e.stopPropagation();
      const r = pane.getBoundingClientRect();
      const ox = e.clientX - r.left, oy = e.clientY - r.top;
      const px = (pane.scrollLeft + ox) / k, py = (pane.scrollTop + oy) / k;
      if (!setK(k * (zin ? 1.18 : 1 / 1.18))) return;
      if (k <= 1.001) { calm = Date.now() + 450; pane.scrollTo({ left: 0, top: 0 }); return; }
      pane.scrollLeft = px * k - ox; pane.scrollTop = py * k - oy;
    }, { passive: false });

    /* 放大後用游標直接抓著圖移動（Andy：「需要新增游標抓取可以移動功能」）。
       只在放大時生效，1 倍時不攔，才不會影響點方塊看成分股那些互動。 */
    let drag = null;
    pane.addEventListener('pointerdown', (e) => {
      if (k <= 1.001 || e.button !== 0) return;
      drag = { x: e.clientX, y: e.clientY, l: pane.scrollLeft, t: pane.scrollTop, moved: false, id: e.pointerId };
      box.classList.add('grabbing');
    });
    pane.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.abs(dx) + Math.abs(dy) < 4) return;   // 小抖動還算點擊
      if (!drag.moved) { drag.moved = true; try { pane.setPointerCapture(drag.id); } catch (err) { /* 忽略 */ } }
      e.preventDefault();
      pane.scrollLeft = drag.l - dx; pane.scrollTop = drag.t - dy;
    });
    const endDrag = (e) => {
      if (!drag) return;
      // 真的拖過就把接下來那一次 click 吃掉，不然放開手會順便點到圖上的方塊
      if (drag.moved) { pane.addEventListener('click', (c) => { c.stopPropagation(); c.preventDefault(); }, { capture: true, once: true }); }
      try { pane.releasePointerCapture(drag.id); } catch (err) { /* 忽略 */ }
      drag = null; box.classList.remove('grabbing');
    };
    pane.addEventListener('pointerup', endDrag);
    pane.addEventListener('pointercancel', endDrag);
    pane.addEventListener('pointerleave', endDrag);

    const toOne = () => { cancelPend(); setK(1); pane.scrollTo({ left: 0, top: 0 }); calm = Date.now() + 450; };
    box.addEventListener('dblclick', toOne);
    reset.addEventListener('click', (e) => { e.stopPropagation(); e.preventDefault(); toOne(); });
    reset.addEventListener('dblclick', (e) => e.stopPropagation());
    /* 圖上的點擊處理（跳頁／展開）包一層 defer：
       1 倍時照舊立刻執行（沒有「雙擊還原」這回事，不必讓使用者等）；
       放大時先等 260ms —— 雙擊的兩下 click 都會進來，第二下進來時就把第一下取消，接著 dblclick 還原。
       260ms 是瀏覽器雙擊判定（多數 300～500ms）與「單擊感覺不到延遲」之間的折衷。*/
    const defer = (fn) => {
      if (k <= 1.001) { cancelPend(); fn(); return; }
      if (pend) { cancelPend(); return; }
      pend = setTimeout(() => { pend = null; fn(); }, 260);
    };
    box._zoom = { reset: () => { cancelPend(); setK(1); pane.scrollTo({ left: 0, top: 0 }); }, defer, get scale() { return k; } };
    return box._zoom;
  }

  /* 圖上的點擊交給所在縮放框決定要不要延後（見 wheelZoom 的 defer）；沒有縮放框就立刻執行。*/
  const zoomClick = (box, fn) => { const z = box && box._zoom; if (z && z.defer) z.defer(fn); else fn(); };

  /* ★ 2026-10-09（Andy：「點擊LOGO 會顯示LOGO圖」）：點左上角 LOGO（含手機頂欄、側邊抽屜的頭像）跳出整張 LOGO 大圖；
     點任何地方、✕ 或 Esc 收起。capture 階段攔下，.brand 上原本「點一下回總覽」的 onclick 不會跟著觸發（點站名照舊回總覽）。*/
  (function logoLightbox() {
    let box = null;
    const close = () => { if (box) box.hidden = true; };
    const open = () => {
      if (!box) {
        box = document.createElement('div'); box.className = 'logobox'; box.id = 'logoBox'; box.hidden = true;
        box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', '哩股哩股 LOGO');
        box.innerHTML = '<img src="brand/' + (document.documentElement.getAttribute('data-theme') === 'light' ? 'logo-1024.webp' : 'logo-1024-d.webp') + '?v=1110c" alt="哩股哩股 LOGO"><button type="button" aria-label="關閉">✕</button>';
        box.addEventListener('click', close);
        document.body.appendChild(box);
      }
      box.hidden = false;
    };
    document.addEventListener('click', (e) => {
      /* 2026-10-09 帳本 79（Andy：「LOGO放大功能只有在側邊藍打開才有，上方的是回總攬功能」）：手機（html.m4）只有側欄抽屜裡的頭像放大，
         頂欄頭像不攔 → 走 .brand 原本的 onclick 回總覽。桌機（非 m4）照舊：左上角 LOGO 放大。 */
      const sel = document.documentElement.classList.contains('m4') ? '.m4brand picture' : '.brand .logo, .m4brand picture';
      const t = e.target.closest && e.target.closest(sel);
      if (!t) return;
      e.preventDefault(); e.stopPropagation(); open();
    }, true);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && box && !box.hidden) close(); });
  })();
  const goStock = (code) => { location.hash = '#stock/' + code; };
  /* ★ 2026-10-08（Andy 313）熱力圖方塊要跳到別的分頁一律走這支：Plus 以上（含站主、管理員、預覽版）照跳，
     訪客／註冊會員跳 quota.js 的升級卡、網址不動。quota.js 沒載入（舊快取）就照舊跳。*/
  /* 2026-10-10 總覽的頁內下鑽（漲跌家數點長條展開清單）也算「總覽點擊」：Plus 以上才有（heat.link；Andy：「下方清單拿掉」「單純點擊無效」）*/
  const ovLinkOk = () => !window.TwQuota || !window.TwQuota.heatLinkOk || window.TwQuota.heatLinkOk();
  const hmGo = (to, fn) => (window.TwQuota && window.TwQuota.heatGo ? window.TwQuota.heatGo(to, fn) : (fn ? fn() : (location.hash = to), true));
  window.goStock = goStock;

  // ---------------------------------------------------------------- 全站互通：任何股票／族群／產業鏈／題材名稱都可點
  // 資料載入後建索引；各頁用 L.stock()/L.group()/L.theme() 產生連結，永遠連到同一個地方。
  /* ★ 2026-10-07（Andy：「只要是 ETF 名稱旁邊都著名 月 雙月 季 年 無配息 等資訊」）：配息頻率小徽章，全站共用一支。
     · 資料只讀 etf.json 的 freq（ETF 專區卡片同一個欄位，管線依近年配息次數判定）；**沒有 freq 的 ETF 不畫**，不用名稱或分類去猜。
       「不配息」也只認 freq＝不配息（div_none 是「問過 FinMind 沒有配息紀錄」，新掛牌的主動式也會中，不能當成不配息）。
     · 樣式與配色照 ETF 卡片那一款（etfpage.js 的 .fq.fqtag：實心色底、粗體 11.5px 膠囊），色票搬到 :root 的 --fqb-*，全站同一組。
     · 只有「00 開頭」的代號才可能是 ETF（台股 ETF 代號一律 00xx／00xxx／00xxxA），其他代號直接回空字串，不必等 etf.json。
     · etf.json 還沒載入時先輸出一個空的佔位 span（data-fq-code），載入後 fqFill() 把畫面上所有佔位換成徽章或拿掉 ——
       呼叫端維持同步字串拼接，不用每一處都改成 async。*/
  const FQB_K = { 月配: 'm', 雙月配: 'b', 季配: 'q', 半年配: 'h', 年配: 'y', 不配息: 'n' };
  let fqMap = null, fqLoading = null;
  const fqHTML = (f) => `<span class="fqbdg fqc-${FQB_K[f]}" data-fq="${f}" title="配息頻率：${f}（依最近幾次除息的間隔中位數）">${f}</span>`;
  function fqFill(root) {
    if (!fqMap) return;
    (root || document).querySelectorAll('[data-fq-code]').forEach(e => { const f = fqMap.get(e.dataset.fqCode); if (f) e.outerHTML = fqHTML(f); else e.remove(); });
  }
  function fqEnsure() {
    if (fqMap || fqLoading) return fqLoading;
    /* ★ 2026-10-07 開頁速度第二輪：改讀管線另出的小檔 etf_freq.json（{代號: 頻率}，約 4KB，口徑＝etf.json 的 freq 原樣拷貝），
       不再為了一個小徽章在首屏抓整份 etf.json（gzip 後 184KB）。已經載過 etf.json（先去過 ETF 專區）就直接用它；
       小檔讀不到（舊資料、預覽分支吃正式站資料）才退回整份 etf.json。*/
    const fromEtf = (e) => { const m = new Map(); ((e && e.items) || []).forEach(x => { if (x && FQB_K[x.freq]) m.set(String(x.code), x.freq); }); return m; };
    fqLoading = Promise.resolve().then(async () => {
      if (D.etf && D.etf.items) return fromEtf(D.etf);
      const f = await loadLite('etf_freq');
      if (f && typeof f === 'object' && !Array.isArray(f)) { const m = new Map(); Object.keys(f).forEach(c => { if (FQB_K[f[c]]) m.set(String(c), f[c]); }); return m; }
      return fromEtf(await load('etf', { fallback: null }));
    }).then(m => { fqMap = m; }).catch(() => { fqMap = new Map(); }).then(() => fqFill(document));
    return fqLoading;
  }
  function freqBadge(code) {
    code = String(code || '');
    if (!/^00\d{2,4}[A-Z]?$/.test(code)) return '';
    if (fqMap) { const f = fqMap.get(code); return f ? fqHTML(f) : ''; }
    fqEnsure();
    return `<span class="fqbdg-ph" data-fq-code="${fmt.esc(code)}"></span>`;
  }
  window.freqBadge = freqBadge;
  const L = {
    gname: {}, gid: {}, gchain: {}, gcolor: {}, gidx: {}, cname: {}, cgroup: {}, cmarket: {}, ctheme: {}, chains: {}, overlay: {}, scolor: {}, sidx: {}, gsegs: {}, sgroups: {}, all: [], ready: false,
    // 環節色：讀的當下才從 PALETTE 取，這樣切主題就會跟著換
    segColor(id) { const i = this.sidx[id]; return i == null ? '#8ea0c4' : PALETTE[i % PALETTE.length]; },
    /* 族群色被十幾個地方直接讀 L.gcolor[gid]，一個個改成函式風險太大，
       所以改成「換主題時整包重算一次」。順序照舊：先照族群索引配色，
       有對應供應鏈環節的再用環節色蓋過去（剖析圖、環節標籤、族群卡片要同色）。*/
    recolor() {
      Object.keys(this.gidx).forEach(gid => { this.gcolor[gid] = PALETTE[this.gidx[gid] % PALETTE.length]; });
      Object.keys(this.sidx).forEach(sid => { this.scolor[sid] = this.segColor(sid); });
      Object.keys(this.gsegs).forEach(gid => { this.gcolor[gid] = this.segColor(this.gsegs[gid][0]) || this.gcolor[gid]; });
    },
    /* ★ 2026-10-07 開頁速度第二輪：開站分兩段 init —— 先用 link_index.json（族群順序／鏈名／環節色骨架，約 3KB）
       畫總覽，首屏畫完再抓整份 industry_map／supply_chain／candidates 重新 init 一次。第二次要從空白重建
       （init 裡有「已經有就不覆蓋」的判斷，疊上去結果會跟一次 init 不同），所以先原地清空（不換物件，別處拿著參照也沒事）。*/
    reset() {
      ['gname', 'gid', 'gchain', 'gcolor', 'gidx', 'cname', 'cgroup', 'cmarket', 'ctheme', 'chains', 'overlay', 'scolor', 'sidx', 'gsegs', 'sgroups']
        .forEach(k => { const o = L[k]; Object.keys(o).forEach(x => { delete o[x]; }); });
    },
    init(im, gt, cands, th, sc, all) {
      const gs = [];
      if (im) { (im.chains || []).forEach(c => { L.chains[c.id] = c.name; if (c.overlay) L.overlay[c.id] = 1; (c.groups || []).forEach(g => gs.push({ ...g, chain: c.id })); }); (im.industries || []).forEach(g => gs.push({ ...g, chain: 'industry' })); }
      (gt || []).forEach(g => gs.push({ id: g.group_id, name: g.group_name, chain: g.chain, members: [] }));
      gs.forEach((g, i) => { if (!L.gname[g.id]) { L.gname[g.id] = g.name; L.gid[g.name] = g.id; L.gchain[g.id] = g.chain; L.gidx[g.id] = i; L.gcolor[g.id] = PALETTE[i % PALETTE.length]; } (g.members || []).forEach(m => { if (!L.cname[m.code]) { L.cname[m.code] = m.name; L.cgroup[m.code] = g.id; } if (m.market) L.cmarket[m.code] = m.market; }); });
      (cands || []).forEach(c => { L.cname[c.code] = c.name; if (c.group_id) L.cgroup[c.code] = c.group_id; if (c.market) L.cmarket[c.code] = c.market; });
      // 全市場索引：每一檔上市櫃股票都有個股頁，搜尋與連結都以這份為準
      L.all = all || [];
      L.all.forEach(c => { if (c.name) L.cname[c.code] = c.name; if (c.group_id) L.cgroup[c.code] = c.group_id; if (c.market) L.cmarket[c.code] = c.market; });
      ((th && th.themes) || []).forEach(t => (t.members || []).forEach(m => { (L.ctheme[m.code] = L.ctheme[m.code] || []).push({ id: t.id, name: t.name }); if (!L.cname[m.code]) L.cname[m.code] = m.name; }));
      // 供應鏈環節的顏色是全站唯一：剖析圖零件、環節色標、關聯圖、族群卡片、族群連結的圓點都用它
      // 記索引而不是記色碼：色碼在載入當下就固定了，切主題不會跟著換（見 segColor）
      // ★ 索引一律吃 color_idx（YAML 的原始順序），不吃陣列位置。
      //   陣列是依 layer 排過序的，在前面的 layer 插一個新環節，後面每一個既有環節的
      //   位置都會 +1，全站環節顏色會一起被洗掉。color_idx 由 loader.py 在排序前記下。
      ((sc && sc.segments) || []).forEach((sg, i) => { const ci = (sg.color_idx == null ? i : sg.color_idx); L.sidx[sg.id] = ci; L.scolor[sg.id] = PALETTE[ci % PALETTE.length]; });
      ((sc && sc.companies) || []).forEach(c => (c.groups || []).forEach(gn => { const gid = L.gid[gn]; if (!gid || !c.segment) return; const a = (L.gsegs[gid] = L.gsegs[gid] || []); if (!a.includes(c.segment)) a.push(c.segment); const b = (L.sgroups[c.segment] = L.sgroups[c.segment] || []); if (!b.includes(gid)) b.push(gid); }));
      // 沒有台股直接對應的環節（HBM、雲端業者）也要點得到東西：接到最相近的族群
      /* ★ 2026-09-21：族群換成 tide-tw.app 的 110 個板塊，這張表的右邊全部要跟著換。
         舊的 8 個 id（memory / networking / ic_design / advanced_packaging / pcb_abf /
         server_thermal / optical_comm / silicon_ip / handset_chain）已經不存在 ——
         留著不會報錯，只會讓產業鏈剖析圖上那幾個環節**點下去列不出任何台股**，
         而且畫面看起來完全正常，沒有人會覺得它壞了。
         下面每一格的對映都用 `loader.load()` 驗過目標 id 真的存在。
         thermal 接兩格是因為 tide 把散熱拆成液冷與氣冷，環節沒拆，所以要聯集。
         ccl 目前借用 ic_substrate —— tide 的 110 個名字裡**沒有 CCL 銅箔基板**，
         這是已知缺口（見 docs/tide_110_boards.md），等 Andy 查到 tide 把台光電放哪一格再改。*/
      const FALLBACK = { hbm: ['hbm'], hyperscaler: ['ai_server_odm'], switch: ['switch_wireless', 'ai_server_odm'], ic_design: ['hpc_network_ic'], foundry: ['foundry'], adv_pkg: ['ai_adv_packaging'], osat_test: ['osat'], abf_pcb: ['ic_substrate'], ccl: ['ic_substrate'], thermal: ['liquid_cooling', 'air_cooling'], power: ['server_psu'], optical: ['optical_module'], assembly: ['ai_server_odm'], ip_eda: ['ip_asic'],
        // 一般電子鏈這兩格只有外商（康寧／Apple／SpaceX），沒有台股節點，
        // 不接 fallback 的話點下去列不出任何東西。
        display_material: ['panel'], brand_operator: ['smartphone'],
        /* 2026-10-04（DECISIONS #320）：矽晶圓／第三代半導體補的環節裡，這四格沒有台股節點（只有 note 或只有外商），
           不接 fallback 的話點下去列不出任何東西：多晶矽、長晶爐與熱場耗材 → 用它們的矽晶圓族群；SiC／GaN 基板 → 第三代半導體；
           功率 IDM（Infineon 等外商）→ 類比與功率 IC 設計族群。 */
        poly_silicon: ['silicon_wafer'], crystal_equip: ['silicon_wafer'], wbg_substrate: ['wide_bandgap'], power_idm: ['analog_power_ic'] };
      Object.entries(FALLBACK).forEach(([seg, gids]) => { if (!L.scolor[seg]) return; gids.filter(g => L.gname[g]).forEach(g => { const b = (L.sgroups[seg] = L.sgroups[seg] || []); if (!b.includes(g)) b.push(g); const a = (L.gsegs[g] = L.gsegs[g] || []); if (!a.includes(seg)) a.push(seg); }); });
      L.recolor();
      L.ready = true;
    },
    stock(code, name, o) { o = o || {}; const n = name || L.cname[code] || ''; return `<a class="lk lk-stock ${o.cls || ''}" href="#stock/${code}" title="看 ${fmt.esc(n)} 個股頁">${o.codeFirst ? `<span class="code">${code}</span>${fmt.esc(n)}` : `${fmt.esc(n)}<span class="code">${code}</span>`}</a>${o.fq === false ? '' : freqBadge(code)}`; },
    group(gid, name, o) { o = o || {}; if (!gid) return fmt.esc(name || ''); const n = name || L.gname[gid] || gid; const col = L.gcolor[gid] || '#8ea0c4'; return `<a class="lk lk-group ${o.cls || ''}" href="#industry/group/${gid}" title="看「${fmt.esc(n)}」族群成分股" style="--c:${col}">${o.dot === false ? '' : '<i></i>'}${fmt.esc(n)}</a>`; },
    groupByName(name, o) { const gid = L.gid[name] || (L.gname['ind_' + name] ? 'ind_' + name : null); return gid ? L.group(gid, name, o) : fmt.esc(name || ''); },
    chain(cid, name, o) { o = o || {}; const n = name || L.chains[cid] || ({ industry: '法定產業別' })[cid] || cid; return `<a class="lk lk-chain ${o.cls || ''}" href="#industry/${cid}" title="看整條產業鏈">${fmt.esc(n)}</a>`; },
    // ★ 2026-09-24：題材併進熱力圖分頁，連結直接指新位置（舊的 #themes/<id> 仍會被 route() 導過來）
    theme(id, name, o) { o = o || {}; return `<a class="lk lk-theme ${o.cls || ''}" href="#heatmap/theme/${id}" title="看題材">${fmt.esc(name)}</a>`; },
    themesOf(code) { return (L.ctheme[code] || []).map(t => L.theme(t.id, t.name)).join(''); },
    back() { return `<a class="lk lk-back" data-back="1" href="#" title="回上一頁">← 返回</a>`; },
  };
  window.Link = L;
  // 連結在表格列／卡片裡：點連結走連結，不要再觸發列的 onclick（Ctrl／中鍵仍可開新分頁）
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a.lk'); if (!a) return;
    e.stopPropagation();
    if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (a.dataset.back) { e.preventDefault(); if (history.length > 1) history.back(); else location.hash = '#industry'; return; }
    const h = a.getAttribute('href'); if (h && h.startsWith('#')) { e.preventDefault(); if (location.hash === h) route(); else location.hash = h; }
  }, true);


  /* ---------------------------------------------------------------- 排序 × 即時
     即時層（live.js 的 paint）每分鐘會把畫面上的收盤／漲跌**就地**改掉。
     表格如果正照著這兩欄排序，順序不會跟著換 —— 表頭還標著 ▲／▼，
     但那一欄已經不是排好的了。Andy 2026-09-15 的兩張截圖就是這個：
     同一張成分股表，標著「漲跌 ▲」，值卻是 -1.21 / -3.45 / -5.89 / -3.07 / -6.44。

     兩件事一起做才會對：
       1. liveMerge：排序**之前**先把即時值疊回列資料，排的就是使用者看到的數字
       2. onLive：即時層更新完之後再重排一次（只有正照著即時欄排序時才需要） */
  const LIVE_KEYS = ['close', 'chg_pct'];
  function liveMerge(rows) {
    const q = (window.Live && window.Live.quotes) || null;
    if (!q || !rows) return rows;
    rows.forEach(r => {
      const v = r && r.code ? q[r.code] : null;
      if (!v) return;
      if (v.price != null) r.close = v.price;
      if (v.chgPct != null) r.chg_pct = v.chgPct;
    });
    return rows;
  }
  /** 綁在某個元素上：即時層更新就呼叫 fn。
   *  兩個地雷都要避開：
   *   1. **同一個元素只能掛一次** —— 重排會再呼叫一次 onLive，每次都掛新的話
   *      監聽器會 1→2→4→8 指數成長，一次即時更新就重畫幾十遍，整頁卡住
   *      （2026-09-15 第一版就是這樣，把「更新」鈕卡成 disabled）。
   *   2. 但每次都要用**最新的 closure**（它抓著當下的排序狀態），所以放 WeakMap 覆蓋。
   *  元素離開畫面（換頁）時自己解除監聽。 */
  /* 拉 Bar（Andy 2026-09-18：RRG 的 5/10/20 天、族群佔比河流、族群×法人都要改成拖曳）。
     全站共用同一支，這樣四張圖的互動語彙一致 —— 而不是每張圖各長一個樣子。
     · 拖的當下就重畫（input），手感才連續；離手才寫 localStorage，免得拖一次寫幾十筆
     · 選過就記住，換頁回來還是同一個天數 */
  function rangeBar(box, o) {
    box = typeof box === 'string' ? document.getElementById(box) : box;
    if (!box) return null;
    const min = o.min, max = o.max, step = o.step || 1;
    let v = o.value != null ? o.value : max;
    /* ★ 2026-09-20 修掉一個一直沒人看到的 bug：以前寫
         `const s = +localStorage.getItem(o.key); if (s >= min && s <= max) v = s;`
       `localStorage.getItem` 沒存過會回 `null`，而 `+null === 0` ——
       所以只要這支拉Bar 的 min 是 0，第一次打開就會被當成「使用者上次選了 0」。
       資金分流樹的「看哪一天」min 就是 0，於是**第一次打開看到的是 60 天前那一天**，
       不是最新；而且因為畫面本身完全正常，沒有人會覺得它壞了。
       一定要先確認鍵真的存在、而且是個有限數字，才准覆蓋預設值。*/
    if (o.key) {
      try {
        const raw = localStorage.getItem(o.key);
        if (raw != null && raw !== '') { const s = +raw; if (isFinite(s) && s >= min && s <= max) v = s; }
      } catch (e) { /* 私密視窗 */ }
    }
    v = Math.max(min, Math.min(max, v));
    const label = (x) => (o.fmt ? o.fmt(x) : x + ' 天');
    box.classList.add('rbar');
    box.innerHTML = `${o.label ? `<span class="t">${fmt.esc(o.label)}</span>` : ''}`
      + `<input type="range" min="${min}" max="${max}" step="${step}" value="${v}">`
      + `<span class="val"></span>`;
    const inp = box.querySelector('input'), out = box.querySelector('.val');
    const paint = () => { out.textContent = label(+inp.value); };
    paint();
    inp.oninput = () => { paint(); if (o.onChange) o.onChange(+inp.value); };
    inp.onchange = () => { if (o.key) { try { localStorage.setItem(o.key, inp.value); } catch (e) { /* 忽略 */ } } };
    return { get value() { return +inp.value; }, set(x) { inp.value = x; paint(); } };
  }

  /* ---------------------------------------------------------------- 播放拉Bar
     Andy 2026-09-18（圖二/四/六/七/八）：「拉Bar 再多新增 + & - 符號可以調整」
     「具備播放功能，點擊後可以播放我拉Bar 選定的時間」。
     五張圖共用這一支，驗收也只寫一支 check_play()，不要各寫一套。

     做法：包住既有的 rangeBar（不動它），加三顆鈕；改值一律走
     input.value = x → dispatch input + change，這樣原本掛在 rangeBar 上的
     onChange 與 localStorage 寫入完全照舊，播放跟手動拉在行為上分不出來。

     ★ 會自己停的時機（不停的話會對已經 dispose 的 ECharts 實例 setOption 而拋錯）：
       分頁切到背景、換頁（route）、換主題（applyTheme 會 dispose 所有圖表）、
       使用者自己動手拉 Bar。*/
  /* ★ 2026-09-21（Andy：「輪動時鐘 暫停功能壞掉了，無法停止」）—— 量出來的根因在這裡。
     以前這是一個 `Set`，而且**只增不減**，於是有兩個坑：

     ① **同一個值被兩支拉Bar 控制，暫停只停得掉自己那一支。**
        「看哪一天」在卡片上是 `#rotBack`、在放大視窗裡是 `#rotZoomBack`，
        兩支改的是同一個 `rotFrame`。實測（計時器 id ＋ 間隔）：
          卡片按 ▶ → interval 36@420；開放大 → 36@420 還在；
          在放大裡按 ▶ → 36@420 + 48@420（**兩支同時在跑**）；
          在放大裡按 ⏸ → 只剩 36@420；ESC 關掉放大 → 36@420 **繼續跑**，
          「幾天前」3 秒內從 3 一路跑到 27。
        使用者的感受就是「我明明按了暫停，它還在自己跑」。
     ② 容器被重畫（`rangeBar` 每次都 `box.innerHTML = …`）之後，舊的 api 還留在集合裡，
        指著一個已經被拔掉的 `<input>`。今天還沒有人這樣用，但放大視窗每開一次就留一筆。

     改法：**以容器元素當 key**（同一個容器只會有一支活著），
     再加一個 `group`＝「這支在控制哪個值」。同一個 group 一次只准一支在播，
     而按 ⏸ 停的是**整個 group**，因為使用者按的是「停下這個時鐘」，
     不是「停下我手上這顆按鈕」。*/
  const _players = new Map();          // 容器元素 → api
  /* 只清掉已經離開 DOM 的播放器（2026-10-07 播放器1007，取代原本的 `_players.clear()`）。*/
  function prunePlayers() {
    _players.forEach((p, el) => { if (!el.isConnected) { try { p.stop(); } catch (e) { /* 忽略 */ } _players.delete(el); } });
  }
  function anyPlaying() { let on = false; _players.forEach((p, el) => { if (el.isConnected && p.playing()) on = true; }); return on; }
  /* 播放停下來時：背景存檔更新若被延後過（見 swrSettle），現在補套用。放到下一個工作，讓「停」這一格先畫出來。*/
  function swrResume() { if (_swrDefer) setTimeout(() => { if (_swrDefer && !anyPlaying()) swrSettle(); }, 0); }
  function stopAllPlay() { _players.forEach(p => { try { p.stop(); } catch (e) { /* 忽略 */ } }); }
  /** 停掉「控制同一個值」的其他播放器（except 傳自己，避免把剛要啟動的那支也停掉）。*/
  function stopPlayGroup(group, except) {
    if (!group) return;
    _players.forEach(p => {
      if (p.group === group && p !== except) { try { p.stop(); } catch (e) { /* 忽略 */ } }
    });
  }
  /* ---------------------------------------------------------------- 即時模式反灰（DECISIONS #283）
     Andy 2026-10-01：「當點選即時功能，旁邊的日期以及時間拉Bar 都需反灰」。
     即時模式只畫「最新那一刻」，這時候拉Bar 還能拖，使用者會以為自己在看某一天，
     其實畫面不是；以前的做法是「拖了就自動退出即時」，等於讓一個不明顯的副作用替他做決定。
     現在改成：即時開著 → 同一排的日期／拉桿／− ＋ ▶ 全部停用並反灰，只留「即時」那顆可按；
     關掉即時才恢復。全站只有這一支在做這件事（輪動時鐘、資金分流樹、live.js 的卡片都叫它），
     不要每張卡各寫一套。容器被 rangeBar／playBar 重建後，呼叫端的 stamp 會再叫一次把狀態補回去。*/
  /* ★ 2026-10-08（Andy：「播放後 拉bAR 需要反灰色 不可控制」）：播放中拉桿、−、＋ 反灰停用，只留 ⏸（停）可按；
     停下或播完由 paint 再叫一次恢復。樣式跟即時模式（#283 livedim）共用同一組（.rbar.playdim）。
     停用前的 disabled 狀態記在 data-pdd，恢復時不會把「本來就到底而停用」的 ＋ 誤開。*/
  function playDim(box, on, els) {
    box.classList.toggle('playdim', on);
    els.forEach(el => {
      if (!el) return;
      if (on) { el.disabled = true; el.setAttribute('aria-disabled', 'true'); el.setAttribute('data-pdd', '1'); }
      else if (el.hasAttribute('data-pdd')) { el.removeAttribute('data-pdd'); if (!el.hasAttribute('data-ldd')) { el.disabled = false; el.removeAttribute('aria-disabled'); } }
    });
  }
  const LIVE_DIM_TIP = '即時模式中，關閉即時才能回看歷史';
  function liveDim(box, on) {
    box = typeof box === 'string' ? document.querySelector(box) : box;
    if (!box) return;
    on = !!on;
    /* ★ 2026-10-08 Andy 確認：「滑桿和播放鈕不再變灰：不行」→ 撤回播放器1007b 的例外，
       開著「即時」時，所有拉Bar（含資金分流樹、足跡輪盤）照 #283 反灰停用；要回看歷史先關即時。*/
    if (on) { const p = _players.get(box); if (p) { try { p.stop(); } catch (e) { /* 忽略 */ } } }
    box.classList.toggle('livedim', on);
    box.querySelectorAll('input, button, select').forEach(el => {
      if (el.classList.contains('livebtn')) return;
      if (on) {
        if (!el.hasAttribute('data-ldt')) el.setAttribute('data-ldt', el.title || '');
        if (!el.hasAttribute('data-ldd')) el.setAttribute('data-ldd', el.disabled ? '1' : '0');
        el.disabled = true; el.setAttribute('aria-disabled', 'true'); el.title = LIVE_DIM_TIP;
      } else if (el.hasAttribute('data-ldd')) {
        el.disabled = el.getAttribute('data-ldd') === '1'; el.title = el.getAttribute('data-ldt') || '';
        el.removeAttribute('aria-disabled'); el.removeAttribute('data-ldd'); el.removeAttribute('data-ldt');
      }
    });
    if (on) box.setAttribute('data-livetip', LIVE_DIM_TIP); else box.removeAttribute('data-livetip');
  }
  // live.js 那套卡片（cardOn／tw:livecard）：卡片裡的 .rbar 一律跟著開關走
  window.addEventListener('tw:livecard', (e) => {
    const d = (e && e.detail) || {};
    document.querySelectorAll(`[data-livekey="${d.key}"] .rbar`).forEach(b => liveDim(b, d.on));
  });

  /* ★ 2026-10-05（admin-v2）細項埋點與族群權限的兩個薄包裝：account.js／perm.js 沒載入（或會員功能沒開）時什麼都不做。
     canvas 圖上的點擊沒有 DOM 可以委派，只有這三處（熱力圖方塊、輪盤族群點、排行長條）需要在這裡直接呼叫；
     其他元件的埋點全部在 account.js 用委派監聽（docs/account_analytics.md「細項事件」有完整清單）。*/
  function twT(comp, detail) { try { if (window.TwT) window.TwT(comp, detail); } catch (e) { /* 統計失敗不影響功能 */ } }
  function twGrpBlock(gid, name) { try { return !!(window.TwPerm && window.TwPerm.grpBlock && window.TwPerm.grpBlock(gid, name)); } catch (e) { return false; } }
  /* ★ 2026-10-10 Andy：「資金輪動 跟分流樹 播放功能在此會員不開放」—— 權限鍵 flow.play（features.js；perm.js 把 ▶ 反灰＋旁邊小字）。
     這裡是第二道：所有播放器（playBar／spanBar／dayBar）的 start() 先問一次，不管是哪顆鈕、哪個抽屜、還是程式直接呼叫，都播不起來。
     只管資金輪動（#rotBack）與資金分流樹（#sankeyDays）；本益比河流圖等其他播放器不受影響。*/
  const PLAY_GATED = ['rotBack', 'sankeyDays'];
  /* ★ 2026-10-11（DECISIONS #354，Andy：「功能要曝光度…我們可以開放…但就是限制功能」→「限制次數才對」）：註冊會員開＋每日 3 次。
     真的開始播的那一下才扣一次（TwQuota.use：每按一次 ▶ 算一次；按 ⏸ 停不算、播完自己停不算）；用完 → 播不起來，
     ▶ 反灰＋旁邊「今日 3 次已用完・Plus 以上可增加」由 quota.js 畫（不跳視窗）。*/
  const playOk = (box) => !(box && PLAY_GATED.includes(box.id)) || !window.TwPerm
    || (window.TwPerm.can('flow.play') && (!window.TwQuota || !window.TwQuota.use || window.TwQuota.use('flow.play', box.querySelector('.pb.play'))));
  function playBar(box, o) {
    box = typeof box === 'string' ? document.getElementById(box) : box;
    if (!box) return null;
    // 這個容器上一支播放器先收乾淨（下面 rangeBar 會把它的 <input> 換掉，留著就是幽靈計時器）
    const prev = _players.get(box);
    if (prev) { try { prev.stop(); } catch (e) { /* 忽略 */ } _players.delete(box); }
    // 順手清掉已經離開 DOM 的（放大視窗每開一次就會換一個新容器）
    _players.forEach((p, el) => {
      if (!el.isConnected) { try { p.stop(); } catch (e) { /* 忽略 */ } _players.delete(el); }
    });
    const rb = rangeBar(box, o);
    if (!rb) return null;
    const inp = box.querySelector('input');
    const mk = (cls, txt, title) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'pb ' + cls; b.textContent = txt; b.title = title;
      b.setAttribute('aria-label', title);
      return b;
    };
    const bMinus = mk('step', '−', '往前一格');
    const bPlus = mk('step', '＋', '往後一格');
    const bPlay = mk('play', '▶', '播放');
    inp.parentNode.insertBefore(bMinus, inp);
    inp.parentNode.insertBefore(bPlus, inp.nextSibling);
    /* ★ 2026-10-08（Andy：「天數不見了 幫我補上」）：o.ago(v) → 在 ＋ 後面多一格「N 天前／最新」，
       格式跟足跡輪盤的 dayBar 一樣；原本的 .val（日期）照留，兩格並排。*/
    let agoEl = null;
    if (o.ago) { agoEl = document.createElement('span'); agoEl.className = 'ago'; bPlus.parentNode.insertBefore(agoEl, bPlus.nextSibling); }
    box.appendChild(bPlay);
    if (window.Tape && PLAY_GATED.includes(box.id)) box.appendChild(Tape.speedCtl());   // 播放速度拉桿（×1～×5，與今日時間軸共用）

    const lim = () => ({ min: +inp.min, max: +inp.max, st: +inp.step || 1 });
    // 改值走真的事件，才會觸發 rangeBar 既有的 onChange 與 localStorage
    const setV = (x) => {
      const { min, max } = lim();
      x = Math.max(min, Math.min(max, x));
      if (x === +inp.value) return false;
      inp.value = x;
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      inp.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    };
    let timer = null;
    let api = null;                    // start() 會先用到（stopPlayGroup 要排除自己），所以提前宣告
    const paintBtn = () => {
      const { min, max } = lim();
      playDim(box, !!timer, [inp, bMinus, bPlus]);          // 先恢復／停用，下面再依端點決定 − ＋
      bMinus.disabled = !!timer || +inp.value <= min;
      bPlus.disabled = !!timer || +inp.value >= max;
      bPlay.textContent = timer ? '⏸' : '▶';
      bPlay.title = timer ? '暫停' : '播放';
      bPlay.setAttribute('aria-label', bPlay.title);
      box.classList.toggle('playing', !!timer);
      if (agoEl) agoEl.textContent = o.ago(+inp.value);
    };
    /* ★ 2026-10-07 晚（播放真實條件1007）：setInterval → 「畫完一格、瀏覽器真的畫出來，才排下一格」。
       setInterval 不管上一格畫完沒有，時間到就再叫一次：慢機器（或 4 倍降速）一格要 500ms 以上時，
       回呼會在佇列裡排隊、連續幾格之間瀏覽器沒有機會畫畫面，看起來就是圖停住、播完才一口氣跳到最後一天。
       現在每一格都是：等 frame 毫秒 → requestAnimationFrame（這一刻前一格已經被畫出來）→ 換下一格 → 再排下一輪。
       runId 擋掉「已經按了 ⏸ 但 rAF 還在排隊」的那一格。*/
    let runId = 0;
    const sched = () => {
      const id = ++runId;
      timer = setTimeout(() => requestAnimationFrame(() => {
        if (id !== runId || !timer) return;
        tick();
        if (timer && id === runId) sched();
      }), (o.frame || 600) / ((window.Tape && PLAY_GATED.includes(box.id)) ? Tape.speed : 1));
    };
    const stop = () => { if (timer) { clearTimeout(timer); timer = null; runId++; } paintBtn(); swrResume(); };
    /* dir = -1：播放時值**由大往小**跑。
       2026-09-20（Andy A4 第 5 條「輪動時鐘新增播放功能」）加的：
       輪動時鐘那支拉Bar 的值是「幾天前」，所以「時間往前走」＝值往下掉。
       沒有這個方向旗標的話，按播放會從「前一天」跑到「前三十天」——
       等於時光倒流，和他要看的「資金怎麼一路輪過來」剛好相反。*/
    const dirOf = () => (o.dir === -1 ? -1 : 1);
    const tick = () => {
      const { min, max, st } = lim();
      const d = dirOf();
      let nx = +inp.value + st * d;
      /* 播放器1007b（Andy 10-07 21:05：「播放動畫都是到當日數據截止，便不會再進行播放」）：
         以前預設無限循環，播到最後一天又默默跳回第一天，使用者看不出「播完了」。現在一律播到最後一格就停在那一格、
         鈕回 ▶；再按 ▶ 由 start() 從頭重播。要循環的呼叫端得明講 loop: true。*/
      if (d > 0 ? nx > max : nx < min) { if (o.loop !== true) { stop(); return; } nx = d > 0 ? min : max; }
      setV(nx);
      if (o.loop !== true && (d > 0 ? nx >= max : nx <= min)) { stop(); return; }
      paintBtn();
    };
    const start = () => {
      if (timer || !playOk(box)) return;   // 2026-10-10 ▶ 播放權限（flow.play）掛在 start 本身：手機抽屜、程式呼叫 api.start() 也擋
      if (api && box.isConnected) _players.set(box, api);   // 播放器1007：補登記，換頁／即時一定停得到它
      stopPlayGroup(o.group, api);      // 同一個值一次只准一支在播（見 _players 那一段的量測）
      const { min, max } = lim();
      const d = dirOf();
      /* 播放器1007：按下 ▶ 當下就要有一格的反應。以前要等滿一個 frame（資金分流樹 650ms）才動第一格，
         調過日期再按 ▶ 的那半秒畫面完全不動，看起來就是「按了沒反應」。
         已經在尾端 → 從頭那一格就是反應；不在尾端 → 立刻往後走一格。*/
      if (d > 0 ? +inp.value >= max : +inp.value <= min) setV(d > 0 ? min : max);   // 已經在尾端就從頭播
      else setV(+inp.value + lim().st * d);
      sched();
      paintBtn();
    };
    /* 按 ⏸ 停的是**整個 group**：使用者按的是「停下這個時鐘」，
       而同一個時鐘可能同時被卡片與放大視窗兩支拉Bar 推著走。*/
    bPlay.onclick = () => { if (timer) { stop(); stopPlayGroup(o.group, null); } else start(); };
    bMinus.onclick = () => { stop(); setV(+inp.value - lim().st); paintBtn(); };
    bPlus.onclick = () => { stop(); setV(+inp.value + lim().st); paintBtn(); };
    inp.addEventListener('pointerdown', stop);  // 自己動手拉就停播放
    /* 播放器1007：鍵盤方向鍵調拉桿不會有 pointerdown，以前播放會把他剛選的值一格一格蓋掉。
       isTrusted＝真人的操作；setV() 自己派的 input 事件是 false，不會把自己停掉。*/
    inp.addEventListener('input', (e) => { if (e.isTrusted && timer) stop(); paintBtn(); });
    paintBtn();
    api = { get value() { return +inp.value; }, set(x) { setV(x); paintBtn(); },
      stop, start, playing: () => !!timer, el: box, group: o.group || '' };
    _players.set(box, api);
    return api;
  }

  /* ---------------------------------------------------------------- 區間拉Bar（雙把手）
     ★ D1（Andy 2026-09-23：「資金輪動已經有一個時間拉 Bar 幫我合併」）。

     ── 合併前是哪兩條、為什麼該合併 ──
       · `#rotBack`　「看哪一天　− ▬▬ ＋　最新　▶　即時」＝時鐘大圈停在哪一天（＝排行的截止日）
       · `#rankDays`「最近 ▬▬ 20 天　☑ 顯示軌跡」＝排行往回看幾個交易日
       兩條講的是**同一段時間的兩個端點**：一個是結尾、一個是長度。
       分成兩條的代價是使用者得自己在腦袋裡把「截止 5 天前」加「最近 20 天」湊成
       「25 天前～5 天前」—— 那正是「逼使用者自己做兩步推論」。

     ── 合併後的做法 ──
       一條**雙把手的區間桿**，軸是「幾個交易日前」（左邊舊、右邊＝最新）：
         · 右把手（青色）＝**看哪一天**：時鐘大圈停的那一天，也是排行的截止日
         · 左把手（灰色）＝**這一段的起點**：兩個把手中間的距離就是「排行往回看幾天」
       所以一條桿同時把「哪一天」與「回溯幾天」寫在同一個刻度上，讀出來就是一段區間。
       `−` `＋` `▶` 三顆鈕改成**整段一起平移**（長度不變、窗口往前滑），
       那是「看時間怎麼走」最自然的動作，也是原本播放在做的事。

     ── 這四個控制項一個都沒掉（Andy 指定）──
       「最新」＝右把手拉到底時 `.val` 就寫「最新」；`▶ 播放`＝這支自己的播放鈕；
       `即時` 由 `rlvMountBtn()` 照舊掛在同一個容器（`#rotBack`）上；
       `☑ 顯示軌跡` 仍然在旁邊的 `#rotTools`（它是開關不是時間，硬併進來反而讀不懂）。

     ── 刻意付出的代價（寫出來，不要讓下一個人以為是 bug）──
       合併前「截止 30 天前 ＋ 最近 30 天」可以看到 60 天前；現在兩個把手在同一根 0～30 的軸上，
       所以最遠只到 30 個交易日前。取捨的理由：時鐘的軌跡（`rrg.points[].trail`）本來就只有 31 天，
       超過 30 天的那一段**只有排行看得到、時鐘看不到**，兩張並排的圖各講各的時間才是更糟的事。

     ── `ROT_BOARD_WIN` 與這條桿無關（Andy 特別交代）──
       象限卡的「和 5 個交易日前比」是固定窗長，不吃這裡的任何一個值。

     onChange(to, days)：to＝截止日是「幾天前」（0＝最新）、days＝這一段有幾個交易日。*/
  function spanBar(box, o) {
    box = typeof box === 'string' ? document.getElementById(box) : box;
    if (!box) return null;
    // 這個容器上一支播放器先收乾淨（下面會換掉整個 innerHTML，留著就是幽靈計時器）
    const prev = _players.get(box);
    if (prev) { try { prev.stop(); } catch (e) { /* 忽略 */ } _players.delete(box); }
    _players.forEach((pp, elx) => {
      if (!elx.isConnected) { try { pp.stop(); } catch (e) { /* 忽略 */ } _players.delete(elx); }
    });
    const PMAX = o.max != null ? o.max : 30;          // 軸長＝最多看到幾個交易日前
    /* ★ 2026-09-23 修「最舊只到 29 天前」：右把手的 `min` 原本是 **1**，
       而「幾天前」＝ PMAX − 位置，所以最舊只到 29 天前，碰不到規格要的「最新一天～前三十天」。
       改成 `min=0`，位置 0 就是第 30 個交易日前。
       代價寫清楚：位置 0 時左把手已經沒有空間（軸的左端就是 0），
       所以那一格的區間長度只能是 1 天，兩顆滑塊會疊在同一點 ——
       這是「軸只有 30 格」的必然結果，不是壞掉。`.sel` 因此給一個最小寬度，
       免得整條選取帶在最左端憑空消失、看起來像沒選到東西。
       另外把左把手的 `max` 從 PMAX−1 拉齊成 PMAX：兩支 `<input type=range>`
       的 min/max 一致，滑塊才落在**同一個像素刻度**上（原本差一格，兩顆手把會錯開）。
       `min` 仍然是 0 —— 驗收就是照「右把手 max 30、左把手 min 0」在守這條軸。*/
    const readLS = (key, lo, hi, dft) => {
      if (!key) return dft;
      try {
        const raw = localStorage.getItem(key);
        if (raw == null || raw === '') return dft;
        const v = +raw;
        return (isFinite(v) && v >= lo && v <= hi) ? v : dft;
      } catch (e) { return dft; }
    };
    // 內部一律用「位置」p：p = PMAX − 幾天前，所以右邊＝最新，和時間軸的直覺一致
    let days = readLS(o.keyDays, 1, PMAX, o.days != null ? o.days : 20);
    let pHi = PMAX - readLS(o.keyTo, 0, PMAX, o.to != null ? o.to : 0);
    const clamp = () => {
      days = Math.max(1, Math.min(PMAX, Math.round(days)));
      pHi = Math.max(0, Math.min(PMAX, Math.round(pHi)));
      // 起點不可以掉到軸的左邊外面；撞到就縮短區間，不要默默改掉截止日
      if (days > pHi) days = Math.max(1, pHi);
    };
    clamp();
    box.classList.add('rbar');
    box.innerHTML = `${o.label ? `<span class="t">${fmt.esc(o.label)}</span>` : ''}`
      // ★ 「看哪一天」那支**寫在前面**：外面有程式碼用 `box.querySelector('input')` 抓這支拉Bar
      //   的主值（例如驗收腳本），抓到的必須是主角，不是區間起點。視覺上下的疊法由 CSS 決定。
      + '<div class="dual"><span class="track"></span><span class="sel"></span>'
      + `<input class="hi" type="range" min="0" max="${PMAX}" step="1" value="${pHi}"`
      + ' aria-label="看哪一天（這一段的截止日）">'
      + `<input class="lo" type="range" min="0" max="${PMAX}" step="1" value="${Math.max(0, pHi - days)}"`
      + ' aria-label="這一段的起點（往回幾個交易日）"></div>'
      + '<span class="val"></span>';
    const hi = box.querySelector('input.hi'), lo = box.querySelector('input.lo');
    const sel = box.querySelector('.sel'), out = box.querySelector('.val');
    const toDays = () => PMAX - pHi;                  // 截止日是「幾天前」
    const paint = () => {
      hi.value = pHi; lo.value = Math.max(0, pHi - days);
      const a = Math.max(0, pHi - days) / PMAX * 100, b = pHi / PMAX * 100;
      // 最左端那一格兩顆手把會疊在一起，選取帶給 3px 保底，不要整條消失
      sel.style.left = a + '%'; sel.style.width = `max(3px, ${Math.max(0, b - a)}%)`;
      out.textContent = `最近 ${days} 天 · 截止 ${toDays() === 0 ? '最新' : toDays() + ' 天前'}`;
      bMinus.disabled = pHi <= days; bPlus.disabled = pHi >= PMAX;
      bPlay.textContent = timer ? '⏸' : '▶';
      bPlay.title = timer ? '暫停' : '播放（整段往「最新」滑）';
      bPlay.setAttribute('aria-label', bPlay.title);
      box.classList.toggle('playing', !!timer);
    };
    const save = () => {
      try {
        if (o.keyTo) localStorage.setItem(o.keyTo, String(toDays()));
        if (o.keyDays) localStorage.setItem(o.keyDays, String(days));
      } catch (e) { /* 私密視窗 */ }
    };
    const fire = () => { if (o.onChange) o.onChange(toDays(), days); };
    const mk = (cls, txt, title) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'pb ' + cls; b.textContent = txt; b.title = title;
      b.setAttribute('aria-label', title);
      return b;
    };
    const bMinus = mk('step', '−', '整段往回一個交易日');
    const bPlus = mk('step', '＋', '整段往後一個交易日');
    const bPlay = mk('play', '▶', '播放（整段往「最新」滑）');
    const dual = box.querySelector('.dual');
    box.insertBefore(bMinus, dual);
    box.insertBefore(bPlus, dual.nextSibling);
    box.appendChild(bPlay);
    let timer = null;
    let api = null;
    const stop = () => { if (timer) { clearInterval(timer); timer = null; } paint(); swrResume(); };
    /* ★ 順序不能反：**先把使用者拖到的值讀出來，再 `stop()`**。
       `stop()` 會呼叫 `paint()`，而 `paint()` 會把 `<input>` 的值寫回目前的 `pHi`／`days` ——
       先 stop 的話這一行就把使用者剛拖出來的值蓋掉了，讀回來永遠是舊值，
       於是「拖了完全沒反應」（實測：拖到 24，讀回來還是 30）。*/
    // 右把手：拖它＝換截止日，**長度不變**（除非撞到軸的左端，那時只好把長度縮短）
    hi.oninput = () => {
      const v = Math.max(0, Math.min(PMAX, +hi.value));   // 右把手不准跑進左邊那一格
      stop(); pHi = v; if (days > pHi) days = Math.max(1, pHi); paint(); fire();
    };
    // 左把手：拖它＝換這一段有多長（截止日不動）
    lo.oninput = () => {
      const v = Math.max(0, Math.min(PMAX, +lo.value));
      stop(); days = Math.max(1, Math.min(PMAX, pHi - v)); paint(); fire();
    };
    hi.onchange = lo.onchange = save;
    const slide = (d) => {
      const nx = Math.max(days, Math.min(PMAX, pHi + d));
      if (nx === pHi) return false;
      pHi = nx; paint(); fire(); save(); return true;
    };
    bMinus.onclick = () => { stop(); slide(-1); };
    bPlus.onclick = () => { stop(); slide(1); };
    const start = () => {
      if (timer || !playOk(box)) return;   // 2026-10-10 ▶ 播放權限（flow.play）掛在 start 本身：手機抽屜、程式呼叫 api.start() 也擋
      if (api && box.isConnected) _players.set(box, api);   // 播放器1007：補登記
      stopPlayGroup(o.group, api);                    // 同一個值一次只准一支在播
      if (pHi >= PMAX) { pHi = days; paint(); fire(); }   // 已經在最新了就從最舊重播
      timer = setInterval(() => { if (!slide(1)) { pHi = days; paint(); fire(); } }, o.frame || 600);
      paint();
    };
    bPlay.onclick = () => { if (timer) { stop(); stopPlayGroup(o.group, null); } else start(); };
    paint();
    api = {
      get value() { return toDays(); },               // 對外沿用舊語彙：值＝「幾天前」
      get days() { return days; },
      /* set(x)＝「把截止日設成 x 天前」，0～PMAX 全段都成立（含最舊那一天）。
         撞到軌道左端時**優先保住他要的那一天**，把區間長度縮短，不要默默改掉截止日。*/
      set(x) {
        const np = PMAX - Math.max(0, Math.min(PMAX, +x || 0));
        if (days > np) days = Math.max(1, np);
        pHi = np; paint();
      },
      setDays(k) {
        days = Math.max(1, Math.min(PMAX, +k || 1));
        if (pHi < days) pHi = days;
        paint();
      },
      stop, start, playing: () => !!timer, el: box, group: o.group || '',
    };
    _players.set(box, api);
    return api;
  }

  /* ---------------------------------------------------------------- 日期區間拉Bar（雙把手，2026-10-04）
     Andy：「族群 × 法人」上方兩條拉桿「最近 N 天」＋「截止 日期」要**合併成一條**。
     兩條講的是同一段時間的長度與結尾，使用者得自己把「最近 20 天」＋「截止 08-29」
     換算成「08-01～08-29」—— 這正是「逼使用者做兩步推論」。改成一條桿、兩顆把手：
       · 左把手＝起日、右把手＝截止日，兩把手之間＝期間（選取帶把那一段塗亮）
       · 旁邊一行直接寫「YYYY-MM-DD ～ YYYY-MM-DD（N 個交易日）」，不用換算
     視覺沿用 spanBar 的 `.dual`（同一套雙把手語彙），但軸是**真的日期**而不是「幾天前」，
     而且刻意**沒有 − ＋ ▶**：族群×法人的播放鈕是 2026-09-20 拍板移除的（見 drawInstDays 附近註解）。
     互動規則：
       · 把手撞到另一顆時**推著走**（起日拖過截止日＝兩顆一起移），不會卡死在同一點拖不開
       · 鍵盤：兩支都是原生 `<input type=range>`，Tab 到把手後 ←→／Home／End 直接可用
       · 記憶：存「截止日是幾個交易日前」＋「期間幾天」，不存日期字串 —— 明天多一天資料時，
         選「最新」的人仍然看到最新，而不是被釘在今天
     onChange(from, to)：兩個都是 dates 的 0-based 索引（含頭含尾）。*/
  function dateRangeBar(box, o) {
    box = typeof box === 'string' ? document.getElementById(box) : box;
    if (!box) return null;
    const dates = o.dates || [], N = dates.length;
    if (!N) { box.innerHTML = ''; return null; }
    const MAXI = N - 1;
    const readLS = (key, lo, hi) => {
      if (!key) return null;
      try {
        const raw = localStorage.getItem(key);
        if (raw == null || raw === '') return null;
        const v = +raw;
        return (isFinite(v) && v >= lo && v <= hi) ? v : null;
      } catch (e) { return null; }
    };
    const ago = readLS(o.keyTo, 0, MAXI);
    const span0 = readLS(o.keySpan, 1, N);
    let to = MAXI - (ago != null ? ago : 0);
    let from = Math.max(0, to - (span0 != null ? span0 : (o.span || 20)) + 1);
    box.classList.add('rbar', 'drange');
    box.innerHTML = `${o.label ? `<span class="t">${fmt.esc(o.label)}</span>` : ''}`
      // 起日那支寫在前面：外面用 `querySelector('input')` 抓到的是「起點」，拖它＝改期間長度
      + '<div class="dual"><span class="track"></span><span class="sel"></span>'
      + `<input class="lo" type="range" min="0" max="${MAXI}" step="1" value="${from}" aria-label="期間起日">`
      + `<input class="hi" type="range" min="0" max="${MAXI}" step="1" value="${to}" aria-label="期間截止日"></div>`
      + '<span class="val" aria-live="polite"></span>';
    const lo = box.querySelector('input.lo'), hi = box.querySelector('input.hi');
    const sel = box.querySelector('.sel'), out = box.querySelector('.val');
    const paint = () => {
      lo.value = from; hi.value = to;
      const a = MAXI ? from / MAXI * 100 : 0, b = MAXI ? to / MAXI * 100 : 100;
      sel.style.left = a + '%'; sel.style.width = `max(3px, ${b - a}%)`;
      const n = to - from + 1;
      out.textContent = `${dates[from]} ～ ${dates[to]}（${n} 個交易日）`;
      lo.setAttribute('aria-valuetext', `起日 ${dates[from]}`);
      hi.setAttribute('aria-valuetext', `截止日 ${dates[to]}${to === MAXI ? '（最新）' : ''}`);
      box.dataset.from = dates[from]; box.dataset.to = dates[to];
    };
    const fire = () => { if (o.onChange) o.onChange(from, to); };
    const save = () => {
      try {
        if (o.keyTo) localStorage.setItem(o.keyTo, String(MAXI - to));
        if (o.keySpan) localStorage.setItem(o.keySpan, String(to - from + 1));
      } catch (e) { /* 私密視窗 */ }
    };
    lo.oninput = () => { from = Math.max(0, Math.min(MAXI, +lo.value)); if (to < from) to = from; paint(); fire(); };
    hi.oninput = () => { to = Math.max(0, Math.min(MAXI, +hi.value)); if (from > to) from = to; paint(); fire(); };
    lo.onchange = hi.onchange = save;
    /* 兩顆疊在一起（期間＝1 天）時只有上層那顆抓得到。預設 DOM 後寫的「截止日」在上層；
       滑鼠移到兩顆中點的**左邊**就把「起日」抬上來（.lotop），所以疊在一起時往左拖＝拉長期間、
       往右拖＝挪截止日，兩個方向都拖得開。觸控沒有 hover：疊住時上層是截止日，往左拖會推著起日走，
       再往右拖就分開了 —— 不會卡死。*/
    const dual = box.querySelector('.dual');
    dual.addEventListener('pointermove', (e) => {
      if (e.buttons) return;                          // 拖曳中不換層，免得拖到一半手上的把手被換掉
      const r = dual.getBoundingClientRect();
      const p = r.width > 32 ? (e.clientX - r.left - 16) / (r.width - 32) * MAXI : 0;
      box.classList.toggle('lotop', p < (from + to) / 2 || (from === to && p < from));
    });
    paint();
    return {
      get from() { return from; }, get to() { return to; },
      get days() { return to - from + 1; },
      set(f, t) { from = Math.max(0, Math.min(MAXI, f)); to = Math.max(from, Math.min(MAXI, t)); paint(); },
      el: box,
    };
  }

  /* ---------------------------------------------------------------- 足跡輪盤的單一拉Bar（2026-09-24）
     Andy：「時間軸拉Bar 只需要留一個 並且旁邊備註需要改成幾天前，拉Bar 長度至多30天，
     旁邊的排行檢端改成 "幾月幾號~今天日期"」。
     上面那支雙把手的 spanBar（D1）因此退場：它的兩個把手是「截止日」與「起點」，
     使用者得自己把「最近 20 天 · 截止 5 天前」換算成一段日期 —— Andy 要的是一個數字就講完。
     現在只有一個值：**N 天前**（1～30）。
       · 輪盤：點停在**最新**那一天，腳印畫「N 天前 → 最新」那一段
       · 排行：比的也是「N 天前 → 最新」（副標寫成 M/D ～ M/D）
       · ▶ 播放＝回放：點從 N 天前出發、一天一天走回最新（腳印跟著一步一步長出來），走到最新就停。
         播到一半按 ⏸ 就停在那一天（那時象限卡與展開面板也是那一天的）。
         播放時拉Bar 本身不動 —— 動的是「回放到哪一天」（frame），寫在數字旁邊。
     onDays(N)：拖拉Bar／按 − ＋；onFrame(f)：回放的那一天是 f 天前（0＝最新）。*/
  function dayBar(box, o) {
    box = typeof box === 'string' ? document.getElementById(box) : box;
    if (!box) return null;
    const prev = _players.get(box);
    if (prev) { try { prev.stop(); } catch (e) { /* 忽略 */ } _players.delete(box); }
    _players.forEach((pp, elx) => {
      if (!elx.isConnected) { try { pp.stop(); } catch (e) { /* 忽略 */ } _players.delete(elx); }
    });
    const MIN = o.min || 1, MAX = o.max || 30;
    let days = Math.max(MIN, Math.min(MAX, Math.round(+o.value || 20)));
    let frame = Math.max(0, Math.min(days, Math.round(+o.frame0 || 0)));
    box.classList.add('rbar', 'daybar');
    box.innerHTML = `<input type="range" class="days" min="${MIN}" max="${MAX}" step="1" value="${days}" aria-label="看幾天前到最新">`
      + '<span class="val"></span>';
    const inp = box.querySelector('input'), out = box.querySelector('.val');
    const mk = (cls, txt, title) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'pb ' + cls; b.textContent = txt; b.title = title;
      b.setAttribute('aria-label', title);
      return b;
    };
    const bMinus = mk('step', '−', '少看一天'), bPlus = mk('step', '＋', '多看一天');
    const bPlay = mk('play', '▶', '回放：從 N 天前一天一天走到最新');
    box.insertBefore(bMinus, inp); box.insertBefore(bPlus, inp.nextSibling); box.appendChild(bPlay);
    if (window.Tape) box.appendChild(Tape.speedCtl());   // 播放速度拉桿（×1～×5，與今日時間軸共用）
    let timer = null, api = null;
    const paint = () => {
      inp.value = days;
      const d = o.dateOf && frame > 0 ? o.dateOf(frame) : '';
      /* ★ 2026-10-09（手機監督：管理者 360 寬按 ▶，「20 天前 · 回放 9/10 ⏸ 即時」把整頁撐寬 26px）：
         手機（html.m4）回放中只寫「回放 09-10」（跟資金分流樹的 MM-DD 一致；N 天前看拉桿位置），沒在回放才寫「N 天前」。桌機照舊。*/
      const m4 = document.documentElement.classList.contains('m4');
      const md = m4 && /^\d{1,2}\/\d{1,2}$/.test(d) ? d.split('/').map(x => x.padStart(2, '0')).join('-') : d;
      out.textContent = m4 && frame > 0 ? `回放 ${md || frame + ' 天前'}`
        : `${days} 天前` + (frame > 0 ? ` · 回放 ${d || frame + ' 天前'}` : '');
      playDim(box, !!timer, [inp, bMinus, bPlus]);
      bMinus.disabled = !!timer || days <= MIN; bPlus.disabled = !!timer || days >= MAX;
      bPlay.textContent = timer ? '⏸' : '▶';
      bPlay.title = timer ? '暫停（停在這一天）' : '回放：從 N 天前一天一天走到最新';
      bPlay.setAttribute('aria-label', bPlay.title);
      box.classList.toggle('playing', !!timer);
    };
    const save = () => { if (o.key) { try { localStorage.setItem(o.key, String(days)); } catch (e) { /* 私密視窗 */ } } };
    const stop = () => { if (timer) { clearInterval(timer); timer = null; } paint(); swrResume(); };
    const setDays = (v, fire) => {
      v = Math.max(MIN, Math.min(MAX, Math.round(+v || MIN)));
      const changed = v !== days || frame !== 0;
      days = v; frame = 0; paint();
      if (changed && fire !== false && o.onDays) o.onDays(days);
    };
    const seek = (f) => {                  // 回放到 f 天前（0＝最新）
      frame = Math.max(0, Math.min(days, Math.round(+f || 0))); paint();
      if (o.onFrame) o.onFrame(frame);
    };
    // ⚠ 先讀值再 stop()：stop() 會 paint()，paint() 會把 <input> 寫回舊的 days（spanBar 那段註解踩過同一個坑）
    inp.oninput = () => { const v = +inp.value; stop(); setDays(v); };
    inp.onchange = save;
    inp.addEventListener('pointerdown', () => stop());
    bMinus.onclick = () => { stop(); setDays(days - 1); save(); };
    bPlus.onclick = () => { stop(); setDays(days + 1); save(); };
    const start = () => {
      if (timer || !playOk(box)) return;   // 2026-10-10 ▶ 播放權限（flow.play）掛在 start 本身：手機抽屜、程式呼叫 api.start() 也擋
      if (api && box.isConnected) _players.set(box, api);   // 播放器1007：補登記
      stopPlayGroup(o.group, api);
      if (frame <= 0) seek(days);          // 已經在最新就從 N 天前出發
      else seek(frame - 1);                // 播放器1007：從暫停的那一天接著播，按下去當下就走一格（不要空等一個 step）
      if (frame <= 0) { paint(); return; } // 剛好走到最新：這一格就是最後一格，不必再開計時器
      const every = () => (o.step || 600) / (window.Tape ? Tape.speed : 1);
      const run = () => { timer = setInterval(() => { if (frame <= 0) { stop(); return; } seek(frame - 1); if (frame <= 0) stop(); }, every()); };
      run();
      // 播放中拖速度拉桿：重排計時器（setInterval 的間隔不能中途改）
      const onSpd = () => { if (!timer || !box.isConnected) { window.removeEventListener('tw:speed', onSpd); return; } clearInterval(timer); run(); };
      window.addEventListener('tw:speed', onSpd);
      paint();
    };
    bPlay.onclick = () => { if (timer) { stop(); stopPlayGroup(o.group, null); } else start(); };
    paint();
    api = { get value() { return days; }, get days() { return days; }, get frame() { return frame; },
      set(v) { stop(); setDays(v, false); }, seek: (f) => { stop(); seek(f); },
      stop, start, playing: () => !!timer, el: box, group: o.group || '' };
    _players.set(box, api);
    return api;
  }

  const _liveFns = new WeakMap();
  function onLive(el, fn) {
    if (!el) return;
    _liveFns.set(el, fn);
    if (el.dataset.liveBound) return;
    el.dataset.liveBound = '1';
    const h = () => {
      if (!el.isConnected) { window.removeEventListener('tw:quotes', h); return; }
      const f = _liveFns.get(el);
      if (f) { try { f(); } catch (e) { /* 一張表壞掉不要拖垮整頁 */ } }
    };
    window.addEventListener('tw:quotes', h);
  }

  // ---------------------------------------------------------------- 路由
  /* ★ 2026-09-23：'heatmap'＝產業熱力圖，從 #industry 拆出來的頂層分頁（DECISIONS #252）。
     它跟 'industry' 共用 industry.js 的資料載入，所以路由也交給 window.Industry 處理。*/
  /* ★ 2026-09-24：'themes' 從這裡拿掉 —— 題材併進熱力圖分頁（Andy：「題材內 熱力圖 放到熱力圖分頁」）。
     `#themes` 這個網址仍然有效，route() 一進來就導到 `#heatmap/theme`，見那裡的註解。*/
  // 2026-09-28：'watch'＝自選分頁（導覽列最後一格，取代交付清單的入口；'delivery' 路由照舊留著）
  // 2026-10-05：'etf'＝ETF 專區（site/etfpage.js）、'explore'＝選股策略
  // 2026-10-05（晚）：'earnings'＝財報日曆（site/earnings.js）
  // 2026-10-14：'articles'＝精選文章（site/articles.js）；單篇 #article/<id> 也落在這個 view（見 route() 的 view 對照）
  const VIEWS = ['overview', 'flow', 'market', 'industry', 'heatmap', 'season', 'etf', 'tasks', 'delivery', 'watch', 'portfolio', 'explore', 'earnings', 'articles', 'tc', 'lab', 'flowcheck', 'channels'];
  // 2026-10-03 電腦版資金流向的子分頁（側欄縮排子項；第一個是 #flow 的預設）。layout4.js 的側欄子項用同一份名單
  const FLOW_SUBS = ['rotation', 'sankey', 'inst'];
  const rendered = {};
  /* ★ 2026-09-23：頂層分頁多了「熱力圖」「交付清單」之後，1440 以下這一排就放不下了。
     放不下時**現在這一頁一定要捲進視野** —— 不然使用者會看到一排分頁，卻找不到自己在哪一頁。
     捲的是分頁列自己（設 scrollLeft），不是 scrollIntoView：後者會連整頁一起捲。
     ⚠ 量的是兩個 rect 的差，不是 `on.offsetLeft` —— 後者是相對 offsetParent（頂欄）的座標，
       會多算頂欄左側那一段，捲到底仍然只露出半個分頁（8 個分頁之後才看得出來）。 */
  function centerActiveTab() {
    const strip = document.getElementById('tabs'), on = strip && strip.querySelector('.tab.on');
    if (!strip || !on || strip.scrollWidth <= strip.clientWidth + 2) return;
    const r = on.getBoundingClientRect(), sr = strip.getBoundingClientRect();
    strip.scrollLeft += (r.left - sr.left) - (sr.width - r.width) / 2;
  }
  /* ★ 2026-09-23 UI 精修 #4：分頁列溢出的提示（遮罩 ＋ 左右箭頭）。
     `centerActiveTab()` 只保證「現在這一頁看得到」，它沒有回答另一個問題：
     **右邊（或左邊）還有沒有東西？** 實測 1440px 的 `#tabs`
     scrollWidth 比 clientWidth 多 163～358px，而 `.tabs` 是
     `overflow-x:auto` ＋ `scrollbar-width:none` —— 連捲軸都沒有，
     於是「總覽」或「季節性」整顆分頁被吃掉，而且毫無提示。

     這裡把「還捲得動嗎」量出來，掛成兩個 class 給 CSS 用：
       .ovf-l → 左邊還有（顯示 ‹ ＋ 左緣淡出）
       .ovf-r → 右邊還有（顯示 › ＋ 右緣淡出）
     捲到底那一側的 class 會被拿掉，箭頭與淡出跟著消失 ——
     留著一顆按了沒反應的箭頭比沒有箭頭更糟。
     ⚠ 2px 的容差是給 subpixel 用的：非整數縮放之下 scrollWidth 會比 clientWidth
       多出 0.x px，沒有容差的話會永遠顯示一顆捲不動的箭頭。
     ⚠ 手機（≤820px）`.tabs` 是固定在底部、兩列四顆、完全不捲的，
       量出來 scrollWidth === clientWidth，所以這段在手機自然不會掛上任何 class；
       CSS 那邊另外還有 `@media (min-width:821px)` 守門，兩層都擋。 */
  function syncTabOverflow() {
    const strip = document.getElementById('tabs'), wrap = document.getElementById('tabsWrap');
    if (!strip || !wrap) return;
    /* ★ 2026-10-06（紅字清理）：版面 V2（html.l4，≥821）起 `#tabs` 是左側直排導覽，沒有橫向溢出、箭頭也被 CSS 整顆關掉
       （layout4.css `.tabswrap .tabnav{display:none!important}`）。但視窗從寬縮到 1024 時，這支在 layout4.js 還沒把版型切完的那一格被 resize 叫到，
       量到橫向還捲得動，就留下一個沒人會清的 `ovf-r`（實測 1024：class 有 ovf-r、over 0、箭頭 none）。
       直排導覽下兩個 class 一律拿掉，不再讓它在 DOM 上留著說謊。 */
    if (document.documentElement.classList.contains('l4')) { wrap.classList.remove('ovf-l', 'ovf-r'); return; }
    const max = strip.scrollWidth - strip.clientWidth;
    wrap.classList.toggle('ovf-l', strip.scrollLeft > 2);
    wrap.classList.toggle('ovf-r', strip.scrollLeft < max - 2);
  }
  window.twSyncTabOverflow = syncTabOverflow;     // 驗收腳本要直接叫它
  function initTabNav() {
    const strip = document.getElementById('tabs'); if (!strip) return;
    // 一次捲「看得見的寬度的 ⅔」—— 整頁捲會跳過中間那幾顆，捲太少又要按很多下
    const step = (dir) => strip.scrollBy({ left: dir * Math.max(120, strip.clientWidth * 0.66), behavior: 'smooth' });
    const prev = document.getElementById('tabPrev'), next = document.getElementById('tabNext');
    if (prev) prev.onclick = () => step(-1);
    if (next) next.onclick = () => step(1);
    strip.addEventListener('scroll', syncTabOverflow, { passive: true });
    syncTabOverflow();
  }
  window.addEventListener('resize', centerActiveTab);
  window.addEventListener('resize', syncTabOverflow);
  /* ★ 2026-09-23 手機優先改版 G1／G9（依據 `docs/mobile_audit.md`）：
     390px 量到頂欄需要 528px、而它是 overflow:hidden，於是
     「明亮／深色」只露出 6px、「事件」整顆在畫面外 ——
     今日事件抽屜在手機上**沒有入口**，等於那個功能不存在。

     這裡把那四件事收成一張清單，但**一行邏輯都不重寫**：每一列去按桌機原來那顆鈕。
     理由是這四顆鈕的行為散在三個檔（live.js 的更新與齒輪、app.js 的主題與事件），
     複製一份等於開了四個會各自長歪的分身；以後改一邊，另一邊一定漏。
     代價：桌機那四顆鈕在手機是 display:none，而 `.click()` 對 display:none 的元素
     照樣會派發事件（不是 pointer 事件，不受可見性影響），所以這條路走得通。*/
  function initMore() {
    const btn = document.getElementById('moreBtn'), pop = document.getElementById('morePop');
    if (!btn || !pop) return;
    const close = () => { pop.hidden = true; btn.setAttribute('aria-expanded', 'false'); };
    btn.onclick = (e) => {
      e.stopPropagation();
      /* ★ 2026-10-04 修（手機 390）：今日事件抽屜開著時按「更多」，清單會開在抽屜底下（抽屜住在 #layout 的層疊環境、
         z-index 比清單所在的那層高），「主題」那列被事件篩選列蓋住、點不到。
         要打開清單就先把抽屜收起來 —— 使用者按「更多」就是要做別的事，留著抽屜只會擋住。*/
      if (pop.hidden) {
        const side = document.querySelector('aside.open'), x = document.getElementById('evClose');
        if (side && x) x.click();
      }
      pop.hidden = !pop.hidden;
      btn.setAttribute('aria-expanded', pop.hidden ? 'false' : 'true');
    };
    // 代按：id 對 id，看得出哪一列對應桌機的哪一顆
    // ★ 2026-09-24：mmLive／mmGear 兩列跟著桌機的「更新」「⚙」一起拿掉（Andy：「按鈕更新、設定 版都移除」）。
    //   只拿掉 HTML 不拿掉這裡的話不會壞（下面有 `if (!a) return`），但留著會讓人以為它們還在。
    const proxy = { mmEvents: 'evToggle', mmTheme: 'themeBtn' };
    Object.entries(proxy).forEach(([mine, theirs]) => {
      const a = document.getElementById(mine);
      if (!a) return;
      a.onclick = (e) => {
        e.stopPropagation();
        const t = document.getElementById(theirs);
        if (t) t.click();
        close();          // 按完就收起清單（動作已經完成，留著會擋住畫面）
      };
    });
    document.addEventListener('pointerdown', (ev) => {
      if (pop.hidden) return;
      if (ev.target.closest('#morePop') || ev.target.closest('#moreBtn')) return;
      close();
    }, true);
    window.addEventListener('hashchange', close);
    // 2026-09-24：外面點一下本來就會關（上面那段）；登記進全站那一份是為了多一個 Esc
    dismissable(pop, close, { ignore: ['#moreBtn'] });
  }

  /* ★ 2026-09-23 手機優先改版 G6：橫向可捲的容器要看得出「這裡可以左右滑」。
     量到（390px）：#chainSwitch 362→1151（8 條產業鏈只看得到 3 條）、#dgPick 324→507、
     #dgTools 306→416、#stockTabs 362→510、市場明細表 322→543、總覽的大盤三張圖（G3 改成卡片）。
     這些用 overflow-x:auto 是對的（整頁不准橫向捲），缺的只是提示 —— 缺提示＝內容找不到。

     兩層提示：① `.hsc` 的右緣淡出（純 CSS mask，內容被切掉看得出來）
               ② 容器下面補一行「← 左右滑 →」（`.swipetip`），寫死給看不懂淡出的人。
     ⚠ 只在真的捲得動的時候才掛；捲到頭／捲到底會換成只淡另一邊，
       不然「已經到最右邊了還在淡」會變成假提示。
     ⚠ 用固定的選擇器清單、不用全域掃描：掃 `main *` 在產業鏈頁是上萬個節點，
       而這幾個容器就是量到的全部，寫死才可預期。*/
  /* ★ 2026-09-24 加入 `#skTools`（個股工具列，11 顆鈕改成一列可滑）。
     ⚠ `#skPx`（個股那條釘住的現價列）**刻意不加**：`.hsc` 的淡出是 CSS `mask`，
       它作用在元素的整個盒子 ——**連背景一起淡掉**。釘住的列一旦右緣半透明，
       底下捲過去的工具列就會透出來（實測看到「技術分 88」後面疊著「4時」）。
       釘住的東西必須不透明，所以它只吃 `overflow-x:auto`，不吃淡出與提示列。
     ⚠ `.gpgrid` 曾經也加進來，後來撤回 —— 見 index.html 那段「⑤（撤回）」。*/
  /* ★ 2026-09-24 補一個漏掉的：`.mpager`（分段列）。
     ⚠ **`#skPx` 與 `.mspine` 刻意不加進來** —— 上面那段註解是對的，而且我親手驗過一次：
       把 `#skPx` 加進來之後，捲到工具列剛好滑到價格列底下時（實測重疊 25.6px），
       右緣的工具列「5 秒」那顆晶片**真的從半透明的邊緣透出來**（截圖確認）。
       `.hsc` 用的是 CSS `mask`，它連元素的**背景**一起淡掉，而釘住的列必須不透明。
       所以這兩個改走「不透明的蓋片」那條路（`index.html` 的 `#skPx::after`／`.mspine::after`）：
       看起來一樣是淡出，但它是**蓋**在內容上，不是讓內容透出來。
     ⚠ `.mpager` 可以用 `.hsc`，因為它**不是** sticky —— 底下沒有東西會捲過去。*/
  const SWIPE_SEL = '#chainSwitch,#dgPick,#dgTools,#stockTabs,.tw.cap-lg,.m3-grid,.dgwrap,#themeDiagram,#skTools,.mpager,#v-etf .rettw,#etfCalList';   // 2026-10-08 手機 v2：ETF 報酬比較表（820 寬）與配息清單在手機要有「左右滑」提示
  /* ⚠⚠ 2026-09-23 需求翻轉（Andy：「除了桌面不可以遷就手機 其他你要怎麼優化都可以」）：
     這整套只在 ≤820px 生效。桌機有捲軸、有滾輪、有 hover，本來就看得出來可以捲 ——
     在桌機也掛淡出與提示列，就是替桌機加了它不需要的東西（＝桌機遷就手機）。
     守門寫在這裡**而不是只寫在 CSS**：`.swipetip` 是真的插進 DOM 的節點，
     只靠 CSS 藏起來仍然會改變桌機的 DOM 與後續選擇器（例如 `+`、`:last-child`）。 */
  const SWIPE_MAX = 820;                 // 跟 index.html 的手機斷點同一個數字
  function paintSwipe(el) {
    if (window.innerWidth > SWIPE_MAX) {            // 桌機：把手機留下的痕跡清乾淨，然後什麼都不做
      el.classList.remove('hsc', 'at-start', 'at-both');
      const n = el.nextElementSibling;
      if (n && n.classList && n.classList.contains('swipetip')) n.remove();
      return;
    }
    const can = el.scrollWidth > el.clientWidth + 4;
    el.classList.toggle('hsc', can);
    if (!can) { el.classList.remove('at-start', 'at-both'); }
    else {
      const l = el.scrollLeft > 4, r = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
      el.classList.toggle('at-both', l && r);
      el.classList.toggle('at-start', l && !r);
    }
    /* 文字提示只補給「自己獨佔一列」的容器。
       `#dgTools` 是 `.dgsechead`（flex，寬畫面 nowrap）裡的一個子元素 ——
       在它後面插一個 div 會多一個 flex 子項，把標題那一列擠掉，
       所以它只吃淡出、不吃文字提示。*/
    /* ★ 只吃淡出、不吃文字提示的名單。
       `#dgTools` 的理由見上面（會多一個 flex 子項把標題那一列擠掉）。
       `.mpager` 的理由不一樣：它是**導覽層**，在它後面插一行「左右滑看更多」
       等於把 844 的可視區再吃掉 20px —— 而這整批改版的目的就是把導覽的高度壓下來
       （CSS 註解：「釘住的東西越高，留給圖的畫布就越少」）。
       淡出已經講得出「右邊還有東西」，文字提示在這裡是負收益。 */
    /* 2026-10-09 手機 v2（html.m4，≤640；Andy 指著「← 左右滑看更多 →」那行說拿掉）：手機一律只留右緣淡出、不插提示字（插過的拆掉）；641～820 照舊 */
    if (document.documentElement.classList.contains('m4')) { const n2 = el.nextElementSibling; if (n2 && n2.classList && n2.classList.contains('swipetip')) n2.remove(); return; }
    if (el.id === 'dgTools' || el.classList.contains('mpager')) return;
    const nx = el.nextElementSibling;
    const has = nx && nx.classList && nx.classList.contains('swipetip');
    if (can && !has) {
      const t = document.createElement('div');
      t.className = 'swipetip'; t.textContent = '左右滑看更多';
      el.after(t);
      paintPos(el, t);
    } else if (!can && has) { nx.remove(); }
    else if (can && has) paintPos(el, nx);
  }
  /* ★ 2026-09-24（Andy：「左右滑的卡片要有位置指示，不然不知道還有沒有」）。
     只給「一張一張捲」的卡片列（有 scroll-snap 的那幾個），不給分頁列與表格 ——
     分頁列的「第 3 顆 / 共 8 顆」沒有意義，會變成雜訊。
     位置是量出來的（scrollLeft ÷ 一張的寬度），不是猜的；捲到哪一張就寫哪一張。*/
  const SWIPE_POS = ['m3-grid'];
  function paintPos(el, tip) {
    if (!SWIPE_POS.some(c => el.classList.contains(c))) { tip.removeAttribute('data-pos'); tip.removeAttribute('data-of'); return; }
    const kids = [...el.children].filter(k => k.getBoundingClientRect().width > 1);
    const n = kids.length;
    if (n < 2) { tip.removeAttribute('data-pos'); tip.removeAttribute('data-of'); return; }
    const step = kids[0].getBoundingClientRect().width + 10;      // 卡寬 ＋ gap
    const i = Math.min(n - 1, Math.max(0, Math.round(el.scrollLeft / Math.max(1, step))));
    if (tip.getAttribute('data-pos') !== String(i + 1)) tip.setAttribute('data-pos', String(i + 1));
    if (tip.getAttribute('data-of') !== String(n)) tip.setAttribute('data-of', String(n));
  }
  /* ★ 2026-09-24：**釘住的**橫向可捲列（`#skPx` 個股價格列、`.mspine` 主軸動線）。
     它們不能走 `.hsc`（CSS `mask` 會連背景一起淡掉，底下捲過去的東西會透出來 ——
     實測看得到工具列的「5 秒」晶片），所以淡出改由 index.html 的**不透明蓋片**
     （`::after` ＋ `position:sticky`）畫。這裡只負責一件事：
     **捲到最右邊就把蓋片收掉** —— 「已經到底了還在淡」跟沒有提示一樣糟，
     它會讓人以為右邊永遠還有東西。*/
  const STICKY_SCROLL_SEL = '#skPx,.mspine';
  function paintStickyEnd(el) {
    if (window.innerWidth > SWIPE_MAX) { el.classList.remove('sk-end'); return; }
    const can = el.scrollWidth > el.clientWidth + 4;
    el.classList.toggle('sk-end', !can || el.scrollLeft + el.clientWidth >= el.scrollWidth - 4);
  }
  /* ★ 2026-10-02 卡頓（Andy：「整體畫面卡頓有點多」，DECISIONS #284）：輪動時鐘掃描時，每掃過一個族群點就加一顆聲納圓圈
     （.rotping，CSS 動畫，0.9 秒後拿掉）—— 資金流向頁停著不動也每秒好幾筆 DOM 變動，盯著整頁的觀察者（這支檔兩個、
     live.js、theme4.js、icons.js）每一筆都醒來重做一輪。整批變動「只有聲納圓圈進出」時，這些觀察者要做的事都不受影響，直接略過。*/
  function mutPingOnly(recs) {
    return recs.every(r => { const ns = [...r.addedNodes, ...r.removedNodes];
      return ns.length > 0 && ns.every(n => n.classList && n.classList.contains('rotping')); });
  }
  function initSwipeHints() {
    const scan = () => {
      document.querySelectorAll(SWIPE_SEL).forEach(el => {
        if (!el._swipeWired) {
          el._swipeWired = true;
          el.addEventListener('scroll', () => paintSwipe(el), { passive: true });
        }
        paintSwipe(el);
      });
      /* 2026-10-29 手機按鈕普查：產業鏈關聯圖 #chainMap 在 390 寬是 768～922px 的橫向捲動面板（本來就左右滑），
         但沒有淡出提示，右邊的環節標題被切掉卻看不出能滑。只在手機版（html.m4，≤640）補上右緣淡出（.hsc）；
         桌機與 641～820 完全不掛（沒進 SWIPE_SEL，所以桌機路徑一個字都不動）。 */
      if (document.documentElement.classList.contains('m4')) document.querySelectorAll('#chainMap').forEach(el => {
        if (!el._swipeWired) { el._swipeWired = true; el.addEventListener('scroll', () => paintSwipe(el), { passive: true }); }
        paintSwipe(el);
      });
      document.querySelectorAll(STICKY_SCROLL_SEL).forEach(el => {
        if (!el._stickyWired) {
          el._stickyWired = true;
          el.addEventListener('scroll', () => paintStickyEnd(el), { passive: true });
        }
        paintStickyEnd(el);
      });
    };
    window.twSwipeScan = scan;          // 換頁／重畫之後由 route() 再叫一次
    let t = null;
    // ★ 2026-10-02 卡頓（#284）：整批只是輪動時鐘的聲納圓圈（.rotping）加／拿 → 不重掃（它是 0×0 的絕對定位，不改任何捲動寬度）
    const mo = new MutationObserver((recs) => { if (mutPingOnly(recs)) return; clearTimeout(t); t = setTimeout(scan, 200); });
    const m = document.querySelector('main');
    if (m) mo.observe(m, { childList: true, subtree: true });
    window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(scan, 200); });
    scan();
  }

  /* ============================================================================
     ★ 2026-09-24 手機第二版：資訊架構（量測與依據寫在 `docs/mobile_ia.md`）
     ----------------------------------------------------------------------------
     Andy 的原話：「幫我將手機頁面整理得更直觀順暢，功能分清楚，可以多點頁面沒關係，
     但不要太多文字，整體要看起來舒服 不要發生我看圖 結果用資訊我要一直滑下去來回看，
     會很困擾，可以留下重要資訊就好 ，以圖為主」。

     量到的落差（390×844，可視畫布扣掉頂欄 72 ＋ 底部兩列分頁 ~102 只剩約 670px）：
       · 總覽整頁 9233px：一張卡看完要捲過 4335px 的候選清單才到「市場寬度」
       · 個股整頁 4245px：K 線圖頂在 1024px —— **進頁要先捲 950px 才看得到圖**，
         而現價與技術分在 127～596px，**圖與它的數字相隔 1087px**（他抱怨的那件事）
       · 資金流向 4129px、季節性 6131px、交付清單 11299px

     這一版的三個機制（全部只在 ≤820px 生效，桌機那條路徑一個字都不動）：
       ① `.mpager` 分段導覽 —— 一屏回答一件事，換段用點的（他說「可以多點頁面沒關係」）
       ② `.mmore`  長清單限筆 —— 預設只給前幾筆，其餘按「看全部」展開（收起來，不是刪掉）
       ③ `.mfold`  長說明收合 ＋ 個股頁把「現價那一列」釘在圖的上方（圖與數字同屏）
     ============================================================================ */
  /* ★ 斷點刻意比手機的樣式斷點（820px）**窄**：640px。
     理由是量出來的，不是偏好：既有的驗收有一整批段落是在 **800px** 跑的
     （「800px 時面板掉到圖的下面」「800px／產業鏈圖收合 K 線圖排在產業鏈區塊上面」
       「800px 窄畫面照樣點得到個股標籤」…），那是**把桌機視窗縮一半**的情境，
     不是手機。在那個寬度把內容收進分段列會讓那些斷言全部變紅 —— 而且它們是對的：
     800px 有足夠的寬度一次看完，不需要分段。
     **分段／限筆／收合這一套只給真正的手機寬度（≤640px）**；
     820px 那一批（左右滑提示、底部兩列分頁、字級）維持原樣不動。*/
  const MIA_MAX = 640;
  // ★ 2026-10-09（手機卡頓）：innerWidth 在 DOM 剛改過時會逼瀏覽器排版；matchMedia 同一條 ≤640 界線、不必排版
  const miaMq = window.matchMedia ? window.matchMedia('(max-width: ' + MIA_MAX + 'px)') : null;
  const mIsM = () => (miaMq ? miaMq.matches : window.innerWidth <= MIA_MAX);

  /* 分段表：key ＝ route() 算出來的 `pageKey`（見下面 applyMobileIA 的呼叫點）。
     `sel` 裡的每一個選擇器都是**要一起顯示的元素**；沒有被任何一段列到的東西
     （麵包屑、頁首說明）一律**永遠顯示**，所以漏寫只會多顯示、不會讓東西消失。
     ⚠ 這是刻意的失敗方向：資訊架構改錯最貴的後果是「使用者找不到」，
       所以預設一律偏向「留著」。 */
  /* ★★ 主軸動線（2026-09-24，CEO 拍板）：**首頁＝一條決策動線**，四個問題各自一步。
     ① 錢往哪個族群跑 → ② 那個族群現在貴不貴 → ③ 什麼時候進場 → ④ 有沒有理由不進場
     這不是新發明的東西 —— `CLAUDE.md` 第一段本來就是這樣寫的
     （M1 資金面 ＋ M2 基本面決定方向 → M3 技術面決定時機 → M4 事件面否決），
     以前只是沒有在介面上講出來，所有圖表平鋪在同一頁讓人自己猜順序。
     ⚠ 一個功能都不准消失，只是換一個進得去的位置（對照表寫在 `docs/mobile_ia.md`）。*/
  const MIA_STEPS = ['① 錢往哪跑', '② 貴不貴', '③ 何時進場', '④ 別進的理由'];
  const MIA_STEP_SUB = [
    '錢流進哪個族群、流出哪個族群',
    '大盤與族群的體質：漲的是不是只有權值股，法人在不在裡面',
    '技術面看型態：回檔型態還是突破型態條件成立',
    '新聞、法說、目標價等事件面消息',
  ];
  /* ★ 2026-09-24 積木化 #4（docs/feature_modules.md §4 第 4 項）：分段表不再手寫。
     以前這裡是一張寫死 CSS 選擇器字串的物件表 —— 搬一塊積木要同時改 HTML、render 函式、
     這張表、`_uitest.py` 的段落對照四處，而且四處之間沒有任何東西綁著。
     現在它由 site/modules.js 的積木清單產生（每塊積木自己宣告「在哪一頁、哪一段、哪些 DOM」），
     產生出來的物件形狀跟以前一模一樣（`{ s, n, sel }` 或 `{ n, sel }`），下面的 miaPager 一行都沒改。
     原本寫在這張表旁邊的理由（#ovRotCard 為什麼出現兩次、題材段名為什麼不能改、
     單一產業鏈頁為什麼刻意不分段）都搬到 modules.js 各積木的 `note` 裡了。
     ⚠ modules.js 沒載入時這裡是空表 ＝ 手機不分段、所有東西照常顯示（失敗方向偏向「留著」）。*/
  const MIA_PAGER = (window.TwModules && window.TwModules.pager()) || {};

  /* 目前選到第幾段（每一頁各自記，寫進 localStorage —— 他回到同一頁時停在原地）。*/
  function miaPick(key) {
    try { const v = localStorage.getItem('tw.mia.' + key); if (v != null) return +v || 0; } catch (e) { /* 忽略 */ }
    return 0;
  }
  function miaSave(key, i) { try { localStorage.setItem('tw.mia.' + key, String(i)); } catch (e) { /* 忽略 */ } }

  /* 換段之後圖表要重新量寬度：ECharts／lightweight-charts 在 `display:none` 的容器裡
     量到的寬度是 0，顯示回來不重算就是一張空白圖（2026-09-18 K 線那個 bug 的同一個形態）。
     所以每一次切換都補一輪 resize，而且補兩次（第二次讓版面先安定）。*/
  function miaResize() {
    try { resizeAllCharts(); } catch (e) { /* 忽略 */ }
    // twEcho＝「這是分段自己派的回聲」：下面 applyMobileIA 的 resize 監聽認得它、不再回頭重排一次（#284，見那裡的註解）
    try { const ev = new Event('resize'); ev.twEcho = 'mia'; window.dispatchEvent(ev); } catch (e) { /* 忽略 */ }
  }

  function miaClearPager(host) {
    host.querySelectorAll(':scope > .mspine, :scope > .mpager, :scope > .mnext').forEach(el => el.remove());
    host.querySelectorAll('.mp-off').forEach(el => el.classList.remove('mp-off'));
  }

  /* 建（或更新）一頁的導覽。桌機一律拆掉，連 DOM 節點都不留 ——
     `.mspine`／`.mpager` 是真的插進去的元素，只用 CSS 藏起來仍然會改變桌機的 DOM
     （後續的 `+`、`:first-child` 之類選擇器會被它影響）。

     兩層：**上層是主軸動線的四步（`.mspine`）**，下層是那一步底下的分段（`.mpager`）。
     沒有標 `s` 的分段表（資金流向／個股／產業鏈／題材／季節性）只會畫下層那一條。*/
  /* 手機 v2：每個側欄子分頁要藏的卡（跟 layout4.css／mobile4.css 的 data-l4sub 規則同一份） */
  const M4_SUBHIDE = {
    'flow-rotation': ['#flowSankeyCard', '#flowInstCard', '#flowConcCard'],
    'flow-sankey': ['#flowRotCard', '#flowInstCard', '#flowConcCard'],
    'flow-inst': ['#flowRotCard', '#flowSankeyCard'],
    'heat-industry': ['#themeMapCard', '#themeDetail'],
    'heat-theme': ['#indHeat'],
  };
  /* 手機 v2（html.m4）總覽：舊分段名 → 合併後的組名（Andy 10-08「大盤也是跟市場寬度一樣」「資金輪盤跟分流樹同一個點擊標籤」
     「熱力圖也是上下分」）。miaPager 用它組三組、ovsJump 用它把舊分段名換成組名 —— 只有一份，兩邊不會對不起來。 */
  const M4_OV_SEG = { '大盤': '大盤', '市場寬度': '大盤', '強弱輪動': '資金流向', '資金分流樹': '資金流向', '熱力圖': '熱度', '熱門題材': '熱度' };
  function miaPager(key, prefer) {
    const view = document.querySelector('main .view.on');
    if (!view) return;
    let groups = MIA_PAGER[key];
    if (!groups || !mIsM()) { miaClearPager(view); return; }
    /* ★ 2026-10-08（Andy：「資金輪盤跟分流樹同一個點擊標籤，並且上下分」「大盤也是跟市場寬度一樣，並且放到最左邊」
       「熱力圖也是上下分」「今日事件已經有了，需要拿掉」）：手機 v2 的總覽分段合成三組，每一組兩張圖上下排（中間細線），
       順序：大盤（大盤＋市場寬度）→ 資金流向（輪盤＋分流樹）→ 熱度（熱力圖＋熱門題材）；今日事件從分段拿掉（側欄有「事件」）。 */
    if (document.documentElement.classList.contains('m4') && key === 'overview') {
      const by = (n) => (groups.find(g => g.n === n) || { sel: [] }).sel;
      const grp = (n) => Object.keys(M4_OV_SEG).filter(k => M4_OV_SEG[k] === n).flatMap(by);
      groups = ['大盤', '資金流向', '熱度'].map(n => ({ s: 1, n, sel: grp(n) }));
    }
    /* ★ 2026-10-09（Andy 手機截圖紅框：「熱力圖上面 下面題材」）：手機 v2 題材頁拿掉第二層「題材熱力｜題材細節」分段，
       兩段併成一組上下排（上＝題材熱力圖、下＝該題材的剖析圖，中間一條分隔線，見 mobile4.css 第 30 節）。
       併成一組之後只剩一段 → 下面 found.length < 2 就不出分段列。桌機不走這裡（上一行 mIsM() 已擋）。 */
    if (document.documentElement.classList.contains('m4') && key === 'heatmap') {
      const by = (n) => (groups.find(g => g.n === n) || { sel: [] }).sel;
      /* 2026-12-03：產業＋題材併成同一頁（上產業、下題材），手機一段到底、不出分段列 */
      groups = [{ s: 0, n: '熱力圖', sel: [...by('產業熱力'), ...by('題材熱力'), ...by('題材細節')] }];
    }
    // 每一段實際抓得到的元素（抓不到的略過：例如簡版個股頁沒有 #aiCard）
    /* ★ 2026-10-08 手機 v2（html.m4）：
       ① 不再畫「錢往哪跑／貴不貴／別進的理由」那一排大步驟鈕（.mspine）—— 步驟拍平成一條分段列（s 一律當 0）；
       ② 側欄子分頁（data-l4sub）已經藏掉的卡不列成分段（例如 #flow/rotation 只剩輪動，就不必再出分段列）。 */
    const m4 = document.documentElement.classList.contains('m4');
    const subOff = m4 ? (M4_SUBHIDE[document.documentElement.getAttribute('data-l4sub') || ''] || []) : [];
    const found = groups.map(g => ({ s: m4 ? 0 : (g.s || 0), n: g.n,
        els: g.sel.map(x => view.querySelector(x) || document.querySelector(x)).filter(Boolean) }))
      .filter(g => g.els.length && !g.els.every(el => subOff.some(q => el.matches(q))));
    if (found.length < 2) { miaClearPager(view); return; }   // 只剩一段就沒有分段的意義

    const steps = [...new Set(found.map(g => g.s).filter(Boolean))].sort((a, b) => a - b);
    let step = steps.length ? Math.min(Math.max(miaPick(key + '.step') || steps[0], steps[0]), steps[steps.length - 1]) : 0;
    if (steps.length && !steps.includes(step)) step = steps[0];
    const subsOf = (st) => st ? found.filter(g => g.s === st) : found;
    let subs = subsOf(step);
    let i = Math.min(miaPick(key + '.' + step), subs.length - 1);
    if (i < 0) i = 0;
    /* `prefer`＝「這一次是被連結帶進來的，應該直接看那一段」。
       例：從題材熱力圖點一格會換 hash 成 `#heatmap/theme/<id>`，
       那當然是要看細節，不是停在剛剛那張熱力圖上。*/
    if (prefer) { const k = subs.findIndex(g => g.n === prefer); if (k >= 0) { i = k; miaSave(key + '.' + step, k); } }

    const mk = (cls, tag) => {
      let e = view.querySelector(':scope > .' + cls);
      if (!e) { e = document.createElement(tag || 'nav'); e.className = cls; }
      return e;
    };
    const spine = steps.length ? mk('mspine') : null;
    const bar = mk('mpager');
    const next = mk('mnext', 'button');
    // 順序：主軸 → 分段 → （內容）→ 下一步
    if (spine && spine.parentElement !== view) view.insertBefore(spine, view.firstChild);
    if (bar.parentElement !== view) view.insertBefore(bar, spine ? spine.nextSibling : view.firstChild);
    if (steps.length) { next.type = 'button'; if (next.parentElement !== view) view.appendChild(next); }
    else next.remove();

    const centre = (host, el) => { if (!host || !el) return;
      const l = el.offsetLeft - (host.clientWidth - el.offsetWidth) / 2; host.scrollLeft = Math.max(0, l); };

    const paint0 = () => {
      subs = subsOf(step);
      if (i > subs.length - 1) i = 0;
      /* ⚠ 先算「這一段要顯示哪些元素」的聯集，再一次套用。
         逐段 toggle 會出錯：同一個元素如果同時屬於兩段（例如 `#ovRotCard` 是
         「輪動時鐘」與「資金分流樹」共用的卡片外殼），後面那一段會把前面那一段剛開的又關掉。*/
      const on = new Set((subs[i] || { els: [] }).els);
      found.forEach(g => g.els.forEach(el => el.classList.toggle('mp-off', !on.has(el))));
      /* ★ 2026-09-24 修：**空殼容器要跟著收掉**。
         總覽的卡片是包在 `.grid.g21`／`.grid.g12.eqpair`／`.grid.g2` 這幾層排版容器裡的，
         分段導覽藏的是**卡片**，容器本身沒被藏 —— 於是換一段之後那幾層變成
         「高度 0、但各自還帶 margin-top:16px」的空殼。
         實測（390×844）：第①步殘留 2 個 ＝ 32px、第②④步殘留 3 個 ＝ 48px，
         就是分段列和內容之間那一塊莫名其妙的空白（量到 mpager 底 202 → 內容頂 266）。
         判準寫得很保守：**只收「本來就有元素子項、而且每一個子項都已經不顯示」的容器**，
         沒有元素子項的（分隔線之類）一律不碰 —— 資訊架構改錯最貴的後果是「使用者找不到」。 */
      const managed = new Set(); found.forEach(g => g.els.forEach(el => managed.add(el)));
      [...view.children].forEach(w => {
        if (managed.has(w) || w === spine || w === bar || w === next) return;
        if (w.classList.contains('mspine') || w.classList.contains('mpager')
            || w.classList.contains('mnext')) return;
        const kids = [...w.children];
        if (!kids.length) return;                       // 沒有元素子項 → 不是排版容器，不碰
        /* ★ 手機 v3 補：排版容器可能**套兩層**（總覽的 .ovmain > #ovLeft(.ovcol) > 卡片）——
           只看直接子項的話，#ovLeft 自己沒被藏、高度 0，外層 .ovmain 就留下一個帶 16px 外距的空殼。
           所以往下看一層：子項本身也是「每個元素子項都藏了」的容器，就算它是藏著的。*/
        const offK = (k, d) => k.classList.contains('mp-off') || getComputedStyle(k).display === 'none'
          || (d < 2 && k.children.length > 0 && !managed.has(k) && [...k.children].every(x => offK(x, d + 1)));
        const allOff = kids.every(k => offK(k, 0));
        w.classList.toggle('mp-off', allOff);
      });
      /* 「收合」那顆鈕要跟著它負責的那一塊一起藏：鈕是插在那一塊後面的獨立節點，
         不跟著藏的話會出現「一顆孤零零的鈕，按了畫面什麼都不會變」—— 就是 G7 那個毛病。*/
      document.querySelectorAll('.mfold').forEach(b2 => {
        const prev = b2.previousElementSibling;
        b2.classList.toggle('mp-off', !!(prev && prev.classList.contains('mp-off')));
      });
      // 下層分段列：只有一段就不畫（一顆孤單的晶片是雜訊）
      bar.hidden = subs.length < 2;
      if (bar.dataset.k !== key + ':' + step || bar.children.length !== subs.length) {
        bar.dataset.k = key + ':' + step; bar.innerHTML = '';
        subs.forEach((g, k) => {
          const b = document.createElement('button');
          b.type = 'button'; b.textContent = g.n; b.setAttribute('role', 'tab');
          /* ★ 2026-10-16（Andy iPhone：「首頁的資金圖 和 熱力圖都不見了 重大疏失」）：鈕一律叫「最新一次 miaPager 留下的」切換函式。
             以前 onclick 綁的是建鈕當下那一輪的閉包；之後視窗 resize（iOS 捲動時工具列伸縮就會觸發）又跑一輪 miaPager，
             鈕沒重建（段名、段數一樣）→ 點下去用的是舊一輪的 i／found，跟畫面上這一輪對不起來。 */
          b.onclick = () => { if (bar._go) bar._go(k); else { i = k; miaSave(key + '.' + step, k); paint(); after(); } };
          bar.appendChild(b);
        });
      }
      [...bar.children].forEach((b, k) => { b.classList.toggle('on', k === i);
        b.setAttribute('aria-selected', k === i ? 'true' : 'false'); });
      centre(bar, bar.children[i]);
      if (spine) {
        [...spine.children].forEach((b, k) => { const st = steps[k];
          b.classList.toggle('on', st === step);
          b.setAttribute('aria-selected', st === step ? 'true' : 'false'); });
        centre(spine, spine.children[steps.indexOf(step)]);
        const j = steps.indexOf(step), nx = steps[(j + 1) % steps.length];
        next.textContent = (j === steps.length - 1 ? '回到 ' : '下一步：') + MIA_STEPS[nx - 1] + ' ›';
        next.onclick = () => { step = nx; i = 0; miaSave(key + '.step', nx); paint(); after(); };
      }
    };
    /* ★ 2026-10-16（Andy LINE 內建瀏覽器：總覽「資金流向」「熱度」整塊空白、直接接頁尾）：切段整段包 try/catch。
       中途丟錯時，最常見的殘局是「上一段把外層排版容器（.ovmain）標成 mp-off、這一段還沒來得及拿掉」→ 整塊不見。
       出錯就退回最簡單的顯示方式：只藏別段的卡，選到的卡連同它往上到 .view 的每一層容器一律拿掉 mp-off。 */
    const paint = () => {
      try { paint0(); }
      catch (e) {
        console.warn('手機分段切換失敗，退回簡單顯示', e);
        try {
          const cur = (subsOf(step)[i] || { els: [] }).els, on = new Set(cur);
          found.forEach(g => g.els.forEach(el => el.classList.toggle('mp-off', !on.has(el))));
          cur.forEach(el => { for (let a = el; a && a !== view; a = a.parentElement) a.classList.remove('mp-off'); });
          [...bar.children].forEach((b, k) => b.classList.toggle('on', k === i));
        } catch (e2) { view.querySelectorAll('.mp-off').forEach(el => el.classList.remove('mp-off')); }
      }
    };
    const after = () => {
      // 換段＝換一件事，回到這一段的最上面（不然會停在上一段捲到的位置）
      // 2026-10-08：導覽（tour.js）代按分段時不捲 —— 導覽自己會捲一次到目標，這裡再捲會變成「先跳到頂、再滑下來」
      if (!document.documentElement.dataset.twtHold) window.scrollTo({ top: 0 });
      setTimeout(miaResize, 30); setTimeout(miaResize, 260);
      if (window.twSwipeScan) setTimeout(window.twSwipeScan, 80);
      miaMore();
      setTimeout(() => { try { selfHeal(); } catch (e) { /* 自我檢查不該讓頁面掛掉 */ } }, 450);
    };
    /* ★ 2026-10-16 手機（html.m4）分段自我檢查：選到的那一段，卡片一定要真的看得到、圖一定要畫出來。
       ① 卡片或它往上到 .view 之間的排版容器還掛著 mp-off（空殼收掉的判斷誤判）→ 拿掉；
       ② 卡片裡還在等「捲近了才畫」（whenNear）的圖 → 現在就畫；③ 再 resize 一次（藏著時畫的圖寬度是 0）。
       只在 m4 跑；桌機不走 miaPager（mIsM() 已擋）。 */
    const selfHeal = () => {
      if (!document.documentElement.classList.contains('m4')) return;
      const cur = (subsOf(step)[i] || { els: [] }).els;
      let fixed = 0;
      cur.forEach(el => {
        if (!el.isConnected) return;
        for (let a = el; a && a !== view; a = a.parentElement) if (a.classList.contains('mp-off')) { a.classList.remove('mp-off'); fixed++; }
        _near.forEach((fn, host) => { if (el.contains(host) || host.contains(el)) runNear(host); });
      });
      if (fixed) console.warn('手機分段自我檢查：補開', fixed, '個被藏住的容器');
      miaResize();
    };
    bar._go = (k) => { i = k; miaSave(key + '.' + step, k); paint(); after(); };
    if (spine && (spine.dataset.k !== key || spine.children.length !== steps.length)) {
      spine.dataset.k = key; spine.setAttribute('role', 'tablist');
      spine.setAttribute('aria-label', '決策動線：錢往哪跑 → 貴不貴 → 何時進場 → 別進的理由');
      spine.innerHTML = '';
      steps.forEach(st => {
        const b = document.createElement('button');
        b.type = 'button'; b.setAttribute('role', 'tab');
        b.title = MIA_STEP_SUB[st - 1] || '';
        /* ★ 手機 v3：四步一列四格（上面一行 ①②③④、下面一行名字）—— 現行兩行卡片一次只露一格半。
           這一支（miaPager）本來就只在 ≤640px 跑，桌機不會走到這裡。副標留在 title（長按／讀屏讀得到）。*/
        const [k0, ...nm] = MIA_STEPS[st - 1].split(' ');
        b.innerHTML = '<em>' + k0 + '</em><b>' + nm.join(' ') + '</b>';
        b.onclick = () => { step = st; i = 0; miaSave(key + '.step', st); paint(); after(); };
        spine.appendChild(b);
      });
    }
    bar.setAttribute('role', 'tablist'); bar.setAttribute('aria-label', '這一步底下的分段');
    paint();
    setTimeout(miaResize, 30); setTimeout(miaResize, 300);
    setTimeout(() => { try { selfHeal(); } catch (e) { /* 自我檢查不該讓頁面掛掉 */ } }, 450);
  }

  /* ★ 第①步的關鍵數字：四個象限現在各有幾個族群。
     這是「圖的關鍵數字要緊鄰圖」那條判準的具體落實 —— 總覽那張小時鐘
     （`compact`）刻意不畫象限卡（桌機的設計，不准動），所以手機在標題下面補一列。
     數字來自 `rotStageCounts()`，跟資金流向頁那張大圖**同一個來源**，不另外算一套。*/
  function miaRotKpi() {
    const head = document.getElementById('ovRotHead');
    const old = document.getElementById('ovRotKpi');
    if (!head || !mIsM()) { if (old) old.remove(); return; }
    let cnt = null;
    try { cnt = rotStageCounts(); } catch (e) { cnt = null; }
    /* ⚠ `rotStageCounts()` 讀的是 `rotF3` —— 那是**資金流向頁**渲染時才會被設起來的。
       只開總覽就不會有值（實測：四顆晶片整排不出現）。
       所以退回到已經載進來的 `D.flow_v3`，**同一個算法**（`rotRows` ＋ `ROT_BOARD_WIN`），
       不是另外寫一套統計。*/
    if (!cnt || !Object.keys(cnt).length) {
      const f3 = D.flow_v3 || D.rrg_lite;   // 2026-10-04：總覽只載輪盤小檔 rrg_lite（同一份 rrg）
      const rows = (f3 && f3.rrg) ? rotRows(f3.rrg, ROT_BOARD_WIN) : [];
      if (!rows.length) { if (old) old.remove(); return; }
      cnt = {}; rows.forEach(r => { cnt[r.stage] = (cnt[r.stage] || 0) + 1; });
    }
    let box = old;
    if (!box) { box = document.createElement('div'); box.className = 'rotkpi'; box.id = 'ovRotKpi'; head.after(box); }
    const html = STAGE_ORDER.map(k => `<span class="rk" style="--c:${STAGE[k].color}" title="${fmt.esc(STAGE[k].sub)}">`
      + `${STAGE[k].name}<b>${cnt[k] || 0}</b></span>`).join('');
    if (box.innerHTML !== html) box.innerHTML = html;
  }

  /* ★ 第④步「有沒有理由不進場」的內容。
     今日事件在手機上是抽屜（`aside`，`position:fixed`）—— 抽屜不能同時當一屏的內容，
     所以這裡用**同一份資料**（`window.twEventItems`，renderEvents 產的那一份）
     在總覽裡長一張手機專屬的卡片。⚠ 只在手機建立、回桌機整個移除。*/
  /* ★ 2026-10-16 今日事件對訪客開放、累計 5 次（Andy：「今日事件開放，修正，但限制次數 5 次 Total」；features.js events.total）。
     「次數」的定義＝打開今日事件一次：桌機按「事件」鈕、手機「⋯ → 今日事件」都是打開同一個抽屜（setSide 打開那一刻算一次，關掉再開又一次）；
     手機總覽自己長出來的今日事件卡（#ovEvents）在 ≤640（html.m4）被 mobile4.css 整張藏起來（display:none），所以手機訪客只有抽屜一條路、不另外算；
     卡片仍保留「用完就不畫清單、換提示卡」，萬一哪天 m4 不藏它，已用完的訪客也看不到清單。
     為什麼選「開啟抽屜」而不是「點新聞連結」：現行額度計法 events（每日瀏覽）就是看「抽屜在不在畫面上」，這個最貼近；點新聞連結另有 news.open，沿用不動。
     滿了：抽屜／卡片的內容**不畫**（不是 CSS 藏），換成「免費註冊」提示卡；註冊會員（events.total 預設 999＝不限）完全不受影響。
     ★ 2026-10-16 防白嫖：計數改在伺服器（quota.js 的 TwQuota.total.useAsync → /v1/total/use：訪客編號＋IP 雜湊雙鍵），localStorage 只是顯示用快取；
       清除網站資料、無痕視窗不再讓次數重來。連不到伺服器／quota.js 沒載入 ＝ 照訪客算（fail-closed），不是全開。
       ⚠ 今日事件的資料本身（news.json、data/news）仍是公開檔，這道門擋的是「一般人」，不是會直接抓檔的人（已寫進隱私／已知限制文件）。
     導覽（tour.js）進行中不扣不擋。 */
  const evTotalT = () => { const T = window.TwQuota && window.TwQuota.total; return T && T.limit('events.total') !== Infinity ? T : null; };
  /* quota.js 根本沒載入（被擋掉、載入失敗）：會員系統有開就當「已用完」（fail-closed）；預覽版與會員系統沒開（本機）不鎖 */
  const evNoQuota = () => {
    if (window.TwQuota || window.TW_PREVIEW) return false;
    const A = window.TwAccount, c = window.TW_ACCOUNT_OVERRIDE || window.TW_ACCOUNT;
    return A && A.on ? !!A.on() : !!(c && typeof c.api === 'string' && c.api);
  };
  const evTouring = () => { try { const s = window.TwTour && window.TwTour.state(); return !!(s && s.on); } catch (e) { return false; } };
  const evLockHTML = (id) => {
    const QC = window.TwQCard, T = evTotalT(), n = T ? T.limit('events.total') : 5;
    if (!QC) return `<div class="empty">訪客預覽已用完，免費註冊後即可繼續查看今日事件。<br><a href="#pricing/plan/free">免費註冊</a></div>`;
    if (QC.css) QC.css();
    /* 同一個網路的訪客總量用完（伺服器 why:'ip'）：這個人自己未必用過 5 次 → 換一句，不指責任何人，直接給免費註冊 */
    const capped = !!T && T.capped && T.capped('events.total');
    return `<div class="evlock" id="${id}" style="padding:12px 8px 16px">${QC.html({ kind: 'lock', kick: '訪客預覽・今日事件', title: capped ? '這個網路的訪客預覽次數已用完' : `今日事件的訪客預覽 ${n} 次已用完`,
      sub: capped ? '同一個網路的訪客預覽有總量上限（本週已用完）。免費註冊成為會員，就能繼續查看今日事件。' : `訪客累計可以打開今日事件 ${n} 次（不是每日，不會重置）。免費註冊成為會員，就能繼續查看今日事件。`, lh: '免費註冊還能使用',
      items: ['今日事件的新聞、法說與券商目標價', '自選清單（登入後跨裝置同步）', '依註冊會員方案額度繼續使用'],
      btn: '免費註冊', href: '#pricing/plan/free', btnCls: 'qactgo' })}</div>`;
  };
  function miaEvents() {
    const view = document.getElementById('v-overview');
    const old = document.getElementById('ovEvents');
    if (!view || !mIsM()) { if (old) old.remove(); return; }
    /* 訪客累計上限：已經用完 → 不畫清單、放提示卡（這張卡在 m4 是藏著的，見上面說明） */
    const evT = evTotalT();
    const lockCard = (!!evT && !evTouring() && evT.left('events.total') === 0) || (evNoQuota() && !evTouring());
    const items = lockCard ? [] : (window.twEventItems || []);
    let box = old;
    if (!box) {
      box = document.createElement('div');
      box.className = 'card'; box.id = 'ovEvents'; box.style.marginTop = 'var(--gap-card)';
      view.appendChild(box);
    }
    const rows = items.slice(0, 8).map(i => `<a class="ev" href="${fmt.esc(i.url || '#')}" target="_blank" rel="noopener">`
      + `<span class="t">${fmt.esc(i.title || '')}</span>`
      + `<span class="m"><span class="mono">${fmt.esc(i._d || '')}</span><span class="cat">${fmt.esc(i.cat || '')}</span>`
      + `<span>${fmt.esc(i.source || '')}</span></span></a>`).join('');
    const html = `<h3>今日事件 <small>新聞、法說、券商目標價</small></h3>`
      + (lockCard ? evLockHTML("ovEvLock")
        : `<div class="ovev">${rows || '<div class="empty">今天沒有事件</div>'}</div>`
        + `<button type="button" class="mmore" id="ovEvAll">看全部 ${items.length} 則事件 ›</button>`);
    if (box.innerHTML !== html) {
      box.innerHTML = html;
      const b = box.querySelector('#ovEvAll');
      // 不重寫一套邏輯：去按手機「⋯」清單裡那顆「今日事件」（它負責把抽屜打開）
      if (b) b.onclick = () => { const m = document.getElementById('mmEvents'); if (m) m.click(); };
    }
  }

  /* ---- ② 長清單限筆 --------------------------------------------------------
     量到（390px）：今日候選 30 張卡共 4335px、季節性「本月歷史最強族群」4586px、
     交付清單 43 筆 10754px。這些都是「同一種東西的一長串」——
     他要的是「留下重要資訊」，不是看完 43 筆。
     做法：預設只留前 N 筆，後面按一顆「還有 N 筆 · 看全部 ›」展開。
     ⚠ **收起來不是刪掉**：按鈕就在原地，按一下全部回來；展開狀態不記住（換頁回到精簡）。*/
  const MIA_MORE = [
    ['#candCards', 6, '候選'],
    ['#dlvWrap', 5, '筆'],
    ['#chainList', 4, '格'],
  ];
  function miaMore() {
    MIA_MORE.forEach(([sel, keep, unit]) => {
      const box = document.querySelector(sel);
      if (!box) return;
      const kids = [...box.children].filter(el => !el.classList.contains('mmore'));
      const btn = box.querySelector(':scope > .mmore');
      if (!mIsM() || kids.length <= keep) {                 // 桌機／本來就不長：清乾淨
        kids.forEach(el => el.classList.remove('mm-off'));
        if (btn) btn.remove();
        return;
      }
      if (box.dataset.mmOpen === '1') {                     // 使用者按過「看全部」
        kids.forEach(el => el.classList.remove('mm-off'));
        if (btn) btn.remove();
        return;
      }
      /* ★ 2026-10-06：先留「重點展開」那幾張（.pin），再照順序補滿 keep 張。
         產業鏈的手機環節清單（#chainList）由 industry.js 挑「台股最多／剖析圖反亮」的幾格標 .pin 並展開（DECISIONS #317），
         這裡卻照 DOM 順序只留前 4 張 —— 晶圓代工分頁的反亮那一格排在第 11 張，被收進「看全部」，
         一進來看到的 4 張是收著的或沒有台股的，畫面上一個個股標籤都沒有（Andy 的原始需求是「Default 顯示族群相連標籤個股」；
         _uitest 批次25-關聯圖「[390px] 收起來之後環節卡清單與個股標籤照樣看得見」紅）。沒有 .pin 的清單（候選、交付）照舊取前 N 張。*/
      const keepSet = new Set(kids.filter(el => el.classList.contains('pin')).slice(0, keep));
      for (const el of kids) { if (keepSet.size >= keep) break; keepSet.add(el); }
      kids.forEach(el => el.classList.toggle('mm-off', !keepSet.has(el)));
      const rest = kids.length - keepSet.size;
      let b = btn;
      if (!b) { b = document.createElement('button'); b.type = 'button'; b.className = 'mmore'; box.appendChild(b); }
      else if (b !== box.lastElementChild) box.appendChild(b);
      const want = `還有 ${rest} ${unit} · 看全部 ›`;
      if (b.textContent !== want) b.textContent = want;   // 冪等：同樣的字不要再寫一次（會觸發 MutationObserver）
      b.onclick = () => { box.dataset.mmOpen = '1'; miaMore(); };
    });
  }
  /* 重畫（換篩選、換族群）之後清單會整個換掉，展開狀態要跟著歸零 —— 
     不歸零的話「按過一次看全部」會讓之後每一次重畫都是完整清單。*/
  function miaMoreReset() { MIA_MORE.forEach(([sel]) => { const b = document.querySelector(sel); if (b) delete b.dataset.mmOpen; }); }

  /* ---- ③ 個股頁：圖與它的數字同屏 ------------------------------------------
     量到（390px）：`#skHead` 468px ＋ `#skTools` 404px 全部排在 K 線之前，
     所以 K 線頂在 1024px、而現價在 127～596px —— 看圖就看不到價，這是他點名的那件事。
     手機做三件事：
       · `#skPx`（現價／漲跌／技術分／本益比…）**釘在頂欄下面**，捲到哪裡都看得到
       · `#skMeta`（產業鏈／族群／題材連結）與 `#skVerdict`（評級與理由）收進「詳細 ▾」
       · 兩段操作說明（`.skhelp`）收進「怎麼操作 ▾」
     ⚠ 三樣都是**收起來**，入口就在原地，一點就回來。*/
  function miaFold(afterSel, label, targets, key) {
    const anchor = document.querySelector(afterSel);
    if (!anchor) return;
    const els = targets.map(s => document.querySelector(s)).filter(Boolean);
    if (!els.length) return;
    const old = document.getElementById(key);
    if (!mIsM()) { if (old) old.remove(); els.forEach(el => el.classList.remove('mf-off')); return; }
    let b = old;
    if (!b) {
      b = document.createElement('button');
      b.type = 'button'; b.className = 'mfold'; b.id = key;
      anchor.after(b);
      b.dataset.open = '0';
      b.onclick = () => {
        const open = b.dataset.open === '1' ? '0' : '1';
        b.dataset.open = open;
        els.forEach(el => el.classList.toggle('mf-off', open !== '1'));
        b.textContent = (open === '1' ? label + ' ▴' : label + ' ▾');
        setTimeout(miaResize, 40);
      };
    }
    const open = b.dataset.open === '1';
    els.forEach(el => el.classList.toggle('mf-off', !open));
    b.textContent = open ? label + ' ▴' : label + ' ▾';
  }

  /* 產業鏈頁的兩段長說明：`#nbIntro` 量到 146px、`#relHint` 208px，
     加起來 354px ＝ 半個手機畫面在講「怎麼看」。收起來，入口留在原地。
     （Andy：「不要太多文字…以圖為主」；判準：收起來可以，刪掉不行。）*/
  /* ★ 2026-09-26（Andy：「將所有『怎麼看』變成『?』」）：改前手機在頁首與關聯圖標題下各插一顆
     「這一頁怎麼看 ▾」「關聯圖怎麼看 ▾」收合鈕；改後兩段說明都住在標題旁的「?」彈窗裡（#how-nb／#how-rel），
     本來就不佔版面，收合鈕拿掉。⚠ 還要把 .mf-off 拔掉：它會把彈窗裡的 #nbIntro／#relHint 藏起來 → 「?」打開是空的。*/
  function miaChain() {
    ['mfChainIntro', 'mfRelHint'].forEach(id => { const b = document.getElementById(id); if (b) b.remove(); });
    ['nbIntro', 'relHint'].forEach(id => { const e = document.getElementById(id); if (e) e.classList.remove('mf-off'); });
  }

  /* 資金流向「資金輪動」那張卡：量到 1368px，其中篩選列 101px ＋ 時間列 132px
     ＝ 233px 的**控制項**排在兩張圖之前。手機上先看圖、要調才展開控制項，
     所以收成一顆「篩選與期間 ▾」。⚠ 一樣是收起來，不是拿掉。*/
  function miaFlow() {
    /* ★ 2026-10-09 Andy：「這頁拿掉收展功能」—— 手機 v2（html.m4）的資金輪動頁不要「篩選與期間」收展鈕，
       產業鏈／族群下拉、期間拉桿、軌跡／腳印／水波／掃描勾選直接常駐（跟網頁版同一排）。只限 m4；手機 v1 照舊收起。*/
    if (document.documentElement.classList.contains('m4')) {
      const b = document.getElementById('mfFlowCtl'); if (b) b.remove();
      ['#flowRotFilter', '#flowRotTime'].forEach(q => { const e = document.querySelector(q); if (e) e.classList.remove('mf-off'); });
      return;
    }
    miaFold('#how-rot', '篩選與期間', ['#flowRotFilter', '#flowRotTime'], 'mfFlowCtl');
  }

  function miaStock() {
    /* ★ 把「現價那一列」搬成 K 線卡的直接子項。
       這一步是 `position:sticky` 能不能成立的關鍵：**sticky 只在它父元素的盒子裡有效**。
       `#skPx` 原本住在 `#skIdent` 裡，而 `#skIdent` 的盒子在價格那一列就結束了 ——
       實測釘不到 40px 就跟著捲走（量到 top -26）。搬到卡片底下之後，
       它的釘住範圍才涵蓋整張 K 線圖，也就是「捲到圖的任何一段都還看得到價格」。
       ⚠ 搬的是**同一個節點**（不是複製）：`#pxNow` 帶著 `data-live`，
         複製一份會變成兩個都被即時層更新、或更糟：更新到藏起來的那一份。
       ⚠ 記住原來的位置，回桌機時原封不動搬回去（桌機不准被動到）。*/
    const px = document.getElementById('skPx'), card = document.getElementById('skChartCard');
    if (px && card) {
      if (mIsM()) {
        if (px.parentElement !== card) {
          px._miaHome = px.parentElement; px._miaNext = px.nextElementSibling;
          card.insertBefore(px, document.getElementById('skTools') || card.children[1]);
        }
      } else if (px._miaHome) {
        px._miaHome.insertBefore(px, px._miaNext); px._miaHome = null; px._miaNext = null;
      }
    }
    /* ★ 2026-09-27：「AI 分析」整塊（#skAi）桌機住在 K 線卡右上角；手機（分段導覽）它要自成一段 ——
       K 線卡屬於「K 線」那一段，#skAi 留在卡裡的話，切到「AI 分析」段時會跟著 K 線卡一起被藏掉。
       所以手機把**同一個節點**搬進空殼 #aiCard（modules.js 的「AI 分析」段選擇器），回桌機再搬回
       名稱區（#skHead）後面。搬節點不重畫：選中的標籤、收合狀態、捲動位置都跟著走。*/
    const ai = document.getElementById('skAi'), aiHome = document.getElementById('aiCard');
    if (ai && aiHome && card) {
      if (mIsM()) { if (ai.parentElement !== aiHome) aiHome.appendChild(ai); }
      else if (ai.parentElement !== card) {
        const hd = document.getElementById('skHead');
        card.insertBefore(ai, hd ? hd.nextSibling : card.firstChild);
      }
      if (window.StockAI && window.StockAI.refit) window.StockAI.refit();
    }
    miaFold('#skIdent h2', '詳細（產業鏈 / 族群）', ['#skMeta'], 'mfStockMeta');
    /* ★ 2026-10-06（DECISIONS #329）：K 線卡下的「資料更新到 YYYY-MM-DD」（.skhelp）拿掉了，
       手機那顆「怎麼操作這張圖 / 資料到哪一天 ▾」收合鈕跟著拿掉（它只收那一行）。*/
    { const old = document.getElementById('mfStockHelp'); if (old) old.remove(); }
  }

  /* 對外的單一入口。route() 每次換頁叫一次，視窗寬度變了也叫一次。*/
  function applyMobileIA(key, prefer) {
    try {
      const view = document.querySelector('main .view.on');
      if (!view) return;
      // 桌機：把手機留下的痕跡全部清掉（`.mpager`／`.mmore`／`.mfold` 都是真的節點）
      if (!mIsM()) {
        document.querySelectorAll('.mpager,.mspine,.mnext,#ovRotKpi,#ovEvents').forEach(el => el.remove());
        document.querySelectorAll('.mmore,.mfold').forEach(el => el.remove());
        miaStock();                                  // 把搬過去的 #skPx 搬回桌機的原位
        document.querySelectorAll('.mp-off,.mm-off,.mf-off').forEach(el =>
          el.classList.remove('mp-off', 'mm-off', 'mf-off'));
        document.body.classList.remove('miaon');
        return;
      }
      document.body.classList.add('miaon');
      if (key === 'stock') miaStock();
      if (key === 'industry') miaChain();
      if (key === 'flow') miaFlow();
      if (key === 'overview') { miaRotKpi(); miaEvents(); }
      miaPager(key, prefer);
      miaMore();
    } catch (e) { /* 資訊架構壞掉不該讓整頁掛掉 */ }
  }
  window.twMobileIA = applyMobileIA;
  window.twMobileMoreReset = () => { miaMoreReset(); if (mIsM()) miaMore(); };
  /* 清單會因為換篩選、換族群、換分頁而整個重畫（`innerHTML = …`），
     重畫之後「看全部」那顆鈕就沒了 —— 補一個防抖的觀察者，跟 initSwipeHints 同一套做法。
     ⚠ 只補「限筆」這一件事，**不重建分段導覽**：分段導覽自己也會改 DOM，
       在同一個觀察者裡重建會變成無限迴圈。
     ⚠ `miaMore()` 寫成冪等的（鈕已經在就不重插、字一樣就不重寫），
       所以第二次跑產生 0 個 mutation，迴圈自己會停。*/
  { let mt = null;
    /* ★ 2026-10-02 卡頓（#284）：「是不是手機寬度」改到防抖之後才問。mIsM() 讀 window.innerWidth，
       在 DOM 剛被改過的當下讀會逼瀏覽器同步排版一次 —— 以前是每一批 DOM 變動都讀一次
       （390 寬停在總覽 60 秒，光這一行 3.2 秒，是手機上最大的一筆）。現在 250ms 只讀一次，結果一樣：手機才補「限筆」。*/
    const mo = new MutationObserver((recs) => { if (mutPingOnly(recs)) return; clearTimeout(mt); mt = setTimeout(() => { if (mIsM()) miaMore(); }, 250); });
    const mroot = document.querySelector('main');
    if (mroot) mo.observe(mroot, { childList: true, subtree: true }); }
  { let rt = null;
    /* ★ 2026-10-02 卡頓（DECISIONS #284）：不理「分段自己派的回聲」（e.twEcho）。以前這裡會形成迴圈：
       resize → 220ms → applyMobileIA → miaPager → 30／300ms 後 miaResize 再派 resize → 又 applyMobileIA → …；
       另一圈是 mobile3.js 的 apply() → m3go() → resize → 這裡 → miaResize → mobile3 又 apply() → …。
       手機寬度下頁面永遠停不下來（390 寬停在總覽 20 秒派了 226 次 resize）。回聲＝視窗沒變、分段剛排完，再排一次只是重複；
       真的視窗變動、其他程式派的 resize（大盤三張圖、手機分頁切換…）照舊會重排。*/
    window.addEventListener('resize', (e) => { if (e.twEcho) return; clearTimeout(rt); rt = setTimeout(() => applyMobileIA(_miaKey), 220); }); }
  let _miaKey = 'overview';

  let _lastPageKey = null;          // 上一次停在哪一頁（見 route() 裡的捲動判斷）
  /* 換頁後把「看得見的」圖表 resize。藏起來的（display:none 的分頁裡）一律跳過：
     量不到寬度時 ECharts 會把它縮成 100px，等那一頁再被打開時就是一塊空白（2026-09-24 抓到）。*/
  function resizeVisibleCharts() { resizeAllCharts(); }   // 藏起來的與尺寸沒變的都跳過（見 resizeIfChanged）
  /* 市場明細「離開過」的旗標：route() 只要看到別的頁面就立起來，drawMarket 回來時看到它就把所有設定回預設。*/
  let mktLeft = false;
  /* ★ 2026-10-04 首頁瘦身第二階段：剖析圖／3D／產業與個股頁的腳本改成用到才載入（index.html 的 <template id="lazy-*">）。
     host 給了就在那一頁先放「載入中」骨架，載完拿掉；載入失敗留一句可讀的話，不會出現「Industry is not defined」。
     回傳 true＝可以用了。 */
  async function needLazy(g, host) {
    const L = window.TwLazy;
    if (!L || L.ready(g)) return true;
    const el = host ? document.querySelector(host) : null;
    let sk = null;
    if (el) { sk = document.createElement('div'); sk.className = 'empty lazyskel'; sk.dataset.lazy = g; sk.textContent = '載入中…'; el.prepend(sk); }
    try { await L.load(g); if (sk) sk.remove(); return true; }
    catch (e) { console.warn(e); if (sk) sk.textContent = '這一頁的程式沒有載入成功，請重新整理'; return false; }
  }
  async function route() {
    stopAllPlay();                       // 換頁前先停，否則計時器會對已 dispose 的圖表 setOption
    /* ★ 2026-10-07（Andy：「播放後再調整日期，再次點擊播放就不能做動」，播放器1007）：以前這裡是 `_players.clear()`。
       但 route() 對**已經畫過的 view 不會重建拉Bar**（資金流向切子分頁、資料背景更新再跑一次 route 都是），
       清掉之後畫面上那支播放器還在、卻從登記表消失 —— 之後換頁停不到它、「即時」鈕的 liveDim 停不到它、
       同組互斥也找不到它，計時器變成沒人管的幽靈。改成只清「已經離開 DOM 的」，畫面上的那支繼續被管。*/
    prunePlayers();
    /* ★ 這裡**不要**呼叫 stopSankeyFlow()。
       換頁時 `#sankey` 只是被 CSS 藏起來、還在 DOM 裡，而 route() 對已經畫過的
       view 不會再跑一次 renderFlow —— 在這裡收掉的話，離開資金流向頁再回來，
       小圓點就永遠不會回來了（2026-09-20 實測：`canvas.dotfx` 整個不見）。
       改成讓動畫迴圈自己判斷「我現在看得見嗎」，看不見就只空轉不畫（見 startSankeyFlow）。*/
    // 產業鏈的外商小面板不屬於任何 view，換頁一定要自己清（Andy 2026-09-18 圖12）
    { const cb = document.getElementById('coBox'); if (cb) cb.remove(); }
    /* 舊版「成分股放寬」留在 <body> 上的 `.memwide` 只清掉 class 就好 ——
       2026-09-28 起事件是預設關著的浮層抽屜，換頁不再需要「把事件欄還回來」。*/
    document.body.classList.remove('memwide');
    /* ★ 2026-10-08 權限矩陣（site/quota.js TwQuota.routeOk）：產業鏈頁、題材剖析每日上限用完 → 網址換回上一層（產業地圖／題材熱力圖）並跳卡片。
       放在最前面：被擋的那一頁一格都不畫，不會先閃一下內容再被拿掉。location.replace 會再觸發一次 hashchange → route() 畫上一層。*/
    if (window.TwQuota && !window.TwQuota.routeOk(location.hash)) return;
    const h = (location.hash.replace('#', '') || 'overview').replace(/^flowcheck\?.*$/, 'flowcheck');   // #flowcheck?g=&d=&t=&v= 的狀態由 flowcheck.js 自己讀網址
    const h0 = location.hash;   // 等 lazy 腳本時使用者可能又換頁了，回來比對用
    /* ★ 2026-09-19：一定要逐段 decodeURIComponent。
       法定產業別的族群 id 是中文（ind_半導體業），瀏覽器把 hash 存成百分比編碼，
       不解碼的話 industry.js 的 `g.id === state.group` 永遠比不中 ——
       35 個法定產業別裡有 34 個的族群頁是「0 檔 · 沒有符合的股票」，
       只有純 ASCII 的 ind_ETF 躲過。候選名單、市場明細、個股頁的族群連結全部通到這裡。
       decodeURIComponent 對沒編碼過的字串是 identity，所以其餘路由不受影響；
       使用者手打出壞的 % 序列會丟例外，包起來退回原字串。 */
    const _dec = (x) => { try { return decodeURIComponent(x); } catch (e) { return x; } };
    const [head, ...rest] = h.split('/').map(_dec);
    /* ★ 2026-09-24 舊網址導向：「題材」分頁併進「熱力圖」（Andy：「題材內 熱力圖 放到熱力圖分頁」）。
       `#themes`、`#themes/<id>` 外面可能有人存著（交付清單的「去看」也有好幾筆指著它），**不准壞**：
       一進來就換成 `#heatmap/theme[/<id>]`，熱力圖分頁會捲到題材那一塊、有 id 就就地展開那個題材。
       用 `location.replace` 而不是改 `location.hash`：後者會多留一筆歷史，
       使用者按上一頁會回到 `#themes`、又被導回來 —— 等於上一頁永遠按不出去。*/
    if (head === 'themes') {
      location.replace('#heatmap/theme' + (rest[0] ? '/' + encodeURIComponent(rest[0]) : ''));
      return;
    }
    /* ★ 2026-09-24（R6 審查）：`#tasks`（任務板）的導覽入口 09-23 就收掉了，但網址還打得開，
       而它攤著的是**內部作業文字**（金鑰放哪、token 怎麼換、Actions 怎麼跑）—— 這是 public 的網站，那些不該出現在畫面上。
       給 Andy 看的版本是「交付清單」（#delivery，他的原話＋狀態＋去看），所以舊網址一律導過去，任務板的內容前端不再載入。
       用 location.replace：不多留一筆歷史，上一頁才按得出去（跟 #themes 同一個理由）。
       2026-09-25 起 build_payload 也不再產出 `data/tasks.json`（並刪掉殘留舊檔），網址直接打也拿不到。*/
    if (head === 'tasks') { location.replace('#delivery'); return; }
    /* 2026-10-29 台指期策略頁搬進交易練習室（#lab/fut）：舊網址 #futures 一律導過去（preview/futures 發過的連結不會壞）。 */
    if (head === 'futures') { location.replace('#lab/fut'); return; }
    /* ★ 2026-09-24 設計系統 v2 第 6 批：法律頁與「不同意」之後的 #leave 全部交給 site/legal.js。
       這幾個網址不在 VIEWS 裡 —— 不先攔下來，底下那行會把它們當成未知路由、導回總覽。*/
    /* ★ 2026-10-05（sub-v1）訂閱頁 #pricing、公告 #notices、管理端 #admin/feedback｜#admin/notices：
       由 site/pricing.js／support.js／notices.js 各自登記到 TwSubRoutes（回傳要顯示的 view id，不關它的事回 null）。
       放在法律頁與 #admin 之前：#admin/feedback 要先被攔下，不然會落進 admin.js 的預設分頁。*/
    let subV = null;
    for (const f of (window.TwSubRoutes || [])) { try { subV = f(head, rest); } catch (e) { subV = null; } if (subV) break; }
    if (subV) {
      $$('.tab').forEach(t => t.classList.remove('on'));
      $$('.view').forEach(v => v.classList.toggle('on', v.id === subV));
      _lastPageKey = subV; _miaKey = subV;
      try { applyMobileIA(subV); } catch (e) { /* 忽略 */ }
      window.scrollTo({ top: 0 });
      return;
    }
    const lg = window.TwLegal ? window.TwLegal.route(head, rest) : null;
    if (lg === 'redirect') return;
    if (lg === 'legal') {
      $$('.tab').forEach(t => t.classList.remove('on'));
      $$('.view').forEach(v => v.classList.toggle('on', v.id === 'v-legal'));
      _lastPageKey = 'legal'; _miaKey = 'legal';
      try { applyMobileIA('legal'); } catch (e) { /* 忽略 */ }
      window.scrollTo({ top: 0 });
      return;
    }
    /* ★ 2026-09-27 管理頁 #admin（使用統計、線上名單）交給 site/account.js（DECISIONS #270）。跟法律頁同一個接法。*/
    if (window.TwAccount && window.TwAccount.route(head) === 'admin') {
      /* ★ 2026-10-05 修：「會員權限」（#l4Perm）2026-10-04 起是 .tab —— 以前這行一律清掉 on，
         直接開（或重新整理）#admin/perm 時側欄那一格不會亮。它的 on 交給 layout4 的同一條規則（網址是 #admin/perm 就亮）。*/
      $$('.tab').forEach(t => t.classList.toggle('on', t.id === 'l4Perm'));      // 2026-10-05：管理區三個子分頁（#admin/perm|members|traffic）都亮同一格
      $$('.view').forEach(v => v.classList.toggle('on', v.id === 'v-admin'));
      _lastPageKey = 'admin'; _miaKey = 'admin';
      try { applyMobileIA('admin'); } catch (e) { /* 忽略 */ }
      window.scrollTo({ top: 0 });
      return;
    }
    /* ★ 2026-10-03 版面 V2（Andy：「資金流向」拆三個側欄子分頁、「熱力圖」拆產業／題材兩個子分頁）—— **只在電腦版（掛 l4）**：
       · #flow → #flow/rotation（資金輪動）、#flow/sankey（資金分流樹）、#flow/inst（族群×法人＋資金集中度）
       · #heatmap → #heatmap/industry（產業）、#heatmap/theme[/<id>]（題材；沿用 2026-09-24 起就有的網址，外面存的連結不會壞）
       沒帶子分頁（或帶了認不得的）一律 replace 到第一個子分頁：不多留一筆歷史，上一頁才按得出去（跟 #themes 同一個理由）。
       子分頁只決定「這一頁顯示哪幾張卡」（<html data-l4sub>，layout4.css 依它藏其他卡），**計算邏輯一行都沒改**；
       藏起來的卡由 whenNear 延後到真的露出來才畫（見 nearIdle 與 renderFlow 的註解）。
       ≤820（手機版暫停中）不掛 l4：這段整個不跑，#flow／#heatmap 跟以前一模一樣。*/
    /* ★ 2026-10-08 手機 v2（html.m4，≤640）：手機也用側欄（抽屜），子分頁跟電腦版同一套網址與同一套「只顯示自己的卡」。 */
    const l4on = document.documentElement.classList.contains('l4') || document.documentElement.classList.contains('m4');
    let l4sub = '';
    if (l4on && head === 'flow') {
      if (!FLOW_SUBS.includes(rest[0])) { location.replace('#flow/' + FLOW_SUBS[0]); return; }
      l4sub = 'flow-' + rest[0];
    } else if (l4on && head === 'heatmap') {
      /* ★ 2026-12-03（Andy：「產業和題材分頁放一起，題材接底下」）：熱力圖是一頁（上＝產業、下＝題材），不再有子分頁。
         #heatmap、#heatmap/industry、#heatmap/theme[/<id>] 都留著不壞：同一頁，theme 的捲到題材區塊（見下面 toTheme）。 */
      l4sub = '';
    } else if (l4on && head === 'etf') {
      // v9：ETF 子項在側欄（配息行事曆／ETF 總覽／現金流試算）
      /* ★ 2026-10-10（Andy 答「好」：子分頁預設最左邊）：沒帶子項＝側欄最上面那格「配息行事曆」（以前是 ETF 總覽），跟資金流向、熱力圖、
         市場明細、選股策略同一條規矩 —— 從主選單／母項點進來一律落在第一格，不記上次停在哪；直接開帶子頁的網址（#etf/list、#etf/inc）照網址。
         手機（mobile4.js 第 1 節）10-09 起本來就導到 #etf/cal，現在兩邊同一個落點。 */
      if (!['cal', 'list', 'inc'].includes(rest[0])) { location.replace('#etf/cal'); return; }
      l4sub = 'etf-' + rest[0];
    } else if (head === 'market' && document.documentElement.classList.contains('l4')) {
      /* ★ 2026-10-10（Andy：「市場明細 與 選股策略 分頁都改成像 ETF 側邊欄位一樣 變成子分頁」）—— **只在電腦版（html.l4）**：
         側欄四個子項＝原本就有的 #market/<頁>；不帶頁（或舊書籤 #market/top5）＝漲跌家數，跟 drawMarket() 的落點同一套，所以不 replace 網址。
         手機（html.m4）不掛：手機抽屜沒有這組子項、頁內 #mktSeg2 照舊。 */
      l4sub = 'mkt-' + (MKT.some(m => m[0] === rest[0]) ? rest[0] : 'updown');
    } else if (head === 'channels' && document.documentElement.classList.contains('l4')) {
      /* 2026-11-04 頻道規劃：側欄六個子項（總覽／①②③／LINE＋Email／檢討指標）；不帶或打錯＝總覽，不 replace 網址 */
      l4sub = 'chn-' + (['ch1', 'ch2', 'ch3', 'ch4', 'funnel', 'review', 'scores'].includes(rest[0]) ? rest[0] : 'overview');
    } else if (head === 'explore' && document.documentElement.classList.contains('l4')) {
      /* 選股策略：#explore/<面向>（fund／tech／chip／news）；不帶＝基本面；#explore/<策略 id>（完整名單頁）亮那個策略所屬的面向。 */
      const xc = window.TwExplore && window.TwExplore.catOf ? window.TwExplore.catOf(rest[0]) : (['fund', 'tech', 'chip', 'news'].includes(rest[0]) ? rest[0] : 'fund');
      l4sub = 'xp-' + xc;
    }
    /* 2026-10-16 Andy：「精選文章已經裡面有分頁，側邊子分頁就拿掉」→ 精選文章沒有側欄子項，不再掛 data-l4sub（母項照一般頁實心反白）；
       類別由 articles.js 讀 #articles/<類別> 自己決定。 */
    if (l4sub) document.documentElement.setAttribute('data-l4sub', l4sub);
    else document.documentElement.removeAttribute('data-l4sub');
    let view = VIEWS.includes(head) ? head : head === 'stock' ? 'industry' : head === 'article' ? 'articles' : 'overview';
    if (view !== 'market') { mktLeft = true; }   // 離開市場明細：回來時 mktReset
    /* 近期搜尋（2026-09-26）：進個股頁就記一筆 —— 不管是從搜尋點進來、從別的圖點進來、還是直接貼網址。
       只記全市場索引裡找得到的代號（打錯的代號會走「找不到代號」，不該留在紀錄裡）。*/
    if (head === 'stock' && rest[0] && L.cname[rest[0]]) recentPush(rest[0]);
    $$('.tab').forEach(t => t.classList.toggle('on', t.dataset.view === view));
    /* ★ 2026-09-23：頂層分頁多了「熱力圖」之後，1440 以下這一排就放不下了（本來就會左右捲）。
       放不下時**現在這一頁一定要捲進視野** —— 不然使用者會看到一排分頁，卻找不到自己在哪一頁。
       捲的是分頁列自己（設 scrollLeft），不是 scrollIntoView：後者會連整頁一起捲。*/
    /* 一開始就用網址直接開某一頁時，這裡量到的分頁列寬度還不是最後的寬度
       （右側事件欄是之後才掛上去的，掛上去分頁列會再縮一截）。
       只算一次的話「現在這一頁」只會露出半個 —— 補一次重算。
       分頁列被捲過之後，左右兩側「還有沒有東西」就變了，箭頭與遮罩要跟著重算（所以置中之後緊接著量溢出）。
       ★ 2026-09-24 效能：以前是「當場量一次 ＋ setTimeout 0 ＋ 400／420ms」共 6 次，當場那次是在剛改完一堆 class 的時候讀
         scrollWidth／getBoundingClientRect —— 等於逼瀏覽器**同步重排整頁**（R6 量到 74ms，4 倍降速 500ms）。
         改成下一幀開頭量一次（瀏覽器本來就要排版，順便讀，不多花）＋ 420ms 再補一次。*/
    const tabFix = () => { centerActiveTab(); syncTabOverflow(); };
    requestAnimationFrame(tabFix); setTimeout(tabFix, 420);
    $$('.view').forEach(v => v.classList.toggle('on', v.id === 'v-' + view));
    /* 2026-09-28：K 線「寬版」（`body.kwide`，收起事件欄）拿掉 —— 事件改成浮層抽屜，圖本來就吃滿全寬。
       舊版存的 `tw.kwide` 在 renderEvents() 開抽屜那段一起清掉；body 上若還掛著 class 也拿掉。*/
    document.body.classList.remove('kwide');
    /* ★ 2026-09-23（Andy：「每次切換族群不會一直跳到上面，還要再滑下來看」）。
       根因就是這一行：路由**每換一次**就捲頁首，而「切圖別／換族群／換關聯圖中心」
       都會改 hash → 觸發路由 → 整頁彈回最上面，使用者得再滑下來一次。
       改成有條件：**同一頁內的切換保留捲動位置，換頁或換一條鏈才捲頁首**。
       「同一頁」的定義＝hash 的頁面部分（第一段 ＋ 鏈 id／個股代號）一樣。
       ⚠ 不是把捲動關掉：`#industry/semiconductor` → `#industry/ai_server` 仍然會捲，
         `#flow` → `#overview` 也會 —— 驗收有一條就是反過來證明這件事。*/
    // 2026-10-03：電腦版資金流向的三個子分頁各算一頁（換子分頁要回到頁首，跟換頁一樣）；熱力圖兩個子分頁維持同一頁 ——
    // pageChanged 在那裡決定「全市場 treemap 要不要整張重畫」，產業↔題材來回切不該每次重畫
    const pageKey = (hd, rs) => (hd === 'industry' || hd === 'stock') ? hd + '/' + (rs[0] || '') : (hd === 'flow' && l4on) ? 'flow/' + (rs[0] || '') : hd;
    const key = pageKey(head, rest);
    const pageChanged = key !== _lastPageKey;       // 熱力圖分頁要用它判斷「換題材」還是「剛進來」
    /* ★ 2026-09-25 效能（perf-2）：**第一次進站**那一次改到下一幀開頭才捲。
       `scrollTo` 會逼瀏覽器當場把整頁排版一次 —— 而這時候下面的 render 還要再改一大堆 DOM，
       等於同一幀排版兩次。實測首次開資金流向這一行自己佔 133ms（4 倍降速 687ms），全部是白排。
       下一幀開頭（rAF）瀏覽器本來就要排版，那時候捲只排一次；rAF 在畫面畫出來之前跑，所以看不出差別。
       站內換頁（使用者點了才換）維持當場捲：那時候 route 後面接著的 whenNear 要用「已經在頂端」的位置判斷誰在首屏。*/
    if (pageChanged) {
      if (_lastPageKey === null) requestAnimationFrame(() => window.scrollTo({ top: 0 }));
      else window.scrollTo({ top: 0 });
    }
    _lastPageKey = key;
    /* ★ 2026-09-24 手機第二版：這一頁在手機上要用哪一份分段表（見 applyMobileIA）。
       用的是「路由的頁面種類」而不是 view id —— 個股與產業地圖共用 `#v-industry`，
       但它們是完全不同的兩頁，分段表當然也不一樣。*/
    const mk = head === 'stock' ? 'stock' : view;
    _miaKey = mk;
    /* 換頁時「看全部」的展開狀態要歸零：他點進另一頁再回來，應該回到精簡版。*/
    if (typeof miaMoreReset === 'function') miaMoreReset();
    /* 熱力圖分頁（手機分段）：網址帶了 `theme` 就翻到題材那一段；
       再帶了題材 id（從題材熱力圖點一格進來的）就直接翻到「題材細節」。*/
    const wantTheme = view === 'heatmap' && rest[0] === 'theme';
    const prefer = wantTheme ? (rest[1] ? '題材細節' : '題材熱力') : null;
    const mia = () => { try { applyMobileIA(mk, prefer); } catch (e) { /* 忽略 */ } };
    if (view === 'heatmap') {
      /* ★ 2026-09-24：這一頁現在有兩張熱力圖（全市場 ＋ 題材）＋ 就地展開的題材細節。
         ① 全市場那張只在「剛進這一頁」或主題切換（rendered 被清掉）時重畫 ——
            點題材方塊只會改 `#heatmap/theme/<id>` 的後半段，不該把上面那張 treemap 重畫一次。
         ② 題材那張第一次進來才畫，之後換題材只重畫下面的細節（跟舊的 #themes 頁同一套）。*/
      const tid = wantTheme ? (rest[1] || '') : '';
      /* 2026-10-03 電腦版子分頁：只畫看得到的那一半（產業＝全市場 treemap、題材＝題材熱力＋細節），另一半等切過去才畫。
         手機（沒有子分頁）照舊兩半都畫。 */
      const wantInd = true, wantThm = true;   // 2026-12-03 產業＋題材同一頁，兩半都畫
      if (wantInd && (pageChanged || !rendered.heatmap)) { rendered.heatmap = true; if (await needLazy('ind', '#v-heatmap')) await window.Industry.routeHeat(); }
      if (wantThm && !rendered.themes) { rendered.themes = true; await renderThemes(tid); }
      else if (wantThm && D.themes && D.themes.themes) renderThemeDetail(D.themes, tid);
      /* ★ 2026-09-24（審查 R4）：題材熱力的外框是頁面上的固定元素，縮放倍率掛在它身上（box._zoom），
         不重置的話離開再回來還是 1.6×、再滾就從 1.6 接著放大到 2.3×。剛進這一頁就還原成 1 倍；
         同一頁內換題材（pageChanged＝false）不動，使用者正在放大看的東西不會被收掉。
         產業熱力那張每次進來都整塊重建，本來就是 1 倍，不用管。*/
      if (pageChanged) { const tw = $('#themeMapWrap'); if (tw && tw._zoom) tw._zoom.reset(); }
      mia(); setTimeout(mia, 500);
      /* ★ 2026-09-24：這一支提早 return，原本漏了下面那行「換頁後把圖表 resize」——
         而別頁的 resize 會把藏起來的題材熱力圖縮成 100px（藏起來量不到寬度），
         於是「上一頁 → 下一頁」回到這裡時，題材熱力圖是一塊空白、點方塊沒反應（_uitest「題材」5 條紅就是這個）。*/
      setTimeout(resizeVisibleCharts, 30);
      /* 捲到題材那一塊（桌機）：
         · 從別頁（或舊網址 #themes）帶進來 → 一定捲，不然使用者看到的是上面那張全市場熱力圖，會以為連結壞了。
         · 同一頁裡換題材（點方塊、點細節底下的「其他題材」）→ 細節的上緣不在畫面上半部才捲：
           點方塊時細節在下面、點「其他題材」時細節的上緣早就捲過頭了，兩種都要帶回去；
           已經看得到就不動，免得畫面無緣無故跳一下。
         70 ＝ 頂欄 58 ＋ 一點呼吸空間（scrollIntoView 會讓標題壓在釘住的頂欄底下）。
         2026-12-03 起手機也捲（已無分段導覽）。*/
      if (wantTheme) {
        const toTheme = (force) => {
          /* ★ 2026-12-03 合併成單頁後（上產業、下題材）：不再有子分頁，所以不能再「l4 就不捲」——
             帶 id（點方塊、點「其他題材」）→ 把細節捲到畫面上半部；沒帶 id（從別頁進來）→ 把題材熱力卡對齊頂端。
             手機也要捲（以前當分段導覽排除，新版已沒有分段列）：頂欄是釘住的，量它的底邊再多留 12px。 */
          const e = document.getElementById(tid ? 'themeDetail' : 'themeMapCard'); if (!e) return;
          const tb = document.querySelector('.topbar');
          const off = Math.max(70, tb ? Math.round(tb.getBoundingClientRect().bottom) + 12 : 0);
          const top = e.getBoundingClientRect().top;
          if (force || (tid && (top < off - 12 || top > window.innerHeight * 0.5))) {
            window.scrollTo({ top: Math.max(0, top + window.scrollY - off) });
          }
        };
        setTimeout(() => toTheme(pageChanged), 80);
        if (pageChanged) setTimeout(() => toTheme(true), 900);   // 2026-12-03 上面多了產業熱力圖，題材卡位置要等它畫完才準，補捲一次
        /* 2026-10-03 電腦版「題材」子分頁：上面不再有全市場熱力圖撐高度，80ms 那一刻剖析圖還沒長出來、頁面不夠長捲不到位 ——
           剖析圖畫好之後（約半秒）再看一次，還不在畫面上半部才補捲（已經到位就不動，不會無故跳一下）。 */
        setTimeout(fitThemeView, 600);   // 剖析圖約半秒才長好（themes3d.js 量完再畫一次），長好再對一次高度
      }
      return;
    }
    // 2026-10-14 精選文章：列表換分類／換篩選、點進單篇都由 articles.js 自己決定要重畫哪一塊（篩選狀態留在它的 S 裡），所以每次都交給它
    if (view === 'lab') { if (window.TwLab) await window.TwLab.show(head, rest); mia(); return; }   // 2026-10-28 交易練習室（管理者限定）：子頁狀態留在 lab.js 的 ST
    if (view === 'flowcheck') { if (window.TwFlowcheck) await window.TwFlowcheck.show(); else console.warn('flowcheck.js 沒載入'); mia(); setTimeout(resizeVisibleCharts, 30); return; }   // 2026-10-30 流向驗證：狀態在網址，每次進來都交給它
    if (view === 'channels') { if (window.TwChannels) await window.TwChannels.show(head, rest); else console.warn('channels.js 沒載入'); mia(); return; }   // 2026-11-04 頻道規劃（管理者限定）：內容在 site/channels/plan.json
    if (view === 'tc') { if (window.TwTc) await window.TwTc.show(head, rest); mia(); return; }   // 2026-10-25 科技透明圈：每次進來都交給 tc.js（篩選狀態留在它的 S）
    if (view === 'articles') { if (window.TwArticles) await window.TwArticles.show(head, rest); mia(); return; }
    if (view === 'industry') { if (!(await needLazy('ind', '#v-industry'))) return; if (location.hash !== h0) return; await window.Industry.route(head, rest); mia(); setTimeout(mia, 500); return; }
    if (view === 'market' && rendered.market) { drawMarket(rest[0] || 'updown'); mia(); return; }
    // 我的持股（2026-11-09）：每次進來都重畫一次（別頁改過自選、或資料換了新一天）
    if (view === 'portfolio' && rendered.portfolio && window.TwPortfolio) { window.TwPortfolio.render(); return; }
    // 自選分頁：第一次進來整頁畫；之後每次回來重畫一次（別頁按 ☆ 改過清單、或換過主題）
    if (view === 'watch' && rendered.watch && window.TwWatchPage) window.TwWatchPage.paint();
    // 選股探索（2026-10-05，site/explore.js）：第一次整頁畫；之後換題目（#explore/<id>）只重畫圖與名單，不重載資料
    if (view === 'explore' && rendered.explore && window.TwExplore) { window.TwExplore.show(rest[0]); setTimeout(resizeVisibleCharts, 30); return; }
    // v8：ETF 三個子分頁（#etf/cal｜list｜inc）：已經畫過就只切子頁，不重畫整頁（狀態保留）
    if (view === 'etf' && rendered.etf && window.TwEtfPage && window.TwEtfPage.show) { window.TwEtfPage.show(rest[0]); setTimeout(resizeVisibleCharts, 30); return; }
    if (!rendered[view]) { rendered[view] = true; await ({ overview: renderOverview, flow: renderFlow, market: renderMarket, season: renderSeason, tasks: renderTasks, delivery: renderDelivery,
      watch: () => { if (window.TwWatchPage) window.TwWatchPage.render(); },
      explore: () => (window.TwExplore ? window.TwExplore.render(rest[0]) : null),
      etf: () => (window.TwEtfPage ? window.TwEtfPage.render(rest[0]) : null),
      portfolio: () => (window.TwPortfolio ? window.TwPortfolio.render() : null),
      earnings: () => (window.TwEarnings ? window.TwEarnings.render() : null) })[view](); }
    mia(); setTimeout(mia, 500);
    setTimeout(resizeVisibleCharts, 30);
    // 換頁之後那幾個橫向捲動容器的寬度才算得出來，補掃一次（G6）
    if (window.twSwipeScan) { setTimeout(window.twSwipeScan, 60); setTimeout(window.twSwipeScan, 600); }
  }
  window.addEventListener('hashchange', route);
  $$('.tab').forEach(t => t.addEventListener('click', () => { location.hash = '#' + t.dataset.view; }));
  initTabNav();


  /* 總覽上方那排數字只是摘要，點下去到「市場明細」分頁看完整名單。
     Andy：「上面是簡說，點擊後會出現所有資訊」——
     所以不在總覽塞一個小面板，而是給它一個真的分頁，資訊可以鋪得開。 */
  /* 2026-09-18（Andy 圖16）：「市場明細內資金集中這頁拿掉」——
     資金集中度在「資金流向」頁已經有完整的一張（含均線與逐日鑽取），這裡重複了。*/
  /* ★ 2026-09-28（Andy：「法人連續買賣超 資訊移動到市場明細」）：總覽右下那張四象限搬來這裡當第二個分頁。
     放在「漲跌家數」後面 —— 兩張都是在回答「今天盤面是誰在動」，一張看家數、一張看法人。*/
  const MKT = [
    ['updown', '漲跌家數'], ['inst', '三大法人'], ['ma', '站上均線'], ['cand', '今日關注'],
    ['credit', '信用交易'],   // 2026-10-20：畫在 site/marketfut.js
  ];
  MKT.push(['fut', '期貨籌碼']);   // 2026-10-20 台指期三大法人＋微台散戶多空比合一頁，內容在 futpages.js
  /* 捲到某個元素，並且盯到版面穩住為止（以前是 wireKpiDrill 的內文；2026-09-28 KPI 細列換成摘要卡列後抽出來共用）。
     ★ 2026-09-19：換頁之後要再捲到那張圖。例如集中度圖在資金流向頁 2700px 處，
       使用者點完只會看到頁面頂端，得自己往下捲很久才找得到 —— 看起來像「點了沒反應」。
     ★ 2026-09-28：總覽摘要卡列在**同一頁**裡捲（資金輪盤／資金分流樹／熱門題材），下面那幾張卡是捲近了才畫（whenNear），
       捲的途中它們一張張長高，捲一次一定停在錯的位置 —— 同一個「盯到穩住」正好用得上。 */
  // self＝捲到元素本身而不是它所在的整張卡（「昨日資金分流樹」是資金輪盤那張卡的下半段，捲到卡頂等於沒捲到）
  function scrollSettle(anchor, self) {
    let tries = 0, settles = 0, rescrolls = 0, lastTop = null, userMoved = false;
    const release = () => { userMoved = true; };
    ['wheel', 'touchstart', 'keydown'].forEach(ev =>
      window.addEventListener(ev, release, { passive: true, once: true }));
    const done = () => ['wheel', 'touchstart', 'keydown'].forEach(ev =>
      window.removeEventListener(ev, release));
    const go = (el) => ((self ? el : el.closest('.card')) || el).scrollIntoView({ behavior: 'smooth', block: 'start' });
    const settle = () => {
      if (userMoved) { done(); return; }
      const el = document.getElementById(anchor);
      if (!el) { done(); return; }
      const top = Math.round(el.getBoundingClientRect().top);
      // 已經在視窗裡而且位置穩住了 → 收工
      if (lastTop !== null && Math.abs(top - lastTop) <= 2) {
        if (top >= 0 && top < window.innerHeight) { done(); return; }
        settles++;
      } else {
        settles = 0;
      }
      lastTop = top;
      // 位置變了（版面還在長）或還沒捲進視窗 → 再捲一次，但有上限，不要無限追
      if ((settles > 0 || top < 0 || top >= window.innerHeight) && rescrolls < 8) {
        rescrolls++; go(el);
      }
      if (rescrolls < 8) setTimeout(settle, 220);
      else done();
    };
    const tick = () => {
      const el = document.getElementById(anchor);
      if (el && el.offsetParent !== null) { go(el); setTimeout(settle, 220); return; }
      if (++tries < 40) setTimeout(tick, 100); else done();
    };
    setTimeout(tick, 100);
  }

  function stockTable(rows, cols) {
    if (!rows || !rows.length) return '<div class="empty">沒有符合的股票</div>';
    return `<div class="tw cap-lg"><table><thead><tr><th class="l">股票</th><th class="l">族群</th>`
      + cols.map(c => `<th>${c[0]}</th>`).join('') + `</tr></thead><tbody>`
      + rows.map(r => `<tr data-code="${r.code}"><td class="l">${L.stock(r.code, r.name)}</td>`
        + `<td class="l">${r.group_id ? L.group(r.group_id, r.group_name) : '<span class="muted">—</span>'}</td>`
        + cols.map(c => `<td class="num">${c[1](r)}</td>`).join('') + '</tr>').join('')
      + '</tbody></table></div>';
  }

  let mktKind = 'updown', mktTab = 0;
  /* 「法人連買賣」分頁的三份輸入（積木 market.streak）。跟以前在總覽時一樣**明確當參數傳**給 renderTrust／wireStreak，
     不讓它回頭讀全域快取 D（驗收「積木-隱性參數」會把 D.inst_streak 清掉，圖要不變）。*/
  const MKT_ST = { trust: null, cands: null, streak: null, inst: null, imkt: null };
  /* 「當日法人」分頁（#market/inst）的選擇：外資／投信／自營／合計，預設合計；跟其他市場明細分頁一樣離開就回預設（mktReset） */
  const instState = { view: 'daily', mode: 'streak', sw: '1', per: '6m', sel: null, hov: null, sk: 'd', sd: -1, groups: null, tblAll: false };
  async function renderMarket() {
    wireHowto($('#v-market'));
    // stocks.json：圖15 的漲跌分佈長條圖要用（每一檔都有 market / group / chg_pct）
    const got = await Promise.all([load('market_heat'), load('groups_today'), load('candidates'),
                       load('groups_detail'), load('stocks', { fallback: [] }),
                       load('trust_streak', { fallback: [] }), load('inst_streak', { fallback: {} }),
                       load('inst_today', { fallback: {} }), load('inst_market', { fallback: {} })]);
    MKT_ST.cands = got[2]; MKT_ST.trust = got[5]; MKT_ST.streak = got[6]; MKT_ST.inst = got[7]; MKT_ST.imkt = got[8];
    $('#mktSeg2').innerHTML = MKT.map(([k, l]) => `<button data-k="${k}">${l}</button>`).join('');
    $$('#mktSeg2 button').forEach(b => b.onclick = () => { location.hash = '#market/' + b.dataset.k; });
    drawMarket((location.hash.split('/')[1]) || 'updown');
  }

  /* 圖15（Andy 2026-09-18）：「市場明細需要新增長條圖，去表現漲幅到跌幅 -10~+10%
     常態分佈每2%為一個區間，並且可以篩選上市上櫃 族群」。

     資料直接用 stocks.json（每一檔都有 market / group / chg_pct），不必改後端。
     ETF 預設排除（已拍板）—— ETF 的漲跌分佈跟個股不同，混在一起會把中央那根撐高。
     兩端各留一個「≤ -10%」「≥ +10%」的溢出格，不要把離群值丟掉。*/
  /* pick＝下鑽名單目前打開哪一根（null＝收起）；sort＝名單排序（chg 漲跌幅／to 成交值）。2026-09-28 下鑽加的。*/
  const DIST = { market: '', groups: null, etf: false, pick: null, sort: 'chg', hov: null, tabBins: null, repaint: null };
  /* 漲跌幅 → 第幾根直條（0＝≤-10、1～10＝-10～+10 每 2%、11＝≥+10）。拉到外面是為了讓右邊分頁表（drawMarket）也用同一條分格規則
     找「這一列在哪一根」—— 跟長條上的家數、下鑽名單三處對得起來（09-28 就是兩套規則害 10.00% 同時出現在兩格）。*/
  const DIST_EDGES = [-10, -8, -6, -4, -2, 0, 2, 4, 6, 8, 10];
  const distBin = (v) => {
    if (v <= -10) return 0;
    if (v >= 10) return DIST_EDGES.length;
    let k = 0; while (k < DIST_EDGES.length - 1 && v > DIST_EDGES[k + 1]) k++;
    return k + 1;
  };
  /* 圖15 的篩選：市場（全部／上市／上櫃）、含不含 ETF、族群複選。
     ★ 2026-10-06（Andy 截圖：按「族群篩選」展開成一大片族群膠囊牆＋「還有 101 個族群在下面，往下捲」）：
       「改下拉式清單篩選」。族群改用全站共用的下拉多選（site/multiselect.js，window.TwMS）：
       · 按鈕一行「族群：不限 ▾／族群：晶圓代工 ▾／族群：已選 N ▾」，固定寬度 —— 勾幾個都不會把這一排擠到換行；
       · 面板浮在畫面上（不再插一塊膠囊牆進卡片），開／關、勾選都不改卡片高度，下面的圖不會被推下去又彈回來；
       · 依產業鏈分組（groups_today 的 chain，跟資金輪動的兩層下拉同一份口徑），每個族群後面是目前市場別／含不含 ETF 下的檔數，
         可搜尋、全選、清除；一勾就重畫分佈圖（跟以前點膠囊一樣即時）。
       · 選項仍然是 stocks.json 的 `group`（名字），篩選條件一字未改：`DIST.groups.has(r.group || '（未分類）')`。
     市場別／含 ETF 兩個就是 ≤ 3 個選項的分段鈕與勾選，維持原樣（style_guide 五：選項少的單選切換用分段鈕）。*/
  function wireDistFilter() {
    const box = $('#distFilter'); if (!box) return;
    const all = D.stocks || [];
    const markets = [...new Set(all.map(r => r.market).filter(Boolean))];
    box.innerHTML = `<div class="seg tiny" id="distMkt">
        <button data-m="" class="${DIST.market ? '' : 'on'}">全部</button>
        ${markets.map(m => `<button data-m="${m}" class="${DIST.market === m ? 'on' : ''}">${fmt.mkt(m)}</button>`).join('')}
      </div>
      <label style="display:inline-flex;align-items:center;gap:4px;cursor:pointer;font-size:12.5px;color:var(--ink-2)">
        <input type="checkbox" id="distEtf" ${DIST.etf ? 'checked' : ''}>含 ETF</label>
      <span id="distGroupDD"></span>`;
    $$('#distMkt button', box).forEach(b => b.onclick = () => {
      DIST.market = b.dataset.m; wireDistFilter(); drawChgDist();
    });
    const etf = $('#distEtf', box);
    if (etf) etf.onchange = () => { DIST.etf = etf.checked; if (mktKind === 'updown' && $('#mktTabs')) drawMarket('updown'); else drawChgDist(); };   // ★ 2026-10-05：含 ETF 也影響右表的漲幅／跌幅前段
    const dd = $('#distGroupDD', box);
    if (!dd || !window.TwMS) return;
    // 檔數＝目前市場別、含不含 ETF 之下，每個族群有幾檔（族群篩選本身不算進去 —— 那是你要勾的東西）
    const isEtf = (r) => /^00/.test(String(r.code || ''));
    const cnt = new Map();
    all.forEach(r => {
      const g = r.group || '（未分類）';
      if (!cnt.has(g)) cnt.set(g, 0);
      if (r.chg_pct != null && (!DIST.market || r.market === DIST.market) && (DIST.etf || !isEtf(r))) cnt.set(g, cnt.get(g) + 1);
    });
    const chainOf = {};
    (D.groups_today || []).forEach(g => { if (g && g.group_name) chainOf[g.group_name] = g.chain || 'industry'; });
    const chainIds = [...Object.keys(L.chains || {}), 'industry', '_other'];
    const items = [...cnt.keys()].map(g => ({ v: g, t: g, n: cnt.get(g), g: chainOf[g] || '_other' }))
      .sort((a, b) => chainIds.indexOf(a.g) - chainIds.indexOf(b.g) || b.n - a.n || a.t.localeCompare(b.t, 'zh-Hant'));
    // 勾著的族群如果已經不在名單裡（理論上不會：名單取自全部 stocks，不受市場別影響），丟掉，避免按鈕寫「已選 2」畫面卻只篩 1 個
    if (DIST.groups) { [...DIST.groups].forEach(g => { if (!cnt.has(g)) DIST.groups.delete(g); }); if (!DIST.groups.size) DIST.groups = null; }
    TwMS.mount(dd, {
      id: 'distGroups', label: '族群', placeholder: '搜尋族群或產業鏈…', width: '11.5em',
      items, groups: chainIds.map(k => ({ k, t: k === '_other' ? '其他' : chainLabel(k) })),
      selected: DIST.groups,
      /* 2026-10-08 權限矩陣 mkt.grp.pick（Andy：「市場明細是限制 至多可以看5個 族群 右邊清單不限制」）：同時最多勾幾個 */
      max: () => (window.TwQuota ? window.TwQuota.pick('mkt.grp.pick') : Infinity),
      onMax: (n) => { if (window.TwQuota) window.TwQuota.pickBlock('mkt.grp.pick', n); },
      onChange: (v) => { DIST.groups = v; drawChgDist(); },
    });
  }

  /* 圖16（Andy 2026-09-18）：「站上均線這邊需要可篩選曲線走勢圖可以看，
     需要將所有圖疊加看變化 更直觀分析，並且均線可以分 5 10 20 30 60 120 240 含篩選功能」。
     資料走獨立檔 ma_breadth.json（250 天 × 七條均線 × 27 個族群，約 287KB），
     只有這一頁會載。均線單選（一次看一條，七條疊在一起會看不出族群差異），
     族群複選（預設前 8 個 ＋ 全市場）。*/
  /* ★ 2026-09-25（審查 R5：「8 條線一起畫，成分股只有 3～7 檔的族群每天在 0%／33%／67%／100% 之間跳，
     整張圖糊成一團」）。改成：
     · **預設只畫 2 條**：全市場的「你選的那條均線」（粗實線，預設 MA20）＋ 一條參考線（MA60；選的就是 60 時改 MA20）。
     · 族群一條都不預設；在圖例（或下面的族群鈕）點誰就疊誰上去，兩邊同步。族群線用的是上面選的那條均線。
     · 成分股 < 5 檔的族群名字後面標「樣本少」、線改點線 —— 3 檔的族群一檔翻身就跳 33 個百分點，
       不能跟全市場同等看待。*/
  const MAT = { ma: '20', on: null, sel: null };
  /* 10-19 多圖連動：未選中的變淡寫在資料項／系列的 opacity（不改顏色），深 .55／淺 .35 —— 跟 etfpage.js selDim() 同一組數字 */
  const lnkDim = () => (document.documentElement.getAttribute('data-theme') === 'light' ? 0.35 : 0.55);
  const MAT_SMALL = 5;
  /* ★ 2026-10-09（Andy：「下方依據不同分類做收合功能」）：族群卡依產業鏈分段（半導體／AI 伺服器／一般電子…），
     每段一個可收合的標題列：段名、族群數、段內平均站上 MA20、站上 60% 以上的有幾個。
     收展規矩照全站（手機五條準則第 5 條，網頁也適用）：預設收起、使用者手動展開過的才記住（tw.maSecOpen）；只有一段時直接展開。
     段的順序照鏈的固定順序，段內照舊依 MA20 由高到低（by_group 本來的排序）。*/
  const MA_SEC_KEY = 'tw.maSecOpen';
  const MA_CHAIN_ORDER = ['semiconductor', 'ai_server', 'electronics', 'software', 'financial', 'traditional', 'infrastructure', 'industry'];
  const maCard = (g) => `<div class="ma" data-gid="${g.group_id}" data-gn="${fmt.esc(g.group_name)}">
            <div class="n">${fmt.esc(g.group_name)}<em>${g.n} 檔</em></div>
            <div class="bar"><i style="width:${g.pct20}%;--c:${g.pct20 >= 60 ? 'var(--rise)' : g.pct20 >= 40 ? 'var(--amber)' : 'var(--fall)'}"></i></div>
            <div class="v">MA20 ${g.pct20}%<span>MA60 ${g.pct60}%</span></div></div>`;
  const maGrid = (gs) => `<div class="magrid">${gs.map(maCard).join('')}</div>`;
  function maSections(gs, gt) {
    const chainOf = {}; (gt || []).forEach(g => { if (g && g.group_id) chainOf[g.group_id] = g.chain || 'industry'; });
    const by = {};
    gs.forEach(g => { const c = chainOf[g.group_id] || (String(g.group_id).startsWith('ind_') ? 'industry' : 'other'); (by[c] = by[c] || []).push(g); });
    const keys = Object.keys(by).sort((a, b) => ((MA_CHAIN_ORDER.indexOf(a) + 1) || 99) - ((MA_CHAIN_ORDER.indexOf(b) + 1) || 99));
    let open = {}; try { open = JSON.parse(localStorage.getItem(MA_SEC_KEY) || '{}') || {}; } catch (e) { open = {}; }
    const card = maCard;
    return `<div class="masecs" id="maSecs">${keys.map(k => {
      const arr = by[k], avg = arr.reduce((t, g) => t + (+g.pct20 || 0), 0) / arr.length;
      const strong = arr.filter(g => g.pct20 >= 60).length;
      const isOpen = keys.length === 1 || open[k] === true;
      return `<details class="masec" data-chain="${k}"${isOpen ? ' open' : ''}>
        <summary><span class="ttl">${fmt.esc(chainLabel(k))}</span><em>${arr.length} 個族群</em>
          <span class="avg">平均站上 MA20 <b class="${avg >= 60 ? 'up' : avg >= 40 ? '' : 'down'}">${fmt.n(avg, 0)}%</b></span>
          <span class="mbar" aria-hidden="true"><i style="width:${Math.max(0, Math.min(100, avg)).toFixed(0)}%;--c:${avg >= 60 ? 'var(--rise)' : avg >= 40 ? 'var(--amber)' : 'var(--fall)'}"></i></span>
          <span class="cnt">≥60%：${strong} 個</span><i class="chev" aria-hidden="true">▾</i></summary>
        <div class="magrid">${arr.map(card).join('')}</div></details>`;
    }).join('')}</div>`;
  }
  function wireMaSections() {
    $$('#maSecs > details.masec').forEach(d => d.addEventListener('toggle', () => {
      let open = {}; try { open = JSON.parse(localStorage.getItem(MA_SEC_KEY) || '{}') || {}; } catch (e) { open = {}; }
      open[d.dataset.chain] = d.open;
      try { localStorage.setItem(MA_SEC_KEY, JSON.stringify(open)); } catch (e) { /* 私密視窗 */ }
    }));
  }

  async function drawMaTrend() {
    const host = $('#maTrendBox'); if (!host) return;
    const [mb, gt] = await Promise.all([load('ma_breadth', { fallback: { dates: [], mas: [], series: {} } }),
      load('groups_today', { fallback: [] })]);
    if (!mb || !mb.dates || !mb.dates.length) { return empty('maTrend', '尚無站上均線資料'); }
    const nOf = {}; (gt || []).forEach(g => { if (g && g.group_name) nOf[g.group_name] = g.constituents; });
    /* 「樣本少」看兩件事，任一成立就標：
       ① 成分股 < 5 檔（groups_today 的 constituents）；
       ② **實際算得出均線的**不到 5 檔 —— 成分股 5 檔、但只有 2 檔歷史夠長的族群，
          站上比例只會是 0／50／100%。從資料本身看得出來：全部數值都是 100/k 的倍數（k < 5）。*/
    const effK = (n) => {
      const v = ((mb.series[n] || {})[MAT.ma] || []).filter(x => x != null);
      if (!v.length) return null;
      for (let k = 1; k < MAT_SMALL; k++) { if (v.every(x => Math.abs(x * k / 100 - Math.round(x * k / 100)) < 0.006)) return k; }
      return null;
    };
    const kOf = {}; names0().forEach(n => { kOf[n] = effK(n); });
    const smallN = (n) => (nOf[n] != null && nOf[n] < MAT_SMALL) ? nOf[n] : kOf[n];
    const small = (n) => smallN(n) != null;
    function names0() { return Object.keys(mb.series).filter(n => n !== '全市場'); }
    const names = Object.keys(mb.series).filter(n => n !== '全市場');
    if (!MAT.on) MAT.on = new Set();
    const ref = MAT.ma === '60' ? '20' : '60';
    const mk1 = `全市場 MA${MAT.ma}`, mk2 = `全市場 MA${ref}`;
    const gname = (n) => n + (small(n) ? '（樣本少）' : '');
    // 均線單選
    const pick = $('#maPick');
    if (pick) {
      pick.innerHTML = '<span class="muted">主線用</span>'
        + `<div class="seg tiny" id="maSeg">${(mb.mas || []).map(n =>
          `<button data-n="${n}" class="${String(n) === MAT.ma ? 'on' : ''}">${n} 日</button>`).join('')}</div>`
        + `<span class="muted">參考線 MA${ref}（虛線）；族群線也用主線那條均線</span>`;
      $$('#maSeg button', pick).forEach(b => b.onclick = () => { MAT.ma = b.dataset.n; drawMaTrend(); });
    }
    const sub = $('#maTrendSub');
    const setSub = () => {
      if (sub) sub.textContent = `全市場 MA${MAT.ma}／MA${ref}${MAT.on.size ? `　＋ ${MAT.on.size} 個族群` : ''}　·　${mb.dates[0]} ～ ${mb.dates[mb.dates.length - 1]}`;
    };
    setSub();
    /* 族群挑選（2026-10-04 Andy：原本一大片晶片佔三四排 → 改成跟週期統計同一個可搜尋多選下拉 msDD）。
       清單依「目前站上主線那條 MA 的比例」由高到低排、列右側印百分比；樣本少的照舊在列上標。
       下拉、旁邊的已選標籤、圖例三邊同步（任何一邊改，另外兩邊跟著變）。*/
    const gcol = (n) => (L.gcolorByName ? L.gcolorByName(n) : PALETTE[names.indexOf(n) % PALETTE.length]);
    const lastOf = (n) => { const v = (mb.series[n] || {})[MAT.ma] || []; for (let i = v.length - 1; i >= 0; i--) if (v[i] != null) return v[i]; return null; };
    const byPct = names.slice().sort((a, b) => (lastOf(b) ?? -1) - (lastOf(a) ?? -1));
    const legendSet = (g, on) => { const ci = echarts.getInstanceByDom($('#maTrend'));
      if (ci) ci.dispatchAction({ type: on ? 'legendSelect' : 'legendUnSelect', name: gname(g) }); };
    const setGroups = (next) => {
      names.forEach(n => { const was = MAT.on.has(n), now = next.has(n); if (was !== now) legendSet(n, now); });
      MAT.on = new Set(names.filter(n => next.has(n)).concat([...next].filter(n => !names.includes(n))));
      paintGroups(); setSub();
    };
    const dd = $('#maGroupDD');
    const ms = dd ? msDD(dd, {
      menu: { rf: 'market', kind: 'magroup' },
      onToggle: (c) => { const s = new Set(MAT.on); if (c.checked) s.add(c.dataset.n); else s.delete(c.dataset.n); setGroups(s); },
      onAll: (vis) => setGroups(new Set([...MAT.on, ...vis])),
      onNone: (vis) => { const rm = new Set(vis || names); setGroups(new Set([...MAT.on].filter(n => !rm.has(n)))); },
    }) : null;
    function paintGroups() {
      if (ms) ms.sync({
        rows: byPct.map(n => { const v = lastOf(n);
          return { name: n, on: MAT.on.has(n), color: MAT.on.has(n) ? gcol(n) : hexA(CH.ink3, .45),
            val: v == null ? '—' : `${fmt.n(v, 0)}%`, valTitle: `目前站上 MA${MAT.ma} 的比例`,
            badge: small(n) ? '<em class="smallN">樣本少</em>' : '',
            title: small(n) ? `算得出均線的只有 ${smallN(n)} 檔：一檔翻身就跳 ${Math.round(100 / smallN(n))} 個百分點` : '' }; }),
        count: `依站上 MA${MAT.ma} 比例排序 · 共 ${names.length} 個 · 已選 ${MAT.on.size} 個`,
        label: MAT.on.size ? `已選 ${MAT.on.size} 個` : '未選',
        n: MAT.on.size,
      });
      const key = $('#maGroupKey');
      if (key) msTags(key, [...MAT.on].filter(n => names.includes(n)).map(n => ({ name: n, color: gcol(n), title: `從圖上拿掉 ${gname(n)}` })),
        (n) => { const s = new Set(MAT.on); s.delete(n); setGroups(s); });
      // 色票滑過＝那條線加粗（點一下照舊是拿掉；連動在 maLink）
      if (key) $$('button.snk', key).forEach(b => { b.onmouseenter = () => MAT._hov && MAT._hov(b.dataset.n); b.onmouseleave = () => MAT._hov && MAT._hov(null); });
      if (MAT._paint) MAT._paint();
    }
    paintGroups();
    const selected = { [mk1]: true, [mk2]: true };
    names.forEach(n => { selected[gname(n)] = MAT.on.has(n); });
    const c = chart('maTrend', {
      tooltip: { ...tip, trigger: 'axis',
        formatter: (ps) => `<b>${ps[0].axisValue}</b><br>`
          + ps.filter(q => q.value != null).sort((a, b) => b.value - a.value).slice(0, 12)
              .map(q => `${q.marker}${q.seriesName} ${fmt.n(q.value, 1)}%`).join('<br>') },
      /* ★ 2026-10-09（Andy：「上方需要下拉式清單篩選」）：圖上那一長排可翻頁的圖例（1/6）不畫了，
         族群一律從上面的「族群」下拉挑（msDD，可搜尋、可複選）、旁邊標籤點 × 拿掉。
         legend 元件照留（show:false）—— 它管 selected，下拉勾選靠 legendSelect／legendUnSelect 開關每條線。*/
      legend: { show: false, data: [mk1, mk2, ...names.map(gname)], selected },
      grid: { left: 52, right: 24, top: 14, bottom: 30 },
      xAxis: { ...axisStyle, type: 'category', data: mb.dates, axisLabel: { color: CH.ink3, fontFamily: NUM_FONT, formatter: (v) => String(v).slice(5) } },
      yAxis: { ...axisStyle, min: 0, max: 100, axisLabel: { color: CH.ink3, fontFamily: NUM_FONT, formatter: '{value}%' } },
      series: [
        { id: 'mk1', name: mk1, type: 'line', smooth: .25, showSymbol: false, connectNulls: true, z: 5,
          data: (mb.series['全市場'] || {})[MAT.ma] || [], lineStyle: { width: 2.6, color: CH.ink },
          markLine: { silent: true, symbol: 'none', label: { show: false },
            lineStyle: { color: hexA(CH.ink3, .5), type: 'dashed' }, data: [{ yAxis: 50 }] } },
        { id: 'mk2', name: mk2, type: 'line', smooth: .25, showSymbol: false, connectNulls: true, z: 4,
          data: (mb.series['全市場'] || {})[ref] || [], lineStyle: { width: 1.6, type: 'dashed', color: CH.ink2 } },
        ...names.map((n, i) => ({
          id: 'g:' + n, name: gname(n), type: 'line', smooth: .25, showSymbol: false, connectNulls: true, triggerLineEvent: true,
          emphasis: { disabled: true },      // 加粗／變淡由 maLink 自己畫，不讓 ECharts 的 emphasis 再疊一層
          data: (mb.series[n] || {})[MAT.ma] || [],
          lineStyle: { width: 1.5, type: small(n) ? 'dotted' : 'solid',
            color: L.gcolorByName ? L.gcolorByName(n) : PALETTE[i % PALETTE.length] },
        })),
        /* 預覽線：滑過／選取的族群如果沒有疊在圖上（下拉沒勾），先用這條粗線把它畫出來 —— 不動圖例、不動下拉的勾選。
           名字刻意跟圖例的名字不同（圖例裡沒勾的名字會被 legend 藏掉）。*/
        { id: 'maPrev', name: '（預覽）', type: 'line', smooth: .25, showSymbol: false, connectNulls: true, z: 8, silent: true,
          data: [], lineStyle: { width: 3.4, color: CH.ink } },
      ],
    }, { notMerge: true });
    maLink(c, { names, gname, gcol, small, mb, mk1, mk2 });
    if (c) {
      c.off('legendselectchanged');
      c.on('legendselectchanged', (p) => {
        names.forEach(n => { if (p.selected[gname(n)]) MAT.on.add(n); else MAT.on.delete(n); });
        paintGroups(); setSub();
      });
    }
  }

  /* 10-19 多圖連動 #13（style_guide 十八，照 etfpage.js comboLink 的寫法）：站上均線走勢 ⇄ 族群方格 ⇄ 已選色票。
     · 滑過方格／色票／圖上那條線：那條線加粗（3.4）、其他線變淡（lnkDim）；方格那格 .lnk-hl。
       那個族群沒疊在圖上（下拉沒勾）時，用預覽線（maPrev）先畫出來，滑出就收掉 —— 不動下拉的勾選。
     · 點方格／圖上的線＝鎖定（MAT.sel），其他方格也一起變淡；再點同一格方格才進族群頁；點同一條線、或點空白處＝取消。
     · 色票點一下照舊是「從圖上拿掉」（色票上有 ×），只加滑過。
     · 選取記在 MAT.sel：換均線重畫後還在；手機不自動捲動。*/
  function maLink(c, o) {
    if (!c) { MAT._pick = MAT._hov = MAT._paint = null; return; }
    let hov = null;
    const has = (n) => n != null && Object.prototype.hasOwnProperty.call(o.mb.series, n) && n !== '全市場';
    if (MAT.sel != null && !has(MAT.sel)) MAT.sel = null;
    const paint = () => {
      if (c.isDisposed()) return;
      const f = has(hov) ? hov : MAT.sel, d = lnkDim();
      const onChart = f != null && MAT.on.has(f);
      try {
        c.setOption({ series: [
          { id: 'mk1', lineStyle: { opacity: f == null ? 1 : d } },
          { id: 'mk2', lineStyle: { opacity: f == null ? 1 : d } },
          ...o.names.map(n => ({ id: 'g:' + n, z: n === f ? 7 : 2,
            lineStyle: { width: n === f ? 3.4 : 1.5, opacity: f == null || n === f ? 1 : d } })),
          { id: 'maPrev', name: f != null && !onChart ? o.gname(f) + '（預覽）' : '（預覽）',
            data: f != null && !onChart ? ((o.mb.series[f] || {})[MAT.ma] || []) : [],
            lineStyle: { width: 3.4, color: f != null ? o.gcol(f) : CH.ink, type: f != null && o.small(f) ? 'dotted' : 'solid' } },
        ] });
      } catch (e) { /* 提示框與 dispose 競態 */ }
      const box = $('#maTrendBox'); if (box) box.dataset.lnk = f == null ? '' : f;
      $$('#mktBody .ma[data-gn]').forEach(el => { const on = f != null && el.dataset.gn === f;
        el.classList.toggle('lnk-hl', on); el.classList.toggle('lnk-sel', MAT.sel != null && el.dataset.gn === MAT.sel);
        el.classList.toggle('lnk-dim', MAT.sel != null && !on); });
      $$('#maGroupKey button.snk').forEach(b => b.classList.toggle('hl', f != null && b.dataset.n === f));
    };
    // ⚠ 觸控點一下，zrender 會收到指標事件的 click 又收到瀏覽器補發的 click ⇒ 同一處 350ms 內第二下不算（comboLink 踩過）
    let last = { k: '', t: 0 };
    const sel = (n, src) => { const k = src + ':' + n, t = Date.now(); if (src && last.k === k && t - last.t < 350) return false; last = { k, t };
      MAT.sel = n; hov = null; paint(); return true; };
    MAT._paint = paint;
    MAT._hov = (n) => { if (hov !== n) { hov = n; paint(); } };
    MAT._pick = (n, gid) => { if (MAT.sel === n) { location.hash = '#industry/group/' + gid; return; } sel(n, 'card'); };
    const nameOf = (p) => (p && typeof p.seriesId === 'string' && p.seriesId.startsWith('g:') ? p.seriesId.slice(2) : null);
    c.off('mouseover'); c.off('mouseout'); c.off('click');
    c.on('mouseover', (p) => { const n = nameOf(p); if (n) MAT._hov(n); });
    c.on('mouseout', (p) => { if (nameOf(p)) MAT._hov(null); });
    c.on('click', (p) => { const n = nameOf(p); if (n) sel(MAT.sel === n ? null : n, 'line'); });
    // ⚠ zr.off('click') 一定要帶函式：不帶會把 ECharts 自己的 click 一起拔掉
    const zr = c.getZr(); if (zr._maBlank) zr.off('click', zr._maBlank);
    zr._maBlank = (e) => { if (!e.target && MAT.sel != null) sel(null, ''); }; zr.on('click', zr._maBlank);
    $$('#mktBody .ma[data-gn]').forEach(el => { el.onmouseenter = () => MAT._hov(el.dataset.gn); el.onmouseleave = () => MAT._hov(null); });
    if (!MAT._doc) {   // 卡片外的空白處也算取消：整頁只掛一次
      MAT._doc = true;
      document.addEventListener('click', (e) => {
        if (MAT.sel == null || !MAT._paint || !$('#maTrend') || !document.contains(e.target)) return;
        if (e.target.closest('.ma[data-gn], #maTrendBox, #maGroupCtl, #maPick, .echarts-tooltip, [role="dialog"], .masec > summary, .m4fold')) return;
        MAT.sel = null; MAT._paint();
      }, true);
    }
    paint();
  }

  /* 10-19 多圖連動 #15（style_guide 十八）：右邊分頁表 ⇄ 左邊漲跌分佈直條。
     · 滑過表格一列：它的漲跌幅落在哪一根，那根全亮＋外框、其他變淡；那列 .hl。滑出恢復。
     · 分頁停在「漲停／跌停」：那幾檔所在的直條（通常是 +8～+10 與 ≥ +10、或對稱那兩根）常亮，一眼看出漲停在分佈的哪裡。
     · 點直條：照舊打開下鑽名單（不改），同時右表裡落在那根的列一起 .hl。
     · 表格列點一下照舊直接進個股頁（不改）—— 這張表是排行，不是同一份資料的明細；連動只加滑過與高亮。*/
  function distLinkTable(t) {
    const rows = $$('#mktInner tr[data-code]');
    const chgOf = {}; (t && t[1] || []).forEach(r => { if (r && r.code != null && r.chg_pct != null) chgOf[r.code] = +r.chg_pct; });
    rows.forEach(tr => { const v = chgOf[tr.dataset.code]; if (v != null && isFinite(v)) tr.dataset.bin = String(distBin(v)); });
    const lim = t && (t[0] === '漲停' || t[0] === '跌停') && t[1] && t[1].length;
    DIST.tabBins = lim ? new Set(rows.map(tr => tr.dataset.bin).filter(x => x != null).map(Number)) : null;
    let hovTr = null;
    DIST.rows = () => $$('#mktInner tr[data-code]').forEach(tr => tr.classList.toggle('hl',
      tr === hovTr || (DIST.pick != null && tr.dataset.bin === String(DIST.pick))));
    rows.forEach(tr => {
      tr.onmouseenter = () => { if (tr.dataset.bin == null) return; hovTr = tr; DIST.hov = new Set([+tr.dataset.bin]); if (DIST.repaint) DIST.repaint(); };
      tr.onmouseleave = () => { if (hovTr !== tr) return; hovTr = null; DIST.hov = null; if (DIST.repaint) DIST.repaint(); };
    });
    DIST.hov = null;
    if (DIST.repaint) DIST.repaint(); else DIST.rows();
  }

  function drawChgDist() {
    const host = $('#chgDistBox'); if (!host) return;
    /* ★ D4：即時模式下換成「這一輪抓到報價的那幾檔」的即時漲跌幅。
       欄位和 stocks.json 一模一樣（`mudRows()` 負責對齊），所以下面整段完全不用改。*/
    const live = mudLive();
    const all = live ? mudRows() : (D.stocks || []);
    if (!all.length) { host.innerHTML = ''; return; }
    const isEtf = (r) => /^00/.test(String(r.code || ''));
    const pool = all.filter(r => r.chg_pct != null
      && (!DIST.market || r.market === DIST.market)
      && (DIST.etf || !isEtf(r))
      && (!DIST.groups || DIST.groups.has(r.group || '（未分類）')));
    // -10 ~ +10 每 2% 一格，共 10 格，外加兩端溢出
    const edges = [-10, -8, -6, -4, -2, 0, 2, 4, 6, 8, 10];
    const labels = ['≤ -10'];
    for (let i = 0; i < edges.length - 1; i++) labels.push(`${edges[i]} ~ ${edges[i + 1]}`);
    labels.push('≥ +10');
    /* ★ 2026-09-28 下鑽：每一根長條的**成員**跟家數一起算、用同一條分格規則（binOf）——
       以前點長條時另外用一段條件重篩一次，+8～+10 那格的上界寫成 ≤ 10，剛好 10.00% 的會同時出現在兩格，
       名單筆數就跟長條上的數字對不起來。現在長條上的數字就是 members[i].length。*/
    const binOf = distBin;
    const members = labels.map(() => []);
    pool.forEach(r => { members[binOf(+r.chg_pct)].push(r); });
    const bins = members.map(m => m.length);
    const n = pool.length || 1;
    // 常態曲線：用這批樣本自己的平均與標準差，疊上去看「今天偏左還偏右」
    const mu = pool.reduce((s2, r) => s2 + (+r.chg_pct), 0) / n;
    const sd = Math.sqrt(pool.reduce((s2, r) => s2 + Math.pow(+r.chg_pct - mu, 2), 0) / n) || 1;
    const mids = labels.map((_, i) => (i === 0 ? -11 : i === labels.length - 1 ? 11 : (edges[i - 1] + edges[i]) / 2));
    const norm = mids.map(x => n * 2 / (sd * Math.sqrt(2 * Math.PI)) * Math.exp(-Math.pow(x - mu, 2) / (2 * sd * sd)));
    // 選中那一根照原色、其他淡掉 —— 名單開著時一眼看得出「右邊這份是哪一根」
    /* 10-19 多圖連動 #15：亮哪幾根的優先序＝滑過右表那一列（DIST.hov）＞點開名單的那根（DIST.pick）＞右表停在漲停／跌停分頁（DIST.tabBins）。
       亮的那根加外框，其他變淡 lnkDim()（深 .55／淺 .35，跟 etfpage selDim 同一組；改前固定 .35）。
       ⚠ 漲停／跌停分頁只加外框、不把其他根變淡：右表預設就停在「漲停」，一進來整張分佈就灰掉一大半會被讀成「選了什麼」。*/
    const actBins = () => DIST.hov || (DIST.pick != null ? new Set([DIST.pick]) : DIST.tabBins);
    const barData = () => { const act = actBins(), soft = act && act === DIST.tabBins, d = lnkDim();
      return bins.map((v, i) => { const on = !!act && act.has(i);
        return { value: v, itemStyle: { color: chgColor(mids[i], 6), borderRadius: [3, 3, 0, 0],
          opacity: !act || on || soft ? 1 : d, borderColor: on ? CH.ink : 'transparent', borderWidth: on ? (soft ? 2 : 1.2) : 0 } }; }); };
    if (DIST.pick != null && DIST.pick >= labels.length) DIST.pick = null;
    const distNarrow = ((host.clientWidth || 600) - 70) / labels.length < 30;   // 1440 一格 ~34px：斜 30° 字形本身不相碰（外接框會交疊，那是旋轉框的假陽性）
    const c = chart('chgDist', {
      tooltip: { ...tip, trigger: 'axis',
        formatter: (ps) => { const i = ps[0].dataIndex;
          return `<b>${labels[i]}%</b><br>${bins[i]} 檔（${fmt.n(bins[i] / n * 100, 1)}%）`; } },
      /* 2026-10-06 文字重疊普查：12 根柱、斜 30° 的區間字（「-10 ~ -8」）在手機寬（圖 ~300px，一格 ~20px）互相壓成一串。
         一格不到 30px 時改直立 90°（12px 字直立只佔 ~14px 寬），底部留高放得下最長的「-10 ~ -8」。*/
      grid: { left: 50, right: 20, top: 26, bottom: distNarrow ? 62 : 34 },
      xAxis: { ...axisStyle, type: 'category', data: labels, axisLabel: { color: CH.ink3, fontSize: 12, interval: 0, rotate: distNarrow ? 90 : 30 } },
      yAxis: { ...axisStyle, name: '家數', nameTextStyle: { color: CH.ink3, fontSize: 12 },
        /* 2026-10-06 文字重疊普查：最高那一根不在刻度上時（例 918 → 刻度 300 一格），ECharts 會在頂端多標一個非整格的 max（1,250），
           跟下面的 1,200 只差 50 家、兩個字疊在一起。不標 max，頂端格線照畫。*/
        axisLabel: { color: CH.ink3, showMaxLabel: false } },
      series: [
        { type: 'bar', data: barData(),
          barWidth: '72%',
          label: { show: true, position: 'top', color: CH.ink3, fontSize: 12,
            formatter: (q) => (q.value ? `${q.value}` : '') } },
        { type: 'line', data: norm, smooth: true, symbol: 'none', silent: true,
          lineStyle: { color: hexA(CH.ink3, .8), width: 1.4, type: 'dashed' } },
      ],
    }, { notMerge: true });
    DIST.repaint = () => { const ci = echarts.getInstanceByDom($('#chgDist')); if (!ci || ci.isDisposed()) return;
      try { ci.setOption({ series: [{ data: barData() }] }); } catch (e) { /* 競態 */ }
      const act = actBins(); host.dataset.lnk = act ? [...act].sort((a, b2) => a - b2).join(',') : '';
      if (DIST.rows) DIST.rows(); };
    host.dataset.lnk = '';
    const sub = $('#distSub');
    /* ★ D4：副標一定要跟著模式換 —— 即時那一版的分母是「抓到報價的這幾檔」，
       寫成和盤後一樣的「N 檔」會被讀成全市場（完整的口徑說明在上面的 `#mktLive`）。*/
    /* ★ 2026-09-24 說明精簡：「虛線＝常態曲線」那句搬進「怎麼看 ?」（HOW.mkt 最下面一行），這裡只留讀數。*/
    if (sub) sub.textContent = (live ? `⚡ 即時 · ${n} 檔（非全市場）　` : `${n} 檔　`)
      + `平均 ${fmt.pct(mu)}　標準差 ${fmt.n(sd, 2)}%`;
    /* ================================================================ 下鑽（2026-09-28）
       Andy：「漲跌家數這邊點擊長條圖後，會顯示個股在右邊可以看」。
       · 點**那一欄的任何地方**都算點到那一根（不是只有長條本身）—— 0 家、1 家的長條只有一兩個像素高，
         手機上根本點不到；用 convertFromPixel 換算出第幾欄。
       · 名單在圖的右邊（≤640 在圖下面），代號／名稱／漲跌幅／成交值，筆數＝長條上的家數（不截斷，名單自己捲）。
       · 預設依漲跌幅排（正的那半由大到小、負的那半由小到大 ＝ 越極端越上面），可切成交值。
       · 再點另一根就換；點圖的空白處（格線外）、名單外面、按 × 或 Esc 收起。
       · 點一列（或名稱）進個股頁。*/
    const pickBox = $('#distPick');
    const closePick = () => {
      DIST.pick = null;
      if (pickBox) { pickBox.hidden = true; pickBox.innerHTML = ''; }
      DIST.repaint();
    };
    const openPick = (i) => {
      if (!pickBox) return;
      DIST.pick = i;
      const neg = i < 5;                           // 0 以下那五根（≤-10、-10～-8…-2～0）
      const rows = members[i].slice().sort(DIST.sort === 'to'
        ? (a, b2) => (b2.turnover || 0) - (a.turnover || 0)
        : neg ? (a, b2) => (+a.chg_pct) - (+b2.chg_pct) : (a, b2) => (+b2.chg_pct) - (+a.chg_pct));
      pickBox.hidden = false;
      pickBox.dataset.bin = String(i);
      pickBox.innerHTML = `<div class="dph"><b>${labels[i]}%</b><span class="m"><em class="dpn">${rows.length}</em> 檔${live ? '（即時，成交值為估算）' : ''}</span>
          <button type="button" class="x" id="distPickX" aria-label="收起名單" title="收起">×</button></div>
        <div class="seg tiny dpsort" id="distSort">
          <button type="button" data-s="chg" class="${DIST.sort === 'chg' ? 'on' : ''}">依漲跌幅</button>
          <button type="button" data-s="to" class="${DIST.sort === 'to' ? 'on' : ''}">依成交值</button></div>
        <div class="dplist">${rows.length ? `<table><thead><tr><th class="l">代號</th><th class="l">名稱</th><th>漲跌幅</th><th>成交值</th></tr></thead><tbody>`
          // data-chg／data-to 放原始數值：畫面上的百分比四捨五入到兩位，驗收要拿原值比對分格邊界
          + rows.map(r => `<tr data-code="${r.code}" data-chg="${+r.chg_pct}" data-to="${r.turnover != null ? r.turnover : ''}"><td class="l cd">${r.code}</td>`
            + `<td class="l"><a href="#stock/${r.code}" title="看 ${fmt.esc(r.name || '')} 個股頁">${fmt.esc(r.name || L.cname[r.code] || r.code)}</a>${freqBadge(r.code)}</td>`
            + `<td class="${fmt.cls(r.chg_pct)}">${fmt.pct(+r.chg_pct, 2)}</td>`
            + `<td>${r.turnover != null ? fmt.yi(r.turnover) : '—'}</td></tr>`).join('')
          + '</tbody></table>' : '<div class="empty">這一段沒有股票</div>'}</div>`;
      $$('tr[data-code]', pickBox).forEach(tr => tr.onclick = (e) => { if (e.target.closest('a')) return; goStock(tr.dataset.code); });
      $('#distPickX', pickBox).onclick = closePick;
      $$('#distSort button', pickBox).forEach(bt => bt.onclick = () => { DIST.sort = bt.dataset.s; openPick(i); });
      DIST.repaint();
      dismissable(pickBox, closePick);
      // 手機名單排在圖下面：打開時捲到看得到名單頂端（已經看得到就不動）
      if (window.innerWidth <= 640) {
        const r = pickBox.getBoundingClientRect();
        if (r.top > window.innerHeight - 80) pickBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    };
    if (c) {
      c.off('click');
      const zr = c.getZr();
      if (zr.__distClick) zr.off('click', zr.__distClick);
      zr.__distClick = (e) => {
        const pt = [e.offsetX, e.offsetY];
        if (!c.containPixel('grid', pt)) { closePick(); return; }     // 點到格線外的空白＝收起
        const v = c.convertFromPixel({ gridIndex: 0 }, pt);
        const i = Math.round(Array.isArray(v) ? v[0] : v);
        if (!(i >= 0 && i < labels.length)) return;
        openPick(i);
      };
      zr.on('click', zr.__distClick);
    }
    // 篩選（市場／ETF／族群）或即時每分鐘重畫之後，名單跟著換成新的成員，停在同一根
    if (DIST.pick != null) openPick(DIST.pick); else { if (pickBox) pickBox.hidden = true; DIST.repaint(); }
  }

  /* ================================================================ 漲跌家數／漲跌分佈的「即時」模式（D4）
     Andy 2026-09-23：「漲跌幅需要多一個『即時』Mode」。比照資金分流樹與輪動時鐘那兩顆「即時」鈕：
     同一顆 `.pb.livebtn`／同一套 seg、按下去切換、每分鐘一輪、再按一次退回盤後，**盤後是預設**。

     ── 這個模式在回答什麼 ──
       盤後那一版回答「今天收盤，全市場 2000 多檔的漲跌長什麼樣」；
       即時這一版回答「**現在這一刻，我們抓得到的這一批**的漲跌長什麼樣」。
       這是兩個不同的問題，所以下面那條誠實界線不是客套話，是這張圖的定義本身。

     ── 誠實界線（`mudStamp()` 會把每一條都印在畫面上，不准省略）──
       ① **這不是全市場。** 即時報價是逐檔打的，一輪最多幾百檔；這裡抓的是
          **人工族群的成分股聯集**（`groups_detail` 去掉 `ind_*` 自動桶），約 440 檔，
          而 `stocks.json` 有 2300 多檔。所以畫面上一定要同時寫出
          「抓到幾檔 / 想抓幾檔 / 佔全市場幾 %」三個數字（＝比照 `rlvStamp()` 的涵蓋率寫法）。
       ② **樣本是偏的，不只是少。** 這一批是「有人工分族群的股票」，本來就偏中大型、偏電子，
          所以即時的分佈會比全市場窄、平均會比較貼近權值股。這句話要寫出來，
          不然使用者會把它讀成「全市場的縮影」。
       ③ **漲跌幅是真的，成交值是估的。** 漲跌幅＝(現價 − 昨收) ÷ 昨收，是真值；
          「成交值前段」那一格用的是「現價 × 累計張數 × 1000」的**估算值**
          （即時端點沒有每檔的累積成交金額），和盤後的真實成交值不是同一個東西。
       ④ **非盤中按下去畫的是最後一次報價的快照**，不是盤中變化。

     ── 為什麼不直接抓全市場 ──
       2300 檔要 24 個請求、而且每分鐘一輪；免費代理撐不住，也沒有必要 ——
       「現在誰在漲」看這 440 檔已經夠做判斷，把口徑寫清楚比硬湊一個假的全市場有用。*/
  const MUD = { on: false, q: {}, at: 0, busy: false, err: '', intraday: true,
    timer: null, reqs: 0, hit: 0, codes: 0, quoteAt: '' };
  const MUD_BATCH = 100;               // 一個請求塞幾檔（沿用 live.js 實測的批次大小）
  /* ★ 2026-09-29（Andy：「即時…至少 5S 更新一次」）：60 秒 → 5 秒（＝Live.FAST_MS）。
     一輪 5 個請求，要排 live.js 的節流閥（每 5 秒最多 3 個），所以實際一輪約 10 秒輪完；
     還沒輪完的時候下一個 5 秒直接跳過（MUD.busy），不會越排越多。卡上印的是真的更新時間，不是假裝 5 秒。*/
  const MUD_MS = 5 * 1000;

  /* 這一輪要抓哪些股票：所有**人工族群**的成分股（去重）。
     自動桶（`ind_*`）跳過 —— 光 ETF 一格就三百多檔，抓它不會讓分佈更準，只會把請求數翻倍。*/
  /* ★ 2026-10-05（Andy 10:41 盤中截圖：切到即時「看不出有即時」）：抓取範圍改成三段聯集、上限 MUD_CAP 檔，
     每一段各抓到幾檔都記在 MUD.src，狀態列逐段印出來（「即時只涵蓋 N 檔：族群 X＋自選 Y＋成交值前段 Z」）。
     為什麼不抓全市場：2300 多檔＝21 個請求，live.js 的節流閥每 5 秒最多 3 個 → 一輪要 35 秒以上，
     而且整個分頁的其他即時（自選、大盤三張圖）都要排在它後面；上限 550 檔＝6 個請求、一輪約 10 秒。
     成交值前段補位的意義：盤後成交值大的那幾百檔，就是盤中最可能出現在「漲幅／成交值前段」的那批。*/
  const MUD_CAP = 550;

  /* ★ 2026-10-05 漲跌停判定（跟管線 build_payload.limit_flags／roc.limit_up_price 同一套，改一邊要改另一邊）：
     Andy 拿券商 App 對 10/02 名單對不起來 —— 舊版「漲幅 ≥ 9.5%」把 00715L 期街口布蘭特正2（ETF，+11.33%）
     和沒鎖住的 3163 波若威（+9.52%，收 713、漲停價 716）都算進漲停。證交所的定義是「價格＝漲停價」：
     漲停價＝昨收 × 1.1 依升降單位（tick）向下取整、跌停價＝昨收 × 0.9 向上取整；只認普通股（4 碼數字、非 0 開頭）。
     即時報價本身有帶漲停價／跌停價（mis 的 u／w）就用它，沒有才自己算。*/
  const twTick = (p) => (p < 10 ? 0.01 : p < 50 ? 0.05 : p < 100 ? 0.1 : p < 500 ? 0.5 : p < 1000 ? 1 : 5);
  function twLimitPrice(prev, up) {
    const raw = prev * (up ? 1.1 : 0.9);
    const f = up ? Math.floor : Math.ceil, eps = up ? 1e-6 : -1e-6;
    let t = twTick(raw), v = f(raw / t + eps) * t;
    if (twTick(v) !== t) { t = twTick(v); v = f(raw / t + eps) * t; }   // 取整後跨到另一個價位：用那一段的 tick 重算
    return Math.round(v * 100) / 100;
  }
  const isCommon = (c) => /^[1-9]\d{3}$/.test(String(c || ''));
  function twLimitHit(code, price, prev, lu, ld) {
    if (!isCommon(code) || price == null || !prev) return 0;
    const up = lu != null ? lu : twLimitPrice(prev, true), dn = ld != null ? ld : twLimitPrice(prev, false);
    if (price > prev && Math.abs(price - up) < 1e-6) return 1;
    if (price < prev && Math.abs(price - dn) < 1e-6) return -1;
    return 0;
  }
  function mudCodes() {
    const det = D.groups_detail || {};
    const seen = new Set(), out = [];
    const src = { group: 0, watch: 0, turnover: 0 };
    const add = (c, k) => { c = String(c || ''); if (!c || seen.has(c) || out.length >= MUD_CAP) return; seen.add(c); out.push(c); src[k]++; };
    Object.keys(det).forEach(gid => {
      if (isAutoBucket(gid)) return;
      ((det[gid] || {}).members || []).forEach(m => add(m.code, 'group'));
    });
    try { if (window.TwWatch) window.TwWatch.tabs().forEach(t => t.codes.forEach(c => add(c, 'watch'))); } catch (e) { /* 自選還沒載入 */ }
    (D.stocks || []).slice().sort((a, b) => (b.turnover || 0) - (a.turnover || 0)).forEach(r => add(r.code, 'turnover'));
    MUD.src = src;
    return out;
  }

  /* 把報價換成「和 stocks.json 同樣欄位」的列，下游（分佈圖、五個分頁、表格）完全不用改。
     ★ 只回**真的抓到報價**的那幾檔 —— 沒抓到的不可以拿收盤值混進來充數，
       那會變成「一半即時一半盤後」的分佈圖，比不做還糟。*/
  function mudRows() {
    const all = D.stocks || [];
    const out = [];
    all.forEach(r => {
      const q = MUD.q[String(r.code)];
      if (!q || q.chgPct == null) return;
      out.push({ ...r, chg_pct: q.chgPct, ud: undefined,
        lim: twLimitHit(r.code, q.price, q.prevClose, q.limitUp, q.limitDown),
        close: q.price != null ? q.price : r.close,
        // 成交值是估的（端點沒有每檔的累積成交金額）；畫面上有寫，tooltip 也有寫
        turnover: (q.price != null && q.volume != null) ? q.price * q.volume * 1000 : null,
        est: true });
    });
    return out;
  }
  const mudLive = () => MUD.on && !MUD.err && Object.keys(MUD.q).length > 0;

  async function mudFetch() {
    if (!window.Live || !window.Live.fetchQuotes) throw new Error('即時報價載入失敗');
    const codes = mudCodes();
    if (!codes.length) throw new Error('成分股資料尚未載入');
    const q = {};
    let reqs = 0, bad = 0, lastErr = null;
    /* ★ 2026-10-05：一批失敗（某一檔代號讓上游回錯、逾時）只丟那一批，不再讓整輪變成「抓不到」退回盤後；
       全部失敗才算失敗，原因用最後一批的錯誤（連不到代理／逾時／HTTP 碼）。*/
    for (let i = 0; i < codes.length; i += MUD_BATCH) {
      reqs++;
      try { Object.assign(q, await window.Live.fetchQuotes(codes.slice(i, i + MUD_BATCH))); }
      catch (e) { bad++; lastErr = e; }
    }
    if (bad === reqs && lastErr) throw lastErr;
    const hit = Object.keys(q).filter(c => q[c] && q[c].chgPct != null);
    if (!hit.length) throw new Error('報價缺漲跌幅');
    MUD.bad = bad;
    MUD.q = q; MUD.reqs = reqs; MUD.codes = codes.length; MUD.hit = hit.length;
    MUD.quoteAt = (q[hit[0]] || {}).time || '';
    MUD.at = Date.now(); MUD.err = '';
  }

  /* 狀態列。★ 誠實標示全部寫在這裡、不散在圖上 —— 圖上塞不下，
     而這幾句話少一句整張圖就會被讀錯（和 `rlvStamp()` 同一條規矩）。*/
  function mudStamp() {
    const el = $('#mktLive'); if (!el) return;
    if (!MUD.on) { el.hidden = true; el.innerHTML = ''; return; }
    el.hidden = false;
    /* ⚠ 順序：**錯誤要排在「抓取中」前面**。抓失敗時 `MUD.at` 永遠是 0，
       先判 `!MUD.at` 的話畫面會一直停在「抓取中…」，使用者完全看不到失敗原因，
       也按不到「一鍵退回盤後」。*/
    if (MUD.err) {
      el.innerHTML = `<b class="bad">即時抓不到報價</b>　${fmt.esc(MUD.err)}`
        + '　·　仍顯示<b>盤後</b>資料'
        + '　<button type="button" class="btn small" id="mktLiveBack">退回盤後</button>';
      const b = $('#mktLiveBack'); if (b) b.onclick = () => mudOff();
      return;
    }
    /* 還沒有任何一輪成功過（`at` 是 0）＝第一輪還在路上。
       ★ 不可以用 `MUD.busy` 當條件：`mudToggle()` 會先畫一次狀態列、再去跑第一輪，
         那一瞬間 `busy` 還是 false，畫面就會先閃一格「涵蓋率 —%」的假資訊。*/
    if (!MUD.at) { el.innerHTML = '<b>即時</b>　抓取中…'; return; }
    const uni = (D.stocks || []).length || 0;
    /* ★ 2026-10-06（Andy：「這類資訊一律拿掉」，DECISIONS #329）：開頭的「即時 最後更新 HH:MM:SS（台北）每 5 秒更新（報價 …）」
       ／「現在不是盤中…最後一次報價的快照」拿掉（那是時段，不是口徑）；涵蓋率、估算口徑照留。*/
    el.innerHTML = '<b class="live">即時</b>'
      // 最後更新時間只留機器讀數（藏起來的 .liveat，驗收比「真的往前走」用），畫面不顯示
      + `<span class="liveat" hidden>${(window.Live && window.Live.hms ? window.Live.hms(MUD.at) : new Date(MUD.at).toTimeString().slice(0, 8))}</span>`
      + `　·　<b>涵蓋率 ${uni ? fmt.n(MUD.hit / uni * 100, 1) : '—'}%</b>（${MUD.hit}／${uni} 檔）`
      + `<br><b id="mudCover">即時只涵蓋 ${MUD.hit} 檔</b>（族群成分股＋自選＋成交值前段），偏中大型、偏電子，不是全市場；`
      + '<b>漲跌幅是真的、成交值是估的</b>（現價 × 累計張數）。';
  }

  async function mudTick() {
    if (!MUD.on || MUD.busy) return;
    /* 離開這一頁就把即時關掉 —— 每 5 秒對一個看不到的畫面打 5 個請求，
       使用者沒有任何方式察覺，只會看到額度莫名其妙被吃掉。
       ⚠ 這一條要排在 Live.due 前面：盤後 due 會擋掉 30 分鐘內的每一跳，排在後面的話離開頁面要等半小時才關得掉。*/
    if (!/^#market/.test(location.hash || '')) { mudOff(false); return; }
    if (document.hidden) return;               // 分頁在背景：不打（其他三個即時模式在計時器那裡擋，這支的計時器沒擋）
    // ★ 2026-09-29：計時器 5 秒一跳；盤後只在還沒抓過／超過 30 分鐘才真的抓（Live.due）
    if (window.Live && window.Live.due && !window.Live.due(MUD.at)) return;
    if (window.Live && window.Live.cooling && window.Live.cooling('mud')) return;   // 上一輪失敗 → 退避中（10、20、40…秒）
    MUD.busy = true; MUD.intraday = !window.Live || window.Live.isIntraday();
    let good = true; const t0 = Date.now();
    try { await mudFetch(); } catch (e) { good = false; MUD.err = (e && e.message) || String(e); }
    if (window.Live && window.Live.report) window.Live.report('mud', good, t0);
    MUD.busy = false;
    if (!MUD.on) return;
    if (mktKind === 'updown') drawMarket('updown');
    mudStamp();
  }
  function mudOff(redraw) {
    MUD.on = false;
    if (MUD.timer) { clearInterval(MUD.timer); MUD.timer = null; }
    MUD.q = {}; MUD.err = ''; MUD.at = 0;
    if (redraw !== false && mktKind === 'updown') drawMarket('updown');
  }
  function mudToggle() {
    if (MUD.on) return mudOff();
    if (!liveOK()) return;                     // 不是管理者：即時打不開（DECISIONS #326）
    /* ⚠ 這裡**不可以**先把 `MUD.busy` 設成 true —— `mudTick()` 開頭就是
       `if (!MUD.on || MUD.busy) return;`，設了它第一輪會直接被自己擋掉，
       畫面永遠停在「抓取中…」（實測踩過）。*/
    MUD.on = true; MUD.err = '';
    if (window.Live && window.Live.report) window.Live.report('mud', true);   // 重新打開：清掉上次的退避，第一輪馬上抓
    MUD.intraday = !window.Live || window.Live.isIntraday();
    drawMarket('updown');                      // 先把「抓取中…」畫出來，不要讓人按了沒反應
    mudTick();
    if (!MUD.timer) MUD.timer = setInterval(mudTick, MUD_MS);
  }

  /* ★ 2026-10-04（Andy：「當我在此頁面有更動時，點擊其他分頁後，都需要恢復 Default 值」）：
     市場明細四個分頁上的設定**全部不保存**，切分頁（頁內四顆）或離開到別的路由再回來，一律回預設：
     · 漲跌家數：漲跌分佈的市場別、族群篩選、含 ETF、下鑽名單的排序與開著的那一根、下面的名單分頁
     · 法人連買賣：投信／外資／合計（預設投信）、天數門檻（預設 ≥3 天）
     · 站上均線：主線 MA 天數（預設 20）、疊上去的族群（預設不選）、圖例分頁（圖重畫就回第一頁）
     · 今日候選：面向、欄位排序、展開的那一列、族群篩選
     同一個分頁裡「即時」每 5 秒重畫不會觸發（kind 沒變、也沒離開過）。*/
  function mktReset() {
    mktTab = 0;
    Object.assign(DIST, { market: '', groups: null, etf: false, pick: null, sort: 'chg', hov: null, tabBins: null });
    Object.assign(streakState, { who: 'trust', days: 3, view: streakViewDflt(), all: false, groups: null });
    Object.assign(instState, { view: 'daily', mode: 'streak', sw: '1', per: '6m', sel: null, hov: null, sk: 'd', sd: -1, groups: null, tblAll: false });
    MAT.ma = '20'; MAT.on = null;
    candFacet = 'all'; candSort = { key: null, dir: 1 }; candOpen = null; candGroups = null;
  }
  /* ★ 2026-10-06（Andy 截圖市場明細「今日候選」標題右邊那塊空白：「這邊旁邊備註不構成投資建議的相關注意事項提醒」）：
     有判定／評分／建議意味的卡，標題列右側一律一行小字免責 —— 跟選股策略標題旁那一句同一種
     （12px、一行不換行、放不下省略、全文放 title）。文字集中在這一份，各卡用 App.disc(key) 或
     <small data-disc="key"> 取同一份，免得每張卡各寫一句、口徑走樣。普查表見 docs/disclaimer_audit_1006.md。
     [短句（畫面上那一行）, 全文（滑過看得到）]。短句一律「不構成投資建議」開頭：窄卡片只露得出前七八個字，
     實測 1440 個股基本面卡只剩 101px —— 重點放後面就只看得到「動能分與估值…」，看不到免責本身。*/
  /* ★ 2026-10-07 01:15（Andy：「需要備註這是透過統計、計算，完全不構成投資參考這類提醒，在該分頁上方，但不要額外多一個大欄位」）：
     畫面上那一行全站統一成同一句 DISC_LINE（技術評分、選股策略、個股 AI 分析、族群排行，以及 10-06 已掛的卡），
     不再每張卡各寫一句 —— 同一頁出現兩句意思重疊的免責反而像在湊字。各卡的細節（A／B 是什麼、分區名稱是什麼）
     留在 title（滑過看得到）。改前短句一律「不構成投資建議：…」開頭，是為了窄卡只露得出前七八個字；
     改後 CSS 讓這一行放不下整句時整行掉到標題列下方（.disc-line 的 min-width），所以整句都看得到，不靠開頭字。*/
  const DISC_LINE = '以下為依公開資料統計計算之結果，不構成任何投資建議或參考';
  const DISC = {
    cand: [DISC_LINE,
      '「今日關注」是把符合預先公開之技術與籌碼條件的股票列出來：A＝回檔型態條件成立、B＝突破型態條件成立，都是固定規則的判定，'
      + '不是買賣建議，也不構成投資建議。本站非證券投資顧問，投資決策與風險由使用者自行判斷並承擔。'],
    rot: [DISC_LINE,
      '改善／領先／轉弱／落後四個階段、族群資金排行，以及旁邊的描述（例如「相對強度仍高、動能轉弱」），都是依族群相對大盤的強弱與動能'
      + '用固定規則判讀，描述的是價格強弱（不是資金流入流出），不是買賣建議，也不構成投資建議。本站非證券投資顧問。'],
    tag: [DISC_LINE,
      '符合／未符合是用月營收、季報與籌碼資料套固定條件算出來的描述，不是買賣建議，也不構成投資建議。本站非證券投資顧問。'],
    fund: [DISC_LINE,
      '動能分（從 50 分起加減）與本益比在自己歷史、同業之間的位置，都是固定規則算出來的描述，不是買賣建議，也不構成投資建議。本站非證券投資顧問。'],
    pe: [DISC_LINE,
      '低估／價值／合理／觀望／高估／警示是這一檔自己歷史本益比的分位區間名稱，只描述現在的本益比落在過去的哪一段，'
      + '不是買賣建議，也不構成投資建議。本站非證券投資顧問。'],
    tech: [DISC_LINE,
      '技術分、九顆技術燈號與 SMC 結構都是用公開的價量資料套固定規則算出來的，只描述目前的技術狀態，不是買賣建議，也不構成投資建議。本站非證券投資顧問。'],
    ai: [DISC_LINE,
      '由固定規則與公開資料自動產生（技術評分、SMC 結構、九顆技術燈號、法人與融資、集保大戶、本益比分位、營收與 EPS、公告新聞），'
      + '只描述資料目前的狀態，非投資建議。本站非證券投資顧問。'],
  };
  function discHTML(k, id) {
    const d = DISC[k]; if (!d) return '';
    return `<small class="disc-line" role="note" data-disc="${k}"${id ? ` id="${id}"` : ''} title="${fmt.esc(d[1])}">${fmt.esc(d[0])}</small>`;
  }
  /* index.html 裡寫死的 <small data-disc="rot"> 只放位置，文字在這裡填（同一份 DISC）*/
  function fillDisc(root) {
    (root || document).querySelectorAll('small[data-disc]').forEach(el => {
      const d = DISC[el.dataset.disc]; if (!d) return;
      el.classList.add('disc-line'); el.setAttribute('role', 'note');
      if (el.textContent !== d[0]) el.textContent = d[0];
      el.title = d[1];
    });
  }

  /* 2026-10-10：今日關注的權限晚到（/v1/perm/me 回來前先照預設畫了名單）→ 權限一換就重畫這一頁 */
  window.addEventListener('tw:perm', () => { if (/^#market\/cand/.test(location.hash || '') && typeof mktKind !== 'undefined' && mktKind === 'cand') { try { drawMarket('cand'); } catch (e) { /* 頁還沒準備好：下次進來照新權限畫 */ } } });
  function drawMarket(kind) {
    // 舊書籤 #market/top5 進來時落回漲跌家數（那一頁 2026-09-18 拿掉了）
    // 2026-10-20：「法人連買賣」併進「三大法人」（日報／連續買賣超用頁內分段切換），舊網址 #market/streak 導到 #market/inst 並停在連續買賣超
    const wantStreak = kind === 'streak';
    if (wantStreak) { kind = 'inst'; try { history.replaceState(null, '', '#market/inst'); } catch (e) { /* 網址列改不了就算了 */ } }
    if (!MKT.some(m => m[0] === kind)) kind = 'updown';
    if (kind !== mktKind || mktLeft) { mktReset(); MKT_ST.candOk = undefined; }
    if (wantStreak) instState.view = 'streak';   // 換分頁或離開再回來：這頁所有設定回預設（見 mktReset）；今日關注的「這次進來算過了沒」也歸零
    mktLeft = false;
    mktKind = kind;
    // 法人連買賣的讀法在那張卡自己的 trust「?」；頁級 mkt 那顆在這一頁藏起來，不讓同一張卡標題出現兩顆內容重疊的「?」
    { const mb = $('.howbtn[data-how="mkt"]'); if (mb) mb.style.display = kind === 'inst' ? 'none' : ''; }
    $$('#mktSeg2 button').forEach(b => b.classList.toggle('on', b.dataset.k === kind));
    /* 2026-10-20（Andy：「上方已經有標題了，拿掉」）：期貨籌碼／三大法人／信用交易三頁，頁首已寫「市場明細 xxx」，
       卡內那條「市場明細：xxx ?」重複 → 加 .mkt-notitle 把它藏起來（樣式在 futpages.js 的 fpGlobalCss；其他頁不變）。「?」各頁卡內自有。 */
    { const card = $('#v-market > .card'); if (card) card.classList.toggle('mkt-notitle', kind === 'fut' || kind === 'inst' || kind === 'credit'); }
    // 標題列右側的免責：只有「今日候選」這一頁有 A／B 判定，其他分頁是事實統計，不掛（2026-10-06）
    { const dz = $('#mktDisc'); if (dz) { dz.hidden = kind !== 'cand'; if (kind === 'cand') fillDisc(dz.parentElement); } }
    const heat = D.market_heat || {}, b = heat.breadth || {}, mv = b.movers || {};
    const gt = D.groups_today || [], cands = D.candidates || [], gd = D.groups_detail || {};
    const body = $('#mktBody'); const title = $('#mktTitle');
    /* ★ 2026-10-02 卡頓（DECISIONS #284）：下面每一條路都會把 #mktBody 整塊換掉（innerHTML）。
       換之前先把裡面的 ECharts 實例（漲跌分佈 #chgDist）dispose —— 不收的話 ECharts 的實例表一直抓著舊容器、畫布、事件，
       回收不掉：實測每進一次市場明細漏 1 張；「⚡ 即時」開著時每 5 秒重畫一次，等於每 5 秒漏 1 張。畫面不變。*/
    if (body && typeof echarts !== 'undefined') body.querySelectorAll('[_echarts_instance_]').forEach(d => {
      try { const i = echarts.getInstanceByDom(d); if (i && !i.isDisposed()) i.dispose(); } catch (e) { /* 已經沒了 */ }
    });
    if (window.TwMktFut && window.TwMktFut.has(kind)) {   // 融資餘額／外資期貨口數／期貨多空比（site/marketfut.js）
      { const mb = $('.howbtn[data-how="mkt"]'); if (mb) mb.style.display = 'none'; }
      window.TwMktFut.draw(kind, body, title, { chart, fmt, load, msDD });
      return;
    }
    const PCT = ['漲跌', r => `<span class="${fmt.cls(r.chg_pct)}">${fmt.pct(r.chg_pct, 2)}</span>`];
    const CLOSE = ['收盤', r => fmt.n(r.close)];
    const TO = ['成交值', r => fmt.yi(r.turnover)];
    const bind = () => $$('#mktBody tr[data-code]').forEach(tr =>
      tr.onclick = (e) => { if (e.target.closest('a')) return; goStock(tr.dataset.code); });

    if (kind === 'updown') {
      /* ★ D4（Andy 2026-09-23「漲跌幅需要多一個『即時』Mode」）：
         同一塊版面兩種口徑。盤後＝後端算好的全市場統計（`market_heat.breadth.movers`）；
         即時＝這一輪抓到報價的那幾百檔自己重算一次。
         兩者**不可以混著用** —— 混一半會得到一張誰也不是的圖，所以下面是整段分岔，
         而且每一個數字旁邊都跟著同一份涵蓋率說明（`#mktLive`）。*/
      const live = mudLive();
      const lr = live ? mudRows() : [];
      const top = (arr, key, dir) => arr.slice()
        .sort((a, b) => dir * ((a[key] || 0) - (b[key] || 0))).slice(0, 30);
      /* ★ 2026-10-05：漲幅／跌幅前段只排「有 10% 漲跌幅限制的個股」—— 普通股、|漲跌幅| ≤ 10%
         （Andy：「高過 10% 就不顯示，因為通常不是個股」）；勾「含 ETF」才把 ETF 也排進來（ETF 仍不算漲停）。*/
      const rankable = (r) => (isCommon(r.code) || (DIST.etf && /^00/.test(String(r.code))))
        && r.chg_pct != null && Math.abs(+r.chg_pct) <= 10 + 1e-6;
      const cnt = live ? {
        adv: lr.filter(r => r.chg_pct > 0).length,
        dec: lr.filter(r => r.chg_pct < 0).length,
        flat: lr.filter(r => r.chg_pct === 0).length,
        lu: lr.filter(r => r.lim === 1).length,
        ld: lr.filter(r => r.lim === -1).length,
      } : null;
      // 盤後：stocks.json 每列帶 lim（管線 limit_flags）；舊 payload 沒有這個欄位時退回管線算好的 movers 名單
      const st = D.stocks || [];
      const hasLim = st.some(r => 'lim' in r);
      const eodLU = hasLim ? st.filter(r => r.lim === 1).sort((a, b) => (b.turnover || 0) - (a.turnover || 0)) : (mv.limit_up || []);
      const eodLD = hasLim ? st.filter(r => r.lim === -1).sort((a, b) => (b.turnover || 0) - (a.turnover || 0)) : (mv.limit_down || []);
      /* ★ 2026-09-25（審查 R5：按「⚡ 即時」後，鈕已經亮了、標題卻還是盤後的「784 漲／1314 跌」，
         要等第一輪報價回來（0.7～4 秒）才換 —— 那段時間畫面上兩個口徑對不起來）。
         第一輪還在路上時，標題**當場**就換成「即時抓取中」，並明講下面暫時仍是盤後那一份。*/
      const pending = MUD.on && !live && !MUD.err;
      /* ★ 2026-10-05：即時抓失敗時標題**也要講**（以前只寫在下面那條狀態列，標題照樣是盤後的數字，
         Andy 盤中切即時看到「漲停 56、跌停 6」以為即時沒作用）。
         ★ 2026-10-06（Andy：「這類資訊一律拿掉」，DECISIONS #329）：標題不再寫資料日期、「盤後」、「⚡ 即時 HH:MM:SS」——
         資料新鮮度看全站資料狀態徽章與頁首時間。留下的只有「只涵蓋 N 檔（非全市場）」（口徑，不是時段）與抓取中／抓不到（狀態）。
         不改成圖示或滑過提示，直接拿掉（Andy 10-06 再強調「一律拿掉」）。*/
      /* ★ 2026-10-30（Andy：「總覽的資訊為何和熱力圖對不上……檢查其他資訊是否一樣」普查）：漲跌家數跟總覽摘要卡／漲跌家數分佈卡同一個口徑——
         stocks.json 逐檔、udBinOf 級距（全部上市＋上櫃、含 ETF）。以前這裡直接印 market_heat 的證交所口徑（530 漲／1620 跌），
         同一天總覽是 570 漲／1659 跌，差的就是 ETF 那幾十檔，兩邊對不上。逐檔資料缺席（舊 payload）才退回 market_heat。 */
      let udUp = 0, udDn = 0;
      st.forEach(r => { const bn = r && udBinOf(r); if (bn == null || bn === false) return; if (bn > 5) udUp++; else if (bn < 5) udDn++; });
      const eodCnt = `${udUp + udDn ? udUp : (heat.advancers || 0)} 漲／${udUp + udDn ? udDn : (heat.decliners || 0)} 跌・漲停 ${eodLU.length}、跌停 ${eodLD.length}`;
      title.innerHTML = live
        ? `漲跌家數 <small id="mktTitleLive">只涵蓋 ${lr.length} 檔（<b>非全市場</b>）：${cnt.adv} 漲／${cnt.dec} 跌`
          + `・漲停 ${cnt.lu}、跌停 ${cnt.ld}</small>`
        : pending
        ? `漲跌家數 <small class="mktpending">即時抓取中…</small>`
        : MUD.on && MUD.err
        ? `漲跌家數 <small class="mktliveerr"><b class="bad">即時抓不到：${fmt.esc(MUD.err)}</b>　${eodCnt}</small>`
        : `漲跌家數 <small>${eodCnt}</small>`;
      const sets = (live ? [
        /* ★ 2026-09-24 說明精簡：每一頁上方那行只留一句定義；檔位、估算口徑搬進「怎麼看 ?」（HOW.mkt）。
           即時那三個「只排抓到的這批／估算」**留在畫面上**（短版）—— 少了它會被讀成全市場或真實成交值。*/
        ['漲停', lr.filter(r => r.lim === 1), '現價＝漲停價（只認普通股）'],
        ['跌停', lr.filter(r => r.lim === -1), '現價＝跌停價（只認普通股）'],
        ['漲幅前段', top(lr.filter(rankable), 'chg_pct', -1), '現在漲最多的（只排抓到的這批、排除 >10% 與非個股）'],
        ['跌幅前段', top(lr.filter(rankable), 'chg_pct', 1), '現在跌最多的（只排抓到的這批、排除 >10% 與非個股）'],
        ['成交值前段', top(lr.filter(r => r.turnover != null), 'turnover', -1),
          '量最大的（⚠ 成交值是估算）'],
      ] : [
        /* ★ 2026-09-25（Andy：「所有說明都拿掉，改成 ? 點擊後可觀看說明」）：盤後這五頁的一句定義
           （漲幅 ≥ 9.5%、今天漲最多的…）本來就寫在 HOW.mkt 的小字裡，卡片上不再重複；
           即時那五句留著 —— 那是「只排抓到的這批／成交值是估算」的警示，不寫會被讀成全市場。*/
        ['漲停', eodLU, ''],
        ['跌停', eodLD, ''],
        // 含 ETF 勾起時改從 stocks.json 排（管線的 movers.up／down 只有普通股）
        ['漲幅前段', DIST.etf ? top(st.filter(rankable).filter(r => r.chg_pct > 0), 'chg_pct', -1) : mv.up, ''],
        ['跌幅前段', DIST.etf ? top(st.filter(rankable).filter(r => r.chg_pct < 0), 'chg_pct', 1) : mv.down, ''],
        ['成交值前段', mv.turnover, ''],
      ]).filter(t => t[1] && (t[1].length || live || t[0] === '漲停' || t[0] === '跌停'));
      if (!sets.length && !live) { body.innerHTML = '<div class="empty">今天沒有明細資料</div>'; return; }
      if (mktTab >= sets.length) mktTab = 0;
      const draw = () => {
        const t = sets[mktTab];
        // 即時模式剛按下去、報價還沒回來時 sets 會是空的 —— 給一句話，不要留一塊空白
        if (!t) { $('#mktInner').innerHTML = '<div class="empty">即時報價載入中</div>'; return; }
        $('#mktInner').innerHTML = (t[2] ? `<div class="kpinote">${t[2]}</div>` : '')
          + (t[1].length ? stockTable(t[1], [PCT, CLOSE, TO]) : `<div class="empty">${live ? '抓到的這批' : '今天'}沒有${t[0]}的股票</div>`);
        bind();
        distLinkTable(t);
      };
      /* ★ D4：模式切換列。盤後是預設（Andy 指定），即時那一顆亮起來的樣子沿用
         全站那顆 `.pb.livebtn`（資金分流樹、輪動時鐘都是同一顆），不另外發明一種。*/
      /* ★ 2026-10-08：模式切換列只畫給站主或管理員（改前：人人都畫、data-live-ui 靠 CSS 藏；改後：不是站主或管理員整列不進 DOM）。
         #mktLive（即時狀態字）照留 —— 它預設 hidden、mudStamp 要寫它，非站主或管理員時永遠不會打開。*/
      body.innerHTML = (liveOK() ? `<div class="row" style="gap:8px;align-items:center;margin:0 0 10px" data-live-ui>
          <div class="seg tiny" id="mktMode">
            <button data-m="eod" class="${live || MUD.on ? '' : 'on'}">盤後</button>
            <button data-m="live" class="${MUD.on ? 'on' : ''}">⚡ 即時</button></div>
        </div>` : '') + `
        <div id="mktLive" class="note livenote" ${MUD.on ? '' : 'hidden'}></div>
        <div class="mktduo" id="mktDuo">
        <div class="card mktdist" style="padding:12px 14px">
          <div class="row spread"><h3 style="margin:0">漲跌分佈 <small id="distSub"></small> <button class="howbtn pop" data-how="mktdist" data-ttl="漲跌分佈" type="button" aria-label="漲跌分佈怎麼看">?</button></h3>
            <div class="howtxt" id="how-mktdist" hidden></div>
            <div class="row" id="distFilter" style="gap:8px;flex-wrap:wrap"></div></div>
          <div class="distlay"><div id="chgDistBox"><div id="chgDist" class="chart"></div></div>
            <div class="distpick" id="distPick" role="region" hidden aria-label="這一段的個股"></div></div></div>`
        /* ★ 2026-10-03（Andy 截 #market：「兩大欄位並排」，DECISIONS #300）：
           漲跌分佈圖卡＋分頁表格（漲停｜跌停｜漲幅前段｜跌幅前段｜成交值前段）桌機左右並排；
           表格卡自己捲、表頭固定，高度＝圖卡高度（CSS `.mktlist` 的 contain:size，表的長度不參與決定列高）。
           ≤1100px 疊回上下（那時表格卡拿掉 contain、自己最多 460px 再捲）。元素 id（#mktTabs／#mktInner）沿用。*/
        + `<div class="card mktlist" id="mktList"><div class="seg" id="mktTabs">${sets.map((t, i) =>
        `<button data-i="${i}" class="${i === mktTab ? 'on' : ''}">${t[0]} <em>${t[1].length}</em></button>`).join('')}</div>`
        + `<div id="mktInner"></div></div></div>`;
      $$('#mktMode button').forEach(b => b.onclick = () => {
        const want = b.dataset.m === 'live';
        if (want === MUD.on) return;              // 已經在這個模式就不要白重畫一次
        mudToggle();
      });
      mudStamp();
      wireDistFilter();
      drawChgDist();          // ★ 一定要在 body.innerHTML 之後 —— #chgDistBox 是那時才存在的
      $$('#mktTabs button').forEach(btn => btn.onclick = () => {
        mktTab = +btn.dataset.i;
        $$('#mktTabs button').forEach(x => x.classList.toggle('on', x === btn)); draw();
      });
      draw();
      return;
    }

    if (kind === 'fut' && window.TwFut) { window.TwFut.draw('fut', body, title); return; }   // futpages.js
    if (kind === 'inst' && instState.view !== 'streak') {
      /* ★ 2026-10-20（Andy：「也需要在盤後提供當天即時的法人買賣超狀況」）：當天三大法人，不是連續天數。
         上面四格＝外資／投信／自營／合計的全市場淨買賣超（點格子或右上按鈕切換），下面左右兩欄＝所選法人買超前 10／賣超前 10。
         金額＝股數×當日收盤價（估算），口徑與資料日見「?」。畫完設 data-ready，社群截圖用 window.TwSnapReady('inst-today') 等它。*/
      renderInstReport(title, body, MKT_ST.inst || {}, MKT_ST.imkt || {});
      return;
    }

    if (kind === 'inst') {   // view＝streak：原「法人連買賣」整段（2026-10-20 併進三大法人）
      /* 2026-09-28 從總覽搬過來（Andy：「法人連續買賣超 資訊移動到市場明細」）。
         控制列、四象限、滾輪放大與拖曳全部照舊（renderTrust／wireStreak 一行沒改），只是換了一個家；
         元素 id（#streakSub／#streakWho／#streakDays／#trustWrap／#trust）沿用，舊驗收與說明都還對得上。
         投信／外資／合計與天數門檻存在 streakState，換分頁再回來停在原本的選擇。*/
      title.innerHTML = instState.mode === 'today' ? '個股三大法人買賣超' : '法人連續買賣超';          // 讀法在「?」（全站規矩：卡片上不放說明句）
      const who = streakState.who, dd = streakState.days;
      const tdy = instState.mode === 'today';
      body.innerHTML = instViewSeg() + `<div class="mktstreakbar">
          <span class="pill" id="streakSub" data-readout></span>
          <div class="row">
            ${instModeSeg()}${tdy ? instSwSeg() : ''}
            ${tdy ? '' : `<div class="seg tiny" id="streakView" role="group" aria-label="畫法">${[['rank', '排行'], ['quad', '四象限']].map(([k, l]) =>
              `<button type="button" data-v="${k}" class="${k === streakState.view ? 'on' : ''}">${l}</button>`).join('')}</div>`}
            <div class="seg tiny" id="streakWho">${[['trust', '投信'], ['foreign', '外資'], ['total', '合計']].map(([k, l]) =>
              `<button data-w="${k}" class="${k === who ? 'on' : ''}">${l}</button>`).join('')}</div>
            <span id="streakGroupDD"></span>
            ${tdy ? '' : `<select class="minisel" id="streakDays" title="連續天數門檻（買與賣都套用）">${[2, 3, 5, 8, 12].map(d =>
              `<option value="${d}"${d === dd ? ' selected' : ''}>≥${d} 天</option>`).join('')}</select>`}
            <button class="howbtn pop" data-how="trust" data-ttl="法人連續買賣超" type="button" aria-label="法人連續買賣超怎麼看">?</button>
          </div></div>
        <div class="howtxt" id="how-trust" hidden></div>
        <div id="trustRank" class="strankbox"${streakState.view === 'quad' ? ' hidden' : ''}></div>
        <div id="trustWrap"${streakState.view === 'quad' ? '' : ' hidden'}><div id="trust" class="chart" style="min-height:360px"></div></div>`;
      renderTrust(MKT_ST.trust, MKT_ST.cands, MKT_ST.streak);
      wireStreak(MKT_ST.trust, MKT_ST.cands, MKT_ST.streak);
      wireInstViewSeg(); wireInstModeSeg(); wireInstSw(); wireStreakGroups();
      return;
    }

    if (kind === 'ma') {
      const gs = (b.by_group || []);
      title.innerHTML = `站上均線 <small>全市場 ${b.pct_above_ma20 ?? '—'}% 站上 MA20（樣本 ${b.n ?? '—'} 檔）</small>`;
      body.innerHTML = `<div class="card" style="margin:0 0 14px;padding:12px 14px">
          <div class="row spread"><h3 style="margin:0">站上均線走勢 <small id="maTrendSub">七條均線疊起來看變化</small></h3></div>
          <div class="row" id="maPick" style="gap:10px;flex-wrap:wrap;font-size:12.5px;color:var(--ink-2);margin:8px 0"></div>
          <div id="maGroupCtl">
            <div class="rotdd wide msdd" id="maGroupDD" data-dd="magroup">
              <button type="button" class="ddbtn" aria-haspopup="true" aria-expanded="false" title="挑要疊上去比的族群（可搜尋、可複選）">族群：<b>未選</b><i aria-hidden="true">▾</i></button>
              <div class="ddpanel" aria-label="族群（可複選）" hidden>
                <input type="search" class="sndd-q" placeholder="搜尋族群名稱" aria-label="搜尋族群名稱" autocomplete="off">
                <div class="ddbar"><span class="muted sndd-n"></span>
                  <button type="button" class="btn small dd-all">全選</button>
                  <button type="button" class="btn small dd-none">全不選</button></div>
                <div class="ddlist"></div>
              </div>
            </div>
            <div class="snkey" id="maGroupKey" aria-label="已選族群（點 × 拿掉）"></div>
          </div>
          <div id="maTrendBox"><div id="maTrend" class="chart" style="min-height:300px"></div></div></div>`
        + (gs.length ? (document.documentElement.classList.contains('m4') ? maGrid(gs) : maSections(gs, gt)) : '<div class="empty">尚無均線統計</div>');   // 手機（html.m4）照舊一片方格，mobile4.js 自己摺成段
      /* 10-19 多圖連動（style_guide 十八）：方格第一下＝選取（走勢圖那條線加粗、其他變淡），再點同一格才進族群頁。
         走勢圖還沒畫好（drawMaTrend 是非同步）之前點到，照舊直接進族群頁 —— 不讓第一下變成沒反應。*/
      $$('#mktBody .ma[data-gid]').forEach(e => e.onclick = () => {
        if (MAT._pick) MAT._pick(e.dataset.gn, e.dataset.gid); else location.hash = '#industry/group/' + e.dataset.gid; });
      MAT._pick = null;
      wireMaSections();
      drawMaTrend();
      return;
    }

    if (kind === 'top5') {
      const top = gt.slice().sort((a, c) => c.turnover - a.turnover).slice(0, 10);
      title.innerHTML = `資金集中 <small>前五大族群吃掉 ${heat.top5_share != null ? heat.top5_share.toFixed(1) + '%' : '—'} 的成交值</small>`;
      body.innerHTML = `<div class="top5grid">${top.map((g, i) => {
          const det = gd[g.group_id] || {};
          const ms = (det.members || []).slice().sort((a, c) => (c.turnover || 0) - (a.turnover || 0)).slice(0, 10);
          return `<div class="t5"><div class="h">${i + 1}. ${L.group(g.group_id, g.group_name)}<em>${fmt.n(g.turnover_share, 1)}%</em></div>
            <div class="m">${fmt.yi(g.turnover)}　<span class="${fmt.cls(g.chg_pct)}">${fmt.pct(g.chg_pct)}</span>　${g.constituents || 0} 檔</div>
            <div class="ls">${ms.map(m => L.stock(m.code, m.name)).join('') || '<span class="muted">成分股整理中</span>'}</div></div>`;
        }).join('')}</div>`;
      return;
    }

    // 今日候選
    /* ★ 2026-10-10 Andy：「註冊免費會員 今日關注限制不可以看」＋「這種訊息不要用跳出的方式表示，功能反灰旁邊備註就好」：
       沒權限（features.js mkt.cand；訪客／註冊會員預設關）→ 名單**根本不畫進畫面**（不是畫了再模糊），原位置放一塊反灰示意列＋一行字。
       不跳視窗、不蓋升級卡。權限晚到（tw:perm）時下面的監聽會重畫這一頁。*/
    /* ★ 2026-10-11（DECISIONS #354，Andy：「功能要曝光度…我們可以開放…但就是限制功能」→「限制次數才對」）：註冊會員開＋每日 3 次。
       每「進一次今日關注分頁」算一次（同一次停在這頁的重畫 —— 權限晚到、換主題 —— 不重算；離開再進來算下一次）。
       用完＝跟沒權限同一塊反灰示意列，字換成「今日關注今日 3 次已用完・Plus 以上可增加」，名單一樣不畫進畫面。
       權限還沒到（不限次）時先放行、不記，等 tw:perm 重畫時才記（不然權限晚到的那一次會白看）。*/
    const candGate = () => {
      const Q = window.TwQuota; if (!Q || !Q.use || MKT_ST.candOk === true) return true;
      if (Q.limit('mkt.cand') === Infinity) return true;
      MKT_ST.candOk = Q.use('mkt.cand');
      return MKT_ST.candOk;
    };
    const candNo = window.TwPerm && !window.TwPerm.can('mkt.cand') ? 'Plus 以上可查看今日關注' : !candGate() ? `今日關注今日 ${window.TwQuota.limit('mkt.cand')} 次已用完・Plus 以上可增加` : '';
    if (candNo) {
      title.innerHTML = '今日關注';
      const bar = (w) => `<span style="display:block;height:10px;border-radius:5px;width:${w}%;background:var(--line-2)"></span>`;
      body.innerHTML = `<div class="candlock" id="candLock" aria-label="今日關注：${candNo}" style="position:relative;padding:4px 0 8px">
        <table class="tbl" aria-hidden="true" style="opacity:.45;filter:grayscale(1);width:100%;pointer-events:none"><thead><tr><th class="l">股票</th><th>判定</th><th>綜合分</th><th>漲跌</th><th>收盤</th></tr></thead>
        <tbody>${[62, 48, 70, 55, 40, 66].map(w => `<tr><td class="l">${bar(w)}</td><td>${bar(40)}</td><td>${bar(50)}</td><td>${bar(60)}</td><td>${bar(55)}</td></tr>`).join('')}</tbody></table>
        <p class="candlock-t" style="margin:12px 0 0;font-size:14px;color:var(--ink-2);text-align:center">${candNo}</p></div>`;
      return;
    }
    const ab = cands.filter(c => c.grade === 'A' || c.grade === 'B');
    const use = ab.length ? ab : cands.slice().sort((a, c) => (c.score_all || 0) - (a.score_all || 0)).slice(0, 40);
    /* 2026-10-08 權限矩陣 mkt.cand.n：今日關注最多顯示前幾檔（訪客 3、註冊會員 10、付費不限） */
    const candCap = window.TwQuota ? window.TwQuota.pick('mkt.cand.n') : Infinity;
    title.innerHTML = `今日關注 <small>${ab.length ? `A ${cands.filter(c => c.grade === 'A').length} 檔 / B ${cands.filter(c => c.grade === 'B').length} 檔` : '今天沒有 A / B'}</small>`;
    // A／B 的定義在 HOW.mkt；「今天沒有 A／B」是警示（名單不是進場訊號），留在畫面上
    body.innerHTML = (ab.length ? '' : `<div class="kpinote">今天沒有 A／B：依綜合分列前 40，只是排序、不是型態訊號</div>`)
      + stockTable(use.slice(0, candCap).map(c => ({ code: c.code, name: c.name, group_id: c.group_id, group_name: c.group,
          chg_pct: c.chg_pct, close: c.close, grade: c.grade, verdict: c.verdict, score: c.score_all })),
        [['判定', r => r.grade ? `<span class="grade ${r.grade}">${r.grade}</span>` : `<span class="muted">${fmt.esc(r.verdict || '—')}</span>`],
         ['綜合分', r => r.score != null ? fmt.n(r.score, 0) : '—'], PCT, CLOSE])
      + (use.length > candCap ? `<div class="kpinote" id="candCap">目前方案只顯示前 ${candCap} 檔（共 ${use.length} 檔）<button type="button" class="btn small" id="candCapGo">看更多 →</button></div>` : '');
    { const g = $('#candCapGo'); if (g) g.onclick = () => window.TwQuota && window.TwQuota.pickBlock('mkt.cand.n', candCap); }
    bind();
  }

  // ---------------------------------------------------------------- 總覽
  async function renderOverview() {
    wireHowto($('#v-overview'));
    // 最上面三張大盤圖（加權 / 櫃買 / 台指期）。它自己去抓 mis 的當日分時，不等下面的 JSON。
    if (window.Market3 && !(_swrPass && document.getElementById('m3Frame'))) window.Market3.mount();   // 背景換新資料的重畫不重掛大盤三張圖（它有自己的即時流程）
    /* ★ 2026-09-23：多載一份 `sankey_daily` —— 右下角那塊換成「昨日資金分流樹」（D7）之後
       總覽也要用到它。它和資金流向頁吃的是**同一份檔案**（同一個口徑，不另外算一份）。 */
    // ★ 2026-09-23：`group_valuation` 不再載入 —— 總覽的「族群估值」散布圖已移除，它是全站最後一個讀者。
    /* ★ 2026-09-24 積木化 #4b（docs/feature_modules.md §4）：以前這一行寫成 `trust, , , sd`，
       把 `groups_detail` 與 `inst_streak` 的回傳值丟掉，只為了讓全域快取 `D` 被填滿 ——
       `renderTrust` 再去讀 `D.inst_streak`。兩塊程式碼靠「誰先把 D 填滿」溝通，
       延後或搬走任何一塊，另一塊就會拿到空的（原則二的反例）。
       現在 `inst_streak` 明確當參數傳給 `market.streak`（renderTrust／wireStreak）。
       `groups_detail` 的讀者是熱力面板與族群展開這幾支共用工具（heatPanel／toggleRotMembers…），
       它們仍然讀 `D`，要改得整條呼叫鏈一起穿參數 —— 留給下一棒，這裡先把回傳值具名，
       至少讀程式的人看得到「這一份是為了誰載的」。 */
    /* ★ 2026-09-24 總覽改版：多載 `stocks`（漲跌家數分佈要逐檔的漲跌幅，跟市場明細的「漲跌分佈」同一份）。
       `candidates` 仍然載 —— 法人卡的 tooltip 靠它查中文名（今日候選表本身已經拿掉）。*/
    /* ★ 2026-09-28：「法人連續買賣超」搬到市場明細（#market/streak），總覽不再載 trust_streak／inst_streak。*/
    /* ★ 2026-10-04 首屏效能（Andy：「處理開啟頁面延遲，打開後快速看到資訊」）：
       以前這裡是**一個** Promise.all 等九份檔全部到齊才開始畫任何一張卡 —— 熱力圖只要 groups_today（42KB）＋rotation（11KB），
       卻要陪 stocks、groups_detail 這些大檔一起等（實測數字見 commit 訊息）。
       現在九份照舊**同時**發出去（平行，不是序列），但每張卡只等**它自己用到的那幾份**，誰的資料先到誰先畫：
         · 熱力圖：groups_today ＋ rotation
         · 資金輪盤：flow_v3
         · 摘要卡列：market_heat ＋ stocks ＋ flow_v3 ＋ sankey_daily ＋ themes（口徑不變：仍然要 stocks 逐檔才算，不退回 heat 的家數）
         · 首屏下方三張（資金分流樹／熱門題材／漲跌家數）：捲近了才畫，畫的時候才等自己的檔
       groups_detail 與 candidates 沒有任何一張卡在「畫」的時候用到（只有點方塊後的成分股面板、tooltip 查名字與即時層讀 D），
       照舊預先載入，但不再擋著畫圖。 */
    /* 2026-10-07 開頁速度第二輪：candidates（159KB）與 groups_detail（102KB）沒有任何一張卡在「畫」的時候用到，
       改成首屏畫完（bootPaint）才發，不跟熱力圖／輪盤／摘要卡搶頻寬。開站之後再進總覽，bootPaint 早就放行了，等於照舊。*/
    const P = { heat: load('market_heat'), gt: load('groups_today'), rot: load('rotation'), cands: afterPaint('candidates'),
      f3: loadRrgLite(), th: load('themes'), gd: afterPaint('groups_detail', { low: true }), sd: load('sankey_daily', { fallback: null }), stocks: load('stocks', { fallback: [] }) };
    const tasks = [];
    // ① 熱力圖：資料最小、最常先到
    tasks.push((async () => { const [gt, rot] = await Promise.all([P.gt, P.rot]); renderHeat(gt, rot); })());
    // ② 資金分流樹的高度先定（不等它的圖），避免熱力圖畫完又被同一排撐高重畫
    tasks.push(P.sd.then((sd) => {
    /* ★ 2026-09-24 效能：資金分流樹（#ovFlow）延後畫，但它的**高度**現在就定下來（跟 renderOvFlow 同一條公式）。
       這張圖跟熱力圖在同一排：它畫完才把自己撐高的話，熱力圖會跟著被拉長（實測 617 → 800px），
       等於熱力圖剛畫完又得整張重畫一次（resize ＋ 重排標籤）。先把高度給它，熱力圖第一次就畫在最後的尺寸上。*/
      { const ovf = $('#ovFlow');
      if (ovf && sd && (sd.dates || []).length && (sd.groups || []).length) {
        const k = sd.dates.length - 1;
        const vs = sd.groups.map(g => (g.tv || [])[k] || 0).filter(v => v > 0);
        if (vs.length) {
          ovf.style.height = Math.max(300, vs.length * 22 + 46) + 'px';
          const sub = $('#ovFlowSub');                 // 小標也先寫好（它換行數一變，這一欄一樣會長高）
          if (sub) sub.textContent = ovFlowSubText(sd.dates[k], vs.length, vs.reduce((a, v) => a + v, 0) || 1);
        }
      } }
    }));
    /* ---- 摘要卡列（Andy 2026-09-28，取代原本那條 KPI 細列「加權指數｜成交值｜漲跌家數｜前五族群佔比」）。
       他的原話：「我想要以這種方式呈現數據在K線圖上方，並且將圖二紅框處拿掉。
                  現在上方的數據如下：漲跌家數 -> 上漲 下跌 平盤、資金輪盤、資金分流樹、熱門題材」。
       · 加權指數：下面三張大盤圖的加權那一格本來就寫著同一個數字（market3.js），拿掉不丟資訊。
       · 成交值：放進「漲跌家數」卡的最後一行（大盤體質那一張）。刻意**不**放進「資金分流樹」卡 ——
         那張卡的百分比分母是族群成交值（1/n 拆分後的合計），跟全市場成交值不是同一個數，擺在一起會被讀成「佔 7756 億的 39%」。
       · 前五族群佔比：資金分流樹卡的比例條就是同一件事的更完整版本（前幾大去向各佔多少）；完整的集中度圖仍在資金流向頁。
       節點沿用 #hero（market3.js 的 placeKpi 會把它搬進大盤三張圖卡片裡、手機由 mobile3.js 放到指數列下面），內容整個換掉。*/
    tasks.push((async () => { const [heat, stocks, f3, sd, th] = await Promise.all([P.heat, P.stocks, P.f3, P.sd, P.th]);
      renderOvSummary({ heat, stocks, f3, sd, th }); })());
    /* ★ 2026-09-24 效能：熱力圖畫完先讓瀏覽器畫一幀、喘口氣（處理點擊與捲動），再畫輪盤（2026-10-04 起輪盤另外等自己的 flow_v3，仍先讓一幀）。*/
    /* ★ 2026-09-23（Andy：「總覽 輪動階段 上方的『放大』移除，並且需要圓圈大一點」）。
       · `#rotMiniZoomBtn` 整顆移除（連同這裡的接線）——「放大」這個能力沒有消失：
         點卡片標題旁邊的分頁「資金流向」就是同一張時鐘的完整版（有拉Bar、篩選、播放）。
       · 圓圈放大的做法**不是**把卡片變高就好：`renderRotClock` 的 compact 半徑是
         66%（`polar.radius`），那是還有族群名標籤時留的餘裕；compact 本來就不畫標籤
         （`label.show: !compact`），只有四個象限名貼在盤外，所以 66% → 82% 純粹是把
         一直空著的那一圈還給盤面。容器高度同步 300 → 360（見 index.html），
         不然 82% 只是「在同樣小的框裡畫大一點」。
       · `board: 'rotMini'` 也不再傳 —— 那四格階段卡已經換成「昨日資金分流樹」（D7）。*/
    /* ★ 2026-09-26 晚（Andy：「先退回到有腳印那版本」）：偏好預設改回**開**，所以沒動過開關的人在這裡看到的
       就是 09-25 的樣子（只畫焦點族群的腳印與軌跡，非焦點在小時鐘上照舊藏起來）；勾掉之後兩張一起只剩圓圈。
       ★ 2026-09-26（Andy：「足跡輪盤只需要留下圓圈即可」）：總覽小輪盤跟著同一個「顯示腳印」偏好（ROT.trail）。
       改前：這裡沒傳 trail，renderRotClock 的 `opts.trail !== false` 把它當成開 —— 焦點族群身後永遠拖著腳印，
       連資金流向頁把開關勾掉都關不掉這一張。改後：資金流向頁沒勾 → 這裡也只有圓圈；勾了 → 兩張一致。*/
    /* ★ 2026-09-28（Andy：「首頁 -> 資金輪盤不需要標示軌跡，只要標示點即可」）：總覽這張**一律不畫軌跡與腳印**，
       不再跟資金流向頁的「顯示腳印」偏好（ROT.trail）走 —— 那個開關只屬於資金流向頁（DECISIONS #269 第 2 條講的是那一頁），
       兩頁的差別寫在 DECISIONS #274。上面兩段 09-26 的註解是當時的歷史，留著讓人知道為什麼以前是跟著偏好走。*/
    tasks.push((async () => { const f3 = await P.f3; await yieldFrame();
      renderRotation(f3 && f3.rrg, 5, { clock: 'rotClockMini', compact: true, trail: false }); })());
    // ★ 2026-09-24：熱門題材 → 熱力圖；今日候選表拿掉；市場寬度 → 漲跌家數分佈；法人 → 買賣四象限
    // 以下幾張在首屏下方：等首屏那幾張畫完（版面定了）才登記，捲近了（或瀏覽器閒下來）才畫（見 whenNear）；畫的時候才等自己的檔（2026-10-04）
    await Promise.all(tasks);
    whenNear($('#ovFlow'), () => P.sd.then(renderOvFlow));
    whenNear($('#ovTheme'), () => P.th.then(renderOvThemes));
    whenNear($('#breadth'), () => Promise.all([P.stocks, P.heat]).then(([stocks, heat]) => renderUpDown(stocks, heat)));
    // 法人連續買賣超 2026-09-28 搬到市場明細「法人連買賣」分頁（drawMarket 的 streak 分支），這裡只留 #ovTrustLink 指路
    /* Andy（09-13）：「將這邊的縮放功能取消」—— 滾輪縮放**只留熱力圖類**
       （總覽資金熱力、產業地圖板塊、題材資金熱力）。其餘的圖一律原尺寸顯示：
       徽章會壓在圖上、滾輪又會搶走頁面捲動，代價大於收益。 */
  }

  /* ================================================================ 總覽摘要卡列（2026-09-28，取代 KPI 細列）
     Andy：「我想要以這種方式呈現數據在K線圖上方，並且將圖二紅框處拿掉。
            現在上方的數據如下：漲跌家數 -> 上漲 下跌 平盤、資金輪盤、資金分流樹、熱門題材」（附某券商網站的一排摘要卡）。
     每張卡回答一個問題，而且是「下面那張大圖」的一句話摘要 —— 點卡片就帶你去那張大圖：
       · 漲跌家數：今天是普漲還是普跌？                → 點了捲到下面的漲跌家數分佈；點上漲／平盤／下跌＝直接列出那一側（2026-10-06 起，改前是進市場明細）
       · 資金輪盤：強弱循環的四段各有幾個族群、誰最強？ → 點了捲到下面的資金輪盤
       · 資金分流樹：昨天的錢主要流進哪幾條產業鏈？       → 點了捲到下面的「昨日資金分流樹」
       · 熱門題材：哪個題材最熱？                        → 點了捲到熱門題材；點題材名＝直接在那張熱力圖打開那個題材
     口徑一律跟「下面那張大圖」同一份資料、同一條公式（寫在各卡的註解），數字才對得起來。
     版面：卡片寬度夠就四張一排；不夠（800、390）整列橫向滑動（整頁不准出現橫向捲軸），左右緣各一顆 ‹ › 翻頁。*/
  const OVS_ICON = {
    // 暫時用的內嵌圖示。data-icon 是設計總監的全站標題圖示機制（site/icons.js）認的名字，那支合進來之後會換成它的版本。
    pulse: '<path d="M3 12h4l2.2-6 4.4 12 2.2-6H21"/>',
    compass: '<circle cx="12" cy="12" r="8.5"/><path d="M15.4 8.6l-2.1 4.7-4.7 2.1 2.1-4.7z"/>',
    'git-branch': '<circle cx="6" cy="5.5" r="2"/><circle cx="6" cy="18.5" r="2"/><circle cx="18" cy="8" r="2"/><path d="M6 7.5v9M18 10c0 4.5-6 3.5-10.6 7.3"/>',
    flame: '<path d="M12 3.2c.8 2.9 4.6 5 4.6 9.3a4.6 4.6 0 0 1-9.2 0c0-2 1-3.3 2.2-4.4.1 1.6.8 2.7 1.9 3 .2-2.9-.8-4.9.5-7.9z"/>',
  };
  const ovsIcon = (name, color) => `<span class="osc-ic" data-icon="${name}" style="--ic:${color}" aria-hidden="true">`
    + `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${OVS_ICON[name]}</svg></span>`;
  /* 'YYYY-MM-DD'（盤後 JSON）或 'YYYYMMDD'（mis 報價）→ 'MM/DD' */
  const ovsMd = (d) => { const s = String(d || '').replace(/-/g, ''); return /^\d{8}/.test(s) ? s.slice(4, 6) + '/' + s.slice(6, 8) : ''; };
  /* ★ 2026-10-02（Andy：「這都需要具備即時功能」，DECISIONS #296）：右上角的日期改成一顆鈕 ——
     它同時是「即時」開關（四張卡共用 live.js 的 'ovs' 開關）與狀態：盤中顯示「即時 HH:MM:SS」、盤後／關掉顯示收盤日期。
     字與樣式由 ovlStamp() 寫；這裡只給第一次畫的樣子（盤後日期），所以盤中剛打開那 20～40 秒仍看得到資料是哪一天。*/
  /* ★ 2026-10-06（Andy：「這類資訊一律拿掉」，DECISIONS #329）：鈕上不再顯示日期（MM/DD）與「即時 HH:MM:SS」，一律只寫「即時」；
     狀態用樣子講（lv＝紅框＋呼吸點、stale＝琥珀、off＝虛線框），原本那串字留在 data-stamp 當機器讀數（驗收用，畫面不顯示），
     細節照舊在鈕的滑鼠提示（這顆是開關，提示是開關說明，不是另外加的圖示）。*/
  /* ★ 2026-10-08（Andy：「即時功能 除了我這個帳號其他都不能附上」）：改前＝人人都畫、非管理者靠 CSS 藏；
     改後＝不是站主或管理員就**根本不畫**（DOM 裡沒有這顆），登入／登出時 tw:livegate 會整頁重畫，那時再依閘門決定。*/
  const ovsDate = (k, d) => !liveOK() ? '' : `<button type="button" class="osc-d ovl-tg arm" data-k="${k}" data-stamp="${fmt.esc(ovsMd(d) || '—')}" aria-pressed="true" title="總覽摘要卡的即時開關">`
    + `<i class="ovl-dot" aria-hidden="true"></i><span class="ovl-t">即時</span></button>`;
  // 比例條的一段：flex-grow＝數值（0 的段不畫，不然會留一條看不見的縫）
  const ovsSeg = (v, color, tip, cls) => v > 0 ? `<i${cls ? ` class="${cls}"` : ''} style="flex-grow:${v};--c:${color}" title="${fmt.esc(tip)}"></i>` : '';
  /* 百分比放在名稱那一行（「上漲 36.7%」），數字那一行只放數字：卡片放不下四張時每張固定 262px、分三欄每欄約 80px，
     「1194 52.2%」擠在同一行會被切掉（_uitest「總覽摘要卡列」1100／800／390 量到過）。*/
  const ovsNum = (label, val, pct, cls, extra) => `<div class="osn"${extra || ''}><small>${label}${pct != null ? ` <em>${pct}</em>` : ''}</small>`
    + `<span class="osn-v"><b class="${cls || ''}">${val}</b></span></div>`;

  /* 盤後那一份（每張卡的比例條／數字／底線／aria／日期）存起來：即時關掉、盤後、或某張卡即時算不出來時，
     **原地**換回這一份（ovsApply），不是整張卡重畫。ds＝寫在 #hero 上給驗收讀的讀數（udN／rotN／flowTop／themeTop）。*/
  const OVS = { src: null, eod: {} };
  function ovsCard(k, o) {
    OVS.eod[k] = { bar: o.bar || '<i class="osc-none"></i>', barCls: o.barCls || '', nums: o.nums, foot: o.foot || '&nbsp;',
      aria: o.aria, date: o.date || '', title: o.title, ds: o.ds || {} };
    return `<div class="osc" data-k="${k}" role="link" tabindex="0" aria-label="${fmt.esc(o.aria)}"${o.tip ? ` title="${fmt.esc(o.tip)}"` : ''}>`
      + `<div class="osc-h">${ovsIcon(o.icon, o.color)}<b class="osc-t">${o.title}</b><button class="howbtn pop" data-how="ovs-${k}" data-ttl="${o.title}" type="button" aria-label="${o.title}怎麼看">?</button>${ovsDate(k, o.date)}<span class="osc-more" aria-hidden="true">›</span></div>`
      + `<div class="osc-bar${o.barCls ? ' ' + o.barCls : ''}">${o.bar || '<i class="osc-none"></i>'}</div>`
      + `<div class="osc-n">${o.nums}</div>`
      + `<div class="osc-f">${o.foot || '&nbsp;'}</div></div>`;
  }

  /* 四張卡的「比例條＋數字」組法抽出來 —— 盤後與即時用**同一支**組，兩邊長相（欄位、顏色、data-v）不會分岔，
     即時更新時 ovsMorph 才能逐格對上、只改數字。*/
  const ovsPct = (v, n) => (n ? fmt.n(v / n * 100, 1) + '%' : '—');
  const ovsUdAttr = (v, name) => ` data-v="${v}" role="button" tabindex="0" title="列出${name}的股票（下方漲跌分佈）"`;
  function ovsUdParts(up, fl, dn) {
    const n = up + fl + dn;
    return {
      bar: ovsSeg(up, 'var(--rise)', `上漲 ${up} 檔`) + ovsSeg(fl, 'var(--flat)', `平盤 ${fl} 檔`) + ovsSeg(dn, 'var(--fall)', `下跌 ${dn} 檔`),
      /* ★ 2026-10-06（Andy：「漲跌浮點即是連結到下面」）：三個數字各自點得到 —— 點「下跌」＝捲到下方漲跌分佈、直接列出下跌那一側（ovsUdGo）。
         tabindex／role 讓鍵盤也停得到；title 是滑過時的提示（跟整張卡的「看漲跌分佈」分開，講得出點這一格會看到什麼）。*/
      nums: n ? ovsNum('上漲', up, ovsPct(up, n), 'up', ovsUdAttr('up', '上漲')) + ovsNum('平盤', fl, ovsPct(fl, n), 'flat', ovsUdAttr('flat', '平盤'))
        + ovsNum('下跌', dn, ovsPct(dn, n), 'down', ovsUdAttr('down', '下跌')) : '<span class="muted">尚無漲跌資料</span>',
    };
  }
  const OVS_ROT_ORDER = ['leading', 'improving', 'weakening', 'lagging'];
  const OVS_ROT_COL = { leading: 'var(--rise)', improving: 'var(--cyan)', weakening: 'var(--amber)', lagging: 'var(--fall)' };
  function ovsRotParts(all) {
    const cnt = {}; OVS_ROT_ORDER.forEach(k => { cnt[k] = 0; });
    all.forEach(r => { if (cnt[r.stage] != null) cnt[r.stage]++; });
    const best = all.slice(0, 10).sort((a, b) => (b.rs || 0) - (a.rs || 0))[0];
    return {
      cnt, best,
      bar: OVS_ROT_ORDER.map(k => ovsSeg(cnt[k], OVS_ROT_COL[k], `${STAGE[k].name} ${cnt[k]} 個族群：${STAGE[k].sub}`)).join(''),
      nums: all.length ? OVS_ROT_ORDER.map(k => ovsNum(STAGE[k].name, cnt[k], null, '', ` data-v="${k}" style="--c:${OVS_ROT_COL[k]}"`)).join('')
        : '<span class="muted">強弱輪動需要至少 20 個交易日</span>',
    };
  }
  const OVS_FLOW_COL = ['var(--cyan)', 'var(--violet)', 'var(--amber)'];
  function ovsFlowVariant(items, total, topG, cls) {
    const REST = 'color-mix(in srgb,var(--ink-3) 45%,transparent)';
    const rest = Math.max(0, total - items.slice(0, 3).reduce((a, x) => a + x.v, 0));
    return {
      bar: items.slice(0, 3).map((x, i) => ovsSeg(x.v, OVS_FLOW_COL[i], `${x.name} ${ovsPct(x.v, total)}`, cls)).join('')
        + ovsSeg(rest, REST, `其他 ${ovsPct(rest, total)}`, cls),
      nums: items.slice(0, 3).map((x, i) => ovsNum(fmt.esc(x.name), ovsPct(x.v, total), null, '', ` data-v="${fmt.esc(x.cid)}" style="--c:${OVS_FLOW_COL[i]}"`)
        .replace('<div class="osn"', cls ? `<div class="osn ${cls}"` : '<div class="osn"')).join(''),
      foot: topG ? `<span${cls ? ` class="${cls}"` : ''}>最大族群 <b>${fmt.esc(topG.name)}</b><span class="muted"> ${ovsPct(topG.v, total)}</span></span>` : '',
    };
  }

  function renderOvSummary(src) {
    const host = $('#hero'); if (!host) return;
    OVS.src = src || null;
    const { heat, stocks, f3, sd, th } = src || {};
    const pct = ovsPct;
    const cards = [];

    /* ① 漲跌家數 —— 口徑＝總覽下方「漲跌家數」分佈卡的「全部」（stocks.json 逐檔、級距 udBinOf，DECISIONS #258-8／#263）：
         上漲＝後五級（0~1 … 漲停）、平盤＝「平」那一級、下跌＝前五級（跌停 … -1~0）。三數加總＝那張卡「全部」時右上角的「共 N 檔」。
       ⚠ 刻意不用 market_heat 的 advancers／decliners（證交所當日收盤口徑）：兩者可能差幾十檔（#258-8），
         同一頁上下兩個「漲跌家數」對不起來比哪一個更準更糟。這裡固定看「全部」，不跟著下方卡的上市／上櫃切換走 ——
         摘要卡講的是整個市場；要分市場就到下面那張卡切。
       逐檔資料缺席（舊 payload）才退回 market_heat 的三個數（host.dataset.udFrom＝'heat' 讓驗收分得出來）。
       ★ 盤中即時版（DECISIONS #296）在 ovlUD()：市場明細「即時」同一份名單（mudCodes），卡上寫「即時估算（N 檔）」。*/
    {
      let up = 0, dn = 0, fl = 0, from = 'stocks';
      (stocks || []).forEach(r => { if (!r) return; const b = udBinOf(r); if (b == null) return;
        if (b > 5) up++; else if (b < 5) dn++; else fl++; });
      if (!(up + dn + fl) && heat) { up = heat.advancers || 0; dn = heat.decliners || 0; fl = heat.unchanged || 0; from = 'heat'; }
      const n = up + dn + fl;
      const to = heat && heat.turnover != null ? fmt.yi(heat.turnover) : null;
      const ma = heat && heat.turnover_ma20 ? fmt.yi(heat.turnover_ma20) : null;
      const P = ovsUdParts(up, fl, dn);
      cards.push(ovsCard('updown', {
        title: '漲跌家數', icon: 'pulse', color: 'var(--rise)', date: heat && heat.date,
        aria: `漲跌家數：上漲 ${up}、平盤 ${fl}、下跌 ${dn}。點一下捲到下方漲跌分佈`, tip: '看漲跌分佈',
        bar: P.bar, nums: P.nums,
        foot: to ? `成交值 <b>${to}</b>${ma ? `<span class="muted">・20 日均 ${ma}</span>` : ''}` : '',
        ds: { udN: n, udFrom: from },
      }));
    }

    /* ② 資金輪盤 —— 四段數＝**全部族群**（flow_v3 rrg.points，階段＝後端 quadrant，沒有才用 stageOf 算），四段加總＝族群總數。
       ★ 2026-09-28 接手改：半成品原本只數總覽小輪盤盤上那 10 顆（成交值前 10）。但手機總覽的輪盤（mobile3.js ovRadar）
         四角徽章寫的是全部族群（例如 改善 17／領先 13／落後 14／轉弱 6），卡片寫「改善 6」、下面緊接著寫「改善 17」，
         使用者一定以為其中一個錯了。桌機小輪盤的四角不寫數字，所以改成全部族群兩邊都對得起來；
         而「強弱循環四段各有幾個族群」本來就該問整個市場，不是只問前 10。
       「最強」＝成交值前 10 大族群裡相對大盤強度（RS-Ratio，x）最高的 —— 不從全部挑：
         成交值很小的族群 RS 容易暴衝，挑到它當「最強」沒有代表性；前 10 也正是桌機小輪盤盤上那幾顆，點過去看得到它。
       ★ 盤中即時版（DECISIONS #296）在 ovlRot()：資金流向頁「即時」同一支續算（rlvCompute），只換有即時座標的族群。*/
    {
      const all = rotRows(f3 && f3.rrg, 5);
      const P = ovsRotParts(all);
      const best = P.best;
      cards.push(ovsCard('rot', {
        title: '強弱輪動', icon: 'compass', color: 'var(--cyan)', date: f3 && f3.date,
        aria: `強弱輪動：${OVS_ROT_ORDER.map(k => STAGE[k].name + ' ' + P.cnt[k]).join('、')}。點一下捲到強弱輪動`,
        bar: P.bar, nums: P.nums,
        foot: best ? `最強 <b>${fmt.esc(best.name)}</b><span class="muted">（${STAGE[best.stage] ? STAGE[best.stage].name : '—'}）・成交值前 10 大中</span>` : '',
        ds: { rotN: all.length },
      }));
    }

    /* ③ 資金分流樹 —— 桌機口徑＝下面「昨日資金分流樹」同一份 sankey_daily、同一天（dates 最後一天）、同一條公式：
         族群成交值（1/n 拆分）依產業鏈加總，% ＝ 佔全部族群合計（分流圖第一層「佔上一層」）。
         比例條畫前三大鏈＋「其他」一段；下面列前三名。
       ★ 2026-09-28 接手補：手機（≤640）點這張卡跳到的「資金分流樹」是 mobile3.js 的可展開長條，
         它吃的是 flow_v3.sankey（分母＝台股成交值，含「其他族群」，「其他」永遠排最後）——
         同一天兩份口徑差很多（例：桌機 半導體 39.6%／AI 伺服器 37.7%，手機 AI 伺服器 20.7%／半導體 19.4%，連名次都反過來）。
         卡片數字要跟「點下去看到的那張」對得起來，所以兩份都算、用 CSS 依寬度只顯示一份（.ovs-dk 桌機／.ovs-mb 手機），
         不動手機那張長條本身的口徑。
       ★ 盤中即時版（DECISIONS #296）在 ovlFlow()：資金分流樹「即時」同一支公式（sklCompute），桌機手機同一份（兩張大圖盤中都不是即時）。*/
    {
      // 桌機：sankey_daily
      let items = [], day = null, total = 0, topG = null;
      if (sd && (sd.dates || []).length && (sd.groups || []).length) {
        const k = sd.dates.length - 1; day = sd.dates[k];
        const by = {};
        sd.groups.forEach(g => { const v = (g.tv || [])[k] || 0; if (!(v > 0)) return;
          const cid = g.chain || 'other';
          (by[cid] = by[cid] || { cid, name: g.chain_name || chainLabel(cid), v: 0 }).v += v;
          total += v; if (!topG || v > topG.v) topG = { name: g.name, v }; });
        items = Object.values(by).sort((a, b) => b.v - a.v);
      }
      // 手機：flow_v3.sankey（跟 mobile3.js drill() 同一條：第一層＝台股成交值 → 產業鏈，「其他…」不進前三）
      const Lk = (f3 && f3.sankey && f3.sankey.links) || [];
      const isOther = (n) => /^其他/.test(n);
      const L1 = Lk.filter(l => l.source === '台股成交值');
      const mTotal = L1.reduce((a, l) => a + (l.value || 0), 0);
      const mItems = L1.filter(l => !isOther(l.target) && l.value > 0).map(l => ({ cid: l.target, name: l.target, v: l.value })).sort((a, b) => b.v - a.v);
      const chains = new Set(L1.map(l => l.target));
      const mTop = Lk.filter(l => chains.has(l.source) && !isOther(l.target) && l.value > 0).sort((a, b) => b.value - a.value)[0];
      const Dv = ovsFlowVariant(items, total, topG, 'ovs-dk');
      const M = mItems.length ? ovsFlowVariant(mItems, mTotal, mTop ? { name: mTop.target, v: mTop.value } : null, 'ovs-mb') : Dv;
      const has = items.length || mItems.length;
      cards.push(ovsCard('flow', {
        title: '資金分流樹', icon: 'git-branch', color: 'var(--violet)', date: day || (f3 && f3.date),
        aria: `資金分流樹：${items.slice(0, 3).map(x => x.name + ' ' + pct(x.v, total)).join('、')}。點一下捲到昨日資金分流樹`,
        bar: Dv.bar + (M !== Dv ? M.bar : ''),
        nums: has ? Dv.nums + (M !== Dv ? M.nums : '') : '<span class="muted">尚無資料</span>',
        foot: Dv.foot + (M !== Dv ? M.foot : ''),
        ds: { flowTop: items.length ? items[0].cid : '' },
      }));
    }

    /* ④ 熱門題材 —— 口徑＝themes.json 的 heat（0～100，資金佔比變化＋法人＋新聞，跟熱門題材熱力圖的顏色同一個數）。
         依熱度排前三；比例條＝第一名的熱度（滿格 100）。點題材名＝在下面那張熱力圖直接打開那個題材（OVT.sel）。
       ★ 盤中即時版（DECISIONS #296）在 ovlTheme()：熱度是盤後才算得出來的分數（法人、新聞都是日資料），
         盤中改排「成分股即時漲跌（成交值加權）」，卡上寫明口徑。*/
    {
      const ts = ((th && th.themes) || []).filter(t => t && t.heat != null).slice().sort((a, b) => b.heat - a.heat);
      const top = ts.slice(0, 3);
      const hot = ts.filter(t => t.heat >= 70).length;
      cards.push(ovsCard('theme', {
        title: '熱門題材', icon: 'flame', color: 'var(--amber)', date: th && th.date,
        aria: `熱門題材：${top.map(t => t.name + ' 熱度 ' + t.heat).join('、')}。點一下捲到熱門題材`,
        barCls: 'track',
        bar: top.length ? `<i class="heat" style="width:${Math.max(2, Math.min(100, top[0].heat))}%" title="${fmt.esc(top[0].name)} 熱度 ${top[0].heat}／100"></i>` : '',
        nums: top.length ? top.map(t => `<div class="osn osn-t" data-theme="${fmt.esc(t.id)}" title="在熱門題材熱力圖打開「${fmt.esc(t.name)}」"><small>${fmt.esc(t.name)}</small>`
          + `<span class="osn-v"><b>${fmt.n(t.heat, 0)}</b><em>熱度</em></span></div>`).join('')
          : '<span class="muted">尚無題材資料</span>',
        foot: ts.length ? `熱度 ≥ 70 <b>${hot}</b><span class="muted"> 個題材（共 ${ts.length} 個）</span>` : '',
        ds: { themeTop: top.length ? top[0].id : '' },
      }));
    }

    /* ⑤ 恐慌指數（2026-11-06，Andy：「另外需要新增恐慌指數再右上」）：邏輯全在 site/fearcard.js（自己載 data/fear.json），這裡只排進同一排最右邊。*/
    if (window.FearCard) cards.push(window.FearCard.card());

    host.classList.add('ovsum');
    host.classList.remove('hero', 'ovstrip');
    host.setAttribute('aria-label', '今日摘要：漲跌家數、強弱輪動、資金分流樹、熱門題材、恐慌指數');
    /* ⚠ 最後那個看不見的 [data-lc="t00"]：以前 KPI 細列的「加權指數」格帶著它，live.js 靠掃畫面上的 [data-lc] 決定要跟 mis 要哪些報價
       （codesOnScreen）。那一格拿掉之後總覽上就沒有人要加權 —— 手機指數列（mobile3.js hmLiveIdx）讀的 window.Live.quotes.t00
       會永遠停在盤後值。留一個標記讓 live.js 照舊把加權抓回來；它沒有 data-live，所以 live.js 不會去改它的字。
       ⚠ 刻意**不**在 #hero 上掛 data-livekey="ovs"：掛了這個 t00 標記就會跟著摘要卡的開關走，關掉摘要卡即時＝手機指數列也停了。*/
    host.innerHTML = `<div class="ovsum-track" id="ovSumTrack">${cards.join('')}</div>`
      + `<button type="button" class="ovsum-nav prev" id="ovSumPrev" aria-label="往左看摘要卡" hidden>‹</button>`
      + `<button type="button" class="ovsum-nav next" id="ovSumNext" aria-label="往右看更多摘要卡" hidden>›</button>`
      + `<span class="ovsum-live" data-lc="t00" hidden></span>`
      /* ★ 2026-10-04（docs/howto_audit_1004.md 第三節）：四格摘要卡各一顆「?」，說明盒放在卡片外（howPop 關的時候搬回這裡）。*/
      + ['updown', 'rot', 'flow', 'theme'].map(k => `<div class="howtxt" id="how-ovs-${k}" hidden></div>`).join('');
    Object.keys(OVS.eod).forEach(k => Object.entries(OVS.eod[k].ds || {}).forEach(([a, v]) => { host.dataset[a] = String(v); }));

    const track = $('#ovSumTrack');
    const go = (k, e) => {
      /* ★ 2026-10-06（Andy：「漲跌浮點即是連結到下面」「而非市場明細分頁」）：
         改前 → 換到 #market/updown；改後 → 留在總覽、捲到下方「漲跌家數」分佈卡（#ovBreadthCard）並閃一下；
         點在「上漲／平盤／下跌」那一格上 → 到了直接列出那一側的股票。*/
      if (k === 'updown') {
        const n = e && e.target && e.target.closest ? e.target.closest('.osn[data-v]') : null;
        ovsUdGo(n ? n.dataset.v : null);
        return;
      }
      if (k === 'theme') {
        const t = e && e.target && e.target.closest ? e.target.closest('[data-theme]') : null;
        if (t && th) { OVT.sel = t.dataset.theme; OVT.focus = null; renderOvThemes(th); }
        ovsJump('熱門題材', 'ovThemeCard');
        return;
      }
      if (k === 'fear') {   // 恐慌指數（Andy 11-06：曲線圖放最底下）：捲到總覽最底下的走勢圖卡、亮一下；圖第一次露出才建
        ovsJump('市場寬度', 'ovFearCard', true, 2);
        if (window.FearCard) window.FearCard.reveal();
        cardSpot($('#ovFearCard'));
        return;
      }
      if (k === 'rot') ovsJump('強弱輪動', 'ovRotCard');
      if (k === 'flow') ovsJump('資金分流樹', 'ovFlowHead', true);
    };
    $$('.osc', host).forEach(c => {
      c.onclick = (e) => {
        // 右上角那顆＝即時開關（DECISIONS #296）：按它不換頁、不捲動
        if (e.target && e.target.closest && e.target.closest('.ovl-tg')) { e.stopPropagation(); ovlToggle(); return; }
        if (e.target && e.target.closest && e.target.closest('.howbtn')) return;   // 「?」交給全站委派監聽器開說明，不換頁
        go(c.dataset.k, e);
      };
      c.onkeydown = (e) => {
        if (e.target && e.target.closest && e.target.closest('.ovl-tg, .howbtn')) return;   // 鍵盤停在開關上：Enter／空白鍵交給按鈕自己（不然會同時換頁）
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(c.dataset.k, e); }
      };
    });
    // 左右翻：一次翻一張卡的寬度；到頭／到尾就藏那一顆（按了不會動的鈕是雜訊）
    const step = () => { const c = track.querySelector('.osc'); return c ? c.getBoundingClientRect().width + 10 : 240; };
    $('#ovSumNext').onclick = () => track.scrollBy({ left: step(), behavior: 'smooth' });
    $('#ovSumPrev').onclick = () => track.scrollBy({ left: -step(), behavior: 'smooth' });
    track.addEventListener('scroll', ovsNav, { passive: true });
    if (!host._ovsRO && typeof ResizeObserver !== 'undefined') { host._ovsRO = new ResizeObserver(() => ovsNav()); host._ovsRO.observe(host); }
    ovsNav();
    /* 即時：登記補位（live.js 比 app.js 晚載入，所以每次畫都登記一次，重複登記等於覆蓋同一支）；
       整列重畫（切主題、回到總覽）之後，即時中的卡片原地換回即時那一份，不要閃回盤後。*/
    if (window.Live && window.Live.want) window.Live.want('ovs', ovlFill, { fill: true });
    Object.keys(OVL.live).forEach(k => { if (OVL.live[k] && OVL.html[k]) ovsApply(k, OVL.html[k], false); });
    ovlStamp();
    // 恐慌指數卡（site/fearcard.js）：補「?」說明盒、資料到了原地換、開著的完整圖掛回來。放最後、包 try：它出任何事都不能擋到上面四張卡的即時補回
    try { if (window.FearCard) window.FearCard.mounted(host); } catch (e) { /* 只影響恐慌指數卡 */ }
  }

  /* ================================================================ 總覽摘要卡即時（DECISIONS #296，2026-10-02）
     Andy（台北 10/02 15:36，截了四張摘要卡、右上角都寫 10/01）：「這都需要具備即時功能」。

     ── 報價從哪來：跟大盤三張圖**同一個請求**，不多打一個 ──
       四張卡要的是 455 檔（人工族群成分股 443 ＋ 題材裡不在人工族群的 12 檔）。一般做法是 4～5 個請求一輪，
       但 DECISIONS #277 的節流閥是每 5 秒最多 3 個、總覽本來就用掉 2～3 個。所以改成「補位」：
       live.js 每 5 秒那一批（加權 t00、櫃買 o00、畫面上的代號）一個請求最多 110 檔，總覽平常只用 2～10 檔 ——
       剩下的空位每一輪塞下一段（Live.want('ovs', ovlFill, {fill:true})），約 5 輪（25 秒）輪完一圈。
       **請求數、5 秒節奏、節流閥都沒變**；代價是每一檔的報價最舊約 25 秒（卡上的時間是「卡片最後一次重算」，提示框寫一圈多久）。
       ⚠ 這推翻了 #277「總覽摘要卡列刻意不加即時」—— 那時的理由是「沒有位置放涵蓋率與口徑」，這次把口徑寫在卡片底線
         （「即時估算（N 檔）」，手機也顯示）與右上角那顆鈕的提示框。

     ── 四張卡的口徑：一律共用資金流向／市場明細那幾個「即時」模式的同一支公式，不另外算一套 ──
       · 漲跌家數：mudCodes()（市場明細「即時」同一份名單）× udBin（同一套級距）—— 只算拿到今天報價的那幾檔，卡上寫 N 檔
       · 資金輪盤：rlvCompute()（輪動時鐘「即時」同一支續算）—— 有即時座標的族群換成即時階段，其餘（自動桶等）維持盤後
       · 資金分流樹：sklCompute()（資金分流樹「即時」同一支公式，1/n 拆分、自動桶不進分母）
       · 熱門題材：熱度是盤後分數（法人、新聞都是日資料）→ 盤中改排「成分股即時漲跌（成交值加權）」，卡上寫口徑

     ── 什麼時候算即時、什麼時候不算 ──
       · 盤中（live.js isIntraday，09:00–13:35）、「即時」開著、總覽看得到 → 每一輪 tw:live 重算一次
       · 剛打開：要等每一檔都問過一次（一圈）才換成即時數字；之前顯示盤後資料、右上角仍是日期（不准拿半圈的樣本充數）
       · 只收「今天」的報價（mis 的 d 欄＝台北今天）：假日、開盤前 mis 回的是上一個交易日，那不是即時
       · 只准往前：同一檔的報價撮合時間比手上的舊就不收（Worker 快取或晚到的回應不會把數字拉回去）
       · 盤後：手上有今天的收盤快照、而且比盤後 JSON 新（JSON 還沒產出）→ 留著、右上角寫收盤那天的日期；
         否則換回盤後 JSON。新 JSON 部署後 live.js 會在盤後自動重新載入，到時就是正式收盤資料。
       · 「即時」關掉 → 四張卡原地換回盤後那一份，不再塞補位代號、數字不再動。

     ── 不整張卡重畫 ──
       每一輪只把新的比例條／數字／底線跟畫面上那一份逐節點比對（ovsMorph），只改變了的字與屬性；
       卡片節點、點擊處理、捲動位置都不動。（另一位 agent 正在處理全站卡頓，這裡不准每 5 秒重建 DOM。）*/
  const OVL = {
    q: {},              // code → 今天最新的報價（live.js normalise 的形狀；只准往前）
    asked: new Set(),   // 這一圈已經問過的代號（湊滿 uni 才算 ready）
    ptr: 0,             // 補位輪到 uni 的第幾檔
    uni: null, uniSrc: null,
    ready: false,       // 至少輪完一圈
    live: {},           // k → 這張卡現在畫的是不是即時
    html: {},           // k → 最後一次即時那一份（整列重畫後原地補回）
    info: {},           // k → 提示框要的讀數（N 檔、口徑、報價時間、算不出來的原因）
    at: 0,              // 最後一次有任何一張卡重算成功的時間
    cardAt: {},         // k → 這張卡最後一次即時重算成功的時間（右上角「即時 HH:MM:SS」寫的就是它）
    batch: 0,           // 上一輪塞了幾檔（估一圈多久）
    snapDay: '',        // 手上報價的交易日（YYYYMMDD）
    err: '', errAt: 0,  // live.js 那一輪抓失敗的原因
    today: '',
  };
  const OVL_STALE_MS = 20 * 1000;      // 超過這麼久沒有新的一輪 → 右上角轉警示色（數字停在最後一次，不往回拉）
  const ovlCardOn = () => !!(window.Live && window.Live.cardOn && window.Live.cardOn('ovs'));
  const ovlIntra = () => !!(window.Live && window.Live.isIntraday && window.Live.isIntraday());
  const ovlHms = (ms) => (window.Live && window.Live.hms ? window.Live.hms(ms) : new Date(ms).toTimeString().slice(0, 8));
  function ovsShown() { const h = $('#hero'); return !!h && h.classList.contains('ovsum') && h.getClientRects().length > 0; }
  const TPE_YMD = (() => { try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit' }); } catch (e) { return null; } })();
  const ovlToday = () => (TPE_YMD ? TPE_YMD.format(new Date()) : new Date().toISOString().slice(0, 10)).replace(/-/g, '');

  /* 這一圈要輪哪些代號：市場明細「即時」那一份（mudCodes：族群成分股＋自選＋成交值前段，上限 MUD_CAP）＋題材成分股裡不在裡面的。
     輪動時鐘（rlvCodes）與資金分流樹（sklCodes）的名單都是 mudCodes 的子集合，不用另外加。*/
  function ovlUni() {
    const th = OVS.src && OVS.src.th;
    if (OVL.uni && OVL.uniSrc && OVL.uniSrc[0] === D.groups_detail && OVL.uniSrc[1] === th) return OVL.uni;
    const base = mudCodes();
    const seen = new Set(base), out = base.slice();
    ((th && th.themes) || []).forEach(t => (t.members || []).forEach(m => {
      const c = String(m.code); if (c && !seen.has(c)) { seen.add(c); out.push(c); } }));
    OVL.uni = out; OVL.uniSrc = [D.groups_detail, th];
    OVL.ptr = 0; OVL.asked = new Set(); OVL.ready = false;
    return out;
  }
  /* live.js 每一輪問「還有 room 個空位，要塞誰」。盤後、看不到總覽 → 不塞（盤後顯示 JSON，不需要這 455 檔）。*/
  function ovlFill(room) {
    if (!ovlIntra() || !ovsShown()) return [];
    const U = ovlUni(); if (!U.length) return [];
    const n = Math.min(room, U.length), out = [];
    for (let i = 0; i < n; i++) out.push(U[(OVL.ptr + i) % U.length]);
    return out;
  }
  /* 收一筆報價：只收今天的、只准往前。*/
  function ovlMerge(c, nq) {
    if (!nq || nq.price == null) return;
    if (nq.date && nq.date !== OVL.today) return;
    const o = OVL.q[c];
    if (o) {
      const od = o.date || '', nd = nq.date || '';
      if (od > nd) return;
      if (od === nd && String(nq.time || '') < String(o.time || '')) return;
    }
    OVL.q[c] = nq;
  }

  /* ---- 四張卡的即時版：回 { html: {bar, barCls, nums, foot, aria, ds}, info } 或 { err } ---- */
  function ovlUD() {
    const codes = mudCodes();
    let up = 0, fl = 0, dn = 0, at = '';
    codes.forEach(c => { const q = OVL.q[c]; if (!q || q.chgPct == null) return;
      const b = udBin(q.chgPct); if (b > 5) up++; else if (b < 5) dn++; else fl++;
      if (q.time && q.time > at) at = q.time; });
    const n = up + fl + dn;
    if (!n) return { err: '尚無今日報價' };
    const P = ovsUdParts(up, fl, dn), all = ((OVS.src && OVS.src.stocks) || []).length;
    /* ★ 2026-10-06（既有紅字清理）：底線／提示原本寫「人工族群成分股」—— 那是 10-05 以前的名單。
       79d503f5 起 mudCodes() 是「族群成分股＋自選＋盤後成交值前段補位」三段聯集、上限 MUD_CAP（550），
       卡上照舊寫成「人工族群成分股」就是說錯口徑（N 會超過族群成分股的檔數）。底線改只寫「非全市場」（最要緊的那句），
       三段組成寫在提示；udUni＝這一輪名單有幾檔（給驗收讀，跟 udN 一樣只是讀數）。 */
    return {
      html: { bar: P.bar, nums: P.nums,
        foot: `即時估算（<b>${n}</b> 檔）<span class="muted">・非全市場</span>`,
        aria: `漲跌家數（即時估算 ${n} 檔，不是全市場）：上漲 ${up}、平盤 ${fl}、下跌 ${dn}。點一下捲到下方漲跌分佈（盤後資料）`,
        ds: { udN: n, udFrom: 'live', udUni: codes.length } },
      info: { n, at, tip: `族群成分股＋自選＋成交值前段共 ${codes.length} 檔中有報價的 ${n} 檔；漲跌＝現價 vs 昨收。非全市場（全市場 ${all || '約 2300'} 檔盤後才有），偏中大型、偏電子。` },
    };
  }
  function ovlRot() {
    const rrg = OVS.src && OVS.src.f3 && OVS.src.f3.rrg;
    if (!rrg || !(rrg.points || []).length) return { err: '尚無輪動資料' };
    const { codes } = rlvCodes(rrg);
    const q = {}; codes.forEach(c => { if (OVL.q[c]) q[c] = OVL.q[c]; });
    let r;
    try { r = rlvCompute(rrg, q); } catch (e) { return { err: String((e && e.message) || e).slice(0, 80) }; }
    const all = rotRows(rrg, 5).map(row => { const p = r.pt[row.gid];
      return p ? Object.assign({}, row, { rs: p.x, mo: p.y, stage: p.stage }) : row; });
    const P = ovsRotParts(all), best = P.best, liveN = Object.keys(r.pt).length;
    return {
      html: { bar: P.bar, nums: P.nums,
        foot: `<span class="muted">即時估算 ${liveN} 族群・</span>`
          + (best ? `最強 <b>${fmt.esc(best.name)}</b><span class="muted">（${STAGE[best.stage] ? STAGE[best.stage].name : '—'}）</span>` : ''),
        aria: `強弱輪動（即時估算，${liveN} 個族群用即時報價續算）：${OVS_ROT_ORDER.map(k => STAGE[k].name + ' ' + P.cnt[k]).join('、')}。點一下捲到強弱輪動`,
        ds: { rotN: all.length } },
      info: { n: r.hit, at: r.at, tip: `${liveN} 個族群以 ${r.hit} 檔即時報價續算，其餘 ${r.skipped} 個維持盤後位置。成交值為估算（價 × 量）；大盤為這批的代理值（${fmt.pct((r.mkt || 0) * 100, 2)}）。` },
    };
  }
  function ovlFlow() {
    const sd = OVS.src && OVS.src.sd;
    if (!sd || !(sd.groups || []).length) return { err: '尚無資金分流樹資料' };
    const r = sklCompute(sd, OVL.q);
    const by = {}; let total = 0, topG = null;
    sd.groups.forEach(g => { const v = r.tv[g.gid]; if (!(v > 0)) return;
      const cid = g.chain || 'other';
      (by[cid] = by[cid] || { cid, name: g.chain_name || chainLabel(cid), v: 0 }).v += v;
      total += v; if (!topG || v > topG.v) topG = { name: g.name, v }; });
    const items = Object.values(by).sort((a, b) => b.v - a.v);
    if (!items.length) return { err: '報價不足以估算成交值' };
    const V = ovsFlowVariant(items, total, null, ''), hit = Object.keys(r.stv).length, boards = Object.keys(r.tv).length;
    return {
      html: { bar: V.bar, nums: V.nums,
        foot: `<span class="muted">即時估算（${hit} 檔）・</span>`
          + (topG ? `最大族群 <b>${fmt.esc(topG.name)}</b><span class="muted"> ${ovsPct(topG.v, total)}</span>` : ''),
        aria: `資金分流樹（即時估算，${boards} 個板塊、價×量）：${items.slice(0, 3).map(x => x.name + ' ' + ovsPct(x.v, total)).join('、')}。點一下捲到昨日資金分流樹`,
        ds: { flowTop: items[0].cid } },
      info: { n: hit, at: r.at, tip: `${boards} 個板塊、${hit} 檔的估算成交值（價 × 量；跨板塊個股依 1/n 拆分）；% 佔這些板塊加總。` },
    };
  }
  function ovlTheme() {
    const ts = (OVS.src && OVS.src.th && OVS.src.th.themes) || [];
    if (!ts.length) return { err: '尚無題材資料' };
    let at = '', hitAll = new Set();
    const rows = ts.map(t => {
      const ms = t.members || [];
      let w = 0, cw = 0, n = 0, up = 0;
      ms.forEach(m => { const c = String(m.code), q = OVL.q[c];
        if (!q || q.chgPct == null || q.price == null || q.volume == null) return;
        const v = q.price * q.volume * 1000; if (!(v > 0)) return;
        const pv = prevTvOf(m, q); if (!(pv > 0)) return;     // 權重＝前一日成交值（見 prevTv；2026-10-30 Andy 拍板）
        w += pv; cw += q.chgPct * pv; n++; hitAll.add(c);
        if (Math.round(q.chgPct * 100) / 100 > 0) up++;
        if (q.time && q.time > at) at = q.time; });
      // 成分股有 6 成以上拿到報價才排：2 檔裡只抓到 1 檔的題材，漲跌其實是那 1 檔的漲跌
      return (n >= Math.max(2, Math.ceil(ms.length * 0.6)) && w > 0) ? { id: t.id, name: t.name, chg: cw / w, n, up, of: ms.length } : null;
    }).filter(Boolean).sort((a, b) => b.chg - a.chg);
    if (!rows.length) return { err: '題材成分股報價不足' };
    const top = rows.slice(0, 3), t0 = top[0];
    return {
      html: { barCls: 'track',
        bar: `<i class="heat" style="width:${Math.max(2, Math.round(t0.up / t0.n * 100))}%" title="${fmt.esc(t0.name)}：成分股 ${t0.up}／${t0.n} 檔上漲"></i>`,
        nums: top.map(t => `<div class="osn osn-t" data-theme="${fmt.esc(t.id)}" title="在熱門題材熱力圖打開「${fmt.esc(t.name)}」"><small>${fmt.esc(t.name)}</small>`
          /* 不像盤後那樣在數字後面掛小字（「熱度」）：「+2.2%」比「80」寬，390 手機一欄只有約 74px，掛「即時」會被切掉
             （_uitest「總覽摘要卡即時」390 量到過）。是即時、口徑是什麼，右上角與底線都寫了。*/
          + `<span class="osn-v"><b class="${fmt.cls(t.chg)}">${fmt.pct(t.chg, 1)}</b></span></div>`).join(''),
        foot: `<span class="muted">即時估算（${hitAll.size} 檔）・</span>依成分股即時漲跌排<span class="muted">（成交值加權）</span>`,
        aria: `熱門題材（盤中依成分股即時漲跌排，成交值加權）：${top.map(t => t.name + ' ' + fmt.pct(t.chg, 1)).join('、')}。點一下捲到熱門題材`,
        ds: { themeTop: t0.id } },
      info: { n: hitAll.size, at, tip: `盤中依成分股即時漲跌排（成交值加權）；成分股 6 成以上有報價的題材才排（${rows.length}／${ts.length} 個）。`
        + `比例條＝第一名上漲比例（${t0.up}／${t0.n}）。熱度盤後才算，收盤後換回熱度。` },
    };
  }

  /* 逐節點比對：把 html 跟 el 底下現有的節點一格一格對，只改不一樣的字與屬性；節點數或種類對不上才換掉那一層。
     flash＝數字（.osn-v b）的字真的變了就閃一下（Web Animations，不用 offsetWidth 強制重排）。*/
  function ovsMorph(el, html, flash) {
    const t = document.createElement('template'); t.innerHTML = html;
    ovsMorphKids(el, t.content, flash);
  }
  function ovsMorphKids(a, b, flash) {
    const A = Array.from(a.childNodes), B = Array.from(b.childNodes);
    if (A.length !== B.length) { a.replaceChildren(...B); return; }
    for (let i = 0; i < A.length; i++) {
      const x = A[i], y = B[i];
      if (x.nodeType !== y.nodeType || x.nodeName !== y.nodeName) { a.replaceChild(y, x); continue; }
      if (x.nodeType === 3) {
        if (x.nodeValue !== y.nodeValue) {
          x.nodeValue = y.nodeValue;
          const p = a.closest ? a.closest('.osn-v b') : null;
          if (flash && p && p.animate) { try { p.animate([{ background: 'rgba(143,178,242,.35)' }, { background: 'transparent' }], { duration: 1100, easing: 'ease-out' }); } catch (e) { /* 舊瀏覽器 */ } }
        }
        continue;
      }
      if (x.nodeType !== 1) continue;
      Array.from(x.attributes).forEach(at => { if (!y.hasAttribute(at.name)) x.removeAttribute(at.name); });
      Array.from(y.attributes).forEach(at => { if (x.getAttribute(at.name) !== at.value) x.setAttribute(at.name, at.value); });
      ovsMorphKids(x, y, flash);
    }
  }
  /* 一張卡換成 h（即時那一份）或 null（盤後那一份）。只動比例條／數字／底線三格與 aria。*/
  function ovsApply(k, h, flash) {
    const host = $('#hero'); const c = host && host.querySelector(`.osc[data-k="${k}"]`);
    const m = h || OVS.eod[k];
    if (!c || !m) return;
    const bar = c.querySelector('.osc-bar'), nums = c.querySelector('.osc-n'), foot = c.querySelector('.osc-f');
    if (bar) { const cls = 'osc-bar' + (m.barCls ? ' ' + m.barCls : ''); if (bar.className !== cls) bar.className = cls; ovsMorph(bar, m.bar || '<i class="osc-none"></i>', false); }
    if (nums) ovsMorph(nums, m.nums || '', !!(h && flash !== false));
    if (foot) ovsMorph(foot, m.foot || '&nbsp;', false);
    if (m.aria && c.getAttribute('aria-label') !== m.aria) c.setAttribute('aria-label', m.aria);
    c.classList.toggle('ovl', !!h);
    Object.entries(m.ds || {}).forEach(([a, v]) => { if (host.dataset[a] !== String(v)) host.dataset[a] = String(v); });
  }
  function ovlEod(keep) {
    Object.keys(OVL.live).forEach(k => { if (OVL.live[k] && !(keep && keep(k))) { ovsApply(k, null); OVL.live[k] = false; } });
  }

  /* 每一輪 tw:live（live.js 那一批回來）之後：收報價 → 盤中而且輪完一圈 → 四張卡重算、原地換字。*/
  function ovlUpdate(fresh) {
    if (!OVS.src || !ovsShown()) return;
    if (!ovlCardOn()) { ovlEod(); ovlStamp(); return; }
    if (!ovlIntra()) {
      /* 盤後：今天的收盤快照比盤後 JSON 新（JSON 還沒產出）就留著，否則換回 JSON —— 不准把數字往回拉到昨天 */
      ovlEod(k => OVL.snapDay && OVL.snapDay > String((OVS.eod[k] || {}).date || '').replace(/-/g, ''));
      ovlStamp(); return;
    }
    if (!fresh || !OVL.ready) { ovlStamp(); return; }
    // 過了一夜（開著網頁到隔天）：昨天的報價不算今天的即時
    Object.keys(OVL.q).forEach(c => { const d = OVL.q[c].date; if (d && d !== OVL.today) delete OVL.q[c]; });
    const M = { updown: ovlUD(), rot: ovlRot(), flow: ovlFlow(), theme: ovlTheme() };
    let any = false;
    Object.keys(M).forEach(k => {
      const m = M[k] || {};
      if (m.html) { ovsApply(k, m.html, true); OVL.live[k] = true; OVL.html[k] = m.html; OVL.info[k] = m.info || {}; OVL.cardAt[k] = Date.now(); any = true; }
      /* 已經在即時、這一輪卻算不出來：**留著最後一次的即時數字**（換回盤後＝往回拉），時間不更新 → 20 秒後右上角自己轉警示色 */
      else if (OVL.live[k]) { OVL.info[k] = Object.assign({}, OVL.info[k], { err: m.err || '' }); }
      else { OVL.info[k] = { err: m.err || '' }; }
    });
    if (any) {
      OVL.at = Date.now();
      let d = ''; Object.keys(OVL.q).forEach(c => { const x = OVL.q[c].date || ''; if (x > d) d = x; });
      OVL.snapDay = d || OVL.today;
    }
    ovlStamp();
  }

  /* 右上角那顆：字、顏色、提示框、aria-pressed。只寫有變的（每 5 秒叫一次，不准白寫 DOM）。*/
  function ovlStamp() {
    const host = $('#hero'); if (!host) return;
    const on = ovlCardOn(), intra = ovlIntra(), now = Date.now();
    const U = OVL.uni || [], cyc = OVL.batch ? Math.ceil(U.length / OVL.batch) * 5 : 25;
    $$('.ovl-tg', host).forEach(b => {
      const k = b.dataset.k, e = OVS.eod[k] || {}, inf = OVL.info[k] || {}, live = !!OVL.live[k];
      const nm = e.title || '摘要卡', md = ovsMd(e.date) || '—';
      let txt, cls, tip;
      if (!liveOK()) {
        // 不是管理者（DECISIONS #326）：這顆只是資料日期，不是開關（CSS 讓它點不到、點穿到卡片本身）
        txt = md; cls = 'arm';
        tip = `${nm}：${md} 的盤後資料（交易日）。`;
      } else if (!on) {
        txt = md; cls = 'off';
        tip = `${nm}：即時已關，顯示 ${md} 盤後資料。`;
      } else if (live && intra) {
        const at = OVL.cardAt[k] || OVL.at, stale = now - at > OVL_STALE_MS;
        txt = '即時 ' + ovlHms(at); cls = stale ? 'lv stale' : 'lv';
        tip = `${nm}：即時估算，最後更新 ${ovlHms(at)}（台北時間）`
          + (inf.at ? `，報價時間 ${inf.at}` : '') + '\n' + (inf.tip || '')
          + (stale ? `\n⚠ ${Math.round((now - at) / 1000)} 秒沒有新報價${OVL.err || inf.err ? `（${OVL.err || inf.err}）` : ''}，數字停在最後一次。` : '');
      } else if (live) {
        txt = ovsMd(OVL.snapDay) || md; cls = 'arm';
        tip = `${nm}：今天收盤快照（${ovsMd(OVL.snapDay)}，估算），正式收盤資料出來後自動換上。\n${inf.tip || ''}`;
      } else if (intra) {
        txt = md; cls = 'arm';
        tip = !OVL.ready
          ? `${nm}：即時報價載入中（${OVL.asked.size}／${U.length} 檔），先顯示 ${md} 盤後資料。`
          : `${nm}：無即時資料（${inf.err || '尚未開盤或休市'}），顯示 ${md} 盤後資料。`;
      } else {
        txt = md; cls = 'arm';
        tip = `${nm}：${md} 收盤資料；盤中 09:00–13:30 自動切成即時。`;
      }
      // 2026-10-06（DECISIONS #329）：畫面上只寫「即時」，日期／時間只進 data-stamp（機器讀數）與提示
      if (b.dataset.stamp !== txt) b.dataset.stamp = txt;
      const t = b.querySelector('.ovl-t');
      if (t && t.textContent !== '即時') t.textContent = '即時';
      const c2 = 'osc-d ovl-tg ' + cls;
      if (b.className !== c2) b.className = c2;
      const pr = on ? 'true' : 'false';
      if (b.getAttribute('aria-pressed') !== pr) b.setAttribute('aria-pressed', pr);
      if (b.title !== tip) b.title = tip;
      const al = liveOK() ? `${nm}即時更新：${on ? '開' : '關'}` : '';
      if (b.getAttribute('aria-label') !== al) b.setAttribute('aria-label', al);
    });
  }
  function ovlToggle() {
    if (!liveOK()) return;                     // 不是管理者：日期標籤不是開關（DECISIONS #326）
    if (window.Live && window.Live.setCard) window.Live.setCard('ovs', !ovlCardOn());
  }
  window.addEventListener('tw:live', (e) => {
    const d = (e && e.detail) || {};
    const sent = (d.fill && d.fill.ovs) || [];
    if (sent.length) {
      const U = ovlUni();
      OVL.ptr = U.length ? (OVL.ptr + sent.length) % U.length : 0;
      OVL.today = ovlToday();
      const Q = (window.Live && window.Live.quotes) || {};
      sent.forEach(c => { OVL.asked.add(c); ovlMerge(c, Q[c]); });
      OVL.batch = sent.length; OVL.err = '';
      if (!OVL.ready) OVL.ready = U.length > 0 && U.every(c => OVL.asked.has(c));
    }
    ovlUpdate(sent.length > 0);
  });
  window.addEventListener('tw:livetick', (e) => {
    const d = (e && e.detail) || {};
    if (!d.ok) OVL.err = d.err || '這一輪沒抓到';
    if (OVS.src && ovsShown()) ovlStamp();
  });
  /* ★ 2026-10-08 站主或管理員登入／登出不重新載入（livegate.js 檔頭 ④）：閘門一變，
     ① 三種族群即時模式（漲跌家數、輪動時鐘、資金分流樹）先關掉、計時器收掉 —— 關掉之後就不會再打任何報價端點；
     ② 已經掛上去的即時鈕／狀態字拔掉（它們不在各 view 重畫的範圍內，例如時鐘標題旁的 .rotlivewrap）；
     ③ 整頁重畫一次（跟換主題同一條路：清 rendered、dispose 圖表、route()），重畫時各處依新的閘門決定要不要畫即時鈕。
     開的時候同一條路：重畫就會把鈕畫出來，live.js 那邊自己掛卡片開關、馬上抓一輪。*/
  window.addEventListener('tw:livegate', () => {
    try { if (MUD.on || MUD.timer) mudOff(false); } catch (e) { /* 還沒初始化 */ }
    try { if (RLV.on || RLV.timer) rlvOff(false); } catch (e) { /* 同上 */ }
    try { if (SKL.on || SKL.timer) sklOff(false); } catch (e) { /* 同上 */ }
    if (!liveOK()) $$('#rotLiveBtn, .rotlivewrap, #sankeyLiveBtn, #mktMode, .ovl-tg').forEach(el => {
      const row = el.id === 'mktMode' ? el.closest('.row') : null;
      (row || el).remove();
    });
    applyTheme(theme(), true);
  });
  window.addEventListener('tw:livecard', (e) => {
    const d = (e && e.detail) || {};
    if (d.key !== 'ovs') return;
    // 關掉：原地換回盤後；打開：重新輪一圈才算數（手上的報價可能已經放了很久）
    OVL.asked = new Set(); OVL.ready = false;
    if (!d.on) ovlEod();
    ovlStamp();
  });
  function ovsNav() {
    const t = $('#ovSumTrack'); if (!t) return;
    const max = t.scrollWidth - t.clientWidth;
    const p = $('#ovSumPrev'), n = $('#ovSumNext');
    if (p) p.hidden = !(max > 2 && t.scrollLeft > 2);
    if (n) n.hidden = !(max > 2 && t.scrollLeft < max - 2);
    const h = $('#hero'); if (h) h.classList.toggle('scrolls', max > 2);
  }
  /* 捲到總覽下面的某張卡。手機（≤640）那張卡可能藏在別的分段裡（.mp-off）：先切到第①步的那一段，再捲。
     切分段用的是畫面上那兩排真的鈕（.mspine／.mpager）—— 跟使用者自己點是同一條路，分段記憶（localStorage）也跟著對。*/
  function ovsJump(seg, anchor, self, step) {
    const view = $('#v-overview');
    if (mIsM() && view) {
      const spine = view.querySelector(':scope > .mspine');
      /* step：那張卡在第幾步（預設第①步）。四步的鈕上寫著 ①②③④（miaPager 的 <em>），照字找，不照位置找 ——
         沒有第③步的頁面（總覽現在是 ① ② ④）第二顆鈕就是 ②，照位置數會在哪天補上第③步時默默點錯。*/
      const mark = '①②③④'[(step || 1) - 1];
      const s1 = spine && (step ? [...spine.children].find(b => ((b.querySelector('em') || {}).textContent || '').trim() === mark) : spine.children[0]);
      if (s1 && !s1.classList.contains('on')) s1.click();
      const bar = view.querySelector(':scope > .mpager');
      let b = bar && [...bar.children].find(x => x.textContent.trim() === seg);
      /* ★ 2026-10-09 審核修：手機 v2（html.m4）總覽分段合成三組（大盤／資金流向／熱度，見 miaPager），
         舊的分段名（市場寬度、資金輪盤、資金分流樹、熱力圖、熱門題材）找不到鈕 —— 於是停在「熱度」時點摘要卡的
         「下跌」，分佈卡還是藏著（mp-off），捲過去什麼都看不到。找不到同名鈕時，換成「目標卡所在的那一組」。 */
      if (!b && bar && document.documentElement.classList.contains('m4')) {
        const grp = M4_OV_SEG[seg];
        b = grp && [...bar.children].find(x => x.textContent.trim() === grp);
      }
      if (b && !b.classList.contains('on')) b.click();
    }
    scrollSettle(anchor, self);
  }

  /* ★ 2026-10-06（Andy：「漲跌浮點即是連結到下面」「而非市場明細分頁」）：摘要卡「漲跌家數」→ 同一頁下方的「漲跌家數」分佈卡。
     side＝'up'／'flat'／'down'（點在那個數字上）或 null（點在卡片其他地方：只捲過去、不開清單）。
     · 摘要卡的數字固定是「全部」市場（見 renderOvSummary ①），下方那張卡如果停在上市或上櫃，先切回全部 ——
       不然點「下跌」打開的是上市那一半，清單家數跟卡上的數字對不起來，比不開還糟。只點卡片（不點數字）就不動它的市場別。
     · 分佈圖是捲近了才畫（whenNear）：先記下要開哪一側（UDJ.want），runNear 叫它現在就畫，畫好 renderUpDown 自己打開。
     · 手機（≤640）這張卡在「② 貴不貴 → 市場寬度」那一段：ovsJump 先切過去再捲（modules.js market.breadth）。*/
  function ovsUdGo(side) {
    ovsJump('市場寬度', 'ovBreadthCard', true, 2);
    const sel = side ? udSelOf(side) : null;
    if (sel) {
      if (udMkt !== 'all') {
        udMkt = 'all';
        try { localStorage.setItem('tw.udMkt', 'all'); } catch (e) { /* 私密視窗：不記，這次照樣切 */ }
        UDJ.want = side;
        if (UDJ.last) renderUpDown(UDJ.last.stocks, UDJ.last.heat);     // 已經畫過：原地重畫成全部，結尾會吃掉 want
      } else if (UDJ.open && echarts.getInstanceByDom($('#breadth'))) UDJ.open(sel);
      else UDJ.want = side;
    }
    runNear($('#breadth'));
    cardSpot($('#ovBreadthCard'));
  }
  /* 「到了」的提示：卡片外框亮一下（約 1.8 秒）。等卡片真的捲進視窗（露出 35%）才亮 ——
     點下去當下就亮的話，平滑捲動還在半路，亮完了人才到。2.5 秒還沒進視窗（例如被別的東西擋住）也照樣亮一次收尾。*/
  function cardSpot(el) {
    if (!el) return;
    const fire = () => {
      el.classList.remove('cardspot'); void el.offsetWidth;          // 連點兩次：先拿掉再加，動畫才會重播
      el.classList.add('cardspot');
      clearTimeout(el._spotT); el._spotT = setTimeout(() => el.classList.remove('cardspot'), 2000);
    };
    if (typeof IntersectionObserver === 'undefined') { fire(); return; }
    if (el._spotIO) el._spotIO.disconnect();
    let t = 0;
    const io = new IntersectionObserver((es) => {
      if (!es.some(x => x.isIntersecting && x.intersectionRatio >= 0.35)) return;
      io.disconnect(); clearTimeout(t); fire();
    }, { threshold: [0, 0.35, 0.6] });
    el._spotIO = io; io.observe(el);
    t = setTimeout(() => { io.disconnect(); fire(); }, 2500);
  }

  // 圖表下方的可點連結列：圖上點得到的東西，這裡也一定點得到（手機沒有 hover）
  function linkRow(afterId, html, label) {
    const el = document.getElementById(afterId); if (!el) return;
    // 圖被包進放大層時，連結列要掛在放大層外面，否則放大時會跟著被裁掉
    let at = el.closest('.zwrap') || el;
    // 熱力圖的圖例（.hmlegend）緊貼在圖下面，連結列排在圖例後面 —— 跳過它，不然每重畫一次就多長一條連結列
    if (at.nextElementSibling && at.nextElementSibling.classList.contains('hmlegend')) at = at.nextElementSibling;
    let row = at.nextElementSibling; if (!row || !row.classList.contains('linkrow')) { row = document.createElement('div'); row.className = 'linkrow'; at.parentNode.insertBefore(row, at.nextSibling); }
    row.innerHTML = (label ? `<span class="muted">${label}</span>` : '') + html;
  }
  // 資金熱力圖：不用 treemap 的 roam 縮放 —— 它會把整張圖平移縮放，而且狀態留在 instance 裡，
  // 換分頁再回來就是一片空白（Andy 遇到的就是這個），而且「只能放大縮小整張圖」也解決不了小方塊看不到。
  // 改成產業鏈下鑽：標題列的「產業鏈：全部 ▾」選半導體就只看半導體，選「全部」回到原來的圖
  // （2026-09-26 起由一排晶片改成下拉，見 heatChips）。
  /* 產業鏈的中文名。★ 2026-09-21（Andy 截圖上出現一格英文 `financial`）：
     這張表以前是**寫死的第二份對照表**，族群改版新增的 `software` / `financial`
     沒補進來，篩選列就直接把英文 id 印在畫面上（全站繁體中文是硬規則）。
     正解不是再補兩行，是**以 payload 為準**：`industry_map.json` 的 `chains[].name`
     已經帶著「金融」「軟體與資訊服務」進來了（`L.chains`，來源是 groups.yaml）。
     這裡只留兩種 fallback：
       · `industry`＝法定產業別那個**虛擬**分類鍵，它不是 groups.yaml 的一條鏈，payload 裡沒有；
       · `L` 還沒 init 完就被讀到時的暫時值（實務上不會發生，但不要讓畫面出現英文 id）。*/
  const CHAIN_NAME = { semiconductor: '半導體', ai_server: 'AI 伺服器', electronics: '一般電子',
    software: '軟體與資訊服務', financial: '金融',
    traditional: '傳產', infrastructure: '基礎建設', siph_cpo: '矽光子／CPO', industry: '其他產業別' };
  const chainLabel = (cid) => L.chains[cid] || CHAIN_NAME[cid] || cid;
  let heatChain = null;

  /* 放大罩：熱力圖方塊太小看不清楚時，全螢幕看同一張圖。
     刻意不做「拖曳平移」—— treemap 一旦可以拖，整張圖就會被拖走而且回不來
     （Andy 遇到的空白畫面就是這樣來的）。要看細節就放大或下鑽，位置永遠固定。 */
  function openZoom(title, render, onClose) {
    const ov = $('#zoomOv'); if (!ov) return;
    $('#zoomTitle').textContent = title;
    ov.hidden = false;
    document.body.style.overflow = 'hidden';
    const close = () => {
      ov.hidden = true; document.body.style.overflow = '';
      const c = echarts.getInstanceByDom($('#zoomBody')); if (c) c.dispose();
      $('#zoomChips').innerHTML = '';
      /* ★ 2026-09-20（E2）：控制項列也要清掉。以前只清 #zoomChips，
         所以開過輪動時鐘的放大視窗之後，再去開熱力圖的放大，
         上面還掛著輪動時鐘的拉Bar 與篩選列（按了當然沒反應）。*/
      const tl = $('#zoomTools'); if (tl) tl.innerHTML = '';
      document.removeEventListener('keydown', esc);
      if (onClose) { try { onClose(); } catch (e) { /* 關閉流程不要因為同步失敗卡住 */ } }
    };
    const esc = (e) => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', esc);
    $('#zoomClose').onclick = close;
    ov.onclick = (e) => { if (e.target === ov) close(); };
    setTimeout(() => { render($('#zoomBody'), $('#zoomChips'), close); }, 30);
  }

  // 點方塊後在原地列出成分股（不跳頁），每一檔都點得進個股頁
  /* opts.scroll === false 時不要自己捲動頁面。
     2026-09-18 圖四踩到：排行的成分股面板就貼在圖表正下方（同一張卡片裡），
     再 scrollIntoView 一次會把頁面往下推 895px —— **使用者剛點的那張圖直接被捲出畫面**。
     驗收量到的是「第二次點沒收起來」，追下去才發現長條的視窗座標變成 y = -491，
     也就是圖已經不在畫面上了，點當然點不到。面板本來就在旁邊的情況一律不要捲。*/
  function heatPanel(panelId, gid, gname, extra, opts) {
    const box = $('#' + panelId); if (!box) return;
    const det = (D.groups_detail || {})[gid] || {};
    const ms = (det.members || []).slice().sort((a, b) => (b.turnover || 0) - (a.turnover || 0)).slice(0, 40);
    box.hidden = false;
    box.innerHTML = `<div class="hh"><b>${fmt.esc(gname || det.group_name || gid)}</b>
        <span class="m">${extra || ''}</span><span class="sp"></span>
        <a class="pill cyan" href="#industry/group/${gid}">進族群頁 →</a></div>
      ${ms.length ? `<div class="ms">${ms.map(m => `<a href="#stock/${m.code}"><span>${fmt.esc(m.name)}</span>
          <span class="c">${m.code}</span><span class="g ${fmt.cls(m.chg_pct)}">${fmt.pct(m.chg_pct)}</span></a>`).join('')}</div>`
        : '<div class="empty">尚無成分股資料</div>'}`;
    // 「收起 ✕」拿掉（Andy 2026-09-24）：點面板外面、按 Esc 就關（dismissable）
    dismissable(box, () => { box.hidden = true; });
    if (!opts || opts.scroll !== false) box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  /* ★ 2026-09-28（Andy：「首頁 -> 資金輪盤……點擊後需要出現的資訊在點擊圓圈旁內說明欄位簡短呈現，
     並且只需要說明這點即可，不用說明"點一下看成分股"」）—— 取代 09-26 的 ovRotPlace（輪盤上方／下方的成分股覆蓋卡）。
     · 內容只講這一顆：族群名＋所在象限、相對大盤強弱、動能、成交值佔比，外加一句「N 天前在哪一段」。
       成分股清單拿掉；唯一的動作是「進族群頁 →」（要看成分股的人還有路走，而且只有一條路）。
     · 位置：貼在圓圈旁邊 —— 先放右側，右邊放不下放左側，兩邊都不行才放上／下；垂直方向對齊圓心，
       夾在輪盤外框與卡片之內。一律跟圓圈保留「半徑＋4px」的距離，**不蓋住剛點的那顆**。
     · absolute 掛在 #ovRotCard（position:relative）上，不佔版面，其他卡片一個像素都不動（09-26 那條要求照舊）。
     · 點外面／Esc 關（全站 dismissable），再點同一顆也關；點另一顆就換成那一顆。
     手機（≤640）是 mobile3.js 的雷達，用同一套規則另外畫（mOvPop）。*/
  /* ★ 2026-09-28（Andy：「popover beside the dot」＋任務規格「族群名、數值、成分股連結」）：
     說明框裡放這個族群成交值最大的前 3 檔當連結（直接到個股頁）＋「進族群頁 →」看全部。
     為什麼只放 3 檔：框貼在點旁邊、寬度上限 210px，放 40 檔就又變回 09-26 那張把輪盤蓋掉一半的成分股卡；
     3 檔剛好一行半，回答「這個族群是誰在撐」，要看全部走族群頁。手機（mobile3.js）用同一支（App.rotPopMembers）。*/
  function rotPopMembers(gid) {
    const det = (D.groups_detail || {})[gid] || {};
    const ms = (det.members || []).filter(m => m && m.code).slice().sort((a, b) => (b.turnover || 0) - (a.turnover || 0)).slice(0, 3);
    if (!ms.length) return '';
    return `<div class="rp-ms" aria-label="成交值前 3 檔">${ms.map(m => `<a href="#stock/${encodeURIComponent(m.code)}" data-code="${fmt.esc(m.code)}">${fmt.esc(m.name || m.code)}<span class="${fmt.cls(m.chg_pct)}">${m.chg_pct == null ? '' : fmt.pct(m.chg_pct)}</span></a>`).join('')}</div>`;
  }
  function ovRotPop(box, chartEl, r, back, px, rad) {
    const s = STAGE[r.stage] || { name: '', color: 'var(--ink)' };
    const sg = (v) => (v >= 0 ? '+' : '') + fmt.n(v, 2);
    box.innerHTML = `<div class="rp-h"><b>${fmt.esc(r.name)}</b><span class="rp-st" style="color:${s.color}">${s.name}</span></div>`
      + `<dl class="rp-kv"><dt>${rotAx().x}</dt><dd class="num">${sg(r.rs - 100)}</dd>`
      + `<dt>${rotAx().y}</dt><dd class="num">${sg(r.mo - 100)}</dd>`
      + `<dt>成交值佔比</dt><dd class="num">${fmt.n(r.share, 1)}%</dd></dl>`
      + (r.was && STAGE[r.was] ? `<div class="rp-was">${back} 天前在「${STAGE[r.was].name}」${r.moved ? '，剛換段' : ''}</div>` : '')
      + rotPopMembers(r.gid)
      /* ★ 2026-10-10 Andy：「資金輪盤提示框的『進族群頁 →』…這種訊息不要用跳出的方式表示，功能反灰旁邊備註就好」→
         沒權限（heat.link，Plus 以上）時照樣顯示但反灰、不是連結，旁邊小字「Plus 以上可跳轉」；點了沒反應。*/
      + (ovLinkOk() ? `<a class="rp-go" href="#industry/group/${encodeURIComponent(r.gid)}">進族群頁 →</a>`
        : (() => { const nt = fmt.esc(window.TwQuota && window.TwQuota.heatLinkNote ? window.TwQuota.heatLinkNote() : 'Plus 以上可跳轉');   // 2026-10-11：註冊會員今天跳轉次數用完時寫「今日跳轉 3 次已用完」
          return `<span class="rp-go off" aria-disabled="true" title="${nt}">進族群頁 →</span><span class="rp-note">${nt}</span>`; })());
    box.dataset.gid = r.gid;
    box.hidden = false;
    box._vw = window.innerWidth; box._vh = window.innerHeight;     // 下面 resize 監聽用：視窗真的變了才收
    const card = box.offsetParent; if (!card) return;
    const cr = card.getBoundingClientRect(), er = chartEl.getBoundingClientRect();
    const wrap = chartEl.parentNode, wr = (wrap || chartEl).getBoundingClientRect();
    const cx = er.left - cr.left + (px[0] || 0), cy = er.top - cr.top + (px[1] || 0);
    const w = box.offsetWidth, h = box.offsetHeight, gap = 4, pad = 6;
    const minX = pad, maxX = cr.width - pad - w;
    const minY = Math.max(pad, wr.top - cr.top), maxY = Math.min(cr.height - pad, wr.bottom - cr.top) - h;
    const clampY = (y) => Math.max(minY, Math.min(maxY, y));
    let at, x, y;
    if (cx + rad + gap + w <= cr.width - pad) { at = 'right'; x = cx + rad + gap; y = clampY(cy - h / 2); }
    else if (cx - rad - gap - w >= pad) { at = 'left'; x = cx - rad - gap - w; y = clampY(cy - h / 2); }
    else {
      x = Math.max(minX, Math.min(maxX, cx - w / 2));
      if (cy - rad - gap - h >= minY) { at = 'above'; y = cy - rad - gap - h; } else { at = 'below'; y = cy + rad + gap; }
    }
    box.style.left = Math.round(x) + 'px'; box.style.top = Math.round(y) + 'px';
    box.dataset.at = at;                                            // 驗收用：這次放在圓圈的哪一側
    box.dataset.cx = Math.round(cx); box.dataset.cy = Math.round(cy); box.dataset.rad = Math.round(rad);
    dismissable(box, () => { box.hidden = true; });
    requestAnimationFrame(() => {
      const b = box.getBoundingClientRect();
      if (b.top < 60 || b.bottom > window.innerHeight) box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  }
  // 視窗大小一變，圓圈的位置就跟著變，說明框留在原地會指錯顆 —— 直接收起來
  /* ★ 2026-09-28（wheel-watch 收尾）：只在視窗**真的變大小**時收。
     改前：任何 resize 事件都收 —— 但站上有好幾處自己派「假的」resize（market3.js 大盤三張圖每畫一次就派一次、
     手機換段也派），視窗根本沒變。實測 1024 寬：點一顆 → 框打開 → 150ms 後大盤圖重畫派了一次 resize → 框被收掉，
     使用者看到的是「點了閃一下就不見」，再點一次反而變成「打開」，開關整個錯拍。
     所以打開時記下視窗寬高，事件來了比一下，一樣就不動。*/
  window.addEventListener('resize', () => {
    const b = document.getElementById('ovRotPop');
    if (b && !b.hidden && (b._vw !== window.innerWidth || b._vh !== window.innerHeight)) b.hidden = true;
  });

  /* ================================================================ 熱力圖即時層（HL，2026-10-20）
     Andy 10-20：「熱力圖都需要具備即時功能，他也是需要截圖發布的內容」。
     範圍：總覽「資金熱力圖」#heat、熱力圖頁「整個台股一次看」#indTree、「題材資金熱力」#themeMap、總覽「熱門題材」#ovTheme。
     口徑跟資金輪盤／資金分流樹的「即時」完全同一條公式，不另外發明：
       · 報價：live.js 的「補位」（Live.want('heat', hlFill, {fill:true})）—— 不多打任何請求、5 秒節奏與節流閥不變，
         名單＝人工族群成分股＋題材成分股（約 450 檔），一圈約 20～30 秒；輪完一圈才算數（之前顯示盤後、狀態是 pending）。
       · 族群成交值：price × volume × 1000（估算）÷ 該股掛幾個手寫板塊（sklWeights，1/n 拆分）；漲跌：成交值加權（rlvCompute 同一支）。
       · 自動桶（ind_*）沒有即時報價：維持盤後值，面積以「即時總量 ÷ 盤後總量」等比縮放，
         不然盤中累積量只有全日的一部分，自動桶會被畫得比手寫族群大幾倍。
       · 顏色：有「資金流向 pp」的族群盤中沒有即時版 → 即時中的族群改依即時漲跌換算（原本沒有資金流向的族群就是這樣上色）；
         題材的「熱度」是日資料（法人、新聞），顏色仍依熱度，改選「平均漲跌」才會跟著即時變色；面積與提示框的數字一律即時。
     · 只有站主或管理員（liveOK）、卡片「即時」開關開著、盤中（09:00–13:35）才套用；其餘時間顯示最後收盤。
     · 截圖程式的就緒判斷：卡片上的 data-snap-live ＝ pending（即時中、還沒輪完一圈）／live（已套上）／close（收盤資料）／err（抓不到）。*/
  const HL = { q: {}, asked: new Set(), ptr: 0, uni: null, uniSet: null, uniKey: null, ready: false, at: 0, err: '', today: '',
    g: {}, stv: {}, chg: {}, hit: 0, th: null, subs: {}, sig: '', painted: '', pendSince: 0, quoteAt: '' };
  const HL_CARDS = ['#ovHeatCard', '[data-hlcard="ind"]', '#themeMapCard', '#ovThemeCard'];
  const hlIntra = () => !!(window.Live && window.Live.isIntraday && window.Live.isIntraday());
  const hlCardOn = () => !!(window.Live && window.Live.cardOn && window.Live.cardOn('heat'));
  const hlUse = () => liveOK() && hlCardOn() && (hlIntra() || !!(window.Tape && Tape.pinned()));   // 時間軸釘在過去時，收盤後也能回放                // 該不該用即時
  const hlLive = () => hlUse() && HL.ready && HL.at > 0;                  // 已經有即時數字可以套
  const hlShown = () => ['heat', 'indTree', 'themeMap', 'ovTheme'].some(id => { const e = document.getElementById(id); return !!e && e.getClientRects().length > 0; });
  function hlUni() {
    const det = D.groups_detail || {};
    if (HL.uni && HL.uniKey && HL.uniKey[0] === det && HL.uniKey[1] === HL.th) return HL.uni;
    const seen = new Set(), out = [];
    const add = (c) => { c = String(c || ''); if (c && !seen.has(c)) { seen.add(c); out.push(c); } };
    Object.keys(det).forEach(gid => { if (!isAutoBucket(gid)) (det[gid].members || []).forEach(m => add(m.code)); });
    ((HL.th && HL.th.themes) || []).forEach(t => (t.members || []).forEach(m => add(m.code)));
    HL.uni = out; HL.uniSet = seen; HL.uniKey = [det, HL.th]; HL.ptr = 0; HL.asked = new Set(); HL.ready = false;
    return out;
  }
  function hlFill(room) {
    if (window.Tape && Tape.pinned()) return [];     // 回放中不需要新報價
    if (!hlIntra() || !hlShown() || !hlCardOn()) return [];
    if (ovsShown()) return [];      // 總覽：搭摘要卡「補位」的班車（名單幾乎重疊），不跟它搶同一批的空位
    // 熱力圖頁沒載過族群成分股（總覽才會）：先去載，載好之後下一輪就有名單
    if (!D.groups_detail) { if (!HL.gdBusy) { HL.gdBusy = true; load('groups_detail').catch(() => {}).then(() => { HL.gdBusy = false; }); } return []; }
    const U = hlUni(); if (!U.length) return [];
    const n = Math.min(room, U.length), out = [];
    for (let i = 0; i < n; i++) out.push(U[(HL.ptr + i) % U.length]);
    return out;
  }
  function hlMerge(c, nq) {                       // 只收今天的、只准往前（同 ovlMerge）
    if (!nq || nq.price == null) return;
    if (nq.date && nq.date !== HL.today) return;
    const o = HL.q[c];
    if (o) { const od = o.date || '', nd = nq.date || ''; if (od > nd) return; if (od === nd && String(nq.time || '') < String(o.time || '')) return; }
    HL.q[c] = nq;
  }
  function hlCompute() {
    const det = D.groups_detail || {}, w = sklWeights(), stv = {}, chg = {}, pw = prevTvMap(HL.q);   // pw：漲跌權重＝前一日成交值（見 prevTv）
    let at = '', hit = 0;
    Object.keys(HL.q).forEach(c => {
      const x = HL.q[c]; if (!x || x.price == null || x.volume == null) return;
      const v = x.price * x.volume * 1000; if (!(v > 0)) return;
      stv[c] = v; if (x.chgPct != null) chg[c] = x.chgPct; hit++;
      if (x.time && x.time > at) at = x.time;
    });
    const g = {};
    Object.keys(det).forEach(gid => {
      if (isAutoBucket(gid)) return;
      let to = 0, gw = 0, gc = 0, n = 0;
      ((det[gid] || {}).members || []).forEach(m => {
        const c = String(m.code); if (stv[c] == null) return;
        const ww = stv[c] / Math.max(1, w[c] || 1);
        to += ww; n++; const pv = (pw[c] || 0) / Math.max(1, w[c] || 1); if (chg[c] != null && pv > 0) { gw += pv; gc += chg[c] * pv; }
      });
      if (n && gw > 0) g[gid] = { to, chg: gc / gw, n };
    });
    HL.g = g; HL.stv = stv; HL.chg = chg; HL.hit = hit; HL.quoteAt = at;
    if (hit) HL.at = Date.now();
  }
  /* 把盤後的列換成即時版。f＝欄位名 { id, to, chg, share? }。回 null＝不套（沒開／沒到盤中／還沒輪完一圈）。 */
  function hlOverlay(rows, f) {
    if (!hlLive() || !rows || !rows.length) return null;
    let liveTo = 0, baseTo = 0; const ok = new Set();
    rows.forEach(r => { const x = HL.g[r[f.id]]; if (x && r[f.to] > 0) { ok.add(r[f.id]); liveTo += x.to; baseTo += r[f.to]; } });
    if (!ok.size) return null;
    const scale = baseTo > 0 && liveTo > 0 ? liveTo / baseTo : 1;
    let tot = 0;
    const out = rows.map(r => {
      const x = ok.has(r[f.id]) ? HL.g[r[f.id]] : null, o = Object.assign({}, r);
      o[f.to] = x ? x.to : (r[f.to] || 0) * scale; if (x) o[f.chg] = x.chg; o.__live = !!x; tot += o[f.to]; return o;
    });
    if (f.share) out.forEach(o => { o[f.share] = tot > 0 ? o[f.to] / tot * 100 : o[f.share]; });
    return { rows: out, live: ok, scale };
  }
  /* 題材：成分股逐檔換成即時（成交值＝price×volume×1000；沒報價的成分股用盤後值 × 同一個縮放）。 */
  function hlThemes(th) {
    if (!th || !th.themes) return th;
    HL.th = th;
    if (!hlLive()) return th;
    let lv = 0, bs = 0;
    th.themes.forEach(t => (t.members || []).forEach(m => { const v = HL.stv[String(m.code)]; if (v != null && m.turnover > 0) { lv += v; bs += m.turnover; } }));
    if (!(lv > 0 && bs > 0)) return th;
    const k = lv / bs;
    let tot = 0;
    const ts = th.themes.map(t => {
      let to = 0, gw = 0, gc = 0, hit = 0;
      const ms = (t.members || []).map(m => {
        const c = String(m.code), v = HL.stv[c];
        const mt = v != null ? v : (m.turnover || 0) * k, mc = v != null && HL.chg[c] != null ? HL.chg[c] : m.chg_pct;
        if (v != null) hit++;
        const pv = prevTvOf(m, HL.q[c]);                     // 漲跌權重＝前一日成交值（見 prevTv）；成交值占比仍用 mt
        to += mt; if (mc != null && pv > 0) { gw += pv; gc += mc * pv; }
        return Object.assign({}, m, { turnover: mt, chg_pct: mc });
      });
      tot += to;
      return Object.assign({}, t, hit ? { turnover: to, chg_pct: gw > 0 ? gc / gw : t.chg_pct, members: ms, __live: true } : { turnover: (t.turnover || 0) * k });
    });
    ts.forEach(t => { t.share = tot > 0 ? t.turnover / tot * 100 : t.share; });
    return Object.assign({}, th, { themes: ts });
  }
  function hlWant() { if (window.Live && window.Live.want) window.Live.want('heat', hlFill, { fill: true }); }
  /* 各張圖登記「怎麼重畫」；即時有新數字（或開關／盤中狀態變了）就叫它。看不到的圖不畫。 */
  function hlReg(name, fn) { HL.subs[name] = fn; hlWant(); hlSnap(); }
  const HL_ID = { heat: 'heat', indTree: 'indTree', themeMap: 'themeMap', ovTheme: 'ovTheme' };
  function hlRepaint() {
    Object.keys(HL.subs).forEach(k => {
      const e = document.getElementById(HL_ID[k] || k);
      if (!e || !e.getClientRects().length) return;
      const a = document.activeElement;                       // 正在操作這張卡的下拉／選單 → 不重畫，免得把選單關掉
      if (a && a.closest && a.closest('#heatCtl,#ovThemeCtl,#themeCtl,[data-hlcard="ind"] .row')) return;
      try { HL.subs[k](); } catch (x) { console.warn('熱力圖即時重畫失敗', k, x); }
    });
  }
  /* 狀態旗標（給截圖程式與驗收）：卡片 data-snap-live。pending 超過 60 秒當作抓不到，免得截圖程式永遠等。 */
  /* ★ 2026-10-28 修（盤中 12:00 貼文熱力圖被略過）：
     ① 計時只算「熱力圖真的在畫面上」的時間 —— 單頁應用換頁不重新載入，以前從總覽開頁就開始算 60 秒，
        熱力圖頁還沒開始輪名單，一進去就已經是 err，截圖程式直接略過。看不到熱力圖時一律 pending、不計時。
     ② 逾時從 60 秒放寬到 150 秒：名單約 455 檔，上市上櫃不明的代號一檔佔兩格，一輪最少 5～9 個 5 秒班次，
        再加節流閥排隊與代理延遲，60 秒在雲端跑不完一圈。 */
  const HL_PEND_MAX = 150000;
  function hlState() {
    if (!liveOK() || !hlCardOn() || !hlIntra()) return 'close';
    if (hlLive()) return 'live';
    if (!hlShown()) { HL.pendSince = 0; return 'pending'; }
    if (HL.err) return 'err';
    if (!HL.pendSince) HL.pendSince = Date.now();
    return Date.now() - HL.pendSince > HL_PEND_MAX ? 'err' : 'pending';
  }
  function hlSnap() {
    tlSync();
    const s = hlState(); if (s !== 'pending') HL.pendSince = 0;
    HL_CARDS.forEach(sel => { const e = document.querySelector(sel); if (!e) return;
      if (e.dataset.snapLive !== s) e.dataset.snapLive = s;
      const at = s === 'live' ? String(HL.at) : '';
      if ((e.dataset.snapAt || '') !== at) e.dataset.snapAt = at; });
    if (window.Live && window.Live.stampCard) window.Live.stampCard('heat', { at: HL.at, err: HL.err, every: 5000 });
  }
  function hlUpdate() {
    hlCompute();
    HL.sig = Object.keys(HL.g).sort().map(k => k + ':' + Math.round(HL.g[k].chg * 100) + ':' + Math.round(HL.g[k].to / 1e6)).join('|');
    const st = hlLive() ? 'live' : 'close';
    if (st === 'live' ? (HL.sig !== HL.painted) : (HL.painted !== 'close')) { HL.painted = st === 'live' ? HL.sig : 'close'; hlRepaint(); }
    hlSnap();
  }
  window.addEventListener('tw:live', (e) => {
    if (!liveOK()) return;
    const d = (e && e.detail) || {}, sent = (d.fill && d.fill.heat) || [];
    HL.today = ovlToday();
    if (window.Tape && Tape.pinned()) return;        // 回放中：不讓即時報價蓋掉釘住的那一格
    const Q = (window.Live && window.Live.quotes) || {};
    const U = hlUni();
    /* 這一輪抓回來的代號只要在名單裡就收（總覽的「補位」會先把空位塞滿 —— 那時熱力圖自己的補位分不到，
       但名單大半重疊，搭同一班車；在別的頁（熱力圖頁）才靠自己的補位輪一圈）。 */
    let got = 0;
    (d.codes || []).forEach(c => { if (HL.uniSet && HL.uniSet.has(c)) { hlMerge(c, Q[c]); HL.asked.add(c); got++; } });
    /* ★ 2026-10-28：補位送出去的代號，不管 mis 有沒有回那一檔，都算「這一圈問過了」（同總覽 OVL 的做法）。
       以前只認有回報價的代號 —— 名單裡只要有一檔 mis 不回（暫停交易、上市上櫃猜錯、盤中還沒成交），
       HL.ready 永遠湊不滿，熱力圖就永遠卡在 pending → err。 */
    Object.keys(d.fill || {}).forEach(k => (d.fill[k] || []).forEach(c => { if (HL.uniSet && HL.uniSet.has(c)) HL.asked.add(c); }));   // 總覽搭摘要卡（ovs）的班車也算
    if (sent.length) HL.ptr = U.length ? (HL.ptr + sent.length) % U.length : 0;
    const wasReady = HL.ready;
    if (!HL.ready && (got || sent.length)) HL.ready = U.length > 0 && U.every(c => HL.asked.has(c));
    if (got || (HL.ready && !wasReady)) {
      if (got) HL.err = '';
      hlUpdate();
    }
  });
  window.addEventListener('tw:livetick', (e) => { const d = (e && e.detail) || {}; if (!d.ok && hlShown() && HL.pendSince && Date.now() - HL.pendSince > 15000) { HL.err = d.err || '這一輪沒抓到'; hlSnap(); } });   // 剛開頁的前幾輪還沒有名單可抓，不算失敗
  window.addEventListener('tw:livecard', (e) => {                     // 開／關：打開重輪一圈才算數；關掉原地換回盤後
    if (!e || !e.detail || e.detail.key !== 'heat') return;
    HL.asked = new Set(); HL.ready = false; HL.pendSince = 0; HL.painted = ''; HL.err = '';
    hlRepaint(); hlSnap();
  });
  window.addEventListener('tw:livegate', () => { HL.ready = false; HL.painted = ''; HL.pendSince = 0; });
  // 盤中→盤後（或剛開盤）狀態一變就重畫一次；pending 轉 err 也靠這個更新旗標
  setInterval(() => { const s = hlState(); const was = HL.painted === 'close' ? 'close' : 'live'; hlSnap();
    if (s !== 'live' && was === 'live') { HL.painted = 'close'; hlRepaint(); } }, 5000);

  /* ================================================================ 今日時間軸接線（tape.js，Andy 2026-10-29，DECISIONS #372）
     Andy：「即時功能 幫我新增一個時間軸，開盤到最新時間，可以播放當日狀況，資金流水也是」「熱力圖也是」。
     四個位置各掛一條（只在該圖的「即時」開著時出現）：資金輪盤（#rotBack 旁）、資金分流樹（#sankeyDays 旁）、
     熱力圖頁的「整個台股一次看」與「題材資金熱力」（卡片標題列下方）。即時模式下原本那條「N 天前」日線回放拉桿藏起來（只留「即時」鈕），
     兩條不重複；關掉即時就換回日線拉桿。
     游標是全站一個（Tape.curT）：拖到哪，所有開著即時的圖一起顯示那個時點；最右邊「最新」＝回到即時、繼續跟新資料。
     各圖怎麼算：輪盤 rlvCompute、分流樹 sklCompute、熱力圖 hlCompute——全部是原本即時用的公式，只是餵「那一格的報價包」。 */
  const TL_VIEWS = [
    { id: 'rotTl', host: () => $('#rotBack'), on: () => RLV.on, hide: true },
    { id: 'sankeyTl', host: () => $('#sankeyDays'), on: () => SKL.on, hide: true },
    { id: 'indTl', host: () => document.querySelector('[data-hlcard="ind"] > .row'), on: () => liveOK() && hlCardOn(), block: true },
    { id: 'themeTl', host: () => document.querySelector('#themeMapCard > .row'), on: () => liveOK() && hlCardOn(), block: true },
  ];
  function tlSync() {
    const T = window.Tape; if (!T) return;
    let any = false;
    TL_VIEWS.forEach(v => {
      const h = v.host(), want = !!h && h.getClientRects().length > 0 && liveOK() && v.on();   // 只算畫面上看得到的（SPA 換頁後別頁的卡片還在 DOM）
      if (want) { any = true; if (T.count() > 0) { T.mountAfter(h, v.id, v.block); if (v.hide) h.classList.add('tlon'); return; } }
      T.unmount(v.id);
      if (h && v.hide) h.classList.remove('tlon');
    });
    // 標題旁的「即時」徽章：釘在過去時寫「回放 HH:MM」，回到最新才是「即時」（輪盤的狀態字在 rlvTagText）
    const lab = T.pinned() ? '回放 ' + T.curT : '即時';
    document.querySelectorAll('[data-hlcard="ind"] .livetg-b, #themeMapCard .livetg-b, #sankeyLiveBtn').forEach(b => { if (b.textContent !== lab) b.textContent = lab; });
    { const rc = document.getElementById('flowRotCard'); if (rc) rc.classList.toggle('tlrows', !!document.getElementById('rotTl')); }
    if (!RLV.on && (TV.gid || document.getElementById('todaySignals'))) { TV.gid = null; tvRender(true); }   // 關掉即時：驗證面板一起收
    if (any) T.load(false);
    else if (T.pinned()) T.reset();                   // 沒有任何一張圖開著即時：游標回到最新
  }
  /* 熱力圖：釘住時把報價包換成那一格；放開時用「最後一格 ＋ 目前最新的即時報價」接回來（不必重輪一圈 25 秒）。 */
  function hlTapeSwitch(pin) {
    const U = hlUni();
    HL.today = ovlToday();
    HL.q = {};
    const base = pin ? Tape.q() : Tape.q(Tape.count() - 1);
    U.forEach(c => { if (base[c]) HL.q[c] = base[c]; });
    if (!pin) { const Q = (window.Live && window.Live.quotes) || {}; U.forEach(c => hlMerge(c, Q[c])); }
    HL.asked = new Set(U); HL.ready = U.length > 0; HL.err = ''; HL.pendSince = 0;
    hlUpdate();
    if (!pin && !hlLive()) { HL.painted = ''; hlUpdate(); }
  }
  function tlApply() {
    const T = window.Tape; if (!T) return;
    const pin = T.pinned();
    if (RLV.on) { if (pin) rlvTapeApply(); else { RLV.tapeKey = ''; RLV.at = 0; rlvTick(); } }
    if (SKL.on) { if (pin) sklTapeApply(); else { SKL.tapeKey = ''; SKL.at = 0; sklTick(); } }
    if (liveOK() && hlCardOn() && hlShown()) hlTapeSwitch(pin);
    tlSync();
    rlvStamp();
  }
  if (window.Tape) { Tape.on('cur', tlApply); Tape.on('data', tlSync); setInterval(tlSync, 1000); }

  /* ================================================================ 今日走勢驗證 v2（TV，Andy 2026-10-30）
     Andy 10-30 18:10：「我可以點擊對應群組，他會顯示所有對應該群組股票走勢圖，並且也需要標註資金流到哪裡，我這樣才能確定他是否有用，
     以及我說的第二步：如何看到一點訊號進行判斷埋伏」。
     口徑（與研究腳本 scratchpad/verify/v.py、docs/research/20261030_flow_vs_price.md 同一套）：
       · 族群走勢 ＝ 成分股相對昨收漲跌的等權平均 − 全部（tape 名單）個股相對昨收漲跌的等權平均（相對大盤，實線）
       · 資金占比 ＝ 族群成分股累計成交值（價 × 累計張數 × 1000）÷ 全部個股累計成交值（虛線）；成分股同時掛多個族群時各算各的
       · 檔數不足 95% 的殘缺格整格剔除；成分股少於 3 檔的族群不算
     面板（點輪盤的族群點或排行長條開，時間軸拖到哪只算到哪一格）：
       ① 主圖：走勢＋資金占比雙軸，標開／高／低／現與型態，一句白話結論
       ② 全部成分股：價格走勢線＋每 5 分鐘新增成交值的柱（資金進出），標占族群成交值的比例，依占比排序
       ③ 資金去向：本族群占比 ±pp；同時段全市場流入最多／流出最多各 5 個族群；同產業鏈的相關族群各自增減
     「盤中訊號（實驗）」另開一張卡（不必先點族群）：三條規則掃全部族群，列觸發時間與數字，並檢驗「觸發後到目前相對大盤的表現」。
     ⚠ 研究結論是 3 年 60 分 K 測不出領先性，所以畫面上大字標「實驗訊號，回測尚未證實有效」。手機（≤640）面板用底部抽屜。 */
  const TV = { gid: null, at: 0, last: null };
  const TV_RANGE = 0.8;                     // 波動（最高−最低）小於這個百分點才叫盤整
  /* 型態判斷（看「相對振幅」與「高低點先後」）。s＝相對大盤的漲跌百分比序列（時間順序）。R＝最高−最低。
       · R < 0.8pp → 盤整（只有振幅本身很小才算）
       · 先高後低（最高點比最低點早），而且現價跌破開盤、或從最高點回落 ≥ R/2：
           開盤就在高點附近（離最高 < 0.15R）→ 開高走低（開盤 > +0.3%）／一路走低；否則 → 衝高回落
       · 先低後高（對稱）：開盤就在低點附近 → 開低走高（開盤 < −0.3%）／一路走高；否則 → 探底回升
       · 其餘（振幅大、但沒有明確方向）→ 寬幅震盪 */
  function tvPattern(arr) {
    const a = (arr || []).filter(v => v != null && isFinite(v));
    if (a.length < 3) return null;
    const n = a.length, r0 = a[0], cur = a[n - 1];
    let hi = -1e9, lo = 1e9, hiI = 0, loI = 0;
    a.forEach((v, i) => { if (v > hi) { hi = v; hiI = i; } if (v < lo) { lo = v; loI = i; } });
    const R = hi - lo;
    let name = '盤整';
    if (R >= TV_RANGE) {
      const dropFromHi = hi - cur, riseFromLo = cur - lo;
      if (hiI < loI && (cur < r0 || dropFromHi >= 0.5 * R)) name = (hi - r0 < 0.15 * R) ? (r0 > 0.3 ? '開高走低' : '一路走低') : '衝高回落';
      else if (loI < hiI && (cur > r0 || riseFromLo >= 0.5 * R)) name = (r0 - lo < 0.15 * R) ? (r0 < -0.3 ? '開低走高' : '一路走高') : '探底回升';
      else if (cur - r0 >= 0.5 * R) name = '一路走高';
      else if (r0 - cur >= 0.5 * R) name = '一路走低';
      else name = '寬幅震盪';
    }
    return { name, open: r0, hi, lo, cur, hiI, loI, n, range: R };
  }
  const tvF = (v) => (v >= 0 ? '+' : '') + v.toFixed(2) + '%';
  const tvP = (v) => (v >= 0 ? '+' : '') + v.toFixed(2);
  /* ---- 模型：每格、每個族群的（成分股等權漲跌、累計成交值、上漲家數比例），一次算好、同一份 tape 只算一次 */
  let TVM = null;
  function tvModel() {
    const T = window.Tape, det = D.groups_detail;
    if (!T || !T.count() || !det) return null;
    const slots = T.slots(), key = (T.date || '') + '|' + slots.length + '|' + slots[slots.length - 1].t;
    if (TVM && TVM.key === key) return TVM;
    const manual = Object.keys(det).filter(k => !isAutoBucket(k) && (det[k].members || []).length >= 3);
    const qs = slots.map((s, i) => T.q(i)), cnt = qs.map(q => Object.keys(q).length), mx = Math.max(1, ...cnt);
    const idx = []; cnt.forEach((c, i) => { if (c >= 0.95 * mx) idx.push(i); });         // 殘缺格整格剔除
    const times = idx.map(i => slots[i].t), tot = [], mkt = [], G = {};
    manual.forEach(k => { G[k] = { gid: k, name: det[k].group_name || L.gname[k] || k, chain: (rotGroupMeta[k] || {}).chain || L.gchain[k] || '', mem: (det[k].members || []).map(m => String(m.code)), chg: [], val: [], br: [] }; });
    /* ★ 2026-10-31 口徑對齊資料檔（docs/research/20261030_flowcheck_data.md 第七節）：
       ① 族群、大盤漲跌＝前一日成交值加權（權重再 ×1/所屬人工族群數；查不到前一日成交值的檔剔除，全部查不到才退回等權）——以前是等權平均，
          和網站 group_daily／流向驗證頁的口徑不同，同一天兩邊數字對不起來；
       ② 資金占比的「成交值」＝逐格新增張數 × 該格成交價 的累加（同 tape_5m 的 cum_value），不是「現價 × 累計張數」——後者會讓早盤的量被後來的價格重新估價。 */
    const nGrp = {}; manual.forEach(k => G[k].mem.forEach(c => { nGrp[c] = (nGrp[c] || 0) + 1; }));
    const cumNow = {}, lastVol = {}, cumAt = {};
    slots.forEach((s, si) => {
      const q = qs[si];
      Object.keys(q).forEach(code => { const x = q[code]; if (!x || x.price == null || x.volume == null) return;
        const inc = Math.max(0, x.volume - (lastVol[code] || 0)); lastVol[code] = x.volume; cumNow[code] = (cumNow[code] || 0) + inc * x.price * 1000; });
      if (idx.includes(si)) cumAt[si] = Object.assign({}, cumNow);
    });
    const wOf = {};
    idx.forEach(si => {
      const q = qs[si], v = cumAt[si] || {}, c = {}, w = {}; let t = 0;
      Object.keys(q).forEach(code => { const x = q[code]; if (!x || x.price == null || x.volume == null) return; t += v[code] || 0; if (x.chgPct != null) { c[code] = x.chgPct; const pv = prevTvOf({ code }, x); w[code] = pv > 0 ? pv / (nGrp[code] || 1) : 0; } });
      const wsum = Object.keys(w).reduce((a, k2) => a + w[k2], 0), useW = wsum > 0;
      const wt = (code) => (useW ? w[code] : 1);
      let ms = 0, mw = 0; Object.keys(c).forEach(code => { const x2 = wt(code); if (x2 > 0) { ms += c[code] * x2; mw += x2; } });
      tot.push(t); mkt.push(mw ? ms / mw : 0);
      manual.forEach(k => { const g = G[k]; let sv = 0, sc = 0, sw = 0, n = 0, up = 0;
        g.mem.forEach(code => { if (v[code] != null) sv += v[code]; if (c[code] != null) { const x2 = wt(code); if (x2 > 0) { sc += c[code] * x2; sw += x2; n++; if (c[code] > 0) up++; } } });
        g.val.push(sv); g.chg.push(sw ? sc / sw : null); g.br.push(n ? up / n * 100 : null); });
    });
    manual.forEach(k => { const g = G[k];
      g.rel = g.chg.map((c, i) => (c == null ? null : c - mkt[i]));
      g.share = g.val.map((v, i) => (tot[i] > 0 ? v / tot[i] * 100 : null)); });
    TVM = { key, idx, times, tot, mkt, G };
    return TVM;
  }
  const tvUpto = (M) => { const ci = Tape.cur; if (ci == null) return M.idx.length - 1; let up = -1; M.idx.forEach((si, ti) => { if (si <= ci) up = ti; }); return up; };
  function tvCalc(gid) {
    const M = tvModel(), T = window.Tape; if (!M || !M.G[gid]) return null;
    const g = M.G[gid], up = tvUpto(M); if (up < 0) return null;
    const times = M.times.slice(0, up + 1), rel = g.rel.slice(0, up + 1), share = g.share.slice(0, up + 1), chg = g.chg.slice(0, up + 1);
    if (rel.some(v => v == null)) return null;
    const pat = times.length >= 3 ? tvPattern(rel) : null;
    if (pat) { pat.hiT = times[pat.hiI]; pat.loT = times[pat.loI]; }
    const qs = M.idx.slice(0, up + 1).map(si => T.q(si)), mem = (D.groups_detail[gid].members || []);
    const stocks = g.mem.map((code, mi) => {
      const p = [], c = [], v = [];
      qs.forEach(q => { const x = q[code]; p.push(x && x.price != null ? x.price : null); c.push(x && x.chgPct != null ? x.chgPct : null); v.push(x && x.price != null && x.volume != null ? x.price * x.volume * 1000 : null); });
      const ps = p.filter(n => n != null); if (ps.length < 3) return null;
      const newv = v.map((val, i) => (val == null ? 0 : Math.max(0, val - (i > 0 && v[i - 1] != null ? v[i - 1] : 0))));
      const cs = c.filter(n => n != null), vl = v.filter(n => n != null);
      return { code, name: (mem[mi] || {}).name || L.cname[code] || code, v: vl.length ? vl[vl.length - 1] : 0, p, c, newv, open: ps[0], cur: ps[ps.length - 1], hi: Math.max(...ps), lo: Math.min(...ps),
        chg: cs.length ? cs[cs.length - 1] : null, pat: tvPattern(c) };
    }).filter(Boolean);
    const gv = stocks.reduce((a, x) => a + x.v, 0) || 1;
    stocks.forEach(x => { x.share = x.v / gv * 100; });
    stocks.sort((a, b) => b.share - a.share);
    // 資金去向：全部族群同一段（開盤 → 現在）的占比增減
    const all = Object.keys(M.G).map(k => { const h = M.G[k]; return { gid: k, name: h.name, chain: h.chain, d: h.share[up] - h.share[0], rel: h.rel[up], share: h.share[up] }; }).filter(x => isFinite(x.d));
    const others = all.filter(x => x.gid !== gid);
    const flow = { s0: share[0], s1: share[share.length - 1], d: share[share.length - 1] - share[0],
      up5: others.slice().sort((a, b) => b.d - a.d).slice(0, 5), dn5: others.slice().sort((a, b) => a.d - b.d).slice(0, 5),
      related: g.chain ? others.filter(x => x.chain === g.chain).sort((a, b) => Math.abs(b.d) - Math.abs(a.d)).slice(0, 8) : [] };
    return { gid, name: g.name, times, ret: chg, rel, share, pat, stocks, flow, chain: g.chain };
  }
  /* ---- 盤中訊號（實驗）：三條規則掃全部族群。第 t 格（t ≥ 6，也就是開盤 30 分鐘後）才開始判斷，每條每個族群只記第一次觸發。 */
  const TV_SIG = { r1: '資金先行', r2: '擴散', r3: '開低回升' };
  function tvSignals() {
    const M = tvModel(); if (!M) return null;
    const up = tvUpto(M); if (up < 6) return { up, list: [], times: M.times };
    const list = [];
    Object.keys(M.G).forEach(k => {
      const g = M.G[k]; if (g.rel[0] == null) return;
      const hit = {};
      for (let t = 6; t <= up && !(hit.r1 && hit.r2 && hit.r3); t++) {
        if (g.rel[t] == null || g.share[t] == null) continue;
        if (!hit.r1) { const dv = g.val[t] - g.val[t - 6], dt = M.tot[t] - M.tot[t - 6], win = dt > 0 ? dv / dt * 100 : null, avg = g.share[t];
          if (win != null && avg > 0 && win > 1.5 * avg && g.rel[t] <= 0) hit.r1 = { t, txt: `最近 30 分鐘新增資金占比 ${win.toFixed(2)}%，是開盤以來平均 ${avg.toFixed(2)}% 的 ${(win / avg).toFixed(1)} 倍；相對大盤 ${tvF(g.rel[t])}（價格還沒動）` }; }
        if (!hit.r2 && g.br[t] != null && g.br[t - 6] != null && g.br[t] - g.br[t - 6] >= 20) hit.r2 = { t, txt: `上漲家數比例 30 分鐘內 ${g.br[t - 6].toFixed(0)}% → ${g.br[t].toFixed(0)}%（+${(g.br[t] - g.br[t - 6]).toFixed(0)} 個百分點）` };
        if (!hit.r3 && g.rel[0] < -1 && (g.rel[t] - g.rel[0]) / -g.rel[0] > 0.5 && g.share[t] > g.share[0]) hit.r3 = { t, txt: `開盤相對大盤 ${tvF(g.rel[0])} → ${tvF(g.rel[t])}，已回升 ${((g.rel[t] - g.rel[0]) / -g.rel[0] * 100).toFixed(0)}%；資金占比 ${g.share[0].toFixed(2)}% → ${g.share[t].toFixed(2)}%` };
      }
      Object.keys(hit).forEach(r => { const h = hit[r], perf = g.rel[up] - g.rel[h.t];
        list.push({ gid: k, name: g.name, rule: r, label: TV_SIG[r], t: h.t, time: M.times[h.t], txt: h.txt, perf, fresh: h.t === up, hit: h.t < up && perf > 0 }); });
    });
    list.sort((a, b) => b.t - a.t || (a.name < b.name ? -1 : 1));
    const judged = list.filter(x => !x.fresh), win = judged.filter(x => x.hit).length;
    return { up, list, times: M.times, judged: judged.length, win, now: M.times[up] };
  }
  function tvSentence(r) {
    const p = r.pat; if (!p) return '今天的快照格數還不夠（至少 3 格）判斷型態。';
    const base = `${r.name} 今天（相對大盤）開盤 ${tvF(p.open)}、最高 ${tvF(p.hi)}（${p.hiT}）、最低 ${tvF(p.lo)}（${p.loT}）、目前 ${tvF(p.cur)}`;
    const DOWN = ['開高走低', '衝高回落', '一路走低'], UP = ['開低走高', '探底回升', '一路走高'];
    const sc = r.stocks.filter(x => x.pat), dn = sc.filter(x => DOWN.includes(x.pat.name)).length, up = sc.filter(x => UP.includes(x.pat.name)).length;
    const mine = sc.length ? `；${sc.length} 檔成分股裡 ${dn} 檔走低型、${up} 檔走高型` : '';
    const rg = p.range.toFixed(2);
    const say = { '開高走低': `<b>開高走低</b>：開盤就在高點附近，之後一路回落 ${(p.hi - p.cur).toFixed(2)} 個百分點，目前比開盤低 ${(p.open - p.cur).toFixed(2)}`,
      '衝高回落': `<b>衝高回落</b>：開盤後先衝到 ${p.hiT} 的最高點（比開盤高 ${(p.hi - p.open).toFixed(2)}），之後回落 ${(p.hi - p.cur).toFixed(2)} 個百分點，振幅 ${rg} 個百分點，目前${p.cur < p.open ? `比開盤低 ${(p.open - p.cur).toFixed(2)}` : `只回到開盤附近`}`,
      '開低走高': `<b>開低走高</b>：開盤就在低點附近，之後一路回升 ${(p.cur - p.lo).toFixed(2)} 個百分點，目前比開盤高 ${(p.cur - p.open).toFixed(2)}`,
      '探底回升': `<b>探底回升</b>：開盤後先探到 ${p.loT} 的最低點（比開盤低 ${(p.open - p.lo).toFixed(2)}），之後回升 ${(p.cur - p.lo).toFixed(2)} 個百分點，振幅 ${rg} 個百分點`,
      '一路走高': `<b>一路走高</b>：從開盤到現在累計 ${(p.cur - p.open).toFixed(2)} 個百分點，振幅 ${rg}`,
      '一路走低': `<b>一路走低</b>：從開盤到現在累計 ${(p.open - p.cur).toFixed(2)} 個百分點，振幅 ${rg}`,
      '寬幅震盪': `<b>寬幅震盪</b>：最高到最低相差 ${rg} 個百分點、來回沒有明確方向，目前離開盤 ${(p.cur - p.open >= 0 ? '+' : '') + (p.cur - p.open).toFixed(2)} 個百分點`,
      '盤整': `<b>盤整</b>：今天波動很小，最高到最低只差 ${rg} 個百分點` }[p.name];
    const f = r.flow, fl = `資金占比 ${f.s0.toFixed(2)}% → ${f.s1.toFixed(2)}%（${f.d >= 0 ? '流入' : '流出'} ${Math.abs(f.d).toFixed(2)} 個百分點）`;
    return `${base}。${say}${mine}。${fl}。`;
  }
  /* 每檔小圖：上面是價格走勢（相對昨收 %，虛線＝0%），下面是每 5 分鐘新增成交值的柱（顏色＝那一格價格漲跌：紅漲綠跌） */
  const tvSpark = (x) => {
    const W = 156, H = 36, hl = 24, c = x.c, ok = c.filter(v => v != null);
    if (ok.length < 2) return `<svg class="tvspark" viewBox="0 0 ${W} ${H}" aria-hidden="true"></svg>`;
    const lo = Math.min(0, ...ok), hi = Math.max(0, ...ok), sp = (hi - lo) || 1, n = c.length;
    const X = (i) => (i / (n - 1) * (W - 2) + 1), Y = (v) => (hl - 2 - (v - lo) / sp * (hl - 4));
    const pts = c.map((v, i) => (v == null ? null : X(i).toFixed(1) + ',' + Y(v).toFixed(1))).filter(Boolean).join(' ');
    const mxv = Math.max(1, ...x.newv), bw = Math.max(1.2, (W - 2) / n - 0.8);
    const bars = x.newv.map((v, i) => { const h = Math.max(0.5, v / mxv * (H - hl - 2)), d = i > 0 && x.p[i] != null && x.p[i - 1] != null ? x.p[i] - x.p[i - 1] : 0;
      return `<rect x="${(X(i) - bw / 2).toFixed(1)}" y="${(H - h).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" fill="${d > 0 ? CH.up : d < 0 ? CH.down : CH.ink3}" opacity=".75"/>`; }).join('');
    const col = upDown(ok[ok.length - 1]);
    return `<svg class="tvspark" viewBox="0 0 ${W} ${H}" aria-hidden="true"><line x1="0" x2="${W}" y1="${Y(0).toFixed(1)}" y2="${Y(0).toFixed(1)}" stroke="${CH.line}" stroke-dasharray="2 2"/>${bars}<polyline points="${pts}" fill="none" stroke="${col}" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
  };
  function tvCss() {
    if (document.getElementById('tvCss')) return;
    const st = document.createElement('style'); st.id = 'tvCss';
    st.textContent = '#todayVerify,#todaySignals{margin-top:var(--gap-card,12px)}#todayVerify .tvhead,#todaySignals .tvhead{display:flex;align-items:center;gap:8px;flex-wrap:wrap}'
      + '#todayVerify .tvrel{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0}#todayVerify .tvrel button{min-height:28px}'
      + '#todayVerify .tvgrid{display:grid;grid-template-columns:minmax(0,1fr) 280px;gap:16px;align-items:start}'
      + '#todayVerify .tvconc{margin:4px 0 8px;line-height:1.7;color:var(--ink-2)}#todayVerify #tvChart{height:200px;min-height:200px}'
      + '#todayVerify .tvlist{max-height:420px;overflow:auto;margin-top:8px;border-top:1px solid var(--line)}'
      + '#todayVerify .tvlisthead,#todayVerify .tvrow{display:grid;grid-template-columns:minmax(104px,1.1fr) 92px 156px 62px;gap:8px;align-items:center;font-size:13px}'
      + '#todayVerify .tvlisthead{position:sticky;top:0;background:var(--panel,#fff);z-index:1;font-size:12px;color:var(--ink-3);min-height:26px}'
      + '#todayVerify .tvrow{min-height:42px;border-top:1px solid var(--line)}'
      + '#todayVerify .tvnm{color:var(--ink);text-decoration:none;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#todayVerify .tvnm small{color:var(--ink-3);margin-left:4px}'
      + '#todayVerify .tvsh{display:flex;align-items:center;gap:6px;font-family:var(--mono);font-size:12px}#todayVerify .tvsh i{display:block;height:6px;border-radius:3px;background:var(--cyan);opacity:.7;min-width:2px}'
      + '#todayVerify .tvchg{font-family:var(--mono);font-size:13px;text-align:right}#todayVerify .tvspark{width:156px;height:36px}'
      + '#todayVerify .tvflow h4{margin:0 0 6px;font-size:14px}#todayVerify .tvflow .tvfs{margin:0 0 8px;font-size:13px;line-height:1.6}'
      + '#todayVerify .tvflow .tvfl{display:grid;gap:2px;margin-bottom:10px}#todayVerify .tvflow .tvfl small{color:var(--ink-3)}'
      + '#todayVerify .tvflow button.tvfr{display:flex;justify-content:space-between;gap:8px;background:transparent;border:0;border-bottom:1px solid var(--line);padding:5px 2px;min-height:30px;cursor:pointer;color:var(--ink);font-size:13px;text-align:left}'
      + '#todayVerify .tvflow button.tvfr b{font-family:var(--mono);font-weight:600}'
      + '#todaySignals .tsbig{margin:8px 0 4px;padding:8px 12px;border-radius:8px;border:1px solid var(--amber,#E8A33D);color:var(--amber,#B87A1E);font-size:18px;font-weight:700}'
      + '#todaySignals .tssum{margin:4px 0 8px;color:var(--ink-2);font-size:13px}#todaySignals .tslist{max-height:300px;overflow:auto}'
      + '#todaySignals button.tsrow{display:grid;grid-template-columns:48px 128px 74px minmax(0,1fr) 108px;gap:8px;align-items:center;width:100%;min-height:40px;background:transparent;border:0;border-top:1px solid var(--line);padding:4px 2px;cursor:pointer;color:var(--ink);font-size:13px;text-align:left}'
      + '#todaySignals .tsrow .tsnum{color:var(--ink-2);font-size:12px;line-height:1.4}#todaySignals .tsrow .tsres{font-family:var(--mono);font-size:12px;text-align:right}'
      + '@media (max-width:900px){#todayVerify .tvgrid{grid-template-columns:minmax(0,1fr)}}'
      + '@media (max-width:640px){#todayVerify{position:fixed;left:0;right:0;bottom:0;margin:0;z-index:70;max-height:72vh;overflow:auto;border-radius:14px 14px 0 0;box-shadow:0 -8px 24px rgba(0,0,0,.25)}'
      + '#todayVerify .tvlisthead,#todayVerify .tvrow{grid-template-columns:minmax(80px,1fr) 62px 156px 54px}#todayVerify .tvlisthead span:nth-child(2),#todayVerify .tvsh i{display:none}'
      + '#todayVerify .tvx,#todayVerify .tvmore{min-height:40px}#todayVerify .tvrel button{min-height:36px;font-size:12px}'
      + '#todaySignals button.tsrow{grid-template-columns:44px minmax(0,1fr) 92px;grid-template-areas:"tm nm rs" "ru ru ru" "nu nu nu"}#todaySignals .tsrow .tstime{grid-area:tm}#todaySignals .tsrow .tsname{grid-area:nm}#todaySignals .tsrow .tsres{grid-area:rs}#todaySignals .tsrow .tsrule{grid-area:ru}#todaySignals .tsrow .tsnum{grid-area:nu}'
      + '#todaySignals .tsbig{font-size:16px}}';
    document.head.appendChild(st);
  }
  function tvEl() {
    let el = document.getElementById('todayVerify');
    if (el && el.isConnected) return el;
    const host = $('#flowRotCard'); if (!host) return null;
    tvCss();
    el = document.createElement('div'); el.id = 'todayVerify'; el.className = 'card'; el.hidden = true;
    host.insertAdjacentElement('afterend', el);
    el.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.classList.contains('tvx')) { TV.gid = null; tvRender(true); return; }
      if (b.dataset.g) { tvOpen(b.dataset.g); try { rankSel = b.dataset.g; highlightClock(b.dataset.g, 'rotClock'); } catch (x) { /* 輪盤沒畫 */ } }
    });
    return el;
  }
  function tvSigEl() {
    let el = document.getElementById('todaySignals');
    if (el && el.isConnected) return el;
    const host = document.getElementById('todayVerify') || tvEl(); if (!host) return null;
    tvCss();
    el = document.createElement('div'); el.id = 'todaySignals'; el.className = 'card'; el.hidden = true;
    host.insertAdjacentElement('afterend', el);
    el.addEventListener('click', (e) => { const b = e.target.closest('button[data-g]'); if (b) { tvOpen(b.dataset.g); try { rankSel = b.dataset.g; highlightClock(b.dataset.g, 'rotClock'); } catch (x) { /* 輪盤沒畫 */ } } });
    return el;
  }
  function tvOpen(gid) { TV.gid = String(gid); tvRender(true); }
  function tvPick(gid) { if (RLV.on && !RLV.err && window.Tape && Tape.count() > 0 && gid && !isAutoBucket(gid)) tvOpen(gid); }
  function tvRenderSig() {
    // 播放中（一格 84～420ms）不要每格都重建訊號列表（會拖慢輪盤補間）：最多一秒一次，停下來那一刻補畫
    if (window.Tape && Tape.playing) { const n = Date.now(); if (n - (TV.sigAt || 0) < 1000) { clearTimeout(TV.tt); TV.tt = setTimeout(() => tvRender(true), 1100); return; } TV.sigAt = n; }
    const live = !!(RLV.on && window.Tape && Tape.count() > 0 && D.groups_detail);
    const el = document.getElementById('todaySignals') || (live ? tvSigEl() : null); if (!el) return;
    if (!live) { if (!el.hidden) { el.hidden = true; el.innerHTML = ''; } return; }
    const S = tvSignals(); if (!S) return;
    el.hidden = false;
    const rows = S.list.map(x => { const res = x.fresh ? '<span class="tsres" style="color:var(--ink-3)">剛觸發</span>' : `<span class="tsres" style="color:${x.hit ? CH.up : CH.down}">${x.hit ? '命中' : '沒中'} ${tvP(x.perf)}pp</span>`;
      return `<button type="button" class="tsrow" data-g="${x.gid}" title="點開這個族群的走勢驗證"><span class="tstime">${x.time}</span><b class="tsname">${fmt.esc(x.name)}</b><em class="tsrule" style="font-style:normal;color:var(--cyan)">${x.label}</em><span class="tsnum">${fmt.esc(x.txt)}</span>${res}</button>`; }).join('');
    el.innerHTML = `<div class="tvhead"><h3 style="margin:0">盤中訊號 <small>實驗</small> <button class="howbtn pop" data-how="tsig" data-ttl="盤中訊號（實驗）" type="button" aria-label="盤中訊號怎麼看">?</button></h3></div>`
      + `<div class="tsbig">實驗訊號，回測尚未證實有效</div>`
      + `<div class="tssum" id="tsSum">${S.up < 6 ? '開盤滿 30 分鐘後才開始判斷。' : `到 ${S.now} 為止，三條規則共觸發 ${S.list.length} 次；已能檢驗的 ${S.judged} 次裡，觸發後到 ${S.now} 相對大盤變強的有 ${S.win} 次（${S.judged ? Math.round(S.win / S.judged * 100) : 0}%）。`}</div>`
      + `<div class="tslist" id="tsList">${rows || '<div class="muted" style="padding:8px 0">目前沒有族群觸發。</div>'}</div>`;
    window.App && (window.App._ts = { n: S.list.length, judged: S.judged, win: S.win, up: S.up, rules: [...new Set(S.list.map(x => x.rule))] });
  }
  function tvRender(force) {
    tvRenderSig();
    const el = document.getElementById('todayVerify') || (TV.gid ? tvEl() : null); if (!el) return;
    const show = !!(TV.gid && RLV.on && window.Tape && Tape.count() > 0);
    if (!show) { if (!el.hidden) { el.hidden = true; el.innerHTML = ''; try { const c = window.echarts && echarts.getInstanceByDom(document.getElementById('tvChart')); if (c) c.dispose(); } catch (e) { /* 已拆掉 */ } } return; }
    const now = Date.now(); if ((!force || (window.Tape && Tape.playing)) && now - TV.at < (window.Tape && Tape.playing ? 1000 : 1500)) { if (force) { clearTimeout(TV.tt); TV.tt = setTimeout(() => tvRender(true), 1100); } return; } TV.at = now;
    if (!D.groups_detail) { load('groups_detail').then(() => tvRender(true)).catch(() => {}); return; }
    const r = tvCalc(TV.gid); if (!r) return;
    TV.last = TV.gid;
    const det = D.groups_detail;
    const tagColor = (n) => (n === '開高走低' || n === '衝高回落' || n === '一路走低') ? CH.down : (n === '開低走高' || n === '探底回升' || n === '一路走高') ? CH.up : CH.ink3;
    const rel = r.chain ? Object.keys(det).filter(k => !isAutoBucket(k) && k !== TV.gid && ((rotGroupMeta[k] || {}).chain || L.gchain[k] || '') === r.chain).sort((a, b) => (L.gidx[a] || 0) - (L.gidx[b] || 0)).slice(0, 8) : [];
    const f = r.flow, fr = (x) => `<button type="button" class="tvfr" data-g="${x.gid}"><span>${fmt.esc(x.name)}</span><b style="color:${upDown(x.d)}">${tvP(x.d)}pp</b></button>`;
    el.hidden = false;
    { const mob = window.matchMedia && matchMedia('(max-width:640px)').matches; if (mob) { el.style.setProperty('background', 'var(--panel)', 'important'); el.style.setProperty('backdrop-filter', 'none', 'important'); } else { el.style.removeProperty('background'); el.style.removeProperty('backdrop-filter'); } }
    el.dataset.gid = TV.gid; el.dataset.pat = r.pat ? r.pat.name : '';
    try { const oc = window.echarts && echarts.getInstanceByDom(document.getElementById('tvChart')); if (oc) { oc.dispatchAction({ type: 'hideTip' }); oc.dispose(); } } catch (e) { /* 還沒有舊圖 */ }   // 整塊 innerHTML 換掉之前先拆舊圖，提示框才不會留在 body
    el.innerHTML = `<div class="tvhead"><h3 style="margin:0">${fmt.esc(r.name)} <small>今日走勢驗證</small> <button class="howbtn pop" data-how="tverify" data-ttl="今日走勢驗證" type="button" aria-label="今日走勢驗證怎麼看">?</button></h3>`
      + (r.pat ? `<span class="tvtag" style="color:${tagColor(r.pat.name)};font-weight:700" id="tvPat">${r.pat.name}</span>` : '')
      + `<span style="flex:1"></span><button type="button" class="btn small tvx" aria-label="關閉">✕</button></div>`
      + (rel.length ? `<div class="tvrel"><small class="muted">相關族群</small>${rel.map(k => `<button type="button" class="btn small" data-g="${k}">${fmt.esc((det[k].group_name) || L.gname[k] || k)}</button>`).join('')}</div>` : '')
      + `<div class="tvgrid"><div class="tvmain"><div class="tvconc" id="tvConc">${tvSentence(r)}</div><div id="tvChart" class="chart"></div>`
      + `<div class="tvlist" id="tvList"><div class="tvlisthead"><span>全部成分股 ${r.stocks.length} 檔</span><span>占族群資金</span><span>價格線＋每 5 分鐘新增成交值</span><span style="text-align:right">相對昨收</span></div>`
      + r.stocks.map(x => `<div class="tvrow" data-code="${x.code}"><a class="tvnm" href="#stock/${x.code}" title="${fmt.esc(x.name)} ${x.code}">${fmt.esc(x.name)}<small>${x.code}</small></a>`
        + `<span class="tvsh"><i style="width:${Math.max(2, Math.min(100, x.share)).toFixed(0)}%;max-width:42px"></i>${x.share.toFixed(0)}%</span>${tvSpark(x)}`
        + `<span class="tvchg" style="color:${upDown(x.chg)}">${x.chg != null ? tvF(x.chg) : '—'}</span></div>`).join('') + `</div></div>`
      + `<div class="tvflow" id="tvFlow"><h4>資金去向</h4><div class="tvfs"><b style="color:${upDown(f.d)}">${r.name} 資金占比 ${f.s0.toFixed(2)}% → ${f.s1.toFixed(2)}%（${tvP(f.d)}pp）</b></div>`
      + `<div class="tvfl"><small>同時段全市場流入最多</small>${f.up5.map(fr).join('')}</div><div class="tvfl"><small>同時段全市場流出最多</small>${f.dn5.map(fr).join('')}</div>`
      + (f.related.length ? `<div class="tvfl"><small>相關族群（同產業鏈）</small>${f.related.map(fr).join('')}</div>` : '') + `</div></div>`;
    if (r.times.length >= 2) {
      const n = r.times.length, mk = (i, nm) => ({ name: nm, coord: [i, r.rel[i]], value: r.rel[i] });
      const hiI = r.pat ? r.pat.hiI : 0, loI = r.pat ? r.pat.loI : 0;
      chart('tvChart', {
        grid: { left: 44, right: 50, top: 22, bottom: 24 },
        tooltip: { ...tip, trigger: 'axis' },
        legend: { show: false },
        xAxis: { ...axisStyle, type: 'category', data: r.times, boundaryGap: false, axisLabel: { color: CH.ink3, fontSize: 12, hideOverlap: true } },
        yAxis: [{ ...axisStyle, type: 'value', scale: true, axisLabel: { color: CH.ink3, fontSize: 12, formatter: (v) => v.toFixed(1) + '%' } },
          { ...axisStyle, type: 'value', scale: true, splitLine: { show: false }, axisLabel: { color: '#B87A1E', fontSize: 12, formatter: (v) => v.toFixed(2) + '%' } }],
        series: [
          { name: '走勢（相對大盤）', type: 'line', data: r.rel.map(v => +v.toFixed(3)), showSymbol: false, smooth: false, lineStyle: { width: 2.4, color: CH.cyan }, itemStyle: { color: CH.cyan },
            markLine: { silent: true, symbol: 'none', lineStyle: { color: hexA(CH.ink3, .6) }, label: { show: false }, data: [{ yAxis: 0 }] },
            markPoint: { symbolSize: 40, label: { fontSize: 11, color: '#fff', formatter: (q) => q.name }, data: [mk(0, '開'), mk(hiI, '高'), mk(loI, '低'), mk(n - 1, '現')] } },
          { name: '資金占比', type: 'line', yAxisIndex: 1, data: r.share.map(v => +v.toFixed(3)), showSymbol: false, lineStyle: { width: 2, color: '#E8A33D', type: 'dashed' }, itemStyle: { color: '#E8A33D' } },
        ],
      });
    }
    window.App && (window.App._tv = { gid: TV.gid, pat: r.pat && r.pat.name, rows: r.stocks.length, total: r.stocks.length, times: r.times.length, cur: r.times[r.times.length - 1] });
  }
  if (window.Tape) { Tape.on('cur', () => tvRender(true)); Tape.on('data', () => tvRender(false)); setInterval(() => tvRender(false), 5000); }

  // 熱力圖的 option 與資料（放大罩與原圖共用，才不會兩邊畫出不一樣的東西）
  /* ★ 2026-09-24 熱力圖 v2（規格 §3.1）：顏色口徑不變（資金流向 pp；沒有資金流向的族群沿用
     舊的退路 —— 用漲跌幅 ÷3 換算到同一把尺上，等於舊版 `chgColor(chg, 3)` 的飽和點），
     只是從連續透明度換成 7 格離散色階。方塊上兩行：名稱 ＋「資金 +0.8pp」——
     顏色講的是資金，第二行就該是資金；漲跌移到提示框第一列（不是刪掉）。*/
  let heatFocus = null;
  /* 第二行寫「顏色是依什麼上的色」：有資金流向就寫資金；沒有的族群（新板塊還沒累積到 20 日）顏色是用漲跌幅換算的，
     這時第二行老實寫「漲跌 +9.9%」—— 以前寫「資金 —」卻塗成大紅，看的人會以為是資金大量流入。*/
  /* ★ 2026-10-30（Andy：「總覽的資訊為何和熱力圖對不上」）：整張圖只用一種指標，不再「有資金流向的寫資金、沒有的寫漲跌」混著寫。
     預設＝漲跌幅，跟熱力圖頁「整個台股一次看」同一把尺同一個數字；右上「顏色：漲跌幅｜資金流向」可切成 5 日 vs 20 日資金流向（pp），
     切過去之後整張一致，沒有資金流向的族群寫「資金 —」、塗無資料灰，不再偷偷改用漲跌上色。偏好記在 tw.heatMode。 */
  let heatMode = hmLS('tw.heatMode', 'chg') === 'flow' ? 'flow' : 'chg';
  const heatVal = (d) => (!d || !d.gid ? '' : heatMode === 'flow'
    ? (d.rot != null ? '資金 ' + (d.rot > 0 ? '+' : '') + d.rot.toFixed(1) + 'pp' : '資金 —')
    : (d.chg != null ? fmt.pct(d.chg) : '—'));
  function heatOption(gt, rot, chain, big, focus, mode) {
    mode = mode || heatMode;
    const rotMap = {}; (rot || []).forEach(r => { rotMap[r.group_id] = r.rotation; });
    const chains = {}; gt.forEach(g => { const c = g.chain || 'industry'; (chains[c] = chains[c] || []).push(g); });
    const mk = (g) => {
      const rv = rotMap[g.group_id];
      const bin = mode === 'flow' ? hmBin(rv, 'flow') : hmBin(g.chg_pct, 'chg');
      return { name: g.group_name, value: g.turnover, gid: g.group_id, chg: g.chg_pct, chain: chainLabel(g.chain || 'industry'),
        rot: rv, share: g.turnover_share, ...hmItem(bin, mode, focus) };
    };
    const inChain = chain && chains[chain] ? chains[chain] : null;
    // 產業鏈節點自己的底色：子方塊全部小於 visibleMin 時，畫面上看到的就是它 —— 給「無資料」灰，
    // 不給的話 ECharts 會拿預設色盤塗一塊紫色，看起來像是某一級色階
    const data = inChain ? inChain.map(mk)
      : Object.keys(chains).map(cid => ({ name: chainLabel(cid), cid, itemStyle: { color: CH.hmNa }, children: chains[cid].map(mk) }));
    const HS = hmSeries(!inChain, big ? 26 : 22);
    return { chains, inChain, option: {
      tooltip: { ...hmTipOpt(), formatter: p => {
        const d = p.data || {};
        if (!d.gid) return hmTip(p.name, '', [], '');
        const fb = hmBin(d.rot, 'flow');
        return hmTip(p.name, d.chain, [
          { k: '漲跌幅', v: fmt.pct(d.chg, 2), c: upDown(d.chg), dot: hmColor(hmBin(d.chg, 'chg'), 'chg') },
          { k: '成交值', v: `${fmt.yi(p.value)}（${fmt.n(d.share, 1)}%）` },
          { k: '資金流向', v: d.rot != null ? (d.rot > 0 ? '流入 +' : '流出 ') + d.rot.toFixed(2) + ' pp' : '—（還沒累積到 20 日）',
            c: upDown(d.rot), dot: hmColor(fb, 'flow') },
        ], '');
      } },
      series: [{ type: 'treemap', roam: false, nodeClick: false, breadcrumb: { show: false },
        width: '100%', height: '100%', top: 0, left: 0, visibleMin: inChain ? (big ? 5 : 20) : (big ? 40 : 120),
        ...HS, label: { ...HS.label, formatter: () => '' },
        data }] } };
  }

  /* 單選下拉（.rotdd 外觀）：熱門題材的「題材：全部 ▾」與資金熱力圖的「產業鏈：全部 ▾」共用。
     ★ 2026-09-26 Andy：「這邊改成清單，跟下面熱門題材一樣」—— 資金熱力圖上方那排產業鏈晶片
       （全部、半導體 37.0%、AI 伺服器 31.5%…）折成兩行，把圖往下擠；換成下拉之後只佔標題列的一格。
       所以這裡不是另寫一套樣式，是把熱門題材原本那段抽出來，兩張卡呼叫同一支：
         · 外觀全吃 .rotdd（index.html 那一套：深淺主題的選項底色、11px 字級下限、390px 面板不出界）；
         · 互動一樣：按鈕開合、點外面關（dismissable）、Esc 關並把焦點還給按鈕、選完自己收起來。
     cfg：id／key（選項上的 data-<key>）／st（放 open 的物件，重畫之後還記得開著沒）／label（按鈕前綴）／
          curText／title／aria／opts:[{v,text,em,on}]／onPick(v)／align:'right'（在標題列右側時面板往左長，
          才不會戳出卡片）／tail（接在下拉後面的 HTML，例如資料日期）。*/
  function ddSingle(ctl, cfg) {
    const st = cfg.st || {};
    const k = cfg.key;
    ctl.innerHTML = `<div class="rotdd${st.open ? ' open' : ''}" id="${cfg.id}">
          <button type="button" class="ddbtn" aria-haspopup="listbox" aria-expanded="${!!st.open}"
            title="${fmt.esc(cfg.title || '')}">${cfg.label}<b>${fmt.esc(cfg.curText)}</b><i aria-hidden="true">▾</i></button>
          <div class="ddpanel" role="listbox" aria-label="${fmt.esc(cfg.aria || '')}"${st.open ? '' : ' hidden'}>
            <div class="ddlist" style="max-height:340px">
            ${cfg.opts.map(o => `<button type="button" role="option" class="ddopt${o.on ? ' on' : ''}" data-${k}="${fmt.esc(o.v)}"
                aria-selected="${!!o.on}">${fmt.esc(o.text)}${o.em != null ? `<em>${fmt.esc(o.em)}</em>` : ''}</button>`).join('')}
            </div></div></div>${cfg.tail || ''}`;
    const dd = ctl.querySelector('.rotdd'), btn = dd.querySelector('.ddbtn'), pan = dd.querySelector('.ddpanel');
    /* 面板預設往右長（.rotdd 的 left:0）。資金熱力圖那顆在標題列左側、390px 時按鈕右緣已經在 286px，
       面板 210px 寬往右長就會貼到螢幕邊（實測右緣 384 / 390）—— 打開那一刻量一次，超出就改往左長。*/
    const fit = () => {
      if (cfg.align === 'right' || pan.hidden) return;
      pan.style.left = ''; pan.style.right = '';
      if (pan.getBoundingClientRect().right > document.documentElement.clientWidth - 8) { pan.style.left = 'auto'; pan.style.right = '0'; }
    };
    const setOpen = (on) => { st.open = on; pan.hidden = !on; dd.classList.toggle('open', on); btn.setAttribute('aria-expanded', String(on)); fit(); };
    btn.onclick = (ev) => { ev.stopPropagation(); setOpen(pan.hidden); if (!pan.hidden) dismissable(pan, () => setOpen(false), { also: [dd] }); };
    /* Esc 只在「清單開著」時由這裡吃掉（關清單、焦點還給按鈕）。
       ★ 2026-09-26：以前不管開沒開都 stopPropagation —— 放大視窗裡關完清單、焦點停在按鈕上，
       再按 Esc 永遠到不了 openZoom 的監聽，放大視窗就關不掉（驗收「總覽修正0926b」抓到的）。
       清單已經收著時讓 Esc 照常往上傳：放大視窗、其他就地面板照各自的規則關。*/
    dd.onkeydown = (ev) => { if (ev.key === 'Escape' && !pan.hidden) { ev.stopPropagation(); setOpen(false); btn.focus(); } };
    $$('.ddopt', pan).forEach(o => o.onclick = () => { st.open = false; cfg.onPick(o.dataset[k]); });
    if (cfg.align === 'right') { pan.style.left = 'auto'; pan.style.right = '0'; }
    return dd;
  }

  /* 資金熱力圖的產業鏈篩選：選項照成交值由大到小，每一項帶「佔全市場成交值 %」（跟以前晶片上的數字同一個口徑）。
     ★ 2026-09-26：由一排晶片（.chainchips 按鈕）改成 ddSingle 下拉，卡片上那一顆放在標題列左側（#heatCtl，
       站上規矩：篩選放左上角），放大視窗那一顆放在 #zoomChips（標題旁）。選了之後的行為跟點晶片完全一樣：onPick(cid|null)。*/
  const heatDD = {};               // 兩顆產業鏈下拉各自的開合狀態（卡片上 heatDD／放大視窗 heatZoomDD）
  function heatChips(chains, box, cur, onPick, id) {
    if (!box) return;
    const order = Object.keys(chains).sort((a, b) =>
      chains[b].reduce((s, g) => s + g.turnover, 0) - chains[a].reduce((s, g) => s + g.turnover, 0));
    const st = heatDD[id] = heatDD[id] || { open: false };
    ddSingle(box, { id, key: 'c', st, label: '產業鏈：', aria: '產業鏈',
      title: '只看這條產業鏈的族群', curText: cur ? chainLabel(cur) : '全部',
      opts: [{ v: '', text: '全部', on: !cur }].concat(order.map(cid => ({ v: cid, text: chainLabel(cid),
        em: fmt.n(chains[cid].reduce((s, g) => s + (g.turnover_share || 0), 0), 1) + '%', on: cur === cid }))),
      onPick: (v) => onPick(v || null) });
  }

  /* ★ 2026-10-19 多圖連動（普查表第 12 項；規格 docs/style_guide.md 第十八節，照 etfpage.js comboLink）：
     總覽「資金熱力圖」與相鄰卡片的「迷你資金輪盤」畫的是同一批族群 ——
       · 滑過熱力圖方塊 → 輪盤同族群亮、其他點與尾巴變淡（highlightClock，跟輪盤自己滑過同一套）
       · 滑過輪盤族群點 → 熱力圖那一塊外框亮（3px --ink）、其他方塊變淡（深 .55／淺 .35＝linkDim）
       · 點擊＝鎖定（ovLinkSel，兩邊同一份），點空白處（卡片外、熱力圖／輪盤的空白）取消；
         熱力圖原本「點方塊進族群頁」改成鎖定後的第二下；輪盤點族群照舊浮出說明框，再點同一顆＝收框並取消鎖定。
     熱力圖的外框與變淡寫在資料項 itemStyle（不改顏色），原始資料留在 el._heatData，每次從原始資料重算，不會疊加。*/
  let ovLinkSel = null;
  const heatHas = (arr, gid) => (arr || []).some(d => d.gid === gid || (d.children && heatHas(d.children, gid)));
  function ovHeatPaint(gid) {
    const el = $('#heat'), c = el && window.echarts && echarts.getInstanceByDom(el);
    if (!c || c.isDisposed() || !el._heatData) return;
    const f = gid && heatHas(el._heatData, gid) ? gid : null;
    if ((el._heatHi || null) === f) return;
    el._heatHi = f; el.dataset.hi = f || '';
    const dim = linkDim();
    const map = (arr) => arr.map(d => (d.children ? { ...d, children: map(d.children) }
      : !f || !d.gid ? d
        : { ...d, itemStyle: { ...d.itemStyle, opacity: d.gid === f ? 1 : Math.min(d.itemStyle && d.itemStyle.opacity != null ? d.itemStyle.opacity : 1, dim),
          borderColor: d.gid === f ? CH.ink : CH.card, borderWidth: d.gid === f ? 3 : 0 } }));
    try { c.setOption({ series: [{ data: map(el._heatData) }] }); } catch (e) { /* 提示框與 dispose 競態 */ }
  }
  // 迷你輪盤亮誰：先試滑過的那一個，不在盤上（盤只畫前 10）就退回鎖定的那一個，都不在就全亮
  function ovClockHi(g) {
    const id = 'rotClockMini';
    if (!(g && highlightClock(g, id)) && !(ovLinkSel && highlightClock(ovLinkSel, id))) highlightClock(null, id);
  }
  function ovLinkSet(g) {
    ovLinkSel = g || null;
    const m = $('#rotClockMini'), h = $('#heat');
    if (m) m.dataset.sel = ovLinkSel || '';
    if (h) h.dataset.sel = ovLinkSel || '';
    ovClockHi(null);
    ovHeatPaint(ovLinkSel);
  }
  function ovHeatBind(c, option) {
    if (!c) return;
    const el = c.getDom();
    el._heatData = option.series[0].data; el._heatHi = null;
    if (el._lkOver) { c.off('mouseover', el._lkOver); c.off('globalout', el._lkOut); }
    // ⚠ 滑過熱力圖只重畫輪盤、不重畫熱力圖自己：treemap 換 data 會重建圖元，立刻觸發 mouseout → 又 mouseover，亮一下就被洗掉
    el._lkOver = (p) => { const g = p.data && p.data.gid; if (g) ovClockHi(g); };
    el._lkOut = () => ovClockHi(null);
    c.on('mouseover', el._lkOver); c.on('globalout', el._lkOut);
    try {
      const zr = c.getZr();
      if (zr._lkBlank) zr.off('click', zr._lkBlank);
      zr._lkBlank = (ev) => { if (!ev.target && ovLinkSel && !linkTap('heat:blank')) ovLinkSet(null); };
      zr.on('click', zr._lkBlank);
    } catch (e) { /* 舊版 zrender */ }
    if (ovLinkSel) { if (heatHas(el._heatData, ovLinkSel)) { el.dataset.sel = ovLinkSel; ovHeatPaint(ovLinkSel); } else ovLinkSet(null); }
    if (!ovHeatBind._doc) {   // 卡片外的空白處也算取消：整頁只掛一次
      ovHeatBind._doc = true;
      document.addEventListener('click', (e) => {
        if (ovLinkSel && document.contains(e.target) && !(e.target.closest && e.target.closest('#heat, #rotClockMini, #ovRotPop, .echarts-tooltip, [role="dialog"]'))) ovLinkSet(null);
      }, true);
    }
  }
  /* 「顏色：漲跌幅｜資金流向」分段開關（全站同款 .seg）。切換整張圖一起換：方塊顏色、第二行字、圖例、提示框的點，圖例聚焦重置。 */
  function heatModeSeg(redraw) {
    const box = $('#heatMode'); if (!box) return;
    box.innerHTML = `<span class="seg tiny" role="group" aria-label="熱力圖顏色依什麼上色">${[['chg', '漲跌幅'], ['flow', '資金流向']].map(([k, l]) =>
      `<button type="button" data-hm="${k}" class="${heatMode === k ? 'on' : ''}" aria-pressed="${heatMode === k}" title="顏色依${l}${k === 'flow' ? '（5 日 vs 20 日成交值佔比，pp）' : '（今日，紅漲綠跌）'}">${l}</button>`).join('')}</span>`;
    $$('button', box).forEach(b => b.onclick = () => {
      if (heatMode === b.dataset.hm) return;
      heatMode = b.dataset.hm; hmLSset('tw.heatMode', heatMode); heatFocus = null; redraw();
    });
  }
  let heatNoRot = 0;               // 還沒有 5 日 vs 20 日資金流向、改用漲跌上色的族群數（給 HOW.heat 讀）
  function renderHeat(gt, rot) {
    if (!gt || !gt.length) return empty('heat');
    // ★ 2026-10-20 熱力圖即時（HL）：盤中把列換成即時版；原本的 gt／rot 留給「切產業鏈」「圖例」重畫用
    const hlView = () => { const o = hlOverlay(gt, { id: 'group_id', to: 'turnover', chg: 'chg_pct', share: 'turnover_share' });
      return { gt: o ? o.rows : gt, rot }; };
    hlReg('heat', () => renderHeat(gt, rot));
    const hv0 = hlView();
    const { chains, inChain, option } = heatOption(hv0.gt, hv0.rot, heatChain, false, heatFocus, heatMode);
    heatModeSeg(() => renderHeat(gt, rot));
    if (heatChain && !chains[heatChain]) heatChain = null;
    heatChips(chains, $('#heatCtl'), heatChain, (c) => { heatChain = c; renderHeat(gt, rot); }, 'heatDD');
    const list = inChain || gt.filter(g => !g.group_id.startsWith('ind_'));
    // 圖例排在連結列前面：先插圖例、再插連結列（兩個都是插在 .zwrap 的正後面，所以後插的在前）
    /* ★ 2026-09-24（Andy：「卡片下方的『其他題材』『族群』這類欄位全部拿掉；卡片上的說明文字全部拿掉」）：
       圖下那排「族群」連結列、圖例前面「N 塊標『漲跌』＝依漲跌上色」那句都拿掉。
       · 族群一樣點得到：點方塊就在原地列出成分股（#heatPanel），面板上有「進族群頁 →」。
       · 「依漲跌上色」的口徑搬進「?」（HOW.heat 最下面那行小字，數字即時算，見 heatNoRot）。*/
    hmLegend('heat', heatMode, heatFocus, (f) => { heatFocus = f; renderHeat(gt, rot); });
    heatNoRot = heatMode !== 'flow' ? 0 : list.filter(g => !(hv0.rot || []).some(r => r.group_id === g.group_id)).length;
    const c = chart('heat', option);
    hmRelabel(c, heatVal);
    wheelZoom($('#heatWrap'), { onZoom: () => { const i = echarts.getInstanceByDom($('#heat')); if (i) i.resize(); } });
    ovHeatBind(c, option);
    if (c) c.off('click').on('click', p => zoomClick($('#heatWrap'), () => {
      if (!p.data) return;
      /* ★ 2026-10-19 多圖連動（普查表第 12 項）：點族群方塊第一下＝鎖定（迷你資金輪盤同族群亮、其他變淡），
         已鎖定的同一塊再點一下才走原本的「進族群頁」。觸控會收到兩次 click，350ms 內同一塊第二下不算（linkTap）。*/
      if (p.data.gid && ovLinkSel !== p.data.gid) { if (!linkTap('heat:' + p.data.gid)) ovLinkSet(p.data.gid); return; }
      if (p.data.gid && linkTap('heat:' + p.data.gid)) return;
      // ★ 2026-10-05 Andy：熱力圖下方的成分股面板「這邊拿掉」→ 點族群方塊不再展開面板（不加回來）；保留 admin-v2 的埋點與族群權限提示
      // ★ 2026-10-08 晚 Andy：「資金熱力圖 點擊後會跳到該產業地圖族群，並將此功能權限進去」→ 點族群方塊直接進族群頁，
      //   走 hmGo：Plus 以上／站主／管理員照跳，訪客與免費會員跳升級卡、網址不動。族群本身被鎖（twGrpBlock）就停在鎖頭提示。
      //   點產業鏈那一層照舊原地切換。手機 ≤640 同一套（這張卡沒有 tileSheet 抽屜）。
      if (p.data.gid) { twT('heat_tile', p.name); if (twGrpBlock(p.data.gid, p.name)) return; hmGo('#industry/group/' + p.data.gid); return; }
      else if (p.data.cid) { heatChain = p.data.cid; renderHeat(gt, rot); }
    }));
    const zb = $('#heatZoom');
    if (zb) zb.onclick = () => openZoom('資金熱力圖', (body, chipBox) => {
      let ch = heatChain;
      const draw = () => {
        const hv = hlView(), r = heatOption(hv.gt, hv.rot, ch, true, heatFocus, heatMode);
        heatChips(r.chains, chipBox, ch, (c2) => { ch = c2; draw(); }, 'heatZoomDD');
        const bc = chart(body, r.option);
        hmRelabel(bc, heatVal);
        if (bc) bc.off('click').on('click', p => {
          if (!p.data) return;
          if (p.data.gid) hmGo('#industry/group/' + p.data.gid);
          else if (p.data.cid) { ch = p.data.cid; draw(); }
        });
      };
      draw();
    });
  }

  /* 輪動階段的四個顏色。
     ★ `color` 是 **getter**，不是寫死的色碼（Andy 2026-09-16：
       「一開始製作是黑色底，很多數據都是白色線條及文字，檢查所有切換回白色 UI 後需要更改的顏色」）。
     以前這裡寫死深色主題的螢光色（#8fb2f2 / #ffb454 / #2ee59d），切到淺色主題之後
     這些字直接印在近白色的面板上 —— 實測對比度只有 1.41～1.57，等於看不見。
     改成讀 `CH`（切主題時 refreshPalette() 會就地改寫它），讀的當下才取值，
     所有既有的 `STAGE[k].color` 不用改就跟著主題走。*/
  /* ★ 2026-10-06（Andy：「好言論改中性」，DECISIONS #333）：`act` 原本是操作短評
     （「最早可以布局」「回檔找買點、不要追高」「先設好停利」「別急著抄底」），公開網站讀起來就是買賣建議。
     改成只描述 RRG 兩個座標（相對強度 RS-Ratio、動能 RS-Momentum）相對大盤的位置；四段名稱是 RRG 標準術語，保留。*/
  /* 輪盤模式：price＝強弱輪動（族群價格相對大盤，預設）／money＝資金輪盤（成交值占比相對自身均值）。不寫進 localStorage，每次進頁預設強弱輪動。 */
  let ROT_MODE = 'price';
  const rotMoney = () => ROT_MODE === 'money' && /^#flow/.test(location.hash || '');
  /* 兩種盤的軸名：x／y 的叫法、提示框用的短詞。tooltip、象限面板、欄名一律從這裡取，不各寫各的。 */
  const rotAx = () => (rotMoney()
    ? { x: '占比水準', xt: '近 5 日占比 ÷ 近 20 日占比（0＝跟自己平常一樣）', xs: '占比水準', y: '動能', yt: '占比水準的 5 日變化（0＝不快不慢）', far: '離圓心遠＝跟自己平常差多' }
    : { x: '相對大盤強弱', xt: '相對大盤強弱（0＝跟大盤一樣）', xs: '強弱', y: '動能', yt: '動能（0＝不快不慢）', far: '離圓心遠＝差大盤多' });
  /* 目前畫哪一份 rrg：資金輪盤用 flow_v3.money_rrg（後端 compute/money_wheel.py），格式與 rrg 相同，所以繪圖／軌跡／回放／象限面板原封不動共用。 */
  const rotRrgOf = (f3) => ((ROT_MODE === 'money' && f3 && f3.money_rrg && (f3.money_rrg.points || []).length) ? f3.money_rrg : (f3 && f3.rrg));
  const STAGE = (() => {
    const raw = {
      improving: { name: '改善', ck: 'cyan', sub: '還是比大盤弱，但動能轉強了', act: '相對強度低於大盤、動能高於大盤' },
      leading: { name: '領先', ck: 'up', sub: '比大盤強，而且還在變強', act: '相對強度與動能都高於大盤' },
      weakening: { name: '轉弱', ck: 'amber', sub: '還是比大盤強，但動能在掉', act: '相對強度仍高、動能轉弱' },
      lagging: { name: '落後', ck: 'down', sub: '比大盤弱，而且還在變弱', act: '相對強度與動能都低於大盤' },
    };
    Object.keys(raw).forEach(k => Object.defineProperty(raw[k], 'color', {
      get() { return CH[raw[k].ck]; }, enumerable: true,
    }));
    /* ★ 2026-10-30 資金輪盤（成交值占比版，可從「強弱輪動」切過去）：四段位置與顏色不變，名稱與一句話換成「資金」的講法。
       只在資金流向頁、而且切到資金輪盤時才換（rotMoney()）；總覽小圖永遠是強弱輪動，所以不能只看模式變數、還要看目前在哪一頁。 */
    const money = {
      improving: { name: '升溫', sub: '占比還低於平常，但在往上', act: '成交值占比低於自身均值、動能向上' },
      leading: { name: '集中', sub: '占比高於平常，而且還在升', act: '成交值占比高於自身均值、動能向上' },
      weakening: { name: '退燒', sub: '占比仍高，但動能轉下', act: '成交值占比仍高於均值、動能轉下' },
      lagging: { name: '冷落', sub: '占比低於平常，而且還在降', act: '成交值占比與動能都低於均值' },
    };
    Object.keys(raw).forEach(k => ['name', 'sub', 'act'].forEach(f => {
      const base = raw[k][f];
      Object.defineProperty(raw[k], f, { get() { return rotMoney() ? money[k][f] : base; }, enumerable: true });
    }));
    return raw;
  })();
  const STAGE_ORDER = ['improving', 'leading', 'weakening', 'lagging'];
  const stageOf = (x, y) => (x >= 100 ? (y >= 100 ? 'leading' : 'weakening') : (y >= 100 ? 'improving' : 'lagging'));

  function rotRows(rrg, back) {
    return (rrg && rrg.points ? rrg.points : []).map(p => {
      const t = p.trail || [];
      const prev = t.length > back ? t[t.length - 1 - back] : null;
      const was = prev ? stageOf(prev[1], prev[2]) : null;
      return {
        gid: p.group_id, name: p.group_name, share: p.share || 0, trail: t,
        rs: p.x, mo: p.y, stage: p.quadrant || stageOf(p.x, p.y),
        was, moved: was && was !== (p.quadrant || stageOf(p.x, p.y)),
        dmo: prev ? p.y - prev[2] : null, drs: prev ? p.x - prev[1] : null,
      };
    }).sort((a, b) => b.share - a.share);
  }

  /* 一列族群：名稱、相對大盤強弱、動能方向、成交值佔比。只有象限展開面板在用。
     ★ 2026-09-24 重排（Andy：「輪動時鐘內的資訊並沒有修正，為何看起來排版還是很糟糕」）：
       舊版是 flex ＋ wrap —— 名稱靠左、箭頭擠到右邊、三個數字各自一塊「放不下就換行」，
       結果同一欄在不同列的 x 不一樣，「佔比 2.2%」還會被折到第三行。
       改成**表格式的格線**（CSS grid，每一列同一組欄寬）：族群名｜強弱｜動能｜佔比｜趨勢。
         · 數字不再每格重寫「強弱／動能／佔比」三個字 —— 欄名寫一次在表頭（.cols），
           一格只剩數字，才塞得進 300px 的面板而且**一律單行**；
         · 數字等寬（tabular-nums ＋ 等寬字）、靠右對齊，位數對得齊；
         · 名稱超長就截斷加「…」，全名在 title（藏起來，不是刪掉）；
         · 換段徽章縮成「←改善」（從哪一段換進來；換進的是哪一段＝面板標題，不必再寫一次），
           完整句子在 title。徽章是換段資訊唯一的出口（#rotMove 已移除），所以是縮短不是拿掉。*/
  const rotSgn = (v, d) => (v >= 0 ? '+' : '') + fmt.n(v, d == null ? 1 : d);
  function rotItem(r, open) {
    const arrow = r.dmo == null ? '<span class="ar fl" title="資料不足">·</span>'
      : r.dmo > 0.15 ? `<span class="ar up" title="${ROT_BOARD_WIN} 個交易日來動能變強（${rotSgn(r.dmo, 2)}）">↑</span>`
        : r.dmo < -0.15 ? `<span class="ar dn" title="${ROT_BOARD_WIN} 個交易日來動能轉弱（${rotSgn(r.dmo, 2)}）">↓</span>`
          : `<span class="ar fl" title="${ROT_BOARD_WIN} 個交易日來動能差不多（${rotSgn(r.dmo, 2)}）">→</span>`;
    const jump = r.moved && r.was && STAGE[r.was]
      ? `<span class="jmp" style="--c:${STAGE[r.was].color}" title="${ROT_BOARD_WIN} 個交易日前在「${STAGE[r.was].name}」，這幾天換進「${STAGE[r.stage].name}」">←${STAGE[r.was].name}</span>` : '';
    const mo = r.mo != null ? rotSgn(r.mo - 100) : '—';
    return `<li data-gid="${r.gid}"${open ? ' class="ison"' : ''}><span class="gc"><span class="tw2" aria-hidden="true">${open ? '▾' : '▸'}</span><span class="g" title="${fmt.esc(r.name)}">${fmt.esc(r.name)}</span>${jump}</span>`
      + `<span class="v" title="${rotAx().x}">${rotSgn(r.rs - 100)}</span>`
      + `<span class="v" title="${rotAx().y}">${mo}</span>`
      + `<span class="v" title="成交值佔比">${fmt.n(r.share, 1)}%</span>${arrow}</li>`;
  }

  /* ================================================================ 輪動階段併進輪動時鐘（Andy 2026-09-23）
     他的原話：「**下方的輪動階段需要與上方的輪動時鐘合併，如圖所示，輪動時鐘四周的四段
     需要有對應顏色 並且點擊後會出現目前該項線的股票強弱 占比，做完後下方的輪動階段即可移除**」，
     截圖用紅線把下方那四顆階段卡一顆一顆連到時鐘的四個象限標籤上。

     為什麼這樣併得起來：那四顆卡片和時鐘的四個象限**本來就是同一件事的兩種畫法** ——
     卡片是「這一段裡有誰」的清單，象限是「這一段在盤面上的哪個方向」。
     分成上下兩塊的代價是使用者要自己把「左上角那一片藍」和「下面第一張藍色卡片」對起來，
     那正是 Andy 說的「逼使用者自己做兩步推論」。

     做法：象限標籤改成**可以點的卡片**（吃 STAGE 的顏色，和卡片、排行、即時晶片同一份色），
     點下去在時鐘正下方展開那一段的族群清單（強弱／動能／佔比），再點一次收起來。
     顏色一律讀 `STAGE[k].color`（那是 getter，切淺色主題會自己換），**不在這裡另寫一套色碼**。*/
  let rotStageOpen = '';           // 目前展開哪一段（''＝都沒開）；同時只開一段

  /* 象限卡與展開面板共用的**同一份**名單。三件事一次套齊，順序不能換：
       ① 共用篩選（rotPickSet）—— 時鐘上只剩 3 個族群時，象限卡不可以還寫 12
       ② 「看哪一天」（rotFrame）—— 刷回 10 天前，階段要用那一天的座標重算
       ③ 盤中即時（RLV）—— 開著即時就用續算出來的那一點，和時鐘上的點同一個口徑
     ②③ 互斥（拖時間軸本來就會退出即時），所以這裡也只會套到其中一個。*/
  function rotStageAll() {
    const rows = rotRows(rotRrgOf(rotF3), ROT_BOARD_WIN);
    const pick = rotPickSet();
    const frame = Math.max(0, +rotFrame || 0);
    const liveOn = !!(RLV.on && !RLV.err && frame === 0 && Object.keys(RLV.pt).length);
    return rows.filter(r => !pick.size || pick.has(r.gid)).map(r => {
      if (liveOn) {
        const v = RLV.pt[r.gid];
        // 沒抓到報價的族群維持盤後位置（和時鐘上那些「沒有箭頭的點」一致，不要自己編一個數字）
        /* ★ 2026-09-24 修：rs／mo 原本讀 `v.fx／v.fy`（持平基準），那是**整天不會動的常數** ——
           持平基準＝把族群報酬代成大盤報酬，①式的 (1+ret)/(1+mkt) 恆等於 1，跟報價無關。
           結果即時模式下象限面板的「強弱／動能」一整天都不會變，而且和 `stage`（用現在那一點算的）
           對不起來：可能出現「列在領先、強弱卻是 −0.2」。改讀現在那一點，和時鐘上畫的點同一個口徑。*/
        if (v) return { ...r, stage: v.stage, rs: v.x, mo: v.y, was: STAGE[v.stage0] ? v.stage0 : null, moved: v.stage0 !== v.stage, isLive: true };
        return r;
      }
      if (frame > 0) {
        const w = rotAtFrame(r.trail || [], frame);
        if (w) return { ...r, rs: w[1], mo: w[2], stage: stageOf(w[1], w[2]), was: null, moved: false };
      }
      return r;
    });
  }
  const rotStageCounts = () => {
    const c = {};
    rotStageAll().forEach(r => { c[r.stage] = (c[r.stage] || 0) + 1; });
    return c;
  };

  /* 四顆象限卡。位置用「極座標算回像素」而不是貼在容器四角 ——
     貼四角的話它們會撞到左右兩欄的族群名標籤（layoutRotLabels 把名字排在容器兩側），
     而象限中線（45°/135°/225°/315°）上的那個位置，本來就是 ECharts 原本畫象限標籤的地方，
     所以換成卡片之後**版面的佔用完全沒變**，`_preview.py` 的重疊風險也沒變大。
     ★ ECharts 原本那組 axisLabel 會被關掉（見 axisLabel.show），不然同一個名字會出現兩次。*/
  /* ★ 2026-09-24 夜（Andy：「足跡輪盤再放大一點，大到剛好離卡片邊緣留一點距離」
       ＋「領先／改善／落後／轉弱四張字卡要放在雷達圓圈邊緣外一點，不要壓在圓內」）。
     以前盤的半徑固定是 min(寬,高)/2 × 84%、四張象限卡的中心放在 1.02 倍半徑 —— 卡片有一大半壓在盤裡。
     桌機改成：
       · 半徑 ＝ min(寬,高)/2 − 14px（離容器邊留 14px）
       · 象限卡沿 45° 對角線往外推，推到「卡片最靠圓心的那個角」離盤緣 ≥ 6px 為止（ROT_CHIP_W×H 是量過的卡片外框）
       · 容器太窄、卡片會被推出容器時，半徑一次縮 4px 再算，直到卡片放得進容器（例如象限面板打開、時鐘變窄）
     手機（≤820px）照舊 84%＋卡片壓在盤緣（Andy：手機先暫停）；總覽小時鐘 66%。
     盤的半徑、名字排版的障礙物、掃描光束、水波、腳印間距全部讀這一支，所以永遠對得上。*/
  const ROT_MINI_PAD = 18, ROT_PAD = 14, ROT_CHIP_W = 104, ROT_CHIP_H = 34, ROT_CHIP_GAP = 6;
  const ROT_ANG = { leading: 45, improving: 135, lagging: 225, weakening: 315 };
  const rotChipD = (R) => {                            // 象限卡中心離圓心多遠（沿 45°）
    const hw = ROT_CHIP_W / 2, hh = ROT_CHIP_H / 2;
    let D = R;
    for (; D < R + 240; D += 1) {
      const c = D * Math.SQRT1_2;
      if (Math.hypot(Math.max(0, c - hw), Math.max(0, c - hh)) >= R + ROT_CHIP_GAP) break;
    }
    return D;
  };
  // 圓心的縱向位置：只有手機的總覽小盤偏下 2%（留給上緣的象限名），其餘都在正中
  const rotCy = (compact) => (compact && !rotDesk() ? .52 : .5);
  function rotGeo(W, H, compact) {
    const m = Math.min(W, H) / 2;
    /* ★ 2026-09-25（Andy：總覽「足跡輪盤」小卡的輪盤再大一點，填滿卡寬、離邊留一點距離）：
       桌機的總覽小盤改成「離容器邊 ROT_MINI_PAD」，圓心也回到正中（手機照舊 66%＋圓心 52%）。
       四個象限名是 ECharts 的角度軸標籤，落在 45° 對角線上 —— 對角線方向離容器角落還有約 0.3 × 半徑的空間，
       所以盤放大到快貼邊也不會把名字擠出畫布（1440 實測：半徑 97 → 約 150px）。*/
    if (compact) {
      if (rotDesk()) { const R = Math.max(40, m - ROT_MINI_PAD); return { R, D: R * 1.02 }; }
      return { R: 0.66 * m, D: 0.66 * m * 1.02 };
    }
    if (!rotDesk()) return { R: 0.84 * m, D: 0.84 * m * 1.02 };
    let R = Math.max(40, m - ROT_PAD), D = rotChipD(R);
    while (R > 80 && (D * Math.SQRT1_2 + ROT_CHIP_W / 2 > W / 2 - 2 || D * Math.SQRT1_2 + ROT_CHIP_H / 2 > H / 2 - 2)) { R -= 4; D = rotChipD(R); }
    return { R, D };
  }
  function rotQuadChips(el) {
    if (!el) return;
    let host = el.querySelector('.rotquads');
    if (!host) { host = document.createElement('div'); host.className = 'rotquads'; el.appendChild(host); }
    const W = el.clientWidth, H = el.clientHeight;
    if (!W || !H) { host.innerHTML = ''; return; }
    // 和 polar 的設定一致（rotGeo）：半徑與象限卡的距離都從同一支算
    const G = rotGeo(W, H, false), cx = W / 2, cy = H / 2;
    const ANG = ROT_ANG;
    const cnt = rotStageCounts();
    /* v2 第 5 批（規格 §3.2-4）：「本週新進」—— 最近 5 個交易日換進這一段的族群數，
       寫成 `領先 9 +2`（+2 是 12px --ink-3）。回放到過去那一天時沒有「換段」可言（moved 一律 false），就不寫。
       ⚠ 放在 <em> 後面的 <i>：驗收讀的是 firstChild（名字）與第一個 <em>（數字），兩個都不受影響。*/
    const nw = {};
    rotStageAll().forEach(r => { if (r.moved) nw[r.stage] = (nw[r.stage] || 0) + 1; });
    host.innerHTML = STAGE_ORDER.map(k => {
      const a = ANG[k] * Math.PI / 180;
      const x = cx + Math.cos(a) * G.D, y = cy - Math.sin(a) * G.D;
      const on = rotStageOpen === k;
      return `<button type="button" class="rq${on ? ' on' : ''}" data-k="${k}" aria-expanded="${on ? 'true' : 'false'}"
        style="--c:${STAGE[k].color};left:${x.toFixed(1)}px;top:${y.toFixed(1)}px"
        title="${fmt.esc(STAGE[k].sub)}；${fmt.esc(STAGE[k].act)}。${nw[k] ? `近 5 個交易日新進 ${nw[k]} 個族群。` : ''}"
        >${STAGE[k].name}<em>${cnt[k] || 0}</em>${nw[k] ? `<i class="nw">+${nw[k]}</i>` : ''}</button>`;
    }).join('');
    $$('.rq', host).forEach(b => b.onclick = (ev) => { ev.stopPropagation(); rotStageToggle(b.dataset.k); });
    /* 2026-10-08（Andy：「當點擊後 再次點擊背景會恢復預設」）：開著某一段時，點輪盤空白處（ECharts 沒點到任何點）＝收起那一段、回到全部。
       點到族群點時 ECharts 有 target，不清。 */
    try {
      const c = window.echarts && echarts.getInstanceByDom(el);
      if (c && !el._rotBgClr && document.documentElement.classList.contains('m4')) { el._rotBgClr = true;   // 桌機守門：只限手機 v2（桌機行為不變）
        c.getZr().on('click', (ev) => { if (!ev.target && rotStageOpen) rotStageToggle(rotStageOpen); }); }
    } catch (e) { /* 圖還沒建好：下一次排版再掛 */ }
  }

  /* 點象限：同時只展開一段（點另一段就換過去、點自己就收起來）。
     只改卡片的 class，**不重畫整張時鐘** —— 重畫會把還在跑的補間動畫從頭開始。

     ★ 2026-09-23（D2）：面板搬到時鐘**右邊**之後多了一件事要做。
       面板一開，`.rotstagerow` 就從「時鐘吃滿整欄」變成「時鐘 ＋ 300px 面板」，
       時鐘的容器寬度因此縮水。ECharts 那張圖有 ResizeObserver 會自己重畫，
       但**四顆象限卡是 HTML、位置是從 `el.clientWidth/clientHeight` 算出來的**
       （`rotQuadChips`），沒有人叫它就會停在舊寬度算出來的座標上 ——
       畫面上看到的是「四個象限名飄到盤外、其中兩個被卡片邊緣切掉」。
       `renderRotClock` 裡的 `relayout()` 已經處理過同一件事（它也重排族群名標籤），
       所以這裡直接借用容器上掛著的那一支，不要另外寫第二套。
       用 `requestAnimationFrame` 是因為 `box.hidden = false` 之後要等瀏覽器
       重排完一幀，`clientWidth` 才是新的值。*/
  function rotStageToggle(k) {
    rotStageOpen = rotStageOpen === k ? '' : k;
    // 側欄同時只開一塊（2026-09-24 夜）：開象限就把成分股面板收掉
    if (rotStageOpen) { const rp = $('#rankPanel'); if (rp && !rp.hidden && drillActive()) drillClose(); }
    rotQuadSync();
    renderStagePanel();
    rotSideChanged();
    if (rotStageOpen) rotStageReveal();
  }
  /* ★ 2026-09-25（批次30 收尾）：≤1100px 單欄時，側欄掛在排行那一格、排在輪盤**下面**。
     1000×1000 實測：點「改善」之後面板的上緣在 y≈1070，整塊落在畫面外 —— 使用者按下去只看到徽章變色，
     以為什麼都沒發生。所以只有在「面板整塊（幾乎）都在畫面下緣之外」時才捲，捲到剛好看得到（nearest），
     面板已經有一部分在畫面上（桌機兩欄時它就在輪盤右邊）一律不動 —— 2026-09-18 踩過「一捲就把剛點的圖捲走」。*/
  function rotStageReveal() {
    requestAnimationFrame(() => {
      const b = $('#stagePanel'); if (!b || b.hidden) return;
      const r = b.getBoundingClientRect();
      if (r.height && r.top > window.innerHeight - 60) b.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  }
  function rotQuadSync() {
    $$('#rotClock .rotquads .rq').forEach(b => {
      const on = b.dataset.k === rotStageOpen;
      b.classList.toggle('on', on); b.setAttribute('aria-expanded', on ? 'true' : 'false');
    });
  }
  // 輪盤旁邊的側欄開合之後，時鐘變窄／變寬：等瀏覽器排完一幀再 resize ＋ 重排名字與象限卡
  function rotSideChanged() {
    requestAnimationFrame(() => {
      const el = $('#rotClock'); if (!el) return;
      try {
        const c = window.echarts && echarts.getInstanceByDom(el);
        if (c) c.resize();
      } catch (e) { /* 圖還沒建好就算了 */ }
      const f = el._rotRelayout;
      if (f) f(); else rotQuadChips(el);
    });
  }

  /* 展開面板。
     ★ 2026-09-23（Andy：「我點選領先，底下資訊是顯示在旁邊的」，紅框標的是時鐘右側那塊空白）：
       從「時鐘正下方」搬到**時鐘右邊**（`.rotstagerow` 的第二欄）。
       那塊空白本來就是時鐘畫不到的地方 —— 盤是圓的、欄是長方形的，
       所以面板放在那裡等於把一塊一直閒置的版面用起來，卡片也不會因此變高。
     · 仍然**不做浮層**：浮層會蓋住點與軌跡。
     · 仍然**不會蓋到「族群資金排行」**：它在 `.g21` 的第二欄，是另一個格子，
       面板只佔時鐘那一欄的右半邊（300px），排行那一欄一個像素都沒有被吃掉。
     · 窄畫面（≤1100px）`.rotstagerow` 退回單欄，面板掉到時鐘下面 —— 300px 的面板
       和一張讀得出來的時鐘在 800px 裡放不下，那是合理的退讓（CSS 在 index.html）。*/
  /* 象限族群表的列（2026-09-25 合併：象限面板與成分股面板共用同一張表）。
     openGid＝就地展開的那一列，在它正下方插一列成分股小表（memHtml）。*/
  function rotQuadRows(list, onW, openGid, memHtml) {
    if (!list.length) return '<li class="none">這一段沒有族群</li>';
    return `<li class="cols" aria-hidden="true"><span>族群</span><span title="${rotAx().xt}">${rotAx().xs}</span><span title="${rotAx().yt}">動能</span><span title="成交值佔全市場">佔比</span><span title="最近 ${ROT_BOARD_WIN} 個交易日動能往哪走">趨勢</span></li>`
      + list.map(r => {
        const on = r.gid === openGid;
        let h = rotItem(r, on);
        if (onW.size && !onW.has(r.gid)) h = h.replace('<li ', '<li data-off="1" title="成交值不在前 16 名，沒有畫在盤上" ');
        return h + (on && memHtml ? memHtml : '');
      }).join('');
  }
  function renderStagePanel() {
    const box = $('#stagePanel'); if (!box) return;
    const k = rotStageOpen;
    if (!k || !STAGE[k]) { box.hidden = true; box.innerHTML = ''; return; }
    const s = STAGE[k];
    const list = rotStageAll().filter(r => r.stage === k);
    const live = list.some(r => r.isLive);
    box.hidden = false;
    box.dataset.k = k;
    /* ★ 2026-09-24 夜（審查 R2 #23：「轉弱 7」但轉弱象限一顆點都沒有）：徽章與面板算的是全部族群，
       盤上只畫成交值前 16 名。徽章數字不改（它回答「這一段有幾個族群」），面板裡把「盤上有幾個」寫出來，
       不在盤上的那幾列調淡並在 title 講明 —— 使用者就不會以為點不見了。*/
    const el0 = $('#rotClock');
    const onW = new Set(((el0 && el0._rotHov && el0._rotHov.top) || []).filter(r => !r.isStock).map(r => r.gid));
    const nOn = list.filter(r => onW.has(r.gid)).length;
    /* ★ 2026-09-24：「收起 ✕」拿掉（Andy：「不需要"收起"選項，點擊背景即可消除」）。
       關閉的入口：點面板以外的地方、按 Esc、或再點一次同一顆象限卡。
       點**另一顆**象限卡＝換一段（面板重畫，dismissable 會認得出「這不是點外面」）。
       ignore #rankPanel：從這裡點族群會在排行下面展開成分股，在那裡點個股畫到時鐘上是同一串動作，不該把這裡關掉。*/
    box.innerHTML = `<div class="ph"><i style="background:${s.color}"></i>
        <b style="color:${s.color}">${s.name}</b><span class="n">${list.length} 個族群${onW.size ? `（盤上 ${nOn}）` : ''}</span>
        <span class="muted">${s.sub}　·　<em>${s.act}</em></span></div>
      <div class="sd muted" title="點族群＝在「族群資金排行」下面展開成分股；點面板外面或按 Esc 關閉">依成交值佔比排序</div>
      <ul class="ms">${rotQuadRows(list, onW, null)}</ul>`;
    dismissable(box, () => { if (rotStageOpen) rotStageToggle(rotStageOpen); }, { ignore: ['#rankPanel'] });
    /* 展開成分股走**既有**那條路（`drillOpen` → `#rankPanel`），和即時那排 `rlvchip`、
       排行長條、族群下拉完全一樣 —— 全站只有一套「點族群展開成分股」的邏輯。*/
    $$('li[data-gid]', box).forEach(li => li.onclick = () => {
      const gid = li.dataset.gid;
      const r = list.find(z => z.gid === gid);
      drillOpen(gid, (r && r.name) || L.gname[gid] || gid,
        r ? `${s.name}　·　強弱 ${r.rs >= 100 ? '+' : ''}${fmt.n(r.rs - 100, 1)}　動能 ${r.mo >= 100 ? '+' : ''}${fmt.n(r.mo - 100, 1)}　佔比 ${fmt.n(r.share, 1)}%` : '',
        'rankPanel');
    });
  }

  /* ================================================================ 盤中即時輪動時鐘（RLV）
     Andy 2026-09-22：「輪動時鐘理論上也有辦法與資金分流樹做到即時對吧？
     **有成交價以及數量，就可以透過這方式計算每個族群的方向**，幫我也做一個即時功能像是圖一那樣。」
     「圖一」＝資金分流樹（桑基圖）那顆「即時」鈕，所以這裡刻意**照抄那一套操作習慣**：
     同一顆 `.pb.livebtn`、按下去切換、再按退回盤後、每分鐘一輪、拖時間軸就自動退出（互斥）。

     ── 這張圖在即時模式下回答的問題（一句話，畫面上也寫著）──
       **「今天盤中到現在，錢正在把哪個族群往前推、哪個往後拉？」**
       答案是那條「上一個收盤 → 現在」的線，而它**刻意畫成兩段**（見下面「持平基準」那一段）：
         灰虛線＝慣性（就算平盤也會走到那裡）　／　亮色箭頭＝今天的錢真正推出來的。

     ── 續算公式（後端 `pipeline/compute/rrg.py` 已經把 `live_state` 備好了）──
       ① rs_new   = rs_last × (1 + 族群今日報酬) ÷ (1 + 大盤今日報酬)
          rs 的定義就是「族群指數 ÷ 大盤指數」，多一天只是再乘一天的相對報酬，
          所以這一步**是精確的，不是近似**。
       ② α = 2 / (rs_smooth + 1)；rs_s_new = α×rs_new + (1−α)×rs_s_last     ← EMA 的遞迴式
       ③ x_new = 100 + 100 × ( rs_s_new ÷ mean(rs_s_tail 末 rs_base−1 筆 ＋ rs_s_new) − 1 )
          y_new = 100 + 100 × ( x_new ÷ x_{−mom_roc} − 1 )                  ← x_{−mom_roc} 取自 trail
     ★ 三個參數一律從 `live_params` 讀，**不准在這支 JS 裡寫死** ——
       `KInd` 與 `indicators.py` 就踩過「兩邊各寫一套、之後悄悄分岔」那個坑。

     ── 位移很小是事實，不准放大；而且位移裡有一半不是「今天的錢」 ──
       三組實測（2026-09-22，拿這一份 `live_state` 餵不同的假報價量的）：
         · 每一檔都 0%（族群報酬＝大盤報酬）→ 點**照樣會走**：中位 0.59 點、最大 1.42 點（18px）
         · 只有晶圓代工 +2%、其餘 0% → 總位移 0.50 點（6.3px），其中**今天真正貢獻的只有 0.35 點**（≈4.5px）
         · 同一張盤的 x 分布是 90.05 ～ 106.29（**16.2 點**）
       第一組是關鍵：**開盤什麼都還沒發生，箭頭就已經比「贏大盤 2%」還長。**
       所以只畫一條「收盤 → 現在」＝畫一張看起來有在動、但動的其實是指標自己的圖。
       （位移之所以這麼小，根因是 2026-09-20 為了「一天不該把點甩到盤緣」加的 EMA 平滑。
         那個修正是對的，代價就是即時位移很小 —— 不可以為了補償它而把位移放大。）

       所以處理方式是把真實的小位移**拆清楚、畫清楚**，不是誇大它：
         · 圖上：灰虛線（慣性）＋ 亮色箭頭（今天推的，針身用 `CH.ink`、外圈用階段色）
                 ＋ 端點漣漪（會動）＋ 跨象限就發光
         · 圖下：「今天被推得最多的族群」那一排，直接把**亮色那一段**的數字印出來，
                 而且每一顆都點得進成分股
       **不准為了讓它看起來有動而把位移乘上任何倍數。** 那是造假，不是設計。

     ── 兩條誠實界線（`rlvStamp()` 會把它們印在畫面上，不准省略）──
       1. **權重是估的、報酬是真的。** 成交值用「最新價 × 累積張數」估（即時端點沒有每檔的
          累積成交金額），但漲跌幅是真的（現價 vs 昨收）。所以**族群方向可信**，
          只有「誰的權重大一點」是估的。
       2. **即時的大盤是代理值。** 時鐘原本的大盤是「全市場成交值加權」，盤中只抓得到
          族群成分股那一批，所以要算出並顯示「這批涵蓋台股總成交值的百分之幾」
          （分母用 `window.Market3.marketAmt`，那是證交所的真實總額），不可以假裝它是全市場。

     ── 範圍（和資金分流樹那顆鈕同一個理由）──
       只算**人工族群**（43 個、291 檔 ＝ 3 個請求／分鐘）。
       `ind_*` 自動桶（ETF、〇〇・其他）光成分股就 1367 檔 ＝ 14 個請求／分鐘，做不到；
       所以它們一律留在盤後位置、不畫箭頭，並在狀態列講明。*/
  const RLV = {
    on: false, busy: false, at: 0, err: '',
    pt: {},              // gid → {x, y, x0, y0, dx, dy, ret, stage, stage0, n}
    mkt: null,           // 大盤今日報酬（小數；成交值加權，套在抓得到的全部個股上）
    uniAmt: 0,           // 這批個股的估算成交值加總（涵蓋率的分子）
    marketAmt: null,     // 證交所公布的台股總成交值（涵蓋率的分母，真實值）
    cover: null,         // 涵蓋率 %
    codes: 0, hit: 0, reqs: 0, skipped: 0, quoteAt: '',
    intraday: true, timer: null,
  };
  const RLV_BATCH = 100;               // 一個請求塞幾檔（沿用 live.js 實測的批次大小）
  const RLV_MS = 5 * 1000;             // ★ 2026-09-29：60 秒 → 5 秒（3 個請求一輪，排 live.js 節流閥；輪完才接下一輪）
  let rlvRedraw = () => {};            // renderFlow 會換成「卡片＋放大視窗一起重畫」

  /* 這一輪要抓哪些股票：所有**有 live_state 的人工族群**的成分股（去重）。
     自動桶（ind_*）直接跳過 —— 見上面「範圍」那一段。*/
  function rlvCodes(rrg) {
    const det = D.groups_detail || {};
    const codes = [], seen = new Set();
    const gids = [];
    ((rrg && rrg.points) || []).forEach(p => {
      if (isAutoBucket(p.group_id) || !p.live_state) return;
      gids.push(p.group_id);
      ((det[p.group_id] || {}).members || []).forEach(m => {
        const c = String(m.code); if (c && !seen.has(c)) { seen.add(c); codes.push(c); }
      });
    });
    return { codes, gids };
  }

  /* ★ 2026-10-30 資金輪盤的盤中即時續算（和 rlvCompute 吃同一包報價、回同樣形狀的 pt，所以時鐘／箭頭／象限面板／今日時間軸都原封不動共用）。
     口徑與後端 compute/money_wheel.py 一致（pytest test_live_step_matches_batch 釘住）：
       x ＝ 100 × mean(前 4 日占比 + 今天) ÷ mean(前 19 日占比 + 今天)；y ＝ 100 + 100 × (x ÷ 5 天前的 x − 1)。
     今天的占比怎麼估：每檔「價 × 量」做 1/n 拆分後加成族群成交值 gto；分母若直接用「抓得到的股票加總」會偏大
     （報價只涵蓋手寫族群的成分股，歷史占比的分母是全部族群含自動桶），所以把這批族群今天的占比總和**校準成昨天同一批族群的占比總和**：
       s_g ＝ gto_g ÷ Σ gto × Σ(昨日占比)。也就是只用報價決定「這批族群之間怎麼分」，總量沿用昨天 —— 估算，不是真值。
     「持平基準」＝今天占比與昨天一樣時會走到哪（慣性），亮色箭頭＝今天占比真的變動推出來的那一段，跟價格版同一套講法。*/
  function mwCompute(rrg, q) {
    const P = rrg && rrg.live_params;
    if (!P || !P.short || !P.long || !P.mom) throw new Error('尚無即時續算參數');
    const det = D.groups_detail || {};
    const w = sklWeights();
    const stv = {}, chg = {};
    let uni = 0, at = '', hit = 0;
    Object.keys(q).forEach(c => {
      const x = q[c];
      if (!x || x.price == null || x.volume == null) return;
      const v = x.price * x.volume * 1000;
      if (!(v > 0)) return;
      stv[c] = v; uni += v; hit++;
      if (x.chgPct != null) chg[c] = x.chgPct / 100;
      if (x.time && x.time > at) at = x.time;
    });
    let mw = 0, mc = 0;
    Object.keys(stv).forEach(c => { if (chg[c] == null) return; mw += stv[c]; mc += chg[c] * stv[c]; });
    if (!(mw > 0)) throw new Error('報價不足以計算今日占比');
    const mkt = mc / mw;
    const rows = [];
    let skipped = 0, tot = 0, prevSum = 0;
    ((rrg && rrg.points) || []).forEach(p => {
      const ls = p.live_state, t = p.trail || [];
      if (!ls || !(ls.sh_tail || []).length || isAutoBucket(p.group_id) || t.length < P.mom) { skipped++; return; }
      let gto = 0, gw = 0, gc = 0, n = 0;
      ((det[p.group_id] || {}).members || []).forEach(m => {
        const c = String(m.code);
        if (stv[c] == null) return;
        const ww = stv[c] / Math.max(1, w[c] || 1);
        gto += ww; n++;
        if (chg[c] != null) { gw += ww; gc += chg[c] * ww; }
      });
      if (!(gto > 0)) { skipped++; return; }
      rows.push({ p, gto, ret: gw > 0 ? gc / gw : 0, n });
      tot += gto; prevSum += ls.sh_tail[ls.sh_tail.length - 1];
    });
    const pt = {};
    rows.forEach(r => {
      const p = r.p, tail = p.live_state.sh_tail, t = p.trail;
      const xPrev = t[t.length - P.mom][1];                       // 新的一天往前數第 mom 天（trail 最後一筆是今天之前的收盤）
      if (!(xPrev > 0)) { skipped++; return; }
      const step = (s) => {
        const a = tail.slice(-(P.short - 1)).concat([s]), b = tail.slice(-(P.long - 1)).concat([s]);
        const ma = a.reduce((u, v) => u + v, 0) / a.length, mb = b.reduce((u, v) => u + v, 0) / b.length;
        if (!(mb > 0)) return null;
        const xx = 100 * ma / mb;
        return { x: xx, y: 100 + 100 * (xx / xPrev - 1) };
      };
      const sNow = prevSum > 0 ? r.gto / tot * prevSum : tail[tail.length - 1];
      const now = step(sNow), flat = step(tail[tail.length - 1]);
      if (!now || !flat || !isFinite(now.x) || !isFinite(now.y)) { skipped++; return; }
      const x = now.x, y = now.y, x0 = p.x, y0 = p.y;
      pt[p.group_id] = { x, y, x0, y0, fx: flat.x, fy: flat.y, to: r.gto, dx: x - x0, dy: y - y0,
        tdx: x - flat.x, tdy: y - flat.y, ret: r.ret, n: r.n, sh: sNow, stage: stageOf(x, y), stage0: p.quadrant || stageOf(x0, y0) };
    });
    if (!Object.keys(pt).length) throw new Error('報價回來了，但沒有一個族群算得出即時占比');
    return { pt, mkt, uni, at, hit, skipped };
  }

  /* 把報價續算成「現在這一刻」的時鐘座標。
     ★ 族群報酬用**前一日成交值加權、而且做 1/n 拆分** —— 後端 `compute/flow.py` 的族群 chg_pct
       就是這樣算的（`_chgw / _wsum`，權重是 tv_prev × 1/n；2026-10-30 起，見 prevTv）。兩邊口徑一定要一樣，
       不然盤中畫的點和收盤後重算出來的點會對不起來。
     ★ 大盤報酬**不做 1/n 拆分**：`rrg.market_index()` 是逐檔前一日成交值加權，
       那張表裡一檔股票就是一列，沒有「掛在幾個族群」這回事。*/
  /* ★ 2026-10-30 Andy 拍板（「直接改上線」，DECISIONS 前一日成交值加權）：盤中即時的族群／大盤漲跌，
     權重一律用「前一個交易日的成交值」，不用盤中累積成交值 —— 跟後端 flow.group_daily／rrg.market_index 同一口徑。
     盤中累積成交值加權＝前視：越漲越爆量，權重跟著漲幅一起變大，漲幅系統性偏高（近 32 天日均 +0.371%，
     改前日權重 −0.045%，加權指數 −0.042%）。
     哪一欄才是「前一日」：
       · 報價日 > payload 最新日（正常盤中）→ 成分股的 turnover 就是前一日。
       · 報價日 == payload 最新日（收盤後 payload 已重算、或今日時間軸回放）→ 用 turnover_prev。
       · 不知道 payload 日期時，用「報價的昨收 == 成分股收盤」判斷 payload 是不是昨天（除權息日會判成否 →
         改用更早一天的成交值；寧遲勿早，不會偷看）。
     沒有前一日成交值 → 權重 0（剔除），不退回用當天。*/
  const tvRefDate = () => {
    const f3 = D.flow_v3 || D.rrg_lite;
    return String((f3 && f3.rrg && f3.rrg.date) || '').replace(/-/g, '');
  };
  function prevTv(m, x, rd) {
    if (!m) return 0;
    const qd = String((x && x.date) || '').replace(/-/g, '');
    let useNow;
    if (qd && rd) useNow = qd > rd;
    else useNow = !!(x && x.prevClose != null && m.close != null && Math.abs(x.prevClose - m.close) < 1e-6);
    const v = useNow ? m.turnover : m.turnover_prev;
    return (v > 0) ? v : 0;
  }
  /* code → 前一日成交值（groups_detail 成分股去重；同一檔在各族群的 turnover 都一樣）。*/
  function prevTvMap(q) {
    const det = D.groups_detail || {}, rd = tvRefDate(), out = {};
    Object.keys(det).forEach(gid => ((det[gid] || {}).members || []).forEach(m => {
      const c = String(m.code); if (c in out) return;
      out[c] = prevTv(m, q && q[c], rd);
    }));
    return out;
  }

  /* 單一成分股的前一日成交值：先查 groups_detail（有 turnover_prev），查不到才用手上這筆成分股物件自己的欄位。
     題材、產業頁的成分股物件不一定帶 turnover_prev —— 那種在「報價日 == payload 日」時會拿到 0（剔除），寧缺勿偷看。*/
  let ptvCache = null;
  function prevTvOf(m, x) {
    const det = D.groups_detail;
    if (!ptvCache || ptvCache.det !== det) {
      const by = {};
      Object.keys(det || {}).forEach(gid => ((det[gid] || {}).members || []).forEach(mm => { const c = String(mm.code); if (!(c in by)) by[c] = mm; }));
      ptvCache = { det, by };
    }
    const c = String((m && m.code) || '');
    return prevTv(ptvCache.by[c] || m, x, tvRefDate());
  }

  function rlvCompute(rrg, q) {
    if (rrg && rrg.kind === 'money') return mwCompute(rrg, q);   // 資金輪盤：同一包報價，換成「占比」續算
    const P = rrg && rrg.live_params;
    if (!P || !P.rs_smooth || !P.rs_base || !P.mom_roc) {
      throw new Error('尚無即時續算參數');
    }
    const det = D.groups_detail || {};
    const w = sklWeights();                        // 和資金分流樹共用同一份 1/n 權重
    const pw = prevTvMap(q);                       // 漲跌幅的權重：前一日成交值（見 prevTv）
    const stv = {}, chg = {};
    let uni = 0, at = '', hit = 0;
    Object.keys(q).forEach(c => {
      const x = q[c];
      if (!x || x.price == null || x.volume == null) return;
      const v = x.price * x.volume * 1000;         // ★ 估算：端點沒有每檔的累積成交金額
      if (!(v > 0)) return;
      stv[c] = v; uni += v; hit++;
      if (x.chgPct != null) chg[c] = x.chgPct / 100;
      if (x.time && x.time > at) at = x.time;
    });
    let mw = 0, mc = 0;
    Object.keys(stv).forEach(c => { if (chg[c] == null || !(pw[c] > 0)) return; mw += pw[c]; mc += chg[c] * pw[c]; });
    if (!(mw > 0)) throw new Error('報價不足以計算大盤報酬');
    const mkt = mc / mw;                           // 大盤今日報酬（代理值，見誠實界線 2）
    const alpha = 2 / (P.rs_smooth + 1);
    const pt = {};
    let skipped = 0;
    ((rrg && rrg.points) || []).forEach(p => {
      const ls = p.live_state;
      if (!ls || ls.rs == null || ls.rs_s == null || !(ls.rs_s_tail || []).length) { skipped++; return; }
      if (isAutoBucket(p.group_id)) { skipped++; return; }
      const t = p.trail || [];
      if (t.length <= P.mom_roc) { skipped++; return; }   // 軌跡不夠長就算不出 y（ROC 的分母）
      let gw = 0, gc = 0, n = 0, gto = 0;
      ((det[p.group_id] || {}).members || []).forEach(m => {
        const c = String(m.code);
        if (stv[c] == null || chg[c] == null) return;
        const nn = Math.max(1, w[c] || 1);
        gto += stv[c] / nn;                               // 今天這一刻的估算成交值（資金排行用，不是權重）
        const ww = (pw[c] || 0) / nn;                     // 漲跌權重：前一日成交值 × 1/n
        if (!(ww > 0)) return;
        gw += ww; gc += chg[c] * ww; n++;
      });
      if (!(gw > 0)) { skipped++; return; }              // 這個族群一檔都沒抓到 → 維持盤後位置
      const gr = gc / gw;                                 // 族群今日報酬（前一日成交值加權）
      const xPrev = t[t.length - 1 - P.mom_roc][1];
      if (!(xPrev > 0)) { skipped++; return; }
      /* 續算一步。`ret` 帶進來的相對報酬只影響第 ① 步，其餘完全一樣，
         所以把 ①②③ 包成一支，等一下拿它算兩次（真實報酬、以及「持平」）。*/
      const step = (ret) => {
        const rsNew = ls.rs * (1 + ret) / (1 + mkt);        // ①（精確）
        const rsS = alpha * rsNew + (1 - alpha) * ls.rs_s;  // ②
        const tail = ls.rs_s_tail.slice(-(P.rs_base - 1)).concat([rsS]);
        let s = 0; tail.forEach(v => { s += v; });
        const base = s / tail.length;
        if (!(base > 0)) return null;
        const xx = 100 + 100 * (rsS / base - 1);            // ③
        return { x: xx, y: 100 + 100 * (xx / xPrev - 1) };
      };
      const now = step(gr);
      /* ★★ 「持平基準」——**這一段是這張圖能不能被讀懂的關鍵，不要拿掉。**
         實測（2026-09-22，每一檔都餵 0% 的一輪）：就算族群報酬完全等於大盤，
         續算出來的點還是會離收盤那一點 **中位數 0.59 點、最大 1.42 點（18px）**，
         而「贏大盤 2%」貢獻的只有 **0.35 點（4.5px）**。
         也就是說：如果只畫一條「收盤 → 現在」的箭頭，**箭頭裡有一大半是指標自己的慣性**
         （EMA 只讓當天的相對報酬進來 α=2/11≈18%，而 40 日基準線的窗口每天會往前滾一格），
         盤一開、什麼都還沒發生，箭頭就已經很長了 —— 那會讓人以為「錢在動」，
         但那不是錢在動，是指標在動。那就是一張騙人的圖。
         所以把它拆成兩段：
           收盤 → 持平基準　＝ 慣性（就算今天平盤也會走到那裡）→ 畫成灰色虛線
           持平基準 → 現在　＝ **今天的成交價與成交量真正推出來的那一段** → 畫成亮色實線＋箭頭
         「走得最多的族群」那一排排序與數字用的也是**後面那一段**。*/
      const flat = step(mkt);
      if (!now || !flat || !isFinite(now.x) || !isFinite(now.y)) { skipped++; return; }
      const x = now.x, y = now.y, x0 = p.x, y0 = p.y;
      pt[p.group_id] = { x, y, x0, y0, fx: flat.x, fy: flat.y, to: gto,   // to＝今天這一刻的估算成交值（1/n 拆分），族群資金排行即時版用
        dx: x - x0, dy: y - y0,                 // 總位移（收盤 → 現在）
        tdx: x - flat.x, tdy: y - flat.y,       // 今天真正推出來的那一段（持平基準 → 現在）
        ret: gr, n, stage: stageOf(x, y), stage0: p.quadrant || stageOf(x0, y0) };
    });
    if (!Object.keys(pt).length) throw new Error('報價回來了，但沒有一個族群算得出即時座標');
    return { pt, mkt, uni, at, hit, skipped };
  }

  async function rlvFetch() {
    if (!window.Live || !window.Live.fetchQuotes) throw new Error('即時報價載入失敗');
    const rrg = rotRrgOf(rotF3);
    if (!rrg || !(rrg.points || []).length) throw new Error('輪動資料還沒載入');
    const codes = rlvCodes(rrg).codes;
    if (!codes.length) throw new Error('尚無成分股資料');
    const q = {};
    let reqs = 0;
    for (let i = 0; i < codes.length; i += RLV_BATCH) {
      Object.assign(q, await window.Live.fetchQuotes(codes.slice(i, i + RLV_BATCH)));
      reqs++;
    }
    const r = rlvCompute(rrg, q);
    /* 涵蓋率的分母：Market3 有多久沒更新就自己叫它一次（和資金分流樹那邊同一套理由 ——
       使用者開過「總覽」的話它本來就每分鐘在跑，零額外請求）。
       抓不到就把涵蓋率留成 null，狀態列會誠實寫「這一輪沒取到」，
       **不要**拿估算值去湊一個看起來像真的百分比。*/
    try {
      const M = window.Market3;
      if (M) {
        if (!M.lastAt || Date.now() - M.lastAt > 90 * 1000) await M.refresh(true);
        RLV.marketAmt = M.marketAmt;
      }
    } catch (e) { RLV.marketAmt = null; }
    RLV.pt = r.pt; RLV.mkt = r.mkt; RLV.uniAmt = r.uni;
    RLV.cover = RLV.marketAmt ? r.uni / RLV.marketAmt * 100 : null;
    RLV.codes = codes.length; RLV.hit = r.hit; RLV.reqs = reqs; RLV.skipped = r.skipped;
    RLV.quoteAt = r.at; RLV.at = Date.now(); RLV.err = '';
  }

  /* 走得最多的前 n 個族群。排序用「位移長度」而不是 Δ強弱 ——
     往「動能」那個方向走一樣是在走，只看單軸會漏掉剛轉向的那幾個。

     ★ 只列**現在真的畫在盤上**的那幾個（`rlvShown` 由 renderRotClock 填）。
       時鐘最多畫 16 顆點（還可能被篩選再砍），但 `RLV.pt` 有 43 個族群 ——
       列一個盤上根本找不到箭頭的名字，使用者會去圖上找那條線、然後找不到。
       這一排是那些箭頭的**讀數**，不是另一份排行榜。*/
  let rlvShown = null;                 // Set(gid)：這一輪畫在盤上的族群
  function rlvTop(n) {
    const keys = Object.keys(RLV.pt).filter(g => !rlvShown || !rlvShown.size || rlvShown.has(g));
    return keys.map(gid => {
      const v = RLV.pt[gid];
      return { gid, name: (rotGroupMeta[gid] || {}).name || L.gname[gid] || gid,
        // ★ 排序與顯示都用「今天推出來的那一段」（tdx/tdy），不是總位移 —— 理由見 rlvCompute 的註解
        tdx: +v.tdx.toFixed(3), tdy: +v.tdy.toFixed(3),
        dx: +v.dx.toFixed(3), dy: +v.dy.toFixed(3), ret: +(v.ret * 100).toFixed(2),
        jump: v.stage0 !== v.stage, stage: v.stage, stage0: v.stage0,
        d: +Math.hypot(v.tdx, v.tdy).toFixed(4) };
    }).sort((a, b) => b.d - a.d).slice(0, n || 6);
  }

  /* 狀態列。★ 誠實標示全部寫在這裡、不散在圖上 —— 圖上塞不下，
     而這幾句話少一句整張圖就會被讀錯。*/
  /* ★ 2026-09-24（Andy：「點擊即時後，下面那段附註也都不需要顯示」「盡可能圖上只留功能按鍵及圖表 和簡短說明」）：
     以前按下「即時」會在時間軸下面長出一整段狀態列（盤中與否、線分兩段、權重是估的、大盤是代理值、涵蓋率、
     今天被推得最多的族群那一排），在 1440px 佔掉三行、390px 大半個螢幕。
     現在畫面上只剩卡片標題旁**一個很短的狀態字**（#rotLiveTag：「即時 10:32」／「非盤中・最後快照」／「即時抓不到」），
     完整的那一段**原封不動**搬進它的提示框（#rotLive）：滑鼠移上去、鍵盤 Tab 到、手機點一下才出現。
     ⚠ 兩條誠實界線（權重是估的、即時的大盤是代理值）與涵蓋率**一個字都沒刪** —— 那是這支程式註解裡寫明不准省略的，
       這次改的是「收進提示」，不是「拿掉」。提示框同樣吃全站那一份「點外面就關、Esc 也關」。*/
  function rlvTagText() {
    if (!RLV.on) return '';
    /* ★ 2026-10-06（DECISIONS #329）：狀態字不再寫時間與時段（「即時 10:32」「非盤中・最後快照」「仍是盤後」），
       只寫「即時」；盤中與否用顏色（.warn）講，完整口徑仍在它的提示框（#rotLive）。*/
    if (RLV.busy && !RLV.at) return '即時・抓取中';
    if (RLV.err) return '即時抓不到';
    if (window.Tape && Tape.pinned()) return '回放 ' + Tape.curT;     // 今日時間軸拖到過去的時點（tape.js）
    return '即時';
  }
  function rlvStamp() {
    // 卡片那顆與放大視窗那顆（#rotZoomLiveBtn）是同一個開關，一起亮一起滅
    ['#rotLiveBtn', '#rotZoomLiveBtn'].forEach(sel => { const btn = $(sel);
      if (btn) { btn.classList.toggle('on', RLV.on); btn.setAttribute('aria-pressed', RLV.on ? 'true' : 'false'); } });
    liveDim('#rotBack', RLV.on); liveDim('#rotZoomBack', RLV.on);
    { const sc = $('#rotClock') && $('#rotClock').closest('.card'); if (sc) sc.dataset.snapLive = !RLV.on ? 'close' : (RLV.err ? 'err' : (RLV.busy && !RLV.at ? 'pending' : 'live')); }   // 截圖就緒旗標（docs/social_snap_targets.md）
    try { rankSubPaint(); } catch (e) { /* 排行還沒畫 */ }
    tlSync();
    const el = $('#rotLive');
    const tag = $('#rotLiveTag');
    if (tag) {
      tag.hidden = !RLV.on;
      const tt = tag.querySelector('.tt'); if (tt) tt.textContent = rlvTagText();
      tag.classList.toggle('bad', !!RLV.err);
      tag.classList.toggle('warn', RLV.on && !RLV.err && !RLV.intraday);
    }
    if (!el) return;
    if (!RLV.on) { el.hidden = true; el.innerHTML = ''; if (tag) tag.classList.remove('open'); return; }
    el.hidden = false;
    if (RLV.busy && !RLV.at) { el.innerHTML = '<b>即時</b>　抓取中…'; return; }
    if (RLV.err) {
      el.innerHTML = `<b class="bad">即時抓不到報價</b>　${fmt.esc(RLV.err)}`
        + '　·　仍顯示<b>盤後</b>資料'
        + '　<button type="button" class="btn small" id="rotLiveBack">退回盤後</button>';
      const b = $('#rotLiveBack'); if (b) b.onclick = () => rlvOff();
      return;
    }
    /* 涵蓋率：算式細節放進 `title`，畫面上只留百分比。
       2026-09-22 在 390px 量過：整段狀態列寫滿會吃掉 330px（Andy 2026-09-21 才剛把
       圖下方那段 622 字的常駐說明砍掉，理由就是它在手機上比半個螢幕還長）——
       所以這裡的原則是「不看到就會把圖讀錯的留在畫面上，其餘進 title 或『怎麼看 ?』」。*/
    const cov = RLV.cover != null
      ? `<b>涵蓋率 ${fmt.n(RLV.cover, 1)}%</b>`
        /* 分子是估的、分母只有上市，所以**真的有可能超過 100%**。
           與其把它夾在 100% 讓人以為「剛好全涵蓋」，不如照實印出來並講清楚為什麼。*/
        + (RLV.cover > 100 ? '<b class="warn">（含上櫃，分母只算上市）</b>' : '')
      : '<b>涵蓋率：—</b>';
    const covTip = RLV.cover != null
      ? `${RLV.hit} 檔估算成交值 ${fmt.yi(RLV.uniAmt)} ÷ 台股總成交值 ${fmt.yi(RLV.marketAmt)}`
      : '暫無台股總成交值';
    const chips = rlvTop(6).map(r => `<button type="button" class="rlvchip${r.jump ? ' jump' : ''}" data-g="${r.gid}" style="--c:${STAGE[r.stage].color}" title="族群報酬 ${fmt.pct(r.ret, 2)}（大盤代理值 ${fmt.pct((RLV.mkt || 0) * 100, 2)}）；含慣性的總位移 強弱 ${fmt.n(r.dx, 2)} / 動能 ${fmt.n(r.dy, 2)}"><span class="g">${fmt.esc(r.name)}</span><span class="d">強弱 ${r.tdx >= 0 ? '+' : ''}${fmt.n(r.tdx, 2)}　動能 ${r.tdy >= 0 ? '+' : ''}${fmt.n(r.tdy, 2)}</span>${r.jump ? `<span class="j">${STAGE[r.stage0].name}→${STAGE[r.stage].name}</span>` : ''}</button>`).join('');
    // ★ 2026-10-06（DECISIONS #329）：開頭的「最後更新 HH:MM:SS…／現在不是盤中…快照」拿掉（時段），後面的口徑照留
    el.innerHTML = '<b class="live">即時</b>'
      + `　·　大盤（代理值）${fmt.pct(RLV.mkt * 100, 2)}　·　<span title="${fmt.esc(covTip)}">${cov}</span>`
      /* 底下兩句是**不准省略**的誠實標示，第三句是「怎麼讀這條線」。
         長版（含實測數字與原理）在「怎麼看 ?」裡。這裡只留「不看到就會把圖讀錯」的那幾句。*/
      + '<br>· <b>線分兩段</b>：灰虛線＝<b>慣性</b>（平盤也會走）；<b>亮色箭頭＝今天推的</b>（位移小是真的，沒有放大）。'
      + '<br>· <b>權重是估的、報酬是真的</b>：成交值以「價 × 量」估算。'
      + `<b>大盤是代理值</b>：以這批股票加權，不是全市場。　·　${RLV.skipped} 個族群維持盤後`
      + (chips ? '<div class="rlvmov"><span class="t">今天被推得最多的族群'
        + `（數字＝亮色箭頭那一段，不含慣性）</span>${chips}</div>` : '');
    $$('.rlvchip', el).forEach(b => b.onclick = () => {
      const gid = b.dataset.g;
      drillOpen(gid, (rotGroupMeta[gid] || {}).name || L.gname[gid] || gid, '', 'rankPanel');
    });
  }

  async function rlvTick() {
    if (!RLV.on || RLV.busy) return;
    if (window.Tape && Tape.pinned()) { rlvTapeApply(); return; }   // 時間軸釘在過去：用快照算，不打報價
    // ★ 2026-09-29：計時器 5 秒一跳；盤後只在還沒抓過／超過 30 分鐘才真的抓（Live.due）
    if (window.Live && window.Live.due && !window.Live.due(RLV.at)) return;
    /* 換到站內別的分頁時容器還在 DOM、只是被藏起來（offsetParent 是 null）。
       這時候不要打報價 —— 使用者根本沒在看這張圖，每分鐘 3 個請求純浪費。*/
    { const el = $('#rotClock'); if (el && el.offsetParent === null) return; }
    if (window.Live && window.Live.cooling && window.Live.cooling('rlv')) return;   // 上一輪失敗 → 退避中（10、20、40…秒）
    RLV.busy = true; RLV.intraday = !window.Live || window.Live.isIntraday();
    rlvStamp();
    const t0 = Date.now();
    try { await rlvFetch(); if (window.Live && window.Live.report) window.Live.report('rlv', true); }
    catch (e) { RLV.err = String((e && e.message) || e).slice(0, 90); RLV.pt = {}; if (window.Live && window.Live.report) window.Live.report('rlv', false, t0); }
    finally {
      RLV.busy = false;
      if (RLV.on) rlvRedraw();
      rlvStamp();
    }
  }

  /* 今日時間軸（tape.js，Andy 2026-10-29）：游標釘在過去某一格時，輪盤改吃那一格的報價包，公式與即時完全相同（rlvCompute）。
     涵蓋率的分母是「現在」的台股總成交值，拿來除過去的分子沒有意義，所以回放時不顯示（cover=null）。*/
  function rlvTapeApply() {
    const rrg = rotRrgOf(rotF3);
    if (!rrg || !(rrg.points || []).length) return;
    const key = Tape.curT;
    if (RLV.tapeKey === key && Object.keys(RLV.pt).length) return;
    try {
      const r = rlvCompute(rrg, Tape.q());
      RLV.pt = r.pt; RLV.mkt = r.mkt; RLV.uniAmt = r.uni; RLV.cover = null;
      RLV.hit = r.hit; RLV.skipped = r.skipped; RLV.quoteAt = r.at; RLV.at = Date.now(); RLV.err = ''; RLV.tapeKey = key;
    } catch (e) { RLV.err = String((e && e.message) || e).slice(0, 90); RLV.pt = {}; RLV.tapeKey = ''; }
    RLV.busy = false;
    rlvRedraw(); rlvStamp();
  }

  /* 退出即時。`redraw=false` 給「使用者自己拖時間軸」用 ——
     那一路本來就會接著重畫一次，這裡再畫一次等於同一幀畫兩張圖。*/
  function rlvOff(redraw) {
    RLV.tapeKey = '';
    if (RLV.timer) { clearInterval(RLV.timer); RLV.timer = null; }
    RLV.on = false; RLV.pt = {}; RLV.err = ''; RLV.cover = null; RLV.mkt = null;
    rlvStamp();
    if (redraw !== false) rlvRedraw();
  }

  function rlvToggle() {
    if (RLV.on) return rlvOff();
    if (!liveOK()) return;                     // 不是管理者：即時打不開（DECISIONS #326）
    if (RLV.timer) { clearInterval(RLV.timer); RLV.timer = null; }
    RLV.on = true;
    stopAllPlay();                     // 即時和「往回播」是互斥的兩件事，同時跑只會互相蓋
    /* 即時只在「看最新那一天」成立（續算是接在**最後一個收盤**後面的）。
       所以切進來時先把時間軸推回 0；不推的話使用者會看到「我按了即時但點沒動」——
       因為畫的是 20 天前那一天，而那一天沒有即時可言。*/
    if (rotFrame !== 0) {
      rotFrame = 0; flowState.back = 0;
      if (rotBackBar) { try { rotBackBar.seek(0); } catch (e) { /* 忽略 */ } }
    }
    RLV.err = ''; RLV.at = 0; RLV.pt = {};
    if (window.Live && window.Live.report) window.Live.report('rlv', true);   // 重新打開：清掉上次的退避
    RLV.intraday = !window.Live || window.Live.isIntraday();
    rlvStamp();
    rlvTick();
    RLV.timer = setInterval(() => { if (!document.hidden) rlvTick(); }, RLV_MS);
  }

  /* 「即時」鈕掛在時鐘那排時間軸上（`#rotBack`＝playBar 的容器，`rangeBar` 會給它 `.rbar`），
     和資金分流樹那顆**同一顆樣式、同一套行為**。每次 playBar 重建都會把容器的 innerHTML
     換掉，所以這支要在 playBar 之後再叫一次，而且要把「亮起來」的樣子補回去 ——
     不然畫的明明是即時資料、鈕看起來卻是關的。*/
  function rlvMountBtn() {
    const box = $('#rotBack'); if (!box) return;
    if (!liveOK()) return;                     // 不是管理者：「即時」鈕與狀態字都不掛（DECISIONS #326）
    if (!$('#rotLiveBtn')) {
      box.classList.add('rbar');
      const b = document.createElement('button');
      b.type = 'button'; b.id = 'rotLiveBtn'; b.className = 'pb livebtn';
      b.textContent = '即時';
      b.title = '切到盤中即時：用當下的成交價與成交量續算每個族群的位置，每 5 秒更新；拖時間軸會自動退出';
      b.setAttribute('aria-pressed', 'false');
      b.onclick = rlvToggle;
      box.appendChild(b);
    }
    /* 狀態字（#rotLiveTag）＋ 它的提示框（#rotLive）掛在卡片標題旁邊（2026-09-24，理由見 rlvStamp 上面那段）。
       不寫死在 index.html 是因為它只有資金流向頁的那張卡用得到。*/
    if (!$('#rotLiveTag')) {
      // 2026-09-24 夜：卡片改成整張兩欄，標題在左欄的 .rothead 裡（舊結構 > .row h3 留著當退路）
      const h3 = $('#flowRotCard .rothead h3') || $('#flowRotCard > .row h3');
      if (h3) {
        const w = document.createElement('span');
        w.className = 'rotlivewrap';
        w.innerHTML = '<span class="rotlivetag" id="rotLiveTag" tabindex="0" role="button" aria-haspopup="true" aria-controls="rotLive" hidden>'
          + '<i></i><span class="tt"></span><b class="q" aria-hidden="true">?</b></span>'
          + '<div id="rotLive" class="rotlivetip" role="tooltip" hidden></div>';
        h3.appendChild(w);
        const tag = w.querySelector('#rotLiveTag'), tip = w.querySelector('#rotLive');
        // 手機沒有 hover：點一下開、再點一下關；鍵盤按 Enter／空白鍵也一樣
        const toggle = (ev) => { if (ev) ev.stopPropagation(); tag.classList.toggle('open'); };
        tag.onclick = toggle;
        tag.onkeydown = (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); toggle(); } };
        dismissable(tip, () => tag.classList.remove('open'), { also: [tag],
          isOpen: () => tag.classList.contains('open') && !tip.hidden });
      }
    }
    rlvStamp();
  }

  /* 資金輪動時鐘：Andy 看不懂 RRG 的 XY 散布圖（「完全看不懂這張圖」），
     但「時鐘」人人都懂 —— 圓盤切成四段，資金照順時針一段一段跑：
       落後 → 改善 → 領先 → 轉弱 → 回到落後。
     每個族群是一顆點，點在哪一段就代表現在在哪個階段；
     尾巴是牠這幾天走過的路，看得出來是正在往前跑還是倒退。
     離圓心越遠＝和大盤的差距越大，圓心附近＝跟大盤差不多。 */
  const CLOCK_SECTOR = [   // 角度由 0° 起算、逆時針；和 stageOf 的四象限對齊
    { from: 0, to: 90, k: 'leading' },      // 右上：比大盤強且還在變強
    { from: 90, to: 180, k: 'improving' },  // 左上：還弱但動能轉強
    { from: 180, to: 270, k: 'lagging' },   // 左下：又弱又還在變弱
    { from: 270, to: 360, k: 'weakening' }, // 右下：還強但動能在掉
  ];
  const CLOCK_MAXR = 1.25;
  /* 盤緣（外圈虛線）**外面**留的那條緩衝帶，單位是 CLOCK_MAXR 的倍數。
     回放到「比今天更極端」的日子時，那些族群落在這裡而不是被硬夾在盤緣上
     （見 renderRotClock 的 pos()）。radiusAxis 的 max 也用同一個數，兩邊一定要一致。
     0.18 是量出來的：緩衝帶要在畫面上寬到看得出誰在外面誰更外面 ——
     1440px 時盤面半徑約 190px，0.18 ≈ 34px，夠分得開三四顆點；
     再大就是拿整張盤面的尺寸去換一條大部分時候空著的帶子。*/
  const CLOCK_TAIL = 0.18;
  /* ★ 2026-09-20（Andy：「每天的移動都需要平均速率，絲滑呈現，而非段點段點式移動」）
     這兩個數字是同一件事的兩半，**必須相等**，改一個就要改另一個：
       ROT_ANIM_MS  ECharts 把大圈從「昨天的位置」補間到「今天的位置」要花多久（linear）
       播放的間隔    playBar 多久推進一天
     以前是 620 / 820 —— 每一天走完之後有 200ms 站在原地不動，
     那個空檔就是他說的「段點段點式移動」。改成兩邊都 420 之後首尾相接：
     一天固定走 420ms（60fps 下約 25 幀），速率完全一致，中間沒有停頓。
     順帶一提這樣整段 30 天播完是 12.6 秒，比舊的 24.6 秒還快。 */
  const ROT_ANIM_MS = 420;
  const ROT_LIVE_TARGET = 0.2;         // 即時位移放大：80 分位數的族群位移 ≈ 輪盤半徑的 20%（見 renderRotClock 的 liveK）
  /* 播放速度倍率（×1～×5，Tape.speed）：只在「正在播放」（今日時間軸或日線回放）時套用到補間時間；平常即時更新的補間不受影響。 */
  const playSpd = () => ((window.Tape && (Tape.playing || document.querySelector('.rbar.playing'))) ? Tape.speed : 1);
  const LBL_FS = 12;                   // 標籤字級；排版與驗收都用同一個值
  /* ★ 2026-09-24 設計系統 v2 第 2 批：11.5 → 12（字級 12px 是下限，docs/design_system_v2.md §2.1）。*/
  /* 這一輪排好的標籤位置：`rotLbl[圖表 id][scatter 的 dataIndex]`。
     labelLayout 是每個標籤各呼叫一次的，拿不到「全部標籤」，
     所以先自己算好放這裡，labelLayout 只負責查表。
     ★ 2026-09-20（E2）：本來是一個共用物件，**卡片時鐘與放大時鐘會互相覆蓋** ——
       放大視窗開著的時候，卡片那張圖的 ResizeObserver 只要被觸發一次，
       就會把放大視窗排好的標籤位置整個洗掉（名字停在別張圖的像素座標上）。
       兩張圖是兩套座標，所以狀態也要分開，以圖表 id 當 key。*/
  const rotLbl = {};
  const rotLblCur = {};                // 補間中的標籤位置（rotTween 每一幀寫；補間結束清成 null）
  /* ================================================================ 足跡輪盤的平滑補間（2026-09-24）
     Andy：「移動（拉 N 天前、▶ 回放、即時更新）時點會卡頓跳動，要改成平滑補間移動」。
     根因與為什麼不用 ECharts 內建補間寫在 renderRotClock 的 animationDurationUpdate 那段。
     做法：每次重畫先把「目標」完整畫好（標籤排版、highlight 都照舊算），再從「畫面上此刻的樣子」
     用 requestAnimationFrame 一幀一幀內插過去：
       · 點：極座標內插，角度走短的那一邊（350° → 10° 不會繞一大圈）
       · 軌跡：48 個取樣點逐點內插（點數固定，所以逐點一定對得上）；腳印依內插後的路重新擺（精確弧長位置）
       · 名字膠囊：位置＝點此刻的像素 ＋「相對點的偏移」由舊到新內插 —— 膠囊永遠貼著點走
       · 換段色環、即時箭頭與漣漪：都讀同一個 _pt
     時間：單次移動 400ms easeInOutCubic；**接續中的移動**（回放每 420ms 一天、拖拉Bar、即時連續更新）
     用 ROT_ANIM_MS 等速（linear）—— ease 在每一天首尾減速，接起來就是「走一步停一下」（2026-09-20 修過的病）。
     prefers-reduced-motion：不補間，直接到位。*/
  const ROT_TW_MS = 400;
  const rotEase = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
  const rotLerpP = (a, b, e) => {
    if (!a) return b;
    let d = b[1] - a[1]; d = ((d % 360) + 540) % 360 - 180;
    let ang = a[1] + d * e; ang = ((ang % 360) + 360) % 360;
    return [a[0] + (b[0] - a[0]) * e, ang];
  };
  /* highlightClock 對 scatter 每一顆點做的事（亮／暗、滑到時暫時寫名字），抽出來給補間每一幀共用 ——
     補間每一幀都要換 scatter 的 data，不照同一套規則套一次的話，被點亮的族群會在移動中被洗回原狀。*/
  function rotHiItem(d, gid) {
    const base = d.baseOp == null ? 1 : d.baseOp;
    const op = !gid ? base : ((d.row && d.row.gid === gid) ? 1 : 0.18);
    const lbl = { ...(d.label || {}), opacity: !gid ? 1 : op };
    if (d.lblShow != null) lbl.show = !!d.lblShow || !!(gid && d.row && d.row.gid === gid);
    return { ...d, itemStyle: { ...(d.itemStyle || {}), opacity: op }, label: lbl };
  }
  function rotTween(el, id, c, a) {
    const top = a.top;
    const target = { shape: a.shape, p: top.map(r => r.p), pts: top.map(r => (r._tf && r._tf.pts) || []) };
    const prevT = el._twTarget, disp = el._twDisp, run = el._twT;
    const near = (x, y) => x && y && Math.abs(x[0] - y[0]) < 1e-6 && Math.abs(((y[1] - x[1]) % 360 + 540) % 360 - 180) < 1e-4;
    const same = !!(prevT && prevT.shape === target.shape && target.p.every((p, i) => near(prevT.p[i], p))
      && target.pts.every((q, i) => { const o = prevT.pts[i] || []; return o.length === q.length && (!q.length || (near(o[0], q[0]) && near(o[o.length - 1], q[q.length - 1]))); }));
    el._twTarget = target;
    const iLive = a.series.findIndex(s => s.name === '即時位移');
    const iEff = a.series.findIndex(s => s.type === 'effectScatter');
    const iRing = a.series.findIndex(s => s.name === '換段色環');
    const iGrp = a.series.findIndex(s => s.name === '族群');
    /* ★ 每一幀**直接搬 zrender 圖元**，不走 setOption。
       第一版是每一幀 setOption（換 scatter／軌跡的 data），量出來一次 setOption 要跑完 ECharts 整條管線
       （22 個 series 全部重算、重建圖元），本機無頭瀏覽器每幀 25～240ms ＝ 4～10 fps，比原本還卡。
       改成：目標那一版照常 setOption 畫好一次（標籤排版、highlight、腳印位置都由 ECharts 算），
       補間期間只改「位置」—— 點與即時漣漪的 x/y、名字膠囊與引線、換段色環的圓心、軌跡折線的點、
       腳印的 x/y 與轉角。一幀只剩幾十個屬性賦值 ＋ 一次重繪，最後一幀剛好落在 ECharts 畫好的目標上。
       ECharts 中途自己重畫（滑鼠 hover 的 highlightClock、容器縮放）會把圖元放回目標位置 ——
       下一幀照樣被搬回補間位置，所以不會卡住，最多閃一幀。*/
    const nG = top.filter(r => !r.isStock).length;
    const moveTo = (g, x, y) => { if (g.x !== x || g.y !== y) { g.x = x; g.y = y; g.markRedraw(); } };
    // 名字膠囊與引線：ECharts 放的位置當基準（被它重畫時自動換新基準），往上加「此刻 − 目標」的位移
    const shiftLbl = (sp, k, dotD) => {
      const tx = sp.getTextContent && sp.getTextContent();
      const gl = sp.getTextGuideLine && sp.getTextGuideLine();
      const m = (rotLbl[id] || {})[k], f = (F0.lbl || {})[k];
      let lx = 0, ly = 0;
      if (m && m.px != null) {
        const ox1 = m.x - m.px, oy1 = m.y - m.py;
        const ox0 = f && f.px != null ? f.x - f.px : ox1, oy0 = f && f.py != null ? f.y - f.py : oy1;
        // 此刻膠囊中心 ＝ 點此刻 ＋ 偏移（舊→新）；相對目標膠囊中心的位移
        lx = (m.px + dotD[0] + ox0 + (ox1 - ox0) * E) - m.x; ly = (m.py + dotD[1] + oy0 + (oy1 - oy0) * E) - m.y;
        curLbl[k] = { x: m.x + lx, y: m.y + ly, px: m.px + dotD[0], py: m.py + dotD[1] };
      }
      if (tx) {
        if (!tx._twW || tx.x !== tx._twW[0] || tx.y !== tx._twW[1]) tx._twB = [tx.x, tx.y];
        tx.x = tx._twB[0] + lx; tx.y = tx._twB[1] + ly; tx._twW = [tx.x, tx.y]; tx.markRedraw();
      }
      if (gl && gl.shape && gl.shape.points && gl.shape.points.length) {
        const cur0 = gl.shape.points;
        if (!gl._twW || gl._twW !== cur0) gl._twB = cur0.map(q => [q[0], q[1]]);
        const np = gl._twB.map((q, i) => (i === 0 ? [q[0] + dotD[0], q[1] + dotD[1]] : [q[0] + lx, q[1] + ly]));
        gl.setShape('points', np); gl._twW = gl.shape.points;
      }
    };
    let F0 = null, E = 0, curLbl = {};
    const paint = (e, F) => {
      if (c.isDisposed && c.isDisposed()) return false;
      F0 = F; E = e; curLbl = {};
      top.forEach((r, i) => {
        r._pt = rotLerpP(F.p[i], r.p, e);
        const f = F.pts[i], t = target.pts[i];
        r._ptsCur = (f && f.length === t.length && t.length) ? t.map((q, k) => rotLerpP(f[k], q, e)) : t;
      });
      const model = c.getModel();
      const pc = model && model.getComponent('polar');
      const cs = pc && pc.coordinateSystem; if (!cs) return false;
      const P = (q) => cs.dataToPoint(q);
      const hi = el._hiGid || null;
      a.series.forEach((s, si) => {
        const sm = model.getSeriesByIndex(si); if (!sm) return;
        const d = sm.getData(); const n0 = d.count();
        if (si < top.length) {
          const r = top[si];
          // 看不見的軌跡（總覽小時鐘的非焦點；桌機卡片 2026-09-25 起非焦點也畫淡腳印，baseOp 不是 0）只搬折線、不搬腳印：
          // 折線很便宜（48 點），而且滑到它時 highlightClock 會把整條打開 —— 尖端要跟點在一起
          const hidden = s.baseOp === 0 && hi !== r.gid;
          const pts = r._ptsCur; if (!pts || pts.length < 2) return;
          const px = pts.map(P), n = px.length;
          const view = c.getViewOfSeriesModel(sm), poly = view && view._polyline;
          if (poly && poly.shape && poly.shape.points && poly.shape.points.length === n * 2) {
            const arr = new Float32Array(n * 2);
            px.forEach((q, k) => { arr[2 * k] = q[0]; arr[2 * k + 1] = q[1]; });
            poly.setShape('points', arr);
          }
          if (hidden) return;
          // 腳印：照目標那一版的「弧長比例」（trailDeco 記在 fu）擺到此刻這條路上，腳尖跟著路轉
          const cum = [0];
          for (let k = 1; k < n; k++) cum.push(cum[k - 1] + Math.hypot(px[k][0] - px[k - 1][0], px[k][1] - px[k - 1][1]));
          const total = cum[n - 1];
          for (let k = 0; k < n0; k++) {
            const raw = d.getRawDataItem(k); if (!raw || raw.fu == null) continue;
            const g = d.getItemGraphicEl(k); if (!g) continue;
            const want = raw.fu * total; let j = 1;
            while (j < n - 1 && cum[j] < want) j++;
            const seg = cum[j] - cum[j - 1] || 1, u = Math.max(0, Math.min(1, (want - cum[j - 1]) / seg));
            moveTo(g, px[j - 1][0] + (px[j][0] - px[j - 1][0]) * u, px[j - 1][1] + (px[j][1] - px[j - 1][1]) * u);
            const A = px[Math.max(0, j - 3)], B = px[Math.min(n - 1, j + 2)];
            const ch = g.childAt && g.childAt(0);
            if (ch && Math.hypot(B[0] - A[0], B[1] - A[1]) > 0.5) {
              // ECharts：子路徑 rotation ＝ symbolRotate（度→弧度）；symbolRotate ＝ 前進方向（y 朝上）− 90°
              ch.rotation = (Math.atan2(-(B[1] - A[1]), B[0] - A[0]) * 180 / Math.PI - 90) * Math.PI / 180; ch.markRedraw();
            }
          }
          return;
        }
        if (si === iLive) {                  // 即時箭頭：補間中先藏起來，到位才出現（它的兩端是「收盤 → 現在」，移動中畫會亂指）
          for (let j = 0; j < n0; j++) { const g = d.getItemGraphicEl(j); if (g && g.ignore !== (e < 1)) { g.ignore = e < 1; g.markRedraw(); } }
          return;
        }
        if (si === iEff) {
          for (let j = 0; j < n0; j++) { const g = d.getItemGraphicEl(j), r = a.liveArr[j]; if (g && r) { const q = P(r._pt); moveTo(g, q[0], q[1]); } }
          return;
        }
        if (si === iRing) {
          for (let j = 0; j < n0; j++) { const g = d.getItemGraphicEl(j), r = a.movedArr[j];
            if (g && r && g.setShape) { const q = P(r._pt); g.setShape({ cx: q[0], cy: q[1] }); } }
          return;
        }
        if (s.type === 'scatter') {
          /* ⚠ 用索引對人，不用 raw.row：ECharts 收 option 時會把 data 裡的純物件深拷貝一份，
             getRawDataItem().row 是**拷貝**，不是這裡的 top 列（第一次就踩到：補間算好了，點卻動也不動）。
             族群 series 的第 j 顆 ＝ top[j]、個股 series 的第 j 顆 ＝ top[nG + j]（renderRotClock 排好的順序）。*/
          const off = s.name === '個股' ? nG : 0;
          for (let j = 0; j < n0; j++) {
            const r = top[off + j], g = d.getItemGraphicEl(j);
            if (!r || !g) continue;
            const q = P(r._pt), q1 = P(r.p);
            moveTo(g, q[0], q[1]);
            const sp = g.childAt && g.childAt(0);
            if (sp) shiftLbl(sp, off + j, [q[0] - q1[0], q[1] - q1[1]]);
          }
        }
      });
      try { c.getZr().refreshImmediately(); } catch (err) { /* 下一幀照樣會畫 */ }
      el._twDisp = { p: top.map(r => r._pt), pts: top.map(r => r._ptsCur), lbl: e < 1 ? { ...(rotLbl[id] || {}), ...curLbl } : (rotLbl[id] || {}) };
      return true;
    };
    const settle = () => {                 // 不補間：畫面＝目標
      if (el._twRaf) { cancelAnimationFrame(el._twRaf); el._twRaf = 0; }
      el._twT = null; rotLblCur[id] = null;
      top.forEach(r => { r._pt = r.p; r._ptsCur = (r._tf && r._tf.pts) || []; });
      el._twDisp = { p: target.p, pts: target.pts, lbl: rotLbl[id] || {} };
    };
    // 目標沒變、補間還在跑（例如即時那一輪重畫了同一個位置）：接著跑，只把畫筆換成這一輪的
    if (same && run && el._twRaf) { run.paint = paint; paint(run.t0 == null ? 0 : run.ease(Math.min(1, (performance.now() - run.t0) / run.dur)), run.from); return; }
    if (!a.sameShape || a.reduce || !disp || same || !prevT || prevT.shape !== target.shape) { settle(); return; }
    const now = performance.now();
    // 今日時間軸播放中一律視為接續（機器忙、一格畫得比 420ms 久時，不要掉回「單次補間」變成走一步停一下）
    const chained = !!(run && el._twRaf) || (now - (el._twEndAt || 0) < 150) || !!(window.Tape && Tape.playing);
    if (el._twRaf) { cancelAnimationFrame(el._twRaf); el._twRaf = 0; }
    /* t0 從「第一個 rAF」才開始算，不是從這裡：重畫之後的第一幀要付 ECharts 整張重繪的錢（本機忙的時候 300～400ms），
       從這裡起算的話那一幀就把 400ms 吃光，畫面直接跳到終點 —— 驗收量到過「29 幀裡 0 幀在中間」。*/
    const T = { from: disp, t0: null, dur: chained ? ROT_ANIM_MS / playSpd() : ROT_TW_MS, ease: chained ? (u) => u : rotEase,
      paint, frames: 0, maxGap: 0, lastT: now, chained };
    el._twT = T;
    const S = el._twStat || (el._twStat = { tweens: 0, frames: 0, ms: 0, maxGap: 0, last: null });
    S.tweens++;
    paint(0, T.from);
    const step = () => {
      el._twRaf = 0;
      if (el._twT !== T || !el.isConnected) return;
      const t = performance.now();
      T.maxGap = Math.max(T.maxGap, t - T.lastT); T.lastT = t; T.frames++;
      if (T.t0 == null) T.t0 = t;
      const u = Math.min(1, (t - T.t0) / T.dur);
      const pt0 = performance.now();
      if (T.paint(T.ease(u), T.from) === false) { el._twT = null; rotLblCur[id] = null; return; }
      T.paintMs = (T.paintMs || 0) + performance.now() - pt0;
      if (u < 1) { el._twRaf = requestAnimationFrame(step); return; }
      el._twT = null; el._twEndAt = t;
      S.frames += T.frames; S.ms += t - T.t0; S.maxGap = Math.max(S.maxGap, T.maxGap);
      S.last = { frames: T.frames, ms: Math.round(t - T.t0), maxGap: Math.round(T.maxGap), chained: T.chained,
        fps: +(T.frames / Math.max(1, (t - T.t0) / 1000)).toFixed(1), paintMs: +((T.paintMs || 0) / Math.max(1, T.frames)).toFixed(1) };
    };
    el._twRaf = requestAnimationFrame(step);
  }
  /* ================================================================ 設計系統 v2 第 5 批（輪動時鐘）
     規格：docs/design_system_v2.md §3.2。Andy：「輪動階段、資金分流樹 優化圖表，需要更生動點」。
     「生動」在這裡的定義是**三秒內讀得出誰在哪一段、誰剛換段**，不是加特效：
       ① 象限底色分三圈（離圓心越遠＝跟大盤差越多，變成看得見的層次）
       ② 焦點族群（佔比前 3 ＋ 最近 5 個交易日換過段的，最多 6 個）畫實的軌跡、名字用粗體深字
          （2026-09-25 起非焦點也畫，淡、小、疏 —— ROT_REST_*），
          其餘退到 70%；「全部」模式就是原本的畫法（入口在「顯示軌跡」旁邊）
       ③ 軌跡由舊到新漸強（15% → 90%）、最新一段畫方向箭頭、每 5 個交易日一顆小點（點距大＝跑得快）
       ④ 剛換段的族群外圈一圈 2px 階段色環（靜態，不閃；取代原本的 shadowBlur 發光）
       ⑤ 容器窄於 560px 改「編號模式」：圖上只寫編號，名字列在圖下方依象限分組的清單
          （2026-09-24 以前 390px 會把 13 個名字擠成左緣一直排，壓在圓盤上）。*/
  const ROT_FOCUS_MAX = 6;             // 焦點族群上限
  /* 非焦點族群的腳印（2026-09-25，Andy：「為何不是每個點都有軌跡」）：
     不透明度 .35（深淺兩種主題下都還讀得出顏色屬於哪一段，但明顯退在焦點後面）、腳印縮成 78%。*/
  const ROT_REST_OP = 0.35;
  /* 刻度圈的標字（2026-10-04 平方根尺度）：[今天最大偏離的幾成, 字]。半徑＝√f × maxR，所以 25% 落在半徑一半那圈。*/
  const ROT_RING_LBL = [[0.25, '25%'], [1, '100%']];
  /* 擁擠時非焦點腳印再退一階：落在半徑 50% 內、而且那一圈裡擠了 ≥ ROT_CROWD_N 顆點時，
     透明度 ×ROT_CROWD_OP。滑到／點到它（highlightClock）照舊拉到 1，所以「要看的時候看得到」。*/
  const ROT_CROWD_N = 6;
  const ROT_CROWD_OP = 0.5;
  const ROT_REST_SZ = 0.78;
  const ROT_REST_GAP = 2;              // 非焦點腳印的間距倍數（每兩步畫一步）
  const rotM4 = () => document.documentElement.classList.contains('m4');   // 手機 v2：輪盤用完整版（見 renderClock 的 numMode）
  const ROT_NUM_W = 560;               // 容器窄於這個寬度 → 編號模式
  /* 象限底色的徑向漸層（2026-09-24 取代第 5 批的三圈硬邊色塊）：[深色, 淺色] × [圓心, 半圈虛線, 外圈虛線, 盤緣]。
     中間兩個錨點取第 5 批三圈的中間值，讀起來的「深淺」跟三圈版一致，只是變成平順過渡。*/
  const ROT_GRAD_A = [[.02, .10, .17, .24], [.015, .08, .14, .21]];
  /* ★ 2026-09-24 晚（Andy 給了參考檔「原站風格雷達 × 淡淡掃描特效」：「足跡輪盤依據我提供的內容進行參考改版」；
       CEO 更正：「並非全部照抄，而是風格樣貌大致那樣，你自己要注意原來既有功能配置」；
       另一條：「手機部分先暫停，等電腦版OK在執行」）。
     所以這一版的新長相**只在桌機（視窗 > 820px）**：手機照舊是上一版（水滴點、細刻度、鞋印），版面與編號模式都不動。
     參考檔取的是**長相**：象限色塊濃一點（它是 .42～.45 的深色調，換算到我們的階段色約等於 .22 的平塗）、
     三圈虛線、十字軸、盤緣 72 刻羅盤刻度、深底＋象限色框的膠囊徽章、淡淡的旋轉掃描、掃到的點冒一圈聲納、
     前掌＋腳跟的幾何小腳印、點＝發光核心＋1px 白外圈、名字寫成點右側的小膠囊。
     它的版面（頂列、全螢幕 canvas、底部說明）不搬 —— 我們的篩選、時間軸、即時、面板、放大全部照舊。
     象限底色仍然保留「離圓心越遠越濃」的徑向漸層（Andy 同一天稍早要的「分層需要漸層」），
     只是整體拉到參考檔的濃度：圓心 .12 → 盤緣 .27（淺色主題 .07 → .18，淺底上同樣的 α 會顯得重很多）。*/
  const ROT_GRAD_V2 = [[.12, .17, .22, .27], [.07, .10, .14, .18]];
  /* ★ 2026-10-09（Andy：「資金輪動直接是完整版」「顏色風格都要一樣」）：手機 v2（html.m4）也算「桌機長相」——
     發光核心＋白外圈、名字膠囊、掃描、桌機的盤高公式全部同一套，只有尺寸跟著寬度縮。
     舊的 ≤820 手機長相（水滴點、無掃描）只剩「桌機視窗拉窄到 ≤820」這條路會用到，桌機行為不變。*/
  const rotDesk = () => { if (rotM4()) return true; try { return !window.matchMedia('(max-width:820px)').matches; } catch (e) { return true; } };
  const rotNum = {};                   // 圖表 id → 這一輪是不是編號模式
  /* 白字／深字寫在點裡夠不夠清楚（≥ 4.5:1）。點的顏色是 mixHex 混出來的 #rrggbb；
     靠圓心的點被調淡過，白字常常不夠 —— 那種就換深字，兩種都不夠就寫在點外面。*/
  const rotLum = (hex) => {
    const h = String(hex || '').replace('#', '');
    if (!/^[0-9a-f]{6}$/i.test(h)) return null;
    const f = (i) => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); };
    return .2126 * f(0) + .7152 * f(2) + .0722 * f(4);
  };
  const rotInkOn = (hex) => {
    const L0 = rotLum(hex); if (L0 == null) return null;
    const cr = (a, b) => (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
    if (cr(1, L0) >= 4.5) return '#ffffff';
    const Li = rotLum(CH.ink);
    return Li != null && cr(Li, L0) >= 4.5 ? CH.ink : null;
  };
  // N3：上一次畫的是哪一組族群 —— 一樣就用 merge（點會自己走過去），不一樣才 notMerge
  // （同上：以圖表 id 當 key，兩張圖不可以共用一個指紋，否則會互相逼對方 notMerge）
  const rotLastShape = {};

  /* 左右兩欄＋引線的排版（和 3D 剖析圖 E1 同一套）。
     先把每個點用 convertToPixel 轉成像素座標，依 x 分左右欄；
     欄內由上而下擺，擠不下就往下推，推到底再由下往上收，最後夾在畫布內。
     回傳 {dataIndex: {side, x, y, px, py, rect}}；rect 是給驗收量重疊用的。*/
  function layoutRotLabels(c, el, pts) {
    const out = {};
    if (!c || !el) return out;
    const W = el.clientWidth || 0, H = el.clientHeight || 0;
    if (!W || !H) return out;
    const si = (c.getOption().series || []).findIndex(x => x.type === 'scatter');
    if (si < 0) return out;
    const LH = LBL_FS + 5.5;                 // 一行的高度（含行距）
    const PAD = 6;
    const wide = (name) => Math.min(W * 0.34, 10 + String(name).length * (LBL_FS * 1.02));
    const px = [];
    pts.forEach((r, i) => {
      let q;
      try { q = c.convertToPixel({ seriesIndex: si }, [r.p[0], r.p[1]]); }
      catch (e) { q = null; }
      if (!q || !isFinite(q[0]) || !isFinite(q[1])) return;
      px.push({ i, x: q[0], y: q[1], name: r.lbl || r.name });
    });
    const cx = W / 2;
    const cols = { left: px.filter(p => p.x < cx), right: px.filter(p => p.x >= cx) };
    Object.keys(cols).forEach(side => {
      const arr = cols[side].sort((a, b) => a.y - b.y);
      let prev = -Infinity;
      arr.forEach(p => { p.ly = Math.max(p.y, prev + LH); prev = p.ly; });     // 由上而下擺
      let next = H - PAD - LH / 2;
      for (let k = arr.length - 1; k >= 0; k--) { arr[k].ly = Math.min(arr[k].ly, next); next = arr[k].ly - LH; }
      arr.forEach(p => { p.ly = Math.max(PAD + LH / 2, Math.min(H - PAD - LH / 2, p.ly)); });  // 夾在畫布內
      /* ★ 對齊方向不能反。
         左欄的錨點在左緣，文字要**往右**長（align:left）；右欄錨點在右緣，往左長（align:right）。
         寫反的話左欄會從 x=6 往左長成負座標、右欄會超出畫布右緣 ——
         2026-09-18 第一次跑 _uitest 就是被「每個族群名稱都在畫布內」這條抓到的。*/
      const lx = side === 'left' ? PAD : W - PAD;
      arr.forEach(p => {
        const w = wide(p.name);
        out[p.i] = { side, x: lx, y: p.ly, px: p.x, py: p.y,
          rect: { x: side === 'left' ? lx : lx - w, y: p.ly - LH / 2, w, h: LH, name: p.name } };
      });
    });
    return out;
  }

  /* 編號模式的排版（容器 < ROT_NUM_W，設計系統 v2 §3.2-5）。
     為什麼不沿用左右兩欄：390px 的手機上盤面佔掉大半寬度，兩欄各只剩 40～60px，
     13 個名字只能疊成左緣一直排、還壓到盤面與「落後 16」象限卡 —— 那是 2026-09-24 以前的樣子。
     改成圖上只寫編號（1＝成交值佔比最大），名字列在圖下方的清單（renderRotNumList），資訊一個都沒少。
     擺法（照編號順序，大的族群先挑位置）：
       ① 點的直徑 ≥ 18 而且字在點上讀得清楚（rotInkOn ≥ 4.5:1）→ 編號寫在點裡
       ② 否則在點的外側找空位：先試「離圓心的方向」，再左右各轉 30° 一路試到 12 個方向，
          距離由近到遠；第一輪連別的點也要避開，找不到才只避開已經放好的編號
       ③ 距離拉遠的才畫引線（lead），貼著點的不畫
     象限卡（HTML 蓋在盤上，.rotquads）也當成障礙物，不然編號會躲在卡片底下。*/
  function layoutRotNums(c, el, pts, quads) {
    const out = {};
    if (!c || !el) return out;
    const W = el.clientWidth || 0, H = el.clientHeight || 0;
    if (!W || !H) return out;
    const si = (c.getOption().series || []).findIndex(x => x.type === 'scatter');
    if (si < 0) return out;
    const PAD = 4, LH = 16;
    const px = [];
    pts.forEach((r, i) => {
      let q;
      try { q = c.convertToPixel({ seriesIndex: si }, [r.p[0], r.p[1]]); }
      catch (e) { q = null; }
      if (!q || !isFinite(q[0]) || !isFinite(q[1])) return;
      px.push({ i, x: q[0], y: q[1], rr: (r.sz || 10) / 2, num: String(i + 1), col: r.dotCol });
    });
    const cx = W / 2, cy = H / 2;
    const obst = [];
    if (quads) {
      const Dq = rotGeo(W, H, false).D;
      [45, 135, 225, 315].forEach(a => {
        const t = a * Math.PI / 180;
        const x = cx + Math.cos(t) * Dq, y = cy - Math.sin(t) * Dq;
        obst.push({ x: x - 40, y: y - 16, w: 80, h: 32 });
      });
    }
    const placed = [];
    const hitR = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
    const hitC = (a, p) => {
      const nx = Math.max(a.x, Math.min(p.x, a.x + a.w)), ny = Math.max(a.y, Math.min(p.y, a.y + a.h));
      return (nx - p.x) ** 2 + (ny - p.y) ** 2 < (p.rr + 1) ** 2;
    };
    const inCanvas = (a) => a.x >= PAD && a.y >= PAD && a.x + a.w <= W - PAD && a.y + a.h <= H - PAD;
    px.forEach(p => {
      const w = Math.max(14, Math.ceil(hmTextW(p.num, 12)) + 6), h = LH;
      let best = null;
      const inkIn = p.rr * 2 >= 18 ? rotInkOn(p.col) : null;
      if (inkIn) {
        const a = { x: p.x - w / 2, y: p.y - h / 2, w, h };
        if (!placed.some(b => hitR(a, b))) best = { a, inside: true, ink: inkIn };
      }
      const out0 = Math.atan2(p.y - cy, p.x - cx);
      for (let pass = 0; pass < 2 && !best; pass++) {
        for (const gap of [2, 8, 15, 24, 34, 46]) {
          for (let k = 0; k < 12 && !best; k++) {
            const t = out0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.PI / 6;
            const dx = Math.cos(t), dy = Math.sin(t);
            const d = p.rr + gap + Math.abs(dx) * w / 2 + Math.abs(dy) * h / 2;
            const a = { x: p.x + dx * d - w / 2, y: p.y + dy * d - h / 2, w, h };
            if (!inCanvas(a) || placed.some(b => hitR(a, b)) || obst.some(b => hitR(a, b))) continue;
            if (pass === 0 && px.some(q => q !== p && hitC(a, q))) continue;
            best = { a, inside: false, lead: gap > 8 };
          }
          if (best) break;
        }
      }
      if (!best) {                               // 極端擠：放在點的外側、夾進畫布（寧可貼近也不要丟掉編號）
        const d = p.rr + 4 + w / 2;
        let x = p.x + Math.cos(out0) * d - w / 2, y = p.y + Math.sin(out0) * d - h / 2;
        x = Math.max(PAD, Math.min(W - PAD - w, x)); y = Math.max(PAD, Math.min(H - PAD - h, y));
        best = { a: { x, y, w, h }, inside: false, lead: true };
      }
      placed.push(best.a);
      const a = best.a;
      // 引線接到編號框離點最近的那個邊上（不要穿過字）
      const ex = Math.max(a.x, Math.min(p.x, a.x + a.w)), ey = Math.max(a.y, Math.min(p.y, a.y + a.h));
      out[p.i] = { side: 'num', x: a.x + a.w / 2, y: a.y + a.h / 2, px: p.x, py: p.y,
        inside: best.inside, ink: best.ink || null, lead: !!best.lead, ex, ey,
        rect: { x: a.x, y: a.y, w: a.w, h: a.h, name: p.num } };
    });
    return out;
  }
  /* ★ 2026-09-24 寬畫面的名字改成「貼著點寫、寫不下就不寫」（Andy：「輪動時鐘內的資訊並沒有修正，
     為何看起來排版還是很糟糕」—— 他截圖裡的是左緣一整排名字、十幾條引線從盤面拉過去交叉成一團）。

     舊做法（左右兩欄＋引線）的毛病是結構性的，不是參數沒調好：
       盤面左下那一團常常擠著 10 顆點，兩欄排法會把 10 個名字疊成左緣一直排，
       每條引線從點拉到欄位 —— 點在團裡、名字在欄位裡依 y 排序，兩者的順序對不上，引線一定交叉。
     新做法（寬度 ≥ 560px；窄畫面照舊是編號模式）：
       ① **焦點族群**（佔比前 3 ＋ 最近換段的，≤ 6 個，就是畫軌跡的那幾個）＋ 使用者點開的個股：
          一定寫名字，貼著點找空位（12 個方向 × 由近到遠），離點遠了才畫一條短引線；
          真的找不到空位才退回舊的兩欄排法（只有這幾個，不會排成一整列）。
       ② **其他族群**：只在「點的旁邊剛好有空位、而且不壓到任何一顆點」時才寫（不畫引線）；
          寫不下就不寫 —— 滑過那顆點會跳出提示框（有名字與數字），點象限卡的清單也列得到它。
       名字與名字、名字與點、名字與象限卡都不准重疊；引線只有焦點才有、而且很短，不會交叉成一團。
     回傳的格式和 layoutRotNums 一樣（side:'num'），rotLabelAt 共用同一段查表。*/
  function layoutRotNear(c, el, pts, isF, quads) {
    const out = {};
    if (!c || !el) return out;
    const W = el.clientWidth || 0, H = el.clientHeight || 0;
    if (!W || !H) return out;
    const si = (c.getOption().series || []).findIndex(x => x.type === 'scatter');
    if (si < 0) return out;
    /* 桌機的名字是膠囊（上下 2、左右 5 的內距 ＋ 1px 邊），佔的框比純文字大一圈；排版要用真正的大小才不會疊。*/
    const cap = rotDesk();
    const PAD = 4, LH = LBL_FS + (cap ? 9 : 5);
    const px = [];
    pts.forEach((r, i) => {
      let q;
      try { q = c.convertToPixel({ seriesIndex: si }, [r.p[0], r.p[1]]); } catch (e) { q = null; }
      if (!q || !isFinite(q[0]) || !isFinite(q[1])) return;
      const name = r.isStock ? (r.lbl || r.name) : r.name;
      px.push({ i, x: q[0], y: q[1], rr: (r.sz || 10) / 2, name: String(name || ''), f: isF(r) });
    });
    const cx = W / 2, cy = H / 2;
    const obst = [];
    if (quads) {
      const Dq = rotGeo(W, H, false).D;
      [45, 135, 225, 315].forEach(a => {
        const t = a * Math.PI / 180;
        const x = cx + Math.cos(t) * Dq, y = cy - Math.sin(t) * Dq;
        obst.push({ x: x - ROT_CHIP_W / 2, y: y - ROT_CHIP_H / 2, w: ROT_CHIP_W, h: ROT_CHIP_H });
      });
    }
    /* ★ 2026-10-27（Andy：800px 的「100%」環標偶發壓到點標，例如「玻璃陶瓷」）：
       刻度圈的標字（ROT_RING_LBL，畫在每圈正上方偏右）以前沒當障礙物，點標避讓只閃象限卡，
       名字正好落在 12 點鐘方向時就會疊上去。環標的位置跟 renderItem 同一組算式：
       x 從圓心右 4px 起、文字底邊在圈上方 2px、字級 11；四周各多留 2px 呼吸空間。 */
    ROT_RING_LBL.forEach(([f, t]) => {
      let q; try { q = c.convertToPixel({ seriesIndex: si }, [Math.sqrt(f) * CLOCK_MAXR, 90]); } catch (e) { q = null; }
      if (!q || !isFinite(q[1])) return;
      const tw = Math.ceil(hmTextW(t, 11)) + 2, th = 14;
      obst.push({ x: cx + 4 - 2, y: q[1] - 2 - th - 2, w: tw + 4, h: th + 4 });
    });
    const placed = [];
    const hitR = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
    const hitC = (a, p) => {
      const nx = Math.max(a.x, Math.min(p.x, a.x + a.w)), ny = Math.max(a.y, Math.min(p.y, a.y + a.h));
      return (nx - p.x) ** 2 + (ny - p.y) ** 2 < (p.rr + 2) ** 2;
    };
    const inCanvas = (a) => a.x >= PAD && a.y >= PAD && a.x + a.w <= W - PAD && a.y + a.h <= H - PAD;
    const tryAt = (p, w, h, gaps, strictDots) => {
      const out0 = Math.atan2(p.y - cy, p.x - cx);
      // 先試水平兩側（中文橫寫，左右擺最不擋），再往外側一路轉
      // 桌機照參考檔先試右側（名字膠囊掛在點的右邊），再試左側與外側
      const dirs = cap ? [0, Math.PI, out0] : [p.x >= cx ? 0 : Math.PI, p.x >= cx ? Math.PI : 0, out0];
      for (let k = 1; k <= 6; k++) { dirs.push(out0 + k * Math.PI / 6); dirs.push(out0 - k * Math.PI / 6); }
      for (const gap of gaps) {
        for (const t of dirs) {
          const dx = Math.cos(t), dy = Math.sin(t);
          const d = p.rr + gap + Math.abs(dx) * w / 2 + Math.abs(dy) * h / 2;
          const a = { x: p.x + dx * d - w / 2, y: p.y + dy * d - h / 2, w, h };
          if (!inCanvas(a) || placed.some(b => hitR(a, b)) || obst.some(b => hitR(a, b))) continue;
          if (strictDots && px.some(q => q !== p && hitC(a, q))) continue;
          if (hitC(a, p)) continue;
          return { a, gap };
        }
      }
      return null;
    };
    const put = (p, a, lead) => {
      placed.push(a);
      const ex = Math.max(a.x, Math.min(p.x, a.x + a.w)), ey = Math.max(a.y, Math.min(p.y, a.y + a.h));
      out[p.i] = { side: 'num', x: a.x + a.w / 2, y: a.y + a.h / 2, px: p.x, py: p.y,
        inside: false, ink: null, lead, ex, ey, rect: { x: a.x, y: a.y, w: a.w, h: a.h, name: p.name } };
    };
    const wOf = (p) => Math.ceil(hmTextW(p.name, LBL_FS) * (p.f ? 1.06 : 1)) + (cap ? 14 : 6);
    // ① 焦點（依佔比；pts 本來就照佔比排、個股在後）
    const left = [];
    px.filter(p => p.f).forEach(p => {
      const w = wOf(p);
      const hit = tryAt(p, w, LH, [2, 6, 12, 20, 30, 42], true) || tryAt(p, w, LH, [2, 6, 12, 20, 30, 42, 56], false);
      if (hit) put(p, hit.a, hit.gap > 8); else left.push(p);
    });
    // 退路：找不到空位的焦點排到最近的那一側邊欄（只有這幾個，不會排成一整列）
    left.forEach(p => {
      const w = wOf(p), side = p.x < cx ? 'left' : 'right';
      const x = side === 'left' ? PAD : W - PAD - w;
      let y = Math.max(PAD, Math.min(H - PAD - LH, p.y - LH / 2));
      for (let k = 0; k < 40 && placed.some(b => hitR({ x, y, w, h: LH }, b)); k++) y = Math.min(H - PAD - LH, y + LH);
      put(p, { x, y, w, h: LH }, true);
    });
    // ② 其他：貼著點、不壓任何點、不畫引線；寫不下就不寫
    px.filter(p => !p.f).forEach(p => {
      const hit = tryAt(p, wOf(p), LH, [2, 5], true);
      if (hit) put(p, hit.a, false);
    });
    return out;
  }
  /* 標籤排版查表（兩個 scatter series 共用；`k` 是在 rotLbl 裡的索引）。*/
  const rotLabelAt = (id, k) => {
    // 補間中（rotTween）查「此刻」那一張表：名字膠囊跟著點一起走，到終點時兩張表完全相同
    const m = (rotLblCur[id] || rotLbl[id] || {})[k];
    if (!m) return {};
    if (m.side === 'num') {
      return { x: m.x, y: m.y, align: 'center', verticalAlign: 'middle',
        labelLinePoints: m.lead ? [[m.px, m.py], [m.ex, m.ey]] : [[m.x, m.y], [m.x, m.y]] };
    }
    // 左欄往右長、右欄往左長（見 layoutRotLabels 的註解）
    const align = m.side === 'left' ? 'left' : 'right';
    // 引線從點拉到文字的「內側」那一端，不要穿過文字
    const tip = m.side === 'left' ? m.x + m.rect.w + 4 : m.x - m.rect.w - 4;
    return { x: m.x, y: m.y, align, verticalAlign: 'middle',
      labelLinePoints: [[m.px, m.py], [tip, m.y], [m.side === 'left' ? m.x + m.rect.w : m.x - m.rect.w, m.y]] };
  };

  /* 編號模式的名字清單：依象限分四組，每一格「編號＋名字」，點一下＝在圖上只亮那一顆。
     卡片那張掛在 #rotClockWrap 裡（時鐘正下方），放大視窗那張掛在 #zoomTools
     （#zoomBody 的父層 .zb 是 flex，而且驗收鎖了「.zb 只有一個孩子」——那是 E2 的教訓）。*/
  function renderRotNumList(el, id, top, numMode, isF) {
    const host = id === 'zoomBody' ? $('#zoomTools') : el.parentNode;
    if (!host) return;
    let box = host.querySelector(`.rotnums[data-for="${id}"]`);
    if (!numMode) { if (box) box.remove(); return; }
    if (!box) { box = document.createElement('div'); box.className = 'rotnums'; box.dataset.for = id; host.appendChild(box); }
    const by = {};
    top.forEach((r, i) => { (by[r.stage] = by[r.stage] || []).push([r, i + 1]); });
    box.innerHTML = '<div class="rnh">圖上的編號 <small>1＝成交值佔比最大</small></div>'
      + STAGE_ORDER.filter(k => by[k]).map(k => `<div class="rnq" style="--c:${STAGE[k].color}"><b>${STAGE[k].name}</b>`
        + `<span class="rnl">${by[k].map(([r, n]) => `<button type="button" class="rni${isF(r) ? ' f' : ''}" data-gid="${fmt.esc(r.gid)}"`
          + ` data-n="${n}" aria-pressed="false"><i>${n}</i>${fmt.esc(r.isStock ? (r.lbl || r.name) : r.name)}</button>`).join('')}</span></div>`).join('');
    const mark = () => $$('.rni', box).forEach(b => {
      const on = !!el._numSel && b.dataset.gid === el._numSel;
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    $$('.rni', box).forEach(b => b.onclick = () => {
      el._numSel = el._numSel === b.dataset.gid ? null : b.dataset.gid;
      highlightClock(el._numSel || (id === 'rotClock' ? rankSel : null), id);
      mark();
    });
    // 重畫（播放、篩選）之後把「上一次點的那一個」補回來；不在盤上了就清掉
    if (el._numSel && !top.some(r => r.gid === el._numSel)) el._numSel = null;
    mark();
    if (el._numSel) requestAnimationFrame(() => highlightClock(el._numSel, id));
  }

  /* opts（2026-09-18 Andy 圖二、2026-09-20 Andy A4／E1～E3）：
       pick   Set|null  只看這幾個族群（篩選）；null＝全部
       frame  int       **看哪一天**：大圈移到「第 frame 天前」那一天的座標；0＝今天
       span   int       軌跡要畫幾天（預設＝back）
       trail  bool      軌跡開關（false＝線還在但資料清空，A4 第 7 條「軌跡可以開啟關閉」）
       chips  bool      要不要在圖下方掛族群晶片列（**只有卡片上的時鐘要**）
       expose bool      要不要把這張圖的量測值寫到 window.App（驗收用；只有卡片那張寫）

     ★ chips / expose 是旗標不是 id 比對（E2）：放大視窗的容器 id 是 `zoomBody`，
       以前那段 `if (!compact) groupChips(...)` 對它也成立，於是放大視窗裡被塞進一排
       綁在**卡片** rankSel 上的族群晶片 —— 實測 #zoomBody 704×756、那排晶片 704×748，
       放大視窗一半的版面被吃掉，而且按下去對放大的那張圖完全沒有作用。
       用 id 字串擋只是把同一個坑換個位置埋，所以改成由呼叫端明講要不要。

     ★ A4 第 7 條把這支拉Bar 的語意從「畫多長」換成「看哪一天」之後，
       正規化的尺度**一定要固定**，不能再用「當下這一幀的最大偏離量」。
       理由：尺度一變，所有族群的座標會同時被重新縮放 ——
       使用者看到的是「我只是往前拉一天，整盤東西全部跳了一下」，
       那正是 Andy 講的「一天的差距在圖上卻是各種歪曲」的另一半。
       所以尺度改成用**整段軌跡的最大偏離量**算一次，刷動期間完全不動。*/
  /* 回放：把每個族群的位置換成 trail 裡「frame 天前」那一筆。
     trail 是 [日期, rs_ratio, rs_mom] 由舊到新，所以第 k 天前＝倒數第 k+1 筆。

     ★ 2026-09-20：frame 允許**小數**。拖曳與播放時 ECharts 會自己在相鄰兩天之間補間，
       但「軌跡要畫到哪裡」必須跟大圈站在同一個位置上，所以兩邊共用這一支取值，
       小數就在相鄰兩筆之間線性內插。回傳的第 4 個值是「由舊到新的索引」，
       軌跡那一段要用它決定畫到哪裡為止。
     ★ 2026-09-23 從 renderRotClock 裡提到模組層：輪動階段看板併進時鐘之後，
       象限卡的計數與展開面板也要跟著「看哪一天」走 —— 兩邊各寫一份取值公式，
       刷時間軸時就會出現「點已經走到領先、象限卡還寫著落後」。*/
  const rotAtFrame = (t, f) => {
    const n = t.length; if (!n) return null;
    const idx = Math.max(0, Math.min(n - 1, n - 1 - f));
    const i0 = Math.floor(idx), i1 = Math.min(n - 1, i0 + 1), u = idx - i0;
    const a = t[i0], b = t[i1];
    return [a[0], a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u, idx];
  };

  /* ================================================================ 水滴＋水波（Andy 2026-09-24）
     原話：「幫我將輪動時鐘結合水滴這概念，我當他移動會有水波文，試試看這特效」。
     ① 水滴：族群點改成帶高光的徑向漸層 —— 左上一小塊亮、主體是原本的深淺色（離圓心越遠越濃那條規則不變）、
        邊緣略透明。高光刻意小而偏左上：手機編號模式把編號寫在點的正中央，中央一定要是原色，白字的對比才不會掉。
     ② 水波：點**真的挪了位置**（播放、拖時間軸、即時更新）時，在它出發的位置泛起兩圈往外擴散、淡出的漣漪，
        像水滴劃過水面留下的波紋。靜止時一圈都不冒（Andy 以前明確不要閃爍、脈動）。
        · 單次 820ms、第二圈晚 170ms 出發；同一顆點 200ms 內只冒一次；全圖同時最多 48 圈（16 顆 × 播放 420ms 一步
          × 820ms 壽命 ≈ 32 圈，48 是上限不是常態）。
        · 畫在一張疊在圖上的透明 canvas（pointer-events:none），**不進 ECharts 的 option** ——
          驗收認 series 的順序與數量（即時位移是第一個 custom、每個族群一條 line），疊層完全不碰它們。
        · 關得掉：時鐘工具列「水波」勾選框（記在 tw.rot.ripple，預設開）；總覽的小時鐘一律不冒（總覽 Andy 不要動畫）；
          系統開了「減少動態效果」一律不冒。
        · 不受「動效 ≤ 240ms」那條限制：那條管的是介面過場，這是 Andy 指名要的效果（CEO 2026-09-24 轉達）。*/
  const RIP_LIFE = 820, RIP_GAP = 170, RIP_MAX = 48, RIP_MIN_PX = 1.2, RIP_THROTTLE = 200;
  const rotDrop = (col) => ({ type: 'radial', x: 0.34, y: 0.3, r: 0.9, colorStops: [
    { offset: 0, color: hexA(mixHex(col, '#ffffff', theme() === 'light' ? .55 : .6), .98) },
    { offset: 0.28, color: col }, { offset: 0.82, color: col }, { offset: 1, color: hexA(col, .7) }] });
  function rotRippleOn(id, compact, reduce) {
    if (compact || id === 'rotClockMini' || reduce) return false;
    return !!ROT.ripple;
  }
  function rotScanOn(id, compact, reduce) {
    if (compact || id === 'rotClockMini' || reduce || !rotDesk()) return false;
    return !!ROT.scan;
  }
  function rotRipple(el, top, geo, sameShape, on, isF) {
    if (!el) return;
    const S = el._rip || (el._rip = { prev: {}, last: {}, list: [], spawned: 0, raf: 0 });
    const now = performance.now();
    const xyOf = (p) => { const t = p[1] * Math.PI / 180, rr = p[0] * geo.k; return [geo.cx + rr * Math.cos(t), geo.cy - rr * Math.sin(t)]; };
    const next = {};
    top.forEach(r => {
      if (!r || !r.p) return;
      const key = r.isStock ? 's:' + r.code : r.gid;
      next[key] = r.p;
      const pv = S.prev[key];
      if (!on || !sameShape || !pv || !(geo.k > 0)) return;
      // 用「這一次的幾何」把上一個位置換成像素：視窗縮放不會被誤認成點在動
      const a = xyOf(pv), b = xyOf(r.p);
      const dist = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (dist < RIP_MIN_PX) return;
      if (S.last[key] && now - S.last[key] < RIP_THROTTLE) return;
      S.last[key] = now;
      const col = STAGE[r.stage] ? STAGE[r.stage].color : CH.cyan;
      const r0 = (r.sz || 10) / 2;
      /* 濃淡跟著「這一步走多遠」：挪 1～2px 的只是淡淡一圈，跨了一大段的才明顯（16 顆一起動時畫面才不會亂）；
         非焦點族群再淡一階 —— 焦點（畫軌跡的那幾個）本來就是這張圖的主角。*/
      const k = Math.max(.3, Math.min(1, dist / 10)) * (isF && !isF(r) ? .6 : 1);
      S.list.push({ x: a[0], y: a[1], t0: now, r0, col, a: .72 * k, key });
      S.list.push({ x: a[0], y: a[1], t0: now + RIP_GAP, r0, col, a: .4 * k, key });
      S.spawned += 1;
    });
    S.prev = next;
    if (!on) S.list = [];
    if (S.list.length > RIP_MAX) S.list = S.list.slice(S.list.length - RIP_MAX);
    rotFxKick(el);
  }

  /* ================================================================ 掃描光束＋聲納（2026-09-24 晚，桌機）
     Andy 放進參考檔的「淡淡的雷達掃描」：一道 45° 的扇形拖尾（最亮 12%）＋ 一條細射線，繞著盤心勻速轉（約 6 秒一圈），
     只畫在盤內；掃到族群點的那一刻，那顆點冒一圈往外擴的聲納環（約 0.5 秒）、核心閃一下白。
     和水波畫在**同一張**疊層 canvas、同一個 rAF 迴圈（兩個迴圈搶著清同一張畫布會閃）。
     · 關得掉：工具列「掃描」勾選框（tw.rot.scan，預設開）；手機（≤820px）、總覽小時鐘、系統「減少動態效果」一律不掃。
     · 不在畫面上就不轉：IntersectionObserver 看不到這張圖（捲走、切到別頁、分頁在背景）就停掉迴圈，看得到才接著轉 ——
       一直轉的東西不能在看不到的時候還吃 CPU。
     · 每一幀**不讀 getComputedStyle**（參考檔的毛病之一）：顏色在設定時從 CH 拿一次；盤的幾何用 clientWidth/Height 算，
       和 polar 的設定同一個公式（center 50%／52%、radius 84%／66% × min(寬,高)/2）。
     · 點的像素位置每一幀從 ECharts 的圖形元素讀（回放時點正在補間，用「目標位置」的話聲納會冒在點的前面）。*/
  const SCAN_W = 1.08;                 // 角速度（弧度／秒）：參考檔每幀 0.018 × 60fps
  const SCAN_SPAN = Math.PI / 4;       // 拖尾 45°
  const SCAN_PERIOD = Math.PI * 2 / SCAN_W * 1000;   // 一圈幾毫秒（約 5.8 秒）
  const PING_LIFE = 520;
  /* ★ 2026-09-24 效能（Andy：「開啟網頁都會卡頓一陣子」）：
     以前光束與聲納是**每一幀在疊層 canvas 上整張重畫**（錐形漸層填滿整個盤面）。
     canvas 只要動一個像素，瀏覽器每一幀都得把整張點陣圖交給合成器 —— 實測資金流向頁停著不動，
     主執行緒有四成時間在做這件事（5 秒內 2 秒），首次載入時跟圖表搶 CPU，長任務一路拖到十幾秒。
     改法（長相不變）：
       · 光束＝一個圓形 <div>，背景是同一條錐形漸層、射線是它的子元素，用 Web Animations 的 rotate 轉 ——
         旋轉由合成器做，主執行緒一幀都不用畫，載入時主執行緒忙也照樣轉得順。
       · 聲納＝每掃到一顆點就生一個小 <span>，CSS 動畫放大＋淡出（transform／opacity，一樣走合成器），520ms 後移除。
       · 疊層 canvas 只剩水波（點真的移動時才有），沒有水波就一幀都不碰它。
     rAF 迴圈仍在：它每一幀只做「算角度、看這一幀掃過哪些點」這種純計算，不碰像素。*/
  const rotFxEls = new Set();
  function rotFxCanvas(el) {
    let cv = el.querySelector(':scope > canvas.rotripple');
    if (!cv) {
      cv = document.createElement('canvas');
      cv.className = 'rotripple';
      cv.setAttribute('aria-hidden', 'true');
      if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
      el.appendChild(cv);
    }
    return cv;
  }
  /* 盤的幾何：和 polar 的設定同一個公式（center 50%／52%、radius 84%／66% × min(寬,高)/2）。
     ★ 2026-09-24 效能：寬高**不每一幀讀 clientWidth**（頁面上任何地方剛改過 DOM 時，讀它會逼瀏覽器當場重排整頁）；
       改由這張圖自己的 ResizeObserver 記下尺寸，尺寸真的變了才更新。*/
  const rotFxGeo = (el, compact) => {
    const F = el._fx || {};
    if (!F.sz) {
      F.sz = [el.clientWidth || 0, el.clientHeight || 0];
      if (typeof ResizeObserver !== 'undefined' && !F.szro) {
        F.szro = new ResizeObserver(() => { F.sz = [el.clientWidth || 0, el.clientHeight || 0]; });
        F.szro.observe(el);
      }
    }
    const W = F.sz[0], H = F.sz[1];
    // 半徑一律走 rotGeo（桌機是「離容器邊 ROT_PAD」，跟 polar 的設定同一支，fix-ov-wheel 之後不再是固定 84%）
    return { W, H, cx: W / 2, cy: H * rotCy(compact), R: rotGeo(W, H, compact).R };
  };
  // 光束元素：沒有就建；尺寸、顏色、主題變了才改樣式（每一幀比對一個字串，不寫 DOM）
  function rotFxBeam(el, F) {
    let bm = el.querySelector(':scope > .rotbeam');
    if (!bm) {
      bm = document.createElement('div');
      bm.className = 'rotbeam'; bm.setAttribute('aria-hidden', 'true');
      bm.innerHTML = '<div class="rotor"><div class="ray"></div></div>';
      if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
      el.insertBefore(bm, el.querySelector(':scope > canvas.rotripple'));   // 在水波底下（跟以前的畫圖順序一樣）
      F.geo = ''; F.anim = null;
    }
    const G = rotFxGeo(el, F.compact);
    const key = [G.W, G.H, F.compact ? 1 : 0, F.col, F.lt ? 1 : 0].join('|');
    if (key !== F.geo) {
      F.geo = key;
      const R = G.R, deg = SCAN_SPAN * 180 / Math.PI, a0 = F.lt ? .10 : .12;
      bm.style.cssText = `left:${(G.cx - R).toFixed(1)}px;top:${(G.cy - R).toFixed(1)}px;width:${(2 * R).toFixed(1)}px;height:${(2 * R).toFixed(1)}px`;
      const rotor = bm.firstChild;
      // canvas 的角度 0 在三點鐘方向、CSS 錐形漸層的 0 在十二點鐘 —— from 90deg 對齊兩者
      rotor.style.background = `conic-gradient(from 90deg, ${hexA(F.col, 0)} 0deg, ${hexA(F.col, a0)} ${deg}deg, ${hexA(F.col, 0)} ${(deg + 0.08).toFixed(2)}deg, ${hexA(F.col, 0)} 360deg)`;
      rotor.firstChild.style.cssText = `width:${R.toFixed(1)}px;transform:rotate(${deg}deg);background:${F.lt ? hexA(F.col, .55) : 'rgba(215,250,255,.45)'}`;
    }
    if (!F.anim && bm.firstChild.animate) {
      F.anim = bm.firstChild.animate([{ transform: 'rotate(0turn)' }, { transform: 'rotate(1turn)' }],
        { duration: SCAN_PERIOD, iterations: Infinity });
      const TAU = Math.PI * 2;
      F.anim.currentTime = ((((F.ang - SCAN_SPAN) % TAU) + TAU) % TAU) / TAU * SCAN_PERIOD;   // 從上次停下的角度接著轉
    }
    return G;
  }
  function rotFxBeamStop(el, F, remove) {
    if (F.anim) { if (remove) { F.anim.cancel(); F.anim = null; } else if (F.anim.playState === 'running') F.anim.pause(); }
    if (remove) { const bm = el.querySelector(':scope > .rotbeam'); if (bm) bm.remove(); F.geo = ''; }
  }
  // 聲納：一顆 <span>，CSS 動畫放大＋淡出（參考檔：環 r0+1 → r0+15px、透明度 .7 起淡出；核心閃一下白）
  function rotFxPing(el, d) {
    const R1 = d.r0 + 15;
    const p = document.createElement('span');
    p.className = 'rotping'; p.setAttribute('aria-hidden', 'true');
    p.style.cssText = `left:${d.x.toFixed(1)}px;top:${d.y.toFixed(1)}px;--c:${d.col};--r:${R1.toFixed(1)}px;--s0:${((d.r0 + 1) / R1).toFixed(3)};--k:${Math.max(1.5, d.r0 * .5).toFixed(1)}px`;
    p.innerHTML = '<span class="rg"></span><span class="rc"></span>';
    el.appendChild(p);
    setTimeout(() => p.remove(), PING_LIFE + 80);
  }
  function rotFxKick(el) {
    const F = el._fx || (el._fx = { raf: 0, ang: -Math.PI / 2, last: 0, pings: [], vis: true, scan: false, n: 0 });
    if (!F.raf) F.raf = requestAnimationFrame((t) => rotFxTick(el, t));
  }
  function rotFxScan(el, on, compact) {
    if (!el) return;
    rotFxKick(el);
    const F = el._fx;
    F.scan = !!on; F.compact = !!compact;
    F.col = CH.cyan; F.lt = theme() === 'light';
    if (!on) { F.pings = []; rotFxBeamStop(el, F, true); el.querySelectorAll(':scope > .rotping').forEach(x => x.remove()); }
    else rotFxCanvas(el);                // 疊層 canvas 照舊存在（水波畫在上面）；沒有水波時它是一張不動的透明圖，不花任何成本
    if (on && !F.io && typeof IntersectionObserver !== 'undefined') {
      F.io = new IntersectionObserver((es) => { es.forEach(e => { F.vis = e.isIntersecting; }); if (F.vis) rotFxKick(el); });
      F.io.observe(el);
    }
    rotFxEls.add(el);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) rotFxEls.forEach(e => { if (e.isConnected) rotFxKick(e); }); });
  // 族群點現在畫在哪裡（像素）：讀 ECharts 的圖形元素，補間中的點也拿得到「此刻」的位置
  function rotFxDots(el) {
    const out = [];
    try {
      const c = window.echarts && echarts.getInstanceByDom(el); if (!c || c.isDisposed()) return out;
      const sm = c.getModel().getSeriesByName('族群')[0]; if (!sm) return out;
      const d = sm.getData();
      for (let i = 0; i < d.count(); i++) {
        const g = d.getItemGraphicEl(i); const raw = d.getRawDataItem(i);
        if (!g || !raw || !raw.row) continue;
        const op = raw.itemStyle && raw.itemStyle.opacity != null ? raw.itemStyle.opacity : 1;
        if (op < .3) continue;           // 被壓暗的（別人被點亮時）不冒聲納
        out.push({ x: g.x, y: g.y, r0: (raw.row.sz || 10) / 2, col: STAGE[raw.row.stage] ? STAGE[raw.row.stage].color : CH.cyan, key: raw.row.gid });
      }
    } catch (e) { /* 圖還沒畫好：這一幀就不冒 */ }
    return out;
  }
  function rotFxTick(el, t) {
    const F = el._fx; F.raf = 0;
    const S = el._rip;
    if (!el.isConnected) { if (S) S.list = []; F.pings = []; rotFxBeamStop(el, F, true); rotFxEls.delete(el); return; }
    const scanning = F.scan && F.vis !== false && !document.hidden;
    if (S) S.list = S.list.filter(x => t - x.t0 < RIP_LIFE);
    F.pings = F.pings.filter(x => t - x.t0 < PING_LIFE);
    if (scanning) {
      const G = rotFxBeam(el, F);
      if (F.anim) {
        if (F.anim.playState !== 'running') F.anim.play();
        const TAU = Math.PI * 2, prev = F.ang;
        F.ang = (SCAN_SPAN + TAU * ((+F.anim.currentTime || 0) % SCAN_PERIOD) / SCAN_PERIOD) % TAU;
        F.n++;
        // 這一幀掃過的角度區間 (prev, ang]：掃到的點冒聲納
        const sweep = ((F.ang - prev) % TAU + TAU) % TAU;
        if (F.last && sweep > 0 && sweep < 1 && G.R) {
          rotFxDots(el).forEach(d => {
            if (Math.hypot(d.x - G.cx, d.y - G.cy) > G.R) return;
            const a = ((Math.atan2(d.y - G.cy, d.x - G.cx) - prev) % TAU + TAU) % TAU;
            if (a > 0 && a <= sweep && !F.pings.some(p => p.key === d.key)) { F.pings.push({ ...d, t0: t }); rotFxPing(el, d); }
          });
        }
      }
    } else if (F.scan) rotFxBeamStop(el, F, false);   // 捲走、切頁、分頁在背景：光束停在原地（合成器也不轉）
    F.last = scanning ? t : 0;
    // 水波（點移動時）：只有這一樣還畫在 canvas 上；沒有水波就只在「上一幀有畫」時清一次
    const rip = S && S.list.length;
    const cv0 = el.querySelector(':scope > canvas.rotripple');
    if (rip) {
      const cv = rotFxCanvas(el);
      const W = el.clientWidth || 0, H = el.clientHeight || 0, dpr = window.devicePixelRatio || 1;
      if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
      const g = cv.getContext('2d');
      if (g) {
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        g.clearRect(0, 0, W, H);
        S.list.forEach(x => {
          const age = t - x.t0; if (age < 0) return;
          const u = age / RIP_LIFE, e = 1 - Math.pow(1 - u, 3);
          g.globalAlpha = x.a * Math.pow(1 - u, 1.5);
          g.strokeStyle = x.col;
          g.lineWidth = 1.8 * (1 - u) + 0.5;
          g.beginPath(); g.arc(x.x, x.y, x.r0 + 2 + e * (x.r0 * 0.6 + 13), 0, Math.PI * 2); g.stroke();
        });
        g.globalAlpha = 1;
        F.dirty = true;
      }
    } else if (cv0 && F.dirty) {
      const g0 = cv0.getContext('2d'); if (g0) g0.clearRect(0, 0, cv0.width, cv0.height);
      F.dirty = false;
    }
    if (scanning || rip || F.pings.length) F.raf = requestAnimationFrame((t2) => rotFxTick(el, t2));
  }
  // 驗收用：掃描有沒有在轉、轉了幾幀、目前角度、活著幾圈聲納
  function rotScanState(id) {
    const el = document.getElementById(id || 'rotClock');
    const F = el && el._fx;
    return { on: !!(F && F.scan), pref: !!ROT.scan, running: !!(F && F.raf), frames: F ? F.n : 0,
      ang: F ? +F.ang.toFixed(3) : null, pings: F ? F.pings.length : 0,
      canvas: !!(el && el.querySelector(':scope > canvas.rotripple')) };
  }
  // 驗收用：這張時鐘現在活著幾圈、累計冒過幾次、每一圈在哪裡（像素，相對於圖表容器）
  function rotRippleState(id) {
    const el = document.getElementById(id || 'rotClock');
    const S = el && el._rip;
    const t = performance.now();
    const alive = S ? S.list.filter(x => t - x.t0 >= 0 && t - x.t0 < RIP_LIFE) : [];
    return { on: !!ROT.ripple, alive: alive.length, spawned: S ? S.spawned : 0,
      canvas: !!(el && el.querySelector(':scope > canvas.rotripple')),
      pts: alive.map(x => ({ x: +x.x.toFixed(1), y: +x.y.toFixed(1), key: x.key })) };
  }

  /* ★ 2026-09-24 夜（Andy：「足跡輪盤再放大一點」）：卡片上那張時鐘的高度跟著欄寬走（寬 × 0.8，夾在 440～640px），
     盤的半徑再由 rotGeo 取「離容器邊 14px」。以前固定 440px 高，1440 寬的畫面上盤只有半徑 185px、兩側大片空白。
     只看寬度決定高度，所以 ResizeObserver 不會來回觸發；手機與放大視窗不動。*/
  function rotFitH(el, id, compact) {
    /* 總覽小盤（rotClockMini）桌機：高＝寬（夾 300～560），盤才填得滿卡寬；以前固定 360 高、盤只有 0.66 倍。*/
    if (compact && id === 'rotClockMini' && el) {
      if (!rotDesk()) { if (el.style.height) el.style.height = ''; return; }
      const w0 = (el.parentNode && el.parentNode.clientWidth) || el.clientWidth || 0;
      if (!(w0 > 0)) return;
      let h0 = Math.round(Math.max(300, Math.min(560, w0)));
      /* ★ 2026-10-03 一屏看完：輪盤卡（輪盤＋下面的昨日資金分流樹）疊成一欄時，盤的高度＝一屏扣掉卡裡其他東西（下限 260）。
         並排（卡是 grid，fit.css 在矮螢幕把盤跟桑基放兩欄）時兩者不疊，不用讓。 */
      const fcard = el.closest && el.closest('.card');
      if (window.Fit && fcard && getComputedStyle(fcard).display !== 'grid') {
        const wrap = el.parentNode, cb = fcard.getBoundingClientRect().bottom - wrap.getBoundingClientRect().bottom;
        const r = Fit.room(el, { mode: 'above', below: Math.max(0, cb - (parseFloat(getComputedStyle(fcard).paddingBottom) || 0)), min: 260 });
        if (isFinite(r)) h0 = Math.min(h0, r);
      }
      if (Math.abs((el.clientHeight || 0) - h0) > 2) el.style.height = h0 + 'px';
      return;
    }
    if (compact || id !== 'rotClock' || !el) return;
    if (!rotDesk()) { if (el.style.height) el.style.height = ''; return; }
    const w = (el.parentNode && el.parentNode.clientWidth) || el.clientWidth || 0;
    if (!(w > 0)) return;
    // 手機 v2：盤是正方形、寬＝欄寬（402 寬約 370px），整張一屏看得到；桌機不進這一行
    if (rotM4()) { if (Math.abs((el.clientHeight || 0) - w) > 2) el.style.height = w + 'px'; return; }
    /* ★ 2026-09-28 設計 v4 第二批 2A：比例與上限改由 CSS 變數決定（theme4.css 依欄寬分段設 --rot-hk／--rot-hmax），
       沒設就是原本的 0.8／640。版面數字放在樣式表裡，跟兩欄／單欄的斷點寫在同一處，不會一邊改了一邊忘了。*/
    const cs = getComputedStyle(el);
    const hk = parseFloat(cs.getPropertyValue('--rot-hk')) || 0.8;
    const hmax = parseFloat(cs.getPropertyValue('--rot-hmax')) || 640;
    /* ★ 2026-10-03 一屏看完（DECISIONS #308）：盤高再受「卡高上限 − 卡裡盤以外的東西」限制，下限 340（再小標籤就擠在一起）。
       只在卡本來就比一屏高的視窗（1440×900 可視 ~800：664 → ~545）才縮；1920×1080 以上（盤 664 放得下）一個 px 不變。
       盤的左右是方的：高縮了、寬不變，盤在欄裡置中、兩旁多出空白。 */
    if (window.Fit && !el._fitWatch) el._fitWatch = Fit.on(() => { if (el.isConnected && el.offsetParent && el._rotRelayout) el._rotRelayout(); }, el);   // 卡裡其他東西晚一步長出來 → 重算
    const room = window.Fit ? Fit.room(el, { mode: 'above', min: 340 }) : Infinity;
    const h = Math.round(Math.max(Math.min(440, room), Math.min(hmax, w * hk, room)));
    if (Math.abs((el.clientHeight || 0) - h) > 2) el.style.height = h + 'px';
  }
  /* ★ 2026-10-03 一屏看完：盤高跟視窗高度走（rotFitH 的 Fit.room）。視窗高度變了、盤容器沒變 → 各自的 ResizeObserver 不會醒，在這裡補一槍。 */
  const fitRot = () => {
    ['rotClock', 'rotClockMini'].forEach(i => {
      const e = document.getElementById(i);
      if (!e || !e.offsetParent) return;
      const f = i === 'rotClock' ? e._rotRelayout : e._miniRelayout;
      if (f) f();
    });
  };
  if (window.Fit) Fit.on(fitRot);
  function renderRotClock(rows, back, id, compact, opts) {
    opts = opts || {};
    const el = $('#' + id); if (!el) return;
    rotFitH(el, id, compact);
    const cap = compact ? 10 : 16;
    let top0 = rows.slice(0, cap);                       // rotRows 已照成交值佔比排序
    if (opts.pick && opts.pick.size) {
      const picked = rows.filter(r => opts.pick.has(r.gid));
      if (picked.length) top0 = picked;
    }
    /* 階段三：把使用者在成分股清單裡點開的個股接到同一份 rows 上。
       形狀和族群完全一樣，所以底下的回放、軌跡、正規化尺度一行都不用改。
       ★ 總覽的小圖（compact）不接：它只有 300px 高，十顆族群點已經是上限。
       ★ 尺度（sx/sy）是從 `scope` 算的，而 `scope` 就是這一行之後的 top0 ——
         也就是說**個股會一起參與正規化**。不這樣做的話，偏離比族群大的個股
         會被夾在盤緣（clamp），看起來每一檔都「跟大盤差最多」，那是假的。*/
    const stkRows = compact ? [] : drillRotRows();
    if (stkRows.length) top0 = top0.concat(stkRows);
    const atFrame = rotAtFrame;      // 模組層那一支（象限卡與展開面板也吃同一條公式）
    const scope = top0;                       // 尺度與軌跡都用「還沒被 frame 換掉」的原始資料
    const frame = Math.max(0, +opts.frame || 0);
    let frameDate = null;
    if (frame > 0) {
      top0 = top0.map(r => {
        const w = atFrame(r.trail || [], frame);
        if (!w) return r;
        frameDate = w[0];
        // 階段要跟著當天的座標重算，否則回放時點還在動、顏色卻停在「今天的階段」
        return { ...r, rs: w[1], mo: w[2], stage: stageOf(w[1], w[2]), was: null, moved: false };
      });
    }
    /* 盤中即時（RLV）：把族群的位置換成「用當下報價續算出來的那一點」。
       ★ 只在 frame === 0（看最新那一天）成立 —— 續算是接在最後一個收盤後面的，
         而拖時間軸本來就會自動退出即時，所以這裡只是再擋一次。
       ★ `scope`（正規化的那把尺）**刻意仍然是收盤那一份**：
         尺一起跟著動的話，切到即時會看到「整盤東西全部縮放了一下」——
         那正是 Andy 2026-09-20 講的「一天的差距在圖上卻是各種歪曲」。
         尺不動，使用者看到的就只有「點往某個方向挪了一小段」，那才是事實。
       ★ 個股點（isStock）不套用：後端沒有給個股 live_state，
         硬用族群的參數去續算個股等於自己編一個數字。狀態列會講明它們停在盤後位置。*/
    /* `!compact`：總覽頁那張小時鐘**不套用即時**。它旁邊沒有狀態列、沒有那排數字，
       也沒有「即時」鈕 —— 點默默跑到另一個位置，使用者無從得知那是即時還是盤後。
       誠實標示和圖是一組的，標示放不下就不要畫那張圖。*/
    const liveOn = !!(RLV.on && !RLV.err && !compact && frame === 0 && Object.keys(RLV.pt).length);
    /* ★ 2026-10-30（Andy：「切換即時功能，將移動變化幅度大一點」）：盤中位移本來就小（一天只走輪盤半徑的幾個百分點），點幾乎不動。
       即時／今日時間軸模式下，把「收盤那一點 → 現在」的位移**以收盤點為中心**乘上倍率 K：
       K 由「現在所有族群今日位移（以日線同一把尺正規化）的 80 分位數」決定 —— 讓多數族群的位移佔到輪盤半徑約 20%，
       上限 ×12、小於 ×1.5 不放大、以 0.5 為一格。圖上明講「位移已放大 ×K」（見下方圖腳字與提示框），數字（提示框、排行、今天推的那排）一律是**真實值**。
       象限歸屬不被放大騙：放大後的點若跨到與真實位置不同的象限，夾回軸線邊。軌跡與腳印停在收盤點（歷史），放大的只有今天這一段。
       切回日線回放（frame>0）或關掉即時就是原刻度。*/
    let liveK = 1;
    if (liveOn) {
      let sx0 = 1e-6, sy0 = 1e-6;
      scope.forEach(r => { sx0 = Math.max(sx0, Math.abs((r.rs || 100) - 100)); sy0 = Math.max(sy0, Math.abs((r.mo || 100) - 100)); });
      const ds = [];
      top0.forEach(r => { const v = RLV.pt[r.gid]; if (v && !r.isStock) ds.push(Math.hypot((v.x - v.x0) / sx0, (v.y - v.y0) / sy0)); });
      ds.sort((m, n) => m - n);
      if (ds.length) {
        const p80 = ds[Math.min(ds.length - 1, Math.floor(ds.length * 0.8))];
        if (p80 > 1e-6) liveK = Math.max(1, Math.min(12, ROT_LIVE_TARGET / p80));
        liveK = liveK < 1.5 ? 1 : Math.round(liveK * 2) / 2;
      }
    }
    RLV.k = liveK;
    if (liveOn) {
      const KS = (p0, p) => { const q = p0 + liveK * (p - p0); return (q - 100) * (p - 100) > 0 ? q : 100 + (p - 100 >= 0 ? 1 : -1) * 1e-3; };   // 不跨到真實位置以外的象限
      top0 = top0.map(r => {
        let v = RLV.pt[r.gid];
        if (!v || r.isStock) return r;
        if (liveK > 1) {
          const raw = v;
          v = { ...raw, x: KS(raw.x0, raw.x), y: KS(raw.y0, raw.y), fx: KS(raw.x0, raw.fx), fy: KS(raw.y0, raw.fy), raw };
          v.dx = v.x - raw.x0; v.dy = v.y - raw.y0; v.tdx = v.x - v.fx; v.tdy = v.y - v.fy;
        }
        /* `moved` 沿用既有那條「換段就發光」的路（shadowBlur）——
           即時模式下「換段」的意思換成「盤中跨過象限」，語意一致，不必再長一套樣式。*/
        const vr = v.raw || v;
        return { ...r, rs: v.x, mo: v.y, stage: stageOf(vr.x, vr.y), live: v,
          was: null, moved: vr.stage0 !== stageOf(vr.x, vr.y) };
      });
    }
    if (!top0.length) return empty(id, '強弱輪動需要至少 20 個交易日');
    /* 兩個軸的尺度差很多：相對強弱常常差好幾點，動能只差零點幾。
       直接拿原始值算角度，所有族群會擠在水平線上（＝兩段的交界），根本看不出在哪一段。
       所以各自除以自己的最大偏離量再算角度 —— 正負號沒動，四段的歸屬完全不變，
       但分佈攤得開，一眼就看得出誰在哪一段、離中心多遠。
       ★ 分母一律取**今天**那一天的最大偏離量（`scope` 是還沒被 frame 換掉的原始資料，
         所以它的 rs/mo 永遠是今天的值）—— 刷動時間軸時這個分母完全不動。
         ★★ 不要改成「整段軌跡的最大偏離量」。2026-09-20 試過，量出來的後果是：
            這一份資料的動能軸，今天的散佈只有 8.5、過去 30 天卻到 20.9，
            改成取整段之後 y 軸被壓掉 2.6 倍，靠圓心那一圈的族群全部擠在一起 ——
            驗收「點時鐘上的第一顆點會進它的族群頁」直接點到隔壁的族群
            （晶圓代工 → 金融），也就是說**使用者真的點不到自己要的那一顆**。
            代價是回放到很久以前時，少數點會被夾在盤緣（實測 9.5%，
            和改動前完全一樣 —— 舊版本來就是用今天的尺度畫尾巴的）。*/
    let sx = 1e-6, sy = 1e-6;
    scope.forEach(r => {
      sx = Math.max(sx, Math.abs((r.rs || 100) - 100));
      sy = Math.max(sy, Math.abs((r.mo || 100) - 100));
    });
    /* ★ 2026-09-21（Andy：「部分族群一直貼在圓圈邊緣上，是否數值過大 導致一直維持最大值」）。

       ── 我先照「理論上限」的假設改了一版，量完發現那不是主因，記在這裡免得有人改回去 ──
       原本半徑是 `√(dx²+dy²)` 直接夾在 `CLOCK_MAXR`(1.25)，而 dx、dy 各自上限是 1，
       所以理論上限是 √2≈1.414。但這份資料**今天**的最大值只有 1.288 ——
       換句話說「理論上會超過」在實務上只讓 1 個族群多跨過門檻，改了幾乎沒差
       （實測：frame 0 時舊尺 1 個貼邊、新尺還是 1 個）。

       ── 真正的根因（量出來的）──
       尺是**凍結在今天**的（DECISIONS 已拍板：改用整段軌跡的最大值會把靠圓心那圈全部
       擠在一起，使用者點不到自己要的那顆點），而過去 30 天的偏離可以遠大於今天：
         今天最大偏離 sr = 1.288，整段 30 天的最大偏離 srAll = 2.476（**1.92 倍**）。
       於是硬夾的後果是：
         被動元件 MLCC　31 天裡 **31 天**都被夾在盤緣　矽晶圓 28/31　矽光子與 CPO 8/31
       —— 播放整段從頭到尾，這兩顆點的半徑動也不動。那就是他說的「一直維持最大值」。

       ── 修法：盤緣外留一條**壓縮過的緩衝帶**，不要硬夾 ──
         · `u ≤ 1`（今天的尺度內）：完全線性，和以前一模一樣 ——
           兩圈虛線「今天最大偏離的一半 / 今天偏離最大的那個族群」的意思一字不變，
           今天這一天的畫面也一個像素都沒動。
         · `u > 1`（回放到比今天更極端的日子）：把 `1 → srAll/sr` 這一段壓進
           盤緣外的 `CLOCK_TAIL` 那條帶子裡。點會落在外圈虛線**外面**，
           而那正是事實（那一天它真的比今天任何族群都離大盤更遠），
           重點是**它們彼此分得開、而且會跟著時間軸動**。
       兩個分母（sr、srAll）都只吃 `scope`＝**今天**那一份原始資料，
       所以刷時間軸時整把尺完全不動，拍板過的約束沒有被破壞。*/
    const rawR = (x, y) => Math.hypot(((x || 100) - 100) / sx, ((y || 100) - 100) / sy);
    let sr = 1e-9, srAll = 1e-9;
    scope.forEach(r => {
      sr = Math.max(sr, rawR(r.rs, r.mo));
      (r.trail || []).forEach(w => { if (w && w[1] != null && w[2] != null) srAll = Math.max(srAll, rawR(w[1], w[2])); });
    });
    srAll = Math.max(srAll, sr);
    const tailSpan = Math.max(1e-6, srAll / sr - 1);     // 緩衝帶要裝下「比今天多出來」的那一截
    const pos = (x, y) => {                              // (相對強弱, 動能) → [半徑, 角度]
      const dx = ((x || 100) - 100) / sx, dy = ((y || 100) - 100) / sy;
      let a = Math.atan2(dy, dx) * 180 / Math.PI; if (a < 0) a += 360;
      const u = Math.sqrt(dx * dx + dy * dy) / sr;       // 1＝今天偏離最大的那個族群（＝外圈虛線）
      /* ★ 2026-10-04（Andy 截圖：「中心附近的點太擁擠」）：盤內改成**平方根尺度**。
         線性時大多數族群的 u 落在 0～0.5，全部擠在半徑一半以內；√u 把 0～0.25 拉到 0～0.5，
         靠圓心那一圈攤開一倍。單調遞增＋只動半徑、不動角度 → 象限判定與遠近排序完全不變。
         u=1 時 √u=1，跟盤緣外的緩衝帶接得上（連續），外圈虛線的意思不變；
         內圈虛線（半徑 maxR/2）的意思從「最大偏離的一半」變成「最大偏離的 25%」，圖上與「怎麼看 ?」同步改寫。*/
      const k = u <= 1 ? Math.sqrt(u) : 1 + CLOCK_TAIL * (u - 1) / tailSpan;
      return [Math.min(CLOCK_MAXR * (1 + CLOCK_TAIL), k * CLOCK_MAXR), a];
    };
    /* 即時模式下一個族群有**三個**位置（見 rlvCompute 的註解）：
         p0 上一個收盤　→　pf 持平基準（今天完全平盤也會走到的地方）　→　p 現在。
       p0→pf 是慣性、pf→p 才是今天的錢推出來的。*/
    const pts = top0.map(r => ({ ...r, p: pos(r.rs, r.mo),
      p0: r.live ? pos(r.live.x0, r.live.y0) : null,
      pf: r.live ? pos(r.live.fx, r.live.fy) : null }));
    /* 順序固定成「族群在前、個股在後」：兩個 scatter series 共用同一張標籤位置表
       （rotLbl[id]），族群的 dataIndex 就是 i、個股的是 nG + j。
       順序一亂，名字就會掛到別人頭上。*/
    const top = pts.filter(r => !r.isStock).concat(pts.filter(r => r.isStock));
    const nG = top.filter(r => !r.isStock).length;
    const maxR = CLOCK_MAXR;
    /* 在極座標上補點，讓線**貼著圓弧走**（Andy 2026-09-18：
       「他的線需要沿著圓圈變化，而不是一個斷點直線跑過去」）。
       ECharts 的 line series 就算掛在 polar 上，兩點之間仍然是在螢幕上連一條直線 ——
       角度差一大，那條線就直接橫跨過圓心，看起來像「跳過去」而不是「轉過去」。
       所以自己在角度與半徑上各補中間點；角度一律走較短的那一邊，
       不然從 350° 到 10° 會沿著圓繞一大圈回去。*/
    /* ★ 2026-09-20（E1，Andy：「軌跡線不能比圓圈還動的快」）：
       補點的過程**全程用不取模的連續角度**，最後一步才取模還給 ECharts。
       以前每補一個點就 `% 360`，於是 350°→10° 之間會出現 -340 的數值跳躍；
       接下來要照弧長重取樣，那一段會被算成「繞了大半圈」，整條尾巴就歪掉。*/
    const unwrap = (pts) => {
      let cur = pts.length ? pts[0][1] : 0;
      return pts.map(([r, a], i) => {
        if (i === 0) return [r, cur];
        let d = a - cur;
        d = ((d % 360) + 540) % 360 - 180;      // 收進 (-180, 180]＝一律走短的那一邊
        cur += d;
        return [r, cur];
      });
    };
    const densify = (pts) => {
      const out = [];
      for (let i = 0; i < pts.length - 1; i++) {
        const [r0, a0] = pts[i], [r1, a1] = pts[i + 1];
        const d = a1 - a0;                       // 已經是連續角度，不用再挑邊
        const n = Math.max(2, Math.min(24, Math.round(Math.abs(d) / 6) + 2));
        for (let k = 0; k < n; k++) { const u = k / n; out.push([r0 + (r1 - r0) * u, a0 + d * u]); }
      }
      if (pts.length) out.push(pts[pts.length - 1]);
      return out;
    };
    /* ★ E1 的解法本體：把整條路**重取樣成固定點數**。
       Andy 看到的現象是「尾巴比圓圈動得快」，量出來的根因是點數會變：
       時間軸每前進一天，trail() 回傳的點數就多一段（span=5 是 259 點、span=10 是 519 點）。
       ECharts 做 merge 更新時只有「新舊都存在的索引」會補間，
       新長出來的那一段沒有對應的舊位置 —— 所以尾巴的尖端是**瞬移**過去的，
       而大圈是用 animationDurationUpdate(420ms, linear) 慢慢滑過去的。
       兩者的位置來源（atFrame）其實一模一樣，差別完全在「一個瞬移、一個補間」。
       固定成 48 點之後，每一個索引在前後兩幀都有對應，整條線就跟大圈同一個
       duration/easing 一起滑，尖端永遠貼著大圈。
       取樣依據是**弧長**不是天數：轉得急的那一段弧長本來就長，會自動分到比較多點，
       圓弧的形狀才不會被 48 點拉成直線。*/
    const TRAIL_PTS = 48;
    const resample = (dense, n) => {
      const out = [];
      const xy = dense.map(([r, a]) => { const t = a * Math.PI / 180; return [r * Math.cos(t), r * Math.sin(t)]; });
      const cum = [0];
      for (let i = 1; i < xy.length; i++) {
        const dx = xy[i][0] - xy[i - 1][0], dy = xy[i][1] - xy[i - 1][1];
        cum.push(cum[i - 1] + Math.sqrt(dx * dx + dy * dy));
      }
      const total = cum[cum.length - 1];
      /* 整條路還縮在一個點上（軌跡剛站上起點）：48 個點全部重疊 ——
         這正好就是「還沒走出軌跡」該有的樣子，不要特別處理成「只畫一個點」，
         那會讓點數又變成會動的量，E1 的病根就回來了。*/
      if (!(total > 1e-9)) {
        for (let k = 0; k < n; k++) out.push(dense[dense.length - 1]);
        return out;
      }
      let j = 1;
      for (let k = 0; k < n; k++) {
        const want = total * k / (n - 1);
        while (j < cum.length - 1 && cum[j] < want) j++;
        const seg = cum[j] - cum[j - 1] || 1;
        const u = Math.max(0, Math.min(1, (want - cum[j - 1]) / seg));
        out.push([dense[j - 1][0] + (dense[j][0] - dense[j - 1][0]) * u,
          dense[j - 1][1] + (dense[j][1] - dense[j - 1][1]) * u]);
      }
      // 兩端要「完全」落在原來的端點上：尖端差幾個像素就是 Andy 會看到的脫節
      out[0] = dense[0]; out[n - 1] = dense[dense.length - 1];
      return out;
    };
    /* 尾巴：**已經走過**的那一段路（Andy 2026-09-20：「只有經過才留下軌跡，
       不是馬上所有軌跡都先印出來」）。

       以前是一開始就把整整 span 天的路全部印出來、大圈在上面滑 ——
       看起來像「路本來就在那裡」，不是「牠自己走出來的」。現在改成漸進式：
         起點  = max(0, 目前位置 - span)          ← 所以 span 的語意仍然是「軌跡畫幾天」
         終點  = 大圈現在站的位置（可小數，最後補一小段殘段）
       主卡片的 span 固定 30、而 trail 只存 31 天，所以起點永遠是最舊那一天，
       時間軸刷到「前 30 天」時只剩起點一個點，往「今天」刷才一天一天長出來 ——
       這就是他要的那個效果。放大視窗的 span 是可調的，語意自然變成「跟在後面的尾巴多長」。

       路標仍然畫滿每一天（不再像 2026-09-18 那版只挑 6 個）：後端把 RS 平滑掉之後
       一日步長只有盤面半徑的 0.053，畫滿才看得到「一天走一小步」。
       上限 40 個路標純粹是防呆。*/
    const span = opts.span != null ? opts.span : back;
    /* ★ 2026-10-06（Andy：「這邊新增顯示軌跡，腳印以及軌跡式分開的顯示項目」）：一條尾巴拆成兩樣、各自一個勾選：
       lineOn＝底下那條細線（顯示軌跡）、feetOn＝沿路的小腳印（顯示腳印）。兩個都關＝不畫尾巴（tmode 'off'），只剩族群點。
       沒傳 line／feet 的呼叫端（舊的 trail:true／false）照舊：兩樣一起開或一起關。*/
    const feetOn = opts.feet !== false, lineOn = opts.line !== false;
    const trailOn = opts.trail !== false && (feetOn || lineOn);
    // 這條軌跡實際走過幾天（＝終點索引 − 起點索引）。固定點數之後「幾個點」不再有鑑別度，
    // 驗收改量這個值：刷到最舊那一天是 0，往今天刷才一天一天長出來。
    const trailDays = (r) => {
      const t = r.trail || [];
      if (!t.length || !trailOn) return 0;
      const end = atFrame(t, frame);
      if (!end) return 0;
      return Math.max(0, end[3] - Math.max(0, Math.floor(end[3]) - span));
    };
    /* 回傳 { pts: 48 個 [半徑, 角度], marks: 每 5 個交易日那一天的 [半徑, 角度] }。
       marks 是設計系統 v2 §3.2-3 的「每 5 個交易日一顆小點」（點距大＝跑得快），從大圈往回數，
       大圈自己那一天不算（它已經有大圈了）。*/
    const trailFull = (r) => {
      const t = r.trail || [];
      if (!t.length || !trailOn) return { pts: [], marks: [] };
      const end = atFrame(t, frame);
      if (!end) return { pts: [], marks: [] };
      const iEnd = end[3];
      const i0 = Math.max(0, Math.floor(iEnd) - span);
      const way = [];
      for (let i = i0; i <= Math.floor(iEnd); i++) way.push([t[i][1], t[i][2]]);
      if (Math.floor(iEnd) < iEnd - 1e-9) way.push([end[1], end[2]]);   // 走到一半的殘段
      const step = Math.max(1, Math.ceil((way.length - 1) / 40));
      const picked = way.filter((_, i) => i % step === 0);
      if (picked[picked.length - 1] !== way[way.length - 1]) picked.push(way[way.length - 1]);
      const dense = densify(unwrap(picked.map(w => pos(w[0], w[1]))));
      const marks = [];
      for (let i = Math.floor(iEnd) - 5; i >= i0; i -= 5) marks.push(pos(t[i][1], t[i][2]));
      // 最後一步才取模：ECharts 的 angleAxis 是 0~360，連續角度餵進去會被畫到盤外
      // days＝這一段實際走了幾天（桌機的腳印「約每 2 天一步」用它算間距）
      return { pts: resample(dense, TRAIL_PTS).map(p => [p[0], ((p[1] % 360) + 360) % 360]), marks, days: way.length - 1 };
    };
    /* A4 第 6 條（Andy：「越外圈顏色越深」）。
       做法是把族群色**往面板底色調淡**，離圓心越近調得越淡、越外圈越接近原色。
       為什麼不是反過來把外圈「調黑」：深色主題的底本來就是黑的，
       往黑調等於把最重要的那幾個族群變不見。
       往底色調淡在深淺兩種主題下都成立 —— 淡＝跟背景融在一起＝跟大盤差不多，
       濃＝跳出背景＝和大盤差得多，剛好就是這張圖要傳達的事。
       下限 0.42 是為了「圓心附近的點還看得見」，不是隨便取的：
       再低於這個值，靠圓心的族群在 1440px 上已經讀不出顏色屬於哪一段。*/
    const DEPTH_MIN = 0.42;
    const depthColor = (r) => mixHex(CH.panel, STAGE[r.stage].color,
      DEPTH_MIN + (1 - DEPTH_MIN) * Math.max(0, Math.min(1, r.p[0] / maxR)));
    /* 即時模式要畫的那幾條「上一個收盤 → 現在」。
       只收**真的有續算結果**的族群 —— 沒抓到報價的那幾個就維持盤後位置、不畫箭頭，
       畫一條長度 0 的線只會讓人以為「它今天沒動」，而事實是「我們沒拿到它的報價」。*/
    const liveArr = liveOn ? top.filter(r => r.p0 && r.live) : [];

    /* ---------------- 設計系統 v2 第 5 批（規格 §3.2；常數與理由在 ROT_FOCUS_MAX 那一段）---------------- */
    const lt = theme() === 'light';
    let reduce = false; try { reduce = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { /* 舊瀏覽器 */ }
    const v2 = rotDesk();                // 桌機＝參考檔的長相（見 ROT_GRAD_V2 上面那段）；手機照舊
    // 軌跡畫哪幾個：focus（預設，只畫焦點族群）｜all（原本的畫法）｜off
    const tmode = !trailOn ? 'off' : (opts.tmode === 'all' ? 'all' : 'focus');
    /* ★ 2026-09-24（Andy：「由於族群比較多 怕彼此之間會覆蓋到對方，所以圓圈幫我再縮小」）：
       族群 9～26px → **6～14px**（仍然依成交值佔比，最大的族群 ≈ 14px）、個股 8～17 → 5～10px。
       改前改後的重疊對數量過（兩顆圓心距離 < 兩個半徑相加），寫在交付回報與 _uitest「足跡輪盤」段。*/
    const groupSize = (r) => Math.max(6, Math.min(14, 5 + Math.sqrt(Math.max(0, r.share || 0)) * 2.6));
    const stockSize = (r) => Math.max(5, Math.min(10, 4.5 + Math.sqrt(Math.max(0, r.share || 0)) * .8));
    /* 焦點族群：成交值佔比前 3 ＋ 最近 5 個交易日換過段的（依佔比），合計最多 6 個。
       ★ 用 `scope`（還沒被「看哪一天」換掉的今天那一份）算，所以刷時間軸、開即時時焦點**不會換人** ——
         換人的話軌跡會一條一條忽隱忽現，看起來像壞掉。篩選到只剩 ≤6 個族群時全部都是焦點。
         使用者自己點開的個股一律當焦點（那是他自己要看的）。*/
    const focus = new Set();
    {
      const gsc = scope.filter(r => !r.isStock).slice().sort((a, b) => b.share - a.share);
      if (gsc.length <= ROT_FOCUS_MAX) gsc.forEach(r => focus.add(r.gid));
      else {
        gsc.slice(0, 3).forEach(r => focus.add(r.gid));
        gsc.filter(r => r.moved).forEach(r => { if (focus.size < ROT_FOCUS_MAX) focus.add(r.gid); });
      }
    }
    const isF = (r) => !!r.isStock || focus.has(r.gid);
    const shownTrail = (r) => tmode === 'all' || (tmode === 'focus' && isF(r));
    /* ★ 2026-09-25（Andy 截圖問：「為何不是每個點都有軌跡」）：焦點模式改成**每一顆族群點都有腳印**。
       2026-09-24 那一版只畫焦點（佔比前 3 ＋ 最近換段，最多 6 個），其餘十顆點「看起來沒有歷史」——
       使用者會以為那幾個族群沒資料，而不是「被藏起來」。所以：
         · 焦點族群照舊（實、亮、原尺寸）
         · 非焦點族群的腳印退到背景：整條 opacity ROT_REST_OP、腳印 ×ROT_REST_SZ、底下那條細線更細
         · 滑到／點到某一顆點（highlightClock）→ 它的腳印拉到 1、尺寸換回焦點尺寸，其他壓暗 —— 跟以前「它變焦點」同一個動作
         · 「顯示腳印」勾選框照舊控制全部（tmode 'off'）
       總覽小時鐘（compact，300px 高、10 顆點）不跟：那張太小，十串淡腳印只會變成一片灰霧，仍然只畫焦點。*/
    const restDim = tmode === 'focus' && !compact;
    const crowdN = pts.filter(r => !r.isStock && r.p[0] < CLOCK_MAXR / 2).length;
    const crowded = (r) => crowdN >= ROT_CROWD_N && r.p[0] < CLOCK_MAXR / 2;
    const trailOp = (r) => (shownTrail(r) ? 1 : (restDim && !r.isStock ? ROT_REST_OP * (crowded(r) ? ROT_CROWD_OP : 1) : 0));
    // 編號模式（容器 < 560px）：圖上只寫編號，名字在圖下方清單
    /* ★ 2026-10-09（Andy：「資金輪動直接是完整版」）：手機 v2（html.m4）不走編號模式 —— 圖上直接寫族群名（同桌機），
       編號模式是桌機窄視窗的退路，不是手機的精簡版。桌機（沒有 m4）判準一個字不變。*/
    const numMode = !compact && !rotM4() && (el.clientWidth || 0) > 0 && el.clientWidth < ROT_NUM_W;
    rotNum[id] = numMode;
    top.forEach((r, i) => {
      r.sz = r.isStock ? stockSize(r) : groupSize(r);
      r.dotCol = r.isStock ? null : depthColor(r);
      r.num = i + 1;
    });
    /* 軌跡上的方向箭頭要放在**大圈的邊緣外面**（大圈直徑 9～26px，放在圈裡就被蓋掉了），
       所以要知道「一個半徑單位是幾 px」：polar 的半徑百分比是以 min(寬,高)/2 為基準。*/
    const axisMax = maxR * (1 + CLOCK_TAIL) * 1.06;
    const Rpx = rotGeo(el.clientWidth || 0, el.clientHeight || 0, compact).R;
    const pxU = Rpx > 0 ? Rpx / axisMax : 0;
    const toXY = (p) => { const t = p[1] * Math.PI / 180; return [p[0] * Math.cos(t), p[0] * Math.sin(t)]; };
    // （2026-09-24：原本的 trailGrad「線由舊到新漸強」隨著線改成腳印一起退場；漸強改寫在每個腳印自己的顏色上）
    /* ★ 2026-09-24 軌跡改成**小腳印**（Andy：「軌跡線 改成小小的腳印如圖一」，圖一是紙上畫的一串小腳印）。
       還是同一條 line series、同樣 48 個點（E1「尾巴跟大圈同一個補間」、highlightClock 認 gid、驗收數條數全部照舊），
       只是**線本身不畫**（寬 0），改在路上每隔約 11px 放一個腳印符號：
         · 左右腳交錯（最靠近點的那一步是右腳），腳尖朝移動方向（依前後兩點在畫面上的方向轉）
         · 越舊越淡、越新越清楚（透明度 18% → 95%，寫在每個腳印自己的顏色上；
           整條的亮／暗仍然由 series 的 opacity 管 —— highlightClock 壓暗別人、焦點以外看不見，都照舊）
         · 腳印長約 10px、寬約 5px、腳尖外撇 12°；離點太近（點的半徑 ＋ 3px 內）不放，最新那一步就是點本身
         · 個股（空心圓）的腳印淡一階，一眼分得出是族群還是個股
       符號是 path://（ECharts 內建的向量路徑，不是圖片檔）。path 的外框會被 ECharts 撐滿 symbolSize，
       所以在框的兩個角各放一個零面積的點，把「左腳偏左、右腳偏右」的位移保留下來（不然兩隻腳會疊在同一條線上）。*/
    /* 一隻鞋印（腳尖朝上）：前掌寬、腳弓收窄、腳跟圓 —— 像 👣 那種剪影，縮到 10px 還認得出是腳。
       mirror＝左腳（左右翻過來，腳弓朝另一側）。*/
    const FOOT = (x, mirror) => {
      // 寬 1.35 倍、腳尖往外撇 12°（真的腳印左右腳是外八的，撇開之後一左一右才看得出是「一步一步」）
      const sp = (mirror ? 12 : -12) * Math.PI / 180, cs = Math.cos(sp), sn = Math.sin(sp);
      const P = (vx, vy) => { const u = (mirror ? -vx : vx) * 1.35, w = vy - 9.3;
        return `${+(x + u * cs - w * sn).toFixed(2)},${+(10 + u * sn + w * cs).toFixed(2)}`; };
      return `M0,0L0.01,0M24,20L24.01,20`
        + `M${P(-3, 4)}C${P(-3.5, 0)} ${P(3.5, 0)} ${P(3.2, 4.5)}`
        + `C${P(3, 7.5)} ${P(1.8, 9)} ${P(1.9, 11)}`
        + `C${P(2.1, 13)} ${P(3, 14.5)} ${P(2.4, 16.5)}`
        + `C${P(1.8, 18.6)} ${P(-2.6, 18.6)} ${P(-2.8, 16.2)}`
        + `C${P(-3, 14)} ${P(-2.2, 12.5)} ${P(-2.4, 10.5)}`
        + `C${P(-2.6, 8.5)} ${P(-2.8, 7)} ${P(-3, 4)}Z`;
    };
    const FOOT_L0 = 'path://' + FOOT(6.5, true), FOOT_R0 = 'path://' + FOOT(17.5, false);
    /* 桌機：參考檔的幾何小腳印 —— 前掌一個橢圓（長 6.4、寬 3.6）＋ 腳跟一個小橢圓（長 3.6、寬 2.8），
       左右腳各往外偏 2.2（一左一右走在路的兩側）。一樣是腳尖朝上畫、用 symbolRotate 轉到前進方向。
       橢圓用四段三次貝茲近似（k＝0.5523），外框角落放兩個零面積的點把 13×13 的框撐住，左右偏移才不會被 ECharts 撐掉。*/
    const ELL = (x, y, rx, ry) => { const k = 0.5523, f = (v) => +v.toFixed(2);
      return `M${f(x + rx)},${f(y)}C${f(x + rx)},${f(y + k * ry)} ${f(x + k * rx)},${f(y + ry)} ${f(x)},${f(y + ry)}`
        + `C${f(x - k * rx)},${f(y + ry)} ${f(x - rx)},${f(y + k * ry)} ${f(x - rx)},${f(y)}`
        + `C${f(x - rx)},${f(y - k * ry)} ${f(x - k * rx)},${f(y - ry)} ${f(x)},${f(y - ry)}`
        + `C${f(x + k * rx)},${f(y - ry)} ${f(x + rx)},${f(y - k * ry)} ${f(x + rx)},${f(y)}Z`; };
    const FOOT2 = (lat) => 'path://M-6.5,-6.5L-6.49,-6.5M6.5,6.5L6.49,6.5'
      + ELL(lat, -2.8, 1.8, 3.2) + ELL(lat, 2.5, 1.4, 1.8);
    const FOOT_L = v2 ? FOOT2(-2.2) : FOOT_L0, FOOT_R = v2 ? FOOT2(2.2) : FOOT_R0;
    const FOOT_GAP = 13;                 // 相鄰兩個腳印在畫面上相隔幾 px（手機；桌機見 trailDeco 裡的 gap）
    const trailDeco = (r, tf, col, dim) => {
      const pts = tf.pts, n = pts.length;
      if (!n) return [];
      const out = pts.slice();
      if (!(pxU > 0) || n < 3) return out;
      const xy = pts.map(toXY).map(([x, y]) => [x * pxU, y * pxU]);
      const cum = [0];
      for (let k = 1; k < n; k++) cum.push(cum[k - 1] + Math.hypot(xy[k][0] - xy[k - 1][0], xy[k][1] - xy[k - 1][1]));
      const total = cum[n - 1];
      if (total < 4) return out;         // 幾乎沒走：沒有腳印可畫
      const skip = r.sz / 2 + 3;         // 點本身蓋住的那一段不放
      /* 桌機照參考檔：大約「每 2 天一步」—— 這段期間走了 N 天就放 N/2 個腳印，平均攤在走過的路上；
         但相鄰兩個至少隔 9px（路很短的族群擠成一團時，腳印會疊成一坨，那比少畫幾個更難讀）。
         透明度 .15 → .85、越新越大一點（參考檔的 age 規則）。手機照舊：每 13px 一個、.18 → .95。*/
      const days = Math.max(2, Math.round(tf.days || 20));
      /* 退到背景（dim）的腳印間距 ×ROT_REST_GAP（桌機＝約每 4 天一步）：
         ① 十串淡腳印全部照焦點的密度畫，盤面會變成一片灰點，焦點那幾串反而讀不出來；
         ② 回放每一幀要搬的腳印圖元少一半（量測寫在交付回報，2026-09-25）。*/
      const gap = (v2 ? Math.max(9, (total - skip) / Math.max(1, Math.floor(days / 2))) : FOOT_GAP) * (dim ? ROT_REST_GAP : 1);
      /* 退到背景的（dim）自己的漸強起點高一點（.35 → 1），乘上整條 ROT_REST_OP 之後實際約 .12 → .35：
         照焦點的 .15 → .85 再乘 .35，最舊那幾步只剩 5%，截圖上等於沒畫（2026-09-25 自己截圖看過）。*/
      const hiA = r.isStock ? .6 : (dim ? 1 : (v2 ? .85 : .95)), loA = r.isStock ? .12 : (dim ? .35 : (v2 ? .15 : .18));
      let foot = 0;
      // ⚠ 下限寫 -0.01 不是 0：gap 剛好整除時最後一步的 want 會是 -1e-13，浮點誤差讓最舊那一步忽隱忽現（補間時看得到）
      for (let want0 = total - skip; want0 >= -0.01; want0 -= gap) {
        const want = Math.max(0, want0);
        let k = n - 1; while (k > 0 && cum[k] > want) k--;
        if (!Array.isArray(out[k])) continue;     // 同一個點已經放過腳印（路很短時會撞到）
        /* ★ 2026-09-24（Andy：「移動時點會卡頓跳動」）：腳印放在**弧長的精確位置**（k → k+1 那一段上內插），
           不再吸附到 48 個取樣點之一。吸附的話補間中每一幀腳印都在取樣點之間跳格（一格 3～6px），
           看起來就是一抖一抖的。內插點落在原本那條折線上，所以細線的形狀不變。*/
        let val = pts[k];
        if (k < n - 1 && cum[k + 1] > cum[k]) {
          const u2 = (want - cum[k]) / (cum[k + 1] - cum[k]);
          const X = xy[k][0] + (xy[k + 1][0] - xy[k][0]) * u2, Y = xy[k][1] + (xy[k + 1][1] - xy[k][1]) * u2;
          let a2 = Math.atan2(Y, X) * 180 / Math.PI; if (a2 < 0) a2 += 360;
          val = [Math.hypot(X, Y) / pxU, a2];
        }
        const a = xy[Math.max(0, k - 2)], b = xy[Math.min(n - 1, k + 2)];
        if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.5) continue;
        const ang = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI;
        const u = total > 0 ? cum[k] / total : 1;  // 0＝最舊、1＝最新
        const fsz = v2 ? +(13 * (0.76 + 0.3 * u)).toFixed(1) : null;   // 桌機：越新越大（9.9 → 13.8px 的框，腳本身約 8～11px）
        // 退到背景（dim）的腳印縮成 ROT_REST_SZ 倍；滑到它時 highlightClock 換成焦點那一版（原尺寸、原密度）
        const szF = v2 ? [fsz, fsz] : [14, 12];
        out[k] = { value: val, symbol: foot % 2 ? FOOT_L : FOOT_R, symbolSize: dim ? szF.map(v => +(v * ROT_REST_SZ).toFixed(1)) : szF, symbolKeepAspect: true,
          // 腳印的路徑是腳尖朝上畫的；ECharts 的 symbolRotate 正值＝逆時針，所以轉 (方向 − 90°)
          symbolRotate: ang - 90, foot: foot % 2 ? 'L' : 'R', fu: total > 0 ? want / total : 1,   // fu＝弧長比例（補間搬腳印用）
          itemStyle: { color: hexA(col, loA + (hiA - loA) * u), borderWidth: 0 } };
        foot++;
      }
      return out;
    };
    // 剛換段的族群（看「最新」那一天、或即時模式下盤中跨過象限）：外圈一圈 2px 階段色環
    const movedArr = top.slice(0, nG).filter(r => r.moved);
    /* 補間（rotTween，2026-09-24）要知道每個族群「目標」的軌跡點，所以先算好掛在列上；
       `_pt`＝此刻畫面上的位置（補間中是中間值，平常就等於目標 p）。*/
    top.forEach(r => { r._tf = trailFull(r); r._pt = r.p; });
    const rotDeco = el._rotDeco = {};       // 非焦點腳印的兩個版本（背景版 D ／ 焦點版 F），給 highlightClock 換
    const o = {
      tooltip: {
        ...tip, trigger: 'item',
        /* ★ 2026-09-28（Andy：「點擊後需要出現的資訊在點擊圓圈旁內說明欄位簡短呈現」）：總覽小輪盤不用滑過提示框，
           改成「點一下 → 圓圈旁邊浮出一個只講這一點的說明框」（ovRotPop）。兩個都留的話，滑過去一個框、點下去又一個框，
           內容還一樣 —— 同一件事只留一個答案。資金流向頁那張照舊有提示框。*/
        ...(compact && id === 'rotClockMini' ? { show: false } : {}),
        formatter: (q) => {
          const r = q.data && q.data.row; if (!r) return '';
          const s = STAGE[r.stage];
          // 個股點：分母是所屬族群（和成分股清單、資金分流樹的葉節點同一個口徑）
          if (r.isStock) {
            return `<b>${fmt.esc(r.name)} ${fmt.esc(r.code)}</b>　<span style="color:${s.color}">${s.name}</span>`
              + `<br><span class="muted">屬於「${fmt.esc(r.gname || '')}」的成分股</span>`
              + `<br>${rotAx().x} ${r.rs >= 100 ? '+' : ''}${fmt.n(r.rs - 100, 2)}`
              + `<br>動能 ${r.mo >= 100 ? '+' : ''}${fmt.n(r.mo - 100, 2)}`
              + `<br>佔族群成交值 ${fmt.n(r.share, 1)}%`
              ;
          }
          return `<b>${fmt.esc(r.name)}</b>　<span style="color:${s.color}">${s.name}</span>`
            + `<br>${rotAx().x} ${r.rs >= 100 ? '+' : ''}${fmt.n(r.rs - 100, 2)}`
            + `<br>動能 ${r.mo >= 100 ? '+' : ''}${fmt.n(r.mo - 100, 2)}`
            + (r.was ? `<br>${back} 天前在「${STAGE[r.was].name}」${r.moved ? '　<b>已經換段</b>' : ''}` : '')
            /* 即時模式：把「上一個收盤在哪、現在在哪、走了多遠」三件事一次講完。
               只寫「現在在哪」的話，使用者看到一顆幾乎沒動的點會以為功能壞了。*/
            + (r.live ? `<br><span style="color:${s.color}">⚡ 盤中即時</span>`
              + `　族群報酬 ${fmt.pct((r.live.raw || r.live).ret * 100, 2)}（大盤代理值 ${fmt.pct((RLV.mkt || 0) * 100, 2)}）`
              + `<br>上一個收盤 ${rotAx().xs} ${fmt.n((r.live.raw || r.live).x0 - 100, 2)} / 動能 ${fmt.n((r.live.raw || r.live).y0 - 100, 2)}`
              + `<br><span class="muted">慣性（平盤也會走）${rotAx().xs} ${(r.live.raw || r.live).fx - (r.live.raw || r.live).x0 >= 0 ? '+' : ''}${fmt.n((r.live.raw || r.live).fx - (r.live.raw || r.live).x0, 2)}　動能 ${(r.live.raw || r.live).fy - (r.live.raw || r.live).y0 >= 0 ? '+' : ''}${fmt.n((r.live.raw || r.live).fy - (r.live.raw || r.live).y0, 2)}</span>`
              + `<br><b>今天推的</b> ${rotAx().xs} ${(r.live.raw || r.live).tdx >= 0 ? '+' : ''}${fmt.n((r.live.raw || r.live).tdx, 2)}　動能 ${(r.live.raw || r.live).tdy >= 0 ? '+' : ''}${fmt.n((r.live.raw || r.live).tdy, 2)}`
              + ((r.live.raw || r.live).stage0 !== (r.live.raw || r.live).stage
                ? `　<b>跨過象限：${STAGE[(r.live.raw || r.live).stage0].name} → ${STAGE[(r.live.raw || r.live).stage].name}</b>` : '')
              + `<br><span class="muted">權重是「價 × 量」估的，漲跌幅是真的</span>${r.live.raw ? `<br><span class="muted">圖上位移已放大 ×${RLV.k}（數字是真實值）</span>` : ''}` : '')
            + `<br>成交值佔比 ${fmt.n(r.share, 1)}%`;
        },
      },
      // N5（Andy 2026-09-19「輪動時鐘圓圈範圍擴大點」）：72% → 84%。
      // 標籤已經改成左右兩欄＋引線（不佔盤面），所以盤可以放大。
      polar: { center: ['50%', rotCy(compact) * 100 + '%'], radius: compact && !rotDesk() ? '66%' : Math.max(10, Rpx) },
      angleAxis: {
        type: 'value', min: 0, max: 360, startAngle: 0, clockwise: false, interval: 45,
        axisLine: { show: false }, axisTick: { show: false },
        /* ★ 2026-09-24：分界線改由下面的「細線」custom series 畫（只畫四個象限的分界，不再有 45° 那幾條斜線 ——
           那幾條剛好穿過每個象限的正中間，是雜訊不是資訊）。*/
        splitLine: { show: false },
        // 象限底色改由下面的「象限底色」custom series 畫（splitArea 只能照角度切，切不出由內到外的漸層）
        splitArea: { show: false },
        axisLabel: {
          /* opts.quads＝這張圖的象限標籤改由 HTML 卡片畫（可點、可展開），
             ECharts 這一組就要關掉，不然「領先」會在同一個位置疊出兩份。*/
          show: !opts.quads,
          margin: compact ? 6 : 10, fontSize: compact ? 12 : 14, fontWeight: 700,
          /* ★ v2 第 5 批：改用 rich text 上色。原本的 `color: (v) => …` 在極座標的角度軸上**沒有生效**，
             四個象限名一律畫成預設的黑色 —— 深色主題的總覽小時鐘與放大視窗上等於看不見（實測截圖）。*/
          formatter: (v) => { const s = CLOCK_SECTOR.find(z => Math.abs((z.from + z.to) / 2 - v) < 1); return s ? `{${s.k}|${STAGE[s.k].name}}` : ''; },
          rich: Object.fromEntries(CLOCK_SECTOR.map(s => [s.k, { color: STAGE[s.k].color, fontSize: compact ? 12 : 14, fontWeight: 700,
            textBorderColor: CH.panel, textBorderWidth: 3 }])),
        },
      },
      /* 2026-09-18（Andy 圖二「需要補充圓心到圓外 差異為何」）：
         以前是等距好幾圈細線，看不出哪一圈代表什麼。改成只留兩圈**虛線**，
         並在「怎麼看 ?」裡講清楚它們是什麼（2026-09-21 前是圖下方常駐的 #rotCenterNote，已移除）：
           0.5 圈＝今天最大偏離的一半　/　1.0 圈＝今天偏離最大的那個族群。
         `interval: maxR/2` 就是這兩圈，**軸的上限變了也不會跟著跑掉**。
         ★ 軸的上限 = 1.0 圈 ＋ 緩衝帶（CLOCK_TAIL）＋ 6% ——
           最後那 6% 是「點的半徑」本身要站的地方，不留的話回放到最極端那一天時
           那顆大圈會有一半落在盤外。*/
      radiusAxis: { type: 'value', min: 0, max: maxR * (1 + CLOCK_TAIL) * 1.06, axisLine: { show: false }, axisTick: { show: false },
        axisLabel: { show: false },
        // 兩圈虛線改由「細線」custom series 畫（同一個半徑：maxR/2 與 maxR），這裡關掉免得畫兩次
        splitLine: { show: false },
        splitNumber: 2, interval: maxR / 2 },
      series: [
        // 尾巴：這幾天走過的路
        /* ★ 設計系統 v2 第 5 批：每個族群仍然是**一條** line series、48 個點（E1 的補間、
           highlightClock 認 gid、驗收數「幾條尾巴」全部照舊）。改的是長相：
             · 顏色由舊到新漸強（焦點 15% → 90%；「全部」模式的非焦點 8% → 60%）
             · 焦點 2.4px、非焦點 1.4px；個股仍是細虛線（一眼分得出族群與個股）
             · 最新那一段畫方向箭頭、每 5 個交易日一顆小點（trailDeco）
             · 焦點模式下非焦點的尾巴 `baseOp:0`（資料還在、看不見）——
               點排行長條或清單時 highlightClock 會把被點的那一條打開，也就是「它變焦點」。
             · ★ 2026-09-25：卡片與放大視窗的非焦點改成 `baseOp: ROT_REST_OP`（淡腳印，見 restDim）；
               只有總覽小時鐘（compact）的非焦點還是 0。*/
        ...top.map((r, i) => {
          const col = STAGE[r.stage].color;
          const tf = r._tf;
          const op = trailOp(r);
          const dim = op > 0 && op < 1;           // 非焦點、退到背景的那幾條
          // 腳印關掉（只看軌跡）：資料只留折線那 48 點、不帶任何腳印 symbol；線關掉（只看腳印）：下面 lineStyle 寬 0
          const data = feetOn ? trailDeco(r, tf, col, dim) : tf.pts.slice();
          // 焦點那一版（原尺寸、原密度）只在滑到它時才算（highlightClock 讀 el._rotDeco），平常不花這份錢
          if (dim && feetOn) rotDeco[r.gid] = { D: data, F: () => trailDeco(r, tf, col, false) };
          return {
            /* symbol 'none'：只有腳印那幾個資料點自己帶 symbol（trailDeco），其餘 40 幾個點不建圖元。
               以前是 'circle' ＋ symbolSize 0 —— 16 條 × 48 點＝768 個看不見的圓也要每次重畫，
               補間每一幀都要 setOption，實測這一項讓每一幀的成本約翻倍（2026-09-24）。*/
            type: 'line', coordinateSystem: 'polar', silent: true, symbol: 'none', showSymbol: true, showAllSymbol: true,
            /* rotTrail＝這條是 top 裡第幾列的軌跡（1 起算）。2026-09-26 晚退回有腳印版時補上：
               這一版的補間與 highlightClock 仍照索引／gid 認人，這個旗標只給驗收的「尖端量尺」照 series 配對
               （非焦點 z 1.5、焦點 z 2 之後，顯示列表順序跟點的順序對不上，靠順序配對會配錯人）。*/
            rotTrail: i + 1,
            gid: r.gid,                                   // 給 highlightClock 認人用（圖四點長條時只亮這一族群）
            baseOp: op,                                   // highlightClock 還原時回到這個值（不是一律 1）
            rest: dim,                                    // highlightClock：滑到它時腳印換成焦點那一版（el._rotDeco），滑開換回來
            symbolSize: 0, data, z: dim ? 1.5 : 2,        // 背景腳印壓在焦點腳印底下
            itemStyle: { color: hexA(col, .9), opacity: op },
            /* 手機：線本身不畫（寬 0），路徑只由腳印表示。
               桌機：照參考檔在腳印底下留一條 1.2px、25% 的極淡細線 —— 腳印是「一步一步」，細線把步與步串成一條路，
               族群多的時候比較看得出哪一串腳印屬於哪一顆點。opacity 仍然留著，highlightClock 與驗收都讀它。*/
            lineStyle: { color: hexA(col, v2 ? .25 : .5), width: v2 && lineOn ? (dim ? .8 : 1.2) : 0, opacity: op },
          };
        }),
        /* ★ 盤中即時的主角：那條「上一個收盤 → 現在」的箭頭。

           為什麼用 `custom` 而不是 line＋`symbol:'arrow'`：
           ECharts 的 line series 不會把箭頭**轉到線的方向**（symbolRotate 是固定值），
           在極座標上每條線的方向都不一樣，所以那條路走不通。
           `custom` 的 `renderItem` 拿得到 `api.coord()`（極座標 → 像素），
           於是箭頭可以在**像素空間**算得精準，粗細也不會被半徑縮放影響。

           ★★ 箭頭大小跟著「真實位移的長度」縮放（`L * 0.45`，上限 9px）。
              固定大小的箭頭會讓 4px 的位移看起來像 12px —— 那就是變相放大位移。
              位移小，箭頭就小；位移大，箭頭才大。**位置本身一個像素都沒有被動過。** */
        /* ★★ 這兩個 series **永遠都在**（關掉即時時 data 是空陣列），不要寫成
           `...(liveArr.length ? [...] : [])`。
           2026-09-22 第一次跑驗收就被「那條線也真的不見了」抓到：
           重畫時大多數情況走的是 `notMerge: false`（點才會平滑滑過去），
           而 **merge 是照索引對的 —— 新的 series 陣列變短，ECharts 不會把多出來的舊 series 移掉**，
           於是按「退回盤後」之後箭頭還留在圖上。
           固定 series 數是最省事也最不容易再犯的解法：數量不變，merge 就只是把資料換成空的。*/
        {
          /* z 要**比族群點（5）與個股點（6）都高**。
             2026-09-22 第一版寫 z:4，截圖之後發現「彩色那一段只有 4px，而族群點的直徑最大 26px」——
             箭頭整段藏在圓圈底下，等於沒畫。畫在上面之後它像一根指針貼在圓圈上，
             走得多的那幾個（8～20px）則會明顯戳出圓圈外。*/
          type: 'custom', coordinateSystem: 'polar', z: 7, silent: true, name: '即時位移',
          data: liveArr.map(r => ({ value: [r.p[0], r.p[1]], row: r })),
          renderItem: (params, api) => {
            const r = liveArr[params.dataIndex]; if (!r) return null;
            const a = api.coord([r.p0[0], r.p0[1]]);      // 上一個收盤
            const f = api.coord([r.pf[0], r.pf[1]]);      // 持平基準（慣性走到的地方）
            const pp = r._pt || r.p;                       // 補間中＝此刻畫面上的位置
            const b = api.coord([pp[0], pp[1]]);          // 現在
            if (!a || !f || !b) return null;
            const col = STAGE[r.stage].color;
            const kids = [];
            // ① 慣性那一段：灰色虛線、細。它**不是**今天的錢做的，所以不可以搶眼。
            const iL = Math.hypot(f[0] - a[0], f[1] - a[1]);
            if (iL > 0.4) {
              kids.push({ type: 'line', shape: { x1: a[0], y1: a[1], x2: f[0], y2: f[1] },
                style: { stroke: hexA(CH.ink2, .8), lineWidth: 1.8, lineDash: [3, 3] } });
              // 起點（上一個收盤）留一顆空心小圈，才看得出「從這裡走到那裡」
              kids.push({ type: 'circle', shape: { cx: a[0], cy: a[1], r: 2.6 },
                style: { fill: CH.panel, stroke: hexA(CH.ink3, .9), lineWidth: 1.2 } });
            }
            /* ② 今天的錢推出來的那一段：粗、亮色、有箭頭。這才是使用者要看的東西。
               ★★ 箭頭大小跟著**真實長度**縮放（L × 0.45，上限 9px）。
                  固定大小的箭頭會讓 4px 的位移看起來像 12px —— 那就是變相放大位移。*/
            const dx = b[0] - f[0], dy = b[1] - f[1];
            const L = Math.hypot(dx, dy);
            if (L > 0.4) {
              const ux = dx / L, uy = dy / L;
              const head = Math.min(9, Math.max(2, L * 0.45));
              const hw = head * 0.45;
              const bx = b[0] - ux * head, by = b[1] - uy * head;
              /* ★ 針身用 `CH.ink`（深色主題近白、淺色主題近黑），外圈才用族群的階段色。
                 2026-09-22 截圖之後改的：本來針身是階段色、外圈描面板底色，
                 而這根針**就站在同一個階段色的圓圈上** —— 同色疊同色，等於看不見。
                 亮色針 ＋ 彩色光暈在深淺兩種主題下都跳得出來，
                 而且顏色的語意沒有被搶走（階段仍然由那顆圓圈的顏色講）。*/
              kids.push({ type: 'line', shape: { x1: f[0], y1: f[1], x2: bx, y2: by },
                style: { stroke: col, lineWidth: 5.6, lineCap: 'round', opacity: .95 } });
              kids.push({ type: 'line', shape: { x1: f[0], y1: f[1], x2: bx, y2: by },
                style: { stroke: CH.ink, lineWidth: 2.6, lineCap: 'round' } });
              kids.push({ type: 'polygon', shape: { points: [[b[0], b[1]],
                [bx - uy * hw, by + ux * hw], [bx + uy * hw, by - ux * hw]] },
                style: { fill: CH.ink, stroke: col, lineWidth: 1.4 } });
            }
            // 兩段都小於一個像素就整個不畫（畫出來只是一顆看不出方向的髒點）
            if (!kids.length) return null;
            return { type: 'group', children: kids };
          },
        },
        /* 端點的漣漪：Andy 要「會動」。這一圈純粹是「這顆點是即時的」的標記，
           它**不代表任何數值**，所以不會讓人把它讀成「走了這麼遠」。
           （和上面那個 custom 一樣：永遠存在，關掉即時時 data 是空的。）*/
        {
          type: 'effectScatter', coordinateSystem: 'polar', z: 3, silent: true, name: '即時',
          // 使用者要求減少動態：漣漪改成靜態空心圈（它只是「這顆是即時的」標記，不代表數值）
          showEffectOn: reduce ? 'emphasis' : 'render', rippleEffect: { brushType: 'stroke', scale: 3.2, period: 3.4 },
          symbolSize: reduce ? 14 : 6,
          data: liveArr.map(r => ({ value: [r.p[0], r.p[1]],
            itemStyle: reduce ? { color: 'transparent', borderColor: STAGE[r.stage].color, borderWidth: 1.5 }
              : { color: STAGE[r.stage].color, opacity: .9 } })),
        },
        /* 象限底色（設計系統 v2 §3.2-1）。
           ★ 2026-09-24（Andy：「輪動時鐘分層需要漸層 並且需搭配細線描繪優化他」）：
             第 5 批是 4 象限 × 3 圈 ＝ 12 塊**硬邊**扇形（.07／.14／.20 三階）。改成每個象限**一塊**扇形，
             填色是以盤心為圓心的**徑向漸層**（global 座標，四塊共用同一個圓心與半徑，所以接縫處顏色連續）：
             圓心幾乎透明 → 兩圈虛線處逐漸加深 → 盤緣最濃。「離圓心越遠＝跟大盤差越多」還是看得見，
             只是從三級台階變成一條平順的坡。圈與圈的界線交給下面的「細線」。
           ⚠ 這個 series 刻意排在「即時位移」之後：驗收用 `find(type==='custom')` 認即時那一條。*/
        {
          type: 'custom', coordinateSystem: 'polar', z: 0, silent: true, name: '象限底色', animation: false,
          data: [[0, 0], [1, 0], [2, 0], [3, 0]],
          renderItem: (params, api) => {
            const cs = params.coordSys; if (!cs || !cs.r) return null;
            const s = CLOCK_SECTOR[api.value(0)];
            if (!s) return null;
            const R = cs.r, A = (v2 ? ROT_GRAD_V2 : ROT_GRAD_A)[lt ? 1 : 0], col = STAGE[s.k].color;
            const f = (v) => Math.max(0, Math.min(1, v / axisMax));
            // zrender 的扇形角度：弧度、從 +x 起算、畫面上順時針為正；時鐘是逆時針 → 起訖都取負號
            return { type: 'sector', silent: true,
              shape: { cx: cs.cx, cy: cs.cy, r0: 0, r: R,
                startAngle: -s.to * Math.PI / 180, endAngle: -s.from * Math.PI / 180, clockwise: true },
              style: { fill: { type: 'radial', x: cs.cx, y: cs.cy, r: R, global: true, colorStops: [
                { offset: 0, color: hexA(col, A[0]) },
                { offset: f(maxR / 2), color: hexA(col, A[1]) },
                { offset: f(maxR), color: hexA(col, A[2]) },
                { offset: 1, color: hexA(col, A[3]) }] } } };
          },
        },
        /* 細線 ＝ 雷達的刻度（2026-09-24，Andy：「輪動時鐘 改成 足跡輪盤，要有點像是雷達的樣貌」）。
           全部 1px、低對比（ink3 的 10～42%），深淺主題都跟著 CH 換色；**全部靜態**，沒有會一直轉的掃描線
           （Andy 不要持續動的東西 —— 這張圖唯一會動的是點移動時的水波）：
             · 同心圓：四圈等距的極淡細圓（雷達的距離環）＋ 兩圈有意思的虛線
               （今天最大偏離的一半／今天偏離最大的那個族群，「怎麼看 ?」裡講的就是這兩圈）＋ 盤緣
             · 十字線：四個象限的分界（實線，比其他刻度清楚一階）
             · 放射狀刻度：每 30° 一條極淡的細線，從內圈畫到盤緣
             · 外圈角度刻度：盤緣內側每 10° 一小格（30° 的長一點）
             · 圓心一個小點
           以前分界是 angleAxis 的 splitLine（每 45° 一條，連象限正中間都有一條斜線），圈是 radiusAxis 的 splitLine；
           兩者都關掉改由這裡畫，才能分開控制粗細與透明度。*/
        {
          type: 'custom', coordinateSystem: 'polar', z: 1, silent: true, name: '細線', animation: false,
          data: [[0, 0]],
          renderItem: (params) => {
            const cs = params.coordSys; if (!cs || !cs.r) return null;
            const R = cs.r, k = R / axisMax, cx = cs.cx, cy = cs.cy;
            const st = (a, dash) => ({ fill: 'none', stroke: hexA(CH.ink3, a), lineWidth: 1, ...(dash ? { lineDash: dash } : {}) });
            const kids = [];
            if (v2) {
              /* 桌機（參考檔的盤面）：
                   · 三圈虛線（4,4）：今天最大偏離的一半／今天偏離最大的那個族群／盤緣 ——
                     參考檔是 0.35／0.68／1.0，我們的兩圈是「有意思的那兩圈」（約 0.40／0.80，「怎麼看 ?」講的就是它們），
                     位置不改成參考檔的比例：改了那兩圈就不再代表任何數字。
                   · 十字軸：實線、極淡
                   · 盤緣 72 刻（每 5°）：30° 主刻 7px、15° 中刻 5px、其餘 3px，由濃到淡
                 參考檔沒有的「放射狀細線」「三圈距離環」「圓心小點」這一版拿掉（參考檔的盤面比較乾淨）。
                 顏色一律從 CH 拿（深色主題近白、淺色主題近黑），不寫死白色 —— 淺色主題下白線會整個看不見。*/
              const ink = lt ? CH.ink : '#ffffff';
              const sv = (a, dash) => ({ fill: 'none', stroke: hexA(ink, a), lineWidth: 1, ...(dash ? { lineDash: dash } : {}) });
              kids.push({ type: 'circle', shape: { cx, cy, r: maxR / 2 * k }, style: sv(lt ? .16 : .12, [4, 4]) });
              kids.push({ type: 'circle', shape: { cx, cy, r: maxR * k }, style: sv(lt ? .18 : .14, [4, 4]) });
              ROT_RING_LBL.forEach(([f, t]) => kids.push({ type: 'text', silent: true,
                style: { x: cx + 4, y: cy - Math.sqrt(f) * maxR * k - 2, text: t, fontSize: 11, fill: hexA(CH.ink3, lt ? .85 : .8),
                  textVerticalAlign: 'bottom', verticalAlign: 'bottom' } }));
              kids.push({ type: 'circle', shape: { cx, cy, r: R - 0.5 }, style: sv(lt ? .30 : .25, [4, 4]) });
              kids.push({ type: 'line', shape: { x1: cx - R, y1: cy, x2: cx + R, y2: cy }, style: sv(lt ? .16 : .12) });
              kids.push({ type: 'line', shape: { x1: cx, y1: cy - R, x2: cx, y2: cy + R }, style: sv(lt ? .16 : .12) });
              for (let i = 0; i < 72; i++) {
                const t = i * 5 * Math.PI / 180, major = i % 6 === 0, mid = i % 3 === 0;
                const len = major ? 7 : mid ? 5 : 3;
                kids.push({ type: 'line', shape: { x1: cx + Math.cos(t) * (R - len), y1: cy - Math.sin(t) * (R - len), x2: cx + Math.cos(t) * R, y2: cy - Math.sin(t) * R },
                  style: { stroke: hexA(ink, major ? (lt ? .5 : .45) : mid ? (lt ? .28 : .22) : (lt ? .12 : .08)), lineWidth: major ? 1.5 : 1 } });
              }
              return { type: 'group', silent: true, children: kids };
            }
            // 距離環（極淡）
            [0.25, 0.5, 0.75].forEach(f => kids.push({ type: 'circle', shape: { cx, cy, r: R * f }, style: st(lt ? .14 : .12) }));
            // 放射狀刻度（每 30°，避開十字線那四條）
            for (let a = 30; a < 360; a += 30) {
              if (a % 90 === 0) continue;
              const t = a * Math.PI / 180, r0 = R * 0.12;
              kids.push({ type: 'line', shape: { x1: cx + Math.cos(t) * r0, y1: cy - Math.sin(t) * r0, x2: cx + Math.cos(t) * R, y2: cy - Math.sin(t) * R },
                style: st(lt ? .12 : .10) });
            }
            // 外圈角度刻度（盤緣內側，每 10°；30° 的長一點）
            for (let a = 0; a < 360; a += 10) {
              const t = a * Math.PI / 180, len = a % 30 === 0 ? 7 : 4;
              kids.push({ type: 'line', shape: { x1: cx + Math.cos(t) * (R - len), y1: cy - Math.sin(t) * (R - len), x2: cx + Math.cos(t) * R, y2: cy - Math.sin(t) * R },
                style: st(lt ? .34 : .30) });
            }
            // 十字線（象限分界）＋ 兩圈有意思的虛線 ＋ 盤緣
            kids.push({ type: 'line', shape: { x1: cx - R, y1: cy, x2: cx + R, y2: cy }, style: st(lt ? .30 : .26) });
            kids.push({ type: 'line', shape: { x1: cx, y1: cy - R, x2: cx, y2: cy + R }, style: st(lt ? .30 : .26) });
            kids.push({ type: 'circle', shape: { cx, cy, r: maxR / 2 * k }, style: st(lt ? .36 : .34, [3, 4]) });
            kids.push({ type: 'circle', shape: { cx, cy, r: maxR * k }, style: st(lt ? .42 : .40, [3, 4]) });
            ROT_RING_LBL.forEach(([f, t]) => kids.push({ type: 'text', silent: true,
                style: { x: cx + 4, y: cy - Math.sqrt(f) * maxR * k - 2, text: t, fontSize: 11, fill: hexA(CH.ink3, lt ? .85 : .8),
                  textVerticalAlign: 'bottom', verticalAlign: 'bottom' } }));
            kids.push({ type: 'circle', shape: { cx, cy, r: R - 0.5 }, style: st(lt ? .34 : .30) });
            // 圓心一個小點
            kids.push({ type: 'circle', shape: { cx, cy, r: 2 }, style: { fill: hexA(CH.ink3, lt ? .55 : .5), stroke: 'none' } });
            return { type: 'group', silent: true, children: kids };
          },
        },
        /* 剛換段的色環（取代原本 shadowBlur:14 的發光）：靜態、不閃爍，一眼看得出「這幾顆剛換段」。
           第三個值是 highlightClock 用的「亮／暗」旗標。*/
        {
          type: 'custom', coordinateSystem: 'polar', z: 4, silent: true, name: '換段色環',
          data: movedArr.map(r => ({ value: [r.p[0], r.p[1], 1], gid: r.gid })),
          renderItem: (params, api) => {
            const r = movedArr[params.dataIndex]; if (!r) return null;
            const q = api.coord([api.value(0), api.value(1)]);
            return { type: 'circle', silent: true, shape: { cx: q[0], cy: q[1], r: r.sz / 2 + 3.5 },
              style: { fill: 'none', stroke: STAGE[r.stage].color, lineWidth: 2, opacity: api.value(2) ? 1 : .18 } };
          },
        },
        // 現在的位置（族群：實心圓）
        /* v2：焦點族群實心＋2px 面板色描邊、名字 12px 粗體深字；非焦點 70%、名字一般字重 --ink-3。
           編號模式時 formatter 改寫編號（查 rotNum，所以視窗縮放跨過 560px 時 relayout 會整張重畫）。*/
        {
          type: 'scatter', coordinateSystem: 'polar', z: 5, name: '族群',
          data: top.slice(0, nG).map(r => {
            const f = isF(r);
            return { value: [r.p[0], r.p[1]], row: r, num: r.num, baseOp: f ? 1 : .7,
              /* 桌機（參考檔）：發光核心＋1px 白外圈 —— 實心的階段深淺色（離圓心越遠越濃那條規則不變）、
                 shadowBlur 6 的同色微光（參考檔寫「微螢光控制在 6px 內」），外面一圈 1px 近白細邊。
                 手機照舊是水滴（徑向高光）。*/
              itemStyle: v2
                ? { color: r.dotCol, borderColor: lt ? 'rgba(255,255,255,.95)' : 'rgba(255,255,255,.85)', borderWidth: 1,
                    shadowBlur: 6, shadowColor: hexA(STAGE[r.stage].color, lt ? .45 : .7), opacity: f ? 1 : .7 }
                : { color: rotDrop(r.dotCol), borderColor: hexA(CH.panel, .92), borderWidth: f ? 2 : 1.5, opacity: f ? 1 : .7 },
              // 左半邊的點把名字放左邊、右半邊放右邊，字才不會全部擠在同一側疊住
              label: { position: r.p[1] > 95 && r.p[1] < 265 ? 'left' : 'right',
                color: f ? CH.ink : CH.ink3, fontWeight: f ? 700 : 400 } };
          }),
          symbolSize: (v, q) => q.data.row.sz,
          label: { show: !compact, distance: 7, color: CH.ink2, fontSize: LBL_FS,
            // 描邊用面板底色，深淺主題都要跟著換（以前寫死 '#0b0f1a'，淺色主題下是黑邊白底）
            textBorderColor: CH.panel, textBorderWidth: 3,
            /* 桌機（參考檔的「行內名稱膠囊」）：名字寫在一顆深底圓角小膠囊裡、1px 淡邊，貼在點旁邊（優先右側）。
               膠囊本身就把字跟底下的色塊隔開了，所以不再描邊。編號模式（手機）照舊。*/
            ...(v2 && !numMode ? { backgroundColor: lt ? 'rgba(255,255,255,.92)' : 'rgba(7,19,34,.88)',
              borderColor: lt ? hexA(CH.ink, .14) : 'rgba(255,255,255,.12)', borderWidth: 1, borderRadius: 4,
              padding: [2, 5], textBorderWidth: 0 } : {}),
            formatter: (q) => (rotNum[id] ? String(q.data.num) : q.data.row.name) },
          labelLine: { show: !compact, lineStyle: { color: hexA(CH.ink3, .55), width: 1 } },
          /* ★ 不要用 labelLayout: { hideOverlap: true }。
             那是「疊到就把後面那個**藏起來**」—— Andy 2026-09-18 圖二講的
             「自體態粗都擠在一起了」正是這個：名字沒排開，是被吃掉。
             改成左右兩欄＋引線（和 3D 剖析圖 E1 同一套）：
             先把每個點轉成像素座標，依 x 決定排左欄還是右欄，欄內依 y 由上而下擺，
             擺不下就由下往上收，最後夾在畫布內。每個標籤再拉一條細線回到自己的點。*/
          labelLayout: (q) => rotLabelAt(id, q.dataIndex),   // 左右兩欄／編號模式都查同一張表
        },
        /* 階段三：使用者點開的個股（Andy 2026-09-21「也可以點擊，並顯示在圖上」）。
           ★ **樣式一定要和族群分得出來**：族群是實心圓、個股是空心圓（只有一圈邊）＋
             細虛線軌跡，「怎麼看 ?」裡也寫了哪個是哪個。
             一樣畫成實心圓的話，盤上會變成 26 顆長得一模一樣的點，
             使用者根本不知道自己剛剛點開的是哪幾顆。
           ★ 圈圈大小改用「佔所屬族群成交值的比例」（族群那一顆用的是佔全市場），
             兩者的分母不同，直接共用同一支 symbolSize 會讓個股全部比族群還大。*/
        ...(top.length > nG ? [{
          type: 'scatter', coordinateSystem: 'polar', z: 6, name: '個股',
          data: top.slice(nG).map(r => ({ value: [r.p[0], r.p[1]], row: r, num: r.num, baseOp: 1,
            itemStyle: { color: hexA(STAGE[r.stage].color, .16), borderColor: depthColor(r), borderWidth: 2 },
            label: { position: r.p[1] > 95 && r.p[1] < 265 ? 'left' : 'right' } })),
          symbolSize: (v, q) => q.data.row.sz,
          label: { show: !compact, distance: 7, color: CH.ink3, fontSize: LBL_FS,
            textBorderColor: CH.panel, textBorderWidth: 3,
            ...(v2 && !numMode ? { backgroundColor: lt ? 'rgba(255,255,255,.92)' : 'rgba(7,19,34,.88)',
              borderColor: lt ? hexA(CH.ink, .14) : 'rgba(255,255,255,.12)', borderWidth: 1, borderRadius: 4,
              padding: [2, 5], textBorderWidth: 0 } : {}),
            formatter: (q) => (rotNum[id] ? String(q.data.num) : (q.data.row.lbl || q.data.row.name)) },
          labelLine: { show: !compact, lineStyle: { color: hexA(CH.ink3, .45), width: 1, type: 'dashed' } },
          // 標籤位置查的是同一張表，索引要加上族群的筆數（見上面 `top` 的排序註解）
          labelLayout: (q) => rotLabelAt(id, nG + q.dataIndex),
        }] : []),
      ],
      graphic: compact ? [] : [
        /* ★ 2026-09-20：圖裡的四個 ↻ 箭頭移除，方向改用圖下方那一行字講。
           查出來的事實（多寬度掃描量的，不是感覺）：
             · 放在「兩段的交界」（正上下左右，41%）→ 撞到跑到圓周上的族群名
               （1280px：↻ × 晶圓代工 重疊 17×12px）；
             · 挪到「每一段的外角」（47%）→ 撞到該段自己的名字
               （落後／改善／領先／轉弱 本來就寫在那個角度的圓周外側）。
           極座標圓上能放東西的位置就這兩種，兩種都已經有人了 ——
           再調數字只是在換一個會撞的日子，所以不繼續研究，直接把方向講成文字。
           （Andy 在 A4 輪動時鐘的需求第 2 條本來就寫「移除旋轉箭頭」。）*/
        /* ★ 2026-09-20：原本這裡有三行說明，在 1280px 的畫面上整串凸出容器 26px、
            而且壓到右下角那個 ↻ 箭頭（新的多寬度掃描量出來的）。
            「↻ 箭頭＝行進方向」那一句搬到文字說明裡（當時是 #rotCenterNote，
            2026-09-21 起併進「怎麼看 ?」）—— 它是 HTML，
            會自己換行，任何寬度都不可能溢出。圖裡只留「回放日期」與一行最短的比例說明。*/
        /* ★ 2026-09-24 夜（桌機）：盤放大到離容器邊 14px、象限卡推到盤外的四個角之後，右下角正好是「轉弱」卡 ——
           這行字壓在卡上。桌機改成置中貼底、而且只在回放／即時時才寫（那兩件事不寫會讀錯）；
           「圈圈大＝佔比高 · 離圓心遠＝差大盤多」這句是讀法，在「怎麼看 ?」裡已經有，不必常駐。手機照舊右下角。*/
        (v2 ? { type: 'text', left: 'center', bottom: 0, silent: true, z: 20,
          style: { text: [frameDate ? '⏱ 回放：' + frameDate : '', liveArr.length ? '⚡ 即時：灰虛線＝慣性　亮色箭頭＝今天推的' + (RLV.k > 1 ? `（位移已放大 ×${RLV.k}）` : '') : '']
              .filter(Boolean).join('\n'),
            fill: hexA(CH.ink2, .8), fontSize: 12, lineHeight: 16, textAlign: 'center',
            backgroundColor: hexA(CH.panel, .75), padding: [1, 6], borderRadius: 4 } }
        : { type: 'text', right: 12, bottom: 8, silent: true,
          style: { text: (frameDate ? '⏱ 回放：' + frameDate + '\n' : '')
              /* 即時模式時多一行講箭頭是什麼。只有一行、而且刻意不寫數字 ——
                 數字全部在圖下方那條狀態列裡，圖上塞數字一定會撞到族群名。*/
              + (liveArr.length ? '⚡ 即時：灰虛線＝慣性　亮色箭頭＝今天推的' + (RLV.k > 1 ? `（位移已放大 ×${RLV.k}）` : '') + '\n' : '')
              + '圈圈大＝佔比高　·　' + rotAx().far,
            fill: hexA(CH.ink2, .55), fontSize: 12, lineHeight: 16, textAlign: 'right' },
        })],
    };
    /* N3（Andy 2026-09-19「族群在時鐘上要像螞蟻一樣可以緩步移動，而非定格方式，
       這樣播放才有趨勢性」）：回放時**不要** notMerge。
       notMerge 會把整個 series 換掉 —— ECharts 認不出「還是同一顆點」，
       所以每一幀都是重畫、看起來像跳格。用 merge 的話它會把舊位置補間到新位置，
       點就自己沿著路徑走過去了。
       只有「族群數真的變了」（換篩選、換天數）才需要 notMerge，否則會留下殘線。*/
    const shape = top.length + '|' + top.map(r => r.gid).join(',');
    const sameShape = rotLastShape[id] === shape;
    rotLastShape[id] = shape;
    /* 補間時間＝播放間隔（ROT_ANIM_MS）。兩者相等的時候一天接著一天、中間沒有空檔，
       所以看起來是「等速滑過去」而不是「走一步停一下」。easing 一定要 linear：
       easeOut 會在每一天的尾巴急停，那正是「段點段點」的另一個來源。*/
    o.animationDurationUpdate = ROT_ANIM_MS;
    o.animationEasingUpdate = 'linear';
    /* ★ 2026-09-24（Andy：「移動時點會卡頓跳動」）：卡片與放大視窗的時鐘改由自己的 rAF 補間（rotTween，見下面）。
       ECharts 內建的 merge 補間有三個對不齊的地方，量出來就是他看到的「卡頓跳動」：
         ① 名字膠囊的位置由 labelLayout 查表，表是用「目標」座標算的 —— 點還在路上，名字已經瞬移到終點
         ② 腳印是 line series 上的個別資料點，換一天就換一批索引 —— 舊的消失、新的冒出來，一格一格跳
         ③ 每次重畫後 relayout 會再 setOption 一次，把還在跑的補間從中途重新開始
       所以內建補間關掉（durationUpdate 0＝瞬間到位），每一幀由 rotTween 把「點、軌跡、腳印、名字、換段色環、即時箭頭」
       一起放到同一個中間位置。總覽小時鐘（compact）沒有名字與腳印，照舊用內建的。*/
    if (!compact) o.animationDurationUpdate = 0;
    /* 使用者要求減少動態（prefers-reduced-motion）：補間整個關掉，播放變成一天一跳。
       ⚠ 420ms 的播放補間不受「動效 ≤ 240ms」那條限制 —— 那是 Andy 2026-09-20 指定的「資料的播放速度」，
       不是介面過場（見 ROT_ANIM_MS 的註解）。*/
    if (reduce) o.animation = false;
    /* ★ 2026-09-24 夜（審查 R2 #15：回放 7～10 fps，每一步整份重設兩次）：名字排版改在 setOption **之前**算。
       以前是「setOption 畫一次 → 用 convertToPixel 量點的像素 → 排名字 → 再 setOption 一次」，
       回放每 420ms 一步就是兩次整條管線。點的像素其實用極座標自己算得出來（圓心在容器中央、
       半徑 rotGeo、角度逆時針從 +x 起算，和 polar 的設定同一組數），所以給排版一個「假的 chart」
       只回答 convertToPixel，名字排好直接寫進 o.series，整步只剩一次 setOption。
       容器縮放時的 relayout 仍然用真的 chart 量（那時候圖已經畫好了）。*/
    const applyLbl = (cc) => {
      rotLbl[id] = numMode ? layoutRotNums(cc, el, top, !!opts.quads) : layoutRotNear(cc, el, top, isF, !!opts.quads);
      /* 寬畫面（layoutRotNear）：排得下的才寫名字；引線只有離點遠的焦點族群才畫。*/
      if (!numMode) {
        const L2 = rotLbl[id];
        o.series.forEach(s => {
          if (s.type !== 'scatter') return;
          const off = s.name === '個股' ? nG : 0;
          (s.data || []).forEach((d, j) => {
            const m = L2[off + j];
            d.lblShow = !!m;                     // highlightClock 還原時回到這個值（滑到沒寫名字的點會暫時寫出來）
            d.label = { ...(d.label || {}), show: !!m };
            d.labelLine = { show: !!(m && m.lead) };
          });
        });
      }
      /* 編號模式：寫在點裡的編號用白字／深字、不描邊；寫在點外的用 --ink 粗體＋面板色描邊。
         這要等排版算完才知道，所以在第二次 setOption 之前改 data 上的 label。*/
      if (numMode) {
        const L2 = rotLbl[id];
        o.series.forEach(s => {
          if (s.type !== 'scatter') return;
          const off = s.name === '個股' ? nG : 0;
          (s.data || []).forEach((d, j) => {
            const m = L2[off + j]; if (!m) return;
            d.label = { ...(d.label || {}), color: m.inside ? m.ink : CH.ink, fontWeight: 700,
              textBorderWidth: m.inside ? 0 : 3 };
          });
        });
      }
      // 驗收用：量兩兩不重疊、全在畫布內（只有卡片那張圖要攤出來，不然放大時會互相蓋掉）
      if (opts.expose) window.App._rotLabels = Object.keys(rotLbl[id]).map(k => rotLbl[id][k].rect);
      // 象限卡的位置是從容器尺寸算出來的，所以和族群名標籤走同一個重排時機（含 120ms 去抖動）
      if (opts.quads) rotQuadChips(el);
    };
    let lblPre = false;
    if (!compact && pxU > 0) {
      const W0 = el.clientWidth || 0, H0 = el.clientHeight || 0;
      if (W0 && H0) {
        applyLbl({ getOption: () => ({ series: [{ type: 'scatter' }] }),
          convertToPixel: (_q, v) => { const t = v[1] * Math.PI / 180, rr = v[0] * pxU; return [W0 / 2 + rr * Math.cos(t), H0 / 2 - rr * Math.sin(t)]; } });
        lblPre = true;
      }
    }
    const c = chart(id, o, { notMerge: !sameShape });
    /* 水波（Andy 2026-09-24「結合水滴這概念，當他移動會有水波紋」）：點真的挪了位置才冒，靜止時不冒。
       幾何跟 polar 的設定一致（center 50%／52%、radius 84%／66% 的基準是 min(寬,高)/2）。*/
    rotRipple(el, top, { cx: (el.clientWidth || 0) / 2, cy: (el.clientHeight || 0) * rotCy(compact), k: pxU },
      sameShape, rotRippleOn(id, compact, reduce), isF);
    rotFxScan(el, rotScanOn(id, compact, reduce), compact);
    el._hiGid = null;                  // 剛重畫完＝沒有任何一個被單獨亮起來（highlightClock 用它擋重複重畫）
    el._hovGid = null;                 // 滑鼠 hover 的狀態也一起歸零（下一次 mousemove 會重新判斷）
    /* 標籤排版要等圖畫完（要有像素座標才知道誰在左誰在右），
       所以先畫一次、算好位置、再 setOption 一次讓 labelLayout 查表。
       第二次不用 notMerge，只是重跑一次標籤排版，不重建尾巴。*/
    /* 驗收要「用數值比，不要用眼睛」量「越外圈顏色越深」，所以把每顆點的
       半徑、混出來的顏色、以及那一段的原色一起攤出來 ——
       混色是 mixHex(底色, 原色, w)，量的人可以從 (顏色, 原色, 底色) 反推出 w，
       再驗 w 真的隨半徑遞增。攤的是**畫上去的值**，不是我心裡想的值。*/
    if (opts.expose) {
      window.App._rotBg = CH.panel;
      window.App._rotPts = top.map(r => ({ gid: r.gid, name: r.name,
        // 下鑽之後盤上會同時有族群與個股，驗收要分得出來（點數變多的是哪一種）
        code: r.code || null, stock: !!r.isStock,
        /* 驗收「即時模式下座標真的變了／退出後真的變回來」量的是這兩個值 ——
           它們就是畫上去的那一點，不是我心裡想的那一點。*/
        x: +(+r.rs).toFixed(4), y: +(+r.mo).toFixed(4), live: !!r.live,
        r: +(r.p[0] / maxR).toFixed(4), color: depthColor(r), base: STAGE[r.stage].color }));
      /* 那條「上一個收盤 → 現在」的線：把兩端的**極座標**攤出來，
         驗收再用 `App.rotLiveSeg()` 換成像素長度（那才是「使用者真的看到一條線」）。*/
      // 這一輪盤上真的有箭頭的族群 —— 圖下方那排讀數只列這幾個（見 rlvTop 的註解）
      rlvShown = new Set(liveArr.map(r => r.gid));
      /* 2026-10-06（既有紅字清理）：盤面的尺（√ 尺度的反函數要用到）。4e9c2ad5 起半徑是 √u，畫面位移跟資料位移不再成正比，
         驗收要「把畫上去的兩端反推回資料、跟 tdx／tdy 比」才驗得到「沒有額外放大」—— 反推要知道這幾個數。只是讀數，不影響畫面。*/
      window.App._rotScale = { sx, sy, sr, maxR: CLOCK_MAXR };
      window.App._rotLiveAt = liveArr.map(r => ({ gid: r.gid, name: r.name,
        p0: r.p0, pf: r.pf, p1: r.p,
        dx: +r.live.dx.toFixed(4), dy: +r.live.dy.toFixed(4),
        tdx: +r.live.tdx.toFixed(4), tdy: +r.live.tdy.toFixed(4),
        jump: r.live.stage0 !== r.live.stage }));
      window.App._rotFrame = { frame, date: frameDate, span, trail: trailOn, line: trailOn && lineOn, feet: trailOn && feetOn,
        /* ★ 2026-09-20（E1）：軌跡改成固定 48 點之後，「畫了幾個點」變成常數、
           再也量不出任何東西。驗收改量**軌跡實際走過幾天**（所有族群加總）——
           刷到最舊那一天是 0，往今天刷會一天一天長出來，語意跟漸進式軌跡一致。*/
        trailDays: +top.reduce((a, r) => a + trailDays(r), 0).toFixed(2),
        trailPts: TRAIL_PTS,                  // 固定值，只是讓人知道一條尾巴幾個點
        /* v2 第 5 批：焦點族群、軌跡模式、實際「看得到」的尾巴條數、編號模式、換段色環數 ——
           驗收量的是**畫上去的**狀態（看得到的尾巴＝baseOp 1 而且有資料），不是我心裡想的。*/
        tmode, focus: [...focus], num: numMode, rings: movedArr.length,
        shown: top.filter(r => shownTrail(r) && trailDays(r) > 0).length,
        // 2026-09-25：非焦點也畫（淡）之後，「盤上有腳印的族群」＝ shown ＋ rest
        rest: top.filter(r => !shownTrail(r) && trailOp(r) > 0 && trailDays(r) > 0).length, restOp: ROT_REST_OP };
    }
    if (c && !compact) {
      /* ★ 2026-09-20：標籤排版必須**跟著容器大小重算**。
         `chart()` 掛的 ResizeObserver 只會呼叫 ECharts 的 `resize()` ——
         圖會重畫，但 labelLayout 查的是 `rotLbl` 這張表，那是上一次的像素座標，
         所以視窗一改變寬度，族群名就停在舊位置、整排掉到圖外面。
         實測（1500px → 800px → 1500px）：標籤還停在 800px 那一版的 x=624~728，
         但容器已經縮回 502 —— 六個族群名全部在畫布外。
         這不是只有驗收會遇到，Andy 的 C2「換一台電腦版面就跑掉」就是同一件事。
         所以這裡自己掛一個 ResizeObserver，尺寸真的變了才重排（120ms 去抖動）。*/
      const relayout = () => {
        if (!el.isConnected) return;
        const cur = window.echarts && echarts.getInstanceByDom(el);
        if (cur !== c) return;                       // 圖被換掉或 dispose 了就不要再動它
        /* 寬度跨過 560px（編號模式 ⇄ 左右兩欄）：formatter、標籤樣式、圖下清單全部要換，整張重畫最省事。
           重畫時 numMode 是用同一個 clientWidth 算的，所以不會來回觸發。*/
        const wantNum = !rotM4() && (el.clientWidth || 0) > 0 && el.clientWidth < ROT_NUM_W;
        if (wantNum !== !!rotNum[id] && el._rotRedraw) { el._rotRedraw(); return; }
        applyLbl(c);
        // 盤的半徑是像素（rotGeo），容器變了要跟著換 —— 不然放大視窗／象限面板開合之後盤會凸出或縮在中間
        rotFitH(el, id, compact);
        const G2 = rotGeo(el.clientWidth || 0, el.clientHeight || 0, false);
        o.polar = { ...o.polar, radius: Math.max(10, G2.R) };
        try { c.setOption({ polar: o.polar, series: o.series }, { notMerge: false, lazyUpdate: false }); } catch (e) { /* 忽略 */ }
        /* ★ 2026-09-29（批次2「點排行長條 → 輪盤只亮那一個族群」長期紅，查下去是網站真的沒亮）：
           上面那行把 o.series（每顆點原本的透明度）整份寫回去，會把 highlightClock 剛壓暗的狀態洗掉；
           但 el._hiGid 還留著「亮著的是誰」，於是畫面全亮、狀態卻說有人亮著 —— 下一次 highlightClock 同一個族群
           還會被「同一個已經亮著」那道閘擋掉。點排行長條正好會踩到：drillOpen 打開合併側欄 → rotSideChanged
           → 這支 relayout（盤的半徑要跟著欄寬換）。所以重排完把「亮著的那一個」再套一次。 */
        const hg = el._hiGid;
        if (hg) { el._hiGid = null; highlightClock(hg, el.id); }
      };
      // patch：只改這張圖的某幾個選項再重畫（例：總覽小輪盤跟著「顯示腳印」開關換 trail），之後的重畫沿用改過的
      el._rotRedraw = (patch) => { if (patch) Object.assign(opts, patch); return renderRotClock(rows, back, id, compact, opts); };
      // 名字已經在 setOption 前排好（lblPre）就不必再畫第二次；沒排成（容器還是 0×0）才走舊路
      if (!lblPre) relayout();
      // 第一次 echarts.init 會清空容器（把先前掛上的象限卡一起清掉），所以畫完再掛一次
      else if (opts.quads && !el.querySelector('.rotquads .rq')) rotQuadChips(el);
      el._rotRelayout = relayout;                    // 永遠指向「最後一次畫的那一版」
      renderRotNumList(el, id, top, numMode, isF);
      /* 滑到一顆點＝它變焦點、其他壓到 20%（規格 §3.2-2；點排行長條、點清單都是同一支 highlightClock）。
         滑開就回到原本的狀態（排行選了誰就亮誰，沒選就全部還原）。觸控裝置沒有 hover，靠清單點。*/
      /* ★ 不用 ECharts 的 mouseover/mouseout：highlightClock 會 setOption 換掉 scatter 的 data，
         點的圖元一重建就立刻觸發 mouseout → 還原 → 又 mouseover，結果是「亮一下就被洗掉」（驗收抓到的）。
         改成自己在 zrender 的 mousemove 上做命中測試（16 顆點，逐顆算距離），只有「滑到的是誰」變了才重畫。*/
      el._rotHov = { top, c };
      const zr = c.getZr();
      if (el._rotHovZr !== zr) {                     // 第一次、或圖被 dispose 重建過（換主題）→ zrender 換了一個，要重新掛
        el._rotHovZr = zr; el._hovGid = null;
        const back = () => el._numSel || (id === 'rotClock' ? rankSel : id === 'rotClockMini' ? ovLinkSel : null);
        const onMove = (ev) => {
          if (el._hovRaf) return;
          el._hovRaf = requestAnimationFrame(() => {
            el._hovRaf = 0;
            const H = el._rotHov; if (!H || !H.c || H.c.isDisposed()) return;
            const si = (H.c.getOption().series || []).findIndex(s => s.type === 'scatter');
            if (si < 0) return;
            let best = null, bd = Infinity;
            H.top.forEach(r => {
              const pp = r._pt || r.p;                 // 補間中用「此刻畫面上」的位置命中
              let q; try { q = H.c.convertToPixel({ seriesIndex: si }, [pp[0], pp[1]]); } catch (e) { q = null; }
              if (!q) return;
              const d = Math.hypot(q[0] - ev.offsetX, q[1] - ev.offsetY);
              if (d <= r.sz / 2 + 3 && d < bd) { bd = d; best = r; }
            });
            const g = best ? best.gid : null;
            if (g === (el._hovGid || null)) return;
            el._hovGid = g;
            highlightClock(g || back(), id);
            if (id === 'rotClockMini') ovHeatPaint(g || ovLinkSel);   // 10-19 多圖連動：熱力圖那一塊外框亮
          });
        };
        const onOut = () => { if (!el._hovGid) return; el._hovGid = null; highlightClock(back(), id); if (id === 'rotClockMini') ovHeatPaint(ovLinkSel); };
        try { zr.on('mousemove', onMove); zr.on('globalout', onOut); } catch (e) { /* 忽略 */ }
      }
      if (!el.dataset.rotRo && window.ResizeObserver) {
        el.dataset.rotRo = '1';
        let t = null, lastW = el.clientWidth, lastH = el.clientHeight;
        new ResizeObserver(() => {
          if (el.clientWidth === lastW && el.clientHeight === lastH) return;
          lastW = el.clientWidth; lastH = el.clientHeight;
          clearTimeout(t);
          t = setTimeout(() => { const f = el._rotRelayout; if (f) f(); }, 120);
        }).observe(el);
      }
    } else if (compact) {
      rotLbl[id] = {};
    }
    /* ★ 2026-09-25：總覽小盤桌機改成像素半徑（rotGeo compact），所以欄寬改變時要跟著換高度與半徑，
       不然視窗拉寬之後盤還停在舊尺寸。只看寬度決定高度，不會來回觸發；120ms 去抖動。*/
    /* ★ 2026-10-19 多圖連動（普查表第 12 項）：迷你輪盤以前沒有「滑過命中」（只有大輪盤有），
       這裡補同一套 zrender 命中測試：滑到族群點 → 它亮、其他變淡（highlightClock），熱力圖那一塊外框亮（ovHeatPaint）；
       滑開回到鎖定的那一個（ovLinkSel）。不用 ECharts 的 mouseover 的理由同大輪盤（換 data 會立刻觸發 mouseout）。*/
    if (c && compact && id === 'rotClockMini') {
      el._rotHov = { top, c };
      const zr = c.getZr();
      if (el._rotHovZr !== zr) {
        el._rotHovZr = zr; el._hovGid = null;
        const onMove = (ev) => {
          if (el._hovRaf) return;
          el._hovRaf = requestAnimationFrame(() => {
            el._hovRaf = 0;
            const H = el._rotHov; if (!H || !H.c || H.c.isDisposed()) return;
            const si = (H.c.getOption().series || []).findIndex(s => s.type === 'scatter'); if (si < 0) return;
            let best = null, bd = Infinity;
            H.top.forEach(r => { if (r.isStock) return; const pp = r._pt || r.p; let q; try { q = H.c.convertToPixel({ seriesIndex: si }, [pp[0], pp[1]]); } catch (e) { q = null; }
              if (!q) return; const d = Math.hypot(q[0] - ev.offsetX, q[1] - ev.offsetY); if (d <= (r.sz || 16) / 2 + 3 && d < bd) { bd = d; best = r; } });
            const g = best ? best.gid : null;
            if (g === (el._hovGid || null)) return;
            el._hovGid = g;
            ovClockHi(g); ovHeatPaint(g || ovLinkSel);
          });
        };
        const onOut = () => { if (!el._hovGid) return; el._hovGid = null; ovClockHi(null); ovHeatPaint(ovLinkSel); };
        try { zr.on('mousemove', onMove); zr.on('globalout', onOut); } catch (e) { /* 忽略 */ }
      }
    }
    if (c && compact && id === 'rotClockMini' && !el._miniRO && typeof ResizeObserver !== 'undefined') {
      let t = 0, lw = el.clientWidth;
      const miniRelayout = () => {
        const cur = window.echarts && echarts.getInstanceByDom(el); if (!cur || !el.isConnected) return;
        rotFitH(el, id, true);
        const G = rotGeo(el.clientWidth || 0, el.clientHeight || 0, true);
        try { cur.setOption({ polar: { center: ['50%', rotCy(true) * 100 + '%'], radius: rotDesk() ? Math.max(10, G.R) : '66%' } }); cur.resize(); } catch (e) { /* 忽略 */ }
      };
      el._miniRelayout = miniRelayout;     // ★ 2026-10-03 一屏看完：視窗「高度」變了（Fit.on）也要重算盤高
      el._miniRO = new ResizeObserver(() => {
        const pw = (el.parentNode && el.parentNode.clientWidth) || 0;
        if (pw === lw) return; lw = pw;
        clearTimeout(t);
        t = setTimeout(miniRelayout, 120);
      });
      el._miniRO.observe(el.parentNode || el);
    }
    if (c && !compact) rotTween(el, id, c, {
      shape, sameShape, reduce, top, liveArr, movedArr, series: o.series,
      deco: (r, pts) => trailDeco(r, { pts, days: r._tf.days }, STAGE[r.stage].color) });
    /* ★ 2026-09-21（Andy 的兩階段）：點族群**不再跳頁**，改成原地展開成分股。
       他的規矩是「點擊優先在原地展開，不要動不動就把人帶離當前頁面」——
       真的要進族群頁的話，展開的面板標題右邊有「進族群頁 →」。
       點盤上的個股點則是進個股頁（能點的東西要能點到底）；沒有個股頁的就從盤上拿掉。*/
    if (c) c.off('click').on('click', q => {
      const r = q.data && q.data.row; if (!r) return;
      if (r.isStock) { if (r.has_page) goStock(r.code); else drillToggleStock(r.code); return; }
      twT('clock_group', r.name);                              // 2026-10-05 埋點：輪盤上被點的族群
      if (twGrpBlock(r.gid, r.name)) return;
      /* ★ 2026-09-24（審查 R1：總覽小輪盤點族群沒反應）：`drillOpen` 只會畫進資金流向頁的
         #rankPanel／#sankeyPanel，總覽根本沒有那兩塊 —— 提示框寫「點一下看成分股」，點了卻什麼都沒發生。
         總覽（compact）改走熱力圖那一套 `heatPanel`，畫進輪盤正下方的 #ovRotPanel（原地展開，點外面／Esc 關）。*/
      /* ★ 2026-09-28（Andy：「點擊後需要出現的資訊在點擊圓圈旁內說明欄位簡短呈現，並且只需要說明這點即可」）：
         不再推出下方的成分股面板，改成圓圈旁邊的小說明框（ovRotPop）。*/
      if (compact && id === 'rotClockMini' && $('#ovRotPop')) {
        const box = $('#ovRotPop');
        /* 10-19 多圖連動：點族群點＝鎖定（熱力圖那一塊外框亮），說明框照舊浮出；再點同一顆＝收框並取消鎖定 */
        if (linkTap('mini:' + r.gid)) return;
        const same = ovLinkSel === r.gid;
        ovLinkSet(same ? null : r.gid);
        // 再點一次同一顆＝收起來（dismissable 的「點外面」遇到點在圖上會被重畫蓋掉，所以這裡自己判斷）
        if (same || (!box.hidden && box.dataset.gid === r.gid)) { box.hidden = true; return; }
        let px = null;
        try { px = c.convertToPixel({ seriesIndex: q.seriesIndex }, q.data.value); } catch (e) { /* 換算失敗就用點擊位置 */ }
        if (!px || !isFinite(px[0])) px = [q.event && q.event.offsetX, q.event && q.event.offsetY];
        ovRotPop(box, el, r, back, px, (r.sz || 16) / 2 + 4);
        return;
      }
      /* ★ 2026-10-19 多圖連動：資金流向頁的輪盤點族群＝鎖定（rankSel，跟點排行長條同一份狀態）→ 族群資金排行那一根同步亮；
         再點同一顆＝取消（drillClose 會一起還原兩張圖與成分股面板）。*/
      if (id === 'rotClock') {
        tvPick(r.gid);                               // 即時／今日時間軸開著：開「今日走勢驗證」小面板
        if (linkTap('clk:' + r.gid)) return;
        const step = rotLinkStep(r.gid);
        if (step === 'close') { drillClose(); return; }
        rankSel = r.gid;
        highlightClock(r.gid, id);
        if (step === 'lock') return;                 // 第一下只鎖定（排行那一根同步亮），第二下才開成分股面板
      }
      drillOpen(r.gid, r.name);
    });
    // 多圖連動：點輪盤空白處＝取消鎖定（點到點時 ECharts 有 target，不清）。只拔自己上次掛的那一支。
    if (c && id === 'rotClockMini') {   // 10-19：迷你輪盤的空白處＝取消總覽連動的鎖定
      try {
        const zr = c.getZr();
        if (zr._lkBlank) zr.off('click', zr._lkBlank);
        zr._lkBlank = (ev) => { if (!ev.target && ovLinkSel && !linkTap('mini:blank')) ovLinkSet(null); };
        zr.on('click', zr._lkBlank);
      } catch (e) { /* 同上 */ }
    }
    if (c && id === 'rotClock') {
      try {
        const zr = c.getZr();
        if (zr._rfBlank) zr.off('click', zr._rfBlank);
        zr._rfBlank = (ev) => { if (!ev.target && rankSel && !linkTap('clk:blank')) drillClose(); };
        zr.on('click', zr._rfBlank);
      } catch (e) { /* 同上 */ }
    }
    /* ★ 2026-09-21：族群晶片列**不再由這裡產**。它搬進 `.rotfilter`（產業鏈 seg 的正下方），
       所以由 `wireRotFilter()` 一支負責 —— 一份名單、一套樣式、一個插入點。
       順帶解決一個播放時的老問題：以前每 420ms 重畫時鐘都要判斷要不要重建晶片列
       （`rotChipKey` 指紋），現在播放完全不會碰到晶片列。*/
  }

  /* ★ 2026-09-23：這一支現在**只負責時鐘**。
     原本它還會畫三塊東西，三塊都在 2026-09-23 這一批被 Andy 指定移除了：
       · `ids.board`（改善／領先／轉弱／落後四格階段卡）
         —— 資金流向頁那一份早先已併進時鐘的四個象限卡；
            總覽頁那一份（`#rotMini`）這一批換成「昨日資金分流樹」（D7）。
       · `ids.cycle`（改善→領先→轉弱→落後 ↩ 那一列）—— 時鐘順時針轉一圈就是同一件事。
       · `ids.move`（最近 5 個交易日換階段的族群）—— Andy 2026-09-23 指定拿掉；
         換段資訊改由象限展開面板每一列的徽章（`rotItem(r, true)` 的 `jump`）承擔。
     所以參數只剩 `clock` 這一組。`toggleRotMembers()` **不要跟著刪** ——
     季節性那塊 `#seasonBoard` 還在用同一支（同樣是 `.stage` 卡片裡點族群展開成分股）。*/
  function renderRotation(rrg, back, ids) {
    const rows = rotRows(rrg, back);
    if (!rows.length) {
      if (ids.clock) empty(ids.clock, '強弱輪動需要至少 20 個交易日');
      return;
    }
    if (ids.clock) renderRotClock(rows, back, ids.clock, !!ids.compact,
      { pick: ids.pick, frame: ids.frame, span: ids.span, trail: ids.trail, line: ids.line, feet: ids.feet, tmode: ids.tmode,   // line／feet：2026-10-06 軌跡與腳印分開
        // 象限卡只長在資金流向頁那張時鐘上（總覽小圖太小、放大視窗是另一份 DOM）
        quads: !!ids.quads,
        // 量測值只屬於「卡片上那張時鐘」（E2）：總覽小圖與放大視窗都不要
        expose: !!ids.expose });
  }

  /* 點族群 → 在它下面原地展開成分股（依成交值排序取前 12 檔）。再點一次收合。
     資料來自 groups_detail（總覽與資金流向兩頁進來之前都會先 load 它）。*/
  function toggleRotMembers(li) {
    const gid = li.dataset.gid;
    const nx = li.nextElementSibling;
    if (nx && nx.classList.contains('mem')) { nx.remove(); li.classList.remove('open'); return; }
    // 同一格裡一次只開一個，不然四格高度會亂跳
    const ul = li.parentNode;
    $$('li.mem', ul).forEach(e => e.remove());
    $$('li.open', ul).forEach(e => e.classList.remove('open'));
    const det = (D.groups_detail || {})[gid] || {};
    const ms = (det.members || []).slice().sort((a, b) => (b.turnover || 0) - (a.turnover || 0)).slice(0, 12);
    const el = document.createElement('li');
    el.className = 'mem';
    el.innerHTML = ms.length
      ? ms.map(m => L.stock(m.code, m.name, { cls: 'sm' })).join('')
        + `<a class="pill cyan go" href="#industry/group/${gid}">進族群頁 →</a>`
      : `<a class="pill cyan go" href="#industry/group/${gid}">進族群頁 →</a>`;
    li.classList.add('open');
    li.parentNode.insertBefore(el, li.nextSibling);
  }

  /* ================================================================ 昨日資金分流樹（總覽右下）
     Andy 2026-09-23：「下方的紅框處改成昨日的資金分流樹（**不需要動畫，只顯示線條粗細即可，
     並且只顯示到族群即可。個股也不用**）」。紅框圈的是總覽「輪動階段」卡片下方
     「改善／領先／轉弱／落後」那四格階段卡（`#rotMini`）。

     ── 這張圖回答的問題（寫在卡片小標上）──
       **「最近一個交易日收盤，錢分到哪幾條產業鏈、鏈裡又分給哪幾個族群？」**
     四格階段卡回答的是「誰在強弱循環的哪一段」，那件事上面那張時鐘已經完整回答了
     （象限名 ＋ 顏色 ＋ 點的位置），四格卡只是把同一件事再用清單講一次 ——
     換成分流圖之後這張卡才有兩個**不同**的問題：上面「誰在轉強」、下面「錢分給了誰」。

     ── 資料來源與口徑（和資金流向頁那張桑基圖**同一份檔案、同一個口徑**）──
       · `site/data/sankey_daily.json`，取 `dates` 的**最後一天**（＝最近一個交易日的盤後結算值）。
         盤中不會動它 —— Andy 指定「資料是昨日（盤後結算）」，所以這張圖**刻意不接即時**。
       · 族群成交值對「同時掛在兩個板塊」的股票做過 **1/n 拆分**（後端 `compute/flow.py` 的口徑），
         所以族群加總會略小於逐檔加總。這句話和資金流向頁 tooltip 裡寫的是同一件事，
         **圖變簡單不等於可以把口徑說明拿掉**，所以下面那行 note 一定要留著。
       · 每一層的 % 都是「佔它上一層」的比重（和資金流向頁同一條規矩）。
       · 「〇〇・其他」這種自動桶（`ind_*`）是「不屬於任何人工族群」的收容桶，**照樣畫**
         （它真的有成交值，藏起來會讓 % 加不到 100），但名字本來就寫著「・其他」。

     ── 刻意砍掉的東西（Andy 指定）──
       · **不要動畫**：`animation: false`，換主題重畫也不補間。
       · **只用線條粗細表示流量**：不做漸層、不做流動點、不發光。
         節點只是很小的圓點，顏色沿用族群色（那是「這是誰」的識別，不是流量編碼）。
       · **只畫到族群層**：`initialTreeDepth: 2`，不掛代表股、不展開個股。
     ── 但是「能點的東西要能點到底」──
       族群名可以點，直接進族群頁（那一頁就有成分股）。總覽這張卡片沒有可以就地展開的
       側欄，硬塞一個面板會把卡片撐到比左邊的熱力圖高一倍，所以這裡是少數「跳頁」是對的地方。*/
  function renderOvFlow(sd) {
    const el = $('#ovFlow'); if (!el) return;
    const sub = $('#ovFlowSub');
    const bail = (msg) => { if (window.FlowTopo && window.FlowTopo.has(el)) window.FlowTopo.destroy(el);
      el.style.height = ''; if (sub) sub.textContent = ''; return empty('ovFlow', msg); };
    if (!sd || !(sd.dates || []).length || !(sd.groups || []).length) {
      return bail('尚無資金分流樹資料');
    }
    const day = sd.dates[sd.dates.length - 1];
    const k = sd.dates.length - 1;
    const gs = sd.groups.map(g => ({ gid: g.gid, name: g.name, chain: g.chain || 'other',
      chainName: g.chain_name || chainLabel(g.chain || 'other'), v: (g.tv || [])[k] || 0 }))
      .filter(g => g.v > 0);
    if (!gs.length) return bail(`${day} 這天沒有成交值資料`);
    const total = gs.reduce((a, g) => a + g.v, 0) || 1;
    const maxV = gs.reduce((a, g) => Math.max(a, g.v), 1);
    const pct = (v, base) => fmt.n((v || 0) / (base || 1) * 100, 1);
    /* 粗細是這張圖**唯一**的流量編碼，所以刻意用 sqrt：線性會讓最大的那條粗到 10px、
       後面十幾條全部擠在 1px 分不出來（實測 maxV 是中位數的 9 倍）。
       sqrt 把 1.2px～9px 分配得開，同時「粗的還是明顯比細的粗」。*/
    const width = (v, scale) => 1.2 + 7.8 * Math.sqrt(Math.min(1, (v || 0) / (scale || maxV)));
    const lt = theme() === 'light';
    /* ★ 2026-09-24 設計系統 v2 第 5 批（規格 §3.3）：「生動」只從**層次與配色**來，不加任何動畫。
       ① 線條顏色＝所屬產業鏈的識別色（淡：淺色 30%／深色 38%；滑到某條鏈時它升到 60%、其他降到約 10%）。
          以前是單一灰色，整張圖像一束灰麵條，讀不出「哪幾條線是同一條鏈」。
          ⚠ 顏色只講「這是哪條鏈」（識別），**流量仍然只由粗細講** —— 沒有違反 Andy 09-23 的「只顯示線條粗細」；
            不拿紅綠去講「比昨天多／少」（那會變成第二個流量編碼）。
       ② 產業鏈節點改成直立細長條（寬 4、高＝從它出發的線加總、最小 8、圓角 2）：讀起來就是「一條河分成幾支」。
       ③ 字的層次：鏈 13px 粗體 --ink、族群 12px --ink-2、% 一律 12px --ink-3，
          每條鏈裡流量第一名的族群名字用粗體 —— 不靠顏色也看得出「這條鏈的錢主要去哪」。 */
    const lineA = lt ? .30 : .38;
    const rtxt = (s) => String(s).replace(/[{}|]/g, ' ');   // rich text 的保留字元（名稱裡不該有，防萬一）
    const bd = { textBorderColor: CH.panel, textBorderWidth: 3 };
    const RICH_OF = {
      cn: { fontSize: 13, fontWeight: 700, color: CH.ink, ...bd },
      gn: { fontSize: 12, color: CH.ink2, ...bd },
      gb: { fontSize: 12, fontWeight: 700, color: CH.ink, ...bd },
      gp: { fontSize: 12, color: CH.ink3, padding: [0, 0, 0, 6], ...bd },
    };

    // 產業鏈層：依成交值由大到小（這張圖是靜態的，不需要「位置固定」那條規矩）
    const chains = {};
    gs.forEach(g => {
      (chains[g.chain] = chains[g.chain] || { cid: g.chain, name: g.chainName, v: 0, kids: [] });
      chains[g.chain].v += g.v; chains[g.chain].kids.push(g);
    });
    const chainArr = Object.values(chains).sort((a, b) => b.v - a.v);
    /* ★ 2026-09-26 Andy：「這邊 UI 也需要重新設定，但功能照舊」→ 桌機改用資金流向頁「經典光纖」第二版同一支引擎
       （site/flowtopo.js 的緊湊版 layout:'mini'：加權指數 → 產業鏈 → 族群，圓點＋細亮光芯＋膠囊標籤＋粒子）。
       功能照舊：根節點「加權指數」、同一份資料與口徑（最後一天盤後）、% 佔上一層、提示框內容同下面 ECharts 那一份、
       族群**不是連結**（onPick 什麼都不做，09-25 Andy 要求切斷）、高度公式不變（族群數 × 22 ＋ 46，最低 300）。
       手機（視窗 ≤ 820，mobile3.js 把這張收進抽屜）維持原本的 ECharts 樹 —— 選不會壞的那一邊。
       桌機側欄打開時這一欄只有 241～347px（1280～1600），flowtopo 的緊湊版有窄排法（產業鏈膠囊改放節點下方）。*/
    const ovH = Math.max(300, gs.length * 22 + 46);
    const ovTip = (d) => {
      if (!d || d.value == null) return d && d.name ? fmt.esc(d.name) : '';
      if (d.isRoot) return `<b>加權指數</b><br>這些族群合計成交值 ${fmt.yi(d.value)}`;
      return `<b>${fmt.esc(d.name)}</b><br>成交值 ${fmt.yi(d.value)}`
        + (d.base ? `<br>佔上一層 <b>${pct(d.value, d.base)}%</b>` : '')
        + `<br>佔全場 ${pct(d.value, total)}%`;
    };
    if (window.FlowTopo && (window.innerWidth > 820 || rotM4())) {   // 2026-10-09：手機 v2 也用同一支光纖引擎（緊湊版窄排法），跟網頁版同一套光、粒子、配色
      try { const ec = window.echarts && echarts.getInstanceByDom(el); if (ec) { ec.dispose(); delete charts[el.id]; } } catch (e) { /* 忽略 */ }
      el.classList.remove('isempty');
      const tree = { name: '加權指數', value: total, isRoot: true,
        children: chainArr.map(c => ({ name: c.name, value: c.v, base: total, chain: c.cid,
          children: c.kids.slice().sort((a, b) => b.v - a.v).map(g => ({ name: g.name, value: g.v, base: c.v, gid: g.gid })) })) };
      window.FlowTopo.render(el, tree, {
        layout: 'mini', height: ovH, maxV, total, rootLines: ['加權指數'], legend: '',
        pal: { dark: theme() !== 'light', panel: CH.panel, line: CH.line, ink: CH.ink, ink2: CH.ink2, ink3: CH.ink3,
          up: CH.up, down: CH.down, cyan: CH.cyan },
        tipHTML: ovTip,
        onPick: () => {},                 // 族群不是連結（09-25 Andy：切斷族群節點的超連結）
        onBlank: () => {},
      });
      if (sub) sub.textContent = ovFlowSubText(day, gs.length, total);
      return;
    }
    if (window.FlowTopo && window.FlowTopo.has(el)) { window.FlowTopo.destroy(el); el.style.height = ''; }
    const maxC = chainArr.reduce((a, c) => Math.max(a, c.v), 1);
    const narrow = (el.clientWidth || 9999) < 420;
    /* v2 第 5 批：標籤自己量、自己截，**百分比一定留著**。
       以前交給 ECharts 的 overflow:'truncate'，總覽這一欄（約 300px 寬、走 narrow 那一組寬度上限 94／96px）
       量到「HPC 與網通 IC 16…」「其他產業別 13.…」—— 被截掉的正好是數字。
       改成：右邊留給葉子標籤的寬度＝最長那一條「名稱 ＋ 6px ＋ %」量出來（下限照舊 104／124、上限半張圖），
       還放不下才把**名稱**截成「前 N 字…」，% 永遠完整；全名在提示框裡。*/
    const W0 = el.clientWidth || 300;
    const fitName = (name, fs, avail) => {
      const n = String(name);
      if (hmTextW(n, fs) <= avail) return n;
      const cs = Array.from(n);
      for (let k = cs.length - 1; k >= 1; k--) { const t = cs.slice(0, k).join('') + '…'; if (hmTextW(t, fs) <= avail) return t; }
      return cs[0] + '…';
    };
    let need = 0;
    chainArr.forEach(c => c.kids.forEach(g => { need = Math.max(need, hmTextW(g.name, 12) + 6 + hmTextW(pct(g.v, c.v) + '%', 12)); }));
    const right = Math.round(Math.max(narrow ? 104 : 124, Math.min(W0 * 0.5, need + 10)));
    const leafAvail = right - 6 - 4;                         // 6＝標籤離節點的距離、4＝右緣留白
    const chainX = 8 + (W0 - right - 8) / 2;                // tree 把產業鏈那一層放在根與葉子的正中間
    const chainAvail = Math.max(60, 2 * (chainX - 4));      // 產業鏈標籤置中在節點正上方，左邊不能超出畫布
    /* ★ 根節點**不畫**（symbolSize 0、label 不顯示）。
       總覽這一欄只有 1/3 版面寬，多一個「台股成交值 8271 億」的節點會把它的標籤
       一路壓到產業鏈那一欄的名字上（_preview 在 1280px 量到「其他產業別 10.5%」
       和「ETF 100.0%」重疊）。總成交值改寫在小標上，資訊沒有消失、版面省一整欄。
       ECharts 的 tree 需要一個根，所以節點留著、只是看不見。*/
    const data = [{
      /* ★ 2026-09-25（Andy：「流動圖的起頭改成一個小圓圈節點，名稱寫『加權指數』」）：
         根節點看得見了 —— 空心小圓圈，名字只寫四個字、放在圓圈**正上方靠左對齊**
         （以前藏起來是因為「台股成交值 8271 億」太長會壓到產業鏈的名字；四個字的寬度只到產業鏈那一欄的一半）。*/
      name: '加權指數', value: total, isRoot: true, symbol: 'circle', symbolSize: 9,
      itemStyle: { color: CH.panel, borderColor: CH.ink2, borderWidth: 1.5 },
      label: { show: true, position: 'top', align: 'left', distance: 6, offset: [-6, 0],
        formatter: '{rn|加權指數}', rich: { rn: { fontSize: 12, fontWeight: 700, color: CH.ink, ...bd } } },
      children: chainArr.map(c => {
        const col = L.gcolor[c.kids[0].gid] || CH.cyan;          // 產業鏈的識別色（和資金流向頁那張同一個取法）
        const kids = c.kids.slice().sort((a, b) => b.v - a.v);
        const barH = Math.max(8, Math.round(kids.reduce((a, g) => a + width(g.v), 0)));
        return {
          name: c.name, value: c.v, base: total, chainOf: c.cid,
          symbol: 'roundRect', symbolSize: [4, barH],
          itemStyle: { color: hexA(col, lt ? .85 : .95), borderColor: 'transparent', borderRadius: 2 },
          lineStyle: { color: hexA(col, lineA), width: width(c.v, maxC), curveness: .5 },
          emphasis: { lineStyle: { color: hexA(col, .6) } },
          label: { formatter: `{cn|${rtxt(fitName(c.name, 13, chainAvail - 6 - hmTextW(pct(c.v, total) + '%', 12)))}}{gp|${pct(c.v, total)}%}`,
            rich: RICH_OF },
          children: kids.map((g, i) => ({
            name: g.name, value: g.v, base: c.v, gid: g.gid, symbolSize: 7,
            itemStyle: { color: hexA(L.gcolor[g.gid] || CH.cyan, lt ? .75 : .9), borderColor: 'transparent' },
            lineStyle: { color: hexA(col, lineA), width: width(g.v), curveness: .5 },
            emphasis: { lineStyle: { color: hexA(col, .6) } },
            label: { formatter: `{${i === 0 ? 'gb' : 'gn'}|${rtxt(fitName(g.name, 12, leafAvail - 6 - hmTextW(pct(g.v, c.v) + '%', 12)))}}`
              + `{gp|${pct(g.v, c.v)}%}`, rich: RICH_OF },
          })),
        };
      }),
    }];

    /* 高度自己算：ECharts 的 tree 把縱向空間平均分給葉子，族群數之後會變，
       寫死在 CSS 就是埋一顆以後才會爆的雷（和資金分流樹那張同一條理由）。*/
    el.style.height = Math.max(300, gs.length * 22 + 46) + 'px';
    const c = chart('ovFlow', {
      animation: false,                 // Andy 指定「不需要動畫」——連初次繪製的生長動畫也關掉
      tooltip: { ...tip, trigger: 'item',
        formatter: (p) => {
          const d = p.data || {};
          if (d.value == null) return p.name;
          if (d.isRoot) return `<b>加權指數</b><br>這些族群合計成交值 ${fmt.yi(d.value)}`;
          /* 2026-09-25：最後兩行（盤後結算值／1/n 拆分、點一下進族群頁）拿掉 —— 口徑搬進標題旁的「?」，
             族群節點也不再是連結（見下面 click）。*/
          return `<b>${fmt.esc(d.gid ? d.name : p.name)}</b><br>成交值 ${fmt.yi(d.value)}`
            + (d.base ? `<br>佔上一層 <b>${pct(d.value, d.base)}%</b>` : '')
            + `<br>佔全場 ${pct(d.value, total)}%`;
        } },
      series: [{
        type: 'tree', orient: 'LR', layout: 'orthogonal', edgeShape: 'curve',
        left: 8, right, top: 12, bottom: 12, cursor: 'default',   // 節點不能點了，游標也不要變手指
        initialTreeDepth: 2,            // 只到族群那一層（Andy：個股不用）
        expandAndCollapse: false, roam: false, symbol: 'circle',
        /* 產業鏈那一層的名字放在節點**正上方**，不是右邊。
           右邊是它的族群那一欄：只有一個族群的鏈（例如「其他產業別」只有 ETF 一格）
           父子會落在同一條水平線上，標籤就會直接疊在一起。*/
        label: { position: 'top', distance: 4, color: CH.ink2, fontSize: 12,
          textBorderColor: CH.panel, textBorderWidth: 3 },         // 寬度改由 fitName 自己量（見上面）
        /* ★ 2026-09-24 設計系統 v2：字 11 → 12 之後，最長的族群名（「被動元件 MLCC 11.0%」）會超出右邊預留的
           124px 約 2px（_preview 在 1280～1920 量到）。所以葉子的字一律給寬度上限並截斷，全名在提示框裡。
           ★ v2 第 5 批：截斷改由 fitName 自己做（只截名稱、% 永遠完整），右邊的寬度也改成量出來的。*/
        leaves: { label: { position: 'right', distance: 6, fontSize: 12, color: CH.ink3, align: 'left' } },
        emphasis: { focus: 'relative', blurScope: 'series' },
        /* 滑到某條鏈：它的線升到 60%（emphasis），其他壓到約 10%（線 30～38% × 這裡的倍率）。*/
        blur: { itemStyle: { opacity: .2 }, lineStyle: { opacity: lt ? .33 : .26 }, label: { opacity: .3 } },
        data,
      }],
    }, { notMerge: true });
    /* ★ 2026-09-25（Andy：「切斷族群節點的超連結」）：點族群不再導到族群頁。
       成分股的入口是上面足跡輪盤（點族群點 → 圓圈旁的說明框 #ovRotPop 裡的「進族群頁 →」，2026-09-28 起），同一張卡不需要第二個跳頁入口。*/
    if (c) c.off('click');
    if (sub) sub.textContent = ovFlowSubText(day, gs.length, total);
  }
  // 資金分流樹的小標（renderOverview 會在延後畫之前先寫好，版面才不會等圖畫完才長高，見那裡的註解）
  /* ★ 2026-10-06（Andy：「這類資訊一律拿掉」，DECISIONS #329）：開頭的「YYYY-MM-DD 盤後結算，」拿掉；day 參數留著不用（呼叫端三處不必改）。*/
  const ovFlowSubText = (day, n, total) => `這 ${n} 個族群合計 ${fmt.yi(total)}`
    + '　·　產業鏈 → 族群（只到族群層）'
    + '　·　每一層的 % 都是「佔它上一層」的比重　·　線越粗＝流過的成交值越大（沒有動畫）';

  /* ================================================================ 總覽「熱門題材」熱力圖（2026-09-24）
     Andy：「『熱門題材』改成熱力圖，放在『資金熱力圖』下方；上方那排題材標籤改成下拉清單
            （樣式同資金輪動卡的『產業鏈：全部 ▾』）」。
     這張圖回答：**哪幾個題材現在吸金最多、而且熱度高**。
       · 方塊大小＝題材成交值（錢在哪裡），顏色＝熱度 0～100（跟熱力圖分頁的題材熱力同一把 5 格尺、同一組配色）。
       · 下拉選一個題材 → 同一張圖**原地**換成那個題材的成分股：大小＝個股成交值、顏色＝漲跌幅（紅漲綠跌）。
         （2026-10-08 晚起直接點題材方塊＝進題材頁，不再原地換；見 renderOvThemes 的點擊處理）
         點成分股方塊進個股頁（能點的東西要能點到底）；下拉選「全部題材」回到題材層。
       · 位置固定、不能拖（roam:false，DECISIONS #61／#67）。
     以前是 8 張文字小卡塞在 615px 的捲動框裡（審查 R1：第 4 張被切一半，看起來像壞掉）。*/
  const OVT = { sel: '', open: false, focus: null };
  const OVTZ = { open: false };     // 放大視窗那顆題材下拉的開合（跟卡片上那顆各自記，值 OVT.sel 共用）
  /* 題材熱力圖的資料與提示框（卡片與放大視窗共用 —— 兩邊畫出來的一定是同一張圖，跟 heatOption 同一個道理）。
     sel＝目前選的題材 id（'' ＝ 題材層）。回傳 null 代表這一層沒有東西可畫。*/
  function ovThemeModel(th, sel, focus) {
    const themes = th.themes.slice().sort((a, b) => (b.turnover || 0) - (a.turnover || 0));
    const cur = themes.find(t => t.id === sel) || null;
    let data, kind, valOf, tipOf;
    if (!cur) {
      kind = 'heat';
      data = themes.map(t => ({ name: t.name, value: t.turnover || 0, id: t.id, heat: t.heat, chg: t.chg_pct, share: t.share, news7: t.news7, n: t.n,
        ...hmItem(hmBin(t.heat, 'heat'), 'heat', focus) }));
      valOf = (d) => (d && d.id ? '熱度 ' + d.heat : '');
      tipOf = (p) => { const d = p.data || {};
        return hmTip(p.name, `${d.n || 0} 檔`, [
          { k: '熱度', v: d.heat != null ? String(d.heat) : '—', dot: hmColor(hmBin(d.heat, 'heat'), 'heat') },
          { k: '平均漲跌', v: fmt.pct(d.chg), c: upDown(d.chg), dot: hmColor(hmBin(d.chg, 'chg'), 'chg') },
          { k: '成交值', v: `${fmt.yi(p.value)}（${fmt.n(d.share, 1)}%）` },
          { k: '近 7 天新聞', v: `${d.news7 != null ? d.news7 : '—'} 則` },
        ], ''); };
    } else {
      kind = 'chg';
      const ms = (cur.members || []).filter(m => m && m.code);
      data = ms.map(m => ({ name: m.name || L.cname[m.code] || m.code, value: Math.max(m.turnover || 0, 1), id: m.code, code: m.code, chg: m.chg_pct,
        ...hmItem(hmBin(m.chg_pct, 'chg'), 'chg', focus) }));
      valOf = (d) => (d && d.code ? fmt.pct(d.chg) : '');
      tipOf = (p) => { const d = p.data || {};
        return hmTip(p.name, d.code, [
          { k: '漲跌幅', v: fmt.pct(d.chg, 2), c: upDown(d.chg), dot: hmColor(hmBin(d.chg, 'chg'), 'chg') },
          { k: '成交值', v: fmt.yi(p.value) },
        ], ''); };
    }
    const HS = hmSeries(false);
    const option = {
      tooltip: { ...hmTipOpt(), formatter: tipOf },
      series: [{ type: 'treemap', roam: false, nodeClick: false, breadcrumb: { show: false },
        top: 0, left: 0, width: '100%', height: '100%', visibleMin: 40,
        ...HS, label: { ...HS.label, formatter: () => '' }, data }],
    };
    return { themes, cur, data, kind, valOf, option };
  }
  /* 題材下拉（卡片與放大視窗各一顆，外觀、選項、行為完全一樣；值都寫進 OVT.sel）。*/
  function ovThemeDD(box, th, M, id, st, onPick) {
    if (!box) return;
    ddSingle(box, { id, key: 't', st, label: '題材：', aria: '題材',
      title: '題材', curText: M.cur ? M.cur.name : '全部',
      opts: [{ v: '', text: `全部題材（${M.themes.length}）`, on: !M.cur }].concat(M.themes.map(t =>
        ({ v: t.id, text: t.name, em: '熱度 ' + t.heat, on: !!(M.cur && M.cur.id === t.id) }))),
      onPick });
  }
  function renderOvThemes(th) {
    const host = $('#ovTheme'); if (!host) return;
    if (!th || !th.themes || !th.themes.length) { const c = $('#ovThemeCtl'); if (c) c.innerHTML = ''; return empty('ovTheme', '尚無題材資料'); }
    hlReg('ovTheme', () => renderOvThemes(th));
    const thL = hlThemes(th);      // ★ 2026-10-20 熱力圖即時（HL）
    const M = ovThemeModel(thL, OVT.sel, OVT.focus);
    if (!M.cur) OVT.sel = '';
    // ---- 下拉（.rotdd 那一套外觀；開合自己管，不跟資金輪動卡的 rotMenu 共用狀態）
    /* ★ 2026-09-26：標記與開合抽成 ddSingle()，資金熱力圖的產業鏈下拉呼叫同一支 ——
       Andy 要的是「跟熱門題材一樣」，兩份各寫一套遲早會長得不一樣（字級、Esc、點外面關）。
       輸出的 DOM 與抽出前相同（#ovThemeDD、.ddbtn b、.ddopt[data-t]、面板往左長），既有驗收不用改。*/
    // ★ 2026-09-26（Andy：「篩選位置同步在左上」）：下拉搬到標題旁（面板改往右長，超出才自動往左）；右側的日期膠囊 2026-10-06 拿掉
    ovThemeDD($('#ovThemeCtl'), th, M, 'ovThemeDD', OVT, (v) => { OVT.sel = v; OVT.focus = null; renderOvThemes(th); });
    host.style.height = '300px';
    /* ★ 2026-09-26（Andy：「熱門題材，需要跟資金熱力圖一樣有放大功能」）：日期旁「放大 ⤢」，
       跟 #heatZoom 同一支 openZoom（全螢幕、點背景／✕／Esc 關、位置固定不能拖）。
       放大視窗標題旁也有一顆同樣的題材下拉，選了**兩邊一起換**（值寫回 OVT.sel、卡片同步重畫），
       關掉放大之後卡片停在剛剛看的那個題材 —— 不會出現「放大裡看半導體、關掉回到全部」的落差。
       放大裡點題材方塊＝進題材頁（2026-10-08 晚起，同卡片）；點成分股先關放大再進個股頁（不留一層全螢幕罩在個股頁上）。*/
    const zb = $('#ovThemeZoom');
    if (zb) zb.onclick = () => openZoom('熱門題材', (body, chipBox, close) => {
      const draw = () => {
        const Z = ovThemeModel(hlThemes(th), OVT.sel, null);
        ovThemeDD(chipBox, th, Z, 'ovThemeZoomDD', OVTZ, (v) => { OVT.sel = v; OVT.focus = null; renderOvThemes(th); draw(); });
        if (!Z.data.length) { const i = echarts.getInstanceByDom(body); if (i) i.dispose(); body.innerHTML = '<div class="empty">尚無成分股資料</div>'; return; }
        const bc = chart(body, Z.option, { notMerge: true });
        hmRelabel(bc, Z.valOf);
        body.dataset.level = Z.cur ? 'members' : 'themes';     // 驗收用：放大視窗現在是題材層還是成分股層
        if (bc) bc.off('click').on('click', p => {
          const d = p.data || {};
          if (d.code) { hmGo('#stock/' + d.code, () => { close(); goStock(d.code); }); return; }   // 沒權限：放大視窗留著，升級卡疊在上面
          if (d.id) hmGo(themeHash(d.id), () => { close(); location.hash = themeHash(d.id); });   // 題材方塊＝進題材頁（同 Plus 規則）
        });
      };
      draw();
    });
    if (!M.data.length) return empty('ovTheme', '尚無成分股資料');
    host.classList.remove('isempty');
    const c = chart('ovTheme', M.option, { notMerge: true });
    hmRelabel(c, M.valOf);
    hmLegend('ovTheme', M.kind, OVT.focus, (f) => { OVT.focus = f; renderOvThemes(th); });
    host.dataset.level = M.cur ? 'members' : 'themes';          // 驗收用：現在是題材層還是成分股層
    /* ★ 2026-09-26（Andy：「縮放功能呢？沒有設置到」）：跟資金熱力圖同一套滾輪縮放（wheelZoom：滾輪放大、拖曳移動、
       雙擊或按「還原」回 1×）；點擊交給 zoomClick，拖曳結束那一下不會誤觸進題材／個股。*/
    wheelZoom($('#ovThemeWrap'), { onZoom: () => { const i = echarts.getInstanceByDom($('#ovTheme')); if (i) i.resize(); } });
    if (c) c.off('click').on('click', p => zoomClick($('#ovThemeWrap'), () => {
      const d = p.data || {};
      if (d.code) { hmGo('#stock/' + d.code, () => goStock(d.code)); return; }
      /* ★ 2026-10-08 晚 Andy：「熱門題材 也是」→ 點題材方塊不再原地換成分股，直接進該題材頁（#heatmap/theme/<id>，同頁開剖析圖），
         權限同資金熱力圖（hmGo）。成分股層仍可以從標題旁的「題材：」下拉進去，那一層點個股照舊走 hmGo 去個股頁。*/
      if (d.id) hmGo(themeHash(d.id));
    }));
  }

  // ---- 候選名單：綜合／籌碼／技術／基本面四種切法 ----------------------------
  const num = (v, d = 1) => `<span class="num">${v != null ? fmt.n(v, d) : '—'}</span>`;
  const C = {
    /* ★ 第 5 欄＝排序用的值（沒寫就用 r[key]）。
       2026-09-18 抓到：這一欄顯示的是「有 grade 就 A＋判定文字，沒有就只有判定文字」，
       但排序用 r.grade —— 380 檔裡 377 檔沒有 grade，全部同分，
       所以使用者點「判定」表頭，畫面幾乎不動（等於排序壞掉）。
       改成排「畫面上真正看到的那串字」，點了才會有反應。*/
    grade: ['grade', '判定', r => `<span class="grade ${r.grade || 'W'}">${r.grade ? r.grade + ' ' + r.verdict : r.verdict}</span>`, 'l',
      r => (r.grade ? r.grade + ' ' : 'Z ') + (r.verdict || '')],
    code: ['code', '代號', r => `<span class="mono">${r.code}</span>`, 'l'],
    name: ['name', '簡稱', r => L.stock(r.code, r.name), 'l'],
    group: ['group', '族群', r => L.group(r.group_id, r.group), 'l'],
    // data-live / data-lc 是給 live.js 認的：盤中每分鐘把這兩格換成即時價。
    // 只標記，不改算法 —— 收盤後這兩格仍然是資料湖裡的收盤價。
    close: ['close', '收盤', r => `<span class="num" data-live="close" data-lc="${r.code}">${r.close != null ? fmt.n(r.close) : '—'}</span>`],
    chg: ['chg_pct', '漲跌', r => `<span class="num ${fmt.cls(r.chg_pct)}" data-live="chg" data-lc="${r.code}">${fmt.pct(r.chg_pct, 2)}</span>`],
    sAll: ['score_all', '綜合', r => num(r.score_all, 0)],
    sChip: ['score_chip', '籌碼', r => num(r.score_chip, 0)],
    sTech: ['score_tech', '技術', r => num(r.score_tech, 0)],
    sFund: ['score_fund', '基本', r => num(r.score_fund, 0)],
    tech: ['tech_score', '技術分', r => num(r.tech_score, 0)],
    rsi: ['rsi', 'RSI', r => num(r.rsi, 0)],
    bias: ['bias20', '乖離', r => `<span class="num">${fmt.pct(r.bias20)}</span>`],
    vol: ['vol_ratio', '量比', r => num(r.vol_ratio, 1)],
    stop: ['stop', '停損', r => num(r.stop)],
    rr: ['rr', '風報比', r => num(r.rr, 1)],
    pe: ['pe', '本益比', r => num(r.pe, 1)],
    pct: ['pe_percentile', '同業分位', r => `<span class="num">${r.pe_percentile != null ? fmt.n(r.pe_percentile, 0) + '%' : '—'}</span>`],
    yoy: ['rev_yoy', '營收YoY', r => `<span class="num ${fmt.cls(r.rev_yoy)}">${fmt.pct(r.rev_yoy)}</span>`],
    streak: ['rev_streak', '連增月', r => `<span class="num">${r.rev_streak != null ? r.rev_streak + ' 月' : '—'}</span>`],
    mom: ['momentum_score', '動能分', r => num(r.momentum_score, 0)],
    trust: ['trust_net', '投信', r => `<span class="num ${fmt.cls(r.trust_net)}">${r.trust_net != null ? fmt.lot(r.trust_net / 1000) : '—'}</span>`],
    foreign: ['foreign_net', '外資', r => `<span class="num ${fmt.cls(r.foreign_net)}">${r.foreign_net != null ? fmt.lot(r.foreign_net / 1000) : '—'}</span>`],
    turn: ['avg_turnover', '日均量', r => `<span class="num">${r.avg_turnover != null ? fmt.yi(r.avg_turnover) : '—'}</span>`],
  };
  const HEAD = [C.grade, C.code, C.name, C.group, C.close, C.chg];
  const FACETS = {
    all: { label: '綜合', sub: '四面向加權', key: 'score_all',
      hint: '綜合分 = 技術 40% + 籌碼 30% + 基本面 30%（某一面向沒資料時，權重按比例分給其他面向）。每一列下方寫出這一檔在這個面向被挑中的實際理由。',
      cols: [...HEAD, C.sAll, C.sChip, C.sTech, C.sFund, C.pe, C.rr] },
    chip: { label: '籌碼', sub: '法人與大戶', key: 'score_chip',
      hint: '籌碼分看的是「誰在買」：投信／外資連續買超天數、法人五日淨買佔同期成交值的比例、集保大戶（400 張以上）四週持股增減、券商調升目標價。買超金額要相對於這檔自己的量才有意義，所以用佔比而不是絕對張數。',
      cols: [...HEAD, C.sChip, C.trust, C.foreign, C.turn, C.sAll] },
    tech: { label: '技術', sub: '結構與時機', key: 'score_tech',
      hint: '技術分把指標分、SMC 結構判定（A 回檔型態 / B 突破型態）、均線位置、風報比、量能與乖離合成一個分數。被硬性條件排除的（流動性不足、漲停鎖死、乖離過大）會直接扣分，理由列會寫出被排除的原因。',
      cols: [...HEAD, C.sTech, C.tech, C.rsi, C.vol, C.bias, C.stop, C.rr] },
    fund: { label: '基本面', sub: '營收與估值', key: 'score_fund',
      hint: '基本面分來自月營收動能（YoY 經 1-2 月合併調整、連增月數、近三月合計 YoY）與同族群估值分位。分位低＝估值低於多數同業。營收 YoY 超過 100% 會標示可能是併購或一次性，不當成長看。',
      cols: [...HEAD, C.sFund, C.yoy, C.streak, C.mom, C.pe, C.pct] },
  };
  let candFacet = 'all';
  let candSort = { key: null, dir: 1 };
  let candOpen = null;
  /* 族群篩選（Andy：「可勾選特定族群，下拉清單那樣，可以參考 EXCEL」）：
     null ＝ 全部；是 Set 就只看勾起來的那幾個（全部取消勾選＝什麼都不顯示，跟 Excel 一樣）。
     ★ 2026-10-04（Andy：「當我在此頁面有更動時，點擊其他分頁後，都需要恢復 Default 值」）：
       不再存 localStorage —— 換分頁或離開市場明細再回來一律回到「全部」（mktReset）。舊版寫進去的 tw.candGroups 這裡順手清掉。*/
  let candGroups = null;
  try { localStorage.removeItem('tw.candGroups'); } catch (e) { /* 私密視窗：本來就沒存 */ }
  const saveCandGroups = () => {};

  function whyHtml(r, facet) {
    const w = (r.why || {})[facet] || {};
    const bits = (w.pros || []).map(t => `<span class="pro">✓ ${fmt.esc(t)}</span>`)
      .concat((w.cons || []).map(t => `<span class="con">！ ${fmt.esc(t)}</span>`));
    return bits.length ? `<div class="why">${bits.join('')}</div>`
      : '<div class="why"><span>這一檔在這個面向沒有明顯的理由，只是相對排名靠前</span></div>';
  }

  /* Excel 欄位篩選那種下拉：搜尋框 ＋ 全選／全部清除 ＋ 勾選清單（每個族群後面是筆數）。
     點面板以外的地方就收起來；勾一個就立刻重畫表格。 */
  function renderCandFilter(cands) {
    const host = $('#candGroupFilter'); if (!host) return;
    const counts = new Map();
    cands.forEach(r => { const g = r.group || '（未分類）'; counts.set(g, (counts.get(g) || 0) + 1); });
    const all = [...counts.keys()].sort((a, b) => counts.get(b) - counts.get(a) || a.localeCompare(b, 'zh-Hant'));
    const labelOf = (g) => !g ? '全部族群'
      : g.size === 0 ? '沒有勾選任何族群'
      : g.size === 1 ? [...g][0]
      : `已選 ${g.size} 個族群`;
    const sel = candGroups;
    host.innerHTML = `<button class="btn small ${sel ? 'on' : ''}" id="cgBtn"
        title="只看勾起來的族群（像 Excel 的欄位篩選）">族群：${fmt.esc(labelOf(sel))} ▾</button>
      <div class="cgpop" id="cgPop" hidden>
        <input id="cgSearch" placeholder="搜尋族群…" autocomplete="off">
        <div class="cgact"><button class="btn small" id="cgAll">全選</button>
          <button class="btn small" id="cgNone">全部清除</button>
          <span class="muted" id="cgCount"></span></div>
        <div class="cglist" id="cgList">${all.map(g => `
          <label data-g="${fmt.esc(g)}"><input type="checkbox" value="${fmt.esc(g)}"
            ${!sel || sel.has(g) ? 'checked' : ''}><span>${fmt.esc(g)}</span><em>${counts.get(g)}</em></label>`).join('')}</div>
      </div>`;
    const pop = $('#cgPop', host), btn = $('#cgBtn', host);
    const boxes = () => $$('#cgList input[type=checkbox]', host);
    const paintCount = () => { const n = boxes().filter(b => b.checked).length;
      $('#cgCount', host).textContent = `${n} / ${all.length}`; };
    const apply = () => {
      const on = boxes().filter(b => b.checked).map(b => b.value);
      candGroups = on.length === all.length ? null : new Set(on);
      saveCandGroups(); paintCount();
      btn.textContent = `族群：${labelOf(candGroups)} ▾`;
      btn.classList.toggle('on', !!candGroups);
      renderCandidates(cands, { keepOpen: true });
    };
    btn.onclick = (e) => { e.stopPropagation(); pop.hidden = !pop.hidden; if (!pop.hidden) $('#cgSearch', host).focus(); };
    pop.onclick = (e) => e.stopPropagation();
    $('#cgSearch', host).oninput = (e) => {
      const q = e.target.value.trim().toLowerCase();
      $$('#cgList label', host).forEach(l => { l.hidden = !!q && !l.dataset.g.toLowerCase().includes(q); });
    };
    $('#cgAll', host).onclick = () => { boxes().forEach(b => { if (!b.closest('label').hidden) b.checked = true; }); apply(); };
    $('#cgNone', host).onclick = () => { boxes().forEach(b => { if (!b.closest('label').hidden) b.checked = false; }); apply(); };
    boxes().forEach(b => b.onchange = apply);
    paintCount();
    if (!renderCandFilter._wired) {          // 點面板外面收起來，只掛一次
      document.addEventListener('click', () => { const q = document.getElementById('cgPop'); if (q) q.hidden = true; });
      renderCandFilter._wired = true;
    }
    dismissable(pop, () => { pop.hidden = true; }, { ignore: ['#cgBtn'] });   // 2026-09-24：多一個 Esc
  }

  function renderCandidates(cands, opt) {
    if (!cands) return;
    if (!(opt && opt.keepOpen)) renderCandFilter(cands);
    const F = FACETS[candFacet], cols = F.cols;
    $('#candFacets').innerHTML = Object.keys(FACETS).map(k =>
      `<button data-f="${k}" class="${k === candFacet ? 'on' : ''}"><b>${FACETS[k].label}</b><em>${FACETS[k].sub}</em></button>`).join('');
    $$('#candFacets button').forEach(b => b.onclick = () => {
      candFacet = b.dataset.f; candSort = { key: null, dir: 1 }; candOpen = null; renderCandidates(cands);
    });
    $('#candHint').textContent = F.hint;

    const sk = candSort.key || F.key;
    const dir = candSort.key ? candSort.dir : -1;
    // candGroups === null ＝ 全部；是 Set 就只看勾起來的
    const pool = candGroups ? cands.filter(r => candGroups.has(r.group || '（未分類）')) : cands;
    // 先把即時值疊回去，排的才是使用者眼睛看到的那個數字
    // 這一欄有沒有自訂的「排序用的值」（cols 的第 5 欄）
    const sortCol = cols.find(c => c[0] === sk);
    const val = (r) => (sortCol && sortCol[4] ? sortCol[4](r) : r[sk]);
    const rows = liveMerge(pool.slice()).sort((a, b) => {
      const x = val(a), y = val(b);
      if (x == null && y == null) return 0;
      if (x == null) return 1;
      if (y == null) return -1;
      return (x > y ? 1 : x < y ? -1 : 0) * dir;
    });

    $('#candTable thead').innerHTML = '<tr>' + cols.map(c =>
      `<th class="${c[3] || ''}" data-k="${c[0]}">${c[1]}${sk === c[0] ? (dir > 0 ? ' ▲' : ' ▼') : ''}</th>`).join('') + '</tr>';
    $('#candBody').innerHTML = rows.slice(0, 60).map(r => {
      const tr = `<tr data-code="${r.code}">` + cols.map(c => `<td class="${c[3] || ''}">${c[2](r)}</td>`).join('') + '</tr>';
      return r.code === candOpen
        ? tr + `<tr class="whyrow"><td colspan="${cols.length}">${whyHtml(r, candFacet)}</td></tr>` : tr;
    }).join('') || `<tr><td colspan="${cols.length}" class="l muted">勾選的族群今天沒有列入今日關注的個股</td></tr>`;
    const cn = $('#candNum');
    if (cn) cn.textContent = candGroups
      ? `${rows.length} 檔（已篩 ${candGroups.size} 個族群，全部 ${cands.length} 檔）`
      : `${rows.length} 檔`;
    $$('#candTable th').forEach(th => th.onclick = () => {
      const k = th.dataset.k;
      candSort = { key: k, dir: candSort.key === k ? -candSort.dir : -1 };
      renderCandidates(cands);
    });
    // 即時層更新之後重排一次（只有正照著收盤／漲跌排序時才需要）
    onLive($('#candTable'), () => { if (LIVE_KEYS.includes(candSort.key || F.key)) renderCandidates(cands); });
    // 單擊展開「為何選它」，再點一次收起；要看個股頁用簡稱那個連結
    $$('#candBody tr[data-code]').forEach(tr => tr.onclick = (e) => {
      if (e.target.closest('a')) return;
      candOpen = candOpen === tr.dataset.code ? null : tr.dataset.code;
      renderCandidates(cands);
    });
    // 表格比容器寬時會橫向捲動，理由那一列如果跟著撐開就會被推到畫面外。
    // 把它釘在捲動容器的左邊、寬度綁住容器，理由才會在看得到的地方換行。
    const box = $('#candTable').closest('.tw');
    $$('#candBody .why').forEach(el => {
      el.style.position = 'sticky';
      el.style.left = '0';
      el.style.width = Math.max(280, box.clientWidth - 24) + 'px';
    });

    $('#candCards').innerHTML = rows.slice(0, 30).map(r => {
      const w = ((r.why || {})[candFacet] || {}).pros || [];
      return `<div class="scard" onclick="goStock('${r.code}')">
        <div class="h"><b>${fmt.esc(r.name)} <span class="mono muted">${r.code}</span></b><span class="grade ${r.grade || 'W'}">${r.grade ? r.grade + ' ' + r.verdict : r.verdict}</span></div>
        <div class="r"><span>${L.group(r.group_id, r.group)}</span><span class="num" data-live="close" data-lc="${r.code}">${fmt.n(r.close)}</span><span class="num ${fmt.cls(r.chg_pct)}" data-live="chg" data-lc="${r.code}">${fmt.pct(r.chg_pct, 2)}</span><span>${F.label} ${r[F.key] != null ? fmt.n(r[F.key], 0) : '—'}</span></div>
        ${w.length ? `<div class="why"><span class="pro">✓ ${fmt.esc(w[0])}</span></div>` : ''}
      </div>`;
    }).join('');
  }

  /* ================================================================ 漲跌家數分佈（2026-09-24，取代「市場寬度」）
     Andy：「『市場寬度』卡改成『漲跌家數』分佈圖（依漲跌幅分級 例：跌停、<-5、-5~-3、-3~-1、-1~0、平、0~1、1~3、3~5、>5、漲停
            的家數直條，紅漲綠跌，小圓角 3px）」。
     這張圖回答：**今天是大家都在漲，還是只有少數幾檔撐盤**。重心偏右＝普漲、偏左＝普跌、兩頭都高＝分歧。
     · 資料＝`stocks.json` 的逐檔漲跌幅（跟市場明細「漲跌分佈」同一份，所以兩邊的家數對得起來）。
       ⚠ 它跟上方 KPI 的「漲跌家數」（`market_heat`，證交所當日收盤口徑）可能差幾十檔：
       stocks.json 對今天沒成交的股票會帶最近一次的漲跌幅。口徑差寫在「?」的小字，右上角的「共 N 檔」就是這張圖的分母。
     · 分級邊界（跟管線 `LIMIT_PCT = 9.5` 同一個門檻）：
         跌停 ≤-9.5｜<-5：-9.5< v ≤-5｜-5~-3：-5< v ≤-3｜-3~-1：-3< v ≤-1｜-1~0：-1< v <0｜平：四捨五入到 2 位＝0
         ｜0~1：0< v <1｜1~3：1≤ v <3｜3~5：3≤ v <5｜>5：5≤ v <9.5｜漲停 ≥9.5
       新上市前五天沒有漲跌幅限制（例如 +110%），也歸在「漲停」那一格 —— 提示框會寫「≥9.5%」而不是假裝它鎖漲停。
     · 點一根直條 → 在卡片裡原地列出那一級的股票（依成交值），每一檔都點得進個股頁。*/
  const UD_BINS = [
    { k: '跌停', t: (v) => v <= -9.5, m: -10 }, { k: '<-5', t: (v) => v <= -5, m: -7 },
    { k: '-5~-3', t: (v) => v <= -3, m: -4 }, { k: '-3~-1', t: (v) => v <= -1, m: -2 },
    { k: '-1~0', t: (v) => v < 0, m: -0.5 }, { k: '平', t: (v) => v === 0, m: 0 },
    { k: '0~1', t: (v) => v < 1, m: 0.5 }, { k: '1~3', t: (v) => v < 3, m: 2 },
    { k: '3~5', t: (v) => v < 5, m: 4 }, { k: '>5', t: (v) => v < 9.5, m: 7 },
    { k: '漲停', t: () => true, m: 10 },
  ];
  const udBin = (v) => { v = Math.round(+v * 100) / 100; for (let i = 0; i < UD_BINS.length; i++) if (UD_BINS[i].t(v)) return i; return UD_BINS.length - 1; };
  /* ★ 2026-09-26（Andy：「需要分 上市 上櫃 全部」）：標題列的分段鈕 `#udMkt` 切市場別。
     · 級距以管線為準：stocks.json 每列的 `ud`（`flow.updown_bin`，pytest 釘住每一條邊界）；
       舊 payload 沒有 `ud` 才退回上面這支 `udBin`（兩支邊界相同，只是換版當下不要開天窗）。
     · 市場別＝stocks.json 的 `market`（company_info；2026-09-24 與 price_daily 當天回報該檔的交易所
       2333 檔逐檔比對 0 不符）。不是 TWSE／TPEX 的歸「其他」：只算在「全部」，會寫在「?」裡，
       不會默默讓「上市＋上櫃」少於「全部」。
     · 切換後長條、數字標籤、「共 N 檔」、提示框佔比（分母＝該市場家數）、已打開的那一級清單全部跟著換。
     · 選擇記在 localStorage `tw.udMkt`（私密視窗讀寫失敗就用預設「全部」）。
     · 這張圖不吃盤中即時（live.js 沒有更新 #breadth），三組都是盤後 stocks.json 的同一份。*/
  const UD_MKT_NAME = { all: '全部', twse: '上市', tpex: '上櫃' };
  let udMkt = 'all';
  try { const v = localStorage.getItem('tw.udMkt'); if (v && UD_MKT_NAME[v]) udMkt = v; } catch (e) { /* 私密視窗：用預設（全部） */ }
  const udMktOf = (r) => { const s = String(r.market || '').toUpperCase(); return s === 'TWSE' ? 'twse' : s === 'TPEX' ? 'tpex' : 'other'; };
  const udBinOf = (r) => (Number.isInteger(r.ud) && r.ud >= 0 && r.ud < UD_BINS.length ? r.ud
    : ('ud' in r ? null : (r.chg_pct != null && Number.isFinite(+r.chg_pct) ? udBin(r.chg_pct) : null)));
  let udStat = null;               // 給 HOW.breadth 讀的讀數（總家數、兩種口徑差幾檔、市場別不明幾檔）
  /* ★ 2026-10-06（Andy：「漲跌浮點即是連結到下面」，補一句「而非市場明細分頁」）：
     總覽頂端「漲跌家數」摘要卡點下去捲到這張卡；點卡上的「上漲」「下跌」數字＝到這裡直接列出那一側的股票。
     這張卡原本只會「點一根直條列一級」，所以多一種清單：**一側**（上漲＝0~1…漲停五級、下跌＝跌停…-1~0 五級），
     清單上面一排 .nbsw.lv2 分頁「全部＋各級」，點一級＝在原地只看那一級（不必再回去找那根直條）。
     · sel：清單目前開著哪一段 —— { bin }＝單一級（點直條、或摘要卡的「平盤」）、{ side, lv }＝一側（lv＝null 是整側）。
       開著的那一段直條維持原色、其他直條淡掉，看得出「下面這份清單是圖上哪幾根」。清單關掉就全部恢復。
     · want：摘要卡點下去的時候這張圖可能還沒畫（首屏下方的卡是捲近了才畫，whenNear）→ 記下來，畫好那一刻再打開。
     · last：最近一次畫圖用的資料（摘要卡要把市場別切回「全部」時，原地重畫一次就好，不必重新抓）。*/
  const UDJ = { sel: null, want: null, last: null, open: null, mark: null };
  /* 2026-11-06 族群字卡（advdec.js）通知：切檢視、篩選變了 → 直方圖亮暗重畫；切回分布時圖原本藏著，補一次 resize */
  document.addEventListener('adt:sel', () => { if (UDJ.mark) UDJ.mark(); });
  window.addEventListener('tw:quse', (e) => { if (e.detail && e.detail.id === 'ov.advdec.tiles' && UDJ.mark) UDJ.mark(); });   // 2026-12-02：次數剛用完 → 長條游標改回箭頭
  document.addEventListener('adt:view', (e) => {
    if (e.detail && e.detail.v === 'tiles') { const b = $('#udPanel'); if (b) b.hidden = true; UDJ.sel = null; }
    if (UDJ.mark) UDJ.mark();
    const el = $('#breadth'), ci = el && window.echarts && echarts.getInstanceByDom(el); if (ci) setTimeout(() => ci.resize(), 0);
  });
  const UD_SIDE = { up: { name: '上漲', bins: [6, 7, 8, 9, 10] }, down: { name: '下跌', bins: [0, 1, 2, 3, 4] } };
  const udSelOf = (side) => (side === 'flat' ? { bin: 5 } : UD_SIDE[side] ? { side, lv: null } : null);
  const udLab = (i) => (i === 5 ? '平盤' : UD_BINS[i].k + (i === 0 || i === 10 ? '' : '%'));
  /* ★ 2026-10-06（Andy：「這類資訊一律拿掉」，DECISIONS #329）：清單標題的「・MM/DD 盤後」拿掉（同一天稍早那批剛加的）。
     摘要卡即時數字（只涵蓋約 455 檔）跟這張全市場清單對不上的原因，寫在摘要卡底線「即時估算（N 檔）・人工族群成分股，非全市場」。*/
  /* 標題右邊那一行讀數：家數・資料日・（超過 60 檔才寫）列前 60。排序與上限的說明放 title（風格規範：卡上一行短字、說明進滑過提示），
     手機 390 才放得進一行（改前「（依成交值，最多列 60 檔）」加上日期會折成兩行）。*/
  const udMeta = (n) => `<span class="m" title="依成交值由大到小排，最多列 60 檔；每一檔點得進個股頁">${n} 檔${n > 60 ? '・列前 60' : ''}</span>`;
  const udChips = (rows, none) => `<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px">
        ${rows.slice(0, 60).map(r => L.stock(r.code, r.name, { cls: 'sm' })).join('') || `<span class="muted">${none}</span>`}</div>`;
  function udPanelFill(box, i, rows) {
    box.hidden = false; box.dataset.bin = String(i); box.dataset.mkt = udMkt; delete box.dataset.lv;
    const mk = udMkt === 'all' ? '' : `${UD_MKT_NAME[udMkt]}・`;
    box.innerHTML = `<div class="hh"><b>${mk}${udLab(i)}</b>
        ${udMeta(rows.length)}</div>
      ${udChips(rows, '這一級沒有股票')}`;
  }
  /* 一側的清單。rowsOf(i)＝那一級依成交值排好的股票；onLv(lv)＝點分頁換級（交回 renderUpDown 那一份 show，直條才會跟著亮）。*/
  function udSideFill(box, side, lv, rowsOf, onLv) {
    const S = UD_SIDE[side];
    const all = S.bins.flatMap(i => rowsOf(i)).sort((a, b) => (b.turnover || 0) - (a.turnover || 0));
    const rows = lv == null ? all : rowsOf(lv);
    box.hidden = false; box.dataset.bin = side; box.dataset.mkt = udMkt; box.dataset.lv = lv == null ? '' : String(lv);
    const mk = udMkt === 'all' ? '' : `${UD_MKT_NAME[udMkt]}・`;
    const tab = (v, label, n) => { const on = v === (lv == null ? '' : String(lv));
      return `<button type="button" role="tab" data-lv="${v}" class="${on ? 'on' : ''}" aria-selected="${on}">${label}<em>${n}</em></button>`; };
    box.innerHTML = `<div class="hh"><b>${mk}${S.name}${lv == null ? '' : '・' + udLab(lv)}</b>
        ${udMeta(rows.length)}</div>
      <div class="nbsw lv2 udlv" role="tablist" aria-label="${S.name}各級">${tab('', '全部', all.length)}${S.bins.map(i => tab(String(i), UD_BINS[i].k, rowsOf(i).length)).join('')}</div>
      <div class="nbbody udlvbody">${udChips(rows, `這一級沒有${S.name}的股票`)}</div>`;
    box.querySelectorAll('.udlv button').forEach(b => { b.onclick = () => onLv(b.dataset.lv === '' ? null : +b.dataset.lv); });
  }
  function renderUpDown(stocks, heat) {
    const el = $('#breadth'); if (!el) return;
    UDJ.last = { stocks, heat };
    const seg = $('#udMkt');
    if (seg && !seg.dataset.wired) {
      seg.dataset.wired = '1';
      $$('#udMkt button').forEach(b => b.onclick = () => {
        if (b.dataset.m === udMkt) return;
        udMkt = b.dataset.m;
        try { localStorage.setItem('tw.udMkt', udMkt); } catch (e) { /* 私密視窗：不記，但這次照樣切 */ }
        const L0 = UDJ.last || { stocks, heat };
        renderUpDown(L0.stocks, L0.heat);
      });
    }
    if (seg) $$('#udMkt button').forEach(x => { const on = x.dataset.m === udMkt; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    const every = (stocks || []).filter(r => r && udBinOf(r) != null);
    const pool = udMkt === 'all' ? every : every.filter(r => udMktOf(r) === udMkt);
    const sum = $('#udSum');
    const box = $('#udPanel');
    if (!pool.length) {
      if (sum) sum.textContent = ''; el.style.height = ''; el.dataset.total = '0';
      if (box) box.hidden = true;
      UDJ.sel = null; UDJ.want = null; UDJ.open = null; UDJ.mark = null;
      if (window.AdvDec) AdvDec.render({ pool: [], bins: [], cnt: [], UD: UD_BINS, mktName: UD_MKT_NAME[udMkt], date: heat && heat.date });   // 2026-11-06 族群字卡也要跟著清空
      return empty('breadth', every.length ? `${UD_MKT_NAME[udMkt]}沒有逐檔漲跌資料` : '尚無逐檔漲跌資料');
    }
    const bins = UD_BINS.map(() => []);
    pool.forEach(r => bins[udBinOf(r)].push(r));
    const cnt = bins.map(b => b.length);
    const up = cnt.slice(6).reduce((a, b) => a + b, 0), dn = cnt.slice(0, 5).reduce((a, b) => a + b, 0), fl = cnt[5];
    const nBy = { twse: 0, tpex: 0, other: 0 }; every.forEach(r => { nBy[udMktOf(r)]++; });
    udStat = { n: pool.length, up, dn, fl, mkt: udMkt, nAll: every.length, ...nBy,
      heatN: heat ? (heat.advancers || 0) + (heat.decliners || 0) + (heat.unchanged || 0) : null };
    if (sum) sum.innerHTML = `共 <b>${pool.length}</b> 檔`;
    el.dataset.total = String(pool.length);                 // 驗收用：直條加總要等於這個數
    // 2026-11-06（Andy：族群字卡）：同一份級距分好的資料交給 advdec.js 畫字卡，家數跟直方圖一定對得起來
    if (window.AdvDec) AdvDec.render({ pool, bins, cnt, UD: UD_BINS, mktName: UD_MKT_NAME[udMkt], date: heat && heat.date });
    el.dataset.mkt = udMkt;
    el.style.height = '300px'; el.style.minHeight = '300px';
    if (!box || box.hidden) UDJ.sel = null;                  // 清單沒開著：直條全部原色
    // 顏色：紅漲綠跌，越極端越飽和（讀 CH，切主題會跟著換）；平盤用中性灰
    const col = (i) => { const m = UD_BINS[i].m; if (!m) return CH.ink3;
      const a = .38 + .62 * Math.min(1, Math.abs(m) / 10); return hexA(m > 0 ? CH.up : CH.down, a); };
    // 清單開著時：清單那一段的直條原色、其他淡掉（opacity 另外一格，不動 color —— 紅漲綠跌的驗收讀的是 color）
    const lit = (i) => { const s = UDJ.sel;
      // 2026-11-06：級距篩選（族群字卡那一組，點長條也能加減）選著的長條原色，其他淡掉
      if (window.AdvDec && AdvDec.size()) return AdvDec.has(i) || (!!s && (s.side ? (s.lv != null ? i === s.lv : UD_SIDE[s.side].bins.includes(i)) : i === s.bin));
      if (!s) return true;
      if (s.side) return s.lv != null ? i === s.lv : UD_SIDE[s.side].bins.includes(i);
      return i === s.bin; };
    // 2026-12-02：並排時點長條＝級距篩選（ov.advdec.tiles），手指游標跟著它的權限／次數；窄螢幕照舊看 heat.link
    const barCur = () => (window.AdvDec && AdvDec.wide && AdvDec.wide() ? AdvDec.selOk() : ovLinkOk()) ? 'pointer' : 'default';
    const barData = () => cnt.map((v, i) => ({ value: v, itemStyle: { color: col(i), opacity: lit(i) ? 1 : .28, borderRadius: [3, 3, 0, 0] } }));
    /* 窄（手機 390：繪圖區約 300px 放 11 個刻度）時「<-5」「-5~-3」「-3~-1」會黏成一串讀不出來（2026-10-06 截圖量到）→ 刻度斜 45°。
       卡片藏在別的分段裡（寬 0）時用視窗寬判斷；切回來 ResizeObserver 只 resize 不重設，所以這個判斷在畫的當下做一次就好。*/
    const narrow = (el.clientWidth || innerWidth) < 520;
    const c = chart('breadth', {
      tooltip: { ...tip, trigger: 'axis', axisPointer: { type: 'shadow' },
        formatter: (ps) => { const i = ps[0].dataIndex;
          const lab = i === 0 ? '跌停（≤ -9.5%）' : i === 10 ? '漲停（≥ +9.5%）' : i === 5 ? '平盤' : UD_BINS[i].k + '%';
          return `<b>${lab}</b>${udMkt === 'all' ? '' : `　<small>${UD_MKT_NAME[udMkt]}</small>`}<br>${cnt[i]} 檔（佔${UD_MKT_NAME[udMkt]} ${fmt.n(cnt[i] / pool.length * 100, 1)}%）${ovLinkOk() ? '<br><small>點一下列出這一級的股票</small>' : ''}`; } },
      grid: { left: 44, right: 12, top: 26, bottom: narrow ? 50 : 28 },
      xAxis: { ...axisStyle, type: 'category', data: UD_BINS.map(b => b.k),
        axisLabel: { color: CH.ink2, fontSize: 12, interval: 0, rotate: narrow ? 45 : 0 }, axisTick: { show: false } },
      // 縱軸不寫「家數」：直條頂端本來就標了家數，軸名在 1280～1920 都會戳出容器上緣 2px（_preview 抓到的）
      yAxis: { ...axisStyle, axisLabel: { color: CH.ink3, fontSize: 12 } },
      series: [{ type: 'bar', barWidth: '50%', cursor: barCur(),   // 2026-10-10：不能展開清單的身分游標不變手指   // 10-09 Andy「下方調整長條圖適當寬度」：每格 50%（上限 48px，見 softenOption #348）
        data: barData(),
        label: { show: true, position: 'top', color: CH.ink2, fontSize: 12, formatter: (q) => (q.value ? String(q.value) : '') } }],
    }, { notMerge: true });
    const rowsOf = (i) => bins[i].slice().sort((a, b) => (b.turnover || 0) - (a.turnover || 0));
    // 直條亮暗跟著清單走：每次都拿「現在掛在 #breadth 上的那一個實例」（換主題會整個重建，舊的 c 已經 dispose）
    UDJ.mark = () => { const ci = echarts.getInstanceByDom(el); if (ci) ci.setOption({ series: [{ data: barData(), cursor: barCur() }] }); };
    // 點外面／Esc 關；按市場分段鈕不算「點外面」—— 清單要留著、原地換成新市場的那一段
    const arm = () => dismissable(box, () => { box.hidden = true; UDJ.sel = null; if (UDJ.mark) UDJ.mark(); }, { ignore: ['#udMkt'] });
    const show = (sel) => {
      if (!box || !sel) return;
      if (!ovLinkOk()) { box.hidden = true; UDJ.sel = null; return; }   // 2026-10-10：註冊會員／訪客點了不展開、不提示（Andy：「單純點擊無效」）
      UDJ.sel = sel;
      if (sel.side) udSideFill(box, sel.side, sel.lv, rowsOf, (lv) => show({ side: sel.side, lv }));
      else udPanelFill(box, sel.bin, rowsOf(sel.bin));
      arm(); UDJ.mark();
    };
    UDJ.open = show;
    if (c) c.off('click').on('click', (p) => {
      const i = p.dataIndex; if (!box || i == null) return;
      /* 2026-12-02 Andy「為何沒同步兩邊圖表，圖表間的互動不一致」：並排時點長條＝右邊字卡篩選，權限與次數跟右邊級距鈕同一份（ov.advdec.tiles，見 advdec.js selOk）。
         沒權限／今日用完：兩邊都不動（右邊級距鈕 quota.js 也擋著），不開清單，小字只有 #udMkt 後那一行。
         窄螢幕（切換模式）字卡看不到，點長條維持原本：只開清單（heat.link），不加減篩選、不扣字卡次數。 */
      if (window.AdvDec && AdvDec.wide && AdvDec.wide()) {
        if (!AdvDec.selOk() || !AdvDec.selUse()) return;    // 跟右邊級距鈕同一口徑：每點一下算一次（加或減都算），用完加減都擋；「清除篩選」不算不擋
        AdvDec.toggle(i);
        // 2026-12-02 Andy「下方拿掉」：並排時點長條只篩選，不再開下方個股清單（窄螢幕／手機照舊開；摘要卡 UDJ.want 不動）
        if (box && !box.hidden) { box.hidden = true; UDJ.sel = null; }
        if (UDJ.mark) UDJ.mark(); return;
      }
      show({ bin: i });
    });
    /* 2026-12-02 Andy「應該是在長條圖那邊多一個點擊背景後恢復預設」：點長條圖空白（沒點到長條）＝清除篩選＋關下方清單，左右一起回預設。
       「清除篩選（N）」鈕保留；右邊字卡區與卡內其他空白處不加。清除不扣次。 */
    // 注意：不能 zr.off('click') 全部拿掉 —— ECharts 自己的長條點擊也掛在 zr 上；只換掉自己上一次掛的那一個
    if (c) { const zr = c.getZr(); if (zr._udBg) zr.off('click', zr._udBg);
      zr._udBg = (e) => {
        if (e.target) return;
        if (window.AdvDec && AdvDec.size()) AdvDec.clear();
        if (box && !box.hidden) { box.hidden = true; UDJ.sel = null; }
        if (UDJ.mark) UDJ.mark();
      };
      zr.on('click', zr._udBg); }
    // 重畫時清單正開著（切市場、換主題）→ 同一段原地換成新市場的股票（不是關掉，也不是留著舊市場的名單）
    if (box && !box.hidden && UDJ.sel) show(UDJ.sel);
    // 摘要卡點「上漲／平盤／下跌」時圖還沒畫好 → 現在畫好了，打開那一側
    if (UDJ.want) { const w = UDJ.want; UDJ.want = null; show(udSelOf(w)); }
  }

  /* 投信連續買超：長條圖只講得出「買幾天」，講不出「買多少」。
     改成氣泡圖：橫軸＝連續天數、縱軸＝這段期間累計買超張數、泡泡大小＝累計張數。
     右上角那幾顆才是真的在收貨（買得久而且買得多），只買一天大單的不會跑到右邊。 */
  /* 法人連續買超。Andy 2026-09-15：「圖表可以縮放，並且可以游標抓取移動，
     還能切換買超週期 不限只有3天，還要加上外資買超，以及綜合」。
     三種法人的資料在 `inst_streak`（投信/外資/合計各一份，門檻放寬到 2 天由前端篩）；
     舊的 `trust_streak` 留著當退路，換版當下不會開天窗。 */
  /* view：'rank' 排行（2026-10-09 桌機預設）／'quad' 四象限；all：排行是否展開全部。
     跟投信／天數一樣換分頁就回預設（mktReset，10-04 規矩：選取不寫進 localStorage）。
     手機（≤640）預設維持四象限 —— 這次只改網頁版（10-08「兩者不可侵犯」）。*/
  const streakViewDflt = () => ((window.matchMedia && matchMedia('(max-width:640px)').matches) ? 'quad' : 'rank');
  const streakState = { who: 'trust', days: 3, view: streakViewDflt(), all: false, groups: null };
  const STREAK_NAME = { trust: '投信', foreign: '外資', total: '三大法人合計' };

  /* 積木 `market.streak` 的三份輸入全部從參數來（2026-09-24 #4b）：
       trust ＝ 舊鍵 trust_streak（換版緩衝）、cands ＝ 只為了查中文名、streak ＝ inst_streak（三種法人）。
       以前 streak 是直接讀全域快取 `D.inst_streak`，靠 renderOverview 先把它載進去。 */
  /* ================================================================ 法人連續買賣超：四象限（2026-09-24）
     Andy：「『法人連續買超』改成買與賣都有，做成四象限散佈圖，下方那排個股標籤拿掉，滑過點顯示個股」。
     這張圖回答：**法人在誰身上連續下注、而且力道是在加大還是在收手**。
       X 軸＝連續天數：買超為正（右）、賣超為負（左）。離中線越遠＝連得越久。
       Y 軸＝力道＝最後一天的買（賣）超 ÷ 這段連續期間的日均（對數軸，1× 是中線）。
            > 1×＝最後一天比平均還大（加碼）、< 1×＝最後一天縮手（減碼）。
       四個象限：右上「連買加碼」、右下「連買減碼」、左上「連賣加碼」、左下「連賣減碼」。
       點的大小＝期間累計張數，紅＝買、綠＝賣（台股慣例紅漲綠跌，買超紅）。
     為什麼選這兩軸：「連幾天」與「累計多少」原本那張已經有，但它答不出「現在還在加嗎」——
     同樣連買 10 天，最後一天買得比平均多（還在進）和只剩零星（快停了）是完全相反的訊號；
     這一軸只用管線已經算好的兩個數（最後一天淨額 `last`、期間累計 `accumulated`）就算得出來，不另外猜。
     ⚠ 舊版 payload 沒有 `last` 欄位時（管線還沒重算），Y 軸退回「累計張數」（對數），象限名只分買／賣，
       「?」裡會講。賣超那一半要管線產出 `<法人>_sell` 才有，沒有時只畫買超那一半。*/
  function renderTrust(trust, cands, streak) {
    if (instState.mode === 'today') { renderInstToday(); return; }   // 2026-10-20 同一個元件的另一種排序：當日買賣超
    const all = streak || {};
    const who = streakState.who;
    const buySrc = (all[who] && all[who].length) ? all[who] : (who === 'trust' ? (trust || []) : []);
    const sellSrc = all[who + '_sell'] || [];
    const names = {}; (cands || []).forEach(c => { names[c.code] = c.name; });
    const nm = (code) => names[code] || L.cname[code] || code;
    const grpOf = (c) => { const r = (D.stocks || []).find(x => x.code === c); return (r && r.group) || '（未分類）'; };
    const pick = (src, side) => (src || []).filter(r => (r.streak_days || 0) >= streakState.days && (!streakState.groups || streakState.groups.has(grpOf(r.code))))
      .map(r => { const n = r.streak_days || 0, acc = Math.abs(r.accumulated || 0) / 1000;
        const last = r.last != null ? Math.abs(r.last) / 1000 : null;
        const avg = n ? acc / n : 0;
        return { code: r.code, side, n, lots: acc, last, avg, ratio: (last != null && avg > 0) ? last / avg : null }; })
      .sort((a, b) => b.lots - a.lots).slice(0, 40);
    const buys = pick(buySrc, 'buy'), sells = pick(sellSrc, 'sell');
    const rows = buys.concat(sells);
    const sub = $('#streakSub');
    if (sub) sub.innerHTML = `${STREAK_NAME[who]} ≥${streakState.days} 天 · <span class="up">買 ${buys.length}</span> / <span class="down">賣 ${sells.length}</span>`;
    /* ★ 2026-10-09（Andy：「需要修改圖表呈現方式，需要變得更直觀 更好理解」）：預設改成「排行」——
       左右兩欄（左＝連續買超、右＝連續賣超），每列一檔：長條＝連續天數、累計張數、最後一天是加碼還是減碼。
       四象限散佈圖照舊留著，右上「排行｜四象限」切換（有選項就兩種都做、放進畫面讓使用者切）。
       兩種畫法吃同一份 buys／sells（同一個門檻、同一支 pick），數字一定對得起來。*/
    const rankBox = $('#trustRank'), wrapBox = $('#trustWrap');
    if (rankBox && wrapBox) {
      const isRank = streakState.view !== 'quad';
      rankBox.hidden = !isRank; wrapBox.hidden = isRank;
      $$('#streakView button').forEach(b => b.classList.toggle('on', b.dataset.v === streakState.view));
      if (isRank) { renderStreakRank(rankBox, buys, sells, nm, who); return; }
    }
    const el = $('#trust');
    if (!rows.length) {
      empty('trust', `${STREAK_NAME[who]}目前沒有連續買賣超 ${streakState.days} 天以上的股票`);
      return;
    }
    const hasRatio = rows.some(r => r.ratio != null);
    const clampR = (v) => Math.max(0.2, Math.min(5, v));
    const yOf = (r) => (hasRatio ? clampR(r.ratio != null ? r.ratio : 1) : Math.max(1, r.lots));
    const maxLots = Math.max(...rows.map(r => r.lots), 1);
    const maxDay = Math.max(...rows.map(r => r.n), streakState.days + 1) + 1;
    const quad = (r) => (r.side === 'buy' ? '連買' : '連賣') + (hasRatio ? ((r.ratio != null ? r.ratio : 1) >= 1 ? '加碼' : '減碼') : '');
    // 只標「累計最大」的前 8 檔名字（其餘滑過去看提示框）：40＋40 顆全部標字一定疊成一團（2026-09-20 玉山金那次的教訓）
    const labelled = new Set(rows.slice().sort((a, b) => b.lots - a.lots).slice(0, 8).map(r => r.side + r.code));
    const host = el;
    const clampLabel = (p) => {
      const W = (host && host.clientWidth) || 300, H = (host && host.clientHeight) || 300, R = p.labelRect;
      let dx = 0, dy = 0;
      if (R.x + R.width > W - 3) dx = (W - 3) - (R.x + R.width);
      if (R.x + dx < 3) dx = 3 - R.x;
      if (R.y + R.height > H - 3) dy = (H - 3) - (R.y + R.height);
      if (R.y + dy < 3) dy = 3 - R.y;
      return { dx, dy, hideOverlap: true };
    };
    const qTxt = (t, left, top, align, vAlign) => ({ type: 'text', left, top, silent: true, z: 1,
      style: { text: t, fill: hexA(CH.ink3, .9), font: '600 12px "Noto Sans TC", sans-serif', textAlign: align, textVerticalAlign: vAlign } });
    const G = { left: 14, right: 18, top: 30, bottom: 40, containLabel: true };   // containLabel：「100.0 萬張」這種長刻度不會跑出框（_preview 1920 抓到 7px）
    const m4q = document.documentElement.classList.contains('m4');   // 手機（html.m4）：準星＋縮放＋不跳頁（2026-10-16），桌機一行不變
    if (m4q) { G.right = 44; G.bottom = 74; }   // 右邊留給縱軸拉Bar、下面留給橫軸拉Bar（桌機 G 不動）
    const c = chart('trust', {
      ...(m4q ? trustM4Zoom() : {}),
      tooltip: { ...tip, ...(m4q ? { show: false } : {}), trigger: 'item',   // 手機：提示框會蓋住點與拉Bar → 改寫在圖上方那一列（trustM4Cross）
      formatter: q => { const r = q.data.r;
        return `<b>${fmt.esc(nm(r.code))} ${r.code}</b>　<span style="color:${r.side === 'buy' ? CH.up : CH.down}">${quad(r)}</span><br>`
          + `${STREAK_NAME[who]}連續${r.side === 'buy' ? '買' : '賣'}超 <b>${r.n}</b> 天，期間累計 <b>${fmt.lot(r.lots)}</b>`
          + (r.last != null ? `<br>最後一天 ${fmt.lot(r.last)}（期間日均 ${fmt.lot(r.avg)}，力道 <b>${fmt.n(r.ratio, 2)}×</b>）` : '')
          ; } },
      grid: G,
      xAxis: { ...axisStyle, type: 'value', min: -maxDay, max: maxDay, name: '← 連賣天數　　連買天數 →', nameLocation: 'middle', nameGap: 24,
        nameTextStyle: { color: CH.ink3, fontSize: 12 }, splitLine: { show: false },
        axisLabel: { color: CH.ink3, fontSize: 12, formatter: v => String(Math.abs(v)) } },
      yAxis: hasRatio
        ? { ...axisStyle, type: 'log', logBase: 2, min: 0.2, max: 5, name: '力道（最後一天 ÷ 日均）', nameTextStyle: { color: CH.ink3, fontSize: 12, align: 'left' },
            axisLabel: { color: CH.ink3, fontSize: 12, formatter: v => fmt.n(v, v < 1 ? 2 : 0) + '×' } }
        : { ...axisStyle, type: 'log', name: '累計張數', nameTextStyle: { color: CH.ink3, fontSize: 12, align: 'left' },
            axisLabel: { color: CH.ink3, fontSize: 12, formatter: v => fmt.lot(v) } },
      graphic: [
        // 舊資料（縱軸＝累計張數）時大泡泡都擠在上緣，象限名改放下緣才不會壓到名字（_preview 1920 抓到「連買」壓「玉山金」）
        qTxt(hasRatio ? '連賣加碼' : '連賣', G.left + 66, hasRatio ? G.top + 4 : null, 'left', hasRatio ? 'top' : 'bottom'),
        qTxt(hasRatio ? '連買加碼' : '連買', null, hasRatio ? G.top + 4 : null, 'right', hasRatio ? 'top' : 'bottom'),
        ...(hasRatio ? [qTxt('連賣減碼', G.left + 66, null, 'left', 'bottom'), qTxt('連買減碼', null, null, 'right', 'bottom')] : []),
      ].map((g, i) => { if (g.left == null) { g.right = G.right + 8; delete g.left; } if (g.top == null) { g.bottom = G.bottom + 24; delete g.top; } return g; }),   // 下緣象限名抬到橫軸刻度上方（containLabel 後刻度在格內，_preview 抓到壓「30」）
      series: [{ type: 'scatter',
        data: rows.map(r => ({ value: [r.side === 'buy' ? r.n : -r.n, yOf(r)], r, code: r.code,
          symbolSize: Math.max(8, Math.min(34, Math.sqrt(r.lots / maxLots) * 34)),
          itemStyle: { color: r.side === 'buy' ? CH.up : CH.down, opacity: .78, borderColor: CH.panel, borderWidth: 1 } })),
        label: { show: true, formatter: q => (labelled.has(q.data.r.side + q.data.r.code) ? nm(q.data.r.code) : ''),
          position: 'top', color: CH.ink, fontSize: 12, backgroundColor: hexA(CH.panel, .78), padding: [1, 4], borderRadius: 4 },
        labelLayout: clampLabel,
        markLine: { silent: true, symbol: 'none', label: { show: false },
          lineStyle: { color: hexA(CH.ink3, .55), type: 'dashed', width: 1 },
          data: [{ xAxis: 0 }].concat(hasRatio ? [{ yAxis: 1 }] : []) } }],
    }, { notMerge: true });
    if (el) { el.dataset.pts = String(rows.length); el.dataset.buys = String(buys.length); el.dataset.sells = String(sells.length); }
    if (c && m4q) trustM4Cross(c, el, hasRatio, (r) => `<b>${fmt.esc(nm(r.code))} ${r.code}</b> <span style="color:${r.side === 'buy' ? CH.up : CH.down}">${quad(r)}</span>`
      + `<br>${STREAK_NAME[who]}連${r.side === 'buy' ? '買' : '賣'} ${r.n} 天・累計 ${fmt.lot(r.lots)}${r.ratio != null ? `・力道 ${fmt.n(r.ratio, 2)}×` : ''}`);   // 兩行放得下（360 也不折第三行，圖不會跳）   // 手機：點／拖＝十字虛線準星吸附最近的點，只看不跳頁
    else if (c) c.off('click').on('click', q => zoomClick($('#trustWrap'), () => { if (q.data && q.data.code) goStock(q.data.code); }));
    // 滾輪放大、放大後拖曳、雙擊或按「還原」回原尺寸（Andy 2026-09-15），1 倍時滾輪照常捲頁面
    wheelZoom($('#trustWrap'), { onZoom: () => { const i = echarts.getInstanceByDom($('#trust')); if (i) i.resize(); } });
  }

  /* ★ 2026-10-16 Andy（iPhone）：「法人買賣圓點不需要路上超連結，只要可以看就好，另外需要加上十字虛線座標軸，才知道目前看哪個，並且可以放大看」
     只動手機（html.m4）的四象限散布圖：
       · 點圓點＝顯示提示框（誰、哪一象限、幾天、累計、力道），不跳個股頁（桌機照舊點了進個股頁）。
       · 十字虛線準星：從選中的點拉橫、直兩條虛線到兩軸，軸上各一塊標籤寫數值（連買／連賣幾天、力道幾倍）；
         手指在圖上拖，準星即時吸附到最近的點（提示框跟著換）。點圖上離點很遠的空白處＝收起準星。
       · 放大：橫軸、縱軸各一條拉Bar（ECharts dataZoom slider，可拖兩端把手或拖中段平移）＋兩指縮放（dataZoom inside），右上「重置」回全圖。
     ⚠ 圖面上單指拖曳＝移動準星，所以手指放在圖面上不會捲頁；要捲頁請按圖外（卡片標題、拉Bar 以外的空白）。*/
  function trustM4Zoom() {
    const bar = { type: 'slider', filterMode: 'none', showDetail: false, showDataShadow: false, brushSelect: false,
      borderColor: hexA(CH.ink3, .35), fillerColor: hexA(CH.cyan, .18), backgroundColor: hexA(CH.ink3, .08),
      handleSize: '140%', handleStyle: { color: CH.panel, borderColor: CH.ink2, borderWidth: 1.5 }, moveHandleSize: 0,
      textStyle: { color: CH.ink3, fontSize: 12 } };
    return { dataZoom: [
      { ...bar, id: 'tzx', xAxisIndex: 0, bottom: 6, height: 22, left: 40, right: 44 },
      { ...bar, id: 'tzy', yAxisIndex: 0, right: 6, width: 22, top: 30, bottom: 74, orient: 'vertical' },
      { type: 'inside', id: 'tzix', xAxisIndex: 0, filterMode: 'none', zoomOnMouseWheel: true, moveOnMouseMove: false, moveOnMouseWheel: false, preventDefaultMouseMove: false },
      { type: 'inside', id: 'tziy', yAxisIndex: 0, filterMode: 'none', zoomOnMouseWheel: true, moveOnMouseMove: false, moveOnMouseWheel: false, preventDefaultMouseMove: false },
    ] };
  }
  function trustM4Cross(c, el, hasRatio, info) {
    const wrap = $('#trustWrap');
    /* 重置鈕（只有手機長出來；放大過才亮） */
    let bar = $('#trustM4Bar', wrap);
    if (!bar) { bar = document.createElement('div'); bar.id = 'trustM4Bar'; bar.className = 'trustM4Bar';
      bar.innerHTML = '<span class="tmi" id="trustM4Info" aria-live="polite"></span><button type="button" class="btn small" id="trustReset" aria-label="縮放重置，回到全圖">重置</button>';
      wrap.insertBefore(bar, wrap.firstChild); }
    const rb = $('#trustReset', bar), infoEl = $('#trustM4Info', bar);
    const HINT = '<span class="muted">點／拖圓點看數字（十字虛線＝目前這一檔）<br>雙指撐開或拖拉Bar 放大</span>';
    const say = (h) => { infoEl.innerHTML = h || HINT; };
    say('');
    const zoomed = () => { const o = c.getOption(); return (o.dataZoom || []).some(z => (z.start || 0) > 0.01 || (z.end == null ? 100 : z.end) < 99.99); };
    const syncRb = () => { rb.classList.toggle('on', zoomed()); wrap.dataset.zoomed = zoomed() ? '1' : '0'; };
    rb.onclick = () => { c.dispatchAction({ type: 'dataZoom', batch: [0, 1, 2, 3].map(i => ({ dataZoomIndex: i, start: 0, end: 100 })) }); syncRb(); };
    syncRb();
    const zr = c.getZr(); let grp = null, cur = -1;
    const data = () => (c.getOption().series[0].data || []);
    const rect = () => c.getModel().getComponent('grid', 0).coordinateSystem.getRect();
    const clear = () => { if (grp) { zr.remove(grp); grp = null; } cur = -1; el.dataset.cross = ''; say(''); };
    const draw = (i) => {
      const d = data()[i]; if (!d) return clear();
      const [px, py] = c.convertToPixel({ seriesIndex: 0 }, d.value), R = rect();
      if (px < R.x - 1 || px > R.x + R.width + 1 || py < R.y - 1 || py > R.y + R.height + 1) return clear();   // 放大後點跑出可視範圍
      if (grp) zr.remove(grp);
      const G = echarts.graphic, col = d.r.side === 'buy' ? CH.up : CH.down;
      const ln = (x1, y1, x2, y2) => new G.Line({ shape: { x1, y1, x2, y2 }, silent: true, z: 50, style: { stroke: col, lineWidth: 1.2, lineDash: [5, 4] } });
      const tag = (txt, x, y, al, va) => new G.Text({ silent: true, z: 51, x, y, style: { text: txt, fill: '#fff', backgroundColor: col, padding: [3, 6], borderRadius: 4,
        font: '600 12px "Noto Sans TC", sans-serif', align: al, verticalAlign: va } });
      const yv = d.value[1], xv = Math.abs(d.value[0]);
      grp = new G.Group();
      grp.add(ln(R.x, py, px, py)); grp.add(ln(px, py, px, R.y + R.height));
      grp.add(new G.Circle({ silent: true, z: 52, shape: { cx: px, cy: py, r: Math.max(6, (d.symbolSize || 10) / 2 + 3) }, style: { fill: 'none', stroke: col, lineWidth: 2 } }));
      grp.add(tag(`${d.r.side === 'buy' ? '連買' : '連賣'} ${xv} 天`, Math.min(Math.max(px, R.x + 40), R.x + R.width - 40), R.y + R.height + 2, 'center', 'top'));
      grp.add(tag(hasRatio ? fmt.n(yv, 2) + '×' : fmt.lot(d.r.lots), R.x + 2, py, 'left', 'middle'));
      zr.add(grp); cur = i; el.dataset.cross = d.r.code;
      say(info(d.r));
    };
    const nearest = (x, y, lim) => { let bi = -1, bd = Infinity; const R = rect();
      data().forEach((d, i) => { const [px, py] = c.convertToPixel({ seriesIndex: 0 }, d.value);
        if (px < R.x - 1 || px > R.x + R.width + 1 || py < R.y - 1 || py > R.y + R.height + 1) return;
        const dd = (px - x) ** 2 + (py - y) ** 2; if (dd < bd) { bd = dd; bi = i; } });
      return bi >= 0 && (lim == null || bd <= lim * lim) ? bi : -1; };
    const local = (t) => { const b = el.getBoundingClientRect(); return [t.clientX - b.left, t.clientY - b.top]; };
    const inGrid = (x, y) => { const R = rect(); return x >= R.x - 8 && x <= R.x + R.width + 8 && y >= R.y - 8 && y <= R.y + R.height + 8; };
    let tst = null;
    if (el._m4cross) { el.removeEventListener('touchstart', el._m4cross.s); el.removeEventListener('touchmove', el._m4cross.m); el.removeEventListener('touchend', el._m4cross.e); }
    const onS = (e) => { if (e.touches.length !== 1) { tst = null; return; } const [x, y] = local(e.touches[0]); tst = inGrid(x, y) ? { x, y, moved: false } : null; };
    const onM = (e) => { if (!tst || e.touches.length !== 1) return; const [x, y] = local(e.touches[0]);
      if (!tst.moved && Math.hypot(x - tst.x, y - tst.y) < 6) return; tst.moved = true; e.preventDefault();
      const i = nearest(x, y); if (i >= 0 && i !== cur) draw(i); };
    const onE = () => { if (!tst) return; const t = tst; tst = null; if (t.moved) return;
      const i = nearest(t.x, t.y, 44); if (i >= 0) draw(i); else clear(); };   // 點一下：44px 內有點＝選它，否則收起準星
    el.addEventListener('touchstart', onS, { passive: true }); el.addEventListener('touchmove', onM, { passive: false }); el.addEventListener('touchend', onE, { passive: true });
    el._m4cross = { s: onS, m: onM, e: onE };
    c.off('click');   // 手機不跳個股頁
    c.off('datazoom'); c.on('datazoom', () => { syncRb(); if (cur >= 0) { const k = cur; setTimeout(() => draw(k), 0); } });
    el.dataset.cross = '';
  }

  /* ───────── 三大法人買賣超日報（#market/inst，2026-10-20 Andy 範本）─────────
     資料：inst_market.json（全市場每日金額，億元，官方值為主、缺的日子上市估算 est）＋inst_today.json（個股合計 all）。
     頁面：期間 seg（1月…全部）統一控制所有卡；四格當日＋百分位；每日買賣超（堆疊直條＋加權指數線）；期間累積；累積三線；說明；
     每日明細表（可排序）；個股排行 Top 8（族群篩選）。圖表／表格同一天連動（style_guide §18）：滑過＝同日一起亮，點一下＝鎖定，再點取消。 */
  const IR_PERS = [['1m', '1月', 21], ['3m', '3月', 63], ['6m', '6月', 126], ['1y', '1年', 252], ['3y', '3年', 756], ['5y', '5年', 1260], ['all', '全部', Infinity]];
  const IR_WHO = [['f', '外資', 'cyan'], ['t', '投信', 'amber'], ['dl', '自營商', 'violet']];
  const IR = { c1: null, c2: null };
  const irYi = (v, d) => (v == null ? '—' : (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: d == null ? 1 : d, maximumFractionDigits: d == null ? 1 : d }));
  const irMD = (d) => (d ? d.slice(5).replace('-', '/') : '—');
  const irCls = (v) => (v > 0 ? 'up' : v < 0 ? 'down' : '');
  /* ★ 2026-10-20（Andy：連動圖「同一張圖出現兩個提示框」）：echarts.connect 會把 showTip 同步給連動的另一張圖，
     游標那張一個、連動那張又一個（貼在它自己的座標上），畫面就兩個。規矩：**游標所在那張圖才顯示提示框，其餘連動的圖只留十字線／標示線**
     （tooltip.showContent=false，軸指示線照畫）。滑過表格時沒有「游標所在圖」→ 預設第一張出提示。
     三頁（三大法人、信用交易…）的連動圖共用這一支：window.TwOneTip(圖陣列) → { reset() }。 */
  /* 做法：每張連動圖的提示框掛一個 className（tw-tipg ＋ 群組 ＋ 群組-序號），由一條動態 <style> 把「不是游標所在那張」的提示框 display:none。
     ⚠ 不用 tooltip.showContent=false：實測連動圖關掉內容後，connect 同步回來的 hideTip 會把游標那張的提示框一起收掉（只閃第一下）。 */
  const ONE_TIP = { n: 0, groups: {} };
  function oneTipCss() {
    let st = document.getElementById('twTipCss');
    if (!st) { st = document.createElement('style'); st.id = 'twTipCss'; document.head.appendChild(st); }
    const g = ONE_TIP.groups;
    Object.keys(g).forEach(k => { if (g[k].cs.every(c => c.isDisposed())) delete g[k]; });
    st.textContent = Object.keys(g).map(k => `.${k}:not(.${k}-${g[k].act}){display:none!important}`).join('\n');
  }
  function oneTip(cs) {
    const list = (cs || []).filter(c => c && !c.isDisposed());
    const tag = 'tw-tg' + (++ONE_TIP.n);
    ONE_TIP.groups[tag] = { cs: list, act: 0 };
    list.forEach((c, i) => { try { c.setOption({ tooltip: { className: `tw-tipg ${tag} ${tag}-${i}` } }); } catch (e) { /* 圖已收掉 */ } });
    const set = (i) => { ONE_TIP.groups[tag] = { cs: list, act: i }; oneTipCss(); };
    list.forEach((c, i) => { const dom = c.getDom(); dom.onmouseenter = () => set(i); dom.ontouchstart = () => set(i); });
    set(0);
    return { reset: () => set(0) };
  }
  window.TwOneTip = oneTip;
  function irRows(M) {
    const rows = (M && M.rows) || [];
    const eff = (k) => { const p = IR_PERS.find(x => x[0] === k); return p && (p[2] === Infinity || rows.length >= p[2] * 0.9) ? k : null; };
    let per = eff(instState.per) || 'all';
    const n = IR_PERS.find(x => x[0] === per)[2];
    return { per, rows: n === Infinity ? rows : rows.slice(-n), all: rows, ok: (k) => !!eff(k), first: rows.length ? rows[0].d : '' };
  }
  /* ★ 2026-11-11（Andy「加修訂值」）：主數字照舊＝證交所 15:00 首次公布版（DECISIONS #363，與新聞同口徑，不准改）；
     晚間證交所會改一版（盤後交易補進去），inst_market.json 的 rev 欄＝{f,t,dl,tot} 晚間修訂值。
     只在「該格修訂值存在、且四捨五入到 0.1 億後和主數字不同」時多一行小字，沒有或相同就完全不出現（不留空行）。 */
  function irRevTag(row, k) {
    const rv = row && row.rev && row.rev[k];
    if (rv == null || isNaN(rv) || row[k] == null) return '';
    if (irYi(rv) === irYi(row[k])) return '';
    return `<span class="irev" data-k="${k}" data-v="${rv}">晚間修訂 <b class="num ${irCls(rv)}">${irYi(rv)}</b> 億</span>`;
  }
  function renderInstReport(title, body, P, M) {
    const wrapAttrs = 'id="instToday" data-snap="inst-today"';
    const R = irRows(M);
    if (!R.all.length) {
      title.innerHTML = '三大法人買賣超日報';
      body.innerHTML = instViewSeg() + `<div ${wrapAttrs} data-ready="1"><div class="empty">全市場三大法人買賣金額還沒有資料（盤後官方值回補中）</div></div>`;
      wireInstViewSeg(); return;
    }
    const rows = R.rows, last = rows[rows.length - 1];
    const lastEst = !!last.est;
    title.innerHTML = '三大法人買賣超日報';
    const hist = R.all.slice(-252);
    const pct = (key) => { const v = last[key], xs = hist.map(r => r[key]); return Math.round(xs.filter(x => x <= v).length / xs.length * 100); };
    const cum0 = (key) => rows.reduce((s, r) => s + (r[key] || 0), 0), perLab0 = IR_PERS.find(x => x[0] === R.per)[1], nEst0 = rows.filter(r => r.est).length;
    const tiles = IR_WHO.concat([['tot', '三大法人合計', 'cyan']]).map(([k, l]) => {
      const p = pct(k);
      return `<div class="itile" data-k="${k}" title="細條＝今天在近 1 年（${hist.length} 個交易日）每日淨買賣超裡的百分位，越高越偏買超${nEst0 ? `；含估算 ${nEst0} 天（官方值回補中）` : ''}"><span class="il">${l}</span><b class="iv num ${irCls(last[k])}">${irYi(last[k])} 億</b>${irRevTag(last, k)}
        <span class="icu">${perLab0}累積 <b class="num ${irCls(cum0(k))}">${irYi(cum0(k))}</b> 億</span><span class="ipct"><span class="trk"><i style="width:${p}%"></i></span><em>${p}%</em></span></div>`;
    }).join('');
    const cum = (key) => rows.reduce((s, r) => s + (r[key] || 0), 0);
    const perLab = IR_PERS.find(x => x[0] === R.per)[1];
    const nEst = rows.filter(r => r.est).length;
    const segs = IR_PERS.map(([k, l, n]) => { const on = R.ok(k);
      return `<button type="button" data-p="${k}" class="${k === R.per ? 'on' : ''}"${on ? '' : ` disabled aria-disabled="true" title="資料自 ${irMD(R.first)} 起（${R.all.length} 個交易日），不足${l}，回補中"`}>${l}</button>`; }).join('');
    body.innerHTML = instViewSeg() + `<div ${wrapAttrs}>
      <div class="mktstreakbar"><span id="instSub" data-readout>${instStale(last.d)}<span class="muted irspan" title="目前這個期間涵蓋的資料">${irMD(rows[0].d)}～${irMD(last.d)}・${rows.length} 日${R.all.length < 60 ? '（資料自 ' + irMD(R.first) + ' 起，回補中）' : ''}</span></span>
        <div class="row"><div class="seg tiny" id="instPer" role="group" aria-label="期間">${segs}</div>
          <button class="howbtn pop" data-how="inst" data-ttl="三大法人買賣超日報" type="button" aria-label="三大法人買賣超日報怎麼看">?</button></div></div>
      <div class="howtxt" id="how-inst" hidden></div>
      <div class="card irc irtop"><div class="itiles" id="instTiles">${tiles}</div>
        <div class="irgo"><span class="muted">今天哪幾檔買最多、賣最多</span><button type="button" class="btn small" id="instGoStocks">看個股 →</button></div></div>
      <div class="irtri">
        <div class="card irc"><h3>每日買賣超・加權指數 <small>億元</small></h3><div id="instBars" class="chart" style="min-height:320px"></div></div>
        <div class="card irc"><h3>累積買賣超 <small>億元・起點 0</small></h3><div id="instLines" class="chart" style="min-height:250px"></div></div>
        <div class="card irc"><h3>每日明細 <small>億元${nEst ? '・左側橘線＝估算' : ''}</small></h3><div class="tw irtbl" id="instTbl"></div></div></div>`;
    wireInstViewSeg();
    $$('#instPer button', body).forEach(b => b.onclick = () => { if (b.disabled) return; instState.per = b.dataset.p; instState.sel = null; drawMarket('inst'); });
    irCharts(rows);
    irTable(rows);
    { const go = $('#instGoStocks'); if (go) go.onclick = () => { instState.view = 'streak'; instState.mode = 'today'; instState.sel = null; drawMarket('inst'); }; }
    const box = $('#instToday'); box.dataset.date = last.d; box.dataset.per = R.per; box.dataset.n = String(rows.length); box.dataset.ready = '1';
  }
  /* 圖與表同一天連動：hov＝滑過的日期、sel＝點一下鎖定的日期（instState.sel，換期間／換頁回預設） */
  function irPaint() {
    const tb = $('#instTbl'); if (!tb) return;
    const dm = instState.sel ? 1 : (instState.hov ? 1 : 0);
    $$('tr[data-d]', tb).forEach(r => {
      r.classList.toggle('hl', r.dataset.d === instState.hov);
      r.classList.toggle('lk', r.dataset.d === instState.sel);
      r.classList.toggle('dim', !!instState.sel && r.dataset.d !== instState.sel);
    });
    const root = $('#instToday'); if (root) { root.dataset.hov = instState.hov || ''; root.dataset.sel = instState.sel || ''; }
    [IR.c1, IR.c2].forEach(c => { if (!c || c.isDisposed()) return;
      c.setOption({ series: [{ id: 'lk', markLine: { silent: true, symbol: 'none', animation: false, label: { show: false },
        lineStyle: { color: CH.ink2, type: 'dashed', width: 1 }, data: instState.sel ? [{ xAxis: instState.sel }] : [] } }] }); });
    return dm;
  }
  /* 資料日舊於最近交易日 → 黃色「資料未更新」小標（不默默顯示舊日期；最近交易日取 meta.data_date） */
  function instStale(d) {
    const latest = (D.meta || {}).data_date;
    return (d && latest && String(d).slice(0, 10) < String(latest).slice(0, 10))
      ? `<span class="stale-tag" title="最新交易日是 ${fmt.esc(String(latest))}，這份法人資料停在 ${fmt.esc(String(d).slice(0, 10))}">資料未更新</span>` : '';
  }
  function irCharts(rows) {
    const dates = rows.map(r => r.d), dim = lnkDim();
    const col = { f: CHIP.foreign, t: CHIP.trust, dl: CHIP.dealer }, idxCol = theme() === 'light' ? CHIP.idxLight : CHIP.idxDark;
    const hasTw = rows.some(r => r.tw != null);
    const axX = { type: 'category', data: dates, boundaryGap: true, axisLine: { lineStyle: { color: CH.line } },
      axisLabel: { color: CH.ink3, fontSize: 12, formatter: (v) => irMD(v), hideOverlap: true }, axisTick: { show: false } };
    const bars = IR_WHO.map(([k, l]) => ({ name: l, type: 'bar', stack: 'n', barMaxWidth: 18, solid: true, itemStyle: { color: col[k], opacity: 1 },
      data: rows.map(r => ({ value: r[k], itemStyle: { opacity: r.est ? 0.9 : 1 } })) }));
    /* ★ 2026-10-20 重複提示框的根因：每次換期間／換分頁都 body.innerHTML 整個重建，舊的圖實例沒人收 ——
       它還掛在 echarts.connect 的群組裡、提示框又 appendToBody 留在 body，連動事件一來就在舊位置多冒一個。重畫前先把上一輪（容器已脫離頁面的）實例收掉。 */
    [IR.c1, IR.c2].forEach(c => { try { if (c && !c.isDisposed() && !c.getDom().isConnected) c.dispose(); } catch (e) { /* 已收掉 */ } });
    const lkSer = { id: 'lk', type: 'line', data: [], silent: true, markLine: { data: [] } };
    const c1 = chart('instBars', {
      grid: { left: 8, right: hasTw ? 8 : 8, top: 34, bottom: 28, containLabel: true },
      legend: { top: 0, textStyle: { color: CH.ink2, fontSize: 12 }, itemWidth: 12, itemHeight: 8, data: IR_WHO.map(x => x[1]).concat(hasTw ? ['加權指數'] : []) },
      tooltip: { ...tip, trigger: 'axis', axisPointer: { type: 'shadow' },
        formatter: (ps) => { const r = rows[ps[0].dataIndex]; if (!r) return '';
          return `<b>${r.d}</b>${r.est ? '（估算）' : ''}<br>` + IR_WHO.map(([k, l]) => `${l}　<b style="color:${r[k] > 0 ? CH.up : r[k] < 0 ? CH.down : CH.ink2}">${irYi(r[k])}</b> 億`).join('<br>')
            + `<br>合計　<b style="color:${r.tot > 0 ? CH.up : CH.down}">${irYi(r.tot)}</b> 億` + (r.tw != null ? `<br>加權指數　${fmt.n(r.tw, 0)}` : ''); } },
      xAxis: axX,
      yAxis: [{ ...axisStyle, type: 'value', axisLabel: { color: CH.ink3, fontSize: 12, formatter: (v) => String(v) } },
        { type: 'value', scale: true, show: hasTw, splitLine: { show: false }, axisLine: { show: false }, axisLabel: { color: CH.ink3, fontSize: 12 } }],
      series: [...bars, ...(hasTw ? [{ name: '加權指數', type: 'line', yAxisIndex: 1, showSymbol: false, symbol: 'none', smooth: false, z: 5,
        lineStyle: { width: CHIP.lineW, color: idxCol }, itemStyle: { color: idxCol }, data: rows.map(r => r.tw) }] : []), lkSer],
    }, { notMerge: true });
    let acc = { f: 0, t: 0, dl: 0 };
    const cums = { f: [], t: [], dl: [] };
    rows.forEach(r => { IR_WHO.forEach(([k]) => { acc[k] += r[k] || 0; cums[k].push(Math.round(acc[k] * 100) / 100); }); });
    const c2 = chart('instLines', {
      grid: { left: 8, right: 8, top: 34, bottom: 28, containLabel: true },
      legend: { top: 0, textStyle: { color: CH.ink2, fontSize: 12 }, itemWidth: 14, itemHeight: 8 },
      tooltip: { ...tip, trigger: 'axis', axisPointer: { type: 'line' },
        formatter: (ps) => { const i = ps[0].dataIndex; return `<b>${dates[i]}</b>（累積）<br>` + IR_WHO.map(([k, l]) => `${l}　<b style="color:${cums[k][i] > 0 ? CH.up : CH.down}">${irYi(cums[k][i])}</b> 億`).join('<br>'); } },
      xAxis: axX, yAxis: { ...axisStyle, type: 'value' },
      series: [...IR_WHO.map(([k, l]) => ({ name: l, type: 'line', showSymbol: false, symbol: 'none', lineStyle: { width: CHIP.lineW, color: col[k] }, itemStyle: { color: col[k] }, data: cums[k] })), lkSer],
    }, { notMerge: true });
    IR.c1 = c1; IR.c2 = c2;
    if (!c1 || !c2) return;
    IR.one = oneTip([c1, c2]);
    try { echarts.connect([c1, c2]); } catch (e) { /* 舊版沒有 connect：兩張各自提示，連動只剩表格 */ }
    const dateAt = (c, ev) => { const p = [ev.offsetX, ev.offsetY]; if (!c.containPixel('grid', p)) return null; const i = Math.round(c.convertFromPixel({ xAxisIndex: 0 }, p[0])); return dates[Math.max(0, Math.min(dates.length - 1, i))]; };
    [c1, c2].forEach(c => {
      c.on('updateAxisPointer', (e) => { const a = e.axesInfo && e.axesInfo[0]; if (!a) return; const v = typeof a.value === 'number' ? dates[a.value] : a.value;
        if (v && v !== instState.hov) { instState.hov = v; irPaint(); } });
      c.getZr().on('globalout', () => { if (instState.hov) { instState.hov = null; irPaint(); } });
      c.getZr().on('click', (ev) => { const d = dateAt(c, ev); if (!d) { instState.sel = null; irPaint(); return; }
        instState.sel = instState.sel === d ? null : d; irPaint(); irScrollTo(instState.sel); });
    });
    if (instState.sel) irPaint();
  }
  function irScrollTo(d) {
    const tb = $('#instTbl'); const r = d && tb && tb.querySelector(`tr[data-d="${d}"]`);
    if (r) tb.scrollTop = Math.max(0, r.offsetTop - tb.clientHeight / 2);   // 只捲表格自己的框，不動整頁
  }
  function irTable(rows) {
    const tb = $('#instTbl'); if (!tb) return;
    const cols = [['d', '日期', 'l'], ['f', '外資'], ['t', '投信'], ['dl', '自營商'], ['tot', '合計']];   // 加權指數移到列的 tooltip（Andy 10-20：明細表收窄留給圖）
    const sk = instState.sk, sd = instState.sd;
    const data = rows.slice().sort((a, b) => (sk === 'd' ? (a.d < b.d ? -1 : 1) : ((a[sk] == null ? -Infinity : a[sk]) - (b[sk] == null ? -Infinity : b[sk]))) * sd);
    const m4 = document.documentElement.classList.contains('m4');
    const shown = (m4 && !instState.tblAll) ? data.slice(0, 6) : data;
    tb.innerHTML = `<table><thead><tr>${cols.map(([k, l, c]) => `<th class="${c || ''}${k === sk ? ' sorted' : ''}" data-k="${k}" role="button" tabindex="0">${l}${k === sk ? (sd > 0 ? ' ▲' : ' ▼') : ''}</th>`).join('')}</tr></thead><tbody>${shown.map(r =>
      `<tr data-d="${r.d}"${r.tw == null ? '' : ` title="${r.d}　加權指數 ${fmt.n(r.tw, 0)}"`}><td class="l${r.est ? ' est' : ''}"${r.est ? ' title="估算值：官方值尚未回補，用個股買賣超×收盤價估算"' : ''}>${rows.length <= 260 ? irMD(r.d).replace('/', '-') : r.d}</td>`
      + ['f', 't', 'dl', 'tot'].map(k => `<td class="num ${irCls(r[k])}">${irYi(r[k])}</td>`).join('') + `</tr>`).join('')}</tbody></table>`
      + (m4 && data.length > 6 ? `<div class="srmore"><button type="button" class="btn small" id="instTblAll">${instState.tblAll ? '收起，只看前 6 筆' : `看全部（${data.length} 筆）`}</button></div>` : '');
    $$('th[data-k]', tb).forEach(h => { const go = () => { const k = h.dataset.k; if (instState.sk === k) instState.sd *= -1; else { instState.sk = k; instState.sd = k === 'd' ? -1 : -1; } irTable(rows); irPaint(); };
      h.onclick = go; h.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } }; });
    $$('tr[data-d]', tb).forEach(r => {
      r.onmouseenter = () => { instState.hov = r.dataset.d; irPaint(); if (IR.one) IR.one.reset(); irShowTip(r.dataset.d, rows); };
      r.onmouseleave = () => { instState.hov = null; irPaint(); };
      r.onclick = () => { instState.sel = instState.sel === r.dataset.d ? null : r.dataset.d; irPaint(); };
    });
    const all = $('#instTblAll', tb); if (all) all.onclick = () => { instState.tblAll = !instState.tblAll; irTable(rows); irPaint(); };
    irPaint();
  }
  function irShowTip(d, rows) {
    const i = rows.findIndex(r => r.d === d); if (i < 0 || !IR.c1 || IR.c1.isDisposed()) return;
    try { IR.c1.dispatchAction({ type: 'showTip', seriesIndex: 0, dataIndex: i }); } catch (e) { /* 圖還沒畫好：略過 */ }
  }
  const INST_VIEWS = [['daily', '日報'], ['streak', '個股']];   // 「個股」裡再分「當日買賣超｜連續買賣超」，外層不再重名
  const instViewSeg = () => `<div class="seg tiny" id="instView" role="group" aria-label="看哪一種">${INST_VIEWS.map(([k, l]) =>
    `<button type="button" data-v="${k}" class="${k === instState.view ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  function wireInstViewSeg() {
    $$('#instView button').forEach(b => b.onclick = () => { if (b.dataset.v === instState.view) return; instState.view = b.dataset.v; instState.sel = null; drawMarket('inst'); });
  }
  /* 社群截圖（social_snap.py）用：容器畫完設 data-ready="1"。另一組若已定義同名函式就沿用它（這裡只在沒有時補最小版） */
  if (!window.TwSnapReady) window.TwSnapReady = (name) => { const el = document.querySelector('[data-snap="' + name + '"]'); return !!(el && el.dataset.ready === '1' && el.offsetParent !== null); };

  function renderStreakRank(box, buys, sells, nm, who) {
    const LIM = 10;
    const ord = (a, b) => (b.n - a.n) || (b.lots - a.lots);
    const B = buys.slice().sort(ord), S = sells.slice().sort(ord);
    const maxN = Math.max(1, ...B.map(r => r.n), ...S.map(r => r.n));
    /* 「當日」欄（2026-10-20）：當日買賣超張數，紅買綠賣。優先用當日資料（inst_today）逐檔的數字，沒有就退回連續資料的「最後一天」 */
    const tm = {}; const TP = MKT_ST.inst || {}, tby = (TP.all_by || {})[who] || (who === 'total' ? TP.all : null) || [];
    tby.forEach(x => { tm[x[0]] = x[1]; });
    const dayCell = (r) => { const v = tm[r.code] != null ? tm[r.code] : (r.last != null ? (r.side === 'buy' ? 1 : -1) * r.last : null);
      return v == null ? '<span class="td1 muted">—</span>' : `<span class="td1 ${v > 0 ? 'up' : v < 0 ? 'down' : ''}" title="當日買賣超張數">${v > 0 ? '+' : v < 0 ? '−' : ''}${fmt.lot(Math.abs(v))}</span>`; };
    const row = (r) => {
      const pw = r.ratio == null ? '<span class="pw muted">—</span>'
        : `<span class="pw ${r.ratio >= 1 ? 'add' : 'cut'}" title="最後一天 ${fmt.lot(r.last)}，期間日均 ${fmt.lot(r.avg)}">${r.ratio >= 1 ? '▲ 加碼' : '▼ 減碼'} <em>${fmt.n(r.ratio, 1)}×</em></span>`;
      return `<div class="srrow" data-code="${r.code}" role="link" tabindex="0" title="看 ${fmt.esc(nm(r.code))} 個股頁">
        <span class="nm"><b>${fmt.esc(nm(r.code))}</b><em>${r.code}</em></span>
        <span class="sbar"><span class="trk"><i style="width:${Math.max(4, r.n / maxN * 100).toFixed(1)}%"></i></span><b>${r.n} 天</b></span>
        <span class="lots">${fmt.lot(r.lots)}</span>${dayCell(r)}${pw}</div>`;
    };
    const col = (side, rows, ttl) => `<div class="srcol ${side}" data-side="${side}">
        <div class="srh"><b>${ttl}</b><small>${rows.length} 檔 · 連越久排越前面</small></div>
        ${rows.length ? `<div class="srrow srhead" aria-hidden="true"><span>股票</span><span>連續天數</span><span class="lots">期間累計</span><span class="td1">當日</span><span class="pw">最後一天</span></div>
        <div class="srlist">${rows.slice(0, streakState.all ? rows.length : LIM).map(row).join('')}</div>`
          : `<div class="empty">${STREAK_NAME[who]}目前沒有${ttl} ${streakState.days} 天以上的股票</div>`}</div>`;
    const more = Math.max(B.length, S.length) > LIM;
    box.innerHTML = `<div class="strank">${col('buy', B, '連續買超')}${col('sell', S, '連續賣超')}</div>`
      + (more ? `<div class="srmore"><button type="button" class="btn small" id="streakAll">${streakState.all ? '收起，只看前 10 檔' : `看全部（買 ${B.length}／賣 ${S.length} 檔）`}</button></div>` : '');
    box.dataset.buys = String(B.length); box.dataset.sells = String(S.length);
    $$('.srrow[data-code]', box).forEach(e => {
      e.onclick = () => goStock(e.dataset.code);
      e.onkeydown = (k) => { if (k.key === 'Enter' || k.key === ' ') { k.preventDefault(); goStock(e.dataset.code); } };
    });
    const all = $('#streakAll', box);
    if (all) all.onclick = () => { streakState.all = !streakState.all; renderStreakRank(box, buys, sells, nm, who); };
  }

  /* ================================================================ 個股當日買賣超（2026-10-20）
     Andy 10-20：「法人賣超已經有了，就用同一頁，並且需要增加當日買賣狀況」。日報最下方那塊「個股排行」拿掉，
     併進這個元件：同一張雙欄表（左買超、右賣超）、同一組身分鈕與族群篩選，只是排序換成「當日買賣超金額」。
     資料：inst_today.all_by[身分]（全市場逐檔 [代號, 張, 億元]）；舊 payload 沒有 all_by 時，合計用 all、投信／外資退回各自的前 10 名。
     連續天數沿用連續買賣超的資料（inst_streak），沒有就顯示「—」。 */
  const instModeSeg = () => `<div class="seg tiny" id="instMode" role="group" aria-label="排序方式">${[['today', '當日買賣超'], ['streak', '連續買賣超']].map(([k, l]) =>
    `<button type="button" data-m="${k}" class="${k === instState.mode ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  /* 個股元件的期間：當日／5 日／1月／3月／6月（1～6月跟日報的期間鈕同一把尺，點了也會同步日報的期間） */
  const INST_SW = [['1', '當日'], ['5', '5日'], ['21', '1月'], ['63', '3月'], ['126', '6月']];
  const INST_SW_PER = { 21: '1m', 63: '3m', 126: '6m' };
  const instSwSeg = () => { const ok = (k) => k === '1' || !!(((MKT_ST.inst || {}).win || {})[k]);
    return `<div class="seg tiny" id="instSw" role="group" aria-label="期間">${INST_SW.map(([k, l]) =>
      `<button type="button" data-w="${k}" class="${k === instState.sw ? 'on' : ''}"${ok(k) ? '' : ' disabled title="期間累計資料更新後才有"'}>${l}</button>`).join('')}</div>`; };
  function wireInstSw() {
    $$('#instSw button').forEach(b => b.onclick = () => { if (b.disabled) return;
      instState.sw = b.dataset.w; if (INST_SW_PER[b.dataset.w]) instState.per = INST_SW_PER[b.dataset.w]; streakState.all = false; drawMarket('inst'); });
  }
  function wireInstModeSeg() {
    $$('#instMode button').forEach(b => b.onclick = () => { if (b.dataset.m === instState.mode) return; instState.mode = b.dataset.m; drawMarket('inst'); });
  }
  function instTodayPool(who) {
    const P = MKT_ST.inst || {}, by = P.all_by || {};
    if (instState.sw !== '1' && P.win && P.win[instState.sw] && P.win[instState.sw][who]) return { rows: P.win[instState.sw][who], full: true, win: true };
    if (by[who] && by[who].length) return { rows: by[who], full: true };
    if (who === 'total' && (P.all || []).length) return { rows: P.all, full: true };
    const t = (P.top || {})[who] || {};
    return { rows: (t.buy || []).concat(t.sell || []).map(r => [r.code, r.lots, r.amt / 1e8]), full: false };
  }
  function renderInstToday() {
    const box = $('#trustRank'), wrap = $('#trustWrap'); if (!box) return;
    box.hidden = false; if (wrap) wrap.hidden = true;
    const P = MKT_ST.inst || {}, who = streakState.who;
    const meta = {}; (D.stocks || []).forEach(s => { meta[s.code] = s; });
    const gOf = (c) => (meta[c] && meta[c].group) || '（未分類）';
    const nm = (c) => (meta[c] && meta[c].name) || L.cname[c] || c;
    const md = irMD(P.date), latest = (D.meta || {}).data_date;
    const stale = !!(P.date && latest && String(P.date) < String(latest));
    const sub = $('#streakSub');
    if (!P.date) { if (sub) sub.textContent = '當日資料尚未產出'; box.innerHTML = '<div class="empty">當日三大法人資料還沒產出，盤後更新後再來看</div>'; return; }
    const S = MKT_ST.streak || {}, days = {};
    [S[who], S[who + '_sell'], (who === 'trust' && !(S.trust || []).length) ? MKT_ST.trust : null].forEach(a => (a || []).forEach(r => { days[r.code] = r.streak_days || 0; }));
    const { rows, full, win } = instTodayPool(who);
    const sel = streakState.groups;
    const pool = rows.filter(r => !sel || sel.has(gOf(r[0])));
    const LIM = document.documentElement.classList.contains('m4') ? 5 : 10, showAll = streakState.all;   // 手機只列前 5 檔（五條準則：只留重點），按「看全部」展開
    const buyAll = pool.filter(r => r[2] > 0).sort((a, b) => b[2] - a[2]), sellAll = pool.filter(r => r[2] < 0).sort((a, b) => a[2] - b[2]);
    const buy = showAll ? buyAll : buyAll.slice(0, LIM), sell = showAll ? sellAll : sellAll.slice(0, LIM);
    const fy = (v) => { const a = Math.abs(v); return (v > 0 ? '+' : '−') + (a >= 10 ? a.toFixed(1) : a.toFixed(2)) + ' 億'; };
    const row = (r, side, mx) => `<div class="itrow td" data-code="${r[0]}" role="link" tabindex="0" title="看 ${fmt.esc(nm(r[0]))} 個股頁">
        <span class="nm"><b>${fmt.esc(nm(r[0]))}</b><em>${r[0]}</em></span>
        <span class="sbar"><span class="trk"><i style="width:${Math.max(3, Math.abs(r[2]) / mx * 100).toFixed(1)}%"></i></span><b class="${side === 'buy' ? 'up' : 'down'}">${fy(r[2])}</b></span>
        <span class="lots">${fmt.lot(Math.abs(r[1]))}</span><span class="dys">${days[r[0]] ? days[r[0]] + ' 天' : '—'}</span><span class="px grp">${fmt.esc(gOf(r[0]))}</span></div>`;
    const col = (side, rs, tot, t) => `<div class="srcol ${side}" data-side="${side}"><div class="srh"><b>${t}</b><small>${rs.length} 檔・依金額${tot > rs.length ? `（共 ${tot} 檔）` : ''}</small></div>
        ${rs.length ? `<div class="itrow td ithead" aria-hidden="true"><span>股票</span><span>金額</span><span class="lots">張數</span><span class="dys">連續</span><span class="px">族群</span></div>
        <div class="srlist">${rs.map(r => row(r, side, Math.max(0.001, ...rs.map(x => Math.abs(x[2]))))).join('')}</div>` : '<div class="empty">這個條件當天沒有符合的股票</div>'}</div>`;
    const more = Math.max(buyAll.length, sellAll.length) > LIM;
    box.innerHTML = `<div class="itdh"><b>${instState.sw === '1' || !win ? '當日' : '近 ' + (INST_SW.find(x => x[0] === instState.sw) || [0, ''])[1] + '累計'}</b><small>${md}${instState.sw === '1' || !win ? '' : ' 為止'}・${STREAK_NAME[who]}・億元</small>${stale ? `<span class="stale-tag" title="最新交易日是 ${fmt.esc(String(latest))}，這份法人資料還停在 ${fmt.esc(String(P.date))}">資料未更新</span>` : ''}${full ? '' : '<small class="muted">（逐檔資料回補中，目前只列前 10 名）</small>'}</div>`
      + `<div class="strank">${col('buy', buy, buyAll.length, win ? '期間買超' : '當日買超')}${col('sell', sell, sellAll.length, win ? '期間賣超' : '當日賣超')}</div>`
      + (more ? `<div class="srmore"><button type="button" class="btn small" id="instTodayAll">${showAll ? '收起，只看前 ' + LIM + ' 檔' : `看全部（買 ${buyAll.length}／賣 ${sellAll.length} 檔）`}</button></div>` : '');
    if (sub) sub.innerHTML = `${STREAK_NAME[who]} · <span class="up">買 ${buyAll.length}</span> / <span class="down">賣 ${sellAll.length}</span>`;
    box.dataset.mode = 'today'; box.dataset.date = String(P.date); box.dataset.stale = stale ? '1' : '0'; box.dataset.buys = String(buy.length); box.dataset.sells = String(sell.length);
    $$('.itrow[data-code]', box).forEach(e => {
      e.onclick = () => goStock(e.dataset.code);
      e.onkeydown = (k) => { if (k.key === 'Enter' || k.key === ' ') { k.preventDefault(); goStock(e.dataset.code); } };
    });
    const al = $('#instTodayAll', box); if (al) al.onclick = () => { streakState.all = !streakState.all; renderInstToday(); };
  }

  /* 連續買賣超的族群篩選（2026-10-20，個股類卡才加；用站上同一個 TwMS 下拉）：只留勾選族群的股票，排行與四象限一起篩 */
  function wireStreakGroups() {
    const dd = $('#streakGroupDD'); if (!dd || !window.TwMS) return;
    const meta = {}; (D.stocks || []).forEach(s => { meta[s.code] = s; });
    const codes = new Set();
    if (instState.mode === 'today') ((MKT_ST.inst || {}).all || []).forEach(r => codes.add(r[0]));   // 當日模式：族群選單列當天有買賣超的全部股票
    else ['trust', 'foreign', 'total'].forEach(w => [w, w + '_sell'].forEach(k => ((MKT_ST.streak || {})[k] || []).forEach(r => codes.add(r.code))));
    const cnt = new Map(); codes.forEach(c => { const g = (meta[c] && meta[c].group) || '（未分類）'; cnt.set(g, (cnt.get(g) || 0) + 1); });
    const chainOf = {}; (D.groups_today || []).forEach(g => { if (g && g.group_name) chainOf[g.group_name] = g.chain || 'industry'; });
    const chainIds = [...Object.keys(L.chains || {}), 'industry', '_other'];
    const items = [...cnt.keys()].map(g => ({ v: g, t: g, n: cnt.get(g), g: chainOf[g] || '_other' }))
      .sort((a, b) => chainIds.indexOf(a.g) - chainIds.indexOf(b.g) || b.n - a.n || a.t.localeCompare(b.t, 'zh-Hant'));
    TwMS.mount(dd, { id: 'streakGroups', label: '族群', placeholder: '搜尋族群或產業鏈…', width: '11.5em', items,
      groups: chainIds.map(k => ({ k, t: k === '_other' ? '其他' : chainLabel(k) })), selected: streakState.groups,
      onChange: (v) => { streakState.groups = v; renderTrust(MKT_ST.trust, MKT_ST.cands, MKT_ST.streak); } });
  }

  function wireStreak(trust, cands, streak) {
    $$('#streakView button').forEach(b => b.onclick = () => {
      streakState.view = b.dataset.v === 'quad' ? 'quad' : 'rank';
      renderTrust(trust, cands, streak);
    });
    $$('#streakWho button').forEach(b => b.onclick = () => {
      $$('#streakWho button').forEach(x => x.classList.toggle('on', x === b));
      streakState.who = b.dataset.w; renderTrust(trust, cands, streak);
    });
    const sel = $('#streakDays');
    if (sel) { sel.value = String(streakState.days);
      sel.onchange = () => { streakState.days = +sel.value; renderTrust(trust, cands, streak); }; }
  }

  /* ★ 2026-09-23（Andy：「估值篩選拿掉」，追問後回覆「OK」＝連總覽這張也一起砍）：
     總覽的「族群估值」散布圖（`#gval` / `renderGval`，族群本益比中位 × 資金流入）已整塊移除，
     連同它的卡片、族群篩選晶片，以及唯一讀 `group_valuation.json` 的那次 `load()`。
     原因是「貴不貴」這條線在這份儀表板上已經由資金流向頁的排行與輪動時鐘回答，
     而本益比中位跨族群比較本來就沒有意義（DECISIONS #13：絕不跨族群比 PE），
     圖上四個象限反而在鼓勵那種比較。資料端照舊產出，只是前端不再有人讀。 */
  // ---------------------------------------------------------------- 資金流向
  // ================================================================ 資金流向頁
  // Andy 的要求：「需要有趨勢 好比說上週 上上週 上個月等等 可以查到不同時期 資金走向為何」
  //             「右側本益比需要多可篩選功能 全部在一起」「也需要附上說明怎麼觀看」
  // 所以整頁由上方一個期間切換列統一控制「什麼時候」，每張圖都有一顆「怎麼看」。
  const HOW = {
    /* ★ 2026-09-21：HOW.rank 整段刪掉，內容併進 HOW.rot（兩張圖合併成一張卡，
       只留一顆「怎麼看 ?」）。留著不會被叫到，就是死碼。*/
    tverify: `<b>這個族群今天的走勢，和錢流到哪裡，一次對起來看。</b>
      <ul><li><b>主圖</b>：實線＝族群走勢（成分股漲跌的等權平均，減掉全部個股的等權平均＝相對大盤）；<em>橘色虛線＝資金占比</em>（族群成交值 ÷ 全部個股成交值，右軸）。標出開、高、低、現與型態。</li>
      <li><b>型態</b>：開高走低、衝高回落、開低走高、探底回升、一路走高、一路走低、寬幅震盪、盤整。看「最高最低的先後」與「相對振幅」；只有振幅小於 0.8 個百分點才叫盤整。</li>
      <li><b>全部成分股</b>：每檔一條價格線（相對昨收，虛線＝0%），下面的柱是「每 5 分鐘新增的成交值」（紅＝那 5 分鐘價格上漲、綠＝下跌）；「占族群資金」是這檔累計成交值占族群的比例，依它排序，第一眼看出錢集中在哪幾檔。點名字進個股頁。</li>
      <li><b>資金去向</b>：這個族群從開盤到現在資金占比增減幾個百分點；同一段時間全市場流入最多、流出最多各 5 個族群；同產業鏈的相關族群各自增減。點任何一個族群名就切過去看它。</li>
      <li><b>怎麼用</b>：輪盤說某族群轉弱，就看成分股是不是大多數都走低、錢是不是從它流到右邊「流入最多」的那幾個族群。拖時間軸到過去，這裡只算到那一格。</li>
      <li>資料是盤中每 5 分鐘一格（伺服器快照），不是逐筆；成交值用「價 × 累計張數」估算，漲跌幅是真的；檔數不足 95% 的殘缺格整格剔除；成分股少於 3 檔的族群不算。</li></ul>`,
    tsig: `<b>盤中訊號（實驗）：錢先進來、價格還沒動的族群，有沒有？</b>
      <ul><li><b>實驗訊號，回測尚未證實有效。</b>研究（docs/research/20261030_flow_vs_price.md）用 3 年 60 分 K 測，資金占比與族群走勢同向（一致率約 62%）但有一半是機械性的（動得大量就大），<em>測不出領先性</em>；這裡的規則只是讓你自己觀察、自己檢驗，不是買賣建議。</li>
      <li><b>資金先行</b>：最近 30 分鐘「新增成交值占全市場新增成交值」的比例，超過該族群開盤以來平均占比的 1.5 倍，而且相對大盤漲跌仍 ≤ 0（錢進來但價格還沒動）。</li>
      <li><b>擴散</b>：族群內上漲家數比例，30 分鐘內上升 ≥ 20 個百分點。</li>
      <li><b>開低回升</b>：開盤相對大盤 &lt; −1%，目前已回升超過一半，且資金占比比開盤高。</li>
      <li>開盤滿 30 分鐘後才開始判斷；每條規則每個族群只記第一次觸發。<b>訊號事後檢驗</b>：觸發後到「目前」（拖時間軸就是那一格）該族群相對大盤變強＝命中、變弱＝沒中；「剛觸發」還不能檢驗。命中率只是今天這一天的樣本。</li>
      <li><b>歷史檢驗還沒做</b>（下一步）：資料湖已經每天存 5 分鐘快照（data/tape_5m），累積幾天後要輸出近 20 日的訊號紀錄才能看長期準不準；現在預覽版只用今天的 /tape 資料。</li></ul>`,
    bump: `<b>主流是穩穩的還是一直換人。</b>
      <ul><li>每條線是一個族群，<em>位置越高＝成交值排名越前面</em>（1 名在最上面）。</li>
      <li>線一路往上＝資金連續好幾週往它集中。</li>
      <li>線上下亂跳＝那一段時間在輪動，沒有明確主流。</li></ul>`,
    /* ★ 2026-09-21 合併之後，這一段同時是「輪動時鐘」與「族群資金排行」的說明
       （原本 HOW.rank 那一段併進來了）—— 同一張卡不該有兩顆問號鈕。
       開頭先把兩張圖各自回答什麼講清楚，再講怎麼一起用：
       Andy 的標準是「每張圖都要能回答一個具體問題，而且說明要寫到『所以我該怎麼用』」。*/
    /* ★ 2026-09-24（Andy：「說明內容需要在簡短方便閱讀」）：足跡輪盤的說明從 30 幾行改成條列短句。
       拿掉的只有「怎麼操作」的長篇解說（畫面上的鈕自己會說話）；**讀法與誠實界線一條都沒少**：
       四段的意思、兩圈虛線、腳印、即時的慣性／今天推的、權重是估的、大盤是代理值，都還在。
       ★ 2026-09-26 晚（Andy：「先退回到有腳印那版本」）：腳印與軌跡恢復，標題沿用改名後的「資金輪盤」。*/
    rot: () => (rotMoney() ? `<b>資金輪盤：看錢（成交值占比）集中到哪個族群、集中度在升還是在降。</b>
      <ul><li><b>注意</b>：占比的變化跟價格<em>同步發生，不是提前訊號</em>；它告訴你錢現在在哪，不保證接下來會漲。</li>
      <li><b>橫軸</b>＝近 5 日平均占比 ÷ 近 20 日平均占比（中心＝跟自己平常一樣，右＝比平常多）；<b>縱軸</b>＝這個比值的 5 日變化（上＝還在升）。</li>
      <li><b>四段</b>：冷落 → 升溫 → 集中 → 退燒，順時針。升溫＝占比還低但在升；集中＝占比高且還在升；退燒＝占比高但在降；冷落＝低且還在降。</li>
      <li><b>用法</b>：「集中」代表錢正擠進來，到「強弱輪動」切回去看它的價格是否已經領先；「退燒」代表錢在撤，追高前先想想。</li>
      <li>點大小＝占比；拉Bar、播放、篩選、即時都跟強弱輪動一樣。即時的占比是用報價估的。</li></ul>` : `<b>左：強弱輪動＝看族群股價相對大盤是變強還是變弱；右：資金排行＝錢（成交值占比）往哪個族群跑。</b>
      <ul><li><b>注意</b>：左圖是<em>價格</em>強弱，不是資金流入；資金看右邊排行。用法：排行裡錢流進的族群，到左邊看它在哪一段。</li>
      <li><b>四段</b>：落後 → 改善 → 領先 → 轉弱，順時針輪一圈。<em>改善</em>＝相對強度低於大盤、動能高於大盤；
        <em>領先</em>＝相對強度與動能都高於大盤；<em>轉弱</em>＝相對強度仍高、動能轉弱；<em>落後</em>＝相對強度與動能都低於大盤。</li>
      <li><b>一顆點＝一個族群</b>：越大＝成交值佔比越高；離圓心越遠＝跟大盤差越多。
        兩圈虛線＝今天最大偏離的 25%／今天偏離最大的那個族群（100%），圈上有標。<em>距離是平方根尺度</em>，看「在哪一圈」，不要拿尺量。</li>
      <li><b>小腳印</b>＝這幾天走過的路，越新越清楚，腳尖朝前進的方向。每顆點都有，佔比前 3 ＋ 最近換段的較清楚、
        其他淡；滑到哪顆就提亮哪顆。外圈多一圈色環＝最近 5 天剛換段。</li>
      <li><b>拉Bar</b>＝看幾天前到最新（1～30 天），排行比的也是這一段。</li>
      <li><b>篩選</b>：兩個下拉與「只看前 10 大」，排行與輪盤一起篩。</li>
      <li><b>排行</b>：長條＝成交值佔比變化（pp），紅＝錢流進、綠＝錢退出。</li>
      <li><b>兩張圖連動</b>：滑到輪盤的點或排行的長條，另一張同一個族群跟著亮、其他變淡 —— 用來對「錢流進最多的族群跑到循環哪一段」。
        點一下＝鎖定，再點一下＝展開成分股；點空白處取消。</li>
      <li><b>空心圓</b>＝畫到盤上的個股。</li>
      <li data-live-ui><b>即時</b>：用當下價量往前續算一步，每 5 秒更新。灰虛線＝<b>慣性</b>（平盤也會走），
        亮色箭頭＝<b>今天真正推出來的</b>（很短是正常的，<b>沒有放大</b>）。
        ⚠ 成交值是「價 × 量」<b>估</b>的（漲跌幅是真的）；盤中的<b>大盤是代理值</b>（只用這批股票）。</li></ul>`),
    /* ★ 2026-09-24 總覽改版：卡片上「昨日資金分流樹」的副標與註腳（1/n 拆分那段）都拿掉了，搬進這裡。
       副標是讀數（幾號盤後、幾個族群、合計多少），所以寫成函式：每次打開都讀當下 #ovFlowSub 的內容。*/
    rotm: () => {
      const sub = (($('#ovFlowSub') || {}).textContent || '').split('　·　')[0];
      return `<b>看族群股價相對大盤是變強還是變弱（價格強弱，不是資金流入）。</b>
      <ul><li>順時針：<em>落後 → 改善 → 領先 → 轉弱</em>。改善＝強度低、動能高；領先＝兩者都高；轉弱＝強度高、動能低；落後＝兩者都低（都是相對大盤）。</li>
      <li>越大＝佔比越高；離圓心越遠＝跟大盤差越多。</li></ul>`;
    },
    /* ★ 2026-09-25（Andy：「昨日資金分流樹」標題旁加「?」，說明放進去；提示框最後兩行拿掉、說明移到「?」）。
       以前這段寫在足跡輪盤的「?」下半與提示框最後兩行，現在自己一顆。副標是讀數，所以照舊每次打開讀 #ovFlowSub。*/
    ovflow: () => {
      return `<b>昨天收盤，錢從大盤分到哪幾條產業鏈、鏈裡又分給哪幾個族群。</b>
      <ul><li>最左小圓圈＝<em>加權指數</em>（起點）→ 產業鏈 → 族群。</li>
      <li>線越粗＝流過的成交值越大；光點只是流向示意。</li>
      <li>每一層的 % 都是「佔它上一層」的比重。</li></ul>`;
    },
    /* ★ 2026-09-24（Andy：「所有內容已經有說明就把表上補充文字拿掉，說明內容需要簡短方便閱讀」）：
       以下每一段都改成同一個格式（howHTML）：一句「這張圖回答什麼」→ 最多 5 條、每條 ≤30 字的讀法 →
       最下面一行小字放口徑細節。原本卡片上的長副標、圖下註腳一律搬進來，**只搬家＋改短，不刪資訊**。
       rot／rotm 兩段不在這一批（另一支 agent 在改資金輪動卡與總覽小輪盤）。*/
    /* ★ 2026-10-04（docs/howto_audit_1004.md 第 7 項）：改成函式，依目前分頁（mktKind）只回那一頁的讀法。
       改前四個分頁打開都是同一段（四個分頁各一條），看不到當前分頁該怎麼讀；
       「法人連買賣」分頁的讀法在它自己的 trust「?」，那一頁 drawMarket 會把這顆藏起來（不再兩顆重疊）。
       「站上均線」那一條沿用改前的句子 —— 那張卡正在改版（族群改下拉多選），改版後再核。*/
    mkt: () => mktKind === 'cand' ? howHTML('今天哪幾檔符合 A／B 型態條件。', [
      'A＝回檔型態條件成立，B＝突破型態條件成立',
      '綜合分＝籌碼、技術、基本面合成，越高越前面',
      '沒有 A／B 的日子依綜合分列前 40，只是排序',
      '型態條件只看技術面，不含資金方向與估值',
    ]) : mktKind === 'ma' ? howHTML('有多少股票站在均線上、誰在撐誰在拖。', [
      '站上均線：拆到族群，看誰在撐誰在拖',
    ]) : howHTML('今天漲跌家數背後是哪些股票。', [
      '盤後＝收盤全市場；⚡ 即時＝最多 550 檔，非全市場',   // 2026-10-06 說明精簡：≤30 字；抓哪些股票的細節在下面那段口徑裡
      '漲停＝收盤（即時為現價）等於漲停價，只認普通股',
    ], '「⚡ 即時」只抓人工族群成分股＋自選＋盤後成交值前段補位（最多 550 檔，全市場 2300 多檔，涵蓋率印在鈕下），偏中大型、偏電子，分佈會比全市場窄，別當成全市場縮影；'
      + '漲跌幅是真值（現價 vs 昨收），成交值是「現價 × 累計張數」估算，和盤後那一版不是同一個東西；非盤中按下去畫的是最後一次報價快照。'
      + '漲停＝價格等於漲停價（昨收 × 1.1 依升降單位向下取整：<10 元 0.01、10～50 0.05、50～100 0.1、100～500 0.5、500～1000 1、≥1000 5；跌停同理向上取整），只認普通股，ETF／權證／槓桿反向不列入；漲幅／跌幅前段排除漲跌幅超過 10% 與非普通股（勾「含 ETF」才排進 ETF）。分佈上的虛線＝用這批樣本自己的平均與標準差畫的常態曲線；點一根長條（整欄都算），圖的下面或右邊（看視窗寬度）列出落在那一段的每一檔，筆數＝長條上的家數，可切依漲跌幅／成交值排序，點圖的空白處、× 或 Esc 收起。法人連買賣的四象限讀法見該分頁的「?」。'
      + '站上均線的條越長＝越多成分股站在 20 日均線之上。今日關注：A＝回檔型態條件成立、B＝突破型態條件成立；沒有 A／B 的日子（大盤走弱時很常見）依綜合分列前 40，只是排序、不是型態訊號（名單只在這一頁）。'
      + '每一列都點得進個股頁，族群名稱點得進族群頁。'),
    heat: () => howHTML('今天的錢集中在哪些族群。', [
      '方塊大小＝族群吃掉多少成交值',
      heatMode === 'flow' ? '顏色＝5 日減 20 日成交值佔比（pp），非今天漲跌' : '顏色＝今日漲跌幅，紅漲綠跌；跟熱力圖頁「整個台股一次看」同一把尺',
      '右上「顏色」可切成資金流向；方塊上的字跟顏色永遠是同一種指標',
      heatMode === 'flow' ? '紅方塊但今天收綠＝股價回檔，錢還在進' : '又大又紅＝錢多而且在漲；大而綠＝權值區退潮',
      '點族群方塊＝進族群頁看成分股（Plus 以上）；點產業鏈標題只看那條鏈',
    ], heatMode === 'flow' ? '顏色看的是 5 日成交值佔比減 20 日佔比，不是今天的漲跌。'
      + (heatNoRot ? `目前有 ${heatNoRot} 個族群還沒累積到 20 日資料，標「資金 —」、塗灰色。` : '')
      : '盤中「即時」開著時，漲跌幅與成交值是同一批即時報價，兩張熱力圖看到的數字一致。'),
    /* ★ 2026-10-04（docs/howto_audit_1004.md 第三節）：補「?」的卡。說明只寫畫面上看得到的東西；
       口徑一律寫進條列（第三參數 fine 從 09-26 起不顯示）。*/
    mktdist: howHTML('今天大家都在漲，還是少數幾檔撐盤。', [
      '每根長條＝落在那一段漲跌幅的家數，紅漲綠跌',
      '虛線＝用這批樣本自己的平均與標準差畫的常態曲線',
      '長條高出虛線很多＝那一段特別擠',
    ]),
    'ovs-updown': howHTML('今天上漲、下跌、平盤各幾檔。', [
      '比例條＝上漲（紅）／平盤（灰）／下跌（綠）的家數占比',
      '最後一行＝大盤成交值，跟 20 日均比',
      '點這格捲到下方漲跌分佈',
      '點上漲／平盤／下跌，直接列出那一側的股票',
    ]),
    'ovs-rot': howHTML('族群在強弱循環的四段各有幾個。', [
      '四段＝領先／改善／轉弱／落後，加總＝全部族群',
      '「最強」＝成交值前 10 大族群裡相對大盤最強的那個',
      '只從前 10 大挑：小族群強度容易暴衝，沒有代表性',
    ]),
    'ovs-flow': howHTML('昨天收盤，錢分到哪幾條產業鏈。', [
      '比例條＝前三大產業鏈＋其他，% ＝佔全部族群成交值',
      '跟下面「昨日資金分流樹」同一天、同一份資料',
    ]),
    'ovs-theme': howHTML('哪幾個題材現在最熱。', [
      '熱度 0～100＝資金佔比變化＋法人買賣＋新聞則數合成',
      '列熱度前三名；比例條＝第一名的熱度',
      '最後一行＝熱度 ≥ 70 的題材有幾個',
    ]),
    watch: howHTML('你挑出來的股票今天怎麼走。', [
      '「即時 重試中」＝這一輪報價沒抓到，會自動重試',
      '沒登入時清單只存在這台裝置的瀏覽器',
      '右上「N／M 頁」＝目前頁數／分頁上限',
      '現價、漲跌幅變淡加虛線＝這一列還停在前一交易日之前的收盤，滑過看「資料至 MM/DD」',
    ]),
    /* ★ 2026-09-24：總覽「熱門題材」改熱力圖之後的說明（原本卡片上的「熱度＝資金佔比變化＋法人＋新聞」副標搬進來）。*/
    themeov: howHTML('哪幾個題材現在吸金最多、而且最熱。', [
      '方塊大小＝題材成交值',
      '顏色＝熱度 0～100（資金＋法人＋新聞合成）',
      '成分股層：顏色＝漲跌幅，紅漲綠跌',
      '點題材方塊＝進題材頁看剖析圖；想看成分股用左上「題材：」下拉（點個股進個股頁，Plus 以上）',
    ], '熱度 0～100＝資金佔比變化＋法人買賣＋近 7 天新聞則數合成。一檔股票可以同時屬於好幾個題材，成交值不拆分，所以題材加總會大於全市場。完整的題材剖析圖在「熱力圖」分頁。'),
    /* ★ 2026-09-24：大盤三張圖上方原本那行常駐說明（#m3Note）搬進「?」。它會跟著模式／週期換字，所以寫成函式。*/
    m3: () => howHTML('加權、櫃買、台指期今天怎麼走。', [
      '走勢圖：紅綠對照昨收，下方是每分鐘量',
      '時間軸固定到收盤，空白＝還沒走到',
      '台指期自動顯示有資料的那一段（日／夜盤）',
    ], fmt.esc((($('#m3Note') || {}).textContent) || '')
      + ' 1 小時／4 小時由 15 分 K 依交易時段合成（1 小時對齊 09:00 起每小時、4 小時＝一個交易時段一根）；拿不到分 K 才退回日 K，卡片上會寫。'),
    cand: howHTML('今天哪幾檔符合 A／B 型態條件。', [
      'A＝回檔型態條件成立，B＝突破型態條件成立',
      '型態條件只看技術面',
    ]),
    /* ★ 2026-09-24：「市場寬度」改成「漲跌家數」分佈（key 沿用 breadth，積木清單與驗收段落不用改名）。*/
    breadth: () => howHTML('今天是大家都在漲，還是少數幾檔撐盤。', [
      /* ★ 2026-09-29 說明精簡（上限 5 條、每條 ≤ 30 字）：改前 6 條＋家數讀數 1 條＝7 條。
         「紅漲綠跌、越外側越深」併進第一條，「普漲普跌」與「兩頭高＝分歧」併成一條，意思一個都沒少。*/
      ...(window.AdvDec && AdvDec.mode() === 'tiles' ? [
        '一張字卡＝一個族群，顏色＝平均漲跌幅，-10% 深綠到 +10% 深紅',
        '平均＝成分股等權平均，跟熱力圖的成交值加權不同',
        '點字卡看該族群個股，個股字卡點了進個股頁',
        '級距鈕可多選：只算符合的個股，沒有的族群不顯示；盤後資料',
      ] : [
      '每根直條＝一級漲跌幅的家數，紅漲綠跌',
      '重心偏右＝普漲、偏左＝普跌，兩頭高＝分歧',
      '盤後資料，盤中不跳動',
      ]),
      // howHTML 不印第三個參數（說明精簡），所以三組家數的讀數要放在條列裡才看得到；
      // 市場別不明的（other）只算在「全部」，有的話一定寫出來，不讓兩個按鈕加起來默默少於全部
      ...(udStat ? [`全部 ${udStat.nAll} 檔＝上市 ${udStat.twse}＋上櫃 ${udStat.tpex}`
        + (udStat.other ? `＋市場別不明 ${udStat.other}（只算在全部）` : '')] : []),
    ], '漲停＝漲幅 ≥ 9.5%、跌停＝跌幅 ≥ 9.5%（新上市前五天沒有漲跌幅限制，也算在漲停那格）；平＝四捨五入到 0.01% 為 0。'
      + (udStat ? `這張圖目前的分母是${udStat.mkt === 'all' ? '' : UD_MKT_NAME[udStat.mkt]}個股索引裡有漲跌幅的 ${udStat.n} 檔`
        + (udStat.mkt === 'all' && udStat.heatN != null && udStat.heatN !== udStat.n ? `，上方 KPI「漲跌家數」是證交所當日收盤口徑（${udStat.heatN} 檔），今天沒成交的股票兩邊處理不同，所以會差幾十檔。` : '。') : '')
      + '站上 20 日均線的比例在市場明細的「站上均線」分頁。'),
    inst: howHTML('三大法人今天買賣了多少、這段期間誰在加碼、買賣集中在哪幾檔。', [
      '期間鈕一次換掉圖、累積數字、明細表與個股元件',
      '四格＝今天與期間累積的淨買賣超（億元），細條＝近 1 年百分位；大字是證交所下午三點首次公布值（與新聞同），晚上證交所若改過數字，大字下方會多一行小字「晚間修訂」',
      '直條＝每天買賣超，線＝加權指數；累積線看誰長期在買賣',
      '三大法人＝外資、投信、自營商；外資看大錢、投信看建倉',
      '滑過圖或明細同一天亮；三者同向買超最順，外資賣投信買＝分歧',
    ], '金額是全市場（上市）三大法人買賣金額，來源證交所公告，經 FinMind 取得；官方值還沒回補的日子用個股買賣超×收盤價估算（只算上市），標「估」。'
      + '外資含外資自營商；自營商含自行買賣與避險。個股元件在上方「個股」分段：可看當日或期間累計買賣超、連續買賣超，可用族群篩選；金額是估算。這是事實統計，不構成買賣建議。'),
    trust: howHTML('法人在誰身上連續下注、力道在加大還是收手。', [
      '排行：左＝連續買超、右＝連續賣超，長條越長＝連越久',
      '▲ 加碼＝最後一天比期間日均大（還在加）；▼ 減碼＝最後一天縮手',
      '四象限：右半連買、左半連賣；上半加碼、下半減碼',
      '預設看投信連續 ≥3 天；點一列進個股頁',
    ], '排行每邊先列前 10 檔，按「看全部」展開；期間累計＝這段連續期間合計張數。'
      + '力道＝最後一天的買（賣）超張數 ÷ 這段連續期間的日均（對數軸，1× 是中線，超過 5× 或低於 0.2× 畫在邊上）。'
      + '紅＝買超、綠＝賣超。右上切投信／外資／合計與天數門檻（買賣都套用），每邊最多列累計最大的 40 檔。滾輪放大、放大後拖曳，雙擊或按「還原」回原尺寸。'
      + '舊資料沒有「最後一天」欄位時，縱軸改成累計張數。'),
    theme: howHTML('今天市場在炒哪些題材、哪一個最熱。', [
      '方塊大小＝題材成交值',
      '顏色＝熱度 0～100（資金＋法人＋新聞），藍冷紅熱',
      '先找又大、又最紅的方塊',
    ]),
    sankey: howHTML('這一天的錢流進了哪條鏈、哪個族群、哪檔股票。', [
      '左到右：台股→產業鏈→族群→代表股',
      '線越粗、圓越大＝錢越多',
      '每一層的 % 都是佔它上一層的比重',
    ], '篩選：先挑產業鏈、再挑一個族群，圖上就只剩它那一條分支；選「全部族群」或按「清除」回到整張圖。'
      + '桌機版的粒子＝資金流動（「動態」鈕可關）。'
      + '例：「台積電 49.8%」＝吃掉晶圓代工的一半，不是佔全台股一半；滑鼠提示兩種分母都寫。節點旁 ▲▼＝和前一天比（紅增綠減）。'
      + '大小跟這 60 天最大值比，整排一起變細＝大盤量縮，不是輪動。'
      + '桌機版的代表股先收起：滑鼠移到某個族群（圓點、名稱或那一整列）才顯示它的三檔，移開就收；點族群展開全部成分股時會一直顯示。'
      + '換日時節點依排名滑到新位置。'
      + '半導體的 IC 設計／代工／封測掛在同一個「半導體」節點；法定產業別的收容桶歸在「其他產業別」。'
      + '右邊「資金流向排名」和樹連動：滑到一列，樹上那個族群連同它的線全亮、其他變淡（滑到樹上的族群，那一列也會亮）；點一列＝鎖定，再點一下＝展開成分股，點空白處取消。'
      + '點產業鏈＝右邊列出它底下的族群（◎＝圖上只看這個族群）；右邊清單點個股＝掛到族群底下（虛線、可多選，和輪動時鐘同一份選擇），→ 進個股頁。'
      + '展開只畫前 20 檔；「〇〇・其他」自動桶不展開。回上一階：麵包屑、「收起 ✕」、ESC 或點空白處。窄畫面先收起代表股那一層。'
      + '「即時」＝手寫板塊每分鐘依當下成交值重新排名、名次變了就換位；成交值是「最後成交價 × 累積張數」估算（雙掛已照 1/n 拆），'
      + '自動桶一律標盤後、排最後、不進分母；台股總成交值是證交所真實值但只作展示；非盤中按下去畫的是最近一次報價快照；拖時間軸會自動退出即時。'),
    /* ★ 2026-10-04（Andy：「? 內容跟圖對不上」）逐句對過卡片：
       · 「右上拉 Bar 選天數與截止日」→ 兩條拉桿已合併成一條區間桿（左＝起日、右＝截止日）
       · 「點任一列看成分股」→ 實際是點長條**進族群頁**（renderInstPeriod 的 click → #industry/group/）
       · 缺了「怎麼排、列幾個」「名字後面的 % 是什麼的佔比」「上方兩顆下拉在做什麼」→ 補上
       · 「投信的錢較黏」是解讀不是圖上看得到的東西；條列上限 5 條，讓位給上面幾條 */
    inst: howHTML('選定的這段期間，三大法人把錢放在哪些族群。', [
      '三色堆疊＝外資／投信／自營，右買超左賣超（張）',
      '依三者合計由大到小，列最大 8 個與最小 6 個',
      '名稱後的 %＝佔圖上各列淨買賣超（絕對值）合計',
      'ETF 不列入（自營商避險部位會壓扁其他族群）',
    ], '篩選：先挑產業鏈，圖上就只列那條鏈的族群；再挑一個族群，就只亮它那一列；選「全部族群」或按「清除」還原。'
      + 'ETF 不列入這張圖：它的法人買賣超幾乎是自營商避險部位，動輒幾百萬張，會把其他族群壓成細線。'),
    conc: howHTML('現在是少數股票撐盤，還是雨露均霑。', [
      /* ★ 2026-10-04 對過卡片：「兩條走勢分岔」對不上 —— 圖上同時只有一條主線（前 5 或前 10 擇一）＋勾選的均線；
         漏寫的「勾均線」「點某一天看那天的族群」補上。縮圈／擴散兩條併成一條。 */
      '主線＝前 N 大族群吃掉的全市場成交值比例',
      '往上＝縮圈（集中）、往下＝擴散（分散）',
      '前 5／前 10 大：看主流多獨、圈子多大',
      '對照均線，看現在比平常高還低',
    ],'虛線是它的 20 日平均；往上＝前 N 大族群佔全市場成交值的比例變高，往下＝比例變低。'
      + '標題旁的讀數：比 20 日均高 0.8pp 以上＝縮圈（成交值集中在前 N 大）、低 0.8pp 以上＝擴散（成交值分散到其他族群）、其餘＝沒有明顯方向。'),
  };
  /* 「怎麼看 ?」共用格式：一句問題 → 條列。
     條列每條 ≤30 字、最多 5 條（_uitest「說明精簡」在量）。industry.js 也用這支（App.howHTML）。
     ★ 2026-09-26（Andy：「"?" 內說明欄下方的更詳細說明不需要附註」）：第三個參數 `fine`（條列下面那段
     `.howfine` 小字口徑）**不再輸出**。改前：每個「?」在條列下方還有一段幾十到幾百字的口徑細節；
     改後：彈窗只剩標題＋條列。參數位置保留、呼叫端的字串先不動 —— 全站 29 個呼叫點（含 industry.js，
     另一支 agent 正在改那支檔案）在這一個地方收掉，不必逐檔改、也不會漏掉之後新加的呼叫點。
     那些字串現在只是寫給維護者看的口徑備忘（等同註解），畫面上不會出現。
     卡片上本來就有的一行短註（例如大盤三張圖的「為什麼沒有多日分 K」短句）照舊留在卡片上，不搬回彈窗。*/
  function howHTML(q, items, fine) {
    return (q ? `<b class="howq">${q}</b>` : '')
      + (items && items.length ? `<ul>${items.map(t => `<li>${t}</li>`).join('')}</ul>` : '');
  }
  /* ★ 2026-09-24：「怎麼看 ?」改成**整站一個委派監聽器**。
     以前每頁各自 `$$('.howbtn').onclick`，所以只有總覽／市場明細／資金流向三頁的鈕會動；
     這一批把個股頁、產業鏈、熱力圖、週期統計的卡片也加上「怎麼看 ?」，那些卡片是 industry.js 動態畫的，
     逐頁補 onclick 一定會漏，委派一次就全站都吃得到。
     內容來源兩種：① HOW[key]（字串或函式；函式每次打開都重算，給會跟著資料變的說明用）
     ② 卡片自己在 `#how-<key>` 裡預先放好的節點（例如 #gpHint、#relHint、#dgQ 由 industry.js 寫）——
        HOW 沒有這個 key 時**不覆蓋**盒子裡原本的內容。有 `.howbody` 子節點就只填它，其餘子節點保留。*/
  let howWired = false;
  /* 跳出式說明的標題：標題元素裡「?」鈕之前第一段有字的節點（跳過標題圖示 .ticon 與空白）。見 howPop 的註解。*/
  function howTitle(h, btn) {
    for (const n of h.childNodes) {
      if (n === btn) break;
      if (n.nodeType === 1 && n.contains(btn)) return n.textContent.replace(btn.textContent, '').trim();
      if (n.nodeType === 1 && n.classList.contains('ticon')) continue;
      const t = (n.textContent || '').trim();
      if (t) return t;
    }
    return '';
  }
  /* ★ 2026-09-24 總覽改版（Andy：「卡片上的說明文字全部拿掉，只留名稱，說明改用標題旁的『?』按鈕，
     點了跳出說明（點背景關閉）」）。
     跟一般「怎麼看 ?」共用同一份內容（HOW[key]）與同一個盒子（#how-<key>），差別只在「怎麼顯示」：
     打開時把盒子搬到 body 底下的浮層（#howPop），後面墊一層半透明背景（#howBack）；
     點背景、按 Esc、再按一次「?」都會關，關的時候把盒子搬回卡片原位（驗收與積木清單照原本的 id 找得到它）。
     為什麼要搬家而不是就地 position:fixed：卡片有 container query（`container-type`），
     裡面的 fixed 會以卡片為基準而不是視窗 —— 浮層會卡在卡片裡。*/
  function howPop(btn, box) {
    let back = document.getElementById('howBack'), pop = document.getElementById('howPop');
    if (!back) {
      back = document.createElement('div'); back.id = 'howBack'; back.hidden = true;
      pop = document.createElement('div'); pop.id = 'howPop'; pop.hidden = true;
      pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-modal', 'true');
      document.body.append(back, pop);
      back.addEventListener('click', () => { if (howPop.close) howPop.close(); });
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && howPop.close) howPop.close(); });
      /* ★ 2026-09-26：換頁（上一頁／貼網址／點連結）時說明一律收掉。產業鏈頁的「?」改成跳出式之後，
         開著說明按上一頁，頁面整段重畫、浮層卻還蓋在新頁面上（背景變暗、什麼都點不到）。*/
      window.addEventListener('hashchange', () => { if (howPop.close) howPop.close(); });
    }
    const wasSame = howPop.cur === box && !box.hidden;
    if (howPop.close) howPop.close();
    if (wasSame) return;                              // 再按一次同一顆＝關
    const src = HOW[btn.dataset.how];
    if (src != null) (box.querySelector('.howbody') || box).innerHTML = typeof src === 'function' ? src() : src;
    const home = document.createComment('howhome');
    box.parentNode.insertBefore(home, box);
    // ★ 2026-09-26 加 h2：產業鏈頁首的「?」（nb）住在鏈名 h2 裡，彈窗標題要讀得到鏈名
    const h = btn.closest('h2, h3, h4, h5');
    // 標題：鈕上有 data-ttl 就用它（K 線工具列那顆不在標題裡），否則取所在標題的第一段字
    // ★ 2026-09-29 改前：直接讀 childNodes[0] → 改後：跳過標題圖示（icons.js 插在最前面的 span.ticon，只有 SVG、沒有字）
    //   與純空白節點，取第一段「有字」的節點；碰到「?」鈕本身就停（鈕前面沒字＝這個標題沒有名稱，退回「說明」）。
    //   原因：標題圖示上線後每個標題的第一個子節點都變成圖示，全站跳出式說明的標題一律變成「說明」。
    const ttl = btn.dataset.ttl || (h ? howTitle(h, btn) : '');
    pop.innerHTML = `<div class="hp-h"><b>${fmt.esc(ttl || '說明')}</b></div>`;
    pop.appendChild(box);
    box.hidden = false; back.hidden = false; pop.hidden = false;
    btn.classList.add('on'); btn.setAttribute('aria-expanded', 'true');
    howPop.cur = box;
    howPop.close = () => {
      box.hidden = true; back.hidden = true; pop.hidden = true;
      btn.classList.remove('on'); btn.setAttribute('aria-expanded', 'false');
      if (home.parentNode) { home.parentNode.insertBefore(box, home); home.remove(); }
      howPop.cur = null; howPop.close = null;
    };
  }
  function wireHowto() {
    if (howWired) return;
    howWired = true;
    document.addEventListener('click', (e) => {
      const b = e.target && e.target.closest && e.target.closest('.howbtn[data-how]');
      if (!b) return;
      const box = document.getElementById('how-' + b.dataset.how); if (!box) return;
      /* ★ 手機 v3（≤640px，docs/mobile_v3_spec.md R2）：補充文字一律是「?」氣泡 ——
         就地展開的那幾顆（產業鏈的 nb／gp／dg／rel）在手機也走跳出式，位置由 mobile3.js 貼到「?」正下方。
         桌機（>640）這一行永遠不成立，行為一個字都沒變。*/
      if (b.classList.contains('pop') || window.innerWidth <= 640) { howPop(b, box); return; }
      const open = box.hidden;
      const src = HOW[b.dataset.how];
      if (open && src != null && (typeof src === 'function' || !box.dataset.filled)) {
        (box.querySelector('.howbody') || box).innerHTML = typeof src === 'function' ? src() : src;
        box.dataset.filled = '1';
      }
      /* ★ 2026-09-24（Andy：「不需要"收起"選項，點擊背景即可消除」）：
         按鈕不再變成「收起說明」—— 打開時維持「怎麼看 ?」、只是亮起來（.on／aria-expanded）。
         關掉的入口：再按一次這顆、點說明以外的地方、按 Esc（dismissable）。*/
      const set = (on) => {
        box.hidden = !on; b.classList.toggle('on', on);
        b.setAttribute('aria-expanded', on ? 'true' : 'false');
        resizeAllCharts();
      };
      set(open);
      if (open) dismissable(box, () => set(false));
    });
  }
  wireHowto();

  /* ★ 2026-09-21（合併成一張卡之後才浮出來的舊毛病）：`back` 一直被當成兩件事用 --
     `renderRotation(rrg, back, ...)` 裡它是**窗長**（「最近 N 個交易日換階段的族群」），
     而同一個值又被餵給 `frame`（**大圈停在哪一天**）。兩件事方向一樣、意思不一樣。
     以前看不出來，是因為排行永遠顯示最新一天、各看各的；
     現在排行跟著「看哪一天」走，預設 5 就會讓**整張卡一打開就停在 5 個交易日前**
     （截圖實測：最新交易日 2026-09-18，卡片卻寫「回放 2026-09-11」）。
     所以拆開：
       - `flowState.back` 只剩「看哪一天」（＝ rotFrame），預設 ROT_MIN_BACK＝最新一天
       - 輪動階段看板的比較窗長獨立成 ROT_BOARD_WIN，固定 5 天，不隨時間軸變
     看板上寫的字本來就是「最近 5 個交易日換階段的族群」，固定成 5 反而跟文案對得上。*/
  const ROT_BOARD_WIN = 5;         // 輪動階段看板：和幾個交易日前比（窗長，與「看哪一天」無關）
  let flowState = { period: 'w0', back: 0, concTop: 5 };
  async function renderFlow() {
    /* ★ 2026-10-09（Andy：「資金分流樹剛開始就要出現」）：手機 v2（html.m4）在「資金分流樹」子頁時，樹不等下面那三份檔
       （flow_v3 1MB＋concentration＋groups_detail，合計約 2MB，分流樹一份都用不到）—— 自己那份 sankey_daily 一到就先畫最新一天；
       下面 whenNear 那一段照舊會再畫一次（同一天、同一份資料，flowtopo 只更新不重建），並掛上拉桿與「即時」鈕。
       桌機不進這一段（桌機行為一個字不變）。 */
    if (rotM4()) {
      const skc = $('#flowSankeyCard');
      if (skc && skc.getClientRects().length && !($('#sankey') && window.FlowTopo && window.FlowTopo.has($('#sankey')))) {
        load('sankey_daily', { fallback: { dates: [], groups: [], leaves: {} } }).then(sd => {
          const el = $('#sankey');
          if (!el || (window.FlowTopo && window.FlowTopo.has(el)) || !sd || !(sd.dates || []).length) return;
          try { renderSankey(sd, sd.dates.length - 1); } catch (e) { console.warn('資金分流樹（手機先畫）失敗', e); }
        });
      }
    }
    // groups_detail：輪動板點族群要原地展開成分股（Andy 2026-09-18 圖五），這頁也要先載
    const [f3, conc] = await Promise.all([load('flow_v3'), load('concentration'), load('groups_detail')]);
    wireHowto($('#v-flow'));

    /* ★ 2026-09-20（Andy 拍板「合併：只留拉 Bar」）
       原本這裡會依 f3.periods 畫一列期間鈕（本週／上週／…／近三月），
       而排行與法人的拉 Bar 又各自有一個 0＝「跟著上方期間走」——
       **同一頁兩套選時間的方式，互相抵觸**，使用者看不出現在到底在看哪一段。
       現在時間全部由每張圖自己的拉 Bar 決定，兩支拉 Bar 的下限也從 0 改成 1
       （0 已經沒有意義了）。日期範圍寫在各自的副標裡，資訊沒有消失。
       f3.periods 後端照樣產出，之後若要做「快速跳到本月／近三月」再接回來就好。 */
    let instDays = null;   // ★ D1：rankDays 已併進 rotBackBar（雙把手區間桿），不再是獨立的一支
    const DEFAULT_DAYS = 20;   // 約一個月的交易日；以前 0（跟著上方期間）的替代預設值
    const drawPeriod = () => {
      /* 2026-10-03：排行也走 whenNear —— 看得到時跟以前一樣當場畫；電腦版在別的子分頁（卡片藏著）就等切過來才畫 */
      whenNear($('#rankFlow'), () => drawRankDays(ROT.days));
      // 族群 × 法人在首屏下方：捲近了（或閒下來）才畫；已經在畫面裡就當場畫（見 whenNear）
      whenNear($('#instGroups'), () => drawInstDays(instDays ? instDays.days : DEFAULT_DAYS));
    };
    /* 圖四（Andy 2026-09-18：「族群資金排行需要跟資金輪動一樣以拉Bar 形式呈現，
       並且一樣的設計，也是可以選時間週期拉Bar 1-30 天」）。
       0 保留成「跟著上方期間走」，跟 I1 同一套語彙。
       比較基準是「再往前同樣長度的一段」，所以後端 share_daily 給 60 天（拉滿 30 天時剛好夠）。*/
    /* ★ 2026-09-21（Andy：「這兩張圖合併，共用同個篩選資訊 週期 分類等等」）。
       「共用週期」的實質不只是把兩排篩選併成一排，而是**排行也要吃「看哪一天」**：
       以前時鐘刷到「20 天前」、排行卻永遠結尾在最新一天，兩張圖並排看起來像同一段時間，
       其實差了 20 天 —— 那是最糟的一種誤導（看得懂但看錯）。
       資料撐得住：`share_daily` 有 60 天的逐日欄位，`rrg.points[].trail` 有 31 天，
       兩邊最後一天是同一天，所以**用日期字串對**（不要用索引減法，兩份資料長度不一樣）。 */
    const rotFrameDateAt = (f) => {
      const t = (((f3 && f3.rrg && f3.rrg.points) || [])[0] || {}).trail || [];
      if (!t.length) return null;
      const i = Math.max(0, Math.min(t.length - 1, t.length - 1 - Math.floor(f || 0)));
      return (t[i] || [])[0] || null;
    };
    const rotFrameDate = () => {
      const t = (((f3 && f3.rrg && f3.rrg.points) || [])[0] || {}).trail || [];
      if (!t.length) return null;
      // 和 renderRotClock 的 atFrame() 同一條公式：frame 允許小數，取 floor 才對得上大圈那一天
      const i = Math.max(0, Math.min(t.length - 1, t.length - 1 - Math.floor(rotFrame || 0)));
      return (t[i] || [])[0] || null;
    };
    const drawRankDays = (n) => {
      const src = f3 && f3.share_daily;
      if (!src || !src.dates || !src.dates.length) {
        return empty('rankFlow', '尚無逐日佔比資料');
      }
      const D2 = src.dates, N = D2.length;   // 不要叫 L —— 外層的 L 是連結工具（L.group/L.stock）
      /* 截止日＝時鐘大圈落在的那一天。對不到（例如那一天不在逐日佔比裡）就退回最新一天，
         並且在副標寫清楚 —— 兩張圖的日期看起來一樣其實不一樣，比少一個功能糟得多。*/
      /* ★ 2026-09-24（Andy：「旁邊的排行檢端改成 "幾月幾號~今天日期"」）：排行一律結尾在**最新一天**，
         長度＝足跡輪盤那支拉Bar 的「N 天前」。回放（▶）只動輪盤上的點，不動排行 ——
         排行回答的是「這 N 天錢往哪跑」，跟點正在回放到哪一天是兩件事。*/
      const end = N;                          // 1-based 的「不含」結尾
      const k = Math.min(n, end);
      const curFrom = end - k, prevFrom = Math.max(0, end - 2 * k), prevTo = curFrom;
      const avg = (arr, a, b) => { let s = 0, c = 0;
        for (let i = a; i < b; i++) { const v = (arr || [])[i]; if (v != null) { s += v; c++; } }
        return c ? s / c : null; };
      const sum = (arr, a, b) => { let s = null;
        for (let i = a; i < b; i++) { const v = (arr || [])[i]; if (v != null) s = (s || 0) + v; } return s; };
      // 期間報酬要用日漲跌**連乘**，不是相加 —— 相加在 20 天以上會明顯高估
      const compound = (arr, a, b) => { let f = 1, c = 0;
        for (let i = a; i < b; i++) { const v = (arr || [])[i]; if (v != null) { f *= 1 + v / 100; c++; } }
        return c ? (f - 1) * 100 : null; };
      let gs = src.groups.map(g => ({
        group_id: g.group_id, group_name: g.group_name, chain: g.chain,
        share: avg(g.share, curFrom, end),
        share_prev: prevTo > prevFrom ? avg(g.share, prevFrom, prevTo) : null,
        turnover: sum(g.turnover, curFrom, end),
        ret: compound(g.chg, curFrom, end),
      })).filter(g => g.share != null);
      gs.forEach(g => { g.share_chg = g.share_prev == null ? null : g.share - g.share_prev; });
      // 名次：這一段與上一段各自按佔比排一次，才算得出 rank_chg
      const rankOf = (key) => { const ord = gs.filter(g => g[key] != null).slice()
        .sort((a, b) => b[key] - a[key]); const m = {}; ord.forEach((g, i) => { m[g.group_id] = i + 1; }); return m; };
      const rc = rankOf('share'), rp = rankOf('share_prev');
      gs.forEach(g => { g.rank = rc[g.group_id] || null; g.rank_prev = rp[g.group_id] || null;
        g.rank_chg = (g.rank && g.rank_prev) ? g.rank_prev - g.rank : 0; });
      const from = D2[curFrom], to = D2[end - 1];
      /* ★ 2026-09-20：期間卡拿掉之後 #periodNote 不存在了，
         所以日期範圍與比較基準改寫進排行自己的副標 —— 使用者仍然看得到
         「現在這張圖是哪一段、跟誰比」，資訊沒有因為拿掉那張卡而消失。
         ★ 2026-09-21：再加一句「截止日是誰決定的」。合併之後兩張圖並排、共用一支
           「看哪一天」，副標必須讓人一眼看出排行看的就是同一天結尾的那一段；
           對不到截止日時要**明講**是最新一天，不可以讓它看起來跟著時鐘走。 */
      /* ★ 2026-09-24：副標只留「M/D ～ M/D」（Andy：補充文字拿掉）。
         即時模式時後面那個日期寫**今天**（排行本身仍是收盤資料，但使用者看的是「到今天為止」）。
         「和前一段相比」這句搬進 title（滑上去看得到），沒有刪掉。*/
      /* ★ 2026-10-06（Andy：「這類資訊一律拿掉」，DECISIONS #329）：排行副標（#rankSub）與輪盤標題後面（#rotSub）的「M/D ～ M/D」拿掉。
         看幾天由「N 天前」拉Bar 自己寫（回放時寫回放到哪一天），副標不再重複一次日期。
         兩個節點留著、畫面上是空的；區間寫在 data-range（機器讀數，給驗收比對「拉Bar 之後這一段真的換了」，畫面不顯示）。*/
      rankSubPaint = () => {
        const md = (s2) => { const m = String(s2 || '').match(/^\d{4}-(\d{2})-(\d{2})/); return m ? `${+m[1]}/${+m[2]}` : String(s2 || ''); };
        const today = (() => { try { return new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Taipei' }); } catch (e) { return to; } })();
        const rng = `${md(from)} ～ ${md(RLV.on ? today : to)}`;
        [$('#rankSub'), $('#rotSub')].forEach(el => { if (!el) return; el.textContent = ''; el.removeAttribute('title'); el.dataset.range = rng; });
      };
      rankSubPaint();
      renderRankFlow({ label: `最近 ${k} 天`, from, to, days: k,
        prev_from: prevTo > prevFrom ? D2[prevFrom] : null, groups: gs });
    };
    /* I1（Andy 2026-09-18：「族群 × 法人需要新增時間週期也是拉 Bar 式，0-30 天，
       且需要新增占比 % 單位」）。0 保留成「跟著上方期間走」，不然 0 天沒有意義。*/
    /* 圖八（Andy 2026-09-18「族群 × 法人一樣需要新增拉Bar +&- 播放功能」）：
       「最近 N 天」的長度不變，改成讓**截止日**往回挪 —— 這樣播放時看到的是
       「同樣長度的窗，一天一天往前滑」，而不是窗越拉越長。
       後端 inst_daily 已從 30 天拉到 120 天，回放才有東西可放。*/
    let instEnd = null;                 // 截止日索引（1-based）；null＝最新
    const drawInstDays = (n) => {
      const src = f3 && f3.inst_daily;
      if (!src || !src.dates || !src.dates.length) {
        return empty('instGroups', '尚無逐日法人資料');
      }
      const end = instEnd == null ? src.dates.length : Math.max(1, Math.min(src.dates.length, instEnd));
      const k = Math.min(n, end);
      const from = end - k;
      const sum = (arr) => { let s = null; for (let i = from; i < end; i++) {
        const v = (arr || [])[i]; if (v != null) s = (s || 0) + v; } return s; };
      const gs = src.groups.map(g => ({
        group_id: g.group_id, group_name: g.group_name,
        foreign: sum(g.foreign), trust: sum(g.trust), dealer: sum(g.dealer),
      })).map(g => ({ ...g, total: (g.foreign || 0) + (g.trust || 0) + (g.dealer || 0) }))
        .filter(g => g.foreign != null || g.trust != null || g.dealer != null);
      /* ★ 2026-09-24 說明精簡：副標只留「哪一段、幾天、單位」。
         ★ 2026-10-06（Andy：「這類資訊一律拿掉」，DECISIONS #329）：副標不再寫日期區間 —— 選到哪一段由下面的區間桿自己寫（#instDays .val），
         副標只留天數與單位。*/
      // data-base：renderInstPeriod 會在後面接「· 產業鏈」，基底記在這裡，重畫時才不會越接越長
      // data-range：機器讀數（驗收比對「拖區間桿之後這一段真的換了」），畫面不顯示
      { const md = (d) => String(d || '').slice(5);
        const se = $('#instSub'); se.textContent = se.dataset.base = `近 ${k} 日淨買超（張）`;
        se.dataset.range = `${md(src.dates[from])}～${md(src.dates[end - 1])}（${k} 日）`; }
      renderInstPeriod({ label: `最近 ${k} 天`, days: k, groups: gs });
    };
    /* 名次變化（bump）整張拿掉 —— Andy 2026-09-18 圖四：
       「右邊的名次變化刪掉，改成當族群資金排行點選長條圖時，會顯示對應股票，
         並且顯示在資金輪動上方」。那一格現在給輪動時鐘。
       名次資訊沒有消失：排行的 y 軸標籤仍然帶 `3↑` `2↓`，tooltip 也仍然寫名次。*/
    // ★ drawPeriod() 統一放在兩支拉 Bar 都建好之後才呼叫（它會讀 instDays / rankDays 的值）；
    //   在這裡先叫一次的話會先用「跟著期間」畫一張，再被拉 Bar 記住的值重畫，畫面會閃一下。

    // ---- 輪動階段：和幾天前比，用來判斷誰剛換階段
    // N2：兩張圖共用的完整族群名單（依成交值佔比排序），在畫圖之前就算好
    rotAllGroups = rotRows(rotRrgOf(f3), ROT_BOARD_WIN)
      .map(r => ({ gid: r.gid, name: r.name }));
    /* ★ 2026-09-23：對照表要在**畫任何一張圖之前**建好 —— 資金分流樹（桑基）下面那排下拉
       的第一層也讀 `rotGroupMeta`，而它有可能比 `wireRotFilter()` 早畫。
       沒先建的話第一層只會剩一個「全部」，而且不會自己好（那張圖不會再重畫一次）。*/
    rotFillMeta(f3);
    /* C4（Andy 2026-09-20：「族群資金排行、輪動時鐘，改用圖一這樣方式呈現，
       也可以篩選想要的股票」）—— 圖一指的是漲跌分佈那張卡的篩選列。
       這裡把同一套語彙搬過來，`rotFilter` 是排行與時鐘**共用**的那一份選擇。*/
    /* ★ 2026-09-23：第二個參數 `only` 拿掉了。它以前的意思是「這一幀只更新時鐘、
       不要重建下面那塊輪動階段看板」，而看板與「換階段的族群」那一排都已經移除，
       `renderRotation` 現在本來就只畫時鐘 —— 留著一個永遠沒有作用的參數，
       下一個人會以為關掉它就會多畫點什麼。*/
    const drawRot = (frame) => {
      /* ★ 2026-09-23：`board`（輪動階段四格）與 `cycle`（四段循環列）不再傳 ——
         那一整塊已經併進時鐘的四個象限卡（`quads`）。
         ★ 2026-09-23 追加：`move`（最近 5 個交易日換階段的族群）也拿掉了（Andy 指定），
           所以這裡只剩 `clock` 與 `quads`。*/
      renderRotation(rotRrgOf(f3), ROT_BOARD_WIN,
        { clock: 'rotClock', quads: true,
          pick: rotPickSet(), frame: frame || 0,
          /* 軌跡固定畫滿 30 天：拉Bar 是「看哪一天」，不是「畫多長」（A4 第 7 條）。
             span＝30 而後端只存 31 天，所以軌跡的起點永遠是最舊那一天 ——
             配上漸進式軌跡，刷到「前 30 天」就只剩起點一個點，往今天刷才一路長出來
             （Andy 2026-09-20：「只有經過才留下軌跡」）。*/
          // ★ 2026-09-24：腳印畫「N 天前 → 現在這一步」；回放時起點固定在 N 天前，所以長度＝N − 回放到的那一天
          span: Math.max(0, ROT.days - (frame || 0)), trail: ROT.trail || ROT.line, feet: ROT.trail, line: ROT.line, tmode: 'focus', expose: true });
      // 排行選了誰，時鐘就跟著只亮誰（圖四點長條的連動）
      if (rankSel) highlightClock(rankSel);
    };
    /* 時間軸刷動／播放：時鐘**立刻**跟著動（這是「絲滑」的來源），
       底下的輪動階段看板用 160ms debounce 補上 —— 它是整頁最貴的 DOM 重建，
       每 420ms 跟著重建一次會把補間動畫拖到掉幀。*/
    let rotBoardT = null;
    /* 只更新下面那塊輪動階段看板，**不要碰時鐘**。
       ★ 2026-09-20（E1 量出來的）：以前這裡是 `drawRot(rotFrame)`（連時鐘一起重畫）。
         播放時每 420ms 推進一天、160ms 後又整張重設一次 series，
         第二次 setOption 會**把還在跑的補間動畫從中途重新開始**（又是 420ms 到同一個目標），
         於是每一幀都沒跑完就被下一幀接手 —— 尾巴與大圈的脫節會一路累積。
         實測：播到第 5 天時「光電業」的尾巴尖端已經落後大圈 41px（大圈半徑只有 6.5px）。
         看板本來就不需要時鐘陪著重畫，分開之後脫節回到 3px 以內。*/
    /* 原本的 `drawBoard`。看板與「換階段的族群」那一排都拆掉之後，
       它只剩一件事：把展開中的象限面板換成新的那一天。
       ★ 去抖動**照舊留著**（不要順手刪）：面板一次要重建幾十個 `<li>`，
         播放是每 420ms 推進一天，跟著重建一樣會把時鐘的補間動畫拖到掉幀。*/
    const drawBoard = () => { renderStagePanel(); };
    /* ★ 2026-09-21：刷「看哪一天」時，排行也要跟著換截止日。
       但**不要每一幀都重畫** —— 播放是每 420ms 推進一天，排行是整張 notMerge 重畫
       （量測：1500px 下 60~90ms），跟著跑會把時鐘的補間動畫拖到掉幀，
       那就又回到 Andy 說的「段點段點式移動」。所以和輪動階段看板共用同一個 160ms 去抖動：
       手放開（或播放停下來）之後 160ms，排行一次補到對的那一段。*/
    /* ★ D1：排行「往回看幾天」＝區間桿兩個把手之間的距離（`spanBar` 的 `days`）。
       拉Bar 還沒建好時（第一次畫圖的那一瞬間）退回 DEFAULT_DAYS，行為和合併前一樣。*/
    const rankVal = () => ROT.days;
    /* ★ D1：`exitLive` 是合併之後才需要的參數。
       區間桿的**左把手**只改「這一段有多長」（排行往回看幾天），截止日沒有動 ——
       那件事和「即時」不衝突，不該把使用者剛按下的即時模式踢掉。
       只有右把手／＋ −／播放真的換了截止日時才退出即時。*/
    const rotSeek = (v, exitLive) => {
      /* ★ 拖時間軸（或按 ▶ 播放）就自動退出即時 —— 兩者互斥，和資金分流樹那顆鈕同一條規矩。
         即時是「接在最後一個收盤後面續算出來的那一點」，往回看某一天時它沒有意義。
         `false`＝不要在這裡再重畫一次，下一行本來就會畫。*/
      if (exitLive !== false && v > 0 && RLV.on) rlvOff(false);
      flowState.back = v; rotFrame = v;
      drawRot(v);
      clearTimeout(rotBoardT);
      rotBoardT = setTimeout(() => { drawBoard(); }, 160);
    };
    /* 篩選（產業鏈／前 10 大／個股／族群晶片）變了就重畫。
       放大視窗開著時它也要跟著重畫 —— 兩邊吃的是同一份 ROT 狀態，
       只更新其中一邊的話，使用者關掉放大就會看到「剛剛按的東西不見了」。*/
    /* ★ 2026-09-24 夜（審查 R2 #10：「只看前 10 大」點下去 912ms 才畫完）：輪盤先畫、先讓瀏覽器畫出一幀，
       排行／象限面板／放大視窗排在下一個工作 —— 總時間差不多，但點下去的回饋從 0.9 秒變成一幀。
       多次連點時只做最後一次（rotRedrawT）。*/
    let rotRedrawT = 0;
    rotRedraw = () => {
      drawRot(rotFrame);
      if (rotRedrawT) clearTimeout(rotRedrawT);
      requestAnimationFrame(() => { rotRedrawT = setTimeout(() => { rotRedrawT = 0; drawPeriod(); renderStagePanel(); if (rotZoomDraw) rotZoomDraw(); }, 0); });
    };
    /* 即時那一輪只要重畫「時鐘」（卡片＋放大視窗）。
       刻意**不叫 `rotRedraw`** —— 它連排行與期間卡一起重畫，那兩張和即時完全無關，
       每分鐘白重建一次只會讓畫面閃一下。*/
    rlvRedraw = () => { drawRot(rotFrame); renderStagePanel(); if (rotZoomDraw) rotZoomDraw(); { const rf = document.getElementById('rankFlow'); if (rf && rf._rfRedraw) rf._rfRedraw(); } };   // 2026-10-20：旁邊的族群資金排行吃同一份即時資料，一起重畫
    /* ★ 2026-10-30 輪盤模式切換：強弱輪動（價格）｜資金輪盤（成交值占比）。
       切換＝換掉餵給時鐘的那份 rrg（rotRrgOf），其餘（軌跡／腳印／回放／象限面板／今日時間軸／即時）都吃同一份 rrg，所以只要重畫。
       即時開著時要把舊模式算出來的 RLV.pt 清掉重算（兩種模式的座標意義不同，混著畫會錯）。 */
    const rotModeApply = () => {
      const money = ROT_MODE === 'money';
      const tt = $('#rotModeTitle'); if (tt) tt.textContent = money ? '資金輪盤' : '強弱輪動';
      const nt = $('#rotModeNote'); if (nt) nt.hidden = !money;
      $$('#rotModeSeg button').forEach(b => { const on = b.dataset.rm === ROT_MODE; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
      rotAllGroups = rotRows(rotRrgOf(f3), ROT_BOARD_WIN).map(r => ({ gid: r.gid, name: r.name }));
      RLV.pt = {}; RLV.tapeKey = ''; RLV.at = 0;
      drawRot(rotFrame); renderStagePanel();
      if (RLV.on) { RLV.busy = false; rlvTick(); }
    };
    (() => {
      const box = $('#rotModeSeg'); if (!box) return;
      ROT_MODE = 'price';                    // 每次進資金流向頁預設強弱輪動（不記模式）
      const has = !!(f3 && f3.money_rrg && (f3.money_rrg.points || []).length);
      if (!has) { box.innerHTML = ''; return; }
      box.innerHTML = `<span class="seg tiny" role="group" aria-label="輪盤看價格強弱還是看資金占比">${[['price', '強弱輪動', '族群股價相對大盤是變強還是變弱（價格）'], ['money', '資金輪盤', '族群成交值占比相對自己平常是升還是降（資金）']].map(([k, l, t]) =>
        `<button type="button" data-rm="${k}" class="${ROT_MODE === k ? 'on' : ''}" aria-pressed="${ROT_MODE === k}" title="${t}">${l}</button>`).join('')}</span>`;
      $$('button', box).forEach(b => b.onclick = () => { if (ROT_MODE === b.dataset.rm) return; ROT_MODE = b.dataset.rm; rotModeApply(); });
    })();
    /* 放大視窗關掉時把卡片補回來：天數（rotFrame）與篩選都是在放大視窗裡改的，
       卡片那張圖在那段期間刻意沒有跟著重畫（每 420ms 重畫兩張會掉幀）。*/
    rotSyncCard = () => {
      if (rotBackBar) { try { rotBackBar.set(ROT.days); if (rotFrame > 0) rotBackBar.seek(rotFrame); } catch (e) { /* 忽略 */ } }
      flowState.back = rotFrame;
      $$('.rot-trail').forEach(x => { x.checked = ROT.trail; });
      $$('.rot-line').forEach(x => { x.checked = ROT.line; });
      wireRotFilter(); drawRot(rotFrame); drawPeriod();
    };
    wireRotFilter(f3);
    /* ★ 2026-09-21（Andy：「下方這段也移除」，指的是圖下方那一整段
       「圓心＝跟大盤走得一模一樣…」的長說明）。
       `#rotCenterNote` 是**常駐**的，622 個字，量起來在 1440px 佔掉 225px、
       800px 206px、390px **469px**（手機上比半個螢幕還長），
       而它講的每一件事「怎麼看 ?」那顆鈕裡都有（或已經補進去了）。
       他要拿掉的是「一直佔著版面的那一段」，不是說明本身 ——
       所以整段刪掉、說明留在按鈕後面，需要的人自己展開。*/
    /* ★ 2026-09-26（Andy：「放大功能取消」）：輪盤欄右上角的「⤢ 放大」（#rotZoomBtn）與它開的放大視窗（openRotZoom）拿掉。
       改前：這裡把那顆鈕接到 openRotZoom()（openZoom 裡再畫一份輪盤＋拉Bar＋即時鈕）。
       改後：沒有入口；卡片上的輪盤、篩選、時間軸、即時鈕就是全部。rotZoomBar／rotZoomDraw 永遠是 null（見宣告處）。*/
    /* F2（Andy 2026-09-18：「右上角的 5 10 20 天改成拉 Bar」）→ N4（2026-09-19）拉到 30 天
       → **A4（2026-09-20）第 1、3、5、7 條，四件事都在這一支拉Bar 上**：

       · 第 1 條「新增 ＋ / −」與第 5 條「新增播放功能」：改用 `playBar`（它就是
         rangeBar ＋ − ＋ ▶ 三顆鈕），所以不用為了這張圖另外長一套按鈕。
         `dir: -1` 是這次替 playBar 加的：值＝「幾天前」，所以播放要**由大往小**跑，
         時間才是往前走的。
       · 第 3 條「前一天 ～ 前三十天」：min 5 → **1**。
       · 第 7 條「大圈要落在那一天，而且是慢慢移過去」：這支的值現在同時是
         `frame`（看哪一天）—— 拉Bar 從「軌跡畫多長」變成「時間軸刷到哪一天」。
         軌跡長度改由 ROT_SPAN 固定成 30 天，所以整條路一直在，大圈沿著它走。
         平滑移動靠 renderRotClock 的 merge ＋ animationDurationUpdate，不是這裡。

       ★ 2026-09-21 起這支**只管「看哪一天」**；輪動階段看板的比較窗長
         已拆成獨立的 ROT_BOARD_WIN（固定 5 天）。舊註解留著當紀錄：
         兩件事的方向一致（都是「把時間往回拉 N 天」），所以共用同一個值不會打架：
         時鐘回答「N 天前大家在哪」，看板回答「這 N 天誰換了階段」。*/
    /* ★ 2026-09-20：frame 820 → ROT_ANIM_MS（420），和時鐘的補間時間**相等**。
       以前補間 620ms、每 820ms 才推進一天 → 每天走完站著不動 200ms，
       那就是 Andy 說的「段點段點式移動」。相等之後首尾相接、等速。*/
    /* ★ group: 'rot.back' —— 卡片這支和放大視窗那支 `#rotZoomBack` 控制的是**同一個值**，
       所以歸成同一組：一次只准一支在播，按 ⏸ 兩支一起停（2026-09-21 的「暫停停不下來」）。*/
    /* ★ D1（2026-09-23）：`playBar('rotBack')` ＋ `rangeBar('rankDays')` 兩條合併成
       一條雙把手的 `spanBar`（做法與代價寫在 spanBar 的檔頭註解）。
       容器沿用 `#rotBack` 是刻意的：`rlvMountBtn()`（「即時」鈕與狀態列）掛的就是這個容器，
       換 id 等於同時改兩支程式、卻沒有換到任何好處。
       `onChange` 一次收到兩個值：`to`＝截止日是幾天前（餵 `rotSeek` → 時鐘大圈 ＋ 排行截止日），
       `days`＝這一段有幾個交易日（`rankVal()` 會讀回去餵排行）。*/
    /* ★ 2026-09-24：雙把手區間桿（spanBar）→ 單一拉Bar「N 天前」（dayBar，理由寫在它的檔頭）。
       容器仍然是 `#rotBack`：「即時」鈕（rlvMountBtn）掛的就是它。*/
    rotBackBar = dayBar('rotBack', { min: 1, max: 30, value: ROT.days, key: 'tw.rot.days', step: ROT_ANIM_MS, group: 'rot.back',
      dateOf: (f) => { const d = rotFrameDateAt(f); const m = String(d || '').match(/^\d{4}-(\d{2})-(\d{2})/); return m ? `${+m[1]}/${+m[2]}` : ''; },
      onDays: (n) => {
        ROT.days = n; rotFrame = 0; flowState.back = 0;
        drawRot(0);
        clearTimeout(rotBoardT);
        rotBoardT = setTimeout(() => { drawBoard(); drawRankDays(ROT.days); }, 160);
      },
      onFrame: (f) => rotSeek(f) });
    rotFrame = 0;
    flowState.back = 0;
    /* 「即時」鈕要等 playBar 建好才掛得上去（playBar 會把 `#rotBack` 的 innerHTML 換掉）。
       換主題／換頁回來時這裡會再跑一次，`rlvMountBtn()` 內部會把「亮起來」的樣子補回去。*/
    rlvMountBtn();
    wireRotTrailToggle(() => drawRot(rotFrame));
    /* 2026-10-03：第一次畫輪盤改走 whenNear（看得到＝當場畫，跟以前一樣；電腦版從別的子分頁進資金流向時等切過來才畫）。
       之後所有重畫（篩選、拉 Bar、即時）照舊直接 drawRot —— 那些都是使用者在這張卡上操作才會發生。 */
    whenNear($('#rotClock'), () => drawRot(rotFrame));
    /* ★ 2026-09-25 效能（perf-2）：輪盤畫完先讓瀏覽器畫一幀、喘口氣，再畫排行與下面那幾張。
       首次開資金流向時輪盤＋排行在同一個任務裡（實測 722ms，4 倍降速 2.3 秒），這段整頁點不動。
       跟總覽「熱力圖畫完讓一幀再畫輪盤」同一個做法；總工作量不變，只是拆成兩段。*/
    await yieldFrame();

    // I1 的拉 Bar 要在 drawPeriod 之前建好（drawPeriod 會讀它的值）
    // ★ 2026-09-20：min 0 → 1、預設 20。0 以前代表「跟著上方期間走」，
    //   期間卡拿掉之後那個值沒有意義了，留著只會讓人拉到一個什麼都不會發生的位置。
    /* ★ 2026-10-04（Andy：「最近 N 天」與「截止 日期」兩條合併成一條）：一條雙把手的日期區間桿
       （dateRangeBar，理由寫在它的檔頭）。左把手＝起日、右把手＝截止日；軸是 inst_daily 的全部交易日。
       localStorage：tw.inst.days＝期間幾天（沿用舊鍵，舊值照樣有效）、tw.inst.to＝截止日是幾個交易日前。
       舊的 tw.inst.end（1-based 索引）口徑不同，不再讀。 */
    {
      const idl = (f3 && f3.inst_daily && f3.inst_daily.dates) || [];
      if (idl.length) {
        instDays = dateRangeBar('instDays', { dates: idl, span: DEFAULT_DAYS, keySpan: 'tw.inst.days', keyTo: 'tw.inst.to',
          onChange: (a, b) => { instEnd = b + 1; drawInstDays(b - a + 1); } });
        if (instDays) instEnd = instDays.to + 1;
      }
    }
    /* ★ D1（2026-09-23）：排行的「最近 N 天」拉Bar（`#rankDays`）已經併進上面那條區間桿的
       左把手，這裡不再單獨建一支。`drawPeriod()` 仍然要叫一次，把排行畫出來。*/
    drawPeriod();

    /* 圖六：改吃獨立檔 sankey_daily（60 天），配一支「看哪一天」的拉 Bar。
       這份檔案只有這一頁會載，所以在這裡才 load。
       ★ 2026-09-20 上午：播放鈕拿掉（rangeBar）。
       ★ 2026-09-20 下午（Andy：「並且需要具備播放功能」）：**加回來**（playBar）。
         方向和輪動時鐘相反：這支的值是「第幾個交易日」，由小到大就是時間往前走，
         所以用 playBar 的預設方向（dir = +1），不要抄時鐘那支的 dir:-1。
         間隔 650ms 是量出來的：一次 renderSankey 是整張 notMerge 重畫
         （5 條鏈 ＋ 18 個族群 ＋ 54 個葉子），在 1500px 上約 90~140ms，
         留三倍以上的餘裕才不會播到一半卡住。
       ⚠ 這一頁其餘三支拉Bar（排行、族群×法人、法人截止日）**維持沒有播放鈕**，
         那是 2026-09-20 上午拍板要移除的，不要順手一起加回去。*/
    /* 2026-10-03：資金分流樹整張（載入 sankey_daily＋畫＋拉 Bar）走 whenNear：電腦版在別的子分頁時不載也不畫 */
    whenNear($('#flowSankeyCard'), () => load('sankey_daily', { fallback: { dates: [], groups: [], leaves: {} } }).then(sd => {
      const n = (sd && sd.dates && sd.dates.length) || 0;
      renderSankey(sd, n ? n - 1 : 0);
      let skBar = null;
      if (n > 1) {
        skBar = playBar('sankeyDays', { min: 0, max: n - 1, value: n - 1, key: 'tw.sankey.day',
          /* ★ 2026-10-09（手機監督：360 寬「1 天前 2026-10-05」把 ▶ 擠出畫面一半）：手機（html.m4）日期只寫「10-05」，
             旁邊的「N 天前」補足是哪一天；「看哪一天」標籤在手機由 mobile4.css 收起。桌機照舊寫完整日期。*/
          frame: 650, label: '看哪一天', fmt: (v) => (v >= n - 1 ? '最新'
            : (document.documentElement.classList.contains('m4') ? String(sd.dates[v] || '').slice(5) : sd.dates[v])),
          ago: (v) => (v >= n - 1 ? '' : (n - 1 - v) + ' 天前'),   // 2026-10-08 補天數（交易日）；最新那天 .val 已寫「最新」，這格留空收掉
          /* 拖時間軸＝「我要看過去某一天」，和「即時」是互斥的兩件事。
             不退出的話拉Bar 看起來完全沒作用（畫面還是盤中那一張），像壞掉。*/
          /* ★ 2026-10-07 晚（Andy：「播放時右邊清單反灰不作動，等到播放結束才會更新」）：右欄排名表以前只在
             renderSankey() 的最尾端才重畫 —— 前面那一大段（樹的資料模型、flowtopo 換日補間、成分股面板）任何一步丟例外，
             這一天右欄就停在上一天，畫布卻還在動，看起來就是「右欄不動、播完才更新」。現在換日先把右欄排名畫到這一天，
             樹另外包 try：樹出錯也不准拖住右欄。*/
          onChange: (v) => {
            if (SKL.on) sklOff(false);
            const rk = $('#sankeyRank'), pn = $('#sankeyPanel');
            if (rk && !rk.hidden && !(pn && !pn.hidden)) { try { sankeyRankDraw(rk, sd, v, sankeyPickGroup); } catch (e) { console.warn(e); } }
            try { renderSankey(sd, v, sankeySel); } catch (e) { console.warn('資金分流樹換日失敗', e); renderSankeyRank(); }
          } });
      }
      /* ★ 2026-10-07 晚（播放真實條件1007）：拉Bar 會從 localStorage 讀回上次停的那一天（tw.sankey.day），
         上面那行 renderSankey 卻一律畫最新一天 —— 背景更新重畫整頁、或暫停在中間後重新整理，
         拉Bar 寫 07-29、樹與右欄卻是 10-06。樹一律跟拉Bar 同一天。*/
      if (skBar && skBar.value !== n - 1) renderSankey(sd, skBar.value);
      // ★「即時」鈕掛在同一列（Andy：「在紅框那排」）。playBar 會換掉整個容器的
      //   innerHTML，所以一定要等它建完才 append。
      sklMountBtn();
    }));
    /* ★ 2026-09-20（Andy：「圖四五 將時間週期以及族群佔比河流圖移除」）：
       「族群佔比河流」整塊（圖表 ＋ 它的『最近 N 天』時間週期拉Bar ＋ 截止日回放）
       已從 index.html 與這裡一起移除。河流圖回答的問題（這 60 天主流換過幾次）
       和「資金集中度」高度重疊，而集中度那張還多了均線與逐日鑽取。
       `renderRiver` / `sliceShare` 也一併刪掉 —— 留著沒有人呼叫的函式只會讓下一個人以為還在用。*/
    const drawConc = () => renderConc(conc, flowState.concTop);
    whenNear($('#conc'), drawConc);               // 首屏下方：捲近了（或閒下來）才畫
    $$('#concSeg button').forEach(b => b.onclick = () => {
      $$('#concSeg button').forEach(x => x.classList.toggle('on', x === b)); flowState.concTop = +b.dataset.v; drawConc();
        // 側欄開著就跟著換成新的 N（不然標題寫前 10 大、上面卻選了前 5 大）
        { const sd = $('#concSide'); if (sd && !sd.hidden && concDay.last) concDay(concDay.last); }
    });
    // 資金流向頁的六張圖不加滾輪縮放（Andy 09-13）；圖本身已經用足卡片寬度
  }

  /* 量一批字在畫面上實際有多寬（取最寬的那一個）。
     ECharts 的軸標籤是畫在 canvas 上的，DOM 上量不到，所以自己用 canvas 的 measureText，
     字型跟 chart() 給的 textStyle 一致 —— 不一致的話量出來的數字沒有意義。*/
  let _measCtx = null;
  function textW(list, fs, family) {
    try {
      if (!_measCtx) _measCtx = document.createElement('canvas').getContext('2d');
      /* family：量的字要跟畫的字同一族。長條的數值標籤是等寬字（MONO_FF），用黑體量會量窄，
         負值標籤留的位置就不夠，數字貼到族群名上（R3：「HBM 高頻寬記憶體-3.3%」）。*/
      _measCtx.font = `${fs}px ${family || '"Noto Sans TC", "JetBrains Mono", sans-serif'}`;
      return (list || []).reduce((m, t) => Math.max(m, _measCtx.measureText(String(t)).width), 0);
    } catch (e) { return 0; }                    // 量不到就讓呼叫端用自己的下限
  }

  // ---- 族群資金排行：這段期間誰的成交值佔比長大、誰縮小
  /* ★ 2026-10-20（Andy：「圖四族群資金排行沒有與旁邊的資金輪盤同步即時，資料對不上」）：
     原因：輪盤「即時」吃 RLV（成分股即時報價續算），排行卻永遠吃盤後的 p.groups，按了即時只有輪盤在動。
     修法：RLV 開著且有即時資料時，排行用同一份 RLV.pt 重算 —— 期間照輪盤（「看哪一天」到今天），今天這一刻併進去：
       成交值 ＝ 盤後期間成交值 ＋ 今天即時估算（pt.to）；佔比 ＝ 有即時的族群之間重新分配（總和不變，沒即時的族群不動）；
       佔比變化 ＝ 新佔比 − 上一段佔比；期間報酬 ＝ 盤後期間報酬與今天即時報酬（pt.ret，輪盤同一個數）連乘。*/
  function rankLive(gs) {
    if (!(RLV.on && !RLV.err && Object.keys(RLV.pt).length)) return null;
    const cov = gs.filter(g => RLV.pt[g.group_id] && g.turnover > 0);
    if (!cov.length) return null;
    const sh0 = cov.reduce((a, g) => a + (g.share || 0), 0);
    const to1 = {}; let tot1 = 0;
    cov.forEach(g => { to1[g.group_id] = g.turnover + RLV.pt[g.group_id].to; tot1 += to1[g.group_id]; });
    return gs.map(g => { const v = RLV.pt[g.group_id];
      if (!v || !(to1[g.group_id] > 0)) return g;
      const share = to1[g.group_id] / tot1 * sh0;
      return Object.assign({}, g, { turnover: to1[g.group_id], share, share_chg: g.share_prev != null ? share - g.share_prev : g.share_chg,
        ret: ((1 + (g.ret || 0) / 100) * (1 + v.ret) - 1) * 100, lv: v.ret * 100 }); });   // g.ret 是百分數，pt.ret 是小數
  }
  function renderRankFlow(p) {
    const gsLive = rankLive(p.groups || []);
    const rfEl0 = document.getElementById('rankFlow'); if (rfEl0) rfEl0.dataset.live = gsLive ? '1' : '';
    let gs = (gsLive || p.groups || []).filter(g => g.share_chg != null);
    /* C4：排行與輪動時鐘吃**同一份**篩選（rotPickSet）。
       篩到一個都不剩就當作沒篩 —— 空白的圖比「全部」更沒用，
       而且使用者八成是勾到一個今天沒進排行的族群。*/
    const pk = rotPickSet();
    if (pk.size) {
      const sub = gs.filter(g => pk.has(g.group_id));
      if (sub.length) gs = sub;
    }
    /* ★ 2026-09-21：截止日跟著「看哪一天」之後，多了一種空狀態 ——
       截止日往回拉太多、又要看很多天時，它前面就沒有「同樣長度的上一段」可以比了
       （逐日佔比只存 60 天）。文案要指名是哪兩顆旋鈕造成的，不然使用者只會以為圖壞了。*/
    if (!gs.length) return empty('rankFlow', p.prev_from ? '這個期間沒有可比的族群'
      : '這段期間沒有可比較的前一段');
    const up = gs.slice().sort((a, b) => b.share_chg - a.share_chg).slice(0, 9);
    const down = gs.slice().sort((a, b) => a.share_chg - b.share_chg).slice(0, 6).reverse();
    const rows = up.concat(down.filter(d => !up.some(u => u.group_id === d.group_id)));
    rows.sort((a, b) => a.share_chg - b.share_chg);      // 由下往上＝由小到大，最會吸金的在最上面
    const label = (g) => {
      const arrow = g.rank_chg > 0 ? ` ${g.rank_chg}↑` : g.rank_chg < 0 ? ` ${-g.rank_chg}↓` : '';
      return `${g.group_name}${arrow}`;
    };
    /* ★ F3（Andy 2026-09-20：「圖二的版面配比需要 2:1，族群資金排行改成在右邊」）。
       這張圖從「半個版面」變成「三分之一個版面」，左右兩塊留白就得跟著縮 ——
       原本左 132 右 96 共吃掉 228px，1101px 的畫面上這一欄只有 ~300px，
       長條會只剩 70px，族群名也會被容器裁掉。
       所以依**量到的容器寬度**分三級：字級、右邊留白跟著縮，
       最窄的時候右邊那串只留佔比變化（期間報酬讓位給族群名，tooltip 裡還看得到）。*/
    const rfw = (document.getElementById('rankFlow') || {}).clientWidth || 600;
    const narrow = rfw < 380, mid = rfw < 470;
    /* ★ 2026-09-24 夜（Andy：「族群資金排行版面太窄、長條區要夠長、族群名與數字不擠」）：
       欄寬 < 560px（桌機兩欄時的常態）長條末端只寫佔比變化，期間報酬留在提示框 ——
       兩個數字並排要吃掉左右各 ~90px，長條只剩 100px 出頭，看起來全擠在一起。*/
    const lean = rfw < 560;
    const GR = narrow || lean ? 58 : 96;
    // 2026-09-24：窄欄 11.5 → 12（全站 12px 下限；softenOption 也會把長條圖類別軸補到 12，這裡的留白要用同一個字級量）
    const FS = narrow ? 12 : 12.5;
    /* 左留白**量出來**，不要寫死：族群名長度差很多（「金融」2 個字 vs
       「連接器 / 高速傳輸 3↑」13 個字），而且畫出來是誰會隨著天數換人。
       2026-09-20 第一版寫死 104px，換一個期間就被「連接器 / 高速傳輸 3↑」凸出容器 9px ——
       那不是「這個名字太長」，是「留白不該是常數」。
       下限是為了讓短名字的時候長條不要貼著卡片邊；上限鎖在欄寬的一半，
       不然窄欄位會被名字整個吃掉、長條沒有地方畫。*/
    const GL = Math.max(narrow ? 96 : mid ? 108 : 124,
      // 2026-09-24 夜：上限 50% → 42%（長條區要夠長；放不下的名字照舊截斷加…，全名在提示框）
      Math.min(Math.round(rfw * (lean ? 0.42 : 0.5)), Math.ceil(textW(rows.map(label), FS)) + 12));
    /* ★ 2026-09-21：留白有上限（欄寬的一半，否則長條沒地方畫），所以**名字仍然可能放不下**。
       實測：1280px 合併版面下右欄只剩 ~330px，「NOR Flash 利基記憶體 1↓」凸出容器 4px。
       上面那段註解說「留白不該是常數」是對的，但它沒處理「量出來也還是不夠」這種情形。
       所以這裡再補一層：量到放不下就**截斷加省略號**，完整名稱 tooltip 裡還在。
       截斷而不是縮字級 —— 字級已經有 11px 的下限（手機可讀性），不能再往下壓。*/
    const LBUD = GL - 12;
    const fit = (t) => {
      if (textW([t], FS) <= LBUD) return t;
      let lo = 1, hi = t.length;
      while (lo < hi) { const m = (lo + hi + 1) >> 1;
        if (textW([t.slice(0, m) + '…'], FS) <= LBUD) lo = m; else hi = m - 1; }
      return t.slice(0, lo) + '…';
    };
    /* ★ 2026-09-24（Andy：長條圖一律照「全市場族群漲幅」那張的風格 —— 數值貼在長條末端外側，正值在右、負值在左）：
       以前這張的數字一律寫在右邊，負值那幾根的數字其實是貼在零軸旁邊、不在長條的末端。
       改成負值寫在左端外側之後，左邊要有地方放字 —— 左留白是族群名的，不能拿來用，
       所以把 x 軸的下限往左多撐出「最寬那個負值標籤」的寬度（量出來的，不是估的）。*/
    const lblOf = (g) => { const v = `${g.share_chg > 0 ? '+' : ''}${g.share_chg.toFixed(2)}`; return narrow || lean ? v : `${v}　${fmt.pct(g.ret, 1)}`; };
    const negs = rows.filter(g => g.share_chg < 0);
    const vMin = Math.min(0, ...rows.map(g => g.share_chg)), vMax = Math.max(0, ...rows.map(g => g.share_chg));
    const plotW = Math.max(60, rfw - GL - GR);
    const needL = negs.length ? Math.ceil(textW(negs.map(lblOf), 12, MONO_FF)) + 8 : 0;
    const span0 = (vMax - vMin) || 1;
    const xMin = negs.length ? +(vMin - needL * span0 / Math.max(30, plotW - needL)).toFixed(3) : null;
    const c = chart('rankFlow', {
      /* 今日時間軸播放／回放中不做更新動畫（Andy 10-30 截圖：「矽晶圓 6↑」那一列兩組數字疊在一起）：
         每一格排名都會重排，ECharts 的更新動畫讓兩根長條在換位途中經過同一個 y，兩組標籤短暫疊在一起；直接到位就不會交叉。 */
      ...((window.Tape && (Tape.playing || Tape.pinned())) ? { animationDurationUpdate: 0 } : {}),
      tooltip: {
        ...tip, trigger: 'item', formatter: (q) => { const g = rows[q.dataIndex];
          return `<b>${g.group_name}</b><br>成交值佔比 ${fmt.n(g.share, 2)}%（上一段 ${g.share_prev != null ? fmt.n(g.share_prev, 2) + '%' : '—'}）`
            + `<br>變化 <span style="color:${upDown(g.share_chg)}">${g.share_chg > 0 ? '+' : ''}${fmt.n(g.share_chg, 2)} pp</span>`
            + `<br>名次 ${g.rank_prev != null ? g.rank_prev + ' → ' : ''}${g.rank}`
            + `<br>期間報酬 <span style="color:${upDown(g.ret)}">${fmt.pct(g.ret, 1)}</span>`
            + `<br>成交值 ${fmt.yi(g.turnover)}`; },
      },
      // bottom 30→38、nameGap 24→22：原本「佔比變化 (pp)」整行掉出容器下緣 6px ；2026-10-27 再加：bottom 38→44、nameGap 22→28（800px 時軸上「-1」與軸名交疊 7px²）
      grid: { left: GL, right: GR, top: 12, bottom: 44 },
      xAxis: { ...axisStyle, name: gsLive ? '佔比變化 (pp)・即時' : '佔比變化 (pp)', nameLocation: 'middle', nameGap: 28, nameTextStyle: { color: CH.ink3, fontSize: 12 },
        ...(xMin != null ? { min: xMin } : {}),
        // 2026-09-24 夜：上限貼著最大值（不再湊到整數 1），最長那根長條直接頂到右邊數字欄 —— 長條區多出 15～20%
        ...(vMax > 0 ? { max: +(vMax * 1.03).toFixed(3) } : {}),
        /* 刻度只寫資料範圍內的（左邊為了放負值標籤撐出去的那一段不寫字），並收到約 4 格 ——
           改前 1440px 讀起來是「-2-1.5-1-0.5 0 0.5 1」擠成一串（量起來沒疊到，但字距不到 2px）。*/
        splitNumber: 4,
        // showMaxLabel:false —— 上限現在是「最大值 × 1.03」這種不整齊的數，寫出來會和 0.5 擠成「0.5 0.82」
        axisLabel: { color: CH.ink3, hideOverlap: true, showMaxLabel: vMax > 0 ? false : null, formatter: (v) => (xMin != null && v < vMin - 1e-9) ? '' : (Math.abs(v) < 1e-9 ? '0' : +(+v).toFixed(2)) } },
      yAxis: { ...axisStyle, type: 'category', data: rows.map(g => fit(label(g))), axisLabel: { color: CH.ink2, fontSize: FS } },
      series: [{
        type: 'bar', barWidth: 15,
        // 圓角交給 softenOption（全站統一成膠囊形）；這裡只管顏色與「數字寫在哪一端」
        // 2026-10-19 多圖連動：資料項由 rfData 產（選取的那根全亮＋外框、其他變淡），重畫時沿用 rankSel
        data: rfData(rows, rows.some(g => g.group_id === rankSel) ? rankSel : null),
        label: { show: true, color: CH.ink2, fontSize: 12, fontFamily: NUM_FONT,
          // 窄欄位只寫佔比變化（這張圖回答的就是「誰把錢吸走了」）；期間報酬在 tooltip 裡還在
          formatter: (q) => lblOf(rows[q.dataIndex]) },
        markLine: { silent: true, symbol: 'none', lineStyle: { color: hexA(CH.ink3, .6) }, data: [{ xAxis: 0 }], label: { show: false } },
      }],
    });
    /* 2026-09-18（Andy 圖四）：「當族群資金排行點選長條圖時，會顯示對應股票，
       並且顯示在資金輪動上方，也可變成另類篩選」。
       所以點長條**不跳頁**：① 在排行卡下方原地展開成分股（重用 heatPanel）
       ② 同時把旁邊的輪動時鐘只亮這個族群、其餘壓暗 —— 兩張圖現在並排，一眼對得起來。
       再點同一根就取消（回到全亮）。*/
    { const el = document.getElementById('rankFlow'); if (el) { el._rfRows = rows; el._rfFocus = rows.some(g => g.group_id === rankSel) ? rankSel : null; } }
    if (c) c.off('click').on('click', q => {
      const gid = q.data && q.data.gid; if (!gid) return;
      if (linkTap('rf:' + gid)) return;                        // 觸控同一下補發的第二個 click 不算（不然「選取→立刻取消」）
      const g = rows.find(x => x.group_id === gid) || {};
      tvPick(gid);                                              // 即時／今日時間軸開著：開「今日走勢驗證」小面板
      twT('rank_bar', g.group_name || gid);                    // 2026-10-05 埋點：右側排行被點的族群
      if (twGrpBlock(gid, g.group_name)) return;
      /* ★ 2026-09-21：這裡展開的清單改成兩階段共用的那一支（drillOpen）——
         以前是 heatPanel，點下去只能連到個股頁；現在同一份清單還可以把個股畫到圖上。
         面板就在圖正下方，所以一樣不自己捲動（heatPanel 的 scroll:false 是同一個理由）。*/
      /* ★ 2026-10-19 多圖連動（style_guide 十八節：第一下＝選取、第二下才進下一層）：
         改前：第一下就開成分股面板 —— 但面板開在這張排行的位置上（側欄共用一格），一開就把長條蓋住，
         「兩張圖同一個族群一起亮」根本看不到。改後：第一下＝鎖定（輪盤與長條同一個族群亮、其他變淡）；
         再點同一根＝開面板；面板開著時點別根＝直接換過去（照舊）；面板開著再點同一根＝收起（照舊）。*/
      const step = rotLinkStep(gid);
      if (step === 'close') { rankSel = null; drillClose(); highlightClock(null); return; }
      if (step === 'lock') { rankSel = gid; highlightClock(gid); return; }
      /* ★ 2026-10-12 Andy 註冊會員權限表第 3 點：「右手邊長條圖…限制點擊5次」→ 點開一根算一次（再點同一根收起不算，上一行已經 return）；
         用完：不展開、不跳視窗，長條圖反灰＋旁邊小字由 quota.js 畫（features.js flow.rank.click）。*/
      if (window.TwQuota && window.TwQuota.use && !window.TwQuota.use('flow.rank.click', $('#rankFlow'))) return;
      rankSel = gid;
      /* ★ 2026-09-21：時鐘只畫前 16 個族群（成交值佔比），而這張排行是依**佔比變化**排的 ——
         變化最大的那一個未必在時鐘上。以前碰到這種情形會把 16 個全部壓暗（整張圖灰掉），
         現在 highlightClock 會回 false、不動時鐘，改成在面板的說明裡**明講一句**，
         不要讓使用者以為自己點壞了。*/
      const onClock = highlightClock(gid);
      drillOpen(gid, g.group_name,
        `佔比 ${fmt.n(g.share, 2)}%　·　變化 ${g.share_chg > 0 ? '+' : ''}${fmt.n(g.share_chg, 2)} pp　·　期間報酬 ${fmt.pct(g.ret, 1)}`
        + (onClock ? '' : '　·　不在輪盤前 16 名'),
        'rankPanel');
    });
    lastRankRows = rows;
    /* ★ 2026-10-19 多圖連動（Andy：「同個資訊多張圖表，都需要有像是 ETF 月配那樣的連動效果」，style_guide 十八節）：
       以前只有「點長條 → 輪盤只亮這個族群」單向一種。現在：
         · 滑過長條 → 輪盤那顆點變焦點、長條這邊其他根變淡（滑出回到鎖定的那一個，沒鎖就全亮）
         · 滑過／點輪盤上的族群點 → 這邊那一根同步亮（highlightClock 會叫 rfPaint，兩邊同一個焦點）
         · 點長條空白處 → 取消鎖定（跟再點同一根一樣走 drillClose）
       ⚠ 不可以 zr.off('click')（不帶函式會連 ECharts 自己的 click 一起拔掉），只拔自己上次掛的那一支。*/
    if (c) {
      c.off('mouseover'); c.off('globalout');
      c.on('mouseover', (q) => { const gid = q.data && q.data.gid; if (gid) highlightClock(gid); });
      const back = () => { const ck = document.getElementById('rotClock'); highlightClock((ck && ck._numSel) || rankSel); };
      c.on('mouseout', back); c.on('globalout', back);
      try {
        const zr = c.getZr();
        if (zr._rfBlank) zr.off('click', zr._rfBlank);
        zr._rfBlank = (ev) => { if (!ev.target && rankSel && !linkTap('rf:blank')) drillClose(); };
        zr.on('click', zr._rfBlank);
      } catch (e) { /* zrender 換版本時最多就是沒有點空白取消 */ }
    }
    /* 欄寬變了一定要**重畫**，不能只 resize：grid 的 left/right 是像素值，
       `chart()` 掛的 ResizeObserver 只會呼叫 resize()，留白仍然是舊的那一組，
       於是把瀏覽器縮窄之後長條只剩一點點、族群名被裁掉 —— 這就是 C2「換一台電腦
       版面就跑掉」在這張圖上的樣子。所以這裡自己盯寬度（120ms 去抖動）。*/
    {
      const el = document.getElementById('rankFlow');
      if (el) {
        el._rfRedraw = () => renderRankFlow(p);
        if (!el.dataset.rfRo && window.ResizeObserver) {
          el.dataset.rfRo = '1';
          let t = null, lastW = el.clientWidth;
          new ResizeObserver(() => {
            if (Math.abs(el.clientWidth - lastW) < 8) return;
            lastW = el.clientWidth;
            clearTimeout(t);
            t = setTimeout(() => { const f = el._rfRedraw; if (f && el.isConnected) f(); }, 120);
          }).observe(el);
        }
      }
    }
    /* ★ 2026-09-21：排行卡下方那一排族群晶片也搬到 `.rotfilter[data-rf="rank"]` 裡
       （產業鏈 seg 的正下方），所以這裡不再插一排 —— 見 wireRotFilter()。*/
  }

  /* ★ 2026-09-26：輪動時鐘的放大視窗（openRotZoom，2026-09-18 起）整支移除 —— Andy：「放大功能取消」。
     它的入口只有資金流向頁輪盤欄右上角那顆 #rotZoomBtn，鈕拿掉之後這支就沒有人叫得到了。
     共用的 openZoom() 不動（資金熱力圖、題材熱力、法人、河流圖等其他卡的放大還在用）。*/

  /* N2（Andy 2026-09-19 圖一：「兩邊族群對不上，有些為何篩選不到」）。
     根因：排行卡下面那排晶片列的是**排行圖上畫出來的 15 檔**（依佔比變化挑的），
     時鐘卡下面那排列的是**成交值前 16 大**，兩邊挑法不同、名單當然對不上；
     而且那些晶片是 `<a href="#industry/group/…">`，點下去是**跳頁**不是篩選 ——
     所以他說「有些篩選不到」。

     改法：兩張圖共用同一份名單（輪動資料裡的全部族群，依成交值佔比排序），
     而且晶片改成**篩選鈕**（點一次選、再點一次取消）。要進族群頁的話晶片右邊有個 `→`。
     ★ 當初「選起來」的效果是「排行展開成分股＋時鐘只亮它」，2026-09-20 的 E3 改成
       **真的把兩張圖都篩掉其他族群**；理由寫在下面那一段。*/
  /* ★ 2026-09-20（E3，Andy：「篩選族群功能覆蓋下方的族群選取功能」）。
     量出來的事實：`.rotpick` 面板和這一排在 1440/1280/1024/900/560 五個寬度下
     **幾何重疊都是 0**，所以他講的「覆蓋」不是壓在上面，是**功能上蓋過去** ——
     同一張卡片裡有兩份 36 個族群的清單：上面那排「族群篩選」真的會篩圖，
     這一排卻只 highlight／展開成分股、圖一個族群都沒少。
     兩排長得幾乎一樣、行為卻不同，上面那排就把這一排的意義吃掉了。

     決議：**族群選取只留這一處**（它離圖最近，而且「點族群展開個股」本來就長在它身上），
     上面那顆「族群篩選」鈕與它展開的族群清單移除，這一排改成**真的改 ROT.groups**。
     ★ 2026-09-23：這一排晶片本身也退場了（改成兩層下拉，見 `wireRotFilter`），
       原本產 HTML 的 `rotChipsHTML()` 一併刪掉 —— 留著就是沒人叫的死碼。*/
  /* ★ 2026-09-20（Andy）：「所有圖表的族群小Tip都需要具備點擊後就會在對應圖表上被篩選出去，
     以此達到篩選功能」。

     以前圖下方那排族群小 Tip 是 `linkRow()` 產的純連結 —— 點下去直接跳到族群頁，
     那是導覽不是篩選，而且會把人帶離當前頁面（違反「能點的東西就要能點到底、
     優先在原地展開」）。

     這裡抽一支共用的 `filterChips()`，每張圖只要回答一件事：
     「被選中的時候你要變成什麼樣子」（`onPick(gid|null)`）。
     這樣就不會變成每張圖各寫一套篩選，行為與樣式（.gchip）也跟 N2 那兩排一致：
     點名字＝只看它、再點一次取消；右邊的 → 才是進族群頁。
     選取狀態記在 `chipSel[chartId]`，換日期／重畫時沿用同一個選取。*/
  const chipSel = {};
  function filterChips(chartId, list, sel, onPick) {
    const el = document.getElementById(chartId); if (!el) return;
    // 2026-09-24：和 filterDropdown 同一條規則 —— 篩選列放在卡片標題下方（filterSlot）。目前全站已沒有呼叫端，留給下一張圖用
    const row = filterSlot(el, 'linkrow gchips', chartId);
    row.dataset.for = chartId;
    chipSel[chartId] = sel || null;
    row.innerHTML = (sel ? '<span class="muted">篩選中</span>' : '')
      + list.map(g => `<span class="gchip${sel === g.gid ? ' on' : ''}" data-g="${g.gid}"
           style="--c:${L.gcolor[g.gid] || CH.cyan}">
         <button class="pick" title="只看這個族群">${fmt.esc(g.name)}</button>
         <a class="go" href="#industry/group/${g.gid}" title="進族群頁">→</a></span>`).join('');
    $$('.gchip .pick', row).forEach(b => b.onclick = () => {
      const gid = b.parentNode.dataset.g;
      const nx = chipSel[chartId] === gid ? null : gid;
      chipSel[chartId] = nx;
      onPick(nx);
    });
  }

  /* ★★ 2026-09-23（Andy：「**圖一二 兩個標籤式都需要做成下拉清單 篩選，所以他會是 族群->題材**，
     例如 半導體，下面就會有圖三那些，所以並非所有族群都在同一個下拉清單，
     而是對應族群出現對應個股」）—— 圖二＝**資金分流樹（桑基圖）下面那一整片族群晶片**
     （晶圓代工、ETF、面板產業、HPC 與網通 IC…排滿兩整行）。

     這支是 `filterChips()` 的下拉版，用在**單選**的圖上：
       第一層　產業鏈（和資金輪動那兩排同一份 `rotGroupMeta` / `chainLabel()`，不另建對照表）
       第二層　被第一層篩過的族群，**單選**（點一下就選定並收起來）

     ★ 刻意**不併進 `ROT`**。桑基的選取一直是自己的一份（`chipSel.sankey`），
       併進去會讓「我在資金分流樹點了一個族群」連帶把輪動時鐘也篩掉 —— 那是行為退化。
       要統一的是**外觀與操作方式**（都是兩層下拉），不是資料狀態。
     ★ 也因此第二層是單選樣式而不是 checkbox：複選是資金輪動那邊的需求，
       這張圖從第一天起就是「一次只看一個族群」，硬套 checkbox 只會讓人以為可以多選。 */
  const ddChain = {};              // chartId → 第一層選到的產業鏈（''＝全部）
  /* ★ 2026-09-26（Andy：「當我先點選其中一個族群後，再次點選其他族群無法切換」）。
     根因：`filterDropdown()` 每次重建都無條件執行「選到的族群不屬於目前第一層 → 第一層跳回它那條鏈」。
     那一條原本只是給「從圖上點節點」（選取從外面變了）用的，但**使用者自己在第一層換鏈時也會重建一次**，
     於是：選了「一般電子 · 面板產業」→ 在第一層點「金融」→ ddChain 設成金融 → 重建 →
     那一行又看見選取是面板（一般電子）→ 把 ddChain 改回一般電子。畫面上就是「點了沒反應」，
     而且第二層只列得出一般電子的族群，別鏈的族群根本點不到（連帶「族群下拉也不能換到別鏈」）。
     修法：跳鏈只在**選取真的換了**（和上一次畫這一排時看到的不同）才做 —— 這就是「從外面選」的定義；
     使用者自己換鏈時選取沒變，第一層就聽使用者的。記「上一次看到的選取」的就是這張表。*/
  const ddSelSeen = {};            // chartId → 上一次重建時的選取（用來分辨「選取從外面變了」）
  const ddChainOf = (opt) => (opt && opt.chainOf) || ((g) => (rotGroupMeta[g] || {}).chain);
  /* 把「選取換了 → 第一層跟過去」這一步抽出來：族群 × 法人要在**畫圖之前**就知道現在是哪一條鏈
     （它的長條會依鏈篩），不能等 filterDropdown（畫完圖才叫）替它決定。重複呼叫是安全的（第二次選取已經「看過」）。*/
  function ddSync(chartId, sel, opt) {
    const c = sel ? ddChainOf(opt)(sel) : '';
    if (sel && sel !== ddSelSeen[chartId] && c) ddChain[chartId] = c;
    ddSelSeen[chartId] = sel || null;
    return ddChain[chartId] || '';
  }
  /* ★ 2026-09-24（Andy：「篩選列一律放在卡片左上角（產業鏈／族群兩顆下拉），全站同一規則：
       凡是有篩選的卡片，篩選列放在標題下方左上角，不要漂在中間或右側」）。
     以前 filterDropdown／filterChips 都是把那一排插在**圖的下面**（資金分流樹那排在一整棵樹的最底下，
     要捲過 700px 才看得到）。現在一律插在「卡片標題列（＋它的『怎麼看 ?』說明盒）」的正下方：
     使用者先看到「這張圖可以怎麼篩」，再看到圖。找不到卡片（例如圖被搬進放大視窗）才退回舊位置（圖的下面）。*/
  function filterSlot(el, cls, chartId) {
    const card = el.closest('.card');
    const head = card && [...card.children].find(x => x.classList.contains('row') && x.querySelector('h3'));
    let row = card ? card.querySelector(`:scope > .${cls.split(' ')[0]}[data-for="${chartId}"]`) : null;
    if (row) return row;
    row = document.createElement('div'); row.className = cls; row.dataset.for = chartId;
    if (head) {
      let at = head;
      while (at.nextElementSibling && at.nextElementSibling.classList.contains('howtxt')) at = at.nextElementSibling;
      at.parentNode.insertBefore(row, at.nextSibling);
    } else {
      const at = el.closest('.zwrap') || el;
      const nx = at.nextElementSibling;
      if (nx && nx.classList.contains(cls.split(' ')[0])) return nx;
      at.parentNode.insertBefore(row, at.nextSibling);
    }
    return row;
  }
  function filterDropdown(chartId, list, sel, onPick, opt) {
    const el = document.getElementById(chartId); if (!el) return;
    opt = opt || {};
    const row = filterSlot(el, 'ddrow rotfilter', chartId);
    row.dataset.for = chartId;
    chipSel[chartId] = sel || null;
    // opt.chainOf：族群 → 產業鏈。預設查 rotGroupMeta（輪動資料裡那 50 個）；族群 × 法人列的是全部族群，要自己給
    const chainOf = ddChainOf(opt);
    const meta = (g) => ({ chain: chainOf(g) || '' });
    /* 選到的族群不屬於目前第一層時，第一層**自動跳到它所屬的那條鏈** ——
       這條是給「從圖上點節點」那條路用的：使用者沒碰下拉，但選取變了，
       不跟著跳的話按鈕上會寫著「半導體 · 金融股」這種自相矛盾的摘要。
       ★ 2026-09-26：只在選取**真的換了**才跳（ddSync），理由見 ddSelSeen 上面那段。*/
    ddSync(chartId, sel, opt);
    const chains = [...new Set(list.map(g => meta(g.gid).chain).filter(Boolean))];
    const cur = chains.indexOf(ddChain[chartId]) >= 0 ? ddChain[chartId] : '';
    ddChain[chartId] = cur;
    const sub = cur ? list.filter(g => meta(g.gid).chain === cur) : list;
    const chainName = cur ? chainLabel(cur) : '全部';
    const selName = sel ? ((list.find(g => g.gid === sel) || {}).name || L.gname[sel] || sel) : '';
    const rf = 'dd-' + chartId;                        // 開合狀態的 key（和資金輪動那兩排共用一套）
    row.innerHTML = `<div class="rotdd" data-dd="chain">
        <button type="button" class="ddbtn" aria-haspopup="listbox" aria-expanded="false"
          title="產業鏈">產業鏈：<b>${fmt.esc(chainName)}</b><i aria-hidden="true">▾</i></button>
        <div class="ddpanel" role="listbox" aria-label="產業鏈" hidden>
          <button type="button" role="option" class="ddopt${cur ? '' : ' on'}" data-c=""
            aria-selected="${cur ? 'false' : 'true'}">全部（${list.length} 個族群）</button>
          ${chains.map(c => {
            const n = list.filter(g => meta(g.gid).chain === c).length;
            return `<button type="button" role="option" class="ddopt${cur === c ? ' on' : ''}" data-c="${fmt.esc(c)}"
              aria-selected="${cur === c ? 'true' : 'false'}">${fmt.esc(chainLabel(c))}<em>${n}</em></button>`;
          }).join('')}
        </div>
      </div>
      <div class="rotdd wide" data-dd="group">
        <button type="button" class="ddbtn" aria-haspopup="listbox" aria-expanded="false"
          title="族群">族群：<b>${fmt.esc(chainName)} · ${sel ? fmt.esc(selName) : '未篩選'}</b><i aria-hidden="true">▾</i></button>
        <div class="ddpanel" role="listbox" aria-label="族群（單選）" hidden>
          <div class="ddbar"><span class="muted">${fmt.esc(chainName)}底下 ${sub.length} 個族群，一次看一個</span></div>
          <div class="ddlist">
            <button type="button" role="option" class="ddopt one${sel ? '' : ' on'}" data-g=""
              aria-selected="${sel ? 'false' : 'true'}">全部族群（不篩選）</button>
            ${sub.map(g => `<div class="ddopt one row${sel === g.gid ? ' on' : ''}" style="--c:${L.gcolor[g.gid] || CH.cyan}">
                <button type="button" role="option" class="nm" data-g="${g.gid}"
                  aria-selected="${sel === g.gid ? 'true' : 'false'}">${fmt.esc(g.name)}</button>
                <a class="go" href="#industry/group/${g.gid}" title="進族群頁">→</a></div>`).join('')
              || '<div class="muted" style="padding:8px">這條鏈目前沒有族群資料</div>'}
          </div>
        </div>
      </div>
      ${sel || cur ? '<button type="button" class="btn small dd-clear">清除</button>' : ''}
      ${sel ? `<span class="muted" title="${opt.onText ? opt.onText(selName) : `只看「${fmt.esc(selName)}」`}">${opt.onText ? opt.onText(selName) : `只看「${fmt.esc(selName)}」`}</span>` : ''}`;
    /* ★ 2026-09-25（Andy：「所有說明都拿掉，改成 ? 點擊後可觀看說明」）：沒選族群時那句操作說明
       「先挑產業鏈，再挑一個族群 —— 圖上就只剩它那一條分支」拿掉（搬進各卡的「?」：HOW.sankey／HOW.inst）；
       選了族群時只留**狀態讀數**「只看「X」」—— 那是「圖為什麼只剩一支」的答案，不寫會被讀成資料壞掉。
       「選全部族群或按清除就還原」一樣搬進「?」，旁邊那顆「清除」鈕自己會說話。*/

    // 開合：和資金輪動那兩排共用 `rotMenu` / `rotCloseMenus()`，所以點別處、Esc 的行為完全一致
    $$('.rotdd', row).forEach(dd => {
      const kind = dd.dataset.dd;
      const btn = dd.querySelector('.ddbtn');
      const pan = dd.querySelector('.ddpanel');
      const lst = dd.querySelector('.ddlist');
      if (rotMenu && rotMenu.rf === rf && rotMenu.kind === kind) {
        pan.hidden = false; dd.classList.add('open'); btn.setAttribute('aria-expanded', 'true');
        if (lst) lst.scrollTop = rotMenuTop;
      }
      if (lst) lst.onscroll = () => { rotMenuTop = lst.scrollTop; };
      btn.onclick = (ev) => {
        ev.stopPropagation();
        const willOpen = pan.hidden;
        rotCloseMenus();
        if (willOpen) {
          rotMenu = { rf, kind }; if (kind === 'group') rotMenuTop = 0;
          pan.hidden = false; dd.classList.add('open'); btn.setAttribute('aria-expanded', 'true');
        }
      };
      dd.onkeydown = (ev) => { if (ev.key === 'Escape') { ev.stopPropagation(); rotCloseMenus(); btn.focus(); } };
    });
    // 第一層：挑鏈。挑完直接把第二層打開（和資金輪動那兩排同一個動作）
    $$('.rotdd[data-dd="chain"] .ddopt', row).forEach(b => b.onclick = (ev) => {
      ev.stopPropagation();
      const c = b.dataset.c;
      ddChain[chartId] = c;
      rotMenu = { rf, kind: 'group' }; rotMenuTop = 0;
      /* ★ 2026-09-26 改：換到**別的**鏈時，把不屬於那條鏈的選取清掉。
         以前是「換鏈不動選取，對不上就讓第一層跳回去」—— 那正是「換不過去」的根因（見 ddSelSeen 上面那段）。
         留著別鏈的選取也說不通：按鈕會寫「金融 · 面板產業」，第二層卻列不出面板產業。
         換到「全部」不清：全部本來就包含它，使用者只是想回全部清單挑別的。*/
      const s0 = chipSel[chartId];
      const drop = !!(s0 && c && chainOf(s0) !== c);
      if (drop) chipSel[chartId] = null;
      ddSelSeen[chartId] = chipSel[chartId];
      // opt.onChain：這張圖的長條會跟著鏈換（族群 × 法人）—— 交給它整張重畫（它會再叫回 filterDropdown）
      if (opt.onChain) return opt.onChain(c, drop);
      if (drop) {
        onPick(null);
        /* 資金分流樹的 onPick(null) 走 drillClose()，它會把 ddChain.sankey 清回「全部」（審查 R2 #43：Esc／點背景回整張圖），
           那條規矩對「使用者自己換鏈」不適用 —— 不補回來的話就是換鏈之後第一層又變回全部（09-26 實測）。*/
        ddChain[chartId] = c; rotMenu = { rf, kind: 'group' }; rotMenuTop = 0;
      }
      filterDropdown(chartId, list, chipSel[chartId], onPick, opt);
    });
    // 第二層：單選。點一下就選定並收起來（沒有「再點一次取消」——「全部族群」那一項就是取消）
    $$('.rotdd[data-dd="group"] [data-g]', row).forEach(b => b.onclick = (ev) => {
      ev.stopPropagation();
      const gid = b.dataset.g || null;
      rotCloseMenus();
      /* 2026-10-08 點擊次數上限：opt.gate 回 false＝今天的次數用完（quota.js TwQuota.act 已跳卡片），選取不變 */
      if (gid && opt.gate && !opt.gate(gid)) return;
      chipSel[chartId] = gid;
      onPick(gid);
    });
    $$('.rotdd[data-dd="group"] .go', row).forEach(a => a.onclick = () => { rotCloseMenus(); });
    const clr = row.querySelector('.dd-clear');
    if (clr) clr.onclick = () => {
      ddChain[chartId] = ''; rotCloseMenus();
      chipSel[chartId] = null; onPick(null);
    };
  }

  /* 把一個族群加進／移出篩選集合（E3 的核心：晶片列要**真的篩圖**）。
     只動狀態，不管畫面 —— 卡片與放大視窗各自的「點了要變成什麼樣」由呼叫端接。*/
  function rotToggleGroup(gid) {
    if (!gid) return false;
    ROT.groups = ROT.groups || new Set();
    const on = !ROT.groups.has(gid);
    if (on) ROT.groups.add(gid); else ROT.groups.delete(gid);
    if (!ROT.groups.size) ROT.groups = null;
    saveRotSel();
    return on;
  }

  /* 點卡片下方那一排的族群晶片：**兩張圖真的只剩它**（圖上的族群數會變少），
     同時在排行卡下方原地展開成分股；再點一次取消。
     ★ 順手把 `rankSel`（排行長條的「只亮這一個、其餘壓暗」）清掉 ——
       圖上本來就只剩選到的族群了，再壓暗其他人只會讓人以為畫面壞了。*/
  function pickGroup(gid) {
    if (!gid) return;
    const on = rotToggleGroup(gid);
    rankSel = null;
    const box = $('#rankPanel');
    if (on) {
      const g = (lastRankRows || []).find(x => x.group_id === gid);
      // ★ 2026-09-21：展開的清單改成兩階段共用的那一支（點名字就把個股畫到圖上）
      drillOpen(gid, (g && g.group_name) || (rotGroupMeta[gid] || {}).name || L.gname[gid],
        g ? `佔比 ${fmt.n(g.share, 2)}%　·　變化 ${g.share_chg > 0 ? '+' : ''}${fmt.n(g.share_chg, 2)} pp　·　期間報酬 ${fmt.pct(g.ret, 1)}`
          : '', 'rankPanel');
    } else if (DRILL.gid === gid) drillClose();
    else if (box) box.hidden = true;
    wireRotFilter();            // 篩選列的計數與「清除篩選」要跟著出現／消失
    rotRedraw();                // 兩張圖（開著的話連放大視窗）一起重畫
  }
  /* ---------------------------------------------------------------- C4 ＋ A4 的共用狀態
     C4（Andy 2026-09-20）：「族群資金排行、輪動時鐘，改用圖一這樣方式呈現，
     也可以篩選想要的股票」。圖一＝漲跌分佈那張卡的篩選列（`wireDistFilter`）：
     一排 seg ＋ 一個勾選 ＋ 一顆「族群篩選（N）」＋ 一格可捲的複選晶片。
     這裡把同一套搬到排行與時鐘 **共用一份選擇**，所以兩張圖永遠在講同一批族群。

     ★「也可以篩選想要的股票」做成 (a)：篩選面板裡除了族群也能勾**個股**，
       勾了個股就把**它所屬的族群**留在圖上（單位仍然是族群，圖沒有被改成個股圖）。
       做成 (b)「勾族群再下鑽個股」的話，這兩張圖會變成第三個成分股清單 ——
       成分股在排行卡下方的面板與輪動階段看板裡各有一份了，再加一份只是重複。*/
  const ROT_SPAN = 30;             // 軌跡固定畫 30 天（拉Bar 現在是「看哪一天」）
  /* ★ 2026-09-21 Andy 拍板下限 1 -> 0：「看哪一天」要看得到**最新那一天**。
     原本是 A4 第 3 條（2026-09-20）的「前一天 ～ 前三十天」，下限 1。
     兩張卡合併之後排行也跟著這支走，於是「最新」只到前一天（09-17），
     而頁首明明寫著資料更新到 09-18 —— 圖跟字對不起來。
     0 ＝ 資料裡的最後一個交易日（rrg.trail 與 share_daily 的最後一筆）。*/
  const ROT_MIN_BACK = 0;          // 0＝最新一天 ～ 前三十天（Andy 2026-09-21）
  const ROT = { chain: '', groups: null, trail: true, topOnly: false };   // 2026-09-21：個股篩選移除，stocks 一併拿掉
  /* v2 第 5 批：軌跡畫哪幾個族群 —— 'focus'（預設：佔比前 3 ＋ 最近換段，最多 6 個）｜'all'（原本的畫法）。
     「關」仍然是那個勾選框（ROT.trail），兩個合起來就是規格 §3.2-2 的三段：關｜焦點｜全部。
     記在這台瀏覽器（per-viewer 的偏好），讀寫不到就用預設。*/
  /* ★ 2026-09-24（Andy：「把顯示軌跡 旁邊的 焦點 全部拿掉，沒必要」）：「焦點｜全部」那組鈕拿掉，
     一律只畫焦點族群的腳印（佔比前 3 ＋ 最近換段，最多 6 個；滑到／點到哪一個就多畫哪一個）。
     理由：輪盤上 16 顆點、每顆 N 天的腳印全部畫出來會把盤面蓋滿 —— Andy 同一段話還要把圓點縮小，就是嫌擠。
     以前存過「全部」的（tw.rot.tmode）不再讀，也不刪（刪了對其他分頁沒有好處）。
     ★ 2026-09-25（Andy：「為何不是每個點都有軌跡」）：'focus' 的意思改成「焦點實、其他淡」——
       非焦點族群也畫腳印，只是退到背景（ROT_REST_OP／ROT_REST_SZ／ROT_REST_GAP，理由在 renderRotClock 的 restDim）。
       鈕仍然不加回來：要不要看全部的答案已經是「全部都看得到」，淡與實由焦點規則決定。*/
  ROT.tmode = 'focus';
  /* ★ 2026-09-26（Andy：「足跡輪盤只需要留下圓圈即可」）：腳印預設**關**，盤上只畫族群點（圓圈）。
     改前：ROT.trail 寫死 true、沒有記憶 —— 每次開頁都是十幾串腳印拖在點後面。
     改後：「顯示腳印」勾選框留著（有選項就讓使用者自己切），但預設不勾；勾了記在這台瀏覽器。
     key 用**新的** `tw.rot.feet`（'1'＝開）：以前沒有存過這個偏好，換一個全新的 key 等於保證
     「之前開過／關過的人」一律先看到只有圓圈，要看腳印自己再勾一次。
     回放／補間照舊由 rotTween 搬點的位置（它不依賴腳印），所以關掉腳印之後點一樣是平滑滑過去。
     ★ 2026-09-26 晚（Andy：「先退回到有腳印那版本」）：退回 09-25 晚「每個族群點都有腳印」的外觀 ——
       改前（同日稍早三次改動）：預設只畫圓圈 → 腳印與軌跡整個刪掉 → 只恢復軌跡線、不畫腳印符號。
       改後：軌跡＋腳印符號都畫、非焦點淡化（ROT_REST_*）、滑過提亮，「顯示腳印」勾選框回來而且**預設勾選**。
       key 沿用 `tw.rot.feet`：只有 '0'（使用者自己在這台瀏覽器勾掉過）才關，沒有值或 '1' 都是開 ——
       尊重使用者自己做過的選擇，但沒選過的人一律回到有腳印的樣子。*/
  ROT.trail = true;
  try { if (localStorage.getItem('tw.rot.feet') === '0') ROT.trail = false; } catch (e) { /* 私密視窗：用預設（開） */ }
  /* ★ 2026-10-06（Andy：「腳印以及軌跡分開的顯示項目」）：ROT.trail 從此只管腳印（沿用 class .rot-trail 與 key tw.rot.feet，
     舊驗收與舊偏好不用搬家）；新增 ROT.line 管軌跡細線，key `tw.rot.line`（'0'＝關，沒值＝開）。
     兩個都在 tw.rot.* 底下，DECISIONS #307 的「重新整理回預設」會一起清掉 —— 跟腳印同一套，預設兩個都開。*/
  ROT.line = true;
  try { if (localStorage.getItem('tw.rot.line') === '0') ROT.line = false; } catch (e) { /* 私密視窗：用預設（開） */ }
  // 「N 天前」（1～30）：輪盤腳印與排行共用的那一段長度，記在這台瀏覽器
  ROT.days = 20;
  try { const v = +localStorage.getItem('tw.rot.days'); if (v >= 1 && v <= 30) ROT.days = Math.round(v); } catch (e) { /* 私密視窗 */ }
  // 水波開關（說明在 rotRipple 上面那段）：預設開，記在這台瀏覽器
  ROT.ripple = true;
  try { if (localStorage.getItem('tw.rot.ripple') === '0') ROT.ripple = false; } catch (e) { /* 私密視窗：用預設 */ }
  // 掃描光束開關（說明在 rotFx 上面那段）：預設開，記在這台瀏覽器；手機（≤820px）與減少動態一律不掃
  ROT.scan = true;
  try { if (localStorage.getItem('tw.rot.scan') === '0') ROT.scan = false; } catch (e) { /* 私密視窗：用預設 */ }
  let rotFrame = ROT_MIN_BACK;     // 時間軸刷到第幾天前
  let rankSubPaint = () => {};     // 排行副標「M/D ～ M/D」（即時開關時要換結尾那個日期，見 rlvStamp）
  let rotBackBar = null;           // #rotBack 那支 dayBar（N 天前 ＋ 回放）
  let rotZoomBar = null;           // 2026-09-26 起放大視窗拿掉，永遠是 null；留著是因為鍵盤快捷鍵等幾處仍以「有沒有放大視窗」分支，null 就走卡片那支
  /* 篩選變了就重畫。預設只重畫放大視窗 —— 從總覽直接按「放大」時資金流向頁還沒渲染過，
     這支會在 renderFlow 裡被換成「兩張卡片＋放大視窗」的版本。*/
  let rotRedraw = () => { if (rotZoomDraw) rotZoomDraw(); };
  let rotGroupMeta = {};           // gid → {name, chain}
  let rotF3 = null;                // 最後一次拿到的 flow_v3（晶片列／放大視窗要重建篩選列時用）
  let rotZoomDraw = null;          // 2026-09-26 起放大視窗拿掉，永遠是 null（重畫只剩卡片那張）
  /* 兩層下拉的開合狀態。勾一個族群就把整排重建一次，所以「剛才開著哪一個」必須記在
     模組層才還原得回來 —— 不記的話複選等於不能用（每勾一次面板就關一次）。
     `rf` 分得出是卡片那排還是放大視窗那排，兩排同時存在時才不會一起彈開。*/
  let rotMenu = null;              // {rf:'flow'|'zoom', kind:'chain'|'group'}；null＝全部收起來
  let rotMenuTop = 0;              // 第二層清單的捲動位置
  let rotSyncCard = () => {};      // 關掉放大視窗時把卡片那張圖同步回來（天數／篩選都共用）

  /* 目前生效的族群集合（null／空＝全部）。
     2026-09-21：個股勾選移除之後只剩「族群晶片 ∩ 產業鏈 ∩ 前 10 大」。*/
  function rotPickSet() {
    const out = new Set();
    if (ROT.groups) ROT.groups.forEach(g => out.add(g));
    if (ROT.chain) {
      // 產業鏈 seg：沒有另外勾東西時＝只看這條鏈；有勾就再和鏈取交集
      const inChain = (rotAllGroups || []).filter(r => (rotGroupMeta[r.gid] || {}).chain === ROT.chain).map(r => r.gid);
      if (!out.size) inChain.forEach(g => out.add(g));
      else [...out].forEach(g => { if (inChain.indexOf(g) < 0) out.delete(g); });
    }
    if (ROT.topOnly) {
      // rotAllGroups 已依成交值佔比排序，直接取前 10
      const top = new Set((rotAllGroups || []).slice(0, 10).map(r => r.gid));
      if (!out.size) top.forEach(g => out.add(g));
      else [...out].forEach(g => { if (!top.has(g)) out.delete(g); });
    }
    return out;
  }

  /* 篩選列本體。結構刻意和 `wireDistFilter()` 一模一樣（seg ＋ 勾選 ＋ 狀態說明）。

     ★ 2026-09-21（Andy：「個股篩選拿掉，下方的族群篩選幫我改到 全部、半導體、…、傳產
       下方 包含族群資金排行，並且需要縮小一點 我只是需要篩選選取」）——
     兩件事一起改，理由都是「這一排是功能鈕，不是閱讀內容」：

       ① **「個股篩選」整顆移除。** 它選的是個股，但這兩張圖的單位是族群，
          勾了個股只是把「它所屬的族群」留在圖上 —— 繞了一圈做的事和直接點族群一樣。
          兩階段下鑽（點族群 → 列成分股 → 點名字畫上盤面）上線之後，
          「我要看某一檔」已經有一條更直接的路，這顆鈕只剩重複。
       ② **族群晶片列從「圖下方」搬到「產業鏈 seg 的正下方」。**
          它和產業鏈 seg 是同一件事的粗細兩層（先挑鏈、再挑族群），
          放在一起才看得出是同一組控制項；而且以前那一排夾在圖與說明之間，
          在窄畫面上會把圖推得很遠。字級與 padding 一起縮小（見 index.html 的
          `.rotfilter .gchips`），因為它是選單不是內文。

     ★★ 2026-09-23（Andy：「圖一二 兩個標籤式都需要做成下拉清單 篩選，所以他會是 族群->題材，
        例如 半導體，下面就會有圖三那些，所以並非所有族群都在同一個下拉清單，
        而是對應族群出現對應個股」）—— 晶片列整排換成**兩層連動的下拉清單**：

          第一層　產業鏈（全部／半導體／一般電子／AI 伺服器／傳產與內需／金融／其他產業別）
          第二層　**被第一層篩過**的族群，checkbox 複選

        為什麼換：48 個族群平鋪成一片要佔三四行，而且那是一個「沒有層次的清單」——
        使用者要先自己知道「矽晶圓屬於半導體」才找得到它。兩層之後，
        第一層先把 48 個收斂成十幾個，第二層的每一項都跟第一層有明確的從屬關係。
        收起來時按鈕上直接寫「半導體 · 已選 3 個」，不必點開才知道自己選了什麼。

        為什麼不用原生 `<select multiple>`：它在手機上是系統的全螢幕選單、吃不到站上的主題色，
        而且看不到族群的顏色點。所以自己做 checkbox 面板。

        沒有退化的東西：複選、「只看前 10 大」、「排行與時鐘顯示全部 N 個族群」那句說明、
        以及**兩排（卡片／放大視窗）共用同一份 ROT 狀態** —— 這支仍然是「對每個 box 各產一份」，
        任何一邊改了都重建兩邊。 */
  /* 族群 → {name, chain} 的對照。第一層（產業鏈）與顯示名稱**全站只有這一份** ——
     資金輪動那兩排下拉與資金分流樹桑基下面那排下拉都讀它，不准各建一份。*/
  function rotFillMeta(f3) {
    if (!f3) return;
    rotGroupMeta = {};
    ((f3.rrg && f3.rrg.points) || []).forEach(p => {
      rotGroupMeta[p.group_id] = { name: p.group_name, chain: p.chain || '' };
    });
  }

  function wireRotFilter(f3) {
    /* f3 只有第一次（renderFlow）會傳進來；之後下拉清單、放大視窗、清除篩選都會再呼叫一次，
       那些地方手上沒有 f3，所以記在模組層。沒有它就沒有第一層（產業鏈）的選項。*/
    if (f3) rotF3 = f3; else f3 = rotF3;
    /* ★ 2026-09-23 修 class 撞名：這裡**一定要加 `[data-rf]`**。
       `filterDropdown()`（資金分流樹／桑基那排單選下拉）為了沿用同一套 CSS，
       容器也掛了 `.rotfilter`，但它**不屬於 ROT 狀態**（它吃 `chipSel[chartId]`）。
       以前這行是 `$$('.rotfilter')` 全抓，於是只要資金輪動這排重建一次，
       就把桑基那排的 innerHTML 一起換成 ROT 的複選清單 ——
       使用者看到的是「勾了輪動的族群，資金分流樹那排突然從 19 個單選變成 52 個 checkbox，
       而且勾下去篩的是時鐘不是桑基」。
       選 `[data-rf]` 而不是改桑基那排的 class：`data-rf` 本來就是「這排屬於哪個 ROT 面板」
       （flow／zoom）的既有標記，桑基那排從來沒有它，所以這個選擇器天生就把兩者分開；
       而且共用的 `.rotfilter` 樣式可以原封不動留著，不必再複製一份 CSS。*/
    const boxes = $$('.rotfilter[data-rf]');
    if (!boxes.length) return;
    rotFillMeta(f3);
    const chains = [...new Set((rotAllGroups || []).map(r => (rotGroupMeta[r.gid] || {}).chain).filter(Boolean))];
    const nG = ROT.groups ? ROT.groups.size : 0;
    const picked = rotPickSet().size;
    const list = rotAllGroups || [];
    /* 第二層的清單＝被第一層篩過的族群。Andy 的原話：「並非所有族群都在同一個下拉清單，
       而是對應族群出現對應個股」—— 所以選了半導體，第二層就只列半導體鏈底下那十幾個。*/
    const sub = ROT.chain ? list.filter(r => (rotGroupMeta[r.gid] || {}).chain === ROT.chain) : list;
    const chainName = ROT.chain ? chainLabel(ROT.chain) : '全部';
    /* 收起來的時候按鈕上要看得到自己選了什麼，不必點開才知道（Andy 要的「半導體 · 已選 3 個」）。*/
    const gSummary = nG ? `${chainName} · 已選 ${nG} 個` : `${chainName} · 全部族群`;
    /* ★ 2026-09-21 合併之後，卡片上只剩**一排**（`data-rf="flow"`）；
       放大視窗打開時會多一排（`data-rf="zoom"`），所以這裡仍然是「對每個 box 各產一份」。
       裡面的控制項一律用 class 不用 id —— 同一個 id 出現兩次的話
       `document.getElementById` 只會抓到第一個，另一排就變成按了沒反應。*/
    boxes.forEach(box => {
      const zoom = box.dataset.rf === 'zoom';
      const rf = box.dataset.rf || 'flow';
      /* `data-sync="n2"` 留著當 CSS 與驗收的抓手（沿用晶片列時代的名字，改名要連動一整批選擇器）。*/
      box.innerHTML = `<div class="rotdd" data-dd="chain" data-sync="n2">
          <button type="button" class="ddbtn" aria-haspopup="listbox" aria-expanded="false"
            title="產業鏈">產業鏈：<b>${fmt.esc(chainName)}</b><i aria-hidden="true">▾</i></button>
          <div class="ddpanel" role="listbox" aria-label="產業鏈" hidden>
            <button type="button" role="option" class="ddopt${ROT.chain ? '' : ' on'}" data-c=""
              aria-selected="${ROT.chain ? 'false' : 'true'}">全部（${list.length} 個族群）</button>
            ${chains.map(c => {
              const n = list.filter(r => (rotGroupMeta[r.gid] || {}).chain === c).length;
              return `<button type="button" role="option" class="ddopt${ROT.chain === c ? ' on' : ''}" data-c="${fmt.esc(c)}"
                aria-selected="${ROT.chain === c ? 'true' : 'false'}">${fmt.esc(chainLabel(c))}<em>${n}</em></button>`;
            }).join('')}
          </div>
        </div>
        <div class="rotdd wide" data-dd="group">
          <button type="button" class="ddbtn" aria-haspopup="true" aria-expanded="false"
            title="族群（可複選）">族群：<b>${fmt.esc(gSummary)}</b><i aria-hidden="true">▾</i></button>
          <div class="ddpanel" aria-label="族群（可複選）" hidden>
            <div class="ddbar"><span class="muted">${fmt.esc(chainName)}底下 ${sub.length} 個族群，可複選</span>
              <button type="button" class="btn small dd-all">全選</button>
              <button type="button" class="btn small dd-none">全不選</button></div>
            <div class="ddlist">${sub.map(g => `<div class="ddopt chk" style="--c:${L.gcolor[g.gid] || CH.cyan}">
                <label><input type="checkbox" data-g="${g.gid}"${ROT.groups && ROT.groups.has(g.gid) ? ' checked' : ''}>
                  <span class="nm">${fmt.esc(g.name)}</span></label>
                <a class="go" href="#industry/group/${g.gid}" title="進族群頁">→</a></div>`).join('')
              || '<div class="muted" style="padding:8px">這條鏈目前沒有族群資料</div>'}</div>
          </div>
        </div>
        <label class="rotchk"><input type="checkbox" class="rot-top10" ${ROT.topOnly ? 'checked' : ''}>只看前 10 大</label>
        ${(nG || ROT.chain || ROT.topOnly) ? '<button class="btn small rot-clear">清除</button>' : ''}
        <span class="muted rot-note">${picked ? `只看 ${picked} 個族群`
          : `共 ${list.length} 個族群`}</span>`;

      /* 重建之後要把「剛才打開的那個下拉」原樣還原 —— 勾一個族群就整排重建，
         不還原的話使用者每勾一個就被關掉一次，複選等於不能用。*/
      $$('.rotdd', box).forEach(dd => {
        const kind = dd.dataset.dd;
        const btn = dd.querySelector('.ddbtn');
        const pan = dd.querySelector('.ddpanel');
        const lst = dd.querySelector('.ddlist');
        if (rotMenu && rotMenu.rf === rf && rotMenu.kind === kind) {
          pan.hidden = false; dd.classList.add('open'); btn.setAttribute('aria-expanded', 'true');
          if (lst) lst.scrollTop = rotMenuTop;      // 捲動位置也要留，不然勾一個彈回最上面
        }
        if (lst) lst.onscroll = () => { rotMenuTop = lst.scrollTop; };
        btn.onclick = (ev) => {
          ev.stopPropagation();
          const willOpen = pan.hidden;
          rotCloseMenus();
          if (willOpen) {
            rotMenu = { rf, kind }; if (kind === 'group') rotMenuTop = 0;
            pan.hidden = false; dd.classList.add('open'); btn.setAttribute('aria-expanded', 'true');
          }
        };
        // Esc 關掉並把焦點還給按鈕（鍵盤使用者不能被關在面板裡）
        dd.onkeydown = (ev) => { if (ev.key === 'Escape') { ev.stopPropagation(); rotCloseMenus(); btn.focus(); } };
      });

      // 第一層：挑產業鏈。挑完直接把第二層打開 —— 這就是「族群 → 題材」兩層連動要的動作。
      $$('.rotdd[data-dd="chain"] .ddopt', box).forEach(b => b.onclick = () => {
        ROT.chain = b.dataset.c;
        rotPruneGroups();                       // 第二層換了一批，留著別鏈的勾選只會讓摘要對不上畫面
        rotMenu = { rf, kind: 'group' }; rotMenuTop = 0;
        wireRotFilter(f3); rotRedraw();
      });
      /* 第二層：勾族群＝真的改 `ROT.groups`（兩張圖一起篩），右邊的 → 才是進族群頁。
         放大視窗那一排只做「切換＋重畫」—— `pickGroup` 還會去展開排行卡下方的成分股面板，
         而那張面板整個被遮罩蓋住，使用者看不到，等於按了沒反應。*/
      $$('.rotdd[data-dd="group"] .ddlist input[type="checkbox"]', box).forEach(c => c.onchange = () => {
        rotMenu = { rf, kind: 'group' };         // 複選：勾完不收起來
        const gid = c.dataset.g;
        if (zoom) { rotToggleGroup(gid); wireRotFilter(f3); rotRedraw(); } else pickGroup(gid);
      });
      /* 「→ 進族群頁」刻意放在 `<label>` 外面：放在裡面的話點它會連帶觸發 label
         把 checkbox 也勾掉（瀏覽器的原生行為，不是靠監聽器擋得掉的）。*/
      $$('.rotdd[data-dd="group"] .ddopt .go', box).forEach(a => a.onclick = () => { rotCloseMenus(); });
      const all = box.querySelector('.dd-all');
      if (all) all.onclick = () => {
        ROT.groups = ROT.groups || new Set();
        sub.forEach(g => ROT.groups.add(g.gid));
        saveRotSel(); rotMenu = { rf, kind: 'group' }; wireRotFilter(f3); rotRedraw();
      };
      const none = box.querySelector('.dd-none');
      if (none) none.onclick = () => {
        if (ROT.groups) { sub.forEach(g => ROT.groups.delete(g.gid)); if (!ROT.groups.size) ROT.groups = null; }
        saveRotSel(); rotMenu = { rf, kind: 'group' }; wireRotFilter(f3); rotRedraw();
      };
      const t10 = box.querySelector('.rot-top10');
      if (t10) t10.onchange = () => { ROT.topOnly = t10.checked; wireRotFilter(f3); rotRedraw(); };
      const clr = box.querySelector('.rot-clear');
      if (clr) clr.onclick = () => {
        ROT.chain = ''; ROT.groups = null; ROT.topOnly = false;
        rotMenu = null;
        saveRotSel(); wireRotFilter(f3); rotRedraw();
      };
    });
  }

  /* 換了產業鏈就把不屬於這條鏈的勾選丟掉。
     理由是「按鈕上的摘要要跟畫面一致」：留著別鏈的族群，`rotPickSet()` 取交集之後會變成空集合
     （＝退回全部），但按鈕上還寫著「已選 3 個」—— 使用者會以為圖壞了。*/
  function rotPruneGroups() {
    if (!ROT.chain || !ROT.groups) return;
    [...ROT.groups].forEach(g => { if ((rotGroupMeta[g] || {}).chain !== ROT.chain) ROT.groups.delete(g); });
    if (!ROT.groups.size) ROT.groups = null;
    saveRotSel();
  }

  /* 收掉所有打開的下拉（點別處、Esc、換頁都會走這裡）。
     ★ 一定要對「全站所有 .rotdd」下手，不是只對某一個 box ——
       放大視窗開著時卡片那排也在 DOM 裡，只收一邊會留下一個關不掉的浮層。*/
  function rotCloseMenus() {
    rotMenu = null;
    $$('.rotdd').forEach(dd => {
      dd.classList.remove('open');
      const p = dd.querySelector('.ddpanel'); if (p) p.hidden = true;
      const b = dd.querySelector('.ddbtn'); if (b) b.setAttribute('aria-expanded', 'false');
    });
  }
  /* ★ 2026-10-04 共用：可搜尋的族群多選下拉（.rotdd.msdd）。
     原本只寫在週期統計（#seasonGroupDD）裡；Andy 要「站上均線走勢」也改成同一套，所以抽出來兩邊共用一份，
     不再各寫一份（以後一邊修 bug 另一邊不會漏）。
     · 按鈕、搜尋框、全選／全不選的事件只掛一次（dd._ms 記住），之後每次只 sync() 重建清單與摘要 ——
       勾一個不會把面板關掉、搜尋字與捲動位置都留著。
     · 狀態一律在呼叫端：這裡只回報「勾了哪個」「全選了哪些（目前看得到的）」，不自己存任何東西。
     cfg：menu（rotMenu 的值）、onToggle(input)、onAll(看得到的名字)、onNone(有搜尋字時＝看得到的名字，否則 null)、
          headMatch(q)（清單頂端固定列在搜尋時要不要留，例如週期統計的「平均」）。
     sync({ head, rows:[{name,on,color,val,valTitle,badge,title,href}], count, label, n })。*/
  function msDD(dd, cfg) {
    if (dd._ms) { dd._ms.cfg = cfg; return dd._ms; }
    const btn = dd.querySelector('.ddbtn'), pan = dd.querySelector('.ddpanel');
    const qi = dd.querySelector('.sndd-q'), lst = dd.querySelector('.ddlist');
    const api = { cfg, q: '' };
    dd._ms = api;
    btn.onclick = (ev) => {
      ev.stopPropagation();
      const willOpen = pan.hidden;
      rotCloseMenus();
      if (willOpen) { rotMenu = api.cfg.menu; pan.hidden = false; dd.classList.add('open'); btn.setAttribute('aria-expanded', 'true'); }
    };
    dd.onkeydown = (ev) => { if (ev.key === 'Escape') { ev.stopPropagation(); rotCloseMenus(); btn.focus(); } };
    const filter = () => {
      const k = api.q.toLowerCase();
      $$('.ddopt[data-n]', lst).forEach(o => { o.style.display = !k || o.dataset.n.toLowerCase().includes(k) ? '' : 'none'; });
      $$('.ddopt[data-headrow]', lst).forEach(o => { o.style.display = !k || (api.cfg.headMatch && api.cfg.headMatch(api.q)) ? '' : 'none'; });
    };
    const vis = () => $$('.ddopt[data-n]', lst).filter(o => o.style.display !== 'none').map(o => o.dataset.n);
    qi.oninput = () => { api.q = qi.value.trim(); filter(); };
    dd.querySelector('.dd-all').onclick = () => api.cfg.onAll(vis());
    dd.querySelector('.dd-none').onclick = () => api.cfg.onNone(api.q ? vis() : null);
    lst.addEventListener('change', (ev) => { const c = ev.target; if (c && c.type === 'checkbox') api.cfg.onToggle(c); });
    api.reset = () => { api.q = ''; qi.value = ''; lst.scrollTop = 0; };
    api.sync = (o) => {
      const top = lst.scrollTop;
      lst.innerHTML = (o.head || '') + o.rows.map(r =>
        `<div class="ddopt chk${r.on ? ' on' : ''}" data-n="${fmt.esc(r.name)}" style="--c:${r.color}"${r.title ? ` title="${fmt.esc(r.title)}"` : ''}>`
        + `<label><input type="checkbox" data-n="${fmt.esc(r.name)}"${r.on ? ' checked' : ''}><span class="nm">${fmt.esc(r.name)}</span>`
        + (r.badge || '') + `<em${r.valTitle ? ` title="${fmt.esc(r.valTitle)}"` : ''}>${r.val}</em></label>`
        + (r.href ? `<a class="go" href="${r.href}" title="進族群頁">→</a>` : '') + '</div>').join('');
      lst.scrollTop = top;
      $$('.go', lst).forEach(a => a.onclick = () => rotCloseMenus());
      filter();
      dd.querySelector('.sndd-n').textContent = o.count;
      dd.querySelector('.ddbtn b').textContent = o.label;
      dd.dataset.n = o.n;
    };
    return api;
  }
  /* 下拉旁邊的已選標籤（色點＋名字＋✕，點一下拿掉那一個）。pre＝排在最前面、不能拿掉的固定標籤（例如「平均」）。*/
  function msTags(box, items, onRemove, pre) {
    box.innerHTML = (pre || '') + items.map(it =>
      `<button type="button" class="snk" data-n="${fmt.esc(it.name)}" style="--c:${it.color}" title="${it.title ? fmt.esc(it.title) : `從比較中拿掉 ${fmt.esc(it.name)}`}"><i></i>${fmt.esc(it.name)}<b aria-hidden="true">×</b></button>`).join('');
    $$('button.snk', box).forEach(b => b.onclick = () => onRemove(b.dataset.n));
  }
  // 點面板以外的地方就收起來；Esc 不管焦點在哪都收得掉（面板裡的 Esc 由 dd.onkeydown 先接走）
  document.addEventListener('click', (e) => {
    if (!rotMenu) return;
    if (e.target && e.target.closest && e.target.closest('.rotdd')) return;
    rotCloseMenus();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && rotMenu) rotCloseMenus(); });

  /* 選擇要記住（Andy 的驗收會檢查 localStorage 真的寫進去）。
     只存「使用者自己勾的」兩組，seg 與前 10 大是一眼就看得出來的狀態，不必記。*/
  function saveRotSel() {
    try {
      localStorage.setItem('tw.rot.filter', JSON.stringify({
        groups: ROT.groups ? [...ROT.groups] : null,
      }));
    } catch (e) { /* 私密視窗 */ }
  }
  (function loadRotSel() {
    try {
      const o = JSON.parse(localStorage.getItem('tw.rot.filter') || 'null');
      if (o && o.groups && o.groups.length) ROT.groups = new Set(o.groups);
      /* ★ 2026-09-21：舊版存進去的 `stocks` 直接忽略（個股篩選已移除）。
         不用特地去刪那個鍵 —— 這裡不讀它，它就不會再影響任何東西；
         主動刪反而會在使用者同時開著舊分頁時互相打架。*/
    } catch (e) { /* 忽略壞掉的值 */ }
  })();

  /* A4 第 7 條的後半：「新增軌跡是可以開啟關閉」。
     關掉之後線還在（series 數量不變，highlightClock 認 gid 的那段就不用改），
     只是資料清空 —— 所以「軌跡有沒有關掉」量的是**點數**，不是 series 數。*/
  function wireRotTrailToggle(redraw, boxId) {
    const box = $('#' + (boxId || 'rotTools')); if (!box) return;
    /* ★ class 不用 id：卡片與放大視窗各有一個軌跡開關，
       同一個 id 出現兩次的話 getElementById 只會抓到第一個，另一個就變成按了沒反應
       （這正是 Andy 說的「放大之後的功能都沒反應」那一類的坑）。*/
    /* ★ 2026-09-24（Andy：「把顯示軌跡 旁邊的 焦點 全部拿掉，沒必要」「所有內容 已經有說明 就把表上補充文字拿掉」）：
       只剩兩個勾選框 —— 「顯示腳印」（原「顯示軌跡」，軌跡改畫成小腳印）與「水波」。
       「焦點｜全部」那組鈕、以及旁邊那一長句「大圈＝你選的那一天；線＝牠已經走過的那一段…」都拿掉，
       讀法寫在「怎麼看 ?」裡。class 沿用 .rot-trail（卡片與放大視窗各一份，驗收也認它）。*/
    // 2026-10-06：順序 軌跡｜腳印｜水波｜掃描（Andy：軌跡與腳印分開兩個勾選）
    box.innerHTML = '<label class="rotchk" title="把這段期間走過的路連成一條細線"><input type="checkbox" class="rot-line"'
      + (ROT.line ? ' checked' : '') + '>顯示軌跡</label>'
      + '<label class="rotchk" title="沿路畫出這段期間走過的小腳印：越新越清楚，最新那一步就是現在的點"><input type="checkbox" class="rot-trail"'
      + (ROT.trail ? ' checked' : '') + '>顯示腳印</label>'
      + '<label class="rotchk" title="點移動時（回放、即時更新）在出發的位置泛起水波紋；靜止時不會冒"><input type="checkbox" class="rot-ripple"'
      + (ROT.ripple ? ' checked' : '') + '>水波</label>'
      /* 掃描：淡淡的雷達光束繞盤一圈、掃到的點冒一圈聲納（桌機才有；手機這一版不動，CSS 在 ≤820px 把它藏起來）*/
      + '<label class="rotchk rot-scanlbl" title="淡淡的雷達掃描光束繞著盤轉，掃到的族群冒一圈聲納；系統開了「減少動態效果」時不會轉"><input type="checkbox" class="rot-scan"'
      + (ROT.scan ? ' checked' : '') + '>掃描</label>';
    // 兩邊（卡片／放大視窗）的狀態要一致，所以一律同步全部的 .rot-trail／.rot-ripple
    const sync = () => {
      $$('.rot-trail').forEach(x => { x.checked = ROT.trail; });
      $$('.rot-line').forEach(x => { x.checked = ROT.line; });
      $$('.rot-ripple').forEach(x => { x.checked = ROT.ripple; });
      $$('.rot-scan').forEach(x => { x.checked = ROT.scan; });
    };
    const c = $('.rot-trail', box);
    if (c) c.onchange = () => {
      ROT.trail = c.checked; sync(); redraw();
      try { localStorage.setItem('tw.rot.feet', ROT.trail ? '1' : '0'); } catch (e) { /* 私密視窗：這次瀏覽有效就好 */ }
      /* ★ 2026-09-28（Andy：「首頁 -> 資金輪盤不需要標示軌跡，只要標示點即可」）：
         以前總覽小輪盤讀同一個偏好，這裡要把總覽標成「沒畫過」或當場重畫。現在總覽一律只畫點（DECISIONS #274），
         這個開關只管資金流向頁（與它的放大視窗），總覽不必跟著重畫。*/
    };
    const ln = $('.rot-line', box);
    if (ln) ln.onchange = () => {
      ROT.line = ln.checked; sync(); redraw();
      try { localStorage.setItem('tw.rot.line', ROT.line ? '1' : '0'); } catch (e) { /* 私密視窗：這次瀏覽有效就好 */ }
    };
    const rp = $('.rot-ripple', box);
    if (rp) rp.onchange = () => {
      ROT.ripple = rp.checked;
      try { localStorage.setItem('tw.rot.ripple', ROT.ripple ? '1' : '0'); } catch (e) { /* 私密視窗：這次瀏覽有效就好 */ }
      sync();
      // 關掉時已經在擴散的那幾圈也一起收掉（不必等它自己淡出）
      if (!ROT.ripple) ['rotClock', 'zoomBody'].forEach(i => { const e2 = document.getElementById(i); if (e2 && e2._rip) { e2._rip.list = []; const cv = e2.querySelector(':scope > canvas.rotripple'); if (cv) { const g = cv.getContext('2d'); if (g) g.clearRect(0, 0, cv.width, cv.height); } } });
    };
    const sc = $('.rot-scan', box);
    if (sc) sc.onchange = () => {
      ROT.scan = sc.checked;
      try { localStorage.setItem('tw.rot.scan', ROT.scan ? '1' : '0'); } catch (e) { /* 私密視窗：這次瀏覽有效就好 */ }
      sync();
      // 不必整張重畫：只切疊層的開關（開→迴圈接著轉；關→下一幀自己清掉）
      let reduce = false; try { reduce = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { /* 舊瀏覽器 */ }
      ['rotClock', 'zoomBody'].forEach(i => { const e2 = document.getElementById(i); if (e2 && e2._fx) rotFxScan(e2, rotScanOn(i, false, reduce), false); });
    };
    sync();
  }

  /* ================================================================ 兩階段下鑽（Andy 2026-09-21）
     他的原話：「"輪動時鐘" &"資金分流樹" 會分兩階段，第一階段式顯示族群，
     而點擊族群後可以顯示對應個股，也可以點擊，並顯示在圖上，
     一樣維持有既有功能，以上止差別資訊完整度」。

       階段一　圖上是族群（＝原本的樣子；篩選／播放／看哪一天／軌跡／放大／族群晶片全部沒動）
       階段二　點族群（時鐘上的點、資金分流樹的節點、排行的長條、下方的族群晶片都算）
               → 在圖旁邊列出它的成分股，依成交值排序
       階段三　點成分股 → 那一檔**畫到圖上**：時鐘多一顆空心圓＋虛線軌跡、
               資金分流樹在它所屬的族群底下多一個葉節點。再點一次拿掉。
       回到階段一　麵包屑的「全部族群」、點面板以外的地方（2026-09-24 起取代「收起 ✕」）、或按 ESC。

     ★ 兩張圖共用**同一份**狀態與同一個返回機制（不是各寫一套）——
       它們在同一頁、講的是同一批族群；各記各的話，使用者在時鐘下鑽了晶圓代工、
       滑到資金分流樹卻停在別的族群，他會以為其中一張壞了。
     ★ 清單沿用全站的 `.hpanel` / `.hpanel .ms`（固定高度＋自己的捲軸），
       不另開第三種清單樣式 —— 那正是 E3「兩份長得一樣、行為卻不同的清單」的教訓。*/
  const SKLINK = { hov: null, lock: null };   // 資金分流樹 ⇄ 資金流向排名的連動狀態（說明在 skLinkPaint 那一段）
  const DRILL = {
    gid: null, name: '', stocks: new Set(),
    data: null,           // rrg_members.json（下鑽時才抓）
    state: '',            // ''｜loading｜ok｜fail
    notes: {},            // panelId → 那個面板專屬的一行說明（例如資金分流樹的「這一天」）
    /* ★ 2026-09-21（Andy：「當點擊 AI 伺服器第一個 Node 右邊應當顯示 AI 伺服器，
       並下面多出裡面還蓋族群，並且都具備下拉選單可以看個股」）——
       多一個「產業鏈」階段。以前只有「族群 → 個股」兩階，點產業鏈節點右邊什麼都不會發生，
       等於圖上最粗的那幾個點是死的。
       chain 與 gid 可以同時有值：那代表「從 AI 伺服器鏈點進 CCL 銅箔基板」，
       麵包屑要寫成「‹ AI 伺服器 › CCL 銅箔基板」，返回鍵回到鏈而不是直接關掉 ——
       「點擊優先在原地展開」的另一面是「返回也要一階一階回」。*/
    chain: null,          // 產業鏈 id（cid）
    chainName: '',
    chainRows: [],        // [{gid, name, v, share, chg}]：點下去那一刻的族群排序快照
    open: new Set(),      // 鏈模式下被展開（下拉）的族群 gid
  };
  // 哪一個面板服務哪一張圖（兩個都吃同一份 DRILL）
  const DRILL_PANELS = ['rankPanel', 'sankeyPanel'];

  /* 個股的輪動座標是**獨立一支 JSON**，而且下鑽時才抓（lazy load）。
     為什麼不併進 flow_v3：那一份是進站就要載的，把 36 族群 × 10 檔 × 31 天塞進去，
     連只想看總覽的人都要多等它。*/
  function drillLoad() {
    if (DRILL.state === 'ok' || DRILL.state === 'loading') return Promise.resolve(DRILL.data);
    DRILL.state = 'loading';
    return load('rrg_members', { fallback: null }).then(d => {
      DRILL.data = (d && typeof d === 'object' && !Array.isArray(d)) ? d : null;
      DRILL.state = DRILL.data ? 'ok' : 'fail';
      return DRILL.data;
    });
  }
  // 這個族群「畫得上去」的個股：code → 它的座標與軌跡（後端算不出來的根本不會出現）
  function drillMembers(gid) {
    const out = {};
    ((DRILL.data || {})[gid] || []).forEach(x => { out[String(x.code)] = x; });
    return out;
  }
  /* 已經被畫到圖上的個股，**形狀和族群的 rotRows() 一模一樣**。
     故意共用同一個形狀：時鐘的回放、軌跡、正規化尺度全部是照那個形狀寫的，
     個股再長一套的話兩邊遲早走鐘（後端的 rrg_axes 也是同一個理由）。*/
  function drillRotRows() {
    if (!DRILL.gid || !DRILL.stocks.size) return [];
    const mm = drillMembers(DRILL.gid);
    const out = [];
    DRILL.stocks.forEach(code => {
      const x = mm[String(code)];
      if (!x || x.x == null || x.y == null) return;      // 樣本不足的不畫（後端也不輸出）
      out.push({
        gid: 'stk:' + code, code: String(code), name: x.name || String(code),
        lbl: (x.name || code) + ' ' + code, share: x.share || 0, trail: x.trail || [],
        rs: x.x, mo: x.y, stage: x.quadrant || stageOf(x.x, x.y), was: null, moved: false,
        isStock: true, gidOf: DRILL.gid, gname: DRILL.name, has_page: !!x.has_page,
      });
    });
    return out;
  }

  /* keepChain＝這一次下鑽是「從產業鏈面板點進去的」，麵包屑要保留上一階。
     其餘入口（族群晶片、圖上的族群節點、輪動時鐘）都是直接跳到族群那一階，
     這時候要把鏈清掉 —— 不清的話麵包屑會寫著一條你根本沒點過的鏈。*/
  function drillOpen(gid, gname, note, panelId, keepChain) {
    if (!gid) return;
    SKLINK.lock = null; SKLINK.hov = null;               // 展開成分股之後右欄換成面板，排名列的鎖定一起收掉
    gid = String(gid);
    if (!keepChain && DRILL.chain) { DRILL.chain = null; DRILL.chainName = ''; DRILL.chainRows = []; DRILL.open = new Set(); }
    const same = DRILL.gid === gid;
    const had = DRILL.stocks.size;
    if (panelId) DRILL.notes[panelId] = note || '';
    else if (note != null) DRILL.notes.rankPanel = note;
    DRILL.gid = gid;
    DRILL.name = gname || L.gname[gid] || gid;
    // 換族群就把上一個族群畫上去的個股清掉：盤上混著兩個族群的成分股就分不出誰是誰了
    if (!same) DRILL.stocks = new Set();
    renderDrillPanels();
    if (DRILL.state !== 'ok') drillLoad().then(() => renderDrillPanels());
    if (!same && had) drillRedraw();                     // 只有真的少掉點才需要重畫
  }

  /* 點產業鏈節點：右邊列出「這條鏈底下的族群」，每一列可以就地展開看個股。
     rows 是點下去那一刻算好的快照（值來自目前這一天的桑基資料），
     不在面板裡自己再算一次 —— 面板要是自己算，拖時間軸時兩邊就會對不起來。*/
  function drillOpenChain(cid, cname, rows, note, panelId) {
    if (!cid) return;
    SKLINK.lock = null; SKLINK.hov = null;
    const same = DRILL.chain === cid;
    const had = DRILL.stocks.size;
    if (panelId) DRILL.notes[panelId] = note || '';
    DRILL.chain = String(cid);
    DRILL.chainName = cname || String(cid);
    DRILL.chainRows = rows || [];
    if (!same) DRILL.open = new Set();
    // 回到「整條鏈」這一階：族群層級的聚焦與畫上圖的個股都要收掉，不然圖上會留著上一階的殘影
    DRILL.gid = null; DRILL.name = ''; DRILL.stocks = new Set();
    renderDrillPanels();
    if (had) drillRedraw();
  }

  /* 回到階段一。三個入口（麵包屑／點面板外面（dismissable）／ESC）都走這一支，
     所以「返回之後圖上剩下什麼」只有一種答案。*/
  function drillClose() {
    const had = DRILL.stocks.size;
    SKLINK.lock = null; SKLINK.hov = null;
    DRILL.gid = null; DRILL.name = ''; DRILL.stocks = new Set(); DRILL.notes = {};
    DRILL.chain = null; DRILL.chainName = ''; DRILL.chainRows = []; DRILL.open = new Set();
    const rpWas = !!($('#rankPanel') && !$('#rankPanel').hidden);
    DRILL_PANELS.forEach(id => { const b = $('#' + id); if (b) { b.hidden = true; b.dataset.gid = ''; b.dataset.sig = ''; } });
    if (rpWas) rotSideChanged();
    // 排行的「只亮這一個族群」與資金分流樹的聚焦也一起還原，不然圖上會留著壓暗的殘影
    if (rankSel) { rankSel = null; highlightClock(null); }
    if (chipSel.sankey) chipSel.sankey = null;
    /* 審查 R2 #43：按 Esc／點背景回到整張圖時，下拉第一層也要回到「全部」——
       以前只清了選取，按鈕上仍寫「產業鏈：半導體」＋「清除」，圖和下拉對不上。renderSankey 會用這個值重畫那一排。*/
    ddChain.sankey = '';
    if (sankeyState) { sankeySel = null; renderSankey(sankeyState.sd, sankeyState.k, null); }
    if (had) drillRedraw();
  }

  /* 從族群那一階退回產業鏈那一階（麵包屑左邊那顆鈕）。
     圖上的聚焦也要跟著從 {gid} 換成 {chain}，不然清單回到整條鏈、圖卻還壓著只看一個族群。*/
  function drillBackToChain() {
    const cid = DRILL.chain; if (!cid) return drillClose();
    const had = DRILL.stocks.size;
    DRILL.gid = null; DRILL.name = ''; DRILL.stocks = new Set();
    const rank = $('#rankPanel'); if (rank) { rank.hidden = true; rank.dataset.gid = ''; rank.dataset.sig = ''; }
    if (rankSel) { rankSel = null; highlightClock(null); }
    chipSel.sankey = null;
    renderDrillPanels();
    if (sankeyState) { sankeySel = { chain: cid }; renderSankey(sankeyState.sd, sankeyState.k, { chain: cid }); }
    else if (had) drillRedraw();
  }

  function drillToggleStock(code) {
    code = String(code);
    if (DRILL.stocks.has(code)) DRILL.stocks.delete(code); else DRILL.stocks.add(code);
    renderDrillPanels();
    drillRedraw();
  }

  // 兩張圖一起重畫（狀態是共用的，只重畫一邊就會出現「另一邊沒跟上」）
  function drillRedraw() {
    try { if (typeof rotRedraw === 'function') rotRedraw(); } catch (e) { /* 時鐘還沒建好 */ }
    if (sankeyState) { try { renderSankey(sankeyState.sd, sankeyState.k, sankeySel); } catch (e) { /* 同上 */ } }
  }

  function renderDrillPanels() {
    const rp = $('#rankPanel'), was = !!(rp && !rp.hidden);
    DRILL_PANELS.forEach(renderDrillPanel);
    renderSankeyRank();
    const now = !!(rp && !rp.hidden);
    /* 成分股面板和象限面板在輪盤旁邊共用同一格（2026-09-24 夜）：成分股一開，象限面板就收起來 */
    if (now && rotStageOpen) { rotStageOpen = ''; rotQuadSync(); renderStagePanel(); }
    if (was !== now) rotSideChanged();
  }

  /* 階段〇：整條產業鏈。只有資金分流樹那一欄畫得出來（輪動時鐘的單位是族群，沒有鏈這一層），
     所以 rankPanel 在鏈模式下維持收起 —— 與其給它一份看起來像壞掉的空清單，不如不開。*/
  function renderDrillChainPanel(box, panelId) {
    const rows = DRILL.chainRows || [];
    const extra = DRILL.notes[panelId] || '';
    const sig = ['chain', DRILL.chain, rows.length, [...DRILL.open].sort().join(','), extra].join('|');
    if (box.dataset.sig === sig && !box.hidden) return;
    box.dataset.sig = sig; box.dataset.gid = '';
    const det = D.groups_detail || {};
    const li = rows.map(r => {
      const col = L.gcolor[r.gid] || CH.cyan;
      const on = DRILL.open.has(r.gid);
      const ms = ((det[r.gid] || {}).members || []).slice()
        .map(m => ({ ...m, tv: +m.turnover || 0 })).sort((a, b) => b.tv - a.tv);
      const sum = ms.reduce((s, m) => s + m.tv, 0) || 1;
      /* 族群那一列橫跨整排（grid-column:1/-1），所以它底下展開的個股會自己另起一行，
         而且還是走 .hpanel .ms 的多欄格線 —— 不用為了「下拉」另外發明一套版面。*/
      /* 兩行：第一行是「▸ 族群名　◎」，第二行才是數字。
         右欄只有 300px，硬擠成一行的話族群名會被折成「CCL 銅箔／基板」、
         「4 檔」還會被推到下一行 —— 看起來像壞掉（1440px 截圖量到的）。*/
      const head = `<a class="dp grow${on ? ' ison' : ''}" data-g="${fmt.esc(r.gid)}"`
        + ` style="border-color:${on ? col : 'transparent'};--c:${col}"`
        + ` title="${fmt.esc(r.name)}　${ms.length} 檔">`
        + `<span class="tw2">${on ? '▾' : '▸'}</span>`
        + `<span class="nm">${fmt.esc(r.name)}</span>`
        + `<span class="c go" data-only="1" title="只看這個族群（圖上其餘壓暗）">◎</span>`
        + `<span class="g">${fmt.yi(r.v)}　<b>${fmt.n(r.share * 100, 1)}%</b>`
        + (r.chg == null ? '' : `　<b class="${fmt.cls(r.chg)}">${fmt.pct(r.chg)}</b>`)
        + `　${ms.length} 檔</span></a>`;
      if (!on) return head;
      const kids = ms.length ? ms.map(m => {
        const code = String(m.code);
        return `<a class="dp sub" data-code="${fmt.esc(code)}" data-tv="${Math.round(m.tv)}"`
          + `${m.has_page ? ` href="#stock/${fmt.esc(code)}"` : ''} title="進個股頁">`
          + `<span>${fmt.esc(m.name || code)}</span><span class="c">${fmt.esc(code)}</span>`
          + `<span class="g">${fmt.yi(m.tv)}　${fmt.n(m.tv / sum * 100, 1)}%　`
          + `<b class="${fmt.cls(m.chg_pct)}">${fmt.pct(m.chg_pct)}</b></span></a>`;
      }).join('') : '<a class="dp sub muted">這個族群的成分股整理中</a>';
      return head + kids;
    }).join('');
    box.hidden = false;
    box.innerHTML = `<div class="hh">
        <button class="btn small" data-all="1" title="回到全部產業鏈">‹ 全部族群</button>
        <b>› ${fmt.esc(DRILL.chainName)}</b>
        <span class="m" title="◎＝圖上只看這個族群">${rows.length} 個族群 · 依成交值排序</span>
        </div>
      ${extra ? `<div class="note" style="margin:6px 0 0">${extra}</div>` : ''}
      ${rows.length ? `<div class="ms tree">${li}</div>` : '<div class="empty">這條產業鏈今天沒有量</div>'}`;
    drillDismiss();
    const all = box.querySelector('[data-all]'); if (all) all.onclick = () => drillClose();
    $$('.ms a.grow', box).forEach(a => {
      a.onclick = (e) => {
        e.preventDefault();
        const gid = a.dataset.g;
        // ◎ ＝ 走到下一階（族群），麵包屑保留「‹ AI 伺服器」這一層
        if (e.target && e.target.dataset && e.target.dataset.only) {
          if (panelId === 'sankeyPanel' && !skDrillOk(gid)) return;
          const r = (DRILL.chainRows || []).find(z => z.gid === gid) || {};
          drillOpen(gid, r.name || L.gname[gid] || gid, DRILL.notes[panelId], panelId, true);
          chipSel.sankey = gid;
          if (sankeyState) renderSankey(sankeyState.sd, sankeyState.k, { gid });
          return;
        }
        if (DRILL.open.has(gid)) DRILL.open.delete(gid); else DRILL.open.add(gid);
        renderDrillPanel(panelId);
      };
    });
  }

  /* 族群成分股（資金分流樹右欄）的列：206 範本的 D 款橫條 —— 名稱＋代號／右側 pp（紅增綠減）／
     第二行「占族群 X%・成交值 Y 億」／一條同色漸層橫條。橫條長度跟著目前的排序：依流入＝|pp|、依成交值＝占比。
     以代號為鍵就地更新（播放時不重建、寬度用 CSS 過渡）。*/
  function skMemRows(host, fm, mm, col) {
    if (!host) return;
    const rows = fm.rows, sum = fm.sum || 1, byTv = sankeyMemSort === 'tv';
    const mx = Math.max(1e-9, ...rows.map(r => byTv ? r.tv / sum : Math.abs(r.dpp || 0)));
    const keep = new Set(rows.map(r => String(r.code)));
    $$('a.skr-r', host).forEach(el => { if (!keep.has(el.dataset.code)) el.remove(); });
    rows.forEach((m, i) => {
      const code = String(m.code);
      let el = host.querySelector(`a.skr-r[data-code="${CSS.escape(code)}"]`);
      if (!el) {
        el = document.createElement('a'); el.className = 'dp skr-r'; el.dataset.code = code; el.setAttribute('role', 'listitem');
        if (m.has_page) el.href = '#stock/' + code;
        el.innerHTML = `<span class="i"></span><span class="n"><b></b><small><span class="c"></span>${m.has_page ? '<span class="go" title="進個股頁">個股 →</span>' : ''}</small></span>`
          + `<span class="v"><b class="d"></b><small></small></span><span class="bar"><i></i></span>`;
      }
      const on = DRILL.stocks.has(code), can = !!mm[code];
      el.classList.toggle('ison', on); el.classList.toggle('noplot', !can);
      if (on) el.style.setProperty('--c', col); else el.style.removeProperty('--c');
      el.title = can ? '點一下畫到圖上' : '上市未滿 50 個交易日';
      el.dataset.tv = Math.round(m.tv);
      el.querySelector('.i').textContent = i + 1;
      el.querySelector('.n b').textContent = (on ? '● ' : '') + (m.name || code);
      el.querySelector('.n .c').textContent = code;
      const d = el.querySelector('.v .d');
      d.textContent = m.dpp == null ? '—' : `${m.dpp > 0 ? '+' : ''}${fmt.n(m.dpp, 2)} pp`;
      d.className = 'd ' + fmt.cls(m.dpp); d.dataset.dpp = m.dpp == null ? '' : m.dpp.toFixed(3);
      el.querySelector('.v small').textContent = `占族群 ${fmt.n(m.tv / sum * 100, 1)}%・${fmt.yi(m.tv)}`;
      const bar = el.querySelector('.bar i');
      const up = (m.dpp || 0) >= 0;
      bar.className = up ? 'up' : 'down';
      bar.style.width = ((byTv ? m.tv / sum : Math.abs(m.dpp || 0)) / mx * 100).toFixed(1) + '%';
      if (host.children[i] !== el) host.insertBefore(el, host.children[i] || null);
    });
  }

  function renderDrillPanel(panelId) {
    const box = $('#' + panelId); if (!box) return;
    const gid = DRILL.gid;
    if (!gid && DRILL.chain && panelId === 'sankeyPanel') return renderDrillChainPanel(box, panelId);
    if (!gid) { box.hidden = true; box.dataset.gid = ''; box.dataset.sig = ''; return; }
    if (panelId === 'rankPanel' && !DRILL.chain && window.matchMedia && matchMedia('(min-width:821px)').matches
        && renderMergedSide(box)) return;
    const det = (D.groups_detail || {})[gid] || {};
    /* ★ 2026-10-07（Andy：「點進去的族群…是要依據資金流入狀況進行排名」）：
       資金分流樹旁的這一欄改吃 sankey_daily.members（人工族群全部成分股的逐日 1/n 成交值），
       跟著拉桿那一天算「占族群比重較前一交易日的變化（pp）」，預設依流入排序。
       收容桶（ind_*）沒有逐日個股資料 → 退回原本 groups_detail 的成交值排序（標題照寫「依成交值排序」）。*/
    const fm = panelId === 'sankeyPanel' ? sankeyMemFlow(gid) : null;
    const ms = fm ? fm.rows : (det.members || []).slice().map(m => ({ ...m, tv: +m.turnover || 0 }))
      .sort((a, b) => b.tv - a.tv);
    const mm = drillMembers(gid);
    const nRRG = Object.keys(mm).length;
    const extra = fm ? `口徑：成交值占族群比重，較前一交易日的變化（pp）· ${fm.day}` : (DRILL.notes[panelId] || '');
    /* ★ 播放中每 420ms／650ms 就會重畫一次圖，但這一欄的內容只跟
       「哪個族群 × 選了哪幾檔」有關。整份 196 列重建一次要 DOM 全換，
       不擋的話播放會跟著卡（sankeyStockPanel 當初就是為了這件事才加快取的）。*/
    const sig = [gid, DRILL.chain || '', [...DRILL.stocks].sort().join(','), DRILL.state, ms.length, extra,
      fm ? fm.k + sankeyMemSort : ''].join('|');
    if (box.dataset.sig === sig && !box.hidden) return;
    /* ★ 2026-10-07 晚（Andy：「在播放功能時，旁邊右側欄位都會先反灰」）：
       播放／拉桿換日時只有「哪一天」變了（族群、排序方式、已畫的個股都沒變）→ 不整塊 innerHTML 重建
       （整塊換掉的那一幀清單是空的、捲動位置歸零，看起來就是閃一下變灰），改成以代號為鍵原地更新數字與橫條，
       寬度用 CSS 過渡。結構簽章（不含日期）一樣才走這條。*/
    const ssig = [gid, DRILL.chain || '', [...DRILL.stocks].sort().join(','), DRILL.state, sankeyMemSort].join('|');
    if (fm && !box.hidden && box.dataset.ssig === ssig && box.querySelector('.ms.skr-l')) {
      box.dataset.sig = sig;
      skMemRows(box.querySelector('.ms.skr-l'), fm, drillMembers(gid), L.gcolor[gid] || CH.cyan);
      const hm = box.querySelector('.hh .m'); if (hm) hm.firstChild.textContent = `${ms.length} 檔 · ${sankeyMemSort !== 'tv' ? '依流入排序' : '依成交值排序'}`;
      const nt = box.querySelector('.note .k'); if (nt) nt.textContent = extra;
      return;
    }
    box.dataset.ssig = fm ? ssig : '';
    box.dataset.sig = sig; box.dataset.gid = String(gid);
    const sum = fm ? (fm.sum || 1) : (ms.reduce((s, m) => s + m.tv, 0) || 1);
    const gname = DRILL.name || det.group_name || gid;
    const col = L.gcolor[gid] || CH.cyan;
    /* 拿不到個股輪動資料時**不要讓整張圖變空白**，也不要默默什麼都不做 ——
       清單照列（那一份來自 groups_detail，本來就在），只是講清楚畫不上去而已。*/
    const warn = DRILL.state === 'loading' ? '個股輪動資料載入中…'
      : DRILL.state === 'fail' ? '尚無個股輪動資料，僅列清單'
        : nRRG ? '' : '尚無個股輪動資料，僅列清單';
    box.hidden = false;
    box.classList.remove('merged');
    box.innerHTML = `<div class="hh">
        <button class="btn small" data-all="1" title="${DRILL.chain ? '回到「' + fmt.esc(DRILL.chainName) + '」這條產業鏈' : '回到只看族群'}">‹ ${DRILL.chain ? fmt.esc(DRILL.chainName) : '全部族群'}</button>
        <b>› ${fmt.esc(gname)}</b>
        <span class="m" title="空心圓＝畫到圖上的個股"><span>${ms.length} 檔 · ${fm && sankeyMemSort !== 'tv' ? '依流入排序' : '依成交值排序'}</span>${DRILL.stocks.size ? ` · 已畫上圖 ${DRILL.stocks.size} 檔` : ''}</span>
        <span class="sp"></span>
        <a class="pill cyan" href="#industry/group/${fmt.esc(gid)}">進族群頁 →</a></div>
      ${fm ? `<div class="seg skms" role="tablist" aria-label="成分股排序"><button type="button" data-ms="flow" class="${sankeyMemSort === 'tv' ? '' : 'on'}">依流入</button><button type="button" data-ms="tv" class="${sankeyMemSort === 'tv' ? 'on' : ''}">依成交值</button></div>` : ''}
      ${extra || warn ? `<div class="note" style="margin:6px 0 0"><span class="k">${extra}</span>${extra && warn ? '<br>' : ''}${warn ? `<span class="muted">${warn}</span>` : ''}</div>` : ''}
      ${fm ? (ms.length ? '<div class="ms skr-l" role="list"></div>' : '<div class="empty">這一天成分股都沒有成交值</div>')
      : ms.length ? `<div class="ms">${ms.map(m => {
        const code = String(m.code);
        const on = DRILL.stocks.has(code);
        const can = !!mm[code];
        return `<a data-code="${fmt.esc(code)}" data-tv="${Math.round(m.tv)}"${m.has_page ? ` href="#stock/${fmt.esc(code)}"` : ''}`
          + ` class="dp${on ? ' ison' : ''}${can ? '' : ' noplot'}"${on ? ` style="border-color:${col};background:${hexA(col, .18)}"` : ''}`
          + ` title="${can ? '' : '上市未滿 50 個交易日'}">`
          + `<span>${on ? '● ' : ''}${fmt.esc(m.name || code)}</span><span class="c">${fmt.esc(code)}</span>`
          + (fm ? `<span class="g">${fmt.yi(m.tv)}　${fmt.n(m.tv / sum * 100, 1)}%　<b class="${fmt.cls(m.dpp)}" data-dpp="${m.dpp == null ? '' : m.dpp.toFixed(3)}">${m.dpp == null ? '—' : (m.dpp > 0 ? '+' : '') + fmt.n(m.dpp, 1) + ' pp'}</b></span>`
            : `<span class="g">${fmt.yi(m.tv)}　${fmt.n(m.tv / sum * 100, 1)}%　<b class="${fmt.cls(m.chg_pct)}">${fmt.pct(m.chg_pct)}</b></span>`)
          + (m.has_page ? '<span class="c go" title="進個股頁">→</span>' : '') + '</a>';
      }).join('')}</div>` : '<div class="empty">尚無成分股資料</div>'}`;
    box.classList.toggle('skrank', !!fm);
    if (fm && ms.length) skMemRows(box.querySelector('.ms.skr-l'), fm, mm, col);
    drillDismiss();
    /* 返回鍵一次只退一階：從鏈點進來的就退回鏈，直接點族群進來的才整個關掉。
       一次退到底的話，Andy 從 AI 伺服器鏈點進 CCL 之後想回去看隔壁族群，
       得重新在圖上找到那個節點再點一次 —— 那正是「不要動不動就把人帶離現場」。*/
    const all = box.querySelector('[data-all]');
    if (all) all.onclick = () => { if (DRILL.chain) return drillBackToChain(); drillClose(); };
    $$('.skms button', box).forEach(b => b.onclick = (e) => {
      e.stopPropagation();
      sankeyMemSort = b.dataset.ms === 'tv' ? 'tv' : 'flow';
      try { localStorage.setItem('tw.sankey.msort', sankeyMemSort); } catch (e2) { /* 私密視窗 */ }
      renderDrillPanel(panelId);
    });
    if (fm) box.querySelector('.ms') && (box.querySelector('.ms').onclick = (e) => {
      const a = e.target.closest('a[data-code]'); if (!a) return;
      e.preventDefault();
      const code = a.dataset.code;
      if (e.target.closest('.go')) return goStock(code);
      if (!drillMembers(DRILL.gid)[code]) return;
      drillToggleStock(code);
    });
    if (!fm) $$('.ms a', box).forEach(a => {
      a.onclick = (e) => {
        e.preventDefault();                    // 點整列＝畫到圖上，不是跳頁
        const code = a.dataset.code;
        if (e.target && e.target.classList.contains('go')) return goStock(code);
        // 沒有座標就不要假裝畫得上去（樣本不足要標示，不可以給一個假的點）
        if (!drillMembers(DRILL.gid)[code]) return;
        drillToggleStock(code);
      };
    });
  }

  /* ★ 2026-09-25（Andy：「這邊版面要優化，佔太多空間；點擊領先時，裡面的 HPC 會有下拉清單可以看個股資訊，
       這兩張圖合併，並調整適當大小」）：
     以前點象限 → 右欄是族群表；點族群 → 整欄換成另一張成分股面板，每檔一張大空卡，5 檔就撐滿整欄。
     使用者要在兩張面板之間來回，而且一換面板就看不到「這個族群在這一段裡排第幾」。
     現在只有一張表：族群所在象限的族群表，被點的那一列**就地展開**成一行一檔的成分股小表。
     · 同時只展開一列（DRILL.gid 只有一個）；點另一列＝換過去，點自己＝收回象限表。
     · 點名稱＝畫到盤上（原本那條 drillToggleStock）、點 → ＝進個股頁。
     · 找不到這個族群的象限（例如不在輪動資料裡）回傳 false，退回舊的卡片面板，不給一張空表。
     · 只在 >820px 做；手機維持舊面板（Andy 這一批只要求桌機）。
     · 容器仍是 #rankPanel，所以 dismissable／Esc／drillActive 全部沿用，不另起一套關閉邏輯。*/
  function renderMergedSide(box) {
    const gid = DRILL.gid;
    const all = rotStageAll();
    const me = all.find(r => r.gid === gid);
    if (!me || !STAGE[me.stage]) return false;
    const k = me.stage, s = STAGE[k];
    const list = all.filter(r => r.stage === k);
    const el0 = $('#rotClock');
    const onW = new Set(((el0 && el0._rotHov && el0._rotHov.top) || []).filter(r => !r.isStock).map(r => r.gid));
    const det = (D.groups_detail || {})[gid] || {};
    const ms = (det.members || []).slice().map(m => ({ ...m, tv: +m.turnover || 0 })).sort((a, b) => b.tv - a.tv);
    const mm = drillMembers(gid);
    const sig = ['m', gid, k, list.map(r => r.gid).join(','), [...DRILL.stocks].sort().join(','), DRILL.state, ms.length].join('|');
    if (box.dataset.sig === sig && !box.hidden) return true;
    box.dataset.sig = sig; box.dataset.gid = String(gid);
    const sum = ms.reduce((a, m) => a + m.tv, 0) || 1;
    const col = L.gcolor[gid] || CH.cyan;
    const warn = DRILL.state === 'loading' ? '個股輪動資料載入中…'
      : (DRILL.state === 'fail' || !Object.keys(mm).length) ? '尚無個股輪動資料，僅列清單' : '';
    const mem = `<li class="mem"><div class="mt">${ms.length ? ms.map(m => {
      const code = String(m.code), on = DRILL.stocks.has(code), can = !!mm[code];
      return `<div class="mr${on ? ' ison' : ''}${can ? '' : ' noplot'}" data-code="${fmt.esc(code)}"${on ? ` style="--c:${col}"` : ''}>`
        + `<span class="nm" title="${can ? '' : '上市未滿 50 個交易日'}">${on ? '● ' : ''}${fmt.esc(m.name || code)}</span>`
        + `<span class="c">${fmt.esc(code)}</span><span class="v">${fmt.yi(m.tv)}</span><span class="v">${fmt.n(m.tv / sum * 100, 1)}%</span>`
        + `<b class="v ${fmt.cls(m.chg_pct)}">${fmt.pct(m.chg_pct)}</b>`
        + (m.has_page ? `<a class="go" href="#stock/${fmt.esc(code)}" title="進個股頁">→</a>` : '<span></span>') + '</div>';
    }).join('') : '<div class="mr none muted">這個族群的成分股整理中</div>'}</div>${warn ? `<div class="mw muted">${warn}</div>` : ''}</li>`;
    box.hidden = false;
    box.classList.add('merged');
    box.innerHTML = `<div class="ph"><button class="btn small" data-all="1" title="回到只看族群">‹ 全部族群</button>
        <i style="background:${s.color}"></i><b style="color:${s.color}">${s.name}</b><span class="n">${list.length} 個族群</span>
        <span class="sp"></span><a class="pill cyan" href="#industry/group/${fmt.esc(gid)}">進族群頁 →</a></div>
      <div class="sd muted">${DRILL.stocks.size ? `已畫 ${DRILL.stocks.size} 檔` : ''}</div>
      <ul class="ms">${rotQuadRows(list, onW, gid, mem)}</ul>`;
    drillDismiss();
    box.querySelector('[data-all]').onclick = () => drillClose();
    $$('li[data-gid]', box).forEach(li => li.onclick = () => {
      const g = li.dataset.gid;
      if (g === DRILL.gid) { drillClose(); rotStageToggle(k); return; }   // 收起＝回到同一段的象限表
      const r = list.find(z => z.gid === g);
      drillOpen(g, (r && r.name) || L.gname[g] || g, '', 'rankPanel');
    });
    $$('.mr[data-code]', box).forEach(row => row.onclick = (e) => {
      if (e.target.closest('a.go')) return;                                // 讓連結自己走 #stock/<code>
      if (!drillMembers(DRILL.gid)[row.dataset.code]) return;
      drillToggleStock(row.dataset.code);
    });
    return true;
  }

  /* ESC 回到階段一。放大視窗開著時先讓它關（openZoom 自己綁了一個 ESC）——
     一次按下去兩件事同時發生，使用者會覺得「按一下跳太多」。*/
  /* ★ 2026-09-21：條件從「只看 DRILL.gid」放寬到「任何下鑽狀態」。
     以前只點了產業鏈（或只點了族群晶片做篩選）時 DRILL.gid 還是 null，
     按 ESC 完全沒反應 —— 使用者會以為圖卡住了。
     點桑基圖空白處走的也是這一支（Andy：「當點擊背景時會恢復 Default 狀態」），
     ESC 與空白處一定要是同一套，不要寫第二個「復原」。*/
  const drillActive = () => !!(DRILL.gid || DRILL.chain || sankeySel || DRILL.stocks.size);
  /* 下鑽面板（排行下面的 #rankPanel、資金分流樹旁邊的 #sankeyPanel）拿掉「收起 ✕」之後，
     「點外面就回到階段一」走全站那一份 dismissable。兩個面板是**同一份** DRILL 狀態的兩個出口，
     所以登記成一筆（also），點在其中一個裡面不會把另一個關掉。
     不算「點到外面」的地方（點了也不要把使用者畫上時鐘的個股清掉）：
       · 時間列／篩選列／即時狀態列 —— 按 ▶ 播放、拖時間軸本來就是「畫上去之後要做的事」
       · 象限卡與象限展開面板 —— 那是在同一張時鐘上換一個角度看
       · 桑基圖本身 —— 它點空白處本來就會 drillClose（DECISIONS：點背景＝ESC＝同一支），不重複做
     時鐘與排行圖**不在**例外裡：點到點／長條＝換族群（面板會重畫，不會被當成點外面），
     點到空白處＝回到階段一，和桑基圖點空白一致。*/
  function drillDismiss() {
    dismissable($('#rankPanel'), () => { if (drillActive()) drillClose(); }, {
      also: [$('#sankeyPanel')],
      ignore: ['#flowRotTime', '#flowRotFilter', '#rotLive', '.rotquads', '#stagePanel', '#sankeyWrap',
        '#sankeyDays', '#sankeyLive', '.rotdd'],   // 2026-09-26：#rotZoomBtn 已移除，不再列
      isOpen: () => drillActive() && ['rankPanel', 'sankeyPanel'].some(id => { const b = $('#' + id); return b && !b.hidden && b.getClientRects().length > 0; }),
    });
  }
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !drillActive()) return;
    const ov = document.getElementById('zoomOv');
    if (ov && !ov.hidden) return;
    drillClose();
  });

  let lastRankRows = null;         // 給 pickGroup 查佔比／變化用
  /* 兩張圖共用的族群名單。輪動資料（rrg.points）是最完整的一份 ——
     排行只畫得下 15 檔、時鐘只畫得下 16 顆點，但**晶片列要列全部**，
     否則就會出現 Andy 講的「有些篩選不到」。*/
  let rotAllGroups = null;

  /* 排行選了哪個族群（null＝沒選）。輪動時鐘用它決定誰亮誰暗。*/
  let rankSel = null;
  /* ★ 2026-10-19 多圖連動共用小工具（資金流向頁；規格照 etfpage.js comboLink 與 style_guide 十八節）：
       · linkDim：其他項變淡的透明度（深色 .55／淺色 .35，寫在資料項 opacity，不改顏色）
       · linkTap：觸控點一下 zrender 會收到兩次 click（指標事件＋瀏覽器補發），同一處 350ms 內第二下不算 */
  const linkDim = () => (theme() === 'light' ? 0.35 : 0.55);
  let linkLast = { k: '', t: 0 };
  const linkTap = (k) => { const t = Date.now(); if (linkLast.k === k && t - linkLast.t < 350) return true; linkLast = { k, t }; return false; };
  /* 資金流向頁「輪盤族群點／排行長條」點一下該做什麼（兩邊同一套）：
       'lock'＝只鎖定（還沒選、或選的是別的而面板沒開）；'open'＝開成分股面板；'close'＝收起並取消。*/
  function rotLinkStep(gid) {
    /* 側欄（成分股面板或象限面板）開著＝排行已經被蓋住，「先鎖定讓排行亮」看不到 → 直接開（等於照舊）*/
    const b = $('#rankPanel'), sp = $('#stagePanel');
    const open = !!(b && !b.hidden && DRILL.gid) || !!(sp && !sp.hidden);
    if (rankSel === gid) return open ? 'close' : 'open';
    return open ? 'open' : 'lock';
  }
  /* 族群資金排行的資料項：f＝焦點族群（null＝全亮）。顏色要一起寫 —— 資料項帶了 itemStyle 就不會再吃系列層的顏色。*/
  function rfData(rows, f) {
    return rows.map(g => { const on = !!f && g.group_id === f;
      return { value: +g.share_chg.toFixed(3), gid: g.group_id,
        itemStyle: { color: chgColor(g.share_chg, 1.5), opacity: !f || on ? 1 : linkDim(),
          borderColor: on ? CH.ink : 'transparent', borderWidth: on ? 1.5 : 0 },
        label: { position: g.share_chg >= 0 ? 'right' : 'left', opacity: !f || on ? 1 : (linkDim() > 0.5 ? 0.7 : 0.5) } }; });
  }
  /* 把族群資金排行重畫成「gid 亮、其他變淡」。gid 不在排行上（例如時鐘上的個股點、排行沒列的族群）＝全亮，
     不要把整張排行壓暗（跟 highlightClock「不在時鐘上就不動」同一個道理）。*/
  function rfPaint(gid) {
    const el = document.getElementById('rankFlow');
    const c = el && el._rfRows && window.echarts && echarts.getInstanceByDom(el);
    if (!c || c.isDisposed()) return;
    const f = gid && el._rfRows.some(g => g.group_id === gid) ? gid : null;
    if (el._rfFocus === f) return;
    // 圖被清掉／換成別的圖（空狀態、重建中）時不要硬塞資料進去：沒有 type 的 series 會讓 ECharts 在排版時讀不到格線而丟例外
    const o = c.getOption(), s0 = o && o.series && o.series[0];
    if (!s0 || s0.type !== 'bar' || !(s0.data || []).length) return;
    el._rfFocus = f;
    el.dataset.focus = f || '';
    try { c.setOption({ series: [{ data: rfData(el._rfRows, f) }] }); } catch (e) { /* 提示框與 dispose 競態 */ }
  }
  /* 只亮某一個族群：其餘的點與尾巴壓到 0.18 透明度。
     用 setOption 就地改（notMerge 預設 false），不重建圖表 ——
     重建的話尾巴會整個重畫一次，看起來像閃了一下。*/
  /* ★ 2026-09-21：`gid` 不在時鐘上時**什麼都不要做**。
     這是合併成一張卡之後才浮出來的既有 bug：時鐘為了看得清楚只畫前 16 個族群，
     而排行是依「佔比變化」排的 —— 變化最大的那一個未必在成交值前 16 名裡。
     以前的寫法是「不等於 gid 的一律壓到 0.18」，所以點到一個時鐘上沒有的族群時，
     16 個全部被壓暗、整張圖灰掉（實測 lo=hi=0.18），看起來像壞掉。
     現在先確認它真的畫在上面，不在就原樣不動，並回傳 false 讓呼叫端去說明。*/
  /* ★ 2026-09-24 設計系統 v2 第 5 批：
       · 第二個參數＝哪一張時鐘（預設卡片那張 #rotClock；放大視窗的編號清單傳 'zoomBody'）
       · 「還原」回到每條尾巴／每顆點自己的 baseOp，不是一律 1 ——
         焦點模式下非焦點的尾巴本來就是看不見的（baseOp 0）、非焦點的點是 70%。
       · 被點的那一個**一律拉到 1**，就算它原本不是焦點（規格 §3.2-2「它變焦點」）。
       · 換段色環跟著亮暗（custom series 的第三個值）。 */
  function highlightClock(gid, elId) {
    if (!elId || elId === 'rotClock') rfPaint(gid);   // 2026-10-19 多圖連動：族群資金排行跟著同一個焦點亮／暗
    const el = document.getElementById(elId || 'rotClock');
    const c = el && window.echarts && echarts.getInstanceByDom(el);
    if (!c) return false;
    const o = c.getOption(); if (!o || !o.series) return false;
    if (gid) {
      const on = (o.series || []).some(sr => sr.gid === gid
        || (sr.type === 'scatter' && (sr.data || []).some(d => d && d.row && d.row.gid === gid)));
      if (!on) return false;                     // 不在時鐘上：不要把整張圖壓暗
    }
    if (el._hiGid === (gid || null)) return true;   // 同一個已經亮著（滑鼠在同一顆點上移動）就不要重畫
    const prevHi = el._hiGid || null;
    el._hiGid = gid || null;
    const series = o.series.map(sr => {
      const own = sr.gid;                         // renderRotClock 幫每條尾巴都標了 gid
      if (sr.type === 'line') {
        const base = sr.baseOp == null ? 1 : sr.baseOp;
        const op = !gid ? base : (own === gid ? 1 : Math.min(base, 0.12));
        /* 2026-09-25：退到背景的腳印（rest）被滑到／點到 → 換成焦點那一版（原尺寸、原密度）；原本亮著的那一條換回背景版。
           只換「狀態真的變了」的那一兩條的 data（其他十幾條只改 opacity），不然每滑一顆點就要重建全部腳印。*/
        const dk = sr.rest && el._rotDeco && el._rotDeco[own];
        if (dk && (own === gid || own === prevHi)) {
          return { lineStyle: { opacity: op }, itemStyle: { opacity: op }, data: own === gid ? dk.F() : dk.D };
        }
        return { lineStyle: { opacity: op }, itemStyle: { opacity: op } };
      }
      if (sr.type === 'scatter') {
        // 寬畫面沒寫名字的點：滑到／點到它時把名字寫出來（其他點都壓暗了，不會撞成一團）
        // （規則抽成 rotHiItem：足跡輪盤補間每一幀也套同一套，移動中被點亮的族群不會被洗掉）
        return { data: (sr.data || []).map(d => rotHiItem(d, gid)) };
      }
      if (sr.type === 'custom' && sr.name === '換段色環') {
        return { data: (sr.data || []).map(d => ({ ...d,
          value: [d.value[0], d.value[1], !gid || d.gid === gid ? 1 : 0] })) };
      }
      return {};
    });
    c.setOption({ series }, { notMerge: false, lazyUpdate: true });
    return true;
  }

  /* 名次變化（bump）已於 2026-09-18 整張移除（Andy 圖四：「右邊的名次變化刪掉」），
     那一格改放輪動時鐘。名次資訊沒有消失 —— 排行的 y 軸標籤仍然帶 `3↑` `2↓`，
     tooltip 也仍然寫「名次 7 → 4」。後端的 bump / bumps 欄位先留著不動
     （拿掉要改 pipeline 與測試，這批不順手做），只是前端不再讀它。*/

  /* 資金分流樹（Andy 2026-09-18 三件）：
     G1 改成**垂直、由上往下**；G2 要有**電流流動感（會動）**；G3 要有**占比 %**。

     G2 的做法：ECharts 的 sankey 沒有內建流動效果。硬換成 graph + lines effect 會失去
     sankey 自己算好的版面，不划算。所以用「相位脈動」—— 每一條連線的透明度依它的**深度**
     錯開相位，逐格推進，看起來就是一波亮度由上往下掃過去，像電流在走。
     只改 lineStyle.opacity（不重算版面），所以很便宜；而且：
       · 使用者系統設定「減少動態效果」就不動（prefers-reduced-motion）
       · 分頁切走就停（visibilitychange），不在背景燒 CPU
       · 換頁時 destroy 掉，不會留下一個永遠在跑的計時器 */
  /* ★ 2026-09-20 改成「小圓點傳輸」（Andy：「從台股成交直到個族群之間會有小圓圈傳輸特效，
     並且資金越多的頻率越高，點點大小越大」）。上面那段「相位脈動」已整段換掉。

     為什麼自己疊一層 canvas，而不是用 ECharts 內建的 lines + effect：
     lines 系列一定要掛在座標系（cartesian2d / geo）上，掛上去就得自己算整張圖的版面，
     等於把 tree 已經算好的位置丟掉。這裡改成在圖的容器裡疊一層透明 canvas，
     節點座標直接跟 zrender 要（`transformCoordToGlobal(0,0)` 回的就是圖表 canvas 的
     像素座標，跟疊上去的那層是同一個座標系），所以圓點一定落在看得到的那條線上。
     曲線用和 ECharts `edgeShape:'curve'` 完全一樣的三次貝茲（控制點在兩端 x 的中點）。

     效能與禮貌（`docs/diagram_specs/dg3d_standard.md` 的效能驗收）：
       · 分頁切到背景就停（visibilitychange），回到前景才續 —— 不在背景燒 CPU
       · 換到站內別的分頁（容器還在 DOM、只是被藏起來）只空轉不畫；
         ★ 這裡不可以直接收掉 —— route() 對已經畫過的 view 不會再跑一次 render，
           收掉之後回到資金流向頁小圓點就永遠不會回來（2026-09-20 實測過）
       · 容器真的離開 DOM、或整張圖重畫時，自己收掉 canvas 與 rAF，不留孤兒計時器
       · 系統設定「減少動態效果」就完全不啟動
       · 一條線上的點數上限 6、總數上限 SANKEY_DOT_MAX，單一 rAF 迴圈畫完 */
  /* ★ 2026-09-20：90 → 170。四層之後要發點的線從 12 條變成
     （5 條產業鏈 ＋ 18 個族群 ＋ 最多 54 檔代表股）＝ 77 條，
     每條至少 1 顆的話 90 顆連「每條線上都有一顆」都做不到，
     最末段（族群 → 代表股）會整排沒有點 —— 那正是 Andy 要的那一段。
     ★ 2026-09-21（Andy：「傳輸密度提升，需要差異大點」）：170 → 420、
       單線上限 5 → 14，而且「錢多」現在同時吃三個通道 —— 點數、點大小、**速度**。
       為什麼要三個一起動：單靠點數的話對比被單線上限夾死（以前最粗 5 顆、最細 1 顆，
       只有 5 倍），而 5 顆和 1 顆在一條 300px 的曲線上看起來都只是「幾顆點」。
       量出來的差別（1500px、最新交易日、實測見回報）：
         改前 最粗 5 顆 / 最細 1 顆 ＝ 5.0 倍，通過率（顆/秒）也是 5.0 倍
         改後 最粗 14 顆 / 最細 1 顆 ＝ 14 倍，通過率 14 × 1.5 ÷ (1 × 0.55) ≈ 38 倍
       ★ 保留「每條線至少 1 顆」（D4 修過的 bug，不要退回去）—— 下面配點那段照舊先發 1 顆。*/
  const SANKEY_DOT_MAX = 420;
  const SANKEY_DOT_LINE_MAX = 14;      // 單一條線最多幾顆點
  /* 一顆點從頭走到尾要幾毫秒。★ 2026-09-21 起**不再固定**：每條線自己帶一個
     `spd`（0.55 ~ 1.5 倍），錢多的線跑得快。所以「頻率（單位時間通過幾顆）」
     ＝ 點數 × 速度，兩個通道相乘才拉得開差距。*/
  const SANKEY_TRAVEL = 2600;
  /* 流量 → 點數／點大小／速度。三支都吃同一個 r（＝這條線的量 ÷ 全期間最大值，0~1）。
     點數用 r^0.8 而不是線性：線性時 r=0.1 只拿到 2.3 顆，中段的族群會整片塌在 1~2 顆，
     看起來就像「只有第一名有點」；^0.8 讓中段拉開到 3~9 顆，兩端的 1 與 14 不變。*/
  const dotN = (r) => Math.max(1, Math.min(SANKEY_DOT_LINE_MAX,
    Math.round(1 + (SANKEY_DOT_LINE_MAX - 1) * Math.pow(Math.max(0, r), 0.8))));
  const dotR = (r) => 1.3 + 4.6 * Math.pow(Math.max(0, r), 0.6);   // 半徑 1.3 ~ 5.9（面積差 20 倍）
  const dotSpd = (r) => 0.55 + 0.95 * Math.max(0, r);              // 0.55 ~ 1.5 倍速
  let sankeyFx = null;
  let sankeyFlows = [];                // 目前這一輪配好的連線（驗收要量密度對比）
  function stopSankeyFlow() { if (sankeyFx) { try { sankeyFx.stop(); } catch (e) { /* 忽略 */ } sankeyFx = null; } }

  /* 把 tree 每個節點的像素座標讀出來（key＝節點名稱，名稱在這張圖裡是唯一的）。
     zrender 換版本時這組 API 有可能變，所以整段包在 try 裡 ——
     讀不到就只是沒有小圓點，不可以讓整張圖掛掉。 */
  function sankeyNodePos(c) {
    try {
      const data = c.getModel().getSeriesByIndex(0).getData();
      const out = {};
      for (let i = 0; i < data.count(); i++) {
        const g = data.getItemGraphicEl(i); if (!g) continue;
        const p = g.transformCoordToGlobal ? g.transformCoordToGlobal(0, 0) : [g.x, g.y];
        if (p && p[0] != null) out[data.getName(i)] = { x: p[0], y: p[1] };
      }
      return out;
    } catch (e) { return null; }
  }

  /* v2 第 5 批（規格 §3.3-6）：每個節點標籤在畫布上的外框（像素）。
     小圓點走到這些框裡就不畫 —— 量到「晶圓代工 29.4%」「HPC 與網通 IC 16.5%」這些標籤正好在曲線末端，
     點會從字上面穿過去。讀不到（zrender 換版本）就回空陣列：最多是點照舊穿過字，不能讓整張圖掛掉。*/
  function sankeyLabelRects(c) {
    const out = [];
    try {
      const data = c.getModel().getSeriesByIndex(0).getData();
      for (let i = 0; i < data.count(); i++) {
        const g = data.getItemGraphicEl(i); if (!g) continue;
        // tree 的節點是一個 group（Symbol），標籤掛在它裡面那條 path 上，不在 group 本身
        const host = (g.getTextContent && g.getTextContent()) ? g : (g.childAt ? g.childAt(0) : null);
        const t = host && host.getTextContent ? host.getTextContent() : null;
        if (!t || t.ignore || t.invisible) continue;
        const r = t.getBoundingRect().clone();
        const m = t.getComputedTransform ? t.getComputedTransform() : t.transform;
        if (m) r.applyTransform(m);
        if (r.width > 0 && r.height > 0) out.push({ x: r.x, y: r.y, w: r.width, h: r.height });
      }
    } catch (e) { return []; }
    return out;
  }

  function startSankeyFlow(el, flows, labels) {
    if (!el || !flows || !flows.length) return null;
    try { if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return null; }
    catch (e) { /* 忽略 */ }
    const cv = document.createElement('canvas');
    cv.className = 'dotfx'; cv.setAttribute('aria-hidden', 'true');
    el.appendChild(cv);
    const g = cv.getContext('2d');
    if (!g) { cv.remove(); return null; }
    const dots = [];
    /* flows 用一層 ref 包起來（不是直接用參數）：換一天時族群的位置完全沒變，
       只有粗細與顆數要換 —— 這時候只換 flowsRef 就好，
       把整層 canvas 拆掉重建會讓小圓點閃一下（2026-09-20 加播放之後每 650ms 就閃一次）。*/
    let flowsRef = flows;
    let labelsRef = labels || [];
    let raf = null, alive = true, vis = true;
    let io = null;
    if (typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver((es) => {
        es.forEach(e => { vis = e.isIntersecting; });
        if (vis && alive && !raf && !document.hidden) raf = requestAnimationFrame(step);
      });
      io.observe(el);
    }
    const sizeTo = () => {
      const w = el.clientWidth, h = el.clientHeight;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
        cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
        cv.style.width = w + 'px'; cv.style.height = h + 'px';
      }
      return dpr;
    };
    // 和 ECharts edgeShape:'curve' 同一條線：控制點放在兩端 x 的中點
    const bez = (a, b, t) => {
      const mx = (a.x + b.x) / 2, u = 1 - t;
      return [u * u * u * a.x + 3 * u * u * t * mx + 3 * u * t * t * mx + t * t * t * b.x,
        u * u * u * a.y + 3 * u * u * t * a.y + 3 * u * t * t * b.y + t * t * t * b.y];
    };
    const step = (ts) => {
      raf = null;
      if (!alive) return;
      // 容器離開 DOM，或整層 canvas 被別人清掉（例如 empty() 把容器 innerHTML 換掉）就收工
      if (!el.isConnected || !cv.isConnected) { stop(); return; }
      /* ★ 2026-09-24 效能：看不到就**整個停掉迴圈**，看得到再由 IntersectionObserver 接上。
         以前是「換到別頁（offsetParent 是 null）就空轉 rAF」、「捲到看不到還照畫」——
         資金流向頁捲到底部、小圓點早就不在畫面上，主執行緒 5 秒裡仍有 1.7 秒在畫它（實測）；
         跑去總覽之後這個迴圈也一直空轉。IntersectionObserver 對 display:none 與捲出畫面都報「看不到」，
         一個條件就涵蓋兩種情況。*/
      if (!vis || el.offsetParent === null) return;
      const dpr = sizeTo();
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, cv.width, cv.height);
      dots.length = 0;
      for (const f of flowsRef) {
        for (let i = 0; i < f.n; i++) {
          /* 同一條線上的點等距排開；再乘上這條線自己的速度倍率 ——
             單位時間通過的顆數 ＝ 點數 × 速度，那就是「錢的流量」。*/
          const t = ((ts * (f.spd || 1) / SANKEY_TRAVEL) + f.phase + i / f.n) % 1;
          const p = bez(f.a, f.b, t);
          /* v2 第 5 批：點經過標籤的那一段就不畫（整顆跳過，不是擦一半 —— 擦一半會在字的邊上留下一截弧）。
             外框四邊多 3px ＝ 字的描邊寬度。*/
          const rr = f.size + 3;
          if (labelsRef.some(b => p[0] + rr > b.x && p[0] - rr < b.x + b.w && p[1] + rr > b.y && p[1] - rr < b.y + b.h)) continue;
          dots.push({ x: Math.round(p[0]), y: Math.round(p[1]), r: f.size, gid: f.gid, lvl: f.lvl });
          g.beginPath(); g.arc(p[0], p[1], f.size, 0, 6.2832);
          g.fillStyle = f.color; g.fill();
        }
      }
      raf = requestAnimationFrame(step);
    };
    const onVis = () => {
      if (document.hidden) { if (raf) { cancelAnimationFrame(raf); raf = null; } }
      else if (alive && !raf) raf = requestAnimationFrame(step);
    };
    /* ★ 2026-10-03：迴圈只在「看得到」時才 sizeTo()，所以容器在看不到的時候變寬變窄（換視窗寬、電腦版子分頁藏起來），
       這層 canvas 會停在舊尺寸 —— 它是絕對定位，舊的 1210px 會把整頁撐出橫向捲軸（_uitest「新-資金流向」800px 抓到的）。
       容器尺寸一變就當場跟著改尺寸（只改 canvas 大小、不畫；下一幀看得到時照常畫）。 */
    let ro = null;
    if (typeof ResizeObserver !== 'undefined') { ro = new ResizeObserver(() => { if (alive) sizeTo(); }); ro.observe(el); }
    function stop() {
      alive = false;
      if (ro) { ro.disconnect(); ro = null; }
      if (io) { io.disconnect(); io = null; }
      if (raf) { cancelAnimationFrame(raf); raf = null; }
      document.removeEventListener('visibilitychange', onVis);
      if (cv.parentNode) cv.parentNode.removeChild(cv);
      dots.length = 0;
    }
    document.addEventListener('visibilitychange', onVis);
    raf = requestAnimationFrame(step);
    return { stop, dots, running: () => !!raf, alive: () => alive, host: el,
      labels: () => labelsRef,
      setFlows: (f, lb) => { flowsRef = f || []; if (lb) labelsRef = lb; } };
  }

  /* 資金分流樹（Andy 2026-09-18 圖六）：
       「改成水平並且全部都以點跟線呈現，金資越多的 顏色越深也越粗，
         並且一樣都具備相資金輪動的拉Bar 可以觀察並搭配播放功能，
         白色頁面時 顏色不要太深 親和一點」

     所以整張圖從桑基改成**水平的樹**，全部是點跟線
     （層數在 2026-09-20 從三層加到四層，見下面那段註解）。
     - 點的大小、線的粗細、顏色深淺，三者都綁在「這條分支的成交值」上
     - 資料改吃 sankey_daily（獨立檔，60 天），所以可以往回拉、可以播
     - 原本那個「電流沿著深度跑」的脈動整段拿掉：它每 90ms 就 setOption 一次，
       而現在有播放功能了，動的東西已經夠多

     ★ 淺色主題的透明度上限壓到 0.62（深色是 0.95）。
       白底上濃到 0.95 的線會變成一團黑，那正是他說的「顏色不要太深」。*/
  /* ★ 2026-09-20（Andy）：「需要將所有族群固定，只會差別在線條的粗細 和圓圈大小」

     以前每換一天就 `filter(v>0)` 再 `sort` 一次，於是族群整組換掉、位置也全部重排 ——
     拖時間軸看到的是「洗牌」，而他要看的是**同一個族群的錢變多還是變少**。
     現在：
       · 名單與順序固定成 `sankey_daily.groups` 的原始順序（後端依最新一天成交值排一次，之後不動）
       · 當天沒量的族群**留在原位**，畫成最小的點＋最細的線＋壓到 18% 的顏色，
         標籤寫「0.0%」或「無資料」。刻意不隱藏 —— 位置一空掉就等於又在洗牌。
       · 點的大小與線的粗細改成跟**全期間最大值**比（不是當天最大值）。
         跟當天比的話，量能腰斬但仍是第一名的族群畫出來一樣大，等於把他要看的變化抹掉。
       · 每個族群一律配 `SANKEY_KIDS` 個代表股格子，不足的補**看不見的佔位節點**。
         ECharts 的 tree 是按葉子數量分配縱向空間的，葉子數一變族群的 y 就會跳，
         「位置固定」就破功了。

     （聚焦參數在 2026-09-20 從「一個族群 id」換成 {gid} / {chain} 兩種，見下段。）*/
  /* ★★ 2026-09-21（Andy 本人推翻上面那條的**一半**，不是整條）：
       「我這邊提到的即時包含 他突然某個族群、個我變大，會自動交換位置，這點功能需要達成
         另外需新增當我點擊族群 會延伸顯示其他股票…並且這功能都在這圖表內建立
         不是即時的也要，一樣顯示名稱百分比」

     所以「位置固定」從**一條通則**改成**分模式**，兩邊的理由不一樣，不要合併：

       · **歷史回放（拖時間軸／▶ 播放）＝ 位置固定，照舊。**
         回放要看的是「同一個族群這 60 天變粗還是變細」，一洗牌就看不到了 ——
         上面 2026-09-20 那一整段的理由到今天仍然成立，一個字都沒有過期。
       · **即時模式（`SKL.on`）＝ 依當下成交值重排（產業鏈層與族群層都排）。**
         即時要看的是「現在誰突然變大」，而「名次換了」本身就是那個訊號；
         位置鎖死的話，第 8 名衝到第 2 名在畫面上只會變成「那顆點大了一點」。
         每分鐘一輪，名次沒變就不會有任何位移（setOption 合併、座標一樣）。

     換位一定要**補間動畫**，不能瞬間跳 —— 跳一下人眼追不到「誰跟誰換了」，
     那就退化成「圖每分鐘閃一次」。做法是重排時走 `setOption`（合併、保留 series 身分），
     讓 ECharts 自己用 `animationDurationUpdate` 補間；只有版面**型態**真的變了
     （窄畫面翻面）才 `notMerge: true` 整張重建，見下面 `skShape`。

     展開全部成分股（`SANKEY_EXPAND_MAX`）也會讓位置動：ECharts 的 tree 是按葉子數
     分配縱向空間的，某個族群從 3 片葉子變成 20 片，它的兄弟一定會被推開 ——
     這是版面演算法的物理限制，繞不過去。接受它，用同一套動畫緩解。*/
  const SANKEY_KIDS = 3;
  /* 展開之後最多畫幾檔。20 是量出來的：這張圖上 18 個族群，
     除了 `ind_ETF`（356 檔有量）之外最大的是 `bank` 16 檔，其餘都 ≤ 11 檔 ——
     也就是說 20 這條線只會夾到自動桶那一格，真正的題材族群全部畫得完整。
     超過的收成一個「其餘 N 檔 X.X%」節點（量有加回去，不是丟掉）。
     為什麼不畫滿 356 檔：那要 5,700px 的高度，而且每片葉子分不到 16px，
     標籤會整片疊在一起 —— 那不是「完整」，是「看不懂」。*/
  const SANKEY_EXPAND_MAX = 20;
  /* ★ 2026-09-20（Andy）：「半導體產業涵蓋 IC 設計、代工、封測，不應該將他們拆開，
     所以需要整理清楚哪個產業在哪裡…一個節點是半導體產業，後面接續是 IC 設計、代工、封裝」

     他看到的問題是**呈現**，不是數字。查過 `pipeline/compute/flow.py` 的 `_attach_groups()`：
     `ind_*`（半導體業、電子零組件業、ETF…）是「不屬於任何人工族群的股票」的收容桶
     （只有 `group_id.isna()` 才會掛上去），台積電只算在「晶圓代工」裡，量能也是 1/n 拆分的 ——
     所以沒有重複計算。真正的毛病是畫面把收容桶和真族群**並排在同一層**，
     看起來就像半導體被拆成好幾塊。

     所以改成四層：台股成交值 → 產業鏈 → 族群 → 代表股。
     產業鏈這一層直接吃 `groups.yaml` 的 `chains:`（唯一人工維護的分類表，
     28 個族群全部收得進去，沒有落單），後端在 `sankey_daily` 把 `chain_name` 一起送過來。
     `chain: industry` 的收容桶歸到「其他產業別」，不跟真族群並排。

     位置固定這條（2026-09-20 早上拍板）繼續守著，而且現在要多守一層：
       · 產業鏈的順序用**最後一天**的成交值排一次就不再動
       · 族群順序沿用後端 `sd.groups` 的原始順序
       · 每個族群一律配 SANKEY_KIDS 個代表股格子，不足補看不見的佔位節點
     三者都不隨「看哪一天」改變，所以拖時間軸看到的只有粗細與圓圈大小在變。

     sel＝目前聚焦的東西（族群晶片或點節點傳進來）：
       { gid }   只看這個族群      { chain } 只看這條產業鏈
     被排除的整棵子樹**壓暗**而不是拿掉 —— 拿掉位置就又變了。*/
  // 代表股顯示名：後端給的 name 如果是空的或字串 "nan"，一律退回全市場索引的簡稱、再退回代號
  const leafName = (x) => { const n = String((x && x.name) || '').trim();
    return (!n || n.toLowerCase() === 'nan') ? (L.cname[x.code] || x.code) : n; };
  /* 節點名稱是 sankeyNodePos() 的 key，**一定要唯一**（撞名的話小圓點會飛到別人身上）。
     產業鏈名和族群名理論上不會撞，但 groups.yaml 是人工維護的，撞了也不該讓圖壞掉，
     所以撞名時補一個髮際空格（U+200A，看不見、但字串不同）。*/
  const uniqName = (seen, name) => { let n = name; while (seen.has(n)) n += ' '; seen.add(n); return n; };

  /* 族群當天的漲跌幅（%）。產業鏈面板那一欄要「佔比與漲跌」兩個數字，
     而 sankey_daily 只送成交值 —— 漲跌在 groups_today 裡（同樣是最新交易日的口徑）。
     每呼叫一次就掃一遍 117 列太浪費，所以第一次用到時建索引
     （HANDOFF 2026-09-21 記過的熱路徑教訓：逐列轉換一律先拿字典）。*/
  let _gchg = null;
  function gchgOf(gid) {
    if (!_gchg) {
      _gchg = {};
      (D.groups_today || []).forEach(g => { if (g.group_id != null) _gchg[g.group_id] = g.chg_pct; });
    }
    const v = _gchg[gid];
    return v == null ? null : v;
  }

  /* 點族群（或點族群節點）之後右邊那一欄：該族群個股的成交值排序。
     ★ 沿用 `.hpanel` / `.hpanel .ms` 那一套（排行下方的成分股面板、資金集中度側欄都是它），
       固定高度＋自己的捲軸，不另外發明第三種清單樣式。
     ★ 資料來源是 `groups_detail`（最新交易日的全成分股，含成交值）——
       `sankey_daily.leaves` 每天只留前 3 檔，撐不出一份「排序」。
       所以時間軸刷到過去時，標題會明講清單是最新交易日的，不要讓人以為那是那一天的數字。*/
  /* 族群成分股清單的排序（資金分流樹右欄）：'flow'＝依流入（占比變化 pp）、'tv'＝依成交值 */
  let sankeyMemSort = (() => { try { return localStorage.getItem('tw.sankey.msort') === 'tv' ? 'tv' : 'flow'; } catch (e) { return 'flow'; } })();
  /* 拉桿那一天（sankeyState.k）某族群全部成分股的「成交值、占族群比、較前一交易日占比變化」。
     分母是成分股加總（和展開的葉子、舊清單同一個分母）。沒有逐日資料（收容桶／舊快取）回 null。*/
  function sankeyMemFlow(gid) {
    const st = sankeyState; if (!st || !st.sd) return null;
    const mem = (st.sd.members || {})[gid]; if (!mem) return null;
    const k = st.k, names = st.sd.names || {};
    const det = ((D.groups_detail || {})[gid] || {}).members || [];
    const page = {}; det.forEach(m => { page[String(m.code)] = m; });
    const rows = Object.keys(mem).map(code => {
      const a = mem[code] || [];
      return { code, name: names[code] || (page[code] || {}).name || code, has_page: !!(page[code] || {}).has_page,
        tv: +a[k] || 0, ptv: k > 0 ? (+a[k - 1] || 0) : null };
    }).filter(r => r.tv > 0 || (r.ptv || 0) > 0);
    const sum = rows.reduce((a, r) => a + r.tv, 0);
    const psum = rows.reduce((a, r) => a + (r.ptv || 0), 0);
    rows.forEach(r => { r.dpp = (k > 0 && psum > 0 && sum > 0) ? (r.tv / sum - r.ptv / psum) * 100 : null; });
    rows.sort(sankeyMemSort === 'tv' ? (a, b) => b.tv - a.tv
      : (a, b) => ((b.dpp == null ? -1e9 : b.dpp) - (a.dpp == null ? -1e9 : a.dpp)) || b.tv - a.tv);
    return { rows, sum, k, day: st.sd.dates[k] };
  }
  /* ================================================================ 資金分流樹右欄：資金流向排名
     Andy 2026-10-07：「樹狀圖只是看整體族群，但詳細的資金流向排名還是需要旁邊有圖表搭配」。
     沒點族群（#sankeyPanel 收著）時右欄放這張表，跟著拉桿那一天：
     · 口徑：各族群成交值占「這張圖所有族群加總」的比重，較前一交易日的變化（pp）。
       用占比變化而不是成交值增減 —— 大盤整體量放大時每個族群成交值都會增加，那不是「錢流向誰」。
     · 分頁「流入最多｜流出最多」：正值依大到小／負值依小到大；D 款橫條（docs/chart_library.md），
       顏色照全站紅漲綠跌：占比增加紅系、減少綠系。
     · 列以 gid 為鍵就地更新（換順序用 appendChild 搬、寬度用 CSS 過渡），播放時不整塊重建、不閃爍。
     · 點列＝等同點樹上的族群（展開＋右欄換成成分股，依流入排序）。*/
  function sankeyRankRows(sd, k) {
    const gs = sd.groups || [];
    const sumAt = (i) => gs.reduce((a, g) => a + (+(g.tv || [])[i] || 0), 0);
    const tot = sumAt(k), ptot = k > 0 ? sumAt(k - 1) : 0;
    return gs.map(g => {
      const v = +(g.tv || [])[k] || 0, pv = k > 0 ? (+(g.tv || [])[k - 1] || 0) : 0;
      const share = tot > 0 ? v / tot * 100 : 0;
      const dpp = (k > 0 && ptot > 0 && tot > 0) ? share - pv / ptot * 100 : null;
      return { gid: g.gid, name: g.name, chain: g.chain_name || '', v, share, dpp };
    }).filter(r => r.v > 0);
  }
  function renderSankeyRank() {
    const box = $('#sankeyRank'); if (!box) return;
    const st = sankeyState, panel = $('#sankeyPanel');
    const panelOn = !!(panel && !panel.hidden);
    if (!st || !st.sd || !(st.sd.dates || []).length || panelOn) { box.hidden = true; return; }
    box.hidden = false;
    sankeyRankDraw(box, st.sd, st.k, sankeyPickGroup);
  }
  /* 畫一份排名表到 box（桌機右欄與手機 mobile3 共用；手機的點列由 pick 自己決定怎麼展開）。
     分頁狀態記在 box.dataset.tab，兩份各管各的。*/
  function sankeyRankDraw(box, sd, k, pick) {
    const day = sd.dates[k];
    const tab = box.dataset.tab === 'out' ? 'out' : 'in';
    const all = sankeyRankRows(sd, k);
    const withD = all.filter(r => r.dpp != null);
    const ins = withD.filter(r => r.dpp > 0).sort((a, b) => b.dpp - a.dpp);
    const outs = withD.filter(r => r.dpp < 0).sort((a, b) => a.dpp - b.dpp);
    if (!box.dataset.built) {
      box.dataset.built = '1';
      box.innerHTML = `<div class="hh"><b class="skr-t"></b></div><div class="skr-s note"></div>
        <div class="seg skr-tab" role="tablist" aria-label="流入或流出"><button type="button" data-t="in">流入最多</button><button type="button" data-t="out">流出最多</button></div>
        <div class="skr-k muted">占比＝族群成交值 ÷ 圖上所有族群；變化＝較前一交易日（pp）</div>
        <div class="skr-l" role="list"></div><div class="skr-e muted" hidden></div>`;
      $$('.skr-tab button', box).forEach(b => b.onclick = () => {
        box.dataset.tab = b.dataset.t; sankeyRankDraw(box, box._skr.sd, box._skr.k, box._skr.pick); });
      box.querySelector('.skr-l').addEventListener('click', (e) => {
        const r = e.target.closest('[data-gid]'); if (!r || !box._skr.pick) return;
        /* ★ 2026-10-19 多圖連動（style_guide 十八節：表格列第一下＝選取、第二下才進下一層）：
           資金分流樹右欄這一份（#sankeyRank）第一下＝鎖定（列 .hl、樹上那個族群與它的線全亮、其他變淡），
           再點同一列才展開成分股面板（原本第一下就開）。手機 mobile3 那份（別的 box）維持原本行為。*/
        if (box.id === 'sankeyRank') {
          const gid = r.dataset.gid;
          if (SKLINK.lock !== gid) { SKLINK.lock = gid; skLinkPaint(); return; }
          SKLINK.lock = null; SKLINK.hov = null;
        }
        box._skr.pick(r.dataset.gid);
      });
      // 滑過列＝樹上那個族群突顯（只認滑鼠：觸控點一下也會補發 pointerover，不然點完會一直卡在「滑過」）
      if (box.id === 'sankeyRank') {
        const lst = box.querySelector('.skr-l');
        lst.addEventListener('pointerover', (e) => {
          if (e.pointerType !== 'mouse') return;
          const r = e.target.closest('.skr-r'); const g = r ? r.dataset.gid : null;
          if (g !== SKLINK.hov) { SKLINK.hov = g; skLinkPaint(); }
        });
        lst.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && SKLINK.hov) { SKLINK.hov = null; skLinkPaint(); } });
      }
    }
    box._skr = { sd, k, pick };
    box.querySelector('.skr-t').textContent = `${day} 資金流向排名`;
    const f = (r) => `${r.name} ${r.dpp > 0 ? '+' : ''}${fmt.n(r.dpp, 1)} pp`;
    box.querySelector('.skr-s').textContent = !withD.length ? '這是資料的第一天，沒有前一交易日可比。'
      : `資金占比增加最多：${ins[0] ? f(ins[0]) : '無'}；減少最多：${outs[0] ? f(outs[0]) : '無'}`;
    $$('.skr-tab button', box).forEach(b => b.classList.toggle('on', b.dataset.t === tab));
    /* ★ 2026-10-07 晚（Andy：「在播放功能時，旁邊右側欄位都會先反灰」）：▶ 從第一天播起，那一天沒有前一交易日可比，
       以前整張表清空、只剩一行灰字 → 播放一開始右欄就「反灰」。現在第一天照列族群（依占比），變化寫「—」、橫條歸零，
       表格維持正常顏色，下一格有值就原地長出來。*/
    const first = !withD.length;
    const list = first ? all.slice().sort((a, b) => b.share - a.share) : tab === 'out' ? outs : ins;
    const mx = Math.max(1e-9, ...withD.map(r => Math.abs(r.dpp)));
    const host = box.querySelector('.skr-l');
    const keep = new Set(list.map(r => r.gid));
    $$('.skr-r', host).forEach(el => { if (!keep.has(el.dataset.gid)) el.remove(); });
    list.forEach((r, i) => {
      let el = host.querySelector(`.skr-r[data-gid="${CSS.escape(r.gid)}"]`);
      if (!el) {
        el = document.createElement('button'); el.type = 'button'; el.className = 'skr-r'; el.dataset.gid = r.gid;
        el.setAttribute('role', 'listitem');
        el.innerHTML = `<span class="i"></span><span class="n"><b></b><small></small></span><span class="v"><b class="d"></b><small></small></span><span class="bar"><i></i></span>`;
      }
      el.querySelector('.i').textContent = i + 1;
      el.querySelector('.n b').textContent = r.name;
      el.querySelector('.n small').textContent = r.chain;
      const d = el.querySelector('.v .d');
      d.textContent = r.dpp == null ? '—' : `${r.dpp > 0 ? '+' : ''}${fmt.n(r.dpp, 2)} pp`; d.className = 'd ' + fmt.cls(r.dpp);
      d.dataset.dpp = r.dpp == null ? '' : r.dpp.toFixed(4);
      el.querySelector('.v small').textContent = `占 ${fmt.n(r.share, 1)}% · ${fmt.yi(r.v)}`;
      const bar = el.querySelector('.bar i');
      bar.className = r.dpp > 0 ? 'up' : 'down';
      bar.style.width = (Math.abs(r.dpp || 0) / mx * 100).toFixed(1) + '%';
      el.title = box.id === 'sankeyRank' ? `點一下在樹上標出「${r.name}」，再點一下展開成分股` : `點一下在樹上展開「${r.name}」`;
      if (host.children[i] !== el) host.insertBefore(el, host.children[i] || null);
    });
    if (box.id === 'sankeyRank') skLinkRows();                // 換日／換分頁重畫之後，鎖定的那一列照樣亮
    const em = box.querySelector('.skr-e');
    em.hidden = !!list.length;
    em.textContent = withD.length ? (tab === 'out' ? '這一天沒有族群的資金占比減少' : '這一天沒有族群的資金占比增加') : '';
  }
  /* ★ 2026-10-08 點擊次數上限（Andy：「訪客只能看到圖二那樣」＝只能看全部族群那一層／資金流向排名）：
     資金分流樹「點族群展開成個股」每個入口（圖上的族群點、右欄排名、族群下拉、產業鏈清單的 ◎）都走這一支；
     同一個族群同一天重點不重算，用完 → quota.js 跳卡片、畫面維持原樣。*/
  const skDrillOk = (gid) => !window.TwQuota || window.TwQuota.act('flow.sankey.drill', 'drill', gid);
  /* ★ 2026-10-19 多圖連動：資金分流樹 ⇄ 右欄「資金流向排名」。
       hov＝滑鼠正滑過的族群（列或樹上的族群點），lock＝點列鎖定的族群；焦點＝hov 優先、否則 lock。
       樹（flowtopo.js）用 FlowTopo.focus() 把那個族群連同上下游的線全亮、其他變淡（深 .55／淺 .35）；列加 .hl。
       點空白（樹的背景、卡片外、頁面其他地方）＝取消鎖定；點樹上的族群／產業鏈照舊展開（drillOpen 會清掉鎖定）。*/
  const skFocus = () => SKLINK.hov || SKLINK.lock;
  function skLinkRows() {
    const f = skFocus(), box = $('#sankeyRank'); if (!box) return;
    box.dataset.sel = SKLINK.lock || '';
    $$('.skr-r', box).forEach(r => { r.classList.toggle('hl', r.dataset.gid === f); r.setAttribute('aria-pressed', r.dataset.gid === SKLINK.lock ? 'true' : 'false'); });
  }
  function skLinkPaint() {
    skLinkRows();
    const el = $('#sankey');
    if (el && window.FlowTopo && window.FlowTopo.focus && window.FlowTopo.has(el)) window.FlowTopo.focus(el, skFocus(), linkDim());
  }
  function skLinkClear() { if (!SKLINK.lock && !SKLINK.hov) return; SKLINK.lock = null; SKLINK.hov = null; skLinkPaint(); }
  /* 頁面其他地方的空白也算「點空白取消」：整頁只掛一次（capture，先於各元件自己的 click）。
     排名列與「流入／流出」分頁鈕不算（列自己處理第一下／第二下，分頁只是換清單）；點樹本身由 onPick／onBlank 處理。*/
  document.addEventListener('click', (e) => {
    if (!SKLINK.lock || !document.contains(e.target)) return;
    if (e.target.closest('#sankeyRank .skr-r, #sankeyRank .skr-tab, #sankey canvas, .echarts-tooltip, [role="dialog"]')) return;
    skLinkClear();
  }, true);
  function sankeyPickGroup(gid) {
    const st = sankeyState; if (!st || !gid) return;
    if (!skDrillOk(gid)) return;
    const D2 = st.sd.dates || [];
    if (SKL.on) sklOff(false);
    chipSel.sankey = gid;
    drillOpen(gid, L.gname[gid] || gid, sankeyNote(D2[st.k], st.k === D2.length - 1), 'sankeyPanel');
    renderSankey(st.sd, st.k, { gid });
  }
  const sankeyNote = (day, isLatest) => (
    /* 即時模式下圖上的葉子是「價 × 量」的估算，這一欄卻是收盤值 —— 兩邊數字會不一樣。
       不寫出來的話看起來就像其中一邊算錯了（而且無從判斷是哪一邊）。*/
    (SKL.on && !SKL.err && Object.keys(SKL.tv).length)
      /* ★ 2026-10-06（DECISIONS #329）：三句都不再寫日期；口徑（估算 vs 收盤、清單只有最新那一版）照留（廢話普查：句子縮短）。*/
      ? '清單為收盤值（圖上為即時估算）'
      : isLatest
        ? '依成交值排序，% 佔族群比重'
        : '成分股排序為最新交易日的版本');
  /* ★ 2026-09-21：`sankeyStockPanel()` 移除。資金分流樹與輪動時鐘現在共用同一支
     成分股面板（`renderDrillPanel`），兩階段下鑽的狀態也只有一份。
     留著一支沒有人呼叫的舊面板，只會讓下一個人以為資金分流樹還有自己的一套。*/
  /* 目前聚焦的東西（{gid} / {chain} / null）。放在外面是因為播放拉Bar 的 onChange
     是在建 playBar 的時候就綁好的閉包，拿不到後來才選的那一個。*/
  let sankeySel = null;
  let sankeyState = null;          // {sd, k}：換寬度要重畫時得知道現在在看哪一天
  /* 容器窄到這個寬度以下就**收掉代表股那一層**（只畫三層）。
     為什麼要收：四層各佔一欄，扣掉右邊留給葉子標籤的 132px 之後，
     390px 的手機一欄只剩 45px —— 族群名和代表股名會整片疊在一起，
     那不是「小」，是「看不懂」。收掉之後族群那一層反而讀得出來，
     而代表股並沒有不見：點族群，下面那一欄就是完整的成交值排序（手機上面板會掉到圖下方）。
     700 這個數字是量出來的：再低於它，「PCB / ABF 載板 41.6% ▲3%」這種長標籤
     就開始壓到隔壁欄。 */
  const SANKEY_NARROW = 700;
  /* ★ 2026-09-24（Andy：卡片太高要一直捲、左欄一排散點、照參考檔的微光拓撲重畫）：
     桌機（視窗 > 820px）改由 site/flowtopo.js 用原生 Canvas 畫（貝茲光纖＋粒子流），
     個股層只在點開的那個族群長出來 → 1440 寬整張卡 ≤ 760px。資料模型、口徑、下鑽、即時
     全部照舊由下面的 renderSankey() 算，拓撲版只負責「畫」與「點到哪一顆」。
     手機（≤ 820px）維持原本的 ECharts 樹。
     ★ 2026-09-25 Andy：「維持經典版風格，但傳輸特效需要跟拓撲版一樣」→ 桌機改成三選一：
       · fx（預設）＝「經典光纖」：經典版的版面／四層常駐／標籤，線與粒子用拓撲版那套（flowtopo.js layout:'classic'）
       · topo       ＝「拓撲」：原拓撲版（族群點開才長個股、卡片 ≤ 760px）
       · classic    ＝「經典」：原 ECharts 樹＋小圓點
     設定改記在 tw.sankey.mode（新 key）：舊的 tw.sankey.style 裡存著「classic」的人（例如之前按過「經典版」鈕）
     沿用舊 key 就永遠看不到新的預設，等於這次改了跟沒改一樣 —— 所以換 key，大家先落在新的預設。*/
  /* ★ 2026-09-26（晚）Andy：「將資金分流樹只留下經典光纖版本」→ 三選一分段鈕拿掉，桌機一律經典光纖（fx）。
     改前：sankeyStyle() 讀 localStorage 的 tw.sankey.mode（fx／topo／classic）。
     改後：**不讀 localStorage**（舊值一律忽略）；只剩驗收用的內部切換（App.sankeyStyle('classic')）可以臨時換成
     ECharts 樹 —— 那一套仍是手機（≤ 820）在用的畫法，驗收要在桌機寬度量它，使用者沒有任何入口。拓撲版不再能切到。*/
  const SANKEY_STYLES = ['fx', 'classic'];
  let sankeyStyleForce = null;          // 只有驗收的 App.sankeyStyle() 會設（不寫 localStorage、重新整理就回到 fx）
  const sankeyStyle = () => sankeyStyleForce || 'fx';
  const paintSankeySeg = () => {};      // 分段鈕已拿掉（留著空函式，舊的呼叫點不用一一拆）
  // 「由 flowtopo.js 的 Canvas 引擎畫」＝經典光纖或拓撲（兩者共用同一支引擎，只差版面）
  const sankeyTopoOn = () => !!(window.FlowTopo && window.FlowTopo.render) && (window.innerWidth > 820 || document.documentElement.classList.contains('m4')) && sankeyStyle() !== 'classic';

  /* ------------------------------------------------ 盤中即時資金分流樹（Andy 2026-09-21）
     「好那在幫我多新增一個『即時』項目可以點選觀看　在紅框那排」
     （紅框那排＝「看哪一天 − ▬▬ ＋ 最新 ▶」那一列）。

     ★★ 口徑（這一段是整個功能的重點，寫錯整張圖就是假的）

     分母：`Market3.marketAmt` 是台股當日累積成交值（元），盤中就有、**真實值不是估算**
       —— 它來自加權指數那一筆 mis 報價的 `info.v`，大盤三張圖本來每分鐘就會抓。
       但它**只拿來顯示「台股總成交值」那一格**。

     分子：即時報價端點（/quote?ex_ch=…）給的是「最後成交價」與「累積成交量（張）」，
       **沒有每檔的累積成交金額**，所以板塊成交值只能用 `價 × 量 × 1000` 估。

     所以佔比一律是「板塊 ÷ 所有即時板塊加總」，**不拿估算的分子去除真實的 marketAmt** ——
     那個百分比會系統性偏掉（分子低估、分母是全市場，每一格都會偏小，而且偏多少不一定）。

     ★ 1/n 拆分：一檔股票同時掛在兩個手寫板塊時，成交值要各算一半。
       這是後端 `compute/flow.py` 的口徑，實測對得起來（osat 用 1/n 算出 326.9 億，
       `groups_today` 也是 326.9 億；不拆的話是 434.2 億，差 33%）。

     ★ 範圍與誠實標示（不准打折）
       · 手寫板塊（這張圖上目前 17 個、111 檔成分股）→ 每分鐘更新，標「即時」
       · 「〇〇・其他」自動桶（ind_*，光 ETF 一格就 358 檔）→ **做不到**，
         要多 4 個請求/分鐘而且那一格本來就不是題材，一律標「盤後」、
         **不進佔比的分母**（拿盤中的部分成交值去和收盤的整天成交值比，
         上午十點時自動桶會被灌成第一名 —— 那比不做還糟）
       · 成交值本身寫明「估算值」

     請求量：111 檔 ÷ 每批 100 檔 ＝ **2 個請求/分鐘**，沿用 live.js 的 Worker 代理與批次。 */
  const SKL = {
    on: false, busy: false, at: 0, err: '',
    tv: {},            // gid  → 估算成交值（元）
    stv: {},           // code → 估算成交值（元）
    codes: 0, reqs: 0, quoteAt: '', marketAmt: null,
    intraday: true, timer: null,
  };
  const SKL_BATCH = 100;               // 一個請求塞幾檔（live.js 實測 120 檔 OK，留邊際）
  const SKL_MS = 5 * 1000;             // ★ 2026-09-29：60 秒 → 5 秒（和 live.js 的盤中節奏一致；2 個請求一輪，排節流閥）
  const isAutoBucket = (gid) => /^ind_/.test(String(gid));

  /* 一檔股票掛在幾個手寫板塊 → 它的成交值要拆成幾份。
     用 groups_detail 的全部 83 個手寫板塊算（不是只算這張圖上的 17 個）——
     後端就是這樣拆的，只算圖上的會把雙掛股灌大。*/
  function sklWeights() {
    const n = {};
    Object.entries(D.groups_detail || {}).forEach(([gid, det]) => {
      if (isAutoBucket(gid)) return;
      (det.members || []).forEach(m => { const c = String(m.code); n[c] = (n[c] || 0) + 1; });
    });
    return n;
  }

  /* 這張圖上的手寫板塊（自動桶跳過）與它們的成分股（去重）。
     ★ 2026-10-02 從 sklFetch 抽出來（DECISIONS #296）：總覽「資金分流樹」摘要卡的即時版要用**同一份名單、同一條公式**，
       不另外算一套 —— 所以名單（sklCodes）與公式（sklCompute）拆成兩支，sklFetch 與總覽各自餵報價進來。*/
  function sklCodes(sd) {
    const det = D.groups_detail || {};
    const gids = ((sd && sd.groups) || []).map(g => g.gid).filter(g => !isAutoBucket(g));
    const codes = [], seen = new Set();
    gids.forEach(gid => ((det[gid] || {}).members || []).forEach(m => {
      const c = String(m.code); if (c && !seen.has(c)) { seen.add(c); codes.push(c); }
    }));
    return { gids, codes };
  }
  /* 報價（code → {price, volume, time}）→ 每個板塊的估算成交值（1/n 拆分）。口徑見上面「盤中即時資金分流樹」那一段。*/
  function sklCompute(sd, q) {
    const det = D.groups_detail || {};
    const { gids, codes } = sklCodes(sd);
    const w = sklWeights();
    const stv = {}, tv = {};
    let at = '';
    codes.forEach(c => {
      const x = q[c];
      if (!x || x.price == null || x.volume == null) return;
      stv[c] = x.price * x.volume * 1000;          // ★ 估算：端點沒有每檔的累積成交金額
      if (x.time && x.time > at) at = x.time;
    });
    gids.forEach(gid => {
      let sum = 0, hit = 0;
      ((det[gid] || {}).members || []).forEach(m => {
        const c = String(m.code);
        if (stv[c] == null) return;
        hit++; sum += stv[c] / Math.max(1, w[c] || 1);
      });
      if (hit) tv[gid] = sum;
    });
    return { tv, stv, at, codes, gids };
  }

  async function sklFetch(sd) {
    if (!window.Live || !window.Live.fetchQuotes) throw new Error('即時報價載入失敗');
    const { codes } = sklCodes(sd);
    if (!codes.length) throw new Error('尚無成分股資料');
    const q = {};
    let reqs = 0;
    for (let i = 0; i < codes.length; i += SKL_BATCH) {
      Object.assign(q, await window.Live.fetchQuotes(codes.slice(i, i + SKL_BATCH)));
      reqs++;
    }
    const { tv, stv, at } = sklCompute(sd, q);
    if (!Object.keys(tv).length) throw new Error('報價回來了，但沒有一個板塊算得出成交值');
    /* 分母那一格：Market3 有多久沒更新就自己叫它一次。使用者開過「總覽」的話
       它本來就每分鐘在跑（零額外請求）；沒開過的話這裡會多 3 個請求，
       而那是「台股總成交值」這一格唯一的真實來源，值得。*/
    try {
      const M = window.Market3;
      if (M) {
        if (!M.lastAt || Date.now() - M.lastAt > 90 * 1000) await M.refresh(true);
        SKL.marketAmt = M.marketAmt;
      }
    } catch (e) { SKL.marketAmt = null; }          // 大盤抓不到不該讓整個即時模式失敗
    SKL.tv = tv; SKL.stv = stv; SKL.codes = codes.length; SKL.reqs = reqs;
    SKL.quoteAt = at; SKL.at = Date.now(); SKL.err = '';
    return tv;
  }

  // 狀態列（就在拉Bar 底下那一行）。誠實標示全部寫在這裡，不要散在圖上。
  function sklStamp() {
    const el = $('#sankeyLive');
    const btn = $('#sankeyLiveBtn');
    if (btn) { btn.classList.toggle('on', SKL.on); btn.setAttribute('aria-pressed', SKL.on ? 'true' : 'false'); }
    liveDim('#sankeyDays', SKL.on);
    tlSync();
    { const sc = $('#flowSankeyCard'); if (sc) sc.dataset.snapLive = !SKL.on ? 'close' : (SKL.err ? 'err' : (SKL.busy && !SKL.at ? 'pending' : 'live')); }   // 截圖就緒旗標
    if (!el) return;
    if (!SKL.on) { el.hidden = true; el.innerHTML = ''; return; }
    el.hidden = false;
    if (SKL.busy && !SKL.at) { el.innerHTML = '<b>即時</b>　抓取中…'; return; }
    if (SKL.err) { el.innerHTML = `<b class="bad">即時抓不到</b>　${fmt.esc(SKL.err)}　·　再按一次「即時」可退回盤後資料`; return; }
    // ★ 2026-10-08 Andy（截圖這一整行）：「這拿掉」→ 正常狀態不再顯示口徑說明列；只有抓取中／抓不到才出現
    el.hidden = true; el.innerHTML = '';
  }

  /* 今日時間軸：游標釘在過去時，分流樹改吃那一格的報價包（sklCompute，與即時同一條公式）。 */
  function sklTapeApply() {
    const st = sankeyState; if (!st) return;
    const key = Tape.curT;
    if (SKL.tapeKey === key && Object.keys(SKL.tv).length) return;
    const r = sklCompute(st.sd, Tape.q());
    if (Object.keys(r.tv).length) { SKL.tv = r.tv; SKL.stv = r.stv; SKL.quoteAt = r.at; SKL.at = Date.now(); SKL.err = ''; SKL.tapeKey = key; }
    else { SKL.tv = {}; SKL.stv = {}; SKL.err = '這個時點沒有快照'; SKL.tapeKey = ''; }
    SKL.busy = false;
    renderSankey(st.sd, st.k, sankeySel); sklStamp();
  }
  async function sklTick() {
    if (!SKL.on || SKL.busy) return;
    if (window.Tape && Tape.pinned()) { sklTapeApply(); return; }
    // ★ 2026-09-29：計時器 5 秒一跳；盤後只在還沒抓過／超過 30 分鐘才真的抓（Live.due）
    if (window.Live && window.Live.due && !window.Live.due(SKL.at)) return;
    const st = sankeyState; if (!st) return;
    /* 換到站內別的分頁時容器還在 DOM、只是被藏起來（offsetParent 是 null）。
       這時候不要打報價 —— 使用者根本沒在看這張圖，每分鐘 2 個請求純浪費。
       回到資金流向頁時計時器還在，下一輪就自己接上。*/
    { const el = $('#sankey'); if (el && el.offsetParent === null) return; }
    if (window.Live && window.Live.cooling && window.Live.cooling('skl')) return;   // 上一輪失敗 → 退避中（10、20、40…秒）
    SKL.busy = true; SKL.intraday = !window.Live || window.Live.isIntraday();
    sklStamp();
    const t0 = Date.now();
    try { await sklFetch(st.sd); if (window.Live && window.Live.report) window.Live.report('skl', true); }
    catch (e) { SKL.err = String((e && e.message) || e).slice(0, 80); SKL.tv = {}; SKL.stv = {}; if (window.Live && window.Live.report) window.Live.report('skl', false, t0); }
    finally {
      SKL.busy = false;
      const s2 = sankeyState;
      if (SKL.on && s2) renderSankey(s2.sd, s2.k, sankeySel);
      sklStamp();
    }
  }

  /* 退出即時。`redraw=false` 給「使用者自己拖時間軸」用 ——
     那一路本來就會接著重畫一次，這裡再畫一次等於同一幀畫兩張圖。*/
  function sklOff(redraw) {
    SKL.tapeKey = '';
    if (SKL.timer) { clearInterval(SKL.timer); SKL.timer = null; }
    SKL.on = false; SKL.tv = {}; SKL.stv = {}; SKL.err = '';
    sklStamp();
    if (redraw !== false) { const st = sankeyState; if (st) renderSankey(st.sd, st.k, sankeySel); }
  }

  function sklToggle() {
    if (SKL.on) return sklOff();
    if (!liveOK()) return;                     // 不是管理者：即時打不開（DECISIONS #326）
    if (SKL.timer) { clearInterval(SKL.timer); SKL.timer = null; }
    SKL.on = true;
    stopAllPlay();                     // 即時和「往回播」是互斥的兩件事，同時跑只會互相蓋
    SKL.err = ''; SKL.at = 0; SKL.tv = {}; SKL.stv = {};
    if (window.Live && window.Live.report) window.Live.report('skl', true);   // 重新打開：清掉上次的退避
    SKL.intraday = !window.Live || window.Live.isIntraday();
    sklStamp();
    sklTick();
    SKL.timer = setInterval(() => { if (!document.hidden) sklTick(); }, SKL_MS);
  }

  // 拉Bar 建好之後才掛得上去（playBar 會把整個容器的 innerHTML 換掉）
  function sklMountBtn() {
    const box = $('#sankeyDays'); if (!box || $('#sankeyLiveBtn')) return;
    if (!liveOK()) return;                     // 不是管理者：「即時」鈕不掛（DECISIONS #326）
    box.classList.add('rbar');         // 沒有拉Bar（只有一天資料）時容器還沒有這個類，鈕會沒有樣式
    const b = document.createElement('button');
    b.type = 'button'; b.id = 'sankeyLiveBtn'; b.className = 'pb livebtn';
    b.textContent = '即時';
    b.title = '切到盤中即時：板塊成交值改用即時報價估算（價 × 量），每 5 秒更新';
    b.setAttribute('aria-pressed', 'false');
    b.onclick = sklToggle;
    box.appendChild(b);
    /* ★ 2026-09-26（晚）：版面三選一分段鈕 #sankeyStyleSeg 整個拿掉（Andy：「只留下經典光纖版本」）。
       改前：這裡建一組「經典光纖／拓撲／經典」三顆鈕，設定記在 tw.sankey.mode。*/
    /* 換主題會把整頁重畫一次（applyTheme → route），playBar 連帶把這一排的 innerHTML
       換掉，所以這顆鈕是全新的一顆。即時模式如果還開著，要把「亮起來」的樣子補回去，
       不然畫的明明是即時資料、鈕看起來卻是關的。*/
    sklStamp();
  }

  function renderSankey(sd, idx, sel) {
    const el = $('#sankey'); if (!el) return;
    /* 空狀態要把 JS 量出來的高度也清掉 —— `.isempty` 收的是 CSS 的 min-height，
       收不掉寫在 style 上的 height，不清就會留一個 900px 的黑方塊。*/
    const bail = (msg) => { if (window.FlowTopo) window.FlowTopo.destroy(el);
      el.style.height = ''; el._skShape = ''; return empty('sankey', msg); };
    if (!sd || !sd.dates || !sd.dates.length) return bail('尚無資金分流樹資料');
    const D2 = sd.dates;
    const k = Math.max(0, Math.min(D2.length - 1, idx == null ? D2.length - 1 : idx));
    const day = D2[k];
    const roster = (sd.groups || []);
    if (!roster.length) return bail(`${day} 這天沒有資料`);
    sel = sel || null;
    sankeySel = sel;
    sankeyState = { sd, k };
    /* ★ 先決定「面板要放右邊還是放下面」，再量圖有多寬 —— 順序不能反。
       右側面板固定 300px ＋ 14px 間距，1280～1440 的筆電一開面板圖就掉到 700px 以下，
       接著被判成窄畫面、代表股那一層整個被收掉：**點族群想看成分股，反而看不到成分股**。
       所以量一下「如果面板放右邊，圖還剩幾 px」，撐不住四層就把面板改放到圖下面。
       判準是「圖剩幾 px」不是「螢幕幾 px」（中間隔著側欄與卡片內距），所以只能用 JS 量，
       媒體查詢算不出來。*/
    const row = $('#sankeyRow');
    if (row) {
      const rw = row.clientWidth || 0;
      // 2026-10-07：右欄常駐（未點族群＝資金流向排名、點了＝成分股），寬 340 ＋ 14 間距
      row.classList.toggle('stack', rw > 0 && rw - 354 < SANKEY_NARROW);
    }
    const topo = sankeyTopoOn();
    // 拓撲版自己控欄寬（成分股只長在點開的族群），不需要「窄版收掉代表股」那一套
    const narrow = !topo && (el.clientWidth || 9999) < SANKEY_NARROW;
    if (topo) {
      // 從經典版切過來：收掉 ECharts 實例與它那層小圓點（兩套不能疊在同一個容器）
      stopSankeyFlow();
      try { const ec = window.echarts && echarts.getInstanceByDom(el); if (ec) { ec.dispose(); delete charts[el.id]; } } catch (e) { /* 忽略 */ }
      el._skShape = '';
    } else if (window.FlowTopo && window.FlowTopo.has(el)) { window.FlowTopo.destroy(el); el.style.height = ''; }
    const selG = sel && sel.gid, selC = sel && sel.chain;
    const gs = roster.map(g => ({ ...g, v: (g.tv || [])[k],
      prev: k > 0 ? (g.tv || [])[k - 1] : null }));       // 前一天：給「比昨天多還是少」用
    /* ★ 即時模式（Andy 2026-09-21「即時」鈕）：把手寫板塊的成交值換成即時估算值。
       自動桶（ind_*）抓不到，所以**留著收盤值、標成「盤後」、而且不進分母** ——
       上午十點拿「板塊的部分成交值」去和「自動桶的整天成交值」比，
       自動桶會被灌成第一名，那比不做還糟。*/
    const live = SKL.on && !SKL.err && Object.keys(SKL.tv).length ? SKL : null;
    if (live) gs.forEach(g => {
      const lv = live.tv[g.gid];
      if (lv != null) { g.v = lv; g.prev = null; g.live = true; }
      else { g.stale = true; g.prev = null; }             // 盤後：不比前一天（兩邊不是同一個時點）
    });
    const leaves = (sd.leaves || {})[day] || [];
    const prevLeaves = k > 0 ? ((sd.leaves || {})[D2[k - 1]] || []) : [];
    /* 分母。即時模式只加總「有即時值」的板塊 —— 這就是那條不准打折的規矩：
       佔比一定要用「板塊 ÷ 所有即時板塊加總」，不要拿估算的分子去除
       `Market3.marketAmt` 那個真實分母（會系統性偏掉）。*/
    const total = (live ? gs.filter(g => g.live) : gs).reduce((s2, g) => s2 + (g.v || 0), 0) || 1;
    /* 大小的基準。平常是「全期間最大值」（換日期時大小才有可比性）；
       即時模式改成「這一輪的最大值」—— 盤中累積的成交值本來就比整天小，
       跟 60 天最大值比的話開盤半小時整張圖只剩幾個小點，等於看不到東西。*/
    let maxV = 1;
    if (live) gs.forEach(g => { if (g.live && g.v > maxV) maxV = g.v; });
    else roster.forEach(g => (g.tv || []).forEach(v => { if (v != null && v > maxV) maxV = v; }));
    const lt = theme() === 'light';
    const HI = lt ? .62 : .95, LO = lt ? .22 : .30;          // 顏色深淺的上下限
    const DIM = 0.14;                                        // 沒量／沒被選中時壓到多暗
    const ratio = (v) => Math.min(1, Math.max(0, (v || 0) / maxV));
    const alpha = (v) => LO + (HI - LO) * ratio(v);
    const size = (v) => 8 + 22 * Math.sqrt(ratio(v));
    const width = (v) => 1 + 7 * ratio(v);
    /* 每一層的 % 都是「佔它上一層」的比重（分母寫在 #sankeySub 與「怎麼看」裡）。
       為什麼不全部用全市場當分母：代表股對全市場的佔比常常是 0.1%、0.2%，
       整欄看起來都一樣，等於沒寫；「台積電佔晶圓代工 49.8%」才回答得了
       「這個族群的錢是不是集中在一檔上」。*/
    const pct = (v, base) => fmt.n((v || 0) / (base || 1) * 100, 1);
    /* 比昨天多還是少（Andy「更豐富」）：紅漲綠跌，用 rich text 才能只給箭頭上色、
       族群名維持原本的顏色。沒有前一天（第一天）就不畫。*/
    /* ★ 2026-09-24 設計系統 v2 第 5 批（規格 §3.3）：字的層次 ——
         產業鏈 13px 粗體 --ink、族群 12px --ink-2（每條鏈流量第一名粗體 --ink）、% 一律 12px --ink-3。
       每一段都自己帶面板色描邊（rich 段落不一定繼承外層的 textBorder）。*/
    const skBd = { textBorderColor: CH.panel, textBorderWidth: 3 };
    const RICH = { up: { color: CH.up, fontSize: 12, ...skBd }, dn: { color: CH.down, fontSize: 12, ...skBd },
      fl: { color: CH.ink3, fontSize: 12, ...skBd },
      cn: { fontSize: 13, fontWeight: 700, color: CH.ink, ...skBd },
      gn: { fontSize: 12, color: CH.ink2, ...skBd },
      gb: { fontSize: 12, fontWeight: 700, color: CH.ink, ...skBd },
      gp: { fontSize: 12, color: CH.ink3, padding: [0, 0, 0, 6], ...skBd },
      gq: { fontSize: 12, color: CH.ink3, ...skBd } };                 // 窄畫面換行後的那一行 %（不用左邊留白）
    const rtx = (s) => String(s).replace(/[{}|]/g, ' ');   // rich text 的保留字元
    const dodTag = (v, prev) => {
      if (v == null || prev == null || prev <= 0) return '';
      const d = (v - prev) / prev * 100;
      if (!isFinite(d)) return '';
      const key = d > 1 ? 'up' : d < -1 ? 'dn' : 'fl';
      const arrow = d > 1 ? '▲' : d < -1 ? '▼' : '＝';
      return `{${key}| ${arrow}${fmt.n(Math.abs(d), 0)}%}`;
    };
    const dodText = (v, prev) => {
      if (v == null || prev == null || prev <= 0) return '';
      const d = (v - prev) / prev * 100;
      if (!isFinite(d)) return '';
      return `<br>比前一天 <span style="color:${upDown(d)}">${d > 0 ? '+' : ''}${fmt.n(d, 1)}%</span>`;
    };

    const byG = {};
    /* 即時模式下代表股那一欄也換成估算值（報價本來就是逐檔抓的，不多打一個請求）。
       自動桶底下的代表股抓不到，維持收盤值並標 stale。*/
    leaves.forEach(x => {
      const lv = live ? live.stv[String(x.code)] : null;
      /* ★ 2026-09-24：後端的 x.tv 已經是「整檔成交值 ÷ 掛的族群數 n」（和族群成交值同一套 1/n），
         即時估算值也要照除，不然雙掛股在即時模式下又會衝破 100%。*/
      const nn = Math.max(1, +x.n || 1);
      const row = live ? { ...x, tv: lv == null ? x.tv : lv / nn, tv_full: lv == null ? x.tv_full : (nn > 1 ? lv : undefined), stale: lv == null } : x;
      (byG[x.gid] = byG[x.gid] || []).push(row);
    });
    const prevByCode = {};
    prevLeaves.forEach(x => { prevByCode[x.gid + '|' + x.code] = x.tv; });

    /* ---- 第 1 層：產業鏈。
       **歷史回放**：順序用最後一天排一次，之後不隨日期改變（位置固定，2026-09-20 拍板）。
       **即時模式**：改用這一輪的即時值重排（Andy 2026-09-21「會自動交換位置」）。
       整條鏈都抓不到即時（例如「其他產業別」全是自動桶）的排到最後 ——
       它留著的是上一個收盤的整天成交值，混進來排就會永遠佔著第一名。*/
    const lastIdx = D2.length - 1;
    const chainOrder = [];
    const chainOf = {};
    const gOf = {};
    gs.forEach(g => { gOf[g.gid] = g; });
    roster.forEach(g => {
      const cid = g.chain || 'other';
      if (!chainOf[cid]) { chainOf[cid] = { cid, name: g.chain_name || chainLabel(cid), gids: [], last: 0, nowV: 0, anyLive: false }; chainOrder.push(chainOf[cid]); }
      chainOf[cid].gids.push(g.gid);
      chainOf[cid].last += (g.tv || [])[lastIdx] || 0;
      const cur = gOf[g.gid];
      if (cur && cur.live) { chainOf[cid].nowV += cur.v || 0; chainOf[cid].anyLive = true; }
    });
    chainOrder.sort(live
      ? (a, b) => (b.anyLive ? b.nowV : -1) - (a.anyLive ? a.nowV : -1)
      : (a, b) => b.last - a.last);

    const seen = new Set(['台股成交值']);
    const nameOfG = {};

    /* ★ 點族群 → 水流延伸出**全部**成分股（Andy 2026-09-21：「當我點擊族群 會延伸顯示
       其他股票…水流原本出現前三名，但因為我點擊了那個族群，他就會延伸前三名之後的全部顯示」）。
       掛在既有的 `DRILL.gid` 上（點節點、點晶片、點輪動時鐘都是同一份狀態），
       不另開一套「展開中」的旗標 —— 再點一次／點背景／ESC 都已經會 `drillClose()`，
       收回自然就跟著發生，不用寫第二套復原。

       ★★ 口徑：**分母用「這個族群成分股成交值的加總」，不是族群節點自己的值。**
       兩者在多數族群相等，但有股票同時掛兩個板塊時不相等 —— 後端的族群成交值是
       1/n 拆分過的（例如 HBM 少 12%）。展開之後全部成分股都在畫面上，
       拿族群值當分母的話百分比會加到 111%，一眼就看得出是錯的；
       而且右側 `#sankeyPanel` 面板用的就是「成分股加總」這個分母
       （`renderDrillPanel` 的 `sum`），兩邊對不起來就是 bug。
       所以這裡刻意和面板走同一份資料（`groups_detail`）、同一個分母。

       即時模式下值換成 `SKL.stv` 的估算（報價本來就逐檔抓，不多打一個請求），
       分母同步換成「有報價的成分股加總」，圖上仍然自洽；
       右側面板是盤後那一份，差異寫在 tooltip 與副標裡，不假裝一樣。*/
    const expandRows = (gid) => {
      const det = (D.groups_detail || {})[gid] || {};
      /* ★ 2026-10-07：有逐日成分股（sankey_daily.members）就用拉桿那一天的值 ——
         右欄清單也是同一份同一天（sankeyMemFlow），兩邊的 % 才會逐字相同，
         而且拉到過去時展開的葉子不再停在最新一天。即時模式照舊用報價估算。*/
      const fmv = !live ? sankeyMemFlow(gid) : null;
      if (fmv) {
        const rows = fmv.rows.filter(r => r.tv > 0).map(r => ({ code: r.code, name: r.name, tv: r.tv }))
          .sort((a, b) => b.tv - a.tv);
        return { rows, sum: rows.reduce((s2, r) => s2 + r.tv, 0) };
      }
      const rows = (det.members || []).map(m => {
        const code = String(m.code);
        const lv = live ? live.stv[code] : null;
        return { code, name: m.name || code, tv: live ? (+lv || 0) : (+m.turnover || 0) };
      }).filter(r => r.tv > 0).sort((a, b) => b.tv - a.tv);   // 當天沒量的不列
      return { rows, sum: rows.reduce((s2, r) => s2 + r.tv, 0) };
    };
    // lcol＝線的顏色（所屬產業鏈的識別色，v2 第 5 批）；col＝點的顏色（族群色，照舊）
    const expandBabies = (g, col, off, fade, lcol) => {
      lcol = lcol || col;
      const { rows, sum } = expandRows(g.gid);
      if (!rows.length || !(sum > 0)) return null;            // 一檔都算不出來就退回原本的三檔
      const head = rows.slice(0, SANKEY_EXPAND_MAX);
      /* 被使用者點開、要單獨畫一顆的那幾檔從「其餘」裡扣掉 ——
         不扣的話同一檔會同時出現在自己的節點和「其餘 N 檔」的加總裡。*/
      const rest = rows.slice(SANKEY_EXPAND_MAX).filter(r => !DRILL.stocks.has(r.code));
      /* 展開之後全部成分股本來就都在圖上了，所以「從右欄點個股」不再是「多長一顆」，
         而是**把已經在的那一顆標起來**（亮邊框＋虛線，和收合狀態下那顆自己長出來的一樣）。
         不標的話使用者點了清單，圖上完全沒有回應，會以為點壞了。*/
      const out = head.map(r => {
        const pk = DRILL.stocks.has(r.code);
        return {
          name: uniqName(seen, `${r.name} ${r.code}`), value: r.tv, code: r.code, gidOf: g.gid,
          shown: r.name, dim: off, share: r.tv / sum, base: sum, expanded: true, gsum: sum,
          picked: pk,
          symbolSize: Math.max(pk ? 7 : 6, size(r.tv) * .62),
          itemStyle: { color: hexA(col, alpha(r.tv) * (pk ? .95 : .85)),
            borderColor: pk ? hexA(CH.ink2, .9) : 'transparent', borderWidth: pk ? 1.4 : 0, opacity: fade },
          lineStyle: { color: hexA(lcol, alpha(r.tv) * .7), width: Math.max(1, width(r.tv) * .7),
            ...(pk ? { type: 'dashed' } : {}), opacity: fade },
          label: { formatter: `${r.name} ${pct(r.tv, sum)}%`, opacity: fade, rich: RICH },
        };
      });
      if (rest.length) {
        const rv = rest.reduce((s2, r) => s2 + r.tv, 0);
        /* 「其餘 N 檔」：量沒有被丟掉，只是收成一顆灰色虛線的點。
           不給 code＝點它不會跳頁（它不是一檔股票）；要看完整名單就看右邊那一欄。*/
        out.push({
          name: uniqName(seen, `其餘 ${g.gid}`), value: rv, gidOf: g.gid, restN: rest.length,
          shown: `其餘 ${rest.length} 檔`, dim: off, share: rv / sum, base: sum, expanded: true, gsum: sum,
          symbolSize: Math.max(6, size(rv) * .62),
          itemStyle: { color: hexA(CH.ink3, .55), borderColor: 'transparent', opacity: fade },
          lineStyle: { color: hexA(CH.ink3, .45), width: Math.max(1, width(rv) * .6), type: 'dashed', opacity: fade },
          label: { formatter: `其餘 ${rest.length} 檔 ${pct(rv, sum)}%`, opacity: fade, rich: RICH },
        });
      }
      return out;
    };
    const chainNodes = chainOrder.map(ch => {
      const mine = gs.filter(g => (g.chain || 'other') === ch.cid);
      /* 族群層的排序和上面產業鏈層同一條規矩：歷史回放沿用 `sd.groups` 的原始順序
         （後端依最新一天排過一次，位置固定）；即時模式依這一輪的即時值重排，
         抓不到即時的自動桶排到最後。*/
      if (live) mine.sort((a, b) => (b.live ? b.v || 0 : -1) - (a.live ? a.v || 0 : -1));
      // 即時模式：鏈的值只加總有即時值的板塊，和上面的 total 同一個分母口徑
      const cv = (live ? mine.filter(g => g.live) : mine).reduce((s2, g) => s2 + (g.v || 0), 0);
      const cprev = mine.reduce((s2, g) => s2 + (g.prev || 0), 0);
      const cAllStale = !!live && !mine.some(g => g.live);      // 整條鏈都是自動桶（例如「其他產業別」）
      const cOff = (selC && selC !== ch.cid) || (selG && !ch.gids.includes(selG));
      const cFade = cOff ? DIM : 1;
      const ccol = L.gcolor[ch.gids[0]] || CH.cyan;
      // v2 第 5 批：每條鏈裡流量第一名的族群，名字用粗體（不靠顏色也看得出「這條鏈的錢主要去哪」）
      const topGid = (mine.filter(g => (g.v || 0) > 0 && !g.stale).sort((a, b) => b.v - a.v)[0] || {}).gid;
      const kids = mine.map(g => {
        const col = L.gcolor[g.gid] || CH.cyan;
        const has = g.v != null && g.v > 0;
        const off = cOff || (selG && selG !== g.gid);
        const fade = off ? DIM : 1;
        const gv = g.v || 0;
        /* 展開中的那一個族群（`DRILL.gid`）：葉子從固定 3 檔換成全部成分股。
           窄畫面（< SANKEY_NARROW）本來就沒有代表股這一層，所以不展開 ——
           那時候完整名單在圖下方的面板裡，字還讀得到。*/
        /* ★ 2026-09-21 Andy 對「ETF 那桶 356 檔、上限 20 ＋『其餘 336 檔』」的答覆是「不用」。
           所以展開**只給人工族群**，`ind_*` 自動桶（半導體業・其他、ETF…）不展開 ——
           它們是「不屬於任何人工族群的股票」的收容桶，不是一個有意義的族群，
           把 356 檔 ETF 攤在圖上也讀不出任何東西。點它一樣會開右邊的面板，
           要看完整名單就在那裡看。
           自動桶排除之後，真正的族群最大是 bank 16 檔、其餘 ≤ 11 檔，
           所以 20 檔上限與「其餘 N 檔」那顆節點都不會再被觸發 ——
           程式留著當防線（YAML 是人工維護的，哪天有人加到 21 檔也不會爆版面），
           但正常情況下畫的一律是完整名單。*/
        const canExpand = DRILL.gid === g.gid && !String(g.gid || '').startsWith('ind_');
        const expanded = !narrow && canExpand ? expandBabies(g, col, off, fade, ccol) : null;
        const babies = expanded || (narrow ? [] : (byG[g.gid] || []).slice().sort((a2, b2) => b2.tv - a2.tv)
          .slice(0, SANKEY_KIDS).map(x => {
            /* 前端這一層也擋一次「nan」。根因在後端（見 pipeline/compute/rrg.py 的註解）已經修掉，
               但使用者的瀏覽器可能還快取著舊的 sankey_daily.json，那一份裡每一檔都叫「nan」。*/
            const nm = leafName(x);
            const p = prevByCode[x.gid + '|' + x.code];
            return {
              name: uniqName(seen, `${nm} ${x.code}`), value: x.tv, code: x.code, gidOf: g.gid,
              shown: nm, dim: off, share: gv > 0 ? x.tv / gv : null, prev: p == null ? null : p,
              stale: !!x.stale, tvFull: x.tv_full != null ? x.tv_full : null, nG: +x.n || 1,
              symbolSize: x.stale ? 5 : Math.max(6, size(x.tv) * .62),
              itemStyle: { color: hexA(col, x.stale ? DIM : alpha(x.tv) * .85), borderColor: 'transparent', opacity: fade },
              lineStyle: { color: hexA(ccol, (x.stale ? DIM : alpha(x.tv) * .7)), width: x.stale ? 0.8 : Math.max(1, width(x.tv) * .7), opacity: fade },
              /* ★ 代表股那一欄也要標占比（Andy 2026-09-20 第 3 件）。
                 分母是**所屬族群**，畫面上寫清楚（#sankeySub 與「怎麼看」都寫了）。*/
              label: { formatter: x.stale ? `${nm} 盤後` : gv > 0 ? `${nm} ${pct(x.tv, gv)}%` : nm,
                opacity: fade, rich: RICH },
            };
          }));
        /* 階段三（Andy 2026-09-21「也可以點擊，並顯示在圖上」）：
           使用者在成分股清單裡點開的個股，要掛在**它所屬的族群**底下多長出一個葉節點。
           流量用成交值、% 的分母是所屬族群（沿用 D4 已經拍板的口徑）。
           ★ 值的來源有兩種，因為逐日檔（sankey_daily）每天每族群只存前 3 大：
             · 那一天剛好在前 3 大 → 用當天的值（和固定那三顆同一個基準）
             · 不在 → 退回 groups_detail 的**最新交易日**成交值，並在小框裡標「最新」，
               不要讓使用者以為那是他正在看的那一天的數字。
           ★ 邊框用 ink2、線用虛線：一眼看得出「這顆是我自己點開的」，
             和固定的三顆代表股分得出來。*/
        if (!narrow && DRILL.gid === g.gid && DRILL.stocks.size) {
          const have = new Set(babies.filter(b => b.code).map(b => String(b.code)));
          const det = (D.groups_detail || {})[g.gid] || {};
          DRILL.stocks.forEach(code => {
            code = String(code);
            if (have.has(code)) return;
            const m = (det.members || []).find(z => String(z.code) === code);
            const dayRow = (byG[g.gid] || []).find(z => String(z.code) === code);
            const tv = dayRow ? +dayRow.tv : (m ? +m.turnover : 0);
            if (!(tv > 0)) return;
            const nm = (dayRow && leafName(dayRow)) || (m && m.name) || code;
            babies.push({
              name: uniqName(seen, `${nm} ${code}`), value: tv, code, gidOf: g.gid,
              shown: nm, dim: off, share: gv > 0 ? tv / gv : null, picked: true,
              est: !dayRow, prev: null,
              symbolSize: Math.max(7, size(tv) * .62),
              itemStyle: { color: hexA(col, alpha(tv) * .9), borderColor: hexA(CH.ink2, .9),
                borderWidth: 1.4, opacity: fade },
              lineStyle: { color: hexA(ccol, alpha(tv) * .75), width: Math.max(1.2, width(tv) * .7),
                type: 'dashed', opacity: fade },
              label: { formatter: gv > 0 ? `${nm} ${pct(tv, gv)}%` : nm, opacity: fade, rich: RICH },
            });
          });
        }
        // 補到固定格數：看不見的佔位節點，只為了讓縱向空間每天都一樣
        for (let i = babies.length; !narrow && i < SANKEY_KIDS; i++) {
          babies.push({ name: uniqName(seen, ` ${g.gid}#${i}`), value: null, placeholder: true,
            symbolSize: 0, itemStyle: { opacity: 0 }, lineStyle: { opacity: 0 }, label: { show: false } });
        }
        const gname = uniqName(seen, g.name);
        nameOfG[g.gid] = gname;
        /* ★ 即時模式：抓不到的自動桶一律標「盤後」而且不給 % ——
           它的值是上一個收盤的整天成交值，和旁邊的盤中估算值不是同一個時點，
           放一個百分比在旁邊就是在騙人（不准假裝整張圖都是即時的）。*/
        /* ★ 即時模式下自動桶要畫成「不參與比較」的樣子（小點＋細線＋壓暗）。
           它留著的是**上一個收盤的整天成交值**，比盤中半天的估算值大得多 ——
           照原本的規則畫，ETF 會變成整張圖最粗的那一條、旁邊還寫著「盤後」，
           那是最糟的一種誤導：標示是對的，但圖在說另一件事。*/
        const shrink = !!g.stale;
        const drawn = has && !shrink;
        const gk = g.gid === topGid ? 'gb' : 'gn';
        return { name: gname, value: gv, gid: g.gid, chainOf: ch.cid, children: babies,
          nodata: !has, dim: off, prev: g.prev, base: cv, stale: !!g.stale, isLive: !!g.live,
          expanded: !!expanded, esum: expanded ? expanded[0].gsum : null,
          symbolSize: drawn ? size(g.v) : 6,
          itemStyle: { color: hexA(col, drawn ? alpha(g.v) : DIM), borderColor: 'transparent', opacity: fade },
          /* v2 第 5 批：線改用**所屬產業鏈**的識別色（點仍是族群色）—— 同一條鏈的線同一個色相，分組一眼看得出來。
             深淺仍照錢多寡（Andy 2026-09-18「金資越多的 顏色越深也越粗」，這張圖的既有指示，不動）。*/
          lineStyle: { color: hexA(ccol, (drawn ? alpha(g.v) : DIM) * .8), width: drawn ? width(g.v) : 0.8, opacity: fade },
          /* 窄畫面把名稱與百分比拆成兩行、並且不畫 ▲▼：
           324px 的手機一欄只有 60~70px，寫成一行的話「電腦及週邊設備業 6.6% ▲32%」
           會直接被畫布右緣裁掉，連百分比都看不到（截圖量到的）。
           兩行＋截斷之後至少「是誰、佔多少」一定讀得到，▲▼ 點一下看小框還是有。*/
        label: { formatter: g.stale ? `{${gk}|${rtx(g.name)}}${narrow ? '\n' : ' '}盤後`
          : has ? (narrow ? `{${gk}|${rtx(g.name)}}\n{gq|${pct(gv, cv)}%}`
            // ▾ ＝ 這個族群現在是展開的（再點一次收回）。標在名字前面，不用讀說明也知道。
            : `${expanded ? '▾ ' : ''}{${gk}|${rtx(g.name)}}{gp|${pct(gv, cv)}%}${dodTag(gv, g.prev)}`) : `{gn|${rtx(g.name)}} 無資料`,
          ...(narrow ? { width: 116, overflow: 'truncate', lineHeight: 13, fontSize: 12 } : {}),
          opacity: off ? 0.35 : (drawn ? 1 : 0.55), rich: RICH } };
      });
      const cname = uniqName(seen, ch.name);
      ch.node = cname;
      /* v2 第 5 批：產業鏈節點改成直立細長條（寬 4、高＝從它出發的線加總、最小 8、圓角）——
         讀起來就是「一條河分成幾支」。以前是一顆和族群一樣的圓點，分不出哪一層是鏈。*/
      const barH = Math.max(8, Math.round(kids.reduce((a, k2) => a + ((k2.lineStyle || {}).width || 0), 0)));
      return { name: cname, value: cv, chain: ch.cid, children: kids, prev: cprev, base: total,
        stale: cAllStale,
        symbol: 'roundRect', symbolSize: [4, barH],
        itemStyle: { color: hexA(ccol, cOff ? DIM : Math.min(1, alpha(cv / 2) + .1)), borderColor: 'transparent', opacity: cFade },
        lineStyle: { color: hexA(ccol, (cOff ? DIM : alpha(cv / 2)) * .85), width: Math.max(1.4, width(cv / 2)), opacity: cFade },
        label: { formatter: cAllStale ? `{cn|${rtx(ch.name)}}${narrow ? '\n' : ' '}盤後`
          : narrow ? `{cn|${rtx(ch.name)}}\n{gq|${pct(cv, total)}%}`
            : `{cn|${rtx(ch.name)}}{gp|${pct(cv, total)}%}${dodTag(cv, cprev)}`,
          fontSize: 13, fontWeight: 700, color: CH.ink,
          ...(narrow ? { width: 108, overflow: 'truncate', lineHeight: 15 } : {}),
          opacity: cOff ? 0.4 : 1, rich: RICH } };
    });
    /* 根節點。★ 即時模式下這一格是唯一一個「真實值」—— `Market3.marketAmt` 是
       台股當日累積成交值（元），盤中就有。第二行才是這張圖底下 % 的分母
       （即時板塊的估算加總），兩個數字一定要分開寫，不然會被讀成同一件事。*/
    const rootLbl = live
      ? `台股成交值 ${SKL.marketAmt != null ? fmt.yi(SKL.marketAmt) : '—'}（真實）`
        + `\n即時板塊合計 ${fmt.yi(total)}（估算 · % 的分母）`
      : `台股成交值 ${fmt.yi(total)}`;
    const root = { name: '台股成交值', value: total, symbolSize: 26, marketAmt: live ? SKL.marketAmt : null,
      itemStyle: { color: hexA(CH.cyan, lt ? .55 : .9), borderColor: 'transparent' },
      /* ★ 窄畫面把根節點的標籤改放**正下方**。
         放右邊的話「台股成交值 8271 億」這一串在 390px 上會橫跨到第二欄，
         整片蓋住產業鏈那幾顆點 —— 實測：在 AI 伺服器那顆點上按下去，
         ECharts 判定你點的是**根節點的標籤**（`p.name` 回「台股成交值」），
         所以「點產業鏈」在手機上完全點不動，而且畫面沒有任何異狀可以看出原因。*/
      label: { formatter: rootLbl, fontWeight: 700, lineHeight: 15, rich: RICH,
        ...(narrow ? { position: 'bottom', distance: 8, align: 'left', fontSize: 12 } : {}) },
      children: chainNodes };

    // 哪一個族群現在是展開的（給副標寫「已展開 N 檔」用；沒有就是 null）
    const expNode = chainNodes.reduce((f, c) => f || (c.children || []).find(g => g.expanded), null);
    const sub = $('#sankeySub');
    if (sub) {
      const selName = selG ? (L.gname[selG] || selG) : selC ? (chainOf[selC] || {}).name : '';
      /* ★ 2026-10-06（Andy：「這類資訊一律拿掉」，DECISIONS #329）：副標開頭的日期／「盤中即時（報價 HH:MM）」拿掉。
         看的是哪一天由「看哪一天」拉Bar 自己寫（最新／YYYY-MM-DD）；即時的「估算」口徑仍留在後面那段（那是口徑不是時段）。*/
      /* ★ 2026-09-24 說明精簡（Andy：「圖上只留功能按鍵及圖表和簡短說明」）：
         副標只留**會跟著狀態變的讀數**（哪一天、% 的分母、固定或換位、篩選、展開），
         每一段的完整說法（四層是什麼、估算口徑、自動桶、怎麼收回）都搬進「怎麼看 ?」（HOW.sankey）。
         ⚠ 「位置固定／換位」這一句仍然一定要跟著模式換（Andy 2026-09-21）——
           即時模式真的會換位，副標卻寫著「位置固定」就是「圖在動、字說不會動」。
         ⚠ 即時的「估算」兩個字不准拿掉：少了它，盤中的成交值會被讀成真實值。*/
      sub.dataset.day = live ? 'live' : (day || '');   // 機器讀數（驗收比對換日），畫面不顯示
      sub.textContent = '% 佔上一層'
        + (live ? '・即時換位（成交值估算）' : topo ? '・依排名換位' : '・位置固定')
        + (narrow ? '・窄版不畫代表股' : '')
        + (selName ? `・只看「${selName}」` : '')
        + (expNode
          ? `・已展開「${expNode.gid ? (L.gname[expNode.gid] || expNode.gid) : ''}」${expNode.children.length} 格`
          : '');
      sub.title = sub.textContent;     // 2026-10-06：電腦版副標單行省略（fit.css），全文滑過看
    }

    /* 葉子數決定這張圖要多高：ECharts 的 tree 是把縱向空間平均分給葉子的，
       高度不夠就會變成一排擠在一起的 11px 字。所以量完葉子數自己算高度，
       不寫死在 CSS（族群數之後會變，寫死等於埋一個以後才會爆的雷）。*/
    const gRows = chainNodes.reduce((s2, c) => s2 + c.children.length, 0);
    /* ★ 2026-09-21：改成數**真正的葉子數**，不再用「族群數 × SANKEY_KIDS」估。
       以前每個族群一定是 3 片葉子，兩者相等；現在展開的族群可以有到 21 片
       （20 檔 ＋「其餘 N 檔」），估算值會少算一大截，標籤就會擠在一起。
       順手也修掉一個一直都在的小問題：使用者從右欄點開的個股本來就會多長葉子，
       高度卻沒跟著加，多開幾檔就開始擠。
       一片葉子 16px 是現況量出來的（54 片 → 928px，沒有重疊）；
       展開之後最多 17 × 3 ＋ 21 ＝ 72 片 → 1216px，所以上限從 1040 放到 1400。*/
    const leafRows = chainNodes.reduce((s2, c) =>
      s2 + c.children.reduce((t, g) => t + (g.children || []).length, 0), 0);
    if (!topo) el.style.height = (narrow ? Math.max(420, gRows * 36 + 48)
      : Math.max(560, Math.min(expNode ? 1700 : 1280, leafRows * 19 + 64))) + 'px';
    /* 2026-10-06 文字重疊普查：上面那句「16px 沒有重疊」是用舊的量法（交疊 > 小框 1/4 才算）量的。
       改用「交疊 > 2px²」量，800px 寬（這張圖退回 ECharts tree 的寬度）同一族群上下兩檔 12px 字
       每一對都疊 1～2px（59 組，例「台積電 39.6%」壓「穩懋 18.2%」）——
       ECharts tree 會在族群之間多留空，真正分到每片葉子的比 16 還少。改 19px、上限 1040→1280（展開 1400→1700）。*/
    /* ★ 高度變了就**先自己 resize 一次**，再去 setOption。
       原因：ECharts 記的是上一次量到的寬高，不會自己去讀 DOM。
       不先 resize 的話它會用「舊高度」算好版面、開始補間，
       然後 ResizeObserver 在下一幀補一次 resize —— resize 是立刻重排、不補間，
       動畫就在第一幀被切斷（實測 y 從 885 直接跳到 1007）。
       先 resize 等於把「容器長高」這件事一次做完，接著的 setOption 才是純粹的位置補間。
       `_roSize` 要同步蓋掉，免得 ResizeObserver 等一下又來一次（見 chart() 裡那道閘門）。*/
    try {
      const prev = window.echarts && echarts.getInstanceByDom(el);
      if (!topo && prev && el.clientHeight > 0) {
        const sig = el.clientWidth + 'x' + el.clientHeight;
        if (el._roSize !== sig) { el._roSize = sig; prev.resize(); }
      }
    } catch (e) { /* 拿不到實例就算了，最多就是少一段動畫 */ }

    // 選項先組成一個物件：拓撲版也要借用同一支提示框內容（tooltip.formatter），不另寫一份
    const skOpt = {
      /* ★ 2026-10-03 一屏看完（DECISIONS #308）：提示框預設 white-space:nowrap，即時模式那段說明（一長句）會撐成一行 ~850px，
         800px 寬的畫面就把頁面撐出 46px 橫向捲軸（新-資金流向「800px 沒有橫向捲軸」紅燈）。改成可折行、最寬 380px（再窄的視窗就是視窗寬 − 32）。 */
      tooltip: { ...tip, extraCssText: (tip.extraCssText || '') + 'white-space:normal;max-width:min(380px,calc(100vw - 32px));', trigger: 'item', triggerOn: 'mousemove',
        formatter: (p) => {
          const d = p.data || {};
          if (d.placeholder) return '';
          if (d.nodata) return `<b>${p.name}</b><br>${day} 這天沒有量`;
          const v = d.value;
          if (v == null) return p.name;
          // 即時模式下自動桶（以及整條都是自動桶的鏈）拿的是收盤值，要講清楚，不要給假的佔比
          if (live && d.stale) {
            return `<b>${fmt.esc(p.name)}</b><br><b>盤後</b>：${fmt.esc(day)} 收盤成交值 ${fmt.yi(v)}`
              + `<br><span class="muted">不進即時佔比的分母</span>`;
          }
          // 每一層都把「金額 ＋ 佔上一層 ＋ 佔全場 ＋ 比前一天」講滿（Andy「需要更豐富」）
          const own = d.code ? (d.shown + ' ' + d.code) : (d.shown || p.name);
          const base = d.base != null ? d.base : (d.share != null ? v / d.share : null);
          return `<b>${fmt.esc(own)}</b><br>成交值 ${fmt.yi(v)}`
            + (base ? `<br>佔上一層 <b>${pct(v, base)}%</b>` : '')
            + `<br>佔全場 ${pct(v, total)}%`
            + dodText(v, d.prev)
            /* 展開狀態下的葉子：分母是「成分股加總」不是族群節點的值，講清楚 ——
               有股票同時掛兩個板塊時族群值是 1/n 拆過的，兩個數字對不起來很正常，
               但沒寫出來的話看起來就像算錯。*/
            + (d.gsum != null ? '<br><span class="muted">分母＝族群成分股成交值加總</span>' : '')
            /* 雙掛股：這一格是流進「這個族群」的那一份（1/n），整檔成交值另外講，免得以為算錯 */
            + (d.tvFull != null && d.nG > 1 ? `<br><span class="muted">整檔成交值 ${fmt.yi(d.tvFull)}；同時掛 ${d.nG} 個族群，`
              + `這裡計 1/${d.nG}</span>` : '')
            + (d.restN ? `<br><span class="muted">第 ${SANKEY_EXPAND_MAX + 1} 名之後 ${d.restN} 檔的加總</span>` : '')
            + (d.expanded && d.esum != null && Math.abs(d.esum - v) / (v || 1) > 0.01
              ? `<br><span class="muted">成分股加總 ${fmt.yi(d.esum)}（跨族群個股依 1/n 拆分）</span>` : '')
            + (d.est ? '<br><span class="muted">（最新交易日成交值）</span>' : '')
            + (live ? '<br><span class="muted">即時：成交值為<b>估算值</b>（成交價 × 累積張數）</span>'
              + (d.marketAmt != null ? `<br>台股總成交值 <b>${fmt.yi(d.marketAmt)}</b>（證交所公布值）` : '') : '');
        } },
      series: [{
        type: 'tree', orient: 'LR', layout: 'orthogonal', edgeShape: 'curve',
        left: 10, right: narrow ? 124 : 132, top: 14, bottom: 18,
        initialTreeDepth: 3, expandAndCollapse: false, roam: false,
        symbol: 'circle',
        label: { position: 'right', distance: 7, color: CH.ink2, fontSize: 12,
          textBorderColor: CH.panel, textBorderWidth: 3, align: 'left', rich: RICH },
        /* ★ 2026-09-24 設計系統 v2：字 11 → 12 之後，最長的代表股名（「主動統一台股增長 9.5%」）會超出
           右邊預留的寬度約 5px（_preview 1280～1920）。葉子的字給寬度上限並截斷，全名在提示框與右邊清單裡。*/
        leaves: { label: { position: 'right', distance: 6, fontSize: 12, color: CH.ink3, rich: RICH,
          textBorderColor: CH.panel, textBorderWidth: 3,          // v2 §3.3-7：描邊明寫（總覽那張本來就有）
          width: (narrow ? 124 : 132) - 12, overflow: 'truncate', ellipsis: '…' } },
        /* hover 一條就把**整條路徑**亮起來、其餘壓暗（Andy 2026-09-20「更豐富」）。
           用 'relative' 不用 'ancestor'：滑到代表股時兩者一樣（葉子沒有子孫），
           但滑到族群時 'relative' 會連它的代表股一起亮 —— 那正是「這個族群的錢去了哪幾檔」。*/
        emphasis: { focus: 'relative', blurScope: 'series' },
        blur: { itemStyle: { opacity: 0.18 }, lineStyle: { opacity: 0.12 }, label: { opacity: 0.25 } },
        /* ★ 2026-09-21：換位與展開都要**補間**，不能瞬間跳（Andy「會自動交換位置」）。
           跳一下人眼追不到誰跟誰換了，那就退化成「圖每分鐘閃一次」。
           `animationDurationUpdate` 只有在 series 身分被保留（setOption 合併）時才有用，
           所以下面的 notMerge 不是常數了。*/
        animationDurationUpdate: 520,
        animationEasingUpdate: 'cubicInOut',
        data: [root],
      }],
      /* ★ 只有版面**型態**真的變了才整張重建（notMerge: true），其餘一律合併。
         型態＝窄畫面翻面（層數從四層變三層）。那一刻本來就沒有「誰換到哪裡」
         這回事，補間反而會看到一堆節點從畫面外飛進來。
         其他情況（換日期、即時重排、展開／收回、聚焦）節點集合大致相同，
         合併才補得了間 —— ECharts 對 tree 是用節點名稱對位的，
         而這張圖的名稱唯一（`uniqName`），所以對得上。
         ⚠ `series[].data` 在合併時是**整個換掉**（ECharts 不會深層合併 data），
           所以「收回」時多出來的葉子會真的消失，不會殘留。*/
    };
    const c = topo ? null : chart('sankey', skOpt, { notMerge: el._skShape !== (narrow ? 'n' : 'w') });
    if (!topo) el._skShape = narrow ? 'n' : 'w';
    // 點節點：經典版（ECharts）與拓撲版共用這一支，下鑽／成分股面板／點個股的行為只有一套
    const onPick = (p) => {
      const d = p.data || {};
      if (d.placeholder) return;
      // 「其餘 N 檔」不是一檔股票，點它不該跳到任何地方（完整名單在右邊那一欄）
      if (d.restN) return;
      if (d.code) return goStock(d.code);
      /* ★ 點族群**不跳頁**：在右邊原地展開成分股的成交值排序（Andy 2026-09-20 第 4 件）。
         要去族群頁的話，面板標題右邊與下方晶片列的 → 都還在。*/
      if (d.gid) {
        // 再點同一個就取消（和下面晶片列、和產業鏈節點同一套語彙）
        if (selG === d.gid) { chipSel.sankey = null; return drillClose(); }
        if (!skDrillOk(d.gid)) return;
        chipSel.sankey = d.gid;
        // ★ 2026-09-21：和輪動時鐘共用同一份下鑽狀態與同一支清單
        drillOpen(d.gid, L.gname[d.gid] || d.gid, sankeyNote(day, k === lastIdx), 'sankeyPanel');
        return renderSankey(sd, k, { gid: d.gid });
      }
      /* ★ 2026-09-21（Andy：「當點擊 AI 伺服器第一個 Node 右邊應當顯示 AI 伺服器，
         並下面多出裡面還蓋族群，並且都具備下拉選單可以看個股」）。
         以前點產業鏈只會把其餘壓暗，右邊什麼都不會出現 —— 圖上最粗的那幾顆點是死的。*/
      if (d.chain) {
        if (selC === d.chain) { return drillClose(); }        // 再點同一條＝取消（和族群同一套語彙）
        const node = chainNodes.find(z => z.chain === d.chain) || {};
        const cv2 = node.value || 0;
        const rows = (node.children || []).map(g => ({
          gid: g.gid, name: L.gname[g.gid] || g.gid, v: g.value || 0,
          share: cv2 > 0 ? (g.value || 0) / cv2 : 0, chg: gchgOf(g.gid),
        })).sort((a, b) => b.v - a.v);
        drillOpenChain(d.chain, (chainOf[d.chain] || {}).name || d.chain, rows,
          `${sankeyNote(day, k === lastIdx)}　·　族群的 % 是佔「${(chainOf[d.chain] || {}).name || d.chain}」這條鏈`,
          'sankeyPanel');
        return renderSankey(sd, k, { chain: d.chain });
      }
      // 根節點（台股成交值）＝回到最上層，和點背景／ESC 同一個結果
      if (p.name === '台股成交值' || p.dataIndex === 0) return drillClose();
    };
    if (c) c.off('click').on('click', onPick);
    if (topo) {
      window.FlowTopo.render(el, root, {
        pal: { dark: !lt, panel: CH.panel, line: CH.line, ink: CH.ink, ink2: CH.ink2, ink3: CH.ink3,
          up: CH.up, down: CH.down, cyan: CH.cyan },
        maxV, total, openGid: DRILL.gid || null,
        /* ★ 2026-09-25：「經典光纖」＝經典版面（四層常駐、代表股三檔、描邊標籤）＋拓撲版的線與粒子 */
        layout: sankeyStyle() === 'fx' ? 'classic' : 'topo',
        /* ★ 2026-09-25：拓撲版換日依排名換位（補間）；回放中用等速、時長＝回放一格（650ms）*/
        playing: () => { const b = document.getElementById('sankeyDays'); return !!(b && b.classList.contains('playing')) || !!(window.Tape && Tape.playing); },
        playFrame: (window.Tape && Tape.playing) ? Tape.stepMs : 650 / playSpd(),     // 今日時間軸播放：與輪盤同一個節奏（ROT_ANIM_MS），一格接著一格
        colorOf: (gid) => L.gcolor[gid],
        rootLines: rootLbl.split('\n'),
        /* ★ 2026-09-25：圖例句（粒子＝資金流動、線越粗＝錢越多、點族群長出成分股）搬進「?」（HOW.sankey）；
           只留「即時」這個狀態字 —— 盤中圖會換位，不標會被讀成歷史回放。*/
        legend: live ? '<b>即時</b>' : '',
        tipHTML: (d) => skOpt.tooltip.formatter({ data: d, name: d.name }),
        onPick: (d, lv) => onPick({ data: d, name: d.name, dataIndex: lv === 0 ? 0 : -1 }),
        onBlank: () => { skLinkClear(); if (drillActive()) drillClose(); },
        // 2026-10-19 多圖連動：滑到族群點 → 右欄那一列 .hl；重畫時把目前的焦點交回去（換日、播放後照樣亮）
        onHover: (d, lv) => { const g = lv === 2 && d && d.gid ? d.gid : null; if (g !== SKLINK.hov) { SKLINK.hov = g; skLinkRows(); } },
        focusGid: skFocus(), focusDim: linkDim(),
      });
    }
    /* ★ 點背景就回復預設（Andy 2026-09-21：「當點擊背景時會恢復 Default 狀態」）。
       ECharts 的 series click 只在點到圖元時才發，所以「點到空白」要跟 zrender 要 ——
       `ev.target` 是 null 就代表這一下沒有打到任何圖元。
       疊在上面那層小圓點 canvas 是 `pointer-events:none`，不會把事件吃掉。
       復原走的是既有的 drillClose()，和 ESC、麵包屑完全同一支（不要寫第二套復原）。*/
    if (c) {
      try {
        const zr = c.getZr();
        /* ★ 絕對不可以寫 `zr.off('click')`。ECharts 自己**也是**在 zrender 上掛 click
           來把原生事件翻譯成 series 的 click —— 整個關掉的話圖上所有節點都點不動了
           （2026-09-21 我就是這樣寫，實測「點 AI 伺服器沒反應」，
           zr 收得到事件、series 的 click 一次都沒進來）。
           所以只解除**上一次自己掛的那一支**，用具名 handler 存在元素上。*/
        if (el._skBlank) zr.off('click', el._skBlank);
        el._skBlank = (ev) => { if (!ev || !ev.target) { if (drillActive()) drillClose(); } };
        zr.on('click', el._skBlank);
      } catch (e) { /* zrender 換版本時最多就是沒有這個功能，不能讓整張圖掛掉 */ }
    }
    /* 族群晶片改成篩選（Andy 2026-09-20：「所有圖表的族群小Tip都需要具備點擊後
       就會在對應圖表上被篩選出去」）。名單也用固定名單，不是只有當天有量的那幾個。
       ★ 2026-09-23：那一整片晶片（排滿兩整行）換成**兩層下拉**（Andy 的「圖二」）。
         行為完全沒變 —— 仍然是單選、仍然是 `chipSel.sankey`、仍然只篩這張圖。*/
    filterDropdown('sankey', gs.map(g => ({ gid: g.gid, name: g.name })), selG,
      (nx) => {
        if (!nx) return drillClose();
        drillOpen(nx, L.gname[nx] || nx, sankeyNote(day, k === lastIdx), 'sankeyPanel');
        renderSankey(sd, k, { gid: nx });
      }, { gate: skDrillOk });
    // 面板開著的話跟著換日期重畫（標題裡的日期與「是不是最新」要跟著走）
    { const box = $('#sankeyPanel');
      // keepChain＝true：換日期不可以把「我是從哪條鏈點進來的」洗掉（麵包屑會突然少一階）
      if (box && !box.hidden && selG) drillOpen(selG, L.gname[selG] || selG, sankeyNote(day, k === lastIdx), 'sankeyPanel', true);
      else if (box && !box.hidden && DRILL.chain && selC === DRILL.chain) {
        // 鏈模式：換日期要把佔比與成交值一起換掉，否則清單會停在剛點下去的那一天
        const node = chainNodes.find(z => z.chain === DRILL.chain);
        if (node) {
          const cv2 = node.value || 0;
          DRILL.chainRows = (node.children || []).map(g => ({
            gid: g.gid, name: L.gname[g.gid] || g.gid, v: g.value || 0,
            share: cv2 > 0 ? (g.value || 0) / cv2 : 0, chg: gchgOf(g.gid),
          })).sort((a, b) => b.v - a.v);
          DRILL.notes.sankeyPanel = `${sankeyNote(day, k === lastIdx)}　·　族群的 % 是佔「${DRILL.chainName}」這條鏈`;
          renderDrillPanel('sankeyPanel');
        }
      } }

    renderSankeyRank();
    /* 小圓點傳輸：等 tree 的版面算完（finished）才讀得到節點座標。
       ★ 2026-09-20 第 2 件（Andy：「並都需要具備資金流傳輸效果」）——
         以前只有第一段（大盤 → 族群）有點，現在**三段都要有**：
         大盤 → 產業鏈 → 族群 → 代表股。*/
    if (c) {
      c.off('finished');
      /* ★ 2026-09-24（Andy 回報「最左邊那一欄有一排散亂的小點，看起來是壞掉的」）：
         以前只接**第一次** finished。但整張重建（notMerge）時第一次 finished 發生在
         樹還在從根節點「長出來」的動畫途中 —— 那一刻每個節點的 x 都還貼在根節點旁邊，
         讀到的座標被凍結下來，所有小圓點就沿著左邊一條直線跑（實測 x≈25 一整排）。
         改成每次 finished 都重讀座標，座標真的變了才換 flows（沒變就直接略過，成本只有讀一次座標）。*/
      let lastSig = '';
      c.on('finished', () => {
        const pos = sankeyNodePos(c); if (!pos) return;
        const a = pos['台股成交值']; if (!a) return;
        const sig = Object.keys(pos).map(k => k + Math.round(pos[k].x) + ',' + Math.round(pos[k].y)).join('|');
        if (sig === lastSig && sankeyFx && sankeyFx.alive() && sankeyFx.host === el) return;
        lastSig = sig;
        const flows = [];
        const push = (from, to, v, gid, col, scale, lvl) => {
          if (!from || !to || !(v > 0)) return;
          const r = ratio(v * (scale || 1));
          flows.push({ a: from, b: to, gid, lvl, r,
            /* 資金越多 → 點越多、點越大、跑得越快。三個通道一起動，
               「哪條線的錢比較多」才一眼看得出來（Andy 2026-09-21）。*/
            n: dotN(r),
            size: dotR(r),
            spd: dotSpd(r),
            // 錯開相位，不要整排同時發車。用名稱的字元和當雜湊
            phase: ([...String(gid)].reduce((h, ch2) => (h * 31 + ch2.charCodeAt(0)) % 997, 7) % 100) / 100,
            color: hexA(col, lt ? .75 : .95) });
        };
        chainNodes.forEach(cn => {
          const cOff = (selC && selC !== cn.chain) || (selG && !cn.children.some(g => g.gid === selG));
          if (cOff || cn.stale) return;
          const cp = pos[cn.name];
          push(a, cp, cn.value, cn.chain, L.gcolor[(cn.children[0] || {}).gid] || CH.cyan, 0.5, 1);
          cn.children.forEach(g => {
            if (selG && selG !== g.gid) return;
            if (g.stale) return;            // 即時模式的自動桶：不是即時流量，不發點
            const gp = pos[g.name];
            const col = L.gcolor[g.gid] || CH.cyan;
            push(cp, gp, g.value, g.gid, col, 1, 2);
            g.children.forEach(x => {
              if (x.placeholder) return;
              push(gp, pos[x.name], x.value, g.gid + (x.code || 'rest'), col, 1, 3);
            });
          });
        });
        /* 配點：**先保證每一條線都至少有一顆**，剩下的預算才照金額多寡加密。
           以前是「照 size 由大到小塞滿預算」—— 四層之後最末段（族群 → 代表股）
           的線又細又多、排在最後面，預算一用完那一整段就一顆點都沒有，
           而那正是 Andy 這次點名要的「都需要具備資金流傳輸效果」。*/
        const use = flows.slice(0, SANKEY_DOT_MAX).map(f => ({ ...f, n: 1 }));
        let budget = SANKEY_DOT_MAX - use.length;
        flows.slice(0, use.length).map((f, i) => [f.n - 1, i])
          .sort((x, y) => y[0] - x[0])
          .forEach(([extra, i]) => { const add = Math.max(0, Math.min(extra, budget));
            use[i].n += add; budget -= add; });
        sankeyFlows = use;               // 給驗收量「最粗 vs 最細的線各有幾顆點」
        /* ★ 不要每換一天就把整層 canvas 拆掉重建：族群位置是固定的，
           拆掉重建只會讓小圓點閃一下。有活著的就只換 flows。*/
        const lbs = sankeyLabelRects(c);
        if (sankeyFx && sankeyFx.alive() && sankeyFx.host === el) sankeyFx.setFlows(use, lbs);
        else { stopSankeyFlow(); sankeyFx = startSankeyFlow(el, use, lbs); }
      });
    }
    /* 寬度跨過 SANKEY_NARROW 就要換層數，所以得自己盯著容器 ——
       `chart()` 掛的那個 ResizeObserver 只會叫 ECharts resize()，
       它不知道「層數要變」這回事（和輪動時鐘的標籤重排是同一類問題）。
       只有**判定翻面**時才重畫，所以拖視窗不會一直重算。*/
    /* ★ 2026-09-21：除了「層數要不要變」，也要盯「面板該放右邊還是放下面」。
       可用寬度不只跟著視窗走 —— 開／關「今日事件」那個抽屜就會讓整列寬度差 360px
       （1440 上量到 1358 vs 998）。只盯層數的話，關掉抽屜之後面板會一直留在圖下面。
       `.stack` 的判準只吃 `#sankeyRow` 的寬度（不吃 `.stack` 自己），所以不會來回跳。*/
    const stackWanted = () => { const r2 = $('#sankeyRow');
      return !!(r2 && r2.clientWidth > 0 && r2.clientWidth - 354 < SANKEY_NARROW); };   // 右欄 340＋14（2026-10-07）
    if (!el.dataset.skRo && window.ResizeObserver) {
      el.dataset.skRo = '1';
      // 「型態」＝拓撲版／經典寬版／經典窄版；視窗跨過 820px 時要換一套畫法
      const shapeNow = () => (sankeyTopoOn() ? 'T' : (el.clientWidth || 9999) < SANKEY_NARROW ? 'n' : 'w');
      let t = null, was = shapeNow(), wasStack = stackWanted();
      new ResizeObserver(() => {
        const nw = shapeNow();
        const sk = stackWanted();
        if (nw === was && sk === wasStack) return;
        was = nw; wasStack = sk;
        clearTimeout(t);
        t = setTimeout(() => { const st = sankeyState;
          if (st && el.isConnected) renderSankey(st.sd, st.k, sankeySel); }, 160);
      }).observe(el);
    }
  }

  // ---- 族群 × 法人：跟著上方期間走（期間資料裡已經有這段的法人合計）
  /* pick＝只看某一個族群（下方族群晶片點下去會傳進來，Andy 2026-09-20）。
     做法是**把其餘的長條壓暗**而不是整組抽掉 —— 抽掉之後 y 軸只剩一列，
     使用者會失去「它在這些族群裡排第幾」這個對照，那正是這張圖的重點。*/
  let instPick = null;
  function renderInstPeriod(p, pick) {
    if (pick !== undefined) instPick = pick;
    pick = instPick;
    /* ★ 2026-09-26（Andy：「ETF 族群拿掉」）：ETF 整桶不進這張卡 —— 長條、族群清單、產業鏈下拉的族群數、
       「全部（N 個族群）」都不算它。理由：ETF 的法人買賣超幾乎全是自營商的避險／造市部位
       （一段期間動輒賣超幾百萬張），不是「法人把錢放進哪個產業」；混在一起，整張圖的刻度被它一條撐開，
       其他族群只剩細線（09-24 那一版：ETF 37.2%、自營 −462 萬張 ≫ 折斷）。
       以前的做法是 R2 #47 的「折斷刻度」—— 刻度照 ETF 以外的族群定、ETF 裁在軸邊寫「≫ 實際值」。
       那是在「ETF 要留著」的前提下止血；ETF 不在這張卡之後折斷就沒有對象了，整段一起拿掉（不留死碼）。
       ⚠ 只動這張卡：資金分流樹、漲跌分佈等其他卡的 ETF 照舊（漲跌分佈本來就預設排除，見 DIST.etf）。*/
    const isEtf = (g) => /ETF/i.test(g.group_id || '') || /ETF/.test(g.group_name || '');
    const gsAll = (p.groups || []).filter(g => !isEtf(g))
      .filter(g => g.foreign != null || g.trust != null || g.dealer != null)
      .map(g => ({ ...g, total: (g.foreign || 0) + (g.trust || 0) + (g.dealer || 0) }));
    /* 產業鏈：輪動資料（rotGroupMeta）只涵蓋 50 個族群，這張卡列的是全部有法人資料的族群（一百多個），
       所以查不到的退回 L.gchain（groups.yaml 的鏈），兩邊是同一套鏈 id。*/
    const chainOf = (gid) => (rotGroupMeta[gid] || {}).chain || L.gchain[gid] || '';
    /* ★ 2026-09-26：第一層（產業鏈）要**真的改變長條** —— 以前選了鏈只是讓第二層清單變短，圖一條都沒換，
       使用者看不出自己選了什麼。現在選了鏈，圖上就只列那條鏈的族群（一樣是前 8 ＋ 後 6）。
       ddSync 先把「選取從外面換了 → 鏈跟過去」做完，畫圖跟下拉才看的是同一條鏈。*/
    const ddo = { chainOf };
    let chainNow = ddSync('instGroups', pick, ddo);
    // 一定要是副本：底下的 gs.sort() 是原地排序，直接拿 gsAll 會把下拉的鏈順序跟著洗掉（每重畫一次順序就換）
    let gs = chainNow ? gsAll.filter(g => chainOf(g.group_id) === chainNow) : gsAll.slice();
    // 換了天數／截止日之後那條鏈剛好沒有法人資料：退回全部，不然圖變空白、下拉也跟著消失（回不去）
    if (chainNow && !gs.length) { ddChain.instGroups = ''; chainNow = ''; gs = gsAll.slice(); }
    // 副標跟著寫現在看的是哪條鏈（drawInstDays 寫的那段存在 data-base，這裡只在後面接一段，不會越疊越長）
    const subEl = $('#instSub');
    if (subEl) { if (subEl.dataset.base == null) subEl.dataset.base = subEl.textContent;
      subEl.textContent = subEl.dataset.base + (chainNow ? `　·　${chainLabel(chainNow)}` : ''); }
    /* 法人比價量晚落地（價量 15:30、法人 18:30），所以每個交易日下午「本週」這一段
       會出現「價量有、法人還沒有」。以前只寫「這個期間沒有法人資料」，看起來像壞掉 ——
       講清楚是還沒出，並告訴他上一段看得到。 */
    if (!gs.length) {
      const late = (D.meta || {}).inst_date && (D.meta || {}).data_date
        && D.meta.inst_date < D.meta.data_date;
      return empty('instGroups', late || (p.days || 0) <= 1
        ? `${p.label || '這個期間'}的法人資料尚未公布（約 18:30）`
        : '這個期間尚無法人資料');
    }
    gs.sort((a, b) => b.total - a.total);
    const top = gs.slice(0, 8).concat(gs.slice(-6).filter(x => !gs.slice(0, 8).some(y => y.group_id === x.group_id)));
    // 選到的族群排在中段（不在前 8、後 6）時也要畫出來，不然「只亮它」亮的是一個不在圖上的東西
    if (pick && !top.some(g => g.group_id === pick)) {
      const hit = gs.find(g => g.group_id === pick);
      if (hit) { top.push(hit); top.sort((a, b) => b.total - a.total); }
    }
    const denom = top.reduce((s, g) => s + Math.abs(g.total || 0), 0);
    const yLab = top.map(g => `${g.group_name}  ${fmt.n(Math.abs(g.total || 0) / (denom || 1) * 100, 1)}%`);
    /* y 軸寬：以前固定 100px 截斷（「石化與塑膠產業 ...」「AI PC 筆電與平...」）；改成量最長那個標籤，
       上限 200px（再長就截，免得圖本身被擠沒了）。*/
    const yW = Math.min(200, Math.max(100, Math.ceil(textW(yLab, 12)) + 6));
    const c = chart('instGroups', {
      /* 占比 %（Andy 2026-09-18）：分母用「畫面上這些族群淨買超絕對值的總和」——
         法人有買有賣，直接加總會正負相抵、分母趨近 0，百分比就會爆掉。*/
      tooltip: { ...tip, trigger: 'axis', axisPointer: { type: 'shadow' },
        formatter: ps => (ps = ps.filter(q => q.seriesType === 'bar'), !ps.length ? '' : `<b>${ps[0].name}</b><br>` + ps.map(q => `${q.marker}${q.seriesName} ${fmt.lot(q.value / 1000)}`).join('<br>'))
          + `<br>占比 <b>${fmt.n(Math.abs(ps.reduce((s, q) => s + (q.value || 0), 0)) / (denom || 1) * 100, 1)}%</b>`
          + '' },
      /* ★ 2026-09-20：right 24 → 42。最右邊那個刻度標籤是**置中對齊在刻度上**的，
         所以它有一半會伸出格線外；「100.0 萬張」在 11px 下約 62px 寬，一半 31px，
         加上留白取 42 —— 這個數字是算出來的，不是試出來的。
         24 的時候在 1536px / 1920px 量到它跑出容器 5px（多寬度掃描抓到的）。
         天數拉 Bar 的預設從「跟著期間」改成 20 天之後，資料範圍變了、刻度也跟著變寬，
         才把這個一直都在的邊界問題逼出來。 */
      /* ★ 2026-09-28 設計 v4 第二批 2A（01 §4「圖例一律在繪圖區外」）：ECharts 圖例（圖表容器頂端 30px）改成
         篩選列右端的 HTML 圖例（#instLegend，instLegend() 畫），繪圖區頂端 30 → 8。ECharts 的圖例元件留著但不畫
         （show:false）—— 點 HTML 圖例送的是同一個 legendToggleSelect，選取狀態記在 instLegSel，重畫也不會跑掉。*/
      legend: { show: false, data: ['外資', '投信', '自營'], selected: { ...instLegSel } }, grid: { left: yW + 8, right: 42, top: 8, bottom: 22 },
      // hideOverlap：1280px 量到「-250.0 萬張」和「-200.0 萬張」疊在一起（刻度太密）
      xAxis: { ...axisStyle,
        axisLabel: { formatter: v => fmt.lot(v / 1000), color: CH.ink3, hideOverlap: true } },
      yAxis: { ...axisStyle, type: 'category', inverse: true,
        // 族群名後面直接掛占比 %，不用滑過去才看得到
        data: yLab,
        // width/overflow：寬度用量的（yW），超過上限才截
        axisLabel: { color: CH.ink2, width: yW, overflow: 'truncate' } },
      series: INST_SER.map(([n, k, col]) => ({
        name: n, type: 'bar', stack: 'a', barWidth: 14,
        data: top.map(g => ({ value: g[k] || 0, gid: g.group_id, dim: !!(pick && pick !== g.group_id),
          itemStyle: { color: col, opacity: (pick && pick !== g.group_id) ? 0.14 : 1 } })),
        itemStyle: { color: col } })),
    });
    const ig = $('#instGroups'); if (ig) { ig.dataset.yw = String(yW); ig.dataset.chain = chainNow; }
    if (c) c.off('click').on('click', q => { if (q.data && q.data.gid) location.hash = '#industry/group/' + q.data.gid; });
    /* ★ 2026-09-24（Andy：篩選列全站同一規則 —— 標題下方左上角、產業鏈／族群兩顆下拉）：
       這張以前是圖下面一整片族群晶片（18 顆、排三四行），換成和資金分流樹同一支 filterDropdown。
       行為不變：單選、選到的族群亮、其餘壓暗；選「全部族群」或按清除就還原；→ 進族群頁仍在第二層清單裡。*/
    /* ★ 2026-09-26：下拉的族群清單改成**全部**有法人資料的族群（ETF 除外），不再只是圖上那 14 列 ——
       以前第一層「全部（14 個族群）」、各鏈的數字加起來卻只有 9（另外 5 個不在輪動資料裡、查不到鏈），
       而且中段的族群根本選不到。第一層選了鏈 → onChain 整張重畫（長條換成那條鏈的族群）。*/
    filterDropdown('instGroups', gsAll.map(g => ({ gid: g.group_id, name: g.group_name })), pick,
      (nx) => renderInstPeriod(p, nx),
      { ...ddo, onText: (nm) => `只亮「${fmt.esc(nm)}」`,
        /* 2026-10-08 點擊次數上限：每選一個族群算一次（同一個族群同一天不重算）*/
        gate: (gid) => !window.TwQuota || window.TwQuota.act('flow.inst.filter', 'filter', gid),
        onChain: (c, drop) => renderInstPeriod(p, drop ? null : undefined) });
    instLegend(c);
  }
  /* ★ 2026-09-28 設計 v4 第二批 2A：族群 × 法人的圖例搬到繪圖區外 —— 篩選列（產業鏈／族群兩顆下拉）右端。
     篩選列每次重畫都是 innerHTML 重建，所以圖例每次跟著補回去；點一顆＝ECharts 圖例的 legendToggleSelect（同一個動作）。*/
  const INST_SER = [['外資', 'foreign', '#8fb2f2'], ['投信', 'trust', '#ffb454'], ['自營', 'dealer', '#b39af0']];
  const instLegSel = {};
  function instLegend(c) {
    const row = document.querySelector('#flowInstCard .ddrow[data-for="instGroups"]');
    if (!row) return;
    let box = row.querySelector('#instLegend');
    if (!box) { box = document.createElement('div'); box.id = 'instLegend'; box.className = 'chlegend'; box.setAttribute('role', 'group');
      box.setAttribute('aria-label', '圖例'); row.appendChild(box); }
    box.innerHTML = INST_SER.map(([n, , col]) => `<button type="button" data-n="${n}" aria-pressed="${instLegSel[n] === false ? 'false' : 'true'}"
      title="${n}"><i style="background:${col}"></i>${n}</button>`).join('');
    box.onclick = (e) => {
      const b = e.target.closest('button[data-n]'); if (!b) return;
      const n = b.dataset.n;
      instLegSel[n] = instLegSel[n] === false;             // 原本關 → 開；原本開（或沒記過）→ 關
      const ch = window.echarts && echarts.getInstanceByDom(document.getElementById('instGroups'));
      if (ch) ch.dispatchAction({ type: instLegSel[n] ? 'legendSelect' : 'legendUnSelect', name: n });
      b.setAttribute('aria-pressed', instLegSel[n] ? 'true' : 'false');
      b.title = n;
    };
  }

  /* 資金集中度（Andy 2026-09-18）：
       「前幾大當我游標點選那天時，會旁邊出現對應族群，
         且對應族群在點會出現對應股票，此時的股票點選才會聯街道個股畫面，
         均線可以設定最多6條 分別 5、10、20、60、120、240並且可以篩選」

     三件事：
     ① 均線six條可勾選 —— 前端自己用收盤序列算，不必回頭改後端（也不必動 indicators.py，
        那是 K 線用的，口徑不同不要混）。勾選記在 localStorage。
     ② 點某一天 → 右側列出那天的前 N 大族群（資料在 concentration 每列的 top 欄位）。
     ③ 再點族群 → 原地展開那天那個族群的前 5 檔（concentration_members，獨立檔）。
        **只有股票才連到個股頁**，族群晶片只是展開，不跳頁。
     後端的 concentration 已從 120 天拉到 400 天，不然 240 日均線根本算不出來。*/
  const CONC_MAS = [5, 10, 20, 60, 120, 240];
  let concMaOn = null;                       // Set；null＝還沒讀過 localStorage
  function concMaSet() {
    if (concMaOn) return concMaOn;
    let v = null;
    try { v = JSON.parse(localStorage.getItem('tw.conc.ma') || 'null'); } catch (e) { /* 私密視窗 */ }
    concMaOn = new Set(Array.isArray(v) && v.length ? v : [20, 60]);
    return concMaOn;
  }
  // 簡單移動平均；前面不足 n 筆的那幾格給 null（不要用半截資料充數）
  function sma(arr, n) {
    const out = []; let sum = 0, cnt = 0;
    for (let i = 0; i < arr.length; i++) {
      const v = arr[i];
      if (v != null) { sum += v; cnt++; }
      if (i >= n) { const old = arr[i - n]; if (old != null) { sum -= old; cnt--; } }
      out.push(i >= n - 1 && cnt === n ? sum / n : null);
    }
    return out;
  }

  function renderConc(conc, topN) {
    if (!conc || !conc.length) return empty('conc');
    const key = topN === 10 ? 'top10_share' : 'top_share';
    const has10 = conc.some(r => r.top10_share != null);
    if (topN === 10 && !has10) { $('#concState').textContent = ''; return empty('conc', '尚無前 10 大集中度資料'); }
    const vals = conc.map(r => (r[key] == null ? null : +r[key]));
    const last = conc[conc.length - 1] || {};
    const cur = last[key], ma20 = sma(vals, 20)[vals.length - 1];
    if (cur != null && ma20 != null) {
      const diff = cur - ma20;
      /* ★ 2026-09-25（Andy：「所有說明都拿掉，改成 ? 點擊後可觀看說明」）：標題旁只留**讀數**
         「前 N 大 xx%・高於 20 日均・縮圈」；「冷門股不容易動／主流容易休息」這種解讀句搬進 title
         （滑上去看得到）與「?」（HOW.conc 最下面一行）。判定門檻 ±0.8pp 沒變。*/
      const cs = $('#concState');
      cs.textContent = `前 ${topN} 大 ${fmt.n(cur, 1)}%・`
        + (diff > 0.8 ? '高於 20 日均・縮圈' : diff < -0.8 ? '低於 20 日均・擴散' : '貼著 20 日均・沒有明顯方向');
      // 2026-10-06（#333）：「冷門股不容易動／主流容易休息」是預測式評語，改成描述數據本身
      cs.title = diff > 0.8 ? `前 ${topN} 大族群成交值佔比高於 20 日均 0.8pp 以上：成交值集中`
        : diff < -0.8 ? `前 ${topN} 大族群成交值佔比低於 20 日均 0.8pp 以上：成交值分散` : '沒有明顯的縮圈或擴散';
    }
    // ---- 均線勾選列（每次重畫都重建，才跟得上主題換色）
    const on = concMaSet();
    const box = $('#concMa');
    if (box) {
      box.innerHTML = `<span class="concmain" title="主線：前 ${topN} 大族群的成交值佔比"><i style="background:${CH.cyan}"></i>前 ${topN} 族群佔比</span>`
        + '<span class="muted">均線</span>' + CONC_MAS.map((n, i) =>
        `<label style="display:inline-flex;align-items:center;gap:4px;cursor:pointer">
           <input type="checkbox" data-ma="${n}" ${on.has(n) ? 'checked' : ''}>
           <span style="color:${PALETTE[i % PALETTE.length]}">${n} 日</span></label>`).join('');
      $$('input[data-ma]', box).forEach(inp => inp.onchange = () => {
        const n = +inp.dataset.ma;
        if (inp.checked) on.add(n); else on.delete(n);
        try { localStorage.setItem('tw.conc.ma', JSON.stringify([...on])); } catch (e) { /* 忽略 */ }
        renderConc(conc, topN);
      });
    }
    const maSeries = CONC_MAS.filter(n => on.has(n)).map((n) => ({
      name: `${n} 日均`, type: 'line', data: sma(vals, n), smooth: .3, showSymbol: false,
      lineStyle: { color: PALETTE[CONC_MAS.indexOf(n) % PALETTE.length], width: 1.4,
        type: n >= 120 ? 'dashed' : 'solid' },
    }));
    const c = chart('conc', {
      /* ★ 2026-09-26（Andy 抓到「20 日均 34.951174999999985」「前 5 族群佔比 30.5033」）：
         佔比是資料端存的 4 位原值、均線是前端 sma() 加總再除的浮點數，以前提示框原樣吐出。
         一律 2 位＋%（同一張卡標題旁的讀數是 1 位；提示框多 1 位，看得出均線與佔比差多少）。只改顯示，sma() 不動。*/
      tooltip: { ...tip, trigger: 'axis', valueFormatter: (v) => (v == null || !isFinite(v) ? '—' : fmt.n(v, 2) + '%') },
      /* ★ 2026-09-28 設計 v4 第二批 2A（01 §4「圖例一律在繪圖區外」）：圖上方那排 ECharts 圖例（前 N 族群佔比／各均線）
         跟上面的「均線」勾選列講的是同一件事（勾選列的字本來就用線的顏色）→ 圖例不畫，主線的色樣補進勾選列最前面。
         繪圖區頂端 30 → 10。*/
      grid: { left: 50, right: 20, top: 10, bottom: 30 },
      legend: { show: false },
      /* ★ 2026-09-25（審查 R2 #53：資料跨 2025-02～2026-09，軸上只有「02-06」「02-10」看不出是哪一年）：
         刻度一律寫「YY/MM/DD」—— 不靠「換年那格才寫年」：ECharts 會自己跳著印刻度，換年那一格常常剛好被跳過。*/
      xAxis: { ...axisStyle, type: 'category', data: conc.map(r => r.date),
        axisLabel: { color: CH.ink3, hideOverlap: true, formatter: v => `${String(v).slice(2, 4)}/${String(v).slice(5, 7)}/${String(v).slice(8, 10)}` } },
      yAxis: { ...axisStyle, scale: true, axisLabel: { formatter: '{value}%' } },
      series: [{ name: `前 ${topN} 族群佔比`, type: 'line', data: vals, smooth: .3, showSymbol: false,
        lineStyle: { color: CH.cyan, width: 2 },
        areaStyle: { color: new echarts.graphic.LinearGradient(0, 0, 0, 1,
          [{ offset: 0, color: hexA(CH.cyan, theme() === 'light' ? .22 : .35) }, { offset: 1, color: hexA(CH.cyan, 0) }]) } },
      ...maSeries],
    }, { notMerge: true });
    /* ---- 點某一天 → 右側列出那天的前 N 大族群
       ★ 不能用 c.on('click')：這是一條 showSymbol:false 的折線，圖上沒有可點的點，
         series 的 click 只有「剛好點在線上」才會觸發 —— 使用者其實點不到
         （2026-09-19 驗收抓到：點下去側欄沒開）。
         改成掛在 zrender 上：整張圖任何位置都能點，再用 convertFromPixel
         換回是哪一天。這也是 ECharts 官方建議「點空白處」的做法。*/
    if (c) {
      const zr = c.getZr();
      zr.off('click');
      zr.on('click', (ev) => {
        const pt = [ev.offsetX, ev.offsetY];
        if (!c.containPixel({ gridIndex: 0 }, pt)) return;
        const idx = c.convertFromPixel({ seriesIndex: 0 }, pt);
        const i = Math.round(Array.isArray(idx) ? idx[0] : idx);
        const row = conc[Math.max(0, Math.min(conc.length - 1, i))];
        if (row) concDay(row);
      });
    }
  }

  /* 點到某一天之後的側欄：那天的前 N 大族群 → 點族群原地展開那天的前 5 檔成分股。
     ★ 只有股票會連到個股頁；族群晶片只展開、不跳頁（Andy 講得很清楚）。*/
  async function concDay(row) {
    const box = $('#concSide'); if (!box) return;
    /* ★ 2026-09-25（審查 R2 #52：選「前 5 大」再點日期，側欄卻寫「前 10 大」、列 10 個）：
       側欄跟著上面那顆「前 N 大」走 —— 同一個 N、同一批族群，標題和圖上的線講的是同一件事。
       ⚠ row.top 由資料端依佔比排好（最多 10 個）；N 比它多時就照它有的列。*/
    concDay.last = row;
    const top = (row.top || []).slice(0, flowState.concTop || 10);
    box.hidden = false;
    if (!top.length) {
      box.innerHTML = `<div class="hh"><b>${row.date}</b><span class="m">尚無族群明細</span></div>`;
    } else {
      box.innerHTML = `<div class="hh"><b>${row.date}</b>
          <span class="m">前 ${top.length} 大族群</span></div>
        <div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px" id="concGs">
          ${top.map(t => `<button class="pill" data-g="${t.g}">${fmt.esc(t.n)} <b>${fmt.n(t.share, 1)}%</b></button>`).join('')}
        </div><div id="concMs" style="margin-top:8px"></div>`;
      const mem = await load('concentration_members', { fallback: {} });
      const day = (mem || {})[row.date] || {};
      $$('#concGs button').forEach(b => b.onclick = () => {
        const gid = b.dataset.g;
        const openNow = b.classList.contains('on');
        $$('#concGs button').forEach(x => x.classList.remove('on'));
        const ms = $('#concMs');
        if (openNow) { ms.innerHTML = ''; return; }
        b.classList.add('on');
        const list = day[gid] || [];
        ms.innerHTML = list.length
          ? `<div class="row" style="gap:6px;flex-wrap:wrap">`
            + list.map(m => L.stock(m.code, m.name, { cls: 'sm' })).join('')
            + `<a class="pill cyan" href="#industry/group/${gid}">進族群頁 →</a></div>`
          : `<div class="muted">${row.date} 尚無成分股明細</div>`;
      });
    }
    // 「收起 ✕」拿掉：點側欄外面／按 Esc 就關（點圖上別的日子＝換內容，不會被當成點外面）
    dismissable(box, () => { box.hidden = true; });
  }

  /* ★ 2026-09-23（Andy：「估值篩選 拿掉」）：
     「估值篩選」整張卡片（本益比／股價淨值比／ROE／市值／族群一起篩 ＋ 散點圖 ＋ 右側表格）
     已從 `#flow` 與這裡一起移除，連同它專用的 `VF` 狀態與 `renderVal()`。
     它是這一頁唯一一個讀 `fundamental.json` 的東西，所以那一份也不再載入。
     ⚠ 總覽頁的「族群估值」（`#gval` / `renderGval`）原本判斷是另一張圖、先留著，
       但 2026-09-23 向 Andy 確認後他回「OK」＝ 一起砍，所以那張也已經移除（見 renderTrust 下方的註解）。 */

  // ---------------------------------------------------------------- 題材
  /* ★ 2026-09-24：這兩張（題材資金熱力＋題材細節）現在住在熱力圖分頁（#v-heatmap）的全市場熱力圖下面。
     `sel`＝網址 `#heatmap/theme/<id>` 帶進來的題材；空字串＝還沒選，細節那一塊只放一句怎麼用。
     點方塊只改網址的後半段 → route() 只重畫細節，上面兩張熱力圖不動（就地展開，不離開這一頁）。*/
  const themeHash = (id) => '#heatmap/theme/' + id;
  let themeColor = hmLS('tw.themeColor', 'heat'), themeFocus = null;
  async function renderThemes(sel, mapOnly) {
    await needLazy('thm');   // 2026-10-04：題材剖析圖（themes3d.js）用到才載入；失敗也照畫熱力圖，只是沒有剖析圖
    const th = await load('themes'); if (!th || !th.themes || !th.themes.length) { empty('themeMap'); return; }
    const thL = hlThemes(th);      // ★ 2026-10-20 熱力圖即時（HL）：盤中成分股逐檔換即時；下方題材細節仍用盤後的 th
    hlReg('themeMap', () => renderThemes(sel, true));
    /* 2026-09-26：題材口徑（th.note）原本寫進「?」最下面的 #themeNote 小字；「?」不再放附註，那一格連同這行一起拿掉。*/
    /* ★ 2026-09-24 熱力圖 v2（規格 §3.1-4）：顏色預設＝熱度，5 格藍→紅（09-25 定案，只留這一組：藍＝冷、紅＝熱）。
       以前「熱度高＝紅」—— 紅在這個站是「漲」，熱度不是漲跌，兩個意思疊在同一個顏色上。
       右上多一個下拉「顏色：熱度｜平均漲跌」，選平均漲跌就換回 7 格紅綠（資料本來就有 chg_pct）。*/
    const mode = themeColor === 'chg' ? 'chg' : 'heat';   // 2026-09-25 Andy：熱度只留藍→紅一組（湖水藍拿掉；舊存的 heatT 一律回 heat）
    const data = thL.themes.map(t => ({ name: t.name, value: t.turnover, id: t.id, heat: t.heat, chg: t.chg_pct, share: t.share, news7: t.news7,
      ...hmItem(hmBin(mode !== 'chg' ? t.heat : t.chg_pct, mode), mode, themeFocus) }));
    const valOf = (d) => (d && d.id ? (mode !== 'chg' ? '熱度 ' + d.heat : fmt.pct(d.chg)) : '');
    const heatKind = mode === 'heatT' ? 'heatT' : 'heat';
    const themeOpt = (big) => { const HS = hmSeries(false); return ({ tooltip: { ...hmTipOpt(), formatter: p => { const d = p.data || {};
        return hmTip(p.name, '', [
          { k: '熱度', v: d.heat != null ? String(d.heat) : '—', dot: hmColor(hmBin(d.heat, heatKind), heatKind) },
          { k: '平均漲跌', v: fmt.pct(d.chg), c: upDown(d.chg), dot: hmColor(hmBin(d.chg, 'chg'), 'chg') },
          { k: '成交值', v: `${fmt.yi(p.value)}（${fmt.n(d.share, 1)}%）` },
          { k: '近 7 天新聞', v: `${d.news7 != null ? d.news7 : '—'} 則` },
        ], (window.ThemeDiagrams || {})[d.id] ? '' : '尚無剖析圖'); } },
      series: [{ type: 'treemap', roam: false, nodeClick: false, breadcrumb: { show: false }, top: 0, left: 0, width: '100%', height: '100%', visibleMin: big ? 20 : 60,
        ...HS, label: { ...HS.label, formatter: () => '' }, data }] }); };
    // 標題列：顏色下拉（日期膠囊 2026-10-06 拿掉）
    const ctl = $('#themeCtl');
    if (ctl) {
      ctl.innerHTML = `<label class="hmctl" title="方塊的顏色依據">顏色：<select id="themeColorSel" aria-label="題材熱力圖的顏色依據">`
        + `<option value="heat"${mode === 'heat' ? ' selected' : ''}>熱度（藍→紅）</option><option value="chg"${mode === 'chg' ? ' selected' : ''}>平均漲跌</option></select></label>`;
      const sel2 = $('#themeColorSel', ctl);
      if (sel2) sel2.onchange = () => { themeColor = sel2.value; themeFocus = null; hmLSset('tw.themeColor', themeColor); renderThemes(sel, true); };
    }
    // 換顏色／點圖例只重畫這張圖（mapOnly）：下面的題材細節不動，不然已經展開的剖析圖會被重建一次
    hmLegend('themeMap', mode, themeFocus, (f) => { themeFocus = f; renderThemes(sel, true); });
    const c = chart('themeMap', themeOpt(false));
    hmRelabel(c, valOf);
    { const tm = $('#themeMap'); if (tm) tm.setAttribute('data-hmstay', ''); }   // 點題材＝同一頁開下方剖析圖，不算跳頁
    wheelZoom($('#themeMapWrap'), { onZoom: () => { const i = echarts.getInstanceByDom($('#themeMap')); if (i) i.resize(); } });
    // 點方塊：換下方明細（hash 一樣時 route 不會觸發，所以直接重畫）並捲到明細
    // ★ 2026-09-24：桌機換了 hash 之後由 route() 負責捲（它量得到細節在不在畫面上，見那裡的註解），
    //   這裡只補 route() 不會跑的兩種：hash 沒變（點的是同一塊），以及手機（分段導覽由這裡捲）。
    if (c) c.off('click').on('click', p => zoomClick($('#themeMapWrap'), () => {
      if (!p.data || !p.data.id) return;
      /* ★ 2026-10-12 Andy 第 6 點：「題材限制點擊後的下方的資訊 限制5次」→ 今天 5 個題材用完，點沒看過的題材＝沒反應（不換網址、不跳視窗；旁邊小字由 quota.js 畫） */
      if (window.TwQuota && window.TwQuota.actOk && !window.TwQuota.actOk('heat.detail', 'obj', 't.' + p.data.id)) return;
      const h = themeHash(p.data.id);
      const same = location.hash === h;
      if (same) renderThemeDetail(th, p.data.id); else location.hash = h;
      const d = $('#themeDetail');
      if (mIsM() && d && d.scrollIntoView) setTimeout(() => d.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
    }));
    const tz = $('#themeZoom');
    if (tz) tz.onclick = () => openZoom('題材資金熱力', (body, chipBox, close) => {
      const bc = chart(body, themeOpt(true));
      hmRelabel(bc, valOf);
      if (bc) bc.off('click').on('click', p => {
        if (!p.data || !p.data.id) return;
        if (window.TwQuota && window.TwQuota.actOk && !window.TwQuota.actOk('heat.detail', 'obj', 't.' + p.data.id)) return;   // 2026-10-12 同上：用完安靜
        close(); location.hash = themeHash(p.data.id);
      });
    });
    if (!mapOnly) renderThemeDetail(th, sel || '');
    fitThemeView();
  }
  /* ★ 2026-10-07（Andy：「選題材後剛好符合畫面，以及不會跳到下方 2D 圖，這樣要一直上下滑動很麻煩」）：
     桌機（非手機 v3）把「題材資金熱力」與下面的「產品剖析圖」一起塞進一個畫面：
       ① 熱力圖高度＝min(35vh, 剩下的空間 − 剖析圖)，下限 180px（再矮方塊的字就放不下）；
       ② 還是放不下 → 剖析圖用 transform: scale 縮（transform 不影響排版，所以下緣用負 margin 收回縮掉的那一截），
          但最多縮到 SC_MIN＝11/12：剖析圖最小字 12px（--dg-fs-min），縮到 11px 是全站字級下限（CLAUDE.md），不准再小。
          縮到下限還放不下（少數特別高的題材）就讓它超出一點，不再壓字。
     · 量的是「文件座標」的上緣（rect.top＋scrollY），跟目前捲到哪裡無關。
     · 剖析圖寬度改變時 themes3d.js 會整張重畫（換掉 svg），所以它的 rewire 回呼也會叫這支（見 renderThemeDetail）。
     · 沒選題材時熱力圖照 35vh（不再是 460 固定高），點了題材它不會先變大再縮。*/
  const TH_SC_MIN = 11 / 12;
  function fitThemeView() {
    const map = $('#themeMap'); if (!map || !map.getClientRects().length) return;
    if (mIsM()) { if (map.dataset.fitH) { map.style.minHeight = '460px'; delete map.dataset.fitH; } return; }
    const wrap = $('#themeMapWrap'); if (wrap && wrap.classList.contains('zoomed')) return;
    const vh = window.innerHeight, sy = window.scrollY;
    /* 2026-12-03 題材接在產業熱力圖下面：以「題材卡捲到頂欄下」為基準算可用高度，不是頁面頂端 */
    const tcard = $('#themeMapCard'), mapTop = tcard ? (map.getBoundingClientRect().top - tcard.getBoundingClientRect().top + 70) : map.getBoundingClientRect().top + sy;
    const cap = Math.round(Math.max(180, vh * 0.35));
    const det = $('#themeDetail'), dgw = det && $('#themeDiagram', det), svg = dgw && dgw.querySelector('svg');
    let H = cap, k = 1;
    if (svg) {
      svg.style.transform = ''; svg.style.marginBottom = '';
      const dh = svg.getBoundingClientRect().height;
      const mapCard = $('#themeMapCard'), dcard = det.querySelector('.card');
      const curH = map.getBoundingClientRect().height;
      // 熱力圖以外的固定開銷：熱力卡下半（圖例＋內距）＋卡間距＋剖析卡標題列＋剖析卡下內距
      const over = (dcard.getBoundingClientRect().bottom - map.getBoundingClientRect().top) - curH - dh;
      const room = vh - mapTop - over - 8;   // 頁面捲到頂時，熱力圖＋剖析圖可用的高度
      H = Math.min(cap, Math.max(180, Math.floor(room - dh)));
      if (H + dh > room) k = Math.max(TH_SC_MIN, (room - H) / dh);
      if (k < 1) {
        svg.style.transformOrigin = 'top center';
        svg.style.transform = `scale(${k.toFixed(3)})`;
        svg.style.marginBottom = `${-Math.round(dh * (1 - k))}px`;
      }
      dgw.dataset.fitk = k.toFixed(3);
    }
    /* 高度寫在 min-height（不是 height）：wheelZoom 放大時會改寫 #themeMap 的 width／height、還原時清成空字串，
       寫在 height 會被還原那一下洗掉（熱力圖彈回 460、整頁跟著跳）。 */
    if (Math.abs((+map.dataset.fitH || 0) - H) >= 2) {
      map.dataset.fitH = H; map.style.minHeight = H + 'px';
      const i = window.echarts && echarts.getInstanceByDom(map); if (i) i.resize();
    }
  }
  let fitThemeT = 0;
  window.addEventListener('resize', () => { clearTimeout(fitThemeT); fitThemeT = setTimeout(fitThemeView, 140); });
  // 題材產品圖：點零件→列出該零件的個股（成員表已於 2026-09-23 移除，所以不再有「滑過成員列」那一端）。
  function wireThemeDiagram(host, t) {
    const root = $('#themeDiagram', host); if (!root) return;
    /* ★ 2026-10-04（Andy：「題材點擊後這下方拿掉」）：點環節後在剖析圖下方列出成員的面板整個拿掉，
       只留點選高亮（sel／dim）；要進個股請點圖上的代號標籤（.scode）。box＝null 讓 paint() 只做高亮。*/
    const box = null;
    const nodes = $$('[data-part]', root);
    const color = {}, codesOf = {}, used = new Set();
    let i = 0;
    // 顏色規則：能對到供應鏈環節就用環節色（跟產業鏈頁一致）；同一張圖裡顏色不重複，
    // 否則五個零件都掛在「電源」環節時整張圖會變成同一色，反而分不出來。
    const pick = (seg) => {
      const sc = seg && L.segColor(seg);
      if (sc && !used.has(sc)) { used.add(sc); return sc; }
      while (used.has(PALETTE[i % PALETTE.length]) && i < PALETTE.length * 2) i++;
      const c = PALETTE[i++ % PALETTE.length]; used.add(c); return c;
    };
    /* 手機直排版的流程步驟標題（themes3d.js .vstep，帳本 81）跟它那張卡同色。收起來的步驟底下沒有卡，所以顏色先照步驟順序配，
       收合／展開之後每一步的顏色都不變；桌機的圖沒有 .vstep，這一行不做任何事。 */
    $$('.vstep[data-p]', root).forEach(n => { const id = n.dataset.p; if (!(id in color)) color[id] = pick(n.dataset.seg); n.style.setProperty('--c', color[id]); });
    nodes.forEach(n => {
      const id = n.dataset.part; if (!id) return;
      if (!(id in color)) color[id] = pick(n.dataset.seg);
      if (n.dataset.codes) codesOf[id] = n.dataset.codes.split(',').filter(Boolean);
    });
    nodes.forEach(n => { if (n.dataset.part) n.style.setProperty('--c', color[n.dataset.part]); });
    $$('[data-chain]', root).forEach(n => { n.style.cursor = 'pointer'; n.onclick = () => { location.hash = '#industry/' + n.dataset.chain; }; });
    // 圖上的代號標籤直接進個股頁（不必先點環節）
    $$('.scode', root).forEach(n => { n.onclick = (e) => { e.stopPropagation(); goStock(n.dataset.code); }; });
    const paint = (id) => {
      nodes.forEach(n => { n.classList.toggle('sel', !!id && n.dataset.part === id); n.classList.toggle('dim', !!id && n.dataset.part !== id); });
      if (!box) return;
      if (!id || !(codesOf[id] || []).length) { box.innerHTML = ''; return; }
      const n = nodes.find(x => x.dataset.part === id && x.classList.contains('stn')) || nodes.find(x => x.dataset.part === id);
      const ttl = (n && $('.lbl', n) && $('.lbl', n).textContent) || '';
      const mem = new Set((t.members || []).map(m => m.code));
      // 依族群分組列出這個環節的台股，才看得出來誰跟誰是同一塊的競爭對手
      const byG = {};
      codesOf[id].forEach(c => { const g = L.cgroup[c] || '_'; (byG[g] = byG[g] || []).push(c); });
      box.innerHTML = `<div class="segbox" style="--c:${color[id]}"><b class="t">${fmt.esc(ttl)}</b>
        <span class="muted" style="font-size:12px">灰色＝非題材成員、但同樣做這塊</span>
        ${Object.entries(byG).map(([g, cs]) => `<div class="row"><span class="muted" style="min-width:7em">${g === '_' ? '未分類' : L.group(g)}</span>${cs.map(c => L.stock(c, null, { cls: mem.has(c) ? '' : 'out' })).join('')}</div>`).join('')}</div>`;
    };
    let cur = null;
    nodes.forEach(n => { n.onclick = (e) => { e.stopPropagation(); cur = (cur === n.dataset.part) ? null : n.dataset.part; paint(cur); }; });
    /* ★ 2026-10-09 手機 v2（Andy 09:3x：「↻ 改點背景重設」）：題材剖析圖右上角的 ↻ 鈕拿掉，
       改成點圖的空白處（沒點到任何環節、代號、說明鈕、按鈕）＝清掉選起來的環節（sel／dim）、收掉說明面板、捲動歸零。
       themes3d.js 依寬度重畫只換 root 的內容、root 本身不換 → 監聽器掛一次（root._m4bg），重設動作每次換成最新的閉包。
       桌機（沒有 html.m4）不掛。*/
    if (document.documentElement.classList.contains('m4')) {
      const old = root.querySelector(':scope > .m4rst'); if (old) old.remove();
      /* 手機直排版的「選起來」有一部分是 themes3d.js 自己掛的（點一格開說明時加 .sel），而且依寬度重畫後節點會換 —— paint() 手上那份 nodes 可能是舊的，
         所以重設時直接把圖裡現有的 .sel／.dim 全部拿掉（實測只靠 paint(null) 會留下一格亮著）。 */
      root._m4reset = () => { cur = null; paint(null); root.querySelectorAll('.sel, .dim').forEach((n) => n.classList.remove('sel', 'dim')); root.scrollLeft = 0; if (window.M3 && window.M3.closeSheet) window.M3.closeSheet(); };
      if (!root._m4bg) {
        root._m4bg = 1;
        root.addEventListener('click', (e) => {
          if (!document.documentElement.classList.contains('m4')) return;
          if (e.target.closest && e.target.closest('[data-part],[data-chain],.scode,.capbtn,.info,button,a,input,select,details')) return;
          if (root._m4reset) root._m4reset();
        });
      }
    }
  }
  /* ★ 2026-09-23（Andy：「題材這頁 將中間這兩個表格拿掉」）：
     原本這裡有兩張卡片 —— 左邊「題材標題 ＋ 五個數字方塊 ＋ 熱度走勢折線」、
     右邊「成員表（依族群分組）」—— 兩張整塊移除，只留下產品剖析圖與「其他題材」那排標籤。
     連帶拆掉的東西（留著只會變成永遠收不到訊息的死碼）：
       ① `themeMembersByGroup()`：只有成員表在用。
       ② `#themeSeries` 那張折線圖：`themes.json` 的 `series` 仍在，只是前端不再畫。
       ③ `wireThemeDiagram()` 裡「滑過成員列 → 剖析圖零件亮起」的兩端（發送端是成員列，
          接收端是 `paint()` 對 `#themeMembers tr` 加 `.sel`）。
       ④ 「← 回題材總覽」鈕：上方的題材熱力圖本來就一直在同一頁，點別塊就換題材，
          所以回得去，不必另外補一顆鈕。
     ⚠ 22 個題材裡有 4 個（面板轉封裝／高速交換器 800G／石化／被動元件，2026-09-24 審查 R4 實測）還沒畫剖析圖。
     ★ 2026-09-23 批次 0923-D：原本那三個會顯示一張「這個題材還沒有產品剖析圖…」的替代卡片，
       **Andy 看過之後要求拿掉**（原話：「題材頁面 下方處可以移除」）。
       佔位卡不要加回來；但 2026-09-24 審查 R4 指出整區清空＝「點了沒反應」，
       所以現在只留一行提示「尚無剖析圖」（見函式開頭），不是卡片。
       有剖析圖的題材完全不受影響。*/
  function renderThemeDetail(th, id) {
    const el = $('#themeDetail');
    /* ★ 2026-09-24：題材併進熱力圖分頁之後，**沒選題材時不預設展開第一個**。
       舊的題材頁一打開就畫第一個題材的剖析圖 —— 那一頁只有題材，這樣合理；
       現在這一頁的主角是兩張熱力圖，一進來就在下面攤一張大剖析圖，等於替使用者選了一個他沒選的題材。
       Andy 描述的行為是「點題材格子會展開題材細節」，所以改成點了才展開，沒點就只留一句怎麼用。*/
    /* ★ 2026-10-09（手機 v2 題材頁上下排）：手機題材頁不再分「熱力｜細節」兩段，細節就排在熱力圖正下方 ——
       沒選題材時下方一整塊「尚未選擇題材」等於空著，所以手機預設展開熱度最高、而且有剖析圖的那一個（網址不變）。
       桌機照舊「點了才展開」（上面 2026-09-24 那段）。*/
    const m4v = document.documentElement.classList.contains('m4') && mIsM();
    if (!id && m4v) {
      const hot = th.themes.filter(x => (window.ThemeDiagrams || {})[x.id]).sort((a, b) => (+b.heat || 0) - (+a.heat || 0))[0];
      if (hot) id = hot.id;
    }
    if (!id) {
      el.innerHTML = `<div class="muted themehint" title="點上方「題材資金熱力」任一方塊，在這裡展開它的剖析圖">尚未選擇題材</div>`;
      fitThemeView(); return;
    }
    const t = th.themes.find(x => x.id === id) || th.themes[0]; if (!t) return;
    const dg = (window.ThemeDiagrams || {})[t.id];
    /* ★ 2026-09-24（審查 R4）：沒有剖析圖的題材（實測 4 個：面板轉封裝、高速交換器 800G、石化、被動元件，
       其中前兩個還是當天最熱的）以前整區清成空字串 —— 點了看起來「沒反應」，連原本那行提示都不見。
       Andy 09-23 要拿掉的是那張「還沒有剖析圖」的**佔位卡**，不是提示行；所以這裡只保留同一行提示，
       改寫成「尚無剖析圖」，不加卡片、不佔版面（提示框也同步改寫，見 renderThemes 的 tooltip）。*/
    if (!dg) {
      el.innerHTML = `<div class="muted themehint" data-nodg="${fmt.esc(t.id)}">「${fmt.esc(t.name)}」尚無剖析圖</div>`;
      return;
    }
    // 標題被拿掉了，所以把題材名接到剖析圖的抬頭上 —— 不然使用者看不出現在看的是哪一個題材
    /* 說明精簡：副標只留題材名；題材的一句描述（t.desc）搬進「怎麼看 ?」第一行（滑鼠停在標題上也看得到）。*/
    const head = `<h3${t.desc ? ` title="${fmt.esc(t.desc)}"` : ''}>產品剖析圖 <small data-readout>${fmt.esc(t.name)}</small> <button class="howbtn pop" data-how="themedg" type="button" aria-label="產品剖析圖怎麼看">?</button></h3>`;
    const howDg = howHTML(`「${fmt.esc(t.name)}」${t.desc ? '（' + fmt.esc(t.desc) + '）' : ''}由哪些環節組成、台股站在哪一段。`, [
      '由左到右＝上游 → 中游 → 下游',
    ], '原創等角示意圖，非實物比例。');
    /* 「就地展開」要收得回去：收起＝回到 `#heatmap/theme`（網址跟著變，上一頁回得來）。
       沒有剖析圖的三個題材整區留白（下面那段），那時也就沒有東西需要收。
       ★ 2026-09-24：「收起 ✕」這顆拿掉（Andy：「不需要"收起"選項，點擊背景即可消除」）——
         改成點這張卡以外的地方、或按 Esc 就收（dismissable）；點上面的題材熱力圖＝換題材，不算點外面。*/
    const closeBtn = '';
    /* ★ 2026-09-25（Andy：「卡片下方『其他題材』『族群』這類欄位都拿掉」）：「其他題材」那排連結拿掉。
       換題材的路還在：正上方的題材資金熱力圖點別的方塊就換（同一頁、不離開）。*/
    const other = '';
    el.innerHTML = dg
      /* ★ 2026-09-24 說明精簡：操作說明（上游→下游、點環節／代號）搬進「怎麼看 ?」；
         「原創示意圖，非實物比例」**留在卡片上** —— 那是誠實標示，不是操作說明，藏起來等於沒寫。*/
      ? `<div class="card"><div class="row spread">${head}<span class="row" style="gap:8px"><small class="muted">原創示意圖，非實物比例</small>${closeBtn}</span></div>
        <div class="howtxt" id="how-themedg" hidden>${howDg}</div>
        <div id="themeDiagram" class="dgwrap">${dg()}</div>${other}</div>`
      : '';   // 沒有剖析圖 → 整區留白（Andy 2026-09-23 指定，見上面那段）
    if (dg) {
      // 爆炸圖的零件高矮差很多，字串階段量不到尺寸，進 DOM 之後再等比縮到各自那一列
      // ★ 2026-10-03（#316）：fit 會依卡寬重畫；之後視窗寬度變了再重畫時要重新接點擊，所以把 wireThemeDiagram 交給它
      if (window.ThemeDiagrams.fit) window.ThemeDiagrams.fit($('#themeDiagram', el), () => { wireThemeDiagram(el, t); fitThemeView(); });
      // 剖析圖不加滾輪縮放（跟產業／個股剖析圖一致，DECISIONS #84；Andy 09-13 再確認）
      // 要看大圖按右上角「放大」，那是明確的按鈕，不會搶走頁面捲動
      wireThemeDiagram(el, t);
      /* 手機 v2：細節是這一頁固定的下半段（不是就地展開的面板），點外面不收（收了也只會換回預設題材）。*/
      if (!m4v) dismissable(el, () => { if (location.hash.startsWith('#heatmap/theme/')) location.hash = '#heatmap/theme'; }, {
        ignore: ['#themeMapCard'],
        isOpen: () => !!$('#themeDiagram', el) && el.getClientRects().length > 0 && location.hash.startsWith('#heatmap/theme/'),
      });
    }
    fitThemeView();
  }

  // ---------------------------------------------------------------- 季節性
  /* 任務板（Andy 2026-09-20 選的方案）。資料由 build_payload 從 obsidian/tasks.yaml 轉出來，
     這裡只負責載入與交給 tasks.js 畫。找不到檔案就顯示提示，不要讓整頁空白。 */
  /* ★ 2026-09-24：任務板不再從前端載入（`#tasks` 在 route() 開頭就導到交付清單）。這支留著空殼，
     是因為 route() 的 VIEWS 對照表還認得 'tasks'；它不會再被走到。*/
  async function renderTasks() { location.replace('#delivery'); }

  // ---------------------------------------------------------------- 交付清單
  /* Andy 2026-09-23：「要用什麼方式可以讓你一次就知道我問的問題不會被遺忘，且如實完成」。
     根本問題是**他驗不了**：我在對話裡列清單，他只能相信；而他只重新整理網頁。
     所以這一頁的主角是**他的原話**（`docs/delivery_log.md` 逐字照抄，由
     `pipeline/delivery_log.py` 轉成 delivery.json），我做了什麼只是配角。

     設計上刻意只回答一個問題：**「我說過的每一句，現在各在什麼狀態？有什麼在等我？」**
     所以頂端摘要把「等你決定／進行中」排最前面，而且摘要那一排本身就是篩選鈕 ——
     看到「等你決定 1」就直接點得進去，不必再往下找。

     ★ 同一天他才要我把「任務板」從導覽拿掉。這一格不能變成第二個沒人看的分頁：
       差別在任務板寫的是**我的**工作項目，這一頁寫的是**他的**原話與「去看」連結。 */
  const DLV_S = {
    ask:  { label: '等你決定', hint: '在等你回一句，回之前我不動' },
    wip:  { label: '進行中',   hint: '正在做，還沒上線' },
    next: { label: '下一批',   hint: '已判斷成下一批，還沒開工' },
    done: { label: '已上線',   hint: '已經部署，網頁上看得到' },
    drop: { label: '你否決了', hint: '你說不要，所以沒做' },
  };
  // 順序＝摘要列與排序權重。等他的排最前面（他打開這一頁第一眼要看到「有什麼在等我」）
  const DLV_ORDER = ['ask', 'wip', 'next', 'done', 'drop'];

  function dlvCard(it) {
    const st = DLV_S[it.state] ? it.state : 'wip';
    const S_ = DLV_S[st];
    /* 版號對照：這一筆是「第幾次部署」交付的，日期時間要跟右上角版號徽章對得上 ——
       那是他驗證「這件事真的上線了沒」的唯一方法（DECISIONS #148）。 */
    const ver = it.ver
      ? `<span class="dlv-ver" title="對照右上角版號徽章：日期要對得上；建置時間在徽章的滑鼠提示裡（滑鼠停在徽章上）">第 ${fmt.esc(it.ver)} 次部署`
        + `${it.at ? ' · ' + fmt.esc(it.at) : ''}</span>`
      : '<span class="dlv-ver">還沒部署</span>';
    // 「去看」只有真的是 hash 路由才給；沒有畫面的（流程類）老實寫出來，不要給一個點了沒反應的鈕
    const go = it.go
      ? `<button class="dlv-go" data-go="${fmt.esc(it.go)}">去看 →</button>`
      : (it.go_text ? `<span class="dlv-none">${fmt.esc(it.go_text)}</span>` : '');
    return `<div class="dlv s-${st}">
      ${it.quote
        ? `<div class="dlv-q"><span class="dlv-tag">你說的</span>${fmt.esc(it.quote)}</div>
           <div class="dlv-w"><b>我做了什麼</b>${fmt.esc(it.what)}</div>`
        : `<div class="dlv-q"><span class="dlv-tag">不是你交代的，是我這邊還沒結束的</span>${fmt.esc(it.what)}</div>`}
      ${it.note ? `<div class="dlv-n"><b>我自己判斷的：</b>${fmt.esc(it.note)}</div>` : ''}
      <div class="dlv-f"><span class="dlv-b s-${st}" title="${fmt.esc(S_.hint)}">${S_.label}</span>
        ${ver}${go}</div>
    </div>`;
  }

  async function renderDelivery() {
    const el = document.getElementById('v-delivery'); if (!el) return;
    const d = await load('delivery', { fallback: null });
    const items = (d && d.items) || [];
    if (!items.length) {
      el.innerHTML = `<div class="card"><h2>交付清單</h2>
        <p class="hint">尚無資料。</p></div>`;
      return;
    }
    const c = {};
    items.forEach(t => { c[t.state] = (c[t.state] || 0) + 1; });
    const waiting = (c.ask || 0) + (c.wip || 0);
    const chips = ['all'].concat(DLV_ORDER).map(k => {
      const n = k === 'all' ? items.length : (c[k] || 0);
      const label = k === 'all' ? '全部' : DLV_S[k].label;
      return `<button data-f="${k}" class="${k === 'all' ? 'on' : ''}${n ? '' : ' zero'}"
        title="${k === 'all' ? '不篩選' : fmt.esc(DLV_S[k].hint)}">${label} <b>${n}</b></button>`;
    }).join('');

    el.innerHTML = `
      <div class="card">
        <div class="row spread"><h2>交付清單 <small>你說過的每一句，現在各在什麼狀態</small></h2>
          <span class="pill">共 ${items.length} 筆</span></div>
        <p class="hint" style="margin-top:8px">
          ${waiting
            ? `★ <b>有 ${waiting} 件在等你</b>（等你決定 ${c.ask || 0}、進行中 ${c.wip || 0}）`
            : '★ 目前沒有在等你的項目。'}
        </p>
        <div class="dlvfil" id="dlvFil">${chips}</div>
      </div>
      <div class="dlvwrap" id="dlvWrap"></div>`;

    const wrap = el.querySelector('#dlvWrap');
    const draw = (f) => {
      // 預設倒序：最新的在最上面（編號就是時間順序）
      const rows = items.filter(t => f === 'all' || t.state === f).slice().sort((a, b) => b.n - a.n);
      wrap.innerHTML = rows.length ? rows.map(dlvCard).join('')
        : '<div class="card"><p class="hint" style="margin:0">0 筆</p></div>';
    };
    draw('all');
    el.querySelector('#dlvFil').addEventListener('click', (ev) => {
      const b = ev.target.closest('button[data-f]'); if (!b) return;
      el.querySelectorAll('#dlvFil button').forEach(x => x.classList.toggle('on', x === b));
      draw(b.dataset.f);
    });
    // 「去看」直接改 hash → 走既有路由，不另外做一套跳頁邏輯
    wrap.addEventListener('click', (ev) => {
      const b = ev.target.closest('button[data-go]'); if (!b) return;
      location.hash = b.dataset.go;
    });
  }

  /* ================================================================ 週期統計（路由 #season）
     ★ 2026-09-24（Andy：「"季節性" 分頁改成 "週期統計"／下方的兩個表格都拿掉／熱力圖需要調整數字，
       並在熱力圖分頁新增顯示數字選項(所以Default 是沒有)／圖三曲線圖需要優化 看不懂趨勢」）。
     改前量到的問題與這一版的回答：
       ① 熱力圖 76 個族群擠在 600px → 每列 5～6px、名字隔 4～5 列才印一個、912 個數字疊成一團。
          → 列高固定（桌機 24、手機 20），圖高＝列數 × 列高；預設只看「某個月最強的前 20 名」，
            「全部」時外框捲動、月份表頭 sticky。每一個族群名稱都印（y 軸 interval 0）。
       ② 格內數字預設**不印**，要看再開「顯示數字」（記在 localStorage）；開了也只印放得下的格子。
       ③ 紫～紅連續色 → 改熱力圖 v2 的 7 格離散色階（--hm-* token）＋圖例；紅＝強、綠＝弱（台股紅漲綠跌）。
          勝率以 50% 為中性（灰），高於 50 偏紅、低於偏綠。
       ④ 曲線圖幾十條 smooth 曲線疊在一起 → 直線段＋點、預設只畫 5 條、加「全部族群平均」粗灰參考線、
          右側端點標籤自己排（不重疊），近幾年樣本少時把「勝率只會是 0／33／67／100%」講出來。
     色階的邊界掛在 HM_KIND 上，hmBin／hmColor／hmLegend 直接吃；用賦值而不是改 HM_KIND 的字面值，
     是因為那一塊別的批次也在改，分開寫才不會互相撞。
     月報酬的邊界（±1.5／±4）是看資料定的：全部期間 |平均超額| 的中位數 1.6、90 分位 4.6，
     近 3 年分別是 3.7／9.5 —— ±1.5／±4 讓每個期間都有一半以上的格子落在「有顏色深淺差」的四格裡。*/
  HM_KIND.sexc = { title: '平均超額報酬 (%)', edges: [-4, -1.5, 0, 1.5, 4], cells: ['<-4', '-4~-1.5', '-1.5~0', '0', '0~1.5', '1.5~4', '>4'] };
  HM_KIND.sret = { title: '平均報酬 (%)', edges: [-4, -1.5, 0, 1.5, 4], cells: ['<-4', '-4~-1.5', '-1.5~0', '0', '0~1.5', '1.5~4', '>4'] };
  // 勝率：先減 50 再分格，所以「0」那一格＝剛好 50%（一半一半），跟報酬的「0」同一個語意（中性灰）
  HM_KIND.swin = { title: '勝率 (%)', edges: [-25, -10, 0, 10, 25], cells: ['<25', '25~40', '40~50', '50', '50~60', '60~75', '>75'] };
  // 曲線圖的線色：從全站色盤挑 10 個彼此分得開、而且**不是紅也不是綠**的（紅綠在這個站是漲跌）
  const SEASON_LINE_IDX = [0, 2, 1, 6, 15, 12, 9, 13, 21, 25];
  let _snCtx = null;
  /* 格內數字的字族。★ 2026-09-24：以前畫布上只寫 'JetBrains Mono' 一個字，沒裝這個字的電腦（Windows 預設就沒有）
     會退回瀏覽器預設的襯線體，數字變成細細的 Times；跟全站 `--mono` 用同一串退路，量字寬與畫字也用同一串。*/
  const SN_MONO = MONO_FF;
  // 桌機熱力圖的欄寬下限（含 4px 縫）：表頭「12 月」要 40、最寬的數字「+12.3」約 38＋左右各 4 —— 再窄就改框內橫捲
  const SN_COL_MIN = 48;
  const snTextW = (s, fs = 12) => {  // 格內數字用等寬字，跟 hmTextW（粗體黑體）量法不同，分開量
    if (!_snCtx) { try { _snCtx = document.createElement('canvas').getContext('2d'); } catch (e) { _snCtx = null; } }
    if (!_snCtx) return String(s).length * 7.5 * fs / 12;
    _snCtx.font = `600 ${fs}px ` + SN_MONO;
    return _snCtx.measureText(String(s)).width;
  };

  async function renderSeason() {
    const s3 = await load('seasonality_v3'); if (!s3 || !s3.periods || !Object.keys(s3.periods).length) { empty('seasonHeat', '尚無週期統計資料'); return; }
    let period = s3.periods['all'] ? 'all' : Object.keys(s3.periods)[0], metric = 'avg_excess';
    let view = 'heat';
    try { const v = localStorage.getItem('tw.season.view'); if (v === 'line' || v === 'heat') view = v; } catch (e) { /* 忽略 */ }
    const nowM = new Date().getMonth() + 1;
    let sortM = nowM;                                            // 熱力圖依哪個月排序（點表頭換）
    let rowsMode = hmLS('tw.season.rows', '20') === 'all' ? 'all' : '20';
    /* 2026-10-08（Andy：「週期統計數字選項呢？並且數字需符合方框大小內，可以小」）：手機（≤640）也有「顯示數字」，預設關、開了記住（另一個鍵，跟桌機分開記）；
       手機格子窄：字級依格寬自動縮（最小 9px）、只印整數，還放不下的格子不印 —— 數字絕不超出格子。 */
    const SN_MOBK = 'tw.season.num.m';
    let showNum = (window.innerWidth <= 640) ? hmLS(SN_MOBK, '1') === '1' : hmLS('tw.season.num2', '1') === '1';   // 2026-10-08 晚 Andy：「數字 Default 開」（推翻同日手機預設關）          // ★ 2026-10-04 Andy 改口：「這邊 default 有數字」→ 預設印數字（換新鍵，舊的「關」不沿用）
    let focus = null;                                            // 圖例聚焦的那一級
    let pick = 'top', lineSel = new Set(), avgOn = true;         // 曲線圖：top／bot／none／custom
    let snSel = null, snHov = null, snPaint = null, snHovTo = null;              // 10-19 長條模式連動：鎖定／滑過的族群名、重畫高亮的函式（snLink）
    let fellBack = false;
    const AVG = '全部族群平均';
    const MONTHS = Array.from({ length: 12 }, (_, i) => (i + 1) + ' 月');
    const kindOf = (m) => (m === 'win_rate' ? 'swin' : m === 'avg_return' ? 'sret' : 'sexc');
    const binOf = (v, m) => hmBin(v == null ? v : (m === 'win_rate' ? v - 50 : v), kindOf(m));
    // 勝率一律整數 %（樣本是整數年，小數點沒有意義）、報酬一位小數
    // 一位小數：先四捨五入再決定正負號，不然 -0.04 會印成「-0.0」
    const one = (v) => { const r = Math.round(v * 10) / 10; return r === 0 ? '0.0' : (r > 0 ? '+' : '') + r.toFixed(1); };
    const fmtV = (v, m) => (v == null ? '—' : m === 'win_rate' || m === 'excess_win_rate'
      ? Math.round(v) + '%' : one(v) + '%');
    const cellTxt = (v, m) => (v == null ? '' : m === 'win_rate' ? Math.round(v) + '%' : one(v));
    const mLabel = (m) => (m === nowM ? '本月' : m + ' 月');

    /* 族群 → 12 個月的格子；依 `month` 那一欄的目前指標由強到弱排（沒資料的排最後）。
       同分（近 3 年勝率只有四種值，同分很多）再比平均超額，排序才穩定。*/
    const ordered = (P, month) => {
      const G = {};
      P.cells.forEach(c => { (G[c.group_id] = G[c.group_id] || { gid: c.group_id, name: c.group_name, m: {} }).m[c.month] = c; });
      const list = s3.groups.map(g => G[g.group_id] || { gid: g.group_id, name: g.group_name, m: {} });
      const key = (r) => (r.m[month] ? r.m[month][metric] : null);
      const tie = (r) => (r.m[month] ? (r.m[month].avg_excess ?? r.m[month].avg_return ?? 0) : 0);
      return list.sort((a, b) => { const va = key(a), vb = key(b);
        if (va == null && vb == null) return 0; if (va == null) return 1; if (vb == null) return -1;
        return (vb - va) || (tie(b) - tie(a)); });
    };

    /* ---------------- 熱力圖 ---------------- */
    const drawHeat = () => {
      const P = s3.periods[period]; if (!P) return empty('seasonHeat');
      const el = $('#seasonHeat'), box = $('#seasonHeatBox'), head = $('#seasonHeatHead');
      const all = ordered(P, sortM);
      const rows = rowsMode === 'all' ? all : all.slice(0, 20);
      const mob = mIsM();
      /* ★ 2026-09-24 格子尺寸（規格 docs/season_grid_spec.md；Andy：「格子彼此需要多一點間隔」
         「每格寬度調整成剛好容納數字」）。只改桌機（>820px），手機照舊（列高 20、縫 1、欄寬撐滿）。
         桌機：格子看得到的部分 56～64 × 24、縫 4px、圓角 3px；整張表靠左，卡片多出來的寬度留白。
         縫的做法：ECharts 熱力圖的方塊一定撐滿整個類目帶，所以用「跟卡片底同色的邊框」把縫畫出來 ——
         邊框線以方塊邊緣為中心，寬 GAP 就在相鄰兩格之間留下 GAP 寬的底色；
         圓角要設成 3 + GAP/2，邊框內緣看起來才是 3px 的圓角。*/
      const GAP = mob ? 1 : 4;
      /* ★ 2026-10-03 一屏看完：列高 28 是「一列最高」；整張卡超過一屏時往下縮（下限 20：格高 16 仍放得下 12px 的數字），
         20 列＋預設視窗 1440×900（可視 ~800）量到 28 → 27。視窗夠高時照舊 28。 */
      const fitRow = !mob && window.Fit ? Math.floor((Fit.room(el, { min: rows.length * 20 + 8 }) - 8) / Math.max(1, rows.length)) : Infinity;
      const rowH = mob ? 20 : Math.max(20, Math.min(24 + GAP, fitRow));
      /* 名稱欄寬：量最長的名字。手機上限 112（超過截成「…」，全名在提示框）。
         ★ 2026-10-03（Andy：「這邊幫我調整適當左右寬度」—— 1440 寬時 12 欄只佔卡片左邊約 70%，右邊一大片空白）：
         桌機改成**不設上限、不截字**，而且量的是「全部族群」不是只量畫出來的這幾列 ——
         切「前 20／全部」、換月份排序時名稱欄才不會忽寬忽窄（格子跟著跳）。量字用粗體（比畫上去的一般字重寬），只會偏寬不會截。*/
      const nameW = Math.ceil(Math.max(40, ...(mob ? rows : all).map(r => hmTextW(r.name, 12)))) + (mob ? 12 : 16);
      const left = mob ? Math.min(nameW, 112) : nameW, right = 4;
      el.style.height = (rows.length * rowH + 8) + 'px';
      let colW, cellW;
      if (mob) {
        box.style.width = ''; box.style.overflowX = ''; el.style.width = ''; head.style.width = '';
        const W = box.clientWidth || el.clientWidth || 600;
        colW = (W - left - right) / 12; cellW = colW - GAP;
      } else {
        /* ★ 2026-10-03 起：12 個月欄**平均分掉名稱欄以外的全部寬度**（吃滿卡片），取代 09-24「格寬 56～64、整張表靠左」
           （docs/season_grid_spec.md 那一版；Andy 這次看到的就是那片右側空白）。縫 4px、圓角、列高、字級規則不變。
           欄寬下限 SN_COL_MIN：再窄表頭的「12 月」就印不下、數字也塞不進去 —— 窄桌機（約 900 寬＋側欄）
           放不下時改成**格子容器內橫捲**（名稱欄＋12 欄維持下限寬），頁面本身不橫捲。*/
        const host = box.parentElement, cs = getComputedStyle(host);
        const avail = Math.floor(host.clientWidth - parseFloat(cs.paddingLeft || 0) - parseFloat(cs.paddingRight || 0));
        box.style.width = avail + 'px';
        const sb = Math.max(0, box.offsetWidth - box.clientWidth);   // 「全部」時框內直向捲軸的寬
        colW = Math.max(SN_COL_MIN, (avail - sb - left - right) / 12);
        cellW = colW - GAP;
        const tableW = Math.ceil(left + 12 * colW + right);
        const over = tableW > avail - sb + 0.5;
        box.style.overflowX = over ? 'auto' : 'hidden';
        el.style.width = over ? tableW + 'px' : '';
        head.style.width = over ? tableW + 'px' : '';
      }
      const inst = window.echarts && echarts.getInstanceByDom(el); if (inst) inst.resize();
      // 月份表頭（HTML、sticky）：跟格子看得到的那一塊對齊（左右各內縮半條縫、欄距＝縫）；點一下＝依那個月排序
      head.style.paddingLeft = (left + (mob ? 0 : GAP / 2)) + 'px'; head.style.paddingRight = (right + (mob ? 0 : GAP / 2)) + 'px';
      head.style.columnGap = mob ? '' : GAP + 'px';
      head.innerHTML = MONTHS.map((t, i) => { const m = i + 1;
        return `<button type="button" data-m="${m}" class="${m === sortM ? 'on' : ''}${m === nowM ? ' now' : ''}"`
          + ` aria-pressed="${m === sortM}" title="依 ${m} 月由強到弱排序${m === nowM ? '（本月）' : ''}">${colW >= 40 ? t : m}</button>`; }).join('');
      $$('button', head).forEach(b => b.onclick = () => { if (+b.dataset.m !== sortM && window.TwQuota && !window.TwQuota.act('season.pick', 'obj', 'm.' + b.dataset.m)) return; sortM = +b.dataset.m; box.scrollTop = 0; drawHeat(); paintPick(); });

      const K = kindOf(metric);
      const data = [];
      let nVal = 0;
      rows.forEach((r, yi) => {
        for (let m = 1; m <= 12; m++) {
          const c = r.m[m]; const v = c ? c[metric] : null;
          if (v == null) continue;            // 樣本不足的格子留白（跟以前一樣），不畫假顏色
          nVal++;
          const bin = binOf(v, metric);
          data.push({ value: [m - 1, yi, +v.toFixed(2)], c, gname: r.name, rank: yi + 1,
            itemStyle: { color: hmColor(bin, K), opacity: focus != null && focus !== bin ? 0.22 : 1 } });
        }
      });
      // 放得下才印：列高至少 16（12px 字＋上下各 2）；手機寬度扣 6px 邊，桌機是「字寬＋左右各 4 ≤ 格子看得到的寬」
      /* 數字字級：格子吃滿之後在 1440 以上每格 90～120px，12px 的數字縮在中間顯得太小 → 格寬 ≥ 72 且列高 ≥ 22 時用 13px（Andy：不變大太多）。*/
      const mTxt = (t) => { const n = Math.round(parseFloat(t)); return String(n === 0 ? 0 : n); };   // 手機：四捨五入成整數、不帶 + 與 %（正負看顏色就知道；-0 印成 0）
      const mFs = mob ? Math.max(9, Math.min(12, Math.floor(rowH - 4))) : 12;
      const numFs = mob ? mFs : (cellW >= 72 && rowH >= 22 ? 13 : 12);
      const fits = (t) => !!t && (mob ? rowH >= mFs + 2 && snTextW(mTxt(t), mFs) <= colW - 3 : rowH >= 16 && snTextW(t, numFs) + 8 <= cellW);
      const nFit = data.filter(d => fits(cellTxt(d.value[2], metric))).length;
      const nLab = showNum ? nFit : 0;
      /* 一格都放不下（手機 390px：每欄約 17px，最短的「0%」也要 20px）→「顯示數字」這顆整個收起來，
         不留一顆按了畫面不會變的鈕；數字照樣可以點格子從提示框拿到（說明列有寫）。*/
      const numSeg = $('#seasonNum'); if (numSeg) numSeg.style.display = nFit ? '' : 'none';
      el.dataset.canfit = nFit ? '1' : '0';
      el.dataset.rows = rows.length; el.dataset.nlab = nLab; el.dataset.nval = nVal;
      el.dataset.rowh = rowH; el.dataset.colw = colW.toFixed(1);
      el.dataset.cellw = cellW.toFixed(1); el.dataset.gap = GAP;
      const tipRow = (k, v, key) => ({ k, v: fmtV(v, key), c: v == null ? CH.ink3 : key.includes('win') ? CH.ink : v > 0 ? CH.up : v < 0 ? CH.down : CH.ink });
      const c = chart('seasonHeat', {
        animation: false,
        tooltip: { ...hmTipOpt(), trigger: 'item', formatter: (p) => { const d = p.data, cl = d.c;
          return hmTip(d.gname, `${cl.month} 月`, [
            tipRow('平均超額', cl.avg_excess, 'avg_excess'), tipRow('超額勝率', cl.excess_win_rate, 'excess_win_rate'),
            tipRow('平均報酬', cl.avg_return, 'avg_return'), tipRow('報酬中位數', cl.median_return, 'avg_return'),
            tipRow('勝率', cl.win_rate, 'win_rate')],
            `樣本 ${cl.samples} 年 · 依 ${mLabel(sortM)}排第 ${d.rank} 名`); } },
        grid: { left, right, top: 4, bottom: 4 },
        xAxis: { type: 'category', data: MONTHS, show: false, splitArea: { show: false } },
        yAxis: { type: 'category', data: rows.map(r => r.name), inverse: true,
          axisLine: { show: false }, axisTick: { show: false }, splitArea: { show: false },
          // ★ interval: 0 ＝ 每一列的名字都印（以前 ECharts 自動隔列省略，只印每 4～5 列一個）
          axisLabel: { interval: 0, color: CH.ink2, fontSize: 12, margin: 8, width: left - 10, overflow: 'truncate', ellipsis: '…' } },
        series: [{ type: 'heatmap', data, cursor: 'default',
          itemStyle: { borderColor: CH.card, borderWidth: GAP, borderRadius: mob ? 3 : 3 + GAP / 2 },
          emphasis: { itemStyle: { borderColor: CH.ink, borderWidth: mob ? 1.5 : 2 } },
          label: { show: showNum, fontSize: numFs, fontWeight: 600, fontFamily: SN_MONO, color: '#fff', align: 'center', verticalAlign: 'middle',
            formatter: (p) => { const t = cellTxt(p.data.value[2], metric); return fits(t) ? (mob ? mTxt(t) : t) : ''; } } }],
      }, { notMerge: true });
      // ★ 點格子只出提示框（ECharts 預設就會），不做別的事：逐年明細那張卡已經拿掉，不留一個點了沒反應的入口
      if (c) c.off('click');
      const lg = hmLegend('seasonHeatBox', K, focus, (f) => { focus = f; drawHeat(); });
      if (lg) {
        lg.style.display = view === 'heat' ? '' : 'none';
        // 桌機：圖例的寬＝格子框的寬 → 圖例靠右、右緣對齊最後一欄（2026-10-03 起表格吃滿，所以就是卡片內容右緣）
        lg.style.width = mob ? '' : box.style.width;
      }
      writeNote();
    };

    /* ---------------- 長條圖（路由與 data-v 沿用 "line"） ----------------
       ★ 2026-10-03（Andy：「上方改成下拉清單篩選」「曲線圖改成長條圖表示」）。
       改前：上方一長排 ECharts 圖例（分 6 頁用 ◀ 3/6 ▶ 翻）＋ 12 個月的多條折線、右側端點標籤。
         問題一：要加減族群得一頁一頁翻圖例找名字；問題二：線一多就纏在一起，「這個月誰比較強」要自己沿線追。
       改後：
         · 選族群＝一個可搜尋的多選下拉（全選／全不選／已選幾個；第一項是「全部族群平均」）。
           「本月最強 5／最弱 5／只留平均線」三顆快捷鈕保留，按了會同步下拉的勾選；勾下拉＝快捷鈕全部不亮（自訂）。
         · 圖＝分組長條：X 軸 12 個月、每月一組、每個已選族群一根（顏色＝在已選清單裡的順序配色，跟下拉的色條、圖下的色票同色），
           「全部族群平均」是一條細灰線疊在長條上面 —— 長條高過灰線＝那個月比整體強。
         · 長條每根至少 SN_BAR_MIN px：選太多、這個寬度放不下時只畫前面幾個並明講沒畫幾個（不讓長條疊在一起或細成一條線），
           並提示「比較很多族群請改看熱力圖」（附一顆直接切過去的鈕）。
       點長條＝進那個族群的族群頁（跟改版前點線一樣）。*/
    const pickNames = (all) => {
      const valid = all.filter(r => r.m[sortM] && r.m[sortM][metric] != null);
      if (pick === 'top') return valid.slice(0, 5).map(r => r.name);
      if (pick === 'bot') return valid.slice(-5).reverse().map(r => r.name);
      if (pick === 'none') return [];
      const has = new Set(all.map(r => r.name));
      return [...lineSel].filter(n => has.has(n));
    };
    const SN_BAR_MIN = 4;                   // 一根長條最窄幾 px（再窄就只是一條線，看不出高低）
    const snColor = (i) => PALETTE[SEASON_LINE_IDX[i % SEASON_LINE_IDX.length]];
    /* 多選下拉：外觀與行為全在共用的 msDD()（站上均線走勢也用同一支），這裡只交代「勾了要改什麼狀態」。*/
    /* ★ 2026-10-11（DECISIONS #354，Andy：「限制次數才對」）：註冊會員族群篩選開＋每日 3 次。
       一次＝「下拉打開一次之內有改選」（一次打開勾幾個都算同一次；打開沒改不算）；圖下色票點掉一個＝一次。
       用完：下拉反灰＋旁邊小字、點了不開（quota.js qbtn）；萬一下拉開著時剛好用完，這一下改選不生效（勾選退回）。*/
    const snUse = (sess) => {
      const dd = $('#seasonGroupDD');
      if (sess && dd && dd._qs) return true;
      const ok = !window.TwQuota || !window.TwQuota.use || window.TwQuota.use('season.groups');
      if (ok && sess && dd) dd._qs = 1;
      return ok;
    };
    const snDD = () => { const dd = $('#seasonGroupDD'); if (!dd) return null;
      const bt = dd.querySelector('.ddbtn');
      if (bt && !bt._qsw) { bt._qsw = 1; bt.addEventListener('click', () => { dd._qs = 0; }, true); }   // 每打開一次＝新的一次
      return msDD(dd, {
        menu: { rf: 'season', kind: 'sngroup' },
        headMatch: (q) => AVG.includes(q),
        onAll: (add) => { if (!snUse(true)) return; const cur = [...lineSel];
          lineSel = new Set([...cur, ...add.filter(n => !cur.includes(n))]);
          pick = 'custom'; paintPick(); drawLine(); writeNote(); },
        onNone: (vis) => { if (!snUse(true)) return; const rm = new Set(vis || [...lineSel]);
          lineSel = new Set([...lineSel].filter(n => !rm.has(n)));
          pick = 'custom'; paintPick(); drawLine(); writeNote(); },
        onToggle: (c) => {
          if (!snUse(true)) { c.checked = !c.checked; return; }
          if (c.dataset.avg) avgOn = c.checked;
          else { const n = c.dataset.n;
            // 保留原本的順序（顏色才不會整組換），新勾的接在最後
            if (c.checked) lineSel = new Set([...lineSel, n]); else lineSel = new Set([...lineSel].filter(x => x !== n));
            pick = 'custom'; }
          paintPick(); drawLine(); writeNote(); },
      }); };
    const snSync = (all, colorOf) => {
      const ms = snDD(); if (!ms) return;
      const val = (r) => { const c = r.m[sortM]; return c && c[metric] != null ? fmtV(c[metric], metric) : '—'; };
      const n = lineSel.size;
      ms.sync({
        head: `<div class="ddopt chk" data-headrow="1" data-avgrow="1" style="--c:${CH.ink3}"><label><input type="checkbox" data-avg="1"${avgOn ? ' checked' : ''}>`
          + `<span class="nm">${AVG}</span></label></div>`,
        rows: all.map(r => ({ name: r.name, on: lineSel.has(r.name), color: lineSel.has(r.name) ? colorOf[r.name] : hexA(CH.ink3, .45),
          val: val(r), valTitle: `${mLabel(sortM)}的值`, href: r.gid ? `#industry/group/${r.gid}` : '' })),
        count: `依${mLabel(sortM)}排序 · 共 ${all.length} 個 · 已選 ${n} 個`,
        label: n ? `已選 ${n} 個${avgOn ? '＋平均' : ''}` : (avgOn ? '只看平均' : '未選'),
        n,
      });
    };
    const drawLine = () => {
      const P = s3.periods[period]; if (!P) return empty('seasonLine');
      const el = $('#seasonLine');
      const all = ordered(P, sortM);
      const sel = pickNames(all); lineSel = new Set(sel);
      const isWin = metric === 'win_rate';
      const mob = mIsM();
      /* 圖高：桌機照 #308 一屏看完 —— 卡高 ≤ 可視高（Fit.room 扣掉卡裡其他東西），上限 560、下限 340；手機 420。*/
      const hFit = !mob && window.Fit ? Fit.room(el, { min: 340 }) : Infinity;
      el.style.height = (mob ? 420 : Math.max(340, Math.min(560, hFit))) + 'px';
      el.style.minHeight = '0';
      const inst = window.echarts && echarts.getInstanceByDom(el); if (inst) inst.resize();
      // 色：依「在已選清單裡的順序」配，畫出來的那幾根一定是彼此分得開的顏色
      const colorOf = {}; sel.forEach((n, i) => { colorOf[n] = snColor(i); });
      const avg = MONTHS.map((_, k) => { const vs = all.map(r => r.m[k + 1] && r.m[k + 1][metric]).filter(v => v != null);
        return vs.length ? +(vs.reduce((a, b) => a + b, 0) / vs.length).toFixed(2) : null; });
      const gridL = 52, gridR = mob ? 12 : 20;
      /* 這個寬度最多放得下幾根：每個月那一格扣掉組間空白（桌機 22%、手機 16%）給長條，每根 ≥ 最窄寬度（桌機 4、手機 3）、根與根之間留 1px。
         手機 390 寬一個月只有 ~22px，桌機的規則只放得下 3 根，預設的 5 個都會被砍掉 —— 手機放寬到每根 3px、組間 16%、根與根之間不留縫（貼著但不疊），放得下 6 根。*/
      const catGap = mob ? 0.16 : 0.22, barMin = mob ? 3 : SN_BAR_MIN, barSep = mob ? 0 : 1;
      const plotW = Math.max(120, (el.clientWidth || 800) - gridL - gridR);
      const maxBars = Math.max(1, Math.floor((plotW / 12) * (1 - catGap) / (barMin + barSep)));
      const drawn = sel.slice(0, maxBars);
      const byName = {}; all.forEach(r => { byName[r.name] = r; });
      const zero = { silent: true, symbol: 'none', label: { show: false },
        lineStyle: { color: hexA(CH.ink3, .55), type: 'dashed', width: 1 }, data: [{ yAxis: isWin ? 50 : 0 }] };
      const series = drawn.map((n, i) => { const r = byName[n]; const col = colorOf[n];
        return { id: 'b:' + n, name: n, type: 'bar', barGap: mob ? '0%' : '12%', barCategoryGap: Math.round(catGap * 100) + '%', barMaxWidth: 16, z: 2,
          label: { show: false },                         // 一定要寫：不寫的話全站圓滑化會替 ≤16 根的長條自動補數值標籤
          emphasis: { disabled: true }, itemStyle: { color: col },     // 10-19：高亮改由 snLink 畫（emphasis.focus 只管滑過、管不到鎖定與下拉／色票那兩處）
          ...(i === 0 ? { markLine: zero } : {}),
          data: Array.from({ length: 12 }, (_, k) => { const cl = r.m[k + 1]; const v = cl ? cl[metric] : null; return v == null ? null : +v.toFixed(2); }) }; });
      if (avgOn) series.push({ name: AVG, type: 'line', smooth: false, symbol: 'circle', symbolSize: 5, z: 5, data: avg,
        lineStyle: { width: 2, color: hexA(CH.ink2, 0.9) }, itemStyle: { color: CH.ink2 }, ...(series.length ? {} : { markLine: zero }) });
      if (!series.length) series.push({ name: '', type: 'line', data: MONTHS.map(() => null), markLine: zero, silent: true });
      const c = chart('seasonLine', {
        animation: false,
        tooltip: { ...tip, trigger: 'axis', axisPointer: { type: 'shadow' },
          formatter: ps => { const avgP = ps.find(q => q.seriesName === AVG);
            const rest = ps.filter(q => q.seriesName && q.seriesName !== AVG && q.value != null).sort((a, b) => b.value - a.value).slice(0, 12);
            /* ★ 2026-09-25（Andy 待處理：「本月最強」提示框加上中位數與勝率，排序不改）：
               平均數會被一兩年的暴漲拉高 —— 旁邊擺「報酬中位數」與「勝率」，一眼看得出是年年都強還是靠一年撐起來。
               勝率跟著目前的指標走：看超額報酬時是「超額勝率」（跑贏基準的年數比例），其餘是「上漲的年數比例」；
               指標本身就是勝率時只補中位數（不重複印同一個數字）。排序仍照目前指標，不動。*/
            const extra = (q) => { const r = byName[q.seriesName], cl = r && r.m[q.dataIndex + 1]; if (!cl) return '';
              const bits = [`中位 ${fmtV(cl.median_return, 'avg_return')}`];
              if (metric === 'avg_excess') bits.push(`超額勝率 ${fmtV(cl.excess_win_rate, 'excess_win_rate')}`);
              else if (metric === 'avg_return') bits.push(`勝率 ${fmtV(cl.win_rate, 'win_rate')}`);
              return `<span class="sntipx" style="color:${CH.ink3}">　${bits.join('・')}</span>`; };
            return `<b>${ps[0].axisValue}</b>`
              + (avgP && avgP.value != null ? `<br>${avgP.marker}${AVG} ${fmtV(avgP.value, metric)}` : '')
              + rest.map(q => `<br>${q.marker}${q.seriesName} ${fmtV(q.value, metric)}`
                + (avgP && avgP.value != null ? `<span style="color:${CH.ink3}">（${q.value >= avgP.value ? '高於' : '低於'}平均）</span>` : '')
                + extra(q)).join(''); } },
        legend: { show: false },
        grid: { left: gridL, right: gridR, top: 16, bottom: 28 },
        xAxis: { ...axisStyle, type: 'category', data: MONTHS, axisTick: { show: false }, axisLabel: { color: CH.ink2, fontSize: 12 },
          // ★ 2026-10-04 Andy：「每個月之間新增點微微的線條做區分」—— 類別軸的 splitLine 畫在兩個月的交界（boundaryGap 預設 true）
          splitLine: { show: true, keep: true, interval: 0, lineStyle: { color: CH.ink2, opacity: 0.18, width: 1, type: 'solid' } } },
        yAxis: { ...axisStyle, ...(isWin ? { min: 0, max: 100, interval: 25 } : { scale: true }),
          axisLabel: { color: CH.ink3, fontSize: 12, formatter: (v) => (isWin ? v + '%' : (v > 0 ? '+' : '') + v + '%') } },
        series,
      }, { notMerge: true });
      el.dataset.sel = sel.length; el.dataset.drawn = drawn.length; el.dataset.maxbars = maxBars;
      snSync(all, colorOf);
      // 圖下的色票：哪個顏色是誰（取代原本那排要翻頁的圖例）；點一個＝把它從比較裡拿掉
      const key = $('#seasonKey');
      if (key) msTags(key, drawn.map(n => ({ name: n, color: colorOf[n] })), (n) => {
        if (!snUse(false)) return;
        lineSel = new Set([...lineSel].filter(x => x !== n)); pick = 'custom'; paintPick(); drawLine(); writeNote(); },
        avgOn ? `<span class="snk avg" title="全部族群平均（細灰線）"><i></i>平均</span>` : '');
      const warn = $('#seasonBarWarn');
      if (warn) {
        const cut = sel.length - drawn.length;
        const msg = cut > 0 ? `已選 ${sel.length} 個，只畫前 ${drawn.length} 個。`
          : sel.length > 8 ? `已選 ${sel.length} 個，長條會很細。` : '';
        warn.innerHTML = msg ? `${msg}比較很多族群請改看<button type="button" class="linkbtn" data-goheat="1">熱力圖</button>` : '';
        warn.hidden = !msg;
        const gb = warn.querySelector('[data-goheat]'); if (gb) gb.onclick = () => { const h = $('#seasonView button[data-v="heat"]'); if (h) h.click(); };
      }
      snLink(c, drawn, byName);
    };
    /* 10-19 多圖連動 #14（style_guide 十八，照 etfpage.js comboLink）：長條 ⇄ 圖下色票 ⇄ 族群下拉 三處同一個族群一起亮。
       · 滑過長條／色票／下拉那一列：那個族群的長條全亮＋外框、其他長條變淡（lnkDim）；色票與下拉那列 .hl。
       · 點長條＝鎖定（snSel）；再點同一個族群的長條才進族群頁（改前：點一下直接跳頁）；點圖的空白處＝取消。
       · 色票點一下照舊是「從比較裡拿掉」（上面有 ×），只加滑過。
       · 選取在重畫（換指標、換排序月、加減族群）後只要那個族群還畫著就保留。*/
    const snLink = (c, drawn, byName) => {
      if (!c) { snPaint = snHovTo = null; return; }
      const el = $('#seasonLine');
      if (snSel != null && !drawn.includes(snSel)) snSel = null;
      if (snHov != null && !drawn.includes(snHov)) snHov = null;
      snPaint = () => {
        if (c.isDisposed()) return;
        const f = snHov != null ? snHov : snSel, d = lnkDim();
        try { c.setOption({ series: drawn.map(n => ({ id: 'b:' + n,
          itemStyle: { opacity: f == null || n === f ? 1 : d, borderColor: n === f ? CH.ink : 'transparent', borderWidth: n === f ? 1.2 : 0 } })) }); } catch (e) { /* 競態 */ }
        el.dataset.lnk = f == null ? '' : f; el.dataset.lnksel = snSel == null ? '' : snSel;
        $$('#seasonKey button.snk').forEach(b => b.classList.toggle('hl', f != null && b.dataset.n === f));
        $$('#seasonGroupDD .ddopt[data-n]').forEach(o => o.classList.toggle('hl', f != null && o.dataset.n === f));
      };
      const hovTo = (n) => { if (n != null && !drawn.includes(n)) n = null; if (snHov !== n) { snHov = n; snPaint(); } };
      snHovTo = hovTo;
      let last = { k: '', t: 0 };     // 觸控雙發的 click 350ms 內不算第二下（同 comboLink）
      c.off('click'); c.off('mouseover'); c.off('mouseout');
      c.on('click', q => { if (!q.seriesName || q.seriesName === AVG || !byName[q.seriesName]) return;
        const n = q.seriesName, k = 'b:' + n, t = Date.now(); if (last.k === k && t - last.t < 350) return; last = { k, t };
        if (snSel === n) { const r = byName[n]; if (r && r.gid) location.hash = '#industry/group/' + r.gid; return; }
        snSel = n; snHov = null; snPaint(); });
      c.on('mouseover', q => { if (q.seriesName && q.seriesName !== AVG) hovTo(q.seriesName); });
      c.on('mouseout', () => hovTo(null));
      const zr = c.getZr(); if (zr._snBlank) zr.off('click', zr._snBlank);
      zr._snBlank = (e) => { if (!e.target && snSel != null) { snSel = null; snPaint(); } }; zr.on('click', zr._snBlank);
      $$('#seasonKey button.snk').forEach(b => { b.onmouseenter = () => hovTo(b.dataset.n); b.onmouseleave = () => hovTo(null); });
      const lst = $('#seasonGroupDD .ddlist');
      if (lst && !lst._snHov) {   // 下拉清單每次 sync 會整個重建列 ⇒ 掛在清單容器上（委派），只掛一次
        lst._snHov = 1;
        lst.addEventListener('mouseover', (e) => { const o = e.target.closest('.ddopt[data-n]'); if (snHovTo) snHovTo(o ? o.dataset.n : null); });
        lst.addEventListener('mouseleave', () => { if (snHovTo) snHovTo(null); });
      }
      // 卡片外的空白處也算取消（整頁只掛一次；每次 snLink 換成這一輪的清除函式）
      document._snClear = (e) => { if (snSel == null || !el.isConnected || !el.offsetParent) return;
        if (e.target.closest('#seasonLine, #seasonKey, #seasonGroupDD, #seasonPick, .echarts-tooltip, [role="dialog"]')) return;
        snSel = null; snPaint(); };
      if (!document._snDoc) { document._snDoc = 1; document.addEventListener('click', (e) => { if (document._snClear && document.contains(e.target)) document._snClear(e); }, true); }
      snPaint();
    };

    /* ---------------- 共用：說明、提醒、按鈕狀態 ---------------- */
    const paintPick = () => {
      const lab = { top: `${mLabel(sortM)}最強 5`, bot: `${mLabel(sortM)}最弱 5`, none: '只留平均線' };
      $$('#seasonPick button').forEach(b => { b.textContent = lab[b.dataset.v]; b.classList.toggle('on', b.dataset.v === pick); });
    };
    const writeNote = () => {
      const P = s3.periods[period]; if (!P) return;
      const nm = { avg_excess: '超額報酬', avg_return: '絕對報酬', win_rate: '勝率' }[metric];
      /* ★ 2026-09-24 說明精簡：「這張回答／所以」那一段搬進「怎麼看 ?」（#how-season 裡的 #seasonHow），
         改成條列；口徑長註搬到 #seasonFine（同一個盒子最下面一行小字）。卡片上的 #seasonNote 只留基準與「數字去哪看」。*/
      const how = $('#seasonHow');
      const M = mLabel(sortM);
      if (how) how.innerHTML = view === 'heat'
        ? howHTML(`哪些族群在「${M}」歷史上容易${metric === 'avg_excess' ? '跑贏大盤' : '上漲'}。`, [
          `列依${M}的${nm}由強到弱排`,
          '紅＝強、綠＝弱、灰＝持平，越亮越極端',
          '排最上面又紅＝歷史順風；綠的要有理由才進',
          '預設只列前 20 名'])
        : howHTML('挑出來的幾個族群，每個月誰比較強、強過整體多少。', [
          '每個月一組長條，一根＝一個族群（顏色看圖下色票）',
          '細灰線＝全部族群平均；長條高過灰線＝那個月比整體強',
          '看你關心的族群接下來 1～2 個月是不是連續高過灰線',
          `預設只畫${M}最強 5 個`,
          ...(metric === 'avg_excess' ? ['超額報酬的平均本來就貼著 0 軸'] : [])]);
      // 樣本少時勝率只有幾種值：講出來，不要讓人把「0 → 67 → 33」看成趨勢
      const n = Math.max(0, ...P.cells.map(c => c.samples || 0));
      const cav = $('#seasonCaveat');
      if (cav) {
        const small = metric === 'win_rate' && n > 0 && n <= 6;
        cav.hidden = !small;
        if (small) {
          const vals = Array.from({ length: n + 1 }, (_, k) => Math.round(k * 100 / n)).join('／');
          /* 說明精簡：畫面留一句（這句是「會誤判」的警告，不能藏）；後半句放滑鼠提示 */
          cav.innerHTML = `⚠ 每格只有 ${n} 年樣本，勝率只會是 ${vals}%，不是趨勢`;
          cav.title = `差一年就跳 ${Math.round(100 / n)} 個百分點`;
        }
      }
      const el = $('#seasonHeat');
      const ds = (el && el.dataset) || {};
      // 「點一格」這幾個字是 _uitest「手機」段在驗的：數字收起來不是刪掉，要講得出去哪裡拿
      const numMsg = view !== 'heat' ? ''
        : ds.canfit === '0' ? '　<b>格子太窄：點一格看數字</b>'
        : !showNum ? ''
        : +ds.nlab < +ds.nval ? `　${+ds.nval - +ds.nlab} 格太窄沒印數字` : '';
      const bench = s3.benchmark_source || '大盤';
      /* ★ 2026-09-25（Andy：「所有說明都拿掉，改成 ? 點擊後可觀看說明」）：卡片上的「基準：…」拿掉 ——
         它本來就寫在「?」裡的小字（#seasonFine）。只留兩種「不寫會被讀錯」的：格子太窄數字去哪看、缺基準已改絕對報酬。*/
      const noteHTML = (numMsg ? numMsg.replace(/^　/, '') : '')
        + (fellBack ? `${numMsg ? '　' : ''}<b style="color:var(--amber)">缺大盤基準，已改看絕對報酬</b>` : '');
      const sn = $('#seasonNote'); sn.innerHTML = noteHTML; sn.hidden = !noteHTML;
      /* ★ 2026-09-26（Andy：「"?" 內說明欄下方的更詳細說明不需要附註」）：「?」最下面那段口徑小字（#seasonFine：
         生存者偏差、基準、格子數字怎麼看）拿掉。基準是「超額報酬」的分母，不寫會被讀錯，所以改掛在副標
         #seasonRange 的滑鼠提示上（不佔版面、不回到「?」裡）。*/
      const rg = $('#seasonRange');
      if (rg) rg.title = `基準：${bench}（${s3.benchmark_months} 個月）`
        + (fellBack ? '。缺大盤同月基準，改看絕對報酬' : '');
    };
    const paintView = () => {
      $('#seasonHeatBox').hidden = view !== 'heat';
      $('#seasonLine').hidden = view !== 'line';
      const lc = $('#seasonLineCtl'); if (lc) lc.hidden = view !== 'line';
      if (view !== 'line') rotCloseMenus();
      const lg = document.getElementById('seasonHeatBoxLegend'); if (lg) lg.style.display = view === 'heat' ? '' : 'none';
      // `.seg` 是 display:inline-flex，會蓋掉 [hidden]，所以用 style.display
      $$('#seasonCtl [data-for]').forEach(e => { e.style.display = e.dataset.for === view ? '' : 'none'; });
      $$('#seasonView button').forEach(b => b.classList.toggle('on', b.dataset.v === view));
      $$('#seasonRows button').forEach(b => b.classList.toggle('on', b.dataset.v === rowsMode));
      const nb = $('#seasonNum button'); if (nb) { nb.classList.toggle('on', showNum); nb.setAttribute('aria-pressed', String(showNum)); }
      paintPick();
    };

    const draw = () => {
      const P = s3.periods[period]; if (!P) return empty('seasonHeat');
      $('#seasonRange').textContent = `${P.from} ～ ${P.to}，${P.years} 年`;
      /* ★ 2026-09-19（Andy 圖三「超額 & 絕對報酬沒變化」）：超額算不出來時要**講出來**，不准無聲退回。*/
      const hasExcess = P.cells.some(c => c.avg_excess != null);
      fellBack = false;
      if (metric === 'avg_excess' && !hasExcess) {
        metric = 'avg_return'; fellBack = true;
        $$('#seasonMetric button').forEach(b => b.classList.toggle('on', b.dataset.v === metric));
      }
      focus = null;                         // 換期間／指標，圖例的級距意義變了，聚焦一律還原
      paintView();                          // 先把要畫的那張顯示出來，才量得到寬高
      if (view === 'heat') drawHeat(); else drawLine();
      writeNote();
    };
    $$('#seasonPeriod button').forEach(b => b.onclick = () => { $$('#seasonPeriod button').forEach(x => x.classList.toggle('on', x === b)); period = b.dataset.v; draw(); });
    $$('#seasonMetric button').forEach(b => b.onclick = () => { $$('#seasonMetric button').forEach(x => x.classList.toggle('on', x === b)); metric = b.dataset.v; draw(); });
    $$('#seasonView button').forEach(b => b.onclick = () => {
      view = b.dataset.v;
      try { localStorage.setItem('tw.season.view', view); } catch (e) { /* 忽略 */ }
      draw();
    });
    $$('#seasonRows button').forEach(b => b.onclick = () => {
      rowsMode = b.dataset.v === 'all' ? 'all' : '20'; hmLSset('tw.season.rows', rowsMode);
      $('#seasonHeatBox').scrollTop = 0; paintView(); drawHeat();
    });
    $$('#seasonNum button').forEach(b => b.onclick = () => {
      showNum = !showNum; hmLSset(window.innerWidth <= 640 ? SN_MOBK : 'tw.season.num2', showNum ? '1' : '0'); paintView(); drawHeat();
    });
    $$('#seasonPick button').forEach(b => b.onclick = () => {
      if (b.dataset.v !== pick && window.TwQuota && !window.TwQuota.act('season.pick', 'obj', 'p.' + b.dataset.v)) return;   // 權限矩陣 season.pick
      pick = b.dataset.v; if (pick === 'none') avgOn = true; paintPick(); drawLine(); writeNote();
    });
    $$('#seasonPeriod button').forEach(b => { b.style.display = s3.periods[b.dataset.v] ? '' : 'none'; });
    /* 外框寬度變了（視窗縮放、事件抽屜開關）就重畫熱力圖：表頭寫「9 月」還是「9」、
       格子放不放得下數字，都是依當下的欄寬算的，不重算就會用舊寬度的判斷。*/
    /* ★ 2026-09-24：桌機的外框寬被設成「表格寬」，量它會量到自己設的值（視窗變窄它也不會變），
       所以改量外面那張卡片。*/
    const hbox = $('#seasonHeatBox'), hcard = hbox && hbox.parentElement;
    if (hcard && !hbox._ro && typeof ResizeObserver !== 'undefined') {
      let lastW = hcard.clientWidth;
      hbox._ro = new ResizeObserver(() => { const w = hcard.clientWidth;
        if (!w || Math.abs(w - lastW) < 16) return; lastW = w;
        if (view === 'heat') { drawHeat(); } else drawLine(); });   // 長條圖：這個寬度放得下幾根是依寬度算的
      hbox._ro.observe(hcard);
    }
    /* ★ 2026-10-03 一屏看完：列高跟視窗高度走（drawHeat 的 Fit.room）；視窗高度變了卡片寬度沒變，上面那個 ResizeObserver 不會醒 */
    if (hbox && window.Fit) { if (hbox._offFit) hbox._offFit(); hbox._offFit = Fit.on(() => { if (hbox.isConnected && hbox.offsetParent && view === 'heat') drawHeat(); }, hbox); }
    // 長條圖同理（圖高＝Fit.room，上限 560）
    const lnEl = $('#seasonLine');
    if (lnEl && window.Fit) { if (lnEl._offFit) lnEl._offFit(); lnEl._offFit = Fit.on(() => { if (lnEl.isConnected && lnEl.offsetParent && view === 'line') drawLine(); }, lnEl); }
    draw();
  }

  // ---------------------------------------------------------------- 事件側欄
  /* ★ 2026-09-24 效能：`toLocaleDateString(…, { timeZone })` 每呼叫一次就在底層新建一個 Intl 格式器，
     事件欄 1232 則逐則轉一次，實測 164～197ms（R6 審查量到的）。格式器建一次重複用，結果一字不差（'YYYY-MM-DD'）。*/
  let _tpeFmt = null;
  /* ★ 2026-09-25 效能（perf-2）：1980 年以後台灣沒有日光節約，台北＝UTC+8 固定 —— 直接平移 8 小時取 ISO 日期，
     不走 Intl 格式器（事件欄 1209 則，Intl 那條實測 48ms、4 倍降速 90ms，而且擋在第一次畫頁之前）。
     拿現有 news.json 的 567 則非 ISO 日期逐則比對兩條路：0 則不同。1980 年以前才退回 Intl。*/
  const TPE_FIXED_FROM = Date.UTC(1980, 0, 1);
  const tpeDate = (ms) => {
    if (ms >= TPE_FIXED_FROM) return new Date(ms + 8 * 3600e3).toISOString().slice(0, 10);
    try {
      if (!_tpeFmt) _tpeFmt = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit' });
      return _tpeFmt.format(ms);
    } catch (e) { return new Date(ms).toLocaleDateString('sv-SE', { timeZone: 'Asia/Taipei' }); }
  };
  /* ★ 2026-10-04 晚（Andy 21:19 截圖：事件數 0）：news.json 約 358KB，慢網路要好幾秒才有件數。
     build_payload 另外切一份 news_head.json（總件數＋最新 30 則，同一份排序、同樣欄位），先畫件數與前幾則；
     完整清單背景到了再整個重畫一次。讀不到小檔（舊資料）就照舊等完整版。*/
  async function renderEvents() {
    // news 359KB：事件欄不擋首屏，低優先權；2026-10-07 起首屏畫完（bootPaint）才發，先畫 news_head 的件數與前 30 則
    const full = afterPaint('news', { low: true });
    let done = false; full.then(() => { done = true; }, () => {});
    try {
      const h = await load('news_head', { fallback: null });
      if (!done && h && Array.isArray(h.items) && h.items.length) await renderEventsWith(h.items, h.total);
    } catch (e) { /* 小檔壞了就等完整版 */ }
    await renderEventsWith(await full);
  }
  async function renderEventsWith(news, totalNews) {
    const bv = await load('broker_views');
    const items = (news || []).map(n => ({ ...n, cat: n.category || '台股' }));
    const headN = items.length;
    /* 「券商」那一類由積木 `broker.views` 自己決定長相與欄位（site/blocks/broker_views.js）——
       這裡只負責把它跟新聞排在同一份清單裡。那支檔沒載入時這一類就是空的，抽屜照常。 */
    if (window.BrokerViews) items.push(...window.BrokerViews.view(bv, 'feed'));
    /* 每一則的日期用同一個口徑取：先 published_at 再 date。
       以前標題旁邊寫的是 meta.data_date（價量資料的日期），清單裡卻有比它新的券商目標價 ——
       Andy 2026-09-14 截圖回報「今日事件那需要對應正確日期」就是這個：
       標題寫 09-11、裡面卻列著 09-14 的項目。現在改成顯示「清單裡真正最新的那一天」，
       而且會跟著分類切換重算（切到「券商」跟切到「總經」最新日期本來就不同）。 */
    const dt = (i) => {
      const raw = String(i.published_at || i.date || '').trim();
      if (!raw) return '';
      if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10);
      // 新聞的 published_at 是 RFC 2822（'Fri, 11 Sep 2026 22:00:36 +0800'），
      // 直接切前十個字會變成 'Fri, 11 Se'，排序也會變成照星期幾的英文字母排。
      const ms = Date.parse(raw);
      return isNaN(ms) ? String(i.date || '').slice(0, 10) : tpeDate(ms);
    };
    items.forEach(i => { i._d = dt(i); });
    items.sort((a, b) => b._d.localeCompare(a._d));
    // 只有前 30 則時，件數照「總件數」寫（不讓使用者先看到 30 再跳成 1200）
    const evN = totalNews != null ? totalNews + (items.length - headN) : items.length;
    $('#evCount').textContent = evN;
    /* 手機第④步「有沒有理由不進場」用的是**同一份**清單（見 miaEvents）——
       抽屜是 position:fixed 的浮層，沒辦法同時當一屏的內容，所以那裡另外長一張卡片，
       但資料只有這一份，不會出現「抽屜寫 43 則、卡片寫別的數字」。*/
    window.twEventItems = items;
    if (window.twMobileIA) { try { window.twMobileIA(location.hash.replace('#', '').split('/')[0] || 'overview'); } catch (e) { /* 忽略 */ } }
    /* 手機版「⋯」清單裡的今日事件也要同一個數字（G1／G9）——
       事件鈕在手機上是被藏起來的，數字只寫在它身上等於手機看不到。*/
    { const mc = $('#mmEvCount'), mb = $('#moreCount');
      if (mc) mc.textContent = evN;
      if (mb) { mb.textContent = evN; mb.hidden = !evN; } }
    const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Taipei' });   // 'YYYY-MM-DD'
    /* 日期改成下拉選單（Andy 2026-09-15：「日期那邊可以變成清單選項選擇日期」，
       而且「保留前 1 個禮拜資訊」）。選項只列最近七天，每個後面帶那一天的筆數 ——
       不然選到一個空日期只會看到「沒有這類事件」，不知道是選錯還是真的沒事。
       日期選單跟著分類走：切到「券商」時，沒有券商目標價的那幾天就不該出現在選單裡。 */
    const WEEK = 7;
    const weekStart = (() => { const d = new Date(today + 'T00:00:00'); d.setDate(d.getDate() - (WEEK - 1)); return d.toLocaleDateString('sv-SE'); })();
    const MD = (d) => d.slice(5).replace('-', '/');
    let cat = 'all', pick = 'all';
    const sel = $('#evDate');
    /* 訪客累計上限（見 miaEvents 上面的說明）：renderEventsWith 會被呼叫兩次（先 30 則、再完整版），所以「這次打開算過了嗎」存在函式本身上，不存在 closure。
       _ok：undefined＝還沒打開過；true＝這次打開有算到（內容看得到）；false＝這次打開時已經用完（換提示卡） */
    const evBlocked = () => {
      if (evNoQuota() && !evTouring()) return true;
      const T = evTotalT(); return !!T && !evTouring() && (renderEventsWith._ok === false || (renderEventsWith._ok === undefined && T.left('events.total') === 0));
    };
    /* 打開一次抽屜 ＝ 向伺服器要一次（_ok：'wait' 確認中、true 算到了、false 被拒或連不到）。伺服器還沒回之前清單不畫（不是先畫再收）。
       會員系統沒開／預覽版示範身分沒有伺服器可問 → 照舊同步本機計數 */
    const evGate = () => {
      const T = evTotalT();
      if (!T || evTouring()) { renderEventsWith._ok = true; return; }
      const key = 'o' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
      if (!T.remote || !T.remote()) { renderEventsWith._ok = T.use('events.total', key); return; }
      const tok = renderEventsWith._gt = (renderEventsWith._gt || 0) + 1;
      renderEventsWith._ok = 'wait';
      T.useAsync('events.total', key).then((ok) => {
        if (renderEventsWith._gt !== tok) return;      // 使用者已經關掉又開（新的一輪）：舊的結果作廢
        renderEventsWith._ok = !!ok; draw();
        try { miaEvents(); } catch (e) { /* 不是手機／還沒畫 */ }
      });
    };
    const draw = () => {
      if (renderEventsWith._ok === 'wait') {
        $('#evList').innerHTML = '<div class="empty" id="evWait" style="padding:24px 16px">確認訪客預覽額度中…</div>';
        sel.innerHTML = '<option value="all">—</option>'; sel.value = 'all';
        return;
      }
      if (evBlocked()) {
        $('#evList').innerHTML = evLockHTML("evLock");
        sel.innerHTML = '<option value="all">—</option>'; sel.value = 'all';
        return;
      }
      const byCat = items.filter(i => cat === 'all' || i.cat === cat);
      // 最近一週的日期（新到舊）；更早的仍留在「全部」裡，只是不單獨列一個選項
      const cnt = new Map();
      byCat.forEach(i => { if (i._d && i._d >= weekStart) cnt.set(i._d, (cnt.get(i._d) || 0) + 1); });
      const days = [...cnt.keys()].sort().reverse();
      if (pick !== 'all' && !cnt.has(pick)) pick = 'all';     // 換分類後那天沒東西了就退回全部
      const newest = days[0] || (byCat[0] || {})._d || '';
      sel.innerHTML = `<option value="all">全部（${byCat.length}）</option>`
        + days.map(d => `<option value="${d}"${d === pick ? ' selected' : ''}>${d === today ? '今天 ' + MD(d) : MD(d)}（${cnt.get(d)}）</option>`).join('');
      sel.value = pick;
      const stale = !!newest && newest < today;
      sel.className = 'minisel' + (stale ? ' stale' : '');
      sel.title = stale ? `最新一則是 ${newest}` : '保留最近一週';
      const list = pick === 'all' ? byCat : byCat.filter(i => i._d === pick);
      $('#evList').innerHTML = list.slice(0, 120).map(i => `<div class="ev"><a href="${fmt.esc(i.url || '#')}" target="_blank" rel="noopener" title="${fmt.esc(i.title)}">${fmt.esc(i.title)}</a><div class="m"><span class="mono">${fmt.esc(i._d)}</span><span class="cat">${fmt.esc(i.cat)}</span><span>${fmt.esc(i.source || '')}</span>${(i.code ? [i.code] : String(i.codes || '').split(/[,\s]+/).filter(Boolean)).slice(0, 4).map(c => L.stock(c, L.cname[c] || '', { cls: 'sm' })).join('')}</div></div>`).join('')
        || `<div class="empty">${pick === 'all' ? '沒有這類事件' : pick + ' 沒有這類事件'}</div>`;
      /* ★ 2026-10-27（Andy：事件分類篩選 5 類都是 120 筆、像是沒作用）：
         篩選其實有生效（台股 580／科技 397／總經 188／券商…，下拉選單「全部（N）」就是真筆數），
         但清單只畫最新 120 則，每一類都超過 120 → 畫面上永遠是 120 列，看起來沒變。
         超過上限時在清單底下明講「只列最新 120 則、這一類共 N 則」，並指路用日期縮小範圍。 */
      if (list.length > 120) $('#evList').insertAdjacentHTML('beforeend',
        `<div class="empty" id="evMore" style="padding:10px 16px">這一類共 ${list.length} 則，只列最新 120 則；用上方日期選單縮小範圍可看更早的。</div>`);
      /* 訪客：清單最上面一行小字，寫已用幾次（累計），讓他知道還剩幾次、滿了要註冊 */
      { const T = evTotalT(); if (T && !evTouring()) $('#evList').insertAdjacentHTML('afterbegin',
        `<div class="evquota" id="evQuota" style="margin:8px 16px 4px;font-size:12px;line-height:1.5;color:var(--ink-3)">訪客預覽：已用 ${T.used('events.total').length}／${T.limit('events.total')} 次（累計，不是每日）・免費註冊的會員不受此限</div>`); }
    };
    $$('#evFilters button').forEach(b => b.onclick = () => { $$('#evFilters button').forEach(x => x.classList.toggle('on', x === b)); cat = b.dataset.c; draw(); });
    sel.onchange = () => { pick = sel.value; draw(); };
    draw();
    /* ★ 2026-09-28（Andy：「今日事件 Default 先隱藏，出來的形式如圖片提供。他不會擠壓到整體版面，
       並且點擊背景後可以消失，今日事件內的設定有回到 Default 狀態」）：
       以前是兩套邏輯疊在一起 —— 桌機是 grid 的一欄（`.layout.noside` 收掉、偏好存 `tw.side`），
       820px 以下才是浮層（`.open`），個股頁再加一個 `body.kwide` 把那一欄藏起來。
       現在**所有寬度都是同一種浮層抽屜**：預設關著、按頂欄「事件」才滑出來，
       旁邊一層遮罩（點它就關）、Esc 與 × 也關。抽屜是 position:fixed，開關不會改變主內容寬度，
       所以這裡**不派 resize** —— 以前派 resize 是因為欄寬會變，現在派只會讓每張圖白白重排一次。
       ① 不記偏好：每次重新整理都是關的，`tw.side` 這個舊 key 順手清掉（留著也沒有人讀）。
       ② 每次打開都回到預設：類別「全部」、日期「全部」、捲回頂端 —— Andy 要的是「關掉再開＝重新開始」，
          不是「延續上次看到哪」。 */
    try { localStorage.removeItem('tw.side'); localStorage.removeItem('tw.kwide'); } catch (e) { /* 私密視窗，忽略 */ }
    const side = $('#side'), back = $('#sideBack');
    const resetSide = () => {
      cat = 'all'; pick = 'all';
      $$('#evFilters button').forEach(x => x.classList.toggle('on', x.dataset.c === 'all'));
      draw();
      side.scrollTop = 0;
    };
    const setSide = (open) => {
      open = !!open;
      if (open && !side.classList.contains('open')) { evGate(); resetSide(); }
      side.classList.toggle('open', open);
      side.setAttribute('aria-hidden', open ? 'false' : 'true');
      if (back) back.classList.toggle('on', open);
      $('#evToggle').setAttribute('aria-expanded', open ? 'true' : 'false');
    };
    // 2026-10-04：先畫前 30 則、完整版到了再畫第二次 —— 第二次不准把使用者已經打開的抽屜關掉
    if (side.classList.contains('open')) draw(); else setSide(false);
    /* 別的模組（legal.js 的導覽第④步）要打開抽屜指給使用者看，一律走這一支。
       舊的第二個參數 remember 已經沒有意義（不再記偏好），傳了也不影響。*/
    window.twSetSide = (open) => setSide(open);
    $('#evToggle').onclick = () => setSide(!side.classList.contains('open'));
    $('#evClose').onclick = () => setSide(false);
    if (back) back.onclick = () => setSide(false);
    /* 換頁就收：抽屜裡的個股代號一點就是換到個股頁，抽屜還蓋在右半邊的話，使用者要先關掉才看得到剛點開的頁面。*/
    if (!renderEventsWith._wired) window.addEventListener('hashchange', () => window.twSetSide(false));
    /* 登記進全站「點了才出現的東西」：點抽屜外面（含遮罩）、按 Esc 都收。
       事件鈕自己要排除，不然「按鈕打開 → 同一下被當成點外面」會立刻關掉。*/
    if (!renderEventsWith._wired) dismissable(side, () => window.twSetSide(false), { ignore: ['#evToggle', '#mmEvents', '#moreBtn'],
      isOpen: () => side.classList.contains('open') });
    /* 權限晚到／換身分（登入、登出、管理者改範本）：抽屜關著時重畫一次，已用完的訪客就不會在關著的抽屜裡留著整份清單；手機卡片同理 */
    renderEventsWith._redraw = () => { if (!side.classList.contains('open')) { renderEventsWith._ok = undefined; draw(); } };
    if (!renderEventsWith._wired) ['tw:perm', 'tw:account'].forEach((ev) => window.addEventListener(ev, () => { if (renderEventsWith._redraw) renderEventsWith._redraw(); try { miaEvents(); } catch (e) { /* 不是手機／還沒畫 */ } }));
    renderEventsWith._wired = true;
  }

  // ---------------------------------------------------------------- 公司 Logo（2026-09-26）
  /* Andy 2026-09-26：「名稱旁邊附上公司 Logo，包含查個個股也要附上 Logo」。
     圖檔由管線產出：`data/logos.json`（{代號: 相對路徑}，只列有圖的代號）＋ `data/logos/<代號>.png`。
     這邊的原則是**永遠有東西可看、永遠不報錯**：
       · 沒有 logos.json（管線還沒產、或 404）→ 全部走字母頭像，不丟例外。
       · 該代號沒有圖、或圖載入失敗（onerror）→ 同一格退回字母頭像，不留破圖示。
     字母頭像的字用 CSS `::before { content: attr(data-l) }` 畫，**不是文字節點** ——
     個股頁標題、搜尋列的 textContent 會被別的程式與驗收拿去比對（例如「台積電 2330」），
     多塞一個「台」字進 DOM 會讓那些比對全部錯位。
     底色 8 色刻意避開紅與綠（紅漲綠跌），白字在每一色上的對比都 ≥ 4.5，深淺主題共用同一組。*/
  const LOGO_BG = ['#3558c9', '#5b45c7', '#8a3fb0', '#1b6f99', '#9a5b12', '#4d5b73', '#7a5a3a', '#2f4f8f'];
  let LOGOS = null, _logoP = null;
  const _logoBad = new Set();            // 這一輪載入失敗過的代號：重畫時不再重試，直接給字母頭像
  function logoSrc(code) {
    if (!LOGOS || _logoBad.has(code)) return '';
    const s = LOGOS[code];
    // 只收站內相對路徑（管線產出的就是 data/logos/xxxx.png）；其他形狀一律當作沒有圖
    return (typeof s === 'string' && /^[\w./-]+\.(png|webp|jpg|jpeg|svg)$/i.test(s) && !s.includes('..')) ? s : '';
  }
  function logoLetter(code, name) {
    const s = String(name || '').replace(/[\s*＊\-_.()（）]/g, '');
    const ch = s ? Array.from(s)[0] : String(code || '?').charAt(0);
    return /[a-z]/.test(ch) ? ch.toUpperCase() : ch;
  }
  function logoColor(code) {
    let h = 7;
    for (const ch of String(code || '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return LOGO_BG[h % LOGO_BG.length];
  }
  const logoImg = (src, sz) => `<img src="${fmt.esc(src)}" alt="" loading="lazy" decoding="async" width="${sz}" height="${sz}">`;
  /* size：搜尋列 20、個股頁標題 32。cls 給呼叫端加定位用的 class。*/
  function logoHTML(code, name, size, cls) {
    const c = String(code || ''), sz = size || 20;
    const src = logoSrc(c);
    return `<span class="slogo${src ? ' hasimg' : ''}${cls ? ' ' + cls : ''}" data-logo="${fmt.esc(c)}" data-l="${fmt.esc(logoLetter(c, name || L.cname[c]))}"`
      + ` style="--lg:${logoColor(c)};--lz:${sz}px" aria-hidden="true">${src ? logoImg(src, sz) : ''}</span>`;
  }
  /* logos.json 比畫面晚到時：把已經畫好的字母頭像補上圖（個股頁標題常常比它先畫完）。*/
  function logoUpgrade(root) {
    $$('.slogo[data-logo]:not(.hasimg)', root).forEach(el => {
      const src = logoSrc(el.dataset.logo);
      if (!src) return;
      el.classList.add('hasimg');
      el.insertAdjacentHTML('beforeend', logoImg(src, parseInt(el.style.getPropertyValue('--lz'), 10) || 20));
    });
  }
  function logoMapLoad() {
    if (_logoP) return _logoP;
    /* 不走共用的 load()：它遇到 404 直接 throw、**不讀回應本體**，而這個檔在管線產出之前一定是 404 ——
       本體沒讀完的請求在瀏覽器裡一直掛著（實測 Playwright 等 networkidle 等到逾時，驗收整輪卡死）。
       這裡不管成功失敗都把本體讀完再判斷。版本鍵跟 load() 同一個（meta.generated_at），部署一次換一次。*/
    const ver = (D.meta && D.meta.generated_at) || '';
    _logoP = fetch(`data/logos.json?v=${ver}`, ver ? {} : { cache: 'no-store' })
      .then(async r => {
        const t = await r.text();
        if (!r.ok) return {};
        try { return JSON.parse(t); } catch (e) { return {}; }
      })
      .catch(() => ({}))
      .then(m => {
        LOGOS = (m && typeof m === 'object' && !Array.isArray(m)) ? m : {};
        D.logos = LOGOS;
        logoUpgrade();
        return LOGOS;
      });
    return _logoP;
  }
  /* 圖載入失敗 → 退回字母頭像。error 不冒泡，所以掛在 document 的 capture 階段一次接住全部，
     不必在每一張 <img> 上寫 onerror（也不用 inline 事件屬性）。*/
  document.addEventListener('error', (e) => {
    const t = e.target;
    if (!t || t.tagName !== 'IMG') return;
    const box = t.parentNode;
    if (!box || !box.classList || !box.classList.contains('slogo')) return;
    _logoBad.add(box.dataset.logo);
    box.classList.remove('hasimg');
    t.remove();
  }, true);

  // ---------------------------------------------------------------- 迷你走勢（搜尋下拉／自選頁／手機加入清單共用）
  /* 2026-09-28 起：搜尋下拉每一列名稱旁一張小走勢（Andy：「只要走勢圖就好不用數據因為只是參考」）。
     2026-10-02 v2（DECISIONS #290，Andy：「走勢小圖有點不精確，幫我精確點，並需要有外框或其他繪製輔助走勢圖，
     不然看起來只有一條線很怪」）。v1 不精確的三個根因：
       ① 分時一天只有 6 點（開盤＋5 根 60 分 K），只剩幾個轉折；
       ② 小圖畫「最近一天」，自選展開大圖畫「最近 5 個交易日」—— 期間不同，形狀對不起來；
       ③ sparks.json 只存 64 階形狀、不存價位：每一檔都把自己的最低～最高撐滿整格，0.3% 的波動看起來像暴漲，
          也畫不出基準線、算不出漲跌幅。
     v2（口徑在 compute/sparks.py；2026-10-06 自選展開大圖已拿掉）——
       分時＝最近 5 個交易日、每天 09:00 開盤＋每根 60 分 K 收盤（一天 6 點、共 30 點），最後一點換成正式收盤；
       沒有分時＝最近 60 個交易日收盤。基準虛線＝昨收（日線倒數第二天），方向＝最後一點對昨收（紅漲綠跌）——
       跟列上的「漲跌幅」同一件事、同一個顏色；期間漲跌（訖／起）寫在提示框。
     畫法：淡色底框＋細外框、基準水平虛線、線下半透明面積、最後一點小圓點、日分隔線（夠寬才畫）；
     Y 軸一定包含基準線，而且至少涵蓋基準 ±1.5%（trendRange）—— 小波動不會被撐滿整格。
     滑鼠移上去（.spktip）顯示期間、起訖價、漲跌幅。不加任何抓取：sparks.json 是部署時產出的靜態檔。*/
  let SPARKS = null, _spkP = null;
  const _pxNF = new Intl.NumberFormat('zh-TW', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  const pxFmt = (v) => (v == null || !isFinite(v) ? '—' : _pxNF.format(Math.round(v * 100) / 100));
  // 走勢的口徑在 pipeline/compute/sparks.py（sparks.json 產出端）；前端只負責畫。
  // 2026-10-06 自選展開大圖拿掉（Andy），前端那份 trendSeries 只剩它在用，一起拿掉。
  const TREND_DAYS = 5;
  /* Y 軸範圍：包含資料與基準線；振幅小於基準 3%（±1.5%）時撐到 3% 並置中 —— 不讓 0.3% 的小波動撐滿整格；上下再留 8%。*/
  function trendRange(lo, hi, base) {
    let a = Math.min(lo, base), b = Math.max(hi, base);
    const minSpan = Math.abs(base) * 0.03;
    if (b - a < minSpan) { const c = (a + b) / 2; a = c - minSpan / 2; b = c + minSpan / 2; }
    const pad = (b - a) * 0.08 || Math.abs(base) * 0.01 || 1;
    return [a - pad, b + pad];
  }
  // 期間、起訖、漲跌的文字（小走勢提示框）
  //   per＝畫的是哪一段；se＝起訖價＋期間漲跌（訖／起）；chg＝最後一天對昨收（＝列上的漲跌幅，顏色也看它）
  function trendText(t) {
    const pct = t.base ? (t.last / t.base - 1) * 100 : 0, ppct = t.first ? (t.last / t.first - 1) * 100 : 0;
    const per = t.kind === 'i' ? `最近 ${t.nd || TREND_DAYS} 個交易日・每小時（${t.d0}～${t.d1}）` : `最近 ${t.n} 個交易日收盤（${t.d0}～${t.d1}）`;
    return { per, pct, ppct, se: `起 ${pxFmt(t.first)} → 訖 ${pxFmt(t.last)}（期間 ${fmt.pct(ppct, 2)}）`,
      chg: t.bd ? `${t.d1} ${fmt.pct(pct, 2)}（對昨收 ${t.bd} ${pxFmt(t.base)}）` : `${fmt.pct(pct, 2)}（對期間起點 ${pxFmt(t.base)}）` };
  }
  // sparks.json 的一檔 → 價位序列（v2：[形狀, 最低, 最高, 基準, 起, 訖, 起日, 訖日, 基準日, 每天點數]；v1 只有形狀字串）
  function sparkData(code) {
    const e = SPARKS && SPARKS.s && SPARKS.s[code];
    if (!e) return null;
    const abc = SPARKS.abc || '', top = Math.max(1, abc.length - 1);
    const s = Array.isArray(e) ? e[0] : e;
    if (typeof s !== 'string' || s.length < 4) return null;
    const lv = Array.from(s.slice(2)).map(ch => Math.max(0, abc.indexOf(ch)));
    if (!Array.isArray(e)) {   // v1 舊檔（部署前的本機資料）：只有形狀，沒有價位 → 用階數當價位、基準取第一點
      return { kind: s[0], dir: s[1], v: lv, lo: 0, hi: top, base: lv[0], first: lv[0], last: lv[lv.length - 1], d0: '', d1: '', bd: '', per: [], v1: true };
    }
    const lo = +e[1], hi = +e[2];
    const v = lv.map(l => lo + l / top * (hi - lo));
    v[0] = +e[4]; v[v.length - 1] = +e[5];
    return { kind: s[0], dir: s[1], v, lo, hi, base: +e[3], first: +e[4], last: +e[5], d0: e[6] || '', d1: e[7] || '', bd: e[8] || '',
      per: String(e[9] || '').split('').map(Number).filter(n => n > 0) };
  }
  /* 畫一張小走勢。opt.w／opt.h＝實際像素（viewBox 跟像素 1:1，圓點不會被拉成橢圓）。*/
  function sparkSVG(code, opt) {
    const d = sparkData(code);
    if (!d || d.v.length < 2) return '';
    const W = Math.round((opt && opt.w) || 48), H = Math.round((opt && opt.h) || 18);
    const n = d.v.length, P = 2.5, R = W >= 64 ? 2.2 : 1.8;
    const [y0, y1] = d.v1 ? [d.lo - 1, d.hi + 1] : trendRange(d.lo, d.hi, d.base);
    const X = (i) => P + i / (n - 1) * (W - 2 * P - R);
    const Y = (v) => H - 1.5 - (v - y0) / (y1 - y0) * (H - 3);
    const xy = d.v.map((v, i) => [X(i), Y(v)]);
    const pts = xy.map(p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
    const yb = Y(d.base), [xl, yl] = xy[n - 1];
    const cls = d.dir === '+' ? 'up' : d.dir === '-' ? 'down' : 'flat';
    let dv = '';
    if (d.kind === 'i' && d.per.length > 1 && W >= 64) {   // 日分隔線：只在夠寬的格子畫（48px 塞 5 條會變成柵欄）
      let k = 0;
      d.per.slice(0, -1).forEach(c => { k += c; const x = ((X(k - 1) + X(k)) / 2).toFixed(1); dv += `<line class="dv" x1="${x}" x2="${x}" y1="1.5" y2="${H - 1.5}"/>`; });
    }
    const t = d.v1 ? null : trendText({ kind: d.kind, nd: d.per.length, n, d0: d.d0, d1: d.d1, bd: d.bd, base: d.base, first: d.first, last: d.last });
    const lab = t ? `${t.per}　${t.se}　${t.chg}` : (d.kind === 'i' ? '最近的分時走勢' : '最近的收盤走勢');
    const tip = t ? ` data-tip="${fmt.esc([t.per, t.se, t.chg].join('\n'))}"` : '';
    return `<svg class="spk ${cls}" data-k="${d.kind}" data-n="${n}" data-base="${d.base}" data-last="${d.last}" data-first="${d.first}"`
      + ` data-ymin="${y0}" data-ymax="${y1}" data-yb="${yb.toFixed(2)}"${tip} viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${fmt.esc(lab)}">`
      + `<rect class="fr" x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="2.5"/>${dv}`
      + `<polygon class="ar" points="${X(0).toFixed(1)},${H - 1} ${pts} ${xl.toFixed(1)},${H - 1}"/>`
      + `<line class="bl" x1="1" x2="${W - 1}" y1="${yb.toFixed(1)}" y2="${yb.toFixed(1)}"/>`
      + `<polyline points="${pts}"/><circle class="dot" cx="${xl.toFixed(1)}" cy="${yl.toFixed(1)}" r="${R}"/></svg>`;
  }
  // 佔位格（.spkw）帶自己的尺寸：sparks.json 晚到時補畫，用同一個大小
  function sparkUpgrade(root) {
    $$('.spkw[data-spk]:empty', root).forEach(el => {
      el.innerHTML = sparkSVG(el.dataset.spk, el.dataset.w ? { w: +el.dataset.w, h: +el.dataset.h } : null);
    });
  }
  function sparkLoad() {
    if (_spkP) return _spkP;
    // 跟 logoMapLoad 同一個理由不走共用 load()：404 時也要把本體讀完（不然 networkidle 會一直等）
    // ★ 2026-10-06：版本鍵等「網路版 meta」（同 load()）。D.meta 可能還是上次存的那份（IndexedDB 存檔先到），
    //   拿它的 generated_at 去抓會撞到瀏覽器手上那天的舊 sparks.json，而 _spkP 只抓一次 —— 小走勢就停在上次開站那天。
    _spkP = Promise.resolve(_metaNet || D.meta).catch(() => D.meta).then((m) => {
      const ver = ((m || D.meta) && (m || D.meta).generated_at) || '';
      return fetch(`data/sparks.json?v=${ver}`, ver ? {} : { cache: 'no-store' });
    })
      .then(async r => { const t = await r.text(); if (!r.ok) return null; try { return JSON.parse(t); } catch (e) { return null; } })
      .catch(() => null)
      .then(d => { SPARKS = d && d.s ? d : { s: {}, abc: '' }; sparkUpgrade(); return SPARKS; });
    return _spkP;
  }
  /* 提示框：全站一個 .spktip，滑到任何一張 svg.spk[data-tip] 就顯示（搜尋下拉、自選頁、手機抽屜共用）。
     不用 SVG <title>：瀏覽器原生提示要停一秒才出來、字很小、深淺主題也不跟著換。*/
  let _spkTip = null;
  document.addEventListener('pointerover', (e) => {
    const s = e.target && e.target.closest ? e.target.closest('svg.spk[data-tip]') : null;
    if (!s) { if (_spkTip && !_spkTip.hidden && !(e.target.closest && e.target.closest('.spktip'))) _spkTip.hidden = true; return; }
    if (e.pointerType === 'touch') return;
    if (!_spkTip) { _spkTip = document.createElement('div'); _spkTip.className = 'spktip'; _spkTip.setAttribute('role', 'tooltip'); document.body.appendChild(_spkTip); }
    const [a, b, c] = String(s.dataset.tip).split('\n');
    const cls = s.classList.contains('up') ? 'up' : s.classList.contains('down') ? 'down' : 'flat';
    const hint = s.closest('[data-tiphint]');
    _spkTip.innerHTML = `<div class="p">${fmt.esc(a)}</div><div>${fmt.esc(b || '')}</div><div class="${cls}">${fmt.esc(c || '')}</div>`
      + (hint ? `<div class="h">${fmt.esc(hint.dataset.tiphint)}</div>` : '');
    _spkTip.hidden = false;
    const r = s.getBoundingClientRect(), tw = _spkTip.offsetWidth, th = _spkTip.offsetHeight;
    const left = Math.max(6, Math.min(innerWidth - tw - 6, r.left + r.width / 2 - tw / 2));
    const top = r.bottom + 6 + th > innerHeight ? r.top - th - 6 : r.bottom + 6;
    _spkTip.style.left = left + 'px'; _spkTip.style.top = Math.max(6, top) + 'px';
  });
  document.addEventListener('scroll', () => { if (_spkTip) _spkTip.hidden = true; }, true);

  // ---------------------------------------------------------------- 近期搜尋紀錄
  /* 「從搜尋結果點進個股、或直接開 #stock/<code>」都算一筆 —— 所以記錄點放在路由（route），不放在搜尋框。
     只存代號（名稱每次從全市場索引查，改名也跟得上）。localStorage 不能用（無痕、被封鎖）時退回這一輪的記憶體。*/
  const RECENT_KEY = 'tw.search.recent', RECENT_MAX = 8;
  let _recentMem = [];
  const recentOk = (a) => (Array.isArray(a) ? a : []).filter(c => typeof c === 'string' && /^[0-9A-Z]{4,6}$/.test(c)).slice(0, RECENT_MAX);
  function recentGet() {
    try {
      const raw = localStorage.getItem(RECENT_KEY);
      if (raw !== null) return recentOk(JSON.parse(raw));
    } catch (e) { /* 讀不到就用記憶體那份 */ }
    return _recentMem.slice();
  }
  function recentSet(a) {
    _recentMem = recentOk(a);
    try { localStorage.setItem(RECENT_KEY, JSON.stringify(_recentMem)); } catch (e) { /* 寫不進去就只留在記憶體 */ }
  }
  function recentPush(code) {
    if (!code) return;
    const a = recentGet().filter(c => c !== code);
    a.unshift(code);
    recentSet(a);
  }

  // ---------------------------------------------------------------- 搜尋
  /* 2026-09-26（Andy：「搜尋功能需要添近期搜尋紀錄、熱門股票」）：
     聚焦但還沒打字 → 下拉顯示「近期搜尋」＋「熱門股票」；打字 → 照舊比對代號／簡稱。
     熱門的口徑選「最近一個交易日成交值前 10（普通股）」，不混漲跌幅：
       成交值＝錢實際在哪裡，跟這個網站「錢往哪裡跑」的主軸同一件事；
       把漲跌幅加權進來會讓小型股漲停擠進前 10，那是「漲最多」不是「最熱」，而且權重怎麼配說不清楚。
     ETF（00 開頭）與權證／特別股（不是 4 碼數字）排除 —— 使用者要找的是公司。
     手機（mobile3.js）用的是同一顆 #q 與同一個 #sugg，所以這裡改一次兩邊都有。*/
  async function initSearch() {
    const idx = {};
    (L.all || []).forEach(c => { idx[c.code] = c.name || c.code; });
    if (!Object.keys(idx).length) {           // 索引還沒產出時的退路
      const cands = await load('candidates'); const gd = await load('groups_detail');
      (cands || []).forEach(c => { idx[c.code] = c.name; });
      Object.values(gd || {}).forEach(g => (g.members || []).forEach(m => { if (!idx[m.code]) idx[m.code] = m.name; }));
    }
    const list = Object.entries(idx);
    const q = $('#q'), sg = $('#sugg');
    if (!q || !sg) return;
    q.setAttribute('role', 'combobox'); q.setAttribute('aria-controls', 'sugg');
    q.setAttribute('aria-expanded', 'false'); q.setAttribute('aria-autocomplete', 'list');
    sg.setAttribute('role', 'listbox'); sg.setAttribute('aria-label', '搜尋建議');
    let hot = null;
    const hotList = () => {
      if (hot) return hot;
      hot = (L.all || []).filter(s => /^[1-9]\d{3}$/.test(String(s.code)) && +s.turnover > 0)
        .sort((a, b) => b.turnover - a.turnover).slice(0, 10);
      return hot;
    };
    let act = -1, nid = 0;
    const rows = () => $$('[data-c], [data-art]', sg);
    const isOpen = () => sg.style.display !== 'none' && sg.style.display !== '';
    const row = (code, name, right, del) => {
      const n = name || L.cname[code] || '';
      return `<div class="sgrow" role="option" aria-selected="false" id="sgo${++nid}" data-c="${fmt.esc(code)}">${logoHTML(code, n, 20)}`
        + `<span class="code">${fmt.esc(code)}</span><span class="nm">${fmt.esc(n)}</span>${freqBadge(code)}`
        + `<span class="spkw" data-spk="${fmt.esc(code)}">${sparkSVG(code)}</span>${right || ''}`
        + starBtn(code, n)
        + (del ? `<button type="button" class="sgdel" data-del="${fmt.esc(code)}" aria-label="從近期搜尋移除 ${fmt.esc(n)}" title="從近期搜尋移除">×</button>` : '')
        + '</div>';
    };
    /* 2026-10-07（Andy：「搜尋這邊每檔股票都要出現星星符號，點擊可以馬上加入」）：每一列在 × 左邊放 ☆／★。
       ☆＝加入「目前作用中的自選分頁」，★＝已在任何一頁自選（點了從所有頁移除，跟個股頁 ☆ 的語意一致：實心＝在自選裡）。
       不關下拉、不跳頁；超過方案上限由 TwWatch.add 自己跳升級卡片（同一張卡，不另做）。*/
    const W = () => window.TwWatch;
    const starBtn = (code, n) => {
      if (!W()) return '';
      const on = W().codes().includes(String(code).toUpperCase());   // 10-19：★＝在「上方選中的那一頁」裡（不是任何一頁）
      return `<button type="button" class="sgstar${on ? ' on' : ''}" data-star="${fmt.esc(code)}" aria-pressed="${on}" aria-label="${on ? '從自選移除' : '加入自選'} ${fmt.esc(n)}" title="${on ? '已在自選（點一下移除）' : '加入自選'}">${on ? '★' : '☆'}</button>`;
    };
    const sgNote = (m) => {
      let e = sg.querySelector('#sgNote');
      if (!e) { e = document.createElement('div'); e.id = 'sgNote'; e.className = 'sgnote'; e.setAttribute('role', 'status'); }
      const tb = sg.querySelector('#sgTabs'); if (tb) tb.after(e); else sg.prepend(e); e.textContent = m; clearTimeout(sgNote.t); sgNote.t = setTimeout(() => { if (e.isConnected) e.remove(); }, 2600);
    };
    const toggleStar = (b) => {
      const w = W(); if (!w) return;
      const c = b.dataset.star, t = w.curTab(), inCur = () => w.codes().includes(String(c).toUpperCase());
      if (inCur()) { w.remove(c, t.id); sgNote('已從〈' + t.name + '〉移除 ' + c); }
      else if (w.add(c)) sgNote('已加入〈' + t.name + '〉');
      else return;                                  // 被上限擋住：TwWatch 已跳卡片
      const on = inCur();
      sg.querySelectorAll('.sgstar').forEach(x => {
        if (x.dataset.star !== c) return;
        x.classList.toggle('on', on); x.textContent = on ? '★' : '☆'; x.setAttribute('aria-pressed', String(on));
        x.title = on ? '已在自選（點一下移除）' : '加入自選';
      });
    };
    const grp = (code) => `<span class="g">${fmt.esc(L.gname[L.cgroup[code]] || '')}</span>`;
    /* 2026-10-19 Andy：「上方應該要顯示可以選擇加入的自選分頁」→ 下拉最上方固定一列「加入到：自選1 自選2 …」，
       點哪一頁＝之後按 ☆ 就加進那一頁（TwWatch.setCur，自選清單頁的作用分頁也跟著換）；★ 表示在選中的那一頁裡。 */
    const tabBar = () => {
      const w = W(); if (!w || !w.tabs) return '';
      const cur = w.cur();
      return '<div class="sgtabs" id="sgTabs" role="group" aria-label="☆ 加入到哪一頁自選"><span class="sgtl">加入到</span>'
        + w.tabs().map(t => `<button type="button" class="sgtab${t.id === cur ? ' on' : ''}" data-wtab="${fmt.esc(t.id)}" aria-pressed="${t.id === cur}" title="之後按 ☆ 會加進〈${fmt.esc(t.name)}〉">${fmt.esc(t.name)}<small>${t.codes.length}</small></button>`).join('')
        + '</div>';
    };
    const open = (html, mode) => {
      if (html) html = tabBar() + html;
      sg.innerHTML = html; sg.dataset.mode = mode; act = -1;
      q.removeAttribute('aria-activedescendant');
      sg.style.display = html ? 'block' : 'none';
      q.setAttribute('aria-expanded', html ? 'true' : 'false');
      if (html) { logoMapLoad(); sparkLoad(); }
    };
    const close = () => { sg.style.display = 'none'; act = -1; q.setAttribute('aria-expanded', 'false'); q.removeAttribute('aria-activedescendant'); };
    const panel = () => {
      const rec = recentGet().filter(c => idx[c] || L.cname[c]);
      let h = `<div class="sghd"><span>近期搜尋</span>`
        + (rec.length ? `<button type="button" class="sgclr" id="sgClr" title="清除全部近期搜尋">清除</button>` : '') + '</div>';
      h += rec.length ? rec.map(c => row(c, idx[c] || L.cname[c], grp(c), true)).join('')
        : '<p class="sgempty" id="sgEmpty">尚無搜尋紀錄</p>';
      const hs = hotList();
      if (hs.length) {
        const dd = (D.meta && D.meta.data_date) || '';
        h += `<div class="sghd" id="sgHotHd"><span>熱門股票</span><small title="最近一個交易日成交值最大的 10 檔普通股（不含 ETF、權證）">成交值前 10${dd ? ' · ' + fmt.esc(String(dd).slice(5)) : ''}</small></div>`
          + hs.map(s => row(s.code, s.name, `<span class="tv">${fmt.yi(s.turnover)}</span><span class="chg ${fmt.cls(s.chg_pct)}">${fmt.pct(s.chg_pct, 2)}</span>`)).join('');
      }
      open(h, 'panel');
    };
    /* ★ 2026-10-16（Andy：「精選文章其他分頁有的功能 他也要有」）：打字時也比對精選文章的標題，排在股票後面一段「精選文章」（最多 5 篇）。
       清單第一次聚焦才讀（TwArticles.searchList，articles/index.json 已有快取）；讀回來時框裡還有字（下拉開著、或游標還在框裡 —— 股票一筆都沒中時下拉是收著的）就重比一次。
       點文章列＝進 #article/<id>，不吃「搜尋股票」的每日次數（那一項的單位是「從搜尋進一檔個股」）—— 文章本身的次數由 art.read 管。 */
    let arts = null, artsAsked = false;
    const loadArts = () => {
      if (artsAsked || !window.TwArticles || !window.TwArticles.searchList) return;
      artsAsked = true;
      window.TwArticles.searchList().then((a) => { arts = Array.isArray(a) ? a : []; if (q.value.trim() && (isOpen() || document.activeElement === q)) search(); }).catch(() => { artsAsked = false; });
    };
    const artRow = (a) => `<div class="sgrow sgart" role="option" aria-selected="false" id="sgo${++nid}" data-art="${fmt.esc(a.id)}" data-cat="${fmt.esc(a.cat || '')}" title="${fmt.esc(a.title)}">`
      + `<span class="code">${window.TwArticles && window.TwArticles.icon ? window.TwArticles.icon(a.cat, 14) : ''}</span><span class="nm">${fmt.esc(a.title)}</span>`
      + `<span class="g">${fmt.esc(a.catName || '')}</span><span class="tv">${fmt.esc(String(a.date || '').slice(5))}</span></div>`;
    const search = () => {
      const v = q.value.trim().toLowerCase();
      if (!v) { panel(); return; }
      loadArts();
      const hits = list.filter(([c, n]) => c.startsWith(v) || (n || '').toLowerCase().includes(v)).slice(0, 12);
      const ah = (arts || []).filter((a) => a.title.toLowerCase().includes(v)).slice(0, 5);
      open(hits.map(([c, n]) => row(c, n, grp(c))).join('')
        + (ah.length ? `<div class="sghd" id="sgArtHd"><span>精選文章</span><small>標題符合「${fmt.esc(q.value.trim())}」</small></div>` + ah.map(artRow).join('') : ''), 'hits');
    };
    const goArt = (id) => { close(); q.value = ''; q.blur(); const h = '#article/' + encodeURIComponent(id); if (location.hash !== h) location.hash = h; };
    const setAct = (i) => {
      const r = rows();
      if (!r.length) { act = -1; return; }
      act = (i + r.length) % r.length;
      r.forEach((x, j) => { const on = j === act; x.classList.toggle('on', on); x.setAttribute('aria-selected', on ? 'true' : 'false'); });
      q.setAttribute('aria-activedescendant', r[act].id);
      r[act].scrollIntoView({ block: 'nearest' });
    };
    /* ★ 2026-10-12 Andy 註冊會員權限表第 16 點：「搜尋功能限制10次」→ 從搜尋結果進一檔個股＝用一次（TwQuota.use('search')）；
       用完：不進、不跳視窗，搜尋框反灰＋旁邊小字由 quota.js 畫（features.js search）。*/
    const go = (code) => { if (window.TwQuota && window.TwQuota.use && !window.TwQuota.use('search', q)) { close(); q.blur(); return; } close(); q.value = ''; q.blur(); goStock(code); };
    /* 2026-10-12：今天搜尋次數用完 → 框是反灰 readOnly 的，點進去也不展開建議清單（不然清單照樣跳出來、點了卻不進，像壞掉） */
    const spent = () => !!(window.TwQuota && window.TwQuota.out && window.TwQuota.out('search'));
    q.addEventListener('input', search);
    q.addEventListener('focus', () => { if (spent()) { q.blur(); return; } loadArts(); if (!isOpen()) search(); });
    q.addEventListener('click', () => { if (spent()) return; if (!isOpen()) search(); });   // Esc 關掉之後再點一下框（焦點沒離開，focus 不會再觸發）
    q.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (!isOpen()) { search(); setAct(e.key === 'ArrowUp' ? -1 : 0); return; }
        setAct(act < 0 ? (e.key === 'ArrowDown' ? 0 : -1) : act + (e.key === 'ArrowDown' ? 1 : -1));
        return;
      }
      if (e.key === 'Escape') { if (isOpen()) { e.preventDefault(); close(); } return; }
      if (e.key !== 'Enter') return;
      const r = rows();
      if (isOpen() && act >= 0 && r[act]) { e.preventDefault(); if (r[act].dataset.art) goArt(r[act].dataset.art); else go(r[act].dataset.c); return; }
      const v = q.value.trim();
      if (!v) return;
      const hit = list.find(([c]) => c === v) || list.find(([c, n]) => (n || '') === v);
      if (hit) { go(hit[0]); return; }
      if (isOpen() && sg.dataset.mode === 'hits' && r[0]) { if (r[0].dataset.art) goArt(r[0].dataset.art); else go(r[0].dataset.c); }   // 沒有完全符合就進第一筆建議（只有文章符合時＝第一篇文章）
    });
    // 按在清單上不要讓輸入框失焦：鍵盤還要能接著上下選
    sg.addEventListener('mousedown', e => { e.preventDefault(); });
    sg.addEventListener('click', e => {
      const del = e.target.closest('.sgdel');
      if (del) {
        /* stopPropagation：重畫之後被點的 × 已經不在 DOM 裡，下面那支「點 .search 外面就關」會把它當成點外面 */
        e.stopPropagation();
        recentSet(recentGet().filter(c => c !== del.dataset.del));
        panel(); q.focus();
        return;
      }
      const wt = e.target.closest('[data-wtab]');
      if (wt) {
        e.stopPropagation();
        const w = W(); if (w) w.setCur(wt.dataset.wtab);
        if (sg.dataset.mode === 'hits') search(); else panel();
        q.focus(); return;
      }
      const st = e.target.closest('.sgstar');
      if (st) { e.stopPropagation(); toggleStar(st); q.focus(); return; }   // 不觸發整列的跳個股頁、不關下拉
      if (e.target.closest('#sgClr')) { e.stopPropagation(); recentSet([]); panel(); q.focus(); return; }
      const ar = e.target.closest('[data-art]');
      if (ar) { goArt(ar.dataset.art); return; }
      const r = e.target.closest('[data-c]');
      if (r) go(r.dataset.c);
    });
    /* 手機（mobile3.js）的「⌕」鈕在 .search 外面：它的 onclick 先把焦點放進框（→ 下拉打開），
       同一個 click 冒泡到 document 又會被當成「點外面」關掉 —— 所以那顆鈕也算裡面。*/
    const INSIDE = '.search, #mSearchBtn';
    window.addEventListener('hashchange', close);     // 換頁（例如點了圖上的股票）下拉就收，不留在新頁面上
    document.addEventListener('click', e => { if (!e.target.closest(INSIDE)) close(); });
    // 2026-09-24：建議清單也吃 Esc（外面點一下本來就會關）
    dismissable(sg, close, { ignore: ['.search', '#mSearchBtn'],
      isOpen: () => sg.style.display !== 'none' && sg.getClientRects().length > 0 });
  }

  /* 資料新鮮度（Andy：「我今天盤後才看到，等到隔天才買」「不知道到底更新了沒」）：
     把「更新到哪一天、落後多少、哪些來源沒回資料、上次跑是什麼時候」直接攤在頁面頂端。
     以前只有「3 天沒更新」才會跳提示，而且來源失敗完全看不出來（errors 一直是空陣列）。*/
  /* 網頁版號（Andy 2026-09-16：「每次說有更新，但打開來跟原本一樣」）。
     來源是 <meta name="tw:build">，部署前由 scripts/stamp_assets.py 填成
     「commit 前 7 碼|建置時間」。這一支刻意跟資料日期分開講 ——
     「網頁換版了沒」跟「資料更新到哪一天」是兩件事，以前混在一起所以永遠講不清。*/
  function buildInfo() {
    const m = document.querySelector('meta[name="tw:build"]');
    const raw = (m && m.getAttribute('content') || '').trim();
    const [ver, at] = raw.split('|');
    const c = document.querySelector('meta[name="tw:commit"]');
    return { ver: (ver || 'dev').trim(), at: (at || '').trim(),
             sha: ((c && c.getAttribute('content')) || '').trim(), raw };
  }

  /* 版號改成「西元日期＋今天第幾版」（Andy 2026-09-18：「版號用西元＋日期，
     以及第幾次改動命名」）。之前寫 commit 前 7 碼 —— 對得上 GitHub，
     但人看不出這是今天第幾版，也看不出兩個版本誰新誰舊（sha 是亂碼、沒有順序）。
     commit 短碼沒有丟掉，移到 tooltip 與連結上，要對照 GitHub 時還在。*/
  function renderBuild() {
    const b = buildInfo();
    const el = $('#buildver');
    if (!el) return b;
    /* ★ 2026-09-24（Andy：版號「只留文字 不用時間」）：畫面上拿掉「· 11:16」，只留「v 日期 第 N 版」。
       ⚠⚠ **建置時間沒有刪，搬進 title 的第一行**。理由：「第 N 版」這個數字已經證實不準
       （2026-09-23 推算成第 14 版、他畫面上是第 7 版），**建置時間是唯一能確認「網站換版了沒」的依據**
       —— 每次部署都是請他比對這個時間。所以它放在滑鼠一停上去第一眼就看得到的位置。*/
    /* ★ 2026-09-24 晚（Andy：「版號增加進版時間」）：畫面上改回「v 日期 第 N 版 · HH:MM」，建置時間放回來。 */
    // 畫面上用短寫「v MM-DD 第N版 · HH:MM」（年份省略，完整版號在提示裡）—— 長版在 1280 會把分頁列擠出去、手機會撐出橫向捲軸
    const vm = b.ver.match(/^\d{4}-(\d{2})-(\d{2})\s*(.*)$/);
    const short = vm ? `${vm[1]}-${vm[2]}${vm[3] ? ' ' + vm[3].replace(/\s+/g, '') : ''}` : b.ver;
    // ★ 2026-10-09（Andy：「拿掉時間」）：畫面上又拿掉「· HH:MM」，只留「v MM-DD 第N版」；建置時間照舊在滑鼠提示第一行（確認換版的依據）
    el.textContent = `v ${short}`;
    const isCommit = /^[0-9a-f]{7,40}$/.test(b.sha);
    el.title = (b.at ? `更新時間 ${b.at}（台北）\n` : '')
      + (b.ver === 'dev' ? '開發版'
                 : `這個網頁的版本：${b.ver}`)
      + (isCommit ? `\n版本代碼 ${b.sha.slice(0, 7)}` : '');
    // ★ 2026-09-24 Andy：原始碼不能公開 —— 徽章不再連到 GitHub（以前點下去會開 commit 頁）。
    return b;
  }

  function renderFreshness(meta) {
    const pad = (n) => String(n).padStart(2, '0');
    const tpe = (iso) => { if (!iso) return null; const d = new Date(iso);
      const t = new Date(d.getTime() + 8 * 3600e3);    // 轉台北時間
      return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())} ${pad(t.getUTCHours())}:${pad(t.getUTCMinutes())}`; };
    const D_ = meta.data_date || '';
    // ★ 2026-09-24 晚：標題下那行改顯示版號（#buildver），資料日期改寫在它的滑鼠提示第一行，不再覆寫文字。

    const bits = [];
    let level = '';                                     // '' 正常 / 'warn' / 'bad'
    // 1) 資料湖已經有更新的一天，但前端沒採用 → 那天的上市資料沒到齊
    if (meta.price_ahead_of_payload && meta.price_latest) {
      bits.push(`<b>${fmt.esc(String(meta.price_latest))}</b> 上市資料未到齊，仍顯示 <b>${fmt.esc(D_)}</b>`);
      level = 'warn';
    }
    // 2) 多久沒更新
    const gen = meta.generated_at ? new Date(meta.generated_at) : null;
    if (gen) {
      const hrs = (Date.now() - gen.getTime()) / 3600e3;
      if (hrs > 72) { bits.push(`已 <b>${Math.floor(hrs / 24)} 天</b>未更新`); level = 'bad'; }
      else if (hrs > 30) { bits.push(`上次更新是 ${Math.floor(hrs)} 小時前`); level = level || 'warn'; }
    }
    // 2b) 今天的價量是 mis 補的暫定值嗎
    //     開高低收是準的（三個來源對過一字不差），但成交量是盤中口徑、不含盤後定價交易，
    //     逐檔少 0.5%～15%。跟成交值有關的東西（資金流向、成交值排名）今天要打折看。
    const prov = meta.provisional || {};
    if (prov.is_provisional) {
      bits.push(`<b>${fmt.esc(D_)}</b> 的價量是收盤即時報價補的<b>暫定值</b>：`
        + `開高低收準確，<b>成交量與成交值偏低</b>（不含盤後定價交易），正式資料公布後自動覆蓋`);
      level = level || 'warn';
    }
    // 3) 哪些來源沒回資料
    const empt = meta.last_run_empty || [], errs = meta.last_run_errors || [];
    /* 2026-09-28（Andy：讀者不需要知道資料集名稱）：只講「幾項沒更新」，不列 twse.price_daily 這類內部代號 */
    if (errs.length) { bits.push(`部分資料更新失敗（<b>${errs.length}</b> 項）`); level = 'bad'; }
    if (empt.length) { bits.push(`部分資料這一輪沒有更新（<b>${empt.length}</b> 項）`); level = level || 'warn'; }
    /* 2026-11-06（稽核）：永久缺口只列出來，不亮燈 —— 超過來源保存期、補不回來，不是「這一輪壞掉」。 */
    const gaps = meta.gaps || [];
    if (gaps.length) bits.push(`盤中快照有 <b>${gaps.length}</b> 個交易日<b>永久缺口</b>（${gaps.map(g => fmt.esc(String(g.date))).join('、')}），來源已過期、無法補回`);
    /* 2026-11-06：缺口已用替代來源（Yahoo 5 分 K）補回的日子，講清楚口徑不同；不亮燈。 */
    const rb = meta.tape_rebuilt || [];
    if (rb.length) bits.push(`盤中快照 <b>${rb.map(g => fmt.esc(String(g.date))).join('、')}</b> 原始資料已過期，改用<b>替代來源重建</b>（價格逐格近似、成交量依證交所日量還原，與其他日子口徑略有不同）`);
    /* 2026-11-06（稽核 B）：來源連續失敗 ≥2 天才講（單日回空可能是端點偶發）。只講幾項、連續幾天，不列內部代號（2026-09-28 規則）。 */
    const sfail = meta.source_failing || [];
    if (sfail.length) {
      const maxd = Math.max(...sfail.map(x => Number(x.days) || 0));
      const lastOk = sfail.map(x => x.last_ok_date).filter(Boolean).sort()[0];
      bits.push(`部分來源已<b>連續 ${maxd} 天</b>沒有取得資料（${sfail.length} 項）${lastOk ? `，最後一次取得資料是 <b>${fmt.esc(String(lastOk))}</b>` : ''}`);
      level = level || 'warn';
    }
    /* 2026-10-20（Andy：「確保數據每天都有更新」）資料新鮮度把關：管線每輪檢查法人／融資券／期貨籌碼，
       最新交易日缺資料或筆數不到近期中位數 8 成就列在這裡（徽章提示會寫出是哪幾項過期）。 */
    const stale = meta.freshness_warn || [];
    if (stale.length) { bits.push(`以下資料<b>過期或不完整</b>：${stale.map(x => fmt.esc(String(x))).join('、')}`); level = level || 'warn'; }
    if (meta.demo) { bits.push('這是示範資料，不是真實行情'); level = 'bad'; }
    /* 2026-11-06 每週官方開放檢查（pipeline/open_watch.py）：證交所／櫃買 OpenAPI 或 FinMind 一旦出現融資維持率／追繳／處分資料就提示可以接上。
       這不是錯誤，不改燈號等級。 */
    const oo = meta.official_open || {};
    if (oo.open && oo.msg) bits.push(fmt.esc(String(oo.msg)));

    const tail = [];
    // 盤後第一輪（台北 15:30）只抓價量，法人／融資券要傍晚才出。
    // 講清楚是「還沒到」而不是「掛了」，否則每天下午都會被誤會。
    if (meta.last_run_phase === 'price') tail.push('目前只更新價量（法人、融資券傍晚更新）');
    if (meta.last_run_at) tail.push(`上次更新資料 ${tpe(meta.last_run_at)}`);
    // 網頁版號也寫進來：手機上頂部那顆徽章是藏起來的，這一行是手機唯一看得到版本的地方
    const bd = renderBuild();
    tail.push(`網頁版本 ${fmt.esc(bd.ver)}${bd.at ? '（' + fmt.esc(bd.at) + ' 建置）' : ''}`);
    /* ★ 2026-09-23：Andy「上面黃底那串說明刪掉」。
       以前這段把資料狀態畫成頁面最上方的常駐橫幅，佔三行。現在改成：
       **文字照算、但不畫在版面上**，整串掛到左上「YYYY-MM-DD 盤後」那顆的滑鼠提示裡。
       為什麼不是整段刪掉：那串字是唯一講得出「今天的數字為什麼長這樣」的地方
       （暫定值、哪個來源沒回、這輪只更新價量…）。刪掉版面是他要的，刪掉資訊不是。
       `#banner` 保留但恆為 hidden，之後若要把「壞掉」等級放回畫面，改這裡一個判斷即可。 */
    const plain = (html) => String(html).replace(/<[^>]*>/g, '');
    const lines = [`資料更新到 ${D_} 盤後`];
    if (!bits.length) lines.push('所有資料都已更新。');
    else bits.forEach(x => lines.push('· ' + plain(x)));
    if (tail.length) lines.push(tail.map(plain).join('、') + '（台北時間）');
    const asof = $('#asof');
    if (asof) { asof.dataset.fresh = lines.join('\n'); asof.title = lines.join('\n') + (asof.dataset.live ? '\n\n' + asof.dataset.live : ''); }
    const bv = $('#buildver'); if (bv) bv.title = '';   // 提示統一掛在 #asof（整行），免得兩層 title 互相蓋
    const b = $('#banner');
    if (b) { b.hidden = true; b.className = 'banner'; b.innerHTML = ''; }
  }

  // ---------------------------------------------------------------- 啟動
  async function boot() {
    if (typeof echarts === 'undefined' || typeof LightweightCharts === 'undefined') { $('#banner').textContent = '圖表函式庫載入失敗（vendor/ 目錄缺檔），請重新整理。'; $('#banner').classList.add('on'); }
    // 版號先畫：meta.json 抓失敗時橫幅不會跑，但「網頁是哪一版」這件事還是要看得到
    renderBuild();
    // 主題：<head> 的那段小 script 已經把 data-theme 設好（避免閃一下），這裡只補色票與按鈕
    applyTheme(theme(), false);
    // 分頁切到背景就停播放：省 CPU，也避免回來時一次補跑幾十幀
    document.addEventListener('visibilitychange', () => { if (document.hidden) stopAllPlay(); });
    const tb = document.getElementById('themeBtn');
    if (tb) tb.onclick = () => setThemeManual(theme() === 'light' ? 'dark' : 'light');
    initThemeAuto();            // 00:00／05:00 自動換明暗（DECISIONS #360）
    initMore();                 // 手機頂欄的「⋯ 更多工具」（G1／G9）
    initSwipeHints();           // 橫向可捲容器的「← 左右滑 →」提示（G6）
    fillDisc();                 // 標題列右側那一行免責小字（2026-10-06）
    const meta = await load('meta');
    if (meta) { renderFreshness(meta); }
    window.App = { prevTvOf, tvPattern, tvOpen, tvCalc, tvSignals, tvRenderSig, chainLabel, freqBadge, srcInfo, sankeyRankDraw, rotPopMembers, msDD, load, chart, howHTML, fmt, tip, axisStyle, NUM_FONT, CH, PALETTE, chgColor, heatColor, treeSkin, hexA,
      HL: { overlay: hlOverlay, themes: hlThemes, reg: hlReg, live: hlLive, use: hlUse, state: hlState, data: HL }, hmBin, hmColor, hmItem, hmSeries, hmLegend, hmRelabel, hmTip, hmTipOpt, hmLS, hmLSset, HM_KIND, upDown, empty, charts, goStock, hmGo, D, L, wheelZoom, zoomClick, rangeBar, playBar, theme, applyTheme, liveMerge, onLive, LIVE_KEYS,
      /* 給 scripts/_uitest.py 量「小圓點真的在動」用：回傳當下每一顆點的座標。
         用座標而不是 canvas 指紋 —— WebGL/Canvas 的指紋在這個容器裡量過是
         「永遠不會紅的假驗收」（DECISIONS #199），座標會變才是真的在動。*/
      sankeyDots: () => (sankeyFx ? sankeyFx.dots.map(d => [d.x, d.y, d.lvl]) : []),
      rotRipple: rotRippleState,           // 水波（2026-09-24）：活著幾圈、累計冒過幾次、在哪裡
      rotScan: rotScanState,               // 掃描（2026-09-24 晚）：有沒有在轉、轉了幾幀、聲納冒了幾圈
      // 足跡輪盤補間（2026-09-24）：正在補間嗎、累計幾次、最後一次幾幀／幾毫秒／最大幀距／幀率
      rotTween: (id) => { const el = document.getElementById(id || 'rotClock');
        return el ? { running: !!(el._twT && el._twRaf), ...(el._twStat || { tweens: 0 }) } : null; },
      /* 足跡輪盤的回放（2026-09-24）：跟 ▶ 播放每一步走的是同一支（dayBar.seek → rotSeek），
         給驗收用來「停在第 k 天前」—— 等於按 ▶ 之後在那一天按 ⏸。回傳現在停在第幾天前。*/
      rotReplay: (k) => {
        // 放大視窗開著時動的是它那一支（▶ 也是按那一支），關著時是卡片那一支
        const zo = document.getElementById('zoomOv');
        const b2 = (zo && !zo.hidden && rotZoomBar) ? rotZoomBar : rotBackBar;
        if (b2) b2.seek(k); return rotFrame; },
      rotFrameNow: () => rotFrame,
      rotDays: () => ROT.days,
      dismissable,                         // 點外面就關、按 Esc 也關（全站共用一份，industry.js 也掛在這裡）
      disc: discHTML, DISC, DISC_LINE,                // 判定／評分類卡片標題列的一行免責（2026-10-06；industry.js、mobile3.js 用）
      logo: logoHTML,                      // 公司 Logo（圖或字母頭像）：個股頁標題也用這一支（2026-09-26）
      logoUpgrade, logoMapLoad, recentGet, sparkLoad, sparkSVG, sparkData,
      trendRange, trendText, pxFmt,   // 迷你走勢的 Y 範圍與提示框文字（DECISIONS #290）
      softenOption,                        // 圖表圓滑化（驗收讀 getOption 就看得到結果，這裡只是讓別的檔也叫得到）
      barStyle: BAR,                       // 長條共用風格（DECISIONS #338）：管理區流量觀測的長條配色＋3px 圓角，全站長條都從這裡取
      donut: DONUT,
      msTags, snColor: (i) => PALETTE[SEASON_LINE_IDX[i % SEASON_LINE_IDX.length]],   // 週期統計長條模式的膠囊列與配色（ETF 月配試算表單檔共用，2026-10-07）                        // 甜甜圈共用風格（DECISIONS #331）：產業地圖成交值占比就是範本，全站圓餅都從這裡取
      MONO: MONO_FF,                       // 畫布等寬字族（跟 CSS --mono 同一條退路），別的檔畫圖用
      textW,                               // 量字寬（canvas measureText）：產業地圖的漲跌長條要替負值標籤留左邊的位置
      sankeyFxRunning: () => !!(sankeyFx && sankeyFx.running()),
      sankeyLabels: () => (sankeyFx ? sankeyFx.labels() : []),   // v2 第 5 批：小圓點要避開的標籤外框（驗收量「點不壓字」）
      /* 量密度對比用：每條連線配到幾顆點、多大、多快。
         Andy 要的是「一眼看出哪條線的錢比較多」，而那是量得出來的 ——
         最粗與最細的線各有幾顆點、通過率差幾倍。*/
      sankeyFlowStats: () => {
        /* 桌機預設是拓撲版（flowtopo.js）—— 那時經典版的 sankeyFlows 是舊的或空的，
           量它等於量一張沒在畫面上的圖。拓撲版開著就改量拓撲版：
           點數＝線上當下顆數、通過率＝實際發車率（顆/秒）、速度、粒子半徑、線寬、不透明度。*/
        if (sankeyTopoOn() && window.FlowTopo) {
          const t = window.FlowTopo.probe(document.getElementById('sankey'));
          const lk = t ? t.links.filter(x => !x.dead && x.v > 0) : [];
          if (!lk.length) return null;
          const by = lk.slice().sort((a, b) => b.rt - a.rt);
          const top = by[0], bot = by[by.length - 1];
          const pick = (x) => ({ n: x.n, er: x.er, size: x.pr, spd: x.v, r: x.rt, w: x.w, al: x.al });
          return { topo: true, lines: lk.length, dots: t.particles,
            maxN: Math.max(...lk.map(x => x.n)), minN: Math.min(...lk.map(x => x.n)),
            top: pick(top), bot: pick(bot),
            nRatio: +(top.n / Math.max(1, bot.n)).toFixed(2), rateRatio: +(top.er / bot.er).toFixed(2),
            spdRatio: +(top.v / bot.v).toFixed(2), wRatio: +(top.w / bot.w).toFixed(2), alRatio: +(bot.al / top.al).toFixed(3) };
        }
        const f = (sankeyFlows || []).filter(x => x && x.n);
        if (!f.length) return null;
        const by = f.slice().sort((a, b) => b.r - a.r);
        const top = by[0], bot = by[by.length - 1];
        const rate = (x) => x.n * (x.spd || 1);          // 單位時間通過幾顆＝點數 × 速度
        return { lines: f.length, dots: f.reduce((s2, x) => s2 + x.n, 0),
          maxN: Math.max(...f.map(x => x.n)), minN: Math.min(...f.map(x => x.n)),
          top: { n: top.n, size: +top.size.toFixed(2), spd: +(top.spd || 1).toFixed(2), r: +top.r.toFixed(4) },
          bot: { n: bot.n, size: +bot.size.toFixed(2), spd: +(bot.spd || 1).toFixed(2), r: +bot.r.toFixed(4) },
          nRatio: +(top.n / bot.n).toFixed(2), rateRatio: +(rate(top) / rate(bot)).toFixed(2) };
      },
      // 即時資金分流樹：現在是不是開著、這一輪打了幾個請求、算出幾個板塊
      sankeyLive: () => ({ on: SKL.on, busy: SKL.busy, err: SKL.err, at: SKL.at,
        intraday: SKL.intraday, boards: Object.keys(SKL.tv).length,
        codes: SKL.codes, reqs: SKL.reqs, marketAmt: SKL.marketAmt, quoteAt: SKL.quoteAt }),
      sankeyLiveToggle: () => sklToggle(),
      /* 驗收「即時模式真的換位」用：把每個節點在畫布上的座標讀出來。
         驗排序陣列是不夠的 —— 陣列換了但畫面沒動（例如整張圖是 notMerge 重建、
         或動畫被吃掉）在驗收上會過，使用者看到的卻還是舊版面。
         y 座標是使用者真正看到的東西，所以驗這個。*/
      sankeyNodeXY: () => {
        const el = document.getElementById('sankey');
        const c = el && (window.echarts ? window.echarts.getInstanceByDom(el) : null);
        return c ? sankeyNodePos(c) : null;
      },
      // 手動催一輪即時（驗收用；平常是 setInterval 每分鐘一次，等不了）
      sankeyLiveTick: () => sklTick(),
      /* 資金分流樹拓撲版（site/flowtopo.js）的量測窗口：節點座標、粒子、幀率、發光與字級上限。
         `sankeyStyle('classic'|'topo')` 讓驗收切版本（經典版的舊段落仍在驗 ECharts 那一套）。*/
      sankeyTopo: () => (window.FlowTopo ? window.FlowTopo.probe(document.getElementById('sankey')) : null),
      sankeyTopoOn: () => sankeyTopoOn() && !!(window.FlowTopo && window.FlowTopo.has(document.getElementById('sankey'))),
      /* 驗收用的內部切換：'fx'（經典光纖，唯一的使用者版本）| 'classic'（ECharts 樹＝手機的畫法，桌機寬度量它用）。
         改前（09-25）收 'fx'|'topo'|'classic' 並寫進 tw.sankey.mode；改後不寫 localStorage、'topo' 一律當 'fx'（09-26 晚）。*/
      sankeyStyle: (s) => {
        if (s) {
          sankeyStyleForce = SANKEY_STYLES.includes(s) ? s : 'fx';
          const st = sankeyState; if (st) renderSankey(st.sd, st.k, sankeySel);
        }
        return sankeyStyle();
      },
      /* ── 盤中即時輪動時鐘（RLV）的量測窗口 ──
         `cover` 就是畫面上那個涵蓋率、`top` 就是「走得最多的族群」那一排的數字，
         驗收量的是**真的畫出去的那一份**，不是另外算一次。*/
      rotLive: () => ({ on: RLV.on, busy: RLV.busy, err: RLV.err, at: RLV.at,
        intraday: RLV.intraday, groups: Object.keys(RLV.pt).length,
        codes: RLV.codes, hit: RLV.hit, reqs: RLV.reqs, skipped: RLV.skipped,
        mkt: RLV.mkt, cover: RLV.cover, uniAmt: RLV.uniAmt, marketAmt: RLV.marketAmt,
        quoteAt: RLV.quoteAt, top: rlvTop(6) }),
      rotLiveToggle: () => rlvToggle(),
      rotLiveTick: () => rlvTick(),
      /* 盤中巡檢（`.github/workflows/live-rotation-probe.yml`）讀的**唯一**窗口。
         Andy 2026-09-24 問「盤中真的會即時更新輪動嗎」—— 容器打不到證交所，
         只有 Actions 的 runner 打開線上網站、隔 2.5 分鐘讀兩次這一份，才答得出來。
         ★ 唯讀、淺拷貝：巡檢拿到的東西改不回 RLV，這支**不准**有任何副作用。
         `pts` 是續算出來的資料座標（強弱／動能），畫上去的那一點另外看 `_rotPts`。*/
      /* 今日時間軸驗收用（唯讀）：分流樹目前的板塊成交值簽名 */
      sklSig: () => ({ on: SKL.on, err: SKL.err, sig: Object.keys(SKL.tv).sort().map(g => g + ':' + Math.round(SKL.tv[g] / 1e6)).join('|') }),
      rlvState: () => {
        const pts = {};
        Object.keys(RLV.pt).forEach(g => { const v = RLV.pt[g]; pts[g] = { x: v.x, y: v.y, mode: v.sh != null ? 'money' : 'price', sh: v.sh != null ? v.sh : 0 }; });
        return { on: RLV.on, k: RLV.k || 1, at: RLV.at, quoteAt: RLV.quoteAt, hit: RLV.hit, codes: RLV.codes,
          reqs: RLV.reqs, err: RLV.err, cover: RLV.cover, pts };
      },
      /* 那條「上一個收盤 → 現在」在**畫面上**有多長（像素）。
         驗「線真的畫出來了」只能量像素 —— 陣列裡有兩個點不代表使用者看得到一條線
         （極座標兩點可能落在同一個像素上）。*/
      rotLiveSeg: () => {
        const el = document.getElementById('rotClock');
        const c = el && window.echarts && echarts.getInstanceByDom(el);
        const at = (window.App && window.App._rotLiveAt) || [];
        if (!c || !at.length) return [];
        const si = ((c.getOption() || {}).series || []).findIndex(x => x.type === 'scatter');
        if (si < 0) return [];
        const at2px = (v) => { try { return c.convertToPixel({ seriesIndex: si }, v); }
          catch (e) { return null; } };
        return at.map(r => {
          const a = at2px(r.p0), f = at2px(r.pf), b = at2px(r.p1);
          const len = (u, v) => ((u && v) ? +Math.hypot(v[0] - u[0], v[1] - u[1]).toFixed(2) : null);
          return { gid: r.gid, name: r.name, dx: r.dx, dy: r.dy,
            tdx: r.tdx, tdy: r.tdy, jump: r.jump, a, f, b,
            px: len(a, b),               // 整條（上一個收盤 → 現在）
            pxInertia: len(a, f),        // 灰虛線那段（慣性）
            pxToday: len(f, b) };        // 亮色箭頭那段（今天的錢推的）
        });
      },
      // 下鑽狀態（驗收「點背景回復預設」用）
      drillState: () => ({ gid: DRILL.gid, chain: DRILL.chain, open: [...DRILL.open],
        stocks: [...DRILL.stocks], sel: sankeySel }) };
    /* ★ 2026-10-04 首屏效能：開的是總覽時，總覽首屏那幾張卡要的檔**先**發出去，不要排在下面這批全站共用大檔
       （industry_map 844KB、candidates 708KB、stocks 533KB…）跟事件欄（news 359KB）後面才開始抓。
       實測（修前）總覽的 groups_today／rotation／market_heat 要等這些全部抓完、解析完、route() 才發出去。
       load() 會共用同一個 promise，renderOverview 之後再要同一份不會重抓。 */
    const h0 = (location.hash || '').replace(/^#/, '').split('/')[0];
    if (!h0 || h0 === 'overview') ['groups_today', 'rotation', 'market_heat'].forEach(k => load(k));   // 只發小檔（共 110KB）：flow_v3（1MB）不擠進 L.init 的關鍵路徑
    /* ★ 2026-10-07 開頁速度第二輪（Andy：「開啟網頁再入速度太慢，幫我優化」）：開的是總覽時，L.init 不再等
       industry_map（gzip 142KB）＋supply_chain（59KB）＋candidates（159KB）。總覽首屏只要族群順序／鏈名／環節色骨架，
       管線另出 link_index.json（約 3KB，同一份檔抽出來的，pytest 釘著跟整份 init 結果一致）；股名與市場別由 stocks 提供。
       首屏畫完（bootPaint）才抓三份大檔，整份重新 init 一次（結果跟以前一次 init 完全相同）。
       讀不到小檔（舊資料、預覽分支吃正式站資料）或開的不是總覽 → 照舊一次等齊。 */
    const fullInit = async () => {
      const [im, gt, cands, th, sc, all] = await Promise.all([load('industry_map'), load('groups_today'), load('candidates'), load('themes'), load('supply_chain'), load('stocks', { fallback: [] })]);
      L.reset(); L.init(im, gt, cands, th, sc, all);
      window.dispatchEvent(new CustomEvent('tw:link-full'));
    };
    let lite = null;
    if (!h0 || h0 === 'overview') {
      const [li, gt, th, all] = await Promise.all([loadLite('link_index'), load('groups_today'), load('themes'), load('stocks', { fallback: [] })]);
      if (li && Array.isArray(li.chains) && li.chains.length) { lite = true; L.init(li, gt, null, th, li, all); }
    }
    if (!lite) await fullInit();
    else bootPaint.then(() => fullInit()).catch(() => {});
    logoMapLoad();              // Logo 對照表不擋開站：沒到之前一律字母頭像，到了再把畫好的補上圖
    /* ★ 2026-10-04 首屏效能：事件欄（news.json 359KB）與搜尋索引不再擋著畫頁 —— 以前要等它們做完才 route()。
       兩者照舊同時開始，route() 不必等；盤中即時層仍等三者都好才啟動（順序跟以前一樣是最後一個）。 */
    const side = Promise.all([renderEvents(), initSearch()]);
    try { await route(); } finally { _bootPaintOk(); }
    await side;
    // 手機總覽的「今日事件」卡讀的是 renderEvents 產的那一份；route() 不再等它，事件到了補畫一次
    { const hv = (location.hash || '').replace(/^#/, '').split('/')[0]; if (!hv || hv === 'overview') { try { miaEvents(); } catch (e) { /* 忽略 */ } } }
    // 盤中即時層。放在 route() 之後：畫面上先有代號，Live 才知道要抓哪些。
    if (window.Live) window.Live.start();
    /* 2026-10-04 首頁瘦身第二階段：首頁畫完、事件欄也到了之後，閒下來再把產業／個股頁的腳本先抓好（點進個股不必再等）。
       刻意排在最後（不是 load 事件後幾秒）：慢網路實測那樣會跟首屏資料搶頻寬，輪盤與摘要卡反而晚好幾秒。 */
    setTimeout(() => { const go = () => { if (window.TwLazy) window.TwLazy.load('ind').catch(() => {}); };
      if (window.requestIdleCallback) requestIdleCallback(go, { timeout: 5000 }); else go(); }, 3000);
  }
  boot();
})();
