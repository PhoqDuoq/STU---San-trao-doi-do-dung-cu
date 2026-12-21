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
import { NewListingPage, EditListingPage, MyListingsPage } from '@/features/listings/OwnerPages';
import { VnPayReturnPage } from '@/features/listings/VnPayReturnPage';
import { useUnseenRejectedListingsCount } from '@/features/listings/ownerApi';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BrowserRouter, Link, NavLink, Route, Routes, useLocation, useSearchParams } from 'react-router-dom';
import { ArrowRight, Bell, BookOpen, Heart, Home, LayoutGrid, List, MessageCircle, Plus, ShieldCheck, UserRound } from 'lucide-react';
import { type Category, type Listing, type Page, getData } from '@/shared/api';
import { useResource } from '@/shared/useResource';
import { Button, Feedback, SkeletonGrid } from '@/shared/ui';
import { ActiveFilters, CategoryMenu, CategoryRail, FilterControls, HomeHero, Pagination, ProductCard, SearchBox } from '@/features/marketplace/components';
import { apiQuery, readFilters, writeFilters, type Filters, type Sort } from '@/features/marketplace/query';
import { SessionProvider, AccountPanel, LoginPage, ForgotPasswordPage, ResetPasswordPage, useSession } from '@/features/session/Session';
import { FavoritesProvider, FavoritesPage } from '@/features/favorites/Favorites';
import { ListingDetailPage, SellerProfilePage } from '@/features/listings/Pages';
import { AdminDashboardPage } from '@/features/admin/AdminDashboard';
import { ModeratorWorkspace } from '@/features/moderator/ModeratorWorkspace';

