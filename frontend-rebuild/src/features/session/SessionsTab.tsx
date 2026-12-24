import { useCallback, useState, type ReactElement } from 'react';
import { Monitor, Smartphone, WifiOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { isCurrentSession, protectedApi, sessionGeneration } from './client';
import { type Envelope } from '@/shared/api';
import { useResource } from '@/shared/useResource';
import { Button, Modal } from '@/shared/ui';
import { timeAgo } from '@/features/listings/useSellerActivity';
import { serverErrors } from './settings';

interface Session {
  sessionId: string;
  device: string;
  browser: string;
  ip: string | null;
  location: string | null;
  lastUsedAt: string;
  current: boolean;
}
const MOBILE = /iPhone|iPad|Android/;
const reducedMotion = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export function SessionsTab() {
  const { t, i18n } = useTranslation();
  const resource = useResource(
    useCallback(async (signal: AbortSignal) => {
      const { data } = await protectedApi.get<Envelope<Session[]>>('/api/v1/users/me/sessions', { signal });
      return data.data;
    }, []),
  );
  const [removed, setRemoved] = useState<Set<string>>(new Set());
  const [leaving, setLeaving] = useState<Set<string>>(new Set());
  const [confirm, setConfirm] = useState<Session | 'others' | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ text: string; ok: boolean } | null>(null);
  const sessions = (resource.data || []).filter(s => !removed.has(s.sessionId));

  // Dòng trượt ra (rv-out 0.32s) rồi mới bỏ khỏi danh sách; giảm chuyển động thì bỏ ngay.
  const drop = (ids: string[]) => {
    setLeaving(new Set(ids));
    window.setTimeout(
      () => {
        setRemoved(old => new Set([...old, ...ids]));
        setLeaving(new Set());
      },
      reducedMotion() ? 0 : 320,
    );
  };

  const run = async () => {
    if (!confirm || busy) return;
    setBusy(true);
    setNote(null);
    const origin = sessionGeneration();
    try {
      if (confirm === 'others') {
        await protectedApi.delete('/api/v1/users/me/sessions', { params: { others: true } });
        drop(sessions.filter(s => !s.current).map(s => s.sessionId));
        setNote({ text: t('profile.loggedOutOthers'), ok: true });
      } else {
        await protectedApi.delete(`/api/v1/users/me/sessions/${encodeURIComponent(confirm.sessionId)}`);
        drop([confirm.sessionId]);
        setNote({ text: t('profile.loggedOutOne'), ok: true });
      }
      setConfirm(null);
    } catch (cause) {
      if (isCurrentSession(origin))
        setNote({ text: serverErrors(cause).message || t('profile.sessionError'), ok: false });
      setConfirm(null);
    } finally {
      setBusy(false);
    }
  };

  const dialog = (target: Session | 'others', trigger: ReactElement) => (
    <Modal
      title={target === 'others' ? t('profile.logoutOthersTitle') : t('profile.logoutOneTitle')}
      open={confirm === target}
      onOpenChange={open => {
        if (!busy) setConfirm(open ? target : null);
      }}
      trigger={trigger}
    >
      <p>
        {target === 'others'
          ? t('profile.logoutOthersBody')
          : t('profile.logoutOneBody', { device: `${target.browser} · ${target.device}` })}
      </p>
      <div className="dialog-actions">
        <Button type="button" onClick={() => setConfirm(null)} disabled={busy}>
          {t('profile.cancel')}
        </Button>
        <Button
          type="button"
          className="primary"
          autoFocus
          onClick={() => void run()}
          disabled={busy}
          aria-busy={busy || undefined}
        >
          {busy ? t('profile.loggingOut') : t('nav.signOut')}
        </Button>
      </div>
    </Modal>
  );

  return (
    <div className="card st-panel">
      <div className="rv-head">
        <h1>{t('profile.tabLogins')}</h1>
        {sessions.length > 1 &&
          dialog(
            'others',
            <button className="button sm" type="button">
              {t('profile.logoutOthers')}
            </button>,
          )}
      </div>
      <p className="muted st-lead">{t('profile.loginsLead')}</p>
      {note && (
        <p className={note.ok ? 'st-ok' : 'field-error'} role={note.ok ? 'status' : 'alert'}>
          {note.text}
        </p>
      )}
      {resource.loading ? (
        <p role="status">{t('profile.loadingSessions')}</p>
      ) : resource.error ? (
        <div className="empty" role="alert">
          <WifiOff size={36} aria-hidden="true" />
          <h2>{t('profile.sessionsLoadError')}</h2>
          <p>{t('profile.sessionsLoadHint')}</p>
          <Button onClick={resource.retry}>{t('common.retry')}</Button>
        </div>
      ) : (
        <ul className="st-logins">
          {sessions.map((s, i) => (
            <li
              key={s.sessionId}
              style={{ ['--i' as string]: i }}
              className={leaving.has(s.sessionId) ? 'leaving' : undefined}
            >
              <span className="st-dev" aria-hidden="true">
                {MOBILE.test(s.device) ? <Smartphone size={20} /> : <Monitor size={20} />}
              </span>
              <div>
                <strong>
                  {s.browser} · {s.device}
                </strong>
                {s.current && (
                  <>
                    {' '}
                    <span className="badge-ok">{t('profile.thisDevice')}</span>
                  </>
                )}
                <small className="muted">
                  {[s.location, s.ip, s.current ? t('profile.activeNow') : timeAgo(s.lastUsedAt, i18n.language || 'vi')]
                    .filter(Boolean)
                    .join(' · ')}
                </small>
              </div>
              {!s.current &&
                dialog(
                  s,
                  <button className="button sm" type="button">
                    {t('nav.signOut')}
                  </button>,
                )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
