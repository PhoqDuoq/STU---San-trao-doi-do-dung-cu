import { useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, Check, Eye, EyeOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { clearSession, isCurrentSession, protectedApi, sessionGeneration } from './client';
import { type Envelope } from '@/shared/api';
import { Modal } from '@/shared/ui';
import { flash, passwordChecks, serverErrors, shake, type Profile, type PwRule } from './settings';

const RULES: PwRule[] = ['len', 'upper', 'lower', 'digit'];

function PasswordField({
  label,
  value,
  onChange,
  autoComplete,
  error,
  describedBy,
  maxLength,
}: {
  label: ReactNode;
  value: string;
  onChange: (v: string) => void;
  autoComplete: string;
  error?: string;
  describedBy?: string;
  maxLength?: number;
}) {
  const { t } = useTranslation();
  const [shown, setShown] = useState(false);
  const errorId = useId();
  return (
    <>
      <label>
        {label} <span className="req">*</span>
        <span className="pw">
          <input
            type={shown ? 'text' : 'password'}
            required
            autoComplete={autoComplete}
            maxLength={maxLength}
            value={value}
            onChange={e => onChange(e.target.value)}
            aria-invalid={error ? true : undefined}
            aria-describedby={[error && errorId, describedBy].filter(Boolean).join(' ') || undefined}
          />
          <button
            type="button"
            className="icon-button"
            aria-pressed={shown}
            aria-label={shown ? t('profile.hidePassword') : t('profile.showPassword')}
            onClick={() => setShown(!shown)}
          >
            {shown ? <EyeOff size={20} aria-hidden="true" /> : <Eye size={20} aria-hidden="true" />}
          </button>
        </span>
      </label>
      {error && (
        <p className="field-error" id={errorId}>
          {error}
        </p>
      )}
    </>
  );
}

export function AccountTab({ profile, onSaved }: { profile: Profile; onSaved: (profile: Profile) => void }) {
  const { t } = useTranslation();
  return (
    <div className="st-panel">
      <PasswordCard hasPhone={!!profile.phone} />
      <PhoneSwitch profile={profile} onSaved={onSaved} />
      <div className="card st-danger">
        <div>
          <h2>{t('profile.deleteTitle')}</h2>
        </div>
        <DeleteAccount />
      </div>
    </div>
  );
}

function PasswordCard({ hasPhone }: { hasPhone: boolean }) {
  const { t } = useTranslation();
  const [cur, setCur] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const { checks, passed, ok } = passwordChecks(next);
  const mismatch = !!again && again !== next;
  const ready = ok && !!cur && !!again && !mismatch;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!ready || busy) return;
    setBusy(true);
    setMessage(null);
    setErrors({});
    const origin = sessionGeneration();
    try {
      await protectedApi.put('/api/v1/auth/password', { oldPassword: cur, newPassword: next });
      if (!isCurrentSession(origin)) return;
      setCur('');
      setNext('');
      setAgain('');
      setMessage({ text: t('profile.passwordChanged'), ok: true });
    } catch (cause) {
      if (!isCurrentSession(origin)) return;
      const { fields, message: text } = serverErrors(cause);
      setErrors(fields);
      if (!Object.keys(fields).length) setMessage({ text, ok: false });
      requestAnimationFrame(() => form.current?.querySelectorAll('[aria-invalid="true"]').forEach(shake));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="card post-form" ref={form} noValidate onSubmit={submit}>
      <h1>{t('profile.changePassword')}</h1>
      {!hasPhone && (
        <p className="st-alert">
          <AlertTriangle size={20} aria-hidden="true" />
          <span>
            {t('profile.phoneAlertBefore')} <Link to="?tab=profile">{t('profile.tabProfileShort')}</Link>{' '}
            {t('profile.phoneAlertAfter')}
          </span>
        </p>
      )}
      <PasswordField
        label={t('profile.currentPassword')}
        value={cur}
        onChange={v => {
          setCur(v);
          setErrors(x => ({ ...x, oldPassword: '' }));
        }}
        autoComplete="current-password"
        error={errors.oldPassword}
      />
      <PasswordField
        label={t('profile.newPassword')}
        value={next}
        onChange={v => {
          setNext(v);
          setErrors(x => ({ ...x, newPassword: '' }));
          setMessage(null);
        }}
        autoComplete="new-password"
        maxLength={32}
        describedBy="st-rules"
        error={errors.newPassword}
      />
      <div className="st-meter" data-n={next ? passed : 0} aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </div>
      <ul className="st-rules" id="st-rules" aria-live="polite">
        {RULES.map(rule => (
          <li key={rule} className={checks[rule] ? 'ok' : ''}>
            <Check size={16} aria-hidden="true" />
            {t(`profile.rule_${rule}`)}
            <span className="sr-only">{checks[rule] ? t('profile.ruleMet') : t('profile.ruleUnmet')}</span>
          </li>
        ))}
      </ul>
      <PasswordField
        label={t('profile.confirmPassword')}
        value={again}
        onChange={setAgain}
        autoComplete="new-password"
        maxLength={32}
        error={mismatch ? t('profile.confirmMismatch') : undefined}
      />
      {message && (
        <p className={message.ok ? 'st-ok' : 'field-error'} role={message.ok ? 'status' : 'alert'}>
          {message.text}
        </p>
      )}
      <div>
        <button className="button primary st-pass-btn" disabled={!ready || busy} aria-busy={busy || undefined}>
          {busy ? t('profile.updatingPassword') : t('profile.updatePassword')}
        </button>
      </div>
    </form>
  );
}

