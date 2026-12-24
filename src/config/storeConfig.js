import { deepFreeze, sanitizeText } from '../utils/security';
import { COUPONS, CURRENCY, SHIPPING_RULES } from '../../shared/commerceRules';

/**
 * ═══════════════════════════════════════════════════════════════════════
 * CASA VERUM — Panel de Configuración General de la Tienda
 * ═══════════════════════════════════════════════════════════════════════
 * Lee overrides opcionales desde variables públicas `VITE_*` y congela
 * profundamente la configuración para prevenir mutaciones en tiempo de ejecución.
 */

const ALLOWED_PAYMENT_PROVIDERS = new Set(['simulated', 'mercadopago', 'stripe']);

function normalizePhoneDigits(raw, fallback) {
  const digits = String(raw || '').replace(/\D/g, '');
  return /^\d{10,15}$/.test(digits) ? digits : fallback;
}

function resolvePaymentProvider(rawProvider) {
  const clean = sanitizeText(rawProvider, 24).toLowerCase();
  return ALLOWED_PAYMENT_PROVIDERS.has(clean) ? clean : 'simulated';
}

const env = typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env : {};

export const STORE_CONFIG = deepFreeze({
  // ─── 1. DATOS DE LA MARCA & CONTACTO ───
  brand: {
    name: sanitizeText(env.VITE_STORE_NAME || 'Casa Verum', 80),
    tagline: 'Productos Naturales · Puros · Auténticos',
    supportEmail: sanitizeText(env.VITE_SUPPORT_EMAIL || 'contacto@casaverum.mx', 120),
    supportPhone: sanitizeText(env.VITE_SUPPORT_PHONE || '+52 222 429 6495', 30),
  },

  // ─── 2. WHATSAPP CONCIERGE (PEDIDOS DIRECTOS) ───
  whatsapp: {
    phoneNumber: normalizePhoneDigits(env.VITE_WHATSAPP_PHONE, '522224296495'),
    agentName: 'Casa Verum',
    customWelcomeMessage: '¡Hola Casa Verum! ✨ Deseo realizar un pedido de los siguientes productos:',
  },

  // ─── 3. REGLAS Y COSTOS DE ENVÍO (MXN) ───
  shipping: SHIPPING_RULES,

  // ─── 4. CUPONES Y PROMOCIONES ACTIVAS ───
  coupons: COUPONS,

  // ─── 5. DATOS BANCARIOS PARA TRANSFERENCIA (SPEI) ───
  bankTransfer: {
    bankName: sanitizeText(env.VITE_BANK_NAME || 'BBVA México', 60),
    beneficiary: sanitizeText(env.VITE_BANK_BENEFICIARY || 'Casa Verum S.A. de C.V.', 100),
    clabe: normalizePhoneDigits(env.VITE_BANK_CLABE, '012180001234567890').padEnd(18, '0').slice(0, 18),
    instructions: 'Transfiere el monto exacto usando tu número de orden como concepto.',
  },

  // ─── 6. PASARELAS DE PAGO (MERCADO PAGO CHECKOUT PRO / STRIPE) ───
  payments: {
    currency: CURRENCY,
    provider: resolvePaymentProvider(env.VITE_PAYMENT_PROVIDER),
    mercadoPagoPublicKey: sanitizeText(env.VITE_MERCADOPAGO_PUBLIC_KEY || 'TEST-xxxx-xxxx-xxxx', 120),
    stripePublicKey: sanitizeText(env.VITE_STRIPE_PUBLIC_KEY || 'pk_test_xxxx', 120),
  },
});
