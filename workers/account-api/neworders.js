/* ============================================================================ 每日新訂單檢查（2026-11-26）
   Andy：「需要新增這機制，確認每天是否有新訂單」（起因：管理區「訂閱申請」出現兩筆 [預約開放通知]，他分不出是不是真訂閱）。
   · POST /v1/orders/daily/bot  { op:'check'|'ack', upto? }   機器路由：不檢查 Origin，只認 Authorization: Bearer <ARTICLE_BOT_KEY 或 BACKUP_TOKEN>
     （ARTICLE_BOT_KEY 由 deploy-account-worker.yml 從 CLOUDFLARE_API_TOKEN 推導寫入；每日工作流程用同一個公式算 → Andy 不必設任何新金鑰）
   · check：回「上次確認之後」的新資料（水位 kv neworders_wm；從沒確認過＝近 24 小時；最多回溯 7 天），分四類：
       subscribe 真訂閱申請（sub_requests type=subscribe、備註不是 [預約開放通知]）
       reserve   冷啟動預約（備註開頭 [預約開放通知]，不扣款）
       cancel／refund 取消、退款申請
       orders    金流訂單（orders 表，只算 parent 為空的首單、不含測試單），再依狀態分
     只回數量與逐筆的「類型／方案／時間」，不回 email（工作流程會把摘要貼到 public repo 的 issue）。
     有「需要處理」的新單（真訂閱、取消、退款、金流訂單）時，順便用 payNotifyOwner 寄信給站主＋放管理者鈴鐺（ref 冪等：同一個水位只寄一次）。
   · ack { upto }：確認那一批已經送達（issue 開成功）才推進水位；失敗就不推，明天會連同今天一起補報，不會漏。
   ============================================================================ */
