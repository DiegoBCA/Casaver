import {
  isPublicHttpsUrl,
  jsonResponse,
  readJsonBody,
} from '../../_lib/http.js';
import { verifyMercadoPagoSignature } from '../../_lib/mpSignature.js';
import {
  claimOrderEmailDispatch,
  getOrderById,
  updateOrderPaymentStatus,
} from '../../_lib/ordersDb.js';
import { sendOrderEmails } from '../../_lib/email.js';

const PAYMENT_ID_RE = /^\d{5,20}$/;

export async function onRequest({ request, env = {} }) {
  if (request.method !== 'POST') {
    return jsonResponse({ error: 'Método no permitido' }, 405, {
      Allow: 'POST',
    });
  }

  let body;
  try {
    body = await readJsonBody(request);
  } catch (err) {
    if (err?.message === 'PAYLOAD_TOO_LARGE') {
      return jsonResponse({ error: 'Payload demasiado grande' }, 413);
    }
    return jsonResponse({ error: 'Payload inválido' }, 400);
  }

  const url = new URL(request.url);
  const dataId =
    body?.data?.id ??
    url.searchParams.get('data.id') ??
    url.searchParams.get('id') ??
    null;
  const topic =
    body?.type ??
    url.searchParams.get('type') ??
    url.searchParams.get('topic') ??
    null;

  const webhookSecret =
    typeof env.MERCADOPAGO_WEBHOOK_SECRET === 'string'
      ? env.MERCADOPAGO_WEBHOOK_SECRET.trim()
      : '';

  if (webhookSecret) {
    const verification = await verifyMercadoPagoSignature({
      xSignature: request.headers.get('x-signature'),
      xRequestId: request.headers.get('x-request-id'),
      dataId,
      secret: webhookSecret,
    });

    if (!verification.valid) {
      return jsonResponse({ error: 'Firma de webhook inválida' }, 401);
    }
  }

  const accessToken =
    typeof env.MERCADOPAGO_ACCESS_TOKEN === 'string'
      ? env.MERCADOPAGO_ACCESS_TOKEN.trim()
      : '';

  if (
    topic === 'payment' &&
    dataId &&
    PAYMENT_ID_RE.test(String(dataId)) &&
    accessToken
  ) {
    try {
      const mpRes = await fetch(
        `https://api.mercadopago.com/v1/payments/${String(dataId)}`,
        {
          method: 'GET',
          headers: { Authorization: `Bearer ${accessToken}` },
          signal: AbortSignal.timeout(8000),
        }
      );

      if (mpRes.ok) {
        const payment = await mpRes.json();
        const externalRef = payment?.external_reference;
        const status = payment?.status || 'pending';
        const paymentIdStr = payment?.id ? String(payment.id) : String(dataId);
        const paymentMethodId = payment?.payment_method_id || null;

        if (externalRef) {
          await updateOrderPaymentStatus(env.DB, {
            orderId: externalRef,
            status,
            mpPaymentId: paymentIdStr,
            mpPaymentMethodId: paymentMethodId,
          }).catch(() => {});

          if (status === 'approved' || status === 'pending') {
            const storedOrder = await getOrderById(env.DB, externalRef).catch(
              () => null
            );

            if (storedOrder) {
              const canDispatch = await claimOrderEmailDispatch(
                env.DB,
                externalRef
              ).catch(() => false);

              if (canDispatch) {
                await sendOrderEmails({
                  env,
                  order: {
                    ...storedOrder,
                    status,
                    mpPaymentId: paymentIdStr,
                    mpPaymentMethodId: paymentMethodId,
                  },
                });
              }
            }
          }
        }

        const notifyUrl = env.ORDER_NOTIFICATION_WEBHOOK_URL;
        if (
          (status === 'approved' || status === 'pending') &&
          isPublicHttpsUrl(notifyUrl)
        ) {
          await fetch(notifyUrl.trim(), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              event: 'casaverum.order.payment_update',
              external_reference: externalRef || null,
              status,
              transaction_amount: payment.transaction_amount,
              currency_id: payment.currency_id,
              payment_method_id: paymentMethodId,
            }),
            signal: AbortSignal.timeout(4000),
          }).catch(() => {});
        }
      }
    } catch {
      // Responder 200 tras validar firma para evitar bucles de reintentos por timeouts transitorios
    }
  }

  return jsonResponse({ received: true });
}
