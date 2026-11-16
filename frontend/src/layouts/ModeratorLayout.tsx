import type { ReactNode } from 'react';
import { LayoutDashboard, GraduationCap, FileCheck, AlertTriangle, Filter, History } from 'lucide-react';
import { StaffLayout, type StaffNavItem } from './StaffLayout';
const items: StaffNavItem[] = [
  { title: 'Tổng quan kiểm duyệt', path: '/moderator', icon: LayoutDashboard, exact: true },
  { title: 'Xác minh sinh viên', path: '/moderator/verifications', icon: GraduationCap },
  { title: 'Kiểm duyệt tin đăng', path: '/moderator/listings', icon: FileCheck },
  { title: 'Báo cáo vi phạm', path: '/moderator/reports', icon: AlertTriangle },
  { title: 'Từ khóa cấm', path: '/moderator/keywords', icon: Filter },
  { title: 'Lịch sử kiểm duyệt', path: '/moderator/logs', icon: History },
];
export function ModeratorLayout({ children }: { children?: ReactNode }) { return <StaffLayout role="MODERATOR" items={items}>{children}</StaffLayout>; }
