import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import { protectedApi } from '@/features/session/client';
import { errorText, money, type Envelope } from '@/shared/api';
import { Badge, Btn, Card, EmptyState, Field, Modal, PageHeader, Switch, TableSkeleton, useToast } from '../adminUi';
import { ADMIN_API, type AdminDataApi } from '../useAdminData';
import type { AdminPackageRow } from './types';

export function PackagesPanel({ admin }: { admin: AdminDataApi }) {
  const { t } = useTranslation();
  const toast = useToast();
  const packages = admin.data.packages;
  const [editing, setEditing] = useState<AdminPackageRow | 'new' | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  // shortcut: đếm trên tối đa 500 hoá đơn đã tải; nhiều hơn thì số "Đã bán" thiếu, cần API thống kê ở billing-service.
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
      <PageHeader
        description={t('adminUI.packagesHint')}
        actions={<Btn variant="primary" icon={<Plus size={16} aria-hidden="true" />} onClick={() => setEditing('new')}>{t('adminUI.addPackage')}</Btn>}
      />
      {admin.errors.packages && <div className="adm-inline-error" role="alert">{admin.errors.packages}</div>}
      {packages.length === 0 ? (
        <Card><EmptyState title={t('adminUI.noPackagesYet')} /></Card>
      ) : (
        <div className="adm-packs">
          {packages.map((pkg) => {
            const on = pkg.isActive !== false;
            return (
              <article key={pkg.id} className={`adm-card adm-pack ${on ? '' : 'off'}`}>
                <div className="adm-pack-top">
                  <Badge tone={on ? 'success' : 'neutral'}>{on ? t('adminUI.packageActive') : t('adminUI.packageInactive')}</Badge>
                  <Switch checked={on} disabled={busyId === pkg.id} onChange={() => void toggle(pkg)} label={`${on ? t('adminUI.disable') : t('adminUI.enable')} ${pkg.name}`} />
                </div>
                <h2>{pkg.name}</h2>
                <p>{pkg.description || pkg.packageCode}</p>
                <strong>{money(Number(pkg.price))}</strong>
                <dl>
                  <div><dt>{t('adminUI.durationLabel')}</dt><dd>{t('adminUI.days', { count: pkg.durationDays ?? 0 })}</dd></div>
                  <div><dt>{t('adminUI.soldLabel')}</dt><dd>{admin.errors.invoices ? '—' : t('adminUI.soldTimes', { count: sold.get(pkg.id) || 0 })}</dd></div>
                </dl>
                <Btn size="sm" onClick={() => setEditing(pkg)} aria-label={`${t('adminUI.editPackage')} ${pkg.name}`}>{t('adminUI.editPackage')}</Btn>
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
