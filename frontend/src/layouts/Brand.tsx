import { ShoppingBag } from 'lucide-react';
import { Link } from 'react-router-dom';
export function Brand({ inverse = false }: { inverse?: boolean }) {
  return <Link to="/" aria-label="STU Marketplace — Trang chủ" className={`inline-flex min-h-11 shrink-0 items-center gap-3 rounded-control ${inverse ? 'focus-visible:outline-surface' : ''}`}>
    <span className={inverse ? 'rounded-card bg-surface p-2 text-primary' : 'rounded-card bg-primary p-2 text-surface'}><ShoppingBag aria-hidden="true" className="h-6 w-6" /></span>
    <span className="leading-tight"><span className={`block text-base font-bold ${inverse ? 'text-surface' : 'text-primary'}`}>STU Marketplace</span><span className={`block text-xs ${inverse ? 'text-surface' : 'text-muted'}`}>Đồ dùng qua những kỳ học</span></span>
  </Link>;
}
