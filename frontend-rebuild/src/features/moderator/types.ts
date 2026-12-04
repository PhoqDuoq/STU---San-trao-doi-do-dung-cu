/**
 * Data contracts, domain models, and enums for the STU Marketplace Moderator Workspace.
 * Conforms to the functional tree of "WEB HỖ TRỢ VIỆC TRAO ĐỔI ĐỒ DÙNG CŨ CỦA SINH VIÊN TRƯỜNG STU".
 */

// ==========================================
// 1. Listing Moderation
// ==========================================

export type ListingStatus = 'PENDING_REVIEW' | 'PUBLISHED' | 'REJECTED' | 'HIDDEN' | 'SOLD';
export type ItemCondition = 'NEW' | 'LIKE_NEW' | 'USED';

export interface ListingImageItem {
  id: number;
  storageKey: string;
  mimeType: string;
  sortOrder: number;
}

export interface ListingStatusHistoryItem {
  id: number;
  status: ListingStatus;
  reason?: string | null;
  actorId?: number | null;
  createdAt: string;
}

export interface ListingModerationItem {
  id: number;
  sellerId: number;
  sellerName?: string;
  sellerEmail?: string;
  sellerStudentCode?: string;
  categoryId?: number;
  categoryName?: string;
  title: string;
  description: string;
  price: number;
  itemCondition: ItemCondition;
  conditionPercent?: number | null;
  status: ListingStatus;
  rejectReason?: string | null;
  publishedAt?: string | null;
  createdAt: string;
  updatedAt?: string;
  images: ListingImageItem[];
  statusHistory?: ListingStatusHistoryItem[];
}

export interface ModerateListingPayload {
  status: 'PUBLISHED' | 'REJECTED';
  reason?: string;
}

export interface ListingFilter {
  status?: ListingStatus | 'ALL';
  keyword?: string;
  categoryId?: number;
  page?: number;
  size?: number;
}

// ==========================================
// 2. Student Verification
// ==========================================

export type StudentVerificationStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export type VerificationMethod = 'MANUAL_REVIEW' | 'INSTITUTION_API';

export interface StudentVerificationItem {
  id: number;
  userId: number;
  userEmail: string;
  fullName?: string;
  studentCode: string;
  faculty?: string;
  department?: string;
  method: VerificationMethod | string;
  evidenceReference: string;
  status: StudentVerificationStatus;
  note?: string | null;
  reviewedBy?: number | null;
  reviewedByName?: string | null;
  reviewedAt?: string | null;
  createdAt: string;
}

export interface ReviewVerificationPayload {
  status: 'APPROVED' | 'REJECTED';
  note?: string;
}

// ==========================================
// 3. Transaction Supervision & Disputes
// ==========================================

export type TransactionStatus =
  | 'REQUESTED'
  | 'ACCEPTED'
  | 'CONFIRMED'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'DISPUTED';

export type TransactionType = 'BUY_SELL' | 'EXCHANGE' | 'GIVEAWAY';

export interface TransactionTimelineItem {
  id: number;
  transactionId: number;
  status: TransactionStatus;
  note?: string | null;
  actorId?: number | null;
  actorRole?: string | null;
  createdAt: string;
}

export interface DisputeTransactionItem {
  id: number;
  transactionCode: string;
  listingId: number;
  listingTitle?: string;
  listingPrice?: number;
  listingImageUrl?: string;
  buyerId: number;
  buyerName?: string;
  buyerStudentCode?: string;
  sellerId: number;
  sellerName?: string;
  sellerStudentCode?: string;
  agreedPrice: number;
  status: TransactionStatus;
  transactionType?: TransactionType;
  meetingLocation?: string | null;
  meetingTime?: string | null;
  cancelReason?: string | null;
  disputeReason?: string | null;
  disputeInitiatorId?: number | null;
  resolutionNotes?: string | null;
  resolvedBy?: number | null;
  resolvedAt?: string | null;
  createdAt: string;
  updatedAt?: string;
  timeline?: TransactionTimelineItem[];
}

export interface ResolveDisputePayload {
  action: 'CANCEL' | 'RESOLVE' | 'REFUND';
  reason: string;
}

