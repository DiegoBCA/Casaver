import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
} from 'react';
import { STORE_CONFIG } from '../config/storeConfig';
import { useCatalog } from './CatalogContext';
import {
  createRateLimiter,
  generateSecureOrderId,
  sanitizeImageUrl,
  sanitizeText,
  secureSessionStore,
} from '../utils/security';
import {
  couponCodeSchema,
  sessionOrderSchema,
  storedCartSchema,
} from '../utils/validation';

const CartContext = createContext();

const COUPONS = STORE_CONFIG.coupons;
const FREE_SHIPPING_THRESHOLD = STORE_CONFIG.shipping.freeShippingThreshold;
const STANDARD_SHIPPING_PRICE = STORE_CONFIG.shipping.standardShippingCost;
const EXPRESS_SHIPPING_PRICE = STORE_CONFIG.shipping.expressShippingCost;

const MAX_QTY_PER_ITEM = 20;
const ORDER_SESSION_TTL_MS = 30 * 60 * 1000;
const SESSION_ORDER_KEY = 'casaver_last_order';
const DEV_ORDERS_STORAGE_KEY = 'casaver_dev_orders';

const couponRateLimiter = createRateLimiter({ maxAttempts: 5, windowMs: 60_000 });

function resolveAuthoritativeItem(productMap, id, requestedQty) {
  const product = productMap.get(id);
  if (!product) return null;

  const maxAllowed = Math.min(product.stock ?? MAX_QTY_PER_ITEM, MAX_QTY_PER_ITEM);
  if (maxAllowed <= 0) return null;

  const parsedQty = Number.parseInt(requestedQty, 10);
  if (!Number.isFinite(parsedQty) || parsedQty < 1) return null;

  const safeQty = Math.min(parsedQty, maxAllowed);

  return {
    id: product.id,
    name: sanitizeText(product.name || product.title, 160),
    price: product.priceNumeric,
    image: sanitizeImageUrl(product.image, [], { allowAnyHttps: true }),
    category: sanitizeText(product.category, 80),
    quantity: safeQty,
  };
}

function loadInitialCart(productMap) {
  try {
    const raw = localStorage.getItem('casaver_cart');
    if (!raw) return [];
    const parsedJson = JSON.parse(raw);
    const validated = storedCartSchema.safeParse(parsedJson);
    if (!validated.success) {
      localStorage.removeItem('casaver_cart');
      return [];
    }

    const deduped = new Map();
    for (const entry of validated.data) {
      const existing = deduped.get(entry.id);
      const nextQty = (existing ? existing.quantity : 0) + entry.quantity;
      const item = resolveAuthoritativeItem(productMap, entry.id, nextQty);
      if (item) {
        deduped.set(entry.id, item);
      }
    }
    return Array.from(deduped.values());
  } catch {
    return [];
  }
}

function resolveValidCoupon(rawCode) {
  const parsed = couponCodeSchema.safeParse(rawCode);
  if (!parsed.success) return null;

  const code = parsed.data;
  if (!Object.hasOwn(COUPONS, code)) return null;

  const coupon = Reflect.get(COUPONS, code);
  if (!coupon || coupon.active !== true) return null;

  return {
    code,
    type: coupon.type,
    value: coupon.value,
    label: coupon.label,
    active: true,
  };
}

function loadInitialCoupon() {
  try {
    const raw = localStorage.getItem('casaver_coupon');
    if (!raw) return null;
    // Soportar migración desde string JSON o objeto heredado
    let candidate = raw;
    try {
      const parsed = JSON.parse(raw);
      if (typeof parsed === 'string') {
        candidate = parsed;
      } else if (parsed && typeof parsed === 'object' && typeof parsed.code === 'string') {
        candidate = parsed.code;
      }
    } catch {
      // raw ya es un string simple
    }
    const validCoupon = resolveValidCoupon(candidate);
    if (!validCoupon) {
      localStorage.removeItem('casaver_coupon');
    }
    return validCoupon;
  } catch {
    return null;
  }
}

function loadInitialOrder() {
  const cached = secureSessionStore.get(SESSION_ORDER_KEY);
  if (!cached) return null;
  const validated = sessionOrderSchema.safeParse(cached);
  if (!validated.success) {
    secureSessionStore.remove(SESSION_ORDER_KEY);
    return null;
  }
  return validated.data;
}

