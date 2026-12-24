import { z } from 'zod';
import {
  generateSecureOrderId,
  isAllowedMercadoPagoUrl,
} from '../../../src/utils/security.js';
import {
  checkoutFormSchema,
  storedCartSchema,
} from '../../../src/utils/validation.js';
import { calculateAuthoritativeOrder } from '../../../shared/pricing.js';
import {
  checkIpRateLimit,
  isPublicHttpsUrl,
  jsonResponse,
  readJsonBody,
  resolveAppBaseUrl,
} from '../../_lib/http.js';
import { createOrderRecord } from '../../_lib/ordersDb.js';
import { listProducts } from '../../_lib/cmsDb.js';

const preferenceRateLimitMap = new Map();

const createPreferenceBodySchema = z.object({
  items: storedCartSchema.min(1, 'Tu carrito está vacío.'),
  customer: checkoutFormSchema,
  shippingMethod: z.enum(['standard', 'express']),
  couponCode: z.string().max(24).nullable().optional(),
});

export async function onRequest({ request, env = {} }) {
  if (request.method !== 'POST') {
    return jsonResponse({ error: 'Método no permitido' }, 405, {
      Allow: 'POST',
    });
  }

  const rateCheck = checkIpRateLimit(request, preferenceRateLimitMap, {
    maxAttempts: 10,
    windowMs: 60_000,
  });
  if (!rateCheck.allowed) {
    return jsonResponse(
      {
        error:
          'Demasiadas solicitudes de pago. Intenta nuevamente en unos segundos.',
      },
      429
    );
  }

  let rawBody;
  try {
    rawBody = await readJsonBody(request);
  } catch (err) {
    if (err?.message === 'PAYLOAD_TOO_LARGE') {
      return jsonResponse({ error: 'Solicitud demasiado grande.' }, 413);
    }
    return jsonResponse({ error: 'Cuerpo JSON inválido.' }, 400);
  }

  const parsed = createPreferenceBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return jsonResponse(
      { error: parsed.error.issues[0]?.message || 'Datos de pedido inválidos.' },
      400
    );
  }

  let calculated;
  try {
    const catalogProducts = await listProducts(env.DB, {
      includeInactive: false,
    }).catch(() => undefined);

    calculated = calculateAuthoritativeOrder({
      items: parsed.data.items,
      shippingMethod: parsed.data.shippingMethod,
      couponCode: parsed.data.couponCode ?? null,
      catalogProducts,
    });
  } catch (err) {
    return jsonResponse(
      {
        error:
          err?.message || 'No fue posible validar los productos del carrito.',
      },
      400
    );
  }

  const accessToken =
    typeof env.MERCADOPAGO_ACCESS_TOKEN === 'string'
      ? env.MERCADOPAGO_ACCESS_TOKEN.trim()
      : '';

  if (!accessToken) {
    return jsonResponse(
      {
        error:
          'Pasarela Mercado Pago no configurada en el servidor (falta MERCADOPAGO_ACCESS_TOKEN).',
      },
      503
    );
  }

  const orderId = generateSecureOrderId();
  const appUrl = resolveAppBaseUrl(request, env);
  const { customer } = parsed.data;
  const phoneDigits = customer.phone.replace(/\D/g, '');
  const usePublicCallbacks = isPublicHttpsUrl(appUrl);

  const preferenceBody = {
    items: calculated.mpItems,
    ...(calculated.shippingCost > 0
      ? { shipments: { cost: calculated.shippingCost, mode: 'not_specified' } }
      : {}),
    external_reference: orderId,
    payer: {
      name: customer.firstName,
      surname: customer.lastName,
      email: customer.email,
      phone: { number: phoneDigits },
      address: {
        street_name: customer.street,
        street_number: customer.extNumber,
        zip_code: customer.postalCode,
      },
    },
    back_urls: {
      success: `${appUrl}/orden-confirmada?source=mp`,
      pending: `${appUrl}/orden-confirmada?source=mp`,
      failure: `${appUrl}/checkout?payment_status=failure`,
    },
    ...(usePublicCallbacks
      ? {
          auto_return: 'approved',
          notification_url: `${appUrl}/api/webhooks/mercadopago`,
        }
      : {}),
    statement_descriptor: 'CASA VERUM',
    binary_mode: false,
    metadata: {
      order_id: orderId,
      shipping_method: calculated.shippingMethod,
      coupon: calculated.appliedCoupon?.code || null,
    },
  };

  let mpResponse;
  try {
    mpResponse = await fetch(
      'https://api.mercadopago.com/checkout/preferences',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
          'X-Idempotency-Key': orderId,
        },
        body: JSON.stringify(preferenceBody),
        signal: AbortSignal.timeout(10_000),
      }
    );
  } catch {
    return jsonResponse(
      { error: 'Error de conexión con Mercado Pago. Intenta nuevamente.' },
      502
    );
  }

  const mpData = await mpResponse.json().catch(() => null);
  if (!mpResponse.ok || !mpData) {
    return jsonResponse(
      { error: 'Mercado Pago rechazó la creación de la sesión de pago.' },
      502
    );
  }

  const useSandbox = env.MERCADOPAGO_USE_SANDBOX === 'true';
  const checkoutUrl = useSandbox
    ? mpData.sandbox_init_point || mpData.init_point
    : mpData.init_point;

  if (!isAllowedMercadoPagoUrl(checkoutUrl)) {
    return jsonResponse(
      { error: 'Respuesta de redirección inválida desde Mercado Pago.' },
      502
    );
  }

  const dbResult = await createOrderRecord(env.DB, {
    id: orderId,
    status: 'pending_payment',
    paymentMethod: 'mercadopago',
    paymentProvider: 'mercadopago',
    mpPreferenceId: mpData.id,
    currency: calculated.currency,
    subtotal: calculated.subtotal,
    discount: calculated.discount,
    shippingCost: calculated.shippingCost,
    total: calculated.total,
    shippingMethod: calculated.shippingMethod,
    couponCode: calculated.appliedCoupon?.code || null,
    customer,
    items: calculated.items,
  }).catch(() => ({ persisted: false }));

  return jsonResponse({
    orderId,
    preferenceId: mpData.id,
    checkoutUrl,
    sandbox: useSandbox,
    persisted: Boolean(dbResult?.persisted),
    summary: {
      items: calculated.items,
      subtotal: calculated.subtotal,
      discount: calculated.discount,
      shippingCost: calculated.shippingCost,
      shippingMethod: calculated.shippingMethod,
      total: calculated.total,
      coupon: calculated.appliedCoupon?.code || null,
      currency: calculated.currency,
    },
  });
}