// ==========================================
// 4. Reports & Sanctions (Penalties)
// ==========================================

export type ReportStatus = 'PENDING' | 'INVESTIGATING' | 'RESOLVED' | 'DISMISSED';
export type ReportTargetType = 'LISTING' | 'USER' | 'COMMENT' | 'MESSAGE';
export type ReportReason =
  | 'SPAM'
  | 'PROHIBITED_GOODS'
  | 'FRAUD_SCAM'
  | 'OFFENSIVE_CONTENT'
  | 'INAPPROPRIATE_BEHAVIOR'
  | 'OTHER';

export type ResolutionAction =
  | 'NO_ACTION'
  | 'WARNING_SENT'
  | 'CONTENT_REMOVED'
  | 'USER_TEMPORARILY_BANNED'
  | 'USER_PERMANENTLY_BANNED';

export interface ReportItem {
  id: number;
  reporterId: number;
  reporterName?: string;
  targetType: ReportTargetType;
  targetId: number;
  targetTitle?: string;
  reportedUserId?: number;
  reportedUserName?: string;
  reason: ReportReason;
  details?: string | null;
  evidenceImageUrl?: string | null;
  status: ReportStatus;
  assignedModeratorId?: number | null;
  assignedModeratorName?: string | null;
  resolutionAction?: ResolutionAction | null;
  resolutionNotes?: string | null;
  resolvedAt?: string | null;
  createdAt: string;
}

export type PenaltyType = 'WARNING' | 'TEMPORARY_BAN' | 'PERMANENT_BAN';

export interface PenaltyItem {
  id: number;
  userId: number;
  userName?: string;
  reportId?: number | null;
  penaltyType: PenaltyType;
  reason: string;
  durationDays?: number | null;
  issuedBy: number;
  issuedByName?: string;
  expiresAt?: string | null;
  createdAt: string;
}

export interface IssuePenaltyPayload {
  userId: number;
  reportId?: number | null;
  penaltyType: PenaltyType;
  reason: string;
  durationDays?: number | null;
}

export interface ReportFilter {
  status?: ReportStatus | 'ALL';
  targetType?: ReportTargetType | 'ALL';
  page?: number;
  size?: number;
}

// ==========================================
// 5. Forbidden Keywords
// ==========================================

export type KeywordSeverity = 'AUTO_REJECT' | 'FLAG_FOR_REVIEW';

