import { adminOrderStatusSchema } from '../../../../src/utils/validation.js';
import { requireAdminSession } from '../../../_lib/adminAuth.js';
import { updateOrderPaymentStatus } from '../../../_lib/ordersDb.js';
import { jsonResponse, readJsonBody } from '../../../_lib/http.js';

const ORDER_ID_RE = /^CV-\d{4}-[0-9A-HJKMNP-TV-Z]{10}$/;

export async function onRequest({ request, env = {}, params = {} }) {
  const auth = await requireAdminSession(request, env);
  if (!auth.ok) return auth.response;

  if (request.method !== 'PATCH') {
    return jsonResponse({ error: 'Método no permitido' }, 405, {
      Allow: 'PATCH',
    });
  }

  const orderId = String(params.id || '').trim();
  if (!ORDER_ID_RE.test(orderId)) {
    return jsonResponse({ error: 'Folio de orden inválido.' }, 400);
  }

  let body;
  try {
    body = await readJsonBody(request, 4096);
  } catch {
    return jsonResponse({ error: 'Cuerpo JSON inválido.' }, 400);
  }

  const parsed = adminOrderStatusSchema.safeParse(body);
  if (!parsed.success) {
    return jsonResponse(
      { error: parsed.error.issues[0]?.message || 'Estado de orden inválido.' },
      400
    );
  }

  try {
    const res = await updateOrderPaymentStatus(env.DB, {
      orderId,
      status: parsed.data.status,
    });
    if (!res.updated) {
      return jsonResponse({ error: 'Orden no encontrada en la base de datos.' }, 404);
    }
    return jsonResponse({ updated: true, id: orderId, status: parsed.data.status });
  } catch {
    return jsonResponse(
      { error: 'No se pudo actualizar el estado de la orden.' },
      500
    );
  }
}
