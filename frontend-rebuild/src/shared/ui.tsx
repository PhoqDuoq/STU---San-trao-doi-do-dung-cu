// Nút, hộp thoại, thông báo rỗng/lỗi và khung chờ tải dùng chung.
import { forwardRef, type ReactNode, type ButtonHTMLAttributes } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { X, SearchX, WifiOff } from 'lucide-react';
export const Button = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement>>(function Button(
  { className = '', ...props },
  ref,
) {
  return <button ref={ref} className={`button ${className}`} {...props} />;
});
export function Modal({
  title,
  children,
  trigger,
  open,
  onOpenChange,
}: {
  title: string;
  children: ReactNode;
  trigger: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="scrim" />
        <Dialog.Content className="dialog">
          <div className="dialog-heading">
            <Dialog.Title>{title}</Dialog.Title>
            <Dialog.Close className="icon-button" aria-label="Đóng">
              <X aria-hidden="true" />
            </Dialog.Close>
          </div>
          <Dialog.Description className="sr-only">
            {title}. Sử dụng các trường bên dưới hoặc đóng để quay lại.
          </Dialog.Description>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
export function Feedback({ error, retry, children }: { error?: string; retry?: () => void; children?: ReactNode }) {
  return (
    <div className="feedback" role={error ? 'alert' : 'status'}>
      {error ? <WifiOff aria-hidden="true" /> : <SearchX aria-hidden="true" />}
      <h2>{error ? 'Chưa tải được tin đăng' : 'Chưa có tin phù hợp'}</h2>
      <p>{error || 'Thử từ khóa khác hoặc bỏ bớt bộ lọc để xem thêm đồ dùng.'}</p>
      {retry && <Button onClick={retry}>Thử lại</Button>}
      {children}
    </div>
  );
}
export function SkeletonGrid() {
  return (
    <div aria-busy="true" role="status" aria-label="Đang tải tin đăng">
      <span className="sr-only">Đang tải tin đăng</span>
      <div className="product-grid">
        {Array.from({ length: 12 }, (_, i) => (
          <div className="skeleton-card" key={i} aria-hidden="true">
            <div />
            <span />
            <span />
          </div>
        ))}
      </div>
    </div>
  );
}
