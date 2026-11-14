import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
    };
    this.handleRecover = this.handleRecover.bind(this);
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error && error.message ? String(error.message) : 'Unexpected render error',
    };
  }

  componentDidUpdate(prevProps) {
    if (this.props.resetKey !== prevProps.resetKey && this.state.hasError) {
      this.setState({ hasError: false, errorMessage: '' });
    }
  }

  componentDidCatch(error, info) {
    if (typeof this.props.onError === 'function') {
      this.props.onError(error, info);
    }
  }

  handleRecover() {
    this.setState({ hasError: false, errorMessage: '' });
    if (typeof this.props.onRecover === 'function') {
      this.props.onRecover();
    }
  }

  render() {
    if (this.state.hasError) {
      const title = this.props.title || 'This section encountered an unexpected error';
      const hint =
        this.props.hint ||
        'Your navigation and saved data are safe. Click below to recover this view.';
      const recoverLabel = this.props.recoverLabel || 'Reload View';

      return (
        <div
          role="alert"
          className="rounded-2xl border border-[#FECACA] bg-white p-6 text-[#172033] shadow-xs"
        >
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FEE2E2]/80 text-[#E05252]">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-base font-bold text-[#172033]">{title}</h2>
              <p className="mt-1 text-sm text-[#64748B]">{hint}</p>
              {this.state.errorMessage ? (
                <p className="mt-2 rounded-xl bg-[#F7F9F7] px-3 py-2 font-mono text-xs text-[#E05252]">
                  {this.state.errorMessage}
                </p>
              ) : null}
              <button
                type="button"
                onClick={this.handleRecover}
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#087F5B] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#064E3B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087F5B]"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>{recoverLabel}</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
