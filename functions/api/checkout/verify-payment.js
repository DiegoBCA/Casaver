import { checkIpRateLimit, jsonResponse } from '../../_lib/http.js';
import {
  claimOrderEmailDispatch,
  getOrderById,
  updateOrderPaymentStatus,
} from '../../_lib/ordersDb.js';
import { sendOrderEmails } from '../../_lib/email.js';

const verifyRateLimitMap = new Map();
const PAYMENT_ID_RE = /^\d{5,20}$/;
const ORDER_REF_RE = /^CV-\d{4}-[0-9A-HJKMNP-TV-Z]{10}$/;

export async function onRequest({ request, env = {} }) {
  if (request.method !== 'GET') {
    return jsonResponse({ error: 'Método no permitido' }, 405, {
      Allow: 'GET',
    });
  }

  const rateCheck = checkIpRateLimit(request, verifyRateLimitMap, {
    maxAttempts: 20,
    windowMs: 60_000,
  });
  if (!rateCheck.allowed) {
    return jsonResponse(
      { error: 'Demasiadas consultas de verificación. Espera unos segundos.' },
      429
    );
  }

  const url = new URL(request.url);
  const rawPaymentId = String(url.searchParams.get('payment_id') || '').trim();
  const rawExternalRef = String(
    url.searchParams.get('external_reference') || ''
  ).trim();

  if (!PAYMENT_ID_RE.test(rawPaymentId) || !ORDER_REF_RE.test(rawExternalRef)) {
    return jsonResponse(
      { error: 'Parámetros de verificación de pago inválidos.' },
      400
    );
  }

  const accessToken =
    typeof env.MERCADOPAGO_ACCESS_TOKEN === 'string'
      ? env.MERCADOPAGO_ACCESS_TOKEN.trim()
      : '';

  if (!accessToken) {
    return jsonResponse(
      { error: 'Pasarela Mercado Pago no configurada en el servidor.' },
      503
    );
  }

  let mpResponse;
  try {
    mpResponse = await fetch(
      `https://api.mercadopago.com/v1/payments/${rawPaymentId}`,
      {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
        signal: AbortSignal.timeout(10_000),
      }
    );
  } catch {
    return jsonResponse(
      { error: 'No se pudo consultar el estado del pago con Mercado Pago.' },
      502
    );
  }

  const payment = await mpResponse.json().catch(() => null);
  if (!mpResponse.ok || !payment) {
    return jsonResponse(
      { error: 'No fue posible verificar el pago en Mercado Pago.' },
      502
    );
  }

  if (payment.external_reference !== rawExternalRef) {
    return jsonResponse(
      { error: 'La referencia del pago no coincide con tu orden.' },
      403
    );
  }

  const normalizedStatus = payment.status || 'pending';
  const paymentIdStr = String(payment.id);
  const paymentMethodId = payment.payment_method_id || null;

  await updateOrderPaymentStatus(env.DB, {
    orderId: rawExternalRef,
    status: normalizedStatus,
    mpPaymentId: paymentIdStr,
    mpPaymentMethodId: paymentMethodId,
  }).catch(() => {});

  const storedOrder = await getOrderById(env.DB, rawExternalRef).catch(
    () => null
  );

  if (
    storedOrder &&
    (normalizedStatus === 'approved' ||
      normalizedStatus === 'pending' ||
      normalizedStatus === 'in_process')
  ) {
    const canDispatch = await claimOrderEmailDispatch(
      env.DB,
      rawExternalRef
    ).catch(() => false);

    if (canDispatch) {
      await sendOrderEmails({
        env,
        order: {
          ...storedOrder,
          status: normalizedStatus,
          mpPaymentId: paymentIdStr,
          mpPaymentMethodId: paymentMethodId,
        },
      });
    }
  }

  return jsonResponse({
    verified: true,
    paymentId: paymentIdStr,
    externalReference: payment.external_reference,
    status: normalizedStatus,
    statusDetail: payment.status_detail || null,
    paymentMethodId,
    paymentTypeId: payment.payment_type_id || null,
    transactionAmount: payment.transaction_amount,
    currencyId: payment.currency_id,
    dateApproved: payment.date_approved || null,
    orderPersisted: Boolean(storedOrder),
  });
}
