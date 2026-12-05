/* 計數緩衝（2026-12-05 週六優化）：usage／ev2／hstat 先在記憶體合併，最多每 60 秒寫一次。
 * 驗：① 同一分鐘 30 個分頁的心跳只寫一次 hstat；② 數字加總不少；③ 關分頁（leave）、非心跳請求、alarm 都會先寫入；
 *     ④ COUNT_FLUSH_MS=0 維持舊行為（立即寫）。
 * 跑法：node --test workers/account-api/tests/*.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeHub } from '../harness.mjs';

const ORIGIN = 'https://miaozike.github.io';
const API = 'https://tw-account.example.workers.dev';
const tpe = (s) => Date.parse(s.replace(' ', 'T') + ':00+08:00');
let clock = tpe('2026-12-05 10:00');
const env = (fm) => ({ ALLOWED_ORIGINS: ORIGIN, GOOGLE_CLIENT_ID: 'c', GOOGLE_CLIENT_SECRET: 's', ADMIN_EMAILS: 'andy@example.com', __now: () => clock, COUNT_FLUSH_MS: fm });
const post = (hub, path, body, ip = '1.1.1.1') => hub.fetch(new Request(API + path, { method: 'POST', headers: { Origin: ORIGIN, 'content-type': 'text/plain', 'CF-Connecting-IP': ip }, body: JSON.stringify(body) }));
const sid = (i) => 'sid-tab-' + String(i).padStart(4, '0');
const one = (db, q) => db.prepare(q).get();

function countingHub(fm) {
  const h = makeHub(env(fm));
  let writes = 0;
  const orig = h.hub.sql.exec.bind(h.hub.sql);
  h.hub.sql = { exec(q, ...a) { if (/^\s*INSERT INTO (usage|ev2|hstat)/i.test(q)) writes++; return orig(q, ...a); } };
  return { ...h, writes: () => writes };
}

test('同一分鐘 30 個分頁：計數合併成一次寫入，加總不少', async () => {
  clock = tpe('2026-12-05 10:00');
  const { hub, db, writes, getAlarm } = countingHub('60000');
  for (let i = 0; i < 30; i++) {
    const r = await post(hub, '/v1/beat', { sid: sid(i), r: 'flow', ev: { 'pv:flow': 1 }, e2: [['flow', 'chart', 'zoom', 2]] }, '1.1.1.' + (i % 200));
    assert.equal(r.status, 200);
  }
  assert.equal(writes(), 0, '60 秒內不寫');
  assert.ok(getAlarm() && getAlarm() <= clock + 70 * 1000, '排了保底 alarm（最晚 70 秒）');
  clock += 61 * 1000;
  await post(hub, '/v1/beat', { sid: sid(0), r: 'flow', ev: { 'pv:flow': 1 } });
  assert.equal(writes(), 3, 'usage、ev2、hstat 各一列');
  assert.equal(one(db, "SELECT n FROM usage WHERE k='pv:flow'").n, 31);
  assert.equal(one(db, "SELECT n FROM ev2 WHERE comp='chart'").n, 60);
  const h = one(db, 'SELECT pv, mins FROM hstat');
  assert.equal(h.pv, 30); assert.equal(h.mins, 30);
});

test('非心跳請求、關分頁、alarm 都會先把緩衝寫進去', async () => {
  clock = tpe('2026-12-05 11:00');
  let { hub, db } = countingHub('60000');
  await post(hub, '/v1/beat', { sid: sid(1), r: 'flow', ev: { 'pv:flow': 3 } });
  assert.equal(db.prepare("SELECT * FROM usage").all().length, 0);
  await post(hub, '/v1/admin/stats', { days: 7 });   // 沒權杖會 401，但寫入要先發生
  assert.equal(one(db, "SELECT n FROM usage WHERE k='pv:flow'").n, 3);

  ({ hub, db } = countingHub('60000'));
  await post(hub, '/v1/beat', { sid: sid(2), r: 'flow', ev: { 'pv:flow': 2 } });
  await post(hub, '/v1/beat', { sid: sid(2), r: 'flow', leave: 1 });
  assert.equal(one(db, "SELECT n FROM usage WHERE k='pv:flow'").n, 2, 'leave 立即寫');

  ({ hub, db } = countingHub('60000'));
  await post(hub, '/v1/beat', { sid: sid(3), r: 'flow', ev: { 'pv:flow': 4 } });
  clock += 70 * 1000;
  await hub.alarm();
  assert.equal(one(db, "SELECT n FROM usage WHERE k='pv:flow'").n, 4, 'alarm 保底寫入');
});

test('COUNT_FLUSH_MS=0：維持舊行為，每次心跳立即寫', async () => {
  clock = tpe('2026-12-05 12:00');
  const { hub, db, writes } = countingHub('0');
  await post(hub, '/v1/beat', { sid: sid(5), r: 'flow', ev: { 'pv:flow': 1 } });
  assert.equal(one(db, "SELECT n FROM usage WHERE k='pv:flow'").n, 1);
  assert.ok(writes() >= 2);
});
