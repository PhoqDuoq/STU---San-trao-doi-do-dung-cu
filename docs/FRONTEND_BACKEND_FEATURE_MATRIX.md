# Frontend ↔ Backend Feature Matrix

Ngày 16/11/2026. Mục tiêu là hoàn thiện frontend đồ án, không kết thúc ở demo 18/11. Tiếp tục phát triển `frontend-rebuild/`; frontend cũ chỉ được bảo toàn, không dùng để đánh dấu tính năng của bản mới đã hoàn thành.

## Phạm vi, nguồn và cách đọc

Đã thống kê **91 controller handlers / 100 cặp HTTP method–path (tính aliases), 17 controllers, sáu services**. Bảng gồm toàn bộ business endpoints khai báo trong controller hiện tại; Actuator là hạ tầng, tách riêng bên dưới. Cột function giữ tên method và request/response DTO để tìm chính xác trong source; mọi response đi qua ApiResponse envelope, collection phân trang có content/page/size/totalElements/totalPages/last. Endpoint có API không đồng nghĩa đã được kiểm chứng runtime.

- **D:** frontend-rebuild đã có UI/adapter; đọc public đã có bằng chứng Backend thật, ghi/auth chỉ được kiểm thử fixture trong lượt hiện tại. Không hiểu D là mọi mutation đã PASS thật.
- Đăng ký đã hoàn thành trong lượt này, đánh dấu **D** sau kiểm thử fixture; chưa tạo tài khoản thật.
- **C:** đã có API nhưng UI/luồng tích hợp chưa xây. Route có `[plan]` là đề xuất, chưa có trong router.
- **I:** endpoint nội bộ/callback, không tạo màn hình thao tác trực tiếp. **X:** nghiệp vụ bị cấm, không xây UI thanh toán sinh viên với nhau.
- **S/M/A:** STUDENT/MODERATOR/ADMIN có JWT; JWT mặc định không đồng nghĩa tự giới hạn STUDENT. Ownership/participant/state checks trong service tiếp tục có hiệu lực; quyền cuối cùng do Backend quyết định.
- **P0:** tài khoản trước 18/11; **P1:** tài khoản/hồ sơ, tin/media và favorites; **P2:** chat, giao dịch/đánh giá/bình luận; **P3:** kiểm duyệt/quản trị; **P4:** phí dịch vụ đăng tin/boost và đối soát. P là thứ tự phát triển, không tự cấp quyền mutation thật hay triển khai module trong lượt này.

Nguồn đã đối chiếu: `*-service/src/main/java/com/stu/marketplace/*/controller/`, các DTO request/response được tham chiếu, SecurityConfig và guard trong services; `api-gateway/src/main/resources/application.yml`; frontend router, session/protected client và feature adapters. Bản inventory máy đọc được lưu ở `tmp/register-before-20261116/api-inventory.json`. Phần kiểm thử và giới hạn được bổ sung cuối tài liệu.

## Danh sách endpoints

