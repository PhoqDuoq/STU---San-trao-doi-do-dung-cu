// Hàm dùng chung cho các panel: nhãn/màu trạng thái, khoảng ngày, bỏ dấu tiếng Việt để tìm kiếm.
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

/** Bỏ dấu để tìm "nguyen" ra "Nguyễn". */
export const fold = (s: unknown) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');

export const RANGES = [7, 14, 30] as const;
/** Khoảng ngày hợp lệ của trang Tổng quan; sai hoặc thiếu thì 14. */
export const parseRange = (v: string | null) => ((RANGES as readonly number[]).includes(Number(v)) ? Number(v) : 14);
/** Bộ lọc ngày ở Hoá đơn: không có = mọi lúc. */
export const parseDays = (v: string | null) => ((RANGES as readonly number[]).includes(Number(v)) ? Number(v) : 0);

export const isPaid = (i: { status?: string }) => (i.status || '').toUpperCase() === 'PAID';
/** Một mốc cho mỗi hoá đơn: đã trả thì tính theo lúc trả, còn lại theo lúc tạo. Tổng quan và Hoá đơn dùng chung để số khớp nhau. */
export const invoiceDate = (i: { status?: string; paidAt?: string; createdAt?: string }) => (isPaid(i) ? i.paidAt || i.createdAt : i.createdAt);
export function startOfRange(days: number) {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - (days - 1));
  return d;
}
export const inRange = (raw: string | undefined, days: number) => !!raw && new Date(raw) >= startOfRange(days);

export function listingTone(status?: string): Tone {
  switch ((status || '').toUpperCase()) {
    case 'PUBLISHED': return 'success';
    case 'PENDING_REVIEW': return 'warning';
    case 'REJECTED': return 'danger';
    case 'SOLD': return 'info';
    default: return 'neutral';
  }
}

export const LISTING_TABS = ['PUBLISHED', 'PENDING_REVIEW', 'SOLD', 'HIDDEN', 'REJECTED'] as const;

export function useListingStatusLabel() {
  const { t } = useTranslation();
  return (status?: string) => {
    const key = (status || '').toUpperCase();
    return (t(`adminUI.listingStatus.${key}`, { defaultValue: '' }) as string) || key || '—';
  };
}

export const nameLookup = (users: Array<{ id: number; fullName?: string; email?: string }>) => {
  const m = new Map(users.map((u) => [u.id, u.fullName || u.email || '']));
  return (id?: number | null) => (id ? m.get(id) || `#${id}` : '—');
};
