'use strict';
const { DatabaseSync } = require('node:sqlite');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const cfg = require('./config');

if (cfg.dbFile !== ':memory:') fs.mkdirSync(path.dirname(cfg.dbFile), { recursive: true });
const db = new DatabaseSync(cfg.dbFile);
db.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;');

// Valores monetários SEMPRE em centavos (inteiros). Datas em ms (epoch).
db.exec(`
CREATE TABLE IF NOT EXISTS sellers(
  id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE, phone TEXT,
  pw_hash TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'seller',
  status TEXT NOT NULL DEFAULT 'active', blocked_at INTEGER, block_reason TEXT,
  created_at INTEGER NOT NULL);

CREATE TABLE IF NOT EXISTS sessions(
  token_hash TEXT PRIMARY KEY, seller_id TEXT NOT NULL REFERENCES sellers(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL, created_at INTEGER NOT NULL, ip TEXT, ua TEXT);

CREATE TABLE IF NOT EXISTS stores(
  id TEXT PRIMARY KEY, owner_id TEXT NOT NULL REFERENCES sellers(id),
  name TEXT NOT NULL, descr TEXT, theme TEXT NOT NULL DEFAULT 'dark',
  logo TEXT, banner_img TEXT, msgs TEXT NOT NULL DEFAULT '[]',
  coupon TEXT, coupon_pct INTEGER NOT NULL DEFAULT 10,
  meta_pixel_id TEXT, tiktok_pixel_id TEXT, google_ads_id TEXT, google_ads_label TEXT,
  created_at INTEGER NOT NULL);

CREATE TABLE IF NOT EXISTS products(
  id TEXT PRIMARY KEY, store_id TEXT NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  name TEXT NOT NULL, cat TEXT, price_cents INTEGER NOT NULL, old_cents INTEGER NOT NULL DEFAULT 0,
  img TEXT, created_at INTEGER NOT NULL);

CREATE TABLE IF NOT EXISTS orders(
  id TEXT PRIMARY KEY, store_id TEXT NOT NULL REFERENCES stores(id),
  email TEXT, name TEXT, cep TEXT, addr TEXT, items TEXT NOT NULL,
  subtotal_cents INTEGER NOT NULL, discount_cents INTEGER NOT NULL DEFAULT 0,
  total_cents INTEGER NOT NULL, fee_cents INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending', provider_ref TEXT UNIQUE, pix_code TEXT,
  created_at INTEGER NOT NULL, approved_at INTEGER);

-- Uma linha por venda aprovada: a taxa de 3,5% que o seller deve à Saturn.
CREATE TABLE IF NOT EXISTS fees(
  id TEXT PRIMARY KEY, seller_id TEXT NOT NULL REFERENCES sellers(id),
  order_id TEXT NOT NULL UNIQUE REFERENCES orders(id),
  amount_cents INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'open',
  created_at INTEGER NOT NULL, due_at INTEGER NOT NULL, paid_at INTEGER);

-- Cobranças Pix geradas para o seller pagar as taxas.
CREATE TABLE IF NOT EXISTS charges(
  id TEXT PRIMARY KEY, seller_id TEXT NOT NULL REFERENCES sellers(id),
  amount_cents INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'pending',
  provider_ref TEXT UNIQUE, pix_code TEXT, created_at INTEGER NOT NULL, paid_at INTEGER);

CREATE TABLE IF NOT EXISTS subscriptions(
  seller_id TEXT PRIMARY KEY REFERENCES sellers(id) ON DELETE CASCADE,
  plan_id TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'expired',
  started_at INTEGER, expires_at INTEGER, current_payment_id TEXT,
  updated_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS subscription_payments(
  id TEXT PRIMARY KEY, seller_id TEXT NOT NULL REFERENCES sellers(id) ON DELETE CASCADE,
  plan_id TEXT NOT NULL, amount_cents INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'pending',
  provider_ref TEXT UNIQUE, pix_code TEXT, created_at INTEGER NOT NULL, paid_at INTEGER);
CREATE INDEX IF NOT EXISTS ix_subscription_payment_seller ON subscription_payments(seller_id,status,created_at);

CREATE TABLE IF NOT EXISTS announcements(
  id TEXT PRIMARY KEY, target_seller_id TEXT REFERENCES sellers(id) ON DELETE CASCADE,
  target_all INTEGER NOT NULL DEFAULT 0, title TEXT NOT NULL, body TEXT NOT NULL,
  popup INTEGER NOT NULL DEFAULT 1, created_by TEXT NOT NULL, created_at INTEGER NOT NULL,
  expires_at INTEGER);
CREATE TABLE IF NOT EXISTS announcement_reads(
  announcement_id TEXT NOT NULL REFERENCES announcements(id) ON DELETE CASCADE,
  seller_id TEXT NOT NULL REFERENCES sellers(id) ON DELETE CASCADE,
  read_at INTEGER NOT NULL, PRIMARY KEY(announcement_id,seller_id));
CREATE INDEX IF NOT EXISTS ix_announcements_target ON announcements(target_all,target_seller_id,created_at);

CREATE TABLE IF NOT EXISTS domains(
  id TEXT PRIMARY KEY, store_id TEXT NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  hostname TEXT NOT NULL, token TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending',
  verified_at INTEGER, last_check_at INTEGER, last_error TEXT, created_at INTEGER NOT NULL);

CREATE TABLE IF NOT EXISTS audit(
  id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, actor TEXT, action TEXT NOT NULL, detail TEXT);

CREATE INDEX IF NOT EXISTS ix_stores_owner ON stores(owner_id);
CREATE INDEX IF NOT EXISTS ix_products_store ON products(store_id);
CREATE INDEX IF NOT EXISTS ix_orders_store ON orders(store_id, status);
CREATE INDEX IF NOT EXISTS ix_fees_seller ON fees(seller_id, status, created_at);
-- Só UM hostname verificado por vez; vários sellers podem "reivindicar" (pendente), o TXT decide.
CREATE UNIQUE INDEX IF NOT EXISTS ux_domains_verified ON domains(hostname) WHERE status='verified';
CREATE INDEX IF NOT EXISTS ix_domains_host ON domains(hostname);
`);

