/**
 * Rich mock data and in-memory simulated store for STU Marketplace Moderator Workspace.
 * Reflects authentic STU student life (Calculus textbook, STU blue lab coat, Casio fx-580VN X,
 * drafting instruments, reports, keywords, and audit trail).
 *
 * Supports real state mutation in memory so moderator actions persist across tab switches.
 */

import type {
  CheckTextResult,
  CreateKeywordPayload,
  DisputeTransactionItem,
  ForbiddenKeywordItem,
  IssuePenaltyPayload,
  ListingFilter,
  ListingModerationItem,
  ListingStatus,
  ModerationAuditLogItem,
  ModeratorMetrics,
  PenaltyItem,
  ReportFilter,
  ReportItem,
  StudentVerificationItem,
  UpdateKeywordPayload,
} from './types';

// ==========================================
// Initial Seed Data (Immutable templates)
// ==========================================

const INITIAL_LISTINGS: ListingModerationItem[] = [
  {
    id: 101,
    sellerId: 10,
    sellerName: 'Nguyễn Thành Long',
    sellerEmail: 'long.nt.dh52002010@stu.edu.vn',
    sellerStudentCode: 'DH52002010',
    categoryId: 1,
    categoryName: 'Giáo trình & Sách học tập',
    title: 'Giáo trình Giải tích 1 & 2 - ĐH Sài Gòn & STU (bản in chuẩn)',
    description:
      'Giáo trình Giải tích 1 và 2 bản in chuẩn trường ĐH Sài Gòn & STU, có sẵn ghi chú bài tập mẫu và đề cương ôn tập thi kết thúc học phần. Sách còn lành lặn 88%, không bị mất trang, bao bìa kiếng cẩn thận.',
    price: 45000,
    itemCondition: 'USED',
    conditionPercent: 88,
    status: 'PENDING_REVIEW',
    createdAt: '2026-11-23T08:30:00Z',
    images: [
      { id: 1, storageKey: 'uploads/mock/giai_tich_stu.jpg', mimeType: 'image/jpeg', sortOrder: 1 },
      { id: 2, storageKey: 'uploads/mock/giai_tich_stu_page.jpg', mimeType: 'image/jpeg', sortOrder: 2 },
    ],
    statusHistory: [
      { id: 1, status: 'PENDING_REVIEW', reason: 'Sinh viên gửi yêu cầu đăng tin', actorId: 10, createdAt: '2026-11-23T08:30:00Z' },
    ],
  },
  {
    id: 102,
    sellerId: 12,
    sellerName: 'Trần Thị Thu Hà',
    sellerEmail: 'ha.ttt.dh52103401@stu.edu.vn',
    sellerStudentCode: 'DH52103401',
    categoryId: 4,
    categoryName: 'Đồng phục & Phụ kiện STU',
    title: 'Áo blouse thực hành phòng thí nghiệm STU (Size L)',
    description:
      'Áo blouse trắng có thêu logo Đại học Công nghệ Sài Gòn (STU) bên ngực trái. Chỉ mặc qua 3 buổi thực hành Hóa lý, áo đã giặt ủi sạch sẽ, thơm tho, cúc áo còn đầy đủ, không dính hóa chất hay ố vàng.',
    price: 60000,
    itemCondition: 'LIKE_NEW',
    conditionPercent: 95,
    status: 'PENDING_REVIEW',
    createdAt: '2026-11-23T09:15:00Z',
    images: [
      { id: 3, storageKey: 'uploads/mock/ao_blouse_stu.jpg', mimeType: 'image/jpeg', sortOrder: 1 },
    ],
    statusHistory: [
      { id: 2, status: 'PENDING_REVIEW', reason: 'Sinh viên gửi yêu cầu đăng tin', actorId: 12, createdAt: '2026-11-23T09:15:00Z' },
    ],
  },
  {
    id: 103,
    sellerId: 15,
    sellerName: 'Lê Minh Tuấn',
    sellerEmail: 'tuan.lm.dh52204599@stu.edu.vn',
    sellerStudentCode: 'DH52204599',
    categoryId: 2,
    categoryName: 'Thiết bị & Đồ dùng học tập',
    title: 'Máy tính cầm tay Casio fx-580VN X nguyên tem Bitex',
    description:
      'Máy tính Casio fx-580VN X bản chính hãng Bitex phân phối, còn nguyên tem bảo hành 6 tháng. Đầy đủ nắp trượt, màn hình sáng rõ không điểm chết, phím bấm nhạy, pin trâu dùng tốt cho môn Xác suất thống kê & Đại số tuyến tính.',
    price: 420000,
    itemCondition: 'LIKE_NEW',
    conditionPercent: 98,
    status: 'PENDING_REVIEW',
    createdAt: '2026-11-23T10:00:00Z',
    images: [
      { id: 4, storageKey: 'uploads/mock/casio_580_stu.jpg', mimeType: 'image/jpeg', sortOrder: 1 },
      { id: 5, storageKey: 'uploads/mock/casio_580_back.jpg', mimeType: 'image/jpeg', sortOrder: 2 },
    ],
    statusHistory: [
      { id: 3, status: 'PENDING_REVIEW', reason: 'Sinh viên gửi yêu cầu đăng tin', actorId: 15, createdAt: '2026-11-23T10:00:00Z' },
    ],
  },
  {
    id: 104,
    sellerId: 18,
    sellerName: 'Võ Hoàng Phúc',
    sellerEmail: 'phuc.vh.dh52009812@stu.edu.vn',
    sellerStudentCode: 'DH52009812',
    categoryId: 2,
    categoryName: 'Thiết bị & Đồ dùng học tập',
    title: 'Thước chữ T 80cm vẽ kỹ thuật Cơ khí & Kiến trúc STU',
    description:
      'Thước chữ T chất liệu mica trong suốt chuyên dùng làm đồ án Vẽ kỹ thuật và Kiến trúc dân dụng STU. Chiều dài 80cm viền thẳng đẹp không bị mẻ cạnh.',
    price: 75000,
    itemCondition: 'LIKE_NEW',
    conditionPercent: 92,
    status: 'REJECTED',
    rejectReason: 'Ảnh chụp bị mờ nhạt, thiếu góc cạnh số đo vạch chia centimet và thông tin điểm hẹn giao dịch chưa rõ ràng.',
    createdAt: '2026-11-22T14:20:00Z',
    images: [
      { id: 6, storageKey: 'uploads/mock/thuoc_chu_t.jpg', mimeType: 'image/jpeg', sortOrder: 1 },
    ],
    statusHistory: [
      { id: 4, status: 'PENDING_REVIEW', reason: 'Sinh viên gửi yêu cầu', actorId: 18, createdAt: '2026-11-22T14:20:00Z' },
      { id: 5, status: 'REJECTED', reason: 'Ảnh chụp bị mờ nhạt, thiếu góc cạnh số đo vạch chia centimet và thông tin điểm hẹn giao dịch chưa rõ ràng.', actorId: 1, createdAt: '2026-11-22T16:00:00Z' },
    ],
  },
  {
    id: 105,
    sellerId: 20,
    sellerName: 'Đỗ Tuấn Hưng',
    sellerEmail: 'hung.dt.dh52108877@stu.edu.vn',
    sellerStudentCode: 'DH52108877',
    categoryId: 3,
    categoryName: 'Thiết bị điện tử & CNTT',
    title: 'Chuột quang chơi game Logitech G102 Lightsync RGB',
    description:
      'Chuột Logitech G102 Lightsync màu đen, led RGB hoạt động bình thường, không bị lỗi double-click, dây bọc dù chắc chắn. Phù hợp làm đồ án IT hoặc giải trí sau giờ học.',
    price: 190000,
    itemCondition: 'USED',
    conditionPercent: 85,
    status: 'PUBLISHED',
    publishedAt: '2026-11-22T11:00:00Z',
    createdAt: '2026-11-22T10:30:00Z',
    images: [
      { id: 7, storageKey: 'uploads/mock/chuot_g102.jpg', mimeType: 'image/jpeg', sortOrder: 1 },
    ],
    statusHistory: [
      { id: 6, status: 'PENDING_REVIEW', reason: 'Sinh viên đăng bài', actorId: 20, createdAt: '2026-11-22T10:30:00Z' },
      { id: 7, status: 'PUBLISHED', reason: 'Đạt chuẩn nội dung', actorId: 1, createdAt: '2026-11-22T11:00:00Z' },
    ],
  },
  {
    id: 106,
    sellerId: 22,
    sellerName: 'Phan Bảo Nam',
    sellerEmail: 'nam.pb.dh51907722@stu.edu.vn',
    sellerStudentCode: 'DH51907722',
    categoryId: 1,
    categoryName: 'Giáo trình & Sách học tập',
    title: 'Combo 3 tập vở bài tập Cơ học kết cấu & Sức bền vật liệu STU',
    description:
      'Tổng hợp bài giải chi tiết môn Sức bền vật liệu 1, 2 và Cơ học kết cấu do cựu sinh viên Kỹ thuật công trình STU biên soạn. Kèm file đề thi các năm trước để ôn tập.',
    price: 35000,
    itemCondition: 'USED',
    conditionPercent: 80,
    status: 'PENDING_REVIEW',
    createdAt: '2026-11-24T07:15:00Z',
    images: [
      { id: 8, storageKey: 'uploads/mock/suc_ben_vat_lieu.jpg', mimeType: 'image/jpeg', sortOrder: 1 },
    ],
    statusHistory: [
      { id: 8, status: 'PENDING_REVIEW', reason: 'Sinh viên đăng bài', actorId: 22, createdAt: '2026-11-24T07:15:00Z' },
    ],
  },
];