const badge = (n: number) => n > 99 ? '99+' : n;
// Chưa có API thông báo riêng: chuông gom tin nhắn chưa đọc và tin bị từ chối đang có sẵn.
function NotificationBell({ chats, rejected }: { chats: number; rejected: number }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false); const wrapper = useRef<HTMLDivElement>(null); const trigger = useRef<HTMLButtonElement>(null); const total = chats + rejected;
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => { if (!wrapper.current?.contains(e.target as Node)) setOpen(false); };
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); trigger.current?.focus(); } };
    document.addEventListener('pointerdown', close); document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', escape); };
  }, [open]);
  return <div className="rel" ref={wrapper}><button ref={trigger} type="button" className="icon-btn" aria-expanded={open} aria-controls="bell-panel" aria-label={t('nav.notifications')} onClick={() => setOpen(!open)}><Bell size={20} aria-hidden="true"/>{total > 0 && <span className="dot-count">{badge(total)}</span>}</button>
    {open && <div className="popover bell-panel" id="bell-panel"><p className="pop-title">{t('nav.notifications')}</p><ul className="notes">{chats > 0 && <li className="unread"><Link to="/chat" onClick={() => setOpen(false)}><MessageCircle size={20} aria-hidden="true"/>{t('nav.unreadSendersBadge', { count: chats })}</Link></li>}{rejected > 0 && <li className="unread"><Link to="/my-listings" onClick={() => setOpen(false)}><ShieldCheck size={20} aria-hidden="true"/>{t('nav.rejectedBadge', { count: rejected })}</Link></li>}{total === 0 && <li className="muted">{t('nav.noNotifications')}</li>}</ul></div>}</div>;
}
function Shell() {
  const { t } = useTranslation();
  const unreadChatSenders = useUnreadChatSenders();
  const unseenRejectedListings = useUnseenRejectedListingsCount();
  const location = useLocation(); const home = location.pathname === '/'; const isAdminPage = location.pathname.startsWith('/admin'); const isModeratorPage = location.pathname.startsWith('/moderator'); const mainRef = useRef<HTMLElement>(null);
  const categories = useResource(useCallback(signal => getData<Category[]>('/api/v1/categories', signal), []));
  useEffect(() => { mainRef.current?.focus({ preventScroll: true }); window.scrollTo(0, 0); }, [location.pathname]);
  // Header thu gọn: trang chủ khi ô tìm kiếm lớn trong hero khuất dưới header (mốc cố định 72px để không bật tắt liên tục), trang khác khi cuộn > 8px.
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    setCompact(false);
    if (home) {
      const target = document.querySelector('.hero-search-wrap');
      if (!target || typeof IntersectionObserver === 'undefined') return;
      const observer = new IntersectionObserver(([entry]) => setCompact(!entry.isIntersecting), { rootMargin: '-72px 0px 0px 0px' });
      observer.observe(target);
      return () => observer.disconnect();
    }
    const onScroll = () => setCompact(c => c ? window.scrollY > 0 : window.scrollY > 8); // trễ hai mốc: trang ngắn co header lại không làm nở ra ngay
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [home, location.pathname]);
  return <><a className="skip-link" href="#main">{t('nav.skipToMain')}</a>
    {!isAdminPage && !isModeratorPage && <header className={`site-header ${home ? 'is-home' : ''} ${compact ? 'compact' : ''}`}><div className="topbar"><CategoryMenu categories={categories.data || []}/><Link to="/" className="brand" aria-label={t('nav.brandLabel')}><img className="brand-logo" src="/logo-header.png" alt="STU Marketplace" width={101} height={56}/></Link><div className="top-search"><SearchBox compact keyword={new URLSearchParams(location.search).get('keyword') || ''}/></div><nav aria-label={t('nav.mainNav')} className="actions"><Link className="icon-btn" to="/favorites" aria-label={t('nav.savedItems')}><Heart size={20} aria-hidden="true"/></Link><NotificationBell chats={unreadChatSenders} rejected={unseenRejectedListings}/><LanguageSwitcher/><NavLink className="pill-btn chat-link hide-sm" to="/chat" aria-label={unreadChatSenders > 0 ? t('nav.messagesUnread', { count: unreadChatSenders }) : undefined}><MessageCircle size={20} aria-hidden="true"/><span>{t('nav.messages')}</span>{unreadChatSenders > 0 && <span className="dot-count">{badge(unreadChatSenders)}</span>}</NavLink><NavLink className="pill-btn manage-link hide-md" to="/my-listings">{t('nav.myListings')}{unseenRejectedListings > 0 && <span className="dot-count">{badge(unseenRejectedListings)}</span>}</NavLink><Link className="post-btn" to="/listings/new"><Plus size={20} aria-hidden="true"/><span>{t('nav.postItem')}</span></Link><AccountMenu/></nav></div></header>}
    <main id="main" ref={mainRef} tabIndex={-1}><Routes><Route path="/" element={<Marketplace home categories={categories.data || []} categoryError={categories.error} retryCategories={categories.retry}/>}/><Route path="/listings" element={<Marketplace categories={categories.data || []} categoryError={categories.error} retryCategories={categories.retry}/>}/><Route path="/listings/new" element={<NewListingPage/>}/><Route path="/listings/:id/edit" element={<EditListingPage/>}/><Route path="/my-listings" element={<MyListingsPage/>}/><Route path="/payment/vnpay-return" element={<VnPayReturnPage/>}/><Route path="/listings/:id" element={<ListingDetailPage/>}/><Route path="/sellers/:id" element={<SellerProfilePage/>}/><Route path="/favorites" element={<FavoritesPage/>}/><Route path="/login" element={<LoginPage/>}/><Route path="/forgot-password" element={<ForgotPasswordPage/>}/><Route path="/reset-password" element={<ResetPasswordPage/>}/><Route path="/register" element={<RegisterPage/>}/><Route path="/verify-email" element={<VerifyEmailPage/>}/><Route path="/account" element={<AccountPanel/>}/><Route path="/account/profile" element={<ProfilePage/>}/><Route path="/chat" element={<ChatPage/>}/><Route path="/chat/:id" element={<ChatPage/>}/><Route path="/admin" element={<AdminDashboardPage/>}/><Route path="/moderator" element={<ModeratorWorkspace/>}/><Route path="/moderator/*" element={<ModeratorWorkspace/>}/><Route path="/safety" element={<SafetyPage/>}/><Route path="*" element={<PendingPage/>}/></Routes></main>
    {!isAdminPage && <><footer className="footer"><div className="container foot-grid"><div><Link className="foot-logo" to="/" aria-label={t('nav.brandLabel')}><img src="/logo.png" alt="STU Marketplace – Saigon Technology University" width={160} height={120}/></Link><p>{t('nav.footerTagline1')} {t('nav.footerTagline2')}</p></div><div><h3>{t('nav.explore')}</h3><Link to="/listings">{t('nav.footerAllItems')}</Link><Link to="/listings?sort=newest">{t('nav.footerNewest')}</Link><Link to="/favorites">{t('nav.savedItems')}</Link></div><div><h3>{t('nav.safeTrading')}</h3><Link to="/safety">{t('nav.footerMeetup')}</Link><p>{t('nav.footerNoTransfer')}</p></div></div><p className="foot-bottom">{t('nav.footerBottom')}</p></footer>
    <nav className="mobile-nav" aria-label={t('nav.mobileNav')}><NavLink to="/" end><Home size={20} aria-hidden="true"/>{t('common.home')}</NavLink><NavLink to="/chat" className="mobile-nav-chat"><span className="mobile-nav-icon-wrap"><MessageCircle size={20} aria-hidden="true"/>{unreadChatSenders > 0 && <span className="nav-unread-badge nav-unread-badge--mobile">{unreadChatSenders > 99 ? '99+' : unreadChatSenders}</span>}</span>Chat</NavLink><NavLink to="/listings/new"><Plus size={20} aria-hidden="true"/>{t('nav.postShort')}</NavLink><NavLink to="/favorites"><Heart size={20} aria-hidden="true"/>{t('nav.savedShort')}</NavLink><NavLink to="/account"><UserRound size={20} aria-hidden="true"/><span>{t('nav.account')}</span></NavLink></nav></>}</>;
}
function Marketplace({ home = false, categories, categoryError, retryCategories }: { home?: boolean; categories: Category[]; categoryError?: string; retryCategories: () => void }) {
  const { t, i18n } = useTranslation();
  const lang = (i18n.language || 'vi').startsWith('en') ? 'en' : 'vi';
  const [params, setParams] = useSearchParams(); const key = home ? '' : params.toString(); const filters = readFilters(new URLSearchParams(key));
  const [view, setView] = useState<'grid' | 'list'>('grid'); const resultsRef = useRef<HTMLHeadingElement>(null);
  const results = useResource(useCallback(signal => getData<Page<Listing>>('/api/v1/listings', signal, apiQuery(readFilters(new URLSearchParams(key)))), [key]));
  function update(patch: Partial<Filters>) { setParams(writeFilters({ ...filters, ...patch })); }
  useEffect(() => { document.title = home ? t('marketplace.homeTitle') : `${filters.keyword ? `${filters.keyword} — ` : ''}${t('marketplace.exploreTitle')}`; }, [home, filters.keyword, lang, t]);
  return <>{home && <HomeHero/>}
    <div className={`container marketplace-body ${home ? '' : 'discovery-body'}`}>{!home && <><nav className="breadcrumb" aria-label={t('common.breadcrumb')}><Link to="/">{t('common.home')}</Link><span aria-hidden="true">/</span><span>{t('marketplace.exploreHeading')}</span></nav><div className="discovery-title"><h1>{filters.keyword ? t('marketplace.resultsFor', { keyword: filters.keyword }) : t('marketplace.exploreHeading')}</h1><p>{t('marketplace.exploreDesc')}</p></div></>}
      {categoryError ? <div role="alert" className="category-error"><p>{t('marketplace.categoriesError')}</p><Button onClick={retryCategories}>{t('marketplace.reloadCategories')}</Button></div> : <CategoryRail categories={categories} current={filters.categoryId}/>}
      <section className="feed-surface" aria-labelledby="feed-heading"><div className="feed-heading"><div><h2 id="feed-heading" ref={resultsRef} tabIndex={-1}>{home ? t('marketplace.newestListings') : t('marketplace.listingList')}</h2><p role="status">{results.loading ? t('marketplace.loadingItems') : results.data ? t(home ? 'marketplace.availableCount' : 'marketplace.matchingCount', { count: results.data.totalElements.toLocaleString(lang === 'en' ? 'en-US' : 'vi-VN') }) : t('common.noData')}</p></div>{home && <Link className="see-all" to="/listings">{t('common.viewAll')}<ArrowRight size={18} aria-hidden="true"/></Link>}</div>
        {!home && <><div className="filter-bar"><FilterControls filters={filters} categories={categories} update={update}/><div className="sort-view"><label><span className="sr-only">{t('marketplace.sortListings')}</span><select value={filters.sort} onChange={e => update({ sort: e.target.value as Sort, page: 0 })}><option value="newest">{t('marketplace.sortNewest')}</option><option value="oldest">{t('marketplace.sortOldest')}</option><option value="price-asc">{t('marketplace.sortPriceAsc')}</option><option value="price-desc">{t('marketplace.sortPriceDesc')}</option></select></label><div className="view-toggle" aria-label={t('marketplace.viewMode')}><button aria-label={t('marketplace.gridView')} aria-pressed={view === 'grid'} onClick={() => setView('grid')}><LayoutGrid size={18} aria-hidden="true"/></button><button aria-label={t('marketplace.listView')} aria-pressed={view === 'list'} onClick={() => setView('list')}><List size={20} aria-hidden="true"/></button></div></div></div><ActiveFilters filters={filters} categories={categories} update={update}/></>}
        {results.loading ? <SkeletonGrid/> : results.error ? <Feedback error={results.error} retry={results.retry}/> : results.data?.content.length ? <div className={`catalog-layout ${results.data.content.length <= 3 && (view === 'grid' || home) ? 'catalog-sparse' : ''}`}><div className={view === 'list' && !home ? 'product-list' : 'product-grid'} data-count={results.data.content.length}>{results.data.content.map(listing => <ProductCard key={listing.id} listing={listing}/>)}</div>{results.data.content.length <= 3 && (view === 'grid' || home) && <div className="buying-guide" role="note" aria-labelledby="buying-guide-title"><ShieldCheck size={28} aria-hidden="true"/><h3 id="buying-guide-title">{t('marketplace.buyingGuideTitle')}</h3><p>{t('marketplace.buyingGuideDesc')}</p><ul><li>{t('marketplace.buyingGuide1')}</li><li>{t('marketplace.buyingGuide2')}</li><li>{t('marketplace.buyingGuide3')}</li></ul><Link to="/safety">{t('marketplace.readSafetyGuide')}<ArrowRight size={16} aria-hidden="true"/></Link></div>}</div> : <Feedback>{!home && <Link className="button" to="/listings">{t('marketplace.viewAllItems')}</Link>}</Feedback>}
        {!home && results.data && <Pagination page={results.data.page} totalPages={results.data.totalPages} update={page => { update({ page }); resultsRef.current?.focus(); }}/>}
      </section>
      {home && !(results.data?.content.length && results.data.content.length <= 3) && <section className="safety-strip"><ShieldCheck size={30} aria-hidden="true"/><div><h2>{t('marketplace.safetyStripTitle')}</h2><p>{t('marketplace.safetyStripDesc')}</p></div><Link to="/safety">{t('marketplace.viewGuide')}<ArrowRight size={18} aria-hidden="true"/></Link></section>}
    </div></>;
}
function PendingPage() { const { t } = useTranslation(); const location = useLocation(); return <section className="container pending-page"><BookOpen size={44} aria-hidden="true"/><h1>{location.pathname === '/listings/new' ? t('common.createNotReady') : t('common.pageNotFound')}</h1><p>{t('common.pageNotFoundDesc')}</p><Link className="button primary" to="/listings">{t('common.backToExplore')}</Link></section>; }
export default function App() { return <BrowserRouter><SessionProvider><FavoritesProvider><Shell/></FavoritesProvider></SessionProvider></BrowserRouter>; }
