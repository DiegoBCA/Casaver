import { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ShoppingBag,
  Sparkle,
  MagnifyingGlass,
  X,
  Star,
  SlidersHorizontal,
  Check,
  Leaf,
  Plus,
  Minus,
} from '@phosphor-icons/react';
import { useCart } from '../context/CartContext';
import { useCatalog } from '../context/CatalogContext';

const LUXURY_EASE = [0.16, 1, 0.3, 1];
const MAX_QTY_PER_ITEM = 20;

export default function Catalog() {
  const { addToCart } = useCart();
  const { products, categories } = useCatalog();
  
  const [selectedCategory, setSelectedCategory] = useState('Todos');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('featured'); // 'featured' | 'price-asc' | 'price-desc' | 'rating'
  
  // Quick View Modal
  const [activeQuickViewProduct, setActiveQuickViewProduct] = useState(null);
  const [quickViewQuantity, setQuickViewQuantity] = useState(1);
  const [addedAnimationId, setAddedAnimationId] = useState(null);

  // Filter & Sort Logic
  const filteredProducts = useMemo(() => {
    let result = [...products];

    // Category filter
    if (selectedCategory !== 'Todos') {
      result = result.filter((p) => p.category === selectedCategory);
    }

    // Search query filter (matches title, description, or ingredients)
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter((p) => 
        p.name.toLowerCase().includes(q) ||
        (p.description && p.description.toLowerCase().includes(q)) ||
        (p.ingredients && p.ingredients.toLowerCase().includes(q)) ||
        (p.benefits && p.benefits.some(b => b.toLowerCase().includes(q)))
      );
    }

    // Sorting
    if (sortBy === 'price-asc') {
      result.sort((a, b) => a.priceNumeric - b.priceNumeric);
    } else if (sortBy === 'price-desc') {
      result.sort((a, b) => b.priceNumeric - a.priceNumeric);
    } else if (sortBy === 'rating') {
      result.sort((a, b) => (b.rating || 5) - (a.rating || 5));
    }

    return result;
  }, [products, selectedCategory, searchQuery, sortBy]);

  const handleAddToCart = (product, e) => {
    if (e) e.stopPropagation();
    addToCart(product, 1);
    setAddedAnimationId(product.id);
    setTimeout(() => setAddedAnimationId(null), 1200);
  };

  const handleOpenQuickView = (product) => {
    setActiveQuickViewProduct(product);
    setQuickViewQuantity(1);
  };

  const handleAddFromQuickView = () => {
    if (!activeQuickViewProduct) return;
    addToCart(activeQuickViewProduct, quickViewQuantity);
    setActiveQuickViewProduct(null);
  };

  return (
    <div className="min-h-screen bg-[#fafaf9] pt-24 sm:pt-36 pb-20 sm:pb-28">
      {/* ─── Hero Header ─── */}
      <section className="max-w-7xl mx-auto px-4 sm:px-8 lg:px-12 mb-8 sm:mb-16 text-center">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: LUXURY_EASE }}
          className="max-w-2xl mx-auto"
        >
          <div className="inline-flex items-center gap-2 mb-4 text-[var(--color-dorado)]">
            <Sparkle size={14} weight="fill" />
            <span className="font-sans text-[11px] tracking-[0.3em] uppercase font-medium">
              Alquimia Botánica & Bienestar
            </span>
            <Sparkle size={14} weight="fill" />
          </div>

          <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl text-[var(--color-natura)] font-light tracking-tight mb-4">
            Catálogo Sagrado
          </h1>

          <p className="font-sans text-sm sm:text-base text-stone-500 font-light leading-relaxed">
            Fórmulas vivas creadas con extractos botánicos puros, flores medicinales y aceites de primera prensada en frío. Cada producto es una ofrenda a tu cuerpo y espíritu.
          </p>
        </motion.div>
      </section>

      {/* ─── Filters & Search Toolbar ─── */}
      <section className="max-w-7xl mx-auto px-4 sm:px-8 lg:px-12 mb-8 sm:mb-10">
        <div className="bg-white rounded-2xl p-4 sm:p-6 shadow-sm border border-stone-200/80 flex flex-col gap-5">
          
          {/* Top Row: Search & Sort */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
            
            {/* Search Input */}
            <div className="relative flex-1 max-w-md">
              <input
                type="text"
                maxLength={100}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar por aroma, planta, ingrediente o ritual..."
                className="w-full text-xs font-sans pl-10 pr-4 py-2.5 bg-stone-50 border border-stone-200 rounded-full focus:bg-white focus:outline-none focus:border-[var(--color-natura)] transition-all"
              />
              <MagnifyingGlass size={16} className="absolute left-3.5 top-3 text-stone-400" />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-3 text-stone-400 hover:text-stone-700"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {/* Sort Dropdown & Product Counter */}
            <div className="flex items-center justify-between sm:justify-end gap-3 text-xs font-sans">
              <span className="text-stone-400 text-[11px]">
                {filteredProducts.length} {filteredProducts.length === 1 ? 'creación' : 'creaciones'}
              </span>

              <div className="flex items-center gap-1.5 bg-stone-50 border border-stone-200 rounded-lg px-2.5 py-1.5">
                <SlidersHorizontal size={14} className="text-stone-400" />
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="bg-transparent text-xs text-stone-700 focus:outline-none cursor-pointer"
                >
                  <option value="featured">Destacados</option>
                  <option value="price-asc">Precio: Menor a Mayor</option>
                  <option value="price-desc">Precio: Mayor a Menor</option>
                  <option value="rating">Mayor Calificación</option>
                </select>
              </div>
            </div>
          </div>

          {/* Bottom Row: Category Filter Pills */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
            {categories.map((cat) => {
              const isSelected = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`
                    px-4 py-2 rounded-full text-xs font-sans whitespace-nowrap transition-all duration-300
                    ${isSelected 
                      ? 'bg-[var(--color-natura)] text-white shadow-sm font-medium' 
                      : 'bg-stone-100 hover:bg-stone-200/80 text-stone-600 font-light'}
                  `}
                >
                  {cat}
                </button>
              );
            })}
          </div>

        </div>
      </section>

      {/* ─── Product Grid ─── */}
      <section className="max-w-7xl mx-auto px-4 sm:px-8 lg:px-12">
        {filteredProducts.length === 0 ? (
          <div className="bg-white rounded-2xl border border-stone-200 p-12 text-center max-w-md mx-auto">
            <Leaf size={32} weight="thin" className="text-stone-300 mx-auto mb-3" />
            <h3 className="font-serif text-xl text-stone-800 mb-1 font-light">No encontramos coincidencias</h3>
            <p className="font-sans text-xs text-stone-500 mb-4">
              Prueba buscando otro término o restablece los filtros para ver todas las creaciones.
            </p>
            <button
              onClick={() => {
                setSelectedCategory('Todos');
                setSearchQuery('');
              }}
              className="text-xs uppercase font-sans tracking-widest text-[var(--color-natura)] font-medium hover:underline"
            >
              Ver todo el catálogo
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5 sm:gap-6 lg:gap-8">
            {filteredProducts.map((product, idx) => (
              <motion.div
                key={product.id}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ duration: 0.5, delay: idx * 0.04, ease: LUXURY_EASE }}
                className="group bg-white rounded-2xl border border-stone-200/70 overflow-hidden shadow-2xs hover:shadow-md transition-all duration-500 flex flex-col cursor-pointer"
                onClick={() => handleOpenQuickView(product)}
              >
                {/* Product Image Container */}
                <div className="relative aspect-square w-full bg-[#fbfbf9] overflow-hidden p-3 sm:p-6 flex items-center justify-center">
                  {/* Badge */}
                  {product.badge && (
                    <span className="absolute top-3.5 left-3.5 z-10 px-2.5 py-1 bg-white/90 backdrop-blur-md border border-stone-200/80 rounded-full text-[9px] font-sans tracking-wider uppercase text-[var(--color-natura)] font-semibold shadow-2xs">
                      {product.badge}
                    </span>
                  )}

                  <motion.img
                    src={product.image}
                    alt={product.name}
                    className="w-full h-full object-contain mix-blend-multiply transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-108"
                  />

                  {/* Quick View overlay button */}
                  <div className="absolute inset-x-0 bottom-3 px-4 flex justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleOpenQuickView(product);
                      }}
                      className="px-4 py-2 bg-white/95 backdrop-blur-md rounded-full text-[11px] font-sans font-medium text-stone-800 shadow-sm border border-stone-200 hover:bg-white"
                    >
                      Ver Ritual & Detalles
                    </button>
                  </div>
                </div>

                {/* Card Info */}
                <div className="p-3.5 sm:p-5 flex-1 flex flex-col justify-between">
                  <div>
                    {/* Category & Rating */}
                    <div className="flex items-center justify-between mb-1 text-[9px] sm:text-[10px] font-sans text-stone-400">
                      <span className="uppercase tracking-widest truncate pr-1">{product.category}</span>
                      <div className="flex items-center gap-1 text-amber-500 font-medium shrink-0">
                        <Star size={12} weight="fill" />
                        <span>{product.rating || '5.0'}</span>
                      </div>
                    </div>

                    {/* Name */}
                    <h3 className="font-serif text-base sm:text-lg font-medium text-[var(--color-natura)] leading-snug mb-1.5 sm:mb-2 group-hover:text-emerald-700 transition-colors line-clamp-2">
                      {product.name}
                    </h3>

                    {/* Short Description */}
                    <p className="hidden sm:block font-sans text-xs text-stone-500 font-light line-clamp-2 leading-relaxed mb-4">
                      {product.description}
                    </p>
                  </div>

                  {/* Price & Add to Cart button */}
                  <div className="pt-2.5 sm:pt-3 border-t border-stone-100 flex items-center justify-between gap-2">
                    <div>
                      <span className="font-sans text-base sm:text-lg font-bold text-stone-900 block leading-none tabular-nums">
                        ${product.priceNumeric.toLocaleString('es-MX')}
                      </span>
                      <span className="text-[9px] font-sans text-stone-400 uppercase tracking-widest">
                        MXN
                      </span>
                    </div>

                    <button
                      onClick={(e) => handleAddToCart(product, e)}
                      className={`
                        min-w-[40px] min-h-[40px] p-2.5 rounded-full transition-all duration-300 shadow-2xs flex items-center justify-center
                        ${addedAnimationId === product.id 
                          ? 'bg-emerald-600 text-white scale-110' 
                          : 'bg-[var(--color-natura)] text-white hover:bg-emerald-950'}
                      `}
                      title="Agregar a mi Ritual"
                      aria-label="Agregar a mi Ritual"
                    >
                      {addedAnimationId === product.id ? (
                        <Check size={18} weight="bold" />
                      ) : (
                        <ShoppingBag size={18} weight="light" />
                      )}
                    </button>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </section>

      {/* ─── QUICK VIEW RITUAL MODAL ─── */}
      <AnimatePresence>
        {activeQuickViewProduct && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-6">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setActiveQuickViewProduct(null)}
              className="fixed inset-0 bg-black/50 backdrop-blur-sm"
            />

            {/* Modal Body */}
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              transition={{ duration: 0.4, ease: LUXURY_EASE }}
              className="relative w-full max-w-3xl bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden z-10 max-h-[92dvh] flex flex-col md:flex-row"
            >
              {/* Close Button */}
              <button
                onClick={() => setActiveQuickViewProduct(null)}
                className="absolute top-3 right-3 sm:top-4 sm:right-4 z-20 min-w-[40px] min-h-[40px] flex items-center justify-center text-stone-500 hover:text-stone-800 bg-white/90 rounded-full backdrop-blur-md transition-colors"
                aria-label="Cerrar modal"
              >
                <X size={20} />
              </button>

              {/* Left Column: Image & Badge */}
              <div className="md:w-1/2 bg-[#fafaf9] p-6 sm:p-8 flex items-center justify-center relative border-b md:border-b-0 md:border-r border-stone-200 shrink-0">
                {activeQuickViewProduct.badge && (
                  <span className="absolute top-4 left-4 sm:top-6 sm:left-6 px-3 py-1 bg-white border border-stone-200 rounded-full text-[10px] font-sans uppercase tracking-widest text-[var(--color-natura)] font-semibold shadow-2xs">
                    {activeQuickViewProduct.badge}
                  </span>
                )}
                <img
                  src={activeQuickViewProduct.image}
                  alt={activeQuickViewProduct.name}
                  className="max-h-48 sm:max-h-72 w-full object-contain mix-blend-multiply"
                />
              </div>

              {/* Right Column: Info & Action */}
              <div className="md:w-1/2 p-5 sm:p-8 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:pb-8 overflow-y-auto flex flex-col justify-between">
                <div>
                  <span className="text-[10px] font-sans uppercase tracking-[0.2em] text-[var(--color-dorado)] font-semibold block mb-1">
                    {activeQuickViewProduct.category}
                  </span>

                  <h2 className="font-serif text-2xl sm:text-3xl text-[var(--color-natura)] font-medium leading-tight mb-2">
                    {activeQuickViewProduct.name}
                  </h2>

                  <div className="flex items-center gap-3 mb-4 text-xs font-sans">
                    <span className="text-xl font-bold font-sans text-stone-900">
                      ${activeQuickViewProduct.priceNumeric.toLocaleString('es-MX')} MXN
                    </span>
                    <div className="flex items-center gap-1 text-amber-500 font-medium">
                      <Star size={13} weight="fill" />
                      <span>{activeQuickViewProduct.rating || '5.0'}</span>
                      <span className="text-stone-400">({activeQuickViewProduct.reviewsCount || '35'} opiniones)</span>
                    </div>
                  </div>

                  <p className="text-xs text-stone-600 font-sans leading-relaxed mb-4">
                    {activeQuickViewProduct.details || activeQuickViewProduct.description}
                  </p>

                  {/* Botanical Benefits */}
                  {activeQuickViewProduct.benefits && (
                    <div className="mb-4">
                      <span className="text-[10px] font-sans font-bold uppercase tracking-wider text-stone-800 block mb-2">
                        Propiedades Botánicas
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {activeQuickViewProduct.benefits.map((b, i) => (
                          <span key={i} className="text-[10px] font-sans px-2.5 py-1 bg-emerald-50 text-emerald-800 rounded-full border border-emerald-100 flex items-center gap-1">
                            <Leaf size={11} weight="fill" className="text-emerald-600" />
                            {b}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Ritual Guide */}
                  {activeQuickViewProduct.ritual && (
                    <div className="p-3.5 bg-stone-50 rounded-xl border border-stone-200/80 mb-6 text-[11px] font-sans text-stone-600 space-y-1">
                      <div className="flex items-center gap-1.5 text-[var(--color-dorado)] font-semibold">
                        <Sparkle size={14} weight="fill" />
                        <span>Ritual de Uso Sugerido</span>
                      </div>
                      <p className="leading-relaxed">
                        {activeQuickViewProduct.ritual}
                      </p>
                    </div>
                  )}
                </div>

                {/* Add to Cart Controls */}
                <div className="pt-4 border-t border-stone-100 flex items-center gap-3">
                  <div className="flex items-center border border-stone-200 rounded-lg overflow-hidden bg-stone-50">
                    <button
                      onClick={() => setQuickViewQuantity((q) => Math.max(1, q - 1))}
                      className="min-w-[40px] min-h-[44px] flex items-center justify-center text-stone-600 hover:bg-stone-200 transition-colors"
                      aria-label="Menos"
                    >
                      <Minus size={12} weight="bold" />
                    </button>
                    <span className="w-8 text-center text-xs font-bold font-sans tabular-nums">
                      {quickViewQuantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const maxAllowed = Math.min(activeQuickViewProduct.stock || MAX_QTY_PER_ITEM, MAX_QTY_PER_ITEM);
                        setQuickViewQuantity((q) => Math.min(maxAllowed, q + 1));
                      }}
                      className="min-w-[40px] min-h-[44px] flex items-center justify-center text-stone-600 hover:bg-stone-200 transition-colors"
                      aria-label="Más"
                    >
                      <Plus size={12} weight="bold" />
                    </button>
                  </div>

                  <button
                    onClick={handleAddFromQuickView}
                    className="
                      flex-1 min-h-[44px] py-3 px-4
                      bg-[var(--color-natura)] text-white
                      font-sans text-xs tracking-wider uppercase font-semibold
                      rounded-lg hover:bg-emerald-950 transition-colors
                      flex items-center justify-center gap-2
                    "
                  >
                    <ShoppingBag size={16} />
                    <span>Agregar · ${(activeQuickViewProduct.priceNumeric * quickViewQuantity).toLocaleString('es-MX')} MXN</span>
                  </button>
                </div>

              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
