import { CURRENCY } from '../../shared/commerceRules.js';
import { jsonResponse } from '../_lib/http.js';

export async function onRequest({ request, env = {} }) {
  if (request.method !== 'GET') {
    return jsonResponse({ error: 'Método no permitido' }, 405, {
      Allow: 'GET',
    });
  }

  const hasMpToken = Boolean(
    typeof env.MERCADOPAGO_ACCESS_TOKEN === 'string' &&
      env.MERCADOPAGO_ACCESS_TOKEN.trim().length > 0
  );

  return jsonResponse({
    ok: true,
    runtime: 'cloudflare-pages',
    mode: hasMpToken ? 'mercadopago' : 'simulated',
    dbConfigured: Boolean(env.DB),
    emailConfigured: Boolean(
      typeof env.RESEND_API_KEY === 'string' && env.RESEND_API_KEY.trim().length > 0
    ),
    currency: CURRENCY,
  });
}
