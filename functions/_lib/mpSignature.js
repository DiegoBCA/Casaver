function hexToBytes(hex) {
  const clean = hex.toLowerCase();
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = Number.parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function constantTimeEqual(a, b) {
  if (!(a instanceof Uint8Array) || !(b instanceof Uint8Array)) return false;
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

/**
 * Verifica la firma criptográfica `x-signature` de los Webhooks de Mercado Pago
 * usando Web Crypto API (`crypto.subtle`) para compatibilidad total con Cloudflare Workers.
 */
export async function verifyMercadoPagoSignature({
  xSignature,
  xRequestId,
  dataId,
  secret,
  nowSec = Math.floor(Date.now() / 1000),
  maxAgeSec = 300,
}) {
  if (!secret || typeof secret !== 'string') {
    return { valid: false, reason: 'missing_secret' };
  }
  if (!xSignature || typeof xSignature !== 'string') {
    return { valid: false, reason: 'missing_signature' };
  }

  let tsStr = null;
  let v1Str = null;

  for (const segment of xSignature.split(',')) {
    const eqIndex = segment.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = segment.slice(0, eqIndex).trim();
    const val = segment.slice(eqIndex + 1).trim();
    if (key === 'ts') tsStr = val;
    if (key === 'v1') v1Str = val;
  }

  if (
    !tsStr ||
    !v1Str ||
    !/^\d{9,13}$/.test(tsStr) ||
    !/^[a-f0-9]{64}$/i.test(v1Str)
  ) {
    return { valid: false, reason: 'malformed_signature' };
  }

  const tsNum = Number.parseInt(tsStr, 10);
  if (!Number.isFinite(tsNum) || Math.abs(nowSec - tsNum) > maxAgeSec) {
    return { valid: false, reason: 'expired_timestamp' };
  }

  const manifestParts = [];
  if (dataId !== undefined && dataId !== null && String(dataId).trim() !== '') {
    manifestParts.push(`id:${String(dataId).trim().toLowerCase()}`);
  }
  if (
    xRequestId !== undefined &&
    xRequestId !== null &&
    String(xRequestId).trim() !== ''
  ) {
    manifestParts.push(`request-id:${String(xRequestId).trim()}`);
  }
  manifestParts.push(`ts:${tsStr}`);
  const manifest = `${manifestParts.join(';')};`;

  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    return { valid: false, reason: 'web_crypto_unavailable' };
  }

  const encoder = new TextEncoder();
  const key = await subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );

  const signatureBuffer = await subtle.sign(
    'HMAC',
    key,
    encoder.encode(manifest)
  );
  const expectedBytes = new Uint8Array(signatureBuffer);
  const receivedBytes = hexToBytes(v1Str);

  const matches = constantTimeEqual(expectedBytes, receivedBytes);
  return matches
    ? { valid: true }
    : { valid: false, reason: 'signature_mismatch' };
}
