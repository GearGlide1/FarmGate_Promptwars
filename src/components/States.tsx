import { AlertCircle, CheckCircle2, Info, RefreshCw, X } from 'lucide-react';
import type { ToastMessage } from '../app/AppContext';
import type { Language } from '../domain/types';
import { SecondaryButton } from './Buttons';

export function LoadingSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="fg-card p-4 animate-pulse"
        >
          <div className="h-4 w-1/3 rounded bg-[#DFE7DD] mb-3" />
          <div className="h-3 w-2/3 rounded bg-[#EAF5E9] mb-2" />
          <div className="h-8 w-1/4 rounded bg-[#EAF5E9]" />
        </div>
      ))}
    </div>
  );
}

interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({ title, description, actionLabel, onAction }: EmptyStateProps) {
  return (
    <div className="fg-card p-6 sm:p-8 text-center">
      <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#EAF5E9] text-[#14532D]">
        <Info className="h-6 w-6" aria-hidden="true" />
      </div>
      <h3 className="text-lg font-semibold text-[#18221B]">{title}</h3>
      <p className="mt-1.5 text-sm text-[#66736A] max-w-md mx-auto">{description}</p>
      {actionLabel && onAction && (
        <div className="mt-5">
          <SecondaryButton onClick={onAction}>{actionLabel}</SecondaryButton>
        </div>
      )}
    </div>
  );
}

interface ErrorStateProps {
  message: string;
  onRetry?: () => void;
  language: Language;
}

export function ErrorState({ message, onRetry, language }: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="rounded-[12px] border border-[#B91C1C]/40 bg-[#FEF2F2] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
    >
      <div className="flex items-start gap-2.5 text-[#B91C1C]">
        <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" aria-hidden="true" />
        <p className="text-sm font-medium text-[#18221B]">{message}</p>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-[8px] border border-[#B91C1C] bg-white text-sm font-semibold text-[#B91C1C] hover:bg-[#FEF2F2] shrink-0 cursor-pointer"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          <span>{language === 'hi' ? 'फिर से प्रयास करें' : 'Retry'}</span>
        </button>
      )}
    </div>
  );
}

export function ToastContainer({
  toasts,
  onDismiss,
}: {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}) {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-20 md:bottom-6 right-4 left-4 md:left-auto md:w-96 z-50 flex flex-col gap-2 pointer-events-none"
    >
      {toasts.map((toast) => {
        const isErr = toast.type === 'error';
        const isSuccess = toast.type === 'success';
        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-start justify-between gap-3 rounded-[12px] border px-4 py-3 shadow-md bg-white ${
              isErr
                ? 'border-[#B91C1C]'
                : isSuccess
                  ? 'border-[#15803D]'
                  : 'border-[#DFE7DD]'
            }`}
          >
            <div className="flex min-w-0 flex-1 items-start gap-2.5">
              {isErr ? (
                <AlertCircle className="h-5 w-5 text-[#B91C1C] shrink-0 mt-0.5" aria-hidden="true" />
              ) : isSuccess ? (
                <CheckCircle2 className="h-5 w-5 text-[#15803D] shrink-0 mt-0.5" aria-hidden="true" />
              ) : (
                <Info className="h-5 w-5 text-[#14532D] shrink-0 mt-0.5" aria-hidden="true" />
              )}
              <div className="min-w-0">
                <p className="text-sm font-medium text-[#18221B]">{toast.text}</p>
                {toast.action && (
                  <button
                    type="button"
                    onClick={() => {
                      toast.action?.onAction();
                      onDismiss(toast.id);
                    }}
                    className="mt-1 inline-flex min-h-[36px] items-center text-sm font-bold text-[#14532D] underline underline-offset-2"
                  >
                    {toast.action.label}
                  </button>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Close notification"
              className="text-[#66736A] hover:text-[#18221B] p-1 cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
