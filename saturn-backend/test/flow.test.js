'use strict';
// Testes de ponta a ponta contra um servidor real em memória (sem dependências externas).
process.env.DB_FILE = ':memory:';
process.env.PAYMENT_PROVIDER = 'mock';
process.env.PAYMENT_WEBHOOK_SECRET = 'segredo-de-teste';
process.env.PLATFORM_HOSTS = 'localhost,127.0.0.1';
process.env.TLS_ASK_KEY = 'chave-tls';
process.env.ADMIN_EMAIL = 'admin@saturn.test';
process.env.ADMIN_PASSWORD = 'admin-senha-forte';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const crypto = require('node:crypto');

const db = require('../src/db');
const cfg = require('../src/config');
cfg.requireApproval = false;                     // os demais testes usam contas já aprovadas
const domains = require('../src/domains');
const { createServer, boot } = require('../src/server');

let server, port;
const jar = {};                                   // cookies por "usuário"
const IMG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

function call(method, path, { body, user, host = 'localhost', headers = {}, raw } = {}) {
  return new Promise((ok, no) => {
    const data = raw !== undefined ? raw : body !== undefined ? JSON.stringify(body) : undefined;
    const h = { Host: host, ...headers };
    if (data !== undefined) { h['Content-Type'] = 'application/json'; h['Content-Length'] = Buffer.byteLength(data); }
    if (method !== 'GET' && !('X-Requested-With' in h) && !('noXrw' in h)) h['X-Requested-With'] = 'saturn';
    delete h.noXrw;
    if (user && jar[user]) h.Cookie = jar[user];
    const req = http.request({ host: '127.0.0.1', port, method, path, headers: h }, res => {
      let b = ''; res.on('data', d => (b += d));
      res.on('end', () => {
        const sc = res.headers['set-cookie']; if (user && sc) jar[user] = sc.map(c => c.split(';')[0]).join('; ');
        let j = null; try { j = JSON.parse(b); } catch (_) { /* html */ }
        ok({ status: res.statusCode, json: j, text: b, headers: res.headers });
      });
    });
    req.on('error', no); if (data !== undefined) req.write(data); req.end();
  });
}

before(async () => { await boot(); server = createServer(); await new Promise(r => server.listen(0, r)); port = server.address().port; });
after(() => server.close());

const SELLER = { name: 'Maria Teste', email: 'maria@teste.com', phone: '11999998888', password: 'senha-segura-123' };
let order, sellerId;

test('cadastro, login e sessão HttpOnly', async () => {
  let r = await call('POST', '/api/auth/register', { body: SELLER, user: 'maria' });
  assert.equal(r.status, 200); sellerId = r.json.id;
  assert.match(jar.maria, /sid=/);
  r = await call('POST', '/api/auth/login', { body: { email: SELLER.email, password: 'errada-errada' } });
  assert.equal(r.status, 401);
  r = await call('GET', '/api/me', { user: 'maria' });
  assert.equal(r.json.email, SELLER.email); assert.equal(r.json.role, 'seller');
  r = await call('GET', '/api/me'); assert.equal(r.status, 401);
});

test('tema premium é aceito; tema desconhecido vira dark', async () => {
  let r = await call('PUT', '/api/seller/stores/loja-da-maria', { user: 'maria', body: { name: 'Loja da Maria', theme: 'premium', cpct: 10 } });
  assert.equal(r.status, 200); assert.equal(r.json.theme, 'premium');
  r = await call('PUT', '/api/seller/stores/loja-da-maria', { user: 'maria', body: { name: 'Loja da Maria', theme: 'xyz', cpct: 10 } });
  assert.equal(r.json.theme, 'dark');
});

test('CSRF: POST sem o cabeçalho é recusado', async () => {
  const r = await call('POST', '/api/auth/logout', { user: 'maria', headers: { noXrw: 1 }, body: {} });
  assert.equal(r.status, 403);
});

