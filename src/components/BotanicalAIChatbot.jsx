import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sparkle,
  PaperPlaneTilt,
  X,
  ShoppingBag,
  ArrowClockwise,
  Check,
  Minus,
} from '@phosphor-icons/react';
import { products as defaultProducts } from '../data/products';
import { useCart } from '../context/CartContext';
import { useCatalog } from '../context/CatalogContext';
import { STORE_CONFIG } from '../config/storeConfig';
import { createRateLimiter } from '../utils/security';
import { chatMessageSchema } from '../utils/validation';

const chatRateLimiter = createRateLimiter({ maxAttempts: 10, windowMs: 30_000 });
const MAX_CHAT_HISTORY = 50;

const LUXURY_EASE = [0.16, 1, 0.3, 1];

// Quick suggestion chips
const QUICK_PROMPTS = [
  { label: '🌿 Estrés y dificultad para dormir', text: 'Me siento con mucho estrés y me cuesta conciliar el sueño por las noches. ¿Qué me recomiendas?' },
  { label: '💧 Piel seca y sensible', text: 'Tengo la piel seca, sensible y a veces irritada. ¿Qué producto botánico es ideal para mí?' },
  { label: '✨ Kit según mi signo zodiacal', text: 'Quiero un kit elemental según mi signo zodiacal. ¿Cómo elijo el adecuado?' },
  { label: '☀️ Despertar con energía y vitalidad', text: 'Busco algo que me ayude a empezar el día con claridad mental, vitalidad y energía fresca.' },
  { label: '🧖‍♀️ Suero facial nutritivo y anti-edad', text: 'Quiero cuidar mi rostro de forma natural, atenuar líneas de expresión e hidratar a profundidad.' },
  { label: '🍵 Tisana mística para meditar', text: 'Busco una tisana relajante o mística para mis momentos de meditación.' },
];

/**
 * Intelligent botanical recommendation & reasoning engine.
 * Maps human physical and emotional intentions to Casa Verum remedies,
 * while handling natural conversation, greetings, and store FAQs without pushing products.
 */
