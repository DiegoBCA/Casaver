import { useEffect } from 'react';
import { Routes, Route, useLocation, Link } from 'react-router-dom';
import Lenis from 'lenis';
import Layout from './components/Layout';
import ErrorBoundary from './components/ErrorBoundary';
import Home from './pages/Home';
import Catalog from './pages/Catalog';
import Checkout from './pages/Checkout';
import OrderConfirmation from './pages/OrderConfirmation';
import AdminDashboard from './pages/AdminDashboard';
import { setLenisInstance, clearLenisInstance } from './utils/scrollController';

function NotFound() {
  return (
    <div className="min-h-screen bg-[#fafaf9] pt-36 pb-20 px-6 flex items-center justify-center">
      <div className="max-w-md w-full bg-white rounded-2xl border border-stone-200 p-8 text-center shadow-sm">
        <span className="font-sans text-[11px] tracking-[0.25em] uppercase text-[var(--color-dorado)] font-medium">
          Error 404
        </span>
        <h1 className="font-serif text-3xl text-[var(--color-natura)] font-light mt-2 mb-3">
          Sendero no encontrado
        </h1>
        <p className="font-sans text-xs text-stone-500 leading-relaxed mb-6">
          La ruta que buscas no existe en nuestra botica. Regresa al inicio o explora nuestra colección botánica.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link
            to="/"
            className="px-5 py-2.5 bg-[var(--color-natura)] text-white font-sans text-xs uppercase tracking-widest rounded-lg hover:bg-emerald-950 transition-colors"
          >
            Ir al Inicio
          </Link>
          <Link
            to="/catalogo"
            className="px-5 py-2.5 bg-stone-100 text-stone-700 font-sans text-xs uppercase tracking-widest rounded-lg hover:bg-stone-200 transition-colors"
          >
            Ver Catálogo
          </Link>
        </div>
      </div>
    </div>
  );
}

function App() {
  const location = useLocation();
  const isAdminRoute = location.pathname.startsWith('/admin');

  // Smooth scroll with Lenis únicamente en la tienda pública
  useEffect(() => {
    if (isAdminRoute) return undefined;

    const lenis = new Lenis({
      duration: 1.2,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      orientation: 'vertical',
      smoothWheel: true,
    });
    setLenisInstance(lenis);

    let rafId = 0;
    function raf(time) {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    }
    rafId = requestAnimationFrame(raf);

    return () => {
      cancelAnimationFrame(rafId);
      clearLenisInstance();
      lenis.destroy();
    };
  }, [isAdminRoute]);

  // Scroll to top on route change
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  if (isAdminRoute) {
    return (
      <ErrorBoundary>
        <Routes>
          <Route path="/admin" element={<AdminDashboard />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <Layout>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/catalogo" element={<Catalog />} />
          <Route path="/checkout" element={<Checkout />} />
          <Route path="/orden-confirmada" element={<OrderConfirmation />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Layout>
    </ErrorBoundary>
  );
}

export default App;
