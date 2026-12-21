import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { Camera, ClipboardList, ImageOff, Plus, ShieldCheck, Trash2, X } from 'lucide-react';
import { useSession, SignInPrompt } from '@/features/session/Session';
import { useTranslation } from 'react-i18next';
import { translateCategoryName } from '@/shared/i18n';
import { sessionGeneration, isCurrentSession, protectedApi } from '@/features/session/client';
import { getData, errorText, money, displayDate, conditionLabels, isDisplayableImageUrl, type Category, type Listing } from '@/shared/api';
import { useResource } from '@/shared/useResource';
import { Button, Feedback, Modal } from '@/shared/ui';
import { Pagination } from '@/features/marketplace/components';
import { listingSchema, ownerApi, statusLabels, markRejectedListingsSeen } from './ownerApi';
import './owner.css';

async function processImageFile(file: File): Promise<{ storageKey: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error(`Tệp "${file.name}" không phải là ảnh hợp lệ.`));
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      reject(new Error(`Ảnh "${file.name}" quá lớn (vượt quá 15MB).`));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error(`Không thể đọc ảnh "${file.name}".`));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error(`Không thể giải mã ảnh "${file.name}".`));
      img.onload = () => {
        const MAX_DIM = 1200;
        let width = img.width;
        let height = img.height;
        if (width > MAX_DIM || height > MAX_DIM) {
          if (width > height) {
            height = Math.round((height * MAX_DIM) / width);
            width = MAX_DIM;
          } else {
            width = Math.round((width * MAX_DIM) / height);
            height = MAX_DIM;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({ storageKey: reader.result as string, mimeType: file.type || 'image/jpeg' });
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve({ storageKey: canvas.toDataURL('image/jpeg', 0.85), mimeType: 'image/jpeg' });
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

export function OwnerGate({ children }: { children: ReactNode }) {
  const session = useSession();
  if (session.status === 'loading') return <p className="container r2-loading" role="status">Đang kiểm tra phiên…</p>;
  if (session.status !== 'authenticated') return <section className="container seller-workspace"><SignInPrompt returnTo={location.pathname}/></section>;
  return <>{children}</>;
}
export function NewListingPage() { return <OwnerGate><ListingEditor/></OwnerGate>; }
export function EditListingPage() {
  const { id } = useParams(); const session = useSession(); const value = Number(id);
  const load = useCallback((signal: AbortSignal) => Number.isSafeInteger(value) && value > 0 ? ownerApi.detail(value, signal) : Promise.reject(new Error('Mã tin không hợp lệ.')), [value, session.user?.id]);
  return <OwnerGate><EditContent load={load}/></OwnerGate>;
}
function EditContent({ load }: { load: (signal: AbortSignal) => Promise<Listing> }) {
  const resource = useResource(load); const session = useSession();
  if (resource.loading) return <p className="container r2-loading" role="status">Đang tải thông tin tin đăng…</p>;
  if (resource.error || !resource.data) return <Feedback error={resource.error} retry={resource.retry}/>;
  if (resource.data.sellerId !== session.user?.id) return <Feedback error="Bạn chỉ có thể chỉnh sửa tin của mình."/>;
  if (['SOLD', 'REMOVED'].includes(resource.data.status)) return <Feedback error="Tin đã bán hoặc đã gỡ không thể chỉnh sửa."/>;
  return <ListingEditor key={resource.data.id} listing={resource.data}/>;
}
type FormValues = { categoryId: string; title: string; description: string; price: string; itemCondition: 'NEW' | 'LIKE_NEW' | 'USED'; conditionPercent: string };
type UploadedImage = { storageKey: string; mimeType: string; sortOrder: number };

function ListingEditor({ listing }: { listing?: Listing }) {
  const navigate = useNavigate(); const session = useSession();
  const categories = useResource(useCallback(signal => getData<Category[]>('/api/v1/categories', signal), []));
  const [busy, setBusy] = useState(false); const lock = useRef(false); const [error, setError] = useState(''); const [review, setReview] = useState(false);
  const summary = useRef<HTMLDivElement>(null);

  const [images, setImages] = useState<UploadedImage[]>(() => {
    return (listing?.images || []).map((img, idx) => ({
      storageKey: img.storageKey,
      mimeType: img.mimeType || 'image/jpeg',
      sortOrder: typeof img.sortOrder === 'number' ? img.sortOrder : idx,
    }));
  });
  const [activePreviewImage, setActivePreviewImage] = useState<string | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [processingFiles, setProcessingFiles] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { register, getValues, setError: fieldError, clearErrors, formState: { errors, isDirty } } = useForm<FormValues>({ defaultValues: { categoryId: String(listing?.category?.id || ''), title: listing?.title || '', description: listing?.description || '', price: listing ? String(listing.price) : '', itemCondition: listing?.itemCondition || 'USED', conditionPercent: listing?.conditionPercent ? String(listing.conditionPercent) : '' } });
  useEffect(() => { document.title = `${listing ? 'Sửa tin' : 'Đăng tin'} | STU Marketplace`; }, [listing]);
  useEffect(() => {
    const before = (event: BeforeUnloadEvent) => { if (isDirty && !lock.current) { event.preventDefault(); event.returnValue = ''; } };
    window.addEventListener('beforeunload', before); return () => window.removeEventListener('beforeunload', before);
  }, [isDirty]);
  function validate() {
    clearErrors(); const parsed = listingSchema.safeParse(getValues());
    if (!parsed.success) {
      for (const issue of parsed.error.issues) fieldError(issue.path[0] as keyof FormValues, { message: issue.message });
      setTimeout(() => summary.current?.focus(), 0); return null;
    }
    return parsed.data;
  }

  async function handleFilesSelected(event: React.ChangeEvent<HTMLInputElement>) {
    const files = event.target.files;
    if (!files || !files.length) return;
    setImageError(null);
    setProcessingFiles(true);
    try {
      const remainingSlots = 8 - images.length;
      if (remainingSlots <= 0) {
        setImageError('Bạn chỉ có thể tải lên tối đa 8 hình ảnh cho một tin đăng.');
        return;
      }
      const filesToProcess = Array.from(files).slice(0, remainingSlots);
      if (files.length > remainingSlots) {
        setImageError(`Chỉ tải lên ${remainingSlots} ảnh đầu tiên (tối đa 8 ảnh).`);
      }
      const processed = await Promise.all(filesToProcess.map(processImageFile));
      setImages(prev => {
        const next = [...prev];
        processed.forEach(item => {
          next.push({
            storageKey: item.storageKey,
            mimeType: item.mimeType,
            sortOrder: next.length,
          });
        });
        return next;
      });
    } catch (err) {
      setImageError(err instanceof Error ? err.message : 'Có lỗi khi xử lý hình ảnh.');
    } finally {
      setProcessingFiles(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  function handleRemoveImage(index: number, e: React.MouseEvent) {
    e.stopPropagation();
    setImages(prev => prev.filter((_, i) => i !== index).map((img, i) => ({ ...img, sortOrder: i })));
  }

  function handleSetCover(index: number, e: React.MouseEvent) {
    e.stopPropagation();
    if (index === 0) return;
    setImages(prev => {
      const next = [...prev];
      const [selected] = next.splice(index, 1);
      next.unshift(selected);
      return next.map((img, i) => ({ ...img, sortOrder: i }));
    });
  }

  async function save(submitForReview: boolean) {
    if (lock.current) return; const fields = validate(); if (!fields) { setReview(false); return; }
    lock.current = true; setBusy(true); setError(''); const origin = sessionGeneration();
    try {
      let result: Listing;
      const needsPaymentForReview = submitForReview && (!listing || ['DRAFT', 'REJECTED'].includes(listing.status));
      if (listing) {
        result = await ownerApi.update(listing.id, fields, images);
      } else {
        result = await ownerApi.create(fields, false, images);
      }
      if (needsPaymentForReview) {
        const payRes = await protectedApi.post<{ success: boolean; data?: { paymentUrl?: string } }>(
          '/api/v1/billing/vnpay/create',
          {
            listingId: result.id,
            amount: 10000,
            returnUrl: `${window.location.origin}/payment/vnpay-return`,
          }
        );
        const paymentUrl = payRes.data?.data?.paymentUrl;
        if (!paymentUrl) {
          throw new Error('Không tạo được liên kết thanh toán VNPay.');
        }
        window.location.href = paymentUrl;
        return;
      }
      if (isCurrentSession(origin)) {
        const messageNotice = result.status === 'PENDING_REVIEW'
          ? `Đã gửi tin “${result.title}” thành công! Tin đang chờ Admin kiểm duyệt trước khi hiển thị công khai.`
          : `Đã lưu tin “${result.title}”: ${statusLabels[result.status] || result.status}.`;
        navigate('/my-listings', { state: { notice: messageNotice } });
      }
    } catch (cause) { setError(`${errorText(cause)} Nếu kết nối bị gián đoạn, hãy kiểm tra Tin của tôi trước khi gửi lại để tránh tạo trùng.`); }
    finally { lock.current = false; setBusy(false); }
  }
  const { t } = useTranslation();
  const field = (name: keyof FormValues) => ({ ...register(name, { onChange: () => clearErrors(name) }), id: `listing-${name}`, 'aria-invalid': !!errors[name], 'aria-describedby': errors[name] ? `error-${name}` : undefined });
  const message = (name: keyof FormValues) => errors[name] && <span className="field-error" id={`error-${name}`}>{errors[name]?.message}</span>;
  const values = getValues();
  return <section className="container seller-workspace"><nav className="breadcrumb" aria-label={t('common.breadcrumb')}><Link to="/">{t('common.home')}</Link><span>/</span><Link to="/my-listings">{t('nav.myListings')}</Link><span>/</span><span>{listing ? t('common.edit') : t('nav.postItem')}</span></nav><div className="seller-heading"><div><h1>{listing ? t('listing.editHeading') : t('listing.newHeading')}</h1><p>{t('listing.editorSubtitle')}</p></div><Link className="button" to="/my-listings">{t('nav.myListings')}</Link></div>
    <div className="editor-layout"><form className="listing-editor" onSubmit={event => { event.preventDefault(); if (validate()) setReview(true); }} noValidate>
      {!!Object.keys(errors).length && <div role="alert" tabIndex={-1} ref={summary} className="form-summary"><h2>Kiểm tra thông tin còn thiếu</h2>{Object.entries(errors).map(([key, value]) => <a key={key} href={`#listing-${key}`}>{value.message}</a>)}</div>}
      
      <div className="listing-media-section" aria-label="Hình ảnh sản phẩm">
        <div className="listing-media-header">
          <div>
            <h3 style={{ margin: '0 0 4px', fontSize: 16, fontWeight: 700 }}>{t('listingEditor.imagesTitle', { count: images.length })}</h3>
            <p style={{ margin: 0, fontSize: 13, color: '#52616d' }}>
              {t('listingEditor.imagesHint')}
            </p>
          </div>
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFilesSelected}
            accept="image/*"
            multiple
            style={{ display: 'none' }}
            id="listing-file-upload"
            disabled={busy || images.length >= 8 || processingFiles}
          />
        </div>

        {images.length > 0 && (
          <div className="listing-media-grid">
            {images.map((img, idx) => (
              <div
                key={idx}
                className={`listing-image-card ${idx === 0 ? 'is-cover' : ''}`}
                onClick={() => setActivePreviewImage(img.storageKey)}
                title="Nhấn để xem kích thước lớn"
              >
                <img src={img.storageKey} alt={`Ảnh ${idx + 1}`} />
                {idx === 0 ? (
                  <span className="listing-image-badge">{t('listingEditor.coverBadge')}</span>
                ) : (
                  <button
                    type="button"
                    className="listing-image-set-cover"
                    onClick={(e) => handleSetCover(idx, e)}
                    title="Đặt làm ảnh bìa"
                  >
                    Đặt bìa
                  </button>
                )}
                <div className="listing-image-actions">
                  <button
                    type="button"
                    className="listing-image-btn"
                    onClick={(e) => handleRemoveImage(idx, e)}
                    title="Xóa ảnh"
                    aria-label="Xóa ảnh này"
                  >
                    <Trash2 size={13} aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {images.length < 8 && (
          <div
            role="button"
            tabIndex={0}
            className="listing-upload-dropzone"
            onClick={() => fileInputRef.current?.click()}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInputRef.current?.click(); } }}
            style={{ marginTop: images.length ? 14 : 0 }}
          >
            <Camera size={32} strokeWidth={1.5} color="#2563eb" style={{ marginBottom: 8 }} />
            <strong>{processingFiles ? t('common.processing') : t('listingEditor.uploadTitle')}</strong>
            <p style={{ margin: '4px 0 0', fontSize: 13, color: '#64748b' }}>
              {t('listingEditor.uploadHint')}
            </p>
          </div>
        )}

        {imageError && <p role="alert" className="field-error" style={{ marginTop: 10 }}>{imageError}</p>}

        {activePreviewImage && (
          <div className="image-lightbox-overlay" onClick={() => setActivePreviewImage(null)}>
            <div className="image-lightbox-content" onClick={e => e.stopPropagation()}>
              <button
                type="button"
                className="icon-button"
                style={{ position: 'absolute', top: -38, right: 0, color: '#fff', background: 'rgba(0,0,0,0.5)', borderRadius: '50%', padding: 6 }}
                onClick={() => setActivePreviewImage(null)}
                aria-label="Đóng xem ảnh"
              >
                <X size={20} />
              </button>
              <img src={activePreviewImage} alt="Xem chi tiết ảnh" />
            </div>
          </div>
        )}
      </div>

      <fieldset disabled={busy || session.status !== 'authenticated'}><legend>{t('listing.itemDetailsLegend')}</legend><label htmlFor="listing-categoryId">{t('listing.categoryRequired')}</label><select {...field('categoryId')}><option value="">{t('listing.selectCategory')}</option>{categories.data?.filter(category => category.isActive || category.id === listing?.category?.id).map(category => <option key={category.id} value={category.id}>{translateCategoryName(category.name, t)}</option>)}</select>{message('categoryId')}{categories.error && <div role="alert"><p>{categories.error}</p><Button type="button" onClick={categories.retry}>{t('marketplace.reloadCategories')}</Button></div>}
      <label htmlFor="listing-title">{t('listing.titleRequired')}</label><input {...field('title')} maxLength={200} placeholder={t('listing.titlePlaceholder')}/>{message('title')}
      <div className="editor-pair"><div><label htmlFor="listing-price">{t('listing.priceRequired')}</label><input {...field('price')} type="number" inputMode="decimal" min="0" step="any" placeholder="0"/>{message('price')}<small>{t('listing.priceFreeHint')}</small></div><div><label htmlFor="listing-itemCondition">{t('listing.conditionRequired')}</label><select {...field('itemCondition')}>{Object.entries(conditionLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>{message('itemCondition')}</div></div>
      <label htmlFor="listing-conditionPercent">{t('listing.conditionPercentLabel')}</label><input {...field('conditionPercent')} type="number" min="1" max="100" step="1"/>{message('conditionPercent')}{listing?.conditionPercent && <small>{t('listing.conditionPercentKeep')}</small>}
      <label htmlFor="listing-description">{t('listing.descriptionRequired')}</label><textarea {...field('description')} rows={7} placeholder={t('listing.descriptionPlaceholder')}/>{message('description')}
      </fieldset>
      {listing && ['PUBLISHED', 'HIDDEN'].includes(listing.status) && <p role="note" className="form-warning">{t('listing.editRepublishWarning')}</p>}
      {error && <p role="alert" className="field-error">{error}</p>}
      <div className="editor-actions">
        <Button className="primary" type="button" disabled={busy} onClick={() => save(true)}>
          {busy ? t('listing.submitting') : (listing ? t('listing.saveAndSubmit') : t('listing.postAndSubmit'))}
        </Button>
        <Button type="button" disabled={busy} onClick={() => save(false)}>
          {listing ? t('listing.saveChanges') : t('listing.saveDraft')}
        </Button>
        <Button type="submit" disabled={busy}>
          {t('listing.preview')}
        </Button>
        <Link to="/my-listings">{t('listing.backToMyListings')}</Link>
      </div>
      <Modal title="Xem lại tin đăng" open={review} onOpenChange={setReview} trigger={<span hidden/>}><div className="listing-review"><h3>{values.title}</h3><strong>{money(Number(values.price) || 0)}</strong><p>{conditionLabels[values.itemCondition]}</p>
      {images.length > 0 && (
        <div style={{ display: 'flex', gap: 8, overflowX: 'auto', padding: '10px 0' }}>
          {images.map((img, i) => (
            <img key={i} src={img.storageKey} alt={`Xem trước ${i + 1}`} style={{ width: 80, height: 80, objectFit: 'cover', borderRadius: 6, border: i === 0 ? '2px solid #2563eb' : '1px solid #e2e8f0' }} />
          ))}
        </div>
      )}
      <p>{values.description}</p><p>{listing ? 'Lưu thông tin theo trạng thái Backend trả về.' : 'Tin gửi duyệt chỉ hiển thị công khai sau khi được Admin kiểm duyệt.'}</p>{error && <p role="alert" className="field-error">{error}</p>}<div className="editor-actions"><Button className="primary" disabled={busy} type="button" onClick={() => save(true)}>{listing ? 'Xác nhận & Gửi kiểm duyệt' : 'Đăng tin & Gửi kiểm duyệt'}</Button><Button type="button" disabled={busy} onClick={() => save(false)}>{listing ? 'Lưu thay đổi' : 'Lưu bản nháp'}</Button></div></div></Modal>
    </form><section className="seller-guide" aria-labelledby="seller-guide-title"><ShieldCheck size={32} aria-hidden="true"/><h2 id="seller-guide-title">{t('listingEditor.guideTitle')}</h2><ul><li>{t('listingEditor.guide1')}</li><li>{t('listingEditor.guide2')}</li><li>{t('listingEditor.guide3')}</li><li>{t('listingEditor.guide4')}</li></ul><Link to="/safety">{t('listingEditor.guideLink')}</Link></section></div></section>;
}
export function MyListingsPage() { return <OwnerGate><MyListings/></OwnerGate>; }
function MyListings() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams(); const raw = Number(params.get('page') || 0); const page = Number.isSafeInteger(raw) && raw >= 0 ? raw : 0;
  const [status, setStatus] = useState('ALL');
  const session = useSession(); const resource = useResource(useCallback(signal => ownerApi.mine(page, signal), [page, session.user?.id]));
  useEffect(() => { document.title = t('listing.myListingsTitle'); }, [t]);
  const rejectedOnPage = (resource.data?.content || []).filter(item => item.status === 'REJECTED' || item.status === 'REMOVED');
  useEffect(() => {
    if (session.user?.id && rejectedOnPage.length > 0) {
      markRejectedListingsSeen(session.user.id, rejectedOnPage.map(item => item.id));
    }
  }, [session.user?.id, rejectedOnPage.length]);
  return <section className="container seller-workspace"><nav className="breadcrumb" aria-label={t('common.breadcrumb')}><Link to="/">{t('common.home')}</Link><span>/</span><span>{t('listing.myListingsHeading')}</span></nav><div className="seller-heading"><div><h1>{t('listing.myListingsHeading')}</h1><p>{t('listing.myListingsDesc')}</p></div><Link className="button primary" to="/listings/new"><Plus size={18} aria-hidden="true"/>{t('listing.postNewItem')}</Link></div>{rejectedOnPage.length > 0 && <div role="alert" style={{ background: '#fff1f2', border: '1px solid #fecdd3', color: '#9f1239', borderRadius: 12, padding: '12px 16px', marginBottom: 16, fontSize: 14 }}>{t('listing.rejectedNotice', { count: rejectedOnPage.length })}</div>}{resource.loading ? <p role="status" className="r2-loading">{t('listing.loadingMine')}</p> : resource.error ? <Feedback error={resource.error} retry={resource.retry}/> : resource.data?.content.length ? <><p>{t('listing.totalMine', { count: resource.data.totalElements })}</p><div className="owner-status-tabs" aria-label={t('listing.filterHint')}>{[['ALL', t('common.all')], ...Object.entries(statusLabels)].map(([value, label]) => <button key={value} aria-pressed={status === value} onClick={() => setStatus(value)}>{value === 'ALL' ? label : t(`listingStatus.${value}`, label)}</button>)}</div><p className="owner-filter-hint">{t('listing.filterHint')}</p>{status !== 'ALL' && !resource.data.content.some(item => item.status === status) && <p className="owner-filter-empty" role="status">{t('listing.filterEmpty')}</p>}<div className="owned-list">{resource.data.content.filter(item => status === 'ALL' || item.status === status).map(listing => <article className="owned-card" key={listing.id}>
    {isDisplayableImageUrl(listing.images?.[0]?.storageKey) ? (
      <div className="owned-thumb-wrapper">
        <img src={listing.images[0].storageKey} alt={listing.title} className="owned-thumb" />
      </div>
    ) : (
      <div className="owned-placeholder"><ImageOff aria-hidden="true"/><span>{t('marketplace.noImage')}</span></div>
    )}
    <div className="owned-info"><span className={`listing-status status-${listing.status.toLowerCase()}`}>{t(`listingStatus.${listing.status}`, statusLabels[listing.status] || listing.status)}</span><h2>{listing.title}</h2><strong className="owned-price">{money(listing.price)}</strong><p>{translateCategoryName(listing.category?.name, t)} · {t(listing.itemCondition === 'NEW' ? 'common.conditionNew' : listing.itemCondition === 'LIKE_NEW' ? 'common.conditionLikeNew' : listing.itemCondition === 'USED' ? 'common.conditionUsed' : 'common.conditionUnknown')}</p><small>{t('listing.createdAt')} {displayDate(listing.createdAt)}</small></div><ListingActions listing={listing} refresh={resource.retry}/></article>)}</div><Pagination page={resource.data.page} totalPages={resource.data.totalPages} update={page => setParams(page ? { page: String(page) } : {})}/></> : <div className="r2-feedback"><ClipboardList size={40} aria-hidden="true"/><h2>{t('listing.noListingsYet')}</h2><p>{t('listing.noListingsYetDesc')}</p><Link className="button primary" to="/listings/new">{t('listing.createFirst')}</Link></div>}</section>;
}
function ListingActions({ listing, refresh }: { listing: Listing; refresh: () => void }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false); const [action, setAction] = useState(''); const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const lock = useRef(false);
  const options = listing.status === 'PUBLISHED' ? [['HIDDEN', t('listing.actionHide')], ['SOLD', t('listing.actionMarkSold')]] : listing.status === 'HIDDEN' ? [...(listing.publishedAt ? [['PUBLISHED', t('listing.actionUnhide')]] : []), ['SOLD', t('listing.actionMarkSold')]] : ['DRAFT', 'REJECTED'].includes(listing.status) ? [['REVIEW', t('listing.actionSubmitReview')]] : [];
  return <div className="owned-actions">{listing.status === 'PUBLISHED' && <Link className="button" to={`/listings/${listing.id}`}>{t('common.view')}</Link>}{!['SOLD', 'REMOVED'].includes(listing.status) && <Link className="button" to={`/listings/${listing.id}/edit`}>{t('common.edit')}</Link>}{options.map(([value, label]) => <Button key={value} onClick={() => { setAction(value); setError(''); setOpen(true); }}>{label}</Button>)}<Modal title={options.find(([value]) => value === action)?.[1] || t('listing.confirmAction')} open={open} onOpenChange={value => { if (!busy) setOpen(value); }} trigger={<span hidden/>}><p>{t('listing.applyTo', { title: listing.title })} {action === 'SOLD' ? t('listing.soldWarning') : t('listing.serverConfirmNote')}</p>{error && <p role="alert" className="field-error">{error}</p>}<Button className="primary" disabled={busy} onClick={async () => {
    if (lock.current) return; lock.current = true; setBusy(true); const origin = sessionGeneration();
    try { if (action === 'REVIEW') await ownerApi.review(listing.id); else await ownerApi.status(listing.id, action as 'HIDDEN' | 'PUBLISHED' | 'SOLD'); if (isCurrentSession(origin)) { setOpen(false); refresh(); } }
    catch (cause) { setError(`${errorText(cause)} ${t('listing.retryHint')}`); } finally { lock.current = false; setBusy(false); }
  }}>{busy ? t('common.processing') : t('common.confirm')}</Button></Modal></div>;
}
