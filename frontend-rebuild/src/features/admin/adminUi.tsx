import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, CheckCircle2, Inbox, RefreshCw, Search, X, XCircle } from 'lucide-react';

/* ---------------------------------------------------------------- helpers */

export function initialsOf(name?: string | null): string {
  const parts = (name || '?').trim().split(/\s+/);
  const picked = parts.length > 1 ? [parts[0], parts[parts.length - 1]] : parts;
  return picked.map((p) => p[0] || '').join('').toUpperCase();
}

export function formatDate(value?: string | null, withTime = false): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value.slice(0, withTime ? 16 : 10).replace('T', ' ');
  return d.toLocaleString('vi-VN', withTime
    ? { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }
    : { day: '2-digit', month: '2-digit', year: 'numeric' });
}


/* ---------------------------------------------------------------- layout */

/** Dòng mô tả + nút của màn; tên màn là <h1> trên thanh đầu trang. */
export function PageHeader({ description, actions }: { description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="adm-head">
      <p>{description}</p>
      {actions && <div className="adm-page-actions">{actions}</div>}
    </div>
  );
}

/** Bộ lọc nằm trên URL (?status=, ?q=…) để Back và tải lại vẫn đúng; đổi bộ lọc không thêm mục lịch sử. */
// Chỉ gọi một hàm set mỗi lần bấm: react-router không cộng dồn, lệnh sau ghi đè lệnh trước.
export function useUrlParam(name: string, fallback = ''): [string, (v: string) => void] {
  const [params, setParams] = useSearchParams();
  const set = useCallback((v: string) => setParams((prev) => {
    const next = new URLSearchParams(prev);
    if (!v || v === fallback) next.delete(name); else next.set(name, v);
    return next;
  }, { replace: true }), [name, fallback, setParams]);
  return [params.get(name) ?? fallback, set];
}

/** Một khối lỗi riêng: khối khác vẫn hiện bình thường, không bao giờ hiện 0 thay cho lỗi. */
export function BlockError({ message, onRetry }: { message?: string; onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="adm-block-error" role="alert">
      <span><AlertTriangle size={16} aria-hidden="true" />{message || t('adminUI.blockError')}</span>
      <Btn size="sm" icon={<RefreshCw size={14} aria-hidden="true" />} onClick={onRetry}>{t('adminUI.retry')}</Btn>
    </div>
  );
}

/** Ô trống giữ chỗ cho nút không có ở hàng này, để cột nút luôn thẳng. */
export const Gap = () => <span className="adm-gap" aria-hidden="true" />;

export function Card({ title, description, actions, children, flush, className = '' }: {
  title?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  flush?: boolean;
  className?: string;
}) {
  return (
    <section className={`adm-card ${className}`}>
      {(title || actions) && (
        <div className="adm-card-head">
          <div>
            {title && <h2>{title}</h2>}
            {description && <p>{description}</p>}
          </div>
          {actions && <div className="adm-card-actions">{actions}</div>}
        </div>
      )}
      <div className={flush ? 'adm-card-body flush' : 'adm-card-body'}>{children}</div>
    </section>
  );
}

export function Toolbar({ children }: { children: ReactNode }) {
  return <div className="adm-toolbar">{children}</div>;
}

/* ---------------------------------------------------------------- controls */

type BtnVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export function Btn({ variant = 'secondary', size, icon, children, className = '', ...rest }:
  React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: 'sm'; icon?: ReactNode }) {
  return (
    <button type="button" className={`adm-btn adm-btn-${variant} ${size === 'sm' ? 'adm-btn-sm' : ''} ${className}`} {...rest}>
      {icon}
      {children && <span>{children}</span>}
    </button>
  );
}

export function SearchInput({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  const { t } = useTranslation();
  return (
    <label className="adm-search">
      <Search size={16} aria-hidden="true" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder || t('adminUI.search')}
        aria-label={placeholder || t('adminUI.search')}
      />
      {value && (
        <button type="button" className="adm-search-clear" onClick={() => onChange('')} aria-label={t('adminUI.clearSearch')}>
          <X size={14} />
        </button>
      )}
    </label>
  );
}

