import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Ocorreu um erro inesperado na aplicação.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#0B0B0C] px-6 text-white">
          <div className="w-full max-w-lg rounded-2xl border border-white/10 bg-[#141418] p-8">
            <h2 className="font-display text-xl font-bold text-white">
              Algo precisou ser recarregado
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-zinc-400">
              Não foi possível concluir a operação no momento. Recarregue a página para tentar novamente.
            </p>
            <pre className="mt-4 max-h-40 overflow-auto rounded-lg border border-white/10 bg-black/50 p-3 font-mono text-xs text-amber-300">
              {this.state.message}
            </pre>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-semibold text-zinc-950 transition-colors hover:bg-amber-300"
            >
              Recarregar página
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
