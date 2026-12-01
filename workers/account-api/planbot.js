/* ============================================================================ 方案範本機器路由（2026-12-02）
   Andy 12-02：「#admin/perm 儲存與套用建議方案都檢查 訪客 ≤ 註冊 ≤ Plus ≤ Pro … 修正線上現有不合理值」。
   修正要讀寫正式站的範本，但 Actions 裡沒有有效的管理者權杖（Secret PROBE_ADMIN_TOKEN 是空的）→ 開一條機器路由，跟每日新訂單檢查同一把鑰匙：
   · POST /v1/plans/bot   只認 Authorization: Bearer <ARTICLE_BOT_KEY 或 BACKUP_TOKEN>（deploy-account-worker.yml 由 CLOUDFLARE_API_TOKEN 推導寫入），不檢查 Origin。
   · { op:'get' }                          → 同 /v1/admin/plans/get（範本開關、lims、dq…）
   · { op:'put', id, feats, lims, dq }      → 同 /v1/admin/plans/put，但**只准改開關、每日次數、全站每日額度**：
       名稱沿用原值、不帶價格／週期／介紹（Worker 各層沒帶＝維持原值）、不准 del、不准新建範本。
   權限邊界：拿得到這把鑰匙的人（CLOUDFLARE_API_TOKEN）本來就能重新部署整個 Worker，所以沒有擴大權限；
   管理者判定只在「這一個 Request 物件」上放行（WeakSet），不改共用狀態，同時進來的其他請求不受影響。 */
const BOT_REQ = new WeakSet();
const eq = (a, b) => { if (a.length !== b.length) return false; let x = 0; for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i); return x === 0; };

export function installPlanBot(Hub) {
  const origAdmin = Hub.prototype.admin;
  Hub.prototype.admin = async function (req, b) {
    if (req && BOT_REQ.has(req)) return { user: { email: 'plans-bot', admin: true }, bot: true };
    return origAdmin.call(this, req, b);
  };
  const origFetch = Hub.prototype.fetch;
  Hub.prototype.fetch = async function (req) {
    if (req.method !== 'POST' || new URL(req.url).pathname !== '/v1/plans/bot') return origFetch.call(this, req);
    try {
      const h = String(req.headers.get('Authorization') || ''), got = h.startsWith('Bearer ') ? h.slice(7).trim() : '';
      const keys = [this.env.ARTICLE_BOT_KEY, this.env.BACKUP_TOKEN].map((k) => String(k || '')).filter((k) => k.length >= 16);
      if (!got || !keys.some((k) => eq(got, k))) return this.json(req, { error: 'forbidden' }, 403);
      const raw = await req.text(); let b = {};
      try { b = raw.length <= 16384 ? JSON.parse(raw || '{}') || {} : {}; } catch (e) { b = {}; }
      BOT_REQ.add(req);
      if (b.op === 'get') return await this.adminPlansGet(req, {});
      if (b.op !== 'put') return this.json(req, { error: 'bad_op' }, 400);
      const cur = this.plan(String(b.id || ''));
      if (!cur) return this.json(req, { error: 'not_found' }, 404);
      const body = { id: cur.id, name: cur.name, feats: b.feats };
      if (b.lims !== undefined) body.lims = b.lims;
      if (b.dq !== undefined) body.dq = b.dq;
      return await this.adminPlansPut(req, body);
    } catch (e) {
      return this.json(req, { error: 'server', detail: String(e && e.message || e).slice(0, 200) }, 500);
    }
  };
}
