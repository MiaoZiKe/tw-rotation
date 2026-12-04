/* 12-02 訂閱申請處理（Andy 20:56「處理」）：預約標「已通知」（notified）、一鍵寄開放通知（冪等）、測試申請排除新單通知。*/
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
const reqs = (hub, andy) => pj(hub, '/v1/admin/feedback/list', { t: andy }).then((r) => r.j.requests);

test('預約可標「已通知」（notified）、真訂閱不行；稽核寫 req_set', async () => {
  const { hub, db, bob, andy } = await setup();
  await pj(hub, '/v1/subscribe/request', { t: bob, plan: 'plus', period: 'month', note: '[預約開放通知] 冷啟動期預約' }); clock += 1000;
  await pj(hub, '/v1/subscribe/request', { t: bob, plan: 'plus', period: 'year', note: '要發票' });
  const rs = await reqs(hub, andy);
  const rv = rs.find((r) => r.kind === 'reserve'), sb = rs.find((r) => r.kind === 'subscribe');
  assert.ok(rv && sb);
  let r = await pj(hub, '/v1/admin/feedback/set', { t: andy, kind: 'request', id: sb.id, status: 'notified' });
  assert.equal(r.s, 400); assert.equal(r.j.error, 'not_reserve');
  r = await pj(hub, '/v1/admin/feedback/set', { t: andy, kind: 'request', id: rv.id, status: 'notified' });
  assert.equal(r.s, 200);
  assert.equal(db.prepare('SELECT status FROM sub_requests WHERE id = ?').get(rv.id).status, 'notified');
  r = await pj(hub, '/v1/admin/feedback/set', { t: andy, kind: 'request', id: rv.id, status: 'notified' });
  assert.equal(r.s, 409);
  const ev = db.prepare("SELECT detail FROM pay_events WHERE kind = 'req_set'").all().map((x) => JSON.parse(x.detail));
  assert.ok(ev.some((d) => d.to === 'notified' && d.req === rv.id));
  assert.equal((await pj(hub, '/v1/admin/feedback/set', { t: bob, kind: 'request', id: rv.id, status: 'new' })).s, 403);
});