const INITIAL_VERIFICATIONS: StudentVerificationItem[] = [
  {
    id: 201,
    userId: 31,
    userEmail: 'an.nguyen.dh52001234@stu.edu.vn',
    fullName: 'Nguyễn Văn An',
    studentCode: 'DH52001234',
    faculty: 'Công nghệ thông tin',
    department: 'Kỹ thuật phần mềm',
    method: 'MANUAL_REVIEW',
    evidenceReference: 'uploads/mock/the_sv_DH52001234.jpg',
    status: 'PENDING',
    createdAt: '2026-11-23T11:30:00Z',
  },
  {
    id: 202,
    userId: 32,
    userEmail: 'mai.tran.dh52105678@stu.edu.vn',
    fullName: 'Trần Thị Mai',
    studentCode: 'DH52105678',
    faculty: 'Quản trị kinh doanh',
    department: 'Marketing thương mại',
    method: 'MANUAL_REVIEW',
    evidenceReference: 'uploads/mock/the_sv_DH52105678.jpg',
    status: 'PENDING',
    createdAt: '2026-11-23T14:45:00Z',
  },
  {
    id: 203,
    userId: 33,
    userEmail: 'nam.le.dh51909876@stu.edu.vn',
    fullName: 'Lê Hoàng Nam',
    studentCode: 'DH51909876',
    faculty: 'Điện - Điện tử',
    department: 'Hệ thống năng lượng & Viễn thông',
    method: 'MANUAL_REVIEW',
    evidenceReference: 'uploads/mock/the_sv_DH51909876.jpg',
    status: 'APPROVED',
    reviewedBy: 1,
    reviewedByName: 'Kiểm duyệt viên STU #1',
    reviewedAt: '2026-11-22T15:00:00Z',
    note: 'Thông tin MSSV và hình ảnh thẻ sinh viên STU hợp lệ, rõ ràng.',
    createdAt: '2026-11-22T09:00:00Z',
  },
  {
    id: 204,
    userId: 34,
    userEmail: 'bao.pham.dh52203456@stu.edu.vn',
    fullName: 'Phạm Quốc Bảo',
    studentCode: 'DH52203456',
    faculty: 'Kỹ thuật Công trình',
    department: 'Xây dựng dân dụng',
    method: 'MANUAL_REVIEW',
    evidenceReference: 'uploads/mock/the_sv_DH52203456.jpg',
    status: 'REJECTED',
    reviewedBy: 1,
    reviewedByName: 'Kiểm duyệt viên STU #1',
    reviewedAt: '2026-11-22T16:30:00Z',
    note: 'Ảnh thẻ sinh viên bị chói sáng, không nhìn rõ mã số sinh viên và dấu mộc nhà trường.',
    createdAt: '2026-11-22T10:10:00Z',
  },
];

