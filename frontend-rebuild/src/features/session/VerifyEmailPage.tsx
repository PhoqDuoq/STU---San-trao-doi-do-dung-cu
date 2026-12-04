import { useEffect, useState, useRef } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import { CheckCircle2, AlertCircle, ArrowRight, Loader2 } from 'lucide-react';
import { publicApi, type Envelope } from '@/shared/api';
import { Button } from '@/shared/ui';
import { useSession } from './Session';

export function VerifyEmailPage() {
  const [params] = useSearchParams();
  const token = params.get('token');
  const navigate = useNavigate();
  const session = useSession();

  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [errorMessage, setErrorMessage] = useState('');
  const handled = useRef(false);

  useEffect(() => {
    document.title = 'Xác minh email | STU Marketplace';
  }, []);

  useEffect(() => {
    if (handled.current) return;
    if (!token) {
      setStatus('error');
      setErrorMessage('Không tìm thấy mã xác minh email trong liên kết.');
      return;
    }

    handled.current = true;
    (async () => {
      try {
        const { data } = await publicApi.get<Envelope<any>>('/api/v1/auth/verify-email', {
          params: { token },
        });

        if (data.success) {
          if (data.data && localStorage.getItem('accessToken')) {
            localStorage.setItem('user', JSON.stringify(data.data));
            window.dispatchEvent(new Event('stu:session-changed'));
          }
          setStatus('success');
          // Chờ 1.5 giây để người dùng thấy thông báo xác minh thành công trước khi điều hướng
          setTimeout(() => {
            if (session.status === 'authenticated' || localStorage.getItem('accessToken')) {
              navigate('/account/profile', {
                replace: true,
                state: { notice: 'Đã xác minh email STU thành công!' },
              });
            } else {
              navigate('/login?verified=true', {
                replace: true,
                state: { notice: 'Đã xác minh email thành công! Vui lòng đăng nhập.' },
              });
            }
          }, 1500);
        } else {
          setStatus('error');
          setErrorMessage(data.message || 'Mã xác minh không hợp lệ hoặc đã hết hạn.');
        }
      } catch (err: any) {
        setStatus('error');
        const msg = err.response?.data?.message || err.message || 'Mã xác minh email không hợp lệ hoặc đã hết hạn.';
        setErrorMessage(msg);
      }
    })();
  }, [token, session.status, navigate]);

  return (
    <section className="container" style={{ maxWidth: 540, margin: '60px auto', padding: '0 16px' }}>
      <div style={{ background: '#ffffff', borderRadius: 16, padding: '40px 32px', textAlign: 'center', boxShadow: '0 4px 20px rgba(0,0,0,0.06)', border: '1px solid #e2e8f0' }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 64, height: 64, borderRadius: '50%', marginBottom: 20, background: status === 'loading' ? '#f1f5f9' : status === 'success' ? '#dcfce7' : '#fee2e2' }}>
          {status === 'loading' ? (
            <Loader2 size={32} color="#64748b" className="animate-spin" />
          ) : status === 'success' ? (
            <CheckCircle2 size={36} color="#16a34a" />
          ) : (
            <AlertCircle size={36} color="#dc2626" />
          )}
        </div>

        <h1 style={{ fontSize: 24, fontWeight: 700, color: '#0f172a', marginBottom: 12 }}>
          {status === 'loading' ? 'Đang xác minh email STU…' : status === 'success' ? 'Xác minh email thành công!' : 'Xác minh không thành công'}
        </h1>

        <p style={{ color: '#475569', fontSize: 15, lineHeight: 1.6, marginBottom: 28 }}>
          {status === 'loading' ? (
            'Hệ thống đang kiểm tra mã xác minh từ liên kết của bạn. Vui lòng chờ trong giây lát…'
          ) : status === 'success' ? (
            'Địa chỉ email STU của bạn đã được xác minh hợp lệ. Hệ thống đang tự động chuyển hướng…'
          ) : (
            errorMessage
          )}
        </p>

        {status === 'success' && (
          <div>
            <Button
              className="primary"
              onClick={() => {
                if (session.status === 'authenticated') {
                  navigate('/account/profile', { replace: true });
                } else {
                  navigate('/login?verified=true', { replace: true });
                }
              }}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}
            >
              Tiếp tục ngay <ArrowRight size={16} />
            </Button>
          </div>
        )}

        {status === 'error' && (
          <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
            <Link className="button primary" to="/login">
              Đến trang đăng nhập
            </Link>
            <Link className="button" to="/">
              Về trang chủ
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}
