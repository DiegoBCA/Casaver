import { products as defaultProducts } from '../data/products';
import { slugifyProductId } from '../utils/security';

const DEV_PRODUCTS_KEY = 'casaver_dev_products';
const DEV_EXPENSES_KEY = 'casaver_dev_expenses';
const DEV_ORDERS_KEY = 'casaver_dev_orders';
const DEV_ADMIN_AUTH_KEY = 'casaver_dev_admin_auth';

const CATEGORY_SLUG_MAP = new Map([
  ['Jabones Botánicos', 'jabones'],
  ['Esencias & Elixires', 'esencias'],
  ['Tisanas Sagradas', 'tisanas'],
  ['Kits Elementales', 'kits'],
]);

function readLocalJson(key, fallback) {
  if (!import.meta.env.DEV || typeof localStorage === 'undefined') {
    return fallback;
  }
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeLocalJson(key, value) {
  if (!import.meta.env.DEV || typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore local dev storage errors
  }
}

function getLocalDevProducts() {
  const stored = readLocalJson(DEV_PRODUCTS_KEY, null);
  if (Array.isArray(stored) && stored.length > 0) {
    return stored;
  }
  const seeded = defaultProducts.map((p) => ({
    ...p,
    costNumeric: Number(p.costNumeric || 0),
    active: p.active !== false,
  }));
  writeLocalJson(DEV_PRODUCTS_KEY, seeded);
  return seeded;
}

function getLocalDevExpenses() {
  const stored = readLocalJson(DEV_EXPENSES_KEY, []);
  return Array.isArray(stored) ? stored : [];
}

function getLocalDevOrders() {
  const stored = readLocalJson(DEV_ORDERS_KEY, []);
  return Array.isArray(stored) ? stored : [];
}

function computeLocalMetrics({ orders, expenses, products }) {
  const costMap = new Map(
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
        cogsTotal += (costMap.get(item.id) || 0) * Number(item.quantity || 0);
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
  const catMap = new Map();
  for (const exp of expenses) {
    const amount = Number(exp.amount || 0);
    expensesTotal += amount;
    const cat = exp.category || 'Otros';
    catMap.set(cat, (catMap.get(cat) || 0) + amount);
  }

  const expensesByCategory = Array.from(catMap.entries())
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
    activeProductsCount: products.filter((p) => p.active !== false).length,
    lowStockCount: products.filter(
      (p) => p.active !== false && Number(p.stock || 0) <= 5
    ).length,
  };
}

async function apiFetch(path, options = {}) {
  const response = await fetch(path, {
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });
  return response;
}

export async function checkAdminSession() {
  try {
    const res = await apiFetch('/api/admin/me', { method: 'GET' });
    if (res.status === 404 && import.meta.env.DEV) {
      return {
        authenticated: Boolean(readLocalJson(DEV_ADMIN_AUTH_KEY, false)),
        localDevMode: true,
      };
    }
    if (res.ok) {
      return { authenticated: true, localDevMode: false };
    }
    return { authenticated: false, localDevMode: false };
  } catch {
    if (import.meta.env.DEV) {
      return {
        authenticated: Boolean(readLocalJson(DEV_ADMIN_AUTH_KEY, false)),
        localDevMode: true,
      };
    }
    return { authenticated: false, localDevMode: false };
  }
}

export async function loginAdmin(password) {
  const res = await apiFetch('/api/admin/login', {
    method: 'POST',
    body: JSON.stringify({ password }),
  });

  if (res.status === 404 && import.meta.env.DEV) {
    writeLocalJson(DEV_ADMIN_AUTH_KEY, true);
    return { authenticated: true, localDevMode: true };
  }

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(data?.error || 'No se pudo iniciar sesión.');
  }
  return { authenticated: true, localDevMode: false };
}

export async function logoutAdmin() {
  if (import.meta.env.DEV) {
    writeLocalJson(DEV_ADMIN_AUTH_KEY, false);
  }
  await apiFetch('/api/admin/logout', { method: 'POST' }).catch(() => {});
}

export async function fetchAdminOverview() {
  const res = await apiFetch('/api/admin/overview', { method: 'GET' });

  if (res.status === 404 && import.meta.env.DEV) {
    const products = getLocalDevProducts();
    const expenses = getLocalDevExpenses();
    const orders = getLocalDevOrders();
    return {
      localDevMode: true,
      dbConfigured: true,
      products,
      expenses,
      orders,
      metrics: computeLocalMetrics({ orders, expenses, products }),
    };
  }

  const data = await res.json().catch(() => null);
  if (!res.ok || !data) {
    throw new Error(data?.error || 'No se pudieron cargar las métricas.');
  }
  return { ...data, localDevMode: false };
}

