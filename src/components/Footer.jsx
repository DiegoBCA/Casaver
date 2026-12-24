import { useState, useEffect } from 'react';
import { InstagramLogo, WhatsappLogo, X, ShieldCheck } from '@phosphor-icons/react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link } from 'react-router-dom';
import logo from '../assets/logo.png';
import { STORE_CONFIG } from '../config/storeConfig';

const LEGAL_DOCS = {
  shipping: {
    title: 'Política de Envíos',
    body: [
      `Todos nuestros rituales botánicos se preparan en Puebla, México y se envían a toda la República Mexicana mediante paqueterías certificadas (${STORE_CONFIG.shipping.couriers.join(', ')}).`,
      `El Envío Estándar tiene un tiempo estimado de entrega de 3 a 5 días hábiles ($${STORE_CONFIG.shipping.standardShippingCost} MXN, o sin costo en compras iguales o superiores a $${STORE_CONFIG.shipping.freeShippingThreshold.toLocaleString('es-MX')} MXN). El Envío Express Prioritario demora de 1 a 2 días hábiles ($${STORE_CONFIG.shipping.expressShippingCost} MXN).`,
      'Recibirás tu guía de rastreo al correo electrónico proporcionado una vez que tu pedido salga de nuestra botica.',
    ],
  },
  privacy: {
    title: 'Aviso de Privacidad (LFPDPPP)',
    body: [
      `${STORE_CONFIG.brand.name} protege tus datos personales conforme a la Ley Federal de Protección de Datos Personales en Posesión de los Particulares (LFPDPPP).`,
      'Principio de minimización: los datos de contacto y entrega capturados en el checkout se utilizan exclusivamente para procesar tu pedido y coordinar el envío. En esta aplicación web, la información del comprobante se conserva únicamente de forma temporal durante la sesión activa del navegador (sessionStorage con expiración automática) y nunca almacenamos números de tarjeta o CVV.',
      `Puedes ejercer tus derechos ARCO (Acceso, Rectificación, Cancelación y Oposición) escribiendo a ${STORE_CONFIG.brand.supportEmail}.`,
    ],
  },
  terms: {
    title: 'Términos del Ritual y Uso del Sitio',
    body: [
      'Nuestros productos botánicos, jabones artesanales, esencias y tisanas están elaborados con ingredientes naturales de uso cosmético y bienestar general. No sustituyen diagnósticos ni tratamientos médicos.',
      'Garantía de Satisfacción de 30 días: si algún producto llega dañado durante el traslado, contáctanos por WhatsApp o correo con tu folio de orden para reponerlo sin costo.',
      'Queda prohibido el uso automatizado, raspado de datos o intento de alteración de precios, cupones o disponibilidad del sitio.',
    ],
  },
};