| Endpoint (aliases included) | Function / DTO | Access | Frontend route | State | Priority |
|---|---|---|---|---|---|
| `GET /api/v1/billing/packages` | `getActivePackages`<br>`- → ApiResponse<List<FeePackageResponse>>` | Public | /admin/fee-packages [plan] | C | P4 |
| `GET /api/v1/billing/packages/{id}` | `getPackageById`<br>`- → ApiResponse<FeePackageResponse>` | Public | /admin/fee-packages [plan] | C | P4 |
| `GET /api/v1/billing/packages/all` | `getAllPackages`<br>`- → ApiResponse<PagedResponse<FeePackageResponse>>` | hasRole('ADMIN') | /admin/fee-packages [plan] | C | P4 |
| `POST /api/v1/billing/packages` | `createPackage`<br>`FeePackageRequest → ApiResponse<FeePackageResponse>` | hasRole('ADMIN') | /admin/fee-packages [plan] | C | P4 |
| `PUT /api/v1/billing/packages/{id}` | `updatePackage`<br>`FeePackageRequest → ApiResponse<FeePackageResponse>` | hasRole('ADMIN') | /admin/fee-packages [plan] | C | P4 |
| `POST /api/v1/billing/invoices`<br>`POST /api/v1/invoices` | `createInvoice`<br>`CreateInvoiceRequest → ApiResponse<InvoiceResponse>` | JWT principal creates own invoice; listing ownership not proven here | /account/invoices [plan] | C | P4 |
| `GET /api/v1/billing/invoices/my-invoices`<br>`GET /api/v1/invoices/my-invoices` | `getMyInvoices`<br>`- → ApiResponse<PagedResponse<InvoiceResponse>>` | JWT self | /account/invoices [plan] | C | P4 |
| `GET /api/v1/billing/invoices/{id}`<br>`GET /api/v1/invoices/{id}` | `getInvoiceById`<br>`- → ApiResponse<InvoiceResponse>` | JWT owner or M/A (invoice service) | /account/invoices [plan] | C | P4 |
| `GET /api/v1/billing/invoices`<br>`GET /api/v1/invoices` | `getAllInvoices`<br>`- → ApiResponse<PagedResponse<InvoiceResponse>>` | hasAnyRole('ADMIN', 'MODERATOR') | /account/invoices [plan] | C | P4 |
| `POST /api/v1/billing/invoices/{id}/cancel`<br>`POST /api/v1/invoices/{id}/cancel` | `cancelInvoice`<br>`- → ApiResponse<InvoiceResponse>` | JWT owner or M/A (invoice service) | /account/invoices [plan] | C | P4 |
| `POST /api/v1/billing/invoices/{id}/pay`<br>`POST /api/v1/invoices/{id}/pay` | `payInvoice`<br>`ProcessPaymentRequest → ApiResponse<PaymentTransactionResponse>` | JWT owner or M/A | /account/invoices/:id [plan] | C | P4 |
| `POST /api/v1/billing/payments/callback` | `handleCallback`<br>`PaymentCallbackRequest → ApiResponse<PaymentTransactionResponse>` | Public callback | Gateway integration, no page | I | P4 |
| `GET /api/v1/billing/invoices/{id}/transactions`<br>`GET /api/v1/invoices/{id}/transactions` | `getInvoiceTransactions`<br>`- → ApiResponse<List<PaymentTransactionResponse>>` | JWT owner or M/A | /account/invoices/:id [plan] | C | P4 |
| `POST /api/v1/billing/payments/transfers`<br>`POST /api/v1/billing/transfers`<br>`POST /api/v1/billing/escrow` | `rejectPeerToPeerPayment`<br>`- → ApiResponse<Void>` | JWT; always rejected | None: prohibited | X | P4 |
| `POST /api/v1/auth/register` | `register`<br>`RegisterRequest → ApiResponse<AuthResponse>` | Public | /register | D | P0 |
| `POST /api/v1/auth/login` | `login`<br>`LoginRequest → ApiResponse<AuthResponse>` | Public | /login | D | P0 |
| `POST /api/v1/auth/refresh` | `refreshToken`<br>`RefreshTokenRequest → ApiResponse<AuthResponse>` | Public | Session transport | D | P1 |
| `POST /api/v1/auth/logout` | `logout`<br>`- → ApiResponse<Void>` | JWT principal (auth path permitAll) | /account | D | P1 |
| `GET /api/v1/auth/profile` | `getProfile`<br>`- → ApiResponse<UserProfileResponse>` | JWT principal (auth path permitAll) | /account (alias not used) | C | P1 |
| `POST /api/v1/auth/forgot-password` | `forgotPassword`<br>`ForgotPasswordRequest → ApiResponse<Void>` | Public | /forgot-password [plan] | C | P1 |
| `POST /api/v1/auth/reset-password` | `resetPassword`<br>`ResetPasswordRequest → ApiResponse<Void>` | Public | /reset-password [plan] | C | P1 |
| `POST /api/v1/students/verify` | `submitVerification`<br>`StudentVerificationRequest → ApiResponse<StudentVerificationResponse>` | JWT (S/M/A) | /account/verification [plan] | C | P1 |
| `GET /api/v1/students/my-verifications` | `getMyVerifications`<br>`- → ApiResponse<List<StudentVerificationResponse>>` | JWT (S/M/A) | /account/verification [plan] | C | P1 |
| `GET /api/v1/students/verifications` | `getPendingVerifications`<br>`- → ApiResponse<List<StudentVerificationResponse>>` | hasAnyRole('ADMIN', 'MODERATOR') | /account/verification [plan] | C | P1 |
| `PATCH /api/v1/students/verifications/{id}/review` | `reviewVerification`<br>`VerificationReviewRequest → ApiResponse<StudentVerificationResponse>` | hasAnyRole('ADMIN', 'MODERATOR') | /account/verification [plan] | C | P1 |
| `GET /api/v1/users/me` | `getCurrentUser`<br>`- → ApiResponse<UserProfileResponse>` | JWT (S/M/A) | /account + SessionProvider | D | P1 |
| `PUT /api/v1/users/me` | `updateCurrentUser`<br>`UpdateProfileRequest → ApiResponse<UserProfileResponse>` | JWT (S/M/A) | /account/profile [plan] | C | P1 |
| `GET /api/v1/users/{id}/public` | `getPublicUserProfile`<br>`- → ApiResponse<PublicUserProfileResponse>` | Public | /sellers/:id + /listings/:id | D | P1 |
| `GET /api/v1/users/{id}` | `getUserById`<br>`- → ApiResponse<UserProfileResponse>` | Self or M/A (service) | /account/profile [plan] | C | P1 |
| `GET /api/v1/comments/listing/{listingId}` | `getCommentsByListing`<br>`- → ApiResponse<PagedResponse<CommentResponse>>` | Public | /listings/:id [plan] | C | P2 |
| `POST /api/v1/comments` | `addComment`<br>`CreateCommentRequest → ApiResponse<CommentResponse>` | JWT | /listings/:id [plan] | C | P2 |
| `PUT /api/v1/comments/{id}` | `updateComment`<br>`UpdateCommentRequest → ApiResponse<CommentResponse>` | JWT author | /listings/:id [plan] | C | P2 |
| `DELETE /api/v1/comments/{id}` | `deleteComment`<br>`- → ApiResponse<Void>` | JWT author or M/A delete | /listings/:id [plan] | C | P2 |
| `POST /api/v1/conversations` | `startOrGetConversation`<br>`CreateConversationRequest → ApiResponse<ConversationResponse>` | JWT self list / participant for detail/messages/read | /messages [plan] | C | P2 |
| `GET /api/v1/conversations/my-conversations` | `getMyConversations`<br>`- → ApiResponse<PagedResponse<ConversationResponse>>` | JWT self list / participant for detail/messages/read | /messages [plan] | C | P2 |
| `GET /api/v1/conversations/{id}` | `getConversationDetails`<br>`- → ApiResponse<ConversationResponse>` | JWT self list / participant for detail/messages/read | /messages [plan] | C | P2 |
| `GET /api/v1/conversations/{id}/messages` | `getMessages`<br>`- → ApiResponse<PagedResponse<MessageResponse>>` | JWT self list / participant for detail/messages/read | /messages [plan] | C | P2 |
| `POST /api/v1/conversations/{id}/messages` | `sendMessage`<br>`SendMessageRequest → ApiResponse<MessageResponse>` | JWT self list / participant for detail/messages/read | /messages [plan] | C | P2 |
| `PATCH /api/v1/conversations/{id}/read` | `markAsRead`<br>`- → ApiResponse<Void>` | JWT self list / participant for detail/messages/read | /messages [plan] | C | P2 |
| `GET /api/v1/conversations/unread-count` | `getUnreadCount`<br>`- → ApiResponse<UnreadCountResponse>` | JWT self list / participant for detail/messages/read | /messages [plan] | C | P2 |
| `POST /api/v1/favorites` | `addFavorite`<br>`FavoriteRequest → ApiResponse<FavoriteResponse>` | JWT self | /favorites | D | P1 |
| `POST /api/v1/favorites/toggle` | `toggleFavorite`<br>`FavoriteRequest → ApiResponse<FavoriteToggleResponse>` | JWT self | /favorites | C | P1 |
| `DELETE /api/v1/favorites/{listingId}` | `removeFavorite`<br>`- → ApiResponse<Void>` | JWT self | /favorites | D | P1 |
| `GET /api/v1/favorites/my-favorites` | `getMyFavorites`<br>`- → ApiResponse<PagedResponse<FavoriteResponse>>` | JWT self | /favorites | D | P1 |
| `GET /api/v1/favorites/check/{listingId}` | `checkFavorite`<br>`- → ApiResponse<Map<String, Boolean>>` | JWT self | /favorites | D | P1 |
| `GET /api/v1/favorites/count/{listingId}` | `getFavoriteCount`<br>`- → ApiResponse<FavoriteCountResponse>` | Public | /favorites | C | P1 |
| `POST /api/v1/reviews` | `submitReview`<br>`CreateReviewRequest → ApiResponse<ReviewResponse>` | JWT; self/duplicate checks for POST | /sellers/:id/reviews [plan] | C | P2 |
| `GET /api/v1/reviews/user/{userId}` | `getReviewsForUser`<br>`- → ApiResponse<PagedResponse<ReviewResponse>>` | Public | /sellers/:id/reviews [plan] | C | P2 |
| `GET /api/v1/reviews/user/{userId}/summary` | `getReviewSummaryForUser`<br>`- → ApiResponse<ReviewSummaryResponse>` | Public | /sellers/:id/reviews [plan] | C | P2 |
| `GET /api/v1/reviews/transaction/{transactionId}` | `getReviewsByTransaction`<br>`- → ApiResponse<List<ReviewResponse>>` | JWT; self/duplicate checks for POST | /sellers/:id/reviews [plan] | C | P2 |
| `GET /api/v1/categories` | `getAllCategories`<br>`- → ApiResponse<List<CategoryDto>>` | Public | /listings | D | P1 |
| `GET /api/v1/categories/{id}` | `getCategoryById`<br>`- → ApiResponse<CategoryDto>` | Public | /listings | C | P1 |
| `POST /api/v1/categories` | `createCategory`<br>`CreateCategoryRequest → ApiResponse<CategoryDto>` | hasAnyRole('ADMIN', 'MODERATOR') | /moderator/categories [plan] | C | P1 |
| `GET /api/v1/listings` | `searchListings`<br>`- → ApiResponse<PagedResponse<ListingResponse>>` | Public catalog; staff query policy in service | / + /listings | D | P1 |
| `GET /api/v1/listings/{id}` | `getListingById`<br>`- → ApiResponse<ListingDetailResponse>` | Public PUBLISHED; owner/M/A otherwise | /listings/:id + /listings/:id/edit | D | P1 |
| `GET /api/v1/listings/my-listings` | `getMyListings`<br>`- → ApiResponse<PagedResponse<ListingResponse>>` | JWT; owner for existing listing | /my-listings | D | P1 |
| `GET /api/v1/listings/pending` | `getPendingListings`<br>`- → ApiResponse<PagedResponse<ListingResponse>>` | hasAnyRole('ADMIN', 'MODERATOR') | /moderator/listings [plan] | C | P3 |
| `POST /api/v1/listings` | `createListing`<br>`CreateListingRequest → ApiResponse<ListingResponse>` | JWT; owner for existing listing | /listings/new | D | P1 |
| `PUT /api/v1/listings/{id}` | `updateListing`<br>`UpdateListingRequest → ApiResponse<ListingResponse>` | JWT; owner for existing listing | /listings/:id/edit | D | P1 |
| `POST /api/v1/listings/{id}/submit-review` | `submitForReview`<br>`- → ApiResponse<ListingResponse>` | JWT; owner for existing listing | /my-listings | D | P1 |
| `PATCH /api/v1/listings/{id}/status` | `updateSellerStatus`<br>`ListingStatusUpdateRequest → ApiResponse<ListingResponse>` | JWT; owner for existing listing | /my-listings | D | P1 |
| `PATCH /api/v1/listings/{id}/moderate` | `moderateListing`<br>`ListingStatusUpdateRequest → ApiResponse<ListingResponse>` | hasAnyRole('ADMIN', 'MODERATOR') | /moderator/listings [plan] | C | P3 |
| `PATCH /api/v1/listings/{id}/boost` | `boostListing`<br>`Map durationDays? → ApiResponse<ListingResponse>` | hasAnyRole('INTERNAL_SERVICE', 'ADMIN') | Internal integration only | I | P4 |
| `PATCH /api/v1/listings/{id}/sold-sync` | `syncSoldStatus`<br>`Map reason? → ApiResponse<ListingResponse>` | hasAnyRole('INTERNAL_SERVICE', 'ADMIN') | Internal integration only | I | P4 |
| `POST /api/v1/moderation/keywords/check` | `checkText`<br>`CheckTextRequest → ApiResponse<CheckTextResponse>` | Public | Listing form preflight [plan] | C | P3 |
| `GET /api/v1/moderation/keywords` | `getKeywords`<br>`- → ApiResponse<PagedResponse<KeywordResponse>>` | hasAnyRole('MODERATOR', 'ADMIN') | /moderator/keywords [plan] | C | P3 |
| `POST /api/v1/moderation/keywords` | `createKeyword`<br>`CreateKeywordRequest → ApiResponse<KeywordResponse>` | hasAnyRole('MODERATOR', 'ADMIN') | /moderator/keywords [plan] | C | P3 |
| `PUT /api/v1/moderation/keywords/{id}` | `updateKeyword`<br>`UpdateKeywordRequest → ApiResponse<KeywordResponse>` | hasAnyRole('MODERATOR', 'ADMIN') | /moderator/keywords [plan] | C | P3 |
| `DELETE /api/v1/moderation/keywords/{id}` | `deleteKeyword`<br>`- → ApiResponse<Void>` | hasAnyRole('MODERATOR', 'ADMIN') | /moderator/keywords [plan] | C | P3 |
| `GET /api/v1/moderation/audit-logs` | `getAuditLogs`<br>`- → ApiResponse<PagedResponse<ModerationAuditLogResponse>>` | hasAnyRole('MODERATOR', 'ADMIN') | /moderator/audit [plan] | C | P3 |
| `GET /api/v1/moderation/audit-logs/target` | `getAuditLogsByTarget`<br>`- → ApiResponse<PagedResponse<ModerationAuditLogResponse>>` | hasAnyRole('MODERATOR', 'ADMIN') | /moderator/audit [plan] | C | P3 |
| `POST /api/v1/moderation/penalties` | `issuePenalty`<br>`IssuePenaltyRequest → ApiResponse<PenaltyResponse>` | hasAnyRole('MODERATOR', 'ADMIN') | /moderator/penalties [plan] | C | P3 |
| `GET /api/v1/moderation/penalties/user/{userId}` | `getPenaltiesForUser`<br>`- → ApiResponse<List<PenaltyResponse>>` | hasAnyRole('MODERATOR', 'ADMIN') | /moderator/penalties [plan] | C | P3 |
| `GET /api/v1/moderation/penalties` | `getAllPenalties`<br>`- → ApiResponse<PagedResponse<PenaltyResponse>>` | hasAnyRole('MODERATOR', 'ADMIN') | /moderator/penalties [plan] | C | P3 |
| `POST /api/v1/reports` | `submitReport`<br>`CreateReportRequest → ApiResponse<ReportResponse>` | JWT self | /account/reports [plan] | C | P3 |
| `GET /api/v1/reports/my-reports` | `getMyReports`<br>`- → ApiResponse<PagedResponse<ReportResponse>>` | JWT self | /account/reports [plan] | C | P3 |
| `GET /api/v1/moderation/reports` | `getReportQueue`<br>`- → ApiResponse<PagedResponse<ReportResponse>>` | hasAnyRole('MODERATOR', 'ADMIN') | /moderator/reports [plan] | C | P3 |
| `GET /api/v1/moderation/reports/{id}` | `getReportById`<br>`- → ApiResponse<ReportResponse>` | hasAnyRole('MODERATOR', 'ADMIN') | /moderator/reports [plan] | C | P3 |
| `PATCH /api/v1/moderation/reports/{id}/assign` | `assignReport`<br>`- → ApiResponse<ReportResponse>` | hasAnyRole('MODERATOR', 'ADMIN') | /moderator/reports [plan] | C | P3 |
| `PATCH /api/v1/moderation/reports/{id}/resolve` | `resolveReport`<br>`ResolveReportRequest → ApiResponse<ReportResponse>` | hasAnyRole('MODERATOR', 'ADMIN') | /moderator/reports [plan] | C | P3 |
| `PATCH /api/v1/moderation/reports/{id}/dismiss` | `dismissReport`<br>`DismissReportRequest → ApiResponse<ReportResponse>` | hasAnyRole('MODERATOR', 'ADMIN') | /moderator/reports [plan] | C | P3 |
| `POST /api/v1/transactions` | `createProposal`<br>`TransactionProposalRequest → ApiResponse<TransactionResponse>` | JWT self | /transactions/:id [plan] | C | P2 |
| `GET /api/v1/transactions/{id}` | `getTransactionById`<br>`- → ApiResponse<TransactionResponse>` | Participant or M/A | /transactions/:id [plan] | C | P2 |
| `GET /api/v1/transactions/my-transactions` | `getMyTransactions`<br>`- → ApiResponse<PagedResponse<TransactionResponse>>` | JWT self | /transactions/:id [plan] | C | P2 |
| `GET /api/v1/transactions/{id}/timeline` | `getTransactionTimeline`<br>`- → ApiResponse<List<TimelineResponse>>` | Participant or M/A | /transactions/:id [plan] | C | P2 |
| `PATCH /api/v1/transactions/{id}/accept` | `acceptProposal`<br>`TransactionAcceptRequest → ApiResponse<TransactionResponse>` | Seller participant | /transactions/:id [plan] | C | P2 |
| `PATCH /api/v1/transactions/{id}/meetup` | `scheduleMeetup`<br>`MeetupScheduleRequest → ApiResponse<TransactionResponse>` | Buyer/seller participant | /transactions/:id [plan] | C | P2 |
| `PATCH /api/v1/transactions/{id}/confirm` | `confirmTransaction`<br>`TransactionConfirmRequest → ApiResponse<TransactionResponse>` | Buyer/seller participant | /transactions/:id [plan] | C | P2 |
| `PATCH /api/v1/transactions/{id}/cancel` | `cancelTransaction`<br>`TransactionCancelRequest → ApiResponse<TransactionResponse>` | Participant or M/A | /transactions/:id [plan] | C | P2 |
| `PATCH /api/v1/transactions/{id}/dispute` | `disputeTransaction`<br>`TransactionDisputeRequest → ApiResponse<TransactionResponse>` | Buyer/seller participant | /transactions/:id [plan] | C | P2 |
| `GET /api/v1/transactions/campus-locations` | `getCampusLocations`<br>`- → ApiResponse<List<CampusLocationDto>>` | Public | /transactions/:id [plan] | C | P2 |

