/**
 * Capa central de utilidades de seguridad para Casa Verum.
 * Implementa sanitización, validación criptográfica con Web Crypto API,
 * protección contra open-redirect/XSS, rate limiting en memoria,
 * enmascaramiento de PII y almacenamiento efímero en sessionStorage.
 */

const CROCKFORD_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const DEFAULT_ALLOWED_EXTERNAL_HOSTS = Object.freeze([
  'wa.me',
  'instagram.com',
  'www.instagram.com',
]);
const ALLOWED_MERCADOPAGO_HOSTS = new Set([
  'mercadopago.com',
  'www.mercadopago.com',
  'mercadopago.com.mx',
  'www.mercadopago.com.mx',
  'sandbox.mercadopago.com',
  'sandbox.mercadopago.com.mx',
]);

// eslint-disable-next-line no-control-regex
const CONTROL_CHARS_RE = /[\u0000-\u001F\u007F]/g;
const BIDI_SPOOF_RE = /[\u202A-\u202E\u2066-\u2069]/g;

/**
 * Congela recursivamente objetos y arreglos para prevenir mutaciones en cliente.
 */
export function deepFreeze(target, seen = new WeakSet()) {
  if (target === null || typeof target !== 'object') {
    return target;
  }
  if (seen.has(target)) {
    return target;
  }
  seen.add(target);

  for (const key of Reflect.ownKeys(target)) {
    const value = Reflect.get(target, key);
    if (value !== null && typeof value === 'object') {
      deepFreeze(value, seen);
    }
  }
  return Object.freeze(target);
}

/**
 * Elimina caracteres de control ASCII, spoofing bidireccional Unicode y recorta longitud.
 */
export function sanitizeText(value, maxLength = 200) {
  if (value === null || value === undefined) return '';
  const str = String(value)
    .replace(CONTROL_CHARS_RE, '')
    .replace(BIDI_SPOOF_RE, '')
    .trim();
  return maxLength > 0 ? str.slice(0, maxLength) : '';
}

/**
 * Permite únicamente rutas relativas internas seguras (`/ruta/imagen.jpg`)
 * o URLs HTTPS estrictas dentro de una lista blanca explícita (o cualquier HTTPS
 * si `allowAnyHttps: true` para imágenes del CMS).
 */
export function sanitizeImageUrl(
  url,
  allowedHosts = [],
  { allowAnyHttps = false } = {}
) {
  if (typeof url !== 'string') return null;
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > 512) return null;

  // Rechazar caracteres de control o espacios embebidos peligrosos
  if (CONTROL_CHARS_RE.test(trimmed)) return null;

  // Permitir rutas relativas internas que inicien con '/' pero NO '//' ni '..'
  if (trimmed.startsWith('/')) {
    if (trimmed.startsWith('//') || trimmed.includes('..') || trimmed.includes('\\')) {
      return null;
    }
    return trimmed;
  }

  // Para URLs absolutas, exigir HTTPS y host explícito en allowlist (o allowAnyHttps en CMS)
  if (!allowAnyHttps && allowedHosts.length === 0) {
    return null;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    if (!allowAnyHttps && !allowedHosts.includes(parsed.hostname.toLowerCase())) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Convierte el nombre de un producto en un slug seguro `/^[a-z0-9-]+$/`.
 */
export function slugifyProductId(name) {
  const normalized = sanitizeText(name, 100)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);

  return normalized || 'producto-botanico';
}

/**
 * Abre URLs externas únicamente si usan HTTPS y pertenecen a un host permitido,
 * forzando `noopener,noreferrer` contra tabnabbing.
 */
