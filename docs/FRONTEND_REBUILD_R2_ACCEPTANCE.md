# Frontend rebuild R2 — Detail, seller profile & favorites

Ngày 16/11/2026. Chỉ triển khai trong `frontend-rebuild/`. Không cutover, commit/push hoặc triển khai chat, thanh toán, giao dịch, đăng tin. Bổ sung đăng nhập tối thiểu để yêu thích dùng được với JWT thật; không mở rộng đăng ký/xác minh sinh viên hoặc dashboard.

## 1. Audit trước lập trình

Đã kiểm tra Git status, source/routes/API R1.1, hai SKILL.md, Controller/DTO/Service/SecurityConfig của identity/listing/interaction và route Gateway. Không có AGENTS.md áp dụng. Working tree có bốn tracked diff frontend cũ cùng các file Đợt 3 untracked từ trước; không stage hoặc thay chúng.

Đã tạo thêm checkpoint R2 trước sửa: `tmp/rebuild-r2-before/source-evidence.zip` + manifest, 338 file rebuild/docs/evidence. Không thay các checkpoint hoặc bằng chứng R0/R1/R1.1.

| API thực tế | Contract / quyền | R2 |
|---|---|---|
|GET `/api/v1/listings/{id}`|ListingDetailResponse kế thừa ListingResponse. Tin ngoài PUBLISHED chỉ owner/staff xem, người khác nhận 404|Public detail, không lách quyền để xem tin ẩn; không hiển thị statusHistory|
|GET `/api/v1/users/{id}/public`|PublicUserProfileResponse, không email/phone/studentCode|Summary và hồ sơ công khai, không dùng private `/users/{id}`|
|GET `/api/v1/favorites/check/{listingId}`|JWT, `{favorited:boolean}`|Loading/checked/error/retry, cache chia sẻ card/detail|
|GET `/api/v1/favorites/my-favorites`|JWT, PagedResponse<FavoriteResponse>, params page/size; record chỉ id/userId/listingId/createdAt|12 mục/trang; hydrate detail theo ID; giữ mục không còn công khai với thông báo|
|POST `/api/v1/favorites`|JWT, `{listingId}`, 201; trùng có lỗi|Thêm lưu khi người dùng bấm, khóa gửi trùng|
|DELETE `/api/v1/favorites/{listingId}`|JWT, success envelope|Bỏ lưu khi bấm; tải lại danh sách sau thành công|
|POST `/api/v1/favorites/toggle`|Có hỗ trợ, không idempotent|Không dùng; chọn add/delete rõ ý định|
|GET `/api/v1/favorites/count/{listingId}`|Public count|Kiểm tra live service; không tạo số đếm giả trên UI|
|POST `/api/v1/auth/login`|emailOrStudentCode/password → accessToken/refreshToken/user|Login tối thiểu, safe return nội bộ|
|POST `/api/v1/auth/refresh`, GET `/users/me`|Xoay token, kiểm tra profile|Session restoration và refresh single-flight|
|POST `/api/v1/auth/logout`|Thu hồi phiên theo user|Logout khi người dùng bấm; xóa local, nói rõ nếu chưa xác nhận được thu hồi server|

Nguồn: ListingController/ListingService/ListingDetailResponse; UserController/UserService/PublicUserProfileResponse/AuthController; FavoriteController/FavoriteService/FavoriteRequest/FavoriteResponse và security configs tương ứng trong source Backend.

Các giới hạn đã xác nhận:

- Listing search không có sellerId filter. Không quét catalog rồi giả đó là toàn bộ tin người bán.
- Public DTO có faculty/department/boolean studentVerified, nhưng UserService hiện chỉ điền id/fullName/avatarUrl/verificationStatus/createdAt. Badge lấy enum `VERIFIED`, không dựa boolean mặc định false. Thiếu khoa/bộ môn ghi “Chưa cung cấp”.
- Favorites yêu cầu JWT, không có gate xác minh sinh viên. Frontend không tự thêm hoặc bỏ quyền theo verification status.
- MEDIA-001 chưa duyệt; không upload hoặc suy storageKey thành URL.

## 2. Thiết kế