test('loja e produto; seller não mexe na loja de outro', async () => {
  let r = await call('PUT', '/api/seller/stores/loja-da-maria', { user: 'maria', body: { name: 'Loja da Maria', desc: 'teste', theme: 'dark', cupom: 'MARIA10', cpct: 10, logo: IMG } });
  assert.equal(r.status, 200);
  r = await call('PUT', '/api/seller/products/prod0001', { user: 'maria', body: { store: 'loja-da-maria', name: 'Camiseta', price: 100, cat: 'Roupas', img: IMG } });
  assert.equal(r.status, 200); assert.equal(r.json.price, 100);

  await call('POST', '/api/auth/register', { user: 'joao', body: { ...SELLER, name: 'João Teste', email: 'joao@teste.com' } });
  r = await call('PUT', '/api/seller/stores/loja-da-maria', { user: 'joao', body: { name: 'Invadida' } });
  assert.equal(r.status, 403);
  r = await call('PUT', '/api/seller/products/prod0001', { user: 'joao', body: { store: 'loja-da-maria', name: 'x', price: 1, img: IMG } });
  assert.equal(r.status, 403);
  r = await call('GET', '/api/seller/stores/loja-da-maria/orders', { user: 'joao' });
  assert.equal(r.status, 404);
  r = await call('PUT', '/api/seller/stores/admin', { user: 'joao', body: { name: 'x' } });
  assert.equal(r.status, 400);                                    // slug reservado
  r = await call('PUT', '/api/seller/products/prod0002', { user: 'maria', body: { store: 'loja-da-maria', name: 'x', price: 1, img: 'data:image/svg+xml;base64,AAAA' } });
  assert.equal(r.status, 400);                                    // SVG não é aceito
});

test('checkout: preço vem do servidor, cupom e Pix 5% calculados no backend', async () => {
  const r = await call('POST', '/api/public/stores/loja-da-maria/checkout', { body: { items: [{ id: 'prod0001', qty: 2 }], coupon: 'MARIA10', email: 'cli@x.com', name: 'Cliente', cep: '01001-000', addr: 'Rua A, 10', price: 0.01, total: 0.01 } });
  assert.equal(r.status, 200);
  // 2 x 100 = 200; cupom 10% => 180; Pix -5% => 171
  assert.equal(r.json.total, 171);
  order = r.json;
  const st = await call('GET', `/api/public/orders/${order.id}/status`);
  assert.equal(st.json.status, 'pending');
  const bad = await call('POST', '/api/public/stores/loja-da-maria/checkout', { body: { items: [{ id: 'prod0001', qty: 1 }], email: 'cli@x.com', name: 'Cliente', cep: '123', addr: 'Rua A, 10' } });
  assert.equal(bad.status, 400);
});

test('webhook exige assinatura; pedido só aprova com webhook válido', async () => {
  const payload = JSON.stringify({ event: 'payment.approved', providerRef: order.ref });
  let r = await call('POST', '/webhooks/payments', { raw: payload, headers: { 'X-Saturn-Signature': 'assinatura-falsa' } });
  assert.equal(r.status, 401);
  assert.equal((await call('GET', `/api/public/orders/${order.id}/status`)).json.status, 'pending');
  const sig = crypto.createHmac('sha256', 'segredo-de-teste').update(payload).digest('hex');
  r = await call('POST', '/webhooks/payments', { raw: payload, headers: { 'X-Saturn-Signature': sig } });
  assert.equal(r.status, 200);
  assert.equal((await call('GET', `/api/public/orders/${order.id}/status`)).json.status, 'approved');
  // idempotente: repetir o webhook não duplica a taxa
  await call('POST', '/webhooks/payments', { raw: payload, headers: { 'X-Saturn-Signature': sig } });
  assert.equal(db.get('SELECT COUNT(*) n FROM fees').n, 1);
});

test('taxa de 3,5% registrada sobre a venda aprovada', async () => {
  const me = (await call('GET', '/api/me', { user: 'maria' })).json;
  assert.equal(me.billing.due, 5.99);                             // 3,5% de 171,00 = 5,985 -> 5,99
  assert.equal(me.status, 'active');
  const o = await call('GET', '/api/seller/stores/loja-da-maria/orders', { user: 'maria' });
  assert.equal(o.json.length, 1); assert.equal(o.json[0].taxa, 5.99);
});