const INITIAL_DISPUTES: DisputeTransactionItem[] = [
  {
    id: 301,
    transactionCode: 'TX-STU-202611-0089',
    listingId: 107,
    listingTitle: 'Bộ compa và thước vẽ kỹ thuật Rotring chuyên dụng',
    listingPrice: 180000,
    agreedPrice: 180000,
    buyerId: 41,
    buyerName: 'Nguyễn Thành Đạt',
    buyerStudentCode: 'DH52101111',
    sellerId: 42,
    sellerName: 'Trịnh Quốc Thắng',
    sellerStudentCode: 'DH52002222',
    status: 'DISPUTED',
    transactionType: 'BUY_SELL',
    meetingLocation: 'Căn tin Khu A - Trường ĐH Công nghệ Sài Gòn (180 Cao Lỗ)',
    meetingTime: '2026-11-23 10:30',
    disputeReason:
      'Người bán giao thiếu 2 đầu bút kim 0.5mm và thước tỷ lệ đã gãy nứt nhưng không thông báo trước. Người mua yêu cầu hủy giao dịch và hoàn tiền cọc.',
    disputeInitiatorId: 41,
    createdAt: '2026-11-23T08:00:00Z',
    updatedAt: '2026-11-23T11:45:00Z',
    timeline: [
      { id: 1, transactionId: 301, status: 'REQUESTED', note: 'Người mua gửi yêu cầu giao dịch', actorId: 41, actorRole: 'BUYER', createdAt: '2026-11-23T08:00:00Z' },
      { id: 2, transactionId: 301, status: 'CONFIRMED', note: 'Hai bên chốt địa điểm gặp tại Căn tin Khu A', actorId: 42, actorRole: 'SELLER', createdAt: '2026-11-23T09:00:00Z' },
      { id: 3, transactionId: 301, status: 'DISPUTED', note: 'Người mua khiếu nại: Hàng không đúng mô tả, thiếu phụ kiện', actorId: 41, actorRole: 'BUYER', createdAt: '2026-11-23T11:45:00Z' },
    ],
  },
  {
    id: 302,
    transactionCode: 'TX-STU-202611-0094',
    listingId: 108,
    listingTitle: 'Sách Lập trình Hướng đối tượng Java căn bản',
    listingPrice: 50000,
    agreedPrice: 50000,
    buyerId: 43,
    buyerName: 'Lý Ánh Nguyệt',
    buyerStudentCode: 'DH52207711',
    sellerId: 44,
    sellerName: 'Huỳnh Gia Bảo',
    sellerStudentCode: 'DH52003344',
    status: 'DISPUTED',
    transactionType: 'BUY_SELL',
    meetingLocation: 'Sảnh G - Tòa nhà điều hành STU',
    meetingTime: '2026-11-23 15:00',
    disputeReason:
      'Người bán trễ hẹn hơn 1 tiếng không báo trước, sau đó từ chối cho kiểm tra sách trước khi nhận tiền. Thái độ thách thức, thiếu lịch sự.',
    disputeInitiatorId: 43,
    createdAt: '2026-11-23T13:00:00Z',
    updatedAt: '2026-11-23T16:20:00Z',
    timeline: [
      { id: 4, transactionId: 302, status: 'REQUESTED', note: 'Người mua tạo đơn giao dịch', actorId: 43, actorRole: 'BUYER', createdAt: '2026-11-23T13:00:00Z' },
      { id: 5, transactionId: 302, status: 'CONFIRMED', note: 'Hẹn gặp tại Sảnh G STU', actorId: 44, actorRole: 'SELLER', createdAt: '2026-11-23T13:30:00Z' },
      { id: 6, transactionId: 302, status: 'DISPUTED', note: 'Người mua khiếu nại: Không trung thực giờ hẹn và từ chối kiểm tra hàng', actorId: 43, actorRole: 'BUYER', createdAt: '2026-11-23T16:20:00Z' },
    ],
  },
  {
    id: 303,
    transactionCode: 'TX-STU-202611-0072',
    listingId: 105,
    listingTitle: 'Chuột quang chơi game Logitech G102 Lightsync RGB',
    listingPrice: 190000,
    agreedPrice: 180000,
    buyerId: 45,
    buyerName: 'Đặng Thanh Tâm',
    buyerStudentCode: 'DH52109922',
    sellerId: 20,
    sellerName: 'Đỗ Tuấn Hưng',
    sellerStudentCode: 'DH52108877',
    status: 'CONFIRMED',
    transactionType: 'BUY_SELL',
    meetingLocation: 'Thư viện STU - Tầng 2 Khu tự học',
    meetingTime: '2026-11-24 14:00',
    createdAt: '2026-11-24T08:30:00Z',
    updatedAt: '2026-11-24T09:10:00Z',
  },
];