Đã trình bày cấu trúc trước lập trình: media trái, tên/giá/tình trạng/lưu/người bán phải; mô tả/thông số phía dưới, mobile xếp dọc. Hồ sơ chỉ whitelist thông tin công khai. Favorites có guest, xác nhận session, loading, saved, empty, unavailable, error và retry.

Áp dụng `frontend-design` và `ui-ux-pro-max`, truy vấn bổ sung `error recovery authentication --domain ux`. Đã mở lại ảnh 215353, 215423, 215810 để đối chiếu detail/seller/favorites; không sao chép logo, ảnh sản phẩm hoặc nội dung Chợ Tốt.

Giữ palette R1.1: #153E67 brand, #B93B22 accent, #F4F5F6 canvas, surface trắng, #B42332 price; Be Vietnam Pro, Lucide, spacing và focus hiện tại. Tái sử dụng header/search/card/grid/Modal/Button/Pagination và public Axios, không tạo frontend thứ ba.

```text
Desktop detail                      Mobile detail
[breadcrumb]                        [header/search]
[placeholder | title/price/save]     [placeholder]
[            | seller/profile]      [title/price/save/seller]
[description/facts | safety]         [description/facts/safety]

Seller: [identity / public facts | safety]
Saved:  [heading/count] [grid or unavailable] [pagination]
```

Mobile navigation ưu tiên Home/Khám phá/Tin đã lưu/Tài khoản. Đăng tin desktop/route placeholder vẫn chưa có form hoặc mutation. Detail không có nút chat, thanh toán hoặc giao dịch giả.

## 3. Giao diện và hành vi

| Route | Đã triển khai |
|---|---|
|`/listings/:id`|Thông tin/giá/condition/category/description/date/sellerId thật; validate id; loading/empty/401/403/404/5xx/network/retry; lỗi seller không làm mất tin|
|`/sellers/:id`|Summary/profile công khai, verification thật, absent fields rõ ràng; không PII/private profile/seller statistics giả; error/retry|
|`/favorites`|Guest CTA, session validation, phân trang/hydrate 12 ID, loading/error/empty/unavailable; refresh sau bỏ lưu|
|`/login?redirect=…`|Username/password labels, password manager/paste/show-hide, loading/error; redirect nội bộ cho phép; không tự lưu sau login|
|`/account`|Session/account name, link favorites, logout, retry lỗi session; không chỉnh sửa hồ sơ ngoài phạm vi|

FavoriteButton tái sử dụng trên card/detail/unavailable record, có aria-pressed/aria-busy, mixed khi lỗi, live status và disabled lúc tải/gửi. Không optimistic giả thành công. Lỗi ghi có thể đã tới server: retry chỉ GET check trước, không tự gửi lại add/delete/toggle. Cache xóa khi đổi user/logout, bỏ response cũ theo generation. Route ID mới remount resource để tránh thoáng hiển thị nhầm tin cũ.

Ảnh detail vẫn placeholder rõ lý do; avatar dùng silhouette. Không tạo URL từ storageKey hoặc dùng ảnh giả để thay dữ liệu Backend.

## 4. Authentication/RBAC

Không sửa AuthContext, interceptor/refresh queue, ProtectedRoute, JWT storage hoặc RBAC của **frontend chính**. Rebuild bổ sung protected client/SessionProvider riêng, giữ keys `accessToken`, `refreshToken`, `user` và endpoint/payload hiện hành. Không sao chép token từ 5173; origin 5176 có localStorage riêng.

Public client không gắn JWT cho catalog/detail/seller. Protected client gắn Bearer, một refresh promise chung cho concurrent 401, retry tối đa một lần, không refresh 403. Thiếu refresh hoặc bị từ chối thì clear session; lỗi mạng/5xx khi refresh giữ khả năng retry. Không ép public page sang login khi session lỗi. Phải GET users/me trước khi coi session hợp lệ, không tin user cache đơn thuần.

Đây là tích hợp auth mới trong rebuild, không tuyên bố sao chép byte-for-byte interceptor cũ. Backend tiếp tục quyết định quyền. Không đổi role hoặc quy trình xác minh. LISTING-RBAC-001 ngoài phạm vi, không sửa hoặc che bằng refresh public.

## 5. Kiểm thử

