import { useState, type ReactNode } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { LogOut, Menu, Shield, UserRound, Plus } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { hasRole } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { SearchBar } from '@/components/marketplace/SearchBar';
import { VerificationBadge } from '@/components/ui/Badge';
import { Drawer, DrawerContent, DrawerTrigger } from '@/components/ui/Drawer';
import { Brand } from './Brand';
export function StudentLayout({ children }: { children?: ReactNode }) {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  async function signOut() {
    setLoggingOut(true);
    try { await logout(); setMenuOpen(false); navigate('/login'); } finally { setLoggingOut(false); }
  }
  return <div className="flex min-h-dvh flex-col bg-canvas">
    <a href="#main-content" className="skip-link">Đến nội dung chính</a>
    <div role="region" aria-label="Cộng đồng STU" className="bg-primary-strong px-4 py-2 text-center text-xs leading-5 text-surface">Cộng đồng đồ dùng sinh viên · Đại học Công nghệ Sài Gòn</div>
    <header className="sticky top-0 z-sticky border-b border-line bg-surface">
      <div className="stu-container flex flex-wrap items-center gap-3 py-3 lg:gap-6">
        <Brand />
        <div className="order-3 w-full lg:order-none lg:min-w-0 lg:flex-1"><SearchBar /></div>
        <div className="ml-auto flex items-center gap-2 lg:ml-0">
          <Button variant="accent" disabled title="Chức năng đăng tin sẽ được triển khai ở Đợt 4" className="hidden sm:inline-flex" leftIcon={<Plus className="h-4 w-4" />}>Đăng tin</Button>
          <Drawer open={menuOpen} onOpenChange={setMenuOpen}>
            <DrawerTrigger asChild><Button variant="outline" size="icon" aria-label="Mở menu tài khoản"><UserRound aria-hidden="true" className="hidden h-5 w-5 sm:block" /><Menu aria-hidden="true" className="h-5 w-5 sm:hidden" /></Button></DrawerTrigger>
            <DrawerContent title={isAuthenticated ? 'Tài khoản của tôi' : 'Chào bạn đến STU'} description="Khám phá đồ dùng và quản lý tài khoản của bạn.">
              {isAuthenticated && user ? <div className="space-y-6">
                <div className="space-y-2"><p className="break-words font-semibold">{user.fullName}</p><VerificationBadge status={user.verificationStatus} /></div>
                <nav aria-label="Tài khoản" onClick={() => setMenuOpen(false)} className="space-y-2">
                  <NavLink className="nav-link" to="/profile">Thông tin tài khoản</NavLink>
                  <NavLink className="nav-link" to="/verify-student">Xác minh sinh viên</NavLink>
                  {(hasRole(user.roles, 'MODERATOR') || hasRole(user.roles, 'ADMIN')) && <NavLink className="nav-link" to="/moderator"><Shield aria-hidden="true" className="h-4 w-4" />Cổng kiểm duyệt</NavLink>}
                  {hasRole(user.roles, 'ADMIN') && <NavLink className="nav-link" to="/admin">Cổng quản trị</NavLink>}
                </nav>
                <div className="border-t border-line pt-4"><Button variant="destructive" onClick={signOut} isLoading={loggingOut} leftIcon={<LogOut className="h-4 w-4" />}>Đăng xuất</Button></div>
              </div> : <div className="space-y-3"><Link to="/login" onClick={() => setMenuOpen(false)} className="nav-link">Đăng nhập</Link><Link to="/register" onClick={() => setMenuOpen(false)} className="nav-link">Đăng ký tài khoản</Link></div>}
            </DrawerContent>
          </Drawer>
          {!isAuthenticated && <Link to="/login" className="hidden min-h-11 items-center rounded-control px-2 text-sm font-medium text-primary sm:inline-flex">Đăng nhập</Link>}
        </div>
      </div>
      <nav aria-label="Khám phá" className="stu-container flex gap-4 py-1"><NavLink end to="/" className="nav-link">Trang chủ</NavLink><NavLink to="/listings" className="nav-link">Khám phá đồ dùng</NavLink></nav>
    </header>
    <main id="main-content" tabIndex={-1} className="min-w-0 flex-1">{children || <Outlet />}</main>
    <footer className="mt-12 border-t border-line bg-surface py-8">
      <div className="stu-container grid gap-6 md:grid-cols-2"><div><Brand /><p className="mt-4 max-w-prose text-sm leading-6 text-muted">Một cuốn sách, một dụng cụ, thêm một kỳ học hữu ích. Hẹn gặp tại trường và kiểm tra đồ dùng trước khi xác nhận bàn giao.</p></div>
        <nav aria-label="Liên kết cuối trang" className="flex flex-wrap content-start gap-4 text-sm text-primary"><Link className="inline-flex min-h-11 items-center" to="/listings">Khám phá đồ dùng</Link><Link className="inline-flex min-h-11 items-center" to="/verify-student">Xác minh sinh viên</Link><a className="inline-flex min-h-11 items-center" href="https://stu.edu.vn" target="_blank" rel="noreferrer">Cổng trường STU <span className="sr-only">(mở tab mới)</span></a></nav>
      </div>
    </footer>
  </div>;
}
