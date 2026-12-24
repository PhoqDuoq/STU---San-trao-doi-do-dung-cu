import type { Envelope } from '@/shared/api';
import { protectedApi } from '@/features/session/client';

// Lịch sử xem tin, từ khóa tìm gần đây và tìm kiếm đã lưu.
// Đã đăng nhập: lưu theo tài khoản qua interaction-service. Khách: lưu tạm localStorage (không có SAVED).
export type SearchKind = 'RECENT' | 'SAVED';
export interface ViewEntry { listingId: number; categoryId: number | null }
export interface SearchEntry { id: number | string; label: string; query: string }

export const LIMITS = { views: 30, RECENT: 5, SAVED: 10 } as const;
const KEYS = { views: 'stu:viewed-listings', RECENT: 'stu:recent-searches' } as const;
const API = '/api/v1/interactions';
const signedIn = () => !!localStorage.getItem('accessToken');

function readLocal<T>(key: string): T[] {
  try { const value = JSON.parse(localStorage.getItem(key) || '[]'); return Array.isArray(value) ? value : []; } catch { return []; }
}
const writeLocal = (key: string, value: unknown[]) => localStorage.setItem(key, JSON.stringify(value));
// Mới nhất đứng đầu, không trùng, cắt theo giới hạn.
export const pushFront = <T>(list: T[], item: T, same: (a: T) => boolean, max: number) => [item, ...list.filter(x => !same(x))].slice(0, max);

export async function recordView(listingId: number, categoryId: number | null) {
  if (!signedIn()) {
    writeLocal(KEYS.views, pushFront(readLocal<ViewEntry>(KEYS.views), { listingId, categoryId }, v => v.listingId === listingId, LIMITS.views));
    return;
  }
  try { await protectedApi.post(`${API}/views`, { listingId, categoryId }); } catch (cause) { console.warn('Không ghi được lịch sử xem tin', cause); }
}

export async function views(): Promise<ViewEntry[]> {
  if (!signedIn()) return readLocal<ViewEntry>(KEYS.views);
  const { data } = await protectedApi.get<Envelope<ViewEntry[]>>(`${API}/views`);
  return data.data || [];
}

export async function clearViews() {
  if (!signedIn()) { localStorage.removeItem(KEYS.views); return; }
  await protectedApi.delete(`${API}/views`);
}

/** SAVED cần đăng nhập; lỗi máy chủ (vd đã đủ 10) được ném ra để giao diện báo cho người dùng. */
export async function addSearch(kind: SearchKind, label: string, query: string) {
  if (!signedIn()) {
    if (kind === 'SAVED') throw new Error('SIGN_IN_REQUIRED');
    writeLocal(KEYS.RECENT, pushFront(readLocal<SearchEntry>(KEYS.RECENT), { id: query, label, query }, s => s.query === query, LIMITS.RECENT));
    return;
  }
  await protectedApi.post(`${API}/searches`, { kind, label: label.slice(0, 120), query: query.slice(0, 500) });
}

export async function searches(kind: SearchKind): Promise<SearchEntry[]> {
  if (!signedIn()) return kind === 'RECENT' ? readLocal<SearchEntry>(KEYS.RECENT) : [];
  const { data } = await protectedApi.get<Envelope<SearchEntry[]>>(`${API}/searches`, { params: { kind } });
  return data.data || [];
}

export async function removeSearch(entry: SearchEntry) {
  if (!signedIn()) { writeLocal(KEYS.RECENT, readLocal<SearchEntry>(KEYS.RECENT).filter(s => s.query !== entry.query)); return; }
  await protectedApi.delete(`${API}/searches/${entry.id}`);
}

/** Ghi từ khóa vừa tìm (bỏ qua lỗi: lịch sử không được chặn việc tìm kiếm). */
export function rememberKeyword(keyword: string) {
  const text = keyword.trim();
  if (text) addSearch('RECENT', text, new URLSearchParams({ keyword: text }).toString()).catch(cause => console.warn('Không lưu được lịch sử tìm kiếm', cause));
}

/** Sau khi đăng nhập: đẩy lịch sử của khách lên tài khoản (cũ trước, để thứ tự mới nhất vẫn đứng đầu) rồi xóa bản cục bộ. */
export async function syncGuestActivity() {
  const localViews = readLocal<ViewEntry>(KEYS.views); const localRecent = readLocal<SearchEntry>(KEYS.RECENT);
  if (!localViews.length && !localRecent.length) return;
  localStorage.removeItem(KEYS.views); localStorage.removeItem(KEYS.RECENT);
  for (const v of [...localViews].reverse()) await protectedApi.post(`${API}/views`, v).catch(() => undefined);
  for (const s of [...localRecent].reverse()) await protectedApi.post(`${API}/searches`, { kind: 'RECENT', label: s.label, query: s.query }).catch(() => undefined);
}
