import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Eye, EyeOff, LogIn } from 'lucide-react';
import { errorText, publicApi, type Envelope } from '@/shared/api';
import { Button } from '@/shared/ui';
import { clearSession, isCurrentSession, sessionGeneration, protectedApi, safeReturn, saveSession, type AuthResult, type SessionUser } from './client';
type Session = { status: 'guest' | 'loading' | 'authenticated' | 'error'; user: SessionUser | null; retry: () => void };
const Context = createContext<Session>({ status: 'guest', user: null, retry: () => undefined });
export const useSession = () => useContext(Context);
export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Omit<Session, 'retry'>>({ status: localStorage.getItem('accessToken') ? 'loading' : 'guest', user: null });
  const restore = useCallback(() => {
    let active = true;
    if (!localStorage.getItem('accessToken')) { setState({ status: 'guest', user: null }); return () => { active = false; }; }
    setState({ status: 'loading', user: null });
    protectedApi.get<Envelope<SessionUser>>('/api/v1/users/me').then(({ data }) => {
      if (!data.success || !data.data) throw new Error('Không kiểm tra được phiên đăng nhập.');
      if (active) { localStorage.setItem('user', JSON.stringify(data.data)); setState({ status: 'authenticated', user: data.data }); }
    }).catch(() => { if (active) setState({ status: localStorage.getItem('accessToken') ? 'error' : 'guest', user: null }); });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    let cancel = restore();
    const update = () => { cancel(); cancel = restore(); };
    const expired = () => { cancel(); setState({ status: 'guest', user: null }); };
    const storage = (event: StorageEvent) => { if (event.key === 'accessToken' || event.key === null) update(); };
    const profile = (event: Event) => { const detail = (event as CustomEvent<{ fullName: string }>).detail; if (detail?.fullName) setState(current => current.user ? { ...current, user: { ...current.user, fullName: detail.fullName } } : current); }; window.addEventListener('stu:profile-updated', profile); window.addEventListener('stu:session-changed', update); window.addEventListener('stu:session-expired', expired); window.addEventListener('storage', storage);
    return () => { cancel(); window.removeEventListener('stu:profile-updated', profile); window.removeEventListener('stu:session-changed', update); window.removeEventListener('stu:session-expired', expired); window.removeEventListener('storage', storage); };
  }, [restore]);
  return <Context.Provider value={{ ...state, retry: () => window.dispatchEvent(new Event('stu:session-changed')) }}>{children}</Context.Provider>;
}
export function SignInPrompt({ returnTo }: { returnTo: string }) {
  const session = useSession();
  return <div className="session-prompt" role="status"><LogIn aria-hidden="true"/><h2>{session.status === 'error' ? 'Chưa kiểm tra được phiên đăng nhập' : 'Đăng nhập để lưu và xem lại tin'}</h2><p>{session.status === 'error' ? 'Kết nối đang gặp lỗi. Thử kiểm tra lại phiên trước khi tiếp tục.' : 'Tin đã lưu gắn với tài khoản của bạn. Bạn vẫn có thể xem tin công khai mà không đăng nhập.'}</p>{session.status === 'error' ? <Button onClick={session.retry}>Kiểm tra lại phiên</Button> : <Link className="button primary" to={`/login?redirect=${encodeURIComponent(safeReturn(returnTo))}`}>Đăng nhập</Link>}</div>;
}
export function LoginPage() {
  useEffect(() => { document.title = 'Đăng nhập | STU Marketplace'; }, []);
  const active = useRef(true); const lock = useRef(false);
  useEffect(() => { active.current = true; return () => { active.current = false; }; }, []);
  const [params] = useSearchParams(); const location = useLocation(); const navigate = useNavigate(); const session = useSession();
  const [visible, setVisible] = useState(false); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const [username, setUsername] = useState(''); const [password, setPassword] = useState('');
  const isVerified = params.get('verified') === 'true' || Boolean(location.state?.verifiedSuccess) || Boolean(location.state?.notice);
  const target = safeReturn(params.get('redirect') || (isVerified ? '/account/profile' : '/account'));
  useEffect(() => { if (session.status === 'authenticated') navigate(target, { replace: true }); }, [session.status, target, navigate]);
  return <section className="login-panel">
    <div className="login-intro"><span className="brand-mark" aria-hidden="true">S</span><h1>Đăng nhập STU Marketplace</h1><p>Lưu những món đồ bạn quan tâm và xem lại khi cần.</p></div>
    {isVerified && (
      <div role="status" style={{ background: '#ecfdf5', border: '1px solid #6ee7b7', borderRadius: 8, padding: '12px 16px', marginBottom: 16, display: 'flex', alignItems: 'center', gap: 10, color: '#065f46', fontSize: 14 }}>
        <CheckCircle2 size={20} color="#059669" style={{ flexShrink: 0 }} />
        <span><strong>Xác minh email thành công!</strong> Tài khoản của bạn đã được kích hoạt, vui lòng đăng nhập để tiếp tục.</span>
      </div>
    )}
    <form onSubmit={async event => {
    event.preventDefault(); if (lock.current) return; if (!username.trim() || !password.trim()) { setError('Nhập email/mã sinh viên và mật khẩu.'); return; } lock.current = true; setBusy(true); setError(''); const origin = sessionGeneration();
    try {
      const { data } = await publicApi.post<Envelope<AuthResult>>('/api/v1/auth/login', { emailOrStudentCode: username.trim(), password });
      if (!active.current || !isCurrentSession(origin)) return;
      if (!data.success || !data.data?.accessToken) throw new Error(data.message || 'Đăng nhập không thành công.');
      saveSession(data.data); window.dispatchEvent(new Event('stu:session-changed')); navigate(target, { replace: true });
    } catch (cause) { setError('Đăng nhập không thành công. Kiểm tra thông tin hoặc kết nối rồi thử lại.'); }
    finally { lock.current = false; if (active.current) setBusy(false); }
  }}><label>Email hoặc mã sinh viên<input autoComplete="username" required value={username} onChange={event => setUsername(event.target.value)}/></label><label htmlFor="login-password">Mật khẩu</label><div className="password-field"><input id="login-password" type={visible ? 'text' : 'password'} autoComplete="current-password" required value={password} onChange={event => setPassword(event.target.value)}/><button type="button" className="icon-button" aria-label={visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'} onClick={() => setVisible(!visible)}>{visible ? <EyeOff aria-hidden="true"/> : <Eye aria-hidden="true"/>}</button></div>{error && <p role="alert" className="field-error">{error}</p>}<Button className="primary" type="submit" disabled={busy}>{busy ? 'Đang đăng nhập…' : 'Đăng nhập'}</Button><p className="auth-switch">Chưa có tài khoản? <Link to={`/register${params.has('redirect') ? `?redirect=${encodeURIComponent(target)}` : ''}`}>Tạo tài khoản</Link></p><Link to="/forgot-password">Quên mật khẩu?</Link></form></section>;
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState(''); const [busy, setBusy] = useState(false); const [sent, setSent] = useState(false); const [error, setError] = useState('');
  return <section className="login-panel"><div className="login-intro"><h1>Quên tài khoản?</h1><p>Nhập email đã đăng ký. Nếu tài khoản tồn tại, chúng tôi sẽ gửi liên kết đặt lại mật khẩu.</p></div><form onSubmit={async event => { event.preventDefault(); setBusy(true); setError(''); try { await publicApi.post('/api/v1/auth/forgot-password', { email: email.trim() }); setSent(true); } catch (cause) { setError(errorText(cause)); } finally { setBusy(false); } }}><label htmlFor="forgot-email">Email tài khoản<input id="forgot-email" type="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)}/></label>{error && <p role="alert" className="field-error">{error}</p>}{sent && <p role="status">Nếu email này khớp tài khoản, hướng dẫn đặt lại mật khẩu sẽ được gửi. Hãy kiểm tra cả mục thư rác.</p>}<Button className="primary" type="submit" disabled={busy}>{busy ? 'Đang gửi…' : 'Gửi liên kết đặt lại'}</Button><Link to="/login">Quay lại đăng nhập</Link></form></section>;
}

export function ResetPasswordPage() {
  const [params] = useSearchParams(); const token = params.get('token') || ''; const [password, setPassword] = useState(''); const [confirm, setConfirm] = useState(''); const [busy, setBusy] = useState(false); const [done, setDone] = useState(false); const [error, setError] = useState('');
  return <section className="login-panel"><div className="login-intro"><h1>Tạo mật khẩu mới</h1><p>Chọn mật khẩu mới dài từ 6 đến 50 ký tự.</p></div><form onSubmit={async event => { event.preventDefault(); setError(''); if (!token) { setError('Liên kết đặt lại không hợp lệ. Hãy yêu cầu liên kết mới.'); return; } if (password !== confirm) { setError('Mật khẩu nhập lại chưa khớp.'); return; } setBusy(true); try { await publicApi.post('/api/v1/auth/reset-password', { token, newPassword: password }); setDone(true); } catch (cause) { setError(errorText(cause)); } finally { setBusy(false); } }}><label htmlFor="new-password">Mật khẩu mới<input id="new-password" type="password" autoComplete="new-password" minLength={6} maxLength={50} required value={password} onChange={event => setPassword(event.target.value)}/></label><label htmlFor="confirm-password">Nhập lại mật khẩu<input id="confirm-password" type="password" autoComplete="new-password" minLength={6} maxLength={50} required value={confirm} onChange={event => setConfirm(event.target.value)}/></label>{error && <p role="alert" className="field-error">{error}</p>}{done && <p role="status">Đặt lại mật khẩu thành công. Bạn có thể đăng nhập bằng mật khẩu mới.</p>}<Button className="primary" type="submit" disabled={busy || done}>{busy ? 'Đang cập nhật…' : 'Lưu mật khẩu mới'}</Button><Link to="/login">Đăng nhập</Link></form></section>;
}
const isStaffRole = (roles: string[] | undefined) => (roles ?? []).some((role) => role === 'ADMIN' || role === 'MODERATOR');

export function AccountPanel() {
  return <Navigate to="/account/profile" replace />;
}
