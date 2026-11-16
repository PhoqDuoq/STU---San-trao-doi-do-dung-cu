import { forwardRef, type SelectHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';
import { Field, useField, type FieldProps } from './Field';
export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement>, FieldProps {}
export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select({ label, error, helperText, required, id, className, 'aria-describedby': describedBy, children, ...props }, ref) {
  const field = useField(id, describedBy, error, helperText);
  return <Field {...{ label, error, helperText, required }} id={field.fieldId} descriptionId={field.descriptionId}>
    <select {...props} ref={ref} id={field.fieldId} required={required} aria-invalid={error ? true : props['aria-invalid']} aria-describedby={field.describedBy} className={cn('control', className)}>{children}</select>
  </Field>;
});
