import { describe, it, expect, beforeEach } from 'vitest';
import {
  createAdminSessionCookie,
  verifyAdminPassword,
  verifyAdminToken,
} from '../_lib/adminAuth.js';
import { computeDashboardMetrics } from '../_lib/cmsDb.js';
import { onRequest as publicProductsHandler } from '../api/products.js';
import { onRequest as adminLoginHandler } from '../api/admin/login.js';
import { onRequest as adminOverviewHandler } from '../api/admin/overview.js';
import { onRequest as adminProductsHandler } from '../api/admin/products.js';
import { onRequest as adminProductByIdHandler } from '../api/admin/products/[id].js';
import { onRequest as adminExpensesHandler } from '../api/admin/expenses.js';
import { onRequest as adminExpenseByIdHandler } from '../api/admin/expenses/[id].js';
import { onRequest as adminOrderByIdHandler } from '../api/admin/orders/[id].js';

function createCmsMockD1() {
  const products = new Map();
  const expenses = new Map();
  const orders = new Map();

  return {
    products,
    expenses,
    orders,
    prepare(sql) {
      return {
        bind(...args) {
          return {
            async run() {
              if (sql.startsWith('INSERT OR IGNORE INTO products')) {
                const [
                  id,
                  name,
                  category,
                  category_slug,
                  price_cents,
                  stock,
                  description,
                  details,
                  ingredients,
                  benefits_json,
                  ritual,
                  image,
                  badge,
                  rating,
                  reviews_count,
                  created_at,
                  updated_at,
                ] = args;
                if (!products.has(id)) {
                  products.set(id, {
                    id,
                    name,
                    category,
                    category_slug,
                    price_cents,
                    cost_cents: 0,
                    stock,
                    active: 1,
                    description,
                    details,
                    ingredients,
                    benefits_json,
                    ritual,
                    image,
                    badge,
                    rating,
                    reviews_count,
                    created_at,
                    updated_at,
                  });
                }
                return { meta: { changes: 1 } };
              }

              if (sql.startsWith('INSERT INTO products')) {
                const [
                  id,
                  name,
                  category,
                  category_slug,
                  price_cents,
                  cost_cents,
                  stock,
                  active,
                  description,
                  details,
                  ingredients,
                  benefits_json,
                  ritual,
                  image,
                  badge,
                  created_at,
                  updated_at,
                ] = args;
                const prev = products.get(id);
                products.set(id, {
                  id,
                  name,
                  category,
                  category_slug,
                  price_cents,
                  cost_cents,
                  stock,
                  active,
                  description,
                  details,
                  ingredients,
                  benefits_json,
                  ritual,
                  image,
                  badge,
                  rating: prev?.rating ?? 5.0,
                  reviews_count: prev?.reviews_count ?? 0,
                  created_at: prev?.created_at ?? created_at,
                  updated_at,
                });
                return { meta: { changes: 1 } };
              }

              if (sql.startsWith('DELETE FROM products')) {
                const existed = products.delete(args[0]);
                return { meta: { changes: existed ? 1 : 0 } };
              }

              if (sql.startsWith('INSERT INTO expenses')) {
                const [
                  id,
                  description,
                  category,
                  amount_cents,
                  expense_date,
                  notes,
                  created_at,
                ] = args;
                expenses.set(id, {
                  id,
                  description,
                  category,
                  amount_cents,
                  expense_date,
                  notes,
                  created_at,
                });
                return { meta: { changes: 1 } };
              }

              if (sql.startsWith('DELETE FROM expenses')) {
                const existed = expenses.delete(args[0]);
                return { meta: { changes: existed ? 1 : 0 } };
              }

              if (sql.includes('UPDATE orders') && sql.includes('SET status = ?')) {
                const [
                  status,
                  mp_payment_id,
                  mp_payment_method_id,
                  updated_at,
                  id,
                ] = args;
                const existing = orders.get(id);
                if (!existing) return { meta: { changes: 0 } };
                orders.set(id, {
                  ...existing,
                  status,
                  mp_payment_id: mp_payment_id ?? existing.mp_payment_id,
                  mp_payment_method_id:
                    mp_payment_method_id ?? existing.mp_payment_method_id,
                  updated_at,
                });
                return { meta: { changes: 1 } };
              }

              return { meta: { changes: 0 } };
            },
            async first() {
              if (sql.includes('SELECT id FROM products WHERE id = ?')) {
                return products.get(args[0]) ? { id: args[0] } : null;
              }
              if (sql.includes('SELECT * FROM products WHERE id = ?')) {
                return products.get(args[0]) || null;
              }
              return null;
            },
            async all() {
              if (sql.includes('FROM orders')) {
                return { results: Array.from(orders.values()) };
              }
              return { results: [] };
            },
          };
        },
        async first() {
          if (sql.includes('SELECT COUNT(*) AS count FROM products')) {
            return { count: products.size };
          }
          return null;
        },
        async all() {
          if (sql.includes('FROM products WHERE active = 1')) {
            return {
              results: Array.from(products.values()).filter((p) => p.active === 1),
            };
          }
          if (sql.includes('FROM products')) {
            return { results: Array.from(products.values()) };
          }
          if (sql.includes('FROM expenses')) {
            return { results: Array.from(expenses.values()) };
          }
          return { results: [] };
        },
      };
    },
  };
}