| Nhóm | Kết quả / giới hạn |
|---|---|
|Typecheck|PASS strict, gồm src/tests/config; không any đại trà|
|Production build|PASS, React 18/Vite 5/Tailwind 3 không nâng dependency; JS khoảng 315kB/gzip 102,5kB|
|Vitest|25/25 PASS: 13 component/query + 12 contract/session/refresh|
|Browser|121/121 PASS: 85 hồi quy R1.1 cập nhật đúng hành vi R2 + 36 R2; 0 skip/xfail|
|Responsive|375/768/1024/1280/1440/1920; detail/seller/guest saved/auth saved grid; không overflow|
|Keyboard/a11y|Seller focus không bị sticky nav che, Enter tới profile; saved mobile route active; axe 0 violations trên 24 view fixture R2, 18 public/guest live và 2 auth live|
|Auth fixture|Login payload/keys/return/reload/logout/expired session; concurrent 401 một refresh, không refresh 403, missing refresh không treo, network refresh giữ credentials|
|Favorites fixture|Add/delete, khóa gửi trùng, lỗi ghi/recheck, hydrate unavailable, list retry; user PENDING vẫn theo đúng quyền Backend|
|Backend thật|10 request checks: 9 GET + 1 POST login, businessWrites=0; không tạo account/tin hoặc ghi favorites|
|Console|0 unexpected console.error/pageerror. Hai HTTP 404 của tin đã lưu không còn công khai được ghi riêng `handledUnavailable` và xử lý bằng UI|
|Lint|Chưa có lint config, không báo PASS|
|Git|diff --check PASS; staged rỗng; không commit/push/cutover|

**Không báo E2E add/remove favorites Backend PASS**: các mutation này chỉ chạy qua mock; live chỉ login/me và GET favorites. Refresh/logout thật cũng chưa kiểm thử trong R2. Các test cố ý trả HTTP errors không phải bằng chứng Backend thật hỏng.

Test setup thêm Storage test-only vì Node 26 native localStorage không có backing file. Không sửa production để chấp nhận fixture sai. Hai expectation R1 cập nhật theo tính năng đã được duyệt: heart guest nay đi login, detail nay có nội dung thật; không bỏ qua test cũ.

## 6. Backend integration thật

Gateway/identity/listing đã chạy. Favorites ban đầu trả 500; không có listener 8083. Đã khởi chạy **JAR có sẵn** `interaction-service/target/interaction-service-1.0.0-SNAPSHOT.jar`, PID khi start 23720. Cấu hình `ddl-auto: validate`, không seed/startup migration; service start thành công. Không sửa source/config Backend, build lại JAR, schema hoặc dữ liệu nghiệp vụ. Log mới chỉ ở tmp/rebuild-r2-before.

Kết quả:

- Public list → detail #10 → seller #25 HTTP 200; public DTO không có email/phone/studentCode.
- Tin không tồn tại nhận 404; anonymous favorites nhận 401; public count 200.
- Tài khoản thử nghiệm có sẵn từ lượt kiểm tra trước: login/me/my-favorites/check HTTP 200; credential/token không lưu vào evidence/source.
- Có sẵn một favorite tới tin #8 không xem công khai được. UI giữ record, hiển thị unavailable và retry/bỏ lưu. Không xóa record hoặc tạo tin khác để chụp ảnh đẹp hơn.
- Không POST/DELETE favorites, không tạo tài khoản/tin, không PUT/PATCH dữ liệu thật.

Lượt live đầu gộp network 404 dự kiến vào lỗi console nên dừng. Sau đối chiếu đúng record, verifier ghi riêng 404 **chỉ khi hydrate listing trên favorites**; mọi console error khác/JS exception vẫn fail. Không đổi 404 thành success hoặc che khỏi evidence.

## 7. Ảnh bàn giao

18 ảnh public/guest đủ 6 viewport, thêm 2 ảnh favorites authenticated và 1 ảnh viewport mobile. [verification.json](evidence/rebuild-r2-live/2026-11-16T04-22-40-119Z/verification.json) ghi API statuses, auth/GET result, axe incomplete và handledUnavailable.

