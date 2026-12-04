import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  Ban,
  Bell,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  FileText,
  FolderTree,
  GraduationCap,
  Heart,
  HelpCircle,
  History,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  MessageCircle,
  Newspaper,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Store,
  Tag,
  TrendingUp,
  UserCheck,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { money, type Envelope } from '@/shared/api';
import { clearSession, protectedApi, sessionGeneration } from '@/features/session/client';
import { useSession } from '@/features/session/Session';
import { ShiftRosterView } from '../shifts';
import './admin.css';

type ListingRow = {
  id: number;
  sellerId: number;
  title: string;
  price: number | string;
  status: string;
  createdAt: string | null;
  category?: { name: string } | null;
};

type SellerProfileDetail = {
  id: number;
  email?: string | null;
  studentCode?: string | null;
  fullName?: string | null;
  phone?: string | null;
  avatarUrl?: string | null;
  faculty?: string | null;
  department?: string | null;
  verificationStatus?: string | null;
  accountStatus?: string | null;
  verifiedAt?: string | null;
  createdAt?: string | null;
  roles?: string[] | null;
};

type InvoiceRow = {
  id: number;
  invoiceCode?: string | null;
  userId?: number | null;
  listingId?: number | null;
  packageName?: string | null;
  amount?: number | string | null;
  status?: string | null;
  createdAt?: string | null;
  paidAt?: string | null;
};

type AuditLogRow = {
  id: number;
  moderatorId: number;
  actionType: string;
  targetType: string;
  targetId: number;
  reason?: string | null;
  createdAt: string | null;
};

type AccountAuditLogRow = {
  id: number;
  actorId?: number | null;
  actorEmail?: string | null;
  actorRole?: string | null;
  targetUserId?: number | null;
  targetEmail?: string | null;
  targetRole?: string | null;
  actionType: string;
  details?: string | null;
  ipAddress?: string | null;
  createdAt: string | null;
};

type StaffMemberRow = {
  id: number;
  email: string;
  studentCode?: string | null;
  fullName: string;
  phone?: string | null;
  avatarUrl?: string | null;
  citizenId?: string | null;
  birthDate?: string | null;
  permanentAddress?: string | null;
  roles: string[];
  accountStatus: string;
  verificationStatus: string;
  createdAt?: string | null;
};

type UserAccountRow = StaffMemberRow;

type CategoryRow = {
  id: number;
  parentId?: number | null;
  name: string;
  slug: string;
  isActive: boolean;
  createdAt?: string | null;
};

type FeePackageRow = {
  id: number;
  packageCode?: string | null;
  name: string;
  description?: string | null;
  price: number;
  durationDays: number;
  priority?: number | null;
  isActive: boolean;
};

type PageData<T> = {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  last: boolean;
};

type AdminSection =
  | 'overview'
  | 'users'
  | 'orders'
  | 'sales'
  | 'roster'
  | 'audit-logs'
  | 'categories';

const navItems = [
  { key: 'overview', label: 'Tổng quan', icon: LayoutDashboard },
  { key: 'users', label: 'Người dùng & SV', icon: Users },
  { key: 'categories', label: 'Quản lý danh mục', icon: FolderTree },
  { key: 'roster', label: 'Lịch trực & Điểm danh', icon: Calendar },
  { key: 'audit-logs', label: 'Nhật ký kiểm duyệt', icon: History },
  { key: 'orders', label: 'Đơn & thanh toán', icon: ShoppingBag },
  { key: 'sales', label: 'Bán hàng & KPI', icon: TrendingUp },
] as const;

const statusText: Record<string, string> = {
  PUBLISHED: 'Đã duyệt',
  PENDING_REVIEW: 'Chờ duyệt',
  REJECTED: 'Bị từ chối',
  HIDDEN: 'Đã ẩn',
  SOLD: 'Đã bán',
  DRAFT: 'Bản nháp',
  REMOVED: 'Đã xoá',
  PENDING: 'Chờ xử lý',
  APPROVED: 'Đã duyệt',
  RESOLVED: 'Đã giải quyết',
  DISMISSED: 'Đã bác bỏ',
};

const invoiceStatusText: Record<string, string> = {
  PAID: 'Đã thanh toán',
  PENDING: 'Chờ thanh toán',
  UNPAID: 'Chưa thanh toán',
  CANCELLED: 'Đã hủy',
  FAILED: 'Thất bại',
};

const isAdminRole = (roles: unknown) =>
  Array.isArray(roles) && roles.some((role) => role === 'ADMIN' || role === 'ROLE_ADMIN');

const formatRelativeTime = (value: string | null) => {
  if (!value) return 'Vừa xong';
  const time = new Date(value).getTime();
  if (Number.isNaN(time)) return 'Vừa xong';
  const diffMinutes = (Date.now() - time) / 60000;
  if (diffMinutes < 1) return 'Vừa xong';
  if (diffMinutes < 60) return `${Math.max(1, Math.round(diffMinutes))} phút trước`;
  const diffHours = diffMinutes / 60;
  if (diffHours < 24) return `${Math.max(1, Math.round(diffHours))} giờ trước`;
  const diffDays = diffHours / 24;
  return `${Math.max(1, Math.round(diffDays))} ngày trước`;
};

const slugifyCategory = (str: string): string => {
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
};