const INITIAL_REPORTS: ReportItem[] = [
  {
    id: 401,
    reporterId: 51,
    reporterName: 'Vũ Minh Đức (DH52003311)',
    targetType: 'LISTING',
    targetId: 991,
    targetTitle: 'Dao bấm thể thao bỏ túi đa năng vỏ kim loại',
    reason: 'PROHIBITED_GOODS',
    details: 'Nghi ngờ bán vũ khí / dao nhọn nguy hiểm bị nghiêm cấm trong khuôn viên trường đại học STU.',
    evidenceImageUrl: 'uploads/mock/report_dao_the.jpg',
    status: 'PENDING',
    createdAt: '2026-11-23T17:10:00Z',
  },
  {
    id: 402,
    reporterId: 52,
    reporterName: 'Lê Thùy Dung (DH52104455)',
    targetType: 'USER',
    targetId: 42,
    targetTitle: 'Trịnh Quốc Thắng',
    reportedUserId: 42,
    reportedUserName: 'Trịnh Quốc Thắng',
    reason: 'FRAUD_SCAM',
    details: 'Yêu cầu chuyển khoản đặt cọc tiền đồ án môn học 100k rồi chặn toàn bộ tài khoản Facebook và Zalo của người mua.',
    evidenceImageUrl: 'uploads/mock/evidence_scam_chat.png',
    status: 'INVESTIGATING',
    assignedModeratorId: 1,
    assignedModeratorName: 'Kiểm duyệt viên STU #1',
    createdAt: '2026-11-23T18:25:00Z',
  },
  {
    id: 403,
    reporterId: 53,
    reporterName: 'Trần Gia Huy (DH51901199)',
    targetType: 'LISTING',
    targetId: 992,
    targetTitle: 'Đáp án trắc nghiệm đề thi cuối kỳ môn Kiến trúc máy tính',
    reason: 'SPAM',
    details: 'Spam 5 tin giống hệt nhau trong 10 phút, buôn bán tài liệu kiểm tra vi phạm quy chế học vụ trường.',
    status: 'RESOLVED',
    assignedModeratorId: 1,
    assignedModeratorName: 'Kiểm duyệt viên STU #1',
    resolutionAction: 'CONTENT_REMOVED',
    resolutionNotes: 'Đã gỡ bỏ toàn bộ tin đăng vi phạm quy chế thi cử và gửi thông báo cảnh cáo sinh viên.',
    resolvedAt: '2026-11-23T19:40:00Z',
    createdAt: '2026-11-23T18:50:00Z',
  },
  {
    id: 404,
    reporterId: 54,
    reporterName: 'Nguyễn Bích Ngọc (DH52206688)',
    targetType: 'COMMENT',
    targetId: 881,
    targetTitle: 'Bình luận dưới tin Balo laptop chống sốc STU',
    reason: 'OFFENSIVE_CONTENT',
    details: 'Dùng từ ngữ thô tục, chửi bới và xúc phạm cá nhân người bán khi trả giá không thành công.',
    status: 'PENDING',
    createdAt: '2026-11-24T08:05:00Z',
  },
];

const INITIAL_PENALTIES: PenaltyItem[] = [
  {
    id: 501,
    userId: 42,
    userName: 'Trịnh Quốc Thắng',
    reportId: 402,
    penaltyType: 'TEMPORARY_BAN',
    reason: 'Hành vi gian lận tiền đặt cọc và không giao hàng cho sinh viên',
    durationDays: 7,
    issuedBy: 1,
    issuedByName: 'Kiểm duyệt viên STU #1',
    expiresAt: '2026-11-30T18:30:00Z',
    createdAt: '2026-11-23T18:30:00Z',
  },
  {
    id: 502,
    userId: 60,
    userName: 'Nguyễn Văn Spam',
    reportId: 403,
    penaltyType: 'WARNING',
    reason: 'Đăng tải hàng loạt tin rác trùng lặp và quảng cáo trái phép',
    durationDays: null,
    issuedBy: 1,
    issuedByName: 'Kiểm duyệt viên STU #1',
    expiresAt: null,
    createdAt: '2026-11-23T19:40:00Z',
  },
  {
    id: 503,
    userId: 99,
    userName: 'Trần Văn Tội Phạm',
    reportId: null,
    penaltyType: 'PERMANENT_BAN',
    reason: 'Cố ý phát tán nội dung lừa đảo nguy hiểm trên hệ thống STU',
    durationDays: null,
    issuedBy: 1,
    issuedByName: 'Kiểm duyệt viên STU #1',
    expiresAt: null,
    createdAt: '2026-11-20T10:00:00Z',
  },
];

