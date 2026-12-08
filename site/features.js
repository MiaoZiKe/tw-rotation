/* ============================================================================
   功能清單（site/features.js）—— 會員功能開放制度的唯一宣告處（Andy 2026-10-02，DECISIONS #288）
   ----------------------------------------------------------------------------
   Andy：「之後會分付費和免費會員，要一個新分頁，用 Switch 或勾選，針對每個會員的 Email 設定可以用哪些功能」。

   這支只放「資料」：全站每個大項目一個開關。誰讀它：
     · site/perm.js       —— 依目前這個人的權限，把關掉的功能蓋上鎖頭（「此功能需開通」）
     · site/admin.js      —— #admin/perm 管理頁，依分類列出開關
     · scripts/_uitest.py —— 「會員權限開關」段落驗每個選擇器真的抓得到、鎖頭真的出現
   後端（workers/account-api/worker.js）刻意**不**抄這份清單（只驗鍵的格式），新增功能不必重新部署 Worker。

   盤點方式（2026-10-02）：grep site/index.html 的 view／card id、site/modules.js 的 27 塊積木、
   industry.js 的個股分頁（STOCK_TABS）與 K 線週期（TF_BUILTIN）、mobile3.js 的手機個股分頁（SK_TABS）、
   live.js 的「即時」開關、theme4.js 的外觀面板、watchlists.js 的分頁上限。

   欄位：
     id     開關的鍵（存在 Worker；**上線後不要改名**，改了等於所有人的設定歸零）
     name   管理頁上的名字
     cat    分類（見 CATS）
     desc   管理頁上的一句說明：關掉之後使用者會看到什麼
     def    預設值。★ 全部 true（上限類是最大值）—— 這次上線不能讓任何人突然看不到功能；
            要收費的功能是管理者在 #admin/perm 把「訪客」或「免費會員」範本關掉，不是改這裡。
     kind   'bool'（開／關）或 'limit'（數量上限，0～max）
     veil   關掉時要蓋上鎖頭的區塊：[選擇器, 條件?]。條件（選擇器）有寫的話，只有它在畫面上抓得到時才蓋 ——
            例如個股「營收」分頁：只有「營收」那顆分頁鈕是 .on 的時候，才把內容區蓋起來。
     mark   關掉時掛上 🔒 小標、但照樣點得下去的鈕（分頁鈕：點進去看到的是鎖頭說明，不是什麼都沒發生）
     block  關掉時掛上 🔒 小標、而且按了不會動作的鈕（只跳一句「此功能需開通」）
   ⚠ 選擇器一律挑「外框」（卡片、區塊），不要挑 canvas／img —— 鎖頭是畫在外框的 ::after 上，替換元素沒有 ::after。
   ============================================================================ */
