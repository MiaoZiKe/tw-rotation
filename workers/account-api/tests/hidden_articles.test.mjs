/* 2026-12-02 隱藏文章防直取：站主用眼睛隱藏的分類／頻道，未登入與一般會員（含付費）一律拿不到清單與全文；站主照拿；公開後立即可取 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeHub } from '../harness.mjs';

const ORIGIN = 'https://miaozike.github.io';
const API = 'https://tw-account.example.workers.dev';
const SRC = 'https://src.example/articles/';
const CID = 'test-client.apps.googleusercontent.com';
const BT = 'test-backup-token-0123456789abcdef';
let clock = Date.parse('2026-12-02T04:00:00Z');
const env = { ALLOWED_ORIGINS: ORIGIN, GOOGLE_CLIENT_ID: CID, GOOGLE_CLIENT_SECRET: 's', ADMIN_EMAILS: 'andy@example.com', BACKUP_TOKEN: BT, ARTICLES_SRC: SRC, __now: () => clock };
const rand = () => Buffer.from(crypto.getRandomValues(new Uint8Array(24))).toString('base64url');
const b64u = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const pending = {};
const TC = 'secret-tc-code-1';
const sha = async (t) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map((x) => x.toString(16).padStart(2, '0')).join('');
const FILES = {
  index: { updated: '2026-12-01', articles: [
    { id: '2026-12-01-news-a', cat: 'news', title: '快訊甲' },
    { id: '2026-12-01-know-b', cat: 'know', title: '知識乙' },
    { id: '2026-12-01-intro-c', cat: 'intro', title: '產業鏈丙' },
  ] },
  'posts/2026-10-14-news-x': { title: '舊快訊全文', blocks: [{ t: 'p', x: '內文' }] },
  'ligu/index': { articles: [{ id: '2026-11-16-ligu-a', title: '哩股甲' }, { id: '2026-11-16-ligu-b', title: '哩股乙' }] },
  'ligu/2026-11-16-ligu-a': { title: '哩股甲全文', blocks: [] },
  'tech/index': { articles: [{ id: '2026-11-20-tech-a', title: '科技甲' }] },
  'tech/2026-11-20-tech-a': { title: '科技甲全文', blocks: [] },
  premarket: { items: [1] },
};
FILES.index.articles.push({ id: '2026-10-14-news-x', cat: 'news', title: '舊快訊' });
globalThis.fetch = async (url, init) => {
  const u = String(url);
  if (u.startsWith('https://oauth2.googleapis.com/token')) {
    const p = new URLSearchParams(init.body); const hit = pending[p.get('code')];
    if (!hit) return new Response('{"error":"invalid_grant"}', { status: 400 });
    return Response.json({ id_token: 'x.' + b64u(hit.claims) + '.sig', access_token: 'at' });
  }
  if (u.startsWith(SRC)) {
    const k = u.slice(SRC.length).replace(/\.json$/, '');
    if (k === 'unlock') return Response.json({ ligu: { sha256: [await sha(TC)] } });
    return FILES[k] ? Response.json(structuredClone(FILES[k])) : new Response('404', { status: 404 });
  }
  throw new Error('測試不准連外網：' + u);
};
async function login(hub, email) {
  const n = rand();
  const s = await hub.fetch(new Request(`${API}/auth/start?n=${n}&mode=popup&ret=${encodeURIComponent(ORIGIN + '/')}`));
  const g = new URL(s.headers.get('Location')); const cookie = s.headers.get('Set-Cookie').split(';')[0];
  const code = 'c-' + rand();
  pending[code] = { claims: { iss: 'https://accounts.google.com', aud: CID, sub: 'sub-' + email, email, email_verified: true, name: email.split('@')[0], exp: clock / 1000 + 3600, nonce: g.searchParams.get('nonce') } };
  await hub.fetch(new Request(`${API}/auth/callback?code=${code}&state=${g.searchParams.get('state')}`, { headers: { Cookie: cookie } }));
  return (await (await hub.fetch(new Request(API + '/auth/redeem', { method: 'POST', headers: { Origin: ORIGIN, 'content-type': 'text/plain' }, body: JSON.stringify({ n }) }))).json()).tok;
}
const pj = async (hub, path, body) => { const r = await hub.fetch(new Request(API + path, { method: 'POST', headers: { Origin: ORIGIN, 'content-type': 'text/plain' }, body: JSON.stringify(body) })); return { s: r.status, j: await r.json() }; };
const bot = async (hub, body) => { const r = await hub.fetch(new Request(API + '/v1/articles/jobs/bot', { method: 'POST', headers: { Authorization: 'Bearer ' + BT }, body: JSON.stringify(body) })); return { s: r.status, j: await r.json() }; };
const ids = (r) => (r.j.data && r.j.data.articles || []).map((a) => a.id);

test('隱藏分類：訪客／一般會員拿不到清單與全文，站主照拿；打開眼睛立即可取', async () => {
  const { hub } = makeHub(env);
  const andy = await login(hub, 'andy@example.com'), bob = await login(hub, 'bob@example.com');
  assert.equal((await pj(hub, '/v1/articles/tabs/put', { t: andy, hidden: ['news', 'intro', 'know', 'all'] })).s, 200);
  for (const t of [undefined, bob]) {
    const r = await pj(hub, '/v1/articles/file', { t, path: 'index' });
    assert.equal(r.s, 200); assert.deepEqual(ids(r), [], '三類全隱藏＝非站主清單是空的');
    assert.equal((await pj(hub, '/v1/articles/file', { t, path: 'posts/2026-10-14-news-x' })).s, 404, '隱藏分類的舊全文拿不到');
  }
  assert.equal(ids(await pj(hub, '/v1/articles/file', { t: andy, path: 'index' })).length, 4, '站主拿得到全部');
  assert.equal((await pj(hub, '/v1/articles/file', { t: andy, path: 'posts/2026-10-14-news-x' })).j.data.title, '舊快訊全文');
  /* 只打開 know → 只出現 know；單篇隱藏照樣拿掉 */
  await pj(hub, '/v1/articles/tabs/put', { t: andy, hidden: ['news', 'intro', 'all'] });
  assert.deepEqual(ids(await pj(hub, '/v1/articles/file', { path: 'index' })), ['2026-12-01-know-b']);
  await pj(hub, '/v1/articles/hidden/put', { t: andy, id: '2026-12-01-know-b', hide: true });
  assert.deepEqual(ids(await pj(hub, '/v1/articles/file', { path: 'index' })), []);
  /* 消息分頁 */
  assert.equal((await pj(hub, '/v1/articles/file', { path: 'premarket' })).s, 200);
  await pj(hub, '/v1/articles/tabs/put', { t: andy, hidden: ['premarket'] });
  assert.equal((await pj(hub, '/v1/articles/file', { path: 'premarket' })).s, 404);
  assert.equal((await pj(hub, '/v1/articles/file', { t: andy, path: 'premarket' })).s, 200);
  /* 壞路徑 */
  for (const path of ['../x', 'unlock', 'ligu/../../x', 'a/b/c', '']) assert.equal((await pj(hub, '/v1/articles/file', { path })).s, 400, path);
});

