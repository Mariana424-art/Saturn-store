'use strict';
const db = require('./db');
const payments = require('./payments');
const { HttpError } = require('./http');

const PLANS = [
  { id: 'start', name: 'Saturn Start', priceCents: 1990, stores: 1, premiumTheme: false, customDomains: false, highlights: ['1 loja virtual', 'Tema clássico e claro', 'Catálogo com até 500 produtos'] },
  { id: 'orbit', name: 'Saturn Orbit', priceCents: 3990, stores: 3, premiumTheme: true, customDomains: true, highlights: ['Até 3 lojas virtuais', 'Temas clássicos e Premium', 'Domínio próprio'] },
  { id: 'galaxy', name: 'Saturn Galaxy', priceCents: 7990, stores: 10, premiumTheme: true, customDomains: true, highlights: ['Até 10 lojas virtuais', 'Temas clássicos e Premium', 'Domínios próprios para escalar'] },
];
const LEGACY = { id: 'legacy', name: 'Acesso anterior', priceCents: 0, stores: 20, premiumTheme: true, customDomains: true, highlights: [] };
const BY_ID = new Map(PLANS.map(p => [p.id, p]));
const MONTH_MS = 30 * 864e5;

function activeSubscription(sellerId, now = Date.now()) {
  const sub = db.get('SELECT * FROM subscriptions WHERE seller_id=?', sellerId);
  if (!sub || sub.status !== 'active' || (sub.expires_at && sub.expires_at <= now)) return null;
  const plan = sub.plan_id === 'legacy' ? LEGACY : BY_ID.get(sub.plan_id);
  return plan ? { ...sub, plan } : null;
}

function entitlements(sellerId, now = Date.now()) {
  const active = activeSubscription(sellerId, now);
  return active ? { ...active.plan, active: true, expiresAt: active.expires_at || null, startedAt: active.started_at || null }
    : { id: 'none', name: 'Sem plano ativo', stores: 0, premiumTheme: false, customDomains: false, active: false, expiresAt: null, startedAt: null };
}

function state(sellerId) {
  const sub = activeSubscription(sellerId);
  const current = sub ? { id: sub.plan.id, name: sub.plan.name, status: 'active', startedAt: sub.started_at || null, expiresAt: sub.expires_at || null, legacy: sub.plan.id === 'legacy' } : null;
  const pending = db.get("SELECT id,plan_id,amount_cents,pix_code,created_at FROM subscription_payments WHERE seller_id=? AND status='pending' ORDER BY created_at DESC LIMIT 1", sellerId);
  const storeCount = db.get('SELECT COUNT(*) n FROM stores WHERE owner_id=?', sellerId).n;
  return {
    plans: PLANS,
    current,
    entitlements: entitlements(sellerId),
    storeCount,
    paymentAvailable: !!payments.canCreatePix,
    pending: pending && Date.now() - pending.created_at < 2 * 3600_000 ? {
      id: pending.id, planId: pending.plan_id, amount: pending.amount_cents / 100,
      pixCode: pending.pix_code, createdAt: pending.created_at,
    } : null,
  };
}

async function createPayment(sellerId, planId) {
  const plan = BY_ID.get(String(planId));
  if (!plan) throw new HttpError(400, 'Plano inválido.');
  if (!payments.canCreatePix) throw new HttpError(503, 'O pagamento de planos ainda não está disponível. Configure o gateway Pix em src/payments.js.');
  const old = db.get("SELECT * FROM subscription_payments WHERE seller_id=? AND plan_id=? AND status='pending' ORDER BY created_at DESC LIMIT 1", sellerId, plan.id);
  if (old && Date.now() - old.created_at < 2 * 3600_000) return { id: old.id, planId: old.plan_id, amount: old.amount_cents / 100, pixCode: old.pix_code, createdAt: old.created_at };
  db.run("UPDATE subscription_payments SET status='void' WHERE seller_id=? AND status='pending' AND created_at<=?", sellerId, Date.now() - 2 * 3600_000);
  const id = db.id(), createdAt = Date.now();
  const pix = await payments.provider.createPix({ amountCents: plan.priceCents, reference: 'plan-' + id, description: 'Plano ' + plan.name + ' · Saturn Store' });
  db.run('INSERT INTO subscription_payments(id,seller_id,plan_id,amount_cents,provider_ref,pix_code,created_at) VALUES(?,?,?,?,?,?,?)', id, sellerId, plan.id, plan.priceCents, pix.providerRef, pix.pixCode, createdAt);
  db.audit(sellerId, 'plan.payment.created', { paymentId: id, planId: plan.id, cents: plan.priceCents });
  return { id, planId: plan.id, amount: plan.priceCents / 100, pixCode: pix.pixCode, createdAt };
}

function approvePayment(providerRef) {
  const p = db.get('SELECT * FROM subscription_payments WHERE provider_ref=?', providerRef);
  if (!p || p.status !== 'pending') return false;
  const now = Date.now();
  db.tx(() => {
    const cur = db.get('SELECT * FROM subscriptions WHERE seller_id=?', p.seller_id);
    const isCurrent = cur && cur.status === 'active' && (!cur.expires_at || cur.expires_at > now);
    const startsAt = isCurrent && cur.expires_at ? Math.max(now, cur.expires_at) : now;
    const expiresAt = startsAt + MONTH_MS;
    db.run("UPDATE subscription_payments SET status='paid',paid_at=? WHERE id=? AND status='pending'", now, p.id);
    db.run(`INSERT INTO subscriptions(seller_id,plan_id,status,started_at,expires_at,current_payment_id,updated_at)
            VALUES(?,?,'active',?,?,?,?)
            ON CONFLICT(seller_id) DO UPDATE SET plan_id=excluded.plan_id,status='active',started_at=excluded.started_at,
              expires_at=excluded.expires_at,current_payment_id=excluded.current_payment_id,updated_at=excluded.updated_at`,
      p.seller_id, p.plan_id, now, expiresAt, p.id, now);
  });
  db.audit('system', 'plan.payment.approved', { paymentId: p.id, sellerId: p.seller_id, planId: p.plan_id });
  return true;
}

function cancelPayment(providerRef, status = 'cancelled') {
  if (!['cancelled', 'refunded'].includes(status)) return false;
  const p = db.get('SELECT * FROM subscription_payments WHERE provider_ref=?', providerRef);
  if (!p || p.status === 'cancelled' || p.status === 'refunded' || p.status === 'void') return false;
  db.tx(() => {
    db.run('UPDATE subscription_payments SET status=? WHERE id=?', status, p.id);
    const sub = db.get('SELECT * FROM subscriptions WHERE seller_id=? AND current_payment_id=?', p.seller_id, p.id);
    if (sub) db.run("UPDATE subscriptions SET status='expired',expires_at=?,updated_at=? WHERE seller_id=?", Date.now(), Date.now(), p.seller_id);
  });
  db.audit('system', 'plan.payment.' + status, { paymentId: p.id, sellerId: p.seller_id });
  return true;
}

module.exports = { PLANS, entitlements, state, createPayment, approvePayment, cancelPayment };
