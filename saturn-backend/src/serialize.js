'use strict';
const db = require('./db');
const billing = require('./billing');
const plans = require('./plans');
const cfg = require('./config');
const feePct = s => (s.fee_bps == null ? cfg.feeBps : s.fee_bps) / 100;

const reais = c => (c || 0) / 100;
const json = (s, d) => { try { return JSON.parse(s); } catch (_) { return d; } };

exports.me = s => {
  const b = billing.summary(s.id);
  return {
    id: s.id, name: s.name, email: s.email, phone: s.phone || '', role: s.role,
    status: s.status, blockReason: s.block_reason || null,
    approval: s.approval || 'approved', approvalNote: s.approval_note || '',
    feePct: feePct(s), sim: !!s.sim, kind: s.sim ? 'divulgador' : 'seller',
    billing: { due: reais(b.dueCents), count: b.count, graceEndsAt: b.graceEndsAt },
    plan: plans.entitlements(s.id),
    secretThemes: { market: !!db.get('SELECT 1 x FROM secret_theme_emails WHERE email=?', String(s.email || '').toLowerCase()) },
  };
};

// Público: nunca expõe dono, e-mail, etc.
exports.storePublic = s => ({
  id: s.id, name: s.name, desc: s.descr || '', theme: s.theme, logo: s.logo || '', bn: s.banner_img || '',
  msgs: json(s.msgs, []), cupom: s.coupon || '', cpct: s.coupon_pct,
  pixels: { meta: s.meta_pixel_id || '', tiktok: s.tiktok_pixel_id || '', googleAds: s.google_ads_id || '', googleAdsLabel: s.google_ads_label || '' },
});

exports.product = p => ({
  id: p.id, store: p.store_id, name: p.name, cat: p.cat || '', price: reais(p.price_cents), old: reais(p.old_cents), img: p.img || '',
});

exports.order = o => ({
  id: o.id, store: o.store_id, email: o.email, name: o.name, cep: o.cep, addr: o.addr,
  items: json(o.items, []).map(i => ({ name: i.name, qty: i.qty, price: reais(i.priceCents) })),
  total: reais(o.total_cents), taxa: reais(o.fee_cents), ts: o.approved_at || o.created_at,
  status: ({ approved: 'pago', pending: 'pendente', refunded: 'estornado', cancelled: 'cancelado' })[o.status] || o.status,
  hasReceipt: !!o.receipt_uploaded_at, receiptName: o.receipt_name || '', receiptAt: o.receipt_uploaded_at || null,
});

exports.sellerAdmin = s => {
  const b = billing.summary(s.id);
  return {
    id: s.id, name: s.name, email: s.email, phone: s.phone || '', status: s.status,
    blockReason: s.block_reason || null, due: reais(b.dueCents),
    approval: s.approval || 'approved', approvalNote: s.approval_note || '', at: s.created_at,
    feePct: feePct(s), feeCustom: s.fee_bps != null, sim: !!s.sim, kind: s.sim ? 'divulgador' : 'seller',
  };
};

exports.reais = reais;