test('após 24h sem pagar: conta bloqueada, painel 402, loja fora do ar, checkout recusado', async () => {
  db.run("UPDATE fees SET due_at=? WHERE seller_id=?", Date.now() - 1000, sellerId);   // prazo de 24h venceu
  let r = await call('GET', '/api/me', { user: 'maria' });
  assert.equal(r.json.status, 'blocked'); assert.equal(r.json.blockReason, 'fees_overdue');
  r = await call('GET', '/api/seller/stores', { user: 'maria' });
  assert.equal(r.status, 402); assert.equal(r.json.code, 'account_blocked');
  r = await call('GET', '/api/public/stores/loja-da-maria');
  assert.equal(r.status, 403); assert.equal(r.json.code, 'store_unavailable');
  r = await call('POST', '/api/public/stores/loja-da-maria/checkout', { body: { items: [{ id: 'prod0001', qty: 1 }], email: 'cli@x.com', name: 'Cliente', cep: '01001000', addr: 'Rua A, 10' } });
  assert.equal(r.status, 403);
});

test('seller bloqueado consegue gerar o Pix da taxa e pagar -> desbloqueia sozinho', async () => {
  let r = await call('POST', '/api/seller/billing/charge', { user: 'maria', body: {} });
  assert.equal(r.status, 200); assert.equal(r.json.amount, 5.99);
  const again = await call('POST', '/api/seller/billing/charge', { user: 'maria', body: {} });
  assert.equal(again.json.id, r.json.id);                         // reaproveita a cobrança pendente
  const payload = JSON.stringify({ event: 'payment.approved', providerRef: r.json.providerRef });
  const sig = crypto.createHmac('sha256', 'segredo-de-teste').update(payload).digest('hex');
  await call('POST', '/webhooks/payments', { raw: payload, headers: { 'X-Saturn-Signature': sig } });
  r = await call('GET', '/api/me', { user: 'maria' });
  assert.equal(r.json.status, 'active'); assert.equal(r.json.billing.due, 0);
  assert.equal((await call('GET', '/api/seller/stores', { user: 'maria' })).status, 200);
  assert.equal((await call('GET', '/api/public/stores/loja-da-maria')).status, 200);
});

test('domínio próprio: só vira ativo com o TXT; depois a loja responde pelo Host', async () => {
  let r = await call('POST', '/api/seller/stores/loja-da-maria/domains', { user: 'maria', body: { hostname: 'https://Loja.MariaShop.com.br/' } });
  assert.equal(r.status, 200); assert.equal(r.json.hostname, 'loja.mariashop.com.br'); assert.equal(r.json.status, 'pending');
  const dom = r.json;

  // domínio ainda não verificado: não responde
  assert.equal((await call('GET', '/', { host: 'loja.mariashop.com.br' })).status, 404);
  // sem o TXT, a verificação falha
  domains.setResolver({ resolveTxt: async () => { throw new Error('ENOTFOUND'); } });
  r = await call('POST', `/api/seller/domains/${dom.id}/verify`, { user: 'maria', body: {} });
  assert.equal(r.json.status, 'pending'); assert.ok(r.json.lastError);
  // outro seller não verifica o domínio da Maria
  assert.equal((await call('POST', `/api/seller/domains/${dom.id}/verify`, { user: 'joao', body: {} })).status, 404);
  // com o TXT correto, ativa
  domains.setResolver({ resolveTxt: async () => [[dom.txtValue]] });
  r = await call('POST', `/api/seller/domains/${dom.id}/verify`, { user: 'maria', body: {} });
  assert.equal(r.json.status, 'verified');

  r = await call('GET', '/', { host: 'loja.mariashop.com.br' });
  assert.equal(r.status, 200); assert.match(r.text, /<meta name="saturn-store" content="loja-da-maria">/);
  // no domínio próprio não existe login/painel/admin/webhook
  assert.equal((await call('POST', '/api/auth/login', { host: 'loja.mariashop.com.br', body: { email: 'a@b.com', password: 'x' } })).status, 404);
  assert.equal((await call('GET', '/api/me', { host: 'loja.mariashop.com.br' })).status, 404);
  assert.equal((await call('GET', '/api/public/stores/loja-da-maria', { host: 'loja.mariashop.com.br' })).status, 200);
  // Caddy (TLS sob demanda)
  assert.equal((await call('GET', '/internal/tls-allowed?domain=loja.mariashop.com.br&key=chave-tls')).status, 200);
  assert.equal((await call('GET', '/internal/tls-allowed?domain=outro.com&key=chave-tls')).status, 404);
  assert.equal((await call('GET', '/internal/tls-allowed?domain=loja.mariashop.com.br&key=errada')).status, 403);
  // outro seller não consegue reivindicar um domínio já verificado
  await call('PUT', '/api/seller/stores/loja-do-joao', { user: 'joao', body: { name: 'Loja do João' } });
  r = await call('POST', '/api/seller/stores/loja-do-joao/domains', { user: 'joao', body: { hostname: 'loja.mariashop.com.br' } });
  assert.equal(r.status, 409);
  // domínio da própria plataforma é recusado
  r = await call('POST', '/api/seller/stores/loja-do-joao/domains', { user: 'joao', body: { hostname: 'x.localhost' } });
  assert.equal(r.status, 400);
});

