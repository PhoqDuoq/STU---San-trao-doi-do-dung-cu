export interface PageData<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  last?: boolean;
}

/** identity-service UserProfileResponse */
export interface AdminUserRow {
  id: number;
  email: string;
  fullName: string;
  studentCode?: string | null;
  phone?: string | null;
  avatarUrl?: string | null;
  citizenId?: string | null;
  verificationStatus?: string;
  accountStatus: string;
  roles?: string[];
  createdAt?: string;
}

/** listing-service CategoryDto */
export interface AdminCategoryRow {
  id: number;
  name: string;
  slug: string;
  parentId?: number | null;
  isActive: boolean;
  createdAt?: string;
}

/** billing-service InvoiceResponse */
export interface AdminInvoiceRow {
  id: number;
  invoiceCode?: string;
  userId?: number;
  listingId?: number;
  packageId?: number;
  packageCode?: string;
  packageName?: string;
  durationDays?: number;
  amount?: number;
  status?: string;
  createdAt?: string;
  paidAt?: string;
}

/** billing-service FeePackageResponse */
export interface AdminPackageRow {
  id: number;
  packageCode?: string;
  name: string;
  description?: string;
  price: number;
  durationDays?: number;
  isActive?: boolean;
  createdAt?: string;
}

/** moderation-service ModerationAuditLogResponse */
export interface AdminAuditLogRow {
  id: number;
  moderatorId?: number;
  actionType?: string;
  targetType?: string;
  targetId?: number;
  reason?: string;
  createdAt?: string;
}

/** identity-service AccountAuditLogResponse */
export interface AccountAuditLogRow {
  id: number;
  actorId?: number;
  actorEmail?: string;
  actorRole?: string;
  targetUserId?: number;
  targetEmail?: string;
  targetRole?: string;
  actionType?: string;
  details?: string;
  createdAt?: string;
}

/** listing-service ListingResponse (phần trang quản trị dùng) */
export interface AdminListingRow {
  id: number;
  sellerId: number;
  title: string;
  price: number;
  status: string;
  statusReason?: string | null;
  category?: { id: number; name: string } | null;
  images?: Array<{ storageKey: string }>;
  createdAt?: string;
  publishedAt?: string | null;
}

/** GET /api/v1/listings/admin/stats */
export interface ListingStats {
  days: number;
  byStatus: Record<string, number>;
  byCategory: Array<{ categoryId: number; name: string; active: boolean; count: number }>;
  bySeller: Array<{ sellerId: number; count: number }>;
  daily: Array<{ date: string; approved: number; rejected: number }>;
  byModerator: Array<{ moderatorId: number; reviewed: number; lastReviewedAt: string }>;
  approvalByCategory: Array<{ categoryId: number; name: string; approved: number; rejected: number }>;
}

/** GET /api/v1/moderation/reports/stats */
export interface ReportStats {
  days: number;
  byStatus: Record<string, number>;
  daily: Array<{ date: string; resolved: number }>;
  byModerator: Array<{ moderatorId: number; resolved: number; lastResolvedAt: string }>;
}

/** GET /api/v1/listings/admin/moderation-logs */
export interface ListingLogRow {
  id: number;
  listingId: number;
  listingTitle: string;
  fromStatus?: string;
  toStatus: string;
  actorId: number;
  reason?: string;
  createdAt: string;
}

export type AdminSectionKey =
  | 'overview'
  | 'users'
  | 'staff'
  | 'listings'
  | 'categories'
  | 'packages'
  | 'audit-logs'
  | 'billing'
  | 'cleanup'
  | 'languages'
  | 'appearance';
