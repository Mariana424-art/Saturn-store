'use strict';
const db = require('../db');
const billing = require('../billing');
const domains = require('../domains');
const payments = require('../payments');
const S = require('../serialize');
const stats = require('../stats');
const push = require('../push');
const realtime = require('../realtime');
const plans = require('../plans');
const { HttpError, rateLimit, v } = require('../http');

const RESERVED = new Set(['admin', 'api', 'painel', 'home', 'loja', 'checkout', 'assets', 'www', 'app', 'static', 'webhooks', 'internal']);
const SLUG_RE = /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/;
const PID_RE = /^[a-z0-9]{6,40}$/;
const MAX_STORES = 20, MAX_PRODUCTS = 500;

const isSim = id => !!(db.get('SELECT sim FROM sellers WHERE id=?', id) || {}).sim;
const ownStore = (sellerId, storeId) => {
  const s = db.get('SELECT * FROM stores WHERE id=? AND owner_id=?', storeId, sellerId);
  if (!s) throw new HttpError(404, 'Loja não encontrada.');   // 404 também para loja de outro seller (não vaza existência)
  return s;
};

module.exports = (r) => {
  const A = { auth: 'seller' };
  const PLAN_ACCESS = { ...A, allowBlocked: true };

  // ---------- LOJAS ----------
  r.add('GET', '/api/seller/stores', async ({ seller }) =>
    db.all('SELECT * FROM stores WHERE owner_id=? ORDER BY created_at', seller.id)
      .map(s => ({ ...S.storePublic(s), theme: s.theme === 'market' && !db.get('SELECT 1 x FROM secret_theme_emails WHERE email=?', String(seller.email || '').toLowerCase()) ? 'dark' : s.theme, owner: s.owner_id, at: s.created_at })), A);

  // Upsert: cria se o id estiver livre; senão só o dono pode alterar.
  r.add('PUT', '/api/seller/stores/:id', async ({ seller, params, body }) => {
    const id = params.id;
    const name = v.str(body.name, 80, { min: 1, field: 'nome da loja' });
    const descr = v.str(body.desc, 200, { field: 'descrição' });
    const cur = db.get('SELECT * FROM stores WHERE id=?', id);
    const theme = body.theme == null ? (cur && cur.theme || 'dark') : String(body.theme);
    if (!['dark', 'light', 'premium', 'market'].includes(theme)) throw new HttpError(400, 'Tema de loja inválido.');
    const logo = v.image(body.logo, 120_000, 'logo');
    const banner = v.image(body.bn, 300_000, 'banner');
    const msgs = (Array.isArray(body.msgs) ? body.msgs : []).slice(0, 8).map(m => v.str(m, 120)).filter(Boolean);
    const coupon = v.str(body.cupom, 20).toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    const pct = v.int(body.cpct == null ? 10 : body.cpct, 1, 90, 'desconto do cupom');

    if (cur && cur.owner_id !== seller.id) throw new HttpError(403, 'Esse endereço de loja já está em uso.');
    const entitlements = plans.entitlements(seller.id);
    if (theme === 'premium' && !entitlements.premiumTheme) throw new HttpError(402, 'O tema Premium está disponível nos planos Orbit e Galaxy.', 'plan_required');
    const marketUnlocked = !!db.get('SELECT 1 x FROM secret_theme_emails WHERE email=?', String(seller.email || '').toLowerCase());
    if (theme === 'market' && !marketUnlocked) throw new HttpError(403, 'Este tema secreto ainda não foi liberado para sua conta.', 'secret_theme_locked');
    const pixels = body.pixels && typeof body.pixels === 'object' && !Array.isArray(body.pixels) ? body.pixels : {
      meta: cur && cur.meta_pixel_id, tiktok: cur && cur.tiktok_pixel_id,
      googleAds: cur && cur.google_ads_id, googleAdsLabel: cur && cur.google_ads_label,
    };
    const readPixel = (value, max, pattern, field) => {
      const text = v.str(value, max, { field });
      if (text && !pattern.test(text)) throw new HttpError(400, `Identificador inválido em ${field}.`);
      return text || null;
    };
    const metaPixel = readPixel(pixels.meta, 32, /^\d{5,32}$/, 'Meta Pixel');
    const tiktokPixel = readPixel(pixels.tiktok, 64, /^[A-Za-z0-9_-]{5,64}$/, 'TikTok Pixel');
    const googleAdsId = readPixel(pixels.googleAds, 24, /^AW-\d{5,20}$/, 'Google Ads');
    const googleAdsLabel = readPixel(pixels.googleAdsLabel, 100, /^[A-Za-z0-9_-]{1,100}$/, 'etiqueta de conversão Google Ads');
    if (googleAdsLabel && !googleAdsId) throw new HttpError(400, 'Informe o ID do Google Ads antes da etiqueta de conversão.');
    if (googleAdsId && !googleAdsLabel) throw new HttpError(400, 'Para registrar compras no Google Ads, informe também a etiqueta da conversão.');
    if (!cur) {
      if (!SLUG_RE.test(id) || RESERVED.has(id)) throw new HttpError(400, 'Nome de loja inválido para endereço.');
      const count = db.get('SELECT COUNT(*) n FROM stores WHERE owner_id=?', seller.id).n;
      if (!entitlements.active) throw new HttpError(402, 'Escolha um plano para criar sua primeira loja.', 'plan_required');
      if (count >= Math.min(MAX_STORES, entitlements.stores)) throw new HttpError(402, `Seu plano ${entitlements.name} permite até ${entitlements.stores} loja(s).`, 'plan_limit');
      db.run('INSERT INTO stores(id,owner_id,name,descr,theme,logo,banner_img,msgs,coupon,coupon_pct,meta_pixel_id,tiktok_pixel_id,google_ads_id,google_ads_label,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
        id, seller.id, name, descr, theme, logo, banner, JSON.stringify(msgs), coupon || null, pct, metaPixel, tiktokPixel, googleAdsId, googleAdsLabel, Date.now());
    } else {
      db.run('UPDATE stores SET name=?,descr=?,theme=?,logo=?,banner_img=?,msgs=?,coupon=?,coupon_pct=?,meta_pixel_id=?,tiktok_pixel_id=?,google_ads_id=?,google_ads_label=? WHERE id=?',
        name, descr, theme, logo, banner, JSON.stringify(msgs), coupon || null, pct, metaPixel, tiktokPixel, googleAdsId, googleAdsLabel, id);
    }
    return S.storePublic(db.get('SELECT * FROM stores WHERE id=?', id));
  }, A);

  // ---------- PRODUTOS ----------
  r.add('PUT', '/api/seller/products/:id', async ({ seller, params, body }) => {
    const id = params.id;
    if (!PID_RE.test(id)) throw new HttpError(400, 'Id de produto inválido.');
    const cur = db.get('SELECT p.*, s.owner_id FROM products p JOIN stores s ON s.id=p.store_id WHERE p.id=?', id);
    if (cur && cur.owner_id !== seller.id) throw new HttpError(403, 'Sem permissão.');
    const store = ownStore(seller.id, String(body.store || (cur && cur.store_id) || ''));
    const name = v.str(body.name, 120, { min: 1, field: 'nome' });
    const cat = v.str(body.cat, 40, { field: 'categoria' });
    const price = v.cents(body.price, 'preço');
    const old = body.old ? v.cents(body.old, 'preço antigo') : 0;
    const img = v.image(body.img, 300_000, 'foto');
    if (!img && !cur) throw new HttpError(400, 'Envie a foto do produto.');
    if (!cur) {
      if (db.get('SELECT COUNT(*) n FROM products WHERE store_id=?', store.id).n >= MAX_PRODUCTS) throw new HttpError(400, 'Limite de produtos atingido.');
      db.run('INSERT INTO products(id,store_id,name,cat,price_cents,old_cents,img,created_at) VALUES(?,?,?,?,?,?,?,?)', id, store.id, name, cat, price, old, img, Date.now());
    } else {
      db.run('UPDATE products SET name=?,cat=?,price_cents=?,old_cents=?,img=COALESCE(?,img) WHERE id=?', name, cat, price, old, img, id);
    }
    return S.product(db.get('SELECT * FROM products WHERE id=?', id));
  }, A);

  r.add('DELETE', '/api/seller/products/:id', async ({ seller, params }) => {
    const p = db.get('SELECT p.id FROM products p JOIN stores s ON s.id=p.store_id WHERE p.id=? AND s.owner_id=?', params.id, seller.id);
    if (!p) throw new HttpError(404, 'Produto não encontrado.');
    db.run('DELETE FROM products WHERE id=?', p.id);
    return { ok: true };
  }, A);

  // ---------- PEDIDOS (só vendas aprovadas) ----------
  // Faturamento ao vivo: qualquer conta aprovada vê o das próprias lojas (só pedidos reais).
  r.add('GET', '/api/seller/stats', async ({ seller, url }) => {
    const store = url.searchParams.get('store') || 'all';
    const ids = store === 'all' ? db.all('SELECT id FROM stores WHERE owner_id=?', seller.id).map(x => x.id) : [ownStore(seller.id, store).id];
    return stats.summary({
      storeIds: ids,
      demo: isSim(seller.id) ? 'both' : false,
      period: url.searchParams.get('period') || 'today',
      from: url.searchParams.get('from'),
      to: url.searchParams.get('to'),
      withSeries: url.searchParams.get('series') === '1',
    });
  }, A);

  r.add('GET', '/api/seller/stats/stream', async ({ req, res, seller }) => {
    realtime.subscribe(req, res, { sellerId: seller.id, role: 'seller', isSim: isSim(seller.id) });
  }, { ...A, sse: true });

  // Painel de faturamento (série, comparação, ranking de lojas, últimas vendas).
  r.add('GET', '/api/seller/revenue', async ({ seller, url }) => {
    const store = url.searchParams.get('store') || 'all';
    const ids = store === 'all' ? db.all('SELECT id FROM stores WHERE owner_id=?', seller.id).map(x => x.id) : [ownStore(seller.id, store).id];
    return stats.detail({ storeIds: ids, demo: isSim(seller.id) ? 'both' : false, period: url.searchParams.get('period') || '7d' });
  }, A);

  // ---------- NOTIFICAÇÕES PUSH (celular) ----------
  r.add('GET', '/api/seller/push/key', async () => ({ key: push.publicKey() }), A);
  r.add('POST', '/api/seller/push/subscribe', async ({ seller, body }) => {
    const ep = String(body.endpoint || ''), k = body.keys || {};
    if (!/^https:\/\/[^\s]{10,600}$/.test(ep) || !k.p256dh || !k.auth) throw new HttpError(400, 'Inscrição inválida.');
    db.run('INSERT OR REPLACE INTO push_subs(endpoint,seller_id,p256dh,auth,created_at) VALUES(?,?,?,?,?)', ep, seller.id, String(k.p256dh), String(k.auth), Date.now());
    return { ok: true };
  }, A);
  r.add('POST', '/api/seller/push/unsubscribe', async ({ seller, body }) => {
    db.run('DELETE FROM push_subs WHERE endpoint=? AND seller_id=?', String(body.endpoint || ''), seller.id);
    return { ok: true };
  }, A);

  r.add('GET', '/api/seller/stores/:id/orders', async ({ seller, params }) => {
    const s = ownStore(seller.id, params.id);
    return db.all("SELECT * FROM orders WHERE store_id=? AND status='approved' AND (demo=0 OR ?=1) ORDER BY approved_at DESC LIMIT 1000", s.id, isSim(seller.id) ? 1 : 0).map(S.order);
  }, A);

  // Lista unificada para o painel: pedidos pagos e pendentes, com os dados necessários para atendimento.
  r.add('GET', '/api/seller/orders', async ({ seller }) => {
    const sim = isSim(seller.id) ? 1 : 0;
    return db.all(`SELECT o.*,s.name AS store_name FROM orders o JOIN stores s ON s.id=o.store_id
                   WHERE s.owner_id=? AND (o.demo=0 OR ?) ORDER BY COALESCE(o.approved_at,o.created_at) DESC LIMIT 1500`, seller.id, sim)
      .map(o => ({ ...S.order(o), storeName: o.store_name }));
  }, A);

  r.add('GET', '/api/seller/orders/:id/receipt', async ({ seller, params }) => {
    const o = db.get(`SELECT o.receipt_data, o.receipt_name, o.receipt_uploaded_at
                      FROM orders o JOIN stores s ON s.id=o.store_id WHERE o.id=? AND s.owner_id=?`, params.id, seller.id);
    if (!o) throw new HttpError(404, 'Pedido não encontrado.');
    if (!o.receipt_data) throw new HttpError(404, 'Este pedido ainda não tem comprovante.');
    return { data: o.receipt_data, name: o.receipt_name || 'comprovante', uploadedAt: o.receipt_uploaded_at };
  }, A);

  r.add('GET', '/api/seller/plan', async ({ seller }) => plans.state(seller.id), PLAN_ACCESS);
  r.add('POST', '/api/seller/plan/payment', async ({ seller, body, ip }) => {
    rateLimit('planpay:' + seller.id + ':' + ip, 5, 60_000);
    return plans.createPayment(seller.id, body.planId);
  }, PLAN_ACCESS);
  r.add('GET', '/api/seller/plan/payments/:id', async ({ seller, params }) => {
    const p = db.get('SELECT id,plan_id,status,amount_cents,created_at,paid_at FROM subscription_payments WHERE id=? AND seller_id=?', params.id, seller.id);
    if (!p) throw new HttpError(404, 'Cobrança não encontrada.');
    return { id: p.id, planId: p.plan_id, status: p.status, amount: p.amount_cents / 100, createdAt: p.created_at, paidAt: p.paid_at };
  }, PLAN_ACCESS);

  // Comunicados publicados pelo admin: a leitura é isolada por seller e por usuário.
  const ANNOUNCEMENTS = { ...A, allowBlocked: true };
  r.add('GET', '/api/seller/announcements', async ({ seller }) => db.all(`
    SELECT a.id,a.title,a.body,a.popup,a.created_at,a.expires_at,r.read_at
    FROM announcements a LEFT JOIN announcement_reads r ON r.announcement_id=a.id AND r.seller_id=?
    WHERE (a.target_all=1 OR a.target_seller_id=?) AND (a.expires_at IS NULL OR a.expires_at>?)
    ORDER BY a.created_at DESC LIMIT 100`, seller.id, seller.id, Date.now()).map(a => ({
      id: a.id, title: a.title, body: a.body, popup: !!a.popup, createdAt: a.created_at,
      expiresAt: a.expires_at || null, readAt: a.read_at || null, read: !!a.read_at,
    })), ANNOUNCEMENTS);
  r.add('POST', '/api/seller/announcements/:id/read', async ({ seller, params }) => {
    const a = db.get('SELECT id FROM announcements WHERE id=? AND (target_all=1 OR target_seller_id=?)', params.id, seller.id);
    if (!a) throw new HttpError(404, 'Comunicado não encontrado.');
    db.run('INSERT OR IGNORE INTO announcement_reads(announcement_id,seller_id,read_at) VALUES(?,?,?)', a.id, seller.id, Date.now());
    return { ok: true };
  }, ANNOUNCEMENTS);

  // Resumo enxuto dos pedidos pendentes para o dashboard e a página de vendas.
  // Não retorna dados pessoais, endereço, código Pix nem referência do provedor.
  r.add('GET', '/api/seller/pending-orders', async ({ seller }) => {
    const sim = isSim(seller.id) ? 1 : 0;
    const where = "s.owner_id=? AND o.status='pending' AND (o.demo=0 OR ?=1)";
    const total = db.get(`SELECT COUNT(*) n, COALESCE(SUM(o.total_cents),0) cents FROM orders o JOIN stores s ON s.id=o.store_id WHERE ${where}`, seller.id, sim);
    const orders = db.all(`SELECT o.id,o.store_id,o.items,o.total_cents,o.created_at,s.name store_name FROM orders o JOIN stores s ON s.id=o.store_id WHERE ${where} ORDER BY o.created_at DESC LIMIT 1000`, seller.id, sim).map(o => {
      let items = [];
      try { items = JSON.parse(o.items || '[]'); } catch (_) {}
      const itemsCount = Array.isArray(items) ? items.reduce((n, i) => n + Math.max(0, Number(i.qty) || 0), 0) : 0;
      return { store: o.store_id, storeName: o.store_name, itemsCount, total: o.total_cents / 100, ts: o.created_at, status: 'pendente' };
    });
    return { count: total.n, total: total.cents / 100, orders };
  }, A);

  // ---------- DOMÍNIO PRÓPRIO ----------
  r.add('GET', '/api/seller/stores/:id/domains', async ({ seller, params }) => {
    const s = ownStore(seller.id, params.id);
    return db.all('SELECT * FROM domains WHERE store_id=? ORDER BY created_at', s.id).map(domains.present);
  }, A);

  r.add('POST', '/api/seller/stores/:id/domains', async ({ seller, params, body }) => {
    const s = ownStore(seller.id, params.id);
    if (!plans.entitlements(seller.id).customDomains) throw new HttpError(402, 'Domínio próprio está disponível nos planos Orbit e Galaxy.', 'plan_required');
    return domains.add(s.id, body.hostname);
  }, A);

  const ownDomain = (sellerId, id) => {
    const d = db.get('SELECT d.* FROM domains d JOIN stores s ON s.id=d.store_id WHERE d.id=? AND s.owner_id=?', id, sellerId);
    if (!d) throw new HttpError(404, 'Domínio não encontrado.');
    return d;
  };
  r.add('POST', '/api/seller/domains/:id/verify', async ({ seller, params }) => {
    rateLimit('dverify:' + seller.id, 20, 60_000);
    return domains.verify(ownDomain(seller.id, params.id).id);
  }, A);
  r.add('DELETE', '/api/seller/domains/:id', async ({ seller, params }) => {
    db.run('DELETE FROM domains WHERE id=?', ownDomain(seller.id, params.id).id);
    return { ok: true };
  }, A);

  // ---------- TAXAS DA SATURN (acessível mesmo com a conta bloqueada) ----------
  const AB = { auth: 'seller', allowBlocked: true };
  const chargeView = c => c && ({ id: c.id, amount: c.amount_cents / 100, pixCode: c.pix_code, providerRef: c.provider_ref, status: c.status });

  r.add('GET', '/api/seller/billing', async ({ seller }) => {
    const sum = billing.summary(seller.id);
    const fees = db.all("SELECT f.id, f.amount_cents, f.created_at, o.total_cents FROM fees f JOIN orders o ON o.id=f.order_id WHERE f.seller_id=? AND f.status='open' ORDER BY f.created_at", seller.id)
      .map(f => ({ id: f.id, amount: f.amount_cents / 100, sale: f.total_cents / 100, at: f.created_at }));
    const ch = db.get("SELECT * FROM charges WHERE seller_id=? AND status='pending' ORDER BY created_at DESC LIMIT 1", seller.id);
    return {
      status: seller.status, blockReason: seller.block_reason || null,
      due: sum.dueCents / 100, graceEndsAt: sum.graceEndsAt, fees,
      charge: ch && ch.amount_cents === sum.dueCents ? chargeView(ch) : null,
      mock: payments.isMock,
    };
  }, AB);

  r.add('POST', '/api/seller/billing/charge', async ({ seller }) => chargeView(await billing.createFeeCharge(seller.id)), AB);
};