export function Segmented<T extends string>({ value, onChange, options, label, variant = 'tabs' }: {
  value: T;
  onChange: (v: T) => void;
  options: Array<{ value: T; label: string; count?: number }>;
  label: string;
  /** tabs: tab gạch chân đầu bảng (demo); pill: nút gộp cho lựa chọn ngắn. */
  variant?: 'tabs' | 'pill';
}) {
  return (
    <div className={`adm-segmented ${variant === 'pill' ? 'pill' : ''}`} role="tablist" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={value === o.value}
          className={value === o.value ? 'active' : ''}
          onClick={() => onChange(o.value)}
        >
          {o.label}
          {o.count !== undefined && <span className="adm-count">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Switch({ checked, onChange, disabled, label }: { checked: boolean; onChange: () => void; disabled?: boolean; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      className={`adm-switch ${checked ? 'on' : ''}`}
      onClick={onChange}
    >
      <span />
    </button>
  );
}

export type Tone = 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'brand';
export function Badge({ tone = 'neutral', children, dot = true }: { tone?: Tone; children: ReactNode; dot?: boolean }) {
  return <span className={`adm-badge ${tone}`}>{dot && <i aria-hidden="true" />}{children}</span>;
}

export function Avatar({ name, src, size = 32, off }: { name?: string | null; src?: string | null; size?: number; off?: boolean }) {
  return (
    <span className={`adm-avatar ${off ? 'off' : ''}`} style={{ width: size, height: size, fontSize: Math.round(size * 0.38) }} aria-hidden="true">
      {src ? <img src={src} alt="" /> : initialsOf(name)}
    </span>
  );
}

export function Field({ label, hint, error, children, full }: { label: string; hint?: string; error?: string; children: ReactNode; full?: boolean }) {
  return (
    <label className={`adm-field ${full ? 'full' : ''}`}>
      <span className="adm-field-label">{label}</span>
      {children}
      {error ? <span className="adm-field-error">{error}</span> : hint ? <span className="adm-field-hint">{hint}</span> : null}
    </label>
  );
}

/* ---------------------------------------------------------------- states */

export function EmptyState({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="adm-empty">
      <span className="adm-empty-icon"><Inbox size={22} aria-hidden="true" /></span>
      <strong>{title}</strong>
      {description && <p>{description}</p>}
      {action}
    </div>
  );
}

export function TableSkeleton({ rows = 6, cols = 5 }: { rows?: number; cols?: number }) {
  const { t } = useTranslation();
  return (
    <div className="adm-skeleton-table" role="status" aria-label={t('adminUI.loading')}>
      {Array.from({ length: rows }, (_, r) => (
        <div className="adm-skeleton-row" key={r}>
          {Array.from({ length: cols }, (_, c) => <span key={c} className="adm-skeleton" style={{ width: `${c === 0 ? 40 : 60 + ((r * 7 + c * 13) % 35)}%` }} />)}
        </div>
      ))}
    </div>
  );
}

/* ---------------------------------------------------------------- pagination */

export function usePagination<T>(items: T[], pageSize = 10, resetKey?: unknown) {
  const [page, setPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  useEffect(() => { if (page > totalPages) setPage(1); }, [page, totalPages]);
  useEffect(() => { setPage(1); }, [resetKey]);
  const pageItems = useMemo(() => items.slice((page - 1) * pageSize, page * pageSize), [items, page, pageSize]);
  return { page, setPage, totalPages, pageItems, total: items.length, pageSize };
}

export function Pagination({ page, totalPages, total, pageSize, onChange }: {
  page: number; totalPages: number; total: number; pageSize: number; onChange: (p: number) => void;
}) {
  const { t } = useTranslation();
  if (total === 0) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  return (
    <div className="adm-pagination">
      <span>{t('adminUI.showingRange', { from, to, total })}</span>
      <div>
        <Btn size="sm" disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label={t('adminUI.prevPage')}>{t('adminUI.prev')}</Btn>
        <Btn size="sm" disabled={page >= totalPages} onClick={() => onChange(page + 1)} aria-label={t('adminUI.nextPage')}>{t('adminUI.next')}</Btn>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- modal */

export function Modal({ open, onClose, title, description, children, footer, size = 'md' }: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'drawer';
}) {
  const { t } = useTranslation();
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    const focusable = panel?.querySelector<HTMLElement>('input, select, textarea, button:not(.adm-modal-close)');
    (focusable ?? panel)?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
      if (e.key === 'Tab' && panel) {
        const nodes = panel.querySelectorAll<HTMLElement>('a[href], button:not(:disabled), input:not(:disabled), select, textarea');
        if (!nodes.length) return;
        const first = nodes[0];
        const last = nodes[nodes.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      previous?.focus?.();
    };
  }, [open]);

  if (!open) return null;
  return (
    <div className="adm-modal-scrim" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={panelRef} className={`adm-modal ${size}`} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}>
        <div className="adm-modal-head">
          <div>
            <h2 id={titleId}>{title}</h2>
            {description && <p>{description}</p>}
          </div>
          <button type="button" className="adm-icon-btn adm-modal-close" onClick={onClose} aria-label={t('adminUI.close')}>
            <X size={18} />
          </button>
        </div>
        <div className="adm-modal-body">{children}</div>
        {footer && <div className="adm-modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

/** Confirm dialog with optional reason textarea. Resolves through onConfirm. */
export function ConfirmDialog({ open, title, message, confirmLabel, tone = 'danger', withReason, requireReason, suggestions, extra, reasonLabel, busy, onCancel, onConfirm }: {
  open: boolean;
  title: string;
  message: ReactNode;
  confirmLabel: string;
  tone?: 'danger' | 'primary';
  withReason?: boolean;
  /** Bắt buộc nhập lý do: nút xác nhận chỉ bấm được khi đã có lý do. */
  requireReason?: boolean;
  /** Lý do gợi ý: bấm để điền vào ô lý do. */
  suggestions?: string[];
  /** Nội dung thêm giữa lời nhắc và ô lý do (vd. chọn biện pháp). */
  extra?: ReactNode;
  reasonLabel?: string;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: (reason: string) => void;
}) {
  const { t } = useTranslation();
  const [reason, setReason] = useState('');
  useEffect(() => { if (open) setReason(''); }, [open]);
  return (
    <Modal
      open={open}
      onClose={onCancel}
      title={title}
      size="sm"
      footer={
        <>
          <Btn variant="ghost" onClick={onCancel} disabled={busy}>{t('adminUI.cancel')}</Btn>
          <Btn variant={tone} onClick={() => onConfirm(reason.trim())} disabled={busy || (requireReason && !reason.trim())}>{busy ? t('adminUI.processing') : confirmLabel}</Btn>
        </>
      }
    >
      <div className="adm-confirm">
        <span className={`adm-confirm-icon ${tone}`}><AlertTriangle size={20} aria-hidden="true" /></span>
        <div className="adm-confirm-text">{message}</div>
      </div>
      {extra}
      {(withReason || requireReason) && (
        <Field label={`${reasonLabel ?? t('adminUI.reasonLabel')}${requireReason ? ' *' : ''}`} hint={t('adminUI.reasonHint')} full>
          <textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} required={requireReason} />
        </Field>
      )}
      {(withReason || requireReason) && !!suggestions?.length && (
        <div className="adm-chips">
          {suggestions.map((s) => <button key={s} type="button" className="adm-chip" onClick={() => setReason(s)}>{s}</button>)}
        </div>
      )}
    </Modal>
  );
}

/* ---------------------------------------------------------------- toast */

type ToastItem = { id: number; tone: 'success' | 'error'; message: string };
const ToastContext = createContext<(tone: ToastItem['tone'], message: string) => void>(() => {});
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const seq = useRef(0);
  const dismiss = useCallback((id: number) => setItems((list) => list.filter((i) => i.id !== id)), []);
  const push = useCallback((tone: ToastItem['tone'], message: string) => {
    const id = ++seq.current;
    setItems((list) => [...list.slice(-3), { id, tone, message }]);
    window.setTimeout(() => dismiss(id), tone === 'error' ? 6000 : 3500);
  }, [dismiss]);
  return (
    <ToastContext.Provider value={push}>
      {children}
      <div className="adm-toasts" aria-live="polite">
        {items.map((i) => (
          <div key={i.id} className={`adm-toast ${i.tone}`} role={i.tone === 'error' ? 'alert' : 'status'}>
            {i.tone === 'success' ? <CheckCircle2 size={18} aria-hidden="true" /> : <XCircle size={18} aria-hidden="true" />}
            <span>{i.message}</span>
            <button type="button" onClick={() => dismiss(i.id)} aria-label="×"><X size={14} /></button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
