# Seguridad y Despliegue — Casa Verum (Cloudflare Pages + D1 + Resend + Mercado Pago)

Este documento describe la arquitectura de seguridad de **Casa Verum** sobre **Cloudflare Pages + Functions**, base de datos **Cloudflare D1**, correos transaccionales **Resend** y pasarela **Mercado Pago Checkout Pro**, junto con la guía de despliegue paso a paso.

---

## 1. Controles de Seguridad Implementados

### Backend Serverless Zero-Trust (`functions/api/` + `shared/`)
- **Recálculo Autoritativo (`shared/pricing.js`)**: `POST /api/checkout/create-preference` y `POST /api/orders/create-direct` ignoran precios, descuentos y totales del cliente; recalculan subtotal, cupones activos (`shared/commerceRules.js`) y envíos exclusivamente desde `src/data/products.js`.
- **Cumplimiento PCI-DSS SAQ A**: El frontend nunca solicita ni transmite PAN ni CVV. El cobro ocurre en **Mercado Pago Checkout Pro**, con validación estricta de URL destino (`isAllowedMercadoPagoUrl`).
- **Base de Datos Parametrizada (`functions/_lib/ordersDb.js`, `functions/_lib/cmsDb.js`, `migrations/`)**: Persistencia en Cloudflare D1 mediante sentencias `.prepare(...).bind(...)` inmunes a inyección SQL, más reclamo atómico de correos (`claimOrderEmailDispatch`) para evitar duplicados.
- **Panel Administrativo y CMS (`/admin`) (`functions/_lib/adminAuth.js`)**: Autenticación con comparación SHA-256 en tiempo constante, cookie de sesión firmada **HMAC-SHA256** (`HttpOnly; SameSite=Strict; Path=/api/admin`), rate limiting (`5 intentos / 15 min`), gestión de ventas, ganancias/gastos y catálogo dinámico en vivo.
- **Correos Seguros (`functions/_lib/email.js`)**: Envío automático al cliente y a la tienda vía **Resend** escapando todos los datos de entrada con `escapeHtml()`.
- **Verificación Server-Side de Retorno (`GET /api/checkout/verify-payment`)**: Consulta directamente a Mercado Pago y valida `payment.external_reference === external_reference` (evita spoofing en URL).
- **Webhooks Criptográficos (`POST /api/webhooks/mercadopago`)**: Valida `x-signature` con **Web Crypto API (`crypto.subtle`)** HMAC-SHA256 en tiempo constante y ventana anti-replay de 300s (`functions/_lib/mpSignature.js`).
- **Rate Limiting y Límites de Cuerpo**: Protección por IP (`cf-connecting-ip` / `x-forwarded-for`), límite máximo de payload (`32 KB`) y cabeceras `Cache-Control: no-store`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`.

### Frontend Endurecido (`src/`)
- **Validación Zod (`src/utils/validation.js`)**: Validación tipada de carrito, cupones (con bloqueo de claves reservadas de prototipo), formulario de entrega, newsletter (con honeypot anti-bots) y chatbot.
- **Minimización de PII (`src/context/CartContext.jsx`)**: `localStorage` guarda únicamente `[{ id, quantity }]` y código de cupón. La orden activa vive en `sessionStorage` con TTL de 30 minutos y enmascaramiento de correo/teléfono.
- **CSP y Cabeceras HTTP (`vite.config.js`, `public/_headers`)**: Content Security Policy estricta, `Strict-Transport-Security`, `Permissions-Policy`, `sourcemap: false` y SAST con `eslint-plugin-security`.

---

## 2. Guía Rápida de Despliegue en Cloudflare Pages (\$0/mes)

1. **Crear base de datos D1 y aplicar migraciones**:
   ```bash
   npx wrangler d1 create casaver-orders
   # Copia el database_id generado dentro de wrangler.toml y descomenta el bloque [[d1_databases]]
   npx wrangler d1 migrations apply casaver-orders --remote
   ```
   *(Esto crea las tablas `orders`, `newsletter_subscribers`, `products` y `expenses` de `migrations/0001_create_orders.sql` y `migrations/0002_cms_and_expenses.sql`).*
2. **Conectar tu repositorio en Cloudflare Pages**:
   - Entra a **Cloudflare Dashboard -> Workers & Pages -> Create -> Pages -> Connect to Git**.
   - Build command: `npm run build`
   - Build output directory: `dist`
   - En **Settings -> Functions -> D1 database bindings**, enlaza `DB` -> `casaver-orders`.
3. **Configurar Variables de Entorno en Cloudflare Pages** (`Settings -> Environment Variables`):
   - **Públicas (Plaintext)**:
     - `VITE_PAYMENT_PROVIDER=mercadopago`
   - **Privadas (Encrypted — nunca con prefijo `VITE_`)**:
     - `MERCADOPAGO_ACCESS_TOKEN=APP_USR-...`
     - `MERCADOPAGO_USE_SANDBOX=true` *(cámbialo a `false` cuando pases a producción)*
     - `APP_BASE_URL=https://casaverum.com.mx`
     - `MERCADOPAGO_WEBHOOK_SECRET=...`
     - `RESEND_API_KEY=re_...`
     - `EMAIL_FROM=Casa Verum <pedidos@casaverum.com.mx>` *(verifica tu dominio en Resend)*
     - `MERCHANT_NOTIFICATION_EMAIL=contacto@casaverum.com.mx`
     - `ADMIN_PASSWORD=...` *(contraseña fuerte para entrar a `/admin`)*
     - `ADMIN_SESSION_SECRET=...` *(secreto largo aleatorio para firmar cookies)*
4. **Conectar tu dominio de Hostinger y Webhook**:
   - Agrega tu dominio (`casaverum.com.mx`) en **Cloudflare Pages -> Custom domains** (apuntando los nameservers o registros DNS desde Hostinger).
   - En **Mercado Pago Developers -> Webhooks**, registra `https://casaverum.com.mx/api/webhooks/mercadopago` para eventos `payment` y pega la clave secreta en `MERCADOPAGO_WEBHOOK_SECRET`.

---

## 3. Verificación y Divulgación Responsable

Antes de cada despliegue ejecuta:

```bash
npm run security:check
npm audit
```

Para reportar una vulnerabilidad de seguridad, escribe a `contacto@casaverum.mx` indicando los pasos de reproducción sin divulgar públicamente el problema hasta su remediación.
