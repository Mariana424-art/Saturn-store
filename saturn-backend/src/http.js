'use strict';
const cfg = require('./config');

class HttpError extends Error {
  constructor(status, message, code) { super(message); this.status = status; this.code = code; }
}

const MIME = {
  '.webmanifest': 'application/manifest+json',
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8',
};

const CSP = [
  "default-src 'self'",
  "script-src 'self' https://cdn.jsdelivr.net https://connect.facebook.net https://analytics.tiktok.com https://www.googletagmanager.com",
  "script-src-attr 'unsafe-inline'",          // o front usa onclick="..." nos templates
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src https://fonts.gstatic.com",
  "img-src 'self' data: blob: https://www.facebook.com https://analytics.tiktok.com https://www.google.com https://googleads.g.doubleclick.net https://stats.g.doubleclick.net https://pagead2.googlesyndication.com https://www.googleadservices.com",
  "connect-src 'self' https://www.facebook.com https://connect.facebook.net https://analytics.tiktok.com https://business-api.tiktok.com https://www.google.com https://www.googletagmanager.com https://googleads.g.doubleclick.net https://stats.g.doubleclick.net https://pagead2.googlesyndication.com https://www.googleadservices.com",
  "frame-ancestors 'none'",                   // ninguém consegue embutir/espelhar a loja em iframe
  "base-uri 'none'", "form-action 'self'", "object-src 'none'",
].join('; ');

function securityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Content-Security-Policy', CSP);
  if (cfg.prod) res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
}

function readRaw(req, limit = 1_000_000) {
  return new Promise((ok, no) => {
    let n = 0, over = false; const chunks = [];
    req.on('data', d => { if (over) return; n += d.length; if (n > limit) { over = true; no(new HttpError(413, 'Requisição grande demais.')); return; } chunks.push(d); });
    req.on('end', () => { if (!over) ok(Buffer.concat(chunks)); });
    req.on('error', no);
  });
}

function send(res, status, data, headers = {}) {
  const body = JSON.stringify(data === undefined ? null : data);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  res.end(body);
}
function sendText(res, status, type, body, headers = {}) {
  res.writeHead(status, { 'Content-Type': type, ...headers });
  res.end(body);
}

function parseCookies(h) {
  const out = {};
  String(h || '').split(';').forEach(p => {
    const i = p.indexOf('=');
    if (i > 0) { try { out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim()); } catch (_) { /* ignora cookie malformado */ } }
  });
  return out;
}
function setCookie(res, name, value, { maxAgeSec } = {}) {
  const parts = [`${name}=${encodeURIComponent(value)}`, 'Path=/', 'HttpOnly', 'SameSite=Lax'];
  if (cfg.prod) parts.push('Secure');
  if (maxAgeSec !== undefined) parts.push(`Max-Age=${maxAgeSec}`);
  const prev = res.getHeader('Set-Cookie');
  res.setHeader('Set-Cookie', prev ? [].concat(prev, parts.join('; ')) : parts.join('; '));
}

const buckets = new Map();
function rateLimit(key, max, windowMs) {
  const now = Date.now(); let b = buckets.get(key);
  if (!b || b.reset < now) { b = { n: 0, reset: now + windowMs }; buckets.set(key, b); }
  if (++b.n > max) throw new HttpError(429, 'Muitas tentativas. Aguarde um pouco e tente de novo.', 'rate_limited');
}
setInterval(() => { const now = Date.now(); for (const [k, b] of buckets) if (b.reset < now) buckets.delete(k); }, 60_000).unref();

function clientIp(req) {
  if (cfg.trustProxy) {
    const x = String(req.headers['x-forwarded-for'] || '').split(',').map(s => s.trim()).filter(Boolean);
    if (x.length) return x[x.length - 1];
  }
  return req.socket.remoteAddress || '';
}

class Router {
  constructor() { this.routes = []; }
  add(method, pattern, handler, opts = {}) {
    const keys = [];
    const re = new RegExp('^' + pattern.replace(/:([a-zA-Z]+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '/?$');
    this.routes.push({ method, re, keys, handler, opts });
  }
  match(method, path) {
    for (const r of this.routes) {
      if (r.method !== method) continue;
      const m = r.re.exec(path); if (!m) continue;
      const params = {};
      try { r.keys.forEach((k, i) => { params[k] = decodeURIComponent(m[i + 1]); }); } catch (_) { return null; }
      return { route: r, params };
    }
    return null;
  }
}

// validadores
const v = {
  str(x, max, { min = 0, field = 'campo' } = {}) {
    const s = String(x == null ? '' : x).trim();
    if (s.length < min || s.length > max) throw new HttpError(400, `Valor inválido em ${field}.`);
    return s;
  },
  int(x, min, max, field = 'campo') {
    const n = Number(x);
    if (!Number.isInteger(n) || n < min || n > max) throw new HttpError(400, `Valor inválido em ${field}.`);
    return n;
  },
  cents(x, field = 'valor') {
    const n = Math.round(Number(x) * 100);
    if (!Number.isFinite(n) || n < 1 || n > 100_000_000) throw new HttpError(400, `Valor inválido em ${field}.`);
    return n;
  },
  image(x, maxLen, field = 'imagem') {
    if (x == null || x === '') return null;
    if (typeof x !== 'string' || x.length > maxLen || !/^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(x))
      throw new HttpError(400, `Imagem inválida em ${field}.`);
    return x;
  },
  email(x) {
    const s = String(x || '').trim().toLowerCase();
    if (s.length > 160 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) throw new HttpError(400, 'E-mail inválido.');
    return s;
  },
};

module.exports = { HttpError, MIME, securityHeaders, readRaw, send, sendText, parseCookies, setCookie, rateLimit, clientIp, Router, v };
