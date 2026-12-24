// Khung chung của app: thanh đầu trang, chuông thông báo, trang chủ, trang danh sách tin và bảng định tuyến (component App ở cuối tệp).
import '@/i18n/config';
import { useTranslation } from 'react-i18next';
import { LanguageSwitcher } from '@/shared/LanguageSwitcher';
import { SafetyPage } from '@/features/marketplace/Safety';
import { AccountMenu } from '@/features/session/AccountMenu';
import { ChatPage } from '@/features/chat/Chat';
import { useUnreadChatSenders } from '@/features/chat/api';
import { ProfilePage } from '@/features/session/Profile';
import { RegisterPage } from '@/features/session/Register';
import { VerifyEmailPage } from '@/features/session/VerifyEmailPage';
import { AuthLayout, AUTH_PATHS } from '@/features/session/AuthLayout';
import { CompleteSignupPage } from '@/features/session/CompleteSignup';
import { NewListingPage, EditListingPage } from '@/features/listings/OwnerPages';
import { MyListingsPage } from '@/features/listings/ManageListings';
import { VnPayReturnPage } from '@/features/listings/VnPayReturnPage';
import { useUnseenRejectedListingsCount } from '@/features/listings/ownerApi';
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import {
  BrowserRouter,
  Link,
  NavLink,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useSearchParams,
} from 'react-router-dom';
import {
  ArrowRight,
  Bell,
  BookOpen,
  Bookmark,
  Heart,
  Home,
  LayoutGrid,
  List,
  MessageCircle,
  Plus,
  SearchX,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import { type Category, type Listing, type Page, errorText, getData } from '@/shared/api';
import { useResource } from '@/shared/useResource';
import { Button, Feedback, SkeletonGrid } from '@/shared/ui';
import {
  CategoryMenu,
  CategoryRail,
  ConditionPills,
  FilterControls,
  HomeHero,
  Pagination,
  ProductCard,
  SearchBox,
} from '@/features/marketplace/components';
import { HomeFeed, RecentSearches } from '@/features/marketplace/HomeFeed';
import { addSearch, LIMITS, searches } from '@/features/marketplace/userActivity';
import { HistoryPage, SavedSearchesPage } from '@/features/marketplace/ActivityPages';
import { MyReviewsPage } from '@/features/reviews/MyReviews';
import { translateCategoryName } from '@/shared/i18n';
import { apiQuery, readFilters, writeFilters, type Filters, type Sort } from '@/features/marketplace/query';
import {
  SessionProvider,
  AccountPanel,
  LoginPage,
  ForgotPasswordPage,
  useSession,
} from '@/features/session/Session';
import { FavoritesProvider, FavoritesPage, useFavoriteSummary } from '@/features/favorites/Favorites';
import { ListingDetailPage, SellerByHandlePage, SellerProfilePage } from '@/features/listings/Pages';

// Trang quản trị, kiểm duyệt tải riêng: sinh viên không phải tải phần mã họ không dùng.
const AdminDashboardPage = lazy(() => import('@/features/admin/AdminDashboard').then(m => ({ default: m.AdminDashboardPage })));
const ModeratorWorkspace = lazy(() => import('@/features/moderator/ModeratorWorkspace').then(m => ({ default: m.ModeratorWorkspace })));

const badge = (n: number) => (n > 99 ? '99+' : n);
// Chưa có API thông báo riêng: chuông gom tin nhắn chưa đọc và tin bị từ chối đang có sẵn.
function NotificationBell({ chats, rejected }: { chats: number; rejected: number }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const wrapper = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const total = chats + rejected;
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!wrapper.current?.contains(e.target as Node)) setOpen(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);
  return (
    <div className="rel" ref={wrapper}>
      <button
        ref={trigger}
        type="button"
        className="icon-btn"
        aria-expanded={open}
        aria-controls="bell-panel"
        aria-label={t('nav.notifications')}
        onClick={() => setOpen(!open)}
      >
        <Bell size={20} aria-hidden="true" />
        {total > 0 && <span className="dot-count">{badge(total)}</span>}
      </button>
      {open && (
        <div className="popover bell-panel" id="bell-panel">
          <p className="pop-title">{t('nav.notifications')}</p>
          <ul className="notes">
            {chats > 0 && (
              <li className="unread">
                <Link to="/chat" onClick={() => setOpen(false)}>
                  <MessageCircle size={20} aria-hidden="true" />
                  {t('nav.unreadSendersBadge', { count: chats })}
                </Link>
              </li>
            )}
            {rejected > 0 && (
              <li className="unread">
                <Link to="/my-listings" onClick={() => setOpen(false)}>
                  <ShieldCheck size={20} aria-hidden="true" />
                  {t('nav.rejectedBadge', { count: rejected })}
                </Link>
              </li>
            )}
            {total === 0 && <li className="muted">{t('nav.noNotifications')}</li>}
          </ul>
        </div>
      )}
    </div>
  );
}
/** Thông báo một lần truyền qua navigate(..., { state: { toast } }), ví dụ sau khi tài khoản ngừng hoạt động. */
function ShellToast({ text }: { text: string }) {
  const [shown, setShown] = useState(true);
  useEffect(() => {
    const id = window.setTimeout(() => setShown(false), 5000);
    return () => window.clearTimeout(id);
  }, []);
  return shown ? (
    <p className="toast" role="status">
      {text}
    </p>
  ) : null;
}
function Shell() {
  const { t } = useTranslation();
  const unreadChatSenders = useUnreadChatSenders();
  const unseenRejectedListings = useUnseenRejectedListingsCount();
  const savedCount = useFavoriteSummary().count;
  const location = useLocation();
  const home = location.pathname === '/';
  const isAdminPage = location.pathname.startsWith('/admin');
  const isModeratorPage = location.pathname.startsWith('/moderator');
  const isAuthPage = AUTH_PATHS.includes(location.pathname);
  const mainRef = useRef<HTMLElement>(null);
  const categories = useResource(useCallback(signal => getData<Category[]>('/api/v1/categories', signal), []));
  useEffect(() => {
    mainRef.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [location.pathname]);
  // Header thu gọn: trang chủ khi ô tìm kiếm lớn trong hero khuất dưới header (mốc cố định 72px để không bật tắt liên tục), trang khác khi cuộn > 8px.
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    setCompact(false);
    if (home) {
      const target = document.querySelector('.hero-search-wrap');
      if (!target || typeof IntersectionObserver === 'undefined') return;
      const observer = new IntersectionObserver(([entry]) => setCompact(!entry.isIntersecting), {
        rootMargin: '-72px 0px 0px 0px',
      });
      observer.observe(target);
      return () => observer.disconnect();
    }
    const onScroll = () => setCompact(c => (c ? window.scrollY > 0 : window.scrollY > 8)); // trễ hai mốc: trang ngắn co header lại không làm nở ra ngay
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [home, location.pathname]);
  return (
    <>
      <a className="skip-link" href="#main">
        {t('nav.skipToMain')}
      </a>
      {!isAdminPage && !isModeratorPage && !isAuthPage && (
        <header className={`site-header ${home ? 'is-home' : ''} ${compact ? 'compact' : ''}`}>
          <div className="topbar">
            <CategoryMenu categories={categories.data || []} />
            <Link to="/" className="brand" aria-label={t('nav.brandLabel')}>
              <img className="brand-logo" src="/logo-header.png" alt="STU Marketplace" width={101} height={56} />
            </Link>
            <div className="top-search">
              <SearchBox compact keyword={new URLSearchParams(location.search).get('keyword') || ''} />
            </div>
            <nav aria-label={t('nav.mainNav')} className="actions">
              <Link
                className="icon-btn"
                to="/favorites"
                aria-label={savedCount > 0 ? t('nav.savedItemsCount', { count: savedCount }) : t('nav.savedItems')}
              >
                <Heart size={20} aria-hidden="true" />
                {savedCount > 0 && (
                  <span className="dot-count" aria-hidden="true">
                    {badge(savedCount)}
                  </span>
                )}
              </Link>
              <NotificationBell chats={unreadChatSenders} rejected={unseenRejectedListings} />
              <LanguageSwitcher />
              <NavLink
                className="pill-btn chat-link hide-sm"
                to="/chat"
                aria-label={unreadChatSenders > 0 ? t('nav.messagesUnread', { count: unreadChatSenders }) : undefined}
              >
                <MessageCircle size={20} aria-hidden="true" />
                <span>{t('nav.messages')}</span>
                {unreadChatSenders > 0 && <span className="dot-count">{badge(unreadChatSenders)}</span>}
              </NavLink>
              <NavLink className="pill-btn manage-link hide-md" to="/my-listings">
                {t('nav.myListings')}
                {unseenRejectedListings > 0 && <span className="dot-count">{badge(unseenRejectedListings)}</span>}
              </NavLink>
              <Link className="post-btn" to="/listings/new" aria-label={t('nav.postItem')}>
                <Plus size={20} aria-hidden="true" />
                <span>{t('nav.postItem')}</span>
              </Link>
              <AccountMenu />
            </nav>
          </div>
        </header>
      )}
      <main id="main" ref={mainRef} tabIndex={-1} className={location.state?.bye ? 'bye' : undefined}>
        {location.state?.toast && <ShellToast key={location.key} text={location.state.toast} />}
        <Suspense fallback={<SkeletonGrid />}>
        <Routes>
          <Route
            path="/"
            element={
              <HomePage
                categories={categories.data || []}
                categoryError={categories.error}
                retryCategories={categories.retry}
              />
            }
          />
          <Route
            path="/listings"
            element={
              <Marketplace
                categories={categories.data || []}
                categoryError={categories.error}
                retryCategories={categories.retry}
              />
            }
          />
          <Route path="/listings/new" element={<NewListingPage />} />
          <Route path="/listings/:id/edit" element={<EditListingPage />} />
          <Route path="/my-listings" element={<MyListingsPage />} />
          <Route path="/payment/vnpay-return" element={<VnPayReturnPage />} />
          <Route path="/listings/:id" element={<ListingDetailPage />} />
          <Route path="/sellers/:id" element={<SellerProfilePage />} />
          <Route path="/u/:handle" element={<SellerByHandlePage />} />
          <Route path="/favorites" element={<FavoritesPage />} />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="/saved-searches" element={<SavedSearchesPage />} />
          <Route element={<AuthLayout />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/register/complete" element={<CompleteSignupPage />} />
            <Route path="/verify-email" element={<VerifyEmailPage />} />
          </Route>
          <Route path="/account" element={<AccountPanel />} />
          <Route path="/account/profile" element={<ProfilePage />} />
          <Route path="/account/reviews" element={<MyReviewsPage />} />
          <Route path="/chat" element={<ChatPage />} />
          <Route path="/chat/:id" element={<ChatPage />} />
          <Route path="/admin" element={<AdminDashboardPage />} />
          <Route path="/moderator" element={<ModeratorWorkspace />} />
          <Route path="/moderator/*" element={<ModeratorWorkspace />} />
          <Route path="/safety" element={<SafetyPage />} />
          <Route path="*" element={<PendingPage />} />
        </Routes>
        </Suspense>
      </main>
      {!isAdminPage && !isModeratorPage && !isAuthPage && (
        <>
          <footer className="footer">
            <div className="container foot-grid">
              <div>
                <Link className="foot-logo" to="/" aria-label={t('nav.brandLabel')}>
                  <img src="/logo.png" alt="STU Marketplace – Saigon Technology University" width={160} height={120} />
                </Link>
                <p>
                  {t('nav.footerTagline1')} {t('nav.footerTagline2')}
                </p>
              </div>
              <div>
                <h3>{t('nav.explore')}</h3>
                <Link to="/listings">{t('nav.footerAllItems')}</Link>
                <Link to="/listings?sort=newest">{t('nav.footerNewest')}</Link>
                <Link to="/favorites">{t('nav.savedItems')}</Link>
              </div>
              <div>
                <h3>{t('nav.safeTrading')}</h3>
                <Link to="/safety">{t('nav.footerMeetup')}</Link>
                <p>{t('nav.footerNoTransfer')}</p>
              </div>
            </div>
            <p className="foot-bottom">{t('nav.footerBottom')}</p>
          </footer>
          <nav className="mobile-nav" aria-label={t('nav.mobileNav')}>
            <NavLink to="/" end>
              <Home size={20} aria-hidden="true" />
              {t('common.home')}
            </NavLink>
            <NavLink to="/chat" className="mobile-nav-chat">
              <span className="mobile-nav-icon-wrap">
                <MessageCircle size={20} aria-hidden="true" />
                {unreadChatSenders > 0 && (
                  <span className="nav-unread-badge nav-unread-badge--mobile">
                    {unreadChatSenders > 99 ? '99+' : unreadChatSenders}
                  </span>
                )}
              </span>
              Chat
            </NavLink>
            <NavLink to="/listings/new">
              <Plus size={20} aria-hidden="true" />
              {t('nav.postShort')}
            </NavLink>
            <NavLink to="/favorites">
              <Heart size={20} aria-hidden="true" />
              {t('nav.savedShort')}
            </NavLink>
            <NavLink to="/account">
              <UserRound size={20} aria-hidden="true" />
              <span>{t('nav.account')}</span>
            </NavLink>
          </nav>
        </>
      )}
    </>
  );
}
function HomePage({
  categories,
  categoryError,
  retryCategories,
}: {
  categories: Category[];
  categoryError?: string;
  retryCategories: () => void;
}) {
  const { t } = useTranslation();
  useEffect(() => {
    document.title = t('marketplace.homeTitle');
  }, [t]);
  return (
    <>
      <HomeHero>
        <RecentSearches />
      </HomeHero>
      <div className="container marketplace-body">
        {categoryError ? (
          <div role="alert" className="category-error">
            <p>{t('marketplace.categoriesError')}</p>
            <Button onClick={retryCategories}>{t('marketplace.reloadCategories')}</Button>
          </div>
        ) : (
          <CategoryRail categories={categories} />
        )}
        <HomeFeed />
        <section className="safety-strip">
          <ShieldCheck size={30} aria-hidden="true" />
          <div>
            <h2>{t('marketplace.safetyStripTitle')}</h2>
            <p>{t('marketplace.safetyStripDesc')}</p>
          </div>
          <Link to="/safety">
            {t('marketplace.viewGuide')}
            <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </section>
      </div>
    </>
  );
}
function Marketplace({
  categories,
  categoryError,
  retryCategories,
}: {
  categories: Category[];
  categoryError?: string;
  retryCategories: () => void;
}) {
  const { t, i18n } = useTranslation();
  const session = useSession();
  const navigate = useNavigate();
  const lang = (i18n.language || 'vi').startsWith('en') ? 'en' : 'vi';
  const [params, setParams] = useSearchParams();
  const key = params.toString();
  const filters = readFilters(new URLSearchParams(key));
  const [view, setView] = useState<'grid' | 'list'>('list');
  const resultsRef = useRef<HTMLHeadingElement>(null);
  const [saveNote, setSaveNote] = useState<{ text: string; error?: boolean; at: number } | null>(null);
  useEffect(() => {
    if (!saveNote) return;
    const id = window.setTimeout(() => setSaveNote(null), 3200);
    return () => window.clearTimeout(id);
  }, [saveNote]);
  const results = useResource(
    useCallback(
      signal => getData<Page<Listing>>('/api/v1/listings', signal, apiQuery(readFilters(new URLSearchParams(key)))),
      [key],
    ),
  );
  function update(patch: Partial<Filters>) {
    setParams(writeFilters({ ...filters, ...patch }));
  }
  useEffect(() => {
    document.title = `${filters.keyword ? `${filters.keyword} — ` : ''}${t('marketplace.exploreTitle')}`;
  }, [filters.keyword, lang, t]);
  useEffect(() => setSaveNote(null), [key]);
  async function saveSearch() {
    if (session.status !== 'authenticated') {
      navigate(`/login?redirect=${encodeURIComponent(`/listings?${key}`)}`);
      return;
    }
    const category = categories.find(c => String(c.id) === filters.categoryId);
    const condition = filters.condition
      ? t(
          { NEW: 'common.conditionNew', LIKE_NEW: 'common.conditionLikeNew', USED: 'common.conditionUsed' }[
            filters.condition
          ],
        )
      : '';
    const label =
      [
        filters.keyword && `“${filters.keyword}”`,
        category && translateCategoryName(category.name, t),
        condition,
        (filters.minPrice || filters.maxPrice) && `${filters.minPrice || 0}–${filters.maxPrice || '∞'} đ`,
      ]
        .filter(Boolean)
        .join(' · ') || t('marketplace.allItemsLabel');
    const query = writeFilters({ ...filters, page: 0 }).toString();
    const note = (text: string, error = false) => setSaveNote({ text, error, at: Date.now() });
    try {
      const saved = await searches('SAVED');
      if (saved.some(s => s.query === query)) return note(t('marketplace.searchAlreadySaved'));
      if (saved.length >= LIMITS.SAVED) return note(t('marketplace.searchLimit', { count: LIMITS.SAVED }));
      await addSearch('SAVED', label, query);
      note(t('marketplace.searchSaved'));
    } catch (error) {
      note(errorText(error), true);
    }
  }
  const empty = results.data && !results.data.content.length;
  return (
    <div className="container marketplace-body discovery-body">
      <nav className="breadcrumb" aria-label={t('common.breadcrumb')}>
        <Link to="/">{t('common.home')}</Link>
        <span aria-hidden="true">/</span>
        <span>{t('marketplace.exploreHeading')}</span>
      </nav>
      {categoryError ? (
        <div role="alert" className="category-error">
          <p>{t('marketplace.categoriesError')}</p>
          <Button onClick={retryCategories}>{t('marketplace.reloadCategories')}</Button>
        </div>
      ) : (
        <CategoryRail categories={categories} current={filters.categoryId} />
      )}
      <section className="card feed-surface" aria-labelledby="feed-heading">
        <div className="results-head">
          <h1 id="feed-heading" ref={resultsRef} tabIndex={-1}>
            {filters.keyword
              ? t('marketplace.resultsFor', { keyword: filters.keyword })
              : t('marketplace.exploreHeading')}
          </h1>
          <button type="button" className="button sm" onClick={() => void saveSearch()}>
            <Bookmark size={16} aria-hidden="true" />
            {t('marketplace.saveSearch')}
          </button>
        </div>
        {saveNote && (
          <p key={saveNote.at} role={saveNote.error ? 'alert' : 'status'} className="toast">
            {saveNote.text}
          </p>
        )}
        <div className="chip-bar">
          <FilterControls filters={filters} categories={categories} update={update} />
        </div>
        <ConditionPills filters={filters} update={update} />
        <div className="list-toolbar">
          <p role="status">
            {results.loading
              ? t('marketplace.loadingItems')
              : results.data
                ? t('marketplace.matchingCount', {
                    count: results.data.totalElements.toLocaleString(lang === 'en' ? 'en-US' : 'vi-VN'),
                  })
                : t('common.noData')}
          </p>
          <div className="toolbar-right">
            <label className="sort">
              <span>{t('marketplace.sortListings')}</span>
              <select value={filters.sort} onChange={e => update({ sort: e.target.value as Sort, page: 0 })}>
                <option value="newest">{t('marketplace.sortNewest')}</option>
                <option value="oldest">{t('marketplace.sortOldest')}</option>
                <option value="price-asc">{t('marketplace.sortPriceAsc')}</option>
                <option value="price-desc">{t('marketplace.sortPriceDesc')}</option>
              </select>
            </label>
            <div className="seg" role="group" aria-label={t('marketplace.viewMode')}>
              <button
                type="button"
                aria-label={t('marketplace.listView')}
                aria-pressed={view === 'list'}
                onClick={() => setView('list')}
              >
                <List size={18} aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label={t('marketplace.gridView')}
                aria-pressed={view === 'grid'}
                onClick={() => setView('grid')}
              >
                <LayoutGrid size={18} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
        {results.loading ? (
          <SkeletonGrid />
        ) : results.error ? (
          <Feedback error={results.error} retry={results.retry} />
        ) : empty ? (
          <div className="empty" role="status">
            <SearchX size={48} aria-hidden="true" />
            <h2>{t('marketplace.noResultsTitle')}</h2>
            <p>{t('marketplace.noResultsDesc')}</p>
            <Link className="button primary" to="/listings">
              {t('common.clearFilters')}
            </Link>
          </div>
        ) : (
          <div className={view === 'list' ? 'product-list' : 'product-grid'} data-count={results.data?.content.length}>
            {results.data?.content.map(listing => (
              <ProductCard key={listing.id} listing={listing} />
            ))}
          </div>
        )}
        {results.data && (
          <Pagination
            page={results.data.page}
            totalPages={results.data.totalPages}
            update={page => {
              update({ page });
              resultsRef.current?.focus();
            }}
          />
        )}
      </section>
    </div>
  );
}
function PendingPage() {
  const { t } = useTranslation();
  const location = useLocation();
  return (
    <section className="container pending-page">
      <BookOpen size={44} aria-hidden="true" />
      <h1>{location.pathname === '/listings/new' ? t('common.createNotReady') : t('common.pageNotFound')}</h1>
      <p>{t('common.pageNotFoundDesc')}</p>
      <Link className="button primary" to="/listings">
        {t('common.backToExplore')}
      </Link>
    </section>
  );
}
export default function App() {
  return (
    <BrowserRouter>
      <SessionProvider>
        <FavoritesProvider>
          <Shell />
        </FavoritesProvider>
      </SessionProvider>
    </BrowserRouter>
  );
}
