import { products as defaultProducts } from '../../src/data/products.js';
import { slugifyProductId } from '../../src/utils/security.js';
import { getOrderById } from './ordersDb.js';

const CATEGORY_SLUG_MAP = new Map([
  ['Jabones Botánicos', 'jabones'],
  ['Esencias & Elixires', 'esencias'],
  ['Tisanas Sagradas', 'tisanas'],
  ['Kits Elementales', 'kits'],
]);

function parseJsonSafe(raw, fallback) {
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function normalizeDefaultProduct(product) {
  return {
    ...product,
    costNumeric: Number(product.costNumeric || 0),
    active: product.active !== false,
  };
}

function mapProductRow(row) {
  const priceNumeric = Number((row.price_cents / 100).toFixed(2));
  const costNumeric = Number((row.cost_cents / 100).toFixed(2));
  return {
    id: row.id,
    name: row.name,
    title: row.name,
    price: `$${priceNumeric} MXN`,
    priceNumeric,
    costNumeric,
    category: row.category,
    categorySlug: row.category_slug,
    description: row.description || '',
    details: row.details || '',
    ingredients: row.ingredients || '',
    benefits: parseJsonSafe(row.benefits_json, []),
    ritual: row.ritual || '',
    image: row.image || null,
    badge: row.badge || null,
    rating: Number(row.rating ?? 5.0),
    reviewsCount: Number(row.reviews_count ?? 0),
    stock: Number(row.stock ?? 0),
    active: row.active === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function generateShortCryptoSuffix() {
  const bytes = new Uint8Array(2);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function seedProductsIfEmpty(db) {
  if (!db) return;
  const countRow = await db
    .prepare('SELECT COUNT(*) AS count FROM products')
    .first();

  if (Number(countRow?.count || 0) > 0) {
    return;
  }

  const nowIso = new Date().toISOString();
  for (const item of defaultProducts) {
    await db
      .prepare(
        `INSERT OR IGNORE INTO products (
          id, name, category, category_slug,
          price_cents, cost_cents, stock, active,
          description, details, ingredients, benefits_json, ritual,
          image, badge, rating, reviews_count, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, 0, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        item.id,
        item.name,
        item.category,
        item.categorySlug || CATEGORY_SLUG_MAP.get(item.category) || 'botanica',
        Math.round((item.priceNumeric || 0) * 100),
        Number(item.stock ?? 0),
        item.description || '',
        item.details || '',
        item.ingredients || '',
        JSON.stringify(item.benefits || []),
        item.ritual || '',
        item.image || null,
        item.badge || null,
        Number(item.rating ?? 5.0),
        Number(item.reviewsCount ?? 0),
        nowIso,
        nowIso
      )
      .run();
  }
}

export async function listProducts(db, { includeInactive = false } = {}) {
  if (!db) {
    const base = defaultProducts.map(normalizeDefaultProduct);
    return includeInactive ? base : base.filter((p) => p.active);
  }

  await seedProductsIfEmpty(db);

  const sql = includeInactive
    ? 'SELECT * FROM products ORDER BY created_at ASC, name ASC'
    : 'SELECT * FROM products WHERE active = 1 ORDER BY created_at ASC, name ASC';

  const result = await db.prepare(sql).all();
  return (result?.results || []).map(mapProductRow);
}

export async function upsertProduct(db, productInput, { isNew = false } = {}) {
  if (!db) {
    throw new Error('Base de datos D1 no configurada.');
  }

  await seedProductsIfEmpty(db);

  let productId =
    typeof productInput.id === 'string' && productInput.id.trim()
      ? productInput.id.trim()
      : slugifyProductId(productInput.name);

  if (isNew && !productInput.id) {
    const existing = await db
      .prepare('SELECT id FROM products WHERE id = ? LIMIT 1')
      .bind(productId)
      .first();
    if (existing) {
      productId = `${productId.slice(0, 54)}-${generateShortCryptoSuffix()}`;
    }
  }

  const nowIso = new Date().toISOString();
  const categorySlug =
    CATEGORY_SLUG_MAP.get(productInput.category) || 'botanica';
  const priceCents = Math.round(Number(productInput.priceNumeric) * 100);
  const costCents = Math.round(Number(productInput.costNumeric || 0) * 100);

  await db
    .prepare(
      `INSERT INTO products (
        id, name, category, category_slug,
        price_cents, cost_cents, stock, active,
        description, details, ingredients, benefits_json, ritual,
        image, badge, rating, reviews_count, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 5.0, 0, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        name = excluded.name,
        category = excluded.category,
        category_slug = excluded.category_slug,
        price_cents = excluded.price_cents,
        cost_cents = excluded.cost_cents,
        stock = excluded.stock,
        active = excluded.active,
        description = excluded.description,
        details = excluded.details,
        ingredients = excluded.ingredients,
        ritual = excluded.ritual,
        image = excluded.image,
        badge = excluded.badge,
        updated_at = excluded.updated_at`
    )
    .bind(
      productId,
      productInput.name,
      productInput.category,
      categorySlug,
      priceCents,
      costCents,
      Number(productInput.stock ?? 0),
      productInput.active === false ? 0 : 1,
      productInput.description || '',
      productInput.details || '',
      productInput.ingredients || '',
      JSON.stringify([]),
      productInput.ritual || '',
      productInput.image || null,
      productInput.badge || null,
      nowIso,
      nowIso
    )
    .run();

  const saved = await db
    .prepare('SELECT * FROM products WHERE id = ? LIMIT 1')
    .bind(productId)
    .first();

  return saved ? mapProductRow(saved) : null;
}

export async function deleteProduct(db, id) {
  if (!db) {
    throw new Error('Base de datos D1 no configurada.');
  }
  const result = await db
    .prepare('DELETE FROM products WHERE id = ?')
    .bind(id)
    .run();
  return { deleted: (result?.meta?.changes || 0) > 0 };
}

export async function listExpenses(db) {
  if (!db) return [];
  const result = await db
    .prepare(
      'SELECT * FROM expenses ORDER BY expense_date DESC, created_at DESC LIMIT 500'
    )
    .all();

  return (result?.results || []).map((row) => ({
    id: row.id,
    description: row.description,
    category: row.category,
    amount: Number((row.amount_cents / 100).toFixed(2)),
    expenseDate: row.expense_date,
    notes: row.notes || '',
    createdAt: row.created_at,
  }));
}

export async function createExpense(db, expenseInput) {
  if (!db) {
    throw new Error('Base de datos D1 no configurada.');
  }

  const nowIso = new Date().toISOString();
  const id = `EXP-${Date.now().toString(36).toUpperCase()}-${generateShortCryptoSuffix().toUpperCase()}`;

  await db
    .prepare(
      `INSERT INTO expenses (
        id, description, category, amount_cents, expense_date, notes, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      id,
      expenseInput.description,
      expenseInput.category,
      Math.round(Number(expenseInput.amount) * 100),
      expenseInput.expenseDate,
      expenseInput.notes || '',
      nowIso
    )
    .run();

  return {
    id,
    description: expenseInput.description,
    category: expenseInput.category,
    amount: Number(Number(expenseInput.amount).toFixed(2)),
    expenseDate: expenseInput.expenseDate,
    notes: expenseInput.notes || '',
    createdAt: nowIso,
  };
}

export async function deleteExpense(db, id) {
  if (!db) {
    throw new Error('Base de datos D1 no configurada.');
  }
  const result = await db
    .prepare('DELETE FROM expenses WHERE id = ?')
    .bind(id)
    .run();
  return { deleted: (result?.meta?.changes || 0) > 0 };
}

export async function listOrdersAdmin(db, { limit = 200 } = {}) {
  if (!db) return [];
  const result = await db
    .prepare('SELECT * FROM orders ORDER BY created_at DESC LIMIT ?')
    .bind(limit)
    .all();

  return (result?.results || []).map((row) => ({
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
    customer: parseJsonSafe(row.shipping_address_json, {
      firstName: row.customer_name,
      lastName: '',
      email: row.customer_email,
      phone: row.customer_phone,
    }),
    items: parseJsonSafe(row.items_json, []),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
}

export async function getOrderAdminById(db, orderId) {
  return getOrderById(db, orderId);
}

/**
 * Calcula métricas financieras reales (ventas aprobadas, COGS, gastos operativos y ganancia neta).
 */
export function computeDashboardMetrics({
  orders = [],
  expenses = [],
  products = [],
}) {
  const costByProductId = new Map(
    products.map((p) => [p.id, Number(p.costNumeric || 0)])
  );

  let totalRevenue = 0;
  let approvedCount = 0;
  let cogsTotal = 0;
  let pendingRevenue = 0;
  let pendingCount = 0;

  for (const order of orders) {
    const orderTotal = Number(order.total || 0);
    if (order.status === 'approved' || order.status === 'shipped') {
      totalRevenue += orderTotal;
      approvedCount += 1;
      for (const item of order.items || []) {
        const unitCost = costByProductId.get(item.id) || 0;
        cogsTotal += unitCost * Number(item.quantity || 0);
      }
    } else if (
      order.status === 'pending' ||
      order.status === 'in_process' ||
      order.status === 'pending_payment'
    ) {
      pendingRevenue += orderTotal;
      pendingCount += 1;
    }
  }

  let expensesTotal = 0;
  const categoryTotals = new Map();
  for (const expense of expenses) {
    const amount = Number(expense.amount || 0);
    expensesTotal += amount;
    const cat = expense.category || 'Otros';
    categoryTotals.set(cat, (categoryTotals.get(cat) || 0) + amount);
  }

  const expensesByCategory = Array.from(categoryTotals.entries())
    .map(([category, amount]) => ({
      category,
      amount: Number(amount.toFixed(2)),
    }))
    .sort((a, b) => b.amount - a.amount);

  const netProfit = Number((totalRevenue - cogsTotal - expensesTotal).toFixed(2));
  const netMarginPercent =
    totalRevenue > 0
      ? Number(((netProfit / totalRevenue) * 100).toFixed(1))
      : 0;

  const activeProductsCount = products.filter((p) => p.active !== false).length;
  const lowStockCount = products.filter(
    (p) => p.active !== false && Number(p.stock || 0) <= 5
  ).length;

  return {
    totalRevenue: Number(totalRevenue.toFixed(2)),
    approvedCount,
    cogsTotal: Number(cogsTotal.toFixed(2)),
    pendingRevenue: Number(pendingRevenue.toFixed(2)),
    pendingCount,
    expensesTotal: Number(expensesTotal.toFixed(2)),
    expensesByCategory,
    netProfit,
    netMarginPercent,
    activeProductsCount,
    lowStockCount,
  };
}
