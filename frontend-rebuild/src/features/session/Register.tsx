import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Mail, Send } from 'lucide-react';
import { publicApi, type Envelope } from '@/shared/api';
import { useSession } from './Session';
import { safeReturn } from './client';
import { GoogleButton } from './GoogleButton';
import { fieldMessage, registrationError } from './registerContract';
import { OtpField, otpError, useCooldown } from './OtpField';

// Đăng ký bước 1: nhập email trường (hoặc Google) -> máy chủ gửi mã 6 số -> nhập mã -> trang hoàn tất hồ sơ.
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
  const [cooldown, setCooldown] = useCooldown(sentTo ? 60 : 0);
  const [code, setCode] = useState('');
  const [codeErr, setCodeErr] = useState('');
  const codeInput = useRef<HTMLInputElement>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    document.title = sentTo ? 'Kiểm tra email | STU Marketplace' : 'Đăng ký tài khoản | STU Marketplace';
  }, [sentTo]);
  useEffect(() => {
    if (!sentTo && session.status === 'authenticated') navigate(target, { replace: true });
  }, [sentTo, session.status, navigate, target]);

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
      if (!data.data?.sent) setNotSent(data.data?.message || 'Máy chủ chưa gửi được email lúc này.');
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

  async function verify() {
    const invalid = otpError(code);
    setCodeErr(invalid);
    if (invalid) {
      codeInput.current?.focus();
      return;
    }
    setBusy(true);
    setNotSent('');
    try {
      const { data } = await publicApi.post<Envelope<{ token: string }>>('/api/v1/auth/signup/verify', {
        email: sentTo,
        code,
      });
      if (!data.data?.token) throw new Error('Invalid verify response');
      navigate(`/register/complete?token=${encodeURIComponent(data.data.token)}`, { replace: true });
    } catch (cause) {
      setCodeErr(registrationError(cause).message);
      codeInput.current?.focus();
    } finally {
      setBusy(false);
    }
  }

  if (sentTo)
    return (
      <form
        className="auth-stack auth-center"
        noValidate
        onSubmit={event => {
          event.preventDefault();
          if (!busy) void verify();
        }}
      >
        <span className="auth-badge" aria-hidden="true">
          <Mail size={34} />
        </span>
        <h1>Kiểm tra email</h1>
        <p className="auth-muted">
          Nhập mã 6 số được gửi tới <b>{sentTo}</b>. Mã có hiệu lực 10 phút. Hãy kiểm tra cả mục thư rác.
        </p>
        {notSent && (
          <p role="alert" className="auth-alert">
            {notSent}
          </p>
        )}
        <OtpField
          value={code}
          inputRef={codeInput}
          error={codeErr}
          onChange={next => {
            setCode(next);
            setCodeErr('');
          }}
        />
        <button type="submit" className="register-submit-btn" disabled={busy} aria-busy={busy || undefined}>
          Xác nhận
        </button>
        <button
          type="button"
          className="button"
          disabled={busy || cooldown > 0}
          onClick={() => void send(sentTo)}
        >
          {cooldown > 0 ? `Gửi lại sau ${cooldown} giây` : 'Gửi lại mã'}
        </button>
        <p className="auth-switch">
          <Link to="/login">Quay lại đăng nhập</Link>
        </p>
      </form>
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
        {busy ? 'Đang gửi…' : 'Gửi mã xác nhận'}
      </button>
      <GoogleButton text="signup_with" target={target} />
      <p className="auth-switch">
        Đã có tài khoản?{' '}
        <Link to={`/login${params.has('redirect') ? `?redirect=${encodeURIComponent(target)}` : ''}`}>Đăng nhập</Link>
      </p>
    </form>
  );
}
