# STU Marketplace — Route & Permission Matrix

Ngày: 15/11/2026. Nguồn: `frontend/src/routes/AppRoutes.jsx`, `ProtectedRoute.jsx`, `lib/utils.js`, controller/SecurityConfig/service. Chưa đổi router hoặc RBAC. Route đề xuất là kế hoạch, chưa hoạt động.

## Quy ước

- Public: khách và người đăng nhập; S/M/A: STUDENT/MODERATOR/ADMIN. JWT: tài khoản đã xác thực; Backend không mặc nhiên yêu cầu ROLE_STUDENT cho mọi thao tác cá nhân.
- Vai trò Backend có thể chứa ROLE_; giữ helper chuẩn hóa hiện tại. Khu vực staff/admin không thay quyền đang có.
- **Cột xác minh đều “Không” theo baseline**: ProtectedRoute có tùy chọn requireVerifiedStudent nhưng AppRoutes chưa truyền true; chưa thấy service listing/interaction/transaction bắt buộc VERIFIED. Không tự bật điều kiện này. Badge và hướng dẫn xác minh vẫn phản ánh dữ liệu thật, không phải access gate.
- Mọi route cần JWT vẫn chịu accountStatus LOCKED/SUSPENDED của guard hiện tại và quyết định Backend. Quyền chủ/thành viên là điều kiện theo bản ghi, không thay bằng role.
- API bên dưới rút gọn bỏ `/api/v1`; xem payload/default/quyền endpoint trong [API Matrix](FRONTEND_API_CONTRACT_MATRIX.md).

## 1. Route hiện tại — giữ URL và guard

| URL | Trang hiện tại | Vai trò hiện tại | Bắt buộc VERIFIED | API cần dùng / hiện có | Trạng thái / đợt dự kiến |
|---|---|---|---|---|---|
| `/` | HomePage | Public | Không | GET categories, listings (thay sample sau) | Trang có dữ liệu mẫu; Đợt 3 |
| `/listings` | HomePage | Public | Không | GET listings + categories | Dùng chung homepage; Đợt 3 tách listing |
| `/login` | LoginPage | Public | Không | POST auth/login; GET users/me khi khởi tạo phiên | Có API; Đợt 2 thay UI, giữ hành vi |
| `/register` | RegisterPage | Public | Không | POST auth/register | Có API; Đợt 2 |
| `/forgot-password` | ForgotPasswordPage | Public | Không | POST auth/forgot-password | Có API request; delivery email chưa hoàn tất; Đợt 2 |
| `/verify-student` | VerifyStudentPage | S/M/A | Không | POST students/verify, GET my-verifications, users/me | Có API; Đợt 2 |
| `/profile` | VerifyStudentPage | S/M/A | Không | GET/PUT users/me, GET review user/summary | Hiện sai mục đích trang; tách ProfilePage ở Đợt 2 |
| `/moderator` | ModeratorDashboard | M/A | Không | GET students/verifications, PATCH review | Có API xác minh; Đợt 7 mở rộng queues |
| `/moderator/verifications` | ModeratorDashboard | M/A | Không | GET students/verifications, PATCH review | Có API; Đợt 7 |
| `/moderator/listings` | Inline placeholder | M/A | Không | GET listings/pending, detail; PATCH moderate | Khung; Đợt 7 |
| `/moderator/reports` | Inline placeholder | M/A | Không | GET moderation/reports, detail; PATCH assign/resolve/dismiss | Khung; Đợt 7 |
| `/moderator/keywords` | Inline placeholder | M/A | Không | GET/POST/PUT/DELETE moderation/keywords | Khung; Đợt 7 |
| `/moderator/logs` | Inline placeholder | M/A | Không | GET moderation/audit-logs, target | Khung; Đợt 7 |
| `/admin` | AdminDashboard | A | Không | packages/all, invoices, audit-logs theo quyền | Có số liệu/UP tĩnh; thay bằng nội dung có API ở Đợt 8 |
| `/admin/users` | Inline placeholder | A | Không | Chưa có users list/update role/CRUD admin | Blocked API; không tự bổ sung Backend |
| `/admin/categories` | Inline placeholder | A | Không | GET/POST categories | Khung; chỉ đọc/tạo ở Đợt 8 |
| `/admin/billing` | Inline placeholder | A | Không | GET/POST/PUT billing/packages; GET invoices | Khung; Đợt 8 |
| `/admin/analytics` | Inline placeholder | A | Không | Chưa có API analytics tổng hợp | Blocked API; không thống kê giả |
| `/admin/logs` | Inline placeholder | A | Không | GET moderation/audit-logs, target | Khung; Đợt 8 |
| `/unauthorized` | UnauthorizedPage | Public | Không | Không | Có; giữ reason an toàn, không lộ dữ liệu |
| `*` | NotFoundPage | Public | Không | Không | Có fallback; cần route-change focus khi thay UI |

## 2. Route đề xuất — chưa thêm vào router

