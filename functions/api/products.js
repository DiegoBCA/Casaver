import { jsonResponse } from '../_lib/http.js';
import { listProducts } from '../_lib/cmsDb.js';

export async function onRequest({ request, env = {} }) {
  if (request.method !== 'GET') {
    return jsonResponse({ error: 'Método no permitido' }, 405, {
      Allow: 'GET',
    });
  }

  try {
    const products = await listProducts(env.DB, { includeInactive: false });
    return jsonResponse({ products });
  } catch {
    return jsonResponse(
      { error: 'No se pudo cargar el catálogo en este momento.' },
      500
    );
  }
}
