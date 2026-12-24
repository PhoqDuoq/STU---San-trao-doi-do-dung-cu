Làm lại trang "Cài đặt tài khoản" của app cho chạy thật (frontend + backend), giao diện và animation giống màn `#settings` của bản demo.

## Tham chiếu
- Demo: mở `demo/marketplace/index.html#settings?tab=profile` (và `tab=account`, `tab=logins`) qua một server tĩnh (mở bằng `file://` thì `app.js` bị chặn).
  - HTML: `<section id="v-settings">` trong `demo/marketplace/index.html`.
  - Logic: khối `/* ---------- Cài đặt tài khoản ---------- */` trong `demo/marketplace/app.js` (`renderSettings`, `moveStPill`, `PW_RULES`, `SLUG_RE`, `setAvDraft`, `passOk`).
  - CSS: các khối `Cài đặt tài khoản`, `Ảnh đại diện`, `Animation màn cài đặt` trong `demo/marketplace/styles.css` (`.st-*`, `.switch`, `.st-meter`, `.shake`, `.card.flash`).
- Mẫu gốc: `hinh anh/Screenshot 2026-11-15 220012.png` (hồ sơ) và `220030.png` (cài đặt tài khoản) của Chợ Tốt.
- App hiện có:
  - `frontend-rebuild/src/features/session/Profile.tsx` (1092 dòng; route `/account/profile`): ba tab `profile | settings | history`, kèm `profile.css`.
  - Backend `identity-service`:
    - `UserController` (`GET/PUT /api/v1/users/me`, `GET /api/v1/users/{id}/public`), `UserService.updateProfile`.
    - `AuthController` (`PUT /api/v1/auth/password`, `POST /api/v1/auth/logout`) và `AuthService` (`changePassword`, `issueTokens`, `logout`).
    - Entity `User`, `RefreshToken`.
  - Gateway đã route `/api/v1/users/**` và `/api/v1/auth/**` sang identity-service, **không sửa gateway**.

## Vấn đề phải sửa (đã đọc code)
1. **Hồ sơ là giả**: khoa, giới thiệu, tên gợi nhớ, lớp, địa chỉ, giới tính, ngày sinh, mã số thuế, **CCCD**, thông tin hoá đơn và danh mục yêu thích chỉ lưu trong `localStorage` (`stu_profile_extra_<id>`). Chỉ `fullName` và `phone` được gửi lên server.
2. **Báo lưu thành công khi lỗi**: trong `catch`, `ProfileGeneralTab` vẫn `setSaved(true)` ("local changes are preserved"). Lỗi mạng hay server phải hiện lỗi thật.
3. **Không xoá được số điện thoại**: `UserService.updateProfile` bỏ qua giá trị rỗng (`StringUtils.hasText`), nên gửi chuỗi rỗng không xoá được số.
4. **Không có tải ảnh đại diện**: chỉ nhận chuỗi `avatarUrl`, còn cột `avatar_url` là `VARCHAR(255)`, không chứa được ảnh base64.
5. **Đổi mật khẩu yếu**:
   - Server chỉ kiểm tra độ dài 8–32, không kiểm tra chữ hoa, chữ thường, chữ số.
   - Đổi xong **không thu hồi** các phiên đăng nhập khác, trong khi `resetPassword` thì có.
6. **Lịch sử đăng nhập là giả**:
   - Danh sách chỉ đoán thiết bị hiện tại từ `navigator.userAgent`.
   - `issueTokens` gọi `revokeAllUserTokens` mỗi lần đăng nhập, nên mỗi người chỉ có một phiên; khái niệm "thiết bị khác" không tồn tại.
7. **Xoá tài khoản là giả**: nút "Xoá tài khoản" chỉ gọi `/auth/logout` rồi báo đã xoá, tài khoản vẫn đăng nhập lại được. Làm thật theo mục 7 của phần Backend (chuyển sang ngừng hoạt động, không xoá dữ liệu), giao diện theo thẻ `.st-danger` và hộp thoại `#delModal` của demo.
8. **Hồ sơ công khai thiếu khoa**: `getPublicProfile` không trả `faculty`/`department`, dù DTO có hai trường đó.

