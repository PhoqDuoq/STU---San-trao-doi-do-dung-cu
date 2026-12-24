// Quy tắc mật khẩu, tên người dùng, ảnh đại diện và hiệu ứng nhỏ của trang cài đặt.
import axios from 'axios';
import { errorText } from '@/shared/api';

export interface Profile {
  id: number;
  fullName: string;
  email: string;
  studentCode: string | null;
  phone: string | null;
  verificationStatus: string;
  avatarUrl: string | null;
  faculty: string | null;
  bio: string | null;
  handle: string | null;
  handleChangedAt: string | null;
  showPhone: boolean;
}

/** Khớp ChangePasswordRequest phía server: 8–32 ký tự, có chữ hoa, chữ thường, chữ số. Thanh đo và danh sách điều kiện dùng chung. */
export const PW_RULES = {
  len: (v: string) => v.length >= 8 && v.length <= 32,
  upper: (v: string) => /[A-Z]/.test(v),
  lower: (v: string) => /[a-z]/.test(v),
  digit: (v: string) => /\d/.test(v),
} as const;
export type PwRule = keyof typeof PW_RULES;
export function passwordChecks(value: string) {
  const checks = Object.fromEntries(Object.entries(PW_RULES).map(([k, f]) => [k, f(value)])) as Record<PwRule, boolean>;
  return { checks, passed: Object.values(checks).filter(Boolean).length, ok: Object.values(checks).every(Boolean) };
}

/** Giống UpdateProfileRequest.HANDLE_RE: 3–30 ký tự, chữ thường không dấu, số, gạch ngang không ở hai đầu. */
export const HANDLE_RE = /^[a-z0-9](?:[a-z0-9-]{1,28}[a-z0-9])$/;
export const PHONE_RE = /^(0|\+84)[0-9]{9,10}$/;
export const HANDLE_LOCK_DAYS = 60;
export const AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const AVATAR_MAX = 2 * 1024 * 1024;
export const words = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;

/** Ngày được đổi lại tên gợi nhớ, hoặc null nếu đang đổi được. */
export function handleUnlockDate(changedAt: string | null, now = new Date()): Date | null {
  if (!changedAt) return null;
  const unlock = new Date(changedAt);
  unlock.setDate(unlock.getDate() + HANDLE_LOCK_DAYS);
  return unlock > now ? unlock : null;
}

/** Lỗi server: data = { field: message } (validation hoặc FieldException) thì gắn vào ô; còn lại là lỗi chung. */
export function serverErrors(cause: unknown): { fields: Record<string, string>; message: string } {
  if (axios.isAxiosError(cause)) {
    const data = cause.response?.data?.data;
    if (data && typeof data === 'object' && !Array.isArray(data)) {
      const fields = Object.fromEntries(Object.entries(data).filter(([, v]) => typeof v === 'string')) as Record<string, string>;
      if (Object.keys(fields).length) return { fields, message: '' };
    }
  }
  return { fields: {}, message: errorText(cause) };
}

const canAnimate = (element: Element | null | undefined): element is Element =>
  !!element && typeof element.animate === 'function' && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Thẻ loé viền và nền --brand-soft khi công tắc đổi trạng thái (card-flash 0.9s của demo). */
export function flash(element: Element | null | undefined) {
  if (canAnimate(element)) element.animate([{ boxShadow: '0 0 0 2px var(--brand)', background: 'var(--brand-soft)' }, {}], { duration: 900, easing: 'ease-out' });
}

/** Rung ô sai; Web Animations để chạy lại được mỗi lần bấm, bỏ qua khi người dùng giảm chuyển động. */
export function shake(element: Element | null | undefined) {
  if (!canAnimate(element)) return;
  element.animate([{ transform: 'none' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'none' }], { duration: 360 });
}
