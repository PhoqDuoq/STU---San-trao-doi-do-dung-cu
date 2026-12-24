// Các khối nhỏ dùng chung trong khung chi tiết của trang kiểm duyệt.
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { Avatar, Badge, Modal, type Tone } from '@/features/admin/adminUi';

export function DetailTitle({ title, sub, status, tone }: { title: string; sub: ReactNode; status: string; tone: Tone }) {
  return (
    <div className="adm-dtitle">
      <div><h2>{title}</h2><p>{sub}</p></div>
      <Badge tone={tone}>{status}</Badge>
    </div>
  );
}

/** Ảnh bấm để phóng to; rê chuột thì phóng nhẹ (tắt khi giảm chuyển động). */
export function Photo({ src, name }: { src?: string | null; name: string }) {
  const { t } = useTranslation();
  const [zoom, setZoom] = useState(false);
  if (!src) return <div className="adm-photo empty" aria-hidden="true" />;
  return (
    <>
      <button type="button" className="adm-photo" onClick={() => setZoom(true)} aria-label={t('moderator.zoomPhoto', { name })}>
        <img src={src} alt="" />
      </button>
      <Modal open={zoom} onClose={() => setZoom(false)} title={name} size="lg">
        <img className="adm-zoom" src={src} alt={name} />
      </Modal>
    </>
  );
}

export function Checks({ rows }: { rows: Array<[boolean, ReactNode]> }) {
  return (
    <ul className="adm-checks">
      {rows.map(([ok, text], i) => (
        <li key={i} className={ok ? undefined : 'warn'}>
          {ok ? <CheckCircle2 size={18} aria-hidden="true" /> : <AlertTriangle size={18} aria-hidden="true" />}
          <span>{text}</span>
        </li>
      ))}
    </ul>
  );
}

export function Person({ name, sub }: { name: string; sub?: ReactNode }) {
  return (
    <div className="adm-who"><Avatar name={name} size={36} /><div><strong>{name}</strong>{sub && <small>{sub}</small>}</div></div>
  );
}

export function Facts({ rows }: { rows: Array<[string, ReactNode]> }) {
  return <dl className="adm-dl">{rows.map(([k, v]) => <div key={k} style={{ display: 'contents' }}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
}

/** Thanh nút quyết định bám đáy khung chi tiết. */
export const Decide = ({ children }: { children: ReactNode }) => <div className="adm-decide">{children}</div>;
