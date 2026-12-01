'use strict';
// Faturamento por período (fuso de Brasília, sem horário de verão). Pedidos de demonstração (demo=1)
// nunca se misturam com os reais: cada consulta escolhe um ou outro.
const db = require('./db');
const { HttpError } = require('./http');

const TZ = -3 * 3600e3;
const DAY_MS = 864e5;
const PERIODS = {
  today: 'do dia',
  yesterday: 'de ontem',
  '7d': 'dos últimos 7 dias',
  '30d': 'dos últimos 30 dias',
  '90d': 'dos últimos 90 dias',
  month: 'deste mês',
  year: 'deste ano',
  custom: 'do período',
  all: 'total',
};

function startOfDayBr(ms) {
  return Math.floor((ms + TZ) / DAY_MS) * DAY_MS - TZ;
}

function parseYmdBr(str) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(str || '').trim());
  if (!m) return null;
  const y = Number(m[1]), mo = Number(m[2]) - 1, d = Number(m[3]);
  const utc = Date.UTC(y, mo, d);
  const dt = new Date(utc);
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo || dt.getUTCDate() !== d) return null;
  return utc - TZ;
}

function bounds(period, { from: customFrom, to: customTo, now = Date.now() } = {}) {
  if (!(period in PERIODS)) throw new HttpError(400, 'Período inválido.');
  const today0 = startOfDayBr(now);
  if (period === 'all') return { from: 0, to: now + 1, prevFrom: null, prevTo: null };
  if (period === 'today') {
    const elapsed = Math.max(1, now - today0);
    return { from: today0, to: now + 1, prevFrom: today0 - DAY_MS, prevTo: today0 - DAY_MS + elapsed };
  }
  if (period === 'yesterday') {
    return { from: today0 - DAY_MS, to: today0, prevFrom: today0 - 2 * DAY_MS, prevTo: today0 - DAY_MS };
  }
  if (period === '7d' || period === '30d' || period === '90d') {
    const days = period === '7d' ? 7 : period === '30d' ? 30 : 90;
    const from = today0 - (days - 1) * DAY_MS;
    const span = now - from;
    return { from, to: now + 1, prevFrom: from - span, prevTo: from };
  }
  if (period === 'year') {
    const current = new Date(now + TZ);
    const year = current.getUTCFullYear();
    const from = Date.UTC(year, 0, 1) - TZ;
    const prevFrom = Date.UTC(year - 1, 0, 1) - TZ;
    return { from, to: now + 1, prevFrom, prevTo: Math.min(from, prevFrom + Math.max(1, now - from)) };
  }
  if (period === 'month') {
    const brNow = new Date(now + TZ);
    const month0 = Date.UTC(brNow.getUTCFullYear(), brNow.getUTCMonth(), 1) - TZ;
    const prevMonth0 = Date.UTC(brNow.getUTCFullYear(), brNow.getUTCMonth() - 1, 1) - TZ;
    const span = Math.max(1, now - month0);
    return { from: month0, to: now + 1, prevFrom: prevMonth0, prevTo: Math.min(month0, prevMonth0 + span) };
  }
  // custom
  const f = parseYmdBr(customFrom);
  const t = parseYmdBr(customTo);
  if (f === null || t === null || f > t) throw new HttpError(400, 'Datas inválidas para período personalizado.');
  const to = t + DAY_MS;
  const span = to - f;
  return { from: f, to, prevFrom: f - span, prevTo: f };
}

function since(period) {
  return bounds(period).from;
}