test('隱藏頻道：預設隱藏，show 標記才公開；IG 私訊憑證單篇任何人、清單要登入；站主照拿', async () => {
  const { hub } = makeHub(env);
  const andy = await login(hub, 'andy@example.com'), bob = await login(hub, 'bob@example.com');
  await pj(hub, '/v1/articles/tabs/put', { t: andy, hidden: ['showtech'] });
  for (const t of [undefined, bob]) {
    assert.equal((await pj(hub, '/v1/articles/file', { t, path: 'ligu/index' })).s, 404, '哩股清單拿不到');
    assert.equal((await pj(hub, '/v1/articles/file', { t, path: 'ligu/2026-11-16-ligu-a' })).s, 200, '12-02 補：頻道單篇直接連結任何人可讀（IG／Threads 貼文連結不帶憑證）');
    assert.equal((await pj(hub, '/v1/articles/file', { t, path: 'tech/2026-11-20-tech-a' })).s, 200, '科技透明圈公開中');
  }
  assert.equal(ids(await pj(hub, '/v1/articles/file', { t: andy, path: 'ligu/index' })).length, 2, '站主看得到');
  assert.equal((await pj(hub, '/v1/articles/file', { tc: TC, path: 'ligu/2026-11-16-ligu-a' })).s, 200, '私訊憑證：單篇任何人');
  assert.equal((await pj(hub, '/v1/articles/file', { tc: TC, path: 'ligu/index' })).s, 200, '12-04 私訊憑證：訪客（沒登入）也給清單');
  assert.equal((await pj(hub, '/v1/articles/file', { path: 'ligu/index' })).s, 404, '沒有憑證的訪客：清單不給');
  assert.equal((await pj(hub, '/v1/articles/file', { t: bob, tc: TC, path: 'ligu/index' })).s, 200, '私訊憑證＋登入：清單給');
  assert.equal((await pj(hub, '/v1/articles/file', { t: bob, tc: 'wrong-code', path: 'ligu/index' })).s, 404, '錯的憑證不給');
  await pj(hub, '/v1/articles/tabs/put', { t: andy, hidden: [] });
  assert.equal((await pj(hub, '/v1/articles/file', { path: 'tech/index' })).s, 404, '拿掉 show 標記＝科技透明圈立即變隱藏');
  await pj(hub, '/v1/articles/tabs/put', { t: andy, hidden: ['showligu'] });
  assert.equal((await pj(hub, '/v1/articles/file', { path: 'ligu/index' })).s, 200, '打開眼睛立即公開');
});

