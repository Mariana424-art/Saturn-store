'use strict';
const db = require('../db');
const cfg = require('../config');
const billing = require('../billing');
const payments = require('../payments');
const plans = require('../plans');
const S = require('../serialize');
const auth = require('../auth');
const { HttpError, rateLimit, v } = require('../http');

/** Carrega a loja; se o dono estiver bloqueado por taxa, a loja fica indisponível. */
function loadStore(id, req) {
  const s = db.get('SELECT * FROM stores WHERE id=?', id);
  if (!s) throw new HttpError(404, 'Loja não encontrada.');
  if (req) { const a = auth.sellerFromRequest(req); if (a && a.role === 'admin') return s; }   // admin pré-visualiza qualquer loja
  const ap = db.get('SELECT approval FROM sellers WHERE id=?', s.owner_id);
  if (!ap || ap.approval !== 'approved') throw new HttpError(403, 'Esta loja está temporariamente indisponível.', 'store_unavailable');
  const owner = billing.evaluateSeller(s.owner_id);
  if (!owner || owner.status === 'blocked') throw new HttpError(403, 'Esta loja está temporariamente indisponível.', 'store_unavailable');
  if (s.theme === 'premium' && !plans.entitlements(s.owner_id).premiumTheme) return { ...s, theme: 'dark' };
  if (s.theme === 'market') {
    const owner = db.get('SELECT email FROM sellers WHERE id=?', s.owner_id);
    if (!owner || !db.get('SELECT 1 x FROM secret_theme_emails WHERE email=?', String(owner.email || '').toLowerCase())) return { ...s, theme: 'dark' };
  }
  return s;
}

module.exports = (r) => {
  r.add('GET', '/api/public/config', async () => ({ mock: payments.isMock, cname: cfg.platformCname, ip: cfg.platformIp, pix: cfg.pixDiscountPct }));

  r.add('GET', '/api/public/stores/:id', async ({ params, req }) => S.storePublic(loadStore(params.id, req)));

  r.add('GET', '/api/public/stores/:id/products', async ({ params, req }) => {
    const s = loadStore(params.id, req);
    return db.all('SELECT * FROM products WHERE store_id=? ORDER BY created_at DESC', s.id).map(S.product);
  });

  // Validação do cupom no servidor (o desconto real é recalculado no checkout)
  r.add('POST', '/api/public/stores/:id/coupon', async ({ params, body, ip }) => {
    rateLimit('coupon:' + ip, 30, 60_000);
    const s = loadStore(params.id);
    const code = String(body.code || '').trim().toUpperCase();
    return { valid: !!(s.coupon && code && code === s.coupon), pct: s.coupon_pct };
  });

  r.add('POST', '/api/public/stores/:id/checkout', async ({ params, body, ip }) => {
    rateLimit('checkout:' + ip, 10, 60_000);
    const s = loadStore(params.id);

    // 1) itens: preço SEMPRE vem do banco, nunca do cliente
    if (!Array.isArray(body.items) || !body.items.length || body.items.length > 50) throw new HttpError(400, 'Carrinho inválido.');
    const qty = new Map();
    for (const it of body.items) {
      const id = v.str(it.id, 64, { min: 1, field: 'produto' });
      qty.set(id, (qty.get(id) || 0) + v.int(it.qty, 1, 99, 'quantidade'));
    }
    const lines = [];
    let subtotal = 0;
    for (const [pid, q] of qty) {
      const p = db.get('SELECT * FROM products WHERE id=? AND store_id=?', pid, s.id);
      if (!p) throw new HttpError(400, 'Um produto do carrinho não está mais disponível.');
      lines.push({ id: p.id, name: p.name, qty: q, priceCents: p.price_cents });
      subtotal += p.price_cents * q;
    }

    // 2) cupom + desconto Pix, tudo em centavos
    const code = String(body.coupon || '').trim().toUpperCase();
    const discount = s.coupon && code === s.coupon ? Math.round(subtotal * s.coupon_pct / 100) : 0;
    const total = Math.round((subtotal - discount) * (100 - cfg.pixDiscountPct) / 100);
    if (total < 1) throw new HttpError(400, 'Valor do pedido inválido.');

    // 3) dados do cliente
    const email = v.email(body.email);
    const name = v.str(body.name, 100, { min: 2, field: 'nome' });
    const cep = String(body.cep || '').replace(/\D/g, '');
    if (cep.length !== 8) throw new HttpError(400, 'CEP inválido (8 dígitos).');
    const addr = v.str(body.addr, 200, { min: 5, field: 'endereço' });

    // 4) cobrança Pix no provedor + pedido pendente
    const orderId = db.id();
    const pix = await payments.provider.createPix({ amountCents: total, reference: orderId, description: 'Pedido ' + s.name });
    db.run(`INSERT INTO orders(id,store_id,email,name,cep,addr,items,subtotal_cents,discount_cents,total_cents,status,provider_ref,pix_code,created_at)
            VALUES(?,?,?,?,?,?,?,?,?,?,'pending',?,?,?)`,
      orderId, s.id, email, name, cep, addr, JSON.stringify(lines), subtotal, discount, total, pix.providerRef, pix.pixCode, Date.now());

    return { id: orderId, ref: pix.providerRef, total: total / 100, pixCode: pix.pixCode };
  });

  // O comprovante é apenas uma evidência enviada pelo cliente; nunca aprova nem altera o status do pedido.
  r.add('POST', '/api/public/orders/:id/receipt', async ({ params, body, ip }) => {
    rateLimit('receipt:' + ip, 8, 10 * 60_000);
    const data = body.data;
    if (typeof data !== 'string' || data.length > 680_000 || !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(data))
      throw new HttpError(400, 'Envie um comprovante JPG, PNG ou WEBP de até 500 KB.');
    const o = db.get('SELECT id,status FROM orders WHERE id=?', params.id);
    if (!o) throw new HttpError(404, 'Pedido não encontrado.');
    if (o.status !== 'pending') throw new HttpError(409, 'Este pedido já não está aguardando pagamento.');
    const rawName = String(body.name || 'comprovante').split(/[\\/]/).pop().replace(/[\u0000-\u001f]/g, '').slice(0, 100) || 'comprovante';
    const now = Date.now();
    db.run('UPDATE orders SET receipt_data=?,receipt_name=?,receipt_uploaded_at=? WHERE id=? AND status=\'pending\'', data, rawName, now, o.id);
    return { ok: true, uploadedAt: now, pending: true };
  });

  // O id do pedido é aleatório (96 bits) e só devolve o status.
  r.add('GET', '/api/public/orders/:id/status', async ({ params, ip }) => {
    rateLimit('ostatus:' + ip, 120, 60_000);
    const o = db.get('SELECT status,receipt_uploaded_at FROM orders WHERE id=?', params.id);
    if (!o) throw new HttpError(404, 'Pedido não encontrado.');
    return { status: o.status, hasReceipt: !!o.receipt_uploaded_at };
  });

  // Somente desenvolvimento (PAYMENT_PROVIDER=mock e fora de produção): simula o webhook do gateway.
  r.add('POST', '/api/dev/simulate-payment', async ({ body }) => {
    if (!payments.isMock || cfg.prod) throw new HttpError(404, 'Não encontrado.');
    return { ok: billing.handleApproved(String(body.providerRef || '')) };
  });
};
