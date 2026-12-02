/* quote-proxy — 台股即時報價的 CORS 代理（Cloudflare Worker）
 *
 * 為什麼需要它
 * ------------
 * 網站是 GitHub Pages 上的靜態頁，盤中要每分鐘更新價格只能由瀏覽器自己去抓，
 * 但證交所那支即時報價沒有給 CORS 標頭。2026-09-14 15:08 從
 * https://miaozike.github.io 實測：
 *     fetch(mis.twse…)           → TypeError: Failed to fetch
 *     fetch(mis.twse…, no-cors)  → 通（連得到，只是讀不到）
 * 連得到卻讀不到就是 CORS 擋的。這支 Worker 幫忙轉一手並補上標頭。
 *
 * 它刻意做的限制（不要拿掉）
 * --------------------------
 * 1. **只轉一個端點**：mis.twse.com.tw 的 getStockInfo.jsp，不是通用代理。
 *    開放式代理會被拿去當跳板，而且會連累這個 Worker 的網域。
 * 2. **ex_ch 嚴格檢查格式**：只允許 tse_/otc_ 開頭、.tw 結尾、最多 140 個代號。
 *    不符合就直接 400，不往上游送。
 * 3. **只允許自己的網站呼叫**：Origin 不在白名單就不給 CORS 標頭。
 * 4. **邊緣快取 10 秒**：同一分鐘內多個分頁、多次手動更新只會真的打上游一次。
 *    盤中一分鐘更新一次，10 秒快取不會讓數字變舊，卻能擋掉大部分重複請求。
 *
 * 部署方式看 workers/README.md（不用裝任何東西，在 Cloudflare 網頁上貼上就好）。
 */

const UPSTREAM = 'https://mis.twse.com.tw/stock/api/getStockInfo.jsp';

/* 台指期（含**夜盤**）報價：期交所的行情看板 API。
   Andy 2026-09-18 圖一「台指期需要顯示夜盤」。
   - 證交所那支 futures_chart.txt 只有日盤，夜盤查不到，所以另外走期交所。
   - 期交所的使用條款沒有爬蟲條款、robots 也沒限制，比證交所寬（見 DECISIONS）。
   - 上游只吃 POST，而且要帶 Referer，不帶會被擋（跟 mis.twse 同一個脾氣）。
   - 瀏覽器這邊用 GET /fut?session=day|night，payload 由 Worker 寫死 ——
     不讓前端傳任意 body，避免變成通用代理。 */
const TAIFEX_QUOTE = 'https://mis.taifex.com.tw/futures/api/getQuoteList';
const TAIFEX_BODY = (night) => JSON.stringify({
  MarketType: night ? '1' : '0', SymbolType: 'F', KindID: '1', CID: 'TXF',
  ExpireMonth: '', RowSize: '全部', PageNo: '', SortColumn: '', AscDesc: 'A',
});

/* 台指期的**分時序列**（日盤與夜盤都有）。2026-09-20 才確認這支端點可以用。
   ---------------------------------------------------------------------
   2026-09-19 第一次探測送了 `{"SymbolID": ["TXFJ6-F"]}` 被回 400，當時的結論寫成
   「夜盤沒有現成的分時序列」；但那個 400 的訊息其實是
   `Cannot deserialize instance of java.lang.String out of START_ARRAY`
   —— 它要的是**字串**。2026-09-20 用字串重打，夜盤回 200、822 筆，
   日盤回 200、300 筆（08:46~13:45，跟證交所 futures_chart.txt 的筆數與區間完全對得上，
   等於交叉驗證過口徑）。fixture：docs/fixtures/taifex_night_probe.json。

   回應形狀：RtData.Field = ["T","O","H","L","C","V"]、RtData.Ticks = [[...], ...]，
   另外 RtData.Quote 直接附開高低收與累計量 —— 一次請求就拿得到走勢、K 線與上排數字。

   ★ `symbol` 鎖成「英數 3~8 碼 + -F/-M」的合約代號形狀。
   理由跟 CHART_FILES 的白名單一樣（DECISIONS #108）：這支 Worker 只准代理
   我們自己要的東西，不可以變成「誰都能拿它去打期交所任意端點」的開放式代理。 */
const TAIFEX_CHART = 'https://mis.taifex.com.tw/futures/api/getChartData1M';
const FUT_SYMBOL = /^[A-Z0-9]{3,8}-[FM]$/;

/* ★ 2026-11-06（DECISIONS #381）：/fut、/futchart 先經 Deno 代理拿，拿不到才直連期交所。
   為什麼：期交所擋 Cloudflare 出口（上游 520，#281），這支 Worker 直連期交所日盤夜盤都是 502；
   Deno（tw-taifex.miaozike.deno.net）不走 Cloudflare 出口，打得到期交所，但線上那台還是 10-02 版，
   CORS 白名單只有 miaozike.github.io —— 正式網域的瀏覽器直連被擋（#380）。
   伺服器對伺服器不受 CORS 管：Worker 帶 Origin＝白名單裡的 miaozike.github.io 去問 Deno，
   拿到的就是同一份期交所原始 JSON，再用這支 Worker 自己的 CORS（已含正式網域）回給瀏覽器。
   這樣正式網域就不必依賴 GitHub Pages 上那個隱形 iframe 轉打頁（手機背景分頁、慢網路時握手會逾時）。
   探測 run 42106454144：同一支 Deno，Origin＝miaozike.github.io → 200、帶 ACAO。
   ⚠ 路徑一樣鎖死成 /fut?session=day|night 與 /futchart?symbol=<合約代號>，不是通用代理。
   ⚠ Deno 不通（逾時、非 200、不是 JSON）就照舊直連期交所，原本那條路一個字都沒改。 */