export function CartProvider({ children }) {
  const { productMap } = useCatalog();
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [cartItems, setCartItems] = useState(() => loadInitialCart(productMap));
  const [appliedCoupon, setAppliedCoupon] = useState(loadInitialCoupon);
  const [shippingMethod, setShippingMethodState] = useState('standard');
  const [lastOrder, setLastOrder] = useState(loadInitialOrder);

  // Purgar cualquier PII heredada en localStorage de versiones anteriores
  useEffect(() => {
    try {
      localStorage.removeItem('casaver_last_order');
    } catch {
      // ignore storage errors
    }
  }, []);

  // Persistir únicamente { id, quantity } en localStorage para evitar manipulación de precios
  useEffect(() => {
    try {
      const minimalCart = cartItems.map((item) => ({
        id: item.id,
        quantity: item.quantity,
      }));
      localStorage.setItem('casaver_cart', JSON.stringify(minimalCart));
    } catch {
      // ignore storage quota errors
    }
  }, [cartItems]);

  // Persistir únicamente el código de cupón validado
  useEffect(() => {
    try {
      if (appliedCoupon?.code) {
        localStorage.setItem('casaver_coupon', JSON.stringify(appliedCoupon.code));
      } else {
        localStorage.removeItem('casaver_coupon');
      }
    } catch {
      // ignore storage errors
    }
  }, [appliedCoupon]);

  const openCart = useCallback(() => setIsCartOpen(true), []);
  const closeCart = useCallback(() => setIsCartOpen(false), []);

  const setShippingMethod = useCallback((method) => {
    if (method === 'standard' || method === 'express') {
      setShippingMethodState(method);
    }
  }, []);

  const addToCart = useCallback(
    (product, qty = 1) => {
      if (!product || typeof product.id !== 'string') return;
      const requested = Number.parseInt(qty, 10);
      if (!Number.isFinite(requested) || requested < 1) return;

      setCartItems((prevItems) => {
        const existing = prevItems.find((item) => item.id === product.id);
        const nextQty = (existing ? existing.quantity : 0) + requested;
        const authoritativeItem = resolveAuthoritativeItem(
          productMap,
          product.id,
          nextQty
        );
        if (!authoritativeItem) return prevItems;

        if (existing) {
          return prevItems.map((item) =>
            item.id === product.id ? authoritativeItem : item
          );
        }
        return [...prevItems, authoritativeItem];
      });
      setIsCartOpen(true);
    },
    [productMap]
  );

  const removeFromCart = useCallback((id) => {
    setCartItems((prevItems) => prevItems.filter((item) => item.id !== id));
  }, []);

  const updateQuantity = useCallback(
    (id, amount) => {
      const delta = Number.parseInt(amount, 10);
      if (!Number.isFinite(delta) || delta === 0) return;

      setCartItems((prevItems) =>
        prevItems
          .map((item) => {
            if (item.id !== id) return item;
            const nextQty = item.quantity + delta;
            if (nextQty <= 0) return null;
            return resolveAuthoritativeItem(productMap, id, nextQty);
          })
          .filter(Boolean)
      );
    },
    [productMap]
  );

  const clearCart = useCallback(() => {
    setCartItems([]);
    setAppliedCoupon(null);
    try {
      localStorage.removeItem('casaver_cart');
      localStorage.removeItem('casaver_coupon');
    } catch {
      // ignore storage errors
    }
  }, []);

  const clearLastOrder = useCallback(() => {
    setLastOrder(null);
    secureSessionStore.remove(SESSION_ORDER_KEY);
  }, []);

  // Recalcular siempre subtotal desde precios autoritativos del catálogo activo
  const cartSubtotal = cartItems.reduce((total, item) => {
    const authoritative = productMap.get(item.id);
    if (!authoritative) return total;
    return total + authoritative.priceNumeric * item.quantity;
  }, 0);

  // Cálculo de descuento con cupón verificado
  let discountAmount = 0;
  if (appliedCoupon && cartSubtotal > 0) {
    const verifiedCoupon = resolveValidCoupon(appliedCoupon.code);
    if (verifiedCoupon) {
      if (verifiedCoupon.type === 'percent') {
        discountAmount = Math.round(cartSubtotal * verifiedCoupon.value);
      } else if (verifiedCoupon.type === 'fixed') {
        discountAmount = Math.min(cartSubtotal, verifiedCoupon.value);
      }
    }
  }

  // Cálculo de envío
  const isFreeShipping = cartSubtotal >= FREE_SHIPPING_THRESHOLD;
  const shippingCost =
    cartItems.length === 0
      ? 0
      : shippingMethod === 'express'
        ? EXPRESS_SHIPPING_PRICE
        : isFreeShipping
          ? 0
          : STANDARD_SHIPPING_PRICE;

  const freeShippingRemaining = Math.max(0, FREE_SHIPPING_THRESHOLD - cartSubtotal);
  const finalTotal = Math.max(0, cartSubtotal - discountAmount + shippingCost);

  // Aplicación de cupón con rate limiting anti-fuerza bruta
  const applyCoupon = useCallback((code) => {
    const rateCheck = couponRateLimiter.check();
    if (!rateCheck.allowed) {
      const waitSeconds = Math.max(1, Math.ceil(rateCheck.retryAfterMs / 1000));
      return {
        success: false,
        message: `Demasiados intentos. Espera ${waitSeconds}s antes de probar otro cupón.`,
      };
    }

    const validCoupon = resolveValidCoupon(code);
    if (validCoupon) {
      couponRateLimiter.reset();
      setAppliedCoupon(validCoupon);
      return {
        success: true,
        message: `Cupón ${validCoupon.code} aplicado con éxito`,
      };
    }

    return { success: false, message: 'Código de cupón inválido o expirado' };
  }, []);

  const removeCoupon = useCallback(() => {
    setAppliedCoupon(null);
  }, []);

  // Guardar orden pendiente o confirmada en sessionStorage con TTL de 30 minutos
  const savePendingOrder = useCallback(
    (orderData, { clearCartNow = false } = {}) => {
      const safeItems = cartItems
        .map((item) => {
          const auth = productMap.get(item.id);
          if (!auth) return null;
          return {
            id: auth.id,
            name: auth.name,
            price: auth.priceNumeric,
            quantity: item.quantity,
            image: sanitizeImageUrl(auth.image, [], { allowAnyHttps: true }),
          };
        })
        .filter(Boolean);

      const safeOrder = {
        id:
          typeof orderData?.id === 'string' && orderData.id.trim()
            ? sanitizeText(orderData.id, 64)
            : generateSecureOrderId(),
        createdAt: new Date().toISOString(),
        customer: {
          firstName: sanitizeText(orderData?.customer?.firstName, 60),
          lastName: sanitizeText(orderData?.customer?.lastName, 60),
          email: sanitizeText(orderData?.customer?.email, 254),
          phone: sanitizeText(orderData?.customer?.phone, 24),
          street: sanitizeText(orderData?.customer?.street, 120),
          extNumber: sanitizeText(orderData?.customer?.extNumber, 30),
          colonia: sanitizeText(orderData?.customer?.colonia, 80),
          city: sanitizeText(orderData?.customer?.city, 80),
          state: sanitizeText(orderData?.customer?.state, 80),
          postalCode: sanitizeText(orderData?.customer?.postalCode, 10),
        },
        payment: {
          method: orderData?.payment?.method || 'mercadopago',
          status: orderData?.payment?.status || 'pending',
          lastFour: orderData?.payment?.lastFour
            ? String(orderData.payment.lastFour).replace(/\D/g, '').slice(-4)
            : null,
          cardBrand: orderData?.payment?.cardBrand
            ? sanitizeText(orderData.payment.cardBrand, 24)
            : null,
          transactionId: orderData?.payment?.transactionId
            ? sanitizeText(orderData.payment.transactionId, 64)
            : null,
          preferenceId: orderData?.payment?.preferenceId
            ? sanitizeText(orderData.payment.preferenceId, 120)
            : null,
          paymentMethodId: orderData?.payment?.paymentMethodId
            ? sanitizeText(orderData.payment.paymentMethodId, 40)
            : null,
          paymentTypeId: orderData?.payment?.paymentTypeId
            ? sanitizeText(orderData.payment.paymentTypeId, 40)
            : null,
          oxxoReference: orderData?.payment?.oxxoReference
            ? sanitizeText(orderData.payment.oxxoReference, 40)
            : null,
          provider: sanitizeText(orderData?.payment?.provider || 'simulated', 24),
        },
        items: safeItems,
        subtotal: cartSubtotal,
        discount: discountAmount,
        shippingCost,
        shippingMethod,
        total: finalTotal,
        coupon: appliedCoupon ? appliedCoupon.code : null,
      };

      setLastOrder(safeOrder);
      secureSessionStore.set(SESSION_ORDER_KEY, safeOrder, ORDER_SESSION_TTL_MS);

      // En desarrollo local sin Wrangler, reflejar órdenes en el Dashboard local
      if (import.meta.env.DEV && typeof localStorage !== 'undefined') {
        try {
          const existing = JSON.parse(
            localStorage.getItem(DEV_ORDERS_STORAGE_KEY) || '[]'
          );
          const list = Array.isArray(existing) ? existing : [];
          const devOrder = {
            id: safeOrder.id,
            status:
              safeOrder.payment.status === 'simulated'
                ? 'approved'
                : safeOrder.payment.status,
            paymentMethod: safeOrder.payment.method,
            paymentProvider: safeOrder.payment.provider,
            mpPaymentId: safeOrder.payment.transactionId,
            currency: 'MXN',
            subtotal: safeOrder.subtotal,
            discount: safeOrder.discount,
            shippingCost: safeOrder.shippingCost,
            total: safeOrder.total,
            shippingMethod: safeOrder.shippingMethod,
            couponCode: safeOrder.coupon,
            customer: safeOrder.customer,
            items: safeOrder.items,
            createdAt: safeOrder.createdAt,
            updatedAt: safeOrder.createdAt,
          };
          const filtered = list.filter((o) => o.id !== devOrder.id);
          localStorage.setItem(
            DEV_ORDERS_STORAGE_KEY,
            JSON.stringify([devOrder, ...filtered].slice(0, 100))
          );
        } catch {
          // ignore local dev order mirror errors
        }
      }

      if (clearCartNow) {
        clearCart();
      }
      return safeOrder;
    },
    [
      appliedCoupon,
      cartItems,
      cartSubtotal,
      clearCart,
      discountAmount,
      finalTotal,
      productMap,
      shippingCost,
      shippingMethod,
    ]
  );

  // Finalizar orden tras verificación server-side de pago externo (ej. Mercado Pago)
  const finalizeExternalOrder = useCallback(
    ({
      paymentId,
      verifiedStatus,
      paymentMethodId = null,
      paymentTypeId = null,
      externalReference = null,
    }) => {
      const normalizedStatus =
        verifiedStatus === 'approved' ||
        verifiedStatus === 'pending' ||
        verifiedStatus === 'in_process' ||
        verifiedStatus === 'rejected'
          ? verifiedStatus
          : 'pending';

      setLastOrder((prev) => {
        if (!prev) return prev;
        if (externalReference && prev.id !== externalReference) {
          return prev;
        }
        const updated = {
          ...prev,
          payment: {
            ...prev.payment,
            status: normalizedStatus,
            transactionId: paymentId ? sanitizeText(paymentId, 64) : prev.payment?.transactionId,
            paymentMethodId: paymentMethodId
              ? sanitizeText(paymentMethodId, 40)
              : prev.payment?.paymentMethodId,
            paymentTypeId: paymentTypeId
              ? sanitizeText(paymentTypeId, 40)
              : prev.payment?.paymentTypeId,
          },
        };
        secureSessionStore.set(SESSION_ORDER_KEY, updated, ORDER_SESSION_TTL_MS);
        return updated;
      });

      if (
        normalizedStatus === 'approved' ||
        normalizedStatus === 'pending' ||
        normalizedStatus === 'in_process'
      ) {
        clearCart();
      }
    },
    [clearCart]
  );

  // Registrar orden directa (SPEI, WhatsApp o simulación) limpiando el carrito al instante
  const recordOrder = useCallback(
    (orderData) => savePendingOrder(orderData, { clearCartNow: true }),
    [savePendingOrder]
  );

  return (
    <CartContext.Provider
      value={{
        isCartOpen,
        openCart,
        closeCart,
        cartItems,
        addToCart,
        removeFromCart,
        updateQuantity,
        clearCart,
        cartTotalAmount: cartSubtotal,
        cartSubtotal,
        discountAmount,
        appliedCoupon,
        applyCoupon,
        removeCoupon,
        shippingMethod,
        setShippingMethod,
        shippingCost,
        isFreeShipping,
        freeShippingRemaining,
        freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
        finalTotal,
        savePendingOrder,
        finalizeExternalOrder,
        recordOrder,
        lastOrder,
        clearLastOrder,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export const useCart = () => useContext(CartContext);
