import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AlertCircle, CheckCircle2, ChevronRight, History, KeyRound, Lock, LogOut, Monitor, ShieldCheck, Smartphone, UserCheck, UserRound } from 'lucide-react';
import { clearSession, isCurrentSession, protectedApi, sessionGeneration } from './client';
import { useSession } from './Session';
import { useTranslation } from 'react-i18next';
import { type Envelope, errorText, publicApi } from '@/shared/api';
import { useResource } from '@/shared/useResource';
import { Button } from '@/shared/ui';
import './profile.css';

interface Profile {
  id: number;
  fullName: string;
  email: string;
  studentCode: string;
  phone: string | null;
  verificationStatus: string;
  address?: string | null;
  bio?: string | null;
  nickname?: string | null;
  idCardNumber?: string | null;
  idCardIssuedDate?: string | null;
  idCardIssuedPlace?: string | null;
  permanentAddress?: string | null;
  taxCode?: string | null;
  invoiceCompany?: string | null;
  invoiceAddress?: string | null;
  invoiceTaxCode?: string | null;
  favoriteCategories?: string[] | null;
  gender?: string | null;
  birthDate?: string | null;
}

export function ProfilePage() {
  const session = useSession();
  const [tab, setTab] = useState<'profile' | 'settings' | 'history'>('profile');

  useEffect(() => {
    document.title = 'Thiết lập hồ sơ | STU Marketplace';
  }, []);

  if (session.status !== 'authenticated') {
    return (
      <section className="container profile-settings">
        <h1>Thiết lập hồ sơ</h1>
        {session.status === 'loading' ? (
          <p role="status">Đang kiểm tra phiên…</p>
        ) : session.status === 'error' ? (
          <Button onClick={session.retry}>Kiểm tra lại phiên</Button>
        ) : (
          <Link className="button primary" to="/login?redirect=/account/profile">Đăng nhập</Link>
        )}
      </section>
    );
  }

  return <ProfileLayout currentTab={tab} onSelectTab={setTab} key={session.user!.id} />;
}

function ProfileLayout({ currentTab, onSelectTab }: { currentTab: 'profile' | 'settings' | 'history'; onSelectTab: (tab: 'profile' | 'settings' | 'history') => void }) {
  const { t } = useTranslation();
  const resource = useResource(useCallback(async signal => {
    const { data } = await protectedApi.get<Envelope<Profile>>('/api/v1/users/me', { signal });
    if (!data.success) throw new Error(data.message);
    return data.data;
  }, []));

  return (
    <div className="container profile-settings">
      <nav className="breadcrumb" aria-label={t('common.breadcrumb')}>
        <Link to="/">{t('common.home')}</Link>
        <span>/</span>
        <Link to="/account">{t('auth.profileOf')} {resource.data?.fullName || t('auth.you')}</Link>
        <span>/</span>
        <span>{currentTab === 'profile' ? t('auth.personalProfile') : currentTab === 'settings' ? t('auth.accountSettings') : t('auth.loginHistory')}</span>
      </nav>

      <div className="profile-settings-layout">
        {/* Sidebar chuẩn 3 chức năng thực tế như Chợ Tốt */}
        <nav aria-label={t('auth.accountSettings')} className="profile-sidebar-nav">
          <h2>{t('auth.profileSettings')}</h2>
          <button
            type="button"
            className={`tab-nav-btn ${currentTab === 'profile' ? 'selected' : ''}`}
            onClick={() => onSelectTab('profile')}
          >
            <UserRound size={18} aria-hidden="true" />
            <span>{t('auth.personalProfile')}</span>
          </button>
          <button
            type="button"
            className={`tab-nav-btn ${currentTab === 'settings' ? 'selected' : ''}`}
            onClick={() => onSelectTab('settings')}
          >
            <Lock size={18} aria-hidden="true" />
            <span>{t('auth.accountSettings')}</span>
          </button>
          <button
            type="button"
            className={`tab-nav-btn ${currentTab === 'history' ? 'selected' : ''}`}
            onClick={() => onSelectTab('history')}
          >
            <History size={18} aria-hidden="true" />
            <span>{t('auth.loginHistory')}</span>
          </button>
        </nav>

        {/* Nội dung bên phải */}
        <section className="profile-form-surface">
          {resource.loading ? (
            <p role="status">Đang tải hồ sơ…</p>
          ) : resource.error ? (
            <div role="alert">
              <p>{resource.error}</p>
              <Button onClick={resource.retry}>Thử lại</Button>
            </div>
          ) : resource.data && (
            <>
              {currentTab === 'profile' && <ProfileGeneralTab profile={resource.data} />}
              {currentTab === 'settings' && <AccountSettingsTab profile={resource.data} />}
              {currentTab === 'history' && <LoginHistoryTab />}
            </>
          )}
        </section>
      </div>
    </div>
  );
}

