import { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ChartBar,
  Package,
  Receipt,
  Wallet,
  SignOut,
  Plus,
  MagnifyingGlass,
  PencilSimple,
  Trash,
  Eye,
  EyeSlash,
  X,
  Lock,
  ArrowLeft,
  Check,
  Warning,
  CircleNotch,
} from '@phosphor-icons/react';
import { useCatalog } from '../context/CatalogContext';
import {
  checkAdminSession,
  createAdminExpense,
  createAdminProduct,
  deleteAdminExpense,
  deleteAdminProduct,
  fetchAdminOverview,
  loginAdmin,
  logoutAdmin,
  updateAdminOrderStatus,
  updateAdminProduct,
} from '../services/adminApi';
import {
  adminExpenseSchema,
  adminProductSchema,
  EXPENSE_CATEGORIES,
  ORDER_STATUSES,
  PRODUCT_CATEGORIES,
} from '../utils/validation';

const LOCAL_IMAGE_OPTIONS = [
  { label: 'Jabón Avena y Maderas', value: '/products/product_jabon_avena_1782056878495.png' },
  { label: 'Jabón Eucalipto y Menta', value: '/products/product_jabon_eucalipto_1782056889174.png' },
  { label: 'Jabón Arcilla Rosa', value: '/products/product_jabon_arcilla_1782056899044.png' },
  { label: 'Jabón Carbón y Romero', value: '/products/jabon_carbon_romero.jpg' },
  { label: 'Jabón Miel y Caléndula', value: '/products/jabon_miel_calendula.jpg' },
  { label: 'Esencia Cítricos', value: '/products/product_esencia_citricos_1782056909095.png' },
  { label: 'Esencia Lavanda y Cedro', value: '/products/product_esencia_lavanda_1782056919039.png' },
  { label: 'Niebla Bosque y Musgo', value: '/products/elixir_bosque_cedro.jpg' },
  { label: 'Elixir Rosa Mosqueta', value: '/products/elixir_facial_jojoba.jpg' },
  { label: 'Tisana Lavanda', value: '/images/tisana_lavanda_1782236183000.png' },
  { label: 'Tisana Cítricos', value: '/images/tisana_citricos_1782236193583.png' },
  { label: 'Tisana Jengibre', value: '/images/tisana_jengibre_1782236201357.png' },
  { label: 'Tisana Luna Azul', value: '/products/tisana_luna_azul.jpg' },
  { label: 'Kit Fuego', value: '/images/elemental_fire.png' },
  { label: 'Kit Tierra', value: '/images/elemental_earth.png' },
  { label: 'Kit Aire', value: '/images/elemental_air.png' },
  { label: 'Kit Agua', value: '/images/elemental_water.png' },
];

const ORDER_STATUS_LABELS = {
  pending_payment: 'Pago pendiente',
  pending: 'Por confirmar',
  in_process: 'En proceso',
  approved: 'Pagado',
  shipped: 'Enviado',
  cancelled: 'Cancelado',
  rejected: 'Rechazado',
};

const NAV_ITEMS = [
  { id: 'overview', label: 'Resumen', icon: ChartBar },
  { id: 'orders', label: 'Ventas', icon: Receipt },
  { id: 'products', label: 'Productos', icon: Package },
  { id: 'expenses', label: 'Gastos', icon: Wallet },
];

