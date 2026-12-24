import { requireAdminSession } from '../../_lib/adminAuth.js';
import {
  computeDashboardMetrics,
  listExpenses,
  listOrdersAdmin,
  listProducts,
} from '../../_lib/cmsDb.js';
import { jsonResponse } from '../../_lib/http.js';

export async function onRequest({ request, env = {} }) {
  if (request.method !== 'GET') {
    return jsonResponse({ error: 'Método no permitido' }, 405, {
      Allow: 'GET',
    });
  }

  const auth = await requireAdminSession(request, env);
  if (!auth.ok) return auth.response;

  try {
    const [products, expenses, orders] = await Promise.all([
      listProducts(env.DB, { includeInactive: true }),
      listExpenses(env.DB),
      listOrdersAdmin(env.DB, { limit: 200 }),
    ]);

    const metrics = computeDashboardMetrics({ orders, expenses, products });

    return jsonResponse({
      metrics,
      orders,
      expenses,
      products,
      dbConfigured: Boolean(env.DB),
    });
  } catch {
    return jsonResponse(
      { error: 'No se pudo cargar el resumen administrativo.' },
      500
    );
  }
}