const INITIAL_KEYWORDS: ForbiddenKeywordItem[] = [
  { id: 601, keyword: 'vũ khí', category: 'Vũ khí / Nguy hiểm', severity: 'AUTO_REJECT', isActive: true, createdAt: '2026-11-01T00:00:00Z' },
  { id: 602, keyword: 'tiền giả', category: 'Hàng cấm / Pháp luật', severity: 'AUTO_REJECT', isActive: true, createdAt: '2026-11-01T00:00:00Z' },
  { id: 603, keyword: 'hack', category: 'Gian lận CNTT', severity: 'FLAG_FOR_REVIEW', isActive: true, createdAt: '2026-11-01T00:00:00Z' },
  { id: 604, keyword: 'bài thi', category: 'Học vụ STU', severity: 'FLAG_FOR_REVIEW', isActive: true, createdAt: '2026-11-01T00:00:00Z' },
  { id: 605, keyword: 'đề thi có đáp án', category: 'Gian lận học tập', severity: 'AUTO_REJECT', isActive: true, createdAt: '2026-11-01T00:00:00Z' },
  { id: 606, keyword: 'súng điện', category: 'Vũ khí / Nguy hiểm', severity: 'AUTO_REJECT', isActive: true, createdAt: '2026-11-01T00:00:00Z' },
  { id: 607, keyword: 'chất kích thích', category: 'Chất cấm', severity: 'AUTO_REJECT', isActive: true, createdAt: '2026-11-01T00:00:00Z' },
  { id: 608, keyword: 'cờ bạc', category: 'Tệ nạn xã hội', severity: 'AUTO_REJECT', isActive: true, createdAt: '2026-11-01T00:00:00Z' },
];

const INITIAL_AUDIT_LOGS: ModerationAuditLogItem[] = [
  {
    id: 701,
    moderatorId: 1,
    moderatorName: 'Kiểm duyệt viên STU #1',
    actionType: 'APPROVE_LISTING',
    targetType: 'LISTING',
    targetId: 105,
    targetName: 'Chuột quang Logitech G102 Lightsync RGB',
    reason: 'Tin đăng đạt chuẩn quy định đồ dùng sinh viên STU',
    createdAt: '2026-11-22T11:00:00Z',
  },
  {
    id: 702,
    moderatorId: 1,
    moderatorName: 'Kiểm duyệt viên STU #1',
    actionType: 'REJECT_LISTING',
    targetType: 'LISTING',
    targetId: 104,
    targetName: 'Thước chữ T 80cm vẽ kỹ thuật Cơ khí',
    reason: 'Ảnh chụp bị mờ nhạt, thiếu vạch chia cm',
    createdAt: '2026-11-22T16:00:00Z',
  },
  {
    id: 703,
    moderatorId: 1,
    moderatorName: 'Kiểm duyệt viên STU #1',
    actionType: 'APPROVE_VERIFICATION',
    targetType: 'STUDENT_VERIFICATION',
    targetId: 203,
    targetName: 'Lê Hoàng Nam (DH51909876)',
    reason: 'Xác minh thẻ sinh viên STU hợp lệ',
    createdAt: '2026-11-22T15:00:00Z',
  },
  {
    id: 704,
    moderatorId: 1,
    moderatorName: 'Kiểm duyệt viên STU #1',
    actionType: 'REJECT_VERIFICATION',
    targetType: 'STUDENT_VERIFICATION',
    targetId: 204,
    targetName: 'Phạm Quốc Bảo (DH52203456)',
    reason: 'Ảnh thẻ SV mờ không nhìn rõ MSSV',
    createdAt: '2026-11-22T16:30:00Z',
  },
  {
    id: 705,
    moderatorId: 1,
    moderatorName: 'Kiểm duyệt viên STU #1',
    actionType: 'ASSIGN_REPORT',
    targetType: 'REPORT',
    targetId: 402,
    targetName: 'Báo cáo lừa đảo tiền cọc - Trịnh Quốc Thắng',
    reason: 'Tiếp nhận xử lý khiếu nại lừa đảo',
    createdAt: '2026-11-23T18:25:00Z',
  },
  {
    id: 706,
    moderatorId: 1,
    moderatorName: 'Kiểm duyệt viên STU #1',
    actionType: 'RESOLVE_REPORT',
    targetType: 'REPORT',
    targetId: 403,
    targetName: 'Báo cáo spam đáp án trắc nghiệm đề thi',
    reason: 'Đã gỡ bỏ bài đăng và gửi thông báo cảnh cáo',
    createdAt: '2026-11-23T19:40:00Z',
  },
  {
    id: 707,
    moderatorId: 1,
    moderatorName: 'Kiểm duyệt viên STU #1',
    actionType: 'ISSUE_PENALTY',
    targetType: 'USER',
    targetId: 42,
    targetName: 'Trịnh Quốc Thắng (User #42)',
    reason: 'Tạm khóa 7 ngày do gian lận tiền cọc',
    createdAt: '2026-11-23T18:30:00Z',
  },
];

// Helper to deep copy arrays
function deepClone<T>(val: T): T {
  return JSON.parse(JSON.stringify(val));
}

// ==========================================
// In-Memory Mutable Store
// ==========================================

let listingsStore: ListingModerationItem[] = deepClone(INITIAL_LISTINGS);
let verificationsStore: StudentVerificationItem[] = deepClone(INITIAL_VERIFICATIONS);
let disputesStore: DisputeTransactionItem[] = deepClone(INITIAL_DISPUTES);
let reportsStore: ReportItem[] = deepClone(INITIAL_REPORTS);
let penaltiesStore: PenaltyItem[] = deepClone(INITIAL_PENALTIES);
let keywordsStore: ForbiddenKeywordItem[] = deepClone(INITIAL_KEYWORDS);
let auditLogsStore: ModerationAuditLogItem[] = deepClone(INITIAL_AUDIT_LOGS);