function formatMoney(amount) {
  return `$${Number(amount || 0).toLocaleString('es-MX', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

function formatDate(isoString) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return date.toLocaleDateString('es-MX', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function todayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

const EMPTY_PRODUCT_FORM = {
  id: '',
  name: '',
  category: 'Jabones Botánicos',
  priceNumeric: '',
  costNumeric: '0',
  stock: '10',
  active: true,
  badge: '',
  image: '/products/product_jabon_avena_1782056878495.png',
  description: '',
  details: '',
  ingredients: '',
  ritual: '',
};

const EMPTY_EXPENSE_FORM = {
  description: '',
  category: 'Insumos',
  amount: '',
  expenseDate: todayIsoDate(),
  notes: '',
};

export default function AdminDashboard() {
  const { refreshCatalog, applyLocalCatalogSnapshot } = useCatalog();

  const [authLoading, setAuthLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [localDevMode, setLocalDevMode] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loginSubmitting, setLoginSubmitting] = useState(false);

  const [activeTab, setActiveTab] = useState('overview');
  const [dataLoading, setDataLoading] = useState(false);
  const [dataError, setDataError] = useState('');
  const [overview, setOverview] = useState({
    metrics: {
      totalRevenue: 0,
      approvedCount: 0,
      cogsTotal: 0,
      pendingRevenue: 0,
      pendingCount: 0,
      expensesTotal: 0,
      expensesByCategory: [],
      netProfit: 0,
      netMarginPercent: 0,
      activeProductsCount: 0,
      lowStockCount: 0,
    },
    orders: [],
    expenses: [],
    products: [],
    dbConfigured: true,
  });

  // Filtros
  const [orderSearch, setOrderSearch] = useState('');
  const [orderFilter, setOrderFilter] = useState('all');
  const [selectedOrder, setSelectedOrder] = useState(null);

  const [productSearch, setProductSearch] = useState('');
  const [productCategoryFilter, setProductCategoryFilter] = useState('Todos');
  const [productDrawerOpen, setProductDrawerOpen] = useState(false);
  const [editingProductId, setEditingProductId] = useState(null);
  const [productForm, setProductForm] = useState(EMPTY_PRODUCT_FORM);
  const [productFormError, setProductFormError] = useState('');
  const [productSaving, setProductSaving] = useState(false);
  const [confirmDeleteProductId, setConfirmDeleteProductId] = useState(null);

  const [expenseDrawerOpen, setExpenseDrawerOpen] = useState(false);
  const [expenseForm, setExpenseForm] = useState(EMPTY_EXPENSE_FORM);
  const [expenseFormError, setExpenseFormError] = useState('');
  const [expenseSaving, setExpenseSaving] = useState(false);
  const [confirmDeleteExpenseId, setConfirmDeleteExpenseId] = useState(null);

  const loadData = useCallback(async () => {
    setDataLoading(true);
    setDataError('');
    try {
      const data = await fetchAdminOverview();
      setOverview(data);
      setLocalDevMode(Boolean(data.localDevMode));
    } catch (err) {
      setDataError(err?.message || 'Error al cargar la información del panel.');
    } finally {
      setDataLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    checkAdminSession().then((session) => {
      if (cancelled) return;
      setAuthenticated(session.authenticated);
      setLocalDevMode(session.localDevMode);
      setAuthLoading(false);
      if (session.authenticated) {
        loadData();
      }
    });
    return () => {
      cancelled = true;
    };
  }, [loadData]);

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    if (loginSubmitting) return;
    setLoginError('');
    setLoginSubmitting(true);
    try {
      const res = await loginAdmin(passwordInput);
      setAuthenticated(res.authenticated);
      setLocalDevMode(Boolean(res.localDevMode));
      setPasswordInput('');
      await loadData();
    } catch (err) {
      setLoginError(err?.message || 'Credenciales inválidas.');
    } finally {
      setLoginSubmitting(false);
    }
  };

  const handleLogout = async () => {
    await logoutAdmin();
    setAuthenticated(false);
  };

  // Sync storefront catalog helper
  const syncStorefront = async (localList) => {
    if (Array.isArray(localList)) {
      applyLocalCatalogSnapshot(localList);
    } else {
      await refreshCatalog();
    }
  };

  // Productos CMS handlers
  const openCreateProduct = () => {
    setEditingProductId(null);
    setProductForm(EMPTY_PRODUCT_FORM);
    setProductFormError('');
    setProductDrawerOpen(true);
  };

  const openEditProduct = (product) => {
    setEditingProductId(product.id);
    setProductForm({
      id: product.id,
      name: product.name || '',
      category: product.category || 'Jabones Botánicos',
      priceNumeric: String(product.priceNumeric ?? ''),
      costNumeric: String(product.costNumeric ?? 0),
      stock: String(product.stock ?? 0),
      active: product.active !== false,
      badge: product.badge || '',
      image: product.image || '',
      description: product.description || '',
      details: product.details || '',
      ingredients: product.ingredients || '',
      ritual: product.ritual || '',
    });
    setProductFormError('');
    setProductDrawerOpen(true);
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    if (productSaving) return;
    setProductFormError('');

    const parsed = adminProductSchema.safeParse({
      ...productForm,
      id: editingProductId || undefined,
    });
    if (!parsed.success) {
      setProductFormError(
        parsed.error.issues[0]?.message || 'Verifica los campos del producto.'
      );
      return;
    }

    setProductSaving(true);
    try {
      let result;
      if (editingProductId) {
        result = await updateAdminProduct(editingProductId, parsed.data);
      } else {
        result = await createAdminProduct(parsed.data);
      }
      await syncStorefront(result.localList);
      await loadData();
      setProductDrawerOpen(false);
    } catch (err) {
      setProductFormError(err?.message || 'No se pudo guardar el producto.');
    } finally {
      setProductSaving(false);
    }
  };

  const handleToggleProductActive = async (product) => {
    try {
      const result = await updateAdminProduct(product.id, {
        id: product.id,
        name: product.name,
        category: product.category,
        priceNumeric: product.priceNumeric,
        costNumeric: product.costNumeric || 0,
        stock: product.stock ?? 0,
        active: product.active === false,
        badge: product.badge || '',
        image: product.image || '',
        description: product.description || 'Producto botánico artesanal',
        details: product.details || '',
        ingredients: product.ingredients || '',
        ritual: product.ritual || '',
      });
      await syncStorefront(result.localList);
      await loadData();
    } catch (err) {
      setDataError(err?.message || 'No se pudo cambiar la visibilidad.');
    }
  };

  const handleDeleteProduct = async (id) => {
    try {
      const result = await deleteAdminProduct(id);
      setConfirmDeleteProductId(null);
      await syncStorefront(result.localList);
      await loadData();
    } catch (err) {
      setDataError(err?.message || 'No se pudo eliminar el producto.');
    }
  };

  // Gastos handlers
  const handleSaveExpense = async (e) => {
    e.preventDefault();
    if (expenseSaving) return;
    setExpenseFormError('');

    const parsed = adminExpenseSchema.safeParse(expenseForm);
    if (!parsed.success) {
      setExpenseFormError(
        parsed.error.issues[0]?.message || 'Verifica los datos del gasto.'
      );
      return;
    }

    setExpenseSaving(true);
    try {
      await createAdminExpense(parsed.data);
      setExpenseForm({ ...EMPTY_EXPENSE_FORM, expenseDate: todayIsoDate() });
      setExpenseDrawerOpen(false);
      await loadData();
    } catch (err) {
      setExpenseFormError(err?.message || 'No se pudo registrar el gasto.');
    } finally {
      setExpenseSaving(false);
    }
  };

  const handleDeleteExpense = async (id) => {
    try {
      await deleteAdminExpense(id);
      setConfirmDeleteExpenseId(null);
      await loadData();
    } catch (err) {
      setDataError(err?.message || 'No se pudo eliminar el gasto.');
    }
  };

  // Pedidos handler
  const handleOrderStatusChange = async (orderId, nextStatus) => {
    try {
      await updateAdminOrderStatus(orderId, nextStatus);
      if (selectedOrder?.id === orderId) {
        setSelectedOrder((prev) => (prev ? { ...prev, status: nextStatus } : null));
      }
      await loadData();
    } catch (err) {
      setDataError(err?.message || 'No se pudo actualizar el estado del pedido.');
    }
  };

  // Filtros calculados
  const filteredOrders = useMemo(() => {
    return (overview.orders || []).filter((order) => {
      if (orderFilter !== 'all' && order.status !== orderFilter) return false;
      if (orderSearch.trim()) {
        const q = orderSearch.toLowerCase();
        const customerName = `${order.customer?.firstName || ''} ${order.customer?.lastName || ''}`.toLowerCase();
        return (
          order.id.toLowerCase().includes(q) ||
          customerName.includes(q) ||
          (order.customer?.email || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [orderFilter, orderSearch, overview.orders]);

  const filteredProducts = useMemo(() => {
    return (overview.products || []).filter((p) => {
      if (productCategoryFilter !== 'Todos' && p.category !== productCategoryFilter) {
        return false;
      }
      if (productSearch.trim()) {
        const q = productSearch.toLowerCase();
        return (
          p.name.toLowerCase().includes(q) ||
          (p.category || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [overview.products, productCategoryFilter, productSearch]);

  const metrics = overview.metrics;
  const maxFinancialBar = Math.max(
    1,
    metrics.totalRevenue,
    metrics.cogsTotal + metrics.expensesTotal,
    Math.abs(metrics.netProfit)
  );

  // Pantalla de carga inicial
  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#fafaf9] flex items-center justify-center p-6">
        <div className="flex items-center gap-3 text-xs font-sans text-stone-500">
          <CircleNotch size={18} className="animate-spin text-[#064e3b]" />
          <span>Verificando sesión administrativa...</span>
        </div>
      </div>
    );
  }

  // Pantalla de acceso
  if (!authenticated) {
    return (
      <div className="min-h-screen bg-[#fafaf9] flex flex-col items-center justify-center p-6">
        <div className="w-full max-w-sm bg-white border border-stone-200 rounded-xl p-8">
          <div className="flex items-center justify-between mb-6">
            <div>
              <p className="text-[11px] font-sans uppercase tracking-[0.2em] text-stone-500">
                Casa Verum
              </p>
              <h1 className="font-serif text-2xl text-stone-900 font-normal mt-1">
                Panel Administrativo
              </h1>
            </div>
            <div className="w-9 h-9 rounded-lg bg-[#f5f5f4] border border-stone-200 flex items-center justify-center text-[#064e3b]">
              <Lock size={18} />
            </div>
          </div>

          {localDevMode && (
            <div className="mb-4 p-3 rounded-lg bg-[#f5f5f4] border border-stone-200 text-[11px] font-sans text-stone-600 leading-relaxed">
              Entorno local detectado sin Cloudflare Functions. Ingresa cualquier clave de 4+ caracteres para probar el Dashboard y CMS en modo local.
            </div>
          )}

          {loginError && (
            <div role="alert" className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-sans text-red-700">
              {loginError}
            </div>
          )}

          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="admin-password"
                className="block text-xs font-sans font-medium text-stone-700 mb-1.5"
              >
                Contraseña de acceso
              </label>
              <input
                id="admin-password"
                type="password"
                autoComplete="current-password"
                required
                minLength={4}
                maxLength={128}
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="••••••••••••"
                className="w-full px-3.5 py-2.5 text-sm font-sans bg-[#fafaf9] border border-stone-200 rounded-lg focus:bg-white focus:outline-none focus:border-[#064e3b] transition-colors"
              />
            </div>

            <button
              type="submit"
              disabled={loginSubmitting}
              className="w-full min-h-[44px] px-4 py-2.5 bg-[#064e3b] hover:bg-emerald-950 text-white text-xs font-sans font-medium tracking-wider uppercase rounded-lg transition-colors disabled:opacity-60 flex items-center justify-center gap-2"
            >
              {loginSubmitting ? (
                <>
                  <CircleNotch size={16} className="animate-spin" />
                  <span>Validando...</span>
                </>
              ) : (
                <span>Entrar al Panel</span>
              )}
            </button>
          </form>

          <div className="mt-6 pt-4 border-t border-stone-200 text-center">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-sans text-stone-500 hover:text-[#064e3b] transition-colors"
            >
              <ArrowLeft size={14} />
              <span>Volver a la tienda</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Margen en vivo para el drawer de producto
  const liveMarginValue =
    Number(productForm.priceNumeric || 0) - Number(productForm.costNumeric || 0);
  const liveMarginPct =
    Number(productForm.priceNumeric || 0) > 0
      ? ((liveMarginValue / Number(productForm.priceNumeric)) * 100).toFixed(1)
      : '0.0';

  return (
    <div className="min-h-screen bg-[#fafaf9] text-stone-900 flex flex-col lg:flex-row font-sans">
      {/* ─── Sidebar Desktop ─── */}
      <aside className="hidden lg:flex lg:w-60 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-stone-200">
        <div className="px-6 py-6 border-b border-stone-200">
          <p className="text-[11px] uppercase tracking-[0.2em] text-stone-500">
            Casa Verum
          </p>
          <h1 className="font-serif text-xl text-stone-900 font-normal mt-0.5">
            Administración
          </h1>
        </div>

        <nav className="flex-1 p-4 space-y-1" aria-label="Secciones del panel">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full min-h-[44px] px-3 py-2.5 rounded-lg text-xs font-medium flex items-center gap-3 transition-colors ${
                  active
                    ? 'bg-[#064e3b] text-white'
                    : 'text-stone-600 hover:bg-[#f5f5f4] hover:text-stone-900'
                }`}
              >
                <Icon size={17} weight={active ? 'fill' : 'regular'} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-stone-200 space-y-2">
          <Link
            to="/"
            className="w-full min-h-[40px] px-3 py-2 rounded-lg text-xs text-stone-600 hover:bg-[#f5f5f4] hover:text-stone-900 flex items-center gap-2.5 transition-colors"
          >
            <ArrowLeft size={15} />
            <span>Ver tienda</span>
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full min-h-[40px] px-3 py-2 rounded-lg text-xs text-stone-600 hover:bg-[#f5f5f4] hover:text-red-700 flex items-center gap-2.5 transition-colors"
          >
            <SignOut size={15} />
            <span>Cerrar sesión</span>
          </button>
        </div>
      </aside>

      {/* ─── Header Móvil ─── */}
      <header className="lg:hidden bg-white border-b border-stone-200 px-4 py-3 sticky top-0 z-30">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-[10px] uppercase tracking-widest text-stone-500 block">
              Casa Verum
            </span>
            <span className="font-serif text-lg text-stone-900">Administración</span>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to="/"
              className="min-h-[40px] px-3 py-2 inline-flex items-center text-xs text-stone-600 border border-stone-200 rounded-lg"
            >
              Tienda
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center text-stone-600 border border-stone-200 rounded-lg"
              aria-label="Cerrar sesión"
            >
              <SignOut size={16} />
            </button>
          </div>
        </div>
      </header>

      {/* ─── Contenido Principal ─── */}
      <main className="flex-1 lg:pl-60">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 py-6 sm:py-8 pb-24 lg:pb-12 space-y-8">
          {/* Avisos de estado */}
          {localDevMode && (
            <div className="px-4 py-3 bg-white border border-stone-200 rounded-xl text-xs text-stone-600 flex items-center justify-between gap-4">
              <span>
                Modo local de desarrollo: los cambios se guardan en este navegador. En Cloudflare Pages se sincronizan con D1.
              </span>
              <span className="text-[11px] font-medium text-[#064e3b] shrink-0">
                Dev Local
              </span>
            </div>
          )}

          {!overview.dbConfigured && !localDevMode && (
            <div className="px-4 py-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-center gap-2">
              <Warning size={16} weight="fill" />
              <span>
                El binding `DB` de Cloudflare D1 aún no está enlazado. Configúralo en Cloudflare Pages para persistir pedidos, productos y gastos.
              </span>
            </div>
          )}

          {dataError && (
            <div role="alert" className="px-4 py-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-center justify-between">
              <span>{dataError}</span>
              <button
                type="button"
                onClick={loadData}
                className="underline font-medium ml-4"
              >
                Reintentar
              </button>
            </div>
          )}

          {/* Estado de carga inicial de datos */}
          {dataLoading && overview.products.length === 0 ? (
            <div className="bg-white border border-stone-200 rounded-xl p-8 space-y-4">
              <div className="h-5 w-48 bg-stone-100 rounded animate-pulse" />
              <div className="h-24 w-full bg-stone-100 rounded animate-pulse" />
              <div className="h-40 w-full bg-stone-100 rounded animate-pulse" />
            </div>
          ) : (
            <>
              {/* ═══════════ TAB 1: RESUMEN ═══════════ */}
              {activeTab === 'overview' && (
                <div className="space-y-8">
                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                    <div>
                      <h2 className="font-serif text-3xl text-stone-900 font-normal">
                        Resumen Financiero
                      </h2>
                      <p className="text-xs text-stone-500 mt-1">
                        Ventas cobradas, costos de producto, gastos operativos y ganancia neta real.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('products');
                        openCreateProduct();
                      }}
                      className="min-h-[44px] px-4 py-2.5 bg-[#064e3b] hover:bg-emerald-950 text-white text-xs font-medium rounded-lg inline-flex items-center gap-2 transition-colors self-start sm:self-auto"
                    >
                      <Plus size={15} weight="bold" />
                      <span>Nuevo producto</span>
                    </button>
                  </div>

                  {/* Franja de 4 métricas divididas por bordes 1px */}
                  <section className="bg-white border border-stone-200 rounded-xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-stone-200">
                    <div className="p-6">
                      <span className="text-[11px] uppercase tracking-wider text-stone-500 block">
                        Ventas Aprobadas
                      </span>
                      <p className="text-2xl font-semibold text-stone-900 tabular-nums mt-2">
                        {formatMoney(metrics.totalRevenue)}
                      </p>
                      <span className="text-xs text-stone-500 tabular-nums mt-1 block">
                        {metrics.approvedCount} {metrics.approvedCount === 1 ? 'pedido cobrado' : 'pedidos cobrados'}
                      </span>
                    </div>

                    <div className="p-6">
                      <span className="text-[11px] uppercase tracking-wider text-stone-500 block">
                        Gastos + Costo
                      </span>
                      <p className="text-2xl font-semibold text-stone-900 tabular-nums mt-2">
                        {formatMoney(metrics.cogsTotal + metrics.expensesTotal)}
                      </p>
                      <span className="text-xs text-stone-500 tabular-nums mt-1 block">
                        Costo {formatMoney(metrics.cogsTotal)} · Gastos {formatMoney(metrics.expensesTotal)}
                      </span>
                    </div>

                    <div className="p-6">
                      <span className="text-[11px] uppercase tracking-wider text-stone-500 block">
                        Ganancia Neta
                      </span>
                      <p
                        className={`text-2xl font-semibold tabular-nums mt-2 ${
                          metrics.netProfit < 0 ? 'text-red-700' : 'text-[#064e3b]'
                        }`}
                      >
                        {formatMoney(metrics.netProfit)}
                      </p>
                      <span className="text-xs text-stone-500 tabular-nums mt-1 block">
                        Margen neto: {metrics.netMarginPercent}%
                      </span>
                    </div>

                    <div className="p-6">
                      <span className="text-[11px] uppercase tracking-wider text-stone-500 block">
                        Por Confirmar
                      </span>
                      <p className="text-2xl font-semibold text-stone-900 tabular-nums mt-2">
                        {formatMoney(metrics.pendingRevenue)}
                      </p>
                      <span className="text-xs text-stone-500 tabular-nums mt-1 block">
                        {metrics.pendingCount} {metrics.pendingCount === 1 ? 'pedido pendiente' : 'pedidos pendientes'}
                      </span>
                    </div>
                  </section>

                  {/* Desglose Financiero */}
                  <section className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                    <div className="lg:col-span-7 bg-white border border-stone-200 rounded-xl p-6 space-y-6">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-medium text-stone-900">
                          Balance de Ingresos y Egresos
                        </h3>
                        <span className="text-xs text-stone-500 tabular-nums">
                          Catálogo activo: {metrics.activeProductsCount}
                        </span>
                      </div>

                      {metrics.totalRevenue === 0 && metrics.expensesTotal === 0 ? (
                        <div className="py-8 text-center border border-dashed border-stone-200 rounded-lg">
                          <p className="text-xs text-stone-500">
                            Aún no hay ventas cobradas ni gastos registrados.
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-4">
                          {[
                            {
                              label: 'Ingresos cobrados',
                              value: metrics.totalRevenue,
                              barClass: 'bg-[#064e3b]',
                            },
                            {
                              label: 'Costo de productos vendidos',
                              value: metrics.cogsTotal,
                              barClass: 'bg-stone-500',
                            },
                            {
                              label: 'Gastos operativos',
                              value: metrics.expensesTotal,
                              barClass: 'bg-stone-400',
                            },
                            {
                              label: 'Ganancia neta',
                              value: metrics.netProfit,
                              barClass:
                                metrics.netProfit >= 0 ? 'bg-emerald-700' : 'bg-red-700',
                            },
                          ].map((row) => {
                            const widthPct = Math.min(
                              100,
                              Math.round((Math.abs(row.value) / maxFinancialBar) * 100)
                            );
                            return (
                              <div key={row.label} className="space-y-1.5">
                                <div className="flex items-center justify-between text-xs">
                                  <span className="text-stone-600">{row.label}</span>
                                  <span className="font-medium text-stone-900 tabular-nums">
                                    {formatMoney(row.value)} MXN
                                  </span>
                                </div>
                                <div className="h-2 bg-[#f5f5f4] rounded-full overflow-hidden">
                                  <div
                                    className={`h-full rounded-full ${row.barClass}`}
                                    style={{ width: `${widthPct}%` }}
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <div className="lg:col-span-5 bg-white border border-stone-200 rounded-xl p-6 space-y-4">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-medium text-stone-900">
                          Gastos por Categoría
                        </h3>
                        <button
                          type="button"
                          onClick={() => setActiveTab('expenses')}
                          className="text-xs text-[#064e3b] hover:underline"
                        >
                          Ver todos
                        </button>
                      </div>

                      {metrics.expensesByCategory.length === 0 ? (
                        <div className="py-8 text-center border border-dashed border-stone-200 rounded-lg space-y-2">
                          <p className="text-xs text-stone-500">
                            Sin gastos registrados todavía.
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveTab('expenses');
                              setExpenseDrawerOpen(true);
                            }}
                            className="text-xs text-[#064e3b] font-medium hover:underline"
                          >
                            Registrar primer gasto
                          </button>
                        </div>
                      ) : (
                        <div className="divide-y divide-stone-100">
                          {metrics.expensesByCategory.map((item) => (
                            <div
                              key={item.category}
                              className="py-3 flex items-center justify-between text-xs"
                            >
                              <span className="text-stone-600">{item.category}</span>
                              <span className="font-medium text-stone-900 tabular-nums">
                                {formatMoney(item.amount)} MXN
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </section>

                  {/* Últimos Pedidos */}
                  <section className="bg-white border border-stone-200 rounded-xl overflow-hidden">
                    <div className="px-6 py-4 border-b border-stone-200 flex items-center justify-between">
                      <h3 className="text-sm font-medium text-stone-900">
                        Últimos Pedidos
                      </h3>
                      <button
                        type="button"
                        onClick={() => setActiveTab('orders')}
                        className="text-xs text-[#064e3b] hover:underline"
                      >
                        Ir a ventas
                      </button>
                    </div>

                    {overview.orders.length === 0 ? (
                      <div className="p-8 text-center text-xs text-stone-500">
                        Aún no hay pedidos registrados. Cuando un cliente realice una compra aparecerá aquí.
                      </div>
                    ) : (
                      <>
                        {/* Vista móvil apilada */}
                        <div className="md:hidden divide-y divide-stone-100">
                          {overview.orders.slice(0, 5).map((order) => (
                            <button
                              key={order.id}
                              type="button"
                              onClick={() => {
                                setActiveTab('orders');
                                setSelectedOrder(order);
                              }}
                              className="w-full px-4 py-3.5 text-left flex items-center justify-between gap-3 hover:bg-[#fafaf9]"
                            >
                              <div className="min-w-0">
                                <p className="font-mono text-xs text-stone-900 truncate">
                                  {order.id}
                                </p>
                                <p className="text-xs text-stone-700 truncate mt-0.5">
                                  {order.customer?.firstName} {order.customer?.lastName}
                                </p>
                                <span className="text-[11px] text-stone-500">
                                  {ORDER_STATUS_LABELS[order.status] || order.status}
                                </span>
                              </div>
                              <span className="text-xs font-medium text-stone-900 tabular-nums shrink-0">
                                {formatMoney(order.total)} MXN
                              </span>
                            </button>
                          ))}
                        </div>

                        {/* Tabla desktop */}
                        <div className="hidden md:block overflow-x-auto">
                          <table className="w-full text-left text-xs">
                            <thead className="bg-[#fafaf9] text-stone-500 border-b border-stone-200">
                              <tr>
                                <th className="px-6 py-3 font-medium">Folio</th>
                                <th className="px-6 py-3 font-medium">Fecha</th>
                                <th className="px-6 py-3 font-medium">Cliente</th>
                                <th className="px-6 py-3 font-medium">Estado</th>
                                <th className="px-6 py-3 font-medium text-right">Total</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-stone-100">
                              {overview.orders.slice(0, 5).map((order) => (
                                <tr
                                  key={order.id}
                                  className="hover:bg-[#fafaf9] cursor-pointer"
                                  onClick={() => {
                                    setActiveTab('orders');
                                    setSelectedOrder(order);
                                  }}
                                >
                                  <td className="px-6 py-3.5 font-mono text-stone-900">
                                    {order.id}
                                  </td>
                                  <td className="px-6 py-3.5 text-stone-500 tabular-nums">
                                    {formatDate(order.createdAt)}
                                  </td>
                                  <td className="px-6 py-3.5 text-stone-800">
                                    {order.customer?.firstName} {order.customer?.lastName}
                                  </td>
                                  <td className="px-6 py-3.5 text-stone-600">
                                    {ORDER_STATUS_LABELS[order.status] || order.status}
                                  </td>
                                  <td className="px-6 py-3.5 text-right font-medium text-stone-900 tabular-nums">
                                    {formatMoney(order.total)} MXN
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </>
                    )}
                  </section>
                </div>
              )}

              {/* ═══════════ TAB 2: VENTAS (PEDIDOS) ═══════════ */}
              {activeTab === 'orders' && (
                <div className="space-y-6">
                  <div>
                    <h2 className="font-serif text-3xl text-stone-900 font-normal">
                      Ventas y Pedidos
                    </h2>
                    <p className="text-xs text-stone-500 mt-1">
                      Consulta direcciones de entrega, actualiza el estatus de pago o envío y prepara paquetes.
                    </p>
                  </div>

                  {/* Controles de búsqueda y filtro */}
                  <div className="bg-white border border-stone-200 rounded-xl p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
                    <div className="relative flex-1 max-w-sm">
                      <MagnifyingGlass
                        size={15}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400"
                      />
                      <input
                        type="text"
                        value={orderSearch}
                        onChange={(e) => setOrderSearch(e.target.value)}
                        placeholder="Buscar por folio, nombre o correo..."
                        className="w-full pl-9 pr-3 py-2 text-xs bg-[#fafaf9] border border-stone-200 rounded-lg focus:bg-white focus:outline-none focus:border-[#064e3b]"
                      />
                    </div>

                    <select
                      value={orderFilter}
                      onChange={(e) => setOrderFilter(e.target.value)}
                      className="px-3 py-2 text-xs bg-[#fafaf9] border border-stone-200 rounded-lg focus:outline-none focus:border-[#064e3b]"
                    >
                      <option value="all">Todos los estados</option>
                      {ORDER_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {ORDER_STATUS_LABELS[st] || st}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Tabla de Pedidos */}
                  <div className="bg-white border border-stone-200 rounded-xl overflow-hidden">
                    {filteredOrders.length === 0 ? (
                      <div className="p-12 text-center text-xs text-stone-500">
                        No hay pedidos que coincidan con tu filtro.
                      </div>
                    ) : (
                      <>
                        {/* Vista móvil apilada */}
                        <div className="md:hidden divide-y divide-stone-100">
                          {filteredOrders.map((order) => (
                            <div key={order.id} className="p-4 space-y-3">
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <span className="font-mono text-xs text-stone-900 block truncate">
                                    {order.id}
                                  </span>
                                  <span className="text-[11px] text-stone-500 tabular-nums">
                                    {formatDate(order.createdAt)} · {String(order.paymentMethod || '').toUpperCase()}
                                  </span>
                                </div>
                                <span className="text-sm font-semibold text-stone-900 tabular-nums shrink-0">
                                  {formatMoney(order.total)} MXN
                                </span>
                              </div>

                              <div className="text-xs">
                                <p className="font-medium text-stone-800">
                                  {order.customer?.firstName} {order.customer?.lastName}
                                </p>
                                <p className="text-[11px] text-stone-500">
                                  {order.customer?.city}, {order.customer?.state}
                                </p>
                              </div>

                              <div className="flex items-center gap-2 pt-1">
                                <select
                                  value={order.status}
                                  onChange={(e) =>
                                    handleOrderStatusChange(order.id, e.target.value)
                                  }
                                  className="flex-1 min-h-[44px] px-3 py-2 text-xs bg-[#fafaf9] border border-stone-200 rounded-lg focus:outline-none focus:border-[#064e3b]"
                                >
                                  {ORDER_STATUSES.map((st) => (
                                    <option key={st} value={st}>
                                      {ORDER_STATUS_LABELS[st] || st}
                                    </option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  onClick={() => setSelectedOrder(order)}
                                  className="min-h-[44px] px-4 py-2 text-xs border border-stone-200 rounded-lg hover:bg-[#f5f5f4] text-stone-700 font-medium"
                                >
                                  Detalle
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>

                        {/* Tabla desktop */}
                        <div className="hidden md:block overflow-x-auto">
                          <table className="w-full text-left text-xs">
                            <thead className="bg-[#fafaf9] text-stone-500 border-b border-stone-200">
                              <tr>
                                <th className="px-5 py-3 font-medium">Folio</th>
                                <th className="px-5 py-3 font-medium">Fecha</th>
                                <th className="px-5 py-3 font-medium">Cliente</th>
                                <th className="px-5 py-3 font-medium">Método</th>
                                <th className="px-5 py-3 font-medium">Estado</th>
                                <th className="px-5 py-3 font-medium text-right">Total</th>
                                <th className="px-5 py-3 font-medium text-right">Detalle</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-stone-100">
                              {filteredOrders.map((order) => (
                                <tr key={order.id} className="hover:bg-[#fafaf9]">
                                  <td className="px-5 py-3.5 font-mono text-stone-900">
                                    {order.id}
                                  </td>
                                  <td className="px-5 py-3.5 text-stone-500 tabular-nums">
                                    {formatDate(order.createdAt)}
                                  </td>
                                  <td className="px-5 py-3.5">
                                    <span className="text-stone-900 font-medium block">
                                      {order.customer?.firstName} {order.customer?.lastName}
                                    </span>
                                    <span className="text-[11px] text-stone-500">
                                      {order.customer?.city}, {order.customer?.state}
                                    </span>
                                  </td>
                                  <td className="px-5 py-3.5 uppercase text-[11px] text-stone-600">
                                    {order.paymentMethod}
                                  </td>
                                  <td className="px-5 py-3.5">
                                    <select
                                      value={order.status}
                                      onChange={(e) =>
                                        handleOrderStatusChange(order.id, e.target.value)
                                      }
                                      className="px-2.5 py-1.5 text-xs bg-white border border-stone-200 rounded-lg focus:outline-none focus:border-[#064e3b]"
                                    >
                                      {ORDER_STATUSES.map((st) => (
                                        <option key={st} value={st}>
                                          {ORDER_STATUS_LABELS[st] || st}
                                        </option>
                                      ))}
                                    </select>
                                  </td>
                                  <td className="px-5 py-3.5 text-right font-medium text-stone-900 tabular-nums">
                                    {formatMoney(order.total)} MXN
                                  </td>
                                  <td className="px-5 py-3.5 text-right">
                                    <button
                                      type="button"
                                      onClick={() => setSelectedOrder(order)}
                                      className="px-3 py-1.5 text-xs border border-stone-200 rounded-lg hover:bg-[#f5f5f4] text-stone-700"
                                    >
                                      Ver
                                    </button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              )}

              {/* ═══════════ TAB 3: PRODUCTOS (CMS) ═══════════ */}
              {activeTab === 'products' && (
                <div className="space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                    <div>
                      <h2 className="font-serif text-3xl text-stone-900 font-normal">
                        Catálogo de Productos (CMS)
                      </h2>
                      <p className="text-xs text-stone-500 mt-1">
                        Agrega, edita precios y costos, oculta o elimina jabones, esencias, tisanas y kits en tiempo real.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={openCreateProduct}
                      className="min-h-[44px] px-4 py-2.5 bg-[#064e3b] hover:bg-emerald-950 text-white text-xs font-medium rounded-lg inline-flex items-center gap-2 transition-colors self-start sm:self-auto"
                    >
                      <Plus size={15} weight="bold" />
                      <span>Nuevo producto</span>
                    </button>
                  </div>

                  {/* Filtros CMS */}
                  <div className="bg-white border border-stone-200 rounded-xl p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
                    <div className="relative flex-1 max-w-sm">
                      <MagnifyingGlass
                        size={15}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400"
                      />
                      <input
                        type="text"
                        value={productSearch}
                        onChange={(e) => setProductSearch(e.target.value)}
                        placeholder="Buscar jabón, esencia, tisana..."
                        className="w-full pl-9 pr-3 py-2 text-xs bg-[#fafaf9] border border-stone-200 rounded-lg focus:bg-white focus:outline-none focus:border-[#064e3b]"
                      />
                    </div>

                    <select
                      value={productCategoryFilter}
                      onChange={(e) => setProductCategoryFilter(e.target.value)}
                      className="px-3 py-2 text-xs bg-[#fafaf9] border border-stone-200 rounded-lg focus:outline-none focus:border-[#064e3b]"
                    >
                      <option value="Todos">Todas las categorías</option>
                      {PRODUCT_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Tabla de Productos */}
                  <div className="bg-white border border-stone-200 rounded-xl overflow-hidden">
                    {filteredProducts.length === 0 ? (
                      <div className="p-12 text-center text-xs text-stone-500">
                        No hay productos que coincidan con tu búsqueda.
                      </div>
                    ) : (
                      <>
                        {/* Vista móvil apilada */}
                        <div className="md:hidden divide-y divide-stone-100">
                          {filteredProducts.map((product) => {
                            const isActive = product.active !== false;
                            return (
                              <div key={product.id} className="p-4 space-y-3">
                                <div className="flex items-start gap-3">
                                  <div className="w-12 h-12 rounded-lg bg-[#f5f5f4] border border-stone-200 overflow-hidden shrink-0">
                                    {product.image ? (
                                      <img
                                        src={product.image}
                                        alt={product.name}
                                        className="w-full h-full object-cover"
                                      />
                                    ) : null}
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-start justify-between gap-2">
                                      <p className="font-medium text-xs text-stone-900 leading-snug">
                                        {product.name}
                                      </p>
                                      <span
                                        className={`shrink-0 inline-flex items-center px-2 py-0.5 rounded-md text-[10px] border ${
                                          isActive
                                            ? 'bg-emerald-50 text-[#064e3b] border-emerald-200'
                                            : 'bg-stone-100 text-stone-500 border-stone-200'
                                        }`}
                                      >
                                        {isActive ? 'Activo' : 'Oculto'}
                                      </span>
                                    </div>
                                    <span className="text-[11px] text-stone-500 block mt-0.5">
                                      {product.category}
                                    </span>
                                  </div>
                                </div>

                                <div className="grid grid-cols-3 gap-2 py-2 px-3 bg-[#fafaf9] rounded-lg border border-stone-200/70 text-xs tabular-nums">
                                  <div>
                                    <span className="text-[10px] text-stone-500 block">Precio</span>
                                    <span className="font-medium text-stone-900">
                                      {formatMoney(product.priceNumeric)}
                                    </span>
                                  </div>
                                  <div>
                                    <span className="text-[10px] text-stone-500 block">Costo</span>
                                    <span className="text-stone-700">
                                      {formatMoney(product.costNumeric || 0)}
                                    </span>
                                  </div>
                                  <div>
                                    <span className="text-[10px] text-stone-500 block">Stock</span>
                                    <span
                                      className={
                                        Number(product.stock || 0) <= 5
                                          ? 'text-amber-700 font-medium'
                                          : 'text-stone-700'
                                      }
                                    >
                                      {product.stock ?? 0}
                                    </span>
                                  </div>
                                </div>

                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => openEditProduct(product)}
                                    className="flex-1 min-h-[44px] px-3 py-2 border border-stone-200 rounded-lg text-xs text-stone-700 hover:bg-[#f5f5f4] inline-flex items-center justify-center gap-1.5"
                                  >
                                    <PencilSimple size={14} />
                                    <span>Editar</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleToggleProductActive(product)}
                                    className="min-h-[44px] px-3 py-2 border border-stone-200 rounded-lg text-xs text-stone-700 hover:bg-[#f5f5f4] inline-flex items-center justify-center gap-1.5"
                                  >
                                    {isActive ? <EyeSlash size={14} /> : <Eye size={14} />}
                                    <span>{isActive ? 'Ocultar' : 'Mostrar'}</span>
                                  </button>
                                  {confirmDeleteProductId === product.id ? (
                                    <div className="flex items-center gap-1">
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteProduct(product.id)}
                                        className="min-h-[44px] px-3 py-2 text-xs bg-red-700 text-white rounded-lg"
                                      >
                                        Sí
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteProductId(null)}
                                        className="min-h-[44px] px-3 py-2 text-xs border border-stone-200 rounded-lg text-stone-600"
                                      >
                                        No
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteProductId(product.id)}
                                      className="min-w-[44px] min-h-[44px] flex items-center justify-center border border-stone-200 rounded-lg text-stone-500 hover:text-red-700 hover:bg-red-50"
                                      aria-label="Eliminar producto"
                                    >
                                      <Trash size={15} />
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {/* Tabla desktop */}
                        <div className="hidden md:block overflow-x-auto">
                          <table className="w-full text-left text-xs">
                            <thead className="bg-[#fafaf9] text-stone-500 border-b border-stone-200">
                              <tr>
                                <th className="px-5 py-3 font-medium">Producto</th>
                                <th className="px-5 py-3 font-medium">Categoría</th>
                                <th className="px-5 py-3 font-medium text-right">Precio</th>
                                <th className="px-5 py-3 font-medium text-right">Costo</th>
                                <th className="px-5 py-3 font-medium text-right">Stock</th>
                                <th className="px-5 py-3 font-medium">Estado</th>
                                <th className="px-5 py-3 font-medium text-right">Acciones</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-stone-100">
                              {filteredProducts.map((product) => {
                                const isActive = product.active !== false;
                                return (
                                  <tr key={product.id} className="hover:bg-[#fafaf9]">
                                    <td className="px-5 py-3">
                                      <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 rounded-lg bg-[#f5f5f4] border border-stone-200 overflow-hidden shrink-0">
                                          {product.image ? (
                                            <img
                                              src={product.image}
                                              alt={product.name}
                                              className="w-full h-full object-cover"
                                            />
                                          ) : null}
                                        </div>
                                        <div className="min-w-0">
                                          <p className="font-medium text-stone-900 truncate max-w-[220px]">
                                            {product.name}
                                          </p>
                                          <span className="text-[11px] font-mono text-stone-400">
                                            {product.id}
                                          </span>
                                        </div>
                                      </div>
                                    </td>
                                    <td className="px-5 py-3 text-stone-600">
                                      {product.category}
                                    </td>
                                    <td className="px-5 py-3 text-right font-medium text-stone-900 tabular-nums">
                                      {formatMoney(product.priceNumeric)}
                                    </td>
                                    <td className="px-5 py-3 text-right text-stone-500 tabular-nums">
                                      {formatMoney(product.costNumeric || 0)}
                                    </td>
                                    <td className="px-5 py-3 text-right tabular-nums">
                                      <span
                                        className={
                                          Number(product.stock || 0) <= 5
                                            ? 'text-amber-700 font-medium'
                                            : 'text-stone-700'
                                        }
                                      >
                                        {product.stock ?? 0}
                                      </span>
                                    </td>
                                    <td className="px-5 py-3">
                                      <span
                                        className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] border ${
                                          isActive
                                            ? 'bg-emerald-50 text-[#064e3b] border-emerald-200'
                                            : 'bg-stone-100 text-stone-500 border-stone-200'
                                        }`}
                                      >
                                        {isActive ? 'Activo' : 'Oculto'}
                                      </span>
                                    </td>
                                    <td className="px-5 py-3">
                                      <div className="flex items-center justify-end gap-1.5">
                                        <button
                                          type="button"
                                          onClick={() => openEditProduct(product)}
                                          className="p-2 text-stone-500 hover:text-stone-900 hover:bg-[#f5f5f4] rounded-lg"
                                          title="Editar producto"
                                          aria-label="Editar producto"
                                        >
                                          <PencilSimple size={15} />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => handleToggleProductActive(product)}
                                          className="p-2 text-stone-500 hover:text-stone-900 hover:bg-[#f5f5f4] rounded-lg"
                                          title={isActive ? 'Ocultar de la tienda' : 'Mostrar en tienda'}
                                          aria-label={isActive ? 'Ocultar de la tienda' : 'Mostrar en tienda'}
                                        >
                                          {isActive ? <EyeSlash size={15} /> : <Eye size={15} />}
                                        </button>
                                        {confirmDeleteProductId === product.id ? (
                                          <div className="flex items-center gap-1">
                                            <button
                                              type="button"
                                              onClick={() => handleDeleteProduct(product.id)}
                                              className="px-2 py-1 text-[11px] bg-red-700 text-white rounded-md"
                                            >
                                              Confirmar
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => setConfirmDeleteProductId(null)}
                                              className="px-2 py-1 text-[11px] border border-stone-200 rounded-md text-stone-600"
                                            >
                                              No
                                            </button>
                                          </div>
                                        ) : (
                                          <button
                                            type="button"
                                            onClick={() => setConfirmDeleteProductId(product.id)}
                                            className="p-2 text-stone-500 hover:text-red-700 hover:bg-red-50 rounded-lg"
                                            title="Eliminar producto"
                                            aria-label="Eliminar producto"
                                          >
                                            <Trash size={15} />
                                          </button>
                                        )}
                                      </div>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              )}

              {/* ═══════════ TAB 4: GASTOS ═══════════ */}
              {activeTab === 'expenses' && (
                <div className="space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                    <div>
                      <h2 className="font-serif text-3xl text-stone-900 font-normal">
                        Control de Gastos
                      </h2>
                      <p className="text-xs text-stone-500 mt-1">
                        Registra compras de insumos, envases, paquetería o publicidad para calcular tu ganancia neta real.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setExpenseFormError('');
                        setExpenseDrawerOpen(true);
                      }}
                      className="min-h-[44px] px-4 py-2.5 bg-[#064e3b] hover:bg-emerald-950 text-white text-xs font-medium rounded-lg inline-flex items-center gap-2 transition-colors self-start sm:self-auto"
                    >
                      <Plus size={15} weight="bold" />
                      <span>Registrar gasto</span>
                    </button>
                  </div>

                  {/* Total de Gastos */}
                  <div className="bg-white border border-stone-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <span className="text-[11px] uppercase tracking-wider text-stone-500 block">
                        Total Acumulado de Gastos
                      </span>
                      <p className="text-2xl font-semibold text-stone-900 tabular-nums mt-1">
                        {formatMoney(metrics.expensesTotal)} MXN
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-4 text-xs text-stone-600 tabular-nums">
                      {metrics.expensesByCategory.map((cat) => (
                        <div key={cat.category}>
                          <span className="text-stone-400 block text-[11px]">{cat.category}</span>
                          <span className="font-medium text-stone-900">
                            {formatMoney(cat.amount)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Tabla de Gastos */}
                  <div className="bg-white border border-stone-200 rounded-xl overflow-hidden">
                    {overview.expenses.length === 0 ? (
                      <div className="p-12 text-center space-y-2">
                        <p className="text-xs text-stone-500">
                          Aún no hay gastos registrados.
                        </p>
                        <button
                          type="button"
                          onClick={() => setExpenseDrawerOpen(true)}
                          className="text-xs text-[#064e3b] font-medium hover:underline"
                        >
                          Registrar tu primer gasto
                        </button>
                      </div>
                    ) : (
                      <>
                        {/* Vista móvil apilada */}
                        <div className="md:hidden divide-y divide-stone-100">
                          {overview.expenses.map((expense) => (
                            <div key={expense.id} className="p-4 flex items-start justify-between gap-3">
                              <div className="min-w-0 space-y-1">
                                <p className="text-xs font-medium text-stone-900">
                                  {expense.description}
                                </p>
                                <p className="text-[11px] text-stone-500 tabular-nums">
                                  {expense.expenseDate} · {expense.category}
                                </p>
                                {expense.notes && (
                                  <p className="text-[11px] text-stone-500">
                                    {expense.notes}
                                  </p>
                                )}
                              </div>
                              <div className="flex flex-col items-end gap-2 shrink-0">
                                <span className="text-xs font-semibold text-stone-900 tabular-nums">
                                  {formatMoney(expense.amount)} MXN
                                </span>
                                {confirmDeleteExpenseId === expense.id ? (
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteExpense(expense.id)}
                                      className="min-h-[36px] px-2.5 py-1 text-[11px] bg-red-700 text-white rounded-md"
                                    >
                                      Sí
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteExpenseId(null)}
                                      className="min-h-[36px] px-2.5 py-1 text-[11px] border border-stone-200 rounded-md text-stone-600"
                                    >
                                      No
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteExpenseId(expense.id)}
                                    className="min-w-[40px] min-h-[40px] flex items-center justify-center text-stone-500 hover:text-red-700 hover:bg-red-50 rounded-lg border border-stone-200"
                                    aria-label="Eliminar gasto"
                                  >
                                    <Trash size={14} />
                                  </button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>

                        {/* Tabla desktop */}
                        <div className="hidden md:block overflow-x-auto">
                          <table className="w-full text-left text-xs">
                            <thead className="bg-[#fafaf9] text-stone-500 border-b border-stone-200">
                              <tr>
                                <th className="px-6 py-3 font-medium">Fecha</th>
                                <th className="px-6 py-3 font-medium">Concepto</th>
                                <th className="px-6 py-3 font-medium">Categoría</th>
                                <th className="px-6 py-3 font-medium text-right">Monto</th>
                                <th className="px-6 py-3 font-medium text-right">Acción</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-stone-100">
                              {overview.expenses.map((expense) => (
                                <tr key={expense.id} className="hover:bg-[#fafaf9]">
                                  <td className="px-6 py-3.5 text-stone-500 tabular-nums">
                                    {expense.expenseDate}
                                  </td>
                                  <td className="px-6 py-3.5">
                                    <span className="text-stone-900 font-medium block">
                                      {expense.description}
                                    </span>
                                    {expense.notes && (
                                      <span className="text-[11px] text-stone-500">
                                        {expense.notes}
                                      </span>
                                    )}
                                  </td>
                                  <td className="px-6 py-3.5 text-stone-600">
                                    {expense.category}
                                  </td>
                                  <td className="px-6 py-3.5 text-right font-medium text-stone-900 tabular-nums">
                                    {formatMoney(expense.amount)} MXN
                                  </td>
                                  <td className="px-6 py-3.5 text-right">
                                    {confirmDeleteExpenseId === expense.id ? (
                                      <div className="inline-flex items-center gap-1">
                                        <button
                                          type="button"
                                          onClick={() => handleDeleteExpense(expense.id)}
                                          className="px-2 py-1 text-[11px] bg-red-700 text-white rounded-md"
                                        >
                                          Confirmar
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => setConfirmDeleteExpenseId(null)}
                                          className="px-2 py-1 text-[11px] border border-stone-200 rounded-md text-stone-600"
                                        >
                                          No
                                        </button>
                                      </div>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteExpenseId(expense.id)}
                                        className="p-2 text-stone-500 hover:text-red-700 hover:bg-red-50 rounded-lg"
                                        title="Eliminar gasto"
                                        aria-label="Eliminar gasto"
                                      >
                                        <Trash size={15} />
                                      </button>
                                    )}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </main>

      {/* ─── Barra de Navegación Inferior Móvil ─── */}
      <nav
        aria-label="Navegación rápida móvil"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-stone-200 pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`min-h-[56px] px-2 py-2 flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                  active ? 'text-[#064e3b]' : 'text-stone-500'
                }`}
              >
                <Icon size={18} weight={active ? 'fill' : 'regular'} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* ═══════════ DRAWER: DETALLE DE PEDIDO ═══════════ */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-stretch justify-end">
          <div
            className="fixed inset-0 bg-black/30"
            onClick={() => setSelectedOrder(null)}
          />
          <div className="relative z-10 w-full sm:max-w-md bg-white h-[92dvh] sm:h-full rounded-t-2xl sm:rounded-none border-t sm:border-t-0 sm:border-l border-stone-200 flex flex-col">
            <div className="px-6 py-4 sm:py-5 border-b border-stone-200 flex items-center justify-between">
              <div>
                <span className="text-[11px] font-mono text-stone-500">
                  {selectedOrder.id}
                </span>
                <h3 className="font-serif text-xl text-stone-900">
                  Detalle de Pedido
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center text-stone-500 hover:bg-[#f5f5f4] rounded-lg"
                aria-label="Cerrar detalle"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] space-y-6 text-xs">
              <div className="space-y-1">
                <span className="text-[11px] uppercase tracking-wider text-stone-500 block">
                  Estado actual
                </span>
                <select
                  value={selectedOrder.status}
                  onChange={(e) =>
                    handleOrderStatusChange(selectedOrder.id, e.target.value)
                  }
                  className="w-full px-3 py-2 border border-stone-200 rounded-lg bg-[#fafaf9] focus:outline-none focus:border-[#064e3b]"
                >
                  {ORDER_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {ORDER_STATUS_LABELS[st] || st}
                    </option>
                  ))}
                </select>
              </div>

              <div className="p-4 bg-[#fafaf9] border border-stone-200 rounded-xl space-y-1.5">
                <span className="text-[11px] uppercase tracking-wider text-stone-500 block">
                  Cliente y Dirección
                </span>
                <p className="font-medium text-stone-900">
                  {selectedOrder.customer?.firstName} {selectedOrder.customer?.lastName}
                </p>
                <p className="text-stone-600">{selectedOrder.customer?.email}</p>
                <p className="text-stone-600">Tel: {selectedOrder.customer?.phone}</p>
                <p className="text-stone-700 pt-1">
                  {selectedOrder.customer?.street} #{selectedOrder.customer?.extNumber}
                  {selectedOrder.customer?.intNumber
                    ? ` Int. ${selectedOrder.customer.intNumber}`
                    : ''}
                  <br />
                  {selectedOrder.customer?.colonia}, CP {selectedOrder.customer?.postalCode}
                  <br />
                  {selectedOrder.customer?.city}, {selectedOrder.customer?.state}
                </p>
                {selectedOrder.customer?.references && (
                  <p className="text-stone-500 pt-1">
                    Ref: {selectedOrder.customer.references}
                  </p>
                )}
              </div>

              <div>
                <span className="text-[11px] uppercase tracking-wider text-stone-500 block mb-2">
                  Productos
                </span>
                <div className="divide-y divide-stone-100 border border-stone-200 rounded-xl">
                  {(selectedOrder.items || []).map((item, idx) => (
                    <div
                      key={`${item.id}-${idx}`}
                      className="px-4 py-3 flex items-center justify-between"
                    >
                      <div>
                        <p className="font-medium text-stone-900">{item.name}</p>
                        <span className="text-stone-500 tabular-nums">
                          {item.quantity} × {formatMoney(item.price)}
                        </span>
                      </div>
                      <span className="font-medium text-stone-900 tabular-nums">
                        {formatMoney(item.price * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-4 border-t border-stone-200 space-y-1.5 tabular-nums">
                <div className="flex justify-between text-stone-600">
                  <span>Subtotal</span>
                  <span>{formatMoney(selectedOrder.subtotal)}</span>
                </div>
                {selectedOrder.discount > 0 && (
                  <div className="flex justify-between text-[#064e3b]">
                    <span>Descuento</span>
                    <span>-{formatMoney(selectedOrder.discount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-stone-600">
                  <span>Envío ({selectedOrder.shippingMethod})</span>
                  <span>{formatMoney(selectedOrder.shippingCost)}</span>
                </div>
                <div className="flex justify-between text-sm font-semibold text-stone-900 pt-2 border-t border-stone-200">
                  <span>Total</span>
                  <span>{formatMoney(selectedOrder.total)} MXN</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ═══════════ DRAWER: CREAR / EDITAR PRODUCTO (CMS) ═══════════ */}
      {productDrawerOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-stretch justify-end">
          <div
            className="fixed inset-0 bg-black/30"
            onClick={() => setProductDrawerOpen(false)}
          />
          <div className="relative z-10 w-full sm:max-w-lg bg-white h-[92dvh] sm:h-full rounded-t-2xl sm:rounded-none border-t sm:border-t-0 sm:border-l border-stone-200 flex flex-col">
            <div className="px-6 py-4 sm:py-5 border-b border-stone-200 flex items-center justify-between">
              <h3 className="font-serif text-xl text-stone-900">
                {editingProductId ? 'Editar Producto' : 'Nuevo Producto'}
              </h3>
              <button
                type="button"
                onClick={() => setProductDrawerOpen(false)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center text-stone-500 hover:bg-[#f5f5f4] rounded-lg"
                aria-label="Cerrar formulario"
              >
                <X size={18} />
              </button>
            </div>

            <form
              onSubmit={handleSaveProduct}
              className="flex-1 overflow-y-auto p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] space-y-4 text-xs"
            >
              {productFormError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-700">
                  {productFormError}
                </div>
              )}

              <div>
                <label className="block font-medium text-stone-700 mb-1">
                  Nombre del producto *
                </label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={productForm.name}
                  onChange={(e) =>
                    setProductForm((prev) => ({ ...prev, name: e.target.value }))
                  }
                  placeholder="Ej. Jabón Artesanal de Lavanda y Karité"
                  className="w-full px-3 py-2.5 bg-[#fafaf9] border border-stone-200 rounded-lg focus:bg-white focus:outline-none focus:border-[#064e3b]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-stone-700 mb-1">
                    Categoría *
                  </label>
                  <select
                    value={productForm.category}
                    onChange={(e) =>
                      setProductForm((prev) => ({ ...prev, category: e.target.value }))
                    }
                    className="w-full px-3 py-2.5 bg-[#fafaf9] border border-stone-200 rounded-lg focus:bg-white focus:outline-none focus:border-[#064e3b]"
                  >
                    {PRODUCT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-stone-700 mb-1">
                    Etiqueta (opcional)
                  </label>
                  <input
                    type="text"
                    maxLength={40}
                    value={productForm.badge}
                    onChange={(e) =>
                      setProductForm((prev) => ({ ...prev, badge: e.target.value }))
                    }
                    placeholder="Ej. Nuevo, Favorito"
                    className="w-full px-3 py-2.5 bg-[#fafaf9] border border-stone-200 rounded-lg focus:bg-white focus:outline-none focus:border-[#064e3b]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-medium text-stone-700 mb-1">
                    Precio venta (MXN) *
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    step="1"
                    value={productForm.priceNumeric}
                    onChange={(e) =>
                      setProductForm((prev) => ({
                        ...prev,
                        priceNumeric: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2.5 bg-[#fafaf9] border border-stone-200 rounded-lg tabular-nums focus:bg-white focus:outline-none focus:border-[#064e3b]"
                  />
                </div>

                <div>
                  <label className="block font-medium text-stone-700 mb-1">
                    Costo unitario (MXN)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={productForm.costNumeric}
                    onChange={(e) =>
                      setProductForm((prev) => ({
                        ...prev,
                        costNumeric: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2.5 bg-[#fafaf9] border border-stone-200 rounded-lg tabular-nums focus:bg-white focus:outline-none focus:border-[#064e3b]"
                  />
                </div>

                <div>
                  <label className="block font-medium text-stone-700 mb-1">
                    Stock *
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="1"
                    value={productForm.stock}
                    onChange={(e) =>
                      setProductForm((prev) => ({ ...prev, stock: e.target.value }))
                    }
                    className="w-full px-3 py-2.5 bg-[#fafaf9] border border-stone-200 rounded-lg tabular-nums focus:bg-white focus:outline-none focus:border-[#064e3b]"
                  />
                </div>
              </div>

              <div className="px-3 py-2 bg-[#f5f5f4] rounded-lg flex items-center justify-between text-[11px] text-stone-600 tabular-nums">
                <span>Margen bruto estimado por unidad</span>
                <span className="font-medium text-stone-900">
                  {formatMoney(liveMarginValue)} ({liveMarginPct}%)
                </span>
              </div>

              <div>
                <label className="block font-medium text-stone-700 mb-1">
                  Imagen de la botica o URL HTTPS
                </label>
                <select
                  value={
                    LOCAL_IMAGE_OPTIONS.some((opt) => opt.value === productForm.image)
                      ? productForm.image
                      : ''
                  }
                  onChange={(e) => {
                    if (e.target.value) {
                      setProductForm((prev) => ({ ...prev, image: e.target.value }));
                    }
                  }}
                  className="w-full px-3 py-2 mb-2 bg-[#fafaf9] border border-stone-200 rounded-lg focus:bg-white focus:outline-none focus:border-[#064e3b]"
                >
                  <option value="">Seleccionar imagen existente o pegar URL abajo...</option>
                  {LOCAL_IMAGE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  maxLength={512}
                  value={productForm.image}
                  onChange={(e) =>
                    setProductForm((prev) => ({ ...prev, image: e.target.value }))
                  }
                  placeholder="/products/... o https://..."
                  className="w-full px-3 py-2 bg-[#fafaf9] border border-stone-200 rounded-lg font-mono text-[11px] focus:bg-white focus:outline-none focus:border-[#064e3b]"
                />
              </div>

              <div>
                <label className="block font-medium text-stone-700 mb-1">
                  Descripción breve *
                </label>
                <textarea
                  required
                  rows={2}
                  maxLength={400}
                  value={productForm.description}
                  onChange={(e) =>
                    setProductForm((prev) => ({
                      ...prev,
                      description: e.target.value,
                    }))
                  }
                  className="w-full px-3 py-2 bg-[#fafaf9] border border-stone-200 rounded-lg focus:bg-white focus:outline-none focus:border-[#064e3b]"
                />
              </div>

              <div>
                <label className="block font-medium text-stone-700 mb-1">
                  Ingredientes principales
                </label>
                <input
                  type="text"
                  maxLength={500}
                  value={productForm.ingredients}
                  onChange={(e) =>
                    setProductForm((prev) => ({
                      ...prev,
                      ingredients: e.target.value,
                    }))
                  }
                  className="w-full px-3 py-2 bg-[#fafaf9] border border-stone-200 rounded-lg focus:bg-white focus:outline-none focus:border-[#064e3b]"
                />
              </div>

              <div>
                <label className="block font-medium text-stone-700 mb-1">
                  Ritual de uso sugerido
                </label>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={productForm.ritual}
                  onChange={(e) =>
                    setProductForm((prev) => ({ ...prev, ritual: e.target.value }))
                  }
                  className="w-full px-3 py-2 bg-[#fafaf9] border border-stone-200 rounded-lg focus:bg-white focus:outline-none focus:border-[#064e3b]"
                />
              </div>

              <label className="flex items-center gap-2.5 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={productForm.active}
                  onChange={(e) =>
                    setProductForm((prev) => ({ ...prev, active: e.target.checked }))
                  }
                  className="rounded border-stone-300 text-[#064e3b] focus:ring-[#064e3b]"
                />
                <span className="text-stone-700">Visible en la tienda pública</span>
              </label>

              <div className="pt-4 border-t border-stone-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setProductDrawerOpen(false)}
                  className="min-h-[44px] px-4 py-2 border border-stone-200 rounded-lg text-stone-600 hover:bg-[#f5f5f4]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={productSaving}
                  className="min-h-[44px] px-5 py-2 bg-[#064e3b] hover:bg-emerald-950 text-white rounded-lg font-medium inline-flex items-center gap-2 disabled:opacity-60"
                >
                  <Check size={15} weight="bold" />
                  <span>{productSaving ? 'Guardando...' : 'Guardar producto'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ═══════════ DRAWER: REGISTRAR GASTO ═══════════ */}
      {expenseDrawerOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-stretch justify-end">
          <div
            className="fixed inset-0 bg-black/30"
            onClick={() => setExpenseDrawerOpen(false)}
          />
          <div className="relative z-10 w-full sm:max-w-md bg-white h-[92dvh] sm:h-full rounded-t-2xl sm:rounded-none border-t sm:border-t-0 sm:border-l border-stone-200 flex flex-col">
            <div className="px-6 py-4 sm:py-5 border-b border-stone-200 flex items-center justify-between">
              <h3 className="font-serif text-xl text-stone-900">
                Registrar Gasto
              </h3>
              <button
                type="button"
                onClick={() => setExpenseDrawerOpen(false)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center text-stone-500 hover:bg-[#f5f5f4] rounded-lg"
                aria-label="Cerrar formulario"
              >
                <X size={18} />
              </button>
            </div>

            <form
              onSubmit={handleSaveExpense}
              className="flex-1 overflow-y-auto p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] space-y-4 text-xs"
            >
              {expenseFormError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-700">
                  {expenseFormError}
                </div>
              )}

              <div>
                <label className="block font-medium text-stone-700 mb-1">
                  Concepto del gasto *
                </label>
                <input
                  type="text"
                  required
                  maxLength={160}
                  value={expenseForm.description}
                  onChange={(e) =>
                    setExpenseForm((prev) => ({
                      ...prev,
                      description: e.target.value,
                    }))
                  }
                  placeholder="Ej. Manteca de karité orgánica 5 kg"
                  className="w-full px-3 py-2.5 bg-[#fafaf9] border border-stone-200 rounded-lg focus:bg-white focus:outline-none focus:border-[#064e3b]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-stone-700 mb-1">
                    Categoría *
                  </label>
                  <select
                    value={expenseForm.category}
                    onChange={(e) =>
                      setExpenseForm((prev) => ({
                        ...prev,
                        category: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2.5 bg-[#fafaf9] border border-stone-200 rounded-lg focus:bg-white focus:outline-none focus:border-[#064e3b]"
                  >
                    {EXPENSE_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-stone-700 mb-1">
                    Monto (MXN) *
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    step="0.01"
                    value={expenseForm.amount}
                    onChange={(e) =>
                      setExpenseForm((prev) => ({ ...prev, amount: e.target.value }))
                    }
                    className="w-full px-3 py-2.5 bg-[#fafaf9] border border-stone-200 rounded-lg tabular-nums focus:bg-white focus:outline-none focus:border-[#064e3b]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium text-stone-700 mb-1">
                  Fecha *
                </label>
                <input
                  type="date"
                  required
                  value={expenseForm.expenseDate}
                  onChange={(e) =>
                    setExpenseForm((prev) => ({
                      ...prev,
                      expenseDate: e.target.value,
                    }))
                  }
                  className="w-full px-3 py-2.5 bg-[#fafaf9] border border-stone-200 rounded-lg tabular-nums focus:bg-white focus:outline-none focus:border-[#064e3b]"
                />
              </div>

              <div>
                <label className="block font-medium text-stone-700 mb-1">
                  Notas (opcional)
                </label>
                <textarea
                  rows={2}
                  maxLength={300}
                  value={expenseForm.notes}
                  onChange={(e) =>
                    setExpenseForm((prev) => ({ ...prev, notes: e.target.value }))
                  }
                  placeholder="Proveedor, folio de factura o detalle..."
                  className="w-full px-3 py-2 bg-[#fafaf9] border border-stone-200 rounded-lg focus:bg-white focus:outline-none focus:border-[#064e3b]"
                />
              </div>

              <div className="pt-4 border-t border-stone-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setExpenseDrawerOpen(false)}
                  className="min-h-[44px] px-4 py-2 border border-stone-200 rounded-lg text-stone-600 hover:bg-[#f5f5f4]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={expenseSaving}
                  className="min-h-[44px] px-5 py-2 bg-[#064e3b] hover:bg-emerald-950 text-white rounded-lg font-medium inline-flex items-center gap-2 disabled:opacity-60"
                >
                  <Check size={15} weight="bold" />
                  <span>{expenseSaving ? 'Guardando...' : 'Guardar gasto'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
