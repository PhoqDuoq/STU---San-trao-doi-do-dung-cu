import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';
export function Skeleton({ className, ...props }: HTMLAttributes<HTMLDivElement>) { return <div {...props} aria-hidden="true" className={cn('rounded-control bg-disabled motion-safe:animate-pulse', className)} />; }
