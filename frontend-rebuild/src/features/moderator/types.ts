/** Dữ liệu trang kiểm duyệt, theo DTO của listing-, moderation- và transaction-service. */

export type ItemCondition = 'NEW' | 'LIKE_NEW' | 'USED';

/** listing-service ListingResponse / ListingDetailResponse */
export interface ModListing {
  id: number;
  sellerId: number;
  title: string;
  description: string;
  price: number;
  itemCondition?: ItemCondition;
  conditionPercent?: number | null;
  status: string;
  statusReason?: string | null;
  category?: { id: number; name: string } | null;
  images?: Array<{ storageKey: string; mimeType?: string; sortOrder?: number }>;
  createdAt: string;
  updatedAt?: string;
  publishedAt?: string | null;
}

export type ReportStatus = 'PENDING' | 'INVESTIGATING' | 'RESOLVED' | 'DISMISSED';
export type ReportTargetType = 'LISTING' | 'USER' | 'COMMENT' | 'MESSAGE';
export type ResolutionAction = 'NO_ACTION' | 'WARNING_SENT' | 'CONTENT_REMOVED' | 'USER_TEMPORARILY_BANNED' | 'USER_PERMANENTLY_BANNED';

/** moderation-service ReportResponse */
export interface ReportItem {
  id: number;
  reporterId: number;
  targetType: ReportTargetType;
  targetId: number;
  reason: string;
  details?: string | null;
  evidenceImageUrl?: string | null;
  status: ReportStatus;
  assignedModeratorId?: number | null;
  resolutionAction?: ResolutionAction | null;
  resolutionNotes?: string | null;
  resolvedAt?: string | null;
  createdAt: string;
}

export type TransactionStatus = 'REQUESTED' | 'ACCEPTED' | 'CONFIRMED' | 'COMPLETED' | 'CANCELLED' | 'DISPUTED';

export interface TimelineItem {
  id: number;
  status: TransactionStatus;
  note?: string | null;
  actorId?: number | null;
  createdAt: string;
}

/** transaction-service TransactionResponse (kèm timeline) */
export interface Deal {
  id: number;
  transactionCode: string;
  listingId: number;
  buyerId: number;
  sellerId: number;
  agreedPrice: number;
  meetingLocation?: string | null;
  meetingTime?: string | null;
  status: TransactionStatus;
  cancelReason?: string | null;
  createdAt: string;
  updatedAt?: string;
  timeline?: TimelineItem[];
}

export type PenaltyType = 'WARNING' | 'TEMPORARY_BAN' | 'PERMANENT_BAN';

export interface Penalty {
  id: number;
  userId: number;
  reportId?: number | null;
  penaltyType: PenaltyType;
  reason?: string | null;
  durationDays?: number | null;
  createdAt: string;
}

export type KeywordSeverity = 'AUTO_REJECT' | 'FLAG_FOR_REVIEW';

export interface Keyword {
  id: number;
  keyword: string;
  category?: string | null;
  severity: KeywordSeverity;
  isActive: boolean;
  createdAt?: string;
}

export interface KeywordPayload {
  keyword: string;
  category?: string;
  severity: KeywordSeverity;
  isActive?: boolean;
}

export interface CheckTextResult {
  clean: boolean;
  flaggedKeywords: string[];
  severity?: KeywordSeverity | null;
  suggestedAction?: 'PASS' | 'FLAG_FOR_REVIEW' | 'AUTO_REJECT' | string | null;
}

/** Một trang dữ liệu kèm tổng số trên server (số chờ không đếm trên trang đang tải). */
export interface Slice<T> { items: T[]; total: number }