function PhoneSwitch({ profile, onSaved }: { profile: Profile; onSaved: (profile: Profile) => void }) {
  const { t } = useTranslation();
  const [on, setOn] = useState(profile.showPhone);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ text: string; ok: boolean } | null>(null);
  const card = useRef<HTMLDivElement>(null);
  const toggle = async (value: boolean) => {
    setOn(value);
    setBusy(true);
    setNote(null);
    const origin = sessionGeneration();
    try {
      const { data } = await protectedApi.put<Envelope<Profile>>('/api/v1/users/me', { showPhone: value });
      if (!isCurrentSession(origin)) return;
      onSaved(data.data);
      setNote({ text: value ? t('profile.phoneShown') : t('profile.phoneHidden'), ok: true });
      flash(card.current);
    } catch (cause) {
      if (!isCurrentSession(origin)) return;
      setOn(!value); // lỗi thì trả công tắc về trạng thái cũ
      const { fields, message } = serverErrors(cause);
      setNote({ text: fields.showPhone || message, ok: false });
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="card st-toggle" ref={card}>
      <div>
        <h2 id="st-call-label">{t('profile.callTitle')}</h2>
        <p className="muted" id="st-call-desc">
          {t('profile.callDesc')}
        </p>
        {note && (
          <p className={note.ok ? 'st-ok' : 'field-error'} role={note.ok ? 'status' : 'alert'}>
            {note.text}
          </p>
        )}
      </div>
      <input
        type="checkbox"
        className="switch"
        role="switch"
        checked={on}
        disabled={busy}
        aria-labelledby="st-call-label"
        aria-describedby="st-call-desc"
        onChange={e => void toggle(e.target.checked)}
      />
    </div>
  );
}

function DeleteAccount() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [general, setGeneral] = useState('');
  const [busy, setBusy] = useState(false);

  const change = (value: boolean) => {
    if (busy) return;
    setOpen(value);
    if (value) {
      setPassword('');
      setErrors({});
      setGeneral('');
    }
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!password || busy) return;
    setBusy(true);
    setErrors({});
    setGeneral('');
    const origin = sessionGeneration();
    try {
      await protectedApi.delete('/api/v1/users/me', { data: { password } });
      clearSession(origin); // như đăng xuất: mọi phiên đã bị thu hồi ở server
      navigate('/', { replace: true, state: { toast: t('profile.deletedToast'), bye: true } });
    } catch (cause) {
      if (!isCurrentSession(origin)) return;
      const { fields, message } = serverErrors(cause);
      setErrors(fields);
      setGeneral(Object.keys(fields).length ? '' : message);
      setBusy(false);
    }
  };

  return (
    <Modal
      title={t('profile.deleteDialogTitle')}
      open={open}
      onOpenChange={change}
      trigger={
        <button type="button" className="button danger-btn">
          {t('profile.deleteTitle')}
        </button>
      }
    >
      <form className="st-del post-form" noValidate onSubmit={submit}>
        <p className="st-del-lead">
          <AlertTriangle size={20} aria-hidden="true" />
          <span>{t('profile.deleteDialogLead')}</span>
        </p>
        <PasswordField
          label={t('profile.currentPassword')}
          value={password}
          onChange={v => {
            setPassword(v);
            setErrors(x => ({ ...x, password: '' }));
          }}
          autoComplete="current-password"
          error={errors.password}
        />
        {general && (
          <p className="field-error" role="alert">
            {general}
          </p>
        )}
        <div className="dialog-actions">
          <button type="button" className="button" autoFocus onClick={() => change(false)} disabled={busy}>
            {t('profile.keepAccount')}
          </button>
          <button
            type="submit"
            className={`button st-del-btn ${busy ? 'busy' : ''}`}
            disabled={!password || busy}
            aria-busy={busy || undefined}
          >
            {busy ? t('profile.deleting') : t('profile.deleteConfirm')}
          </button>
        </div>
      </form>
    </Modal>
  );
}
