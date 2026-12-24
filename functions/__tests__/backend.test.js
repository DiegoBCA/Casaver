import { createHmac } from 'node:crypto';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { calculateAuthoritativeOrder } from '../../shared/pricing.js';
import { verifyMercadoPagoSignature } from '../_lib/mpSignature.js';
import { escapeHtml, sendOrderEmails } from '../_lib/email.js';
import {
  claimOrderEmailDispatch,
  createOrderRecord,
  getOrderById,
} from '../_lib/ordersDb.js';
import { onRequest as healthHandler } from '../api/health.js';
import { onRequest as createPreferenceHandler } from '../api/checkout/create-preference.js';
import { onRequest as createDirectHandler } from '../api/orders/create-direct.js';
import { onRequest as verifyPaymentHandler } from '../api/checkout/verify-payment.js';
import { onRequest as webhookHandler } from '../api/webhooks/mercadopago.js';

function makeSignedHeaders({ dataId, requestId, tsSec, secret }) {
  const manifest = `id:${String(dataId).toLowerCase()};request-id:${requestId};ts:${tsSec};`;
  const v1 = createHmac('sha256', secret).update(manifest).digest('hex');
  return {
    'x-signature': `ts=${tsSec},v1=${v1}`,
    'x-request-id': requestId,
  };
}

function createMockD1() {
  const rows = new Map();

  return {
    rows,
    prepare(sql) {
      return {
        bind(...args) {
          return {
            async run() {
              if (sql.startsWith('INSERT INTO orders')) {
                const [
                  id,
                  status,
                  payment_method,
                  payment_provider,
                  mp_preference_id,
                  mp_payment_id,
                  mp_payment_method_id,
                  currency,
                  subtotal_cents,
                  discount_cents,
                  shipping_cents,
                  total_cents,
                  shipping_method,
                  coupon_code,
                  customer_name,
                  customer_email,
                  customer_phone,
                  shipping_address_json,
                  items_json,
                  created_at,
                  updated_at,
                ] = args;
                rows.set(id, {
                  id,
                  status,
                  payment_method,
                  payment_provider,
                  mp_preference_id,
                  mp_payment_id,
                  mp_payment_method_id,
                  currency,
                  subtotal_cents,
                  discount_cents,
                  shipping_cents,
                  total_cents,
                  shipping_method,
                  coupon_code,
                  customer_name,
                  customer_email,
                  customer_phone,
                  shipping_address_json,
                  items_json,
                  customer_email_sent: 0,
                  merchant_email_sent: 0,
                  created_at,
                  updated_at,
                });
                return { meta: { changes: 1 } };
              }

              if (sql.includes('SET status = ?')) {
                const [
                  status,
                  mp_payment_id,
                  mp_payment_method_id,
                  updated_at,
                  id,
                ] = args;
                const existing = rows.get(id);
                if (!existing) return { meta: { changes: 0 } };
                rows.set(id, {
                  ...existing,
                  status,
                  mp_payment_id: mp_payment_id ?? existing.mp_payment_id,
                  mp_payment_method_id:
                    mp_payment_method_id ?? existing.mp_payment_method_id,
                  updated_at,
                });
                return { meta: { changes: 1 } };
              }

              if (sql.includes('customer_email_sent = 1')) {
                const [updated_at, id] = args;
                const existing = rows.get(id);
                if (!existing || existing.customer_email_sent !== 0) {
                  return { meta: { changes: 0 } };
                }
                rows.set(id, {
                  ...existing,
                  customer_email_sent: 1,
                  merchant_email_sent: 1,
                  updated_at,
                });
                return { meta: { changes: 1 } };
              }

              return { meta: { changes: 0 } };
            },
            async first() {
              if (sql.includes('FROM orders WHERE id = ?')) {
                return rows.get(args[0]) || null;
              }
              return null;
            },
          };
        },
      };
    },
  };
}

const VALID_CUSTOMER = {
  email: 'cliente@casaverum.mx',
  firstName: 'María',
  lastName: 'García',
  phone: '55 1234 5678',
  street: 'Av. Reforma',
  extNumber: '123',
  colonia: 'Roma Norte',
  postalCode: '06700',
  city: 'Cuauhtémoc',
  state: 'Ciudad de México',
};

