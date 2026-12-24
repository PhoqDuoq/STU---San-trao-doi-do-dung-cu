import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';

/* Biểu đồ của trang quản trị: SVG + CSS, không dùng thư viện (theo demo/admin/charts.js). */

export const motionOk = () => typeof window !== 'undefined' && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * Hiệu ứng vào trang chỉ chạy khi mở màn hoặc đổi `trigger` (khoảng ngày), lúc số liệu đã sẵn sàng.
 * Đồng bộ tự động hay vẽ lại không làm chạy lại. Trả về số lần đã chạy và cờ đang chạy (gắn class adm-in).
 */
export function useEnter(ready: boolean, trigger: unknown) {
  const [state, setState] = useState({ trigger, done: false, token: 0 });
  // Cập nhật ngay trong lúc render để lần vẽ đầu tiên có số liệu đã mang class hiệu ứng, không loé số cuối trước.
  if (state.trigger !== trigger) setState({ trigger, done: false, token: state.token });
  else if (ready && !state.done) setState({ trigger, done: true, token: motionOk() ? state.token + 1 : state.token });
  const [ended, setEnded] = useState(0);
  useEffect(() => {
    if (!state.token) return undefined;
    const id = window.setTimeout(() => setEnded(state.token), 1200);
    return () => window.clearTimeout(id);
  }, [state.token]);
  return { token: state.token, animating: state.token > 0 && ended !== state.token };
}

/** Số đếm từ 0 lên trong 0,7 giây khi `token` đổi. Trình đọc màn hình chỉ đọc số cuối. */
export function CountUp({ value, format, token }: { value: number; format: (n: number) => string; token: number }) {
  const [shown, setShown] = useState<number | null>(null);
  const target = useRef(value);
  target.current = value;
  useLayoutEffect(() => {
    if (!token || !motionOk()) return undefined;
    const start = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const k = Math.min(Math.max(now - start, 0) / 700, 1);
      if (k < 1) {
        setShown(Math.round(target.current * (1 - (1 - k) ** 3)));
        raf = requestAnimationFrame(step);
      } else setShown(null);
    };
    setShown(0);
    raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); setShown(null); };
  }, [token]);
  return (
    <>
      <span aria-hidden="true">{format(shown ?? value)}</span>
      <span className="sr-only">{format(value)}</span>
    </>
  );
}

/** Đường nhỏ trong ô số liệu: chỉ gợi xu hướng, con số bên cạnh mới là thông tin chính. */
export function Spark({ values }: { values: number[] }) {
  if (values.length < 2) return null;
  const max = Math.max(...values, 1);
  const p = values.map((v, i) => [(i / (values.length - 1)) * 100, 28 - (v / max) * 24]);
  const line = p.slice(1).reduce((d, [x, y], i) => {
    const [a, b] = p[i];
    const m = (a + x) / 2;
    return `${d} C${m} ${b} ${m} ${y} ${x} ${y}`;
  }, `M${p[0].join(' ')}`);
  return (
    <svg className="adm-spark" viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden="true">
      <path className="area" d={`${line} V32 H0 Z`} />
      <path d={line} />
    </svg>
  );
}

/** Ô số liệu bấm được: mở đúng màn và bộ lọc. */
export function Tile({ label, to, value, of, sub, spark, children }: {
  label: string; to: string; value?: ReactNode; of?: ReactNode; sub?: ReactNode; spark?: number[]; children?: ReactNode;
}) {
  return (
    <Link to={to} className="adm-tile">
      <span className="adm-tile-label">{label}</span>
      {children ?? (
        <>
          <strong>{value}{of !== undefined && <i>/{of}</i>}</strong>
          {spark ? <Spark values={spark} /> : <small>{sub}</small>}
        </>
      )}
      <ChevronRight className="adm-tile-arrow" size={16} aria-hidden="true" />
    </Link>
  );
}

/** Bước chia trục là số tròn và luôn nguyên (không có 2,5 việc). */
export const niceStep = (max: number) => {
  const raw = Math.max(max / 4, 1);
  const p = 10 ** Math.floor(Math.log10(raw));
  return ([1, 2, 2.5, 5, 10].find((k) => k * p >= raw && Number.isInteger(k * p)) ?? 10) * p;
};

export function BarChart({ points, format, axis = format, label }: {
  points: Array<{ date: Date; value: number }>;
  format: (n: number) => string;
  axis?: (n: number) => string;
  label: string;
}) {
  const step = niceStep(Math.max(...points.map((x) => x.value), 0));
  const top = step * 4;
  const every = Math.ceil(points.length / 7);
  const day = (d: Date) => d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' });
  return (
    <div className="adm-chart" role="group" aria-label={label}>
      <div className="adm-axis" aria-hidden="true">{[4, 3, 2, 1, 0].map((k) => <span key={k}>{axis(k * step)}</span>)}</div>
      <div className="adm-bars">
        {points.map((x, i) => (
          <div className="adm-bar" key={x.date.toISOString()} tabIndex={0} role="img" aria-label={`${x.date.toLocaleDateString('vi-VN')}: ${format(x.value)}`}>
            <i style={{ height: `${(x.value / top) * 100}%`, animationDelay: `${i * 15}ms` }} />
            <span className="adm-tip" aria-hidden="true">{day(x.date)}: {format(x.value)}</span>
          </div>
        ))}
      </div>
      <div className="adm-days" aria-hidden="true">{points.map((x, i) => <span key={i}>{i % every ? '' : day(x.date)}</span>)}</div>
    </div>
  );
}

export function Meters({ rows, tone }: { rows: Array<{ id: number; name: string; img?: string | null; pct: number; label: string }>; tone: 'good' | 'bad' }) {
  return (
    <ul className="adm-meters">
      {rows.map((r) => (
        <li key={r.id}>
          {r.img ? <img src={r.img} alt="" width={46} height={32} /> : <span className="adm-meter-ph" aria-hidden="true" />}
          <div>
            <strong>{r.name}</strong>
            <span className={`adm-meter ${tone}`}><i style={{ width: `${r.pct}%` }} /></span>
          </div>
          <small>{r.label}</small>
        </li>
      ))}
    </ul>
  );
}
