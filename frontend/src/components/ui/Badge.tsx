import type { HTMLAttributes } from 'react';
import { CheckCircle2, Clock, XCircle, Shield, ShieldAlert, GraduationCap } from 'lucide-react';
import { cn } from '@/lib/utils';
const variants = { default: 'bg-disabled text-ink', primary: 'bg-info-bg text-info', success: 'bg-success-bg text-success', warning: 'bg-warning-bg text-warning', danger: 'bg-danger-bg text-danger', outline: 'border-control bg-transparent text-muted' };
const sizes = { sm: 'px-2 py-0.5 text-xs', md: 'px-2.5 py-1 text-xs', lg: 'px-3 py-1.5 text-sm' };
export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> { variant?: keyof typeof variants; size?: keyof typeof sizes }
export function Badge({ className, variant = 'default', size = 'md', ...props }: BadgeProps) { return <span {...props} className={cn('inline-flex max-w-full items-center gap-1.5 rounded-full border border-transparent font-medium', variants[variant], sizes[size], className)} />; }
export function VerificationBadge({ status, className }: { status?: string | null; className?: string }) {
  const verified = status === 'VERIFIED' || status === 'APPROVED';
  const rejected = status === 'REJECTED';
  const Icon = verified ? CheckCircle2 : rejected ? XCircle : Clock;
  return <Badge className={className} variant={verified ? 'success' : rejected ? 'danger' : status === 'PENDING' ? 'warning' : 'default'}>
    <Icon aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
    {verified ? 'Đã xác thực STU' : rejected ? 'Bị từ chối' : status === 'PENDING' ? 'Chờ xét duyệt' : 'Chưa xác thực'}
  </Badge>;
}
export function RoleBadge({ role, className }: { role?: string | null; className?: string }) {
  const cleanRole = (role || '').replace('ROLE_', '');
  const Icon = cleanRole === 'ADMIN' ? ShieldAlert : cleanRole === 'MODERATOR' ? Shield : GraduationCap;
  return <Badge className={className} variant="primary"><Icon aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />{cleanRole === 'ADMIN' ? 'Quản trị viên' : cleanRole === 'MODERATOR' ? 'Kiểm duyệt viên' : cleanRole === 'STUDENT' ? 'Sinh viên STU' : cleanRole || 'Thành viên'}</Badge>;
}
