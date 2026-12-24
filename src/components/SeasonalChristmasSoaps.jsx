import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Flame,
  Pause,
  Play,
  ShoppingBag,
  Snowflake,
  StarFour,
  TreeEvergreen,
} from '@phosphor-icons/react';
import { useCart } from '../context/CartContext';
import { useCatalog } from '../context/CatalogContext';
import { products as defaultProducts } from '../data/products';

const LUXURY_EASE = [0.16, 1, 0.3, 1];

const SEASONAL_META = [
  {
    id: 'jabon-navidad-pino-cedro',
    subtitle: 'Pino Silvestre · Cedro · Menta',
    icon: TreeEvergreen,
  },
  {
    id: 'jabon-navidad-canela-naranja',
    subtitle: 'Naranja Dulce · Canela · Clavo',
    icon: Flame,
  },
  {
    id: 'jabon-navidad-cacao-vainilla',
    subtitle: 'Cacao Puro · Vainilla · Arándano',
    icon: StarFour,
  },
];

const BUCKET_STEP = 4;
const FLAKE_COUNT = 110;

function createBaseDrift(buckets) {
  const heights = new Float32Array(buckets);
  for (let i = 0; i < buckets; i += 1) {
    const t = i / Math.max(1, buckets - 1);
    const wave =
      Math.sin(t * Math.PI * 3.1 + 0.4) * 4.5 +
      Math.cos(t * Math.PI * 6.4 - 0.8) * 2.2;
    const edgeLift = Math.pow(Math.abs(t - 0.5) * 2, 2.2) * 14;
    heights[i] = Math.max(10, 14 + wave + edgeLift);
  }
  return heights;
}

function getBucketCap(index, buckets) {
  const t = index / Math.max(1, buckets - 1);
  const edgeFactor = Math.pow(Math.abs(t - 0.5) * 2, 1.8);
  return 82 + edgeFactor * 26;
}

function createFlake(width, height, randomY = true) {
  return {
    x: Math.random() * width,
    y: randomY ? Math.random() * height : -8 - Math.random() * 40,
    radius: 1.4 + Math.random() * 2.8,
    speedY: 22 + Math.random() * 38,
    driftAmp: 12 + Math.random() * 24,
    driftSpeed: 0.6 + Math.random() * 1.1,
    phase: Math.random() * Math.PI * 2,
    opacity: 0.4 + Math.random() * 0.55,
  };
}

