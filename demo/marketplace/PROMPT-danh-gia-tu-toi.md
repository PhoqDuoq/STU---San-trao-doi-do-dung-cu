Làm chức năng "Đánh giá từ tôi" chạy thật (frontend + backend), giao diện và animation giống màn `#reviews` của bản demo.

## Tham chiếu
- Demo: mở `demo/marketplace/index.html#reviews` qua một server tĩnh (mở bằng `file://` thì `app.js` bị chặn). HTML là `<section id="v-reviews">` và `<dialog id="rateModal">` trong `demo/marketplace/index.html`; logic là khối `/* ---------- Đánh giá từ tôi ---------- */` trong `demo/marketplace/app.js` (`MYREVIEWS`, `renderReviews`, `STAR_WORDS`, `RATE_TAGS`, submit của `#rateForm`); CSS là khối cùng tên trong `demo/marketplace/styles.css` (`.rv-*`, `.tabs.half`, `.star-pick`, `.star-word`, `#rateTags`).
- Mẫu gốc: `hinh anh/Screenshot 2026-11-15 215903.png` (trang "Đánh giá từ tôi" của Chợ Tốt).
- Backend hiện có: `interaction-service` → `entity/Review.java`, `dto/CreateReviewRequest.java`, `controller/ReviewController.java`, `service/ReviewService.java`, `repository/ReviewRepository.java`; `entity/Conversation.java` (có `listingId`, `buyerId`, `sellerId`). Bảng trong `docs/database/stu_interaction_db.sql`. Service chạy `ddl-auto: validate`, nên **mọi cột mới phải có trong file SQL**.
- Frontend hiện có: đánh dấu đã bán trong `features/listings/ManageListings.tsx` (`ListingActions`, action `'sold'` gọi `ownerApi.status(id, 'SOLD')`); menu tài khoản `features/session/AccountMenu.tsx`; hồ sơ người bán đã đọc `GET /api/v1/reviews/user/{id}` và `/summary` trong `features/listings/Pages.tsx`.

## Vấn đề phải sửa trước
1. `POST /api/v1/reviews` hiện cho **bất kỳ ai đánh giá bất kỳ ai** với một `transactionId` tự bịa. Không có kiểm tra người đánh giá có thật sự mua/bán với người kia.
2. "Đánh dấu đã bán" chỉ đổi trạng thái tin, **không ghi lại bán cho ai**, nên không biết ai được quyền đánh giá ai.
3. `transaction-service` có sẵn nhưng app không dùng luồng giao dịch đó (xem `PROMPT-trang-chu-va-tinh-nang.md`: không có luồng giao dịch chính thức). **Không** dựng lại luồng giao dịch; dùng cuộc trò chuyện làm "giao dịch".

## Thiết kế backend (interaction-service)
Một giao dịch = một `Conversation` (một tin, một người mua, một người bán) đã được người bán xác nhận "đã bán cho người này".

1. **Ghi nhận bán cho ai**
   - Thêm cột `completed_at DATETIME NULL` vào `conversations` (entity `Conversation.completedAt`).
   - `PATCH /api/v1/conversations/{id}/complete` (đăng nhập): chỉ `sellerId` của cuộc trò chuyện được gọi, nếu không thì 403. Đặt `completedAt = now()`. Gọi lại khi đã hoàn tất thì trả về như cũ (idempotent). Nếu một cuộc trò chuyện **khác** của cùng `listingId` đã hoàn tất thì 409 (mỗi tin chỉ bán cho một người).
   - `GET /api/v1/conversations/listing/{listingId}/buyers` (đăng nhập, chỉ người bán của tin): danh sách `{ conversationId, buyerId, lastMessageAt }` để người bán chọn người mua. Lọc theo `sellerId = principal.getId()` trong truy vấn.
