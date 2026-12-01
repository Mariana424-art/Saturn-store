'use strict';
const crypto = require('node:crypto');
const { promisify } = require('node:util');
const db = require('./db');
const cfg = require('./config');
const { parseCookies, setCookie } = require('./http');

const scrypt = promisify(crypto.scrypt);
const P = { N: 16384, r: 8, p: 1 };
const sha = t => crypto.createHash('sha256').update(t).digest('hex');

async function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  const h = await scrypt(pw, salt, 64, P);
  return `scrypt$${salt.toString('base64')}$${h.toString('base64')}`;
}
async function verifyPassword(pw, stored) {
  const [alg, s, h] = String(stored).split('$');
  if (alg !== 'scrypt') return false;
  const got = await scrypt(pw, Buffer.from(s, 'base64'), 64, P);
  const exp = Buffer.from(h, 'base64');
  return got.length === exp.length && crypto.timingSafeEqual(got, exp);
}
let dummy; // evita revelar, pelo tempo de resposta, se o e-mail existe
async function fakeVerify(pw) { dummy = dummy || await hashPassword('dummy'); await verifyPassword(pw, dummy); }

function startSession(res, sellerId, req) {
  const token = crypto.randomBytes(32).toString('base64url');
  const now = Date.now(), ttl = cfg.sessionDays * 864e5;
  db.run('INSERT INTO sessions(token_hash,seller_id,expires_at,created_at,ip,ua) VALUES(?,?,?,?,?,?)',
    sha(token), sellerId, now + ttl, now, String(req.socket.remoteAddress || ''), String(req.headers['user-agent'] || '').slice(0, 200));
  setCookie(res, 'sid', token, { maxAgeSec: Math.floor(ttl / 1000) });
}
function endSession(req, res) {
  const t = parseCookies(req.headers.cookie).sid;
  if (t) db.run('DELETE FROM sessions WHERE token_hash=?', sha(t));
  setCookie(res, 'sid', '', { maxAgeSec: 0 });
}
function sellerFromRequest(req) {
  const t = parseCookies(req.headers.cookie).sid;
  if (!t) return null;
  return db.get('SELECT s.* FROM sessions x JOIN sellers s ON s.id=x.seller_id WHERE x.token_hash=? AND x.expires_at>?', sha(t), Date.now()) || null;
}
function purgeSessions() { db.run('DELETE FROM sessions WHERE expires_at<?', Date.now()); }

async function ensureAdmin() {
  if (!cfg.adminEmail || !cfg.adminPassword) return;
  if (db.get('SELECT 1 x FROM sellers WHERE email=?', cfg.adminEmail)) return;
  db.run('INSERT INTO sellers(id,name,email,pw_hash,role,created_at) VALUES(?,?,?,?,?,?)',
    db.id(), 'Admin', cfg.adminEmail, await hashPassword(cfg.adminPassword), 'admin', Date.now());
}

module.exports = { hashPassword, verifyPassword, fakeVerify, startSession, endSession, sellerFromRequest, purgeSessions, ensureAdmin };