const formatFullDate = (value: string | null | undefined) => {
  if (!value) return 'Chưa có thông tin';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Chưa có thông tin';
  return date.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

function StatusPill({ status }: { status: string }) {
  const normalized = statusText[status] ?? invoiceStatusText[status] ?? status;
  const tone =
    normalized === 'Đã duyệt' || normalized === 'Đã thanh toán' || normalized === 'Đã giải quyết'
      ? 'success'
      : normalized === 'Chờ duyệt' || normalized === 'Chờ xử lý' || normalized === 'Chờ thanh toán' || normalized === 'Chưa thanh toán'
        ? 'warning'
        : 'danger';
  return <span className={`status-pill ${tone}`}>{normalized}</span>;
}

export function AdminDashboardPage() {
  const session = useSession();
  const [published, setPublished] = useState<PageData<ListingRow>>({ content: [], page: 0, size: 8, totalElements: 0, totalPages: 0, last: true });
  const [invoices, setInvoices] = useState<PageData<InvoiceRow>>({ content: [], page: 0, size: 8, totalElements: 0, totalPages: 0, last: true });
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);

  // Listing Detail Modal (read-only inspection from Invoices / Audit Logs)
  const [selectedListing, setSelectedListing] = useState<ListingRow | null>(null);

  // Seller Profile Modal
  const [sellerProfile, setSellerProfile] = useState<SellerProfileDetail | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);

  const [activeSection, setActiveSection] = useState<AdminSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Header Tools State (Admin Profile Menu, Notifications, Quick Search)
  const [adminMenuOpen, setAdminMenuOpen] = useState(false);
  const [notifMenuOpen, setNotifMenuOpen] = useState(false);
  const [headerSearchQuery, setHeaderSearchQuery] = useState('');
  const adminMenuRef = useRef<HTMLDivElement>(null);
  const notifMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!adminMenuOpen && !notifMenuOpen) return;
    const handleOutside = (e: PointerEvent) => {
      if (adminMenuRef.current && !adminMenuRef.current.contains(e.target as Node)) {
        setAdminMenuOpen(false);
      }
      if (notifMenuRef.current && !notifMenuRef.current.contains(e.target as Node)) {
        setNotifMenuOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAdminMenuOpen(false);
        setNotifMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('pointerdown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [adminMenuOpen, notifMenuOpen]);

  const handleLogout = async () => {
    setAdminMenuOpen(false);
    const origin = sessionGeneration();
    try {
      await protectedApi.post('/api/v1/auth/logout');
    } catch {
      // Ignore network errors
    } finally {
      clearSession(origin);
      window.location.href = '/login';
    }
  };

  const adminInitials = useMemo(() => {
    const name = session.user?.fullName?.trim();
    if (!name) return 'AD';
    const parts = name.split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }, [session.user?.fullName]);

  // Audit Logs State
  const [auditLogs, setAuditLogs] = useState<AuditLogRow[]>([]);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditModeratorFilter, setAuditModeratorFilter] = useState('');
  const [auditSearchQuery, setAuditSearchQuery] = useState('');
  const [accountAuditLogs, setAccountAuditLogs] = useState<AccountAuditLogRow[]>([]);
  const [accountAuditLoading, setAccountAuditLoading] = useState(false);
  const [auditSubTab, setAuditSubTab] = useState<'approved_listings' | 'moderation' | 'accounts'>('approved_listings');
  const [approvedListings, setApprovedListings] = useState<ListingRow[]>([]);
  const [approvedLoading, setApprovedLoading] = useState(false);

  // Đơn & thanh toán (Billing & Orders State)
  const [billingSubTab, setBillingSubTab] = useState<'INVOICES' | 'PACKAGES' | 'PAYMENT_POLICY'>('INVOICES');
  const [invoiceStatusFilter, setInvoiceStatusFilter] = useState<'ALL' | 'PENDING' | 'PAID' | 'CANCELLED'>('ALL');
  const [invoiceSearchQuery, setInvoiceSearchQuery] = useState('');
  const [pkgModalOpen, setPkgModalOpen] = useState(false);
  const [editingPkg, setEditingPkg] = useState<FeePackageRow | null>(null);
  const [pkgCode, setPkgCode] = useState('');
  const [pkgName, setPkgName] = useState('');
  const [pkgDescription, setPkgDescription] = useState('');
  const [pkgPrice, setPkgPrice] = useState<number | ''>('');
  const [pkgDurationDays, setPkgDurationDays] = useState<number | ''>(7);
  const [pkgPriority, setPkgPriority] = useState<number | ''>(1);
  const [pkgIsActive, setPkgIsActive] = useState(true);
  const [pkgSubmitting, setPkgSubmitting] = useState(false);
  const [pkgError, setPkgError] = useState<string | null>(null);

  // Users & Staff Management State
  const [userTab, setUserTab] = useState<'USERS' | 'STAFF'>('USERS');
  const [userAccounts, setUserAccounts] = useState<UserAccountRow[]>([]);
  const [userAccountsLoading, setUserAccountsLoading] = useState(false);
  const [userStatusFilter, setUserStatusFilter] = useState<'ALL' | 'ACTIVE' | 'LOCKED'>('ALL');
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [userTogglingId, setUserTogglingId] = useState<number | null>(null);
  const [deactivateTarget, setDeactivateTarget] = useState<UserAccountRow | StaffMemberRow | null>(null);
  const [deactivateReason, setDeactivateReason] = useState('Vi phạm quy định cộng đồng STU Marketplace');

  const [staffList, setStaffList] = useState<StaffMemberRow[]>([]);
  const [staffLoading, setStaffLoading] = useState(false);
  const [modModalOpen, setModModalOpen] = useState(false);
  const [modFullName, setModFullName] = useState('');
  const [modEmail, setModEmail] = useState('');
  const [modPassword, setModPassword] = useState('');
  const [modPhone, setModPhone] = useState('');
  const [modCitizenId, setModCitizenId] = useState('');
  const [modBirthDate, setModBirthDate] = useState('');
  const [modPermanentAddress, setModPermanentAddress] = useState('');
  const [modSubmitting, setModSubmitting] = useState(false);
  const [modFormError, setModFormError] = useState<string | null>(null);

  // Categories State
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [categoryLoading, setCategoryLoading] = useState(false);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<CategoryRow | null>(null);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategorySlug, setNewCategorySlug] = useState('');
  const [newCategoryParentId, setNewCategoryParentId] = useState<number | null>(null);
  const [newCategoryIsActive, setNewCategoryIsActive] = useState(true);
  const [categorySubmitting, setCategorySubmitting] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  const [categorySearchQuery, setCategorySearchQuery] = useState('');
  const [categoryTogglingId, setCategoryTogglingId] = useState<number | null>(null);

  // Fee Packages State
  const [feePackages, setFeePackages] = useState<FeePackageRow[]>([]);
  const [feePackagesLoading, setFeePackagesLoading] = useState(false);

  const urgentCount = useMemo(() => {
    return (invoices.content ?? []).filter((inv) => (inv.status ?? '').toUpperCase() === 'PENDING').length;
  }, [invoices.content]);

  useEffect(() => {
    const hasAnyModal =
      profileOpen ||
      selectedListing !== null ||
      categoryModalOpen ||
      modModalOpen ||
      pkgModalOpen ||
      mobileMenuOpen;

    if (!hasAnyModal) return;

    const handleModalEscape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (profileOpen) {
        setProfileOpen(false);
      } else if (selectedListing) {
        setSelectedListing(null);
      } else if (categoryModalOpen) {
        setCategoryModalOpen(false);
      } else if (modModalOpen) {
        setModModalOpen(false);
      } else if (pkgModalOpen) {
        setPkgModalOpen(false);
      } else if (mobileMenuOpen) {
        setMobileMenuOpen(false);
      }
    };

    document.addEventListener('keydown', handleModalEscape);
    return () => {
      document.removeEventListener('keydown', handleModalEscape);
    };
  }, [
    profileOpen,
    selectedListing,
    categoryModalOpen,
    modModalOpen,
    pkgModalOpen,
    mobileMenuOpen,
  ]);

  const isAdmin = session.status === 'authenticated' && isAdminRole(session.user?.roles);

  const fetchStaffData = async () => {
    if (!isAdmin) {
      setPublished({ content: [], page: 0, size: 8, totalElements: 0, totalPages: 0, last: true });
      setInvoices({ content: [], page: 0, size: 8, totalElements: 0, totalPages: 0, last: true });
      setUserAccounts([]);
      setFeePackages([]);
      setCategories([]);
      return;
    }

    setLoading(true);

    try {
      const [publishedResult, invoicesResult, usersResult, packagesResult, categoriesResult] = await Promise.allSettled([
        protectedApi.get<Envelope<PageData<ListingRow>>>('/api/v1/listings', {
          params: { status: 'PUBLISHED', page: 0, size: 8, sortBy: 'createdAt', sortDir: 'DESC' },
        }),
        protectedApi.get<Envelope<PageData<InvoiceRow>>>('/api/v1/invoices', {
          params: { page: 0, size: 8, sort: 'createdAt,desc' },
        }),
        protectedApi.get<Envelope<PageData<UserAccountRow> | UserAccountRow[]>>('/api/v1/users/admin/users'),
        protectedApi.get<Envelope<PageData<FeePackageRow> | FeePackageRow[]>>('/api/v1/billing/packages/all', {
          params: { page: 0, size: 20 },
        }),
        protectedApi.get<Envelope<CategoryRow[]>>('/api/v1/categories', {
          params: { includeInactive: true },
        }),
      ]);

      if (publishedResult.status === 'fulfilled') {
        setPublished(publishedResult.value.data?.data ?? { content: [], page: 0, size: 8, totalElements: 0, totalPages: 0, last: true });
      } else {
        setPublished({ content: [], page: 0, size: 8, totalElements: 0, totalPages: 0, last: true });
      }

      if (invoicesResult.status === 'fulfilled') {
        setInvoices(invoicesResult.value.data?.data ?? { content: [], page: 0, size: 8, totalElements: 0, totalPages: 0, last: true });
      } else {
        setInvoices({ content: [], page: 0, size: 8, totalElements: 0, totalPages: 0, last: true });
      }

      if (usersResult.status === 'fulfilled') {
        const rawUsers = usersResult.value.data?.data;
        if (Array.isArray(rawUsers)) {
          setUserAccounts(rawUsers);
        } else if (Array.isArray((rawUsers as any)?.content)) {
          setUserAccounts((rawUsers as any).content);
        } else {
          setUserAccounts([]);
        }
      }

      if (packagesResult.status === 'fulfilled') {
        const rawPkgs = packagesResult.value.data?.data;
        if (Array.isArray(rawPkgs)) {
          setFeePackages(rawPkgs);
        } else if (Array.isArray((rawPkgs as any)?.content)) {
          setFeePackages((rawPkgs as any).content);
        }
      }

      if (categoriesResult.status === 'fulfilled') {
        const rawCats = categoriesResult.value.data?.data;
        setCategories(Array.isArray(rawCats) ? rawCats : []);
      }
    } catch {
      setPublished({ content: [], page: 0, size: 8, totalElements: 0, totalPages: 0, last: true });
      setInvoices({ content: [], page: 0, size: 8, totalElements: 0, totalPages: 0, last: true });
    } finally {
      setLoading(false);
    }
  };

  const fetchAuditLogs = async (modId?: string) => {
    if (!isAdmin) return;
    setAuditLoading(true);
    try {
      const params: Record<string, string | number> = { page: 0, size: 50, sort: 'createdAt,desc' };
      if (modId && modId.trim()) {
        params.moderatorId = Number(modId.trim());
      }
      const res = await protectedApi.get<Envelope<PageData<AuditLogRow> | AuditLogRow[]>>('/api/v1/moderation/audit-logs', { params });
      const data = res.data?.data;
      if (Array.isArray(data)) {
        setAuditLogs(data);
      } else if (Array.isArray((data as any)?.content)) {
        setAuditLogs((data as any).content);
      } else {
        setAuditLogs([]);
      }
    } catch {
      setAuditLogs([]);
    } finally {
      setAuditLoading(false);
    }
  };

  const fetchApprovedListings = async () => {
    if (!isAdmin) return;
    setApprovedLoading(true);
    try {
      const res = await protectedApi.get<Envelope<PageData<ListingRow> | ListingRow[]>>('/api/v1/listings', {
        params: { status: 'PUBLISHED', page: 0, size: 50, sortBy: 'createdAt', sortDir: 'DESC' },
      });
      const data = res.data?.data;
      if (Array.isArray(data)) {
        setApprovedListings(data);
      } else if (Array.isArray((data as any)?.content)) {
        setApprovedListings((data as any).content);
      } else {
        setApprovedListings([]);
      }
    } catch {
      setApprovedListings([]);
    } finally {
      setApprovedLoading(false);
    }
  };

  const fetchAccountAuditLogs = async () => {
    if (!isAdmin) return;
    setAccountAuditLoading(true);
    try {
      const res = await protectedApi.get<Envelope<PageData<AccountAuditLogRow> | AccountAuditLogRow[]>>('/api/v1/users/admin/audit-logs');
      const rawData = res.data?.data;
      if (Array.isArray(rawData)) {
        setAccountAuditLogs(rawData);
      } else if (Array.isArray((rawData as any)?.content)) {
        setAccountAuditLogs((rawData as any).content);
      } else {
        setAccountAuditLogs([]);
      }
    } catch {
      setAccountAuditLogs([]);
    } finally {
      setAccountAuditLoading(false);
    }
  };

  const fetchStaffList = async () => {
    if (!isAdmin) return;
    setStaffLoading(true);
    try {
      const res = await protectedApi.get<Envelope<PageData<StaffMemberRow> | StaffMemberRow[]>>('/api/v1/users/admin/staff');
      const rawData = res.data?.data;
      if (Array.isArray(rawData)) {
        setStaffList(rawData);
      } else if (Array.isArray((rawData as any)?.content)) {
        setStaffList((rawData as any).content);
      } else {
        setStaffList([]);
      }
    } catch {
      setStaffList([]);
    } finally {
      setStaffLoading(false);
    }
  };

  const fetchUserAccounts = async () => {
    if (!isAdmin) return;
    setUserAccountsLoading(true);
    try {
      const res = await protectedApi.get<Envelope<PageData<UserAccountRow> | UserAccountRow[]>>('/api/v1/users/admin/users');
      const rawData = res.data?.data;
      if (Array.isArray(rawData)) {
        setUserAccounts(rawData);
      } else if (Array.isArray((rawData as any)?.content)) {
        setUserAccounts((rawData as any).content);
      } else {
        setUserAccounts([]);
      }
    } catch {
      setUserAccounts([]);
    } finally {
      setUserAccountsLoading(false);
    }
  };

  const handleToggleUserStatus = async (user: UserAccountRow | StaffMemberRow, reason?: string) => {
    if (userTogglingId === user.id) return;
    if (session.user?.id === user.id) {
      setNotice('Không thể tự khóa tài khoản quản trị của chính bạn.');
      return;
    }
    if (!isAdminRole(session.user?.roles) && isAdminRole(user.roles)) {
      setNotice('Bạn không có quyền thay đổi trạng thái tài khoản của Quản trị viên cấp cao.');
      return;
    }
    const isCurrentlyActive = (user.accountStatus ?? 'ACTIVE') === 'ACTIVE';
    const nextStatus = isCurrentlyActive ? 'LOCKED' : 'ACTIVE';
    setUserTogglingId(user.id);

    // Optimistic UI update in both userAccounts and staffList
    setUserAccounts((prev) =>
      prev.map((u) => (u.id === user.id ? { ...u, accountStatus: nextStatus } : u))
    );
    setStaffList((prev) =>
      prev.map((s) => (s.id === user.id ? { ...s, accountStatus: nextStatus } : s))
    );

    try {
      const params: Record<string, unknown> = { active: !isCurrentlyActive };
      if (!isCurrentlyActive && reason && reason.trim()) {
        params.reason = reason.trim();
      }
      await protectedApi.patch(`/api/v1/users/admin/${user.id}/status`, null, { params });
      setNotice(
        `Đã ${!isCurrentlyActive ? 'kích hoạt mở lại' : 'tắt hoạt động (khóa)'} tài khoản "${user.fullName}"${!isCurrentlyActive && reason?.trim() ? ` — Lý do: ${reason.trim()}` : ''}.`
      );
      setDeactivateTarget(null);
    } catch (err: any) {
      // Revert if error
      setUserAccounts((prev) =>
        prev.map((u) => (u.id === user.id ? { ...u, accountStatus: user.accountStatus } : u))
      );
      setStaffList((prev) =>
        prev.map((s) => (s.id === user.id ? { ...s, accountStatus: user.accountStatus } : s))
      );
      const errMsg = err?.response?.data?.message || err?.message || 'Không thể thay đổi trạng thái tài khoản.';
      setNotice(errMsg);
    } finally {
      setUserTogglingId(null);
    }
  };

  const handleCreateModerator = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modFullName.trim() || !modEmail.trim() || !modPassword.trim() || !modCitizenId.trim() || !modPermanentAddress.trim()) {
      setModFormError('Vui lòng điền đầy đủ các thông tin bắt buộc: Họ tên, Email, Mật khẩu, CCCD và Hộ khẩu thường trú.');
      return;
    }
    if (modPassword.length < 8) {
      setModFormError('Mật khẩu đăng nhập tối thiểu 8 ký tự.');
      return;
    }
    setModSubmitting(true);
    setModFormError(null);
    try {
      await protectedApi.post('/api/v1/users/admin/moderators', {
        fullName: modFullName.trim(),
        email: modEmail.trim(),
        password: modPassword,
        phone: modPhone.trim() || null,
        citizenId: modCitizenId.trim(),
        birthDate: modBirthDate.trim() || null,
        permanentAddress: modPermanentAddress.trim(),
      });
      setNotice('Tạo tài khoản Moderator thành công và đã ghi vào nhật ký tài khoản.');
      setModModalOpen(false);
      setModFullName('');
      setModEmail('');
      setModPassword('');
      setModPhone('');
      setModCitizenId('');
      setModBirthDate('');
      setModPermanentAddress('');
      void fetchStaffList();
      void fetchAccountAuditLogs();
    } catch (err: any) {
      setModFormError(err?.response?.data?.message || err?.message || 'Không thể tạo tài khoản Moderator');
    } finally {
      setModSubmitting(false);
    }
  };

  const fetchCategories = async () => {
    if (!isAdmin) return;
    setCategoryLoading(true);
    try {
      const res = await protectedApi.get<Envelope<CategoryRow[]>>('/api/v1/categories', {
        params: { includeInactive: true },
      });
      const data = res.data?.data;
      setCategories(Array.isArray(data) ? data : []);
    } catch {
      setCategories([]);
    } finally {
      setCategoryLoading(false);
    }
  };

  const fetchFeePackages = async () => {
    if (!isAdmin) return;
    setFeePackagesLoading(true);
    try {
      const res = await protectedApi.get<Envelope<PageData<FeePackageRow> | FeePackageRow[]>>('/api/v1/billing/packages/all', {
        params: { page: 0, size: 20 },
      });
      const data = res.data?.data;
      if (Array.isArray(data)) {
        setFeePackages(data);
      } else if (Array.isArray((data as any)?.content)) {
        setFeePackages((data as any).content);
      } else {
        const activeRes = await protectedApi.get<Envelope<FeePackageRow[]>>('/api/v1/billing/packages');
        setFeePackages(Array.isArray(activeRes.data?.data) ? activeRes.data.data : []);
      }
    } catch {
      setFeePackages([]);
    } finally {
      setFeePackagesLoading(false);
    }
  };

  const handleOpenCreatePkgModal = () => {
    setEditingPkg(null);
    setPkgCode('BOOST_7D');
    setPkgName('');
    setPkgDescription('');
    setPkgPrice('');
    setPkgDurationDays(7);
    setPkgPriority(1);
    setPkgIsActive(true);
    setPkgError(null);
    setPkgModalOpen(true);
  };

  const handleOpenEditPkgModal = (pkg: FeePackageRow) => {
    setEditingPkg(pkg);
    setPkgCode(pkg.packageCode || `BOOST_${pkg.durationDays}D`);
    setPkgName(pkg.name);
    setPkgDescription(pkg.description || '');
    setPkgPrice(pkg.price);
    setPkgDurationDays(pkg.durationDays);
    setPkgPriority(pkg.priority || 1);
    setPkgIsActive(pkg.isActive);
    setPkgError(null);
    setPkgModalOpen(true);
  };

  const handleSaveFeePackage = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedCode = pkgCode.trim().toUpperCase() ||
      (editingPkg?.packageCode ? editingPkg.packageCode : `BOOST_${Number(pkgDurationDays) || 7}D`);

    if (!trimmedCode) {
      setPkgError('Vui lòng nhập mã gói cước (ví dụ: BOOST_3D)');
      return;
    }
    if (trimmedCode.length > 50) {
      setPkgError('Mã gói cước không được vượt quá 50 ký tự');
      return;
    }
    if (!pkgName.trim()) {
      setPkgError('Vui lòng nhập tên gói dịch vụ');
      return;
    }
    if (pkgName.trim().length > 100) {
      setPkgError('Tên gói dịch vụ không được vượt quá 100 ký tự');
      return;
    }
    if (pkgDescription.trim().length > 255) {
      setPkgError('Mô tả gói không được vượt quá 255 ký tự');
      return;
    }
    if (pkgPrice === '' || Number(pkgPrice) < 0) {
      setPkgError('Vui lòng nhập mức giá hợp lệ (>= 0 VNĐ)');
      return;
    }
    if (!pkgDurationDays || Number(pkgDurationDays) < 1) {
      setPkgError('Thời hạn gói phải ít nhất 1 ngày');
      return;
    }

    setPkgSubmitting(true);
    setPkgError(null);
    try {
      const payload = {
        packageCode: trimmedCode,
        name: pkgName.trim(),
        description: pkgDescription.trim() || undefined,
        price: Number(pkgPrice),
        durationDays: Number(pkgDurationDays),
        isActive: Boolean(pkgIsActive),
      };

      if (editingPkg) {
        await protectedApi.put(`/api/v1/billing/packages/${editingPkg.id}`, payload);
        setNotice(`Đã cập nhật gói dịch vụ "${payload.name}" thành công.`);
      } else {
        await protectedApi.post('/api/v1/billing/packages', payload);
        setNotice(`Đã tạo gói dịch vụ "${payload.name}" thành công.`);
      }

      setPkgModalOpen(false);
      await fetchFeePackages();
    } catch (err: any) {
      const fieldErrors = err?.response?.data?.data;
      let errMsg = err?.response?.data?.message || err?.message || 'Không thể lưu gói dịch vụ.';
      if (fieldErrors && typeof fieldErrors === 'object') {
        const detail = Object.entries(fieldErrors)
          .map(([k, v]) => `${k}: ${v}`)
          .join(', ');
        if (detail) {
          errMsg = `${errMsg} (${detail})`;
        }
      }
      setPkgError(errMsg);
    } finally {
      setPkgSubmitting(false);
    }
  };

  useEffect(() => {
    void fetchStaffData();
  }, [isAdmin]);

  useEffect(() => {
    if (activeSection === 'audit-logs') {
      void fetchApprovedListings();
      void fetchAuditLogs(auditModeratorFilter);
      void fetchAccountAuditLogs();
    } else if (activeSection === 'users') {
      void fetchStaffList();
      void fetchUserAccounts();
    } else if (activeSection === 'categories') {
      void fetchCategories();
    } else if (activeSection === 'orders') {
      void fetchFeePackages();
    }
  }, [activeSection, isAdmin]);

  const openListingDetailById = async (listingId: number) => {
    const existing = (published.content ?? []).find((row) => row.id === listingId)
      ?? (approvedListings ?? []).find((row) => row.id === listingId);

    if (existing) {
      setSelectedListing(existing);
      return;
    }

    try {
      const res = await protectedApi.get<Envelope<any>>(`/api/v1/listings/${listingId}`);
      if (res.data?.data) {
        const item = res.data.data;
        setSelectedListing({
          id: item.id,
          sellerId: item.sellerId,
          title: item.title,
          price: item.price,
          status: item.status,
          createdAt: item.createdAt,
          category: item.category ? { name: item.category.name || item.category } : null,
        });
      }
    } catch {
      setNotice(`Không thể tải thông tin chi tiết tin #${listingId}`);
    }
  };

  const openSellerProfile = async (sellerId: number) => {
    setProfileLoading(true);
    setProfileOpen(true);
    try {
      const [userRes, publicRes] = await Promise.allSettled([
        protectedApi.get<Envelope<SellerProfileDetail>>(`/api/v1/users/${sellerId}`),
        protectedApi.get<Envelope<{ faculty?: string; department?: string; isStudentVerified?: boolean }>>(`/api/v1/users/${sellerId}/public`),
      ]);

      const userData = userRes.status === 'fulfilled' ? userRes.value.data?.data : null;
      const publicData = publicRes.status === 'fulfilled' ? publicRes.value.data?.data : null;

      if (userData) {
        setSellerProfile({
          ...userData,
          faculty: publicData?.faculty || (userData as any).faculty || 'Chưa cập nhật',
          department: publicData?.department || (userData as any).department || 'Chưa cập nhật',
        });
      } else {
        throw new Error('User not found');
      }
    } catch {
      setSellerProfile(null);
      setNotice('Không thể tải thông tin chi tiết người bán từ máy chủ.');
    } finally {
      setProfileLoading(false);
    }
  };

  const handleBackToListing = () => {
    setProfileOpen(false);
  };

  const handleCloseAll = () => {
    setProfileOpen(false);
    setSelectedListing(null);
  };

  const handleToggleCategoryStatus = async (cat: CategoryRow) => {
    if (categoryTogglingId === cat.id) return;
    const nextStatus = !cat.isActive;
    setCategoryTogglingId(cat.id);

    // Optimistic UI update
    setCategories((prev) =>
      prev.map((c) => (c.id === cat.id ? { ...c, isActive: nextStatus } : c))
    );

    try {
      await protectedApi.patch(`/api/v1/categories/${cat.id}/status`, null, {
        params: { active: nextStatus },
      });
      setNotice(`Đã ${nextStatus ? 'bật hiển thị' : 'tắt (ẩn)'} danh mục "${cat.name}".`);
    } catch {
      // Revert if error
      setCategories((prev) =>
        prev.map((c) => (c.id === cat.id ? { ...c, isActive: cat.isActive } : c))
      );
      setNotice(`Không thể thay đổi trạng thái danh mục "${cat.name}".`);
    } finally {
      setCategoryTogglingId(null);
    }
  };

  const handleOpenCreateCategoryModal = () => {
    setEditingCategory(null);
    setNewCategoryName('');
    setNewCategorySlug('');
    setNewCategoryParentId(null);
    setNewCategoryIsActive(true);
    setCategoryModalOpen(true);
  };

  const handleOpenEditCategoryModal = (cat: CategoryRow) => {
    setEditingCategory(cat);
    setNewCategoryName(cat.name);
    setNewCategorySlug(cat.slug);
    setNewCategoryParentId(cat.parentId ?? null);
    setNewCategoryIsActive(cat.isActive);
    setCategoryModalOpen(true);
  };

  const handleSaveCategorySubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!newCategoryName.trim()) {
      setNotice('Vui lòng nhập tên danh mục.');
      return;
    }
    const slug = newCategorySlug.trim() || slugifyCategory(newCategoryName);
    if (!slug) {
      setNotice('Vui lòng nhập slug hợp lệ.');
      return;
    }

    setCategorySubmitting(true);
    try {
      const payload = {
        name: newCategoryName.trim(),
        slug,
        parentId: newCategoryParentId || null,
        isActive: newCategoryIsActive,
      };

      if (editingCategory) {
        await protectedApi.put(`/api/v1/categories/${editingCategory.id}`, payload);
        setNotice(`Đã cập nhật danh mục "${payload.name}" thành công.`);
      } else {
        await protectedApi.post('/api/v1/categories', payload);
        setNotice(`Đã tạo danh mục sản phẩm mới "${payload.name}" thành công.`);
      }

      setCategoryModalOpen(false);
      await fetchCategories();
    } catch (err: any) {
      const errMsg = err?.response?.data?.message || err?.message || 'Không thể lưu danh mục (slug có thể đã tồn tại).';
      setNotice(errMsg);
    } finally {
      setCategorySubmitting(false);
    }
  };

  const filteredCategories = useMemo(() => {
    return categories.filter((c) => {
      if (categoryFilter === 'ACTIVE' && !c.isActive) return false;
      if (categoryFilter === 'INACTIVE' && c.isActive) return false;
      if (categorySearchQuery.trim()) {
        const query = categorySearchQuery.trim().toLowerCase();
        return (
          (c.name || '').toLowerCase().includes(query) ||
          (c.slug || '').toLowerCase().includes(query) ||
          String(c.id).includes(query)
        );
      }
      return true;
    });
  }, [categories, categoryFilter, categorySearchQuery]);

  const categoryStats = useMemo(() => {
    const total = categories.length;
    const active = categories.filter((c) => c.isActive).length;
    const inactive = total - active;
    return { total, active, inactive };
  }, [categories]);

  const filteredUserAccounts = useMemo(() => {
    const list = Array.isArray(userAccounts) ? userAccounts : [];
    return list.filter((u) => {
      if (userStatusFilter === 'ACTIVE' && (u.accountStatus ?? 'ACTIVE') !== 'ACTIVE') return false;
      if (userStatusFilter === 'LOCKED' && (u.accountStatus ?? 'ACTIVE') === 'ACTIVE') return false;
      if (userSearchQuery.trim()) {
        const query = userSearchQuery.trim().toLowerCase();
        return (
          (u.fullName || '').toLowerCase().includes(query) ||
          (u.email || '').toLowerCase().includes(query) ||
          String(u.studentCode || '').toLowerCase().includes(query) ||
          String(u.id).includes(query)
        );
      }
      return true;
    });
  }, [userAccounts, userStatusFilter, userSearchQuery]);

  const userStats = useMemo(() => {
    const list = Array.isArray(userAccounts) ? userAccounts : [];
    const total = list.length;
    const active = list.filter((u) => (u.accountStatus ?? 'ACTIVE') === 'ACTIVE').length;
    const locked = total - active;
    const students = list.filter((u) => !Array.isArray(u.roles) || !u.roles.some((r) => r === 'ADMIN' || r === 'MODERATOR' || r === 'ROLE_ADMIN' || r === 'ROLE_MODERATOR')).length;
    return { total, active, locked, students };
  }, [userAccounts]);

  const sellerStats = useMemo(() => {
    if (!sellerProfile) return { publishedCount: 0, pendingCount: 0, totalListings: 0 };
    const sid = sellerProfile.id;
    const pubCount = (published.content ?? []).filter((item) => item.sellerId === sid).length;
    return {
      publishedCount: pubCount,
      pendingCount: 0,
      totalListings: Math.max(pubCount, selectedListing?.sellerId === sid ? 1 : 0),
    };
  }, [sellerProfile, published.content, selectedListing]);

  const invoiceRows = useMemo(() => (invoices.content ?? []).map((item) => ({
    id: item.id,
    code: item.invoiceCode || `INV-${item.id}`,
    user: item.userId ? `User #${item.userId}` : 'Khách',
    packageName: item.packageName || 'Gói tin tiêu chuẩn',
    amount: money(Number(item.amount || 0)),
    status: item.status || 'PAID',
    createdAt: formatRelativeTime(item.createdAt ?? null),
  })), [invoices.content]);

  const paymentSummary = useMemo(() => {
    const content = invoices.content ?? [];
    const paidInvoices = content.filter((item) => (item.status ?? 'PAID').toUpperCase() === 'PAID');
    const totalRevenue = paidInvoices.reduce((sum, item) => sum + Number(item.amount || 0), 0);
    const paidCount = paidInvoices.length;
    const pendingCount = content.filter((item) => (item.status ?? '').toUpperCase() === 'PENDING').length;
    const avgAmount = paidInvoices.length ? Math.round(totalRevenue / paidInvoices.length) : 0;
    return { totalRevenue, paidCount, pendingCount, avgAmount };
  }, [invoices.content]);

  const stats = useMemo(() => {
    const totalUsers = userAccounts.length;
    const totalTransactions = invoices.totalElements || (invoices.content ?? []).length;
    const activePackagesCount = feePackages.filter((pkg) => pkg.isActive).length;

    return [
      { key: 'users', label: 'Tổng người dùng', value: totalUsers.toLocaleString('vi-VN'), change: `${userStats.active} hoạt động`, tone: 'blue' },
      { key: 'transactions', label: 'Giao dịch thanh toán', value: totalTransactions.toLocaleString('vi-VN'), change: `${paymentSummary.paidCount} đã thanh toán`, tone: 'green' },
      { key: 'revenue', label: 'Doanh thu nền tảng', value: money(paymentSummary.totalRevenue), change: `TB ${money(paymentSummary.avgAmount)}`, tone: 'accent' },
      { key: 'packages', label: 'Gói dịch vụ hoạt động', value: activePackagesCount.toLocaleString('vi-VN'), change: `${feePackages.length} tổng gói`, tone: 'orange' },
    ];
  }, [feePackages, invoices.content, invoices.totalElements, paymentSummary.avgAmount, paymentSummary.paidCount, paymentSummary.totalRevenue, userAccounts.length, userStats.active]);

  const handleStatCardClick = (key: string) => {
    if (key === 'users') {
      setActiveSection('users');
      return;
    }
    if (key === 'packages') {
      setBillingSubTab('PACKAGES');
      setActiveSection('orders');
      return;
    }
    setBillingSubTab('INVOICES');
    setActiveSection('orders');
  };

  const topSellers = useMemo(() => {
    const salesBySeller = new Map<number, { count: number; revenue: number; label: string }>();

    for (const item of published.content ?? []) {
      if (!item.sellerId) continue;
      if (!salesBySeller.has(item.sellerId)) {
        salesBySeller.set(item.sellerId, { count: 0, revenue: 0, label: `Người bán #${item.sellerId}` });
      }
      const record = salesBySeller.get(item.sellerId)!;
      record.count += 1;
      record.revenue += Number(item.price || 0);
    }

    return [...salesBySeller.values()]
      .map((seller) => ({
        name: seller.label,
        sales: `${seller.count} tin`,
        revenueValue: seller.revenue,
        revenue: money(seller.revenue),
      }))
      .sort((a, b) => b.revenueValue - a.revenueValue)
      .slice(0, 3);
  }, [published.content]);

  const systemStatus = useMemo(() => {
    const trackedItems =
      userAccounts.length +
      categories.length +
      (invoices.totalElements || (invoices.content ?? []).length) +
      feePackages.length;

    if (loading) {
      return { label: 'Đang đồng bộ', detail: 'Đang tải dữ liệu từ backend' };
    }

    if (trackedItems === 0) {
      return { label: 'Chưa có dữ liệu', detail: 'Backend hiện chưa trả về mục nào' };
    }

    return { label: 'Hoạt động', detail: `${trackedItems.toLocaleString('vi-VN')} mục hệ thống đang quản lý` };
  }, [categories.length, feePackages.length, invoices.content, invoices.totalElements, loading, userAccounts.length]);

  if (!isAdmin) {
    return (
      <section className="container account-panel" style={{ maxWidth: 720, paddingTop: 96 }}>
        <h1>Trang quản trị</h1>
        <p role="status">
          {session.status === 'authenticated'
            ? 'Truy cập bị từ chối. Bạn cần đăng nhập bằng tài khoản Admin để xem bảng điều khiển quản lý hệ thống.'
            : 'Bạn cần đăng nhập bằng tài khoản Admin để xem bảng điều khiển quản lý hệ thống.'}
        </p>
        <Link className="button primary" to="/login?redirect=%2Fadmin">Đăng nhập để tiếp tục</Link>
      </section>
    );
  }

  return (
    <div className="admin-page">
      <header className="admin-topbar">
        <div className="admin-brandWrap">
          <button
            type="button"
            className="icon-button admin-menu"
            aria-label="Mở menu"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
          >
            <Menu size={18} />
          </button>
          <div className="admin-brand">
            <span className="brand-mark small">S</span>
            <div>
              <strong>STU Marketplace</strong>
              <small>Admin</small>
            </div>
          </div>
        </div>

        <div className="admin-tools">
          <label className="admin-search">
            <Search size={16} />
            <input
              aria-label="Tìm kiếm"
              placeholder="Tìm kiếm nhanh..."
              value={headerSearchQuery}
              onChange={(e) => {
                const val = e.target.value;
                setHeaderSearchQuery(val);
                if (activeSection === 'users') {
                  setUserSearchQuery(val);
                } else if (activeSection === 'categories') {
                  setCategorySearchQuery(val);
                } else if (activeSection === 'orders') {
                  setInvoiceSearchQuery(val);
                } else if (activeSection === 'audit-logs') {
                  setAuditSearchQuery(val);
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && headerSearchQuery.trim()) {
                  if (activeSection === 'overview') {
                    setUserSearchQuery(headerSearchQuery.trim());
                    setActiveSection('users');
                  }
                }
              }}
            />
            {headerSearchQuery ? (
              <button
                type="button"
                onClick={() => {
                  setHeaderSearchQuery('');
                  setUserSearchQuery('');
                  setCategorySearchQuery('');
                  setInvoiceSearchQuery('');
                  setAuditSearchQuery('');
                }}
                style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: 'var(--adm-text-muted)' }}
                aria-label="Xóa tìm kiếm"
              >
                <X size={14} />
              </button>
            ) : null}
          </label>

          {/* Hộp thông báo */}
          <div className="admin-utility-wrapper" ref={notifMenuRef}>
            <button
              type="button"
              className="icon-button admin-utility"
              aria-label="Thông báo"
              aria-expanded={notifMenuOpen}
              onClick={() => {
                setNotifMenuOpen((v) => !v);
                setAdminMenuOpen(false);
              }}
            >
              <Bell size={18} />
              {urgentCount > 0 ? <span className="badge-dot">{urgentCount}</span> : null}
            </button>

            {notifMenuOpen && (
              <div className="admin-popover" style={{ width: 320 }}>
                <div className="admin-popover-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ fontWeight: 700, fontSize: 13, color: 'var(--adm-text-primary)' }}>
                    Thông báo hệ thống
                  </div>
                  <span style={{ fontSize: 11, background: 'rgba(30,64,175,0.08)', color: 'var(--adm-accent)', padding: '2px 6px', borderRadius: 4, fontWeight: 600 }}>
                    {urgentCount} chờ xử lý
                  </span>
                </div>

                <div style={{ maxHeight: 320, overflowY: 'auto' }}>
                  <button
                    type="button"
                    className="admin-notif-item"
                    onClick={() => {
                      setActiveSection('orders');
                      setBillingSubTab('INVOICES');
                      setInvoiceStatusFilter('PENDING');
                      setNotifMenuOpen(false);
                    }}
                  >
                    <div style={{ padding: 6, borderRadius: 6, background: '#fef3c7', color: '#b45309' }}>
                      <ShoppingBag size={16} />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--adm-text-primary)' }}>
                        {paymentSummary.pendingCount} hóa đơn chờ thanh toán
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--adm-text-muted)', marginTop: 2 }}>
                        Nhấn để kiểm tra giao dịch gói cước
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    className="admin-notif-item"
                    onClick={() => {
                      setActiveSection('roster');
                      setNotifMenuOpen(false);
                    }}
                  >
                    <div style={{ padding: 6, borderRadius: 6, background: '#eff6ff', color: '#1d4ed8' }}>
                      <Calendar size={16} />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--adm-text-primary)' }}>
                        Lịch trực & Điểm danh nhân sự
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--adm-text-muted)', marginTop: 2 }}>
                        Theo dõi phân công ca trực & đồng bộ Google Calendar
                      </div>
                    </div>
                  </button>
                </div>

                <div className="admin-popover-group" style={{ textAlign: 'center' }}>
                  <button
                    type="button"
                    className="admin-popover-item"
                    onClick={() => {
                      setActiveSection('overview');
                      setNotifMenuOpen(false);
                    }}
                    style={{ justifyContent: 'center', fontSize: 12, fontWeight: 600, color: 'var(--adm-accent)' }}
                  >
                    Xem toàn bộ trung tâm tổng quan →
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Avatar Quản trị viên & Menu xổ xuống */}
          <div className="admin-profile-wrapper" ref={adminMenuRef}>
            <button
              type="button"
              className="admin-profile"
              aria-label="Menu quản trị viên"
              aria-expanded={adminMenuOpen}
              onClick={() => {
                setAdminMenuOpen((v) => !v);
                setNotifMenuOpen(false);
              }}
            >
              <div className="avatar">{adminInitials}</div>
              <div>
                <strong>{session.user?.fullName || 'Admin'}</strong>
                <small>{isAdminRole(session.user?.roles) ? 'Quản trị viên STU' : 'Nhân sự STU'}</small>
              </div>
              <ChevronDown
                size={16}
                style={{
                  transition: 'transform var(--adm-duration-fast) var(--adm-ease)',
                  transform: adminMenuOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                }}
              />
            </button>

            {adminMenuOpen && (
              <div className="admin-popover">
                {/* Phần giới thiệu người dùng */}
                <div className="admin-popover-header">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                    <div
                      className="avatar"
                      style={{
                        width: 38,
                        height: 38,
                        fontSize: 14,
                        fontWeight: 700,
                        backgroundColor: '#dbeafe',
                        color: '#1e40af',
                        borderRadius: '50%',
                      }}
                    >
                      {adminInitials}
                    </div>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <strong style={{ fontSize: 14, color: 'var(--adm-text-primary)', display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {session.user?.fullName || 'Admin STU'}
                      </strong>
                      <span style={{ fontSize: 11, color: 'var(--adm-text-muted)', display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {(session.user as any)?.email || 'admin@stu.edu.vn'}
                      </span>
                    </div>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 600,
                        padding: '2px 6px',
                        borderRadius: 4,
                        background: isAdminRole(session.user?.roles) ? '#fef3c7' : '#eff6ff',
                        color: isAdminRole(session.user?.roles) ? '#b45309' : '#1d4ed8',
                      }}
                    >
                      {isAdminRole(session.user?.roles) ? 'Quản trị viên' : 'Nhân sự'}
                    </span>
                    <Link
                      to="/account"
                      onClick={() => setAdminMenuOpen(false)}
                      style={{ fontSize: 12, color: 'var(--adm-accent)', fontWeight: 600, textDecoration: 'none' }}
                    >
                      Xem tài khoản
                    </Link>
                  </div>
                </div>

                {/* Nhóm điều hướng thị trường (Thay vì Trang quản lý admin -> Về trang bán hàng) */}
                <div className="admin-popover-group">
                  <Link
                    to="/"
                    onClick={() => setAdminMenuOpen(false)}
                    className="admin-popover-item primary-link"
                    title="Trở về trang mua bán trao đổi STU Marketplace"
                  >
                    <Store size={16} />
                    <span>Về trang bán hàng STU</span>
                    <ArrowUpRight size={14} style={{ marginLeft: 'auto', opacity: 0.7 }} />
                  </Link>
                  <Link
                    to="/my-listings"
                    onClick={() => setAdminMenuOpen(false)}
                    className="admin-popover-item"
                  >
                    <Newspaper size={16} />
                    <span>Quản lý tin đăng</span>
                  </Link>
                  <Link
                    to="/favorites"
                    onClick={() => setAdminMenuOpen(false)}
                    className="admin-popover-item"
                  >
                    <Heart size={16} />
                    <span>Tin đã lưu</span>
                  </Link>
                  <Link
                    to="/chat"
                    onClick={() => setAdminMenuOpen(false)}
                    className="admin-popover-item"
                  >
                    <MessageCircle size={16} />
                    <span>Trò chuyện</span>
                  </Link>
                </div>

                {/* Nhóm cài đặt & quy định */}
                <div className="admin-popover-group">
                  <Link
                    to="/account/profile"
                    onClick={() => setAdminMenuOpen(false)}
                    className="admin-popover-item"
                  >
                    <Settings size={16} />
                    <span>Chỉnh sửa hồ sơ</span>
                  </Link>
                  <Link
                    to="/safety"
                    onClick={() => setAdminMenuOpen(false)}
                    className="admin-popover-item"
                  >
                    <ShieldCheck size={16} />
                    <span>Mua bán an toàn</span>
                  </Link>
                  <Link
                    to="/account"
                    onClick={() => setAdminMenuOpen(false)}
                    className="admin-popover-item"
                  >
                    <UserRound size={16} />
                    <span>Tài khoản của tôi</span>
                  </Link>
                </div>

                {/* Đăng xuất */}
                <div className="admin-popover-group">
                  <button
                    type="button"
                    onClick={() => void handleLogout()}
                    className="admin-popover-item danger"
                  >
                    <LogOut size={16} />
                    <span>Đăng xuất</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {mobileMenuOpen ? (
        <div className="mobile-sidebar-scrim" onClick={() => setMobileMenuOpen(false)} />
      ) : null}

      <div className="admin-shell">
        <aside className={`admin-sidebar ${mobileMenuOpen ? 'mobile-open' : ''}`}>
          <div className="sidebar-section">
            <p className="sidebar-label">Quản trị hệ thống</p>
            {navItems.map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                className={`sidebar-link ${activeSection === key ? 'active' : ''}`}
                onClick={() => {
                  setActiveSection(key);
                  setMobileMenuOpen(false);
                }}
              >
                <Icon size={17} />
                {label}
              </button>
            ))}
          </div>

          <div className="sidebar-panel">
            <p>Hệ thống</p>
            <strong>{systemStatus.label}</strong>
            <span>{systemStatus.detail}</span>
          </div>
        </aside>

        <main className="admin-content">
          {notice ? (
            <div
              className="notice-banner"
              role="status"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                marginBottom: 16,
              }}
            >
              <span>{notice}</span>
              <button
                type="button"
                onClick={() => setNotice(null)}
                style={{
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  color: 'inherit',
                  padding: 2,
                  display: 'inline-flex',
                }}
                aria-label="Đóng thông báo"
              >
                <X size={14} />
              </button>
            </div>
          ) : null}

          {activeSection === 'overview' ? (
            <>
              <section className="admin-hero">
                <div>
                  <span className="eyebrow">Tổng quan hệ thống</span>
                  <h1>Trang quản trị STU Marketplace</h1>
                </div>
                <button className="primary-button" onClick={() => void fetchStaffData()}>Đồng bộ dữ liệu</button>
              </section>

              <section className="stats-grid">
                {stats.map(({ key, label, value, change, tone }) => (
                  <button
                    key={key}
                    type="button"
                    className={`metric-card ${tone}`}
                    onClick={() => handleStatCardClick(key)}
                    style={{ textAlign: 'left', border: 'none', font: 'inherit', width: '100%', cursor: 'pointer' }}
                  >
                    <div className="metric-header">
                      <span>{label}</span>
                      <ArrowUpRight size={16} />
                    </div>
                    <strong>{value}</strong>
                    <div className="metric-meta">
                      <span className="change">{change}</span>
                      <span className="period">cập nhật thời gian thực</span>
                    </div>
                  </button>
                ))}
              </section>

              <section className="admin-grid">
                <article className="panel wide-panel">
                  <div className="panel-header">
                    <div>
                      <span className="eyebrow small-eyebrow">Tài chính</span>
                      <h2>Giao dịch & Hóa đơn gần đây</h2>
                    </div>
                    <button className="ghost-button" onClick={() => setActiveSection('orders')}>Xem toàn bộ hóa đơn</button>
                  </div>

                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Mã hóa đơn</th>
                          <th>Người thanh toán</th>
                          <th>Gói dịch vụ</th>
                          <th>Số tiền</th>
                          <th>Trạng thái</th>
                          <th>Thời gian</th>
                        </tr>
                      </thead>
                      <tbody>
                        {loading ? (
                          <tr>
                            <td colSpan={6} className="loading-row">Đang tải dữ liệu từ backend…</td>
                          </tr>
                        ) : invoiceRows.length ? invoiceRows.slice(0, 5).map((inv) => (
                          <tr key={inv.id}>
                            <td><strong>{inv.code}</strong></td>
                            <td>{inv.user}</td>
                            <td>{inv.packageName}</td>
                            <td className="price-cell">{inv.amount}</td>
                            <td>
                              <StatusPill status={inv.status} />
                            </td>
                            <td>{inv.createdAt}</td>
                          </tr>
                        )) : (
                          <tr>
                            <td colSpan={6} className="loading-row">Chưa có giao dịch hóa đơn nào.</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </article>

                <article className="panel">
                  <div className="panel-header">
                    <div>
                      <span className="eyebrow small-eyebrow">Xếp hạng</span>
                      <h2>Người bán hàng đầu</h2>
                    </div>
                    <span className="badge-pill">Thực tế</span>
                  </div>

                  <div className="user-list">
                    {topSellers.length ? topSellers.map((seller) => (
                      <div key={seller.name} className="user-row">
                        <div className="user-meta">
                          <div className="mini-avatar">{(seller.name || 'NB').slice(0, 2).toUpperCase()}</div>
                          <div>
                            <strong>{seller.name}</strong>
                            <span>{seller.sales} đã bán</span>
                          </div>
                        </div>
                        <span className="rating">{seller.revenue}</span>
                      </div>
                    )) : <p className="loading-row">Chưa có dữ liệu người bán.</p>}
                  </div>
                </article>
              </section>

              <section className="admin-grid bottom-grid">
                <article className="panel">
                  <div className="panel-header">
                    <div>
                      <span className="eyebrow small-eyebrow">Cấu trúc hệ thống</span>
                      <h2>Danh mục & Phân loại</h2>
                    </div>
                    <button className="ghost-button" onClick={() => setActiveSection('categories')}>Quản lý danh mục</button>
                  </div>

                  <div className="activity-list">
                    <div className="activity-item">
                      <div className="activity-dot" />
                      <div style={{ flex: 1 }}>
                        <p>Tổng số danh mục trên sàn</p>
                        <small>{categoryStats.total} danh mục ({categoryStats.active} đang bật · {categoryStats.inactive} đang ẩn)</small>
                      </div>
                    </div>
                    <div className="activity-item">
                      <div className="activity-dot" />
                      <div style={{ flex: 1 }}>
                        <p>Tin đăng đang hiển thị</p>
                        <small>{(published.totalElements ?? 0).toLocaleString('vi-VN')} tin trên toàn hệ thống</small>
                      </div>
                    </div>
                  </div>
                </article>

                <article className="panel">
                  <div className="panel-header">
                    <div>
                      <span className="eyebrow small-eyebrow">Gói dịch vụ</span>
                      <h2>Gói cước & Doanh thu</h2>
                    </div>
                    <button
                      className="ghost-button"
                      onClick={() => {
                        setBillingSubTab('PACKAGES');
                        setActiveSection('orders');
                      }}
                    >
                      Cấu hình gói
                    </button>
                  </div>

                  <div className="activity-list">
                    {feePackages.length ? feePackages.slice(0, 4).map((pkg) => (
                      <div key={pkg.id} className="activity-item">
                        <div className="activity-dot" />
                        <div style={{ flex: 1 }}>
                          <p>{pkg.name}</p>
                          <time>{money(pkg.price)} · {pkg.durationDays} ngày</time>
                        </div>
                        <span className={`status-pill ${pkg.isActive ? 'success' : 'danger'}`}>
                          {pkg.isActive ? 'Đang mở' : 'Tạm khóa'}
                        </span>
                      </div>
                    )) : <p className="loading-row">Chưa có gói dịch vụ nào.</p>}
                  </div>
                </article>
              </section>
            </>
          ) : activeSection === 'users' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 24, marginTop: 24 }}>
              <section className="panel">
                <div className="panel-header" style={{ alignItems: 'flex-start', flexWrap: 'wrap', gap: 16 }}>
                  <div>
                    <span className="eyebrow small-eyebrow">Thành viên & Quản trị tài khoản</span>
                    <h2>Quản lý Tài khoản Sinh viên STU</h2>
                    <p style={{ margin: '4px 0 0', fontSize: 13, color: '#64748b' }}>
                      Quản lý tài khoản sinh viên trên hệ thống, tắt hoạt động các tài khoản xác định có vi phạm và phân quyền kiểm duyệt viên STU.
                    </p>
                  </div>
                  <div className="inline-actions" style={{ gap: 10, flexWrap: 'wrap' }}>
                    {userTab === 'USERS' && (
                      <input
                        type="text"
                        placeholder="Tìm theo tên, email, MSSV..."
                        value={userSearchQuery}
                        onChange={(e) => setUserSearchQuery(e.target.value)}
                        style={{
                          padding: '6px 12px',
                          borderRadius: 8,
                          border: '1px solid #d1d5db',
                          fontSize: 13,
                          width: 220,
                          outline: 'none',
                        }}
                      />
                    )}
                    <button
                      className="ghost-button"
                      onClick={() => {
                        void fetchStaffList();
                        void fetchUserAccounts();
                        void fetchStaffData();
                      }}
                    >
                      Làm mới
                    </button>
                    {isAdminRole(session.user?.roles) && userTab === 'STAFF' && (
                      <button
                        className="primary-button"
                        onClick={() => {
                          setModFormError(null);
                          setModModalOpen(true);
                        }}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                      >
                        <Plus size={16} /> Tạo tài khoản Moderator
                      </button>
                    )}
                  </div>
                </div>

                {/* Sub-tabs điều hướng */}
                <div style={{ display: 'flex', gap: 8, borderBottom: '1px solid #e2e8f0', paddingBottom: 12, marginBottom: 20 }}>
                  <button
                    type="button"
                    className={`action-button ${userTab === 'USERS' ? 'success' : ''}`}
                    onClick={() => setUserTab('USERS')}
                    style={{ fontSize: 13, padding: '6px 14px', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 6 }}
                  >
                    <Users size={16} />
                    Người dùng & Sinh viên ({userAccounts.length})
                  </button>
                  <button
                    type="button"
                    className={`action-button ${userTab === 'STAFF' ? 'success' : ''}`}
                    onClick={() => setUserTab('STAFF')}
                    style={{ fontSize: 13, padding: '6px 14px', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 6 }}
                  >
                    <UserCheck size={16} />
                    Kiểm duyệt viên (Moderator) ({staffList.length})
                  </button>
                </div>

                {userTab === 'USERS' ? (
                  <>
                    {/* Thẻ thống kê (Metric Cards) */}
                    <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', marginBottom: 20 }}>
                      <article
                        className={`metric-card accent ${userStatusFilter === 'ALL' ? 'active-metric-card' : ''}`}
                        onClick={() => setUserStatusFilter('ALL')}
                        style={{ cursor: 'pointer', padding: 16 }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                          <span className="eyebrow small-eyebrow" style={{ margin: 0 }}>Tổng tài khoản</span>
                          <Users size={20} color="#2563eb" />
                        </div>
                        <div className="metric-value" style={{ fontSize: 24, fontWeight: 800 }}>{userStats.total}</div>
                        <div className="metric-label" style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>Toàn bộ tài khoản trên sàn</div>
                      </article>

                      <article
                        className={`metric-card success ${userStatusFilter === 'ACTIVE' ? 'active-metric-card' : ''}`}
                        onClick={() => setUserStatusFilter('ACTIVE')}
                        style={{ cursor: 'pointer', padding: 16 }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                          <span className="eyebrow small-eyebrow" style={{ margin: 0 }}>Đang hoạt động (ON)</span>
                          <CheckCircle2 size={20} color="#059669" />
                        </div>
                        <div className="metric-value" style={{ fontSize: 24, fontWeight: 800, color: '#059669' }}>{userStats.active}</div>
                        <div className="metric-label" style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>Được phép đăng nhập & giao dịch</div>
                      </article>

                      <article
                        className={`metric-card ${userStatusFilter === 'LOCKED' ? 'active-metric-card' : ''}`}
                        onClick={() => setUserStatusFilter('LOCKED')}
                        style={{ cursor: 'pointer', padding: 16 }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                          <span className="eyebrow small-eyebrow" style={{ margin: 0 }}>Đang bị khóa (OFF)</span>
                          <Ban size={20} color="#dc2626" />
                        </div>
                        <div className="metric-value" style={{ fontSize: 24, fontWeight: 800, color: '#dc2626' }}>{userStats.locked}</div>
                        <div className="metric-label" style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>Bị vô hiệu hóa đăng nhập & tin đăng</div>
                      </article>

                      <article
                        className="metric-card"
                        style={{ padding: 16 }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                          <span className="eyebrow small-eyebrow" style={{ margin: 0 }}>Tài khoản Sinh viên</span>
                          <GraduationCap size={20} color="#1e40af" />
                        </div>
                        <div className="metric-value" style={{ fontSize: 24, fontWeight: 800, color: '#1e40af' }}>{userStats.students}</div>
                        <div className="metric-label" style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>Sinh viên tham gia sàn STU</div>
                      </article>
                    </div>

                    {/* Bộ lọc trạng thái & bảng */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16, flexWrap: 'wrap', gap: 12 }}>
                      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                        <span style={{ fontSize: 13, fontWeight: 600, color: '#475569' }}>Lọc tài khoản:</span>
                        {(['ALL', 'ACTIVE', 'LOCKED'] as const).map((filter) => (
                          <button
                            key={filter}
                            type="button"
                            className={`action-button ${userStatusFilter === filter ? 'success' : ''}`}
                            onClick={() => setUserStatusFilter(filter)}
                            style={{ fontSize: 12, padding: '4px 10px' }}
                          >
                            {filter === 'ALL'
                              ? `Tất cả (${userStats.total})`
                              : filter === 'ACTIVE'
                              ? `Đang hoạt động (${userStats.active})`
                              : `Đang bị khóa (${userStats.locked})`}
                          </button>
                        ))}
                      </div>
                      <div style={{ fontSize: 13, color: '#64748b' }}>
                        Hiển thị <strong>{filteredUserAccounts.length}</strong> / {userAccounts.length} người dùng
                      </div>
                    </div>

                    <div className="table-wrap">
                      <table>
                        <thead>
                          <tr>
                            <th style={{ width: 60 }}>ID</th>
                            <th>Sinh viên & Tài khoản</th>
                            <th>Số điện thoại</th>
                            <th>Vai trò</th>
                            <th style={{ textAlign: 'center', width: 150 }}>Trạng thái On / Off</th>
                            <th>Ngày tham gia</th>
                            <th style={{ textAlign: 'right' }}>Thao tác</th>
                          </tr>
                        </thead>
                        <tbody>
                          {userAccountsLoading ? (
                            <tr><td colSpan={7} className="loading-row">Đang tải danh sách tài khoản sinh viên…</td></tr>
                          ) : filteredUserAccounts.length ? (
                            filteredUserAccounts.map((u) => {
                              const isActive = (u.accountStatus ?? 'ACTIVE') === 'ACTIVE';
                              const isSelf = session.user?.id === u.id;
                              const isToggling = userTogglingId === u.id;
                              return (
                                <tr key={u.id} style={{ opacity: isActive ? 1 : 0.7, backgroundColor: isActive ? 'transparent' : '#f8fafc' }}>
                                  <td><strong>#{u.id}</strong></td>
                                  <td>
                                    <div className="listing-cell">
                                      <div
                                        className="thumb"
                                        style={{
                                          borderRadius: '50%',
                                          backgroundColor: isActive ? '#dbeafe' : '#e2e8f0',
                                          color: isActive ? '#1d4ed8' : '#64748b',
                                          display: 'flex',
                                          alignItems: 'center',
                                          justifyContent: 'center',
                                          fontWeight: 700,
                                          fontSize: 14,
                                        }}
                                      >
                                        {(u.fullName || u.email || 'U').charAt(0).toUpperCase()}
                                      </div>
                                      <div>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                          <strong style={{ color: isActive ? '#0f172a' : '#64748b' }}>{u.fullName}</strong>
                                          {isSelf && (
                                            <span style={{ fontSize: 10, background: '#fef3c7', color: '#92400e', padding: '1px 5px', borderRadius: 4, fontWeight: 700 }}>
                                              Bạn
                                            </span>
                                          )}
                                        </div>
                                        <div style={{ fontSize: 12, color: '#64748b' }}>{u.email}</div>
                                        {u.studentCode && (
                                          <div style={{ fontSize: 11, color: '#1e40af', fontWeight: 600 }}>MSSV: {u.studentCode}</div>
                                        )}
                                      </div>
                                    </div>
                                  </td>
                                  <td>{u.phone || '—'}</td>
                                  <td>
                                    <span
                                      style={{
                                        fontSize: 12,
                                        fontWeight: 700,
                                        color: u.roles?.includes('ADMIN')
                                          ? '#b45309'
                                          : u.roles?.includes('MODERATOR')
                                          ? '#1d4ed8'
                                          : '#047857',
                                        background: u.roles?.includes('ADMIN')
                                          ? '#fef3c7'
                                          : u.roles?.includes('MODERATOR')
                                          ? '#eff6ff'
                                          : '#ecfdf5',
                                        padding: '2px 8px',
                                        borderRadius: 4,
                                      }}
                                    >
                                      {u.roles?.includes('ADMIN')
                                        ? 'Quản trị viên'
                                        : u.roles?.includes('MODERATOR')
                                        ? 'Kiểm duyệt viên'
                                        : 'Sinh viên / User'}
                                    </span>
                                  </td>
                                  <td style={{ textAlign: 'center' }}>
                                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                                      <button
                                        type="button"
                                        role="switch"
                                        aria-checked={isActive}
                                        aria-label={isActive ? `Khóa tài khoản ${u.fullName}` : `Mở khóa tài khoản ${u.fullName}`}
                                        disabled={isSelf || isToggling || (!isAdminRole(session.user?.roles) && isAdminRole(u.roles))}
                                        onClick={() => void handleToggleUserStatus(u)}
                                        title={
                                          isSelf
                                            ? 'Không thể tự khóa tài khoản quản trị của chính bạn'
                                            : !isAdminRole(session.user?.roles) && isAdminRole(u.roles)
                                            ? 'Bạn không có quyền khóa tài khoản của Quản trị viên cấp cao'
                                            : isActive
                                            ? 'Nhấn để TẮT (Khóa/Tạm dừng tài khoản này)'
                                            : 'Nhấn để BẬT (Mở khóa kích hoạt lại tài khoản này)'
                                        }
                                        style={{
                                          position: 'relative',
                                          display: 'inline-block',
                                          width: 44,
                                          height: 24,
                                          backgroundColor: isActive ? '#10b981' : '#cbd5e1',
                                          borderRadius: 12,
                                          transition: 'background-color 0.2s ease',
                                          cursor: isSelf || (!isAdminRole(session.user?.roles) && isAdminRole(u.roles)) ? 'not-allowed' : 'pointer',
                                          opacity: isSelf || (!isAdminRole(session.user?.roles) && isAdminRole(u.roles)) ? 0.5 : isToggling ? 0.6 : 1,
                                          border: 'none',
                                          padding: 0,
                                          outline: 'none',
                                        }}
                                      >
                                        <span
                                          style={{
                                            position: 'absolute',
                                            top: 2,
                                            left: isActive ? 22 : 2,
                                            width: 20,
                                            height: 20,
                                            backgroundColor: '#ffffff',
                                            borderRadius: '50%',
                                            boxShadow: '0 1px 3px rgba(0,0,0,0.2)',
                                            transition: 'left 0.2s ease',
                                          }}
                                        />
                                      </button>
                                      <span
                                        style={{
                                          fontSize: 12,
                                          fontWeight: 600,
                                          color: isActive ? '#059669' : '#dc2626',
                                          minWidth: 70,
                                          textAlign: 'left',
                                        }}
                                      >
                                        {isActive ? 'Hoạt động' : 'Đang khóa'}
                                      </span>
                                    </div>
                                  </td>
                                  <td>{u.createdAt ? formatFullDate(u.createdAt) : '—'}</td>
                                  <td style={{ textAlign: 'right' }}>
                                    <div className="inline-actions" style={{ justifyContent: 'flex-end', gap: 6 }}>
                                      {isActive && !isSelf && !(!isAdminRole(session.user?.roles) && isAdminRole(u.roles)) && (
                                        <button
                                          type="button"
                                          className="ghost-button"
                                          disabled={isToggling}
                                          onClick={() => {
                                            setDeactivateReason('Vi phạm quy định cộng đồng STU Marketplace');
                                            setDeactivateTarget(u);
                                          }}
                                          style={{ padding: '3px 8px', fontSize: 12, color: '#dc2626' }}
                                        >
                                          Tắt do vi phạm
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        className="ghost-button"
                                        onClick={() => void openSellerProfile(u.id)}
                                        style={{ padding: '3px 8px', fontSize: 12 }}
                                      >
                                        Hồ sơ
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })
                          ) : (
                            <tr><td colSpan={7} className="loading-row">Không tìm thấy tài khoản người dùng nào phù hợp.</td></tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </>
                ) : (
                  /* SUBTAB 2: KIỂM DUYỆT VIÊN (MODERATOR) */
                  <>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                      <div>
                        <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>Danh sách Kiểm duyệt viên & Quản trị viên</h3>
                        <p style={{ margin: '4px 0 0', fontSize: 13, color: '#64748b' }}>Đội ngũ nhân sự vận hành và kiểm duyệt hệ thống STU Marketplace.</p>
                      </div>
                      {isAdminRole(session.user?.roles) && (
                        <button
                          className="primary-button"
                          onClick={() => {
                            setModFormError(null);
                            setModModalOpen(true);
                          }}
                          style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                        >
                          <Plus size={16} /> Tạo tài khoản Moderator
                        </button>
                      )}
                    </div>

                    <div className="table-wrap">
                      <table>
                        <thead>
                          <tr>
                            <th>Họ tên & Email</th>
                            <th>Số CCCD</th>
                            <th>Ngày sinh</th>
                            <th>Hộ khẩu thường trú</th>
                            <th>Số điện thoại</th>
                            <th>Vai trò</th>
                            <th style={{ textAlign: 'center', width: 150 }}>Trạng thái On / Off</th>
                            <th>Ngày tạo</th>
                          </tr>
                        </thead>
                        <tbody>
                          {staffLoading ? (
                            <tr><td colSpan={8} className="loading-row">Đang tải danh sách Moderator…</td></tr>
                          ) : staffList.length ? (
                            staffList.map((st) => {
                              const isActive = (st.accountStatus ?? 'ACTIVE') === 'ACTIVE';
                              const isSelf = session.user?.id === st.id;
                              const isToggling = userTogglingId === st.id;
                              return (
                                <tr key={st.id} style={{ opacity: isActive ? 1 : 0.7, backgroundColor: isActive ? 'transparent' : '#f8fafc' }}>
                                  <td>
                                    <div className="listing-cell">
                                      <div
                                        className="thumb"
                                        style={{
                                          borderRadius: '50%',
                                          backgroundColor: '#eff6ff',
                                          color: '#1d4ed8',
                                          display: 'flex',
                                          alignItems: 'center',
                                          justifyContent: 'center',
                                          fontWeight: 700,
                                          fontSize: 14,
                                        }}
                                      >
                                        {(st.fullName || st.email || 'M').charAt(0).toUpperCase()}
                                      </div>
                                      <div>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                          <strong style={{ color: isActive ? '#0f172a' : '#64748b' }}>{st.fullName}</strong>
                                          {isSelf && (
                                            <span style={{ fontSize: 10, background: '#fef3c7', color: '#92400e', padding: '1px 5px', borderRadius: 4, fontWeight: 700 }}>
                                              Bạn
                                            </span>
                                          )}
                                        </div>
                                        <div style={{ fontSize: 12, color: '#64748b' }}>{st.email}</div>
                                      </div>
                                    </div>
                                  </td>
                                  <td><strong>{st.citizenId || '—'}</strong></td>
                                  <td>{st.birthDate || '—'}</td>
                                  <td style={{ maxWidth: 220, wordBreak: 'break-word', fontSize: 13 }}>{st.permanentAddress || '—'}</td>
                                  <td>{st.phone || '—'}</td>
                                  <td>
                                    <span style={{ fontSize: 12, fontWeight: 700, color: (st.roles ?? []).includes('ADMIN') ? '#b45309' : '#1d4ed8', background: (st.roles ?? []).includes('ADMIN') ? '#fef3c7' : '#eff6ff', padding: '2px 8px', borderRadius: 4 }}>
                                      {(st.roles ?? []).includes('ADMIN') ? 'Quản trị viên' : 'Kiểm duyệt viên'}
                                    </span>
                                  </td>
                                  <td style={{ textAlign: 'center' }}>
                                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                                      <button
                                        type="button"
                                        role="switch"
                                        aria-checked={isActive}
                                        aria-label={isActive ? `Khóa tài khoản ${st.fullName}` : `Mở khóa tài khoản ${st.fullName}`}
                                        disabled={isSelf || isToggling || (!isAdminRole(session.user?.roles) && isAdminRole(st.roles))}
                                        onClick={() => void handleToggleUserStatus(st)}
                                        title={
                                          isSelf
                                            ? 'Không thể tự khóa tài khoản quản trị của chính bạn'
                                            : !isAdminRole(session.user?.roles) && isAdminRole(st.roles)
                                            ? 'Bạn không có quyền khóa tài khoản của Quản trị viên cấp cao'
                                            : isActive
                                            ? 'Nhấn để TẮT (Khóa/Tạm dừng quyền hoạt động của Mod này)'
                                            : 'Nhấn để BẬT (Mở khóa kích hoạt lại tài khoản Mod này)'
                                        }
                                        style={{
                                          position: 'relative',
                                          display: 'inline-block',
                                          width: 44,
                                          height: 24,
                                          backgroundColor: isActive ? '#10b981' : '#cbd5e1',
                                          borderRadius: 12,
                                          transition: 'background-color 0.2s ease',
                                          cursor: isSelf || (!isAdminRole(session.user?.roles) && isAdminRole(st.roles)) ? 'not-allowed' : 'pointer',
                                          opacity: isSelf || (!isAdminRole(session.user?.roles) && isAdminRole(st.roles)) ? 0.5 : isToggling ? 0.6 : 1,
                                          border: 'none',
                                          padding: 0,
                                          outline: 'none',
                                        }}
                                      >
                                        <span
                                          style={{
                                            position: 'absolute',
                                            top: 2,
                                            left: isActive ? 22 : 2,
                                            width: 20,
                                            height: 20,
                                            backgroundColor: '#ffffff',
                                            borderRadius: '50%',
                                            boxShadow: '0 1px 3px rgba(0,0,0,0.2)',
                                            transition: 'left 0.2s ease',
                                          }}
                                        />
                                      </button>
                                      <span
                                        style={{
                                          fontSize: 12,
                                          fontWeight: 600,
                                          color: isActive ? '#059669' : '#dc2626',
                                          minWidth: 70,
                                          textAlign: 'left',
                                        }}
                                      >
                                        {isActive ? 'Hoạt động' : 'Đang khóa'}
                                      </span>
                                    </div>
                                  </td>
                                  <td>{st.createdAt ? formatFullDate(st.createdAt) : 'Mặc định'}</td>
                                </tr>
                              );
                            })
                          ) : (
                            <tr><td colSpan={8} className="loading-row">Chưa có tài khoản Moderator nào ngoài hệ thống gốc.</td></tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </section>
            </div>
          ) : activeSection === 'categories' ? (
            <section className="panel" style={{ marginTop: 24 }}>
              <div className="panel-header" style={{ alignItems: 'flex-start', flexWrap: 'wrap', gap: 16 }}>
                <div>
                  <span className="eyebrow small-eyebrow">Cấu trúc sản phẩm</span>
                  <h2>Quản lý danh mục sản phẩm STU</h2>
                  <p style={{ margin: '4px 0 0', fontSize: 13, color: '#64748b' }}>
                    Quản lý danh mục hiển thị trên chợ sinh viên STU. Bạn có thể thêm mới hoặc chỉ cần gạt công tắc on/off để ẩn hoặc hiện danh mục tức thì.
                  </p>
                </div>
                <div className="inline-actions" style={{ gap: 8 }}>
                  <button
                    className="primary-button"
                    onClick={handleOpenCreateCategoryModal}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                  >
                    <Plus size={16} /> Thêm danh mục mới
                  </button>
                  <button className="ghost-button" onClick={() => void fetchCategories()}>Làm mới</button>
                </div>
              </div>

              {/* Thẻ thống kê tổng quan danh mục */}
              <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', marginBottom: 20 }}>
                <article
                  className={`metric-card blue ${categoryFilter === 'ALL' ? 'active-metric-card' : ''}`}
                  onClick={() => setCategoryFilter('ALL')}
                  style={{ cursor: 'pointer', border: categoryFilter === 'ALL' ? '2px solid #2563eb' : '1px solid #e2e8f0', transition: 'border-color 0.14s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.14s cubic-bezier(0.16, 1, 0.3, 1)' }}
                >
                  <div className="metric-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontWeight: 600 }}>Tất cả danh mục</span>
                    <FolderTree size={16} color="#2563eb" />
                  </div>
                  <strong style={{ fontSize: 24, margin: '8px 0 4px', display: 'block' }}>{categoryStats.total}</strong>
                  <span style={{ fontSize: 12, color: '#64748b' }}>Cấu trúc ngành hàng STU</span>
                </article>

                <article
                  className={`metric-card green ${categoryFilter === 'ACTIVE' ? 'active-metric-card' : ''}`}
                  onClick={() => setCategoryFilter('ACTIVE')}
                  style={{ cursor: 'pointer', border: categoryFilter === 'ACTIVE' ? '2px solid #16a34a' : '1px solid #e2e8f0', transition: 'border-color 0.14s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.14s cubic-bezier(0.16, 1, 0.3, 1)' }}
                >
                  <div className="metric-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontWeight: 600 }}>Đang hiển thị (ON)</span>
                    <CheckCircle2 size={16} color="#16a34a" />
                  </div>
                  <strong style={{ fontSize: 24, margin: '8px 0 4px', display: 'block', color: '#16a34a' }}>{categoryStats.active}</strong>
                  <span style={{ fontSize: 12, color: '#64748b' }}>Sinh viên nhìn thấy trên chợ</span>
                </article>

                <article
                  className={`metric-card orange ${categoryFilter === 'INACTIVE' ? 'active-metric-card' : ''}`}
                  onClick={() => setCategoryFilter('INACTIVE')}
                  style={{ cursor: 'pointer', border: categoryFilter === 'INACTIVE' ? '2px solid #ea580c' : '1px solid #e2e8f0', transition: 'border-color 0.14s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.14s cubic-bezier(0.16, 1, 0.3, 1)' }}
                >
                  <div className="metric-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontWeight: 600 }}>Đang ẩn (OFF)</span>
                    <AlertTriangle size={16} color="#ea580c" />
                  </div>
                  <strong style={{ fontSize: 24, margin: '8px 0 4px', display: 'block', color: '#ea580c' }}>{categoryStats.inactive}</strong>
                  <span style={{ fontSize: 12, color: '#64748b' }}>Đã tắt, không hiển thị trên sàn</span>
                </article>
              </div>

              {/* Bộ lọc & Tìm kiếm */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
                <div className="admin-chip-group" style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    className={`action-button ${categoryFilter === 'ALL' ? 'success' : ''}`}
                    onClick={() => setCategoryFilter('ALL')}
                    style={{ fontSize: 13, padding: '5px 12px', borderRadius: 8 }}
                  >
                    Tất cả ({categoryStats.total})
                  </button>
                  <button
                    type="button"
                    className={`action-button ${categoryFilter === 'ACTIVE' ? 'success' : ''}`}
                    onClick={() => setCategoryFilter('ACTIVE')}
                    style={{ fontSize: 13, padding: '5px 12px', borderRadius: 8 }}
                  >
                    Đang hiển thị ({categoryStats.active})
                  </button>
                  <button
                    type="button"
                    className={`action-button ${categoryFilter === 'INACTIVE' ? 'success' : ''}`}
                    onClick={() => setCategoryFilter('INACTIVE')}
                    style={{ fontSize: 13, padding: '5px 12px', borderRadius: 8 }}
                  >
                    Đang ẩn ({categoryStats.inactive})
                  </button>
                </div>

                <div style={{ minWidth: 260, maxWidth: 360, width: '100%' }}>
                  <input
                    type="text"
                    placeholder="Tìm theo tên hoặc slug danh mục..."
                    value={categorySearchQuery}
                    onChange={(e) => setCategorySearchQuery(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '8px 12px',
                      borderRadius: 8,
                      border: '1px solid #d1d5db',
                      fontSize: 13,
                      outline: 'none',
                    }}
                  />
                </div>
              </div>

              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th style={{ width: 70 }}>ID</th>
                      <th>Tên danh mục</th>
                      <th>Slug định danh</th>
                      <th>Cấp danh mục</th>
                      <th style={{ width: 190, textAlign: 'center' }}>Hiển thị (On / Off)</th>
                      <th style={{ width: 140 }}>Thời gian tạo</th>
                      <th style={{ width: 110, textAlign: 'right' }}>Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {categoryLoading ? (
                      <tr><td colSpan={7} className="loading-row">Đang tải danh mục sản phẩm…</td></tr>
                    ) : filteredCategories.length ? (
                      filteredCategories.map((c) => (
                        <tr key={c.id}>
                          <td>#{c.id}</td>
                          <td><strong>{c.name}</strong></td>
                          <td><code>{c.slug}</code></td>
                          <td>
                            <span style={{ fontSize: 12, padding: '2px 8px', borderRadius: 4, background: c.parentId ? '#f3f4f6' : '#eff6ff', color: c.parentId ? '#4b5563' : '#1d4ed8', fontWeight: 600 }}>
                              {c.parentId ? `Danh mục con #${c.parentId}` : 'Danh mục gốc'}
                            </span>
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            {/* Công tắc gạt ON / OFF để hiển thị hoặc ẩn danh mục */}
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                              <button
                                type="button"
                                role="switch"
                                aria-checked={c.isActive}
                                aria-label={c.isActive ? `Ẩn danh mục ${c.name}` : `Hiện danh mục ${c.name}`}
                                disabled={categoryTogglingId === c.id}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void handleToggleCategoryStatus(c);
                                }}
                                title={c.isActive ? 'Gạt tắt để ẩn danh mục khỏi chợ' : 'Gạt bật để hiển thị danh mục trên chợ'}
                                style={{
                                  position: 'relative',
                                  display: 'inline-block',
                                  width: 44,
                                  height: 24,
                                  backgroundColor: c.isActive ? '#10b981' : '#cbd5e1',
                                  borderRadius: 12,
                                  border: 'none',
                                  padding: 0,
                                  transition: 'background-color 0.2s ease',
                                  cursor: categoryTogglingId === c.id ? 'not-allowed' : 'pointer',
                                  opacity: categoryTogglingId === c.id ? 0.6 : 1,
                                }}
                              >
                                <span
                                  style={{
                                    position: 'absolute',
                                    top: 2,
                                    left: c.isActive ? 22 : 2,
                                    width: 20,
                                    height: 20,
                                    backgroundColor: '#ffffff',
                                    borderRadius: '50%',
                                    boxShadow: '0 1px 3px rgba(0,0,0,0.2)',
                                    transition: 'left 0.2s ease',
                                  }}
                                />
                              </button>
                              <span
                                style={{
                                  fontSize: 12,
                                  fontWeight: 600,
                                  color: c.isActive ? '#059669' : '#64748b',
                                  minWidth: 64,
                                  textAlign: 'left',
                                }}
                              >
                                {c.isActive ? 'Hiển thị' : 'Đang ẩn'}
                              </span>
                            </div>
                          </td>
                          <td>{c.createdAt ? formatFullDate(c.createdAt) : '—'}</td>
                          <td style={{ textAlign: 'right' }}>
                            <button
                              type="button"
                              className="ghost-button"
                              onClick={() => handleOpenEditCategoryModal(c)}
                              style={{ padding: '4px 10px', fontSize: 12, color: '#1554c6', fontWeight: 600 }}
                            >
                              Chỉnh sửa
                            </button>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr><td colSpan={7} className="loading-row">Không tìm thấy danh mục sản phẩm nào phù hợp.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          ) : activeSection === 'audit-logs' ? (
            <section className="panel" style={{ marginTop: 24 }}>
              {/* Header đồng nhất */}
              <div className="panel-header" style={{ alignItems: 'flex-start', flexWrap: 'wrap', gap: 16 }}>
                <div>
                  <span className="eyebrow small-eyebrow">Dấu vết & Nhật ký hệ thống</span>
                  <h2>Nhật ký kiểm duyệt & Hoạt động</h2>
                  <p style={{ margin: '4px 0 0', fontSize: 13, color: '#64748b' }}>
                    Theo dõi lịch sử các tin đã được duyệt, nhật ký xử lý vi phạm của kiểm duyệt viên và thao tác quản trị tài khoản.
                  </p>
                </div>
                <div className="inline-actions" style={{ gap: 10, flexWrap: 'wrap' }}>
                  {auditSubTab === 'approved_listings' ? (
                    <>
                      <input
                        type="text"
                        placeholder="Tìm tiêu đề, mã tin, người bán..."
                        value={auditSearchQuery}
                        onChange={(e) => setAuditSearchQuery(e.target.value)}
                        style={{
                          padding: '6px 12px',
                          borderRadius: 8,
                          border: '1px solid #d1d5db',
                          fontSize: 13,
                          width: 220,
                          outline: 'none',
                        }}
                      />
                      <button className="ghost-button" onClick={() => void fetchApprovedListings()}>
                        Làm mới
                      </button>
                    </>
                  ) : auditSubTab === 'moderation' ? (
                    <>
                      <input
                        type="number"
                        placeholder="Lọc theo mã Mod..."
                        value={auditModeratorFilter}
                        onChange={(e) => {
                          setAuditModeratorFilter(e.target.value);
                          void fetchAuditLogs(e.target.value);
                        }}
                        style={{
                          padding: '6px 12px',
                          borderRadius: 8,
                          border: '1px solid #d1d5db',
                          fontSize: 13,
                          width: 170,
                          outline: 'none',
                        }}
                      />
                      <button className="ghost-button" onClick={() => void fetchAuditLogs(auditModeratorFilter)}>
                        Làm mới
                      </button>
                    </>
                  ) : (
                    <button className="ghost-button" onClick={() => void fetchAccountAuditLogs()}>
                      Làm mới
                    </button>
                  )}
                </div>
              </div>

              {/* Thống kê trực quan (Metric Cards đồng nhất) */}
              <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', marginBottom: 20 }}>
                <article
                  className={`metric-card green ${auditSubTab === 'approved_listings' ? 'active-metric-card' : ''}`}
                  onClick={() => {
                    setAuditSubTab('approved_listings');
                    void fetchApprovedListings();
                  }}
                  style={{ cursor: 'pointer', border: auditSubTab === 'approved_listings' ? '2px solid #16a34a' : '1px solid #e2e8f0', transition: 'border-color 0.14s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.14s cubic-bezier(0.16, 1, 0.3, 1)' }}
                >
                  <div className="metric-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
                      <CheckCircle2 size={16} color="#16a34a" /> Tin đã duyệt
                    </span>
                    <span style={{ fontSize: 11, padding: '2px 6px', borderRadius: 4, background: '#dcfce7', color: '#15803d', fontWeight: 600 }}>
                      Đang hiển thị
                    </span>
                  </div>
                  <strong style={{ fontSize: 26, color: '#15803d' }}>
                    {approvedListings.length.toLocaleString('vi-VN')}
                  </strong>
                  <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>
                    Tin đăng đã được kiểm duyệt & xuất bản
                  </div>
                </article>

                <article
                  className={`metric-card blue ${auditSubTab === 'moderation' ? 'active-metric-card' : ''}`}
                  onClick={() => {
                    setAuditSubTab('moderation');
                    void fetchAuditLogs(auditModeratorFilter);
                  }}
                  style={{ cursor: 'pointer', border: auditSubTab === 'moderation' ? '2px solid #2563eb' : '1px solid #e2e8f0', transition: 'border-color 0.14s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.14s cubic-bezier(0.16, 1, 0.3, 1)' }}
                >
                  <div className="metric-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
                      <ShieldCheck size={16} color="#2563eb" /> Log kiểm duyệt Mod
                    </span>
                    <span style={{ fontSize: 11, padding: '2px 6px', borderRadius: 4, background: '#dbeafe', color: '#1e40af', fontWeight: 600 }}>
                      Hệ thống
                    </span>
                  </div>
                  <strong style={{ fontSize: 26, color: '#1d4ed8' }}>
                    {auditLogs.length.toLocaleString('vi-VN')}
                  </strong>
                  <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>
                    Hành động báo cáo, từ khóa, kiểm duyệt
                  </div>
                </article>

                <article
                  className={`metric-card accent ${auditSubTab === 'accounts' ? 'active-metric-card' : ''}`}
                  onClick={() => {
                    setAuditSubTab('accounts');
                    void fetchAccountAuditLogs();
                  }}
                  style={{ cursor: 'pointer', border: auditSubTab === 'accounts' ? '2px solid #d97706' : '1px solid #e2e8f0', transition: 'border-color 0.14s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.14s cubic-bezier(0.16, 1, 0.3, 1)' }}
                >
                  <div className="metric-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
                      <Users size={16} color="#d97706" /> Quản trị tài khoản
                    </span>
                    <span style={{ fontSize: 11, padding: '2px 6px', borderRadius: 4, background: '#fef3c7', color: '#b45309', fontWeight: 600 }}>
                      Admin
                    </span>
                  </div>
                  <strong style={{ fontSize: 26, color: '#b45309' }}>
                    {accountAuditLogs.length.toLocaleString('vi-VN')}
                  </strong>
                  <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>
                    Lịch sử tạo Moderator & phân quyền
                  </div>
                </article>
              </div>

              {/* Tabs navigation đồng nhất với các màn hình quản trị */}
              <div style={{ display: 'flex', gap: 8, borderBottom: '1px solid #e2e8f0', paddingBottom: 10, marginBottom: 16 }}>
                <button
                  type="button"
                  className={`action-button ${auditSubTab === 'approved_listings' ? 'success' : ''}`}
                  onClick={() => {
                    setAuditSubTab('approved_listings');
                    void fetchApprovedListings();
                  }}
                  style={{ fontSize: 13, padding: '6px 14px', borderRadius: 8, display: 'inline-flex', alignItems: 'center', gap: 6 }}
                >
                  <CheckCircle2 size={15} />
                  Danh sách tin đã phê duyệt ({approvedListings.length})
                </button>
                <button
                  type="button"
                  className={`action-button ${auditSubTab === 'moderation' ? 'success' : ''}`}
                  onClick={() => {
                    setAuditSubTab('moderation');
                    void fetchAuditLogs(auditModeratorFilter);
                  }}
                  style={{ fontSize: 13, padding: '6px 14px', borderRadius: 8, display: 'inline-flex', alignItems: 'center', gap: 6 }}
                >
                  <ShieldCheck size={15} />
                  Nhật ký kiểm duyệt hệ thống ({auditLogs.length})
                </button>
                <button
                  type="button"
                  className={`action-button ${auditSubTab === 'accounts' ? 'success' : ''}`}
                  onClick={() => {
                    setAuditSubTab('accounts');
                    void fetchAccountAuditLogs();
                  }}
                  style={{ fontSize: 13, padding: '6px 14px', borderRadius: 8, display: 'inline-flex', alignItems: 'center', gap: 6 }}
                >
                  <Users size={15} />
                  Nhật ký tài khoản & Admin ({accountAuditLogs.length})
                </button>
              </div>

              {/* BẢNG 1: DANH SÁCH TIN ĐÃ PHÊ DUYỆT */}
              {auditSubTab === 'approved_listings' ? (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th style={{ width: 80 }}>Mã tin</th>
                        <th>Thông tin tin đăng</th>
                        <th>Danh mục</th>
                        <th>Người bán</th>
                        <th>Giá bán</th>
                        <th>Trạng thái</th>
                        <th>Thời gian</th>
                        <th style={{ textAlign: 'right' }}>Thao tác</th>
                      </tr>
                    </thead>
                    <tbody>
                      {approvedLoading ? (
                        <tr><td colSpan={8} className="loading-row">Đang tải danh sách tin đã được phê duyệt…</td></tr>
                      ) : approvedListings.length ? (
                        approvedListings
                          .filter((item) => {
                            if (!auditSearchQuery.trim()) return true;
                            const q = auditSearchQuery.toLowerCase();
                            return (
                              (item.title || '').toLowerCase().includes(q) ||
                              String(item.id).includes(q) ||
                              String(item.sellerId).includes(q) ||
                              (item.category?.name || '').toLowerCase().includes(q)
                            );
                          })
                          .map((item) => (
                            <tr key={item.id}>
                              <td>
                                <span style={{ fontWeight: 700, color: '#64748b' }}>#{item.id}</span>
                              </td>
                              <td style={{ maxWidth: 300 }}>
                                <div style={{ fontWeight: 600, color: '#0f172a', lineHeight: 1.4 }}>
                                  {item.title}
                                </div>
                                <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
                                  STU Marketplace Item
                                </div>
                              </td>
                              <td>
                                <span style={{ fontSize: 12, background: '#f1f5f9', padding: '3px 8px', borderRadius: 4, color: '#334155', fontWeight: 500 }}>
                                  {item.category?.name || 'Khác'}
                                </span>
                              </td>
                              <td>
                                <button
                                  type="button"
                                  className="ghost-button"
                                  onClick={() => void openSellerProfile(item.sellerId)}
                                  style={{ padding: '3px 8px', fontSize: 13, height: 'auto', minHeight: 'unset', color: '#1554c6', fontWeight: 600 }}
                                >
                                  User #{item.sellerId} →
                                </button>
                              </td>
                              <td>
                                <strong style={{ color: '#15803d', fontSize: 14 }}>
                                  {money(Number(item.price || 0))}
                                </strong>
                              </td>
                              <td>
                                <span className="status-pill success" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                  <CheckCircle2 size={12} /> Đã phê duyệt
                                </span>
                              </td>
                              <td style={{ whiteSpace: 'nowrap', fontSize: 13, color: '#475467' }}>
                                {item.createdAt ? formatFullDate(item.createdAt) : 'Vừa xong'}
                              </td>
                              <td style={{ textAlign: 'right' }}>
                                <button
                                  type="button"
                                  className="action-button success"
                                  onClick={() => void openListingDetailById(item.id)}
                                  style={{ fontSize: 12, padding: '5px 12px', fontWeight: 600 }}
                                >
                                  Xem chi tiết
                                </button>
                              </td>
                            </tr>
                          ))
                      ) : (
                        <tr><td colSpan={8} className="loading-row">Chưa có tin đăng nào được phê duyệt trong hệ thống.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              ) : auditSubTab === 'moderation' ? (
                /* BẢNG 2: NHẬT KÝ KIỂM DUYỆT HỆ THỐNG */
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th style={{ width: 80 }}>Mã log</th>
                        <th>Người thực hiện</th>
                        <th>Hành động</th>
                        <th>Đối tượng</th>
                        <th>Mục liên quan</th>
                        <th>Chi tiết / Lý do</th>
                        <th>Thời gian</th>
                      </tr>
                    </thead>
                    <tbody>
                      {auditLoading ? (
                        <tr><td colSpan={7} className="loading-row">Đang tải nhật ký kiểm duyệt…</td></tr>
                      ) : auditLogs.length ? (
                        auditLogs.map((log) => {
                          const isListing = log.targetType === 'LISTING';
                          const isApprove = log.actionType === 'APPROVE_LISTING' || (log.actionType || '').includes('APPROVE');
                          const isReject = log.actionType === 'REJECT_LISTING' || (log.actionType || '').includes('REJECT');

                          return (
                            <tr key={log.id}>
                              <td>
                                <span style={{ fontWeight: 700, color: '#64748b' }}>#{log.id}</span>
                              </td>
                              <td>
                                <div>
                                  <strong style={{ color: '#0f172a' }}>Mod #{log.moderatorId}</strong>
                                  <div style={{ fontSize: 11, color: '#64748b' }}>Kiểm duyệt viên</div>
                                </div>
                              </td>
                              <td>
                                <span
                                  className={`status-pill ${
                                    isApprove ? 'success' : isReject ? 'danger' : 'warning'
                                  }`}
                                  style={{ fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 4 }}
                                >
                                  {isApprove ? (
                                    <>
                                      <CheckCircle2 size={12} /> Phê duyệt tin
                                    </>
                                  ) : isReject ? (
                                    <>
                                      <AlertTriangle size={12} /> Từ chối tin
                                    </>
                                  ) : log.actionType === 'ASSIGN_REPORT' ? (
                                    'Tiếp nhận báo cáo'
                                  ) : log.actionType === 'RESOLVE_REPORT' ? (
                                    'Xử lý báo cáo'
                                  ) : log.actionType === 'DISMISS_REPORT' ? (
                                    'Bác bỏ báo cáo'
                                  ) : (
                                    log.actionType
                                  )}
                                </span>
                              </td>
                              <td>
                                <span style={{ fontWeight: 600, color: '#334155' }}>
                                  {isListing ? 'Tin đăng' : log.targetType === 'REPORT' ? 'Báo cáo' : log.targetType}
                                </span>
                              </td>
                              <td>
                                {isListing ? (
                                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                    <span style={{ fontWeight: 600, color: '#1e293b' }}>Tin #{log.targetId}</span>
                                    <button
                                      type="button"
                                      className="ghost-button"
                                      onClick={() => void openListingDetailById(log.targetId)}
                                      style={{
                                        padding: '2px 8px',
                                        fontSize: 12,
                                        height: 'auto',
                                        color: '#1554c6',
                                        borderColor: '#bfdbfe',
                                        background: '#eff6ff',
                                        fontWeight: 600,
                                      }}
                                    >
                                      Xem tin →
                                    </button>
                                  </div>
                                ) : (
                                  <span style={{ fontWeight: 600, color: '#475569' }}>#{log.targetId}</span>
                                )}
                              </td>
                              <td style={{ maxWidth: 300, wordBreak: 'break-word', fontSize: 13, color: '#334155' }}>
                                {log.reason || '—'}
                              </td>
                              <td style={{ whiteSpace: 'nowrap', fontSize: 13, color: '#475467' }}>
                                {log.createdAt ? formatFullDate(log.createdAt) : 'Vừa xong'}
                              </td>
                            </tr>
                          );
                        })
                      ) : (
                        <tr><td colSpan={7} className="loading-row">Chưa có nhật ký kiểm duyệt nào được ghi nhận.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              ) : (
                /* BẢNG 3: NHẬT KÝ TÀI KHOẢN & ADMIN */
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th style={{ width: 80 }}>Mã log</th>
                        <th>Người thao tác (Admin)</th>
                        <th>Tài khoản liên quan (Target)</th>
                        <th>Hành động</th>
                        <th>Chi tiết thao tác</th>
                        <th>Thời gian ghi nhận</th>
                      </tr>
                    </thead>
                    <tbody>
                      {accountAuditLoading ? (
                        <tr><td colSpan={6} className="loading-row">Đang tải nhật ký tài khoản…</td></tr>
                      ) : accountAuditLogs.length ? (
                        accountAuditLogs.map((log) => (
                          <tr key={log.id}>
                            <td>
                              <span style={{ fontWeight: 700, color: '#64748b' }}>#{log.id}</span>
                            </td>
                            <td>
                              <div>
                                <strong style={{ color: '#0f172a' }}>{log.actorEmail || `Admin #${log.actorId ?? '—'}`}</strong>
                                <div style={{ fontSize: 11, color: '#b45309', fontWeight: 600 }}>[{log.actorRole || 'ADMIN'}]</div>
                              </div>
                            </td>
                            <td>
                              <div>
                                <strong style={{ color: '#0f172a' }}>{log.targetEmail || `User #${log.targetUserId ?? '—'}`}</strong>
                                <div style={{ fontSize: 11, color: '#1d4ed8', fontWeight: 600 }}>[{log.targetRole || 'MODERATOR'}]</div>
                              </div>
                            </td>
                            <td>
                              <span style={{ fontSize: 12, fontWeight: 700, color: '#047857', background: '#d1fae5', padding: '3px 8px', borderRadius: 4 }}>
                                {log.actionType === 'CREATE_MODERATOR' ? 'Tạo Moderator' : log.actionType}
                              </span>
                            </td>
                            <td style={{ maxWidth: 350, wordBreak: 'break-word', fontSize: 13, color: '#334155' }}>
                              {log.details || '—'}
                            </td>
                            <td style={{ whiteSpace: 'nowrap', fontSize: 13, color: '#475467' }}>
                              {log.createdAt ? formatFullDate(log.createdAt) : 'Vừa xong'}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr><td colSpan={6} className="loading-row">Chưa có nhật ký tài khoản nào được ghi nhận.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          ) : activeSection === 'orders' ? (
            <section className="panel" style={{ marginTop: 24 }}>
              {/* Header đồng nhất */}
              <div className="panel-header" style={{ alignItems: 'flex-start', flexWrap: 'wrap', gap: 16 }}>
                <div>
                  <span className="eyebrow small-eyebrow">Tài chính & Doanh thu</span>
                  <h2>Đơn & thanh toán phí dịch vụ</h2>
                  <p style={{ margin: '4px 0 0', fontSize: 13, color: '#64748b' }}>
                    Theo dõi lịch sử hóa đơn phí đăng tin ưu tiên, cấu hình các gói dịch vụ và chính sách thanh toán minh bạch STU.
                  </p>
                </div>
                <div className="inline-actions" style={{ gap: 10, flexWrap: 'wrap' }}>
                  {billingSubTab === 'INVOICES' ? (
                    <input
                      type="text"
                      placeholder="Tìm mã HĐ, User, Gói cước..."
                      value={invoiceSearchQuery}
                      onChange={(e) => setInvoiceSearchQuery(e.target.value)}
                      style={{
                        padding: '6px 12px',
                        borderRadius: 8,
                        border: '1px solid #d1d5db',
                        fontSize: 13,
                        width: 220,
                        outline: 'none',
                      }}
                    />
                  ) : billingSubTab === 'PACKAGES' ? (
                    <button
                      type="button"
                      className="primary-button"
                      onClick={handleOpenCreatePkgModal}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, padding: '7px 14px' }}
                    >
                      <Plus size={16} /> Thêm gói cước mới
                    </button>
                  ) : null}
                  <button className="ghost-button" onClick={() => { void fetchStaffData(); void fetchFeePackages(); }}>
                    Làm mới
                  </button>
                </div>
              </div>

              {/* Thẻ thống kê tương tác (Metric Cards) */}
              <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', marginBottom: 20 }}>
                <article
                  className={`metric-card accent ${billingSubTab === 'INVOICES' && invoiceStatusFilter === 'ALL' ? 'active-metric-card' : ''}`}
                  onClick={() => {
                    setBillingSubTab('INVOICES');
                    setInvoiceStatusFilter('ALL');
                  }}
                  style={{ cursor: 'pointer', border: billingSubTab === 'INVOICES' && invoiceStatusFilter === 'ALL' ? '2px solid #d97706' : '1px solid #e2e8f0', transition: 'border-color 0.14s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.14s cubic-bezier(0.16, 1, 0.3, 1)' }}
                >
                  <div className="metric-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
                      <TrendingUp size={16} color="#d97706" /> Doanh thu phí tin
                    </span>
                    <span style={{ fontSize: 11, padding: '2px 6px', borderRadius: 4, background: '#fef3c7', color: '#b45309', fontWeight: 600 }}>
                      Tổng
                    </span>
                  </div>
                  <strong style={{ fontSize: 26, color: '#b45309' }}>
                    {money(paymentSummary.totalRevenue)}
                  </strong>
                  <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>
                    Tổng phí dịch vụ nền tảng đã thu
                  </div>
                </article>

                <article
                  className={`metric-card green ${billingSubTab === 'INVOICES' && invoiceStatusFilter === 'PAID' ? 'active-metric-card' : ''}`}
                  onClick={() => {
                    setBillingSubTab('INVOICES');
                    setInvoiceStatusFilter('PAID');
                  }}
                  style={{ cursor: 'pointer', border: billingSubTab === 'INVOICES' && invoiceStatusFilter === 'PAID' ? '2px solid #16a34a' : '1px solid #e2e8f0', transition: 'border-color 0.14s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.14s cubic-bezier(0.16, 1, 0.3, 1)' }}
                >
                  <div className="metric-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
                      <CheckCircle2 size={16} color="#16a34a" /> Đã thanh toán
                    </span>
                    <span style={{ fontSize: 11, padding: '2px 6px', borderRadius: 4, background: '#dcfce7', color: '#15803d', fontWeight: 600 }}>
                      Thành công
                    </span>
                  </div>
                  <strong style={{ fontSize: 26, color: '#15803d' }}>
                    {paymentSummary.paidCount}
                  </strong>
                  <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>
                    Hóa đơn đã được ghi nhận thanh toán
                  </div>
                </article>

                <article
                  className={`metric-card blue ${billingSubTab === 'INVOICES' && invoiceStatusFilter === 'PENDING' ? 'active-metric-card' : ''}`}
                  onClick={() => {
                    setBillingSubTab('INVOICES');
                    setInvoiceStatusFilter('PENDING');
                  }}
                  style={{ cursor: 'pointer', border: billingSubTab === 'INVOICES' && invoiceStatusFilter === 'PENDING' ? '2px solid #2563eb' : '1px solid #e2e8f0', transition: 'border-color 0.14s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.14s cubic-bezier(0.16, 1, 0.3, 1)' }}
                >
                  <div className="metric-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
                      <Clock size={16} color="#2563eb" /> Chờ thanh toán
                    </span>
                    <span style={{ fontSize: 11, padding: '2px 6px', borderRadius: 4, background: '#dbeafe', color: '#1e40af', fontWeight: 600 }}>
                      Chờ xử lý
                    </span>
                  </div>
                  <strong style={{ fontSize: 26, color: '#1d4ed8' }}>
                    {paymentSummary.pendingCount}
                  </strong>
                  <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>
                    Hóa đơn sinh viên chưa thanh toán
                  </div>
                </article>

                <article
                  className={`metric-card ${billingSubTab === 'PACKAGES' ? 'active-metric-card' : ''}`}
                  onClick={() => setBillingSubTab('PACKAGES')}
                  style={{ cursor: 'pointer', border: billingSubTab === 'PACKAGES' ? '2px solid #1e40af' : '1px solid #e2e8f0', transition: 'border-color 0.14s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.14s cubic-bezier(0.16, 1, 0.3, 1)' }}
                >
                  <div className="metric-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
                      <Tag size={16} color="#1e40af" /> Gói cước dịch vụ
                    </span>
                    <span style={{ fontSize: 11, padding: '2px 6px', borderRadius: 4, background: '#eff6ff', color: '#1e40af', fontWeight: 600 }}>
                      Gói tin
                    </span>
                  </div>
                  <strong style={{ fontSize: 26, color: '#1e40af' }}>
                    {feePackages.length}
                  </strong>
                  <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>
                    Gói cước ưu tiên & hiển thị tin
                  </div>
                </article>
              </div>

              {/* Sub-tab Navigation */}
              <div style={{ display: 'flex', gap: 8, borderBottom: '1px solid #e2e8f0', paddingBottom: 10, marginBottom: 16 }}>
                <button
                  type="button"
                  className={`action-button ${billingSubTab === 'INVOICES' ? 'success' : ''}`}
                  onClick={() => setBillingSubTab('INVOICES')}
                  style={{ fontSize: 13, padding: '6px 14px', borderRadius: 8, display: 'inline-flex', alignItems: 'center', gap: 6 }}
                >
                  <FileText size={15} />
                  Danh sách hóa đơn ({invoices.totalElements || invoiceRows.length})
                </button>
                <button
                  type="button"
                  className={`action-button ${billingSubTab === 'PACKAGES' ? 'success' : ''}`}
                  onClick={() => {
                    setBillingSubTab('PACKAGES');
                    void fetchFeePackages();
                  }}
                  style={{ fontSize: 13, padding: '6px 14px', borderRadius: 8, display: 'inline-flex', alignItems: 'center', gap: 6 }}
                >
                  <Tag size={15} />
                  Cấu hình gói dịch vụ ({feePackages.length})
                </button>
                <button
                  type="button"
                  className={`action-button ${billingSubTab === 'PAYMENT_POLICY' ? 'success' : ''}`}
                  onClick={() => setBillingSubTab('PAYMENT_POLICY')}
                  style={{ fontSize: 13, padding: '6px 14px', borderRadius: 8, display: 'inline-flex', alignItems: 'center', gap: 6 }}
                >
                  <ShieldCheck size={15} />
                  Chính sách & Cổng thanh toán
                </button>
              </div>

              {/* SUBTAB 1: HÓA ĐƠN DỊCH VỤ */}
              {billingSubTab === 'INVOICES' ? (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
                    <div style={{ display: 'flex', gap: 6 }}>
                      {(['ALL', 'PAID', 'PENDING', 'CANCELLED'] as const).map((filter) => (
                        <button
                          key={filter}
                          type="button"
                          className={`action-button ${invoiceStatusFilter === filter ? 'success' : ''}`}
                          onClick={() => setInvoiceStatusFilter(filter)}
                          style={{ fontSize: 12, padding: '4px 10px' }}
                        >
                          {filter === 'ALL'
                            ? `Tất cả (${invoiceRows.length})`
                            : filter === 'PAID'
                            ? `Đã thanh toán (${invoiceRows.filter((i) => (i.status || '').toUpperCase() === 'PAID').length})`
                            : filter === 'PENDING'
                            ? `Chờ thanh toán (${invoiceRows.filter((i) => (i.status || '').toUpperCase() === 'PENDING').length})`
                            : `Đã hủy (${invoiceRows.filter((i) => (i.status || '').toUpperCase() === 'CANCELLED').length})`}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th style={{ width: 130 }}>Mã hóa đơn</th>
                          <th>Người thanh toán</th>
                          <th>Mục tin đăng</th>
                          <th>Gói dịch vụ</th>
                          <th>Số tiền</th>
                          <th>Trạng thái</th>
                          <th>Ngày tạo</th>
                          <th style={{ textAlign: 'right' }}>Thao tác</th>
                        </tr>
                      </thead>
                      <tbody>
                        {invoiceRows.length ? (
                          invoiceRows
                            .filter((invoice) => {
                              if (invoiceStatusFilter === 'PAID') return (invoice.status || '').toUpperCase() === 'PAID';
                              if (invoiceStatusFilter === 'PENDING') return (invoice.status || '').toUpperCase() === 'PENDING';
                              if (invoiceStatusFilter === 'CANCELLED') return (invoice.status || '').toUpperCase() === 'CANCELLED';
                              return true;
                            })
                            .filter((invoice) => {
                              if (!invoiceSearchQuery.trim()) return true;
                              const q = invoiceSearchQuery.toLowerCase();
                              return (
                                (invoice.code || '').toLowerCase().includes(q) ||
                                (invoice.user || '').toLowerCase().includes(q) ||
                                (invoice.packageName || '').toLowerCase().includes(q)
                              );
                            })
                            .map((invoice) => {
                              const isPaid = (invoice.status || '').toUpperCase() === 'PAID';
                              const rawInv = (invoices.content || []).find((i) => i.id === invoice.id);

                              return (
                                <tr key={invoice.id}>
                                  <td>
                                    <strong style={{ color: '#0f172a' }}>{invoice.code}</strong>
                                  </td>
                                  <td>
                                    {rawInv?.userId ? (
                                      <button
                                        type="button"
                                        className="ghost-button"
                                        onClick={() => void openSellerProfile(rawInv.userId!)}
                                        style={{ padding: '2px 8px', fontSize: 13, color: '#1554c6', fontWeight: 600 }}
                                      >
                                        {invoice.user} →
                                      </button>
                                    ) : (
                                      <span>{invoice.user}</span>
                                    )}
                                  </td>
                                  <td>
                                    {rawInv?.listingId ? (
                                      <button
                                        type="button"
                                        className="ghost-button"
                                        onClick={() => void openListingDetailById(rawInv.listingId!)}
                                        style={{ padding: '2px 8px', fontSize: 12, color: '#1554c6' }}
                                      >
                                        Tin #{rawInv.listingId} →
                                      </button>
                                    ) : (
                                      <span style={{ color: '#64748b' }}>—</span>
                                    )}
                                  </td>
                                  <td>
                                    <span style={{ fontSize: 12, background: '#f1f5f9', padding: '3px 8px', borderRadius: 4, color: '#334155', fontWeight: 600 }}>
                                      {invoice.packageName}
                                    </span>
                                  </td>
                                  <td>
                                    <strong style={{ color: isPaid ? '#15803d' : '#b45309', fontSize: 14 }}>
                                      {invoice.amount}
                                    </strong>
                                  </td>
                                  <td>
                                    <StatusPill status={invoice.status} />
                                  </td>
                                  <td style={{ whiteSpace: 'nowrap', fontSize: 13, color: '#64748b' }}>
                                    {invoice.createdAt}
                                  </td>
                                  <td style={{ textAlign: 'right' }}>
                                    <div className="inline-actions" style={{ justifyContent: 'flex-end', gap: 6 }}>
                                      {rawInv?.listingId ? (
                                        <button
                                          type="button"
                                          className="action-button success"
                                          onClick={() => void openListingDetailById(rawInv.listingId!)}
                                          style={{ fontSize: 12, padding: '4px 10px' }}
                                        >
                                          Xem tin
                                        </button>
                                      ) : null}
                                    </div>
                                  </td>
                                </tr>
                              );
                            })
                        ) : (
                          <tr><td colSpan={8} className="loading-row">Chưa có hóa đơn nào từ máy chủ.</td></tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </>
              ) : billingSubTab === 'PACKAGES' ? (
                /* SUBTAB 2: CẤU HÌNH GÓI DỊCH VỤ */
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th style={{ width: 80 }}>Mã gói</th>
                        <th>Mã Code</th>
                        <th>Tên gói cước</th>
                        <th>Mô tả chi tiết</th>
                        <th>Giá phí (VNĐ)</th>
                        <th>Thời hạn</th>
                        <th>Trạng thái</th>
                        <th style={{ textAlign: 'right' }}>Thao tác</th>
                      </tr>
                    </thead>
                    <tbody>
                      {feePackagesLoading ? (
                        <tr><td colSpan={8} className="loading-row">Đang tải danh sách gói dịch vụ…</td></tr>
                      ) : feePackages.length ? (
                        feePackages.map((pkg) => (
                          <tr key={pkg.id}>
                            <td>
                              <span style={{ fontWeight: 700, color: '#64748b' }}>#{pkg.id}</span>
                            </td>
                            <td>
                              <span style={{ fontSize: 12, background: '#f1f5f9', color: '#0f172a', padding: '3px 8px', borderRadius: 4, fontWeight: 700, fontFamily: 'monospace' }}>
                                {pkg.packageCode || `BOOST_${pkg.durationDays}D`}
                              </span>
                            </td>
                            <td>
                              <strong style={{ color: '#0f172a' }}>{pkg.name}</strong>
                            </td>
                            <td style={{ maxWidth: 300, color: '#475569', fontSize: 13 }}>
                              {pkg.description || 'Gói đẩy tin STU Marketplace'}
                            </td>
                            <td>
                              <strong style={{ color: '#15803d', fontSize: 14 }}>
                                {money(pkg.price)}
                              </strong>
                            </td>
                            <td>
                              <span style={{ fontWeight: 600, color: '#1e293b' }}>
                                {pkg.durationDays} ngày
                              </span>
                            </td>
                            <td>
                              <span className={`status-pill ${pkg.isActive ? 'success' : 'danger'}`}>
                                {pkg.isActive ? 'Đang mở' : 'Tạm khóa'}
                              </span>
                            </td>
                            <td style={{ textAlign: 'right' }}>
                              <button
                                type="button"
                                className="ghost-button"
                                onClick={() => handleOpenEditPkgModal(pkg)}
                                style={{ padding: '4px 10px', fontSize: 12, color: '#1554c6', fontWeight: 600 }}
                              >
                                Chỉnh sửa
                              </button>
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr><td colSpan={8} className="loading-row">Chưa có gói cước dịch vụ nào được cấu hình.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              ) : (
                /* SUBTAB 3: CHÍNH SÁCH THANH TOÁN */
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 20 }}>
                  <div style={{ padding: 20, background: '#f8fafc', borderRadius: 12, border: '1px solid #e2e8f0' }}>
                    <h3 style={{ margin: '0 0 12px', fontSize: 16, fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 8 }}>
                      <ShieldCheck size={18} color="#16a34a" /> Quy định thanh toán & Thu phí
                    </h3>
                    <ul style={{ margin: 0, paddingLeft: 20, fontSize: 13, color: '#334155', lineHeight: 1.8 }}>
                      <li><strong>Miễn phí 100% tin đăng thường:</strong> Sinh viên STU đăng tin trao đổi đồ dùng học tập, giáo trình hoàn toàn miễn phí.</li>
                      <li><strong>Phí đẩy tin / Ghim tin ưu tiên:</strong> Áp dụng cho các gói dịch vụ giúp tin hiển thị nổi bật trên đầu trang chủ và danh mục.</li>
                      <li><strong>Cổng thanh toán hỗ trợ:</strong> Tích hợp thanh toán mô phỏng Sandbox, VNPay QR, MoMo và chuyển khoản nội bộ.</li>
                      <li><strong>Nguyên tắc R3 Invariant:</strong> Nền tảng tuyệt đối không giữ tiền tạm ứng (Escrow) giữa người mua và người bán để phòng ngừa lừa đảo.</li>
                    </ul>
                  </div>

                  <div style={{ padding: 20, background: '#f8fafc', borderRadius: 12, border: '1px solid #e2e8f0' }}>
                    <h3 style={{ margin: '0 0 12px', fontSize: 16, fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 8 }}>
                      <HelpCircle size={18} color="#2563eb" /> Hướng dẫn đối soát hóa đơn
                    </h3>
                    <ol style={{ margin: 0, paddingLeft: 20, fontSize: 13, color: '#334155', lineHeight: 1.7 }}>
                      <li>Hóa đơn được tạo tự động khi người bán đăng ký mua gói đẩy tin.</li>
                      <li>Trạng thái <code>PAID</code> xác nhận tiền phí dịch vụ đã về tài khoản ngân hàng nhà trường / quản trị.</li>
                      <li>Hệ thống tự động kích hoạt tính năng Boost cho tin đăng tương ứng ngay sau khi nhận được callback thanh toán.</li>
                      <li>Trường hợp người dùng hủy yêu cầu, hóa đơn chuyển sang trạng thái <code>CANCELLED</code>.</li>
                    </ol>
                  </div>
                </div>
              )}
            </section>
          ) : activeSection === 'sales' ? (
            <section className="panel" style={{ marginTop: 24 }}>
              <div className="panel-header">
                <div>
                  <span className="eyebrow small-eyebrow">Bán hàng</span>
                  <h2>Bán hàng & KPI</h2>
                </div>
                <button className="ghost-button" onClick={() => void fetchStaffData()}>Cập nhật</button>
              </div>

              <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
                <article className="metric-card accent">
                  <div className="metric-header"><span>Tổng giá trị hàng niêm yết</span></div>
                  <strong>{money((published.content ?? []).reduce((sum, item) => sum + Number(item.price || 0), 0))}</strong>
                </article>
                <article className="metric-card blue">
                  <div className="metric-header"><span>Tin đang hoạt động</span></div>
                  <strong>{published.totalElements ?? 0}</strong>
                </article>
                <article className="metric-card green">
                  <div className="metric-header"><span>Doanh thu gói cước</span></div>
                  <strong>{money(paymentSummary.totalRevenue)}</strong>
                </article>
                <article className="metric-card orange">
                  <div className="metric-header"><span>Hóa đơn đã thanh toán</span></div>
                  <strong>{paymentSummary.paidCount}</strong>
                </article>
              </div>

              <div className="admin-grid" style={{ marginTop: 20 }}>
                <article className="panel wide-panel">
                  <div className="panel-header">
                    <div>
                      <span className="eyebrow small-eyebrow">Hiệu suất</span>
                      <h2>Top tin đang hoạt động</h2>
                    </div>
                  </div>

                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Tin đăng</th>
                          <th>Giá</th>
                          <th>Trạng thái</th>
                          <th>Thời gian</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(published.content ?? []).length ? (published.content ?? []).slice(0, 5).map((item) => (
                          <tr key={item.id}>
                            <td>{item.title || 'Tin đăng'}</td>
                            <td>{money(Number(item.price || 0))}</td>
                            <td><StatusPill status={item.status} /></td>
                            <td>{formatRelativeTime(item.createdAt)}</td>
                          </tr>
                        )) : (
                          <tr><td colSpan={4} className="loading-row">Chưa có dữ liệu bán hàng từ backend.</td></tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </article>

                <article className="panel">
                  <div className="panel-header">
                    <div>
                      <span className="eyebrow small-eyebrow">KPI</span>
                      <h2>Chỉ số chính</h2>
                    </div>
                  </div>

                  <div className="activity-list">
                    <div className="activity-item">
                      <div className="activity-dot" />
                      <div style={{ flex: 1 }}>
                        <p>Giá trị giao dịch trung bình</p>
                        <small>{money(paymentSummary.avgAmount)} trên mỗi hóa đơn thanh toán</small>
                      </div>
                    </div>
                    <div className="activity-item">
                      <div className="activity-dot" />
                      <div style={{ flex: 1 }}>
                        <p>Độ phủ danh mục</p>
                        <small>{categoryStats.active} danh mục đang hiển thị trên hệ thống</small>
                      </div>
                    </div>
                    <div className="activity-item">
                      <div className="activity-dot" />
                      <div style={{ flex: 1 }}>
                        <p>Gói dịch vụ đang mở bán</p>
                        <small>{feePackages.filter((pkg) => pkg.isActive).length} gói đang kích hoạt</small>
                      </div>
                    </div>
                  </div>
                </article>
              </div>
            </section>
          ) : activeSection === 'roster' ? (
            <section style={{ marginTop: 24 }}>
              <ShiftRosterView
                currentUserRole="ADMIN"
                currentUserId={session.user?.id}
                currentUserName={session.user?.fullName}
              />
            </section>
          ) : (
            <section className="panel" style={{ marginTop: 24 }}>
              <div className="panel-header">
                <div>
                  <span className="eyebrow small-eyebrow">Chức năng</span>
                  <h2>Bảng quản trị hệ thống</h2>
                </div>
              </div>
              <p className="loading-row">Vui lòng chọn chức năng quản trị từ thanh điều hướng bên trái.</p>
            </section>
          )}

          {/* =========================================================
              MODALS / DIALOGS (Accessible across all Admin sections)
             ========================================================= */}

          {/* 1. Listing Detail Dialog */}
          {selectedListing && !profileOpen ? (
            <>
              <div className="scrim" onClick={() => setSelectedListing(null)} />
              <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="listing-detail-title" style={{ width: 640, maxWidth: '94vw' }}>
                <div className="dialog-heading">
                  <span className="eyebrow small-eyebrow" style={{ padding: '6px 12px', fontSize: 12 }}>Chi tiết tin</span>
                  <button className="ghost-button" onClick={() => setSelectedListing(null)}>Đóng</button>
                </div>
                <h2 id="listing-detail-title" style={{ margin: '0 0 16px', fontSize: 20, fontWeight: 700, color: '#0f172a' }}>
                  Chi tiết tin #{selectedListing.id}
                </h2>

                <div className="google-form-detail">
                  <div className="google-form-field">
                    <label>Tiêu đề</label>
                    <div className="google-form-value google-form-title">{selectedListing.title}</div>
                  </div>

                  <div className="google-form-grid">
                    <div className="google-form-field">
                      <label>Mã tin</label>
                      <div className="google-form-value">#{selectedListing.id}</div>
                    </div>

                    <div className="google-form-field">
                      <label>Người bán</label>
                      <div className="google-form-value" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                        <span>{`#${selectedListing.sellerId}`}</span>

                      </div>
                    </div>

                    <div className="google-form-field">
                      <label>Giá</label>
                      <div className="google-form-value" style={{ fontWeight: 700, color: '#dc2626' }}>{money(Number(selectedListing.price || 0))}</div>
                    </div>

                    <div className="google-form-field">
                      <label>Danh mục</label>
                      <div className="google-form-value">{selectedListing.category?.name || 'Khác'}</div>
                    </div>

                    <div className="google-form-field">
                      <label>Trạng thái</label>
                      <div className="google-form-value">{statusText[selectedListing.status] ?? selectedListing.status}</div>
                    </div>

                    <div className="google-form-field">
                      <label>Thời gian đăng</label>
                      <div className="google-form-value">{formatRelativeTime(selectedListing.createdAt)}</div>
                    </div>
                  </div>

                  <div className="google-form-field google-form-full">
                    <label>Chi tiết</label>
                    <div className="google-form-value google-form-description">
                      Thông tin tin đăng được tra cứu từ hóa đơn hoặc nhật ký hệ thống STU Marketplace.
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', marginTop: 18, paddingTop: 14, borderTop: '1px solid #edf0f4' }}>
                    <button
                      type="button"
                      className="ghost-button"
                      onClick={() => void openSellerProfile(selectedListing.sellerId)}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600, color: '#1554c6' }}
                    >
                      <UserRound size={16} /> Xem chi tiết người bán
                    </button>

                    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                      <button className="ghost-button" onClick={() => setSelectedListing(null)}>Đóng</button>
                    </div>
                  </div>
                </div>
              </div>
            </>
          ) : null}

          {/* 3. Seller Profile Dialog */}
          {profileOpen ? (
            <>
              <div className="scrim" onClick={() => setProfileOpen(false)} />
              <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="profile-title" style={{ width: 680, maxWidth: '94vw', maxHeight: '90vh', overflowY: 'auto' }}>
                <div className="dialog-heading" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 16 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className="eyebrow small-eyebrow" style={{ padding: '6px 12px', fontSize: 12 }}>Hồ sơ người bán STU</span>
                    <span style={{ fontSize: 12, color: '#64748b' }}>Quản trị hệ thống</span>
                  </div>
                  {selectedListing ? (
                    <button
                      type="button"
                      className="ghost-button"
                      onClick={handleBackToListing}
                      aria-label="Quay lại chi tiết tin"
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600, color: '#1554c6' }}
                    >
                      <ArrowLeft size={16} /> Quay lại chi tiết tin
                    </button>
                  ) : (
                    <button type="button" className="ghost-button" onClick={() => setProfileOpen(false)}>Đóng</button>
                  )}
                </div>

                {profileLoading ? (
                  <div style={{ padding: 32, borderRadius: 12, background: '#f8fafc', color: '#475467', textAlign: 'center' }}>
                    <Clock size={28} style={{ margin: '0 auto 10px', display: 'block', color: '#1554c6' }} />
                    <p style={{ margin: 0, fontWeight: 600 }}>Đang tải thông tin chi tiết người bán STU...</p>
                  </div>
                ) : sellerProfile ? (
                  <>
                    <div style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 16,
                      padding: '16px 20px',
                      background: '#f8fafc',
                      border: '1px solid #e2e8f0',
                      borderRadius: 12,
                      marginBottom: 20,
                    }}>
                      <div style={{
                        width: 56,
                        height: 56,
                        borderRadius: '50%',
                        background: '#1e40af',
                        color: '#fff',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: 22,
                        fontWeight: 600,
                        flexShrink: 0,
                        overflow: 'hidden',
                      }}>
                        {sellerProfile.avatarUrl ? (
                          <img src={sellerProfile.avatarUrl} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        ) : (
                          (sellerProfile.fullName || 'STU').charAt(0).toUpperCase()
                        )}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                          <h2 id="profile-title" style={{ margin: 0, fontSize: 20, fontWeight: 700, color: '#0f172a' }}>
                            {sellerProfile.fullName || 'Người bán STU'}
                          </h2>
                          <span style={{ fontSize: 12, padding: '2px 8px', borderRadius: 6, background: '#dbeafe', color: '#1e40af', fontWeight: 600 }}>
                            #{sellerProfile.id}
                          </span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 4, flexWrap: 'wrap', fontSize: 13, color: '#334155' }}>
                          <span>MSSV: <strong>{sellerProfile.studentCode || 'Chưa cung cấp'}</strong></span>
                          <span>•</span>
                          <span>{sellerProfile.faculty || 'Chưa cập nhật'}</span>
                        </div>
                        <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                          <span className={`status-pill ${sellerProfile.verificationStatus === 'VERIFIED' ? 'success' : sellerProfile.verificationStatus === 'REJECTED' ? 'danger' : 'warning'}`}>
                            {sellerProfile.verificationStatus === 'VERIFIED' ? 'Đã xác minh sinh viên STU' : sellerProfile.verificationStatus === 'REJECTED' ? 'Bị từ chối xác minh' : 'Chờ xác minh sinh viên'}
                          </span>
                          {sellerProfile.accountStatus && sellerProfile.accountStatus !== 'ACTIVE' && (
                            <span className="status-pill danger">
                              Tài khoản bị khóa
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                      <div style={{ border: '1px solid #edf0f4', borderRadius: 12, padding: '16px 18px', background: '#fafbfc' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12, color: '#0f172a', fontWeight: 700, fontSize: 14 }}>
                          <GraduationCap size={18} color="#2563eb" />
                          <span>Thông tin sinh viên & Học vụ STU</span>
                        </div>
                        <div className="google-form-grid" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
                          <div className="google-form-field">
                            <label>Họ và tên đầy đủ</label>
                            <div className="google-form-value" style={{ fontWeight: 600 }}>{sellerProfile.fullName || 'Chưa cập nhật'}</div>
                          </div>
                          <div className="google-form-field">
                            <label>Mã số sinh viên (MSSV)</label>
                            <div className="google-form-value" style={{ fontWeight: 700, color: '#1554c6' }}>{sellerProfile.studentCode || 'Chưa cung cấp'}</div>
                          </div>
                          <div className="google-form-field">
                            <label>Khoa / Viện đào tạo</label>
                            <div className="google-form-value">{sellerProfile.faculty || 'Chưa cập nhật'}</div>
                          </div>
                          <div className="google-form-field">
                            <label>Ngành / Bộ môn</label>
                            <div className="google-form-value">{sellerProfile.department || 'Chưa cập nhật'}</div>
                          </div>
                          <div className="google-form-field">
                            <label>Trường đào tạo</label>
                            <div className="google-form-value">Đại học Công nghệ Sài Gòn (STU)</div>
                          </div>
                          <div className="google-form-field">
                            <label>Vai trò hệ thống</label>
                            <div className="google-form-value">{(sellerProfile.roles ?? ['STUDENT']).join(', ') || 'STUDENT'}</div>
                          </div>
                        </div>
                      </div>

                      <div style={{ border: '1px solid #edf0f4', borderRadius: 12, padding: '16px 18px', background: '#fafbfc' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12, color: '#0f172a', fontWeight: 700, fontSize: 14 }}>
                          <Mail size={18} color="#2563eb" />
                          <span>Thông tin liên hệ & Quản trị tài khoản</span>
                        </div>
                        <div className="google-form-grid" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
                          <div className="google-form-field">
                            <label>Email liên hệ</label>
                            <div className="google-form-value">{sellerProfile.email || 'Chưa cung cấp'}</div>
                          </div>
                          <div className="google-form-field">
                            <label>Số điện thoại</label>
                            <div className="google-form-value">{sellerProfile.phone || 'Chưa cung cấp'}</div>
                          </div>
                          <div className="google-form-field">
                            <label>Trạng thái tài khoản</label>
                            <div className="google-form-value">{sellerProfile.accountStatus || 'ACTIVE'}</div>
                          </div>
                          <div className="google-form-field">
                            <label>Trạng thái xác thực</label>
                            <div className="google-form-value">{sellerProfile.verificationStatus === 'VERIFIED' ? 'Đã xác minh sinh viên' : sellerProfile.verificationStatus === 'REJECTED' ? 'Bị từ chối' : 'Chưa xác minh'}</div>
                          </div>
                          <div className="google-form-field">
                            <label>Thời gian tham gia</label>
                            <div className="google-form-value">{sellerProfile.createdAt ? `${formatFullDate(sellerProfile.createdAt)} (${formatRelativeTime(sellerProfile.createdAt)})` : 'Chưa rõ'}</div>
                          </div>
                          <div className="google-form-field">
                            <label>Thời gian xác minh</label>
                            <div className="google-form-value">{sellerProfile.verifiedAt ? `${formatFullDate(sellerProfile.verifiedAt)} (${formatRelativeTime(sellerProfile.verifiedAt)})` : 'Chưa xác minh'}</div>
                          </div>
                        </div>
                      </div>

                      <div style={{ border: '1px solid #edf0f4', borderRadius: 12, padding: '16px 18px', background: '#fafbfc' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12, color: '#0f172a', fontWeight: 700, fontSize: 14 }}>
                          <ShoppingBag size={18} color="#2563eb" />
                          <span>Hoạt động đăng tin & Thống kê</span>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 12, marginBottom: 14 }}>
                          <div style={{ padding: '10px 14px', borderRadius: 8, background: '#fff', border: '1px solid #e2e8f0', textAlign: 'center' }}>
                            <div style={{ fontSize: 12, color: '#64748b' }}>Tin đã duyệt</div>
                            <div style={{ fontSize: 18, fontWeight: 700, color: '#059669', marginTop: 4 }}>{sellerStats.publishedCount}</div>
                          </div>
                          <div style={{ padding: '10px 14px', borderRadius: 8, background: '#fff', border: '1px solid #e2e8f0', textAlign: 'center' }}>
                            <div style={{ fontSize: 12, color: '#64748b' }}>Tin chờ duyệt</div>
                            <div style={{ fontSize: 18, fontWeight: 700, color: '#d97706', marginTop: 4 }}>{sellerStats.pendingCount}</div>
                          </div>
                          <div style={{ padding: '10px 14px', borderRadius: 8, background: '#fff', border: '1px solid #e2e8f0', textAlign: 'center' }}>
                            <div style={{ fontSize: 12, color: '#64748b' }}>Tổng tin quản lý</div>
                            <div style={{ fontSize: 18, fontWeight: 700, color: '#2563eb', marginTop: 4 }}>{sellerStats.totalListings}</div>
                          </div>
                        </div>

                        {selectedListing && selectedListing.sellerId === sellerProfile.id ? (
                          <div style={{ padding: '10px 14px', borderRadius: 8, background: '#eff6ff', border: '1px solid #bfdbfe' }}>
                            <div style={{ fontSize: 12, fontWeight: 600, color: '#1e40af', marginBottom: 4 }}>
                              Tin đăng đang xem xét trong luồng quản trị:
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                              <span style={{ fontWeight: 600, color: '#0f172a' }}>{selectedListing.title}</span>
                              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                                <span style={{ fontWeight: 700, color: '#dc2626' }}>{money(Number(selectedListing.price || 0))}</span>
                                <StatusPill status={selectedListing.status} />
                              </div>
                            </div>
                          </div>
                        ) : null}
                      </div>

                      <div style={{ display: 'flex', gap: 10, padding: '12px 14px', borderRadius: 10, background: '#fffbeb', border: '1px solid #fde68a', fontSize: 13, color: '#92400e', alignItems: 'flex-start' }}>
                        <ShieldCheck size={18} style={{ flexShrink: 0, marginTop: 2, color: '#d97706' }} />
                        <div>
                          <strong>Ghi chú kiểm duyệt:</strong> Tài khoản sinh viên chính quy thuộc trường Đại học Công nghệ Sài Gòn. Mọi giao dịch giữa các sinh viên được khuyến khích gặp mặt và kiểm tra trực tiếp tại khuôn viên trường STU (180 Cao Lỗ, P.4, Q.8, TP.HCM).
                        </div>
                      </div>
                    </div>

                    <div style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginTop: 22,
                      paddingTop: 16,
                      borderTop: '1px solid #e2e8f0',
                      gap: 12,
                      flexWrap: 'wrap',
                    }}>
                      {selectedListing ? (
                        <button
                          type="button"
                          className="primary-button"
                          onClick={handleBackToListing}
                          style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '10px 20px', fontWeight: 600 }}
                        >
                          <ArrowLeft size={16} /> Quay lại chi tiết tin
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="primary-button"
                          onClick={() => setProfileOpen(false)}
                          style={{ padding: '10px 20px' }}
                        >
                          Đóng
                        </button>
                      )}

                      <button
                        type="button"
                        className="ghost-button"
                        onClick={handleCloseAll}
                        style={{ color: '#64748b' }}
                      >
                        Đóng tất cả
                      </button>
                    </div>
                  </>
                ) : (
                  <div style={{ padding: 24, borderRadius: 12, background: '#fff7ed', color: '#9a5b00', textAlign: 'center' }}>
                    <p style={{ margin: '0 0 12px', fontWeight: 600 }}>Không tìm thấy thông tin người bán từ hệ thống hoặc máy chủ từ chối truy cập.</p>
                    <button className="ghost-button" onClick={() => setProfileOpen(false)}>Đóng hồ sơ</button>
                  </div>
                )}
              </div>
            </>
          ) : null}

          {/* 9. Create / Edit Category Modal */}
          {categoryModalOpen ? (
            <>
              <div className="scrim" onClick={() => setCategoryModalOpen(false)} />
              <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="category-title" style={{ width: 540, maxWidth: 'calc(100vw - 32px)' }}>
                <div className="dialog-heading">
                  <span className="eyebrow small-eyebrow" style={{ padding: '6px 12px', fontSize: 12 }}>Danh mục sản phẩm</span>
                  <button className="ghost-button" onClick={() => setCategoryModalOpen(false)}>Đóng</button>
                </div>
                <h2 id="category-title" style={{ margin: '0 0 8px', fontSize: 22, fontWeight: 700, color: '#111827' }}>
                  {editingCategory ? `Chỉnh sửa danh mục #${editingCategory.id}` : 'Tạo danh mục sản phẩm mới'}
                </h2>
                <p style={{ margin: '0 0 16px', fontSize: 13, color: '#64748b' }}>
                  {editingCategory
                    ? 'Cập nhật tên, slug đường dẫn và trạng thái hiển thị của danh mục.'
                    : 'Thêm danh mục mới vào hệ thống chợ STU Marketplace.'}
                </p>

                <form onSubmit={handleSaveCategorySubmit}>
                  <div className="google-form-detail" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 14 }}>
                    <div className="google-form-field google-form-full" style={{ gridColumn: 'span 2' }}>
                      <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Tên danh mục *</label>
                      <input
                        type="text"
                        placeholder="Ví dụ: Đồ dùng học tập & Giáo trình"
                        value={newCategoryName}
                        onChange={(e) => {
                          setNewCategoryName(e.target.value);
                          if (!editingCategory && (!newCategorySlug || newCategorySlug === slugifyCategory(newCategoryName))) {
                            setNewCategorySlug(slugifyCategory(e.target.value));
                          }
                        }}
                        required
                        style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #d1d5db', outline: 'none' }}
                      />
                    </div>

                    <div className="google-form-field google-form-full" style={{ gridColumn: 'span 2' }}>
                      <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Slug định danh (URL) *</label>
                      <input
                        type="text"
                        placeholder="Ví dụ: do-dung-hoc-tap"
                        value={newCategorySlug}
                        onChange={(e) => setNewCategorySlug(e.target.value)}
                        required
                        style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #d1d5db', outline: 'none', fontFamily: 'monospace' }}
                      />
                    </div>

                    <div className="google-form-field google-form-full" style={{ gridColumn: 'span 2' }}>
                      <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Danh mục cha</label>
                      <select
                        value={newCategoryParentId ?? ''}
                        onChange={(e) => setNewCategoryParentId(e.target.value ? Number(e.target.value) : null)}
                        style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #d1d5db', outline: 'none', background: '#fff' }}
                      >
                        <option value="">-- Danh mục gốc (Cấp 1) --</option>
                        {categories
                          .filter((cat) => !cat.parentId && (!editingCategory || cat.id !== editingCategory.id))
                          .map((cat) => (
                            <option key={cat.id} value={cat.id}>
                              {cat.name} (#{cat.id})
                            </option>
                          ))}
                      </select>
                    </div>

                    <div className="google-form-field google-form-full" style={{ gridColumn: 'span 2', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 14px', background: '#f8fafc', borderRadius: 8, border: '1px solid #e2e8f0' }}>
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 600, color: '#0f172a' }}>Trạng thái hiển thị (On / Off)</div>
                        <div style={{ fontSize: 12, color: '#64748b' }}>Cho phép hiển thị danh mục này trên sàn giao dịch</div>
                      </div>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={newCategoryIsActive}
                          aria-label={newCategoryIsActive ? 'Tắt trạng thái hiển thị' : 'Bật trạng thái hiển thị'}
                          onClick={() => setNewCategoryIsActive(!newCategoryIsActive)}
                          title={newCategoryIsActive ? 'Gạt tắt để ẩn danh mục khỏi chợ' : 'Gạt bật để hiển thị danh mục trên chợ'}
                          style={{
                            position: 'relative',
                            display: 'inline-block',
                            width: 44,
                            height: 24,
                            backgroundColor: newCategoryIsActive ? '#10b981' : '#cbd5e1',
                            borderRadius: 12,
                            border: 'none',
                            padding: 0,
                            transition: 'background-color 0.2s ease',
                            cursor: 'pointer',
                          }}
                        >
                          <span
                            style={{
                              position: 'absolute',
                              top: 2,
                              left: newCategoryIsActive ? 22 : 2,
                              width: 20,
                              height: 20,
                              backgroundColor: '#ffffff',
                              borderRadius: '50%',
                              boxShadow: '0 1px 3px rgba(0,0,0,0.2)',
                              transition: 'left 0.2s ease',
                            }}
                          />
                        </button>
                        <span style={{ fontSize: 12, fontWeight: 600, color: newCategoryIsActive ? '#059669' : '#64748b', minWidth: 60 }}>
                          {newCategoryIsActive ? 'Hiển thị' : 'Đang ẩn'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 20 }}>
                    <button type="button" className="ghost-button" onClick={() => setCategoryModalOpen(false)} disabled={categorySubmitting}>
                      Hủy
                    </button>
                    <button
                      type="submit"
                      className="primary-button"
                      disabled={categorySubmitting || !newCategoryName.trim()}
                    >
                      {categorySubmitting ? 'Đang lưu…' : editingCategory ? 'Lưu thay đổi' : 'Tạo danh mục'}
                    </button>
                  </div>
                </form>
              </div>
            </>
          ) : null}

          {/* 10. Create Moderator Modal */}
          {modModalOpen ? (
            <>
              <div className="scrim" onClick={() => setModModalOpen(false)} />
              <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="mod-title" style={{ width: 620, maxWidth: '94vw', maxHeight: '90vh', overflowY: 'auto' }}>
                <div className="dialog-heading">
                  <span className="eyebrow small-eyebrow" style={{ padding: '6px 12px', fontSize: 12 }}>Tài khoản nội bộ</span>
                  <button className="ghost-button" onClick={() => setModModalOpen(false)}>Đóng</button>
                </div>
                <h2 id="mod-title" style={{ margin: '0 0 8px', fontSize: 22, fontWeight: 700, color: '#111827' }}>Tạo tài khoản Moderator mới</h2>
                <p style={{ margin: '0 0 16px', fontSize: 13, color: '#64748b' }}>
                  Thông tin Moderator sẽ được lưu trữ an toàn trong cơ sở dữ liệu và ghi lại nhật ký hành động của Admin.
                </p>

                {modFormError && (
                  <div style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', padding: '10px 14px', borderRadius: 8, fontSize: 13, marginBottom: 16 }}>
                    {modFormError}
                  </div>
                )}

                <form onSubmit={handleCreateModerator}>
                  <div className="google-form-detail" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 14 }}>
                    <div className="google-form-field google-form-full" style={{ gridColumn: 'span 2' }}>
                      <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Họ và tên *</label>
                      <input
                        type="text"
                        placeholder="Ví dụ: Nguyễn Văn A"
                        value={modFullName}
                        onChange={(e) => setModFullName(e.target.value)}
                        required
                        style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #d1d5db', outline: 'none' }}
                      />
                    </div>

                    <div className="google-form-field">
                      <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Email đăng nhập *</label>
                      <input
                        type="email"
                        placeholder="mod.ten@stu.test"
                        value={modEmail}
                        onChange={(e) => setModEmail(e.target.value)}
                        required
                        style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #d1d5db', outline: 'none' }}
                      />
                    </div>

                    <div className="google-form-field">
                      <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Mật khẩu đăng nhập *</label>
                      <input
                        type="password"
                        placeholder="Tối thiểu 8 ký tự"
                        value={modPassword}
                        onChange={(e) => setModPassword(e.target.value)}
                        required
                        style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #d1d5db', outline: 'none' }}
                      />
                    </div>

                    <div className="google-form-field">
                      <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Số CCCD / CMND *</label>
                      <input
                        type="text"
                        placeholder="Nhập 12 số CCCD"
                        value={modCitizenId}
                        onChange={(e) => setModCitizenId(e.target.value)}
                        required
                        style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #d1d5db', outline: 'none' }}
                      />
                    </div>

                    <div className="google-form-field">
                      <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Ngày sinh</label>
                      <input
                        type="date"
                        value={modBirthDate}
                        onChange={(e) => setModBirthDate(e.target.value)}
                        style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #d1d5db', outline: 'none' }}
                      />
                    </div>

                    <div className="google-form-field" style={{ gridColumn: 'span 2' }}>
                      <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Số điện thoại liên hệ</label>
                      <input
                        type="tel"
                        placeholder="Ví dụ: 0901234567"
                        value={modPhone}
                        onChange={(e) => setModPhone(e.target.value)}
                        style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #d1d5db', outline: 'none' }}
                      />
                    </div>

                    <div className="google-form-field google-form-full" style={{ gridColumn: 'span 2' }}>
                      <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Hộ khẩu thường trú *</label>
                      <textarea
                        rows={2}
                        placeholder="Địa chỉ thường trú ghi trên CCCD..."
                        value={modPermanentAddress}
                        onChange={(e) => setModPermanentAddress(e.target.value)}
                        required
                        style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #d1d5db', outline: 'none', resize: 'vertical' }}
                      />
                    </div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 20 }}>
                    <button type="button" className="ghost-button" onClick={() => setModModalOpen(false)} disabled={modSubmitting}>Hủy</button>
                    <button
                      type="submit"
                      className="primary-button"
                      disabled={modSubmitting}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                    >
                      {modSubmitting ? 'Đang tạo…' : 'Xác nhận tạo Moderator'}
                    </button>
                  </div>
                </form>
              </div>
            </>
          ) : null}

          {/* 11. Modal Tạo / Chỉnh sửa Gói dịch vụ (Fee Package Modal) */}
          {pkgModalOpen ? (
            <>
              <div className="scrim" onClick={() => setPkgModalOpen(false)} />
              <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="pkg-title" style={{ width: 560, maxWidth: '94vw' }}>
                <div className="dialog-heading">
                  <span className="eyebrow small-eyebrow" style={{ padding: '6px 12px', fontSize: 12 }}>Dịch vụ nền tảng</span>
                  <button className="ghost-button" onClick={() => setPkgModalOpen(false)}>Đóng</button>
                </div>
                <h2 id="pkg-title" style={{ margin: '0 0 8px', fontSize: 22, fontWeight: 700, color: '#111827' }}>
                  {editingPkg ? `Chỉnh sửa gói #${editingPkg.id}: ${editingPkg.name}` : 'Thêm gói cước dịch vụ mới'}
                </h2>
                <p style={{ margin: '0 0 16px', fontSize: 13, color: '#64748b' }}>
                  Cấu hình chi phí đăng tin ưu tiên, ghim tin sinh viên trên bảng tin STU Marketplace.
                </p>

                {pkgError && (
                  <div style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', padding: '10px 14px', borderRadius: 8, fontSize: 13, marginBottom: 16 }}>
                    {pkgError}
                  </div>
                )}

                <form onSubmit={handleSaveFeePackage}>
                  <div className="google-form-detail" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 14 }}>
                    <div className="google-form-field">
                      <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Mã gói cước (Code) *</label>
                      <input
                        type="text"
                        placeholder="Ví dụ: BOOST_3D"
                        value={pkgCode}
                        onChange={(e) => setPkgCode(e.target.value.toUpperCase())}
                        required
                        maxLength={50}
                        style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #d1d5db', outline: 'none', fontFamily: 'monospace' }}
                      />
                    </div>

                    <div className="google-form-field">
                      <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Tên gói cước dịch vụ *</label>
                      <input
                        type="text"
                        placeholder="Ví dụ: 3-Day Priority Boost"
                        value={pkgName}
                        onChange={(e) => setPkgName(e.target.value)}
                        required
                        maxLength={100}
                        style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #d1d5db', outline: 'none' }}
                      />
                    </div>

                    <div className="google-form-field google-form-full" style={{ gridColumn: 'span 2' }}>
                      <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Mô tả gói</label>
                      <textarea
                        placeholder="Ví dụ: Đẩy tin lên đầu trang và gắn nhãn nổi bật trong 3 ngày."
                        value={pkgDescription}
                        onChange={(e) => setPkgDescription(e.target.value)}
                        maxLength={255}
                        rows={2}
                        style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #d1d5db', outline: 'none', resize: 'vertical' }}
                      />
                    </div>

                    <div className="google-form-field">
                      <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Mức giá phí (VNĐ) *</label>
                      <input
                        type="number"
                        min="0"
                        step="1000"
                        placeholder="Ví dụ: 15000"
                        value={pkgPrice}
                        onChange={(e) => setPkgPrice(e.target.value === '' ? '' : Number(e.target.value))}
                        required
                        style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #d1d5db', outline: 'none' }}
                      />
                    </div>

                    <div className="google-form-field">
                      <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Thời hạn (số ngày) *</label>
                      <input
                        type="number"
                        min="1"
                        max="365"
                        placeholder="Ví dụ: 3"
                        value={pkgDurationDays}
                        onChange={(e) => {
                          const val = e.target.value === '' ? '' : Number(e.target.value);
                          setPkgDurationDays(val);
                          if (!editingPkg && (!pkgCode || pkgCode.startsWith('BOOST_'))) {
                            setPkgCode(`BOOST_${val || 7}D`);
                          }
                        }}
                        required
                        style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #d1d5db', outline: 'none' }}
                      />
                    </div>

                    <div className="google-form-field">
                      <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Độ ưu tiên hiển thị (Priority)</label>
                      <input
                        type="number"
                        min="1"
                        max="10"
                        placeholder="Cấp 1-10"
                        value={pkgPriority}
                        onChange={(e) => setPkgPriority(e.target.value === '' ? '' : Number(e.target.value))}
                        style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #d1d5db', outline: 'none' }}
                      />
                    </div>

                    <div className="google-form-field" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                      <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 8 }}>Trạng thái hoạt động</label>
                      <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 13 }}>
                        <input
                          type="checkbox"
                          checked={pkgIsActive}
                          onChange={(e) => setPkgIsActive(e.target.checked)}
                          style={{ width: 16, height: 16 }}
                        />
                        <span>Đang kích hoạt mở bán</span>
                      </label>
                    </div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 20 }}>
                    <button type="button" className="ghost-button" onClick={() => setPkgModalOpen(false)} disabled={pkgSubmitting}>
                      Hủy
                    </button>
                    <button
                      type="submit"
                      className="primary-button"
                      disabled={pkgSubmitting}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                    >
                      {pkgSubmitting ? 'Đang lưu…' : editingPkg ? 'Lưu thay đổi' : 'Tạo gói cước'}
                    </button>
                  </div>
                </form>
              </div>
            </>
          ) : null}

          {deactivateTarget ? (
            <>
              <div className="drawer-backdrop" onClick={() => setDeactivateTarget(null)} />
              <div className="drawer-panel" role="dialog" aria-modal="true" aria-labelledby="deactivate-modal-title" style={{ width: 'min(480px, 100vw)' }}>
                <div className="drawer-header">
                  <div>
                    <span className="eyebrow small-eyebrow" style={{ color: '#dc2626' }}>Xử lý tài khoản vi phạm</span>
                    <h2 id="deactivate-modal-title" style={{ margin: 0, fontSize: 18 }}>Tắt hoạt động tài khoản</h2>
                  </div>
                  <button type="button" className="icon-btn" onClick={() => setDeactivateTarget(null)} aria-label="Đóng">
                    <X size={18} />
                  </button>
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!deactivateTarget) return;
                    void handleToggleUserStatus(deactivateTarget, deactivateReason);
                  }}
                  style={{ display: 'flex', flexDirection: 'column', gap: 16, marginTop: 12 }}
                >
                  <p style={{ margin: 0, fontSize: 14, color: '#334155', lineHeight: 1.5 }}>
                    Bạn đang tắt hoạt động tài khoản của <strong>{deactivateTarget.fullName}</strong> ({deactivateTarget.email}). Tài khoản sẽ không thể đăng nhập hoặc giao dịch trên sàn STU.
                  </p>
                  <div className="google-form-field">
                    <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Lý do vi phạm</label>
                    <select
                      value={deactivateReason}
                      onChange={(e) => setDeactivateReason(e.target.value)}
                      style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #d1d5db', marginBottom: 8 }}
                    >
                      <option value="Vi phạm quy định cộng đồng STU Marketplace">Vi phạm quy định cộng đồng STU Marketplace</option>
                      <option value="Gian lận hoặc lừa đảo trong giao dịch">Gian lận hoặc lừa đảo trong giao dịch</option>
                      <option value="Đăng bán hàng hóa cấm nhiều lần">Đăng bán hàng hóa cấm nhiều lần</option>
                      <option value="Giả mạo thông tin sinh viên STU">Giả mạo thông tin sinh viên STU</option>
                    </select>
                    <input
                      type="text"
                      value={deactivateReason}
                      onChange={(e) => setDeactivateReason(e.target.value)}
                      placeholder="Nhập lý do cụ thể..."
                      style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #d1d5db', outline: 'none' }}
                    />
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                    <button type="button" className="ghost-button" onClick={() => setDeactivateTarget(null)}>
                      Hủy
                    </button>
                    <button
                      type="submit"
                      className="primary-button"
                      style={{ background: '#dc2626', borderColor: '#dc2626' }}
                      disabled={userTogglingId === deactivateTarget.id}
                    >
                      {userTogglingId === deactivateTarget.id ? 'Đang xử lý…' : 'Xác nhận tắt tài khoản'}
                    </button>
                  </div>
                </form>
              </div>
            </>
          ) : null}

        </main>
      </div>
    </div>
  );
}
