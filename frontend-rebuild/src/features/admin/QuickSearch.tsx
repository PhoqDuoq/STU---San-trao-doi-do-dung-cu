// Ô tìm nhanh trên thanh đầu trang quản trị và kiểm duyệt.
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Search } from 'lucide-react';
import { protectedApi } from '@/features/session/client';
import type { Envelope } from '@/shared/api';
import { ADMIN_API, type AdminDataApi } from './useAdminData';
import type { AdminListingRow, AdminSectionKey, PageData } from './panels/types';
import { fold, roleOf } from './panels/status';

type Hit = { key: string; section: AdminSectionKey; text: string; q: string; kind: string };

/** Tìm nhanh trên thanh đầu trang: gợi ý người dùng, tin đăng, hoá đơn; chọn thì mở đúng màn kèm từ khoá. */
export function QuickSearch({
  admin,
  onPick,
}: {
  admin: AdminDataApi;
  onPick: (section: AdminSectionKey, q: string) => void;
}) {
  const { t } = useTranslation();
  const [value, setValue] = useState('');
  const [listings, setListings] = useState<AdminListingRow[]>([]);
  const q = value.trim();

  // Tin đăng không tải sẵn nên hỏi máy chủ, chờ người dùng ngừng gõ 300ms.
  useEffect(() => {
    if (q.length < 2) {
      setListings([]);
      return undefined;
    }
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => {
      protectedApi
        .get<Envelope<PageData<AdminListingRow>>>(ADMIN_API.listings, {
          signal: ctrl.signal,
          params: { keyword: q, allStatuses: true, size: 3 },
        })
        .then(r => setListings(r.data.data.content))
        .catch(() => setListings([]));
    }, 300);
    return () => {
      window.clearTimeout(timer);
      ctrl.abort();
    };
  }, [q]);

  const hits = useMemo<Hit[]>(() => {
    if (!q) return [];
    const f = fold(q);
    const people = admin.data.users
      .filter(
        u =>
          ['STUDENT', 'MODERATOR'].includes(roleOf(u.roles)) &&
          fold(`${u.fullName} ${u.email} ${u.studentCode}`).includes(f),
      )
      .slice(0, 3)
      .map(u => {
        const staff = roleOf(u.roles) === 'MODERATOR';
        return {
          key: `u${u.id}`,
          section: (staff ? 'staff' : 'users') as AdminSectionKey,
          text: u.fullName || u.email,
          q: u.fullName || u.email,
          kind: t(staff ? 'adminUI.nav.staff' : 'adminUI.nav.users'),
        };
      });
    const posts = listings.map(l => ({
      key: `l${l.id}`,
      section: 'listings' as AdminSectionKey,
      text: l.title,
      q: l.title,
      kind: t('adminUI.nav.listings'),
    }));
    const bills = admin.data.invoices
      .filter(i => fold(`${i.invoiceCode} ${i.packageName}`).includes(f))
      .slice(0, 3)
      .map(i => ({
        key: `i${i.id}`,
        section: 'billing' as AdminSectionKey,
        text: i.invoiceCode || `#${i.id}`,
        q: i.invoiceCode || String(i.id),
        kind: t('adminUI.nav.billing'),
      }));
    return [...people, ...posts, ...bills].slice(0, 6);
  }, [q, admin.data.users, admin.data.invoices, listings, t]);

  return (
    <SuggestSearch
      value={value}
      onChange={setValue}
      hits={hits}
      onPick={h => {
        onPick(h.section, h.q);
        setValue('');
      }}
    />
  );
}

/** Ô tìm nhanh có gợi ý (dùng chung cho trang admin và trang kiểm duyệt). */
export function SuggestSearch<H extends { key: string; text: string; kind: string }>({
  value,
  onChange,
  hits,
  onPick,
  placeholder,
}: {
  placeholder?: string;
  value: string;
  onChange: (v: string) => void;
  hits: H[];
  onPick: (hit: H) => void;
}) {
  const { t } = useTranslation();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(0);
  const boxRef = useRef<HTMLFormElement>(null);
  const q = value.trim();
  useEffect(() => setCursor(0), [q]);
  useEffect(() => {
    if (!open) return undefined;
    const onOutside = (e: PointerEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onOutside);
    return () => document.removeEventListener('pointerdown', onOutside);
  }, [open]);
  const pick = (h: H | undefined) => {
    if (!h) return;
    onPick(h);
    setOpen(false);
  };

  const showList = open && !!q;
  return (
    <form
      className="adm-quick"
      role="search"
      ref={boxRef}
      onSubmit={e => {
        e.preventDefault();
        pick(hits[cursor]);
      }}
    >
      <label className="sr-only" htmlFor={`${id}-q`}>
        {placeholder ?? t('adminUI.quickSearch')}
      </label>
      <input
        id={`${id}-q`}
        type="search"
        role="combobox"
        aria-expanded={showList}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        aria-activedescendant={showList && hits[cursor] ? `${id}-${hits[cursor].key}` : undefined}
        autoComplete="off"
        placeholder={placeholder ?? t('adminUI.quickSearch')}
        value={value}
        onChange={e => {
          onChange(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={e => {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setCursor(c => Math.min(c + 1, hits.length - 1));
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setCursor(c => Math.max(c - 1, 0));
          } else if (e.key === 'Escape') setOpen(false);
        }}
      />
      <button type="submit" className="adm-round-search" aria-label={t('adminUI.searchBtn')}>
        <Search size={16} aria-hidden="true" />
      </button>
      {showList && (
        <ul className="adm-suggest" id={`${id}-list`} role="listbox" aria-label={t('adminUI.quickSearch')}>
          {hits.length ? (
            hits.map((h, i) => (
              <li
                key={h.key}
                id={`${id}-${h.key}`}
                role="option"
                aria-selected={i === cursor}
                className={i === cursor ? 'active' : ''}
                onMouseDown={e => e.preventDefault()}
                onClick={() => pick(h)}
              >
                <Search size={14} aria-hidden="true" />
                <span>{h.text}</span>
                <small>{h.kind}</small>
              </li>
            ))
          ) : (
            <li className="adm-suggest-empty" role="presentation">
              {t('adminUI.notFound')}
            </li>
          )}
        </ul>
      )}
    </form>
  );
}
