import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

const variants = {
  primary: 'bg-[rgb(var(--button-primary-bg))] text-surface hover:bg-[rgb(var(--button-primary-hover))]',
  secondary: 'bg-disabled text-ink hover:bg-line',
  outline: 'border border-control bg-surface text-ink hover:bg-canvas',
  destructive: 'bg-danger text-surface hover:bg-danger/90',
  ghost: 'text-muted hover:bg-canvas hover:text-ink',
  accent: 'bg-[rgb(var(--button-accent-bg))] text-surface hover:bg-[rgb(var(--button-accent-hover))]',
};
const sizes = { sm: 'min-h-11 px-3 text-sm gap-2', md: 'min-h-11 px-4 text-sm gap-2', lg: 'min-h-12 px-6 text-base gap-3', icon: 'h-11 w-11 p-0' };
export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: keyof typeof variants; size?: keyof typeof sizes;
  isLoading?: boolean; leftIcon?: ReactNode; rightIcon?: ReactNode;
}
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button({
  className, variant = 'primary', size = 'md', isLoading = false, disabled, children, type = 'button', leftIcon, rightIcon, ...props
}, ref) {
  return <button {...props} ref={ref} type={type} disabled={disabled || isLoading} aria-busy={isLoading || undefined}
    className={cn('inline-flex shrink-0 items-center justify-center rounded-control font-medium motion-safe:transition-colors duration-feedback disabled:cursor-not-allowed disabled:bg-disabled disabled:text-muted', variants[variant], sizes[size], className)}>
    {isLoading ? <><Loader2 aria-hidden="true" className="h-4 w-4 motion-safe:animate-spin" /><span className={size === 'icon' ? 'sr-only' : undefined}>Đang xử lý...</span></> : <>
      {leftIcon && <span aria-hidden="true" className="shrink-0">{leftIcon}</span>}{children}{rightIcon && <span aria-hidden="true" className="shrink-0">{rightIcon}</span>}
    </>}
  </button>;
});
