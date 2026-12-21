import { useTranslation } from 'react-i18next';
import type { Tone } from '../adminUi';

export function invoiceTone(status?: string): Tone {
  switch ((status || '').toUpperCase()) {
    case 'PAID': return 'success';
    case 'PENDING': return 'warning';
    case 'FAILED': return 'danger';
    case 'REFUNDED': return 'info';
    default: return 'neutral';
  }
}

export function useInvoiceStatusLabel() {
  const { t } = useTranslation();
  return (status?: string) => {
    const s = (status || '').toUpperCase();
    const map: Record<string, string> = {
      PAID: t('adminUI.paid'),
      PENDING: t('adminUI.pending'),
      FAILED: t('adminUI.failed'),
      EXPIRED: t('adminUI.expired'),
      REFUNDED: t('adminUI.refunded'),
      CANCELLED: t('adminUI.cancelled'),
    };
    return map[s] || s || '—';
  };
}

export function roleOf(roles?: string[]): 'ADMIN' | 'MODERATOR' | 'STUDENT' {
  const r = (roles || []).map((x) => x.replace('ROLE_', '').toUpperCase());
  if (r.includes('ADMIN')) return 'ADMIN';
  if (r.includes('MODERATOR')) return 'MODERATOR';
  return 'STUDENT';
}