// Sequence IDs for newly created items
let nextAuditId = 800;
let nextPenaltyId = 600;
let nextKeywordId = 700;

function appendAuditLog(
  actionType: string,
  targetType: string,
  targetId: number,
  targetName?: string,
  reason?: string | null,
  moderatorId: number = 1,
  moderatorName: string = 'Kiểm duyệt viên STU #1'
): ModerationAuditLogItem {
  const log: ModerationAuditLogItem = {
    id: ++nextAuditId,
    moderatorId,
    moderatorName,
    actionType,
    targetType,
    targetId,
    targetName,
    reason,
    createdAt: new Date().toISOString(),
  };
  auditLogsStore.unshift(log);
  return log;
}

// ==========================================
// In-Memory Simulated CRUD Functions
// ==========================================

export function mockResetData(): void {
  listingsStore = deepClone(INITIAL_LISTINGS);
  verificationsStore = deepClone(INITIAL_VERIFICATIONS);
  disputesStore = deepClone(INITIAL_DISPUTES);
  reportsStore = deepClone(INITIAL_REPORTS);
  penaltiesStore = deepClone(INITIAL_PENALTIES);
  keywordsStore = deepClone(INITIAL_KEYWORDS);
  auditLogsStore = deepClone(INITIAL_AUDIT_LOGS);
  nextAuditId = 800;
  nextPenaltyId = 600;
  nextKeywordId = 700;
}

// 1. Listings
export function mockGetListings(filter?: ListingFilter): ListingModerationItem[] {
  let list = [...listingsStore];
  if (filter?.status && filter.status !== 'ALL') {
    list = list.filter((item) => item.status === filter.status);
  }
  if (filter?.keyword) {
    const kw = filter.keyword.toLowerCase().trim();
    list = list.filter(
      (item) =>
        item.title.toLowerCase().includes(kw) ||
        item.description.toLowerCase().includes(kw) ||
        item.sellerName?.toLowerCase().includes(kw) ||
        item.sellerStudentCode?.toLowerCase().includes(kw)
    );
  }
  if (filter?.categoryId) {
    list = list.filter((item) => item.categoryId === filter.categoryId);
  }
  return list;
}

export function mockModerateListing(
  id: number,
  status: 'PUBLISHED' | 'REJECTED',
  reason?: string,
  moderatorId: number = 1
): ListingModerationItem {
  const index = listingsStore.findIndex((l) => l.id === id);
  if (index === -1) {
    throw new Error(`Không tìm thấy tin đăng ID: ${id}`);
  }
  const item = { ...listingsStore[index] };
  item.status = status;
  item.updatedAt = new Date().toISOString();
  if (status === 'PUBLISHED') {
    item.publishedAt = new Date().toISOString();
    item.rejectReason = null;
  } else {
    item.rejectReason = reason || 'Từ chối bởi kiểm duyệt viên';
  }

  const history = item.statusHistory ? [...item.statusHistory] : [];
  history.push({
    id: history.length + 1,
    status,
    reason: reason || (status === 'PUBLISHED' ? 'Duyệt hiển thị công khai' : 'Từ chối tin đăng'),
    actorId: moderatorId,
    createdAt: new Date().toISOString(),
  });
  item.statusHistory = history;

  listingsStore[index] = item;

  appendAuditLog(
    status === 'PUBLISHED' ? 'APPROVE_LISTING' : 'REJECT_LISTING',
    'LISTING',
    item.id,
    item.title,
    reason || (status === 'PUBLISHED' ? 'Duyệt hiển thị tin đăng' : 'Từ chối tin đăng'),
    moderatorId
  );

  return item;
}

// 2. Student Verification
export function mockGetStudentVerifications(): StudentVerificationItem[] {
  return [...verificationsStore];
}

export function mockReviewStudentVerification(
  id: number,
  status: 'APPROVED' | 'REJECTED',
  note?: string,
  moderatorId: number = 1
): StudentVerificationItem {
  const index = verificationsStore.findIndex((v) => v.id === id);
  if (index === -1) {
    throw new Error(`Không tìm thấy yêu cầu xác thực ID: ${id}`);
  }
  const item = { ...verificationsStore[index] };
  item.status = status;
  item.note = note || (status === 'APPROVED' ? 'Thông tin hợp lệ' : 'Từ chối hồ sơ');
  item.reviewedBy = moderatorId;
  item.reviewedByName = 'Kiểm duyệt viên STU #1';
  item.reviewedAt = new Date().toISOString();

  verificationsStore[index] = item;

  appendAuditLog(
    status === 'APPROVED' ? 'APPROVE_VERIFICATION' : 'REJECT_VERIFICATION',
    'STUDENT_VERIFICATION',
    item.id,
    `${item.fullName || 'Sinh viên'} (${item.studentCode})`,
    note || (status === 'APPROVED' ? 'Xác minh hồ sơ thẻ sinh viên thành công' : 'Từ chối hồ sơ sinh viên'),
    moderatorId
  );

  return item;
}

// 3. Disputes
export function mockGetDisputes(): DisputeTransactionItem[] {
  return [...disputesStore];
}

