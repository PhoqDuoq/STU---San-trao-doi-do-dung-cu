import { ACCENTS, type AdminAccent } from '@/features/admin/adminPrefs';
import { useAdmRootTheme, useSyncedPrefs } from '@/features/admin/prefsSync';

/** Khối ở trang Tổng quan, theo thứ tự mặc định. */
export const BLOCKS = ['tiles', 'chart', 'weak', 'strong', 'waiting', 'recent'] as const;
export type BlockId = typeof BLOCKS[number];

export interface ModPrefs {
  theme: 'light' | 'dark' | 'system';
  accent: AdminAccent;
  density: 'comfortable' | 'compact';
  nav: 'full' | 'mini';
  blocks: Array<{ id: BlockId; on: boolean }>;
}

/** Lựa chọn đầu tiên của mỗi mục là mặc định. */
export const LOOK = {
  theme: ['light', 'dark', 'system'],
  accent: ACCENTS,
  density: ['comfortable', 'compact'],
  nav: ['full', 'mini'],
} as const;

const oneOf = <T,>(value: unknown, options: readonly T[]): T => (options.includes(value as T) ? (value as T) : options[0]);

/** Bỏ mọi giá trị lạ; khối mới thêm sau này chưa có trong bản đã lưu thì xếp cuối và hiện sẵn. */
export function cleanPrefs(raw: string | null): ModPrefs {
  let saved: Record<string, unknown> = {};
  try {
    const parsed = raw ? JSON.parse(raw) : null;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) saved = parsed;
  } catch { /* dùng mặc định */ }
  const known = (Array.isArray(saved.blocks) ? saved.blocks : [])
    .filter((b): b is { id: BlockId; on?: unknown } => !!b && typeof b === 'object' && BLOCKS.includes((b as { id: BlockId }).id))
    .map((b) => ({ id: b.id, on: b.on !== false }));
  const seen = new Set<BlockId>();
  const blocks = [...known, ...BLOCKS.map((id) => ({ id, on: true }))].filter((b) => !seen.has(b.id) && seen.add(b.id));
  return {
    theme: oneOf(saved.theme, LOOK.theme),
    accent: oneOf(saved.accent, LOOK.accent),
    density: oneOf(saved.density, LOOK.density),
    nav: oneOf(saved.nav, LOOK.nav),
    blocks,
  };
}

/** Đổi chỗ khối `id` với khối liền trước/sau. */
export function moveBlock(blocks: ModPrefs['blocks'], id: BlockId, step: -1 | 1): ModPrefs['blocks'] {
  const i = blocks.findIndex((b) => b.id === id);
  const j = i + step;
  if (i < 0 || j < 0 || j >= blocks.length) return blocks;
  const next = [...blocks];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}

const keyOf = (userId: number | string) => `stu_moderator_prefs_${userId}`;

/** Lưu trên server (`area=moderator`), không đè tuỳ biến của trang admin. */
export function useModeratorPrefs(userId: number | string | undefined) {
  const synced = useSyncedPrefs('moderator', userId, keyOf, cleanPrefs);
  useAdmRootTheme(synced.prefs.theme, synced.prefs.accent, synced.prefs.density);
  return synced;
}
