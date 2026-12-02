// 夜盤分時快照（2026-12-03）離線驗收：假 KV、假 Deno，跑真的 worker.js 的 scheduled()、GET /futnight 與 /futchart 的 KV 退路
import worker from '/home/user/tw-rotation/workers/quote-proxy/worker.js';
const fails = [];
const ok = (n, c, d = '') => { console.log((c ? '  OK  ' : '  XX  ') + n + (c ? '' : '   <- ' + d)); if (!c) fails.push(n); };
globalThis.caches = { default: { async match() { return null; }, async put() {} } };
const kv = new Map(); let puts = 0;
const TAPE = {
  async get(k, t) { const v = kv.get(k); if (v == null) return null; return t === 'json' ? JSON.parse(v.value) : v.value; },
  async getWithMetadata(k) { const v = kv.get(k); return v ? { value: v.value, metadata: v.metadata || null } : { value: null, metadata: null }; },
  async put(k, value, o) { puts++; kv.set(k, { value, metadata: (o && o.metadata) || null }); },
};
const chartBody = (sym, n) => JSON.stringify({ RtCode: '0', RtData: { SymbolID: sym, Info: { Sessions: [{ Start: '1500', End: '0500' }] },
  Quote: { CDate: '20261202', CRefPrice: '41117' }, Field: ['T', 'O', 'H', 'L', 'C', 'V'],
  Ticks: Array.from({ length: n }, (_, i) => [String(150100 + i * 100), '41100', '41110', '41090', String(41100 + i), '10']) } });
let denoUp = true, denoReqs = [], misReqs = 0, tapeMis = 0;
globalThis.fetch = async (u) => {
  const url = String(u && u.url ? u.url : u);
  if (url.includes('deno.net')) {
    denoReqs.push(url);
    if (!denoUp) return new Response('down', { status: 502 });
    if (url.includes('/fut?session=night')) return new Response(JSON.stringify({ RtData: { QuoteList: [
      { SymbolID: 'TXF-P', CTotalVolume: '0' }, { SymbolID: 'TXFL6-M', CTotalVolume: '52000' }, { SymbolID: 'TXFA7-M', CTotalVolume: '300' }] } }), { status: 200 });
    if (url.includes('/futchart')) { const sym = url.split('symbol=')[1]; return new Response(chartBody(sym, 600), { status: 200 }); }
  }
  if (url.includes('mis.taifex.com.tw')) { misReqs++; return new Response('error code: 520', { status: 520 }); }
  if (url.includes('getStockInfo') || url.includes('tape_codes')) { tapeMis++; return new Response('{}', { status: 200 }); }
  return new Response('x', { status: 404 });
};
const at = (day, h, m) => Date.parse(`${day}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:03+08:00`);
const run = (ms, env = { TAPE }) => { let p; worker.scheduled({ scheduledTime: ms }, env, { waitUntil(x) { p = x; } }); return p; };
const get = (path) => worker.fetch(new Request('https://w' + path, { headers: { Origin: 'https://liguligu-puipui.com' } }), { TAPE }, { waitUntil() {} });

// 週三 12-02 晚上 20:00 台北（UTC 12:00，偶數分鐘）
await run(at('2026-12-02', 20, 0));
let rec = kv.get('fut:night');
ok('夜盤時段跑一輪 → KV 有一份整段分時', !!rec && JSON.parse(rec.value).RtData.Ticks.length === 600, rec && rec.value.slice(0, 80));
ok('合約取報價清單裡成交量最大的 -M（TXFL6-M）', rec && rec.metadata.symbol === 'TXFL6-M', rec && JSON.stringify(rec.metadata));
ok('metadata 帶時間與筆數', rec && rec.metadata.n === 600 && rec.metadata.at > 0, rec && JSON.stringify(rec.metadata));

const before = puts; denoReqs = [];
await run(at('2026-12-02', 20, 1));                       // 奇數分鐘：夜盤不跑
ok('奇數分鐘不跑（每 2 分鐘一次，省 KV 寫入額度）', puts === before && denoReqs.length === 0, puts - before);
await run(at('2026-12-02', 10, 0));                       // 台北 10:00（UTC 02:00）：只跑 tape，不跑夜盤
ok('日盤時間不跑夜盤', denoReqs.length === 0, denoReqs.join());
await run(at('2026-12-06', 20, 0));                       // 週日晚上 UTC 週日 → 根本不在 Cron 時段；直接叫也要擋
ok('週末不寫入', !denoReqs.length, denoReqs.join());

// 讀
let r = await get('/futnight');
let body = await r.text();
ok('GET /futnight 回 KV 那一份原始 JSON', r.status === 200 && body === rec.value);
ok('GET /futnight 帶 CORS 與時間標頭', r.headers.get('access-control-allow-origin') === 'https://liguligu-puipui.com' && r.headers.get('x-tw-symbol') === 'TXFL6-M');

// /futchart：Deno 掛了 → 退到 KV（同一支合約、15 分鐘內）
denoUp = false;
const realNow = Date.now; Date.now = () => at('2026-12-02', 20, 3);   // 「現在」＝快照後 3 分鐘
r = await get('/futchart?symbol=TXFL6-M');
ok('/futchart Deno 不通時改給 KV 那一份', r.status === 200 && r.headers.get('x-tw-via') === 'kv', r.status + ' ' + r.headers.get('x-tw-via'));
r = await get('/futchart?symbol=TXFA7-M');
ok('合約不同不拿 KV 冒充（照舊直連，回 502）', r.status === 502, r.status);
Date.now = () => at('2026-12-02', 20, 30);
r = await get('/futchart?symbol=TXFL6-M');
ok('超過 15 分鐘的舊快照不拿來冒充即時', r.status === 502, r.status);
Date.now = realNow;

// 失敗：不覆寫好的那一份、diag 只寫一次
const good = kv.get('fut:night').value;
const p0 = puts;
await run(at('2026-12-02', 21, 0)); await run(at('2026-12-02', 21, 2));
ok('上游失敗不覆寫上一份好的', kv.get('fut:night').value === good);
ok('連續同一種失敗只寫一次 diag', puts - p0 === 1, puts - p0);
r = await get('/futnight?diag=1');
const dj = await r.json();
ok('?diag=1 看得到失敗原因與最近一份', dj.diag && /^fail:/.test(dj.diag.result) && dj.latest && dj.latest.symbol === 'TXFL6-M', JSON.stringify(dj));

// 凌晨 04:30（週四凌晨，屬週三晚上那一盤）照跑；05:30 不跑
denoUp = true; denoReqs = [];
await run(at('2026-12-03', 4, 30));
ok('凌晨 04:30 照跑', denoReqs.length >= 1, denoReqs.length);
denoReqs = [];
await run(at('2026-12-03', 5, 30));
ok('05:30 之後不跑', denoReqs.length === 0, denoReqs.length);

ok('沒綁 KV 時不丟例外', (await run(at('2026-12-02', 20, 0), {})) !== 'x');
const r404 = await worker.fetch(new Request('https://w/futnight', { headers: { Origin: 'https://liguligu-puipui.com' } }), { TAPE: { async getWithMetadata() { return { value: null }; } } }, { waitUntil() {} });
ok('KV 沒資料時 /futnight 回 404', r404.status === 404, r404.status);
console.log(fails.length ? `\n${fails.length} 項沒過` : '\n全部通過');
process.exit(fails.length ? 1 : 0);