const FUT_DENO = 'https://tw-taifex.miaozike.deno.net';
const FUT_DENO_ORIGIN = 'https://miaozike.github.io';
const FUT_DENO_TIMEOUT_MS = 5000;
async function futViaDeno(path) {
  try {
    const opt = { headers: { 'Origin': FUT_DENO_ORIGIN, 'Accept': 'application/json' } };
    if (typeof AbortSignal !== 'undefined' && AbortSignal.timeout) opt.signal = AbortSignal.timeout(FUT_DENO_TIMEOUT_MS);
    const r = await fetch(FUT_DENO + path, opt);
    if (!r || r.status !== 200) return null;
    const txt = await r.text();
    if (!/^\s*\{/.test(txt)) return null;
    return txt;
  } catch (e) { return null; }
}

// 大盤／櫃買／台指期的「當日分時」檔。就是證交所基本市況報導那三張走勢圖的資料來源，
// 每一筆是 {t: epoch 毫秒, ts: "090100", c: 指數, s: 該分鐘成交量}，09:01 起每分鐘一筆。
// 同樣鎖死成白名單 —— 只放行這幾個檔名，不接受任意路徑。
const CHART_FILES = {
  TSE: 'https://mis.twse.com.tw/stock/data/mis_ohlc_TSE.txt',   // 加權
  OTC: 'https://mis.twse.com.tw/stock/data/mis_ohlc_OTC.txt',   // 櫃買
  FUT: 'https://mis.twse.com.tw/stock/data/futures_chart.txt',  // 台指期
};

// 允許呼叫這支 Worker 的網站。要多一個網域就加在這裡。
const ALLOW_ORIGINS = [
  'https://liguligu-puipui.com',       // 2026-10-11 Andy：正式網域（Cloudflare Pages 自訂網域）
  'https://www.liguligu-puipui.com',
  'https://miaozike.github.io',
  'https://tw-rotation.pages.dev',   // 2026-10-06 Cloudflare Pages 雙部署
  'http://127.0.0.1:8766',   // scripts/_preview.py
  'http://127.0.0.1:8767',   // scripts/_uitest.py
  'http://localhost:8766',
  'http://localhost:8767',
];

// Yahoo Finance 的當日分 K。用途是「補早盤」：
// mis 只給即時的當下一筆，不給今天稍早的序列（個股沒有分時檔，只有大盤有）。
// 2026-09-15 10:22 實測：Yahoo 有量、但**延遲 20 分鐘**（它給到 10:02），
// 所以前端的做法是 Yahoo 補早盤 + mis 補最近這 20 分鐘的尾巴。
const YAHOO = 'https://query1.finance.yahoo.com/v8/finance/chart/';
// 只放行台股代號與加權指數。
// 註：櫃買的 ^TWOII 在 Yahoo 已經壞掉（2026-09-15 實測最後一筆停在 2026-07-17、
// regularMarketPrice 給 269.45 而實際是 395），所以刻意不放行 —— 寧可畫面上說沒有，也不要畫錯的線。
const Y_SYMBOL = /^(\^TWII|[0-9]{4,6}[A-Z]?\.(TW|TWO))$/;
const Y_INTERVAL = new Set(['1m', '2m', '5m', '15m', '30m', '60m', '1d', '1wk', '1mo']);
const Y_RANGE = new Set(['1d', '5d', '1mo', '3mo', '6mo', '1y', '2y', '5y', '10y', 'max']);

const EX_CH = /^(tse|otc)_[A-Za-z0-9]{2,8}\.tw$/;
const MAX_TOKENS = 140;
// 報價 3 秒、分時檔 10 秒。
// 3 秒是因為個股頁會每 5 秒問一次（mis 自己就是每 5 秒更新一次，回應裡的 userDelay=5000）；
// 快取如果比輪詢還長，第二個分頁就會一直拿到同一筆，5 秒 K 會長不出來。
const CACHE_QUOTE = 3;
const CACHE_CHART = 10;

/* ---------------------------------------------------------------- /stream（SSE 推送）
 *
 * 為什麼要有這條（2026-09-23）
 * ----------------------------
 * 原本的做法是「瀏覽器每分鐘打一次 /quote」。一分鐘一次對看盤來說太鈍，
 * 但把瀏覽器的輪詢直接調快到 5 秒，就變成**每個分頁各自去敲 mis 一次** ——
 * 開三個分頁就是三倍流量，而且 mis 不是我們家的端點。
 * 改成 SSE（Server-Sent Events，伺服器推送）之後：
 *   · 高頻輪詢只發生在 Worker 這一側（伺服器端），瀏覽器只維持一條連線
 *   · 同一組代號的多個瀏覽器共用**同一份上游結果**（走邊緣快取，見 misText）
 *   · 只有「值真的變了」才往下推，沒變就一個 byte 都不送
 *
 * ★ 為什麼一條連線只活 4 分鐘就自己收掉（STREAM_MAX_MS）
 * Cloudflare Workers **免費方案每次調用只有 10ms CPU 時間**（等待 fetch 不算）。
 * 一條長連線的 CPU 是一路累加的，連越久越容易被判超時砍掉。
 * 所以刻意把單條連線壓短、到時間就送 bye 讓前端立刻重連 ——
 * 重連會拿到一份完整快照，畫面不會有缺口。
 * 這也是為什麼**前端一定要保留退回輪詢的路**：這條連線本來就可能被平台砍掉。
 *
 * ★ 為什麼 Worker 這一側挑 5 秒
 * mis 自己的回應裡就寫著 `userDelay: 5000` —— 它每 5 秒才換一次快照。
 * 打得比 5 秒更密只會拿到一模一樣的東西，純粹是浪費別人家的頻寬。
 * 所以 5 秒是「上游真的會變的最快速度」，不是我們隨便挑的數字。
 * POLL_MIN_MS 是硬下限，之後有人想調快也擋在這裡。
 */
const STREAM_MAX_MS = 4 * 60 * 1000;   // 一條連線最多活 4 分鐘（見上面的 CPU 說明）
const POLL_TRADE_MS = 5000;            // 盤中：5 秒（＝ mis 的 userDelay）
const POLL_EDGE_MS = 30000;            // 盤前／盤後緩衝：30 秒（值幾乎不動，降頻）
const POLL_MIN_MS = 3000;              // 節流硬下限，不准再調快
const SSE_RETRY_MS = 3000;             // 告訴瀏覽器斷線後隔多久自己重連

/* ---------------------------------------------------------------- /futstream（台指期夜盤的 SSE 推送）
 *
 * Andy 2026-09-23：「夜盤要即時推送」。
 * 現貨那條 `/stream` 只服務加權／櫃買／個股（mis.twse），台指期夜盤走的是期交所的
 * `/fut` 與 `/futchart`，在這之前一直是**瀏覽器每 60 秒輪詢一次**。
 *
 * ★ 為什麼另開一條，而不是併進 /stream
 * ------------------------------------
 * 兩邊**沒有一樣東西是共用的**：上游不同（mis vs 期交所）、方法不同（GET vs POST）、
 * 時段不同（現貨 09:00–13:35 vs 夜盤 15:00–翌日 05:00）、節奏不同、去重的切法不同、
 * 連讀它的人都不同（site/live.js vs site/market3.js）。
 * 併進去就等於要在同一條連線、同一個迴圈裡同時養兩套時鐘 ——
 * 而夜盤時段**現貨本來就該停**，那會逼 `/stream` 在夜間繼續活著，
 * 正好踩到「不准影響現貨那條 SSE 的行為」這條紅線。
 * 分開之後，現貨那條除了 features 清單多一個字串以外**一行都沒動**；
 * 兩邊各自斷線、各自退回輪詢，一邊壞掉不會連累另一邊（DECISIONS #255 教訓 2）。
 * 代價是夜盤時段每個分頁多一條連線 —— 只在夜盤開，可以接受。
 *
 * ★★ 為什麼這裡**不能**用邊緣快取共用上游（DECISIONS #255 ③）
 * -----------------------------------------------------------
 * 期交所那兩支是 **POST**。`cf: { cacheTtl, cacheEverything: true }` **只對 GET 有效**，
 * 帶在 POST 的子請求上會讓它出錯、Cloudflare 對外回 **520** ——
 * 那就是 2026-09-23 那天 Andy 三次看到「夜盤沒有數值」真正的斷點。
 * 所以共用上游改用**模組作用域（isolate 層）的記憶體**，見 `futMemoFetch()`，
 * 那裡也寫清楚了它保證什麼、不保證什麼。
 *
 * ★★ 輪詢間隔是怎麼訂的（不是隨便挑的數字）
 * -----------------------------------------
 * 現貨那邊有 `userDelay: 5000` 可以照抄，期交所**沒有這個欄位**，所以去 fixture 找證據：
 * `docs/fixtures/taifex_night_probe.json` 的 `getChartData1M` 回應裡，
 * `Ticks` 是 **1 分鐘一筆**（"150100" / "150200" / "150300" …）。於是：
 *
 *   · `/futchart`（分時序列，實測 34KB）→ **60 秒**一次。
 *     一分鐘一根，問得比 60 秒密**在物理上不可能拿到新的一根**，
 *     只會把 34KB 重抓一遍。這是 fixture 直接證明的，不是推測。
 *   · `/fut`（報價快照，實測 4.4KB）→ **10 秒**一次。
 *     同一份 fixture 裡，相隔 6 秒的兩次探測成交價從 48009 變成 48013、
 *     累計量 22616 變成 22622 —— 報價本身是秒級在動的，所以這支值得問得比較密。
 *     10 秒不是新挑的數字：`site/market3.js` 的日盤那三張圖本來就是 10 秒一輪
 *     （`MS_LIVE`），夜盤用同一個節奏，畫面各處的「即時」才是同一個意思。
 *     它比現在的 60 秒快 6 倍，而對期交所的負擔是 4.4KB／10 秒／isolate
 *     ≈ 1.6MB 一小時 —— 大約等於一個人開著期交所行情看板不關。
 *   · `FUT_POLL_MIN_MS` 是硬下限，之後有人想調快也擋在這裡。
 */
const FUT_STREAM_MAX_MS = 4 * 60 * 1000;   // 跟現貨一樣 4 分鐘輪替（免費方案 10ms CPU 會累加）
const FUT_POLL_QUOTE_MS = 10000;           // /fut：10 秒（見上面）
const FUT_POLL_CHART_MS = 60000;           // /futchart：60 秒（Ticks 一分鐘一根，快也沒用）
const FUT_POLL_MIN_MS = 5000;              // 節流硬下限，不准再調快

function cors(origin) {
  const h = {
    'Access-Control-Allow-Methods': 'GET,OPTIONS',
    'Access-Control-Allow-Headers': 'content-type',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin',
  };
  if (origin && ALLOW_ORIGINS.includes(origin)) h['Access-Control-Allow-Origin'] = origin;
  return h;
}

function json(body, status, origin, extra) {
  return new Response(JSON.stringify(body), {
    status,
    headers: Object.assign(
      { 'content-type': 'application/json; charset=utf-8' },
      cors(origin), extra || {}),
  });
}

export default {
  /* ★★★ 2026-09-24：全域錯誤邊界（DECISIONS #256 續）。
     為什麼非有不可：Andy 一個晚上看到五次「夜盤沒有數值」，畫面上寫的是「代理回 HTTP 520」。
     **520 是 Cloudflare 在「Worker 丟了例外或回了一個不合法的 Response」時代我們回的**，
     它不經過我們任何一個 try/catch，所以我們拿不到任何訊息 —— 每一次都只能猜一層、修一層。
     實測到的最後一組數字：期交所直連 200／546ms，經 Worker 520／2162ms。

     這一層的工作只有一個：**讓這支 Worker 在物理上不可能再回 520。**
     任何漏出來的例外都變成一個讀得到的 JSON（帶 name／message／堆疊前 500 字），
     前端會把它顯示成「代理失敗：<原因>」。
     ⚠ 這不是把錯誤藏起來 —— 是把**啞掉的錯誤**換成**會說話的錯誤**。
     有訊息才查得下去；520 連查都沒得查。

     順帶收掉一個真的會丟例外的寫法：`new Response(body, { status })` 在
     status 是 204／205／304（規範上不可有 body）時**會直接丟 RangeError**，
     而期交所偶爾回 304 是完全合理的。下面的 safeStatus() 就是擋這件事。 */
  async fetch(request, env, ctx) {
    try {
      return await handle(request, env, ctx);
    } catch (e) {
      const origin = request.headers.get('Origin') || '';
      return json({
        error: 'worker threw',
        name: String((e && e.name) || ''),
        message: String((e && e.message) || e),
        stack: String((e && e.stack) || '').slice(0, 500),
      }, 502, origin);
    }
  },

  /* ★ 2026-10-29 當日時間軸的伺服器端快照（DECISIONS #372）：Cron Trigger 盤中每 5 分鐘叫一次，
     見下面「當日快照（tape）」那一大段。沒綁 KV（env.TAPE）就整個不做事，不影響其他端點。 */
  /* ★ 2026-12-03 夜盤分時的伺服器端快照（Andy 12-03 00:57：夜盤圖只有一兩個點）：
     同一條 Cron（每分鐘、UTC 1-5 與 7-20 點、週一到五）分兩份工作，Cron 數量維持一條（帳號上限 5 條）：
       · 當日快照（tape）：UTC 01:00–05:55 每 5 分鐘一次 —— 跟以前「每 5 分鐘、UTC 1-5 點」完全同一組時間點；
       · 夜盤分時（night）：UTC 07:00–20:58 每 2 分鐘一次（台北 15:00–翌日 04:58）。
     KV 免費額度每天 1000 次寫入：tape 約 200 次、night 最多 420 次，合計遠低於上限（所以夜盤不做每分鐘）。*/
  async scheduled(event, env, ctx) {
    const ms = event && event.scheduledTime ? event.scheduledTime : Date.now();
    const d = new Date(ms), uh = d.getUTCHours(), um = d.getUTCMinutes();
    const jobs = [];
    if (uh >= 1 && uh <= 5 && um % 5 === 0) jobs.push(tapeRun(env, ms));
    if (uh >= 7 && uh <= 20 && um % 2 === 0) jobs.push(nightRun(env, ms));
    ctx.waitUntil(Promise.all(jobs));
  },
};

/** 不可以帶 body 的狀態碼，硬塞會丟 RangeError（那就是 520 的其中一種來源）。 */
function safeStatus(code) {
  return (code === 204 || code === 205 || code === 304) ? 200 : code;
}

/* ================================================================ /fut、/futchart 的上游失敗（DECISIONS #281）
 *
 * ★ 為什麼不再把上游的 5xx 原樣轉回
 *   2026-09-28 13:31 起，/fut 與 /futchart 盤中、夜盤幾乎每輪都回 `error code: 520`（16 bytes）。
 *   以前的寫法是 `new Response(txt, { status: r.status })`，於是瀏覽器、worker-watch、探測
 *   看到的都是「一個 520」—— 跟 Cloudflare 在 Worker 自己丟例外時代填的 520 **長得一模一樣**，
 *   #255、#256、#280 每一次都得從頭猜「是 Worker 壞了還是期交所那一段壞了」。
 *   改成回 **502 JSON**，並帶上判斷斷點要的每一樣東西：
 *     upstream_status  期交所那一段回的狀態碼（520 就是 Cloudflare 連不上期交所的原站）
 *     elapsed_ms       從發出到收到花了多久（快速失敗 vs. 卡到逾時，兩種病）
 *     colo             這個 Worker 跑在哪個 Cloudflare 機房（request.cf.colo）
 *     upstream_ray     期交所那一側回的 cf-ray（期交所自己也在 Cloudflare 後面，見下）
 *     head             回應內容前 80 字
 *
 * ★ 根因（2026-10-01 探測，docs/fixtures/taifex_night_probe.json）
 *   mis.taifex.com.tw **本身就在 Cloudflare 後面**（回應帶 server: cloudflare、cf-ray）。
 *   Cloudflare 的規則是：Worker 對「另一個 Cloudflare 客戶的網域」發子請求時，
 *   對方收到的 CF-Connecting-IP 一律是 Worker 專用的 `2a06:98c0:3600::103`
 *   （Cloudflare 文件 HTTP request headers 一節）—— 也就是**全世界所有 Worker 打期交所，
 *   在期交所眼裡都是同一個來源 IP**。從 Actions 帶一模一樣的標頭直連是 200，
 *   經 Worker 連打三次三次都 520，日盤端點（/fut?session=day）也一樣 520 ——
 *   斷點不在標頭、不在夜盤，在「經 Cloudflare Worker」這一段。
 *
 * ★ 為什麼**沒有**加重試
 *   同一輪探測連打三次、間隔 3 秒：/fut 三次 520（3874／1840／986ms）、/futchart 三次 520。
 *   一直都壞的東西重試救不回來，只會把期交所那一側的請求量乘二、把使用者的等待拉長
 *   （#256 的教訓：重試把 2 秒的失敗變成 4 秒）。
 */
function coloOf(request) {
  try { return String((request.cf && request.cf.colo) || ''); } catch (e) { return ''; }
}

function futUpstreamFail(which, session, r, txt, t0, request, origin) {
  let ray = '';
  try { ray = String(r.headers.get('cf-ray') || ''); } catch (e) { /* 拿不到就空著 */ }
  return json({
    error: 'upstream',
    which, session,
    upstream: which === 'fut' ? 'mis.taifex.com.tw getQuoteList' : 'mis.taifex.com.tw getChartData1M',
    upstream_status: r.status,
    elapsed_ms: Date.now() - t0,
    colo: coloOf(request),
    upstream_ray: ray,
    head: String(txt || '').slice(0, 80),
    hint: r.status >= 520 && r.status <= 527
      ? '期交所在 Cloudflare 後面；Worker 打它時對方看到的是全體 Worker 共用的來源 IP（見 DECISIONS #281）'
      : '期交所回了 5xx',
  }, 502, origin);
}

/* ---- /fut?session=night&diag=1：只給探測用的「把斷點再切細一點」
 *
 * 從**同一個 Worker、同一個機房**依序打三個變體，看「換標頭」「換方法／換路徑」有沒有差：
 *   as_is        跟正式請求一模一樣
 *   browser_hdr  同一支 POST，但標頭換成一般 Chrome、不帶 Origin（只留 Referer）
 *   static_page  GET 行情看板首頁 https://mis.taifex.com.tw/futures/（靜態頁，不是 API）
 * 三個都 520 → 期交所那一側是整個網域拒絕 Worker 來的請求，換標頭、換路徑都沒用。
 *
 * ⚠ 一個 isolate 30 秒內只跑一次（一次最多三個上游請求），再叫就回 429 —— 不讓它變成放大器。
 *   一般流量不會帶 diag=1，前端也不會。
 */
const FUT_DIAG_GAP_MS = 30000;
let futDiagAt = 0;
async function futDiag(request, origin) {
  const now = Date.now();
  if (now - futDiagAt < FUT_DIAG_GAP_MS) {
    return json({ error: 'diag throttled', retry_after_ms: FUT_DIAG_GAP_MS - (now - futDiagAt) }, 429, origin);
  }
  futDiagAt = now;
  const variants = [
    ['as_is', () => futQuoteRequest(true)],
    ['browser_hdr', () => new Request(TAIFEX_QUOTE, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json, text/plain, */*',
        'Accept-Language': 'zh-TW,zh;q=0.9',
        'Referer': 'https://mis.taifex.com.tw/futures/',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0.0.0 Safari/537.36',
      },
      body: TAIFEX_BODY(true),
    })],
    ['static_page', () => new Request('https://mis.taifex.com.tw/futures/', {
      method: 'GET',
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; tw-rotation/1.0)', 'Accept': 'text/html' },
    })],
  ];
  const out = [];
  for (const [name, make] of variants) {
    const t = Date.now();
    try {
      const r = await fetch(make());
      const txt = await r.text();
      out.push({ name, status: r.status, ms: Date.now() - t, bytes: txt.length,
                 head: txt.slice(0, 80), upstream_ray: String(r.headers.get('cf-ray') || '') });
    } catch (e) {
      out.push({ name, status: null, ms: Date.now() - t, error: String(e).slice(0, 120) });
    }
  }
  return json({ diag: 'fut-night', colo: coloOf(request), at: new Date().toISOString(), variants: out }, 200, origin);
}

const handle = async (request, env, ctx) => {
  {
    const origin = request.headers.get('Origin') || '';
    const url = new URL(request.url);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors(origin) });
    }
    if (request.method !== 'GET') {
      return json({ error: 'method not allowed' }, 405, origin);
    }
    if (url.pathname === '/' || url.pathname === '/health') {
      // features 是給前端與除錯用的「這支 Worker 會什麼」清單。
      // 有 'stream' 才代表已經部署到支援 SSE 的版本；舊版不會有這個欄位，
      // 前端看得出來就不會傻傻地一直重試（但它本來也有退回輪詢的路）。
      /* ★ `session` 只講**現貨盤**（09:00–13:35），因為它唯一的用途是決定
         `/stream` 要用多快的節奏去問 mis 的現貨報價。夜盤（期交所）走的是另一條
         `/futstream`，它看的是下面那個 `futSession`，所以夜盤時 `session: "closed"`
         是對的、而且對夜盤那張卡沒有任何影響 —— 2026-09-23 查夜盤空白時
         這個欄位被當成嫌犯查過一輪，寫在這裡讓下一個人不用再查一次。
         不過「closed」看起來像整台 Worker 收攤了，所以另外補一個 `futSession`
         把期交所夜盤的狀態講出來，除錯時一眼就分得開這兩件事。
         ⚠ `futSession` 從 2026-09-23 起**不再只是給人看的** —— `/futstream`
         用它決定要不要開迴圈，改它會真的改到行為。*/
      return json({ ok: true, service: 'tw-rotation quote-proxy', upstream: 'mis.twse.com.tw',
                    features: ['quote', 'chart', 'y', 'fut', 'futchart', 'stream', 'futstream', 'tape', 'futnight'],
                    session: sessionNow(), futSession: futSessionNow() }, 200, origin);
    }
    if (url.pathname !== '/quote' && url.pathname !== '/chart' && url.pathname !== '/y'
        && url.pathname !== '/fut' && url.pathname !== '/futchart'
        && url.pathname !== '/stream' && url.pathname !== '/futstream' && url.pathname !== '/tape'
        && url.pathname !== '/futnight') {
      return json({ error: 'not found' }, 404, origin);
    }
    if (origin && !ALLOW_ORIGINS.includes(origin)) {
      // 不給 CORS 標頭，瀏覽器那邊自然讀不到；這裡也直接講清楚原因方便除錯
      return json({ error: 'origin not allowed', origin }, 403, '');
    }

    // ---- /tape：今天（或最近一個交易日）盤中每 5 分鐘的族群成分股快照（NDJSON），給前端「今日時間軸」重播
    if (url.pathname === '/tape') return tapeRead(env, url, origin);

    // ---- /futnight：Cron 每 2 分鐘存下的夜盤整段分時（期交所 getChartData1M 原始 JSON），不依賴使用者開著頁面
    if (url.pathname === '/futnight') return nightRead(env, url, origin);

    // ---- /stream：SSE 推送即時報價（取代「瀏覽器每分鐘輪詢」）
    if (url.pathname === '/stream') {
      const ids = parseTokens(url.searchParams.get('ids') || url.searchParams.get('ex_ch') || '');
      if (ids.error) return json(ids.error, 400, origin);
      return openStream(ids.tokens, origin, request, ctx);
    }

    // ---- /futstream：台指期夜盤的 SSE 推送（取代「瀏覽器每 60 秒輪詢 /fut」）
    //      symbol 是近月合約代號，前端自己算得出來（site/market3.js 的 futSymbol()），
    //      所以**不給也照樣會推報價**，只是沒有分時序列可推。
    if (url.pathname === '/futstream') {
      const want = (url.searchParams.get('session') || 'night') === 'day' ? 'day' : 'night';
      const raw = (url.searchParams.get('symbol') || '').toUpperCase();
      // 格式不對就當成沒給（不 400）—— 夜盤那張卡的底線是「報價還在」，
      // 不該因為代號拼錯就連報價都收不到。
      const sym = FUT_SYMBOL.test(raw) ? raw : '';
      return openFutStream(want, sym, origin, request, ctx);
    }

    // ---- /fut：台指期報價（session=day|night）。夜盤是 MarketType=1。
    if (url.pathname === '/fut') {
      const night = (url.searchParams.get('session') || 'day') === 'night';
      const upstream = futQuoteRequest(night);
      // 診斷模式只給夜盤、只在明確帶 diag=1 時跑（探測工作流用），一般流量完全不會走到。
      if (night && url.searchParams.get('diag') === '1') return futDiag(request, origin);
      const viaDeno = await futViaDeno('/fut?session=' + (night ? 'night' : 'day'));
      if (viaDeno) return new Response(viaDeno, { status: 200,
        headers: { 'Content-Type': 'application/json; charset=utf-8', 'X-TW-Via': 'deno',
                   'Cache-Control': `public, max-age=${CACHE_QUOTE}`, ...cors(origin) } });
      const t0 = Date.now();
      try {
        /* ★ 2026-09-23：這裡原本帶 cf: { cacheTtl, cacheEverything: true }。
           **那組選項只對 GET 有效** —— 這是 POST，POST 的回應本來就不可快取，
           帶著它送出去會讓子請求出錯，Cloudflare 對外就回 520
           （Andy 看到的「代理回 HTTP 520」）。拿掉，改用下面的 fetchRetry 擋瞬斷。
           要節流的話該做在「同一份上游結果給多條連線共用」那一層（/stream 已經有），
           不是在這裡硬掛一個對 POST 無效的選項。 */
        const r = await fetchRetry(upstream);
        const txt = await r.text();
        // ★ 2026-10-01（DECISIONS #281）：上游 5xx 不再原樣轉回，改回講得出斷點的 502 JSON。
        //   2xx／4xx 那條路（日盤與夜盤的成功回應）一個字都沒改。
        if (r.status >= 500) return futUpstreamFail('fut', night ? 'night' : 'day', r, txt, t0, request, origin);
        return new Response(txt, { status: safeStatus(r.status),
          headers: { 'Content-Type': 'application/json; charset=utf-8',
                     'Cache-Control': `public, max-age=${CACHE_QUOTE}`, ...cors(origin) } });
      } catch (e) {
        return json({ error: 'upstream failed', detail: String(e), elapsed_ms: Date.now() - t0,
                      colo: coloOf(request) }, 502, origin);
      }
    }

    // ---- /futchart：台指期的分時序列（日盤與夜盤都走這裡）
    //      symbol 例：TXFJ6-F（日盤近月）／TXFJ6-M（夜盤近月）。前端從 /fut 的報價清單撈近月，
    //      所以月份碼不用寫死在任何一邊（每個月都在換）。
    if (url.pathname === '/futchart') {
      const sym = (url.searchParams.get('symbol') || '').toUpperCase();
      if (!FUT_SYMBOL.test(sym)) return json({ error: 'bad symbol', got: sym }, 400, origin);
      const viaDeno = await futViaDeno('/futchart?symbol=' + sym);
      if (viaDeno) return new Response(viaDeno, { status: 200,
        headers: { 'Content-Type': 'application/json; charset=utf-8', 'X-TW-Via': 'deno',
                   'Cache-Control': `public, max-age=${CACHE_CHART}`, ...cors(origin) } });
      /* ★ 2026-12-03：Deno 拿不到時，先給 Cron 存下的那一份（同一支合約、15 分鐘內），
         直連期交所那條路從 #281 起幾乎都是 520，排在最後當保險。*/
      const kept = await nightKept(env, sym, 15 * 60 * 1000);
      if (kept) return new Response(kept.body, { status: 200,
        headers: { 'Content-Type': 'application/json; charset=utf-8', 'X-TW-Via': 'kv',
                   'X-TW-At': String(kept.at), 'Cache-Control': `public, max-age=${CACHE_CHART}`, ...cors(origin) } });
      const upstream = futChartRequest(sym);
      const t0 = Date.now();
      try {
        const r = await fetchRetry(upstream);   // 同上：POST 不可帶 cf 快取選項，會回 520
        const txt = await r.text();
        // 同 /fut：上游 5xx 改回 502 JSON（#281），成功那條路沒動
        if (r.status >= 500) return futUpstreamFail('futchart', sym.endsWith('-M') ? 'night' : 'day', r, txt, t0, request, origin);
        return new Response(txt, { status: safeStatus(r.status),
          headers: { 'Content-Type': 'application/json; charset=utf-8',
                     'Cache-Control': `public, max-age=${CACHE_CHART}`, ...cors(origin) } });
      } catch (e) {
        return json({ error: 'upstream failed', detail: String(e), elapsed_ms: Date.now() - t0,
                      colo: coloOf(request) }, 502, origin);
      }
    }

    // ---- /chart：當日分時（加權 / 櫃買 / 台指期）
    if (url.pathname === '/chart') {
      const id = (url.searchParams.get('id') || '').toUpperCase();
      const target = CHART_FILES[id];
      if (!target) {
        return json({ error: 'bad id', allowed: Object.keys(CHART_FILES) }, 400, origin);
      }
      return relay(target, origin, 'chart', CACHE_CHART);
    }

    // ---- /y：Yahoo 的當日分 K（補早盤用；個股沒有官方分時檔）
    if (url.pathname === '/y') {
      const sym = (url.searchParams.get('symbol') || '').toUpperCase();
      const iv = url.searchParams.get('interval') || '1m';
      const range = url.searchParams.get('range') || '1d';
      if (!Y_SYMBOL.test(sym)) return json({ error: 'bad symbol', got: sym }, 400, origin);
      if (!Y_INTERVAL.has(iv)) return json({ error: 'bad interval', allowed: [...Y_INTERVAL] }, 400, origin);
      if (!Y_RANGE.has(range)) return json({ error: 'bad range', allowed: [...Y_RANGE] }, 400, origin);
      return relay(`${YAHOO}${encodeURIComponent(sym)}?interval=${iv}&range=${range}`,
                   origin, 'yahoo', CACHE_CHART);
    }

    // /quote 與 /stream 共用同一套代號檢查 —— 兩條路的規則不一致的話，
    // 「退回輪詢」就會變成「換一條路就被擋」，那退回等於沒用。
    const parsed = parseTokens(url.searchParams.get('ex_ch') || '');
    if (parsed.error) return json(parsed.error, 400, origin);
    const target = `${UPSTREAM}?json=1&delay=0&ex_ch=${encodeURIComponent(parsed.tokens.join('|'))}`;
    return relay(target, origin, 'quote', CACHE_QUOTE);
  }
};

/** 打上游、加邊緣快取、補上 CORS 標頭。/quote、/chart、/y 共用。 */
async function relay(target, origin, kind, ttl) {
    const seconds = ttl || CACHE_CHART;
    // 邊緣快取：同樣的請求在 ttl 秒內只真的打上游一次
    const cache = caches.default;
    const cacheKey = new Request(target, { method: 'GET' });
    let hit = await cache.match(cacheKey);
    if (hit) {
      const body = await hit.text();
      return new Response(body, {
        status: 200,
        headers: Object.assign(
          { 'content-type': 'application/json; charset=utf-8', 'x-proxy-cache': 'HIT' },
          cors(origin)),
      });
    }

    let upstream;
    try {
      const head = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36',
        'Accept': 'application/json, text/plain, */*',
        'Accept-Language': 'zh-TW,zh;q=0.9',
      };
      // Referer 只對證交所有意義；送給 Yahoo 反而怪
      if (kind !== 'yahoo') head['Referer'] = 'https://mis.twse.com.tw/stock/index.jsp';
      upstream = await fetch(target, {
        headers: head,
        cf: { cacheTtl: seconds, cacheEverything: true },
      });
    } catch (e) {
      return json({ error: 'upstream unreachable', detail: String(e).slice(0, 200) }, 502, origin);
    }
    if (!upstream.ok) {
      return json({ error: 'upstream error', status: upstream.status }, 502, origin);
    }

    const text = await upstream.text();
    const cached = new Response(text, {
      headers: {
        'content-type': 'application/json; charset=utf-8',
        'Cache-Control': `public, max-age=${seconds}`,
      },
    });
    await cache.put(cacheKey, cached.clone());

    return new Response(text, {
      status: 200,
      headers: Object.assign(
        { 'content-type': 'application/json; charset=utf-8',
          'x-proxy-cache': 'MISS', 'x-proxy-kind': kind },
        cors(origin)),
    });
}

/* ================================================================ /stream 用的東西
 *
 * 這一整段只服務 SSE。上面那些 relay/json 一個字都沒動 ——
 * 舊的 /quote 仍然是原本的樣子，所以前端退回輪詢時走的是「本來就在跑的那條路」，
 * 不是另外寫一條沒人驗過的備援。
 */

/** /quote 與 /stream 共用的代號檢查。回 { tokens } 或 { error }。 */
function parseTokens(raw) {
  const s = (raw || '').trim();
  if (!s) return { error: { error: 'missing ex_ch' } };
  const tokens = s.split('|').filter(Boolean);
  if (tokens.length > MAX_TOKENS) {
    return { error: { error: 'too many symbols', max: MAX_TOKENS, got: tokens.length } };
  }
  const bad = tokens.find(t => !EX_CH.test(t));
  if (bad) return { error: { error: 'bad ex_ch token', token: bad } };
  return { tokens };
}

/** 現在是台北時間的哪一段。Worker 跑在 UTC，所以自己加 8 小時再判斷。
 *  只看星期幾，**不管國定假日** —— 跟前端 live.js 的 isIntraday 同一個理由：
 *  假日照跑只會拿到上一個交易日的數字（畫面上有資料時間），
 *  不值得為此在兩邊各維護一份行事曆。 */
function sessionNow() {
  const d = new Date(Date.now() + 8 * 3600 * 1000);
  const w = d.getUTCDay();
  if (w === 0 || w === 6) return 'closed';
  const m = d.getUTCHours() * 60 + d.getUTCMinutes();
  if (m >= 9 * 60 && m <= 13 * 60 + 35) return 'trade';            // 盤中
  if ((m >= 8 * 60 + 30 && m < 9 * 60) || (m > 13 * 60 + 35 && m <= 14 * 60 + 30)) return 'edge';
  return 'closed';                                                  // 夜間／假日
}

/** 打上游一次，瞬斷就再試一次。
 *
 *  為什麼要有：期交所那兩支是 POST，不能走邊緣快取（見 /fut、/futchart 裡的註解），
 *  所以每一次都是真的連出去，偶發的連線重置就會直接變成使用者眼前的空白。
 *  只重試一次、間隔 250ms —— 再多就會拖長使用者等待，而且 Worker 的 CPU 額度也有限。
 *  ★ 重試要重建 Request：Request 的 body 是 stream，用過就不能再用。 */
async function fetchRetry(req, tries = 1) {
  /* ★★ 2026-09-24 改寫（DECISIONS #256）。這一支原本會「瞬斷就再試一次」，
     而且每次都 `req.clone()`。實測證明那個設計自己變成了兇手：

       同一輪端點探測（台北 02:04，夜盤交易中）
         期交所直連 ............ 200，**271ms**
         經我們的 Worker ....... **520**，**3859ms / 4204ms**

     期交所本身又快又好；Worker 花了快四秒才死掉 —— 那是「卡住然後被平台砍」。
     4 秒 ≈ 兩次嘗試 ＋ 250ms 間隔，也就是重試把**卡住的時間乘以二**，
     把一次可以快速失敗的請求，變成一次超時致死的請求。
     免費方案的 Worker 撐不住這種等待，對外就是 520（而 520 我們接不到，
     所以連「回 502 講原因」的機會都沒有）。

     改成三件事：
       ① **預設只打一次**（tries = 1）。上游 271ms 就回得來，會卡住的是網路不是上游，
          重試救不了、只會把死亡時間拉長。
       ② ~~加 8 秒硬性逾時~~ —— **這一輪先不做**，兩種寫法都有副作用，實測都被驗收擋下來：
          · `fetch(req, { signal })`：只要 init 非空，fetch 就會**依 init 重造 Request**，
            那一步把 body 轉走 → 上游收到空 body → 回空資料（跟原本的空白沒兩樣）。
          · `Promise.race` ＋ `setTimeout`：不碰 Request，但會留下一個懸空的計時器，
            在節流那幾條驗收裡造成額外的上游請求。
          逾時本身是對的方向（快速失敗好過卡到被砍），但它是**加分項不是必要項**，
          沒有一個乾淨寫法之前不硬塞。真正救命的是下面那層全域錯誤邊界 ——
          有了它，卡住至少會變成一個讀得到的訊息。
       ③ ~~不再 clone~~ —— **這一條是錯的，已經改回來**（離線驗收當場抓到）。
          期交所那兩支 POST 的 Request 物件是**共用的**（/fut、/futchart、/futstream 走同一份），
          而 Request 的 body 是 stream，**用過一次就空了** ——
          不 clone 的話第二次之後送出去的是空 body，期交所回空資料，畫面一樣是空白。
          clone 不是「為了重試」才需要的，是「為了共用」才需要的。**一律 clone。**
     ⚠ 呼叫端只要照舊 `await fetchRetry(req)` 就好；真的想要重試就明確傳 tries=2，
       但在免費方案上**不建議**，理由如上。 */
  let last;
  for (let i = 0; i < tries; i++) {
    try {
      // ★ 一律 clone：這些 Request 是共用的，body 是 stream，用過就空了（見上面 ③）。
      const r = await fetch(req.clone());
      if (r.status < 500 || i === tries - 1) return r;
      last = r;
    } catch (e) {
      last = e;
      if (i === tries - 1) throw e;
    }
    await new Promise(res => setTimeout(res, 250));
  }
  if (last instanceof Response) return last;
  throw last;
}

/** 期交所台指期夜盤：台北 15:00 ~ 翌日 05:00（週一~週五開盤，週五夜盤跨到週六凌晨）。
 *  **只給 /health 看**，不影響任何一支端點的行為 —— /fut 與 /futchart 一律照打，
 *  要不要顯示由前端的時鐘決定（site/market3.js 的 futSession()）。 */
function futSessionNow() {
  const d = new Date(Date.now() + 8 * 3600 * 1000);
  const w = d.getUTCDay();
  const m = d.getUTCHours() * 60 + d.getUTCMinutes();
  if (m >= 15 * 60 && w >= 1 && w <= 5) return 'night';        // 週一~週五 15:00 之後
  if (m < 5 * 60 && w >= 2 && w <= 6) return 'night';          // 週二~週六凌晨（前一晚延續）
  return 'closed';
}

/** 這一段時間該多久問上游一次。closed 不進迴圈（見 openStream）。 */
function pollMsFor(sess) {
  const ms = sess === 'trade' ? POLL_TRADE_MS : POLL_EDGE_MS;
  return Math.max(POLL_MIN_MS, ms);
}

/** 去 mis 拿一份原始文字，**走邊緣快取**。
 *
 *  這就是「多個瀏覽器共用同一份上游結果」的實作：
 *  同一組代號在 ttl 秒內，不管有幾條 SSE 連線、幾個分頁，
 *  真的打到 mis 的只有第一次，其餘都吃快取。
 *  ttl 直接設成輪詢間隔 —— 比間隔長會讓推送變鈍，比間隔短就等於沒有節流。 */
async function misText(tokens, ttlSec) {
  const target = `${UPSTREAM}?json=1&delay=0&ex_ch=${encodeURIComponent(tokens.join('|'))}`;
  const cache = caches.default;
  const key = new Request(target, { method: 'GET' });
  const hit = await cache.match(key);
  if (hit) return { text: await hit.text(), cached: true };

  const r = await fetch(target, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36',
      'Accept': 'application/json, text/plain, */*',
      'Accept-Language': 'zh-TW,zh;q=0.9',
      'Referer': 'https://mis.twse.com.tw/stock/index.jsp',
    },
    cf: { cacheTtl: ttlSec, cacheEverything: true },
  });
  if (!r.ok) throw new Error('upstream ' + r.status);
  const text = await r.text();
  await cache.put(key, new Response(text, {
    headers: { 'content-type': 'application/json; charset=utf-8',
               'Cache-Control': `public, max-age=${ttlSec}` },
  }));
  return { text, cached: false };
}

