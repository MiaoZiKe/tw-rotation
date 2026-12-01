/* 方案範本機器路由（planbot.js）：鑰匙、只改開關／lims／dq、不改名稱價格、不准刪、別的請求不會被當成管理者 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeHub } from '../harness.mjs';

const API = 'https://tw-account.example.workers.dev';
const KEY = 'plans-bot-key-0123456789';
const mk = () => makeHub({ ALLOWED_ORIGINS: 'https://miaozike.github.io', ADMIN_EMAILS: 'andy@example.com', ARTICLE_BOT_KEY: KEY });
const bot = async (hub, body, key = KEY) => {
  const r = await hub.fetch(new Request(API + '/v1/plans/bot', { method: 'POST', headers: key ? { Authorization: 'Bearer ' + key } : {}, body: JSON.stringify(body) }));
  return { s: r.status, j: await r.json() };
};

test('沒鑰匙／錯鑰匙 → 403；get 回範本', async () => {
  const { hub } = mk();
  assert.equal((await bot(hub, { op: 'get' }, null)).s, 403);
  assert.equal((await bot(hub, { op: 'get' }, 'wrong-key-0123456789')).s, 403);
  const r = await bot(hub, { op: 'get' });
  assert.equal(r.s, 200);
  assert.ok(r.j.plans.some((p) => p.id === 'free'));
});

test('put 只改開關／lims／dq，名稱價格不變；不存在的範本 404；del 不生效', async () => {
  const { hub } = mk();
  const before = (await bot(hub, { op: 'get' })).j.plans.find((p) => p.id === 'free');
  const r = await bot(hub, { op: 'put', id: 'free', feats: { 'ind.3d': true }, lims: { 'ind.3d': 7 }, dq: 20, name: '亂改', price: 999, del: true });
  assert.equal(r.s, 200);
  const p = r.j.plans.find((x) => x.id === 'free');
  assert.equal(p.name, before.name);
  assert.equal(p.price, before.price);
  assert.equal(p.lims['ind.3d'], 7);
  assert.equal(p.dq, 20);
  assert.equal(p.feats['ind.3d'], true);
  assert.equal((await bot(hub, { op: 'put', id: 'nope', feats: {} })).s, 404);
  assert.equal((await bot(hub, { op: 'zap' })).s, 400);
});

test('一般 /v1/admin/plans/get 沒權杖仍然 403（機器放行只在那一個請求上）', async () => {
  const { hub } = mk();
  await bot(hub, { op: 'get' });
  const r = await hub.fetch(new Request(API + '/v1/admin/plans/get', { method: 'POST', headers: { Origin: 'https://miaozike.github.io' }, body: '{}' }));
  assert.equal(r.status, 403);
});