test('全文 API：隱藏分類對非站主（含不限額方案的人以外）一律 404、不扣額度；站主照拿', async () => {
  const { hub } = makeHub(env);
  const andy = await login(hub, 'andy@example.com'), bob = await login(hub, 'bob@example.com');
  hub.artInit();
  assert.equal((await bot(hub, { op: 'put_body', id: '2026-12-01-news-a', json: { title: '快訊甲', cat: 'news', blocks: [] } })).s, 200);
  await pj(hub, '/v1/articles/tabs/put', { t: andy, hidden: ['news'] });
  const r = await pj(hub, '/v1/articles/get', { t: bob, id: '2026-12-01-news-a' });
  assert.equal(r.s, 404); assert.equal(r.j.post, undefined);
  assert.equal((await pj(hub, '/v1/articles/get', { id: '2026-12-01-news-a' })).s, 401);
  assert.equal((await pj(hub, '/v1/articles/get', { t: andy, id: '2026-12-01-news-a' })).j.post.title, '快訊甲');
});

test('12-02 補：頻道單篇被站主單篇隱藏 → 非站主 404、站主照拿；頻道白名單外的資料夾 400；暫時公開那條也擋隱藏分類', async () => {
  const { hub } = makeHub(env);
  const andy = await login(hub, 'andy@example.com'), bob = await login(hub, 'bob@example.com');
  assert.equal((await pj(hub, '/v1/articles/hidden/put', { t: andy, id: '2026-11-16-ligu-a', hide: true })).s, 200);
  for (const t of [undefined, bob]) {
    const r = await pj(hub, '/v1/articles/file', { t, tc: TC, path: 'ligu/2026-11-16-ligu-a' });
    assert.equal(r.s, 404); assert.equal(r.j.data, undefined);
  }
  assert.equal((await pj(hub, '/v1/articles/file', { t: andy, path: 'ligu/2026-11-16-ligu-a' })).s, 200);
  for (const path of ['logos/index', 'news/2026-12-01-news-a', 'premarket/index']) assert.equal((await pj(hub, '/v1/articles/file', { path })).s, 400, path);
});