function getBotanicalAdvice(userMessage, catalogProducts = defaultProducts) {
  const findCatalogProduct = (id) =>
    catalogProducts.find((p) => p.id === id) || null;
  const raw = userMessage.trim().toLowerCase();
  const msg = raw.normalize("NFD").replace(/[\u0300-\u036f]/g, "");

  // ─── A. GREETINGS & CASUAL SALUTATIONS (NO PRODUCT CARD) ───
  const isOnlyGreeting = /^(?:hola|buenos dias|buenas tardes|buenas noches|buenas|buenos|que tal|como estas|como te va|saludos|hey|alo|hi|hello)\??$/i.test(msg);
  const containsGreeting = msg.includes('hola') || msg.includes('buenos dias') || msg.includes('buenas tardes') || msg.includes('buenas noches') || msg.includes('como estas') || msg.includes('que tal');
  
  // Check if they asked something specific along with greeting
  const hasSpecificNeed = msg.includes('piel') || msg.includes('jabon') || msg.includes('dormir') || msg.includes('estres') || 
    msg.includes('sol') || msg.includes('quemad') || msg.includes('acne') || msg.includes('seca') || msg.includes('grasa') || 
    msg.includes('aceite') || msg.includes('signo') || msg.includes('kit') || msg.includes('tisana') || msg.includes('aroma') ||
    msg.includes('mancha') || msg.includes('recomiend');

  if (isOnlyGreeting || (containsGreeting && !hasSpecificNeed)) {
    return {
      reply: '¡Hola! Me encuentro muy bien, en perfecta armonía con las plantas y aromas de la botica, gracias por preguntar ✨ Hoy tenemos en preparación infusiones florales y aceites prensados en frío. Cuéntame, ¿cómo estás tú hoy? ¿Cómo puedo ayudarte con tu piel, tu descanso o tu energía?',
      product: null
    };
  }

  // ─── B. BOT IDENTITY & WHO ARE YOU ───
  if (msg.includes('quien eres') || msg.includes('como te llamas') || msg.includes('que eres') || msg.includes('eres real') || msg.includes('eres un bot') || msg.includes('eres ia') || msg.includes('tu nombre')) {
    return {
      reply: 'Soy Aura, la Alquimista Botánica de Casa Verum ✨ Mi misión es escucharte y encontrar la armonía perfecta entre las plantas medicinales, las esencias puras y las necesidades de tu cuerpo y tu espíritu. ¿Hay alguna necesidad en tu piel o energía que desees transformar hoy?',
      product: null
    };
  }

  // ─── C. GRATITUDE & THANKS ───
  if (msg.includes('gracias') || msg.includes('te lo agradezco') || msg.includes('muchas gracias') || msg.includes('agradecid')) {
    return {
      reply: '¡Con todo el corazón y luz! ✨ La sabiduría de la naturaleza siempre tiene una respuesta pura. Si surge cualquier otra duda sobre tus rituales o tu piel, aquí estaré.',
      product: null
    };
  }

  // ─── D. FAREWELLS ───
  if (msg.includes('adios') || msg.includes('hasta luego') || msg.includes('chao') || msg.includes('nos vemos') || msg.includes('bye') || msg.includes('buenas noches')) {
    return {
      reply: 'Que la paz y la frescura de la botánica te acompañen hoy y siempre. ¡Hasta pronto, alma luminosa! 🌿',
      product: null
    };
  }

  // ─── E. STORE FAQS: SHIPPING / DELIVERY ───
  if (msg.includes('envio') || msg.includes('paqueteria') || msg.includes('cuanto tarda') || msg.includes('costo de envio') || msg.includes('entrega')) {
    return {
      reply: `Enviamos a todo México con empaque ecológico de lujo. El Envío Estándar tarda de 3 a 5 días hábiles ($${STORE_CONFIG.shipping.standardShippingCost} MXN o GRATIS a partir de $${STORE_CONFIG.shipping.freeShippingThreshold.toLocaleString('es-MX')} MXN de compra). También contamos con Envío Express de 1 a 2 días ($${STORE_CONFIG.shipping.expressShippingCost} MXN). ¿Te gustaría conocer algún ritual de nuestra botica?`,
      product: null
    };
  }

  // ─── F. STORE FAQS: COUPONS / DISCOUNTS ───
  if (msg.includes('cupon') || msg.includes('descuento') || msg.includes('promocion') || msg.includes('codigo') || msg.includes('rebaja')) {
    return {
      reply: '¡Sí, tenemos detalles especiales para ti! Puedes usar el cupón de bienvenida CASAVER10 para un 10% de descuento en tu primer ritual, o RITUAL para un 15% de descuento en tu compra. Puedes aplicarlo en tu carrito o en el checkout.',
      product: null
    };
  }

  // ─── G. STORE FAQS: LOCATION / PHYSICAL STORE ───
  if (msg.includes('donde estan') || msg.includes('tienda fisica') || msg.includes('sucursal') || msg.includes('ubicacion') || msg.includes('donde se ubican')) {
    return {
      reply: 'Nuestra botica y taller artesanal se ubican en Puebla, México, y distribuimos todas nuestras creaciones a cualquier rincón del país a través de esta tienda en línea y nuestro WhatsApp oficial. ¿Buscas algún producto en particular?',
      product: null
    };
  }

  // ─── H. HUMAN CONCIERGE / CONTACT ───
  if (msg.includes('humano') || msg.includes('persona') || msg.includes('whatsapp') || msg.includes('telefono') || msg.includes('contacto') || msg.includes('hablar con alguien')) {
    return {
      reply: `Si prefieres atención personalizada con nuestro equipo humano, escríbenos directamente a nuestro WhatsApp oficial: ${STORE_CONFIG.brand.supportPhone}. ¡Te atenderemos con muchísimo gusto!`,
      product: null
    };
  }

  // ─── I. VAGUE PROMPTS ASKING FOR HELP ───
  if (raw === 'ayuda' || raw === 'ayudame' || raw === 'recomiendame algo' || raw === 'que compro' || raw === 'que me sugieres') {
    return {
      reply: '¡Con muchísimo gusto te guío! Para darte la fórmula más precisa: ¿buscas algo para el cuidado de tu piel (como jabones de avena o elixires faciales), algo para relajarte y dormir mejor (como tisanas o lavanda), o deseas un kit elemental según tu signo zodiacal?',
      product: null
    };
  }

  // ══════════════════════════════════════════════════════════════
  // SPECIFIC PRODUCT RECOMMENDATIONS (WITH INTERACTIVE CARDS)
  // ══════════════════════════════════════════════════════════════

  // 1. SUN DAMAGE / SUNBURN / BRIGHTENING & HYPERPIGMENTATION
  const hasSunOrBurn = msg.includes('sol') || msg.includes('quemad') || msg.includes('solar');
  const wantsBrightening = msg.includes('aclar') || msg.includes('mancha') || msg.includes('despigment') || msg.includes('tono') || msg.includes('pigment');

  if (hasSunOrBurn || wantsBrightening) {
    if (msg.includes('jabon') || msg.includes('barra') || msg.includes('ducha') || msg.includes('bano')) {
      const prod = findCatalogProduct('jabon-miel-calendula');
      return {
        reply: 'Para calmar la piel castigada por el sol, la caléndula y la miel cruda de azahar son el bálsamo botánico regenerador por excelencia. Disminuyen el ardor, nutren a profundidad y devuelven una suavidad inmediata:',
        product: prod,
        ritualNote: 'Forma una espuma sedosa y aplícala con suavidad sin frotar. Deja actuar sus bioactivos sobre la piel 1 minuto antes de enjuagar con agua tibia o fresca.'
      };
    } else {
      const prod = findCatalogProduct('elixir-facial-jojoba');
      return {
        reply: 'Para reparar la piel quemada o reseca por el sol, devolverle su elasticidad y aclarar manchas solares unificando el tono, este es nuestro ritual maestro: el Elixir de Rosa Mosqueta y Jojoba Pura. La rosa mosqueta es el regenerador celular botánico más potente contra el fotodaño solar, mientras la jojoba restaura la hidratación profunda dejando la piel aterciopelada:',
        product: prod,
        ritualNote: 'Aplica 3 a 4 gotas cada noche sobre la zona afectada con suaves toques de las yemas. Sus ácidos grasos esenciales y tretinoína natural regeneran las capas dérmicas y atenúan manchas solares visiblemente.'
      };
    }
  }

  // 2. ZODIAC / ASTROLOGICAL INTENTS
  if (msg.includes('fuego') || msg.includes('aries') || msg.includes('leo') || msg.includes('sagitario')) {
    const prod = findCatalogProduct('kit-fuego');
    return {
      reply: 'Para la energía del elemento Fuego (Aries, Leo y Sagitario), tu cuerpo canaliza pasión y dinamismo pero puede sobrecalentarse o agotarse rápidamente. He seleccionado tu Kit Alquímico Elemental:',
      product: prod,
      ritualNote: 'Enciende tu ritual los días martes o domingos para armonizar tu fuego interior sin agotar tu sistema nervioso.'
    };
  }

  if (msg.includes('tierra') || msg.includes('tauro') || msg.includes('virgo') || msg.includes('capricornio')) {
    const prod = findCatalogProduct('kit-tierra');
    return {
      reply: 'Para los signos de Tierra (Tauro, Virgo y Capricornio), la estabilidad y el arraigo son esenciales para calmar la sobrecarga mental y el perfeccionismo:',
      product: prod,
      ritualNote: 'Utiliza las arcillas y aromas a bosque en un baño vespertino para enraizar tu energía y soltar la rigidez del día.'
    };
  }

  if (msg.includes('aire') || msg.includes('geminis') || msg.includes('libra') || msg.includes('acuario')) {
    const prod = findCatalogProduct('kit-aire');
    return {
      reply: 'Para los signos de Aire (Géminis, Libra y Acuario), la mente siempre está activa generando ideas. Necesitas ligereza botánica que despeje la niebla mental:',
      product: prod,
      ritualNote: 'Aplica las esencias en pulsos y sienes antes de meditar o crear para canalizar tu inspiración con serenidad.'
    };
  }

  if (msg.includes('agua') || msg.includes('cancer') || msg.includes('escorpio') || msg.includes('piscis')) {
    const prod = findCatalogProduct('kit-agua');
    return {
      reply: 'Para los signos de Agua (Cáncer, Escorpio y Piscis), la sensibilidad emocional y la intuición son profundas. Necesitas purificar sobrecargas ajenas:',
      product: prod,
      ritualNote: 'Sumerge tus pies o cuerpo con las sales minerales y eucalipto para restaurar tu campo áurico.'
    };
  }

  // 3. SLEEP / INSOMNIA / RELAXATION / ANXIETY
  if (msg.includes('dormir') || msg.includes('sueno') || msg.includes('insomnio') || msg.includes('estres') || msg.includes('ansiedad') || msg.includes('calma') || msg.includes('relaj')) {
    if (msg.includes('te') || msg.includes('infusion') || msg.includes('tisana') || msg.includes('beber') || msg.includes('tomar')) {
      const prod = findCatalogProduct('tisana-lavanda');
      return {
        reply: 'Para sosegar la mente inquieta antes de ir a la cama, nada supera la alquimia de la lavanda francesa y manzanilla dorada en infusión tibia:',
        product: prod,
        ritualNote: 'Toma una taza 30 minutos antes de acostarte. Inhala el vapor floral y desconecta tus pantallas.'
      };
    } else {
      const prod = findCatalogProduct('esencia-relajar');
      return {
        reply: 'Para disolver la ansiedad acumulada y preparar tu santuario para un sueño sagrado, te sugiero nuestra esencia concentrada más pura:',
        product: prod,
        ritualNote: 'Coloca 5 gotas en tu difusor de vapor o 1 gota en tus sienes y en la almohada. La lavanda reduce el cortisol en minutos.'
      };
    }
  }

  // 4. FACIAL SKINCARE / WRINKLES / ANTI-AGING / GLOW
  if (msg.includes('cara') || msg.includes('facial') || msg.includes('arruga') || msg.includes('antiedad') || msg.includes('suero') || msg.includes('serum') || msg.includes('edad') || msg.includes('jojoba')) {
    const prod = findCatalogProduct('elixir-facial-jojoba');
    return {
      reply: 'Para la piel del rostro que anhela regeneración celular, luminosidad y nutrición profunda sin sensación grasosa, este es nuestro oro líquido:',
      product: prod,
      ritualNote: 'Aplica de 3 a 4 gotas sobre el cutis limpio con suaves toques ascendentes antes de dormir. La rosa mosqueta y la jojoba estimulan el colágeno natural.'
    };
  }

  // 5. DRY SKIN / SENSITIVE / ECZEMA / REDNESS
  if (msg.includes('seca') || msg.includes('sensible') || msg.includes('irritad') || msg.includes('resec') || msg.includes('roj') || msg.includes('alerg')) {
    if (msg.includes('miel') || msg.includes('nutrir')) {
      const prod = findCatalogProduct('jabon-miel-calendula');
      return {
        reply: 'La caléndula y la miel cruda de azahar forman un manto protector curativo para pieles delicadas o con tendencia a deshidratarse:',
        product: prod,
        ritualNote: 'Crea una espuma cremosa entre tus manos y masajea sin frotar bruscamente. Deja actuar 1 minuto antes de enjuagar.'
      };
    } else {
      const prod = findCatalogProduct('jabon-avena-maderas');
      return {
        reply: 'La avena coloidal orgánica es el remedio ancestral más noble para calmar la comezón, la tirantez y la sensibilidad cutánea:',
        product: prod,
        ritualNote: 'Úsalo tanto en rostro como en cuerpo a diario. Su fondo amaderado deja una sensación de abrazo y protección.'
      };
    }
  }

  // 6. OILY SKIN / ACNE / BLACKHEADS / PORES / DETOX
  if (msg.includes('grasa') || msg.includes('acne') || msg.includes('grano') || msg.includes('punto negro') || msg.includes('poro') || msg.includes('carbon') || msg.includes('brillo')) {
    const prod = findCatalogProduct('jabon-carbon-activado');
    return {
      reply: 'Para purificar los poros a nivel profundo y equilibrar la producción de sebo sin agredir el manto hidrolipídico, la alquimia del carbón de coco y romero es infalible:',
      product: prod,
      ritualNote: 'Úsalo en tu rutina nocturna. La espuma negra mineral actúa como un imán absorbiendo impurezas y contaminación ambiental.'
    };
  }

  // 7. EXFOLIATION / RADIANCE / TEXTURE
  if (msg.includes('exfolia') || msg.includes('muert') || msg.includes('aspere') || msg.includes('suavizar') || msg.includes('arcilla')) {
    const prod = findCatalogProduct('jabon-arcilla');
    return {
      reply: 'Para revelar una piel sedosa y luminosa sin microplásticos abrasivos, la arcilla rosa francesa y semillas botánicas ofrecen una renovación mineral pura:',
      product: prod,
      ritualNote: 'Aplica 2 a 3 veces por semana con movimientos circulares en hombros, escote y brazos. Sentirás la piel renacida.'
    };
  }

  // 8. MORNING VITALITY / ENERGY / CITRUS / FOCUS
  if (msg.includes('energia') || msg.includes('manana') || msg.includes('despertar') || msg.includes('citrico') || msg.includes('fatiga') || msg.includes('concentra') || msg.includes('animo')) {
    if (msg.includes('tisana') || msg.includes('te') || msg.includes('tomar')) {
      const prod = findCatalogProduct('tisana-citricos');
      return {
        reply: 'Para encender tu chispa vital al amanecer, una tisana cargada de sol, rodajas de naranja y flor de jamaica:',
        product: prod,
        ritualNote: 'Disfrútala bien caliente en invierno o con hielo en mañanas calurosas para una inyección viva de antioxidantes.'
      };
    } else {
      const prod = findCatalogProduct('esencia-despertar');
      return {
        reply: 'Nuestra esencia de cítricos silvestres prensados en frío activa los neurotransmisores de bienestar y despeja el cansancio mental:',
        product: prod,
        ritualNote: 'Inhala profundamente 2 gotas frotadas en las palmas al comenzar tu jornada de trabajo.'
      };
    }
  }

  // 9. FOREST / MEDITATION / SHINRIN YOKU / ROOM MIST
  if (msg.includes('bosque') || msg.includes('pino') || msg.includes('cedro') || msg.includes('cuarto') || msg.includes('ambiente') || msg.includes('bruma') || msg.includes('niebla') || msg.includes('aroma')) {
    const prod = findCatalogProduct('elixir-bosque-cedro');
    return {
      reply: 'Inspirada en el Shinrin-Yoku (baño de bosque japonés), esta bruma transforma tu espacio en un santuario alpino con madera de cedro y musgo húmedo:',
      product: prod,
      ritualNote: 'Pulveriza en tu sala, almohadas o estudio antes de leer o trabajar. Limpia la atmósfera de energía pesada.'
    };
  }

  // 10. BLUE TEA / MAGIC / MYSTICAL
  if (msg.includes('azul') || msg.includes('magia') || msg.includes('mariposa') || msg.includes('luna')) {
    const prod = findCatalogProduct('tisana-luna-azul');
    return {
      reply: 'Nuestra creación más mística: Flores de Clitoria ternatea que tiñen el agua de un azul zafiro cósmico que se transforma en púrpura con limón:',
      product: prod,
      ritualNote: 'Ideal para rituales de luna llena o momentos de introspección profunda. Muy rica en antocianinas protectoras.'
    };
  }

  // 11. DIGESTION / SPICY / WARMTH
  if (msg.includes('digesti') || msg.includes('estomago') || msg.includes('frio') || msg.includes('jengibre') || msg.includes('canela')) {
    const prod = findCatalogProduct('tisana-jengibre');
    return {
      reply: 'Para encender el fuego digestivo (Agni) y reconfortar el cuerpo desde adentro, la raíz de jengibre y cardamomo es un bálsamo milenario:',
      product: prod,
      ritualNote: 'Tómala tibia después de las comidas o en días de frío para activar la circulación y la digestión.'
    };
  }

  // ─── CLARIFYING FALLBACK WHEN NO SPECIFIC INTENT IS EXPRESSED (NO FORCED PRODUCT) ───
  return {
    reply: 'Comprendo. Cuéntame un poco más sobre lo que necesitas o cómo te sientes: ¿buscas algo para el cuidado de tu piel (resequedad, acné, brillo, manchas), algo para relajarte y dormir mejor, una infusión o un ritual para tu signo zodiacal? Así podré recomendarte exactamente la fórmula correcta.',
    product: null
  };
}