describe('functions/_lib/adminAuth.js', () => {
  it('verifica contraseñas y firma/valida cookies de sesión HMAC-SHA256', async () => {
    expect(await verifyAdminPassword('MiClaveSecreta1!', 'MiClaveSecreta1!')).toBe(
      true
    );
    expect(await verifyAdminPassword('otra-clave', 'MiClaveSecreta1!')).toBe(false);

    const secret = 'session-secret-xyz';
    const cookie = await createAdminSessionCookie(secret, {
      isHttps: true,
      ttlSec: 3600,
      nowSec: 1_700_000_000,
    });

    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Strict');
    expect(cookie).toContain('Path=/api/admin');
    expect(cookie).toContain('Secure');

    const token = cookie.split(';')[0].split('=')[1];
    expect(await verifyAdminToken(token, secret, 1_700_000_100)).toBe(true);
    expect(await verifyAdminToken(token, secret, 1_700_005_000)).toBe(false);
    expect(await verifyAdminToken(`${token}x`, secret, 1_700_000_100)).toBe(false);
  });
});

describe('functions/_lib/cmsDb.js — computeDashboardMetrics', () => {
  it('calcula ingresos, costos, gastos, ganancia neta y maneja estado vacío sin NaN', () => {
    const empty = computeDashboardMetrics({ orders: [], expenses: [], products: [] });
    expect(empty.totalRevenue).toBe(0);
    expect(empty.netProfit).toBe(0);
    expect(empty.netMarginPercent).toBe(0);

    const computed = computeDashboardMetrics({
      products: [
        { id: 'jabon-1', costNumeric: 50, stock: 3, active: true },
        { id: 'esencia-1', costNumeric: 80, stock: 10, active: false },
      ],
      orders: [
        {
          id: 'CV-1',
          status: 'approved',
          total: 500,
          items: [{ id: 'jabon-1', quantity: 2 }], // COGS = 100
        },
        {
          id: 'CV-2',
          status: 'pending',
          total: 300,
          items: [{ id: 'jabon-1', quantity: 1 }],
        },
      ],
      expenses: [
        { id: 'EXP-1', category: 'Insumos', amount: 120 },
        { id: 'EXP-2', category: 'Marketing', amount: 80 },
      ],
    });

    expect(computed.totalRevenue).toBe(500);
    expect(computed.approvedCount).toBe(1);
    expect(computed.cogsTotal).toBe(100);
    expect(computed.expensesTotal).toBe(200);
    expect(computed.netProfit).toBe(200); // 500 - 100 - 200
    expect(computed.netMarginPercent).toBe(40);
    expect(computed.pendingRevenue).toBe(300);
    expect(computed.pendingCount).toBe(1);
    expect(computed.activeProductsCount).toBe(1);
    expect(computed.lowStockCount).toBe(1);
  });
});

