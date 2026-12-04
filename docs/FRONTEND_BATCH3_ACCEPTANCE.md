# Bàn giao Frontend Đợt 3A–3D

Ngày: **16/11/2026** (Asia/Saigon). Trạng thái: **đã triển khai, chờ nghiệm thu với các giới hạn kiểm thử bên dưới**. Chưa triển khai 3E, chưa commit phần Đợt 3 và chưa push.

## 1. Chốt Git và sửa regression trước Đợt 3

Đã thực hiện đúng hai commit được duyệt trên `experiment/marketplace-ui`:

| Commit | Nội dung |
|---|---|
| `22d10b6b527f4b118bc4a585f6e1f4551eefbcc8` | `docs(frontend): record batch 0 design and contract baseline` — sáu tài liệu baseline |
| `734b314c5d2ae1b6b03b53e39031380d2c86cace` | `feat(frontend): add foundation and marketplace discovery (batches 1-2)` — 131 file theo cách Git nhận diện rename, 132 đường dẫn khi liệt kê không rename |

Danh sách chính xác từng file và trạng thái Git nằm trong [git-commits.json](evidence/batch3-delivery/git-commits.json). Không đưa .agents, hinh anh, logs, tmp, secrets, database hoặc build artifacts vào hai commit. Working tree sau Commit 2 chỉ còn .agents và hinh anh chưa tracked; chỉ sau đó mới bắt đầu mã Đợt 3. Staged diff/whitespace/whitelist và các mẫu credential nhạy cảm đã được rà trước commit; không reset/stash/clean/đổi lịch sử.

Regression được xác nhận bằng trace, console, network và ảnh trắng: `foundation.spec.ts` mock listings trả `data: []`; MarketplacePage đọc content.length rồi unmount. Timeout xảy ra tại `page.getByRole('main').waitFor()`. API thật trả PagedResponse với content, page, size, totalElements, totalPages, last. Chỉ sửa nhánh fixture listings tại frontend/tests/foundation.spec.ts:19–25; không sửa adapter/Auth để dung nạp fixture sai. Cũng gặp connection refused/teardown của test server con; chạy Vite độc lập ở 5175 để kiểm thử, không tăng timeout hoặc đổi assertions.

Trước Commit 2: targeted 1/1, browser 31/31, Vitest 29/29, typecheck/build PASS. Kết quả mới lưu riêng trong tmp/git-finalization/regression-fix. Các bằng chứng lịch sử được giữ nguyên.

## 2. Giao diện đã triển khai

| Mốc / URL | Kết quả |
|---|---|
| 3A `/listings/:id` | Chi tiết tin, giá/tình trạng/danh mục/ngày, mô tả, public seller, placeholder ảnh, lịch sử khi có quyền và API cung cấp |
| 3B `/listings/create` | Form tạo với validation, xem lại, lưu nháp hoặc gửi kiểm duyệt, phản hồi đúng trạng thái Backend |
| 3C `/listings/:id/edit` | Form dùng chung, tải dữ liệu owner, chặn người không phải chủ tin và tin SOLD/REMOVED; cảnh báo kiểm duyệt lại |
| 3C `/my-listings` | Danh sách tin của tôi, badge trạng thái, phân trang thật theo API, ngày tạo, empty/error/retry; không dựng tabs lọc trạng thái giả |
| 3D trên detail/my-listings | Gửi duyệt từ DRAFT/REJECTED; ẩn PUBLISHED; hiện HIDDEN khi có publishedAt; đánh dấu SOLD từ PUBLISHED/HIDDEN |

Header bật link đăng tin thật sau khi route đã có; menu tài khoản thêm tin của tôi/tạo tin, mobile có lối vào đăng tin. ProductCard liên kết tên tin đến detail. Không thay routes/quyền sẵn có; các route riêng tư mới dùng ProtectedRoute hiện hành. Không tự bật gate VERIFIED. Không thêm hành động moderate, xóa tin, chat, yêu thích, thanh toán hoặc mở lại tin đã bán.

