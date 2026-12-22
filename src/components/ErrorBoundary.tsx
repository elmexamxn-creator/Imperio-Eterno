import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = { hasError: false, message: '' };

  public static getDerivedStateFromError(error: Error): State {
    let readable = error.message || 'Ha ocurrido un error inesperado.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string; operationType?: string; path?: string };
      if (parsed.error) {
        readable = `${parsed.error}${parsed.path ? ` (${parsed.operationType} en ${parsed.path})` : ''}`;
      }
    } catch {
      // Mensaje de texto plano
    }
    return { hasError: true, message: readable };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('ErrorBoundary capturó error:', error, info);
  }

  public render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen w-full bg-[#0B1018] text-[#E6EBF2] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-[#131A26] border border-[#2A3648] rounded-xl p-8 space-y-5">
            <div className="flex items-center gap-3 text-[#E06C6C]">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h1 className="font-display text-xl text-[#F2F5FA]">Se interrumpió la sesión</h1>
            </div>
            <p className="text-sm text-[#A5B2C6] leading-relaxed break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#D4A14B] text-[#0B1018] text-sm font-semibold hover:bg-[#E2B463] transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              Recargar mapa
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
