import { useEffect, useState, useRef } from 'react';
import { motion } from 'framer-motion';
import { Link, useSearchParams } from 'react-router-dom';
import {
  CheckCircle,
  Package,
  Truck,
  MapPin,
  Printer,
  WhatsappLogo,
  Sparkle,
  CreditCard,
  Bank,
  QrCode,
  ArrowRight,
  Receipt,
  Trash,
  CircleNotch,
  Clock,
  Warning,
} from '@phosphor-icons/react';
import { useCart } from '../context/CartContext';
import { STORE_CONFIG } from '../config/storeConfig';
import { maskEmail, maskPhone, safeOpenExternalUrl } from '../utils/security';
import { verifyMercadoPagoPayment } from '../services/paymentGateway';

const LUXURY_EASE = [0.16, 1, 0.3, 1];
const DAY_MS = 24 * 60 * 60 * 1000;

export default function OrderConfirmation() {
  const [searchParams] = useSearchParams();
  const { lastOrder, clearLastOrder, finalizeExternalOrder } = useCart();

  const source = searchParams.get('source');
  const paymentIdParam =
    searchParams.get('payment_id') || searchParams.get('collection_id');
  const externalRefParam = searchParams.get('external_reference');
  const needsMpVerification =
    source === 'mp' && Boolean(paymentIdParam) && Boolean(externalRefParam);

  const [verificationState, setVerificationState] = useState(
    needsMpVerification ? 'verifying' : 'idle'
  );
  const [verificationMessage, setVerificationMessage] = useState('');
  const verifiedKeyRef = useRef('');

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    if (!needsMpVerification) return undefined;
    const verificationKey = `${paymentIdParam}:${externalRefParam}`;
    if (verifiedKeyRef.current === verificationKey) return undefined;
    verifiedKeyRef.current = verificationKey;

    let cancelled = false;

    verifyMercadoPagoPayment({
      paymentId: paymentIdParam,
      externalReference: externalRefParam,
    })
      .then((result) => {
        if (cancelled) return;
        finalizeExternalOrder({
          paymentId: result.paymentId,
          verifiedStatus: result.status,
          paymentMethodId: result.paymentMethodId,
          paymentTypeId: result.paymentTypeId,
          externalReference: result.externalReference,
        });
        setVerificationState(result.status || 'approved');
      })
      .catch((err) => {
        if (cancelled) return;
        setVerificationState('error');
        setVerificationMessage(
          err?.message || 'No pudimos verificar el estado del pago con Mercado Pago.'
        );
      });

    return () => {
      cancelled = true;
    };
  }, [
    externalRefParam,
    finalizeExternalOrder,
    needsMpVerification,
    paymentIdParam,
  ]);

  if (!lastOrder) {
    return (
      <div className="min-h-screen bg-[#fafaf9] pt-32 pb-20 px-6 flex items-center justify-center">
        <div className="max-w-md w-full bg-white rounded-2xl p-8 text-center shadow-sm border border-stone-200">
          <div className="w-16 h-16 rounded-full bg-emerald-50 text-[var(--color-natura)] flex items-center justify-center mx-auto mb-4">
            <Receipt size={32} weight="light" />
          </div>
          <h1 className="font-serif text-2xl text-[var(--color-natura)] mb-2 font-light">
            No hay una orden activa en esta sesión
          </h1>
          <p className="font-sans text-xs text-stone-500 mb-6 leading-relaxed">
            {verificationState === 'verifying'
              ? 'Verificando tu pago con Mercado Pago...'
              : 'Por seguridad y privacidad, los comprobantes de compra se mantienen disponibles únicamente durante tu sesión activa.'}
          </p>
          <Link
            to="/catalogo"
            className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-[var(--color-natura)] text-white font-sans text-xs uppercase tracking-widest rounded-md hover:bg-emerald-950 transition-colors"
          >
            <span>Explorar Catálogo</span>
            <ArrowRight size={14} />
          </Link>
        </div>
      </div>
    );
  }

  const order = lastOrder;
  const effectiveStatus =
    verificationState !== 'idle'
      ? verificationState
      : order.payment?.status || 'approved';

  const isVerifying = effectiveStatus === 'verifying';
  const isPendingPayment =
    effectiveStatus === 'pending' || effectiveStatus === 'in_process';
  const isRejectedOrError =
    effectiveStatus === 'rejected' || effectiveStatus === 'error';

  const createdTimestamp = Number.isFinite(Date.parse(order.createdAt))
    ? Date.parse(order.createdAt)
    : 0;

  const formattedDate = new Date(createdTimestamp).toLocaleDateString('es-MX', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const minDays = order.shippingMethod === 'express' ? 1 : 3;
  const maxDays = order.shippingMethod === 'express' ? 2 : 5;

  const deliveryStart = new Date(createdTimestamp + minDays * DAY_MS).toLocaleDateString('es-MX', {
    day: 'numeric',
    month: 'short',
  });
  const deliveryEnd = new Date(createdTimestamp + maxDays * DAY_MS).toLocaleDateString('es-MX', {
    day: 'numeric',
    month: 'short',
  });

  const handlePrint = () => {
    window.print();
  };

  const handleWhatsAppHelp = () => {
    const text = encodeURIComponent(
      `Hola ${STORE_CONFIG.brand.name}, te comparto mi orden ${order.id} por $${order.total?.toLocaleString('es-MX')} MXN para seguimiento / comprobante. ¡Gracias!`
    );
    safeOpenExternalUrl(`https://wa.me/${STORE_CONFIG.whatsapp.phoneNumber}?text=${text}`);
  };

  const maskedEmail = maskEmail(order.customer?.email);
  const maskedPhone = maskPhone(order.customer?.phone);

  return (
    <div className="min-h-screen bg-[#fafaf9] pt-24 sm:pt-36 pb-20 sm:pb-24">
      <div className="max-w-4xl mx-auto px-4 sm:px-8">

        {/* Celebration / Status Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: LUXURY_EASE }}
          className="text-center mb-10"
        >
          <div
            className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 border shadow-sm ${
              isVerifying
                ? 'bg-sky-50 text-sky-700 border-sky-200'
                : isRejectedOrError
                  ? 'bg-red-50 text-red-700 border-red-200'
                  : isPendingPayment
                    ? 'bg-amber-50 text-amber-700 border-amber-200'
                    : 'bg-emerald-50 text-emerald-700 border-emerald-200'
            }`}
          >
            {isVerifying ? (
              <CircleNotch size={34} className="animate-spin" />
            ) : isRejectedOrError ? (
              <Warning size={34} weight="fill" />
            ) : isPendingPayment ? (
              <Clock size={34} weight="fill" />
            ) : (
              <CheckCircle size={36} weight="fill" />
            )}
          </div>

          <div className="flex items-center justify-center gap-2 mb-2 text-[var(--color-dorado)]">
            <Sparkle size={14} weight="fill" />
            <span className="font-sans text-xs tracking-[0.25em] uppercase font-semibold">
              Orden #{order.id} {order.payment?.provider === 'simulated' ? '(Simulación)' : ''}
            </span>
            <Sparkle size={14} weight="fill" />
          </div>

          <h1 className="font-serif text-3xl sm:text-5xl text-[var(--color-natura)] font-light tracking-tight mb-3">
            {isVerifying
              ? 'Verificando tu Pago...'
              : isRejectedOrError
                ? 'Pago No Completado'
                : isPendingPayment
                  ? 'Orden Registrada · Pago Pendiente'
                  : '¡Tu Ritual está en Camino!'}
          </h1>
          <p className="font-sans text-xs sm:text-sm text-stone-500 max-w-lg mx-auto leading-relaxed">
            {isVerifying
              ? 'Estamos confirmando tu transacción directamente con Mercado Pago.'
              : isRejectedOrError
                ? verificationMessage ||
                  'El pago fue rechazado o no pudo verificarse. Puedes volver al checkout para intentar de nuevo.'
                : isPendingPayment
                  ? `Tu folio está reservado. Completa tu pago (${order.payment?.method === 'spei' ? 'transferencia SPEI' : 'OXXO / SPEI de Mercado Pago'}) y compártenos tu comprobante para agilizar el envío. Enviamos los detalles al correo ${maskedEmail}.`
                  : `Hemos registrado tu orden con devoción en nuestro sistema. Enviamos la confirmación al correo ${maskedEmail}.`}
          </p>
        </motion.div>

        {isRejectedOrError && (
          <div className="mb-8 text-center">
            <Link
              to="/checkout"
              className="inline-flex items-center gap-2 px-6 py-3 bg-[var(--color-natura)] text-white text-xs font-sans uppercase tracking-widest rounded-lg hover:bg-emerald-950 transition-colors"
            >
              <span>Reintentar en Checkout</span>
              <ArrowRight size={14} />
            </Link>
          </div>
        )}

        {/* Live Timeline Tracker */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.1, ease: LUXURY_EASE }}
          className="bg-white rounded-2xl border border-stone-200 p-6 sm:p-8 shadow-sm mb-8"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-stone-100 mb-6">
            <div>
              <span className="text-[10px] font-sans uppercase tracking-widest text-stone-400 block mb-1">
                Fecha del Pedido
              </span>
              <span className="text-xs font-sans font-medium text-stone-800">{formattedDate}</span>
            </div>
            <div>
              <span className="text-[10px] font-sans uppercase tracking-widest text-stone-400 block mb-1">
                Entrega Estimada
              </span>
              <span className="text-xs font-sans font-bold text-[var(--color-natura)]">
                {deliveryStart} — {deliveryEnd}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 sm:gap-2 relative">
            <div className="flex sm:flex-col items-center sm:text-center gap-3 sm:gap-2">
              <div
                className={`w-10 h-10 rounded-full text-white flex items-center justify-center text-sm shadow-sm shrink-0 ${
                  isRejectedOrError
                    ? 'bg-red-500'
                    : isPendingPayment || isVerifying
                      ? 'bg-amber-500'
                      : 'bg-emerald-600'
                }`}
              >
                {isPendingPayment || isVerifying ? (
                  <Clock size={20} weight="bold" />
                ) : (
                  <CheckCircle size={20} weight="bold" />
                )}
              </div>
              <div>
                <span className="text-xs font-sans font-bold text-stone-900 block">
                  {isPendingPayment ? 'Pendiente de Pago' : 'Orden Aprobada'}
                </span>
                <span className="text-[10px] text-stone-400 font-sans">
                  {isPendingPayment ? 'Esperando confirmación' : 'Registro verificado'}
                </span>
              </div>
            </div>

            <div className={`flex sm:flex-col items-center sm:text-center gap-3 sm:gap-2 ${isPendingPayment ? 'opacity-50' : ''}`}>
              <div className="w-10 h-10 rounded-full bg-amber-500 text-white flex items-center justify-center text-sm shadow-sm shrink-0 animate-pulse">
                <Package size={20} weight="bold" />
              </div>
              <div>
                <span className="text-xs font-sans font-bold text-[var(--color-dorado)] block">Empaque en Botica</span>
                <span className="text-[10px] text-stone-500 font-sans">Curación artesanal</span>
              </div>
            </div>

            <div className="flex sm:flex-col items-center sm:text-center gap-3 sm:gap-2 opacity-50">
              <div className="w-10 h-10 rounded-full bg-stone-100 text-stone-400 flex items-center justify-center text-sm shrink-0">
                <Truck size={20} weight="regular" />
              </div>
              <div>
                <span className="text-xs font-sans font-medium text-stone-800 block">En Camino</span>
                <span className="text-[10px] text-stone-400 font-sans">Guía de paquetería</span>
              </div>
            </div>

            <div className="flex sm:flex-col items-center sm:text-center gap-3 sm:gap-2 opacity-50">
              <div className="w-10 h-10 rounded-full bg-stone-100 text-stone-400 flex items-center justify-center text-sm shrink-0">
                <MapPin size={20} weight="regular" />
              </div>
              <div>
                <span className="text-xs font-sans font-medium text-stone-800 block">Entregado</span>
                <span className="text-[10px] text-stone-400 font-sans">En tu santuario</span>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Detailed Receipt Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2, ease: LUXURY_EASE }}
          className="bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-sm mb-8"
        >
          {/* Card Header */}
          <div className="p-6 sm:p-8 bg-[#fafaf9] border-b border-stone-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-serif text-2xl text-[var(--color-natura)] font-light">
                Comprobante de Orden
              </h2>
              <p className="text-xs text-stone-500 font-sans mt-0.5">
                Folio Digital: {order.id}
                {order.payment?.transactionId ? ` · Pago: ${order.payment.transactionId}` : ''}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row flex-wrap gap-2">
              <button
                type="button"
                onClick={handlePrint}
                className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-3.5 py-2 bg-white border border-stone-200 text-stone-700 rounded-lg text-xs font-sans hover:bg-stone-50 transition-colors shadow-2xs"
              >
                <Printer size={15} />
                <span>Imprimir Recibo</span>
              </button>

              <button
                type="button"
                onClick={handleWhatsAppHelp}
                className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-3.5 py-2 bg-[#25D366]/10 text-emerald-900 border border-[#25D366]/30 rounded-lg text-xs font-sans hover:bg-[#25D366]/20 transition-colors"
              >
                <WhatsappLogo size={16} weight="fill" className="text-[#25D366]" />
                <span>Enviar por WhatsApp</span>
              </button>

              <button
                type="button"
                onClick={clearLastOrder}
                className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-3.5 py-2 bg-white border border-stone-200 text-stone-600 rounded-lg text-xs font-sans hover:text-red-700 hover:border-red-200 transition-colors"
                title="Borrar datos de esta sesión"
              >
                <Trash size={14} />
                <span>Cerrar comprobante</span>
              </button>
            </div>
          </div>

          <div className="p-6 sm:p-8 space-y-6">

            {/* Delivery & Payment Details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs font-sans text-stone-600 pb-6 border-b border-stone-100">
              <div>
                <span className="font-semibold text-stone-900 block mb-1 uppercase tracking-wider text-[10px]">
                  Dirección de Entrega
                </span>
                <p className="text-stone-800 font-medium">
                  {order.customer?.firstName} {order.customer?.lastName}
                </p>
                <p>{order.customer?.street} #{order.customer?.extNumber}</p>
                <p>{order.customer?.colonia}, CP {order.customer?.postalCode}</p>
                <p>{order.customer?.city}, {order.customer?.state}</p>
                <p className="mt-1 text-stone-400">Tel: {maskedPhone}</p>
              </div>

              <div>
                <span className="font-semibold text-stone-900 block mb-1 uppercase tracking-wider text-[10px]">
                  Método de Pago
                </span>
                <div className="flex items-center gap-2 text-stone-800 font-medium">
                  {order.payment?.method === 'card' && (
                    <>
                      <CreditCard size={18} className="text-stone-500" />
                      <span>{order.payment?.cardBrand || 'Tarjeta'} terminada en •••• {order.payment?.lastFour || '••••'}</span>
                    </>
                  )}
                  {order.payment?.method === 'mercadopago' && (
                    <div className="space-y-1">
                      <p className="flex items-center gap-1.5">
                        <CreditCard size={16} className="text-sky-600" />
                        <span>Mercado Pago México</span>
                      </p>
                      {order.payment?.paymentMethodId && (
                        <p className="text-[11px] text-stone-500 font-normal">
                          Medio: {order.payment.paymentMethodId.toUpperCase()}
                        </p>
                      )}
                    </div>
                  )}
                  {order.payment?.method === 'whatsapp' && (
                    <p className="flex items-center gap-1.5">
                      <WhatsappLogo size={16} weight="fill" className="text-[#25D366]" />
                      <span>WhatsApp Concierge</span>
                    </p>
                  )}
                  {order.payment?.method === 'spei' && (
                    <div className="space-y-1">
                      <p className="flex items-center gap-1.5"><Bank size={16} /> Transferencia SPEI ({STORE_CONFIG.bankTransfer.bankName})</p>
                      <p className="font-mono text-[11px] text-amber-900 bg-amber-50 p-2.5 rounded-lg border border-amber-200">
                        <strong>Banco:</strong> {STORE_CONFIG.bankTransfer.bankName}<br />
                        <strong>Beneficiario:</strong> {STORE_CONFIG.bankTransfer.beneficiary}<br />
                        <strong>CLABE:</strong> {STORE_CONFIG.bankTransfer.clabe}<br />
                        <strong>Concepto:</strong> {order.id}
                      </p>
                    </div>
                  )}
                  {order.payment?.method === 'oxxo' && (
                    <div className="space-y-1">
                      <p className="flex items-center gap-1.5"><QrCode size={16} /> OXXO Pay</p>
                      <p className="font-mono text-[11px] text-red-900 bg-red-50 p-2 rounded border border-red-200">
                        Referencia: {order.payment?.oxxoReference || 'DEMO-PENDIENTE'}<br />
                        Válido por 48 horas
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Products List */}
            <div>
              <span className="font-semibold text-stone-900 block mb-3 uppercase tracking-wider text-[10px]">
                Productos Incluidos
              </span>
              <div className="divide-y divide-stone-100">
                {order.items?.map((item) => (
                  <div key={item.id} className="py-3 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-14 rounded-md bg-stone-100 overflow-hidden shrink-0 border border-stone-200 p-0.5">
                        {item.image ? (
                          <img src={item.image} alt={item.name} className="w-full h-full object-cover rounded" />
                        ) : (
                          <div className="w-full h-full bg-stone-200 rounded" />
                        )}
                      </div>
                      <div>
                        <h4 className="text-xs font-serif font-medium text-stone-900">{item.name}</h4>
                        <span className="text-[11px] text-stone-400 font-sans">
                          {item.quantity} × ${item.price.toLocaleString('es-MX')} MXN
                        </span>
                      </div>
                    </div>

                    <span className="text-xs font-semibold font-sans text-stone-800">
                      ${(item.price * item.quantity).toLocaleString('es-MX')} MXN
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Totals Breakdown */}
            <div className="pt-4 border-t border-stone-100 space-y-1.5 text-xs font-sans text-stone-600">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>${order.subtotal?.toLocaleString('es-MX')} MXN</span>
              </div>
              {order.discount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Descuento</span>
                  <span>-${order.discount?.toLocaleString('es-MX')} MXN</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>Envío</span>
                <span>{order.shippingCost === 0 ? 'Gratis' : `$${order.shippingCost} MXN`}</span>
              </div>
              <div className="flex justify-between text-base font-bold text-[var(--color-natura)] pt-2 border-t border-stone-200">
                <span className="font-serif text-lg font-normal">Total</span>
                <span>${order.total?.toLocaleString('es-MX')} MXN</span>
              </div>
            </div>

          </div>
        </motion.div>

        {/* Bottom Navigation */}
        <div className="text-center pt-4">
          <Link
            to="/catalogo"
            className="
              inline-flex items-center gap-2
              px-8 py-3.5
              bg-[var(--color-natura)] text-white
              font-sans text-xs tracking-widest uppercase font-semibold
              rounded-full hover:bg-emerald-950 transition-colors shadow-sm
            "
          >
            <span>Continuar Explorando la Colección</span>
            <ArrowRight size={15} />
          </Link>
        </div>

      </div>
    </div>
  );
}
