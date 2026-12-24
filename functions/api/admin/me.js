import { requireAdminSession } from '../../_lib/adminAuth.js';
import { jsonResponse } from '../../_lib/http.js';

export async function onRequest({ request, env = {} }) {
  if (request.method !== 'GET') {
    return jsonResponse({ error: 'Método no permitido' }, 405, {
      Allow: 'GET',
    });
  }

  const auth = await requireAdminSession(request, env);
  if (!auth.ok) return auth.response;

  return jsonResponse({ authenticated: true });
}
