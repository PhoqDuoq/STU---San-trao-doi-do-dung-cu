import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CalendarDays, Eye, EyeOff, GraduationCap, IdCard, Lock, MapPin, Phone, ShieldCheck, User } from 'lucide-react';
import { publicApi, type Envelope } from '@/shared/api';
import { saveSession, type AuthResult } from './client';
import { fieldMessage, registrationError } from './registerContract';

type Profile = { email: string; studentCode: string; fullName: string | null };
type Field = 'fullName' | 'phone' | 'birthDate' | 'citizenId' | 'permanentAddress' | 'password' | 'confirm' | 'terms';
const strength = (v: string) =>
  !v ? 0 : v.length < 6 ? 1 : v.length >= 10 && /\d/.test(v) && /[^\da-z]/i.test(v) ? 3 : 2;

// Đăng ký bước 2 (sau khi nhập đúng mã trong email): MSSV lấy từ email; họ tên chỉ đọc nếu danh bạ trường có, không thì tự nhập.
export function CompleteSignupPage() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const navigate = useNavigate();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loadError, setLoadError] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [citizenId, setCitizenId] = useState('');
  const [permanentAddress, setPermanentAddress] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [terms, setTerms] = useState(false);
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const refs = {
    fullName: useRef<HTMLInputElement>(null),
    phone: useRef<HTMLInputElement>(null),
    birthDate: useRef<HTMLInputElement>(null),
    citizenId: useRef<HTMLInputElement>(null),
    permanentAddress: useRef<HTMLInputElement>(null),
    password: useRef<HTMLInputElement>(null),
    confirm: useRef<HTMLInputElement>(null),
    terms: useRef<HTMLInputElement>(null),
  };

  useEffect(() => {
    document.title = 'Hoàn tất hồ sơ | STU Marketplace';
  }, []);
  useEffect(() => {
    if (!token) {
      setLoadError('Bạn cần xác nhận email trước khi hoàn tất hồ sơ.');
      return;
    }
    let active = true;
    publicApi
      .get<Envelope<Profile>>('/api/v1/auth/signup/profile', { params: { token } })
      .then(({ data }) => {
        if (active && data.data) setProfile(data.data);
      })
      .catch(cause => {
        if (active) setLoadError(registrationError(cause).message);
      });
    return () => {
      active = false;
    };
  }, [token]);

  const check = (): Partial<Record<Field, string>> => ({
    fullName: profile?.fullName ? undefined : fieldMessage('fullName', fullName) || undefined,
    phone: fieldMessage('phone', phone) || (!phone.trim() ? 'Nhập số điện thoại.' : undefined),
    birthDate: fieldMessage('birthDate', birthDate) || undefined,
    citizenId: fieldMessage('citizenId', citizenId) || undefined,
    permanentAddress: fieldMessage('permanentAddress', permanentAddress) || undefined,
    password: fieldMessage('password', password) || undefined,
    confirm: !confirm ? 'Nhập lại mật khẩu.' : confirm !== password ? 'Mật khẩu nhập lại chưa khớp.' : undefined,
    terms: terms ? undefined : 'Bạn cần đồng ý với quy định để tạo tài khoản.',
  });
  const blur = (name: Field) => () => {
    const msg = check()[name];
    if (msg && (name === 'terms' || { fullName, phone, birthDate, citizenId, permanentAddress, password, confirm }[name]))
      setErrors(e => ({ ...e, [name]: msg }));
  };
  const described = (name: Field) => (errors[name] ? `signup-${name}-error` : undefined);
  const message = (name: Field) =>
    errors[name] && (
      <p id={`signup-${name}-error`} className="field-error-msg">
        {errors[name]}
      </p>
    );
  const level = strength(password);

  if (loadError)
    return (
      <div className="auth-stack">
        <h1>Hoàn tất hồ sơ</h1>
        <p role="alert" className="auth-alert">
          {loadError}
        </p>
        <Link className="button" to="/register">
          Nhận mã mới
        </Link>
      </div>
    );
  if (!profile)
    return (
      <div className="auth-stack" role="status">
        <h1>Hoàn tất hồ sơ</h1>
        <p className="auth-muted">Đang tải hồ sơ…</p>
      </div>
    );

  return (
    <form
      className="auth-stack"
      noValidate
      onSubmit={async event => {
        event.preventDefault();
        if (busy) return;
        const invalid = check();
        setErrors(invalid);
        setError('');
        const first = (
          ['fullName', 'phone', 'birthDate', 'citizenId', 'permanentAddress', 'password', 'confirm', 'terms'] as Field[]
        ).find(name => invalid[name]);
        if (first) {
          refs[first].current?.focus();
          return;
        }
        setBusy(true);
        try {
          const { data } = await publicApi.post<Envelope<AuthResult>>('/api/v1/auth/signup/complete', {
            token,
            ...(!profile.fullName && { fullName: fullName.trim() }),
            phone: phone.trim(),
            birthDate,
            citizenId: citizenId.trim(),
            permanentAddress: permanentAddress.trim(),
            password,
          });
          if (!data.data?.accessToken) throw new Error('Invalid signup response');
          saveSession(data.data);
          window.dispatchEvent(new Event('stu:session-changed'));
          navigate('/', { replace: true });
        } catch (cause) {
          const feedback = registrationError(cause);
          setErrors({ ...feedback.fields });
          setError(feedback.message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <h1>Hoàn tất hồ sơ</h1>
      {error && (
        <p role="alert" className="auth-alert">
          {error}
        </p>
      )}
      <p className="auth-verified">
        <ShieldCheck size={16} aria-hidden="true" />
        Đã xác nhận <b>{profile.email}</b>
      </p>
      <div className="input-group">
        <label htmlFor="signup-fullName">Họ và tên {!profile.fullName && <span className="req">*</span>}</label>
        <div className={`input-control-wrap${profile.fullName ? ' auth-locked' : ''}`}>
          <User size={18} className="input-icon" aria-hidden="true" />
          <input
            id="signup-fullName"
            ref={refs.fullName}
            autoComplete="name"
            maxLength={150}
            readOnly={!!profile.fullName}
            value={profile.fullName || fullName}
            aria-invalid={!!errors.fullName}
            aria-describedby={described('fullName')}
            onChange={e => {
              setFullName(e.target.value);
              setErrors(x => ({ ...x, fullName: undefined }));
            }}
            onBlur={blur('fullName')}
          />
        </div>
        {message('fullName')}
      </div>
      <div className="input-group">
        <label htmlFor="signup-code">Mã số sinh viên</label>
        <div className="input-control-wrap auth-locked">
          <GraduationCap size={18} className="input-icon" aria-hidden="true" />
          <input id="signup-code" readOnly value={profile.studentCode} />
        </div>
      </div>
      <div className="input-group">
        <label htmlFor="signup-phone">
          Số điện thoại <span className="req">*</span>
        </label>
        <div className="input-control-wrap">
          <Phone size={18} className="input-icon" aria-hidden="true" />
          <input
            id="signup-phone"
            ref={refs.phone}
            type="tel"
            autoComplete="tel"
            placeholder="0901234567"
            value={phone}
            aria-invalid={!!errors.phone}
            aria-describedby={described('phone')}
            onChange={e => {
              setPhone(e.target.value);
              setErrors(x => ({ ...x, phone: undefined }));
            }}
            onBlur={blur('phone')}
          />
        </div>
        {message('phone')}
      </div>
      <div className="input-group">
        <label htmlFor="signup-birthDate">
          Ngày sinh <span className="req">*</span>
        </label>
        <div className="input-control-wrap">
          <CalendarDays size={18} className="input-icon" aria-hidden="true" />
          <input
            id="signup-birthDate"
            ref={refs.birthDate}
            type="date"
            autoComplete="bday"
            value={birthDate}
            aria-invalid={!!errors.birthDate}
            aria-describedby={described('birthDate')}
            onChange={e => {
              setBirthDate(e.target.value);
              setErrors(x => ({ ...x, birthDate: undefined }));
            }}
            onBlur={blur('birthDate')}
          />
        </div>
        {message('birthDate')}
      </div>
      <div className="input-group">
        <label htmlFor="signup-citizenId">
          Số CCCD <span className="req">*</span>
        </label>
        <div className="input-control-wrap">
          <IdCard size={18} className="input-icon" aria-hidden="true" />
          <input
            id="signup-citizenId"
            ref={refs.citizenId}
            inputMode="numeric"
            autoComplete="off"
            maxLength={12}
            placeholder="12 chữ số"
            value={citizenId}
            aria-invalid={!!errors.citizenId}
            aria-describedby={described('citizenId')}
            onChange={e => {
              setCitizenId(e.target.value);
              setErrors(x => ({ ...x, citizenId: undefined }));
            }}
            onBlur={blur('citizenId')}
          />
        </div>
        {message('citizenId')}
      </div>
      <div className="input-group">
        <label htmlFor="signup-permanentAddress">
          Địa chỉ thường trú <span className="req">*</span>
        </label>
        <div className="input-control-wrap">
          <MapPin size={18} className="input-icon" aria-hidden="true" />
          <input
            id="signup-permanentAddress"
            ref={refs.permanentAddress}
            autoComplete="street-address"
            maxLength={500}
            value={permanentAddress}
            aria-invalid={!!errors.permanentAddress}
            aria-describedby={described('permanentAddress')}
            onChange={e => {
              setPermanentAddress(e.target.value);
              setErrors(x => ({ ...x, permanentAddress: undefined }));
            }}
            onBlur={blur('permanentAddress')}
          />
        </div>
        {message('permanentAddress')}
      </div>
      <div className="input-group">
        <label htmlFor="signup-password">
          Mật khẩu <span className="req">*</span>
        </label>
        <div className="input-control-wrap">
          <Lock size={18} className="input-icon" aria-hidden="true" />
          <input
            id="signup-password"
            ref={refs.password}
            type={visible ? 'text' : 'password'}
            autoComplete="new-password"
            maxLength={50}
            placeholder="Từ 6 đến 50 ký tự"
            value={password}
            aria-invalid={!!errors.password}
            aria-describedby={['signup-meter', described('password')].filter(Boolean).join(' ')}
            onChange={e => {
              setPassword(e.target.value);
              setErrors(x => ({ ...x, password: undefined }));
            }}
            onBlur={blur('password')}
          />
          <button
            type="button"
            className="password-toggle-btn"
            aria-label={visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
            onClick={() => setVisible(!visible)}
          >
            {visible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
          </button>
        </div>
        <div className="auth-meter" id="signup-meter" data-level={level}>
          <span />
          <span />
          <span />
          <small>{['Độ mạnh mật khẩu', 'Quá ngắn', 'Tạm được', 'Mạnh'][level]}</small>
        </div>
        {message('password')}
      </div>
      <div className="input-group">
        <label htmlFor="signup-confirm">
          Nhập lại mật khẩu <span className="req">*</span>
        </label>
        <div className="input-control-wrap">
          <Lock size={18} className="input-icon" aria-hidden="true" />
          <input
            id="signup-confirm"
            ref={refs.confirm}
            type={visible ? 'text' : 'password'}
            autoComplete="new-password"
            maxLength={50}
            value={confirm}
            aria-invalid={!!errors.confirm}
            aria-describedby={described('confirm')}
            onChange={e => {
              setConfirm(e.target.value);
              setErrors(x => ({ ...x, confirm: undefined }));
            }}
            onBlur={blur('confirm')}
          />
        </div>
        {message('confirm')}
      </div>
      <div>
        <label className="auth-check">
          <input
            ref={refs.terms}
            type="checkbox"
            checked={terms}
            aria-invalid={!!errors.terms}
            aria-describedby={described('terms')}
            onChange={e => {
              setTerms(e.target.checked);
              setErrors(x => ({ ...x, terms: undefined }));
            }}
          />
          <span>
            Tôi đồng ý với{' '}
            <Link className="auth-link" to="/safety">
              Quy định đăng tin
            </Link>{' '}
            và{' '}
            <Link className="auth-link" to="/privacy">
              Chính sách bảo mật
            </Link>{' '}
            <span className="req">*</span>
          </span>
        </label>
        {message('terms')}
      </div>
      <button type="submit" className="register-submit-btn" disabled={busy} aria-busy={busy || undefined}>
        {busy ? 'Đang tạo tài khoản…' : 'Tạo tài khoản'}
      </button>
    </form>
  );
}