export default function BotanicalAIChatbot() {
  const { addToCart } = useCart();
  const { products: liveProducts } = useCatalog();
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [inputMessage, setInputMessage] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [addedProductId, setAddedProductId] = useState(null);

  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      sender: 'bot',
      text: '¡Paz y luz! ✨ Soy Aura, tu Alquimista Botánica de Casa Verum. Cuéntame: ¿cómo te sientes hoy o qué necesidad tiene tu piel y tu energía? Puedo guiarte con una fórmula botánica a tu medida.',
      timestamp: 'Ahora'
    }
  ]);

  const messagesEndRef = useRef(null);
  const messageSeqRef = useRef(1);
  const replyTimerRef = useRef(null);
  const addedTimerRef = useRef(null);

  const nextMessageId = (prefix) => {
    const seq = messageSeqRef.current;
    messageSeqRef.current += 1;
    return `${prefix}-${seq}`;
  };

  useEffect(() => {
    return () => {
      if (replyTimerRef.current) clearTimeout(replyTimerRef.current);
      if (addedTimerRef.current) clearTimeout(addedTimerRef.current);
    };
  }, []);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
    }
  }, [messages, isOpen]);

  const handleSendMessage = (textToSend) => {
    const rawQuery = textToSend ?? inputMessage;
    const validated = chatMessageSchema.safeParse(rawQuery);
    if (!validated.success) return;

    const query = validated.data;
    const rateCheck = chatRateLimiter.check();
    if (!rateCheck.allowed) {
      const waitSeconds = Math.max(1, Math.ceil(rateCheck.retryAfterMs / 1000));
      setMessages((prev) => [
        ...prev.slice(-(MAX_CHAT_HISTORY - 1)),
        {
          id: nextMessageId('bot'),
          sender: 'bot',
          text: `Respira un momento ✨ Estás enviando mensajes muy rápido. Por favor espera ${waitSeconds} segundos para continuar nuestra consulta.`,
          timestamp: 'Ahora',
        },
      ]);
      return;
    }

    const userMsg = {
      id: nextMessageId('user'),
      sender: 'user',
      text: query,
      timestamp: 'Ahora',
    };

    setMessages((prev) => [...prev.slice(-(MAX_CHAT_HISTORY - 1)), userMsg]);
    if (!textToSend) setInputMessage('');
    setIsTyping(true);

    if (replyTimerRef.current) clearTimeout(replyTimerRef.current);
    replyTimerRef.current = setTimeout(() => {
      const advice = getBotanicalAdvice(query, liveProducts);

      const botMsg = {
        id: nextMessageId('bot'),
        sender: 'bot',
        text: advice.reply,
        product: advice.product,
        ritualNote: advice.ritualNote,
        timestamp: 'Ahora',
      };

      setMessages((prev) => [...prev.slice(-(MAX_CHAT_HISTORY - 1)), botMsg]);
      setIsTyping(false);
    }, 1100);
  };

  const handleAddToCartFromBot = (product, e) => {
    e.stopPropagation();
    addToCart(product, 1);
    setAddedProductId(product.id);
    if (addedTimerRef.current) clearTimeout(addedTimerRef.current);
    addedTimerRef.current = setTimeout(() => setAddedProductId(null), 1500);
  };

  const handleResetChat = () => {
    if (replyTimerRef.current) clearTimeout(replyTimerRef.current);
    setIsTyping(false);
    setMessages([
      {
        id: nextMessageId('welcome'),
        sender: 'bot',
        text: '¡He reiniciado nuestra consulta! Cuéntame qué aroma, hierba o cuidado busca tu alma hoy.',
        timestamp: 'Ahora',
      },
    ]);
  };

  return (
    <aside aria-label="Asistente Botánico con IA">
      {/* ════════════ FLOATING TRIGGER BUTTON ════════════ */}
      <div className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-40 flex flex-col items-end">
        <AnimatePresence>
          {!isOpen && (
            <motion.div
              initial={{ opacity: 0, scale: 0.8, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.8, y: 20 }}
              transition={{ duration: 0.4, ease: LUXURY_EASE }}
              className="relative group"
            >
              {/* Pulsating botanical aura */}
              <div className="absolute -inset-1 rounded-full bg-gradient-to-r from-emerald-500/30 via-[var(--color-dorado)]/30 to-emerald-600/30 blur-md opacity-75 group-hover:opacity-100 transition duration-1000 group-hover:duration-200 animate-pulse" />

              <button
                onClick={() => setIsOpen(true)}
                className="
                  relative flex items-center gap-2.5 sm:gap-3
                  min-h-[44px] px-3.5 py-2.5 sm:px-5 sm:py-3.5
                  bg-[#064e3b] text-white
                  rounded-full shadow-2xl
                  border border-amber-300/30
                  hover:bg-emerald-950 transition-all duration-300
                  cursor-pointer
                "
                aria-label="Abrir Asistente Botánico con IA"
              >
                <div className="relative flex items-center justify-center">
                  <Sparkle size={18} weight="fill" className="text-amber-300 animate-spin" style={{ animationDuration: '6s' }} />
                  <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-amber-400" />
                </div>
                <div className="text-left font-sans">
                  <span className="block text-[11px] font-bold tracking-wider uppercase text-amber-200">
                    Alquimista IA
                  </span>
                  <span className="hidden sm:block text-[9px] text-stone-200 tracking-wide font-light">
                    Diagnóstico & Ritual Botánico
                  </span>
                </div>
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* ════════════ CHAT MODAL / DRAWER ════════════ */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 40 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 40 }}
            transition={{ duration: 0.4, ease: LUXURY_EASE }}
            data-lenis-prevent="true"
            className={`
              fixed inset-x-2 bottom-2 sm:inset-x-auto sm:bottom-6 sm:right-6 z-50
              sm:w-[420px] max-w-full
              bg-white rounded-3xl shadow-[0_20px_60px_-15px_rgba(6,78,59,0.3)]
              border border-stone-200/90
              flex flex-col overflow-hidden
              transition-all duration-300
              ${isMinimized ? 'h-[74px]' : 'h-[82dvh] sm:h-[620px] sm:max-h-[85vh]'}
            `}
          >
            {/* Header */}
            <div className="px-5 py-4 bg-gradient-to-r from-[#064e3b] to-[#043327] text-white flex items-center justify-between shadow-md select-none">
              <div className="flex items-center gap-3">
                <div className="relative w-10 h-10 rounded-full bg-emerald-900 border border-amber-300/40 flex items-center justify-center shadow-inner">
                  <Sparkle size={20} weight="fill" className="text-amber-300" />
                  <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-400 border-2 border-[#064e3b]" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-serif text-lg leading-tight font-medium tracking-wide">Aura</h3>
                    <span className="px-1.5 py-0.2 bg-amber-400/20 text-amber-200 text-[9px] font-sans rounded uppercase tracking-wider font-semibold">
                      IA Botánica
                    </span>
                  </div>
                  <p className="text-[10px] text-emerald-200/80 font-sans tracking-wide">
                    Alquimista & Consejera Casa Verum
                  </p>
                </div>
              </div>

              {/* Window Controls */}
              <div className="flex items-center gap-1 text-emerald-200">
                <button
                  onClick={handleResetChat}
                  title="Reiniciar consulta"
                  aria-label="Reiniciar consulta"
                  className="min-w-[36px] min-h-[36px] flex items-center justify-center hover:text-white hover:bg-white/10 rounded-full transition-colors"
                >
                  <ArrowClockwise size={16} />
                </button>
                <button
                  onClick={() => setIsMinimized(!isMinimized)}
                  title={isMinimized ? 'Expandir' : 'Minimizar'}
                  aria-label={isMinimized ? 'Expandir' : 'Minimizar'}
                  className="min-w-[36px] min-h-[36px] flex items-center justify-center hover:text-white hover:bg-white/10 rounded-full transition-colors"
                >
                  <Minus size={16} />
                </button>
                <button
                  onClick={() => setIsOpen(false)}
                  title="Cerrar"
                  aria-label="Cerrar asistente"
                  className="min-w-[36px] min-h-[36px] flex items-center justify-center hover:text-white hover:bg-white/10 rounded-full transition-colors"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* Body / Chat Area */}
            {!isMinimized && (
              <>
                <div 
                  data-lenis-prevent="true"
                  className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-5 space-y-4 bg-[#fafaf9]"
                  style={{ touchAction: 'pan-y' }}
                >
                  
                  {/* Subtle Welcome banner */}
                  <div className="text-center py-2">
                    <span className="inline-block text-[10px] font-sans uppercase tracking-[0.2em] text-stone-400 bg-stone-100 px-3 py-1 rounded-full">
                      Consulta en Tiempo Real
                    </span>
                  </div>

                  {/* Messages Flow */}
                  {messages.map((msg) => (
                    <motion.div
                      key={msg.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.3 }}
                      className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
                    >
                      {/* Text Bubble */}
                      <div
                        className={`
                          max-w-[85%] rounded-2xl p-3.5 text-xs font-sans leading-relaxed shadow-2xs
                          ${msg.sender === 'user'
                            ? 'bg-[var(--color-natura)] text-white rounded-tr-none'
                            : 'bg-white text-stone-800 border border-stone-200/80 rounded-tl-none'}
                        `}
                      >
                        {msg.text}
                      </div>

                      {/* Product Recommendation Card if present */}
                      {msg.product && (
                        <motion.div
                          initial={{ opacity: 0, scale: 0.95 }}
                          animate={{ opacity: 1, scale: 1 }}
                          transition={{ duration: 0.4, delay: 0.1 }}
                          className="mt-2.5 max-w-[90%] bg-white rounded-2xl border border-amber-300/50 p-3.5 shadow-md overflow-hidden relative"
                        >
                          <div className="absolute top-2 right-2 text-[var(--color-dorado)]">
                            <Sparkle size={14} weight="fill" />
                          </div>

                          <div className="flex gap-3 items-center mb-3">
                            <div className="w-16 h-16 rounded-xl bg-stone-50 border border-stone-200/70 p-1 flex items-center justify-center shrink-0 overflow-hidden">
                              <img
                                src={msg.product.image}
                                alt={msg.product.name}
                                className="w-full h-full object-contain mix-blend-multiply"
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <span className="text-[9px] font-sans uppercase tracking-wider text-[var(--color-dorado)] font-semibold block">
                                {msg.product.category}
                              </span>
                              <h4 className="font-serif text-sm font-medium text-[var(--color-natura)] leading-tight truncate">
                                {msg.product.name}
                              </h4>
                              <span className="text-xs font-bold font-sans text-stone-900 mt-0.5 block">
                                ${msg.product.priceNumeric.toLocaleString('es-MX')} MXN
                              </span>
                            </div>
                          </div>

                          {/* Ritual Note */}
                          {msg.ritualNote && (
                            <div className="bg-amber-50/60 p-2.5 rounded-lg border border-amber-200/50 text-[11px] font-sans text-amber-950 mb-3 leading-relaxed">
                              <span className="font-semibold block mb-0.5 text-amber-900">✨ Guía de aplicación:</span>
                              {msg.ritualNote}
                            </div>
                          )}

                          {/* Quick Add Button */}
                          <button
                            onClick={(e) => handleAddToCartFromBot(msg.product, e)}
                            className={`
                              w-full py-2 px-3
                              rounded-lg text-xs font-sans uppercase tracking-wider font-semibold
                              transition-all duration-300
                              flex items-center justify-center gap-2
                              ${addedProductId === msg.product.id
                                ? 'bg-emerald-600 text-white'
                                : 'bg-[var(--color-natura)] text-white hover:bg-emerald-950 shadow-2xs'}
                            `}
                          >
                            {addedProductId === msg.product.id ? (
                              <>
                                <Check size={14} weight="bold" />
                                <span>¡Agregado a tu Ritual!</span>
                              </>
                            ) : (
                              <>
                                <ShoppingBag size={14} />
                                <span>Agregar a mi Ritual</span>
                              </>
                            )}
                          </button>
                        </motion.div>
                      )}
                    </motion.div>
                  ))}

                  {/* Typing Indicator */}
                  {isTyping && (
                    <div className="flex items-center gap-1.5 bg-white border border-stone-200/80 px-3.5 py-2.5 rounded-2xl rounded-tl-none w-20 shadow-2xs">
                      <div className="w-1.5 h-1.5 rounded-full bg-[var(--color-dorado)] animate-bounce" style={{ animationDelay: '0ms' }} />
                      <div className="w-1.5 h-1.5 rounded-full bg-[var(--color-dorado)] animate-bounce" style={{ animationDelay: '150ms' }} />
                      <div className="w-1.5 h-1.5 rounded-full bg-[var(--color-dorado)] animate-bounce" style={{ animationDelay: '300ms' }} />
                    </div>
                  )}

                  <div ref={messagesEndRef} />
                </div>

                {/* Quick Prompts Bar */}
                <div className="px-3 py-2 bg-stone-100/70 border-t border-stone-200 overflow-x-auto flex gap-1.5 scrollbar-none">
                  {QUICK_PROMPTS.map((prompt, idx) => (
                    <button
                      key={idx}
                      onClick={() => handleSendMessage(prompt.text)}
                      className="px-2.5 py-1 bg-white hover:bg-amber-50 hover:border-amber-300 border border-stone-200 rounded-full text-[10px] font-sans text-stone-700 whitespace-nowrap transition-colors shrink-0 shadow-2xs"
                    >
                      {prompt.label}
                    </button>
                  ))}
                </div>

                {/* Input Bar */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSendMessage();
                  }}
                  className="p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:pb-3 bg-white border-t border-stone-200 flex items-center gap-2"
                >
                  <input
                    type="text"
                    maxLength={500}
                    value={inputMessage}
                    onChange={(e) => setInputMessage(e.target.value)}
                    placeholder="Escribe lo que sientes o necesitas..."
                    className="flex-1 text-xs font-sans px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-full focus:bg-white focus:outline-none focus:border-[var(--color-natura)] transition-all"
                  />
                  <button
                    type="submit"
                    disabled={!inputMessage.trim() || isTyping}
                    className="p-2.5 rounded-full bg-[var(--color-natura)] text-white hover:bg-emerald-950 disabled:opacity-40 transition-colors shadow-2xs"
                    aria-label="Enviar mensaje"
                  >
                    <PaperPlaneTilt size={16} weight="fill" />
                  </button>
                </form>
              </>
            )}

          </motion.div>
        )}
      </AnimatePresence>
    </aside>
  );
}