/** 把回應裡「會變但不代表行情變了」的尾巴切掉，只留真正的行情內容。
 *
 *  mis 每一次回應都會附 queryTime／exKey／cachedAlive，**它們每次都不一樣**。
 *  直接比整串文字的話「永遠都在變」，等於沒有去重，5 秒推一次一模一樣的東西。
 *  切在 "queryTime" 之前，前面剩下的就是 msgArray + rtcode 那一段。
 *
 *  ★ 刻意用字串比對而不是 JSON.parse 再比欄位：免費方案每次調用只有 10ms CPU，
 *    一條連線要跑幾十輪，把 60KB 的 JSON 解析幾十次一定會超時。
 *    字串切一刀再比一次，成本幾乎是零。 */
function meaningful(text) {
  const i = text.indexOf('"queryTime"');
  return i > 0 ? text.slice(0, i) : text;
}

/** 組一則 SSE 訊息。data 可能有換行，逐行加 `data: ` 才符合規格。 */
function sse(event, payload) {
  const body = typeof payload === 'string' ? payload : JSON.stringify(payload);
  const lines = body.split('\n').map(l => 'data: ' + l).join('\n');
  return `event: ${event}\n${lines}\n\n`;
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

/** 開一條 SSE 連線。 */
function openStream(tokens, origin, request, ctx) {
  const { readable, writable } = new TransformStream();
  const writer = writable.getWriter();
  const enc = new TextEncoder();
  const send = s => writer.write(enc.encode(s));

  const sess = sessionNow();
  const pollMs = pollMsFor(sess);

  const pump = (async () => {
    let last = '';
    try {
      // retry 告訴瀏覽器：連線斷了隔 3 秒自己回來。前端另外還有自己的退避，
      // 兩邊都有是故意的 —— 瀏覽器內建那套在某些情況下不會觸發（例如 404）。
      await send(`retry: ${SSE_RETRY_MS}\n\n`);
      await send(sse('hello', {
        session: sess, pollMs, symbols: tokens.length,
        maxMs: STREAM_MAX_MS, at: Date.now(),
      }));

      const started = Date.now();
      let first = true;
      while (true) {
        if (request.signal && request.signal.aborted) break;   // 使用者關了分頁
        let payload = null;
        try {
          const got = await misText(tokens, Math.ceil(pollMs / 1000));
          const sig = meaningful(got.text);
          // ★ 只有值真的變了才推。first 例外 ——
          //   剛連上（含斷線重連）一定要先給一份完整快照，
          //   不然「斷線期間漏掉的值」就永遠補不回來。
          if (first || sig !== last) { payload = got.text; last = sig; }
        } catch (e) {
          await send(sse('warn', { error: String(e).slice(0, 120) }));
        }
        if (payload !== null) await send(sse('quote', payload));
        first = false;

        // 非交易時段不進迴圈空轉：給一份快照就收掉，前端會自己退回慢速輪詢。
        if (sess === 'closed') {
          await send(sse('idle', { reason: '非交易時段，改由前端慢速輪詢' }));
          break;
        }
        if (Date.now() - started + pollMs > STREAM_MAX_MS) {
          await send(sse('bye', { reason: 'rotate', hint: '連線輪替，請立刻重連' }));
          break;
        }
        await send(`: hb ${Date.now()}\n\n`);   // 心跳，讓中間的代理不要把連線當成死的
        await sleep(pollMs);
      }
    } catch (e) {
      /* writer.write 失敗＝對面已經走了，這是正常結束，不是錯誤 */
    } finally {
      try { await writer.close(); } catch (e) { /* 已經關了 */ }
    }
  })();

  if (ctx && ctx.waitUntil) ctx.waitUntil(pump);

  return new Response(readable, {
    status: 200,
    headers: Object.assign({
      'content-type': 'text/event-stream; charset=utf-8',
      'cache-control': 'no-cache, no-transform',
      'connection': 'keep-alive',
      'x-accel-buffering': 'no',        // 叫中間層不要緩衝，不然推送會卡住
    }, cors(origin)),
  });
}

/* ================================================================ /futstream 用的東西
 *
 * 這一整段只服務台指期夜盤的 SSE。上面的 `/stream`、`relay()`、`misText()`、
 * `meaningful()`、`sessionNow()` 一個字都沒動 —— 現貨那條推送的行為完全維持原樣，
 * 夜盤壞掉不會連累現貨，反過來也一樣（DECISIONS #255 教訓 2：失敗要獨立）。
 */

/** 期交所報價清單（getQuoteList）的上游請求。`/fut` 與 `/futstream` 共用同一份，
 *  兩條路不可以長得不一樣 —— 不然「退回輪詢」就會變成「換一條路就拿到不同的東西」。
 *  ★ 這是 POST，所以**絕對不准**帶 `cf: { cacheTtl / cacheEverything }`（DECISIONS #255 ③）。 */
function futQuoteRequest(night) {
  return new Request(TAIFEX_QUOTE, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'Referer': 'https://mis.taifex.com.tw/futures/',
      'Origin': 'https://mis.taifex.com.tw',
      'User-Agent': 'Mozilla/5.0 (compatible; tw-rotation/1.0)',
    },
    body: TAIFEX_BODY(night),
  });
}