export interface ForbiddenKeywordItem {
  id: number;
  keyword: string;
  category?: string | null;
  severity: KeywordSeverity;
  isActive: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface CreateKeywordPayload {
  keyword: string;
  category?: string;
  severity: KeywordSeverity;
  isActive?: boolean;
}

export interface UpdateKeywordPayload {
  keyword?: string;
  category?: string;
  severity?: KeywordSeverity;
  isActive?: boolean;
}

export interface CheckTextResult {
  clean: boolean;
  flaggedKeywords: string[];
  severity?: KeywordSeverity | null;
  suggestedAction?: string | null;
}

// ==========================================
// 6. Moderation Audit Logs
// ==========================================

export type AuditActionType =
  | 'APPROVE_LISTING'
  | 'REJECT_LISTING'
  | 'APPROVE_VERIFICATION'
  | 'REJECT_VERIFICATION'
  | 'ASSIGN_REPORT'
  | 'RESOLVE_REPORT'
  | 'DISMISS_REPORT'
  | 'ISSUE_PENALTY'
  | 'LOCK_ACCOUNT'
  | 'UNLOCK_ACCOUNT'
  | 'CREATE_KEYWORD'
  | 'UPDATE_KEYWORD'
  | 'DELETE_KEYWORD'
  | 'RESOLVE_DISPUTE'
  | string;

export type AuditTargetType =
  | 'LISTING'
  | 'USER'
  | 'STUDENT_VERIFICATION'
  | 'REPORT'
  | 'TRANSACTION'
  | 'KEYWORD'
  | 'SYSTEM'
  | string;

export interface ModerationAuditLogItem {
  id: number;
  moderatorId: number;
  moderatorName?: string;
  actionType: AuditActionType;
  targetType: AuditTargetType;
  targetId: number;
  targetName?: string;
  reason?: string | null;
  createdAt: string;
}

export interface AuditLogFilter {
  moderatorId?: number;
  targetType?: string;
  actionType?: string;
  keyword?: string;
  page?: number;
  size?: number;
}

// ==========================================
// 7. Workspace Metrics Summary
// ==========================================

export interface ModeratorMetrics {
  pendingListings: number;
  pendingVerifications: number;
  activeDisputes: number;
  pendingReports: number;
  totalKeywords: number;
  actionsToday: number;
}

// ==========================================
// 8. Human-Readable Vietnamese Display Labels
// ==========================================

export const LISTING_STATUS_LABELS: Record<ListingStatus, string> = {
  PENDING_REVIEW: 'Chờ duyệt',
  PUBLISHED: 'Đang hiển thị',
  REJECTED: 'Từ chối',
  HIDDEN: 'Đã ẩn',
  SOLD: 'Đã bán',
};

export const ITEM_CONDITION_LABELS: Record<ItemCondition, string> = {
  NEW: 'Mới 100%',
  LIKE_NEW: 'Như mới (90-99%)',
  USED: 'Đã qua sử dụng',
};

export const STUDENT_VERIFICATION_STATUS_LABELS: Record<StudentVerificationStatus, string> = {
  PENDING: 'Chờ đối soát',
  APPROVED: 'Đã xác thực',
  REJECTED: 'Đã từ chối',
};

export const TRANSACTION_STATUS_LABELS: Record<TransactionStatus, string> = {
  REQUESTED: 'Đã yêu cầu',
  ACCEPTED: 'Đã chấp nhận',
  CONFIRMED: 'Đã chốt hẹn',
  COMPLETED: 'Hoàn tất',
  CANCELLED: 'Đã hủy',
  DISPUTED: 'Đang khiếu nại',
};

export const REPORT_STATUS_LABELS: Record<ReportStatus, string> = {
  PENDING: 'Chờ xử lý',
  INVESTIGATING: 'Đang điều tra',
  RESOLVED: 'Đã giải quyết',
  DISMISSED: 'Đã bác bỏ',
};

export const REPORT_TARGET_TYPE_LABELS: Record<ReportTargetType, string> = {
  LISTING: 'Tin đăng',
  USER: 'Tài khoản người dùng',
  COMMENT: 'Bình luận',
  MESSAGE: 'Tin nhắn hội thoại',
};

export const REPORT_REASON_LABELS: Record<ReportReason, string> = {
  SPAM: 'Spam, tin rác trùng lặp',
  PROHIBITED_GOODS: 'Hàng cấm / Vũ khí / Đề thi trái phép',
  FRAUD_SCAM: 'Lừa đảo, gian lận cọc / không giao hàng',
  OFFENSIVE_CONTENT: 'Nội dung thô tục, xúc phạm người khác',
  INAPPROPRIATE_BEHAVIOR: 'Hành vi không phù hợp trong giao dịch',
  OTHER: 'Lý do khác',
};

export const RESOLUTION_ACTION_LABELS: Record<ResolutionAction, string> = {
  NO_ACTION: 'Không xử lý thêm',
  WARNING_SENT: 'Gửi cảnh cáo nhắc nhở',
  CONTENT_REMOVED: 'Gỡ bỏ nội dung vi phạm',
  USER_TEMPORARILY_BANNED: 'Tạm khóa tài khoản (7 ngày)',
  USER_PERMANENTLY_BANNED: 'Khóa tài khoản vĩnh viễn',
};

export const PENALTY_TYPE_LABELS: Record<PenaltyType, string> = {
  WARNING: 'Cảnh cáo',
  TEMPORARY_BAN: 'Tạm khóa tài khoản',
  PERMANENT_BAN: 'Khóa vĩnh viễn',
};

export const KEYWORD_SEVERITY_LABELS: Record<KeywordSeverity, string> = {
  AUTO_REJECT: 'Tự động từ chối tin (Auto Reject)',
  FLAG_FOR_REVIEW: 'Gắn cờ chờ kiểm duyệt (Flag for Review)',
};