function drawSnowDrift(ctx, width, height, heights, step) {
  const buckets = heights.length;
  if (buckets < 2) return;

  // Back snowbank shadow layer for subtle depth
  ctx.beginPath();
  ctx.moveTo(0, height);
  for (let i = 0; i < buckets; i += 1) {
    const x = Math.min(width, i * step);
    const offset = Math.sin(i * 0.14 + 1.2) * 5 + 9;
    const y = height - (heights[i] + offset);
    ctx.lineTo(x, y);
  }
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fillStyle = 'rgba(226, 236, 248, 0.24)';
  ctx.fill();

  // Main accumulating snowdrift
  ctx.beginPath();
  ctx.moveTo(0, height);
  for (let i = 0; i < buckets; i += 1) {
    const x = Math.min(width, i * step);
    const y = height - heights[i];
    if (i === 0) {
      ctx.lineTo(x, y);
    } else {
      const prevX = (i - 1) * step;
      const prevY = height - heights[i - 1];
      const midX = (prevX + x) * 0.5;
      const midY = (prevY + y) * 0.5;
      ctx.quadraticCurveTo(prevX, prevY, midX, midY);
    }
  }
  ctx.lineTo(width, height - heights[buckets - 1]);
  ctx.lineTo(width, height);
  ctx.closePath();

  const snowFill = ctx.createLinearGradient(0, height - 115, 0, height);
  snowFill.addColorStop(0, '#fffaf7');
  snowFill.addColorStop(0.55, '#f5eff0');
  snowFill.addColorStop(1, '#e8e0e2');
  ctx.fillStyle = snowFill;
  ctx.fill();

  // Soft crest highlight along accumulated snow top
  ctx.beginPath();
  for (let i = 0; i < buckets; i += 1) {
    const x = Math.min(width, i * step);
    const y = height - heights[i];
    if (i === 0) {
      ctx.moveTo(x, y);
    } else {
      const prevX = (i - 1) * step;
      const prevY = height - heights[i - 1];
      const midX = (prevX + x) * 0.5;
      const midY = (prevY + y) * 0.5;
      ctx.quadraticCurveTo(prevX, prevY, midX, midY);
    }
  }
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function AccumulatingSnowCanvas({ paused, reducedMotion }) {
  const canvasRef = useRef(null);
  const pausedRef = useRef(paused);
  const reducedRef = useRef(reducedMotion);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    reducedRef.current = reducedMotion;
  }, [reducedMotion]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let width = 0;
    let height = 0;
    let buckets = 0;
    let heightMap = new Float32Array(0);
    let flakes = [];
    let rafId = 0;
    let lastTime = 0;
    let elapsed = 0;
    let inView = true;

    const renderFrame = (dt) => {
      if (width <= 0 || height <= 0) return;
      ctx.clearRect(0, 0, width, height);

      const shouldStep = dt > 0 && !pausedRef.current && !reducedRef.current;
      if (shouldStep) {
        elapsed += dt;
      }

      for (let i = 0; i < flakes.length; i += 1) {
        const flake = flakes[i];
        if (shouldStep) {
          flake.y += flake.speedY * dt;
          const sway =
            Math.sin(elapsed * flake.driftSpeed + flake.phase) * flake.driftAmp;
          const drawX = (flake.x + sway + width) % width;

          const bIdx = Math.max(
            0,
            Math.min(buckets - 1, Math.floor(drawX / BUCKET_STEP))
          );
          const surfaceY = height - heightMap[bIdx];

          if (flake.y + flake.radius >= surfaceY) {
            const deposit = flake.radius * 0.42;
            for (let k = -2; k <= 2; k += 1) {
              const target = bIdx + k;
              if (target >= 0 && target < buckets) {
                const falloff = k === 0 ? 1 : Math.abs(k) === 1 ? 0.65 : 0.3;
                const cap = getBucketCap(target, buckets);
                heightMap[target] = Math.min(
                  cap,
                  heightMap[target] + deposit * falloff
                );
              }
            }
            flakes[i] = createFlake(width, height, false);
            continue;
          }

          ctx.beginPath();
          ctx.arc(drawX, flake.y, flake.radius, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255, 250, 247, ${flake.opacity.toFixed(2)})`;
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(flake.x, flake.y, flake.radius, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255, 250, 247, ${(flake.opacity * 0.85).toFixed(2)})`;
          ctx.fill();
        }
      }

      drawSnowDrift(ctx, width, height, heightMap, BUCKET_STEP);
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const nextWidth = Math.max(1, Math.round(rect.width));
      const nextHeight = Math.max(1, Math.round(rect.height));
      if (nextWidth === width && nextHeight === height) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = nextWidth;
      height = nextHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const nextBuckets = Math.max(2, Math.ceil(width / BUCKET_STEP) + 1);
      const nextHeights = createBaseDrift(nextBuckets);
      if (heightMap.length > 0) {
        for (let i = 0; i < nextBuckets; i += 1) {
          const oldIdx = Math.min(
            heightMap.length - 1,
            Math.floor((i / nextBuckets) * heightMap.length)
          );
          nextHeights[i] = Math.min(
            getBucketCap(i, nextBuckets),
            Math.max(nextHeights[i], heightMap[oldIdx])
          );
        }
      }
      buckets = nextBuckets;
      heightMap = nextHeights;
      flakes = Array.from({ length: FLAKE_COUNT }, () =>
        createFlake(width, height, true)
      );

      renderFrame(0);
    };

    const loop = (now) => {
      if (!inView || reducedRef.current || pausedRef.current) {
        rafId = 0;
        lastTime = 0;
        renderFrame(0);
        return;
      }
      const dt = lastTime ? Math.min(0.05, (now - lastTime) / 1000) : 0.016;
      lastTime = now;
      renderFrame(dt);
      rafId = requestAnimationFrame(loop);
    };

    const startLoop = () => {
      if (!rafId && inView && !reducedRef.current && !pausedRef.current) {
        lastTime = 0;
        rafId = requestAnimationFrame(loop);
      }
    };

    resize();

    const resizeObserver = new ResizeObserver(() => resize());
    resizeObserver.observe(canvas);

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        inView = entries.some((entry) => entry.isIntersecting);
        if (inView) {
          startLoop();
        } else if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      },
      { threshold: 0.05 }
    );
    intersectionObserver.observe(canvas);

    startLoop();

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
    };
  }, [paused, reducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="absolute inset-0 w-full h-full pointer-events-none z-0"
    />
  );
}