/** 期交所分時序列（getChartData1M）的上游請求。同上，`/futchart` 與 `/futstream` 共用。
 *  ★ SymbolID 一定要是**字串**，送陣列會被回 400（2026-09-19 就是這樣白等了一輪）。 */
function futChartRequest(sym) {
  return new Request(TAIFEX_CHART, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'Referer': 'https://mis.taifex.com.tw/futures/',
      'Origin': 'https://mis.taifex.com.tw',
      'User-Agent': 'Mozilla/5.0 (compatible; tw-rotation/1.0)',
    },
    body: JSON.stringify({ SymbolID: sym }),
  });
}

/* ---- 共用上游：模組作用域（isolate 層）的小記憶體 -----------------------------
 *
 * ★ 它保證什麼
 *   **同一個 isolate 裡**同時開著的多條 `/futstream` 連線，在 ttl 內只會真的打期交所一次。
 *   而且「同時抵達的第二條」不會另外開一次連線 —— 它會等第一條那個還沒回來的
 *   Promise（`futInflight`），所以尖峰時刻也不會變成 N 條連線 ＝ N 次上游請求。
 *
 * ★ 它**不**保證什麼
 *   Cloudflare 隨時可以起一個新的 isolate、也隨時可以把舊的收掉，
 *   跨 isolate、跨機房一律不共用。所以它是**節流**，不是**正確性**：
 *   任何邏輯都不准假設「別人已經幫我抓過了」，拿不到就自己抓、抓不到就往下報錯。
 *   最壞的情況（每條連線都在自己的 isolate）＝ 退化成「每條連線各打各的」，
 *   那正是這個方案的下限，而下限本來就是可以接受的（見上面間隔的算法）。
 *
 * ★ 為什麼不用 `caches.default`
 *   期交所那兩支是 POST。技術上可以自己捏一個 GET 當 cache key 把結果塞進去，
 *   但那是在**今天才剛壞過三次**的那條路徑上再加一個新的失敗點（put 失敗、
 *   快取回舊值、Vary 打架…），而它換到的只是「跨 isolate 也能共用」。
 *   節流的目標是「不要打爆期交所」，isolate 層已經達到了，不值得為此再冒一次險。
 *   ⚠ 更不准做的是把 `cf: { cacheTtl, cacheEverything }` 掛回 POST 上 —— 那會回 520。
 */
