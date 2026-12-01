'use strict';
/**
 * Camada de pagamentos. Toda cobrança Pix (pedido de cliente OU taxa do seller) passa por aqui.
 *
 * Contrato de um provider:
 *   createPix({ amountCents, reference, description }) -> { providerRef, pixCode }
 *   parseWebhook(rawBody, headers)                     -> { providerRef, status: 'approved' } | null
 *
 * REGRA DE OURO: um pedido só vira "aprovado" aqui no servidor, depois de um webhook autenticado.
 * O navegador nunca marca pagamento como feito.
 *
 * Para produção: implemente o objeto `gateway` abaixo com o gateway escolhido
 * (Mercado Pago, Asaas, Pagar.me, Efí, Stripe...). No parseWebhook, depois de validar a assinatura,
 * CONSULTE o status do pagamento na API do gateway em vez de confiar no corpo recebido.
 */
const crypto = require('node:crypto');
const cfg = require('./config');

function verifySignature(raw, sig) {
  if (!cfg.webhookSecret || !sig) return false;
  const exp = Buffer.from(crypto.createHmac('sha256', cfg.webhookSecret).update(raw).digest('hex'));
  const got = Buffer.from(String(sig));
  return exp.length === got.length && crypto.timingSafeEqual(exp, got);
}

const mock = {
  name: 'mock',
  configured: true,
  async createPix({ amountCents }) {
    const providerRef = 'mock_' + crypto.randomBytes(8).toString('hex');
    const pixCode = `00020126MOCK${providerRef.toUpperCase()}5406${(amountCents / 100).toFixed(2)}5802BR5913SATURN STORE6304TEST`;
    return { providerRef, pixCode };
  },
  parseWebhook(raw, headers) {
    if (!verifySignature(raw, headers['x-saturn-signature'])) return null;
    try {
      const b = JSON.parse(raw);
      if (!b || !b.providerRef) return null;
      if (b.event === 'payment.approved') return { providerRef: String(b.providerRef), status: 'approved' };
      if (b.event === 'payment.refunded') return { providerRef: String(b.providerRef), status: 'refunded' };
      if (b.event === 'payment.cancelled') return { providerRef: String(b.providerRef), status: 'cancelled' };
      return null;
    } catch (_) { return null; }
  },
};

const gateway = {
  name: 'gateway',
  configured: false,
  async createPix() { throw new Error('Gateway de pagamento não configurado. Implemente src/payments.js (objeto "gateway").'); },
  parseWebhook() { return null; },
};

const provider = cfg.paymentProvider === 'mock' ? mock : gateway;
module.exports = { provider, isMock: provider.name === 'mock', canCreatePix: !!provider.configured, verifySignature };
