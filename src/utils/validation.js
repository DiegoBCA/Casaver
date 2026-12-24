import { z } from 'zod';
import { isExpiryValid, luhnCheck, sanitizeImageUrl, sanitizeText } from './security';

export const ALLOWED_STATES = Object.freeze([
  'Ciudad de México',
  'Estado de México',
  'Jalisco',
  'Nuevo León',
  'Puebla',
  'Querétaro',
  'Yucatán',
  'Guanajuato',
  'Veracruz',
  'Oaxaca',
  'Baja California',
  'Otro estado',
]);

const sanitizedString = (maxLen) =>
  z.string().transform((val) => sanitizeText(val, maxLen));

export const storedCartSchema = z
  .array(
    z.object({
      id: z.string().min(1).max(64).regex(/^[a-z0-9-]+$/i),
      quantity: z.number().int().min(1).max(20),
    })
  )
  .max(50);

export const couponCodeSchema = z
  .string()
  .transform((s) => sanitizeText(s, 24).toUpperCase())
  .pipe(
    z
      .string()
      .regex(/^[A-Z0-9_-]{3,24}$/, 'Formato de cupón inválido')
      .refine(
        (code) => !['__PROTO__', 'CONSTRUCTOR', 'PROTOTYPE'].includes(code),
        'Código de cupón inválido'
      )
  );

export const checkoutFormSchema = z.object({
  email: sanitizedString(254).pipe(
    z.string().email('Ingresa un correo electrónico válido')
  ),
  firstName: sanitizedString(60).pipe(
    z.string().min(2, 'Ingresa tu nombre (mínimo 2 caracteres)')
  ),
  lastName: sanitizedString(60).pipe(
    z.string().min(2, 'Ingresa tus apellidos (mínimo 2 caracteres)')
  ),
  phone: sanitizedString(24).refine(
    (val) => {
      const digits = val.replace(/\D/g, '');
      return digits.length >= 10 && digits.length <= 15;
    },
    { message: 'Ingresa un teléfono válido de 10 a 15 dígitos' }
  ),
  street: sanitizedString(120).pipe(
    z.string().min(3, 'Ingresa el nombre de la calle')
  ),
  extNumber: sanitizedString(30).pipe(
    z.string().min(1, 'Ingresa el número exterior')
  ),
  intNumber: sanitizedString(30).optional().default(''),
  colonia: sanitizedString(80).pipe(
    z.string().min(2, 'Ingresa la colonia')
  ),
  postalCode: sanitizedString(10).pipe(
    z.string().regex(/^\d{5}$/, 'El código postal debe tener 5 dígitos')
  ),
  city: sanitizedString(80).pipe(
    z.string().min(2, 'Ingresa tu ciudad o municipio')
  ),
  state: z.enum(ALLOWED_STATES, {
    message: 'Selecciona un estado válido',
  }),
  references: sanitizedString(250).optional().default(''),
  notes: sanitizedString(250).optional().default(''),
});

export const cardFormSchema = z
  .object({
    number: z
      .string()
      .transform((s) => s.replace(/\D/g, ''))
      .refine((digits) => digits.length >= 15 && digits.length <= 16, {
        message: 'El número de tarjeta debe tener 15 o 16 dígitos',
      })
      .refine((digits) => luhnCheck(digits), {
        message: 'El número de tarjeta no pasó la verificación Luhn',
      }),
    name: sanitizedString(60).pipe(
      z
        .string()
        .min(3, 'Ingresa el nombre del titular')
        .regex(/^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ\s.'-]+$/, 'Nombre del titular inválido')
    ),
    expiry: sanitizedString(5).refine((val) => isExpiryValid(val), {
      message: 'Fecha de expiración inválida o tarjeta vencida (MM/AA)',
    }),
    cvv: z
      .string()
      .transform((s) => s.replace(/\D/g, ''))
      .pipe(z.string().regex(/^\d{3,4}$/, 'El CVV debe tener 3 o 4 dígitos')),
  })
  .superRefine((data, ctx) => {
    const isAmex = /^3[47]/.test(data.number);
    if (isAmex && data.cvv.length !== 4) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['cvv'],
        message: 'Las tarjetas AMEX requieren CVV de 4 dígitos',
      });
    } else if (!isAmex && data.cvv.length !== 3) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['cvv'],
        message: 'El código CVV debe ser de 3 dígitos',
      });
    }
  });

export const newsletterSchema = z.object({
  email: sanitizedString(254).pipe(
    z.string().email('Por favor ingresa un correo electrónico válido')
  ),
  // Campo honeypot anti-bots: debe permanecer vacío
  website: z.string().max(0, 'Solicitud rechazada').optional().default(''),
});

export const chatMessageSchema = sanitizedString(500).pipe(
  z.string().min(1, 'Escribe un mensaje para Aura')
);

