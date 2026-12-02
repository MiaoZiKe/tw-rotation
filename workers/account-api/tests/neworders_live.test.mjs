/* 新單即時通知＋管理者未讀（neworders.js，2026-12-01 Andy：「有訪客點擊後有處裡除了需要 mail 通知我 這邊也要顯示，並且 我開啟網頁會跳訊息給我通知」）
   驗：訂閱申請／預約送出 → 當下寄站主信＋管理者鈴鐺；綠界建單 → 同樣；未讀數依管理者各自水位；seen 歸零；非管理者 403。*/
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeHub } from '../harness.mjs';

const ORIGIN = 'https://miaozike.github.io';
const API = 'https://tw-account.example.workers.dev';
const CID = 'test-client.apps.googleusercontent.com';
const BACK = ORIGIN + '/tw-rotation/';
const b64u = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const pending = {};
globalThis.fetch = async (url, init) => {
  if (String(url).startsWith('https://oauth2.googleapis.com/token')) {
    const p = new URLSearchParams(init.body);
    const hit = pending[p.get('code')];
    if (!hit) return new Response('{"error":"invalid_grant"}', { status: 400 });
    return Response.json({ id_token: 'x.' + b64u(hit.claims) + '.sig', access_token: 'at' });
  }
  throw new Error('測試不准連外網：' + url);
};
let clock = Date.parse('2026-12-01T04:00:00Z');
const env = () => ({ ALLOWED_ORIGINS: ORIGIN, GOOGLE_CLIENT_ID: CID, GOOGLE_CLIENT_SECRET: 's', ADMIN_EMAILS: 'andy@example.com', __now: () => clock });
const post = (hub, path, body) => hub.fetch(new Request(API + path, { method: 'POST', headers: { Origin: ORIGIN, 'content-type': 'text/plain' }, body: JSON.stringify(body) }));
const pj = async (hub, path, body) => { const r = await post(hub, path, body); return { s: r.status, j: await r.json() }; };
const rnd = () => Buffer.from(crypto.getRandomValues(new Uint8Array(24))).toString('base64url');
async function login(hub, email) {
  const n = rnd();
  const s = await hub.fetch(new Request(`${API}/auth/start?n=${n}&mode=popup&ret=${encodeURIComponent(ORIGIN + '/')}`));
  const g = new URL(s.headers.get('Location'));
  const cookie = s.headers.get('Set-Cookie').split(';')[0];
  const code = 'c-' + rnd();
  pending[code] = { claims: { iss: 'https://accounts.google.com', aud: CID, sub: 'sub-' + email, email, email_verified: true, name: email.split('@')[0], exp: clock / 1000 + 3600, nonce: g.searchParams.get('nonce') } };
  await hub.fetch(new Request(`${API}/auth/callback?code=${code}&state=${g.searchParams.get('state')}`, { headers: { Cookie: cookie } }));
  return (await (await post(hub, '/auth/redeem', { n })).json()).tok;
}
async function setup() {
  const { hub, db } = makeHub(env());
  db.prepare("INSERT OR IGNORE INTO plans (id, name, feats, builtin, updated, price, period) VALUES ('plus', 'Plus', '{}', 0, 0, 299, 'month')").run();
  db.prepare("UPDATE plans SET price = 299, period = 'month' WHERE id = 'plus'").run();
  hub.expInit(); db.prepare("UPDATE plans SET price_year = 2990 WHERE id = 'plus'").run();
  const bob = await login(hub, 'bob@example.com');
  const andy = await login(hub, 'andy@example.com');
  return { hub, db, bob, andy };
}
const ownerMail = (db) => db.prepare("SELECT subject, body FROM mail_out WHERE email = 'liguligu0818@gmail.com' ORDER BY created").all();
const andyBell = (db) => db.prepare("SELECT title, body FROM user_notices WHERE email = 'andy@example.com' ORDER BY created").all();

