import * as Primitive from '@radix-ui/react-tabs';
import { forwardRef, type ComponentPropsWithoutRef, type ElementRef } from 'react';
import { cn } from '@/lib/utils';
export const Tabs = Primitive.Root;
export const TabsList = forwardRef<ElementRef<typeof Primitive.List>, ComponentPropsWithoutRef<typeof Primitive.List>>(function TabsList({ className, ...props }, ref) {
  return <Primitive.List {...props} ref={ref} className={cn('flex max-w-full flex-wrap gap-2 border-b border-line', className)} />;
});
export const TabsTrigger = forwardRef<ElementRef<typeof Primitive.Trigger>, ComponentPropsWithoutRef<typeof Primitive.Trigger>>(function TabsTrigger({ className, ...props }, ref) {
  return <Primitive.Trigger {...props} ref={ref} className={cn('min-h-11 border-b-2 border-transparent px-3 py-2 text-sm font-medium text-muted data-[state=active]:border-primary data-[state=active]:text-primary disabled:cursor-not-allowed disabled:text-muted disabled:opacity-60', className)} />;
});
export const TabsContent = forwardRef<ElementRef<typeof Primitive.Content>, ComponentPropsWithoutRef<typeof Primitive.Content>>(function TabsContent({ className, ...props }, ref) {
  return <Primitive.Content {...props} ref={ref} className={cn('py-6', className)} />;
});
