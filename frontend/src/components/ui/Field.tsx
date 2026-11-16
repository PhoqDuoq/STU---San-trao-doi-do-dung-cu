import { useId, type ReactNode } from 'react';
export interface FieldProps { label?: string; error?: string; helperText?: string; required?: boolean }
export function useField(id?: string, describedBy?: string, error?: string, helperText?: string) {
  const generated = useId();
  const fieldId = id || `field-${generated}`;
  const descriptionId = `${fieldId}-description`;
  return { fieldId, descriptionId, describedBy: [describedBy, (error || helperText) && descriptionId].filter(Boolean).join(' ') || undefined };
}
export function Field({ id, descriptionId, label, error, helperText, required, children }: FieldProps & { id: string; descriptionId: string; children: ReactNode }) {
  return <div className="w-full min-w-0 space-y-2 text-left">
    {label && <label htmlFor={id} className="block text-sm font-medium text-ink">{label}{required && <span className="text-danger"> *</span>}</label>}
    {children}
    {(error || helperText) && <p id={descriptionId} className={error ? 'text-sm text-danger' : 'text-sm text-muted'}>{error || helperText}</p>}
  </div>;
}
