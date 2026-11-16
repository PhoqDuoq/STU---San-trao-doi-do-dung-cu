import { cloneElement, forwardRef, isValidElement, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { Field, useField, type FieldProps } from './Field';
export interface InputProps extends InputHTMLAttributes<HTMLInputElement>, FieldProps { leftIcon?: ReactNode; rightIcon?: ReactNode }
export const Input = forwardRef<HTMLInputElement, InputProps>(function Input({ className, type = 'text', label, error, helperText, leftIcon, rightIcon, required, id, 'aria-describedby': describedBy, ...props }, ref) {
  const field = useField(id, describedBy, error, helperText);
  // Preserve legacy password-button slots while making them keyboard accessible.
  const trailing = isValidElement<ButtonHTMLAttributes<HTMLButtonElement>>(rightIcon) && rightIcon.type === 'button'
    ? cloneElement(rightIcon, { tabIndex: 0, 'aria-label': rightIcon.props['aria-label'] || (type === 'password' ? 'Hiện mật khẩu' : props.name?.toLowerCase().includes('password') ? 'Ẩn mật khẩu' : 'Tùy chọn trường nhập'), className: cn(rightIcon.props.className, 'inline-flex h-11 w-11 items-center justify-center rounded-control text-muted focus-visible:!outline focus-visible:!outline-2 focus-visible:!outline-primary focus-visible:!outline-offset-2') })
    : rightIcon;
  return <Field {...{ label, error, helperText, required }} id={field.fieldId} descriptionId={field.descriptionId}>
    <div className="relative">
      {leftIcon && <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted">{leftIcon}</span>}
      <input {...props} ref={ref} id={field.fieldId} type={type} required={required} aria-invalid={error ? true : props['aria-invalid']} aria-describedby={field.describedBy}
        className={cn('control', leftIcon && 'pl-10', trailing && 'pr-12', className)} />
      {trailing && <span className="absolute inset-y-0 right-0 flex items-center text-muted">{trailing}</span>}
    </div>
  </Field>;
});