function ChristmasSoapCard({ product, meta, index }) {
  const { addToCart } = useCart();
  const Icon = meta.icon;

  const handleAddToCart = () => {
    addToCart({
      id: product.id,
      name: product.name,
      price: product.priceNumeric,
      image: product.image,
    });
  };

  return (
    <motion.article
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.75, delay: index * 0.1, ease: LUXURY_EASE }}
      className="
        group relative flex flex-col w-full h-full
        bg-[#3e0811]/92 rounded-2xl
        border border-[var(--color-dorado)]/25
        hover:border-[var(--color-dorado)]/55
        transition-colors duration-300
        overflow-hidden
      "
    >
      {/* Product Image */}
      <div className="relative aspect-[4/3] w-full overflow-hidden shrink-0 bg-[#2b050b]">
        <img
          src={product.image}
          alt={product.name}
          loading="lazy"
          className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
        />
        <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#2b050b]/85 border border-[var(--color-dorado)]/35 font-sans text-[10px] uppercase tracking-[0.18em] text-[#fef3c7]">
          <Snowflake size={12} weight="regular" />
          Edición Navidad
        </span>
      </div>

      {/* Card Body */}
      <div className="flex flex-col flex-grow p-5 sm:p-6">
        <div className="flex items-center gap-2 text-[var(--color-dorado)] mb-2">
          <Icon size={16} weight="regular" className="shrink-0" />
          <span className="font-sans text-[10px] uppercase tracking-[0.2em] text-[#fde68a]/90">
            {meta.subtitle}
          </span>
        </div>

        <h3 className="font-serif text-xl sm:text-2xl text-[var(--color-marfil)] font-light leading-snug mb-3">
          {product.title || product.name}
        </h3>

        <p className="font-sans text-[13px] text-[#f5e7e9]/80 font-light leading-relaxed mb-6 flex-grow">
          {product.description}
        </p>

        <div className="flex items-center justify-between gap-3 pt-4 border-t border-[var(--color-dorado)]/20 mt-auto">
          <span className="font-sans text-xl sm:text-2xl text-[#fef3c7] font-light tabular-nums tracking-wide">
            ${product.priceNumeric}
            <span className="font-sans text-[10px] tracking-[0.18em] text-[#fde68a]/70 uppercase ml-1.5">
              MXN
            </span>
          </span>

          <button
            type="button"
            onClick={handleAddToCart}
            className="
              inline-flex items-center justify-center gap-2
              min-h-[44px] px-5 py-2.5 rounded-lg
              bg-[var(--color-dorado)]/18 hover:bg-[var(--color-dorado)]/30
              border border-[var(--color-dorado)]/45 hover:border-[var(--color-dorado)]/75
              text-[#fef3c7]
              font-sans text-[11px] font-medium tracking-[0.16em] uppercase
              transition-colors duration-200 cursor-pointer
              focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fcd34d] focus-visible:ring-offset-2 focus-visible:ring-offset-[#3e0811]
            "
          >
            Agregar
            <ShoppingBag size={14} weight="regular" />
          </button>
        </div>
      </div>
    </motion.article>
  );
}

