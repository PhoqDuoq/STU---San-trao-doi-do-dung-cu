import { ChatButton } from '@/features/chat/Chat';
import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ChevronRight, Eye, Flag, ImageOff, ShieldCheck, UserRound, X } from 'lucide-react';
import { ReportModal } from './ReportModal';
import { useSession } from '@/features/session/Session';
import { getData, displayDate, conditionLabels, isDisplayableImageUrl, money, type Listing, type Page } from '@/shared/api';
import { useResource } from '@/shared/useResource';
import { Button } from '@/shared/ui';
import { FavoriteButton } from '@/features/favorites/Favorites';
import { ProductCard } from '@/features/marketplace/components';
export interface PublicSeller { id: number; fullName: string; avatarUrl?: string | null; faculty?: string | null; department?: string | null; verificationStatus: string; studentVerified?: boolean; isStudentVerified?: boolean; createdAt: string }
export const isVerified = (seller: PublicSeller) => seller.verificationStatus === 'VERIFIED';
export function validId(value: string | undefined): boolean { return !!value && /^[1-9]\d*$/.test(value) && Number.isSafeInteger(Number(value)); }
export function PageFeedback({ title, message, retry }: { title: string; message: string; retry?: () => void }) {
  return <div className="r2-feedback" role="alert"><h1>{title}</h1><p>{message}</p>{retry && <Button onClick={retry}>Thử lại</Button>}<Link to="/listings" className="button">Quay lại khám phá</Link></div>;
}
export function SellerIdentity({ seller, full = false }: { seller: PublicSeller; full?: boolean }) {
  return <div className={`seller-identity ${full ? 'seller-full' : ''}`}><div className="seller-avatar" aria-hidden="true"><UserRound size={full ? 42 : 28}/></div><div><h2>{seller.fullName || 'Người bán STU'}</h2><p className={isVerified(seller) ? 'verified-seller' : 'unverified-seller'}>{isVerified(seller) && <ShieldCheck size={16} aria-hidden="true"/>}{isVerified(seller) ? 'Đã xác minh sinh viên' : 'Chưa xác minh sinh viên'}</p><p>Tham gia {displayDate(seller.createdAt)}</p></div></div>;
}
function SellerSummary({ id }: { id: number }) {
  const resource = useResource(useCallback(signal => getData<PublicSeller>(`/api/v1/users/${id}/public`, signal), [id]));
  return <section className="seller-summary" aria-label="Người bán">{resource.loading ? <p role="status">Đang tải người bán…</p> : resource.error ? <div role="alert"><h2>Chưa tải được người bán</h2><p>{resource.error}</p><Button onClick={resource.retry}>Tải lại người bán</Button></div> : resource.data ? <><SellerIdentity seller={resource.data}/><Link className="seller-profile-link" to={`/sellers/${resource.data.id}`}>Xem hồ sơ công khai<ChevronRight size={16} aria-hidden="true"/></Link></> : <p>Thông tin người bán chưa sẵn sàng.</p>}</section>;
}
export function ListingDetailPage() {
  const { id } = useParams();
  if (!validId(id)) return <section className="container r2-page"><PageFeedback title="Không tìm thấy tin đăng" message="Đường dẫn tin đăng không hợp lệ."/></section>;
  return <ListingDetail key={id} id={Number(id)}/>;
}
function ListingDetail({ id }: { id: number }) {
  const session = useSession();
  const resource = useResource(useCallback(signal => getData<Listing>(`/api/v1/listings/${id}`, signal), [id]));
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [zoomActive, setZoomActive] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  useEffect(() => { document.title = resource.data ? `${resource.data.title} | STU Marketplace` : 'Chi tiết tin đăng | STU Marketplace'; }, [resource.data]);
  if (resource.loading) return <div className="container r2-page r2-loading" role="status"><div className="detail-skeleton" aria-hidden="true"/><p>Đang tải tin đăng…</p></div>;
  if (resource.error) return <section className="container r2-page"><PageFeedback title="Chưa xem được tin đăng" message={resource.error} retry={resource.retry}/></section>;
  const listing = resource.data;
  if (!listing) return <section className="container r2-page"><PageFeedback title="Không có thông tin tin đăng" message="Máy chủ chưa trả về nội dung. Hãy thử lại." retry={resource.retry}/></section>;

  const displayableImages = (listing.images || []).filter(img => isDisplayableImageUrl(img.storageKey));
  const activeImage = displayableImages[selectedImageIndex] || displayableImages[0];

  return <div className="container r2-page"><nav className="breadcrumb" aria-label="Đường dẫn"><Link to="/">Trang chủ</Link><span>/</span><Link to="/listings">Khám phá</Link>{listing.category && <><span>/</span><Link to={`/listings?categoryId=${listing.category.id}`}>{listing.category.name}</Link></>}</nav><div className="detail-layout"><section className="detail-media" aria-label="Ảnh sản phẩm">
    {displayableImages.length > 0 ? (
      <div className="detail-gallery">
        <div
          className="detail-main-image"
          role="button"
          tabIndex={0}
          onClick={() => setZoomActive(true)}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setZoomActive(true); } }}
          title="Nhấn để xem ảnh kích thước lớn"
        >
          <img src={activeImage.storageKey} alt={listing.title} />
          <span className="detail-zoom-badge">
            <Eye size={14} aria-hidden="true" />
            <span>Phóng to</span>
          </span>
        </div>

        {displayableImages.length > 1 && (
          <div className="detail-thumb-strip" aria-label="Danh sách hình ảnh">
            {displayableImages.map((img, idx) => (
              <button
                key={idx}
                type="button"
                className={`detail-thumb-button ${idx === selectedImageIndex ? 'active' : ''}`}
                onClick={() => setSelectedImageIndex(idx)}
                aria-label={`Xem ảnh ${idx + 1}`}
              >
                <img src={img.storageKey} alt={`Thu nhỏ ${idx + 1}`} />
              </button>
            ))}
          </div>
        )}

        {zoomActive && (
          <div className="image-lightbox-overlay" onClick={() => setZoomActive(false)}>
            <div className="image-lightbox-content" onClick={e => e.stopPropagation()}>
              <button
                type="button"
                className="icon-button"
                style={{ position: 'absolute', top: -38, right: 0, color: '#fff', background: 'rgba(0,0,0,0.5)', borderRadius: '50%', padding: 6 }}
                onClick={() => setZoomActive(false)}
                aria-label="Đóng xem ảnh"
              >
                <X size={20} />
              </button>
              <img src={activeImage.storageKey} alt={listing.title} />
            </div>
          </div>
        )}
      </div>
    ) : (
      <div className="detail-placeholder">
        <ImageOff size={64} strokeWidth={1.2} aria-hidden="true"/>
        <strong>Chưa hiển thị được ảnh sản phẩm</strong>
        <p>{listing.images?.length ? 'Tin có thông tin ảnh, nhưng kho ảnh chưa được kết nối.' : 'Tin đăng chưa có ảnh sản phẩm.'}</p>
      </div>
    )}
    <p className="photo-caption">Kiểm tra trực tiếp đồ dùng trước khi giao dịch.</p>
  </section><section className="listing-summary"><div className="listing-topline"><span>Tin #{listing.id}</span><span className="listing-published">{listing.status === 'PUBLISHED' ? 'Đang hiển thị' : 'Không còn công khai'}</span></div><h1>{listing.title}</h1><p className="detail-price">{money(listing.price)}</p><div className="detail-condition"><span>{conditionLabels[listing.itemCondition] || 'Chưa rõ tình trạng'}</span>{listing.conditionPercent != null && <span>Tình trạng còn {listing.conditionPercent}%</span>}</div><p className="listing-date">Đăng {displayDate(listing.publishedAt || listing.createdAt)}</p><FavoriteButton id={listing.id} title={listing.title}/><SellerSummary id={listing.sellerId}/><ChatButton listing={listing}/>{session.user?.id !== listing.sellerId && <button type="button" className="button" onClick={() => setReportOpen(true)} style={{ marginTop: 8, color: '#be123c', borderColor: '#fecdd3' }}><Flag size={16} aria-hidden="true"/>Báo cáo tin đăng</button>}</section></div><ReportModal isOpen={reportOpen} onClose={() => setReportOpen(false)} targetType="LISTING" targetId={listing.id} targetLabel={listing.title}/><div className="detail-bottom"><section className="listing-description"><h2>Mô tả đồ dùng</h2><p>{listing.description || 'Người bán chưa cung cấp mô tả.'}</p><h2>Thông tin chi tiết</h2><dl><div><dt>Danh mục</dt><dd>{listing.category?.name || 'Chưa phân loại'}</dd></div><div><dt>Tình trạng</dt><dd>{conditionLabels[listing.itemCondition] || 'Chưa rõ'}</dd></div><div><dt>Mã tin</dt><dd>#{listing.id}</dd></div><div><dt>Ngày đăng</dt><dd>{displayDate(listing.publishedAt || listing.createdAt)}</dd></div></dl></section><section className="detail-safety"><ShieldCheck size={26} aria-hidden="true"/><h2>Chú ý an toàn cá nhân</h2><p>Chọn nơi công cộng, kiểm tra tình trạng và phụ kiện. Không chuyển tiền trước khi xem sản phẩm.</p><Link to="/safety">Đọc hướng dẫn an toàn</Link></section></div><Link className="back-to-catalog" to="/listings"><ArrowLeft size={18} aria-hidden="true"/>Khám phá đồ dùng</Link></div>;
}
export function SellerProfilePage() {
  const { id } = useParams();
  if (!validId(id)) return <section className="container r2-page"><PageFeedback title="Không tìm thấy người bán" message="Đường dẫn hồ sơ không hợp lệ."/></section>;
  return <SellerProfile key={id} id={Number(id)}/>;
}
function SellerProfile({ id }: { id: number }) {
  const session = useSession();
  const [reportOpen, setReportOpen] = useState(false);
  const [listingTab, setListingTab] = useState<'ACTIVE' | 'SOLD'>('ACTIVE');
  const resource = useResource(useCallback(signal => getData<PublicSeller>(`/api/v1/users/${id}/public`, signal), [id]));
  const activeListings = useResource(useCallback(signal => getData<Page<Listing>>('/api/v1/listings', signal, { sellerId: id, status: 'PUBLISHED', page: 0, size: 50 }), [id]));
  const soldListings = useResource(useCallback(signal => getData<Page<Listing>>('/api/v1/listings', signal, { sellerId: id, status: 'SOLD', page: 0, size: 50 }), [id]));
  useEffect(() => { document.title = 'Hồ sơ người bán | STU Marketplace'; }, []);
  const activeItems = activeListings.data?.content || [];
  const soldItems = soldListings.data?.content || [];
  const totalCount = (activeListings.data?.totalElements ?? activeItems.length) + (soldListings.data?.totalElements ?? soldItems.length);
  const visibleItems = listingTab === 'ACTIVE' ? activeItems : soldItems;
  const isTabLoading = listingTab === 'ACTIVE' ? activeListings.loading : soldListings.loading;
  return <section className="container r2-page public-profile"><nav className="breadcrumb" aria-label="Đường dẫn"><Link to="/">Trang chủ</Link><span>/</span><span>Hồ sơ người bán</span></nav><h1>Hồ sơ công khai người bán</h1>{resource.loading ? <p role="status" className="r2-loading">Đang tải hồ sơ…</p> : resource.error ? <PageFeedback title="Chưa xem được hồ sơ" message={resource.error} retry={resource.retry}/> : resource.data ? <div className="profile-layout"><section className="profile-main"><SellerIdentity seller={resource.data} full/><dl><div><dt>Khoa</dt><dd>{resource.data.faculty || 'Chưa cung cấp'}</dd></div><div><dt>Bộ môn</dt><dd>{resource.data.department || 'Chưa cung cấp'}</dd></div></dl><p className="profile-privacy">Hồ sơ này chỉ hiển thị thông tin được phép công khai. Email, số điện thoại và mã sinh viên không được hiển thị.</p>{session.user?.id !== id && <button type="button" className="button" onClick={() => setReportOpen(true)} style={{ marginTop: 12, color: '#be123c', borderColor: '#fecdd3' }}><Flag size={16} aria-hidden="true"/>Báo cáo người dùng</button>}</section><div className="profile-guidance"><ShieldCheck size={26} aria-hidden="true"/><h2>Trao đổi có kiểm tra</h2><p>Xác minh sinh viên là thông tin tài khoản, không phải bảo đảm chất lượng đồ dùng. Hãy kiểm tra sản phẩm khi gặp mặt.</p><Link to="/safety">Hướng dẫn an toàn</Link></div></div> : <p>Thông tin chưa sẵn sàng.</p>}<div className="seller-listing-note" style={{ marginTop: 24 }}><h2>Tất cả tin đăng ({totalCount})</h2><div style={{ display: 'flex', gap: 10, margin: '12px 0 18px', flexWrap: 'wrap' }}><button type="button" onClick={() => setListingTab('ACTIVE')} className={`button ${listingTab === 'ACTIVE' ? 'primary' : ''}`} style={{ borderRadius: 999 }}>Tin đang hoạt động ({activeListings.data?.totalElements ?? activeItems.length})</button><button type="button" onClick={() => setListingTab('SOLD')} className={`button ${listingTab === 'SOLD' ? 'primary' : ''}`} style={{ borderRadius: 999 }}>Đã bán ({soldListings.data?.totalElements ?? soldItems.length})</button></div>{isTabLoading ? <p role="status">Đang tải danh sách tin đăng…</p> : visibleItems.length ? <div className="product-grid">{visibleItems.map(item => <ProductCard key={item.id} listing={item}/>)}</div> : <p style={{ color: '#64748b', margin: 0 }}>{listingTab === 'ACTIVE' ? 'Người bán hiện chưa có tin đăng nào đang hiển thị.' : 'Chưa có sản phẩm nào'}</p>}</div><ReportModal isOpen={reportOpen} onClose={() => setReportOpen(false)} targetType="USER" targetId={id} targetLabel={resource.data?.fullName || `Sinh viên #${id}`}/></section>;
}
