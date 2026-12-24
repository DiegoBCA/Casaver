import { adminProductSchema } from '../../../../src/utils/validation.js';
import { requireAdminSession } from '../../../_lib/adminAuth.js';
import { deleteProduct, upsertProduct } from '../../../_lib/cmsDb.js';
import { jsonResponse, readJsonBody } from '../../../_lib/http.js';

const PRODUCT_ID_RE = /^[a-z0-9-]{1,64}$/;

export async function onRequest({ request, env = {}, params = {} }) {
  const auth = await requireAdminSession(request, env);
  if (!auth.ok) return auth.response;

  const productId = String(params.id || '').trim();
  if (!PRODUCT_ID_RE.test(productId)) {
    return jsonResponse({ error: 'Identificador de producto inválido.' }, 400);
  }

  if (request.method === 'PUT') {
    let body;
    try {
      body = await readJsonBody(request);
    } catch {
      return jsonResponse({ error: 'Cuerpo JSON inválido.' }, 400);
    }

    const parsed = adminProductSchema.safeParse({ ...body, id: productId });
    if (!parsed.success) {
      return jsonResponse(
        { error: parsed.error.issues[0]?.message || 'Datos de producto inválidos.' },
        400
      );
    }

    try {
      const saved = await upsertProduct(
        env.DB,
        { ...parsed.data, id: productId },
        { isNew: false }
      );
      return jsonResponse({ product: saved });
    } catch (err) {
      return jsonResponse(
        { error: err?.message || 'No se pudo actualizar el producto.' },
        500
      );
    }
  }

  if (request.method === 'DELETE') {
    try {
      const res = await deleteProduct(env.DB, productId);
      if (!res.deleted) {
        return jsonResponse({ error: 'Producto no encontrado.' }, 404);
      }
      return jsonResponse({ deleted: true, id: productId });
    } catch (err) {
      return jsonResponse(
        { error: err?.message || 'No se pudo eliminar el producto.' },
        500
      );
    }
  }

  return jsonResponse({ error: 'Método no permitido' }, 405, {
    Allow: 'PUT, DELETE',
  });
}