const futMemo = new Map();       // key -> { text, at }
const futInflight = new Map();   // key -> Promise<string>（正在飛的那一次）
const FUT_MEMO_MAX = 8;          // 日盤/夜盤各一把 ＋ 幾支近月合約，夠用了

async function futMemoFetch(key, ttlMs, make) {
  const fresh = futMemo.get(key);
  // 乘 0.9 是為了「自己的下一輪不要吃到自己上一輪的快取」：
  // 迴圈每 ttlMs 問一次，計時器早個幾毫秒觸發就會剛好踩在邊界上，白白少推一輪。
  if (fresh && Date.now() - fresh.at < ttlMs * 0.9) return { text: fresh.text, cached: true };
  let p = futInflight.get(key);
  if (!p) {
    p = (async () => {
      const r = await fetchRetry(make());          // ★ POST：不帶任何 cf 快取選項
      if (!r.ok) throw new Error('upstream ' + r.status);
      const text = await r.text();
      if (futMemo.size >= FUT_MEMO_MAX) futMemo.clear();
      futMemo.set(key, { text, at: Date.now() });
      return text;
    })();
    futInflight.set(key, p);
    // 成功或失敗都要把「正在飛」清掉，不然一次失敗會把這把鑰匙永久卡死
    p.then(() => {}, () => {}).then(() => {
      if (futInflight.get(key) === p) futInflight.delete(key);
    });
  }
  return { text: await p, cached: false };
}

