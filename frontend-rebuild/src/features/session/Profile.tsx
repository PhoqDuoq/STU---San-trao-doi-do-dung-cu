import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Clock, Lock, User } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { protectedApi } from './client';
import { useSession } from './Session';
import { type Envelope } from '@/shared/api';
import { useResource } from '@/shared/useResource';
import { Button } from '@/shared/ui';
import type { Profile } from './settings';
import { ProfileTab } from './ProfileTab';
import { AccountTab } from './AccountTab';
import { SessionsTab } from './SessionsTab';
import './profile.css';

const TABS = [
  { key: 'profile', icon: User, label: 'profile.tabProfile' },
  { key: 'account', icon: Lock, label: 'profile.tabAccount' },
  { key: 'logins', icon: Clock, label: 'profile.tabLogins' },
] as const;
type Tab = typeof TABS[number]['key'];

export function ProfilePage() {
  const { t } = useTranslation();
  const session = useSession();
  useEffect(() => { document.title = `${t('profile.settingsHeading')} | STU Marketplace`; }, [t]);
  if (session.status !== 'authenticated') {
    return (
      <section className="container st-page">
        <h1>{t('profile.settingsHeading')}</h1>
        {session.status === 'loading' ? <p role="status">{t('profile.checkingSession')}</p>
          : session.status === 'error' ? <Button onClick={session.retry}>{t('profile.retrySession')}</Button>
          : <Link className="button primary" to="/login?redirect=/account/profile">{t('nav.signIn')}</Link>}
      </section>
    );
  }
  return <Settings key={session.user!.id} userId={session.user!.id}/>;
}

function Settings({ userId }: { userId: number }) {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const tab: Tab = TABS.some(x => x.key === params.get('tab')) ? params.get('tab') as Tab : 'profile';
  // Bản cũ lưu CCCD, địa chỉ… trong localStorage; xoá một lần, không đọc lại.
  useEffect(() => { localStorage.removeItem(`stu_profile_extra_${userId}`); }, [userId]);

  const resource = useResource(useCallback(async (signal: AbortSignal) => {
    const { data } = await protectedApi.get<Envelope<Profile>>('/api/v1/users/me', { signal });
    if (!data.success) throw new Error(data.message);
    return data.data;
  }, []));
  const [profile, setProfile] = useState<Profile | null>(null);
  useEffect(() => { if (resource.data) setProfile(resource.data); }, [resource.data]);

  // Nền xanh của mục đang chọn là ::before trượt theo vị trí mục (biến CSS); hàng tab ngang trên điện thoại tự cuộn tới mục.
  const nav = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const move = () => {
      const el = nav.current; const link = el?.querySelector<HTMLElement>('[aria-current="page"]');
      if (!el || !link) return;
      el.style.setProperty('--px', `${link.offsetLeft}px`); el.style.setProperty('--py', `${link.offsetTop}px`);
      el.style.setProperty('--pw', `${link.offsetWidth}px`); el.style.setProperty('--ph', `${link.offsetHeight}px`);
      if (el.scrollWidth > el.clientWidth) el.scrollTo?.({ left: link.offsetLeft - 16, behavior: 'smooth' });
    };
    move();
    window.addEventListener('resize', move);
    return () => window.removeEventListener('resize', move);
  }, [tab]);

  const title = t(TABS.find(x => x.key === tab)!.label);
  return (
    <div className="container st-page">
      <nav className="crumbs" aria-label={t('common.breadcrumb')}>
        <Link to="/">{t('common.home')}</Link><span aria-hidden="true">/</span>
        <Link to={`/sellers/${userId}`}>{t('profile.myPage')}</Link><span aria-hidden="true">/</span>
        <span aria-current="page">{title}</span>
      </nav>
      <div className="st-layout">
        <nav className="card st-nav" ref={nav} aria-label={t('profile.settingsHeading')}>
          <h2>{t('profile.settingsHeading')}</h2>
          {TABS.map(({ key, icon: Icon, label }) => (
            <Link key={key} to={`?tab=${key}`} aria-current={key === tab ? 'page' : undefined}>
              <Icon size={20} aria-hidden="true"/>{t(label)}
            </Link>
          ))}
        </nav>
        <div className="st-main">
          {resource.loading && !profile ? <p className="card" role="status">{t('profile.loading')}</p>
            : resource.error && !profile ? <div className="card" role="alert"><p>{resource.error}</p><Button onClick={resource.retry}>{t('common.retry')}</Button></div>
            : profile && (
              tab === 'profile' ? <ProfileTab key="profile" profile={profile} onSaved={setProfile}/>
                : tab === 'account' ? <AccountTab key="account" profile={profile} onSaved={setProfile}/>
                : <SessionsTab key="logins"/>
            )}
        </div>
      </div>
    </div>
  );
}