test('loja bloqueada também some do domínio próprio', async () => {
  const admin = await call('POST', '/api/auth/login', { user: 'admin', body: { email: 'admin@saturn.test', password: 'admin-senha-forte' } });
  assert.equal(admin.json.role, 'admin');
  assert.equal((await call('POST', `/api/admin/sellers/${sellerId}/block`, { user: 'admin', body: {} })).status, 200);
  assert.equal((await call('GET', '/api/public/stores/loja-da-maria', { host: 'loja.mariashop.com.br' })).status, 403);
  assert.equal((await call('POST', `/api/admin/sellers/${sellerId}/unblock`, { user: 'admin', body: {} })).status, 200);
  assert.equal((await call('GET', '/api/public/stores/loja-da-maria', { host: 'loja.mariashop.com.br' })).status, 200);
  // seller comum não acessa admin
  assert.equal((await call('GET', '/api/admin/sellers', { user: 'maria' })).status, 403);
  const list = await call('GET', '/api/admin/sellers', { user: 'admin' });
  assert.ok(list.json.every(s => !('pw_hash' in s)) && list.json.length >= 2);
});

test('aprovação: conta nova fica pendente; admin aprova, vê a loja e o seller conecta domínio', async () => {
  cfg.requireApproval = true;
  let r = await call('POST', '/api/auth/register', { user: 'ana', body: { ...SELLER, name: 'Ana Pendente', email: 'ana@teste.com' } });
  cfg.requireApproval = false;
  assert.equal(r.status, 200); assert.equal(r.json.approval, 'pending');
  r = await call('GET', '/api/seller/stores', { user: 'ana' });
  assert.equal(r.status, 403); assert.equal(r.json.code, 'pending_approval');
  r = await call('PUT', '/api/seller/stores/loja-da-ana', { user: 'ana', body: { name: 'Loja da Ana' } });
  assert.equal(r.status, 403);

  // aprova uma conta qualquer só para criar a loja da Ana (simula o estado pós-aprovação) e volta para pendente
  const ana = db.get("SELECT id FROM sellers WHERE email='ana@teste.com'");
  const admin = await call('POST', '/api/auth/login', { user: 'adm2', body: { email: 'admin@saturn.test', password: 'admin-senha-forte' } });
  assert.equal(admin.json.role, 'admin');
  assert.equal((await call('GET', '/api/admin/sellers', { user: 'adm2' })).json.find(x => x.id === ana.id).approval, 'pending');
  assert.equal((await call('POST', `/api/admin/sellers/${ana.id}/approve`, { user: 'adm2', body: {} })).json.approval, 'approved');
  assert.equal((await call('PUT', '/api/seller/stores/loja-da-ana', { user: 'ana', body: { name: 'Loja da Ana', theme: 'premium' } })).status, 200);

  // recusa: a loja some para o público, mas o admin ainda pré-visualiza
  assert.equal((await call('POST', `/api/admin/sellers/${ana.id}/reject`, { user: 'adm2', body: { note: 'teste' } })).json.approval, 'rejected');
  r = await call('GET', '/api/public/stores/loja-da-ana'); assert.equal(r.status, 403);
  r = await call('GET', '/api/public/stores/loja-da-ana', { user: 'adm2' }); assert.equal(r.status, 200);
  r = await call('GET', '/api/seller/stores', { user: 'ana' }); assert.equal(r.json.code, 'account_rejected');
  await call('POST', `/api/admin/sellers/${ana.id}/approve`, { user: 'adm2', body: {} });
  assert.equal((await call('GET', '/api/public/stores/loja-da-ana')).status, 200);

  // ficha do seller + domínio próprio (seller adiciona; admin libera manualmente)
  r = await call('GET', `/api/admin/sellers/${ana.id}`, { user: 'adm2' });
  assert.equal(r.json.stores[0].id, 'loja-da-ana');
  r = await call('POST', '/api/seller/stores/loja-da-ana/domains', { user: 'ana', body: { hostname: 'ana-loja.com.br' } });
  assert.equal(r.status, 200); assert.equal(r.json.status, 'pending');
  assert.equal((await call('GET', '/api/', { host: 'ana-loja.com.br' })).status, 404);
  r = await call('POST', `/api/admin/domains/${r.json.id}/approve`, { user: 'adm2', body: {} });
  assert.equal(r.json.status, 'verified');
  assert.equal((await call('GET', '/api/admin/domains', { user: 'adm2' })).json.some(d => d.hostname === 'ana-loja.com.br'), true);
  assert.equal((await call('GET', '/api/admin/sellers', { user: 'ana' })).status, 403);   // seller não acessa admin
});