export function mockResolveDispute(
  id: number,
  action: 'CANCEL' | 'RESOLVE' | 'REFUND',
  reason: string,
  moderatorId: number = 1
): DisputeTransactionItem {
  const index = disputesStore.findIndex((d) => d.id === id);
  if (index === -1) {
    throw new Error(`Không tìm thấy giao dịch tranh chấp ID: ${id}`);
  }
  const item = { ...disputesStore[index] };
  const newStatus: ListingStatus | any = action === 'CANCEL' || action === 'REFUND' ? 'CANCELLED' : 'COMPLETED';
  item.status = newStatus;
  item.resolutionNotes = reason;
  item.resolvedBy = moderatorId;
  item.resolvedAt = new Date().toISOString();
  item.updatedAt = new Date().toISOString();

  const timeline = item.timeline ? [...item.timeline] : [];
  timeline.push({
    id: timeline.length + 1,
    transactionId: item.id,
    status: newStatus,
    note: `Kiểm duyệt viên can thiệp: ${action} - ${reason}`,
    actorId: moderatorId,
    actorRole: 'MODERATOR',
    createdAt: new Date().toISOString(),
  });
  item.timeline = timeline;

  disputesStore[index] = item;

  appendAuditLog(
    'RESOLVE_DISPUTE',
    'TRANSACTION',
    item.id,
    `${item.transactionCode} (${item.listingTitle || 'Đồ dùng'})`,
    `Phương án: ${action} - ${reason}`,
    moderatorId
  );

  return item;
}

// 4. Reports & Penalties
export function mockGetReports(filter?: ReportFilter): ReportItem[] {
  let list = [...reportsStore];
  if (filter?.status && filter.status !== 'ALL') {
    list = list.filter((r) => r.status === filter.status);
  }
  if (filter?.targetType && filter.targetType !== 'ALL') {
    list = list.filter((r) => r.targetType === filter.targetType);
  }
  return list;
}

export function mockClaimReport(id: number, moderatorId: number = 1): ReportItem {
  const index = reportsStore.findIndex((r) => r.id === id);
  if (index === -1) {
    throw new Error(`Không tìm thấy báo cáo ID: ${id}`);
  }
  const item = { ...reportsStore[index] };
  item.status = 'INVESTIGATING';
  item.assignedModeratorId = moderatorId;
  item.assignedModeratorName = 'Kiểm duyệt viên STU #1';
  reportsStore[index] = item;

  appendAuditLog('ASSIGN_REPORT', 'REPORT', item.id, item.targetTitle || `Report #${item.id}`, 'Kiểm duyệt viên tiếp nhận điều tra', moderatorId);

  return item;
}

export function mockResolveReport(
  id: number,
  action: 'WARNING_SENT' | 'CONTENT_REMOVED' | 'USER_TEMPORARILY_BANNED' | 'USER_PERMANENTLY_BANNED' | 'NO_ACTION',
  notes: string,
  moderatorId: number = 1
): ReportItem {
  const index = reportsStore.findIndex((r) => r.id === id);
  if (index === -1) {
    throw new Error(`Không tìm thấy báo cáo ID: ${id}`);
  }
  const item = { ...reportsStore[index] };
  item.status = 'RESOLVED';
  item.resolutionAction = action;
  item.resolutionNotes = notes;
  item.resolvedAt = new Date().toISOString();
  reportsStore[index] = item;

  appendAuditLog('RESOLVE_REPORT', 'REPORT', item.id, item.targetTitle || `Report #${item.id}`, `Hành động: ${action}. Ghi chú: ${notes}`, moderatorId);

  return item;
}

export function mockDismissReport(id: number, notes: string, moderatorId: number = 1): ReportItem {
  const index = reportsStore.findIndex((r) => r.id === id);
  if (index === -1) {
    throw new Error(`Không tìm thấy báo cáo ID: ${id}`);
  }
  const item = { ...reportsStore[index] };
  item.status = 'DISMISSED';
  item.resolutionNotes = notes;
  item.resolvedAt = new Date().toISOString();
  reportsStore[index] = item;

  appendAuditLog('DISMISS_REPORT', 'REPORT', item.id, item.targetTitle || `Report #${item.id}`, `Bác bỏ báo cáo: ${notes}`, moderatorId);

  return item;
}

export function mockIssuePenalty(payload: IssuePenaltyPayload, moderatorId: number = 1): PenaltyItem {
  const expires = payload.durationDays ? new Date(Date.now() + payload.durationDays * 86400000).toISOString() : null;
  const item: PenaltyItem = {
    id: ++nextPenaltyId,
    userId: payload.userId,
    userName: `Người dùng #${payload.userId}`,
    reportId: payload.reportId ?? null,
    penaltyType: payload.penaltyType,
    reason: payload.reason,
    durationDays: payload.durationDays ?? null,
    issuedBy: moderatorId,
    issuedByName: 'Kiểm duyệt viên STU #1',
    expiresAt: expires,
    createdAt: new Date().toISOString(),
  };

  penaltiesStore.unshift(item);

  appendAuditLog(
    'ISSUE_PENALTY',
    'USER',
    payload.userId,
    `Người dùng #${payload.userId}`,
    `Chế tài: ${payload.penaltyType} (${payload.durationDays ? payload.durationDays + ' ngày' : 'Vĩnh viễn'}). Lý do: ${payload.reason}`,
    moderatorId
  );

  return item;
}

export function mockToggleUserLock(userId: number, active: boolean, moderatorId: number = 1): void {
  appendAuditLog(
    active ? 'UNLOCK_ACCOUNT' : 'LOCK_ACCOUNT',
    'USER',
    userId,
    `Tài khoản User #${userId}`,
    active ? 'Mở khóa tài khoản' : 'Khóa truy cập tài khoản',
    moderatorId
  );
}

