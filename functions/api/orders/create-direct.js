import { z } from 'zod';
import { generateSecureOrderId } from '../../../src/utils/security.js';
import {
  checkoutFormSchema,
  storedCartSchema,
} from '../../../src/utils/validation.js';
import { calculateAuthoritativeOrder } from '../../../shared/pricing.js';
import {
  checkIpRateLimit,
  jsonResponse,
  readJsonBody,
} from '../../_lib/http.js';
import {
  claimOrderEmailDispatch,
  createOrderRecord,
} from '../../_lib/ordersDb.js';
import { sendOrderEmails } from '../../_lib/email.js';
import { listProducts } from '../../_lib/cmsDb.js';

const directOrderRateLimitMap = new Map();

const createDirectBodySchema = z.object({
  items: storedCartSchema.min(1, 'Tu carrito está vacío.'),
  customer: checkoutFormSchema,
  shippingMethod: z.enum(['standard', 'express']),
  couponCode: z.string().max(24).nullable().optional(),
  method: z.enum(['spei', 'whatsapp']),
});

export async function onRequest({ request, env = {} }) {
  if (request.method !== 'POST') {
    return jsonResponse({ error: 'Método no permitido' }, 405, {
      Allow: 'POST',
    });
  }

  const rateCheck = checkIpRateLimit(request, directOrderRateLimitMap, {
    maxAttempts: 8,
    windowMs: 60_000,
  });
  if (!rateCheck.allowed) {
    return jsonResponse(
      {
        error:
          'Demasiados intentos de pedido. Por favor espera unos segundos.',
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

  const parsed = createDirectBodySchema.safeParse(rawBody);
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

  const orderId = generateSecureOrderId();
  const orderRecord = {
    id: orderId,
    status: 'pending',
    paymentMethod: parsed.data.method,
    paymentProvider: 'direct',
    currency: calculated.currency,
    subtotal: calculated.subtotal,
    discount: calculated.discount,
    shippingCost: calculated.shippingCost,
    total: calculated.total,
    shippingMethod: calculated.shippingMethod,
    couponCode: calculated.appliedCoupon?.code || null,
    customer: parsed.data.customer,
    items: calculated.items,
  };

  const dbResult = await createOrderRecord(env.DB, orderRecord).catch(() => ({
    persisted: false,
  }));

  let emailResult = { skipped: true, customerSent: false, merchantSent: false };
  const canDispatch = await claimOrderEmailDispatch(env.DB, orderId).catch(
    () => true
  );
  if (canDispatch) {
    emailResult = await sendOrderEmails({ env, order: orderRecord });
  }

  return jsonResponse({
    orderId,
    status: 'pending',
    persisted: Boolean(dbResult?.persisted),
    emailsSent: Boolean(emailResult.customerSent || emailResult.merchantSent),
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