export const sessionOrderSchema = z.object({
  id: z.string().min(1).max(64),
  createdAt: z.string().min(1).max(64),
  customer: z.object({
    firstName: sanitizedString(60),
    lastName: sanitizedString(60),
    email: sanitizedString(254),
    phone: sanitizedString(24),
    street: sanitizedString(120),
    extNumber: sanitizedString(30),
    colonia: sanitizedString(80),
    city: sanitizedString(80),
    state: sanitizedString(80),
    postalCode: sanitizedString(10),
  }),
  payment: z.object({
    method: z.enum(['card', 'mercadopago', 'spei', 'oxxo', 'whatsapp']),
    status: z
      .enum(['approved', 'pending', 'in_process', 'rejected', 'simulated'])
      .optional(),
    lastFour: z.string().max(4).nullable().optional(),
    cardBrand: z.string().max(24).nullable().optional(),
    transactionId: z.string().max(64).nullable().optional(),
    preferenceId: z.string().max(120).nullable().optional(),
    paymentMethodId: z.string().max(40).nullable().optional(),
    paymentTypeId: z.string().max(40).nullable().optional(),
    oxxoReference: z.string().max(40).nullable().optional(),
    provider: z.string().max(24).optional(),
  }),
  shippingMethod: z.enum(['standard', 'express']),
  shippingCost: z.number().min(0),
  subtotal: z.number().min(0),
  discount: z.number().min(0),
  total: z.number().min(0),
  coupon: z.string().max(24).nullable().optional(),
  items: z
    .array(
      z.object({
        id: z.string().min(1).max(64),
        name: sanitizedString(160),
        price: z.number().min(0),
        quantity: z.number().int().min(1).max(20),
        image: z.string().max(512).nullable().optional(),
      })
    )
    .min(1),
});

export const PRODUCT_CATEGORIES = Object.freeze([
  'Jabones Botánicos',
  'Esencias & Elixires',
  'Tisanas Sagradas',
  'Kits Elementales',
]);

export const EXPENSE_CATEGORIES = Object.freeze([
  'Insumos',
  'Empaque',
  'Envíos',
  'Marketing',
  'Operación',
  'Otros',
]);

export const ORDER_STATUSES = Object.freeze([
  'pending_payment',
  'pending',
  'in_process',
  'approved',
  'shipped',
  'cancelled',
  'rejected',
]);

export const adminLoginSchema = z.object({
  password: z
    .string()
    .min(4, 'Ingresa la contraseña de administrador')
    .max(128, 'Contraseña demasiado larga'),
});

export const adminProductSchema = z.object({
  id: z
    .string()
    .trim()
    .max(64)
    .regex(/^[a-z0-9-]*$/, 'El identificador solo permite minúsculas, números y guiones')
    .optional(),
  name: sanitizedString(120).pipe(
    z.string().min(2, 'El nombre del producto debe tener al menos 2 caracteres')
  ),
  category: z.enum(PRODUCT_CATEGORIES, {
    message: 'Selecciona una categoría válida',
  }),
  priceNumeric: z.coerce
    .number()
    .finite()
    .min(1, 'El precio debe ser mayor a $1 MXN')
    .max(100_000, 'El precio excede el límite permitido'),
  costNumeric: z.coerce
    .number()
    .finite()
    .min(0, 'El costo no puede ser negativo')
    .max(100_000, 'El costo excede el límite permitido')
    .default(0),
  stock: z.coerce
    .number()
    .int('El stock debe ser entero')
    .min(0, 'El stock no puede ser negativo')
    .max(10_000, 'Stock máximo permitido: 10,000'),
  active: z.boolean().default(true),
  description: sanitizedString(400).pipe(
    z.string().min(4, 'Agrega una breve descripción del producto')
  ),
  details: sanitizedString(800).optional().default(''),
  ingredients: sanitizedString(500).optional().default(''),
  ritual: sanitizedString(500).optional().default(''),
  badge: sanitizedString(40).optional().default(''),
  image: z
    .string()
    .trim()
    .max(512)
    .optional()
    .default('')
    .transform((val) => {
      if (!val) return '';
      return sanitizeImageUrl(val, [], { allowAnyHttps: true }) || '__INVALID__';
    })
    .refine((val) => val !== '__INVALID__', {
      message: 'La imagen debe ser una ruta local (/products/...) o una URL HTTPS válida',
    }),
});

export const adminExpenseSchema = z.object({
  description: sanitizedString(160).pipe(
    z.string().min(2, 'Describe brevemente el gasto')
  ),
  category: z.enum(EXPENSE_CATEGORIES, {
    message: 'Selecciona una categoría de gasto válida',
  }),
  amount: z.coerce
    .number()
    .finite()
    .min(1, 'El monto del gasto debe ser mayor a $1 MXN')
    .max(1_000_000, 'Monto excede el límite permitido'),
  expenseDate: sanitizedString(16).pipe(
    z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Usa formato de fecha YYYY-MM-DD')
  ),
  notes: sanitizedString(300).optional().default(''),
});

export const adminOrderStatusSchema = z.object({
  status: z.enum(ORDER_STATUSES, {
    message: 'Estado de pedido inválido',
  }),
});