// 5. Forbidden Keywords
export function mockGetForbiddenKeywords(): ForbiddenKeywordItem[] {
  return [...keywordsStore];
}

export function mockCreateForbiddenKeyword(payload: CreateKeywordPayload, moderatorId: number = 1): ForbiddenKeywordItem {
  const trimmed = payload.keyword.trim().toLowerCase();
  if (keywordsStore.some((k) => k.keyword.toLowerCase() === trimmed)) {
    throw new Error(`Từ khóa cấm "${payload.keyword}" đã tồn tại trong danh mục.`);
  }
  const item: ForbiddenKeywordItem = {
    id: ++nextKeywordId,
    keyword: payload.keyword.trim(),
    category: payload.category || 'Chung',
    severity: payload.severity,
    isActive: payload.isActive ?? true,
    createdAt: new Date().toISOString(),
  };

  keywordsStore.unshift(item);

  appendAuditLog('CREATE_KEYWORD', 'KEYWORD', item.id, item.keyword, `Mức độ: ${item.severity}, Nhóm: ${item.category}`, moderatorId);

  return item;
}

export function mockUpdateForbiddenKeyword(id: number, payload: UpdateKeywordPayload, moderatorId: number = 1): ForbiddenKeywordItem {
  const index = keywordsStore.findIndex((k) => k.id === id);
  if (index === -1) {
    throw new Error(`Không tìm thấy từ khóa ID: ${id}`);
  }
  const item = { ...keywordsStore[index] };
  if (payload.keyword !== undefined) item.keyword = payload.keyword.trim();
  if (payload.category !== undefined) item.category = payload.category;
  if (payload.severity !== undefined) item.severity = payload.severity;
  if (payload.isActive !== undefined) item.isActive = payload.isActive;
  item.updatedAt = new Date().toISOString();

  keywordsStore[index] = item;

  appendAuditLog('UPDATE_KEYWORD', 'KEYWORD', item.id, item.keyword, `Cập nhật từ khóa kiểm duyệt`, moderatorId);

  return item;
}

export function mockDeleteForbiddenKeyword(id: number, moderatorId: number = 1): void {
  const index = keywordsStore.findIndex((k) => k.id === id);
  if (index === -1) {
    throw new Error(`Không tìm thấy từ khóa ID: ${id}`);
  }
  const deleted = keywordsStore[index];
  keywordsStore.splice(index, 1);

  appendAuditLog('DELETE_KEYWORD', 'KEYWORD', id, deleted.keyword, 'Xóa từ khóa khỏi danh mục kiểm duyệt', moderatorId);
}

export function mockCheckText(text: string): CheckTextResult {
  const lower = text.toLowerCase();
  const flagged: string[] = [];
  let worstSeverity: 'AUTO_REJECT' | 'FLAG_FOR_REVIEW' | null = null;

  for (const kw of keywordsStore) {
    if (!kw.isActive) continue;
    const target = kw.keyword.toLowerCase().trim();
    if (target && lower.includes(target)) {
      flagged.push(kw.keyword);
      if (kw.severity === 'AUTO_REJECT') {
        worstSeverity = 'AUTO_REJECT';
      } else if (!worstSeverity) {
        worstSeverity = 'FLAG_FOR_REVIEW';
      }
    }
  }

  const clean = flagged.length === 0;
  return {
    clean,
    flaggedKeywords: flagged,
    severity: worstSeverity,
    suggestedAction: clean
      ? 'Văn bản hợp lệ, không chứa từ khóa vi phạm.'
      : worstSeverity === 'AUTO_REJECT'
      ? 'Hệ thống sẽ TỰ ĐỘNG TỪ CHỐI tin đăng có chứa từ khóa này.'
      : 'Tin đăng sẽ được GẮN CỜ CHỜ KIỂM DUYỆT VIÊN XÉT DUYỆT thủ công.',
  };
}

// 6. Audit Logs
export function mockGetAuditLogs(filter?: { moderatorId?: number; targetType?: string; keyword?: string }): ModerationAuditLogItem[] {
  let list = [...auditLogsStore];
  if (filter?.moderatorId) {
    list = list.filter((l) => l.moderatorId === filter.moderatorId);
  }
  if (filter?.targetType) {
    list = list.filter((l) => l.targetType === filter.targetType);
  }
  if (filter?.keyword) {
    const kw = filter.keyword.toLowerCase();
    list = list.filter(
      (l) =>
        l.targetName?.toLowerCase().includes(kw) ||
        l.reason?.toLowerCase().includes(kw) ||
        l.actionType.toLowerCase().includes(kw)
    );
  }
  return list;
}

// 7. Dynamic Metrics
export function mockGetMetrics(): ModeratorMetrics {
  const today = new Date().toISOString().slice(0, 10);
  const actionsToday = auditLogsStore.filter((l) => l.createdAt.startsWith(today)).length;

  return {
    pendingListings: listingsStore.filter((l) => l.status === 'PENDING_REVIEW').length,
    pendingVerifications: verificationsStore.filter((v) => v.status === 'PENDING').length,
    activeDisputes: disputesStore.filter((d) => d.status === 'DISPUTED').length,
    pendingReports: reportsStore.filter((r) => r.status === 'PENDING').length,
    totalKeywords: keywordsStore.filter((k) => k.isActive).length,
    actionsToday: Math.max(actionsToday, 4), // Realistic baseline count
  };
}
