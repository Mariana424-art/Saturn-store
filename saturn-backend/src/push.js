'use strict';
// Web Push (RFC 8030/8291/8292) sem dependências: VAPID + aes128gcm com node:crypto.
const crypto = require('node:crypto');
const db = require('./db');
const cfg = require('./config');
const b64 = b => Buffer.from(b).toString('base64url');
const unb64 = s => Buffer.from(s, 'base64url');

function keys() {
  let r = db.get("SELECT v FROM settings WHERE k='vapid'");
  if (!r) {
    const { privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
    db.run("INSERT INTO settings(k,v) VALUES('vapid',?)", JSON.stringify(privateKey.export({ format: 'jwk' })));
    r = db.get("SELECT v FROM settings WHERE k='vapid'");
  }
  const jwk = JSON.parse(r.v);
  return { priv: crypto.createPrivateKey({ key: jwk, format: 'jwk' }), pub: Buffer.concat([Buffer.from([4]), unb64(jwk.x), unb64(jwk.y)]) };
}
const publicKey = () => b64(keys().pub);

function vapid(endpoint) {
  const { priv, pub } = keys();
  const h = b64(JSON.stringify({ typ: 'JWT', alg: 'ES256' }));
  const p = b64(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: 'mailto:' + (cfg.adminEmail || 'contato@saturnstore.com.br') }));
  const sig = crypto.sign('sha256', Buffer.from(h + '.' + p), { key: priv, dsaEncoding: 'ieee-p1363' });
  return `vapid t=${h}.${p}.${b64(sig)}, k=${b64(pub)}`;
}

function encrypt(sub, text) {
  const ua = unb64(sub.p256dh), authSecret = unb64(sub.auth);
  const ecdh = crypto.createECDH('prime256v1'); ecdh.generateKeys();
  const asPub = ecdh.getPublicKey(), salt = crypto.randomBytes(16);
  const hk = (s, ikm, info, n) => Buffer.from(crypto.hkdfSync('sha256', ikm, s, info, n));
  const prk = hk(authSecret, ecdh.computeSecret(ua), Buffer.concat([Buffer.from('WebPush: info\0'), ua, asPub]), 32);
  const c = crypto.createCipheriv('aes-128-gcm', hk(salt, prk, Buffer.from('Content-Encoding: aes128gcm\0'), 16), hk(salt, prk, Buffer.from('Content-Encoding: nonce\0'), 12));
  const ct = Buffer.concat([c.update(Buffer.concat([Buffer.from(text), Buffer.from([2])])), c.final(), c.getAuthTag()]);
  const rs = Buffer.alloc(4); rs.writeUInt32BE(4096);
  return Buffer.concat([salt, rs, Buffer.from([asPub.length]), asPub, ct]);
}

const brl = c => 'R$ ' + (c / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Aviso padrão de venda: título "Venda aprovada" + valor. Nunca derruba a venda se falhar. */
function notify(sellerId, cents) {
  try {
    const subs = db.all('SELECT * FROM push_subs WHERE seller_id=?', sellerId);
    if (!subs.length) return;
    const payload = JSON.stringify({ title: 'Venda aprovada', body: brl(cents) });
    for (const s of subs) {
      fetch(s.endpoint, {
        method: 'POST', body: encrypt(s, payload), signal: AbortSignal.timeout(8000),
        headers: { Authorization: vapid(s.endpoint), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '86400', Urgency: 'high' },
      }).then(r => { if (r.status === 404 || r.status === 410) db.run('DELETE FROM push_subs WHERE endpoint=?', s.endpoint); }).catch(() => {});
    }
  } catch (_) { /* aviso é best-effort */ }
}
module.exports = { publicKey, notify, encrypt, vapid, brl };