/* ---- 去重：期交所回應裡「真的代表行情變了」的那幾段 ---------------------------
 *
 * 目的跟現貨那支 `meaningful()` 一樣，但**切法完全不同**。
 * 現貨是把尾巴的 `queryTime` 切掉就好（會變的東西集中在尾巴）；
 * 期交所沒有那種欄位，它每一次都在動的是**委買賣五檔**
 * （CBidPrice1~5 / CAskSize1~5 / CBidCount / CAskUnit / CBest* / CExt*），
 * 而那些欄位我們**一格都沒有顯示**。拿整串去比等於每一輪都推，去重形同虛設。
 *
 * 所以改成反過來做：**只留我們真的會畫到畫面上的那一段**。
 *   · 報價清單（getQuoteList）：每一檔從 `"CTotalVolume"` 到 `"CTestTime"` 那一段，
 *     剛好涵蓋 量／開／高／低／成交／參考價／漲跌停／結算價／未平倉／日期／時間。
 *   · 分時序列（getChartData1M）：`Quote` 裡從 `"COpenPrice"` 到 `"CBidCount"` 那一段，
 *     再加上 `Ticks` 陣列**最後那 220 個字**（最新的一根一定在尾巴；
 *     fixture 證實同一分鐘的那一根會被就地改寫，所以尾巴會跟著動）。
 *
 * ★ 這個切法是拿 fixture 驗過的（docs/fixtures/taifex_night_probe.json）：
 *     `taifex_chartdata_1m_night_full` 與 `our_worker_futchart_night` 相隔 4 秒，
 *     成交價 48013、累計量 22622、最後一根 Tick 完全一樣，只有五檔在動
 *     → 切完必須**相等**（不推）。
 *     `taifex_chartdata_1m_night` 是再早 6 秒那一份（48009／22616／最後一根不同）
 *     → 切完必須**不等**（要推）。
 *   兩條都寫成斷言了，見 scripts/_uitest.py 的「夜盤推送」段落與離線驗收腳本。
 *
 * ★ 刻意不 `JSON.parse`：免費方案每次調用只有 10ms CPU，一條連線要跑幾十輪，
 *   把 34KB 的 JSON 解析幾十次一定超時。這裡只做 1 個 regex ＋ 1 個 slice。
 * ★ 認不出形狀（期交所改了欄位順序）就回整串 —— 退化成「每一輪都推」，
 *   **絕不會**退化成「該推卻不推」。寧可多送，不可以漏送。
 */
/* ⚠ 這兩個是模組層的常數，所以**旗標不可以亂改**：
   `FUT_SIG_QUOTE` 帶 `g` 是因為報價清單有好幾檔合約、要全部撈出來，
   而且它只能配 `String.prototype.match`（match 會自己把 lastIndex 歸零）。
   換成 `.exec()` 或 `.test()` 就會變成有狀態的，第二次呼叫從上次的位置接著找 ——
   那會讓去重「有時候有效有時候沒效」，是最難查的一種壞法。
   `FUT_SIG_CHART` 不帶 `g`，所以配 `.exec()` 是安全的。
   上限 500／600 是從 fixture 量出來的（實際約 330／250 個字），
   超出就當作認不出形狀 → 回整串 → 退化成「每輪都推」，不會漏送。 */
const FUT_SIG_QUOTE = /"CTotalVolume"[^\n]{0,500}?"CTestTime"/g;
const FUT_SIG_CHART = /"COpenPrice"[^\n]{0,600}?"CBidCount"/;

function futMeaningful(text, kind) {
  if (kind === 'chart') {
    const m = FUT_SIG_CHART.exec(text);
    // Ticks 是整份回應裡唯一的「陣列裡面裝陣列」，所以最後一個 ']]' 就是它的結尾。
    // 用它定位而不是直接 slice(-220)，是為了不去假設 RtData 底下欄位誰排最後。
    const e = text.lastIndexOf(']]');
    if (!m || e <= 0) return text;
    return m[0] + '|' + text.slice(Math.max(0, e - 220), e);
  }
  const m = text.match(FUT_SIG_QUOTE);
  return m ? m.join('|') : text;
}

