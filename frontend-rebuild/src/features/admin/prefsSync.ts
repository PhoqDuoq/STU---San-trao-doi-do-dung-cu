import { useCallback, useEffect, useRef, useState } from 'react';
import { protectedApi } from '@/features/session/client';
import type { Envelope } from '@/shared/api';

/** Tuỳ biến giao diện dùng chung cho trang admin và trang kiểm duyệt; mỗi trang một phần trên server. */
export type PrefsArea = 'admin' | 'moderator';
export const PREFS_API = '/api/v1/users/me/ui-prefs';
const SAVE_DELAY = 600;
const isObject = (v: unknown): v is object => !!v && typeof v === 'object' && !Array.isArray(v);

/**
 * Lưu trên identity-service (`?area=`) để đổi máy vẫn còn; localStorage chỉ là bản đệm để vẽ ngay khi mở trang.
 * Bản trên server thắng, trừ khi người dùng đã chỉnh trước khi tải xong. Server chưa có mà máy có bản cũ thì đẩy lên.
 * `parse` phải bỏ mọi giá trị lạ, để dữ liệu hỏng hoặc cũ không làm vỡ trang.
 */
export function useSyncedPrefs<T extends object>(area: PrefsArea, userId: number | string | undefined, storageKey: (id: number | string) => string, parse: (raw: string | null) => T) {
  const [prefs, setPrefs] = useState<T>(() => parse(userId == null ? null : read(storageKey(userId))));
  const [syncFailed, setSyncFailed] = useState(false);
  const touched = useRef(false);
  const timer = useRef<number>();
  const parseRef = useRef(parse);
  parseRef.current = parse;

  const push = useCallback((next: T) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      protectedApi.put(PREFS_API, next, { params: { area } }).then(() => setSyncFailed(false), () => setSyncFailed(true));
    }, SAVE_DELAY);
  }, [area]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  useEffect(() => {
    if (userId == null) return undefined;
    const local = read(storageKey(userId));
    setPrefs(parseRef.current(local));
    touched.current = false;
    const controller = new AbortController();
    protectedApi.get<Envelope<unknown>>(PREFS_API, { params: { area }, signal: controller.signal }).then(({ data }) => {
      if (touched.current) return;
      if (isObject(data?.data)) {
        const server = parseRef.current(JSON.stringify(data.data));
        setPrefs(server);
        write(storageKey(userId), server);
      } else if (local) {
        push(parseRef.current(local));
      }
    }, () => { if (!controller.signal.aborted) setSyncFailed(true); });
    return () => controller.abort();
    // storageKey là hàm thuần theo userId
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, area, push]);

  const update = useCallback((patch: Partial<T>) => {
    touched.current = true;
    setPrefs((old) => {
      const next = parseRef.current(JSON.stringify({ ...old, ...patch }));
      if (userId != null) { write(storageKey(userId), next); push(next); }
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, push]);
  const reset = useCallback(() => update(parseRef.current(null)), [update]);

  return { prefs, update, reset, syncFailed };
}

function read(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}
function write(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* bộ nhớ đầy: vẫn áp dụng trong phiên */ }
}

/**
 * Gắn nền, màu, khoảng cách lên <html> (hộp thoại và thông báo render ra ngoài khung trang) và gỡ khi rời trang,
 * để trang mua sắm không bị nền tối. Trả về true nếu đang dùng nền tối.
 */
export function useAdmRootTheme(theme: 'light' | 'dark' | 'system', accent: string, density: string) {
  const [systemDark, setSystemDark] = useState(() => !!window.matchMedia?.('(prefers-color-scheme: dark)').matches);
  useEffect(() => {
    const media = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!media) return undefined;
    const on = () => setSystemDark(media.matches);
    media.addEventListener('change', on);
    return () => media.removeEventListener('change', on);
  }, []);
  const dark = theme === 'dark' || (theme === 'system' && systemDark);
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.admTheme = dark ? 'dark' : 'light';
    root.dataset.admAccent = accent;
    root.dataset.admDensity = density;
    return () => { delete root.dataset.admTheme; delete root.dataset.admAccent; delete root.dataset.admDensity; };
  }, [dark, accent, density]);
  return dark;
}
