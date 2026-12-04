import React, { Component, ErrorInfo, ReactNode } from 'react';
import { SFMusicNote } from './AppleIcons';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('[ErrorBoundary] Uncaught application error:', error, errorInfo);
  }

  private handleReload = () => {
    this.setState({ hasError: false, error: null });
    window.location.reload();
  };

  private handleReset = () => {
    try {
      localStorage.clear();
      sessionStorage.clear();
    } catch {}
    this.setState({ hasError: false, error: null });
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 z-[9999] bg-black text-white flex flex-col items-center justify-center p-6 text-center select-none font-sans">
          <div className="w-16 h-16 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center mb-5 shadow-2xl">
            <SFMusicNote size={32} fill="#FFFFFF" />
          </div>

          <h2 className="text-xl font-bold tracking-tight text-white mb-2">
            Terjadi Kendala Tampilan
          </h2>

          <p className="text-xs text-neutral-400 max-w-xs mb-4 leading-relaxed">
            Aplikasi mendeteksi kendala pada antarmuka. Anda dapat memuat ulang aplikasi atau menyetel ulang sesi.
          </p>

          {this.state.error?.message && (
            <div className="bg-white/5 border border-white/10 rounded-xl px-3 py-2 mb-5 max-w-xs w-full text-left overflow-hidden text-[11px] text-neutral-400 font-mono">
              <span className="text-red-400 font-semibold block truncate">{this.state.error.message}</span>
            </div>
          )}

          <div className="flex flex-col gap-3 w-full max-w-xs">
            <button
              onClick={this.handleReload}
              className="w-full py-3 px-4 rounded-xl bg-white text-black font-semibold text-xs active:scale-95 transition-all shadow-md"
            >
              Muat Ulang Aplikasi
            </button>
            <button
              onClick={this.handleReset}
              className="w-full py-2.5 px-4 rounded-xl bg-white/10 border border-white/10 text-white/80 font-medium text-xs active:scale-95 transition-all hover:bg-white/15"
            >
              Setel Ulang Sesi
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
