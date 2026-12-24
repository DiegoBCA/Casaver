/**
 * ═══════════════════════════════════════════════════════════════════════
 * CASA VERUM — Reglas de Comercio Compartidas (Frontend + Backend)
 * ═══════════════════════════════════════════════════════════════════════
 * Fuente única de verdad en ESM puro (sin dependencias de Vite ni navegador).
 */

function freezeDeep(target, seen = new WeakSet()) {
  if (target === null || typeof target !== 'object' || seen.has(target)) {
    return target;
  }
  seen.add(target);
  for (const key of Reflect.ownKeys(target)) {
    const value = Reflect.get(target, key);
    if (value !== null && typeof value === 'object') {
      freezeDeep(value, seen);
    }
  }
  return Object.freeze(target);
}

export const CURRENCY = 'MXN';
export const MAX_QTY_PER_ITEM = 20;

export const SHIPPING_RULES = freezeDeep({
  // Monto mínimo de compra para que el envío sea 100% GRATIS
  freeShippingThreshold: 1200,
  // Costo del envío estándar nacional (3 a 5 días hábiles)
  standardShippingCost: 150,
  // Costo del envío express prioritario (1 a 2 días hábiles)
  expressShippingCost: 220,
  // Paqueterías con las que trabajas
  couriers: ['Estafeta', 'FedEx', 'DHL Express'],
});

export const COUPONS = freezeDeep({
  CASAVER10: {
    code: 'CASAVER10',
    type: 'percent',
    value: 0.1,
    label: '10% de descuento de bienvenida',
    active: true,
  },
  RITUAL: {
    code: 'RITUAL',
    type: 'percent',
    value: 0.15,
    label: '15% de descuento en rituales',
    active: true,
  },
  BIENVENIDA: {
    code: 'BIENVENIDA',
    type: 'fixed',
    value: 100,
    label: '$100 MXN de regalo',
    active: true,
  },
});