test('faturamento: seller vê o real; simulação (demo) fica isolada e sem taxa', async () => {
  // loja da Maria já tem vendas aprovadas reais dos testes anteriores
  const real = await call('GET', '/api/seller/stats?period=all&store=loja-da-maria', { user: 'maria' });
  assert.equal(real.status, 200); assert.ok(real.json.sales >= 1); assert.ok(real.json.revenue > 0);
  const feesBefore = db.get("SELECT COUNT(*) n, COALESCE(SUM(amount_cents),0) s FROM fees");
  const adm = await call('POST', '/api/auth/login', { user: 'adm3', body: { email: 'admin@saturn.test', password: 'admin-senha-forte' } });
  assert.equal(adm.json.role, 'admin');
  let r = await call('POST', '/api/admin/demo/sales', { user: 'adm3', body: { store: 'loja-da-maria', count: 20, min: 100, max: 300 } });
  assert.equal(r.status, 200);
  r = await call('POST', '/api/admin/demo/webhook', { user: 'adm3', body: { store: 'loja-da-maria', value: 150 } });
  assert.equal(r.json.event, 'payment.approved'); assert.equal(r.json.data.amount, 150);
  // seller não enxerga nada simulado
  const after = await call('GET', '/api/seller/stats?period=all&store=loja-da-maria', { user: 'maria' });
  assert.equal(after.json.sales, real.json.sales); assert.equal(after.json.revenue, real.json.revenue);
  assert.equal((await call('GET', '/api/seller/stores/loja-da-maria/orders', { user: 'maria' })).json.length, real.json.sales);
  // admin: real não muda, demo tem 21 vendas
  const ar = await call('GET', '/api/admin/stats?period=all&demo=0', { user: 'adm3' });
  const ad = await call('GET', '/api/admin/stats?period=all&demo=1', { user: 'adm3' });
  assert.equal(ad.json.sales, 21); assert.equal(ad.json.demo, true); assert.ok(ad.json.revenue >= 20 * 100 + 150);
  assert.ok(ar.json.sales >= real.json.sales);
  // nenhuma taxa foi criada
  const feesAfter = db.get("SELECT COUNT(*) n, COALESCE(SUM(amount_cents),0) s FROM fees");
  assert.deepEqual(feesAfter, feesBefore);
  // seller não acessa a simulação nem estatística de loja alheia
  assert.equal((await call('POST', '/api/admin/demo/sales', { user: 'maria', body: { count: 1 } })).status, 403);
  assert.equal((await call('GET', '/api/seller/stats?period=all&store=loja-da-ana', { user: 'maria' })).status, 404);
  assert.equal((await call('GET', '/api/seller/stats?period=xx', { user: 'maria' })).status, 400);
  // limpar
  await call('DELETE', '/api/admin/demo', { user: 'adm3', body: {} });
  assert.equal((await call('GET', '/api/admin/stats?period=all&demo=1', { user: 'adm3' })).json.sales, 0);
});

test('anti-clone: só /assets é servido; código-fonte do servidor e banco são inacessíveis', async () => {
  for (const p of ['/src/server.js', '/package.json', '/data/saturn.db', '/assets/../src/db.js', '/assets/%2e%2e/src/db.js', '/.env', '/scripts/create-admin.js'])
    assert.equal((await call('GET', p)).status, 404, p);
  const r = await call('GET', '/');
  assert.equal(r.status, 200);
  assert.match(r.headers['content-security-policy'], /frame-ancestors 'none'/);
  assert.equal(r.headers['x-frame-options'], 'DENY');
  assert.equal((await call('GET', '/assets/app.js')).status, 200);
  assert.equal((await call('GET', '/', { host: 'dominio-desconhecido.com' })).status, 404);
});
