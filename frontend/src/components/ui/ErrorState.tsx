import { AlertCircle } from 'lucide-react';
import { Button } from './Button';
export interface ErrorStateProps { title?: string; description?: string; onRetry?: () => void; isLoading?: boolean }
export function ErrorState({ title = 'Không tải được dữ liệu', description = 'Vui lòng kiểm tra kết nối và thử lại.', onRetry, isLoading }: ErrorStateProps) {
  return <div role="alert" className="flex flex-col items-start gap-3 rounded-card border border-danger bg-danger-bg p-6 text-danger">
    <AlertCircle aria-hidden="true" className="h-6 w-6" /><h3 className="text-lg font-semibold">{title}</h3><p className="text-sm leading-6">{description}</p>
    {onRetry && <Button variant="outline" onClick={onRetry} isLoading={isLoading}>Thử lại</Button>}
  </div>;
}
