'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const cfg = require('./config');
const db = require('./db');
const auth = require('./auth');
const billing = require('./billing');
const domains = require('./domains');
const { HttpError, MIME, securityHeaders, readRaw, send, sendText, clientIp, Router } = require('./http');

const router = new Router();
require('./routes/public')(router);
require('./routes/auth')(router);
require('./routes/seller')(router);
require('./routes/admin')(router);
require('./routes/support')(router);

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const PAGE_404 = '<!doctype html><meta charset="utf-8"><title>Não encontrado</title><body style="font:16px system-ui;background:#07030f;color:#fff;display:grid;place-items:center;height:100vh;margin:0"><p>Página não encontrada.</p>';

/* ---------- API ---------- */
async function handleApi(req, res, url, host, custom) {
  const method = req.method === 'HEAD' ? 'GET' : req.method;
  const m = router.match(method, url.pathname);
  if (!m) throw new HttpError(404, 'Rota não encontrada.');
  const { route, params } = m, o = route.opts;

  // Em domínio próprio só existe a vitrine pública (nada de login/painel/admin/webhook).
  if (custom && !url.pathname.startsWith('/api/public/')) throw new HttpError(404, 'Rota não encontrada.');

  const ip = clientIp(req);
  const ctx = { req, res, url, params, host, ip, seller: null, body: {}, raw: '' };

  if (!['GET', 'HEAD'].includes(req.method)) {
    if (!o.noCsrf) {
      // CSRF: cabeçalho customizado (formulários cross-site não conseguem enviar) + checagem de Origin.
      if (req.headers['x-requested-with'] !== 'saturn') throw new HttpError(403, 'Requisição bloqueada.');
      const origin = req.headers.origin;
      if (origin) { let oh = ''; try { oh = new URL(origin).host; } catch (_) { /* inválido */ } if (oh !== req.headers.host) throw new HttpError(403, 'Origem não permitida.'); }
    }
    const buf = await readRaw(req, o.raw ? 200_000 : 1_000_000);
    ctx.raw = buf.toString('utf8');
    if (!o.raw && ctx.raw) { try { ctx.body = JSON.parse(ctx.raw); } catch (_) { throw new HttpError(400, 'JSON inválido.'); } }
    if (ctx.body === null || typeof ctx.body !== 'object') ctx.body = {};
  }

  if (o.auth) {
    let s = auth.sellerFromRequest(req);
    if (!s) throw new HttpError(401, 'Faça login para continuar.', 'unauthenticated');
    if (s.role === 'seller') s = { ...s, ...billing.evaluateSeller(s.id) };   // aplica a regra de bloqueio na hora
    const va = req.headers['x-view-as'];
    if (va && s.role === 'admin' && (o.auth === 'seller' || o.auth === 'any')) {   // admin vendo o painel de um seller
      if (req.method !== 'GET') throw new HttpError(403, 'Modo visualização: somente leitura.');
      const t = db.get("SELECT * FROM sellers WHERE id=? AND role='seller'", String(va));
      if (!t) throw new HttpError(404, 'Seller não encontrado.');
      s = { ...t, ...billing.evaluateSeller(t.id) };
    }
    if (o.auth === 'staff' && !['admin', 'manager'].includes(s.role)) throw new HttpError(403, 'Acesso restrito.');
    if (o.auth === 'admin' && s.role !== 'admin') throw new HttpError(403, 'Acesso restrito.');
    if (o.auth === 'seller' && s.role !== 'seller') throw new HttpError(403, 'Acesso restrito.');
    if (o.auth === 'seller' && s.approval !== 'approved' && !o.allowPending)
      throw new HttpError(403, s.approval === 'rejected' ? 'Sua conta não foi aprovada.' : 'Sua conta está aguardando aprovação da Saturn Store.', s.approval === 'rejected' ? 'account_rejected' : 'pending_approval');
    if (o.auth === 'seller' && s.status === 'blocked' && !o.allowBlocked)
      throw new HttpError(402, 'Conta bloqueada: há taxas da Saturn pendentes.', 'account_blocked');
    ctx.seller = s;
  }
  const out = await route.handler(ctx);
  if (!o.sse && !res.headersSent) send(res, 200, out);
}

/* ---------- Estáticos (allowlist: só o que está em /public) ---------- */
const indexHtml = () => fs.readFileSync(path.join(cfg.publicDir, 'index.html'), 'utf8');

