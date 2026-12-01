'use strict';
process.env.DB_FILE = ':memory:'; process.env.PAYMENT_PROVIDER = 'mock';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const db = require('../src/db'), billing = require('../src/billing'), stats = require('../src/stats');
function mk() {
  const sid = db.id(), st = db.id();
  db.run('INSERT INTO sellers(id,name,email,pw_hash,created_at) VALUES(?,?,?,?,?)', sid, 'S', sid + '@t', 'x', Date.now());
  db.run('INSERT INTO stores(id,owner_id,name,created_at) VALUES(?,?,?,?)', st, sid, 'Loja', Date.now());
  return { sid, st };
}
const order = (st, cents, demo = 0) => {
  const id = db.id();
  db.run("INSERT INTO orders(id,store_id,items,subtotal_cents,total_cents,status,created_at,demo) VALUES(?,?,'[]',?,?,'pending',?,?)", id, st, cents, cents, Date.now(), demo);
  return id;
};
test('taxa ajustável por seller (0% não gera cobrança)', () => {
  const { sid, st } = mk();
  billing.approveOrder(order(st, 10000));
  assert.equal(db.get('SELECT fee_cents f FROM orders WHERE store_id=?', st).f, 350);
  db.run('UPDATE sellers SET fee_bps=500 WHERE id=?', sid);
  const o = order(st, 10000); billing.approveOrder(o);
  assert.equal(db.get('SELECT fee_cents f FROM orders WHERE id=?', o).f, 500);
  db.run('UPDATE sellers SET fee_bps=0 WHERE id=?', sid);
  const z = order(st, 10000); billing.approveOrder(z);
  assert.equal(db.get('SELECT COUNT(*) n FROM fees WHERE order_id=?', z).n, 0);
});
test('conta de demonstração enxerga vendas simuladas no faturamento; as demais não', () => {
  const { st } = mk();
  const o = order(st, 25000, 1);
  db.run("UPDATE orders SET status='approved', approved_at=? WHERE id=?", Date.now(), o);
  assert.equal(stats.detail({ storeIds: [st], demo: false, period: 'today' }).revenue, 0);
  const d = stats.detail({ storeIds: [st], demo: 'both', period: 'today' });
  assert.equal(d.revenue, 250); assert.equal(d.recent.length, 1);
});

test('períodos (yesterday, month, custom) e comparativo deltaPct', () => {
  const { st } = mk();
  const now = Date.now(), tz = -3 * 3600e3, dayMs = 864e5;
  const today0 = Math.floor((now + tz) / dayMs) * dayMs - tz;
  const yestTs = today0 - 12 * 3600e3;
  const todayTs = today0 + 1000;
  const o1 = order(st, 10000);
  db.run("UPDATE orders SET status='approved', approved_at=? WHERE id=?", yestTs, o1);
  const o2 = order(st, 15000);
  db.run("UPDATE orders SET status='approved', approved_at=? WHERE id=?", todayTs, o2);

  const y = stats.summary({ storeIds: [st], demo: false, period: 'yesterday' });
  assert.equal(y.revenue, 100);
  const t = stats.summary({ storeIds: [st], demo: false, period: 'today' });
  assert.equal(t.revenue, 150);
  assert.equal(t.deltaPct, 50);

  const m = stats.summary({ storeIds: [st], demo: false, period: 'month' });
  assert.ok(m.revenue >= 150);

  const ymd = ms => new Date(ms + tz).toISOString().slice(0, 10);
  const c = stats.summary({ storeIds: [st], demo: false, period: 'custom', from: ymd(yestTs), to: ymd(todayTs) });
  assert.equal(c.revenue, 250);
});

test('estorno desconta faturamento, cancela taxa em aberto e evita duplicidade', () => {
  const { st } = mk();
  const id = order(st, 20000);
  db.run("UPDATE orders SET provider_ref='ref_estorno' WHERE id=?", id);
  assert.equal(billing.approveOrder(id), true);
  assert.equal(billing.approveOrder(id), false); // idempotente: não duplica
  assert.equal(stats.summary({ storeIds: [st], demo: false, period: 'today' }).revenue, 200);
  assert.equal(db.get("SELECT status FROM fees WHERE order_id=?", id).status, 'open');

  assert.equal(billing.cancelOrRefundOrder('ref_estorno', 'refunded'), true);
  assert.equal(billing.cancelOrRefundOrder('ref_estorno', 'refunded'), false);
  assert.equal(stats.summary({ storeIds: [st], demo: false, period: 'today' }).revenue, 0);
  assert.equal(db.get("SELECT status FROM fees WHERE order_id=?", id).status, 'void');
  assert.equal(billing.approveOrder(id), false); // estornado não volta a aprovar
});