export default function Footer() {
  const [activeDocKey, setActiveDocKey] = useState(null);

  useEffect(() => {
    if (!activeDocKey) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setActiveDocKey(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeDocKey]);

  const activeDoc = activeDocKey ? Reflect.get(LEGAL_DOCS, activeDocKey) : null;

  return (
    <footer className="bg-white border-t border-stone-200">
      <div className="max-w-7xl mx-auto px-6 sm:px-8 lg:px-12 py-14 sm:py-20 lg:py-28">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-12 md:gap-16 lg:gap-24">

          {/* ── Column 1: La Marca ── */}
          <div className="flex flex-col items-start">
            <motion.div
              className="inline-block mb-6"
              whileHover={{ scale: 1.02 }}
              transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            >
              <Link to="/" aria-label="Inicio Casa Verum">
                <img
                  src={logo}
                  alt="Casa Verum"
                  className="h-14 w-auto object-contain opacity-80 mix-blend-multiply"
                />
              </Link>
            </motion.div>
            <p className="font-sans text-sm text-madera font-light leading-relaxed max-w-xs">
              Alta botánica y astrología. Formulaciones de ultra-lujo para conectar con tu verdadera esencia.
            </p>
          </div>

          {/* ── Column 2: Legal y Envíos ── */}
          <div className="flex flex-col">
            <h4 className="font-serif text-lg text-natura mb-8 tracking-wider">
              Legal & Envíos
            </h4>
            <ul className="space-y-2">
              <li>
                <button
                  type="button"
                  onClick={() => setActiveDocKey('shipping')}
                  className="min-h-[44px] inline-flex items-center font-sans text-xs tracking-wide text-madera hover:text-natura transition-colors duration-300 cursor-pointer text-left"
                >
                  Política de Envíos
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setActiveDocKey('privacy')}
                  className="min-h-[44px] inline-flex items-center font-sans text-xs tracking-wide text-madera hover:text-natura transition-colors duration-300 cursor-pointer text-left"
                >
                  Aviso de Privacidad
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setActiveDocKey('terms')}
                  className="min-h-[44px] inline-flex items-center font-sans text-xs tracking-wide text-madera hover:text-natura transition-colors duration-300 cursor-pointer text-left"
                >
                  Términos del Ritual
                </button>
              </li>
            </ul>
          </div>

          {/* ── Column 3: Comunidad & Atención ── */}
          <div className="flex flex-col">
            <h4 className="font-serif text-lg text-natura mb-8 tracking-wider">
              Atención & Comunidad
            </h4>
            <div className="space-y-4">
              <motion.a
                href="https://instagram.com/vertarot"
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] flex items-center gap-3 font-sans text-xs tracking-widest uppercase text-madera hover:text-natura transition-colors duration-300 group"
                whileHover={{ x: 4 }}
                transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              >
                <InstagramLogo size={20} weight="thin" className="group-hover:text-natura transition-colors duration-300" />
                <span>@vertarot</span>
              </motion.a>

              <motion.a
                href={`https://wa.me/${STORE_CONFIG.whatsapp.phoneNumber}?text=${encodeURIComponent('¡Hola Casa Verum! ✨ Me gustaría consultar sobre sus productos botánicos.')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] flex items-center gap-3 font-sans text-xs tracking-widest uppercase text-emerald-800 hover:text-emerald-950 transition-colors duration-300 group"
                whileHover={{ x: 4 }}
                transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              >
                <WhatsappLogo size={20} weight="fill" className="text-[#25D366]" />
                <span>WhatsApp: {STORE_CONFIG.brand.supportPhone}</span>
              </motion.a>
            </div>
          </div>

        </div>

        {/* ── Bottom Bar ── */}
        <div className="mt-20 pt-10 border-t border-stone-100 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="font-sans text-[10px] text-stone-400 tracking-[0.2em] uppercase">
            © {new Date().getFullYear()} {STORE_CONFIG.brand.name}.
          </p>
          <div className="flex items-center gap-2">
            <span className="w-1 h-1 rounded-full bg-stone-200" />
            <span className="w-1 h-1 rounded-full bg-stone-300" />
            <span className="w-1 h-1 rounded-full bg-stone-200" />
          </div>
        </div>
      </div>

      {/* Modal de Información Legal y Privacidad */}
      <AnimatePresence>
        {activeDoc && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="legal-modal-title"
            className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setActiveDocKey(null)}
              className="fixed inset-0 bg-black/50 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 16 }}
              className="relative z-10 max-w-lg w-full bg-white rounded-2xl border border-stone-200 p-6 sm:p-8 shadow-2xl"
            >
              <div className="flex items-start justify-between gap-4 pb-4 border-b border-stone-100 mb-4">
                <div className="flex items-center gap-2 text-[var(--color-natura)]">
                  <ShieldCheck size={20} weight="fill" />
                  <h3 id="legal-modal-title" className="font-serif text-2xl font-light">
                    {activeDoc.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveDocKey(null)}
                  className="p-1.5 text-stone-400 hover:text-stone-800 rounded-full hover:bg-stone-100 transition-colors"
                  aria-label="Cerrar aviso legal"
                >
                  <X size={18} />
                </button>
              </div>
              <div className="space-y-3 text-xs font-sans text-stone-600 leading-relaxed">
                {activeDoc.body.map((paragraph, idx) => (
                  <p key={idx}>{paragraph}</p>
                ))}
              </div>
              <div className="mt-6 pt-4 border-t border-stone-100 flex justify-end">
                <button
                  type="button"
                  onClick={() => setActiveDocKey(null)}
                  className="px-5 py-2 bg-[var(--color-natura)] text-white text-xs font-sans uppercase tracking-widest rounded-lg hover:bg-emerald-950 transition-colors"
                >
                  Entendido
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </footer>
  );
}
