'use strict';
/**
 * Regra de negócio da Saturn:
 *  - Cada venda aprovada gera uma "fee" de 3,5% (FEE_BPS) para o seller pagar.
 *  - Se a taxa mais antiga em aberto passar de BILLING_GRACE_HOURS (24h) sem pagamento,
 *    a conta do seller é BLOQUEADA (painel + lojas + checkout).
 *  - Quando todas as taxas em aberto são pagas (webhook de pagamento), a conta é DESBLOQUEADA.
 */
const db = require('./db');
const cfg = require('./config');
const { HttpError } = require('./http');
const payments = require('./payments');
const push = require('./push');
const realtime = require('./realtime');
const plans = require('./plans');

const graceMs = () => cfg.graceHours * 3600_000;
const feeFor = (cents, bps = cfg.feeBps) => Math.round(cents * bps / 10_000);

function summary(sellerId) {
  const r = db.get(`SELECT COUNT(*) n, MIN(due_at) due, COALESCE(SUM(amount_cents),0) sum
                    FROM fees WHERE seller_id=? AND status='open'`, sellerId);
  return { count: r.n, dueCents: r.sum, graceEndsAt: r.due || null };
}

function block(sellerId, reason, actor) {
  db.run("UPDATE sellers SET status='blocked', blocked_at=?, block_reason=? WHERE id=?", Date.now(), reason, sellerId);
  db.audit(actor, 'seller.block', { sellerId, reason });
}
function unblock(sellerId, reason, actor) {
  db.run("UPDATE sellers SET status='active', blocked_at=NULL, block_reason=NULL WHERE id=?", sellerId);
  db.audit(actor, 'seller.unblock', { sellerId, reason });
}

/** Aplica a regra de bloqueio/desbloqueio a UM seller. Barato; chamado a cada request autenticado. */
function evaluateSeller(sellerId, now = Date.now()) {
  const s = db.get('SELECT id,role,status,block_reason FROM sellers WHERE id=?', sellerId);
  if (!s || s.role !== 'seller') return s;
  const f = summary(sellerId);
  const overdue = f.count > 0 && now >= f.graceEndsAt;
  if (s.status === 'active' && overdue) block(s.id, 'fees_overdue');
  else if (s.status === 'blocked' && s.block_reason === 'fees_overdue' && f.count === 0) unblock(s.id, 'fees_paid');
  return db.get('SELECT id,role,status,block_reason FROM sellers WHERE id=?', sellerId);
}

/** Job periódico: varre quem tem taxa em aberto. */
function enforceAll() {
  const ids = db.all("SELECT DISTINCT seller_id id FROM fees WHERE status='open' UNION SELECT id FROM sellers WHERE status='blocked' AND block_reason='fees_overdue'");
  ids.forEach(r => evaluateSeller(r.id));
}

/** Pedido do cliente aprovado -> gera a taxa do seller. Idempotente. */
function approveOrder(orderId) {
  const changed = db.tx(() => {
    const o = db.get('SELECT o.*, s.owner_id, w.fee_bps sbps FROM orders o JOIN stores s ON s.id=o.store_id JOIN sellers w ON w.id=s.owner_id WHERE o.id=?', orderId);
    if (!o || o.status !== 'pending') return null;
    const now = Date.now(), fee = feeFor(o.total_cents, o.sbps == null ? cfg.feeBps : o.sbps);
    db.run("UPDATE orders SET status='approved', approved_at=?, fee_cents=? WHERE id=?", now, fee, orderId);
    if (fee > 0) db.run('INSERT INTO fees(id,seller_id,order_id,amount_cents,created_at,due_at) VALUES(?,?,?,?,?,?)', db.id(), o.owner_id, orderId, fee, now, now + graceMs());
    return { owner: o.owner_id, storeId: o.store_id, total: o.total_cents, demo: !!o.demo };
  });
  if (changed) {
    evaluateSeller(changed.owner);
    push.notify(changed.owner, changed.total);
    realtime.notify({ ownerId: changed.owner, storeId: changed.storeId, demo: changed.demo, type: 'payment.approved', amountCents: changed.total });
  }
  return !!changed;
}

