// Trạng thái hoạt động của người bán ("đang online", "hoạt động 3 giờ trước").
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getData } from '@/shared/api';

export function timeAgo(value: string, lang: string) {
  const seconds = (new Date(value).getTime() - Date.now()) / 1000;
  if (Number.isNaN(seconds)) return '';
  const fmt = new Intl.RelativeTimeFormat(lang, { numeric: 'auto' });
  for (const [unit, size] of [['year', 31536000], ['month', 2592000], ['day', 86400], ['hour', 3600], ['minute', 60]] as const) if (Math.abs(seconds) >= size) return fmt.format(Math.round(seconds / size), unit);
  return fmt.format(0, 'minute');
}

/** online: trong 2 phút; old: quá 30 ngày; null: không có dữ liệu. */
export function activityState(lastActiveAt: string | null | undefined, now = Date.now()): 'online' | 'recent' | 'old' | null {
  const at = lastActiveAt ? new Date(lastActiveAt).getTime() : NaN;
  if (Number.isNaN(at)) return null;
  const minutes = (now - at) / 60000;
  return minutes <= 2 ? 'online' : minutes > 30 * 24 * 60 ? 'old' : 'recent';
}

/**
 * Trạng thái hoạt động của người bán, tự hỏi lại hồ sơ công khai mỗi 30 giây.
 * `initial` là lastActiveAt đã tải cùng hồ sơ, để lần vẽ đầu không phải chờ.
 */
export function useSellerActivity(id: number, initial: string | null | undefined) {
  const { t, i18n } = useTranslation();
  const [live, setLive] = useState<string | null | undefined>();
  useEffect(() => {
    setLive(undefined);
    const controller = new AbortController();
    const poll = () => getData<{ lastActiveAt?: string | null }>(`/api/v1/users/${id}/public`, controller.signal).then(d => setLive(d.lastActiveAt ?? null)).catch(() => undefined);
    const timer = window.setInterval(poll, 30_000);
    return () => { window.clearInterval(timer); controller.abort(); };
  }, [id]);
  const lastActiveAt = live !== undefined ? live : initial;
  const activity = activityState(lastActiveAt);
  const text = activity === 'online' ? t('listing.activeNow') : activity === 'old' ? t('listing.activeOverMonth') : activity ? t('listing.activeAgo', { time: timeAgo(lastActiveAt!, i18n.language || 'vi') }) : null;
  return { activity, text };
}
