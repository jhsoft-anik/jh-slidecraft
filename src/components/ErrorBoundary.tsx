import { Component, type ErrorInfo, type ReactNode } from 'react';
import { LogoMark } from '@/components/brand/LogoMark';
import { AmbientBackdrop } from '@/components/layout/AmbientBackdrop';

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('JH SlideCraft stopped unexpectedly.', error, info);
  }

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <div className="relative min-h-dvh">
        <AmbientBackdrop />
        <div className="relative z-10 flex min-h-dvh flex-col items-center justify-center px-6 text-center">
          <LogoMark size={64} />
          <h1 className="mt-5 text-2xl font-semibold tracking-[-0.04em] text-ink">
            The studio slipped.
          </h1>
          <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted">
            Something unexpected happened. Your saved keys and settings are still on this device.
          </p>
          <p className="mt-1 max-w-sm font-bengali text-sm leading-relaxed text-muted">
            অপ্রত্যাশিত কিছু হয়েছে। আপনার সংরক্ষিত কী ও সেটিংস এই ডিভাইসেই আছে।
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-6 inline-flex h-12 items-center justify-center rounded-full bg-ink px-6 text-sm font-semibold text-white"
          >
            Reload the studio
          </button>
        </div>
      </div>
    );
  }
}
