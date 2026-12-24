import { adminProductSchema } from '../../../src/utils/validation.js';
import { requireAdminSession } from '../../_lib/adminAuth.js';
import { listProducts, upsertProduct } from '../../_lib/cmsDb.js';
import { jsonResponse, readJsonBody } from '../../_lib/http.js';

export async function onRequest({ request, env = {} }) {
  const auth = await requireAdminSession(request, env);
  if (!auth.ok) return auth.response;

  if (request.method === 'GET') {
    try {
      const products = await listProducts(env.DB, { includeInactive: true });
      return jsonResponse({ products });
    } catch {
      return jsonResponse({ error: 'No se pudo consultar el catálogo.' }, 500);
    }
  }

  if (request.method === 'POST') {
    let body;
    try {
      body = await readJsonBody(request);
    } catch {
      return jsonResponse({ error: 'Cuerpo JSON inválido.' }, 400);
    }

    const parsed = adminProductSchema.safeParse(body);
    if (!parsed.success) {
      return jsonResponse(
        { error: parsed.error.issues[0]?.message || 'Datos de producto inválidos.' },
        400
      );
    }

    try {
      const saved = await upsertProduct(env.DB, parsed.data, { isNew: true });
      return jsonResponse({ product: saved }, 201);
    } catch (err) {
      return jsonResponse(
        { error: err?.message || 'No se pudo guardar el producto.' },
        500
      );
    }
  }

  return jsonResponse({ error: 'Método no permitido' }, 405, {
    Allow: 'GET, POST',
  });
}
