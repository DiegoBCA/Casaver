import { adminExpenseSchema } from '../../../src/utils/validation.js';
import { requireAdminSession } from '../../_lib/adminAuth.js';
import { createExpense, listExpenses } from '../../_lib/cmsDb.js';
import { jsonResponse, readJsonBody } from '../../_lib/http.js';

export async function onRequest({ request, env = {} }) {
  const auth = await requireAdminSession(request, env);
  if (!auth.ok) return auth.response;

  if (request.method === 'GET') {
    try {
      const expenses = await listExpenses(env.DB);
      return jsonResponse({ expenses });
    } catch {
      return jsonResponse({ error: 'No se pudieron consultar los gastos.' }, 500);
    }
  }

  if (request.method === 'POST') {
    let body;
    try {
      body = await readJsonBody(request);
    } catch {
      return jsonResponse({ error: 'Cuerpo JSON inválido.' }, 400);
    }

    const parsed = adminExpenseSchema.safeParse(body);
    if (!parsed.success) {
      return jsonResponse(
        { error: parsed.error.issues[0]?.message || 'Datos de gasto inválidos.' },
        400
      );
    }

    try {
      const expense = await createExpense(env.DB, parsed.data);
      return jsonResponse({ expense }, 201);
    } catch (err) {
      return jsonResponse(
        { error: err?.message || 'No se pudo registrar el gasto.' },
        500
      );
    }
  }

  return jsonResponse({ error: 'Método no permitido' }, 405, {
    Allow: 'GET, POST',
  });
}