| URL đề xuất | Trang | Quyền dự kiến theo Backend | Bắt buộc VERIFIED | API | Trạng thái / đợt |
|---|---|---|---|---|---|
| `/reset-password?token=…` | ResetPasswordPage | Public, token hợp lệ | Không | POST auth/reset-password | Adapter có; route mới Đợt 2; bị phụ thuộc delivery link |
| `/listings/:id` | ProductDetailPage | Public cho PUBLISHED; chủ/M/A xem tin riêng theo Backend | Không | GET listings/:id, users/:sellerId/public, reviews/user, comments/listing; favorites khi JWT | Mới; Đợt 3 |
| `/listings/new` | CreateListingPage | JWT | Không | GET categories; POST listings | Mới; Đợt 4; ưu tiên static route new trước xử lý ID |
| `/listings/:id/edit` | EditListingPage | JWT, chủ tin | Không | GET/PUT listings/:id; POST submit-review | Mới; Đợt 4 |
| `/my-listings` | MyListingsPage | JWT, mình | Không | GET listings/my-listings; PATCH status; POST submit-review | Mới; Đợt 4 |
| `/favorites` | FavoritesPage | JWT, mình | Không | GET favorites/my-favorites, listing details; DELETE/toggle | Mới; Đợt 5; xử lý tin không còn public |
| `/messages` | ConversationListPage | JWT, mình | Không | GET conversations/my-conversations, unread-count | Mới; Đợt 5 |
| `/messages/:id` | ConversationPage | JWT, thành viên | Không | GET conversation/messages; POST messages; PATCH read | Mới; Đợt 5; REST, không hứa WebSocket |
| `/transactions` | MyTransactionsPage | JWT, mình | Không | GET transactions/my-transactions | Mới; Đợt 6 |
| `/transactions/:id` | TransactionDetailPage | JWT, thành viên/M/A đọc; mutation theo từng endpoint | Không | detail/timeline/locations; accept/meetup/confirm/cancel/dispute; POST reviews | Mới; Đợt 6; UI review chỉ khi COMPLETED, xem rủi ro API |
| `/users/:id` | PublicStudentProfilePage | Public | Không | GET users/:id/public; reviews/user/:id, summary | Mới; Đợt 6; không PII, chưa có danh sách tin seller đầy đủ |
| `/my-reports` | MyReportsPage | JWT, mình | Không | GET reports/my-reports | Mới; Đợt 7 |
| `/moderator/reports/:id` | ReportDetailPage | M/A | Không | GET report; PATCH assign/resolve/dismiss; penalties khi cần | Mới; Đợt 7; có thể dùng dialog kèm deep link |
| `/moderator/penalties` | PenaltyPage | M/A | Không | GET/POST moderation/penalties, GET user/:id | Mới; Đợt 7 |
| `/billing/packages?listingId=…` | PurchasePlatformPackagePage | JWT cho mua; gói GET public | Không | GET packages; POST invoices | Mới; Đợt 8; chọn tin của mình, API ownership còn rủi ro |
| `/billing/invoices` | MyInvoicesPage | JWT, mình | Không | GET billing/invoices/my-invoices | Mới; Đợt 8 |
| `/billing/invoices/:id` | InvoiceDetailPage | JWT, chủ/M/A | Không | GET invoice/transactions; POST pay/cancel | Mới; Đợt 8; sandbox rõ ràng |
| `/admin/billing/invoices/:id` | AdminInvoiceDetailPage | A theo portal; API cho cả M/A | Không | GET invoice/transactions | Mới; Đợt 8; không mở rộng /admin cho M |

Không tạo URL UI cho callback, boost, sold-sync, P2P, escrow. Không thêm notification centre nếu chỉ có unread chat API. Các action favorites/comment/report có thể nằm trên detail, không cần route riêng cho từng POST.

## 3. Điều hướng và kiểm thử quyền

- Anonymous mở deep link private: login có return destination. Hiện guard dùng location.state.from còn interceptor dùng query redirect; cần test cả hai, chưa hợp nhất hành vi trong Đợt 0.
- Refresh/reload giữ guard loading đến khi init profile xong. Không render nội dung staff thoáng qua khi chưa biết quyền.
- S vào /moderator hoặc /admin: unauthorized; M vào /admin: unauthorized; A tiếp tục vào /moderator như hiện tại.
- Khi URL chứa ID của người khác, Backend 403/404 phải thắng; không cho client role suy diễn quyền sở hữu. Không rò dữ liệu cũ trong cache sau logout/đổi tài khoản.
- Tài khoản chưa VERIFIED vẫn có hành vi theo guard hiện tại. Nếu muốn chặn đăng tin/giao dịch bằng xác minh, phải lập thay đổi chính sách riêng, không gộp vào thiết kế lại.
- Query tìm kiếm lưu URL, refresh/back giữ filter; route mới phải có focus heading/main và deep link đúng. Không dùng query redirect để mở URL ngoài origin.

Đây là baseline và đề xuất route, không phải thay đổi quyền đã triển khai. Các route thiếu API vẫn có thể mô tả trong kế hoạch nhưng không nghiệm thu là chức năng hoàn chỉnh.