2. **Gắn đánh giá vào cuộc trò chuyện**
   - Đổi `reviews.transaction_id` thành `conversation_id` (entity, DTO, repository, unique key `uk_reviewer_conversation (reviewer_id, conversation_id)`). Dữ liệu đánh giá cũ trỏ tới mã giao dịch không còn dùng, **được phép xoá**: trong `docs/database/stu_interaction_db.sql` đặt `DROP TABLE IF EXISTS reviews;` ngay trước `CREATE TABLE` mới (cột `conversation_id`), và thêm `ALTER TABLE conversations ADD COLUMN completed_at DATETIME NULL;` cho DB đang chạy. Chỉ xoá bảng `reviews`; **không** đụng `conversations`, `messages` hay bảng của service khác. Liệt kê cho người dùng các câu lệnh cần chạy trên DB hiện tại trước khi khởi động lại `interaction-service` (`ddl-auto: validate` sẽ báo lỗi nếu chưa chạy).
   - `CreateReviewRequest`: chỉ còn `conversationId`, `rating` (1–5), `comment` (tối đa 500 ký tự, cắt khoảng trắng, rỗng thì `null`). **Bỏ `revieweeId` khỏi request**: server tự suy ra là bên còn lại của cuộc trò chuyện.
   - `submitReview` kiểm tra theo thứ tự: cuộc trò chuyện tồn tại (404), người gọi là `buyerId` hoặc `sellerId` (403), `completedAt != null` (400 "Giao dịch chưa hoàn tất"), chưa đánh giá cuộc trò chuyện này (409 `REVIEW_ALREADY_SUBMITTED`). Giữ ràng buộc unique ở DB để chặn gửi trùng song song.
   - Dọn `mapToResponse`: dòng `reviewerId(... ? ... : ...)` hiện trả cùng một giá trị ở cả hai nhánh, thay bằng `review.getReviewerId()`.
3. **API cho trang "Đánh giá từ tôi"** (đăng nhập, chỉ dữ liệu của `principal.getId()`):
   - `GET /api/v1/reviews/pending` → các cuộc trò chuyện đã hoàn tất mà tôi là một bên và **chưa** có review của tôi: `{ conversationId, listingId, otherUserId, role: "SELLER" | "BUYER", completedAt }`. `role` là vai trò của **người kia** (khớp tab "Người bán"/"Người mua" của demo).
   - `GET /api/v1/reviews/mine` → các review tôi đã viết, mới nhất trước, mỗi dòng kèm `listingId`, `otherUserId`, `role`, `rating`, `comment`, `createdAt`.
   - Hai API này không phân trang (một sinh viên có ít giao dịch); ghi `shortcut:` nếu giới hạn cứng, ví dụ 100 dòng.
4. Giữ nguyên các API đọc công khai `GET /api/v1/reviews/user/{id}`, `/summary`, `/transaction/{id}` (đổi tên đường dẫn cuối thành `/conversation/{id}` nếu cần, kiểm tra không còn ai gọi tên cũ).
5. Gateway đã route `/api/v1/conversations/**` và `/api/v1/reviews/**` sang interaction-service, **không sửa gateway**. Mở đúng quyền trong `SecurityConfig` của interaction-service: GET `/user/**` công khai, còn lại cần đăng nhập.

