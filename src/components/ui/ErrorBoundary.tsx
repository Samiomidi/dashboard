import { Component, type ErrorInfo, type ReactNode } from "react";

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = {
    hasError: false,
    message: "",
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || "خطای پیش‌بینی‌نشده‌ای رخ داده است.",
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Application error boundary:", error, errorInfo);
  }

  handleRetry = () => {
    this.setState({ hasError: false, message: "" });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-slate-100 p-4 dark:bg-[#07111f]">
          <div className="w-full max-w-lg rounded-xl border border-rose-200 bg-white p-6 text-right shadow-xl shadow-slate-200/60 dark:border-rose-500/30 dark:bg-[#0b1626] dark:shadow-black/30">
            <div className="mb-3 text-lg font-black text-rose-600 dark:text-rose-300">
              اجرای برنامه متوقف شد
            </div>
            <p className="text-sm leading-7 text-slate-600 dark:text-slate-300">
              {this.state.message}
            </p>
            <button
              className="mt-5 h-11 rounded-lg bg-emerald-600 px-4 text-sm font-black text-white dark:bg-emerald-500 dark:text-emerald-950"
              onClick={this.handleRetry}
              type="button"
            >
              بارگذاری دوباره
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
