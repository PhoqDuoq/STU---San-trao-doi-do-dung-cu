import type { ReactNode } from 'react';
import type { TFunction } from 'i18next';
import { isDisplayableImageUrl } from '@/shared/api';
import type { ModListing } from './types';

/** Việc chờ hơn chừng này giờ là quá hạn. */
export const LATE_HOURS = 24;
export const isLate = (iso?: string | null, now = Date.now()) =>
  !!iso && now - new Date(iso).getTime() > LATE_HOURS * 36e5;

/** "45 phút", "3 giờ", "2 ngày". */
export function waited(t: TFunction, iso?: string | null, now = Date.now()) {
  if (!iso) return '—';
  const h = (now - new Date(iso).getTime()) / 36e5;
  if (h < 1) return t('moderator.minutes', { count: Math.max(1, Math.round(h * 60)) });
  if (h < 48) return t('moderator.hours', { count: Math.floor(h) });
  return t('moderator.days', { count: Math.floor(h / 24) });
}

export const coverOf = (l?: ModListing | null) =>
  l?.images
    ?.filter(i => !i.mimeType?.startsWith('video/') && isDisplayableImageUrl(i.storageKey))
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))[0]?.storageKey;

/** Tô sáng các từ khoá trong đoạn văn (không phân biệt hoa thường). */
export function highlight(text: string, words: string[]): ReactNode {
  const list = [...new Set(words.filter(Boolean))]
    .sort((a, b) => b.length - a.length)
    .map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (!list.length) return text;
  return text
    .split(new RegExp(`(${list.join('|')})`, 'gi'))
    .map((part, i) => (i % 2 ? <mark key={i}>{part}</mark> : part));
}

export function conditionLabel(t: TFunction, l: ModListing) {
  const base =
    l.itemCondition === 'NEW'
      ? t('common.conditionNew')
      : l.itemCondition === 'LIKE_NEW'
        ? t('common.conditionLikeNew')
        : l.itemCondition === 'USED'
          ? t('common.conditionUsed')
          : t('common.conditionUnknown');
  return l.conditionPercent ? `${base}, ${t('marketplace.conditionLeft', { percent: l.conditionPercent })}` : base;
}

export const dayTime = (iso?: string | null) =>
  iso
    ? new Date(iso).toLocaleString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      })
    : '—';
