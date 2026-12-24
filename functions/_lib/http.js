const MAX_TRACKED_IPS = 1000;

export function jsonResponse(payload, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'no-referrer',
      ...extraHeaders,
    },
  });
}

export async function readJsonBody(request, maxBytes = 32_768) {
  const contentLengthHeader = request?.headers?.get?.('content-length');
  if (contentLengthHeader) {
    const declaredSize = Number.parseInt(contentLengthHeader, 10);
    if (Number.isFinite(declaredSize) && declaredSize > maxBytes) {
      throw new Error('PAYLOAD_TOO_LARGE');
    }
  }

  const rawText = await request.text();
  if (!rawText) return null;

  const byteSize = new TextEncoder().encode(rawText).byteLength;
  if (byteSize > maxBytes) {
    throw new Error('PAYLOAD_TOO_LARGE');
  }

  return JSON.parse(rawText);
}

export function isPublicHttpsUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return false;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (host === 'localhost' || host === '127.0.0.1' || host === '0.0.0.0') {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function resolveAppBaseUrl(request, env = {}) {
  const configured = env?.APP_BASE_URL;
  if (typeof configured === 'string' && configured.trim()) {
    try {
      const parsed = new URL(configured.trim());
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.origin;
      }
    } catch {
      // ignore invalid env URL and fall back to request URL
    }
  }

  try {
    return new URL(request.url).origin;
  } catch {
    return 'http://localhost:8788';
  }
}

export function getClientIp(request) {
  const cfIp = request?.headers?.get?.('cf-connecting-ip');
  if (typeof cfIp === 'string' && cfIp.trim()) {
    return cfIp.trim().slice(0, 64);
  }
  const forwarded = request?.headers?.get?.('x-forwarded-for');
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim().slice(0, 64);
  }
  return 'unknown';
}

export function checkIpRateLimit(
  request,
  limiterMap,
  { maxAttempts, windowMs },
  now = Date.now()
) {
  const ip = getClientIp(request);
  const cutoff = now - windowMs;

  if (limiterMap.size > MAX_TRACKED_IPS) {
    for (const [key, timestamps] of limiterMap.entries()) {
      const active = timestamps.filter((t) => t > cutoff);
      if (active.length === 0) {
        limiterMap.delete(key);
      } else {
        limiterMap.set(key, active);
      }
    }
  }

  const existing = (limiterMap.get(ip) || []).filter((t) => t > cutoff);
  if (existing.length >= maxAttempts) {
    const retryAfterMs = Math.max(0, existing[0] + windowMs - now);
    limiterMap.set(ip, existing);
    return { allowed: false, retryAfterMs };
  }

  existing.push(now);
  limiterMap.set(ip, existing);
  return { allowed: true, retryAfterMs: 0 };
}