## Frontend
1. **Đánh dấu đã bán → chọn người mua** (`ManageListings.tsx`): khi bấm "Đã bán", hộp thoại xác nhận hiện thêm danh sách người đã nhắn về tin này (từ `/buyers`, hiện tên qua `GET /api/v1/users/{id}/public`), radio chọn một người, cộng lựa chọn "Bán cho người ngoài / không nhớ". Xác nhận thì: đổi trạng thái tin sang `SOLD` như cũ, rồi nếu đã chọn người thì gọi `/complete`. Lỗi ở bước `/complete` không được làm mất trạng thái đã bán; báo lỗi và cho thử lại.
2. **Trang mới `/account/reviews`** (đăng ký route trong `app/App.tsx`, thêm mục "Đánh giá từ tôi" có icon `Star` vào `AccountMenu.tsx` cạnh "Lịch sử xem tin"). Chưa đăng nhập thì chuyển `/login?redirect=/account/reviews` như `SavedSearchesPage`. Bố cục giống demo:
   - Breadcrumb "Trang chủ / Đánh giá từ tôi" nằm ngoài thẻ, như demo.
   - **Thẻ hồ sơ** `.rv-profile`: avatar tròn 80px (ảnh nếu có, không thì chữ cái đầu), tên, `averageRating ★ (n đánh giá nhận được)` từ `/api/v1/reviews/user/{myId}/summary`.
   - **Thẻ danh sách**: tiêu đề "Chờ đánh giá (n)" và link bên phải "Đã đánh giá (n)" để đổi chế độ; hai tab chia đôi viết hoa "Người bán (n)" / "Người mua (n)" (Radix Tabs như các trang khác, gạch chân `--accent`). Số đếm lấy từ hai API `/pending` và `/mine`.
   - **Dòng** `.rv-item` (lưới `72px 1fr auto`): ảnh tin vuông bo 10px → tên tin (đậm, link `/listings/:id`) + "Người bán: **Tên** · Giao dịch 2 ngày trước" (dùng `timeAgo`) + giá; nút chính nhỏ "Đánh giá". Dòng đã đánh giá thay giá bằng sao `★★★★☆` màu `--star` và lời nhận xét, bỏ nút. Tên người và thông tin tin tải theo từng dòng bằng `useResource` như `ChatListing`; chưa tải xong thì hiện "Sinh viên #id" / "Tin #id". Tin đã bị gỡ vẫn hiện dòng với ô ảnh xám.
   - **Trống**: khối `.empty` với icon sao, "Bạn chưa có đánh giá nào", câu nhắc của demo và nút "Khám phá đồ dùng" về `/listings`.
3. **Hộp thoại đánh giá** (dùng `Modal` có sẵn, không tự làm dialog): tiêu đề "Đánh giá người bán/người mua <Tên>", tóm tắt tin (ảnh 56px + tên + giá), nhóm 5 sao dạng radio trong `fieldset` có `legend` "Bạn thấy giao dịch này thế nào?", chữ dưới sao đổi theo `Rất tệ / Chưa tốt / Bình thường / Tốt / Tuyệt vời` qua `aria-live`, 5 pill gợi ý có `aria-pressed` để điền nhanh vào ô nhận xét (giữ phần người dùng tự gõ), textarea tối đa 500 ký tự có bộ đếm, lỗi "Vui lòng chọn số sao." khi gửi mà chưa chọn, nút "Để sau" và "Gửi đánh giá". Khoá nút khi đang gửi để không gửi trùng; lỗi 409 thì báo "Bạn đã đánh giá giao dịch này" và tải lại danh sách.
4. **Sau khi gửi thành công**: đóng hộp thoại, dòng rời "Chờ đánh giá" sang "Đã đánh giá", số đếm cập nhật, hiện toast "Cảm ơn bạn đã đánh giá <Tên>!" (dùng `.toast` như nút "Lưu tìm kiếm" trong `app/App.tsx`).
5. **Lối vào khác (nhỏ)**: trong khung chat, nếu cuộc trò chuyện đã hoàn tất và tôi chưa đánh giá, hiện một dải nhỏ "Giao dịch đã hoàn tất · Đánh giá ngay" mở cùng hộp thoại. Bỏ qua nếu làm phình `Chat.tsx` quá nhiều; khi đó ghi lại là chưa làm.

