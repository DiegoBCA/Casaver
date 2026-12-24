import { jsonResponse } from './http.js';

const COOKIE_NAME = 'casaver_admin_session';
const DEFAULT_TTL_SEC = 43_200; // 12 horas

function constantTimeEqualBytes(a, b) {
  if (!(a instanceof Uint8Array) || !(b instanceof Uint8Array)) return false;
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

function toBase64Url(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

function fromBase64Url(str) {
  const padded = str.replaceAll('-', '+').replaceAll('_', '/') +
    '==='.slice((str.length + 3) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

async function sha256Bytes(value) {
  const encoded = new TextEncoder().encode(String(value || ''));
  const digest = await globalThis.crypto.subtle.digest('SHA-256', encoded);
  return new Uint8Array(digest);
}

async function signPayload(payloadB64, secret) {
  const encoder = new TextEncoder();
  const key = await globalThis.crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const signature = await globalThis.crypto.subtle.sign(
    'HMAC',
    key,
    encoder.encode(payloadB64)
  );
  return new Uint8Array(signature);
}

export function resolveAdminSecret(env = {}) {
  const sessionSecret =
    typeof env?.ADMIN_SESSION_SECRET === 'string'
      ? env.ADMIN_SESSION_SECRET.trim()
      : '';
  if (sessionSecret) return sessionSecret;

  const password =
    typeof env?.ADMIN_PASSWORD === 'string' ? env.ADMIN_PASSWORD.trim() : '';
  return password;
}

/**
 * Compara contraseñas mediante digest SHA-256 en tiempo constante.
 */
export async function verifyAdminPassword(candidate, expected) {
  if (
    typeof candidate !== 'string' ||
    typeof expected !== 'string' ||
    !candidate ||
    !expected
  ) {
    return false;
  }
  const [hashA, hashB] = await Promise.all([
    sha256Bytes(candidate),
    sha256Bytes(expected),
  ]);
  return constantTimeEqualBytes(hashA, hashB);
}

export async function createAdminSessionCookie(
  secret,
  { isHttps = true, ttlSec = DEFAULT_TTL_SEC, nowSec = Math.floor(Date.now() / 1000) } = {}
) {
  const payloadJson = JSON.stringify({
    role: 'admin',
    exp: nowSec + ttlSec,
  });
  const payloadB64 = toBase64Url(new TextEncoder().encode(payloadJson));
  const sigBytes = await signPayload(payloadB64, secret);
  const token = `${payloadB64}.${toBase64Url(sigBytes)}`;

  const parts = [
    `${COOKIE_NAME}=${token}`,
    'HttpOnly',
    'SameSite=Strict',
    'Path=/api/admin',
    `Max-Age=${ttlSec}`,
  ];
  if (isHttps) {
    parts.push('Secure');
  }
  return parts.join('; ');
}

export function clearAdminSessionCookie({ isHttps = true } = {}) {
  const parts = [
    `${COOKIE_NAME}=`,
    'HttpOnly',
    'SameSite=Strict',
    'Path=/api/admin',
    'Max-Age=0',
  ];
  if (isHttps) {
    parts.push('Secure');
  }
  return parts.join('; ');
}

function parseCookieHeader(cookieHeader) {
  const cookies = new Map();
  if (typeof cookieHeader !== 'string' || !cookieHeader.trim()) {
    return cookies;
  }
  for (const part of cookieHeader.split(';')) {
    const eqIndex = part.indexOf('=');
    if (eqIndex <= 0) continue;
    const name = part.slice(0, eqIndex).trim();
    const value = part.slice(eqIndex + 1).trim();
    cookies.set(name, value);
  }
  return cookies;
}

export async function verifyAdminToken(
  token,
  secret,
  nowSec = Math.floor(Date.now() / 1000)
) {
  if (typeof token !== 'string' || !token.includes('.') || !secret) {
    return false;
  }
  const [payloadB64, sigB64, extra] = token.split('.');
  if (!payloadB64 || !sigB64 || extra !== undefined) {
    return false;
  }

  try {
    const expectedSig = await signPayload(payloadB64, secret);
    const receivedSig = fromBase64Url(sigB64);
    if (!constantTimeEqualBytes(expectedSig, receivedSig)) {
      return false;
    }

    const payloadBytes = fromBase64Url(payloadB64);
    const payload = JSON.parse(new TextDecoder().decode(payloadBytes));
    if (!payload || payload.role !== 'admin' || typeof payload.exp !== 'number') {
      return false;
    }
    return payload.exp > nowSec;
  } catch {
    return false;
  }
}

export async function requireAdminSession(request, env = {}) {
  const secret = resolveAdminSecret(env);
  if (!secret) {
    return {
      ok: false,
      response: jsonResponse(
        { error: 'Panel administrativo no configurado (falta ADMIN_PASSWORD).' },
        503
      ),
    };
  }

  const cookies = parseCookieHeader(request?.headers?.get?.('cookie'));
  const token = cookies.get(COOKIE_NAME);
  const isValid = await verifyAdminToken(token, secret);

  if (!isValid) {
    return {
      ok: false,
      response: jsonResponse({ error: 'Sesión administrativa requerida o expirada.' }, 401),
    };
  }

  return { ok: true };
}
