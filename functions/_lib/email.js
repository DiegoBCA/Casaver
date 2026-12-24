/**
 * Correos transaccionales para Casa Verum vía Resend REST API.
 * Todos los campos proporcionados por el usuario pasan por escapeHtml().
 */

export function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function formatMxn(amount) {
  return `$${Number(amount || 0).toLocaleString('es-MX')} MXN`;
}

function renderItemsRows(items) {
  return (items || [])
    .map(
      (item) => `
      <tr>
        <td style="padding:10px 0;border-bottom:1px solid #e7e5e4;color:#1c1917;font-size:13px;">
          ${escapeHtml(item.name)} <span style="color:#78716c;">× ${escapeHtml(item.quantity)}</span>
        </td>
        <td style="padding:10px 0;border-bottom:1px solid #e7e5e4;color:#1c1917;font-size:13px;text-align:right;font-weight:600;">
          ${escapeHtml(formatMxn(Number(item.price || 0) * Number(item.quantity || 1)))}
        </td>
      </tr>`
    )
    .join('');
}

function renderAddressBlock(customer) {
  const intLine = customer.intNumber ? ` Int. ${escapeHtml(customer.intNumber)}` : '';
  const refLine = customer.references
    ? `<br/><span style="color:#78716c;">Referencias: ${escapeHtml(customer.references)}</span>`
    : '';
  return `
    <p style="margin:0;color:#44403c;font-size:13px;line-height:1.6;">
      <strong>${escapeHtml(customer.firstName)} ${escapeHtml(customer.lastName)}</strong><br/>
      ${escapeHtml(customer.street)} #${escapeHtml(customer.extNumber)}${intLine}<br/>
      Col. ${escapeHtml(customer.colonia)}, CP ${escapeHtml(customer.postalCode)}<br/>
      ${escapeHtml(customer.city)}, ${escapeHtml(customer.state)}<br/>
      Tel: ${escapeHtml(customer.phone)}${refLine}
    </p>`;
}

export function buildCustomerEmailHtml(order, bankTransfer = {}) {
  const isApproved = order.status === 'approved';
  const isSpei = order.paymentMethod === 'spei';
  const statusHeadline = isApproved
    ? '¡Tu Ritual está Confirmado!'
    : 'Hemos Registrado tu Orden (Pago Pendiente)';

  const speiBlock = isSpei
    ? `
      <div style="margin:20px 0;padding:16px;background:#fffbeb;border:1px solid #fde68a;border-radius:10px;">
        <p style="margin:0 0 8px 0;font-size:13px;font-weight:700;color:#78350f;">Datos para Transferencia SPEI</p>
        <p style="margin:0;font-size:12px;color:#78350f;line-height:1.6;">
          <strong>Banco:</strong> ${escapeHtml(bankTransfer.bankName || 'BBVA México')}<br/>
          <strong>Beneficiario:</strong> ${escapeHtml(bankTransfer.beneficiary || 'Casa Verum S.A. de C.V.')}<br/>
          <strong>CLABE:</strong> ${escapeHtml(bankTransfer.clabe || '012180001234567890')}<br/>
          <strong>Concepto / Referencia:</strong> ${escapeHtml(order.id)}
        </p>
      </div>`
    : '';

  return `
  <div style="background:#fafaf9;padding:32px 16px;font-family:Helvetica,Arial,sans-serif;">
    <div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e7e5e4;border-radius:16px;overflow:hidden;">
      <div style="background:#064e3b;padding:28px 24px;text-align:center;">
        <p style="margin:0;color:#fcd34d;font-size:11px;letter-spacing:3px;text-transform:uppercase;">Casa Verum · Botánica Pura</p>
        <h1 style="margin:8px 0 0 0;color:#ffffff;font-size:24px;font-weight:400;">${escapeHtml(statusHeadline)}</h1>
      </div>

      <div style="padding:28px 24px;">
        <p style="margin:0 0 16px 0;color:#44403c;font-size:14px;line-height:1.6;">
          Hola <strong>${escapeHtml(order.customer.firstName)}</strong>, gracias por elegir nuestros rituales botánicos. Tu folio de seguimiento es <strong>${escapeHtml(order.id)}</strong>.
        </p>

        ${speiBlock}

        <table style="width:100%;border-collapse:collapse;margin:16px 0;">
          <thead>
            <tr>
              <th style="text-align:left;font-size:11px;text-transform:uppercase;color:#78716c;padding-bottom:8px;border-bottom:1px solid #d6d3d1;">Producto</th>
              <th style="text-align:right;font-size:11px;text-transform:uppercase;color:#78716c;padding-bottom:8px;border-bottom:1px solid #d6d3d1;">Importe</th>
            </tr>
          </thead>
          <tbody>
            ${renderItemsRows(order.items)}
          </tbody>
        </table>

        <div style="margin-top:16px;padding-top:12px;border-top:1px solid #e7e5e4;font-size:13px;color:#44403c;">
          <p style="margin:4px 0;">Subtotal: <strong>${escapeHtml(formatMxn(order.subtotal))}</strong></p>
          ${order.discount > 0 ? `<p style="margin:4px 0;color:#047857;">Descuento: <strong>-${escapeHtml(formatMxn(order.discount))}</strong></p>` : ''}
          <p style="margin:4px 0;">Envío (${escapeHtml(order.shippingMethod === 'express' ? 'Express' : 'Estándar')}): <strong>${order.shippingCost === 0 ? 'Gratis' : escapeHtml(formatMxn(order.shippingCost))}</strong></p>
          <p style="margin:12px 0 0 0;font-size:16px;color:#064e3b;">Total: <strong>${escapeHtml(formatMxn(order.total))}</strong></p>
        </div>

        <div style="margin-top:24px;padding:16px;background:#fafaf9;border:1px solid #e7e5e4;border-radius:10px;">
          <p style="margin:0 0 8px 0;font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#78716c;">Dirección de Entrega</p>
          ${renderAddressBlock(order.customer)}
        </div>
      </div>
    </div>
  </div>`;
}

