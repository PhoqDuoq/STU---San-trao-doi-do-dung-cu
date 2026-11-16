import { forwardRef, type ElementRef } from 'react';
import { Dialog, DialogClose, DialogContent, DialogTrigger, type DialogContentProps } from './Dialog';
export const Drawer = Dialog;
export const DrawerTrigger = DialogTrigger;
export const DrawerClose = DialogClose;
export const DrawerContent = forwardRef<ElementRef<typeof DialogContent>, Omit<DialogContentProps, 'variant'>>(function DrawerContent(props, ref) {
  return <DialogContent {...props} ref={ref} variant="drawer" />;
});
