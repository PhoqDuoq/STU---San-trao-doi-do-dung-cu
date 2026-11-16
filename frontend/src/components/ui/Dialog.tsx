import * as Primitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { forwardRef, type ComponentPropsWithoutRef, type ElementRef, type ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { Button } from './Button';

export const Dialog = Primitive.Root;
export const DialogTrigger = Primitive.Trigger;
export const DialogClose = Primitive.Close;
export interface DialogContentProps extends Omit<ComponentPropsWithoutRef<typeof Primitive.Content>, 'title'> {
  title: string; description?: ReactNode; variant?: 'dialog' | 'drawer';
}
export const DialogContent = forwardRef<ElementRef<typeof Primitive.Content>, DialogContentProps>(function DialogContent({ title, description, variant = 'dialog', className, children, ...props }, ref) {
  return <Primitive.Portal>
    <Primitive.Overlay className="fixed inset-0 z-scrim bg-ink/[.48]" />
    <Primitive.Content {...props} {...(description ? {} : { 'aria-describedby': undefined })} ref={ref}
      className={cn('fixed z-dialog overflow-y-auto border border-line bg-surface p-6 text-ink shadow-overlay',
        variant === 'dialog' ? 'left-1/2 top-1/2 max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-dialog' : 'inset-y-0 right-0 w-[min(24rem,calc(100%-1rem))] pb-[max(1.5rem,env(safe-area-inset-bottom))]', className)}>
      <div className="mb-6 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <Primitive.Title className="text-xl font-semibold leading-7">{title}</Primitive.Title>
          {description && <Primitive.Description className="mt-2 text-sm leading-6 text-muted">{description}</Primitive.Description>}
        </div>
        <Primitive.Close asChild><Button variant="ghost" size="icon" aria-label="Đóng"><X aria-hidden="true" className="h-5 w-5" /></Button></Primitive.Close>
      </div>
      {children}
    </Primitive.Content>
  </Primitive.Portal>;
});
