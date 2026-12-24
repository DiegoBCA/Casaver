import { Component } from 'react';
import { ShieldWarning, ArrowClockwise } from '@phosphor-icons/react';

/**
 * ErrorBoundary global para evitar pantallas en blanco o fugas de trazas de error.
 */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch() {
    // Registro intencionalmente mínimo en cliente para evitar filtrar datos sensibles
  }

  handleReset = () => {
    this.setState({ hasError: false });
    if (typeof window !== 'undefined') {
      window.location.assign('/');
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#fafaf9] flex items-center justify-center px-6 py-20">
          <div className="max-w-md w-full bg-white rounded-2xl border border-stone-200 p-8 text-center shadow-sm">
            <div className="w-14 h-14 rounded-full bg-amber-50 text-amber-700 flex items-center justify-center mx-auto mb-4">
              <ShieldWarning size={30} weight="light" />
            </div>
            <h1 className="font-serif text-2xl text-[var(--color-natura)] font-light mb-2">
              Algo interrumpió tu ritual
            </h1>
            <p className="font-sans text-xs text-stone-500 leading-relaxed mb-6">
              Ocurrió un error inesperado al mostrar esta sección. Tus datos permanecen seguros. Puedes regresar al inicio para continuar explorando Casa Verum.
            </p>
            <button
              type="button"
              onClick={this.handleReset}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-[var(--color-natura)] text-white font-sans text-xs uppercase tracking-widest rounded-lg hover:bg-emerald-950 transition-colors"
            >
              <ArrowClockwise size={15} />
              <span>Volver al inicio</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
