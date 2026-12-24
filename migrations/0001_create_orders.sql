-- Migración inicial D1 para Casa Verum
-- Ejecutar en local:  npx wrangler d1 migrations apply casaver-orders --local
-- Ejecutar en remoto: npx wrangler d1 migrations apply casaver-orders --remote

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  status TEXT NOT NULL,
  payment_method TEXT NOT NULL,
  payment_provider TEXT NOT NULL,
  mp_preference_id TEXT,
  mp_payment_id TEXT,
  mp_payment_method_id TEXT,
  currency TEXT NOT NULL DEFAULT 'MXN',
  subtotal_cents INTEGER NOT NULL,
  discount_cents INTEGER NOT NULL DEFAULT 0,
  shipping_cents INTEGER NOT NULL DEFAULT 0,
  total_cents INTEGER NOT NULL,
  shipping_method TEXT NOT NULL,
  coupon_code TEXT,
  customer_name TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  shipping_address_json TEXT NOT NULL,
  items_json TEXT NOT NULL,
  customer_email_sent INTEGER NOT NULL DEFAULT 0,
  merchant_email_sent INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_orders_status ON orders (status);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders (created_at);
CREATE INDEX IF NOT EXISTS idx_orders_mp_payment_id ON orders (mp_payment_id);

CREATE TABLE IF NOT EXISTS newsletter_subscribers (
  email TEXT PRIMARY KEY,
  created_at TEXT NOT NULL
);