describe('shared/pricing.js — calculateAuthoritativeOrder', () => {
  it('recalcula precios desde el catálogo autoritativo e ignora precios manipulados', () => {
    const order = calculateAuthoritativeOrder({
      items: [
        { id: 'jabon-avena-maderas', quantity: 2, price: 1 },
        { id: 'esencia-despertar', quantity: 1 },
      ],
      shippingMethod: 'standard',
      couponCode: null,
    });

    expect(order.subtotal).toBe(640);
    expect(order.discount).toBe(0);
    expect(order.shippingCost).toBe(150);
    expect(order.total).toBe(790);
    expect(order.mpItems).toHaveLength(2);
  });

  it('aplica cupones porcentuales y fijos manteniendo exactitud al centavo y unit_price > 0', () => {
    const ritualOrder = calculateAuthoritativeOrder({
      items: [{ id: 'jabon-carbon-activado', quantity: 3 }],
      shippingMethod: 'standard',
      couponCode: 'ritual',
    });

    expect(ritualOrder.subtotal).toBe(570);
    expect(ritualOrder.discount).toBe(86);
    const ritualCentsSum = ritualOrder.mpItems.reduce(
      (sum, item) => sum + Math.round(item.unit_price * 100) * item.quantity,
      0
    );
    expect(ritualCentsSum).toBe((570 - 86) * 100);
    for (const mpItem of ritualOrder.mpItems) {
      expect(mpItem.unit_price).toBeGreaterThan(0);
    }

    const freeShippingOrder = calculateAuthoritativeOrder({
      items: [{ id: 'kit-fuego', quantity: 3 }],
      shippingMethod: 'standard',
      couponCode: 'CASAVER10',
    });
    expect(freeShippingOrder.shippingCost).toBe(0);
    expect(freeShippingOrder.total).toBe(1566);
  });

  it('rechaza productos inexistentes', () => {
    expect(() =>
      calculateAuthoritativeOrder({
        items: [{ id: 'no-existe', quantity: 1 }],
        shippingMethod: 'standard',
      })
    ).toThrow(/inexistente/i);
  });
});

describe('functions/_lib/mpSignature.js — Web Crypto HMAC-SHA256', () => {
  const secret = 'cf-webhook-secret-xyz';

  it('valida firma correcta y rechaza firma alterada, expirada o faltante', async () => {
    const nowSec = 1_700_000_000;
    const valid = makeSignedHeaders({
      dataId: '987654321',
      requestId: 'req-123',
      tsSec: nowSec - 15,
      secret,
    });

    expect(
      (
        await verifyMercadoPagoSignature({
          xSignature: valid['x-signature'],
          xRequestId: valid['x-request-id'],
          dataId: '987654321',
          secret,
          nowSec,
        })
      ).valid
    ).toBe(true);

    const tampered = `${valid['x-signature'].slice(0, -4)}ffff`;
    expect(
      (
        await verifyMercadoPagoSignature({
          xSignature: tampered,
          xRequestId: valid['x-request-id'],
          dataId: '987654321',
          secret,
          nowSec,
        })
      ).valid
    ).toBe(false);

    const expired = makeSignedHeaders({
      dataId: '987654321',
      requestId: 'req-123',
      tsSec: nowSec - 600,
      secret,
    });
    expect(
      (
        await verifyMercadoPagoSignature({
          xSignature: expired['x-signature'],
          xRequestId: expired['x-request-id'],
          dataId: '987654321',
          secret,
          nowSec,
        })
      ).valid
    ).toBe(false);

    expect(
      (
        await verifyMercadoPagoSignature({
          xSignature: null,
          xRequestId: 'req-123',
          dataId: '987654321',
          secret,
          nowSec,
        })
      ).valid
    ).toBe(false);
  });
});

