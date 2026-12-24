// Bố cục hai cột (danh sách – chi tiết) và phím tắt cho màn duyệt tin, báo cáo.
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowLeft } from 'lucide-react';
import { Avatar, BlockError, EmptyState, SearchInput, Segmented } from '@/features/admin/adminUi';
import { fold } from '@/features/admin/panels/status';

export interface SplitItem {
  key: string;
  name: string;
  sub: ReactNode;
  /** Chuỗi để tìm kiếm. */
  text: string;
  img?: string | null;
  /** Không có ảnh thì hiện chữ cái đầu của người này. */
  who?: string;
  /** Dòng báo quá hạn (đỏ). */
  late?: string;
}

/** Phím tắt chỉ chạy khi con trỏ ở trong hàng chờ, không ở ô nhập, không có hộp thoại và không phải giữ phím. */
export function shortcutAllowed(e: Pick<KeyboardEvent, 'repeat' | 'ctrlKey' | 'metaKey' | 'altKey' | 'target'>) {
  const el = e.target as HTMLElement;
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return false;
  if (el.closest?.('input, textarea, select, [contenteditable="true"], [role="dialog"]')) return false;
  return !document.querySelector('[role="dialog"]');
}

/** Mục vừa xử lý rời danh sách thì chuyển sang mục kế tiếp theo thứ tự cũ, hết thì về mục đầu. */
export function pickCurrent(keys: string[], wanted: string, previous: string[]) {
  if (keys.includes(wanted)) return wanted;
  const after = previous.slice(previous.indexOf(wanted) + 1);
  return (previous.includes(wanted) && after.find((k) => keys.includes(k))) || keys[0] || '';
}

/**
 * Hàng chờ bên trái, chi tiết bên phải (điện thoại: mỗi lúc một cột).
 * Mục đang mở nằm trên URL (`id`) để gửi đường dẫn cho người khác được.
 */
export function SplitView({ tabs, tab, onTab, items, selected, onSelect, searchLabel, hint, note, error, onRetry, loading, renderDetail, onShortcut, emptyDone }: {
  tabs: Array<{ key: string; label: string; count?: number }>;
  tab: string;
  onTab: (key: string) => void;
  items: SplitItem[];
  selected: string;
  onSelect: (key: string) => void;
  searchLabel: string;
  hint?: ReactNode;
  note?: ReactNode;
  error?: string;
  onRetry?: () => void;
  loading?: boolean;
  renderDetail: (key: string) => ReactNode;
  onShortcut?: (key: 'a' | 'r') => void;
  /** Tab đầu (việc đang chờ) trống: báo đã xong hết. */
  emptyDone?: boolean;
}) {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const shown = items.filter((i) => fold(i.text).includes(fold(query.trim())));
  const keys = shown.map((i) => i.key);
  const previous = useRef<string[]>([]);
  const current = pickCurrent(keys, selected, previous.current);
  useEffect(() => { previous.current = keys; });
  // Danh sách chưa tải hoặc đang trống thì giữ mục trên URL (đường dẫn gửi cho người khác vẫn mở đúng mục).
  useEffect(() => { if (keys.length && current !== selected) onSelect(current); }, [keys.length, current, selected, onSelect]);
  useEffect(() => { setQuery(''); setOpen(false); }, [tab]);

  const listRef = useRef<HTMLUListElement>(null);
  const detailRef = useRef<HTMLElement>(null);
  const pick = (key: string) => {
    onSelect(key);
    setOpen(true);
    // Điện thoại ẩn danh sách khi mở chi tiết nên con trỏ phải vào phần chi tiết.
    window.requestAnimationFrame(() => {
      const btn = listRef.current?.querySelector<HTMLElement>(`[data-key="${CSS.escape(key)}"]`);
      if (btn?.offsetParent) btn.focus();
      else detailRef.current?.focus({ preventScroll: true });
    });
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!shortcutAllowed(e)) return;
    const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (step) {
      const next = keys[keys.indexOf(current) + step];
      e.preventDefault();
      if (next) pick(next);
      return;
    }
    const k = e.key.toLowerCase();
    if (onShortcut && (k === 'a' || k === 'r')) { e.preventDefault(); onShortcut(k); }
  };

  const body = () => {
    if (error) return <div className="adm-pad"><BlockError message={error} onRetry={onRetry ?? (() => {})} /></div>;
    if (loading && !items.length) return <div className="adm-pad"><span className="adm-skeleton" style={{ height: 240 }} /></div>;
    if (!items.length) {
      return (
        <EmptyState title={t('moderator.emptyTitle')} description={emptyDone ? t('moderator.emptyDone') : t('moderator.emptyTab')} />
      );
    }
    return (
      // eslint-disable-next-line jsx-a11y/no-static-element-interactions
      <div className={`adm-split ${open && current ? 'open' : ''}`} onKeyDown={onKeyDown}>
        <div className="adm-split-list">
          <div className="adm-split-find"><SearchInput value={query} onChange={setQuery} placeholder={searchLabel} /></div>
          <ul ref={listRef} aria-label={t('moderator.queueLabel')}>
            {shown.map((i) => (
              <li key={i.key}>
                <button type="button" data-key={i.key} className="adm-qitem" aria-current={i.key === current ? 'true' : undefined} onClick={() => pick(i.key)}>
                  {i.img ? <img src={i.img} alt="" width={52} height={52} loading="lazy" /> : <Avatar name={i.who || i.name} size={40} />}
                  <div>
                    <strong>{i.name}</strong>
                    <small>{i.sub}</small>
                    {i.late && <small className="late">{i.late}</small>}
                  </div>
                </button>
              </li>
            ))}
          </ul>
          {!shown.length && <p className="adm-muted adm-pad">{t('moderator.noMatch')}</p>}
          {note && <p className="adm-split-note">{note}</p>}
          {hint && <p className="adm-split-hint">{hint}</p>}
        </div>
        {current ? (
          <section ref={detailRef} className="adm-detail" key={current} tabIndex={-1} aria-label={t('moderator.detailLabel')}>
            <button type="button" className="adm-btn adm-btn-secondary adm-btn-sm adm-back" onClick={() => {
              setOpen(false);
              window.requestAnimationFrame(() => listRef.current?.querySelector<HTMLElement>(`[data-key="${CSS.escape(current)}"]`)?.focus());
            }}>
              <ArrowLeft size={15} aria-hidden="true" />{t('moderator.backToList')}
            </button>
            {renderDetail(current)}
          </section>
        ) : <div className="adm-pad adm-muted">{t('moderator.noMatch')}</div>}
      </div>
    );
  };

  return (
    <div className="adm-card adm-split-card">
      <Segmented label={t('moderator.filterByStatus')} value={tab} onChange={onTab} options={tabs.map((x) => ({ value: x.key, label: x.label, count: x.count }))} />
      {body()}
    </div>
  );
}