## Backend (identity-service)
`ddl-auto: update` sẽ tự thêm cột, nhưng vẫn phải ghi vào `docs/database/stu_identity_db.sql`: thêm vào câu `CREATE TABLE` và thêm một khối `ALTER TABLE ... ADD COLUMN` cho DB đang chạy.

1. **Cột mới trên `users`**:
   - `faculty VARCHAR(100) NULL`, `bio VARCHAR(500) NULL`.
   - `show_phone BOOLEAN NOT NULL DEFAULT FALSE`.
   - `handle VARCHAR(30) NULL UNIQUE`, `handle_changed_at DATETIME NULL`.
   - Đổi `avatar_url` thành `VARCHAR(500)`.
2. **`UpdateProfileRequest` / `UserService.updateProfile`**:
   - Nhận thêm `faculty`, `bio`, `handle`, `showPhone`.
   - Quy tắc PATCH: trường `null` thì giữ nguyên, chuỗi rỗng thì xoá (cho `phone`, `bio`, `faculty`).
   - Kiểm tra trên server:
     - `fullName` 2–50 ký tự sau khi trim.
     - `phone` theo regex hiện có.
     - `bio` tối đa 60 từ và 500 ký tự.
     - `faculty` nằm trong danh sách cố định, đặt danh sách ở **một chỗ** trong backend và trả qua `GET /api/v1/users/faculties` để frontend không chép lại.
     - `handle` khớp `^[a-z0-9](?:[a-z0-9-]{1,28}[a-z0-9])$` (giống `SLUG_RE` của demo), chưa ai dùng (409), và chỉ đổi được khi `handle_changed_at` đã quá 60 ngày (400, kèm ngày được đổi lại).
   - `showPhone = true` khi chưa có số thì trả 400 "Hãy thêm số điện thoại trước".
3. **Ảnh đại diện**:
   - `POST /api/v1/users/me/avatar` (multipart `file`) và `DELETE /api/v1/users/me/avatar`.
   - Làm theo đúng mẫu `listing-service/.../service/ListingMediaService.java` + `ListingMediaController.java`: lưu file tên UUID vào `${stu.avatar.dir:uploads/avatars}`, chặn path traversal bằng regex tên file, `GET /api/v1/users/avatars/{name}` công khai và cache 30 ngày.
   - Chỉ nhận JPEG/PNG/WebP ≤ 2MB, kiểm tra **magic bytes** chứ không tin `Content-Type`.
   - Đặt `spring.servlet.multipart.max-file-size: 2MB` và bắt `MaxUploadSizeExceededException` thành 400 "Ảnh vượt quá 2MB".
   - Sau khi lưu, ghi `avatarUrl` vào user rồi xoá file cũ (nếu là file của mình).
   - `UpdateProfileRequest.avatarUrl` không nhận URL tuỳ ý nữa: bỏ trường này hoặc chỉ chấp nhận URL do endpoint trên trả về.
   - Mở quyền GET `/api/v1/users/avatars/*` trong `SecurityConfig`. `.gitignore` đã có `uploads/`.
4. **Đổi mật khẩu**:
   - Thêm kiểm tra chữ hoa, chữ thường, chữ số vào `ChangePasswordRequest`, và mật khẩu mới phải khác mật khẩu cũ.
   - Đổi xong thì thu hồi mọi refresh token **trừ phiên hiện tại** (xem mục 5), rồi trả về như cũ.
