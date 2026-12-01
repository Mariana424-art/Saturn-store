'use strict';
// Uso: node scripts/create-admin.js email@dominio.com "senha-forte-aqui"
const db = require('../src/db');
const auth = require('../src/auth');

(async () => {
  const [email, password] = process.argv.slice(2);
  if (!email || !password || password.length < 10) { console.error('Uso: node scripts/create-admin.js <email> <senha com 10+ caracteres>'); process.exit(1); }
  const e = email.trim().toLowerCase();
  const hash = await auth.hashPassword(password);
  const cur = db.get('SELECT id FROM sellers WHERE email=?', e);
  if (cur) db.run("UPDATE sellers SET role='admin', pw_hash=? WHERE id=?", hash, cur.id);
  else db.run('INSERT INTO sellers(id,name,email,pw_hash,role,created_at) VALUES(?,?,?,?,?,?)', db.id(), 'Admin', e, hash, 'admin', Date.now());
  console.log('Admin pronto:', e);
})();