test('Worker 的 PRIV_KEYS 與 site/articles.js 的 PRIV 表一致（加頻道兩邊都要加）', async () => {
  const { readFileSync } = await import('node:fs');
  const w = readFileSync(new URL('../articles.js', import.meta.url), 'utf8');
  const s = readFileSync(new URL('../../../site/articles.js', import.meta.url), 'utf8');
  const wk = JSON.parse(w.match(/const PRIV_KEYS = (\[[^\]]*\])/)[1].replace(/'/g, '"'));
  const blk = s.match(/const PRIV = \{([\s\S]*?)\n {2}\};/)[1];
  const sk = [...blk.matchAll(/^\s{4}([a-z]{2,20}): \{/gm)].map((m) => m[1]);
  assert.deepEqual(wk.slice().sort(), sk.slice().sort());
});

/* 2026-12-04 私訊訪客放行：帶憑證沒登入 → 清單給、單篇每天限 art.dm.n 篇（預設 5），第 6 篇 402；同一篇重看不算；登入會員不限；隔天歸零 */
test('私訊訪客：每日篇數上限＋註冊會員不限＋隔天歸零', async () => {
  const { hub } = makeHub(env);
  for (let i = 0; i < 8; i++) FILES['ligu/2026-11-16-ligu-d' + i] = { title: '哩股丁' + i, blocks: [] };
  const gpj = async (body, g) => { const r = await hub.fetch(new Request(API + '/v1/articles/file', { method: 'POST', headers: Object.assign({ Origin: ORIGIN, 'content-type': 'text/plain' }, g ? { 'X-Tw-Guest': g } : {}), body: JSON.stringify(body) })); return { s: r.status, j: await r.json() }; };
  const r1 = await gpj({ tc: TC, path: 'ligu/2026-11-16-ligu-d0' });
  assert.equal(r1.s, 200); assert.equal(r1.j.dm.limit, 5); assert.deepEqual(r1.j.dm.used, ['2026-11-16-ligu-d0']);
  const g = r1.j.dm.g; assert.match(g, /^g1\./, '第一次發訪客編號');
  assert.equal((await gpj({ tc: TC, path: 'ligu/2026-11-16-ligu-d0' }, g)).j.dm.used.length, 1, '同一篇重看不重算');
  assert.equal((await gpj({ tc: TC, path: 'ligu/2026-11-16-ligu-d1' }, g)).s, 200);
  assert.equal((await gpj({ tc: TC, path: 'ligu/2026-11-16-ligu-d2' }, g)).s, 200);
  assert.equal((await gpj({ tc: TC, path: 'ligu/2026-11-16-ligu-d3' }, g)).s, 200);
  assert.equal((await gpj({ tc: TC, path: 'ligu/2026-11-16-ligu-d4' }, g)).s, 200);
  const over = await gpj({ tc: TC, path: 'ligu/2026-11-16-ligu-d5' }, g);
  assert.equal(over.s, 402); assert.equal(over.j.error, 'quota'); assert.equal(over.j.data, undefined, '超過不給全文');
  assert.equal((await gpj({ tc: TC, path: 'ligu/2026-11-16-ligu-d0' }, g)).s, 200, '今天讀過的仍可重讀');
  const bob = await login(hub, 'bob@example.com');
  const m = await gpj({ t: bob, tc: TC, path: 'ligu/2026-11-16-ligu-d6' }, g);
  assert.equal(m.s, 200); assert.equal(m.j.dm, undefined, '登入會員不計篇數');
  clock += 86400e3;
  assert.equal((await gpj({ tc: TC, path: 'ligu/2026-11-16-ligu-d5' }, g)).s, 200, '隔天歸零');
  assert.equal((await gpj({ tc: 'wrong-code', path: 'ligu/2026-11-16-ligu-d4' }, g)).j.dm, undefined, '錯的憑證＝一般單篇連結，不計');
});
