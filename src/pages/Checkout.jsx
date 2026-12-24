import { useState, useEffect, useRef } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import {
  ShieldCheck,
  Lock,
  ArrowLeft,
  CheckCircle,
  CircleNotch,
  Receipt,
  Bank,
  Tag,
  Info,
  Warning,
  WhatsappLogo,
  CreditCard,
  CaretDown,
  CaretUp,
} from '@phosphor-icons/react';
import { useCart } from '../context/CartContext';
import { STORE_CONFIG } from '../config/storeConfig';
import { ALLOWED_STATES, checkoutFormSchema } from '../utils/validation';
import { createRateLimiter, safeOpenExternalUrl } from '../utils/security';
import { createDirectOrder, createMercadoPagoCheckout } from '../services/paymentGateway';

const checkoutRateLimiter = createRateLimiter({ maxAttempts: 3, windowMs: 60_000 });

export default function Checkout() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const {
    cartItems,
    cartSubtotal,
    discountAmount,
    appliedCoupon,
    applyCoupon,
    removeCoupon,
    shippingMethod,
    setShippingMethod,
    shippingCost,
    isFreeShipping,
    finalTotal,
    savePendingOrder,
    recordOrder,
  } = useCart();

  const paymentProvider = STORE_CONFIG.payments.provider;
  const isSimulatedMode = paymentProvider === 'simulated';
  const isMountedRef = useRef(true);
  const returnedFailure = searchParams.get('payment_status') === 'failure';

  const [formData, setFormData] = useState({
    email: '',
    firstName: '',
    lastName: '',
    phone: '',
    street: '',
    extNumber: '',
    intNumber: '',
    colonia: '',
    postalCode: '',
    city: '',
    state: 'Ciudad de México',
    references: '',
    notes: '',
  });

  const [paymentMethod, setPaymentMethod] = useState('mercadopago'); // 'mercadopago' | 'spei' | 'whatsapp'
  const [mobileSummaryOpen, setMobileSummaryOpen] = useState(false);
  const [couponInput, setCouponInput] = useState('');
  const [couponMessage, setCouponMessage] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorBanner, setErrorBanner] = useState(
    returnedFailure
      ? 'El pago no se completó o fue cancelado en Mercado Pago. Tu carrito sigue guardado para que intentes nuevamente.'
      : ''
  );

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleApplyCoupon = (e) => {
    e.preventDefault();
    if (!couponInput.trim()) return;
    const res = applyCoupon(couponInput);
    setCouponMessage(res);
    if (res.success) setCouponInput('');
  };

  const buildWhatsAppOrderUrl = (orderId, customer) => {
    const phone = String(STORE_CONFIG.whatsapp.phoneNumber).replace(/\D/g, '');
    let message = `${STORE_CONFIG.whatsapp.customWelcomeMessage}\n`;
    message += `Folio de orden: ${orderId}\n\n`;
    cartItems.forEach((item, idx) => {
      message += `${idx + 1}. ${item.name} (x${item.quantity}) - $${(item.price * item.quantity).toLocaleString('es-MX')} MXN\n`;
    });
    if (appliedCoupon) {
      message += `\nCupón: ${appliedCoupon.code} (-$${discountAmount.toLocaleString('es-MX')} MXN)`;
    }
    message += `\nEnvío (${shippingMethod === 'express' ? 'Express' : 'Estándar'}): ${shippingCost === 0 ? 'GRATIS' : `$${shippingCost} MXN`}`;
    message += `\nTotal: $${finalTotal.toLocaleString('es-MX')} MXN`;
    message += `\n\nDatos de entrega:\n${customer.firstName} ${customer.lastName}\n${customer.street} #${customer.extNumber}, ${customer.colonia}, CP ${customer.postalCode}, ${customer.city}, ${customer.state}\nTel: ${customer.phone}`;
    return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
  };

  const handleSubmitOrder = async (e) => {
    e.preventDefault();
    if (isProcessing) return;

    if (cartItems.length === 0) {
      setErrorBanner('Tu carrito está vacío. Agrega productos antes de continuar.');
      return;
    }

    const rateCheck = checkoutRateLimiter.check();
    if (!rateCheck.allowed) {
      const waitSeconds = Math.max(1, Math.ceil(rateCheck.retryAfterMs / 1000));
      setErrorBanner(`Has realizado demasiados intentos. Espera ${waitSeconds} segundos antes de reintentar.`);
      window.scrollTo({ top: 100, behavior: 'smooth' });
      return;
    }

    const validatedCustomer = checkoutFormSchema.safeParse(formData);
    if (!validatedCustomer.success) {
      const firstIssue = validatedCustomer.error.issues[0];
      setErrorBanner(firstIssue?.message || 'Por favor verifica tus datos de envío.');
      window.scrollTo({ top: 100, behavior: 'smooth' });
      return;
    }

    setErrorBanner('');
    setIsProcessing(true);

    try {
      if (paymentMethod === 'mercadopago') {
        const checkoutResult = await createMercadoPagoCheckout({
          items: cartItems,
          customer: validatedCustomer.data,
          shippingMethod,
          couponCode: appliedCoupon?.code || null,
          provider: isSimulatedMode ? 'simulated' : 'mercadopago',
        });

        if (!isMountedRef.current) return;

        if (checkoutResult.mode === 'mercadopago' && checkoutResult.checkoutUrl) {
          // Guardar orden pendiente en sessionStorage SIN vaciar el carrito por si el usuario cancela
          savePendingOrder(
            {
              id: checkoutResult.orderId,
              customer: validatedCustomer.data,
              payment: {
                method: 'mercadopago',
                status: 'pending',
                preferenceId: checkoutResult.preferenceId,
                provider: 'mercadopago',
              },
            },
            { clearCartNow: false }
          );
          checkoutRateLimiter.reset();
          window.location.assign(checkoutResult.checkoutUrl);
          return;
        }

        // Modo simulación local sin credenciales
        recordOrder({
          id: checkoutResult.orderId,
          customer: validatedCustomer.data,
          payment: {
            method: 'mercadopago',
            status: 'simulated',
            transactionId: checkoutResult.transactionId,
            provider: 'simulated',
          },
        });
        checkoutRateLimiter.reset();
        setIsProcessing(false);
        navigate('/orden-confirmada');
        return;
      }

      // Flujos directos: SPEI o WhatsApp Concierge (persistidos en D1 + correos en producción)
      const directResult = await createDirectOrder({
        items: cartItems,
        customer: validatedCustomer.data,
        shippingMethod,
        couponCode: appliedCoupon?.code || null,
        method: paymentMethod,
        provider: isSimulatedMode ? 'simulated' : paymentProvider,
      });

      if (!isMountedRef.current) return;

      const completedOrder = recordOrder({
        id: directResult.orderId,
        customer: validatedCustomer.data,
        payment: {
          method: paymentMethod,
          status:
            directResult.status || (paymentMethod === 'spei' ? 'pending' : 'approved'),
          transactionId: directResult.transactionId,
          provider: isSimulatedMode ? 'simulated' : 'direct',
        },
      });

      if (paymentMethod === 'whatsapp') {
        safeOpenExternalUrl(buildWhatsAppOrderUrl(completedOrder.id, validatedCustomer.data));
      }

      checkoutRateLimiter.reset();
      setIsProcessing(false);
      navigate('/orden-confirmada');
    } catch (err) {
      if (!isMountedRef.current) return;
      setIsProcessing(false);
      setErrorBanner(
        err?.message || 'No pudimos iniciar tu orden. Inténtalo nuevamente.'
      );
      window.scrollTo({ top: 100, behavior: 'smooth' });
    }
  };

  if (cartItems.length === 0 && !isProcessing) {
    return (
      <div className="min-h-screen bg-[#fafaf9] pt-32 pb-20 px-6 flex items-center justify-center">
        <div className="max-w-md w-full bg-white rounded-2xl p-8 text-center shadow-sm border border-stone-200">
          <div className="w-16 h-16 rounded-full bg-emerald-50 text-[var(--color-natura)] flex items-center justify-center mx-auto mb-4">
            <Receipt size={32} weight="light" />
          </div>
          <h1 className="font-serif text-2xl text-[var(--color-natura)] mb-2 font-light">No hay artículos en tu canasta</h1>
          <p className="font-sans text-xs text-stone-500 mb-6 leading-relaxed">
            Tu ritual de compra aún no contiene productos botánicos. Elige tus favoritos en el catálogo.
          </p>
          <Link
            to="/catalogo"
            className="inline-flex items-center justify-center px-6 py-3 bg-[var(--color-natura)] text-white font-sans text-xs uppercase tracking-widest rounded-md hover:bg-emerald-950 transition-colors"
          >
            Ir al Catálogo
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#fafaf9] pt-24 sm:pt-36 pb-20 sm:pb-24">
      {/* Top Banner Navigation */}
      <div className="max-w-6xl mx-auto px-4 sm:px-8 mb-6 sm:mb-8">
        <Link
          to="/catalogo"
          className="inline-flex items-center gap-2 min-h-[40px] text-xs font-sans uppercase tracking-widest text-stone-500 hover:text-[var(--color-natura)] transition-colors"
        >
          <ArrowLeft size={14} />
          Volver al catálogo
        </Link>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-8">
        {/* Mobile Collapsible Order Summary */}
        <div className="lg:hidden mb-6 bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-sm">
          <button
            type="button"
            onClick={() => setMobileSummaryOpen((prev) => !prev)}
            className="w-full px-4 py-3.5 min-h-[48px] flex items-center justify-between text-xs font-sans"
          >
            <span className="flex items-center gap-2 text-stone-700 font-medium">
              <span>Resumen del Ritual ({cartItems.reduce((acc, i) => acc + i.quantity, 0)})</span>
              {mobileSummaryOpen ? <CaretUp size={14} /> : <CaretDown size={14} />}
            </span>
            <span className="font-bold text-[var(--color-natura)] text-sm tabular-nums">
              ${finalTotal.toLocaleString('es-MX')} MXN
            </span>
          </button>

          {mobileSummaryOpen && (
            <div className="px-4 pb-4 pt-2 border-t border-stone-100 space-y-4">
              <div className="space-y-3 divide-y divide-stone-100">
                {cartItems.map((item) => (
                  <div key={item.id} className="pt-2.5 first:pt-0 flex items-center justify-between gap-3 text-xs">
                    <span className="font-serif text-stone-800 truncate">
                      {item.name} <span className="font-sans text-stone-400">× {item.quantity}</span>
                    </span>
                    <span className="font-sans font-medium text-stone-900 tabular-nums shrink-0">
                      ${(item.price * item.quantity).toLocaleString('es-MX')}
                    </span>
                  </div>
                ))}
              </div>
              <div className="pt-2 border-t border-stone-100 space-y-1 text-xs font-sans text-stone-600 tabular-nums">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span>${cartSubtotal.toLocaleString('es-MX')} MXN</span>
                </div>
                {discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Descuento</span>
                    <span>-${discountAmount.toLocaleString('es-MX')} MXN</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>Envío</span>
                  <span>{shippingCost === 0 ? 'Gratis' : `$${shippingCost.toLocaleString('es-MX')} MXN`}</span>
                </div>
              </div>
            </div>
          )}
        </div>
        {isSimulatedMode && (
          <div className="mb-6 p-4 bg-amber-50 border border-amber-200 rounded-xl text-amber-950 text-xs font-sans flex items-start gap-3">
            <Warning size={18} weight="fill" className="text-amber-600 shrink-0 mt-0.5" />
            <div>
              <strong className="block font-semibold">Modo Demostración Local (Sandbox)</strong>
              <span className="text-[11px] text-amber-900/80">
                La tienda está operando en modo simulación (`VITE_PAYMENT_PROVIDER=simulated`). Para activar cobros reales, base de datos D1 y correos automáticos en Cloudflare Pages, configura `VITE_PAYMENT_PROVIDER=mercadopago`, `MERCADOPAGO_ACCESS_TOKEN`, tu binding D1 `DB` y `RESEND_API_KEY`.
              </span>
            </div>
          </div>
        )}

        {errorBanner && (
          <div role="alert" className="mb-8 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700 text-xs font-sans flex items-center gap-2">
            <Info size={16} weight="fill" className="shrink-0" />
            <span>{errorBanner}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">

          {/* ════════════ LEFT COLUMN: CHECKOUT FORM ════════════ */}
          <div className="lg:col-span-7 space-y-8">

            {/* Header */}
            <div>
              <span className="font-sans text-[11px] tracking-[0.25em] uppercase text-[var(--color-dorado)] font-medium">
                {isSimulatedMode ? 'Simulador de Compra Segura' : 'Checkout Oficial Seguro'}
              </span>
              <h1 className="font-serif text-3xl sm:text-4xl text-[var(--color-natura)] font-light mt-1 mb-2">
                Finalizar tu Ritual
              </h1>
              <p className="font-sans text-xs text-stone-500">
                Tus datos de envío viajan cifrados. Los pagos con tarjeta, OXXO y SPEI de Mercado Pago se procesan directamente en su plataforma certificada PCI-DSS.
              </p>
            </div>

            <form onSubmit={handleSubmitOrder} className="space-y-8" noValidate>

              {/* ── 1. Contact Info ── */}
              <div className="bg-white p-6 sm:p-8 rounded-2xl border border-stone-200 shadow-sm space-y-4">
                <div className="flex items-center gap-2 text-[var(--color-natura)] pb-3 border-b border-stone-100">
                  <span className="w-6 h-6 rounded-full bg-emerald-100 text-[var(--color-natura)] text-xs font-bold flex items-center justify-center">1</span>
                  <h2 className="font-serif text-xl font-medium">Información de Contacto</h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-sans font-medium text-stone-700 mb-1">
                      Correo Electrónico <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="email"
                      name="email"
                      autoComplete="email"
                      maxLength={254}
                      required
                      value={formData.email}
                      onChange={handleInputChange}
                      placeholder="ejemplo@correo.com"
                      className="w-full text-xs px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-lg focus:bg-white focus:outline-none focus:border-[var(--color-natura)] transition-all"
                    />
                    <p className="text-[10px] text-stone-400 mt-1">Enviaremos la confirmación y guía de rastreo a este correo.</p>
                  </div>

                  <div>
                    <label className="block text-xs font-sans font-medium text-stone-700 mb-1">
                      Nombre(s) <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      name="firstName"
                      autoComplete="given-name"
                      maxLength={60}
                      required
                      value={formData.firstName}
                      onChange={handleInputChange}
                      placeholder="María"
                      className="w-full text-xs px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-lg focus:bg-white focus:outline-none focus:border-[var(--color-natura)] transition-all"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-sans font-medium text-stone-700 mb-1">
                      Apellidos <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      name="lastName"
                      autoComplete="family-name"
                      maxLength={60}
                      required
                      value={formData.lastName}
                      onChange={handleInputChange}
                      placeholder="García López"
                      className="w-full text-xs px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-lg focus:bg-white focus:outline-none focus:border-[var(--color-natura)] transition-all"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-sans font-medium text-stone-700 mb-1">
                      Teléfono Móvil (WhatsApp) <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="tel"
                      name="phone"
                      autoComplete="tel"
                      inputMode="tel"
                      maxLength={24}
                      required
                      value={formData.phone}
                      onChange={handleInputChange}
                      placeholder="55 1234 5678"
                      className="w-full text-xs px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-lg focus:bg-white focus:outline-none focus:border-[var(--color-natura)] transition-all"
                    />
                  </div>
                </div>
              </div>

              {/* ── 2. Shipping Address ── */}
              <div className="bg-white p-6 sm:p-8 rounded-2xl border border-stone-200 shadow-sm space-y-4">
                <div className="flex items-center gap-2 text-[var(--color-natura)] pb-3 border-b border-stone-100">
                  <span className="w-6 h-6 rounded-full bg-emerald-100 text-[var(--color-natura)] text-xs font-bold flex items-center justify-center">2</span>
                  <h2 className="font-serif text-xl font-medium">Dirección de Entrega</h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-sans font-medium text-stone-700 mb-1">
                      Calle <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      name="street"
                      autoComplete="street-address"
                      maxLength={120}
                      required
                      value={formData.street}
                      onChange={handleInputChange}
                      placeholder="Av. Paseo de la Reforma"
                      className="w-full text-xs px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-lg focus:bg-white focus:outline-none focus:border-[var(--color-natura)] transition-all"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-sans font-medium text-stone-700 mb-1">
                      Núm. Ext <span className="text-red-500">*</span> / Int
                    </label>
                    <input
                      type="text"
                      name="extNumber"
                      maxLength={30}
                      required
                      value={formData.extNumber}
                      onChange={handleInputChange}
                      placeholder="123 - Int 4B"
                      className="w-full text-xs px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-lg focus:bg-white focus:outline-none focus:border-[var(--color-natura)] transition-all"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-sans font-medium text-stone-700 mb-1">
                      Colonia <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      name="colonia"
                      maxLength={80}
                      required
                      value={formData.colonia}
                      onChange={handleInputChange}
                      placeholder="Roma Norte"
                      className="w-full text-xs px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-lg focus:bg-white focus:outline-none focus:border-[var(--color-natura)] transition-all"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-sans font-medium text-stone-700 mb-1">
                      Código Postal <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      name="postalCode"
                      autoComplete="postal-code"
                      inputMode="numeric"
                      required
                      value={formData.postalCode}
                      onChange={(e) => {
                        const clean = e.target.value.replace(/\D/g, '').slice(0, 5);
                        setFormData((prev) => ({ ...prev, postalCode: clean }));
                      }}
                      placeholder="06700"
                      maxLength={5}
                      className="w-full text-xs px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-lg focus:bg-white focus:outline-none focus:border-[var(--color-natura)] transition-all font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-sans font-medium text-stone-700 mb-1">
                      Ciudad / Municipio <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      name="city"
                      autoComplete="address-level2"
                      maxLength={80}
                      required
                      value={formData.city}
                      onChange={handleInputChange}
                      placeholder="Cuauhtémoc"
                      className="w-full text-xs px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-lg focus:bg-white focus:outline-none focus:border-[var(--color-natura)] transition-all"
                    />
                  </div>

                  <div className="sm:col-span-3">
                    <label className="block text-xs font-sans font-medium text-stone-700 mb-1">
                      Estado <span className="text-red-500">*</span>
                    </label>
                    <select
                      name="state"
                      autoComplete="address-level1"
                      value={formData.state}
                      onChange={handleInputChange}
                      className="w-full text-xs px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-lg focus:bg-white focus:outline-none focus:border-[var(--color-natura)] transition-all"
                    >
                      {ALLOWED_STATES.map((st) => (
                        <option key={st} value={st}>
                          {st === 'Otro estado' ? 'Otro estado de la República Mexicana' : st}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-3">
                    <label className="block text-xs font-sans font-medium text-stone-700 mb-1">
                      Referencias o notas de entrega
                    </label>
                    <input
                      type="text"
                      name="references"
                      maxLength={250}
                      value={formData.references}
                      onChange={handleInputChange}
                      placeholder="Casa de portón verde, timbre blanco, dejar con vigilancia..."
                      className="w-full text-xs px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-lg focus:bg-white focus:outline-none focus:border-[var(--color-natura)] transition-all"
                    />
                  </div>
                </div>

                {/* Shipping Method Select */}
                <div className="pt-4 border-t border-stone-100">
                  <label className="block text-xs font-sans font-semibold text-stone-800 mb-3">
                    Método de Envío
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label
                      className={`
                        flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-all
                        ${shippingMethod === 'standard'
                          ? 'border-[var(--color-natura)] bg-emerald-50/40 ring-1 ring-[var(--color-natura)]'
                          : 'border-stone-200 bg-white hover:border-stone-300'}
                      `}
                    >
                      <input
                        type="radio"
                        name="shipping"
                        value="standard"
                        checked={shippingMethod === 'standard'}
                        onChange={() => setShippingMethod('standard')}
                        className="mt-1 text-[var(--color-natura)] focus:ring-[var(--color-natura)]"
                      />
                      <div className="text-xs">
                        <div className="flex items-center justify-between gap-2 font-medium text-stone-900">
                          <span>Envío Estándar</span>
                          <span className="text-[var(--color-natura)] font-bold">
                            {isFreeShipping ? 'GRATIS' : `$${STORE_CONFIG.shipping.standardShippingCost} MXN`}
                          </span>
                        </div>
                        <p className="text-[11px] text-stone-500 mt-0.5">3 a 5 días hábiles a todo México.</p>
                      </div>
                    </label>

                    <label
                      className={`
                        flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-all
                        ${shippingMethod === 'express'
                          ? 'border-[var(--color-natura)] bg-emerald-50/40 ring-1 ring-[var(--color-natura)]'
                          : 'border-stone-200 bg-white hover:border-stone-300'}
                      `}
                    >
                      <input
                        type="radio"
                        name="shipping"
                        value="express"
                        checked={shippingMethod === 'express'}
                        onChange={() => setShippingMethod('express')}
                        className="mt-1 text-[var(--color-natura)] focus:ring-[var(--color-natura)]"
                      />
                      <div className="text-xs">
                        <div className="flex items-center justify-between gap-2 font-medium text-stone-900">
                          <span>Envío Express Prioritario</span>
                          <span className="text-[var(--color-dorado)] font-bold">${STORE_CONFIG.shipping.expressShippingCost} MXN</span>
                        </div>
                        <p className="text-[11px] text-stone-500 mt-0.5">1 a 2 días hábiles (Paquetería Express aérea).</p>
                      </div>
                    </label>
                  </div>
                </div>
              </div>

              {/* ── 3. Payment Method ── */}
              <div className="bg-white p-6 sm:p-8 rounded-2xl border border-stone-200 shadow-sm space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-stone-100">
                  <div className="flex items-center gap-2 text-[var(--color-natura)]">
                    <span className="w-6 h-6 rounded-full bg-emerald-100 text-[var(--color-natura)] text-xs font-bold flex items-center justify-center">3</span>
                    <h2 className="font-serif text-xl font-medium">Método de Pago</h2>
                  </div>
                  <div className="flex items-center gap-1 text-[11px] text-stone-500 font-sans">
                    <Lock size={12} weight="fill" />
                    <span>{isSimulatedMode ? 'Modo Sandbox' : 'PCI-DSS SAQ A'}</span>
                  </div>
                </div>

                {/* Method Options Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('mercadopago')}
                    className={`
                      relative p-3.5 rounded-xl border text-center flex flex-col items-center justify-center gap-1.5 transition-all
                      ${paymentMethod === 'mercadopago'
                        ? 'border-sky-600 bg-sky-50 text-sky-950 ring-1 ring-sky-600'
                        : 'border-stone-200 bg-stone-50/50 text-stone-600 hover:bg-white'}
                    `}
                  >
                    <span className="absolute -top-2 right-2 px-2 py-0.5 rounded-full bg-sky-600 text-white text-[9px] font-sans uppercase tracking-wider font-semibold">
                      Recomendado
                    </span>
                    <CreditCard size={20} weight={paymentMethod === 'mercadopago' ? 'fill' : 'light'} className="text-sky-600" />
                    <span className="text-[11px] font-sans font-semibold">Mercado Pago</span>
                    <span className="text-[10px] text-stone-500 font-sans">Tarjeta, OXXO, SPEI</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('spei')}
                    className={`
                      p-3.5 rounded-xl border text-center flex flex-col items-center justify-center gap-1.5 transition-all
                      ${paymentMethod === 'spei'
                        ? 'border-amber-600 bg-amber-50 text-amber-950 ring-1 ring-amber-600'
                        : 'border-stone-200 bg-stone-50/50 text-stone-600 hover:bg-white'}
                    `}
                  >
                    <Bank size={20} weight={paymentMethod === 'spei' ? 'fill' : 'light'} className="text-amber-700" />
                    <span className="text-[11px] font-sans font-semibold">SPEI Directo</span>
                    <span className="text-[10px] text-stone-500 font-sans">Sin comisiones</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('whatsapp')}
                    className={`
                      p-3.5 rounded-xl border text-center flex flex-col items-center justify-center gap-1.5 transition-all
                      ${paymentMethod === 'whatsapp'
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-950 ring-1 ring-emerald-600'
                        : 'border-stone-200 bg-stone-50/50 text-stone-600 hover:bg-white'}
                    `}
                  >
                    <WhatsappLogo size={20} weight={paymentMethod === 'whatsapp' ? 'fill' : 'light'} className="text-[#25D366]" />
                    <span className="text-[11px] font-sans font-semibold">WhatsApp Concierge</span>
                    <span className="text-[10px] text-stone-500 font-sans">Atención directa</span>
                  </button>
                </div>

                {/* Method Details */}
                <div className="pt-3">
                  {paymentMethod === 'mercadopago' && (
                    <div className="p-4 bg-sky-50/70 border border-sky-200 rounded-xl text-xs space-y-2 text-sky-950 font-sans">
                      <div className="flex items-center gap-2 font-semibold">
                        <CheckCircle size={16} weight="fill" className="text-sky-600 shrink-0" />
                        <span>Checkout Pro Oficial de Mercado Pago México</span>
                      </div>
                      <p className="text-stone-600 text-[11px] leading-relaxed">
                        Serás redirigido de forma segura al portal oficial de Mercado Pago para elegir <strong>Tarjeta de crédito/débito, Meses sin Intereses, Efectivo en OXXO, SPEI o saldo Mercado Pago</strong>. Casa Verum nunca almacena ni procesa los datos de tu tarjeta.
                      </p>
                    </div>
                  )}

                  {paymentMethod === 'spei' && (
                    <div className="p-4 bg-amber-50/70 border border-amber-200 rounded-xl text-xs space-y-2 text-amber-950 font-sans">
                      <div className="flex items-center gap-2 font-semibold">
                        <Bank size={16} weight="fill" className="text-amber-600 shrink-0" />
                        <span>Transferencia SPEI Directa</span>
                      </div>
                      <p className="text-stone-600 text-[11px] leading-relaxed">
                        Al confirmar tu orden verás nuestra cuenta CLABE ({STORE_CONFIG.bankTransfer.bankName}) y tu folio único para usar como concepto de pago. Podrás enviar tu comprobante directo por WhatsApp.
                      </p>
                    </div>
                  )}

                  {paymentMethod === 'whatsapp' && (
                    <div className="p-4 bg-emerald-50/70 border border-emerald-200 rounded-xl text-xs space-y-2 text-emerald-950 font-sans">
                      <div className="flex items-center gap-2 font-semibold">
                        <WhatsappLogo size={16} weight="fill" className="text-[#25D366] shrink-0" />
                        <span>Pedido Asistido por WhatsApp Concierge</span>
                      </div>
                      <p className="text-stone-600 text-[11px] leading-relaxed">
                        Generaremos tu folio de orden y abriremos WhatsApp con el resumen completo de tus productos, cupón y dirección de entrega para coordinar el pago y envío directamente con nuestro equipo.
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Submit CTA */}
              <button
                type="submit"
                disabled={isProcessing}
                className={`
                  w-full min-h-[48px] py-4 px-6
                  bg-[var(--color-natura)] text-white
                  font-sans text-xs tracking-[0.2em] uppercase font-bold
                  rounded-xl shadow-lg
                  hover:bg-emerald-950 transition-all duration-300
                  flex items-center justify-center gap-3
                  ${isProcessing ? 'opacity-80 cursor-wait' : ''}
                `}
              >
                {isProcessing ? (
                  <>
                    <CircleNotch size={18} weight="bold" className="animate-spin text-amber-300" />
                    <span>
                      {paymentMethod === 'mercadopago' && !isSimulatedMode
                        ? 'Conectando con Mercado Pago...'
                        : 'Procesando Orden...'}
                    </span>
                  </>
                ) : (
                  <>
                    <ShieldCheck size={18} weight="fill" className="text-amber-400" />
                    <span>
                      {paymentMethod === 'mercadopago'
                        ? isSimulatedMode
                          ? `Simular Pago Mercado Pago · $${finalTotal.toLocaleString('es-MX')} MXN`
                          : `Ir a Pagar con Mercado Pago · $${finalTotal.toLocaleString('es-MX')} MXN`
                        : paymentMethod === 'whatsapp'
                          ? `Confirmar y Abrir WhatsApp · $${finalTotal.toLocaleString('es-MX')} MXN`
                          : `Confirmar Orden SPEI · $${finalTotal.toLocaleString('es-MX')} MXN`}
                    </span>
                  </>
                )}
              </button>

              <div className="flex items-center justify-center gap-4 text-[11px] text-stone-500 font-sans pt-1">
                <span>Garantía de Satisfacción 30 días</span>
                <span>·</span>
                <span>Atención Personalizada Casa Verum</span>
              </div>
            </form>
          </div>

          {/* ════════════ RIGHT COLUMN: ORDER SUMMARY SIDEBAR ════════════ */}
          <div className="lg:col-span-5 sticky top-24">
            <div className="bg-white rounded-2xl border border-stone-200 p-6 sm:p-7 shadow-sm space-y-6">

              <div className="flex items-center justify-between pb-4 border-b border-stone-100">
                <h3 className="font-serif text-xl text-[var(--color-natura)] font-light">Resumen del Ritual</h3>
                <span className="text-xs font-sans text-stone-400 font-medium">
                  {cartItems.reduce((acc, i) => acc + i.quantity, 0)} artículos
                </span>
              </div>

              {/* Items List */}
              <div className="max-h-72 overflow-y-auto space-y-4 pr-1 divide-y divide-stone-100">
                {cartItems.map((item) => (
                  <div key={item.id} className="pt-3 first:pt-0 flex items-center gap-3">
                    <div className="relative w-14 h-16 rounded-md bg-stone-100 overflow-hidden shrink-0 border border-stone-200/60 p-0.5">
                      {item.image ? (
                        <img src={item.image} alt={item.name} className="w-full h-full object-cover rounded" />
                      ) : (
                        <div className="w-full h-full bg-stone-200 rounded" />
                      )}
                      <span className="absolute -top-1 -right-1 bg-[var(--color-natura)] text-white text-[9px] w-4 h-4 rounded-full flex items-center justify-center font-bold font-sans">
                        {item.quantity}
                      </span>
                    </div>

                    <div className="flex-1 min-w-0">
                      <h4 className="text-xs font-serif font-medium text-stone-900 truncate">
                        {item.name}
                      </h4>
                      <p className="text-[10px] text-stone-400 font-sans">
                        Cantidad: {item.quantity}
                      </p>
                    </div>

                    <span className="text-xs font-medium font-sans text-stone-800">
                      ${(item.price * item.quantity).toLocaleString('es-MX')} MXN
                    </span>
                  </div>
                ))}
              </div>

              {/* Coupon Row */}
              <div className="pt-2 border-t border-stone-100">
                {appliedCoupon ? (
                  <div className="flex items-center justify-between bg-emerald-50 text-emerald-800 p-2.5 rounded-lg text-xs font-sans">
                    <div className="flex items-center gap-2">
                      <Tag size={15} weight="fill" className="text-emerald-600" />
                      <span>{appliedCoupon.code} ({appliedCoupon.label})</span>
                    </div>
                    <button
                      type="button"
                      onClick={removeCoupon}
                      className="text-stone-400 hover:text-red-700 font-bold"
                      aria-label="Quitar cupón"
                    >
                      ×
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleApplyCoupon} className="flex gap-2">
                    <input
                      type="text"
                      maxLength={24}
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value)}
                      placeholder="Código de descuento"
                      className="flex-1 text-xs px-3 py-2 bg-stone-50 border border-stone-200 rounded-md focus:bg-white focus:outline-none focus:border-[var(--color-natura)] uppercase font-mono"
                    />
                    <button
                      type="submit"
                      className="px-3 py-2 text-xs bg-stone-100 hover:bg-stone-200 text-stone-700 font-sans font-medium rounded-md transition-colors"
                    >
                      Aplicar
                    </button>
                  </form>
                )}
                {couponMessage && (
                  <p className={`text-[11px] mt-1.5 font-sans ${couponMessage.success ? 'text-emerald-600' : 'text-red-600'}`}>
                    {couponMessage.message}
                  </p>
                )}
              </div>

              {/* Calculation Totals */}
              <div className="space-y-2 text-xs font-sans text-stone-600 pt-3 border-t border-stone-100">
                <div className="flex justify-between items-center">
                  <span>Subtotal</span>
                  <span className="font-medium text-stone-900">${cartSubtotal.toLocaleString('es-MX')} MXN</span>
                </div>

                {discountAmount > 0 && (
                  <div className="flex justify-between items-center text-emerald-700">
                    <span>Descuento</span>
                    <span>-${discountAmount.toLocaleString('es-MX')} MXN</span>
                  </div>
                )}

                <div className="flex justify-between items-center">
                  <span>Envío ({shippingMethod === 'express' ? 'Express Prioritario' : 'Estándar'})</span>
                  <span className="font-medium text-stone-900">
                    {shippingCost === 0 ? (
                      <span className="text-emerald-700 font-semibold">Gratis</span>
                    ) : (
                      `$${shippingCost.toLocaleString('es-MX')} MXN`
                    )}
                  </span>
                </div>

                <div className="flex justify-between items-center text-sm font-semibold text-[var(--color-natura)] pt-3 border-t border-stone-200">
                  <span className="font-serif text-lg font-normal">Total a Pagar</span>
                  <div className="text-right">
                    <span className="text-xl font-bold font-sans text-[var(--color-natura)]">
                      ${finalTotal.toLocaleString('es-MX')}
                    </span>
                    <span className="text-[10px] text-stone-400 block tracking-widest uppercase">MXN · IVA Incluido</span>
                  </div>
                </div>
              </div>

              {/* Quality & Botanical Promise */}
              <div className="p-4 bg-stone-50 rounded-xl space-y-2 text-[11px] font-sans text-stone-500 border border-stone-200/70">
                <div className="flex items-center gap-1.5 font-medium text-stone-800">
                  <CheckCircle size={15} weight="fill" className="text-emerald-600" />
                  <span>Empaque Sustentable de Lujo</span>
                </div>
                <p className="leading-relaxed">
                  Cada pedido es empacado a mano con flores secas de lavanda, papel mineral reciclado y sello de cera botánica Casa Verum.
                </p>
              </div>

            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