test('一鍵寄開放通知：只寄預約者、同一人只寄一封、重按不重寄、寄完自動已通知；早鳥才寫 8 折', async () => {
  const { hub, db, bob, andy } = await setup();
  const cat = await login(hub, 'cat@example.com');
  await pj(hub, '/v1/subscribe/request', { t: bob, plan: 'plus', period: 'month', note: '[預約早鳥] 付費開放時享終身折扣' }); clock += 1000;
  await pj(hub, '/v1/subscribe/request', { t: bob, plan: 'plus', period: 'month', note: '[預約早鳥] 付費開放時享終身折扣' }); clock += 1000;
  await pj(hub, '/v1/subscribe/request', { t: cat, plan: 'plus', period: 'month', note: '[預約開放通知] 冷啟動期預約' }); clock += 1000;
  await pj(hub, '/v1/subscribe/request', { t: cat, plan: 'plus', period: 'year', note: '真的要訂' });
  const rs = await reqs(hub, andy);
  const all = rs.map((r) => r.id);
  assert.equal((await pj(hub, '/v1/admin/reserve/notify', { t: bob, ids: all })).s, 403);
  const r = await pj(hub, '/v1/admin/reserve/notify', { t: andy, ids: all });
  assert.equal(r.s, 200);
  assert.deepEqual(r.j.sent.sort(), ['bob@example.com', 'cat@example.com']);
  assert.equal(r.j.bad.length, 1);   // 真訂閱不寄
  const mails = (em) => db.prepare("SELECT subject, body FROM mail_out WHERE email = ? AND subject LIKE '%已開放訂閱%'").all(em);
  assert.equal(mails('bob@example.com').length, 1);
  assert.match(mails('bob@example.com')[0].subject, /早鳥 8 折已自動套用/);
  assert.match(mails('bob@example.com')[0].body, /https:\/\/liguligu-puipui\.com\/#pricing/);
  assert.equal(mails('cat@example.com').length, 1);
  assert.doesNotMatch(mails('cat@example.com')[0].subject + mails('cat@example.com')[0].body, /8 折/);   // 只預約開放通知的人沒有早鳥折扣，不能寫
  const st = db.prepare('SELECT note, status FROM sub_requests').all();
  for (const x of st) assert.equal(x.status, /^\[預約/.test(x.note) ? 'notified' : 'new');
  const r2 = await pj(hub, '/v1/admin/reserve/notify', { t: andy, ids: all });
  assert.deepEqual(r2.j.sent, []); assert.equal(r2.j.skipped.length, 2);
  assert.equal(db.prepare("SELECT COUNT(*) AS c FROM mail_out WHERE subject LIKE '%已開放訂閱%'").get().c, 2);
  assert.ok(db.prepare("SELECT COUNT(*) AS c FROM pay_events WHERE kind = 'req_notify'").get().c >= 4);
});

test('測試申請：標為測試 → 不算新單未讀、不進每日檢查；管理者自己送的自動算測試、不寄站主信', async () => {
  const { hub, db, bob, andy } = await setup();
  await pj(hub, '/v1/subscribe/request', { t: bob, plan: 'plus', period: 'year', note: '測試一下' }); clock += 1000;
  let u = await pj(hub, '/v1/admin/neworders/unread', { t: andy });
  assert.equal(u.j.subreq, 1);
  const id = (await reqs(hub, andy))[0].id;
  assert.equal((await pj(hub, '/v1/admin/feedback/test', { t: bob, ids: [id], test: true })).s, 403);
  assert.equal((await pj(hub, '/v1/admin/feedback/test', { t: andy, ids: [id], test: true })).j.changed, 1);
  u = await pj(hub, '/v1/admin/neworders/unread', { t: andy });
  assert.equal(u.j.subreq, 0);
  assert.equal(hub.ndCheck(clock).subscribe, 0);
  assert.equal((await reqs(hub, andy))[0].test, true);
  assert.ok(db.prepare("SELECT COUNT(*) AS c FROM pay_events WHERE kind = 'req_test'").get().c === 1);
  const before = db.prepare("SELECT COUNT(*) AS c FROM mail_out WHERE email = 'liguligu0818@gmail.com'").get().c;
  await pj(hub, '/v1/subscribe/request', { t: andy, plan: 'plus', period: 'month', note: '[預約早鳥] 自己測' }); clock += 1000;
  assert.equal(db.prepare("SELECT COUNT(*) AS c FROM mail_out WHERE email = 'liguligu0818@gmail.com'").get().c, before);
  const mine = (await reqs(hub, andy)).find((r) => r.email === 'andy@example.com');
  assert.equal(mine.test, true); assert.equal(mine.testAuto, true);
  assert.equal((await pj(hub, '/v1/admin/neworders/unread', { t: andy })).j.subreq, 0);
  /* 取消測試 → 回到未讀 */
  await pj(hub, '/v1/admin/feedback/test', { t: andy, ids: [id], test: false });
  assert.equal((await pj(hub, '/v1/admin/neworders/unread', { t: andy })).j.subreq, 1);
  /* 12-04：擁有者自己的申請也能按「不算測試」蓋過自動判定，再按「標為測試」回來 */
  const mid = mine.id;
  await pj(hub, '/v1/admin/feedback/test', { t: andy, ids: [mid], test: false });
  let me2 = (await reqs(hub, andy)).find((r) => r.id === mid);
  assert.equal(me2.test, false); assert.equal(me2.testAuto, false);
  await pj(hub, '/v1/admin/feedback/test', { t: andy, ids: [mid], test: true });
  me2 = (await reqs(hub, andy)).find((r) => r.id === mid);
  assert.equal(me2.test, true); assert.equal(me2.testAuto, false);
});

test('12-04 後加的管理者（非擁有者）送的申請不自動算測試', async () => {
  const { hub, bob, andy } = await setup();
  const bobEmail = 'bob@example.com';
  assert.equal((await pj(hub, '/v1/admin/admins/add', { t: andy, email: bobEmail })).s, 200);
  await pj(hub, '/v1/subscribe/request', { t: bob, type: 'refund', plan: 'plus', period: 'month', note: '退款' }); clock += 1000;
  const r = (await reqs(hub, andy)).find((x) => x.email === bobEmail);
  assert.equal(r.test, false); assert.equal(r.testAuto, false);
  assert.equal((await pj(hub, '/v1/admin/neworders/unread', { t: andy })).j.subreq, 1);
});
