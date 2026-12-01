'use strict';
const path = require('node:path');
const e = process.env;
const num = (v, d) => (v === undefined || v === '' ? d : Number(v));
const list = (v, d) => (v || d).split(',').map(s => s.trim().toLowerCase()).filter(Boolean);

const cfg = {
  port: num(e.PORT, 3000),
  prod: e.NODE_ENV === 'production',
  trustProxy: e.TRUST_PROXY === '1',
  // Na Vercel, o bundle é somente leitura. /tmp funciona apenas para testes e não persiste após cold starts.
  dbFile: e.DB_FILE || (e.VERCEL ? path.join(require('node:os').tmpdir(), 'saturn.db') : path.join(__dirname, '..', 'data', 'saturn.db')),
  publicDir: path.join(__dirname, '..', 'public'),

  // Na Vercel, os hosts do próprio deploy (*.vercel.app) entram sozinhos; senão tudo responderia 404.
  platformHosts: [...new Set([
    ...list(e.PLATFORM_HOSTS, 'localhost,127.0.0.1'),
    ...list([e.VERCEL_URL, e.VERCEL_BRANCH_URL, e.VERCEL_PROJECT_PRODUCTION_URL].filter(Boolean).join(','), ''),
  ])],
  platformCname: (e.PLATFORM_CNAME || 'lojas.saturnstore.com.br').toLowerCase(),
  platformIp: e.PLATFORM_IP || '',
  tlsAskKey: e.TLS_ASK_KEY || '',
  maxDomainsPerStore: num(e.MAX_DOMAINS_PER_STORE, 3),

  feeBps: num(e.FEE_BPS, 350),                 // 350 bps = 3,5%
  graceHours: num(e.BILLING_GRACE_HOURS, 24),
  pixDiscountPct: num(e.PIX_DISCOUNT_PCT, 5),

  sessionDays: num(e.SESSION_DAYS, 30),
  paymentProvider: e.PAYMENT_PROVIDER || (e.NODE_ENV === 'production' ? 'gateway' : 'mock'),
  webhookSecret: e.PAYMENT_WEBHOOK_SECRET || '',

  requireApproval: e.REQUIRE_APPROVAL !== '0',   // contas novas ficam 'pending' até o admin aprovar
  adminEmail: (e.ADMIN_EMAIL || '').trim().toLowerCase(),
  adminPassword: e.ADMIN_PASSWORD || '',
};

if (cfg.prod && cfg.paymentProvider === 'mock') {
  throw new Error('PAYMENT_PROVIDER=mock não pode ser usado em produção.');
}
module.exports = cfg;
