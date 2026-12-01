'use client';

import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { ToastViewport, type ToastItem } from '@/components/ui/Toast';

const AUTO_DISMISS_MS = 5000;

type ToastContextValue = {
  showError: (message: string) => void;
  showSuccess: (message: string) => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const idRef = useRef(0);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const push = useCallback(
    (message: string, severity: ToastItem['severity']) => {
      const id = idRef.current++;
      setToasts((prev) => [...prev, { id, message, severity }]);
      setTimeout(() => dismiss(id), AUTO_DISMISS_MS);
    },
    [dismiss],
  );

  const showError = useCallback(
    (message: string) => push(message, 'error'),
    [push],
  );
  const showSuccess = useCallback(
    (message: string) => push(message, 'success'),
    [push],
  );

  return (
    <ToastContext.Provider value={{ showError, showSuccess }}>
      {children}
      <ToastViewport toasts={toasts} onDismiss={dismiss} />
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}

// 統一把兩種來源的錯誤轉成訊息字串，呼叫端不用重複寫 instanceof 判斷。
export function errorMessage(err: unknown, fallback: string): string {
  return err instanceof Error && err.message ? err.message : fallback;
}
