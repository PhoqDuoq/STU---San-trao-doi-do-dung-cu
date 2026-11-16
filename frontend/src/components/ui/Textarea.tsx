import { forwardRef, type TextareaHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';
import { Field, useField, type FieldProps } from './Field';
export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement>, FieldProps {}
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea({ label, error, helperText, required, id, className, 'aria-describedby': describedBy, ...props }, ref) {
  const field = useField(id, describedBy, error, helperText);
  return <Field {...{ label, error, helperText, required }} id={field.fieldId} descriptionId={field.descriptionId}>
    <textarea {...props} ref={ref} id={field.fieldId} required={required} aria-invalid={error ? true : props['aria-invalid']} aria-describedby={field.describedBy} className={cn('control min-h-28 resize-y', className)} />
  </Field>;
});
