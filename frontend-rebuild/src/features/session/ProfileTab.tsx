import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Camera, Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { isCurrentSession, protectedApi, sessionGeneration } from './client';
import { type Envelope } from '@/shared/api';
import { useResource } from '@/shared/useResource';
import {
  AVATAR_MAX,
  AVATAR_TYPES,
  HANDLE_RE,
  PHONE_RE,
  handleUnlockDate,
  serverErrors,
  shake,
  words,
  type Profile,
} from './settings';

type Field = 'fullName' | 'phone' | 'faculty' | 'bio' | 'handle' | 'avatar';
const formOf = (p: Profile) => ({
  fullName: p.fullName,
  phone: p.phone || '',
  faculty: p.faculty || '',
  bio: p.bio || '',
  handle: p.handle || '',
});
const dateText = (d: Date) => d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });

export function ProfileTab({ profile, onSaved }: { profile: Profile; onSaved: (profile: Profile) => void }) {
  const { t } = useTranslation();
  const [form, setForm] = useState(() => formOf(profile));
  // Ảnh mới chỉ xem trước; tải lên khi bấm "Lưu thay đổi".
  const [avatar, setAvatar] = useState<{ file: File | null; preview: string | null; remove: boolean }>({
    file: null,
    preview: null,
    remove: false,
  });
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [general, setGeneral] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [swap, setSwap] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);
  const mounted = useRef(true);
  const faculties = useResource(
    useCallback(async (signal: AbortSignal) => {
      const { data } = await protectedApi.get<Envelope<string[]>>('/api/v1/users/faculties', { signal });
      return data.data;
    }, []),
  );

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(
    () => () => {
      if (avatar.preview) URL.revokeObjectURL(avatar.preview);
    },
    [avatar.preview],
  );
  useEffect(() => {
    if (!done) return;
    const id = window.setTimeout(() => setDone(false), 1800);
    return () => window.clearTimeout(id);
  }, [done]);

  const lockedUntil = handleUnlockDate(profile.handleChangedAt);
  const shownAvatar = avatar.preview ?? (avatar.remove ? null : profile.avatarUrl);
  const set = (key: keyof ReturnType<typeof formOf>) => (e: { target: { value: string } }) => {
    setForm(f => ({ ...f, [key]: e.target.value }));
    setDone(false);
  };
  const describe = (key: Field, hint?: string) => ({
    'aria-invalid': errors[key] ? true : undefined,
    'aria-describedby': [errors[key] && `st-err-${key}`, hint].filter(Boolean).join(' ') || undefined,
  });
  const err = (key: Field) =>
    errors[key] && (
      <p className="field-error" id={`st-err-${key}`}>
        {errors[key]}
      </p>
    );

  const pickAvatar = (file: File | undefined) => {
    if (!file) return;
    if (!AVATAR_TYPES.includes(file.type)) {
      setErrors(e => ({ ...e, avatar: t('profile.avatarType') }));
      return;
    }
    if (file.size > AVATAR_MAX) {
      setErrors(e => ({ ...e, avatar: t('profile.avatarSize') }));
      return;
    }
    setErrors(e => ({ ...e, avatar: undefined }));
    setAvatar({ file, preview: URL.createObjectURL(file), remove: false });
    setSwap(n => n + 1);
    setDone(false);
  };

  const showErrors = (next: Partial<Record<Field, string>>) => {
    setErrors(next);
    requestAnimationFrame(() => {
      formRef.current?.querySelectorAll('[aria-invalid="true"]').forEach(shake);
      formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
    });
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setGeneral('');
    const phone = form.phone.replace(/\s/g, '');
    const handleChanged = form.handle.trim() !== (profile.handle || '');
    const invalid: Partial<Record<Field, string>> = {};
    const name = form.fullName.trim();
    if (name.length < 2 || name.length > 50) invalid.fullName = t('profile.nameRule');
    if (!PHONE_RE.test(phone)) invalid.phone = t('profile.phoneRule');
    if (words(form.bio) > 60) invalid.bio = t('profile.bioRule');
    if (handleChanged && !HANDLE_RE.test(form.handle.trim())) invalid.handle = t('profile.handleRule');
    if (Object.keys(invalid).length) {
      showErrors(invalid);
      return;
    }

    setBusy(true);
    const origin = sessionGeneration();
    try {
      let { data } = await protectedApi.put<Envelope<Profile>>('/api/v1/users/me', {
        fullName: name,
        phone,
        faculty: form.faculty,
        bio: form.bio.trim(),
        ...(handleChanged ? { handle: form.handle.trim() } : {}),
      });
      if (avatar.file) {
        const body = new FormData();
        body.append('file', avatar.file);
        ({ data } = await protectedApi.post<Envelope<Profile>>('/api/v1/users/me/avatar', body));
      } else if (avatar.remove && profile.avatarUrl) {
        ({ data } = await protectedApi.delete<Envelope<Profile>>('/api/v1/users/me/avatar'));
      }
      if (!mounted.current || !isCurrentSession(origin)) return;
      onSaved(data.data);
      setForm(formOf(data.data));
      setAvatar({ file: null, preview: null, remove: false });
      setErrors({});
      setDone(true);
      window.dispatchEvent(
        new CustomEvent('stu:profile-updated', {
          detail: { fullName: data.data.fullName, avatarUrl: data.data.avatarUrl },
        }),
      );
    } catch (cause) {
      if (!mounted.current || !isCurrentSession(origin)) return;
      const { fields, message } = serverErrors(cause);
      if (Object.keys(fields).length) showErrors(fields);
      else setGeneral(message);
    } finally {
      if (mounted.current) setBusy(false);
    }
  };

  const reset = () => {
    setForm(formOf(profile));
    setAvatar({ file: null, preview: null, remove: false });
    setErrors({});
    setGeneral('');
    setDone(false);
  };
  const facultyOptions = [...new Set([...(faculties.data || []), ...(profile.faculty ? [profile.faculty] : [])])];

  return (
    <form
      className="card post-form st-panel"
      ref={formRef}
      noValidate
      onSubmit={submit}
      onReset={e => {
        e.preventDefault();
        reset();
      }}
    >
      <h1>{t('profile.personalTitle')}</h1>
      <fieldset className="st-avatar">
        <legend className="sr-only">{t('profile.avatar')}</legend>
        <label className="st-av-pick" title={t('profile.changeAvatar')}>
          <span
            key={swap}
            className={`avatar st-av ${shownAvatar ? 'has-img' : ''} ${swap ? 'swap' : ''}`}
            style={shownAvatar ? { backgroundImage: `url("${shownAvatar}")` } : undefined}
            aria-hidden="true"
          >
            {profile.fullName.trim().charAt(0).toUpperCase()}
          </span>
          <span className="st-av-cam" aria-hidden="true">
            <Camera size={16} />
          </span>
          <input
            id="st-av-input"
            type="file"
            className="sr-only"
            accept={AVATAR_TYPES.join(',')}
            {...describe('avatar', 'st-av-hint')}
            onChange={e => {
              pickAvatar(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          <span className="sr-only">{t('profile.pickAvatar')}</span>
        </label>
        <div>
          <strong>{t('profile.avatar')}</strong>
          <p className="muted" id="st-av-hint">
            {t('profile.avatarHint')}
          </p>
          <div className="st-av-actions">
            <label className="button sm" htmlFor="st-av-input">
              {t('profile.uploadAvatar')}
            </label>
            {shownAvatar && (
              <button
                type="button"
                className="link-btn"
                onClick={() => {
                  setAvatar({ file: null, preview: null, remove: true });
                  setSwap(n => n + 1);
                  setDone(false);
                }}
              >
                {t('profile.removeAvatar')}
              </button>
            )}
          </div>
          {err('avatar')}
        </div>
      </fieldset>

      <label>
        {t('profile.fullName')} <span className="req">*</span>
        <input
          name="fullName"
          maxLength={50}
          required
          autoComplete="name"
          value={form.fullName}
          onChange={set('fullName')}
          {...describe('fullName')}
        />
      </label>
      {err('fullName')}
      <label>
        {t('profile.phone')} <span className="req">*</span>
        <input
          name="phone"
          type="tel"
          required
          inputMode="tel"
          autoComplete="tel"
          placeholder={t('profile.phonePlaceholder')}
          value={form.phone}
          onChange={set('phone')}
          {...describe('phone')}
        />
      </label>
      {err('phone')}
      <label>
        {t('profile.faculty')}
        <select name="faculty" value={form.faculty} onChange={set('faculty')} {...describe('faculty')}>
          <option value="">{t('profile.noFaculty')}</option>
          {facultyOptions.map(f => (
            <option key={f} value={f}>
              {f}
            </option>
          ))}
        </select>
      </label>
      {err('faculty')}
      <label>
        {t('profile.bio')}
        <textarea
          name="bio"
          rows={3}
          maxLength={500}
          placeholder={t('profile.bioPlaceholder')}
          value={form.bio}
          onChange={set('bio')}
          {...describe('bio', 'st-bio-count')}
        />
      </label>
      <p className="hint" id="st-bio-count">
        {t('profile.bioCount', { count: words(form.bio) })}
      </p>
      {err('bio')}
      <label>
        {t('profile.handle')}
        <input
          name="handle"
          maxLength={30}
          placeholder="ten-goi-nho"
          autoComplete="off"
          spellCheck={false}
          value={form.handle}
          disabled={!!lockedUntil}
          onChange={set('handle')}
          {...describe('handle', 'st-handle-hint')}
        />
      </label>
      <p className="st-url" id="st-handle-hint">
        {window.location.host}/u/<strong>{form.handle.trim() || 'ten-goi-nho'}</strong>
        <br />
        <span className="muted">
          {lockedUntil ? t('profile.handleLocked', { date: dateText(lockedUntil) }) : t('profile.handleNote')}
        </span>
      </p>
      {err('handle')}

      <h2 className="st-sub">{t('profile.securityInfo')}</h2>
      <p className="muted st-lead">{t('profile.securityLead')}</p>
      <div className="st-readonly">
        <label>
          {t('profile.studentEmail')}
          <input value={profile.email} readOnly />
        </label>
        {profile.verificationStatus === 'VERIFIED' && (
          <span className="badge-ok">
            <Check size={14} aria-hidden="true" />
            {t('profile.verified')}
          </span>
        )}
      </div>
      <div className="st-readonly">
        <label>
          {t('profile.studentCode')}
          <input value={profile.studentCode || '—'} readOnly />
        </label>
        {profile.verificationStatus === 'VERIFIED' && profile.studentCode && (
          <span className="badge-ok">
            <Check size={14} aria-hidden="true" />
            {t('profile.verified')}
          </span>
        )}
      </div>

      {general && (
        <p className="field-error" role="alert">
          {general}
        </p>
      )}
      <div className="post-actions">
        <button className="button" type="reset" disabled={busy}>
          {t('profile.undo')}
        </button>
        <button
          className={`button primary st-save ${done ? 'done' : ''}`}
          type="submit"
          disabled={busy}
          aria-busy={busy || undefined}
        >
          <Check size={16} aria-hidden="true" />
          <span>{busy ? t('profile.saving') : done ? t('profile.saved') : t('profile.save')}</span>
        </button>
      </div>
      <p className="sr-only" role="status">
        {done ? t('profile.savedToast') : ''}
      </p>
    </form>
  );
}