/** storeIds: array de ids, ou null para todas as lojas. */
function summary({ storeIds, demo, period = 'today', from: customFrom, to: customTo, withSeries = false }) {
  const b = bounds(period, { from: customFrom, to: customTo });
  const both = demo === 'both';   // conta de demonstração: real + simulado juntos
  const dq = both ? '' : ' AND demo=?';
  const da = both ? [] : [demo ? 1 : 0];
  let sq = '', sa = [];
  if (storeIds) {
    if (!storeIds.length) return empty(period, withSeries);
    sq = ` AND store_id IN (${storeIds.map(() => '?').join(',')})`;
    sa = storeIds;
  }
  const where = `status='approved' AND approved_at>=? AND approved_at<?${dq}${sq}`;
  const t = db.get(`SELECT COUNT(*) n, COALESCE(SUM(total_cents),0) cents FROM orders WHERE ${where}`, b.from, b.to, ...da, ...sa);
  const last = db.get(`SELECT total_cents, approved_at FROM orders WHERE ${where} ORDER BY approved_at DESC LIMIT 1`, b.from, b.to, ...da, ...sa);
  let deltaPct = null, prevRevenue = null;
  if (b.prevFrom !== null) {
    const p = db.get(`SELECT COALESCE(SUM(total_cents),0) cents FROM orders WHERE ${where}`, b.prevFrom, b.prevTo, ...da, ...sa);
    prevRevenue = p.cents / 100;
    if (p.cents > 0) deltaPct = Math.round(((t.cents - p.cents) / p.cents) * 1000) / 10;
  }
  let series;
  if (withSeries) {
    const now = Date.now();
    const sFrom = period === 'all' ? Math.max(b.from, now - 29 * DAY_MS) : b.from;
    const sTo = Math.max(sFrom + 3600e3, Math.min(b.to, now + 1));
    const buckets = (period === 'today' || period === 'yesterday') ? 12 : Math.min(24, Math.max(7, Math.ceil((sTo - sFrom) / DAY_MS)));
    const step = Math.max(1, (sTo - sFrom) / buckets);
    series = Array.from({ length: buckets }, (_, i) => ({ t: Math.round(sFrom + i * step), v: 0 }));
    const rows = db.all(`SELECT approved_at t, total_cents c FROM orders WHERE ${where} ORDER BY approved_at LIMIT 20000`, sFrom, sTo, ...da, ...sa);
    for (const r of rows) {
      const idx = Math.min(buckets - 1, Math.max(0, Math.floor((r.t - sFrom) / step)));
      series[idx].v += r.c / 100;
    }
  }
  return {
    period, label: PERIODS[period], demo: both ? false : !!demo, now: Date.now(),
    revenue: t.cents / 100, sales: t.n, ticket: t.n ? Math.round(t.cents / t.n) / 100 : 0,
    deltaPct, prevRevenue,
    lastAt: last ? last.approved_at : null, lastTotal: last ? last.total_cents / 100 : 0,
    ...(series ? { series } : {}),
  };
}
const empty = (period, withSeries) => ({ period, label: PERIODS[period], demo: false, now: Date.now(), revenue: 0, sales: 0, ticket: 0, deltaPct: null, prevRevenue: null, lastAt: null, lastTotal: 0, ...(withSeries ? { series: [] } : {}) });

/** Painel de faturamento: série temporal, comparação com o período anterior, ranking de lojas e últimas vendas. */
function detail(opts) {
  const base = summary(opts), { storeIds, demo, period } = opts, now = Date.now();
  const dq = demo === 'both' ? '' : ' AND demo=?', da = demo === 'both' ? [] : [demo ? 1 : 0];
  const sq = storeIds ? ` AND store_id IN (${storeIds.map(() => '?').join(',') || "''"})` : '', sa = storeIds || [];
  let from = since(period);
  const rows = db.all(`SELECT approved_at t, total_cents c, store_id s, name n FROM orders WHERE status='approved' AND approved_at>=?${dq}${sq} ORDER BY approved_at LIMIT 20000`, from, ...da, ...sa);
  if (period === 'all') from = Math.floor((Math.max(rows.length ? rows[0].t : now, now - 89 * 864e5) + TZ) / 864e5) * 864e5 - TZ;
  const span = Math.max(1, now - from);
  const step = period === 'today' ? 3600e3 : period === 'year' ? Math.ceil(span / (84 * DAY_MS)) * 7 * DAY_MS : DAY_MS;
  const n = Math.max(1, Math.min(Math.ceil(span / step), 120));
  const series = Array.from({ length: n }, (_, i) => ({ t: from + i * step, v: 0, n: 0 }));
  const names = Object.fromEntries(db.all('SELECT id,name FROM stores').map(s => [s.id, s.name])), by = {};
  for (const r of rows) {
    if (r.t >= from) { const b = series[Math.min(n - 1, Math.floor((r.t - from) / step))]; b.v += r.c / 100; b.n++; }
    const s = by[r.s] || (by[r.s] = { id: r.s, name: names[r.s] || r.s, revenue: 0, sales: 0 }); s.revenue += r.c / 100; s.sales++;
  }
  let deltaPct = null;
  if (period !== 'all') {
    const p = db.get(`SELECT COALESCE(SUM(total_cents),0) c FROM orders WHERE status='approved' AND approved_at>=? AND approved_at<?${dq}${sq}`, from - (now - from), from, ...da, ...sa).c;
    if (p > 0) deltaPct = Math.round(((base.revenue * 100 - p) / p) * 1000) / 10;
  }
  return {
    ...base, deltaPct, step, series,
    byStore: Object.values(by).sort((a, b) => b.revenue - a.revenue),
    recent: rows.slice(-8).reverse().map(r => ({ store: names[r.s] || '', customer: String(r.n || 'Cliente').split(' ')[0], total: r.c / 100, at: r.t })),
  };
}

module.exports = { summary, detail, since, PERIODS };
