import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { protectedApi } from '@/features/session/client';
import { errorText, type Envelope } from '@/shared/api';
import {
  Avatar, Badge, Btn, Card, ConfirmDialog, EmptyState, Gap, Modal, PageHeader, Pagination,
  SearchInput, Segmented, TableSkeleton, Toolbar, formatDate, usePagination, useToast, useUrlParam,
} from '../adminUi';
import { ADMIN_API, type AdminDataApi } from '../useAdminData';
import type { AdminUserRow } from './types';
import { fold, roleOf } from './status';

const statusOf = (u: AdminUserRow) => {
  const s = (u.accountStatus || '').toUpperCase();
  // DELETED = chủ tài khoản tự ngừng dùng, không phải khoá vì vi phạm.
  return s === 'ACTIVE' || s === 'DELETED' ? s : 'LOCKED';
};

export function UsersPanel({ admin }: { admin: AdminDataApi }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [status, setStatus] = useUrlParam('status', 'ALL');
  const [verify, setVerify] = useUrlParam('verify');
  const [query, setQuery] = useUrlParam('q');
  const [target, setTarget] = useState<AdminUserRow | null>(null);
  const [permanent, setPermanent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [detailId, setDetailId] = useState<number | null>(null);

  // Nhân sự có màn Kiểm duyệt viên riêng; ở đây chỉ tài khoản sinh viên.
  const students = useMemo(() => admin.data.users.filter((u) => roleOf(u.roles) === 'STUDENT'), [admin.data.users]);
  const detail = students.find((u) => u.id === detailId) ?? null;
  const listingsOf = useMemo(() => new Map((admin.data.listingStats?.bySeller || []).map((s) => [s.sellerId, s.count])), [admin.data.listingStats]);

  const hits = useMemo(() => {
    const q = fold(query.trim());
    return students.filter((u) => (!verify || (u.verificationStatus || 'UNVERIFIED').toUpperCase() === verify)
      && (!q || fold(`${u.fullName} ${u.email} ${u.studentCode} ${u.phone} ${u.id}`).includes(q)));
  }, [students, query, verify]);
  const shown = status === 'ALL' ? hits : hits.filter((u) => statusOf(u) === status);
  const pager = usePagination(shown, 12, `${status}|${verify}|${query}`);

  const openLock = (u: AdminUserRow) => { setPermanent(false); setTarget(u); };

  const toggleStatus = async (reason: string) => {
    if (!target) return;
    const activate = statusOf(target) !== 'ACTIVE';
    setBusy(true);
    try {
      const res = await protectedApi.patch<Envelope<AdminUserRow>>(ADMIN_API.userStatus(target.id), null, {
        params: { active: activate, ...(reason ? { reason } : {}), ...(!activate && permanent ? { permanent } : {}) },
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

  const statusBadge = (u: AdminUserRow) => {
    const s = statusOf(u);
    if (s === 'ACTIVE') return <Badge tone="success">{t('adminUI.active')}</Badge>;
    if (s === 'DELETED') return <Badge tone="neutral">{t('adminUI.selfDeactivated')}</Badge>;
    return <Badge tone="danger">{t('adminUI.locked')}</Badge>;
  };

  const verifyBadge = (u: AdminUserRow) => {
    const v = (u.verificationStatus || '').toUpperCase();
    if (v === 'VERIFIED') return <Badge tone="success">{t('adminUI.verified')}</Badge>;
    if (v === 'PENDING') return <Badge tone="warning">{t('adminUI.verifyPending')}</Badge>;
    if (v === 'REJECTED') return <Badge tone="danger">{t('adminUI.rejected')}</Badge>;
    return <Badge tone="neutral">{t('adminUI.notVerified')}</Badge>;
  };

  const lockBtn = (u: AdminUserRow) => {
    const s = statusOf(u);
    if (s === 'DELETED') return <Gap />;
    const lock = s === 'ACTIVE';
    return (
      <Btn size="sm" className={lock ? 'adm-btn-outline-danger' : ''} onClick={() => openLock(u)} aria-label={`${lock ? t('adminUI.banBtn') : t('adminUI.unbanBtn')} ${u.fullName}`}>
        {lock ? t('adminUI.banBtn') : t('adminUI.unbanBtn')}
      </Btn>
    );
  };

  const loading = admin.isLoading('users');
  const locking = !!target && statusOf(target) === 'ACTIVE';

  return (
    <>
      <PageHeader description={t('adminUI.usersSubtitle')} />

      <Card flush>
        <Segmented
          label={t('adminUI.status')}
          value={status}
          onChange={setStatus}
          options={[
            { value: 'ALL', label: t('adminUI.all'), count: hits.length },
            { value: 'ACTIVE', label: t('adminUI.active'), count: hits.filter((u) => statusOf(u) === 'ACTIVE').length },
            { value: 'LOCKED', label: t('adminUI.locked'), count: hits.filter((u) => statusOf(u) === 'LOCKED').length },
            { value: 'DELETED', label: t('adminUI.selfDeactivated'), count: hits.filter((u) => statusOf(u) === 'DELETED').length },
          ]}
        />
        <Toolbar>
          <SearchInput value={query} onChange={setQuery} placeholder={t('adminUI.searchUsers')} />
          <select className="adm-select" value={verify} onChange={(e) => setVerify(e.target.value)} aria-label={t('adminUI.colVerification')}>
            <option value="">{t('adminUI.verifyAll')}</option>
            <option value="VERIFIED">{t('adminUI.verified')}</option>
            <option value="PENDING">{t('adminUI.verifyPending')}</option>
            <option value="REJECTED">{t('adminUI.rejected')}</option>
            <option value="UNVERIFIED">{t('adminUI.notVerified')}</option>
          </select>
        </Toolbar>

        {admin.errors.users && <div className="adm-inline-error" role="alert">{admin.errors.users}</div>}

        {loading && !students.length ? <TableSkeleton cols={6} /> : shown.length === 0 ? (
          <EmptyState title={t('adminUI.noData')} description={query ? t('adminUI.tryAnotherKeyword') : undefined} />
        ) : (
          <>
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>{t('adminUI.colStudent')}</th>
                    <th>{t('adminUI.colStudentCode')}</th>
                    <th>{t('adminUI.colVerification')}</th>
                    <th>{t('adminUI.status')}</th>
                    <th className="num">{t('adminUI.listingCol')}</th>
                    <th>{t('adminUI.joinedAt')}</th>
                    <th><span className="sr-only">{t('adminUI.actions')}</span></th>
                  </tr>
                </thead>
                <tbody>
                  {pager.pageItems.map((u) => (
                    <tr key={u.id}>
                      <td data-label={t('adminUI.colStudent')}>
                        <div className="adm-who">
                          <Avatar name={u.fullName} src={u.avatarUrl} size={32} off={statusOf(u) !== 'ACTIVE'} />
                          <div><strong>{u.fullName || '—'}</strong><small>{u.email}</small></div>
                        </div>
                      </td>
                      <td data-label={t('adminUI.colStudentCode')}>{u.studentCode || '—'}</td>
                      <td data-label={t('adminUI.colVerification')}>{verifyBadge(u)}</td>
                      <td data-label={t('adminUI.status')}>{statusBadge(u)}</td>
                      <td data-label={t('adminUI.listingCol')} className="num">{admin.data.listingStats ? listingsOf.get(u.id) || 0 : '—'}</td>
                      <td data-label={t('adminUI.joinedAt')} className="adm-nowrap">{formatDate(u.createdAt)}</td>
                      <td>
                        <div className="adm-row">
                          <Btn size="sm" onClick={() => setDetailId(u.id)} aria-label={`${t('adminUI.viewDetail')} ${u.fullName}`}>{t('adminUI.detail')}</Btn>
                          {lockBtn(u)}
                        </div>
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

      <ConfirmDialog
        open={!!target}
        busy={busy}
        title={locking ? t('adminUI.lockTitleOf', { name: target?.fullName || target?.email }) : t('adminUI.unlockTitleOf', { name: target?.fullName || target?.email })}
        message={locking ? (
          <>
            <p>{t('adminUI.lockWarning')}</p>
            <fieldset className="adm-choice">
              <legend>{t('adminUI.lockKind')}</legend>
              <label><input type="radio" name="lock-kind" checked={!permanent} onChange={() => setPermanent(false)} /> {t('adminUI.lockTemporary')}</label>
              <label><input type="radio" name="lock-kind" checked={permanent} onChange={() => setPermanent(true)} /> {t('adminUI.lockPermanent')}</label>
            </fieldset>
          </>
        ) : t('adminUI.unbanConfirm', { name: target?.fullName || target?.email })}
        confirmLabel={locking ? t('adminUI.banBtn') : t('adminUI.unbanBtn')}
        tone={locking ? 'danger' : 'primary'}
        requireReason={locking}
        onCancel={() => setTarget(null)}
        onConfirm={(reason) => void toggleStatus(reason)}
      />

      <Modal
        open={!!detail}
        onClose={() => setDetailId(null)}
        size="drawer"
        title={t('adminUI.userDetail')}
        footer={detail && statusOf(detail) !== 'DELETED' ? (
          <Btn
            variant={statusOf(detail) === 'ACTIVE' ? 'danger' : 'primary'}
            onClick={() => { setDetailId(null); openLock(detail); }}
          >
            {statusOf(detail) === 'ACTIVE' ? t('adminUI.lockTitle') : t('adminUI.unlockTitle')}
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
                <div className="adm-profile-badges">{statusBadge(detail)}</div>
              </div>
            </div>
            <dl className="adm-dl">
              <dt>ID</dt><dd>#{detail.id}</dd>
              <dt>{t('adminUI.colStudentCode')}</dt><dd>{detail.studentCode || '—'}</dd>
              <dt>{t('adminUI.colVerification')}</dt><dd>{verifyBadge(detail)}</dd>
              <dt>{t('adminUI.listingCol')}</dt><dd>{admin.data.listingStats ? listingsOf.get(detail.id) || 0 : '—'}</dd>
              <dt>{t('adminUI.colPhone')}</dt><dd>{detail.phone || '—'}</dd>
              {/* Citizen ID is sensitive: show only the last 4 digits. */}
              <dt>{t('adminUI.citizenId')}</dt><dd>{detail.citizenId ? `••••••••${detail.citizenId.slice(-4)}` : '—'}</dd>
              <dt>{t('adminUI.joinedAt')}</dt><dd>{formatDate(detail.createdAt, true)}</dd>
            </dl>
          </>
        )}
      </Modal>
    </>
  );
}
