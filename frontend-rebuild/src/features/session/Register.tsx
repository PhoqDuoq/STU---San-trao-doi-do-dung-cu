import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Mail, Send } from 'lucide-react';
import { publicApi, type Envelope } from '@/shared/api';
import { useSession } from './Session';
import { safeReturn } from './client';
import { GoogleButton } from './GoogleButton';
import { fieldMessage, registrationError } from './registerContract';

// Đăng ký bước 1: nhập email trường (hoặc Google) -> máy chủ gửi liên kết xác nhận -> màn "Kiểm tra email".
export function RegisterPage() {
  const [params] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const session = useSession();
  const target = safeReturn(params.get('redirect') || '/');
  const [email, setEmail] = useState('');
  const [fieldErr, setFieldErr] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState<string>((location.state as { sentTo?: string } | null)?.sentTo || '');
  const [notSent, setNotSent] = useState('');
  const [cooldown, setCooldown] = useState(sentTo ? 60 : 0);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    document.title = sentTo ? 'Kiểm tra email | STU Marketplace' : 'Đăng ký tài khoản | STU Marketplace';
  }, [sentTo]);
  useEffect(() => {
    if (!sentTo && session.status === 'authenticated') navigate(target, { replace: true });
  }, [sentTo, session.status, navigate, target]);
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown(c => c - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  async function send(address: string) {
    setBusy(true);
    setError('');
    setNotSent('');
    try {
      const { data } = await publicApi.post<Envelope<{ email: string; sent: boolean; message: string }>>(
        '/api/v1/auth/signup/start',
        { email: address.trim() },
      );
      setSentTo(data.data?.email || address.trim().toLowerCase());
      setCooldown(60);
      if (!data.data?.sent) setNotSent('Máy chủ chưa gửi được email lúc này. Thử "Gửi lại" sau ít phút.');
    } catch (cause) {
      const feedback = registrationError(cause);
      if (sentTo) setNotSent(feedback.message);
      else {
        setFieldErr(feedback.field === 'email' ? feedback.message : feedback.fields?.email || '');
        if (!feedback.field && !feedback.fields?.email) setError(feedback.message);
        input.current?.focus();
      }
    } finally {
      setBusy(false);
    }
  }

  if (sentTo)
    return (
      <div className="auth-stack auth-center">
        <span className="auth-badge" aria-hidden="true">
          <Mail size={34} />
        </span>
        <h1>Kiểm tra email</h1>
        <p className="auth-muted">
          Chúng tôi đã gửi liên kết tới <b>{sentTo}</b>. Nhấn vào liên kết để xác nhận và hoàn tất đăng ký. Liên kết có
          hiệu lực 15 phút.
        </p>
        {notSent && (
          <p role="alert" className="auth-alert">
            {notSent}
          </p>
        )}
        <button
          type="button"
          className="button"
          disabled={busy || cooldown > 0}
          aria-busy={busy || undefined}
          onClick={() => void send(sentTo)}
        >
          {busy ? 'Đang gửi…' : cooldown > 0 ? `Gửi lại sau ${cooldown} giây` : 'Gửi lại liên kết'}
        </button>
        <p className="auth-switch">
          <Link to="/login">Quay lại đăng nhập</Link>
        </p>
      </div>
    );

  return (
    <form
      className="auth-stack"
      noValidate
      onSubmit={event => {
        event.preventDefault();
        if (busy) return;
        const invalid = fieldMessage('email', email);
        setFieldErr(invalid);
        if (invalid) {
          input.current?.focus();
          return;
        }
        void send(email);
      }}
    >
      <h1>Tạo tài khoản STU Marketplace</h1>
      {error && (
        <p role="alert" className="auth-alert">
          {error}
        </p>
      )}
      <div className="input-group">
        <label htmlFor="register-email">Email sinh viên</label>
        <div className="input-control-wrap">
          <Mail size={18} className="input-icon" aria-hidden="true" />
          <input
            id="register-email"
            ref={input}
            type="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="dh52001234@student.stu.edu.vn"
            value={email}
            aria-invalid={!!fieldErr}
            aria-describedby={fieldErr ? 'register-email-error' : undefined}
            onChange={event => {
              setEmail(event.target.value);
              setFieldErr('');
            }}
            onBlur={() => {
              if (email.trim()) setFieldErr(fieldMessage('email', email));
            }}
          />
        </div>
        {fieldErr && (
          <p id="register-email-error" className="field-error-msg">
            {fieldErr}
          </p>
        )}
      </div>
      <button type="submit" className="register-submit-btn" disabled={busy} aria-busy={busy || undefined}>
        {!busy && <Send size={16} aria-hidden="true" />}
        {busy ? 'Đang gửi…' : 'Gửi liên kết xác nhận'}
      </button>
      <GoogleButton text="signup_with" target={target} />
      <p className="auth-switch">
        Đã có tài khoản?{' '}
        <Link to={`/login${params.has('redirect') ? `?redirect=${encodeURIComponent(target)}` : ''}`}>Đăng nhập</Link>
      </p>
    </form>
  );
}