test('訂閱申請、預約早鳥送出 → 站主信＋管理者鈴鐺各一則、未讀 +1；同一筆不重複', async () => {
  const { hub, db, bob, andy } = await setup();
  let u = await pj(hub, '/v1/admin/neworders/unread', { t: andy });
  assert.equal(u.s, 200); assert.equal(u.j.total, 0);
  assert.equal((await pj(hub, '/v1/subscribe/request', { t: bob, plan: 'plus', period: 'year', note: '要發票' })).s, 200);
  clock += 1000;
  assert.equal((await pj(hub, '/v1/subscribe/request', { t: bob, plan: 'plus', period: 'month', note: '[預約早鳥] 付費開放時享終身折扣，非訂閱申請、不扣款' })).s, 200);
  const m = ownerMail(db);
  assert.equal(m.length, 2);
  assert.match(m[0].subject, /bob 訂閱申請 Plus（年繳）/);
  assert.match(m[1].subject, /預約早鳥/);
  const bell = andyBell(db);
  assert.equal(bell.length, 2);
  assert.match(bell[0].title, /^新訂閱申請：/); assert.match(bell[1].title, /^新預約：/);
  assert.match(bell[0].body, /#admin\/feedback/);
  u = await pj(hub, '/v1/admin/neworders/unread', { t: andy });
  assert.equal(u.j.subreq, 2); assert.equal(u.j.reserve, 1); assert.equal(u.j.total, 2);
  // bob 的鈴鐺不會收到
  assert.equal(db.prepare("SELECT COUNT(*) AS c FROM user_notices WHERE email = 'bob@example.com'").get().c, 0);
  // 非管理者看不到未讀
  assert.equal((await pj(hub, '/v1/admin/neworders/unread', { t: bob })).s, 403);
  assert.equal((await pj(hub, '/v1/admin/neworders/seen', { t: bob, cat: 'subreq' })).s, 403);
  // 看過 → 歸零；之後新的才算
  assert.equal((await pj(hub, '/v1/admin/neworders/seen', { t: andy, cat: 'nope' })).s, 400);
  u = await pj(hub, '/v1/admin/neworders/seen', { t: andy, cat: 'subreq' });
  assert.equal(u.s, 200); assert.equal(u.j.subreq, 0);
  clock += 1000;
  await pj(hub, '/v1/subscribe/request', { t: bob, plan: 'plus', period: 'month', note: '[預約開放通知] 冷啟動期預約' });
  u = await pj(hub, '/v1/admin/neworders/unread', { t: andy });
  assert.equal(u.j.subreq, 1);
});

test('綠界建單 → 站主信＋鈴鐺（帶訂單編號、連到綠界訂單分頁）、未讀 ecpay +1', async () => {
  const { hub, db, bob, andy } = await setup();
  const r = await pj(hub, '/v1/pay/ecpay/create', { t: bob, plan: 'plus', period: 'month', back: BACK });
  assert.equal(r.s, 200, JSON.stringify(r.j));
  const bell = andyBell(db);
  assert.equal(bell.length, 1);
  assert.match(bell[0].title, /^新訂單：bob Plus（月繳）/);
  assert.match(bell[0].body, new RegExp('訂單編號：' + r.j.id));
  assert.match(bell[0].body, /綠界/); assert.doesNotMatch(bell[0].body, /銀行轉帳/);
  assert.equal(ownerMail(db).length, 1);
  let u = await pj(hub, '/v1/admin/neworders/unread', { t: andy });
  assert.equal(u.j.ecpay, 1); assert.equal(u.j.bank, 0);
  u = await pj(hub, '/v1/admin/neworders/seen', { t: andy, cats: ['ecpay', 'bank'] });
  assert.equal(u.j.total, 0);
});

test('從沒看過：只算近 7 天', async () => {
  const { hub, db, andy } = await setup();
  hub.billInit();
  db.prepare("INSERT INTO sub_requests (id, uid, email, contact, plan, period, note, created, status, type) VALUES ('old', 'u', 'x@x', 'x@x', 'plus', 'month', '', ?, 'new', 'subscribe')").run(clock - 8 * 86400e3);
  db.prepare("INSERT INTO sub_requests (id, uid, email, contact, plan, period, note, created, status, type) VALUES ('new', 'u', 'x@x', 'x@x', 'plus', 'month', '', ?, 'new', 'subscribe')").run(clock - 86400e3);
  db.prepare("INSERT INTO sub_requests (id, uid, email, contact, plan, period, note, created, status, type) VALUES ('cx', 'u', 'x@x', 'x@x', 'plus', 'month', '', ?, 'new', 'cancel')").run(clock - 86400e3);
  const u = await pj(hub, '/v1/admin/neworders/unread', { t: andy });
  assert.equal(u.j.subreq, 1);
});

test('12-02 P0⑤：取消／退款申請算進未讀（creq，看過歸零）；轉帳待核款 review 獨立計數（處理掉才歸零）', async () => {
  const { hub, db, andy } = await setup();
  hub.payInit();
  const now = hub.now();
  for (const [id, type] of [['c1', 'cancel'], ['r1', 'refund']]) hub.q("INSERT INTO sub_requests (id, uid, email, contact, plan, period, note, created, status, type) VALUES (?, 'u', 'x@y.z', 'x@y.z', 'plus', 'month', '', ?, 'new', ?)", id, now, type);
  hub.q("INSERT INTO orders (id, uid, email, plan, plan_name, period, amount, method, status, created) VALUES ('LGREV0000001', 'u', 'x@y.z', 'plus', 'Plus', 'month', 299, 'bank', 'review', ?)", now - 9 * 86400000);
  let u = (await pj(hub, '/v1/admin/neworders/unread', { t: andy })).j;
  assert.deepEqual([u.creq, u.cancel, u.refund, u.review, u.subreq], [2, 1, 1, 1, 0]);
  assert.equal(u.total, 3);
  u = (await pj(hub, '/v1/admin/neworders/seen', { t: andy, cat: 'creq' })).j;
  assert.deepEqual([u.creq, u.review, u.total], [0, 1, 1], '看過申請歸零；待核款還在');
  db.prepare("UPDATE orders SET status = 'paid' WHERE id = 'LGREV0000001'").run();
  assert.equal((await pj(hub, '/v1/admin/neworders/unread', { t: andy })).j.total, 0);
});

test('12-02 未讀去重：同人同類型同方案週期送兩次只 +1；不同類型各算；看過後同組重按不再算新；取消退款同理', async () => {
  const { hub, andy, bob } = await setup();
  const sub = (body) => pj(hub, '/v1/subscribe/request', { t: bob, plan: 'plus', ...body });
  assert.equal((await sub({ period: 'month', note: '[預約早鳥] 付費開放時享終身折扣' })).s, 200); clock += 1000;
  assert.equal((await sub({ period: 'month', note: '[預約早鳥] 付費開放時享終身折扣' })).s, 200); clock += 1000;
  let u = (await pj(hub, '/v1/admin/neworders/unread', { t: andy })).j;
  assert.equal(u.subreq, 1, '同鍵送兩次只算 1'); assert.equal(u.reserve, 1); assert.equal(u.total, 1);
  assert.deepEqual(u.subreqKeys, ['bob@example.com|subscribe|預約早鳥|plus|month']);
  await sub({ period: 'month', note: '[預約開放通知] 冷啟動期預約' }); clock += 1000;   // 不同類型＝另一組
  await sub({ period: 'year', note: '' }); clock += 1000;                               // 不同週期＝另一組
  u = (await pj(hub, '/v1/admin/neworders/unread', { t: andy })).j;
  assert.equal(u.subreq, 3); assert.equal(u.reserve, 2);
  await pj(hub, '/v1/admin/neworders/seen', { t: andy, cat: 'subreq' }); clock += 1000;
  await sub({ period: 'month', note: '[預約早鳥] 付費開放時享終身折扣' }); clock += 1000;   // 看過、還沒處理的同組重按
  u = (await pj(hub, '/v1/admin/neworders/unread', { t: andy })).j;
  assert.equal(u.subreq, 0, '已讀以同鍵記錄：同組重按不再算新單');
  clock += 86400e3;   // 每人每天申請上限，隔天再送
  assert.equal((await sub({ period: 'month', note: '想要發票' })).s, 200);              // 真的新一組
  u = (await pj(hub, '/v1/admin/neworders/unread', { t: andy })).j;
  assert.equal(u.subreq, 1); assert.deepEqual(u.subreqKeys, ['bob@example.com|subscribe||plus|month']);
  // 取消／退款：同鍵兩筆只 +1
  hub.payInit();
  const now = hub.now();
  for (const id of ['c1', 'c2']) hub.q("INSERT INTO sub_requests (id, uid, email, contact, plan, period, note, created, status, type) VALUES (?, 'u', 'x@y.z', 'x@y.z', 'plus', 'month', '', ?, 'new', 'cancel')", id, now);
  u = (await pj(hub, '/v1/admin/neworders/unread', { t: andy })).j;
  assert.deepEqual([u.creq, u.cancel], [1, 1]);
});

test('12-02 未讀去重：同一張轉帳單「新進」又「待核款」，總數與付款紅點只算一次', async () => {
  const { hub, andy } = await setup();
  hub.payInit();
  hub.q("INSERT INTO orders (id, uid, email, plan, plan_name, period, amount, method, status, created) VALUES ('LGREV0000002', 'u', 'x@y.z', 'plus', 'Plus', 'month', 299, 'bank', 'review', ?)", hub.now());
  const u = (await pj(hub, '/v1/admin/neworders/unread', { t: andy })).j;
  assert.deepEqual([u.bank, u.review, u.pay, u.total], [1, 1, 1, 1]);
});
