'use strict';
/**
 * Canal em tempo real via Server-Sent Events (SSE).
 * Notifica instantaneamente as telas de faturamento ao vivo quando uma venda é aprovada,
 * estornada/cancelada ou simulada, sem depender de bibliotecas externas.
 */
const clients = new Set();

function subscribe(req, res, { sellerId, role, isSim }) {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-store, no-transform',
    'Connection': 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.write('retry: 3000\n\n');

  const client = { res, sellerId, role, isSim };
  clients.add(client);

  const ping = setInterval(() => {
    if (!res.writableEnded) res.write(': ping\n\n');
  }, 25_000);
  if (ping.unref) ping.unref();

  const cleanup = () => {
    clearInterval(ping);
    clients.delete(client);
  };
  req.on('close', cleanup);
  req.on('error', cleanup);
}

function notify({ ownerId = null, storeId = null, demo = false, type = 'revenue_update', amountCents = 0 } = {}) {
  if (!clients.size) return;
  const payload = `event: revenue\ndata: ${JSON.stringify({ type, storeId, demo: !!demo, amountCents, at: Date.now() })}\n\n`;
  for (const c of clients) {
    if (c.res.writableEnded) { clients.delete(c); continue; }
    // Admin vê tudo (real ou demo); seller só vê eventos das próprias lojas (e demo só se for conta sim).
    const match = c.role === 'admin' || (ownerId && c.sellerId === ownerId && (!demo || c.isSim));
    if (match) {
      try { c.res.write(payload); } catch (_) { clients.delete(c); }
    }
  }
}

module.exports = { subscribe, notify };
