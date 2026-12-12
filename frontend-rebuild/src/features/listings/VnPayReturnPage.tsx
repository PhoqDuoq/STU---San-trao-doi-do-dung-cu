import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import { protectedApi } from '@/features/session/client';
import { errorText } from '@/shared/api';
import { ownerApi } from './ownerApi';

export function VnPayReturnPage() {
  const [searchParams] = useSearchParams();
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('Đang xác thực kết quả thanh toán VNPay…');
  const [listingId, setListingId] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    async function verify() {
      try {
        const query = searchParams.toString();
        if (!query || !searchParams.get('vnp_SecureHash')) {
          if (active) {
            setStatus('error');
            setMessage('Thiếu thông tin xác thực từ cổng thanh toán VNPay.');
          }
          return;
        }

        const res = await protectedApi.get<{
          success: boolean;
          data?: {
            success: boolean;
            listingId?: number;
            message?: string;
          };
        }>(`/api/v1/billing/vnpay/return?${query}`);

        const data = res.data?.data;
        if (!data?.success || !data.listingId) {
          if (active) {
            setStatus('error');
            setListingId(data?.listingId ?? null);
            setMessage(data?.message || 'Thanh toán VNPay chưa thành công. Tin đăng vẫn được lưu ở trạng thái Nháp.');
          }
          return;
        }

        setListingId(data.listingId);
        await ownerApi.review(data.listingId);

        if (active) {
          setStatus('success');
          setMessage('Thanh toán phí đăng tin qua VNPay thành công! Tin đăng đã được chuyển sang trạng thái Chờ duyệt.');
        }
      } catch (err) {
        if (active) {
          setStatus('error');
          setMessage(errorText(err) || 'Không thể xác thực giao dịch VNPay.');
        }
      }
    }
    void verify();
    return () => {
      active = false;
    };
  }, [searchParams]);

  return (
    <section className="container r2-page" style={{ maxWidth: 620, margin: '48px auto', textAlign: 'center' }}>
      <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 16, padding: 32 }}>
        {status === 'loading' && (
          <>
            <Loader2 size={44} className="spin" style={{ color: '#0284c7', margin: '0 auto 16px' }} />
            <h1>Đang xử lý thanh toán</h1>
            <p style={{ color: '#64748b' }}>{message}</p>
          </>
        )}
        {status === 'success' && (
          <>
            <CheckCircle2 size={48} style={{ color: '#16a34a', margin: '0 auto 16px' }} />
            <h1>Thanh toán thành công</h1>
            <p style={{ color: '#334155', marginBottom: 24 }}>{message}</p>
            <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
              <Link className="button primary" to="/my-listings">
                Xem Tin của tôi
              </Link>
              {listingId && (
                <Link className="button" to={`/listings/${listingId}`}>
                  Xem tin đăng
                </Link>
              )}
            </div>
          </>
        )}
        {status === 'error' && (
          <>
            <AlertCircle size={48} style={{ color: '#dc2626', margin: '0 auto 16px' }} />
            <h1>Thanh toán chưa hoàn tất</h1>
            <p style={{ color: '#334155', marginBottom: 24 }}>{message}</p>
            <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
              <Link className="button primary" to="/my-listings">
                Quay lại Tin của tôi
              </Link>
              {listingId && (
                <Link className="button" to={`/listings/${listingId}/edit`}>
                  Thử thanh toán lại
                </Link>
              )}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
