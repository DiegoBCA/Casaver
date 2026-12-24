/**
 * Capa de persistencia de pedidos en Cloudflare D1 con consultas 100% parametrizadas.
 */

function parseJsonSafe(raw, fallback) {
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export async function createOrderRecord(db, order) {
  if (!db) {
    return { persisted: false };
  }

  const nowIso = order.createdAt || new Date().toISOString();
  const customerName = `${order.customer.firstName} ${order.customer.lastName}`.trim();

  await db
    .prepare(
      `INSERT INTO orders (
        id, status, payment_method, payment_provider,
        mp_preference_id, mp_payment_id, mp_payment_method_id,
        currency, subtotal_cents, discount_cents, shipping_cents, total_cents,
        shipping_method, coupon_code,
        customer_name, customer_email, customer_phone,
        shipping_address_json, items_json,
        customer_email_sent, merchant_email_sent,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?)`
    )
    .bind(
      order.id,
      order.status || 'pending',
      order.paymentMethod,
      order.paymentProvider || 'mercadopago',
      order.mpPreferenceId || null,
      order.mpPaymentId || null,
      order.mpPaymentMethodId || null,
      order.currency || 'MXN',
      Math.round((order.subtotal || 0) * 100),
      Math.round((order.discount || 0) * 100),
      Math.round((order.shippingCost || 0) * 100),
      Math.round((order.total || 0) * 100),
      order.shippingMethod || 'standard',
      order.couponCode || null,
      customerName,
      order.customer.email,
      order.customer.phone,
      JSON.stringify(order.customer),
      JSON.stringify(order.items || []),
      nowIso,
      nowIso
    )
    .run();

  return { persisted: true };
}

export async function getOrderById(db, orderId) {
  if (!db || !orderId) return null;

  const row = await db
    .prepare('SELECT * FROM orders WHERE id = ? LIMIT 1')
    .bind(orderId)
    .first();

  if (!row) return null;

  const customer = parseJsonSafe(row.shipping_address_json, {
    firstName: row.customer_name,
    lastName: '',
    email: row.customer_email,
    phone: row.customer_phone,
  });

  const items = parseJsonSafe(row.items_json, []);

  return {
    id: row.id,
    status: row.status,
    paymentMethod: row.payment_method,
    paymentProvider: row.payment_provider,
    mpPreferenceId: row.mp_preference_id,
    mpPaymentId: row.mp_payment_id,
    mpPaymentMethodId: row.mp_payment_method_id,
    currency: row.currency,
    subtotal: Number((row.subtotal_cents / 100).toFixed(2)),
    discount: Number((row.discount_cents / 100).toFixed(2)),
    shippingCost: Number((row.shipping_cents / 100).toFixed(2)),
    total: Number((row.total_cents / 100).toFixed(2)),
    shippingMethod: row.shipping_method,
    couponCode: row.coupon_code,
    customer,
    items,
    customerEmailSent: row.customer_email_sent === 1,
    merchantEmailSent: row.merchant_email_sent === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function updateOrderPaymentStatus(
  db,
  { orderId, status, mpPaymentId = null, mpPaymentMethodId = null }
) {
  if (!db || !orderId) return { updated: false };

  const nowIso = new Date().toISOString();
  const result = await db
    .prepare(
      `UPDATE orders
       SET status = ?,
           mp_payment_id = COALESCE(?, mp_payment_id),
           mp_payment_method_id = COALESCE(?, mp_payment_method_id),
           updated_at = ?
       WHERE id = ?`
    )
    .bind(status, mpPaymentId, mpPaymentMethodId, nowIso, orderId)
    .run();

  return { updated: (result?.meta?.changes || 0) > 0 };
}

/**
 * Reclama de forma atómica el derecho de enviar los correos de la orden
 * para evitar envíos duplicados ante concurrencia entre webhook y retorno del usuario.
 */
export async function claimOrderEmailDispatch(db, orderId) {
  if (!db || !orderId) {
    return true;
  }

  const nowIso = new Date().toISOString();
  const result = await db
    .prepare(
      `UPDATE orders
       SET customer_email_sent = 1,
           merchant_email_sent = 1,
           updated_at = ?
       WHERE id = ? AND customer_email_sent = 0`
    )
    .bind(nowIso, orderId)
    .run();

  return (result?.meta?.changes || 0) > 0;
}
