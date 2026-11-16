import type { ReactNode } from 'react';
import { LayoutDashboard, Users, Layers, CreditCard, BarChart3, FileText } from 'lucide-react';
import { StaffLayout, type StaffNavItem } from './StaffLayout';
const items: StaffNavItem[] = [
  { title: 'Tổng quan hệ thống', path: '/admin', icon: LayoutDashboard, exact: true },
  { title: 'Quản lý người dùng', path: '/admin/users', icon: Users },
  { title: 'Danh mục đồ dùng', path: '/admin/categories', icon: Layers },
  { title: 'Gói phí đăng tin', path: '/admin/billing', icon: CreditCard },
  { title: 'Thống kê và báo cáo', path: '/admin/analytics', icon: BarChart3 },
  { title: 'Nhật ký hệ thống', path: '/admin/logs', icon: FileText },
];
export function AdminLayout({ children }: { children?: ReactNode }) { return <StaffLayout role="ADMIN" items={items}>{children}</StaffLayout>; }