describe('Endpoints Admin CMS/Ventas/Gastos (/functions/api/admin/*)', () => {
  let db;
  let env;

  beforeEach(() => {
    db = createCmsMockD1();
    env = {
      DB: db,
      ADMIN_PASSWORD: 'CasaVerumAdminPassword2026',
      ADMIN_SESSION_SECRET: 'CasaVerumSessionSecret2026',
    };
  });

  it('bloquea rutas admin con 401 sin cookie y autentica con cookie HttpOnly', async () => {
    const unauthOverview = await adminOverviewHandler({
      request: new Request('https://casaverum.com.mx/api/admin/overview', {
        method: 'GET',
      }),
      env,
    });
    expect(unauthOverview.status).toBe(401);

    const loginRes = await adminLoginHandler({
      request: new Request('https://casaverum.com.mx/api/admin/login', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'cf-connecting-ip': '203.0.113.50',
        },
        body: JSON.stringify({ password: env.ADMIN_PASSWORD }),
      }),
      env,
    });
    expect(loginRes.status).toBe(200);

    const setCookie = loginRes.headers.get('set-cookie');
    expect(setCookie).toContain('HttpOnly');
    expect(setCookie).toContain('SameSite=Strict');
    const cookiePair = setCookie.split(';')[0];

    const authOverview = await adminOverviewHandler({
      request: new Request('https://casaverum.com.mx/api/admin/overview', {
        method: 'GET',
        headers: { cookie: cookiePair },
      }),
      env,
    });
    expect(authOverview.status).toBe(200);
    const data = await authOverview.json();
    expect(data.products.length).toBeGreaterThanOrEqual(16);
  });

  it('permite CRUD completo de productos, gastos y actualización de pedidos con sincronía en /api/products', async () => {
    const cookie = (
      await createAdminSessionCookie(env.ADMIN_SESSION_SECRET, { isHttps: true })
    ).split(';')[0];

    // 1. Crear un jabón nuevo
    const createRes = await adminProductsHandler({
      request: new Request('https://casaverum.com.mx/api/admin/products', {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie },
        body: JSON.stringify({
          name: 'Jabón de Cúrcuma y Jengibre',
          category: 'Jabones Botánicos',
          priceNumeric: 210,
          costNumeric: 65,
          stock: 25,
          active: true,
          description: 'Jabón artesanal iluminador con cúrcuma orgánica.',
          image: '/products/jabon_miel_calendula.jpg',
        }),
      }),
      env,
    });
    expect(createRes.status).toBe(201);
    const createdProduct = (await createRes.json()).product;
    expect(createdProduct.id).toBe('jabon-de-curcuma-y-jengibre');
    expect(createdProduct.costNumeric).toBe(65);

    // Verificar que aparece en GET /api/products público
    const publicRes = await publicProductsHandler({
      request: new Request('https://casaverum.com.mx/api/products', {
        method: 'GET',
      }),
      env,
    });
    const publicBody = await publicRes.json();
    expect(publicBody.products.some((p) => p.id === createdProduct.id)).toBe(true);

    // 2. Ocultar el jabón (PUT) y verificar que desaparece del catálogo público
    const updateRes = await adminProductByIdHandler({
      request: new Request(
        `https://casaverum.com.mx/api/admin/products/${createdProduct.id}`,
        {
          method: 'PUT',
          headers: { 'content-type': 'application/json', cookie },
          body: JSON.stringify({
            name: 'Jabón de Cúrcuma y Jengibre',
            category: 'Jabones Botánicos',
            priceNumeric: 220,
            costNumeric: 65,
            stock: 20,
            active: false,
            description: 'Jabón artesanal iluminador con cúrcuma orgánica.',
            image: '/products/jabon_miel_calendula.jpg',
          }),
        }
      ),
      env,
      params: { id: createdProduct.id },
    });
    expect(updateRes.status).toBe(200);

    const publicAfterHide = await (
      await publicProductsHandler({
        request: new Request('https://casaverum.com.mx/api/products', {
          method: 'GET',
        }),
        env,
      })
    ).json();
    expect(
      publicAfterHide.products.some((p) => p.id === createdProduct.id)
    ).toBe(false);

    // 3. Eliminar producto
    const deleteRes = await adminProductByIdHandler({
      request: new Request(
        `https://casaverum.com.mx/api/admin/products/${createdProduct.id}`,
        { method: 'DELETE', headers: { cookie } }
      ),
      env,
      params: { id: createdProduct.id },
    });
    expect(deleteRes.status).toBe(200);

    // 4. Registrar y eliminar gasto
    const expRes = await adminExpensesHandler({
      request: new Request('https://casaverum.com.mx/api/admin/expenses', {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie },
        body: JSON.stringify({
          description: 'Cajas de cartón kraft',
          category: 'Empaque',
          amount: 450,
          expenseDate: '2026-12-07',
          notes: 'Lote 100 cajas',
        }),
      }),
      env,
    });
    expect(expRes.status).toBe(201);
    const createdExpense = (await expRes.json()).expense;

    const delExpRes = await adminExpenseByIdHandler({
      request: new Request(
        `https://casaverum.com.mx/api/admin/expenses/${createdExpense.id}`,
        { method: 'DELETE', headers: { cookie } }
      ),
      env,
      params: { id: createdExpense.id },
    });
    expect(delExpRes.status).toBe(200);

    // 5. Actualizar estado de un pedido
    db.orders.set('CV-2026-ABCD123456', {
      id: 'CV-2026-ABCD123456',
      status: 'pending',
      payment_method: 'spei',
      payment_provider: 'direct',
      currency: 'MXN',
      subtotal_cents: 36000,
      discount_cents: 0,
      shipping_cents: 15000,
      total_cents: 51000,
      shipping_method: 'standard',
      customer_name: 'María García',
      customer_email: 'cliente@casaverum.mx',
      customer_phone: '5512345678',
      shipping_address_json: '{}',
      items_json: '[]',
      created_at: '2026-12-07T12:00:00Z',
      updated_at: '2026-12-07T12:00:00Z',
    });

    const patchOrderRes = await adminOrderByIdHandler({
      request: new Request(
        'https://casaverum.com.mx/api/admin/orders/CV-2026-ABCD123456',
        {
          method: 'PATCH',
          headers: { 'content-type': 'application/json', cookie },
          body: JSON.stringify({ status: 'approved' }),
        }
      ),
      env,
      params: { id: 'CV-2026-ABCD123456' },
    });
    expect(patchOrderRes.status).toBe(200);
    expect(db.orders.get('CV-2026-ABCD123456').status).toBe('approved');
  });
});
