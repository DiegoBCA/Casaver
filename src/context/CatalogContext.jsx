import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { CATEGORIES, products as defaultProducts } from '../data/products';

const CatalogContext = createContext();
const DEV_PRODUCTS_STORAGE_KEY = 'casaver_dev_products';

function normalizeProductList(list) {
  if (!Array.isArray(list)) return [];
  return list.map((item) => ({
    ...item,
    title: item.title || item.name,
    priceNumeric: Number(item.priceNumeric || 0),
    price: item.price || `$${Number(item.priceNumeric || 0).toLocaleString('es-MX')} MXN`,
    costNumeric: Number(item.costNumeric || 0),
    stock: Number(item.stock ?? 0),
    active: item.active !== false,
  }));
}

function loadInitialCatalog() {
  if (import.meta.env.DEV && typeof localStorage !== 'undefined') {
    try {
      const saved = localStorage.getItem(DEV_PRODUCTS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return normalizeProductList(parsed);
        }
      }
    } catch {
      // ignore invalid local dev cache
    }
  }
  return normalizeProductList(defaultProducts);
}

export function CatalogProvider({ children }) {
  const [allProducts, setAllProducts] = useState(loadInitialCatalog);
  const [isLoading, setIsLoading] = useState(false);

  const refreshCatalog = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await fetch('/api/products', {
        method: 'GET',
        headers: { Accept: 'application/json' },
      });
      if (response.ok) {
        const data = await response.json().catch(() => null);
        if (data && Array.isArray(data.products)) {
          setAllProducts(normalizeProductList(data.products));
          return true;
        }
      }
    } catch {
      // Mantener catálogo actual si el endpoint no está disponible
    } finally {
      setIsLoading(false);
    }
    return false;
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/products', {
      method: 'GET',
      headers: { Accept: 'application/json' },
    })
      .then((res) => (res.ok ? res.json().catch(() => null) : null))
      .then((data) => {
        if (!cancelled && data && Array.isArray(data.products)) {
          setAllProducts(normalizeProductList(data.products));
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, []);

  const applyLocalCatalogSnapshot = useCallback((nextList) => {
    const normalized = normalizeProductList(nextList);
    setAllProducts(normalized);
  }, []);

  const activeProducts = useMemo(
    () => allProducts.filter((item) => item.active !== false),
    [allProducts]
  );

  const productMap = useMemo(
    () => new Map(activeProducts.map((item) => [item.id, item])),
    [activeProducts]
  );

  return (
    <CatalogContext.Provider
      value={{
        products: activeProducts,
        allProducts,
        categories: CATEGORIES,
        productMap,
        isLoading,
        refreshCatalog,
        applyLocalCatalogSnapshot,
      }}
    >
      {children}
    </CatalogContext.Provider>
  );
}

export const useCatalog = () => useContext(CatalogContext);
