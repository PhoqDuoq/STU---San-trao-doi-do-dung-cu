import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ImageOff } from 'lucide-react';
import { protectedApi } from '@/features/session/client';
import { errorText, isDisplayableImageUrl, money, type Envelope } from '@/shared/api';
import { translateCategoryName } from '@/shared/i18n';
import {
  Badge, BlockError, Btn, Card, ConfirmDialog, EmptyState, Gap, PageHeader, Pagination, SearchInput, Segmented,
  TableSkeleton, Toolbar, formatDate, useToast, useUrlParam,
} from '../adminUi';
import { ADMIN_API, type AdminDataApi } from '../useAdminData';
import type { AdminListingRow, PageData } from './types';
import { LISTING_TABS, listingTone, nameLookup, useListingStatusLabel } from './status';

const PAGE_SIZE = 10;
/** Tin còn trên sàn mới gỡ được; tin chờ duyệt do kiểm duyệt viên xử lý ở trang kiểm duyệt. */
const REMOVABLE = ['PUBLISHED', 'HIDDEN'];

export function ListingsPanel({ admin }: { admin: AdminDataApi }) {
  const { t } = useTranslation();
  const toast = useToast();
  const label = useListingStatusLabel();
  const [status, setStatus] = useUrlParam('status', 'ALL');
  const [query, setQuery] = useUrlParam('q');
  const [cat, setCat] = useUrlParam('cat');
  const [keyword, setKeyword] = useState(query);
  const [result, setResult] = useState<PageData<AdminListingRow> | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [views, setViews] = useState<Map<number, number> | null>(null);
  const [target, setTarget] = useState<AdminListingRow | null>(null);
  const [busy, setBusy] = useState(false);
  const nameOf = useMemo(() => nameLookup(admin.data.users), [admin.data.users]);

  // Gõ tìm kiếm: chờ 300ms mới gọi máy chủ.
  useEffect(() => {
    const id = window.setTimeout(() => setKeyword(query.trim()), 300);
    return () => window.clearTimeout(id);
  }, [query]);
  // Đổi bộ lọc thì về trang đầu ngay trong lần vẽ đó, không gọi máy chủ hai lần.
  const filterKey = `${status}|${keyword}|${cat}`;
  const [paged, setPaged] = useState({ key: filterKey, page: 0 });
  const page = paged.key === filterKey ? paged.page : 0;
  const setPage = (p: number) => setPaged({ key: filterKey, page: p });

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError('');
    try {
      const res = await protectedApi.get<Envelope<PageData<AdminListingRow>>>(ADMIN_API.listings, {
        signal,
        params: {
          page, size: PAGE_SIZE, sortBy: 'createdAt', sortDir: 'DESC',
          ...(keyword ? { keyword } : {}), ...(cat ? { categoryId: cat } : {}),
          ...(status === 'ALL' ? { allStatuses: true } : { status }),
        },
      });
      const data = res.data.data;
      setResult(data);
      setViews(null);
      const ids = data.content.map((l) => l.id);
      if (ids.length) {
        protectedApi.get<Envelope<Array<{ listingId: number; views: number }>>>(ADMIN_API.listingViews, { signal, params: { ids: ids.join(',') } })
          .then((r) => setViews(new Map(r.data.data.map((v) => [v.listingId, v.views]))))
          .catch(() => { /* lượt xem chỉ là phụ: lỗi thì để "—" */ });
      }
    } catch (err) {
      if (!signal?.aborted) setError(errorText(err));
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [page, keyword, cat, status]);

  useEffect(() => {
    const ctrl = new AbortController();
    void load(ctrl.signal);
    return () => ctrl.abort();
  }, [load]);

  const takedown = async (reason: string) => {
    if (!target) return;
    setBusy(true);
    try {
      await protectedApi.patch(ADMIN_API.moderate(target.id), { status: 'REJECTED', reason });
      toast('success', t('adminUI.takedownDone', { title: target.title }));
      setTarget(null);
      void load();
      void admin.reload(['listingStats', 'listingLogs']);
    } catch (err) {
      toast('error', errorText(err));
    } finally {
      setBusy(false);
    }
  };

  // Số trên tab là số toàn sàn; đang tìm hay lọc danh mục thì bỏ số để không hiểu nhầm.
  const byStatus = !keyword && !cat ? admin.data.listingStats?.byStatus : undefined;
  const counted = (s: string) => (byStatus ? (s === 'ALL' ? Object.values(byStatus).reduce((a, b) => a + b, 0) : byStatus[s] || 0) : undefined);
  const categories = admin.data.categories;
  const roots = categories.filter((c) => !c.parentId);
  const rows = result?.content || [];

  return (
    <>
      <PageHeader description={t('adminUI.listingsSubtitle')} actions={<Link className="adm-btn adm-btn-secondary" to="/moderator">{t('adminUI.reviewNew')}</Link>} />
      <Card flush>
        <Segmented
          label={t('adminUI.status')}
          value={status}
          onChange={setStatus}
          options={['ALL', ...LISTING_TABS].map((s) => ({ value: s, label: s === 'ALL' ? t('adminUI.all') : label(s), count: counted(s) }))}
        />
        <Toolbar>
          <SearchInput value={query} onChange={setQuery} placeholder={t('adminUI.searchListings')} />
          <select className="adm-select" value={cat} onChange={(e) => setCat(e.target.value)} aria-label={t('adminUI.colCategory')}>
            <option value="">{t('adminUI.categoryAll')}</option>
            {roots.flatMap((r) => [r, ...categories.filter((c) => c.parentId === r.id)]).map((c) => (
              <option key={c.id} value={c.id}>{c.parentId ? '— ' : ''}{translateCategoryName(c.name, t)}</option>
            ))}
          </select>
        </Toolbar>

        {error && <BlockError message={error} onRetry={() => void load()} />}

        {loading && !result ? <TableSkeleton cols={7} /> : !error && rows.length === 0 ? (
          <EmptyState title={t('adminUI.noResults')} description={t('adminUI.tryAnotherKeyword')} />
        ) : rows.length > 0 && (
          <>
            <div className="adm-table-wrap" aria-busy={loading}>
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>{t('adminUI.listingCol')}</th>
                    <th>{t('adminUI.colSeller')}</th>
                    <th className="num">{t('adminUI.colPrice')}</th>
                    <th className="num">{t('adminUI.colViews')}</th>
                    <th>{t('adminUI.status')}</th>
                    <th>{t('adminUI.colPostedAt')}</th>
                    <th><span className="sr-only">{t('adminUI.actions')}</span></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((l) => {
                    const cover = l.images?.find((img) => isDisplayableImageUrl(img.storageKey));
                    return (
                      <tr key={l.id}>
                        <td data-label={t('adminUI.listingCol')}>
                          <div className="adm-who">
                            {cover ? <img src={cover.storageKey} alt="" width={48} height={48} loading="lazy" /> : <span className="adm-thumb-ph"><ImageOff size={18} aria-hidden="true" /></span>}
                            <div>
                              <Link className="adm-strong-link" to={`/listings/${l.id}`} target="_blank" rel="noreferrer">{l.title}</Link>
                              <small>#{l.id} · {l.category ? translateCategoryName(l.category.name, t) : t('adminUI.categoryGone')}</small>
                            </div>
                          </div>
                        </td>
                        <td data-label={t('adminUI.colSeller')}>{nameOf(l.sellerId)}</td>
                        <td data-label={t('adminUI.colPrice')} className="num adm-strong">{money(Number(l.price))}</td>
                        <td data-label={t('adminUI.colViews')} className="num">{views?.get(l.id) ?? '—'}</td>
                        <td data-label={t('adminUI.status')}>
                          <Badge tone={listingTone(l.status)}>{label(l.status)}</Badge>
                          {l.status === 'REJECTED' && l.statusReason && <small className="adm-reason">{l.statusReason}</small>}
                        </td>
                        <td data-label={t('adminUI.colPostedAt')} className="adm-nowrap">{formatDate(l.publishedAt || l.createdAt)}</td>
                        <td>
                          <div className="adm-row">
                            {REMOVABLE.includes(l.status)
                              ? <Btn size="sm" className="adm-btn-outline-danger" onClick={() => setTarget(l)} aria-label={`${t('adminUI.takedown')} ${l.title}`}>{t('adminUI.takedown')}</Btn>
                              : <Gap />}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pagination page={(result?.page ?? 0) + 1} totalPages={Math.max(1, result?.totalPages ?? 1)} total={result?.totalElements ?? 0} pageSize={PAGE_SIZE} onChange={(p) => setPage(p - 1)} />
          </>
        )}
      </Card>

      <ConfirmDialog
        open={!!target}
        busy={busy}
        title={t('adminUI.takedownTitle')}
        message={target ? <><strong>{target.title}</strong><br /><span className="adm-muted">{t('adminUI.sellerIs', { name: nameOf(target.sellerId) })}</span></> : ''}
        confirmLabel={t('adminUI.takedown')}
        requireReason
        onCancel={() => setTarget(null)}
        onConfirm={(reason) => void takedown(reason)}
      />
    </>
  );
}
