// Trang đăng tin và sửa tin; cả hai dùng chung biểu mẫu ListingEditor.
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { ImagePlus, Video, X } from 'lucide-react';
import { useSession, SignInPrompt } from '@/features/session/Session';
import { useTranslation } from 'react-i18next';
import { translateCategoryName } from '@/shared/i18n';
import { sessionGeneration, isCurrentSession } from '@/features/session/client';
import { getData, errorText, conditionLabels, type Category, type Listing } from '@/shared/api';
import { useResource } from '@/shared/useResource';
import { Button, Feedback } from '@/shared/ui';
import { listingSchema, ownerApi, statusLabels } from './ownerApi';
import './owner.css';

async function processImageFile(file: File): Promise<{ storageKey: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error(`Tệp "${file.name}" không phải là ảnh hợp lệ.`));
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      reject(new Error(`Ảnh "${file.name}" quá lớn (vượt quá 5MB).`));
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
  if (session.status === 'loading')
    return (
      <p className="container r2-loading" role="status">
        Đang kiểm tra phiên…
      </p>
    );
  if (session.status !== 'authenticated')
    return (
      <section className="container seller-workspace">
        <SignInPrompt returnTo={location.pathname} />
      </section>
    );
  return <>{children}</>;
}
export function NewListingPage() {
  return (
    <OwnerGate>
      <ListingEditor />
    </OwnerGate>
  );
}
export function EditListingPage() {
  const { id } = useParams();
  const session = useSession();
  const value = Number(id);
  const load = useCallback(
    (signal: AbortSignal) =>
      Number.isSafeInteger(value) && value > 0
        ? ownerApi.detail(value, signal)
        : Promise.reject(new Error('Mã tin không hợp lệ.')),
    [value, session.user?.id],
  );
  return (
    <OwnerGate>
      <EditContent load={load} />
    </OwnerGate>
  );
}
function EditContent({ load }: { load: (signal: AbortSignal) => Promise<Listing> }) {
  const resource = useResource(load);
  const session = useSession();
  if (resource.loading)
    return (
      <p className="container r2-loading" role="status">
        Đang tải thông tin tin đăng…
      </p>
    );
  if (resource.error || !resource.data) return <Feedback error={resource.error} retry={resource.retry} />;
  if (resource.data.sellerId !== session.user?.id) return <Feedback error="Bạn chỉ có thể chỉnh sửa tin của mình." />;
  if (['SOLD', 'REMOVED'].includes(resource.data.status))
    return <Feedback error="Tin đã bán hoặc đã gỡ không thể chỉnh sửa." />;
  return <ListingEditor key={resource.data.id} listing={resource.data} />;
}
type FormValues = {
  categoryId: string;
  title: string;
  description: string;
  price: string;
  itemCondition: 'NEW' | 'LIKE_NEW' | 'USED';
  conditionPercent: string;
};
type UploadedImage = { storageKey: string; mimeType: string; sortOrder: number };

