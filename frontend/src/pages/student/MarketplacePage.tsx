import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { MapPin, SlidersHorizontal, ArrowRight } from 'lucide-react';
import { marketplaceApi, type Category, type Listing } from '@/api/marketplaceApi';
import type { PagedResponse } from '@/types/api';
import { CategoryNavigation } from '@/components/marketplace/CategoryNavigation';
import { ProductGrid } from '@/components/marketplace/ProductGrid';
import { ListingFilters } from '@/components/marketplace/ListingFilters';
import { ActiveFilters } from '@/components/marketplace/ActiveFilters';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { Pagination } from '@/components/ui/Pagination';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Drawer, DrawerContent, DrawerTrigger } from '@/components/ui/Drawer';
import { parseListingQuery, sortOptions } from './marketplaceQuery';
export function MarketplacePage({ discovery = false }: { discovery?: boolean }) {
  const [params, setParams] = useSearchParams(); const queryKey = discovery ? params.toString() : '';
  const [categories, setCategories] = useState<Category[]>([]); const [categoryError, setCategoryError] = useState(false);
  const [data, setData] = useState<PagedResponse<Listing> | null>(null); const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false); const [retry, setRetry] = useState(0); const [open, setOpen] = useState(false);
  useEffect(() => { const controller = new AbortController(); setCategoryError(false); marketplaceApi.categories(controller.signal).then(setCategories).catch(() => { if (!controller.signal.aborted) setCategoryError(true); }); return () => controller.abort(); }, [retry]);
  useEffect(() => { const controller = new AbortController(); setLoading(true); setError(false); setData(null); marketplaceApi.listings(parseListingQuery(new URLSearchParams(queryKey)), controller.signal).then(result => { if (!controller.signal.aborted) setData(result); }).catch(() => { if (!controller.signal.aborted) setError(true); }).finally(() => { if (!controller.signal.aborted) setLoading(false); }); return () => controller.abort(); }, [queryKey, retry]);
  function apply(next: URLSearchParams) { setParams(next); setOpen(false); }
  return <div className="stu-container space-y-6 py-6 sm:py-8">
    {!discovery && <section className="flex flex-col justify-between gap-5 rounded-card bg-primary-strong p-6 text-white sm:flex-row sm:items-center sm:p-8"><div className="max-w-2xl"><h1 className="text-2xl font-bold leading-tight sm:text-3xl">Đồ dùng sang tay. Tiếp nối kỳ học.</h1><p className="mt-3 text-sm leading-6">Tìm giáo trình, thiết bị học tập và đồ dùng cho cuộc sống sinh viên STU.</p></div><Link to="/listings" className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-control bg-white px-4 font-semibold text-primary">Khám phá đồ dùng<ArrowRight aria-hidden="true" className="h-4 w-4" /></Link></section>}
    <CategoryNavigation categories={categories} />
    {categoryError && <ErrorState title="Không tải được danh mục" description="Bạn vẫn có thể tìm kiếm đồ dùng hoặc thử tải lại danh mục." onRetry={() => setRetry(n => n + 1)} />}
    <div className="flex flex-wrap items-end justify-between gap-4"><div>{discovery ? <h1 className="text-2xl font-bold">Khám phá đồ dùng</h1> : <h2 className="text-2xl font-bold">Tin mới đăng</h2>}<p role="status" className="mt-2 text-sm text-muted">{loading ? 'Đang tìm đồ dùng…' : error ? 'Chưa tải được kết quả' : `${data?.totalElements ?? 0} tin đăng${discovery && params.get('keyword') ? ` cho “${params.get('keyword')}”` : ''}`}</p></div>{discovery ? <div className="flex w-full flex-wrap items-end gap-3 sm:w-auto"><Drawer open={open} onOpenChange={setOpen}><DrawerTrigger asChild><Button variant="outline" className="lg:hidden" leftIcon={<SlidersHorizontal className="h-4 w-4" />}>Bộ lọc</Button></DrawerTrigger><DrawerContent title="Lọc đồ dùng"><ListingFilters key={queryKey} params={params} categories={categories} apply={apply} /></DrawerContent></Drawer><Select label="Sắp xếp" value={Object.prototype.hasOwnProperty.call(sortOptions, params.get('sort') || '') ? params.get('sort')! : 'newest'} onChange={e => { const next = new URLSearchParams(params); next.set('sort', e.target.value); next.delete('page'); apply(next); }}><option value="newest">Mới nhất</option><option value="oldest">Cũ nhất</option><option value="priceAsc">Giá tăng dần</option><option value="priceDesc">Giá giảm dần</option></Select></div> : <Link to="/listings" className="inline-flex min-h-11 items-center text-sm font-semibold text-primary">Xem tất cả</Link>}</div>
    {discovery && <ActiveFilters params={params} categories={categories} apply={apply} />}
    <div className={discovery ? 'grid items-start gap-6 lg:grid-cols-[230px_minmax(0,1fr)]' : ''}>{discovery && <aside aria-label="Bộ lọc đồ dùng" className="hidden rounded-card border border-line bg-surface p-5 lg:block"><ListingFilters key={queryKey} params={params} categories={categories} apply={apply} /></aside>}<section aria-label="Kết quả tin đăng" aria-busy={loading} className="min-w-0 space-y-6">{discovery && <h2 className="sr-only">Danh s?ch ?? d?ng</h2>}{error ? <ErrorState title="Không tải được tin đăng" description="Kiểm tra kết nối và thử lại. Các lựa chọn tìm kiếm của bạn vẫn được giữ nguyên." onRetry={() => setRetry(n => n + 1)} /> : loading ? <ProductGrid listings={[]} loading /> : !data?.content.length ? <EmptyState title="Chưa tìm thấy đồ dùng" description="Thử từ khóa khác hoặc mở rộng bộ lọc để tìm thêm đồ dùng." action={discovery ? <Button variant="outline" onClick={() => apply(new URLSearchParams())}>Xóa bộ lọc và tìm kiếm</Button> : <Link to="/listings" className="nav-link">Khám phá đồ dùng</Link>} /> : <><ProductGrid listings={data.content} />{discovery && <Pagination page={data.page} totalPages={data.totalPages} onPageChange={page => { const next = new URLSearchParams(params); next.set('page', String(page)); apply(next); }} />}</>}</section></div>
    <div className="flex items-start gap-3 border-t border-line pt-5 text-sm leading-6 text-muted"><MapPin aria-hidden="true" className="mt-1 h-5 w-5 shrink-0 text-primary" /><p>Hẹn gặp tại nơi công cộng trong trường, kiểm tra đồ dùng trước khi xác nhận bàn giao.</p></div>
  </div>;
}
