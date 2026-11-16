import type { HTMLAttributes, TableHTMLAttributes, ThHTMLAttributes, TdHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';
export interface TableProps extends TableHTMLAttributes<HTMLTableElement> { caption: string }
export function Table({ caption, className, children, ...props }: TableProps) {
  return <div role="region" aria-label={caption} tabIndex={0} className="max-w-full overflow-x-auto rounded-card border border-line">
    <table {...props} className={cn('w-full text-left text-sm', className)}><caption className="p-4 text-left font-semibold text-ink">{caption}</caption>{children}</table>
  </div>;
}
export function TableHeader(props: HTMLAttributes<HTMLTableSectionElement>) { return <thead {...props} />; }
export function TableBody(props: HTMLAttributes<HTMLTableSectionElement>) { return <tbody {...props} />; }
export function TableRow({ className, ...props }: HTMLAttributes<HTMLTableRowElement>) { return <tr {...props} className={cn('border-t border-line', className)} />; }
export function TableHead({ className, scope = 'col', ...props }: ThHTMLAttributes<HTMLTableCellElement>) { return <th {...props} scope={scope} className={cn('bg-canvas px-4 py-3 font-semibold text-ink', className)} />; }
export function TableCell({ className, ...props }: TdHTMLAttributes<HTMLTableCellElement>) { return <td {...props} className={cn('px-4 py-3 text-muted', className)} />; }
