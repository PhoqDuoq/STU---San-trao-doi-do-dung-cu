import { BookOpen, Tags } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Category } from '@/api/marketplaceApi';
export function CategoryNavigation({ categories }: { categories: Category[] }) {
  return <nav aria-label="Danh mục đồ dùng" className="flex gap-3 overflow-x-auto rounded-card border border-line bg-surface p-3"><Link to="/listings" className="flex min-h-11 shrink-0 items-center gap-2 rounded-control bg-primary px-4 text-sm font-medium text-white"><Tags aria-hidden="true" className="h-4 w-4" />Tất cả đồ dùng</Link>{categories.filter(c => !c.parentId && c.isActive).map(c => <Link key={c.id} to={`/listings?categoryId=${c.id}`} className="flex min-h-11 shrink-0 items-center gap-2 rounded-control px-4 text-sm font-medium text-ink hover:bg-canvas"><BookOpen aria-hidden="true" className="h-4 w-4 text-primary" />{c.name}</Link>)}</nav>;
}