## Gateway và quyền thực tế

| Dịch vụ | Gateway path prefixes | Giới hạn quan trọng |
|---|---|---|
|Identity 8081|auth, users, students|auth/** permitAll nhưng profile tự yêu cầu principal; users/{id} chỉ chính user hoặc staff; verification queue/review M/A|
|Listing 8082|listings, categories|Public chỉ PUBLISHED; owner/staff xem tin khác. Sửa/submit/status kiểm tra sellerId; SOLD/REMOVED không sửa. Chỉ M/A moderate; boost/sold-sync INTERNAL_SERVICE hoặc ADMIN|
|Interaction 8083|interactions, chats, conversations, reviews, comments, favorites|Conversations/messages/read chỉ participant; xóa comment author hoặc staff; favorites theo principal; reviews/user/** public, reviews/transaction/** chỉ yêu cầu JWT tại controller/security hiện tại|
|Transaction 8084|transactions, orders, meetups|Đề xuất buyer không được là seller; seller accept; hai bên meetup/confirm/dispute; read/timeline/cancel có staff exception; campus-locations public|
|Moderation 8085|moderation, reports|Gửi báo cáo không tự report USER, chặn pending trùng; queue/assign/resolve/dismiss/penalties/keywords/audit M/A; check text public|
|Billing 8086|billing, invoices, fees|Packages public trừ all bị method ADMIN; hóa đơn owner/staff; thanh toán hiện là SANDBOX phí dịch vụ; callback public; chuyển tiền sinh viên bị từ chối|

Prefix chỉ là cấu hình routing, **không phải endpoint đã tồn tại**: chưa thấy controller `/chats`, `/orders`, `/meetups`, `/fees` riêng dù Gateway có chuyển tiếp. Aliases invoices có trong bảng; không nhân đôi tính năng UI. Gateway bỏ header `X-Internal-Service-Key` từ request ngoài; không đưa khóa internal vào frontend. Management hiện exposure `health,info,gateway` ở Gateway; các services expose `health,info` theo application.yml. Không tạo trang quản trị công khai từ Actuator; cần rà soát deployment/security riêng trước cutover.

CORS hiện liệt kê 5173/3000, không có 5176: frontend-rebuild dùng Vite same-origin proxy tới 8080. Chưa sửa Gateway; production cần reverse proxy/cấu hình được phê duyệt.

## Đăng ký và xác minh sinh viên

| Trường RegisterRequest | Ràng buộc DTO và quyết định UI |
|---|---|
|email|NotBlank + Email, không bắt buộc domain STU; trim/lowercase khi gửi để khớp cách service lưu|
|password|NotBlank, 6–50 ký tự; không trim, không thêm quy tắc chữ hoa/ký tự đặc biệt|
|fullName|NotBlank, tối đa 150; trim|
|studentCode|Tùy chọn; nếu có phải `[A-Za-z0-9]{5,20}`; bỏ khỏi payload khi rỗng, uppercase khi gửi|
|phone|Tùy chọn; nếu có phải `^(0|\+84)[0-9]{9,10}$`; bỏ khỏi payload khi rỗng|

POST register trả 201 AuthResponse gồm accessToken/refreshToken/user; STUDENT/ACTIVE/PENDING do server quyết định. Không gửi role/accountStatus/verificationStatus từ form. Trùng email → code 1002/409; mã sinh viên →1009/409; validation 400 trả `data` map field→message. Không thêm confirm password/OTP/social login/email verification vì không thuộc contract. Client validation hỗ trợ UX; Jakarta Email và validator frontend có thể khác ở địa chỉ email quốc tế/hiếm, Backend vẫn quyết định cuối cùng.

Quy trình xác minh đã có: JWT → POST students/verify `{method,evidenceReference,studentCode?}` → PENDING record → moderator/admin PATCH review → user VERIFIED hoặc REJECTED. `VerificationMethod` có INSTITUTION_API và MANUAL_REVIEW nhưng service hiện cùng tạo hồ sơ chờ xử lý, **không thấy gọi API trường để tự xác minh**. Chặn user đã VERIFIED hoặc đang có record PENDING. Chưa có upload evidence/resolver được duyệt; chỉ ghi nhận quy trình và hiển thị trạng thái tài khoản, chưa dựng upload hoặc tự gán VERIFIED. Không dùng số điện thoại/mã sinh viên đã nhập để giả đã xác minh.

## Đối chiếu 40 ảnh với lộ trình

Inventory 40 PNG và phân tích từng ảnh đã có tại [R0](FRONTEND_REBUILD_R0.md). Lượt này kiểm tra lại danh sách đủ 40 và mở lại trực tiếp 220334/220401 cho guest/auth. Các nhóm sau phủ toàn bộ 40 ảnh; không tuyên bố đã kiểm thử tương tác Chợ Tốt từ ảnh tĩnh. Trang [Chợ Tốt](https://www.chotot.com/) truy cập được nội dung HTML; không coi HTML extraction là kiểm tra responsive runtime.

| Ảnh (hậu tố tên) | Mẫu bố cục/component | Áp dụng STU / API / mức hỗ trợ |
|---|---|---|
|214623, 214712, 220318|Hero thấp, search ưu tiên, feed dày, guest navigation|Home/search/product grid hiện có; categories/listings|
|214742, 214848, 214934|Menu danh mục cha/con, shortcut theo ngành|Category menu/rail; parentId; không bê ngành xe/BĐS|
|214959, 215034, 215239|Popover/drawer lọc, sort, grid/list, breadcrumb|Discovery hiện có; chỉ lọc API hỗ trợ; không location/radius giả|
|215128|Chat hai cột, strip sản phẩm, composer|Conversation REST đầy đủ nhóm endpoint; chưa UI, không tuyên bố realtime/presence|
|215211|Search suggestions|Search hiện có; thiếu suggestions API, chưa bổ sung giả|
|215306|Thông báo dropdown, unread|Thiếu notifications API; unread chat không thay thế tổng thông báo|
|215326, 215810|Saved menu/empty, danh sách đã lưu|Favorites hiện có; không quota/tab video giả|
|215353, 215423|Gallery, summary/seller, mô tả và related|Detail/seller hiện có; media chờ phê duyệt; related có thể query category, không cá nhân hóa giả|
|215457, 215525, 215550, 215620|Quản lý tin, chọn danh mục, form dọc, hướng dẫn ảnh|Create/edit/my-listings hiện có; không tabs count/filter chưa có API; upload chưa có|
|215654|Ví, nạp tiền, QR|Không phù hợp: billing chỉ phí đăng tin/boost, cấm thanh toán S2S|
|215740, 215948, 220334|Account menu phân nhóm, auth CTA, logout riêng|Tài khoản/login/register; mở rộng hồ sơ theo users/me, không giữ dịch vụ ngoài hệ thống|
|215827, 215847|Saved search, lịch sử xem|Thiếu API; chỉ lập backlog, chưa tạo dữ liệu giả|
|215903|Profile và review summary/list|Public profile có; review APIs có nhưng UI chưa; phải làm rõ kiểm chứng transaction eligibility|
|220012, 220030, 220049, 220106, 220124|Settings sidebar, private fields, bảo mật, xóa tài khoản, thiết bị|PUT users/me chỉ fullName/phone/avatarUrl. Chưa có change-password logged-in/delete-account/devices/OAuth APIs; không thu PII ngoài DTO|
|220147, 220217, 220255|Help/FAQ, feedback form|Safety tĩnh có; feedback endpoint thiếu; không giả help search/news|
|220401, 220421, 220451|Auth rõ thứ bậc, label/focus/loading, CTA|Áp dụng vào form login/register riêng, màu STU, tiếng Việt; không lấy mascot/social auth|
|220509, 220540|SMS/OTP nhiều bước|Không áp dụng: Backend không có SMS/OTP contract|

Nhận diện tiếp tục R1.1: xanh STU, accent cam, Be Vietnam Pro, Lucide, nền sáng, khoảng cách có hệ thống; không đổi palette để sao chép Chợ Tốt. Auth dùng trang có URL riêng và một form hẹp dễ đọc thay vì modal điện thoại/OTP.

## Chức năng thiếu và phụ thuộc Backend

1. **Có API, thiếu Frontend:** chỉnh hồ sơ; reset password; verification history/review; chat REST/unread; comments/reviews; transactions/meetup/timeline; reports/penalties/keywords/audit; category create; staff moderation; packages/invoices. Không gọi chúng “Backend chưa làm” chỉ vì chưa có UI.
2. **Chưa có API tương ứng:** notification tổng quát, upload/download/presign media, seller-listings riêng, search suggestions, saved-search alerts, history xem, CRUD/admin listing users/role/account status tổng quát, dashboard aggregate stats, device/session list, account deletion, OAuth/OTP, feedback CMS. Muốn triển khai cần chốt phạm vi và Backend riêng; không tự thêm endpoint.
3. **Cần kiểm chứng/bổ sung Backend trước khi hứa nghiệp vụ hoàn chỉnh:** forgot-password hiện log raw reset token và không thấy mail delivery; phải xử lý trước production, không hiển thị “đã gửi email” như xác nhận giao nhận thật. ReviewService kiểm tra self/rating/duplicate nhưng chưa gọi transaction-service kiểm chứng hoàn tất/participant. PaymentService hiện tự SUCCESS sandbox, không là cổng thanh toán tiền thật. MEDIA-001 chưa được phê duyệt. Các điểm này không được sửa Backend trong lượt hiện tại.
4. **Không tự áp gate VERIFIED:** các controller listing/favorites hiện không yêu cầu verification status. UI giải thích PENDING nhưng không tự thay RBAC. Lỗi pending 401/403 cũ vẫn theo dõi riêng.

## Thứ tự hoàn thiện sau demo

1. Tài khoản/hồ sơ và xác minh: profile edit, lịch sử verification; chốt lưu trữ evidence; reset password khi mail delivery an toàn được phê duyệt.
2. Tin/media: resolver/upload đã duyệt → gallery/form ảnh thật; hoàn thiện owner flow và tích hợp ghi với dataset được cấp phép.
3. Favorites/chat: test ghi thật có baseline/cleanup được duyệt; REST conversation, messages, read/unread, không dựng realtime.
4. Giao dịch/đánh giá: state machine, hẹn gặp theo campus locations, xác nhận bàn giao và dispute; chốt eligibility review trước public rating đầy đủ.
5. Staff: kiểm duyệt tin/xác minh, reports/penalties/keywords/audit, categories; admin chỉ theo API có, đề xuất bổ sung user management/stats riêng.
6. Phí dịch vụ sandbox, integration/security/keyboard/responsive, kiểm thử quyền thật và cutover sau nghiệm thu, có rollback. Không tự chuyển bước trong lượt đăng ký này.

## Kết quả lượt đăng ký và bàn giao

Hoàn thành `/register`, liên kết hai chiều login/register giữ redirect nội bộ, validation theo năm trường DTO, field errors + error summary focus, hiện/ẩn password, loading/lock chống gửi trùng, xử lý duplicate email/mã sinh viên và lỗi mạng không tự retry mutation. Thành công sử dụng AuthResponse để tạo phiên theo generation hiện có; response đến trễ sau chuyển tài khoản không được thay phiên mới. Tài khoản hiển thị trạng thái xác minh từ users/me; không tự gán VERIFIED.

| Kiểm tra | Kết quả |
|---|---|
|Typecheck|PASS|
|Production build|PASS; chỉ cảnh báo annotation Zod đã có, không nâng dependencies|
|Unit/component|**65/65 PASS**, 0 pending, gồm 17 case mới về DTO/payload/error mapping|
|Browser toàn bộ|**142/142 PASS**, 0 skip/fail/flaky; giữ security/cache và luồng demo cũ; 7 case đăng ký mới|
|Responsive/accessibility đăng ký|375px và 1440px: không overflow, axe không có violation trên các màn được kiểm tra; password toggle, focus summary và thứ tự Tab đạt|
|Đăng ký/auth mutation Backend thật|**CHƯA CHẠY** — không có phép tạo tài khoản; mọi register/login/refresh/logout trong tests đều mock|
|Kiểm kê API|100/100 method–path trong inventory xuất hiện trong bảng; đây là static audit, không phải 100 runtime requests PASS|
|Bảo toàn|543 file checkpoint, không thiếu; 96/96 frontend cũ và 405/405 docs/evidence cũ không đổi hash; chỉ App.tsx và Session.tsx hiện hữu của rebuild thay đổi|
|Git|`git diff --check` PASS; staged trống; giữ branch experiment/marketplace-ui và HEAD 734b314c5d2ae1b6b03b53e39031380d2c86cace; không commit/push/cutover|

Bằng chứng mới: [Unit JSON](evidence/register/20261116T090203Z/unit-fixture-results.json), [Browser JSON](evidence/register/20261116T090203Z/browser-fixture-results.json), [Inventory](evidence/register/20261116T090203Z/api-inventory.json), [Hash preservation](evidence/register/20261116T090203Z/preservation.json), [ảnh desktop](evidence/register/20261116T090203Z/register-1440-MOCK.png), [ảnh mobile](evidence/register/20261116T090203Z/register-375-MOCK.png). Ảnh có dữ liệu **MOCK**, không phải tài khoản đã tạo thật. Thanh bottom nav trong ảnh full-page nằm theo vị trí viewport lúc chụp, không là một hàng nội dung của form.

File mới trong `frontend-rebuild/`: `src/features/session/Register.tsx`, `registerContract.ts`, `registerContract.test.ts`, `register.css`, `tests/register.spec.ts`. File sửa: `src/app/App.tsx`, `src/features/session/Session.tsx`. Tài liệu mới là ma trận này; evidence mới ở đường dẫn trên. Checkpoint trước sửa: `tmp/register-before-20261116/source-evidence.zip` và manifest. Không sửa tài liệu/demo/evidence cũ để thay đổi kết quả đã báo cáo.

Kiểm tra thủ công: mở `http://127.0.0.1:5176/login` → Tạo tài khoản → kiểm tra form và quay lại Đăng nhập. Không bấm gửi form với Backend thật nếu chưa có phép tạo tài khoản. Chạy fixture từ `frontend-rebuild`: `npm.cmd run test:browser -- tests/register.spec.ts`; toàn bộ API được intercept. Để tích hợp ghi thật sau này cần tài khoản/email/mã sinh viên test do chủ dự án chốt, quyền tạo user và refresh token, cùng phương án quản lý dữ liệu vì chưa có API xóa tài khoản. Không tự mở vòng đó trong lượt này.
