'use strict';
// Suporte: conversas do seller/divulgador com a equipe (admin e gerentes).
const db = require('../db');
const { HttpError, rateLimit, v } = require('../http');

module.exports = (r) => {
  const SELLER = { auth: 'seller', allowBlocked: true, allowPending: true };   // quem está bloqueado/pendente também pode pedir ajuda
  const STAFF = { auth: 'staff' };
  const LIST = `SELECT t.*, w.name sname, w.email semail, w.phone sphone, w.sim ssim,
    (SELECT body FROM support_msgs m WHERE m.thread_id=t.id ORDER BY m.created_at DESC, m.rowid DESC LIMIT 1) last,
    (SELECT from_staff FROM support_msgs m WHERE m.thread_id=t.id ORDER BY m.created_at DESC, m.rowid DESC LIMIT 1) last_staff
    FROM support_threads t JOIN sellers w ON w.id=t.seller_id`;
  const view = t => ({
    id: t.id, subject: t.subject, status: t.status, at: t.created_at, updated: t.updated_at, last: t.last || '', fromStaff: !!t.last_staff,
    seller: { name: t.sname, email: t.semail, phone: t.sphone || '', kind: t.ssim ? 'divulgador' : 'seller' },
  });
  const msgs = id => db.all('SELECT id, from_staff, body, created_at FROM support_msgs WHERE thread_id=? ORDER BY created_at, rowid', id)
    .map(m => ({ id: m.id, staff: !!m.from_staff, body: m.body, at: m.created_at }));
  const post = (tid, author, staff, body) => {
    const now = Date.now();
    db.run('INSERT INTO support_msgs(id,thread_id,author_id,from_staff,body,created_at) VALUES(?,?,?,?,?,?)', db.id(), tid, author, staff ? 1 : 0, body, now);
    db.run("UPDATE support_threads SET updated_at=?, status='open' WHERE id=?", now, tid);
  };
  const text = b => v.str(b.body, 2000, { min: 1, field: 'mensagem' });
  const one = (id, sellerId) => {
    const t = db.get(LIST + ' WHERE t.id=?' + (sellerId ? ' AND t.seller_id=?' : ''), ...(sellerId ? [id, sellerId] : [id]));
    if (!t) throw new HttpError(404, 'Conversa não encontrada.');
    return { thread: view(t), messages: msgs(t.id) };
  };

  // ----- seller / divulgador -----
  r.add('GET', '/api/seller/support', async ({ seller }) =>
    db.all(LIST + ' WHERE t.seller_id=? ORDER BY t.updated_at DESC LIMIT 100', seller.id).map(view), SELLER);
  r.add('POST', '/api/seller/support', async ({ seller, body }) => {
    rateLimit('sup:' + seller.id, 10, 3600_000);
    const subject = v.str(body.subject, 100, { min: 3, field: 'assunto' }), msg = text(body), id = db.id(), now = Date.now();
    db.tx(() => {
      db.run('INSERT INTO support_threads(id,seller_id,subject,created_at,updated_at) VALUES(?,?,?,?,?)', id, seller.id, subject, now, now);
      post(id, seller.id, false, msg);
    });
    return { id };
  }, SELLER);
  r.add('GET', '/api/seller/support/:id', async ({ seller, params }) => one(params.id, seller.id), SELLER);
  r.add('POST', '/api/seller/support/:id/messages', async ({ seller, params, body }) => {
    rateLimit('supm:' + seller.id, 60, 3600_000);
    one(params.id, seller.id);
    post(params.id, seller.id, false, text(body));
    return { ok: true };
  }, SELLER);

  // ----- equipe (admin + gerentes) -----
  r.add('GET', '/api/staff/support', async ({ url }) => {
    const st = url.searchParams.get('status') || 'open';
    return db.all(LIST + (st === 'all' ? '' : ' WHERE t.status=?') + ' ORDER BY t.updated_at DESC LIMIT 300', ...(st === 'all' ? [] : [st === 'closed' ? 'closed' : 'open'])).map(view);
  }, STAFF);
  r.add('GET', '/api/staff/support/:id', async ({ params }) => one(params.id), STAFF);
  r.add('POST', '/api/staff/support/:id/messages', async ({ seller, params, body }) => {
    one(params.id);
    post(params.id, seller.id, true, text(body));
    return { ok: true };
  }, STAFF);
  r.add('POST', '/api/staff/support/:id/status', async ({ params, body }) => {
    one(params.id);
    db.run('UPDATE support_threads SET status=? WHERE id=?', body.status === 'closed' ? 'closed' : 'open', params.id);
    return { ok: true };
  }, STAFF);
};