export async function createAdminProduct(payload) {
  const res = await apiFetch('/api/admin/products', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

  if (res.status === 404 && import.meta.env.DEV) {
    const current = getLocalDevProducts();
    const baseId = slugifyProductId(payload.name);
    const id = current.some((p) => p.id === baseId)
      ? `${baseId}-${Date.now().toString(36).slice(-4)}`
      : baseId;
    const priceNumeric = Number(payload.priceNumeric);
    const created = {
      id,
      name: payload.name,
      title: payload.name,
      price: `$${priceNumeric} MXN`,
      priceNumeric,
      costNumeric: Number(payload.costNumeric || 0),
      category: payload.category,
      categorySlug: CATEGORY_SLUG_MAP.get(payload.category) || 'botanica',
      description: payload.description,
      details: payload.details || '',
      ingredients: payload.ingredients || '',
      benefits: [],
      ritual: payload.ritual || '',
      image: payload.image || null,
      badge: payload.badge || null,
      rating: 5.0,
      reviewsCount: 0,
      stock: Number(payload.stock ?? 0),
      active: payload.active !== false,
    };
    const next = [...current, created];
    writeLocalJson(DEV_PRODUCTS_KEY, next);
    return { product: created, localList: next };
  }

  const data = await res.json().catch(() => null);
  if (!res.ok || !data) {
    throw new Error(data?.error || 'No se pudo crear el producto.');
  }
  return { product: data.product };
}

export async function updateAdminProduct(id, payload) {
  const res = await apiFetch(`/api/admin/products/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });

  if (res.status === 404 && import.meta.env.DEV) {
    const current = getLocalDevProducts();
    const priceNumeric = Number(payload.priceNumeric);
    let updatedProduct = null;
    const next = current.map((p) => {
      if (p.id !== id) return p;
      updatedProduct = {
        ...p,
        name: payload.name,
        title: payload.name,
        price: `$${priceNumeric} MXN`,
        priceNumeric,
        costNumeric: Number(payload.costNumeric || 0),
        category: payload.category,
        categorySlug: CATEGORY_SLUG_MAP.get(payload.category) || p.categorySlug,
        description: payload.description,
        details: payload.details || '',
        ingredients: payload.ingredients || '',
        ritual: payload.ritual || '',
        image: payload.image || null,
        badge: payload.badge || null,
        stock: Number(payload.stock ?? 0),
        active: payload.active !== false,
      };
      return updatedProduct;
    });
    writeLocalJson(DEV_PRODUCTS_KEY, next);
    return { product: updatedProduct, localList: next };
  }

  const data = await res.json().catch(() => null);
  if (!res.ok || !data) {
    throw new Error(data?.error || 'No se pudo actualizar el producto.');
  }
  return { product: data.product };
}

export async function deleteAdminProduct(id) {
  const res = await apiFetch(`/api/admin/products/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });

  if (res.status === 404 && import.meta.env.DEV) {
    const current = getLocalDevProducts();
    const next = current.filter((p) => p.id !== id);
    writeLocalJson(DEV_PRODUCTS_KEY, next);
    return { deleted: true, localList: next };
  }

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(data?.error || 'No se pudo eliminar el producto.');
  }
  return data;
}

export async function createAdminExpense(payload) {
  const res = await apiFetch('/api/admin/expenses', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

  if (res.status === 404 && import.meta.env.DEV) {
    const current = getLocalDevExpenses();
    const created = {
      id: `EXP-${Date.now().toString(36).toUpperCase()}`,
      description: payload.description,
      category: payload.category,
      amount: Number(Number(payload.amount).toFixed(2)),
      expenseDate: payload.expenseDate,
      notes: payload.notes || '',
      createdAt: new Date().toISOString(),
    };
    writeLocalJson(DEV_EXPENSES_KEY, [created, ...current]);
    return { expense: created };
  }

  const data = await res.json().catch(() => null);
  if (!res.ok || !data) {
    throw new Error(data?.error || 'No se pudo registrar el gasto.');
  }
  return data;
}

export async function deleteAdminExpense(id) {
  const res = await apiFetch(`/api/admin/expenses/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });

  if (res.status === 404 && import.meta.env.DEV) {
    const current = getLocalDevExpenses();
    writeLocalJson(
      DEV_EXPENSES_KEY,
      current.filter((e) => e.id !== id)
    );
    return { deleted: true };
  }

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(data?.error || 'No se pudo eliminar el gasto.');
  }
  return data;
}

export async function updateAdminOrderStatus(id, status) {
  const res = await apiFetch(`/api/admin/orders/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });

  if (res.status === 404 && import.meta.env.DEV) {
    const current = getLocalDevOrders();
    const next = current.map((o) =>
      o.id === id ? { ...o, status, updatedAt: new Date().toISOString() } : o
    );
    writeLocalJson(DEV_ORDERS_KEY, next);
    return { updated: true, id, status };
  }

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(data?.error || 'No se pudo actualizar el pedido.');
  }
  return data;
}