export default function SeasonalChristmasSoaps() {
  const { allProducts } = useCatalog();
  const [paused, setPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReducedMotion(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const seasonalItems = useMemo(() => {
    const source = Array.isArray(allProducts) && allProducts.length > 0 ? allProducts : defaultProducts;
    const byId = new Map(source.map((item) => [item.id, item]));
    const fallbackById = new Map(defaultProducts.map((item) => [item.id, item]));

    return SEASONAL_META.map((meta) => ({
      meta,
      product: byId.get(meta.id) || fallbackById.get(meta.id),
    })).filter((entry) => Boolean(entry.product));
  }, [allProducts]);

  return (
    <section
      id="temporada"
      className="relative py-20 sm:py-28 pb-32 sm:pb-36 lg:py-32 lg:pb-44 bg-[#580c18] overflow-hidden"
    >
      {/* Falling & accumulating snow layer */}
      <AccumulatingSnowCanvas paused={paused} reducedMotion={reducedMotion} />

      {/* Pause/Resume snow control (WCAG 2.2.2) */}
      {!reducedMotion && (
        <button
          type="button"
          onClick={() => setPaused((prev) => !prev)}
          aria-label={paused ? 'Reanudar animación de nieve' : 'Pausar animación de nieve'}
          className="
            absolute top-7 right-7 sm:top-9 sm:right-9 lg:top-12 lg:right-12 z-30
            inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg
            bg-[#2b050b]/75 hover:bg-[#2b050b]/95
            border border-[var(--color-dorado)]/35
            font-sans text-[11px] tracking-[0.12em] uppercase text-[#fef3c7]/90
            transition-colors duration-200 cursor-pointer
            focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fcd34d]
          "
        >
          {paused ? (
            <>
              <Play size={13} weight="fill" />
              <span>Reanudar nieve</span>
            </>
          ) : (
            <>
              <Pause size={13} weight="fill" />
              <span>Pausar nieve</span>
            </>
          )}
        </button>
      )}

      {/* Signature 1px gold inset border */}
      <div className="absolute inset-4 sm:inset-6 lg:inset-8 border border-[var(--color-dorado)]/30 rounded-2xl pointer-events-none z-20" />

      <div className="relative z-10 max-w-7xl mx-auto px-6 sm:px-8 lg:px-12">
        <motion.div
          className="text-center mb-14 lg:mb-20 pt-6 sm:pt-0"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-60px' }}
          transition={{ duration: 0.8, ease: LUXURY_EASE }}
        >
          <div className="flex items-center justify-center gap-3 mb-5">
            <div className="h-[1px] w-10 sm:w-12 bg-[var(--color-dorado)]/40" />
            <Snowflake size={14} weight="regular" className="text-[#fcd34d]" />
            <span className="font-sans text-[10px] sm:text-[11px] tracking-[0.32em] uppercase text-[#fde68a] font-light">
              Jabones de Temporada
            </span>
            <Snowflake size={14} weight="regular" className="text-[#fcd34d]" />
            <div className="h-[1px] w-10 sm:w-12 bg-[var(--color-dorado)]/40" />
          </div>

          <h2 className="font-serif text-4xl sm:text-5xl lg:text-6xl text-[var(--color-marfil)] font-light tracking-tight mb-5">
            Colección de Navidad
          </h2>

          <p className="font-sans text-sm sm:text-base text-[#f5e7e9]/80 font-light max-w-xl mx-auto leading-relaxed">
            Tres barras saponificadas en frío de edición limitada con aromas de bosque invernal, naranja especiada y cacao con arándano. Disponibles solo durante la temporada decembrina.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
          {seasonalItems.map(({ product, meta }, index) => (
            <ChristmasSoapCard
              key={product.id}
              product={product}
              meta={meta}
              index={index}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
