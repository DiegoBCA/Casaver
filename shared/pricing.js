import { products as defaultProducts } from '../src/data/products.js';
import {
  COUPONS,
  CURRENCY,
  MAX_QTY_PER_ITEM,
  SHIPPING_RULES,
} from './commerceRules.js';
import { couponCodeSchema } from '../src/utils/validation.js';
import { sanitizeImageUrl, sanitizeText } from '../src/utils/security.js';

function buildMpItems(resolvedItems, subtotal, discount) {
  if (discount <= 0) {
    return resolvedItems.map((item) => ({
      id: item.id,
      title: item.name,
      quantity: item.quantity,
      currency_id: CURRENCY,
      unit_price: item.price,
    }));
  }

  const subtotalCents = Math.round(subtotal * 100);
  const targetItemsCents = Math.max(
    resolvedItems.reduce((sum, item) => sum + item.quantity, 0),
    Math.round((subtotal - discount) * 100)
  );

  let allocatedCents = 0;
  const mpItems = [];

  for (let i = 0; i < resolvedItems.length; i += 1) {
    const item = resolvedItems[i];
    const isLast = i === resolvedItems.length - 1;
    const itemSubtotalCents = Math.round(item.price * 100) * item.quantity;

    const itemTotalCents = isLast
      ? targetItemsCents - allocatedCents
      : Math.max(
          item.quantity,
          Math.floor((itemSubtotalCents * targetItemsCents) / subtotalCents)
        );

    allocatedCents += itemTotalCents;

    const baseUnitCents = Math.floor(itemTotalCents / item.quantity);
    const remainderCents = itemTotalCents % item.quantity;

    if (remainderCents === 0) {
      mpItems.push({
        id: item.id,
        title: item.name,
        quantity: item.quantity,
        currency_id: CURRENCY,
        unit_price: Number((baseUnitCents / 100).toFixed(2)),
      });
    } else {
      const baseQty = item.quantity - remainderCents;
      if (baseQty > 0) {
        mpItems.push({
          id: item.id,
          title: item.name,
          quantity: baseQty,
          currency_id: CURRENCY,
          unit_price: Number((baseUnitCents / 100).toFixed(2)),
        });
      }
      mpItems.push({
        id: item.id,
        title: item.name,
        quantity: remainderCents,
        currency_id: CURRENCY,
        unit_price: Number(((baseUnitCents + 1) / 100).toFixed(2)),
      });
    }
  }

  return mpItems;
}

/**
 * Recalcula precios, descuentos, envío y partidas de Mercado Pago desde fuentes autoritativas.
 * Nunca confía en precios o totales enviados por el cliente.
 */
export function calculateAuthoritativeOrder({
  items,
  shippingMethod = 'standard',
  couponCode = null,
  catalogProducts = defaultProducts,
}) {
  const productMap = new Map(
    (Array.isArray(catalogProducts) ? catalogProducts : defaultProducts).map(
      (p) => [p.id, p]
    )
  );

  if (!Array.isArray(items) || items.length === 0 || items.length > 50) {
    throw new Error('El carrito debe contener al menos 1 producto válido.');
  }

  if (shippingMethod !== 'standard' && shippingMethod !== 'express') {
    throw new Error('Método de envío no válido.');
  }

  const quantityById = new Map();
  for (const entry of items) {
    if (!entry || typeof entry.id !== 'string') {
      throw new Error('Identificador de producto inválido.');
    }
    const product = productMap.get(entry.id);
    if (!product || product.active === false) {
      throw new Error(`Producto inexistente en catálogo: ${entry.id}`);
    }
    const qty = Number.parseInt(entry.quantity, 10);
    if (!Number.isFinite(qty) || qty < 1) {
      throw new Error(`Cantidad inválida para ${product.name}`);
    }
    const prevQty = quantityById.get(product.id) || 0;
    const maxAllowed = Math.min(product.stock ?? MAX_QTY_PER_ITEM, MAX_QTY_PER_ITEM);
    const nextQty = Math.min(prevQty + qty, maxAllowed);
    quantityById.set(product.id, nextQty);
  }

  const resolvedItems = [];
  let subtotal = 0;

  for (const [id, quantity] of quantityById.entries()) {
    const product = productMap.get(id);
    const unitPrice = product.priceNumeric;
    subtotal += unitPrice * quantity;
    resolvedItems.push({
      id: product.id,
      name: sanitizeText(product.name || product.title, 160),
      price: unitPrice,
      quantity,
      image: sanitizeImageUrl(product.image, [], { allowAnyHttps: true }),
    });
  }

  let appliedCoupon = null;
  let discount = 0;

  if (typeof couponCode === 'string' && couponCode.trim().length > 0) {
    const parsedCoupon = couponCodeSchema.safeParse(couponCode);
    if (parsedCoupon.success && Object.hasOwn(COUPONS, parsedCoupon.data)) {
      const candidate = Reflect.get(COUPONS, parsedCoupon.data);
      if (candidate && candidate.active === true) {
        appliedCoupon = {
          code: candidate.code,
          type: candidate.type,
          value: candidate.value,
          label: candidate.label,
        };
        if (candidate.type === 'percent') {
          discount = Math.round(subtotal * candidate.value);
        } else if (candidate.type === 'fixed') {
          discount = Math.min(subtotal, candidate.value);
        }
      }
    }
  }

  const isFreeShipping = subtotal >= SHIPPING_RULES.freeShippingThreshold;
  const shippingCost =
    shippingMethod === 'express'
      ? SHIPPING_RULES.expressShippingCost
      : isFreeShipping
        ? 0
        : SHIPPING_RULES.standardShippingCost;

  const total = Math.max(0, subtotal - discount + shippingCost);
  const mpItems = buildMpItems(resolvedItems, subtotal, discount);

  return {
    items: resolvedItems,
    mpItems,
    subtotal,
    discount,
    shippingCost,
    shippingMethod,
    total,
    currency: CURRENCY,
    appliedCoupon,
  };
}
