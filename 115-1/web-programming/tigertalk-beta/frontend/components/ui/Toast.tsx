'use client';

import { CheckCircle2, X, XCircle } from 'lucide-react';
import { IconButton } from './IconButton';

export type ToastItem = {
  id: number;
  message: string;
  severity: 'error' | 'success';
};

export function ToastViewport({
  toasts,
  onDismiss,
}: {
  toasts: ToastItem[];
  onDismiss: (id: number) => void;
}) {
  if (toasts.length === 0) return null;

  return (
    <div
      role="region"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-4 z-[60] flex flex-col items-center gap-2 px-4 sm:items-end sm:px-6"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role="alert"
          className={`pointer-events-auto flex w-full max-w-sm items-start gap-2 rounded-xl border px-3 py-2.5 text-sm shadow-lg ${
            toast.severity === 'error'
              ? 'border-danger/20 bg-surface text-danger'
              : 'border-line bg-surface text-ink'
          }`}
        >
          {toast.severity === 'error' ? (
            <XCircle size={18} className="mt-0.5 shrink-0" />
          ) : (
            <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-accent" />
          )}
          <span className="flex-1 break-words">{toast.message}</span>
          <IconButton size="sm" onClick={() => onDismiss(toast.id)}>
            <X size={14} />
          </IconButton>
        </div>
      ))}
    </div>
  );
}