## Animation (đối chiếu từng dòng với `demo/marketplace/styles.css`)
- Dòng hiện lên bằng `@keyframes rise` 0.35s, lệch nhau `calc(var(--i) * 25ms)` theo thứ tự.
- Rê chuột vào dòng thì ảnh phóng `scale(1.06)` trong 0.28s.
- Sao: rê chuột thì các sao bên trái sao đang rê sáng màu `--star` (dùng `flex-direction: row-reverse` + bộ chọn `~` như demo, input đặt 5→1); sao vừa chọn nảy bằng `@keyframes heart` 0.39s; viền focus `--focus` khi điều hướng bằng bàn phím.
- Hộp thoại bật ra bằng `pop-in` 0.21s, nền mờ `fade`; nút co `scale(.96)` khi nhấn; toast trượt lên.
- Đổi tab/chế độ thì danh sách chạy lại `rise`.
- Vào màn: hai thẻ trồi lên (`rise` 0.42s, thẻ thứ hai trễ 70ms), avatar bật bằng `pop-in`.
- Tab "Người bán/Người mua": một gạch chân `--accent` rộng 50% trượt qua lại (`transform` 0.28s) thay cho viền dưới từng nút.
- Gửi đánh giá xong: dòng đó trượt sang phải và mờ dần (`rv-out` 0.32s) rồi mới vẽ lại danh sách; tiêu đề và link số đếm nảy nhẹ (`rv-bump`); khi mở "Đã đánh giá", dòng vừa đánh giá được tô nền `--brand-soft` rồi nhạt dần (`rv-flash` 1.6s), chỉ một lần.
- Khối trống trồi lên, icon sao nhấp nhô chậm (`bob` 2.4s). Rê chuột lên sao thì sao phóng `scale(1.15)`.
- Tất cả tắt trong `@media (prefers-reduced-motion: reduce)`.
- `demo-skin.css` đã có `rise`, `fade`, `pop-in`, `.toast`, `.tabs`, `.empty`: chỉ thêm phần còn thiếu (`heart`, `bob`, `rv-out`, `rv-flash`, `rv-bump`, `.rv-*`, `.star-pick`, `.tabs.half`).

## Ràng buộc
- Không thêm dependency. Dùng lucide-react cho icon, chuỗi hiển thị đi qua `t()` và thêm khoá vào `locales/vi.json` (và các file ngôn ngữ khác nếu có).
- Theo đúng cấu trúc hiện có: entity → repository → service → controller, trả `ApiResponse`, lấy người dùng từ `@AuthenticationPrincipal UserPrincipal`, lỗi qua `AppException` + `ErrorCode` (thêm mã mới vào `stu-common` nếu cần, ví dụ `CONVERSATION_NOT_COMPLETED`).
- Không hiển thị email, số điện thoại, mã số sinh viên hay địa chỉ của người kia.
- Nếu dòng tin ở đây trùng phần lớn với dòng tin của Tin đã lưu / Lịch sử xem tin, dùng chung component thay vì chép.

## Kiểm tra
- Backend: cập nhật `ReviewServiceTest`, `ConversationServiceTest`, `InteractionSecuritySuiteTest` và `InteractionControllerIntegrationTest` (đang dùng `transactionId`). Thêm test cho: người ngoài cuộc trò chuyện gửi đánh giá (403), cuộc trò chuyện chưa hoàn tất (400), gửi hai lần (409), người mua gọi `/complete` (403), hoàn tất cuộc trò chuyện thứ hai của cùng tin (409), `/pending` không trả cuộc trò chuyện đã đánh giá. `mvn test` trong `interaction-service` (và `stu-common` nếu sửa) đều qua.
- Frontend: `npm run typecheck`, `npm test`, `npm run build` đều qua; thêm test nhỏ cho hộp thoại (chưa chọn sao thì không gửi, chọn 4 sao gửi đúng `{ conversationId, rating: 4, comment }`).
- Chạy thật: tài khoản A đăng tin, tài khoản B nhắn tin, A bấm "Đã bán" chọn B → cả A (tab Người mua) và B (tab Người bán) thấy một dòng "Chờ đánh giá"; B đánh giá 5 sao → dòng sang "Đã đánh giá", hồ sơ A cập nhật điểm. Mở song song demo `#reviews` và app `/account/reviews` ở 1920px, 1366px và 390px rồi liệt kê chỗ còn khác, kể cả animation.