5. **Phiên đăng nhập (lịch sử đăng nhập)**:
   - `refresh_tokens` thêm `user_agent VARCHAR(255)`, `device_name VARCHAR(100)`, `ip_address VARCHAR(50)` và `last_used_at DATETIME`, ghi lại khi đăng nhập và mỗi lần refresh. Lấy IP từ `X-Forwarded-For` (qua gateway) rồi mới tới `getRemoteAddr()`.
   - `issueTokens` **không** thu hồi mọi phiên nữa mà chỉ giữ tối đa 5 phiên mới nhất (thu hồi các phiên cũ hơn). Ghi `shortcut:` nếu giữ con số cứng này.
   - Refresh token được xoay vòng nên mỗi lần refresh tạo một dòng mới. Để danh sách vẫn là một dòng cho mỗi thiết bị, thêm cột `session_id CHAR(36)` sinh khi đăng nhập và giữ nguyên qua các lần refresh.
   - Access token mang claim `sid` (= `session_id`) để biết phiên nào là "Thiết bị này".
   - API (đăng nhập, chỉ dữ liệu của `principal`):
     - `GET /api/v1/users/me/sessions` → `{ sessionId, device, browser, ip (che bớt, ví dụ 113.161.x.x), location (thành phố, quốc gia tra theo IP), lastUsedAt, current }`, mới nhất trước. Mỗi phiên chưa thu hồi chỉ một dòng.
     - `DELETE /api/v1/users/me/sessions/{sessionId}`: thu hồi phiên đó; phiên của người khác thì 404.
     - `DELETE /api/v1/users/me/sessions?others=true`: thu hồi mọi phiên trừ phiên hiện tại.
   - Tách user agent thành "Chrome · Windows" bằng vài regex đơn giản, **không thêm thư viện**. Hàm `detectCurrentDevice` trong `Profile.tsx` có thể chuyển sang Java.
6. **Hồ sơ công khai**:
   - `getPublicProfile` trả thêm `faculty`, `bio`, `handle`, và `phone` **chỉ khi** `showPhone = true`.
   - Không bao giờ trả email, MSSV, CCCD, địa chỉ.
   - Thêm `GET /api/v1/users/by-handle/{handle}/public` cho đường dẫn tên gợi nhớ.
