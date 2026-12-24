import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Trash2 } from 'lucide-react';
import { protectedApi } from '@/features/session/client';
import { errorText, type Envelope } from '@/shared/api';
import { useResource } from '@/shared/useResource';
import {
  Btn,
  Card,
  ConfirmDialog,
  EmptyState,
  PageHeader,
  Pagination,
  Switch,
  TableSkeleton,
  formatDate,
  usePagination,
  useToast,
} from '../adminUi';
import { ADMIN_API, type AdminDataApi } from '../useAdminData';

interface Preview {
  autoEnabled: boolean;
  /** Cron của Spring: "0 phút giờ ngày tháng thứ". */
  cron: string;
  nextRun: string;
  users: { id: number; fullName: string; email: string; lockedAt: string }[];
  listings: { id: number; title: string; sellerId: number; hiddenAt: string }[];
}

/** Một tần suất duy nhất quyết định cần chọn gì, để không ghép được lịch mâu thuẫn như "mọi ngày" + "tháng 3". */
export type Freq = 'daily' | 'weekly' | 'monthly' | 'yearly';
export interface Schedule {
  freq: Freq;
  day: string;
  month: string;
  time: string;
}

const WEEKDAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
const FREQS: Freq[] = ['daily', 'weekly', 'monthly', 'yearly'];
const START: Record<Freq, Pick<Schedule, 'day' | 'month'>> = {
  daily: { day: '*', month: '*' },
  weekly: { day: 'MON', month: '*' },
  monthly: { day: '1', month: '*' },
  yearly: { day: '1', month: '1' },
};

export function fromCron(cron: string): Schedule {
  const [, minute, hour, day, month, weekday] = cron.split(' ');
  const time = `${hour.padStart(2, '0')}:${minute.padStart(2, '0')}`;
  if (weekday !== '*' && weekday !== '?') return { freq: 'weekly', day: weekday, month: '*', time };
  if (day === '*' || day === '?') return { freq: 'daily', day: '*', month: '*', time };
  return month === '*' ? { freq: 'monthly', day, month, time } : { freq: 'yearly', day, month, time };
}

export function toCron({ freq, day, month, time }: Schedule): string {
  const [hour, minute] = time.split(':').map(Number);
  const at = `0 ${minute} ${hour}`;
  if (freq === 'daily') return `${at} * * *`;
  if (freq === 'weekly') return `${at} * * ${day}`;
  return `${at} ${day} ${freq === 'yearly' ? month : '*'} *`;
}

/** Hằng tháng chỉ cho tới 28 để tháng nào cũng có ngày đó; cần muộn hơn thì chọn "Ngày cuối tháng". */
const daysIn = (month: string) => (month === '*' ? 28 : new Date(2026, Number(month), 0).getDate());