describe('functions/_lib/email.js y ordersDb.js', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('escapeHtml neutraliza payloads XSS y sendOrderEmails envía correos vía Resend', async () => {
    expect(escapeHtml('<script>alert("xss")</script>')).toBe(
      '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;'
    );

    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal('fetch', fetchMock);

    const result = await sendOrderEmails({
      env: {
        RESEND_API_KEY: 're_test_key',
        EMAIL_FROM: 'Casa Verum <pedidos@casaverum.com.mx>',
        MERCHANT_NOTIFICATION_EMAIL: 'ventas@casaverum.com.mx',
      },
      order: {
        id: 'CV-2026-ABCD123456',
        status: 'approved',
        paymentMethod: 'mercadopago',
        shippingMethod: 'standard',
        subtotal: 360,
        discount: 0,
        shippingCost: 150,
        total: 510,
        customer: {
          ...VALID_CUSTOMER,
          firstName: '<img src=x onerror=alert(1)>',
        },
        items: [{ id: 'jabon-avena-maderas', name: 'Jabón Avena', price: 180, quantity: 2 }],
      },
    });

    expect(result.customerSent).toBe(true);
    expect(result.merchantSent).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    const firstPayload = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(firstPayload.html).not.toContain('<img src=x');
    expect(firstPayload.html).toContain('&lt;img src=x onerror=alert(1)&gt;');
  });

  it('ordersDb persiste en D1 y claimOrderEmailDispatch evita envíos duplicados', async () => {
    const db = createMockD1();
    await createOrderRecord(db, {
      id: 'CV-2026-ABCD123456',
      status: 'pending_payment',
      paymentMethod: 'mercadopago',
      subtotal: 360,
      discount: 0,
      shippingCost: 150,
      total: 510,
      customer: VALID_CUSTOMER,
      items: [{ id: 'jabon-avena-maderas', name: 'Jabón Avena', price: 180, quantity: 2 }],
    });

    const loaded = await getOrderById(db, 'CV-2026-ABCD123456');
    expect(loaded.total).toBe(510);
    expect(loaded.customer.email).toBe('cliente@casaverum.mx');

    expect(await claimOrderEmailDispatch(db, 'CV-2026-ABCD123456')).toBe(true);
    expect(await claimOrderEmailDispatch(db, 'CV-2026-ABCD123456')).toBe(false);
  });
});