7. **Xoá tài khoản = chuyển tài khoản sang "ngừng hoạt động"; không xoá gì trong DB** (`DELETE /api/v1/users/me`, body `{ password }`):
   - **Kiểm tra trước khi ngừng hoạt động**:
     - Mật khẩu sai thì trả 400 và không làm gì thêm.
     - Tài khoản có vai trò `ADMIN`/`MODERATOR` không tự ngừng hoạt động được (403).
   - **Không `DELETE`, không ẩn danh, không ghi đè dữ liệu nào**: giữ nguyên email, tên, ảnh, số điện thoại, tin nhắn, đánh giá, hoá đơn, tin đã lưu, lịch sử xem. Trong một transaction:
     - `accountStatus = DELETED`. Enum đã có sẵn; dùng giá trị này với nghĩa "chủ tài khoản tự ngừng sử dụng".
     - Thêm cột `deactivated_at DATETIME NULL` và ghi thời điểm.
     - Thu hồi mọi refresh token.
   - **Phải tách khỏi khoá vì vi phạm**:
     - Hai trạng thái:
       - `LOCKED`/`SUSPENDED`: admin khoá vì vi phạm (luồng `AccountManagementService.toggleUserStatus`, giữ nguyên).
       - `DELETED`: người dùng tự ngừng hoạt động.
     - Thêm `ErrorCode.ACCOUNT_DEACTIVATED` trong `stu-common`, thông báo "Tài khoản này đã ngừng hoạt động theo yêu cầu của chủ tài khoản." Không dùng chung `ACCOUNT_SUSPENDED`.
     - `toggleUserStatus` hiện đảo mọi trạng thái khác `ACTIVE` về `ACTIVE`, nên admin bấm "mở khoá" sẽ vô tình mở lại tài khoản đã tự ngừng. Chặn: tài khoản `DELETED` trả 400 "Tài khoản do người dùng tự ngừng hoạt động, không khoá/mở khoá ở đây".
   - **Không đăng nhập được** (sửa cả ba nơi; hiện đang gộp chung):
     - `login`: chỉ chặn `SUSPENDED`/`LOCKED`. Còn `DELETED` thì `UserPrincipal.isEnabled()` = false, Spring ném `DisabledException`, mà nhánh `catch` hiện chưa xử lý riêng.
     - `googleLogin`: mọi trạng thái khác `ACTIVE` đều ném `ACCOUNT_SUSPENDED`.
     - `refreshToken`: kiểm tra lại có chặn `DELETED`.
     - Chỉ báo `ACCOUNT_DEACTIVATED` **sau khi** mật khẩu (hoặc Google token) đã đúng. Sai mật khẩu vẫn báo "Email hoặc mật khẩu không đúng", để không dò được email nào đã ngừng hoạt động.
   - **Đăng ký lại cùng email**: email vẫn thuộc tài khoản cũ nên bị chặn. `startSignup` báo "Email này thuộc một tài khoản đã ngừng hoạt động. Liên hệ hỗ trợ để mở lại." thay vì báo "đã tồn tại".
   - **Ẩn tin đang đăng** (sau khi transaction trên commit):
     - Gọi listing-service `POST /api/v1/listings/internal/users/{id}/hide-all` kèm header `X-Internal-Service-Key`, theo mẫu `billing-service/.../client/ListingBoostRestClient.java`.
     - Endpoint này chuyển mọi tin `PUBLISHED`/`PENDING_REVIEW`/`PENDING_PAYMENT`/`DRAFT` sang `HIDDEN`; tin `SOLD` để nguyên. Dùng `HIDDEN` vì còn đảo ngược được, không dùng `REMOVED`.
     - Endpoint chỉ nhận đúng internal key (401 nếu thiếu) và gọi lại nhiều lần vẫn cho cùng kết quả.
     - identity-service gọi thẳng địa chỉ nội bộ của listing-service, không qua gateway. Gateway đang mở `/api/v1/listings/**` ra ngoài, nên internal key là lớp bảo vệ duy nhất; không để giá trị mặc định của key trong `application.yml` khi chạy thật.
     - Lỗi ở bước này **không** hoàn tác việc ngừng hoạt động: log lại và trả 200 kèm `cleanupPending: true`. Ghi `shortcut:` (chưa có hàng đợi thử lại, nên dùng outbox khi cần).
   - **Hồ sơ công khai**:
     - `PublicUserProfileResponse` thêm `active` (boolean); không lộ trạng thái chi tiết.
     - Trang người bán và khung chat hiện nhãn "Tài khoản không còn hoạt động", ẩn nút nhắn tin và nút "Hiện số điện thoại".
     - Tên và ảnh vẫn hiện như cũ, vì dữ liệu không bị xoá.
   - **Admin** (`features/admin/panels/UsersPanel.tsx`):
     - Bộ lọc trạng thái hiện chỉ có `ACTIVE`/`LOCKED` và coi mọi thứ khác `ACTIVE` là "Đã khoá". Thêm trạng thái "Ngừng hoạt động" riêng (màu xám, khác màu đỏ của "Đã khoá") và ẩn nút khoá/mở khoá ở dòng đó.
     - `AccountAuditLog` ghi một dòng `actionType = SELF_DEACTIVATE` kèm IP.
   - **Không làm**: tự mở lại tài khoản, và admin mở lại tài khoản đã ngừng hoạt động. Ghi vào báo cáo cuối là việc tiếp theo nếu cần.
   - **Hạn chế đã biết**: access token đang còn hạn vẫn dùng được ở các service khác cho tới khi hết hạn, vì chúng chỉ kiểm tra chữ ký JWT. Ghi `shortcut:` kèm thời hạn token hiện tại.
8. **Không làm**:
   - Liên kết Facebook/Google: Google đã dùng để đăng nhập bằng email sinh viên, chưa có bảng liên kết.
   - Công tắc "Thông báo qua email": hệ thống chưa gửi email thông báo nào, một công tắc không làm gì là sai sự thật.
   - Bỏ hai thẻ công tắc email và kết nối tài khoản khỏi giao diện thật, ghi lý do vào phần báo cáo cuối.