// Migração: aprovação de contas (contas já existentes ficam 'approved').
if (!db.prepare('PRAGMA table_info(sellers)').all().some(c => c.name === 'approval')) {
  db.exec(`ALTER TABLE sellers ADD COLUMN approval TEXT NOT NULL DEFAULT 'approved';
           ALTER TABLE sellers ADD COLUMN approval_note TEXT;
           ALTER TABLE sellers ADD COLUMN approved_at INTEGER;`);
}

if (!db.prepare('PRAGMA table_info(orders)').all().some(c => c.name === 'demo')) {
  db.exec('ALTER TABLE orders ADD COLUMN demo INTEGER NOT NULL DEFAULT 0');   // 1 = venda simulada (sem taxa, fora dos números reais)
}

const cols = t => db.prepare(`PRAGMA table_info(${t})`).all().map(c => c.name);
if (!cols('stores').includes('meta_pixel_id')) db.exec('ALTER TABLE stores ADD COLUMN meta_pixel_id TEXT');
if (!cols('stores').includes('tiktok_pixel_id')) db.exec('ALTER TABLE stores ADD COLUMN tiktok_pixel_id TEXT');
if (!cols('stores').includes('google_ads_id')) db.exec('ALTER TABLE stores ADD COLUMN google_ads_id TEXT');
if (!cols('stores').includes('google_ads_label')) db.exec('ALTER TABLE stores ADD COLUMN google_ads_label TEXT');
if (!cols('sellers').includes('fee_bps')) db.exec('ALTER TABLE sellers ADD COLUMN fee_bps INTEGER');                    // NULL = taxa padrão (FEE_BPS)
if (!cols('sellers').includes('sim')) db.exec('ALTER TABLE sellers ADD COLUMN sim INTEGER NOT NULL DEFAULT 0');         // 1 = conta de demonstração (vê vendas simuladas)
if (!cols('orders').includes('receipt_data')) db.exec('ALTER TABLE orders ADD COLUMN receipt_data TEXT');
if (!cols('orders').includes('receipt_name')) db.exec('ALTER TABLE orders ADD COLUMN receipt_name TEXT');
if (!cols('orders').includes('receipt_uploaded_at')) db.exec('ALTER TABLE orders ADD COLUMN receipt_uploaded_at INTEGER');
db.exec(`CREATE TABLE IF NOT EXISTS push_subs(endpoint TEXT PRIMARY KEY, seller_id TEXT NOT NULL REFERENCES sellers(id) ON DELETE CASCADE,
  p256dh TEXT NOT NULL, auth TEXT NOT NULL, created_at INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS settings(k TEXT PRIMARY KEY, v TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS secret_theme_emails(
    email TEXT PRIMARY KEY, granted_by TEXT, granted_at INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS support_threads(id TEXT PRIMARY KEY, seller_id TEXT NOT NULL REFERENCES sellers(id) ON DELETE CASCADE,
    subject TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'open', created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS support_msgs(id TEXT PRIMARY KEY, thread_id TEXT NOT NULL REFERENCES support_threads(id) ON DELETE CASCADE,
    author_id TEXT NOT NULL, from_staff INTEGER NOT NULL DEFAULT 0, body TEXT NOT NULL, created_at INTEGER NOT NULL);
  CREATE INDEX IF NOT EXISTS ix_sup_thread ON support_msgs(thread_id, created_at);
  CREATE INDEX IF NOT EXISTS ix_sup_seller ON support_threads(seller_id, updated_at);`);

// Mantém o acesso de quem já usava a plataforma antes dos planos pagos.
if (!db.prepare("SELECT v FROM settings WHERE k='plans_bootstrapped'").get()) {
  const now = Date.now();
  db.prepare(`INSERT OR IGNORE INTO subscriptions(seller_id,plan_id,status,started_at,expires_at,updated_at)
              SELECT id,'legacy','active',created_at,NULL,? FROM sellers WHERE role='seller'`).run(now);
  db.prepare("INSERT INTO settings(k,v) VALUES('plans_bootstrapped','1')").run();
}

const cache = new Map();
const stmt = sql => { let s = cache.get(sql); if (!s) { s = db.prepare(sql); cache.set(sql, s); } return s; };

function tx(fn) {
  db.exec('BEGIN IMMEDIATE');
  try { const r = fn(); db.exec('COMMIT'); return r; }
  catch (e) { db.exec('ROLLBACK'); throw e; }
}

module.exports = {
  raw: db,
  get: (sql, ...a) => stmt(sql).get(...a),
  all: (sql, ...a) => stmt(sql).all(...a),
  run: (sql, ...a) => stmt(sql).run(...a),
  tx,
  id: () => crypto.randomBytes(12).toString('hex'),
  audit: (actor, action, detail) => stmt('INSERT INTO audit(at,actor,action,detail) VALUES(?,?,?,?)')
    .run(Date.now(), actor || 'system', action, detail ? JSON.stringify(detail) : null),
};
