'use strict';
const db = require('../db');
const billing = require('../billing');
const payments = require('../payments');
const domains = require('../domains');
const S = require('../serialize');
const stats = require('../stats');
const push = require('../push');
const realtime = require('../realtime');
const auth = require('../auth');
const plans = require('../plans');
const { HttpError, v } = require('../http');

module.exports = (r) => {
  const A = { auth: 'admin' };

  // Lista de e-mails autorizados a enxergar e usar o tema Marketplace secreto.
  r.add('GET', '/api/admin/secret-themes', async () => db.all(`
    SELECT g.email,g.granted_at,s.name seller_name
    FROM secret_theme_emails g LEFT JOIN sellers s ON lower(s.email)=g.email AND s.role='seller'
    ORDER BY g.granted_at DESC`)
    .map(x => ({ email: x.email, grantedAt: x.granted_at, sellerName: x.seller_name || '' })), A);
  r.add('POST', '/api/admin/secret-themes', async ({ seller, body }) => {
    const email = v.email(body.email);
    const account = db.get('SELECT role FROM sellers WHERE email=?', email);
    if (account && account.role !== 'seller') throw new HttpError(400, 'Esse e-mail não pertence a uma conta seller.');
    const grantedAt = Date.now();
    db.run(`INSERT INTO secret_theme_emails(email,granted_by,granted_at) VALUES(?,?,?)
            ON CONFLICT(email) DO UPDATE SET granted_by=excluded.granted_by,granted_at=excluded.granted_at`, email, seller.id, grantedAt);
    db.audit(seller.id, 'secret_theme.granted', { email });
    return { email, grantedAt, sellerName: '' };
  }, A);
  r.add('DELETE', '/api/admin/secret-themes/:email', async ({ seller, params }) => {
    const email = v.email(params.email);
    const result = db.run('DELETE FROM secret_theme_emails WHERE email=?', email);
    if (!result.changes) throw new HttpError(404, 'Esse e-mail não estava liberado.');
    db.audit(seller.id, 'secret_theme.revoked', { email });
    return { ok: true };
  }, A);

  r.add('GET', '/api/admin/sellers', async () =>
    db.all("SELECT * FROM sellers WHERE role='seller' ORDER BY created_at DESC").map(S.sellerAdmin), A);

  r.add('GET', '/api/admin/stores', async () =>
    db.all('SELECT * FROM stores ORDER BY created_at DESC').map(s => ({ ...S.storePublic(s), owner: s.owner_id, at: s.created_at })), A);

  r.add('PUT', '/api/admin/stores/:id/appearance', async ({ seller, params, body }) => {
    const store = db.get('SELECT t.*,o.email owner_email FROM stores t JOIN sellers o ON o.id=t.owner_id WHERE t.id=?', params.id);
    if (!store) throw new HttpError(404, 'Loja não encontrada.');
    const theme = body.theme == null ? store.theme : String(body.theme);
    if (!['dark', 'light', 'premium', 'market'].includes(theme)) throw new HttpError(400, 'Tema de loja inválido.');
    if (theme === 'premium' && !plans.entitlements(store.owner_id).premiumTheme)
      throw new HttpError(402, 'O tema Premium exige plano Orbit ou Galaxy.', 'plan_required');
    const ownerEmail = String(store.owner_email || '').toLowerCase();
    if (theme === 'market' && !db.get('SELECT 1 x FROM secret_theme_emails WHERE email=?', ownerEmail))
      throw new HttpError(403, 'Libere o e-mail do seller em Temas secretos antes de escolher Marketplace.', 'secret_theme_locked');
    const supplied = body.pixels && typeof body.pixels === 'object' && !Array.isArray(body.pixels) ? body.pixels : null;
    const pixels = supplied || { meta: store.meta_pixel_id, tiktok: store.tiktok_pixel_id, googleAds: store.google_ads_id, googleAdsLabel: store.google_ads_label };
    const readPixel = (value, max, pattern, field) => {
      const text = v.str(value, max, { field });
      if (text && !pattern.test(text)) throw new HttpError(400, `Identificador inválido em ${field}.`);
      return text || null;
    };
    const meta = readPixel(pixels.meta, 32, /^\d{5,32}$/, 'Meta Pixel');
    const tiktok = readPixel(pixels.tiktok, 64, /^[A-Za-z0-9_-]{5,64}$/, 'TikTok Pixel');
    const googleAds = readPixel(pixels.googleAds, 24, /^AW-\d{5,20}$/, 'Google Ads');
    const googleAdsLabel = readPixel(pixels.googleAdsLabel, 100, /^[A-Za-z0-9_-]{1,100}$/, 'etiqueta de conversão Google Ads');
    if (googleAds && !googleAdsLabel) throw new HttpError(400, 'Informe a etiqueta da conversão do Google Ads para registrar compras.');
    if (googleAdsLabel && !googleAds) throw new HttpError(400, 'Informe o ID do Google Ads antes da etiqueta.');
    db.run('UPDATE stores SET theme=?,meta_pixel_id=?,tiktok_pixel_id=?,google_ads_id=?,google_ads_label=? WHERE id=?', theme, meta, tiktok, googleAds, googleAdsLabel, store.id);
    db.audit(seller.id, 'store.appearance', { storeId: store.id, theme, ownerEmail });
    return S.storePublic(db.get('SELECT * FROM stores WHERE id=?', store.id));
  }, A);

  r.add('GET', '/api/admin/orders', async () =>
    db.all("SELECT * FROM orders WHERE status='approved' AND demo=0 ORDER BY approved_at DESC LIMIT 5000").map(S.order), A);

  const target = id => {
    const s = db.get("SELECT * FROM sellers WHERE id=? AND role='seller'", id);
    if (!s) throw new HttpError(404, 'Seller não encontrado.');
    return s;
  };
  r.add('POST', '/api/admin/sellers/:id/block', async ({ seller, params }) => {
    billing.block(target(params.id).id, 'manual', seller.id); return { ok: true };
  }, A);
  r.add('POST', '/api/admin/sellers/:id/unblock', async ({ seller, params }) => {
    billing.extendGrace(target(params.id).id, seller.id);   // novo prazo para pagar; auditado
    return { ok: true };
  }, A);


  // Tipo da conta: 'divulgador' = conta de demonstração (vendas simuladas, sem taxa/saque); ganha uma loja de demonstração.
  const setKind = (t, divulgador) => {
    db.run('UPDATE sellers SET sim=? WHERE id=?', divulgador ? 1 : 0, t.id);
    if (divulgador && !db.get('SELECT 1 x FROM stores WHERE owner_id=?', t.id))
      db.run("INSERT INTO stores(id,owner_id,name,descr,theme,msgs,created_at) VALUES(?,?,?,?,'dark','[]',?)", 'demo-' + db.id().slice(0, 6), t.id, 'Loja ' + String(t.name).split(' ')[0], 'Loja de demonstração', Date.now());
  };

  // Gerentes: acessam só o suporte.
  r.add('GET', '/api/admin/managers', async () =>
    db.all("SELECT id,name,email,created_at FROM sellers WHERE role='manager' ORDER BY created_at DESC").map(m => ({ id: m.id, name: m.name, email: m.email, at: m.created_at })), A);
  r.add('POST', '/api/admin/managers', async ({ seller, body }) => {
    const name = v.str(body.name, 100, { min: 2, field: 'nome' }), email = v.email(body.email), pw = String(body.password || '');
    if (pw.length < 8 || pw.length > 200) throw new HttpError(400, 'A senha precisa ter de 8 a 200 caracteres.');
    if (db.get('SELECT 1 x FROM sellers WHERE email=?', email)) throw new HttpError(409, 'Já existe uma conta com esse e-mail.');
    const id = db.id();
    db.run("INSERT INTO sellers(id,name,email,phone,pw_hash,role,created_at,approval,approved_at) VALUES(?,?,?,'',?,'manager',?,'approved',?)", id, name, email, await auth.hashPassword(pw), Date.now(), Date.now());
    db.audit(seller.id, 'manager.created', { id, email });
    return { id };
  }, A);
  r.add('DELETE', '/api/admin/managers/:id', async ({ seller, params }) => {
    const m = db.get("SELECT id FROM sellers WHERE id=? AND role='manager'", params.id);
    if (!m) throw new HttpError(404, 'Gerente não encontrado.');
    db.run('DELETE FROM sellers WHERE id=?', m.id); db.audit(seller.id, 'manager.removed', { id: m.id });
    return { ok: true };
  }, A);

  // Taxa por seller (pct = 0..30; null volta ao padrão) e conta de demonstração.
  r.add('POST', '/api/admin/sellers/:id/fee', async ({ seller, params, body }) => {
    const t = target(params.id);
    let bps = null;
    if (body.pct !== null && body.pct !== '' && body.pct !== undefined) {
      const p = Number(String(body.pct).replace(',', '.'));
      if (!Number.isFinite(p) || p < 0 || p > 30) throw new HttpError(400, 'Taxa deve ficar entre 0% e 30%.');
      bps = Math.round(p * 100);
    }
    db.run('UPDATE sellers SET fee_bps=? WHERE id=?', bps, t.id);
    db.audit(seller.id, 'seller.fee', { sellerId: t.id, bps });
    return S.sellerAdmin(db.get('SELECT * FROM sellers WHERE id=?', t.id));
  }, A);
  r.add('POST', '/api/admin/sellers/:id/sim', async ({ seller, params, body }) => {
    const t = target(params.id);
    setKind(t, !!body.on);
    db.audit(seller.id, 'seller.sim', { sellerId: t.id, on: !!body.on });
    return S.sellerAdmin(db.get('SELECT * FROM sellers WHERE id=?', t.id));
  }, A);

  // ---------- APROVAÇÃO DE CONTAS ----------
  const setApproval = (id, approval, note, adminId, kind) => {
    const t = target(id);
    db.run('UPDATE sellers SET approval=?, approval_note=?, approved_at=? WHERE id=?', approval, note || null, approval === 'approved' ? Date.now() : null, t.id);
    if (approval === 'approved' && kind) setKind(t, kind === 'divulgador');
    db.audit(adminId, 'seller.' + approval, { sellerId: t.id, note: note || null });
    return S.sellerAdmin(db.get('SELECT * FROM sellers WHERE id=?', t.id));
  };
  r.add('POST', '/api/admin/sellers/:id/approve', async ({ seller, params, body }) => setApproval(params.id, 'approved', '', seller.id, body.kind), A);
  r.add('POST', '/api/admin/sellers/:id/reject', async ({ seller, params, body }) =>
    setApproval(params.id, 'rejected', v.str(body.note, 200, { field: 'motivo' }), seller.id), A);

  // Ficha completa de um seller: lojas (com link de pré-visualização), produtos e domínios.
  r.add('GET', '/api/admin/sellers/:id', async ({ params }) => {
    const sel = target(params.id);
    const stores = db.all('SELECT * FROM stores WHERE owner_id=? ORDER BY created_at', sel.id).map(st => ({
      ...S.storePublic(st), at: st.created_at,
      products: db.get('SELECT COUNT(*) n FROM products WHERE store_id=?', st.id).n,
      domains: db.all('SELECT * FROM domains WHERE store_id=? ORDER BY created_at', st.id).map(domains.present),
    }));
    return { seller: S.sellerAdmin(sel), stores };
  }, A);


  // ---------- FATURAMENTO AO VIVO (real ou demonstração) ----------
  r.add('GET', '/api/admin/stats', async ({ url }) => {
    const q = url.searchParams, store = q.get('store') || 'all';
    if (store !== 'all' && !db.get('SELECT 1 x FROM stores WHERE id=?', store)) throw new HttpError(404, 'Loja não encontrada.');
    return stats.summary({
      storeIds: store === 'all' ? null : [store],
      demo: q.get('demo') === '1',
      period: q.get('period') || 'today',
      from: q.get('from'),
      to: q.get('to'),
      withSeries: q.get('series') === '1',
    });
  }, A);

  r.add('GET', '/api/admin/stats/stream', async ({ req, res, seller }) => {
    realtime.subscribe(req, res, { sellerId: seller.id, role: 'admin', isSim: true });
  }, { ...A, sse: true });

  // ---------- SIMULAÇÃO (demonstração do produto) ----------
  // Vendas simuladas ficam com demo=1: não geram taxa, não aparecem para o seller nem nos números reais.
  const NOMES = ['Ana Souza', 'Bruno Lima', 'Carla Mendes', 'Diego Rocha', 'Eduarda Alves', 'Felipe Costa', 'Gabriela Dias', 'Henrique Pires', 'Isabela Nunes', 'João Pedro Silva', 'Larissa Gomes', 'Marcos Vinicius', 'Natália Freitas', 'Otávio Ramos', 'Patrícia Moura', 'Rafael Teixeira', 'Sofia Cardoso', 'Thiago Barros'];
  const pick = a => a[Math.floor(Math.random() * a.length)];
  function fakeOrder(storeId, cents, at, status = 'approved') {
    const prods = db.all('SELECT name FROM products WHERE store_id=? LIMIT 20', storeId);
    const id = db.id(), nm = pick(NOMES);
    db.run(`INSERT INTO orders(id,store_id,email,name,cep,addr,items,subtotal_cents,discount_cents,total_cents,fee_cents,status,provider_ref,pix_code,created_at,approved_at,demo)
            VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      id, storeId, 'demo@exemplo.com', nm, '01001000', 'Rua de demonstração, 123', JSON.stringify([{ name: prods.length ? pick(prods).name : 'Produto de demonstração', qty: 1, priceCents: cents }]),
      cents, 0, cents, 0, status, 'demo_' + id, null, at, status === 'approved' ? at : null, 1);
    return { id, name: nm, storeId, status, cents };
  }
  const targetStores = (store, sellerId) => {
    if (sellerId) { target(sellerId); db.run('UPDATE sellers SET sim=1 WHERE id=?', sellerId); return db.all('SELECT id FROM stores WHERE owner_id=?', sellerId).map(x => x.id); }
    if (!store || store === 'all') return db.all('SELECT id FROM stores').map(x => x.id);
    if (!db.get('SELECT 1 x FROM stores WHERE id=?', store)) throw new HttpError(404, 'Loja não encontrada.');
    return [store];
  };
  const money = (x, d) => { const n = Math.round(Number(x) * 100); return Number.isFinite(n) && n > 0 ? n : d; };

  r.add('POST', '/api/admin/demo/sales', async ({ seller, body }) => {
    const ids = targetStores(body.store, body.seller); if (!ids.length) throw new HttpError(400, 'Crie ao menos uma loja primeiro.');
    const count = Math.min(Math.max(parseInt(body.count, 10) || 0, 1), 500);
    let lo = money(body.min, 5000), hi = money(body.max, 30000); if (lo > hi) [lo, hi] = [hi, lo];
    if (hi > 5_000_000) throw new HttpError(400, 'Valor máximo por venda: R$ 50.000.');
    const mode = ['approved', 'pending', 'mixed'].includes(body.status) ? body.status : 'approved';
    const start = stats.since('today'), span = Math.max(Date.now() - start, 60_000);
    let approved = 0, pending = 0;
    db.tx(() => { for (let i = 0; i < count; i++) { const status = mode === 'mixed' ? (Math.random() < .5 ? 'approved' : 'pending') : mode; fakeOrder(pick(ids), lo + Math.floor(Math.random() * (hi - lo + 1)), start + Math.floor(Math.random() * span), status); if (status === 'approved') approved++; else pending++; } });
    db.audit(seller.id, 'demo.sales', { count, approved, pending, status: mode, store: body.store || 'all' });
    realtime.notify({ demo: true, type: 'demo.sales', amountCents: 0 });
    return { ok: true, created: count, approved, pending };
  }, A);

  // Confirma o pedido pendente mais antigo do alvo; se não houver pendentes, cria uma venda simulada aprovada.
  r.add('POST', '/api/admin/demo/webhook', async ({ seller, body }) => {
    const ids = targetStores(body.store, body.seller); if (!ids.length) throw new HttpError(400, 'Crie ao menos uma loja primeiro.');
    const marks = ids.map(() => '?').join(',');
    let o = db.get(`SELECT id,store_id,name,total_cents FROM orders WHERE demo=1 AND status='pending' AND store_id IN (${marks}) ORDER BY created_at,id LIMIT 1`, ...ids);
    const confirmedPending = !!o;
    const now = Date.now();
    if (o) {
      db.run("UPDATE orders SET status='approved',approved_at=? WHERE id=? AND status='pending' AND demo=1", now, o.id);
      o = { id: o.id, storeId: o.store_id, name: o.name, cents: o.total_cents, status: 'approved' };
    } else {
      const cents = money(body.value, 5000 + Math.floor(Math.random() * 25000)), storeId = pick(ids);
      o = fakeOrder(storeId, cents, now, 'approved');
    }
    const own = db.get('SELECT s.id, s.sim FROM stores t JOIN sellers s ON s.id=t.owner_id WHERE t.id=?', o.storeId);
    if (own && own.sim) push.notify(own.id, o.cents);   // conta de demonstração recebe o aviso no celular
    realtime.notify({ ownerId: own ? own.id : null, storeId: o.storeId, demo: true, type: 'payment.approved', amountCents: o.cents });
    db.audit(seller.id, 'demo.webhook', { storeId: o.storeId, cents: o.cents, orderId: o.id, confirmedPending });
    return { event: 'payment.approved', demo: true, data: { order_id: o.id, store: o.storeId, customer: o.name, amount: o.cents / 100, currency: 'BRL', method: 'pix', paid_at: new Date(now).toISOString() } };
  }, A);

  r.add('GET', '/api/admin/demo', async () => {
    const t = db.get("SELECT COUNT(*) n, SUM(CASE WHEN status='approved' THEN 1 ELSE 0 END) approved, SUM(CASE WHEN status='pending' THEN 1 ELSE 0 END) pending, COALESCE(SUM(CASE WHEN status='approved' THEN total_cents ELSE 0 END),0) c FROM orders WHERE demo=1");
    return { orders: t.n, approved: t.approved, pending: t.pending, total: t.c / 100 };
  }, A);
  r.add('DELETE', '/api/admin/demo', async ({ seller }) => {
    const n = db.run('DELETE FROM orders WHERE demo=1').changes || 0;
    db.audit(seller.id, 'demo.cleared', { n });
    realtime.notify({ demo: true, type: 'demo.cleared', amountCents: 0 });
    return { ok: true };
  }, A);

  // ---------- DOMÍNIOS (visão global) ----------
  r.add('GET', '/api/admin/domains', async () =>
    db.all(`SELECT d.*, s.name AS store_name, o.name AS owner_name, o.email AS owner_email
            FROM domains d JOIN stores s ON s.id=d.store_id JOIN sellers o ON o.id=s.owner_id ORDER BY d.created_at DESC`)
      .map(d => ({ ...domains.present(d), store: d.store_id, storeName: d.store_name, owner: d.owner_name, ownerEmail: d.owner_email })), A);
  r.add('POST', '/api/admin/stores/:id/domains', async ({ params, body }) => {
    const st = db.get('SELECT id FROM stores WHERE id=?', params.id);
    if (!st) throw new HttpError(404, 'Loja não encontrada.');
    return domains.add(st.id, body.hostname);
  }, A);
  r.add('POST', '/api/admin/domains/:id/verify', async ({ params }) => domains.verify(params.id), A);
  r.add('POST', '/api/admin/domains/:id/approve', async ({ seller, params }) => domains.adminVerify(params.id, seller.id), A);
  r.add('DELETE', '/api/admin/domains/:id', async ({ seller, params }) => {
    const d = db.get('SELECT * FROM domains WHERE id=?', params.id);
    if (!d) throw new HttpError(404, 'Domínio não encontrado.');
    db.run('DELETE FROM domains WHERE id=?', d.id); db.audit(seller.id, 'domain.removed', { hostname: d.hostname });
    return { ok: true };
  }, A);

  // ---------- COMUNICADOS NO PAINEL DO SELLER ----------
  r.add('GET', '/api/admin/announcements', async () => db.all(`
    SELECT a.id,a.target_all,a.target_seller_id,a.title,a.body,a.popup,a.created_at,a.expires_at,s.name seller_name
    FROM announcements a LEFT JOIN sellers s ON s.id=a.target_seller_id
    ORDER BY a.created_at DESC LIMIT 100`).map(a => ({
      id: a.id, audience: a.target_all ? 'all' : 'seller', sellerId: a.target_seller_id,
      sellerName: a.seller_name || '', title: a.title, body: a.body, popup: !!a.popup,
      createdAt: a.created_at, expiresAt: a.expires_at || null,
    })), A);
  r.add('POST', '/api/admin/announcements', async ({ seller, body }) => {
    const title = v.str(body.title, 100, { min: 1, field: 'título' });
    const message = v.str(body.body, 1600, { min: 1, field: 'comunicado' });
    const audience = body.audience === 'seller' ? 'seller' : 'all';
    let sellerId = null;
    if (audience === 'seller') {
      sellerId = v.str(body.sellerId, 64, { min: 1, field: 'seller' });
      target(sellerId);
    }
    const id = db.id(), now = Date.now(), popup = body.popup !== false;
    db.run('INSERT INTO announcements(id,target_seller_id,target_all,title,body,popup,created_by,created_at) VALUES(?,?,?,?,?,?,?,?)',
      id, sellerId, audience === 'all' ? 1 : 0, title, message, popup ? 1 : 0, seller.id, now);
    db.audit(seller.id, 'announcement.created', { id, audience, sellerId, popup });
    return { id, audience, sellerId, title, body: message, popup, createdAt: now };
  }, A);
  r.add('DELETE', '/api/admin/announcements/:id', async ({ seller, params }) => {
    const a = db.get('SELECT id,title FROM announcements WHERE id=?', params.id);
    if (!a) throw new HttpError(404, 'Comunicado não encontrado.');
    db.run('DELETE FROM announcements WHERE id=?', a.id);
    db.audit(seller.id, 'announcement.deleted', { id: a.id, title: a.title });
    return { ok: true };
  }, A);

  // Webhook do gateway: sem sessão/CSRF, autenticado por assinatura HMAC (ver payments.js).
  r.add('POST', '/webhooks/payments', async ({ raw, req }) => {
    const evt = payments.provider.parseWebhook(raw, req.headers);
    if (!evt) throw new HttpError(401, 'Assinatura inválida.');
    if (evt.status === 'approved') billing.handleApproved(evt.providerRef);
    else if (evt.status === 'refunded' || evt.status === 'cancelled') billing.cancelOrRefundOrder(evt.providerRef, evt.status);
    return { ok: true };
  }, { raw: true, noCsrf: true });
};