| Trang | Desktop | Mobile |
|---|---|---|
|Detail|[1440](evidence/rebuild-r2-live/2026-11-16T04-22-40-119Z/detail-1440-LIVE.png)|[375](evidence/rebuild-r2-live/2026-11-16T04-22-40-119Z/detail-375-LIVE.png)|
|Seller|[1440](evidence/rebuild-r2-live/2026-11-16T04-22-40-119Z/seller-1440-LIVE.png)|[375](evidence/rebuild-r2-live/2026-11-16T04-22-40-119Z/seller-375-LIVE.png)|
|Saved guest|[1440](evidence/rebuild-r2-live/2026-11-16T04-22-40-119Z/favorites-guest-1440-LIVE.png)|[375](evidence/rebuild-r2-live/2026-11-16T04-22-40-119Z/favorites-guest-375-LIVE.png)|
|Saved auth thật|[1440](evidence/rebuild-r2-live/2026-11-16T04-22-40-119Z/favorites-authenticated-1440-LIVE.png)|[Full page](evidence/rebuild-r2-live/2026-11-16T04-22-40-119Z/favorites-authenticated-375-LIVE.png), [viewport](evidence/rebuild-r2-live/2026-11-16T04-22-40-119Z/favorites-authenticated-375-VIEWPORT-LIVE.png)|

Ảnh fixed bar giữa ảnh full-page có thể là vị trí trong ảnh ghép; đã đo nav đúng đáy viewport. Bằng chứng [keyboard scroll — MOCK](evidence/rebuild-r2-live/2026-11-16T04-22-40-119Z/detail-scrolled-375-MOCK.png) và [browser fixture JSON](evidence/rebuild-r2-live/2026-11-16T04-22-40-119Z/browser-fixture-results.json) tách khỏi dữ liệu LIVE.

## 8. File thay đổi và bảo toàn

Sửa trong frontend-rebuild: `README.md`, `src/app/App.tsx`, `src/main.tsx`, `src/shared/api.ts` (comment public client), `src/features/marketplace/components.tsx`, `src/features/marketplace/marketplace.test.tsx`, `src/test-setup.ts`, `tests/marketplace.spec.ts`.

Thêm:

- `src/features/session/client.ts`, `Session.tsx`, `session.test.ts`.
- `src/features/favorites/Favorites.tsx`.
- `src/features/listings/Pages.tsx`, `r2.css`.
- `tests/r2.spec.ts`, `tests/verify-r2-live.mjs`.
- Báo cáo này và `docs/evidence/rebuild-r2-live/`.

Không sửa dependency/lockfile. Hash đối chiếu: **313/313 file docs/evidence trước R2 không đổi; 798/798 file checkpoint R0 không đổi**, gồm frontend chính và bằng chứng cũ. Các checkpoint cũ giữ nguyên. Rebuild vẫn untracked nên git diff tracked chỉ hiện bốn file cũ; không được tính chúng là sửa R2.

Branch experiment/marketplace-ui, HEAD `734b314c5d2ae1b6b03b53e39031380d2c86cace`, staged trống. Không reset/stash/clean/commit/push.

## 9. Chạy và tồn đọng

```powershell
Set-Location 'D:\Do_an\Luan van\STU\San trao doi do dung cu\frontend-rebuild'
npm.cmd run dev
```

Nếu 5176 đã chạy, chỉ mở /listings/10, /sellers/25 hoặc /favorites. Nếu cần chạy interaction từ gốc và JAR/schema đã sẵn sàng:

```powershell
java -jar .\interaction-service\target\interaction-service-1.0.0-SNAPSHOT.jar
```

Không chạy trùng cổng hoặc đổi DB để ép service chạy. README có lệnh kiểm thử và env test credentials. Chỉ review dữ liệu thì không bấm lưu/bỏ lưu thật khi chưa cho phép thay đổi.

Còn thiếu/chưa kiểm chứng: MEDIA-001; seller listings API; public khoa/bộ môn chưa được service điền; avatar silhouette; real favorites writes/refresh/logout; Safari/Firefox/iOS thật, screen reader đầy đủ hoặc WCAG certification. Hydrate/check theo trang có thêm latency; chưa có batch API, không tự sửa Backend để bù.

Dừng sau R2 chờ nghiệm thu. Không triển khai R3/cutover.
