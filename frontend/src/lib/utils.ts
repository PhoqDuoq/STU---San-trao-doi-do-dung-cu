import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
export function cn(...inputs: ClassValue[]) { return twMerge(clsx(inputs)); }
export function formatVND(amount: number | string | null | undefined) {
  if (amount === null || amount === undefined || isNaN(Number(amount))) return '0 ₫';
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 }).format(Number(amount));
}
export function formatDate(dateString?: string | null) {
  if (!dateString) return '-';
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(date);
}
export function hasRole(userRoles: readonly string[] | null | undefined, targetRole: string) {
  if (!userRoles || !Array.isArray(userRoles)) return false;
  const cleanTarget = targetRole.replace('ROLE_', '');
  return userRoles.some((role: string) => role.replace('ROLE_', '') === cleanTarget);
}
