import type { ReactNode } from 'react';
import { Link, Outlet } from 'react-router-dom';
import { ArrowLeft, BookOpen, Calculator, MapPin, PencilRuler } from 'lucide-react';
import { Brand } from './Brand';
export function AuthLayout({ children }: { children?: ReactNode }) {
  return <div className="min-h-dvh bg-canvas lg:grid lg:grid-cols-2">
    <a href="#main-content" className="skip-link">Đến nội dung chính</a>
    <aside aria-label="Cộng đồng STU" className="hidden flex-col justify-between bg-primary p-8 text-surface lg:flex xl:p-12">
      <Brand inverse />
      <div className="max-w-lg py-12">
        <div aria-hidden="true" className="mb-12 flex items-end gap-4 border-b border-surface/40 pb-6">
          <BookOpen className="h-24 w-24 -rotate-6" strokeWidth={1} />
          <Calculator className="h-16 w-16 rotate-6" strokeWidth={1} />
          <PencilRuler className="h-20 w-20" strokeWidth={1} />
        </div>
        <h1 className="text-4xl font-bold leading-tight">Đồ dùng cũ.<br />Một kỳ học mới.</h1>
        <p className="mt-6 max-w-prose text-base leading-7">Giáo trình, dụng cụ và thiết bị tiếp tục hành trình cùng cộng đồng sinh viên STU.</p>
        <p className="mt-8 flex items-start gap-3 border-t border-surface/40 pt-6 text-sm leading-6"><MapPin aria-hidden="true" className="mt-1 h-5 w-5 shrink-0" />Hẹn gặp tại trường, kiểm tra đồ dùng và xác nhận bàn giao cùng nhau.</p>
      </div>
      <p className="text-sm">Đại học Công nghệ Sài Gòn · 180 Cao Lỗ</p>
    </aside>
    <div className="flex min-w-0 flex-col px-4 py-6 sm:px-8 lg:px-12">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <Link to="/" className="inline-flex min-h-11 items-center gap-2 rounded-control text-sm font-medium text-primary"><ArrowLeft aria-hidden="true" className="h-4 w-4" />Về trang chủ</Link>
        <div className="lg:hidden"><Brand /></div>
      </header>
      <main id="main-content" tabIndex={-1} className="mx-auto my-auto w-full max-w-md py-8">{children || <Outlet />}</main>
      <footer className="py-4 text-center text-xs leading-6 text-muted">STU Marketplace · Cộng đồng trao đổi đồ dùng sinh viên</footer>
    </div>
  </div>;
}