(function () {
  'use strict';
  var CATS = [
    { id: 'overview', name: '總覽' },
    /* 2026-10-16 新分類（Andy：「精選文章其他分頁有的功能 他也要有 例如導覽 限制 這些都要在確認」）：
       排在總覽後面＝跟左側選單「今日市場：總覽 → 精選文章 → 財經日曆」同一個順序（#admin/perm 的卡片順序就是這份宣告順序） */
    { id: 'articles', name: '精選文章' },
    { id: 'flow', name: '資金流向' },
    { id: 'industry', name: '產業地圖／產業鏈' },
    { id: 'heatmap', name: '熱力圖' },
    { id: 'market', name: '市場明細／週期統計' },
    { id: 'stockk', name: '個股頁：K 線與工具' },
    { id: 'stocktab', name: '個股頁：分頁' },
    { id: 'global', name: '即時與全站工具' },
    { id: 'watch', name: '自選' },
    { id: 'portfolio', name: '我的持股' },   // 2026-11-09 新分類（site/portfolio.js；持股只存在使用者自己的瀏覽器）
    { id: 'etf', name: 'ETF 專區' },
    /* 2026-10-05（admin-v2，Andy B）：族群觀測。項目不寫死在這裡 —— 由 groups.yaml 產生的 groups_today.json 決定，
       管理頁與鎖頭各自呼叫 addGroups() 補進來（見下面 grpKey 的鍵對照）。*/
    { id: 'grp', name: '族群觀測' },
    { id: 'explore', name: '選股策略' },  // 2026-10-05 新分類（docs/explore_page_spec.md）
    { id: 'earnings', name: '財經日曆' }   // 2026-10-05（晚）新分類（site/earnings.js）
  ];

  /* 個股分頁：桌機（#stockTabs／#stockTab）與手機（#mbTabs／#mbBody）是兩套 DOM、兩套代號，這裡一次宣告兩邊 */
  function stab(id, name, desk, mob, desc) {
    var veil = [], mark = [];
    if (desk) { veil.push(['#stockTab', '#stockTabs button[data-t="' + desk + '"].on']); mark.push('#stockTabs button[data-t="' + desk + '"]'); }
    (mob || []).forEach(function (m) { veil.push(['#mbBody[data-tab="' + m + '"]']); mark.push('#mbTabs button[data-t="' + m + '"]'); });
    return { id: id, name: name, cat: 'stocktab', def: true, kind: 'bool', desc: desc, veil: veil, mark: mark, block: [] };
  }
  /* K 線週期：週期鈕按了不動作；萬一目前就停在被關掉的週期（例如預設「分時」），把圖蓋起來、其他週期照樣能切 */
  function ktf(id, name, tfs, desc) {
    return { id: id, name: name, cat: 'stockk', def: true, kind: 'bool', desc: desc,
      veil: tfs.map(function (t) { return ['#chartWrap', '#tfSeg button[data-tf="' + t + '"].on']; }),
      mark: [], block: tfs.map(function (t) { return '#tfSeg button[data-tf="' + t + '"]'; }) };
  }
  function box(id, cat, name, sel, desc) {
    return { id: id, name: name, cat: cat, def: true, kind: 'bool', desc: desc, veil: sel.map(function (s) { return [s]; }), mark: [], block: [] };
  }

  var LIST = [
    // ---- 總覽
    box('ov.summary', 'overview', '今日摘要卡列', ['#hero'], '大盤圖上方四張摘要卡（漲跌家數、強弱輪動、資金分流樹、熱門題材）'),
    /* #mbIdx：手機總覽的指數列（手機不顯示 #m3，指數改在這一列）—— 2026-10-07 覆蓋稽核補上，不然手機看大盤不吃次數 */
    box('ov.index', 'overview', '大盤三張圖', ['#m3', '#mbIdx'], '加權／櫃買／台指期走勢（含日夜盤、分 K）'),
    box('ov.heat', 'overview', '資金熱力圖', ['#ovHeatCard'], '族群成交值與資金流入流出的熱力方塊'),
    box('ov.theme', 'overview', '熱門題材', ['#ovThemeCard'], '題材熱度熱力圖與成分股'),
    box('ov.rot', 'overview', '強弱輪動', ['#rotClockMiniWrap', '#ovRotKpi'], '總覽右欄的族群強弱輪盤'),
    box('ov.flow', 'overview', '昨日資金分流樹', ['#ovFlowWrap'], '總覽右欄的資金分流樹簡圖'),
    box('ov.breadth', 'overview', '漲跌家數分佈', ['#ovBreadthCard'], '依漲跌幅分級的家數直條（全部／上市／上櫃）'),
    /* ★ 2026-11-06（Andy：「這邊多一個切換，可以看到全部族群的字卡…點擊該族群也會有對應股票字卡…可以依照級距篩選」；新功能一律要有功能鍵與次數）：
       漲跌家數卡右上「分布｜族群字卡」。切進字卡、點族群字卡、點級距篩選鈕，每點一次算一次（qcount，quota.js 捕獲點擊）；
       返回族群、切回分布、清除篩選、點個股字卡進個股頁不算。直方圖模式點長條不計（它本來就受 heat.link 管）。
       訪客 3、註冊會員 10（limBy，plan_presets.js 同步；2026-12-02 核對：程式兩處都是 10，原註解寫 5 已過期）；用完：這三種鈕反灰、點了沒反應，「分布｜族群字卡」旁一行小字。
       體驗額度不替 Andy 預設：不在 GRANT_BAN，自動出現在「編輯：新會員體驗」清單。 */
    { id: 'ov.advdec.tiles', name: '總覽漲跌家數：族群字卡', cat: 'overview', def: true, kind: 'bool', limBy: { guest: 3, free: 10 }, qper: 'each', qunit: '點擊', qspent: true,
      qbtn: '今日 {n} 次已用完・Plus 以上可增加', route: /^(#overview([/?]|$)|#?$)/,
      qblock: ['#udView button[data-v="tiles"]:not(.on)', '#adtGrid .adt-g', '#adtBins button'], qcount: ['#udView button[data-v="tiles"]:not(.on)', '#adtGrid .adt-g', '#adtBins button'],
      qnoteAfter: '#udView, #udMkt', desc: '總覽漲跌家數卡「族群字卡」：全部族群的字卡矩陣（-10%～+10% 深綠到深紅）、點族群看個股字卡、依級距篩選。桌機分布與字卡並排：點族群字卡、點右邊級距鈕、點左邊長條帶動篩選，每點一次算一次（同一份次數）；清除篩選、點長條圖空白恢復不算。用完左右兩邊一起鎖。窄螢幕切進「族群字卡」也算一次',
      veil: [], mark: [], block: [] },
    /* ★ 2026-11-06（Andy：「另外需要新增恐慌指數再右上」）：摘要卡列最右邊的「恐慌指數」卡（site/fearcard.js）。
       卡片（主數字、走勢線、狀態）人人看得到；計次的是「點開的完整圖」#ovFearFull —— 只有打開時它才在畫面上，所以 veil 只蓋它：
       一次造訪裡打開過＝一次（quota.js visit 單位）；用完 → 完整圖反灰＋一行字（qnote），卡片照常。 */
    { id: 'ov.fear', name: '總覽：恐慌指數完整圖', cat: 'overview', def: true, kind: 'bool', desc: '恐慌指數卡點開後的完整走勢圖（台指選擇權隱含波動率・本站自算＋美股 VIX）', limBy: { guest: 3, free: 10 },
      qnote: '恐慌指數完整圖今日 {n} 次已用完・Plus 以上可增加', route: /^(#overview([/?]|$)|#?$)/, veil: [['#ovFearFull']], mark: [], block: [] },
    /* ★★ 2026-11-09 P-1107-05 一鍵分享圖卡（site/sharecard.js；Andy 11-09：「02 05 03 04 06」五項全做）。照 11-02 規則：新功能一律先有功能鍵、四個方案都寫值。
       share.card＝每產生一張圖卡算一次（按標題列「分享圖卡」鈕；在視窗裡切尺寸、下載、分享不重算）：訪客 3、註冊會員 5、Plus 50、Pro 不限。
       用完：標題列的鈕反灰＋旁邊一行字（qspent／qbtn），不跳視窗；體驗額度不預設（不在 GRANT_BAN，會自動出現在「編輯：新會員體驗」）。
       share.card.plus＝Plus 以上：圖卡去掉右上角標、可選方形 1080×1080／限動直式 1080×1920（訪客、註冊會員只有直式 1080×1350、橫式 1200×630）。
       為什麼這樣切：提案「訪客可用、圖卡加網址浮水印（分享就是目的）；Plus 去浮水印、選尺寸」。頁尾那行網址任何方案都留著——它是這個功能的目的。 */
    { id: 'share.card', name: '分享圖卡（大盤與族群圖）', cat: 'global', def: true, kind: 'bool', limBy: { guest: 5, free: 10 }, qper: 'each', qunit: '圖卡', qspent: true,
      qbtn: '今日 {n} 張圖卡已用完・Plus 以上可增加', qblock: ['.scBtn'], qnoteAfter: '.scBtn',
      desc: '總覽強弱輪動／資金分流樹／恐慌指數、資金流向輪盤、產業地圖族群漲跌幅的「分享圖卡」鈕：產生自帶網址的 PNG 圖卡（每產生一張算一次；切尺寸、下載不重算）', veil: [], mark: [], block: [] },
    { id: 'share.card.plus', name: '分享圖卡：去角標、選尺寸（Plus 以上）', cat: 'global', def: true, defBy: { guest: false, free: false }, kind: 'bool',
      desc: '圖卡去掉右上角標，並可選 IG 方形 1080×1080、限動直式 1080×1920（關掉：只有直式 1080×1350、橫式 1200×630，右上角帶網址角標）', veil: [], mark: [], block: [] },
    // ---- 精選文章（site/articles.js，2026-10-16 接上全站開關與每日次數）
    /* ★ 預設全部開、不設 defBy／limBy、不進 METERED（全站共用額度）＝上線這一刻任何人看得到的文章一篇都不變；
       Andy 要收費或限篇數時，在 #admin/perm 對訪客／註冊會員／Plus／Pro 範本關掉或填「每日 N 次」。
       單位（quota.js UNIT）：清單＝一次造訪（同一個瀏覽器分頁來回切不重算）；單篇＝一篇文章（同一篇同一天重看不重算）——「每日 N 次」就是「每天能讀 N 篇」。
       三個類別各自一個開關：可以只把「比比產業鏈」留給付費會員，其他類別照常開放（veil 條件看 #artPost 的 data-cat）。
       ⚠ 不掛 mark（🔒 小標）：文章卡片與分類分頁的 ::after 已經拿去畫手機短名（mobile4.css「精選文章分頁」），再掛會把版面撐壞；
         被關掉的那一篇點進去看到的是置中的需開通卡（qcard.js），不是什麼都沒發生。*/
    Object.assign(box('art.list', 'articles', '精選文章清單', ['#artCard'], '文章列表頁：分類分頁、標題／族群／日期篩選與文章卡片（每日次數＝造訪幾次，同一個分頁來回切不重算）'),
      { route: /^#articles([/?]|$)/, qunit: '看' }),
    /* 2026-11-15 Andy：各頻道影片放進文章並可下載。下載算新功能 → 功能鍵 art.video.dl（CLAUDE.md 11-02）：訪客關（鈕換成「登入後可下載」）、註冊會員以上開、不設次數；
       影片播放本身不受限。只擋畫面（mp4 是公開靜態檔）。次數若 Andy 要設再加 limBy。 */
    /* ★ 2026-12-02 權限同步盤點：11-23 Andy「下載影片只有站主可用」後 articles.js dlOk() 只認站主／管理員、不讀這個鍵，
       方案比較表卻還列成會員權益 → 改 adminOnly＋ownerOnly（比照 stock.bigsmall.live）：#pricing 不列、#admin/perm 標管理者專用。鍵不改名。 */
    { id: 'art.video.dl', name: '文章影片：下載影片（僅站主或管理員）', cat: 'articles', def: true, defBy: { guest: false }, kind: 'bool', adminOnly: true, ownerOnly: true,
      desc: '精選文章內嵌影片下方的「下載影片」鈕：2026-11-23 起只有站主與管理員看得到，一般會員與訪客一律不顯示（影片照常播放）；不是方案權益', veil: [], mark: [], block: [] },
    Object.assign(box('art.read', 'articles', '閱讀文章（單篇）', ['#artPost'], '點進去讀一篇文章（內文、圖表、相關台股）；每日次數＝每天能讀幾篇，同一篇同一天重看不重算'),
      { route: /^#article\//, qunit: '篇' }),
    /* ★ 2026-11-30 階段 A（docs/site_plan/20261130_開放與收費規劃.md）：文章底部「看即時數據」入口（連資金流向排行、族群熱度）。
       四個方案都開、不計次＝導流入口；被連過去的頁照各自的功能鍵計次（flow.rot、heat.market）。關掉＝文章底部那一段不出現。 */
    /* ★ 2026-12-02 Andy 10:33「點擊文章股票 跳躍功能 也需要設定權限 看即時數據 綁一起」「訪客都點擊無反應 註冊後 可以10次」：
       文章裡「相關公司」卡片（#stock/代號）與其他站內連結的點擊共用這一個鍵的每日次數（每點一次算一次，articles.js 呼叫 TwQuota.use）；訪客 0＝點了不跳頁、沒反應，註冊會員 10，Plus／Pro 不限。
       文章底部兩顆「看即時數據」入口本身仍不計次（被連過去的頁照各自的功能鍵計次）。 */
    { id: 'art.live', name: '文章底部「看即時數據」＋相關公司跳個股', cat: 'articles', def: true, kind: 'bool', limBy: { guest: 0, free: 10 }, qper: 'each', qunit: '點擊', qspent: true,
      desc: '每篇文章底部兩顆入口（資金流向排行、族群熱度）整段顯示；文章內「相關公司」卡片等站內連結點了跳頁，每點一次算一次（訪客 0＝點了沒反應；關掉：底部整段不顯示、卡片也不跳）', veil: [], mark: [], block: [] },
    /* ★ 2026-11-30（docs/site_plan/20261130_開放與收費規劃.md）：定價頁「預約早鳥」列（冷啟動期才出現；付款維持預約制、不扣款）。四個方案都開、不計次。 */
    { id: 'promo.early', name: '預約早鳥入口', cat: 'global', def: true, kind: 'bool', desc: '訂閱方案頁上方「預約早鳥」一列（付費開放時享終身折扣）；關掉：那一列不出現', veil: [], mark: [], block: [] },
    Object.assign(box('art.cat.news', 'articles', '比比快訊（單篇）', ['#artPost[data-cat="news"]'], '「比比快訊」類別的文章內文（關掉：只有這一類的單篇蓋需開通卡，其他類別照常）'), { route: /^#article\//, qunit: '篇', hideKey: 'news' }),
    Object.assign(box('art.cat.intro', 'articles', '比比產業鏈（單篇）', ['#artPost[data-cat="intro"]'], '「比比產業鏈」類別的文章內文（關掉：只有這一類的單篇蓋需開通卡，其他類別照常）'), { route: /^#article\//, qunit: '篇', hideKey: 'intro' }),
    Object.assign(box('art.cat.know', 'articles', '比比知識（單篇）', ['#artPost[data-cat="know"]'], '「比比知識」類別的文章內文（關掉：只有這一類的單篇蓋需開通卡，其他類別照常）'), { route: /^#article\//, qunit: '篇', hideKey: 'know' }),
    /* 2026-11-16 頻道解鎖（Andy：「有註冊且有追蹤頻道則可以看該頻道的所有文章」）：科技透明圈的「全部文章」清單頁。
       單篇用連結本來就能讀，這個鍵管的是「註冊會員從私訊連結解鎖後，看頻道全部文章」。訪客預設關（也沒有解鎖路徑）；體驗額度由 Andy 在「編輯：新會員體驗」設。 */
    Object.assign(box('art.ch.tech', 'articles', '科技透明圈全部文章（頻道清單）', ['#artCard[data-cat="tech"]:not([data-dm="1"])'], '科技透明圈頻道的全部文章清單：註冊會員從 IG 私訊連結解鎖後可看（單篇連結不受這個鍵管）；每日次數＝每天進幾次'),
      { route: /^#articles\/tech/, qunit: '看', hideKey: 'tech' }),
    /* 2026-12-01 Andy：「科技透明圈精選內容要多一個文章入口，和影片分開放」「文章需要按照類別分」→ tech 分頁的「文章」子入口（#articles/tech/text）。
       新功能鍵（CLAUDE.md 11-02）：訪客關、註冊會員以上開；體驗額度不預設，由 Andy 在「編輯：新會員體驗」設。 */
    Object.assign(box('art.ch.tech.text', 'articles', '科技透明圈：文章入口（依類別）', ['#artCard[data-cat="tech"][data-kind="text"]:not([data-dm="1"])'], '科技透明圈頻道的「文章」子入口：純文字長文（私訊完整文章等），依七大主群分類篩選；每日次數＝每天進幾次'),
      { route: /^#articles\/tech\/text/, qunit: '看', hideKey: 'tech' }),
    // ---- 資金流向
    /* ★ 2026-11-30 規劃（docs/site_plan/20261130_開放與收費規劃.md）：進階功能訪客每天 1 次、註冊會員每天 5 次（第 2 次起冷啟動卡叫訪客免費註冊）；範本 lims 有寫就以範本為準，Andy 在 #admin/perm 可改 */ 
    Object.assign(box('flow.rot', 'flow', '輪動時鐘＋族群資金排行', ['#flowRotCard'], '族群相對強弱四象限與成交值／法人排行（同一張卡）'), { limBy: { guest: 1, free: 5 } }),
    box('flow.sankey', 'flow', '資金分流樹（桑基）', ['#flowSankeyCard'], '大盤 → 產業鏈 → 族群的資金分流圖'),
    box('flow.inst', 'flow', '族群 × 法人', ['#flowInstCard'], '三大法人淨買超落在哪些族群'),
    box('flow.conc', 'flow', '資金集中度', ['#flowConcCard'], '前 5／10 大族群佔成交值比重'),
    /* 2026-10-10 Andy：「資金輪動 跟分流樹 播放功能在此會員不開放」→ 只鎖 ▶ 播放（拉桿、− ＋ 手動照用）。
       note＝備註模式（perm.js）：▶ 反灰、旁邊一行小字，點了沒反應、不跳視窗（Andy 10-10：「功能反灰旁邊備註就好」）；
       defBy 訪客／註冊會員關，範本沒寫也生效（account-api GRANT_DEF_OFF 同步）。*/
    /* ★ 2026-10-11 Andy（宣傳影片討論，動畫聊天室轉述）：「功能要曝光度，我們可以開放…但就是限制功能」→ 更正「限制次數才對」（DECISIONS #354）：
       註冊會員改成「開＋每日 3 次」（limBy＝範本 lims 沒寫這一項時的每日次數；範本寫了以範本為準）；訪客照舊關（defBy guest）。
       qbtn＝次數用完的備註字（{n}＝每日次數）；qper:'each'＝每用一次算一次（app.js 播放器 start() 自己呼叫 TwQuota.use，quota.js 只在用完時反灰＋擋）；
       qfree＝正在播放時那顆 ⏸ 不擋（第 3 次播到一半要能停）。*/
    /* ★★ 2026-10-12 Andy（註冊會員逐頁權限表第 3 點）：「資金輪動 & 資金樹狀圖 上方的紅框處反灰色」——紅框＝資金輪盤標題列整條
       （− 拉桿 ＋ 天數 ▶ 顯示軌跡 顯示腳印 水波 掃描）與分流樹「看哪一天」整條。蓋掉 10-11「▶ 開＋每日 3 次」：註冊會員改回關（defBy free:false、拿掉 limBy），
       而且反灰範圍從 ▶ 一顆擴大成整條（gray：perm.js 反灰整塊、點不動、旁邊一行小字，不跳視窗）。名稱跟著改，id 不改（改了範本存的值歸零）。*/
    { id: 'flow.play', name: '資金輪動／分流樹 時間列（回放、拉桿、軌跡…）', cat: 'flow', def: true, defBy: { guest: false, free: false }, kind: 'bool', note: 'Plus 以上可調整',
      qunit: '播放', gray: ['#flowRotTime', '#sankeyDays', '#rotZoomBack'],
      desc: '資金輪動「N 天前」拉桿、▶ 回放、顯示軌跡／腳印／水波／掃描，與資金分流樹「看哪一天」整條（關掉：整條反灰、點不動，旁邊註明 Plus 以上可調整）', veil: [], mark: [], block: [] },
    /* ↑ block 拿掉：▶ 在反灰的整條裡面（gray 已經擋住點擊），留著會在 ▶ 旁邊多插一行重複的小字；app.js playOk 另外再擋一次 start() */
    /* ★ 2026-10-12 Andy 第 3 點：「右手邊長條圖 以及 上方篩選 限制點擊5次」。
       flow.rank.click：資金輪動右邊「族群資金排行」點長條（原地展開成分股）每點一次算一次（app.js 排行 click 呼叫 TwQuota.use；再點同一根收起不算）。
       flow.filter：資金輪動／資金分流樹上方的產業鏈、族群下拉 —— 下拉打開一次之內改選＝一次（qsess＝開下拉那顆鈕；比照週期統計族群篩選 #354），
       計數在 quota.js 捕獲點擊（qcount），不改 app.js。用完一律反灰＋旁邊小字、點了沒反應（qspent），不跳視窗。*/
    { id: 'flow.rank.click', name: '資金輪動：族群資金排行點長條', cat: 'flow', def: true, kind: 'bool', limBy: { guest: 3, free: 10 }, qper: 'each', qunit: '點擊', qspent: true,
      qbtn: '今日 {n} 次已用完・Plus 以上可增加', qblock: ['#rankFlow'], qnoteAfter: '#rankFlow', route: /^#flow(\/rotation)?([/?]|$)/,
      desc: '右邊族群資金排行點長條展開成分股（每點一次算一次；再點同一根收起不算）', veil: [], mark: [], block: [] },
    { id: 'flow.filter', name: '資金流向：上方產業鏈／族群篩選', cat: 'flow', def: true, kind: 'bool', limBy: { guest: 5, free: 10 }, qper: 'each', qunit: '篩選', qspent: true,
      qbtn: '今日 {n} 次已用完・Plus 以上可增加', qfree: '.rotdd.open',
      /* 資金分流樹的「族群」下拉選一個＝在樹上展開那個族群（下鑽），已經由 flow.sankey.drill 計次 —— 這裡只算分流樹的「產業鏈」，不重複扣 */
      qblock: ['#flowRotFilter .ddbtn', '#flowRotFilter .rot-top10', '#flowRotFilter .rot-clear', '#flowSankeyCard .rotfilter[data-for="sankey"] .rotdd[data-dd="chain"] .ddbtn'],
      qcount: ['#flowRotFilter .ddopt[data-c]', '#flowRotFilter .ddlist input[type="checkbox"]', '#flowRotFilter .dd-all', '#flowRotFilter .dd-none', '#flowRotFilter .rot-top10',
        '#flowSankeyCard .rotfilter[data-for="sankey"] .rotdd[data-dd="chain"] .ddopt[data-c]'],
      qsess: '#flowRotFilter .ddbtn, #flowSankeyCard .rotfilter[data-for="sankey"] .rotdd[data-dd="chain"] .ddbtn', qsessIn: '.rotdd', qbtnAt: '.rotdd',
      qbtnOn: ['#flowRotFilter .rotdd[data-dd="group"] .ddbtn', '#flowSankeyCard .rotfilter[data-for="sankey"] .rotdd[data-dd="chain"] .ddbtn'],
      desc: '資金輪動上方的產業鏈／族群下拉與資金分流樹上方的產業鏈下拉（下拉打開一次之內改選＝一次；只看前 10 大＝一次；分流樹選族群算下鑽）', veil: [], mark: [], block: [] },
    // ---- 產業
    box('ind.map', 'industry', '產業地圖', ['#indMap'], '產業鏈列表與強弱（產業地圖首頁）'),
    /* ★ 2026-10-12 Andy 第 7 點：「產業地圖限制上方分頁至多3個，且子分頁最多3個」——算的是**不同分頁**的數量（同一天重看不重算，比照 3D 剖析圖）。
       ind.groups＝上方產業鏈分頁（#chainSwitch，單位 c.<鏈>，計數在 quota.js routeOk 的 act）；ind.diagram＝子分頁剖析圖（#dgPick，單位 d.<鏈>.<圖>，畫面出現就算）。
       用完（qspent）：今天還沒看過的分頁反灰、點了沒反應，旁邊一行小字；看過的照樣點得進去（qkey＝這顆分頁的單位，算過的不反灰）。
       萬一停在一張沒看過的圖（例如新開一條鏈預設的第一張）→ 圖蓋 inline 一行字（qnote），不蓋大卡、不跳視窗。*/
    Object.assign(box('ind.groups', 'industry', '族群總覽（長條＋圓餅）', ['#gpSec'], '單一產業鏈裡各族群的漲跌與成交值占比'), {
      limBy: { free: 5 }, qspent: true, qunit: '分頁', qbtn: '今日 {n} 個產業分頁已用完・Plus 以上可增加',
      qblock: ['#chainSwitch button[data-c]'], qkey: (el) => (el.dataset.c && el.dataset.c !== '_all' && !el.classList.contains('on') ? 'c.' + el.dataset.c : null), qnoteAfter: '#chainSwitch' }),
    Object.assign(box('ind.diagram', 'industry', '產業鏈剖析圖（2D）', ['#dgSec'], '產品／製程剖析圖、點零件看供應商'), {
      limBy: { free: 5 }, qspent: true, qunit: '子分頁', qbtn: '今日 {n} 個子分頁已用完・Plus 以上可增加', qnote: '今日 {n} 個子分頁已用完・Plus 以上可增加',
      qblock: ['#dgPick a[data-dgid]'], qnoteAfter: '#dgPick',
      qkey: (el) => { const m = /^#industry\/([^/?]+)/.exec(location.hash || ''); return m && el.dataset.dgid && !el.classList.contains('sel') ? 'd.' + decodeURIComponent(m[1]) + '.' + el.dataset.dgid : null; } }),
    /* 2026-10-10（Andy：「3D 剖析開放 3 次」＋「功能反灰旁邊備註就好」）：
       · veil 加條件 #prod3d:not([hidden])＝**真的在看 3D** 才算一次（以前 .dg3dbox 在 2D 也有外框，看 2D 也被扣 3D 次數）
       · qbtn：每日次數用完時不蓋額度卡 —— 3D 鈕反灰、2D｜3D 旁邊一行小字；停在 3D 的話退回 2D（qoff）。實作在 site/quota.js。
         （不用 qnote：qnote 是同日 ETF 試算用的「蓋區塊、卡片改一行字」模式，兩種行為不同。）*/
    { id: 'ind.3d', name: '3D 剖析圖', cat: 'industry', def: true, kind: 'bool', limBy: { guest: 1, free: 5 }, desc: '剖析圖的 3D 模式（2D 不受影響；每日次數用完：3D 鈕反灰、旁邊註明）',
      qbtn: '今日次數已用完・Plus 以上可增加', qbtnAt: '.dgmode', qoff: '#dg3d button[data-dm="2d"]',
      veil: [['.dg3dbox', '#prod3d:not([hidden])']], mark: [], block: ['button[data-dm="3d"]'] },
    /* ★ 2026-10-12 Andy 第 7 點：「供應鏈關聯圖 功能反灰色」→ 註冊會員關（defBy free:false），note＝整塊反灰＋一行小字（qcard inline 備註），不蓋大卡、不跳視窗 */
    Object.assign(box('ind.rel', 'industry', '供應鏈關聯圖', ['#relSec'], '環節詳情與分層關聯圖'), { defBy: { guest: false, free: false }, note: 'Plus 以上可使用供應鏈關聯圖' }),
    // ---- 熱力圖
    box('heat.market', 'heatmap', '全市場熱力圖', ['#indHeat'], '整個台股一次看的產業熱力方塊'),
    box('heat.theme', 'heatmap', '題材資金熱力', ['#themeMapCard'], '題材熱度熱力圖'),
    /* ★ 2026-10-12 Andy 第 6 點：「題材限制點擊後的下方的資訊 限制5次 上方題材熱力圖不限制」→ 註冊會員每日 5 個題材（同一題材同一天不重算，routeOk 的 act）。
       用完（qspent）：點熱力圖上沒看過的題材＝沒反應（app.js 點擊先問 TwQuota.actOk），顏色下拉旁邊一行小字；不跳視窗。*/
    Object.assign(box('heat.detail', 'heatmap', '題材剖析圖', ['#themeDetail'], '點題材後展開的上中下游剖析'), {
      limBy: { free: 5 }, qspent: true, qunit: '題材', qbtn: '今日 {n} 個題材已用完・Plus 以上可增加', qnote: '今日 {n} 個題材已用完・Plus 以上可增加',
      qblock: [], qnoteAfter: '#themeCtl', qnoteAlways: true, route: /^#heatmap\/theme/ }),
    // ---- 市場明細／週期統計
    /* ★ 2026-10-12 Andy 第 8～10 點：「市場明細漲跌家數…此分頁觀看限制5次」「法人連續買賣超 此分頁觀看限制5次」「市場明細站上均線 此分頁觀看限制5次」→ 註冊會員每日各 5 次。
       一次＝這個瀏覽器分頁進來一次（同一個分頁來回切不重算，quota.js visit 單位）。用完：內容反灰＋一行字（qnote，qcard inline），不蓋大卡、不跳視窗。*/
    { id: 'mkt.updown', name: '市場明細：漲跌家數', cat: 'market', def: true, kind: 'bool', desc: '漲跌家數名單', limBy: { free: 5 }, qnote: '漲跌家數今日 {n} 次已用完・Plus 以上可增加',
      veil: [['#mktBody', '#mktSeg2 button[data-k="updown"].on']], mark: ['#mktSeg2 button[data-k="updown"]'], block: [] },
    /* 第 8 點：「市場明細漲跌家數 限制篩選 最多5次」→ 左邊「全部／上市／上櫃」「含 ETF」「族群」三個篩選，每改一次算一次（族群下拉打開一次之內改選＝一次）。 */
    { id: 'mkt.updown.filter', name: '市場明細：漲跌家數篩選', cat: 'market', def: true, kind: 'bool', limBy: { guest: 3, free: 5 }, qper: 'each', qunit: '篩選', qspent: true,
      qbtn: '今日 {n} 次已用完・Plus 以上可增加', route: /^#market(\/updown)?([/?]|$)/,
      /* 手機（html.m4）：篩選收在「全部・不含 ETF・族群 不限」摘要鈕打開的抽屜裡（mobile4.js .m4mksegs 的分段鈕），一樣要算、一樣要擋 */
      qblock: ['#distMkt button', '#distEtf', '#distGroupDD .twms-btn', '.m4mksegs .seg[data-mk] > button'],
      qcount: ['#distMkt button:not(.on)', '#distEtf', '.m4mksegs .seg[data-mk] > button:not(.on)', '.twms-pan[data-ms="distGroups"] input[type="checkbox"]', '.twms-pan[data-ms="distGroups"] .twms-all', '.twms-pan[data-ms="distGroups"] .twms-clr', '.twms-pan[data-ms="distGroups"] .twms-gh'],
      qsess: '#distGroupDD .twms-btn', qsessIn: '.twms-pan', qnoteAfter: '#distGroupDD, #m4MkSet', qfree: '.twms.open',
      desc: '漲跌分佈左上角「全部／上市／上櫃」「含 ETF」「族群」篩選（每改一次算一次；族群下拉打開一次之內改選＝一次）', veil: [], mark: [], block: [] },
    { id: 'mkt.streak', name: '市場明細：法人連買賣', cat: 'market', def: true, kind: 'bool', desc: '法人連續買賣超四象限', limBy: { free: 5 }, qnote: '法人連續買賣超今日 {n} 次已用完・Plus 以上可增加',
      veil: [['#mktBody', '#instView button[data-v="streak"].on']], mark: ['#instView button[data-v="streak"]'], block: [] },
    { id: 'mkt.ma', name: '市場明細：站上均線', cat: 'market', def: true, kind: 'bool', desc: '站上均線名單', limBy: { free: 5 }, qnote: '站上均線今日 {n} 次已用完・Plus 以上可增加',
      veil: [['#mktBody', '#mktSeg2 button[data-k="ma"].on']], mark: ['#mktSeg2 button[data-k="ma"]'], block: [] },
    /* ★★ 2026-11-02 Andy：「信用交易、期貨籌碼是新加入的功能，以後只要有新加入功能都需要限制使用次數在權限那邊進行設定，這次也是」
       →  市場明細三塊原本全開放（沒有鍵、沒有閘門）：信用交易（#market/credit）、期貨籌碼（#market/fut）、三大法人「當天報告」（#market/inst 預設那一頁）。
       口徑跟上面漲跌家數／法人連買賣／站上均線一樣：每日次數，一次＝這個瀏覽器分頁進來一次；訪客 3、註冊會員 5（limBy，範本沒寫時的預設；plan_presets.js 同步）、
       Plus 50、Pro 不限。用完：內容反灰＋一行字（qnote），有體驗額度時多一顆「繼續看」。擁有者／管理員不受限。
       route 限定各自的頁：#mktBody 在市場明細每一頁共用，不限 route 會蓋到別的分頁。
       三大法人當天報告只蓋 #instToday（報告本體），不蓋上面的「當天／連買賣」切換列 —— 蓋住的話用完之後連切去別頁的路都沒了。 */
    { id: 'mkt.credit', name: '市場明細：信用交易', cat: 'market', def: true, kind: 'bool', desc: '融資融券餘額、融資維持率與加權指數', limBy: { guest: 3, free: 10 },
      qnote: '信用交易今日 {n} 次已用完・Plus 以上可增加', route: /^#market\/credit/, veil: [['#mktBody']], mark: [], block: [] },
    { id: 'mkt.fut', name: '市場明細：期貨籌碼', cat: 'market', def: true, kind: 'bool', desc: '台指期三大法人未平倉、微台指散戶多空比', limBy: { guest: 3, free: 10 },
      qnote: '期貨籌碼今日 {n} 次已用完・Plus 以上可增加', route: /^#market\/fut/, veil: [['#mktBody']], mark: [], block: [] },
    { id: 'mkt.inst.day', name: '市場明細：三大法人當天報告', cat: 'market', def: true, kind: 'bool', desc: '全市場外資／投信／自營當天淨買賣超與買賣超前 10（「連買賣」另有 mkt.streak）', limBy: { guest: 3, free: 10 },
      qnote: '三大法人當天報告今日 {n} 次已用完・Plus 以上可增加', route: /^#market\/inst/, veil: [['#instToday']], mark: [], block: [] },
    /* 2026-11-04（Andy：頻道規劃母分頁）：#channels 只給站主／管理員（site/channels/channels.js 的閘門，非管理者導回總覽）。
       依 11-02 規則登記功能鍵：adminOnly（訂閱頁權益表不列）、def false、四個方案範本都寫 false；不設次數、不蓋鎖頭（整頁根本不給一般人）。管理者功能不發 features.json 公告。 */
    { id: 'chan.page', name: '頻道規劃（管理者專用）', cat: 'global', def: false, kind: 'bool', adminOnly: true, desc: '三個社群頻道的規劃總覽（#channels）；只有站主與管理員看得到，不是方案權益', veil: [], mark: [], block: [] },
    /* 2026-12-01（Andy：「有訪客點擊後有處裡除了需要 mail 通知我 這邊也要顯示，並且 我開啟網頁會跳訊息給我通知」）：site/neworders.js 只給站主／管理員。
       比照 chan.page 登記：adminOnly、def false、四個方案範本寫 false；不設次數、不發 features.json 公告（一般人看不到）。*/
    { id: 'adm.neworders', name: '新單通知（管理者專用）', cat: 'global', def: false, kind: 'bool', adminOnly: true, desc: '訂閱申請／預約／綠界訂單新進：寄信＋鈴鐺＋開站彈窗與未讀標記；只有站主與管理員，不是方案權益', veil: [], mark: [], block: [] },
    /* 2026-10-10 Andy：「註冊免費會員 今日關注限制不可以看」→ defBy 訪客／註冊會員關（範本沒寫這一項時的預設；範本寫了以範本為準），
       plan_presets.js 訪客／註冊會員也寫 false。今日關注依法遵不能放進體驗額度（grants GRANT_BAN）。*/
    /* 關掉時不再蓋需開通卡（veil 拿掉）：app.js 在原位置畫一塊反灰示意＋「Plus 以上可查看今日關注」（Andy 10-10：不要跳出視窗），名單根本不畫進畫面 */
    /* 2026-10-11（DECISIONS #354）：註冊會員改成開＋每日 3 次（limBy）；每「進一次今日關注分頁」算一次（app.js drawMarket 自己呼叫 TwQuota.use），
       用完＝原位置同一塊反灰示意列，字改成「今日關注今日 3 次已用完・Plus 以上可增加」。*/
    /* ★★ 2026-10-12 Andy 第 11 點：「今日關注，不開放」→ 蓋掉 10-11 的「開＋每日 3 次」：註冊會員改回關（defBy free:false、拿掉 limBy）。
       樣子沿用 10-10：原位置反灰示意列＋「Plus 以上可查看今日關注」，名單不畫、不跳視窗。*/
    { id: 'mkt.cand', name: '市場明細：今日關注', cat: 'market', def: true, defBy: { guest: false, free: false }, qper: 'each', qunit: '看', kind: 'bool', desc: '回檔型態／突破型態條件名單（關掉：分頁照常點得進去，內容換成「Plus 以上可查看今日關注」說明區）',
      veil: [], mark: ['#mktSeg2 button[data-k="cand"]'], block: [] },
    /* ★ 2026-10-12 Andy 第 15 點：「週期統計限制觀看+篩選功能10次」→ 觀看每日 10 次（visit 單位，用完整頁反灰＋一行字）、族群篩選 10 次、切換對象 10 次 */
    Object.assign(box('season.month', 'market', '週期統計', ['#v-season'], '族群在各月份的歷史表現（整頁）'), { limBy: { free: 10 }, qnote: '週期統計今日 {n} 次已用完・Plus 以上可增加' }),
    /* 2026-10-10 Andy：「週期統計 免費註冊會員不開放 族群篩選功能」→ 長條圖上方「族群：已選 N 個」多選下拉與下方色票（點一下拿掉）鎖住，
       反灰＋旁邊小字（note，Andy 10-10：「功能反灰旁邊備註就好」，不跳視窗），畫面維持預設族群；期間、超額／絕對／勝率、熱力圖／長條圖、最強／最弱照舊（那些是 season.pick 計次）。*/
    /* 2026-10-11（DECISIONS #354）：註冊會員改成開＋每日 3 次（limBy）。一次＝下拉打開一次之內有改選（不管勾幾個）、或點掉一個色票（app.js snUse）；
       用完：下拉反灰＋旁邊「今日 3 次已用完・Plus 以上可增加」，點了不開（quota.js qbtn 備註模式）；剛好在下拉開著時用完 → 那顆鈕先不反灰、按得收起來（qfree）。*/
    { id: 'season.groups', name: '週期統計：族群篩選', cat: 'market', def: true, defBy: { guest: false }, limBy: { free: 10 }, kind: 'bool',
      qbtn: '今日 {n} 次已用完・Plus 以上可增加', qbtnOn: ['#seasonGroupDD .ddbtn'], qbtnAt: '.rotdd', qper: 'each', qunit: '篩選', qfree: '.rotdd.open',
      note: 'Plus 以上可篩選族群', noteOn: ['#seasonGroupDD .ddbtn'], noteAt: '.rotdd',
      desc: '長條圖「族群：已選 N 個」多選下拉（關掉：下拉反灰、旁邊註明 Plus 以上可用，維持預設族群）', veil: [], mark: [], block: ['#seasonGroupDD .ddbtn', '#seasonKey > *'] },
    // ---- 個股頁：K 線與工具
    ktf('stock.k_day', 'K 線（日／週／月）', ['1d', '1w', '1M'], '日、週、月 K 週期鈕'),
    /* 2026-10-06（DECISIONS #326）：即時只給管理者 —— 非管理者的「分時」是最近交易日的盤後分時（資料湖 60 分 K），名稱拿掉「即時」（id 不改）；
       1／5／15 分 K 只有即時來源，非管理者整排不列，標 adminOnly（訂閱頁的權益對照表不列，免得寫成付費就有）。*/
    ktf('stock.tick', '分時走勢', ['tick'], '分時走勢（管理者盤中即時；其他人看最近交易日的盤後分時）'),
    Object.assign(ktf('stock.k_min', '分 K（1／5／15 分）', ['1m', '5m', '15m'], '短週期分 K（即時來源，2026-10-08 起僅站主與管理員看得到）'), { adminOnly: true,
      /* 2026-10-11（DECISIONS #354）：範本跟著開＋每日 3 次（同一檔同一天只算一次）；這排鈕目前只有站主／管理員畫得出來，一般註冊會員畫面上看不到 */
      limBy: { free: 5 }, qbtn: '分 K 今日 {n} 次已用完', qnoteAfter: '#skTools > .sp', qoff: '#tfSeg button[data-tf="1d"]' }),
    ktf('stock.k_hour', '1H／4H K 線', ['60m', '240m'], '60 分與 240 分 K'),
    /* ★ 2026-10-11（DECISIONS #354）個股 K 線工具三項：註冊會員開＋每日 3 次（limBy）。單位＝個股代號（quota.js unitKey 'stock'）：
       同一檔同一天重複打開不重算，比照 stock.page。計數走 quota.js 的捕獲點擊（qblock／block）＋畫面上真的開著（四週期的格子）；
       用完：鈕反灰＋工具列中段一行小字（qnoteAfter），點了不動作、不跳卡；停在四週期就退回單一週期（qoff）。
       畫線的計次鈕是 qblock（桌機左側工具列常駐、點了某個畫線工具才算；選取／橡皮擦不算），鎖頭仍用 block（#drawTgl＋整塊 veil）。*/
    { id: 'stock.mtf', name: '四週期同看', cat: 'stockk', def: true, kind: 'bool', desc: '一次看四個週期的小圖', limBy: { guest: 1, free: 5 },   // 11-30 多週期判讀：訪客 1（原本只靠範本關）
      qbtn: '四週期今日 {n} 次已用完', qnoteAfter: '#skTools > .sp', qoff: '#mtfBtn',
      veil: [['#chartWrap', '#mtfGrid']], mark: [], block: ['#mtfBtn'] },
    { id: 'stock.ind', name: '指標設定', cat: 'stockk', def: true, kind: 'bool', desc: 'K 線上的指標開關、參數、顏色（關掉時沿用預設指標）', limBy: { free: 5 },
      qbtn: '指標設定今日 {n} 次已用完', qnoteAfter: '#skTools > .sp',
      veil: [], mark: [], block: ['#indBtn'] },
    { id: 'stock.draw', name: '畫線工具', cat: 'stockk', def: true, kind: 'bool', desc: 'K 線上畫趨勢線、水平線', limBy: { free: 5 },
      qbtn: '畫線今日 {n} 次已用完', qnoteAfter: '#skTools > .sp', qveil: [],
      qblock: ['#drawTgl', '#drawBar .dtool[data-t]:not([data-t="cursor"]):not([data-t="erase"])'],
      veil: [['#drawBar']], mark: [], block: ['#drawTgl'] },
    { id: 'stock.ai', name: 'AI 分析', cat: 'stockk', def: true, kind: 'bool', desc: '技術／籌碼／基本／消息四面向的規則式分析',
      /* 2026-10-02（#294）：個股「總覽」分頁也有一份 AI 分析（重點卡 #ovAiBrief ＋ 技術面／基本面／消息面三張細節卡 [data-ai]），一起上鎖；
         技術面訊號那一張是積木 stock.signal，跟著「總覽」分頁這一項走，不跟 AI 分析
         2026-10-02 深夜（#297）：四張併成右欄一張 AI 卡（#ovAiCard），選擇器不變：#ovAiBrief＝卡裡那一行重點、
         #ovFacets [data-ai]＝技術面／基本面／消息面三面。卡片標題與分頁籤不鎖 —— 鎖了就切不到技術面訊號那一面 */
      veil: [['#skAi'], ['#aiCard'], ['#mbBody[data-tab="ai"]'], ['#ovAiBrief'], ['#ovFacets [data-ai]']], mark: ['#mbTabs button[data-t="ai"]'], block: [] },
    // ---- 個股頁：分頁
    // 2026-10-02：排列順序跟著個股分頁的新順序（基本資料搬到總覽旁邊，#294）；id 一個都沒改（改了＝所有人的設定歸零）
    /* ★ 2026-10-10（網頁手機同步稽核 7-3）：手機沒有「總覽」分頁 —— 桌機那一組分頁（含總覽）收在手機最後一格「完整版」（mobile3.js SK_TABS full）。
       所以手機對應＝「完整版」那顆鈕掛 🔒 小標（mark，照樣點得進去）；不另外蓋 #mbBody[data-tab="full"] —— 完整版裡面還有營收、法人…其他分頁，
       總覽那一頁本身的遮罩由桌機那條 veil（#stockTab，條件「總覽」鈕 .on）負責，在完整版裡一樣生效。 */
    Object.assign(stab('stock.overview', '總覽（技術訊號）', 'overview', [], '個股分頁「總覽」：基本面與籌碼小圖、技術面訊號卡、同業比較（手機在「完整版」裡）'),
      { mark: ['#stockTabs button[data-t="overview"]', '#mbTabs button[data-t="full"]'] }),
    /* ★ 2026-10-10（同步稽核 7-3）：ETF 個股頁的「成分股」分頁（桌機 holdings、手機 hold）以前沒有任何權限鍵 —— 補一個對應。
       def true（只加對應，不改任何方案的開關值；plan_presets 沒寫＝依 def 全開），要收費時管理者在 #admin/perm 關。 */
    stab('stock.holdings', '成分股（ETF）', 'holdings', ['hold'], 'ETF 個股頁的成分股分頁（左清單、右權重甜甜圈）'),
    stab('stock.basics', '基本資料', 'basics', ['basic'], '公司基本資料'),
    stab('stock.tags', '指標', 'tags', ['tag'], '個股分頁「指標」'),
    stab('stock.revenue', '營收', 'revenue', ['rev'], '月營收、年增率'),
    stab('stock.profit', '獲利', 'profit', ['profit', 'fin'], '季獲利、三率、本益比（手機的「財務」也算這一項）'),
    stab('stock.dividend', '除權息', 'dividend', ['div'], '股利與除權息'),
    Object.assign(stab('stock.inst', '法人', 'inst', ['inst'], '三大法人買賣超'), { limBy: { guest: 1, free: 5 } }),   // 11-30 籌碼細節：訪客 1、註冊會員 5
    stab('stock.margin', '資券', 'margin', ['margin'], '融資融券'),
    Object.assign(stab('stock.holders', '大戶／散戶', 'holders', ['big'], '集保大戶與散戶持股'), { limBy: { guest: 1, free: 5 } }),   // 11-30 籌碼細節：訪客 1、註冊會員 5
    /* ★ 2026-11-07 Andy：「個股可以看到 大戶 散戶 當前買賣狀況，即時的資訊 以及 日K級別資訊 這功能記得也要顯在權限內 但暫不開放」（DECISIONS #384）。
       「大戶／散戶」分頁裡的「大戶／散戶買賣（推估）」卡（site/bigsmall.js）：日 K 級別（每日大單／小單淨買賣＋日 K 對照）＋今日即時。
       暫不開放＝def false、plan_presets.js 四個方案（訪客／註冊會員／Plus／Pro）都寫 false；站主不受限（perm.js owner）。
       Andy 要開時在 #admin/perm 把某個方案撥開即可；體驗額度不預設（不在 GRANT_BAN，會出現在「編輯：新會員體驗」清單，由 Andy 自己設）。
       開放那天才發 site/notices/features.json 公告（HANDOFF 有記）。
       沒開：整張卡不畫（鎖頭卡會寫「升級 Plus」，但目前沒有方案有它，不能這樣講）、手機不列「買賣推估」分段，bigsmall.js 不抓資料、不打報價；
       veil 留著當第二道（萬一卡片已經畫出來、權限才被關掉，例如 Andy 在管理頁關掉時）。手機是「大戶／散戶」分頁的「買賣推估」分段（同一張 #bsCard）。*/
    { id: 'stock.bigsmall', name: '大戶／散戶買賣（推估）', cat: 'stocktab', def: false, kind: 'bool',
      desc: '個股「大戶／散戶」分頁的大單／小單買賣推估：每日大單、小單淨買賣柱狀圖＋日 K 對照（今日即時部分另受「僅站主或管理員」閘門）',
      veil: [['#bsCard']], mark: ['#mbBody[data-tab="big"] .mbseg button[data-s="bs"]'], block: [] },
    /* 即時部分（今日累計、每 5 秒）比照盤中即時 live.tick：只有站主／管理員（site/livegate.js），方案範本管不到 —— ownerOnly 鎖住開關、adminOnly 不進訂閱頁權益表，
       也因為 adminOnly，「編輯：新會員體驗」清單不列（admin_grants.js feats() 濾掉 adminOnly），等同 GRANT_BAN，不必另外改會員 Worker。 */
    { id: 'stock.bigsmall.live', name: '大戶／散戶買賣：今日即時（僅站主或管理員）', cat: 'stocktab', def: true, kind: 'bool', adminOnly: true, ownerOnly: true,
      desc: '「大戶／散戶買賣（推估）」卡的「今日即時」：盤中每 5 秒累計大單／小單買賣與走勢線。跟盤中即時同一道閘門，只有站主與管理員看得到 —— 這個開關對會員範本沒有作用',
      veil: [], mark: [], block: [] },
    stab('stock.news', '公告／新聞', 'news', ['news'], '重大訊息與新聞'),
    /* ★★ 2026-11-09 P-1107-06「歷史統計」分頁（site/eventstudy.js；Andy 11-09：「02 05 03 04 06」）：除息／財報公布前後的歷史走勢（每次事件一點的分布）。
       法遵 docs/feature_proposals/p1107_06_legal_review.md R14＋五之一：第一版放「註冊會員」；訪客關（defBy guest:false，鎖頭卡寫「免費註冊／登入」）；
       Plus／Pro 與註冊會員**同權限**（四方案：訪客關、註冊會員／Plus／Pro 開＋每日 5 檔）—— 律師回覆第 14、15 題前不做 Plus 收費解鎖，
       所以用完的一行字不寫「Plus 以上可增加」。單位＝個股代號（cat stocktab，quota.js unitKey stock）：同一檔同一天重看不重算。
       體驗額度不替 Andy 預設：不在 GRANT_BAN，會自動出現在「編輯：新會員體驗」清單。 */
    Object.assign(stab('stock.eventstudy', '歷史統計（除息／財報前後）', 'evstudy', ['evt'], '個股分頁「歷史統計」：過去每一次除息、財報公布前後的報酬分布（樣本數、期間、最好、最差、中位數）'),
      { defBy: { guest: false }, limBy: { free: 5, plus: 5, pro: 5 }, qnote: '歷史統計今日 {n} 檔已用完・明天重置' }),
    // ---- 即時與全站工具
    /* ★ 2026-10-06（Andy：「所有的即時功能，只有在我這帳號才會出現，其他帳號都隱藏」，DECISIONS #326）：
       即時另外有一道「只有管理者」的閘門（site/livegate.js），這個開關只對管理者自己還有意義；對其他人開或關都一樣看不到。
       adminOnly＝訂閱頁的權益對照表不列。block 拿掉 .ovl-tg：非管理者的那顆只是資料日期標籤，不該掛鎖頭。*/
    /* ★ 2026-10-08（Andy：「即時功能全拿掉，除了有管理權限帳號」）：**僅管理**＝站主（/v1/me owner）或管理員（admin），site/livegate.js canLive()。
       改前：同樣只給管理者，但預覽版全開、非管理者多半只是 CSS 藏；改後：預覽版也擋、非管理身分整個不畫。
       ownerOnly＝管理權限頁這一列的開關鎖住不能撥（撥了也沒用：方案範本管不到 —— 會員本來就看不到，站主不受範本限制），名稱直接寫「僅管理」。
       id 不改（改了＝所有範本存過的值歸零）。*/
    { id: 'live.tick', name: '盤中即時（僅站主或管理員）', cat: 'global', def: true, kind: 'bool', adminOnly: true, ownerOnly: true,
      desc: '盤中每 5 秒更新報價。2026-10-08 起只有站主與管理員看得到、也只有他們會打報價；訪客、免費、Plus、Pro、預覽版一律沒有 —— 這個開關對會員範本沒有作用', veil: [], mark: [], block: ['.livetg-b'] },
    /* ★ 2026-12-02（Andy：「以一般人視角 我是可以切換 plus pro 並且為貼近USER 上方的使用次數我可以更改」）站主身分預覽＋次數模擬（site/owner_preview.js）。
       只有站主／管理員看得到入口（頁首黃條「切換身分預覽」或左下 👁）；方案範本管不到 —— ownerOnly、四個方案都寫 false。*/
    { id: 'owner.preview', name: '身分預覽＋次數模擬（僅站主或管理員）', cat: 'global', def: true, kind: 'bool', adminOnly: true, ownerOnly: true,
      desc: '站主把自己這台瀏覽器切成訪客／註冊會員／Plus／Pro 看網站，並可改「今日已用次數」模擬用完；不寫入真實會員資料、不影響計數統計。對會員範本沒有作用', veil: [], mark: [], block: [] },
    { id: 'events', name: '今日事件中心', cat: 'global', def: true, kind: 'bool', desc: '新聞／法說／總經事件抽屜',
      veil: [['#side'], ['#ovEvents']], mark: [], block: ['#evToggle', '#mmEvents'] },
    /* ★ 2026-10-16 今日事件對訪客開放、累計 5 次（Andy：「今日事件開放，修正，但限制次數 5 次 Total」）。
       events.total＝「訪客最多能開啟今日事件幾次」，**累計、不是每日**（不歸零，存在 quota.js 的 TwQuota.total）。
       一次＝打開今日事件抽屜一次（桌機「事件」鈕、手機「⋯ → 今日事件」、總覽的今日事件卡每個瀏覽器分頁第一次看到算一次）；
       點新聞連結另有 news.open 的每日次數（沿用，不動）。滿了：抽屜內容換成「免費註冊」提示卡。
       defBy：訪客 5、註冊會員 999（＝不限；註冊會員依自己既有的每日額度，不受這個累計上限影響）；付費方案沒寫＝不限（max）。
       訪客不再吃 events 的「每日 N 次」（quota.js limited() 對訪客略過 events，改由這個累計上限管）。只擋畫面、非伺服器端。 */
    pickF('events.total', 'global', '今日事件開啟次數（訪客累計）', '次', 999, [0, 3, 5, 10, 20, 999], 5, 999,
      '訪客最多能打開今日事件幾次（累計、不歸零；一次＝打開抽屜一次）。滿了抽屜內容換成「免費註冊」提示。註冊會員與付費方案不受這個上限影響'),
    /* ★ 2026-11-09（P-1107-02 風險警示牌，Andy 點頭「02 05 03 04 06」）：交易所公布的注意股／處置股（上市＋上櫃，site/riskflag.js）。
       個股頁 K 線卡名稱下方一條琥珀色警示條（#riskBar）、自選清單角標、族群頁「本族群 N 檔處置中／注意」計數。
       四個方案都開、不設次數（提案建議層級：風險揭露不鎖）；沒有 limBy＝不計次、不進 METERED。
       route 寫個股／自選／族群頁三種路由；被管理者在 #admin/perm 關掉時：警示條、角標、族群計數三樣都不畫（veil 不掛：
       需開通卡最小也要兩百多 px 高，蓋在一條 42px 的警示條上會把 K 線卡撐開；風險揭露關掉就是不顯示，不做半遮）。
       體驗額度不預設（不在 GRANT_BAN，會出現在「編輯：新會員體驗」清單）。寄信提醒 risk.flag.mail 下一批（要動 Worker，需 Andy 同意）。*/
    { id: 'risk.flag', name: '風險警示牌（注意股／處置股）', cat: 'global', def: true, kind: 'bool',
      desc: '個股頁注意／處置警示條、自選清單角標、族群頁「N 檔處置中／注意」計數（交易所公告，上市＋上櫃）',
      qnote: '風險警示牌需開通', route: /^#(stock\/|watch|industry\/group\/)/, veil: [], mark: [], block: [] },
    /* ★ 2026-11-09（P-1107-04 族群同業估值位階，Andy 點頭「02 05 03 04 06」；site/peerval.js，資料 data/peer_val.json）：
       group.peerval＝族群頁（#industry/group/<gid>）族群總覽下面的位階表 #pvCard（本益比／淨值比／殖利率／營收 YoY／自身歷史，每格分位條、可排序）；
       stock.peerval＝個股頁總覽三欄卡片下面的小卡 #pvStock（「在○○族群同業中：本益比位於第 N 百分位」）。
       提案建議層級：註冊會員全開（它是「結論」，結論免費）；Plus 的匯出 CSV／自訂欄位是下一批。照 11-02 規則四個方案都寫值：
       訪客每日 3 次（limBy guest；族群表＝每個族群算一次、個股卡＝每一檔算一次，同一天重看不重算）、註冊會員／Plus／Pro 不限。
       用完：表／卡反灰＋一行字（qnote），不跳大卡。體驗額度不預設（不在 GRANT_BAN，會出現在「編輯：新會員體驗」清單）。*/
    { id: 'group.peerval', name: '族群同業估值位階表', cat: 'industry', def: true, kind: 'bool', limBy: { guest: 3 },
      desc: '族群頁的同業估值位階表：本益比、淨值比、殖利率、營收 YoY、自身歷史本益比，每格分位條、可排序（每個族群算一次）',
      qnote: '族群估值位階表今日 {n} 次已用完・免費註冊即可不限次數', route: /^#industry\/group\//, veil: [['#pvCard']], mark: [], block: [] },
    { id: 'stock.peerval', name: '個股頁：同業估值位階小卡', cat: 'stocktab', def: true, kind: 'bool', limBy: { guest: 3 },
      desc: '個股頁總覽「在○○族群同業中：本益比位於第 N 百分位」小卡（每一檔算一次）',
      qnote: '同業估值位階今日 {n} 次已用完・免費註冊即可不限次數', route: /^#stock\//, veil: [['#pvStock']], mark: [], block: [] },
    { id: 'theme', name: '主題外觀', cat: 'global', def: true, kind: 'bool', desc: '切換深淺色與版面風格（關掉時維持目前外觀）',
      /* 2026-10-10：手機帳號選單的「版面風格」三格（acctm4.js，只在 html.m4 畫）也照這個開關上鎖；那幾個節點桌機不存在，桌機不受影響 */
      veil: [], mark: ['#acctMenu .m4styrow > .t'], block: ['#themeBtn', '#mmTheme', '#t4Btn', '#t4Pop button', '#mmT4 button', '#acctMenu [data-m="sty"]'] },
    // ---- 選股探索（2026-10-05）：預設全開；要收費時管理者在 #admin/perm 關「訪客／免費會員」範本
    /* ★ 2026-10-12 Andy 第 12 點：「選股策略分頁限制觀看5次 篩選功能也是」→ 觀看每日 5 次（用完整頁反灰＋一行字）、篩選 5 次（explore.filter，用完反灰＋小字） */
    Object.assign(box('explore.page', 'explore', '選股策略頁（Strategy Lab）', ['#v-explore'], '策略卡片牆與完整名單（整頁）'), { limBy: { free: 5 }, qnote: '選股策略今日 {n} 次已用完・Plus 以上可增加' }),
    box('explore.chart', 'explore', '策略卡片牆', ['#slGrid'], '每個策略一張卡、前 3 檔與入選原因'),
    box('explore.combo', 'explore', '篩選條件與資料出處', ['.sl-info'], '每張卡的條件、計算方式、資料日期與出處'),
    box('explore.list', 'explore', '完整名單', ['.sl-ftbl'], '#explore/<策略> 全部符合的公司與原因欄'),
    // ---- ETF 專區（2026-10-05，site/etfpage.js）
    /* ★ 2026-10-12 Andy 第 13 點：「ETF總攬內子分頁限制3次觀看」→ ETF 總覽觀看每日 3 次（用完反灰＋一行字）＋分類分頁（etf.list.tab）3 個 */
    Object.assign(box('etf.list', 'etf', 'ETF 一覽', ['#etfListCard'], 'ETF 卡片清單、分類切換、殖利率與規模'), { limBy: { free: 3 }, qnote: 'ETF 總覽今日 {n} 次已用完・Plus 以上可增加' }),
    box('etf.popular', 'etf', '最受歡迎前 5 名', ['#etfPopCard'], '各分類內：受益人數週增加／近 20 日成交值前 5 名'),
    box('etf.rettop', 'etf', '報酬率前 5 名', ['#etfRetTopCard'], '各分類內：含息年化報酬前 5 名（跟著期間選擇）'),
    box('etf.yldtop', 'etf', '殖利率前 5 名', ['#etfYldCard'], '各分類內：近 12 個月殖利率前 5 名與平均填息天數'),
    box('etf.calendar', 'etf', '配息行事曆', ['#etfCalCard'], '7 欄月曆：除息日、配息金額、當次殖利率與填息天數'),
    /* ★ 2026-10-12 Andy 第 2 點：「今日財經 & 配息行事曆旁邊的資訊至多點擊 5次」→ 配息行事曆右邊那欄（除息一覽的列、明細裡的個股連結）每點一次算一次 */
    { id: 'etf.cal.click', name: '配息行事曆：點右側清單', cat: 'etf', def: true, kind: 'bool', limBy: { guest: 3, free: 5 }, qper: 'each', qunit: '點擊', qspent: true,
      qbtn: '今日 {n} 次已用完・Plus 以上可增加', qblock: ['#etfCalList tr[data-code]', '#etfCalList .plink'], qcount: ['#etfCalList tr[data-code]', '#etfCalList .plink'],
      qnoteAfter: '#etfCalToday', route: /^#etf\/cal/, desc: '配息行事曆右側清單點一列（看那一檔的配息明細）或點個股連結，每點一次算一次', veil: [], mark: [], block: [] },
    box('etf.returns', 'etf', '報酬比較（自選）', ['#etfRetCard'], '各分類內自選最多 8 檔，比較累積報酬、年化與殖利率'),
    /* ★ 2026-10-12 Andy 第 13 點：「報酬比較紅框處反灰色(圖三)」＝報酬比較標題列的「期間」下拉＋起訖日期 → 註冊會員關、整塊反灰（gray）＋旁邊小字 */
    { id: 'etf.ret.period', name: 'ETF 報酬比較：期間與起訖日期', cat: 'etf', def: true, defBy: { guest: false, free: false }, kind: 'bool', note: 'Plus 以上可調整期間',
      gray: ['#etfRngBox'], desc: '報酬比較標題列的期間下拉與起訖日期（關掉：反灰、點不動，停在預設期間）', veil: [], mark: [], block: [] },
    // ---- 財報日曆（2026-10-05，site/earnings.js）：預設全開；要收費時管理者在 #admin/perm 關範本
    box('earn.page', 'earnings', '財經日曆頁（整頁）', ['#v-earnings'], '月曆與右側分析面板（整頁）'),
    box('earn.cal', 'earnings', '行事曆月曆', ['#earnCalCard'], '月曆（公司財報／公司法說／FED 消息）與右側分析面板'),
    /* ★ 2026-10-12 Andy 第 2 點：「今日財經 & 配息行事曆旁邊的資訊至多點擊 5次」＋稍早「像是日曆點擊一個標題就會消耗一次」→
       月曆格子裡的事件標題、右側「本週重點」「之後的公司法說」等清單，每點一列算一次（qcount，quota.js 捕獲點擊）。用完：標題與清單反灰、點了沒反應，月份列旁邊一行小字。*/
    { id: 'earn.click', name: '財經日曆：點事件標題／右側清單', cat: 'earnings', def: true, kind: 'bool', limBy: { guest: 3, free: 5 }, qper: 'each', qunit: '點擊', qspent: true,
      qbtn: '今日 {n} 次已用完・Plus 以上可增加', qblock: ['#earnGrid .chip', '#earnPanel .erow'], qcount: ['#earnGrid .chip', '#earnPanel .erow'],
      qnoteAfter: '#earnToday', route: /^#earnings/, desc: '月曆上的事件標題、右側清單的每一列，點一次算一次（回本週重點、切分類不算）', veil: [], mark: [], block: [] },
    /* ★★ 2026-11-09（Andy 點頭 P-1107-03「我的持股曝險」；11-02 規定：新加入的使用者功能一律先登記功能鍵與次數）：
       portfolio.exposure 整頁（#portfolio）：每日次數，一次＝這個瀏覽器分頁進來一次；訪客 3、註冊會員 5（limBy，plan_presets.js 同步）、Plus 50、Pro 不限。
         用完：整頁反灰＋一行字（qnote），有體驗額度時多一顆「繼續看」。擁有者／管理員不受限。算進全站共用每日額度（METERED）。
       portfolio.size 持股檔數上限（limit）：訪客 5、註冊會員 10、Plus 30、Pro 50。只擋「新增」，已經輸入的不刪（降級的人清單不會不見）。
       portfolio.import 匯入 CSV（bool）：Plus、Pro 才有，省掉逐檔打字；訪客／註冊會員一樣能逐檔輸入或從自選一鍵帶入，只是慢（提案：用「省時間」分層，不用資料量分）。
       ⚠ 持股只存在使用者自己的瀏覽器（localStorage），不送後端、不進 repo；所以沒有「雲端同步」這個鍵（提案裡 Plus 的雲端同步等隱私權政策，第一版不做）。
       體驗額度不替 Andy 預設：不在 GRANT_BAN，會自動出現在「編輯：新會員體驗」清單。 */
    { id: 'portfolio.exposure', name: '我的持股曝險（整頁）', cat: 'portfolio', def: true, kind: 'bool', desc: '輸入持股後，看各族群的曝險比重，以及該族群近 5／20 日的資金占比與輪動狀態（持股只存在使用者自己的瀏覽器）', limBy: { guest: 3, free: 5 },
      qnote: '我的持股曝險今日 {n} 次已用完・Plus 以上可增加', route: /^#portfolio/, veil: [['#v-portfolio']], mark: [], block: [] },
    { id: 'portfolio.size', name: '持股檔數上限', cat: 'portfolio', def: 10, defBy: { guest: 5, free: 10, plus: 30, pro: 50 }, kind: 'limit', max: 100, unit: '檔', opts: [0, 3, 5, 10, 20, 30, 50, 100],
      desc: '我的持股頁最多能輸入幾檔（已經輸入的不會被刪，只是不能再加）', veil: [], mark: [], block: [] },
    { id: 'portfolio.import', name: '持股匯入 CSV', cat: 'portfolio', def: false, defBy: { plus: true, pro: true }, kind: 'bool', desc: '一次貼上或選檔匯入「代號,股數」多檔持股（省掉逐檔輸入）；逐檔輸入與從自選帶入所有人都能用',
      route: /^#portfolio/, veil: [], mark: [], block: ['#pfImp'] },
    // ---- 自選
    box('watch.page', 'watch', '自選清單頁', ['#v-watch'], '自選分頁（整頁）'),
    /* ★ 2026-10-07（Andy：「註冊可以自選一個分頁且10檔股票…plus 可以新增5個分頁、pro 可以不限分頁」，docs/quota_plan.md）：
       def 改成免費會員的值（1 頁／每頁 10 檔）；Plus 5 頁／50 檔、Pro「不限」由 account-api 種範本時寫進 feats。
       「不限」實作上是硬上限：分頁 50、每頁 200 檔（max；admin 選單最後一格顯示「不限」）—— 前端、Worker 都守這兩個數，
       免得一份清單長到拖慢同步。opts＝管理頁下拉的選項（不必列出 0～200 每一個數）、unit＝顯示單位。
       ⚠ 連不到會員伺服器（TwPerm src＝default）時 watchlists.js 退回舊的 5 頁／50 檔 —— 寧可多給，不要誤鎖（perm.js 同一個原則）。*/
    { id: 'watch.tabs', name: '自選分頁數上限', cat: 'watch', def: 1, kind: 'limit', max: 50, unit: '頁', opts: [0, 1, 2, 3, 5, 10, 20, 50],
      desc: '最多能建幾頁自選清單（已經建好的不會被刪，只是不能再新增）', veil: [], mark: [], block: [] },
    { id: 'watch.size', name: '每頁自選檔數上限', cat: 'watch', def: 10, kind: 'limit', max: 200, unit: '檔', opts: [0, 5, 10, 20, 30, 50, 100, 200],
      desc: '每一頁自選清單最多放幾檔（已經放的不會被刪，只是不能再加）', veil: [], mark: [], block: [] },
    /* ★ 2026-10-27（Andy 拍板 T-4「自選日報＋自設提醒」，docs/marketing/tier_plan_1027.md W7；「原有的參數設定不可以動」→ 兩個都是新鍵）：
       watch.digest 自選日報（Pro）：每天盤後把「你自選的股票今天發生什麼」彙整成一則站內通知＋自選頁一張表，只列事實（收盤價量、法人買賣超、月營收、公告事件）。
       watch.alert 自設提醒條數：註冊會員 1、Plus 5、Pro 20（11-02 Andy 改：Pro 先給 20 條；硬上限仍 200，管理頁可再調；新會員體驗期間視同 Plus＝5，見 perm.js）；條件一律使用者自己設，站方不提供任何預設條件。
       defBy＝範本沒寫這一鍵時依身分的預設（account-api 的 ALERT_DEF 同一組數）；日報預設只有 Pro 開，其他付費範本沒寫＝關。 */
    { id: 'watch.digest', name: '自選日報', cat: 'watch', def: false, defBy: { pro: true }, kind: 'bool',
      desc: '每天盤後依你的自選清單整理「今天發生什麼事」（收盤價量、法人買賣超、月營收、公告事件），放進通知鈴鐺；只列事實，不含評分或建議', veil: [], mark: [], block: [] },
    { id: 'watch.alert', name: '自設提醒條數', cat: 'watch', def: 1, defBy: { guest: 0, free: 1, plus: 5, pro: 20 }, kind: 'limit', max: 200, unit: '條', opts: [0, 1, 3, 5, 10, 20, 50, 200],
      desc: '最多能設幾條自己的提醒條件（營收公布、法人連買／連賣、收盤價高於／低於、除息前 N 天），條件成立時通知鈴鐺會響；已經設好的不會被刪，只是不能再新增', veil: [], mark: [], block: [] }
  ];

  /* ---- 全站權限矩陣 2026-10-08（docs/perm_matrix_1008.md §6；Andy 10-08 原話見那份文件）新增的功能鍵 ----
     兩種：
     ① 動作計次（act）：每日 N 次存在範本的 lims（跟其他功能的「每日瀏覽次數」同一個欄位、同一顆 ∞／N/日 徽章），
        計數在 site/quota.js 的 TwQuota.act(功能鍵, 單位, 對象)，單位＝tab／filter／drill／obj（矩陣 §2）。開關 def:true，
        關掉或次數 0＝不能用。veil 空：這些是「點了才算」的動作，沒有一整塊要蓋，擋下時跳置中卡片。
     ② 同時選取上限（pick）：kind:'limit'，存在 feats；defBy＝範本沒寫時依身分的預設（訪客／註冊會員），付費範本沒寫＝不限（max）。
        不用單一 def：線上的 Plus／Pro 範本沒有這些鍵，只給一個 def 不是訪客沒被擋、就是付費會員被誤擋。
     Worker（account-api）只驗鍵的格式與整數範圍，所以新增鍵**不必重新部署 Worker**。*/
  function act(id, cat, name, unit, desc) { return { id: id, name: name, cat: cat, def: true, kind: 'bool', act: unit, desc: desc, veil: [], mark: [], block: [] }; }
  function pickF(id, cat, name, unit, max, opts, g, fr, desc) { return { id: id, name: name, cat: cat, kind: 'limit', unit: unit, max: max, def: max, opts: opts, defBy: { guest: g, free: fr }, desc: desc, veil: [], mark: [], block: [] }; }
  /* ★ 2026-10-12（Andy 註冊會員逐頁權限表；docs/perm_free_1012.md）：下面幾項加 quiet()＝用完不跳卡片，改成「反灰＋旁邊一行小字、點了沒反應」
     （Andy 10-10：「這種訊息不要用跳出的方式表示，功能反灰旁邊備註就好」）。qspent＝今天用完就反灰 qblock 的鈕（qkey 有寫的話，今天算過的對象不反灰）；
     act() 碰到 qspent 的功能用完時回 false 但不跳卡（quota.js）。limBy＝範本 lims 沒寫時的每日次數（跟 plan_presets.js 註冊會員一致）。*/
  const quiet = (f, o) => Object.assign(f, { qspent: true, qbtn: '今日 {n} 次已用完・Plus 以上可增加' }, o);
  LIST.push(
    /* 第 3 點「右手邊長條圖…限制點擊5次」：資金分流樹右欄排名（點一列＝下鑽那個族群）與圖上點族群，每日 5 個族群 */
    quiet(act('flow.sankey.drill', 'flow', '分流樹下鑽個股', 'drill', '資金分流樹點族群展開成個股（右欄變族群內個股排行）；每日次數用完只能看全部族群那一層（資金流向排名）。同一族群同一天重點不重算'),
      { limBy: { free: 10 }, qblock: ['#sankeyRank .skr-r[data-gid]', '#flowSankeyCard .rotfilter[data-for="sankey"] .ddopt [data-g]'], qnoteAfter: '#sankeyRank .skr-tab, #sankeyPanel > .hh', route: /^#flow\/sankey/,
        qkey: (el) => { const g = el.dataset.g || el.dataset.gid; return g ? 'drill.' + g : null; } }),
    /* 第 4 點「族群 × 法人 篩選 限制點擊5次」 */
    quiet(act('flow.inst.filter', 'flow', '族群×法人族群篩選', 'filter', '族群×法人左上「族群」下拉每選一個族群算一次（同一族群同一天不重算；選「全部族群」不算）'),
      { limBy: { free: 5 }, qblock: ['#flowInstCard .ddrow[data-for="instGroups"] .rotdd[data-dd="group"] .ddbtn'], qbtnAt: '.rotdd', qfree: '.rotdd.open', route: /^#flow\/inst/ }),
    act('earn.tab', 'earnings', '財經日曆切分頁', 'tab', '月曆切到其他月份（回本月不算）'),
    /* 第 12 點「選股策略…篩選功能也是」5 次 */
    quiet(act('explore.filter', 'explore', '選股策略篩選', 'filter', '子標籤勾選的每一組不同條件算一次（清除不算）'), { limBy: { free: 5 }, qblock: ['#slTagDd', '#v-explore input[data-tag]'], qnoteAfter: '#slTagDd', route: /^#explore/ }),
    /* ★ 2026-12-05 策略選股 v2 第 D 批（規劃書第四節，Andy「照建議」）：回測每日次數 訪客 0／註冊 5／Plus 30／Pro 不限（presets 不寫＝不限）；同一組條件＋期間＋出場設定同一天只算一次 */
    quiet(act('explore.bt.run', 'explore', '策略回測次數', 'filter', '「我的策略」頁按「回測」：同一組設定同一天只算一次；訪客不可用'), { limBy: { free: 5 }, qblock: ['#xbRun'], qnoteAfter: '#xbWhy', route: /^#explore/ }),
    act('etf.calendar.tab', 'etf', '配息行事曆切分頁', 'tab', '配息行事曆切到其他月份（本月不算）'),
    /* 第 13 點「ETF總攬內子分頁限制3次觀看」：分類分頁（配息型／市值型…）每日 3 個（同一分類同一天不重算；進來預設那一個不算） */
    quiet(act('etf.list.tab', 'etf', 'ETF 一覽分類分頁', 'tab', 'ETF 總覽的分類分頁（股票型／債券型…）點一個不同的算一次'),
      { limBy: { free: 3 }, qbtn: '今日 {n} 個分頁已用完・Plus 以上可增加', qblock: ['#etfCatSeg button[data-v]'], qnoteAfter: '#etfCatSeg', route: /^#etf(\/list)?([/?]|$)/,
        qkey: (el) => (el.classList.contains('on') ? null : 'tab.' + el.dataset.v) }),
    act('etf.list.filter', 'etf', 'ETF 一覽篩選', 'filter', 'ETF 一覽的排序條件（成交值／規模／殖利率／漲跌）換一個不同的算一次'),
    /* 第 15 點「週期統計…篩選功能10次」：換排序月份、最強／最弱／平均線 */
    quiet(act('season.pick', 'market', '週期統計切換對象', 'obj', '週期統計換排序月份或換看哪幾個族群（最強／最弱／平均線）'), { limBy: { free: 10 }, route: /^#season/,
      qblock: ['#seasonPick button', '#seasonHeatHead button[data-m]'], qnoteAfter: '#seasonPick, #seasonNum, #seasonRows, #seasonView',
      qkey: (el) => (el.classList.contains('on') ? null : el.dataset.m ? 'obj.m.' + el.dataset.m : 'obj.p.' + el.dataset.v) }),
    /* 第 16 點「搜尋功能限制10次」：左上搜尋框每「從搜尋結果進一檔個股」算一次（app.js 搜尋的 go() 呼叫 TwQuota.use）；
       用完：搜尋框反灰、打不了字（readOnly），旁邊一行小字；其他地方點個股照常。 */
    { id: 'search', name: '搜尋股票', cat: 'global', def: true, kind: 'bool', limBy: { guest: 10, free: 20 }, qper: 'each', qunit: '搜尋', qspent: true,
      qbtn: '今日搜尋 {n} 次已用完・Plus 以上可增加', qblock: ['#q'],
      desc: '左上搜尋框（輸入代號／簡稱）從結果進個股頁，每進一檔算一次', veil: [], mark: [], block: [] },
    /* 2026-10-10 Andy：「新增 "事件" 觀看次數 10 次 點擊新聞連結」→ 今日事件面板（側欄「事件」打開的右側抽屜；手機總覽的今日事件卡）
       點新聞標題開外部連結才算一次；同一則同一天重點不重扣（單位＝obj.<網址雜湊>）；瀏覽標題不扣。實作在 site/quota.js 檔尾。*/
    /* 2026-10-12 Andy 第 1 點：「今日事件限制點擊連結次數至多5次」→ 註冊會員 10 → 5（limBy＝範本沒寫時也照 5）；用完的樣子沿用 10-10（反灰＋清單上方一行小字） */
    Object.assign(act('news.open', 'global', '今日事件：點新聞連結', 'obj', '今日事件面板點新聞標題開原文（外部網站）算一次；同一則同一天重點不重算，只看標題不算'), { limBy: { guest: 3, free: 5 } }),
    pickF('mkt.grp.pick', 'market', '市場明細族群篩選上限', '個', 999, [0, 3, 5, 10, 20, 30, 50, 999], 5, 10, '漲跌分佈「族群」篩選同時最多勾幾個（右邊清單不限制）'),
    pickF('explore.list.n', 'explore', '選股完整名單顯示檔數', '檔', 999, [0, 3, 5, 10, 20, 50, 100, 999], 5, 999, '完整名單最多顯示前幾檔'),
    /* ★ 2026-12-05 策略選股 v2（Andy「照建議」）：「我的策略」頁籤數（不含主頁）：訪客 0／註冊 2／Plus 5／Pro 10；舊 explore.params.n（可調參數的卡數）併入這個鍵與 explore.combo.custom，不再另計。體驗額度不預設（Follow Andy 設定） */
    pickF('explore.my.n', 'explore', '我的策略頁籤數', '個', 10, [0, 1, 2, 3, 5, 10], 0, 2, '策略選股「我的策略」頁籤最多幾個（不含主頁；刪除後可再新增）'),
    /* ★ 2026-12-05 explore.bt.span：回測期間上限（年）：訪客 0／註冊 1／Plus 3／Pro 5；指定日期的跨度也不得超過 */
    /* ★ 2026-12-05 策略選股 v2 第 E 批 explore.bt.csv：回測單檔明細的「匯出 CSV」（逐筆交易）：訪客 0／註冊 0／Plus 可／Pro 可（⚠ 待 Andy 拍板，暫照規劃書「進階功能 Plus 以上」） */
    { id: 'explore.bt.csv', name: '回測逐筆交易匯出 CSV', cat: 'explore', def: false, defBy: { plus: true, pro: true }, kind: 'bool',
      desc: '策略選股回測結果點某一檔展開單檔明細後，「匯出 CSV」把該檔逐筆交易（進出場日價、漲幅、持有天數、出場原因）存成 Excel 能開的檔案', veil: [], mark: [], block: [] },
    /* ★ 2026-12-07 第七輪 T explore.bt.save：回測區「儲存策略」鈕（存成「我的策略」新分頁；張數仍受 explore.my.n 限制）：訪客 0／註冊 可／Plus 可／Pro 可；體驗額度不預設 */
    { id: 'explore.bt.save', name: '回測後儲存策略', cat: 'explore', def: false, defBy: { free: true, plus: true, pro: true }, kind: 'bool',
      desc: '策略選股回測結果右下的「儲存策略」：只有按下才把目前條件存成一個新的「我的策略」分頁，顯示在頁首分頁與主頁；可存幾個仍看「我的策略頁籤數」', veil: [], mark: [], block: [] },
    /* ★ 2026-12-08 explore.bt.cmp：回測績效圖「比較標的」最多幾檔（預設 0050）：訪客 0／註冊 3／Plus 3／Pro 3；體驗額度不預設 */
    pickF('explore.bt.cmp', 'explore', '回測比較標的檔數', '檔', 3, [0, 1, 2, 3], 0, 3, '策略選股回測績效圖可同時疊幾檔比較標的（買進持有，起點 100）'),
    pickF('explore.bt.span', 'explore', '回測期間上限', '年', 5, [0, 1, 3, 5], 0, 1, '策略選股「我的策略」回測最長可選幾年（指定日期的起訖跨度也受限）'),
    pickF('explore.combo.custom', 'explore', '自訂組合篩選可用條件數（每個我的策略頁四個面向合計）', '條', 999, [0, 1, 4, 8, 12, 999], 0, 4, '選股策略「自訂組合篩選」：四個面向（基本／技術／籌碼／消息）所有條件加總最多幾條（含時間週期／期間）'),
    pickF('explore.combo.notify', 'explore', '自訂組合名單變動通知', '個分頁', 5, [0, 1, 5], 0, 5, '選股策略「自訂組合篩選」的「符合名單有變動時通知我」：最多可對幾個分頁（四個面向＋全部）開啟（新進／移出公司時推鈴鐺通知）'),
    pickF('mkt.cand.n', 'market', '今日關注顯示檔數', '檔', 999, [0, 3, 5, 10, 20, 50, 999], 3, 10, '今日關注名單最多顯示前幾檔'),
    pickF('etf.returns.n', 'etf', '報酬比較自選檔數', '檔', 20, [0, 3, 5, 8, 10, 20], 0, 3, '報酬比較同時最多比幾檔（20＝硬上限）'),
    /* 2026-10-10 Andy：「ETF 試算 註冊的免費會員 改成只能看 5 次，上面參數都不可以調整（包含複利表）」→ 註冊會員改成開＋每日 5 次（plan_presets lims），
       參數鎖另外一個鍵 etf.inc.params（下一行）。*/
    /* ★ 2026-10-12 Andy 第 14 點：「現金流試算 子分頁只能看3次」→ 註冊會員每日 5 → 3 次（limBy 跟範本一致） */
    { id: 'etf.cashflow', name: 'ETF 現金流試算', cat: 'etf', def: true, kind: 'bool', route: /^#etf\/inc/, desc: '月配／複利現金流試算（註冊會員每日 3 次、只看預設參數；Plus 以上可自訂參數）', veil: [['#etfInc']], mark: ['#etfSub button[data-v="inc"]'], block: [],
      limBy: { free: 3 }, qnote: '現金流試算今日 {n} 次已用完・Plus 以上可增加' },
    /* 參數鎖：關掉 → 月配與複利試算表上方所有參數（目標、金額、範圍、二代健保、報酬期間、單檔／組合分頁、右側勾選清單、複利的對象／起始日／自訂標的）
       停用、只顯示預設值算出來的結果，旁邊一顆「🔒 升級可自訂參數」→ 升級卡。排序、圖表互動、看細節照常。實作在 site/etfpage.js（incParamsOk）。
       defBy：範本沒寫時訪客關、註冊會員關，付費範本沒寫＝開（跟 heat.link 同一套，不必先按「套用建議方案」也照身分生效）。
       體驗額度打開 etf.cashflow 的那天（TwGrants.open）＝當作已開通，參數也一起放開。*/
    /* 2026-10-11（DECISIONS #354）：三個 ETF 新鍵註冊會員改成開＋每日 3 次（limBy），訪客照舊關。計數都在 site/etfpage.js（qper:'each'）：
       參數＝改一次算一次（連續拖拉／打字 1.5 秒內算同一次）；報酬比較＝下拉打開一次之內改選算一次；複利試算表＝每打開一次算一次。
       用完：參數整組反灰＋「今日 3 次已用完・Plus 以上可增加」（停在目前的條件，不退回預設）、加入比較反灰＋小字、複利分頁鈕反灰＋小字。*/
    /* ★★ 2026-10-12 Andy 第 14 點：「子分頁內紅框處反灰色(圖4) 單檔ETF 右側篩選不開放使用」→ 蓋掉 10-11 的「開＋每日 3 次」：註冊會員改回關
       （defBy free:false、拿掉 limBy）。紅框＝整條參數列（目標年領／月領、金額、範圍、二代健保、報酬期間）；右側篩選＝搜尋框、配息頻率標籤、勾選清單 —— 都在 etfpage.js 的參數鎖範圍內。*/
    { id: 'etf.inc.params', name: 'ETF 試算自訂參數', cat: 'etf', def: true, kind: 'bool', defBy: { guest: false, free: false }, qper: 'each', qunit: '調參數', route: /^#etf\/inc/,
      desc: '現金流試算（月配＋複利）上方參數可以調整（關掉：參數鎖住、只看預設條件的結果，點了跳升級卡；排序照常）', veil: [], mark: [], block: [] },
    /* 2026-10-10 Andy 00:4x：「ETF 報酬比較 與 複利試算表 不開放此會員等級」（＝註冊會員；訪客本來就更嚴）。
       用新鍵＋defBy（訪客、註冊會員預設關，付費範本沒寫＝開），不改舊的 etf.returns —— 正式站範本裡 etf.returns 已經明寫 true，
       改舊鍵要管理者先按「套用建議方案」才生效；新鍵範本裡沒寫，部署後就照身分生效。
       報酬比較：只蓋內容（#etfRetBody），卡片標題留著讓人知道有這功能；標題列的「加入比較」「含息／不含息」反灰、點了沒反應（etfpage.js）。
       複利試算表：月配試算表照舊（每日 5 次＋參數鎖），「複利試算表」分頁鈕反灰＋小字，點進去原位置反灰示意＋一行字。
       ★ 同日 Andy：「這種訊息不要用跳出的方式表示，功能反灰旁邊備註就好」→ note／qnote＝qcard 的 inline 備註模式（note 跟 perm.js 備註模式同一個欄位名）（一行字，不是大卡、不彈出）。*/
    { id: 'etf.cmp', name: 'ETF 報酬比較（付費）', cat: 'etf', def: true, kind: 'bool', defBy: { guest: false }, limBy: { free: 3 }, qper: 'each', qunit: '改選',
      qbtn: '今日 {n} 次已用完・Plus 以上可增加', qblock: ['#etfCmpDD .ddbtn'], qbtnAt: '#etfCmpDD', qfree: '.rotdd.open',
      desc: 'ETF 總覽下方「報酬比較」卡的內容（累積報酬走勢、年化報酬率橫條、明細表）；關掉：標題留著、內容蓋需開通卡', veil: [['#etfRetBody']], mark: [], block: [], note: 'Plus 以上可查看' },
    { id: 'etf.inc.comp', name: 'ETF 複利試算表', cat: 'etf', def: true, kind: 'bool', defBy: { guest: false }, limBy: { free: 3 }, qper: 'each', qunit: '打開', route: /^#etf\/inc/,
      desc: '現金流試算的「複利試算表」分頁（配息再投入回測）；關掉：分頁鈕掛 🔒，點進去整塊蓋需開通卡', veil: [['#incPX']], mark: [], block: [], note: 'Plus 以上可查看' },
    /* 2026-10-08 Andy：「熱力圖如果不是付費會員 都不能有點擊連結功能，但如果是才可以點擊連結到其他分頁」。
       全站樹狀熱力圖（總覽資金熱力圖／熱門題材、熱力圖產業頁／題材頁、各自的放大視窗）點方塊「跳到其他分頁」只有開著才行；
       頁內展開（題材頁點方塊開下方剖析圖、總覽熱門題材換成分股）不受這個開關管，照矩陣次數走。實作在 site/quota.js（heatLinkOk）。
       defBy：範本沒寫時訪客關、註冊會員關，付費範本沒寫＝開。*/
    /* 2026-10-10 Andy：「總攬資金輪盤不開放跳要連結」「plus 之後會 總攬所有點擊都可以有連結功能」→ 同一個鍵擴大成「總覽上所有跳到其他分頁的點擊」
       （資金輪盤說明框「進族群頁 →」、分流樹節點、法人連結、提示框裡的個股…），不另開 ov.link：
       Andy 10-08 的熱力圖跳頁本來就是 Plus 以上，同一個身分界線用同一個開關，管理區只需撥一個。id 不改（改了範本存的值歸零）。*/
    /* 2026-10-11（DECISIONS #354）：註冊會員改成開＋每日 3 次（limBy），每「真的跳過去一次」算一次（quota.js heatLinkUse）；
       用完＝跟沒權限同一個樣子：總覽單純點擊無效、有字的跳頁鈕反灰＋「今日跳轉 3 次已用完」；其他頁的熱力圖照 10-08 跳卡（標題寫次數用完）。*/
    /* ★★ 2026-10-12 Andy 第 5 點：「熱力圖都限制跳連結功能，但切記不要跳需要升級會員資訊，頂多沒反應 這不限次數觀看」→ 蓋掉 10-11 的「開＋每日 3 次」：
       註冊會員改回關（defBy free:false、拿掉 limBy）。沒權限＝點了沒反應（quota.js heatGo 2026-10-12 起全站安靜）；熱力圖本身看不限次數。*/
    { id: 'heat.link', name: '總覽／熱力圖點擊跳頁', cat: 'heatmap', def: true, kind: 'bool', defBy: { guest: false, free: false }, qper: 'each', qunit: '跳轉',
      desc: '總覽上任何點擊跳到其他分頁（族群、題材、個股、市場明細…）與全站熱力圖點方塊跳頁（關掉：頁內展開、提示框、縮放照常，點了跳升級卡、網址不動）', veil: [], mark: [], block: [] },
    { id: 'etf.top3', name: 'ETF 總覽上方三張卡（共用次數）', cat: 'etf', def: true, kind: 'bool', desc: '最受歡迎／報酬率／殖利率前 5 三張卡共用一個每日次數（看一次＝這個分頁打開一次）', veil: [['#etfTri']], mark: [], block: [] }
  );

  /* ---- 瀏覽次數（admin-v3，2026-10-05，蓋掉 sub-v1 的三個 quota.* 開關）
     Andy：「每個功能後面加『瀏覽次數』上限欄位」—— 上限不再是三個獨立的功能，而是**每個功能各自的一個欄位**
     （存在範本的 lims，跟開關 feats 分開；Worker 的 plans.lims，見 worker.js admin-v3 區塊）。
     語意沿用 sub-v1：留空＝不限、0＝不能看、N＝每日 N 次（計數與遮罩在 site/quota.js）。
     原本 quota.stock「個股頁每日檔數」需要一個「整個個股頁」的功能來掛上限 → 新增 stock.page（route 限定 #stock/ 才算）。
     quota.ai → stock.ai 的上限、quota.theme → heat.detail 的上限，不另設功能。 */
  LIST.push({ id: 'stock.page', name: '個股頁（整頁）', cat: 'stocktab', def: true, kind: 'bool', route: /^#stock\//, limBy: { guest: 5, free: 20 },   // 2026-11-10 冷啟動：訪客 5 檔、註冊會員（試營運期額度）20 檔
    desc: '整個個股頁（關掉＝個股頁蓋鎖頭；設瀏覽次數＝一天能看幾檔，同一檔重複看不重算）', veil: [['#v-industry']], mark: [], block: [] });

  /* ★ 2026-10-07「全站共用每日額度」（quota.all，docs/quota_plan.md、docs/plan_tiers_1007.md）：哪些功能算「研究頁」、會吃共用額度。
     清單＝方案草案裡訪客要計次的那 41 項（總覽、產業地圖首頁、事件、自選、工具類不算 —— 那些是鉤子或不是「看資料」）。
     共用額度存在範本的 dq 欄位（account-api 每日額度區塊；TwPerm.lim('quota.all') 讀它），不是一個開關 —— 所以這裡不另外列一項「quota.all」，
     不然 #admin/perm 會把它畫成一顆開關。單位＝這一頁（site/quota.js 的 pageKey：個股代號／剖析圖／題材／族群／一次造訪）。*/
  var METERED = ["earn.cal", "earn.page", "etf.calendar", "etf.list", "etf.popular", "etf.rettop", "etf.yldtop", "explore.chart", "explore.combo", "explore.list", "explore.page", "flow.conc", "flow.inst", "flow.rot", "flow.sankey", "heat.detail", "heat.market", "heat.theme", "ind.diagram", "ind.groups", "ind.rel", "mkt.cand", "mkt.credit", "mkt.fut", "mkt.inst.day", "mkt.ma", "mkt.streak", "mkt.updown", "ov.fear", "portfolio.exposure", "season.month", "stock.ai", "stock.basics", "stock.dividend", "stock.holders", "stock.inst", "stock.k_day", "stock.k_hour", "stock.margin", "stock.news", "stock.overview", "stock.page", "stock.profit", "stock.revenue", "stock.tags", "stock.tick"];
  METERED.forEach(function (id) { var f = LIST.filter(function (x) { return x.id === id; })[0]; if (f) f.metered = true; });

  /* ★ 2026-10-10（網頁手機同步稽核 7-1、Andy 10-10 經手機 session 轉達）：側欄子分頁 → 功能鍵。
     市場明細、ETF 改成側欄子分頁之後，mark 掛在頁內那排（#mktSeg2、#etfSub）—— 電腦版那排藏起來，🔒 就看不到了。
     sub 列的是 layout4.js SUBS 的子項代號（.l4subtab[data-l4sub]）；perm.js 依它在側欄那格掛同款 🔒（mark：照樣點得進去，進去看到的是原本的鎖法）。
     這一條**不看 route**：側欄在每一頁都看得到，鎖頭要一直掛著（mark／veil 的 route 只管「這一頁」的區塊）。
     手機頁首子分頁（mobile4.js .m4subtabs button[data-sub]）的代號是同一套（另多 etf-cx＝複利試算），手機可以用 TwFeatures.bySub() 查，不必另寫對照表。 */
  var SUB_OF = {
    'flow.rot': ['flow-rotation'], 'flow.sankey': ['flow-sankey'], 'flow.inst': ['flow-inst'],
    'heat.market': ['heat-industry'], 'heat.theme': ['heat-theme'],
    'mkt.updown': ['mkt-updown'], 'mkt.streak': ['mkt-inst'], 'mkt.ma': ['mkt-ma'], 'mkt.cand': ['mkt-cand'],
    'mkt.credit': ['mkt-credit'], 'mkt.fut': ['mkt-fut'], 'flow.conc': ['flow-conc'],   // 2026-11-02 新鍵；flow-conc 是手機頁首子分頁（桌機側欄沒有這一格，perm.js 找不到就不掛）
    'etf.calendar': ['etf-cal'], 'etf.list': ['etf-list'], 'etf.cashflow': ['etf-inc'], 'etf.inc.comp': ['etf-cx']
  };
  /* ★ 2026-10-16 精選文章分級（Andy：「精選貼文限制給 Pro 可以看，Plus 只能所有類別共 5 篇，其他的只能看到標題」）。
     art.read.n＝「最多能讀幾篇全文」，**累計、不是每日**（比 etf.returns.n 這類同時選取上限多一層：數的是「已經打開過的不同文章」，存在 quota.js 的 TwQuota.total，永遠不歸零）。
     defBy：訪客 0、註冊會員 0（只看標題與分類）、Plus 5（範本沒寫也生效，不必先按「套用建議方案」）；Pro 與其他付費方案沒寫＝不限（max）。
     0＝只看標題；5＝跨所有分類（比比快訊／產業鏈／知識）合計最多 5 篇，同一篇重讀不重算、打開過的永遠能讀；max(999)＝不限。
     計數與畫面在 site/articles.js；只擋畫面、非伺服器端（文章 JSON 是公開檔，見 quota.js total 的說明）。 */
  LIST.push(Object.assign(pickF('art.read.n', 'articles', '精選文章可讀全文篇數（累計）', '篇', 999, [0, 1, 3, 5, 10, 20, 50, 999], 0, 0,
    '精選文章全文最多可讀幾篇（所有分類合計、累計不歸零、同一篇重讀不重算）。0＝只看標題與分類；超過的文章只顯示標題與升級提示。擁有者／管理員不受限'),
    { defBy: { guest: 0, free: 0, plus: 5 } }));
  /* ★ 2026-12-04 IG 私訊訪客（Andy：「若他是訪客，由私訊連結點入，還是可以看到其他文章和其他功能，但就是會限制文章數量」）：
     訪客帶有效私訊憑證（?tc= 比對成功、記在這台裝置）→ 可逛頻道清單與其他文章，頻道單篇全文每天最多 N 篇（同一篇同一天重看不重算、私訊連的那篇不算）。
     超過 → 單篇頁換成註冊卡。伺服器（workers/account-api/articles.js dmUse）用訪客編號＋IP 雜湊同步計數，前端本機也記一份（沒會員 API 時照擋）。
     art.ch.tech／art.ch.tech.text 的遮罩選擇器加 :not([data-dm="1"])：私訊訪客的頻道清單不吃這兩個鍵（訪客範本仍是關，沒憑證的訪客照舊看不到）。
     defBy：訪客 3（數字待 Andy 拍板）；註冊會員以上不適用（登入後照會員規則）＝999 不限。 */
  LIST.push(Object.assign(pickF('art.dm.n', 'articles', 'IG 私訊訪客每日可讀頻道文章篇數', '篇', 999, [0, 1, 3, 5, 10, 20, 999], 5, 999,
    '從 IG 私訊連結進站、還沒登入的訪客，每天可讀幾篇頻道文章全文（同一篇同一天重看不重算；私訊連的那一篇不算）。超過顯示註冊卡；登入會員不受這個上限'),
    { defBy: { guest: 3, free: 999 } }));
  LIST.forEach(function (f) { if (SUB_OF[f.id]) f.sub = SUB_OF[f.id]; });
  function bySub(k) { return LIST.filter(function (f) { return (f.sub || []).indexOf(k) >= 0; }).map(function (f) { return f.id; }); }

  var BY = {};
  LIST.forEach(function (f) { BY[f.id] = f; });
  /* 範本沒寫這一項時的值：有 defBy（同時選取上限）就依範本代號（guest／free；其他＝付費）挑，沒有就是 def */
  function defOf(f, plan) { return f && f.defBy && Object.prototype.hasOwnProperty.call(f.defBy, plan) ? f.defBy[plan] : f ? f.def : undefined; }
  function defaults(plan) { var o = {}; LIST.forEach(function (f) { o[f.id] = defOf(f, plan); }); return o; }
  /* ★ 2026-10-11（DECISIONS #354）每日次數的預設：範本的 lims 沒寫這一項時，依範本代號（目前只有 free）給每日 N 次。
     為什麼要有：Andy 把註冊會員的 ▶ 播放、今日關注…從「關」改成「開＋每日 3 次」，線上範本在管理者按「套用建議方案」之前沒有這幾項的 lims ——
     只改 defBy 的話，那段時間註冊會員會變成「開而且不限次」。perm.js 讀 lims 時把這份補進去（範本寫了以範本為準）。*/
  /* 2026-10-12：limBy 也可以寫 guest（新鍵的訪客每日次數，一律 ≤ 註冊會員），規則同上 */
  function limDefaults(plan) { var o = {}; LIST.forEach(function (f) { if (f.limBy && Object.prototype.hasOwnProperty.call(f.limBy, plan)) o[f.id] = f.limBy[plan]; }); return o; }
  function inCat(c) { return LIST.filter(function (f) { return f.cat === c; }); }

  /* ---- 族群鍵（grp.<鍵>）—— Worker 的 FEAT_RE 是 /^[a-z][a-z0-9_.]{1,39}$/，group_id 不一定符合：
     ① 純小寫英數底線（mlcc、ic_substrate、ai_server_odm…，groups.yaml 手寫的 83 個）→ 原樣：grp.mlcc
     ② 有大寫的英數（ind_ETF）→ 轉小寫：grp.ind_etf
     ③ 含中文的自動桶（ind_半導體業、ind_光電業…，build_payload 依法定產業別產生的 34 個）→ 中文那段換成
        FNV-1a 32 位元雜湊的 8 碼十六進位：ind_半導體業 → grp.ind_x<8 碼>。
        用雜湊而不是流水號：族群清單增減時，別的族群的鍵不會跟著位移（流水號一位移，所有人的設定就對錯族群）。
     ④ 太長（> 35 字）→ 前 26 字 ＋ _ ＋ 8 碼雜湊。目前 117 個族群最長 18 字，沒有人走到這條。
     ★ 鍵一旦上線就不要改算法 —— 改了等於所有範本裡的族群開關全部對不到人（同 features 的 id 規矩）。*/
  function fnv(s) { var h = 0x811c9dc5; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return ('0000000' + h.toString(16)).slice(-8); }
  function grpKey(gid) {
    var g = String(gid == null ? '' : gid);
    var low = g.toLowerCase();
    var k;
    if (/^[a-z][a-z0-9_]*$/.test(low)) k = low;
    else {
      var m = /^([a-z][a-z0-9_]*?_)?(.*)$/.exec(low);
      var pre = m && m[1] && /[^\x00-\x7f]/.test(m[2]) ? m[1] : 'g_';
      k = pre + 'x' + fnv(g);
    }
    if (k.length > 35) k = k.slice(0, 26) + '_' + fnv(g);
    return 'grp.' + k;
  }
  /* groups：[{ group_id, group_name, chain }]（groups_today.json 的列）。重複呼叫只補沒有的；回傳這次新增幾個 */
  var CHAIN = { semiconductor: '半導體', ai_server: 'AI 伺服器', electronics: '電子', traditional: '傳產', infrastructure: '基礎建設', siph_cpo: '矽光子／CPO', software: '軟體', financial: '金融', industry: '法定產業別' };
  function addGroups(groups) {
    var n = 0;
    (groups || []).forEach(function (g) {
      if (!g || !g.group_id) return;
      var id = grpKey(g.group_id);
      if (BY[id]) return;
      var f = { id: id, gid: g.group_id, name: g.group_name || g.group_id, cat: 'grp', def: true, kind: 'bool', chain: g.chain || '',
        desc: (CHAIN[g.chain] || g.chain || '其他') + '・關掉：族群頁模糊＋鎖頭、下拉清單鎖住、熱力圖／排行／輪盤點了不展開',
        veil: [], mark: [], block: [] };
      LIST.push(f); BY[id] = f; n++;
    });
    return n;
  }

  /* ★ 2026-12-02 Andy：「#pricing 方案功能比較表的分組與每列順序＝#admin/perm 觀看權限開放功能表的卡片順序與卡內順序，共用同一份排序來源」。
     permOrder()＝開放功能表那幾張卡（族群觀測另一塊、排最後），admin.js 的 paintCats 與 pricing.js 的 compare 都只讀這一支。 */
  function permOrder() {
    return CATS.filter(function (c) { return c.id !== 'grp'; }).map(function (c) { return { cat: c, fs: inCat(c.id) }; }).filter(function (x) { return x.fs.length; });
  }
  /* ★ 2026-12-02 Andy：「訪客 ≤ 註冊 ≤ Plus ≤ Pro」防呆（開關與每日次數，不限視為最大，含全站每日額度 dq）。
     階梯：guest → free → plus → pro（付費用 id plus／pro，沒有就找名稱叫 Plus／Pro 的）。
     每格的「實際值」跟前台 perm.js 套用的一樣：開關沒寫用 defBy／def，每日次數沒寫用 limBy，再沒有＝不限（Infinity）；開關關＝0。
     僅管理（adminOnly／ownerOnly）的不算方案權益、不檢查。 */
  function ladder(plans) {
    var ps = (plans || []).filter(Boolean);
    var find = function (id, re) { return ps.filter(function (p) { return p.id === id; })[0] || ps.filter(function (p) { return re.test(String(p.name || '').trim()); })[0] || null; };
    return [find('guest', /^訪客$/), find('free', /^註冊會員$/), find('plus', /^plus$/i), find('pro', /^pro$/i)].filter(Boolean);
  }
  function dqOf(p) { return p && Number.isInteger(p.dq) && p.dq >= 0 ? p.dq : Infinity; }
  function effOf(p, f) {
    var feats = (p && p.feats) || {}, lims = (p && p.lims) || {}, key = p ? p.id : '', v = feats[f.id];
    if (f.kind === 'limit') { var n = Number.isInteger(v) ? v : v === false ? 0 : defOf(f, key); return { on: n > 0, n: f.opts && n >= f.max ? Infinity : n }; }
    var sw = typeof v === 'boolean' ? v : defOf(f, key) !== false;
    var l = lims[f.id], d = Number.isInteger(l) && l >= 0 ? l : f.limBy && Object.prototype.hasOwnProperty.call(f.limBy, key) ? f.limBy[key] : Infinity;
    if (d >= 9999) d = Infinity;
    /* 計次功能（METERED）還吃全站每日額度：實際每日最多＝min(單項上限, dq)；例 訪客單項沒寫、dq 15 → 實際 15，不是不限 */
    var x = sw ? Math.min(d, f.metered ? dqOf(p) : Infinity) : 0;
    return { on: x !== 0, sw: sw, n: x, own: d };
  }
  var ladName = function (p) { return p.id === 'guest' ? '訪客' : p.id === 'free' ? '註冊會員' : p.name || p.id; };
  function effText(f, e) {
    if (!f) return e.n === Infinity ? '不限' : '每日 ' + e.n + ' 次';
    if (f.kind === 'limit') return e.n === Infinity ? '不限' : e.n === 0 ? '不能用' : e.n + ' ' + (f.unit || '');
    return !e.sw ? '關' : e.n === Infinity ? '開・不限' : e.n === 0 ? '每日 0 次' : '每日 ' + e.n + ' 次' + (e.own === Infinity && f.metered ? '（共用全站額度）' : '');
  }
  /* 回傳違反清單：{ fid（'dq'＝全站每日額度）, name, what（'sw' 開關／'lim' 每日次數／'val' 上限值／'dq'）, lo, hi（範本物件）, loT, hiT, msg } */
  function ladderCheck(plans) {
    var L = ladder(plans), out = [];
    for (var i = 0; i + 1 < L.length; i++) {
      var lo = L[i], hi = L[i + 1];
      var dqBad = dqOf(lo) > dqOf(hi);
      if (dqBad) out.push({ fid: 'dq', name: '全站每日額度（研究瀏覽）', what: 'dq', lo: lo, hi: hi, loT: effText(null, { n: dqOf(lo) }), hiT: effText(null, { n: dqOf(hi) }) });
      LIST.forEach(function (f) {
        if (f.adminOnly || f.ownerOnly) return;
        var a = effOf(lo, f), b = effOf(hi, f);
        if (a.n <= b.n) return;
        if (dqBad && f.metered && b.sw && b.own >= a.n) return;   // 只是全站額度倒過來連帶的，歸在那一格（修好 dq 就好），不重複列
        out.push({ fid: f.id, name: f.name, what: f.kind === 'limit' ? 'val' : a.sw && !b.sw ? 'sw' : 'lim', lo: lo, hi: hi, loT: effText(f, a), hiT: effText(f, b) });
      });
    }
    out.forEach(function (x) { x.msg = x.name + '：' + ladName(x.lo) + '「' + x.loT + '」比 ' + ladName(x.hi) + '「' + x.hiT + '」多'; });
    return out;
  }
  /* 修正：把較高的方案拉到跟較低的一樣（不減任何人已經有的；例：註冊會員不限、Plus 每日 300 → Plus 改不限）。回傳 { plans（複本）, changes[] } */
  function ladderFix(plans) {
    var cp = (plans || []).map(function (p) { return Object.assign({}, p, { feats: Object.assign({}, p.feats || {}), lims: Object.assign({}, p.lims || {}) }); });
    var changes = [];
    for (var round = 0; round < 6; round++) {
      var vs = ladderCheck(cp); if (!vs.length) break;
      vs.forEach(function (x) {
        var hi = x.hi, f = BY[x.fid];
        if (x.what === 'dq') hi.dq = Number.isInteger(x.lo.dq) ? x.lo.dq : null;
        else if (f.kind === 'limit') hi.feats[f.id] = effOf(x.lo, f).n === Infinity ? f.max : effOf(x.lo, f).n;
        else {
          /* 一律把較高的拉上來（不減任何人已有的；10-09 Andy 定過訪客不寫計次單項上限，所以不從訪客那邊往下修）*/
          var a = effOf(x.lo, f);
          if (!effOf(hi, f).sw) hi.feats[f.id] = true;
          if (a.n === Infinity) { if (f.limBy && Object.prototype.hasOwnProperty.call(f.limBy, hi.id)) hi.lims[f.id] = 9999; else delete hi.lims[f.id]; }
          else if (effOf(hi, f).n < a.n) hi.lims[f.id] = a.n;
        }
        changes.push(ladName(hi) + '・' + x.name + '：' + x.hiT + ' → ' + (x.what === 'dq' ? effText(null, { n: dqOf(hi) }) : effText(f, effOf(hi, f))) + '（跟 ' + ladName(x.lo) + ' 一樣）');
      });
    }
    return { plans: cp, changes: changes };
  }

  /* ★ 2026-12-02 Andy：「我這邊有隱藏的 就不能顯示在上面」—— #articles 站主用眼睛關掉的分頁（伺服器 /v1/articles/tabs），
     對應的功能鍵（hideKey＝文章分頁 key）在 #pricing 比較表、「其他基礎功能」不列，#admin/perm 標「已隱藏」。
     名單來源跟 articles.js 同一份：先用上次存的 tw.art.hid（第一眼），setOwnerHid() 拿到伺服器結果再蓋掉。
     頻道分頁（PRIV：tech 等）預設隱藏，伺服器名單裡有 'show'+key 才算公開（跟 articles.js withPriv 同口徑）。 */
  var PRIV_TABS = ['tech', 'ligu', 'caffaine', 'healing'];
  var OWN_HID = null;
  function ownerHid() {
    if (OWN_HID) return OWN_HID;
    var a = [];
    try { a = JSON.parse(localStorage.getItem(window.TW_PREVIEW ? 'tw.art.hid.pv' : 'tw.art.hid') || '[]'); } catch (e) { a = []; }
    return setOwnerHid(Array.isArray(a) ? a : [], true);
  }
  function setOwnerHid(arr, cacheOnly) {
    var h = {};
    (arr || []).forEach(function (k) { if (typeof k === 'string') h[k] = 1; });
    PRIV_TABS.forEach(function (k) { if (h['show' + k]) delete h[k]; else h[k] = 1; });
    OWN_HID = h;
    if (!cacheOnly) try { window.dispatchEvent(new CustomEvent('tw:ownerhid')); } catch (e) { /* 舊瀏覽器 */ }
    return h;
  }
  function hiddenByOwner(f) { return !!(f && f.hideKey && ownerHid()[f.hideKey]); }
  window.TwFeatures = { list: LIST, cats: CATS, byId: function (id) { return BY[id] || null; }, defaults: defaults, defOf: defOf, limDefaults: limDefaults, inCat: inCat, grpKey: grpKey, addGroups: addGroups, bySub: bySub,
    permOrder: permOrder, ladder: ladder, effOf: effOf, ladderCheck: ladderCheck, ladderFix: ladderFix, ladName: ladName, hiddenByOwner: hiddenByOwner, setOwnerHid: setOwnerHid };
})();
