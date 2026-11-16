import { useState, type ReactNode } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { ArrowLeft, LogOut, Menu, type LucideIcon } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { RoleBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Drawer, DrawerContent, DrawerTrigger } from '@/components/ui/Drawer';
import { Brand } from './Brand';
export interface StaffNavItem { title: string; path: string; icon: LucideIcon; exact?: boolean }
export interface StaffLayoutProps { role: 'ADMIN' | 'MODERATOR'; items: StaffNavItem[]; children?: ReactNode }
export function StaffLayout({ role, items, children }: StaffLayoutProps) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  async function signOut() {
    setLoggingOut(true);
    try { await logout(); navigate('/login'); } finally { setLoggingOut(false); }
  }
  const links = <nav aria-label={role === 'ADMIN' ? 'Quản trị' : 'Kiểm duyệt'} className="space-y-2">
    {items.map(({ title, path, icon: Icon, exact }) => <NavLink key={path} end={exact} to={path} onClick={() => setOpen(false)} className="nav-link"><Icon aria-hidden="true" className="h-5 w-5 shrink-0" /><span>{title}</span></NavLink>)}
  </nav>;
  return <div className="min-h-dvh bg-canvas">
    <a href="#main-content" className="skip-link">Đến nội dung chính</a>
    <header className="sticky top-0 z-sticky border-b border-line bg-surface">
      <div className="flex min-h-20 flex-wrap items-center justify-between gap-3 px-4 py-3 md:px-6 lg:px-8">
        <div className="flex items-center gap-3"><div className="lg:hidden"><Drawer open={open} onOpenChange={setOpen}><DrawerTrigger asChild><Button variant="outline" size="icon" aria-label="Mở menu điều hướng"><Menu aria-hidden="true" className="h-5 w-5" /></Button></DrawerTrigger><DrawerContent title={role === 'ADMIN' ? 'Quản trị nền tảng' : 'Công việc kiểm duyệt'}>{links}</DrawerContent></Drawer></div><Brand /></div>
        <div className="flex items-center gap-3"><span className="hidden max-w-52 truncate text-sm text-muted sm:block">{user?.fullName}</span><Button variant="ghost" size="icon" aria-label="Đăng xuất" title="Đăng xuất" isLoading={loggingOut} onClick={signOut}><LogOut aria-hidden="true" className="h-5 w-5" /></Button></div>
      </div>
    </header>
    <div className="grid min-w-0 lg:grid-cols-[16rem_minmax(0,1fr)]">
      <aside aria-label="Điều hướng làm việc" className="hidden border-r border-line bg-surface p-4 lg:block">
        <div className="mb-6 border-b border-line pb-6"><RoleBadge role={role} /><p className="mt-3 text-sm leading-6 text-muted">{role === 'ADMIN' ? 'Quản lý hoạt động nền tảng' : 'Cùng giữ cộng đồng an toàn'}</p></div>{links}
        <div className="mt-8 space-y-2 border-t border-line pt-4">{role === 'ADMIN' && <Link to="/moderator" className="nav-link">Cổng kiểm duyệt</Link>}<Link to="/" className="nav-link"><ArrowLeft aria-hidden="true" className="h-4 w-4" />Về sàn sinh viên</Link></div>
      </aside>
      <main id="main-content" tabIndex={-1} className="min-w-0 p-4 md:p-6 lg:p-8"><div className="mx-auto max-w-screen-xl">{children || <Outlet />}</div></main>
    </div>
  </div>;
}