## Frontend (`features/session/Profile.tsx` + `profile.css`)
1. **Dọn đồ giả**:
   - Xoá state, modal và ô nhập của CCCD, hoá đơn, mã số thuế, giới tính, ngày sinh, địa chỉ, lớp và danh mục yêu thích.
   - Bỏ đọc/ghi `localStorage`. Khi tải trang thì `localStorage.removeItem('stu_profile_extra_<id>')` một lần, vì key này có thể đang chứa số CCCD.
   - Thay nút xoá tài khoản giả bằng luồng thật ở mục 6 dưới đây.
   - Tách file nếu vẫn quá 400 dòng: `ProfileTab.tsx`, `AccountTab.tsx`, `SessionsTab.tsx`.
2. **Bố cục giống demo**:
   - Lưới 280px + phần còn lại.
   - Thẻ trái "Thiết lập hồ sơ" dính khi cuộn, 3 mục có icon lucide `User`, `Lock`, `Clock`. Màn hẹp thì thành hàng ngang cuộn được.
   - Tab ghi trên URL (`/account/profile?tab=account`) để quay lại và chia sẻ link đúng mục; đổi `AccountMenu.tsx` mục "Cài đặt tài khoản" trỏ thẳng `?tab=account`.
   - Breadcrumb "Trang chủ / Trang cá nhân / <mục>".
3. **Cá nhân, trang người bán**:
   - **Ảnh đại diện** 96px tròn, nút máy ảnh ở góc, "Tải ảnh lên" và "Xoá ảnh".
     - Kiểm tra loại và dung lượng ở client trước khi gửi.
     - Xem trước bằng `URL.createObjectURL` (nhớ `revokeObjectURL`); chỉ tải lên khi bấm "Lưu thay đổi".
     - Lưu xong thì phát `stu:profile-updated` kèm `avatarUrl` để header và menu cập nhật. Sửa listener trong `Session.tsx` để nhận cả `avatarUrl`.
   - Các ô:
     - Họ và tên (bắt buộc).
     - Số điện thoại.
     - Khoa (select lấy từ `/users/faculties`).
     - Giới thiệu (bộ đếm "n/60 từ").
     - Tên gợi nhớ: xem trước đường dẫn, hiện ngày được đổi lại nếu đang bị khoá.
   - "Thông tin bảo mật": email sinh viên và MSSV chỉ đọc, kèm nhãn "Đã xác minh" khi `verificationStatus` là đã xác minh.
   - Lỗi server (409 tên gợi nhớ trùng, 400…) gắn vào đúng ô qua `aria-invalid` + `aria-describedby`. Nút khoá trong lúc gửi. "Hoàn tác" trả về dữ liệu đã tải.
4. **Cài đặt tài khoản**:
   - Đổi mật khẩu: mắt hiện/ẩn ở cả 3 ô, thanh 4 vạch, 4 điều kiện tick xanh. Dùng **cùng một hàm kiểm tra** cho thanh và điều kiện, khớp với server.
   - Nút chỉ bật khi hợp lệ. Server báo sai mật khẩu hiện tại thì báo lỗi dưới ô đó.
   - Dải cảnh báo thêm số điện thoại chỉ hiện khi hồ sơ chưa có số.
   - Một thẻ công tắc "Liên lạc qua số điện thoại" (`input type=checkbox role=switch`) gọi `PUT /users/me { showPhone }`. Lỗi thì trả công tắc về trạng thái cũ.
5. **Lịch sử đăng nhập**:
   - Danh sách từ `/users/me/sessions`: icon máy tính hoặc điện thoại, "Chrome · Windows 11", vị trí, IP đã che, thời gian (dùng `timeAgo`), nhãn "Thiết bị này".
   - Nút "Đăng xuất" từng phiên và "Đăng xuất thiết bị khác" (ẩn khi chỉ có 1 phiên), đều xác nhận bằng `Modal` có sẵn.
   - Xoá thành công thì dòng trượt ra.
   - Bỏ đếm ngược 5 giây trong modal hiện tại; một nút xác nhận là đủ.
