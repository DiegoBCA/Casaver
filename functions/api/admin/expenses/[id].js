import { requireAdminSession } from '../../../_lib/adminAuth.js';
import { deleteExpense } from '../../../_lib/cmsDb.js';
import { jsonResponse } from '../../../_lib/http.js';

const EXPENSE_ID_RE = /^[A-Za-z0-9_-]{3,64}$/;

export async function onRequest({ request, env = {}, params = {} }) {
  const auth = await requireAdminSession(request, env);
  if (!auth.ok) return auth.response;

  if (request.method !== 'DELETE') {
    return jsonResponse({ error: 'Método no permitido' }, 405, {
      Allow: 'DELETE',
    });
  }

  const expenseId = String(params.id || '').trim();
  if (!EXPENSE_ID_RE.test(expenseId)) {
    return jsonResponse({ error: 'Identificador de gasto inválido.' }, 400);
  }

  try {
    const res = await deleteExpense(env.DB, expenseId);
    if (!res.deleted) {
      return jsonResponse({ error: 'Gasto no encontrado.' }, 404);
    }
    return jsonResponse({ deleted: true, id: expenseId });
  } catch (err) {
    return jsonResponse(
      { error: err?.message || 'No se pudo eliminar el gasto.' },
      500
    );
  }
}
