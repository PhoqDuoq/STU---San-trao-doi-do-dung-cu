import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Lock, LockOpen, UserPlus } from 'lucide-react';
import { protectedApi } from '@/features/session/client';
import { errorText, type Envelope } from '@/shared/api';
import {
  Avatar, Badge, Btn, Card, ConfirmDialog, EmptyState, Field, Modal, PageHeader, Pagination,
  SearchInput, Segmented, TableSkeleton, Toolbar, formatDate, usePagination, useToast, type Tone,
} from '../adminUi';
import { ADMIN_API, type AdminDataApi } from '../useAdminData';
import type { AdminUserRow } from './types';
import { roleOf } from './status';

type RoleFilter = 'ALL' | 'STUDENT' | 'MODERATOR' | 'ADMIN';
type StatusFilter = 'ALL' | 'ACTIVE' | 'LOCKED';

const isActive = (u: AdminUserRow) => (u.accountStatus || '').toUpperCase() === 'ACTIVE';

export function UsersPanel({ admin, currentUserId }: { admin: AdminDataApi; currentUserId?: number }) {
  const { t } = useTranslation();
  const toast = useToast();
  const users = admin.data.users;
  const [query, setQuery] = useState('');
  const [role, setRole] = useState<RoleFilter>('ALL');
  const [status, setStatus] = useState<StatusFilter>('ALL');
  const [target, setTarget] = useState<AdminUserRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [detailId, setDetailId] = useState<number | null>(null);
  const detail = users.find((u) => u.id === detailId) ?? null;

  const roleCounts = useMemo(() => {
    const c = { ALL: users.length, STUDENT: 0, MODERATOR: 0, ADMIN: 0 };
    users.forEach((u) => { c[roleOf(u.roles)] += 1; });
    return c;
  }, [users]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter((u) => {
      if (role !== 'ALL' && roleOf(u.roles) !== role) return false;
      if (status === 'ACTIVE' && !isActive(u)) return false;
      if (status === 'LOCKED' && isActive(u)) return false;
      if (!q) return true;
      return [u.fullName, u.email, u.studentCode, u.phone, String(u.id)].some((v) => (v || '').toLowerCase().includes(q));
    });
  }, [users, query, role, status]);
  const pager = usePagination(filtered, 12);

  const toggleStatus = async (reason: string) => {
    if (!target) return;
    const activate = !isActive(target);
    setBusy(true);
    try {
      const res = await protectedApi.patch<Envelope<AdminUserRow>>(ADMIN_API.userStatus(target.id), null, {
        params: { active: activate, ...(reason ? { reason } : {}) },
      });
      const updated = res.data?.data;
      admin.patch('users', (list) => list.map((u) => (u.id === target.id ? { ...u, ...(updated || {}), accountStatus: updated?.accountStatus || (activate ? 'ACTIVE' : 'LOCKED') } : u)));
      toast('success', activate ? t('adminUI.unlockSuccess', { name: target.fullName }) : t('adminUI.lockSuccess', { name: target.fullName }));
      setTarget(null);
      void admin.reload(['accountLogs']);
    } catch (err) {
      toast('error', errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const roleBadge = (u: AdminUserRow) => {
    const r = roleOf(u.roles);
    const map: Record<string, { tone: Tone; label: string }> = {
      ADMIN: { tone: 'brand', label: t('adminUI.roleAdmin') },
      MODERATOR: { tone: 'info', label: t('adminUI.roleModerator') },
      STUDENT: { tone: 'neutral', label: t('adminUI.roleStudent') },
    };
    return <Badge tone={map[r].tone} dot={false}>{map[r].label}</Badge>;
  };

  const verifyBadge = (u: AdminUserRow) => {
    const v = (u.verificationStatus || '').toUpperCase();
    if (v === 'VERIFIED') return <Badge tone="success">{t('adminUI.verified')}</Badge>;
    if (v === 'PENDING') return <Badge tone="warning">{t('adminUI.verifyPending')}</Badge>;
    if (v === 'REJECTED') return <Badge tone="danger">{t('adminUI.rejected')}</Badge>;
    return <Badge tone="neutral">{t('adminUI.notVerified')}</Badge>;
  };

  const loading = admin.isLoading('users');

  return (
    <>
      <PageHeader
        title={t('adminUI.usersTitle')}
        description={t('adminUI.usersSubtitle')}
        actions={<Btn variant="primary" icon={<UserPlus size={16} aria-hidden="true" />} onClick={() => setCreateOpen(true)}>{t('adminUI.createModerator')}</Btn>}
      />

      <Card flush>
        <Toolbar>
          <Segmented
            label={t('adminUI.colRole')}
            value={role}
            onChange={setRole}
            options={[
              { value: 'ALL', label: t('adminUI.all'), count: roleCounts.ALL },
              { value: 'STUDENT', label: t('adminUI.roleStudent'), count: roleCounts.STUDENT },
              { value: 'MODERATOR', label: t('adminUI.roleModerator'), count: roleCounts.MODERATOR },
              { value: 'ADMIN', label: t('adminUI.roleAdmin'), count: roleCounts.ADMIN },
            ]}
          />
          <div className="adm-toolbar-right">
            <select className="adm-select" value={status} onChange={(e) => setStatus(e.target.value as StatusFilter)} aria-label={t('adminUI.status')}>
              <option value="ALL">{t('adminUI.allStatuses')}</option>
              <option value="ACTIVE">{t('adminUI.active')}</option>
              <option value="LOCKED">{t('adminUI.locked')}</option>
            </select>
            <SearchInput value={query} onChange={setQuery} placeholder={t('adminUI.searchUsers')} />
          </div>
        </Toolbar>

        {admin.errors.users && <div className="adm-inline-error" role="alert">{admin.errors.users}</div>}

        {loading && !users.length ? <TableSkeleton cols={6} /> : filtered.length === 0 ? (
          <EmptyState title={t('adminUI.noData')} description={query ? t('adminUI.tryAnotherKeyword') : undefined} />
        ) : (
          <>
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>{t('adminUI.colName')}</th>
                    <th>{t('adminUI.colStudentCode')}</th>
                    <th>{t('adminUI.colRole')}</th>
                    <th>{t('adminUI.colVerification')}</th>
                    <th>{t('adminUI.status')}</th>
                    <th>{t('adminUI.joinedAt')}</th>
                    <th className="actions"><span className="sr-only">{t('adminUI.actions')}</span></th>
                  </tr>
                </thead>
                <tbody>
                  {pager.pageItems.map((u) => {
                    const active = isActive(u);
                    const protectedRow = roleOf(u.roles) === 'ADMIN' || u.id === currentUserId;
                    return (
                      <tr key={u.id} className={active ? '' : 'is-dim'}>
                        <td>
                          <button type="button" className="adm-user-cell adm-row-link" onClick={() => setDetailId(u.id)} aria-label={`${t('adminUI.viewDetail')} ${u.fullName}`}>
                            <Avatar name={u.fullName} src={u.avatarUrl} size={36} />
                            <div>
                              <strong>{u.fullName || '—'}</strong>
                              <small>{u.email}</small>
                            </div>
                          </button>
                        </td>
                        <td className="adm-mono">{u.studentCode || '—'}</td>
                        <td>{roleBadge(u)}</td>
                        <td>{verifyBadge(u)}</td>
                        <td>
                          {active
                            ? <Badge tone="success">{t('adminUI.active')}</Badge>
                            : <Badge tone="danger">{t('adminUI.locked')}</Badge>}
                        </td>
                        <td className="adm-muted">{formatDate(u.createdAt)}</td>
                        <td className="actions">
                          {!protectedRow && (
                            <Btn
                              size="sm"
                              variant={active ? 'ghost' : 'secondary'}
                              className={active ? 'adm-text-danger' : ''}
                              icon={active ? <Lock size={14} aria-hidden="true" /> : <LockOpen size={14} aria-hidden="true" />}
                              onClick={() => setTarget(u)}
                              aria-label={`${active ? t('adminUI.banBtn') : t('adminUI.unbanBtn')} ${u.fullName}`}
                            >
                              {active ? t('adminUI.banBtn') : t('adminUI.unbanBtn')}
                            </Btn>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pagination page={pager.page} totalPages={pager.totalPages} total={pager.total} pageSize={pager.pageSize} onChange={pager.setPage} />
          </>
        )}
      </Card>

      <ConfirmDialog
        open={!!target}
        busy={busy}
        title={target && isActive(target) ? t('adminUI.lockTitle') : t('adminUI.unlockTitle')}
        message={target ? (isActive(target)
          ? t('adminUI.banConfirm', { name: target.fullName || target.email })
          : t('adminUI.unbanConfirm', { name: target.fullName || target.email })) : ''}
        confirmLabel={target && isActive(target) ? t('adminUI.banBtn') : t('adminUI.unbanBtn')}
        tone={target && isActive(target) ? 'danger' : 'primary'}
        withReason={!!target && isActive(target)}
        onCancel={() => setTarget(null)}
        onConfirm={(reason) => void toggleStatus(reason)}
      />

      <Modal
        open={!!detail}
        onClose={() => setDetailId(null)}
        size="drawer"
        title={t('adminUI.userDetail')}
        footer={detail && roleOf(detail.roles) !== 'ADMIN' && detail.id !== currentUserId ? (
          <Btn
            variant={isActive(detail) ? 'danger' : 'primary'}
            icon={isActive(detail) ? <Lock size={15} aria-hidden="true" /> : <LockOpen size={15} aria-hidden="true" />}
            onClick={() => { setDetailId(null); setTarget(detail); }}
          >
            {isActive(detail) ? t('adminUI.lockTitle') : t('adminUI.unlockTitle')}
          </Btn>
        ) : undefined}
      >
        {detail && (
          <>
            <div className="adm-profile">
              <Avatar name={detail.fullName} src={detail.avatarUrl} size={56} />
              <div>
                <strong>{detail.fullName || '—'}</strong>
                <small>{detail.email}</small>
                <div className="adm-profile-badges">
                  {roleBadge(detail)}
                  {isActive(detail) ? <Badge tone="success">{t('adminUI.active')}</Badge> : <Badge tone="danger">{t('adminUI.locked')}</Badge>}
                </div>
              </div>
            </div>
            <dl className="adm-dl">
              <dt>ID</dt><dd className="adm-mono">#{detail.id}</dd>
              <dt>{t('adminUI.colStudentCode')}</dt><dd className="adm-mono">{detail.studentCode || '—'}</dd>
              <dt>{t('adminUI.colVerification')}</dt><dd>{verifyBadge(detail)}</dd>
              <dt>{t('adminUI.colPhone')}</dt><dd>{detail.phone || '—'}</dd>
              {/* Citizen ID is sensitive: show only the last 4 digits. */}
              <dt>{t('adminUI.citizenId')}</dt><dd className="adm-mono">{detail.citizenId ? `••••••••${detail.citizenId.slice(-4)}` : '—'}</dd>
              <dt>{t('adminUI.joinedAt')}</dt><dd>{formatDate(detail.createdAt, true)}</dd>
            </dl>
          </>
        )}
      </Modal>

      <CreateModeratorModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={(u) => {
          admin.patch('users', (list) => [u, ...list]);
          toast('success', t('adminUI.moderatorCreated', { name: u.fullName }));
          setCreateOpen(false);
          void admin.reload(['users', 'accountLogs']);
        }}
      />
    </>
  );
}

const EMPTY_FORM = { fullName: '', email: '', password: '', phone: '', citizenId: '', birthDate: '', permanentAddress: '' };

function CreateModeratorModal({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (u: AdminUserRow) => void }) {
  const { t } = useTranslation();
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState<Partial<Record<keyof typeof EMPTY_FORM, string>>>({});
  const [submitError, setSubmitError] = useState('');
  const [saving, setSaving] = useState(false);

  const set = (k: keyof typeof EMPTY_FORM) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    setErrors((er) => ({ ...er, [k]: undefined }));
  };

  const validate = () => {
    const e: typeof errors = {};
    if (!form.fullName.trim()) e.fullName = t('adminUI.errFieldRequired');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) e.email = t('adminUI.errEmail');
    if (form.password.length < 8 || form.password.length > 32) e.password = t('adminUI.errPassword');
    if (!/^\d{12}$/.test(form.citizenId.trim())) e.citizenId = t('adminUI.errCitizenId');
    if (form.phone && !/^0\d{9}$/.test(form.phone.trim())) e.phone = t('adminUI.errPhone');
    if (!form.permanentAddress.trim()) e.permanentAddress = t('adminUI.errFieldRequired');
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setSubmitError('');
    if (!validate()) return;
    setSaving(true);
    try {
      const payload = Object.fromEntries(Object.entries(form).map(([k, v]) => [k, v.trim() || null]));
      const res = await protectedApi.post<Envelope<AdminUserRow>>(ADMIN_API.moderators, payload);
      setForm(EMPTY_FORM);
      onCreated(res.data.data);
    } catch (err) {
      setSubmitError(errorText(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={t('adminUI.createModeratorTitle')}
      description={t('adminUI.createModeratorDesc')}
      footer={
        <>
          <Btn variant="ghost" onClick={onClose} disabled={saving}>{t('adminUI.cancel')}</Btn>
          <Btn variant="primary" type="submit" form="adm-create-mod" disabled={saving}>{saving ? t('adminUI.processing') : t('adminUI.createModerator')}</Btn>
        </>
      }
    >
      <form id="adm-create-mod" className="adm-form-grid" onSubmit={(e) => void submit(e)} noValidate>
        {submitError && <div className="adm-inline-error full" role="alert">{submitError}</div>}
        <Field label={`${t('adminUI.fullName')} *`} error={errors.fullName}>
          <input value={form.fullName} onChange={set('fullName')} autoComplete="off" maxLength={150} />
        </Field>
        <Field label="Email *" error={errors.email}>
          <input type="email" value={form.email} onChange={set('email')} autoComplete="off" />
        </Field>
        <Field label={`${t('adminUI.password')} *`} error={errors.password} hint={t('adminUI.passwordHint')}>
          <input type="password" value={form.password} onChange={set('password')} autoComplete="new-password" />
        </Field>
        <Field label={t('adminUI.colPhone')} error={errors.phone}>
          <input type="tel" value={form.phone} onChange={set('phone')} inputMode="numeric" />
        </Field>
        <Field label={`${t('adminUI.citizenId')} *`} error={errors.citizenId}>
          <input value={form.citizenId} onChange={set('citizenId')} inputMode="numeric" maxLength={12} />
        </Field>
        <Field label={t('adminUI.birthDate')}>
          <input type="date" value={form.birthDate} onChange={set('birthDate')} />
        </Field>
        <Field label={`${t('adminUI.permanentAddress')} *`} error={errors.permanentAddress} full>
          <textarea rows={2} value={form.permanentAddress} onChange={set('permanentAddress')} />
        </Field>
      </form>
    </Modal>
  );
}