/** Estorna/cancela um pedido (se estava aprovado, estorna a taxa em aberto e notifica em tempo real). */
function cancelOrRefundOrder(providerRef, newStatus = 'refunded') {
  if (!['refunded', 'cancelled'].includes(newStatus)) return false;
  const changed = db.tx(() => {
    const o = db.get('SELECT o.*, s.owner_id FROM orders o JOIN stores s ON s.id=o.store_id WHERE o.provider_ref=?', providerRef);
    if (!o || o.status === 'refunded' || o.status === 'cancelled') return null;
    const wasApproved = o.status === 'approved';
    db.run('UPDATE orders SET status=? WHERE id=?', newStatus, o.id);
    if (wasApproved) db.run("UPDATE fees SET status='void' WHERE order_id=? AND status='open'", o.id);
    return { owner: o.owner_id, storeId: o.store_id, total: o.total_cents, demo: !!o.demo, wasApproved };
  });
  if (!changed) return plans.cancelPayment(providerRef, newStatus);
  if (changed) {
    evaluateSeller(changed.owner);
    if (changed.wasApproved) {
      realtime.notify({ ownerId: changed.owner, storeId: changed.storeId, demo: changed.demo, type: 'payment.' + newStatus, amountCents: -changed.total });
    }
  }
  return !!changed;
}

/** Paga as taxas em aberto, da mais antiga para a mais nova, até esgotar o valor recebido. */
function applyPayment(sellerId, amountCents) {
  let left = amountCents; const now = Date.now();
  for (const f of db.all("SELECT id,amount_cents FROM fees WHERE seller_id=? AND status='open' ORDER BY created_at, id", sellerId)) {
    if (f.amount_cents > left) break;
    db.run("UPDATE fees SET status='paid', paid_at=? WHERE id=?", now, f.id);
    left -= f.amount_cents;
  }
}

function settleCharge(c) {
  if (c.status === 'paid') return false;
  db.tx(() => {
    db.run("UPDATE charges SET status='paid', paid_at=? WHERE id=?", Date.now(), c.id);
    applyPayment(c.seller_id, c.amount_cents);
  });
  db.audit('system', 'charge.paid', { chargeId: c.id, sellerId: c.seller_id, cents: c.amount_cents });
  evaluateSeller(c.seller_id);
  return true;
}

/** Ponto único de entrada para "pagamento aprovado" (webhook ou simulação em dev). */
function handleApproved(providerRef) {
  const o = db.get('SELECT id FROM orders WHERE provider_ref=?', providerRef);
  if (o) return approveOrder(o.id);
  const c = db.get('SELECT * FROM charges WHERE provider_ref=?', providerRef);
  if (c) return settleCharge(c);
  return plans.approvePayment(providerRef);
}

/** Cria (ou reaproveita) o Pix para o seller pagar todas as taxas em aberto. */
async function createFeeCharge(sellerId) {
  const sum = summary(sellerId);
  if (!sum.dueCents) throw new HttpError(400, 'Não há taxas em aberto.');
  const pend = db.get("SELECT * FROM charges WHERE seller_id=? AND status='pending' ORDER BY created_at DESC LIMIT 1", sellerId);
  if (pend && pend.amount_cents === sum.dueCents) return pend;
  db.run("UPDATE charges SET status='void' WHERE seller_id=? AND status='pending'", sellerId);
  const p = await payments.provider.createPix({ amountCents: sum.dueCents, reference: 'fee-' + sellerId, description: 'Taxa Saturn Store' });
  const id = db.id();
  db.run('INSERT INTO charges(id,seller_id,amount_cents,provider_ref,pix_code,created_at) VALUES(?,?,?,?,?,?)', id, sellerId, sum.dueCents, p.providerRef, p.pixCode, Date.now());
  return db.get('SELECT * FROM charges WHERE id=?', id);
}

/** Admin: dá mais um prazo (BILLING_GRACE_HOURS) às taxas em aberto e desbloqueia. Fica no audit log. */
function extendGrace(sellerId, actor) {
  db.run("UPDATE fees SET due_at=? WHERE seller_id=? AND status='open'", Date.now() + graceMs(), sellerId);
  unblock(sellerId, 'admin_extension', actor);
}

module.exports = { extendGrace, feeFor, summary, evaluateSeller, enforceAll, approveOrder, cancelOrRefundOrder, handleApproved, createFeeCharge, block, unblock };
