import { ImageOff, Clock } from 'lucide-react';
import type { Listing } from '@/api/marketplaceApi';
import { Card } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/Skeleton';
export const conditionLabels: Record<string, string> = { NEW: 'Mới', LIKE_NEW: 'Như mới', USED: 'Đã sử dụng' };
export function ProductCard({ listing }: { listing: Listing }) {
  const date = new Date(listing.publishedAt || listing.createdAt);
  return <Card className="min-w-0 overflow-hidden !p-0 !shadow-none"><div className="flex aspect-[4/3] flex-col items-center justify-center gap-2 bg-slate-100 px-3 text-center text-muted"><ImageOff aria-hidden="true" className="h-8 w-8" /><span className="text-xs">Chưa có ảnh hiển thị</span></div><div className="space-y-2 p-3 sm:p-4"><p className="truncate text-xs text-muted">{listing.category?.name || 'Chưa phân loại'}</p><h3 className="break-words text-sm font-semibold leading-6 text-ink">{listing.title}</h3><p className="break-words text-lg font-bold text-accent">{new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 }).format(listing.price)}</p><p className="text-sm text-muted">{conditionLabels[listing.itemCondition] || listing.itemCondition}{listing.conditionPercent != null ? ` · ${listing.conditionPercent}%` : ''}</p><p className="flex items-center gap-1 border-t border-line pt-2 text-xs leading-5 text-muted"><Clock aria-hidden="true" className="h-3 w-3 shrink-0" />{Number.isNaN(date.getTime()) ? 'Chưa có ngày đăng' : <time dateTime={listing.publishedAt || listing.createdAt}>{date.toLocaleDateString('vi-VN')}</time>}</p></div></Card>;
}
export function ProductGrid({ listings, loading = false }: { listings: Listing[]; loading?: boolean }) {
  return <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">{loading ? Array.from({ length: 8 }, (_, i) => <div key={i} className="space-y-3 rounded-card border border-line bg-surface p-3"><Skeleton className="aspect-[4/3] w-full" /><Skeleton className="h-5 w-3/4" /><Skeleton className="h-6 w-1/2" /></div>) : listings.map(listing => <ProductCard key={listing.id} listing={listing} />)}</div>;
}