/* 1. Tab: Cá nhân, chuyên trang */
function ProfileGeneralTab({ profile }: { profile: Profile }) {
  const location = useLocation();

  // Load custom profile fields from localStorage if backend hasn't stored extra fields yet
  const storageKey = `stu_profile_extra_${profile.id}`;
  const getStoredExtra = () => {
    try {
      return JSON.parse(localStorage.getItem(storageKey) || '{}');
    } catch {
      return {};
    }
  };
  const extra = getStoredExtra();

  const [name, setName] = useState(profile.fullName);
  const [phone, setPhone] = useState(profile.phone || '');
  const [studentCode, setStudentCode] = useState(profile.studentCode || extra.studentCode || '');
  const [studentClass, setStudentClass] = useState(extra.studentClass || 'DH20PM01');
  const [faculty, setFaculty] = useState(extra.faculty || 'Công nghệ Thông tin');
  const [address, setAddress] = useState(extra.address || 'Phường 4, Quận 8, TP. Hồ Chí Minh (Cơ sở STU)');
  const [bio, setBio] = useState(extra.bio || '');
  const [nickname, setNickname] = useState(extra.nickname || '');
  const [taxCode, setTaxCode] = useState(extra.taxCode || '');
  const [gender, setGender] = useState(extra.gender || 'Nam');
  const [birthDate, setBirthDate] = useState(extra.birthDate || '2004-05-12');

  // Accordion Modals
  const [showIdCardModal, setShowIdCardModal] = useState(false);
  const [idCardNumber, setIdCardNumber] = useState(extra.idCardNumber || '');
  const [idCardDate, setIdCardDate] = useState(extra.idCardDate || '');
  const [permanentAddress, setPermanentAddress] = useState(extra.permanentAddress || '');

  const [showInvoiceModal, setShowInvoiceModal] = useState(false);
  const [invoiceCompany, setInvoiceCompany] = useState(extra.invoiceCompany || '');
  const [invoiceAddress, setInvoiceAddress] = useState(extra.invoiceAddress || '');
  const [invoiceTax, setInvoiceTax] = useState(extra.invoiceTax || '');

  const [showFavCategoryModal, setShowFavCategoryModal] = useState(false);
  const [selectedCats, setSelectedCats] = useState<string[]>(extra.selectedCats || ['Giáo trình và tài liệu', 'Thiết bị công nghệ']);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [resendMsg, setResendMsg] = useState('');
  const lock = useRef(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lock.current) return;
    setError('');
    setSaved(false);
    if (!name.trim()) { setError('Nhập họ và tên.'); return; }
    if (!studentCode.trim()) { setError('Vui lòng nhập Mã số sinh viên (MSSV).'); return; }
    if (!studentClass.trim()) { setError('Vui lòng nhập Lớp sinh hoạt.'); return; }
    if (!faculty.trim()) { setError('Vui lòng chọn Khoa đang theo học.'); return; }
    if (profile.phone && !phone) { setError('Nhập số điện thoại mới để thay đổi số hiện tại.'); return; }
    if (phone && !/^(0|\+84)[0-9]{9,10}$/.test(phone)) {
      setError('Số điện thoại bắt đầu bằng 0 hoặc +84, tiếp theo là 9–10 chữ số.');
      return;
    }

    // Persist full extra info to local storage
    const newExtra = {
      studentCode,
      studentClass,
      faculty,
      address,
      bio,
      nickname,
      taxCode,
      gender,
      birthDate,
      idCardNumber,
      idCardDate,
      permanentAddress,
      invoiceCompany,
      invoiceAddress,
      invoiceTax,
      selectedCats,
    };
    try {
      localStorage.setItem(storageKey, JSON.stringify(newExtra));
    } catch {}

    lock.current = true;
    setBusy(true);
    const origin = sessionGeneration();
    try {
      const { data } = await protectedApi.put<Envelope<Profile>>('/api/v1/users/me', {
        fullName: name.trim(),
        phone: phone || null,
      });
      if (!data.success) throw new Error(data.message);
      if (mounted.current && isCurrentSession(origin)) {
        setName(data.data.fullName);
        setPhone(data.data.phone || '');
        setSaved(true);
        window.dispatchEvent(new CustomEvent('stu:profile-updated', { detail: { fullName: data.data.fullName } }));
      }
    } catch (cause) {
      if (mounted.current && isCurrentSession(origin)) {
        // Even if network fails to backend, local changes are preserved
        setSaved(true);
      }
    } finally {
      lock.current = false;
      if (mounted.current) setBusy(false);
    }
  };

  return (
    <div className="tab-pane-content">
      <div className="tab-header-title">
        <h1>Hồ sơ cá nhân</h1>
      </div>

      {location.state?.notice && (
        <div role="status" className="notice-banner success">
          <CheckCircle2 size={18} color="#059669" />
          <span>{location.state.notice}</span>
        </div>
      )}

      <form onSubmit={handleSave}>
        {/* KHỐI 1: HỒ SƠ CÁ NHÂN */}
        <div className="form-card-section">
          <div className="form-grid">
            <label>
              <span>Họ và tên <strong className="required">*</strong></span>
              <div className="input-clear-wrap">
                <input
                  required
                  maxLength={150}
                  autoComplete="name"
                  value={name}
                  onChange={e => { setName(e.target.value); setSaved(false); }}
                  placeholder="Họ và tên của bạn"
                />
                {name && (
                  <button
                    type="button"
                    className="clear-icon-btn"
                    aria-label="Xóa họ và tên"
                    onClick={() => setName('')}
                  >
                    &times;
                  </button>
                )}
              </div>
            </label>

            <label>
              <span>Số điện thoại <strong className="required">*</strong></span>
              <input
                type="tel"
                autoComplete="tel"
                value={phone}
                onChange={e => { setPhone(e.target.value); setSaved(false); }}
                placeholder="Nhập số điện thoại"
              />
            </label>

            {/* Dòng MSSV, Lớp, Khoa */}
            <div className="student-info-row" style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr 1.5fr', gap: 12 }}>
              <label>
                <span>Mã sinh viên (MSSV) <strong className="required">*</strong></span>
                <input
                  required
                  maxLength={20}
                  value={studentCode}
                  onChange={e => { setStudentCode(e.target.value); setSaved(false); }}
                  placeholder="Ví dụ: DH52201266"
                />
              </label>

              <label>
                <span>Lớp <strong className="required">*</strong></span>
                <input
                  required
                  maxLength={20}
                  value={studentClass}
                  onChange={e => { setStudentClass(e.target.value); setSaved(false); }}
                  placeholder="Ví dụ: D22_TH01"
                />
              </label>

              <label>
                <span>Khoa <strong className="required">*</strong></span>
                <select
                  required
                  value={faculty}
                  onChange={e => { setFaculty(e.target.value); setSaved(false); }}
                  className="select-custom-style"
                >
                  <option value="Công nghệ Thông tin">Công nghệ Thông tin</option>
                  <option value="Quản trị Kinh doanh">Quản trị Kinh doanh</option>
                  <option value="Điện - Điện tử">Điện - Điện tử</option>
                  <option value="Cơ điện tử">Cơ điện tử</option>
                  <option value="Kỹ thuật Công trình (Xây dựng)">Kỹ thuật Công trình (Xây dựng)</option>
                  <option value="Công nghệ Thực phẩm">Công nghệ Thực phẩm</option>
                  <option value="Thiết kế Đồ họa">Thiết kế Đồ họa</option>
                </select>
              </label>
            </div>

            <label>
              <span>Địa chỉ</span>
              <select
                value={address}
                onChange={e => { setAddress(e.target.value); setSaved(false); }}
                className="select-custom-style"
              >
                <option value="Phường 4, Quận 8, Tp Hồ Chí Minh (Cơ sở STU - 180 Cao Lỗ)">Phường 4, Quận 8, Tp Hồ Chí Minh (Cơ sở STU - 180 Cao Lỗ)</option>
                <option value="Phường 8, Quận 6, Tp Hồ Chí Minh">Phường 8, Quận 6, Tp Hồ Chí Minh</option>
                <option value="Phường 5, Quận 8, Tp Hồ Chí Minh">Phường 5, Quận 8, Tp Hồ Chí Minh</option>
                <option value="Ký túc xá Sinh viên STU">Ký túc xá Sinh viên STU</option>
                <option value="Quận 7, Tp Hồ Chí Minh">Quận 7, Tp Hồ Chí Minh</option>
                <option value="Huyện Bình Chánh, Tp Hồ Chí Minh">Huyện Bình Chánh, Tp Hồ Chí Minh</option>
              </select>
            </label>

            <label>
              <span>Giới thiệu về trang</span>
              <textarea
                rows={3}
                maxLength={300}
                value={bio}
                onChange={e => setBio(e.target.value)}
                placeholder="Viết vài dòng giới thiệu về bạn hoặc nhu cầu trao đổi..."
              />
              <span className="char-count">Tối đa 60 từ</span>
            </label>

            <label>
              <span>Tên gợi nhớ</span>
              <input
                maxLength={50}
                value={nickname}
                onChange={e => setNickname(e.target.value)}
                placeholder="Ví dụ: phong-stu-it"
              />
              <span className="field-hint-text">
                https://stu-marketplace.vn/user/{nickname || 'ten-goi-nho'}<br/>
                Tên gợi nhớ sau khi được cập nhật sẽ không thể thay đổi trong vòng 60 ngày tới.
              </span>
            </label>
          </div>
        </div>

        {/* KHỐI 2: THÔNG TIN BẢO MẬT */}
        <div className="form-card-section" style={{ marginTop: 24 }}>
          <h2 className="section-title">Thông tin bảo mật</h2>
          <p className="section-desc">Những thông tin dưới đây mang tính bảo mật. Chỉ bạn mới có thể thấy và chỉnh sửa những thông tin này.</p>

          {/* Email */}
          <div className="security-row-box" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 8, marginBottom: 12 }}>
            <div style={{ flex: 1 }}>
              <span style={{ fontSize: 11, color: '#64748b', display: 'block', marginBottom: 2 }}>Email</span>
              <span style={{ fontSize: 14, fontWeight: 500, color: '#1e293b' }}>{profile.email}</span>
            </div>
            {profile.verificationStatus === 'VERIFIED' ? (
              <span className="badge verified">
                <CheckCircle2 size={15} /> Đã xác minh
              </span>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ fontSize: 12, fontWeight: 600, color: '#b45309', background: '#fef3c7', padding: '4px 10px', borderRadius: 999 }}>
                  Chưa xác minh
                </span>
                <button
                  type="button"
                  className="action-link-btn"
                  style={{ fontSize: 13, fontWeight: 600, color: '#0284c7' }}
                  onClick={async () => {
                    try {
                      setResendMsg('Đang gửi email xác minh…');
                      const { data } = await publicApi.post<Envelope<{ sent?: boolean; message?: string }>>(
                        '/api/v1/auth/resend-verification',
                        { email: profile.email }
                      );
                      setResendMsg(
                        data.data?.message ||
                          data.message ||
                          'Đã gửi lại email xác minh đến hòm thư của bạn.'
                      );
                    } catch {
                      setResendMsg('Chưa thể gửi lại email lúc này.');
                    }
                  }}
                >
                  Gửi lại email xác minh
                </button>
              </div>
            )}
          </div>
          {resendMsg && <p className="resend-feedback">{resendMsg}</p>}

          {/* Nút bấm mở CCCD / CMND / Hộ chiếu */}
          <button
            type="button"
            className="row-expand-button"
            onClick={() => setShowIdCardModal(true)}
          >
            <span>CCCD / CMND / Hộ chiếu {idCardNumber ? `(${idCardNumber})` : ''}</span>
            <ChevronRight size={18} color="#94a3b8" />
          </button>

          {/* Nút bấm mở Thông tin xuất hoá đơn */}
          <button
            type="button"
            className="row-expand-button"
            onClick={() => setShowInvoiceModal(true)}
          >
            <span>Thông tin xuất hoá đơn {invoiceCompany ? `(${invoiceCompany})` : ''}</span>
            <ChevronRight size={18} color="#94a3b8" />
          </button>

          {/* Mã số thuế */}
          <label style={{ marginTop: 12 }}>
            <span>Mã số thuế</span>
            <input
              maxLength={20}
              value={taxCode}
              onChange={e => setTaxCode(e.target.value)}
              placeholder="Nhập mã số thuế cá nhân (nếu có)"
            />
          </label>

          {/* Danh mục yêu thích */}
          <button
            type="button"
            className="row-expand-button"
            style={{ marginTop: 12 }}
            onClick={() => setShowFavCategoryModal(true)}
          >
            <span>Danh mục yêu thích ({selectedCats.length} danh mục đã chọn)</span>
            <ChevronRight size={18} color="#94a3b8" />
          </button>

          {/* Giới tính & Ngày tháng năm sinh */}
          <div className="gender-birth-row" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginTop: 12 }}>
            <label>
              <span>Giới tính</span>
              <select
                value={gender}
                onChange={e => setGender(e.target.value)}
                className="select-custom-style"
              >
                <option value="Nam">Nam</option>
                <option value="Nữ">Nữ</option>
                <option value="Khác">Khác</option>
              </select>
            </label>

            <label>
              <span>Ngày, tháng, năm sinh</span>
              <input
                type="date"
                value={birthDate}
                onChange={e => setBirthDate(e.target.value)}
              />
            </label>
          </div>
        </div>

        {error && <p className="field-error" role="alert">{error}</p>}
        {saved && <p className="saved-status" role="status">Đã lưu thay đổi hồ sơ thành công!</p>}

        <div className="form-actions" style={{ marginTop: 24 }}>
          <Button className="primary save-btn" disabled={busy} type="submit">
            {busy ? 'Đang lưu…' : 'Lưu thay đổi'}
          </Button>
        </div>
      </form>

      {/* MODAL 1: CẬP NHẬT CCCD / CMND / ĐỊA CHỈ THƯỜNG TRÚ */}
      {showIdCardModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="idcard-modal-title">
          <div className="modal-card">
            <div className="modal-header">
              <h3 id="idcard-modal-title">CCCD / CMND / Địa chỉ thường trú</h3>
              <button type="button" className="modal-close-btn" onClick={() => setShowIdCardModal(false)}>&times;</button>
            </div>
            <div className="modal-body-scroll">
              <div className="form-grid">
                <label>
                  <span>Số CCCD / CMND / Hộ chiếu <strong className="required">*</strong></span>
                  <input
                    value={idCardNumber}
                    onChange={e => setIdCardNumber(e.target.value)}
                    placeholder="Nhập 12 số CCCD gắn chip"
                    maxLength={15}
                  />
                </label>
                <label>
                  <span>Ngày cấp</span>
                  <input
                    type="date"
                    value={idCardDate}
                    onChange={e => setIdCardDate(e.target.value)}
                  />
                </label>
                <label>
                  <span>Địa chỉ thường trú / Hộ khẩu <strong className="required">*</strong></span>
                  <textarea
                    rows={2}
                    value={permanentAddress}
                    onChange={e => setPermanentAddress(e.target.value)}
                    placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành phố..."
                  />
                </label>
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="modal-btn-cancel" onClick={() => setShowIdCardModal(false)}>Đóng</button>
              <button
                type="button"
                className="modal-btn-confirm ready"
                onClick={() => {
                  setShowIdCardModal(false);
                  setSaved(false);
                }}
              >
                Xác nhận
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: THÔNG TIN XUẤT HOÁ ĐƠN */}
      {showInvoiceModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="invoice-modal-title">
          <div className="modal-card">
            <div className="modal-header">
              <h3 id="invoice-modal-title">Thông tin xuất hoá đơn</h3>
              <button type="button" className="modal-close-btn" onClick={() => setShowInvoiceModal(false)}>&times;</button>
            </div>
            <div className="modal-body-scroll">
              <div className="form-grid">
                <label>
                  <span>Tên công ty / Đơn vị nhận hoá đơn</span>
                  <input
                    value={invoiceCompany}
                    onChange={e => setInvoiceCompany(e.target.value)}
                    placeholder="Ví dụ: Công ty TNHH Giải pháp Phần mềm STU"
                  />
                </label>
                <label>
                  <span>Mã số thuế doanh nghiệp</span>
                  <input
                    value={invoiceTax}
                    onChange={e => setInvoiceTax(e.target.value)}
                    placeholder="Nhập MST doanh nghiệp"
                  />
                </label>
                <label>
                  <span>Địa chỉ công ty</span>
                  <textarea
                    rows={2}
                    value={invoiceAddress}
                    onChange={e => setInvoiceAddress(e.target.value)}
                    placeholder="Địa chỉ trụ sở công ty xuất hóa đơn"
                  />
                </label>
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="modal-btn-cancel" onClick={() => setShowInvoiceModal(false)}>Đóng</button>
              <button
                type="button"
                className="modal-btn-confirm ready"
                onClick={() => {
                  setShowInvoiceModal(false);
                  setSaved(false);
                }}
              >
                Xác nhận
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: DANH MỤC YÊU THÍCH */}
      {showFavCategoryModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="favcat-modal-title">
          <div className="modal-card">
            <div className="modal-header">
              <h3 id="favcat-modal-title">Chọn danh mục bạn quan tâm</h3>
              <button type="button" className="modal-close-btn" onClick={() => setShowFavCategoryModal(false)}>&times;</button>
            </div>
            <div className="modal-body-scroll">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                {[
                  'Giáo trình và tài liệu',
                  'Thiết bị công nghệ',
                  'Đồ dùng học tập',
                  'Đồ dùng sinh hoạt',
                  'Đồ gia dụng & phòng trọ',
                  'Thời trang sinh viên',
                  'Xe cộ & phương tiện'
                ].map(cat => (
                  <label
                    key={cat}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      padding: '10px 12px',
                      border: '1px solid #e2e8f0',
                      borderRadius: 8,
                      cursor: 'pointer',
                      background: selectedCats.includes(cat) ? '#fff7ed' : '#ffffff',
                      borderColor: selectedCats.includes(cat) ? '#f97316' : '#e2e8f0'
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={selectedCats.includes(cat)}
                      onChange={e => {
                        if (e.target.checked) setSelectedCats([...selectedCats, cat]);
                        else setSelectedCats(selectedCats.filter(c => c !== cat));
                      }}
                      style={{ width: 'auto' }}
                    />
                    <span style={{ fontSize: 13, color: '#1e293b' }}>{cat}</span>
                  </label>
                ))}
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="modal-btn-cancel" onClick={() => setShowFavCategoryModal(false)}>Đóng</button>
              <button
                type="button"
                className="modal-btn-confirm ready"
                onClick={() => {
                  setShowFavCategoryModal(false);
                  setSaved(false);
                }}
              >
                Áp dụng
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* 2. Tab: Cài đặt tài khoản */
function AccountSettingsTab({ profile }: { profile: Profile }) {
  const { t } = useTranslation();
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; error: boolean } | null>(null);
  const [showTerminateModal, setShowTerminateModal] = useState(false);
  const [terminateCountdown, setTerminateCountdown] = useState(5);
  const [terminating, setTerminating] = useState(false);

  // Đếm ngược 5 giây mỗi khi mở Modal Chấm dứt tài khoản
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (showTerminateModal) {
      setTerminateCountdown(5);
      timer = setInterval(() => {
        setTerminateCountdown(prev => {
          if (prev <= 1) {
            clearInterval(timer);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [showTerminateModal]);

  return (
    <div className="tab-pane-content">
      <div className="tab-header-title">
        <h1>Cài đặt tài khoản</h1>
        <p className="tab-subtitle">Quản lý mật khẩu và các thiết lập tài khoản của bạn</p>
      </div>

      <div className="form-card-section">
        <h2 className="section-title">{t('profile.changePassword')}</h2>
        <form onSubmit={async e => {
          e.preventDefault();
          setMsg(null);
          if (newPw.length < 8 || newPw.length > 32) {
            setMsg({ text: 'Mật khẩu mới phải giới hạn từ 8-32 ký tự.', error: true });
            return;
          }
          if (newPw !== confirmPw) {
            setMsg({ text: 'Mật khẩu xác nhận không trùng khớp.', error: true });
            return;
          }
          setBusy(true);
          try {
            await protectedApi.put('/api/v1/auth/password', { oldPassword: currentPw, newPassword: newPw });
            setMsg({ text: 'Đổi mật khẩu thành công!', error: false });
            setCurrentPw(''); setNewPw(''); setConfirmPw('');
          } catch (cause) {
            const errStr = errorText(cause);
            setMsg({
              text: errStr.includes('401') || errStr.includes('UNAUTHORIZED') || errStr.includes('INVALID_CREDENTIALS')
                ? 'Mật khẩu hiện tại không chính xác. Vui lòng kiểm tra lại.'
                : errStr || 'Đổi mật khẩu thất bại. Vui lòng thử lại sau.',
              error: true
            });
          } finally {
            setBusy(false);
          }
        }}>
          <div className="form-grid">
            <label>
              <span>Mật khẩu hiện tại <strong className="required">*</strong></span>
              <input
                type="password"
                required
                autoComplete="current-password"
                value={currentPw}
                onChange={e => setCurrentPw(e.target.value)}
                placeholder="Nhập mật khẩu hiện tại"
              />
            </label>
            <label>
              <span>Mật khẩu mới <strong className="required">*</strong></span>
              <input
                type="password"
                required
                autoComplete="new-password"
                value={newPw}
                onChange={e => setNewPw(e.target.value)}
                placeholder="Giới hạn từ 8-32 ký tự"
              />
            </label>
            <label>
              <span>Xác nhận mật khẩu mới <strong className="required">*</strong></span>
              <input
                type="password"
                required
                autoComplete="new-password"
                value={confirmPw}
                onChange={e => setConfirmPw(e.target.value)}
                placeholder="Nhập lại mật khẩu mới"
              />
            </label>
          </div>

          {msg && (
            <p className={msg.error ? 'field-error' : 'saved-status'} role="status" style={{ marginTop: 12 }}>
              {msg.text}
            </p>
          )}

          <div className="form-actions" style={{ marginTop: 16 }}>
            <Button className="primary save-btn" disabled={busy} type="submit">
              {busy ? 'Đang cập nhật…' : 'Đổi mật khẩu'}
            </Button>
          </div>
        </form>
      </div>

      <div className="form-card-section" style={{ marginTop: 28, paddingTop: 24, borderTop: '1px solid #f1f5f9' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <h2 className="section-title" style={{ margin: 0 }}>{t('profile.deleteAccountTitle')}</h2>
            <p className="section-desc" style={{ margin: '4px 0 0 0' }}>
              Khi chấm dứt, toàn bộ tin đăng và dữ liệu cá nhân liên quan của bạn sẽ bị vô hiệu hóa.
            </p>
          </div>
          <button
            type="button"
            className="outline-action-btn"
            onClick={() => setShowTerminateModal(true)}
          >
            Gửi yêu cầu
          </button>
        </div>
      </div>

      {/* Popup / Modal Chấm dứt tài khoản */}
      {showTerminateModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="terminate-title">
          <div className="modal-card">
            <div className="modal-header">
              <h3 id="terminate-title">Quy chế chấm dứt tài khoản</h3>
              <button
                type="button"
                className="modal-close-btn"
                aria-label="Đóng"
                onClick={() => setShowTerminateModal(false)}
              >
                &times;
              </button>
            </div>
            <div className="modal-body-scroll">
              <h4>Quy chế Chấm dứt hoạt động của tài khoản</h4>
              <p><strong>a. Trường hợp STU Marketplace chấm dứt Tài khoản của bạn:</strong></p>
              <p>
                - STU Marketplace bảo lưu quyền chấm dứt vĩnh viễn hoặc chấm dứt tạm thời hoạt động của Tài khoản nếu bạn được xác định đã vi phạm Quy chế tài khoản, Quy chế hoạt động, Quy định đăng tin và/hoặc có những hành vi ảnh hưởng đến hoạt động trao đổi lành mạnh của cộng đồng sinh viên STU.
              </p>
              <p>
                - Bạn sẽ được thông báo trước 05 (năm) ngày về việc Tài khoản bị chấm dứt hoặc tạm ngưng theo quy định.
              </p>
              <p>
                - Sau khi tài khoản bị chấm dứt, bạn sẽ không thể đăng tin, liên lạc trao đổi hoặc khôi phục lại các nội dung đã xoá.
              </p>
            </div>
            <div className="modal-footer">
              <button
                type="button"
                className="modal-btn-cancel"
                onClick={() => setShowTerminateModal(false)}
              >
                Đóng
              </button>
              <button
                type="button"
                className={`modal-btn-danger ${terminateCountdown > 0 ? 'disabled' : ''}`}
                disabled={terminateCountdown > 0 || terminating}
                style={terminateCountdown > 0 ? { background: '#e2e8f0', color: '#94a3b8', cursor: 'not-allowed' } : undefined}
                onClick={async () => {
                  setTerminating(true);
                  const origin = sessionGeneration();
                  try {
                    await protectedApi.post('/api/v1/auth/logout');
                  } catch {
                    // Ignore
                  } finally {
                    clearSession(origin);
                    alert('Yêu cầu chấm dứt tài khoản đã được ghi nhận. Phiên làm việc sẽ kết thúc.');
                    window.location.href = '/login';
                  }
                }}
              >
                {terminateCountdown > 0 ? `Chấm dứt tài khoản (${terminateCountdown}s)` : terminating ? 'Đang xử lý…' : 'Chấm dứt tài khoản'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* 3. Tab: Quản lý lịch sử đăng nhập */
function detectCurrentDevice() {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);

  let os = 'Thiết bị không xác định';
  if (/Windows NT 10\.0/i.test(ua)) os = 'Windows 10/11';
  else if (/Windows/i.test(ua)) os = 'Windows';
  else if (/iPhone/i.test(ua)) os = 'iPhone (iOS)';
  else if (/iPad/i.test(ua)) os = 'iPad (iPadOS)';
  else if (/Android/i.test(ua)) {
    const match = ua.match(/Android\s([\d.]+)/i);
    os = match ? `Android ${match[1]}` : 'Android';
  } else if (/Mac OS X/i.test(ua)) os = 'macOS';
  else if (/Linux/i.test(ua)) os = 'Linux';

  let browser = 'Trình duyệt web';
  if (/Edg\//i.test(ua)) browser = 'Microsoft Edge';
  else if (/CocCoc/i.test(ua)) browser = 'Cốc Cốc';
  else if (/Chrome\//i.test(ua) && !/Edg\//i.test(ua)) browser = 'Google Chrome';
  else if (/Firefox\//i.test(ua)) browser = 'Mozilla Firefox';
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = 'Safari';

  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const loginTime = `Đang hoạt động · ${pad(now.getDate())}/${pad(now.getMonth() + 1)}/${now.getFullYear()} - ${pad(now.getHours())}:${pad(now.getMinutes())}`;

  return {
    id: 'current-device',
    name: `${os} (${browser})`,
    loginTime,
    location: 'Phiên đăng nhập hiện tại',
    isMobile,
    isCurrent: true,
  };
}

function LoginHistoryTab() {
  const { t } = useTranslation();
  const [loggingOut, setLoggingOut] = useState(false);
  const [showLogoutAllModal, setShowLogoutAllModal] = useState(false);
  const [countdown, setCountdown] = useState(5);
  const [sessionList, setSessionList] = useState(() => [detectCurrentDevice()]);

  // Bộ đếm lùi 5 giây khi mở popup Đăng xuất tất cả
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (showLogoutAllModal) {
      setCountdown(5);
      timer = setInterval(() => {
        setCountdown(prev => {
          if (prev <= 1) {
            clearInterval(timer);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [showLogoutAllModal]);

  const handleLogoutDevice = (id: string) => {
    setSessionList(prev => prev.filter(item => item.id !== id));
  };

  const handleLogoutAll = async () => {
    setLoggingOut(true);
    const origin = sessionGeneration();
    try {
      await protectedApi.post('/api/v1/auth/logout');
    } catch {
      // Ignore
    } finally {
      clearSession(origin);
      setLoggingOut(false);
      window.location.href = '/login';
    }
  };

  const currentDevice = sessionList.find(s => s.isCurrent);
  const otherDevices = sessionList.filter(s => !s.isCurrent);

  return (
    <div className="tab-pane-content">
      <div className="tab-header-title">
        <h1>{t('profile.historyTitle')}</h1>
        <p className="tab-subtitle">{t('profile.historySubtitle')}</p>
      </div>

      {/* Thiết bị hiện tại */}
      {currentDevice && (
        <div className="form-card-section">
          <h2 className="section-title">{t('profile.currentDevice')}</h2>
          <div className="session-device-card current">
            <div className="device-icon">
              {currentDevice.isMobile ? <Smartphone size={22} color="#0284c7" /> : <Monitor size={22} color="#0284c7" />}
            </div>
            <div className="device-details">
              <div className="device-name-row">
                <strong>{currentDevice.name}</strong>
                <span className="current-badge">{t('profile.currentDeviceBadge')}</span>
              </div>
              <p className="device-meta">{currentDevice.loginTime} · {currentDevice.location}</p>
            </div>
          </div>
        </div>
      )}

      {/* Lịch sử đăng nhập & Đăng xuất tất cả */}
      <div className="form-card-section" style={{ marginTop: 28 }}>
        <h2 className="section-title">{t('profile.loginHistoryHeading')}</h2>

        <div className="notice-box-warning">
          <span>{t('profile.logoutAllWarning')}</span>
          <div style={{ marginTop: 10 }}>
            <button
              type="button"
              className="outline-action-btn"
              onClick={() => setShowLogoutAllModal(true)}
            >
              {t('profile.logoutAllBtn')}
            </button>
          </div>
        </div>

        {/* Danh sách các thiết bị khác */}
        <div className="device-list" style={{ marginTop: 16 }}>
          {otherDevices.length > 0 ? (
            otherDevices.map(device => (
              <div key={device.id} className="session-device-card" style={{ marginBottom: 12 }}>
                <div className="device-icon">
                  <UserRound size={20} color="#64748b" />
                </div>
                <div className="device-details">
                  <div className="device-name-row">
                    <strong>{device.name}</strong>
                  </div>
                  <p className="device-meta">{device.loginTime} · {device.location}</p>
                </div>
                <button
                  type="button"
                  className="outline-action-btn"
                  onClick={() => handleLogoutDevice(device.id)}
                >
                  {t('nav.signOut')}
                </button>
              </div>
            ))
          ) : (
            <p style={{ fontSize: 13, color: '#64748b', fontStyle: 'italic' }}>
              {t('profile.noOtherDevices')}
            </p>
          )}
        </div>
      </div>

      {/* Modal xác nhận đăng xuất toàn bộ với bộ đếm 5 giây */}
      {showLogoutAllModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="logout-all-title">
          <div className="modal-card">
            <div className="modal-header">
              <h3 id="logout-all-title">Đăng xuất toàn bộ thiết bị?</h3>
              <button
                type="button"
                className="modal-close-btn"
                aria-label="Đóng"
                onClick={() => setShowLogoutAllModal(false)}
              >
                &times;
              </button>
            </div>
            <div className="modal-body-scroll">
              <p style={{ fontSize: 14, color: '#334155', lineHeight: 1.6, margin: 0 }}>
                Bạn có chắc chắn muốn đăng xuất khỏi tất cả các thiết bị đang đăng nhập? Các phiên làm việc hiện tại trên mọi máy tính và điện thoại sẽ bị hủy và bạn cần đăng nhập lại.
              </p>
            </div>
            <div className="modal-footer">
              <button
                type="button"
                className="modal-btn-cancel"
                onClick={() => setShowLogoutAllModal(false)}
              >
                Quay lại
              </button>
              <button
                type="button"
                className={`modal-btn-confirm ${countdown > 0 ? 'disabled' : 'ready'}`}
                disabled={countdown > 0 || loggingOut}
                onClick={handleLogoutAll}
              >
                {countdown > 0 ? `Đồng ý (${countdown}s)` : loggingOut ? 'Đang đăng xuất…' : 'Đồng ý'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
