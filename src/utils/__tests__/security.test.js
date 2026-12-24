import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  createRateLimiter,
  deepFreeze,
  generateSecureOrderId,
  generateSimulatedOxxoReference,
  isAllowedMercadoPagoUrl,
  isExpiryValid,
  luhnCheck,
  maskEmail,
  maskPhone,
  safeOpenExternalUrl,
  sanitizeImageUrl,
  sanitizeText,
  secureSessionStore,
} from '../security';
import {
  cardFormSchema,
  chatMessageSchema,
  checkoutFormSchema,
  couponCodeSchema,
  newsletterSchema,
  storedCartSchema,
} from '../validation';
import { STORE_CONFIG } from '../../config/storeConfig';
import { CATEGORIES, products } from '../../data/products';

describe('Utilidades de seguridad (src/utils/security.js)', () => {
  it('sanitizeText elimina caracteres de control, BiDi spoofing y respeta maxLength', () => {
    const dirty = '  Hola\u0000\u0007\u202EMundo\u2066Seguro  ';
    expect(sanitizeText(dirty, 50)).toBe('HolaMundoSeguro');
    expect(sanitizeText('abcdef', 3)).toBe('abc');
    expect(sanitizeText(null)).toBe('');
  });

  it('sanitizeImageUrl permite rutas internas seguras y bloquea vectores XSS/traversal', () => {
    const jsSchemeUrl = ['java', 'script:alert(1)'].join('');
    expect(sanitizeImageUrl('/products/jabon_carbon_romero.jpg')).toBe(
      '/products/jabon_carbon_romero.jpg'
    );
    expect(sanitizeImageUrl(jsSchemeUrl)).toBeNull();
    expect(sanitizeImageUrl('data:text/html,<script>alert(1)</script>')).toBeNull();
    expect(sanitizeImageUrl('//evil.com/payload.png')).toBeNull();
    expect(sanitizeImageUrl('/../etc/passwd')).toBeNull();
    expect(sanitizeImageUrl('http://insecure.example/a.png')).toBeNull();
    expect(sanitizeImageUrl('https://cdn.example.com/a.png')).toBeNull();
    expect(
      sanitizeImageUrl('https://cdn.example.com/a.png', ['cdn.example.com'])
    ).toBe('https://cdn.example.com/a.png');
  });

  it('safeOpenExternalUrl bloquea esquemas inseguros o hosts fuera de allowlist', () => {
    const jsSchemeUrl = ['java', 'script:alert(1)'].join('');
    const openSpy = vi.fn();
    vi.stubGlobal('window', { open: openSpy });

    try {
      expect(safeOpenExternalUrl(jsSchemeUrl)).toBe(false);
      expect(safeOpenExternalUrl('http://wa.me/522224296495')).toBe(false);
      expect(safeOpenExternalUrl('https://evil.example/phish')).toBe(false);
      expect(openSpy).not.toHaveBeenCalled();

      expect(safeOpenExternalUrl('https://wa.me/522224296495?text=Hola')).toBe(
        true
      );
      expect(openSpy).toHaveBeenCalledWith(
        'https://wa.me/522224296495?text=Hola',
        '_blank',
        'noopener,noreferrer'
      );
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('isAllowedMercadoPagoUrl permite únicamente URLs oficiales HTTPS de Mercado Pago', () => {
    expect(
      isAllowedMercadoPagoUrl(
        'https://www.mercadopago.com.mx/checkout/v1/redirect?pref_id=123'
      )
    ).toBe(true);
    expect(
      isAllowedMercadoPagoUrl(
        'https://sandbox.mercadopago.com.mx/checkout/v1/redirect?pref_id=123'
      )
    ).toBe(true);
    expect(
      isAllowedMercadoPagoUrl('http://www.mercadopago.com.mx/checkout')
    ).toBe(false);
    expect(
      isAllowedMercadoPagoUrl('https://mercadopago.evil.com/checkout')
    ).toBe(false);
  });

  it('generateSecureOrderId genera folios CSPRNG únicos con formato CV-YYYY-XXXXXXXXXX', () => {
    const ids = new Set();
    const pattern = /^CV-\d{4}-[0-9A-HJKMNP-TV-Z]{10}$/;

    for (let i = 0; i < 500; i += 1) {
      const id = generateSecureOrderId(new Date('2026-06-01T12:00:00Z'));
      expect(id).toMatch(pattern);
      ids.add(id);
    }
    expect(ids.size).toBe(500);

    expect(generateSimulatedOxxoReference()).toMatch(
      /^DEMO-\d{4}-\d{4}-\d{4}$/
    );
  });

  it('luhnCheck valida números de tarjeta correctamente', () => {
    expect(luhnCheck('4242 4242 4242 4242')).toBe(true);
    expect(luhnCheck('4111 1111 1111 1111')).toBe(true);
    expect(luhnCheck('4242 4242 4242 4243')).toBe(false);
    expect(luhnCheck('123')).toBe(false);
  });

  it('isExpiryValid distingue fechas vigentes y expiradas', () => {
    const refNow = new Date('2026-06-15T00:00:00Z');
    expect(isExpiryValid('06/26', refNow)).toBe(true);
    expect(isExpiryValid('12/29', refNow)).toBe(true);
    expect(isExpiryValid('05/26', refNow)).toBe(false);
    expect(isExpiryValid('13/28', refNow)).toBe(false);
    expect(isExpiryValid('00/28', refNow)).toBe(false);
  });

  it('createRateLimiter limita intentos dentro de la ventana y soporta reset()', () => {
    const limiter = createRateLimiter({ maxAttempts: 3, windowMs: 10_000 });
    expect(limiter.check(1000).allowed).toBe(true);
    expect(limiter.check(2000).allowed).toBe(true);
    expect(limiter.check(3000).allowed).toBe(true);

    const blocked = limiter.check(4000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterMs).toBeGreaterThan(0);

    // Pasada la ventana vuelve a permitir
    expect(limiter.check(12_000).allowed).toBe(true);

    limiter.reset();
    expect(limiter.check(12_100).allowed).toBe(true);
  });

  it('maskEmail y maskPhone enmascaran PII adecuadamente', () => {
    expect(maskEmail('maria@ejemplo.com')).toBe('m***a@ejemplo.com');
    expect(maskEmail('ab@x.com')).toBe('a***@x.com');
    expect(maskPhone('55 1234 5678')).toBe('•• •••• 5678');
  });

  describe('secureSessionStore con TTL', () => {
    let storeMap;

    beforeEach(() => {
      storeMap = new Map();
      vi.stubGlobal('sessionStorage', {
        getItem: (k) => (storeMap.has(k) ? storeMap.get(k) : null),
        setItem: (k, v) => storeMap.set(k, String(v)),
        removeItem: (k) => storeMap.delete(k),
      });
    });

    afterEach(() => {
      vi.useRealTimers();
      vi.unstubAllGlobals();
    });

    it('almacena valores vigentes y los elimina automáticamente al expirar el TTL', () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-06-01T12:00:00Z'));

      expect(secureSessionStore.set('order_key', { id: 'CV-1' }, 5000)).toBe(
        true
      );
      expect(secureSessionStore.get('order_key')).toEqual({ id: 'CV-1' });

      vi.advanceTimersByTime(6000);
      expect(secureSessionStore.get('order_key')).toBeNull();
      expect(storeMap.has('order_key')).toBe(false);
    });
  });

  it('deepFreeze mantiene inmutables STORE_CONFIG, products y CATEGORIES', () => {
    expect(Object.isFrozen(STORE_CONFIG)).toBe(true);
    expect(Object.isFrozen(STORE_CONFIG.coupons)).toBe(true);
    expect(Object.isFrozen(products)).toBe(true);
    expect(Object.isFrozen(products[0])).toBe(true);
    expect(Object.isFrozen(CATEGORIES)).toBe(true);

    const frozen = deepFreeze({ nested: { price: 180 } });
    expect(() => {
      frozen.nested.price = 1;
    }).toThrow();
  });
});

describe('Esquemas de validación Zod (src/utils/validation.js)', () => {
  it('storedCartSchema rechaza cantidades negativas, excesivas o IDs inválidos', () => {
    expect(
      storedCartSchema.safeParse([{ id: 'jabon-arcilla', quantity: 2 }]).success
    ).toBe(true);
    expect(
      storedCartSchema.safeParse([{ id: 'jabon-arcilla', quantity: -5 }]).success
    ).toBe(false);
    expect(
      storedCartSchema.safeParse([{ id: 'jabon-arcilla', quantity: 999 }]).success
    ).toBe(false);
    expect(
      storedCartSchema.safeParse([{ id: '../evil', quantity: 1 }]).success
    ).toBe(false);
  });

  it('couponCodeSchema rechaza payloads de prototipo y caracteres inválidos', () => {
    expect(couponCodeSchema.safeParse(' casaver10 ').data).toBe('CASAVER10');
    expect(couponCodeSchema.safeParse('__proto__').success).toBe(false);
    expect(couponCodeSchema.safeParse('constructor').success).toBe(false);
    expect(couponCodeSchema.safeParse('prototype').success).toBe(false);
    expect(couponCodeSchema.safeParse('<script>').success).toBe(false);
  });

  it('checkoutFormSchema valida campos obligatorios, CP de 5 dígitos y estado permitido', () => {
    const valid = checkoutFormSchema.safeParse({
      email: 'cliente@casaverum.mx',
      firstName: 'María',
      lastName: 'García',
      phone: '55 1234 5678',
      street: 'Av. Reforma',
      extNumber: '123',
      colonia: 'Roma Norte',
      postalCode: '06700',
      city: 'Cuauhtémoc',
      state: 'Ciudad de México',
    });
    expect(valid.success).toBe(true);

    const invalidZip = checkoutFormSchema.safeParse({
      email: 'cliente@casaverum.mx',
      firstName: 'María',
      lastName: 'García',
      phone: '55 1234 5678',
      street: 'Av. Reforma',
      extNumber: '123',
      colonia: 'Roma Norte',
      postalCode: 'ABCDE',
      city: 'Cuauhtémoc',
      state: 'Ciudad de México',
    });
    expect(invalidZip.success).toBe(false);
  });

  it('cardFormSchema valida Luhn y longitud de CVV según marca', () => {
    expect(
      cardFormSchema.safeParse({
        number: '4242 4242 4242 4242',
        name: 'MARIA GARCIA',
        expiry: '12/29',
        cvv: '123',
      }).success
    ).toBe(true);

    expect(
      cardFormSchema.safeParse({
        number: '4242 4242 4242 4243',
        name: 'MARIA GARCIA',
        expiry: '12/29',
        cvv: '123',
      }).success
    ).toBe(false);
  });

  it('newsletterSchema bloquea bots que llenen el campo honeypot', () => {
    expect(
      newsletterSchema.safeParse({ email: 'hola@casaverum.mx', website: '' })
        .success
    ).toBe(true);
    expect(
      newsletterSchema.safeParse({
        email: 'bot@spam.test',
        website: 'https://spam.example',
      }).success
    ).toBe(false);
  });

  it('chatMessageSchema sanitiza y acota mensajes', () => {
    const res = chatMessageSchema.safeParse('  Hola\u0007 Aura  ');
    expect(res.success).toBe(true);
    expect(res.data).toBe('Hola Aura');
    expect(chatMessageSchema.safeParse('   ').success).toBe(false);
  });
});