/** 開一條夜盤的 SSE 連線。 */
function openFutStream(want, symbol, origin, request, ctx) {
  const { readable, writable } = new TransformStream();
  const writer = writable.getWriter();
  const enc = new TextEncoder();
  const send = s => writer.write(enc.encode(s));
  const sess = futSessionNow();

  const pump = (async () => {
    let lastQ = '', lastC = '';
    try {
      await send(`retry: ${SSE_RETRY_MS}\n\n`);
      await send(sse('hello', {
        session: sess, want, symbol, pollMs: FUT_POLL_QUOTE_MS, chartMs: FUT_POLL_CHART_MS,
        maxMs: FUT_STREAM_MAX_MS, at: Date.now(),
      }));

      /* ★ 非夜盤時段：**一個上游請求都不打**，直接說明原因收線。
         這裡刻意跟現貨那條不一樣（現貨會先給一份快照才收）——
         夜盤時段外打 MarketType=1，期交所回的是**日盤最後一筆**，
         把它推給前端就是 DECISIONS #255 ① 那個「拿日盤冒充夜盤」，
         而那正是 Andy 明講不要的東西。沒有東西可推的時候，最好的推送是不推。 */
      if (sess !== 'night' || want !== 'night') {
        await send(sse('idle', {
          reason: '非夜盤時段（台北 15:00～翌日 05:00），改由前端慢速輪詢',
          futSession: sess,
        }));
        return;
      }

      const started = Date.now();
      let first = true;
      let chartAt = 0;
      while (true) {
        if (request.signal && request.signal.aborted) break;   // 使用者關了分頁

        // ---- 報價：10 秒一次（見上面間隔的算法）
        try {
          const got = await futMemoFetch('q|' + want, FUT_POLL_QUOTE_MS, () => futQuoteRequest(want === 'night'));
          const sig = futMeaningful(got.text, 'quote');
          /* first 例外：剛連上（含斷線重連、4 分鐘輪替）一定要先給一份完整快照，
             不然斷線期間漏掉的值永遠補不回來 —— 跟現貨那條同一個理由。 */
          if (first || sig !== lastQ) { lastQ = sig; await send(sse('fut', got.text)); }
        } catch (e) {
          await send(sse('warn', { which: 'fut', error: String(e).slice(0, 120) }));
        }

        // ---- 分時序列：60 秒一次。Ticks 一分鐘一根，問得更密在物理上拿不到新的一根。
        //      ★ 它跟報價**互不依賴地失敗**：這一支掛掉不准影響上面那一支，反之亦然。
        if (symbol && (first || Date.now() - chartAt >= FUT_POLL_CHART_MS)) {
          chartAt = Date.now();
          try {
            const got = await futMemoFetch('c|' + symbol, FUT_POLL_CHART_MS, () => futChartRequest(symbol));
            const sig = futMeaningful(got.text, 'chart');
            if (first || sig !== lastC) { lastC = sig; await send(sse('futchart', got.text)); }
          } catch (e) {
            await send(sse('warn', { which: 'futchart', error: String(e).slice(0, 120) }));
          }
        }
        first = false;

        if (Date.now() - started + FUT_POLL_QUOTE_MS > FUT_STREAM_MAX_MS) {
          await send(sse('bye', { reason: 'rotate', hint: '連線輪替，請立刻重連' }));
          break;
        }
        await send(`: hb ${Date.now()}\n\n`);       // 心跳，讓中間的代理不要把連線當成死的
        await sleep(Math.max(FUT_POLL_MIN_MS, FUT_POLL_QUOTE_MS));
      }
    } catch (e) {
      /* writer.write 失敗＝對面已經走了，這是正常結束，不是錯誤 */
    } finally {
      try { await writer.close(); } catch (e) { /* 已經關了 */ }
    }
  })();

  if (ctx && ctx.waitUntil) ctx.waitUntil(pump);

  return new Response(readable, {
    status: 200,
    headers: Object.assign({
      'content-type': 'text/event-stream; charset=utf-8',
      'cache-control': 'no-cache, no-transform',
      'connection': 'keep-alive',
      'x-accel-buffering': 'no',
    }, cors(origin)),
  });
}

/* ================================================================ 當日快照（tape）：給前端「今日時間軸」重播用
 *
 * Andy 2026-10-29：「即時功能 幫我新增一個時間軸，開盤到最新時間，可以播放當日狀況，資金流水、熱力圖也是」。
 * 重播要的是「09:00 以來每個時點，各檔股票的成交價與累積量」——族群層級的所有數字（輪盤座標、分流樹成交值、熱力圖面積與顏色）
 * 前端都能用既有的即時公式從這份快照算出來，所以伺服器只存**原料**，不存算好的結果（口徑只有一份，不會兩邊分岔）。
 *
 * 為什麼是 Worker Cron ＋ KV（沒選 GitHub Actions、也沒選 Yahoo 分 K）：
 *   · GitHub Actions 的 schedule 會延遲數小時（2026-10-20～23 實測，見 gh_cron_setup.md）；盤中每 5 分鐘一次靠不住，
 *     就算改用 gh-cron 準時派工，也是一天 54 次 workflow（啟動 20 秒＋commit 進 repo），repo 會被洗版。
 *   · Yahoo 分 K 延遲 20 分鐘、一檔一個請求，455 檔要 455 個請求。
 *   · Worker Cron 準時（Cloudflare 排程，不是 GitHub），資料來源仍是 mis（已在白名單 DECISIONS #108），
 *     一次 5 個請求（每批 100 檔）。KV 免費額度每天 1000 次寫入，這裡每天約 55 次。
 * 名單（哪些代號）：pipeline/build_payload 每天產出 site/data/tape_codes.json（人工族群＋題材成分股，約 455 檔，含上市／上櫃），
 *   這裡每天第一次執行時去抓一次、存進 KV（key=codes）。
 * 格式（KV key = tape:YYYYMMDD，NDJSON，一行一筆，Worker 這邊只做字串串接、不解析整份，省 CPU）：
 *   第一行 { date, codes:[...], y:[昨收...] }；之後每行 { t:"09:05", p:[成交價...], v:[累積張數...] }（順序同 codes，沒有就 null）
 * 休市日（颱風假、國定假日）：mis 回的 d 不是今天 → 整輪略過，不寫任何東西。
 * ⚠ Worker 免費方案每次 10ms CPU：這裡只 parse 5 份 mis 回應（共約 400KB）、其餘是字串串接；若實測被砍，改成只存分批 key。 */
const TAPE_SITES = ['https://liguligu-puipui.com', 'https://miaozike.github.io/tw-rotation'];
const TAPE_FIRST_MIN = 9 * 60;           // 09:00
const TAPE_LAST_MIN = 13 * 60 + 35;      // 13:35（13:30 收盤試撮結果會在 13:30 那筆）
const TAPE_BATCH = 100;
const TAPE_TTL = 30 * 24 * 3600;         // 30 天後自動過期（2026-11-06 由 8 天拉長：10-28、10-29 落地失敗時 KV 已過期補不回來；一天約 0.4MB，30 天 12MB，遠低於免費額度）