function ListingEditor({ listing }: { listing?: Listing }) {
  const navigate = useNavigate();
  const session = useSession();
  const categories = useResource(useCallback(signal => getData<Category[]>('/api/v1/categories', signal), []));
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [error, setError] = useState('');

  const isVideo = (img: { mimeType?: string }) => !!img.mimeType?.startsWith('video/');
  const [video, setVideo] = useState<UploadedImage | null>(() => {
    const found = listing?.images?.find(isVideo);
    return found ? { storageKey: found.storageKey, mimeType: found.mimeType, sortOrder: 0 } : null;
  });
  const [videoBusy, setVideoBusy] = useState(false);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [images, setImages] = useState<UploadedImage[]>(() => {
    return (listing?.images || [])
      .filter(img => !isVideo(img))
      .map((img, idx) => ({
        storageKey: img.storageKey,
        mimeType: img.mimeType || 'image/jpeg',
        sortOrder: typeof img.sortOrder === 'number' ? img.sortOrder : idx,
      }));
  });
  const [imageError, setImageError] = useState<string | null>(null);
  const [processingFiles, setProcessingFiles] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dragFrom = useRef<number | null>(null);

  const {
    register,
    getValues,
    watch,
    setError: fieldError,
    clearErrors,
    formState: { errors, isDirty },
  } = useForm<FormValues>({
    defaultValues: {
      categoryId: String(listing?.category?.id || ''),
      title: listing?.title || '',
      description: listing?.description || '',
      price: listing ? String(listing.price) : '',
      itemCondition: listing?.itemCondition || 'USED',
      conditionPercent: listing?.conditionPercent ? String(listing.conditionPercent) : '',
    },
  });
  useEffect(() => {
    document.title = `${listing ? 'Sửa tin' : 'Đăng tin'} | STU Marketplace`;
  }, [listing]);
  useEffect(() => {
    const before = (event: BeforeUnloadEvent) => {
      if (isDirty && !lock.current) {
        event.preventDefault();
        event.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', before);
    return () => window.removeEventListener('beforeunload', before);
  }, [isDirty]);
  function validate() {
    clearErrors();
    const parsed = listingSchema.safeParse(getValues());
    if (!parsed.success) {
      const failed = new Set(parsed.error.issues.map(issue => issue.path[0]));
      for (const issue of parsed.error.issues)
        fieldError(issue.path[0] as keyof FormValues, { message: issue.message });
      // Focus theo thứ tự hiển thị, không theo thứ tự khai báo trong schema.
      const first = (
        ['categoryId', 'title', 'itemCondition', 'price', 'conditionPercent', 'description'] as const
      ).find(name => failed.has(name));
      setTimeout(() => document.getElementById(`listing-${first}`)?.focus(), 0);
      return null;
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

  async function handleVideoSelected(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setVideoError(null);
    if (!['video/mp4', 'video/webm', 'video/quicktime'].includes(file.type)) {
      setVideoError(t('listingEditor.videoType'));
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      setVideoError(t('listingEditor.videoTooLarge'));
      return;
    }
    setVideoBusy(true);
    try {
      const uploaded = await ownerApi.uploadVideo(file);
      setVideo({ ...uploaded, sortOrder: 0 });
    } catch (cause) {
      setVideoError(errorText(cause));
    } finally {
      setVideoBusy(false);
    }
  }

  // Ảnh đầu tiên luôn là ảnh bìa, nên đổi bìa = kéo ảnh lên đầu.
  function moveImage(from: number, to: number) {
    if (from === to || to < 0 || to >= images.length) return;
    setImages(prev => {
      const next = [...prev];
      next.splice(to, 0, next.splice(from, 1)[0]);
      return next.map((img, i) => ({ ...img, sortOrder: i }));
    });
  }

  async function save(submitForReview: boolean) {
    if (lock.current || videoBusy) return;
    const fields = validate();
    const noImage = !images.length;
    // Ô ảnh đứng đầu form nên focus vào đó sau khi validate() đã focus trường lỗi khác.
    if (noImage) {
      setImageError(t('listingEditor.imageRequired'));
      setTimeout(() => fileInputRef.current?.focus(), 0);
    }
    if (!fields || noImage) return;
    lock.current = true;
    setBusy(true);
    setError('');
    const origin = sessionGeneration();
    try {
      let result: Listing;
      // Video luôn đứng sau ảnh để không thành ảnh bìa.
      const media = video ? [...images, { ...video, sortOrder: images.length }] : images;
      if (listing) {
        result = await ownerApi.update(listing.id, fields, media);
      } else {
        result = await ownerApi.create(fields, false, media);
      }
      if (submitForReview && ['DRAFT', 'REJECTED'].includes(result.status)) {
        const submitted = await ownerApi.submitOrPay(result.id);
        if (!submitted) return;
        result = submitted;
      }
      if (isCurrentSession(origin)) {
        const messageNotice =
          result.status === 'PENDING_REVIEW'
            ? `Đã gửi tin “${result.title}” thành công! Tin đang chờ Admin kiểm duyệt trước khi hiển thị công khai.`
            : `Đã lưu tin “${result.title}”: ${statusLabels[result.status] || result.status}.`;
        navigate('/my-listings', { state: { notice: messageNotice } });
      }
    } catch (cause) {
      setError(
        `${errorText(cause)} Nếu kết nối bị gián đoạn, hãy kiểm tra Tin của tôi trước khi gửi lại để tránh tạo trùng.`,
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const { t } = useTranslation();
  const field = (name: keyof FormValues) => ({
    ...register(name, { onChange: () => clearErrors(name) }),
    id: `listing-${name}`,
    'aria-invalid': !!errors[name],
    'aria-describedby': errors[name] ? `error-${name}` : undefined,
  });
  const message = (name: keyof FormValues) =>
    errors[name] && (
      <span className="field-error" id={`error-${name}`}>
        {errors[name]?.message}
      </span>
    );
  const description = watch('description') || '';
  const req = (
    <span className="req" aria-hidden="true">
      {' '}
      *
    </span>
  );
  return (
    <section className="container narrow post-layout">
      <form
        className="card post-form"
        onSubmit={event => {
          event.preventDefault();
          void save(true);
        }}
        noValidate
      >
        <h1>{listing ? t('listing.editHeading') : t('listing.newHeading')}</h1>
        {!!Object.keys(errors).length && (
          <div role="alert" className="form-summary">
            <h2>Kiểm tra thông tin còn thiếu</h2>
            {Object.entries(errors).map(([key, value]) => (
              <a key={key} href={`#listing-${key}`}>
                {value.message}
              </a>
            ))}
          </div>
        )}
        <fieldset className="post-fields" disabled={busy || session.status !== 'authenticated'}>
          <fieldset>
            <legend>
              {t('listingEditor.imagesLegend')}
              {req} <small className="muted">{t('listingEditor.imagesCaption')}</small>
            </legend>
            <div className="uploads">
              {images.map((img, idx) => (
                <div
                  key={idx}
                  className="upload-thumb"
                  draggable
                  tabIndex={0}
                  aria-label={t('listingEditor.photoMove', { n: idx + 1 })}
                  onDragStart={() => {
                    dragFrom.current = idx;
                  }}
                  onDragOver={e => e.preventDefault()}
                  onDrop={e => {
                    e.preventDefault();
                    if (dragFrom.current !== null) moveImage(dragFrom.current, idx);
                    dragFrom.current = null;
                  }}
                  onKeyDown={e => {
                    const to = e.key === 'ArrowLeft' ? idx - 1 : e.key === 'ArrowRight' ? idx + 1 : -1;
                    if (to < 0 || to >= images.length || e.target !== e.currentTarget) return;
                    e.preventDefault();
                    moveImage(idx, to);
                    const list = e.currentTarget.parentElement;
                    requestAnimationFrame(() => (list?.children[to] as HTMLElement | undefined)?.focus());
                  }}
                >
                  <img
                    draggable={false}
                    src={img.storageKey}
                    alt={idx === 0 ? t('listingEditor.coverBadge') : `${t('listingEditor.photo')} ${idx + 1}`}
                  />
                  {idx === 0 && <span className="upload-cover">{t('listingEditor.coverBadge')}</span>}
                  <button
                    type="button"
                    className="upload-remove"
                    onClick={e => handleRemoveImage(idx, e)}
                    aria-label={t('listingEditor.removePhoto', { n: idx + 1 })}
                  >
                    <X size={16} aria-hidden="true" />
                  </button>
                </div>
              ))}
              {images.length < 8 && (
                <label className="upload-add">
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleFilesSelected}
                    accept="image/*"
                    multiple
                    className="sr-only"
                    disabled={processingFiles}
                  />
                  <ImagePlus size={24} aria-hidden="true" />
                  <span>{processingFiles ? t('common.processing') : t('listingEditor.addPhoto')}</span>
                </label>
              )}
            </div>
            {imageError && (
              <p role="alert" className="field-error">
                {imageError}
              </p>
            )}
          </fieldset>
          <fieldset>
            <legend>{t('listingEditor.videoLegend')}</legend>
            {video ? (
              <div className="upload-video">
                <video src={video.storageKey} controls preload="metadata" />
                <button
                  type="button"
                  className="upload-remove"
                  onClick={() => setVideo(null)}
                  aria-label={t('listingEditor.removeVideo')}
                >
                  <X size={16} aria-hidden="true" />
                </button>
              </div>
            ) : (
              <label className="upload-add">
                <input
                  type="file"
                  onChange={handleVideoSelected}
                  accept="video/mp4,video/webm,video/quicktime"
                  className="sr-only"
                  disabled={videoBusy}
                />
                <Video size={24} aria-hidden="true" />
                <span>{videoBusy ? t('listingEditor.videoUploading') : t('listingEditor.addVideo')}</span>
              </label>
            )}
            {videoError && (
              <p role="alert" className="field-error">
                {videoError}
              </p>
            )}
          </fieldset>
          <label htmlFor="listing-categoryId">
            {t('listing.categoryRequired')}
            {req}
          </label>
          <select {...field('categoryId')}>
            <option value="">{t('listing.selectCategory')}</option>
            {categories.data
              ?.filter(category => category.isActive || category.id === listing?.category?.id)
              .map(category => (
                <option key={category.id} value={category.id}>
                  {translateCategoryName(category.name, t)}
                </option>
              ))}
          </select>
          {message('categoryId')}
          {categories.error && (
            <div role="alert">
              <p>{categories.error}</p>
              <Button type="button" onClick={categories.retry}>
                {t('marketplace.reloadCategories')}
              </Button>
            </div>
          )}
          <label htmlFor="listing-title">
            {t('listing.titleRequired')}
            {req}
          </label>
          <input {...field('title')} maxLength={200} placeholder={t('listing.titlePlaceholder')} />
          {message('title')}
          <fieldset>
            <legend>
              {t('listing.conditionRequired')}
              {req}
            </legend>
            <div className="radio-row">
              {Object.entries(conditionLabels).map(([value, label], idx) => (
                <label key={value}>
                  <input
                    type="radio"
                    value={value}
                    {...register('itemCondition')}
                    id={idx === 0 ? 'listing-itemCondition' : undefined}
                  />
                  {label}
                </label>
              ))}
            </div>
            {message('itemCondition')}
          </fieldset>
          <div className="price-row two">
            <div>
              <label htmlFor="listing-price">
                {t('listing.priceRequired')}
                {req}
              </label>
              <input {...field('price')} type="number" inputMode="decimal" min="0" step="any" placeholder="0" />
              {message('price')}
            </div>
            <div>
              <label htmlFor="listing-conditionPercent">{t('listing.conditionPercentLabel')}</label>
              <input {...field('conditionPercent')} type="number" min="1" max="100" step="1" placeholder="VD: 90" />
              {message('conditionPercent')}
            </div>
          </div>
          {listing?.conditionPercent && <small className="hint">{t('listing.conditionPercentKeep')}</small>}
          <label htmlFor="listing-description">
            {t('listing.descriptionRequired')}
            {req}
          </label>
          <textarea
            {...field('description')}
            rows={5}
            maxLength={1500}
            placeholder={t('listing.descriptionPlaceholder')}
          />
          <p className="hint">{t('listingEditor.descCount', { count: description.length })}</p>
          {message('description')}
        </fieldset>
        {listing && ['PUBLISHED', 'HIDDEN'].includes(listing.status) && (
          <p role="note" className="form-warning">
            {t('listing.editRepublishWarning')}
          </p>
        )}
        {error && (
          <p role="alert" className="field-error">
            {error}
          </p>
        )}
        <div className="post-actions">
          <Button type="button" disabled={busy} onClick={() => save(false)}>
            {listing ? t('listing.saveChanges') : t('listing.saveDraft')}
          </Button>
          <Button className="primary" type="submit" disabled={busy}>
            {busy ? t('listing.submitting') : listing ? t('listing.saveAndSubmit') : t('listing.postAndSubmit')}
          </Button>
        </div>
      </form>
      <div className="card post-tips">
        <h2>{t('listingEditor.tipsTitle')}</h2>
        <ul>
          <li>{t('listingEditor.tip1')}</li>
          <li>{t('listingEditor.tip2')}</li>
          <li>{t('listingEditor.tip3')}</li>
        </ul>
        <p className="muted">{t('listingEditor.tipsReview')}</p>
        <Link className="post-safety" to="/safety">
          {t('listingEditor.guideLink')}
        </Link>
      </div>
    </section>
  );
}
