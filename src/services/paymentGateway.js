import {
  generateSecureOrderId,
  generateSimulatedOxxoReference,
  generateSimulatedTransactionId,
  isAllowedMercadoPagoUrl,
} from '../utils/security';

const ALLOWED_PROVIDERS = new Set(['simulated', 'mercadopago', 'stripe']);

/**
 * Crea una sesión de Checkout Pro en Cloudflare Pages (/api/checkout/create-preference)
 * o ejecuta una simulación local cuando provider === 'simulated'.
 */
export async function createMercadoPagoCheckout({
  items,
  customer,
  shippingMethod = 'standard',
  couponCode = null,
  provider = 'simulated',
}) {
  if (provider === 'simulated') {
    await new Promise((resolve) => {
      setTimeout(resolve, 750);
    });
    return {
      mode: 'simulated',
      orderId: generateSecureOrderId(),
      transactionId: generateSimulatedTransactionId(),
      preferenceId: null,
      checkoutUrl: null,
    };
  }

  const minimalItems = Array.isArray(items)
    ? items.map((item) => ({ id: item.id, quantity: item.quantity }))
    : [];

  let response;
  try {
    response = await fetch('/api/checkout/create-preference', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        items: minimalItems,
        customer,
        shippingMethod,
        couponCode,
      }),
    });
  } catch {
    throw new Error(
      'No se pudo conectar con el servidor de pagos. Verifica tu conexión o intenta de nuevo.'
    );
  }

  if (response.status === 404) {
    throw new Error(
      'El endpoint /api/checkout/create-preference no está activo en este entorno local. Ejecuta "npx wrangler pages dev dist" o despliega en Cloudflare Pages.'
    );
  }

  const data = await response.json().catch(() => null);

  if (!response.ok || !data) {
    throw new Error(
      data?.error || 'No fue posible iniciar el checkout en Mercado Pago.'
    );
  }

  if (!isAllowedMercadoPagoUrl(data.checkoutUrl)) {
    throw new Error(
      'Se recibió una URL de pago no autorizada desde el servidor.'
    );
  }

  return {
    mode: 'mercadopago',
    orderId: data.orderId,
    preferenceId: data.preferenceId,
    checkoutUrl: data.checkoutUrl,
    sandbox: Boolean(data.sandbox),
    persisted: Boolean(data.persisted),
    summary: data.summary || null,
  };
}

/**
 * Registra un pedido directo (SPEI o WhatsApp Concierge) en D1 y envía correos vía Resend,
 * o simula localmente cuando provider === 'simulated'.
 */
export async function createDirectOrder({
  items,
  customer,
  shippingMethod = 'standard',
  couponCode = null,
  method,
  provider = 'simulated',
}) {
  if (provider === 'simulated') {
    await new Promise((resolve) => {
      setTimeout(resolve, 600);
    });
    return {
      mode: 'simulated',
      orderId: generateSecureOrderId(),
      transactionId: generateSimulatedTransactionId(),
      status: method === 'spei' ? 'pending' : 'approved',
      persisted: false,
      emailsSent: false,
    };
  }

  const minimalItems = Array.isArray(items)
    ? items.map((item) => ({ id: item.id, quantity: item.quantity }))
    : [];

  let response;
  try {
    response = await fetch('/api/orders/create-direct', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        items: minimalItems,
        customer,
        shippingMethod,
        couponCode,
        method,
      }),
    });
  } catch {
    throw new Error(
      'No se pudo conectar con el servidor para registrar tu orden. Intenta nuevamente.'
    );
  }

  if (response.status === 404) {
    throw new Error(
      'El endpoint /api/orders/create-direct no está activo en este entorno local. Ejecuta "npx wrangler pages dev dist" o despliega en Cloudflare Pages.'
    );
  }

  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    throw new Error(
      data?.error || 'No pudimos registrar tu orden en el servidor.'
    );
  }

  return {
    mode: 'direct',
    orderId: data.orderId,
    transactionId: data.orderId,
    status: data.status || 'pending',
    persisted: Boolean(data.persisted),
    emailsSent: Boolean(data.emailsSent),
    summary: data.summary || null,
  };
}

/**
 * Verifica el estado real de un pago de Mercado Pago directamente en el servidor.
 */
export async function verifyMercadoPagoPayment({
  paymentId,
  externalReference,
}) {
  const params = new URLSearchParams({
    payment_id: String(paymentId || ''),
    external_reference: String(externalReference || ''),
  });

  const response = await fetch(
    `/api/checkout/verify-payment?${params.toString()}`,
    {
      method: 'GET',
      headers: {
        Accept: 'application/json',
      },
    }
  );

  const data = await response.json().catch(() => null);

  if (!response.ok || !data) {
    throw new Error(
      data?.error || 'No se pudo verificar el estado de tu pago.'
    );
  }

  return data;
}

/**
 * Procesador de pagos abstraído para entornos sin backend.
 * Nunca acepta PAN completo ni CVV como parámetros de entrada.
 */
export async function processPayment({
  provider = 'simulated',
  method,
  amount,
  currency = 'MXN',
}) {
  const normalizedProvider = ALLOWED_PROVIDERS.has(provider)
    ? provider
    : 'simulated';

  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0) {
    throw new Error('El monto de la transacción es inválido.');
  }

  if (normalizedProvider === 'stripe' && method === 'card') {
    throw new Error(
      'El proveedor "stripe" requiere tokenización oficial en cliente (Stripe Elements) y backend dedicado (PCI-DSS SAQ A).'
    );
  }

  await new Promise((resolve) => {
    setTimeout(resolve, 600);
  });

  const transactionId = generateSimulatedTransactionId();

  return {
    status: method === 'spei' ? 'pending' : 'approved',
    provider: normalizedProvider,
    method,
    amount,
    currency,
    transactionId,
    oxxoReference: method === 'oxxo' ? generateSimulatedOxxoReference() : null,
  };
}
