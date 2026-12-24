import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { 
  X, 
  Minus, 
  Plus, 
  ShoppingBag, 
  Tag, 
  Truck, 
  WhatsappLogo, 
  ShieldCheck, 
  ArrowRight,
  Trash
} from '@phosphor-icons/react';
import { useCart } from '../context/CartContext';
import { STORE_CONFIG } from '../config/storeConfig';
import { safeOpenExternalUrl } from '../utils/security';

const LUXURY_EASE = [0.16, 1, 0.3, 1];

export default function CartModal() {
  const navigate = useNavigate();
  const { 
    isCartOpen, 
    closeCart, 
    cartItems, 
    updateQuantity, 
    removeFromCart, 
    cartSubtotal,
    discountAmount,
    appliedCoupon,
    applyCoupon,
    removeCoupon,
    isFreeShipping,
    freeShippingRemaining,
    freeShippingThreshold,
    finalTotal
  } = useCart();

  const [couponInput, setCouponInput] = useState('');
  const [couponError, setCouponError] = useState('');
  const [couponSuccess, setCouponSuccess] = useState('');

  const handleApplyCoupon = (e) => {
    e.preventDefault();
    if (!couponInput.trim()) return;
    const res = applyCoupon(couponInput);
    if (res.success) {
      setCouponSuccess(res.message);
      setCouponError('');
      setCouponInput('');
    } else {
      setCouponError(res.message);
      setCouponSuccess('');
    }
  };

  const handleProceedToCheckout = () => {
    closeCart();
    navigate('/checkout');
  };

  const handleWhatsAppOrder = () => {
    const phone = String(STORE_CONFIG.whatsapp.phoneNumber).replace(/\D/g, '');
    if (!/^\d{10,15}$/.test(phone)) return;

    let message = `${STORE_CONFIG.whatsapp.customWelcomeMessage}\n\n`;
    cartItems.forEach((item, idx) => {
      message += `${idx + 1}. ${item.name} (x${item.quantity}) - $${(item.price * item.quantity).toLocaleString('es-MX')} MXN\n`;
    });
    if (appliedCoupon) {
      message += `\nCupón aplicado: ${appliedCoupon.code} (-$${discountAmount.toLocaleString('es-MX')} MXN)`;
    }
    message += `\nSubtotal: $${cartSubtotal.toLocaleString('es-MX')} MXN`;
    message += `\n¿Me podrían apoyar con los datos para entrega y pago? Muchas gracias.`;

    const encoded = encodeURIComponent(message);
    safeOpenExternalUrl(`https://wa.me/${phone}?text=${encoded}`);
  };

  // Shipping progress percentage
  const shippingPercent = Math.min(100, Math.round((cartSubtotal / freeShippingThreshold) * 100));

  return (
    <AnimatePresence>
      {isCartOpen && (
        <>
          {/* Backdrop Blur Overlay */}
          <motion.div
            className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4, ease: LUXURY_EASE }}
            onClick={closeCart}
          />

          {/* Slide-over Panel */}
          <motion.div
            className="fixed inset-y-0 right-0 z-50 w-full sm:w-[480px] h-[100dvh] bg-white shadow-2xl flex flex-col"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.5, ease: LUXURY_EASE }}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-6 sm:px-8 py-5 border-b border-stone-200 bg-white">
              <div className="flex items-center gap-3">
                <ShoppingBag size={22} weight="thin" className="text-[var(--color-natura)]" />
                <h2 className="font-serif text-2xl text-[var(--color-natura)] font-light">Tu Ritual de Compra</h2>
                <span className="text-xs font-sans text-stone-500 bg-stone-100 px-2 py-0.5 rounded-full">
                  {cartItems.reduce((acc, i) => acc + i.quantity, 0)} {cartItems.reduce((acc, i) => acc + i.quantity, 0) === 1 ? 'pieza' : 'piezas'}
                </span>
              </div>
              <button
                onClick={closeCart}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center text-stone-400 hover:text-[var(--color-natura)] hover:bg-stone-50 rounded-full transition-colors"
                aria-label="Cerrar carrito"
              >
                <X size={20} weight="thin" />
              </button>
            </div>

            {/* Free Shipping Progress Bar */}
            <div className="px-6 sm:px-8 py-3.5 bg-[#fbfbf9] border-b border-stone-200/70">
              <div className="flex items-center justify-between text-xs font-sans mb-1.5">
                <div className="flex items-center gap-1.5 text-[var(--color-natura)] font-medium">
                  <Truck size={15} weight="duotone" className="text-[var(--color-dorado)]" />
                  {isFreeShipping ? (
                    <span className="text-emerald-700">¡Calificas para Envío Gratis! ✨</span>
                  ) : (
                    <span>
                      Faltan <strong className="text-[var(--color-dorado)] font-semibold">${freeShippingRemaining.toLocaleString('es-MX')} MXN</strong> para envío gratis
                    </span>
                  )}
                </div>
                <span className="text-[11px] text-stone-600">{shippingPercent}%</span>
              </div>
              <div className="w-full h-1.5 bg-stone-200 rounded-full overflow-hidden">
                <motion.div
                  className="h-full bg-gradient-to-r from-[var(--color-dorado)] to-emerald-600 rounded-full"
                  initial={{ width: 0 }}
                  animate={{ width: `${shippingPercent}%` }}
                  transition={{ duration: 0.5, ease: LUXURY_EASE }}
                />
              </div>
            </div>

            {/* Cart Items List */}
            <div className="flex-1 overflow-y-auto px-6 sm:px-8 py-6 flex flex-col gap-5 divide-y divide-stone-100">
              {cartItems.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-center py-12 px-4">
                  <div className="w-20 h-20 rounded-full bg-stone-50 flex items-center justify-center mb-5 text-stone-300">
                    <ShoppingBag size={40} weight="thin" />
                  </div>
                  <p className="font-sans text-stone-500 font-light tracking-wider uppercase text-xs mb-2">
                    Tu canasta botánica está vacía
                  </p>
                  <p className="font-serif text-[var(--color-natura)] text-xl font-light italic mb-6">
                    Comienza tu ritual de cuidado puro
                  </p>
                  <button
                    onClick={() => {
                      closeCart();
                      navigate('/catalogo');
                    }}
                    className="
                      px-6 py-2.5 rounded-full
                      bg-[var(--color-natura)] text-white
                      font-sans text-xs tracking-widest uppercase
                      hover:bg-emerald-950 transition-colors
                    "
                  >
                    Explorar Catálogo
                  </button>
                </div>
              ) : (
                cartItems.map((item) => (
                  <div key={item.id} className="pt-4 first:pt-0 flex gap-4 items-center group">
                    {/* Item Image */}
                    <div className="w-20 h-24 rounded-lg shrink-0 overflow-hidden bg-stone-100 border border-stone-200/60 flex items-center justify-center p-1">
                      {item.image ? (
                        <img src={item.image} alt={item.name} className="w-full h-full object-cover rounded-md" />
                      ) : (
                        <div className="w-full h-full bg-stone-200 rounded-md" />
                      )}
                    </div>
                    
                    {/* Item Details */}
                    <div className="flex-1 flex flex-col justify-center min-w-0">
                      <div className="flex justify-between items-start mb-1">
                        <h3 className="font-serif text-base text-[var(--color-natura)] leading-snug truncate pr-2 font-medium">
                          {item.name}
                        </h3>
                        <button
                          onClick={() => removeFromCart(item.id)}
                          className="text-stone-400 hover:text-red-600 transition-colors min-w-[36px] min-h-[36px] flex items-center justify-center"
                          aria-label="Eliminar producto"
                          title="Eliminar"
                        >
                          <Trash size={16} weight="light" />
                        </button>
                      </div>
                      
                      <p className="font-sans text-[var(--color-dorado)] font-medium text-sm mb-2.5">
                        ${item.price.toLocaleString('es-MX')} MXN
                      </p>

                      {/* Quantity Controls & Line Total */}
                      <div className="flex items-center justify-between">
                        <div className="flex items-center border border-stone-200 rounded-md overflow-hidden bg-stone-50">
                          <button
                            onClick={() => updateQuantity(item.id, -1)}
                            className="min-w-[36px] min-h-[36px] flex items-center justify-center text-stone-600 hover:bg-stone-200 transition-colors"
                            aria-label="Disminuir cantidad"
                          >
                            <Minus size={11} weight="bold" />
                          </button>
                          <span className="font-sans text-xs font-medium text-[var(--color-natura)] w-8 text-center tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            onClick={() => updateQuantity(item.id, 1)}
                            className="min-w-[36px] min-h-[36px] flex items-center justify-center text-stone-600 hover:bg-stone-200 transition-colors"
                            aria-label="Aumentar cantidad"
                          >
                            <Plus size={11} weight="bold" />
                          </button>
                        </div>

                        <span className="font-sans text-xs font-semibold text-stone-700">
                          ${(item.price * item.quantity).toLocaleString('es-MX')} MXN
                        </span>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Footer / Summary & Actions */}
            {cartItems.length > 0 && (
              <div className="px-5 sm:px-8 pt-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] bg-[#fafaf9] border-t border-stone-200 flex flex-col gap-4">
                {/* Coupon Code Section */}
                <div>
                  {appliedCoupon ? (
                    <div className="flex items-center justify-between bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 text-xs">
                      <div className="flex items-center gap-2 text-emerald-800">
                        <Tag size={15} weight="fill" className="text-emerald-600" />
                        <span>Cupón <strong>{appliedCoupon.code}</strong> ({appliedCoupon.label})</span>
                      </div>
                      <button
                        onClick={removeCoupon}
                        className="text-stone-400 hover:text-red-700 font-medium ml-2 text-[11px]"
                      >
                        Quitar
                      </button>
                    </div>
                  ) : (
                    <form onSubmit={handleApplyCoupon} className="flex gap-2">
                      <div className="relative flex-1">
                        <input
                          type="text"
                          maxLength={24}
                          value={couponInput}
                          onChange={(e) => setCouponInput(e.target.value)}
                          placeholder="¿Tienes cupón? Ej. CASAVER10"
                          className="w-full text-xs px-3 py-2 bg-white border border-stone-200 rounded-md focus:outline-none focus:border-[var(--color-natura)] uppercase font-mono"
                        />
                      </div>
                      <button
                        type="submit"
                        className="px-3 py-2 text-xs bg-stone-200 hover:bg-stone-300 text-stone-800 font-sans font-medium rounded-md transition-colors"
                      >
                        Aplicar
                      </button>
                    </form>
                  )}
                  {couponError && <p className="text-[11px] text-red-600 mt-1 font-sans">{couponError}</p>}
                  {couponSuccess && <p className="text-[11px] text-emerald-600 mt-1 font-sans">{couponSuccess}</p>}
                </div>

                {/* Calculation Breakdown */}
                <div className="space-y-1.5 text-xs font-sans text-stone-600 pt-2 border-t border-stone-200/80">
                  <div className="flex justify-between items-center">
                    <span>Subtotal</span>
                    <span className="font-medium text-stone-900">${cartSubtotal.toLocaleString('es-MX')} MXN</span>
                  </div>

                  {discountAmount > 0 && (
                    <div className="flex justify-between items-center text-emerald-700">
                      <span>Descuento aplicado</span>
                      <span>-${discountAmount.toLocaleString('es-MX')} MXN</span>
                    </div>
                  )}

                  <div className="flex justify-between items-center">
                    <span>Envío nacional</span>
                    <span>
                      {isFreeShipping ? (
                        <span className="text-emerald-700 font-medium">Gratis</span>
                      ) : (
                        'Calculado en el checkout'
                      )}
                    </span>
                  </div>

                  <div className="flex justify-between items-center text-sm font-semibold text-[var(--color-natura)] pt-2 border-t border-stone-200">
                    <span>Total estimado</span>
                    <span className="text-base font-bold">${finalTotal.toLocaleString('es-MX')} MXN</span>
                  </div>
                </div>

                {/* Checkout CTA Buttons */}
                <div className="flex flex-col gap-2 pt-1">
                  <button
                    onClick={handleProceedToCheckout}
                    className="
                      w-full min-h-[48px] py-3.5 px-4
                      bg-[var(--color-natura)] text-white
                      font-sans text-xs tracking-[0.16em] uppercase font-semibold
                      rounded-md shadow-sm
                      hover:bg-emerald-950 transition-all duration-300
                      flex items-center justify-center gap-2 group
                    "
                  >
                    <span>Finalizar Compra Segura</span>
                    <ArrowRight size={16} weight="bold" className="group-hover:translate-x-1 transition-transform" />
                  </button>

                  <button
                    onClick={handleWhatsAppOrder}
                    className="
                      w-full min-h-[44px] py-2.5 px-4
                      bg-[#25D366]/10 text-emerald-900 hover:bg-[#25D366]/20
                      border border-[#25D366]/30
                      font-sans text-xs tracking-wider uppercase font-medium
                      rounded-md transition-colors
                      flex items-center justify-center gap-2
                    "
                  >
                    <WhatsappLogo size={18} weight="fill" className="text-[#25D366]" />
                    <span>O ordenar vía WhatsApp Concierge</span>
                  </button>
                </div>

                {/* Trust Badges */}
                <div className="flex items-center justify-center gap-4 text-[10px] text-stone-600 font-sans pt-1">
                  <div className="flex items-center gap-1">
                    <ShieldCheck size={14} weight="fill" className="text-[var(--color-dorado)]" />
                    <span>Pago Encriptado SSL</span>
                  </div>
                  <span>·</span>
                  <span>Envíos a todo México</span>
                  <span>·</span>
                  <span>Garantía de Satisfacción</span>
                </div>
              </div>
            )}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
