import { adminLoginSchema } from '../../../src/utils/validation.js';
import {
  createAdminSessionCookie,
  resolveAdminSecret,
  verifyAdminPassword,
} from '../../_lib/adminAuth.js';
import {
  checkIpRateLimit,
  jsonResponse,
  readJsonBody,
} from '../../_lib/http.js';

const loginRateLimitMap = new Map();

export async function onRequest({ request, env = {} }) {
  if (request.method !== 'POST') {
    return jsonResponse({ error: 'Método no permitido' }, 405, {
      Allow: 'POST',
    });
  }

  const rateCheck = checkIpRateLimit(request, loginRateLimitMap, {
    maxAttempts: 5,
    windowMs: 15 * 60_000,
  });
  if (!rateCheck.allowed) {
    const waitMin = Math.max(1, Math.ceil(rateCheck.retryAfterMs / 60_000));
    return jsonResponse(
      {
        error: `Demasiados intentos fallidos. Espera ${waitMin} min antes de intentar nuevamente.`,
      },
      429
    );
  }

  const expectedPassword =
    typeof env.ADMIN_PASSWORD === 'string' ? env.ADMIN_PASSWORD.trim() : '';
  const sessionSecret = resolveAdminSecret(env);

  if (!expectedPassword || !sessionSecret) {
    return jsonResponse(
      {
        error:
          'El panel administrativo requiere configurar ADMIN_PASSWORD en las variables del servidor.',
      },
      503
    );
  }

  let body;
  try {
    body = await readJsonBody(request, 4096);
  } catch {
    return jsonResponse({ error: 'Solicitud inválida.' }, 400);
  }

  const parsed = adminLoginSchema.safeParse(body);
  if (!parsed.success) {
    return jsonResponse(
      { error: parsed.error.issues[0]?.message || 'Credenciales inválidas.' },
      400
    );
  }

  const valid = await verifyAdminPassword(
    parsed.data.password,
    expectedPassword
  );
  if (!valid) {
    return jsonResponse({ error: 'Contraseña incorrecta.' }, 401);
  }

  const isHttps = request.url.startsWith('https://');
  const cookie = await createAdminSessionCookie(sessionSecret, { isHttps });

  return jsonResponse({ authenticated: true }, 200, {
    'Set-Cookie': cookie,
  });
}