6. **Xoá tài khoản** (cuối tab Cài đặt tài khoản, giống demo):
   - Thẻ `.st-danger` viền đỏ nhạt, rê chuột thì viền đỏ đậm kèm quầng.
   - Bấm "Xoá tài khoản" mở `Modal`:
     - Dải cảnh báo đỏ, icon rung khi mở.
     - Ô mật khẩu có nút mắt.
   - Nút đỏ "Đồng ý" chỉ bật khi đã nhập mật khẩu; khi bật thì nảy nhẹ; trong lúc gửi có vệt sáng chạy ngang và chữ "Đang xoá…".
   - Nút "Quay lại" là nút mặc định nhận focus.
   - Sai mật khẩu thì hiện lỗi dưới ô mật khẩu và giữ hộp thoại.
   - Thành công: xoá phiên ở client như khi đăng xuất, chuyển về trang chủ, hiện toast "Tài khoản đã ngừng hoạt động…".
   - Màn đăng nhập: gặp lỗi `ACCOUNT_DEACTIVATED` thì hiện thông báo riêng (xám, icon thông tin) kèm link liên hệ hỗ trợ, khác thông báo khoá vì vi phạm (đỏ).
7. **Trang người bán / chi tiết tin**: nếu `PublicSeller.phone` có giá trị thì hiện nút "Hiện số điện thoại" (bấm mới lộ số, link `tel:`). Hiện thêm khoa và giới thiệu trên trang người bán.

## Animation (đối chiếu với `demo/marketplace/styles.css`)
- **Thanh trái**: nền xanh của mục đang chọn là một khối `::before` trượt tới mục mới. Vị trí lấy từ `offsetTop/Left/Width/Height` đặt vào biến CSS, `transition` 0.3s `--ease-out`.
  - Icon mục được chọn nảy (`heart` 0.39s), icon dịch 2px khi rê chuột.
  - Màn hẹp thì hàng tab tự `scrollTo` tới mục đang chọn.
- **Đổi mục**: các khối con trồi lên lần lượt (`rise` 0.35s, trễ `--i * 30ms`).
- **Ảnh đại diện**:
  - Rê chuột: lớp tối 35% hiện dần, viền vòng đổi `--brand-soft` → `--brand`, nút máy ảnh `scale(1.12) rotate(-8deg)`.
  - Đổi ảnh: `av-swap` 0.42s (mờ + thu nhỏ + xoay -6° rồi về, không phóng quá 1.04 để không đè chữ).
  - Lưu xong: các avatar nhỏ ở header nảy.
- **Lỗi**: ô sai rung `shake` 0.36s, dòng lỗi trồi lên.
- **Nút lưu**: khi thành công chuyển xanh lá `#1a7f3c` kèm dấu tích nảy, chữ "Đã lưu" khoảng 1.8s rồi trở lại.
- **Mật khẩu**:
  - Thanh 4 vạch đổi màu theo số điều kiện đạt: 1 đỏ `--price`, 2 cam `--accent`, 3 vàng `--star`, 4 xanh lá. Vạch giãn từ trái (`meter-in`).
  - Tick điều kiện nảy khi đạt.
- **Công tắc**: núm trượt 0.25s. Đổi trạng thái thì thẻ loé viền và nền `--brand-soft` (`card-flash` 0.9s).
- **Dòng phiên đăng nhập**: hiện lần lượt; đăng xuất thì trượt phải và mờ (`rv-out` 0.32s) rồi mới xoá khỏi danh sách.
- **Xoá tài khoản**: icon cảnh báo `shake` khi mở hộp thoại; nút xoá `pop-in` khi đủ điều kiện; vệt sáng `shimmer` 0.9s khi đang gửi; trang chủ `fade` 0.6s sau khi xoá.
- **Giảm chuyển động**: tất cả tắt trong `@media (prefers-reduced-motion: reduce)`, và khi đó xoá dòng ngay, không chờ animation.

## Ràng buộc
- Không thêm dependency, cả frontend lẫn backend.
- Chuỗi hiển thị đi qua `t()`, thêm khoá vào `locales/vi.json` (và các file ngôn ngữ khác nếu có), xoá các khoá `profile.*` không còn dùng.
- Theo đúng cấu trúc hiện có:
  - entity → repository → service → controller, trả `ApiResponse`, lỗi qua `AppException` + `ErrorCode` (thêm mã vào `stu-common` nếu cần).
  - Gọi API qua `protectedApi`, giữ cơ chế `sessionGeneration()`/`isCurrentSession()` đang dùng trong `Profile.tsx`.
