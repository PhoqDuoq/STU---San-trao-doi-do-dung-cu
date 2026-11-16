import { createContext, useCallback, useMemo, useState, type ReactNode } from 'react';
import { Toast, type ToastItem, type ToastOptions } from '@/components/ui/Toast';
type ToastMethod = (message: ReactNode, title?: ReactNode) => string;
export interface ToastContextValue {
  toast: { success: ToastMethod; error: ToastMethod; warning: ToastMethod; info: ToastMethod; custom: (options: ToastOptions) => string; remove: (id: string) => void };
  addToast: (options: ToastOptions) => string;
  removeToast: (id: string) => void;
}
export const ToastContext = createContext<ToastContextValue | null>(null);
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const removeToast = useCallback((id: string) => setToasts((items) => items.filter((item) => item.id !== id)), []);
  const addToast = useCallback((options: ToastOptions) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    setToasts((items) => [...items, { type: 'info', duration: 4000, ...options, id }]);
    return id;
  }, []);
  const value = useMemo<ToastContextValue>(() => ({ addToast, removeToast, toast: {
    success: (message, title = 'Thành công') => addToast({ type: 'success', title, message }),
    error: (message, title = 'Lỗi') => addToast({ type: 'error', title, message }),
    warning: (message, title = 'Cảnh báo') => addToast({ type: 'warning', title, message }),
    info: (message, title = 'Thông báo') => addToast({ type: 'info', title, message }),
    custom: addToast, remove: removeToast,
  } }), [addToast, removeToast]);
  return <ToastContext.Provider value={value}>{children}
    <div role="region" aria-label="Thông báo" className="pointer-events-none fixed right-4 top-4 z-toast flex max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-sm flex-col gap-3 overflow-y-auto">
      {toasts.map((item) => <Toast key={item.id} item={item} onRemove={removeToast} />)}
    </div>
  </ToastContext.Provider>;
}
