import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';
export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) { return <div {...props} className={cn('rounded-card border border-line bg-surface text-ink', className)} />; }
export function CardHeader({ className, ...props }: HTMLAttributes<HTMLDivElement>) { return <div {...props} className={cn('flex flex-col space-y-2 border-b border-line p-6', className)} />; }
export function CardTitle({ className, ...props }: HTMLAttributes<HTMLHeadingElement>) { return <h3 {...props} className={cn('text-xl font-semibold leading-7 text-ink', className)} />; }
export function CardDescription({ className, ...props }: HTMLAttributes<HTMLParagraphElement>) { return <p {...props} className={cn('text-sm leading-6 text-muted', className)} />; }
export function CardContent({ className, ...props }: HTMLAttributes<HTMLDivElement>) { return <div {...props} className={cn('p-6', className)} />; }
export function CardFooter({ className, ...props }: HTMLAttributes<HTMLDivElement>) { return <div {...props} className={cn('flex items-center border-t border-line p-6', className)} />; }
