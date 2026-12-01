'use strict';
/**
 * Domínio próprio por loja.
 * Fluxo: seller informa o domínio -> recebe um TXT de prova + o alvo de DNS ->
 *        cria os registros -> "Verificar" -> status 'verified' -> o servidor passa a responder por esse Host.
 * Só o dono do DNS consegue criar o TXT, então ninguém "rouba" domínio alheio.
 */
const dnsp = require('node:dns').promises;
const crypto = require('node:crypto');
const db = require('./db');
const plans = require('./plans');
const cfg = require('./config');
const { HttpError } = require('./http');

let resolver = dnsp;                      // injetável nos testes
const setResolver = r => { resolver = r; };

const HOST_RE = /^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

function normalize(input) {
  const h = String(input || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/[/?#].*$/, '').replace(/:\d+$/, '').replace(/\.$/, '');
  if (!HOST_RE.test(h)) throw new HttpError(400, 'Domínio inválido. Exemplo: loja.seusite.com.br');
  const reserved = [...cfg.platformHosts, cfg.platformCname];
  if (reserved.some(p => h === p || h.endsWith('.' + p))) throw new HttpError(400, 'Esse domínio pertence à plataforma.');
  return h;
}

function isApex(h) {
  const p = h.split('.');
  return p.length <= 2 || (p.length === 3 && ['com', 'net', 'org', 'gov', 'edu'].includes(p[1]) && p[2].length === 2);
}

function present(d) {
  const apex = isApex(d.hostname) && !!cfg.platformIp;
  return {
    id: d.id, hostname: d.hostname, status: d.status, lastError: d.last_error || null,
    txtName: '_saturn-challenge.' + d.hostname, txtValue: 'saturn-verify=' + d.token,
    type: apex ? 'A' : 'CNAME', target: apex ? cfg.platformIp : cfg.platformCname,
  };
}

function add(storeId, hostname) {
  const h = normalize(hostname);
  const n = db.get('SELECT COUNT(*) n FROM domains WHERE store_id=?', storeId).n;
  if (n >= cfg.maxDomainsPerStore) throw new HttpError(400, `Limite de ${cfg.maxDomainsPerStore} domínios por loja.`);
  if (db.get("SELECT 1 x FROM domains WHERE hostname=? AND status='verified'", h)) throw new HttpError(409, 'Esse domínio já está em uso por outra loja.');
  if (db.get('SELECT 1 x FROM domains WHERE hostname=? AND store_id=?', h, storeId)) throw new HttpError(409, 'Esse domínio já foi adicionado nesta loja.');
  const id = db.id();
  db.run('INSERT INTO domains(id,store_id,hostname,token,created_at) VALUES(?,?,?,?,?)', id, storeId, h, crypto.randomBytes(16).toString('hex'), Date.now());
  return present(db.get('SELECT * FROM domains WHERE id=?', id));
}

async function verify(domainId) {
  const d = db.get('SELECT * FROM domains WHERE id=?', domainId);
  if (!d) throw new HttpError(404, 'Domínio não encontrado.');
  if (d.status === 'verified') return present(d);
  let err = null;
  try {
    const txt = (await resolver.resolveTxt('_saturn-challenge.' + d.hostname)).map(a => a.join(''));
    if (!txt.includes('saturn-verify=' + d.token)) err = 'Registro TXT de verificação não encontrado (ou com valor diferente).';
  } catch (_) { err = 'Registro TXT de verificação não encontrado. Aguarde a propagação do DNS e tente de novo.'; }

  if (!err && db.get("SELECT 1 x FROM domains WHERE hostname=? AND status='verified'", d.hostname)) err = 'Esse domínio já foi verificado por outra loja.';

  if (err) {
    db.run('UPDATE domains SET last_check_at=?, last_error=? WHERE id=?', Date.now(), err, d.id);
  } else {
    db.run("UPDATE domains SET status='verified', verified_at=?, last_check_at=?, last_error=NULL WHERE id=?", Date.now(), Date.now(), d.id);
    db.audit('system', 'domain.verified', { hostname: d.hostname, storeId: d.store_id });
  }
  return present(db.get('SELECT * FROM domains WHERE id=?', d.id));
}

/** Resolve um Host de entrada para uma loja (só domínios verificados). */
const findVerified = host => {
  const row = db.get("SELECT d.store_id, d.hostname, s.owner_id FROM domains d JOIN stores s ON s.id=d.store_id JOIN sellers o ON o.id=s.owner_id WHERE d.hostname=? AND d.status='verified' AND o.approval='approved'", host);
  return row && plans.entitlements(row.owner_id).customDomains ? { store_id: row.store_id, hostname: row.hostname } : null;
};

/** Admin libera o domínio manualmente (sem exigir o TXT). Auditado. */
function adminVerify(domainId, adminId) {
  const d = db.get('SELECT * FROM domains WHERE id=?', domainId);
  if (!d) throw new HttpError(404, 'Domínio não encontrado.');
  if (d.status === 'verified') return present(d);
  if (db.get("SELECT 1 x FROM domains WHERE hostname=? AND status='verified'", d.hostname)) throw new HttpError(409, 'Esse domínio já está ativo em outra loja.');
  db.run("UPDATE domains SET status='verified', verified_at=?, last_check_at=?, last_error=NULL WHERE id=?", Date.now(), Date.now(), d.id);
  db.audit(adminId, 'domain.admin_verified', { hostname: d.hostname, storeId: d.store_id });
  return present(db.get('SELECT * FROM domains WHERE id=?', d.id));
}

module.exports = { normalize, add, verify, adminVerify, present, findVerified, setResolver };
