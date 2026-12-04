import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  User,
} from 'lucide-react';
import { publicApi, type Envelope } from '@/shared/api';
import { useSession } from './Session';
import { isCurrentSession, safeReturn, saveSession, sessionGeneration, type AuthResult } from './client';
import { registerPayload, registerSchema, registrationError, type RegisterValues } from './registerContract';
import './register.css';

const labels: Record<keyof RegisterValues, string> = {
  fullName: 'Họ và tên',
  email: 'Email',
  password: 'Mật khẩu',
  studentCode: 'Mã sinh viên',
  phone: 'Số điện thoại',
};

export function RegisterPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const session = useSession();
  const target = safeReturn(params.get('redirect') || '/account');
  const destination = params.has('redirect') ? target : '/account';

  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [registeredInfo, setRegisteredInfo] = useState<{
    email: string;
    fullName: string;
    studentCode?: string;
    emailSent: boolean;
    message: string;
  } | null>(null);
  const [resendBusy, setResendBusy] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resendFeedback, setResendFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const summary = useRef<HTMLDivElement>(null);
  const lock = useRef(false);
  const active = useRef(true);

  const {
    register,
    getValues,
    clearErrors,
    setError: fieldError,
    formState: { errors },
  } = useForm<RegisterValues>({
    defaultValues: { fullName: '', email: '', password: '', studentCode: '', phone: '' },
  });

  useEffect(() => {
    document.title = 'Đăng ký tài khoản | STU Marketplace';
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);

  useEffect(() => {
    if (!registeredInfo && session.status === 'authenticated') {
      navigate(destination, { replace: true });
    }
  }, [registeredInfo, session.status, navigate, destination]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setTimeout(() => setResendCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [resendCooldown]);

  function focusErrors() {
    setTimeout(() => summary.current?.focus(), 0);
  }

  const field = (name: keyof RegisterValues) => ({
    ...register(name, { onChange: () => clearErrors(name) }),
    id: `register-${name}`,
    'aria-invalid': !!errors[name],
    'aria-describedby': `${name}-hint${errors[name] ? ` ${name}-error` : ''}`,
  });

  const message = (name: keyof RegisterValues) =>
    errors[name] && (
      <p id={`${name}-error`} className="field-error-msg">
        <AlertCircle size={13} aria-hidden="true" />
        {errors[name]?.message}
      </p>
    );

  const handleResendVerification = async () => {
    if (!registeredInfo || resendBusy || resendCooldown > 0) return;
    setResendBusy(true);
    setResendFeedback(null);
    try {
      const { data } = await publicApi.post<Envelope<{ sent?: boolean; alreadyVerified?: boolean; message?: string }>>(
        '/api/v1/auth/resend-verification',
        { email: registeredInfo.email }
      );
      const sent = data.data?.sent ?? data.success;
      const msg =
        data.data?.message ||
        data.message ||
        (sent ? 'Đã gửi lại email xác minh thành công!' : 'Chưa thể gửi lại email lúc này.');
      setResendFeedback({ type: sent ? 'success' : 'error', text: msg });
      if (sent) {
        setRegisteredInfo((prev) => (prev ? { ...prev, emailSent: true, message: msg } : prev));
        setResendCooldown(60);
      }
    } catch {
      setResendFeedback({
        type: 'error',
        text: 'Không thể kết nối máy chủ để gửi lại email xác minh. Vui lòng thử lại sau.',
      });
    } finally {
      setResendBusy(false);
    }
  };

  if (registeredInfo) {
    return (
      <div className="register-container">
        <div className="register-card" role="region" aria-labelledby="verify-sent-heading">
          <div className="register-header">
            <div className="register-logo-wrap" style={{ background: registeredInfo.emailSent ? '#ecfdf5' : '#fef3c7' }}>
              {registeredInfo.emailSent ? (
                <Mail size={28} color="#059669" aria-hidden="true" />
              ) : (
                <AlertCircle size={28} color="#d97706" aria-hidden="true" />
              )}
            </div>
            <h1 id="verify-sent-heading">
              {registeredInfo.emailSent ? 'Kiểm tra hộp thư để xác minh email' : 'Hoàn tất đăng ký tài khoản'}
            </h1>
            <p>
              Xin chào <strong>{registeredInfo.fullName}</strong>
              {registeredInfo.studentCode ? ` (${registeredInfo.studentCode})` : ''}. Tài khoản sinh viên STU của bạn đã được khởi tạo.
            </p>
          </div>

          <div
            role="status"
            style={{
              background: registeredInfo.emailSent ? '#ecfdf5' : '#fffbeb',
              border: `1px solid ${registeredInfo.emailSent ? '#6ee7b7' : '#fcd34d'}`,
              borderRadius: 12,
              padding: '16px 20px',
              marginBottom: 20,
              color: registeredInfo.emailSent ? '#065f46' : '#92400e',
              fontSize: 14,
              lineHeight: 1.6,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, marginBottom: 6 }}>
              {registeredInfo.emailSent ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
              <span>Email nhận xác minh: {registeredInfo.email}</span>
            </div>
            <p style={{ margin: 0 }}>{registeredInfo.message}</p>
          </div>

          {resendFeedback && (
            <div
              role="alert"
              style={{
                background: resendFeedback.type === 'success' ? '#eff6ff' : '#fef2f2',
                border: `1px solid ${resendFeedback.type === 'success' ? '#93c5fd' : '#fca5a5'}`,
                color: resendFeedback.type === 'success' ? '#1e40af' : '#991b1b',
                borderRadius: 10,
                padding: '12px 16px',
                fontSize: 13,
                marginBottom: 16,
              }}
            >
              {resendFeedback.text}
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <button
              type="button"
              className="register-submit-btn"
              onClick={() => {
                window.dispatchEvent(new Event('stu:session-changed'));
                navigate(destination, {
                  replace: true,
                  state: {
                    notice: registeredInfo.emailSent
                      ? `Hệ thống đã gửi email xác minh tới ${registeredInfo.email}. Vui lòng kiểm tra hộp thư.`
                      : 'Tài khoản đã được tạo. Bạn có thể gửi lại email xác minh trong mục Hồ sơ cá nhân.',
                  },
                });
              }}
            >
              Tiếp tục vào hồ sơ cá nhân
              <ArrowRight size={18} aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => void handleResendVerification()}
              disabled={resendBusy || resendCooldown > 0}
              style={{
                padding: '12px 16px',
                borderRadius: 10,
                border: '1px solid #cbd5e1',
                background: '#ffffff',
                color: '#0f172a',
                fontWeight: 600,
                fontSize: 14,
                cursor: resendBusy || resendCooldown > 0 ? 'not-allowed' : 'pointer',
                opacity: resendBusy || resendCooldown > 0 ? 0.65 : 1,
              }}
            >
              {resendBusy
                ? 'Đang gửi lại email xác minh…'
                : resendCooldown > 0
                ? `Gửi lại email xác minh (${resendCooldown}s)`
                : 'Gửi lại email xác minh'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="register-container">
      <div className="register-card" role="region" aria-labelledby="register-heading">
        {/* Header Section */}
        <div className="register-header">
          <div className="register-logo-wrap">
            <span className="brand-mark" aria-hidden="true">
              S
            </span>
          </div>
          <h1 id="register-heading">Tạo tài khoản STU Marketplace</h1>
          <p>Tham gia cộng đồng trao đổi đồ dùng sinh viên Đại học Công nghệ Sài Gòn</p>
          <div className="auth-nav-switch">
            <span>Đã có tài khoản?</span>
            <Link to={`/login${params.has('redirect') ? `?redirect=${encodeURIComponent(target)}` : ''}`}>
              Đăng nhập ngay
            </Link>
          </div>
        </div>

        {/* Error Summary Banner */}
        {(error || Object.keys(errors).length > 0) && (
          <div className="auth-error-summary-banner" role="alert" tabIndex={-1} ref={summary}>
            <h2>Vui lòng kiểm tra lại thông tin</h2>
            {error && <p>{error}</p>}
            {Object.keys(errors).map((name) => (
              <a key={name} href={`#register-${name}`}>
                {labels[name as keyof RegisterValues]}: {errors[name as keyof RegisterValues]?.message}
              </a>
            ))}
          </div>
        )}

        {/* Form Body */}
        <form
          className="register-form"
          noValidate
          aria-busy={busy}
          onSubmit={async (event) => {
            event.preventDefault();
            if (lock.current || session.status === 'loading') return;
            clearErrors();
            setError('');
            const parsed = registerSchema.safeParse(getValues());
            if (!parsed.success) {
              for (const issue of parsed.error.issues) {
                fieldError(issue.path[0] as keyof RegisterValues, { message: issue.message });
              }
              focusErrors();
              return;
            }
            lock.current = true;
            setBusy(true);
            const origin = sessionGeneration();
            try {
              const { data } = await publicApi.post<Envelope<AuthResult>>(
                '/api/v1/auth/register',
                registerPayload(getValues())
              );
              if (!active.current) return;
              if (!isCurrentSession(origin)) {
                setError('Phiên đăng nhập đã thay đổi. Không áp dụng kết quả đăng ký vào phiên mới.');
                return;
              }
              if (!data.success || !data.data?.accessToken || !data.data.refreshToken || !data.data.user?.id) {
                throw new Error('Invalid registration response');
              }
              saveSession(data.data);
              const payload = registerPayload(getValues());
              const emailSent = data.data.verificationEmailSent !== false;
              const verificationMessage =
                data.data.verificationMessage ||
                (emailSent
                  ? `Hệ thống đã gửi email xác minh đến ${payload.email}. Vui lòng mở hộp thư và nhấn "Verify Email".`
                  : 'Tài khoản đã được tạo nhưng chưa thể gửi email xác minh tự động. Vui lòng bấm Gửi lại email xác minh.');
              setRegisteredInfo({
                email: payload.email,
                fullName: payload.fullName,
                studentCode: payload.studentCode,
                emailSent,
                message: verificationMessage,
              });
              setResendCooldown(emailSent ? 60 : 0);
            } catch (cause) {
              if (!active.current || !isCurrentSession(origin)) return;
              const feedback = registrationError(cause);
              setError(feedback.message);
              if (feedback.field) fieldError(feedback.field, { message: feedback.message });
              if (feedback.fields) {
                for (const [name, msg] of Object.entries(feedback.fields)) {
                  fieldError(name as keyof RegisterValues, { message: msg });
                }
              }
              focusErrors();
            } finally {
              lock.current = false;
              if (active.current) setBusy(false);
            }
          }}
        >
          <fieldset disabled={busy || session.status === 'loading'} style={{ border: 0, padding: 0, margin: 0 }}>
            <legend className="sr-only">Thông tin tài khoản đăng ký</legend>

            <div className="form-section-title">
              <User size={15} />
              Thông tin đăng nhập cơ bản
            </div>

            {/* Họ và tên */}
            <div className="input-group">
              <label htmlFor="register-fullName">
                Họ và tên <span className="req">*</span>
              </label>
              <div className="input-control-wrap">
                <User size={18} className="input-icon" aria-hidden="true" />
                <input
                  {...field('fullName')}
                  autoComplete="name"
                  maxLength={150}
                  placeholder="Ví dụ: Nguyễn Văn An"
                />
              </div>
              <p id="fullName-hint" className="field-hint">
                Tên đầy đủ hiển thị với người mua và người bán tin đăng.
              </p>
              {message('fullName')}
            </div>

            {/* Email & Mật khẩu */}
            <div className="form-grid-two">
              <div className="input-group">
                <label htmlFor="register-email">
                  Email cá nhân <span className="req">*</span>
                </label>
                <div className="input-control-wrap">
                  <Mail size={18} className="input-icon" aria-hidden="true" />
                  <input
                    {...field('email')}
                    type="email"
                    autoComplete="email"
                    inputMode="email"
                    autoCapitalize="none"
                    spellCheck={false}
                    placeholder="email@example.com"
                  />
                </div>
                <p id="email-hint" className="field-hint">
                  Dùng để đăng nhập và nhận thông báo xác thực.
                </p>
                {message('email')}
              </div>

              <div className="input-group">
                <label htmlFor="register-password">
                  Mật khẩu <span className="req">*</span>
                </label>
                <div className="input-control-wrap">
                  <Lock size={18} className="input-icon" aria-hidden="true" />
                  <input
                    {...field('password')}
                    type={visible ? 'text' : 'password'}
                    autoComplete="new-password"
                    maxLength={50}
                    placeholder="Từ 6 đến 50 ký tự"
                  />
                  <button
                    type="button"
                    className="password-toggle-btn"
                    aria-label={visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                    aria-pressed={visible}
                    onClick={() => setVisible((value) => !value)}
                  >
                    {visible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                  </button>
                </div>
                <p id="password-hint" className="field-hint">
                  Tối thiểu 6 ký tự bảo mật.
                </p>
                {message('password')}
              </div>
            </div>

            <div className="form-section-title" style={{ marginTop: 14 }}>
              <GraduationCap size={16} />
              Thông tin sinh viên (Tùy chọn)
            </div>

            {/* MSSV & Số điện thoại */}
            <div className="form-grid-two">
              <div className="input-group">
                <label htmlFor="register-studentCode">Mã số sinh viên (MSSV)</label>
                <div className="input-control-wrap">
                  <GraduationCap size={18} className="input-icon" aria-hidden="true" />
                  <input
                    {...field('studentCode')}
                    autoCapitalize="characters"
                    autoComplete="off"
                    maxLength={20}
                    spellCheck={false}
                    placeholder="Ví dụ: DH52001234"
                  />
                </div>
                <p id="studentCode-hint" className="field-hint">
                  5–20 ký tự (có thể cập nhật sau khi xác minh thẻ SV).
                </p>
                {message('studentCode')}
              </div>

              <div className="input-group">
                <label htmlFor="register-phone">Số điện thoại liên hệ</label>
                <div className="input-control-wrap">
                  <Phone size={18} className="input-icon" aria-hidden="true" />
                  <input
                    {...field('phone')}
                    type="tel"
                    autoComplete="tel"
                    placeholder="Ví dụ: 0901234567"
                  />
                </div>
                <p id="phone-hint" className="field-hint">
                  Đầu số 0 hoặc +84 để người mua gọi trực tiếp.
                </p>
                {message('phone')}
              </div>
            </div>
          </fieldset>

          {/* Verification info notice */}
          <div className="register-explainer">
            <ShieldCheck size={22} aria-hidden="true" />
            <p>
              Sau khi hoàn tất đăng ký, hệ thống sẽ gửi email xác thực đến hòm thư của bạn — chỉ cần mở thư và nhấn{' '}
              <strong>"Verify Email"</strong> là tài khoản sinh viên STU sẽ được kích hoạt ngay.
            </p>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            className="register-submit-btn"
            disabled={busy || session.status === 'loading'}
          >
            {busy ? (
              'Đang tạo tài khoản…'
            ) : (
              <>
                Tạo tài khoản STU Marketplace
                <ArrowRight size={18} aria-hidden="true" />
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
