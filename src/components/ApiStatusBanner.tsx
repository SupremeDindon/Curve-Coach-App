import React from 'react';
import { AlertCircle, Loader2, RotateCcw } from 'lucide-react';

interface ApiStatusBannerProps {
  busyMessage: string | null;
  errorMessage: string | null;
  onTryAgain?: (() => void) | null;
}

export function ApiStatusBanner({
  busyMessage,
  errorMessage,
  onTryAgain,
}: ApiStatusBannerProps) {
  if (!busyMessage && !errorMessage) return null;

  if (busyMessage) {
    return (
      <div className="mx-auto max-w-6xl px-4 pt-5 sm:px-6">
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-2.5 rounded-xl border border-violet-200 bg-violet-50/70 px-4 py-3 text-sm font-medium text-violet-950"
        >
          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-violet-700" />
          <span>{busyMessage}</span>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 pt-5 sm:px-6">
      <div
        role="alert"
        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900"
      >
        <div className="flex items-center gap-2.5">
          <AlertCircle className="h-4 w-4 shrink-0 text-red-700" />
          <span>{errorMessage}</span>
        </div>
        {onTryAgain && (
          <button
            type="button"
            onClick={onTryAgain}
            className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-red-800 transition-colors hover:bg-red-100/60 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Try again
          </button>
        )}
      </div>
    </div>
  );
}
