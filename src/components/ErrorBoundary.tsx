import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Application error:', error, info);
  }

  handleReload = (): void => {
    window.location.reload();
  };

  render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex min-h-screen w-full items-center justify-center bg-[#F1F4F7] p-6 text-[#141210]">
        <div className="w-full max-w-md border border-[#D6E0E6] bg-white p-8 shadow-sm">
          <h1 className="font-serif text-2xl font-semibold">Something went wrong</h1>
          <p className="mt-2 text-sm leading-relaxed text-[#425B64]">
            Please refresh the page to continue. If the problem repeats, check your internet
            connection and try again.
          </p>
          <button
            type="button"
            onClick={this.handleReload}
            className="mt-6 inline-flex min-h-[40px] items-center bg-[#141210] px-5 text-xs font-medium tracking-wider uppercase text-[#FAF9F6] hover:bg-[#2E2924] cursor-pointer"
          >
            Reload Page
          </button>
        </div>
      </div>
    );
  }
}
