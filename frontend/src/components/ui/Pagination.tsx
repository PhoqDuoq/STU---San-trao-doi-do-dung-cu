import { Button } from './Button';
export interface PaginationProps { page: number; totalPages: number; onPageChange: (page: number) => void; disabled?: boolean }
/** Zero-based page matches Backend; human-readable page is one-based. */
export function Pagination({ page, totalPages, onPageChange, disabled }: PaginationProps) {
  const safeTotal = Math.max(0, Math.floor(totalPages));
  const safePage = Math.min(Math.max(0, Math.floor(page)), Math.max(0, safeTotal - 1));
  return <nav aria-label="Phân trang" className="flex flex-wrap items-center justify-between gap-3">
    <Button variant="outline" disabled={disabled || safeTotal === 0 || safePage === 0} onClick={() => onPageChange(safePage - 1)}>Trang trước</Button>
    <span aria-live="polite" aria-atomic="true" className="text-sm tabular-nums text-muted">{safeTotal ? `Trang ${safePage + 1} / ${safeTotal}` : 'Chưa có trang'}</span>
    <Button variant="outline" disabled={disabled || safeTotal === 0 || safePage >= safeTotal - 1} onClick={() => onPageChange(safePage + 1)}>Trang sau</Button>
  </nav>;
}
