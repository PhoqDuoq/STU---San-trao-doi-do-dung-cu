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

export type AdminSectionKey =
  | 'overview'
  | 'users'
  | 'categories'
  | 'audit-logs'
  | 'billing'
  | 'languages';
