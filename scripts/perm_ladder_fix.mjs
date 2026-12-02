/* 線上方案範本「訪客 ≤ 註冊會員 ≤ Plus ≤ Pro」檢查／修正（2026-12-02 Andy）。由 .github/workflows/perm-ladder-fix.yml 呼叫。
   規則與修法用 site/features.js 的 ladderCheck／ladderFix（跟 #admin/perm 防呆、#pricing 比較表同一份）：只把較高方案往上拉，不減任何人已有的。
   環境變數：API（Worker 網址）、KEY（機器鑰匙）、APPLY=1 才寫入（預設只檢查）、GROUPS_URL（族群清單，族群開關也一起檢查）。
   輸出：標準輸出＋ $GITHUB_STEP_SUMMARY（範本內容本來就由 /v1/plans/public 公開，不含會員資料）。 */
import fs from 'node:fs';
import vm from 'node:vm';

const API = String(process.env.API || '').replace(/\/$/, ''), KEY = process.env.KEY || '', APPLY = process.env.APPLY === '1';
const ctx = { window: {}, console };
vm.runInNewContext(fs.readFileSync(new URL('../site/features.js', import.meta.url), 'utf8'), ctx);
const F = ctx.window.TwFeatures;
const call = async (body) => {
  const r = await fetch(API + '/v1/plans/bot', { method: 'POST', headers: { Authorization: 'Bearer ' + KEY, 'content-type': 'text/plain' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (r.status !== 200) throw new Error(`Worker 回 HTTP ${r.status}：${JSON.stringify(j).slice(0, 200)}`);
  return j;
};
const out = [];
const log = (s) => { console.log(s); out.push(s); };

try {
  const g = await fetch(process.env.GROUPS_URL || 'https://liguligu-puipui.com/data/groups_today.json').then((r) => (r.ok ? r.json() : [])).catch(() => []);
  F.addGroups(Array.isArray(g) ? g : []);
} catch (e) { /* 族群清單拿不到：只檢查一般功能 */ }

const plans = (await call({ op: 'get' })).plans;
const name = (p) => F.ladName(p);
log(`## 方案階梯檢查（訪客 ≤ 註冊會員 ≤ Plus ≤ Pro）`);
log(`階梯：${F.ladder(plans).map(name).join(' ≤ ')}；全站每日額度：${F.ladder(plans).map((p) => `${name(p)} ${Number.isInteger(p.dq) ? p.dq : '不限'}`).join('、')}`);
const bad = F.ladderCheck(plans);
log(`\n### 現況違反 ${bad.length} 處`);
bad.forEach((x) => log(`- ${x.msg}`));
if (bad.length && APPLY) {
  /* 12-02：訪客「沒明寫次數＝不限」而註冊會員有明寫每日 N 次（Andy 在權限頁設的）→ 不把註冊會員拉成不限（會推翻他明寫的值），
     改成把訪客那格補成跟註冊會員一樣（只補訪客沒寫的格，訪客已明寫的不動）。其餘照 ladderFix 往上拉。 */
  const pre = plans.map((p) => ({ ...p, feats: { ...(p.feats || {}) }, lims: { ...(p.lims || {}) } }));
  const capped = [];
  F.ladderCheck(pre).forEach((x) => {
    const f = F.byId(x.fid); if (!f || x.what === 'dq' || f.kind !== 'bool' || x.lo.id !== 'guest' || x.hi.id !== 'free') return;
    const g = pre.find((p) => p.id === 'guest'), fr = pre.find((p) => p.id === 'free'), n = F.effOf(fr, f).n;
    if (Number.isInteger(g.lims[f.id]) || !F.effOf(fr, f).sw || !(n > 0 && n !== Infinity)) return;
    g.lims[f.id] = n; capped.push(`訪客・${f.name}：開・不限 → 每日 ${n} 次（跟 註冊會員 一樣）`);
  });
  const fx = F.ladderFix(pre);
  fx.changes = capped.concat(fx.changes);
  log(`\n### 修正（訪客沒寫的補成跟註冊會員一樣；其他只往上拉）${fx.changes.length} 項`);
  fx.changes.forEach((c) => log(`- ${c}`));
  const same = (a, b) => JSON.stringify(a || {}) === JSON.stringify(b || {});
  for (const p of fx.plans) {
    const o = plans.find((x) => x.id === p.id);
    if (same(o.feats, p.feats) && same(o.lims, p.lims) && (o.dq ?? null) === (p.dq ?? null)) continue;
    await call({ op: 'put', id: p.id, feats: p.feats, lims: p.lims, dq: Number.isInteger(p.dq) ? p.dq : null });
    log(`  ✓ 已寫入「${name(p)}」`);
  }
  const after = F.ladderCheck((await call({ op: 'get' })).plans);
  log(`\n### 修正後重新檢查：違反 ${after.length} 處`);
  after.forEach((x) => log(`- ${x.msg}`));
  if (after.length) process.exitCode = 1;
} else if (bad.length) {
  log('\n（只檢查，沒有寫入；要修正請用 apply=true 重跑）');
}
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, out.join('\n') + '\n');
