import React, { ErrorInfo, ReactNode } from "react";

interface Props {
  children?: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      error: null
    };
  }

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Uncaught error:", error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }
      return (
        <div className="p-6 max-w-lg mx-auto my-12 bg-white border-2 border-red-500 rounded-2xl shadow-xl text-neutral-800 font-sans">
          <div className="flex items-center gap-3 text-red-600 mb-4 animate-pulse">
            <span className="text-2xl font-bold">⚠️</span>
            <h2 className="text-lg font-black uppercase tracking-tight">Ocorreu um erro inesperado</h2>
          </div>
          <p className="text-xs text-neutral-600 mb-4 leading-relaxed">
            O aplicativo encontrou uma anormalidade ao renderizar esta tela. 
          </p>
          <div className="bg-neutral-50 border border-neutral-200 p-3 rounded-xl mb-4 overflow-x-auto">
            <p className="text-[10px] font-mono text-red-700 whitespace-pre-wrap break-all">
              {this.state.error?.toString() || "The string did not match the expected pattern."}
            </p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => {
                this.setState({ hasError: false, error: null });
                window.location.hash = "";
              }}
              className="flex-1 py-2 border border-neutral-300 hover:border-neutral-400 text-neutral-700 text-[10px] font-bold uppercase rounded-xl transition-all cursor-pointer bg-white"
            >
              Tentar Restaurar
            </button>
            <button
              onClick={() => window.location.reload()}
              className="flex-1 py-2 bg-neutral-900 hover:bg-black text-white text-[10px] font-bold uppercase rounded-xl transition-all cursor-pointer"
            >
              Recarregar Sistema
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
