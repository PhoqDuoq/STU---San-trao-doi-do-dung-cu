import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
const sizes = { sm: 'h-4 w-4', md: 'h-6 w-6', lg: 'h-10 w-10', xl: 'h-14 w-14' };
export function Spinner({ size = 'md', className, text }: { size?: keyof typeof sizes; className?: string; text?: string }) {
  return <div role="status" className="flex flex-col items-center justify-center gap-2 p-2">
    <Loader2 aria-hidden="true" className={cn('text-primary motion-safe:animate-spin', sizes[size], className)} />
    <span className={text ? 'text-sm text-muted' : 'sr-only'}>{text || 'Đang tải...'}</span>
  </div>;
}