export function CleanupPanel({ admin }: { admin: AdminDataApi }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [edited, setEdited] = useState<Schedule | null>(null);
  const { data, loading, error, retry } = useResource(
    useCallback(
      (signal: AbortSignal) =>
        protectedApi.get<Envelope<Preview>>(ADMIN_API.cleanup, { signal }).then(r => r.data.data),
      [],
    ),
  );
  const rows = [
    ...(data?.users ?? []).map(u => ({
      key: `u${u.id}`,
      kind: t('adminUI.cleanupUser'),
      name: u.fullName,
      sub: u.email,
      at: u.lockedAt,
    })),
    ...(data?.listings ?? []).map(l => ({
      key: `l${l.id}`,
      kind: t('adminUI.cleanupListing'),
      name: l.title,
      sub: `#${l.id}`,
      at: l.hiddenAt,
    })),
  ];
  const pager = usePagination(rows);
  const last = admin.data.accountLogs
    .filter(l => l.actionType === 'DATABASE_CLEANUP')
    .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))[0];

  const act = async (request: () => Promise<string>) => {
    setBusy(true);
    try {
      toast('success', await request());
    } catch (err) {
      toast('error', errorText(err));
    } finally {
      setBusy(false);
      setConfirming(false);
      retry();
      void admin.reload(['accountLogs', 'users']);
    }
  };
  const run = () =>
    act(async () => {
      const { users, listings, failed } = (
        await protectedApi.post<Envelope<{ users: number; listings: number; failed: number }>>(
          ADMIN_API.cleanup,
          undefined,
          { timeout: 120000 },
        )
      ).data.data;
      return t(failed ? 'adminUI.cleanupPartly' : 'adminUI.cleanupDone', { users, listings, failed });
    });
  const schedule = edited ?? (data ? fromCron(data.cron) : { freq: 'daily' as Freq, day: '*', month: '*', time: '' });
  const changed = !!data && !!schedule.time && toCron(schedule) !== data.cron;
  const setMonth = (month: string) =>
    setEdited({ ...schedule, month, day: Number(schedule.day) > daysIn(month) ? 'L' : schedule.day });
  const saveAuto = (enabled: boolean) =>
    act(async () => {
      await protectedApi.put(`${ADMIN_API.cleanup}/auto`, undefined, { params: { enabled, cron: toCron(schedule) } });
      return t(enabled ? 'adminUI.cleanupAutoOn' : 'adminUI.cleanupAutoOff');
    });

  return (
    <>
      <PageHeader
        actions={
          <Btn
            variant="danger"
            icon={<Trash2 size={16} aria-hidden="true" />}
            disabled={busy || !rows.length}
            onClick={() => setConfirming(true)}
          >
            {t('adminUI.cleanupNow')}
          </Btn>
        }
      />
      <Card>
        <div className="adm-switch-row" style={{ flexWrap: 'wrap' }}>
          <div>
            <strong>{t('adminUI.cleanupAuto')}</strong>
            {data?.autoEnabled && <small>{t('adminUI.cleanupNext', { at: formatDate(data.nextRun, true) })}</small>}
            <small>
              {last
                ? t('adminUI.cleanupLast', { at: formatDate(last.createdAt, true), details: last.details })
                : t('adminUI.cleanupNever')}
            </small>
          </div>
          <span className="adm-switch-cell" style={{ flexWrap: 'wrap' }}>
            {changed && (
              <Btn size="sm" variant="primary" disabled={busy} onClick={() => void saveAuto(data.autoEnabled)}>
                {t('adminUI.cleanupSaveSchedule')}
              </Btn>
            )}
            <select
              className="adm-select"
              value={schedule.freq}
              disabled={busy || !data}
              onChange={e => {
                const freq = e.target.value as Freq;
                setEdited({ ...schedule, freq, ...START[freq] });
              }}
              aria-label={t('adminUI.cleanupFreq')}
            >
              {FREQS.map(f => (
                <option key={f} value={f}>
                  {t(`adminUI.cleanupFreqs.${f}`)}
                </option>
              ))}
            </select>
            {schedule.freq === 'yearly' && (
              <select
                className="adm-select"
                value={schedule.month}
                disabled={busy || !data}
                onChange={e => setMonth(e.target.value)}
                aria-label={t('adminUI.cleanupMonth')}
              >
                {Array.from({ length: 12 }, (_, i) => (
                  <option key={i} value={String(i + 1)}>
                    {t('adminUI.cleanupMonthN', { n: i + 1 })}
                  </option>
                ))}
              </select>
            )}
            {schedule.freq === 'weekly' && (
              <select
                className="adm-select"
                value={schedule.day}
                disabled={busy || !data}
                onChange={e => setEdited({ ...schedule, day: e.target.value })}
                aria-label={t('adminUI.cleanupDay')}
              >
                {WEEKDAYS.map(d => (
                  <option key={d} value={d}>
                    {t(`adminUI.cleanupWeekday.${d}`)}
                  </option>
                ))}
              </select>
            )}
            {(schedule.freq === 'monthly' || schedule.freq === 'yearly') && (
              <select
                className="adm-select"
                value={schedule.day}
                disabled={busy || !data}
                onChange={e => setEdited({ ...schedule, day: e.target.value })}
                aria-label={t('adminUI.cleanupDay')}
              >
                {Array.from({ length: daysIn(schedule.month) }, (_, i) => (
                  <option key={i} value={String(i + 1)}>
                    {t('adminUI.cleanupDayN', { n: i + 1 })}
                  </option>
                ))}
                <option value="L">{t('adminUI.cleanupLastDay')}</option>
              </select>
            )}
            <input
              className="adm-select"
              type="time"
              required
              value={schedule.time}
              disabled={busy || !data}
              onChange={e => setEdited({ ...schedule, time: e.target.value })}
              aria-label={t('adminUI.cleanupAt')}
            />
            <Switch
              checked={!!data?.autoEnabled}
              disabled={busy || !data || !schedule.time}
              onChange={() => void saveAuto(!data?.autoEnabled)}
              label={t('adminUI.cleanupAuto')}
            />
          </span>
        </div>
      </Card>
      <Card flush title={t('adminUI.cleanupDue', { count: rows.length })}>
        {error && (
          <div className="adm-inline-error" role="alert">
            {error}
          </div>
        )}
        {loading && !data ? (
          <TableSkeleton cols={3} />
        ) : !rows.length ? (
          !error && <EmptyState title={t('adminUI.cleanupEmpty')} />
        ) : (
          <>
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>{t('adminUI.cleanupKind')}</th>
                    <th>{t('adminUI.colTarget')}</th>
                    <th>{t('adminUI.cleanupSince')}</th>
                  </tr>
                </thead>
                <tbody>
                  {pager.pageItems.map(r => (
                    <tr key={r.key}>
                      <td>{r.kind}</td>
                      <td>
                        {r.name} <span className="adm-muted">{r.sub}</span>
                      </td>
                      <td className="adm-muted adm-nowrap">{formatDate(r.at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination
              page={pager.page}
              totalPages={pager.totalPages}
              total={pager.total}
              pageSize={pager.pageSize}
              onChange={pager.setPage}
            />
          </>
        )}
      </Card>
      <ConfirmDialog
        open={confirming}
        title={t('adminUI.cleanupNow')}
        message={t('adminUI.cleanupConfirm', { users: data?.users.length ?? 0, listings: data?.listings.length ?? 0 })}
        confirmLabel={t('adminUI.cleanupConfirmBtn')}
        busy={busy}
        onCancel={() => setConfirming(false)}
        onConfirm={() => void run()}
      />
    </>
  );
}
