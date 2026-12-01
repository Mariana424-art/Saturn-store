'use strict';
const db = require('../db');
const auth = require('../auth');
const S = require('../serialize');
const cfg = require('../config');
const { HttpError, rateLimit, v } = require('../http');

const pwd = x => {
  const p = String(x || '');
  if (p.length < 8 || p.length > 200) throw new HttpError(400, 'A senha precisa ter de 8 a 200 caracteres.');
  return p;
};

module.exports = (r) => {
  r.add('POST', '/api/auth/register', async ({ req, res, body, ip }) => {
    rateLimit('reg:' + ip, 5, 3600_000);
    const name = v.str(body.name, 100, { min: 2, field: 'nome' });
    const email = v.email(body.email);
    const phone = String(body.phone || '').replace(/\D/g, '');
    if (phone.length < 10 || phone.length > 13) throw new HttpError(400, 'Celular inválido (com DDD).');
    const pw = pwd(body.password);
    if (db.get('SELECT 1 x FROM sellers WHERE email=?', email)) throw new HttpError(409, 'Já existe uma conta com esse e-mail.');
    const id = db.id();
    db.run('INSERT INTO sellers(id,name,email,phone,pw_hash,created_at,approval,approved_at) VALUES(?,?,?,?,?,?,?,?)', id, name, email, phone, await auth.hashPassword(pw), Date.now(), cfg.requireApproval ? 'pending' : 'approved', cfg.requireApproval ? null : Date.now());
    auth.startSession(res, id, req);
    return S.me(db.get('SELECT * FROM sellers WHERE id=?', id));
  });

  r.add('POST', '/api/auth/login', async ({ req, res, body, ip }) => {
    const email = String(body.email || '').trim().toLowerCase();
    rateLimit('login:' + ip, 20, 15 * 60_000);
    rateLimit('login-e:' + email, 8, 15 * 60_000);
    const s = db.get('SELECT * FROM sellers WHERE email=?', email);
    const ok = s ? await auth.verifyPassword(String(body.password || ''), s.pw_hash) : (await auth.fakeVerify(String(body.password || '')), false);
    if (!ok) throw new HttpError(401, 'E-mail ou senha incorretos.');
    auth.startSession(res, s.id, req);
    return S.me(s);
  });

  r.add('POST', '/api/auth/logout', async ({ req, res }) => { auth.endSession(req, res); return { ok: true }; });

  // Qualquer usuário logado (inclusive bloqueado) pode consultar o próprio perfil.
  r.add('GET', '/api/me', async ({ seller }) => S.me(seller), { auth: 'any' });

  r.add('PATCH', '/api/me', async ({ seller, body }) => {
    const name = v.str(body.name, 100, { min: 2, field: 'nome' });
    const email = v.email(body.email);
    const phone = String(body.phone || '').replace(/\D/g, '');
    if (phone && (phone.length < 10 || phone.length > 13)) throw new HttpError(400, 'Celular inválido (com DDD).');
    if (db.get('SELECT 1 x FROM sellers WHERE email=? AND id<>?', email, seller.id)) throw new HttpError(409, 'Esse e-mail já está em uso.');
    db.run('UPDATE sellers SET name=?, email=?, phone=? WHERE id=?', name, email, phone, seller.id);
    return S.me(db.get('SELECT * FROM sellers WHERE id=?', seller.id));
  }, { auth: 'seller', allowPending: true });
};