/** 台北時間的 { date:'YYYYMMDD', mins, dow }。 */
function tpeParts(ms) {
  const d = new Date(ms + 8 * 3600 * 1000);
  const p = (n) => String(n).padStart(2, '0');
  return { date: `${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}`,
           mins: d.getUTCHours() * 60 + d.getUTCMinutes(), dow: d.getUTCDay() };
}
const tapeHM = (mins) => `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;
const tapeNum = (v) => { const n = parseFloat(v); return isFinite(n) ? n : null; };

/** 今天的代號名單：KV 有今天抓的就用，沒有就去網站抓（失敗就沿用舊的）。回 [[code, 't'|'o'], ...]。 */
async function tapeCodes(env, today) {
  let cached = null;
  try { cached = await env.TAPE.get('codes', 'json'); } catch (e) { cached = null; }
  if (cached && cached.fetched === today && cached.list && cached.list.length) return cached.list;
  for (const site of TAPE_SITES) {
    try {
      const r = await fetch(site + '/data/tape_codes.json', { cf: { cacheTtl: 300, cacheEverything: true } });
      if (!r.ok) continue;
      const j = await r.json();
      const list = (j.codes || []).filter(x => x && /^[0-9A-Za-z]{2,8}$/.test(String(x[0]))).map(x => [String(x[0]), x[1] === 'otc' || x[1] === 'o' ? 'o' : 't']);
      if (list.length) {
        await env.TAPE.put('codes', JSON.stringify({ fetched: today, list }), { expirationTtl: TAPE_TTL });
        return list;
      }
    } catch (e) { /* 換下一個網站 */ }
  }
  return cached && cached.list ? cached.list : [];
}

/** 跑一輪並把結果（或例外）記在 KV 的 diag，方便從外面查「Cron 到底有沒有跑、卡在哪」。 */
async function tapeRun(env, nowMs) {
  let result;
  try { result = await tapeSnapshot(env, nowMs); } catch (e) { result = 'error:' + String((e && e.message) || e).slice(0, 200); }
  try { if (env && env.TAPE) await env.TAPE.put('diag', JSON.stringify({ at: new Date(nowMs).toISOString(), result }), { expirationTtl: TAPE_TTL }); } catch (e) { /* 忽略 */ }
  return result;
}

/** 一輪快照。回傳字串給測試看（'ok:0905'、'skip:...'）。 */
async function tapeSnapshot(env, nowMs) {
  if (!env || !env.TAPE) return 'skip:no-kv';
  const tp = tpeParts(nowMs);
  if (tp.dow === 0 || tp.dow === 6) return 'skip:weekend';
  if (tp.mins < TAPE_FIRST_MIN || tp.mins > TAPE_LAST_MIN) return 'skip:session';
  const slot = tapeHM(tp.mins - (tp.mins % 5));
  const key = 'tape:' + tp.date;
  const existing = await env.TAPE.get(key);
  if (existing && existing.indexOf('{"t":"' + slot + '"') >= 0) return 'skip:dup';
  const list = await tapeCodes(env, tp.date);
  if (!list.length) return 'skip:no-codes';
  const toks = list.map(([c, m]) => (m === 'o' ? 'otc_' : 'tse_') + c + '.tw');
  const chunks = [];
  for (let i = 0; i < toks.length; i += TAPE_BATCH) chunks.push(toks.slice(i, i + TAPE_BATCH));
  const heads = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36',
                  'Accept': 'application/json, text/plain, */*', 'Referer': 'https://mis.twse.com.tw/stock/index.jsp' };
  const got = await Promise.all(chunks.map(async (ch) => {
    try {
      const r = await fetch(`${UPSTREAM}?json=1&delay=0&ex_ch=${encodeURIComponent(ch.join('|'))}`, { headers: heads });
      if (!r.ok) return [];
      const j = await r.json();
      return j.msgArray || [];
    } catch (e) { return []; }
  }));
  const byCode = {};
  let today = 0;
  got.forEach(arr => arr.forEach(m => {
    if (!m || !m.c) return;
    if (String(m.d) === tp.date) today++;
    byCode[m.c] = m;
  }));
  if (!today) return 'skip:not-trading-day';           // mis 回的日期不是今天＝休市（颱風假、臨時休市）
  /* 成交價退位順序與前端 live.js normalise 完全一致（z → trade.z → 最佳買價 → 開盤 → 昨收），否則重播與即時會對不起來 */
  const pick = (m) => {
    let price = tapeNum(m.z);
    if (price === null) price = tapeNum((m.trade || {}).z);
    if (price === null && m.b) price = tapeNum(String(m.b).split('_')[0]);
    if (price === null) price = tapeNum(m.o);
    if (price === null) price = tapeNum(m.y);
    return price;
  };
  let order, header = '';
  if (existing) {
    try { order = JSON.parse(existing.slice(0, existing.indexOf('\n'))).codes; } catch (e) { order = null; }
  }
  if (!order) {
    order = list.map(x => x[0]);
    header = JSON.stringify({ date: `${tp.date.slice(0, 4)}-${tp.date.slice(4, 6)}-${tp.date.slice(6)}`, codes: order,
                              y: order.map(c => (byCode[c] ? tapeNum(byCode[c].y) : null)) }) + '\n';
  }
  const p = order.map(c => (byCode[c] ? pick(byCode[c]) : null));
  const v = order.map(c => (byCode[c] ? tapeNum(byCode[c].v) : null));
  const line = JSON.stringify({ t: slot, p, v }) + '\n';
  await env.TAPE.put(key, (existing || header) + line, { expirationTtl: TAPE_TTL });
  await env.TAPE.put('latest', tp.date, { expirationTtl: TAPE_TTL });
  return 'ok:' + slot;
}

/** GET /tape[?date=YYYYMMDD]：回 NDJSON；沒有就 404（前端會退回「頁面自己累積」）。 */
async function tapeRead(env, url, origin) {
  if (!env || !env.TAPE) return json({ error: 'tape not enabled' }, 404, origin);
  // ?diag=1：最近一次排程的結果（Cron 有沒有被叫、做了什麼、丟了什麼例外）；?run=1：現在手動跑一輪（同一格會去重，安全）
  // 12-02 資安：拿掉公開的 ?run=1（任何人可觸發外抓＋寫 KV，會灌爆免費額度）；排程照常由 Cron 跑
  if (url.searchParams.get('diag') === '1') return json({ diag: await env.TAPE.get('diag', 'json'), latest: await env.TAPE.get('latest') }, 200, origin);
  let date = (url.searchParams.get('date') || '').replace(/-/g, '');
  if (date && !/^\d{8}$/.test(date)) return json({ error: 'bad date' }, 400, origin);
  if (!date) date = (await env.TAPE.get('latest')) || '';
  const body = date ? await env.TAPE.get('tape:' + date) : null;
  if (!body) return json({ error: 'no tape', date }, 404, origin);
  return new Response(body, { status: 200, headers: Object.assign(
    { 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'public, max-age=20' }, cors(origin)) });
}

/* ================================================================ 夜盤分時快照（2026-12-03）
 * Andy 12-03 00:57：「台指期（夜盤）」圖 16:00～04:00 只有 1～2 個點，圖下寫「本頁每分鐘收集的成交價（非完整分時）」。
 * 根因：整段分時（期交所 getChartData1M）只在瀏覽器裡問 —— 正式網域直連 Deno 被 CORS 擋、轉打頁握手逾時、
 * Worker 直連期交所 520（#281），任何一段在使用者那邊失敗，畫面就只剩「頁面開著時自己收的點」。
 * 做法：伺服器端 Cron 每 2 分鐘經 Deno 問一次整段分時（getChartData1M 一次就回 15:00 起的每一分鐘），
 * 存進 KV（key＝fut:night，值＝期交所原始 JSON，metadata 帶時間與合約）；前端讀 GET /futnight。
 * ⚠ 來源只有期交所公開行情（mis.taifex.com.tw，經 Deno 代理），不新增任何來源。
 * ⚠ 失敗不寫 KV（保留上一份好的），只在錯誤原因改變時寫一次 diag，避免吃光每天 1000 次寫入額度。*/
const NIGHT_KEY = 'fut:night';
const NIGHT_TTL = 3 * 24 * 3600;

/** 夜盤時段（台北 15:00～翌日 05:05；週一～五晚上開、週二～六凌晨收）。多留 5 分鐘讓 05:00 那一根落地。 */
function nightOpenAt(nowMs) {
  const tp = tpeParts(nowMs);
  if (tp.mins >= 15 * 60 && tp.dow >= 1 && tp.dow <= 5) return true;
  if (tp.mins <= 5 * 60 + 5 && tp.dow >= 2 && tp.dow <= 6) return true;
  return false;
}

/** 近月夜盤合約代號的推算（跟 site/market3.js 的 futSymbol() 同一套：第三個星期三結算，當天起換下一個月）。 */
function nightSymbolGuess(nowMs) {
  const t = new Date(nowMs + 8 * 3600 * 1000);
  if (t.getUTCHours() < 6) t.setTime(t.getTime() - 12 * 3600 * 1000);   // 凌晨屬於前一晚開始的那一盤
  let y = t.getUTCFullYear(), m0 = t.getUTCMonth();
  const first = new Date(Date.UTC(y, m0, 1)).getUTCDay();               // 日=0
  const wed3 = 1 + ((3 - first + 7) % 7) + 14;
  if (t.getUTCDate() >= wed3) { m0 += 1; if (m0 > 11) { m0 = 0; y += 1; } }
  return 'TXF' + 'ABCDEFGHIJKL'.charAt(m0) + String(y % 10) + '-M';
}

/** 期交所報價清單原始 JSON → 夜盤成交量最大的那一支（就是前端 parseFutQuote 挑的那支）。 */
function nightSymbolFromQuote(txt) {
  try {
    const list = ((JSON.parse(txt).RtData || {}).QuoteList || [])
      .filter(q => q && FUT_SYMBOL.test(String(q.SymbolID || '')) && /-M$/.test(q.SymbolID));
    list.sort((a, b) => (parseFloat(b.CTotalVolume) || 0) - (parseFloat(a.CTotalVolume) || 0));
    return list.length ? String(list[0].SymbolID) : '';
  } catch (e) { return ''; }
}

async function nightRun(env, nowMs) {
  let result;
  try { result = await nightSnapshot(env, nowMs); } catch (e) { result = 'error:' + String((e && e.message) || e).slice(0, 200); }
  if (env && env.TAPE && !/^ok:|^skip:(session|no-kv)/.test(result)) {
    try {
      const prev = await env.TAPE.get('fut:night:diag', 'json');
      if (!prev || prev.result !== result) await env.TAPE.put('fut:night:diag', JSON.stringify({ at: new Date(nowMs).toISOString(), result }), { expirationTtl: NIGHT_TTL });
    } catch (e) { /* 忽略 */ }
  }
  return result;
}

/** 一輪夜盤快照。回傳字串給測試看（'ok:TXFL6-M:823'、'skip:...'、'fail:...'）。 */
async function nightSnapshot(env, nowMs) {
  if (!env || !env.TAPE) return 'skip:no-kv';
  if (!nightOpenAt(nowMs)) return 'skip:session';
  const sym = nightSymbolFromQuote(await futViaDeno('/fut?session=night') || '') || nightSymbolGuess(nowMs);
  let txt = await futViaDeno('/futchart?symbol=' + sym);
  if (!txt) {
    // Deno 不通才直連期交所（#281 起大多 520；通了就賺到）
    try { const r = await fetch(futChartRequest(sym)); if (r.status === 200) txt = await r.text(); } catch (e) { txt = null; }
  }
  if (!txt) return 'fail:upstream';
  let j;
  try { j = JSON.parse(txt); } catch (e) { return 'fail:not-json'; }
  if (String(j.RtCode || '0') !== '0') return 'fail:rtcode-' + j.RtCode;
  const rt = j.RtData || {};
  const n = (rt.Ticks || []).length;
  if (!n) return 'skip:no-ticks';
  await env.TAPE.put(NIGHT_KEY, txt, { expirationTtl: NIGHT_TTL,
    metadata: { at: nowMs, symbol: String(rt.SymbolID || sym), date: String((rt.Quote || {}).CDate || ''), n } });
  return 'ok:' + sym + ':' + n;
}

/** KV 裡那一份（合約要對得上、而且夠新）；沒有就回 null。 */
async function nightKept(env, sym, maxAgeMs) {
  if (!env || !env.TAPE || !/-M$/.test(sym)) return null;
  try {
    const g = await env.TAPE.getWithMetadata(NIGHT_KEY);
    const md = (g && g.metadata) || {};
    if (!g || !g.value || md.symbol !== sym || !(Date.now() - (+md.at || 0) <= maxAgeMs)) return null;
    return { body: g.value, at: +md.at || 0 };
  } catch (e) { return null; }
}

/** GET /futnight：回 KV 裡最近一份夜盤分時（期交所原始 JSON，跟 /futchart 同一個形狀）；沒有就 404。
 *  ?diag=1：最近一次失敗原因（成功的那幾輪不寫 diag，省寫入額度）。 */
async function nightRead(env, url, origin) {
  if (!env || !env.TAPE) return json({ error: 'futnight not enabled' }, 404, origin);
  if (url.searchParams.get('diag') === '1') {
    let md = null;
    try { md = (await env.TAPE.getWithMetadata(NIGHT_KEY)).metadata || null; } catch (e) { md = null; }
    return json({ diag: await env.TAPE.get('fut:night:diag', 'json'), latest: md }, 200, origin);
  }
  let g = null;
  try { g = await env.TAPE.getWithMetadata(NIGHT_KEY); } catch (e) { g = null; }
  if (!g || !g.value) return json({ error: 'no night snapshot' }, 404, origin);
  const md = g.metadata || {};
  return new Response(g.value, { status: 200, headers: Object.assign(
    { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=30',
      'x-tw-at': String(md.at || ''), 'x-tw-symbol': String(md.symbol || ''),
      'Access-Control-Expose-Headers': 'x-tw-at, x-tw-symbol' }, cors(origin)) });
}
