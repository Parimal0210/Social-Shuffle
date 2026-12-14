import React, { Component, ErrorInfo, ReactNode } from 'react';
import { RefreshCw, AlertTriangle } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: ''
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected UI rendering error occurred.'
    };
  }

  public componentDidCatch(_error: Error, _errorInfo: ErrorInfo) {
    // Handled gracefully by the boundary recovery screen
  }

  private handleReload = () => {
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FDFCF4] text-[#1B1D2A] flex items-center justify-center p-6">
          <div className="max-w-md w-full card-cushion p-7 text-center">
            <div className="w-12 h-12 mx-auto mb-4 rounded-2xl bg-[#FDE4CF] flex items-center justify-center text-[#E85D1A]">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-bold text-[#1B1D2A] mb-2 font-heading">
              Something shuffled out of place
            </h1>
            <p className="text-sm text-[#4A4C5C] mb-6 leading-relaxed">
              We encountered an unexpected display issue. Reloading restores your session cleanly.
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="btn-tactile-navy inline-flex items-center justify-center gap-2 px-6 py-2.5 font-bold text-sm cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              Reload Social Shuffle
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
