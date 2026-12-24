import { useAdmRootTheme, useSyncedPrefs } from './prefsSync';
import type { AdminSectionKey } from './panels/types';

/** Tuỳ biến khu vực admin của từng quản trị viên. */
export type AdminTheme = 'light' | 'dark' | 'system';
export type AdminDensity = 'comfortable' | 'compact';
export const ACCENTS = ['blue', 'green', 'violet', 'rose', 'teal'] as const;
export type AdminAccent = typeof ACCENTS[number];

export interface AdminPrefs {
  theme: AdminTheme;
  accent: AdminAccent;
  density: AdminDensity;
  /** Thứ tự mục trên thanh bên (mỗi nhóm giữ thứ tự tương đối theo danh sách này). */
  order: AdminSectionKey[];
  hidden: AdminSectionKey[];
  /** Mục mở khi vào /admin không có ?tab=. */
  home: AdminSectionKey;
}

export const SECTIONS: AdminSectionKey[] = ['overview', 'users', 'staff', 'listings', 'categories', 'packages', 'billing', 'audit-logs', 'cleanup', 'languages', 'appearance'];
/** Không cho ẩn: Tổng quan và chính trang Giao diện (để luôn có đường bật lại các mục đã ẩn). */
export const PINNED: AdminSectionKey[] = ['overview', 'appearance'];
export const DEFAULT_PREFS: AdminPrefs = { theme: 'light', accent: 'blue', density: 'comfortable', order: SECTIONS, hidden: [], home: 'overview' };

const keyOf = (userId: number | string) => `stu_admin_prefs_${userId}`;
const oneOf = <T,>(value: unknown, options: readonly T[], fallback: T): T => (options.includes(value as T) ? (value as T) : fallback);

/** Đọc từ localStorage và bỏ mọi giá trị lạ, để dữ liệu hỏng/cũ không làm vỡ trang admin. */
export function parsePrefs(raw: string | null): AdminPrefs {
  let data: Partial<AdminPrefs> = {};
  try { data = raw ? JSON.parse(raw) ?? {} : {}; } catch { /* dùng mặc định */ }
  const known = (list: unknown) => (Array.isArray(list) ? list.filter((k): k is AdminSectionKey => SECTIONS.includes(k)) : []);
  const order = [...new Set([...known(data.order), ...SECTIONS])];
  const hidden = known(data.hidden).filter((k) => !PINNED.includes(k));
  const home = oneOf(data.home, SECTIONS, DEFAULT_PREFS.home);
  return {
    theme: oneOf(data.theme, ['light', 'dark', 'system'] as const, DEFAULT_PREFS.theme),
    accent: oneOf(data.accent, ACCENTS, DEFAULT_PREFS.accent),
    density: oneOf(data.density, ['comfortable', 'compact'] as const, DEFAULT_PREFS.density),
    order,
    hidden,
    home: hidden.includes(home) ? DEFAULT_PREFS.home : home,
  };
}

/** Đổi chỗ `key` với mục liền trước/sau thuộc cùng nhóm (`group` là danh sách mục của nhóm đó). */
export function moveSection(order: AdminSectionKey[], key: AdminSectionKey, step: -1 | 1, group: AdminSectionKey[]): AdminSectionKey[] {
  const siblings = order.filter((k) => group.includes(k));
  const target = siblings[siblings.indexOf(key) + step];
  if (!target) return order;
  return order.map((k) => (k === key ? target : k === target ? key : k));
}

/** Tuỳ biến của trang admin: đồng bộ qua identity-service (`area=admin`), gắn nền/màu lên <html> khi đang ở trang. */
export function useAdminPrefs(userId: number | string | undefined) {
  const { prefs, update, reset, syncFailed } = useSyncedPrefs('admin', userId, keyOf, parsePrefs);
  const dark = useAdmRootTheme(prefs.theme, prefs.accent, prefs.density);
  return { prefs, update, reset, dark, syncFailed };
}
