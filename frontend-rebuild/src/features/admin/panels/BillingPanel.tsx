import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Clock, Download, ExternalLink, Pencil, Plus, TrendingUp, XCircle } from 'lucide-react';
import { protectedApi } from '@/features/session/client';
import { errorText, money, type Envelope } from '@/shared/api';
import {
  Badge, Btn, Card, EmptyState, Field, Modal, PageHeader, Pagination, SearchInput, Segmented,
  Switch, TableSkeleton, Toolbar, formatDate, usePagination, useToast,
} from '../adminUi';
import { ADMIN_API, type AdminDataApi } from '../useAdminData';
import type { AdminInvoiceRow, AdminPackageRow } from './types';
import { invoiceTone, useInvoiceStatusLabel } from './status';

type StatusFilter = 'ALL' | 'PAID' | 'PENDING' | 'FAILED' | 'EXPIRED' | 'REFUNDED';

function downloadCsv(rows: AdminInvoiceRow[], label: (s?: string) => string) {
  const head = ['invoiceCode', 'userId', 'listingId', 'package', 'amount', 'status', 'createdAt', 'paidAt'];
  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const body = rows.map((r) => [r.invoiceCode || r.id, r.userId, r.listingId, r.packageName, r.amount, label(r.status), r.createdAt, r.paidAt].map(esc).join(','));
  const blob = new Blob(['\uFEFF' + [head.join(','), ...body].join('\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `hoa-don-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function BillingPanel({ admin }: { admin: AdminDataApi }) {
  const { t } = useTranslation();
  const [tab, setTab] = useState<'INVOICES' | 'PACKAGES'>('INVOICES');
  const { invoices, packages } = admin.data;

  return (
    <>
      <PageHeader title={t('adminUI.billingTitle')} description={t('adminUI.billingSubtitle')} />
      <div className="adm-tabs-row">
        <Segmented
          label={t('adminUI.billingTitle')}
          value={tab}
          onChange={setTab}
          options={[
            { value: 'INVOICES', label: t('adminUI.tabInvoices'), count: invoices.length },
            { value: 'PACKAGES', label: t('adminUI.tabPackages'), count: packages.length },
          ]}
        />
      </div>
      {tab === 'INVOICES' ? <InvoicesView admin={admin} /> : <PackagesView admin={admin} />}
    </>
  );
}

function InvoicesView({ admin }: { admin: AdminDataApi }) {
  const { t } = useTranslation();
  const label = useInvoiceStatusLabel();
  const invoices = admin.data.invoices;
  const [status, setStatus] = useState<StatusFilter>('ALL');
  const [query, setQuery] = useState('');

  const summary = useMemo(() => {
    const sum = (s: string) => invoices.filter((i) => (i.status || '').toUpperCase() === s);
    const paid = sum('PAID');
    const pending = sum('PENDING');
    return {
      revenue: paid.reduce((a, i) => a + Number(i.amount || 0), 0),
      paid: paid.length,
      pendingAmount: pending.reduce((a, i) => a + Number(i.amount || 0), 0),
      pending: pending.length,
      failed: sum('FAILED').length + sum('EXPIRED').length,
    };
  }, [invoices]);

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    invoices.forEach((i) => { const s = (i.status || '').toUpperCase(); c[s] = (c[s] || 0) + 1; });
    return c;
  }, [invoices]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (status !== 'ALL' && (inv.status || '').toUpperCase() !== status) return false;
      if (!q) return true;
      return [inv.invoiceCode, inv.packageName, inv.userId, inv.listingId].some((v) => String(v ?? '').toLowerCase().includes(q));
    });
  }, [invoices, status, query]);
  const pager = usePagination(filtered, 12);
  const loading = admin.isLoading('invoices');

  const statusOptions = (['ALL', 'PAID', 'PENDING', 'FAILED', 'EXPIRED', 'REFUNDED'] as StatusFilter[])
    .filter((s) => s === 'ALL' || counts[s])
    .map((s) => ({ value: s, label: s === 'ALL' ? t('adminUI.all') : label(s), count: s === 'ALL' ? invoices.length : counts[s] }));

  return (
    <>
      <div className="adm-summary-grid">
        <div className="adm-summary"><span className="adm-kpi-icon green"><TrendingUp size={18} aria-hidden="true" /></span><div><small>{t('adminUI.kpiRevenue')}</small><strong>{money(summary.revenue)}</strong><span>{t('adminUI.kpiPaidInvoices', { count: summary.paid })}</span></div></div>
        <div className="adm-summary"><span className="adm-kpi-icon amber"><Clock size={18} aria-hidden="true" /></span><div><small>{t('adminUI.pendingAmount')}</small><strong>{money(summary.pendingAmount)}</strong><span>{t('adminUI.invoiceCount', { count: summary.pending })}</span></div></div>
        <div className="adm-summary"><span className="adm-kpi-icon red"><XCircle size={18} aria-hidden="true" /></span><div><small>{t('adminUI.failedOrExpired')}</small><strong>{summary.failed}</strong><span>{t('adminUI.failedHint')}</span></div></div>
      </div>

      <Card flush>
        <Toolbar>
          <Segmented label={t('adminUI.status')} value={status} onChange={setStatus} options={statusOptions} />
          <div className="adm-toolbar-right">
            <SearchInput value={query} onChange={setQuery} placeholder={t('adminUI.searchInvoices')} />
            <Btn icon={<Download size={15} aria-hidden="true" />} onClick={() => downloadCsv(filtered, label)} disabled={!filtered.length}>CSV</Btn>
          </div>
        </Toolbar>

        {admin.errors.invoices && <div className="adm-inline-error" role="alert">{admin.errors.invoices}</div>}

        {loading && !invoices.length ? <TableSkeleton cols={7} /> : filtered.length === 0 ? (
          <EmptyState title={invoices.length ? t('adminUI.noData') : t('adminUI.noInvoicesYet')} />
        ) : (
          <>
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>{t('adminUI.colInvoice')}</th>
                    <th>{t('adminUI.colUser')}</th>
                    <th>{t('adminUI.colPackage')}</th>
                    <th className="num">{t('adminUI.colAmount')}</th>
                    <th>{t('adminUI.status')}</th>
                    <th>{t('adminUI.createdAt')}</th>
                    <th>{t('adminUI.paidAt')}</th>
                    <th className="actions">{t('adminUI.listingCol')}</th>
                  </tr>
                </thead>
                <tbody>
                  {pager.pageItems.map((inv) => (
                    <tr key={inv.id}>
                      <td><span className="adm-mono adm-strong">{inv.invoiceCode || `#${inv.id}`}</span></td>
                      <td className="adm-muted">#{inv.userId ?? '—'}</td>
                      <td>
                        <div className="adm-stack">
                          <span>{inv.packageName || '—'}</span>
                          {inv.durationDays ? <small>{t('adminUI.days', { count: inv.durationDays })}</small> : null}
                        </div>
                      </td>
                      <td className="num adm-strong">{money(Number(inv.amount || 0))}</td>
                      <td><Badge tone={invoiceTone(inv.status)}>{label(inv.status)}</Badge></td>
                      <td className="adm-muted">{formatDate(inv.createdAt, true)}</td>
                      <td className="adm-muted">{formatDate(inv.paidAt, true)}</td>
                      <td className="actions">
                        {inv.listingId ? (
                          <Link className="adm-link" to={`/listings/${inv.listingId}`} target="_blank" rel="noreferrer">
                            #{inv.listingId} <ExternalLink size={13} aria-hidden="true" />
                          </Link>
                        ) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={pager.page} totalPages={pager.totalPages} total={pager.total} pageSize={pager.pageSize} onChange={pager.setPage} />
          </>
        )}
      </Card>
    </>
  );
}

function PackagesView({ admin }: { admin: AdminDataApi }) {
  const { t } = useTranslation();
  const toast = useToast();
  const packages = admin.data.packages;
  const [editing, setEditing] = useState<AdminPackageRow | 'new' | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const sold = useMemo(() => {
    const m = new Map<number, number>();
    admin.data.invoices.forEach((i) => {
      if ((i.status || '').toUpperCase() === 'PAID' && i.packageId) m.set(i.packageId, (m.get(i.packageId) || 0) + 1);
    });
    return m;
  }, [admin.data.invoices]);

  const save = async (pkg: AdminPackageRow, payload: Partial<AdminPackageRow>) => {
    const res = await protectedApi.put<Envelope<AdminPackageRow>>(ADMIN_API.package(pkg.id), {
      packageCode: pkg.packageCode, name: pkg.name, description: pkg.description, price: pkg.price, durationDays: pkg.durationDays, isActive: pkg.isActive, ...payload,
    });
    return res.data.data;
  };

  const toggle = async (pkg: AdminPackageRow) => {
    setBusyId(pkg.id);
    try {
      const updated = await save(pkg, { isActive: pkg.isActive === false });
      admin.patch('packages', (list) => list.map((p) => (p.id === pkg.id ? updated : p)));
      toast('success', t('adminUI.packageUpdated', { name: pkg.name }));
    } catch (err) {
      toast('error', errorText(err));
    } finally {
      setBusyId(null);
    }
  };

  if (admin.isLoading('packages') && !packages.length) return <Card><TableSkeleton rows={3} cols={3} /></Card>;

  return (
    <>
      <div className="adm-section-bar">
        <p>{t('adminUI.packagesHint')}</p>
        <Btn variant="primary" icon={<Plus size={16} aria-hidden="true" />} onClick={() => setEditing('new')}>{t('adminUI.addPackage')}</Btn>
      </div>
      {packages.length === 0 ? (
        <Card><EmptyState title={t('adminUI.noPackagesYet')} /></Card>
      ) : (
        <div className="adm-package-grid">
          {packages.map((pkg) => {
            const on = pkg.isActive !== false;
            return (
              <article key={pkg.id} className={`adm-package ${on ? '' : 'is-dim'}`}>
                <div className="adm-package-head">
                  <div>
                    <code className="adm-code">{pkg.packageCode || `#${pkg.id}`}</code>
                    <h3>{pkg.name}</h3>
                  </div>
                  <Switch checked={on} disabled={busyId === pkg.id} onChange={() => void toggle(pkg)} label={`${on ? t('adminUI.disable') : t('adminUI.enable')} ${pkg.name}`} />
                </div>
                <div className="adm-package-price">
                  <strong>{money(Number(pkg.price))}</strong>
                  <span>/ {t('adminUI.days', { count: pkg.durationDays ?? 0 })}</span>
                </div>
                {pkg.description && <p className="adm-package-desc">{pkg.description}</p>}
                <div className="adm-package-foot">
                  <span>{t('adminUI.soldCount', { count: sold.get(pkg.id) || 0 })}</span>
                  <Badge tone={on ? 'success' : 'neutral'}>{on ? t('adminUI.packageActive') : t('adminUI.packageInactive')}</Badge>
                  <Btn size="sm" variant="ghost" icon={<Pencil size={14} aria-hidden="true" />} onClick={() => setEditing(pkg)}>{t('adminUI.edit')}</Btn>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <PackageModal
        target={editing}
        packages={packages}
        onClose={() => setEditing(null)}
        onSaved={(row, created) => {
          admin.patch('packages', (list) => (created ? [row, ...list] : list.map((p) => (p.id === row.id ? row : p))));
          toast('success', created ? t('adminUI.packageCreated', { name: row.name }) : t('adminUI.packageUpdated', { name: row.name }));
          setEditing(null);
        }}
      />
    </>
  );
}

function PackageModal({ target, packages, onClose, onSaved }: {
  target: AdminPackageRow | 'new' | null;
  packages: AdminPackageRow[];
  onClose: () => void;
  onSaved: (row: AdminPackageRow, created: boolean) => void;
}) {
  const { t } = useTranslation();
  const editing = target && target !== 'new' ? target : null;
  const [openedFor, setOpenedFor] = useState<typeof target>(null);
  const [form, setForm] = useState({ packageCode: '', name: '', description: '', price: '', durationDays: '', isActive: true });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  if (target !== openedFor) {
    setOpenedFor(target);
    setForm({
      packageCode: editing?.packageCode ?? '',
      name: editing?.name ?? '',
      description: editing?.description ?? '',
      price: editing ? String(editing.price) : '',
      durationDays: editing?.durationDays ? String(editing.durationDays) : '',
      isActive: editing?.isActive ?? true,
    });
    setError('');
  }

  const set = (k: 'packageCode' | 'name' | 'description' | 'price' | 'durationDays') =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const price = Number(form.price);
    const days = Number(form.durationDays);
    const code = form.packageCode.trim().toUpperCase();
    if (!code || !form.name.trim()) return setError(t('adminUI.errRequired'));
    if (!Number.isFinite(price) || price < 0) return setError(t('adminUI.errPrice'));
    if (!Number.isInteger(days) || days < 1) return setError(t('adminUI.errDays'));
    if (packages.some((p) => p.packageCode?.toUpperCase() === code && p.id !== editing?.id)) return setError(t('adminUI.errCodeTaken'));
    setSaving(true);
    setError('');
    try {
      const payload = { packageCode: code, name: form.name.trim(), description: form.description.trim() || null, price, durationDays: days, isActive: form.isActive };
      const res = editing
        ? await protectedApi.put<Envelope<AdminPackageRow>>(ADMIN_API.package(editing.id), payload)
        : await protectedApi.post<Envelope<AdminPackageRow>>(ADMIN_API.packages, payload);
      onSaved(res.data.data, !editing);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={target !== null}
      onClose={onClose}
      title={editing ? t('adminUI.editPackageTitle', { name: editing.name }) : t('adminUI.addPackage')}
      footer={
        <>
          <Btn variant="ghost" onClick={onClose} disabled={saving}>{t('adminUI.cancel')}</Btn>
          <Btn variant="primary" type="submit" form="adm-package-form" disabled={saving}>{saving ? t('adminUI.processing') : t('adminUI.save')}</Btn>
        </>
      }
    >
      <form id="adm-package-form" className="adm-form-grid" onSubmit={(e) => void submit(e)} noValidate>
        {error && <div className="adm-inline-error full" role="alert">{error}</div>}
        <Field label={`${t('adminUI.packageCode')} *`} hint={t('adminUI.packageCodeHint')}>
          <input className="adm-mono" value={form.packageCode} onChange={set('packageCode')} maxLength={50} />
        </Field>
        <Field label={`${t('adminUI.packageName')} *`}>
          <input value={form.name} onChange={set('name')} maxLength={100} />
        </Field>
        <Field label={`${t('adminUI.priceVnd')} *`}>
          <input type="number" min={0} step={1000} value={form.price} onChange={set('price')} inputMode="numeric" />
        </Field>
        <Field label={`${t('adminUI.durationDays')} *`}>
          <input type="number" min={1} value={form.durationDays} onChange={set('durationDays')} inputMode="numeric" />
        </Field>
        <Field label={t('adminUI.description')} full>
          <textarea rows={3} value={form.description} onChange={set("description")} maxLength={255} />
        </Field>
        <div className="adm-switch-row full">
          <div>
            <strong>{t('adminUI.packageActive')}</strong>
            <small>{t('adminUI.packageActiveHint')}</small>
          </div>
          <Switch checked={form.isActive} onChange={() => setForm((f) => ({ ...f, isActive: !f.isActive }))} label={t('adminUI.packageActive')} />
        </div>
      </form>
    </Modal>
  );
}
