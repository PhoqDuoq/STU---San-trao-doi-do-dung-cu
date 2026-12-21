import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CornerDownRight, Pencil, Plus, Trash2 } from 'lucide-react';
import { protectedApi } from '@/features/session/client';
import { errorText, type Envelope } from '@/shared/api';
import { translateCategoryName } from '@/shared/i18n';
import {
  Badge, Btn, Card, ConfirmDialog, EmptyState, Field, Modal, PageHeader, SearchInput, Segmented,
  Switch, TableSkeleton, Toolbar, formatDate, useToast,
} from '../adminUi';
import { ADMIN_API, type AdminDataApi } from '../useAdminData';
import type { AdminCategoryRow } from './types';

export function toSlug(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

type Filter = 'ALL' | 'ACTIVE' | 'HIDDEN';

export function CategoriesPanel({ admin }: { admin: AdminDataApi }) {
  const { t } = useTranslation();
  const toast = useToast();
  const categories = admin.data.categories;
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('ALL');
  const [busyId, setBusyId] = useState<number | null>(null);
  const [editing, setEditing] = useState<AdminCategoryRow | 'new' | null>(null);
  const [deleting, setDeleting] = useState<AdminCategoryRow | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const activeCount = categories.filter((c) => c.isActive).length;
  const byId = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  // Tree order: each root followed by its children.
  const ordered = useMemo(() => {
    const roots = categories.filter((c) => !c.parentId || !byId.has(c.parentId));
    const childrenOf = (id: number) => categories.filter((c) => c.parentId === id);
    return roots.flatMap((r) => [r, ...childrenOf(r.id)]);
  }, [categories, byId]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ordered.filter((c) => {
      if (filter === 'ACTIVE' && !c.isActive) return false;
      if (filter === 'HIDDEN' && c.isActive) return false;
      if (!q) return true;
      return c.name.toLowerCase().includes(q) || c.slug.toLowerCase().includes(q) || translateCategoryName(c.name, t).toLowerCase().includes(q);
    });
  }, [ordered, query, filter, t]);

  const replace = (row: AdminCategoryRow) => admin.patch('categories', (list) => list.map((c) => (c.id === row.id ? { ...c, ...row } : c)));

  const toggle = async (cat: AdminCategoryRow) => {
    setBusyId(cat.id);
    try {
      const res = await protectedApi.patch<Envelope<AdminCategoryRow>>(ADMIN_API.categoryStatus(cat.id), null, { params: { active: !cat.isActive } });
      replace(res.data?.data ?? { ...cat, isActive: !cat.isActive });
      toast('success', !cat.isActive ? t('adminUI.categoryShown', { name: cat.name }) : t('adminUI.categoryHidden', { name: cat.name }));
    } catch (err) {
      toast('error', errorText(err));
    } finally {
      setBusyId(null);
    }
  };

  const remove = async () => {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      await protectedApi.delete(ADMIN_API.category(deleting.id));
      admin.patch('categories', (list) => list.filter((c) => c.id !== deleting.id));
      toast('success', t('adminUI.categoryDeleted', { name: deleting.name }));
      setDeleting(null);
    } catch (err) {
      toast('error', errorText(err));
    } finally {
      setDeleteBusy(false);
    }
  };

  const loading = admin.isLoading('categories');

  return (
    <>
      <PageHeader
        title={t('adminUI.categoriesTitle')}
        description={t('adminUI.categoriesSubtitle')}
        actions={<Btn variant="primary" icon={<Plus size={16} aria-hidden="true" />} onClick={() => setEditing('new')}>{t('adminUI.addCategory')}</Btn>}
      />

      <Card flush>
        <Toolbar>
          <Segmented
            label={t('adminUI.status')}
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'ALL', label: t('adminUI.all'), count: categories.length },
              { value: 'ACTIVE', label: t('adminUI.visible'), count: activeCount },
              { value: 'HIDDEN', label: t('adminUI.hidden'), count: categories.length - activeCount },
            ]}
          />
          <div className="adm-toolbar-right">
            <SearchInput value={query} onChange={setQuery} />
          </div>
        </Toolbar>

        {admin.errors.categories && <div className="adm-inline-error" role="alert">{admin.errors.categories}</div>}

        {loading && !categories.length ? <TableSkeleton cols={5} /> : filtered.length === 0 ? (
          <EmptyState
            title={categories.length ? t('adminUI.noData') : t('adminUI.noCategoriesYet')}
            action={!categories.length ? <Btn variant="primary" icon={<Plus size={16} />} onClick={() => setEditing('new')}>{t('adminUI.addCategory')}</Btn> : undefined}
          />
        ) : (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>{t('adminUI.colCategory')}</th>
                  <th>{t('adminUI.colSlug')}</th>
                  <th>{t('adminUI.colLevel')}</th>
                  <th>{t('adminUI.visible')}</th>
                  <th>{t('adminUI.createdAt')}</th>
                  <th className="actions"><span className="sr-only">{t('adminUI.actions')}</span></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((cat) => {
                  const isChild = !!cat.parentId && byId.has(cat.parentId);
                  const label = translateCategoryName(cat.name, t);
                  return (
                    <tr key={cat.id} className={cat.isActive ? '' : 'is-dim'}>
                      <td>
                        <span className={`adm-tree-cell ${isChild ? 'child' : ''}`}>
                          {isChild && <CornerDownRight size={14} aria-hidden="true" />}
                          <strong>{label}</strong>
                        </span>
                      </td>
                      <td><code className="adm-code">{cat.slug}</code></td>
                      <td>
                        {isChild
                          ? <Badge tone="neutral" dot={false}>{t('adminUI.childOf', { name: translateCategoryName(byId.get(cat.parentId!)!.name, t) })}</Badge>
                          : <Badge tone="info" dot={false}>{t('adminUI.rootCategory')}</Badge>}
                      </td>
                      <td>
                        <div className="adm-switch-cell">
                          <Switch
                            checked={cat.isActive}
                            disabled={busyId === cat.id}
                            onChange={() => void toggle(cat)}
                            label={`${cat.isActive ? t('adminUI.hideCategory') : t('adminUI.showCategory')} ${label}`}
                          />
                          <span>{cat.isActive ? t('adminUI.visible') : t('adminUI.hidden')}</span>
                        </div>
                      </td>
                      <td className="adm-muted">{formatDate(cat.createdAt)}</td>
                      <td className="actions">
                        <div className="adm-row-actions">
                          <button type="button" className="adm-icon-btn" onClick={() => setEditing(cat)} aria-label={`${t('adminUI.edit')} ${label}`} title={t('adminUI.edit')}>
                            <Pencil size={15} />
                          </button>
                          <button type="button" className="adm-icon-btn danger" onClick={() => setDeleting(cat)} aria-label={`${t('adminUI.delete')} ${label}`} title={t('adminUI.delete')}>
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <CategoryModal
        target={editing}
        categories={categories}
        onClose={() => setEditing(null)}
        onSaved={(row, created) => {
          admin.patch('categories', (list) => (created ? [...list, row] : list.map((c) => (c.id === row.id ? row : c))));
          toast('success', created ? t('adminUI.categoryCreated', { name: row.name }) : t('adminUI.categoryUpdated', { name: row.name }));
          setEditing(null);
        }}
      />

      <ConfirmDialog
        open={!!deleting}
        busy={deleteBusy}
        title={t('adminUI.deleteCategoryTitle')}
        message={deleting ? t('adminUI.deleteCategoryConfirm', { name: deleting.name }) : ''}
        confirmLabel={t('adminUI.delete')}
        onCancel={() => setDeleting(null)}
        onConfirm={() => void remove()}
      />
    </>
  );
}

function CategoryModal({ target, categories, onClose, onSaved }: {
  target: AdminCategoryRow | 'new' | null;
  categories: AdminCategoryRow[];
  onClose: () => void;
  onSaved: (row: AdminCategoryRow, created: boolean) => void;
}) {
  const { t } = useTranslation();
  const editing = target && target !== 'new' ? target : null;
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [parentId, setParentId] = useState<string>('');
  const [isActive, setIsActive] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [openedFor, setOpenedFor] = useState<typeof target>(null);

  // Reset form whenever the modal opens for a different target.
  if (target !== openedFor) {
    setOpenedFor(target);
    setName(editing?.name ?? '');
    setSlug(editing?.slug ?? '');
    setSlugTouched(!!editing);
    setParentId(editing?.parentId ? String(editing.parentId) : '');
    setIsActive(editing?.isActive ?? true);
    setError('');
  }

  const roots = categories.filter((c) => !c.parentId && c.id !== editing?.id);
  const slugValid = /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !slugValid) {
      setError(!name.trim() ? t('adminUI.errRequired') : t('adminUI.errSlug'));
      return;
    }
    const duplicate = categories.find((c) => c.slug === slug && c.id !== editing?.id);
    if (duplicate) { setError(t('adminUI.errSlugTaken')); return; }
    setSaving(true);
    setError('');
    try {
      const payload = { name: name.trim(), slug, parentId: parentId ? Number(parentId) : null, isActive };
      const res = editing
        ? await protectedApi.put<Envelope<AdminCategoryRow>>(ADMIN_API.category(editing.id), payload)
        : await protectedApi.post<Envelope<AdminCategoryRow>>(ADMIN_API.categories, payload);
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
      title={editing ? t('adminUI.editCategoryTitle', { id: editing.id }) : t('adminUI.addCategory')}
      footer={
        <>
          <Btn variant="ghost" onClick={onClose} disabled={saving}>{t('adminUI.cancel')}</Btn>
          <Btn variant="primary" type="submit" form="adm-category-form" disabled={saving}>{saving ? t('adminUI.processing') : t('adminUI.save')}</Btn>
        </>
      }
    >
      <form id="adm-category-form" className="adm-form-stack" onSubmit={(e) => void submit(e)} noValidate>
        {error && <div className="adm-inline-error" role="alert">{error}</div>}
        <Field label={`${t('adminUI.categoryName')} *`}>
          <input
            value={name}
            maxLength={100}
            onChange={(e) => { setName(e.target.value); if (!slugTouched) setSlug(toSlug(e.target.value)); }}
          />
        </Field>
        <Field label={`${t('adminUI.categorySlug')} *`} hint={t('adminUI.slugHint')} error={slug && !slugValid ? t('adminUI.errSlug') : undefined}>
          <input className="adm-mono" value={slug} onChange={(e) => { setSlug(e.target.value); setSlugTouched(true); }} />
        </Field>
        <Field label={t('adminUI.parentCategory')}>
          <select value={parentId} onChange={(e) => setParentId(e.target.value)}>
            <option value="">{t('adminUI.noParent')}</option>
            {roots.map((c) => <option key={c.id} value={c.id}>{translateCategoryName(c.name, t)}</option>)}
          </select>
        </Field>
        <div className="adm-switch-row">
          <div>
            <strong>{t('adminUI.visibleOnMarket')}</strong>
            <small>{t('adminUI.visibleOnMarketHint')}</small>
          </div>
          <Switch checked={isActive} onChange={() => setIsActive((v) => !v)} label={t('adminUI.visibleOnMarket')} />
        </div>
      </form>
    </Modal>
  );
}
