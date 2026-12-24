import { clearAdminSessionCookie } from '../../_lib/adminAuth.js';
import { jsonResponse } from '../../_lib/http.js';

export async function onRequest({ request }) {
  if (request.method !== 'POST') {
    return jsonResponse({ error: 'Método no permitido' }, 405, {
      Allow: 'POST',
    });
  }

  const isHttps = request.url.startsWith('https://');
  return jsonResponse({ authenticated: false }, 200, {
    'Set-Cookie': clearAdminSessionCookie({ isHttps }),
  });
}
