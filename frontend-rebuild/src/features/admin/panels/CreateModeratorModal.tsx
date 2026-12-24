import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { protectedApi } from '@/features/session/client';
import { errorText, type Envelope } from '@/shared/api';
import { Btn, Field, Modal } from '../adminUi';
import { ADMIN_API } from '../useAdminData';
import type { AdminUserRow } from './types';

const EMPTY_FORM = { fullName: '', email: '', password: '', phone: '', citizenId: '', birthDate: '', permanentAddress: '' };

export function CreateModeratorModal({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (u: AdminUserRow) => void }) {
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
    if (!/^0\d{9}$/.test(form.phone.trim())) e.phone = t('adminUI.errPhone');
    if (!form.birthDate) e.birthDate = t('adminUI.errFieldRequired');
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
        <Field label={`${t('adminUI.colPhone')} *`} error={errors.phone}>
          <input type="tel" value={form.phone} onChange={set('phone')} inputMode="numeric" />
        </Field>
        <Field label={`${t('adminUI.citizenId')} *`} error={errors.citizenId}>
          <input value={form.citizenId} onChange={set('citizenId')} inputMode="numeric" maxLength={12} />
        </Field>
        <Field label={`${t('adminUI.birthDate')} *`} error={errors.birthDate}>
          <input type="date" value={form.birthDate} onChange={set('birthDate')} />
        </Field>
        <Field label={`${t('adminUI.permanentAddress')} *`} error={errors.permanentAddress} full>
          <textarea rows={2} value={form.permanentAddress} onChange={set('permanentAddress')} />
        </Field>
      </form>
    </Modal>
  );
}