const DAY = 86400 * 1000;
const WM_KEY = 'neworders_wm';
const RESERVE_RE = /^\s*\[預約(?:開放通知|早鳥)\]/;   // 2026-12-02：[預約早鳥]（11-30 上線）也是預約、不扣款，不能算真訂閱
export function classifyRequest(r) {
  const t = r.type || 'subscribe';
  if (t === 'cancel' || t === 'refund') return t;
  return RESERVE_RE.test(String(r.note || '')) ? 'reserve' : 'subscribe';
}
export function installNewOrders(Hub) {
  const eq = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
  const tpe = (ms) => new Date(ms + 8 * 3600e3).toISOString().slice(0, 16).replace('T', ' ');
  Hub.prototype.ndCheck = function (now) {
    this.billInit();
    let wm = Number(this.kv(WM_KEY)) || 0;
    /* 12-02 付費統整 P0⑤：超過 7 天沒 ack 不再靜默截掉（以前 floor＝7 天，中間的申請會漏報）→ 照實從水位補報（最多回溯 60 天）＋站主告警 */
    const floor = now - 60 * DAY;
    if (!wm) wm = now - DAY;
    const stale = wm < now - 7 * DAY;
    if (wm < floor) wm = floor;
    const out = { since: wm, upto: now, sinceTpe: tpe(wm), uptoTpe: tpe(now), subscribe: 0, reserve: 0, cancel: 0, refund: 0, orders: 0, anomalies: 0, items: [], stale, staleDays: stale ? Math.floor((now - wm) / DAY) : 0 };
    if (stale) {
      this.payInit();
      this.payNotifyOwner(`每日新訂單檢查已 ${out.staleDays} 天沒有確認送達`, `每日新訂單檢查（daily-orders-check 工作流程）超過 7 天沒有回報確認，可能排程失敗或 issue 開不出來。\n這次照實補報 ${tpe(wm)} 起的全部新單，不會漏；請告知 Claude 檢查工作流程。`, 'ndstale-' + tpe(now).slice(0, 10), '異常：');
    }
    for (const r of this.q('SELECT id, plan, period, note, created, status, type FROM sub_requests WHERE created > ? AND created <= ? ORDER BY created', wm, now)) {
      const k = classifyRequest(r); out[k]++;
      out.items.push({ kind: k, plan: r.plan, period: r.period, at: tpe(r.created) });
    }
    try {
      this.payInit();
      for (const o of this.q('SELECT id, plan, period, amount, method, status, created FROM orders WHERE created > ? AND created <= ? AND parent IS NULL AND COALESCE(test, 0) = 0 ORDER BY created', wm, now)) {
        out.orders++;
        out.items.push({ kind: 'order', plan: o.plan, period: o.period, amount: o.amount, method: o.method, status: o.status, at: tpe(o.created) });
      }
      /* 2026-12-02：issue 只寫筆數不寫明細（public repo）→ 另回「近 24 小時有異常標記的訂單數」（含續扣子單、不含測試單；只回數量） */
      out.anomalies = this.q("SELECT COUNT(*) AS c FROM orders WHERE anomaly IS NOT NULL AND anomaly <> '' AND COALESCE(updated, created) > ? AND COALESCE(test, 0) = 0", now - DAY)[0].c;
    } catch (e) { /* 金流表還沒建＝沒有訂單 */ }
    out.actionable = out.subscribe + out.cancel + out.refund + out.orders;
    return out;
  };
  /* ============================================================ 新單即時通知＋未讀（2026-12-01）
     Andy：「有訪客點擊後有處裡除了需要 mail 通知我 這邊也要顯示，並且 我開啟網頁會跳訊息給我通知」
     · 訂閱申請／預約開放通知／預約早鳥送出、綠界訂單建立 → 當下 payNotifyOwner（寄信給站主＋每位管理者鈴鐺，ref 冪等）
     · POST /v1/admin/neworders/unread → 這位管理者「上次看過」之後的新單數（分 subreq 訂閱申請含預約／ecpay 綠界／bank 銀行轉帳）
     · POST /v1/admin/neworders/seen { cat } → 這位管理者看過該分類（水位＝現在）
     水位存 kv「nseen|<email>|<cat>」，每位管理者各自算；從沒看過＝近 7 天。 */
  /* 12-02 付費統整 P0⑤：creq＝取消／退款申請（跟訂閱申請分開算未讀）；另回 review＝目前「待核款」的轉帳單數（待辦數，處理掉才會歸零，不看水位） */
  const CATS = ['subreq', 'ecpay', 'bank', 'creq'];
  const seenKey = (em, c) => 'nseen|' + String(em || '').toLowerCase() + '|' + c;
  Hub.prototype.ndSeen = function (em, now) {
    const o = {};
    for (const c of CATS) { const v = Number(this.kv(seenKey(em, c))) || 0; o[c] = Math.max(v, now - 7 * DAY); }
    return o;
  };
  Hub.prototype.ndUnread = function (em, now) {
    this.billInit();
    const seen = this.ndSeen(em, now);
    const out = { now, seen, subreq: 0, reserve: 0, ecpay: 0, bank: 0, creq: 0, cancel: 0, refund: 0, review: 0 };
    for (const r of this.q("SELECT note, type FROM sub_requests WHERE created > ? AND COALESCE(type, 'subscribe') = 'subscribe'", seen.subreq)) {
      out.subreq++; if (classifyRequest(r) === 'reserve') out.reserve++;
    }
    try {
      this.payInit();
      out.ecpay = this.q("SELECT COUNT(*) AS c FROM orders WHERE method = 'ecpay' AND parent IS NULL AND created > ?", seen.ecpay)[0].c;
      out.bank = this.q("SELECT COUNT(*) AS c FROM orders WHERE method = 'bank' AND parent IS NULL AND created > ?", seen.bank)[0].c;
      out.review = this.q("SELECT COUNT(*) AS c FROM orders WHERE method = 'bank' AND parent IS NULL AND status = 'review' AND COALESCE(test, 0) = 0")[0].c;
    } catch (e) { /* 金流表還沒建 */ }
    for (const r of this.q("SELECT type FROM sub_requests WHERE created > ? AND type IN ('cancel', 'refund')", seen.creq)) { out.creq++; out[r.type]++; }
    out.total = out.subreq + out.ecpay + out.bank + out.creq + out.review;
    return out;
  };
  const RQ_NAME = { reserve: '預約', subscribe: '訂閱申請' };
  const perN = (p) => (p === 'year' ? '年繳' : '月繳');
  const origSubReq = Hub.prototype.subRoutes['/v1/subscribe/request'];
  const origEcCreate = Hub.prototype.subRoutes['/v1/pay/ecpay/create'];
  Object.assign(Hub.prototype.subRoutes, {
    '/v1/subscribe/request': async function (req, b) {
      const res = await origSubReq.call(this, req, b);
      if (res.status !== 200) return res;
      try {
        const id = (await res.clone().json()).id || '';
        const r = this.q('SELECT s.*, u.name FROM sub_requests s LEFT JOIN users u ON u.uid = s.uid WHERE s.id = ?', id)[0];
        if (r) {
          const k = classifyRequest(r), nm = r.name || r.email, pl = (this.plan(r.plan) || {}).name || r.plan;
          const kind = k === 'reserve' ? (/早鳥/.test(r.note || '') ? '預約早鳥' : '預約開放通知') : '訂閱申請';
          this.payNotifyOwner(`${nm} ${kind} ${pl}（${perN(r.period)}） ${tpe(r.created).slice(0, 10)}`,
            `有訪客送出了${kind}${k === 'reserve' ? '（預約，不扣款）' : ''}，請到管理區「意見反饋與訂閱申請」查看：#admin/feedback\n\n會員：${nm}\n會員 email：${r.email}\n聯絡 email：${r.contact}\n方案：${pl}（${perN(r.period)}）\n留言：${r.note || '（沒有留言）'}\n送出時間：${tpe(r.created)}（台北）`,
            'own-sub-' + id, '新' + RQ_NAME[k] + '：');
          try { await this.payMailFlush(); } catch (e) { /* 略 */ }
        }
      } catch (e) { /* 通知失敗不影響申請本身 */ }
      return res;
    },
    '/v1/pay/ecpay/create': async function (req, b) {
      const res = await origEcCreate.call(this, req, b);
      if (res.status !== 200) return res;
      try {
        const id = (await res.clone().json()).id || '';
        const o = this.q('SELECT o.*, u.name FROM orders o LEFT JOIN users u ON u.uid = o.uid WHERE o.id = ?', id)[0];
        if (o) {   // 綠界測試模式的單也通知（標明測試），站主才看得到有人按結帳
          const nm = o.name || o.email;
          this.payNotifyOwner(`${nm} ${o.plan_name}（${perN(o.period)}） ${tpe(o.created).slice(0, 10)}${o.test ? '（綠界測試模式）' : ''}`,
            `有會員按下結帳、建立了一筆綠界訂單（還沒付款；付款成功時會再寄一封通知，付款失敗不另外通知，請到「綠界訂單」看狀態），可到管理區「付款與訂單 → 綠界訂單」查看。\n\n訂單編號：${o.id}\n方案：${o.plan_name}（${perN(o.period)}${o.recur ? '・自動續扣' : ''}）\n金額：NT$ ${o.amount}\n會員：${nm}\n會員 email：${o.email}\n建立時間：${tpe(o.created)}（台北）`,
            'own-ecnew-' + id, '新訂單：');
        }
      } catch (e) { /* 通知失敗不影響結帳 */ }
      return res;
    },
    '/v1/admin/neworders/unread': async function (req, b) {
      const v = await this.admin(req, b); if (!v) return this.json(req, { error: 'forbidden' }, 403);
      return this.json(req, this.ndUnread(v.user.email, this.now()));
    },
    '/v1/admin/neworders/seen': async function (req, b) {
      const v = await this.admin(req, b); if (!v) return this.json(req, { error: 'forbidden' }, 403);
      const cats = (Array.isArray(b.cats) ? b.cats : [b.cat]).filter((c) => CATS.includes(c));
      if (!cats.length) return this.json(req, { error: 'bad_cat' }, 400);
      const now = this.now();
      for (const c of cats) this.setKv(seenKey(v.user.email, c), now);
      return this.json(req, this.ndUnread(v.user.email, now));
    },
  });
  const origFetch = Hub.prototype.fetch;
  Hub.prototype.fetch = async function (req) {
    if (req.method !== 'POST' || new URL(req.url).pathname !== '/v1/orders/daily/bot') return origFetch.call(this, req);
    try {
      const h = String(req.headers.get('Authorization') || ''), got = h.startsWith('Bearer ') ? h.slice(7).trim() : '';
      const keys = [this.env.ARTICLE_BOT_KEY, this.env.BACKUP_TOKEN].map((k) => String(k || '')).filter((k) => k.length >= 16);
      if (!got || !keys.some((k) => eq(got, k))) return this.json(req, { error: 'forbidden' }, 403);
      const raw = await req.text(); let b = {};
      try { b = raw.length <= 2048 ? JSON.parse(raw || '{}') || {} : {}; } catch (e) { b = {}; }
      const now = this.now();
      if (b.op === 'ack') {
        const upto = Number(b.upto);
        if (!Number.isFinite(upto) || upto > now + 60e3 || upto < now - 8 * DAY) return this.json(req, { error: 'bad_upto' }, 400);
        if (upto > (Number(this.kv(WM_KEY)) || 0)) this.setKv(WM_KEY, upto);
        return this.json(req, { ok: true, wm: Number(this.kv(WM_KEY)) });
      }
      if (b.op !== 'check') return this.json(req, { error: 'bad_op' }, 400);
      const r = this.ndCheck(now);
      if (r.actionable > 0) {
        const parts = [];
        if (r.orders) parts.push(`金流訂單 ${r.orders}`); if (r.subscribe) parts.push(`訂閱申請 ${r.subscribe}`);
        if (r.cancel) parts.push(`取消申請 ${r.cancel}`); if (r.refund) parts.push(`退款申請 ${r.refund}`);
        this.payNotifyOwner(`每日新訂單檢查：${parts.join('、')}（另有預約 ${r.reserve} 筆）`,
          `${tpe(r.since)} ～ ${tpe(r.upto)}（台北）新增：\n${parts.join('\n')}\n預約開放通知（不扣款）：${r.reserve}\n\n到管理區「付款與訂單」「意見反饋與訂閱申請」處理。`, 'daily-' + r.upto, '每日檢查：');
      }
      return this.json(req, r);
    } catch (e) {
      return this.json(req, { error: 'server', detail: String(e && e.message || e).slice(0, 200) }, 500);
    }
  };
}