function serveStatic(req, res, url, custom) {
  let p = decodeURIComponent(url.pathname);
  if (p === '/sw.js') p = '/assets/sw.js';
  if (p === '/' || p === '/index.html') {
    const meta = custom ? `<meta name="saturn-store" content="${esc(custom.store_id)}">` : '';
    return sendText(res, 200, MIME['.html'], indexHtml().replace('<!--SATURN_META-->', meta), { 'Cache-Control': 'no-store' });
  }
  if (!p.startsWith('/assets/') || p.includes('\0')) return sendText(res, 404, MIME['.html'], PAGE_404);
  const file = path.normalize(path.join(cfg.publicDir, p));
  const ext = path.extname(file).toLowerCase();
  if (!file.startsWith(cfg.publicDir + path.sep) || !MIME[ext] || path.basename(file).startsWith('.'))
    return sendText(res, 404, MIME['.html'], PAGE_404);
  fs.readFile(file, (err, buf) => {
    if (err) return sendText(res, 404, MIME['.html'], PAGE_404);
    sendText(res, 200, MIME[ext], req.method === 'HEAD' ? '' : buf, { 'Cache-Control': 'no-cache' });
  });
}

/* ---------- Entrada ---------- */
async function handler(req, res) {
  try {
    securityHeaders(res);
    const url = new URL(req.url, 'http://x');
    const host = String(req.headers.host || '').toLowerCase().replace(/:\d+$/, '');

    if (url.pathname === '/healthz') return send(res, 200, { ok: true });

    // Pergunta do Caddy (on-demand TLS): "posso emitir certificado para este domínio?"
    if (url.pathname === '/internal/tls-allowed') {
      const key = Buffer.from(String(url.searchParams.get('key') || '')), want = Buffer.from(cfg.tlsAskKey);
      if (!cfg.tlsAskKey || key.length !== want.length || !crypto.timingSafeEqual(key, want)) return send(res, 403, { ok: false });
      const d = String(url.searchParams.get('domain') || '').toLowerCase();
      return send(res, cfg.platformHosts.includes(d) || domains.findVerified(d) ? 200 : 404, { ok: true });
    }

    const platform = cfg.platformHosts.includes(host);
    const custom = platform ? null : domains.findVerified(host);
    if (!platform && !custom) return sendText(res, 404, MIME['.html'], PAGE_404);

    if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/webhooks/')) {
      if (url.pathname.startsWith('/webhooks/') && custom) return sendText(res, 404, MIME['.html'], PAGE_404);
      return await handleApi(req, res, url, host, custom);
    }
    if (!['GET', 'HEAD'].includes(req.method)) return sendText(res, 405, 'text/plain', 'Method Not Allowed');
    return serveStatic(req, res, url, custom);
  } catch (e) {
    if (res.headersSent) return res.end();
    if (e instanceof HttpError) return send(res, e.status, { error: e.message, code: e.code || null }, e.status === 413 ? { Connection: 'close' } : {});
    console.error('[erro]', req.method, req.url, e);
    send(res, 500, { error: 'Erro interno. Tente novamente.' });
  }
}

function createServer() { return http.createServer(handler); }

async function boot() {
  await auth.ensureAdmin();
  billing.enforceAll();
  setInterval(() => { try { billing.enforceAll(); auth.purgeSessions(); } catch (e) { console.error('[job]', e); } }, 60_000).unref();
  // pedidos Pix nunca pagos: limpa após 7 dias
  setInterval(() => { try { db.run("DELETE FROM orders WHERE status='pending' AND created_at<?", Date.now() - 7 * 864e5); } catch (_) { /* ignora */ } }, 3600_000).unref();
}

let vercelBoot;
async function vercelHandler(req, res) {
  if (!vercelBoot) {
    vercelBoot = boot().catch(err => { vercelBoot = null; throw err; });
  }
  await vercelBoot;
  return handler(req, res);
}

// Vercel invokes the default export as its HTTP function. Keep the named
// properties so the local server and the flow runner can keep destructuring.
module.exports = Object.assign(vercelHandler, { default: vercelHandler, createServer, boot, handler });

if (require.main === module) {
  boot().then(() => createServer().listen(cfg.port, () => console.log(`Saturn Store no ar: http://localhost:${cfg.port}  (${cfg.prod ? 'produção' : 'desenvolvimento'}, pagamentos: ${require('./payments').provider.name})`)));
}