- Không log mật khẩu, token hay số điện thoại.
- `/users/me/sessions` không bao giờ trả token hay hash.

## Kiểm tra
- **Backend** (`AuthServiceTest`, `AuthControllerIntegrationTest`, `IdentitySecuritySuiteTest`, thêm `UserServiceTest` nếu chưa có):
  - Cập nhật hồ sơ: xoá số điện thoại bằng chuỗi rỗng; `bio` 61 từ bị chặn; `handle` sai định dạng / trùng (409) / đổi lại trong 60 ngày bị chặn; `showPhone` khi chưa có số bị chặn.
  - Hồ sơ công khai: không có `phone` khi `showPhone = false`.
  - Ảnh đại diện: file `.png` giả (đúng `Content-Type` nhưng sai magic bytes) bị chặn; ảnh quá 2MB bị chặn; tên file `../x` trả 404.
  - Mật khẩu: mật khẩu mới thiếu chữ hoa bị chặn; đổi mật khẩu thu hồi các phiên khác nhưng giữ phiên hiện tại.
  - Xoá tài khoản:
    - Sai mật khẩu hoặc sai chuỗi xác nhận: không đổi gì.
    - Xoá xong:
      - Dòng user và mọi dữ liệu **còn nguyên** (so sánh trước và sau); `accountStatus = DELETED`, có `deactivated_at`.
      - Đăng nhập đúng mật khẩu → `ACCOUNT_DEACTIVATED`; sai mật khẩu → "Email hoặc mật khẩu không đúng". Google login cũng bị chặn. Refresh token cũ bị từ chối.
      - Đăng ký lại cùng email bị chặn với thông báo riêng.
      - Hồ sơ công khai trả `active = false`.
    - Tài khoản bị admin khoá vẫn báo `ACCOUNT_SUSPENDED`, không phải `ACCOUNT_DEACTIVATED`.
    - Admin bấm khoá/mở khoá trên tài khoản `DELETED` bị chặn.
    - Admin và kiểm duyệt viên không tự xoá được.
    - Endpoint `hide-all`: trả 401 khi thiếu key; chuyển tin sang `HIDDEN`, để nguyên tin `SOLD`.
  - Phiên: đăng nhập 2 nơi thì có 2 phiên; xoá phiên của người khác trả 404; `others=true` giữ lại phiên hiện tại.
  - `mvn test` trong `identity-service` qua.
- **Frontend**:
  - `npm run typecheck`, `npm test`, `npm run build` đều qua.
  - Thêm test cho hàm kiểm tra mật khẩu, và test form hồ sơ: lỗi server không hiện "Đã lưu"; ô sai có `aria-invalid`.
  - Sửa test cũ trong `session.test.ts` / `r2-1-verification.test.ts` nếu đụng tới.
- **Chạy thật**:
  - Đăng nhập cùng tài khoản trên hai trình duyệt; trình duyệt A thấy 2 phiên, đăng xuất B thì B bị đá ra ở lần refresh kế tiếp.
  - Đổi ảnh đại diện thì header cập nhật ngay, tải lại trang vẫn còn.
  - Tạo một tài khoản thử, đăng 1 tin, lưu 1 tin, nhắn tin với tài khoản khác rồi xoá tài khoản:
    - Tin biến khỏi chợ (trạng thái `HIDDEN` trong DB, không mất).
    - Bên kia vẫn thấy cuộc trò chuyện kèm nhãn "Tài khoản không còn hoạt động", không gửi tin mới được.
    - Đăng nhập lại thì thấy thông báo "đã ngừng hoạt động", khác với tài khoản bị khoá vì vi phạm.
    - Trang admin hiện tài khoản ở trạng thái "Ngừng hoạt động", không phải "Đã khoá".
  - Bật "Liên lạc qua số điện thoại" thì trang người bán hiện nút "Hiện số điện thoại".
  - Mở song song demo `#settings` và app ở 1440px, 1024px và 375px, liệt kê chỗ còn khác, kể cả animation.