export function buildMerchantEmailHtml(order) {
  const phoneDigits = String(order.customer?.phone || '').replace(/\D/g, '');
  const waHref = phoneDigits.length >= 10 ? `https://wa.me/52${phoneDigits.slice(-10)}` : '';

  return `
  <div style="background:#f5f5f4;padding:24px 12px;font-family:Helvetica,Arial,sans-serif;">
    <div style="max-width:620px;margin:0 auto;background:#ffffff;border:1px solid #d6d3d1;border-radius:12px;overflow:hidden;">
      <div style="background:#064e3b;color:#ffffff;padding:20px 24px;">
        <p style="margin:0;color:#fcd34d;font-size:11px;text-transform:uppercase;letter-spacing:2px;">Nuevo Pedido · Casa Verum</p>
        <h2 style="margin:6px 0 0 0;font-size:20px;">Folio ${escapeHtml(order.id)} · ${escapeHtml(formatMxn(order.total))}</h2>
      </div>
      <div style="padding:24px;font-size:13px;color:#1c1917;">
        <p style="margin:0 0 12px 0;">
          <strong>Estado de pago:</strong> ${escapeHtml(order.status)}<br/>
          <strong>Método:</strong> ${escapeHtml(order.paymentMethod)}${order.mpPaymentMethodId ? ` (${escapeHtml(order.mpPaymentMethodId)})` : ''}<br/>
          ${order.mpPaymentId ? `<strong>ID Pago Mercado Pago:</strong> ${escapeHtml(order.mpPaymentId)}<br/>` : ''}
          <strong>Envío:</strong> ${escapeHtml(order.shippingMethod)} (${order.shippingCost === 0 ? 'Gratis' : escapeHtml(formatMxn(order.shippingCost))})
        </p>

        <div style="margin:16px 0;padding:14px;background:#fafaf9;border:1px solid #e7e5e4;border-radius:8px;">
          <p style="margin:0 0 6px 0;font-size:11px;text-transform:uppercase;color:#78716c;">Cliente y Dirección para Envío</p>
          <p style="margin:0 0 6px 0;">Email: ${escapeHtml(order.customer.email)}</p>
          ${renderAddressBlock(order.customer)}
          ${waHref ? `<p style="margin:10px 0 0 0;"><a href="${escapeHtml(waHref)}" style="color:#064e3b;font-weight:700;">Contactar cliente por WhatsApp</a></p>` : ''}
        </div>

        <table style="width:100%;border-collapse:collapse;">
          <thead>
            <tr>
              <th style="text-align:left;font-size:11px;text-transform:uppercase;color:#78716c;padding-bottom:6px;border-bottom:1px solid #d6d3d1;">Artículos a Empacar</th>
              <th style="text-align:right;font-size:11px;text-transform:uppercase;color:#78716c;padding-bottom:6px;border-bottom:1px solid #d6d3d1;">Importe</th>
            </tr>
          </thead>
          <tbody>
            ${renderItemsRows(order.items)}
          </tbody>
        </table>
      </div>
    </div>
  </div>`;
}

async function postResendEmail({ apiKey, from, to, subject, html }) {
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: [to],
      subject,
      html,
    }),
    signal: AbortSignal.timeout(8000),
  });

  return response.ok;
}

export async function sendOrderEmails({ env = {}, order }) {
  const apiKey =
    typeof env?.RESEND_API_KEY === 'string' ? env.RESEND_API_KEY.trim() : '';

  if (!apiKey) {
    return { skipped: true, customerSent: false, merchantSent: false };
  }

  const from =
    (typeof env.EMAIL_FROM === 'string' && env.EMAIL_FROM.trim()) ||
    'Casa Verum <onboarding@resend.dev>';

  const bankTransfer = {
    bankName: env.BANK_NAME || 'BBVA México',
    beneficiary: env.BANK_BENEFICIARY || 'Casa Verum S.A. de C.V.',
    clabe: env.BANK_CLABE || '012180001234567890',
  };

  let customerSent = false;
  let merchantSent = false;

  if (order?.customer?.email) {
    customerSent = await postResendEmail({
      apiKey,
      from,
      to: order.customer.email,
      subject: `Casa Verum · Confirmación de tu orden ${order.id}`,
      html: buildCustomerEmailHtml(order, bankTransfer),
    }).catch(() => false);
  }

  const merchantEmail =
    typeof env?.MERCHANT_NOTIFICATION_EMAIL === 'string'
      ? env.MERCHANT_NOTIFICATION_EMAIL.trim()
      : '';

  if (merchantEmail) {
    merchantSent = await postResendEmail({
      apiKey,
      from,
      to: merchantEmail,
      subject: `[Nuevo Pedido] ${order.id} · ${formatMxn(order.total)}`,
      html: buildMerchantEmailHtml(order),
    }).catch(() => false);
  }

  return { skipped: false, customerSent, merchantSent };
}