Đã đọc hai skill frontend-design và ui-ux-pro-max, tiếp tục dùng Design System đã duyệt (xanh #0056B3, cam #C2410C, Be Vietnam Pro, Lucide). Kế thừa kết quả phân tích 40 ảnh; mở lại trực tiếp các ảnh chi tiết/quản lý/form để đối chiếu tổ chức thông tin. Không sao chép tài sản, câu chữ hoặc nhận diện Chợ Tốt.

Chi tiết dùng hai cột desktop, một cột mobile, ưu tiên tên/giá trước phần mô tả. Form chia nhóm thông tin và tình trạng/giá; phần hướng dẫn riêng thay cho dashboard/hero lớn. Native controls, labels/lỗi liên kết, confirmation dialogs có Escape/focus return, loading/disabled, reduced motion theo shared UI.

## 3. API và bảo toàn nghiệp vụ

Tất cả request ứng dụng dùng Axios client hiện hành, không có mock/fallback nghiệp vụ trong mã ứng dụng mới.

| API | Chức năng | Runtime thật trong lượt này |
|---|---|---|
| GET `/api/v1/categories` | Danh mục form | Đã đọc thật |
| GET `/api/v1/listings` | Feed/card vào detail | Đã đọc thật |
| GET `/api/v1/listings/{id}` | Detail/edit, owner/staff unpublished | Đã đọc thật, gồm 404 |
| GET `/api/v1/users/{id}/public` | Public seller | Đã đọc thật |
| GET `/api/v1/listings/my-listings?page&size` | Tin của tài khoản hiện tại | Đã đọc thật bằng tài khoản test có sẵn |
| POST `/api/v1/listings` | Lưu nháp/gửi kiểm duyệt | Tích hợp, kiểm thử transport mock; chưa ghi tin thật |
| PUT `/api/v1/listings/{id}` | Sửa tin | Tích hợp, kiểm thử transport mock; chưa sửa tin thật |
| POST `/api/v1/listings/{id}/submit-review` | Gửi duyệt/gửi lại | Tích hợp, kiểm thử transport mock; chưa đổi tin thật |
| PATCH `/api/v1/listings/{id}/status` | HIDDEN/PUBLISHED/SOLD | Tích hợp, kiểm thử transport mock; chưa đổi tin thật |

Không công khai email, phone hoặc studentCode từ hồ sơ riêng. PublicSellerCard chỉ tải endpoint public; badge xác minh chỉ xuất hiện khi response verificationStatus=VERIFIED. Lỗi seller tách khỏi lỗi nội dung tin. Lịch sử chỉ hiện cho owner/staff và chỉ khi response có dữ liệu; không tự tạo lý do xử lý hoặc tên actor.

Form dùng RHF/Zod hiện có: title trim/bắt buộc/tối đa 200, description bắt buộc, giá >=0 với 0 hợp lệ, tối đa hai chữ số thập phân theo precision 15/scale 2 của entity, enum NEW/LIKE_NEW/USED, conditionPercent tùy chọn 1–100. Không đặt giới hạn mô tả 1.500 ký tự theo ảnh tham khảo. Trường ảnh không thuộc payload form. Update không hứa xóa conditionPercent bằng null vì service bỏ qua null.

Preview chỉ là nội dung người dùng vừa nhập, không thêm tin giả vào feed. Dialog xác nhận trước request; ref lock và disabled ngăn gửi lặp. Lỗi giữ nội dung và có error summary/inline errors; không tự retry POST khi mạng không chắc chắn, hướng người dùng kiểm tra tin của tôi. Chuyển trạng thái chỉ cập nhật UI sau response/refetch, không optimistic publish/sold. Các hành động không hợp lệ không xuất hiện.

Có cảnh báo reload/đóng trang và link thông thường khi form dirty. Giới hạn: chưa thay BrowserRouter để chặn mọi Back/Forward hoặc mọi điều hướng programmatic; không bảo đảm khôi phục form sau reload. Không âm thầm lưu dữ liệu cá nhân vào localStorage.

## 4. Ảnh và các ranh giới giữ nguyên

MEDIA-001 vẫn chờ phê duyệt kiến trúc. Không upload, resolver, gallery ảnh thật hoặc URL/key input kỹ thuật. Detail/card tiếp tục placeholder; tạo tin không gửi images. PUT sửa tin **omit images**, không gửi mảng rỗng xóa ảnh; có test payload riêng.

Không thay Backend/schema/API contract, Authentication, RBAC, refresh queue, token storage hoặc nâng dependencies. LISTING-RBAC-001 vẫn mở, không sửa trong lượt này. Không gọi SQL ghi, tạo tài khoản, tạo/sửa/duyệt/ẩn/bán tin thật để kiểm thử.

## 5. Kết quả kiểm thử cuối

| Nhóm | Kết quả / phạm vi |
|---|---|
| Typecheck | PASS, cả ba tsconfig |
| Production build | PASS; Vite 5, React 18 và Tailwind 3 giữ nguyên |
| Vitest | **38/38 PASS**: 29 cũ và 9 mới về payload/validation/action boundaries |
| Browser regression Edge | **53/53 PASS**, 0 skipped, 0 flaky, không xfail: 23 foundation + 8 discovery + 22 listing |
| Bộ listing riêng | Detail/errors/owner/create/edit/mine/actions/dialog/dirty navigation/double submit; nằm trong 53 tests trên |
| Axe trên bốn màn mới x bốn width | **16 scans, 0 violations**, tổng 40 nhóm incomplete cần xem xét thủ công; không chứng nhận WCAG toàn hệ thống |
| Backend thật | **15/15 checkpoint PASS**, chỉ đọc nghiệp vụ và login/logout test; 0 business write requests |
| Git diff --check | PASS |
| 52 file evidence cũ | **52/52 giữ nguyên SHA-256** |
| Lint | Chưa có cấu hình/script; không báo PASS |

Nguồn: [verification.json](evidence/batch3-delivery/verification.json); kết quả browser đầy đủ ở tmp/batch3-delivery/results.json; [live results](evidence/batch3-live-delivery/results.json). Test copies chỉ đổi module resolution/output directory để tránh ghi đè evidence lịch sử, không đổi assertions, timeout hoặc skip. Vite test server độc lập tại 5175.

Đã tự xử lý hai lỗi test/UI thông thường trong Đợt 3: selector mới dùng exact label thiếu dấu * của required field (sửa selector đúng accessible label); màu chuyển tiếp disabled -> enabled của nút accent gây contrast thấp trong vài frame (bỏ transition hai nút submit, giữ nguyên token). Chạy lại PASS, không tăng timeout hoặc bỏ kiểm tra axe. Một nhãn sr-only ở trang discovery bị mất dấu từ trước cũng được sửa.

Build còn cảnh báo annotation Zod và chunk JS khoảng 538 kB trước gzip; React Router có future flag warnings. Không có uncaught pageerror ở các ca đã kiểm tra; không tuyên bố console không có mọi cảnh báo/HTTP error mong đợi. Chưa kiểm thử screen reader thủ công.

### Runtime thật đã kiểm tra

Môi trường trước lượt kiểm tra không còn listener 8080–8082/5173. Khởi chạy lại ba JAR có sẵn với Hibernate validate, SQL init=never, cùng Vite 5173; không sửa source/config Backend. Không build lại Backend; kết quả áp dụng cho artifact hiện có. Các service khác không được khởi chạy hoặc chứng nhận trong phạm vi này.

Backend thật có 3 tin công khai, tài khoản test seller có 2 tin của mình. Đã đọc detail/public seller, theo link card, thử 404, mở create/edit/mine và chụp cả bốn width. Script có guard chặn mọi POST/PUT/PATCH/DELETE nghiệp vụ; kết quả ghi nhận không có request bị chặn vì không thao tác lưu/chuyển trạng thái. Login/logout test vẫn tạo/thu hồi phiên theo API bình thường; không phải SQL sửa DB hoặc sửa cơ chế Auth.

**Không báo E2E ghi nghiệp vụ PASS.** Cần dataset test được duyệt để xác minh lưu nháp/tạo/sửa/gửi duyệt/ẩn/hiện/SOLD thật. Chưa có ADMIN hợp lệ; chưa có nhiều trang dữ liệu thật cho UI my-listings. Các trường hợp này dùng mock trong regression hoặc còn chờ, không được thay bằng tạo dữ liệu trái phép.

## 6. Ảnh bàn giao

**Ảnh có fixture**: dùng kiểm tra UI/trạng thái, không phải dữ liệu production. Các JSON axe cùng thư mục.

| Màn hình | Desktop 1440 | Mobile 375 |
|---|---|---|
| Chi tiết | [Ảnh](evidence/batch3-delivery/detail-1440.png) | [Ảnh](evidence/batch3-delivery/detail-375.png) |
| Tạo tin | [Ảnh](evidence/batch3-delivery/create-1440.png) | [Ảnh](evidence/batch3-delivery/create-375.png) |
| Sửa tin | [Ảnh](evidence/batch3-delivery/edit-1440.png) | [Ảnh](evidence/batch3-delivery/edit-375.png) |
| Tin của tôi | [Ảnh](evidence/batch3-delivery/mine-1440.png) | [Ảnh](evidence/batch3-delivery/mine-375.png) |

Ảnh 768 và 1024 cũng có tại evidence/batch3-delivery theo cùng quy tắc tên. **Ảnh với Backend thật** nằm riêng:

| Màn hình | Desktop 1440 | Mobile 375 |
|---|---|---|
| Chi tiết thật | [Ảnh](evidence/batch3-live-delivery/detail-1440-live.png) | [Ảnh](evidence/batch3-live-delivery/detail-375-live.png) |
| Tạo tin — chỉ mở form | [Ảnh](evidence/batch3-live-delivery/create-1440-live.png) | [Ảnh](evidence/batch3-live-delivery/create-375-live.png) |
| Sửa tin — chỉ đọc | [Ảnh](evidence/batch3-live-delivery/edit-1440-live.png) | [Ảnh](evidence/batch3-live-delivery/edit-375-live.png) |
| Tin của tôi thật | [Ảnh](evidence/batch3-live-delivery/mine-1440-live.png) | [Ảnh](evidence/batch3-live-delivery/mine-375-live.png) |

Dữ liệu thật ở đây là bản ghi test có sẵn trong DB đang chạy; không có nghĩa đã thu thập tin production của sinh viên. Không dùng ảnh Chợ Tốt làm ảnh sản phẩm.

Các thư mục batch3a, batch3-final, batch3-verified, batch3-live và batch3-live-ready là bằng chứng mốc trung gian/chẩn đoán, có thể gồm ca thất bại đã sửa. Chúng được giữ lại, không coi là bộ PASS cuối. Hai thư mục bàn giao chính là batch3-delivery và batch3-live-delivery. Không ghi đè evidence batch1/batch2/batch2-integration.

## 7. File thay đổi Đợt 3, chưa commit

Sửa bốn file có sẵn:

- frontend/src/components/marketplace/ProductGrid.tsx — link detail.
- frontend/src/layouts/StudentLayout.tsx — điều hướng tạo/quản lý tin.
- frontend/src/pages/student/MarketplacePage.tsx — sửa nhãn sr-only tiếng Việt.
- frontend/src/routes/AppRoutes.jsx — bốn route mới, tái sử dụng guard.

Thêm 15 file source/test:

- frontend/src/api/listingApi.ts
- frontend/src/components/marketplace/ListingActions.tsx
- frontend/src/components/marketplace/ListingFeedback.tsx
- frontend/src/components/marketplace/ListingForm.tsx
- frontend/src/components/marketplace/ListingStatusBadge.tsx
- frontend/src/components/marketplace/PublicSellerCard.tsx
- frontend/src/components/marketplace/listingFormSchema.ts
- frontend/src/hooks/useRemoteResource.ts
- frontend/src/hooks/useUnsavedListing.ts
- frontend/src/pages/student/CreateListingPage.tsx
- frontend/src/pages/student/EditListingPage.tsx
- frontend/src/pages/student/ListingDetailPage.tsx
- frontend/src/pages/student/MyListingsPage.tsx
- frontend/src/test/listing-contract.test.ts
- frontend/tests/listings.spec.ts

Thêm báo cáo này và bằng chứng Đợt 3. Script runtime/log tạm ở tmp, Git ignored. Không đưa chúng vào stage. HEAD vẫn là Commit 2; staged area rỗng, source/bằng chứng Đợt 3 chưa commit; .agents và hinh anh vẫn nằm ngoài Git như yêu cầu. Không push.

## 8. Chạy và kiểm tra

Gateway/Identity/Listing và Vite được để chạy phục vụ review tại thời điểm bàn giao. Nếu cần chạy lại, xem lệnh PowerShell ở FRONTEND_BATCH2_BACKEND_VERIFICATION.md, kiểm tra port trước để không chạy hai tiến trình cùng cổng. Không dùng script start/stop hàng loạt để dừng tiến trình theo port.

```powershell
Set-Location 'D:\Do_an\Luan van\STU\San trao doi do dung cu\frontend'
npm.cmd run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

Mở http://127.0.0.1:5173/, vào khám phá và chọn tên tin; hoặc /listings/10 nếu bản ghi đó còn tồn tại. Đăng nhập tài khoản được cấp để xem /my-listings, /listings/create hoặc /listings/{id}/edit. Khi chỉ review DB hiện tại, không xác nhận lưu/chuyển trạng thái nếu chưa được phép thay đổi bản ghi đó.

```powershell
npm.cmd run typecheck
npm.cmd run build
npm.cmd test
```

Để chạy browser tests mà không ghi đè bằng chứng cũ: khởi Vite độc lập ở 5175, dùng bản sao test có output mới như config tmp/batch3-delivery/playwright.config.ts; tạo output directory mới cho mỗi lần nghiệm thu. Không chạy trực tiếp default test:browser để cập nhật lại ảnh Đợt 1–2. Các tests mới listings.spec.ts không gửi request nghiệp vụ thật; mọi mutation case dùng route mock.

## 9. Tồn đọng

- MEDIA-001: chưa duyệt upload/resolver; placeholder và bảo toàn ảnh là phạm vi hiện tại.
- LISTING-RBAC-001: STUDENT pending trả 401 thay 403 vẫn mở; không thay Backend hoặc che lỗi ở Axios.
- Chưa chạy mutation E2E thật, ADMIN thật, nhiều trang my-listings thật; cần quyền/dataset tương ứng.
- Dirty-form guard không bao phủ mọi kiểu điều hướng; chưa giải quyết concurrent lost update ở Backend vì không có ETag/version.
- Chưa bổ sung chat, favorites, giao dịch hoặc các dashboard còn thiếu ngoài phạm vi 3A–3D.

Dừng sau bàn giao 3A–3D, chờ nghiệm thu. Không tự triển khai upload hoặc commit Đợt 3.
