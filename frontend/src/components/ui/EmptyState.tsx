import type { ReactNode } from 'react';
import { PackageOpen } from 'lucide-react';
export interface EmptyStateProps { title: string; description?: string; action?: ReactNode }
export function EmptyState({ title, description, action }: EmptyStateProps) {
  return <div className="flex flex-col items-center gap-3 rounded-card border border-dashed border-control p-6 text-center sm:p-8">
    <PackageOpen aria-hidden="true" className="h-8 w-8 text-muted" /><h3 className="text-lg font-semibold text-ink">{title}</h3>
    {description && <p className="max-w-prose text-sm leading-6 text-muted">{description}</p>}{action}
  </div>;
}