describe('Cloudflare Pages Functions (/functions/api/*)', () => {
  let db;
  let baseEnv;

  beforeEach(() => {
    db = createMockD1();
    baseEnv = {
      DB: db,
      MERCADOPAGO_ACCESS_TOKEN: 'TEST-ACCESS-TOKEN',
      MERCADOPAGO_USE_SANDBOX: 'true',
      MERCADOPAGO_WEBHOOK_SECRET: 'webhook-secret-123',
      APP_BASE_URL: 'https://casaverum.com.mx',
      RESEND_API_KEY: 're_test_key',
      EMAIL_FROM: 'Casa Verum <pedidos@casaverum.com.mx>',
      MERCHANT_NOTIFICATION_EMAIL: 'contacto@casaverum.com.mx',
    };
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('health reporta estado y bindings configurados', async () => {
    const res = await healthHandler({
      request: new Request('https://casaverum.com.mx/api/health', { method: 'GET' }),
      env: baseEnv,
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({
      ok: true,
      runtime: 'cloudflare-pages',
      mode: 'mercadopago',
      dbConfigured: true,
      emailConfigured: true,
      currency: 'MXN',
    });
  });

  it('create-preference guarda orden en D1 con precios autoritativos y retorna URL de Mercado Pago', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        id: 'pref-cf-01',
        init_point: 'https://www.mercadopago.com.mx/checkout/v1/redirect?pref_id=pref-cf-01',
        sandbox_init_point:
          'https://sandbox.mercadopago.com.mx/checkout/v1/redirect?pref_id=pref-cf-01',
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const res = await createPreferenceHandler({
      request: new Request('https://casaverum.com.mx/api/checkout/create-preference', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'cf-connecting-ip': '198.51.100.1' },
        body: JSON.stringify({
          items: [{ id: 'jabon-avena-maderas', quantity: 2, price: 1 }],
          shippingMethod: 'standard',
          couponCode: 'CASAVER10',
          customer: VALID_CUSTOMER,
        }),
      }),
      env: baseEnv,
    });

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.persisted).toBe(true);
    expect(body.summary.total).toBe(474);
    expect(body.checkoutUrl).toBe(
      'https://sandbox.mercadopago.com.mx/checkout/v1/redirect?pref_id=pref-cf-01'
    );
    expect(db.rows.has(body.orderId)).toBe(true);
  });

  it('create-direct persiste orden SPEI en D1 y envía correos', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal('fetch', fetchMock);

    const res = await createDirectHandler({
      request: new Request('https://casaverum.com.mx/api/orders/create-direct', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'cf-connecting-ip': '198.51.100.2' },
        body: JSON.stringify({
          items: [{ id: 'kit-agua', quantity: 1 }],
          shippingMethod: 'standard',
          couponCode: null,
          method: 'spei',
          customer: VALID_CUSTOMER,
        }),
      }),
      env: baseEnv,
    });

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.persisted).toBe(true);
    expect(body.emailsSent).toBe(true);
    expect(body.summary.total).toBe(730);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('verify-payment rechaza external_reference manipulado (403) y actualiza D1 + envía correo único (200)', async () => {
    const orderId = 'CV-2026-ABCD123456';
    await createOrderRecord(db, {
      id: orderId,
      status: 'pending_payment',
      paymentMethod: 'mercadopago',
      subtotal: 360,
      discount: 0,
      shippingCost: 150,
      total: 510,
      customer: VALID_CUSTOMER,
      items: [{ id: 'jabon-avena-maderas', name: 'Jabón Avena', price: 180, quantity: 2 }],
    });

    const fetchMock = vi.fn(async (url) => {
      if (String(url).includes('api.mercadopago.com')) {
        return {
          ok: true,
          json: async () => ({
            id: 987654321,
            external_reference: orderId,
            status: 'approved',
            status_detail: 'accredited',
            payment_method_id: 'visa',
            payment_type_id: 'credit_card',
            transaction_amount: 510,
            currency_id: 'MXN',
          }),
        };
      }
      return { ok: true };
    });
    vi.stubGlobal('fetch', fetchMock);

    const resMismatch = await verifyPaymentHandler({
      request: new Request(
        'https://casaverum.com.mx/api/checkout/verify-payment?payment_id=987654321&external_reference=CV-2026-ZZZZ999999',
        { method: 'GET', headers: { 'cf-connecting-ip': '198.51.100.3' } }
      ),
      env: baseEnv,
    });
    expect(resMismatch.status).toBe(403);

    const resOk = await verifyPaymentHandler({
      request: new Request(
        `https://casaverum.com.mx/api/checkout/verify-payment?payment_id=987654321&external_reference=${orderId}`,
        { method: 'GET', headers: { 'cf-connecting-ip': '198.51.100.4' } }
      ),
      env: baseEnv,
    });
    expect(resOk.status).toBe(200);
    const updated = await getOrderById(db, orderId);
    expect(updated.status).toBe('approved');
    expect(updated.customerEmailSent).toBe(true);
  });

  it('webhook rechaza firma inválida (401) y procesa pago aprobado una sola vez sin duplicar correos', async () => {
    const orderId = 'CV-2026-WXYZ123456';
    await createOrderRecord(db, {
      id: orderId,
      status: 'pending_payment',
      paymentMethod: 'mercadopago',
      subtotal: 580,
      discount: 0,
      shippingCost: 150,
      total: 730,
      customer: VALID_CUSTOMER,
      items: [{ id: 'kit-fuego', name: 'Kit Fuego', price: 580, quantity: 1 }],
    });

    const badRes = await webhookHandler({
      request: new Request('https://casaverum.com.mx/api/webhooks/mercadopago', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-signature': 'ts=1700000000,v1=deadbeef',
          'x-request-id': 'r1',
        },
        body: JSON.stringify({ type: 'payment', data: { id: '555666777' } }),
      }),
      env: baseEnv,
    });
    expect(badRes.status).toBe(401);

    const fetchMock = vi.fn(async (url) => {
      if (String(url).includes('api.mercadopago.com')) {
        return {
          ok: true,
          json: async () => ({
            id: 555666777,
            external_reference: orderId,
            status: 'approved',
            transaction_amount: 730,
            currency_id: 'MXN',
            payment_method_id: 'oxxo',
          }),
        };
      }
      return { ok: true };
    });
    vi.stubGlobal('fetch', fetchMock);

    const nowSec = Math.floor(Date.now() / 1000);
    const sigHeaders = makeSignedHeaders({
      dataId: '555666777',
      requestId: 'req-wh-1',
      tsSec: nowSec,
      secret: baseEnv.MERCADOPAGO_WEBHOOK_SECRET,
    });

    // Primera llamada al webhook -> consulta MP (1) + 2 correos Resend (2, 3) = 3 calls
    const okRes1 = await webhookHandler({
      request: new Request('https://casaverum.com.mx/api/webhooks/mercadopago', {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...sigHeaders },
        body: JSON.stringify({ type: 'payment', data: { id: '555666777' } }),
      }),
      env: baseEnv,
    });
    expect(okRes1.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(3);

    // Segunda llamada idempotente -> consulta MP (4), pero NO duplica correos
    const okRes2 = await webhookHandler({
      request: new Request('https://casaverum.com.mx/api/webhooks/mercadopago', {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...sigHeaders },
        body: JSON.stringify({ type: 'payment', data: { id: '555666777' } }),
      }),
      env: baseEnv,
    });
    expect(okRes2.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });
});
