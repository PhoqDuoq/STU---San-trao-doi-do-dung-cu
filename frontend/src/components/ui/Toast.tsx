import { useEffect, useState, type ReactNode } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from './Button';
export type ToastType = 'success' | 'error' | 'warning' | 'info';
export interface ToastOptions { type?: ToastType; title?: ReactNode; message?: ReactNode; duration?: number }
export interface ToastItem extends ToastOptions { id: string }
const styles = { success: 'bg-success-bg text-success', error: 'bg-danger-bg text-danger', warning: 'bg-warning-bg text-warning', info: 'bg-info-bg text-info' };
const icons = { success: CheckCircle2, error: AlertCircle, warning: AlertTriangle, info: Info };
export function Toast({ item, onRemove }: { item: ToastItem; onRemove: (id: string) => void }) {
  const [paused, setPaused] = useState(false);
  const { id, type = 'info', duration = 4000 } = item;
  useEffect(() => {
    if (paused || duration <= 0) return;
    const timer = window.setTimeout(() => onRemove(id), duration);
    return () => window.clearTimeout(timer);
  }, [id, duration, paused, onRemove]);
  const Icon = icons[type];
  return <div className={cn('pointer-events-auto flex items-start gap-3 rounded-card border border-current p-4 shadow-overlay', styles[type])}
    onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocusCapture={() => setPaused(true)} onBlurCapture={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false); }}>
    <Icon aria-hidden="true" className="mt-1 h-5 w-5 shrink-0" />
    <div role="status" aria-live="polite" aria-atomic="true" className="min-w-0 flex-1 break-words">
      {item.title && <p className="text-sm font-semibold">{item.title}</p>}{item.message && <p className="mt-1 text-sm leading-6">{item.message}</p>}
    </div>
    <Button variant="ghost" size="icon" onClick={() => onRemove(id)} aria-label="Đóng thông báo"><X aria-hidden="true" className="h-4 w-4" /></Button>
  </div>;
}
