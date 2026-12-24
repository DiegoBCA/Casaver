/**
 * Controlador encapsulado de scroll suave (Lenis) para evitar contaminación del objeto global `window`.
 */

let lenisInstance = null;

export function setLenisInstance(instance) {
  lenisInstance = instance;
}

export function clearLenisInstance() {
  lenisInstance = null;
}

export function scrollToElement(el, { offset = -80 } = {}) {
  if (!el) return;
  if (lenisInstance && typeof lenisInstance.scrollTo === 'function') {
    lenisInstance.scrollTo(el, { offset });
    return;
  }
  if (typeof window !== 'undefined') {
    const top = el.getBoundingClientRect().top + window.scrollY + offset;
    window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  }
}

export function scrollToTop({ immediate = false } = {}) {
  if (lenisInstance && typeof lenisInstance.scrollTo === 'function') {
    lenisInstance.scrollTo(0, { immediate });
    return;
  }
  if (typeof window !== 'undefined') {
    window.scrollTo({
      top: 0,
      behavior: immediate ? 'auto' : 'smooth',
    });
  }
}