export function safeOpenExternalUrl(
  rawUrl,
  allowedHosts = DEFAULT_ALLOWED_EXTERNAL_HOSTS
) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return false;

  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return false;

    const hostname = parsed.hostname.toLowerCase();
    const isAllowed = allowedHosts.some((host) => host.toLowerCase() === hostname);
    if (!isAllowed) return false;

    if (typeof window !== 'undefined' && typeof window.open === 'function') {
      window.open(parsed.toString(), '_blank', 'noopener,noreferrer');
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * Valida que una URL de redirección de Checkout Pro pertenezca oficialmente a Mercado Pago vía HTTPS.
 */
export function isAllowedMercadoPagoUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return false;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return false;
    return ALLOWED_MERCADOPAGO_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

/**
 * Genera bytes aleatorios usando Web Crypto API.
 */
function getSecureRandomBytes(length) {
  const cryptoObj = globalThis.crypto;
  if (!cryptoObj || typeof cryptoObj.getRandomValues !== 'function') {
    throw new Error('Web Crypto API no disponible en este entorno');
  }
  const bytes = new Uint8Array(length);
  cryptoObj.getRandomValues(bytes);
  return bytes;
}

/**
 * Genera un identificador de orden seguro usando CSPRNG (Web Crypto API)
 * y codificación Crockford Base32 sin caracteres ambiguos.
 */
export function generateSecureOrderId(date = new Date()) {
  const bytes = getSecureRandomBytes(6);
  let token = '';
  // 10 caracteres Crockford (~50 bits efectivos con 6 bytes CSPRNG)
  for (let i = 0; i < 10; i += 1) {
    const byte = bytes[i % bytes.length];
    const mixed = (byte ^ ((bytes[(i + 1) % bytes.length] << 3) & 0xff)) & 31;
    token += CROCKFORD_ALPHABET.charAt(mixed);
  }
  const year = date.getFullYear();
  return `CV-${year}-${token}`;
}

/**
 * Genera una referencia OXXO de demostración (nunca real) usando Web Crypto API.
 */
export function generateSimulatedOxxoReference() {
  const bytes = getSecureRandomBytes(6);
  const digits = Array.from(bytes, (b) => String(b % 100).padStart(2, '0')).join('');
  return `DEMO-${digits.slice(0, 4)}-${digits.slice(4, 8)}-${digits.slice(8, 12)}`;
}

/**
 * Genera un ID de transacción simulada usando Web Crypto API.
 */
export function generateSimulatedTransactionId() {
  const bytes = getSecureRandomBytes(8);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
  return `SIM-${hex}`;
}

/**
 * Validación de número de tarjeta mediante algoritmo de Luhn (Mod 10).
 */
export function luhnCheck(rawNumber) {
  if (typeof rawNumber !== 'string' && typeof rawNumber !== 'number') return false;
  const digits = String(rawNumber).replace(/\D/g, '');
  if (digits.length < 13 || digits.length > 19) return false;

  let sum = 0;
  let shouldDouble = false;

  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let digit = Number.parseInt(digits.charAt(i), 10);
    if (Number.isNaN(digit)) return false;

    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }

  return sum % 10 === 0;
}

/**
 * Valida formato MM/AA y comprueba que la tarjeta no esté vencida respecto a `now`.
 */
export function isExpiryValid(mmYy, now = new Date()) {
  if (typeof mmYy !== 'string') return false;
  const match = /^(0[1-9]|1[0-2])\/(\d{2})$/.exec(mmYy.trim());
  if (!match) return false;

  const month = Number.parseInt(match[1], 10);
  const year = 2000 + Number.parseInt(match[2], 10);

  // La tarjeta vence al finalizar el último día del mes indicado
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;

  if (year < currentYear) return false;
  if (year === currentYear && month < currentMonth) return false;
  if (year > currentYear + 25) return false;

  return true;
}

/**
 * Limitador de tasa con ventana deslizante en memoria para prevenir abuso de formularios y cupones.
 */
export function createRateLimiter({ maxAttempts, windowMs }) {
  const attempts = [];

  return {
    check(now = Date.now()) {
      const cutoff = now - windowMs;
      while (attempts.length > 0 && attempts[0] <= cutoff) {
        attempts.shift();
      }

      if (attempts.length >= maxAttempts) {
        const retryAfterMs = Math.max(0, attempts[0] + windowMs - now);
        return { allowed: false, remaining: 0, retryAfterMs };
      }

      attempts.push(now);
      return {
        allowed: true,
        remaining: Math.max(0, maxAttempts - attempts.length),
        retryAfterMs: 0,
      };
    },
    reset() {
      attempts.length = 0;
    },
  };
}

/**
 * Enmascara correo electrónico para minimizar exposición de PII en pantalla.
 */
export function maskEmail(email) {
  if (typeof email !== 'string' || !email.includes('@')) return '***';
  const [local, domain] = email.split('@');
  if (!local || !domain) return '***';
  if (local.length <= 2) {
    return `${local.charAt(0)}***@${domain}`;
  }
  return `${local.charAt(0)}***${local.charAt(local.length - 1)}@${domain}`;
}

/**
 * Enmascara teléfono mostrando únicamente los últimos 4 dígitos.
 */
export function maskPhone(phone) {
  if (typeof phone !== 'string' && typeof phone !== 'number') return '••••';
  const digits = String(phone).replace(/\D/g, '');
  if (digits.length < 4) return '••••';
  return `•• •••• ${digits.slice(-4)}`;
}

/**
 * Almacenamiento efímero en sessionStorage con TTL automático.
 */
export const secureSessionStore = {
  set(key, value, ttlMs = 30 * 60 * 1000) {
    try {
      if (typeof sessionStorage === 'undefined') return false;
      const payload = {
        value,
        expiresAt: Date.now() + ttlMs,
      };
      sessionStorage.setItem(key, JSON.stringify(payload));
      return true;
    } catch {
      return false;
    }
  },
  get(key) {
    try {
      if (typeof sessionStorage === 'undefined') return null;
      const raw = sessionStorage.getItem(key);
      if (!raw) return null;

      const parsed = JSON.parse(raw);
      if (
        !parsed ||
        typeof parsed !== 'object' ||
        typeof parsed.expiresAt !== 'number' ||
        Date.now() > parsed.expiresAt
      ) {
        sessionStorage.removeItem(key);
        return null;
      }
      return parsed.value ?? null;
    } catch {
      try {
        sessionStorage.removeItem(key);
      } catch {
        // ignore storage errors
      }
      return null;
    }
  },
  remove(key) {
    try {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.removeItem(key);
      }
    } catch {
      // ignore storage errors
    }
  },
};
